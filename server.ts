import 'dotenv/config';
import { runtimeConfig } from './server/runtime.ts';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {
  ROLE_DEFINITIONS,
  type AuthSessionResponse,
  type CsvDistributionStrategy,
  type LedgerActionGroup,
  type PriceTierKey,
  type ProductLifecycleFilter,
  type ProductSaleState,
  type RoleId,
  type RolePermissions,
  type ServerIdentityContext,
  type TaxonomyLevel,
  type WarehouseId,
} from './shared/types.ts';
import { iterateCatalogCsvLines, iterateWarehousekeeperCsvLines } from './server/csvParser.ts';
import { HttpError, LEGACY_TENANT_ID, runWithTenantScope, warehouseStore } from './server/store.ts';

interface AuthenticatedRequest extends Request {
  auth?: ServerIdentityContext & {
    memberId: string;
    login: string;
    role: RoleId;
    userName: string;
    permissions: RolePermissions;
    impersonatedBy: string | null;
    token: string;
    source: 'bearer' | 'cookie';
  };
}

const SESSION_COOKIE_NAME = 'opticstock_session';
const SESSION_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 7;
const VALID_ROLES = new Set<RoleId>(['manager', 'storekeeper', 'admin']);
const VALID_TIERS = new Set<PriceTierKey>(['stop', 'partner', 'wholesale', 'retail', 'site']);
const VALID_DISTRIBUTIONS = new Set<CsvDistributionStrategy>([
  'single_warehouse',
  'equal',
  'ratio_50_30_20',
]);
const VALID_LEDGER_GROUPS = new Set<LedgerActionGroup>([
  'all',
  'stock',
  'reserves',
  'pricing',
  'admin',
]);

function actorCtx(req: AuthenticatedRequest) {
  return {
    actorId: req.auth!.memberId,
    userId: req.auth!.userId,
    membershipId: req.auth!.membershipId,
    tenantId: req.auth!.tenantId,
    actorName: req.auth!.userName,
    actorRole: req.auth!.role,
    impersonatedBy: req.auth!.impersonatedBy,
  };
}

function parseAuditDateParam(raw: unknown, label: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed) || Number.isNaN(Date.parse(trimmed))) {
    throw new HttpError(400, `Некорректный формат даты «${label}»`);
  }
  return trimmed;
}


function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.get('x-forwarded-proto');
  if (!proto) return false;
  return proto.split(',')[0].trim().toLowerCase() === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const encoded = encodeURIComponent(token);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encoded}`,
    'Path=/',
    `Max-Age=${SESSION_COOKIE_MAX_AGE_SEC}`,
    'HttpOnly',
    isHttpsRequest(req) ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    isHttpsRequest(req) ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function extractTokenAndSource(req: Request): {
  token: string | undefined;
  source: 'bearer' | 'cookie' | 'none';
} {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookieToken = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return { token: undefined, source: 'none' };
}

function isSameOriginIfPresent(req: Request): boolean {
  const origin = req.get('origin');
  const host = req.get('host');
  if (!origin || !host) return true;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

function isCookieCsrfBlocked(req: Request, source: 'bearer' | 'cookie' | 'none'): boolean {
  if (source !== 'cookie') return false;
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  if (req.get('X-Requested-With') !== 'OpticStock') return true;
  if (!isSameOriginIfPresent(req)) return true;
  return false;
}

// D004 (NS-210): per-session sliding-window API rate limit (120 req/min default).
const SESSION_API_RATE_WINDOW_MS = 60_000;
const sessionApiRateBuckets = new Map<string, number[]>();

function getSessionApiRateLimitMax(): number {
  const raw = Number(process.env.OPTICSTOCK_SESSION_RATE_LIMIT_MAX);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 120;
}

function checkSessionApiRateLimit(token: string): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const limit = getSessionApiRateLimitMax();
  const now = Date.now();
  const cutoff = now - SESSION_API_RATE_WINDOW_MS;
  const recent = (sessionApiRateBuckets.get(token) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= limit) {
    sessionApiRateBuckets.set(token, recent);
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + SESSION_API_RATE_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  sessionApiRateBuckets.set(token, recent);
  // Bound map memory if many sessions rotate over long uptime.
  if (sessionApiRateBuckets.size > 5_000) {
    for (const [key, timestamps] of sessionApiRateBuckets.entries()) {
      if (timestamps.every((ts) => ts <= cutoff)) sessionApiRateBuckets.delete(key);
    }
  }
  return { allowed: true };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, source } = extractTokenAndSource(req);
  if (isCookieCsrfBlocked(req, source)) {
    res.status(403).json({ error: 'Отклонён запрос без подтверждения источника приложения' });
    return;
  }

  const session = warehouseStore.verifySessionToken(token);
  if (!session || !token || source === 'none') {
    res.status(401).json({ error: 'Требуется авторизация сессии' });
    return;
  }
  const rateCheck = checkSessionApiRateLimit(token);
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
    res.status(429).json({
      code: 'RATE_LIMITED',
      error: 'Превышен лимит запросов для текущей сессии. Повторите позже.',
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    });
    return;
  }
  req.auth = {
    userId: session.userId,
    membershipId: session.membershipId,
    tenantId: session.tenantId,
    memberId: session.memberId,
    login: session.login,
    role: session.role,
    userName: session.userName,
    permissions: ROLE_DEFINITIONS[session.role].permissions,
    impersonatedBy: session.impersonatedBy,
    token,
    source,
  };
  runWithTenantScope(req.auth, next);
}

function requirePermission(perm: keyof RolePermissions) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Требуется авторизация сессии' });
      return;
    }
    if (!req.auth.permissions[perm]) {
      res.status(403).json({
        error: `Недостаточно прав для роли «${ROLE_DEFINITIONS[req.auth.role].title}»`,
      });
      return;
    }
    next();
  };
}

function buildSessionPayload(params: {
  token: string;
  memberId: string;
  login: string;
  role: RoleId;
  userName: string;
  impersonatedBy: string | null;
}): AuthSessionResponse {
  return {
    token: params.token,
    memberId: params.memberId,
    login: params.login,
    role: params.role,
    userName: params.userName,
    permissions: ROLE_DEFINITIONS[params.role].permissions,
    impersonatedBy: params.impersonatedBy,
  };
}


const EXPORT_MAX_ROWS = 50_000;
const EXPORT_MAX_BYTES = 20 * 1024 * 1024;
const EXPORT_MAX_COLUMNS = 64;
const EXPORT_MAX_CELL_BYTES = 16 * 1024;
const EXPORT_MAX_RUNTIME_MS = 120_000;
const EXPORT_STORAGE_DIR = path.resolve(
  process.env.EXPORT_STORAGE_DIR || path.join(os.homedir(), '.opticstock', 'private-exports'),
);
let exportWorkerBusy = false;
let exportWorkerTimer: ReturnType<typeof setInterval> | null = null;
let exportCleanupTimer: ReturnType<typeof setInterval> | null = null;

function ensurePrivateExportDirectory(): void {
  const relative = path.relative(path.resolve(process.cwd()), EXPORT_STORAGE_DIR);
  if (!relative.startsWith('..') && !path.isAbsolute(relative)) {
    throw new Error('EXPORT_STORAGE_DIR must be outside the application repository');
  }
  fs.mkdirSync(EXPORT_STORAGE_DIR, { recursive: true, mode: 0o700 });
  const storageStat = fs.lstatSync(EXPORT_STORAGE_DIR);
  if (storageStat.isSymbolicLink() || !storageStat.isDirectory()) throw new Error('Export storage must be a real private directory');
  try { fs.chmodSync(EXPORT_STORAGE_DIR, 0o700); } catch { /* platform may not support POSIX modes */ }
}

function safeExportJobDto(row: Record<string, unknown>) {
  const warehouseIds = JSON.parse(String(row.warehouse_ids_json ?? '[]')) as string[];
  const operational = row.export_kind === 'warehouse_operational';
  return {
    jobId: row.job_id,
    state: row.state,
    progress: { processed: row.progress_processed ?? 0, total: row.progress_total ?? 0 },
    createdAt: row.created_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    expiresAt: row.expires_at,
    rowCount: row.row_count,
    byteSize: row.byte_size,
    errorCode: row.error_code,
    schemaVersion: row.schema_version,
    purpose: operational ? 'read-only warehouse operations' : 'authorized tenant catalogue',
    exportKind: row.export_kind,
    warehouseIds,
    archivePolicy: 'active-products-only',
    fields: operational
      ? ['sku', 'name', 'category', 'subcategory', 'minStock', 'grantedWarehouse.stock', 'grantedWarehouse.transit', 'grantedWarehouse.reserve']
      : ['sku', 'name', 'category', 'subcategory', 'pricesUsd.*', 'selectedWarehouse.stock', 'selectedWarehouse.transit', 'selectedWarehouse.reserve'],
  };
}

function writeCsvLinesToFile(
  filePath: string,
  lines: Iterable<string>,
  deadline: number,
  onProgress?: (processed: number) => void,
): { rowCount: number; byteSize: number; sha256: string } {
  const fd = fs.openSync(filePath, 'wx', 0o600);
  const hash = crypto.createHash('sha256');
  let byteSize = 0;
  let lineIndex = 0;
  let rowCount = 0;
  const writeChunk = (value: string) => {
    const buffer = Buffer.from(value, 'utf8');
    if (byteSize + buffer.length > EXPORT_MAX_BYTES) throw new Error('RESOURCE_LIMIT');
    let offset = 0;
    while (offset < buffer.length) {
      offset += fs.writeSync(fd, buffer, offset, buffer.length - offset);
    }
    hash.update(buffer);
    byteSize += buffer.length;
  };
  try {
    writeChunk('\uFEFF');
    for (const line of lines) {
      if (Date.now() > deadline) throw new Error('RESOURCE_LIMIT');
      if (lineIndex > 0) {
        writeChunk('\r\n');
        rowCount += 1;
        if (rowCount > EXPORT_MAX_ROWS) throw new Error('RESOURCE_LIMIT');
        if (rowCount % 500 === 0) onProgress?.(rowCount);
      }
      writeChunk(line);
      lineIndex += 1;
    }
    if (lineIndex === 0) throw new Error('EMPTY_EXPORT');
    onProgress?.(rowCount);
    fs.fsyncSync(fd);
    return { rowCount, byteSize, sha256: hash.digest('hex') };
  } finally {
    fs.closeSync(fd);
  }
}

async function processNextCatalogExport(): Promise<void> {
  if (exportWorkerBusy) return;
  exportWorkerBusy = true;
  let tempPath = '';
  let finalPath = '';
  let claimed: Record<string, unknown> | null = null;
  try {
    claimed = warehouseStore.claimNextCatalogExportJob();
    if (!claimed) return;
    const jobId = String(claimed.job_id);
    const tenantId = String(claimed.tenant_id);
    const membershipId = String(claimed.requester_membership_id);
    const role = String(claimed.requester_role);
    const warehouseIds = JSON.parse(String(claimed.warehouse_ids_json)) as string[];
    const filters = JSON.parse(String(claimed.filters_json)) as { search?: string; category?: string };
    const started = Date.now();

    ensurePrivateExportDirectory();
    const storageKey = crypto.randomUUID();
    tempPath = path.join(EXPORT_STORAGE_DIR, storageKey + '.tmp');
    finalPath = path.join(EXPORT_STORAGE_DIR, storageKey + '.csv');

    let expectedRowCount = 0;
    const output = runWithTenantScope(tenantId, () => {
      warehouseStore.assertCatalogExportRequester(membershipId, role);
      const checkCells = (products: Array<{ sku: string; name: string; category: string; subcategory: string }>,
        warehouses: Array<{ shortName: string }>) => {
        const cells = products.flatMap((p) => [p.sku, p.name, p.category, p.subcategory]);
        cells.push(...warehouses.map((w) => w.shortName));
        if (cells.some((cell) => Buffer.byteLength(String(cell ?? ''), 'utf8') > EXPORT_MAX_CELL_BYTES)) {
          throw new Error('RESOURCE_LIMIT');
        }
      };
      if (role === 'admin') {
        const warehouses = warehouseStore.listWarehouses()
          .filter((w) => w.isActive && warehouseIds.includes(w.id));
        if (warehouses.length !== warehouseIds.length) throw new Error('EXPORT_SCOPE_REVOKED');
        const firstPage = warehouseStore.queryProductsPaginated({
          page: 1, limit: 200, search: filters.search, category: filters.category,
        });
        if (firstPage.total > EXPORT_MAX_ROWS) throw new Error('RESOURCE_LIMIT');
        expectedRowCount = firstPage.total;
        const columnCount = 12 + warehouses.length;
        if (columnCount > EXPORT_MAX_COLUMNS) throw new Error('RESOURCE_LIMIT');
        warehouseStore.updateCatalogExportProgress(tenantId, jobId, 0, firstPage.total);
        const lines = function* (): Iterable<string> {
          const totalPages = Math.max(1, firstPage.totalPages);
          for (let page = 1; page <= totalPages; page += 1) {
            const result = page === 1 ? firstPage : warehouseStore.queryProductsPaginated({
              page, limit: 200, search: filters.search, category: filters.category,
            });
            if (result.total !== firstPage.total) throw new Error('EXPORT_ROW_COUNT_MISMATCH');
            checkCells(result.items, warehouses);
            let firstLine = true;
            for (const line of iterateCatalogCsvLines(result.items, warehouses)) {
              if (page > 1 && firstLine) { firstLine = false; continue; }
              firstLine = false;
              yield line;
            }
          }
        };
        return writeCsvLinesToFile(tempPath, lines(), started + EXPORT_MAX_RUNTIME_MS,
          (processed) => warehouseStore.updateCatalogExportProgress(tenantId, jobId, processed, firstPage.total));
      }
      if (role === 'storekeeper') {
        const warehouses = warehouseStore.listWarehousekeeperWarehouses(membershipId)
          .filter((w) => warehouseIds.includes(w.id));
        const firstPage = warehouseStore.queryWarehousekeeperExportPage({
          membershipId, warehouseIds, filters, page: 1, limit: 200,
        });
        if (firstPage.total > EXPORT_MAX_ROWS) throw new Error('RESOURCE_LIMIT');
        expectedRowCount = firstPage.total;
        const columnCount = 8 + warehouses.length * 3;
        if (columnCount > EXPORT_MAX_COLUMNS) throw new Error('RESOURCE_LIMIT');
        warehouseStore.updateCatalogExportProgress(tenantId, jobId, 0, firstPage.total);
        const lines = function* (): Iterable<string> {
          const totalPages = Math.max(1, firstPage.totalPages);
          for (let page = 1; page <= totalPages; page += 1) {
            const result = page === 1 ? firstPage : warehouseStore.queryWarehousekeeperExportPage({
              membershipId, warehouseIds, filters, page, limit: 200,
            });
            if (result.total !== firstPage.total) throw new Error('EXPORT_ROW_COUNT_MISMATCH');
            checkCells(result.items, warehouses);
            let firstLine = true;
            for (const line of iterateWarehousekeeperCsvLines(result.items, warehouses)) {
              if (page > 1 && firstLine) { firstLine = false; continue; }
              firstLine = false;
              yield line;
            }
          }
        };
        return writeCsvLinesToFile(tempPath, lines(), started + EXPORT_MAX_RUNTIME_MS,
          (processed) => warehouseStore.updateCatalogExportProgress(tenantId, jobId, processed, firstPage.total));
      }
      throw new Error('EXPORT_ROLE_DENIED');
    });

    const rowCount = output.rowCount;
    if (rowCount !== expectedRowCount) throw new Error('EXPORT_ROW_COUNT_MISMATCH');
    fs.renameSync(tempPath, finalPath);
    try { fs.chmodSync(finalPath, 0o600); } catch { /* platform may not support POSIX modes */ }

    const completed = warehouseStore.completeCatalogExportJob({
      tenantId, jobId, storageKey, rowCount, byteSize: output.byteSize, sha256: output.sha256,
    });
    if (!completed) { fs.rmSync(finalPath, { force: true }); }
    tempPath = '';
    finalPath = '';
  } catch (error) {
    if (tempPath) { try { fs.rmSync(tempPath, { force: true }); } catch { /* best effort */ } }
    if (finalPath) { try { fs.rmSync(finalPath, { force: true }); } catch { /* best effort */ } }
    if (claimed) {
      const code = error instanceof HttpError && error.status === 403
        ? 'EXPORT_SCOPE_REVOKED'
        : error instanceof Error && ['RESOURCE_LIMIT', 'EXPORT_ROLE_DENIED', 'EXPORT_SCOPE_REVOKED'].includes(error.message)
          ? error.message : 'EXPORT_PROCESSING_FAILED';
      warehouseStore.failCatalogExportJob(String(claimed.tenant_id), String(claimed.job_id), code);
    }
  } finally {
    exportWorkerBusy = false;
  }
}

function startCatalogExportWorkers(): void {
  ensurePrivateExportDirectory();
  warehouseStore.recoverInterruptedCatalogExportJobs();
  if (!exportWorkerTimer) {
    exportWorkerTimer = setInterval(() => { void processNextCatalogExport(); }, 500);
    exportWorkerTimer.unref?.();
  }
  if (!exportCleanupTimer) {
    exportCleanupTimer = setInterval(() => {
      const tenantIds = warehouseStore.listCatalogExportTenantIds();
      for (const tenantId of tenantIds) {
        const keys = runWithTenantScope(tenantId, () => warehouseStore.expireCatalogExportJobs());
        for (const key of keys) {
          try { fs.rmSync(path.join(EXPORT_STORAGE_DIR, path.basename(key) + '.csv'), { force: true }); }
          catch { /* cleanup is retried on the next sweep */ }
        }
      }
      const retainedKeys = new Set(warehouseStore.listCatalogExportStorageKeys());
      for (const name of fs.readdirSync(EXPORT_STORAGE_DIR)) {
        const fullPath = path.join(EXPORT_STORAGE_DIR, name);
        try {
          const stat = fs.lstatSync(fullPath);
          if (stat.isSymbolicLink() || !stat.isFile()) continue;
          if (name.endsWith('.csv') && !retainedKeys.has(name.slice(0, -4))) {
            fs.rmSync(fullPath, { force: true });
          } else if (name.endsWith('.tmp') && Date.now() - stat.mtimeMs > 5 * 60 * 1000) {
            fs.rmSync(fullPath, { force: true });
          }
        } catch { /* orphan cleanup is retried on the next sweep */ }
      }
    }, 60_000);
    exportCleanupTimer.unref?.();
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const isProdMode = process.env.NODE_ENV === 'production';
  const apiCsp = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
  const appCsp = isProdMode
    ? "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    : "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    const isApiRoute = req.path === '/api' || req.path.startsWith('/api/');
    res.setHeader('Content-Security-Policy', isApiRoute ? apiCsp : appCsp);
    if (isApiRoute) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');
    }
    if (isProdMode && (req.secure || req.get('x-forwarded-proto') === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Assign one server-generated correlation ID before body parsing and route handling.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = crypto.randomUUID();
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const sendJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode < 400) return sendJson(body);
      const record = body && typeof body === 'object' ? body as Record<string, unknown> : {};
      const nestedError = record.error && typeof record.error === 'object'
        ? record.error as Record<string, unknown> : undefined;
      const rawMessage = typeof record.error === 'string' ? record.error
        : typeof nestedError?.message === 'string' ? nestedError.message
          : typeof record.message === 'string' ? record.message : undefined;
      const status = res.statusCode;
      const codeByStatus: Record<number, string> = {
        400: 'VALIDATION_ERROR',
        401: 'AUTH_REQUIRED',
        403: 'FORBIDDEN',
        404: 'NOT_FOUND',
        409: 'STATE_CONFLICT',
        413: 'PAYLOAD_TOO_LARGE',
        415: 'UNSUPPORTED_MEDIA_TYPE',
        422: 'BUSINESS_RULE_VIOLATION',
        429: 'RATE_LIMITED',
        503: 'SERVICE_UNAVAILABLE',
      };
      const candidateCode = typeof record.code === 'string' ? record.code
        : typeof nestedError?.code === 'string' ? nestedError.code : undefined;
      const code = candidateCode && /^[A-Z][A-Z0-9_]{1,63}$/.test(candidateCode)
        ? candidateCode
        : codeByStatus[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED');
      const safeMessage = status >= 500 ? 'Внутренняя ошибка сервера'
        : status === 404 ? 'Ресурс не найден'
          : rawMessage ?? (status === 401 ? 'Требуется авторизация сессии'
            : status === 403 ? 'Недостаточно прав' : 'Не удалось выполнить запрос');
      const rawFieldErrors = Array.isArray(record.fieldErrors) ? record.fieldErrors
        : Array.isArray(nestedError?.fieldErrors) ? nestedError.fieldErrors : [];
      const fieldErrors = rawFieldErrors.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const field = (item as Record<string, unknown>).field;
        const fieldCode = (item as Record<string, unknown>).code;
        const message = (item as Record<string, unknown>).message;
        if (typeof field !== 'string' || typeof fieldCode !== 'string' || typeof message !== 'string') return [];
        return [{ field: field.slice(0, 160), code: fieldCode.slice(0, 64), message: message.slice(0, 500) }];
      });
      const rawRetryAfter = nestedError?.retryAfterSeconds ?? record.retryAfterSeconds;
      const headerRetryAfter = Number(res.getHeader('Retry-After'));
      const retryAfterSeconds = typeof rawRetryAfter === 'number' && Number.isFinite(rawRetryAfter) && rawRetryAfter >= 0
        ? Math.floor(rawRetryAfter)
        : Number.isFinite(headerRetryAfter) && headerRetryAfter >= 0 && res.getHeader('Retry-After') !== undefined
          ? Math.floor(headerRetryAfter) : null;
      return sendJson({
        error: {
          code,
          message: safeMessage,
          requestId,
          fieldErrors,
          retryAfterSeconds,
        },
      });
    }) as Response['json'];
    next();
  });
  // D004 (NS-210): 2 MB default JSON payload budget; 10 MB for CSV / inbound-transit import routes.
  const defaultJsonParser = express.json({ limit: '2mb' });
  const csvImportJsonParser = express.json({ limit: '10mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/csv/') || req.path.startsWith('/api/inbound-transit/')) {
      csvImportJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  startCatalogExportWorkers();

  // Initial FX sync on startup (non-blocking if offline). Isolated acceptance tests
  // can disable this external dependency to keep their SQLite evidence deterministic.
  if (process.env.OPTICSTOCK_SKIP_INITIAL_FX_SYNC !== '1') {
    runWithTenantScope(LEGACY_TENANT_ID, () => warehouseStore.syncFxRate(false)).catch(() => undefined);
  }

  // Auth bootstrap (checks active cookie/Bearer session + whether initial setup is needed)
  app.get('/api/auth/bootstrap', (req: Request, res: Response) => {
    const { token } = extractTokenAndSource(req);
    const bootstrap = warehouseStore.getAuthBootstrapState(token);
    if (token && !bootstrap.authenticated) {
      clearSessionCookie(req, res);
    }
    res.json(bootstrap);
  });

  // One-time initial setup (Director password + optional initial team passwords)
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const body = req.body as {
      directorPassword?: unknown;
      memberPasswords?: Record<string, string>;
    };
    const authResult = runWithTenantScope(LEGACY_TENANT_ID, () => warehouseStore.completeInitialSetup({
      directorPassword: typeof body?.directorPassword === 'string' ? body.directorPassword : '',
      memberPasswords:
        body?.memberPasswords && typeof body.memberPasswords === 'object'
          ? body.memberPasswords
          : undefined,
    }));
    const token = warehouseStore.issueSession({
      memberId: authResult.memberId,
      role: authResult.role,
      userName: authResult.userName,
      impersonatedBy: null,
    });
    setSessionCookie(req, res, token);
    res.json(
      buildSessionPayload({
        token,
        memberId: authResult.memberId,
        login: authResult.login,
        role: authResult.role,
        userName: authResult.userName,
        impersonatedBy: null,
      }),
    );
  });

  // Password-verified login (stores HttpOnly remember-me cookie + returns session metadata)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as {
      memberId?: unknown;
      login?: unknown;
      password?: unknown;
    };

    if (
      (body?.memberId !== undefined && typeof body.memberId !== 'string') ||
      (body?.login !== undefined && typeof body.login !== 'string') ||
      typeof body?.password !== 'string'
    ) {
      res.status(400).json({ error: 'Укажите логин и пароль' });
      return;
    }

    const clientIp = req.ip ?? 'unknown';
    const accountIdentifier = String(body.memberId ?? body.login ?? '')
      .trim()
      .toLowerCase();
    const ipRateKey = `ip:${clientIp}`;
    const accountRateKeys = [`account:${clientIp}:${accountIdentifier}`];
    const loginAccountId = warehouseStore.getLoginAccountId({
      memberId: body.memberId,
      login: body.login,
    });
    if (loginAccountId) accountRateKeys.push(`member:${loginAccountId}`);
    const reservationId = warehouseStore.reserveLoginRateLimit(
      ipRateKey,
      accountRateKeys,
    );

    let authResult;
    try {
      authResult = warehouseStore.authenticateWithPassword({
        memberId: body.memberId,
        login: body.login,
        password: body.password,
      });
    } catch (err) {
      warehouseStore.completeLoginRateLimit(
        reservationId,
        ipRateKey,
        accountRateKeys,
        err instanceof HttpError && err.status === 401 ? 'failure' : 'release',
      );
      throw err;
    }

    warehouseStore.completeLoginRateLimit(
      reservationId,
      ipRateKey,
      accountRateKeys,
      'success',
    );

    try {
      const previous = extractTokenAndSource(req);
      if (previous.token) {
        warehouseStore.revokeSessionByToken(previous.token);
      }

      const token = warehouseStore.issueSession({
        memberId: authResult.memberId,
        role: authResult.role,
        userName: authResult.userName,
        impersonatedBy: null,
      });
      setSessionCookie(req, res, token);
      res.json(
        buildSessionPayload({
          token,
          memberId: authResult.memberId,
          login: authResult.login,
          role: authResult.role,
          userName: authResult.userName,
          impersonatedBy: null,
        }),
      );
    } catch (err) {
      throw err;
    }
  });

  // Director impersonation into active non-admin employee profile
  app.post(
    '/api/auth/impersonate',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { targetMemberId?: unknown };
      if (typeof body?.targetMemberId !== 'string' || !body.targetMemberId.trim()) {
        res.status(400).json({ error: 'Укажите профиль сотрудника' });
        return;
      }

      const target = warehouseStore.impersonateMember({
        actorMemberId: req.auth!.memberId,
        actorRole: req.auth!.role,
        actorName: req.auth!.userName,
        targetMemberId: body.targetMemberId.trim(),
      });

      warehouseStore.revokeSessionByToken(req.auth!.token);

      const token = warehouseStore.issueSession({
        memberId: target.memberId,
        role: target.role,
        userName: target.userName,
        impersonatedBy: target.impersonatedBy,
      });
      setSessionCookie(req, res, token);
      res.json(
        buildSessionPayload({
          token,
          memberId: target.memberId,
          login: target.login,
          role: target.role,
          userName: target.userName,
          impersonatedBy: target.impersonatedBy,
        }),
      );
    },
  );

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const { token, source } = extractTokenAndSource(req);
    if (isCookieCsrfBlocked(req, source)) {
      res.status(403).json({ error: 'Отклонён запрос без подтверждения источника приложения' });
      return;
    }
    if (token) {
      warehouseStore.revokeSessionByToken(token);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Company profile is managed by the director only.
  app.get(
    '/api/company-profile',
    requireAuth,
    requirePermission('canManageTeam'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(warehouseStore.getCompanyProfile());
    },
  );

  app.patch(
    '/api/company-profile',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { name?: unknown; inn?: unknown };
      const profile = warehouseStore.updateCompanyProfile({
        name: typeof body?.name === 'string' ? body.name : '',
        inn: typeof body?.inn === 'string' ? body.inn : '',
      });
      res.json(profile);
    },
  );

  // Full team directory and management (requires canManageTeam)
  app.get(
    '/api/team',
    requireAuth,
    requirePermission('canManageTeam'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(warehouseStore.getTeamMembers());
    },
  );

  app.post(
    '/api/team',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        name?: string;
        login?: string;
        role?: string;
        title?: string;
        password?: string;
      };
      const role = (body?.role ?? 'manager') as RoleId;
      if (!VALID_ROLES.has(role)) {
        res.status(400).json({ error: 'Неизвестная роль' });
        return;
      }
      const created = warehouseStore.addTeamMember({
        name: String(body?.name ?? ''),
        login: String(body?.login ?? ''),
        role,
        title: String(body?.title ?? ''),
        password: typeof body?.password === 'string' ? body.password : '',
        ...actorCtx(req),
      });
      res.status(201).json(created);
    },
  );

  app.patch(
    '/api/team/:id',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        name?: unknown;
        role?: unknown;
        title?: unknown;
        isActive?: unknown;
        newPassword?: unknown;
      };
      let nextRole: RoleId | undefined;
      if (body?.role !== undefined) {
        if (typeof body.role !== 'string' || !VALID_ROLES.has(body.role as RoleId)) {
          res.status(400).json({ error: 'Неизвестная роль' });
          return;
        }
        nextRole = body.role as RoleId;
      }
      const updated = warehouseStore.updateTeamMember({
        memberId: String(req.params.id ?? ''),
        actorMemberId: req.auth!.memberId,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
        impersonatedBy: req.auth!.impersonatedBy,
        name: typeof body?.name === 'string' ? body.name : undefined,
        role: nextRole,
        title: typeof body?.title === 'string' ? body.title : undefined,
        isActive: typeof body?.isActive === 'boolean' ? body.isActive : undefined,
        newPassword: typeof body?.newPassword === 'string' ? body.newPassword : undefined,
      });
      res.json(updated);
    },
  );

  app.delete(
    '/api/team/:id',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      warehouseStore.removeTeamMember(String(req.params.id ?? ''), {
        memberId: req.auth!.memberId,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
        impersonatedBy: req.auth!.impersonatedBy,
      });
      res.json({ ok: true });
    },
  );

  // W1-P3 (AT-146): strictly bounded bootstrap endpoint (never returns unbounded collections)
  app.get('/api/bootstrap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (req.query.includeAll !== undefined || req.query.unbounded !== undefined) {
      res.status(400).json({ error: 'Bootstrap endpoint не поддерживает выгрузку неограниченных коллекций' });
      return;
    }
    if (req.auth!.role === 'admin') {
      await warehouseStore.syncFxRate(false);
    }
    res.json(warehouseStore.getBoundedBootstrapState(req.auth!.role, req.auth!.membershipId));
  });

  // Read state snapshot (supports ?mode=bootstrap for bounded AT-146 payload)
  app.get('/api/state', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (req.query.mode === 'bootstrap') {
      if (req.query.includeAll !== undefined || req.query.unbounded !== undefined) {
        res.status(400).json({ error: 'Bootstrap endpoint не поддерживает выгрузку неограниченных коллекций' });
        return;
      }
      if (req.auth!.role === 'admin') {
        await warehouseStore.syncFxRate(false);
      }
      res.json(warehouseStore.getBoundedBootstrapState(req.auth!.role, req.auth!.membershipId));
      return;
    }
    if (req.auth!.role === 'storekeeper') {
      res.json(warehouseStore.getWarehousekeeperSnapshot(req.auth!.membershipId));
      return;
    }
    if (req.auth!.role === 'manager') {
      res.json(warehouseStore.getSnapshot(false, req.auth!.membershipId, 'manager'));
      return;
    }
    await warehouseStore.syncFxRate(false);
    const snapshot = warehouseStore.getSnapshot(req.auth!.permissions.canManageTeam, req.auth!.membershipId, req.auth!.role);
    res.json(snapshot);
  });

  // W1-P3 (AT-146): paginated role-scoped transfers and reservations resources
  app.get('/api/transfers', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const warehouseId = typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined;
    res.json(
      warehouseStore.queryTransfersPaginated(
        {
          page: Number.isFinite(page) ? page : 1,
          limit: Number.isFinite(limit) ? limit : 50,
          status,
          warehouseId,
        },
        req.auth!.role,
        req.auth!.membershipId,
      ),
    );
  });

  app.get('/api/reserves', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const warehouseId = typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined;
    res.json(
      warehouseStore.queryReservationsPaginated(
        {
          page: Number.isFinite(page) ? page : 1,
          limit: Number.isFinite(limit) ? limit : 50,
          status,
          warehouseId,
        },
        req.auth!.role,
        req.auth!.membershipId,
      ),
    );
  });

  // Warehouses directory (dynamic since stage 2)
  app.get('/api/warehouses', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json(req.auth!.role === 'storekeeper'
      ? warehouseStore.listWarehousekeeperWarehouses(req.auth!.membershipId)
      : req.auth!.role === 'manager'
        ? warehouseStore.listManagerWarehouses(req.auth!.membershipId)
        : warehouseStore.listWarehouses());
  });

  app.post(
    '/api/warehouses',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { code?: string; city?: string; shortName?: string; address?: string };
      const created = warehouseStore.createWarehouse({
        code: String(body?.code ?? ''),
        city: String(body?.city ?? ''),
        shortName: typeof body?.shortName === 'string' ? body.shortName : undefined,
        address: typeof body?.address === 'string' ? body.address : undefined,
        ...actorCtx(req),
      });
      res.status(201).json(created);
    },
  );

  app.patch(
    '/api/warehouses/:id',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        code?: string;
        city?: string;
        shortName?: string;
        address?: string;
        sortOrder?: number;
      };
      const updated = warehouseStore.updateWarehouse({
        warehouseId: String(req.params.id ?? ''),
        code: body?.code,
        city: body?.city,
        shortName: body?.shortName,
        address: body?.address,
        sortOrder: body?.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/warehouses/:id/archive',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const updated = warehouseStore.archiveWarehouse({
        warehouseId: String(req.params.id ?? ''),
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/warehouses/:id/restore',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const updated = warehouseStore.restoreWarehouse({
        warehouseId: String(req.params.id ?? ''),
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  // Live FX rate endpoint (CBR / ExchangeRate API)
  app.get('/api/fx-rate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Доступ к курсу валют разрешён только в рамках полномочий Руководителя или связанного КП' });
      return;
    }
    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const fx = await warehouseStore.syncFxRate(force);
    res.json(fx);
  });

  app.patch(
    '/api/fx-rate',
    requireAuth,
    requirePermission('canManageFx'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { manualOverride?: number | null; markupPercent?: number };
      const manualOverride =
        body.manualOverride === null || body.manualOverride === undefined
          ? null
          : Number(body.manualOverride);
      if (manualOverride !== null && (!Number.isFinite(manualOverride) || manualOverride <= 0)) {
        res.status(400).json({ error: 'Некорректное значение курса' });
        return;
      }
      const markupPercent = Number(body.markupPercent ?? 0);
      if (!Number.isFinite(markupPercent) || markupPercent < -50 || markupPercent > 200) {
        res.status(400).json({ error: 'Наценка должна быть от -50% до +200%' });
        return;
      }
      const fx = warehouseStore.updateFxSettings({
        manualOverride,
        markupPercent,
        ...actorCtx(req),
      });
      res.json(fx);
    },
  );

  app.get('/api/fx-rate/history', requireAuth, requirePermission('canManageFx'), (req: AuthenticatedRequest, res: Response) => {
    const limit = Number(req.query.limit ?? 30);
    res.json(warehouseStore.getFxHistory(Number.isFinite(limit) ? limit : 30));
  });

  app.get('/api/ledger', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);
    const action = typeof req.query.action === 'string' ? req.query.action : undefined;
    const rawGroup = typeof req.query.group === 'string' ? req.query.group : undefined;
    const warehouseId = typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined;
    const rawActor = typeof req.query.actor === 'string' ? req.query.actor.trim() : undefined;
    const rawDateFrom = req.query.dateFrom;
    const rawDateTo = req.query.dateTo;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;

    if (rawGroup && !VALID_LEDGER_GROUPS.has(rawGroup as LedgerActionGroup)) {
      res.status(400).json({ error: 'Неизвестная группа событий' });
      return;
    }
    const group = (rawGroup as LedgerActionGroup | undefined) ?? 'all';
    const isAdmin = req.auth!.role === 'admin';

    if (
      !isAdmin &&
      (group !== 'all' ||
        (rawActor && rawActor !== 'all') ||
        (typeof rawDateFrom === 'string' && rawDateFrom.trim() !== '') ||
        (typeof rawDateTo === 'string' && rawDateTo.trim() !== ''))
    ) {
      res.status(403).json({
        error: `Недостаточно прав для расширенных фильтров роли «${ROLE_DEFINITIONS[req.auth!.role].title}»`,
      });
      return;
    }

    const dateFrom = isAdmin ? parseAuditDateParam(rawDateFrom, 'С') : undefined;
    const dateTo = isAdmin ? parseAuditDateParam(rawDateTo, 'По') : undefined;

    if (req.auth!.role === 'storekeeper') {
      res.json(warehouseStore.queryWarehousekeeperLedgerPaginated({
        page: Number.isFinite(page) ? page : 1,
        limit: Number.isFinite(limit) ? limit : 50,
        action,
        warehouseId,
        search,
      }, req.auth!.membershipId));
      return;
    }

    res.json(
      warehouseStore.queryLedgerPaginated({
        page: Number.isFinite(page) ? page : 1,
        limit: Number.isFinite(limit) ? limit : 50,
        action,
        group: isAdmin ? group : 'all',
        warehouseId,
        actor: isAdmin ? rawActor : undefined,
        dateFrom,
        dateTo,
        search,
        includeImpersonatedBy: isAdmin,
        visibility: isAdmin ? undefined : {
          actorMembershipId: req.auth!.membershipId,
          redactSensitive: req.auth!.role === 'manager',
        },
      }),
    );
  });

  app.get(
    '/api/ledger/actors',
    requireAuth,
    requirePermission('canManageTeam'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(warehouseStore.getLedgerActors());
    },
  );

  app.get(
    '/api/ledger/export',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const action = typeof req.query.action === 'string' ? req.query.action : undefined;
      const rawGroup = typeof req.query.group === 'string' ? req.query.group : undefined;
      const warehouseId = typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined;
      const actor = typeof req.query.actor === 'string' ? req.query.actor.trim() : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;

      if (rawGroup && !VALID_LEDGER_GROUPS.has(rawGroup as LedgerActionGroup)) {
        res.status(400).json({ error: 'Неизвестная группа событий' });
        return;
      }

      const dateFrom = parseAuditDateParam(req.query.dateFrom, 'С');
      const dateTo = parseAuditDateParam(req.query.dateTo, 'По');

      const csv = warehouseStore.exportLedgerCsv({
        action,
        group: (rawGroup as LedgerActionGroup | undefined) ?? 'all',
        warehouseId,
        actor,
        dateFrom,
        dateTo,
        search,
      });

      const dateSuffix = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="opticstock-audit-${dateSuffix}.csv"`,
      );
      res.send(csv);
    },
  );

  // W1-P5 (AT-142 / AT-144): Director-only append-only audit chain verification and verifiable export bundle.
  app.get(
    '/api/audit/verify',
    requireAuth,
    requirePermission('canManageTeam'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(warehouseStore.verifyAuditIntegrity());
    },
  );

  app.get(
    '/api/audit/export',
    requireAuth,
    requirePermission('canManageTeam'),
    (_req: AuthenticatedRequest, res: Response) => {
      const bundle = warehouseStore.exportAuditBundle();
      res.setHeader('X-Audit-Export-Id', bundle.exportId);
      res.setHeader('X-Audit-Export-Status', bundle.status);
      res.setHeader('X-Audit-Export-Sha256', bundle.contentSha256);
      res.setHeader('X-Audit-Tamper-Verified', String(bundle.tamperVerified));
      res.json(bundle);
    },
  );

  // W1-P5 (D006 / AT-143): 5-year retention policy, legal hold management, and guarded purge endpoint.
  app.get(
    '/api/audit/retention',
    requireAuth,
    requirePermission('canManageTeam'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(warehouseStore.getAuditRetentionPolicy());
    },
  );

  app.post(
    '/api/audit/legal-holds',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { reason?: unknown };
      const reason = typeof body?.reason === 'string' ? body.reason : '';
      const hold = warehouseStore.createAuditLegalHold({
        reason,
        ...actorCtx(req),
      });
      res.status(201).json(hold);
    },
  );

  app.post(
    '/api/audit/legal-holds/:id/release',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, res: Response) => {
      const result = warehouseStore.releaseAuditLegalHold({
        holdId: req.params.id,
        ...actorCtx(req),
      });
      res.json(result);
    },
  );

  app.post(
    '/api/audit/purge',
    requireAuth,
    requirePermission('canManageTeam'),
    (req: AuthenticatedRequest, _res: Response) => {
      const body = req.body as { beforeIso?: unknown };
      const beforeIso = typeof body?.beforeIso === 'string' ? body.beforeIso : '';
      warehouseStore.attemptAuditPurge({
        beforeIso,
        ...actorCtx(req),
      });
    },
  );

  // Director-only warehouse assignment lifecycle.
  app.get('/api/warehouse-grants', requireAuth, requirePermission('canManageWarehouseGrants'), (req: AuthenticatedRequest, res: Response) => {
    const membershipId = String(req.query.membershipId ?? '').trim();
    if (!membershipId) { res.status(400).json({ error: 'Укажите membershipId' }); return; }
    res.json(warehouseStore.listWarehouseGrants(membershipId));
  });
  app.post('/api/warehouse-grants', requireAuth, requirePermission('canManageWarehouseGrants'), (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { membershipId?: unknown; warehouseId?: unknown; reason?: unknown };
    if (typeof body.membershipId !== 'string' || typeof body.warehouseId !== 'string' || typeof body.reason !== 'string') {
      res.status(400).json({ error: 'Укажите сотрудника, склад и причину назначения' }); return;
    }
    const grant = warehouseStore.grantWarehouseAccess({ ...actorCtx(req), membershipId: body.membershipId, warehouseId: body.warehouseId as WarehouseId, reason: body.reason });
    res.status(201).json(grant);
  });
  app.post('/api/warehouse-grants/:id/revoke', requireAuth, requirePermission('canManageWarehouseGrants'), (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { reason?: unknown };
    if (typeof body.reason !== 'string') { res.status(400).json({ error: 'Укажите причину отзыва назначения' }); return; }
    const grant = warehouseStore.revokeWarehouseGrant({ grantId: String(req.params.id ?? ''), reason: body.reason, ...actorCtx(req) });
    res.json(grant);
  });

  // Reservations (Manager+)
  app.post(
    '/api/reserves',
    requireAuth,
    requirePermission('canReserve'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        productId?: string;
        warehouseId?: WarehouseId;
        quantity?: number;
        clientName?: string;
        priceTier?: PriceTierKey;
        comment?: string;
      };

      if (!body.productId || !body.warehouseId) {
        res.status(400).json({ error: 'Укажите позицию и склад' });
        return;
      }
      const priceTier = body.priceTier && VALID_TIERS.has(body.priceTier) ? body.priceTier : 'wholesale';

      const created = warehouseStore.createReserve({
        productId: body.productId,
        warehouseId: body.warehouseId,
        quantity: Number(body.quantity),
        clientName: String(body.clientName ?? ''),
        priceTier,
        comment: String(body.comment ?? ''),
        ...actorCtx(req),
      });

      res.status(201).json(created);
    },
  );

  app.post(
    '/api/reserves/:id/release',
    requireAuth,
    requirePermission('canReserve'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.releaseReserve({
        reservationId: id,
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/reserves/:id/fulfill',
    requireAuth,
    requirePermission('canFulfillReserve'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.fulfillReserve({
        reservationId: id,
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  // Inter-warehouse transfers (Storekeeper+)
  app.post(
    '/api/transfers',
    requireAuth,
    requirePermission('canTransfer'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        productId?: string;
        fromWarehouse?: WarehouseId;
        toWarehouse?: WarehouseId;
        quantity?: number;
        comment?: string;
        instantReceive?: boolean;
      };

      if (body.instantReceive === true) {
        res.status(409).json({ code: 'TRANSFER_INSTANT_RECEIVE_DISABLED', error: 'Мгновенная приёмка отключена; отправка и приёмка должны подтверждаться отдельно' });
        return;
      }
      if (!body.productId || !body.fromWarehouse || !body.toWarehouse) {
        res.status(400).json({ error: 'Укажите позицию, склад отправления и склад назначения' }); return;
      }
      const order = warehouseStore.createTransfer({
        productId: body.productId,
        fromWarehouse: body.fromWarehouse,
        toWarehouse: body.toWarehouse,
        quantity: Number(body.quantity),
        comment: String(body.comment ?? ''),
        instantReceive: Boolean(body.instantReceive),
        ...actorCtx(req),
      });

      res.status(201).json(order);
    },
  );

  app.post(
    '/api/transfers/:id/receive',
    requireAuth,
    requirePermission('canTransfer'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.receiveTransfer({
        transferId: id,
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/transfers/:id/cancel',
    requireAuth,
    requirePermission('canTransfer'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.status(409).json({
        code: 'TRANSFER_RETURN_WORKFLOW_REQUIRED',
        error: 'Отмена перемещения заблокирована до реализации и подтверждения физического возврата товара',
      });
    },
  );

  // Manual stock adjustments are Director-only under the Master Specification.
  app.post(
    '/api/stock/adjust',
    requireAuth,
    requirePermission('canAdjustStock'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        productId?: string;
        warehouseId?: WarehouseId;
        mode?: 'in' | 'out';
        quantity?: number;
        comment?: string;
      };

      if (
        !body.productId ||
        !body.warehouseId ||
        (body.mode !== 'in' && body.mode !== 'out')
      ) {
        res.status(400).json({ error: 'Неверные параметры корректировки остатка' });
        return;
      }

      const updated = warehouseStore.adjustStock({
        productId: body.productId,
        warehouseId: body.warehouseId,
        mode: body.mode,
        quantity: Number(body.quantity),
        comment: String(body.comment ?? ''),
        ...actorCtx(req),
      });

      res.json(updated);
    },
  );

  // Products & Prices
  app.get('/api/products', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const deficitOnly = req.query.deficitOnly === '1' || req.query.deficitOnly === 'true';
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : 'active';
    const status: ProductLifecycleFilter =
      rawStatus === 'archived' || rawStatus === 'all' ? rawStatus : 'active';
    if (rawStatus && !['active', 'archived', 'all'].includes(rawStatus)) {
      res.status(400).json({ error: 'Недопустимый фильтр status (ожидается active, archived или all)' });
      return;
    }
    if (status !== 'active' && !req.auth!.permissions.canEditProducts) {
      res.status(403).json({ error: 'Просмотр архивных позиций каталога доступен только руководителю' });
      return;
    }
    const rawSaleState = typeof req.query.saleState === 'string' ? req.query.saleState.trim() : 'all';
    if (rawSaleState && !['all', 'sellable', 'not_for_sale'].includes(rawSaleState)) {
      res.status(400).json({ error: 'Недопустимый фильтр saleState (ожидается all, sellable или not_for_sale)' });
      return;
    }
    const saleState = (rawSaleState || 'all') as ProductSaleState | 'all';
    if (req.auth!.role === 'manager' && deficitOnly) {
      res.status(403).json({ error: 'Фильтр по остаткам недоступен вне связанного КП/операции' });
      return;
    }
    const params = {
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 50,
      search,
      category,
      deficitOnly,
      status,
      saleState,
    };
    res.json(req.auth!.role === 'storekeeper'
      ? warehouseStore.queryWarehousekeeperProductsPaginated(params, req.auth!.membershipId)
      : warehouseStore.queryProductsPaginated(params, req.auth!.role === 'manager' ? 'manager' : 'full'));
  });

  app.get(
    '/api/products/:id/history',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const result = warehouseStore.getProductHistory({
        productId: id,
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        actorId: typeof req.query.actorId === 'string' ? req.query.actorId : undefined,
        source: typeof req.query.source === 'string' ? req.query.source : undefined,
        page: req.query.page !== undefined ? Number(req.query.page) : undefined,
        limit: req.query.limit !== undefined ? Number(req.query.limit) : undefined,
      });
      res.json(result);
    },
  );

  app.get(
    '/api/products/:id/history/diff',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const result = warehouseStore.compareProductVersions({
        productId: id,
        fromVersion: Number(req.query.fromVersion),
        toVersion: Number(req.query.toVersion),
      });
      res.json(result);
    },
  );

  app.get(
    '/api/products/:id/history/reconstruct',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const result = warehouseStore.reconstructProductVersion({
        productId: id,
        version: req.query.version !== undefined ? Number(req.query.version) : undefined,
        at: typeof req.query.at === 'string' ? req.query.at : undefined,
      });
      res.json(result);
    },
  );

  app.post(
    '/api/products/:id/history/compensate',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const body = req.body as {
        compensatesEventId?: string;
        reason?: string;
        correlationId?: string;
      };
      const record = warehouseStore.recordCompensatingProductVersionEvent({
        productId: id,
        compensatesEventId: String(body?.compensatesEventId ?? ''),
        reason: String(body?.reason ?? ''),
        correlationId:
          typeof body?.correlationId === 'string' && body.correlationId.trim()
            ? body.correlationId.trim()
            : (req.header('x-correlation-id') ?? null),
        ...actorCtx(req),
      });
      res.status(201).json(record);
    },
  );

  app.get('/api/products/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '');
    const projection =
      req.auth!.role === 'storekeeper'
        ? 'storekeeper'
        : req.auth!.role === 'manager'
          ? 'manager'
          : 'full';
    const product = warehouseStore.getProductById(id, {
      includeArchived: true,
      projection,
      membershipId: req.auth!.membershipId,
    });
    res.json(product);
  });

  app.post(
    '/api/products',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        sku?: string;
        name?: string;
        category?: string;
        subgroup?: string;
        subcategory?: string;
        categoryId?: string;
        subcategoryId?: string;
        subgroupId?: string;
        minStock?: number;
        saleState?: ProductSaleState;
        pricesUsd?: {
          stop?: number | null;
          partner?: number | null;
          wholesale?: number | null;
          retail?: number | null;
          site?: number | null;
        };
        initialStock?: Record<WarehouseId, number>;
      };

      const created = warehouseStore.createProduct({
        sku: String(body.sku ?? ''),
        name: String(body.name ?? ''),
        category:
          body.category !== undefined
            ? String(body.category)
            : body.categoryId !== undefined
              ? undefined
              : 'Трансиверы',
        subgroup: body.subgroup !== undefined ? String(body.subgroup) : undefined,
        subcategory: body.subcategory !== undefined ? String(body.subcategory) : undefined,
        categoryId: typeof body.categoryId === 'string' ? body.categoryId : undefined,
        subcategoryId: typeof body.subcategoryId === 'string' ? body.subcategoryId : undefined,
        subgroupId: typeof body.subgroupId === 'string' ? body.subgroupId : undefined,
        minStock: body.minStock !== undefined ? Number(body.minStock) : 0,
        saleState: body.saleState,
        pricesUsd: {
          stop: body.pricesUsd?.stop ?? null,
          partner: body.pricesUsd?.partner ?? null,
          wholesale: body.pricesUsd?.wholesale ?? null,
          retail: body.pricesUsd?.retail ?? null,
          site: body.pricesUsd?.site ?? null,
        },
        // Начальные остатки по произвольному набору складов — стор сам
        // разложит по активным складам из БД, лишние ключи игнорируются
        initialStock: (body.initialStock ?? {}) as Record<WarehouseId, number>,
        ...actorCtx(req),
      });

      res.status(201).json(created);
    },
  );

  app.post(
    '/api/products/bulk-prices',
    requireAuth,
    requirePermission('canEditPrices'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        category?: unknown;
        productIds?: unknown;
        tiers?: unknown;
        percent?: unknown;
        idempotencyKey?: unknown;
        reason?: unknown;
        correlationId?: unknown;
      };
      const rawTiers = Array.isArray(body?.tiers) ? body.tiers : [];
      const tiers = rawTiers.filter(
        (t): t is PriceTierKey => typeof t === 'string' && VALID_TIERS.has(t as PriceTierKey),
      );
      const headerIdem = req.header('idempotency-key');
      const idempotencyKey =
        typeof body?.idempotencyKey === 'string' && body.idempotencyKey.trim()
          ? body.idempotencyKey.trim()
          : headerIdem && headerIdem.trim()
            ? headerIdem.trim()
            : undefined;
      const result = warehouseStore.bulkAdjustPricesBatch({
        category: typeof body?.category === 'string' ? body.category : undefined,
        productIds: body?.productIds !== undefined ? (body.productIds as string[]) : undefined,
        tiers,
        percent: Number(body?.percent),
        idempotencyKey,
        reason: typeof body?.reason === 'string' ? body.reason : undefined,
        correlationId:
          typeof body?.correlationId === 'string' && body.correlationId.trim()
            ? body.correlationId.trim()
            : (req.header('x-correlation-id') ?? null),
        ...actorCtx(req),
      });
      res.json(result);
    },
  );

  app.patch(
    '/api/products/:id',
    requireAuth,
    requirePermission('canEditPrices'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const body = req.body as {
        sku?: string;
        name?: string;
        category?: string | null;
        subgroup?: string | null;
        subcategory?: string | null;
        categoryId?: string | null;
        subcategoryId?: string | null;
        subgroupId?: string | null;
        minStock?: number;
        saleState?: ProductSaleState;
        expectedVersion?: number;
        source?: string;
        reason?: string;
        correlationId?: string;
        pricesUsd?: {
          stop?: number | null;
          partner?: number | null;
          wholesale?: number | null;
          retail?: number | null;
          site?: number | null;
        };
      };

      const updated = warehouseStore.updateProduct({
        productId: id,
        sku: body.sku,
        name: body.name,
        category: body.category,
        subgroup: body.subgroup,
        subcategory: body.subcategory,
        categoryId: body.categoryId,
        subcategoryId: body.subcategoryId,
        subgroupId: body.subgroupId,
        minStock: body.minStock !== undefined ? Number(body.minStock) : undefined,
        saleState: body.saleState,
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        source: typeof body.source === 'string' ? body.source : 'api',
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        correlationId:
          typeof body.correlationId === 'string' && body.correlationId.trim()
            ? body.correlationId.trim()
            : (req.header('x-correlation-id') ?? null),
        pricesUsd: body.pricesUsd
          ? {
              stop: body.pricesUsd.stop ?? null,
              partner: body.pricesUsd.partner ?? null,
              wholesale: body.pricesUsd.wholesale ?? null,
              retail: body.pricesUsd.retail ?? null,
              site: body.pricesUsd.site ?? null,
            }
          : undefined,
        ...actorCtx(req),
      });

      res.json(updated);
    },
  );

  app.post(
    '/api/products/:id/archive',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as { reason?: string; expectedVersion?: number };
      const archived = warehouseStore.archiveProduct({
        productId: String(req.params.id ?? ''),
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        ...actorCtx(req),
      });
      res.json(archived);
    },
  );

  app.post(
    '/api/products/:id/restore',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as { reason?: string; expectedVersion?: number };
      const restored = warehouseStore.restoreProduct({
        productId: String(req.params.id ?? ''),
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        ...actorCtx(req),
      });
      res.json(restored);
    },
  );

  app.delete(
    '/api/products/:id',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as { reason?: string; expectedVersion?: number };
      const archived = warehouseStore.archiveProduct({
        productId: String(req.params.id ?? ''),
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        ...actorCtx(req),
      });
      res.json({ ok: true, product: archived });
    },
  );

  // Controlled Taxonomy & Explicit Aliases (W2-P2 / D008)
  app.get('/api/taxonomy', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const includeArchived =
      req.query.includeArchived === '1' || req.query.includeArchived === 'true';
    if (includeArchived && !req.auth!.permissions.canEditProducts) {
      res.status(403).json({ error: 'Просмотр архивных узлов таксономии доступен только руководителю' });
      return;
    }
    res.json(
      warehouseStore.listTaxonomy({
        includeArchived,
        includeAliases: req.auth!.permissions.canEditProducts,
      }),
    );
  });

  app.post(
    '/api/taxonomy/nodes',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as {
        level?: TaxonomyLevel;
        parentId?: string | null;
        name?: string;
        sortOrder?: number;
      };
      const created = warehouseStore.createTaxonomyNode({
        level: String(body.level ?? '') as TaxonomyLevel,
        parentId: body.parentId ?? null,
        name: String(body.name ?? ''),
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
        ...actorCtx(req),
      });
      res.status(201).json(created);
    },
  );

  app.patch(
    '/api/taxonomy/nodes/:id',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as {
        name?: string;
        parentId?: string | null;
        sortOrder?: number;
        expectedVersion?: number;
      };
      const updated = warehouseStore.updateTaxonomyNode({
        nodeId: String(req.params.id ?? ''),
        name: body.name,
        parentId: body.parentId,
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        ...actorCtx(req),
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/taxonomy/nodes/:id/archive',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as { expectedVersion?: number };
      const archived = warehouseStore.archiveTaxonomyNode({
        nodeId: String(req.params.id ?? ''),
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        ...actorCtx(req),
      });
      res.json(archived);
    },
  );

  app.post(
    '/api/taxonomy/nodes/:id/restore',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as { expectedVersion?: number };
      const restored = warehouseStore.restoreTaxonomyNode({
        nodeId: String(req.params.id ?? ''),
        expectedVersion:
          body.expectedVersion !== undefined && Number.isFinite(Number(body.expectedVersion))
            ? Number(body.expectedVersion)
            : undefined,
        ...actorCtx(req),
      });
      res.json(restored);
    },
  );

  app.post(
    '/api/taxonomy/aliases',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body ?? {}) as {
        targetNodeId?: string;
        alias?: string;
        source?: string;
      };
      const created = warehouseStore.createTaxonomyAlias({
        targetNodeId: String(body.targetNodeId ?? ''),
        alias: String(body.alias ?? ''),
        source: typeof body.source === 'string' ? body.source : undefined,
        ...actorCtx(req),
      });
      res.status(201).json(created);
    },
  );

  app.delete(
    '/api/taxonomy/aliases/:aliasId',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const revoked = warehouseStore.revokeTaxonomyAlias({
        aliasId: String(req.params.aliasId ?? ''),
        ...actorCtx(req),
      });
      res.json(revoked);
    },
  );

  // Incoming supplier transit: separate from inter-warehouse transfers.
  app.get(
    '/api/inbound-transit/review',
    requireAuth,
    requirePermission('canImportCsv'),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json(warehouseStore.listInboundTransitReviewItems());
    },
  );

  app.post(
    '/api/inbound-transit/review/preview',
    requireAuth,
    requirePermission('canImportCsv'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { csvText?: string; sourceFileName?: string };
      if (typeof body.csvText !== 'string' || !body.csvText) {
        res.status(400).json({ error: 'Передайте содержимое исходного CSV файла' });
        return;
      }
      res.json(warehouseStore.previewInboundTransitSource({
        csvText: body.csvText,
        sourceFileName: String(body.sourceFileName ?? 'source.csv'),
      }));
    },
  );

  app.post(
    '/api/inbound-transit/review/import',
    requireAuth,
    requirePermission('canImportCsv'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { csvText?: string; sourceFileName?: string };
      if (typeof body.csvText !== 'string' || !body.csvText) {
        res.status(400).json({ error: 'Передайте содержимое исходного CSV файла' });
        return;
      }
      res.status(201).json(warehouseStore.importInboundTransitSource({
        csvText: body.csvText,
        sourceFileName: String(body.sourceFileName ?? 'source.csv'),
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      }));
    },
  );


  // Async CSV export jobs. Legacy synchronous route is intentionally disabled.
  app.get('/api/csv/export', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.status(410).json({ error: 'Синхронный экспорт отключён; создайте асинхронное задание', code: 'ASYNC_EXPORT_REQUIRED' });
  });

  app.get('/api/csv/exports/audit', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.role !== 'admin') { res.status(403).json({ error: 'Доступ к аудиту экспорта только у Руководителя' }); return; }
    res.json(warehouseStore.listCatalogExportAudit(Number(req.query.limit) || 100));
  });

  app.post('/api/csv/exports', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const role = req.auth!.role;
    if (!req.auth!.permissions.canExportCsv || (role !== 'admin' && role !== 'storekeeper')) {
      warehouseStore.recordDeniedCatalogExport({
        actorMembershipId: req.auth!.membershipId, actorRole: role, reason: 'ROLE_FORBIDDEN',
      });
      res.status(403).json({ error: 'Экспорт для этой роли запрещён', code: 'EXPORT_FORBIDDEN' }); return;
    }
    const body = req.body as { operationId?: unknown; warehouseIds?: unknown; search?: unknown; category?: unknown };
    if (typeof body.operationId !== 'string' || body.operationId.length < 16 || body.operationId.length > 128) {
      res.status(400).json({ error: 'Требуется корректный operationId', code: 'INVALID_OPERATION_ID' }); return;
    }
    if (body.warehouseIds !== undefined && (!Array.isArray(body.warehouseIds) ||
      body.warehouseIds.length > 64 || body.warehouseIds.some((id) => typeof id !== 'string' || id.length > 128))) {
      res.status(400).json({ error: 'Некорректный список складов' }); return;
    }
    const filters = {
      search: typeof body.search === 'string' ? body.search.slice(0, 200) : '',
      category: typeof body.category === 'string' ? body.category.slice(0, 120) : '',
    };
    const requestedWarehouseIds = body.warehouseIds as string[] | undefined;
    const canonical = JSON.stringify({ role, filters, warehouseIds: requestedWarehouseIds ? [...new Set(requestedWarehouseIds)].sort() : null });
    const payloadHash = crypto.createHash('sha256').update(canonical).digest('hex');
    try {
      const job = warehouseStore.createCatalogExportJob({
        jobId: crypto.randomUUID(), requesterMembershipId: req.auth!.membershipId,
        requesterRole: role, operationId: body.operationId, payloadHash, filters, requestedWarehouseIds,
      });
      res.setHeader('Location', '/api/csv/exports/' + String(job.job_id));
      res.status(202).json(safeExportJobDto(job));
    } catch (error) {
      if (error instanceof HttpError) {
        if (error.status === 403) warehouseStore.recordDeniedCatalogExport({
          actorMembershipId: req.auth!.membershipId, actorRole: role,
          requestedWarehouseIds, filters, reason: 'SCOPE_FORBIDDEN',
        });
        res.status(error.status).json({ error: error.message }); return;
      }
      throw error;
    }
  });

  app.get('/api/csv/exports/:jobId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const job = warehouseStore.getCatalogExportJob(String(req.params.jobId), req.auth!.membershipId, req.auth!.role);
      if (!job) { res.status(404).json({ error: 'Задание экспорта не найдено' }); return; }
      res.json(safeExportJobDto(job));
    } catch (error) {
      if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
      throw error;
    }
  });

  app.post('/api/csv/exports/:jobId/cancel', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const cancelled = warehouseStore.cancelCatalogExportJob(String(req.params.jobId), req.auth!.membershipId, req.auth!.role);
      if (!cancelled) { res.status(409).json({ error: 'Задание уже завершено или недоступно' }); return; }
      res.json({ ok: true, state: 'cancelled' });
    } catch (error) {
      if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
      throw error;
    }
  });

  app.post('/api/csv/exports/:jobId/download-grant', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const job = warehouseStore.getCatalogExportJob(String(req.params.jobId), req.auth!.membershipId, req.auth!.role);
      if (!job || job.state !== 'succeeded') { res.status(409).json({ error: 'Файл экспорта недоступен' }); return; }
      if (!req.auth!.permissions.canExportCsv || (req.auth!.role !== 'admin' && req.auth!.role !== job.requester_role)) {
        res.status(403).json({ error: 'Текущая роль больше не имеет права на этот экспорт' }); return;
      }
      const jobWarehouses = JSON.parse(String(job.warehouse_ids_json)) as string[];
      const currentWarehouses = req.auth!.role === 'storekeeper'
        ? warehouseStore.listWarehousekeeperWarehouses(req.auth!.membershipId).map((w) => w.id)
        : warehouseStore.listWarehouses().filter((w) => w.isActive).map((w) => w.id);
      if (jobWarehouses.some((id) => !currentWarehouses.includes(id))) {
        res.status(403).json({ error: 'Права на склад изменились; задание больше недоступно' }); return;
      }
      const grant = crypto.randomBytes(32).toString('base64url');
      const grantHash = crypto.createHash('sha256').update(grant).digest('hex');
      const issued = warehouseStore.issueCatalogExportGrant({
        jobId: String(req.params.jobId), membershipId: req.auth!.membershipId,
        role: req.auth!.role, grantHash,
      });
      res.json({ grant, expiresAt: issued.expiresAt });
    } catch (error) {
      if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
      throw error;
    }
  });

  app.get('/api/csv/exports/:jobId/file', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const grant = req.get('X-Export-Grant') ?? '';
    if (!grant || grant.length > 128) { res.status(403).json({ error: 'Недействительный grant' }); return; }
    try {
      const job = warehouseStore.getCatalogExportJob(String(req.params.jobId), req.auth!.membershipId, req.auth!.role);
      if (!job || job.state !== 'succeeded') { res.status(404).json({ error: 'Файл экспорта не найден' }); return; }
      if (!req.auth!.permissions.canExportCsv || (req.auth!.role !== 'admin' && req.auth!.role !== job.requester_role)) {
        res.status(403).json({ error: 'Текущая роль больше не имеет права на этот экспорт' }); return;
      }
      const jobWarehouses = JSON.parse(String(job.warehouse_ids_json)) as string[];
      const currentWarehouses = req.auth!.role === 'storekeeper'
        ? warehouseStore.listWarehousekeeperWarehouses(req.auth!.membershipId).map((w) => w.id)
        : warehouseStore.listWarehouses().filter((w) => w.isActive).map((w) => w.id);
      if (jobWarehouses.some((id) => !currentWarehouses.includes(id))) {
        res.status(403).json({ error: 'Права на склад изменились; скачивание запрещено' }); return;
      }
      const grantHash = crypto.createHash('sha256').update(grant).digest('hex');
      const consumed = warehouseStore.consumeCatalogExportGrant({
        jobId: String(req.params.jobId), membershipId: req.auth!.membershipId, actorRole: req.auth!.role, grantHash,
      });
      if (!consumed || typeof consumed.storage_key !== 'string') {
        res.status(403).json({ error: 'Grant истёк, уже использован или отозван' }); return;
      }
      const filePath = path.join(EXPORT_STORAGE_DIR, path.basename(consumed.storage_key) + '.csv');
      if (!fs.existsSync(filePath)) { res.status(410).json({ error: 'Файл экспорта отсутствует' }); return; }
      const fileStat = fs.lstatSync(filePath);
      if (!fileStat.isFile() || fileStat.isSymbolicLink()) { res.status(410).json({ error: 'Файл экспорта имеет недопустимый тип' }); return; }
      const data = fs.readFileSync(filePath);
      if (data.length !== Number(consumed.byte_size) ||
        crypto.createHash('sha256').update(data).digest('hex') !== String(consumed.sha256)) {
        res.status(410).json({ error: 'Контрольная сумма файла экспорта не совпадает' }); return;
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Length', String(data.length));
      res.setHeader('X-Export-Schema-Version', String(job.schema_version));
      res.setHeader('X-Export-Purpose', String(job.export_kind));
      res.setHeader('X-Export-Warehouse-Scope', String(job.warehouse_ids_json));
      res.setHeader('X-Export-Archive-Policy', 'active-products-only');
      res.setHeader('X-Export-Fields', job.export_kind === 'warehouse_operational' ? 'sku,name,category,subcategory,minStock,warehouse-stock,warehouse-transit,warehouse-reserve' : 'sku,name,category,subcategory,prices,warehouse-stock,warehouse-transit,warehouse-reserve');
      res.setHeader('Content-Disposition', 'attachment; filename="opticstock-export-' + (job.export_kind === 'warehouse_operational' ? 'operational-' : 'catalog-') + new Date().toISOString().slice(0, 10) + '.csv"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(data);
    } catch (error) {
      if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
      throw error;
    }
  });


  app.post(
    '/api/csv/preview',
    requireAuth,
    requirePermission('canImportCsv'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        csvText?: string;
        distribution?: string;
        targetWarehouseId?: string;
      };
      if (!body.csvText || typeof body.csvText !== 'string') {
        res.status(400).json({ error: 'Передайте содержимое CSV файла' });
        return;
      }
      const distribution =
        body.distribution && VALID_DISTRIBUTIONS.has(body.distribution as CsvDistributionStrategy)
          ? (body.distribution as CsvDistributionStrategy)
          : 'single_warehouse';
      const preview = warehouseStore.previewCsvImport({
        csvText: body.csvText,
        distribution,
        targetWarehouseId: typeof body.targetWarehouseId === 'string' ? body.targetWarehouseId : undefined,
        requireWarehouseColumns: true,
      });
      res.json(preview);
    },
  );

  app.post(
    '/api/csv/import',
    requireAuth,
    requirePermission('canImportCsv'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        csvText?: string;
        mode?: 'update_prices' | 'replace_all';
        distribution?: string;
        targetWarehouseId?: string;
      };
      if (!body.csvText || typeof body.csvText !== 'string') {
        res.status(400).json({ error: 'Передайте содержимое CSV файла' });
        return;
      }

      if (body.mode === 'replace_all') {
        res.status(409).json({
          error: 'Полная замена каталога временно отключена до реализации безопасного подтверждения импорта',
          code: 'CSV_REPLACE_ALL_DISABLED',
        });
        return;
      }

      const mode = 'update_prices';
      const distribution =
        body.distribution && VALID_DISTRIBUTIONS.has(body.distribution as CsvDistributionStrategy)
          ? (body.distribution as CsvDistributionStrategy)
          : 'single_warehouse';
      const result = warehouseStore.importCsv({
        csvText: body.csvText,
        mode,
        distribution,
        targetWarehouseId: typeof body.targetWarehouseId === 'string' ? body.targetWarehouseId : undefined,
        requireWarehouseColumns: true,
        ...actorCtx(req),
      });
      res.json(result);
    },
  );

  // Test-only fault injection is unavailable in normal application startup.
  if (process.env.NODE_ENV === 'test' && process.env.OPTICSTOCK_API_ONLY === '1') {
    app.get('/api/__test/error', () => {
      throw new Error('synthetic stack secret must never reach the client');
    });
  }

  // Keep unknown API routes inside the same JSON error contract.
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ресурс не найден' });
  });

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    const bodyErr = err as { type?: string; status?: number } | null;
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      res.status(413).json({
        code: 'PAYLOAD_TOO_LARGE',
        error: 'Размер тела запроса превышает допустимый лимит',
      });
      return;
    }
    if (bodyErr?.type === 'entity.parse.failed') {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'Некорректный формат JSON в теле запроса',
      });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  // API-only mode is reserved for isolated HTTP integration tests.
  // It deliberately skips Vite/static middleware and never changes normal startup.
  if (process.env.OPTICSTOCK_API_ONLY !== '1') {
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd) {
      const distPath = path.resolve('dist');
      const indexPath = path.join(distPath, 'index.html');
      if (!fs.existsSync(distPath) || !fs.statSync(distPath).isDirectory()
        || !fs.existsSync(indexPath) || !fs.statSync(indexPath).isFile()) {
        throw new Error(
          `Production startup requires built frontend assets at ${indexPath}. Run "npm run build" before "npm start".`,
        );
      }
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(indexPath);
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  const port = runtimeConfig.port;
  app.listen(port, '0.0.0.0', () => {
    console.log(`OpticStock server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OpticStock server:', err);
  process.exit(1);
});
