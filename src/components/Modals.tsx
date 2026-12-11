import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  TAXONOMY_CLEAR_TOKEN,
  type FxRateInfo,
  type PriceTierKey,
  type Product,
  type ProductPricesUsd,
  type TaxonomyLevel,
  type TaxonomyNode,
  type TeamMember,
  type PublicAccountHint,
  type WarehouseId,
  type WarehouseInfo,
} from '../../shared/types.ts';
import {
  PRICE_TIER_LABELS,
  api,
  formatRub,
  formatUsd,
  isMutationOutcomeUnknownError,
  isStateConflictApiError,
} from '../api.ts';

type MutationRecoveryState =
  | { kind: 'none' }
  | { kind: 'unknown'; operationRef: string; checked: boolean }
  | { kind: 'conflict'; reason: string; confirmed: boolean };

function useMutationRecovery(onRefreshSnapshot?: () => Promise<boolean | void>) {
  const [recovery, setRecovery] = useState<MutationRecoveryState>({ kind: 'none' });
  const [checkingServer, setCheckingServer] = useState(false);

  const isSubmitBlocked =
    (recovery.kind === 'unknown' && !recovery.checked) ||
    (recovery.kind === 'conflict' && !recovery.confirmed);

  const captureError = (err: unknown, fallback: string, setError: (msg: string | null) => void) => {
    if (isMutationOutcomeUnknownError(err)) {
      setRecovery({ kind: 'unknown', operationRef: err.operationRef, checked: false });
      setError(null);
      return;
    }
    if (isStateConflictApiError(err)) {
      setRecovery({ kind: 'conflict', reason: err.message, confirmed: false });
      setError(null);
      return;
    }
    setRecovery({ kind: 'none' });
    setError(err instanceof Error ? err.message : fallback);
  };

  const checkServerState = async () => {
    if (!onRefreshSnapshot || checkingServer) return;
    setCheckingServer(true);
    try {
      await onRefreshSnapshot();
      setRecovery((prev) =>
        prev.kind === 'unknown' ? { ...prev, checked: true } : prev,
      );
    } finally {
      setCheckingServer(false);
    }
  };

  const setConflictConfirmed = (confirmed: boolean) => {
    setRecovery((prev) =>
      prev.kind === 'conflict' ? { ...prev, confirmed } : prev,
    );
  };

  const resetRecovery = () => setRecovery({ kind: 'none' });

  return {
    recovery,
    checkingServer,
    isSubmitBlocked,
    captureError,
    checkServerState,
    setConflictConfirmed,
    resetRecovery,
  };
}

function MutationRecoveryBanner({
  recovery,
  checkingServer,
  onCheckServerState,
  onToggleConflictConfirm,
}: {
  recovery: MutationRecoveryState;
  checkingServer: boolean;
  onCheckServerState: () => void;
  onToggleConflictConfirm: (confirmed: boolean) => void;
}) {
  if (recovery.kind === 'unknown') {
    return (
      <div
        role="alert"
        className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs text-amber-950"
      >
        <div className="font-semibold">Результат операции не подтверждён</div>
        <div>
          Запрос мог быть обработан сервером. Не повторяйте отправку до проверки актуального состояния.
        </div>
        <div className="font-mono text-[11px] text-amber-900">
          Ссылка операции: {recovery.operationRef}
        </div>
        {recovery.checked ? (
          <div className="font-medium text-emerald-800">
            Состояние сервера обновлено. Проверьте остатки перед повторным действием или закройте окно.
          </div>
        ) : (
          <button
            type="button"
            disabled={checkingServer}
            onClick={onCheckServerState}
            className="px-3 py-1.5 rounded-md bg-amber-700 text-white font-medium hover:bg-amber-800 disabled:opacity-50 transition-colors"
          >
            {checkingServer ? 'Проверка состояния...' : 'Проверить состояние на сервере'}
          </button>
        )}
      </div>
    );
  }

  if (recovery.kind === 'conflict') {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-300 bg-red-50 p-3 space-y-2 text-xs text-red-950"
      >
        <div className="font-semibold">Конфликт состояния на сервере</div>
        <div>{recovery.reason}</div>
        <div>
          Остатки обновлены с сервера. Проверьте актуальные данные и подтвердите операцию повторно.
        </div>
        <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={recovery.confirmed}
            onChange={(e) => onToggleConflictConfirm(e.target.checked)}
            className="mt-0.5 rounded border-red-400"
          />
          <span className="font-medium">
            Подтверждаю операцию с учётом обновлённых остатков
          </span>
        </label>
      </div>
    );
  }

  return null;
}

function totalAvailable(p: Product): number {
  let total = 0;
  for (const b of Object.values(p.warehouses)) {
    total += Math.max(0, b.stock - b.reserve);
  }
  return total;
}

function firstWarehouseWithStock(warehouses: WarehouseInfo[], prod: Product | null): WarehouseId {
  if (prod) {
    for (const w of warehouses) {
      const b = prod.warehouses[w.id];
      if (b && b.stock - b.reserve > 0) return w.id;
    }
  }
  return warehouses[0]?.id ?? '';
}

function otherWarehouse(warehouses: WarehouseInfo[], exclude: WarehouseId): WarehouseId {
  return warehouses.find((w) => w.id !== exclude)?.id ?? exclude;
}

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const restoreTarget = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    titleRef.current?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) =>
        !element.hidden &&
        element.getAttribute('aria-hidden') !== 'true' &&
        element.getClientRects().length > 0
      );

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (!first || !last) {
        event.preventDefault();
        titleRef.current?.focus();
        return;
      }

      if (event.shiftKey && (active === first || active === titleRef.current || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('keydown', handleKey, true);
      // If the invoking control was removed while the dialog was open, leave
      // focus at the browser's document fallback rather than targeting a
      // detached element.
      if (restoreTarget?.isConnected) restoreTarget.focus();
    };
  }, []);

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h3
              ref={titleRef}
              id={titleId}
              tabIndex={-1}
              className="text-base font-semibold text-slate-900"
            >
              {title}
            </h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

/* 1. Reserve Modal */
export function ReserveModal({
  products,
  warehouses,
  initialProduct,
  initialWarehouse,
  fx,
  onClose,
  onRefreshSnapshot,
  onSubmit,
}: {
  products: Product[];
  warehouses: WarehouseInfo[];
  initialProduct: Product | null;
  initialWarehouse?: WarehouseId;
  fx: FxRateInfo;
  onClose: () => void;
  onRefreshSnapshot?: () => Promise<boolean | void>;
  onSubmit: (payload: {
    productId: string;
    warehouseId: WarehouseId;
    quantity: number;
    clientName: string;
    priceTier: PriceTierKey;
    comment: string;
  }) => Promise<void>;
}) {
  const availableProducts = useMemo(
    () => products.filter((p) => totalAvailable(p) > 0),
    [products],
  );

  const [productId, setProductId] = useState<string>(
    initialProduct?.id ?? availableProducts[0]?.id ?? '',
  );
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId],
  );

  const [warehouseId, setWarehouseId] = useState<WarehouseId>(
    initialWarehouse ??
      firstWarehouseWithStock(warehouses, initialProduct ?? availableProducts[0] ?? null),
  );
  const [quantity, setQuantity] = useState<string>('1');
  const [priceTier, setPriceTier] = useState<PriceTierKey>('wholesale');
  const [clientName, setClientName] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const {
    recovery,
    checkingServer,
    isSubmitBlocked,
    captureError,
    checkServerState,
    setConflictConfirmed,
    resetRecovery,
  } = useMutationRecovery(onRefreshSnapshot);

  const maxAvail = selectedProduct
    ? Math.max(
        0,
        (selectedProduct.warehouses[warehouseId]?.stock ?? 0) -
          (selectedProduct.warehouses[warehouseId]?.reserve ?? 0),
      )
    : 0;

  const qtyNum = Math.max(0, Math.round(Number(quantity) || 0));
  const unitPriceUsd = selectedProduct?.pricesUsd[priceTier] ?? null;
  const totalUsd = unitPriceUsd !== null ? unitPriceUsd * qtyNum : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitBlocked) return;
    if (!selectedProduct) {
      setError('Выберите позицию');
      return;
    }
    if (qtyNum <= 0 || qtyNum > maxAvail) {
      setError(`Укажите количество от 1 до ${maxAvail}`);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        productId: selectedProduct.id,
        warehouseId,
        quantity: qtyNum,
        clientName,
        priceTier,
        comment,
      });
      resetRecovery();
      onClose();
    } catch (err) {
      captureError(err, 'Ошибка постановки в резерв', setError);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Постановка позиции в резерв"
      subtitle="Блокирует свободный остаток на выбранном складе под заказ клиента"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Позиция</label>
          <select
            value={productId}
            onChange={(e) => {
              const nextProd = products.find((p) => p.id === e.target.value) ?? null;
              setProductId(e.target.value);
              setWarehouseId(firstWarehouseWithStock(warehouses, nextProd));
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            {availableProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Склад списания</label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value as WarehouseId)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              {warehouses.map((w) => {
                const avail = selectedProduct
                  ? Math.max(
                      0,
                      (selectedProduct.warehouses[w.id]?.stock ?? 0) -
                        (selectedProduct.warehouses[w.id]?.reserve ?? 0),
                    )
                  : 0;
                return (
                  <option key={w.id} value={w.id}>
                    {w.city} (доступно: {avail} шт.)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Количество (макс. {maxAvail})
            </label>
            <input
              type="number"
              min={1}
              max={Math.max(1, maxAvail)}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Категория цены
            </label>
            <select
              value={priceTier}
              onChange={(e) => setPriceTier(e.target.value as PriceTierKey)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              {(['stop', 'partner', 'wholesale', 'retail', 'site'] as PriceTierKey[]).map((t) => (
                <option key={t} value={t}>
                  {PRICE_TIER_LABELS[t]} ({formatUsd(selectedProduct?.pricesUsd[t] ?? null)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Итоговая стоимость
            </label>
            <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono text-sm text-slate-900 tabular-nums">
              {formatUsd(totalUsd)}{' '}
              <span className="text-xs text-slate-500">
                ({formatRub(totalUsd, fx.usdToRub)})
              </span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Клиент / Номер счёта
          </label>
          <input
            type="text"
            required
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Например: ООО «Телеком-Юг» / Счёт №412"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Комментарий</label>
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Срок резерва или условия отгрузки"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <MutationRecoveryBanner
          recovery={recovery}
          checkingServer={checkingServer}
          onCheckServerState={() => void checkServerState()}
          onToggleConflictConfirm={setConflictConfirmed}
        />

        {error && <div className="text-xs font-medium text-red-700">{error}</div>}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={submitting || maxAvail <= 0 || isSubmitBlocked}
            className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Сохранение...' : 'Поставить в резерв'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* 2. Inter-Warehouse Transfer Modal */
export function TransferModal({
  products,
  warehouses,
  initialProduct,
  initialFromWarehouse,
  onClose,
  onRefreshSnapshot,
  onSubmit,
}: {
  products: Product[];
  warehouses: WarehouseInfo[];
  initialProduct: Product | null;
  initialFromWarehouse?: WarehouseId;
  onClose: () => void;
  onRefreshSnapshot?: () => Promise<boolean | void>;
  onSubmit: (payload: {
    productId: string;
    fromWarehouse: WarehouseId;
    toWarehouse: WarehouseId;
    quantity: number;
    comment: string;
    instantReceive: boolean;
  }) => Promise<void>;
}) {
  const availableProducts = useMemo(
    () => products.filter((p) => totalAvailable(p) > 0),
    [products],
  );

  const [productId, setProductId] = useState<string>(
    initialProduct?.id ?? availableProducts[0]?.id ?? '',
  );
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId],
  );

  const initSource =
    initialFromWarehouse ??
    firstWarehouseWithStock(warehouses, initialProduct ?? availableProducts[0] ?? null);
  const [fromWarehouse, setFromWarehouse] = useState<WarehouseId>(initSource);
  const [toWarehouse, setToWarehouse] = useState<WarehouseId>(otherWarehouse(warehouses, initSource));
  const [quantity, setQuantity] = useState<string>('1');
  const [comment, setComment] = useState<string>('');
  const [instantReceive, setInstantReceive] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const {
    recovery,
    checkingServer,
    isSubmitBlocked,
    captureError,
    checkServerState,
    setConflictConfirmed,
    resetRecovery,
  } = useMutationRecovery(onRefreshSnapshot);

  const maxAvail = selectedProduct
    ? Math.max(
        0,
        (selectedProduct.warehouses[fromWarehouse]?.stock ?? 0) -
          (selectedProduct.warehouses[fromWarehouse]?.reserve ?? 0),
      )
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitBlocked) return;
    if (!selectedProduct) {
      setError('Выберите позицию');
      return;
    }
    if (fromWarehouse === toWarehouse) {
      setError('Склад отправления и склад назначения не могут совпадать');
      return;
    }
    const qtyNum = Math.round(Number(quantity) || 0);
    if (qtyNum <= 0 || qtyNum > maxAvail) {
      setError(`Укажите количество от 1 до ${maxAvail}`);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        productId: selectedProduct.id,
        fromWarehouse,
        toWarehouse,
        quantity: qtyNum,
        comment,
        instantReceive,
      });
      resetRecovery();
      onClose();
    } catch (err) {
      captureError(err, 'Ошибка создания перемещения', setError);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Перемещение между складами"
      subtitle="Перевод остатков между активными складами сети"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Позиция</label>
          <select
            value={productId}
            onChange={(e) => {
              const nextProd = products.find((p) => p.id === e.target.value) ?? null;
              setProductId(e.target.value);
              const src = firstWarehouseWithStock(warehouses, nextProd);
              setFromWarehouse(src);
              if (toWarehouse === src) {
                setToWarehouse(otherWarehouse(warehouses, src));
              }
            }}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            {availableProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Откуда</label>
            <select
              value={fromWarehouse}
              onChange={(e) => {
                const nextFrom = e.target.value as WarehouseId;
                setFromWarehouse(nextFrom);
                if (nextFrom === toWarehouse) {
                  setToWarehouse(otherWarehouse(warehouses, nextFrom));
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              {warehouses.map((w) => {
                const avail = selectedProduct
                  ? Math.max(
                      0,
                      (selectedProduct.warehouses[w.id]?.stock ?? 0) -
                        (selectedProduct.warehouses[w.id]?.reserve ?? 0),
                    )
                  : 0;
                return (
                  <option key={w.id} value={w.id}>
                    {w.city} (свободно: {avail} шт.)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Куда</label>
            <select
              value={toWarehouse}
              onChange={(e) => setToWarehouse(e.target.value as WarehouseId)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id} disabled={w.id === fromWarehouse}>
                  {w.city}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Количество (доступно на складе-отправителе: {maxAvail} шт.)
          </label>
          <input
            type="number"
            min={1}
            max={Math.max(1, maxAvail)}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Комментарий / Номер ТТН
          </label>
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Например: СДЭК №148920, пополнение хаба"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={instantReceive}
            onChange={(e) => setInstantReceive(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Зачислить на склад назначения сразу (минуя статус «В пути / Транзит»)</span>
        </label>

        <MutationRecoveryBanner
          recovery={recovery}
          checkingServer={checkingServer}
          onCheckServerState={() => void checkServerState()}
          onToggleConflictConfirm={setConflictConfirmed}
        />

        {error && <div className="text-xs font-medium text-red-700">{error}</div>}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={submitting || maxAvail <= 0 || isSubmitBlocked}
            className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Оформление...'
              : instantReceive
                ? 'Переместить сразу'
                : 'Отправить в транзит'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* 3. Stock Adjustment Modal */
export function StockAdjustModal({
  product,
  warehouses,
  initialWarehouse,
  onClose,
  onRefreshSnapshot,
  onSubmit,
}: {
  product: Product;
  warehouses: WarehouseInfo[];
  initialWarehouse?: WarehouseId;
  onClose: () => void;
  onRefreshSnapshot?: () => Promise<boolean | void>;
  onSubmit: (payload: {
    productId: string;
    warehouseId: WarehouseId;
    mode: 'in' | 'out';
    quantity: number;
    comment: string;
  }) => Promise<void>;
}) {
  const [warehouseId, setWarehouseId] = useState<WarehouseId>(
    initialWarehouse ?? warehouses[0]?.id ?? '',
  );
  const [mode, setMode] = useState<'in' | 'out'>('in');
  const [quantity, setQuantity] = useState<string>('10');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const {
    recovery,
    checkingServer,
    isSubmitBlocked,
    captureError,
    checkServerState,
    setConflictConfirmed,
    resetRecovery,
  } = useMutationRecovery(onRefreshSnapshot);

  const bucket = product.warehouses[warehouseId] ?? { stock: 0, transit: 0, reserve: 0 };
  const free = Math.max(0, bucket.stock - bucket.reserve);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitBlocked) return;
    const qtyNum = Math.round(Number(quantity) || 0);
    if (qtyNum <= 0) {
      setError('Количество должно быть больше нуля');
      return;
    }
    if (mode === 'out' && qtyNum > free) {
      setError(`Нельзя списать больше свободного остатка (${free} шт.)`);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        productId: product.id,
        warehouseId,
        mode,
        quantity: qtyNum,
        comment,
      });
      resetRecovery();
      onClose();
    } catch (err) {
      captureError(err, 'Ошибка корректировки остатка', setError);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Приход / списание на складе"
      subtitle={`${product.sku} — ${product.name}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="inline-flex w-full p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('in')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              mode === 'in' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Приход на склад (+)
          </button>
          <button
            type="button"
            onClick={() => setMode('out')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              mode === 'out' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            Списание со склада (-)
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Склад</label>
          <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value as WarehouseId)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            {warehouses.map((w) => {
              const b = product.warehouses[w.id] ?? { stock: 0, transit: 0, reserve: 0 };
              return (
                <option key={w.id} value={w.id}>
                  {w.city} (на складе: {b.stock}, резерв: {b.reserve})
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Количество (свободно сейчас: {free} шт.)
          </label>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Основание / Комментарий
          </label>
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Например: Поставка от поставщика / Инвентаризация"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <MutationRecoveryBanner
          recovery={recovery}
          checkingServer={checkingServer}
          onCheckServerState={() => void checkServerState()}
          onToggleConflictConfirm={setConflictConfirmed}
        />

        {error && <div className="text-xs font-medium text-red-700">{error}</div>}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={submitting || isSubmitBlocked}
            className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Проведение...' : mode === 'in' ? 'Оприходовать' : 'Списать'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* 4. Product & Price Editor Modal (Admin) */
export function ProductEditModal({
  product,
  warehouses,
  fx,
  categories,
  onClose,
  onSaveExisting,
  onCreateNew,
}: {
  product: Product | null;
  warehouses: WarehouseInfo[];
  fx: FxRateInfo;
  categories: string[];
  onClose: () => void;
  onSaveExisting: (
    productId: string,
    payload: {
      sku: string;
      name: string;
      category?: string | null;
      subcategory?: string | null;
      subgroup?: string | null;
      categoryId?: string | null;
      subcategoryId?: string | null;
      subgroupId?: string | null;
      minStock: number;
      expectedVersion?: number;
      pricesUsd: ProductPricesUsd;
    },
  ) => Promise<void>;
  onCreateNew: (payload: {
    sku: string;
    name: string;
    category?: string;
    subcategory?: string;
    subgroup?: string;
    categoryId?: string;
    subcategoryId?: string;
    subgroupId?: string;
    minStock: number;
    pricesUsd: ProductPricesUsd;
    initialStock: Record<WarehouseId, number>;
  }) => Promise<void>;
}) {
  const isNew = product === null;
  const [sku, setSku] = useState(product?.sku ?? '');
  const [name, setName] = useState(product?.name ?? '');

  // Controlled 3-level taxonomy state (AC-CR-PRD-012 + D008)
  const [taxonomyNodes, setTaxonomyNodes] = useState<TaxonomyNode[]>([]);
  const [taxonomyLoading, setTaxonomyLoading] = useState(false);
  const [categoryId, setCategoryId] = useState<string>(product?.categoryId ?? '');
  const [categoryLabel, setCategoryLabel] = useState<string>(product?.category ?? categories[0] ?? 'Трансиверы');
  const [subcategoryId, setSubcategoryId] = useState<string>(product?.subcategoryId ?? '');
  const [subcategoryLabel, setSubcategoryLabel] = useState<string>(product?.subcategory ?? '');
  const [subcategoryCleared, setSubcategoryCleared] = useState(false);
  const [subgroupId, setSubgroupId] = useState<string>(product?.subgroupId ?? '');
  const [subgroupLabel, setSubgroupLabel] = useState<string>(product?.subgroup ?? '');
  const [subgroupCleared, setSubgroupCleared] = useState(false);

  // Quick-add controlled taxonomy node (D008 Variant B)
  const [addingLevel, setAddingLevel] = useState<TaxonomyLevel | null>(null);
  const [newNodeName, setNewNodeName] = useState('');
  const [addingNodeBusy, setAddingNodeBusy] = useState(false);

  const [minStock, setMinStock] = useState(String(product?.minStock ?? 0));

  const [stop, setStop] = useState(product?.pricesUsd.stop !== null && product?.pricesUsd.stop !== undefined ? String(product.pricesUsd.stop) : '');
  const [partner, setPartner] = useState(product?.pricesUsd.partner !== null && product?.pricesUsd.partner !== undefined ? String(product.pricesUsd.partner) : '');
  const [wholesale, setWholesale] = useState(product?.pricesUsd.wholesale !== null && product?.pricesUsd.wholesale !== undefined ? String(product.pricesUsd.wholesale) : '');
  const [retail, setRetail] = useState(product?.pricesUsd.retail !== null && product?.pricesUsd.retail !== undefined ? String(product.pricesUsd.retail) : '');
  const [site, setSite] = useState(product?.pricesUsd.site !== null && product?.pricesUsd.site !== undefined ? String(product.pricesUsd.site) : '');

  const [initialStockByWarehouse, setInitialStockByWarehouse] = useState<Record<string, string>>(
    () => Object.fromEntries(warehouses.map((w) => [w.id, '0'])),
  );

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setTaxonomyLoading(true);
    api
      .getTaxonomy(false)
      .then((catalog) => {
        if (cancelled) return;
        setTaxonomyNodes(catalog.nodes);
        const catNodes = catalog.nodes.filter((n) => n.level === 'category');
        if (!categoryId) {
          const matchedCat =
            catNodes.find((n) => n.name.toLowerCase() === categoryLabel.trim().toLowerCase()) ??
            catNodes[0];
          if (matchedCat) {
            setCategoryId(matchedCat.id);
            setCategoryLabel(matchedCat.name);
            if (!subcategoryId && subcategoryLabel.trim()) {
              const matchedSc = catalog.nodes.find(
                (n) =>
                  n.level === 'subcategory' &&
                  n.parentId === matchedCat.id &&
                  n.name.toLowerCase() === subcategoryLabel.trim().toLowerCase(),
              );
              if (matchedSc) {
                setSubcategoryId(matchedSc.id);
                setSubcategoryLabel(matchedSc.name);
                if (!subgroupId && subgroupLabel.trim()) {
                  const matchedSg = catalog.nodes.find(
                    (n) =>
                      n.level === 'subgroup' &&
                      n.parentId === matchedSc.id &&
                      n.name.toLowerCase() === subgroupLabel.trim().toLowerCase(),
                  );
                  if (matchedSg) {
                    setSubgroupId(matchedSg.id);
                    setSubgroupLabel(matchedSg.name);
                  }
                }
              }
            }
          }
        }
      })
      .catch(() => {
        // Fallback cleanly to existing product labels if taxonomy list fails to load
      })
      .finally(() => {
        if (!cancelled) setTaxonomyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryOptions = useMemo(
    () => taxonomyNodes.filter((n) => n.level === 'category'),
    [taxonomyNodes],
  );
  const subcategoryOptions = useMemo(
    () => taxonomyNodes.filter((n) => n.level === 'subcategory' && n.parentId === categoryId),
    [taxonomyNodes, categoryId],
  );
  const subgroupOptions = useMemo(
    () => taxonomyNodes.filter((n) => n.level === 'subgroup' && n.parentId === subcategoryId),
    [taxonomyNodes, subcategoryId],
  );

  // Detect incompatible parent-child selection without silently wiping child values (AC-CR-PRD-012)
  const subcategoryIncompatible = useMemo(() => {
    if (subcategoryCleared || (!subcategoryId && !subcategoryLabel.trim())) return false;
    if (!categoryId) return false;
    const node = taxonomyNodes.find((n) => n.id === subcategoryId);
    if (node) return node.parentId !== categoryId;
    return !subcategoryOptions.some(
      (n) => n.name.toLowerCase() === subcategoryLabel.trim().toLowerCase(),
    );
  }, [subcategoryCleared, subcategoryId, subcategoryLabel, categoryId, taxonomyNodes, subcategoryOptions]);

  const subgroupIncompatible = useMemo(() => {
    if (subgroupCleared || (!subgroupId && !subgroupLabel.trim())) return false;
    if (subcategoryCleared || (!subcategoryId && !subcategoryLabel.trim())) return true;
    const node = taxonomyNodes.find((n) => n.id === subgroupId);
    if (node) return node.parentId !== subcategoryId;
    return !subgroupOptions.some(
      (n) => n.name.toLowerCase() === subgroupLabel.trim().toLowerCase(),
    );
  }, [subgroupCleared, subgroupId, subgroupLabel, subcategoryCleared, subcategoryId, subcategoryLabel, taxonomyNodes, subgroupOptions]);

  const handleQuickAddTaxonomyNode = async () => {
    if (!addingLevel || !newNodeName.trim() || addingNodeBusy) return;
    setAddingNodeBusy(true);
    setError(null);
    try {
      const parentId =
        addingLevel === 'category'
          ? null
          : addingLevel === 'subcategory'
            ? categoryId || null
            : subcategoryId || null;
      const created = await api.createTaxonomyNode({
        level: addingLevel,
        parentId,
        name: newNodeName.trim(),
      });
      setTaxonomyNodes((prev) => [...prev, created]);
      if (addingLevel === 'category') {
        setCategoryId(created.id);
        setCategoryLabel(created.name);
      } else if (addingLevel === 'subcategory') {
        setSubcategoryId(created.id);
        setSubcategoryLabel(created.name);
        setSubcategoryCleared(false);
      } else {
        setSubgroupId(created.id);
        setSubgroupLabel(created.name);
        setSubgroupCleared(false);
      }
      setAddingLevel(null);
      setNewNodeName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить узел таксономии');
    } finally {
      setAddingNodeBusy(false);
    }
  };

  const parseOrNull = (val: string): number | null => {
    const clean = val.trim().replace(',', '.');
    if (!clean) return null;
    const num = Number(clean);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!sku.trim() || !name.trim()) {
      setError('Укажите артикул и наименование');
      return;
    }
    if (!categoryId && !categoryLabel.trim()) {
      setError('Выберите категорию из справочника таксономии');
      return;
    }
    if (subcategoryIncompatible) {
      setError(
        `Выбранная категория несовместима с подкатегорией «${subcategoryLabel}». Выберите совместимую подкатегорию или явно очистите её.`,
      );
      return;
    }
    if (subgroupIncompatible) {
      setError(
        `Выбранная подкатегория несовместима с подгруппой «${subgroupLabel}». Выберите совместимую подгруппу или явно очистите её.`,
      );
      return;
    }

    const pricesUsd: ProductPricesUsd = {
      stop: parseOrNull(stop),
      partner: parseOrNull(partner),
      wholesale: parseOrNull(wholesale),
      retail: parseOrNull(retail),
      site: parseOrNull(site),
    };

    const parsedMinStock = Math.max(0, Math.round(Number(minStock) || 0));
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      if (isNew) {
        const initialStock: Record<WarehouseId, number> = {};
        for (const w of warehouses) {
          initialStock[w.id] = Math.max(0, Math.round(Number(initialStockByWarehouse[w.id]) || 0));
        }
        await onCreateNew({
          sku: sku.trim(),
          name: name.trim(),
          category: categoryLabel.trim(),
          categoryId: categoryId || undefined,
          subcategory: subcategoryCleared ? '' : subcategoryLabel.trim(),
          subcategoryId: !subcategoryCleared && subcategoryId ? subcategoryId : undefined,
          subgroup: subgroupCleared ? '' : subgroupLabel.trim(),
          subgroupId: !subgroupCleared && subgroupId ? subgroupId : undefined,
          minStock: parsedMinStock,
          pricesUsd,
          initialStock,
        });
      } else {
        const hadSubcat = Boolean(product.subcategoryId || product.subcategory.trim());
        const hadSubgroup = Boolean(product.subgroupId || product.subgroup.trim());
        await onSaveExisting(product.id, {
          sku: sku.trim(),
          name: name.trim(),
          category: categoryLabel.trim(),
          categoryId: categoryId || undefined,
          subcategory: subcategoryCleared
            ? TAXONOMY_CLEAR_TOKEN
            : subcategoryLabel.trim() || (hadSubcat ? undefined : ''),
          subcategoryId: subcategoryCleared
            ? null
            : subcategoryId || (hadSubcat ? undefined : undefined),
          subgroup: subgroupCleared
            ? TAXONOMY_CLEAR_TOKEN
            : subgroupLabel.trim() || (hadSubgroup ? undefined : ''),
          subgroupId: subgroupCleared
            ? null
            : subgroupId || (hadSubgroup ? undefined : undefined),
          minStock: parsedMinStock,
          expectedVersion: product.version,
          pricesUsd,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const priceFields: Array<{
    label: string;
    value: string;
    setter: (v: string) => void;
  }> = [
    { label: 'Стоп $', value: stop, setter: setStop },
    { label: 'Партнер $', value: partner, setter: setPartner },
    { label: 'Опт $', value: wholesale, setter: setWholesale },
    { label: 'Розница $', value: retail, setter: setRetail },
    { label: 'Сайт $', value: site, setter: setSite },
  ];

  return (
    <ModalShell
      title={isNew ? 'Новая товарная позиция' : `Редактирование: ${product.sku}`}
      subtitle="Цены задаются в долларах США ($), рубли рассчитываются автоматически по курсу"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Артикул</label>
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">Категория</label>
              <button
                type="button"
                onClick={() => {
                  setAddingLevel('category');
                  setNewNodeName('');
                }}
                className="text-[11px] text-emerald-700 hover:underline font-medium"
              >
                + В справочник
              </button>
            </div>
            <select
              value={categoryId}
              disabled={taxonomyLoading}
              onChange={(e) => {
                const nextId = e.target.value;
                const matched = categoryOptions.find((n) => n.id === nextId);
                setCategoryId(nextId);
                setCategoryLabel(matched?.name ?? '');
                setError(null);
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              {categoryOptions.length === 0 && (
                <option value="">{categoryLabel || 'Загрузка справочника...'}</option>
              )}
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Номенклатура</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">Подкатегория</label>
              <div className="flex items-center gap-2">
                {(subcategoryId || subcategoryLabel.trim()) && !subcategoryCleared && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubcategoryId('');
                      setSubcategoryLabel('');
                      setSubcategoryCleared(true);
                      setError(null);
                    }}
                    className="text-[11px] text-amber-700 hover:underline font-medium"
                  >
                    Очистить
                  </button>
                )}
                {categoryId && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingLevel('subcategory');
                      setNewNodeName('');
                    }}
                    className="text-[11px] text-emerald-700 hover:underline font-medium"
                  >
                    + Добавить
                  </button>
                )}
              </div>
            </div>
            <select
              value={subcategoryCleared ? '' : subcategoryId}
              disabled={taxonomyLoading || !categoryId}
              onChange={(e) => {
                const nextId = e.target.value;
                if (!nextId) {
                  setSubcategoryId('');
                  setSubcategoryLabel('');
                  setSubcategoryCleared(Boolean(product?.subcategoryId || product?.subcategory.trim()));
                } else {
                  const matched = subcategoryOptions.find((n) => n.id === nextId);
                  setSubcategoryId(nextId);
                  setSubcategoryLabel(matched?.name ?? '');
                  setSubcategoryCleared(false);
                }
                setError(null);
              }}
              className={`w-full px-3 py-2 text-sm border rounded-lg bg-white text-slate-900 ${
                subcategoryIncompatible ? 'border-amber-400 bg-amber-50' : 'border-slate-200'
              }`}
            >
              <option value="">— Не выбрана —</option>
              {subcategoryIncompatible && subcategoryLabel && (
                <option value={subcategoryId || '__incompatible__'}>
                  ⚠ {subcategoryLabel} (несовместима)
                </option>
              )}
              {subcategoryOptions.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">Подгруппа</label>
              <div className="flex items-center gap-2">
                {(subgroupId || subgroupLabel.trim()) && !subgroupCleared && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubgroupId('');
                      setSubgroupLabel('');
                      setSubgroupCleared(true);
                      setError(null);
                    }}
                    className="text-[11px] text-amber-700 hover:underline font-medium"
                  >
                    Очистить
                  </button>
                )}
                {subcategoryId && !subcategoryCleared && !subcategoryIncompatible && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingLevel('subgroup');
                      setNewNodeName('');
                    }}
                    className="text-[11px] text-emerald-700 hover:underline font-medium"
                  >
                    + Добавить
                  </button>
                )}
              </div>
            </div>
            <select
              value={subgroupCleared ? '' : subgroupId}
              disabled={taxonomyLoading || (!subcategoryId && !subgroupIncompatible)}
              onChange={(e) => {
                const nextId = e.target.value;
                if (!nextId) {
                  setSubgroupId('');
                  setSubgroupLabel('');
                  setSubgroupCleared(Boolean(product?.subgroupId || product?.subgroup.trim()));
                } else {
                  const matched = subgroupOptions.find((n) => n.id === nextId);
                  setSubgroupId(nextId);
                  setSubgroupLabel(matched?.name ?? '');
                  setSubgroupCleared(false);
                }
                setError(null);
              }}
              className={`w-full px-3 py-2 text-sm border rounded-lg bg-white text-slate-900 ${
                subgroupIncompatible ? 'border-amber-400 bg-amber-50' : 'border-slate-200'
              }`}
            >
              <option value="">— Не выбрана —</option>
              {subgroupIncompatible && subgroupLabel && (
                <option value={subgroupId || '__incompatible__'}>
                  ⚠ {subgroupLabel} (несовместима)
                </option>
              )}
              {subgroupOptions.map((sg) => (
                <option key={sg.id} value={sg.id}>
                  {sg.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Мин. остаток (порог)
            </label>
            <input
              type="number"
              min={0}
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
            />
          </div>
        </div>

        {(subcategoryIncompatible || subgroupIncompatible) && (
          <div className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900">
            Выбранный родительский раздел несовместим с текущей классификацией. Выберите допустимое значение или нажмите «Очистить» — молчаливое удаление запрещено.
          </div>
        )}

        {addingLevel && (
          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 space-y-2">
            <div className="text-xs font-medium text-emerald-900">
              Новый элемент справочника (
              {addingLevel === 'category'
                ? 'Категория'
                : addingLevel === 'subcategory'
                  ? `Подкатегория в «${categoryLabel}»`
                  : `Подгруппа в «${subcategoryLabel}»`}
              )
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newNodeName}
                onChange={(e) => setNewNodeName(e.target.value)}
                placeholder="Введите название узла..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-emerald-300 rounded-lg bg-white text-slate-900"
              />
              <button
                type="button"
                disabled={addingNodeBusy || !newNodeName.trim()}
                onClick={() => void handleQuickAddTaxonomyNode()}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium disabled:opacity-50"
              >
                Создать
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingLevel(null);
                  setNewNodeName('');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
              >
                Отмена
              </button>
            </div>
          </div>
        )}

        <div>
          <div className="text-xs font-medium text-slate-700 mb-2">
            Категории цен в USD (курс {fx.usdToRub.toFixed(2)} ₽)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {priceFields.map((pf) => {
              const numVal = parseOrNull(pf.value);
              return (
                <div key={pf.label}>
                  <label className="block text-[11px] text-slate-500 mb-1">{pf.label}</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={pf.value}
                    onChange={(e) => pf.setter(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
                  />
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    {formatRub(numVal, fx.usdToRub)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {isNew && (
          <div>
            <div className="text-xs font-medium text-slate-700 mb-2">
              Начальные остатки по складам (шт.)
            </div>
            <div
              className="grid gap-2.5"
              style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, warehouses.length))}, minmax(0, 1fr))` }}
            >
              {warehouses.map((w) => (
                <div key={w.id}>
                  <label className="block text-[11px] text-slate-500 mb-1">{w.shortName}</label>
                  <input
                    type="number"
                    min={0}
                    value={initialStockByWarehouse[w.id] ?? '0'}
                    onChange={(e) =>
                      setInitialStockByWarehouse((prev) => ({ ...prev, [w.id]: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <div className="text-xs font-medium text-red-700">{error}</div>}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Сохранение...' : isNew ? 'Создать позицию' : 'Сохранить изменения'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* 5. Password-Verified Account Switcher Modal */
export function AccountSwitchModal({
  accountOptions,
  currentMemberId,
  onClose,
  onSwitchAccount,
}: {
  accountOptions: PublicAccountHint[];
  currentMemberId: string;
  onClose: () => void;
  onSwitchAccount: (params: {
    memberId?: string;
    login?: string;
    password: string;
  }) => Promise<void>;
}) {
  const initialSelected =
    accountOptions.find((m) => m.id !== currentMemberId) ?? accountOptions[0] ?? null;

  const [loginMode, setLoginMode] = useState<'select' | 'manual'>('select');
  const [selectedMemberId, setSelectedMemberId] = useState<string>(initialSelected?.id ?? '');
  const [manualLogin, setManualLogin] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const selectedMember = accountOptions.find((m) => m.id === selectedMemberId) ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);
    if (!password) {
      setError('Введите пароль учётной записи');
      return;
    }
    if (loginMode === 'manual' && !manualLogin.trim()) {
      setError('Введите логин сотрудника');
      return;
    }
    if (loginMode === 'select' && !selectedMemberId) {
      setError('Выберите учётную запись');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSwitchAccount(
        loginMode === 'manual'
          ? { login: manualLogin.trim(), password }
          : { memberId: selectedMemberId, password },
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить вход');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Смена учётной записи"
      subtitle="Переключение между профилями всегда подтверждается паролем выбранной учётной записи"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">
            {loginMode === 'select' ? 'Активные сотрудники' : 'Вход по логину'}
          </span>
          <button
            type="button"
            onClick={() => {
              setLoginMode((m) => (m === 'select' ? 'manual' : 'select'));
              setError(null);
            }}
            className="text-xs text-[#0F4C81] hover:underline font-medium"
          >
            {loginMode === 'select' ? 'Ввести логин вручную' : 'Выбрать из списка'}
          </button>
        </div>

        {loginMode === 'select' ? (
          <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
            {accountOptions.map((member) => {
              const active = selectedMemberId === member.id;
              const isCurrent = member.id === currentMemberId;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setSelectedMemberId(member.id);
                    setPassword('');
                    setError(null);
                  }}
                  className={`w-full p-3 rounded-lg border text-left transition-colors ${
                    active ? 'border-[#0F4C81] bg-slate-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {member.name}
                      {isCurrent ? ' (текущий)' : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Логин</label>
            <input
              type="text"
              required
              value={manualLogin}
              onChange={(e) => setManualLogin(e.target.value)}
              placeholder="Например: director или manager1"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Пароль{loginMode === 'select' && selectedMember ? ` для «${selectedMember.name}»` : ''}
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Введите пароль выбранного профиля"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        {error && <div className="text-xs font-medium text-red-700">{error}</div>}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Проверка...'
              : `Войти${loginMode === 'select' && selectedMember ? ` как ${selectedMember.name}` : ''}`}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
