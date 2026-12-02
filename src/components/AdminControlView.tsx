import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  KeyRound,
  LogIn,
  Package,
  PackagePlus,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  type CsvPreviewResult,
  type CurrencyMode,
  type FxRateHistoryEntry,
  type FxRateInfo,
  type PaginatedResult,
  type PriceTierKey,
  type Product,
  type RoleId,
  type RolePermissions,
  type TeamMember,
  type WarehouseId,
  type WarehouseInfo,
} from '../../shared/types.ts';
import {
  PRICE_TIER_LABELS,
  api,
  formatDateTime,
  formatPriceByMode,
  formatRub,
  formatUsd,
} from '../api.ts';

type AdminSubTab = 'company' | 'warehouses' | 'products' | 'team' | 'fx_csv';

interface AdminControlViewProps {
  products: Product[];
  warehouses: WarehouseInfo[];
  teamMembers: TeamMember[];
  currentMemberId: string;
  fx: FxRateInfo;
  currencyMode: CurrencyMode;
  onCreateWarehouse: (payload: {
    code: string;
    city: string;
    shortName: string;
    address: string;
  }) => Promise<void>;
  onUpdateWarehouse: (
    warehouseId: string,
    payload: {
      code?: string;
      city?: string;
      shortName?: string;
      address?: string;
    },
  ) => Promise<void>;
  onArchiveWarehouse: (warehouseId: string) => Promise<void>;
  onRestoreWarehouse: (warehouseId: string) => Promise<void>;
  onOpenCreateProduct: () => void;
  onOpenEditProduct: (product: Product) => void;
  onOpenAdjustStock: (product: Product, warehouse?: WarehouseId) => void;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateProductMinStock: (productId: string, minStock: number) => Promise<void>;
  onBulkAdjustPrices: (payload: {
    category: string;
    tiers: PriceTierKey[];
    percent: number;
  }) => Promise<number>;
  onAddTeamMember: (payload: {
    name: string;
    login: string;
    role: RoleId;
    title: string;
    password: string;
  }) => Promise<void>;
  onUpdateTeamMember: (
    memberId: string,
    payload: {
      name?: string;
      role?: RoleId;
      title?: string;
      isActive?: boolean;
      newPassword?: string;
    },
  ) => Promise<void>;
  onRemoveTeamMember: (memberId: string) => Promise<void>;
  onImpersonate: (targetMemberId: string) => Promise<void>;
  onRefreshFx: () => Promise<void>;
  refreshingFx: boolean;
  onUpdateFx: (manualOverride: number | null, markupPercent: number) => Promise<void>;
  onExportCsv: () => Promise<void>;
  exportingCsv: boolean;
  onImportCsv: (
    csvText: string,
    mode: 'update_prices' | 'replace_all',
    options?: {
    },
  ) => Promise<{ importedCount: number; updatedCount: number }>;
}

const ALL_TIERS: PriceTierKey[] = ['stop', 'partner', 'wholesale', 'retail', 'site'];

const PERMISSION_ROWS: Array<{ key: keyof RolePermissions; label: string }> = [
  { key: 'canViewCatalog', label: 'Просмотр каталога, 5 категорий цен (USD/RUB) и остатков складов' },
  { key: 'canReserve', label: 'Постановка позиций в резерв и снятие резерва' },
  { key: 'canFulfillReserve', label: 'Отгрузка резерва (списание со склада)' },
  { key: 'canTransfer', label: 'Перемещения между складами сети' },
  { key: 'canAdjustStock', label: 'Приход и списание остатков на складах' },
  { key: 'canEditPrices', label: 'Редактирование цен (Стоп, Партнер, Опт, Розница, Сайт) и переоценка' },
  { key: 'canEditProducts', label: 'Добавление, редактирование и удаление номенклатуры' },
  { key: 'canManageFx', label: 'Ручная корректировка курса USD/RUB и наценки' },
  { key: 'canImportCsv', label: 'Импорт и массовое обновление прайс-листа CSV' },
  { key: 'canManageWarehouses', label: 'Добавление, редактирование и архивация складов' },
  { key: 'canManageTeam', label: 'Управление сотрудниками, паролями и входом в профили' },
];

export function AdminControlView({
  products,
  warehouses,
  teamMembers,
  currentMemberId,
  fx,
  currencyMode,
  onCreateWarehouse,
  onUpdateWarehouse,
  onArchiveWarehouse,
  onRestoreWarehouse,
  onOpenCreateProduct,
  onOpenEditProduct,
  onOpenAdjustStock,
  onDeleteProduct,
  onUpdateProductMinStock,
  onBulkAdjustPrices,
  onAddTeamMember,
  onUpdateTeamMember,
  onRemoveTeamMember,
  onImpersonate,
  onRefreshFx,
  refreshingFx,
  onUpdateFx,
  onExportCsv,
  exportingCsv,
  onImportCsv,
}: AdminControlViewProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('company');

  // Company profile state
  const [companyName, setCompanyName] = useState('');
  const [companyInn, setCompanyInn] = useState('');
  const [companyBusy, setCompanyBusy] = useState(false);
  const [companyMessage, setCompanyMessage] = useState<string | null>(null);
  const [companyError, setCompanyError] = useState<string | null>(null);

  useEffect(() => {
    if (subTab !== 'company') return;
    let cancelled = false;
    api.getCompanyProfile().then((profile) => {
      if (cancelled) return;
      setCompanyName(profile.name);
      setCompanyInn(profile.inn);
    }).catch((err) => {
      if (!cancelled) setCompanyError(err instanceof Error ? err.message : 'Не удалось загрузить профиль компании');
    });
    return () => { cancelled = true; };
  }, [subTab]);

  const handleSaveCompanyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompanyBusy(true);
    setCompanyMessage(null);
    setCompanyError(null);
    try {
      const profile = await api.updateCompanyProfile({ name: companyName, inn: companyInn });
      setCompanyName(profile.name);
      setCompanyInn(profile.inn);
      setCompanyMessage('Профиль компании сохранён');
    } catch (err) {
      setCompanyError(err instanceof Error ? err.message : 'Не удалось сохранить профиль компании');
    } finally {
      setCompanyBusy(false);
    }
  };

  // Warehouse form & edit state
  const [whCode, setWhCode] = useState('');
  const [whCity, setWhCity] = useState('');
  const [whShortName, setWhShortName] = useState('');
  const [whAddress, setWhAddress] = useState('');
  const [whBusy, setWhBusy] = useState(false);
  const [whError, setWhError] = useState<string | null>(null);
  const [editingWhId, setEditingWhId] = useState<string | null>(null);
  const [editWhDraft, setEditWhDraft] = useState({
    code: '',
    city: '',
    shortName: '',
    address: '',
  });
  const [confirmArchiveWhId, setConfirmArchiveWhId] = useState<string | null>(null);

  // Products & bulk price state
  const [prodSearch, setProdSearch] = useState('');
  const [debouncedProdSearch, setDebouncedProdSearch] = useState('');
  const [prodCategoryFilter, setProdCategoryFilter] = useState('all');
  const [deficitOnly, setDeficitOnly] = useState(false);
  const [prodPage, setProdPage] = useState(1);
  const [prodPageData, setProdPageData] = useState<PaginatedResult<Product> | null>(null);
  const [prodLoading, setProdLoading] = useState(false);
  const [prodLoadError, setProdLoadError] = useState<string | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [prodError, setProdError] = useState<string | null>(null);
  const [editingMinStockId, setEditingMinStockId] = useState<string | null>(null);
  const [minStockDraft, setMinStockDraft] = useState('');
  const [minStockBusy, setMinStockBusy] = useState(false);

  const [bulkCategory, setBulkCategory] = useState('all');
  const [bulkTiers, setBulkTiers] = useState<Set<PriceTierKey>>(
    new Set(['partner', 'wholesale', 'retail']),
  );
  const [bulkPercent, setBulkPercent] = useState('5');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Team state
  const [newName, setNewName] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newRole, setNewRole] = useState<RoleId>('manager');
  const [newTitle, setNewTitle] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);

  const [passwordTargetId, setPasswordTargetId] = useState<string | null>(null);
  const [passwordDraft, setPasswordDraft] = useState('');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberDraft, setMemberDraft] = useState<{
    name: string;
    role: RoleId;
    title: string;
  }>({ name: '', role: 'manager', title: '' });
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  // FX & CSV import state
  const [manualOverrideInput, setManualOverrideInput] = useState<string>(
    fx.manualOverride !== null ? String(fx.manualOverride) : '',
  );
  const [markupInput, setMarkupInput] = useState<string>(String(fx.markupPercent));
  const [savingFx, setSavingFx] = useState(false);
  const [fxMessage, setFxMessage] = useState<string | null>(null);
  const [fxError, setFxError] = useState<string | null>(null);
  const [fxHistory, setFxHistory] = useState<FxRateHistoryEntry[]>([]);
  const [fxHistoryLoading, setFxHistoryLoading] = useState(false);

  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.isActive),
    [warehouses],
  );

  const [importMode, setImportMode] = useState<'update_prices' | 'replace_all'>('update_prices');
  const [previewingCsv, setPreviewingCsv] = useState(false);
  const [pendingCsv, setPendingCsv] = useState<{
    fileName: string;
    csvText: string;
    preview: CsvPreviewResult;
  } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    setManualOverrideInput(fx.manualOverride !== null ? String(fx.manualOverride) : '');
    setMarkupInput(String(fx.markupPercent));
  }, [fx.manualOverride, fx.markupPercent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedProdSearch(prodSearch.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [prodSearch]);

  useEffect(() => {
    if (subTab !== 'products') return;
    let cancelled = false;
    setProdLoading(true);
    setProdLoadError(null);
    api
      .getProductsPage({
        page: prodPage,
        limit: 50,
        search: debouncedProdSearch,
        category: prodCategoryFilter,
        deficitOnly,
      })
      .then((res) => {
        if (!cancelled) {
          setProdPageData(res);
          if (res.page !== prodPage) {
            setProdPage(res.page);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProdLoadError(err instanceof Error ? err.message : 'Не удалось загрузить позиции');
        }
      })
      .finally(() => {
        if (!cancelled) setProdLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subTab, prodPage, debouncedProdSearch, prodCategoryFilter, deficitOnly, products]);

  useEffect(() => {
    if (subTab !== 'fx_csv') return;
    let cancelled = false;
    setFxHistoryLoading(true);
    api
      .getFxHistory(25)
      .then((rows) => {
        if (!cancelled) setFxHistory(rows);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setFxHistoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subTab, fx.updatedAt]);

  // Analytics & valuation across warehouses
  const analytics = useMemo(() => {
    let totalStopUsd = 0;
    let totalWholesaleUsd = 0;
    let totalRetailUsd = 0;
    let totalUnits = 0;
    const perWh: Record<
      string,
      {
        stock: number;
        reserve: number;
        transit: number;
        stopUsd: number;
        wholesaleUsd: number;
        retailUsd: number;
      }
    > = {};

    for (const w of warehouses) {
      perWh[w.id] = {
        stock: 0,
        reserve: 0,
        transit: 0,
        stopUsd: 0,
        wholesaleUsd: 0,
        retailUsd: 0,
      };
    }

    const lowStockItems: Array<{ product: Product; available: number; totalStock: number }> = [];

    for (const p of products) {
      const stop = p.pricesUsd.stop ?? p.pricesUsd.wholesale ?? 0;
      const wholesale = p.pricesUsd.wholesale ?? p.pricesUsd.retail ?? 0;
      const retail = p.pricesUsd.retail ?? p.pricesUsd.wholesale ?? 0;

      let pStock = 0;
      let pReserve = 0;

      for (const w of warehouses) {
        const b = p.warehouses[w.id];
        if (!b) continue;
        pStock += b.stock;
        pReserve += b.reserve;

        const bucketStats = perWh[w.id];
        bucketStats.stock += b.stock;
        bucketStats.reserve += b.reserve;
        bucketStats.transit += b.transit;
        bucketStats.stopUsd += b.stock * stop;
        bucketStats.wholesaleUsd += b.stock * wholesale;
        bucketStats.retailUsd += b.stock * retail;

        totalUnits += b.stock;
        totalStopUsd += b.stock * stop;
        totalWholesaleUsd += b.stock * wholesale;
        totalRetailUsd += b.stock * retail;
      }

      const available = Math.max(0, pStock - pReserve);
      if (p.minStock > 0 && available <= p.minStock) {
        lowStockItems.push({ product: p, available, totalStock: pStock });
      }
    }

    return {
      totalStopUsd,
      totalWholesaleUsd,
      totalRetailUsd,
      potentialWholesaleMarginUsd: Math.max(0, totalWholesaleUsd - totalStopUsd),
      totalUnits,
      perWh,
      lowStockItems,
    };
  }, [products, warehouses]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products],
  );

  const activeWarehousesCount = activeWarehouses.length;

  const paginatedProducts = prodPageData?.items ?? [];
  const prodTotal = prodPageData?.total ?? products.length;
  const prodCurrentPage = prodPageData?.page ?? prodPage;
  const prodTotalPages = prodPageData?.totalPages ?? 1;
  const prodStartIdx = prodTotal === 0 ? 0 : (prodCurrentPage - 1) * 50 + 1;
  const prodEndIdx = prodTotal === 0 ? 0 : Math.min(prodTotal, prodStartIdx + paginatedProducts.length - 1);

  const bulkAffectedCount = useMemo(() => {
    if (bulkTiers.size === 0) return 0;
    const tiers = Array.from(bulkTiers);
    let count = 0;
    for (const p of products) {
      if (bulkCategory !== 'all' && p.category !== bulkCategory) continue;
      if (tiers.some((t) => p.pricesUsd[t] !== null)) {
        count += 1;
      }
    }
    return count;
  }, [products, bulkCategory, bulkTiers]);

  const parsedBulkPercent = useMemo(() => {
    const pct = Number(bulkPercent.replace(',', '.'));
    return Number.isFinite(pct) ? pct : null;
  }, [bulkPercent]);

  const handleSaveMinStock = async (productId: string) => {
    const val = Math.floor(Number(minStockDraft));
    if (!Number.isFinite(val) || val < 0) {
      setProdError('Мин. остаток должен быть целым неотрицательным числом');
      return;
    }
    setProdError(null);
    setMinStockBusy(true);
    try {
      await onUpdateProductMinStock(productId, val);
      setEditingMinStockId(null);
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Не удалось обновить мин. остаток');
    } finally {
      setMinStockBusy(false);
    }
  };

  const handleAddWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setWhBusy(true);
    setWhError(null);
    try {
      await onCreateWarehouse({
        code: whCode.trim(),
        city: whCity.trim(),
        shortName: whShortName.trim() || whCity.trim(),
        address: whAddress.trim(),
      });
      setWhCode('');
      setWhCity('');
      setWhShortName('');
      setWhAddress('');
    } catch (err) {
      setWhError(err instanceof Error ? err.message : 'Ошибка добавления склада');
    } finally {
      setWhBusy(false);
    }
  };

  const handleSaveWhEdit = async (id: string) => {
    setWhBusy(true);
    setWhError(null);
    try {
      await onUpdateWarehouse(id, editWhDraft);
      setEditingWhId(null);
    } catch (err) {
      setWhError(err instanceof Error ? err.message : 'Ошибка обновления склада');
    } finally {
      setWhBusy(false);
    }
  };

  const handleBulkPricesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkError(null);
    setBulkMessage(null);
    const pct = Number(bulkPercent.replace(',', '.'));
    if (!Number.isFinite(pct) || pct === 0) {
      setBulkError('Укажите ненулевой процент изменения');
      return;
    }
    setBulkBusy(true);
    try {
      const updated = await onBulkAdjustPrices({
        category: bulkCategory,
        tiers: Array.from(bulkTiers),
        percent: pct,
      });
      setBulkMessage(`Цены обновлены у ${updated} позиций`);
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Не удалось обновить цены');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleAddMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    if (Array.from(newPassword).length < 8 || Array.from(newPassword).length > 128) {
      setTeamError('Пароль сотрудника должен содержать от 8 до 128 символов');
      return;
    }
    setTeamBusy(true);
    try {
      await onAddTeamMember({
        name: newName.trim(),
        login: newLogin.trim(),
        role: newRole,
        title: newTitle.trim() || ROLE_DEFINITIONS[newRole].title,
        password: newPassword,
      });
      setNewName('');
      setNewLogin('');
      setNewTitle('');
      setNewPassword('');
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Ошибка добавления сотрудника');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleSavePassword = async (id: string) => {
    setTeamError(null);
    if (Array.from(passwordDraft).length < 8 || Array.from(passwordDraft).length > 128) {
      setTeamError('Новый пароль должен содержать от 8 до 128 символов');
      return;
    }
    setTeamBusy(true);
    try {
      await onUpdateTeamMember(id, { newPassword: passwordDraft });
      setPasswordTargetId(null);
      setPasswordDraft('');
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Ошибка смены пароля');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleSaveMemberEdit = async (id: string) => {
    setTeamError(null);
    setTeamBusy(true);
    try {
      await onUpdateTeamMember(id, memberDraft);
      setEditingMemberId(null);
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Ошибка обновления профиля');
    } finally {
      setTeamBusy(false);
    }
  };

  const formatMoney = (usd: number) => {
    const f = formatPriceByMode(usd, currencyMode, fx.usdToRub);
    return f.secondary ? `${f.primary} (${f.secondary})` : f.primary;
  };

  const handleSaveFx = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFx(true);
    setFxMessage(null);
    setFxError(null);
    try {
      const overrideVal = manualOverrideInput.trim() ? Number(manualOverrideInput) : null;
      const markupVal = markupInput.trim() ? Number(markupInput) : 0;
      await onUpdateFx(overrideVal, markupVal);
      setFxMessage('Параметры курса сохранены');
    } catch (err) {
      setFxError(err instanceof Error ? err.message : 'Ошибка сохранения параметров курса');
    } finally {
      setSavingFx(false);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const headers = [
      'Артикул',
      'Номенклатура',
      'Категория',
      'Подкатегория',
      'Стоп 
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const preview = await api.previewCsv({ csvText: text });
      setPendingCsv({ fileName: file.name, csvText: text, preview });
    } catch (err) {
      setPendingCsv(null);
      setImportError(err instanceof Error ? err.message : 'Ошибка разбора CSV файла');
    } finally {
      setPreviewingCsv(false);
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsv) return;
    setImportingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const result = await onImportCsv(pendingCsv.csvText, importMode);
      setImportStatus(
        `Файл «${pendingCsv.fileName}» загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
      setPendingCsv(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Valuation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка остатков (Стоп)</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalStopUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalStopUsd, fx.usdToRub)} · {analytics.totalUnits.toLocaleString('ru-RU')} шт.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Опт / Маржа</div>
          <div className="mt-1 text-lg font-semibold text-[#0F4C81] font-mono tabular-nums">
            {formatUsd(analytics.totalWholesaleUsd)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            +{formatUsd(analytics.potentialWholesaleMarginUsd)} к цене Стоп
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Рознице</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalRetailUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalRetailUsd, fx.usdToRub)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Контроль мин. остатка</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold font-mono tabular-nums ${
                analytics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.lowStockItems.length}
            </span>
            <span className="text-xs text-slate-500">поз. требуют пополнения</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Порог настраивается в карточке товара
          </div>
        </div>
      </div>

      {/* Sub-navigation Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'company',
              label: 'Профиль компании',
              icon: Building2,
            },
            {
              id: 'warehouses',
              label: `Склады сети (${warehouses.length})`,
              icon: Building2,
            },
            {
              id: 'products',
              label: `Позиции, цены и мин. остатки (${products.length})`,
              icon: Package,
            },
            {
              id: 'team',
              label: `Команда, пароли и вход в профили (${teamMembers.length})`,
              icon: Users,
            },
            {
              id: 'fx_csv',
              label: 'Курс, CSV и права',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'company' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Профиль компании</h2>
              <p className="text-xs text-slate-500 mt-1">
                Реквизиты организации, от имени которой ведётся складской учёт.
              </p>
            </div>
            <form onSubmit={handleSaveCompanyProfile} className="p-6 space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-name">
                  Полное наименование компании
                </label>
                <input
                  id="company-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Например, ООО «НСКом»"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-inn">
                  ИНН
                </label>
                <input
                  id="company-inn"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}|[0-9]{12}"
                  maxLength={12}
                  value={companyInn}
                  onChange={(e) => setCompanyInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="10 или 12 цифр"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Укажите ИНН без пробелов и разделителей.</p>
              </div>
              {companyError && <div className="text-xs text-red-700 font-medium">{companyError}</div>}
              {companyMessage && <div className="text-xs text-emerald-700 font-medium">{companyMessage}</div>}
              <button
                type="submit"
                disabled={companyBusy}
                className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50"
              >
                {companyBusy ? 'Сохранение...' : 'Сохранить профиль компании'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 1: WAREHOUSES CRUD & VALUATION */}
      {subTab === 'warehouses' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Склады и распределение капитала
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Редактирование адресов и кодов, архивация и восстановление пустых складов.
              </p>
            </div>

            {whError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {whError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Код</th>
                    <th className="py-2.5 px-4">Город / Адрес</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Остаток</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Резерв / Транзит</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Стоп)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Опт)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {warehouses.map((wh) => {
                    const stats = analytics.perWh[wh.id] ?? {
                      stock: 0,
                      reserve: 0,
                      transit: 0,
                      stopUsd: 0,
                      wholesaleUsd: 0,
                    };
                    const isEditing = editingWhId === wh.id;
                    const isEmpty =
                      stats.stock === 0 && stats.reserve === 0 && stats.transit === 0;

                    return (
                      <tr key={wh.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editWhDraft.code}
                              onChange={(e) =>
                                setEditWhDraft((d) => ({ ...d, code: e.target.value }))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            wh.code
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[230px]">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={editWhDraft.city}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, city: e.target.value }))
                                  }
                                  placeholder="Город"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  value={editWhDraft.shortName}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, shortName: e.target.value }))
                                  }
                                  placeholder="Краткое название"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={editWhDraft.address}
                                onChange={(e) =>
                                  setEditWhDraft((d) => ({ ...d, address: e.target.value }))
                                }
                                placeholder="Адрес"
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {wh.city}{' '}
                                <span className="font-normal text-slate-400">
                                  ({wh.shortName})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">{wh.address}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.stock.toLocaleString('ru-RU')} шт.
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          <span className={stats.reserve > 0 ? 'text-red-600' : ''}>
                            {stats.reserve}
                          </span>
                          {' / '}
                          <span>{stats.transit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.stopUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.wholesaleUsd)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              wh.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {wh.isActive ? 'Активен' : 'В архиве'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={whBusy}
                                onClick={() => handleSaveWhEdit(wh.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                title="Сохранить"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWhId(null)}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Отмена"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmArchiveWhId === wh.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setWhError(null);
                                  onArchiveWarehouse(wh.id)
                                    .then(() => setConfirmArchiveWhId(null))
                                    .catch((err) => {
                                      setConfirmArchiveWhId(null);
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка архивации',
                                      );
                                    });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium"
                              >
                                В архив
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveWhId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWhId(wh.id);
                                  setEditWhDraft({
                                    code: wh.code,
                                    city: wh.city,
                                    shortName: wh.shortName,
                                    address: wh.address,
                                  });
                                }}
                                title="Редактировать склад"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {wh.isActive ? (
                                <button
                                  type="button"
                                  disabled={!isEmpty || activeWarehousesCount <= 1}
                                  onClick={() => setConfirmArchiveWhId(wh.id)}
                                  title={
                                    !isEmpty
                                      ? 'Архивировать можно только пустой склад без остатков, резервов и транзита'
                                      : activeWarehousesCount <= 1
                                        ? 'Последний активный склад нельзя отправить в архив'
                                        : 'Отправить склад в архив'
                                  }
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWhError(null);
                                    onRestoreWarehouse(wh.id).catch((err) =>
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка восстановления',
                                      ),
                                    );
                                  }}
                                  title="Восстановить склад из архива"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Восстановить</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Warehouse Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Добавить новый склад</h3>
            <p className="text-xs text-slate-500 mb-4">
              Новый склад сразу появится в таблице каталога, перемещениях и постановке в резерв.
            </p>
            <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Код (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="EKB"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Город</label>
                <input
                  type="text"
                  required
                  value={whCity}
                  onChange={(e) => setWhCity(e.target.value)}
                  placeholder="Екатеринбург"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Краткое имя
                </label>
                <input
                  type="text"
                  value={whShortName}
                  onChange={(e) => setWhShortName(e.target.value)}
                  placeholder="Екб"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Адрес</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Урал-Логистик, ул. Базовая"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={whBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS, BULK PRICING & LOW-STOCK ALERTS */}
      {subTab === 'products' && (
        <div className="space-y-6">
          {/* Bulk Price Adjustment */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#0F4C81]" />
                  <span>Массовое изменение цен в USD (%)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Мгновенная индексация прайс-листа по выбранному разделу и категориям цен.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            </div>

            <form
              onSubmit={handleBulkPricesSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100"
            >
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Раздел каталога
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы ({products.length} поз.)</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Какие цены изменить
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ALL_TIERS.map((tier) => {
                    const checked = bulkTiers.has(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setBulkTiers((prev) => {
                            const next = new Set(prev);
                            if (next.has(tier)) next.delete(tier);
                            else next.add(tier);
                            return next;
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Изменение (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="-80"
                    max="300"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    placeholder="+5 или -5"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    bulkBusy ||
                    bulkTiers.size === 0 ||
                    bulkAffectedCount === 0 ||
                    parsedBulkPercent === null ||
                    parsedBulkPercent === 0
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {bulkBusy ? 'Применение...' : 'Применить'}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Предпросмотр: будет пересчитано позиций —{' '}
                <span className="font-mono font-semibold text-slate-800">{bulkAffectedCount}</span>
                {parsedBulkPercent !== null && parsedBulkPercent !== 0 && (
                  <>
                    {' '}
                    (коэффициент{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {parsedBulkPercent > 0 ? `+${parsedBulkPercent}%` : `${parsedBulkPercent}%`}
                    </span>
                    )
                  </>
                )}
              </span>
              {bulkTiers.size === 0 && (
                <span className="text-amber-700">Выберите хотя бы одну ценовую категорию</span>
              )}
            </div>

            {bulkMessage && <div className="text-xs font-medium text-emerald-700">{bulkMessage}</div>}
            {bulkError && <div className="text-xs font-medium text-red-700">{bulkError}</div>}
          </section>

          {/* Low-Stock Deficit Alerts */}
          {analytics.lowStockItems.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-lg overflow-hidden">
              <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Позиции ниже минимального остатка ({analytics.lowStockItems.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-4">Артикул</th>
                      <th className="py-2 px-4">Номенклатура</th>
                      <th className="py-2 px-3 text-right">Доступно</th>
                      <th className="py-2 px-3 text-right">Мин. порог</th>
                      <th className="py-2 px-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.lowStockItems.map(({ product: p, available }) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-mono font-semibold text-slate-900">
                          {p.sku}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{p.name}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {available} шт.
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {p.minStock} шт.
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>Пополнить</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Product Directory Editor */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Редактор номенклатуры и минимальных остатков
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрое редактирование карточек, приход/списание и удаление неиспользуемых SKU.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeficitOnly((d) => !d);
                    setProdPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deficitOnly
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Только дефицит ({analytics.lowStockItems.length})
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => {
                      setProdSearch(e.target.value);
                      setProdPage(1);
                    }}
                    placeholder="Поиск артикула..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-56"
                  />
                </div>
                <select
                  value={prodCategoryFilter}
                  onChange={(e) => {
                    setProdCategoryFilter(e.target.value);
                    setProdPage(1);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(prodError || prodLoadError) && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{prodError ?? prodLoadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setProdError(null);
                    setProdLoadError(null);
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Артикул</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Номенклатура / Раздел</th>
                    <th className="py-2.5 px-3 text-right">Стоп $</th>
                    <th className="py-2.5 px-3 text-right">Опт $</th>
                    <th className="py-2.5 px-3 text-right">Розн. $</th>
                    <th className="py-2.5 px-3 text-right">Остаток</th>
                    <th className="py-2.5 px-3 text-right">Мин. порог</th>
                    <th className="py-2.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${prodLoading ? 'opacity-60' : ''}`}>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                        {prodLoading
                          ? 'Загрузка позиций каталога...'
                          : 'По заданным фильтрам позиции не найдены.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((p) => {
                      let sumStock = 0;
                      for (const b of Object.values(p.warehouses)) sumStock += b.stock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-slate-900 line-clamp-1">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.category}
                              {p.subcategory ? ` · ${p.subcategory}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.stop)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(p.pricesUsd.wholesale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.retail)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sumStock} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingMinStockId === p.id ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={minStockDraft}
                                  onChange={(e) => setMinStockDraft(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 text-xs font-mono text-right border border-slate-300 rounded bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={minStockBusy}
                                  onClick={() => void handleSaveMinStock(p.id)}
                                  title="Сохранить порог"
                                  className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMinStockId(null)}
                                  title="Отмена"
                                  className="p-1 rounded border border-slate-200 text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdError(null);
                                  setEditingMinStockId(p.id);
                                  setMinStockDraft(String(p.minStock ?? 0));
                                }}
                                title="Нажмите, чтобы быстро изменить мин. остаток"
                                className={`underline decoration-dotted hover:text-slate-900 ${
                                  p.minStock > 0 ? 'text-slate-700 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {p.minStock > 0 ? `${p.minStock} шт.` : 'Задать'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    onDeleteProduct(p.id)
                                      .then(() => setConfirmDeleteProdId(null))
                                      .catch((err) => {
                                        setConfirmDeleteProdId(null);
                                        setProdError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Не удалось удалить позицию',
                                        );
                                      });
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditProduct(p)}
                                  title="Редактировать"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenAdjustStock(p)}
                                  title="Приход / списание"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    setConfirmDeleteProdId(p.id);
                                  }}
                                  title="Удалить позицию"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                {prodTotal > 0 ? (
                  <>
                    Показано <strong className="font-mono text-slate-900">{prodStartIdx}–{prodEndIdx}</strong> из{' '}
                    <strong className="font-mono text-slate-900">{prodTotal}</strong>
                  </>
                ) : (
                  'Позиций нет'
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage <= 1}
                  onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
                  Стр. {prodCurrentPage} из {prodTotalPages}
                </span>
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => Math.min(prodTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Вперёд</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TEAM, PASSWORDS & DIRECTOR IMPERSONATION */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Сотрудники, пароли и доступ к профилям
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Руководитель может войти в профиль любого сотрудника без пароля, сбросить пароль
                или отключить учётную запись. Обратный вход в Руководителя всегда требует пароль
                Руководителя.
              </p>
            </div>

            {teamError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {teamError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Сотрудник / Должность</th>
                    <th className="py-2.5 px-3">Логин</th>
                    <th className="py-2.5 px-3">Роль</th>
                    <th className="py-2.5 px-3">Пароль</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamMembers.map((m) => {
                    const isSelf = m.id === currentMemberId;
                    const isEditing = editingMemberId === m.id;
                    const isSettingPassword = passwordTargetId === m.id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 min-w-[200px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={memberDraft.name}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <input
                                type="text"
                                value={memberDraft.title}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {m.name}
                                {isSelf ? ' (вы)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.title}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                          @{m.login}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={memberDraft.role}
                              onChange={(e) =>
                                setMemberDraft((d) => ({
                                  ...d,
                                  role: e.target.value as RoleId,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="manager">Менеджер</option>
                              <option value="storekeeper">Кладовщик</option>
                              <option value="admin">Руководитель</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {ROLE_DEFINITIONS[m.role].title}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSettingPassword ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="password"
                                value={passwordDraft}
                                onChange={(e) => setPasswordDraft(e.target.value)}
                                placeholder="Мин. 8 симв."
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                disabled={teamBusy || Array.from(passwordDraft).length < 8}
                                onClick={() => handleSavePassword(m.id)}
                                className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                title="Сохранить пароль"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(null);
                                  setPasswordDraft('');
                                }}
                                className="p-1 rounded border border-slate-200"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className={m.hasPassword ? 'text-emerald-700' : 'text-amber-700'}
                            >
                              {m.hasPassword ? 'Пароль задан' : 'Не задан'}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onUpdateTeamMember(m.id, { isActive: !m.isActive }).catch((err) =>
                                setTeamError(
                                  err instanceof Error ? err.message : 'Ошибка обновления',
                                ),
                              )
                            }
                            className={`text-xs font-medium underline decoration-dotted disabled:no-underline ${
                              m.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.isActive ? 'Активен' : 'Отключён'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={teamBusy}
                                onClick={() => handleSaveMemberEdit(m.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1.5 rounded border border-slate-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveTeamMember(m.id)
                                    .then(() => setConfirmDeleteMemberId(null))
                                    .catch((err) =>
                                      setTeamError(
                                        err instanceof Error ? err.message : 'Ошибка удаления',
                                      ),
                                    )
                                }
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isSelf && m.isActive && m.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={impersonatingId === m.id}
                                  onClick={async () => {
                                    setTeamError(null);
                                    setImpersonatingId(m.id);
                                    try {
                                      await onImpersonate(m.id);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Не удалось войти в профиль сотрудника',
                                      );
                                    } finally {
                                      setImpersonatingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C81] text-white text-[11px] font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>Войти в профиль</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(m.id);
                                  setPasswordDraft('');
                                }}
                                title="Задать или сбросить пароль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setMemberDraft({
                                    name: m.name,
                                    role: m.role,
                                    title: m.title,
                                  });
                                }}
                                title="Редактировать профиль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(m.id)}
                                  title="Удалить сотрудника"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Team Member */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Добавить нового сотрудника
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Пароль обязателен при создании: сотрудник сможет войти только со своим паролем.
            </p>
            <form
              onSubmit={handleAddMemberSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Имя</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Менеджер 3"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={newLogin}
                  onChange={(e) => setNewLogin(e.target.value)}
                  placeholder="manager3"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер</option>
                  <option value="storekeeper">Кладовщик</option>
                  <option value="admin">Руководитель</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Отдел продаж"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль (мин. 8)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={teamBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: FX SETTINGS, CSV IMPORT/EXPORT & RBAC MATRIX */}
      {subTab === 'fx_csv' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live FX Rate API Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Курс конвертации USD → RUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Автоматическое получение курса через API ЦБ РФ, ручная фиксация и наценка.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFx()}
                  disabled={refreshingFx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
                  <span>Обновить с ЦБ РФ</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Рабочий курс</div>
                  <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                    {fx.usdToRub.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Базовый (API)</div>
                  <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                    {fx.cbrRate.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Источник / Дата</div>
                  <div
                    className="text-xs font-medium text-slate-800 mt-1.5 truncate"
                    title={fx.source}
                  >
                    {fx.source}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(fx.updatedAt)}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFx} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ручной курс (необязательно)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={manualOverrideInput}
                      onChange={(e) => setManualOverrideInput(e.target.value)}
                      placeholder="Авто по API ЦБ РФ"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Наценка к курсу (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="-50"
                      max="200"
                      value={markupInput}
                      onChange={(e) => setMarkupInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={savingFx}
                    className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                  </button>
                  {fxMessage && <span className="text-xs font-medium text-emerald-700">{fxMessage}</span>}
                  {fxError && <span className="text-xs font-medium text-red-700">{fxError}</span>}
                </div>
              </form>
            </section>

            {/* CSV Import / Export Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Импорт и выгрузка CSV прайс-листа
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Для каждой позиции обязательны отдельные колонки остатков всех активных складов. Общий остаток без разбивки не принимается.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadCsvTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Скачать шаблон
                  </button>
                  <button
                    type="button"
                    onClick={() => void onExportCsv()}
                    disabled={exportingCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Режим загрузки CSV
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('update_prices')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'update_prices'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Обновить цены и добавить новые
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Сохраняет текущие остатки и резервы на складах
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace_all')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'replace_all'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Перезагрузить каталог целиком
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Заменит каталог и точные остатки по всем складам из файла
                      </div>
                    </button>
                  </div>
                </div>

                {!pendingCsv ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-500" />
                    <span className="text-xs font-medium text-slate-800">
                      {previewingCsv
                        ? 'Анализ структуры CSV...'
                        : 'Выберите .csv файл для предпросмотра'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={previewingCsv || importingCsv}
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Предпросмотр: {pendingCsv.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          Остатки будут загружены отдельно по каждому складу.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCsv(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Выбрать другой файл
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white border border-slate-200 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Строк в файле</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalRows}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Совпало с БД</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.matchedExisting}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Новых SKU</div>
                        <div className="font-mono font-semibold text-[#0F4C81] tabular-nums">
                          {pendingCsv.preview.newProducts}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Единиц остатка</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalStockUnits.toLocaleString('ru-RU')} шт.
                        </div>
                      </div>
                    </div>

                    {pendingCsv.preview.sampleSkus.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Примеры SKU:{' '}
                        <span className="font-mono text-slate-700">
                          {pendingCsv.preview.sampleSkus.join(', ')}
                        </span>
                      </div>
                    )}



                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {importingCsv ? 'Загрузка...' : 'Подтвердить и загрузить'}
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => setPendingCsv(null)}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
                )}
                {importError && <div className="text-xs text-red-700 font-medium">{importError}</div>}
              </div>
            </section>
          </div>

          {/* FX Rate History Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  История изменений курса USD → RUB
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Синхронизации с ЦБ РФ и ручные корректировки рабочего курса с наценкой.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Записей: {fxHistory.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">ЦБ РФ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ручной курс</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Наценка</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Итоговый курс</th>
                    <th className="py-2.5 px-4">Источник · Сотрудник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fxHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                        {fxHistoryLoading ? 'Загрузка истории курса...' : 'Записей об изменениях курса пока нет.'}
                      </td>
                    </tr>
                  ) : (
                    fxHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(h.fetchedAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {h.cbrRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.manualOverride !== null ? `${h.manualOverride.toFixed(2)} ₽` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.markupPercent !== 0
                            ? `${h.markupPercent > 0 ? `+${h.markupPercent}` : h.markupPercent}%`
                            : '0%'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {h.effectiveRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <span>{h.source}</span>
                          {h.actorName && (
                            <>
                              <span className="text-slate-400 mx-1">·</span>
                              <span className="text-slate-500">{h.actorName}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Permissions Matrix Reference */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица прав доступа (3 роли)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Разграничение полномочий проверяется на сервере при каждом API-запросе.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Возможность системы</th>
                    <th className="py-2.5 px-3 text-center">Менеджер</th>
                    <th className="py-2.5 px-3 text-center">Кладовщик</th>
                    <th className="py-2.5 px-3 text-center">Руководитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-800">{row.label}</td>
                      {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                        const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                        return (
                          <td key={rId} className="py-2 px-3 text-center">
                            {allowed ? (
                              <Check className="w-4 h-4 text-emerald-700 inline-block" />
                            ) : (
                              <X className="w-4 h-4 text-slate-300 inline-block" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
,
      'Партнер 
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const preview = await api.previewCsv({ csvText: text });
      setPendingCsv({ fileName: file.name, csvText: text, preview });
    } catch (err) {
      setPendingCsv(null);
      setImportError(err instanceof Error ? err.message : 'Ошибка разбора CSV файла');
    } finally {
      setPreviewingCsv(false);
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsv) return;
    setImportingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const result = await onImportCsv(pendingCsv.csvText, importMode);
      setImportStatus(
        `Файл «${pendingCsv.fileName}» загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
      setPendingCsv(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Valuation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка остатков (Стоп)</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalStopUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalStopUsd, fx.usdToRub)} · {analytics.totalUnits.toLocaleString('ru-RU')} шт.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Опт / Маржа</div>
          <div className="mt-1 text-lg font-semibold text-[#0F4C81] font-mono tabular-nums">
            {formatUsd(analytics.totalWholesaleUsd)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            +{formatUsd(analytics.potentialWholesaleMarginUsd)} к цене Стоп
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Рознице</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalRetailUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalRetailUsd, fx.usdToRub)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Контроль мин. остатка</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold font-mono tabular-nums ${
                analytics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.lowStockItems.length}
            </span>
            <span className="text-xs text-slate-500">поз. требуют пополнения</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Порог настраивается в карточке товара
          </div>
        </div>
      </div>

      {/* Sub-navigation Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'company',
              label: 'Профиль компании',
              icon: Building2,
            },
            {
              id: 'warehouses',
              label: `Склады сети (${warehouses.length})`,
              icon: Building2,
            },
            {
              id: 'products',
              label: `Позиции, цены и мин. остатки (${products.length})`,
              icon: Package,
            },
            {
              id: 'team',
              label: `Команда, пароли и вход в профили (${teamMembers.length})`,
              icon: Users,
            },
            {
              id: 'fx_csv',
              label: 'Курс, CSV и права',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'company' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Профиль компании</h2>
              <p className="text-xs text-slate-500 mt-1">
                Реквизиты организации, от имени которой ведётся складской учёт.
              </p>
            </div>
            <form onSubmit={handleSaveCompanyProfile} className="p-6 space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-name">
                  Полное наименование компании
                </label>
                <input
                  id="company-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Например, ООО «НСКом»"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-inn">
                  ИНН
                </label>
                <input
                  id="company-inn"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}|[0-9]{12}"
                  maxLength={12}
                  value={companyInn}
                  onChange={(e) => setCompanyInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="10 или 12 цифр"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Укажите ИНН без пробелов и разделителей.</p>
              </div>
              {companyError && <div className="text-xs text-red-700 font-medium">{companyError}</div>}
              {companyMessage && <div className="text-xs text-emerald-700 font-medium">{companyMessage}</div>}
              <button
                type="submit"
                disabled={companyBusy}
                className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50"
              >
                {companyBusy ? 'Сохранение...' : 'Сохранить профиль компании'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 1: WAREHOUSES CRUD & VALUATION */}
      {subTab === 'warehouses' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Склады и распределение капитала
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Редактирование адресов и кодов, архивация и восстановление пустых складов.
              </p>
            </div>

            {whError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {whError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Код</th>
                    <th className="py-2.5 px-4">Город / Адрес</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Остаток</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Резерв / Транзит</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Стоп)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Опт)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {warehouses.map((wh) => {
                    const stats = analytics.perWh[wh.id] ?? {
                      stock: 0,
                      reserve: 0,
                      transit: 0,
                      stopUsd: 0,
                      wholesaleUsd: 0,
                    };
                    const isEditing = editingWhId === wh.id;
                    const isEmpty =
                      stats.stock === 0 && stats.reserve === 0 && stats.transit === 0;

                    return (
                      <tr key={wh.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editWhDraft.code}
                              onChange={(e) =>
                                setEditWhDraft((d) => ({ ...d, code: e.target.value }))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            wh.code
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[230px]">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={editWhDraft.city}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, city: e.target.value }))
                                  }
                                  placeholder="Город"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  value={editWhDraft.shortName}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, shortName: e.target.value }))
                                  }
                                  placeholder="Краткое название"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={editWhDraft.address}
                                onChange={(e) =>
                                  setEditWhDraft((d) => ({ ...d, address: e.target.value }))
                                }
                                placeholder="Адрес"
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {wh.city}{' '}
                                <span className="font-normal text-slate-400">
                                  ({wh.shortName})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">{wh.address}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.stock.toLocaleString('ru-RU')} шт.
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          <span className={stats.reserve > 0 ? 'text-red-600' : ''}>
                            {stats.reserve}
                          </span>
                          {' / '}
                          <span>{stats.transit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.stopUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.wholesaleUsd)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              wh.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {wh.isActive ? 'Активен' : 'В архиве'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={whBusy}
                                onClick={() => handleSaveWhEdit(wh.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                title="Сохранить"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWhId(null)}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Отмена"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmArchiveWhId === wh.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setWhError(null);
                                  onArchiveWarehouse(wh.id)
                                    .then(() => setConfirmArchiveWhId(null))
                                    .catch((err) => {
                                      setConfirmArchiveWhId(null);
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка архивации',
                                      );
                                    });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium"
                              >
                                В архив
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveWhId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWhId(wh.id);
                                  setEditWhDraft({
                                    code: wh.code,
                                    city: wh.city,
                                    shortName: wh.shortName,
                                    address: wh.address,
                                  });
                                }}
                                title="Редактировать склад"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {wh.isActive ? (
                                <button
                                  type="button"
                                  disabled={!isEmpty || activeWarehousesCount <= 1}
                                  onClick={() => setConfirmArchiveWhId(wh.id)}
                                  title={
                                    !isEmpty
                                      ? 'Архивировать можно только пустой склад без остатков, резервов и транзита'
                                      : activeWarehousesCount <= 1
                                        ? 'Последний активный склад нельзя отправить в архив'
                                        : 'Отправить склад в архив'
                                  }
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWhError(null);
                                    onRestoreWarehouse(wh.id).catch((err) =>
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка восстановления',
                                      ),
                                    );
                                  }}
                                  title="Восстановить склад из архива"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Восстановить</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Warehouse Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Добавить новый склад</h3>
            <p className="text-xs text-slate-500 mb-4">
              Новый склад сразу появится в таблице каталога, перемещениях и постановке в резерв.
            </p>
            <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Код (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="EKB"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Город</label>
                <input
                  type="text"
                  required
                  value={whCity}
                  onChange={(e) => setWhCity(e.target.value)}
                  placeholder="Екатеринбург"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Краткое имя
                </label>
                <input
                  type="text"
                  value={whShortName}
                  onChange={(e) => setWhShortName(e.target.value)}
                  placeholder="Екб"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Адрес</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Урал-Логистик, ул. Базовая"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={whBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS, BULK PRICING & LOW-STOCK ALERTS */}
      {subTab === 'products' && (
        <div className="space-y-6">
          {/* Bulk Price Adjustment */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#0F4C81]" />
                  <span>Массовое изменение цен в USD (%)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Мгновенная индексация прайс-листа по выбранному разделу и категориям цен.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            </div>

            <form
              onSubmit={handleBulkPricesSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100"
            >
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Раздел каталога
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы ({products.length} поз.)</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Какие цены изменить
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ALL_TIERS.map((tier) => {
                    const checked = bulkTiers.has(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setBulkTiers((prev) => {
                            const next = new Set(prev);
                            if (next.has(tier)) next.delete(tier);
                            else next.add(tier);
                            return next;
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Изменение (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="-80"
                    max="300"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    placeholder="+5 или -5"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    bulkBusy ||
                    bulkTiers.size === 0 ||
                    bulkAffectedCount === 0 ||
                    parsedBulkPercent === null ||
                    parsedBulkPercent === 0
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {bulkBusy ? 'Применение...' : 'Применить'}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Предпросмотр: будет пересчитано позиций —{' '}
                <span className="font-mono font-semibold text-slate-800">{bulkAffectedCount}</span>
                {parsedBulkPercent !== null && parsedBulkPercent !== 0 && (
                  <>
                    {' '}
                    (коэффициент{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {parsedBulkPercent > 0 ? `+${parsedBulkPercent}%` : `${parsedBulkPercent}%`}
                    </span>
                    )
                  </>
                )}
              </span>
              {bulkTiers.size === 0 && (
                <span className="text-amber-700">Выберите хотя бы одну ценовую категорию</span>
              )}
            </div>

            {bulkMessage && <div className="text-xs font-medium text-emerald-700">{bulkMessage}</div>}
            {bulkError && <div className="text-xs font-medium text-red-700">{bulkError}</div>}
          </section>

          {/* Low-Stock Deficit Alerts */}
          {analytics.lowStockItems.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-lg overflow-hidden">
              <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Позиции ниже минимального остатка ({analytics.lowStockItems.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-4">Артикул</th>
                      <th className="py-2 px-4">Номенклатура</th>
                      <th className="py-2 px-3 text-right">Доступно</th>
                      <th className="py-2 px-3 text-right">Мин. порог</th>
                      <th className="py-2 px-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.lowStockItems.map(({ product: p, available }) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-mono font-semibold text-slate-900">
                          {p.sku}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{p.name}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {available} шт.
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {p.minStock} шт.
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>Пополнить</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Product Directory Editor */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Редактор номенклатуры и минимальных остатков
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрое редактирование карточек, приход/списание и удаление неиспользуемых SKU.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeficitOnly((d) => !d);
                    setProdPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deficitOnly
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Только дефицит ({analytics.lowStockItems.length})
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => {
                      setProdSearch(e.target.value);
                      setProdPage(1);
                    }}
                    placeholder="Поиск артикула..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-56"
                  />
                </div>
                <select
                  value={prodCategoryFilter}
                  onChange={(e) => {
                    setProdCategoryFilter(e.target.value);
                    setProdPage(1);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(prodError || prodLoadError) && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{prodError ?? prodLoadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setProdError(null);
                    setProdLoadError(null);
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Артикул</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Номенклатура / Раздел</th>
                    <th className="py-2.5 px-3 text-right">Стоп $</th>
                    <th className="py-2.5 px-3 text-right">Опт $</th>
                    <th className="py-2.5 px-3 text-right">Розн. $</th>
                    <th className="py-2.5 px-3 text-right">Остаток</th>
                    <th className="py-2.5 px-3 text-right">Мин. порог</th>
                    <th className="py-2.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${prodLoading ? 'opacity-60' : ''}`}>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                        {prodLoading
                          ? 'Загрузка позиций каталога...'
                          : 'По заданным фильтрам позиции не найдены.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((p) => {
                      let sumStock = 0;
                      for (const b of Object.values(p.warehouses)) sumStock += b.stock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-slate-900 line-clamp-1">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.category}
                              {p.subcategory ? ` · ${p.subcategory}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.stop)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(p.pricesUsd.wholesale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.retail)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sumStock} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingMinStockId === p.id ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={minStockDraft}
                                  onChange={(e) => setMinStockDraft(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 text-xs font-mono text-right border border-slate-300 rounded bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={minStockBusy}
                                  onClick={() => void handleSaveMinStock(p.id)}
                                  title="Сохранить порог"
                                  className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMinStockId(null)}
                                  title="Отмена"
                                  className="p-1 rounded border border-slate-200 text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdError(null);
                                  setEditingMinStockId(p.id);
                                  setMinStockDraft(String(p.minStock ?? 0));
                                }}
                                title="Нажмите, чтобы быстро изменить мин. остаток"
                                className={`underline decoration-dotted hover:text-slate-900 ${
                                  p.minStock > 0 ? 'text-slate-700 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {p.minStock > 0 ? `${p.minStock} шт.` : 'Задать'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    onDeleteProduct(p.id)
                                      .then(() => setConfirmDeleteProdId(null))
                                      .catch((err) => {
                                        setConfirmDeleteProdId(null);
                                        setProdError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Не удалось удалить позицию',
                                        );
                                      });
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditProduct(p)}
                                  title="Редактировать"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenAdjustStock(p)}
                                  title="Приход / списание"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    setConfirmDeleteProdId(p.id);
                                  }}
                                  title="Удалить позицию"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                {prodTotal > 0 ? (
                  <>
                    Показано <strong className="font-mono text-slate-900">{prodStartIdx}–{prodEndIdx}</strong> из{' '}
                    <strong className="font-mono text-slate-900">{prodTotal}</strong>
                  </>
                ) : (
                  'Позиций нет'
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage <= 1}
                  onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
                  Стр. {prodCurrentPage} из {prodTotalPages}
                </span>
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => Math.min(prodTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Вперёд</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TEAM, PASSWORDS & DIRECTOR IMPERSONATION */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Сотрудники, пароли и доступ к профилям
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Руководитель может войти в профиль любого сотрудника без пароля, сбросить пароль
                или отключить учётную запись. Обратный вход в Руководителя всегда требует пароль
                Руководителя.
              </p>
            </div>

            {teamError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {teamError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Сотрудник / Должность</th>
                    <th className="py-2.5 px-3">Логин</th>
                    <th className="py-2.5 px-3">Роль</th>
                    <th className="py-2.5 px-3">Пароль</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamMembers.map((m) => {
                    const isSelf = m.id === currentMemberId;
                    const isEditing = editingMemberId === m.id;
                    const isSettingPassword = passwordTargetId === m.id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 min-w-[200px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={memberDraft.name}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <input
                                type="text"
                                value={memberDraft.title}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {m.name}
                                {isSelf ? ' (вы)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.title}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                          @{m.login}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={memberDraft.role}
                              onChange={(e) =>
                                setMemberDraft((d) => ({
                                  ...d,
                                  role: e.target.value as RoleId,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="manager">Менеджер</option>
                              <option value="storekeeper">Кладовщик</option>
                              <option value="admin">Руководитель</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {ROLE_DEFINITIONS[m.role].title}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSettingPassword ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="password"
                                value={passwordDraft}
                                onChange={(e) => setPasswordDraft(e.target.value)}
                                placeholder="Мин. 8 симв."
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                disabled={teamBusy || Array.from(passwordDraft).length < 8}
                                onClick={() => handleSavePassword(m.id)}
                                className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                title="Сохранить пароль"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(null);
                                  setPasswordDraft('');
                                }}
                                className="p-1 rounded border border-slate-200"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className={m.hasPassword ? 'text-emerald-700' : 'text-amber-700'}
                            >
                              {m.hasPassword ? 'Пароль задан' : 'Не задан'}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onUpdateTeamMember(m.id, { isActive: !m.isActive }).catch((err) =>
                                setTeamError(
                                  err instanceof Error ? err.message : 'Ошибка обновления',
                                ),
                              )
                            }
                            className={`text-xs font-medium underline decoration-dotted disabled:no-underline ${
                              m.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.isActive ? 'Активен' : 'Отключён'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={teamBusy}
                                onClick={() => handleSaveMemberEdit(m.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1.5 rounded border border-slate-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveTeamMember(m.id)
                                    .then(() => setConfirmDeleteMemberId(null))
                                    .catch((err) =>
                                      setTeamError(
                                        err instanceof Error ? err.message : 'Ошибка удаления',
                                      ),
                                    )
                                }
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isSelf && m.isActive && m.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={impersonatingId === m.id}
                                  onClick={async () => {
                                    setTeamError(null);
                                    setImpersonatingId(m.id);
                                    try {
                                      await onImpersonate(m.id);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Не удалось войти в профиль сотрудника',
                                      );
                                    } finally {
                                      setImpersonatingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C81] text-white text-[11px] font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>Войти в профиль</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(m.id);
                                  setPasswordDraft('');
                                }}
                                title="Задать или сбросить пароль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setMemberDraft({
                                    name: m.name,
                                    role: m.role,
                                    title: m.title,
                                  });
                                }}
                                title="Редактировать профиль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(m.id)}
                                  title="Удалить сотрудника"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Team Member */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Добавить нового сотрудника
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Пароль обязателен при создании: сотрудник сможет войти только со своим паролем.
            </p>
            <form
              onSubmit={handleAddMemberSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Имя</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Менеджер 3"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={newLogin}
                  onChange={(e) => setNewLogin(e.target.value)}
                  placeholder="manager3"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер</option>
                  <option value="storekeeper">Кладовщик</option>
                  <option value="admin">Руководитель</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Отдел продаж"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль (мин. 8)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={teamBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: FX SETTINGS, CSV IMPORT/EXPORT & RBAC MATRIX */}
      {subTab === 'fx_csv' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live FX Rate API Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Курс конвертации USD → RUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Автоматическое получение курса через API ЦБ РФ, ручная фиксация и наценка.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFx()}
                  disabled={refreshingFx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
                  <span>Обновить с ЦБ РФ</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Рабочий курс</div>
                  <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                    {fx.usdToRub.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Базовый (API)</div>
                  <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                    {fx.cbrRate.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Источник / Дата</div>
                  <div
                    className="text-xs font-medium text-slate-800 mt-1.5 truncate"
                    title={fx.source}
                  >
                    {fx.source}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(fx.updatedAt)}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFx} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ручной курс (необязательно)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={manualOverrideInput}
                      onChange={(e) => setManualOverrideInput(e.target.value)}
                      placeholder="Авто по API ЦБ РФ"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Наценка к курсу (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="-50"
                      max="200"
                      value={markupInput}
                      onChange={(e) => setMarkupInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={savingFx}
                    className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                  </button>
                  {fxMessage && <span className="text-xs font-medium text-emerald-700">{fxMessage}</span>}
                  {fxError && <span className="text-xs font-medium text-red-700">{fxError}</span>}
                </div>
              </form>
            </section>

            {/* CSV Import / Export Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Импорт и выгрузка CSV прайс-листа
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Поддерживается формат таблицы (Артикул, Номенклатура, Стоп $, Партнер $, Опт $,
                    Розница $, Сайт, Склад, Транзит, Резерв).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onExportCsv()}
                  disabled={exportingCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
                </button>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Режим загрузки CSV
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('update_prices')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'update_prices'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Обновить цены и добавить новые
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Сохраняет текущие остатки и резервы на складах
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace_all')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'replace_all'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Перезагрузить каталог целиком
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Заменит каталог с учётом складов в CSV или выбранного правила
                      </div>
                    </button>
                  </div>
                </div>

                {!pendingCsv ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-500" />
                    <span className="text-xs font-medium text-slate-800">
                      {previewingCsv
                        ? 'Анализ структуры CSV...'
                        : 'Выберите .csv файл для предпросмотра'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={previewingCsv || importingCsv}
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Предпросмотр: {pendingCsv.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {pendingCsv.preview.hasWarehouseColumns
                            ? `Обнаружены колонки складов (${pendingCsv.preview.detectedWarehouses.join(', ')}) — остатки будут загружены точно по каждому складу.`
                            : 'Сводный файл без разбивки по складам.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCsv(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Выбрать другой файл
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white border border-slate-200 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Строк в файле</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalRows}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Совпало с БД</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.matchedExisting}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Новых SKU</div>
                        <div className="font-mono font-semibold text-[#0F4C81] tabular-nums">
                          {pendingCsv.preview.newProducts}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Единиц остатка</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalStockUnits.toLocaleString('ru-RU')} шт.
                        </div>
                      </div>
                    </div>

                    {pendingCsv.preview.sampleSkus.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Примеры SKU:{' '}
                        <span className="font-mono text-slate-700">
                          {pendingCsv.preview.sampleSkus.join(', ')}
                        </span>
                      </div>
                    )}

                    {importMode === 'replace_all' && !pendingCsv.preview.hasWarehouseColumns && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-xs font-medium text-slate-800">
                          Куда зачислить суммарный остаток при перезагрузке?
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'single_warehouse'}
                              onChange={() => setCsvDistribution('single_warehouse')}
                            />
                            <span>На один выбранный склад (без деления)</span>
                          </label>
                          {csvDistribution === 'single_warehouse' && activeWarehouses.length > 0 && (
                            <div className="pl-5">
                              <select
                                value={csvTargetWarehouseId}
                                onChange={(e) => setCsvTargetWarehouseId(e.target.value)}
                                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                              >
                                {activeWarehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.shortName})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'equal'}
                              onChange={() => setCsvDistribution('equal')}
                            />
                            <span>Равномерно по всем активным складам</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'ratio_50_30_20'}
                              onChange={() => setCsvDistribution('ratio_50_30_20')}
                            />
                            <span>По пропорции 50 / 30 / 20 (первые 3 склада)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {importingCsv ? 'Загрузка...' : 'Подтвердить и загрузить'}
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => setPendingCsv(null)}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
                )}
                {importError && <div className="text-xs text-red-700 font-medium">{importError}</div>}
              </div>
            </section>
          </div>

          {/* FX Rate History Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  История изменений курса USD → RUB
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Синхронизации с ЦБ РФ и ручные корректировки рабочего курса с наценкой.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Записей: {fxHistory.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">ЦБ РФ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ручной курс</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Наценка</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Итоговый курс</th>
                    <th className="py-2.5 px-4">Источник · Сотрудник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fxHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                        {fxHistoryLoading ? 'Загрузка истории курса...' : 'Записей об изменениях курса пока нет.'}
                      </td>
                    </tr>
                  ) : (
                    fxHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(h.fetchedAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {h.cbrRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.manualOverride !== null ? `${h.manualOverride.toFixed(2)} ₽` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.markupPercent !== 0
                            ? `${h.markupPercent > 0 ? `+${h.markupPercent}` : h.markupPercent}%`
                            : '0%'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {h.effectiveRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <span>{h.source}</span>
                          {h.actorName && (
                            <>
                              <span className="text-slate-400 mx-1">·</span>
                              <span className="text-slate-500">{h.actorName}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Permissions Matrix Reference */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица прав доступа (3 роли)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Разграничение полномочий проверяется на сервере при каждом API-запросе.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Возможность системы</th>
                    <th className="py-2.5 px-3 text-center">Менеджер</th>
                    <th className="py-2.5 px-3 text-center">Кладовщик</th>
                    <th className="py-2.5 px-3 text-center">Руководитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-800">{row.label}</td>
                      {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                        const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                        return (
                          <td key={rId} className="py-2 px-3 text-center">
                            {allowed ? (
                              <Check className="w-4 h-4 text-emerald-700 inline-block" />
                            ) : (
                              <X className="w-4 h-4 text-slate-300 inline-block" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
,
      'Опт 
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const preview = await api.previewCsv({ csvText: text });
      setPendingCsv({ fileName: file.name, csvText: text, preview });
    } catch (err) {
      setPendingCsv(null);
      setImportError(err instanceof Error ? err.message : 'Ошибка разбора CSV файла');
    } finally {
      setPreviewingCsv(false);
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsv) return;
    setImportingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const result = await onImportCsv(pendingCsv.csvText, importMode);
      setImportStatus(
        `Файл «${pendingCsv.fileName}» загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
      setPendingCsv(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Valuation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка остатков (Стоп)</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalStopUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalStopUsd, fx.usdToRub)} · {analytics.totalUnits.toLocaleString('ru-RU')} шт.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Опт / Маржа</div>
          <div className="mt-1 text-lg font-semibold text-[#0F4C81] font-mono tabular-nums">
            {formatUsd(analytics.totalWholesaleUsd)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            +{formatUsd(analytics.potentialWholesaleMarginUsd)} к цене Стоп
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Рознице</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalRetailUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalRetailUsd, fx.usdToRub)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Контроль мин. остатка</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold font-mono tabular-nums ${
                analytics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.lowStockItems.length}
            </span>
            <span className="text-xs text-slate-500">поз. требуют пополнения</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Порог настраивается в карточке товара
          </div>
        </div>
      </div>

      {/* Sub-navigation Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'company',
              label: 'Профиль компании',
              icon: Building2,
            },
            {
              id: 'warehouses',
              label: `Склады сети (${warehouses.length})`,
              icon: Building2,
            },
            {
              id: 'products',
              label: `Позиции, цены и мин. остатки (${products.length})`,
              icon: Package,
            },
            {
              id: 'team',
              label: `Команда, пароли и вход в профили (${teamMembers.length})`,
              icon: Users,
            },
            {
              id: 'fx_csv',
              label: 'Курс, CSV и права',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'company' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Профиль компании</h2>
              <p className="text-xs text-slate-500 mt-1">
                Реквизиты организации, от имени которой ведётся складской учёт.
              </p>
            </div>
            <form onSubmit={handleSaveCompanyProfile} className="p-6 space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-name">
                  Полное наименование компании
                </label>
                <input
                  id="company-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Например, ООО «НСКом»"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-inn">
                  ИНН
                </label>
                <input
                  id="company-inn"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}|[0-9]{12}"
                  maxLength={12}
                  value={companyInn}
                  onChange={(e) => setCompanyInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="10 или 12 цифр"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Укажите ИНН без пробелов и разделителей.</p>
              </div>
              {companyError && <div className="text-xs text-red-700 font-medium">{companyError}</div>}
              {companyMessage && <div className="text-xs text-emerald-700 font-medium">{companyMessage}</div>}
              <button
                type="submit"
                disabled={companyBusy}
                className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50"
              >
                {companyBusy ? 'Сохранение...' : 'Сохранить профиль компании'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 1: WAREHOUSES CRUD & VALUATION */}
      {subTab === 'warehouses' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Склады и распределение капитала
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Редактирование адресов и кодов, архивация и восстановление пустых складов.
              </p>
            </div>

            {whError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {whError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Код</th>
                    <th className="py-2.5 px-4">Город / Адрес</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Остаток</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Резерв / Транзит</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Стоп)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Опт)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {warehouses.map((wh) => {
                    const stats = analytics.perWh[wh.id] ?? {
                      stock: 0,
                      reserve: 0,
                      transit: 0,
                      stopUsd: 0,
                      wholesaleUsd: 0,
                    };
                    const isEditing = editingWhId === wh.id;
                    const isEmpty =
                      stats.stock === 0 && stats.reserve === 0 && stats.transit === 0;

                    return (
                      <tr key={wh.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editWhDraft.code}
                              onChange={(e) =>
                                setEditWhDraft((d) => ({ ...d, code: e.target.value }))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            wh.code
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[230px]">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={editWhDraft.city}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, city: e.target.value }))
                                  }
                                  placeholder="Город"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  value={editWhDraft.shortName}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, shortName: e.target.value }))
                                  }
                                  placeholder="Краткое название"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={editWhDraft.address}
                                onChange={(e) =>
                                  setEditWhDraft((d) => ({ ...d, address: e.target.value }))
                                }
                                placeholder="Адрес"
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {wh.city}{' '}
                                <span className="font-normal text-slate-400">
                                  ({wh.shortName})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">{wh.address}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.stock.toLocaleString('ru-RU')} шт.
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          <span className={stats.reserve > 0 ? 'text-red-600' : ''}>
                            {stats.reserve}
                          </span>
                          {' / '}
                          <span>{stats.transit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.stopUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.wholesaleUsd)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              wh.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {wh.isActive ? 'Активен' : 'В архиве'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={whBusy}
                                onClick={() => handleSaveWhEdit(wh.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                title="Сохранить"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWhId(null)}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Отмена"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmArchiveWhId === wh.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setWhError(null);
                                  onArchiveWarehouse(wh.id)
                                    .then(() => setConfirmArchiveWhId(null))
                                    .catch((err) => {
                                      setConfirmArchiveWhId(null);
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка архивации',
                                      );
                                    });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium"
                              >
                                В архив
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveWhId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWhId(wh.id);
                                  setEditWhDraft({
                                    code: wh.code,
                                    city: wh.city,
                                    shortName: wh.shortName,
                                    address: wh.address,
                                  });
                                }}
                                title="Редактировать склад"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {wh.isActive ? (
                                <button
                                  type="button"
                                  disabled={!isEmpty || activeWarehousesCount <= 1}
                                  onClick={() => setConfirmArchiveWhId(wh.id)}
                                  title={
                                    !isEmpty
                                      ? 'Архивировать можно только пустой склад без остатков, резервов и транзита'
                                      : activeWarehousesCount <= 1
                                        ? 'Последний активный склад нельзя отправить в архив'
                                        : 'Отправить склад в архив'
                                  }
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWhError(null);
                                    onRestoreWarehouse(wh.id).catch((err) =>
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка восстановления',
                                      ),
                                    );
                                  }}
                                  title="Восстановить склад из архива"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Восстановить</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Warehouse Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Добавить новый склад</h3>
            <p className="text-xs text-slate-500 mb-4">
              Новый склад сразу появится в таблице каталога, перемещениях и постановке в резерв.
            </p>
            <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Код (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="EKB"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Город</label>
                <input
                  type="text"
                  required
                  value={whCity}
                  onChange={(e) => setWhCity(e.target.value)}
                  placeholder="Екатеринбург"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Краткое имя
                </label>
                <input
                  type="text"
                  value={whShortName}
                  onChange={(e) => setWhShortName(e.target.value)}
                  placeholder="Екб"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Адрес</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Урал-Логистик, ул. Базовая"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={whBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS, BULK PRICING & LOW-STOCK ALERTS */}
      {subTab === 'products' && (
        <div className="space-y-6">
          {/* Bulk Price Adjustment */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#0F4C81]" />
                  <span>Массовое изменение цен в USD (%)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Мгновенная индексация прайс-листа по выбранному разделу и категориям цен.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            </div>

            <form
              onSubmit={handleBulkPricesSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100"
            >
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Раздел каталога
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы ({products.length} поз.)</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Какие цены изменить
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ALL_TIERS.map((tier) => {
                    const checked = bulkTiers.has(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setBulkTiers((prev) => {
                            const next = new Set(prev);
                            if (next.has(tier)) next.delete(tier);
                            else next.add(tier);
                            return next;
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Изменение (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="-80"
                    max="300"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    placeholder="+5 или -5"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    bulkBusy ||
                    bulkTiers.size === 0 ||
                    bulkAffectedCount === 0 ||
                    parsedBulkPercent === null ||
                    parsedBulkPercent === 0
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {bulkBusy ? 'Применение...' : 'Применить'}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Предпросмотр: будет пересчитано позиций —{' '}
                <span className="font-mono font-semibold text-slate-800">{bulkAffectedCount}</span>
                {parsedBulkPercent !== null && parsedBulkPercent !== 0 && (
                  <>
                    {' '}
                    (коэффициент{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {parsedBulkPercent > 0 ? `+${parsedBulkPercent}%` : `${parsedBulkPercent}%`}
                    </span>
                    )
                  </>
                )}
              </span>
              {bulkTiers.size === 0 && (
                <span className="text-amber-700">Выберите хотя бы одну ценовую категорию</span>
              )}
            </div>

            {bulkMessage && <div className="text-xs font-medium text-emerald-700">{bulkMessage}</div>}
            {bulkError && <div className="text-xs font-medium text-red-700">{bulkError}</div>}
          </section>

          {/* Low-Stock Deficit Alerts */}
          {analytics.lowStockItems.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-lg overflow-hidden">
              <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Позиции ниже минимального остатка ({analytics.lowStockItems.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-4">Артикул</th>
                      <th className="py-2 px-4">Номенклатура</th>
                      <th className="py-2 px-3 text-right">Доступно</th>
                      <th className="py-2 px-3 text-right">Мин. порог</th>
                      <th className="py-2 px-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.lowStockItems.map(({ product: p, available }) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-mono font-semibold text-slate-900">
                          {p.sku}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{p.name}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {available} шт.
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {p.minStock} шт.
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>Пополнить</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Product Directory Editor */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Редактор номенклатуры и минимальных остатков
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрое редактирование карточек, приход/списание и удаление неиспользуемых SKU.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeficitOnly((d) => !d);
                    setProdPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deficitOnly
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Только дефицит ({analytics.lowStockItems.length})
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => {
                      setProdSearch(e.target.value);
                      setProdPage(1);
                    }}
                    placeholder="Поиск артикула..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-56"
                  />
                </div>
                <select
                  value={prodCategoryFilter}
                  onChange={(e) => {
                    setProdCategoryFilter(e.target.value);
                    setProdPage(1);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(prodError || prodLoadError) && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{prodError ?? prodLoadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setProdError(null);
                    setProdLoadError(null);
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Артикул</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Номенклатура / Раздел</th>
                    <th className="py-2.5 px-3 text-right">Стоп $</th>
                    <th className="py-2.5 px-3 text-right">Опт $</th>
                    <th className="py-2.5 px-3 text-right">Розн. $</th>
                    <th className="py-2.5 px-3 text-right">Остаток</th>
                    <th className="py-2.5 px-3 text-right">Мин. порог</th>
                    <th className="py-2.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${prodLoading ? 'opacity-60' : ''}`}>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                        {prodLoading
                          ? 'Загрузка позиций каталога...'
                          : 'По заданным фильтрам позиции не найдены.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((p) => {
                      let sumStock = 0;
                      for (const b of Object.values(p.warehouses)) sumStock += b.stock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-slate-900 line-clamp-1">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.category}
                              {p.subcategory ? ` · ${p.subcategory}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.stop)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(p.pricesUsd.wholesale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.retail)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sumStock} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingMinStockId === p.id ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={minStockDraft}
                                  onChange={(e) => setMinStockDraft(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 text-xs font-mono text-right border border-slate-300 rounded bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={minStockBusy}
                                  onClick={() => void handleSaveMinStock(p.id)}
                                  title="Сохранить порог"
                                  className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMinStockId(null)}
                                  title="Отмена"
                                  className="p-1 rounded border border-slate-200 text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdError(null);
                                  setEditingMinStockId(p.id);
                                  setMinStockDraft(String(p.minStock ?? 0));
                                }}
                                title="Нажмите, чтобы быстро изменить мин. остаток"
                                className={`underline decoration-dotted hover:text-slate-900 ${
                                  p.minStock > 0 ? 'text-slate-700 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {p.minStock > 0 ? `${p.minStock} шт.` : 'Задать'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    onDeleteProduct(p.id)
                                      .then(() => setConfirmDeleteProdId(null))
                                      .catch((err) => {
                                        setConfirmDeleteProdId(null);
                                        setProdError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Не удалось удалить позицию',
                                        );
                                      });
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditProduct(p)}
                                  title="Редактировать"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenAdjustStock(p)}
                                  title="Приход / списание"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    setConfirmDeleteProdId(p.id);
                                  }}
                                  title="Удалить позицию"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                {prodTotal > 0 ? (
                  <>
                    Показано <strong className="font-mono text-slate-900">{prodStartIdx}–{prodEndIdx}</strong> из{' '}
                    <strong className="font-mono text-slate-900">{prodTotal}</strong>
                  </>
                ) : (
                  'Позиций нет'
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage <= 1}
                  onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
                  Стр. {prodCurrentPage} из {prodTotalPages}
                </span>
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => Math.min(prodTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Вперёд</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TEAM, PASSWORDS & DIRECTOR IMPERSONATION */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Сотрудники, пароли и доступ к профилям
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Руководитель может войти в профиль любого сотрудника без пароля, сбросить пароль
                или отключить учётную запись. Обратный вход в Руководителя всегда требует пароль
                Руководителя.
              </p>
            </div>

            {teamError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {teamError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Сотрудник / Должность</th>
                    <th className="py-2.5 px-3">Логин</th>
                    <th className="py-2.5 px-3">Роль</th>
                    <th className="py-2.5 px-3">Пароль</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamMembers.map((m) => {
                    const isSelf = m.id === currentMemberId;
                    const isEditing = editingMemberId === m.id;
                    const isSettingPassword = passwordTargetId === m.id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 min-w-[200px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={memberDraft.name}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <input
                                type="text"
                                value={memberDraft.title}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {m.name}
                                {isSelf ? ' (вы)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.title}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                          @{m.login}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={memberDraft.role}
                              onChange={(e) =>
                                setMemberDraft((d) => ({
                                  ...d,
                                  role: e.target.value as RoleId,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="manager">Менеджер</option>
                              <option value="storekeeper">Кладовщик</option>
                              <option value="admin">Руководитель</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {ROLE_DEFINITIONS[m.role].title}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSettingPassword ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="password"
                                value={passwordDraft}
                                onChange={(e) => setPasswordDraft(e.target.value)}
                                placeholder="Мин. 8 симв."
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                disabled={teamBusy || Array.from(passwordDraft).length < 8}
                                onClick={() => handleSavePassword(m.id)}
                                className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                title="Сохранить пароль"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(null);
                                  setPasswordDraft('');
                                }}
                                className="p-1 rounded border border-slate-200"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className={m.hasPassword ? 'text-emerald-700' : 'text-amber-700'}
                            >
                              {m.hasPassword ? 'Пароль задан' : 'Не задан'}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onUpdateTeamMember(m.id, { isActive: !m.isActive }).catch((err) =>
                                setTeamError(
                                  err instanceof Error ? err.message : 'Ошибка обновления',
                                ),
                              )
                            }
                            className={`text-xs font-medium underline decoration-dotted disabled:no-underline ${
                              m.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.isActive ? 'Активен' : 'Отключён'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={teamBusy}
                                onClick={() => handleSaveMemberEdit(m.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1.5 rounded border border-slate-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveTeamMember(m.id)
                                    .then(() => setConfirmDeleteMemberId(null))
                                    .catch((err) =>
                                      setTeamError(
                                        err instanceof Error ? err.message : 'Ошибка удаления',
                                      ),
                                    )
                                }
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isSelf && m.isActive && m.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={impersonatingId === m.id}
                                  onClick={async () => {
                                    setTeamError(null);
                                    setImpersonatingId(m.id);
                                    try {
                                      await onImpersonate(m.id);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Не удалось войти в профиль сотрудника',
                                      );
                                    } finally {
                                      setImpersonatingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C81] text-white text-[11px] font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>Войти в профиль</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(m.id);
                                  setPasswordDraft('');
                                }}
                                title="Задать или сбросить пароль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setMemberDraft({
                                    name: m.name,
                                    role: m.role,
                                    title: m.title,
                                  });
                                }}
                                title="Редактировать профиль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(m.id)}
                                  title="Удалить сотрудника"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Team Member */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Добавить нового сотрудника
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Пароль обязателен при создании: сотрудник сможет войти только со своим паролем.
            </p>
            <form
              onSubmit={handleAddMemberSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Имя</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Менеджер 3"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={newLogin}
                  onChange={(e) => setNewLogin(e.target.value)}
                  placeholder="manager3"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер</option>
                  <option value="storekeeper">Кладовщик</option>
                  <option value="admin">Руководитель</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Отдел продаж"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль (мин. 8)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={teamBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: FX SETTINGS, CSV IMPORT/EXPORT & RBAC MATRIX */}
      {subTab === 'fx_csv' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live FX Rate API Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Курс конвертации USD → RUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Автоматическое получение курса через API ЦБ РФ, ручная фиксация и наценка.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFx()}
                  disabled={refreshingFx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
                  <span>Обновить с ЦБ РФ</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Рабочий курс</div>
                  <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                    {fx.usdToRub.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Базовый (API)</div>
                  <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                    {fx.cbrRate.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Источник / Дата</div>
                  <div
                    className="text-xs font-medium text-slate-800 mt-1.5 truncate"
                    title={fx.source}
                  >
                    {fx.source}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(fx.updatedAt)}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFx} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ручной курс (необязательно)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={manualOverrideInput}
                      onChange={(e) => setManualOverrideInput(e.target.value)}
                      placeholder="Авто по API ЦБ РФ"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Наценка к курсу (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="-50"
                      max="200"
                      value={markupInput}
                      onChange={(e) => setMarkupInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={savingFx}
                    className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                  </button>
                  {fxMessage && <span className="text-xs font-medium text-emerald-700">{fxMessage}</span>}
                  {fxError && <span className="text-xs font-medium text-red-700">{fxError}</span>}
                </div>
              </form>
            </section>

            {/* CSV Import / Export Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Импорт и выгрузка CSV прайс-листа
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Поддерживается формат таблицы (Артикул, Номенклатура, Стоп $, Партнер $, Опт $,
                    Розница $, Сайт, Склад, Транзит, Резерв).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onExportCsv()}
                  disabled={exportingCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
                </button>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Режим загрузки CSV
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('update_prices')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'update_prices'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Обновить цены и добавить новые
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Сохраняет текущие остатки и резервы на складах
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace_all')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'replace_all'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Перезагрузить каталог целиком
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Заменит каталог с учётом складов в CSV или выбранного правила
                      </div>
                    </button>
                  </div>
                </div>

                {!pendingCsv ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-500" />
                    <span className="text-xs font-medium text-slate-800">
                      {previewingCsv
                        ? 'Анализ структуры CSV...'
                        : 'Выберите .csv файл для предпросмотра'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={previewingCsv || importingCsv}
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Предпросмотр: {pendingCsv.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {pendingCsv.preview.hasWarehouseColumns
                            ? `Обнаружены колонки складов (${pendingCsv.preview.detectedWarehouses.join(', ')}) — остатки будут загружены точно по каждому складу.`
                            : 'Сводный файл без разбивки по складам.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCsv(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Выбрать другой файл
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white border border-slate-200 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Строк в файле</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalRows}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Совпало с БД</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.matchedExisting}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Новых SKU</div>
                        <div className="font-mono font-semibold text-[#0F4C81] tabular-nums">
                          {pendingCsv.preview.newProducts}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Единиц остатка</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalStockUnits.toLocaleString('ru-RU')} шт.
                        </div>
                      </div>
                    </div>

                    {pendingCsv.preview.sampleSkus.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Примеры SKU:{' '}
                        <span className="font-mono text-slate-700">
                          {pendingCsv.preview.sampleSkus.join(', ')}
                        </span>
                      </div>
                    )}

                    {importMode === 'replace_all' && !pendingCsv.preview.hasWarehouseColumns && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-xs font-medium text-slate-800">
                          Куда зачислить суммарный остаток при перезагрузке?
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'single_warehouse'}
                              onChange={() => setCsvDistribution('single_warehouse')}
                            />
                            <span>На один выбранный склад (без деления)</span>
                          </label>
                          {csvDistribution === 'single_warehouse' && activeWarehouses.length > 0 && (
                            <div className="pl-5">
                              <select
                                value={csvTargetWarehouseId}
                                onChange={(e) => setCsvTargetWarehouseId(e.target.value)}
                                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                              >
                                {activeWarehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.shortName})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'equal'}
                              onChange={() => setCsvDistribution('equal')}
                            />
                            <span>Равномерно по всем активным складам</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'ratio_50_30_20'}
                              onChange={() => setCsvDistribution('ratio_50_30_20')}
                            />
                            <span>По пропорции 50 / 30 / 20 (первые 3 склада)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {importingCsv ? 'Загрузка...' : 'Подтвердить и загрузить'}
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => setPendingCsv(null)}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
                )}
                {importError && <div className="text-xs text-red-700 font-medium">{importError}</div>}
              </div>
            </section>
          </div>

          {/* FX Rate History Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  История изменений курса USD → RUB
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Синхронизации с ЦБ РФ и ручные корректировки рабочего курса с наценкой.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Записей: {fxHistory.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">ЦБ РФ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ручной курс</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Наценка</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Итоговый курс</th>
                    <th className="py-2.5 px-4">Источник · Сотрудник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fxHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                        {fxHistoryLoading ? 'Загрузка истории курса...' : 'Записей об изменениях курса пока нет.'}
                      </td>
                    </tr>
                  ) : (
                    fxHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(h.fetchedAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {h.cbrRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.manualOverride !== null ? `${h.manualOverride.toFixed(2)} ₽` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.markupPercent !== 0
                            ? `${h.markupPercent > 0 ? `+${h.markupPercent}` : h.markupPercent}%`
                            : '0%'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {h.effectiveRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <span>{h.source}</span>
                          {h.actorName && (
                            <>
                              <span className="text-slate-400 mx-1">·</span>
                              <span className="text-slate-500">{h.actorName}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Permissions Matrix Reference */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица прав доступа (3 роли)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Разграничение полномочий проверяется на сервере при каждом API-запросе.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Возможность системы</th>
                    <th className="py-2.5 px-3 text-center">Менеджер</th>
                    <th className="py-2.5 px-3 text-center">Кладовщик</th>
                    <th className="py-2.5 px-3 text-center">Руководитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-800">{row.label}</td>
                      {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                        const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                        return (
                          <td key={rId} className="py-2 px-3 text-center">
                            {allowed ? (
                              <Check className="w-4 h-4 text-emerald-700 inline-block" />
                            ) : (
                              <X className="w-4 h-4 text-slate-300 inline-block" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
,
      'Розница 
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const preview = await api.previewCsv({ csvText: text });
      setPendingCsv({ fileName: file.name, csvText: text, preview });
    } catch (err) {
      setPendingCsv(null);
      setImportError(err instanceof Error ? err.message : 'Ошибка разбора CSV файла');
    } finally {
      setPreviewingCsv(false);
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsv) return;
    setImportingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const result = await onImportCsv(pendingCsv.csvText, importMode);
      setImportStatus(
        `Файл «${pendingCsv.fileName}» загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
      setPendingCsv(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Valuation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка остатков (Стоп)</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalStopUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalStopUsd, fx.usdToRub)} · {analytics.totalUnits.toLocaleString('ru-RU')} шт.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Опт / Маржа</div>
          <div className="mt-1 text-lg font-semibold text-[#0F4C81] font-mono tabular-nums">
            {formatUsd(analytics.totalWholesaleUsd)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            +{formatUsd(analytics.potentialWholesaleMarginUsd)} к цене Стоп
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Рознице</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalRetailUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalRetailUsd, fx.usdToRub)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Контроль мин. остатка</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold font-mono tabular-nums ${
                analytics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.lowStockItems.length}
            </span>
            <span className="text-xs text-slate-500">поз. требуют пополнения</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Порог настраивается в карточке товара
          </div>
        </div>
      </div>

      {/* Sub-navigation Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'company',
              label: 'Профиль компании',
              icon: Building2,
            },
            {
              id: 'warehouses',
              label: `Склады сети (${warehouses.length})`,
              icon: Building2,
            },
            {
              id: 'products',
              label: `Позиции, цены и мин. остатки (${products.length})`,
              icon: Package,
            },
            {
              id: 'team',
              label: `Команда, пароли и вход в профили (${teamMembers.length})`,
              icon: Users,
            },
            {
              id: 'fx_csv',
              label: 'Курс, CSV и права',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'company' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Профиль компании</h2>
              <p className="text-xs text-slate-500 mt-1">
                Реквизиты организации, от имени которой ведётся складской учёт.
              </p>
            </div>
            <form onSubmit={handleSaveCompanyProfile} className="p-6 space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-name">
                  Полное наименование компании
                </label>
                <input
                  id="company-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Например, ООО «НСКом»"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-inn">
                  ИНН
                </label>
                <input
                  id="company-inn"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}|[0-9]{12}"
                  maxLength={12}
                  value={companyInn}
                  onChange={(e) => setCompanyInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="10 или 12 цифр"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Укажите ИНН без пробелов и разделителей.</p>
              </div>
              {companyError && <div className="text-xs text-red-700 font-medium">{companyError}</div>}
              {companyMessage && <div className="text-xs text-emerald-700 font-medium">{companyMessage}</div>}
              <button
                type="submit"
                disabled={companyBusy}
                className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50"
              >
                {companyBusy ? 'Сохранение...' : 'Сохранить профиль компании'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 1: WAREHOUSES CRUD & VALUATION */}
      {subTab === 'warehouses' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Склады и распределение капитала
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Редактирование адресов и кодов, архивация и восстановление пустых складов.
              </p>
            </div>

            {whError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {whError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Код</th>
                    <th className="py-2.5 px-4">Город / Адрес</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Остаток</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Резерв / Транзит</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Стоп)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Опт)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {warehouses.map((wh) => {
                    const stats = analytics.perWh[wh.id] ?? {
                      stock: 0,
                      reserve: 0,
                      transit: 0,
                      stopUsd: 0,
                      wholesaleUsd: 0,
                    };
                    const isEditing = editingWhId === wh.id;
                    const isEmpty =
                      stats.stock === 0 && stats.reserve === 0 && stats.transit === 0;

                    return (
                      <tr key={wh.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editWhDraft.code}
                              onChange={(e) =>
                                setEditWhDraft((d) => ({ ...d, code: e.target.value }))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            wh.code
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[230px]">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={editWhDraft.city}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, city: e.target.value }))
                                  }
                                  placeholder="Город"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  value={editWhDraft.shortName}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, shortName: e.target.value }))
                                  }
                                  placeholder="Краткое название"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={editWhDraft.address}
                                onChange={(e) =>
                                  setEditWhDraft((d) => ({ ...d, address: e.target.value }))
                                }
                                placeholder="Адрес"
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {wh.city}{' '}
                                <span className="font-normal text-slate-400">
                                  ({wh.shortName})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">{wh.address}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.stock.toLocaleString('ru-RU')} шт.
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          <span className={stats.reserve > 0 ? 'text-red-600' : ''}>
                            {stats.reserve}
                          </span>
                          {' / '}
                          <span>{stats.transit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.stopUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.wholesaleUsd)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              wh.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {wh.isActive ? 'Активен' : 'В архиве'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={whBusy}
                                onClick={() => handleSaveWhEdit(wh.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                title="Сохранить"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWhId(null)}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Отмена"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmArchiveWhId === wh.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setWhError(null);
                                  onArchiveWarehouse(wh.id)
                                    .then(() => setConfirmArchiveWhId(null))
                                    .catch((err) => {
                                      setConfirmArchiveWhId(null);
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка архивации',
                                      );
                                    });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium"
                              >
                                В архив
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveWhId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWhId(wh.id);
                                  setEditWhDraft({
                                    code: wh.code,
                                    city: wh.city,
                                    shortName: wh.shortName,
                                    address: wh.address,
                                  });
                                }}
                                title="Редактировать склад"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {wh.isActive ? (
                                <button
                                  type="button"
                                  disabled={!isEmpty || activeWarehousesCount <= 1}
                                  onClick={() => setConfirmArchiveWhId(wh.id)}
                                  title={
                                    !isEmpty
                                      ? 'Архивировать можно только пустой склад без остатков, резервов и транзита'
                                      : activeWarehousesCount <= 1
                                        ? 'Последний активный склад нельзя отправить в архив'
                                        : 'Отправить склад в архив'
                                  }
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWhError(null);
                                    onRestoreWarehouse(wh.id).catch((err) =>
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка восстановления',
                                      ),
                                    );
                                  }}
                                  title="Восстановить склад из архива"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Восстановить</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Warehouse Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Добавить новый склад</h3>
            <p className="text-xs text-slate-500 mb-4">
              Новый склад сразу появится в таблице каталога, перемещениях и постановке в резерв.
            </p>
            <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Код (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="EKB"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Город</label>
                <input
                  type="text"
                  required
                  value={whCity}
                  onChange={(e) => setWhCity(e.target.value)}
                  placeholder="Екатеринбург"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Краткое имя
                </label>
                <input
                  type="text"
                  value={whShortName}
                  onChange={(e) => setWhShortName(e.target.value)}
                  placeholder="Екб"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Адрес</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Урал-Логистик, ул. Базовая"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={whBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS, BULK PRICING & LOW-STOCK ALERTS */}
      {subTab === 'products' && (
        <div className="space-y-6">
          {/* Bulk Price Adjustment */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#0F4C81]" />
                  <span>Массовое изменение цен в USD (%)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Мгновенная индексация прайс-листа по выбранному разделу и категориям цен.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            </div>

            <form
              onSubmit={handleBulkPricesSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100"
            >
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Раздел каталога
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы ({products.length} поз.)</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Какие цены изменить
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ALL_TIERS.map((tier) => {
                    const checked = bulkTiers.has(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setBulkTiers((prev) => {
                            const next = new Set(prev);
                            if (next.has(tier)) next.delete(tier);
                            else next.add(tier);
                            return next;
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Изменение (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="-80"
                    max="300"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    placeholder="+5 или -5"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    bulkBusy ||
                    bulkTiers.size === 0 ||
                    bulkAffectedCount === 0 ||
                    parsedBulkPercent === null ||
                    parsedBulkPercent === 0
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {bulkBusy ? 'Применение...' : 'Применить'}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Предпросмотр: будет пересчитано позиций —{' '}
                <span className="font-mono font-semibold text-slate-800">{bulkAffectedCount}</span>
                {parsedBulkPercent !== null && parsedBulkPercent !== 0 && (
                  <>
                    {' '}
                    (коэффициент{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {parsedBulkPercent > 0 ? `+${parsedBulkPercent}%` : `${parsedBulkPercent}%`}
                    </span>
                    )
                  </>
                )}
              </span>
              {bulkTiers.size === 0 && (
                <span className="text-amber-700">Выберите хотя бы одну ценовую категорию</span>
              )}
            </div>

            {bulkMessage && <div className="text-xs font-medium text-emerald-700">{bulkMessage}</div>}
            {bulkError && <div className="text-xs font-medium text-red-700">{bulkError}</div>}
          </section>

          {/* Low-Stock Deficit Alerts */}
          {analytics.lowStockItems.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-lg overflow-hidden">
              <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Позиции ниже минимального остатка ({analytics.lowStockItems.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-4">Артикул</th>
                      <th className="py-2 px-4">Номенклатура</th>
                      <th className="py-2 px-3 text-right">Доступно</th>
                      <th className="py-2 px-3 text-right">Мин. порог</th>
                      <th className="py-2 px-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.lowStockItems.map(({ product: p, available }) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-mono font-semibold text-slate-900">
                          {p.sku}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{p.name}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {available} шт.
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {p.minStock} шт.
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>Пополнить</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Product Directory Editor */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Редактор номенклатуры и минимальных остатков
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрое редактирование карточек, приход/списание и удаление неиспользуемых SKU.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeficitOnly((d) => !d);
                    setProdPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deficitOnly
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Только дефицит ({analytics.lowStockItems.length})
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => {
                      setProdSearch(e.target.value);
                      setProdPage(1);
                    }}
                    placeholder="Поиск артикула..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-56"
                  />
                </div>
                <select
                  value={prodCategoryFilter}
                  onChange={(e) => {
                    setProdCategoryFilter(e.target.value);
                    setProdPage(1);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(prodError || prodLoadError) && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{prodError ?? prodLoadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setProdError(null);
                    setProdLoadError(null);
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Артикул</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Номенклатура / Раздел</th>
                    <th className="py-2.5 px-3 text-right">Стоп $</th>
                    <th className="py-2.5 px-3 text-right">Опт $</th>
                    <th className="py-2.5 px-3 text-right">Розн. $</th>
                    <th className="py-2.5 px-3 text-right">Остаток</th>
                    <th className="py-2.5 px-3 text-right">Мин. порог</th>
                    <th className="py-2.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${prodLoading ? 'opacity-60' : ''}`}>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                        {prodLoading
                          ? 'Загрузка позиций каталога...'
                          : 'По заданным фильтрам позиции не найдены.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((p) => {
                      let sumStock = 0;
                      for (const b of Object.values(p.warehouses)) sumStock += b.stock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-slate-900 line-clamp-1">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.category}
                              {p.subcategory ? ` · ${p.subcategory}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.stop)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(p.pricesUsd.wholesale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.retail)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sumStock} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingMinStockId === p.id ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={minStockDraft}
                                  onChange={(e) => setMinStockDraft(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 text-xs font-mono text-right border border-slate-300 rounded bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={minStockBusy}
                                  onClick={() => void handleSaveMinStock(p.id)}
                                  title="Сохранить порог"
                                  className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMinStockId(null)}
                                  title="Отмена"
                                  className="p-1 rounded border border-slate-200 text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdError(null);
                                  setEditingMinStockId(p.id);
                                  setMinStockDraft(String(p.minStock ?? 0));
                                }}
                                title="Нажмите, чтобы быстро изменить мин. остаток"
                                className={`underline decoration-dotted hover:text-slate-900 ${
                                  p.minStock > 0 ? 'text-slate-700 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {p.minStock > 0 ? `${p.minStock} шт.` : 'Задать'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    onDeleteProduct(p.id)
                                      .then(() => setConfirmDeleteProdId(null))
                                      .catch((err) => {
                                        setConfirmDeleteProdId(null);
                                        setProdError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Не удалось удалить позицию',
                                        );
                                      });
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditProduct(p)}
                                  title="Редактировать"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenAdjustStock(p)}
                                  title="Приход / списание"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    setConfirmDeleteProdId(p.id);
                                  }}
                                  title="Удалить позицию"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                {prodTotal > 0 ? (
                  <>
                    Показано <strong className="font-mono text-slate-900">{prodStartIdx}–{prodEndIdx}</strong> из{' '}
                    <strong className="font-mono text-slate-900">{prodTotal}</strong>
                  </>
                ) : (
                  'Позиций нет'
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage <= 1}
                  onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
                  Стр. {prodCurrentPage} из {prodTotalPages}
                </span>
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => Math.min(prodTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Вперёд</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TEAM, PASSWORDS & DIRECTOR IMPERSONATION */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Сотрудники, пароли и доступ к профилям
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Руководитель может войти в профиль любого сотрудника без пароля, сбросить пароль
                или отключить учётную запись. Обратный вход в Руководителя всегда требует пароль
                Руководителя.
              </p>
            </div>

            {teamError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {teamError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Сотрудник / Должность</th>
                    <th className="py-2.5 px-3">Логин</th>
                    <th className="py-2.5 px-3">Роль</th>
                    <th className="py-2.5 px-3">Пароль</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamMembers.map((m) => {
                    const isSelf = m.id === currentMemberId;
                    const isEditing = editingMemberId === m.id;
                    const isSettingPassword = passwordTargetId === m.id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 min-w-[200px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={memberDraft.name}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <input
                                type="text"
                                value={memberDraft.title}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {m.name}
                                {isSelf ? ' (вы)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.title}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                          @{m.login}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={memberDraft.role}
                              onChange={(e) =>
                                setMemberDraft((d) => ({
                                  ...d,
                                  role: e.target.value as RoleId,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="manager">Менеджер</option>
                              <option value="storekeeper">Кладовщик</option>
                              <option value="admin">Руководитель</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {ROLE_DEFINITIONS[m.role].title}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSettingPassword ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="password"
                                value={passwordDraft}
                                onChange={(e) => setPasswordDraft(e.target.value)}
                                placeholder="Мин. 8 симв."
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                disabled={teamBusy || Array.from(passwordDraft).length < 8}
                                onClick={() => handleSavePassword(m.id)}
                                className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                title="Сохранить пароль"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(null);
                                  setPasswordDraft('');
                                }}
                                className="p-1 rounded border border-slate-200"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className={m.hasPassword ? 'text-emerald-700' : 'text-amber-700'}
                            >
                              {m.hasPassword ? 'Пароль задан' : 'Не задан'}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onUpdateTeamMember(m.id, { isActive: !m.isActive }).catch((err) =>
                                setTeamError(
                                  err instanceof Error ? err.message : 'Ошибка обновления',
                                ),
                              )
                            }
                            className={`text-xs font-medium underline decoration-dotted disabled:no-underline ${
                              m.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.isActive ? 'Активен' : 'Отключён'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={teamBusy}
                                onClick={() => handleSaveMemberEdit(m.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1.5 rounded border border-slate-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveTeamMember(m.id)
                                    .then(() => setConfirmDeleteMemberId(null))
                                    .catch((err) =>
                                      setTeamError(
                                        err instanceof Error ? err.message : 'Ошибка удаления',
                                      ),
                                    )
                                }
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isSelf && m.isActive && m.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={impersonatingId === m.id}
                                  onClick={async () => {
                                    setTeamError(null);
                                    setImpersonatingId(m.id);
                                    try {
                                      await onImpersonate(m.id);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Не удалось войти в профиль сотрудника',
                                      );
                                    } finally {
                                      setImpersonatingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C81] text-white text-[11px] font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>Войти в профиль</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(m.id);
                                  setPasswordDraft('');
                                }}
                                title="Задать или сбросить пароль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setMemberDraft({
                                    name: m.name,
                                    role: m.role,
                                    title: m.title,
                                  });
                                }}
                                title="Редактировать профиль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(m.id)}
                                  title="Удалить сотрудника"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Team Member */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Добавить нового сотрудника
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Пароль обязателен при создании: сотрудник сможет войти только со своим паролем.
            </p>
            <form
              onSubmit={handleAddMemberSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Имя</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Менеджер 3"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={newLogin}
                  onChange={(e) => setNewLogin(e.target.value)}
                  placeholder="manager3"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер</option>
                  <option value="storekeeper">Кладовщик</option>
                  <option value="admin">Руководитель</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Отдел продаж"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль (мин. 8)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={teamBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: FX SETTINGS, CSV IMPORT/EXPORT & RBAC MATRIX */}
      {subTab === 'fx_csv' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live FX Rate API Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Курс конвертации USD → RUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Автоматическое получение курса через API ЦБ РФ, ручная фиксация и наценка.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFx()}
                  disabled={refreshingFx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
                  <span>Обновить с ЦБ РФ</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Рабочий курс</div>
                  <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                    {fx.usdToRub.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Базовый (API)</div>
                  <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                    {fx.cbrRate.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Источник / Дата</div>
                  <div
                    className="text-xs font-medium text-slate-800 mt-1.5 truncate"
                    title={fx.source}
                  >
                    {fx.source}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(fx.updatedAt)}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFx} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ручной курс (необязательно)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={manualOverrideInput}
                      onChange={(e) => setManualOverrideInput(e.target.value)}
                      placeholder="Авто по API ЦБ РФ"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Наценка к курсу (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="-50"
                      max="200"
                      value={markupInput}
                      onChange={(e) => setMarkupInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={savingFx}
                    className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                  </button>
                  {fxMessage && <span className="text-xs font-medium text-emerald-700">{fxMessage}</span>}
                  {fxError && <span className="text-xs font-medium text-red-700">{fxError}</span>}
                </div>
              </form>
            </section>

            {/* CSV Import / Export Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Импорт и выгрузка CSV прайс-листа
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Поддерживается формат таблицы (Артикул, Номенклатура, Стоп $, Партнер $, Опт $,
                    Розница $, Сайт, Склад, Транзит, Резерв).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onExportCsv()}
                  disabled={exportingCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
                </button>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Режим загрузки CSV
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('update_prices')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'update_prices'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Обновить цены и добавить новые
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Сохраняет текущие остатки и резервы на складах
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace_all')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'replace_all'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Перезагрузить каталог целиком
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Заменит каталог с учётом складов в CSV или выбранного правила
                      </div>
                    </button>
                  </div>
                </div>

                {!pendingCsv ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-500" />
                    <span className="text-xs font-medium text-slate-800">
                      {previewingCsv
                        ? 'Анализ структуры CSV...'
                        : 'Выберите .csv файл для предпросмотра'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={previewingCsv || importingCsv}
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Предпросмотр: {pendingCsv.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {pendingCsv.preview.hasWarehouseColumns
                            ? `Обнаружены колонки складов (${pendingCsv.preview.detectedWarehouses.join(', ')}) — остатки будут загружены точно по каждому складу.`
                            : 'Сводный файл без разбивки по складам.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCsv(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Выбрать другой файл
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white border border-slate-200 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Строк в файле</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalRows}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Совпало с БД</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.matchedExisting}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Новых SKU</div>
                        <div className="font-mono font-semibold text-[#0F4C81] tabular-nums">
                          {pendingCsv.preview.newProducts}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Единиц остатка</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalStockUnits.toLocaleString('ru-RU')} шт.
                        </div>
                      </div>
                    </div>

                    {pendingCsv.preview.sampleSkus.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Примеры SKU:{' '}
                        <span className="font-mono text-slate-700">
                          {pendingCsv.preview.sampleSkus.join(', ')}
                        </span>
                      </div>
                    )}

                    {importMode === 'replace_all' && !pendingCsv.preview.hasWarehouseColumns && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-xs font-medium text-slate-800">
                          Куда зачислить суммарный остаток при перезагрузке?
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'single_warehouse'}
                              onChange={() => setCsvDistribution('single_warehouse')}
                            />
                            <span>На один выбранный склад (без деления)</span>
                          </label>
                          {csvDistribution === 'single_warehouse' && activeWarehouses.length > 0 && (
                            <div className="pl-5">
                              <select
                                value={csvTargetWarehouseId}
                                onChange={(e) => setCsvTargetWarehouseId(e.target.value)}
                                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                              >
                                {activeWarehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.shortName})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'equal'}
                              onChange={() => setCsvDistribution('equal')}
                            />
                            <span>Равномерно по всем активным складам</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'ratio_50_30_20'}
                              onChange={() => setCsvDistribution('ratio_50_30_20')}
                            />
                            <span>По пропорции 50 / 30 / 20 (первые 3 склада)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {importingCsv ? 'Загрузка...' : 'Подтвердить и загрузить'}
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => setPendingCsv(null)}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
                )}
                {importError && <div className="text-xs text-red-700 font-medium">{importError}</div>}
              </div>
            </section>
          </div>

          {/* FX Rate History Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  История изменений курса USD → RUB
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Синхронизации с ЦБ РФ и ручные корректировки рабочего курса с наценкой.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Записей: {fxHistory.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">ЦБ РФ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ручной курс</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Наценка</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Итоговый курс</th>
                    <th className="py-2.5 px-4">Источник · Сотрудник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fxHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                        {fxHistoryLoading ? 'Загрузка истории курса...' : 'Записей об изменениях курса пока нет.'}
                      </td>
                    </tr>
                  ) : (
                    fxHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(h.fetchedAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {h.cbrRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.manualOverride !== null ? `${h.manualOverride.toFixed(2)} ₽` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.markupPercent !== 0
                            ? `${h.markupPercent > 0 ? `+${h.markupPercent}` : h.markupPercent}%`
                            : '0%'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {h.effectiveRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <span>{h.source}</span>
                          {h.actorName && (
                            <>
                              <span className="text-slate-400 mx-1">·</span>
                              <span className="text-slate-500">{h.actorName}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Permissions Matrix Reference */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица прав доступа (3 роли)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Разграничение полномочий проверяется на сервере при каждом API-запросе.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Возможность системы</th>
                    <th className="py-2.5 px-3 text-center">Менеджер</th>
                    <th className="py-2.5 px-3 text-center">Кладовщик</th>
                    <th className="py-2.5 px-3 text-center">Руководитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-800">{row.label}</td>
                      {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                        const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                        return (
                          <td key={rId} className="py-2 px-3 text-center">
                            {allowed ? (
                              <Check className="w-4 h-4 text-emerald-700 inline-block" />
                            ) : (
                              <X className="w-4 h-4 text-slate-300 inline-block" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
,
      'Сайт 
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const preview = await api.previewCsv({ csvText: text });
      setPendingCsv({ fileName: file.name, csvText: text, preview });
    } catch (err) {
      setPendingCsv(null);
      setImportError(err instanceof Error ? err.message : 'Ошибка разбора CSV файла');
    } finally {
      setPreviewingCsv(false);
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsv) return;
    setImportingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const result = await onImportCsv(pendingCsv.csvText, importMode);
      setImportStatus(
        `Файл «${pendingCsv.fileName}» загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
      setPendingCsv(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Valuation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка остатков (Стоп)</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalStopUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalStopUsd, fx.usdToRub)} · {analytics.totalUnits.toLocaleString('ru-RU')} шт.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Опт / Маржа</div>
          <div className="mt-1 text-lg font-semibold text-[#0F4C81] font-mono tabular-nums">
            {formatUsd(analytics.totalWholesaleUsd)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            +{formatUsd(analytics.potentialWholesaleMarginUsd)} к цене Стоп
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Рознице</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalRetailUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalRetailUsd, fx.usdToRub)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Контроль мин. остатка</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold font-mono tabular-nums ${
                analytics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.lowStockItems.length}
            </span>
            <span className="text-xs text-slate-500">поз. требуют пополнения</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Порог настраивается в карточке товара
          </div>
        </div>
      </div>

      {/* Sub-navigation Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'company',
              label: 'Профиль компании',
              icon: Building2,
            },
            {
              id: 'warehouses',
              label: `Склады сети (${warehouses.length})`,
              icon: Building2,
            },
            {
              id: 'products',
              label: `Позиции, цены и мин. остатки (${products.length})`,
              icon: Package,
            },
            {
              id: 'team',
              label: `Команда, пароли и вход в профили (${teamMembers.length})`,
              icon: Users,
            },
            {
              id: 'fx_csv',
              label: 'Курс, CSV и права',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'company' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Профиль компании</h2>
              <p className="text-xs text-slate-500 mt-1">
                Реквизиты организации, от имени которой ведётся складской учёт.
              </p>
            </div>
            <form onSubmit={handleSaveCompanyProfile} className="p-6 space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-name">
                  Полное наименование компании
                </label>
                <input
                  id="company-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Например, ООО «НСКом»"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-inn">
                  ИНН
                </label>
                <input
                  id="company-inn"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}|[0-9]{12}"
                  maxLength={12}
                  value={companyInn}
                  onChange={(e) => setCompanyInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="10 или 12 цифр"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Укажите ИНН без пробелов и разделителей.</p>
              </div>
              {companyError && <div className="text-xs text-red-700 font-medium">{companyError}</div>}
              {companyMessage && <div className="text-xs text-emerald-700 font-medium">{companyMessage}</div>}
              <button
                type="submit"
                disabled={companyBusy}
                className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50"
              >
                {companyBusy ? 'Сохранение...' : 'Сохранить профиль компании'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 1: WAREHOUSES CRUD & VALUATION */}
      {subTab === 'warehouses' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Склады и распределение капитала
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Редактирование адресов и кодов, архивация и восстановление пустых складов.
              </p>
            </div>

            {whError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {whError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Код</th>
                    <th className="py-2.5 px-4">Город / Адрес</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Остаток</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Резерв / Транзит</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Стоп)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Опт)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {warehouses.map((wh) => {
                    const stats = analytics.perWh[wh.id] ?? {
                      stock: 0,
                      reserve: 0,
                      transit: 0,
                      stopUsd: 0,
                      wholesaleUsd: 0,
                    };
                    const isEditing = editingWhId === wh.id;
                    const isEmpty =
                      stats.stock === 0 && stats.reserve === 0 && stats.transit === 0;

                    return (
                      <tr key={wh.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editWhDraft.code}
                              onChange={(e) =>
                                setEditWhDraft((d) => ({ ...d, code: e.target.value }))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            wh.code
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[230px]">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={editWhDraft.city}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, city: e.target.value }))
                                  }
                                  placeholder="Город"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  value={editWhDraft.shortName}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, shortName: e.target.value }))
                                  }
                                  placeholder="Краткое название"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={editWhDraft.address}
                                onChange={(e) =>
                                  setEditWhDraft((d) => ({ ...d, address: e.target.value }))
                                }
                                placeholder="Адрес"
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {wh.city}{' '}
                                <span className="font-normal text-slate-400">
                                  ({wh.shortName})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">{wh.address}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.stock.toLocaleString('ru-RU')} шт.
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          <span className={stats.reserve > 0 ? 'text-red-600' : ''}>
                            {stats.reserve}
                          </span>
                          {' / '}
                          <span>{stats.transit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.stopUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.wholesaleUsd)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              wh.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {wh.isActive ? 'Активен' : 'В архиве'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={whBusy}
                                onClick={() => handleSaveWhEdit(wh.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                title="Сохранить"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWhId(null)}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Отмена"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmArchiveWhId === wh.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setWhError(null);
                                  onArchiveWarehouse(wh.id)
                                    .then(() => setConfirmArchiveWhId(null))
                                    .catch((err) => {
                                      setConfirmArchiveWhId(null);
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка архивации',
                                      );
                                    });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium"
                              >
                                В архив
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveWhId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWhId(wh.id);
                                  setEditWhDraft({
                                    code: wh.code,
                                    city: wh.city,
                                    shortName: wh.shortName,
                                    address: wh.address,
                                  });
                                }}
                                title="Редактировать склад"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {wh.isActive ? (
                                <button
                                  type="button"
                                  disabled={!isEmpty || activeWarehousesCount <= 1}
                                  onClick={() => setConfirmArchiveWhId(wh.id)}
                                  title={
                                    !isEmpty
                                      ? 'Архивировать можно только пустой склад без остатков, резервов и транзита'
                                      : activeWarehousesCount <= 1
                                        ? 'Последний активный склад нельзя отправить в архив'
                                        : 'Отправить склад в архив'
                                  }
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWhError(null);
                                    onRestoreWarehouse(wh.id).catch((err) =>
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка восстановления',
                                      ),
                                    );
                                  }}
                                  title="Восстановить склад из архива"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Восстановить</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Warehouse Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Добавить новый склад</h3>
            <p className="text-xs text-slate-500 mb-4">
              Новый склад сразу появится в таблице каталога, перемещениях и постановке в резерв.
            </p>
            <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Код (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="EKB"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Город</label>
                <input
                  type="text"
                  required
                  value={whCity}
                  onChange={(e) => setWhCity(e.target.value)}
                  placeholder="Екатеринбург"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Краткое имя
                </label>
                <input
                  type="text"
                  value={whShortName}
                  onChange={(e) => setWhShortName(e.target.value)}
                  placeholder="Екб"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Адрес</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Урал-Логистик, ул. Базовая"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={whBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS, BULK PRICING & LOW-STOCK ALERTS */}
      {subTab === 'products' && (
        <div className="space-y-6">
          {/* Bulk Price Adjustment */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#0F4C81]" />
                  <span>Массовое изменение цен в USD (%)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Мгновенная индексация прайс-листа по выбранному разделу и категориям цен.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            </div>

            <form
              onSubmit={handleBulkPricesSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100"
            >
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Раздел каталога
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы ({products.length} поз.)</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Какие цены изменить
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ALL_TIERS.map((tier) => {
                    const checked = bulkTiers.has(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setBulkTiers((prev) => {
                            const next = new Set(prev);
                            if (next.has(tier)) next.delete(tier);
                            else next.add(tier);
                            return next;
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Изменение (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="-80"
                    max="300"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    placeholder="+5 или -5"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    bulkBusy ||
                    bulkTiers.size === 0 ||
                    bulkAffectedCount === 0 ||
                    parsedBulkPercent === null ||
                    parsedBulkPercent === 0
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {bulkBusy ? 'Применение...' : 'Применить'}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Предпросмотр: будет пересчитано позиций —{' '}
                <span className="font-mono font-semibold text-slate-800">{bulkAffectedCount}</span>
                {parsedBulkPercent !== null && parsedBulkPercent !== 0 && (
                  <>
                    {' '}
                    (коэффициент{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {parsedBulkPercent > 0 ? `+${parsedBulkPercent}%` : `${parsedBulkPercent}%`}
                    </span>
                    )
                  </>
                )}
              </span>
              {bulkTiers.size === 0 && (
                <span className="text-amber-700">Выберите хотя бы одну ценовую категорию</span>
              )}
            </div>

            {bulkMessage && <div className="text-xs font-medium text-emerald-700">{bulkMessage}</div>}
            {bulkError && <div className="text-xs font-medium text-red-700">{bulkError}</div>}
          </section>

          {/* Low-Stock Deficit Alerts */}
          {analytics.lowStockItems.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-lg overflow-hidden">
              <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Позиции ниже минимального остатка ({analytics.lowStockItems.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-4">Артикул</th>
                      <th className="py-2 px-4">Номенклатура</th>
                      <th className="py-2 px-3 text-right">Доступно</th>
                      <th className="py-2 px-3 text-right">Мин. порог</th>
                      <th className="py-2 px-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.lowStockItems.map(({ product: p, available }) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-mono font-semibold text-slate-900">
                          {p.sku}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{p.name}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {available} шт.
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {p.minStock} шт.
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>Пополнить</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Product Directory Editor */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Редактор номенклатуры и минимальных остатков
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрое редактирование карточек, приход/списание и удаление неиспользуемых SKU.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeficitOnly((d) => !d);
                    setProdPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deficitOnly
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Только дефицит ({analytics.lowStockItems.length})
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => {
                      setProdSearch(e.target.value);
                      setProdPage(1);
                    }}
                    placeholder="Поиск артикула..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-56"
                  />
                </div>
                <select
                  value={prodCategoryFilter}
                  onChange={(e) => {
                    setProdCategoryFilter(e.target.value);
                    setProdPage(1);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(prodError || prodLoadError) && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{prodError ?? prodLoadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setProdError(null);
                    setProdLoadError(null);
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Артикул</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Номенклатура / Раздел</th>
                    <th className="py-2.5 px-3 text-right">Стоп $</th>
                    <th className="py-2.5 px-3 text-right">Опт $</th>
                    <th className="py-2.5 px-3 text-right">Розн. $</th>
                    <th className="py-2.5 px-3 text-right">Остаток</th>
                    <th className="py-2.5 px-3 text-right">Мин. порог</th>
                    <th className="py-2.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${prodLoading ? 'opacity-60' : ''}`}>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                        {prodLoading
                          ? 'Загрузка позиций каталога...'
                          : 'По заданным фильтрам позиции не найдены.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((p) => {
                      let sumStock = 0;
                      for (const b of Object.values(p.warehouses)) sumStock += b.stock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-slate-900 line-clamp-1">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.category}
                              {p.subcategory ? ` · ${p.subcategory}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.stop)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(p.pricesUsd.wholesale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.retail)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sumStock} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingMinStockId === p.id ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={minStockDraft}
                                  onChange={(e) => setMinStockDraft(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 text-xs font-mono text-right border border-slate-300 rounded bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={minStockBusy}
                                  onClick={() => void handleSaveMinStock(p.id)}
                                  title="Сохранить порог"
                                  className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMinStockId(null)}
                                  title="Отмена"
                                  className="p-1 rounded border border-slate-200 text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdError(null);
                                  setEditingMinStockId(p.id);
                                  setMinStockDraft(String(p.minStock ?? 0));
                                }}
                                title="Нажмите, чтобы быстро изменить мин. остаток"
                                className={`underline decoration-dotted hover:text-slate-900 ${
                                  p.minStock > 0 ? 'text-slate-700 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {p.minStock > 0 ? `${p.minStock} шт.` : 'Задать'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    onDeleteProduct(p.id)
                                      .then(() => setConfirmDeleteProdId(null))
                                      .catch((err) => {
                                        setConfirmDeleteProdId(null);
                                        setProdError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Не удалось удалить позицию',
                                        );
                                      });
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditProduct(p)}
                                  title="Редактировать"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenAdjustStock(p)}
                                  title="Приход / списание"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    setConfirmDeleteProdId(p.id);
                                  }}
                                  title="Удалить позицию"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                {prodTotal > 0 ? (
                  <>
                    Показано <strong className="font-mono text-slate-900">{prodStartIdx}–{prodEndIdx}</strong> из{' '}
                    <strong className="font-mono text-slate-900">{prodTotal}</strong>
                  </>
                ) : (
                  'Позиций нет'
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage <= 1}
                  onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
                  Стр. {prodCurrentPage} из {prodTotalPages}
                </span>
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => Math.min(prodTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Вперёд</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TEAM, PASSWORDS & DIRECTOR IMPERSONATION */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Сотрудники, пароли и доступ к профилям
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Руководитель может войти в профиль любого сотрудника без пароля, сбросить пароль
                или отключить учётную запись. Обратный вход в Руководителя всегда требует пароль
                Руководителя.
              </p>
            </div>

            {teamError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {teamError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Сотрудник / Должность</th>
                    <th className="py-2.5 px-3">Логин</th>
                    <th className="py-2.5 px-3">Роль</th>
                    <th className="py-2.5 px-3">Пароль</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamMembers.map((m) => {
                    const isSelf = m.id === currentMemberId;
                    const isEditing = editingMemberId === m.id;
                    const isSettingPassword = passwordTargetId === m.id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 min-w-[200px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={memberDraft.name}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <input
                                type="text"
                                value={memberDraft.title}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {m.name}
                                {isSelf ? ' (вы)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.title}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                          @{m.login}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={memberDraft.role}
                              onChange={(e) =>
                                setMemberDraft((d) => ({
                                  ...d,
                                  role: e.target.value as RoleId,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="manager">Менеджер</option>
                              <option value="storekeeper">Кладовщик</option>
                              <option value="admin">Руководитель</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {ROLE_DEFINITIONS[m.role].title}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSettingPassword ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="password"
                                value={passwordDraft}
                                onChange={(e) => setPasswordDraft(e.target.value)}
                                placeholder="Мин. 8 симв."
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                disabled={teamBusy || Array.from(passwordDraft).length < 8}
                                onClick={() => handleSavePassword(m.id)}
                                className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                title="Сохранить пароль"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(null);
                                  setPasswordDraft('');
                                }}
                                className="p-1 rounded border border-slate-200"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className={m.hasPassword ? 'text-emerald-700' : 'text-amber-700'}
                            >
                              {m.hasPassword ? 'Пароль задан' : 'Не задан'}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onUpdateTeamMember(m.id, { isActive: !m.isActive }).catch((err) =>
                                setTeamError(
                                  err instanceof Error ? err.message : 'Ошибка обновления',
                                ),
                              )
                            }
                            className={`text-xs font-medium underline decoration-dotted disabled:no-underline ${
                              m.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.isActive ? 'Активен' : 'Отключён'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={teamBusy}
                                onClick={() => handleSaveMemberEdit(m.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1.5 rounded border border-slate-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveTeamMember(m.id)
                                    .then(() => setConfirmDeleteMemberId(null))
                                    .catch((err) =>
                                      setTeamError(
                                        err instanceof Error ? err.message : 'Ошибка удаления',
                                      ),
                                    )
                                }
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isSelf && m.isActive && m.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={impersonatingId === m.id}
                                  onClick={async () => {
                                    setTeamError(null);
                                    setImpersonatingId(m.id);
                                    try {
                                      await onImpersonate(m.id);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Не удалось войти в профиль сотрудника',
                                      );
                                    } finally {
                                      setImpersonatingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C81] text-white text-[11px] font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>Войти в профиль</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(m.id);
                                  setPasswordDraft('');
                                }}
                                title="Задать или сбросить пароль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setMemberDraft({
                                    name: m.name,
                                    role: m.role,
                                    title: m.title,
                                  });
                                }}
                                title="Редактировать профиль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(m.id)}
                                  title="Удалить сотрудника"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Team Member */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Добавить нового сотрудника
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Пароль обязателен при создании: сотрудник сможет войти только со своим паролем.
            </p>
            <form
              onSubmit={handleAddMemberSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Имя</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Менеджер 3"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={newLogin}
                  onChange={(e) => setNewLogin(e.target.value)}
                  placeholder="manager3"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер</option>
                  <option value="storekeeper">Кладовщик</option>
                  <option value="admin">Руководитель</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Отдел продаж"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль (мин. 8)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={teamBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: FX SETTINGS, CSV IMPORT/EXPORT & RBAC MATRIX */}
      {subTab === 'fx_csv' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live FX Rate API Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Курс конвертации USD → RUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Автоматическое получение курса через API ЦБ РФ, ручная фиксация и наценка.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFx()}
                  disabled={refreshingFx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
                  <span>Обновить с ЦБ РФ</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Рабочий курс</div>
                  <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                    {fx.usdToRub.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Базовый (API)</div>
                  <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                    {fx.cbrRate.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Источник / Дата</div>
                  <div
                    className="text-xs font-medium text-slate-800 mt-1.5 truncate"
                    title={fx.source}
                  >
                    {fx.source}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(fx.updatedAt)}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFx} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ручной курс (необязательно)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={manualOverrideInput}
                      onChange={(e) => setManualOverrideInput(e.target.value)}
                      placeholder="Авто по API ЦБ РФ"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Наценка к курсу (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="-50"
                      max="200"
                      value={markupInput}
                      onChange={(e) => setMarkupInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={savingFx}
                    className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                  </button>
                  {fxMessage && <span className="text-xs font-medium text-emerald-700">{fxMessage}</span>}
                  {fxError && <span className="text-xs font-medium text-red-700">{fxError}</span>}
                </div>
              </form>
            </section>

            {/* CSV Import / Export Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Импорт и выгрузка CSV прайс-листа
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Поддерживается формат таблицы (Артикул, Номенклатура, Стоп $, Партнер $, Опт $,
                    Розница $, Сайт, Склад, Транзит, Резерв).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onExportCsv()}
                  disabled={exportingCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
                </button>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Режим загрузки CSV
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('update_prices')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'update_prices'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Обновить цены и добавить новые
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Сохраняет текущие остатки и резервы на складах
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace_all')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'replace_all'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Перезагрузить каталог целиком
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Заменит каталог с учётом складов в CSV или выбранного правила
                      </div>
                    </button>
                  </div>
                </div>

                {!pendingCsv ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-500" />
                    <span className="text-xs font-medium text-slate-800">
                      {previewingCsv
                        ? 'Анализ структуры CSV...'
                        : 'Выберите .csv файл для предпросмотра'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={previewingCsv || importingCsv}
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Предпросмотр: {pendingCsv.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {pendingCsv.preview.hasWarehouseColumns
                            ? `Обнаружены колонки складов (${pendingCsv.preview.detectedWarehouses.join(', ')}) — остатки будут загружены точно по каждому складу.`
                            : 'Сводный файл без разбивки по складам.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCsv(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Выбрать другой файл
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white border border-slate-200 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Строк в файле</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalRows}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Совпало с БД</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.matchedExisting}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Новых SKU</div>
                        <div className="font-mono font-semibold text-[#0F4C81] tabular-nums">
                          {pendingCsv.preview.newProducts}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Единиц остатка</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalStockUnits.toLocaleString('ru-RU')} шт.
                        </div>
                      </div>
                    </div>

                    {pendingCsv.preview.sampleSkus.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Примеры SKU:{' '}
                        <span className="font-mono text-slate-700">
                          {pendingCsv.preview.sampleSkus.join(', ')}
                        </span>
                      </div>
                    )}

                    {importMode === 'replace_all' && !pendingCsv.preview.hasWarehouseColumns && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-xs font-medium text-slate-800">
                          Куда зачислить суммарный остаток при перезагрузке?
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'single_warehouse'}
                              onChange={() => setCsvDistribution('single_warehouse')}
                            />
                            <span>На один выбранный склад (без деления)</span>
                          </label>
                          {csvDistribution === 'single_warehouse' && activeWarehouses.length > 0 && (
                            <div className="pl-5">
                              <select
                                value={csvTargetWarehouseId}
                                onChange={(e) => setCsvTargetWarehouseId(e.target.value)}
                                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                              >
                                {activeWarehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.shortName})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'equal'}
                              onChange={() => setCsvDistribution('equal')}
                            />
                            <span>Равномерно по всем активным складам</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'ratio_50_30_20'}
                              onChange={() => setCsvDistribution('ratio_50_30_20')}
                            />
                            <span>По пропорции 50 / 30 / 20 (первые 3 склада)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {importingCsv ? 'Загрузка...' : 'Подтвердить и загрузить'}
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => setPendingCsv(null)}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
                )}
                {importError && <div className="text-xs text-red-700 font-medium">{importError}</div>}
              </div>
            </section>
          </div>

          {/* FX Rate History Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  История изменений курса USD → RUB
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Синхронизации с ЦБ РФ и ручные корректировки рабочего курса с наценкой.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Записей: {fxHistory.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">ЦБ РФ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ручной курс</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Наценка</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Итоговый курс</th>
                    <th className="py-2.5 px-4">Источник · Сотрудник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fxHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                        {fxHistoryLoading ? 'Загрузка истории курса...' : 'Записей об изменениях курса пока нет.'}
                      </td>
                    </tr>
                  ) : (
                    fxHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(h.fetchedAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {h.cbrRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.manualOverride !== null ? `${h.manualOverride.toFixed(2)} ₽` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.markupPercent !== 0
                            ? `${h.markupPercent > 0 ? `+${h.markupPercent}` : h.markupPercent}%`
                            : '0%'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {h.effectiveRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <span>{h.source}</span>
                          {h.actorName && (
                            <>
                              <span className="text-slate-400 mx-1">·</span>
                              <span className="text-slate-500">{h.actorName}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Permissions Matrix Reference */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица прав доступа (3 роли)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Разграничение полномочий проверяется на сервере при каждом API-запросе.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Возможность системы</th>
                    <th className="py-2.5 px-3 text-center">Менеджер</th>
                    <th className="py-2.5 px-3 text-center">Кладовщик</th>
                    <th className="py-2.5 px-3 text-center">Руководитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-800">{row.label}</td>
                      {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                        const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                        return (
                          <td key={rId} className="py-2 px-3 text-center">
                            {allowed ? (
                              <Check className="w-4 h-4 text-emerald-700 inline-block" />
                            ) : (
                              <X className="w-4 h-4 text-slate-300 inline-block" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
,
      ...activeWarehouses.map((warehouse) => `${warehouse.shortName} (Склад)`),
    ];
    const sample = [
      'NSK-EXAMPLE-001',
      'Пример товара — замените эту строку',
      'Трансиверы',
      '',
      '100',
      '95',
      '90',
      '120',
      '125',
      ...activeWarehouses.map(() => '0'),
    ];
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers, sample].map((row) => row.map(escape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'opticstock-import-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const preview = await api.previewCsv({ csvText: text });
      setPendingCsv({ fileName: file.name, csvText: text, preview });
    } catch (err) {
      setPendingCsv(null);
      setImportError(err instanceof Error ? err.message : 'Ошибка разбора CSV файла');
    } finally {
      setPreviewingCsv(false);
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!pendingCsv) return;
    setImportingCsv(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const result = await onImportCsv(pendingCsv.csvText, importMode);
      setImportStatus(
        `Файл «${pendingCsv.fileName}» загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
      setPendingCsv(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Valuation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка остатков (Стоп)</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalStopUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalStopUsd, fx.usdToRub)} · {analytics.totalUnits.toLocaleString('ru-RU')} шт.
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Опт / Маржа</div>
          <div className="mt-1 text-lg font-semibold text-[#0F4C81] font-mono tabular-nums">
            {formatUsd(analytics.totalWholesaleUsd)}
          </div>
          <div className="text-xs text-emerald-700 font-mono tabular-nums mt-0.5">
            +{formatUsd(analytics.potentialWholesaleMarginUsd)} к цене Стоп
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Оценка по Рознице</div>
          <div className="mt-1 text-lg font-semibold text-slate-900 font-mono tabular-nums">
            {formatUsd(analytics.totalRetailUsd)}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {formatRub(analytics.totalRetailUsd, fx.usdToRub)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Контроль мин. остатка</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold font-mono tabular-nums ${
                analytics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.lowStockItems.length}
            </span>
            <span className="text-xs text-slate-500">поз. требуют пополнения</span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Порог настраивается в карточке товара
          </div>
        </div>
      </div>

      {/* Sub-navigation Switch */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'company',
              label: 'Профиль компании',
              icon: Building2,
            },
            {
              id: 'warehouses',
              label: `Склады сети (${warehouses.length})`,
              icon: Building2,
            },
            {
              id: 'products',
              label: `Позиции, цены и мин. остатки (${products.length})`,
              icon: Package,
            },
            {
              id: 'team',
              label: `Команда, пароли и вход в профили (${teamMembers.length})`,
              icon: Users,
            },
            {
              id: 'fx_csv',
              label: 'Курс, CSV и права',
              icon: SlidersHorizontal,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'company' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Профиль компании</h2>
              <p className="text-xs text-slate-500 mt-1">
                Реквизиты организации, от имени которой ведётся складской учёт.
              </p>
            </div>
            <form onSubmit={handleSaveCompanyProfile} className="p-6 space-y-4 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-name">
                  Полное наименование компании
                </label>
                <input
                  id="company-name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Например, ООО «НСКом»"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5" htmlFor="company-inn">
                  ИНН
                </label>
                <input
                  id="company-inn"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}|[0-9]{12}"
                  maxLength={12}
                  value={companyInn}
                  onChange={(e) => setCompanyInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="10 или 12 цифр"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Укажите ИНН без пробелов и разделителей.</p>
              </div>
              {companyError && <div className="text-xs text-red-700 font-medium">{companyError}</div>}
              {companyMessage && <div className="text-xs text-emerald-700 font-medium">{companyMessage}</div>}
              <button
                type="submit"
                disabled={companyBusy}
                className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50"
              >
                {companyBusy ? 'Сохранение...' : 'Сохранить профиль компании'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 1: WAREHOUSES CRUD & VALUATION */}
      {subTab === 'warehouses' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Склады и распределение капитала
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Редактирование адресов и кодов, архивация и восстановление пустых складов.
              </p>
            </div>

            {whError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {whError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Код</th>
                    <th className="py-2.5 px-4">Город / Адрес</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Остаток</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Резерв / Транзит</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Стоп)</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Стоимость (Опт)</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {warehouses.map((wh) => {
                    const stats = analytics.perWh[wh.id] ?? {
                      stock: 0,
                      reserve: 0,
                      transit: 0,
                      stopUsd: 0,
                      wholesaleUsd: 0,
                    };
                    const isEditing = editingWhId === wh.id;
                    const isEmpty =
                      stats.stock === 0 && stats.reserve === 0 && stats.transit === 0;

                    return (
                      <tr key={wh.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editWhDraft.code}
                              onChange={(e) =>
                                setEditWhDraft((d) => ({ ...d, code: e.target.value }))
                              }
                              className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            wh.code
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[230px]">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={editWhDraft.city}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, city: e.target.value }))
                                  }
                                  placeholder="Город"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                                <input
                                  type="text"
                                  value={editWhDraft.shortName}
                                  onChange={(e) =>
                                    setEditWhDraft((d) => ({ ...d, shortName: e.target.value }))
                                  }
                                  placeholder="Краткое название"
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={editWhDraft.address}
                                onChange={(e) =>
                                  setEditWhDraft((d) => ({ ...d, address: e.target.value }))
                                }
                                placeholder="Адрес"
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {wh.city}{' '}
                                <span className="font-normal text-slate-400">
                                  ({wh.shortName})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500">{wh.address}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {stats.stock.toLocaleString('ru-RU')} шт.
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          <span className={stats.reserve > 0 ? 'text-red-600' : ''}>
                            {stats.reserve}
                          </span>
                          {' / '}
                          <span>{stats.transit}</span>
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.stopUsd)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(stats.wholesaleUsd)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              wh.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {wh.isActive ? 'Активен' : 'В архиве'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={whBusy}
                                onClick={() => handleSaveWhEdit(wh.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800"
                                title="Сохранить"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingWhId(null)}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                title="Отмена"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmArchiveWhId === wh.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setWhError(null);
                                  onArchiveWarehouse(wh.id)
                                    .then(() => setConfirmArchiveWhId(null))
                                    .catch((err) => {
                                      setConfirmArchiveWhId(null);
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка архивации',
                                      );
                                    });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-medium"
                              >
                                В архив
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveWhId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWhId(wh.id);
                                  setEditWhDraft({
                                    code: wh.code,
                                    city: wh.city,
                                    shortName: wh.shortName,
                                    address: wh.address,
                                  });
                                }}
                                title="Редактировать склад"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {wh.isActive ? (
                                <button
                                  type="button"
                                  disabled={!isEmpty || activeWarehousesCount <= 1}
                                  onClick={() => setConfirmArchiveWhId(wh.id)}
                                  title={
                                    !isEmpty
                                      ? 'Архивировать можно только пустой склад без остатков, резервов и транзита'
                                      : activeWarehousesCount <= 1
                                        ? 'Последний активный склад нельзя отправить в архив'
                                        : 'Отправить склад в архив'
                                  }
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-amber-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWhError(null);
                                    onRestoreWarehouse(wh.id).catch((err) =>
                                      setWhError(
                                        err instanceof Error ? err.message : 'Ошибка восстановления',
                                      ),
                                    );
                                  }}
                                  title="Восстановить склад из архива"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium hover:bg-emerald-100"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Восстановить</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Warehouse Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Добавить новый склад</h3>
            <p className="text-xs text-slate-500 mb-4">
              Новый склад сразу появится в таблице каталога, перемещениях и постановке в резерв.
            </p>
            <form onSubmit={handleAddWarehouse} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Код (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="EKB"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Город</label>
                <input
                  type="text"
                  required
                  value={whCity}
                  onChange={(e) => setWhCity(e.target.value)}
                  placeholder="Екатеринбург"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Краткое имя
                </label>
                <input
                  type="text"
                  value={whShortName}
                  onChange={(e) => setWhShortName(e.target.value)}
                  placeholder="Екб"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Адрес</label>
                <input
                  type="text"
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Урал-Логистик, ул. Базовая"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={whBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PRODUCTS, BULK PRICING & LOW-STOCK ALERTS */}
      {subTab === 'products' && (
        <div className="space-y-6">
          {/* Bulk Price Adjustment */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-[#0F4C81]" />
                  <span>Массовое изменение цен в USD (%)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Мгновенная индексация прайс-листа по выбранному разделу и категориям цен.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            </div>

            <form
              onSubmit={handleBulkPricesSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100"
            >
              <div className="lg:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Раздел каталога
                </label>
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы ({products.length} поз.)</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Какие цены изменить
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ALL_TIERS.map((tier) => {
                    const checked = bulkTiers.has(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => {
                          setBulkTiers((prev) => {
                            const next = new Set(prev);
                            if (next.has(tier)) next.delete(tier);
                            else next.add(tier);
                            return next;
                          });
                        }}
                        className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#0F4C81] bg-[#0F4C81]/10 text-[#0F4C81]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Изменение (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="-80"
                    max="300"
                    value={bulkPercent}
                    onChange={(e) => setBulkPercent(e.target.value)}
                    placeholder="+5 или -5"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    bulkBusy ||
                    bulkTiers.size === 0 ||
                    bulkAffectedCount === 0 ||
                    parsedBulkPercent === null ||
                    parsedBulkPercent === 0
                  }
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {bulkBusy ? 'Применение...' : 'Применить'}
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span>
                Предпросмотр: будет пересчитано позиций —{' '}
                <span className="font-mono font-semibold text-slate-800">{bulkAffectedCount}</span>
                {parsedBulkPercent !== null && parsedBulkPercent !== 0 && (
                  <>
                    {' '}
                    (коэффициент{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {parsedBulkPercent > 0 ? `+${parsedBulkPercent}%` : `${parsedBulkPercent}%`}
                    </span>
                    )
                  </>
                )}
              </span>
              {bulkTiers.size === 0 && (
                <span className="text-amber-700">Выберите хотя бы одну ценовую категорию</span>
              )}
            </div>

            {bulkMessage && <div className="text-xs font-medium text-emerald-700">{bulkMessage}</div>}
            {bulkError && <div className="text-xs font-medium text-red-700">{bulkError}</div>}
          </section>

          {/* Low-Stock Deficit Alerts */}
          {analytics.lowStockItems.length > 0 && (
            <section className="bg-white border border-amber-200 rounded-lg overflow-hidden">
              <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Позиции ниже минимального остатка ({analytics.lowStockItems.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-2 px-4">Артикул</th>
                      <th className="py-2 px-4">Номенклатура</th>
                      <th className="py-2 px-3 text-right">Доступно</th>
                      <th className="py-2 px-3 text-right">Мин. порог</th>
                      <th className="py-2 px-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.lowStockItems.map(({ product: p, available }) => (
                      <tr key={p.id}>
                        <td className="py-2 px-4 font-mono font-semibold text-slate-900">
                          {p.sku}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{p.name}</td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {available} шт.
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                          {p.minStock} шт.
                        </td>
                        <td className="py-2 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>Пополнить</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Product Directory Editor */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Редактор номенклатуры и минимальных остатков
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Быстрое редактирование карточек, приход/списание и удаление неиспользуемых SKU.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeficitOnly((d) => !d);
                    setProdPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    deficitOnly
                      ? 'border-amber-400 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Только дефицит ({analytics.lowStockItems.length})
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={prodSearch}
                    onChange={(e) => {
                      setProdSearch(e.target.value);
                      setProdPage(1);
                    }}
                    placeholder="Поиск артикула..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white w-56"
                  />
                </div>
                <select
                  value={prodCategoryFilter}
                  onChange={(e) => {
                    setProdCategoryFilter(e.target.value);
                    setProdPage(1);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="all">Все разделы</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(prodError || prodLoadError) && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{prodError ?? prodLoadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setProdError(null);
                    setProdLoadError(null);
                  }}
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Артикул</th>
                    <th className="py-2.5 px-4 min-w-[220px]">Номенклатура / Раздел</th>
                    <th className="py-2.5 px-3 text-right">Стоп $</th>
                    <th className="py-2.5 px-3 text-right">Опт $</th>
                    <th className="py-2.5 px-3 text-right">Розн. $</th>
                    <th className="py-2.5 px-3 text-right">Остаток</th>
                    <th className="py-2.5 px-3 text-right">Мин. порог</th>
                    <th className="py-2.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${prodLoading ? 'opacity-60' : ''}`}>
                  {paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                        {prodLoading
                          ? 'Загрузка позиций каталога...'
                          : 'По заданным фильтрам позиции не найдены.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedProducts.map((p) => {
                      let sumStock = 0;
                      for (const b of Object.values(p.warehouses)) sumStock += b.stock;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-slate-900 line-clamp-1">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.category}
                              {p.subcategory ? ` · ${p.subcategory}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.stop)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                            {formatUsd(p.pricesUsd.wholesale)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatUsd(p.pricesUsd.retail)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {sumStock} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {editingMinStockId === p.id ? (
                              <div className="inline-flex items-center justify-end gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={minStockDraft}
                                  onChange={(e) => setMinStockDraft(e.target.value)}
                                  className="w-16 px-1.5 py-0.5 text-xs font-mono text-right border border-slate-300 rounded bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={minStockBusy}
                                  onClick={() => void handleSaveMinStock(p.id)}
                                  title="Сохранить порог"
                                  className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMinStockId(null)}
                                  title="Отмена"
                                  className="p-1 rounded border border-slate-200 text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setProdError(null);
                                  setEditingMinStockId(p.id);
                                  setMinStockDraft(String(p.minStock ?? 0));
                                }}
                                title="Нажмите, чтобы быстро изменить мин. остаток"
                                className={`underline decoration-dotted hover:text-slate-900 ${
                                  p.minStock > 0 ? 'text-slate-700 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {p.minStock > 0 ? `${p.minStock} шт.` : 'Задать'}
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    onDeleteProduct(p.id)
                                      .then(() => setConfirmDeleteProdId(null))
                                      .catch((err) => {
                                        setConfirmDeleteProdId(null);
                                        setProdError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Не удалось удалить позицию',
                                        );
                                      });
                                  }}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(null)}
                                  className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditProduct(p)}
                                  title="Редактировать"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenAdjustStock(p)}
                                  title="Приход / списание"
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdError(null);
                                    setConfirmDeleteProdId(p.id);
                                  }}
                                  title="Удалить позицию"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                {prodTotal > 0 ? (
                  <>
                    Показано <strong className="font-mono text-slate-900">{prodStartIdx}–{prodEndIdx}</strong> из{' '}
                    <strong className="font-mono text-slate-900">{prodTotal}</strong>
                  </>
                ) : (
                  'Позиций нет'
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage <= 1}
                  onClick={() => setProdPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Назад</span>
                </button>
                <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
                  Стр. {prodCurrentPage} из {prodTotalPages}
                </span>
                <button
                  type="button"
                  disabled={prodLoading || prodCurrentPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => Math.min(prodTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Вперёд</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: TEAM, PASSWORDS & DIRECTOR IMPERSONATION */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Сотрудники, пароли и доступ к профилям
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Руководитель может войти в профиль любого сотрудника без пароля, сбросить пароль
                или отключить учётную запись. Обратный вход в Руководителя всегда требует пароль
                Руководителя.
              </p>
            </div>

            {teamError && (
              <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-700 font-medium">
                {teamError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4">Сотрудник / Должность</th>
                    <th className="py-2.5 px-3">Логин</th>
                    <th className="py-2.5 px-3">Роль</th>
                    <th className="py-2.5 px-3">Пароль</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Управление</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamMembers.map((m) => {
                    const isSelf = m.id === currentMemberId;
                    const isEditing = editingMemberId === m.id;
                    const isSettingPassword = passwordTargetId === m.id;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 min-w-[200px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={memberDraft.name}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <input
                                type="text"
                                value={memberDraft.title}
                                onChange={(e) =>
                                  setMemberDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-900">
                                {m.name}
                                {isSelf ? ' (вы)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.title}</div>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                          @{m.login}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={memberDraft.role}
                              onChange={(e) =>
                                setMemberDraft((d) => ({
                                  ...d,
                                  role: e.target.value as RoleId,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              <option value="manager">Менеджер</option>
                              <option value="storekeeper">Кладовщик</option>
                              <option value="admin">Руководитель</option>
                            </select>
                          ) : (
                            <span className="font-medium text-slate-800">
                              {ROLE_DEFINITIONS[m.role].title}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {isSettingPassword ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="password"
                                value={passwordDraft}
                                onChange={(e) => setPasswordDraft(e.target.value)}
                                placeholder="Мин. 8 симв."
                                className="w-28 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              />
                              <button
                                type="button"
                                disabled={teamBusy || Array.from(passwordDraft).length < 8}
                                onClick={() => handleSavePassword(m.id)}
                                className="p-1 rounded bg-emerald-700 text-white disabled:opacity-50"
                                title="Сохранить пароль"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(null);
                                  setPasswordDraft('');
                                }}
                                className="p-1 rounded border border-slate-200"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span
                              className={m.hasPassword ? 'text-emerald-700' : 'text-amber-700'}
                            >
                              {m.hasPassword ? 'Пароль задан' : 'Не задан'}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              onUpdateTeamMember(m.id, { isActive: !m.isActive }).catch((err) =>
                                setTeamError(
                                  err instanceof Error ? err.message : 'Ошибка обновления',
                                ),
                              )
                            }
                            className={`text-xs font-medium underline decoration-dotted disabled:no-underline ${
                              m.isActive ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.isActive ? 'Активен' : 'Отключён'}
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={teamBusy}
                                onClick={() => handleSaveMemberEdit(m.id)}
                                className="p-1.5 rounded bg-emerald-700 text-white"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="p-1.5 rounded border border-slate-200"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : confirmDeleteMemberId === m.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveTeamMember(m.id)
                                    .then(() => setConfirmDeleteMemberId(null))
                                    .catch((err) =>
                                      setTeamError(
                                        err instanceof Error ? err.message : 'Ошибка удаления',
                                      ),
                                    )
                                }
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemberId(null)}
                                className="px-2 py-1 rounded border border-slate-200 text-[11px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {!isSelf && m.isActive && m.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={impersonatingId === m.id}
                                  onClick={async () => {
                                    setTeamError(null);
                                    setImpersonatingId(m.id);
                                    try {
                                      await onImpersonate(m.id);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Не удалось войти в профиль сотрудника',
                                      );
                                    } finally {
                                      setImpersonatingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C81] text-white text-[11px] font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                                >
                                  <LogIn className="w-3 h-3" />
                                  <span>Войти в профиль</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPasswordTargetId(m.id);
                                  setPasswordDraft('');
                                }}
                                title="Задать или сбросить пароль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setMemberDraft({
                                    name: m.name,
                                    role: m.role,
                                    title: m.title,
                                  });
                                }}
                                title="Редактировать профиль"
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(m.id)}
                                  title="Удалить сотрудника"
                                  className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-slate-100"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add New Team Member */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Добавить нового сотрудника
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Пароль обязателен при создании: сотрудник сможет войти только со своим паролем.
            </p>
            <form
              onSubmit={handleAddMemberSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Имя</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Менеджер 3"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Логин (латиницей)
                </label>
                <input
                  type="text"
                  required
                  value={newLogin}
                  onChange={(e) => setNewLogin(e.target.value)}
                  placeholder="manager3"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Роль</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер</option>
                  <option value="storekeeper">Кладовщик</option>
                  <option value="admin">Руководитель</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Должность
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Отдел продаж"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div className="md:col-span-3 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Пароль (мин. 8)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Пароль"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={teamBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Создать</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: FX SETTINGS, CSV IMPORT/EXPORT & RBAC MATRIX */}
      {subTab === 'fx_csv' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live FX Rate API Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Курс конвертации USD → RUB
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Автоматическое получение курса через API ЦБ РФ, ручная фиксация и наценка.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshFx()}
                  disabled={refreshingFx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
                  <span>Обновить с ЦБ РФ</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Рабочий курс</div>
                  <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                    {fx.usdToRub.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Базовый (API)</div>
                  <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                    {fx.cbrRate.toFixed(2)} ₽
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Источник / Дата</div>
                  <div
                    className="text-xs font-medium text-slate-800 mt-1.5 truncate"
                    title={fx.source}
                  >
                    {fx.source}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(fx.updatedAt)}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveFx} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ручной курс (необязательно)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={manualOverrideInput}
                      onChange={(e) => setManualOverrideInput(e.target.value)}
                      placeholder="Авто по API ЦБ РФ"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Наценка к курсу (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="-50"
                      max="200"
                      value={markupInput}
                      onChange={(e) => setMarkupInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={savingFx}
                    className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                  </button>
                  {fxMessage && <span className="text-xs font-medium text-emerald-700">{fxMessage}</span>}
                  {fxError && <span className="text-xs font-medium text-red-700">{fxError}</span>}
                </div>
              </form>
            </section>

            {/* CSV Import / Export Card */}
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Импорт и выгрузка CSV прайс-листа
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Поддерживается формат таблицы (Артикул, Номенклатура, Стоп $, Партнер $, Опт $,
                    Розница $, Сайт, Склад, Транзит, Резерв).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onExportCsv()}
                  disabled={exportingCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
                </button>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Режим загрузки CSV
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('update_prices')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'update_prices'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Обновить цены и добавить новые
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Сохраняет текущие остатки и резервы на складах
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace_all')}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        importMode === 'replace_all'
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        Перезагрузить каталог целиком
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Заменит каталог с учётом складов в CSV или выбранного правила
                      </div>
                    </button>
                  </div>
                </div>

                {!pendingCsv ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                    <Upload className="w-5 h-5 text-slate-500" />
                    <span className="text-xs font-medium text-slate-800">
                      {previewingCsv
                        ? 'Анализ структуры CSV...'
                        : 'Выберите .csv файл для предпросмотра'}
                    </span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      disabled={previewingCsv || importingCsv}
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          Предпросмотр: {pendingCsv.fileName}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {pendingCsv.preview.hasWarehouseColumns
                            ? `Обнаружены колонки складов (${pendingCsv.preview.detectedWarehouses.join(', ')}) — остатки будут загружены точно по каждому складу.`
                            : 'Сводный файл без разбивки по складам.'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCsv(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Выбрать другой файл
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white border border-slate-200 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Строк в файле</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalRows}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Совпало с БД</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.matchedExisting}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Новых SKU</div>
                        <div className="font-mono font-semibold text-[#0F4C81] tabular-nums">
                          {pendingCsv.preview.newProducts}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Единиц остатка</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {pendingCsv.preview.totalStockUnits.toLocaleString('ru-RU')} шт.
                        </div>
                      </div>
                    </div>

                    {pendingCsv.preview.sampleSkus.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Примеры SKU:{' '}
                        <span className="font-mono text-slate-700">
                          {pendingCsv.preview.sampleSkus.join(', ')}
                        </span>
                      </div>
                    )}

                    {importMode === 'replace_all' && !pendingCsv.preview.hasWarehouseColumns && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-xs font-medium text-slate-800">
                          Куда зачислить суммарный остаток при перезагрузке?
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'single_warehouse'}
                              onChange={() => setCsvDistribution('single_warehouse')}
                            />
                            <span>На один выбранный склад (без деления)</span>
                          </label>
                          {csvDistribution === 'single_warehouse' && activeWarehouses.length > 0 && (
                            <div className="pl-5">
                              <select
                                value={csvTargetWarehouseId}
                                onChange={(e) => setCsvTargetWarehouseId(e.target.value)}
                                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                              >
                                {activeWarehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.shortName})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'equal'}
                              onChange={() => setCsvDistribution('equal')}
                            />
                            <span>Равномерно по всем активным складам</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="csv-distribution"
                              checked={csvDistribution === 'ratio_50_30_20'}
                              onChange={() => setCsvDistribution('ratio_50_30_20')}
                            />
                            <span>По пропорции 50 / 30 / 20 (первые 3 склада)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {importingCsv ? 'Загрузка...' : 'Подтвердить и загрузить'}
                      </button>
                      <button
                        type="button"
                        disabled={importingCsv}
                        onClick={() => setPendingCsv(null)}
                        className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                {importStatus && (
                  <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
                )}
                {importError && <div className="text-xs text-red-700 font-medium">{importError}</div>}
              </div>
            </section>
          </div>

          {/* FX Rate History Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  История изменений курса USD → RUB
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Синхронизации с ЦБ РФ и ручные корректировки рабочего курса с наценкой.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Записей: {fxHistory.length}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">ЦБ РФ</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Ручной курс</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Наценка</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Итоговый курс</th>
                    <th className="py-2.5 px-4">Источник · Сотрудник</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fxHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                        {fxHistoryLoading ? 'Загрузка истории курса...' : 'Записей об изменениях курса пока нет.'}
                      </td>
                    </tr>
                  ) : (
                    fxHistory.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTime(h.fetchedAt)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {h.cbrRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.manualOverride !== null ? `${h.manualOverride.toFixed(2)} ₽` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {h.markupPercent !== 0
                            ? `${h.markupPercent > 0 ? `+${h.markupPercent}` : h.markupPercent}%`
                            : '0%'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {h.effectiveRate.toFixed(2)} ₽
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <span>{h.source}</span>
                          {h.actorName && (
                            <>
                              <span className="text-slate-400 mx-1">·</span>
                              <span className="text-slate-500">{h.actorName}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Role Permissions Matrix Reference */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Матрица прав доступа (3 роли)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Разграничение полномочий проверяется на сервере при каждом API-запросе.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Возможность системы</th>
                    <th className="py-2.5 px-3 text-center">Менеджер</th>
                    <th className="py-2.5 px-3 text-center">Кладовщик</th>
                    <th className="py-2.5 px-3 text-center">Руководитель</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {PERMISSION_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4 text-slate-800">{row.label}</td>
                      {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                        const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                        return (
                          <td key={rId} className="py-2 px-3 text-center">
                            {allowed ? (
                              <Check className="w-4 h-4 text-emerald-700 inline-block" />
                            ) : (
                              <X className="w-4 h-4 text-slate-300 inline-block" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
