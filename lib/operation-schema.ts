import type {DatabaseSync} from 'node:sqlite';
export function migrateOperations(db:DatabaseSync){
 db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations(version TEXT PRIMARY KEY,applied_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS order_access(token_hash TEXT PRIMARY KEY,order_id TEXT NOT NULL,expires_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS order_access_expiry ON order_access(expires_at);
 CREATE TABLE IF NOT EXISTS discounts(code TEXT PRIMARY KEY,kind TEXT NOT NULL,value INTEGER NOT NULL,minimum INTEGER NOT NULL DEFAULT 0,max_uses INTEGER,expires_at TEXT,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS discount_redemptions(order_id TEXT PRIMARY KEY,code TEXT NOT NULL,amount INTEGER NOT NULL,created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS discount_usage_code ON discount_redemptions(code);
 CREATE TABLE IF NOT EXISTS admin_drafts(id TEXT PRIMARY KEY,customer TEXT NOT NULL,lines TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'draft',order_id TEXT,created_by TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS return_cases(id TEXT PRIMARY KEY,order_id TEXT NOT NULL,kind TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'requested',lines TEXT NOT NULL,reason TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',created_by TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS return_cases_order ON return_cases(order_id,created_at);
 CREATE TABLE IF NOT EXISTS manual_refunds(id TEXT PRIMARY KEY,order_id TEXT NOT NULL,amount INTEGER NOT NULL,reference TEXT NOT NULL UNIQUE,reason TEXT NOT NULL,created_by TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS manual_refunds_order ON manual_refunds(order_id);
 INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES('admin-operations-v1',datetime('now'));`);
 const customerColumns=new Set((db.prepare('PRAGMA table_info(customers)').all() as {name:string}[]).map(r=>r.name));
 if(!customerColumns.has('tags'))db.exec("ALTER TABLE customers ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'");
 if(!customerColumns.has('notes'))db.exec("ALTER TABLE customers ADD COLUMN notes TEXT NOT NULL DEFAULT ''");
 const columns=new Set((db.prepare('PRAGMA table_info(orders)').all() as {name:string}[]).map(r=>r.name));
 if(!columns.has('discount_amount'))db.exec('ALTER TABLE orders ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0');
 if(!columns.has('discount_code'))db.exec("ALTER TABLE orders ADD COLUMN discount_code TEXT NOT NULL DEFAULT ''");
 db.prepare("INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES('admin-operations-v2',?)").run(new Date().toISOString());
}
