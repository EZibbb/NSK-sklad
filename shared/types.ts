export type RoleId = 'manager' | 'storekeeper' | 'admin';

export type WarehouseId = 'msk' | 'spb' | 'rov';

export type CurrencyMode = 'USD' | 'RUB' | 'BOTH';

export type PriceTierKey = 'stop' | 'partner' | 'wholesale' | 'retail' | 'site';

export interface WarehouseInfo {
  id: WarehouseId;
  code: string;
  city: string;
  shortName: string;
  address: string;
}

export const WAREHOUSES: WarehouseInfo[] = [
  {
    id: 'msk',
    code: 'MSK',
    city: 'Москва',
    shortName: 'Москва',
    address: 'Логистический терминал «Север», Москва',
  },
  {
    id: 'spb',
    code: 'SPB',
    city: 'Санкт-Петербург',
    shortName: 'Питер',
    address: 'Складской комплекс «Невский», Санкт-Петербург',
  },
  {
    id: 'rov',
    code: 'ROV',
    city: 'Ростов-на-Дону',
    shortName: 'Ростов',
    address: 'Южный хаб «Дон-Логистик», Ростов-на-Дону',
  },
];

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
    defaultUserName: 'Алексей Соколов',
    summary: 'Просмотр каталога, цен USD/RUB и остатков. Постановка и снятие резервов.',
    permissions: {
      canViewCatalog: true,
      canReserve: true,
      canFulfillReserve: false,
      canTransfer: false,
      canAdjustStock: false,
      canEditPrices: false,
      canEditProducts: false,
      canManageFx: false,
      canImportCsv: false,
    },
  },
  storekeeper: {
    id: 'storekeeper',
    title: 'Кладовщик',
    defaultUserName: 'Дмитрий Волков',
    summary: 'Все права менеджера, приход/списание, перемещения между складами, отгрузка резервов.',
    permissions: {
      canViewCatalog: true,
      canReserve: true,
      canFulfillReserve: true,
      canTransfer: true,
      canAdjustStock: true,
      canEditPrices: false,
      canEditProducts: false,
      canManageFx: false,
      canImportCsv: false,
    },
  },
  admin: {
    id: 'admin',
    title: 'Администратор',
    defaultUserName: 'Елена Морозова',
    summary: 'Полный доступ: управление ценами (4 категории), номенклатурой, курсом и импортом CSV.',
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
    },
  },
};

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

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  subgroup: string;
  subcategory: string;
  pricesUsd: ProductPricesUsd;
  warehouses: Record<WarehouseId, WarehouseStockBucket>;
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: RoleId;
  title: string;
  hasPin: boolean;
  createdAt: string;
}

export type TransferStatus = 'in_transit' | 'received' | 'cancelled';

export interface TransferOrder {
  id: string;
  number: string;
  productId: string;
  sku: string;
  productName: string;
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
  | 'product_create'
  | 'csv_import';

export interface LedgerEntry {
  id: string;
  timestamp: string;
  action: LedgerActionType;
  actorName: string;
  actorRole: RoleId;
  warehouseId: WarehouseId | null;
  targetWarehouseId: WarehouseId | null;
  productId: string | null;
  sku: string | null;
  quantityDelta: number | null;
  details: string;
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
  token: string;
  memberId: string;
  role: RoleId;
  userName: string;
  permissions: RolePermissions;
  adminPasscodeRequired: boolean;
}

export interface WarehouseStateSnapshot {
  products: Product[];
  transfers: TransferOrder[];
  reservations: Reservation[];
  ledger: LedgerEntry[];
  fx: FxRateInfo;
  warehouses: WarehouseInfo[];
  teamMembers: TeamMember[];
}
