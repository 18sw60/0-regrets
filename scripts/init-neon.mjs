import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const connectionString = process.env.DATABASE_DIRECT_URL;
if (!connectionString) {
  throw new Error("Set DATABASE_DIRECT_URL to the Neon direct connection string before initializing the store.");
}

const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  const existing = await client.query("SELECT to_regclass('public.orders') AS orders");
  if (existing.rows[0]?.orders) {
    throw new Error("The store schema already exists. Initialization stopped to protect existing data.");
  }
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const schema = await readFile(join(root, "netlify/database/migrations/202612130001_store_schema.sql"), "utf8");
  await client.query("BEGIN");
  try {
    await client.query(schema);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
  const result = await client.query("SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema='public'");
  console.log(`Store schema created (${result.rows[0].count} tables).`);
} finally {
  await client.end();
}
