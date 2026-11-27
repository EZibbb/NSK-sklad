import { useMemo, useState } from 'react';
import {
  ROLE_DEFINITIONS,
  type LedgerActionType,
  type LedgerEntry,
  type WarehouseInfo,
} from '../../shared/types.ts';
import { formatDateTime, warehouseLabel } from '../api.ts';

interface AuditViewProps {
  ledger: LedgerEntry[];
  warehouses: WarehouseInfo[];
}

const ACTION_LABELS: Record<LedgerActionType, string> = {
  stock_in: 'Приход на склад',
  stock_out: 'Списание со склада',
  reserve_create: 'Постановка в резерв',
  reserve_release: 'Снятие резерва',
  reserve_fulfill: 'Отгрузка резерва',
  transfer_send: 'Отправка в транзит',
  transfer_receive: 'Приёмка из транзита',
  transfer_cancel: 'Отмена перемещения',
  price_update: 'Изменение цен / карточки',
  product_create: 'Добавление позиции',
  csv_import: 'Импорт CSV',
  warehouse_create: 'Добавление склада',
  warehouse_update: 'Изменение склада',
  warehouse_archive: 'Архивация / возврат склада',
};

export function AuditView({ ledger, warehouses }: AuditViewProps) {
  const [actionFilter, setActionFilter] = useState<'all' | LedgerActionType>('all');
  const [warehouseFilter, setWarehouseFilter] = useState<'all' | string>('all');

  const filtered = useMemo(() => {
    return ledger.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (
        warehouseFilter !== 'all' &&
        entry.warehouseId !== warehouseFilter &&
        entry.targetWarehouseId !== warehouseFilter
      ) {
        return false;
      }
      return true;
    });
  }, [ledger, actionFilter, warehouseFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'all' | LedgerActionType)}
            aria-label="Тип операции"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
          >
            <option value="all">Все операции ({ledger.length})</option>
            {(Object.keys(ACTION_LABELS) as LedgerActionType[]).map((key) => (
              <option key={key} value={key}>
                {ACTION_LABELS[key]}
              </option>
            ))}
          </select>

          <select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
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

        <span className="text-xs text-slate-500">
          Показано записей: <strong className="font-mono text-slate-900 tabular-nums">{filtered.length}</strong>
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">Дата и время</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Операция</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Склад / Маршрут</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Артикул</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Кол-во</th>
                <th className="py-2.5 px-4 min-w-[260px]">Детали</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Сотрудник · Роль</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-slate-500">
                    Записей в журнале движения пока нет.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => {
                  const whText = entry.warehouseId
                    ? entry.targetWarehouseId
                      ? `${warehouseLabel(warehouses, entry.warehouseId)} → ${warehouseLabel(warehouses, entry.targetWarehouseId)}`
                      : warehouseLabel(warehouses, entry.warehouseId)
                    : 'Все склады';

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(entry.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-900 whitespace-nowrap">
                        {ACTION_LABELS[entry.action]}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {whText}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {entry.sku ?? '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {entry.quantityDelta !== null ? (
                          <span
                            className={
                              entry.quantityDelta > 0
                                ? 'text-emerald-700 font-medium'
                                : entry.quantityDelta < 0
                                  ? 'text-amber-700 font-medium'
                                  : 'text-slate-600'
                            }
                          >
                            {entry.quantityDelta > 0 ? `+${entry.quantityDelta}` : entry.quantityDelta}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{entry.details}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <span>{entry.actorName}</span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-slate-500">
                          {ROLE_DEFINITIONS[entry.actorRole]?.title ?? entry.actorRole}
                        </span>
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
