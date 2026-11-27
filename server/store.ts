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
  type WarehouseStateSnapshot,
} from '../shared/types.ts';
import { parseCatalogCsv } from './csvParser.ts';

interface TeamMemberRecord extends TeamMember {
  pinHash?: string;
}

interface PersistedDb {
  products: Product[];
  transfers: TransferOrder[];
  reservations: Reservation[];
  ledger: LedgerEntry[];
  fx: FxRateInfo;
  teamMembers: TeamMemberRecord[];
  nextTransferSeq: number;
  nextReserveSeq: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'warehouse-db.json');
const SEED_CSV_FILE = path.resolve(
  process.cwd(),
  'public/assets/aistudio/__________________-_TDSheet_260fa5ba.csv',
);

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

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
    {
      id: 'usr-director',
      name: 'Руководитель',
      role: 'admin',
      title: 'Руководитель (Администратор)',
      hasPin: false,
      createdAt: nowIso,
    },
    {
      id: 'usr-manager-1',
      name: 'Менеджер 1',
      role: 'manager',
      title: 'Менеджер отдела продаж',
      hasPin: false,
      createdAt: nowIso,
    },
    {
      id: 'usr-manager-2',
      name: 'Менеджер 2',
      role: 'manager',
      title: 'Менеджер отдела продаж',
      hasPin: false,
      createdAt: nowIso,
    },
    {
      id: 'usr-storekeeper',
      name: 'Кладовщик',
      role: 'storekeeper',
      title: 'Старший кладовщик',
      hasPin: false,
      createdAt: nowIso,
    },
  ];
}

function buildInitialDbFromCsv(): PersistedDb {
  let csvText = '';
  if (fs.existsSync(SEED_CSV_FILE)) {
    csvText = fs.readFileSync(SEED_CSV_FILE, 'utf8');
  }

  const parsedItems = parseCatalogCsv(csvText);
  const products: Product[] = [];
  const reservations: Reservation[] = [];
  const transfers: TransferOrder[] = [];
  const ledger: LedgerEntry[] = [];

  let nextTransferSeq = 101;
  let nextReserveSeq = 501;
  const nowIso = new Date().toISOString();

  for (const item of parsedItems) {
    const prod = item.product;
    products.push(prod);

    // Create matching active reservations from CSV initial reserve values
    (['msk', 'spb', 'rov'] as WarehouseId[]).forEach((whId) => {
      const bucket = prod.warehouses[whId];
      if (bucket.reserve > 0) {
        // Ensure physical stock covers reserve for initial seed consistency
        if (bucket.stock < bucket.reserve) {
          bucket.stock = bucket.reserve;
        }
        const resNum = `RES-${nextReserveSeq++}`;
        reservations.push({
          id: `res-init-${prod.id}-${whId}`,
          number: resNum,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          warehouseId: whId,
          quantity: bucket.reserve,
          clientName: 'Импорт из прайс-листа (текущий резерв)',
          priceTier: 'wholesale',
          comment: 'Начальный остаток резерва из загруженной таблицы',
          status: 'active',
          createdBy: 'Система импорта',
          createdByRole: 'admin',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      if (bucket.transit > 0) {
        const fromWh: WarehouseId = whId === 'msk' ? 'spb' : 'msk';
        const trNum = `MOV-${nextTransferSeq++}`;
        transfers.push({
          id: `tr-init-${prod.id}-${whId}`,
          number: trNum,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          fromWarehouse: fromWh,
          toWarehouse: whId,
          quantity: bucket.transit,
          status: 'in_transit',
          comment: 'Начальный транзит из прайс-листа',
          createdBy: 'Система импорта',
          createdByRole: 'admin',
          createdAt: nowIso,
          completedAt: null,
          completedBy: null,
        });
      }
    });
  }

  ledger.push({
    id: `ldg-init-${Date.now()}`,
    timestamp: nowIso,
    action: 'csv_import',
    actorName: 'Система',
    actorRole: 'admin',
    warehouseId: null,
    targetWarehouseId: null,
    productId: null,
    sku: null,
    quantityDelta: products.length,
    details: `Первичная загрузка каталога из CSV (${products.length} позиций) с распределением по складам Москва, Питер и Ростов`,
  });

  return {
    products,
    transfers,
    reservations,
    ledger,
    fx: {
      usdToRub: 98.5,
      cbrRate: 98.5,
      markupPercent: 0,
      manualOverride: null,
      source: 'Базовый курс (ожидание синхронизации)',
      updatedAt: nowIso,
      cbrDate: nowIso.slice(0, 10),
    },
    teamMembers: buildDefaultTeamMembers(),
    nextTransferSeq,
    nextReserveSeq,
  };
}

class WarehouseStore {
  private db: PersistedDb;
  private lastFxFetchMs = 0;

  constructor() {
    this.db = this.loadOrSeed();
  }

  private loadOrSeed(): PersistedDb {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as PersistedDb;
        if (Array.isArray(parsed.products) && parsed.products.length > 0) {
          let changed = false;
          if (!Array.isArray(parsed.teamMembers) || parsed.teamMembers.length === 0) {
            parsed.teamMembers = buildDefaultTeamMembers();
            changed = true;
          }
          // Ensure subgroup field exists on products migrated from v1
          if (parsed.products.some((p) => p.subgroup === undefined)) {
            if (fs.existsSync(SEED_CSV_FILE)) {
              const csvProducts = parseCatalogCsv(fs.readFileSync(SEED_CSV_FILE, 'utf8'));
              const mapById = new Map(csvProducts.map((x) => [x.product.id, x.product]));
              for (const prod of parsed.products) {
                const ref = mapById.get(prod.id);
                if (ref) {
                  prod.subgroup = ref.subgroup;
                  prod.subcategory = ref.subcategory;
                } else if (prod.subgroup === undefined) {
                  prod.subgroup = '';
                }
              }
            } else {
              for (const prod of parsed.products) {
                if (prod.subgroup === undefined) prod.subgroup = '';
              }
            }
            changed = true;
          }
          if (changed) {
            this.persist(parsed);
          }
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read existing warehouse DB, re-seeding from CSV:', err);
    }

    const seeded = buildInitialDbFromCsv();
    this.persist(seeded);
    return seeded;
  }

  private persist(data: PersistedDb = this.db): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  private addLedger(entry: Omit<LedgerEntry, 'id' | 'timestamp'>): void {
    this.db.ledger.unshift({
      id: `ldg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    });
    if (this.db.ledger.length > 500) {
      this.db.ledger.length = 500;
    }
  }

  private recalcEffectiveFx(): void {
    const base = this.db.fx.manualOverride ?? this.db.fx.cbrRate;
    const effective = base * (1 + this.db.fx.markupPercent / 100);
    this.db.fx.usdToRub = Number(effective.toFixed(2));
  }

  async syncFxRate(force = false): Promise<FxRateInfo> {
    const now = Date.now();
    if (!force && now - this.lastFxFetchMs < 1000 * 60 * 30) {
      return this.db.fx;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const cbrRes = await fetch('https://www.cbr-xml-daily.ru/daily_json.js', {
        signal: controller.signal,
      });
      if (cbrRes.ok) {
        const json = (await cbrRes.json()) as {
          Date?: string;
          Valute?: { USD?: { Value?: number } };
        };
        const usdVal = json?.Valute?.USD?.Value;
        if (typeof usdVal === 'number' && Number.isFinite(usdVal) && usdVal > 0) {
          this.db.fx.cbrRate = Number(usdVal.toFixed(4));
          this.db.fx.source = 'ЦБ РФ (cbr-xml-daily.ru)';
          this.db.fx.cbrDate = json.Date ? json.Date.slice(0, 10) : new Date().toISOString().slice(0, 10);
          this.db.fx.updatedAt = new Date().toISOString();
          this.recalcEffectiveFx();
          this.lastFxFetchMs = now;
          this.persist();
          return this.db.fx;
        }
      }
    } catch {
      // Fallback below
    } finally {
      clearTimeout(timeout);
    }

    const fallbackController = new AbortController();
    const fallbackTimeout = setTimeout(() => fallbackController.abort(), 5000);
    try {
      const erRes = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: fallbackController.signal,
      });
      if (erRes.ok) {
        const json = (await erRes.json()) as {
          rates?: { RUB?: number };
          time_last_update_utc?: string;
        };
        const rubVal = json?.rates?.RUB;
        if (typeof rubVal === 'number' && Number.isFinite(rubVal) && rubVal > 0) {
          this.db.fx.cbrRate = Number(rubVal.toFixed(4));
          this.db.fx.source = 'ExchangeRate API (open.er-api.com)';
          this.db.fx.cbrDate = new Date().toISOString().slice(0, 10);
          this.db.fx.updatedAt = new Date().toISOString();
          this.recalcEffectiveFx();
          this.lastFxFetchMs = now;
          this.persist();
          return this.db.fx;
        }
      }
    } catch {
      // Keep last known rate
    } finally {
      clearTimeout(fallbackTimeout);
    }

    return this.db.fx;
  }

  updateFxSettings(params: {
    manualOverride: number | null;
    markupPercent: number;
  }): FxRateInfo {
    this.db.fx.manualOverride = params.manualOverride;
    this.db.fx.markupPercent = params.markupPercent;
    this.db.fx.updatedAt = new Date().toISOString();
    this.recalcEffectiveFx();
    this.persist();
    return this.db.fx;
  }

  getTeamMembers(): TeamMember[] {
    return this.db.teamMembers.map(({ pinHash: _omit, ...rest }) => rest);
  }

  authenticateMember(params: {
    memberId?: string;
    role?: RoleId;
    userName?: string;
    passcode?: string;
  }): { memberId: string; role: RoleId; userName: string } {
    if (params.memberId) {
      const member = this.db.teamMembers.find((m) => m.id === params.memberId);
      if (!member) {
        throw new HttpError(404, 'Сотрудник не найден');
      }
      if (member.role === 'admin' && !verifyAdminPasscode(params.passcode)) {
        throw new HttpError(403, 'Неверный пароль администратора');
      }
      if (member.hasPin && !verifyPin(params.passcode, member.pinHash)) {
        throw new HttpError(403, 'Неверный ПИН-код сотрудника');
      }
      return {
        memberId: member.id,
        role: member.role,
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
    const fallbackMember = this.db.teamMembers.find((m) => m.role === role);
    if (fallbackMember?.hasPin && !verifyPin(params.passcode, fallbackMember.pinHash)) {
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

  addTeamMember(params: {
    name: string;
    role: RoleId;
    title: string;
    pin?: string;
  }): TeamMember {
    const cleanName = params.name.trim();
    if (!cleanName) {
      throw new HttpError(400, 'Укажите имя сотрудника');
    }
    const pin = params.pin?.trim() ?? '';
    const record: TeamMemberRecord = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName.slice(0, 60),
      role: params.role,
      title: params.title.trim().slice(0, 80) || ROLE_DEFINITIONS[params.role].title,
      hasPin: pin.length > 0,
      pinHash: pin.length > 0 ? hashPin(pin) : undefined,
      createdAt: new Date().toISOString(),
    };
    this.db.teamMembers.push(record);
    this.persist();
    const { pinHash: _omit, ...publicRecord } = record;
    return publicRecord;
  }

  removeTeamMember(memberId: string): void {
    const target = this.db.teamMembers.find((m) => m.id === memberId);
    if (!target) {
      throw new HttpError(404, 'Сотрудник не найден');
    }
    if (target.role === 'admin') {
      const adminCount = this.db.teamMembers.filter((m) => m.role === 'admin').length;
      if (adminCount <= 1) {
        throw new HttpError(409, 'В системе должен оставаться хотя бы один администратор');
      }
    }
    this.db.teamMembers = this.db.teamMembers.filter((m) => m.id !== memberId);
    this.persist();
  }

  getSnapshot(): WarehouseStateSnapshot {
    return {
      products: this.db.products,
      transfers: this.db.transfers,
      reservations: this.db.reservations,
      ledger: this.db.ledger,
      fx: this.db.fx,
      warehouses: WAREHOUSES,
      teamMembers: this.getTeamMembers(),
    };
  }

  getProducts(): Product[] {
    return this.db.products;
  }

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
    const product = this.db.products.find((p) => p.id === params.productId);
    if (!product) {
      throw new HttpError(404, 'Позиция не найдена');
    }

    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const bucket = product.warehouses[params.warehouseId];
    const available = bucket.stock - bucket.reserve;
    if (available < qty) {
      throw new HttpError(
        409,
        `Недостаточно свободного остатка на выбранном складе (доступно: ${Math.max(0, available)} шт.)`,
      );
    }

    const nowIso = new Date().toISOString();
    bucket.reserve += qty;
    product.updatedAt = nowIso;

    const reservation: Reservation = {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      number: `RES-${this.db.nextReserveSeq++}`,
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

    this.db.reservations.unshift(reservation);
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

    this.persist();
    return reservation;
  }

  releaseReserve(params: {
    reservationId: string;
    actorName: string;
    actorRole: RoleId;
  }): Reservation {
    const res = this.db.reservations.find((r) => r.id === params.reservationId);
    if (!res) {
      throw new HttpError(404, 'Резерв не найден');
    }
    if (res.status !== 'active') {
      throw new HttpError(409, 'Резерв уже закрыт');
    }

    const product = this.db.products.find((p) => p.id === res.productId);
    const nowIso = new Date().toISOString();

    if (product) {
      const bucket = product.warehouses[res.warehouseId];
      bucket.reserve = Math.max(0, bucket.reserve - res.quantity);
      product.updatedAt = nowIso;
    }

    res.status = 'released';
    res.updatedAt = nowIso;

    this.addLedger({
      action: 'reserve_release',
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: res.warehouseId,
      targetWarehouseId: null,
      productId: res.productId,
      sku: res.sku,
      quantityDelta: -res.quantity,
      details: `Снят резерв ${res.number} (${res.quantity} шт., клиент: ${res.clientName})`,
    });

    this.persist();
    return res;
  }

  fulfillReserve(params: {
    reservationId: string;
    actorName: string;
    actorRole: RoleId;
  }): Reservation {
    const res = this.db.reservations.find((r) => r.id === params.reservationId);
    if (!res) {
      throw new HttpError(404, 'Резерв не найден');
    }
    if (res.status !== 'active') {
      throw new HttpError(409, 'Резерв уже закрыт');
    }

    const product = this.db.products.find((p) => p.id === res.productId);
    const nowIso = new Date().toISOString();

    if (product) {
      const bucket = product.warehouses[res.warehouseId];
      if (bucket.stock < res.quantity) {
        throw new HttpError(409, 'Недостаточно физического остатка на складе для отгрузки');
      }
      bucket.reserve = Math.max(0, bucket.reserve - res.quantity);
      bucket.stock = Math.max(0, bucket.stock - res.quantity);
      product.updatedAt = nowIso;
    }

    res.status = 'fulfilled';
    res.updatedAt = nowIso;

    this.addLedger({
      action: 'reserve_fulfill',
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: res.warehouseId,
      targetWarehouseId: null,
      productId: res.productId,
      sku: res.sku,
      quantityDelta: -res.quantity,
      details: `Отгружен резерв ${res.number} (${res.quantity} шт., клиент: ${res.clientName})`,
    });

    this.persist();
    return res;
  }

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

    const product = this.db.products.find((p) => p.id === params.productId);
    if (!product) {
      throw new HttpError(404, 'Позиция не найдена');
    }

    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const fromBucket = product.warehouses[params.fromWarehouse];
    const toBucket = product.warehouses[params.toWarehouse];
    const available = fromBucket.stock - fromBucket.reserve;

    if (available < qty) {
      throw new HttpError(
        409,
        `Недостаточно свободного остатка для перемещения (доступно: ${Math.max(0, available)} шт.)`,
      );
    }

    const nowIso = new Date().toISOString();
    fromBucket.stock -= qty;

    const status = params.instantReceive ? 'received' : 'in_transit';
    if (params.instantReceive) {
      toBucket.stock += qty;
    } else {
      toBucket.transit += qty;
    }
    product.updatedAt = nowIso;

    const order: TransferOrder = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      number: `MOV-${this.db.nextTransferSeq++}`,
      productId: product.id,
      sku: product.sku,
      productName: product.name,
      fromWarehouse: params.fromWarehouse,
      toWarehouse: params.toWarehouse,
      quantity: qty,
      status,
      comment: params.comment.trim(),
      createdBy: params.actorName,
      createdByRole: params.actorRole,
      createdAt: nowIso,
      completedAt: params.instantReceive ? nowIso : null,
      completedBy: params.instantReceive ? params.actorName : null,
    };

    this.db.transfers.unshift(order);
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

    this.persist();
    return order;
  }

  receiveTransfer(params: {
    transferId: string;
    actorName: string;
    actorRole: RoleId;
  }): TransferOrder {
    const order = this.db.transfers.find((t) => t.id === params.transferId);
    if (!order) {
      throw new HttpError(404, 'Перемещение не найдено');
    }
    if (order.status !== 'in_transit') {
      throw new HttpError(409, 'Перемещение уже завершено');
    }

    const product = this.db.products.find((p) => p.id === order.productId);
    const nowIso = new Date().toISOString();

    if (product) {
      const toBucket = product.warehouses[order.toWarehouse];
      toBucket.transit = Math.max(0, toBucket.transit - order.quantity);
      toBucket.stock += order.quantity;
      product.updatedAt = nowIso;
    }

    order.status = 'received';
    order.completedAt = nowIso;
    order.completedBy = params.actorName;

    this.addLedger({
      action: 'transfer_receive',
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: order.fromWarehouse,
      targetWarehouseId: order.toWarehouse,
      productId: order.productId,
      sku: order.sku,
      quantityDelta: order.quantity,
      details: `Принято на склад по перемещению ${order.number}: ${order.quantity} шт.`,
    });

    this.persist();
    return order;
  }

  cancelTransfer(params: {
    transferId: string;
    actorName: string;
    actorRole: RoleId;
  }): TransferOrder {
    const order = this.db.transfers.find((t) => t.id === params.transferId);
    if (!order) {
      throw new HttpError(404, 'Перемещение не найдено');
    }
    if (order.status !== 'in_transit') {
      throw new HttpError(409, 'Отменить можно только перемещение в пути');
    }

    const product = this.db.products.find((p) => p.id === order.productId);
    const nowIso = new Date().toISOString();

    if (product) {
      const toBucket = product.warehouses[order.toWarehouse];
      const fromBucket = product.warehouses[order.fromWarehouse];
      toBucket.transit = Math.max(0, toBucket.transit - order.quantity);
      fromBucket.stock += order.quantity;
      product.updatedAt = nowIso;
    }

    order.status = 'cancelled';
    order.completedAt = nowIso;
    order.completedBy = params.actorName;

    this.addLedger({
      action: 'transfer_cancel',
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: order.fromWarehouse,
      targetWarehouseId: order.toWarehouse,
      productId: order.productId,
      sku: order.sku,
      quantityDelta: order.quantity,
      details: `Отменено перемещение ${order.number}: возврат ${order.quantity} шт. на исходный склад`,
    });

    this.persist();
    return order;
  }

  adjustStock(params: {
    productId: string;
    warehouseId: WarehouseId;
    mode: 'in' | 'out';
    quantity: number;
    comment: string;
    actorName: string;
    actorRole: RoleId;
  }): Product {
    const product = this.db.products.find((p) => p.id === params.productId);
    if (!product) {
      throw new HttpError(404, 'Позиция не найдена');
    }

    const qty = Math.round(params.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new HttpError(400, 'Количество должно быть больше нуля');
    }

    const bucket = product.warehouses[params.warehouseId];
    if (params.mode === 'out') {
      const available = bucket.stock - bucket.reserve;
      if (available < qty) {
        throw new HttpError(
          409,
          `Нельзя списать больше свободного остатка (доступно: ${Math.max(0, available)} шт.)`,
        );
      }
      bucket.stock -= qty;
    } else {
      bucket.stock += qty;
    }

    product.updatedAt = new Date().toISOString();

    const action: LedgerActionType = params.mode === 'in' ? 'stock_in' : 'stock_out';
    this.addLedger({
      action,
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: params.warehouseId,
      targetWarehouseId: null,
      productId: product.id,
      sku: product.sku,
      quantityDelta: params.mode === 'in' ? qty : -qty,
      details: `${params.mode === 'in' ? 'Приход' : 'Списание'} ${qty} шт.${params.comment ? ` (${params.comment})` : ''}`,
    });

    this.persist();
    return product;
  }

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
    const product = this.db.products.find((p) => p.id === params.productId);
    if (!product) {
      throw new HttpError(404, 'Позиция не найдена');
    }

    if (params.name !== undefined && params.name.trim()) product.name = params.name.trim();
    if (params.sku !== undefined && params.sku.trim()) product.sku = params.sku.trim();
    if (params.category !== undefined && params.category.trim()) product.category = params.category.trim();
    if (params.subgroup !== undefined) product.subgroup = params.subgroup.trim();
    if (params.subcategory !== undefined) product.subcategory = params.subcategory.trim();
    if (params.pricesUsd) {
      product.pricesUsd = {
        stop: sanitizePrice(params.pricesUsd.stop),
        partner: sanitizePrice(params.pricesUsd.partner),
        wholesale: sanitizePrice(params.pricesUsd.wholesale),
        retail: sanitizePrice(params.pricesUsd.retail),
        site: sanitizePrice(params.pricesUsd.site),
      };
    }

    product.updatedAt = new Date().toISOString();
    this.addLedger({
      action: 'price_update',
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: null,
      targetWarehouseId: null,
      productId: product.id,
      sku: product.sku,
      quantityDelta: null,
      details: `Обновлены карточка и цены USD (Стоп: $${product.pricesUsd.stop ?? '—'}, Партнер: $${product.pricesUsd.partner ?? '—'}, Опт: $${product.pricesUsd.wholesale ?? '—'}, Розница: $${product.pricesUsd.retail ?? '—'})`,
    });

    this.persist();
    return product;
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
    const nowIso = new Date().toISOString();
    const product: Product = {
      id: `prd-${Date.now()}-${params.sku.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`,
      sku: params.sku.trim(),
      name: params.name.trim(),
      category: params.category.trim() || 'Трансиверы',
      subgroup: (params.subgroup ?? '').trim(),
      subcategory: params.subcategory.trim(),
      pricesUsd: {
        stop: sanitizePrice(params.pricesUsd.stop),
        partner: sanitizePrice(params.pricesUsd.partner),
        wholesale: sanitizePrice(params.pricesUsd.wholesale),
        retail: sanitizePrice(params.pricesUsd.retail),
        site: sanitizePrice(params.pricesUsd.site),
      },
      warehouses: {
        msk: { stock: Math.max(0, Math.round(params.initialStock.msk || 0)), transit: 0, reserve: 0 },
        spb: { stock: Math.max(0, Math.round(params.initialStock.spb || 0)), transit: 0, reserve: 0 },
        rov: { stock: Math.max(0, Math.round(params.initialStock.rov || 0)), transit: 0, reserve: 0 },
      },
      updatedAt: nowIso,
    };

    this.db.products.unshift(product);
    this.addLedger({
      action: 'product_create',
      actorName: params.actorName,
      actorRole: params.actorRole,
      warehouseId: null,
      targetWarehouseId: null,
      productId: product.id,
      sku: product.sku,
      quantityDelta:
        product.warehouses.msk.stock + product.warehouses.spb.stock + product.warehouses.rov.stock,
      details: `Добавлена новая позиция ${product.sku} (${product.name})`,
    });

    this.persist();
    return product;
  }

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

    if (params.mode === 'replace_all') {
      this.db.products = parsed.map((p) => p.product);
      this.addLedger({
        action: 'csv_import',
        actorName: params.actorName,
        actorRole: params.actorRole,
        warehouseId: null,
        targetWarehouseId: null,
        productId: null,
        sku: null,
        quantityDelta: parsed.length,
        details: `Полная перезагрузка каталога из CSV (${parsed.length} позиций)`,
      });
      this.persist();
      return { importedCount: parsed.length, updatedCount: 0 };
    }

    let updatedCount = 0;
    let addedCount = 0;

    for (const item of parsed) {
      const existing = this.db.products.find(
        (p) => p.sku === item.product.sku && p.name === item.product.name,
      ) ?? this.db.products.find((p) => p.sku === item.product.sku);

      if (existing) {
        existing.pricesUsd = item.product.pricesUsd;
        existing.category = item.product.category;
        existing.subgroup = item.product.subgroup;
        existing.subcategory = item.product.subcategory;
        existing.updatedAt = new Date().toISOString();
        updatedCount += 1;
      } else {
        this.db.products.push(item.product);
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

    this.persist();
    return { importedCount: addedCount, updatedCount };
  }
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

export const warehouseStore = new WarehouseStore();
