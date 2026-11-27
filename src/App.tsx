import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  Menu,
  X,
} from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  type CurrencyMode,
  type Product,
  type RoleId,
  type RolePermissions,
  type WarehouseId,
  type WarehouseStateSnapshot,
} from '../shared/types.ts';
import { api, setSessionToken } from './api.ts';
import { AuditView } from './components/AuditView.tsx';
import { CatalogView, type WarehouseFilter } from './components/CatalogView.tsx';
import {
  ProductEditModal,
  ReserveModal,
  RoleSwitchModal,
  StockAdjustModal,
  TransferModal,
} from './components/Modals.tsx';
import { ReservesView } from './components/ReservesView.tsx';
import { SettingsImportView } from './components/SettingsImportView.tsx';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { TransfersView } from './components/TransfersView.tsx';

const SECTION_TITLES: Record<NavSection, string> = {
  catalog: 'Каталог и остатки',
  transfers: 'Перемещения между складами',
  reserves: 'Резервы под заказы',
  audit: 'Журнал движения и аудита',
  settings: 'Курс валют и импорт CSV',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('catalog');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [memberId, setMemberId] = useState<string>('usr-manager-1');
  const [role, setRole] = useState<RoleId>('manager');
  const [userName, setUserName] = useState<string>('Менеджер 1');
  const [permissions, setPermissions] = useState<RolePermissions>(
    ROLE_DEFINITIONS.manager.permissions,
  );
  const [adminPasscodeRequired, setAdminPasscodeRequired] = useState(false);

  const [snapshot, setSnapshot] = useState<WarehouseStateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [currencyMode, setCurrencyMode] = useState<CurrencyMode>('USD');
  const [warehouseFilter, setWarehouseFilter] = useState<WarehouseFilter>('all');
  const [refreshingFx, setRefreshingFx] = useState(false);

  // Active modals
  const [reserveModal, setReserveModal] = useState<{
    product: Product | null;
    warehouse?: WarehouseId;
  } | null>(null);
  const [transferModal, setTransferModal] = useState<{
    product: Product | null;
    fromWarehouse?: WarehouseId;
  } | null>(null);
  const [adjustModal, setAdjustModal] = useState<{
    product: Product;
    warehouse?: WarehouseId;
  } | null>(null);
  const [editProductModal, setEditProductModal] = useState<{
    product: Product | null;
  } | null>(null);
  const [roleModalOpen, setRoleModalOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadSnapshot = useCallback(async () => {
    const data = await api.getState();
    setSnapshot(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      setLoading(true);
      setError(null);
      try {
        const session = await api.createSession({ memberId: 'usr-manager-1', role: 'manager' });
        if (cancelled) return;
        setSessionToken(session.token);
        setMemberId(session.memberId);
        setRole(session.role);
        setUserName(session.userName);
        setPermissions(session.permissions);
        setAdminPasscodeRequired(session.adminPasscodeRequired);

        const data = await api.getState();
        if (cancelled) return;
        setSnapshot(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Не удалось подключиться к серверу');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSwitchMember = async (params: {
    memberId?: string;
    role: RoleId;
    userName: string;
    passcode?: string;
  }) => {
    const session = await api.createSession(params);
    setSessionToken(session.token);
    setMemberId(session.memberId);
    setRole(session.role);
    setUserName(session.userName);
    setPermissions(session.permissions);
    setAdminPasscodeRequired(session.adminPasscodeRequired);
    await loadSnapshot();
    showToast(`Вход выполнен: ${session.userName} (${ROLE_DEFINITIONS[session.role].title})`);
  };

  const handleRefreshFx = async () => {
    setRefreshingFx(true);
    try {
      const fx = await api.refreshFx(true);
      setSnapshot((prev) => (prev ? { ...prev, fx } : prev));
      showToast(`Курс обновлён: 1 $ = ${fx.usdToRub.toFixed(2)} ₽`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Не удалось обновить курс');
    } finally {
      setRefreshingFx(false);
    }
  };

  const categories = useMemo(() => {
    if (!snapshot) return [];
    return Array.from(new Set(snapshot.products.map((p) => p.category).filter(Boolean)));
  }, [snapshot]);

  // Активные склады из справочника БД — колонки таблиц и фильтры строятся по ним
  const activeWarehouses = useMemo(
    () => snapshot?.warehouses.filter((w) => w.isActive) ?? [],
    [snapshot],
  );

  // Если активный фильтр указывает на архивированный склад — возвращаемся к «Все склады»
  useEffect(() => {
    if (
      warehouseFilter !== 'all' &&
      snapshot &&
      !snapshot.warehouses.some((w) => w.id === warehouseFilter && w.isActive)
    ) {
      setWarehouseFilter('all');
    }
  }, [snapshot, warehouseFilter]);

  const counts = useMemo(() => {
    if (!snapshot) {
      return { products: 0, inTransit: 0, activeReserves: 0, ledger: 0 };
    }
    return {
      products: snapshot.products.length,
      inTransit: snapshot.transfers.filter((t) => t.status === 'in_transit').length,
      activeReserves: snapshot.reservations.filter((r) => r.status === 'active').length,
      ledger: snapshot.ledger.length,
    };
  }, [snapshot]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeSection={activeSection}
          onNavigate={setActiveSection}
          currentRole={role}
          userName={userName}
          warehouses={activeWarehouses}
          onOpenRoleSwitcher={() => setRoleModalOpen(true)}
          counts={counts}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="relative z-10">
            <Sidebar
              activeSection={activeSection}
              onNavigate={(sec) => {
                setActiveSection(sec);
                setMobileMenuOpen(false);
              }}
              currentRole={role}
              userName={userName}
              warehouses={activeWarehouses}
              onOpenRoleSwitcher={() => {
                setMobileMenuOpen(false);
                setRoleModalOpen(true);
              }}
              counts={counts}
            />
          </div>
          <button
            type="button"
            aria-label="Закрыть меню"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-900/40"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: 3 zones */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
          {/* Zone 1: Single-line breadcrumb / title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть навигацию"
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-base font-semibold text-slate-900 truncate whitespace-nowrap">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          {/* Zone 2: Concise single-line warehouse navigation links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            aria-label="Быстрый выбор склада"
          >
            {[
              { id: 'all' as WarehouseFilter, label: 'Все склады' },
              ...activeWarehouses.map((w) => ({ id: w.id as WarehouseFilter, label: w.shortName })),
            ].map((wh) => (
              <button
                key={wh.id}
                type="button"
                onClick={() => {
                  setWarehouseFilter(wh.id);
                  if (activeSection !== 'catalog') setActiveSection('catalog');
                }}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                  warehouseFilter === wh.id && activeSection === 'catalog'
                    ? 'text-slate-900 border-[#0F4C81]'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {wh.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex items-center gap-3 shrink-0">
            {permissions.canTransfer ? (
              <button
                type="button"
                onClick={() => setTransferModal({ product: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Перемещение</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setReserveModal({ product: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] transition-colors whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Новый резерв</span>
              </button>
            )}
          </div>
        </header>

        {/* Content Viewport */}
        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-20 bg-white border border-slate-200 rounded-lg animate-pulse"
                  />
                ))}
              </div>
              <div className="h-96 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : error || !snapshot ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
              <div className="text-sm font-semibold text-red-700">
                {error ?? 'Не удалось загрузить данные склада'}
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium"
              >
                Повторить загрузку
              </button>
            </div>
          ) : (
            <>
              {activeSection === 'catalog' && (
                <CatalogView
                  products={snapshot.products}
                  warehouses={activeWarehouses}
                  fx={snapshot.fx}
                  currencyMode={currencyMode}
                  onChangeCurrencyMode={setCurrencyMode}
                  onRefreshFx={handleRefreshFx}
                  refreshingFx={refreshingFx}
                  warehouseFilter={warehouseFilter}
                  onChangeWarehouseFilter={setWarehouseFilter}
                  permissions={permissions}
                  onOpenReserve={(product, warehouse) => setReserveModal({ product, warehouse })}
                  onOpenTransfer={(product, fromWarehouse) =>
                    setTransferModal({ product, fromWarehouse })
                  }
                  onOpenAdjustStock={(product, warehouse) =>
                    setAdjustModal({ product, warehouse })
                  }
                  onOpenEditProduct={(product) => setEditProductModal({ product })}
                  onOpenCreateProduct={() => setEditProductModal({ product: null })}
                />
              )}

              {activeSection === 'transfers' && (
                <TransfersView
                  transfers={snapshot.transfers}
                  warehouses={snapshot.warehouses}
                  permissions={permissions}
                  onOpenNewTransfer={() => setTransferModal({ product: null })}
                  onReceiveTransfer={async (id) => {
                    await api.receiveTransfer(id);
                    await loadSnapshot();
                    showToast('Перемещение принято на склад');
                  }}
                  onCancelTransfer={async (id) => {
                    await api.cancelTransfer(id);
                    await loadSnapshot();
                    showToast('Перемещение отменено, остаток возвращён');
                  }}
                />
              )}

              {activeSection === 'reserves' && (
                <ReservesView
                  reservations={snapshot.reservations}
                  products={snapshot.products}
                  warehouses={snapshot.warehouses}
                  fx={snapshot.fx}
                  currencyMode={currencyMode}
                  permissions={permissions}
                  onOpenNewReserve={() => setReserveModal({ product: null })}
                  onReleaseReserve={async (id) => {
                    await api.releaseReserve(id);
                    await loadSnapshot();
                    showToast('Резерв снят, товар возвращён в свободный остаток');
                  }}
                  onFulfillReserve={async (id) => {
                    await api.fulfillReserve(id);
                    await loadSnapshot();
                    showToast('Резерв отгружен со склада');
                  }}
                />
              )}

              {activeSection === 'audit' && (
                <AuditView ledger={snapshot.ledger} warehouses={snapshot.warehouses} />
              )}

              {activeSection === 'settings' && (
                <SettingsImportView
                  fx={snapshot.fx}
                  permissions={permissions}
                  currentRole={role}
                  teamMembers={snapshot.teamMembers}
                  onRefreshFx={handleRefreshFx}
                  refreshingFx={refreshingFx}
                  onUpdateFx={async (manualOverride, markupPercent) => {
                    await api.updateFxSettings(manualOverride, markupPercent);
                    await loadSnapshot();
                    showToast('Параметры курса USD/RUB обновлены');
                  }}
                  onExportCsv={async () => {
                    await api.downloadExportCsv();
                    showToast('Выгрузка CSV сформирована');
                  }}
                  onImportCsv={async (csvText, mode) => {
                    const res = await api.importCsv(csvText, mode);
                    await loadSnapshot();
                    showToast('Прайс-лист CSV успешно импортирован');
                    return res;
                  }}
                  onAddTeamMember={async (payload) => {
                    await api.addTeamMember(payload);
                    await loadSnapshot();
                    showToast(`Сотрудник «${payload.name}» добавлен`);
                  }}
                  onRemoveTeamMember={async (id) => {
                    await api.removeTeamMember(id);
                    await loadSnapshot();
                    showToast('Сотрудник удалён');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {snapshot && reserveModal && (
        <ReserveModal
          products={snapshot.products}
          warehouses={activeWarehouses}
          initialProduct={reserveModal.product}
          initialWarehouse={reserveModal.warehouse}
          fx={snapshot.fx}
          onClose={() => setReserveModal(null)}
          onSubmit={async (payload) => {
            await api.createReserve(payload);
            await loadSnapshot();
            showToast('Позиция поставлена в резерв');
          }}
        />
      )}

      {snapshot && transferModal && (
        <TransferModal
          products={snapshot.products}
          warehouses={activeWarehouses}
          initialProduct={transferModal.product}
          initialFromWarehouse={transferModal.fromWarehouse}
          onClose={() => setTransferModal(null)}
          onSubmit={async (payload) => {
            await api.createTransfer(payload);
            await loadSnapshot();
            showToast(
              payload.instantReceive
                ? 'Товар перемещён на склад назначения'
                : 'Перемещение отправлено в транзит',
            );
          }}
        />
      )}

      {snapshot && adjustModal && (
        <StockAdjustModal
          product={adjustModal.product}
          warehouses={activeWarehouses}
          initialWarehouse={adjustModal.warehouse}
          onClose={() => setAdjustModal(null)}
          onSubmit={async (payload) => {
            await api.adjustStock(payload);
            await loadSnapshot();
            showToast('Остаток на складе обновлён');
          }}
        />
      )}

      {snapshot && editProductModal && (
        <ProductEditModal
          product={editProductModal.product}
          warehouses={activeWarehouses}
          fx={snapshot.fx}
          categories={categories}
          onClose={() => setEditProductModal(null)}
          onSaveExisting={async (productId, payload) => {
            await api.updateProduct(productId, payload);
            await loadSnapshot();
            showToast('Карточка товара и цены обновлены');
          }}
          onCreateNew={async (payload) => {
            await api.createProduct(payload);
            await loadSnapshot();
            showToast('Новая позиция добавлена в каталог');
          }}
        />
      )}

      {roleModalOpen && snapshot && (
        <RoleSwitchModal
          teamMembers={snapshot.teamMembers}
          currentMemberId={memberId}
          currentRole={role}
          currentName={userName}
          adminPasscodeRequired={adminPasscodeRequired}
          onClose={() => setRoleModalOpen(false)}
          onSwitchMember={handleSwitchMember}
        />
      )}

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
