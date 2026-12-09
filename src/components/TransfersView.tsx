import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  type RolePermissions,
  type TransferOrder,
  type TransferStatus,
  type WarehouseInfo,
} from '../../shared/types.ts';
import { formatDateTime, warehouseLabel } from '../api.ts';
import { ScreenStatePanel } from './ScreenStatePanel.tsx';

interface TransfersViewProps {
  transfers: TransferOrder[];
  warehouses: WarehouseInfo[];
  permissions: RolePermissions;
  onOpenNewTransfer: () => void;
  onReceiveTransfer: (id: string) => Promise<void>;
  onCancelTransfer: (id: string) => Promise<void>;
  showActorDetails: boolean;
}

export function TransfersView({
  transfers,
  warehouses,
  permissions,
  onOpenNewTransfer,
  onReceiveTransfer,
  onCancelTransfer,
  showActorDetails,
}: TransfersViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TransferStatus>('all');
  const [cityFilter, setCityFilter] = useState<'all' | string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return transfers.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (cityFilter !== 'all' && t.fromWarehouse !== cityFilter && t.toWarehouse !== cityFilter) {
        return false;
      }
      return true;
    });
  }, [transfers, statusFilter, cityFilter]);

  const counts = useMemo(() => {
    let inTransit = 0;
    let received = 0;
    let cancelled = 0;
    for (const t of transfers) {
      if (t.status === 'in_transit') inTransit += 1;
      else if (t.status === 'received') received += 1;
      else cancelled += 1;
    }
    return { total: transfers.length, inTransit, received, cancelled };
  }, [transfers]);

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
                { id: 'all', label: `Все (${counts.total})` },
                { id: 'in_transit', label: `В пути (${counts.inTransit})` },
                { id: 'received', label: `Принято (${counts.received})` },
                { id: 'cancelled', label: `Отменено (${counts.cancelled})` },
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
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Фильтр по городу"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
          >
            <option value="all">Все маршруты</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                Участвует: {w.city}
              </option>
            ))}
          </select>
        </div>

        {permissions.canTransfer ? (
          <button
            type="button"
            onClick={onOpenNewTransfer}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Новое перемещение</span>
          </button>
        ) : (
          <span className="text-xs text-slate-500">
            Просмотр транзита · Создание перемещений доступно Кладовщику и Администратору
          </span>
        )}
      </div>

      {/* Transfers Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">Накладная</th>
                <th className="py-2.5 px-4 min-w-[220px]">Артикул / Позиция</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Маршрут</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Кол-во</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Статус</th>
                <th className="py-2.5 px-4 whitespace-nowrap">{showActorDetails ? 'Создал / Дата' : 'Дата'}</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    {transfers.length === 0 ? (
                      <ScreenStatePanel
                        state="empty"
                        title="Перемещений между складами пока нет"
                      />
                    ) : (
                      <ScreenStatePanel
                        state="no-results"
                        title="Перемещения по выбранным фильтрам не найдены"
                        onResetFilters={() => {
                          setStatusFilter('all');
                          setCityFilter('all');
                        }}
                      />
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {t.number}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-semibold text-slate-900">{t.sku}</div>
                      <div className="text-xs text-slate-600 line-clamp-1">{t.productName}</div>
                      {showActorDetails && t.comment && (
                        <div className="text-[11px] text-slate-400 mt-0.5">{t.comment}</div>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-900">
                        <span>{warehouseLabel(warehouses, t.fromWarehouse)}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        <span>{warehouseLabel(warehouses, t.toWarehouse)}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {t.quantity} шт.
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {t.status === 'in_transit' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <Clock className="w-3.5 h-3.5" />
                          <span>В пути (Транзит)</span>
                        </span>
                      )}
                      {t.status === 'received' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Принято</span>
                        </span>
                      )}
                      {t.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Отменено</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      {showActorDetails && <div className="text-slate-700">{t.createdBy}</div>}
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatDateTime(t.createdAt)}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {t.status === 'in_transit' && permissions.canTransfer ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === t.id}
                            onClick={() => handleAction(t.id, onReceiveTransfer)}
                            className="px-2.5 py-1.5 rounded bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-50 transition-colors"
                          >
                            Принять
                          </button>
                          <button
                            type="button"
                            disabled={busyId === t.id}
                            onClick={() => handleAction(t.id, onCancelTransfer)}
                            className="px-2.5 py-1.5 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
                          >
                            Отменить
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {t.completedAt ? formatDateTime(t.completedAt) : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
