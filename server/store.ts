import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ROLE_DEFINITIONS,
  WAREHOUSES,
  type FxRateInfo,
  type LedgerActionType,
  type LedgerEntry,
  type PriceTierKey,
  type Product,
  type ProductPricesUsd,
  type Reservation,
  type RoleId,
  type TeamMember,
  type TransferOrder,
  type WarehouseId,
  type WarehouseInfo,
  type WarehouseStateSnapshot,
} from '../shared/types.ts';
import { openDatabase, resolveDbPath, type SqliteDb } from './db.ts';
import { parseCatalogCsv } from './csvParser.ts';
import { importLegacyJsonIfPresent } from './legacyImport.ts';

interface TeamMemberRecord extends TeamMember {
  pinHash?: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEGACY_DB_FILE = path.join(DATA_DIR, 'warehouse-db.json');
const SEED_CSV_FILE = path.resolve(
  process.cwd(),
  'public/assets/aistudio/__________________-_TDSheet_260fa5ba.csv',
);

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// ---------------------------------------------------------------------------
// Auth tokens (HMAC-подписанные сессии; привязка к таблице sessions — этап 4)
// ---------------------------------------------------------------------------

interface SessionPayload {
  role: RoleId;
  userName: string;
  exp: number;
}

export function createAuthToken(role: RoleId, userName: string): string {
  const payload: SessionPayload = {
    role,
    userName,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || !parsed.role || !ROLE_DEFINITIONS[parsed.role] || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function verifyAdminPasscode(passcode: string | undefined): boolean {
  const configured = process.env.ADMIN_PASSCODE;
  if (!configured || configured.trim() === '') return true;
  if (!passcode) return false;
  const a = Buffer.from(passcode, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAdminPasscodeRequired(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim() !== '');
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPin(pin: string | undefined, storedHash: string | undefined): boolean {
  if (!storedHash) return true;
  if (!pin) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function buildDefaultTeamMembers(): TeamMemberRecord[] {
  const nowIso = new Date().toISOString();
  return [
    { id: 'usr-director', name: 'Руководитель', role: 'admin', title: 'Руководитель (Администратор)', hasPin: false, createdAt: nowIso },
    { id: 'usr-manager-1', name: 'Менеджер 1', role: 'manager', title: 'Менеджер отдела продаж', hasPin: false, createdAt: nowIso },
    { id: 'usr-manager-2', name: 'Менеджер 2', role: 'manager', title: 'Менеджер отдела продаж', hasPin: false, createdAt: nowIso },
    { id: 'usr-storekeeper', name: 'Кладовщик', role: 'storekeeper', title: 'Старший кладовщик', hasPin: false, createdAt: nowIso },
  ];
}

// ---------------------------------------------------------------------------
// Row types
// ---------------------------------------------------------------------------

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
  name: string;
  category: string;
  subgroup: string;
  subcategory: string;
  price_stop_usd: number | null;
  price_partner_usd: number | null;
  price_wholesale_usd: number | null;
  price_retail_usd: number | null;
  price_site_usd: number | null;
  is_archived: number;
  version: number;
  updated_at: string;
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
  actor_name: string;
  actor_role: string;
  warehouse_id: string | null;
  target_warehouse_id: string | null;
  product_id: string | null;
  sku: string | null;
  quantity_delta: number | null;
  details: string;
}

interface TeamRow {
  id: string;
  name: string;
  role: string;
  title: string;
  pin_hash: string | null;
  has_pin: number;
  is_active: number;
  created_at: string;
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

  constructor(dbPath?: string) {
    this.db = openDatabase(dbPath);
    this.initData();
  }

  getDbFilePath(): string {
    return resolveDbPath();
  }

  // --- Инициализация: склады -> миграция legacy JSON -> первичный CSV-сид ---

  private initData(): void {
    this.seedWarehouses();
    // Базовые справочники (команда по умолчанию, настройки FX, нумераторы) —
    // всегда до загрузки данных: сид CSV использует нумераторы.
    this.ensureTeamAndSettings();

    const productCount = (this.db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c;
    if (productCount > 0) {
      return;
    }

    // 1) Пытаемся перенести данные из legacy JSON-файла (если он есть)
    if (fs.existsSync(LEGACY_DB_FILE)) {
      try {
        const imported = importLegacyJsonIfPresent(this.db, LEGACY_DB_FILE);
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
    const count = (this.db.prepare('SELECT COUNT(*) AS c FROM warehouses').get() as { c: number }).c;
    if (count > 0) return;
    const nowIso = new Date().toISOString();
    const insert = this.db.prepare(
      'INSERT INTO warehouses (id, code, city, short_name, address, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)',
    );
    const tx = this.db.transaction(() => {
      WAREHOUSES.forEach((w, idx) => {
        insert.run(w.id, w.code, w.city, w.shortName, w.address, idx, nowIso);
      });
    });
    tx();
  }

  private ensureTeamAndSettings(): void {
    const teamCount = (this.db.prepare('SELECT COUNT(*) AS c FROM team_members').get() as { c: number }).c;
    if (teamCount === 0) {
      const insert = this.db.prepare(
        'INSERT INTO team_members (id, name, role, title, pin_hash, has_pin, is_active, created_at) VALUES (?, ?, ?, ?, NULL, 0, 1, ?)',
      );
      const tx = this.db.transaction(() => {
        for (const m of buildDefaultTeamMembers()) {
          insert.run(m.id, m.name, m.role, m.title, m.createdAt);
        }
      });
      tx();
    }

    const fxRow = this.db.prepare("SELECT value FROM settings WHERE key = 'fx'").get() as { value: string } | undefined;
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
      this.db.prepare("INSERT INTO settings (key, value) VALUES ('fx', ?)").run(JSON.stringify(fx));
    }

    const seqInsert = this.db.prepare('INSERT OR IGNORE INTO sequences (name, value) VALUES (?, ?)');
    seqInsert.run('transfer', 100); // первый номер MOV-101
    seqInsert.run('reserve', 500); // первый номер RES-501
  }

  private seedFromCsv(): void {
    let csvText = '';
    if (fs.existsSync(SEED_CSV_FILE)) {
      csvText = fs.readFileSync(SEED_CSV_FILE, 'utf8');
    }
    const parsedItems = parseCatalogCsv(csvText);
    const nowIso = new Date().toISOString();

    const tx = this.db.transaction(() => {
      const insertProduct = this.db.prepare(`
        INSERT INTO products (id, sku, name, category, subgroup, subcategory,
          price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
          is_archived, version, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
      `);
      const insertStock = this.db.prepare(
        'INSERT INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?)',
      );
      const insertReservation = this.db.prepare(`
        INSERT INTO reservations (id, number, product_id, sku, product_name, warehouse_id, quantity,
          client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 'admin', ?, ?)
      `);
      const insertTransfer = this.db.prepare(`
        INSERT INTO transfers (id, number, product_id, sku, product_name, from_warehouse_id, to_warehouse_id,
          quantity, status, comment, created_by, created_by_role, created_at, completed_at, completed_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'in_transit', ?, 'Система импорта', 'admin', ?, NULL, NULL)
      `);

      for (const item of parsedItems) {
        const p = item.product;
        insertProduct.run(
          p.id, p.sku, p.name, p.category, p.subgroup ?? '', p.subcategory ?? '',
          sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
          sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
          sanitizePrice(p.pricesUsd.site), nowIso,
        );

        for (const whId of Object.keys(p.warehouses) as WarehouseId[]) {
          const bucket = p.warehouses[whId];
          // Консистентность сида: физический остаток покрывает резерв
          const stock = Math.max(bucket.stock, bucket.reserve);
          insertStock.run(p.id, whId, stock, bucket.transit, bucket.reserve);

          if (bucket.reserve > 0) {
            insertReservation.run(
              `res-init-${p.id}-${whId}`, `RES-${this.nextSeq('reserve')}`,
              p.id, p.sku, p.name, whId, bucket.reserve,
              'Импорт из прайс-листа (текущий резерв)', 'wholesale',
              'Начальный остаток резерва из загруженной таблицы',
              'Система импорта', nowIso, nowIso,
            );
          }
          if (bucket.transit > 0) {
            const fromWh: WarehouseId = whId === 'msk' ? 'spb' : 'msk';
            insertTransfer.run(
              `tr-init-${p.id}-${whId}`, `MOV-${this.nextSeq('transfer')}`,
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
      .prepare('UPDATE sequences SET value = value + 1 WHERE name = ? RETURNING value')
      .get(name) as { value: number };
    return row.value;
  }

  private addLedger(entry: Omit<LedgerEntry, 'id' | 'timestamp'>): void {
    this.db
      .prepare(`
        INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role,
          warehouse_id, target_warehouse_id, product_id, sku, quantity_delta, details)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        uid('ldg'), new Date().toISOString(), entry.action, entry.actorName, entry.actorRole,
        entry.warehouseId, entry.targetWarehouseId, entry.productId, entry.sku,
        entry.quantityDelta, entry.details,
      );
  }

  private getWarehouses(): WarehouseInfo[] {
    const rows = this.db
      .prepare('SELECT * FROM warehouses ORDER BY sort_order, created_at')
      .all() as WarehouseRow[];
    return rows.map((r) => ({
      id: r.id as WarehouseId,
      code: r.code,
      city: r.city,
      shortName: r.short_name,
      address: r.address,
    }));
  }

  private assembleProducts(): Product[] {
    const warehouses = this.getWarehouses();
    const productRows = this.db.prepare('SELECT * FROM products ORDER BY rowid').all() as ProductRow[];
    const stockRows = this.db.prepare('SELECT * FROM stock_levels').all() as StockRow[];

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
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        subgroup: p.subgroup,
        subcategory: p.subcategory,
        pricesUsd: {
          stop: p.price_stop_usd,
          partner: p.price_partner_usd,
          wholesale: p.price_wholesale_usd,
          retail: p.price_retail_usd,
          site: p.price_site_usd,
        },
        warehouses: buckets as Product['warehouses'],
        updatedAt: p.updated_at,
      };
    });
  }

  private getStockRow(productId: string, warehouseId: string): StockRow {
    const row = this.db
      .prepare('SELECT * FROM stock_levels WHERE product_id = ? AND warehouse_id = ?')
      .get(productId, warehouseId) as StockRow | undefined;
    if (!row) {
      throw new HttpError(404, 'Остаток по указанному складу не найден');
    }
    return row;
  }

  private touchProduct(productId: string, nowIso: string): void {
    this.db
      .prepare('UPDATE products SET updated_at = ?, version = version + 1 WHERE id = ?')
      .run(nowIso, productId);
  }

  private requireProduct(productId: string): ProductRow {
    const row = this.db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as ProductRow | undefined;
    if (!row) throw new HttpError(404, 'Позиция не найдена');
    return row;
  }

  private requireWarehouse(warehouseId: string): void {
    const row = this.db.prepare('SELECT id FROM warehouses WHERE id = ?').get(warehouseId);
    if (!row) throw new HttpError(404, 'Склад не найден');
  }

  // --- FX ---

  private readFx(): FxRateInfo {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = 'fx'").get() as { value: string };
    return JSON.parse(row.value) as FxRateInfo;
  }

  private writeFx(fx: FxRateInfo): void {
    this.db
      .prepare("INSERT INTO settings (key, value) VALUES ('fx', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .run(JSON.stringify(fx));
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
          .prepare('INSERT INTO fx_rates (cbr_rate, source, rate_date, fetched_at) VALUES (?, ?, ?, ?)')
          .run(fetched.rate, fetched.source, fetched.rateDate, fx.updatedAt);
      });
      tx();
      this.lastFxFetchMs = now;
    }

    return this.readFx();
  }

  updateFxSettings(params: { manualOverride: number | null; markupPercent: number }): FxRateInfo {
    const fx = this.readFx();
    fx.manualOverride = params.manualOverride;
    fx.markupPercent = params.markupPercent;
    fx.updatedAt = new Date().toISOString();
    this.recalcEffectiveFx(fx);
    this.writeFx(fx);
    return fx;
  }

  // --- Команда ---

  getTeamMembers(): TeamMember[] {
    const rows = this.db
      .prepare('SELECT * FROM team_members ORDER BY created_at, rowid')
      .all() as TeamRow[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      role: r.role as RoleId,
      title: r.title,
      hasPin: r.has_pin === 1,
      createdAt: r.created_at,
    }));
  }

  private getTeamRow(memberId: string): TeamRow | undefined {
    return this.db.prepare('SELECT * FROM team_members WHERE id = ?').get(memberId) as TeamRow | undefined;
  }

  authenticateMember(params: {
    memberId?: string;
    role?: RoleId;
    userName?: string;
    passcode?: string;
  }): { memberId: string; role: RoleId; userName: string } {
    if (params.memberId) {
      const member = this.getTeamRow(params.memberId);
      if (!member) {
        throw new HttpError(404, 'Сотрудник не найден');
      }
      if (member.role === 'admin' && !verifyAdminPasscode(params.passcode)) {
        throw new HttpError(403, 'Неверный пароль администратора');
      }
      if (member.has_pin === 1 && !verifyPin(params.passcode, member.pin_hash ?? undefined)) {
        throw new HttpError(403, 'Неверный ПИН-код сотрудника');
      }
      return {
        memberId: member.id,
        role: member.role as RoleId,
        userName:
          params.userName && params.userName.trim()
            ? params.userName.trim().slice(0, 60)
            : member.name,
      };
    }

    const role = params.role ?? 'manager';
    if (role === 'admin' && !verifyAdminPasscode(params.passcode)) {
      throw new HttpError(403, 'Неверный пароль администратора');
    }
    const fallbackMember = this.db
      .prepare('SELECT * FROM team_members WHERE role = ? ORDER BY created_at LIMIT 1')
      .get(role) as TeamRow | undefined;
    if (fallbackMember?.has_pin === 1 && !verifyPin(params.passcode, fallbackMember.pin_hash ?? undefined)) {
      throw new HttpError(403, 'Неверный ПИН-код сотрудника');
    }
    const def = ROLE_DEFINITIONS[role];
    const cleanName =
      params.userName && params.userName.trim()
        ? params.userName.trim().slice(0, 60)
        : fallbackMember?.name ?? def.defaultUserName;
    return {
      memberId: fallbackMember?.id ?? `role-${role}`,
      role,
      userName: cleanName,
    };
  }

  addTeamMember(params: { name: string; role: RoleId; title: string; pin?: string }): TeamMember {
    const cleanName = params.name.trim();
    if (!cleanName) {
      throw new HttpError(400, 'Укажите имя сотрудника');
    }
    const pin = params.pin?.trim() ?? '';
    const record: TeamMemberRecord = {
      id: uid('usr'),
      name: cleanName.slice(0, 60),
      role: params.role,
      title: params.title.trim().slice(0, 80) || ROLE_DEFINITIONS[params.role].title,
      hasPin: pin.length > 0,
      pinHash: pin.length > 0 ? hashPin(pin) : undefined,
      createdAt: new Date().toISOString(),
    };
    this.db
      .prepare('INSERT INTO team_members (id, name, role, title, pin_hash, has_pin, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)')
      .run(record.id, record.name, record.role, record.title, record.pinHash ?? null, record.hasPin ? 1 : 0, record.createdAt);
    const { pinHash: _omit, ...publicRecord } = record;
    return publicRecord;
  }

  removeTeamMember(memberId: string): void {
    const target = this.getTeamRow(memberId);
    if (!target) {
      throw new HttpError(404, 'Сотрудник не найден');
    }
    if (target.role === 'admin') {
      const adminCount = (
        this.db.prepare("SELECT COUNT(*) AS c FROM team_members WHERE role = 'admin'").get() as { c: number }
      ).c;
      if (adminCount <= 1) {
        throw new HttpError(409, 'В системе должен оставаться хотя бы один администратор');
      }
    }
    this.db.prepare('DELETE FROM team_members WHERE id = ?').run(memberId);
  }

  // --- Снимки и справочники ---

  getSnapshot(): WarehouseStateSnapshot {
    return {
      products: this.assembleProducts(),
      transfers: (this.db
        .prepare('SELECT * FROM transfers ORDER BY rowid DESC')
        .all() as TransferRow[]).map(rowToTransfer),
      reservations: (this.db
        .prepare('SELECT * FROM reservations ORDER BY rowid DESC')
        .all() as ReservationRow[]).map(rowToReservation),
      ledger: (this.db.prepare('SELECT * FROM ledger ORDER BY id DESC').all() as LedgerRow[]).map(
        (r) => ({
          id: r.entry_uid,
          timestamp: r.ts,
          action: r.action as LedgerActionType,
          actorName: r.actor_name,
          actorRole: r.actor_role as RoleId,
          warehouseId: (r.warehouse_id as WarehouseId | null) ?? null,
          targetWarehouseId: (r.target_warehouse_id as WarehouseId | null) ?? null,
          productId: r.product_id,
          sku: r.sku,
          quantityDelta: r.quantity_delta,
          details: r.details,
        }),
      ),
      fx: this.readFx(),
      warehouses: this.getWarehouses(),
      teamMembers: this.getTeamMembers(),
    };
  }

  getProducts(): Product[] {
    return this.assembleProducts();
  }

  // --- Резервы ---

  createReserve(params: {
    productId: string;
    warehouseId: WarehouseId;
    quantity: number;
    clientName: string;
    priceTier: PriceTierKey;
    comment: string;
    actorName: string;
    actorRole: RoleId;
  }): Reservation {
    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const tx = this.db.transaction((): Reservation => {
      const product = this.requireProduct(params.productId);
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
        .prepare('UPDATE stock_levels SET reserve = reserve + ? WHERE product_id = ? AND warehouse_id = ?')
        .run(qty, params.productId, params.warehouseId);
      this.touchProduct(params.productId, nowIso);

      const reservation: Reservation = {
        id: uid('res'),
        number: `RES-${this.nextSeq('reserve')}`,
        productId: product.id,
        sku: product.sku,
        productName: product.name,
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
          INSERT INTO reservations (id, number, product_id, sku, product_name, warehouse_id, quantity,
            client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
        `)
        .run(
          reservation.id, reservation.number, reservation.productId, reservation.sku,
          reservation.productName, reservation.warehouseId, reservation.quantity,
          reservation.clientName, reservation.priceTier, reservation.comment,
          reservation.createdBy, reservation.createdByRole, reservation.createdAt, reservation.updatedAt,
        );

      this.addLedger({
        action: 'reserve_create',
        actorName: params.actorName,
        actorRole: params.actorRole,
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

  releaseReserve(params: { reservationId: string; actorName: string; actorRole: RoleId }): Reservation {
    const tx = this.db.transaction((): Reservation => {
      const res = this.requireReservation(params.reservationId);
      if (res.status !== 'active') {
        throw new HttpError(409, 'Резерв уже закрыт');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE stock_levels SET reserve = MAX(0, reserve - ?)
          WHERE product_id = ? AND warehouse_id = ?
        `)
        .run(res.quantity, res.product_id, res.warehouse_id);
      this.touchProduct(res.product_id, nowIso);

      this.db
        .prepare("UPDATE reservations SET status = 'released', updated_at = ? WHERE id = ?")
        .run(nowIso, res.id);

      this.addLedger({
        action: 'reserve_release',
        actorName: params.actorName,
        actorRole: params.actorRole,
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

  fulfillReserve(params: { reservationId: string; actorName: string; actorRole: RoleId }): Reservation {
    const tx = this.db.transaction((): Reservation => {
      const res = this.requireReservation(params.reservationId);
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
          WHERE product_id = ? AND warehouse_id = ?
        `)
        .run(res.quantity, res.quantity, res.product_id, res.warehouse_id);
      this.touchProduct(res.product_id, nowIso);

      this.db
        .prepare("UPDATE reservations SET status = 'fulfilled', updated_at = ? WHERE id = ?")
        .run(nowIso, res.id);

      this.addLedger({
        action: 'reserve_fulfill',
        actorName: params.actorName,
        actorRole: params.actorRole,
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
      .prepare('SELECT * FROM reservations WHERE id = ?')
      .get(reservationId) as ReservationRow | undefined;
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
    actorName: string;
    actorRole: RoleId;
  }): TransferOrder {
    if (params.fromWarehouse === params.toWarehouse) {
      throw new HttpError(400, 'Склад отправления и склад назначения должны различаться');
    }
    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const tx = this.db.transaction((): TransferOrder => {
      const product = this.requireProduct(params.productId);
      this.requireWarehouse(params.toWarehouse);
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
        .prepare('UPDATE stock_levels SET stock = stock - ? WHERE product_id = ? AND warehouse_id = ?')
        .run(qty, params.productId, params.fromWarehouse);

      if (params.instantReceive) {
        this.db
          .prepare('UPDATE stock_levels SET stock = stock + ? WHERE product_id = ? AND warehouse_id = ?')
          .run(qty, params.productId, params.toWarehouse);
      } else {
        this.db
          .prepare('UPDATE stock_levels SET transit = transit + ? WHERE product_id = ? AND warehouse_id = ?')
          .run(qty, params.productId, params.toWarehouse);
      }
      this.touchProduct(params.productId, nowIso);

      const order: TransferOrder = {
        id: uid('tr'),
        number: `MOV-${this.nextSeq('transfer')}`,
        productId: product.id,
        sku: product.sku,
        productName: product.name,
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
          INSERT INTO transfers (id, number, product_id, sku, product_name, from_warehouse_id, to_warehouse_id,
            quantity, status, comment, created_by, created_by_role, created_at, completed_at, completed_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          order.id, order.number, order.productId, order.sku, order.productName,
          order.fromWarehouse, order.toWarehouse, order.quantity, order.status, order.comment,
          order.createdBy, order.createdByRole, order.createdAt, order.completedAt, order.completedBy,
        );

      this.addLedger({
        action: params.instantReceive ? 'transfer_receive' : 'transfer_send',
        actorName: params.actorName,
        actorRole: params.actorRole,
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

  receiveTransfer(params: { transferId: string; actorName: string; actorRole: RoleId }): TransferOrder {
    const tx = this.db.transaction((): TransferOrder => {
      const order = this.requireTransfer(params.transferId);
      if (order.status !== 'in_transit') {
        throw new HttpError(409, 'Перемещение уже завершено');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          UPDATE stock_levels SET transit = MAX(0, transit - ?), stock = stock + ?
          WHERE product_id = ? AND warehouse_id = ?
        `)
        .run(order.quantity, order.quantity, order.product_id, order.to_warehouse_id);
      this.touchProduct(order.product_id, nowIso);

      this.db
        .prepare("UPDATE transfers SET status = 'received', completed_at = ?, completed_by = ? WHERE id = ?")
        .run(nowIso, params.actorName, order.id);

      this.addLedger({
        action: 'transfer_receive',
        actorName: params.actorName,
        actorRole: params.actorRole,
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

  cancelTransfer(params: { transferId: string; actorName: string; actorRole: RoleId }): TransferOrder {
    const tx = this.db.transaction((): TransferOrder => {
      const order = this.requireTransfer(params.transferId);
      if (order.status !== 'in_transit') {
        throw new HttpError(409, 'Отменить можно только перемещение в пути');
      }

      const nowIso = new Date().toISOString();
      this.db
        .prepare('UPDATE stock_levels SET transit = MAX(0, transit - ?) WHERE product_id = ? AND warehouse_id = ?')
        .run(order.quantity, order.product_id, order.to_warehouse_id);
      this.db
        .prepare('UPDATE stock_levels SET stock = stock + ? WHERE product_id = ? AND warehouse_id = ?')
        .run(order.quantity, order.product_id, order.from_warehouse_id);
      this.touchProduct(order.product_id, nowIso);

      this.db
        .prepare("UPDATE transfers SET status = 'cancelled', completed_at = ?, completed_by = ? WHERE id = ?")
        .run(nowIso, params.actorName, order.id);

      this.addLedger({
        action: 'transfer_cancel',
        actorName: params.actorName,
        actorRole: params.actorRole,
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
      .prepare('SELECT * FROM transfers WHERE id = ?')
      .get(transferId) as TransferRow | undefined;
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
    actorName: string;
    actorRole: RoleId;
  }): Product {
    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const tx = this.db.transaction((): Product => {
      this.requireProduct(params.productId);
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
          .prepare('UPDATE stock_levels SET stock = stock - ? WHERE product_id = ? AND warehouse_id = ?')
          .run(qty, params.productId, params.warehouseId);
      } else {
        this.db
          .prepare('UPDATE stock_levels SET stock = stock + ? WHERE product_id = ? AND warehouse_id = ?')
          .run(qty, params.productId, params.warehouseId);
      }

      const nowIso = new Date().toISOString();
      this.touchProduct(params.productId, nowIso);

      const action: LedgerActionType = params.mode === 'in' ? 'stock_in' : 'stock_out';
      this.addLedger({
        action,
        actorName: params.actorName,
        actorRole: params.actorRole,
        warehouseId: params.warehouseId,
        targetWarehouseId: null,
        productId: params.productId,
        sku: null,
        quantityDelta: params.mode === 'in' ? qty : -qty,
        details: `${params.mode === 'in' ? 'Приход' : 'Списание'} ${qty} шт.${params.comment ? ` (${params.comment})` : ''}`,
      });

      return this.assembleProducts().find((p) => p.id === params.productId)!;
    });

    return tx();
  }

  // --- Номенклатура и цены ---

  updateProduct(params: {
    productId: string;
    name?: string;
    sku?: string;
    category?: string;
    subgroup?: string;
    subcategory?: string;
    pricesUsd?: ProductPricesUsd;
    actorName: string;
    actorRole: RoleId;
  }): Product {
    const tx = this.db.transaction((): Product => {
      const product = this.requireProduct(params.productId);

      const name = params.name !== undefined && params.name.trim() ? params.name.trim() : product.name;
      const sku = params.sku !== undefined && params.sku.trim() ? params.sku.trim() : product.sku;
      const category =
        params.category !== undefined && params.category.trim() ? params.category.trim() : product.category;
      const subgroup = params.subgroup !== undefined ? params.subgroup.trim() : product.subgroup;
      const subcategory =
        params.subcategory !== undefined ? params.subcategory.trim() : product.subcategory;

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

      const duplicate = this.db
        .prepare('SELECT id FROM products WHERE sku = ? AND name = ? AND id != ?')
        .get(sku, name, params.productId);
      if (duplicate) {
        throw new HttpError(409, `Позиция «${sku} / ${name}» уже существует`);
      }

      this.db
        .prepare(`
          UPDATE products SET sku = ?, name = ?, category = ?, subgroup = ?, subcategory = ?,
            price_stop_usd = ?, price_partner_usd = ?, price_wholesale_usd = ?, price_retail_usd = ?, price_site_usd = ?,
            updated_at = ?, version = version + 1
          WHERE id = ?
        `)
        .run(
          sku, name, category, subgroup, subcategory,
          prices.stop, prices.partner, prices.wholesale, prices.retail, prices.site,
          new Date().toISOString(), params.productId,
        );

      this.addLedger({
        action: 'price_update',
        actorName: params.actorName,
        actorRole: params.actorRole,
        warehouseId: null,
        targetWarehouseId: null,
        productId: params.productId,
        sku,
        quantityDelta: null,
        details: `Обновлены карточка и цены USD (Стоп: $${prices.stop ?? '—'}, Партнер: $${prices.partner ?? '—'}, Опт: $${prices.wholesale ?? '—'}, Розница: $${prices.retail ?? '—'})`,
      });

      return this.assembleProducts().find((p) => p.id === params.productId)!;
    });

    return tx();
  }

  createProduct(params: {
    sku: string;
    name: string;
    category: string;
    subgroup?: string;
    subcategory: string;
    pricesUsd: ProductPricesUsd;
    initialStock: Record<WarehouseId, number>;
    actorName: string;
    actorRole: RoleId;
  }): Product {
    if (!params.sku.trim() || !params.name.trim()) {
      throw new HttpError(400, 'Артикул и номенклатура обязательны');
    }

    const tx = this.db.transaction((): Product => {
      const nowIso = new Date().toISOString();
      const id = `prd-${Date.now()}-${params.sku.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;

      const duplicate = this.db
        .prepare('SELECT id FROM products WHERE sku = ? AND name = ?')
        .get(params.sku.trim(), params.name.trim());
      if (duplicate) {
        throw new HttpError(409, `Позиция «${params.sku.trim()} / ${params.name.trim()}» уже существует`);
      }

      this.db
        .prepare(`
          INSERT INTO products (id, sku, name, category, subgroup, subcategory,
            price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
            is_archived, version, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
        `)
        .run(
          id, params.sku.trim(), params.name.trim(),
          params.category.trim() || 'Трансиверы',
          (params.subgroup ?? '').trim(), params.subcategory.trim(),
          sanitizePrice(params.pricesUsd.stop), sanitizePrice(params.pricesUsd.partner),
          sanitizePrice(params.pricesUsd.wholesale), sanitizePrice(params.pricesUsd.retail),
          sanitizePrice(params.pricesUsd.site), nowIso,
        );

      const warehouses = this.getWarehouses();
      const insertStock = this.db.prepare(
        'INSERT INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, 0, 0)',
      );
      let totalStock = 0;
      for (const w of warehouses) {
        const initial = Math.max(0, Math.round(Number(params.initialStock[w.id as WarehouseId] ?? 0)));
        totalStock += initial;
        insertStock.run(id, w.id, initial);
      }

      this.addLedger({
        action: 'product_create',
        actorName: params.actorName,
        actorRole: params.actorRole,
        warehouseId: null,
        targetWarehouseId: null,
        productId: id,
        sku: params.sku.trim(),
        quantityDelta: totalStock,
        details: `Добавлена новая позиция ${params.sku.trim()} (${params.name.trim()})`,
      });

      return this.assembleProducts().find((p) => p.id === id)!;
    });

    return tx();
  }

  // --- CSV импорт ---

  importCsv(params: {
    csvText: string;
    mode: 'update_prices' | 'replace_all';
    actorName: string;
    actorRole: RoleId;
  }): { importedCount: number; updatedCount: number } {
    const parsed = parseCatalogCsv(params.csvText);
    if (parsed.length === 0) {
      throw new HttpError(400, 'Не удалось распознать позиции в CSV файле');
    }

    const tx = this.db.transaction((): { importedCount: number; updatedCount: number } => {
      if (params.mode === 'replace_all') {
        // Закрываем открытые документы — после перезагрузки каталога ссылки на позиции исчезнут
        const releasedCount = (
          this.db
            .prepare("UPDATE reservations SET status = 'released', updated_at = ? WHERE status = 'active'")
            .run(new Date().toISOString())
        ).changes;
        const cancelledCount = (
          this.db
            .prepare("UPDATE transfers SET status = 'cancelled', completed_at = ? WHERE status = 'in_transit'")
            .run(new Date().toISOString())
        ).changes;

        this.db.prepare('DELETE FROM stock_levels').run();
        this.db.prepare('DELETE FROM products').run();

        const nowIso = new Date().toISOString();
        const insertProduct = this.db.prepare(`
          INSERT INTO products (id, sku, name, category, subgroup, subcategory,
            price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
            is_archived, version, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
        `);
        const insertStock = this.db.prepare(
          'INSERT INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?)',
        );
        const warehouses = this.getWarehouses();

        for (const item of parsed) {
          const p = item.product;
          insertProduct.run(
            p.id, p.sku, p.name, p.category, p.subgroup ?? '', p.subcategory ?? '',
            sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
            sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
            sanitizePrice(p.pricesUsd.site), nowIso,
          );
          for (const w of warehouses) {
            const bucket = (p.warehouses as Record<string, { stock: number; transit: number; reserve: number }>)[w.id] ?? {
              stock: 0, transit: 0, reserve: 0,
            };
            insertStock.run(p.id, w.id, Math.max(bucket.stock, bucket.reserve), bucket.transit, bucket.reserve);
          }
        }

        this.addLedger({
          action: 'csv_import',
          actorName: params.actorName,
          actorRole: params.actorRole,
          warehouseId: null,
          targetWarehouseId: null,
          productId: null,
          sku: null,
          quantityDelta: parsed.length,
          details: `Полная перезагрузка каталога из CSV (${parsed.length} позиций); закрыто резервов: ${releasedCount}, отменено перемещений: ${cancelledCount}`,
        });

        return { importedCount: parsed.length, updatedCount: 0 };
      }

      // update_prices: точечное обновление + добавление новых
      let updatedCount = 0;
      let addedCount = 0;
      const nowIso = new Date().toISOString();
      const warehouses = this.getWarehouses();

      const updateStmt = this.db.prepare(`
        UPDATE products SET
          price_stop_usd = ?, price_partner_usd = ?, price_wholesale_usd = ?, price_retail_usd = ?, price_site_usd = ?,
          category = ?, subgroup = ?, subcategory = ?, updated_at = ?, version = version + 1
        WHERE id = ?
      `);
      const insertProduct = this.db.prepare(`
        INSERT INTO products (id, sku, name, category, subgroup, subcategory,
          price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
          is_archived, version, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
      `);
      const insertStock = this.db.prepare(
        'INSERT OR IGNORE INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, 0, 0, 0)',
      );

      for (const item of parsed) {
        const p = item.product;
        const existing =
          (this.db
            .prepare('SELECT id FROM products WHERE sku = ? AND name = ?')
            .get(p.sku, p.name) as { id: string } | undefined) ??
          (this.db.prepare('SELECT id FROM products WHERE sku = ?').get(p.sku) as { id: string } | undefined);

        if (existing) {
          updateStmt.run(
            sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
            sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
            sanitizePrice(p.pricesUsd.site),
            p.category, p.subgroup ?? '', p.subcategory ?? '', nowIso, existing.id,
          );
          updatedCount += 1;
        } else {
          insertProduct.run(
            p.id, p.sku, p.name, p.category, p.subgroup ?? '', p.subcategory ?? '',
            sanitizePrice(p.pricesUsd.stop), sanitizePrice(p.pricesUsd.partner),
            sanitizePrice(p.pricesUsd.wholesale), sanitizePrice(p.pricesUsd.retail),
            sanitizePrice(p.pricesUsd.site), nowIso,
          );
          for (const w of warehouses) {
            insertStock.run(p.id, w.id);
          }
          addedCount += 1;
        }
      }

      this.addLedger({
        action: 'csv_import',
        actorName: params.actorName,
        actorRole: params.actorRole,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: updatedCount + addedCount,
        details: `Обновление прайса из CSV: обновлено ${updatedCount}, добавлено ${addedCount}`,
      });

      return { importedCount: addedCount, updatedCount };
    });

    return tx();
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
  warehouse_id: string;
  quantity: number;
  client_name: string;
  price_tier: string;
  comment: string;
  status: string;
  created_by: string;
  created_by_role: string;
  created_at: string;
  updated_at: string;
}

interface TransferRow {
  id: string;
  number: string;
  product_id: string;
  sku: string;
  product_name: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  quantity: number;
  status: string;
  comment: string;
  created_by: string;
  created_by_role: string;
  created_at: string;
  completed_at: string | null;
  completed_by: string | null;
}

function rowToReservation(r: ReservationRow): Reservation {
  return {
    id: r.id,
    number: r.number,
    productId: r.product_id,
    sku: r.sku,
    productName: r.product_name,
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
