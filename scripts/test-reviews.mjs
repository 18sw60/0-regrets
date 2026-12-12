import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const temporary = mkdtempSync(join(tmpdir(), "zero-regrets-reviews-test-"));
const build = join(temporary, "build");
mkdirSync(build);
try {
  execFileSync(join(root, "node_modules/.bin/tsc"), [
    "--target", "ES2022", "--module", "CommonJS", "--moduleResolution", "Node",
    "--rootDir", root, "--outDir", build, "--skipLibCheck", "--esModuleInterop",
    join(root, "lib/reviews.ts"),
  ], { cwd: root, stdio: "inherit" });
  writeFileSync(join(build, "package.json"), JSON.stringify({ type: "commonjs" }));
  const test = `
const assert = require("node:assert/strict");
const reviews = require("./lib/reviews.js");
const orders = require("./lib/orders.js");
const slug = orders.catalogProducts()[0].slug;
const input = {slug,name:"Test Customer",email:"review@example.test",rating:5,title:"Great fit",body:"The fit is relaxed and the fabric feels great."};
assert.equal(reviews.publicReviews(slug).count, 0);
assert.throws(() => reviews.submitReview({...input,rating:6}), /rating/);
assert.throws(() => reviews.submitReview({...input,body:"Short"}), /20/);
reviews.submitReview(input);
assert.equal(reviews.publicReviews(slug).count, 0);
assert.throws(() => reviews.submitReview({...input,email:"REVIEW@example.test"}), /already submitted/);
const pending = reviews.adminReviews()[0];
assert.equal(pending.status, "pending");
reviews.moderateReview(pending.id, "approved", "test-admin");
const published = reviews.publicReviews(slug);
assert.equal(published.count, 1);
assert.equal(published.average, 5);
assert.equal(published.reviews[0].name, "Test Customer");
assert.equal(Object.hasOwn(published.reviews[0], "email"), false);
reviews.moderateReview(pending.id, "rejected", "test-admin");
assert.equal(reviews.publicReviews(slug).count, 0);
console.log("Review submission, privacy, duplicate protection, and moderation passed.");
`;
  writeFileSync(join(build, "reviews.test.cjs"), test);
  execFileSync(process.execPath, [join(build, "reviews.test.cjs")], {
    cwd: root, env: { ...process.env, STORE_DATA_DIR: join(temporary, "data") }, stdio: "inherit",
  });
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
