import { getConnectionString } from "@netlify/database";
import { Pool, type PoolClient, type QueryResult } from "pg";
import { AsyncLocalStorage } from "node:async_hooks";
import { products } from "../data/products";

type QueryValue = string | number | boolean | null | undefined;
type QueryRow = Record<string, unknown>;
type TransactionContext = PoolClient;

const transactionContext = new AsyncLocalStorage<TransactionContext>();
let pool: Pool | undefined;
let ready: Promise<void> | undefined;

function getPool() {
  if (!pool) {
    const connectionString = process.env.NETLIFY_DB_URL
      ? getConnectionString()
      : process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("Netlify Postgres is not configured. Run this app with `netlify dev` locally or deploy it to the connected Netlify site.");
    }
    pool = new Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  }
  return pool;
}

function postgresSql(source: string) {
  let ignoreConflict = false;
  let sql = source
    .replace(/INSERT\s+OR\s+IGNORE\s+INTO/gi, () => {
      ignoreConflict = true;
      return "INSERT INTO";
    })
    .replace(/\s+COLLATE\s+NOCASE/gi, "")
    .replace(/\s+LIKE\s+/gi, " ILIKE ");
  let index = 0;
  sql = sql.replace(/\?/g, () => `$${++index}`);
  if (ignoreConflict) sql = sql.trim().replace(/;$/, "") + " ON CONFLICT DO NOTHING";
  return sql;
}

async function ensureStoreReady() {
  if (!ready) {
    ready = (async () => {
      const db = getPool();
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const now = new Date().toISOString();
        for (const product of products) {
          for (const size of ["S", "M", "L", "XL"]) {
            await client.query(
              "INSERT INTO inventory(slug,size,stock) VALUES($1,$2,0) ON CONFLICT DO NOTHING",
              [product.slug, size],
            );
          }
          await client.query(
            "INSERT INTO catalog_products(slug,product_data,status,sku,updated_at) VALUES($1,$2,'active',$3,$4) ON CONFLICT DO NOTHING",
            [product.slug, JSON.stringify(product), product.slug.toUpperCase(), now],
          );
        }
        await client.query("UPDATE inventory SET variant_sku=UPPER(slug||'-'||size) WHERE variant_sku=''");
        const seeded = await client.query(
          "INSERT INTO settings(key,value) VALUES('initial_stock_applied','1') ON CONFLICT DO NOTHING",
        );
        if ((seeded.rowCount ?? 0) > 0) await client.query("UPDATE inventory SET stock=50");
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  await ready;
}

export class StoreDatabase {
  async query<Row extends QueryRow = QueryRow>(sql: string, values: QueryValue[] = []): Promise<QueryResult<Row>> {
    await ensureStoreReady();
    const client = transactionContext.getStore();
    return (client ?? getPool()).query(postgresSql(sql), values) as Promise<QueryResult<Row>>;
  }

  prepare(sql: string) {
    return {
      get: async <Row extends QueryRow = QueryRow>(...values: QueryValue[]) => {
        const result = await this.query<Row>(sql, values);
        return result.rows[0] as Row | undefined;
      },
      all: async <Row extends QueryRow = QueryRow>(...values: QueryValue[]) => {
        const result = await this.query<Row>(sql, values);
        return result.rows as Row[];
      },
      run: async (...values: QueryValue[]) => {
        const result = await this.query(sql, values);
        return { changes: result.rowCount ?? 0 };
      },
    };
  }

  async exec(sql: string) {
    await ensureStoreReady();
    const client = transactionContext.getStore();
    await (client ?? getPool()).query(sql);
  }

  async transaction<T>(callback: () => Promise<T>): Promise<T> {
    if (transactionContext.getStore()) return callback();
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const result = await transactionContext.run(client, callback);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

const database = new StoreDatabase();
export function storeDatabase() { return database; }
