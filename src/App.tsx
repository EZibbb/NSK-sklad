import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  LogOut,
  Menu,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  type AuthSessionResponse,
  type CsvDistributionStrategy,
  type CurrencyMode,
  type FxRateInfo,
  type Product,
  type PublicAccountHint,
  type RoleId,
  type RolePermissions,
  type WarehouseId,
  type WarehouseStateSnapshot,
} from '../shared/types.ts';
import {
  advanceSessionGeneration,
  api,
  getSessionGeneration,
  isSessionGenerationCurrent,
  isStaleSessionRequestError,
  setSessionToken,
  setUnauthorizedHandler,
} from './api.ts';
import { AdminControlView } from './components/AdminControlView.tsx';
import { AuditView } from './components/AuditView.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { CatalogView, type WarehouseFilter } from './components/CatalogView.tsx';
import {
  AccountSwitchModal,
  ProductEditModal,
  ReserveModal,
  StockAdjustModal,
  TransferModal,
} from './components/Modals.tsx';
import { ReservesView } from './components/ReservesView.tsx';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { TransfersView } from './components/TransfersView.tsx';

const SECTION_TITLES: Record<NavSection, string> = {
  catalog: 'Каталог и остатки',
  transfers: 'Перемещения между складами',
  reserves: 'Резервы под заказы',
  audit: 'Журнал движения и аудита',
  admin: 'Настройки управления',
};

export default function App() {
  const snapshotRequestOrderRef = useRef(0);
  const [activeSection, setActiveSection] = useState<NavSection>('catalog');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth gate & session state
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [authAccounts, setAuthAccounts] = useState<PublicAccountHint[]>([]);
  const [setupAccounts, setSetupAccounts] = useState<PublicAccountHint[]>([]);

  const [memberId, setMemberId] = useState<string>('');
  const [role, setRole] = useState<RoleId>('manager');
  const [userName, setUserName] = useState<string>('');
  const [permissions, setPermissions] = useState<RolePermissions>(
    ROLE_DEFINITIONS.manager.permissions,
  );
  const [impersonatedBy, setImpersonatedBy] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<WarehouseStateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastSequenceRef = useRef(0);

  const [currencyMode, setCurrencyMode] = useState<CurrencyMode>('USD');
  const [warehouseFilter, setWarehouseFilter] = useState<WarehouseFilter>('all');
  const [refreshingFx, setRefreshingFx] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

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
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    const id = ++toastSequenceRef.current;
    const generation = getSessionGeneration();
    setToast({ id, message: msg });
    toastTimerRef.current = setTimeout(() => {
      if (isSessionGenerationCurrent(generation)) {
        setToast((current) => (current?.id === id ? null : current));
      }
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
  }, []);

  const applyAuthenticatedSession = useCallback((session: AuthSessionResponse): number => {
    const generation = advanceSessionGeneration();
    setSessionToken(session.token ?? null);
    setMemberId(session.memberId);
    setRole(session.role);
    setUserName(session.userName);
    setPermissions(session.permissions);
    setImpersonatedBy(session.impersonatedBy);
    setAuthenticated(true);
    setSnapshot(null);
    setLoading(true);
    setError(null);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = null;
    setToast(null);
    setActiveSection('catalog');
    setMobileMenuOpen(false);
    setCurrencyMode('USD');
    setWarehouseFilter('all');
    setRefreshingFx(false);
    setExportingCsv(false);
    setReserveModal(null);
    setTransferModal(null);
    setAdjustModal(null);
    setEditProductModal(null);
    setAccountModalOpen(false);
    return generation;
  }, []);

  const resetToAuthGate = useCallback(async () => {
    const generation = advanceSessionGeneration();
    setSessionToken(null);
    setAuthenticated(false);
    setMemberId('');
    setRole('manager');
    setUserName('');
    setPermissions(ROLE_DEFINITIONS.manager.permissions);
    setImpersonatedBy(null);
    setSnapshot(null);
    setActiveSection('catalog');
    setMobileMenuOpen(false);
    setCurrencyMode('USD');
    setWarehouseFilter('all');
    setRefreshingFx(false);
    setExportingCsv(false);
    setReserveModal(null);
    setTransferModal(null);
    setAdjustModal(null);
    setEditProductModal(null);
    setAccountModalOpen(false);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = null;
    setToast(null);
    setError(null);
    setAuthAccounts([]);
    setSetupAccounts([]);
    setNeedsInitialSetup(false);
    setLoading(true);

    const boot = await api.getAuthBootstrap().catch(() => null);
    if (!isSessionGenerationCurrent(generation)) return;
    if (boot) {
      setNeedsInitialSetup(boot.needsInitialSetup);
      setAuthAccounts(boot.accounts);
      setSetupAccounts(boot.setupAccounts);
    }
    setAuthChecked(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void resetToAuthGate();
    });
    return () => setUnauthorizedHandler(null);
  }, [resetToAuthGate]);

  const loadSnapshot = useCallback(async (expectedGeneration = getSessionGeneration()) => {
    if (!isSessionGenerationCurrent(expectedGeneration)) return false;
    const requestOrder = ++snapshotRequestOrderRef.current;
    setLoading(true);
    try {
      const data = await api.getState();
      if (!isSessionGenerationCurrent(expectedGeneration) || requestOrder !== snapshotRequestOrderRef.current) return false;
      const normalized: WarehouseStateSnapshot = 'role' in data && data.role === 'storekeeper'
        ? {
            products: data.products.map((product) => ({
              ...product,
              warehouses: product.warehouses as Product['warehouses'],
              pricesUsd: { stop: null, partner: null, wholesale: null, retail: null, site: null },
            })),
            transfers: data.transfers.map((transfer) => ({
              ...transfer,
              comment: '',
              createdBy: '',
              createdByRole: 'storekeeper',
              completedBy: null,
            })),
            reservations: data.reservations.map((reservation) => ({
              ...reservation,
              clientName: '',
              priceTier: 'wholesale',
              comment: '',
              createdBy: '',
              createdByRole: 'storekeeper',
            })),
            ledgerCount: 0,
            fx: {
              usdToRub: 0,
              cbrRate: 0,
              markupPercent: 0,
              manualOverride: null,
              source: 'not-available',
              updatedAt: '',
              cbrDate: '',
            } satisfies FxRateInfo,
            warehouses: data.warehouses.map((warehouse, index) => ({
              ...warehouse,
              address: '',
              sortOrder: index,
            })),
            accountOptions: [],
            teamMembers: [],
          }
        : data as WarehouseStateSnapshot;
      setSnapshot(normalized);
      setError(null);
      setLoading(false);
      return true;
    } catch (err) {
      if (isSessionGenerationCurrent(expectedGeneration) && requestOrder !== snapshotRequestOrderRef.current) return false;
      if (isSessionGenerationCurrent(expectedGeneration)) {
        setLoading(false);
        if (!isStaleSessionRequestError(err)) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить данные склада');
        }
      }
      throw err;
    }
  }, []);


  const reloadSnapshotForGeneration = useCallback(async (generation: number) => {
    if (!isSessionGenerationCurrent(generation)) return false;
    try {
      return await loadSnapshot(generation);
    } catch (err) {
      if (isStaleSessionRequestError(err)) return false;
      throw err;
    }
  }, [loadSnapshot]);

  const bootstrap = useCallback(async () => {
    let generation = getSessionGeneration();
    setLoading(true);
    setError(null);
    try {
      const boot = await api.getAuthBootstrap();
      if (!isSessionGenerationCurrent(generation)) return;
      setNeedsInitialSetup(boot.needsInitialSetup);
      setAuthAccounts(boot.accounts);
      setSetupAccounts(boot.setupAccounts);
      if (boot.authenticated && boot.session) {
        generation = applyAuthenticatedSession(boot.session);
        await loadSnapshot(generation);
      } else {
        setSessionToken(null);
        setAuthenticated(false);
        setMemberId('');
        setRole('manager');
        setUserName('');
        setPermissions(ROLE_DEFINITIONS.manager.permissions);
        setImpersonatedBy(null);
      }
    } catch (err) {
      if (isStaleSessionRequestError(err) || !isSessionGenerationCurrent(generation)) return;
      setError(err instanceof Error ? err.message : 'Не удалось подключиться к серверу');
    } finally {
      if (isSessionGenerationCurrent(generation)) {
        setAuthChecked(true);
        setLoading(false);
      }
    }
  }, [applyAuthenticatedSession, loadSnapshot]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // If active user switches to a non-admin role, leave the Admin Control section
  useEffect(() => {
    if ((role !== 'admin' && activeSection === 'admin') ||
        (role === 'storekeeper' && activeSection === 'audit')) {
      setActiveSection('catalog');
    }
  }, [role, activeSection]);

  const handleCompleteSetup = async (payload: {
    directorPassword: string;
    memberPasswords: Record<string, string>;
  }) => {
    const requestGeneration = getSessionGeneration();
    const session = await api.completeInitialSetup(payload);
    if (!isSessionGenerationCurrent(requestGeneration)) return;
    const generation = applyAuthenticatedSession(session);
    setNeedsInitialSetup(false);
    await loadSnapshot(generation);
    if (isSessionGenerationCurrent(generation)) {
      showToast(`Пароль Руководителя задан. Вход выполнен: ${session.userName}`);
    }
  };

  const handleLogin = async (payload: {
    memberId?: string;
    login?: string;
    password: string;
  }) => {
    const requestGeneration = getSessionGeneration();
    const session = await api.login(payload);
    if (!isSessionGenerationCurrent(requestGeneration)) return;
    const generation = applyAuthenticatedSession(session);
    await loadSnapshot(generation);
    if (isSessionGenerationCurrent(generation)) {
      showToast(`Вход выполнен: ${session.userName} (${ROLE_DEFINITIONS[session.role].title})`);
    }
  };

  const handleImpersonate = async (targetMemberId: string) => {
    const requestGeneration = getSessionGeneration();
    const session = await api.impersonateMember(targetMemberId);
    if (!isSessionGenerationCurrent(requestGeneration)) return;
    const generation = applyAuthenticatedSession(session);
    setActiveSection('catalog');
    await loadSnapshot(generation);
    if (isSessionGenerationCurrent(generation)) {
      showToast(
        `Открыт профиль «${session.userName}» (${ROLE_DEFINITIONS[session.role].title})`,
      );
    }
  };

  const handleLogout = async () => {
    // Dispatch logout with the current credential before invalidating its generation.
    const logoutRequest = api.logout().catch(() => undefined);
    await resetToAuthGate();
    await logoutRequest;
  };

  const handleRefreshFx = async () => {
    const generation = getSessionGeneration();
    setRefreshingFx(true);
    try {
      const fx = await api.refreshFx(true);
      if (!isSessionGenerationCurrent(generation)) return;
      setSnapshot((prev) => (prev ? { ...prev, fx } : prev));
      showToast(`Курс обновлён: 1 $ = ${fx.usdToRub.toFixed(2)} ₽`);
    } catch (err) {
      if (isStaleSessionRequestError(err)) return;
      showToast(err instanceof Error ? err.message : 'Не удалось обновить курс');
    } finally {
      if (isSessionGenerationCurrent(generation)) setRefreshingFx(false);
    }
  };

  const handleExportCsv = async () => {
    const generation = getSessionGeneration();
    setExportingCsv(true);
    try {
      await api.downloadExportCsv();
      if (!isSessionGenerationCurrent(generation)) return;
      showToast('Выгрузка CSV сформирована');
    } catch (err) {
      if (isStaleSessionRequestError(err)) return;
      showToast(err instanceof Error ? err.message : 'Не удалось выгрузить CSV');
    } finally {
      if (isSessionGenerationCurrent(generation)) setExportingCsv(false);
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
      ledger: snapshot.ledgerCount,
    };
  }, [snapshot]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="px-6 py-4 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-600 shadow-sm">
          Проверка сессии OpticStock...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    if (error && authAccounts.length === 0) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 max-w-md w-full shadow-sm">
            <div className="text-sm font-semibold text-red-700">{error}</div>
            <button
              type="button"
              onClick={() => void bootstrap()}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              Повторить подключение
            </button>
          </div>
        </div>
      );
    }

    return (
      <AuthGate
        needsInitialSetup={needsInitialSetup}
        accounts={authAccounts}
        setupAccounts={setupAccounts}
        onCompleteSetup={handleCompleteSetup}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeSection={activeSection}
          onNavigate={setActiveSection}
          currentRole={role}
          userName={userName}
          impersonatedBy={impersonatedBy}
          warehouses={activeWarehouses}
          onOpenAccountSwitcher={() => setAccountModalOpen(true)}
          onLogout={handleLogout}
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
              impersonatedBy={impersonatedBy}
              warehouses={activeWarehouses}
              onOpenAccountSwitcher={() => {
                setMobileMenuOpen(false);
                setAccountModalOpen(true);
              }}
              onLogout={() => {
                setMobileMenuOpen(false);
                void handleLogout();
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
          {role !== 'manager' && <nav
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
          </nav>}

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

        {impersonatedBy && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Просмотр профиля «<span className="font-semibold">{userName}</span>» (инициатор:{' '}
                <span className="font-semibold">{impersonatedBy}</span>). Для возврата в кабинет
                Руководителя выйдите из сессии и введите пароль Руководителя.
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-amber-300 bg-white text-amber-900 font-medium hover:bg-amber-100 transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Выйти из просмотра</span>
            </button>
          </div>
        )}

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
                onClick={() => void bootstrap()}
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
                  onExportCsv={handleExportCsv}
                  exportingCsv={exportingCsv}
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  LogOut,
  Menu,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  type AuthSessionResponse,
  type CsvDistributionStrategy,
  type CurrencyMode,
  type FxRateInfo,
  type Product,
  type PublicAccountHint,
  type RoleId,
  type RolePermissions,
  type WarehouseId,
  type WarehouseStateSnapshot,
} from '../shared/types.ts';
import {
  advanceSessionGeneration,
  api,
  getSessionGeneration,
  isSessionGenerationCurrent,
  isStaleSessionRequestError,
  setSessionToken,
  setUnauthorizedHandler,
} from './api.ts';
import { AdminControlView } from './components/AdminControlView.tsx';
import { AuditView } from './components/AuditView.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { CatalogView, type WarehouseFilter } from './components/CatalogView.tsx';
import {
  AccountSwitchModal,
  ProductEditModal,
  ReserveModal,
  StockAdjustModal,
  TransferModal,
} from './components/Modals.tsx';
import { ReservesView } from './components/ReservesView.tsx';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { TransfersView } from './components/TransfersView.tsx';

const SECTION_TITLES: Record<NavSection, string> = {
  catalog: 'Каталог и остатки',
  transfers: 'Перемещения между складами',
  reserves: 'Резервы под заказы',
  audit: 'Журнал движения и аудита',
  admin: 'Настройки управления',
};

export default function App() {
  const snapshotRequestOrderRef = useRef(0);
  const [activeSection, setActiveSection] = useState<NavSection>('catalog');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth gate & session state
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [authAccounts, setAuthAccounts] = useState<PublicAccountHint[]>([]);
  const [setupAccounts, setSetupAccounts] = useState<PublicAccountHint[]>([]);

  const [memberId, setMemberId] = useState<string>('');
  const [role, setRole] = useState<RoleId>('manager');
  const [userName, setUserName] = useState<string>('');
  const [permissions, setPermissions] = useState<RolePermissions>(
    ROLE_DEFINITIONS.manager.permissions,
  );
  const [impersonatedBy, setImpersonatedBy] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<WarehouseStateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastSequenceRef = useRef(0);

  const [currencyMode, setCurrencyMode] = useState<CurrencyMode>('USD');
  const [warehouseFilter, setWarehouseFilter] = useState<WarehouseFilter>('all');
  const [refreshingFx, setRefreshingFx] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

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
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    const id = ++toastSequenceRef.current;
    const generation = getSessionGeneration();
    setToast({ id, message: msg });
    toastTimerRef.current = setTimeout(() => {
      if (isSessionGenerationCurrent(generation)) {
        setToast((current) => (current?.id === id ? null : current));
      }
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
  }, []);

  const applyAuthenticatedSession = useCallback((session: AuthSessionResponse): number => {
    const generation = advanceSessionGeneration();
    setSessionToken(session.token ?? null);
    setMemberId(session.memberId);
    setRole(session.role);
    setUserName(session.userName);
    setPermissions(session.permissions);
    setImpersonatedBy(session.impersonatedBy);
    setAuthenticated(true);
    setSnapshot(null);
    setLoading(true);
    setError(null);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = null;
    setToast(null);
    setActiveSection('catalog');
    setMobileMenuOpen(false);
    setCurrencyMode('USD');
    setWarehouseFilter('all');
    setRefreshingFx(false);
    setExportingCsv(false);
    setReserveModal(null);
    setTransferModal(null);
    setAdjustModal(null);
    setEditProductModal(null);
    setAccountModalOpen(false);
    return generation;
  }, []);

  const resetToAuthGate = useCallback(async () => {
    const generation = advanceSessionGeneration();
    setSessionToken(null);
    setAuthenticated(false);
    setMemberId('');
    setRole('manager');
    setUserName('');
    setPermissions(ROLE_DEFINITIONS.manager.permissions);
    setImpersonatedBy(null);
    setSnapshot(null);
    setActiveSection('catalog');
    setMobileMenuOpen(false);
    setCurrencyMode('USD');
    setWarehouseFilter('all');
    setRefreshingFx(false);
    setExportingCsv(false);
    setReserveModal(null);
    setTransferModal(null);
    setAdjustModal(null);
    setEditProductModal(null);
    setAccountModalOpen(false);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = null;
    setToast(null);
    setError(null);
    setAuthAccounts([]);
    setSetupAccounts([]);
    setNeedsInitialSetup(false);
    setLoading(true);

    const boot = await api.getAuthBootstrap().catch(() => null);
    if (!isSessionGenerationCurrent(generation)) return;
    if (boot) {
      setNeedsInitialSetup(boot.needsInitialSetup);
      setAuthAccounts(boot.accounts);
      setSetupAccounts(boot.setupAccounts);
    }
    setAuthChecked(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void resetToAuthGate();
    });
    return () => setUnauthorizedHandler(null);
  }, [resetToAuthGate]);

  const loadSnapshot = useCallback(async (expectedGeneration = getSessionGeneration()) => {
    if (!isSessionGenerationCurrent(expectedGeneration)) return false;
    const requestOrder = ++snapshotRequestOrderRef.current;
    setLoading(true);
    try {
      const data = await api.getState();
      if (!isSessionGenerationCurrent(expectedGeneration) || requestOrder !== snapshotRequestOrderRef.current) return false;
      const normalized: WarehouseStateSnapshot = 'role' in data && data.role === 'storekeeper'
        ? {
            products: data.products.map((product) => ({
              ...product,
              warehouses: product.warehouses as Product['warehouses'],
              pricesUsd: { stop: null, partner: null, wholesale: null, retail: null, site: null },
            })),
            transfers: data.transfers.map((transfer) => ({
              ...transfer,
              comment: '',
              createdBy: '',
              createdByRole: 'storekeeper',
              completedBy: null,
            })),
            reservations: data.reservations.map((reservation) => ({
              ...reservation,
              clientName: '',
              priceTier: 'wholesale',
              comment: '',
              createdBy: '',
              createdByRole: 'storekeeper',
            })),
            ledgerCount: 0,
            fx: {
              usdToRub: 0,
              cbrRate: 0,
              markupPercent: 0,
              manualOverride: null,
              source: 'not-available',
              updatedAt: '',
              cbrDate: '',
            } satisfies FxRateInfo,
            warehouses: data.warehouses.map((warehouse, index) => ({
              ...warehouse,
              address: '',
              sortOrder: index,
            })),
            accountOptions: [],
            teamMembers: [],
          }
        : data as WarehouseStateSnapshot;
      setSnapshot(normalized);
      setError(null);
      setLoading(false);
      return true;
    } catch (err) {
      if (isSessionGenerationCurrent(expectedGeneration) && requestOrder !== snapshotRequestOrderRef.current) return false;
      if (isSessionGenerationCurrent(expectedGeneration)) {
        setLoading(false);
        if (!isStaleSessionRequestError(err)) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить данные склада');
        }
      }
      throw err;
    }
  }, []);


  const reloadSnapshotForGeneration = useCallback(async (generation: number) => {
    if (!isSessionGenerationCurrent(generation)) return false;
    try {
      return await loadSnapshot(generation);
    } catch (err) {
      if (isStaleSessionRequestError(err)) return false;
      throw err;
    }
  }, [loadSnapshot]);

  const bootstrap = useCallback(async () => {
    let generation = getSessionGeneration();
    setLoading(true);
    setError(null);
    try {
      const boot = await api.getAuthBootstrap();
      if (!isSessionGenerationCurrent(generation)) return;
      setNeedsInitialSetup(boot.needsInitialSetup);
      setAuthAccounts(boot.accounts);
      setSetupAccounts(boot.setupAccounts);
      if (boot.authenticated && boot.session) {
        generation = applyAuthenticatedSession(boot.session);
        await loadSnapshot(generation);
      } else {
        setSessionToken(null);
        setAuthenticated(false);
        setMemberId('');
        setRole('manager');
        setUserName('');
        setPermissions(ROLE_DEFINITIONS.manager.permissions);
        setImpersonatedBy(null);
      }
    } catch (err) {
      if (isStaleSessionRequestError(err) || !isSessionGenerationCurrent(generation)) return;
      setError(err instanceof Error ? err.message : 'Не удалось подключиться к серверу');
    } finally {
      if (isSessionGenerationCurrent(generation)) {
        setAuthChecked(true);
        setLoading(false);
      }
    }
  }, [applyAuthenticatedSession, loadSnapshot]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // If active user switches to a non-admin role, leave the Admin Control section
  useEffect(() => {
    if ((role !== 'admin' && activeSection === 'admin') ||
        (role === 'storekeeper' && activeSection === 'audit')) {
      setActiveSection('catalog');
    }
  }, [role, activeSection]);

  const handleCompleteSetup = async (payload: {
    directorPassword: string;
    memberPasswords: Record<string, string>;
  }) => {
    const requestGeneration = getSessionGeneration();
    const session = await api.completeInitialSetup(payload);
    if (!isSessionGenerationCurrent(requestGeneration)) return;
    const generation = applyAuthenticatedSession(session);
    setNeedsInitialSetup(false);
    await loadSnapshot(generation);
    if (isSessionGenerationCurrent(generation)) {
      showToast(`Пароль Руководителя задан. Вход выполнен: ${session.userName}`);
    }
  };

  const handleLogin = async (payload: {
    memberId?: string;
    login?: string;
    password: string;
  }) => {
    const requestGeneration = getSessionGeneration();
    const session = await api.login(payload);
    if (!isSessionGenerationCurrent(requestGeneration)) return;
    const generation = applyAuthenticatedSession(session);
    await loadSnapshot(generation);
    if (isSessionGenerationCurrent(generation)) {
      showToast(`Вход выполнен: ${session.userName} (${ROLE_DEFINITIONS[session.role].title})`);
    }
  };

  const handleImpersonate = async (targetMemberId: string) => {
    const requestGeneration = getSessionGeneration();
    const session = await api.impersonateMember(targetMemberId);
    if (!isSessionGenerationCurrent(requestGeneration)) return;
    const generation = applyAuthenticatedSession(session);
    setActiveSection('catalog');
    await loadSnapshot(generation);
    if (isSessionGenerationCurrent(generation)) {
      showToast(
        `Открыт профиль «${session.userName}» (${ROLE_DEFINITIONS[session.role].title})`,
      );
    }
  };

  const handleLogout = async () => {
    // Dispatch logout with the current credential before invalidating its generation.
    const logoutRequest = api.logout().catch(() => undefined);
    await resetToAuthGate();
    await logoutRequest;
  };

  const handleRefreshFx = async () => {
    const generation = getSessionGeneration();
    setRefreshingFx(true);
    try {
      const fx = await api.refreshFx(true);
      if (!isSessionGenerationCurrent(generation)) return;
      setSnapshot((prev) => (prev ? { ...prev, fx } : prev));
      showToast(`Курс обновлён: 1 $ = ${fx.usdToRub.toFixed(2)} ₽`);
    } catch (err) {
      if (isStaleSessionRequestError(err)) return;
      showToast(err instanceof Error ? err.message : 'Не удалось обновить курс');
    } finally {
      if (isSessionGenerationCurrent(generation)) setRefreshingFx(false);
    }
  };

  const handleExportCsv = async () => {
    const generation = getSessionGeneration();
    setExportingCsv(true);
    try {
      await api.downloadExportCsv();
      if (!isSessionGenerationCurrent(generation)) return;
      showToast('Выгрузка CSV сформирована');
    } catch (err) {
      if (isStaleSessionRequestError(err)) return;
      showToast(err instanceof Error ? err.message : 'Не удалось выгрузить CSV');
    } finally {
      if (isSessionGenerationCurrent(generation)) setExportingCsv(false);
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
      ledger: snapshot.ledgerCount,
    };
  }, [snapshot]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="px-6 py-4 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-600 shadow-sm">
          Проверка сессии OpticStock...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    if (error && authAccounts.length === 0) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 max-w-md w-full shadow-sm">
            <div className="text-sm font-semibold text-red-700">{error}</div>
            <button
              type="button"
              onClick={() => void bootstrap()}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              Повторить подключение
            </button>
          </div>
        </div>
      );
    }

    return (
      <AuthGate
        needsInitialSetup={needsInitialSetup}
        accounts={authAccounts}
        setupAccounts={setupAccounts}
        onCompleteSetup={handleCompleteSetup}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeSection={activeSection}
          onNavigate={setActiveSection}
          currentRole={role}
          userName={userName}
          impersonatedBy={impersonatedBy}
          warehouses={activeWarehouses}
          onOpenAccountSwitcher={() => setAccountModalOpen(true)}
          onLogout={handleLogout}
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
              impersonatedBy={impersonatedBy}
              warehouses={activeWarehouses}
              onOpenAccountSwitcher={() => {
                setMobileMenuOpen(false);
                setAccountModalOpen(true);
              }}
              onLogout={() => {
                setMobileMenuOpen(false);
                void handleLogout();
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
          {role !== 'manager' && <nav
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
          </nav>}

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

        {impersonatedBy && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Просмотр профиля «<span className="font-semibold">{userName}</span>» (инициатор:{' '}
                <span className="font-semibold">{impersonatedBy}</span>). Для возврата в кабинет
                Руководителя выйдите из сессии и введите пароль Руководителя.
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-amber-300 bg-white text-amber-900 font-medium hover:bg-amber-100 transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Выйти из просмотра</span>
            </button>
          </div>
        )}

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
                onClick={() => void bootstrap()}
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
                  onExportCsv={handleExportCsv}
                  exportingCsv={exportingCsv}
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
                    const generation = getSessionGeneration();
                    try {
                      await api.receiveTransfer(id);
                      if (!isSessionGenerationCurrent(generation)) return;
                      if (!(await reloadSnapshotForGeneration(generation))) return;
                      showToast('Перемещение принято на склад');
                    } catch (err) {
                      if (isStaleSessionRequestError(err)) return;
                      showToast(err instanceof Error ? err.message : 'Не удалось принять перемещение');
                    }
                  }}
                  onCancelTransfer={async (id) => {
                    const generation = getSessionGeneration();
                    try {
                      await api.cancelTransfer(id);
                      if (!isSessionGenerationCurrent(generation)) return;
                      if (!(await reloadSnapshotForGeneration(generation))) return;
                      showToast('Перемещение отменено, остаток возвращён');
                    } catch (err) {
                      if (isStaleSessionRequestError(err)) return;
                      showToast(err instanceof Error ? err.message : 'Не удалось отменить перемещение');
                    }
                  }}
                  showActorDetails={role !== 'storekeeper'}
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
                    const generation = getSessionGeneration();
                    try {
                      await api.releaseReserve(id);
                      if (!isSessionGenerationCurrent(generation)) return;
                      if (!(await reloadSnapshotForGeneration(generation))) return;
                      showToast('Резерв снят, товар возвращён в свободный остаток');
                    } catch (err) {
                      if (isStaleSessionRequestError(err)) return;
                      showToast(err instanceof Error ? err.message : 'Не удалось снять резерв');
                    }
                  }}
                  onFulfillReserve={async (id) => {
                    const generation = getSessionGeneration();
                    try {
                      await api.fulfillReserve(id);
                      if (!isSessionGenerationCurrent(generation)) return;
                      if (!(await reloadSnapshotForGeneration(generation))) return;
                      showToast('Резерв отгружен со склада');
                    } catch (err) {
                      if (isStaleSessionRequestError(err)) return;
                      showToast(err instanceof Error ? err.message : 'Не удалось отгрузить резерв');
                    }
                  }}
                  showCommercialFields={role === 'admin'}
                />
              )}

              {activeSection === 'audit' && (
                <AuditView
                  ledgerCount={snapshot.ledgerCount}
                  warehouses={snapshot.warehouses}
                  currentRole={role}
                />
              )}

              {activeSection === 'admin' && role === 'admin' && (
                <AdminControlView
                  products={snapshot.products}
                  warehouses={snapshot.warehouses}
                  teamMembers={snapshot.teamMembers}
                  currentMemberId={memberId}
                  fx={snapshot.fx}
                  currencyMode={currencyMode}
                  onCreateWarehouse={async (payload) => {
                    const generation = getSessionGeneration();
                    await api.createWarehouse(payload);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast(`Склад «${payload.city}» добавлен`);
                  }}
                  onUpdateWarehouse={async (warehouseId, payload) => {
                    const generation = getSessionGeneration();
                    await api.updateWarehouse(warehouseId, payload);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Реквизиты склада обновлены');
                  }}
                  onArchiveWarehouse={async (warehouseId) => {
                    const generation = getSessionGeneration();
                    await api.archiveWarehouse(warehouseId);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Склад отправлен в архив');
                  }}
                  onRestoreWarehouse={async (warehouseId) => {
                    const generation = getSessionGeneration();
                    await api.restoreWarehouse(warehouseId);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Склад восстановлен из архива');
                  }}
                  onOpenCreateProduct={() => setEditProductModal({ product: null })}
                  onOpenEditProduct={(product) => setEditProductModal({ product })}
                  onOpenAdjustStock={(product, warehouse) =>
                    setAdjustModal({ product, warehouse })
                  }
                  onDeleteProduct={async (productId) => {
                    const generation = getSessionGeneration();
                    await api.deleteProduct(productId);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Позиция удалена из каталога');
                  }}
                  onUpdateProductMinStock={async (productId, minStock) => {
                    const generation = getSessionGeneration();
                    await api.updateProduct(productId, { minStock });
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Мин. порог остатка обновлён');
                  }}
                  onBulkAdjustPrices={async (payload) => {
                    const generation = getSessionGeneration();
                    const res = await api.bulkAdjustPrices(payload);
                    if (!isSessionGenerationCurrent(generation)) return 0;
                    if (!(await reloadSnapshotForGeneration(generation))) return 0;
                    showToast(`Цены обновлены у ${res.updatedCount} позиций`);
                    return res.updatedCount;
                  }}
                  onAddTeamMember={async (payload) => {
                    const generation = getSessionGeneration();
                    await api.addTeamMember(payload);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast(`Сотрудник «${payload.name}» создан`);
                  }}
                  onUpdateTeamMember={async (targetId, payload) => {
                    const generation = getSessionGeneration();
                    await api.updateTeamMember(targetId, payload);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Параметры сотрудника обновлены');
                  }}
                  onDeactivateTeamMember={async (targetId) => {
                    const generation = getSessionGeneration();
                    await api.deactivateTeamMember(targetId);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Доступ сотрудника отключён; история сохранена');
                  }}
                  onImpersonate={handleImpersonate}
                  onRefreshFx={handleRefreshFx}
                  refreshingFx={refreshingFx}
                  onUpdateFx={async (manualOverride, markupPercent) => {
                    const generation = getSessionGeneration();
                    await api.updateFxSettings(manualOverride, markupPercent);
                    if (!isSessionGenerationCurrent(generation)) return;
                    if (!(await reloadSnapshotForGeneration(generation))) return;
                    showToast('Параметры курса USD/RUB обновлены');
                  }}
                  onExportCsv={handleExportCsv}
                  exportingCsv={exportingCsv}
                  onImportCsv={async (
                    csvText,
                    mode,
                    options?: {
                      distribution?: CsvDistributionStrategy;
                      targetWarehouseId?: WarehouseId;
                    },
                  ) => {
                    const generation = getSessionGeneration();
                    const res = await api.importCsv(csvText, mode, options);
                    if (!isSessionGenerationCurrent(generation)) return { importedCount: 0, updatedCount: 0 };
                    if (!(await reloadSnapshotForGeneration(generation))) return { importedCount: 0, updatedCount: 0 };
                    showToast('Прайс-лист CSV успешно импортирован');
                    return res;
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
            const generation = getSessionGeneration();
            await api.createReserve(payload);
            if (!isSessionGenerationCurrent(generation)) return;
            if (!(await reloadSnapshotForGeneration(generation))) return;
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
            const generation = getSessionGeneration();
            await api.createTransfer(payload);
            if (!isSessionGenerationCurrent(generation)) return;
            if (!(await reloadSnapshotForGeneration(generation))) return;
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
            const generation = getSessionGeneration();
            await api.adjustStock(payload);
            if (!isSessionGenerationCurrent(generation)) return;
            if (!(await reloadSnapshotForGeneration(generation))) return;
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
            const generation = getSessionGeneration();
            await api.updateProduct(productId, payload);
            if (!isSessionGenerationCurrent(generation)) return;
            if (!(await reloadSnapshotForGeneration(generation))) return;
            showToast('Карточка товара и цены обновлены');
          }}
          onCreateNew={async (payload) => {
            const generation = getSessionGeneration();
            await api.createProduct(payload);
            if (!isSessionGenerationCurrent(generation)) return;
            if (!(await reloadSnapshotForGeneration(generation))) return;
            showToast('Новая позиция добавлена в каталог');
          }}
        />
      )}

      {accountModalOpen && snapshot && (
        <AccountSwitchModal
          accountOptions={snapshot.accountOptions}
          currentMemberId={memberId}
          onClose={() => setAccountModalOpen(false)}
          onSwitchAccount={handleLogin}
        />
      )}

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
