import { Fragment, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Edit3,
  Minus,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  CurrencyMode,
  FxRateInfo,
  Product,
  RolePermissions,
  WarehouseId,
  WarehouseInfo,
} from '../../shared/types.ts';
import { formatPriceByMode } from '../api.ts';

export type WarehouseFilter = 'all' | WarehouseId;
export type StockFilter = 'all' | 'in_stock' | 'reserved' | 'in_transit';

interface CatalogViewProps {
  products: Product[];
  warehouses: WarehouseInfo[];
  fx: FxRateInfo;
  currencyMode: CurrencyMode;
  onChangeCurrencyMode: (mode: CurrencyMode) => void;
  onRefreshFx: () => Promise<void>;
  refreshingFx: boolean;
  onExportCsv: () => Promise<void>;
  exportingCsv: boolean;
  warehouseFilter: WarehouseFilter;
  onChangeWarehouseFilter: (wh: WarehouseFilter) => void;
  permissions: RolePermissions;
  onOpenReserve: (product: Product, warehouse?: WarehouseId) => void;
  onOpenTransfer: (product: Product, fromWarehouse?: WarehouseId) => void;
  onOpenAdjustStock: (product: Product, warehouse?: WarehouseId) => void;
  onOpenEditProduct: (product: Product) => void;
  onOpenCreateProduct: () => void;
  showCommercialFields: boolean;
}

interface TreeStats {
  count: number;
  byWarehouse: Record<string, number>;
  stock: number;
  transit: number;
  reserve: number;
}

interface SubcategoryNode {
  key: string;
  label: string;
  products: Product[];
  stats: TreeStats;
}

interface SubgroupNode {
  key: string;
  label: string;
  subcategories: SubcategoryNode[];
  directProducts: Product[];
  stats: TreeStats;
}

interface CategoryNode {
  key: string;
  label: string;
  subgroups: SubgroupNode[];
  directProducts: Product[];
  stats: TreeStats;
}

function addProductToStats(stats: TreeStats, p: Product, wh: WarehouseFilter): void {
  stats.count += 1;
  if (wh === 'all') {
    for (const [whId, b] of Object.entries(p.warehouses)) {
      stats.byWarehouse[whId] = (stats.byWarehouse[whId] ?? 0) + b.stock;
      stats.stock += b.stock;
      stats.transit += b.transit;
      stats.reserve += b.reserve;
    }
  } else {
    const b = p.warehouses[wh] ?? { stock: 0, transit: 0, reserve: 0 };
    stats.byWarehouse[wh] = (stats.byWarehouse[wh] ?? 0) + b.stock;
    stats.stock += b.stock;
    stats.transit += b.transit;
    stats.reserve += b.reserve;
  }
}

function emptyStats(): TreeStats {
  return { count: 0, byWarehouse: {}, stock: 0, transit: 0, reserve: 0 };
}

export function CatalogView({
  products,
  warehouses,
  fx,
  currencyMode,
  onChangeCurrencyMode,
  onRefreshFx,
  refreshingFx,
  onExportCsv,
  exportingCsv,
  warehouseFilter,
  onChangeWarehouseFilter,
  permissions,
  onOpenReserve,
  onOpenTransfer,
  onOpenAdjustStock,
  onOpenEditProduct,
  onOpenCreateProduct,
  showCommercialFields,
}: CatalogViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Track collapsed group keys. By default, collapse large zero-stock categories so the view starts crisp like the Excel screenshot.
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    const catTotals = new Map<string, number>();
    for (const p of products) {
      let sum = 0;
      for (const b of Object.values(p.warehouses)) {
        sum += b.stock + b.transit;
      }
      catTotals.set(p.category, (catTotals.get(p.category) ?? 0) + sum);
    }
    for (const [cat, total] of catTotals.entries()) {
      if (total === 0) {
        initial.add(`cat:${cat}`);
      }
    }
    return initial;
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  const getStockNumbers = (p: Product) => {
    if (warehouseFilter === 'all') {
      let stock = 0;
      let reserve = 0;
      let transit = 0;
      for (const b of Object.values(p.warehouses)) {
        stock += b.stock;
        reserve += b.reserve;
        transit += b.transit;
      }
      return {
        stock,
        reserve,
        transit,
        available: Math.max(0, stock - reserve),
      };
    }
    const b = p.warehouses[warehouseFilter] ?? { stock: 0, transit: 0, reserve: 0 };
    return {
      stock: b.stock,
      reserve: b.reserve,
      transit: b.transit,
      available: Math.max(0, b.stock - b.reserve),
    };
  };

  const isFiltering =
    search.trim().length > 0 || selectedCategory !== 'all' || stockFilter !== 'all';

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;

      if (q) {
        const hay = `${p.sku} ${p.name} ${p.category} ${p.subgroup} ${p.subcategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      const nums = getStockNumbers(p);
      if (stockFilter === 'in_stock' && nums.available <= 0) return false;
      if (stockFilter === 'reserved' && nums.reserve <= 0) return false;
      if (stockFilter === 'in_transit' && nums.transit <= 0) return false;

      return true;
    });
  }, [products, selectedCategory, search, stockFilter, warehouseFilter]);

  // Build Excel-like 3-level hierarchy preserving CSV order
  const tree = useMemo<CategoryNode[]>(() => {
    const catList: CategoryNode[] = [];
    const catMap = new Map<string, CategoryNode>();

    for (const p of filteredProducts) {
      const catLabel = p.category || 'Без категории';
      let catNode = catMap.get(catLabel);
      if (!catNode) {
        catNode = {
          key: `cat:${catLabel}`,
          label: catLabel,
          subgroups: [],
          directProducts: [],
          stats: emptyStats(),
        };
        catMap.set(catLabel, catNode);
        catList.push(catNode);
      }
      addProductToStats(catNode.stats, p, warehouseFilter);

      const sgLabel = (p.subgroup ?? '').trim();
      const scLabel = (p.subcategory ?? '').trim();

      if (!sgLabel && !scLabel) {
        catNode.directProducts.push(p);
        continue;
      }

      const effectiveSg = sgLabel || scLabel;
      const sgKey = `sg:${catLabel}::${effectiveSg}`;
      let sgNode = catNode.subgroups.find((s) => s.key === sgKey);
      if (!sgNode) {
        sgNode = {
          key: sgKey,
          label: effectiveSg,
          subcategories: [],
          directProducts: [],
          stats: emptyStats(),
        };
        catNode.subgroups.push(sgNode);
      }
      addProductToStats(sgNode.stats, p, warehouseFilter);

      if (sgLabel && scLabel) {
        const scKey = `sc:${catLabel}::${sgLabel}::${scLabel}`;
        let scNode = sgNode.subcategories.find((c) => c.key === scKey);
        if (!scNode) {
          scNode = {
            key: scKey,
            label: scLabel,
            products: [],
            stats: emptyStats(),
          };
          sgNode.subcategories.push(scNode);
        }
        addProductToStats(scNode.stats, p, warehouseFilter);
        scNode.products.push(p);
      } else {
        sgNode.directProducts.push(p);
      }
    }

    return catList;
  }, [filteredProducts, warehouseFilter]);

  const summary = useMemo(() => {
    let totalSkusInStock = 0;
    let totalAvailableUnits = 0;
    let totalReservedUnits = 0;
    let totalTransitUnits = 0;

    for (const p of products) {
      const n = getStockNumbers(p);
      if (n.available > 0) totalSkusInStock += 1;
      totalAvailableUnits += n.available;
      totalReservedUnits += n.reserve;
      totalTransitUnits += n.transit;
    }
    return {
      totalSkus: products.length,
      totalSkusInStock,
      totalAvailableUnits,
      totalReservedUnits,
      totalTransitUnits,
    };
  }, [products, warehouseFilter]);

  const toggleGroup = (key: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Excel outline level buttons: 1 = Categories only, 2 = Categories + Subgroups, 3 = Expand All
  const applyOutlineLevel = (level: 1 | 2 | 3) => {
    if (level === 3) {
      setCollapsedKeys(new Set());
      return;
    }
    const next = new Set<string>();
    for (const cat of tree) {
      if (level === 1) {
        next.add(cat.key);
      } else if (level === 2) {
        for (const sg of cat.subgroups) {
          next.add(sg.key);
          for (const sc of sg.subcategories) {
            next.add(sc.key);
          }
        }
      }
    }
    setCollapsedKeys(next);
  };

  const handleCopySku = (product: Product) => {
    navigator.clipboard?.writeText(product.sku).catch(() => undefined);
    setCopiedId(product.id);
    setTimeout(() => setCopiedId((prev) => (prev === product.id ? null : prev)), 1500);
  };

  const renderPriceCell = (usdVal: number | null, accent = false) => {
    const formatted = formatPriceByMode(usdVal, currencyMode, fx.usdToRub);
    if (formatted.primary === '—') {
      return <span className="text-slate-300 font-mono tabular-nums">—</span>;
    }
    return (
      <div className="text-right leading-tight">
        <div
          className={`font-mono text-xs tabular-nums ${
            accent ? 'font-semibold text-slate-900' : 'text-slate-800'
          }`}
        >
          {formatted.primary}
        </div>
        {formatted.secondary && (
          <div className="font-mono text-[10px] text-slate-500 tabular-nums mt-0.5">
            {formatted.secondary}
          </div>
        )}
      </div>
    );
  };

  // 7 базовых колонок + N складов (+ итог) + транзит/резерв/действия
  const totalColumnsCount = 2 + (showCommercialFields ? 5 : 0) + (warehouseFilter === 'all' ? warehouses.length + 1 : 1) + 3;

  const renderProductRow = (p: Product, indentLevel: number) => {
    const nums = getStockNumbers(p);
    return (
      <tr
        key={p.id}
        className="hover:bg-sky-50/40 transition-colors bg-white border-b border-slate-200 text-xs"
      >
        <td className="py-1.5 px-2.5 border-r border-slate-200 font-mono font-medium text-slate-900 whitespace-nowrap">
          <div className="flex items-center gap-1" style={{ paddingLeft: `${indentLevel * 12}px` }}>
            <span>{p.sku}</span>
            <button
              type="button"
              onClick={() => handleCopySku(p)}
              title="Скопировать артикул"
              className="p-0.5 text-slate-300 hover:text-slate-700 rounded transition-colors"
            >
              {copiedId === p.id ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </td>

        <td className="py-1.5 px-2.5 border-r border-slate-200 text-slate-800 min-w-[240px]">
          <div className="line-clamp-1" title={p.name}>
            {p.name}
          </div>
        </td>

        {showCommercialFields && (
          <>
        <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap">
          {renderPriceCell(p.pricesUsd.stop)}
        </td>
        <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap">
          {renderPriceCell(p.pricesUsd.partner)}
        </td>
        <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap">
          {renderPriceCell(p.pricesUsd.wholesale, true)}
        </td>
        <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap">
          {renderPriceCell(p.pricesUsd.retail)}
        </td>
        <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap">
          {renderPriceCell(p.pricesUsd.site)}
        </td>
          </>
        )}

        {warehouseFilter === 'all' ? (
          <>
            {warehouses.map((w) => {
              const stockVal = p.warehouses[w.id]?.stock ?? 0;
              return (
                <td
                  key={w.id}
                  className="py-1.5 px-2 border-r border-slate-200 text-right font-mono tabular-nums whitespace-nowrap"
                >
                  <span className={stockVal > 0 ? 'text-slate-900' : 'text-slate-300'}>
                    {stockVal || ''}
                  </span>
                </td>
              );
            })}
            <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono font-semibold tabular-nums whitespace-nowrap bg-slate-50/60">
              <span className={nums.stock > 0 ? 'text-emerald-700' : 'text-slate-300'}>
                {nums.stock > 0 ? nums.stock : ''}
              </span>
            </td>
          </>
        ) : (
          <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono font-semibold tabular-nums whitespace-nowrap bg-slate-50/60">
            <span className={nums.stock > 0 ? 'text-emerald-700' : 'text-slate-300'}>
              {nums.stock > 0 ? nums.stock : ''}
            </span>
          </td>
        )}

        <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums whitespace-nowrap">
          <span className={nums.transit > 0 ? 'text-slate-900 font-medium' : 'text-slate-300'}>
            {nums.transit > 0 ? nums.transit : ''}
          </span>
        </td>

        <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums whitespace-nowrap">
          <span className={nums.reserve > 0 ? 'text-red-600 font-semibold' : 'text-slate-300'}>
            {nums.reserve > 0 ? nums.reserve : ''}
          </span>
        </td>

        <td className="py-1 px-2 text-right whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-1">
            {permissions.canReserve && (
              <button
                type="button"
                onClick={() =>
                  onOpenReserve(p, warehouseFilter === 'all' ? undefined : warehouseFilter)
                }
                disabled={nums.available <= 0}
                title="Поставить в резерв"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <BookmarkPlus className="w-3 h-3" />
                <span>Резерв</span>
              </button>
            )}
            {permissions.canTransfer && (
              <button
                type="button"
                onClick={() =>
                  onOpenTransfer(p, warehouseFilter === 'all' ? undefined : warehouseFilter)
                }
                disabled={nums.available <= 0}
                title="Переместить между складами"
                className="p-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ArrowLeftRight className="w-3 h-3" />
              </button>
            )}
            {permissions.canAdjustStock && (
              <button
                type="button"
                onClick={() =>
                  onOpenAdjustStock(p, warehouseFilter === 'all' ? undefined : warehouseFilter)
                }
                title="Приход / списание"
                className="p-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <PackagePlus className="w-3 h-3" />
              </button>
            )}
            {permissions.canEditPrices && (
              <button
                type="button"
                onClick={() => onOpenEditProduct(p)}
                title="Изменить цены"
                className="p-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <Edit3 className="w-3 h-3" />
              </button>
            )}
          </div>
        </td>
      </tr>
    );
  };

  const renderGroupRow = (params: {
    key: string;
    label: string;
    level: 1 | 2 | 3;
    stats: TreeStats;
    collapsed: boolean;
  }) => {
    const bgClass =
      params.level === 1
        ? 'bg-[#FBF3D5] hover:bg-[#F7ECC4] text-slate-900 font-semibold'
        : params.level === 2
          ? 'bg-[#FDF8E6] hover:bg-[#FAF1D4] text-slate-800 font-semibold'
          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 font-medium';

    const indentPx = params.level === 1 ? 0 : params.level === 2 ? 16 : 32;

    return (
      <tr
        key={params.key}
        onClick={() => toggleGroup(params.key)}
        className={`cursor-pointer border-b border-slate-200 text-xs select-none transition-colors ${bgClass}`}
      >
        <td className="py-1.5 px-2.5 border-r border-slate-200 whitespace-nowrap">
          <div className="flex items-center gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
            <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-400 bg-white text-slate-700 rounded-[2px] shrink-0">
              {params.collapsed ? (
                <Plus className="w-2.5 h-2.5" />
              ) : (
                <Minus className="w-2.5 h-2.5" />
              )}
            </span>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {params.stats.count}
            </span>
          </div>
        </td>

        <td
          colSpan={showCommercialFields ? 6 : 1}
          className="py-1.5 px-2.5 border-r border-slate-200"
        >
          <span>{params.label}</span>
        </td>

        {warehouseFilter === 'all' ? (
          <>
            {warehouses.map((w) => {
              const val = params.stats.byWarehouse[w.id] ?? 0;
              return (
                <td
                  key={w.id}
                  className="py-1.5 px-2 border-r border-slate-200 text-right font-mono tabular-nums text-slate-700"
                >
                  {val > 0 ? val : ''}
                </td>
              );
            })}
            <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono font-semibold tabular-nums text-slate-900">
              {params.stats.stock > 0 ? params.stats.stock : ''}
            </td>
          </>
        ) : (
          <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono font-semibold tabular-nums text-slate-900">
            {params.stats.stock > 0 ? params.stats.stock : ''}
          </td>
        )}

        <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums text-slate-800">
          {params.stats.transit > 0 ? params.stats.transit : ''}
        </td>

        <td className="py-1.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums text-red-700">
          {params.stats.reserve > 0 ? params.stats.reserve : ''}
        </td>

        <td className="py-1.5 px-2 text-right text-[11px] text-slate-400">
          {params.collapsed ? 'Развернуть' : 'Свернуть'}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Позиций в прайсе</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
              {summary.totalSkus}
            </span>
            <span className="text-xs text-slate-500">
              с остатком: <span className="font-mono tabular-nums text-slate-700">{summary.totalSkusInStock}</span>
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Свободно на складах</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-emerald-700 font-mono tabular-nums">
              {summary.totalAvailableUnits.toLocaleString('ru-RU')}
            </span>
            <span className="text-xs text-slate-500">шт.</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">В резерве</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-red-600 font-mono tabular-nums">
              {summary.totalReservedUnits.toLocaleString('ru-RU')}
            </span>
            <span className="text-xs text-slate-500">шт.</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">В пути (Транзит)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
              {summary.totalTransitUnits.toLocaleString('ru-RU')}
            </span>
            <span className="text-xs text-slate-500">шт.</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Склад:</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'all' as WarehouseFilter, label: 'Все склады (таблица)' },
                ...warehouses.map((w) => ({ id: w.id as WarehouseFilter, label: w.shortName })),
              ].map((wh) => (
                <button
                  key={wh.id}
                  type="button"
                  onClick={() => onChangeWarehouseFilter(wh.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    warehouseFilter === wh.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {wh.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {showCommercialFields && (
              <>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="text-slate-500">Курс ЦБ:</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                1 $ = {fx.usdToRub.toFixed(2)} ₽
              </span>
              <button
                type="button"
                onClick={onRefreshFx}
                disabled={refreshingFx}
                title="Обновить курс через API ЦБ РФ"
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingFx ? 'animate-spin' : ''}`} />
                <span>Обновить</span>
              </button>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'USD', label: 'USD ($)' },
                  { id: 'RUB', label: 'RUB (₽)' },
                  { id: 'BOTH', label: '$ + ₽' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeCurrencyMode(mode.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    currencyMode === mode.id
                      ? 'bg-[#0F4C81] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void onExportCsv()}
              disabled={exportingCsv}
              title="Выгрузить актуальный прайс-лист и остатки в CSV"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportingCsv ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
            </button>
              </>
            )}

            {permissions.canEditProducts && (
              <button
                type="button"
                onClick={onOpenCreateProduct}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить позицию</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Быстрый поиск по артикулу или номенклатуре..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 focus:border-[#0F4C81]"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Раздел каталога"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            >
              <option value="all">Все разделы ({categories.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as StockFilter)}
              aria-label="Наличие"
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            >
              <option value="all">Все позиции</option>
              <option value="in_stock">В наличии</option>
              <option value="reserved">Есть резерв</option>
              <option value="in_transit">В транзите</option>
            </select>
          </div>
        </div>
      </div>

      {/* Excel-Style Grouped Spreadsheet */}
      <div className="bg-white border border-slate-300 rounded-lg overflow-hidden">
        {/* Excel Outline Control Strip */}
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Структура таблицы:</span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => applyOutlineLevel(1)}
                title="Свернуть до разделов (уровень 1)"
                className="w-6 h-6 text-xs font-mono font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[3px] transition-colors"
              >
                1
              </button>
              <button
                type="button"
                onClick={() => applyOutlineLevel(2)}
                title="Показать разделы и подгруппы (уровень 2)"
                className="w-6 h-6 text-xs font-mono font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[3px] transition-colors"
              >
                2
              </button>
              <button
                type="button"
                onClick={() => applyOutlineLevel(3)}
                title="Развернуть все позиции (уровень 3)"
                className="w-6 h-6 text-xs font-mono font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-[3px] transition-colors"
              >
                3
              </button>
            </div>
            <button
              type="button"
              onClick={() => applyOutlineLevel(3)}
              className="text-xs text-[#0F4C81] hover:underline ml-1 whitespace-nowrap"
            >
              Развернуть всё
            </button>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => applyOutlineLevel(1)}
              className="text-xs text-slate-600 hover:underline whitespace-nowrap"
            >
              Свернуть всё
            </button>
          </div>

          <div className="text-xs text-slate-500">
            Найдено позиций: <strong className="font-mono text-slate-900 tabular-nums">{filteredProducts.length}</strong>
            <span className="mx-1.5 text-slate-300">·</span>
            <span>Нажмите на любую строку раздела, чтобы раскрыть или свернуть</span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[72vh]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-slate-300 bg-slate-100 text-xs font-semibold text-slate-700">
                <th className="py-2 px-2.5 border-r border-slate-200 whitespace-nowrap min-w-[170px]">
                  Артикул
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 min-w-[240px]">
                  Номенклатура
                </th>
                {showCommercialFields && (
                  <>
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Стоп {currencyMode === 'RUB' ? '₽' : '$'}
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Партнер {currencyMode === 'RUB' ? '₽' : '$'}
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Опт {currencyMode === 'RUB' ? '₽' : '$'}
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Розница {currencyMode === 'RUB' ? '₽' : '$'}
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Сайт
                    </th>
                  </>
                )}
                {warehouseFilter === 'all' ? (
                  <>
                    {warehouses.map((w) => (
                      <th
                        key={w.id}
                        className="py-2 px-2 border-r border-slate-200 text-right whitespace-nowrap"
                        title={w.city}
                      >
                        {w.code}
                      </th>
                    ))}
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Склад
                    </th>
                  </>
                ) : (
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                    Склад
                  </th>
                )}
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Транзит
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap text-red-600">
                  Резерв
                </th>
                <th className="py-2 px-2.5 text-right whitespace-nowrap">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {tree.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-12 px-4 text-center text-sm text-slate-500">
                    По выбранным фильтрам позиции не найдены.
                  </td>
                </tr>
              ) : (
                tree.map((cat) => {
                  const catCollapsed = !isFiltering && collapsedKeys.has(cat.key);
                  return (
                    <Fragment key={cat.key}>
                      {renderGroupRow({
                        key: cat.key,
                        label: cat.label,
                        level: 1,
                        stats: cat.stats,
                        collapsed: catCollapsed,
                      })}
                      {!catCollapsed && (
                        <>
                          {cat.directProducts.map((p) => renderProductRow(p, 0))}
                          {cat.subgroups.map((sg) => {
                            const sgCollapsed = !isFiltering && collapsedKeys.has(sg.key);
                            return (
                              <Fragment key={sg.key}>
                                {renderGroupRow({
                                  key: sg.key,
                                  label: sg.label,
                                  level: 2,
                                  stats: sg.stats,
                                  collapsed: sgCollapsed,
                                })}
                                {!sgCollapsed && (
                                  <>
                                    {sg.directProducts.map((p) => renderProductRow(p, 1))}
                                    {sg.subcategories.map((sc) => {
                                      const scCollapsed = !isFiltering && collapsedKeys.has(sc.key);
                                      return (
                                        <Fragment key={sc.key}>
                                          {renderGroupRow({
                                            key: sc.key,
                                            label: sc.label,
                                            level: 3,
                                            stats: sc.stats,
                                            collapsed: scCollapsed,
                                          })}
                                          {!scCollapsed &&
                                            sc.products.map((p) => renderProductRow(p, 2))}
                                        </Fragment>
                                      );
                                    })}
                                  </>
                                )}
                              </Fragment>
                            );
                          })}
                        </>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
}
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Партнер {currencyMode === 'RUB' ? '₽' : '
                {warehouseFilter === 'all' ? (
                  <>
                    {warehouses.map((w) => (
                      <th
                        key={w.id}
                        className="py-2 px-2 border-r border-slate-200 text-right whitespace-nowrap"
                        title={w.city}
                      >
                        {w.code}
                      </th>
                    ))}
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Склад
                    </th>
                  </>
                ) : (
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                    Склад
                  </th>
                )}
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Транзит
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap text-red-600">
                  Резерв
                </th>
                <th className="py-2 px-2.5 text-right whitespace-nowrap">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {tree.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-12 px-4 text-center text-sm text-slate-500">
                    По выбранным фильтрам позиции не найдены.
                  </td>
                </tr>
              ) : (
                tree.map((cat) => {
                  const catCollapsed = !isFiltering && collapsedKeys.has(cat.key);
                  return (
                    <Fragment key={cat.key}>
                      {renderGroupRow({
                        key: cat.key,
                        label: cat.label,
                        level: 1,
                        stats: cat.stats,
                        collapsed: catCollapsed,
                      })}
                      {!catCollapsed && (
                        <>
                          {cat.directProducts.map((p) => renderProductRow(p, 0))}
                          {cat.subgroups.map((sg) => {
                            const sgCollapsed = !isFiltering && collapsedKeys.has(sg.key);
                            return (
                              <Fragment key={sg.key}>
                                {renderGroupRow({
                                  key: sg.key,
                                  label: sg.label,
                                  level: 2,
                                  stats: sg.stats,
                                  collapsed: sgCollapsed,
                                })}
                                {!sgCollapsed && (
                                  <>
                                    {sg.directProducts.map((p) => renderProductRow(p, 1))}
                                    {sg.subcategories.map((sc) => {
                                      const scCollapsed = !isFiltering && collapsedKeys.has(sc.key);
                                      return (
                                        <Fragment key={sc.key}>
                                          {renderGroupRow({
                                            key: sc.key,
                                            label: sc.label,
                                            level: 3,
                                            stats: sc.stats,
                                            collapsed: scCollapsed,
                                          })}
                                          {!scCollapsed &&
                                            sc.products.map((p) => renderProductRow(p, 2))}
                                        </Fragment>
                                      );
                                    })}
                                  </>
                                )}
                              </Fragment>
                            );
                          })}
                        </>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
}
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Опт {currencyMode === 'RUB' ? '₽' : '
                {warehouseFilter === 'all' ? (
                  <>
                    {warehouses.map((w) => (
                      <th
                        key={w.id}
                        className="py-2 px-2 border-r border-slate-200 text-right whitespace-nowrap"
                        title={w.city}
                      >
                        {w.code}
                      </th>
                    ))}
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Склад
                    </th>
                  </>
                ) : (
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                    Склад
                  </th>
                )}
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Транзит
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap text-red-600">
                  Резерв
                </th>
                <th className="py-2 px-2.5 text-right whitespace-nowrap">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {tree.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-12 px-4 text-center text-sm text-slate-500">
                    По выбранным фильтрам позиции не найдены.
                  </td>
                </tr>
              ) : (
                tree.map((cat) => {
                  const catCollapsed = !isFiltering && collapsedKeys.has(cat.key);
                  return (
                    <Fragment key={cat.key}>
                      {renderGroupRow({
                        key: cat.key,
                        label: cat.label,
                        level: 1,
                        stats: cat.stats,
                        collapsed: catCollapsed,
                      })}
                      {!catCollapsed && (
                        <>
                          {cat.directProducts.map((p) => renderProductRow(p, 0))}
                          {cat.subgroups.map((sg) => {
                            const sgCollapsed = !isFiltering && collapsedKeys.has(sg.key);
                            return (
                              <Fragment key={sg.key}>
                                {renderGroupRow({
                                  key: sg.key,
                                  label: sg.label,
                                  level: 2,
                                  stats: sg.stats,
                                  collapsed: sgCollapsed,
                                })}
                                {!sgCollapsed && (
                                  <>
                                    {sg.directProducts.map((p) => renderProductRow(p, 1))}
                                    {sg.subcategories.map((sc) => {
                                      const scCollapsed = !isFiltering && collapsedKeys.has(sc.key);
                                      return (
                                        <Fragment key={sc.key}>
                                          {renderGroupRow({
                                            key: sc.key,
                                            label: sc.label,
                                            level: 3,
                                            stats: sc.stats,
                                            collapsed: scCollapsed,
                                          })}
                                          {!scCollapsed &&
                                            sc.products.map((p) => renderProductRow(p, 2))}
                                        </Fragment>
                                      );
                                    })}
                                  </>
                                )}
                              </Fragment>
                            );
                          })}
                        </>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
}
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Розница {currencyMode === 'RUB' ? '₽' : '
                {warehouseFilter === 'all' ? (
                  <>
                    {warehouses.map((w) => (
                      <th
                        key={w.id}
                        className="py-2 px-2 border-r border-slate-200 text-right whitespace-nowrap"
                        title={w.city}
                      >
                        {w.code}
                      </th>
                    ))}
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Склад
                    </th>
                  </>
                ) : (
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                    Склад
                  </th>
                )}
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Транзит
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap text-red-600">
                  Резерв
                </th>
                <th className="py-2 px-2.5 text-right whitespace-nowrap">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {tree.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-12 px-4 text-center text-sm text-slate-500">
                    По выбранным фильтрам позиции не найдены.
                  </td>
                </tr>
              ) : (
                tree.map((cat) => {
                  const catCollapsed = !isFiltering && collapsedKeys.has(cat.key);
                  return (
                    <Fragment key={cat.key}>
                      {renderGroupRow({
                        key: cat.key,
                        label: cat.label,
                        level: 1,
                        stats: cat.stats,
                        collapsed: catCollapsed,
                      })}
                      {!catCollapsed && (
                        <>
                          {cat.directProducts.map((p) => renderProductRow(p, 0))}
                          {cat.subgroups.map((sg) => {
                            const sgCollapsed = !isFiltering && collapsedKeys.has(sg.key);
                            return (
                              <Fragment key={sg.key}>
                                {renderGroupRow({
                                  key: sg.key,
                                  label: sg.label,
                                  level: 2,
                                  stats: sg.stats,
                                  collapsed: sgCollapsed,
                                })}
                                {!sgCollapsed && (
                                  <>
                                    {sg.directProducts.map((p) => renderProductRow(p, 1))}
                                    {sg.subcategories.map((sc) => {
                                      const scCollapsed = !isFiltering && collapsedKeys.has(sc.key);
                                      return (
                                        <Fragment key={sc.key}>
                                          {renderGroupRow({
                                            key: sc.key,
                                            label: sc.label,
                                            level: 3,
                                            stats: sc.stats,
                                            collapsed: scCollapsed,
                                          })}
                                          {!scCollapsed &&
                                            sc.products.map((p) => renderProductRow(p, 2))}
                                        </Fragment>
                                      );
                                    })}
                                  </>
                                )}
                              </Fragment>
                            );
                          })}
                        </>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
}
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Сайт
                </th>
                  </>
                )}
                {warehouseFilter === 'all' ? (
                  <>
                    {warehouses.map((w) => (
                      <th
                        key={w.id}
                        className="py-2 px-2 border-r border-slate-200 text-right whitespace-nowrap"
                        title={w.city}
                      >
                        {w.code}
                      </th>
                    ))}
                    <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                      Склад
                    </th>
                  </>
                ) : (
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                    Склад
                  </th>
                )}
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Транзит
                </th>
                <th className="py-2 px-2.5 border-r border-slate-200 text-right whitespace-nowrap text-red-600">
                  Резерв
                </th>
                <th className="py-2 px-2.5 text-right whitespace-nowrap">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {tree.length === 0 ? (
                <tr>
                  <td colSpan={totalColumnsCount} className="py-12 px-4 text-center text-sm text-slate-500">
                    По выбранным фильтрам позиции не найдены.
                  </td>
                </tr>
              ) : (
                tree.map((cat) => {
                  const catCollapsed = !isFiltering && collapsedKeys.has(cat.key);
                  return (
                    <Fragment key={cat.key}>
                      {renderGroupRow({
                        key: cat.key,
                        label: cat.label,
                        level: 1,
                        stats: cat.stats,
                        collapsed: catCollapsed,
                      })}
                      {!catCollapsed && (
                        <>
                          {cat.directProducts.map((p) => renderProductRow(p, 0))}
                          {cat.subgroups.map((sg) => {
                            const sgCollapsed = !isFiltering && collapsedKeys.has(sg.key);
                            return (
                              <Fragment key={sg.key}>
                                {renderGroupRow({
                                  key: sg.key,
                                  label: sg.label,
                                  level: 2,
                                  stats: sg.stats,
                                  collapsed: sgCollapsed,
                                })}
                                {!sgCollapsed && (
                                  <>
                                    {sg.directProducts.map((p) => renderProductRow(p, 1))}
                                    {sg.subcategories.map((sc) => {
                                      const scCollapsed = !isFiltering && collapsedKeys.has(sc.key);
                                      return (
                                        <Fragment key={sc.key}>
                                          {renderGroupRow({
                                            key: sc.key,
                                            label: sc.label,
                                            level: 3,
                                            stats: sc.stats,
                                            collapsed: scCollapsed,
                                          })}
                                          {!scCollapsed &&
                                            sc.products.map((p) => renderProductRow(p, 2))}
                                        </Fragment>
                                      );
                                    })}
                                  </>
                                )}
                              </Fragment>
                            );
                          })}
                        </>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
