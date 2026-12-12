export type RoleId = 'manager' | 'storekeeper' | 'admin';

export interface ApiFieldError {
  field: string;
  code: string;
  message: string;
}

export interface ApiErrorEnvelope {
  code: string;
  message: string;
  requestId: string;
  fieldErrors: ApiFieldError[];
  retryAfterSeconds: number | null;
}

export interface ApiErrorResponse {
  error: ApiErrorEnvelope;
}

/** Server-derived identity scope. Never accept these values as client authority. */
export interface ServerIdentityContext {
  userId: string;
  membershipId: string;
  tenantId: string;
}

/** Tenant scope accepted by server-side repositories only; never a client authority field. */
export type VerifiedTenantScope = Pick<ServerIdentityContext, 'tenantId'>;

// Склады — динамический справочник из БД (этап 2): id больше не ограничен msk/spb/rov
export type WarehouseId = string;

export type CurrencyMode = 'USD' | 'RUB' | 'BOTH';

export type PriceTierKey = 'stop' | 'partner' | 'wholesale' | 'retail' | 'site';

export interface WarehouseInfo {
  id: WarehouseId;
  code: string;
  city: string;
  shortName: string;
  address: string;
  isActive: boolean;
  sortOrder: number;
}

export interface RolePermissions {
  canViewCatalog: boolean;
  canReserve: boolean;
  canFulfillReserve: boolean;
  canTransfer: boolean;
  canAdjustStock: boolean;
  canEditPrices: boolean;
  canEditProducts: boolean;
  canManageFx: boolean;
  canImportCsv: boolean;
  canExportCsv: boolean;
  canManageWarehouses: boolean;
  canManageWarehouseGrants: boolean;
  canManageTeam: boolean;
}

export interface RoleDefinition {
  id: RoleId;
  title: string;
  defaultUserName: string;
  summary: string;
  permissions: RolePermissions;
}

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  manager: {
    id: 'manager',
    title: 'Менеджер',
    defaultUserName: 'Менеджер 1',
    summary: 'Просмотр разрешённых полей каталога и собственных операций; резервирование только через quote-linked workflow.',
    permissions: {
      canViewCatalog: true,
      canReserve: false,
      canFulfillReserve: false,
      canTransfer: false,
      canAdjustStock: false,
      canEditPrices: false,
      canEditProducts: false,
      canManageFx: false,
      canImportCsv: false,
      canExportCsv: false,
      canManageWarehouses: false,
      canManageWarehouseGrants: false,
      canManageTeam: false,
    },
  },
  storekeeper: {
    id: 'storekeeper',
    title: 'Кладовщик',
    defaultUserName: 'Кладовщик',
    summary: 'Перемещения и физическая отгрузка резервов только на назначенных складах; без цен, создания/снятия резервов и складских корректировок.',
    permissions: {
      canViewCatalog: true,
      canReserve: false,
      canFulfillReserve: true,
      canTransfer: true,
      canAdjustStock: false,
      canEditPrices: false,
      canEditProducts: false,
      canManageFx: false,
      canImportCsv: false,
      canExportCsv: true,
      canManageWarehouses: false,
      canManageWarehouseGrants: false,
      canManageTeam: false,
    },
  },
  admin: {
    id: 'admin',
    title: 'Руководитель',
    defaultUserName: 'Руководитель',
    summary: 'Полный доступ: цены, номенклатура, склады, команда, пароли и аудит.',
    permissions: {
      canViewCatalog: true,
      canReserve: true,
      canFulfillReserve: true,
      canTransfer: true,
      canAdjustStock: true,
      canEditPrices: true,
      canEditProducts: true,
      canManageFx: true,
      canImportCsv: true,
      canExportCsv: true,
      canManageWarehouses: true,
      canManageWarehouseGrants: true,
      canManageTeam: true,
    },
  },
};

export interface WarehouseGrant {
  grantId: string; membershipId: string; warehouseId: WarehouseId;
  grantedByMembershipId: string; grantedAt: string; grantReason: string;
  revokedByMembershipId: string | null; revokedAt: string | null; revokeReason: string | null;
}

export interface WarehouseStockBucket {
  stock: number;
  transit: number;
  reserve: number;
}

export interface ProductPricesUsd {
  stop: number | null;
  partner: number | null;
  wholesale: number | null;
  retail: number | null;
  site: number | null;
}

export const TAXONOMY_CLEAR_TOKEN = '__CLEAR__';

export type TaxonomyLevel = 'category' | 'subcategory' | 'subgroup';

export type TaxonomyNodeStatus = 'active' | 'archived';

export interface TaxonomyNode {
  id: string;
  parentId: string | null;
  level: TaxonomyLevel;
  name: string;
  status: TaxonomyNodeStatus;
  sortOrder: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaxonomyAlias {
  aliasId: string;
  targetNodeId: string;
  alias: string;
  source: string;
  status: 'active' | 'revoked';
  approvedByMembershipId: string | null;
  approvedAt: string;
  revokedByMembershipId: string | null;
  revokedAt: string | null;
}

export interface TaxonomyCatalog {
  nodes: TaxonomyNode[];
  aliases: TaxonomyAlias[];
}

export type ProductSaleState = 'sellable' | 'not_for_sale';

export type ProductLifecycleFilter = 'active' | 'archived' | 'all';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  subgroup: string;
  subcategory: string;
  categoryId?: string | null;
  subcategoryId?: string | null;
  subgroupId?: string | null;
  minStock: number;
  pricesUsd: ProductPricesUsd;
  warehouses: Record<WarehouseId, WarehouseStockBucket>;
  updatedAt: string;
  version?: number;
  isArchived?: boolean;
  saleState?: ProductSaleState;
  archivedAt?: string | null;
  archivedByMembershipId?: string | null;
  archiveReason?: string | null;
  restoredAt?: string | null;
  restoredByMembershipId?: string | null;
}

export interface TeamMember {
  id: string;
  name: string;
  login: string;
  role: RoleId;
  title: string;
  hasPassword: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface PublicAccountHint {
  id: string;
  name: string;
}

export interface DocumentProductSnapshot {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  category: string | null;
  subcategory: string | null;
  subgroup: string | null;
  productVersion: number | null;
  capturedAt: string;
  source: 'document_create' | 'legacy_backfill';
}

export type TransferStatus = 'in_transit' | 'received' | 'cancelled';

export interface TransferOrder {
  id: string;
  number: string;
  productId: string;
  sku: string;
  productName: string;
  productSnapshot?: DocumentProductSnapshot | null;
  fromWarehouse: WarehouseId;
  toWarehouse: WarehouseId;
  quantity: number;
  status: TransferStatus;
  comment: string;
  createdBy: string;
  createdByRole: RoleId;
  createdAt: string;
  completedAt: string | null;
  completedBy: string | null;
}

export type ReservationStatus = 'active' | 'fulfilled' | 'released';

export interface Reservation {
  id: string;
  number: string;
  productId: string;
  sku: string;
  productName: string;
  productSnapshot?: DocumentProductSnapshot | null;
  warehouseId: WarehouseId;
  quantity: number;
  clientName: string;
  priceTier: PriceTierKey;
  comment: string;
  status: ReservationStatus;
  createdBy: string;
  createdByRole: RoleId;
  createdAt: string;
  updatedAt: string;
}

export type LedgerActionType =
  | 'stock_in'
  | 'stock_out'
  | 'reserve_create'
  | 'reserve_release'
  | 'reserve_fulfill'
  | 'transfer_send'
  | 'transfer_receive'
  | 'transfer_cancel'
  | 'price_update'
  | 'bulk_price_update'
  | 'product_create'
  | 'product_archive'
  | 'product_restore'
  | 'taxonomy_update'
  | 'csv_import'
  | 'warehouse_create'
  | 'warehouse_update'
  | 'warehouse_archive'
  | 'team_update'
  | 'auth_impersonate'
  | 'fx_update';

export type LedgerActionGroup = 'all' | 'stock' | 'reserves' | 'pricing' | 'admin';

export const LEDGER_ACTION_GROUPS: Record<
  Exclude<LedgerActionGroup, 'all'>,
  LedgerActionType[]
> = {
  stock: ['stock_in', 'stock_out', 'transfer_send', 'transfer_receive', 'transfer_cancel'],
  reserves: ['reserve_create', 'reserve_release', 'reserve_fulfill'],
  pricing: [
    'price_update',
    'bulk_price_update',
    'product_create',
    'product_archive',
    'product_restore',
    'taxonomy_update',
    'csv_import',
    'fx_update',
  ],
  admin: ['warehouse_create', 'warehouse_update', 'warehouse_archive', 'team_update', 'auth_impersonate'],
};

export interface AuditFieldDiff {
  field: string;
  label: string;
  before: string | null;
  after: string | null;
}

export interface LedgerActorOption {
  id: string | null;
  name: string;
  role: RoleId | null;
  isActive: boolean;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  action: LedgerActionType;
  actorId?: string | null;
  actorName: string;
  actorRole: RoleId;
  impersonatedBy?: string | null;
  warehouseId: WarehouseId | null;
  targetWarehouseId: WarehouseId | null;
  productId: string | null;
  sku: string | null;
  quantityDelta: number | null;
  details: string;
  changes?: AuditFieldDiff[];
}

export interface FxRateInfo {
  usdToRub: number;
  cbrRate: number;
  markupPercent: number;
  manualOverride: number | null;
  source: string;
  updatedAt: string;
  cbrDate: string;
}

export interface AuthSessionResponse {
  token?: string;
  memberId: string;
  login: string;
  role: RoleId;
  userName: string;
  permissions: RolePermissions;
  impersonatedBy: string | null;
}

export interface AuthBootstrapResponse {
  authenticated: boolean;
  needsInitialSetup: boolean;
  session: AuthSessionResponse | null;
  accounts: PublicAccountHint[];
  setupAccounts: PublicAccountHint[];
}

export interface FxRateHistoryEntry {
  id: number;
  cbrRate: number;
  effectiveRate: number;
  manualOverride: number | null;
  markupPercent: number;
  source: string;
  rateDate: string;
  fetchedAt: string;
  actorName: string | null;
}

export type CsvDistributionStrategy = 'single_warehouse' | 'equal' | 'ratio_50_30_20';

export type InboundTransitReviewStatus =
  | 'requires_details'
  | 'converted_to_inbound_shipment'
  | 'closed_without_shipment';

export interface InboundTransitReviewItem {
  id: string;
  sourceFileName: string;
  sourceRow: number;
  sku: string;
  productName: string;
  quantity: number;
  status: InboundTransitReviewStatus;
  sender: string | null;
  destinationWarehouseId: WarehouseId | null;
  shipmentDate: string | null;
  expectedArrivalDate: string | null;
  convertedShipmentId: string | null;
  closureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InboundTransitSourcePreview {
  sourceHash: string;
  sourceFileName: string;
  totalTransitItems: number;
  totalTransitUnits: number;
  existingItems: number;
  newItems: number;
  items: Array<{ sourceRow: number; sku: string; productName: string; quantity: number }>;
}

export interface CsvPreviewResult {
  totalRows: number;
  matchedExisting: number;
  newProducts: number;
  hasWarehouseColumns: boolean;
  detectedWarehouses: string[];
  totalStockUnits: number;
  sampleSkus: string[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CompanyProfile {
  name: string;
  inn: string;
  updatedAt: string | null;
}

export interface WarehousekeeperProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  subgroup: string;
  subcategory: string;
  minStock: number;
  warehouses: Partial<Record<WarehouseId, WarehouseStockBucket>>;
  updatedAt: string;
  isArchived?: boolean;
  saleState?: ProductSaleState;
}

export interface WarehousekeeperWarehouse {
  id: WarehouseId;
  code: string;
  city: string;
  shortName: string;
  isActive: boolean;
  sortOrder: number;
}

export interface WarehousekeeperTransfer {
  id: string;
  number: string;
  productId: string;
  sku: string;
  productName: string;
  fromWarehouse: WarehouseId;
  toWarehouse: WarehouseId;
  quantity: number;
  status: TransferStatus;
  createdAt: string;
  completedAt: string | null;
}

export interface WarehousekeeperReservation {
  id: string;
  number: string;
  productId: string;
  sku: string;
  productName: string;
  warehouseId: WarehouseId;
  quantity: number;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
}

/** Server-enforced operational read model. Commercial, FX, directory and audit fields are absent. */
export interface WarehousekeeperStateSnapshot {
  role: 'storekeeper';
  products: WarehousekeeperProduct[];
  transfers: WarehousekeeperTransfer[];
  reservations: WarehousekeeperReservation[];
  warehouses: WarehousekeeperWarehouse[];
}

export interface WarehouseStateSnapshot {
  products: Product[];
  transfers: TransferOrder[];
  reservations: Reservation[];
  ledgerCount: number;
  fx: FxRateInfo;
  warehouses: WarehouseInfo[];
  accountOptions: PublicAccountHint[];
  teamMembers: TeamMember[];
}

export type ProductVersionEventType =
  | 'create'
  | 'update'
  | 'archive'
  | 'restore'
  | 'bulk_price_update'
  | 'csv_import'
  | 'taxonomy_propagation'
  | 'migration_baseline'
  | 'compensation';

export interface ProductVersionSnapshot {
  id: string;
  sku: string;
  name: string;
  category: string;
  subcategory: string;
  subgroup: string;
  categoryId: string | null;
  subcategoryId: string | null;
  subgroupId: string | null;
  minStock: number;
  saleState: ProductSaleState;
  isArchived: boolean;
  pricesUsd: ProductPricesUsd;
  version: number;
}

export interface ProductVersionFieldDiff {
  field: string;
  label: string;
  before: string | number | boolean | null;
  after: string | number | boolean | null;
}

export interface ProductVersionRecord {
  versionEventId: string;
  productId: string;
  beforeVersion: number | null;
  afterVersion: number;
  eventType: ProductVersionEventType;
  source: string;
  reason: string;
  actorId: string | null;
  actorName: string;
  actorRole: RoleId;
  impersonatedBy: string | null;
  correlationId: string | null;
  batchId: string | null;
  compensatesEventId: string | null;
  beforeSnapshot: ProductVersionSnapshot | null;
  afterSnapshot: ProductVersionSnapshot;
  diff: ProductVersionFieldDiff[];
  occurredAt: string;
}

export interface ProductVersionDiffResult {
  productId: string;
  fromVersion: number;
  toVersion: number;
  fromEventId: string;
  toEventId: string;
  fromSnapshot: ProductVersionSnapshot;
  toSnapshot: ProductVersionSnapshot;
  diff: ProductVersionFieldDiff[];
}

export interface ProductVersionReconstructionResult {
  productId: string;
  requestedVersion: number | null;
  requestedAt: string | null;
  completeness: 'complete' | 'incomplete';
  source: string | null;
  matchedEventId: string | null;
  matchedVersion: number | null;
  occurredAt: string | null;
  message: string;
  snapshot: ProductVersionSnapshot | null;
}

export interface BulkPriceBatchItemResult {
  productId: string;
  sku: string;
  beforeVersion: number;
  afterVersion: number;
  changed: boolean;
  beforePricesUsd: ProductPricesUsd;
  afterPricesUsd: ProductPricesUsd;
}

export interface BulkPriceAdjustResult {
  batchId: string;
  idempotencyKey: string | null;
  replayed: boolean;
  requestedProductIds: string[];
  updatedCount: number;
  items: BulkPriceBatchItemResult[];
}

