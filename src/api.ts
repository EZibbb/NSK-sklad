import {
  type ApiFieldError,
  type AuthBootstrapResponse,
  type AuthSessionResponse,
  type BulkPriceAdjustResult,
  type CsvDistributionStrategy,
  type CompanyProfile,
  type CsvPreviewResult,
  type InboundTransitReviewItem,
  type InboundTransitSourcePreview,
  type CurrencyMode,
  type FxRateHistoryEntry,
  type FxRateInfo,
  type LedgerActionGroup,
  type LedgerActorOption,
  type LedgerEntry,
  type PaginatedResult,
  type PriceTierKey,
  type Product,
  type ProductLifecycleFilter,
  type ProductPricesUsd,
  type ProductSaleState,
  type ProductVersionDiffResult,
  type ProductVersionReconstructionResult,
  type ProductVersionRecord,
  type Reservation,
  type RoleId,
  type TaxonomyAlias,
  type TaxonomyCatalog,
  type TaxonomyLevel,
  type TaxonomyNode,
  type TeamMember,
  type TransferOrder,
  type WarehouseId,
  type WarehouseInfo,
  type WarehouseStateSnapshot,
  type WarehousekeeperProduct,
  type WarehousekeeperStateSnapshot,
  type WarehousekeeperWarehouse,
} from '../shared/types.ts';

let authTokenInMemory: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
let sessionGeneration = 0;

const SAFE_SERVER_ERROR_MESSAGE = 'Внутренняя ошибка сервера';
const SAFE_UNKNOWN_ERROR_MESSAGE = 'Не удалось выполнить запрос';

const KNOWN_API_ERROR_CODES = new Set([
  'VALIDATION_ERROR',
  'AUTH_REQUIRED',
  'FORBIDDEN',
  'NOT_FOUND',
  'STATE_CONFLICT',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'BUSINESS_RULE_VIOLATION',
  'RATE_LIMITED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
  'REQUEST_FAILED',
  'TRANSFER_INSTANT_RECEIVE_DISABLED',
  'TRANSFER_RETURN_WORKFLOW_REQUIRED',
  'ASYNC_EXPORT_REQUIRED',
  'EXPORT_FORBIDDEN',
  'INVALID_OPERATION_ID',
  'CSV_REPLACE_ALL_DISABLED',
]);

function defaultApiErrorCode(status: number): string {
  const codes: Record<number, string> = {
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
  return codes[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED');
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly fieldErrors: ApiFieldError[];
  readonly retryAfterSeconds: number | null;

  constructor(params: {
    message: string;
    status: number;
    code: string;
    requestId: string | null;
    fieldErrors: ApiFieldError[];
    retryAfterSeconds: number | null;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
    this.fieldErrors = params.fieldErrors;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export async function parseApiErrorResponse(response: Response, fallbackMessage?: string): Promise<ApiError> {
  let payload: Record<string, unknown> = {};
  try {
    const parsed = await response.json() as unknown;
    if (parsed && typeof parsed === 'object') payload = parsed as Record<string, unknown>;
  } catch {
    // Malformed/non-JSON error bodies intentionally fall back to a safe message.
  }
  const nested = payload.error && typeof payload.error === 'object'
    ? payload.error as Record<string, unknown> : undefined;
  const rawMessage = typeof payload.error === 'string' ? payload.error
    : typeof nested?.message === 'string' ? nested.message
      : typeof payload.message === 'string' ? payload.message : undefined;
  const status = response.status;
  const rawCode = typeof payload.code === 'string' ? payload.code
    : typeof nested?.code === 'string' ? nested.code : undefined;
  const knownCode = Boolean(rawCode && /^[A-Z][A-Z0-9_]{1,63}$/.test(rawCode) && KNOWN_API_ERROR_CODES.has(rawCode));
  const code = knownCode ? rawCode! : defaultApiErrorCode(status);
  const message = status >= 500 ? (fallbackMessage ?? SAFE_SERVER_ERROR_MESSAGE)
    : rawCode && !knownCode ? (fallbackMessage ?? SAFE_UNKNOWN_ERROR_MESSAGE)
      : rawMessage ?? fallbackMessage ?? `Ошибка запроса (${status})`;
  const rawRequestId = typeof nested?.requestId === 'string' ? nested.requestId
    : typeof payload.requestId === 'string' ? payload.requestId : response.headers.get('X-Request-Id');
  const rawFieldErrors = Array.isArray(nested?.fieldErrors) ? nested.fieldErrors
    : Array.isArray(payload.fieldErrors) ? payload.fieldErrors : [];
  const fieldErrors = rawFieldErrors.flatMap((item): ApiFieldError[] => {
    if (!item || typeof item !== 'object') return [];
    const value = item as Record<string, unknown>;
    if (typeof value.field !== 'string' || typeof value.code !== 'string' || typeof value.message !== 'string') return [];
    return [{ field: value.field, code: value.code, message: value.message }];
  });
  const rawRetry = nested?.retryAfterSeconds ?? payload.retryAfterSeconds;
  const retryAfterSeconds = typeof rawRetry === 'number' && Number.isFinite(rawRetry) && rawRetry >= 0
    ? rawRetry : null;
  return new ApiError({ message, status, code, requestId: rawRequestId, fieldErrors, retryAfterSeconds });
}

export type ApiTransportErrorKind = 'offline' | 'network' | 'timeout' | 'aborted' | 'invalid_response';

const SAFE_TRANSPORT_MESSAGES: Record<ApiTransportErrorKind, string> = {
  offline: 'Нет подключения к интернету',
  network: 'Не удалось связаться с сервером',
  timeout: 'Время ожидания ответа истекло',
  aborted: 'Запрос был отменён',
  invalid_response: 'Сервер вернул некорректный ответ',
};

export class ApiTransportError extends Error {
  readonly kind: ApiTransportErrorKind;

  constructor(kind: ApiTransportErrorKind) {
    super(SAFE_TRANSPORT_MESSAGES[kind]);
    this.name = 'ApiTransportError';
    this.kind = kind;
  }
}

export function classifyApiTransportError(
  error: unknown,
  signal?: AbortSignal | null,
  online: boolean = typeof navigator === 'undefined' ? true : navigator.onLine,
): ApiTransportError {
  const errorName = error instanceof Error ? error.name : '';
  const reasonName = signal?.reason instanceof Error ? signal.reason.name : '';
  if (reasonName === 'TimeoutError' || errorName === 'TimeoutError') {
    return new ApiTransportError('timeout');
  }
  if (signal?.aborted || errorName === 'AbortError') {
    return new ApiTransportError('aborted');
  }
  if (error instanceof SyntaxError) {
    return new ApiTransportError('invalid_response');
  }
  if (!online) {
    return new ApiTransportError('offline');
  }
  return new ApiTransportError('network');
}

function createClientOperationRef(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `op-${globalThis.crypto.randomUUID().slice(0, 12)}`;
  }
  return `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class ApiMutationOutcomeUnknownError extends Error {
  readonly method: string;
  readonly operationRef: string;
  readonly requestMayHaveBeenProcessed = true;

  constructor(method: string, operationRef: string = createClientOperationRef()) {
    super('Не удалось подтвердить результат операции. Обновите данные перед повтором.');
    this.name = 'ApiMutationOutcomeUnknownError';
    this.method = method;
    this.operationRef = operationRef;
  }
}

export function isMutationOutcomeUnknownError(error: unknown): error is ApiMutationOutcomeUnknownError {
  return error instanceof ApiMutationOutcomeUnknownError;
}

export function isStateConflictApiError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    (error.status === 409 || error.code === 'STATE_CONFLICT' || error.code === 'INSUFFICIENT_STOCK')
  );
}

export class StaleSessionRequestError extends Error {
  constructor() {
    super('Запрос относится к завершённой сессии');
    this.name = 'StaleSessionRequestError';
  }
}

export function getSessionGeneration(): number {
  return sessionGeneration;
}

export function advanceSessionGeneration(): number {
  sessionGeneration += 1;
  return sessionGeneration;
}

export function isSessionGenerationCurrent(generation: number): boolean {
  return generation === sessionGeneration;
}

export function isStaleSessionRequestError(error: unknown): boolean {
  return error instanceof StaleSessionRequestError;
}

function assertSessionGeneration(generation: number): void {
  if (!isSessionGenerationCurrent(generation)) {
    throw new StaleSessionRequestError();
  }
}

async function awaitSessionResult<T>(promise: Promise<T>, generation: number): Promise<T> {
  try {
    const result = await promise;
    assertSessionGeneration(generation);
    return result;
  } catch (error) {
    assertSessionGeneration(generation);
    throw error;
  }
}

export function getSessionToken(): string | null {
  return authTokenInMemory;
}

export function setSessionToken(token: string | null): void {
  authTokenInMemory = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  opts: { notifyUnauthorized?: boolean } = {},
): Promise<T> {
  const requestGeneration = sessionGeneration;
  const requestToken = authTokenInMemory;
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'OpticStock');
  if (requestToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${requestToken}`);
  }

  const method = (options.method ?? 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const signalWasAbortedBeforeDispatch = options.signal?.aborted ?? false;
  const onlineAtDispatch = typeof navigator === 'undefined' ? true : navigator.onLine;

  let response: Response;
  try {
    response = await awaitSessionResult(fetch(url, {
      ...options,
      credentials: 'include',
      headers,
    }), requestGeneration);
  } catch (error) {
    if (error instanceof StaleSessionRequestError) throw error;
    if (isMutation && !signalWasAbortedBeforeDispatch && onlineAtDispatch) {
      throw new ApiMutationOutcomeUnknownError(method);
    }
    throw classifyApiTransportError(error, options.signal, onlineAtDispatch);
  }
  assertSessionGeneration(requestGeneration);

  if (!response.ok) {
    const apiError = await parseApiErrorResponse(response);
    assertSessionGeneration(requestGeneration);
    if (
      response.status === 401 &&
      opts.notifyUnauthorized !== false &&
      authTokenInMemory === requestToken
    ) {
      authTokenInMemory = null;
      unauthorizedHandler?.();
    }
    throw apiError;
  }
  let data: T;
  try {
    data = await awaitSessionResult(response.json() as Promise<T>, requestGeneration);
  } catch (error) {
    if (error instanceof StaleSessionRequestError) throw error;
    if (isMutation) throw new ApiMutationOutcomeUnknownError(method);
    throw classifyApiTransportError(error, options.signal);
  }
  assertSessionGeneration(requestGeneration);
  return data;
}

async function downloadCsvFile(url: string, fileName: string, errorMessage: string, exportGrant?: string): Promise<void> {
  const requestGeneration = sessionGeneration;
  const requestToken = authTokenInMemory;
  const headers = new Headers();
  headers.set('X-Requested-With', 'OpticStock');
  if (exportGrant) headers.set('X-Export-Grant', exportGrant);
  if (requestToken) {
    headers.set('Authorization', `Bearer ${requestToken}`);
  }

  let response: Response;
  try {
    response = await awaitSessionResult(fetch(url, { credentials: 'include', headers }), requestGeneration);
  } catch (error) {
    if (error instanceof StaleSessionRequestError) throw error;
    throw classifyApiTransportError(error);
  }
  assertSessionGeneration(requestGeneration);
  if (!response.ok) {
    const apiError = await parseApiErrorResponse(response, errorMessage);
    assertSessionGeneration(requestGeneration);
    if (response.status === 401 && authTokenInMemory === requestToken) {
      authTokenInMemory = null;
      unauthorizedHandler?.();
    }
    throw apiError;
  }

  let blob: Blob;
  try {
    blob = await awaitSessionResult(response.blob(), requestGeneration);
  } catch (error) {
    if (error instanceof StaleSessionRequestError) throw error;
    throw classifyApiTransportError(error);
  }
  assertSessionGeneration(requestGeneration);
  const objectUrl = URL.createObjectURL(blob);
  try {
    assertSessionGeneration(requestGeneration);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const api = {
  getAuthBootstrap(): Promise<AuthBootstrapResponse> {
    return apiRequest<AuthBootstrapResponse>('/api/auth/bootstrap', {}, { notifyUnauthorized: false });
  },

  completeInitialSetup(payload: {
    directorPassword: string;
    memberPasswords?: Record<string, string>;
  }): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>(
      '/api/auth/setup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { notifyUnauthorized: false },
    );
  },

  login(payload: {
    memberId?: string;
    login?: string;
    password: string;
  }): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { notifyUnauthorized: false },
    );
  },

  impersonateMember(targetMemberId: string): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>('/api/auth/impersonate', {
      method: 'POST',
      body: JSON.stringify({ targetMemberId }),
    });
  },

  async logout(): Promise<{ ok: boolean }> {
    const requestGeneration = sessionGeneration;
    const requestToken = authTokenInMemory;
    try {
      return await apiRequest<{ ok: boolean }>(
        '/api/auth/logout',
        { method: 'POST' },
        { notifyUnauthorized: false },
      );
    } finally {
      if (isSessionGenerationCurrent(requestGeneration) && authTokenInMemory === requestToken) {
        authTokenInMemory = null;
      }
    }
  },

  getTeam(): Promise<TeamMember[]> {
    return apiRequest<TeamMember[]>('/api/team');
  },

  addTeamMember(payload: {
    name: string;
    login: string;
    role: RoleId;
    title: string;
    password: string;
  }): Promise<TeamMember> {
    return apiRequest<TeamMember>('/api/team', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTeamMember(
    memberId: string,
    payload: {
      name?: string;
      role?: RoleId;
      title?: string;
      isActive?: boolean;
      newPassword?: string;
    },
  ): Promise<TeamMember> {
    return apiRequest<TeamMember>(`/api/team/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deactivateTeamMember(memberId: string): Promise<TeamMember> {
    return apiRequest<TeamMember>(`/api/team/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    });
  },

  getState(): Promise<WarehouseStateSnapshot | WarehousekeeperStateSnapshot> {
    return apiRequest<WarehouseStateSnapshot>('/api/state');
  },

  getWarehouses(): Promise<Array<WarehouseInfo | WarehousekeeperWarehouse>> {
    return apiRequest<WarehouseInfo[]>('/api/warehouses');
  },

  createWarehouse(payload: {
    code: string;
    city: string;
    shortName?: string;
    address?: string;
  }): Promise<WarehouseInfo> {
    return apiRequest<WarehouseInfo>('/api/warehouses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateWarehouse(
    warehouseId: string,
    payload: { code?: string; city?: string; shortName?: string; address?: string; sortOrder?: number },
  ): Promise<WarehouseInfo> {
    return apiRequest<WarehouseInfo>(`/api/warehouses/${encodeURIComponent(warehouseId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  archiveWarehouse(warehouseId: string): Promise<WarehouseInfo> {
    return apiRequest<WarehouseInfo>(`/api/warehouses/${encodeURIComponent(warehouseId)}/archive`, {
      method: 'POST',
    });
  },

  restoreWarehouse(warehouseId: string): Promise<WarehouseInfo> {
    return apiRequest<WarehouseInfo>(`/api/warehouses/${encodeURIComponent(warehouseId)}/restore`, {
      method: 'POST',
    });
  },

  refreshFx(force = true): Promise<FxRateInfo> {
    return apiRequest<FxRateInfo>(`/api/fx-rate?refresh=${force ? '1' : '0'}`);
  },

  updateFxSettings(manualOverride: number | null, markupPercent: number): Promise<FxRateInfo> {
    return apiRequest<FxRateInfo>('/api/fx-rate', {
      method: 'PATCH',
      body: JSON.stringify({ manualOverride, markupPercent }),
    });
  },

  getCompanyProfile(): Promise<CompanyProfile> {
    return apiRequest<CompanyProfile>('/api/company-profile');
  },

  updateCompanyProfile(payload: { name: string; inn: string }): Promise<CompanyProfile> {
    return apiRequest<CompanyProfile>('/api/company-profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getFxHistory(limit = 30): Promise<FxRateHistoryEntry[]> {
    return apiRequest<FxRateHistoryEntry[]>(`/api/fx-rate/history?limit=${limit}`);
  },

  getProductsPage(params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    deficitOnly?: boolean;
    status?: ProductLifecycleFilter;
    saleState?: ProductSaleState | 'all';
  }): Promise<PaginatedResult<Product>> {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    if (params.deficitOnly) qs.set('deficitOnly', '1');
    if (params.status && params.status !== 'active') qs.set('status', params.status);
    if (params.saleState && params.saleState !== 'all') qs.set('saleState', params.saleState);
    return apiRequest<PaginatedResult<Product>>(`/api/products?${qs.toString()}`);
  },

  getProductById(productId: string): Promise<Product | WarehousekeeperProduct> {
    return apiRequest<Product | WarehousekeeperProduct>(`/api/products/${encodeURIComponent(productId)}`);
  },

  getWarehousekeeperProductsPage(params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    deficitOnly?: boolean;
  }): Promise<PaginatedResult<WarehousekeeperProduct>> {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    if (params.deficitOnly) qs.set('deficitOnly', '1');
    return apiRequest<PaginatedResult<WarehousekeeperProduct>>(`/api/products?${qs.toString()}`);
  },

  getLedgerPage(params: {
    page?: number;
    limit?: number;
    action?: string;
    group?: LedgerActionGroup;
    warehouseId?: string;
    actor?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }): Promise<PaginatedResult<LedgerEntry>> {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.action && params.action !== 'all') qs.set('action', params.action);
    if (params.group && params.group !== 'all') qs.set('group', params.group);
    if (params.warehouseId && params.warehouseId !== 'all') qs.set('warehouseId', params.warehouseId);
    if (params.actor && params.actor !== 'all') qs.set('actor', params.actor);
    if (params.dateFrom?.trim()) qs.set('dateFrom', params.dateFrom.trim());
    if (params.dateTo?.trim()) qs.set('dateTo', params.dateTo.trim());
    if (params.search?.trim()) qs.set('search', params.search.trim());
    return apiRequest<PaginatedResult<LedgerEntry>>(`/api/ledger?${qs.toString()}`);
  },

  getLedgerActors(): Promise<LedgerActorOption[]> {
    return apiRequest<LedgerActorOption[]>('/api/ledger/actors');
  },

  async downloadExportLedgerCsv(params: {
    action?: string;
    group?: LedgerActionGroup;
    warehouseId?: string;
    actor?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }): Promise<void> {
    const qs = new URLSearchParams();
    if (params.action && params.action !== 'all') qs.set('action', params.action);
    if (params.group && params.group !== 'all') qs.set('group', params.group);
    if (params.warehouseId && params.warehouseId !== 'all') qs.set('warehouseId', params.warehouseId);
    if (params.actor && params.actor !== 'all') qs.set('actor', params.actor);
    if (params.dateFrom?.trim()) qs.set('dateFrom', params.dateFrom.trim());
    if (params.dateTo?.trim()) qs.set('dateTo', params.dateTo.trim());
    if (params.search?.trim()) qs.set('search', params.search.trim());
    const queryStr = qs.toString();
    await downloadCsvFile(
      `/api/ledger/export${queryStr ? `?${queryStr}` : ''}`,
      `opticstock-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      'Не удалось выгрузить журнал аудита',
    );
  },

  createReserve(payload: {
    productId: string;
    warehouseId: WarehouseId;
    quantity: number;
    clientName: string;
    priceTier: PriceTierKey;
    comment: string;
  }): Promise<Reservation> {
    return apiRequest<Reservation>('/api/reserves', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  releaseReserve(reservationId: string): Promise<Reservation> {
    return apiRequest<Reservation>(`/api/reserves/${encodeURIComponent(reservationId)}/release`, {
      method: 'POST',
    });
  },

  fulfillReserve(reservationId: string): Promise<Reservation> {
    return apiRequest<Reservation>(`/api/reserves/${encodeURIComponent(reservationId)}/fulfill`, {
      method: 'POST',
    });
  },

  createTransfer(payload: {
    productId: string;
    fromWarehouse: WarehouseId;
    toWarehouse: WarehouseId;
    quantity: number;
    comment: string;
    instantReceive?: boolean;
  }): Promise<TransferOrder> {
    return apiRequest<TransferOrder>('/api/transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  receiveTransfer(transferId: string): Promise<TransferOrder> {
    return apiRequest<TransferOrder>(`/api/transfers/${encodeURIComponent(transferId)}/receive`, {
      method: 'POST',
    });
  },

  cancelTransfer(transferId: string): Promise<TransferOrder> {
    return apiRequest<TransferOrder>(`/api/transfers/${encodeURIComponent(transferId)}/cancel`, {
      method: 'POST',
    });
  },

  adjustStock(payload: {
    productId: string;
    warehouseId: WarehouseId;
    mode: 'in' | 'out';
    quantity: number;
    comment: string;
  }): Promise<Product> {
    return apiRequest<Product>('/api/stock/adjust', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createProduct(payload: {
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
  }): Promise<Product> {
    return apiRequest<Product>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProduct(
    productId: string,
    payload: {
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
      pricesUsd?: ProductPricesUsd;
    },
  ): Promise<Product> {
    return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getTaxonomy(includeArchived = false): Promise<TaxonomyCatalog> {
    const qs = includeArchived ? '?includeArchived=1' : '';
    return apiRequest<TaxonomyCatalog>(`/api/taxonomy${qs}`);
  },

  createTaxonomyNode(payload: {
    level: TaxonomyLevel;
    parentId?: string | null;
    name: string;
    sortOrder?: number;
  }): Promise<TaxonomyNode> {
    return apiRequest<TaxonomyNode>('/api/taxonomy/nodes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTaxonomyNode(
    nodeId: string,
    payload: {
      name?: string;
      parentId?: string | null;
      sortOrder?: number;
      expectedVersion?: number;
    },
  ): Promise<TaxonomyNode> {
    return apiRequest<TaxonomyNode>(`/api/taxonomy/nodes/${encodeURIComponent(nodeId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  archiveTaxonomyNode(
    nodeId: string,
    payload?: { expectedVersion?: number },
  ): Promise<TaxonomyNode> {
    return apiRequest<TaxonomyNode>(`/api/taxonomy/nodes/${encodeURIComponent(nodeId)}/archive`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  restoreTaxonomyNode(
    nodeId: string,
    payload?: { expectedVersion?: number },
  ): Promise<TaxonomyNode> {
    return apiRequest<TaxonomyNode>(`/api/taxonomy/nodes/${encodeURIComponent(nodeId)}/restore`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  createTaxonomyAlias(payload: {
    targetNodeId: string;
    alias: string;
    source?: string;
  }): Promise<TaxonomyAlias> {
    return apiRequest<TaxonomyAlias>('/api/taxonomy/aliases', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  revokeTaxonomyAlias(aliasId: string): Promise<TaxonomyAlias> {
    return apiRequest<TaxonomyAlias>(`/api/taxonomy/aliases/${encodeURIComponent(aliasId)}`, {
      method: 'DELETE',
    });
  },

  archiveProduct(
    productId: string,
    payload?: { reason?: string; expectedVersion?: number },
  ): Promise<Product> {
    return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}/archive`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  restoreProduct(
    productId: string,
    payload?: { reason?: string; expectedVersion?: number },
  ): Promise<Product> {
    return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}/restore`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  deleteProduct(
    productId: string,
    payload?: { reason?: string; expectedVersion?: number },
  ): Promise<{ ok: boolean; product?: Product }> {
    return apiRequest<{ ok: boolean; product?: Product }>(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      body: payload ? JSON.stringify(payload) : undefined,
    });
  },

  getProductHistory(
    productId: string,
    params?: { from?: string; to?: string; actorId?: string; source?: string; page?: number; limit?: number },
  ): Promise<PaginatedResult<ProductVersionRecord>> {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.actorId) qs.set('actorId', params.actorId);
    if (params?.source) qs.set('source', params.source);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<PaginatedResult<ProductVersionRecord>>(
      `/api/products/${encodeURIComponent(productId)}/history${suffix}`,
    );
  },

  compareProductVersions(
    productId: string,
    fromVersion: number,
    toVersion: number,
  ): Promise<ProductVersionDiffResult> {
    const qs = new URLSearchParams({
      fromVersion: String(fromVersion),
      toVersion: String(toVersion),
    });
    return apiRequest<ProductVersionDiffResult>(
      `/api/products/${encodeURIComponent(productId)}/history/diff?${qs.toString()}`,
    );
  },

  reconstructProductVersion(
    productId: string,
    params: { version?: number; at?: string },
  ): Promise<ProductVersionReconstructionResult> {
    const qs = new URLSearchParams();
    if (params.version !== undefined) qs.set('version', String(params.version));
    if (params.at) qs.set('at', params.at);
    return apiRequest<ProductVersionReconstructionResult>(
      `/api/products/${encodeURIComponent(productId)}/history/reconstruct?${qs.toString()}`,
    );
  },

  compensateProductVersion(
    productId: string,
    payload: { compensatesEventId: string; reason: string; correlationId?: string },
  ): Promise<ProductVersionRecord> {
    return apiRequest<ProductVersionRecord>(
      `/api/products/${encodeURIComponent(productId)}/history/compensate`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  bulkAdjustPrices(payload: {
    category?: string;
    productIds?: string[];
    tiers: PriceTierKey[];
    percent: number;
    idempotencyKey?: string;
    reason?: string;
  }): Promise<BulkPriceAdjustResult> {
    return apiRequest<BulkPriceAdjustResult>('/api/products/bulk-prices', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  previewCsv(payload: {
    csvText: string;
    distribution?: CsvDistributionStrategy;
    targetWarehouseId?: WarehouseId;
  }): Promise<CsvPreviewResult> {
    return apiRequest<CsvPreviewResult>('/api/csv/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  importCsv(
    csvText: string,
    mode: 'update_prices' | 'replace_all',
    options?: {
      distribution?: CsvDistributionStrategy;
      targetWarehouseId?: WarehouseId;
    },
  ): Promise<{ importedCount: number; updatedCount: number }> {
    return apiRequest<{ importedCount: number; updatedCount: number }>('/api/csv/import', {
      method: 'POST',
      body: JSON.stringify({
        csvText,
        mode,
        distribution: options?.distribution,
        targetWarehouseId: options?.targetWarehouseId,
      }),
    });
  },

  previewInboundTransitSource(payload: { csvText: string; sourceFileName: string }): Promise<InboundTransitSourcePreview> {
    return apiRequest<InboundTransitSourcePreview>('/api/inbound-transit/review/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  importInboundTransitSource(payload: { csvText: string; sourceFileName: string }): Promise<{ createdCount: number; existingCount: number; sourceHash: string }> {
    return apiRequest<{ createdCount: number; existingCount: number; sourceHash: string }>('/api/inbound-transit/review/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getInboundTransitReview(): Promise<InboundTransitReviewItem[]> {
    return apiRequest<InboundTransitReviewItem[]>('/api/inbound-transit/review');
  },

  async downloadExportCsv(): Promise<void> {
    const operationId = crypto.randomUUID();
    const job = await apiRequest<{ jobId: string }>('/api/csv/exports', {
      method: 'POST',
      body: JSON.stringify({ operationId }),
    });
    let current: { state: string; errorCode?: string | null } | null = null;
    for (let attempt = 0; attempt < 120; attempt += 1) {
      current = await apiRequest<{ state: string; errorCode?: string | null }>(
        `/api/csv/exports/${encodeURIComponent(job.jobId)}`,
      );
      if (current.state === 'succeeded') break;
      if (['failed', 'cancelled', 'expired'].includes(current.state)) {
        throw new Error(current.errorCode || 'Не удалось сформировать CSV выгрузку');
      }
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
    }
    if (!current || current.state !== 'succeeded') {
      await apiRequest(`/api/csv/exports/${encodeURIComponent(job.jobId)}/cancel`, { method: 'POST' }).catch(() => undefined);
      throw new Error('Экспорт выполняется слишком долго; задание остановлено');
    }
    const grant = await apiRequest<{ grant: string }>(
      `/api/csv/exports/${encodeURIComponent(job.jobId)}/download-grant`,
      { method: 'POST' },
    );
    await downloadCsvFile(
      `/api/csv/exports/${encodeURIComponent(job.jobId)}/file`,
      `opticstock-export-${new Date().toISOString().slice(0, 10)}.csv`,
      'Не удалось скачать CSV выгрузку',
      grant.grant,
    );
  },
};

// Подписи складов теперь строятся от справочника из БД (см. warehouseLabel)
export function warehouseLabel(warehouses: WarehouseInfo[], id: WarehouseId): string {
  return warehouses.find((w) => w.id === id)?.shortName ?? id;
}

export function formatUsd(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return '—';
  return `$${amount.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRub(amountUsd: number | null, usdToRub: number): string {
  if (amountUsd === null || !Number.isFinite(amountUsd)) return '—';
  const rub = amountUsd * usdToRub;
  return `${rub.toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} ₽`;
}

export function formatPriceByMode(
  amountUsd: number | null,
  mode: CurrencyMode,
  usdToRub: number,
): { primary: string; secondary: string | null } {
  if (amountUsd === null || !Number.isFinite(amountUsd)) {
    return { primary: '—', secondary: null };
  }
  if (mode === 'USD') {
    return { primary: formatUsd(amountUsd), secondary: null };
  }
  if (mode === 'RUB') {
    return { primary: formatRub(amountUsd, usdToRub), secondary: null };
  }
  return {
    primary: formatUsd(amountUsd),
    secondary: formatRub(amountUsd, usdToRub),
  };
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const PRICE_TIER_LABELS: Record<PriceTierKey, string> = {
  stop: 'Стоп',
  partner: 'Партнер',
  wholesale: 'Опт',
  retail: 'Розница',
  site: 'Сайт',
};
