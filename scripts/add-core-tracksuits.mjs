/** One-time catalog insert. Run against the intended database only after deployment. */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const products = JSON.parse(await readFile(join(root, "data", "tracksuit-products.json"), "utf8"));
const connectionString = process.env.DATABASE_DIRECT_URL;
if (!connectionString) throw new Error("Set DATABASE_DIRECT_URL for the intended store database.");

// 30 complete sets per color, apportioned across sizes. Change these counts
// before running if the physical stock allocation differs.
const stockBySize = { S: 8, M: 8, L: 7, XL: 7 };
const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  await client.query("BEGIN");
  for (const product of products) {
    const sku = product.slug.toUpperCase();
    const created = await client.query(
      `INSERT INTO catalog_products(slug,product_data,status,sku,updated_at)
       VALUES($1,$2,'active',$3,$4) ON CONFLICT (slug) DO NOTHING`,
      [product.slug, JSON.stringify(product), sku, new Date().toISOString()],
    );
    if (!created.rowCount) {
      console.log(`${product.slug}: already exists; left catalog and stock unchanged`);
      continue;
    }
    for (const [size, stock] of Object.entries(stockBySize)) {
      await client.query(
        `INSERT INTO inventory(slug,size,stock,variant_sku)
         VALUES($1,$2,$3,$4)`,
        [product.slug, size, stock, `${sku}-${size}`],
      );
    }
    console.log(`${product.slug}: created with 30 sets across S–XL`);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
