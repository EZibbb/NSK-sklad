import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import {
  AUDIT_DEFAULT_RETENTION_DAYS,
  AUDIT_GENESIS_HASH,
  computeAuditEntryHash,
  computeAuditEventsDigest,
  computeAuditExportHmac,
  normalizeAuditHmacSecret,
  verifyAuditChain,
  type AuditChainEvent,
  type AuditChainVerificationResult,
  type AuditExportBundle,
} from './auditIntegrity.ts';
import {
  LEDGER_ACTION_GROUPS,
  ROLE_DEFINITIONS,
  TAXONOMY_CLEAR_TOKEN,
  type AuditFieldDiff,
  type AuthBootstrapResponse,
  type BulkPriceAdjustResult,
  type BulkPriceBatchItemResult,
  type CsvDistributionStrategy,
  type CsvPreviewResult,
  type DocumentProductSnapshot,
  type InboundTransitReviewItem,
  type InboundTransitSourcePreview,
  type CompanyProfile,
  type FxRateHistoryEntry,
  type FxRateInfo,
  type LedgerActionGroup,
  type LedgerActionType,
  type LedgerActorOption,
  type LedgerEntry,
  type PaginatedResult,
  type PriceTierKey,
  type Product,
  type ProductLifecycleFilter,
  type ProductPricesUsd,
  type ProductSaleState,
  type ProductVersionDiffResult,
  type ProductVersionEventType,
  type ProductVersionFieldDiff,
  type ProductVersionReconstructionResult,
  type ProductVersionRecord,
  type ProductVersionSnapshot,
  type PublicAccountHint,
  type Reservation,
  type RoleId,
  type TaxonomyAlias,
  type TaxonomyCatalog,
  type TaxonomyLevel,
  type TaxonomyNode,
  type TeamMember,
  type TransferOrder,
  type WarehouseGrant,
  type WarehouseId,
  type WarehouseInfo,
  type WarehouseStateSnapshot,
  type WarehousekeeperProduct,
  type WarehousekeeperReservation,
  type WarehousekeeperStateSnapshot,
  type WarehousekeeperTransfer,
  type WarehousekeeperWarehouse,
  type VerifiedTenantScope,
} from '../shared/types.ts';

const REDACTED_MANAGER_FX: FxRateInfo = {
  usdToRub: 0, cbrRate: 0, markupPercent: 0, manualOverride: null,
  source: 'restricted', updatedAt: '', cbrDate: '',
};

const DEFAULT_WAREHOUSES: Array<{
  id: string;
  code: string;
  city: string;
  shortName: string;
  address: string;
}> = [
  { id: 'msk', code: 'MSK', city: 'Москва', shortName: 'Москва', address: 'ул. Складочная, 1' },
  { id: 'spb', code: 'SPB', city: 'Санкт-Петербург', shortName: 'Питер', address: 'Московское ш., 46' },
  { id: 'rov', code: 'ROV', city: 'Ростов-на-Дону', shortName: 'Ростов', address: 'ул. Доватора, 148' },
];
import { normalizeSku, normalizeTaxonomyLabel, openDatabase, resolveDbPath, type SqliteDb } from './db.ts';
import { inspectAndParseCatalogCsv, parseCatalogCsv, parseCsvRows, parseRuNumber, validateWarehouseStockColumns } from './csvParser.ts';
import { importLegacyJsonIfPresent } from './legacyImport.ts';

export const LEGACY_TENANT_ID = 'tenant-legacy-default';
const tenantScope = new AsyncLocalStorage<string>();

/** Bind a verified request tenant to all synchronous store operations in this request chain. */
export function runWithTenantScope<T>(scope: VerifiedTenantScope | string, callback: () => T): T {
  const tenantId = typeof scope === 'string' ? scope : scope.tenantId;
  if (!tenantId || !tenantId.trim()) throw new Error('Verified tenant scope is required');
  return tenantScope.run(tenantId, callback);
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEGACY_DB_FILE = path.join(DATA_DIR, 'warehouse-db.json');
const SEED_CSV_FILE = path.resolve(
  process.cwd(),
  'public/assets/aistudio/__________________-_TDSheet_260fa5ba.csv',
);

export interface AuthenticatedSession {
  userId: string;
  membershipId: string;
  tenantId: string;
  memberId: string;
  login: string;
  role: RoleId;
  userName: string;
  impersonatedBy: string | null;
}

const DEFAULT_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const DUMMY_PASSWORD_HASH =
  '00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000';

const LOGIN_PATTERN = /^[a-z0-9._-]{2,32}$/;

function normalizeLogin(raw: string): string {
  return raw.trim().toLowerCase();
}

function assertValidPassword(password: unknown, label = 'Пароль'): string {
  if (typeof password !== 'string') {
    throw new HttpError(400, `${label} обязателен`);
  }
  const passwordLength = Array.from(password).length;
  if (passwordLength < 8 || passwordLength > 128) {
    throw new HttpError(400, `${label} должен содержать от 8 до 128 символов`);
  }
  return password;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasswordHash(password: string | undefined, storedHash: string | null | undefined): boolean {
  const hashToCheck = storedHash || DUMMY_PASSWORD_HASH;
  const [salt, expectedHex] = hashToCheck.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password ?? '', salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length || !storedHash || !password) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function buildDefaultTeamMembers(): Array<{
  id: string;
  name: string;
  login: string;
  role: RoleId;
  title: string;
  createdAt: string;
}> {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'usr-director',
      name: 'Руководитель',
      login: 'director',
      role: 'admin',
      title: 'Руководитель (Администратор)',
      createdAt: nowIso,
    },
    {
      id: 'usr-manager-1',
      name: 'Менеджер 1',
      login: 'manager1',
      role: 'manager',
      title: 'Менеджер отдела продаж',
      createdAt: nowIso,
    },
    {
      id: 'usr-storekeeper',
      name: 'Кладовщик',
      login: 'storekeeper',
      role: 'storekeeper',
      title: 'Старший кладовщик',
      createdAt: nowIso,
    },
  ];
}

// ---------------------------------------------------------------------------
// Row types
// ---------------------------------------------------------------------------

interface WarehouseGrantRow {
  grant_id: string; tenant_id: string; membership_id: string; warehouse_id: string;
  granted_by_membership_id: string; granted_at: string; grant_reason: string;
  revoked_by_membership_id: string | null; revoked_at: string | null; revoke_reason: string | null;
}
interface WarehouseRow {
  id: string;
  code: string;
  city: string;
  short_name: string;
  address: string;
  is_active: number;
  sort_order: number;
  created_at: string;
}

interface ProductRow {
  id: string;
  sku: string;
  sku_normalized: string;
  name: string;
  category: string;
  subgroup: string;
  subcategory: string;
  category_id: string | null;
  subcategory_id: string | null;
  subgroup_id: string | null;
  price_stop_usd: number | null;
  price_partner_usd: number | null;
  price_wholesale_usd: number | null;
  price_retail_usd: number | null;
  price_site_usd: number | null;
  min_stock: number;
  is_archived: number;
  sale_state: string;
  archived_at: string | null;
  archived_by_membership_id: string | null;
  archive_reason: string | null;
  restored_at: string | null;
  restored_by_membership_id: string | null;
  version: number;
  updated_at: string;
}

interface TaxonomyNodeRow {
  id: string;
  tenant_id: string;
  parent_id: string | null;
  level: TaxonomyLevel;
  name: string;
  name_normalized: string;
  status: 'active' | 'archived';
  sort_order: number;
  created_at: string;
  updated_at: string;
  version: number;
}

interface TaxonomyAliasRow {
  alias_id: string;
  tenant_id: string;
  target_node_id: string;
  alias: string;
  alias_normalized: string;
  source: string;
  status: 'active' | 'revoked';
  approved_by_membership_id: string | null;
  approved_at: string;
  revoked_by_membership_id: string | null;
  revoked_at: string | null;
}

interface StockRow {
  product_id: string;
  warehouse_id: string;
  stock: number;
  transit: number;
  reserve: number;
}

interface LedgerRow {
  id: number;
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
}

const LEDGER_ACTION_LABELS_RU: Record<LedgerActionType, string> = {
  stock_in: 'Приход на склад',
  stock_out: 'Списание со склада',
  reserve_create: 'Постановка в резерв',
  reserve_release: 'Снятие резерва',
  reserve_fulfill: 'Отгрузка резерва',
  transfer_send: 'Отправка в транзит',
  transfer_receive: 'Приёмка из транзита',
  transfer_cancel: 'Отмена перемещения',
  price_update: 'Изменение цен / карточки',
  bulk_price_update: 'Массовая переоценка',
  product_create: 'Добавление позиции',
  product_archive: 'Архивация позиции',
  product_restore: 'Восстановление позиции из архива',
  taxonomy_update: 'Изменение справочника таксономии',
  csv_import: 'Импорт CSV',
  warehouse_create: 'Добавление склада',
  warehouse_update: 'Изменение склада',
  warehouse_archive: 'Архивация / возврат склада',
  team_update: 'Изменение команды / доступа',
  auth_impersonate: 'Вход руководителя в профиль',
  fx_update: 'Изменение параметров курса',
};

const LEDGER_GROUP_BY_ACTION: Record<LedgerActionType, string> = (() => {
  const map = {} as Record<LedgerActionType, string>;
  for (const a of LEDGER_ACTION_GROUPS.stock) map[a] = 'Склад и остатки';
  for (const a of LEDGER_ACTION_GROUPS.reserves) map[a] = 'Резервы';
  for (const a of LEDGER_ACTION_GROUPS.pricing) map[a] = 'Цены и каталог';
  for (const a of LEDGER_ACTION_GROUPS.admin) map[a] = 'Доступ и настройки';
  return map;
})();

function parseChangesJson(raw: string | null): AuditFieldDiff[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as AuditFieldDiff[];
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function rowToLedgerEntry(r: LedgerRow): LedgerEntry {
  return {
    id: r.entry_uid,
    timestamp: r.ts,
    action: r.action as LedgerActionType,
    actorId: r.actor_id ?? null,
    actorName: r.actor_name,
    actorRole: r.actor_role as RoleId,
    impersonatedBy: r.impersonated_by ?? null,
    warehouseId: (r.warehouse_id as WarehouseId | null) ?? null,
    targetWarehouseId: (r.target_warehouse_id as WarehouseId | null) ?? null,
    productId: r.product_id,
    sku: r.sku,
    quantityDelta: r.quantity_delta,
    details: r.details,
    changes: parseChangesJson(r.details_json),
  };
}

function formatAuditPrice(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return `$${val.toFixed(2)}`;
}

function safeAuditCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

interface TeamRow {
  id: string;
  user_id: string;
  name: string;
  login: string | null;
  role: string;
  title: string;
  pin_hash: string | null;
  has_pin: number;
  password_hash: string | null;
  has_password: number;
  is_active: number;
  created_at: string;
}

interface SessionRow {
  token_hash: string;
  member_id: string;
  user_id: string | null;
  active_membership_id: string | null;
  role: string;
  user_name: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  impersonated_by: string | null;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizePrice(val: number | null | undefined): number | null {
  if (val === null || val === undefined || !Number.isFinite(val) || val < 0) return null;
  return Number(val.toFixed(2));
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export class WarehouseStore {
  private db: SqliteDb;
  private lastFxFetchMs = 0;

  private get tenantId(): string {
    const tenantId = tenantScope.getStore();
    if (!tenantId) throw new Error('Verified tenant scope is required');
    return tenantId;
  }

  constructor(dbPath?: string) {
    this.db = openDatabase(dbPath);
    // Bootstrap work is explicitly bound to the legacy tenant; request operations never inherit this default.
    runWithTenantScope(LEGACY_TENANT_ID, () => this.initData());
  }

  getDbFilePath(): string {
    return resolveDbPath();
  }

  close(): void {
    this.db.close();
  }

  // --- Инициализация: склады -> миграция legacy JSON -> первичный CSV-сид ---

  private initData(): void {
    this.seedWarehouses();
    // Базовые справочники (команда по умолчанию, настройки FX, нумераторы) —
    // всегда до загрузки данных: сид CSV использует нумераторы.
    this.ensureTeamAndSettings();

    const productCount = (this.db.prepare('SELECT COUNT(*) AS c FROM products WHERE tenant_id = ?').get(this.tenantId) as { c: number }).c;
    if (productCount > 0) {
      return;
    }

    // 1) Пытаемся перенести данные из legacy JSON-файла (если он есть)
    if (fs.existsSync(LEGACY_DB_FILE)) {
      try {
        const imported = importLegacyJsonIfPresent(this.db, LEGACY_DB_FILE, this.tenantId);
        if (imported) {
          return;
        }
      } catch (err) {
        console.error('Не удалось импортировать legacy warehouse-db.json, сид из CSV:', err);
      }
    }

    // 2) Иначе — первичная загрузка каталога из CSV
    this.seedFromCsv();
  }

  private seedWarehouses(): void {
    const count = (this.db.prepare('SELECT COUNT(*) AS c FROM warehouses WHERE tenant_id = ?').get(this.tenantId) as { c: number }).c;
    if (count > 0) return;
    const nowIso = new Date().toISOString();
    const insert = this.db.prepare(
      'INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
    );
    const tx = this.db.transaction(() => {
      DEFAULT_WAREHOUSES.forEach((w, idx) => {
        insert.run(w.id, this.tenantId, w.code, w.city, w.shortName, w.address, idx, nowIso);
      });
    });
    tx();
  }

  private ensureTeamAndSettings(): void {
    const teamCount = (this.db.prepare(
      "SELECT COUNT(*) AS c FROM memberships WHERE tenant_id = ?",
    ).get(this.tenantId) as { c: number }).c;
    if (teamCount === 0) {
      const insertUser = this.db.prepare(`
        INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
        VALUES (?, ?, NULL, 0, NULL, 0, 'active', ?)
      `);
      const insertMembership = this.db.prepare(`
        INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
      `);
      const tx = this.db.transaction(() => {
        for (const m of buildDefaultTeamMembers()) {
          const userId = `user:${m.id}`;
          insertUser.run(userId, m.login, m.createdAt);
          insertMembership.run(m.id, this.tenantId, userId, m.name, m.role, m.title, m.createdAt);
        }
      });
      tx();
    }

    const fxRow = this.db.prepare("SELECT value FROM settings WHERE tenant_id = ? AND key = 'fx'").get(this.tenantId) as { value: string } | undefined;
    if (!fxRow) {
      const nowIso = new Date().toISOString();
      const fx: FxRateInfo = {
        usdToRub: 98.5,
        cbrRate: 98.5,
        markupPercent: 0,
        manualOverride: null,
        source: 'Базовый курс (ожидание синхронизации)',
        updatedAt: nowIso,
        cbrDate: nowIso.slice(0, 10),
      };
      this.db.prepare("INSERT INTO settings (tenant_id, key, value) VALUES (?, 'fx', ?)").run(this.tenantId, JSON.stringify(fx));
    }

    const seqInsert = this.db.prepare('INSERT OR IGNORE INTO sequences (tenant_id, name, value) VALUES (?, ?, ?)');
    seqInsert.run(this.tenantId, 'transfer', 100);
    seqInsert.run(this.tenantId, 'reserve', 500);

    const defaultCat = this.db
      .prepare("SELECT id FROM taxonomy_nodes WHERE tenant_id = ? AND level = 'category' AND name_normalized = ?")
      .get(this.tenantId, normalizeTaxonomyLabel('Трансиверы'));
    if (!defaultCat) {
      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          INSERT OR IGNORE INTO taxonomy_nodes
            (id, tenant_id, parent_id, level, name, name_normalized, status, sort_order, created_at, updated_at, version)
          VALUES (?, ?, NULL, 'category', 'Трансиверы', ?, 'active', 0, ?, ?, 1)
        `)
        .run(`tax-${crypto.randomUUID()}`, this.tenantId, normalizeTaxonomyLabel('Трансиверы'), nowIso, nowIso);
    }
  }

  private seedFromCsv(): void {
    let csvText = '';
    if (fs.existsSync(SEED_CSV_FILE)) {
      csvText = fs.readFileSync(SEED_CSV_FILE, 'utf8');
    }
    const warehouses = this.getWarehouses();
    const activeWarehouses = warehouses.filter((w) => w.isActive);
    const seedWarehouses = activeWarehouses.length > 0 ? activeWarehouses : warehouses;
    // Не импортируем встроенный сводный прайс: без явных колонок каждого склада
    // невозможно достоверно определить физическое расположение остатков.
    if (validateWarehouseStockColumns(csvText, seedWarehouses).length > 0) return;
    const parsedItems = parseCatalogCsv(csvText, seedWarehouses);
    const nowIso = new Date().toISOString();

    const tx = this.db.transaction(() => {
      const insertProduct = this.db.prepare(`
        INSERT INTO products (id, tenant_id, sku, sku_normalized, name, category, subgroup, subcategory,
          price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
          min_stock, is_archived, version, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, ?)
        ON CONFLICT(id) DO UPDATE SET
          sku = excluded.sku, sku_normalized = excluded.sku_normalized, name = excluded.name, category = excluded.category,
          subgroup = excluded.subgroup, subcategory = excluded.subcategory,
          price_stop_usd = excluded.price_stop_usd, price_partner_usd = excluded.price_partner_usd,
          price_wholesale_usd = excluded.price_wholesale_usd, price_retail_usd = excluded.price_retail_usd,
          price_site_usd = excluded.price_site_usd, is_archived = 0,
          version = products.version + 1, updated_at = excluded.updated_at
        WHERE products.tenant_id = excluded.tenant_id
      `);
      const insertStock = this.db.prepare(
        'INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(tenant_id, product_id, warehouse_id) DO UPDATE SET stock = excluded.stock, transit = excluded.transit, reserve = excluded.reserve',
      );
      const insertReservation = this.db.prepare(`
        INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name, warehouse_id, quantity,
          client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 'admin', ?, ?)
      `);
      const insertTransfer = this.db.prepare(`
        INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name, from_warehouse_id, to_warehouse_id,
          quantity, status, comment, created_by, created_by_role, created_at, completed_at, completed_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_transit', ?, 'Система импорта', 'admin', ?, NULL, NULL)
      `);

      for (const item of parsedItems) {
        const p = item.product;
        insertProduct.run(
          p.id, this.tenantId, p.sku, normalizeSku(p.sku), p.name, p.category, p.subgroup ?? '', p.subcategory ?? '',
          sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
          sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
          sanitizePrice(p.pricesUsd.site), nowIso,
        );

        for (const whId of Object.keys(p.warehouses) as WarehouseId[]) {
          const bucket = p.warehouses[whId];
          // Консистентность сида: физический остаток покрывает резерв
          const stock = Math.max(bucket.stock, bucket.reserve);
          insertStock.run(this.tenantId, p.id, whId, stock, bucket.transit, bucket.reserve);

          if (bucket.reserve > 0) {
            insertReservation.run(
              `res-init-${p.id}-${whId}`, this.tenantId, `RES-${this.nextSeq('reserve')}`,
              p.id, p.sku, p.name, whId, bucket.reserve,
              'Импорт из прайс-листа (текущий резерв)', 'wholesale',
              'Начальный остаток резерва из загруженной таблицы',
              'Система импорта', nowIso, nowIso,
            );
          }
          if (bucket.transit > 0) {
            const fromWh: WarehouseId = whId === 'msk' ? 'spb' : 'msk';
            insertTransfer.run(
              `tr-init-${p.id}-${whId}`, this.tenantId, `MOV-${this.nextSeq('transfer')}`,
              p.id, p.sku, p.name, fromWh, whId, bucket.transit,
              'Начальный транзит из прайс-листа', nowIso,
            );
          }
        }
      }

      this.addLedger({
        action: 'csv_import',
        actorName: 'Система',
        actorRole: 'admin',
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: parsedItems.length,
        details: `Первичная загрузка каталога из CSV (${parsedItems.length} позиций) с распределением по складам`,
      });
    });
    tx();
  }

  // --- Низкоуровневые помощники ---

  private nextSeq(name: 'transfer' | 'reserve'): number {
    const row = this.db
      .prepare('UPDATE sequences SET value = value + 1 WHERE tenant_id = ? AND name = ? RETURNING value')
      .get(this.tenantId, name) as { value: number };
    return row.value;
  }

  private resolveImpersonatedByLabel(raw: string | null | undefined): string | null {
    if (!raw || !raw.trim()) return null;
    const cleaned = raw.trim();
    const member = this.getTeamRow(cleaned);
    return member ? member.name : cleaned;
  }

  private addLedger(entry: Omit<LedgerEntry, 'id' | 'timestamp'>): void {
    const impersonatedLabel = this.resolveImpersonatedByLabel(entry.impersonatedBy);
    const changesJson =
      entry.changes && entry.changes.length > 0 ? JSON.stringify(entry.changes) : null;
    const entryUid = uid('ldg');
    const ts = new Date().toISOString();
    const details = entry.details ?? '';

    this.db
      .prepare(`
        INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_id, actor_name, actor_role,
          impersonated_by, warehouse_id, target_warehouse_id, product_id, sku, quantity_delta, details, details_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        this.tenantId,
        entryUid,
        ts,
        entry.action,
        entry.actorId ?? null,
        entry.actorName,
        entry.actorRole,
        impersonatedLabel,
        entry.warehouseId,
        entry.targetWarehouseId,
        entry.productId,
        entry.sku,
        entry.quantityDelta,
        details,
        changesJson,
      );

    const lastAudit = this.db
      .prepare('SELECT chain_seq, entry_hash FROM audit_events WHERE tenant_id = ? ORDER BY chain_seq DESC LIMIT 1')
      .get(this.tenantId) as { chain_seq: number; entry_hash: string } | undefined;
    const chainSeq = (lastAudit?.chain_seq ?? 0) + 1;
    const prevHash = lastAudit?.entry_hash ?? AUDIT_GENESIS_HASH;
    const auditUid = `aud-${entryUid}`;
    const entryHash = computeAuditEntryHash({
      tenantId: this.tenantId,
      chainSeq,
      entryUid: auditUid,
      ledgerEntryUid: entryUid,
      ts,
      action: entry.action,
      actorId: entry.actorId ?? null,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      impersonatedBy: impersonatedLabel,
      warehouseId: entry.warehouseId ?? null,
      targetWarehouseId: entry.targetWarehouseId ?? null,
      productId: entry.productId ?? null,
      sku: entry.sku ?? null,
      quantityDelta: entry.quantityDelta ?? null,
      details,
      detailsJson: changesJson,
      prevHash,
    });

    this.db
      .prepare(`
        INSERT INTO audit_events (
          tenant_id, chain_seq, entry_uid, ledger_entry_uid, ts, action,
          actor_id, actor_name, actor_role, impersonated_by, warehouse_id,
          target_warehouse_id, product_id, sku, quantity_delta, details,
          details_json, prev_hash, entry_hash
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        this.tenantId,
        chainSeq,
        auditUid,
        entryUid,
        ts,
        entry.action,
        entry.actorId ?? null,
        entry.actorName,
        entry.actorRole,
        impersonatedLabel,
        entry.warehouseId ?? null,
        entry.targetWarehouseId ?? null,
        entry.productId ?? null,
        entry.sku ?? null,
        entry.quantityDelta ?? null,
        details,
        changesJson,
        prevHash,
        entryHash,
      );
  }

  private listTenantAuditChainEvents(): AuditChainEvent[] {
    const rows = this.db
      .prepare(`
        SELECT tenant_id, chain_seq, entry_uid, ledger_entry_uid, ts, action,
               actor_id, actor_name, actor_role, impersonated_by, warehouse_id,
               target_warehouse_id, product_id, sku, quantity_delta, details,
               details_json, prev_hash, entry_hash
        FROM audit_events
        WHERE tenant_id = ?
        ORDER BY chain_seq ASC, id ASC
      `)
      .all(this.tenantId) as Array<{
        tenant_id: string;
        chain_seq: number;
        entry_uid: string;
        ledger_entry_uid: string | null;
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
        prev_hash: string;
        entry_hash: string;
      }>;

    return rows.map((row) => ({
      tenantId: row.tenant_id,
      chainSeq: row.chain_seq,
      entryUid: row.entry_uid,
      ledgerEntryUid: row.ledger_entry_uid,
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
      details: row.details,
      detailsJson: row.details_json,
      prevHash: row.prev_hash,
      entryHash: row.entry_hash,
    }));
  }

  verifyAuditIntegrity(rawHmacSecret: string | null | undefined = process.env.AUDIT_HMAC_SECRET): AuditChainVerificationResult {
    const events = this.listTenantAuditChainEvents();
    return verifyAuditChain(events, this.tenantId, rawHmacSecret);
  }

  exportAuditBundle(rawHmacSecret: string | null | undefined = process.env.AUDIT_HMAC_SECRET): AuditExportBundle {
    const events = this.listTenantAuditChainEvents();
    const headHash = events.length > 0 ? events[events.length - 1].entryHash : AUDIT_GENESIS_HASH;
    const secret = normalizeAuditHmacSecret(rawHmacSecret);
    const baseBundle = {
      exportId: uid('audexp'),
      tenantId: this.tenantId,
      exportedAt: new Date().toISOString(),
      status: 'COMPLETE' as const,
      count: events.length,
      expectedTotalCount: events.length,
      firstSeq: events[0]?.chainSeq ?? null,
      lastSeq: events.length > 0 ? events[events.length - 1].chainSeq : null,
      headHash,
      contentSha256: computeAuditEventsDigest(events),
    };
    const hmacSha256 = secret ? computeAuditExportHmac(baseBundle, secret) : null;
    return {
      ...baseBundle,
      signingKeyConfigured: Boolean(secret),
      tamperVerified: Boolean(secret),
      hmacSha256,
      events,
    };
  }

  getAuditRetentionPolicy(): {
    tenantId: string;
    retentionDays: number;
    activeLegalHoldsCount: number;
    legalHolds: Array<{
      id: string;
      reason: string;
      active: boolean;
      createdByMembershipId: string;
      createdAt: string;
      releasedByMembershipId: string | null;
      releasedAt: string | null;
    }>;
  } {
    const policy = this.db
      .prepare('SELECT retention_days FROM audit_retention_policy WHERE tenant_id = ?')
      .get(this.tenantId) as { retention_days: number } | undefined;
    const retentionDays = Math.max(AUDIT_DEFAULT_RETENTION_DAYS, policy?.retention_days ?? AUDIT_DEFAULT_RETENTION_DAYS);
    const holdRows = this.db
      .prepare(`
        SELECT id, reason, active, created_by_membership_id, created_at, released_by_membership_id, released_at
        FROM audit_legal_holds
        WHERE tenant_id = ?
        ORDER BY created_at DESC
      `)
      .all(this.tenantId) as Array<{
        id: string;
        reason: string;
        active: number;
        created_by_membership_id: string;
        created_at: string;
        released_by_membership_id: string | null;
        released_at: string | null;
      }>;
    const legalHolds = holdRows.map((row) => ({
      id: row.id,
      reason: row.reason,
      active: row.active === 1,
      createdByMembershipId: row.created_by_membership_id,
      createdAt: row.created_at,
      releasedByMembershipId: row.released_by_membership_id,
      releasedAt: row.released_at,
    }));
    return {
      tenantId: this.tenantId,
      retentionDays,
      activeLegalHoldsCount: legalHolds.filter((h) => h.active).length,
      legalHolds,
    };
  }

  createAuditLegalHold(params: {
    reason: string;
    actorId: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }) {
    const reason = params.reason.trim();
    if (!reason) throw new HttpError(400, 'Укажите основание для legal hold');
    const id = uid('hold');
    const now = new Date().toISOString();
    const tx = this.db.transaction(() => {
      this.db
        .prepare(`
          INSERT INTO audit_legal_holds (id, tenant_id, reason, active, created_by_membership_id, created_at)
          VALUES (?, ?, ?, 1, ?, ?)
        `)
        .run(id, this.tenantId, reason, params.actorId, now);
      this.addLedger({
        action: 'audit_legal_hold_create' as LedgerActionType,
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Активирован legal hold (${id}): ${reason}`,
      });
    });
    tx();
    return { id, tenantId: this.tenantId, reason, active: true, createdByMembershipId: params.actorId, createdAt: now };
  }

  releaseAuditLegalHold(params: {
    holdId: string;
    actorId: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }) {
    const existing = this.db
      .prepare('SELECT id, active FROM audit_legal_holds WHERE tenant_id = ? AND id = ?')
      .get(this.tenantId, params.holdId) as { id: string; active: number } | undefined;
    if (!existing) throw new HttpError(404, 'Legal hold не найден');
    if (existing.active === 0) throw new HttpError(409, 'Legal hold уже снят');
    const now = new Date().toISOString();
    const tx = this.db.transaction(() => {
      this.db
        .prepare(`
          UPDATE audit_legal_holds
          SET active = 0, released_by_membership_id = ?, released_at = ?
          WHERE tenant_id = ? AND id = ?
        `)
        .run(params.actorId, now, this.tenantId, params.holdId);
      this.addLedger({
        action: 'audit_legal_hold_release' as LedgerActionType,
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Снят legal hold (${params.holdId})`,
      });
    });
    tx();
    return { id: params.holdId, active: false, releasedByMembershipId: params.actorId, releasedAt: now };
  }

  // AT-143: purge/delete guard enforcing 5-year retention + active legal hold + append-only audit log of blocked attempts.
  attemptAuditPurge(params: {
    beforeIso: string;
    nowIso?: string;
    actorId: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): never {
    const cutoffMs = Date.parse(params.beforeIso);
    if (!Number.isFinite(cutoffMs)) {
      throw new HttpError(400, 'Некорректная дата beforeIso');
    }
    const nowMs = params.nowIso ? Date.parse(params.nowIso) : Date.now();
    const policy = this.getAuditRetentionPolicy();
    const retentionBoundaryMs = nowMs - policy.retentionDays * 24 * 60 * 60 * 1000;

    let denyCode = 'AUDIT_APPEND_ONLY_ARCHIVE_REQUIRED';
    let denyReason = 'Прямое удаление записей из append-only audit_events запрещено; требуется верифицированное архивирование';
    if (policy.activeLegalHoldsCount > 0) {
      denyCode = 'AUDIT_LEGAL_HOLD_ACTIVE';
      denyReason = `Удаление заблокировано активным legal hold (${policy.activeLegalHoldsCount})`;
    } else if (cutoffMs > retentionBoundaryMs) {
      denyCode = 'AUDIT_RETENTION_ACTIVE';
      denyReason = `Удаление запрещено до истечения срока хранения (${policy.retentionDays} дн.)`;
    }

    this.addLedger({
      action: 'audit_purge_blocked' as LedgerActionType,
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      impersonatedBy: params.impersonatedBy ?? null,
      warehouseId: null,
      targetWarehouseId: null,
      productId: null,
      sku: null,
      quantityDelta: null,
      details: `[${denyCode}] Попытка удаления до ${params.beforeIso} отклонена: ${denyReason}`,
    });
    throw new HttpError(409, denyReason);
  }

  private rowToWarehouse(r: WarehouseRow): WarehouseInfo {
    return {
      id: r.id as WarehouseId,
      code: r.code,
      city: r.city,
      shortName: r.short_name,
      address: r.address,
      isActive: r.is_active === 1,
      sortOrder: r.sort_order,
    };
  }

  private getWarehouses(): WarehouseInfo[] {
    const rows = this.db
      .prepare('SELECT * FROM warehouses WHERE tenant_id = ? ORDER BY sort_order, created_at')
      .all(this.tenantId) as WarehouseRow[];
    return rows.map((r) => this.rowToWarehouse(r));
  }

  listWarehouses(): WarehouseInfo[] { return this.getWarehouses(); }

  private rowToWarehouseGrant(row: WarehouseGrantRow): WarehouseGrant {
    return {
      grantId: row.grant_id, membershipId: row.membership_id, warehouseId: row.warehouse_id as WarehouseId,
      grantedByMembershipId: row.granted_by_membership_id, grantedAt: row.granted_at, grantReason: row.grant_reason,
      revokedByMembershipId: row.revoked_by_membership_id, revokedAt: row.revoked_at, revokeReason: row.revoke_reason,
    };
  }
  private requireGrantAdministrator(actorId: string | undefined, actorRole: RoleId): string {
    if (actorRole !== 'admin') throw new HttpError(403, 'Управлять назначениями складов может только Руководитель');
    if (!actorId) throw new HttpError(401, 'Не определён сотрудник, выполняющий операцию');
    const actor = this.db.prepare("SELECT membership_id FROM memberships WHERE tenant_id = ? AND membership_id = ? AND status = 'active'")
      .get(this.tenantId, actorId) as { membership_id: string } | undefined;
    if (!actor) throw new HttpError(401, 'Активное членство Руководителя не найдено');
    return actor.membership_id;
  }
  listWarehouseGrants(membershipId: string): WarehouseGrant[] {
    const target = this.db.prepare('SELECT membership_id FROM memberships WHERE tenant_id = ? AND membership_id = ?')
      .get(this.tenantId, membershipId);
    if (!target) throw new HttpError(404, 'Сотрудник не найден');
    const rows = this.db.prepare('SELECT * FROM warehouse_grants WHERE tenant_id = ? AND membership_id = ? ORDER BY granted_at DESC, grant_id')
      .all(this.tenantId, membershipId) as WarehouseGrantRow[];
    return rows.map((row) => this.rowToWarehouseGrant(row));
  }
  grantWarehouseAccess(params: {
    membershipId: string; warehouseId: WarehouseId; reason: string; actorId?: string;
    actorName: string; actorRole: RoleId; impersonatedBy?: string | null;
  }): WarehouseGrant {
    const reason = params.reason.trim();
    if (!reason || reason.length > 500) throw new HttpError(400, 'Укажите причину назначения склада (до 500 символов)');
    const tx = this.db.transaction((): WarehouseGrant => {
      const actorMembershipId = this.requireGrantAdministrator(params.actorId, params.actorRole);
      const target = this.db.prepare("SELECT membership_id FROM memberships WHERE tenant_id = ? AND membership_id = ? AND status = 'active'")
        .get(this.tenantId, params.membershipId);
      if (!target) throw new HttpError(409, 'Назначить склад можно только активному сотруднику');
      this.requireWarehouse(params.warehouseId, true);
      const existing = this.db.prepare(`SELECT * FROM warehouse_grants
        WHERE tenant_id = ? AND membership_id = ? AND warehouse_id = ? AND revoked_at IS NULL`)
        .get(this.tenantId, params.membershipId, params.warehouseId) as WarehouseGrantRow | undefined;
      if (existing) return this.rowToWarehouseGrant(existing);
      const now = new Date().toISOString(), grantId = uid('wgr');
      this.db.prepare(`INSERT INTO warehouse_grants
        (grant_id, tenant_id, membership_id, warehouse_id, granted_by_membership_id, granted_at, grant_reason)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(grantId, this.tenantId, params.membershipId, params.warehouseId, actorMembershipId, now, reason);
      this.addLedger({
        action: 'team_update', actorId: actorMembershipId, actorName: params.actorName, actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null, warehouseId: params.warehouseId, targetWarehouseId: null,
        productId: null, sku: null, quantityDelta: null,
        details: `Назначен склад ${params.warehouseId} сотруднику ${params.membershipId}; причина: ${reason}`,
      });
      const row = this.db.prepare('SELECT * FROM warehouse_grants WHERE tenant_id = ? AND grant_id = ?')
        .get(this.tenantId, grantId) as WarehouseGrantRow;
      return this.rowToWarehouseGrant(row);
    });
    return tx();
  }
  revokeWarehouseGrant(params: {
    grantId: string; reason: string; actorId?: string; actorName: string;
    actorRole: RoleId; impersonatedBy?: string | null;
  }): WarehouseGrant {
    const reason = params.reason.trim();
    if (!reason || reason.length > 500) throw new HttpError(400, 'Укажите причину отзыва назначения (до 500 символов)');
    const tx = this.db.transaction((): WarehouseGrant => {
      const actorMembershipId = this.requireGrantAdministrator(params.actorId, params.actorRole);
      const grant = this.db.prepare('SELECT * FROM warehouse_grants WHERE tenant_id = ? AND grant_id = ?')
        .get(this.tenantId, params.grantId) as WarehouseGrantRow | undefined;
      if (!grant) throw new HttpError(404, 'Назначение склада не найдено');
      if (grant.revoked_at) return this.rowToWarehouseGrant(grant);
      const now = new Date().toISOString();
      this.db.prepare(`UPDATE warehouse_grants SET revoked_by_membership_id = ?, revoked_at = ?, revoke_reason = ?
        WHERE tenant_id = ? AND grant_id = ? AND revoked_at IS NULL`)
        .run(actorMembershipId, now, reason, this.tenantId, grant.grant_id);
      this.addLedger({
        action: 'team_update', actorId: actorMembershipId, actorName: params.actorName, actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null, warehouseId: grant.warehouse_id as WarehouseId,
        targetWarehouseId: null, productId: null, sku: null, quantityDelta: null,
        details: `Отозвано назначение склада ${grant.warehouse_id} у сотрудника ${grant.membership_id}; причина: ${reason}`,
      });
      const row = this.db.prepare('SELECT * FROM warehouse_grants WHERE tenant_id = ? AND grant_id = ?')
        .get(this.tenantId, grant.grant_id) as WarehouseGrantRow;
      return this.rowToWarehouseGrant(row);
    });
    return tx();
  }
  private requireWarehouseGrant(membershipId: string | undefined, warehouseId: string): void {
    if (!membershipId) throw new HttpError(403, 'Нет назначения на требуемый склад');
    const member = this.db.prepare("SELECT membership_id FROM memberships WHERE tenant_id = ? AND membership_id = ? AND status = 'active'")
      .get(this.tenantId, membershipId);
    if (!member) throw new HttpError(403, 'Нет активного членства для операции со складом');
    const grant = this.db.prepare(`SELECT grant_id FROM warehouse_grants
      WHERE tenant_id = ? AND membership_id = ? AND warehouse_id = ? AND revoked_at IS NULL`)
      .get(this.tenantId, membershipId, warehouseId);
    if (!grant) throw new HttpError(403, 'Нет действующего назначения на один из складов перемещения');
  }
  private revokeActiveWarehouseGrantsForMembership(
    membershipId: string,
    actor: { memberId?: string; actorName?: string; actorRole?: RoleId; impersonatedBy?: string | null },
  ): void {
    const grants = this.db.prepare(`SELECT grant_id, warehouse_id FROM warehouse_grants
      WHERE tenant_id = ? AND membership_id = ? AND revoked_at IS NULL`)
      .all(this.tenantId, membershipId) as Array<{ grant_id: string; warehouse_id: string }>;
    if (!grants.length) return;
    if (!actor.memberId || !actor.actorName || !actor.actorRole) throw new HttpError(409, 'Для отзыва складских назначений требуется атрибутированный актор');
    const actorActive = this.db.prepare("SELECT membership_id FROM memberships WHERE tenant_id = ? AND membership_id = ? AND status = 'active'")
      .get(this.tenantId, actor.memberId);
    if (!actorActive) throw new HttpError(409, 'Актор отзыва складских назначений неактивен');
    const now = new Date().toISOString(), reason = 'Членство деактивировано';
    for (const grant of grants) {
      this.db.prepare(`UPDATE warehouse_grants SET revoked_by_membership_id = ?, revoked_at = ?, revoke_reason = ?
        WHERE tenant_id = ? AND grant_id = ? AND revoked_at IS NULL`)
        .run(actor.memberId, now, reason, this.tenantId, grant.grant_id);
      this.addLedger({
        action: 'team_update', actorId: actor.memberId, actorName: actor.actorName, actorRole: actor.actorRole,
        impersonatedBy: actor.impersonatedBy ?? null, warehouseId: grant.warehouse_id as WarehouseId,
        targetWarehouseId: null, productId: null, sku: null, quantityDelta: null,
        details: `Автоматически отозвано назначение склада ${grant.warehouse_id} у ${membershipId}; причина: ${reason}`,
      });
    }
  }

  createWarehouse(params: {
    code: string;
    city: string;
    shortName?: string;
    address?: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): WarehouseInfo {
    const code = params.code.trim().toUpperCase();
    const city = params.city.trim();
    if (!code || !city) {
      throw new HttpError(400, 'Код и город склада обязательны');
    }
    const slug = code.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const id = slug || `wh-${Date.now().toString(36)}`;
    const shortName = params.shortName?.trim() || city;
    const address = params.address?.trim() || '';

    const tx = this.db.transaction((): WarehouseInfo => {
      const duplicate = this.db
        .prepare('SELECT id FROM warehouses WHERE tenant_id = ? AND (UPPER(code) = ? OR id = ?)')
        .get(this.tenantId, code, id);
      if (duplicate) {
        throw new HttpError(409, `Склад с кодом «${code}» уже существует`);
      }

      const maxOrder = (
        this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM warehouses WHERE tenant_id = ?').get(this.tenantId) as { m: number }
      ).m;
      const sortOrder = maxOrder + 1;
      const nowIso = new Date().toISOString();

      this.db
        .prepare(
          'INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
        )
        .run(id, this.tenantId, code, city, shortName, address, sortOrder, nowIso);

      this.db
        .prepare(
          'INSERT OR IGNORE INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) SELECT ?, id, ?, 0, 0, 0 FROM products WHERE tenant_id = ?',
        )
        .run(this.tenantId, id, this.tenantId);

      this.addLedger({
        action: 'warehouse_create',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: id,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Создан склад ${code} (${city})`,
      });

      const row = this.db.prepare('SELECT * FROM warehouses WHERE tenant_id = ? AND id = ?').get(this.tenantId, id) as WarehouseRow;
      return this.rowToWarehouse(row);
    });

    return tx();
  }

  updateWarehouse(params: {
    warehouseId: string;
    code?: string;
    city?: string;
    shortName?: string;
    address?: string;
    sortOrder?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): WarehouseInfo {
    const tx = this.db.transaction((): WarehouseInfo => {
      const existing = this.requireWarehouse(params.warehouseId);

      const code = params.code !== undefined ? params.code.trim().toUpperCase() : existing.code;
      const city = params.city !== undefined ? params.city.trim() : existing.city;
      if (!code || !city) {
        throw new HttpError(400, 'Код и город склада не могут быть пустыми');
      }

      const duplicate = this.db
        .prepare('SELECT id FROM warehouses WHERE tenant_id = ? AND UPPER(code) = ? AND id != ?')
        .get(this.tenantId, code, existing.id);
      if (duplicate) {
        throw new HttpError(409, `Склад с кодом «${code}» уже существует`);
      }

      const shortName =
        params.shortName !== undefined ? params.shortName.trim() || city : existing.short_name;
      const address = params.address !== undefined ? params.address.trim() : existing.address;
      const sortOrder =
        params.sortOrder !== undefined && Number.isFinite(params.sortOrder)
          ? Math.round(params.sortOrder)
          : existing.sort_order;

      const changes: AuditFieldDiff[] = [];
      if (code !== existing.code) changes.push({ field: 'code', label: 'Код', before: existing.code, after: code });
      if (city !== existing.city) changes.push({ field: 'city', label: 'Город', before: existing.city, after: city });
      if (shortName !== existing.short_name) {
        changes.push({ field: 'shortName', label: 'Краткое имя', before: existing.short_name, after: shortName });
      }
      if (address !== existing.address) {
        changes.push({
          field: 'address',
          label: 'Адрес',
          before: existing.address || '—',
          after: address || '—',
        });
      }

      this.db
        .prepare(
          'UPDATE warehouses SET code = ?, city = ?, short_name = ?, address = ?, sort_order = ? WHERE tenant_id = ? AND id = ?',
        )
        .run(code, city, shortName, address, sortOrder, this.tenantId, existing.id);

      this.addLedger({
        action: 'warehouse_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: existing.id,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Обновлены реквизиты склада ${code} (${city})`,
        changes,
      });

      const row = this.db.prepare('SELECT * FROM warehouses WHERE tenant_id = ? AND id = ?').get(this.tenantId, existing.id) as WarehouseRow;
      return this.rowToWarehouse(row);
    });

    return tx();
  }

  archiveWarehouse(params: {
    warehouseId: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): WarehouseInfo {
    const tx = this.db.transaction((): WarehouseInfo => {
      const existing = this.requireWarehouse(params.warehouseId);
      if (existing.is_active === 0) {
        throw new HttpError(409, 'Склад уже находится в архиве');
      }

      const activeCount = (
        this.db.prepare('SELECT COUNT(*) AS c FROM warehouses WHERE tenant_id = ? AND is_active = 1').get(this.tenantId) as { c: number }
      ).c;
      if (activeCount <= 1) {
        throw new HttpError(409, 'В системе должен оставаться хотя бы один активный склад');
      }

      const nonZeroStock = (
        this.db
          .prepare(
            `SELECT COUNT(*) AS c
             FROM stock_levels sl
             JOIN products p ON p.id = sl.product_id
             JOIN warehouses w ON w.id = sl.warehouse_id
             WHERE sl.tenant_id = ? AND p.tenant_id = ? AND w.tenant_id = ? AND sl.warehouse_id = ? AND p.is_archived = 0 AND (sl.stock > 0 OR sl.transit > 0 OR sl.reserve > 0)`,
          )
          .get(this.tenantId, this.tenantId, this.tenantId, existing.id) as { c: number }
      ).c;
      if (nonZeroStock > 0) {
        throw new HttpError(
          409,
          'Нельзя архивировать склад с остатками, резервами или товарами в транзите',
        );
      }

      const openTransfers = (
        this.db
          .prepare(
            "SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = ? AND status = 'in_transit' AND (from_warehouse_id = ? OR to_warehouse_id = ?)",
          )
          .get(this.tenantId, existing.id, existing.id) as { c: number }
      ).c;
      if (openTransfers > 0) {
        throw new HttpError(409, 'Нельзя архивировать склад с открытыми перемещениями');
      }

      const openReserves = (
        this.db
          .prepare("SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = ? AND status = 'active' AND warehouse_id = ?")
          .get(this.tenantId, existing.id) as { c: number }
      ).c;
      if (openReserves > 0) {
        throw new HttpError(409, 'Нельзя архивировать склад с активными резервами');
      }

      this.db.prepare('UPDATE warehouses SET is_active = 0 WHERE tenant_id = ? AND id = ?').run(this.tenantId, existing.id);

      this.addLedger({
        action: 'warehouse_archive',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: existing.id,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Склад ${existing.code} (${existing.city}) перенесён в архив`,
        changes: [{ field: 'isActive', label: 'Статус склада', before: 'Активен', after: 'В архиве' }],
      });

      const row = this.db.prepare('SELECT * FROM warehouses WHERE tenant_id = ? AND id = ?').get(this.tenantId, existing.id) as WarehouseRow;
      return this.rowToWarehouse(row);
    });

    return tx();
  }

  restoreWarehouse(params: {
    warehouseId: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): WarehouseInfo {
    const tx = this.db.transaction((): WarehouseInfo => {
      const existing = this.requireWarehouse(params.warehouseId);

      this.db.prepare('UPDATE warehouses SET is_active = 1 WHERE tenant_id = ? AND id = ?').run(this.tenantId, existing.id);
      this.db
        .prepare(
          'INSERT OR IGNORE INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) SELECT ?, id, ?, 0, 0, 0 FROM products WHERE tenant_id = ?',
        )
        .run(this.tenantId, existing.id, this.tenantId);

      this.addLedger({
        action: 'warehouse_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: existing.id,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Склад ${existing.code} (${existing.city}) восстановлен из архива`,
        changes: [{ field: 'isActive', label: 'Статус склада', before: 'В архиве', after: 'Активен' }],
      });

      const row = this.db.prepare('SELECT * FROM warehouses WHERE tenant_id = ? AND id = ?').get(this.tenantId, existing.id) as WarehouseRow;
      return this.rowToWarehouse(row);
    });

    return tx();
  }

  private assembleProductRows(
    productRows: ProductRow[],
    warehouses: WarehouseInfo[],
    stockRows: StockRow[],
  ): Product[] {
    const stockByProduct = new Map<string, StockRow[]>();
    for (const row of stockRows) {
      const list = stockByProduct.get(row.product_id) ?? [];
      list.push(row);
      stockByProduct.set(row.product_id, list);
    }

    return productRows.map((p) => {
      const buckets: Record<string, { stock: number; transit: number; reserve: number }> = {};
      for (const w of warehouses) {
        buckets[w.id] = { stock: 0, transit: 0, reserve: 0 };
      }
      for (const s of stockByProduct.get(p.id) ?? []) {
        buckets[s.warehouse_id] = { stock: s.stock, transit: s.transit, reserve: s.reserve };
      }
      const saleState: ProductSaleState = p.sale_state === 'not_for_sale' ? 'not_for_sale' : 'sellable';
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        subgroup: p.subgroup,
        subcategory: p.subcategory,
        categoryId: p.category_id ?? null,
        subcategoryId: p.subcategory_id ?? null,
        subgroupId: p.subgroup_id ?? null,
        minStock: Number(p.min_stock ?? 0),
        pricesUsd: {
          stop: p.price_stop_usd,
          partner: p.price_partner_usd,
          wholesale: p.price_wholesale_usd,
          retail: p.price_retail_usd,
          site: p.price_site_usd,
        },
        warehouses: buckets as Product['warehouses'],
        updatedAt: p.updated_at,
        version: Number(p.version ?? 1),
        isArchived: p.is_archived === 1,
        saleState,
        archivedAt: p.archived_at ?? null,
        archivedByMembershipId: p.archived_by_membership_id ?? null,
        archiveReason: p.archive_reason ?? null,
        restoredAt: p.restored_at ?? null,
        restoredByMembershipId: p.restored_by_membership_id ?? null,
      };
    });
  }

  private assembleProductById(productId: string, includeArchived = true): Product | null {
    const row = this.db
      .prepare(
        includeArchived
          ? 'SELECT * FROM products WHERE tenant_id = ? AND id = ?'
          : 'SELECT * FROM products WHERE tenant_id = ? AND id = ? AND is_archived = 0',
      )
      .get(this.tenantId, productId) as ProductRow | undefined;
    if (!row) return null;
    const warehouses = this.getWarehouses();
    const stockRows = this.db
      .prepare('SELECT * FROM stock_levels WHERE tenant_id = ? AND product_id = ?')
      .all(this.tenantId, row.id) as StockRow[];
    return this.assembleProductRows([row], warehouses, stockRows)[0] ?? null;
  }

  getProductById(
    productId: string,
    options?: {
      includeArchived?: boolean;
      projection?: 'full' | 'manager' | 'storekeeper';
      membershipId?: string;
    },
  ): Product | WarehousekeeperProduct {
    const includeArchived = options?.includeArchived ?? true;
    const product = this.assembleProductById(productId, includeArchived);
    if (!product) {
      throw new HttpError(404, 'Позиция не найдена');
    }
    const projection = options?.projection ?? 'full';
    if (projection === 'manager') {
      return this.redactManagerProducts([product])[0]!;
    }
    if (projection === 'storekeeper') {
      const membershipId = options?.membershipId;
      if (!membershipId) {
        throw new HttpError(403, 'Не определён профиль кладовщика');
      }
      const warehouseIds = this.listWarehousekeeperWarehouses(membershipId).map((w) => w.id);
      if (warehouseIds.length === 0) {
        throw new HttpError(404, 'Позиция не найдена');
      }
      const placeholders = warehouseIds.map(() => '?').join(',');
      const hasStock = this.db.prepare(`
        SELECT 1 FROM stock_levels
        WHERE tenant_id = ? AND product_id = ? AND warehouse_id IN (${placeholders})
          AND (stock <> 0 OR transit <> 0 OR reserve <> 0)
        LIMIT 1
      `).get(this.tenantId, product.id, ...warehouseIds);
      const hasTransfer = hasStock || this.db.prepare(`
        SELECT 1 FROM transfers
        WHERE tenant_id = ? AND product_id = ?
          AND from_warehouse_id IN (${placeholders}) AND to_warehouse_id IN (${placeholders})
        LIMIT 1
      `).get(this.tenantId, product.id, ...warehouseIds, ...warehouseIds);
      const hasReservation = hasTransfer || this.db.prepare(`
        SELECT 1 FROM reservations
        WHERE tenant_id = ? AND product_id = ? AND warehouse_id IN (${placeholders})
        LIMIT 1
      `).get(this.tenantId, product.id, ...warehouseIds);
      if (!hasReservation) {
        throw new HttpError(404, 'Позиция не найдена');
      }
      const buckets: WarehousekeeperProduct['warehouses'] = {};
      for (const warehouseId of warehouseIds) {
        buckets[warehouseId] = product.warehouses[warehouseId] ?? { stock: 0, transit: 0, reserve: 0 };
      }
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category,
        subgroup: product.subgroup,
        subcategory: product.subcategory,
        minStock: product.minStock,
        warehouses: buckets,
        updatedAt: product.updatedAt,
        isArchived: product.isArchived,
        saleState: product.saleState,
      };
    }
    return product;
  }

  private assembleProducts(): Product[] {
    const warehouses = this.getWarehouses();
    const productRows = this.db
      .prepare('SELECT * FROM products WHERE tenant_id = ? AND is_archived = 0 ORDER BY rowid')
      .all(this.tenantId) as ProductRow[];
    const stockRows = this.db.prepare('SELECT * FROM stock_levels WHERE tenant_id = ?').all(this.tenantId) as StockRow[];
    return this.assembleProductRows(productRows, warehouses, stockRows);
  }

  private getStockRow(productId: string, warehouseId: string): StockRow {
    const row = this.db
      .prepare('SELECT * FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
      .get(this.tenantId, productId, warehouseId) as StockRow | undefined;
    if (!row) {
      throw new HttpError(404, 'Остаток по указанному складу не найден');
    }
    return row;
  }

  private touchProduct(productId: string, nowIso: string): void {
    this.db
      .prepare('UPDATE products SET updated_at = ?, version = version + 1 WHERE tenant_id = ? AND id = ?')
      .run(nowIso, this.tenantId, productId);
  }

  private requireProduct(productId: string): ProductRow {
    const row = this.db
      .prepare('SELECT * FROM products WHERE tenant_id = ? AND id = ? AND is_archived = 0')
      .get(this.tenantId, productId) as ProductRow | undefined;
    if (!row) throw new HttpError(404, 'Позиция не найдена');
    return row;
  }

  private requireProductAnyStatus(productId: string): ProductRow {
    const row = this.db
      .prepare('SELECT * FROM products WHERE tenant_id = ? AND id = ?')
      .get(this.tenantId, productId) as ProductRow | undefined;
    if (!row) throw new HttpError(404, 'Позиция не найдена');
    return row;
  }

  private requireWarehouse(warehouseId: string, requireActive = false): WarehouseRow {
    const row = this.db.prepare('SELECT * FROM warehouses WHERE tenant_id = ? AND id = ?').get(this.tenantId, warehouseId) as WarehouseRow | undefined;
    if (!row) throw new HttpError(404, 'Склад не найден');
    if (requireActive && row.is_active !== 1) {
      throw new HttpError(409, `Склад «${row.city}» находится в архиве`);
    }
    return row;
  }

  // --- Company profile ---

  getCompanyProfile(): CompanyProfile {
    const row = this.db
      .prepare("SELECT value FROM settings WHERE tenant_id = ? AND key = 'company_profile'")
      .get(this.tenantId) as { value: string } | undefined;
    if (!row) return { name: '', inn: '', updatedAt: null };
    return JSON.parse(row.value) as CompanyProfile;
  }

  updateCompanyProfile(params: { name: string; inn: string }): CompanyProfile {
    const name = params.name.trim();
    const inn = params.inn.replace(/\s/g, '');
    if (name.length < 2 || name.length > 160) {
      throw new HttpError(400, 'Название компании должно содержать от 2 до 160 символов');
    }
    if (!/^(?:\d{10}|\d{12})$/.test(inn)) {
      throw new HttpError(400, 'ИНН должен содержать 10 или 12 цифр');
    }
    const profile: CompanyProfile = { name, inn, updatedAt: new Date().toISOString() };
    this.db
      .prepare("INSERT INTO settings (tenant_id, key, value) VALUES (?, 'company_profile', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value")
      .run(this.tenantId, JSON.stringify(profile));
    return profile;
  }

  // --- FX ---

  private readFx(): FxRateInfo {
    const row = this.db.prepare("SELECT value FROM settings WHERE tenant_id = ? AND key = 'fx'").get(this.tenantId) as { value: string };
    return JSON.parse(row.value) as FxRateInfo;
  }

  private writeFx(fx: FxRateInfo): void {
    this.db
      .prepare("INSERT INTO settings (tenant_id, key, value) VALUES (?, 'fx', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value")
      .run(this.tenantId, JSON.stringify(fx));
  }

  private recalcEffectiveFx(fx: FxRateInfo): FxRateInfo {
    const base = fx.manualOverride ?? fx.cbrRate;
    fx.usdToRub = Number((base * (1 + fx.markupPercent / 100)).toFixed(2));
    return fx;
  }

  async syncFxRate(force = false): Promise<FxRateInfo> {
    const now = Date.now();
    if (!force && now - this.lastFxFetchMs < 1000 * 60 * 30) {
      return this.readFx();
    }

    const tryFetch = async (url: string): Promise<{ rate: number; source: string; rateDate: string } | null> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        if (url.includes('cbr')) {
          const json = (await res.json()) as { Date?: string; Valute?: { USD?: { Value?: number } } };
          const usdVal = json?.Valute?.USD?.Value;
          if (typeof usdVal === 'number' && Number.isFinite(usdVal) && usdVal > 0) {
            return {
              rate: Number(usdVal.toFixed(4)),
              source: 'ЦБ РФ (cbr-xml-daily.ru)',
              rateDate: json.Date ? json.Date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            };
          }
        } else {
          const json = (await res.json()) as { rates?: { RUB?: number } };
          const rubVal = json?.rates?.RUB;
          if (typeof rubVal === 'number' && Number.isFinite(rubVal) && rubVal > 0) {
            return {
              rate: Number(rubVal.toFixed(4)),
              source: 'ExchangeRate API (open.er-api.com)',
              rateDate: new Date().toISOString().slice(0, 10),
            };
          }
        }
        return null;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
      }
    };

    const fetched =
      (await tryFetch('https://www.cbr-xml-daily.ru/daily_json.js')) ??
      (await tryFetch('https://open.er-api.com/v6/latest/USD'));

    if (fetched) {
      const tx = this.db.transaction(() => {
        const fx = this.readFx();
        fx.cbrRate = fetched.rate;
        fx.source = fetched.source;
        fx.cbrDate = fetched.rateDate;
        fx.updatedAt = new Date().toISOString();
        this.recalcEffectiveFx(fx);
        this.writeFx(fx);
        this.db
          .prepare(
            'INSERT INTO fx_rates (tenant_id, cbr_rate, effective_rate, manual_override, markup_percent, source, rate_date, fetched_at, actor_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          )
          .run(
            this.tenantId,
            fetched.rate,
            fx.usdToRub,
            fx.manualOverride,
            fx.markupPercent,
            fetched.source,
            fetched.rateDate,
            fx.updatedAt,
            null,
          );
      });
      tx();
      this.lastFxFetchMs = now;
    }

    return this.readFx();
  }

  updateFxSettings(params: {
    manualOverride: number | null;
    markupPercent: number;
    actorId?: string;
    actorName?: string;
    actorRole?: RoleId;
    impersonatedBy?: string | null;
  }): FxRateInfo {
    const tx = this.db.transaction((): FxRateInfo => {
      const prevFx = this.readFx();
      const fx = this.readFx();
      fx.manualOverride = params.manualOverride;
      fx.markupPercent = params.markupPercent;
      fx.updatedAt = new Date().toISOString();
      this.recalcEffectiveFx(fx);
      this.writeFx(fx);

      const sourceLabel =
        params.manualOverride !== null
          ? 'Ручная фиксация курса'
          : 'Наценка к курсу ЦБ РФ';

      this.db
        .prepare(
          'INSERT INTO fx_rates (tenant_id, cbr_rate, effective_rate, manual_override, markup_percent, source, rate_date, fetched_at, actor_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .run(
          this.tenantId,
          fx.cbrRate,
          fx.usdToRub,
          fx.manualOverride,
          fx.markupPercent,
          sourceLabel,
          fx.cbrDate,
          fx.updatedAt,
          params.actorName ?? 'Система',
        );

      const changes: AuditFieldDiff[] = [];
      if (prevFx.manualOverride !== fx.manualOverride) {
        changes.push({
          field: 'manualOverride',
          label: 'Ручной курс',
          before: prevFx.manualOverride !== null ? `${prevFx.manualOverride.toFixed(2)} ₽` : 'Авто (ЦБ РФ)',
          after: fx.manualOverride !== null ? `${fx.manualOverride.toFixed(2)} ₽` : 'Авто (ЦБ РФ)',
        });
      }
      if (prevFx.markupPercent !== fx.markupPercent) {
        changes.push({
          field: 'markupPercent',
          label: 'Наценка %',
          before: `${prevFx.markupPercent}%`,
          after: `${fx.markupPercent}%`,
        });
      }
      if (prevFx.usdToRub !== fx.usdToRub) {
        changes.push({
          field: 'usdToRub',
          label: 'Рабочий курс',
          before: `${prevFx.usdToRub.toFixed(2)} ₽`,
          after: `${fx.usdToRub.toFixed(2)} ₽`,
        });
      }

      if (params.actorName && params.actorRole) {
        this.addLedger({
          action: 'fx_update',
          actorId: params.actorId ?? null,
          actorName: params.actorName,
          actorRole: params.actorRole,
          impersonatedBy: params.impersonatedBy ?? null,
          warehouseId: null,
          targetWarehouseId: null,
          productId: null,
          sku: null,
          quantityDelta: fx.usdToRub,
          details:
            params.manualOverride !== null
              ? `Ручной курс ${params.manualOverride.toFixed(2)} ₽, наценка ${params.markupPercent}% → рабочий ${fx.usdToRub.toFixed(2)} ₽`
              : `Авто по ЦБ РФ (${fx.cbrRate.toFixed(2)} ₽), наценка ${params.markupPercent}% → рабочий ${fx.usdToRub.toFixed(2)} ₽`,
          changes,
        });
      }

      return fx;
    });
    return tx();
  }

  getFxHistory(limit = 30): FxRateHistoryEntry[] {
    const safeLimit = Math.min(100, Math.max(1, Math.round(limit)));
    const rows = this.db
      .prepare('SELECT * FROM fx_rates WHERE tenant_id = ? ORDER BY id DESC LIMIT ?')
      .all(this.tenantId, safeLimit) as Array<{
      id: number;
      cbr_rate: number;
      effective_rate: number | null;
      manual_override: number | null;
      markup_percent: number | null;
      source: string;
      rate_date: string;
      fetched_at: string;
      actor_name: string | null;
    }>;

    return rows.map((r) => ({
      id: r.id,
      cbrRate: r.cbr_rate,
      effectiveRate: r.effective_rate ?? r.cbr_rate,
      manualOverride: r.manual_override ?? null,
      markupPercent: Number(r.markup_percent ?? 0),
      source: r.source,
      rateDate: r.rate_date,
      fetchedAt: r.fetched_at,
      actorName: r.actor_name ?? null,
    }));
  }

  // --- Команда и аутентификация ---

  private rowToTeamMember(r: TeamRow): TeamMember {
    return {
      id: r.id,
      name: r.name,
      login: r.login ?? r.id,
      role: r.role as RoleId,
      title: r.title,
      hasPassword: r.has_password === 1 && Boolean(r.password_hash),
      isActive: r.is_active === 1,
      createdAt: r.created_at,
    };
  }

  private teamRowSelect(): string {
    return `
      SELECT m.membership_id AS id, m.display_name AS name, u.login, m.role, m.title,
        u.pin_hash, u.has_pin, u.password_hash, u.has_password,
        CASE WHEN m.status = 'active' AND u.status = 'active' THEN 1 ELSE 0 END AS is_active,
        m.created_at, u.user_id
      FROM memberships m
      JOIN users u ON u.user_id = m.user_id
    `;
  }

  getTeamMembers(): TeamMember[] {
    const rows = this.db.prepare(`
      ${this.teamRowSelect()}
      WHERE m.tenant_id = ?
      ORDER BY m.created_at, m.membership_id
    `).all(this.tenantId) as TeamRow[];
    return rows.map((r) => this.rowToTeamMember(r));
  }

  getPublicAccountHints(): PublicAccountHint[] {
    const rows = this.db.prepare(`
      SELECT m.membership_id AS id, m.display_name AS name
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.tenant_id = ? AND m.status = 'active' AND u.status = 'active'
      ORDER BY CASE WHEN m.role = 'admin' THEN 1 ELSE 0 END, m.created_at, m.membership_id
    `).all(this.tenantId) as Array<{ id: string; name: string }>;
    return rows.map((r) => ({ id: r.id, name: r.name }));
  }

  getInitialSetupAccountHints(): PublicAccountHint[] {
    const rows = this.db.prepare(`
      SELECT m.membership_id AS id, m.display_name AS name
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.tenant_id = ? AND m.status = 'active' AND u.status = 'active' AND m.role <> 'admin'
      ORDER BY m.created_at, m.membership_id
    `).all(this.tenantId) as Array<{ id: string; name: string }>;
    return rows.map((r) => ({ id: r.id, name: r.name }));
  }

  needsInitialSetup(): boolean {
    const row = this.db.prepare(`
      SELECT COUNT(*) AS c
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.tenant_id = ? AND m.role = 'admin' AND m.status = 'active'
        AND u.status = 'active' AND u.has_password = 1 AND u.password_hash IS NOT NULL
    `).get(this.tenantId) as { c: number };
    return row.c === 0;
  }

  getAuthBootstrapState(sessionToken?: string): AuthBootstrapResponse {
    const verified = this.verifySessionToken(sessionToken);
    const build = (): AuthBootstrapResponse => {
      const needsInitialSetup = this.needsInitialSetup();
      const accounts = this.getPublicAccountHints();
      const setupAccounts = needsInitialSetup ? this.getInitialSetupAccountHints() : [];
      return {
        authenticated: Boolean(verified),
        needsInitialSetup,
        session: verified
          ? {
              memberId: verified.memberId,
              login: verified.login,
              role: verified.role,
              userName: verified.userName,
              permissions: ROLE_DEFINITIONS[verified.role].permissions,
              impersonatedBy: verified.impersonatedBy,
            }
          : null,
        accounts,
        setupAccounts,
      };
    };
    return runWithTenantScope(verified?.tenantId ?? LEGACY_TENANT_ID, build);
  }

  completeInitialSetup(params: {
    directorPassword: string;
    memberPasswords?: Record<string, string>;
  }): { memberId: string; login: string; role: RoleId; userName: string } {
    const directorPassword = assertValidPassword(params.directorPassword, 'Пароль руководителя');

    const tx = this.db.transaction(() => {
      if (!this.needsInitialSetup()) {
        throw new HttpError(409, 'Первичная настройка пароля уже выполнена');
      }

      let director = this.db.prepare(`
        ${this.teamRowSelect()}
        WHERE m.tenant_id = ? AND m.role = 'admin' AND m.status = 'active' AND u.status = 'active'
        ORDER BY m.created_at LIMIT 1
      `).get(this.tenantId) as TeamRow | undefined;

      if (!director) {
        const nowIso = new Date().toISOString();
        const memberId = 'usr-director';
        const userId = 'user:usr-director';
        this.db.prepare(`
          INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
          VALUES (?, 'director', NULL, 0, NULL, 0, 'active', ?)
        `).run(userId, nowIso);
        this.db.prepare(`
          INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
          VALUES (?, ?, ?, 'Руководитель', 'admin', 'Руководитель (Администратор)', 'active', ?)
        `).run(memberId, this.tenantId, userId, nowIso);
        director = this.getTeamRow(memberId)!;
      }

      const directorHash = hashPassword(directorPassword);
      this.db.prepare('UPDATE users SET password_hash = ?, has_password = 1 WHERE user_id = ?')
        .run(directorHash, director.user_id);

      if (params.memberPasswords && typeof params.memberPasswords === 'object') {
        for (const [mId, rawPwd] of Object.entries(params.memberPasswords)) {
          if (mId === director.id || typeof rawPwd !== 'string' || rawPwd === '') continue;
          const validPwd = assertValidPassword(rawPwd, 'Пароль сотрудника');
          const row = this.getTeamRow(mId);
          if (row && row.is_active === 1) {
            this.db.prepare('UPDATE users SET password_hash = ?, has_password = 1 WHERE user_id = ?')
              .run(hashPassword(validPwd), row.user_id);
            this.revokeAllSessionsForMember(row.id);
          }
        }
      }

      this.addLedger({
        action: 'team_update',
        actorId: director.id,
        actorName: director.name,
        actorRole: 'admin',
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: 'Выполнена первичная настройка пароля Руководителя',
      });

      return {
        memberId: director.id,
        login: director.login ?? director.id,
        role: director.role as RoleId,
        userName: director.name,
      };
    });

    return tx.immediate();
  }

  reserveLoginRateLimit(ipKey: string, accountKeys: string[]): string {
    const now = Date.now();
    const reservationId = crypto.randomUUID();
    const expiresAt = now + 5 * 60 * 1000;
    const keys = [...new Set([ipKey, ...accountKeys])];
    const limits = keys.map((key) => ({
      key,
      limit: key.startsWith('ip:') ? 50 : 10,
    }));

    const tx = this.db.transaction(() => {
      this.db.prepare(
        'DELETE FROM login_rate_limits WHERE expires_at <= ?',
      ).run(now);
      this.db.prepare(
        'DELETE FROM login_rate_limit_reservations WHERE expires_at <= ?',
      ).run(now);

      const findFailures = this.db.prepare(
        'SELECT attempts FROM login_rate_limits WHERE rate_key = ? AND expires_at > ?',
      );
      const countReservations = this.db.prepare(
        'SELECT COUNT(*) AS count FROM login_rate_limit_reservations WHERE rate_key = ? AND expires_at > ?',
      );

      for (const item of limits) {
        const failure = findFailures.get(item.key, now) as
          | { attempts: number }
          | undefined;
        const active = countReservations.get(item.key, now) as { count: number };

        if ((failure?.attempts ?? 0) + active.count >= item.limit) {
          throw new HttpError(
            429,
            'Слишком много неудачных попыток входа. Попробуйте через 5 минут',
          );
        }
      }

      const failureCount = (
        this.db.prepare('SELECT COUNT(*) AS count FROM login_rate_limits').get() as {
          count: number;
        }
      ).count;
      const reservationCount = (
        this.db.prepare(
          'SELECT COUNT(*) AS count FROM login_rate_limit_reservations',
        ).get() as { count: number }
      ).count;

      if (reservationCount + keys.length > 20_000 || failureCount > 20_000) {
        throw new HttpError(
          503,
          'Защита входа временно перегружена. Попробуйте позже',
        );
      }

      const insert = this.db.prepare(`
        INSERT INTO login_rate_limit_reservations
          (reservation_id, rate_key, expires_at)
        VALUES (?, ?, ?)
      `);
      for (const key of keys) {
        insert.run(reservationId, key, expiresAt);
      }
    });

    tx.immediate();
    return reservationId;
  }

  completeLoginRateLimit(
    reservationId: string,
    ipKey: string,
    accountKeys: string[],
    outcome: 'success' | 'failure' | 'release',
  ): void {
    const now = Date.now();
    const keys = [...new Set([ipKey, ...accountKeys])];

    const tx = this.db.transaction(() => {
      const reservationRows = this.db.prepare(`
        SELECT rate_key, expires_at
        FROM login_rate_limit_reservations
        WHERE reservation_id = ?
      `).all(reservationId) as Array<{ rate_key: string; expires_at: number }>;

      const reservedKeys = new Set(reservationRows.map((row) => row.rate_key));
      const reservationIsValid = (
        reservationRows.length === keys.length &&
        reservedKeys.size === keys.length &&
        keys.every((key) => reservedKeys.has(key)) &&
        reservationRows.every((row) => row.expires_at > now)
      );

      if (!reservationIsValid) {
        this.db.prepare(
          'DELETE FROM login_rate_limit_reservations WHERE reservation_id = ?',
        ).run(reservationId);
        return;
      }

      this.db.prepare(
        'DELETE FROM login_rate_limit_reservations WHERE reservation_id = ?',
      ).run(reservationId);

      if (outcome === 'success') {
        const remove = this.db.prepare(
          'DELETE FROM login_rate_limits WHERE rate_key = ?',
        );
        for (const key of new Set(accountKeys)) {
          remove.run(key);
        }
        return;
      }

      if (outcome === 'release') return;

      this.db.prepare(
        'DELETE FROM login_rate_limits WHERE expires_at <= ?',
      ).run(now);

      const missing = keys.filter((key) => !this.db.prepare(
        'SELECT 1 FROM login_rate_limits WHERE rate_key = ?',
      ).get(key));

      const count = (
        this.db.prepare('SELECT COUNT(*) AS count FROM login_rate_limits').get() as {
          count: number;
        }
      ).count;

      if (count + missing.length > 20_000) {
        throw new HttpError(
          503,
          'Защита входа временно перегружена. Попробуйте позже',
        );
      }

      const insert = this.db.prepare(`
        INSERT INTO login_rate_limits (rate_key, attempts, expires_at)
        VALUES (?, 1, ?)
        ON CONFLICT(rate_key) DO UPDATE SET
          attempts = CASE
            WHEN login_rate_limits.expires_at <= ? THEN 1
            ELSE login_rate_limits.attempts + 1
          END,
          expires_at = CASE
            WHEN login_rate_limits.expires_at <= ? THEN excluded.expires_at
            ELSE login_rate_limits.expires_at
          END
      `);

      const expiresAt = now + 5 * 60 * 1000;
      for (const key of keys) {
        insert.run(key, expiresAt, now, now);
      }
    });

    tx.immediate();
  }

  getLoginAccountId(params: {
    memberId?: string;
    login?: string;
  }): string | null {
    let userId: string | undefined;
    if (params.memberId && typeof params.memberId === 'string') {
      const row = this.db.prepare(`
        SELECT u.user_id
        FROM memberships m
        JOIN users u ON u.user_id = m.user_id
        JOIN tenants t ON t.tenant_id = m.tenant_id
        WHERE m.membership_id = ? AND m.status = 'active'
          AND u.status = 'active' AND t.status = 'active'
      `).get(params.memberId.trim()) as { user_id: string } | undefined;
      userId = row?.user_id;
    } else if (params.login && typeof params.login === 'string') {
      const cleanLogin = normalizeLogin(params.login);
      const row = this.db.prepare("SELECT user_id FROM users WHERE LOWER(login) = ? AND status = 'active'")
        .get(cleanLogin) as { user_id: string } | undefined;
      userId = row?.user_id;
    }
    if (!userId) return null;
    const activeMemberships = this.db.prepare(`
      SELECT m.membership_id
      FROM memberships m JOIN tenants t ON t.tenant_id = m.tenant_id
      WHERE m.user_id = ? AND m.status = 'active' AND t.status = 'active'
    `).all(userId) as Array<{ membership_id: string }>;
    return activeMemberships.length === 1 ? activeMemberships[0].membership_id : null;
  }

  authenticateWithPassword(params: {
    memberId?: string;
    login?: string;
    password: string;
  }): { memberId: string; login: string; role: RoleId; userName: string } {
    if (typeof params.password !== 'string' || params.password.length === 0) {
      throw new HttpError(401, 'Введите пароль');
    }

    const cleanLogin = params.login && typeof params.login === 'string' ? normalizeLogin(params.login) : null;
    const member = this.db.prepare(`
      SELECT m.membership_id AS id, m.display_name AS name, u.login, m.role, m.title,
        u.password_hash, u.has_password, m.status AS membership_status,
        u.status AS user_status, m.user_id
      FROM memberships m
      JOIN users u ON u.user_id = m.user_id
      JOIN tenants t ON t.tenant_id = m.tenant_id
      WHERE ${params.memberId ? 'm.membership_id = ?' : 'LOWER(u.login) = ?'}
        AND m.status = 'active' AND u.status = 'active' AND t.status = 'active'
    `).get(params.memberId ? params.memberId.trim() : cleanLogin) as
      | { id: string; name: string; login: string; role: string; title: string; password_hash: string | null; has_password: number; user_id: string }
      | undefined;

    if (!member) throw new HttpError(401, 'Неверный логин или пароль');
    if (member.has_password !== 1 || !member.password_hash) {
      throw new HttpError(409, 'Первичная настройка пароля ещё не выполнена');
    }
    const passwordOk = verifyPasswordHash(params.password, member.password_hash);
    if (!passwordOk) throw new HttpError(401, 'Неверный логин или пароль');
    const activeMembershipCount = (this.db.prepare(`
      SELECT COUNT(*) AS c FROM memberships m JOIN tenants t ON t.tenant_id = m.tenant_id
      WHERE m.user_id = ? AND m.status = 'active' AND t.status = 'active'
    `).get(member.user_id) as { c: number }).c;
    if (activeMembershipCount !== 1) {
      throw new HttpError(401, 'Для учётной записи требуется однозначное активное членство');
    }

    return {
      memberId: member.id,
      login: member.login,
      role: member.role as RoleId,
      userName: member.name,
    };
  }

  impersonateMember(params: {
    actorMemberId: string;
    actorRole: RoleId;
    actorName: string;
    targetMemberId: string;
  }): { memberId: string; login: string; role: RoleId; userName: string; impersonatedBy: string } {
    if (params.actorRole !== 'admin') {
      throw new HttpError(403, 'Вход в профиль сотрудника доступен только Руководителю');
    }
    const target = this.getTeamRow(params.targetMemberId);
    if (!target) {
      throw new HttpError(404, 'Сотрудник не найден');
    }
    if (target.id === params.actorMemberId) {
      throw new HttpError(400, 'Вы уже работаете под этим профилем');
    }
    if (target.is_active !== 1) {
      throw new HttpError(409, 'Учётная запись сотрудника отключена');
    }
    if (target.role === 'admin') {
      throw new HttpError(403, 'Для входа в профиль другого руководителя введите его пароль');
    }

    this.addLedger({
      action: 'auth_impersonate',
      actorId: params.actorMemberId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      impersonatedBy: null,
      warehouseId: null,
      targetWarehouseId: null,
      productId: null,
      sku: null,
      quantityDelta: null,
      details: `Вход руководителя в профиль сотрудника ${target.name} (@${target.login ?? target.id})`,
    });

    return {
      memberId: target.id,
      login: target.login ?? target.id,
      role: target.role as RoleId,
      userName: target.name,
      impersonatedBy: params.actorMemberId,
    };
  }

  private getTeamRow(memberId: string): TeamRow | undefined {
    return this.db.prepare(`
      ${this.teamRowSelect()}
      WHERE m.tenant_id = ? AND m.membership_id = ?
    `).get(this.tenantId, memberId) as TeamRow | undefined;
  }

  addTeamMember(params: {
    name: string;
    login: string;
    role: RoleId;
    title: string;
    password: string;
    actorId?: string;
    actorName?: string;
    actorRole?: RoleId;
    impersonatedBy?: string | null;
  }): TeamMember {
    const cleanName = params.name.trim();
    if (!cleanName) throw new HttpError(400, 'Укажите имя сотрудника');
    const cleanLogin = normalizeLogin(params.login ?? '');
    if (!LOGIN_PATTERN.test(cleanLogin)) {
      throw new HttpError(400, 'Логин должен содержать 2–32 символа: латинские буквы, цифры, точку, дефис или подчёркивание');
    }
    const validPassword = assertValidPassword(params.password, 'Пароль');

    const tx = this.db.transaction((): TeamMember => {
      const duplicate = this.db.prepare('SELECT user_id FROM users WHERE LOWER(login) = ?').get(cleanLogin);
      if (duplicate) throw new HttpError(409, `Логин «${cleanLogin}» уже используется`);

      const id = uid('usr');
      const userId = `user:${id}`;
      const title = params.title.trim().slice(0, 80) || ROLE_DEFINITIONS[params.role].title;
      const nowIso = new Date().toISOString();
      this.db.prepare(`
        INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
        VALUES (?, ?, ?, 1, NULL, 0, 'active', ?)
      `).run(userId, cleanLogin, hashPassword(validPassword), nowIso);
      this.db.prepare(`
        INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
      `).run(id, this.tenantId, userId, cleanName.slice(0, 60), params.role, title, nowIso);

      this.addLedger({
        action: 'team_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName ?? 'Система',
        actorRole: params.actorRole ?? 'admin',
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Создан сотрудник ${cleanName.slice(0, 60)} (@${cleanLogin}, роль: ${ROLE_DEFINITIONS[params.role].title})`,
      });

      return this.rowToTeamMember(this.getTeamRow(id)!);
    });
    return tx();
  }

  updateTeamMember(params: {
    memberId: string;
    actorMemberId?: string;
    actorName?: string;
    actorRole?: RoleId;
    impersonatedBy?: string | null;
    name?: string;
    role?: RoleId;
    title?: string;
    isActive?: boolean;
    newPassword?: string;
  }): TeamMember {
    const tx = this.db.transaction((): TeamMember => {
      const target = this.getTeamRow(params.memberId);
      if (!target) {
        throw new HttpError(404, 'Сотрудник не найден');
      }

      const nextName =
        params.name !== undefined ? params.name.trim().slice(0, 60) : target.name;
      if (!nextName) {
        throw new HttpError(400, 'Имя сотрудника не может быть пустым');
      }
      const nextRole = params.role ?? (target.role as RoleId);
      const nextTitle =
        params.title !== undefined
          ? params.title.trim().slice(0, 80) || ROLE_DEFINITIONS[nextRole].title
          : target.title;
      const nextIsActive =
        params.isActive !== undefined ? params.isActive : target.is_active === 1;

      if (params.actorMemberId && target.id === params.actorMemberId && !nextIsActive) {
        throw new HttpError(409, 'Нельзя отключить собственный аккаунт');
      }

      const wasActiveAdmin = target.role === 'admin' && target.is_active === 1;
      const staysActiveAdmin = nextRole === 'admin' && nextIsActive;
      if (wasActiveAdmin && !staysActiveAdmin) {
        const otherAdmins = (
          this.db
            .prepare(
              "SELECT COUNT(*) AS c FROM memberships WHERE tenant_id = ? AND role = 'admin' AND status = 'active' AND membership_id != ?",
            )
            .get(this.tenantId, target.id) as { c: number }
        ).c;
        if (otherAdmins === 0) {
          throw new HttpError(
            409,
            'В системе должен оставаться хотя бы один активный руководитель',
          );
        }
      }

      let nextPasswordHash = target.password_hash;
      let nextHasPassword = target.has_password;
      const passwordChanged = params.newPassword !== undefined;
      if (passwordChanged) {
        const validPwd = assertValidPassword(params.newPassword, 'Новый пароль');
        nextPasswordHash = hashPassword(validPwd);
        nextHasPassword = 1;
      }

      this.db.prepare(`
        UPDATE memberships
        SET display_name = ?, role = ?, title = ?, status = ?,
          deactivated_at = CASE WHEN ? = 1 THEN NULL ELSE COALESCE(deactivated_at, ?) END
        WHERE tenant_id = ? AND membership_id = ?
      `).run(
        nextName, nextRole, nextTitle, nextIsActive ? 'active' : 'disabled',
        nextIsActive ? 1 : 0, new Date().toISOString(), this.tenantId, target.id,
      );
      if (passwordChanged) {
        this.db.prepare('UPDATE users SET password_hash = ?, has_password = ? WHERE user_id = ?')
          .run(nextPasswordHash, nextHasPassword, target.user_id);
      }

      const roleChanged = nextRole !== target.role;
      const deactivated = target.is_active === 1 && !nextIsActive;
      if (roleChanged || deactivated || passwordChanged) this.revokeAllSessionsForMember(target.id);
      if (deactivated) this.revokeActiveWarehouseGrantsForMembership(target.id, {
        memberId: params.actorMemberId, actorName: params.actorName, actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy,
      });

      const changes: string[] = [];
      const diffRows: AuditFieldDiff[] = [];
      if (nextName !== target.name) {
        changes.push(`имя → ${nextName}`);
        diffRows.push({ field: 'name', label: 'Имя', before: target.name, after: nextName });
      }
      if (roleChanged) {
        const prevRoleTitle = ROLE_DEFINITIONS[target.role as RoleId]?.title ?? target.role;
        const nextRoleTitle = ROLE_DEFINITIONS[nextRole].title;
        changes.push(`роль → ${nextRoleTitle}`);
        diffRows.push({ field: 'role', label: 'Роль', before: prevRoleTitle, after: nextRoleTitle });
      }
      if (nextTitle !== target.title) {
        diffRows.push({ field: 'title', label: 'Должность', before: target.title || '—', after: nextTitle });
      }
      if (deactivated) {
        changes.push('отключён');
        diffRows.push({ field: 'isActive', label: 'Доступ', before: 'Активен', after: 'Отключён' });
      }
      if (target.is_active === 0 && nextIsActive) {
        changes.push('включён');
        diffRows.push({ field: 'isActive', label: 'Доступ', before: 'Отключён', after: 'Активен' });
      }
      if (passwordChanged) {
        changes.push('обновлён пароль');
        diffRows.push({ field: 'password', label: 'Пароль', before: 'Прежний', after: 'Обновлён' });
      }

      this.addLedger({
        action: 'team_update',
        actorId: params.actorMemberId ?? null,
        actorName: params.actorName ?? 'Система',
        actorRole: params.actorRole ?? 'admin',
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Обновлён профиль @${target.login ?? target.id}${changes.length ? `: ${changes.join(', ')}` : ''}`,
        changes: diffRows,
      });

      return this.rowToTeamMember(this.getTeamRow(target.id)!);
    });

    return tx();
  }

  removeTeamMember(
    memberId: string,
    actor?: { memberId?: string; actorName?: string; actorRole?: RoleId; impersonatedBy?: string | null },
  ): void {
    const tx = this.db.transaction(() => {
      const target = this.getTeamRow(memberId);
      if (!target) throw new HttpError(404, 'Сотрудник не найден');
      if (actor?.memberId && target.id === actor.memberId) {
        throw new HttpError(409, 'Нельзя деактивировать собственное членство');
      }
      if (target.role === 'admin' && target.is_active === 1) {
        const otherActiveAdmins = (this.db.prepare(`
          SELECT COUNT(*) AS c FROM memberships
          WHERE tenant_id = ? AND role = 'admin' AND status = 'active' AND membership_id <> ?
        `).get(this.tenantId, memberId) as { c: number }).c;
        if (otherActiveAdmins === 0) {
          throw new HttpError(409, 'В системе должен оставаться хотя бы один активный руководитель');
        }
      }
      this.db.prepare(`
        UPDATE memberships SET status = 'disabled', deactivated_at = COALESCE(deactivated_at, ?)
        WHERE tenant_id = ? AND membership_id = ?
      `).run(new Date().toISOString(), this.tenantId, memberId);
      this.revokeActiveWarehouseGrantsForMembership(memberId, actor ?? {});
      this.revokeAllSessionsForMember(memberId);

      this.addLedger({
        action: 'team_update',
        actorId: actor?.memberId ?? null,
        actorName: actor?.actorName ?? 'Система',
        actorRole: actor?.actorRole ?? 'admin',
        impersonatedBy: actor?.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Деактивировано членство сотрудника ${target.name} (@${target.login ?? target.id}); историческая идентичность сохранена`,
      });
    });
    tx();
  }

  // --- Сессии в SQLite ---

  private hashSessionToken(token: string): string {
    return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  }

  issueSession(params: {
    memberId: string;
    role: RoleId;
    userName: string;
    impersonatedBy?: string | null;
    ttlMs?: number;
  }): string {
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashSessionToken(token);
    const now = new Date();
    const nowIso = now.toISOString();
    const ttl = params.ttlMs && params.ttlMs > 0 ? params.ttlMs : DEFAULT_SESSION_TTL_MS;
    const expiresIso = new Date(now.getTime() + ttl).toISOString();

    const tx = this.db.transaction(() => {
      const identity = this.db.prepare(`
        SELECT m.membership_id, m.user_id
        FROM memberships m
        JOIN users u ON u.user_id = m.user_id
        JOIN tenants t ON t.tenant_id = m.tenant_id
        WHERE m.membership_id = ? AND m.status = 'active'
          AND u.status = 'active' AND t.status = 'active'
      `).get(params.memberId) as { membership_id: string; user_id: string } | undefined;
      if (!identity) throw new HttpError(401, 'Активное членство для входа не найдено');
      const activeMembershipCount = (this.db.prepare(`
        SELECT COUNT(*) AS c FROM memberships m
        JOIN tenants t ON t.tenant_id = m.tenant_id
        WHERE m.user_id = ? AND m.status = 'active' AND t.status = 'active'
      `).get(identity.user_id) as { c: number }).c;
      if (activeMembershipCount !== 1) {
        throw new HttpError(401, 'Для учётной записи требуется однозначное активное членство');
      }

      this.db.prepare('DELETE FROM sessions WHERE revoked_at IS NOT NULL').run();
      this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);
      this.db.prepare(`
        INSERT INTO sessions
          (token_hash, member_id, user_id, active_membership_id, role, user_name,
           created_at, expires_at, revoked_at, impersonated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
      `).run(
        tokenHash,
        identity.membership_id,
        identity.user_id,
        identity.membership_id,
        params.role,
        params.userName,
        nowIso,
        expiresIso,
        params.impersonatedBy ?? null,
      );
    });
    tx.immediate();

    return token;
  }

  verifySessionToken(token: string | undefined): AuthenticatedSession | null {
    if (!token || typeof token !== 'string') return null;
    const trimmed = token.trim();
    if (!trimmed) return null;

    const tokenHash = this.hashSessionToken(trimmed);
    const row = this.db
      .prepare('SELECT * FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as SessionRow | undefined;

    if (!row || row.revoked_at !== null) return null;
    if (row.expires_at <= new Date().toISOString()) return null;

    if (!row.user_id || !row.active_membership_id || row.active_membership_id !== row.member_id) return null;
    const identity = this.db.prepare(`
      SELECT u.user_id, u.login, m.membership_id, m.tenant_id,
        m.display_name, m.role
      FROM sessions s
      JOIN users u ON u.user_id = s.user_id
      JOIN memberships m
        ON m.membership_id = s.active_membership_id AND m.user_id = s.user_id
      JOIN tenants t ON t.tenant_id = m.tenant_id
      WHERE s.token_hash = ? AND u.status = 'active'
        AND m.status = 'active' AND t.status = 'active'
    `).get(tokenHash) as
      | { user_id: string; login: string; membership_id: string; tenant_id: string; display_name: string; role: string }
      | undefined;
    if (!identity) return null;
    const activeMembershipCount = (this.db.prepare(`
      SELECT COUNT(*) AS c FROM memberships m
      JOIN tenants t ON t.tenant_id = m.tenant_id
      WHERE m.user_id = ? AND m.status = 'active' AND t.status = 'active'
    `).get(identity.user_id) as { c: number }).c;
    if (activeMembershipCount !== 1) return null;

    const currentRole = identity.role as RoleId;
    if (!ROLE_DEFINITIONS[currentRole]) return null;
    return {
      userId: identity.user_id,
      membershipId: identity.membership_id,
      tenantId: identity.tenant_id,
      memberId: identity.membership_id,
      login: identity.login,
      role: currentRole,
      userName: identity.display_name,
      impersonatedBy: row.impersonated_by ?? null,
    };
  }

  revokeSessionByToken(token: string | undefined): boolean {
    if (!token || typeof token !== 'string') return false;
    const trimmed = token.trim();
    if (!trimmed) return false;

    const tokenHash = this.hashSessionToken(trimmed);
    const result = this.db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
      .run(new Date().toISOString(), tokenHash);
    return result.changes > 0;
  }

  revokeAllSessionsForMember(memberId: string): number {
    const now = new Date().toISOString();
    const result = this.db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE member_id = ? AND revoked_at IS NULL')
      .run(now, memberId);
    this.db.prepare('UPDATE export_download_grants SET revoked_at = ? WHERE membership_id = ? AND revoked_at IS NULL')
      .run(now, memberId);
    return result.changes;
  }

  // --- Снимки и справочники ---

  private redactManagerProducts(products: Product[]): Product[] {
    return products.map((product) => ({
      ...product,
      minStock: 0,
      pricesUsd: { stop: null, partner: null, wholesale: null, retail: null, site: null },
      warehouses: {} as Product['warehouses'],
    }));
  }

  listManagerWarehouses(membershipId: string): WarehouseInfo[] {
    const reservationRows = this.db.prepare(
      'SELECT warehouse_id FROM reservations WHERE tenant_id = ? AND creator_membership_id = ?',
    ).all(this.tenantId, membershipId) as Array<{ warehouse_id: string }>;
    const transferRows = this.db.prepare(
      'SELECT from_warehouse_id, to_warehouse_id FROM transfers WHERE tenant_id = ? AND creator_membership_id = ?',
    ).all(this.tenantId, membershipId) as Array<{ from_warehouse_id: string; to_warehouse_id: string }>;
    const visibleIds = new Set<string>([
      ...reservationRows.map((row) => row.warehouse_id),
      ...transferRows.flatMap((row) => [row.from_warehouse_id, row.to_warehouse_id]),
    ]);
    return this.getWarehouses().filter((warehouse) => visibleIds.has(warehouse.id));
  }

  getSnapshot(includeTeamMembers = true, viewerMembershipId?: string, viewerRole?: RoleId): WarehouseStateSnapshot {
    const transferRows = includeTeamMembers
      ? this.db.prepare('SELECT * FROM transfers WHERE tenant_id = ? ORDER BY rowid DESC')
        .all(this.tenantId) as TransferRow[]
      : viewerMembershipId
        ? this.db.prepare('SELECT * FROM transfers WHERE tenant_id = ? AND creator_membership_id = ? ORDER BY rowid DESC')
          .all(this.tenantId, viewerMembershipId) as TransferRow[]
        : [];
    const reservationRows = includeTeamMembers
      ? this.db.prepare('SELECT * FROM reservations WHERE tenant_id = ? ORDER BY rowid DESC')
        .all(this.tenantId) as ReservationRow[]
      : viewerMembershipId
        ? this.db.prepare('SELECT * FROM reservations WHERE tenant_id = ? AND creator_membership_id = ? ORDER BY rowid DESC')
          .all(this.tenantId, viewerMembershipId) as ReservationRow[]
        : [];
    const ledgerCount = includeTeamMembers
      ? (this.db.prepare('SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = ?').get(this.tenantId) as { c: number }).c
      : viewerMembershipId
        ? (this.db.prepare('SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = ? AND actor_id = ?')
          .get(this.tenantId, viewerMembershipId) as { c: number }).c
        : 0;
    return {
      products: viewerRole === 'manager' ? this.redactManagerProducts(this.assembleProducts()) : this.assembleProducts(),
      transfers: transferRows.map(rowToTransfer),
      reservations: reservationRows.map(rowToReservation),
      ledgerCount,
      fx: viewerRole === 'manager' ? REDACTED_MANAGER_FX : this.readFx(),
      warehouses: viewerRole === 'manager' ? this.listManagerWarehouses(viewerMembershipId ?? '') : this.getWarehouses(),
      accountOptions: this.getPublicAccountHints(),
      teamMembers: includeTeamMembers ? this.getTeamMembers() : [],
    };
  }

  // W1-P3 (AT-146): strictly bounded bootstrap payload without full product/transfer/reservation/ledger collections.
  getBoundedBootstrapState(viewerRole: RoleId, viewerMembershipId: string) {
    if (viewerRole === 'storekeeper') {
      const grantedWarehouseIds = this.getWarehousekeeperWarehouseIds(viewerMembershipId);
      const warehouses = this.listWarehousekeeperWarehouses(viewerMembershipId);
      if (grantedWarehouseIds.length === 0) {
        return {
          bounded: true as const,
          role: viewerRole,
          warehouses: [],
          fx: null,
          counts: { products: 0, activeReserves: 0, inTransitTransfers: 0, ledger: 0 },
          accountOptions: [],
          teamMembers: [],
        };
      }
      const placeholders = grantedWarehouseIds.map(() => '?').join(',');
      const productsCount = (this.db.prepare(`
        SELECT COUNT(DISTINCT product_id) AS c FROM stock_levels
        WHERE tenant_id = ? AND warehouse_id IN (${placeholders})
          AND (stock > 0 OR transit > 0 OR reserve > 0)
      `).get(this.tenantId, ...grantedWarehouseIds) as { c: number }).c;
      const activeReserves = (this.db.prepare(`
        SELECT COUNT(*) AS c FROM reservations
        WHERE tenant_id = ? AND status = 'active' AND warehouse_id IN (${placeholders})
      `).get(this.tenantId, ...grantedWarehouseIds) as { c: number }).c;
      const inTransitTransfers = (this.db.prepare(`
        SELECT COUNT(*) AS c FROM transfers
        WHERE tenant_id = ? AND status = 'in_transit'
          AND from_warehouse IN (${placeholders}) AND to_warehouse IN (${placeholders})
      `).get(this.tenantId, ...grantedWarehouseIds, ...grantedWarehouseIds) as { c: number }).c;
      return {
        bounded: true as const,
        role: viewerRole,
        warehouses,
        fx: null,
        counts: { products: productsCount, activeReserves, inTransitTransfers, ledger: 0 },
        accountOptions: [],
        teamMembers: [],
      };
    }

    const isAdmin = viewerRole === 'admin';
    const productsCount = (this.db.prepare(
      'SELECT COUNT(*) AS c FROM products WHERE tenant_id = ? AND is_archived = 0',
    ).get(this.tenantId) as { c: number }).c;
    const activeReserves = isAdmin
      ? (this.db.prepare("SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = ? AND status = 'active'").get(this.tenantId) as { c: number }).c
      : (this.db.prepare("SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = ? AND status = 'active' AND creator_membership_id = ?").get(this.tenantId, viewerMembershipId) as { c: number }).c;
    const inTransitTransfers = isAdmin
      ? (this.db.prepare("SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = ? AND status = 'in_transit'").get(this.tenantId) as { c: number }).c
      : (this.db.prepare("SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = ? AND status = 'in_transit' AND creator_membership_id = ?").get(this.tenantId, viewerMembershipId) as { c: number }).c;
    const ledgerCount = isAdmin
      ? (this.db.prepare('SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = ?').get(this.tenantId) as { c: number }).c
      : (this.db.prepare('SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = ? AND actor_id = ?').get(this.tenantId, viewerMembershipId) as { c: number }).c;

    return {
      bounded: true as const,
      role: viewerRole,
      warehouses: isAdmin ? this.getWarehouses() : this.listManagerWarehouses(viewerMembershipId),
      fx: isAdmin ? this.readFx() : REDACTED_MANAGER_FX,
      counts: {
        products: productsCount,
        activeReserves,
        inTransitTransfers,
        ledger: ledgerCount,
      },
      accountOptions: this.getPublicAccountHints(),
      teamMembers: isAdmin ? this.getTeamMembers() : [],
    };
  }

  queryTransfersPaginated(
    params: { page?: number; limit?: number; status?: string; warehouseId?: string },
    viewerRole: RoleId,
    viewerMembershipId: string,
  ): PaginatedResult<TransferOrder | WarehousekeeperTransfer> {
    const limit = Math.min(100, Math.max(1, Math.round(params.limit ?? 50)));
    const requestedPage = Math.max(1, Math.round(params.page ?? 1));
    const where: string[] = ['tenant_id = ?'];
    const sqlParams: unknown[] = [this.tenantId];

    if (viewerRole === 'storekeeper') {
      const granted = this.getWarehousekeeperWarehouseIds(viewerMembershipId);
      if (granted.length === 0) {
        return { items: [], total: 0, page: 1, limit, totalPages: 1 };
      }
      const ph = granted.map(() => '?').join(',');
      where.push(`from_warehouse IN (${ph}) AND to_warehouse IN (${ph})`);
      sqlParams.push(...granted, ...granted);
    } else if (viewerRole === 'manager') {
      where.push('creator_membership_id = ?');
      sqlParams.push(viewerMembershipId);
    }

    if (params.status && params.status !== 'all') {
      where.push('status = ?');
      sqlParams.push(params.status);
    }
    if (params.warehouseId && params.warehouseId !== 'all') {
      where.push('(from_warehouse = ? OR to_warehouse = ?)');
      sqlParams.push(params.warehouseId, params.warehouseId);
    }

    const whereClause = where.join(' AND ');
    const total = (this.db.prepare(`SELECT COUNT(*) AS c FROM transfers WHERE ${whereClause}`).get(...sqlParams) as { c: number }).c;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const rows = this.db
      .prepare(`SELECT * FROM transfers WHERE ${whereClause} ORDER BY rowid DESC LIMIT ? OFFSET ?`)
      .all(...sqlParams, limit, offset) as TransferRow[];

    const items = rows.map((row) => {
      const full = rowToTransfer(row);
      if (viewerRole === 'storekeeper') {
        return {
          id: full.id,
          number: full.number,
          productId: full.productId,
          sku: full.sku,
          productName: full.productName,
          fromWarehouse: full.fromWarehouse,
          toWarehouse: full.toWarehouse,
          quantity: full.quantity,
          status: full.status,
          createdAt: full.createdAt,
          completedAt: full.completedAt,
        } satisfies WarehousekeeperTransfer;
      }
      return full;
    });

    return { items, total, page, limit, totalPages };
  }

  queryReservationsPaginated(
    params: { page?: number; limit?: number; status?: string; warehouseId?: string },
    viewerRole: RoleId,
    viewerMembershipId: string,
  ): PaginatedResult<Reservation | WarehousekeeperReservation> {
    const limit = Math.min(100, Math.max(1, Math.round(params.limit ?? 50)));
    const requestedPage = Math.max(1, Math.round(params.page ?? 1));
    const where: string[] = ['tenant_id = ?'];
    const sqlParams: unknown[] = [this.tenantId];

    if (viewerRole === 'storekeeper') {
      const granted = this.getWarehousekeeperWarehouseIds(viewerMembershipId);
      if (granted.length === 0) {
        return { items: [], total: 0, page: 1, limit, totalPages: 1 };
      }
      const ph = granted.map(() => '?').join(',');
      where.push(`warehouse_id IN (${ph})`);
      sqlParams.push(...granted);
    } else if (viewerRole === 'manager') {
      where.push('creator_membership_id = ?');
      sqlParams.push(viewerMembershipId);
    }

    if (params.status && params.status !== 'all') {
      where.push('status = ?');
      sqlParams.push(params.status);
    }
    if (params.warehouseId && params.warehouseId !== 'all') {
      where.push('warehouse_id = ?');
      sqlParams.push(params.warehouseId);
    }

    const whereClause = where.join(' AND ');
    const total = (this.db.prepare(`SELECT COUNT(*) AS c FROM reservations WHERE ${whereClause}`).get(...sqlParams) as { c: number }).c;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const rows = this.db
      .prepare(`SELECT * FROM reservations WHERE ${whereClause} ORDER BY rowid DESC LIMIT ? OFFSET ?`)
      .all(...sqlParams, limit, offset) as ReservationRow[];

    const items = rows.map((row) => {
      const full = rowToReservation(row);
      if (viewerRole === 'storekeeper') {
        return {
          id: full.id,
          number: full.number,
          productId: full.productId,
          sku: full.sku,
          productName: full.productName,
          warehouseId: full.warehouseId,
          quantity: full.quantity,
          status: full.status,
          createdAt: full.createdAt,
          updatedAt: full.updatedAt,
        } satisfies WarehousekeeperReservation;
      }
      return full;
    });

    return { items, total, page, limit, totalPages };
  }

  private getWarehousekeeperWarehouseIds(membershipId: string): string[] {
    const membership = this.db.prepare(`SELECT membership_id FROM memberships
      WHERE tenant_id = ? AND membership_id = ? AND role = 'storekeeper' AND status = 'active'`)
      .get(this.tenantId, membershipId);
    if (!membership) throw new HttpError(403, 'Нет активного членства кладовщика');
    return (this.db.prepare(`SELECT wg.warehouse_id
      FROM warehouse_grants wg
      JOIN warehouses w ON w.tenant_id = wg.tenant_id AND w.id = wg.warehouse_id
      WHERE wg.tenant_id = ? AND wg.membership_id = ? AND wg.revoked_at IS NULL AND w.is_active = 1
      ORDER BY w.sort_order, w.created_at`)
      .all(this.tenantId, membershipId) as Array<{ warehouse_id: string }>).map((row) => row.warehouse_id);
  }

  listWarehousekeeperWarehouses(membershipId: string): WarehousekeeperWarehouse[] {
    const allowed = new Set(this.getWarehousekeeperWarehouseIds(membershipId));
    return this.getWarehouses().filter((warehouse) => allowed.has(warehouse.id)).map((warehouse) => ({
      id: warehouse.id,
      code: warehouse.code,
      city: warehouse.city,
      shortName: warehouse.shortName,
      isActive: warehouse.isActive,
      sortOrder: warehouse.sortOrder,
    }));
  }

  getWarehousekeeperSnapshot(membershipId: string, requestedWarehouseIds?: string[]): WarehousekeeperStateSnapshot {
    const grantedWarehouseIds = this.getWarehousekeeperWarehouseIds(membershipId);
    const warehouseIds = requestedWarehouseIds === undefined
      ? grantedWarehouseIds
      : [...new Set(requestedWarehouseIds)];
    if (warehouseIds.some((id) => !grantedWarehouseIds.includes(id))) {
      throw new HttpError(403, 'Запрошен склад вне разрешённой области доступа');
    }
    const allowed = new Set(warehouseIds);
    const productIds = warehouseIds.length
      ? new Set((this.db.prepare(`SELECT DISTINCT product_id FROM stock_levels
          WHERE tenant_id = ? AND warehouse_id IN (${warehouseIds.map(() => '?').join(',')})
            AND (stock > 0 OR transit > 0 OR reserve > 0)`)
          .all(this.tenantId, ...warehouseIds) as Array<{ product_id: string }>).map((row) => row.product_id))
      : new Set<string>();

    const products: WarehousekeeperProduct[] = this.assembleProducts()
      .filter((product) => productIds.has(product.id))
      .map((product) => {
        const buckets: WarehousekeeperProduct['warehouses'] = {};
        for (const warehouseId of warehouseIds) {
          buckets[warehouseId] = product.warehouses[warehouseId] ?? { stock: 0, transit: 0, reserve: 0 };
        }
        return {
          id: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          subgroup: product.subgroup,
          subcategory: product.subcategory,
          minStock: product.minStock,
          warehouses: buckets,
          updatedAt: product.updatedAt,
          isArchived: product.isArchived,
          saleState: product.saleState,
        };
      });

    const transfers: WarehousekeeperTransfer[] = (this.db
      .prepare('SELECT * FROM transfers WHERE tenant_id = ? ORDER BY rowid DESC')
      .all(this.tenantId) as TransferRow[])
      .map(rowToTransfer)
      .filter((transfer) => allowed.has(transfer.fromWarehouse) && allowed.has(transfer.toWarehouse))
      .map((transfer) => ({
        id: transfer.id,
        number: transfer.number,
        productId: transfer.productId,
        sku: transfer.sku,
        productName: transfer.productName,
        fromWarehouse: transfer.fromWarehouse,
        toWarehouse: transfer.toWarehouse,
        quantity: transfer.quantity,
        status: transfer.status,
        createdAt: transfer.createdAt,
        completedAt: transfer.completedAt,
      }));

    const reservations: WarehousekeeperReservation[] = (this.db
      .prepare('SELECT * FROM reservations WHERE tenant_id = ? ORDER BY rowid DESC')
      .all(this.tenantId) as ReservationRow[])
      .map(rowToReservation)
      .filter((reservation) => allowed.has(reservation.warehouseId))
      .map((reservation) => ({
        id: reservation.id,
        number: reservation.number,
        productId: reservation.productId,
        sku: reservation.sku,
        productName: reservation.productName,
        warehouseId: reservation.warehouseId,
        quantity: reservation.quantity,
        status: reservation.status,
        createdAt: reservation.createdAt,
        updatedAt: reservation.updatedAt,
      }));

    return {
      role: 'storekeeper',
      products,
      transfers,
      reservations,
      warehouses: this.listWarehousekeeperWarehouses(membershipId).filter((warehouse) => allowed.has(warehouse.id)),
    };
  }

  queryWarehousekeeperProductsPaginated(params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    deficitOnly?: boolean;
  }, membershipId: string): PaginatedResult<WarehousekeeperProduct> {
    const scoped = this.getWarehousekeeperSnapshot(membershipId).products;
    const search = (params.search ?? '').trim().toLowerCase();
    const filtered = scoped.filter((product) => {
      if (params.category && params.category !== 'all' && product.category !== params.category) return false;
      if (search && ![product.sku, product.name, product.category, product.subcategory]
        .some((value) => value.toLowerCase().includes(search))) return false;
      if (params.deficitOnly) {
        const available = Object.values(product.warehouses)
          .reduce((sum, bucket) => sum + Math.max(0, (bucket?.stock ?? 0) - (bucket?.reserve ?? 0)), 0);
        if (product.minStock <= 0 || available > product.minStock) return false;
      }
      return true;
    });
    const limit = Math.min(200, Math.max(1, Math.round(params.limit ?? 50)));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(1, Math.round(params.page ?? 1)), totalPages);
    const offset = (page - 1) * limit;
    return { items: filtered.slice(offset, offset + limit), total, page, limit, totalPages };
  }



  assertCatalogExportRequester(membershipId: string, role: string): void {
    const member = this.db.prepare(`
      SELECT role, status FROM memberships WHERE tenant_id = ? AND membership_id = ?
    `).get(this.tenantId, membershipId) as { role: string; status: string } | undefined;
    if (!member || member.status !== 'active' || member.role !== role) {
      throw new HttpError(403, 'Права инициатора экспорта изменились');
    }
  }

  updateCatalogExportProgress(tenantId: string, jobId: string, processed: number, total: number): void {
    this.db.prepare(`
      UPDATE export_jobs SET progress_processed = ?, progress_total = ?, updated_at = ?
      WHERE tenant_id = ? AND job_id = ? AND state = 'running'
    `).run(processed, total, new Date().toISOString(), tenantId, jobId);
  }

  countCatalogExportProducts(filters: { search?: string; category?: string }): number {
    const where = ['p.tenant_id = ?', 'p.is_archived = 0'];
    const values: Array<string> = [this.tenantId];
    if (filters.category && filters.category !== 'all') {
      where.push('p.category = ?'); values.push(filters.category);
    }
    const search = (filters.search ?? '').trim().toLowerCase();
    if (search) {
      where.push("(LOWER(p.sku) LIKE ? OR LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(p.subgroup) LIKE ? OR LOWER(p.subcategory) LIKE ?)");
      const pattern = '%' + search + '%'; values.push(pattern, pattern, pattern, pattern, pattern);
    }
    return (this.db.prepare('SELECT COUNT(*) AS c FROM products p WHERE ' + where.join(' AND '))
      .get(...values) as { c: number }).c;
  }

  countWarehousekeeperExportProducts(params: {
    membershipId: string; warehouseIds: string[]; filters: { search?: string; category?: string };
  }): number {
    const activeIds = this.listWarehousekeeperWarehouses(params.membershipId).map((w) => w.id);
    if (!params.warehouseIds.length || params.warehouseIds.some((id) => !activeIds.includes(id))) {
      throw new HttpError(403, 'Запрошен склад вне разрешённой области экспорта');
    }
    const where = ['p.tenant_id = ?', 'p.is_archived = 0',
      '(sl.stock <> 0 OR sl.transit <> 0 OR sl.reserve <> 0)'];
    const values: Array<string> = [this.tenantId];
    if (params.filters.category && params.filters.category !== 'all') {
      where.push('p.category = ?'); values.push(params.filters.category);
    }
    const search = (params.filters.search ?? '').trim().toLowerCase();
    if (search) {
      where.push("(LOWER(p.sku) LIKE ? OR LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(p.subcategory) LIKE ?)");
      const pattern = '%' + search + '%'; values.push(pattern, pattern, pattern, pattern);
    }
    const placeholders = params.warehouseIds.map(() => '?').join(', ');
    values.push(...params.warehouseIds);
    return (this.db.prepare(`
      SELECT COUNT(DISTINCT p.id) AS c FROM products p
      JOIN stock_levels sl ON sl.tenant_id = p.tenant_id AND sl.product_id = p.id
      WHERE ${where.join(' AND ')} AND sl.warehouse_id IN (${placeholders})
    `).get(...values) as { c: number }).c;
  }

  queryWarehousekeeperExportPage(params: {
    membershipId: string; warehouseIds: string[]; filters: { search?: string; category?: string };
    page?: number; limit?: number;
  }): { items: WarehousekeeperProduct[]; total: number; page: number; limit: number; totalPages: number } {
    const activeIds = this.listWarehousekeeperWarehouses(params.membershipId).map((w) => w.id);
    if (!params.warehouseIds.length || params.warehouseIds.some((id) => !activeIds.includes(id))) {
      throw new HttpError(403, 'Запрошен склад вне разрешённой области экспорта');
    }
    const page = Math.max(1, Math.round(params.page ?? 1));
    const limit = Math.min(200, Math.max(1, Math.round(params.limit ?? 200)));
    const where = ['p.tenant_id = ?', 'p.is_archived = 0',
      'EXISTS (SELECT 1 FROM stock_levels sx WHERE sx.tenant_id = p.tenant_id AND sx.product_id = p.id AND sx.warehouse_id IN (' +
      params.warehouseIds.map(() => '?').join(',') + ') AND (sx.stock <> 0 OR sx.transit <> 0 OR sx.reserve <> 0))'];
    const values: unknown[] = [this.tenantId, ...params.warehouseIds];
    if (params.filters.category && params.filters.category !== 'all') {
      where.push('p.category = ?'); values.push(params.filters.category);
    }
    const search = (params.filters.search ?? '').trim().toLowerCase();
    if (search) {
      where.push('(LOWER(p.sku) LIKE ? OR LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(p.subcategory) LIKE ?)');
      const pattern = '%' + search + '%'; values.push(pattern, pattern, pattern, pattern);
    }
    const whereSql = where.join(' AND ');
    const total = (this.db.prepare('SELECT COUNT(*) AS c FROM products p WHERE ' + whereSql)
      .get(...values) as { c: number }).c;
    const sql = 'WITH selected_products AS (' +
      ' SELECT p.id, p.sku, p.name, p.category, p.subgroup, p.subcategory, p.min_stock, p.updated_at' +
      ' FROM products p WHERE ' + whereSql +
      ' ORDER BY p.sku ASC, p.id ASC LIMIT ? OFFSET ?' +
      ') SELECT sp.*, sl.warehouse_id, sl.stock, sl.transit, sl.reserve' +
      ' FROM selected_products sp' +
      ' LEFT JOIN stock_levels sl ON sl.tenant_id = ? AND sl.product_id = sp.id' +
      ' AND sl.warehouse_id IN (' + params.warehouseIds.map(() => '?').join(',') + ')' +
      ' ORDER BY sp.sku ASC, sp.id ASC, sl.warehouse_id ASC';
    const productRows = this.db.prepare(sql).all(
      ...values, limit, (page - 1) * limit, this.tenantId, ...params.warehouseIds,
    ) as Array<{
      id: string; sku: string; name: string; category: string; subgroup: string;
      subcategory: string; min_stock: number; updated_at: string;
      warehouse_id: string | null; stock: number | null; transit: number | null; reserve: number | null;
    }>;
    const grouped = new Map<string, WarehousekeeperProduct>();
    for (const row of productRows) {
      let product = grouped.get(row.id);
      if (!product) {
        const buckets: WarehousekeeperProduct['warehouses'] = {};
        for (const warehouseId of params.warehouseIds) buckets[warehouseId] = { stock: 0, transit: 0, reserve: 0 };
        product = {
          id: row.id, sku: row.sku, name: row.name, category: row.category,
          subgroup: row.subgroup, subcategory: row.subcategory, minStock: row.min_stock,
          warehouses: buckets, updatedAt: row.updated_at,
        };
        grouped.set(row.id, product);
      }
      if (row.warehouse_id) {
        product.warehouses[row.warehouse_id] = {
          stock: row.stock ?? 0, transit: row.transit ?? 0, reserve: row.reserve ?? 0,
        };
      }
    }
    return { items: [...grouped.values()], total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  createCatalogExportJob(params: {
    jobId: string; requesterMembershipId: string; requesterRole: RoleId;
    operationId: string; payloadHash: string; filters: { search?: string; category?: string };
    requestedWarehouseIds?: string[];
  }): Record<string, unknown> {
    const member = this.db.prepare(`
      SELECT role, status FROM memberships WHERE tenant_id = ? AND membership_id = ?
    `).get(this.tenantId, params.requesterMembershipId) as { role: string; status: string } | undefined;
    if (!member || member.status !== 'active' || member.role !== params.requesterRole) {
      throw new HttpError(403, 'Активное членство для экспорта не подтверждено');
    }
    if (params.requesterRole !== 'admin' && params.requesterRole !== 'storekeeper') {
      throw new HttpError(403, 'Экспорт для этой роли запрещён');
    }
    const available = params.requesterRole === 'admin'
      ? this.listWarehouses().filter((w) => w.isActive)
      : this.listWarehousekeeperWarehouses(params.requesterMembershipId);
    const requested = params.requestedWarehouseIds;
    const warehouseIds = requested === undefined
      ? available.map((w) => w.id)
      : [...new Set(requested)];
    const allowed = new Set(available.map((w) => w.id));
    if (warehouseIds.length === 0 || warehouseIds.some((id) => !allowed.has(id))) {
      throw new HttpError(403, 'Запрошен склад вне разрешённой области экспорта');
    }
    const filters = {
      search: String(params.filters.search ?? '').trim().slice(0, 200),
      category: String(params.filters.category ?? '').trim().slice(0, 120),
    };
    const exportKind = params.requesterRole === 'admin' ? 'catalog_full' : 'warehouse_operational';
    const filtersJson = JSON.stringify(filters);
    const warehousesJson = JSON.stringify(warehouseIds);
    const existing = this.db.prepare(`
      SELECT * FROM export_jobs WHERE tenant_id = ? AND requester_membership_id = ? AND operation_id = ?
    `).get(this.tenantId, params.requesterMembershipId, params.operationId) as Record<string, unknown> | undefined;
    if (existing) {
      if (existing.payload_hash !== params.payloadHash) {
        throw new HttpError(409, 'Ключ операции уже использован с другим содержимым');
      }
      return existing;
    }
    const activeCount = (this.db.prepare(`
      SELECT COUNT(*) AS c FROM export_jobs WHERE tenant_id = ? AND state IN ('queued', 'running')
    `).get(this.tenantId) as { c: number }).c;
    if (activeCount >= 2) throw new HttpError(429, 'Достигнут лимит активных экспортов для организации');
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO export_jobs (
        job_id, tenant_id, requester_membership_id, requester_role, export_kind,
        filters_json, warehouse_ids_json, schema_version, operation_id, payload_hash,
        state, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'catalog-export-v1', ?, ?, 'queued', ?, ?)
    `).run(params.jobId, this.tenantId, params.requesterMembershipId, params.requesterRole,
      exportKind, filtersJson, warehousesJson, params.operationId, params.payloadHash, now, now);
    this.writeExportAudit({
      jobId: params.jobId, actorMembershipId: params.requesterMembershipId,
      actorRole: params.requesterRole, eventType: 'requested', exportKind,
      warehouseIds, filtersJson, outcome: 'queued',
    });
    return this.getCatalogExportJob(params.jobId, params.requesterMembershipId, params.requesterRole)!;
  }

  recordDeniedCatalogExport(params: {
    actorMembershipId: string; actorRole: RoleId; requestedWarehouseIds?: string[];
    filters?: { search?: string; category?: string }; reason: string;
  }): void {
    this.writeExportAudit({
      actorMembershipId: params.actorMembershipId,
      actorRole: params.actorRole,
      eventType: 'denied',
      exportKind: params.actorRole === 'storekeeper' ? 'warehouse_operational' : 'catalog_full',
      warehouseIds: params.requestedWarehouseIds ?? [],
      filtersJson: JSON.stringify({
        search: String(params.filters?.search ?? '').slice(0, 200),
        category: String(params.filters?.category ?? '').slice(0, 120),
      }),
      outcome: params.reason.slice(0, 120),
    });
  }

  private writeExportAudit(params: {
    jobId?: string | null; actorMembershipId?: string | null; actorRole: string;
    eventType: string; exportKind: string; warehouseIds: string[];
    filtersJson: string; outcome: string; rowCount?: number | null; byteSize?: number | null;
  }): void {
    this.db.prepare(`
      INSERT INTO export_audit (
        tenant_id, job_id, actor_membership_id, actor_role, event_type, export_kind,
        warehouse_scope_json, filters_json, schema_version, row_count, byte_size, outcome, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'catalog-export-v1', ?, ?, ?, ?)
    `).run(this.tenantId, params.jobId ?? null, params.actorMembershipId ?? null, params.actorRole,
      params.eventType, params.exportKind, JSON.stringify(params.warehouseIds), params.filtersJson,
      params.rowCount ?? null, params.byteSize ?? null, params.outcome, new Date().toISOString());
  }

  getCatalogExportJob(jobId: string, requesterMembershipId: string, requesterRole: RoleId): Record<string, unknown> | null {
    const row = this.db.prepare('SELECT * FROM export_jobs WHERE tenant_id = ? AND job_id = ?')
      .get(this.tenantId, jobId) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (row.requester_membership_id !== requesterMembershipId && requesterRole !== 'admin') {
      throw new HttpError(404, 'Задание экспорта не найдено');
    }
    return row;
  }

  listCatalogExportStorageKeys(): string[] {
    return (this.db.prepare('SELECT storage_key FROM export_jobs WHERE storage_key IS NOT NULL')
      .all() as Array<{ storage_key: string }>).map((row) => row.storage_key);
  }

  listCatalogExportTenantIds(): string[] {
    return (this.db.prepare("SELECT DISTINCT tenant_id FROM export_jobs WHERE state IN ('succeeded', 'expired', 'failed', 'cancelled')")
      .all() as Array<{ tenant_id: string }>).map((row) => row.tenant_id);
  }

  claimNextCatalogExportJob(): Record<string, unknown> | null {
    const now = new Date();
    const nowIso = now.toISOString();
    const lease = new Date(now.getTime() + 150_000).toISOString();
    const tx = this.db.transaction(() => {
      const row = this.db.prepare(`
        SELECT * FROM export_jobs WHERE state = 'queued' AND attempt_count < 3
        ORDER BY created_at ASC LIMIT 1
      `).get() as Record<string, unknown> | undefined;
      if (!row) return null;
      const updated = this.db.prepare(`
        UPDATE export_jobs SET state = 'running', attempt_count = attempt_count + 1,
          started_at = COALESCE(started_at, ?), updated_at = ?, lease_until = ?
        WHERE tenant_id = ? AND job_id = ? AND state = 'queued'
      `).run(nowIso, nowIso, lease, row.tenant_id, row.job_id);
      if (updated.changes !== 1) return null;
      this.db.prepare(`
        INSERT INTO export_audit (tenant_id, job_id, actor_membership_id, actor_role, event_type,
          export_kind, warehouse_scope_json, filters_json, schema_version, outcome, created_at)
        VALUES (?, ?, ?, ?, 'started', ?, ?, ?, 'catalog-export-v1', 'running', ?)
      `).run(row.tenant_id, row.job_id, row.requester_membership_id, row.requester_role,
        row.export_kind, row.warehouse_ids_json, row.filters_json, nowIso);
      return this.db.prepare('SELECT * FROM export_jobs WHERE tenant_id = ? AND job_id = ?')
        .get(row.tenant_id, row.job_id) as Record<string, unknown>;
    });
    return tx.immediate();
  }

  getCatalogExportJobForWorker(tenantId: string, jobId: string): Record<string, unknown> | null {
    return this.db.prepare('SELECT * FROM export_jobs WHERE tenant_id = ? AND job_id = ?')
      .get(tenantId, jobId) as Record<string, unknown> | null;
  }

  completeCatalogExportJob(params: {
    tenantId: string; jobId: string; storageKey: string; rowCount: number;
    byteSize: number; sha256: string;
  }): boolean {
    const now = new Date();
    const nowIso = now.toISOString();
    const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const tx = this.db.transaction(() => {
      const job = this.getCatalogExportJobForWorker(params.tenantId, params.jobId);
      if (!job || job.state !== 'running') return false;
      this.db.prepare(`
        UPDATE export_jobs SET state = 'succeeded', updated_at = ?, finished_at = ?,
          expires_at = ?, lease_until = NULL, progress_processed = ?, progress_total = ?,
          row_count = ?, byte_size = ?, sha256 = ?, storage_key = ?, error_code = NULL
        WHERE tenant_id = ? AND job_id = ? AND state = 'running'
      `).run(nowIso, nowIso, expires, params.rowCount, params.rowCount, params.rowCount,
        params.byteSize, params.sha256, params.storageKey, params.tenantId, params.jobId);
      this.db.prepare(`
        INSERT INTO export_audit (tenant_id, job_id, actor_membership_id, actor_role, event_type,
          export_kind, warehouse_scope_json, filters_json, schema_version, row_count, byte_size, outcome, created_at)
        VALUES (?, ?, ?, ?, 'succeeded', ?, ?, ?, 'catalog-export-v1', ?, ?, 'complete', ?)
      `).run(params.tenantId, params.jobId, job.requester_membership_id, job.requester_role,
        job.export_kind, job.warehouse_ids_json, job.filters_json, params.rowCount, params.byteSize, nowIso);
      return true;
    });
    return tx.immediate();
  }

  failCatalogExportJob(tenantId: string, jobId: string, errorCode: string): void {
    const tx = this.db.transaction(() => {
      const job = this.getCatalogExportJobForWorker(tenantId, jobId);
      if (!job || job.state !== 'running') return;
      const terminal = Number(job.attempt_count) >= 3 || errorCode === 'RESOURCE_LIMIT' || errorCode === 'EXPORT_ROLE_DENIED' || errorCode === 'EXPORT_SCOPE_REVOKED';
      const nextState = terminal ? 'failed' : 'queued';
      const now = new Date().toISOString();
      this.db.prepare(`
        UPDATE export_jobs SET state = ?, updated_at = ?, finished_at = ?, lease_until = NULL, error_code = ?
        WHERE tenant_id = ? AND job_id = ? AND state = 'running'
      `).run(nextState, now, terminal ? now : null, errorCode, tenantId, jobId);
      this.db.prepare(`
        INSERT INTO export_audit (tenant_id, job_id, actor_membership_id, actor_role, event_type,
          export_kind, warehouse_scope_json, filters_json, schema_version, outcome, created_at)
        VALUES (?, ?, ?, ?, 'failed', ?, ?, ?, 'catalog-export-v1', ?, ?)
      `).run(tenantId, jobId, job.requester_membership_id, job.requester_role,
        job.export_kind, job.warehouse_ids_json, job.filters_json, terminal ? errorCode : 'retry:' + errorCode, now);
    });
    tx.immediate();
  }

  recoverInterruptedCatalogExportJobs(): void {
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE export_jobs SET state = CASE WHEN attempt_count >= 3 THEN 'failed' ELSE 'queued' END,
        updated_at = ?, finished_at = CASE WHEN attempt_count >= 3 THEN ? ELSE NULL END,
        lease_until = NULL, error_code = 'WORKER_RESTARTED'
      WHERE state = 'running'
    `).run(now, now);
  }

  cancelCatalogExportJob(jobId: string, membershipId: string, role: RoleId): boolean {
    const job = this.getCatalogExportJob(jobId, membershipId, role);
    if (!job || !['queued', 'running'].includes(String(job.state))) return false;
    const now = new Date().toISOString();
    const changed = this.db.prepare(`
      UPDATE export_jobs SET state = 'cancelled', updated_at = ?, finished_at = ?, lease_until = NULL
      WHERE tenant_id = ? AND job_id = ? AND state IN ('queued', 'running')
    `).run(now, now, this.tenantId, jobId).changes;
    if (changed) {
      this.writeExportAudit({ jobId, actorMembershipId: membershipId, actorRole: role,
        eventType: 'cancelled', exportKind: String(job.export_kind),
        warehouseIds: JSON.parse(String(job.warehouse_ids_json)), filtersJson: String(job.filters_json), outcome: 'cancelled' });
    }
    return changed > 0;
  }

  issueCatalogExportGrant(params: { jobId: string; membershipId: string; role: RoleId; grantHash: string }): Record<string, unknown> {
    const job = this.getCatalogExportJob(params.jobId, params.membershipId, params.role);
    if (!job || job.state !== 'succeeded' || !job.sha256 || !job.expires_at || Date.parse(String(job.expires_at)) <= Date.now()) {
      throw new HttpError(409, 'Файл экспорта больше недоступен');
    }
    const now = new Date();
    const expires = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
    this.db.prepare(`
      INSERT INTO export_download_grants (grant_hash, tenant_id, job_id, membership_id, artifact_sha256, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(params.grantHash, this.tenantId, params.jobId, params.membershipId, job.sha256, now.toISOString(), expires);
    this.writeExportAudit({ jobId: params.jobId, actorMembershipId: params.membershipId, actorRole: params.role,
      eventType: 'grant_issued', exportKind: String(job.export_kind),
      warehouseIds: JSON.parse(String(job.warehouse_ids_json)), filtersJson: String(job.filters_json), outcome: 'grant_issued' });
    return { expiresAt: expires };
  }

  consumeCatalogExportGrant(params: { jobId: string; membershipId: string; actorRole: RoleId; grantHash: string }): Record<string, unknown> | null {
    const now = new Date().toISOString();
    const tx = this.db.transaction(() => {
      const grant = this.db.prepare(`
        SELECT g.*, j.storage_key, j.sha256, j.byte_size, j.row_count, j.state, j.expires_at, j.export_kind,
          j.warehouse_ids_json, j.filters_json, j.requester_role
        FROM export_download_grants g JOIN export_jobs j
          ON j.tenant_id = g.tenant_id AND j.job_id = g.job_id
        WHERE g.grant_hash = ? AND g.tenant_id = ? AND g.job_id = ? AND g.membership_id = ?
          AND g.consumed_at IS NULL AND g.revoked_at IS NULL AND g.expires_at > ?
          AND j.state = 'succeeded' AND j.expires_at > ? AND g.artifact_sha256 = j.sha256
      `).get(params.grantHash, this.tenantId, params.jobId, params.membershipId, now, now) as Record<string, unknown> | undefined;
      if (!grant) return null;
      const updated = this.db.prepare(`
        UPDATE export_download_grants SET consumed_at = ?
        WHERE grant_hash = ? AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at > ?
      `).run(now, params.grantHash, now);
      if (updated.changes !== 1) return null;
      this.db.prepare(`
        INSERT INTO export_audit (tenant_id, job_id, actor_membership_id, actor_role, event_type,
          export_kind, warehouse_scope_json, filters_json, schema_version, row_count, byte_size, outcome, created_at)
        SELECT tenant_id, job_id, ?, ?, 'downloaded', export_kind, warehouse_ids_json, filters_json,
          schema_version, row_count, byte_size, 'downloaded', ?
        FROM export_jobs WHERE tenant_id = ? AND job_id = ?
      `).run(params.membershipId, params.actorRole, now, this.tenantId, params.jobId);
      return grant;
    });
    return tx.immediate();
  }

  listCatalogExportAudit(limit = 100): Array<Record<string, unknown>> {
    return this.db.prepare(`
      SELECT audit_id, job_id, actor_membership_id, actor_role, event_type, export_kind,
        warehouse_scope_json, filters_json, schema_version, row_count, byte_size, outcome, created_at
      FROM export_audit WHERE tenant_id = ? ORDER BY audit_id DESC LIMIT ?
    `).all(this.tenantId, Math.min(500, Math.max(1, limit))) as Array<Record<string, unknown>>;
  }

  expireCatalogExportJobs(): string[] {
    const now = new Date().toISOString();
    const expired = this.db.prepare(`
      SELECT job_id, storage_key, requester_membership_id, requester_role, export_kind,
        warehouse_ids_json, filters_json FROM export_jobs
      WHERE state = 'succeeded' AND expires_at <= ? AND storage_key IS NOT NULL
    `).all(now) as Array<Record<string, unknown>>;
    const tx = this.db.transaction(() => {
      for (const job of expired) {
        this.db.prepare(`
          UPDATE export_jobs SET state = 'expired', storage_key = NULL, updated_at = ?
          WHERE tenant_id = ? AND job_id = ? AND state = 'succeeded'
        `).run(now, this.tenantId, job.job_id);
        this.db.prepare(`
          UPDATE export_download_grants SET revoked_at = ?
          WHERE tenant_id = ? AND job_id = ? AND revoked_at IS NULL
        `).run(now, this.tenantId, job.job_id);
        this.writeExportAudit({ jobId: String(job.job_id), actorMembershipId: null,
          actorRole: String(job.requester_role), eventType: 'expired', exportKind: String(job.export_kind),
          warehouseIds: JSON.parse(String(job.warehouse_ids_json)), filtersJson: String(job.filters_json), outcome: 'expired' });
      }
      this.db.prepare(`
        DELETE FROM export_jobs WHERE state IN ('expired', 'failed', 'cancelled') AND updated_at <= ?
      `).run(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
    });
    tx.immediate();
    return expired.map((job) => String(job.storage_key));
  }

  getProducts(): Product[] {
    return this.assembleProducts();
  }

  queryProductsPaginated(params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    deficitOnly?: boolean;
    status?: ProductLifecycleFilter;
    saleState?: ProductSaleState | 'all';
  }, projection: 'full' | 'manager' = 'full'): PaginatedResult<Product> {
    const limit = Math.min(200, Math.max(1, Math.round(params.limit ?? 50)));
    const requestedPage = Math.max(1, Math.round(params.page ?? 1));
    const statusFilter: ProductLifecycleFilter =
      params.status === 'archived' || params.status === 'all' ? params.status : 'active';
    const where: string[] = ['p.tenant_id = ?'];
    if (statusFilter === 'active') {
      where.push('p.is_archived = 0');
    } else if (statusFilter === 'archived') {
      where.push('p.is_archived = 1');
    }
    const sqlParams: unknown[] = [this.tenantId];

    if (params.saleState === 'sellable' || params.saleState === 'not_for_sale') {
      where.push('p.sale_state = ?');
      sqlParams.push(params.saleState);
    }

    if (params.category && params.category !== 'all') {
      where.push('p.category = ?');
      sqlParams.push(params.category);
    }

    const q = (params.search ?? '').trim().toLowerCase();
    if (q) {
      const pattern = `%${q}%`;
      where.push(
        '(LOWER(p.sku) LIKE ? OR LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(p.subcategory) LIKE ?)',
      );
      sqlParams.push(pattern, pattern, pattern, pattern);
    }

    if (params.deficitOnly) {
      where.push(`
        p.min_stock > 0 AND (
          SELECT COALESCE(SUM(MAX(0, sl.stock - sl.reserve)), 0)
          FROM stock_levels sl
          JOIN warehouses w ON w.id = sl.warehouse_id AND w.tenant_id = p.tenant_id AND w.is_active = 1
          WHERE sl.tenant_id = p.tenant_id AND sl.product_id = p.id
        ) <= p.min_stock
      `);
    }

    const whereSql = where.join(' AND ');
    const total = (
      this.db
        .prepare(`SELECT COUNT(*) AS c FROM products p WHERE ${whereSql}`)
        .get(...sqlParams) as { c: number }
    ).c;

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const productRows = this.db
      .prepare(`SELECT p.* FROM products p WHERE ${whereSql} ORDER BY p.rowid LIMIT ? OFFSET ?`)
      .all(...sqlParams, limit, offset) as ProductRow[];

    const warehouses = this.getWarehouses();
    if (productRows.length === 0) {
      return { items: [], total, page, limit, totalPages };
    }

    const placeholders = productRows.map(() => '?').join(',');
    const stockRows = this.db
      .prepare(`SELECT * FROM stock_levels WHERE tenant_id = ? AND product_id IN (${placeholders})`)
      .all(this.tenantId, ...productRows.map((p) => p.id)) as StockRow[];

    const items = this.assembleProductRows(productRows, warehouses, stockRows);

    return { items: projection === 'manager' ? this.redactManagerProducts(items) : items, total, page, limit, totalPages };
  }

  private buildLedgerWhere(params: {
    action?: string;
    group?: LedgerActionGroup;
    warehouseId?: string;
    actor?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    visibility?: { actorMembershipId?: string; redactSensitive?: boolean };
  }): { whereSql: string; sqlParams: unknown[] } {
    const where: string[] = ['tenant_id = ?'];
    const sqlParams: unknown[] = [this.tenantId];

    if (params.visibility?.actorMembershipId) {
      where.push('actor_id = ?');
      sqlParams.push(params.visibility.actorMembershipId);
    }

    if (params.group && params.group !== 'all') {
      const groupActions = LEDGER_ACTION_GROUPS[params.group];
      if (groupActions && groupActions.length > 0) {
        const placeholders = groupActions.map(() => '?').join(', ');
        where.push(`action IN (${placeholders})`);
        sqlParams.push(...groupActions);
      }
    }

    if (params.action && params.action !== 'all') {
      where.push('action = ?');
      sqlParams.push(params.action);
    }

    if (params.warehouseId && params.warehouseId !== 'all') {
      where.push('(warehouse_id = ? OR target_warehouse_id = ?)');
      sqlParams.push(params.warehouseId, params.warehouseId);
    }

    if (params.actor && params.actor !== 'all') {
      const actorVal = params.actor.trim();
      if (actorVal) {
        const memberRow = this.getTeamRow(actorVal);
        if (memberRow) {
          where.push('(actor_id = ? OR (actor_id IS NULL AND LOWER(actor_name) = LOWER(?)))');
          sqlParams.push(memberRow.id, memberRow.name);
        } else {
          where.push('(actor_id = ? OR LOWER(actor_name) = LOWER(?))');
          sqlParams.push(actorVal, actorVal);
        }
      }
    }

    if (params.dateFrom && params.dateFrom.trim()) {
      const raw = params.dateFrom.trim();
      const isoStart = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00.000Z` : raw;
      where.push('ts >= ?');
      sqlParams.push(isoStart);
    }

    if (params.dateTo && params.dateTo.trim()) {
      const raw = params.dateTo.trim();
      const isoEnd = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59.999Z` : raw;
      where.push('ts <= ?');
      sqlParams.push(isoEnd);
    }

    const q = (params.search ?? '').trim().toLowerCase();
    if (q) {
      const pattern = `%${q}%`;
      if (params.visibility?.redactSensitive) {
        where.push("LOWER(COALESCE(sku, '')) LIKE ?");
        sqlParams.push(pattern);
      } else {
        where.push(
          "(LOWER(COALESCE(sku, '')) LIKE ? OR LOWER(details) LIKE ? OR LOWER(actor_name) LIKE ? OR LOWER(COALESCE(impersonated_by, '')) LIKE ?)",
        );
        sqlParams.push(pattern, pattern, pattern, pattern);
      }
    }

    return {
      whereSql: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '',
      sqlParams,
    };
  }

  queryLedgerPaginated(params: {
    page?: number;
    limit?: number;
    action?: string;
    group?: LedgerActionGroup;
    warehouseId?: string;
    actor?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    includeImpersonatedBy?: boolean;
    visibility?: { actorMembershipId?: string; redactSensitive?: boolean };
  }): PaginatedResult<LedgerEntry> {
    const limit = Math.min(200, Math.max(1, Math.round(params.limit ?? 50)));
    const requestedPage = Math.max(1, Math.round(params.page ?? 1));
    const { whereSql, sqlParams } = this.buildLedgerWhere(params);

    const total = (
      this.db.prepare(`SELECT COUNT(*) AS c FROM ledger ${whereSql}`).get(...sqlParams) as {
        c: number;
      }
    ).c;

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const rows = this.db
      .prepare(`SELECT * FROM ledger ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...sqlParams, limit, offset) as LedgerRow[];

    const items: LedgerEntry[] = rows.map((r) => {
      const entry = rowToLedgerEntry(r);
      if (params.includeImpersonatedBy === false || params.visibility?.redactSensitive) {
        delete entry.impersonatedBy;
      }
      if (params.visibility?.redactSensitive) {
        entry.details = 'Ваше действие в доступном контуре';
        delete entry.changes;
      }
      return entry;
    });

    return { items, total, page, limit, totalPages };
  }

  queryWarehousekeeperLedgerPaginated(params: {
    page?: number;
    limit?: number;
    action?: string;
    warehouseId?: string;
    search?: string;
  }, membershipId: string): PaginatedResult<LedgerEntry> {
    const grantedWarehouseIds = this.getWarehousekeeperWarehouseIds(membershipId);
    const requestedWarehouseId = params.warehouseId && params.warehouseId !== 'all'
      ? params.warehouseId
      : undefined;
    if (requestedWarehouseId && !grantedWarehouseIds.includes(requestedWarehouseId)) {
      throw new HttpError(403, 'Запрошен склад вне разрешённой области доступа');
    }
    const warehouseIds = requestedWarehouseId ? [requestedWarehouseId] : grantedWarehouseIds;
    const allowedActions: LedgerActionType[] = [
      'stock_in',
      'stock_out',
      'reserve_fulfill',
      'transfer_send',
      'transfer_receive',
    ];
    const emptyPage = (): PaginatedResult<LedgerEntry> => ({
      items: [],
      total: 0,
      page: 1,
      limit: Math.min(200, Math.max(1, Math.round(params.limit ?? 50))),
      totalPages: 1,
    });
    if (!warehouseIds.length) return emptyPage();
    if (params.action && params.action !== 'all' && !allowedActions.includes(params.action as LedgerActionType)) {
      return emptyPage();
    }

    const actions = params.action && params.action !== 'all'
      ? [params.action as LedgerActionType]
      : allowedActions;
    const where = [
      'tenant_id = ?',
      `action IN (${actions.map(() => '?').join(', ')})`,
      `(warehouse_id IN (${warehouseIds.map(() => '?').join(', ')}) OR target_warehouse_id IN (${warehouseIds.map(() => '?').join(', ')}))`,
    ];
    const sqlParams: unknown[] = [this.tenantId, ...actions, ...warehouseIds, ...warehouseIds];
    const search = (params.search ?? '').trim().toLowerCase();
    if (search) {
      where.push("LOWER(COALESCE(sku, '')) LIKE ?");
      sqlParams.push(`%${search}%`);
    }

    const whereSql = `WHERE ${where.join(' AND ')}`;
    const limit = Math.min(200, Math.max(1, Math.round(params.limit ?? 50)));
    const requestedPage = Math.max(1, Math.round(params.page ?? 1));
    const total = (this.db.prepare(`SELECT COUNT(*) AS c FROM ledger ${whereSql}`).get(...sqlParams) as { c: number }).c;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;
    const rows = this.db.prepare(`SELECT * FROM ledger ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...sqlParams, limit, offset) as LedgerRow[];

    const granted = new Set(warehouseIds);
    const items: LedgerEntry[] = rows.map((row) => {
      const entry = rowToLedgerEntry(row);
      return {
        id: entry.id,
        timestamp: entry.timestamp,
        action: entry.action,
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        warehouseId: entry.warehouseId && granted.has(entry.warehouseId) ? entry.warehouseId : null,
        targetWarehouseId: entry.targetWarehouseId && granted.has(entry.targetWarehouseId)
          ? entry.targetWarehouseId
          : null,
        productId: entry.productId,
        sku: entry.sku,
        quantityDelta: entry.quantityDelta,
        details: 'Операция на назначенном складе',
      };
    });

    return { items, total, page, limit, totalPages };
  }

  getLedgerActors(): LedgerActorOption[] {
    const members = this.getTeamMembers();
    const seenById = new Set<string>();
    const seenByName = new Set<string>();
    const options: LedgerActorOption[] = [];

    for (const m of members) {
      seenById.add(m.id);
      seenByName.add(m.name.toLowerCase());
      options.push({
        id: m.id,
        name: m.name,
        role: m.role,
        isActive: m.isActive,
      });
    }

    const ledgerActors = this.db
      .prepare(
        'SELECT actor_id, actor_name, MAX(actor_role) AS actor_role FROM ledger WHERE tenant_id = ? GROUP BY actor_id, actor_name ORDER BY actor_name',
      )
      .all(this.tenantId) as Array<{ actor_id: string | null; actor_name: string; actor_role: string }>;

    for (const row of ledgerActors) {
      if (row.actor_id && seenById.has(row.actor_id)) continue;
      if (!row.actor_id && seenByName.has(row.actor_name.toLowerCase())) continue;
      if (row.actor_id) seenById.add(row.actor_id);
      seenByName.add(row.actor_name.toLowerCase());
      options.push({
        id: row.actor_id ?? null,
        name: row.actor_name,
        role: (ROLE_DEFINITIONS[row.actor_role as RoleId] ? (row.actor_role as RoleId) : null),
        isActive: false,
      });
    }

    return options;
  }

  exportLedgerCsv(
    params: {
      action?: string;
      group?: LedgerActionGroup;
      warehouseId?: string;
      actor?: string;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
    },
    maxRows = 10000,
  ): string {
    const { whereSql, sqlParams } = this.buildLedgerWhere(params);
    const warehouses = this.getWarehouses();
    const whMap = new Map(warehouses.map((w) => [w.id, w.shortName]));

    const rows = this.db
      .prepare(`SELECT * FROM ledger ${whereSql} ORDER BY id DESC LIMIT ?`)
      .all(...sqlParams, maxRows) as LedgerRow[];

    const header = [
      'Дата и время (ISO)',
      'Группа',
      'Операция',
      'Склад / Маршрут',
      'Артикул',
      'Изменение кол-ва',
      'Детали',
      'Изменения (Было -> Стало)',
      'Сотрудник',
      'Роль',
      'Инициатор просмотра профиля',
    ];

    const lines = [header.map(safeAuditCsvCell).join(',')];

    for (const r of rows) {
      const entry = rowToLedgerEntry(r);
      const whText = entry.warehouseId
        ? entry.targetWarehouseId
          ? `${whMap.get(entry.warehouseId) ?? entry.warehouseId} -> ${whMap.get(entry.targetWarehouseId) ?? entry.targetWarehouseId}`
          : (whMap.get(entry.warehouseId) ?? entry.warehouseId)
        : 'Все склады';
      const changesText =
        entry.changes && entry.changes.length > 0
          ? entry.changes
              .map((c) => `${c.label}: ${c.before ?? '—'} -> ${c.after ?? '—'}`)
              .join('; ')
          : '';
      const actionLabel = LEDGER_ACTION_LABELS_RU[entry.action] ?? entry.action;
      const groupLabel = LEDGER_GROUP_BY_ACTION[entry.action] ?? '';
      const roleTitle = ROLE_DEFINITIONS[entry.actorRole]?.title ?? entry.actorRole;

      lines.push(
        [
          entry.timestamp,
          groupLabel,
          actionLabel,
          whText,
          entry.sku ?? '',
          entry.quantityDelta !== null ? String(entry.quantityDelta) : '',
          entry.details,
          changesText,
          entry.actorName,
          roleTitle,
          entry.impersonatedBy ?? '',
        ]
          .map(safeAuditCsvCell)
          .join(','),
      );
    }

    return '\uFEFF' + lines.join('\r\n');
  }

  // --- Резервы ---

  createReserve(params: {
    productId: string;
    warehouseId: WarehouseId;
    quantity: number;
    clientName: string;
    priceTier: PriceTierKey;
    comment: string;
    actorId?: string;
    membershipId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Reservation {
    if (params.actorRole === 'manager') {
      throw new HttpError(403, 'Самостоятельное резервирование Менеджером отключено: требуется собственный или назначенный quote-linked workflow');
    }
    if (params.actorRole === 'storekeeper') throw new HttpError(403, 'Операции создания и снятия резервов для Кладовщика запрещены');
    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const tx = this.db.transaction((): Reservation => {
      const product = this.requireProduct(params.productId);
      if (product.sale_state === 'not_for_sale') {
        throw new HttpError(
          409,
          `Позиция «${product.sku}» выведена из продажи: постановка новых резервов запрещена`,
        );
      }
      this.requireWarehouse(params.warehouseId, true);
      const bucket = this.getStockRow(params.productId, params.warehouseId);
      const available = bucket.stock - bucket.reserve;
      if (available < qty) {
        throw new HttpError(
          409,
          `Недостаточно свободного остатка на выбранном складе (доступно: ${Math.max(0, available)} шт.)`,
        );
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare('UPDATE stock_levels SET reserve = reserve + ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
        .run(qty, this.tenantId, params.productId, params.warehouseId);
      this.touchProduct(params.productId, nowIso);

      const productSnapshot = this.buildDocumentProductSnapshot(product, nowIso);
      const reservation: Reservation = {
        id: uid('res'),
        number: `RES-${this.nextSeq('reserve')}`,
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        productSnapshot,
        warehouseId: params.warehouseId,
        quantity: qty,
        clientName: params.clientName.trim() || 'Без указания клиента',
        priceTier: params.priceTier,
        comment: params.comment.trim(),
        status: 'active',
        createdBy: params.actorName,
        createdByRole: params.actorRole,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      this.db
        .prepare(`
          INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name, product_snapshot_json, warehouse_id, quantity,
            client_name, price_tier, comment, status, created_by, created_by_role, creator_membership_id, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)
        `)
        .run(
          reservation.id, this.tenantId, reservation.number, reservation.productId, reservation.sku,
          reservation.productName, JSON.stringify(productSnapshot), reservation.warehouseId, reservation.quantity,
          reservation.clientName, reservation.priceTier, reservation.comment,
          reservation.createdBy, reservation.createdByRole, params.membershipId ?? params.actorId ?? null,
          reservation.createdAt, reservation.updatedAt,
        );

      this.addLedger({
        action: 'reserve_create',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: params.warehouseId,
        targetWarehouseId: null,
        productId: product.id,
        sku: product.sku,
        quantityDelta: qty,
        details: `Резерв ${reservation.number} для «${reservation.clientName}»: ${qty} шт.`,
      });

      return reservation;
    });

    return tx();
  }

  releaseReserve(params: {
    reservationId: string;
    actorId?: string;
    membershipId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Reservation {
    if (params.actorRole !== 'admin') {
      throw new HttpError(403, 'Снятие резерва доступно только Руководителю; Менеджеру нужен quote-linked workflow');
    }
    const tx = this.db.transaction((): Reservation => {
      const res = this.requireReservation(params.reservationId);
      if (res.status !== 'active') {
        throw new HttpError(409, 'Резерв уже закрыт');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE stock_levels SET reserve = MAX(0, reserve - ?)
          WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?
        `)
        .run(res.quantity, this.tenantId, res.product_id, res.warehouse_id);
      this.touchProduct(res.product_id, nowIso);

      this.db
        .prepare("UPDATE reservations SET status = 'released', updated_at = ? WHERE tenant_id = ? AND id = ?")
        .run(nowIso, this.tenantId, res.id);

      this.addLedger({
        action: 'reserve_release',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: res.warehouse_id as WarehouseId,
        targetWarehouseId: null,
        productId: res.product_id,
        sku: res.sku,
        quantityDelta: -res.quantity,
        details: `Снят резерв ${res.number} (${res.quantity} шт., клиент: ${res.client_name})`,
      });

      return { ...rowToReservation(res), status: 'released', updatedAt: nowIso };
    });

    return tx();
  }

  fulfillReserve(params: {
    reservationId: string;
    actorId?: string;
    membershipId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Reservation {
    if (params.actorRole !== 'admin' && params.actorRole !== 'storekeeper') {
      throw new HttpError(403, 'Физическая отгрузка резерва доступна только назначенному Кладовщику или Руководителю');
    }
    const tx = this.db.transaction((): Reservation => {
      const res = this.requireReservation(params.reservationId);
      if (params.actorRole === 'storekeeper') {
        const membershipId = params.membershipId ?? params.actorId;
        if (!membershipId || !this.getWarehousekeeperWarehouseIds(membershipId).includes(res.warehouse_id)) {
          throw new HttpError(404, 'Резерв не найден');
        }
      }
      if (res.status !== 'active') {
        throw new HttpError(409, 'Резерв уже закрыт');
      }

      const bucket = this.getStockRow(res.product_id, res.warehouse_id);
      if (bucket.stock < res.quantity) {
        throw new HttpError(409, 'Недостаточно физического остатка на складе для отгрузки');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE stock_levels
          SET reserve = MAX(0, reserve - ?), stock = MAX(0, stock - ?)
          WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?
        `)
        .run(res.quantity, res.quantity, this.tenantId, res.product_id, res.warehouse_id);
      this.touchProduct(res.product_id, nowIso);

      this.db
        .prepare("UPDATE reservations SET status = 'fulfilled', updated_at = ? WHERE tenant_id = ? AND id = ?")
        .run(nowIso, this.tenantId, res.id);

      this.addLedger({
        action: 'reserve_fulfill',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: res.warehouse_id as WarehouseId,
        targetWarehouseId: null,
        productId: res.product_id,
        sku: res.sku,
        quantityDelta: -res.quantity,
        details: `Отгружен резерв ${res.number} (${res.quantity} шт., клиент: ${res.client_name})`,
      });

      return { ...rowToReservation(res), status: 'fulfilled', updatedAt: nowIso };
    });

    return tx();
  }

  private requireReservation(reservationId: string): ReservationRow {
    const row = this.db
      .prepare('SELECT * FROM reservations WHERE tenant_id = ? AND id = ?')
      .get(this.tenantId, reservationId) as ReservationRow | undefined;
    if (!row) throw new HttpError(404, 'Резерв не найден');
    return row;
  }

  // --- Перемещения ---

  createTransfer(params: {
    productId: string;
    fromWarehouse: WarehouseId;
    toWarehouse: WarehouseId;
    quantity: number;
    comment: string;
    instantReceive?: boolean;
    actorId?: string;
    membershipId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TransferOrder {
    if (params.instantReceive) throw new HttpError(409, 'Мгновенная приёмка отключена; отправка и приёмка должны подтверждаться отдельно');
    if (params.fromWarehouse === params.toWarehouse) {
      throw new HttpError(400, 'Склад отправления и склад назначения должны различаться');
    }
    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const tx = this.db.transaction((): TransferOrder => {
      const product = this.requireProduct(params.productId);
      this.requireWarehouse(params.fromWarehouse, true);
      this.requireWarehouse(params.toWarehouse, true);
      if (params.actorRole === 'storekeeper') {
        this.requireWarehouseGrant(params.membershipId ?? params.actorId, params.fromWarehouse);
        this.requireWarehouseGrant(params.membershipId ?? params.actorId, params.toWarehouse);
      } else if (params.actorRole !== 'admin') throw new HttpError(403, 'Роль не может выполнять складское перемещение');
      const fromBucket = this.getStockRow(params.productId, params.fromWarehouse);
      const available = fromBucket.stock - fromBucket.reserve;
      if (available < qty) {
        throw new HttpError(
          409,
          `Недостаточно свободного остатка для перемещения (доступно: ${Math.max(0, available)} шт.)`,
        );
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare('UPDATE stock_levels SET stock = stock - ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
        .run(qty, this.tenantId, params.productId, params.fromWarehouse);

      if (params.instantReceive) {
        this.db
          .prepare('UPDATE stock_levels SET stock = stock + ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
          .run(qty, this.tenantId, params.productId, params.toWarehouse);
      } else {
        this.db
          .prepare('UPDATE stock_levels SET transit = transit + ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
          .run(qty, this.tenantId, params.productId, params.toWarehouse);
      }
      this.touchProduct(params.productId, nowIso);

      const productSnapshot = this.buildDocumentProductSnapshot(product, nowIso);
      const order: TransferOrder = {
        id: uid('tr'),
        number: `MOV-${this.nextSeq('transfer')}`,
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        productSnapshot,
        fromWarehouse: params.fromWarehouse,
        toWarehouse: params.toWarehouse,
        quantity: qty,
        status: params.instantReceive ? 'received' : 'in_transit',
        comment: params.comment.trim(),
        createdBy: params.actorName,
        createdByRole: params.actorRole,
        createdAt: nowIso,
        completedAt: params.instantReceive ? nowIso : null,
        completedBy: params.instantReceive ? params.actorName : null,
      };

      this.db
        .prepare(`
          INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name, product_snapshot_json, from_warehouse_id, to_warehouse_id,
            quantity, status, comment, created_by, created_by_role, creator_membership_id, created_at, completed_at, completed_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          order.id, this.tenantId, order.number, order.productId, order.sku, order.productName,
          JSON.stringify(productSnapshot), order.fromWarehouse, order.toWarehouse, order.quantity, order.status, order.comment,
          order.createdBy, order.createdByRole, params.membershipId ?? params.actorId ?? null,
          order.createdAt, order.completedAt, order.completedBy,
        );

      this.addLedger({
        action: params.instantReceive ? 'transfer_receive' : 'transfer_send',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: params.fromWarehouse,
        targetWarehouseId: params.toWarehouse,
        productId: product.id,
        sku: product.sku,
        quantityDelta: qty,
        details: params.instantReceive
          ? `Прямое перемещение ${order.number}: ${qty} шт.`
          : `Отправлено в транзит ${order.number}: ${qty} шт.`,
      });

      return order;
    });

    return tx();
  }

  receiveTransfer(params: {
    transferId: string;
    actorId?: string;
    membershipId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TransferOrder {
    const tx = this.db.transaction((): TransferOrder => {
      const order = this.requireTransfer(params.transferId);
      if (order.status !== 'in_transit') throw new HttpError(409, 'Перемещение уже завершено');
      if (params.actorRole === 'storekeeper') {
        this.requireWarehouseGrant(params.membershipId ?? params.actorId, order.from_warehouse_id);
        this.requireWarehouseGrant(params.membershipId ?? params.actorId, order.to_warehouse_id);
      } else if (params.actorRole !== 'admin') throw new HttpError(403, 'Роль не может выполнять складскую приёмку');
      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE stock_levels SET transit = MAX(0, transit - ?), stock = stock + ?
          WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?
        `)
        .run(order.quantity, order.quantity, this.tenantId, order.product_id, order.to_warehouse_id);
      this.touchProduct(order.product_id, nowIso);

      this.db
        .prepare("UPDATE transfers SET status = 'received', completed_at = ?, completed_by = ? WHERE tenant_id = ? AND id = ?")
        .run(nowIso, params.actorName, this.tenantId, order.id);

      this.addLedger({
        action: 'transfer_receive',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: order.from_warehouse_id as WarehouseId,
        targetWarehouseId: order.to_warehouse_id as WarehouseId,
        productId: order.product_id,
        sku: order.sku,
        quantityDelta: order.quantity,
        details: `Принято на склад по перемещению ${order.number}: ${order.quantity} шт.`,
      });

      return { ...rowToTransfer(order), status: 'received', completedAt: nowIso, completedBy: params.actorName };
    });

    return tx();
  }

  cancelTransfer(params: {
    transferId: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TransferOrder {
    const tx = this.db.transaction((): TransferOrder => {
      const order = this.requireTransfer(params.transferId);
      if (order.status !== 'in_transit') {
        throw new HttpError(409, 'Отменить можно только перемещение в пути');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare('UPDATE stock_levels SET transit = MAX(0, transit - ?) WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
        .run(order.quantity, this.tenantId, order.product_id, order.to_warehouse_id);
      this.db
        .prepare('UPDATE stock_levels SET stock = stock + ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
        .run(order.quantity, this.tenantId, order.product_id, order.from_warehouse_id);
      this.touchProduct(order.product_id, nowIso);

      this.db
        .prepare("UPDATE transfers SET status = 'cancelled', completed_at = ?, completed_by = ? WHERE tenant_id = ? AND id = ?")
        .run(nowIso, params.actorName, this.tenantId, order.id);

      this.addLedger({
        action: 'transfer_cancel',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: order.from_warehouse_id as WarehouseId,
        targetWarehouseId: order.to_warehouse_id as WarehouseId,
        productId: order.product_id,
        sku: order.sku,
        quantityDelta: order.quantity,
        details: `Отменено перемещение ${order.number}: возврат ${order.quantity} шт. на исходный склад`,
      });

      return { ...rowToTransfer(order), status: 'cancelled', completedAt: nowIso, completedBy: params.actorName };
    });

    return tx();
  }

  private requireTransfer(transferId: string): TransferRow {
    const row = this.db
      .prepare('SELECT * FROM transfers WHERE tenant_id = ? AND id = ?')
      .get(this.tenantId, transferId) as TransferRow | undefined;
    if (!row) throw new HttpError(404, 'Перемещение не найдено');
    return row;
  }

  // --- Приход / списание ---

  adjustStock(params: {
    productId: string;
    warehouseId: WarehouseId;
    mode: 'in' | 'out';
    quantity: number;
    comment: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Product {
    if (params.actorRole !== 'admin') {
      throw new HttpError(403, 'Ручная корректировка складских остатков доступна только Руководителю');
    }

    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const tx = this.db.transaction((): Product => {
      const product = this.requireProduct(params.productId);
      this.requireWarehouse(params.warehouseId, true);
      const bucket = this.getStockRow(params.productId, params.warehouseId);

      if (params.mode === 'out') {
        const available = bucket.stock - bucket.reserve;
        if (available < qty) {
          throw new HttpError(
            409,
            `Нельзя списать больше свободного остатка (доступно: ${Math.max(0, available)} шт.)`,
          );
        }
        this.db
          .prepare('UPDATE stock_levels SET stock = stock - ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
          .run(qty, this.tenantId, params.productId, params.warehouseId);
      } else {
        this.db
          .prepare('UPDATE stock_levels SET stock = stock + ? WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?')
          .run(qty, this.tenantId, params.productId, params.warehouseId);
      }

      const nowIso = new Date().toISOString();
      this.touchProduct(params.productId, nowIso);

      const nextStock = params.mode === 'in' ? bucket.stock + qty : bucket.stock - qty;
      const action: LedgerActionType = params.mode === 'in' ? 'stock_in' : 'stock_out';
      this.addLedger({
        action,
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: params.warehouseId,
        targetWarehouseId: null,
        productId: params.productId,
        sku: product.sku,
        quantityDelta: params.mode === 'in' ? qty : -qty,
        details: `${params.mode === 'in' ? 'Приход' : 'Списание'} ${qty} шт.${params.comment ? ` (${params.comment})` : ''}`,
        changes: [
          {
            field: 'stock',
            label: 'Остаток на складе',
            before: `${bucket.stock} шт.`,
            after: `${nextStock} шт.`,
          },
        ],
      });

      return this.assembleProducts().find((p) => p.id === params.productId)!;
    });

    return tx();
  }

  // --- Номенклатура и цены ---

  private findProductByNormalizedSku(
    skuNorm: string,
    excludeProductId?: string,
  ): { id: string; sku: string; is_archived: number } | undefined {
    if (excludeProductId) {
      return this.db
        .prepare(`
          SELECT id, sku, is_archived FROM products
          WHERE tenant_id = ?
            AND (CASE WHEN length(trim(sku_normalized)) > 0 THEN sku_normalized ELSE lower(trim(sku)) END) = ?
            AND id != ?
        `)
        .get(this.tenantId, skuNorm, excludeProductId) as
        | { id: string; sku: string; is_archived: number }
        | undefined;
    }
    return this.db
      .prepare(`
        SELECT id, sku, is_archived FROM products
        WHERE tenant_id = ?
          AND (CASE WHEN length(trim(sku_normalized)) > 0 THEN sku_normalized ELSE lower(trim(sku)) END) = ?
      `)
      .get(this.tenantId, skuNorm) as
      | { id: string; sku: string; is_archived: number }
      | undefined;
  }

  private assertUniqueTenantSku(trimmedSku: string, excludeProductId?: string): string {
    const skuNorm = normalizeSku(trimmedSku);
    if (!skuNorm) {
      throw new HttpError(400, 'Артикул обязателен');
    }
    const duplicate = this.findProductByNormalizedSku(skuNorm, excludeProductId);
    if (duplicate) {
      throw new HttpError(
        409,
        duplicate.is_archived === 1
          ? `Артикул «${trimmedSku}» уже занят архивной позицией и не может быть переиспользован`
          : `Позиция с артикулом «${trimmedSku}» уже существует`,
      );
    }
    return skuNorm;
  }

  private parseSaleState(value: unknown, fallback: ProductSaleState): ProductSaleState {
    if (value === undefined) return fallback;
    if (value === 'sellable' || value === 'not_for_sale') return value;
    throw new HttpError(400, 'Недопустимый статус продаж товара (ожидается sellable или not_for_sale)');
  }

  // --- Контролируемая таксономия (category -> subcategory -> subgroup) и алиасы (W2-P2 / D008) ---

  private rowToTaxonomyNode(row: TaxonomyNodeRow): TaxonomyNode {
    return {
      id: row.id,
      parentId: row.parent_id ?? null,
      level: row.level,
      name: row.name,
      status: row.status,
      sortOrder: Number(row.sort_order ?? 0),
      version: Number(row.version ?? 1),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private rowToTaxonomyAlias(row: TaxonomyAliasRow): TaxonomyAlias {
    return {
      aliasId: row.alias_id,
      targetNodeId: row.target_node_id,
      alias: row.alias,
      source: row.source,
      status: row.status,
      approvedByMembershipId: row.approved_by_membership_id ?? null,
      approvedAt: row.approved_at,
      revokedByMembershipId: row.revoked_by_membership_id ?? null,
      revokedAt: row.revoked_at ?? null,
    };
  }

  private getTaxonomyNodeRow(nodeId: string): TaxonomyNodeRow | undefined {
    return this.db
      .prepare('SELECT * FROM taxonomy_nodes WHERE tenant_id = ? AND id = ?')
      .get(this.tenantId, nodeId) as TaxonomyNodeRow | undefined;
  }

  private assertTaxonomyLabelFreeUnderParent(
    level: TaxonomyLevel,
    parentId: string | null,
    normLabel: string,
    excludeNodeId?: string,
  ): void {
    const sibling = excludeNodeId
      ? (this.db
          .prepare(`
            SELECT id, name FROM taxonomy_nodes
            WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '')
              AND level = ? AND name_normalized = ? AND id != ?
          `)
          .get(this.tenantId, parentId, level, normLabel, excludeNodeId) as { id: string; name: string } | undefined)
      : (this.db
          .prepare(`
            SELECT id, name FROM taxonomy_nodes
            WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '')
              AND level = ? AND name_normalized = ?
          `)
          .get(this.tenantId, parentId, level, normLabel) as { id: string; name: string } | undefined);
    if (sibling) {
      throw new HttpError(409, `Узел таксономии «${sibling.name}» уже существует в этом разделе`);
    }

    const aliasCollision = excludeNodeId
      ? (this.db
          .prepare(`
            SELECT a.alias, n.name FROM taxonomy_aliases a
            JOIN taxonomy_nodes n ON n.tenant_id = a.tenant_id AND n.id = a.target_node_id
            WHERE a.tenant_id = ? AND a.status = 'active' AND a.alias_normalized = ?
              AND n.level = ? AND COALESCE(n.parent_id, '') = COALESCE(?, '')
              AND n.id != ?
          `)
          .get(this.tenantId, normLabel, level, parentId, excludeNodeId) as { alias: string; name: string } | undefined)
      : (this.db
          .prepare(`
            SELECT a.alias, n.name FROM taxonomy_aliases a
            JOIN taxonomy_nodes n ON n.tenant_id = a.tenant_id AND n.id = a.target_node_id
            WHERE a.tenant_id = ? AND a.status = 'active' AND a.alias_normalized = ?
              AND n.level = ? AND COALESCE(n.parent_id, '') = COALESCE(?, '')
          `)
          .get(this.tenantId, normLabel, level, parentId) as { alias: string; name: string } | undefined);
    if (aliasCollision) {
      throw new HttpError(
        409,
        `Название конфликтует с активным алиасом «${aliasCollision.alias}» (узел «${aliasCollision.name}»)`,
      );
    }
  }

  listTaxonomy(options?: { includeArchived?: boolean; includeAliases?: boolean }): TaxonomyCatalog {
    const includeArchived = options?.includeArchived ?? false;
    const includeAliases = options?.includeAliases ?? true;
    const nodeRows = (
      includeArchived
        ? this.db
            .prepare('SELECT * FROM taxonomy_nodes WHERE tenant_id = ? ORDER BY sort_order ASC, rowid ASC')
            .all(this.tenantId)
        : this.db
            .prepare("SELECT * FROM taxonomy_nodes WHERE tenant_id = ? AND status = 'active' ORDER BY sort_order ASC, rowid ASC")
            .all(this.tenantId)
    ) as TaxonomyNodeRow[];

    const aliasRows = includeAliases
      ? ((includeArchived
          ? this.db
              .prepare('SELECT * FROM taxonomy_aliases WHERE tenant_id = ? ORDER BY rowid ASC')
              .all(this.tenantId)
          : this.db
              .prepare("SELECT * FROM taxonomy_aliases WHERE tenant_id = ? AND status = 'active' ORDER BY rowid ASC")
              .all(this.tenantId)) as TaxonomyAliasRow[])
      : [];

    return {
      nodes: nodeRows.map((row) => this.rowToTaxonomyNode(row)),
      aliases: aliasRows.map((row) => this.rowToTaxonomyAlias(row)),
    };
  }

  createTaxonomyNode(params: {
    level: TaxonomyLevel;
    parentId?: string | null;
    name: string;
    sortOrder?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TaxonomyNode {
    if (!['category', 'subcategory', 'subgroup'].includes(params.level)) {
      throw new HttpError(400, 'Недопустимый уровень таксономии (ожидается category, subcategory или subgroup)');
    }
    const cleanName = params.name.trim().replace(/\s+/g, ' ');
    const norm = normalizeTaxonomyLabel(cleanName);
    if (!norm) {
      throw new HttpError(400, 'Название узла таксономии обязательно');
    }
    const parentId = params.parentId ? params.parentId.trim() : null;

    const tx = this.db.transaction((): TaxonomyNode => {
      if (params.level === 'category') {
        if (parentId) {
          throw new HttpError(400, 'Корневая категория не может иметь родителя');
        }
      } else {
        if (!parentId) {
          throw new HttpError(400, 'Для подкатегории и подгруппы необходимо указать родительский узел');
        }
        const parent = this.getTaxonomyNodeRow(parentId);
        if (!parent) {
          throw new HttpError(404, 'Родительский узел таксономии не найден');
        }
        if (parent.status !== 'active') {
          throw new HttpError(409, `Родительский узел «${parent.name}» находится в архиве`);
        }
        const expectedParentLevel: TaxonomyLevel = params.level === 'subcategory' ? 'category' : 'subcategory';
        if (parent.level !== expectedParentLevel) {
          throw new HttpError(
            409,
            `Недопустимый родитель для уровня ${params.level}: ожидается ${expectedParentLevel}, получен ${parent.level}`,
          );
        }
      }

      this.assertTaxonomyLabelFreeUnderParent(params.level, parentId, norm);

      const nowIso = new Date().toISOString();
      const id = `tax-${crypto.randomUUID()}`;
      const sortOrder =
        params.sortOrder !== undefined && Number.isFinite(params.sortOrder)
          ? Math.max(0, Math.round(params.sortOrder))
          : (
              this.db
                .prepare(`
                  SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
                  FROM taxonomy_nodes
                  WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '') AND level = ?
                `)
                .get(this.tenantId, parentId, params.level) as { next_sort: number }
            ).next_sort;

      this.db
        .prepare(`
          INSERT INTO taxonomy_nodes
            (id, tenant_id, parent_id, level, name, name_normalized, status, sort_order, created_at, updated_at, version)
          VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 1)
        `)
        .run(id, this.tenantId, parentId, params.level, cleanName, norm, sortOrder, nowIso, nowIso);

      this.addLedger({
        action: 'taxonomy_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Создан узел таксономии (${params.level}): ${cleanName}`,
        changes: [{ field: params.level, label: 'Таксономия', before: null, after: cleanName }],
      });

      return this.rowToTaxonomyNode(this.getTaxonomyNodeRow(id)!);
    });

    return tx.immediate();
  }

  updateTaxonomyNode(params: {
    nodeId: string;
    name?: string;
    parentId?: string | null;
    sortOrder?: number;
    expectedVersion?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TaxonomyNode {
    const tx = this.db.transaction((): TaxonomyNode => {
      const node = this.getTaxonomyNodeRow(params.nodeId);
      if (!node) {
        throw new HttpError(404, 'Узел таксономии не найден');
      }
      if (node.status !== 'active') {
        throw new HttpError(409, 'Узел таксономии находится в архиве. Сначала восстановите его');
      }
      if (params.expectedVersion !== undefined && params.expectedVersion !== node.version) {
        throw new HttpError(409, 'Конфликт версий узла таксономии');
      }

      const nextName =
        params.name !== undefined ? params.name.trim().replace(/\s+/g, ' ') : node.name;
      const nextNorm = normalizeTaxonomyLabel(nextName);
      if (!nextNorm) {
        throw new HttpError(400, 'Название узла таксономии не может быть пустым');
      }

      let nextParentId: string | null = node.parent_id ?? null;
      if (params.parentId !== undefined) {
        nextParentId = params.parentId ? params.parentId.trim() : null;
        if (node.level === 'category') {
          if (nextParentId !== null) {
            throw new HttpError(400, 'Корневая категория не может иметь родителя');
          }
        } else {
          if (!nextParentId) {
            throw new HttpError(400, 'Подкатегория и подгруппа должны иметь родительский узел');
          }
          if (nextParentId === node.id) {
            throw new HttpError(409, 'Узел таксономии не может быть родителем самому себе');
          }
          const parent = this.getTaxonomyNodeRow(nextParentId);
          if (!parent) {
            throw new HttpError(404, 'Новый родительский узел таксономии не найден');
          }
          if (parent.status !== 'active') {
            throw new HttpError(409, `Родительский узел «${parent.name}» находится в архиве`);
          }
          const expectedParentLevel: TaxonomyLevel = node.level === 'subcategory' ? 'category' : 'subcategory';
          if (parent.level !== expectedParentLevel) {
            throw new HttpError(
              409,
              `Недопустимый родитель для уровня ${node.level}: ожидается ${expectedParentLevel}`,
            );
          }
        }
      }

      const nextSortOrder =
        params.sortOrder !== undefined && Number.isFinite(params.sortOrder)
          ? Math.max(0, Math.round(params.sortOrder))
          : node.sort_order;

      if (nextNorm !== node.name_normalized || nextParentId !== (node.parent_id ?? null)) {
        this.assertTaxonomyLabelFreeUnderParent(node.level, nextParentId, nextNorm, node.id);
      }
      if (nextParentId !== (node.parent_id ?? null)) {
        const ownActiveAliases = this.db
          .prepare("SELECT alias_normalized FROM taxonomy_aliases WHERE tenant_id = ? AND target_node_id = ? AND status = 'active'")
          .all(this.tenantId, node.id) as Array<{ alias_normalized: string }>;
        for (const a of ownActiveAliases) {
          this.assertTaxonomyLabelFreeUnderParent(node.level, nextParentId, a.alias_normalized, node.id);
        }
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE taxonomy_nodes
          SET name = ?, name_normalized = ?, parent_id = ?, sort_order = ?, updated_at = ?, version = version + 1
          WHERE tenant_id = ? AND id = ?
        `)
        .run(nextName, nextNorm, nextParentId, nextSortOrder, nowIso, this.tenantId, node.id);

      // Synchronize denormalized display columns & parent FKs on linked products atomically.
      if (node.level === 'category' && nextName !== node.name) {
        this.db
          .prepare('UPDATE products SET category = ?, updated_at = ? WHERE tenant_id = ? AND category_id = ?')
          .run(nextName, nowIso, this.tenantId, node.id);
      } else if (node.level === 'subcategory') {
        if (nextParentId !== (node.parent_id ?? null) && nextParentId) {
          const newParent = this.getTaxonomyNodeRow(nextParentId)!;
          this.db
            .prepare(`
              UPDATE products SET category_id = ?, category = ?, subcategory = ?, updated_at = ?
              WHERE tenant_id = ? AND subcategory_id = ?
            `)
            .run(newParent.id, newParent.name, nextName, nowIso, this.tenantId, node.id);
        } else if (nextName !== node.name) {
          this.db
            .prepare('UPDATE products SET subcategory = ?, updated_at = ? WHERE tenant_id = ? AND subcategory_id = ?')
            .run(nextName, nowIso, this.tenantId, node.id);
        }
      } else if (node.level === 'subgroup') {
        if (nextParentId !== (node.parent_id ?? null) && nextParentId) {
          const newSubcat = this.getTaxonomyNodeRow(nextParentId)!;
          const newCat = this.getTaxonomyNodeRow(newSubcat.parent_id!)!;
          this.db
            .prepare(`
              UPDATE products
              SET category_id = ?, category = ?, subcategory_id = ?, subcategory = ?, subgroup = ?, updated_at = ?
              WHERE tenant_id = ? AND subgroup_id = ?
            `)
            .run(newCat.id, newCat.name, newSubcat.id, newSubcat.name, nextName, nowIso, this.tenantId, node.id);
        } else if (nextName !== node.name) {
          this.db
            .prepare('UPDATE products SET subgroup = ?, updated_at = ? WHERE tenant_id = ? AND subgroup_id = ?')
            .run(nextName, nowIso, this.tenantId, node.id);
        }
      }

      const changes: AuditFieldDiff[] = [];
      if (nextName !== node.name) {
        changes.push({ field: 'name', label: 'Название узла', before: node.name, after: nextName });
      }
      if (nextParentId !== (node.parent_id ?? null)) {
        changes.push({ field: 'parentId', label: 'Родительский узел', before: node.parent_id ?? null, after: nextParentId });
      }

      this.addLedger({
        action: 'taxonomy_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Обновлён узел таксономии (${node.level}): ${nextName}`,
        changes,
      });

      return this.rowToTaxonomyNode(this.getTaxonomyNodeRow(node.id)!);
    });

    return tx.immediate();
  }

  archiveTaxonomyNode(params: {
    nodeId: string;
    expectedVersion?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TaxonomyNode {
    const tx = this.db.transaction((): TaxonomyNode => {
      const node = this.getTaxonomyNodeRow(params.nodeId);
      if (!node) {
        throw new HttpError(404, 'Узел таксономии не найден');
      }
      if (node.status === 'archived') {
        throw new HttpError(409, 'Узел таксономии уже находится в архиве');
      }
      if (params.expectedVersion !== undefined && params.expectedVersion !== node.version) {
        throw new HttpError(409, 'Конфликт версий узла таксономии');
      }

      const activeChildren = (
        this.db
          .prepare("SELECT COUNT(*) AS c FROM taxonomy_nodes WHERE tenant_id = ? AND parent_id = ? AND status = 'active'")
          .get(this.tenantId, node.id) as { c: number }
      ).c;
      if (activeChildren > 0) {
        throw new HttpError(
          409,
          `Нельзя архивировать узел «${node.name}»: есть активные дочерние элементы (${activeChildren} шт.)`,
        );
      }

      const activeProducts = (
        this.db
          .prepare(`
            SELECT COUNT(*) AS c FROM products
            WHERE tenant_id = ? AND is_archived = 0
              AND (category_id = ? OR subcategory_id = ? OR subgroup_id = ?)
          `)
          .get(this.tenantId, node.id, node.id, node.id) as { c: number }
      ).c;
      if (activeProducts > 0) {
        throw new HttpError(
          409,
          `Нельзя архивировать узел «${node.name}»: он используется в ${activeProducts} активных товарах. Сначала переназначьте товары.`,
        );
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare("UPDATE taxonomy_nodes SET status = 'archived', updated_at = ?, version = version + 1 WHERE tenant_id = ? AND id = ?")
        .run(nowIso, this.tenantId, node.id);

      this.addLedger({
        action: 'taxonomy_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Архивирован узел таксономии (${node.level}): ${node.name}`,
        changes: [{ field: 'status', label: 'Статус узла', before: 'active', after: 'archived' }],
      });

      return this.rowToTaxonomyNode(this.getTaxonomyNodeRow(node.id)!);
    });

    return tx.immediate();
  }

  restoreTaxonomyNode(params: {
    nodeId: string;
    expectedVersion?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TaxonomyNode {
    const tx = this.db.transaction((): TaxonomyNode => {
      const node = this.getTaxonomyNodeRow(params.nodeId);
      if (!node) {
        throw new HttpError(404, 'Узел таксономии не найден');
      }
      if (node.status === 'active') {
        throw new HttpError(409, 'Узел таксономии уже активен');
      }
      if (params.expectedVersion !== undefined && params.expectedVersion !== node.version) {
        throw new HttpError(409, 'Конфликт версий узла таксономии');
      }
      if (node.parent_id) {
        const parent = this.getTaxonomyNodeRow(node.parent_id);
        if (!parent || parent.status !== 'active') {
          throw new HttpError(409, 'Сначала восстановите родительский узел таксономии');
        }
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare("UPDATE taxonomy_nodes SET status = 'active', updated_at = ?, version = version + 1 WHERE tenant_id = ? AND id = ?")
        .run(nowIso, this.tenantId, node.id);

      this.addLedger({
        action: 'taxonomy_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Восстановлен узел таксономии (${node.level}): ${node.name}`,
        changes: [{ field: 'status', label: 'Статус узла', before: 'archived', after: 'active' }],
      });

      return this.rowToTaxonomyNode(this.getTaxonomyNodeRow(node.id)!);
    });

    return tx.immediate();
  }

  createTaxonomyAlias(params: {
    targetNodeId: string;
    alias: string;
    source?: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TaxonomyAlias {
    const cleanAlias = params.alias.trim().replace(/\s+/g, ' ');
    const aliasNorm = normalizeTaxonomyLabel(cleanAlias);
    if (!aliasNorm) {
      throw new HttpError(400, 'Текст алиаса обязателен');
    }

    const tx = this.db.transaction((): TaxonomyAlias => {
      const target = this.getTaxonomyNodeRow(params.targetNodeId);
      if (!target) {
        throw new HttpError(404, 'Целевой узел таксономии не найден');
      }
      if (target.status !== 'active') {
        throw new HttpError(409, `Нельзя создать алиас для архивного узла «${target.name}»`);
      }
      if (aliasNorm === target.name_normalized) {
        throw new HttpError(409, 'Алиас совпадает с основным названием узла');
      }

      // Ensure no ambiguity among siblings under the same parent/level
      this.assertTaxonomyLabelFreeUnderParent(target.level, target.parent_id ?? null, aliasNorm);

      const aliasId = `tal-${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const source = (params.source ?? 'manual').trim() || 'manual';

      this.db
        .prepare(`
          INSERT INTO taxonomy_aliases
            (alias_id, tenant_id, target_node_id, alias, alias_normalized, source, status, approved_by_membership_id, approved_at)
          VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
        `)
        .run(aliasId, this.tenantId, target.id, cleanAlias, aliasNorm, source, params.actorId ?? null, nowIso);

      this.addLedger({
        action: 'taxonomy_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Утверждён алиас таксономии «${cleanAlias}» → «${target.name}» (${target.level})`,
      });

      const created = this.db
        .prepare('SELECT * FROM taxonomy_aliases WHERE tenant_id = ? AND alias_id = ?')
        .get(this.tenantId, aliasId) as TaxonomyAliasRow;
      return this.rowToTaxonomyAlias(created);
    });

    return tx.immediate();
  }

  revokeTaxonomyAlias(params: {
    aliasId: string;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): TaxonomyAlias {
    const tx = this.db.transaction((): TaxonomyAlias => {
      const existing = this.db
        .prepare('SELECT * FROM taxonomy_aliases WHERE tenant_id = ? AND alias_id = ?')
        .get(this.tenantId, params.aliasId) as TaxonomyAliasRow | undefined;
      if (!existing) {
        throw new HttpError(404, 'Алиас таксономии не найден');
      }
      if (existing.status === 'revoked') {
        throw new HttpError(409, 'Алиас таксономии уже отозван');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE taxonomy_aliases
          SET status = 'revoked', revoked_by_membership_id = ?, revoked_at = ?
          WHERE tenant_id = ? AND alias_id = ?
        `)
        .run(params.actorId ?? null, nowIso, this.tenantId, existing.alias_id);

      this.addLedger({
        action: 'taxonomy_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: null,
        details: `Отозван алиас таксономии «${existing.alias}»`,
      });

      const updated = this.db
        .prepare('SELECT * FROM taxonomy_aliases WHERE tenant_id = ? AND alias_id = ?')
        .get(this.tenantId, existing.alias_id) as TaxonomyAliasRow;
      return this.rowToTaxonomyAlias(updated);
    });

    return tx.immediate();
  }

  private ensureTaxonomyPathInternal(
    rawCategory: string,
    rawSubcategory: string,
    rawSubgroup: string,
  ): {
    category: string;
    subcategory: string;
    subgroup: string;
    categoryId: string | null;
    subcategoryId: string | null;
    subgroupId: string | null;
  } {
    const nowIso = new Date().toISOString();
    const getOrCreate = (
      parentId: string | null,
      level: TaxonomyLevel,
      raw: string,
    ): TaxonomyNodeRow | null => {
      const clean = raw.trim().replace(/\s+/g, ' ');
      const norm = normalizeTaxonomyLabel(clean);
      if (!norm) return null;
      const direct = this.db
        .prepare(`
          SELECT * FROM taxonomy_nodes
          WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '') AND level = ? AND name_normalized = ?
        `)
        .get(this.tenantId, parentId, level, norm) as TaxonomyNodeRow | undefined;
      if (direct) return direct;
      const viaAlias = this.db
        .prepare(`
          SELECT n.* FROM taxonomy_aliases a
          JOIN taxonomy_nodes n ON n.tenant_id = a.tenant_id AND n.id = a.target_node_id
          WHERE a.tenant_id = ? AND a.status = 'active' AND a.alias_normalized = ?
            AND n.level = ? AND COALESCE(n.parent_id, '') = COALESCE(?, '') AND n.status = 'active'
        `)
        .get(this.tenantId, norm, level, parentId) as TaxonomyNodeRow | undefined;
      if (viaAlias) return viaAlias;
      const id = `tax-${crypto.randomUUID()}`;
      const nextSort = (
        this.db
          .prepare(`
            SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
            FROM taxonomy_nodes
            WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '') AND level = ?
          `)
          .get(this.tenantId, parentId, level) as { next_sort: number }
      ).next_sort;
      this.db
        .prepare(`
          INSERT INTO taxonomy_nodes
            (id, tenant_id, parent_id, level, name, name_normalized, status, sort_order, created_at, updated_at, version)
          VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 1)
        `)
        .run(id, this.tenantId, parentId, level, clean, norm, nextSort, nowIso, nowIso);
      return this.getTaxonomyNodeRow(id)!;
    };

    const cat = getOrCreate(null, 'category', rawCategory || 'Трансиверы');
    const sc = cat ? getOrCreate(cat.id, 'subcategory', rawSubcategory) : null;
    const sg = sc ? getOrCreate(sc.id, 'subgroup', rawSubgroup) : null;
    return {
      category: cat?.name ?? (rawCategory.trim() || 'Трансиверы'),
      subcategory: sc?.name ?? '',
      subgroup: sg?.name ?? (sc ? '' : rawSubgroup.trim()),
      categoryId: cat?.id ?? null,
      subcategoryId: sc?.id ?? null,
      subgroupId: sg?.id ?? null,
    };
  }

  private isTaxonomyClearSentinel(value: string | null | undefined): boolean {
    return value === null || (typeof value === 'string' && value.trim() === TAXONOMY_CLEAR_TOKEN);
  }

  /**
   * Strict taxonomy lookup (D008 Variant B): only active canonical nodes or explicitly
   * approved active aliases under the exact expected parent are accepted.
   */
  private resolveStrictActiveTaxonomyNode(params: {
    level: TaxonomyLevel;
    parentId: string | null;
    id?: string;
    label?: string;
  }): TaxonomyNodeRow {
    const levelRu =
      params.level === 'category'
        ? 'Категория'
        : params.level === 'subcategory'
          ? 'Подкатегория'
          : 'Подгруппа';

    if (params.id !== undefined && params.id.trim() !== '') {
      const node = this.getTaxonomyNodeRow(params.id.trim());
      if (!node) {
        throw new HttpError(400, `${levelRu} с указанным ID не найдена в справочнике таксономии`);
      }
      if (node.level !== params.level) {
        throw new HttpError(400, `Указанный узел «${node.name}» относится к уровню ${node.level}, а не ${params.level}`);
      }
      if (node.status !== 'active') {
        throw new HttpError(400, `${levelRu} «${node.name}» находится в архиве и недоступна для выбора`);
      }
      if ((node.parent_id ?? null) !== (params.parentId ?? null)) {
        throw new HttpError(
          409,
          `Несовместимая иерархия таксономии: ${levelRu.toLowerCase()} «${node.name}» не принадлежит выбранному родительскому разделу`,
        );
      }
      if (params.label !== undefined && params.label.trim() !== '') {
        const labelNorm = normalizeTaxonomyLabel(params.label);
        const aliasMatch =
          labelNorm === node.name_normalized ||
          Boolean(
            this.db
              .prepare(`
                SELECT 1 FROM taxonomy_aliases
                WHERE tenant_id = ? AND target_node_id = ? AND status = 'active' AND alias_normalized = ?
              `)
              .get(this.tenantId, node.id, labelNorm),
          );
        if (!aliasMatch) {
          throw new HttpError(
            400,
            `Переданное название «${params.label.trim()}» не соответствует узлу «${node.name}»`,
          );
        }
      }
      return node;
    }

    const rawLabel = (params.label ?? '').trim();
    const norm = normalizeTaxonomyLabel(rawLabel);
    if (!norm) {
      throw new HttpError(400, `${levelRu} не может быть пустой`);
    }

    const direct = this.db
      .prepare(`
        SELECT * FROM taxonomy_nodes
        WHERE tenant_id = ? AND COALESCE(parent_id, '') = COALESCE(?, '') AND level = ? AND name_normalized = ?
      `)
      .get(this.tenantId, params.parentId, params.level, norm) as TaxonomyNodeRow | undefined;
    if (direct) {
      if (direct.status !== 'active') {
        throw new HttpError(400, `${levelRu} «${direct.name}» находится в архиве и недоступна для выбора`);
      }
      return direct;
    }

    const viaAlias = this.db
      .prepare(`
        SELECT n.* FROM taxonomy_aliases a
        JOIN taxonomy_nodes n ON n.tenant_id = a.tenant_id AND n.id = a.target_node_id
        WHERE a.tenant_id = ? AND a.status = 'active' AND a.alias_normalized = ?
          AND n.level = ? AND COALESCE(n.parent_id, '') = COALESCE(?, '')
      `)
      .get(this.tenantId, norm, params.level, params.parentId) as TaxonomyNodeRow | undefined;
    if (viaAlias) {
      if (viaAlias.status !== 'active') {
        throw new HttpError(400, `${levelRu} «${viaAlias.name}» находится в архиве и недоступна для выбора`);
      }
      return viaAlias;
    }

    // Distinguish incompatible parent (409) from completely unknown taxonomy label (400)
    if (params.level !== 'category') {
      const underOtherParent = this.db
        .prepare(`
          SELECT name FROM taxonomy_nodes
          WHERE tenant_id = ? AND level = ? AND name_normalized = ? AND status = 'active'
          LIMIT 1
        `)
        .get(this.tenantId, params.level, norm) as { name: string } | undefined;
      const aliasUnderOtherParent =
        underOtherParent ??
        (this.db
          .prepare(`
            SELECT n.name FROM taxonomy_aliases a
            JOIN taxonomy_nodes n ON n.tenant_id = a.tenant_id AND n.id = a.target_node_id
            WHERE a.tenant_id = ? AND a.status = 'active' AND a.alias_normalized = ?
              AND n.level = ? AND n.status = 'active'
            LIMIT 1
          `)
          .get(this.tenantId, norm, params.level) as { name: string } | undefined);
      if (aliasUnderOtherParent) {
        throw new HttpError(
          409,
          `Несовместимая пара таксономии: ${levelRu.toLowerCase()} «${rawLabel}» не принадлежит выбранному родительскому разделу`,
        );
      }
    }

    throw new HttpError(
      400,
      `${levelRu} «${rawLabel}» не найдена в справочнике таксономии. Сначала добавьте её в справочник.`,
    );
  }

  private buildDocumentProductSnapshot(product: ProductRow, capturedAt: string): DocumentProductSnapshot {
    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      unit: 'шт',
      category: product.category || null,
      subcategory: product.subcategory || null,
      subgroup: product.subgroup || null,
      productVersion: product.version,
      capturedAt,
      source: 'document_create',
    };
  }

  private productRowToVersionSnapshot(row: ProductRow): ProductVersionSnapshot {
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      category: row.category,
      subcategory: row.subcategory,
      subgroup: row.subgroup,
      categoryId: row.category_id ?? null,
      subcategoryId: row.subcategory_id ?? null,
      subgroupId: row.subgroup_id ?? null,
      minStock: Number(row.min_stock ?? 0),
      saleState: row.sale_state === 'not_for_sale' ? 'not_for_sale' : 'sellable',
      isArchived: row.is_archived === 1,
      pricesUsd: {
        stop: row.price_stop_usd,
        partner: row.price_partner_usd,
        wholesale: row.price_wholesale_usd,
        retail: row.price_retail_usd,
        site: row.price_site_usd,
      },
      version: row.version,
    };
  }

  private computeTypedProductDiff(
    before: ProductVersionSnapshot | null,
    after: ProductVersionSnapshot,
  ): ProductVersionFieldDiff[] {
    if (!before) return [];
    const diff: ProductVersionFieldDiff[] = [];
    const pushIfChanged = (
      field: string,
      label: string,
      prev: string | number | boolean | null,
      next: string | number | boolean | null,
    ) => {
      if (prev !== next) {
        diff.push({ field, label, before: prev, after: next });
      }
    };
    pushIfChanged('sku', 'Артикул', before.sku, after.sku);
    pushIfChanged('name', 'Наименование', before.name, after.name);
    pushIfChanged('category', 'Раздел', before.category, after.category);
    pushIfChanged('subcategory', 'Подраздел', before.subcategory, after.subcategory);
    pushIfChanged('subgroup', 'Подгруппа', before.subgroup, after.subgroup);
    pushIfChanged('categoryId', 'ID раздела', before.categoryId, after.categoryId);
    pushIfChanged('subcategoryId', 'ID подраздела', before.subcategoryId, after.subcategoryId);
    pushIfChanged('subgroupId', 'ID подгруппы', before.subgroupId, after.subgroupId);
    pushIfChanged('minStock', 'Мин. остаток', before.minStock, after.minStock);
    pushIfChanged('saleState', 'Статус продаж', before.saleState, after.saleState);
    pushIfChanged('isArchived', 'В архиве', before.isArchived, after.isArchived);
    pushIfChanged('pricesUsd.stop', 'Стоп $', before.pricesUsd.stop, after.pricesUsd.stop);
    pushIfChanged('pricesUsd.partner', 'Партнер $', before.pricesUsd.partner, after.pricesUsd.partner);
    pushIfChanged('pricesUsd.wholesale', 'Опт $', before.pricesUsd.wholesale, after.pricesUsd.wholesale);
    pushIfChanged('pricesUsd.retail', 'Розница $', before.pricesUsd.retail, after.pricesUsd.retail);
    pushIfChanged('pricesUsd.site', 'Сайт $', before.pricesUsd.site, after.pricesUsd.site);
    return diff;
  }

  private recordProductVersionEvent(params: {
    productId: string;
    beforeVersion: number | null;
    afterVersion: number;
    eventType: ProductVersionEventType;
    source: string;
    reason?: string;
    actorId?: string | null;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
    correlationId?: string | null;
    batchId?: string | null;
    compensatesEventId?: string | null;
    beforeSnapshot: ProductVersionSnapshot | null;
    afterSnapshot: ProductVersionSnapshot;
    occurredAt?: string;
  }): ProductVersionRecord {
    const versionEventId = `pver-${crypto.randomUUID()}`;
    const occurredAt = params.occurredAt ?? new Date().toISOString();
    const diff = this.computeTypedProductDiff(params.beforeSnapshot, params.afterSnapshot);
    const reason = (params.reason ?? '').trim();

    this.db
      .prepare(`
        INSERT INTO product_versions (
          version_event_id, tenant_id, product_id, before_version, after_version,
          event_type, source, reason, actor_id, actor_name, actor_role,
          impersonated_by, correlation_id, batch_id, compensates_event_id,
          before_snapshot_json, after_snapshot_json, diff_json, occurred_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        versionEventId,
        this.tenantId,
        params.productId,
        params.beforeVersion,
        params.afterVersion,
        params.eventType,
        params.source,
        reason,
        params.actorId ?? null,
        params.actorName,
        params.actorRole,
        params.impersonatedBy ?? null,
        params.correlationId ?? null,
        params.batchId ?? null,
        params.compensatesEventId ?? null,
        params.beforeSnapshot ? JSON.stringify(params.beforeSnapshot) : null,
        JSON.stringify(params.afterSnapshot),
        JSON.stringify(diff),
        occurredAt,
      );

    return {
      versionEventId,
      productId: params.productId,
      beforeVersion: params.beforeVersion,
      afterVersion: params.afterVersion,
      eventType: params.eventType,
      source: params.source,
      reason,
      actorId: params.actorId ?? null,
      actorName: params.actorName,
      actorRole: params.actorRole,
      impersonatedBy: params.impersonatedBy ?? null,
      correlationId: params.correlationId ?? null,
      batchId: params.batchId ?? null,
      compensatesEventId: params.compensatesEventId ?? null,
      beforeSnapshot: params.beforeSnapshot,
      afterSnapshot: params.afterSnapshot,
      diff,
      occurredAt,
    };
  }

  private rowToProductVersionRecord(row: {
    version_event_id: string;
    product_id: string;
    before_version: number | null;
    after_version: number;
    event_type: string;
    source: string;
    reason: string;
    actor_id: string | null;
    actor_name: string;
    actor_role: string;
    impersonated_by: string | null;
    correlation_id: string | null;
    batch_id: string | null;
    compensates_event_id: string | null;
    before_snapshot_json: string | null;
    after_snapshot_json: string;
    diff_json: string;
    occurred_at: string;
  }): ProductVersionRecord {
    return {
      versionEventId: row.version_event_id,
      productId: row.product_id,
      beforeVersion: row.before_version,
      afterVersion: row.after_version,
      eventType: row.event_type as ProductVersionEventType,
      source: row.source,
      reason: row.reason,
      actorId: row.actor_id,
      actorName: row.actor_name,
      actorRole: row.actor_role as RoleId,
      impersonatedBy: row.impersonated_by,
      correlationId: row.correlation_id,
      batchId: row.batch_id,
      compensatesEventId: row.compensates_event_id,
      beforeSnapshot: row.before_snapshot_json
        ? (JSON.parse(row.before_snapshot_json) as ProductVersionSnapshot)
        : null,
      afterSnapshot: JSON.parse(row.after_snapshot_json) as ProductVersionSnapshot,
      diff: JSON.parse(row.diff_json || '[]') as ProductVersionFieldDiff[],
      occurredAt: row.occurred_at,
    };
  }

  getProductHistory(params: {
    productId: string;
    from?: string;
    to?: string;
    actorId?: string;
    source?: string;
    page?: number;
    limit?: number;
  }): PaginatedResult<ProductVersionRecord> {
    this.requireProductAnyStatus(params.productId);
    const limit = Math.min(200, Math.max(1, Math.round(params.limit ?? 50)));
    const requestedPage = Math.max(1, Math.round(params.page ?? 1));

    const where: string[] = ['tenant_id = ?', 'product_id = ?'];
    const sqlParams: unknown[] = [this.tenantId, params.productId];
    if (params.from && params.from.trim()) {
      where.push('occurred_at >= ?');
      sqlParams.push(params.from.trim());
    }
    if (params.to && params.to.trim()) {
      where.push('occurred_at <= ?');
      sqlParams.push(params.to.trim());
    }
    if (params.actorId && params.actorId.trim()) {
      where.push('actor_id = ?');
      sqlParams.push(params.actorId.trim());
    }
    if (params.source && params.source.trim()) {
      where.push('source = ?');
      sqlParams.push(params.source.trim());
    }

    const whereClause = where.join(' AND ');
    const total = (
      this.db
        .prepare(`SELECT COUNT(*) AS c FROM product_versions WHERE ${whereClause}`)
        .get(...sqlParams) as { c: number }
    ).c;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const rows = this.db
      .prepare(`
        SELECT * FROM product_versions
        WHERE ${whereClause}
        ORDER BY occurred_at DESC, rowid DESC
        LIMIT ? OFFSET ?
      `)
      .all(...sqlParams, limit, offset) as Parameters<WarehouseStore['rowToProductVersionRecord']>[0][];

    return {
      items: rows.map((r) => this.rowToProductVersionRecord(r)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  compareProductVersions(params: {
    productId: string;
    fromVersion: number;
    toVersion: number;
  }): ProductVersionDiffResult {
    this.requireProductAnyStatus(params.productId);
    const fromV = Math.round(Number(params.fromVersion));
    const toV = Math.round(Number(params.toVersion));
    if (!Number.isFinite(fromV) || fromV < 1 || !Number.isFinite(toV) || toV < 1) {
      throw new HttpError(400, 'Укажите корректные положительные номера версий fromVersion и toVersion');
    }

    const fromRow = this.db
      .prepare(`
        SELECT * FROM product_versions
        WHERE tenant_id = ? AND product_id = ? AND after_version = ? AND event_type != 'compensation'
        ORDER BY rowid DESC LIMIT 1
      `)
      .get(this.tenantId, params.productId, fromV) as
      | Parameters<WarehouseStore['rowToProductVersionRecord']>[0]
      | undefined;
    const toRow = this.db
      .prepare(`
        SELECT * FROM product_versions
        WHERE tenant_id = ? AND product_id = ? AND after_version = ? AND event_type != 'compensation'
        ORDER BY rowid DESC LIMIT 1
      `)
      .get(this.tenantId, params.productId, toV) as
      | Parameters<WarehouseStore['rowToProductVersionRecord']>[0]
      | undefined;

    if (!fromRow || !toRow) {
      throw new HttpError(
        404,
        `Недостаточно исторических снимков для сравнения версий ${fromV} и ${toV}`,
      );
    }

    const fromRec = this.rowToProductVersionRecord(fromRow);
    const toRec = this.rowToProductVersionRecord(toRow);
    return {
      productId: params.productId,
      fromVersion: fromV,
      toVersion: toV,
      fromEventId: fromRec.versionEventId,
      toEventId: toRec.versionEventId,
      fromSnapshot: fromRec.afterSnapshot,
      toSnapshot: toRec.afterSnapshot,
      diff: this.computeTypedProductDiff(fromRec.afterSnapshot, toRec.afterSnapshot),
    };
  }

  reconstructProductVersion(params: {
    productId: string;
    version?: number;
    at?: string;
  }): ProductVersionReconstructionResult {
    this.requireProductAnyStatus(params.productId);
    const hasVersion = params.version !== undefined && Number.isFinite(Number(params.version));
    const hasAt = typeof params.at === 'string' && params.at.trim().length > 0;
    if (!hasVersion && !hasAt) {
      throw new HttpError(400, 'Укажите параметр version или at (ISO-дата) для восстановления состояния');
    }

    const requestedVersion = hasVersion ? Math.round(Number(params.version)) : null;
    const requestedAt = hasAt ? params.at!.trim() : null;

    const rows = this.db
      .prepare(`
        SELECT * FROM product_versions
        WHERE tenant_id = ? AND product_id = ? AND event_type != 'compensation'
        ORDER BY occurred_at ASC, rowid ASC
      `)
      .all(this.tenantId, params.productId) as Parameters<WarehouseStore['rowToProductVersionRecord']>[0][];

    if (rows.length === 0) {
      return {
        productId: params.productId,
        requestedVersion,
        requestedAt,
        completeness: 'incomplete',
        source: null,
        matchedEventId: null,
        matchedVersion: null,
        occurredAt: null,
        message: 'История версий товара отсутствует; достоверное восстановление невозможно (текущая карточка не подставляется).',
        snapshot: null,
      };
    }

    if (requestedVersion !== null) {
      const exact = rows.filter((r) => r.after_version === requestedVersion).at(-1);
      if (!exact) {
        return {
          productId: params.productId,
          requestedVersion,
          requestedAt,
          completeness: 'incomplete',
          source: null,
          matchedEventId: null,
          matchedVersion: null,
          occurredAt: null,
          message: `Снимок версии v${requestedVersion} отсутствует в истории; достоверное восстановление невозможно (текущая карточка не подставляется).`,
          snapshot: null,
        };
      }
      const rec = this.rowToProductVersionRecord(exact);
      return {
        productId: params.productId,
        requestedVersion,
        requestedAt,
        completeness: 'complete',
        source: rec.source,
        matchedEventId: rec.versionEventId,
        matchedVersion: rec.afterVersion,
        occurredAt: rec.occurredAt,
        message: `Состояние товара достоверно восстановлено на версию v${rec.afterVersion} (источник: ${rec.source}).`,
        snapshot: rec.afterSnapshot,
      };
    }

    // Reconstruct at timestamp `requestedAt`
    const atMs = Date.parse(requestedAt!);
    if (!Number.isFinite(atMs)) {
      throw new HttpError(400, 'Некорректный формат даты at (ожидается ISO 8601)');
    }
    let matched: Parameters<WarehouseStore['rowToProductVersionRecord']>[0] | null = null;
    for (const row of rows) {
      const rowMs = Date.parse(row.occurred_at);
      if (Number.isFinite(rowMs) && rowMs <= atMs) {
        matched = row;
      }
    }
    if (!matched) {
      return {
        productId: params.productId,
        requestedVersion,
        requestedAt,
        completeness: 'incomplete',
        source: null,
        matchedEventId: null,
        matchedVersion: null,
        occurredAt: null,
        message: `На дату ${requestedAt} отсутствуют зафиксированные снимки/события товара; достоверное восстановление невозможно (текущая карточка не подставляется).`,
        snapshot: null,
      };
    }
    const rec = this.rowToProductVersionRecord(matched);
    return {
      productId: params.productId,
      requestedVersion,
      requestedAt,
      completeness: 'complete',
      source: rec.source,
      matchedEventId: rec.versionEventId,
      matchedVersion: rec.afterVersion,
      occurredAt: rec.occurredAt,
      message: `Состояние товара достоверно восстановлено на ${requestedAt} по версии v${rec.afterVersion} (источник: ${rec.source}).`,
      snapshot: rec.afterSnapshot,
    };
  }

  recordCompensatingProductVersionEvent(params: {
    productId: string;
    compensatesEventId: string;
    reason: string;
    correlationId?: string | null;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): ProductVersionRecord {
    const cleanReason = params.reason.trim();
    if (!cleanReason) {
      throw new HttpError(400, 'Укажите причину компенсирующего события');
    }
    const tx = this.db.transaction((): ProductVersionRecord => {
      const product = this.requireProductAnyStatus(params.productId);
      const original = this.db
        .prepare('SELECT version_event_id FROM product_versions WHERE tenant_id = ? AND product_id = ? AND version_event_id = ?')
        .get(this.tenantId, product.id, params.compensatesEventId) as { version_event_id: string } | undefined;
      if (!original) {
        throw new HttpError(404, 'Исходное событие истории версии не найдено');
      }

      const currentSnap = this.productRowToVersionSnapshot(product);
      const record = this.recordProductVersionEvent({
        productId: product.id,
        beforeVersion: product.version,
        afterVersion: product.version,
        eventType: 'compensation',
        source: 'compensation',
        reason: cleanReason,
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        correlationId: params.correlationId ?? null,
        compensatesEventId: original.version_event_id,
        beforeSnapshot: currentSnap,
        afterSnapshot: currentSnap,
      });

      this.addLedger({
        action: 'price_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: product.id,
        sku: product.sku,
        quantityDelta: null,
        details: `Компенсирующая запись истории версии (${original.version_event_id}): ${cleanReason}`,
      });

      return record;
    });

    return tx.immediate();
  }

  updateProduct(params: {
    productId: string;
    name?: string;
    sku?: string;
    category?: string | null;
    subgroup?: string | null;
    subcategory?: string | null;
    categoryId?: string | null;
    subcategoryId?: string | null;
    subgroupId?: string | null;
    minStock?: number;
    saleState?: ProductSaleState;
    expectedVersion?: number;
    pricesUsd?: ProductPricesUsd;
    source?: string;
    reason?: string;
    correlationId?: string | null;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Product {
    const tx = this.db.transaction((): Product => {
      const product = this.requireProductAnyStatus(params.productId);
      if (product.is_archived === 1) {
        throw new HttpError(409, 'Позиция находится в архиве. Сначала восстановите её из архива');
      }
      if (params.expectedVersion !== undefined && params.expectedVersion !== product.version) {
        throw new HttpError(409, 'Конфликт версий: карточка товара была изменена другим пользователем');
      }

      const name = params.name !== undefined && params.name.trim() ? params.name.trim() : product.name;
      const sku = params.sku !== undefined && params.sku.trim() ? params.sku.trim() : product.sku;

      // --- Controlled taxonomy resolution with PRESERVE / CLEAR / INVALID semantics (AC-CR-PRD-012 + D008) ---
      // 1. Category (required — cannot be empty or cleared)
      if (
        params.categoryId === null ||
        this.isTaxonomyClearSentinel(params.category) ||
        (typeof params.category === 'string' && params.category.trim() === '') ||
        (typeof params.categoryId === 'string' && params.categoryId.trim() === '')
      ) {
        throw new HttpError(400, 'Категория обязательна и не может быть пустой или очищена');
      }

      const categoryProvided = params.categoryId !== undefined || params.category !== undefined;
      let categoryNode: TaxonomyNodeRow | null = null;
      let category = product.category;
      let categoryId: string | null = product.category_id ?? null;

      if (categoryProvided) {
        const isUnchangedCategoryLabel =
          params.categoryId === undefined &&
          typeof params.category === 'string' &&
          normalizeTaxonomyLabel(params.category) === normalizeTaxonomyLabel(product.category) &&
          product.category_id !== null;
        if (isUnchangedCategoryLabel) {
          categoryNode = this.getTaxonomyNodeRow(product.category_id!) ?? null;
          category = categoryNode?.name ?? product.category;
          categoryId = categoryNode?.id ?? product.category_id;
        } else {
          categoryNode = this.resolveStrictActiveTaxonomyNode({
            level: 'category',
            parentId: null,
            id: params.categoryId ?? undefined,
            label: typeof params.category === 'string' ? params.category : undefined,
          });
          category = categoryNode.name;
          categoryId = categoryNode.id;
        }
      } else if (categoryId) {
        categoryNode = this.getTaxonomyNodeRow(categoryId) ?? null;
      }

      const categoryChanged =
        (categoryId !== (product.category_id ?? null)) ||
        normalizeTaxonomyLabel(category) !== normalizeTaxonomyLabel(product.category);

      // 2. Subcategory (optional; undefined = PRESERVE, null/__CLEAR__ = CLEAR)
      if (typeof params.subcategoryId === 'string' && params.subcategoryId.trim() === '') {
        throw new HttpError(400, `Пустой идентификатор подкатегории запрещён. Передайте null или ${TAXONOMY_CLEAR_TOKEN} для явной очистки.`);
      }
      const subcatExplicitClear =
        params.subcategoryId === null || this.isTaxonomyClearSentinel(params.subcategory);
      const subcatEmptyString =
        !subcatExplicitClear &&
        params.subcategoryId === undefined &&
        typeof params.subcategory === 'string' &&
        params.subcategory.trim() === '';
      if (subcatEmptyString && product.subcategory.trim() !== '') {
        throw new HttpError(
          400,
          `Пустая строка для подкатегории запрещена при сохранённом значении «${product.subcategory}». Передайте null или ${TAXONOMY_CLEAR_TOKEN} для явной очистки.`,
        );
      }
      const subcatProvided =
        subcatExplicitClear ||
        params.subcategoryId !== undefined ||
        (typeof params.subcategory === 'string' && params.subcategory.trim() !== '');

      let subcategory = product.subcategory;
      let subcategoryId: string | null = product.subcategory_id ?? null;

      if (subcatExplicitClear) {
        subcategory = '';
        subcategoryId = null;
      } else if (subcatProvided) {
        if (!categoryId) {
          throw new HttpError(400, 'Невозможно задать подкатегорию без активной категории из справочника');
        }
        const isUnchangedSubcat =
          !categoryChanged &&
          params.subcategoryId === undefined &&
          typeof params.subcategory === 'string' &&
          normalizeTaxonomyLabel(params.subcategory) === normalizeTaxonomyLabel(product.subcategory) &&
          product.subcategory_id !== null;
        if (isUnchangedSubcat) {
          const existingSc = this.getTaxonomyNodeRow(product.subcategory_id!);
          subcategory = existingSc?.name ?? product.subcategory;
          subcategoryId = existingSc?.id ?? product.subcategory_id;
        } else {
          const scNode = this.resolveStrictActiveTaxonomyNode({
            level: 'subcategory',
            parentId: categoryId,
            id: params.subcategoryId ?? undefined,
            label: typeof params.subcategory === 'string' ? params.subcategory : undefined,
          });
          subcategory = scNode.name;
          subcategoryId = scNode.id;
        }
      } else if (categoryChanged && (product.subcategory_id !== null || product.subcategory.trim() !== '')) {
        // Preserved subcategory must remain compatible with the newly selected category; never silently wipe it!
        const preservedSc = product.subcategory_id ? this.getTaxonomyNodeRow(product.subcategory_id) : undefined;
        if (!preservedSc || preservedSc.parent_id !== categoryId) {
          throw new HttpError(
            409,
            `Категория «${category}» несовместима с текущей подкатегорией «${product.subcategory}». Выберите совместимую подкатегорию или явно очистите её (${TAXONOMY_CLEAR_TOKEN}/null).`,
          );
        }
      }

      const subcategoryChanged =
        (subcategoryId !== (product.subcategory_id ?? null)) ||
        normalizeTaxonomyLabel(subcategory) !== normalizeTaxonomyLabel(product.subcategory);

      // 3. Subgroup (optional child of subcategory; undefined = PRESERVE, null/__CLEAR__ = CLEAR)
      if (typeof params.subgroupId === 'string' && params.subgroupId.trim() === '') {
        throw new HttpError(400, `Пустой идентификатор подгруппы запрещён. Передайте null или ${TAXONOMY_CLEAR_TOKEN} для явной очистки.`);
      }
      const subgroupExplicitClear =
        params.subgroupId === null || this.isTaxonomyClearSentinel(params.subgroup);
      const subgroupEmptyString =
        !subgroupExplicitClear &&
        params.subgroupId === undefined &&
        typeof params.subgroup === 'string' &&
        params.subgroup.trim() === '';
      if (subgroupEmptyString && product.subgroup.trim() !== '') {
        throw new HttpError(
          400,
          `Пустая строка для подгруппы запрещена при сохранённом значении «${product.subgroup}». Передайте null или ${TAXONOMY_CLEAR_TOKEN} для явной очистки.`,
        );
      }
      const subgroupProvided =
        subgroupExplicitClear ||
        params.subgroupId !== undefined ||
        (typeof params.subgroup === 'string' && params.subgroup.trim() !== '');

      let subgroup = product.subgroup;
      let subgroupId: string | null = product.subgroup_id ?? null;

      if (subgroupExplicitClear) {
        subgroup = '';
        subgroupId = null;
      } else if (subgroupProvided) {
        if (!subcategoryId) {
          throw new HttpError(409, 'Невозможно задать подгруппу без выбранной подкатегории');
        }
        const isUnchangedSubgroup =
          !categoryChanged &&
          !subcategoryChanged &&
          params.subgroupId === undefined &&
          typeof params.subgroup === 'string' &&
          normalizeTaxonomyLabel(params.subgroup) === normalizeTaxonomyLabel(product.subgroup) &&
          product.subgroup_id !== null;
        if (isUnchangedSubgroup) {
          const existingSg = this.getTaxonomyNodeRow(product.subgroup_id!);
          subgroup = existingSg?.name ?? product.subgroup;
          subgroupId = existingSg?.id ?? product.subgroup_id;
        } else {
          const sgNode = this.resolveStrictActiveTaxonomyNode({
            level: 'subgroup',
            parentId: subcategoryId,
            id: params.subgroupId ?? undefined,
            label: params.subgroup ?? undefined,
          });
          subgroup = sgNode.name;
          subgroupId = sgNode.id;
        }
      } else if (product.subgroup_id !== null || product.subgroup.trim() !== '') {
        // Preserved subgroup must remain compatible with the resulting subcategory; never silently clear it!
        if (!subcategoryId) {
          throw new HttpError(
            409,
            `Нельзя очистить подкатегорию при заполненной подгруппе «${product.subgroup}». Явно очистите подгруппу (${TAXONOMY_CLEAR_TOKEN}/null).`,
          );
        }
        if (categoryChanged || subcategoryChanged) {
          const preservedSg = product.subgroup_id ? this.getTaxonomyNodeRow(product.subgroup_id) : undefined;
          if (!preservedSg || preservedSg.parent_id !== subcategoryId) {
            throw new HttpError(
              409,
              `Подкатегория «${subcategory}» несовместима с текущей подгруппой «${product.subgroup}». Выберите совместимую подгруппу или явно очистите её (${TAXONOMY_CLEAR_TOKEN}/null).`,
            );
          }
        }
      }

      const prevMinStock = Number(product.min_stock ?? 0);
      const minStock =
        params.minStock !== undefined && Number.isFinite(params.minStock)
          ? Math.max(0, Math.round(params.minStock))
          : prevMinStock;
      const prevSaleState: ProductSaleState =
        product.sale_state === 'not_for_sale' ? 'not_for_sale' : 'sellable';
      const saleState = this.parseSaleState(params.saleState, prevSaleState);

      const prices = params.pricesUsd
        ? {
            stop: sanitizePrice(params.pricesUsd.stop),
            partner: sanitizePrice(params.pricesUsd.partner),
            wholesale: sanitizePrice(params.pricesUsd.wholesale),
            retail: sanitizePrice(params.pricesUsd.retail),
            site: sanitizePrice(params.pricesUsd.site),
          }
        : {
            stop: product.price_stop_usd,
            partner: product.price_partner_usd,
            wholesale: product.price_wholesale_usd,
            retail: product.price_retail_usd,
            site: product.price_site_usd,
          };

      const skuNorm = this.assertUniqueTenantSku(sku, params.productId);

      const changes: AuditFieldDiff[] = [];
      if (sku !== product.sku) {
        changes.push({ field: 'sku', label: 'Артикул', before: product.sku, after: sku });
      }
      if (name !== product.name) {
        changes.push({ field: 'name', label: 'Наименование', before: product.name, after: name });
      }
      if (category !== product.category) {
        changes.push({ field: 'category', label: 'Раздел', before: product.category, after: category });
      }
      if (subcategory !== product.subcategory) {
        changes.push({
          field: 'subcategory',
          label: 'Подраздел',
          before: product.subcategory || '—',
          after: subcategory || '—',
        });
      }
      if (subgroup !== product.subgroup) {
        changes.push({
          field: 'subgroup',
          label: 'Подгруппа',
          before: product.subgroup || '—',
          after: subgroup || '—',
        });
      }
      if (minStock !== prevMinStock) {
        changes.push({
          field: 'minStock',
          label: 'Мин. остаток',
          before: `${prevMinStock} шт.`,
          after: `${minStock} шт.`,
        });
      }
      if (saleState !== prevSaleState) {
        changes.push({
          field: 'saleState',
          label: 'Статус продаж',
          before: prevSaleState === 'not_for_sale' ? 'Выведен из продажи' : 'В продаже',
          after: saleState === 'not_for_sale' ? 'Выведен из продажи' : 'В продаже',
        });
      }

      const tierChecks: Array<{
        field: string;
        label: string;
        prev: number | null;
        next: number | null;
      }> = [
        { field: 'stop', label: 'Стоп $', prev: product.price_stop_usd, next: prices.stop },
        { field: 'partner', label: 'Партнер $', prev: product.price_partner_usd, next: prices.partner },
        { field: 'wholesale', label: 'Опт $', prev: product.price_wholesale_usd, next: prices.wholesale },
        { field: 'retail', label: 'Розница $', prev: product.price_retail_usd, next: prices.retail },
        { field: 'site', label: 'Сайт $', prev: product.price_site_usd, next: prices.site },
      ];
      for (const tc of tierChecks) {
        if (tc.prev !== tc.next) {
          changes.push({
            field: tc.field,
            label: tc.label,
            before: formatAuditPrice(tc.prev),
            after: formatAuditPrice(tc.next),
          });
        }
      }

      const beforeSnapshot = this.productRowToVersionSnapshot(product);
      const taxonomyIdsChanged =
        (categoryId ?? null) !== (product.category_id ?? null) ||
        (subcategoryId ?? null) !== (product.subcategory_id ?? null) ||
        (subgroupId ?? null) !== (product.subgroup_id ?? null);

      // AC-CR-PRD-005: no-op update must NOT create a spurious version or false diff.
      if (changes.length === 0 && !taxonomyIdsChanged) {
        return this.assembleProductById(params.productId, false)!;
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE products
          SET sku = ?, sku_normalized = ?, name = ?,
              category = ?, subgroup = ?, subcategory = ?,
              category_id = ?, subcategory_id = ?, subgroup_id = ?,
              price_stop_usd = ?, price_partner_usd = ?, price_wholesale_usd = ?, price_retail_usd = ?, price_site_usd = ?,
              min_stock = ?, sale_state = ?, updated_at = ?, version = version + 1
          WHERE tenant_id = ? AND id = ?
        `)
        .run(
          sku, skuNorm, name,
          category, subgroup, subcategory,
          categoryId, subcategoryId, subgroupId,
          prices.stop, prices.partner, prices.wholesale, prices.retail, prices.site,
          minStock, saleState, nowIso, this.tenantId, params.productId,
        );

      const updatedRow = this.requireProductAnyStatus(params.productId);
      const afterSnapshot = this.productRowToVersionSnapshot(updatedRow);
      this.recordProductVersionEvent({
        productId: params.productId,
        beforeVersion: product.version,
        afterVersion: updatedRow.version,
        eventType: 'update',
        source: (params.source ?? 'api').trim() || 'api',
        reason: params.reason,
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        correlationId: params.correlationId ?? null,
        beforeSnapshot,
        afterSnapshot,
        occurredAt: nowIso,
      });

      const details =
        changes.length > 0
          ? `Изменения: ${changes.map((c) => `${c.label} (${c.before} → ${c.after})`).join(', ')}`
          : 'Обновлены ссылки таксономии карточки';

      this.addLedger({
        action: 'price_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: params.productId,
        sku,
        quantityDelta: null,
        details,
        changes,
      });

      return this.assembleProductById(params.productId, false)!;
    });

    try {
      return tx.immediate();
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
        throw new HttpError(409, 'Конфликт уникальности артикула в каталоге компании');
      }
      throw err;
    }
  }

  createProduct(params: {
    sku: string;
    name: string;
    category?: string;
    subgroup?: string;
    subcategory?: string;
    categoryId?: string;
    subcategoryId?: string;
    subgroupId?: string;
    minStock?: number;
    saleState?: ProductSaleState;
    pricesUsd: ProductPricesUsd;
    initialStock: Record<WarehouseId, number>;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Product {
    const trimmedSku = params.sku.trim();
    const trimmedName = params.name.trim();
    if (!trimmedSku || !trimmedName) {
      throw new HttpError(400, 'Артикул и номенклатура обязательны');
    }
    const saleState = this.parseSaleState(params.saleState, 'sellable');

    const tx = this.db.transaction((): Product => {
      const nowIso = new Date().toISOString();
      const id = `prd-${crypto.randomUUID()}`;
      const minStock =
        params.minStock !== undefined && Number.isFinite(params.minStock)
          ? Math.max(0, Math.round(params.minStock))
          : 0;
      const skuNorm = this.assertUniqueTenantSku(trimmedSku);

      // Strict controlled taxonomy resolution (D008 Variant B)
      const catNode = this.resolveStrictActiveTaxonomyNode({
        level: 'category',
        parentId: null,
        id: params.categoryId,
        label: params.category ?? (params.categoryId ? undefined : 'Трансиверы'),
      });

      const hasSubcat =
        Boolean(params.subcategoryId && params.subcategoryId.trim()) ||
        Boolean(params.subcategory && params.subcategory.trim() && params.subcategory.trim() !== TAXONOMY_CLEAR_TOKEN);
      const subcatNode = hasSubcat
        ? this.resolveStrictActiveTaxonomyNode({
            level: 'subcategory',
            parentId: catNode.id,
            id: params.subcategoryId,
            label: params.subcategory,
          })
        : null;

      const hasSubgroup =
        Boolean(params.subgroupId && params.subgroupId.trim()) ||
        Boolean(params.subgroup && params.subgroup.trim() && params.subgroup.trim() !== TAXONOMY_CLEAR_TOKEN);
      if (hasSubgroup && !subcatNode) {
        throw new HttpError(400, 'Невозможно задать подгруппу без выбранной подкатегории');
      }
      const subgroupNode = hasSubgroup && subcatNode
        ? this.resolveStrictActiveTaxonomyNode({
            level: 'subgroup',
            parentId: subcatNode.id,
            id: params.subgroupId,
            label: params.subgroup,
          })
        : null;

      this.db
        .prepare(`
          INSERT INTO products (id, tenant_id, sku, sku_normalized, name,
            category, subgroup, subcategory, category_id, subcategory_id, subgroup_id,
            price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
            min_stock, is_archived, sale_state, version, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?)
        `)
        .run(
          id, this.tenantId, trimmedSku, skuNorm, trimmedName,
          catNode.name, subgroupNode?.name ?? '', subcatNode?.name ?? '',
          catNode.id, subcatNode?.id ?? null, subgroupNode?.id ?? null,
          sanitizePrice(params.pricesUsd.stop), sanitizePrice(params.pricesUsd.partner),
          sanitizePrice(params.pricesUsd.wholesale), sanitizePrice(params.pricesUsd.retail),
          sanitizePrice(params.pricesUsd.site), minStock, saleState, nowIso,
        );

      const warehouses = this.getWarehouses();
      const insertStock = this.db.prepare(
        'INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, 0, 0)',
      );
      let totalStock = 0;
      for (const w of warehouses) {
        const initial = Math.max(0, Math.round(Number(params.initialStock[w.id as WarehouseId] ?? 0)));
        totalStock += initial;
        insertStock.run(this.tenantId, id, w.id, initial);
      }

      const createdRow = this.requireProductAnyStatus(id);
      this.recordProductVersionEvent({
        productId: id,
        beforeVersion: null,
        afterVersion: createdRow.version,
        eventType: 'create',
        source: 'api',
        reason: 'Создание карточки товара',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        beforeSnapshot: null,
        afterSnapshot: this.productRowToVersionSnapshot(createdRow),
        occurredAt: nowIso,
      });

      this.addLedger({
        action: 'product_create',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: id,
        sku: trimmedSku,
        quantityDelta: totalStock,
        details: `Добавлена новая позиция ${trimmedSku} (${trimmedName})`,
      });

      return this.assembleProductById(id, false)!;
    });

    try {
      return tx.immediate();
    } catch (err) {
      if (err instanceof Error && /UNIQUE constraint failed/i.test(err.message)) {
        throw new HttpError(409, `Позиция с артикулом «${trimmedSku}» уже существует`);
      }
      throw err;
    }
  }

  archiveProduct(params: {
    productId: string;
    reason?: string;
    expectedVersion?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Product {
    const tx = this.db.transaction((): Product => {
      const product = this.requireProductAnyStatus(params.productId);
      if (product.is_archived === 1) {
        throw new HttpError(409, 'Позиция уже находится в архиве');
      }
      if (params.expectedVersion !== undefined && params.expectedVersion !== product.version) {
        throw new HttpError(409, 'Конфликт версий: карточка товара была изменена другим пользователем');
      }

      const activeReserves = (
        this.db
          .prepare("SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = ? AND product_id = ? AND status = 'active'")
          .get(this.tenantId, product.id) as { c: number }
      ).c;
      if (activeReserves > 0) {
        throw new HttpError(
          409,
          `Нельзя архивировать позицию: есть активные резервы (${activeReserves} шт.)`,
        );
      }

      const openTransfers = (
        this.db
          .prepare("SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = ? AND product_id = ? AND status = 'in_transit'")
          .get(this.tenantId, product.id) as { c: number }
      ).c;
      if (openTransfers > 0) {
        throw new HttpError(
          409,
          `Нельзя архивировать позицию: есть перемещения в пути (${openTransfers} шт.)`,
        );
      }

      const bucketTotals = this.db
        .prepare(`
          SELECT
            COALESCE(SUM(stock), 0) AS total_stock,
            COALESCE(SUM(transit), 0) AS total_transit,
            COALESCE(SUM(reserve), 0) AS total_reserve
          FROM stock_levels
          WHERE tenant_id = ? AND product_id = ?
        `)
        .get(this.tenantId, product.id) as {
          total_stock: number;
          total_transit: number;
          total_reserve: number;
        };
      if (bucketTotals.total_stock > 0 || bucketTotals.total_transit > 0 || bucketTotals.total_reserve > 0) {
        throw new HttpError(
          409,
          `Нельзя архивировать позицию с ненулевыми складскими остатками (остаток: ${bucketTotals.total_stock}, в пути: ${bucketTotals.total_transit}, в резерве: ${bucketTotals.total_reserve}). Выведите позицию из продажи и обнулите остатки перед архивацией.`,
        );
      }

      const productSkuNorm = product.sku_normalized || normalizeSku(product.sku);
      const openInboundRows = this.db
        .prepare("SELECT sku FROM inbound_transit_review_items WHERE tenant_id = ? AND status = 'requires_details'")
        .all(this.tenantId) as Array<{ sku: string }>;
      const openInboundCount = openInboundRows.filter((row) => normalizeSku(row.sku) === productSkuNorm).length;
      if (openInboundCount > 0) {
        throw new HttpError(
          409,
          `Нельзя архивировать позицию: есть незакрытые строки входящего транзита (${openInboundCount} шт.)`,
        );
      }

      const beforeSnapshot = this.productRowToVersionSnapshot(product);
      const nowIso = new Date().toISOString();
      const reason = (params.reason ?? '').trim() || null;
      this.db
        .prepare(`
          UPDATE products
          SET is_archived = 1,
              archived_at = ?,
              archived_by_membership_id = ?,
              archive_reason = ?,
              updated_at = ?,
              version = version + 1
          WHERE tenant_id = ? AND id = ? AND is_archived = 0
        `)
        .run(nowIso, params.actorId ?? null, reason, nowIso, this.tenantId, product.id);

      const archivedRow = this.requireProductAnyStatus(product.id);
      this.recordProductVersionEvent({
        productId: product.id,
        beforeVersion: product.version,
        afterVersion: archivedRow.version,
        eventType: 'archive',
        source: 'api',
        reason: reason ?? 'Архивация позиции',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        beforeSnapshot,
        afterSnapshot: this.productRowToVersionSnapshot(archivedRow),
        occurredAt: nowIso,
      });

      const changes: AuditFieldDiff[] = [
        { field: 'isArchived', label: 'Архив', before: 'Активна', after: 'В архиве' },
      ];
      if (reason) {
        changes.push({ field: 'archiveReason', label: 'Причина архивации', before: null, after: reason });
      }

      this.addLedger({
        action: 'product_archive',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: product.id,
        sku: product.sku,
        quantityDelta: null,
        details: reason
          ? `Позиция ${product.sku} (${product.name}) архивирована: ${reason}`
          : `Позиция ${product.sku} (${product.name}) архивирована из рабочего каталога`,
        changes,
      });

      return this.assembleProductById(product.id, true)!;
    });

    return tx.immediate();
  }

  restoreProduct(params: {
    productId: string;
    reason?: string;
    expectedVersion?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Product {
    const tx = this.db.transaction((): Product => {
      const product = this.requireProductAnyStatus(params.productId);
      if (product.is_archived !== 1) {
        throw new HttpError(409, 'Позиция уже активна и не находится в архиве');
      }
      if (params.expectedVersion !== undefined && params.expectedVersion !== product.version) {
        throw new HttpError(409, 'Конфликт версий: карточка товара была изменена другим пользователем');
      }

      const beforeSnapshot = this.productRowToVersionSnapshot(product);
      const skuNorm = this.assertUniqueTenantSku(product.sku, product.id);
      const nowIso = new Date().toISOString();
      const reason = (params.reason ?? '').trim() || null;

      this.db
        .prepare(`
          UPDATE products
          SET is_archived = 0,
              sku_normalized = ?,
              archived_at = NULL,
              archived_by_membership_id = NULL,
              archive_reason = NULL,
              restored_at = ?,
              restored_by_membership_id = ?,
              updated_at = ?,
              version = version + 1
          WHERE tenant_id = ? AND id = ? AND is_archived = 1
        `)
        .run(skuNorm, nowIso, params.actorId ?? null, nowIso, this.tenantId, product.id);

      const restoredRow = this.requireProductAnyStatus(product.id);
      this.recordProductVersionEvent({
        productId: product.id,
        beforeVersion: product.version,
        afterVersion: restoredRow.version,
        eventType: 'restore',
        source: 'api',
        reason: reason ?? 'Восстановление позиции из архива',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        beforeSnapshot,
        afterSnapshot: this.productRowToVersionSnapshot(restoredRow),
        occurredAt: nowIso,
      });

      // Ensure stock_levels exist for any warehouses added while the product was archived,
      // without touching or resetting any existing historical bucket rows.
      const warehouses = this.getWarehouses();
      const ensureStock = this.db.prepare(
        'INSERT OR IGNORE INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, 0, 0, 0)',
      );
      for (const w of warehouses) {
        ensureStock.run(this.tenantId, product.id, w.id);
      }

      const changes: AuditFieldDiff[] = [
        { field: 'isArchived', label: 'Архив', before: 'В архиве', after: 'Активна' },
      ];
      if (reason) {
        changes.push({ field: 'restoreReason', label: 'Причина восстановления', before: null, after: reason });
      }

      this.addLedger({
        action: 'product_restore',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: product.id,
        sku: product.sku,
        quantityDelta: null,
        details: reason
          ? `Позиция ${product.sku} (${product.name}) восстановлена из архива: ${reason}`
          : `Позиция ${product.sku} (${product.name}) восстановлена из архива`,
        changes,
      });

      return this.assembleProductById(product.id, false)!;
    });

    return tx.immediate();
  }

  deleteProduct(params: {
    productId: string;
    reason?: string;
    expectedVersion?: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): Product {
    return this.archiveProduct(params);
  }

  bulkAdjustPricesBatch(params: {
    category?: string;
    productIds?: string[];
    tiers: PriceTierKey[];
    percent: number;
    idempotencyKey?: string;
    reason?: string;
    correlationId?: string | null;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): BulkPriceAdjustResult {
    const pct = Number(params.percent);
    if (!Number.isFinite(pct) || pct === 0 || pct < -80 || pct > 300) {
      throw new HttpError(400, 'Процент изменения должен быть ненулевым и в пределах от -80% до +300%');
    }
    const validTierSet = new Set<PriceTierKey>(['stop', 'partner', 'wholesale', 'retail', 'site']);
    const tiers = Array.from(new Set(params.tiers)).filter((t) => validTierSet.has(t));
    if (tiers.length === 0) {
      throw new HttpError(400, 'Выберите хотя бы одну ценовую колонку');
    }

    const hasExplicitIds = params.productIds !== undefined;
    let normalizedIds: string[] = [];
    if (hasExplicitIds) {
      if (!Array.isArray(params.productIds) || params.productIds.length === 0) {
        throw new HttpError(400, 'Список productIds не может быть пустым');
      }
      const seen = new Set<string>();
      for (const rawId of params.productIds) {
        const cleanId = typeof rawId === 'string' ? rawId.trim() : '';
        if (!cleanId) {
          throw new HttpError(400, 'В списке productIds присутствует пустой идентификатор');
        }
        if (seen.has(cleanId)) {
          throw new HttpError(400, `В списке productIds обнаружен дубликат: ${cleanId}`);
        }
        seen.add(cleanId);
        normalizedIds.push(cleanId);
      }
    }

    const factor = 1 + pct / 100;
    const categoryFilter = (params.category ?? '').trim();
    const idempotencyKey = (params.idempotencyKey ?? '').trim() || null;
    const requestFingerprint = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          category: hasExplicitIds ? null : categoryFilter || 'all',
          productIds: hasExplicitIds ? normalizedIds : null,
          tiers: [...tiers].sort(),
          percent: pct,
        }),
      )
      .digest('hex');

    const tx = this.db.transaction((): BulkPriceAdjustResult => {
      if (idempotencyKey) {
        const existingBatch = this.db
          .prepare(`
            SELECT * FROM product_change_batches
            WHERE tenant_id = ? AND operation_type = 'bulk_price_update' AND idempotency_key = ?
          `)
          .get(this.tenantId, idempotencyKey) as
          | {
              batch_id: string;
              idempotency_key: string;
              request_fingerprint: string;
              requested_product_ids_json: string;
              affected_count: number;
              items_json: string;
            }
          | undefined;
        if (existingBatch) {
          if (existingBatch.request_fingerprint !== requestFingerprint) {
            throw new HttpError(
              409,
              'Ключ идемпотентности уже использован для пакетной переоценки с другими параметрами',
            );
          }
          return {
            batchId: existingBatch.batch_id,
            idempotencyKey: existingBatch.idempotency_key,
            replayed: true,
            requestedProductIds: JSON.parse(existingBatch.requested_product_ids_json) as string[],
            updatedCount: existingBatch.affected_count,
            items: JSON.parse(existingBatch.items_json) as BulkPriceBatchItemResult[],
          };
        }
      }

      let rows: ProductRow[];
      if (hasExplicitIds) {
        rows = [];
        for (const id of normalizedIds) {
          const row = this.db
            .prepare('SELECT * FROM products WHERE tenant_id = ? AND id = ?')
            .get(this.tenantId, id) as ProductRow | undefined;
          if (!row) {
            throw new HttpError(404, `Позиция ${id} не найдена в каталоге текущей компании`);
          }
          if (row.is_archived === 1) {
            throw new HttpError(409, `Позиция ${row.sku} (${id}) находится в архиве и не может быть переоценена`);
          }
          rows.push(row);
        }
      } else {
        rows = (
          categoryFilter && categoryFilter !== 'all'
            ? this.db
                .prepare('SELECT * FROM products WHERE tenant_id = ? AND is_archived = 0 AND category = ? ORDER BY rowid ASC')
                .all(this.tenantId, categoryFilter)
            : this.db
                .prepare('SELECT * FROM products WHERE tenant_id = ? AND is_archived = 0 ORDER BY rowid ASC')
                .all(this.tenantId)
        ) as ProductRow[];
        normalizedIds = rows.map((r) => r.id);
      }

      const batchId = `pbatch-${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const updateStmt = this.db.prepare(`
        UPDATE products SET
          price_stop_usd = ?, price_partner_usd = ?, price_wholesale_usd = ?,
          price_retail_usd = ?, price_site_usd = ?,
          updated_at = ?, version = version + 1
        WHERE tenant_id = ? AND id = ?
      `);

      let updatedCount = 0;
      const tierSet = new Set(tiers);
      const scale = (current: number | null, enabled: boolean): number | null => {
        if (!enabled || current === null) return current;
        return Math.max(0.01, Number((current * factor).toFixed(2)));
      };

      const items: BulkPriceBatchItemResult[] = [];
      const batchReason =
        (params.reason ?? '').trim() ||
        `Пакетная переоценка USD на ${pct > 0 ? `+${pct}` : pct}% (${tiers.join(', ')})`;

      for (const row of rows) {
        const beforeSnapshot = this.productRowToVersionSnapshot(row);
        const nextStop = scale(row.price_stop_usd, tierSet.has('stop'));
        const nextPartner = scale(row.price_partner_usd, tierSet.has('partner'));
        const nextWholesale = scale(row.price_wholesale_usd, tierSet.has('wholesale'));
        const nextRetail = scale(row.price_retail_usd, tierSet.has('retail'));
        const nextSite = scale(row.price_site_usd, tierSet.has('site'));

        const changed =
          nextStop !== row.price_stop_usd ||
          nextPartner !== row.price_partner_usd ||
          nextWholesale !== row.price_wholesale_usd ||
          nextRetail !== row.price_retail_usd ||
          nextSite !== row.price_site_usd;

        let afterVersion = row.version;
        if (changed) {
          updateStmt.run(
            nextStop,
            nextPartner,
            nextWholesale,
            nextRetail,
            nextSite,
            nowIso,
            this.tenantId,
            row.id,
          );
          const updatedRow = this.requireProductAnyStatus(row.id);
          afterVersion = updatedRow.version;
          this.recordProductVersionEvent({
            productId: row.id,
            beforeVersion: row.version,
            afterVersion,
            eventType: 'bulk_price_update',
            source: 'bulk_repricing',
            reason: batchReason,
            actorId: params.actorId ?? null,
            actorName: params.actorName,
            actorRole: params.actorRole,
            impersonatedBy: params.impersonatedBy ?? null,
            correlationId: params.correlationId ?? null,
            batchId,
            beforeSnapshot,
            afterSnapshot: this.productRowToVersionSnapshot(updatedRow),
            occurredAt: nowIso,
          });
          updatedCount += 1;
        }

        items.push({
          productId: row.id,
          sku: row.sku,
          beforeVersion: row.version,
          afterVersion,
          changed,
          beforePricesUsd: beforeSnapshot.pricesUsd,
          afterPricesUsd: {
            stop: nextStop,
            partner: nextPartner,
            wholesale: nextWholesale,
            retail: nextRetail,
            site: nextSite,
          },
        });
      }

      this.db
        .prepare(`
          INSERT INTO product_change_batches (
            batch_id, tenant_id, operation_type, idempotency_key, request_fingerprint,
            requested_product_ids_json, affected_count, items_json,
            actor_id, actor_name, actor_role, impersonated_by, reason, correlation_id, created_at
          ) VALUES (?, ?, 'bulk_price_update', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          batchId,
          this.tenantId,
          idempotencyKey,
          requestFingerprint,
          JSON.stringify(normalizedIds),
          updatedCount,
          JSON.stringify(items),
          params.actorId ?? null,
          params.actorName,
          params.actorRole,
          params.impersonatedBy ?? null,
          batchReason,
          params.correlationId ?? null,
          nowIso,
        );

      const scopeLabel = hasExplicitIds
        ? `выбрано ID: ${normalizedIds.length}`
        : categoryFilter === 'all' || !categoryFilter
          ? 'все разделы'
          : categoryFilter;

      this.addLedger({
        action: 'bulk_price_update',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: updatedCount,
        details: `Массовое изменение цен USD на ${pct > 0 ? `+${pct}` : pct}% (${scopeLabel}; уровни: ${tiers.join(', ')}; обновлено: ${updatedCount}; batch: ${batchId})`,
      });

      return {
        batchId,
        idempotencyKey,
        replayed: false,
        requestedProductIds: normalizedIds,
        updatedCount,
        items,
      };
    });

    return tx.immediate();
  }

  bulkAdjustPrices(params: {
    category: string;
    tiers: PriceTierKey[];
    percent: number;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): number {
    return this.bulkAdjustPricesBatch(params).updatedCount;
  }

  // --- Inbound supplier transit review registry ---
  previewInboundTransitSource(params: { csvText: string; sourceFileName: string }): InboundTransitSourcePreview {
    if (typeof params.csvText !== 'string' || params.csvText.length === 0 || params.csvText.length > 5_000_000) {
      throw new HttpError(400, 'CSV-файл пуст или превышает допустимый размер 5 МБ');
    }
    const rows = parseCsvRows(params.csvText);
    if (rows.length < 2) throw new HttpError(400, 'Файл должен содержать заголовки и строки данных');
    const headers = rows[0].map((value) => value.trim().replace(/^\uFEFF/, '').toLocaleLowerCase('ru-RU'));
    const skuCol = headers.findIndex((value) => value === 'артикул' || value === 'sku');
    const nameCol = headers.findIndex((value) => value === 'номенклатура' || value === 'наименование' || value === 'название');
    const transitCol = headers.findIndex((value) => value === 'транзит' || value === 'в транзите');
    if (skuCol < 0 || nameCol < 0 || transitCol < 0) {
      throw new HttpError(400, 'Для реестра входящего транзита нужны колонки «Артикул», «Номенклатура» и «Транзит»');
    }

    const items: InboundTransitSourcePreview['items'] = [];
    for (let index = 1; index < rows.length; index += 1) {
      const row = rows[index];
      const rawQuantity = (row[transitCol] ?? '').trim();
      if (!rawQuantity) continue;
      const quantity = parseRuNumber(rawQuantity);
      if (quantity === null || !Number.isInteger(quantity) || quantity < 0) {
        throw new HttpError(400, `Строка ${index + 1}: значение «Транзит» должно быть целым неотрицательным числом`);
      }
      if (quantity === 0) continue;
      const sku = (row[skuCol] ?? '').trim();
      const productName = (row[nameCol] ?? '').trim();
      if (!sku || !productName) {
        throw new HttpError(400, `Строка ${index + 1}: для ненулевого транзита обязательны артикул и наименование`);
      }
      items.push({ sourceRow: index + 1, sku, productName, quantity });
    }
    const sourceHash = crypto.createHash('sha256').update(params.csvText, 'utf8').digest('hex');
    const existingItems = (this.db.prepare(
      'SELECT COUNT(*) AS count FROM inbound_transit_review_items WHERE tenant_id = ? AND source_hash = ?',
    ).get(this.tenantId, sourceHash) as { count: number }).count;
    const existingRows = new Set(
      (this.db.prepare('SELECT source_row FROM inbound_transit_review_items WHERE tenant_id = ? AND source_hash = ?')
        .all(this.tenantId, sourceHash) as Array<{ source_row: number }>).map((row) => row.source_row),
    );
    return {
      sourceHash,
      sourceFileName: (params.sourceFileName || 'source.csv').slice(0, 255),
      totalTransitItems: items.length,
      totalTransitUnits: items.reduce((sum, item) => sum + item.quantity, 0),
      existingItems,
      newItems: items.filter((item) => !existingRows.has(item.sourceRow)).length,
      items,
    };
  }

  importInboundTransitSource(params: {
    csvText: string;
    sourceFileName: string;
    actorName: string;
    actorRole: RoleId;
  }): { createdCount: number; existingCount: number; sourceHash: string } {
    const preview = this.previewInboundTransitSource(params);
    const now = new Date().toISOString();
    const insert = this.db.prepare(`
      INSERT OR IGNORE INTO inbound_transit_review_items
        (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'requires_details', ?, ?)
    `);
    const tx = this.db.transaction(() => {
      let createdCount = 0;
      for (const item of preview.items) {
        const result = insert.run(
          uid('inbound-review'), this.tenantId, preview.sourceHash, preview.sourceFileName,
          item.sourceRow, item.sku, item.productName, item.quantity, now, now,
        );
        createdCount += result.changes;
      }
      return { createdCount, existingCount: preview.items.length - createdCount, sourceHash: preview.sourceHash };
    });
    return tx();
  }

  listInboundTransitReviewItems(): InboundTransitReviewItem[] {
    const rows = this.db.prepare(`
      SELECT id, source_file_name, source_row, sku, product_name, quantity, status,
        sender, destination_warehouse_id, shipment_date, expected_arrival_date,
        converted_shipment_id, closure_reason, created_at, updated_at
      FROM inbound_transit_review_items
      WHERE tenant_id = ?
      ORDER BY CASE status WHEN 'requires_details' THEN 0 ELSE 1 END, created_at DESC, source_row
    `).all(this.tenantId) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id),
      sourceFileName: String(row.source_file_name),
      sourceRow: Number(row.source_row),
      sku: String(row.sku),
      productName: String(row.product_name),
      quantity: Number(row.quantity),
      status: row.status as InboundTransitReviewItem['status'],
      sender: row.sender === null ? null : String(row.sender),
      destinationWarehouseId: row.destination_warehouse_id === null ? null : String(row.destination_warehouse_id),
      shipmentDate: row.shipment_date === null ? null : String(row.shipment_date),
      expectedArrivalDate: row.expected_arrival_date === null ? null : String(row.expected_arrival_date),
      convertedShipmentId: row.converted_shipment_id === null ? null : String(row.converted_shipment_id),
      closureReason: row.closure_reason === null ? null : String(row.closure_reason),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }

  // --- CSV предпросмотр и импорт ---

  previewCsvImport(params: {
    csvText: string;
    distribution?: CsvDistributionStrategy;
    targetWarehouseId?: string;
    requireWarehouseColumns?: boolean;
  }): CsvPreviewResult {
    const warehouses = this.getWarehouses();
    const activeWarehouses = warehouses.filter((w) => w.isActive);
    const targetList = activeWarehouses.length > 0 ? activeWarehouses : warehouses;

    if (params.requireWarehouseColumns) {
      const validationErrors = validateWarehouseStockColumns(params.csvText, targetList);
      if (validationErrors.length > 0) {
        throw new HttpError(400, validationErrors.join(' '));
      }
    }
    const bundle = inspectAndParseCatalogCsv(params.csvText, targetList, {
      distribution: params.distribution ?? 'single_warehouse',
      targetWarehouseId: params.targetWarehouseId,
    });
    if (bundle.items.length === 0) {
      throw new HttpError(400, 'Не удалось распознать позиции в CSV файле');
    }

    const existingRows = this.db
      .prepare('SELECT sku, sku_normalized, name FROM products WHERE tenant_id = ? AND is_archived = 0')
      .all(this.tenantId) as Array<{ sku: string; sku_normalized: string; name: string }>;
    const existingByNormSku = new Set(existingRows.map((r) => r.sku_normalized || normalizeSku(r.sku)));

    let matchedExisting = 0;
    let newProducts = 0;
    let totalStockUnits = 0;
    for (const item of bundle.items) {
      totalStockUnits += item.initialStockTotal;
      if (existingByNormSku.has(normalizeSku(item.product.sku))) {
        matchedExisting += 1;
      } else {
        newProducts += 1;
      }
    }

    return {
      totalRows: bundle.items.length,
      matchedExisting,
      newProducts,
      hasWarehouseColumns: bundle.hasWarehouseColumns,
      detectedWarehouses: bundle.detectedWarehouses,
      totalStockUnits,
      sampleSkus: bundle.items.slice(0, 5).map((i) => i.product.sku),
    };
  }

  importCsv(params: {
    csvText: string;
    mode: 'update_prices' | 'replace_all';
    distribution?: CsvDistributionStrategy;
    targetWarehouseId?: string;
    requireWarehouseColumns?: boolean;
    actorId?: string;
    actorName: string;
    actorRole: RoleId;
    impersonatedBy?: string | null;
  }): { importedCount: number; updatedCount: number } {
    const warehouses = this.getWarehouses();
    const activeWarehouses = warehouses.filter((w) => w.isActive);
    const targetList = activeWarehouses.length > 0 ? activeWarehouses : warehouses;
    const distribution: CsvDistributionStrategy = params.distribution ?? 'single_warehouse';

    if (params.targetWarehouseId) {
      this.requireWarehouse(params.targetWarehouseId, true);
    }

    if (params.requireWarehouseColumns) {
      const validationErrors = validateWarehouseStockColumns(params.csvText, targetList);
      if (validationErrors.length > 0) {
        throw new HttpError(400, validationErrors.join(' '));
      }
    }
    const bundle = inspectAndParseCatalogCsv(params.csvText, targetList, {
      distribution,
      targetWarehouseId: params.targetWarehouseId,
    });
    const parsed = bundle.items;
    if (parsed.length === 0) {
      throw new HttpError(400, 'Не удалось распознать позиции в CSV файле');
    }

    const targetWhObj =
      targetList.find((w) => w.id === params.targetWarehouseId) ?? targetList[0];
    const allocationNote = bundle.hasWarehouseColumns
      ? `по колонкам складов (${bundle.detectedWarehouses.join(', ')})`
      : distribution === 'equal'
        ? 'равномерно по активным складам'
        : distribution === 'ratio_50_30_20'
          ? 'по правилу 50/30/20'
          : `на склад «${targetWhObj?.shortName ?? targetWhObj?.id ?? 'основной'}»`;

    const tx = this.db.transaction((): { importedCount: number; updatedCount: number } => {
      if (params.mode === 'replace_all') {
        // Закрываем открытые документы — после перезагрузки каталога ссылки на позиции исчезнут
        const releasedCount = (
          this.db
            .prepare("UPDATE reservations SET status = 'released', updated_at = ? WHERE tenant_id = ? AND status = 'active'")
            .run(new Date().toISOString(), this.tenantId)
        ).changes;
        const cancelledCount = (
          this.db
            .prepare("UPDATE transfers SET status = 'cancelled', completed_at = ? WHERE tenant_id = ? AND status = 'in_transit'")
            .run(new Date().toISOString(), this.tenantId)
        ).changes;

        // Keep product and stock rows because ledger/document history may reference them.
        // Replace-all archives the old catalogue and zeroes its live buckets; it never hard-deletes roots.
        const nowIso = new Date().toISOString();
        this.db.prepare(`
          UPDATE products SET is_archived = 1, archived_at = ?, updated_at = ?, version = version + 1
          WHERE tenant_id = ? AND is_archived = 0
        `).run(nowIso, nowIso, this.tenantId);
        this.db.prepare(`
          UPDATE stock_levels SET stock = 0, transit = 0, reserve = 0
          WHERE tenant_id = ?
        `).run(this.tenantId);

        const updateExistingById = this.db.prepare(`
          UPDATE products SET
            sku = ?, sku_normalized = ?, name = ?,
            category = ?, subgroup = ?, subcategory = ?,
            category_id = ?, subcategory_id = ?, subgroup_id = ?,
            price_stop_usd = ?, price_partner_usd = ?, price_wholesale_usd = ?, price_retail_usd = ?, price_site_usd = ?,
            is_archived = 0, archived_at = NULL, archived_by_membership_id = NULL, archive_reason = NULL,
            restored_at = ?, restored_by_membership_id = ?, version = version + 1, updated_at = ?
          WHERE tenant_id = ? AND id = ?
        `);
        const insertProduct = this.db.prepare(`
          INSERT INTO products (id, tenant_id, sku, sku_normalized, name,
            category, subgroup, subcategory, category_id, subcategory_id, subgroup_id,
            price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
            min_stock, is_archived, sale_state, version, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'sellable', 1, ?)
        `);
        const insertStock = this.db.prepare(
          'INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(tenant_id, product_id, warehouse_id) DO UPDATE SET stock = excluded.stock, transit = excluded.transit, reserve = excluded.reserve',
        );
        const allWarehouses = this.getWarehouses();

        for (const item of parsed) {
          const p = item.product;
          const skuNorm = normalizeSku(p.sku);
          const tax = this.ensureTaxonomyPathInternal(p.category, p.subcategory ?? '', p.subgroup ?? '');
          const existing = this.findProductByNormalizedSku(skuNorm);
          const targetId = existing ? existing.id : p.id;
          if (existing) {
            const beforeRow = this.requireProductAnyStatus(targetId);
            const beforeSnap = this.productRowToVersionSnapshot(beforeRow);
            updateExistingById.run(
              p.sku, skuNorm, p.name,
              tax.category, tax.subgroup, tax.subcategory,
              tax.categoryId, tax.subcategoryId, tax.subgroupId,
              sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
              sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
              sanitizePrice(p.pricesUsd.site), nowIso, params.actorId ?? null, nowIso,
              this.tenantId, targetId,
            );
            const afterRow = this.requireProductAnyStatus(targetId);
            this.recordProductVersionEvent({
              productId: targetId,
              beforeVersion: beforeRow.version,
              afterVersion: afterRow.version,
              eventType: 'csv_import',
              source: 'csv_import',
              reason: 'Импорт CSV (replace_all)',
              actorId: params.actorId ?? null,
              actorName: params.actorName,
              actorRole: params.actorRole,
              impersonatedBy: params.impersonatedBy ?? null,
              beforeSnapshot: beforeSnap,
              afterSnapshot: this.productRowToVersionSnapshot(afterRow),
              occurredAt: nowIso,
            });
          } else {
            insertProduct.run(
              targetId, this.tenantId, p.sku, skuNorm, p.name,
              tax.category, tax.subgroup, tax.subcategory,
              tax.categoryId, tax.subcategoryId, tax.subgroupId,
              sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
              sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
              sanitizePrice(p.pricesUsd.site), nowIso,
            );
            const afterRow = this.requireProductAnyStatus(targetId);
            this.recordProductVersionEvent({
              productId: targetId,
              beforeVersion: null,
              afterVersion: afterRow.version,
              eventType: 'csv_import',
              source: 'csv_import',
              reason: 'Импорт CSV (replace_all, новая позиция)',
              actorId: params.actorId ?? null,
              actorName: params.actorName,
              actorRole: params.actorRole,
              impersonatedBy: params.impersonatedBy ?? null,
              beforeSnapshot: null,
              afterSnapshot: this.productRowToVersionSnapshot(afterRow),
              occurredAt: nowIso,
            });
          }
          for (const w of allWarehouses) {
            const bucket = (p.warehouses as Record<string, { stock: number; transit: number; reserve: number }>)[w.id] ?? {
              stock: 0, transit: 0, reserve: 0,
            };
            insertStock.run(this.tenantId, targetId, w.id, Math.max(bucket.stock, bucket.reserve), bucket.transit, bucket.reserve);
          }
        }

        this.addLedger({
          action: 'csv_import',
          actorId: params.actorId ?? null,
          actorName: params.actorName,
          actorRole: params.actorRole,
          impersonatedBy: params.impersonatedBy ?? null,
          warehouseId: null,
          targetWarehouseId: null,
          productId: null,
          sku: null,
          quantityDelta: parsed.length,
          details: `Полная перезагрузка каталога из CSV (${parsed.length} поз., распределение: ${allocationNote}); закрыто резервов: ${releasedCount}, отменено перемещений: ${cancelledCount}`,
        });

        return { importedCount: parsed.length, updatedCount: 0 };
      }

      // update_prices: точечное обновление + добавление новых
      let updatedCount = 0;
      let addedCount = 0;
      const nowIso = new Date().toISOString();
      const allWarehouses = this.getWarehouses();

      const updateStmt = this.db.prepare(`
        UPDATE products SET
          price_stop_usd = ?, price_partner_usd = ?, price_wholesale_usd = ?, price_retail_usd = ?, price_site_usd = ?,
          category = ?, subgroup = ?, subcategory = ?, category_id = ?, subcategory_id = ?, subgroup_id = ?,
          updated_at = ?, version = version + 1
        WHERE tenant_id = ? AND id = ?
      `);
      const insertProduct = this.db.prepare(`
        INSERT INTO products (id, tenant_id, sku, sku_normalized, name,
          category, subgroup, subcategory, category_id, subcategory_id, subgroup_id,
          price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
          min_stock, is_archived, sale_state, version, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'sellable', 1, ?)
      `);
      const insertStock = this.db.prepare(
        'INSERT OR IGNORE INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, 0, 0, 0)',
      );

      for (const item of parsed) {
        const p = item.product;
        const skuNorm = normalizeSku(p.sku);
        const tax = this.ensureTaxonomyPathInternal(p.category, p.subcategory ?? '', p.subgroup ?? '');
        const existing = this.findProductByNormalizedSku(skuNorm);

        if (existing) {
          if (existing.is_archived === 1) {
            throw new HttpError(
              409,
              `Артикул «${p.sku}» принадлежит архивной позиции и не может быть переиспользован при импорте без восстановления`,
            );
          }
          const beforeRow = this.requireProductAnyStatus(existing.id);
          const beforeSnap = this.productRowToVersionSnapshot(beforeRow);
          updateStmt.run(
            sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
            sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
            sanitizePrice(p.pricesUsd.site),
            tax.category, tax.subgroup, tax.subcategory,
            tax.categoryId, tax.subcategoryId, tax.subgroupId,
            nowIso, this.tenantId, existing.id,
          );
          const afterRow = this.requireProductAnyStatus(existing.id);
          this.recordProductVersionEvent({
            productId: existing.id,
            beforeVersion: beforeRow.version,
            afterVersion: afterRow.version,
            eventType: 'csv_import',
            source: 'csv_import',
            reason: 'Обновление прайса из CSV (update_prices)',
            actorId: params.actorId ?? null,
            actorName: params.actorName,
            actorRole: params.actorRole,
            impersonatedBy: params.impersonatedBy ?? null,
            beforeSnapshot: beforeSnap,
            afterSnapshot: this.productRowToVersionSnapshot(afterRow),
            occurredAt: nowIso,
          });
          updatedCount += 1;
        } else {
          insertProduct.run(
            p.id, this.tenantId, p.sku, skuNorm, p.name,
            tax.category, tax.subgroup, tax.subcategory,
            tax.categoryId, tax.subcategoryId, tax.subgroupId,
            sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
            sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
            sanitizePrice(p.pricesUsd.site), nowIso,
          );
          for (const w of allWarehouses) {
            insertStock.run(this.tenantId, p.id, w.id);
          }
          const afterRow = this.requireProductAnyStatus(p.id);
          this.recordProductVersionEvent({
            productId: p.id,
            beforeVersion: null,
            afterVersion: afterRow.version,
            eventType: 'csv_import',
            source: 'csv_import',
            reason: 'Добавление позиции из CSV (update_prices)',
            actorId: params.actorId ?? null,
            actorName: params.actorName,
            actorRole: params.actorRole,
            impersonatedBy: params.impersonatedBy ?? null,
            beforeSnapshot: null,
            afterSnapshot: this.productRowToVersionSnapshot(afterRow),
            occurredAt: nowIso,
          });
          addedCount += 1;
        }
      }

      this.addLedger({
        action: 'csv_import',
        actorId: params.actorId ?? null,
        actorName: params.actorName,
        actorRole: params.actorRole,
        impersonatedBy: params.impersonatedBy ?? null,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: updatedCount + addedCount,
        details: `Обновление прайса из CSV: обновлено ${updatedCount}, добавлено ${addedCount}`,
      });

      return { importedCount: addedCount, updatedCount };
    });

    return tx.immediate();
  }
}

// ---------------------------------------------------------------------------
// Row mappers
// ---------------------------------------------------------------------------

interface ReservationRow {
  id: string;
  number: string;
  product_id: string;
  sku: string;
  product_name: string;
  product_snapshot_json?: string | null;
  warehouse_id: string;
  quantity: number;
  client_name: string;
  price_tier: string;
  comment: string;
  status: string;
  created_by: string;
  created_by_role: string;
  creator_membership_id: string | null;
  created_at: string;
  updated_at: string;
}

interface TransferRow {
  id: string;
  number: string;
  product_id: string;
  sku: string;
  product_name: string;
  product_snapshot_json?: string | null;
  from_warehouse_id: string;
  to_warehouse_id: string;
  quantity: number;
  status: string;
  comment: string;
  created_by: string;
  created_by_role: string;
  creator_membership_id: string | null;
  created_at: string;
  completed_at: string | null;
  completed_by: string | null;
}

function parseDocumentProductSnapshot(raw: string | null | undefined): DocumentProductSnapshot | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DocumentProductSnapshot;
  } catch {
    return null;
  }
}

function rowToReservation(r: ReservationRow): Reservation {
  return {
    id: r.id,
    number: r.number,
    productId: r.product_id,
    sku: r.sku,
    productName: r.product_name,
    productSnapshot: parseDocumentProductSnapshot(r.product_snapshot_json),
    warehouseId: r.warehouse_id as WarehouseId,
    quantity: r.quantity,
    clientName: r.client_name,
    priceTier: r.price_tier as PriceTierKey,
    comment: r.comment,
    status: r.status as Reservation['status'],
    createdBy: r.created_by,
    createdByRole: r.created_by_role as RoleId,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function rowToTransfer(r: TransferRow): TransferOrder {
  return {
    id: r.id,
    number: r.number,
    productId: r.product_id,
    sku: r.sku,
    productName: r.product_name,
    productSnapshot: parseDocumentProductSnapshot(r.product_snapshot_json),
    fromWarehouse: r.from_warehouse_id as WarehouseId,
    toWarehouse: r.to_warehouse_id as WarehouseId,
    quantity: r.quantity,
    status: r.status as TransferOrder['status'],
    comment: r.comment,
    createdBy: r.created_by,
    createdByRole: r.created_by_role as RoleId,
    createdAt: r.created_at,
    completedAt: r.completed_at,
    completedBy: r.completed_by,
  };
}

export const warehouseStore = new WarehouseStore();
