import fs from 'node:fs';
import type { SqliteDb } from './db.ts';
import type {
  FxRateInfo,
  LedgerEntry,
  Product,
  Reservation,
  TeamMember,
  TransferOrder,
} from '../shared/types.ts';

/**
 * Одноразовый перенос данных из legacy-файла data/warehouse-db.json в SQLite.
 * Вызывается только когда таблица products пуста (первый запуск после обновления).
 * Сам JSON-файл не удаляется — остаётся резервной копией.
 */

interface LegacyTeamMember {
  id: string;
  name: string;
  login?: string;
  role: TeamMember['role'];
  title?: string;
  hasPin?: boolean;
  hasPassword?: boolean;
  isActive?: boolean;
  pinHash?: string;
  passwordHash?: string;
  createdAt: string;
}

interface LegacyDb {
  products?: Product[];
  transfers?: TransferOrder[];
  reservations?: Reservation[];
  ledger?: LedgerEntry[];
  fx?: FxRateInfo;
  teamMembers?: LegacyTeamMember[];
  nextTransferSeq?: number;
  nextReserveSeq?: number;
}

export function importLegacyJsonIfPresent(db: SqliteDb, jsonPath: string): boolean {
  if (!fs.existsSync(jsonPath)) return false;

  const raw = fs.readFileSync(jsonPath, 'utf8');
  const legacy = JSON.parse(raw) as LegacyDb;
  if (!Array.isArray(legacy.products) || legacy.products.length === 0) {
    return false;
  }

  const tx = db.transaction(() => {
    const insertProduct = db.prepare(`
      INSERT OR REPLACE INTO products (id, sku, name, category, subgroup, subcategory,
        price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
        min_stock, is_archived, version, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
    `);
    const insertStock = db.prepare(
      'INSERT OR REPLACE INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?)',
    );

    for (const p of legacy.products ?? []) {
      insertProduct.run(
        p.id, p.sku, p.name, p.category ?? '', p.subgroup ?? '', p.subcategory ?? '',
        p.pricesUsd?.stop ?? null, p.pricesUsd?.partner ?? null, p.pricesUsd?.wholesale ?? null,
        p.pricesUsd?.retail ?? null, p.pricesUsd?.site ?? null, Math.max(0, Math.round(p.minStock ?? 0)),
        p.updatedAt ?? new Date().toISOString(),
      );
      const buckets = (p.warehouses ?? {}) as Record<string, { stock: number; transit: number; reserve: number }>;
      for (const [whId, bucket] of Object.entries(buckets)) {
        insertStock.run(p.id, whId, bucket.stock ?? 0, bucket.transit ?? 0, bucket.reserve ?? 0);
      }
    }

    const insertTransfer = db.prepare(`
      INSERT OR REPLACE INTO transfers (id, number, product_id, sku, product_name, from_warehouse_id, to_warehouse_id,
        quantity, status, comment, created_by, created_by_role, created_at, completed_at, completed_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of legacy.transfers ?? []) {
      insertTransfer.run(
        t.id, t.number, t.productId, t.sku, t.productName, t.fromWarehouse, t.toWarehouse,
        t.quantity, t.status, t.comment ?? '', t.createdBy, t.createdByRole,
        t.createdAt, t.completedAt, t.completedBy,
      );
    }

    const insertReservation = db.prepare(`
      INSERT OR REPLACE INTO reservations (id, number, product_id, sku, product_name, warehouse_id, quantity,
        client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of legacy.reservations ?? []) {
      insertReservation.run(
        r.id, r.number, r.productId, r.sku, r.productName, r.warehouseId, r.quantity,
        r.clientName, r.priceTier, r.comment ?? '', r.status, r.createdBy, r.createdByRole,
        r.createdAt, r.updatedAt,
      );
    }

    // Журнал переносим целиком, сохраняя оригинальные id и метки времени
    const insertLedger = db.prepare(`
      INSERT OR IGNORE INTO ledger (entry_uid, ts, action, actor_name, actor_role,
        warehouse_id, target_warehouse_id, product_id, sku, quantity_delta, details)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of [...(legacy.ledger ?? [])].reverse()) {
      insertLedger.run(
        e.id, e.timestamp, e.action, e.actorName, e.actorRole,
        e.warehouseId, e.targetWarehouseId, e.productId, e.sku, e.quantityDelta, e.details ?? '',
      );
    }

    if (Array.isArray(legacy.teamMembers) && legacy.teamMembers.length > 0) {
      // team_members is the migration-0009 compatibility view; its INSTEAD OF trigger
      // writes the legacy payload into the canonical users + memberships tables.
      const insertMember = db.prepare(`
        INSERT OR REPLACE INTO team_members (id, name, login, role, title, pin_hash, has_pin, password_hash, has_password, is_active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      legacy.teamMembers.forEach((m, idx) => {
        const hash = m.passwordHash ?? m.pinHash ?? null;
        const hasPwd = Boolean(hash && (m.hasPassword || m.hasPin));
        const login = (m.login ?? m.id.replace(/^usr-/, '').replace(/-/g, '') ?? `user_${idx + 1}`).toLowerCase();
        insertMember.run(
          m.id,
          m.name,
          login,
          m.role,
          m.title ?? '',
          hash,
          hasPwd ? 1 : 0,
          hash,
          hasPwd ? 1 : 0,
          m.isActive === false ? 0 : 1,
          m.createdAt,
        );
      });
    }

    if (legacy.fx) {
      db.prepare(
        "INSERT INTO settings (key, value) VALUES ('fx', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value",
      ).run(JSON.stringify(legacy.fx));
    }

    if (typeof legacy.nextTransferSeq === 'number' && legacy.nextTransferSeq > 0) {
      db.prepare(
        "INSERT INTO sequences (name, value) VALUES ('transfer', ?) ON CONFLICT(tenant_id, name) DO UPDATE SET value = excluded.value",
      ).run(legacy.nextTransferSeq - 1);
    }
    if (typeof legacy.nextReserveSeq === 'number' && legacy.nextReserveSeq > 0) {
      db.prepare(
        "INSERT INTO sequences (name, value) VALUES ('reserve', ?) ON CONFLICT(tenant_id, name) DO UPDATE SET value = excluded.value",
      ).run(legacy.nextReserveSeq - 1);
    }
  });

  tx();
  console.log(`Импортировано из legacy JSON: ${legacy.products.length} позиций, ${(legacy.ledger ?? []).length} записей журнала`);
  return true;
}
