import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Слой подключения к SQLite и версионные миграции схемы.
 *
 * Файл БД по умолчанию: data/warehouse.sqlite (переопределяется env DB_PATH).
 * Режим WAL + foreign_keys. Все многошаговые операции бизнес-логики
 * выполняются в транзакциях (better-sqlite3 db.transaction).
 */

export type SqliteDb = Database.Database;

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');

export function resolveDbPath(explicitPath?: string): string {
  if (explicitPath) return explicitPath;
  if (process.env.DB_PATH && process.env.DB_PATH.trim()) {
    return path.resolve(process.env.DB_PATH.trim());
  }
  return path.join(DEFAULT_DATA_DIR, 'warehouse.sqlite');
}

interface Migration {
  id: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    id: '0001_init',
    sql: `
      CREATE TABLE warehouses (
        id          TEXT PRIMARY KEY,
        code        TEXT NOT NULL UNIQUE,
        city        TEXT NOT NULL,
        short_name  TEXT NOT NULL,
        address     TEXT NOT NULL DEFAULT '',
        is_active   INTEGER NOT NULL DEFAULT 1,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL
      );

      CREATE TABLE products (
        id                 TEXT PRIMARY KEY,
        sku                TEXT NOT NULL,
        name               TEXT NOT NULL,
        category           TEXT NOT NULL DEFAULT '',
        subgroup           TEXT NOT NULL DEFAULT '',
        subcategory        TEXT NOT NULL DEFAULT '',
        price_stop_usd      REAL,
        price_partner_usd   REAL,
        price_wholesale_usd REAL,
        price_retail_usd    REAL,
        price_site_usd      REAL,
        is_archived        INTEGER NOT NULL DEFAULT 0,
        version            INTEGER NOT NULL DEFAULT 1,
        updated_at         TEXT NOT NULL
      );
      -- Индекс не уникальный: в прайс-листах встречаются повторы артикулов
      -- (один SKU в разных подкатегориях). Дубли при ручном создании
      -- отсекаются в коде (проверка пары sku+name).
      CREATE INDEX idx_products_sku ON products(sku);

      CREATE TABLE stock_levels (
        product_id   TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
        stock        INTEGER NOT NULL DEFAULT 0,
        transit      INTEGER NOT NULL DEFAULT 0,
        reserve      INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (product_id, warehouse_id)
      );
      CREATE INDEX idx_stock_levels_warehouse ON stock_levels(warehouse_id);

      CREATE TABLE transfers (
        id                TEXT PRIMARY KEY,
        number            TEXT NOT NULL UNIQUE,
        product_id        TEXT NOT NULL,
        sku               TEXT NOT NULL,
        product_name      TEXT NOT NULL,
        from_warehouse_id TEXT NOT NULL,
        to_warehouse_id   TEXT NOT NULL,
        quantity          INTEGER NOT NULL,
        status            TEXT NOT NULL,
        comment           TEXT NOT NULL DEFAULT '',
        created_by        TEXT NOT NULL,
        created_by_role   TEXT NOT NULL,
        created_at        TEXT NOT NULL,
        completed_at      TEXT,
        completed_by      TEXT
      );
      CREATE INDEX idx_transfers_status ON transfers(status);
      CREATE INDEX idx_transfers_product ON transfers(product_id);

      CREATE TABLE reservations (
        id              TEXT PRIMARY KEY,
        number          TEXT NOT NULL UNIQUE,
        product_id      TEXT NOT NULL,
        sku             TEXT NOT NULL,
        product_name    TEXT NOT NULL,
        warehouse_id    TEXT NOT NULL,
        quantity        INTEGER NOT NULL,
        client_name     TEXT NOT NULL,
        price_tier      TEXT NOT NULL,
        comment         TEXT NOT NULL DEFAULT '',
        status          TEXT NOT NULL,
        created_by      TEXT NOT NULL,
        created_by_role TEXT NOT NULL,
        created_at      TEXT NOT NULL,
        updated_at      TEXT NOT NULL
      );
      CREATE INDEX idx_reservations_status ON reservations(status);
      CREATE INDEX idx_reservations_warehouse ON reservations(warehouse_id, status);

      CREATE TABLE ledger (
        id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        entry_uid           TEXT NOT NULL UNIQUE,
        ts                  TEXT NOT NULL,
        action              TEXT NOT NULL,
        actor_name          TEXT NOT NULL,
        actor_role          TEXT NOT NULL,
        warehouse_id        TEXT,
        target_warehouse_id TEXT,
        product_id          TEXT,
        sku                 TEXT,
        quantity_delta      REAL,
        details             TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX idx_ledger_ts ON ledger(ts);
      CREATE INDEX idx_ledger_product ON ledger(product_id);

      CREATE TABLE team_members (
        id         TEXT PRIMARY KEY,
        name       TEXT NOT NULL,
        role       TEXT NOT NULL,
        title      TEXT NOT NULL DEFAULT '',
        pin_hash   TEXT,
        has_pin    INTEGER NOT NULL DEFAULT 0,
        is_active  INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        member_id  TEXT NOT NULL,
        role       TEXT NOT NULL,
        user_name  TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT
      );

      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE fx_rates (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        cbr_rate   REAL NOT NULL,
        source     TEXT NOT NULL,
        rate_date  TEXT NOT NULL,
        fetched_at TEXT NOT NULL
      );

      CREATE TABLE sequences (
        name  TEXT PRIMARY KEY,
        value INTEGER NOT NULL
      );
    `,
  },
];

export function openDatabase(dbPath?: string): SqliteDb {
  const resolved = resolveDbPath(dbPath);
  if (resolved !== ':memory:') {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }
  const db = new Database(resolved);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  runMigrations(db);
  return db;
}

function runMigrations(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
  const applied = new Set(
    (db.prepare('SELECT id FROM _migrations').all() as Array<{ id: string }>).map((r) => r.id),
  );
  const insertMarker = db.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)');
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    const apply = db.transaction(() => {
      db.exec(migration.sql);
      insertMarker.run(migration.id, new Date().toISOString());
    });
    apply();
  }
}
