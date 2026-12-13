import { readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = await readdir(join(root, "public", "images", "gallery"));
const ids = files
  .filter((name) => /^\d+\.jpg$/.test(name))
  .map((name) => Number(name.slice(0, -4)))
  .sort((a, b) => a - b);
await writeFile(
  join(root, "data", "gallery-image-ids.ts"),
  `// Generated from public/images/gallery by scripts/generate-gallery-manifest.mjs.\nexport const galleryImageIds = new Set<number>(${JSON.stringify(ids)});\n`,
);
