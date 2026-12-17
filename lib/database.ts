import { Client, type QueryResult } from "pg";
import { AsyncLocalStorage } from "node:async_hooks";

type QueryValue = string | number | boolean | null | undefined;
type QueryRow = Record<string, unknown>;
type TransactionContext = Client;

const transactionContext = new AsyncLocalStorage<TransactionContext>();
async function getConnectionString() {
      // Cloudflare exposes Hyperdrive through runtime bindings. Prefer it in
      // Workers so database sockets are managed by Hyperdrive per request.
      try {
        // Keep the Cloudflare-only module out of Next's webpack resolution.
        // Workers can resolve this specifier at runtime; ordinary Node falls
        // through to DATABASE_URL after the import rejects.
        const cloudflareModule = "cloudflare:workers";
        const cloudflare = await import(/* webpackIgnore: true */ cloudflareModule);
        const hyperdrive = (cloudflare.env as unknown as {
          HYPERDRIVE?: { connectionString?: string };
        }).HYPERDRIVE;
        if (hyperdrive?.connectionString) return hyperdrive.connectionString;
      } catch {
        // The special Cloudflare module is unavailable in ordinary Node.js.
      }

      if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
      if (process.env.NETLIFY_DB_URL) {
        const { getConnectionString: getNetlifyConnectionString } = await import("@netlify/database");
        return getNetlifyConnectionString();
      }
      throw new Error("Set DATABASE_URL or bind a Cloudflare Hyperdrive database.");
}

async function createClient() {
  const client = new Client({ connectionString: await getConnectionString() });
  await client.connect();
  return client;
}

async function withClient<T>(callback: (client: Client) => Promise<T>): Promise<T> {
  const transaction = transactionContext.getStore();
  if (transaction) return callback(transaction);
  const client = await createClient();
  try {
    return await callback(client);
  } finally {
    await client.end();
  }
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

export class StoreDatabase {
  async query<Row extends QueryRow = QueryRow>(sql: string, values: QueryValue[] = []): Promise<QueryResult<Row>> {
    return withClient((client) => client.query(postgresSql(sql), values) as Promise<QueryResult<Row>>);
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
    await withClient((client) => client.query(sql).then(() => undefined));
  }

  async transaction<T>(callback: () => Promise<T>): Promise<T> {
    if (transactionContext.getStore()) return callback();
    const client = await createClient();
    try {
      await client.query("BEGIN");
      const result = await transactionContext.run(client, callback);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      await client.end();
    }
  }
}

const database = new StoreDatabase();
export function storeDatabase() { return database; }
