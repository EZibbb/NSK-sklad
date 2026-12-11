import Database from 'better-sqlite3';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AUDIT_GENESIS_HASH, computeAuditEntryHash } from './auditIntegrity.ts';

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

/**
 * Canonical SKU normalization for tenant-scoped uniqueness across active and archived products:
 * trim edges, collapse internal whitespace runs, and case-fold (ASCII + Unicode/Cyrillic).
 */
export function normalizeSku(sku: string): string {
  return sku.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Canonical taxonomy label normalization:
 * trim edges, collapse internal whitespace runs, and case-fold (ASCII + Unicode/Cyrillic).
 */
export function normalizeTaxonomyLabel(label: string): string {
  return label.trim().replace(/\s+/g, ' ').toLowerCase();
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
  },
  {
    id: '0009_tenant_identity_foundation',
    run: (db: SqliteDb) => {
      const nowIso = new Date().toISOString();
      const originalSessionCount = (db.prepare('SELECT COUNT(*) AS c FROM sessions').get() as { c: number }).c;
      db.exec(`
        CREATE TABLE tenants (
          tenant_id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('active', 'disabled')),
          created_at TEXT NOT NULL
        );
        INSERT INTO tenants (tenant_id, name, status, created_at)
        VALUES ('tenant-legacy-default', 'Initial legacy tenant', 'active', '${nowIso}');

        CREATE TABLE users (
          user_id TEXT PRIMARY KEY,
          login TEXT NOT NULL COLLATE NOCASE UNIQUE,
          password_hash TEXT,
          has_password INTEGER NOT NULL DEFAULT 0 CHECK (has_password IN (0, 1)),
          pin_hash TEXT,
          has_pin INTEGER NOT NULL DEFAULT 0 CHECK (has_pin IN (0, 1)),
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
          created_at TEXT NOT NULL
        );

        CREATE TABLE memberships (
          membership_id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          display_name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'storekeeper')),
          title TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL CHECK (status IN ('active', 'disabled')),
          created_at TEXT NOT NULL,
          deactivated_at TEXT,
          UNIQUE (tenant_id, user_id),
          UNIQUE (membership_id, user_id),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (user_id) REFERENCES users(user_id)
        );
        CREATE INDEX idx_memberships_tenant_status ON memberships(tenant_id, status);

        INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
        SELECT 'user:' || id, LOWER(login), password_hash, has_password, pin_hash, has_pin,
          'active', created_at
        FROM team_members ORDER BY created_at, rowid;

        INSERT INTO memberships
          (membership_id, tenant_id, user_id, display_name, role, title, status, created_at, deactivated_at)
        SELECT id, 'tenant-legacy-default', 'user:' || id, name, role, title,
          CASE WHEN is_active = 1 THEN 'active' ELSE 'disabled' END,
          created_at, CASE WHEN is_active = 1 THEN NULL ELSE '${nowIso}' END
        FROM team_members ORDER BY created_at, rowid;

        CREATE TABLE sessions_v2 (
          token_hash TEXT PRIMARY KEY,
          member_id TEXT NOT NULL,
          user_id TEXT,
          active_membership_id TEXT,
          role TEXT NOT NULL,
          user_name TEXT NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          revoked_at TEXT,
          impersonated_by TEXT,
          CHECK ((user_id IS NULL) = (active_membership_id IS NULL)),
          CHECK (active_membership_id IS NULL OR member_id = active_membership_id),
          FOREIGN KEY (user_id) REFERENCES users(user_id),
          FOREIGN KEY (active_membership_id, user_id)
            REFERENCES memberships(membership_id, user_id)
        );

        INSERT INTO sessions_v2
          (token_hash, member_id, user_id, active_membership_id, role, user_name,
           created_at, expires_at, revoked_at, impersonated_by)
        SELECT s.token_hash, s.member_id,
          CASE WHEN m.membership_id IS NOT NULL THEN m.user_id ELSE NULL END,
          CASE WHEN m.membership_id IS NOT NULL THEN m.membership_id ELSE NULL END,
          s.role, s.user_name, s.created_at, s.expires_at,
          CASE WHEN m.membership_id IS NULL OR m.status <> 'active' THEN COALESCE(s.revoked_at, '${nowIso}') ELSE s.revoked_at END,
          s.impersonated_by
        FROM sessions s
        LEFT JOIN memberships m ON m.membership_id = s.member_id;

        DROP TABLE sessions;
        ALTER TABLE sessions_v2 RENAME TO sessions;
        CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
        CREATE INDEX idx_sessions_revoked_at ON sessions(revoked_at);
        CREATE INDEX idx_sessions_membership ON sessions(active_membership_id);

        ALTER TABLE team_members RENAME TO team_members_legacy;
        CREATE VIEW team_members AS
          SELECT m.membership_id AS id, m.display_name AS name, u.login, m.role, m.title,
            u.pin_hash, u.has_pin, u.password_hash, u.has_password,
            CASE WHEN m.status = 'active' AND u.status = 'active' THEN 1 ELSE 0 END AS is_active,
            m.created_at
          FROM memberships m JOIN users u ON u.user_id = m.user_id;

        CREATE TRIGGER team_members_insert INSTEAD OF INSERT ON team_members
        BEGIN
          INSERT INTO users
            (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
          VALUES
            ('user:' || NEW.id, LOWER(COALESCE(NEW.login, NEW.id)), NEW.password_hash,
             COALESCE(NEW.has_password, 0), NEW.pin_hash, COALESCE(NEW.has_pin, 0),
             'active',
             COALESCE(NEW.created_at, '${nowIso}'))
          ON CONFLICT(user_id) DO UPDATE SET
            login = excluded.login,
            password_hash = excluded.password_hash,
            has_password = excluded.has_password,
            pin_hash = excluded.pin_hash,
            has_pin = excluded.has_pin,
            status = excluded.status;

          INSERT INTO memberships
            (membership_id, tenant_id, user_id, display_name, role, title, status, created_at, deactivated_at)
          VALUES
            (NEW.id, 'tenant-legacy-default', 'user:' || NEW.id, NEW.name, NEW.role,
             COALESCE(NEW.title, ''), CASE WHEN COALESCE(NEW.is_active, 1) = 1 THEN 'active' ELSE 'disabled' END,
             COALESCE(NEW.created_at, '${nowIso}'),
             CASE WHEN COALESCE(NEW.is_active, 1) = 1 THEN NULL ELSE '${nowIso}' END)
          ON CONFLICT(membership_id) DO UPDATE SET
            display_name = excluded.display_name,
            role = excluded.role,
            title = excluded.title,
            status = excluded.status,
            deactivated_at = excluded.deactivated_at;
        END;

        CREATE TRIGGER team_members_update INSTEAD OF UPDATE ON team_members
        BEGIN
          UPDATE users SET
            login = LOWER(COALESCE(NEW.login, OLD.login)),
            password_hash = NEW.password_hash,
            has_password = NEW.has_password,
            pin_hash = NEW.pin_hash,
            has_pin = NEW.has_pin
          WHERE user_id = 'user:' || OLD.id;

          UPDATE memberships SET
            display_name = NEW.name,
            role = NEW.role,
            title = NEW.title,
            status = CASE WHEN NEW.is_active = 1 THEN 'active' ELSE 'disabled' END,
            deactivated_at = CASE WHEN NEW.is_active = 1 THEN NULL ELSE COALESCE(deactivated_at, '${nowIso}') END
          WHERE membership_id = OLD.id;

          UPDATE sessions SET revoked_at = '${nowIso}'
          WHERE active_membership_id = OLD.id AND revoked_at IS NULL
            AND (NEW.role <> OLD.role OR NEW.is_active <> OLD.is_active
              OR COALESCE(NEW.password_hash, '') <> COALESCE(OLD.password_hash, ''));
        END;

        CREATE TRIGGER team_members_delete INSTEAD OF DELETE ON team_members
        BEGIN
          UPDATE memberships SET status = 'disabled',
            deactivated_at = COALESCE(deactivated_at, '${nowIso}')
          WHERE membership_id = OLD.id;
          UPDATE sessions SET revoked_at = '${nowIso}'
          WHERE active_membership_id = OLD.id AND revoked_at IS NULL;
        END;

      `);

      const legacyMembers = (db.prepare('SELECT COUNT(*) AS c FROM team_members_legacy').get() as { c: number }).c;
      const migratedMemberships = (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c;
      const migratedUsers = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
      const migratedSessionCount = (db.prepare('SELECT COUNT(*) AS c FROM sessions').get() as { c: number }).c;
      if (legacyMembers !== migratedMemberships || legacyMembers !== migratedUsers) {
        throw new Error('0009 identity migration count reconciliation failed');
      }
      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0009 identity migration foreign_key_check failed');
      }
      if (originalSessionCount !== migratedSessionCount) {
        throw new Error('0009 session migration count reconciliation failed');
      }
      db.exec('DROP TABLE team_members_legacy;');
    },
  },
  {
    id: '0010_tenant_business_data',
    run: (db: SqliteDb) => {
      const tenantId = 'tenant-legacy-default';
      const tenant = db.prepare('SELECT tenant_id FROM tenants WHERE tenant_id = ?').get(tenantId);
      if (!tenant) throw new Error('0010 requires the migration-0009 bootstrap tenant');
      const tenantCount = (db.prepare('SELECT COUNT(*) AS c FROM tenants').get() as { c: number }).c;
      if (tenantCount !== 1) throw new Error('0010 preflight requires exactly one bootstrap tenant');

      const count = (table: string) =>
        (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
      const assertNoRows = (sql: string, label: string) => {
        if (db.prepare(sql).get()) throw new Error(`0010 preflight failed: ${label}`);
      };

      // Fail closed before rebuilding anything: never repair or discard orphan business references.
      assertNoRows(`
        SELECT 1 FROM stock_levels s
        LEFT JOIN products p ON p.id = s.product_id
        LEFT JOIN warehouses w ON w.id = s.warehouse_id
        WHERE p.id IS NULL OR w.id IS NULL LIMIT 1
      `, 'orphan stock_levels product/warehouse reference');
      assertNoRows(`
        SELECT 1 FROM transfers t
        LEFT JOIN products p ON p.id = t.product_id
        LEFT JOIN warehouses wf ON wf.id = t.from_warehouse_id
        LEFT JOIN warehouses wt ON wt.id = t.to_warehouse_id
        WHERE p.id IS NULL OR wf.id IS NULL OR wt.id IS NULL LIMIT 1
      `, 'orphan transfers product/from/to warehouse reference');
      assertNoRows(`
        SELECT 1 FROM reservations r
        LEFT JOIN products p ON p.id = r.product_id
        LEFT JOIN warehouses w ON w.id = r.warehouse_id
        WHERE p.id IS NULL OR w.id IS NULL LIMIT 1
      `, 'orphan reservations product/warehouse reference');
      assertNoRows(`
        SELECT 1 FROM transfers WHERE from_warehouse_id = to_warehouse_id LIMIT 1
      `, 'transfer source and destination must be different warehouses');
      assertNoRows(`
        SELECT 1 FROM ledger l
        LEFT JOIN products p ON p.id = l.product_id
        LEFT JOIN warehouses w ON w.id = l.warehouse_id
        LEFT JOIN warehouses wt ON wt.id = l.target_warehouse_id
        WHERE (l.product_id IS NOT NULL AND p.id IS NULL)
           OR (l.warehouse_id IS NOT NULL AND w.id IS NULL)
           OR (l.target_warehouse_id IS NOT NULL AND wt.id IS NULL)
        LIMIT 1
      `, 'orphan ledger product/warehouse reference');

      // actor_id is a canonical Membership ID; the remaining actor columns are immutable display/system snapshots.
      assertNoRows(`
        SELECT 1 FROM ledger l
        LEFT JOIN memberships m
          ON m.membership_id = l.actor_id AND m.tenant_id = '${tenantId}'
        WHERE l.actor_id IS NOT NULL AND m.membership_id IS NULL
        LIMIT 1
      `, 'unclassified ledger actor_id membership reference');
      assertNoRows(`
        SELECT 1 FROM inbound_transit_review_items i
        LEFT JOIN warehouses w ON w.id = i.destination_warehouse_id
        WHERE i.destination_warehouse_id IS NOT NULL AND w.id IS NULL LIMIT 1
      `, 'orphan inbound destination warehouse reference');

      const tables = [
        'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
        'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
      ] as const;
      // Inventory duplicate SKUs without rewriting identities or enforcing the unresolved tenant-unique SKU rule.
      const duplicateSkuGroups = db.prepare(`
        SELECT sku, COUNT(*) AS duplicate_count
        FROM products
        GROUP BY sku
        HAVING COUNT(*) > 1
      `).all() as Array<{ sku: string; duplicate_count: number }>;
      if (duplicateSkuGroups.length > 0) {
        console.warn(
          `0010 SKU collision preflight: ${duplicateSkuGroups.length} duplicate SKU group(s); no unique SKU constraint is applied.`,
        );
      }

      const beforeCounts = Object.fromEntries(tables.map((table) => [table, count(table)]));
      // Preserve AUTOINCREMENT high-water marks, including IDs deleted before this migration.
      const beforeAutoIncrement = db.prepare(
        "SELECT name, seq FROM sqlite_sequence WHERE name IN ('ledger', 'fx_rates')",
      ).all() as Array<{ name: string; seq: number }>;

      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_memberships_tenant_membership
          ON memberships(tenant_id, membership_id);
        CREATE TABLE warehouses_tenant (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          code TEXT NOT NULL,
          city TEXT NOT NULL,
          short_name TEXT NOT NULL,
          address TEXT NOT NULL DEFAULT '',
          is_active INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          UNIQUE (tenant_id, id),
          UNIQUE (tenant_id, code),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
        );
        CREATE TABLE products_tenant (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          sku TEXT NOT NULL,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT '',
          subgroup TEXT NOT NULL DEFAULT '',
          subcategory TEXT NOT NULL DEFAULT '',
          price_stop_usd REAL,
          price_partner_usd REAL,
          price_wholesale_usd REAL,
          price_retail_usd REAL,
          price_site_usd REAL,
          is_archived INTEGER NOT NULL DEFAULT 0,
          version INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL,
          min_stock INTEGER NOT NULL DEFAULT 0,
          UNIQUE (tenant_id, id),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
        );
        CREATE TABLE stock_levels_tenant (
          tenant_id TEXT NOT NULL,
          product_id TEXT NOT NULL,
          warehouse_id TEXT NOT NULL,
          stock INTEGER NOT NULL DEFAULT 0,
          transit INTEGER NOT NULL DEFAULT 0,
          reserve INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (tenant_id, product_id, warehouse_id),
          FOREIGN KEY (tenant_id, product_id) REFERENCES products_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, warehouse_id) REFERENCES warehouses_tenant(tenant_id, id)
        );
        CREATE TABLE transfers_tenant (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          number TEXT NOT NULL,
          product_id TEXT NOT NULL,
          sku TEXT NOT NULL,
          product_name TEXT NOT NULL,
          from_warehouse_id TEXT NOT NULL,
          to_warehouse_id TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          status TEXT NOT NULL,
          comment TEXT NOT NULL DEFAULT '',
          created_by TEXT NOT NULL,
          created_by_role TEXT NOT NULL,
          created_at TEXT NOT NULL,
          completed_at TEXT,
          completed_by TEXT,
          UNIQUE (tenant_id, id),
          UNIQUE (tenant_id, number),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, product_id) REFERENCES products_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, from_warehouse_id) REFERENCES warehouses_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, to_warehouse_id) REFERENCES warehouses_tenant(tenant_id, id)
        );
        CREATE TABLE reservations_tenant (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          number TEXT NOT NULL,
          product_id TEXT NOT NULL,
          sku TEXT NOT NULL,
          product_name TEXT NOT NULL,
          warehouse_id TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          client_name TEXT NOT NULL,
          price_tier TEXT NOT NULL,
          comment TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL,
          created_by TEXT NOT NULL,
          created_by_role TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (tenant_id, id),
          UNIQUE (tenant_id, number),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, product_id) REFERENCES products_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, warehouse_id) REFERENCES warehouses_tenant(tenant_id, id)
        );
        CREATE TABLE ledger_tenant (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tenant_id TEXT NOT NULL,
          entry_uid TEXT NOT NULL UNIQUE,
          ts TEXT NOT NULL,
          action TEXT NOT NULL,
          actor_name TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          warehouse_id TEXT,
          target_warehouse_id TEXT,
          product_id TEXT,
          sku TEXT,
          quantity_delta REAL,
          details TEXT NOT NULL DEFAULT '',
          actor_id TEXT,
          impersonated_by TEXT,
          details_json TEXT,
          UNIQUE (tenant_id, id),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, product_id) REFERENCES products_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, warehouse_id) REFERENCES warehouses_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, target_warehouse_id) REFERENCES warehouses_tenant(tenant_id, id),
          FOREIGN KEY (tenant_id, actor_id) REFERENCES memberships(tenant_id, membership_id)
        );
        CREATE TABLE settings_tenant (
          tenant_id TEXT NOT NULL,
          key TEXT NOT NULL,
          value TEXT NOT NULL,
          PRIMARY KEY (tenant_id, key),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
        );
        CREATE TABLE fx_rates_tenant (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tenant_id TEXT NOT NULL,
          cbr_rate REAL NOT NULL,
          source TEXT NOT NULL,
          rate_date TEXT NOT NULL,
          fetched_at TEXT NOT NULL,
          effective_rate REAL,
          manual_override REAL,
          markup_percent REAL NOT NULL DEFAULT 0,
          actor_name TEXT,
          UNIQUE (tenant_id, id),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
        );
        CREATE TABLE sequences_tenant (
          tenant_id TEXT NOT NULL,
          name TEXT NOT NULL,
          value INTEGER NOT NULL,
          PRIMARY KEY (tenant_id, name),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
        );
        CREATE TABLE inbound_transit_review_items_tenant (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          source_hash TEXT NOT NULL,
          source_file_name TEXT NOT NULL,
          source_row INTEGER NOT NULL,
          sku TEXT NOT NULL,
          product_name TEXT NOT NULL,
          quantity INTEGER NOT NULL CHECK (quantity > 0),
          status TEXT NOT NULL DEFAULT 'requires_details'
            CHECK (status IN ('requires_details', 'converted_to_inbound_shipment', 'closed_without_shipment')),
          sender TEXT,
          destination_warehouse_id TEXT,
          shipment_date TEXT,
          expected_arrival_date TEXT,
          converted_shipment_id TEXT,
          closure_reason TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (tenant_id, source_hash, source_row),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, destination_warehouse_id) REFERENCES warehouses_tenant(tenant_id, id)
        );

        INSERT INTO warehouses_tenant (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
          SELECT id, 'tenant-legacy-default', code, city, short_name, address, is_active, sort_order, created_at FROM warehouses;
        INSERT INTO products_tenant (id, tenant_id, sku, name, category, subgroup, subcategory,
          price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd,
          price_site_usd, is_archived, version, updated_at, min_stock)
          SELECT id, 'tenant-legacy-default', sku, name, category, subgroup, subcategory, price_stop_usd,
          price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
          is_archived, version, updated_at, min_stock FROM products;
        INSERT INTO stock_levels_tenant (tenant_id, product_id, warehouse_id, stock, transit, reserve)
          SELECT 'tenant-legacy-default', product_id, warehouse_id, stock, transit, reserve FROM stock_levels;
        INSERT INTO transfers_tenant (id, tenant_id, number, product_id, sku, product_name,
          from_warehouse_id, to_warehouse_id, quantity, status, comment, created_by,
          created_by_role, created_at, completed_at, completed_by)
          SELECT id, 'tenant-legacy-default', number, product_id, sku, product_name, from_warehouse_id,
          to_warehouse_id, quantity, status, comment, created_by, created_by_role,
          created_at, completed_at, completed_by FROM transfers;
        INSERT INTO reservations_tenant (id, tenant_id, number, product_id, sku, product_name,
          warehouse_id, quantity, client_name, price_tier, comment, status, created_by,
          created_by_role, created_at, updated_at)
          SELECT id, 'tenant-legacy-default', number, product_id, sku, product_name, warehouse_id, quantity,
          client_name, price_tier, comment, status, created_by, created_by_role,
          created_at, updated_at FROM reservations;
        INSERT INTO ledger_tenant (id, tenant_id, entry_uid, ts, action, actor_name, actor_role,
          warehouse_id, target_warehouse_id, product_id, sku, quantity_delta, details,
          actor_id, impersonated_by, details_json)
          SELECT id, 'tenant-legacy-default', entry_uid, ts, action, actor_name, actor_role, warehouse_id,
          target_warehouse_id, product_id, sku, quantity_delta, details, actor_id,
          impersonated_by, details_json FROM ledger;
        INSERT INTO settings_tenant (tenant_id, key, value) SELECT 'tenant-legacy-default', key, value FROM settings;
        INSERT INTO fx_rates_tenant (id, tenant_id, cbr_rate, source, rate_date, fetched_at,
          effective_rate, manual_override, markup_percent, actor_name)
          SELECT id, 'tenant-legacy-default', cbr_rate, source, rate_date, fetched_at, effective_rate,
          manual_override, markup_percent, actor_name FROM fx_rates;
        INSERT INTO sequences_tenant (tenant_id, name, value) SELECT 'tenant-legacy-default', name, value FROM sequences;
        INSERT INTO inbound_transit_review_items_tenant (id, tenant_id, source_hash, source_file_name,
          source_row, sku, product_name, quantity, status, sender, destination_warehouse_id,
          shipment_date, expected_arrival_date, converted_shipment_id, closure_reason,
          created_at, updated_at)
          SELECT id, 'tenant-legacy-default', source_hash, source_file_name, source_row, sku, product_name, quantity,
          status, sender, destination_warehouse_id, shipment_date, expected_arrival_date,
          converted_shipment_id, closure_reason, created_at, updated_at
          FROM inbound_transit_review_items;
      `);

      const assertSameKeys = (oldSql: string, newSql: string, label: string) => {
          const oldOnly = db.prepare(`SELECT 1 FROM (${oldSql} EXCEPT ${newSql}) LIMIT 1`).get();
          const newOnly = db.prepare(`SELECT 1 FROM (${newSql} EXCEPT ${oldSql}) LIMIT 1`).get();
          if (oldOnly || newOnly) throw new Error(`0010 stable-key reconciliation failed for ${label}`);
        };
      const keyChecks: Array<[string, string, string]> = [
          ['SELECT id FROM warehouses', 'SELECT id FROM warehouses_tenant', 'warehouses.id'],
          ['SELECT id FROM products', 'SELECT id FROM products_tenant', 'products.id'],
          ['SELECT product_id, warehouse_id FROM stock_levels', 'SELECT product_id, warehouse_id FROM stock_levels_tenant', 'stock_levels product/warehouse'],
          ['SELECT id FROM transfers', 'SELECT id FROM transfers_tenant', 'transfers.id'],
          ['SELECT id FROM reservations', 'SELECT id FROM reservations_tenant', 'reservations.id'],
          ['SELECT id, entry_uid FROM ledger', 'SELECT id, entry_uid FROM ledger_tenant', 'ledger.id/entry_uid'],
          ['SELECT key FROM settings', 'SELECT key FROM settings_tenant', 'settings.key'],
          ['SELECT id FROM fx_rates', 'SELECT id FROM fx_rates_tenant', 'fx_rates.id'],
          ['SELECT name FROM sequences', 'SELECT name FROM sequences_tenant', 'sequences.name'],
          ['SELECT id, source_hash, source_row FROM inbound_transit_review_items', 'SELECT id, source_hash, source_row FROM inbound_transit_review_items_tenant', 'inbound review identity'],
        ];
      for (const [oldSql, newSql, label] of keyChecks) assertSameKeys(oldSql, newSql, label);


      db.exec(`
        DROP TABLE stock_levels;
        DROP TABLE transfers;
        DROP TABLE reservations;
        DROP TABLE ledger;
        DROP TABLE inbound_transit_review_items;
        DROP TABLE warehouses;
        DROP TABLE products;
        DROP TABLE settings;
        DROP TABLE fx_rates;
        DROP TABLE sequences;

        ALTER TABLE warehouses_tenant RENAME TO warehouses;
        ALTER TABLE products_tenant RENAME TO products;
        ALTER TABLE stock_levels_tenant RENAME TO stock_levels;
        ALTER TABLE transfers_tenant RENAME TO transfers;
        ALTER TABLE reservations_tenant RENAME TO reservations;
        ALTER TABLE ledger_tenant RENAME TO ledger;
        ALTER TABLE settings_tenant RENAME TO settings;
        ALTER TABLE fx_rates_tenant RENAME TO fx_rates;
        ALTER TABLE sequences_tenant RENAME TO sequences;
        ALTER TABLE inbound_transit_review_items_tenant RENAME TO inbound_transit_review_items;

        CREATE INDEX idx_products_sku ON products(sku);
        CREATE INDEX idx_products_tenant_sku ON products(tenant_id, sku);
        CREATE INDEX idx_products_active_cat ON products(is_archived, category);
        CREATE INDEX idx_stock_levels_warehouse ON stock_levels(tenant_id, warehouse_id);
        CREATE INDEX idx_transfers_status ON transfers(tenant_id, status);
        CREATE INDEX idx_transfers_product ON transfers(tenant_id, product_id);
        CREATE INDEX idx_transfers_from_warehouse ON transfers(tenant_id, from_warehouse_id);
        CREATE INDEX idx_transfers_to_warehouse ON transfers(tenant_id, to_warehouse_id);
        CREATE INDEX idx_reservations_status ON reservations(tenant_id, status);
        CREATE INDEX idx_reservations_warehouse ON reservations(tenant_id, warehouse_id, status);
        CREATE INDEX idx_reservations_product ON reservations(tenant_id, product_id);
        CREATE INDEX idx_ledger_ts ON ledger(tenant_id, ts);
        CREATE INDEX idx_ledger_product ON ledger(tenant_id, product_id);
        CREATE INDEX idx_ledger_action ON ledger(action, id DESC);
        CREATE INDEX idx_ledger_actor_name ON ledger(actor_name);
        CREATE INDEX idx_ledger_actor_id ON ledger(actor_id);
        CREATE INDEX idx_fx_rates_id ON fx_rates(tenant_id, id DESC);
        CREATE INDEX idx_inbound_transit_review_status
          ON inbound_transit_review_items(tenant_id, status, created_at);
        CREATE INDEX idx_inbound_transit_review_sku
          ON inbound_transit_review_items(tenant_id, sku);
        CREATE INDEX idx_inbound_transit_review_destination
          ON inbound_transit_review_items(tenant_id, destination_warehouse_id);

        DROP TRIGGER IF EXISTS team_members_insert;
        DROP TRIGGER IF EXISTS team_members_update;
        DROP TRIGGER IF EXISTS team_members_delete;
        DROP VIEW IF EXISTS team_members;
      `);

      // Rebuilding AUTOINCREMENT tables otherwise resets the sequence to the largest surviving row ID.
      // Restore the pre-migration high-water mark so previously issued IDs are never reused.
      const sequenceRows = db.prepare(
        "SELECT name, seq FROM sqlite_sequence WHERE name IN ('ledger', 'fx_rates')",
      ).all() as Array<{ name: string; seq: number }>;
      for (const { name, seq } of beforeAutoIncrement) {
        const current = sequenceRows.find((row) => row.name === name);
        if (!current) {
          db.prepare('INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)').run(name, seq);
        } else if (current.seq < seq) {
          db.prepare('UPDATE sqlite_sequence SET seq = ? WHERE name = ?').run(seq, name);
        }
      }

      for (const table of tables) {
        const after = count(table);
        if (beforeCounts[table] !== after) {
          throw new Error(`0010 row-count reconciliation failed for ${table}: ${beforeCounts[table]} -> ${after}`);
        }
      }
      const fkErrors = db.pragma('foreign_key_check') as unknown[];
      if (fkErrors.length > 0) throw new Error('0010 foreign_key_check failed');
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0010 integrity_check failed');
      }
    },
  },
  {
    id: '0011_warehouse_grants',
    run: (db: SqliteDb) => {
      db.exec(`
        CREATE TABLE warehouse_grants (
          grant_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, membership_id TEXT NOT NULL,
          warehouse_id TEXT NOT NULL, granted_by_membership_id TEXT NOT NULL, granted_at TEXT NOT NULL,
          grant_reason TEXT NOT NULL CHECK (length(trim(grant_reason)) > 0),
          revoked_by_membership_id TEXT, revoked_at TEXT, revoke_reason TEXT,
          CHECK (
            (revoked_by_membership_id IS NULL AND revoked_at IS NULL AND revoke_reason IS NULL)
            OR (revoked_by_membership_id IS NOT NULL AND revoked_at IS NOT NULL
              AND revoke_reason IS NOT NULL AND length(trim(revoke_reason)) > 0)
          ),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, membership_id) REFERENCES memberships(tenant_id, membership_id),
          FOREIGN KEY (tenant_id, warehouse_id) REFERENCES warehouses(tenant_id, id),
          FOREIGN KEY (tenant_id, granted_by_membership_id) REFERENCES memberships(tenant_id, membership_id),
          FOREIGN KEY (tenant_id, revoked_by_membership_id) REFERENCES memberships(tenant_id, membership_id)
        );
        CREATE UNIQUE INDEX idx_warehouse_grants_one_active
          ON warehouse_grants(tenant_id, membership_id, warehouse_id) WHERE revoked_at IS NULL;
        CREATE INDEX idx_warehouse_grants_membership_history
          ON warehouse_grants(tenant_id, membership_id, granted_at DESC);
        CREATE INDEX idx_warehouse_grants_warehouse
          ON warehouse_grants(tenant_id, warehouse_id, revoked_at);
      `);
      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) throw new Error('0011 warehouse_grants foreign_key_check failed');
    },
  },
  {
    id: '0012_async_catalog_exports',
    sql: `
      CREATE TABLE export_jobs (
        job_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, requester_membership_id TEXT NOT NULL,
        requester_role TEXT NOT NULL CHECK (requester_role IN ('admin', 'storekeeper')),
        export_kind TEXT NOT NULL CHECK (export_kind IN ('catalog_full', 'warehouse_operational')),
        filters_json TEXT NOT NULL, warehouse_ids_json TEXT NOT NULL, schema_version TEXT NOT NULL,
        operation_id TEXT NOT NULL, payload_hash TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('queued', 'running', 'succeeded', 'failed', 'cancelled', 'expired')),
        attempt_count INTEGER NOT NULL DEFAULT 0, progress_processed INTEGER NOT NULL DEFAULT 0,
        progress_total INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        started_at TEXT, finished_at TEXT, expires_at TEXT, lease_until TEXT,
        row_count INTEGER, byte_size INTEGER, sha256 TEXT, storage_key TEXT, error_code TEXT,
        UNIQUE (tenant_id, requester_membership_id, operation_id), UNIQUE (tenant_id, job_id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
        FOREIGN KEY (tenant_id, requester_membership_id) REFERENCES memberships(tenant_id, membership_id)
      );
      CREATE INDEX idx_export_jobs_queue ON export_jobs(state, created_at);
      CREATE INDEX idx_export_jobs_tenant_requester ON export_jobs(tenant_id, requester_membership_id, created_at DESC);
      CREATE INDEX idx_export_jobs_expiry ON export_jobs(expires_at);
      CREATE TABLE export_download_grants (
        grant_hash TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, job_id TEXT NOT NULL, membership_id TEXT NOT NULL,
        artifact_sha256 TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
        consumed_at TEXT, revoked_at TEXT,
        FOREIGN KEY (tenant_id, job_id) REFERENCES export_jobs(tenant_id, job_id),
        FOREIGN KEY (tenant_id, membership_id) REFERENCES memberships(tenant_id, membership_id)
      );
      CREATE INDEX idx_export_download_grants_job ON export_download_grants(tenant_id, job_id, expires_at);
      CREATE TABLE export_audit (
        audit_id INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id TEXT NOT NULL, job_id TEXT,
        actor_membership_id TEXT, actor_role TEXT NOT NULL,
        event_type TEXT NOT NULL CHECK (event_type IN ('requested', 'denied', 'started', 'succeeded', 'failed', 'cancelled', 'grant_issued', 'downloaded', 'expired', 'cleanup_failed')),
        export_kind TEXT NOT NULL, warehouse_scope_json TEXT NOT NULL, filters_json TEXT NOT NULL,
        schema_version TEXT NOT NULL, row_count INTEGER, byte_size INTEGER, outcome TEXT NOT NULL, created_at TEXT NOT NULL,
        FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
        FOREIGN KEY (tenant_id, actor_membership_id) REFERENCES memberships(tenant_id, membership_id)
      );
      CREATE TRIGGER export_audit_no_update BEFORE UPDATE ON export_audit
        BEGIN SELECT RAISE(ABORT, 'export_audit is append-only'); END;
      CREATE TRIGGER export_audit_no_delete BEFORE DELETE ON export_audit
        BEGIN SELECT RAISE(ABORT, 'export_audit is append-only'); END;
      CREATE INDEX idx_export_audit_tenant_created ON export_audit(tenant_id, created_at DESC);
      CREATE INDEX idx_export_audit_job ON export_audit(tenant_id, job_id, created_at);
    `,
  },
  {
    id: '0013_resource_creator_membership_attribution',
    run: (db: SqliteDb) => {
      db.exec(`
        ALTER TABLE reservations ADD COLUMN creator_membership_id TEXT REFERENCES memberships(membership_id);
        ALTER TABLE transfers ADD COLUMN creator_membership_id TEXT REFERENCES memberships(membership_id);

        UPDATE reservations
        SET creator_membership_id = (
          SELECT MIN(m.membership_id)
          FROM memberships m
          WHERE m.tenant_id = reservations.tenant_id
            AND lower(trim(m.display_name)) = lower(trim(reservations.created_by))
            AND m.role = reservations.created_by_role
          GROUP BY m.tenant_id
          HAVING COUNT(*) = 1
        )
        WHERE creator_membership_id IS NULL;

        UPDATE transfers
        SET creator_membership_id = (
          SELECT MIN(m.membership_id)
          FROM memberships m
          WHERE m.tenant_id = transfers.tenant_id
            AND lower(trim(m.display_name)) = lower(trim(transfers.created_by))
            AND m.role = transfers.created_by_role
          GROUP BY m.tenant_id
          HAVING COUNT(*) = 1
        )
        WHERE creator_membership_id IS NULL;

        CREATE INDEX idx_reservations_creator_membership
          ON reservations(tenant_id, creator_membership_id, created_at DESC);
        CREATE INDEX idx_transfers_creator_membership
          ON transfers(tenant_id, creator_membership_id, created_at DESC);

        CREATE TRIGGER reservations_creator_membership_tenant_insert
        BEFORE INSERT ON reservations
        WHEN NEW.creator_membership_id IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM memberships
          WHERE membership_id = NEW.creator_membership_id AND tenant_id = NEW.tenant_id
        )
        BEGIN SELECT RAISE(ABORT, 'reservation creator membership tenant mismatch'); END;

        CREATE TRIGGER reservations_creator_membership_tenant_update
        BEFORE UPDATE OF creator_membership_id, tenant_id ON reservations
        WHEN NEW.creator_membership_id IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM memberships
          WHERE membership_id = NEW.creator_membership_id AND tenant_id = NEW.tenant_id
        )
        BEGIN SELECT RAISE(ABORT, 'reservation creator membership tenant mismatch'); END;

        CREATE TRIGGER transfers_creator_membership_tenant_insert
        BEFORE INSERT ON transfers
        WHEN NEW.creator_membership_id IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM memberships
          WHERE membership_id = NEW.creator_membership_id AND tenant_id = NEW.tenant_id
        )
        BEGIN SELECT RAISE(ABORT, 'transfer creator membership tenant mismatch'); END;

        CREATE TRIGGER transfers_creator_membership_tenant_update
        BEFORE UPDATE OF creator_membership_id, tenant_id ON transfers
        WHEN NEW.creator_membership_id IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM memberships
          WHERE membership_id = NEW.creator_membership_id AND tenant_id = NEW.tenant_id
        )
        BEGIN SELECT RAISE(ABORT, 'transfer creator membership tenant mismatch'); END;
      `);

      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0013 resource creator attribution foreign_key_check failed');
      }
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0013 resource creator attribution integrity_check failed');
      }
    },
  },
  {
    id: '0014_audit_append_only_hash_chain',
    run: (db: SqliteDb) => {
      db.exec(`
        CREATE TABLE audit_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id),
          chain_seq INTEGER NOT NULL,
          entry_uid TEXT NOT NULL UNIQUE,
          ledger_entry_uid TEXT,
          ts TEXT NOT NULL,
          action TEXT NOT NULL,
          actor_id TEXT,
          actor_name TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          impersonated_by TEXT,
          warehouse_id TEXT,
          target_warehouse_id TEXT,
          product_id TEXT,
          sku TEXT,
          quantity_delta INTEGER,
          details TEXT NOT NULL DEFAULT '',
          details_json TEXT,
          prev_hash TEXT NOT NULL,
          entry_hash TEXT NOT NULL,
          UNIQUE(tenant_id, chain_seq)
        );

        CREATE INDEX idx_audit_events_tenant_seq
          ON audit_events(tenant_id, chain_seq ASC);
      `);

      const existingRows = db.prepare(`
        SELECT tenant_id, entry_uid, ts, action, actor_id, actor_name, actor_role,
               impersonated_by, warehouse_id, target_warehouse_id, product_id, sku,
               quantity_delta, details, details_json
        FROM ledger
        ORDER BY tenant_id ASC, id ASC
      `).all() as Array<{
        tenant_id: string;
        entry_uid: string;
        ts: string;
        action: string;
        actor_id: string | null;
        actor_name: string;
        actor_role: string;
        impersonated_by: string | null;
        warehouse_id: string | null;
        target_warehouse_id: string | null;
        product_id: string | null;
        sku: string | null;
        quantity_delta: number | null;
        details: string;
        details_json: string | null;
      }>;

      const insertAudit = db.prepare(`
        INSERT INTO audit_events (
          tenant_id, chain_seq, entry_uid, ledger_entry_uid, ts, action,
          actor_id, actor_name, actor_role, impersonated_by, warehouse_id,
          target_warehouse_id, product_id, sku, quantity_delta, details,
          details_json, prev_hash, entry_hash
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const chainStateByTenant = new Map<string, { seq: number; hash: string }>();
      for (const row of existingRows) {
        const prev = chainStateByTenant.get(row.tenant_id) ?? { seq: 0, hash: AUDIT_GENESIS_HASH };
        const chainSeq = prev.seq + 1;
        const auditUid = `aud-${row.entry_uid}`;
        const entryHash = computeAuditEntryHash({
          tenantId: row.tenant_id,
          chainSeq,
          entryUid: auditUid,
          ledgerEntryUid: row.entry_uid,
          ts: row.ts,
          action: row.action,
          actorId: row.actor_id,
          actorName: row.actor_name,
          actorRole: row.actor_role,
          impersonatedBy: row.impersonated_by,
          warehouseId: row.warehouse_id,
          targetWarehouseId: row.target_warehouse_id,
          productId: row.product_id,
          sku: row.sku,
          quantityDelta: row.quantity_delta,
          details: row.details ?? '',
          detailsJson: row.details_json,
          prevHash: prev.hash,
        });
        insertAudit.run(
          row.tenant_id,
          chainSeq,
          auditUid,
          row.entry_uid,
          row.ts,
          row.action,
          row.actor_id,
          row.actor_name,
          row.actor_role,
          row.impersonated_by,
          row.warehouse_id,
          row.target_warehouse_id,
          row.product_id,
          row.sku,
          row.quantity_delta,
          row.details ?? '',
          row.details_json,
          prev.hash,
          entryHash,
        );
        chainStateByTenant.set(row.tenant_id, { seq: chainSeq, hash: entryHash });
      }

      db.exec(`
        CREATE TRIGGER audit_events_append_only_no_update
        BEFORE UPDATE ON audit_events
        BEGIN SELECT RAISE(ABORT, 'audit_events is append-only: UPDATE forbidden'); END;

        CREATE TRIGGER audit_events_append_only_no_delete
        BEFORE DELETE ON audit_events
        BEGIN SELECT RAISE(ABORT, 'audit_events is append-only: DELETE forbidden'); END;
      `);

      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0014 audit_events foreign_key_check failed');
      }
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0014 audit_events integrity_check failed');
      }
    },
  },
  {
    id: '0015_audit_retention_and_legal_hold',
    run: (db: SqliteDb) => {
      db.exec(`
        CREATE TABLE audit_retention_policy (
          tenant_id TEXT PRIMARY KEY REFERENCES tenants(tenant_id),
          retention_days INTEGER NOT NULL DEFAULT 1825 CHECK(retention_days >= 1825),
          updated_at TEXT NOT NULL,
          updated_by_membership_id TEXT
        );

        CREATE TABLE audit_legal_holds (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id),
          reason TEXT NOT NULL,
          active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
          created_by_membership_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          released_by_membership_id TEXT,
          released_at TEXT
        );

        CREATE INDEX idx_audit_legal_holds_tenant_active
          ON audit_legal_holds(tenant_id, active, created_at DESC);

        INSERT OR IGNORE INTO audit_retention_policy (tenant_id, retention_days, updated_at, updated_by_membership_id)
        SELECT tenant_id, 1825, datetime('now'), NULL FROM tenants;
      `);

      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0015 audit_retention_and_legal_hold foreign_key_check failed');
      }
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0015 audit_retention_and_legal_hold integrity_check failed');
      }
    },
  },
  {
    id: '0016_product_identity_and_lifecycle',
    run: (db: SqliteDb) => {
      const existingProducts = db
        .prepare('SELECT id, tenant_id, sku, is_archived, updated_at FROM products ORDER BY rowid')
        .all() as Array<{
          id: string;
          tenant_id: string;
          sku: string;
          is_archived: number;
          updated_at: string;
        }>;

      const seenByTenantSku = new Map<string, string[]>();
      for (const row of existingProducts) {
        const norm = normalizeSku(row.sku ?? '');
        if (!norm) {
          throw new Error(
            `0016 preflight failed: product ${row.id} in tenant ${row.tenant_id} has a blank SKU`,
          );
        }
        const key = `${row.tenant_id}\0${norm}`;
        const ids = seenByTenantSku.get(key) ?? [];
        ids.push(row.id);
        seenByTenantSku.set(key, ids);
      }

      const duplicateGroups = [...seenByTenantSku.entries()]
        .filter(([, ids]) => ids.length > 1)
        .map(([key, ids]) => {
          const [tenantId, normSku] = key.split('\0');
          return `${tenantId}:${normSku} (${ids.join(', ')})`;
        });
      if (duplicateGroups.length > 0) {
        throw new Error(
          `0016 preflight failed: duplicate normalized SKU(s) detected across active/archived products: ${duplicateGroups.join('; ')}`,
        );
      }

      db.exec(`
        ALTER TABLE products ADD COLUMN sku_normalized TEXT NOT NULL DEFAULT '';
        ALTER TABLE products ADD COLUMN sale_state TEXT NOT NULL DEFAULT 'sellable'
          CHECK (sale_state IN ('sellable', 'not_for_sale'));
        ALTER TABLE products ADD COLUMN archived_at TEXT;
        ALTER TABLE products ADD COLUMN archived_by_membership_id TEXT REFERENCES memberships(membership_id);
        ALTER TABLE products ADD COLUMN archive_reason TEXT;
        ALTER TABLE products ADD COLUMN restored_at TEXT;
        ALTER TABLE products ADD COLUMN restored_by_membership_id TEXT REFERENCES memberships(membership_id);
      `);

      const backfillStmt = db.prepare(`
        UPDATE products
        SET sku_normalized = ?,
            archived_at = CASE WHEN is_archived = 1 AND archived_at IS NULL THEN updated_at ELSE archived_at END
        WHERE id = ?
      `);
      for (const row of existingProducts) {
        backfillStmt.run(normalizeSku(row.sku), row.id);
      }

      db.exec(`
        DROP INDEX IF EXISTS idx_products_tenant_sku;
        CREATE UNIQUE INDEX uq_products_tenant_sku_norm
          ON products(
            tenant_id,
            CASE WHEN length(trim(sku_normalized)) > 0 THEN sku_normalized ELSE lower(trim(sku)) END
          );
        CREATE INDEX idx_products_tenant_archived_sale
          ON products(tenant_id, is_archived, sale_state, category);

        CREATE TRIGGER products_prevent_hard_delete
        BEFORE DELETE ON products
        BEGIN
          SELECT RAISE(ABORT, 'products cannot be hard-deleted; use archive lifecycle');
        END;

        CREATE TRIGGER products_prevent_identity_mutation
        BEFORE UPDATE OF id, tenant_id ON products
        WHEN NEW.id != OLD.id OR NEW.tenant_id != OLD.tenant_id
        BEGIN
          SELECT RAISE(ABORT, 'product identity (id, tenant_id) is immutable');
        END;

        CREATE TRIGGER products_require_nonempty_sku_insert
        BEFORE INSERT ON products
        WHEN length(trim(NEW.sku)) = 0
        BEGIN
          SELECT RAISE(ABORT, 'products.sku must not be empty');
        END;

        CREATE TRIGGER products_require_nonempty_sku_update
        BEFORE UPDATE OF sku ON products
        WHEN length(trim(NEW.sku)) = 0
        BEGIN
          SELECT RAISE(ABORT, 'products.sku must not be empty');
        END;

        CREATE TRIGGER products_lifecycle_actor_tenant_insert
        BEFORE INSERT ON products
        WHEN (
          NEW.archived_by_membership_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM memberships m
            WHERE m.membership_id = NEW.archived_by_membership_id AND m.tenant_id = NEW.tenant_id
          )
        ) OR (
          NEW.restored_by_membership_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM memberships m
            WHERE m.membership_id = NEW.restored_by_membership_id AND m.tenant_id = NEW.tenant_id
          )
        )
        BEGIN
          SELECT RAISE(ABORT, 'product lifecycle actor membership must belong to product tenant');
        END;

        CREATE TRIGGER products_lifecycle_actor_tenant_update
        BEFORE UPDATE OF archived_by_membership_id, restored_by_membership_id, tenant_id ON products
        WHEN (
          NEW.archived_by_membership_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM memberships m
            WHERE m.membership_id = NEW.archived_by_membership_id AND m.tenant_id = NEW.tenant_id
          )
        ) OR (
          NEW.restored_by_membership_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM memberships m
            WHERE m.membership_id = NEW.restored_by_membership_id AND m.tenant_id = NEW.tenant_id
          )
        )
        BEGIN
          SELECT RAISE(ABORT, 'product lifecycle actor membership must belong to product tenant');
        END;
      `);

      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0016 product_identity_and_lifecycle foreign_key_check failed');
      }
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0016 product_identity_and_lifecycle integrity_check failed');
      }
    },
  },
  {
    id: '0017_controlled_taxonomy',
    run: (db: SqliteDb) => {
      db.exec(`
        CREATE TABLE taxonomy_nodes (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          parent_id TEXT,
          level TEXT NOT NULL CHECK (level IN ('category', 'subcategory', 'subgroup')),
          name TEXT NOT NULL,
          name_normalized TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          UNIQUE (tenant_id, id),
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, parent_id) REFERENCES taxonomy_nodes(tenant_id, id)
        );

        CREATE UNIQUE INDEX uq_taxonomy_nodes_tenant_parent_name
          ON taxonomy_nodes(tenant_id, COALESCE(parent_id, ''), level, name_normalized);

        CREATE INDEX idx_taxonomy_nodes_tenant_level_status
          ON taxonomy_nodes(tenant_id, level, status, sort_order, name_normalized, id);

        CREATE TABLE taxonomy_aliases (
          alias_id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          target_node_id TEXT NOT NULL,
          alias TEXT NOT NULL,
          alias_normalized TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'manual',
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
          approved_by_membership_id TEXT REFERENCES memberships(membership_id),
          approved_at TEXT NOT NULL,
          revoked_by_membership_id TEXT REFERENCES memberships(membership_id),
          revoked_at TEXT,
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, target_node_id) REFERENCES taxonomy_nodes(tenant_id, id)
        );

        CREATE UNIQUE INDEX uq_taxonomy_aliases_active
          ON taxonomy_aliases(tenant_id, target_node_id, alias_normalized)
          WHERE status = 'active';

        CREATE INDEX idx_taxonomy_aliases_lookup
          ON taxonomy_aliases(tenant_id, alias_normalized, status);

        CREATE TRIGGER taxonomy_nodes_require_nonempty_name_insert
        BEFORE INSERT ON taxonomy_nodes
        WHEN length(trim(NEW.name)) = 0 OR length(trim(NEW.name_normalized)) = 0
        BEGIN
          SELECT RAISE(ABORT, 'taxonomy_nodes.name must not be empty');
        END;

        CREATE TRIGGER taxonomy_nodes_require_nonempty_name_update
        BEFORE UPDATE OF name, name_normalized ON taxonomy_nodes
        WHEN length(trim(NEW.name)) = 0 OR length(trim(NEW.name_normalized)) = 0
        BEGIN
          SELECT RAISE(ABORT, 'taxonomy_nodes.name must not be empty');
        END;

        CREATE TRIGGER taxonomy_nodes_prevent_identity_mutation
        BEFORE UPDATE OF id, tenant_id, level ON taxonomy_nodes
        WHEN NEW.id != OLD.id OR NEW.tenant_id != OLD.tenant_id OR NEW.level != OLD.level
        BEGIN
          SELECT RAISE(ABORT, 'taxonomy node identity (id, tenant_id, level) is immutable');
        END;

        CREATE TRIGGER taxonomy_nodes_enforce_hierarchy_insert
        BEFORE INSERT ON taxonomy_nodes
        WHEN (NEW.parent_id IS NOT NULL AND NEW.parent_id = NEW.id)
          OR (NEW.level = 'category' AND NEW.parent_id IS NOT NULL)
          OR (NEW.level = 'subcategory' AND (
            NEW.parent_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes p
              WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.parent_id AND p.level = 'category'
            )
          ))
          OR (NEW.level = 'subgroup' AND (
            NEW.parent_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes p
              WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.parent_id AND p.level = 'subcategory'
            )
          ))
        BEGIN
          SELECT RAISE(ABORT, 'taxonomy parent-child hierarchy violation');
        END;

        CREATE TRIGGER taxonomy_nodes_enforce_hierarchy_update
        BEFORE UPDATE OF parent_id, level, tenant_id ON taxonomy_nodes
        WHEN (NEW.parent_id IS NOT NULL AND NEW.parent_id = NEW.id)
          OR (NEW.level = 'category' AND NEW.parent_id IS NOT NULL)
          OR (NEW.level = 'subcategory' AND (
            NEW.parent_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes p
              WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.parent_id AND p.level = 'category'
            )
          ))
          OR (NEW.level = 'subgroup' AND (
            NEW.parent_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes p
              WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.parent_id AND p.level = 'subcategory'
            )
          ))
        BEGIN
          SELECT RAISE(ABORT, 'taxonomy parent-child hierarchy violation');
        END;

        CREATE TRIGGER taxonomy_nodes_prevent_hard_delete
        BEFORE DELETE ON taxonomy_nodes
        BEGIN
          SELECT RAISE(ABORT, 'taxonomy nodes cannot be hard-deleted; use archive lifecycle');
        END;

        ALTER TABLE products ADD COLUMN category_id TEXT;
        ALTER TABLE products ADD COLUMN subcategory_id TEXT;
        ALTER TABLE products ADD COLUMN subgroup_id TEXT;

        CREATE INDEX idx_products_tenant_taxonomy
          ON products(tenant_id, category_id, subcategory_id, subgroup_id);

        CREATE TRIGGER products_taxonomy_integrity_insert
        BEFORE INSERT ON products
        WHEN (
          NEW.category_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM taxonomy_nodes c
            WHERE c.tenant_id = NEW.tenant_id AND c.id = NEW.category_id AND c.level = 'category'
          )
        ) OR (
          NEW.subcategory_id IS NOT NULL AND (
            NEW.category_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes sc
              WHERE sc.tenant_id = NEW.tenant_id AND sc.id = NEW.subcategory_id
                AND sc.level = 'subcategory' AND sc.parent_id = NEW.category_id
            )
          )
        ) OR (
          NEW.subgroup_id IS NOT NULL AND (
            NEW.subcategory_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes sg
              WHERE sg.tenant_id = NEW.tenant_id AND sg.id = NEW.subgroup_id
                AND sg.level = 'subgroup' AND sg.parent_id = NEW.subcategory_id
            )
          )
        )
        BEGIN
          SELECT RAISE(ABORT, 'products taxonomy references violate tenant/parent-child hierarchy');
        END;

        CREATE TRIGGER products_taxonomy_integrity_update
        BEFORE UPDATE OF category_id, subcategory_id, subgroup_id, tenant_id ON products
        WHEN (
          NEW.category_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM taxonomy_nodes c
            WHERE c.tenant_id = NEW.tenant_id AND c.id = NEW.category_id AND c.level = 'category'
          )
        ) OR (
          NEW.subcategory_id IS NOT NULL AND (
            NEW.category_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes sc
              WHERE sc.tenant_id = NEW.tenant_id AND sc.id = NEW.subcategory_id
                AND sc.level = 'subcategory' AND sc.parent_id = NEW.category_id
            )
          )
        ) OR (
          NEW.subgroup_id IS NOT NULL AND (
            NEW.subcategory_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM taxonomy_nodes sg
              WHERE sg.tenant_id = NEW.tenant_id AND sg.id = NEW.subgroup_id
                AND sg.level = 'subgroup' AND sg.parent_id = NEW.subcategory_id
            )
          )
        )
        BEGIN
          SELECT RAISE(ABORT, 'products taxonomy references violate tenant/parent-child hierarchy');
        END;
      `);

      // Seed default root category 'Трансиверы' for all existing tenants and backfill
      // existing product classification paths in deterministic rowid order.
      const nowIso = new Date().toISOString();
      const findNodeStmt = db.prepare(`
        SELECT id FROM taxonomy_nodes
        WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '') AND level = ? AND name_normalized = ?
      `);
      const nextSortOrderStmt = db.prepare(`
        SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
        FROM taxonomy_nodes
        WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '') AND level = ?
      `);
      const insertNodeStmt = db.prepare(`
        INSERT INTO taxonomy_nodes
          (id, tenant_id, parent_id, level, name, name_normalized, status, sort_order, created_at, updated_at, version)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 1)
      `);

      const getOrCreateNode = (
        tenantId: string,
        parentId: string | null,
        level: 'category' | 'subcategory' | 'subgroup',
        rawName: string,
      ): string | null => {
        const cleanName = rawName.trim().replace(/\s+/g, ' ');
        const norm = normalizeTaxonomyLabel(cleanName);
        if (!norm) return null;
        const existing = findNodeStmt.get(tenantId, parentId, level, norm) as { id: string } | undefined;
        if (existing) return existing.id;
        const id = `tax-${randomUUID()}`;
        const nextSort = (nextSortOrderStmt.get(tenantId, parentId, level) as { next_sort: number }).next_sort;
        insertNodeStmt.run(id, tenantId, parentId, level, cleanName, norm, nextSort, nowIso, nowIso);
        return id;
      };

      const tenants = db.prepare('SELECT tenant_id FROM tenants ORDER BY rowid').all() as Array<{ tenant_id: string }>;
      for (const tenant of tenants) {
        getOrCreateNode(tenant.tenant_id, null, 'category', 'Трансиверы');
      }

      const existingProducts = db
        .prepare('SELECT id, tenant_id, category, subcategory, subgroup FROM products ORDER BY rowid')
        .all() as Array<{
          id: string;
          tenant_id: string;
          category: string;
          subcategory: string;
          subgroup: string;
        }>;
      const updateProductTaxStmt = db.prepare(`
        UPDATE products SET category_id = ?, subcategory_id = ?, subgroup_id = ?
        WHERE tenant_id = ? AND id = ?
      `);
      for (const row of existingProducts) {
        const catId = getOrCreateNode(row.tenant_id, null, 'category', row.category ?? '');
        const scId = catId ? getOrCreateNode(row.tenant_id, catId, 'subcategory', row.subcategory ?? '') : null;
        const sgId = scId ? getOrCreateNode(row.tenant_id, scId, 'subgroup', row.subgroup ?? '') : null;
        updateProductTaxStmt.run(catId, scId, sgId, row.tenant_id, row.id);
      }

      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0017 controlled_taxonomy foreign_key_check failed');
      }
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0017 controlled_taxonomy integrity_check failed');
      }
    },
  },
  {
    id: '0018_product_versioning_and_snapshots',
    run: (db: SqliteDb) => {
      db.exec(`
        CREATE TABLE product_versions (
          version_event_id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          product_id TEXT NOT NULL,
          before_version INTEGER,
          after_version INTEGER NOT NULL,
          event_type TEXT NOT NULL CHECK (event_type IN (
            'create', 'update', 'archive', 'restore',
            'bulk_price_update', 'csv_import', 'taxonomy_propagation',
            'migration_baseline', 'compensation'
          )),
          source TEXT NOT NULL,
          reason TEXT NOT NULL DEFAULT '',
          actor_id TEXT,
          actor_name TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          impersonated_by TEXT,
          correlation_id TEXT,
          batch_id TEXT,
          compensates_event_id TEXT REFERENCES product_versions(version_event_id),
          before_snapshot_json TEXT,
          after_snapshot_json TEXT NOT NULL,
          diff_json TEXT NOT NULL DEFAULT '[]',
          occurred_at TEXT NOT NULL,
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
          FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, id)
        );

        CREATE INDEX idx_product_versions_tenant_product
          ON product_versions(tenant_id, product_id, after_version, occurred_at, version_event_id);

        CREATE INDEX idx_product_versions_tenant_actor
          ON product_versions(tenant_id, product_id, actor_id, occurred_at);

        CREATE INDEX idx_product_versions_tenant_batch
          ON product_versions(tenant_id, batch_id)
          WHERE batch_id IS NOT NULL;

        CREATE TRIGGER product_versions_prevent_update
        BEFORE UPDATE ON product_versions
        BEGIN
          SELECT RAISE(ABORT, 'product_versions is append-only; use compensating event');
        END;

        CREATE TRIGGER product_versions_prevent_delete
        BEFORE DELETE ON product_versions
        BEGIN
          SELECT RAISE(ABORT, 'product_versions is append-only; deletion forbidden');
        END;

        CREATE TRIGGER product_versions_validate_compensation_insert
        BEFORE INSERT ON product_versions
        WHEN NEW.compensates_event_id IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM product_versions pv
          WHERE pv.version_event_id = NEW.compensates_event_id
            AND pv.tenant_id = NEW.tenant_id
            AND pv.product_id = NEW.product_id
        )
        BEGIN
          SELECT RAISE(ABORT, 'compensates_event_id must reference a version event of the same tenant and product');
        END;

        CREATE TABLE product_change_batches (
          batch_id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          operation_type TEXT NOT NULL CHECK (operation_type IN ('bulk_price_update', 'csv_import')),
          idempotency_key TEXT,
          request_fingerprint TEXT NOT NULL,
          requested_product_ids_json TEXT NOT NULL DEFAULT '[]',
          affected_count INTEGER NOT NULL DEFAULT 0,
          items_json TEXT NOT NULL DEFAULT '[]',
          actor_id TEXT,
          actor_name TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          impersonated_by TEXT,
          reason TEXT NOT NULL DEFAULT '',
          correlation_id TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
        );

        CREATE UNIQUE INDEX uq_product_change_batches_idempotency
          ON product_change_batches(tenant_id, operation_type, idempotency_key)
          WHERE idempotency_key IS NOT NULL;

        CREATE TRIGGER product_change_batches_prevent_update
        BEFORE UPDATE ON product_change_batches
        BEGIN
          SELECT RAISE(ABORT, 'product_change_batches is append-only');
        END;

        CREATE TRIGGER product_change_batches_prevent_delete
        BEFORE DELETE ON product_change_batches
        BEGIN
          SELECT RAISE(ABORT, 'product_change_batches is append-only');
        END;

        ALTER TABLE reservations ADD COLUMN product_snapshot_json TEXT;
        ALTER TABLE transfers ADD COLUMN product_snapshot_json TEXT;
      `);

      // Backfill existing reservations and transfers with immutable product snapshots
      const existingReservations = db
        .prepare('SELECT id, tenant_id, product_id, sku, product_name, created_at FROM reservations')
        .all() as Array<{
          id: string;
          tenant_id: string;
          product_id: string;
          sku: string;
          product_name: string;
          created_at: string;
        }>;
      const updateResSnap = db.prepare(
        'UPDATE reservations SET product_snapshot_json = ? WHERE tenant_id = ? AND id = ?',
      );
      for (const r of existingReservations) {
        const snap = JSON.stringify({
          productId: r.product_id,
          sku: r.sku,
          name: r.product_name,
          unit: 'шт',
          category: null,
          subcategory: null,
          subgroup: null,
          productVersion: null,
          capturedAt: r.created_at,
          source: 'legacy_backfill',
        });
        updateResSnap.run(snap, r.tenant_id, r.id);
      }

      const existingTransfers = db
        .prepare('SELECT id, tenant_id, product_id, sku, product_name, created_at FROM transfers')
        .all() as Array<{
          id: string;
          tenant_id: string;
          product_id: string;
          sku: string;
          product_name: string;
          created_at: string;
        }>;
      const updateTrSnap = db.prepare(
        'UPDATE transfers SET product_snapshot_json = ? WHERE tenant_id = ? AND id = ?',
      );
      for (const t of existingTransfers) {
        const snap = JSON.stringify({
          productId: t.product_id,
          sku: t.sku,
          name: t.product_name,
          unit: 'шт',
          category: null,
          subcategory: null,
          subgroup: null,
          productVersion: null,
          capturedAt: t.created_at,
          source: 'legacy_backfill',
        });
        updateTrSnap.run(snap, t.tenant_id, t.id);
      }

      // Enforce immutability of product snapshot fields on reservations and transfers
      db.exec(`
        CREATE TRIGGER reservations_immutable_product_snapshot
        BEFORE UPDATE OF product_id, sku, product_name, product_snapshot_json ON reservations
        WHEN NEW.product_id != OLD.product_id
          OR NEW.sku != OLD.sku
          OR NEW.product_name != OLD.product_name
          OR COALESCE(NEW.product_snapshot_json, '') != COALESCE(OLD.product_snapshot_json, '')
        BEGIN
          SELECT RAISE(ABORT, 'reservation product snapshot is immutable');
        END;

        CREATE TRIGGER transfers_immutable_product_snapshot
        BEFORE UPDATE OF product_id, sku, product_name, product_snapshot_json ON transfers
        WHEN NEW.product_id != OLD.product_id
          OR NEW.sku != OLD.sku
          OR NEW.product_name != OLD.product_name
          OR COALESCE(NEW.product_snapshot_json, '') != COALESCE(OLD.product_snapshot_json, '')
        BEGIN
          SELECT RAISE(ABORT, 'transfer product snapshot is immutable');
        END;
      `);

      // Backfill existing products into product_versions with explicit migration_baseline marker
      const existingProducts = db
        .prepare(`
          SELECT id, tenant_id, sku, name, category, subcategory, subgroup,
                 category_id, subcategory_id, subgroup_id,
                 price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
                 min_stock, sale_state, is_archived, version, updated_at
          FROM products
          ORDER BY rowid ASC
        `)
        .all() as Array<{
          id: string;
          tenant_id: string;
          sku: string;
          name: string;
          category: string;
          subcategory: string;
          subgroup: string;
          category_id: string | null;
          subcategory_id: string | null;
          subgroup_id: string | null;
          price_stop_usd: number | null;
          price_partner_usd: number | null;
          price_wholesale_usd: number | null;
          price_retail_usd: number | null;
          price_site_usd: number | null;
          min_stock: number;
          sale_state: string;
          is_archived: number;
          version: number;
          updated_at: string;
        }>;
      const insertBaseline = db.prepare(`
        INSERT INTO product_versions (
          version_event_id, tenant_id, product_id, before_version, after_version,
          event_type, source, reason, actor_id, actor_name, actor_role,
          impersonated_by, correlation_id, batch_id, compensates_event_id,
          before_snapshot_json, after_snapshot_json, diff_json, occurred_at
        ) VALUES (?, ?, ?, NULL, ?, 'migration_baseline', 'migration_baseline', 'Базовый снимок миграции 0018', NULL, 'Система', 'admin', NULL, NULL, NULL, NULL, NULL, ?, '[]', ?)
      `);
      for (const p of existingProducts) {
        const snapshot = JSON.stringify({
          id: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          subcategory: p.subcategory,
          subgroup: p.subgroup,
          categoryId: p.category_id,
          subcategoryId: p.subcategory_id,
          subgroupId: p.subgroup_id,
          minStock: Number(p.min_stock ?? 0),
          saleState: p.sale_state === 'not_for_sale' ? 'not_for_sale' : 'sellable',
          isArchived: p.is_archived === 1,
          pricesUsd: {
            stop: p.price_stop_usd,
            partner: p.price_partner_usd,
            wholesale: p.price_wholesale_usd,
            retail: p.price_retail_usd,
            site: p.price_site_usd,
          },
          version: p.version,
        });
        insertBaseline.run(
          `pver-baseline-${randomUUID()}`,
          p.tenant_id,
          p.id,
          p.version,
          snapshot,
          p.updated_at,
        );
      }

      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) {
        throw new Error('0018 product_versioning_and_snapshots foreign_key_check failed');
      }
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
        throw new Error('0018 product_versioning_and_snapshots integrity_check failed');
      }
    },
  },
];

export function openDatabase(dbPath?: string): SqliteDb {
  const resolved = resolveDbPath(dbPath);
  if (resolved !== ':memory:') {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }
  const db = new Database(resolved);
  db.pragma('busy_timeout = 5000');
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  try {
    runMigrations(db);
    return db;
  } catch (error) {
    // Do not leak a connection when a fail-closed migration aborts startup.
    try { db.close(); } catch { /* preserve the original migration error */ }
    throw error;
  }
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
  const knownMigrationIds = new Set(MIGRATIONS.map((migration) => migration.id));
  const unknownApplied = [...applied].filter((id) => !knownMigrationIds.has(id)).sort();
  if (unknownApplied.length > 0) {
    throw new Error(
      `Database contains unknown migration marker(s): ${unknownApplied.join(', ')}. Refusing to start with an unrecognized schema history.`,
    );
  }

  const hasMigration = db.prepare('SELECT 1 AS applied FROM _migrations WHERE id = ?');
  const insertMarker = db.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)');
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    const apply = db.transaction(() => {
      // Another process may have applied this migration after our initial read.
      // Re-check under the write lock so concurrent startup cannot re-run DDL.
      if (hasMigration.get(migration.id)) return;
      if (migration.sql) {
        db.exec(migration.sql);
      }
      if (migration.run) {
        migration.run(db);
      }
      insertMarker.run(migration.id, new Date().toISOString());
    });
    apply.immediate();
  }
}

export interface MigrationEvidence {
  id: string;
  checksum: string;
  applied: boolean;
  appliedAt: string | null;
}

export function getMigrationManifest(db: SqliteDb): MigrationEvidence[] {
  const rows = db.prepare('SELECT id, applied_at FROM _migrations').all() as Array<{ id: string; applied_at: string }>;
  const applied = new Map(rows.map((row) => [row.id, row.applied_at]));
  return MIGRATIONS.map((migration) => {
    const source = [migration.id, migration.sql ?? '', migration.run?.toString() ?? ''].join(String.fromCharCode(0));
    return {
      id: migration.id,
      checksum: createHash('sha256').update(source).digest('hex'),
      applied: applied.has(migration.id),
      appliedAt: applied.get(migration.id) ?? null,
    };
  });
}
