import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, RotateCcw, Search } from 'lucide-react';
import {
  LEDGER_ACTION_GROUPS,
  ROLE_DEFINITIONS,
  type LedgerActionGroup,
  type LedgerActionType,
  type LedgerActorOption,
  type LedgerEntry,
  type PaginatedResult,
  type RoleId,
  type WarehouseInfo,
} from '../../shared/types.ts';
import { api, formatDateTime, warehouseLabel } from '../api.ts';
import { ScreenStatePanel } from './ScreenStatePanel.tsx';

interface AuditViewProps {
  ledgerCount: number;
  warehouses: WarehouseInfo[];
  currentRole: RoleId;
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
  bulk_price_update: 'Массовая переоценка',
  product_create: 'Добавление позиции',
  product_archive: 'Архивация позиции',
  product_restore: 'Восстановление позиции из архива',
  taxonomy_update: 'Изменение справочника таксономии',
  csv_import: 'Импорт CSV',
  warehouse_create: 'Добавление склада',
  warehouse_update: 'Изменение склада',
  warehouse_archive: 'Архивация / возврат склада',
  team_update: 'Изменение команды / доступа',
  auth_impersonate: 'Вход руководителя в профиль',
  fx_update: 'Изменение параметров курса',
};

const GROUP_TABS: Array<{ id: LedgerActionGroup; label: string }> = [
  { id: 'all', label: 'Все события' },
  { id: 'stock', label: 'Склад и остатки' },
  { id: 'reserves', label: 'Резервы' },
  { id: 'pricing', label: 'Цены и каталог' },
  { id: 'admin', label: 'Доступ и настройки' },
];

const PAGE_LIMIT = 50;

export function AuditView({ ledgerCount, warehouses, currentRole }: AuditViewProps) {
  const isDirector = currentRole === 'admin';

  const [groupFilter, setGroupFilter] = useState<LedgerActionGroup>('all');
  const [actionFilter, setActionFilter] = useState<'all' | LedgerActionType>('all');
  const [warehouseFilter, setWarehouseFilter] = useState<'all' | string>('all');
  const [actorFilter, setActorFilter] = useState<'all' | string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [actors, setActors] = useState<LedgerActorOption[]>([]);
  const [actorsLoading, setActorsLoading] = useState(false);
  const [actorsError, setActorsError] = useState<string | null>(null);
  const [actorsReloadKey, setActorsReloadKey] = useState(0);
  const [ledgerReloadKey, setLedgerReloadKey] = useState(0);
  const [expandedDiffIds, setExpandedDiffIds] = useState<Record<string, boolean>>({});
  const [exporting, setExporting] = useState(false);

  const [pageData, setPageData] = useState<PaginatedResult<LedgerEntry> | null>(null);
  const [loading, setLoading] = useState(false);
  const [ledgerLoadError, setLedgerLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Если роль перестала быть admin — сбрасываем директорские фильтры
  useEffect(() => {
    if (!isDirector) {
      setGroupFilter('all');
      setActorFilter('all');
      setDateFrom('');
      setDateTo('');
      setActors([]);
    }
  }, [isDirector]);

  // Ledger is fetched via pagination; the count changes when a new entry is appended.
  const snapshotRefreshKey = ledgerCount;

  // Загружаем список сотрудников и исторических акторов только для Руководителя
  useEffect(() => {
    if (!isDirector) return;
    let cancelled = false;
    setActorsLoading(true);
    setActorsError(null);
    api
      .getLedgerActors()
      .then((list) => {
        if (!cancelled) setActors(list);
      })
      .catch((err) => {
        if (!cancelled) setActorsError(err instanceof Error ? err.message : 'Не удалось загрузить список сотрудников');
      })
      .finally(() => {
        if (!cancelled) setActorsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDirector, snapshotRefreshKey, actorsReloadKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLedgerLoadError(null);
    api
      .getLedgerPage({
        page,
        limit: PAGE_LIMIT,
        action: actionFilter,
        group: isDirector ? groupFilter : 'all',
        warehouseId: warehouseFilter,
        actor: isDirector ? actorFilter : undefined,
        dateFrom: isDirector ? dateFrom : undefined,
        dateTo: isDirector ? dateTo : undefined,
        search: debouncedSearch,
      })
      .then((res) => {
        if (!cancelled) {
          setPageData(res);
          if (res.page !== page) {
            setPage(res.page);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLedgerLoadError(err instanceof Error ? err.message : 'Не удалось загрузить журнал аудита');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    page,
    actionFilter,
    groupFilter,
    warehouseFilter,
    actorFilter,
    dateFrom,
    dateTo,
    debouncedSearch,
    isDirector,
    snapshotRefreshKey,
    ledgerReloadKey,
  ]);

  const availableActionKeys = useMemo(() => {
    if (!isDirector || groupFilter === 'all') {
      return Object.keys(ACTION_LABELS) as LedgerActionType[];
    }
    return LEDGER_ACTION_GROUPS[groupFilter];
  }, [isDirector, groupFilter]);

  const hasActiveFilters =
    searchInput.trim() !== '' ||
    actionFilter !== 'all' ||
    warehouseFilter !== 'all' ||
    (isDirector &&
      (groupFilter !== 'all' || actorFilter !== 'all' || dateFrom !== '' || dateTo !== ''));

  const handleResetFilters = () => {
    setGroupFilter('all');
    setActionFilter('all');
    setWarehouseFilter('all');
    setActorFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleSelectGroup = (nextGroup: LedgerActionGroup) => {
    setGroupFilter(nextGroup);
    if (
      nextGroup !== 'all' &&
      actionFilter !== 'all' &&
      !LEDGER_ACTION_GROUPS[nextGroup].includes(actionFilter)
    ) {
      setActionFilter('all');
    }
    setPage(1);
  };

  const handleExportCsv = async () => {
    if (!isDirector) return;
    setExporting(true);
    setError(null);
    try {
      await api.downloadExportLedgerCsv({
        action: actionFilter,
        group: groupFilter,
        warehouseId: warehouseFilter,
        actor: actorFilter,
        dateFrom,
        dateTo,
        search: debouncedSearch,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выгрузить журнал в CSV');
    } finally {
      setExporting(false);
    }
  };

  const items = pageData?.items ?? [];
  const total = pageData?.total ?? ledgerCount;
  const currentPage = pageData?.page ?? page;
  const totalPages = pageData?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (currentPage - 1) * PAGE_LIMIT + 1;
  const endIdx = total === 0 ? 0 : Math.min(total, startIdx + items.length - 1);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        {isDirector && (
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Группы событий">
              {GROUP_TABS.map((tab) => {
                const active = groupFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectGroup(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0F4C81] border-[#0F4C81] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Сбросить</span>
                </button>
              )}

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportCsv()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#0F4C81]" />
                <span>{exporting ? 'Выгрузка...' : 'Выгрузить CSV'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Поиск по артикулу, деталям или сотруднику..."
                aria-label="Поиск по журналу"
                className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 w-64 sm:w-72 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>

            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value as 'all' | LedgerActionType);
                setPage(1);
              }}
              aria-label="Тип операции"
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            >
              <option value="all">
                {isDirector && groupFilter !== 'all' ? 'Все операции группы' : `Все операции (${ledgerCount})`}
              </option>
              {availableActionKeys.map((key) => (
                <option key={key} value={key}>
                  {ACTION_LABELS[key]}
                </option>
              ))}
            </select>

            <select
              value={warehouseFilter}
              onChange={(e) => {
                setWarehouseFilter(e.target.value);
                setPage(1);
              }}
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

            {isDirector && (
              <>
                <select
                  value={actorFilter}
                  onChange={(e) => {
                    setActorFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Фильтр по сотруднику"
                  disabled={actorsLoading || Boolean(actorsError)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20 disabled:opacity-50"
                >
                  <option value="all">{actorsLoading ? 'Загрузка сотрудников...' : 'Все сотрудники'}</option>
                  {actors.map((a) => {
                    const value = a.id ?? a.name;
                    const roleTitle = a.role ? ROLE_DEFINITIONS[a.role].title : null;
                    const suffix = roleTitle
                      ? ` (${roleTitle}${!a.isActive ? ', архив' : ''})`
                      : !a.isActive
                        ? ' (система)'
                        : '';
                    return (
                      <option key={`${a.id ?? 'hist'}:${a.name}`} value={value}>
                        {a.name}
                        {suffix}
                      </option>
                    );
                  })}
                </select>

                <div className="flex items-center gap-1.5">
                  <label className="text-xs text-slate-500 whitespace-nowrap" htmlFor="audit-date-from">
                    С
                  </label>
                  <input
                    id="audit-date-from"
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Дата начала периода"
                    className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                  <label className="text-xs text-slate-500 whitespace-nowrap" htmlFor="audit-date-to">
                    По
                  </label>
                  <input
                    id="audit-date-to"
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Дата окончания периода"
                    className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>
              </>
            )}
          </div>

          <span className="text-xs text-slate-500 whitespace-nowrap">
            Найдено записей:{' '}
            <strong className="font-mono text-slate-900 tabular-nums">{total}</strong>
          </span>
        </div>
      </div>

      {actorsError && isDirector && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-700 font-medium flex items-center justify-between gap-3" role="alert">
          <span>Список сотрудников недоступен: {actorsError}</span>
          <button type="button" onClick={() => setActorsReloadKey((key) => key + 1)} disabled={actorsLoading} className="underline font-semibold whitespace-nowrap">
            Повторить загрузку
          </button>
        </div>
      )}
      {ledgerLoadError && items.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-700 font-medium flex items-center justify-between gap-3" role="alert">
          <span>{ledgerLoadError}</span>
          <button type="button" onClick={() => setLedgerReloadKey((key) => key + 1)} disabled={loading} className="underline font-semibold whitespace-nowrap">
            Повторить загрузку
          </button>
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-700 font-medium" role="alert">
          {error}
        </div>
      )}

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
                <th className="py-2.5 px-4 min-w-[280px]">Детали и изменения</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Сотрудник · Роль</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-slate-100 text-sm ${loading ? 'opacity-60' : ''}`}>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    {loading ? (
                      <ScreenStatePanel state="loading" title="Загрузка записей журнала..." />
                    ) : ledgerLoadError ? (
                      <ScreenStatePanel
                        state="error"
                        title="Не удалось загрузить журнал аудита"
                        description={ledgerLoadError}
                        onRetry={() => setLedgerReloadKey((key) => key + 1)}
                        retrying={loading}
                      />
                    ) : hasActiveFilters ? (
                      <ScreenStatePanel
                        state="no-results"
                        title="Записи по заданным фильтрам не найдены"
                        onResetFilters={handleResetFilters}
                      />
                    ) : (
                      <ScreenStatePanel
                        state="empty"
                        title="Записей в журнале пока нет"
                      />
                    )}
                  </td>
                </tr>
              ) : (
                items.map((entry) => {
                  const whText = entry.warehouseId
                    ? entry.targetWarehouseId
                      ? `${warehouseLabel(warehouses, entry.warehouseId)} → ${warehouseLabel(warehouses, entry.targetWarehouseId)}`
                      : warehouseLabel(warehouses, entry.warehouseId)
                    : 'Все склады';

                  const changes = entry.changes ?? [];
                  const isExpanded = Boolean(expandedDiffIds[entry.id]);
                  const visibleChanges = isExpanded ? changes : changes.slice(0, 3);
                  const hiddenCount = Math.max(0, changes.length - 3);

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(entry.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-900 whitespace-nowrap">
                        {ACTION_LABELS[entry.action] ?? entry.action}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {whText}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {entry.sku ?? '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {entry.quantityDelta !== null ? (
                          entry.action === 'fx_update' ? (
                            <span className="text-slate-700 font-medium">
                              {entry.quantityDelta.toFixed(2)} ₽
                            </span>
                          ) : (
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
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        <div>{entry.details}</div>
                        {changes.length > 0 && (
                          <div className="mt-1.5 border-l-2 border-slate-200 pl-2.5 space-y-0.5">
                            {visibleChanges.map((diff, idx) => (
                              <div
                                key={`${entry.id}:${diff.field}:${idx}`}
                                className="flex flex-wrap items-baseline gap-x-1.5 text-[11px] leading-relaxed"
                              >
                                <span className="text-slate-500">{diff.label}:</span>
                                <span className="font-mono tabular-nums text-slate-400 line-through">
                                  {diff.before ?? '—'}
                                </span>
                                <span className="text-slate-400">→</span>
                                <span className="font-mono tabular-nums font-medium text-slate-800">
                                  {diff.after ?? '—'}
                                </span>
                              </div>
                            ))}
                            {hiddenCount > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDiffIds((prev) => ({
                                    ...prev,
                                    [entry.id]: !prev[entry.id],
                                  }))
                                }
                                className="text-[11px] font-medium text-[#0F4C81] hover:underline pt-0.5"
                              >
                                {isExpanded ? 'Свернуть' : `Ещё ${hiddenCount} изм.`}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <div>
                          <span>{entry.actorName}</span>
                          <span className="text-slate-400 mx-1">·</span>
                          <span className="text-slate-500">
                            {ROLE_DEFINITIONS[entry.actorRole]?.title ?? entry.actorRole}
                          </span>
                        </div>
                        {isDirector && entry.impersonatedBy && (
                          <div className="text-[11px] text-amber-800 mt-0.5">
                            просмотр: {entry.impersonatedBy}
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

        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span className="tabular-nums">
            {total > 0 ? (
              <>
                Показано <strong className="font-mono text-slate-900">{startIdx}–{endIdx}</strong> из{' '}
                <strong className="font-mono text-slate-900">{total}</strong>
              </>
            ) : (
              'Записей нет'
            )}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Назад</span>
            </button>
            <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
              Стр. {currentPage} из {totalPages}
            </span>
            <button
              type="button"
              disabled={loading || currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <span>Вперёд</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
