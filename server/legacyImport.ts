import fs from 'node:fs';
import { normalizeSku, type SqliteDb } from './db.ts';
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
 * Tenant ID обязателен: вызывающий код передаёт только явно проверенный tenant scope.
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

export function importLegacyJsonIfPresent(db: SqliteDb, jsonPath: string, tenantId: string): boolean {
  if (!tenantId || !tenantId.trim()) throw new Error('Verified tenant scope is required for legacy import');
  if (!fs.existsSync(jsonPath)) return false;

  const raw = fs.readFileSync(jsonPath, 'utf8');
  const legacy = JSON.parse(raw) as LegacyDb;
  if (!Array.isArray(legacy.products) || legacy.products.length === 0) {
    return false;
  }

  const tx = db.transaction(() => {
    for (const product of legacy.products ?? []) {
      const existing = db.prepare('SELECT tenant_id FROM products WHERE id = ?').get(product.id) as { tenant_id: string } | undefined;
      if (existing && existing.tenant_id !== tenantId) throw new Error(`Legacy import product ID belongs to another tenant: ${product.id}`);
    }
    for (const transfer of legacy.transfers ?? []) {
      const existing = db.prepare('SELECT tenant_id FROM transfers WHERE id = ?').get(transfer.id) as { tenant_id: string } | undefined;
      if (existing && existing.tenant_id !== tenantId) throw new Error(`Legacy import transfer ID belongs to another tenant: ${transfer.id}`);
    }
    for (const reservation of legacy.reservations ?? []) {
      const existing = db.prepare('SELECT tenant_id FROM reservations WHERE id = ?').get(reservation.id) as { tenant_id: string } | undefined;
      if (existing && existing.tenant_id !== tenantId) throw new Error(`Legacy import reservation ID belongs to another tenant: ${reservation.id}`);
    }
    for (const entry of legacy.ledger ?? []) {
      const existing = db.prepare('SELECT tenant_id FROM ledger WHERE entry_uid = ?').get(entry.id) as { tenant_id: string } | undefined;
      if (existing && existing.tenant_id !== tenantId) throw new Error(`Legacy import ledger identity belongs to another tenant: ${entry.id}`);
    }
    for (const member of legacy.teamMembers ?? []) {
      const userId = `user:${member.id}`;
      const existing = db.prepare('SELECT tenant_id, user_id FROM memberships WHERE membership_id = ?')
        .get(member.id) as { tenant_id: string; user_id: string } | undefined;
      if (existing && (existing.tenant_id !== tenantId || existing.user_id !== userId)) {
        throw new Error(`Legacy import membership identity conflicts with an existing tenant: ${member.id}`);
      }
      const existingUser = db.prepare('SELECT user_id FROM users WHERE user_id = ?')
        .get(userId) as { user_id: string } | undefined;
      if (existingUser) {
        const userMemberships = db.prepare(
          'SELECT membership_id, tenant_id FROM memberships WHERE user_id = ?',
        ).all(userId) as Array<{ membership_id: string; tenant_id: string }>;
        if (
          userMemberships.length !== 1 ||
          userMemberships[0].tenant_id !== tenantId ||
          userMemberships[0].membership_id !== member.id
        ) {
          throw new Error(`Legacy import user identity belongs to another tenant or membership: ${userId}`);
        }
      }
    }

    const insertProduct = db.prepare(`
      INSERT INTO products (id, tenant_id, sku, sku_normalized, name, category, subgroup, subcategory,
        price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
        min_stock, is_archived, version, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
      ON CONFLICT(id) DO UPDATE SET
        sku = excluded.sku, sku_normalized = excluded.sku_normalized, name = excluded.name, category = excluded.category,
        subgroup = excluded.subgroup, subcategory = excluded.subcategory,
        price_stop_usd = excluded.price_stop_usd, price_partner_usd = excluded.price_partner_usd,
        price_wholesale_usd = excluded.price_wholesale_usd, price_retail_usd = excluded.price_retail_usd,
        price_site_usd = excluded.price_site_usd, min_stock = excluded.min_stock,
        version = excluded.version, updated_at = excluded.updated_at
      WHERE products.tenant_id = excluded.tenant_id
    `);
    const insertStock = db.prepare(
      'INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(tenant_id, product_id, warehouse_id) DO UPDATE SET stock = excluded.stock, transit = excluded.transit, reserve = excluded.reserve',
    );

    for (const p of legacy.products ?? []) {
      insertProduct.run(
        p.id, tenantId, p.sku, normalizeSku(p.sku), p.name, p.category ?? '', p.subgroup ?? '', p.subcategory ?? '',
        p.pricesUsd?.stop ?? null, p.pricesUsd?.partner ?? null, p.pricesUsd?.wholesale ?? null,
        p.pricesUsd?.retail ?? null, p.pricesUsd?.site ?? null, Math.max(0, Math.round(p.minStock ?? 0)),
        p.updatedAt ?? new Date().toISOString(),
      );
      const buckets = (p.warehouses ?? {}) as Record<string, { stock: number; transit: number; reserve: number }>;
      for (const [whId, bucket] of Object.entries(buckets)) {
        insertStock.run(tenantId, p.id, whId, bucket.stock ?? 0, bucket.transit ?? 0, bucket.reserve ?? 0);
      }
    }

    const insertTransfer = db.prepare(`
      INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name, from_warehouse_id, to_warehouse_id,
        quantity, status, comment, created_by, created_by_role, created_at, completed_at, completed_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        number = excluded.number, product_id = excluded.product_id, sku = excluded.sku,
        product_name = excluded.product_name, from_warehouse_id = excluded.from_warehouse_id,
        to_warehouse_id = excluded.to_warehouse_id, quantity = excluded.quantity,
        status = excluded.status, comment = excluded.comment, created_by = excluded.created_by,
        created_by_role = excluded.created_by_role, created_at = excluded.created_at,
        completed_at = excluded.completed_at, completed_by = excluded.completed_by
      WHERE transfers.tenant_id = excluded.tenant_id
    `);
    for (const t of legacy.transfers ?? []) {
      insertTransfer.run(
        t.id, tenantId, t.number, t.productId, t.sku, t.productName, t.fromWarehouse, t.toWarehouse,
        t.quantity, t.status, t.comment ?? '', t.createdBy, t.createdByRole,
        t.createdAt, t.completedAt, t.completedBy,
      );
    }

    const insertReservation = db.prepare(`
      INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name, warehouse_id, quantity,
        client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        number = excluded.number, product_id = excluded.product_id, sku = excluded.sku,
        product_name = excluded.product_name, warehouse_id = excluded.warehouse_id,
        quantity = excluded.quantity, client_name = excluded.client_name,
        price_tier = excluded.price_tier, comment = excluded.comment, status = excluded.status,
        created_by = excluded.created_by, created_by_role = excluded.created_by_role,
        created_at = excluded.created_at, updated_at = excluded.updated_at
      WHERE reservations.tenant_id = excluded.tenant_id
    `);
    for (const r of legacy.reservations ?? []) {
      insertReservation.run(
        r.id, tenantId, r.number, r.productId, r.sku, r.productName, r.warehouseId, r.quantity,
        r.clientName, r.priceTier, r.comment ?? '', r.status, r.createdBy, r.createdByRole,
        r.createdAt, r.updatedAt,
      );
    }

    // Журнал переносим целиком, сохраняя оригинальные id и метки времени
    const insertLedger = db.prepare(`
      INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role,
        warehouse_id, target_warehouse_id, product_id, sku, quantity_delta, details)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(entry_uid) DO NOTHING
    `);
    for (const e of [...(legacy.ledger ?? [])].reverse()) {
      insertLedger.run(
        tenantId, e.id, e.timestamp, e.action, e.actorName, e.actorRole,
        e.warehouseId, e.targetWarehouseId, e.productId, e.sku, e.quantityDelta, e.details ?? '',
      );
    }

    if (Array.isArray(legacy.teamMembers) && legacy.teamMembers.length > 0) {
      const insertUser = db.prepare(`
        INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
        ON CONFLICT(user_id) DO UPDATE SET
          login = excluded.login,
          password_hash = excluded.password_hash,
          has_password = excluded.has_password,
          pin_hash = excluded.pin_hash,
          has_pin = excluded.has_pin,
          status = 'active'
      `);
      const insertMembership = db.prepare(`
        INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at, deactivated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(membership_id) DO UPDATE SET
          display_name = excluded.display_name,
          role = excluded.role,
          title = excluded.title,
          status = excluded.status,
          deactivated_at = excluded.deactivated_at
        WHERE memberships.tenant_id = excluded.tenant_id AND memberships.user_id = excluded.user_id
      `);
      legacy.teamMembers.forEach((m, idx) => {
        const login = (m.login ?? m.id.replace(/^usr-/, '').replace(/-/g, '') ?? `user_${idx + 1}`).toLowerCase();
        const isActive = m.isActive !== false;
        const userId = `user:${m.id}`;
        insertUser.run(
          userId, login, m.passwordHash ?? null, m.hasPassword ? 1 : 0,
          m.pinHash ?? null, m.hasPin ? 1 : 0, m.createdAt,
        );
        insertMembership.run(
          m.id, tenantId, userId, m.name, m.role, m.title ?? '',
          isActive ? 'active' : 'disabled', m.createdAt, isActive ? null : m.createdAt,
        );
      });
    }

    if (legacy.fx) {
      db.prepare(
        "INSERT INTO settings (tenant_id, key, value) VALUES (?, 'fx', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value",
      ).run(tenantId, JSON.stringify(legacy.fx));
    }

    if (typeof legacy.nextTransferSeq === 'number' && legacy.nextTransferSeq > 0) {
      db.prepare(
        "INSERT INTO sequences (tenant_id, name, value) VALUES (?, 'transfer', ?) ON CONFLICT(tenant_id, name) DO UPDATE SET value = excluded.value",
      ).run(tenantId, legacy.nextTransferSeq - 1);
    }
    if (typeof legacy.nextReserveSeq === 'number' && legacy.nextReserveSeq > 0) {
      db.prepare(
        "INSERT INTO sequences (tenant_id, name, value) VALUES (?, 'reserve', ?) ON CONFLICT(tenant_id, name) DO UPDATE SET value = excluded.value",
      ).run(tenantId, legacy.nextReserveSeq - 1);
    }
  });

  tx();
  console.log(`Импортировано из legacy JSON: ${legacy.products.length} позиций, ${(legacy.ledger ?? []).length} записей журнала`);
  return true;
}
