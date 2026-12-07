import {
  type AuthBootstrapResponse,
  type AuthSessionResponse,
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
  type ProductPricesUsd,
  type Reservation,
  type RoleId,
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

  const response = await awaitSessionResult(fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  }), requestGeneration);
  assertSessionGeneration(requestGeneration);

  if (!response.ok) {
    let message = `Ошибка запроса (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // Ignore parse error
    }
    assertSessionGeneration(requestGeneration);
    if (
      response.status === 401 &&
      opts.notifyUnauthorized !== false &&
      authTokenInMemory === requestToken
    ) {
      authTokenInMemory = null;
      unauthorizedHandler?.();
    }
    throw new Error(message);
  }
  const data = await awaitSessionResult(response.json() as Promise<T>, requestGeneration);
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

  const response = await awaitSessionResult(fetch(url, { credentials: 'include', headers }), requestGeneration);
  assertSessionGeneration(requestGeneration);
  if (!response.ok) {
    let message = errorMessage;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // Ignore parse error
    }
    assertSessionGeneration(requestGeneration);
    if (response.status === 401 && authTokenInMemory === requestToken) {
      authTokenInMemory = null;
      unauthorizedHandler?.();
    }
    throw new Error(message);
  }

  const blob = await awaitSessionResult(response.blob(), requestGeneration);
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
  }): Promise<PaginatedResult<Product>> {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    if (params.deficitOnly) qs.set('deficitOnly', '1');
    return apiRequest<PaginatedResult<Product>>(`/api/products?${qs.toString()}`);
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
    category: string;
    subgroup?: string;
    subcategory: string;
    minStock?: number;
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
      category?: string;
      subgroup?: string;
      subcategory?: string;
      minStock?: number;
      pricesUsd?: ProductPricesUsd;
    },
  ): Promise<Product> {
    return apiRequest<Product>(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(productId: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
  },

  bulkAdjustPrices(payload: {
    category: string;
    tiers: PriceTierKey[];
    percent: number;
  }): Promise<{ updatedCount: number }> {
    return apiRequest<{ updatedCount: number }>('/api/products/bulk-prices', {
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
