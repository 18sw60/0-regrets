import { readdir, writeFile } from "node:fs/promises";
const files = await readdir("public/images/rail"),
  slugs = new Set(
    files
      .filter((f) => /-(front|side)\.png$/i.test(f))
      .map((f) => f.replace(/-(front|side)\.png$/i, "")),
  );
const products = [];
for (const slug of slugs) {
  const missing = ["side", "front"].filter(
    (v) => !files.includes(slug + "-" + v + ".png"),
  );
  if (missing.length) {
    console.log(slug + " missing " + missing.join(", "));
    continue;
  }
  products.push({
    slug,
    name: slug === "evolve" ? "Evolve Hoodie" : slug.replaceAll("-", " "),
    price: slug === "evolve" ? 6490 : slug === "ivory" ? 2990 : slug.includes("sweatpants") ? 4490 : slug.includes("core") ? 5990 : 3490,
    sideImg: "/images/rail/" + slug + "-side.png",
    frontImg: "/images/rail/" + slug + "-front.png",
    href: "/products/" + slug,
  });
}
await writeFile(
  "data/rail.ts",
  "export type RailProduct = {slug:string;name:string;price:number;sideImg:string;frontImg:string;href:string}\nexport const railProducts: RailProduct[] = " +
    JSON.stringify(products, null, 2) +
    "\n",
);
console.log(products.length + " complete pairs");
