import { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  CheckCircle2,
  PackageCheck,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  type CurrencyMode,
  type FxRateInfo,
  type Product,
  type Reservation,
  type ReservationStatus,
  type RolePermissions,
  type WarehouseInfo,
} from '../../shared/types.ts';
import {
  PRICE_TIER_LABELS,
  formatDateTime,
  formatPriceByMode,
  warehouseLabel,
} from '../api.ts';
import { ScreenStatePanel } from './ScreenStatePanel.tsx';

interface ReservesViewProps {
  reservations: Reservation[];
  products: Product[];
  warehouses: WarehouseInfo[];
  fx: FxRateInfo;
  currencyMode: CurrencyMode;
  permissions: RolePermissions;
  onOpenNewReserve: () => void;
  onReleaseReserve: (id: string) => Promise<void>;
  onFulfillReserve: (id: string) => Promise<void>;
  showCommercialFields: boolean;
}

export function ReservesView({
  reservations,
  products,
  warehouses,
  fx,
  currencyMode,
  permissions,
  onOpenNewReserve,
  onReleaseReserve,
  onFulfillReserve,
  showCommercialFields,
}: ReservesViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('active');
  const [whFilter, setWhFilter] = useState<'all' | string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const counts = useMemo(() => {
    let active = 0;
    let fulfilled = 0;
    let released = 0;
    for (const r of reservations) {
      if (r.status === 'active') active += 1;
      else if (r.status === 'fulfilled') fulfilled += 1;
      else released += 1;
    }
    return { total: reservations.length, active, fulfilled, released };
  }, [reservations]);

  const filtered = useMemo(() => {
    return reservations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (whFilter !== 'all' && r.warehouseId !== whFilter) return false;
      return true;
    });
  }, [reservations, statusFilter, whFilter]);

  const handleAction = async (id: string, fn: (id: string) => Promise<void>) => {
    setBusyId(id);
    try {
      await fn(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'active', label: `Активные (${counts.active})` },
                { id: 'fulfilled', label: `Отгруженные (${counts.fulfilled})` },
                { id: 'released', label: `Снятые (${counts.released})` },
                { id: 'all', label: `Все (${counts.total})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={whFilter}
            onChange={(e) => setWhFilter(e.target.value)}
            aria-label="Фильтр по складу"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
          >
            <option value="all">Все склады</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.city}
              </option>
            ))}
          </select>
        </div>

        {permissions.canReserve && (
          <button
            type="button"
            onClick={onOpenNewReserve}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Поставить в резерв</span>
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">Резерв</th>
                <th className="py-2.5 px-4 min-w-[210px]">Артикул / Позиция</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Склад</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Кол-во</th>
                {showCommercialFields && (
                  <>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Категория / Сумма</th>
                <th className="py-2.5 px-4 min-w-[180px]">Клиент / Заказ</th>
                  </>
                )}
                <th className="py-2.5 px-3 whitespace-nowrap">Статус</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={showCommercialFields ? 8 : 6}>
                    {reservations.length === 0 ? (
                      <ScreenStatePanel
                        state="empty"
                        title="Резервов пока нет"
                      />
                    ) : (
                      <ScreenStatePanel
                        state="no-results"
                        title="Резервы по выбранным фильтрам не найдены"
                        onResetFilters={() => {
                          setStatusFilter('all');
                          setWhFilter('all');
                        }}
                      />
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const prod = productMap.get(r.productId);
                  const unitUsd = prod?.pricesUsd[r.priceTier] ?? null;
                  const totalUsd = unitUsd !== null ? unitUsd * r.quantity : null;
                  const sumFormatted = formatPriceByMode(totalUsd, currencyMode, fx.usdToRub);

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {r.number}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatDateTime(r.createdAt)}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-900">{r.sku}</div>
                        <div className="text-xs text-slate-600 line-clamp-1">{r.productName}</div>
                      </td>

                      <td className="py-3 px-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                        {warehouseLabel(warehouses, r.warehouseId)}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {r.quantity} шт.
                      </td>

                      {showCommercialFields && (
                        <>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {sumFormatted.primary}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {PRICE_TIER_LABELS[r.priceTier]}
                          {sumFormatted.secondary ? ` · ${sumFormatted.secondary}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-xs font-medium text-slate-900">{r.clientName}</div>
                        <div className="text-[11px] text-slate-400">
                          {r.createdBy}
                          {r.comment ? ` · ${r.comment}` : ''}
                        </div>
                      </td>
                        </>
                      )}

                      <td className="py-3 px-3 whitespace-nowrap">
                        {r.status === 'active' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <BookmarkCheck className="w-3.5 h-3.5" />
                            <span>Активен</span>
                          </span>
                        )}
                        {r.status === 'fulfilled' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Отгружен</span>
                          </span>
                        )}
                        {r.status === 'released' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Снят</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {r.status === 'active' ? (
                          <div className="inline-flex items-center gap-1.5">
                            {permissions.canFulfillReserve && (
                              <button
                                type="button"
                                disabled={busyId === r.id}
                                onClick={() => handleAction(r.id, onFulfillReserve)}
                                title="Списать зарезервированный товар со склада при отгрузке"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-50 transition-colors"
                              >
                                <PackageCheck className="w-3.5 h-3.5" />
                                <span>Отгрузить</span>
                              </button>
                            )}
                            {permissions.canReserve && (
                              <button
                                type="button"
                                disabled={busyId === r.id}
                                onClick={() => handleAction(r.id, onReleaseReserve)}
                                className="px-2.5 py-1.5 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
                              >
                                Снять
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {formatDateTime(r.updatedAt)}
                          </span>
                        )}
                      </td>
                    </tr>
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
