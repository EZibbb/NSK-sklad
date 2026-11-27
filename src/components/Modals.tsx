import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  WAREHOUSES,
  type FxRateInfo,
  type PriceTierKey,
  type Product,
  type ProductPricesUsd,
  type RoleId,
  type TeamMember,
  type WarehouseId,
} from '../../shared/types.ts';
import { PRICE_TIER_LABELS, formatRub, formatUsd } from '../api.ts';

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
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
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
  initialProduct,
  initialWarehouse,
  fx,
  onClose,
  onSubmit,
}: {
  products: Product[];
  initialProduct: Product | null;
  initialWarehouse?: WarehouseId;
  fx: FxRateInfo;
  onClose: () => void;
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
    () =>
      products.filter((p) => {
        const totalAvail =
          Math.max(0, p.warehouses.msk.stock - p.warehouses.msk.reserve) +
          Math.max(0, p.warehouses.spb.stock - p.warehouses.spb.reserve) +
          Math.max(0, p.warehouses.rov.stock - p.warehouses.rov.reserve);
        return totalAvail > 0;
      }),
    [products],
  );

  const [productId, setProductId] = useState<string>(
    initialProduct?.id ?? availableProducts[0]?.id ?? '',
  );
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId],
  );

  const getFirstWarehouseWithStock = (prod: Product | null): WarehouseId => {
    if (!prod) return 'msk';
    for (const w of WAREHOUSES) {
      if (prod.warehouses[w.id].stock - prod.warehouses[w.id].reserve > 0) return w.id;
    }
    return 'msk';
  };

  const [warehouseId, setWarehouseId] = useState<WarehouseId>(
    initialWarehouse ?? getFirstWarehouseWithStock(initialProduct ?? availableProducts[0] ?? null),
  );
  const [quantity, setQuantity] = useState<string>('1');
  const [priceTier, setPriceTier] = useState<PriceTierKey>('wholesale');
  const [clientName, setClientName] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxAvail = selectedProduct
    ? Math.max(
        0,
        selectedProduct.warehouses[warehouseId].stock -
          selectedProduct.warehouses[warehouseId].reserve,
      )
    : 0;

  const qtyNum = Math.max(0, Math.round(Number(quantity) || 0));
  const unitPriceUsd = selectedProduct?.pricesUsd[priceTier] ?? null;
  const totalUsd = unitPriceUsd !== null ? unitPriceUsd * qtyNum : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) {
      setError('Выберите позицию');
      return;
    }
    if (qtyNum <= 0 || qtyNum > maxAvail) {
      setError(`Укажите количество от 1 до ${maxAvail}`);
      return;
    }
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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка постановки в резерв');
    } finally {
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
              setWarehouseId(getFirstWarehouseWithStock(nextProd));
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
              {WAREHOUSES.map((w) => {
                const avail = selectedProduct
                  ? Math.max(
                      0,
                      selectedProduct.warehouses[w.id].stock -
                        selectedProduct.warehouses[w.id].reserve,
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
            disabled={submitting || maxAvail <= 0}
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
  initialProduct,
  initialFromWarehouse,
  onClose,
  onSubmit,
}: {
  products: Product[];
  initialProduct: Product | null;
  initialFromWarehouse?: WarehouseId;
  onClose: () => void;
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
    () =>
      products.filter((p) => {
        const totalAvail =
          Math.max(0, p.warehouses.msk.stock - p.warehouses.msk.reserve) +
          Math.max(0, p.warehouses.spb.stock - p.warehouses.spb.reserve) +
          Math.max(0, p.warehouses.rov.stock - p.warehouses.rov.reserve);
        return totalAvail > 0;
      }),
    [products],
  );

  const [productId, setProductId] = useState<string>(
    initialProduct?.id ?? availableProducts[0]?.id ?? '',
  );
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId],
  );

  const pickBestSource = (prod: Product | null): WarehouseId => {
    if (!prod) return 'msk';
    for (const w of WAREHOUSES) {
      if (prod.warehouses[w.id].stock - prod.warehouses[w.id].reserve > 0) return w.id;
    }
    return 'msk';
  };

  const initSource = initialFromWarehouse ?? pickBestSource(initialProduct ?? availableProducts[0] ?? null);
  const [fromWarehouse, setFromWarehouse] = useState<WarehouseId>(initSource);
  const [toWarehouse, setToWarehouse] = useState<WarehouseId>(initSource === 'msk' ? 'spb' : 'msk');
  const [quantity, setQuantity] = useState<string>('1');
  const [comment, setComment] = useState<string>('');
  const [instantReceive, setInstantReceive] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxAvail = selectedProduct
    ? Math.max(
        0,
        selectedProduct.warehouses[fromWarehouse].stock -
          selectedProduct.warehouses[fromWarehouse].reserve,
      )
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка создания перемещения');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Перемещение между складами"
      subtitle="Перевод остатков между складами Москва, Санкт-Петербург и Ростов-на-Дону"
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
              const src = pickBestSource(nextProd);
              setFromWarehouse(src);
              if (toWarehouse === src) {
                setToWarehouse(src === 'msk' ? 'spb' : 'msk');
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
                  setToWarehouse(nextFrom === 'msk' ? 'spb' : 'msk');
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            >
              {WAREHOUSES.map((w) => {
                const avail = selectedProduct
                  ? Math.max(
                      0,
                      selectedProduct.warehouses[w.id].stock -
                        selectedProduct.warehouses[w.id].reserve,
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
              {WAREHOUSES.map((w) => (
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
            disabled={submitting || maxAvail <= 0}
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
  initialWarehouse,
  onClose,
  onSubmit,
}: {
  product: Product;
  initialWarehouse?: WarehouseId;
  onClose: () => void;
  onSubmit: (payload: {
    productId: string;
    warehouseId: WarehouseId;
    mode: 'in' | 'out';
    quantity: number;
    comment: string;
  }) => Promise<void>;
}) {
  const [warehouseId, setWarehouseId] = useState<WarehouseId>(initialWarehouse ?? 'msk');
  const [mode, setMode] = useState<'in' | 'out'>('in');
  const [quantity, setQuantity] = useState<string>('10');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bucket = product.warehouses[warehouseId];
  const free = Math.max(0, bucket.stock - bucket.reserve);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Math.round(Number(quantity) || 0);
    if (qtyNum <= 0) {
      setError('Количество должно быть больше нуля');
      return;
    }
    if (mode === 'out' && qtyNum > free) {
      setError(`Нельзя списать больше свободного остатка (${free} шт.)`);
      return;
    }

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
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка корректировки остатка');
    } finally {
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
            {WAREHOUSES.map((w) => {
              const b = product.warehouses[w.id];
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
  fx,
  categories,
  onClose,
  onSaveExisting,
  onCreateNew,
}: {
  product: Product | null;
  fx: FxRateInfo;
  categories: string[];
  onClose: () => void;
  onSaveExisting: (
    productId: string,
    payload: {
      sku: string;
      name: string;
      category: string;
      subcategory: string;
      pricesUsd: ProductPricesUsd;
    },
  ) => Promise<void>;
  onCreateNew: (payload: {
    sku: string;
    name: string;
    category: string;
    subcategory: string;
    pricesUsd: ProductPricesUsd;
    initialStock: Record<WarehouseId, number>;
  }) => Promise<void>;
}) {
  const isNew = product === null;
  const [sku, setSku] = useState(product?.sku ?? '');
  const [name, setName] = useState(product?.name ?? '');
  const [category, setCategory] = useState(product?.category ?? categories[0] ?? 'Трансиверы');
  const [subcategory, setSubcategory] = useState(product?.subcategory ?? '');

  const [stop, setStop] = useState(product?.pricesUsd.stop !== null && product?.pricesUsd.stop !== undefined ? String(product.pricesUsd.stop) : '');
  const [partner, setPartner] = useState(product?.pricesUsd.partner !== null && product?.pricesUsd.partner !== undefined ? String(product.pricesUsd.partner) : '');
  const [wholesale, setWholesale] = useState(product?.pricesUsd.wholesale !== null && product?.pricesUsd.wholesale !== undefined ? String(product.pricesUsd.wholesale) : '');
  const [retail, setRetail] = useState(product?.pricesUsd.retail !== null && product?.pricesUsd.retail !== undefined ? String(product.pricesUsd.retail) : '');
  const [site, setSite] = useState(product?.pricesUsd.site !== null && product?.pricesUsd.site !== undefined ? String(product.pricesUsd.site) : '');

  const [mskInit, setMskInit] = useState('0');
  const [spbInit, setSpbInit] = useState('0');
  const [rovInit, setRovInit] = useState('0');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parseOrNull = (val: string): number | null => {
    const clean = val.trim().replace(',', '.');
    if (!clean) return null;
    const num = Number(clean);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) {
      setError('Укажите артикул и наименование');
      return;
    }

    const pricesUsd: ProductPricesUsd = {
      stop: parseOrNull(stop),
      partner: parseOrNull(partner),
      wholesale: parseOrNull(wholesale),
      retail: parseOrNull(retail),
      site: parseOrNull(site),
    };

    setSubmitting(true);
    setError(null);
    try {
      if (isNew) {
        await onCreateNew({
          sku: sku.trim(),
          name: name.trim(),
          category: category.trim() || 'Трансиверы',
          subcategory: subcategory.trim(),
          pricesUsd,
          initialStock: {
            msk: Math.max(0, Math.round(Number(mskInit) || 0)),
            spb: Math.max(0, Math.round(Number(spbInit) || 0)),
            rov: Math.max(0, Math.round(Number(rovInit) || 0)),
          },
        });
      } else {
        await onSaveExisting(product.id, {
          sku: sku.trim(),
          name: name.trim(),
          category: category.trim() || 'Трансиверы',
          subcategory: subcategory.trim(),
          pricesUsd,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Категория</label>
            <input
              type="text"
              list="catalog-categories-list"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            />
            <datalist id="catalog-categories-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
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

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Подкатегория</label>
          <input
            type="text"
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            placeholder="Например: Одноволоконные 1,25"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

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
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Москва</label>
                <input
                  type="number"
                  min={0}
                  value={mskInit}
                  onChange={(e) => setMskInit(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Питер</label>
                <input
                  type="number"
                  min={0}
                  value={spbInit}
                  onChange={(e) => setSpbInit(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Ростов</label>
                <input
                  type="number"
                  min={0}
                  value={rovInit}
                  onChange={(e) => setRovInit(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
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

/* 5. Role / Team Member Switcher Modal */
export function RoleSwitchModal({
  teamMembers,
  currentMemberId,
  currentRole,
  currentName,
  adminPasscodeRequired,
  onClose,
  onSwitchMember,
}: {
  teamMembers: TeamMember[];
  currentMemberId: string;
  currentRole: RoleId;
  currentName: string;
  adminPasscodeRequired: boolean;
  onClose: () => void;
  onSwitchMember: (params: {
    memberId?: string;
    role: RoleId;
    userName: string;
    passcode?: string;
  }) => Promise<void>;
}) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>(currentMemberId);
  const [selectedRole, setSelectedRole] = useState<RoleId>(currentRole);
  const [userName, setUserName] = useState<string>(currentName);
  const [passcode, setPasscode] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedMember = teamMembers.find((m) => m.id === selectedMemberId) ?? null;
  const needsPasscode =
    Boolean(selectedMember?.hasPin) || (selectedRole === 'admin' && adminPasscodeRequired);

  const handleSelectMember = (member: TeamMember) => {
    setSelectedMemberId(member.id);
    setSelectedRole(member.role);
    setUserName(member.name);
    setPasscode('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSwitchMember({
        memberId: selectedMember?.id,
        role: selectedRole,
        userName,
        passcode: passcode || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось переключить профиль');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Вход сотрудника и выбор роли"
      subtitle="Выберите профиль команды; права проверяются на сервере при каждом действии"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
          {teamMembers.map((member) => {
            const def = ROLE_DEFINITIONS[member.role];
            const active = selectedMemberId === member.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => handleSelectMember(member)}
                className={`w-full p-3 rounded-lg border text-left transition-colors ${
                  active
                    ? 'border-[#0F4C81] bg-slate-50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{member.name}</span>
                  <span className="text-xs text-slate-500">
                    {def.title}
                    {member.hasPin ? ' · с ПИН-кодом' : ''}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {member.title} — {def.summary}
                </p>
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Отображаемое имя (для журнала)
          </label>
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          />
        </div>

        {needsPasscode && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {selectedMember?.hasPin ? 'ПИН-код сотрудника' : 'Пароль администратора'}
            </label>
            <input
              type="password"
              required
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Введите код доступа"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
            />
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
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Вход...' : `Войти как ${userName || ROLE_DEFINITIONS[selectedRole].title}`}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
