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
  sql?: string;
  run?: (db: SqliteDb) => void;
}

const DEFAULT_LOGIN_BY_ID: Record<string, string> = {
  'usr-director': 'director',
  'usr-manager-1': 'manager1',
  'usr-manager-2': 'manager2',
  'usr-storekeeper': 'storekeeper',
};

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function makeFallbackLogin(name: string, idx: number): string {
  const translit = name
    .toLowerCase()
    .split('')
    .map((ch) => CYR_TO_LAT[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 24);
  return translit.length >= 2 ? translit : `user_${idx + 1}`;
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
  {
    id: '0002_auth_and_min_stock',
    run: (db: SqliteDb) => {
      db.exec(`
        ALTER TABLE team_members ADD COLUMN login TEXT;
        ALTER TABLE team_members ADD COLUMN password_hash TEXT;
        ALTER TABLE team_members ADD COLUMN has_password INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE products ADD COLUMN min_stock INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE sessions ADD COLUMN impersonated_by TEXT;
      `);

      const existingMembers = db
        .prepare('SELECT id, name, pin_hash, has_pin FROM team_members ORDER BY created_at, rowid')
        .all() as Array<{ id: string; name: string; pin_hash: string | null; has_pin: number }>;

      const usedLogins = new Set<string>();
      const updateStmt = db.prepare(
        'UPDATE team_members SET login = ?, password_hash = ?, has_password = ? WHERE id = ?',
      );

      existingMembers.forEach((m, idx) => {
        const base = DEFAULT_LOGIN_BY_ID[m.id] ?? makeFallbackLogin(m.name, idx);
        let candidate = base.toLowerCase();
        let suffix = 2;
        while (usedLogins.has(candidate)) {
          candidate = `${base.slice(0, 26)}_${suffix}`;
          suffix += 1;
        }
        usedLogins.add(candidate);

        const hasLegacyPin = m.has_pin === 1 && Boolean(m.pin_hash);
        updateStmt.run(
          candidate,
          hasLegacyPin ? m.pin_hash : null,
          hasLegacyPin ? 1 : 0,
          m.id,
        );
      });

      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_login ON team_members(LOWER(login));
      `);
    },
  },
  {
    id: '0003_fx_history_and_indexes',
    run: (db: SqliteDb) => {
      db.exec(`
        ALTER TABLE fx_rates ADD COLUMN effective_rate REAL;
        ALTER TABLE fx_rates ADD COLUMN manual_override REAL;
        ALTER TABLE fx_rates ADD COLUMN markup_percent REAL NOT NULL DEFAULT 0;
        ALTER TABLE fx_rates ADD COLUMN actor_name TEXT;
        UPDATE fx_rates SET effective_rate = cbr_rate WHERE effective_rate IS NULL;

        CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products(is_archived, category);
        CREATE INDEX IF NOT EXISTS idx_ledger_action ON ledger(action, id DESC);
        CREATE INDEX IF NOT EXISTS idx_fx_rates_id ON fx_rates(id DESC);
      `);
    },
  },
  {
    id: '0004_audit_enhancements',
    run: (db: SqliteDb) => {
      db.exec(`
        ALTER TABLE ledger ADD COLUMN actor_id TEXT;
        ALTER TABLE ledger ADD COLUMN impersonated_by TEXT;
        ALTER TABLE ledger ADD COLUMN details_json TEXT;

        CREATE INDEX IF NOT EXISTS idx_ledger_actor_name ON ledger(actor_name);
        CREATE INDEX IF NOT EXISTS idx_ledger_actor_id ON ledger(actor_id);
      `);
    },
  },
  {
    id: '0005_persistent_login_rate_limits',
    sql: `
      CREATE TABLE login_rate_limits (
        rate_key TEXT PRIMARY KEY,
        attempts INTEGER NOT NULL CHECK (attempts > 0),
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX idx_login_rate_limits_expires_at
        ON login_rate_limits(expires_at);

    `,
  },
  {
    id: '0006_login_rate_limit_reservations',
    sql: `
      CREATE TABLE login_rate_limit_reservations (
        reservation_id TEXT NOT NULL,
        rate_key TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        PRIMARY KEY (reservation_id, rate_key)
      );

      CREATE INDEX idx_login_rate_limit_reservations_key_expiry
        ON login_rate_limit_reservations(rate_key, expires_at);

      CREATE INDEX idx_login_rate_limit_reservations_expires_at
        ON login_rate_limit_reservations(expires_at);
    `,
  },
  {
    id: '0007_session_cleanup_indexes',
    sql: `
      CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
      CREATE INDEX IF NOT EXISTS idx_sessions_revoked_at ON sessions(revoked_at);
    `,
  },

  {
    id: '0008_inbound_transit_review_registry',
    sql: `
      CREATE TABLE inbound_transit_review_items (
        id TEXT PRIMARY KEY,
        source_hash TEXT NOT NULL,
        source_file_name TEXT NOT NULL,
        source_row INTEGER NOT NULL,
        sku TEXT NOT NULL,
        product_name TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        status TEXT NOT NULL DEFAULT 'requires_details'
          CHECK (status IN ('requires_details', 'converted_to_inbound_shipment', 'closed_without_shipment')),
        sender TEXT,
        destination_warehouse_id TEXT REFERENCES warehouses(id),
        shipment_date TEXT,
        expected_arrival_date TEXT,
        converted_shipment_id TEXT,
        closure_reason TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(source_hash, source_row)
      );
      CREATE INDEX idx_inbound_transit_review_status
        ON inbound_transit_review_items(status, created_at);
      CREATE INDEX idx_inbound_transit_review_sku
        ON inbound_transit_review_items(sku);
    `,
  },];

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
      if (migration.sql) {
        db.exec(migration.sql);
      }
      if (migration.run) {
        migration.run(db);
      }
      insertMarker.run(migration.id, new Date().toISOString());
    });
    apply();
  }
}
