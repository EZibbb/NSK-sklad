import { expect, test, type Page, type Route } from '@playwright/test';
import { NEXORA_AT_127_UI_FIXTURE, at127ErrorEnvelope } from './fixtures/nexora-at-127-ui.ts';

const accounts = [
  { id: 'actor-a', name: 'Actor A' },
  { id: 'actor-b', name: 'Actor B' },
];

const rolePermissions = {
  admin: {
    canViewCatalog: true, canReserve: true, canFulfillReserve: true, canTransfer: true,
    canAdjustStock: true, canEditPrices: true, canEditProducts: true, canManageFx: true,
    canImportCsv: true, canExportCsv: true, canManageWarehouses: true, canManageTeam: true,
  },
  manager: {
    canViewCatalog: true, canReserve: false, canFulfillReserve: false, canTransfer: false,
    canAdjustStock: false, canEditPrices: false, canEditProducts: false, canManageFx: false,
    canImportCsv: false, canExportCsv: false, canManageWarehouses: false, canManageTeam: false,
  },
};

function session(actor: 'a' | 'b', impersonatedBy: string | null = null) {
  const isA = actor === 'a';
  return {
    token: isA ? 'synthetic-token-a' : 'synthetic-token-b',
    memberId: isA ? 'actor-a' : 'actor-b',
    login: isA ? 'actor-a' : 'actor-b',
    role: isA ? 'admin' : 'manager',
    userName: isA ? 'Actor A' : 'Actor B',
    permissions: isA ? rolePermissions.admin : rolePermissions.manager,
    impersonatedBy,
  };
}

function snapshot(label: string, stockOverride = 1) {
  return {
    products: [{
      id: `product-${label.toLowerCase()}`,
      sku: label === 'A' ? 'NX-DEMO-001' : 'NX-DEMO-002',
      name: `${label} private inventory`,
      category: 'Synthetic',
      subgroup: '',
      subcategory: 'Test',
      minStock: 0,
      pricesUsd: { stop: null, partner: null, wholesale: null, retail: null, site: null },
      warehouses: { fixture: { stock: stockOverride, transit: 0, reserve: 0 } },
      updatedAt: '2026-01-15T10:00:00.000Z',
    }],
    transfers: [],
    reservations: label.startsWith('A') ? ['old', 'new'].map((suffix) => ({
      id: `reserve-${suffix}`,
      number: `RSV-${suffix.toUpperCase()}`,
      productId: `product-${label.toLowerCase()}`,
      sku: `SKU-${label}`,
      productName: `${label} private inventory`,
      warehouseId: 'fixture',
      quantity: 1,
      clientName: `Synthetic client ${suffix}`,
      priceTier: 'wholesale',
      comment: '',
      status: 'active' as const,
      createdBy: 'Actor A',
      createdByRole: 'admin' as const,
      createdAt: '2026-01-15T10:00:00.000Z',
      updatedAt: '2026-01-15T10:00:00.000Z',
    })) : [],
    ledgerCount: 0,
    fx: {
      usdToRub: 90, cbrRate: 90, markupPercent: 0, manualOverride: null,
      source: 'fixture', updatedAt: '2026-01-15T10:00:00.000Z', cbrDate: '2026-01-15',
    },
    warehouses: [{ id: 'fixture', code: 'TST', city: 'Test City', shortName: 'Test', address: '', sortOrder: 0, isActive: true }],
    accountOptions: accounts,
    teamMembers: label === 'A' ? [{ id: 'actor-b', name: 'Actor B', login: 'actor-b', role: 'manager', title: 'Менеджер', hasPassword: true, isActive: true, createdAt: '2026-01-15T10:00:00.000Z' }] : [],
  };
}

async function installSessionMocks(page: Page, delayedStatus: 200 | 401 | 'abort') {
  let releaseDelayed!: () => void;
  let markDelayedFinished!: () => void;
  let markDelayedStarted!: () => void;
  let releaseExport!: () => void;
  let markExportStarted!: () => void;
  let markExportFinished!: () => void;
  let releaseMutation!: () => void;
  let markMutationStarted!: () => void;
  let markMutationFinished!: () => void;
  let holdFollowupSnapshot = false;
  let failNextFollowupSnapshot = false;
  let releaseFollowupSnapshot!: () => void;
  let markFollowupSnapshotStarted!: () => void;
  let markFollowupSnapshotFinished!: () => void;
  let actorAStateRequests = 0;
  let reserveMutationRequests = 0;
  let holdOutOfOrderSnapshots = false;
  let outOfOrderFirstStatus: 200 | 500 = 200;
  let releaseOutOfOrderFirst!: () => void;
  let markOutOfOrderFirstStarted!: () => void;
  let markOutOfOrderFirstFinished!: () => void;
  let markOutOfOrderSecondFinished!: () => void;
  const outOfOrderFirstGate = new Promise<void>((resolve) => { releaseOutOfOrderFirst = resolve; });
  const outOfOrderFirstStarted = new Promise<void>((resolve) => { markOutOfOrderFirstStarted = resolve; });
  const outOfOrderFirstFinished = new Promise<void>((resolve) => { markOutOfOrderFirstFinished = resolve; });
  const outOfOrderSecondFinished = new Promise<void>((resolve) => { markOutOfOrderSecondFinished = resolve; });
  const mutationGate = new Promise<void>((resolve) => { releaseMutation = resolve; });
  const mutationStarted = new Promise<void>((resolve) => { markMutationStarted = resolve; });
  const mutationFinished = new Promise<void>((resolve) => { markMutationFinished = resolve; });
  const followupSnapshotGate = new Promise<void>((resolve) => { releaseFollowupSnapshot = resolve; });
  const followupSnapshotStarted = new Promise<void>((resolve) => { markFollowupSnapshotStarted = resolve; });
  const followupSnapshotFinished = new Promise<void>((resolve) => { markFollowupSnapshotFinished = resolve; });
  const exportGate = new Promise<void>((resolve) => { releaseExport = resolve; });
  const exportStarted = new Promise<void>((resolve) => { markExportStarted = resolve; });
  const exportFinished = new Promise<void>((resolve) => { markExportFinished = resolve; });
  const delayedGate = new Promise<void>((resolve) => { releaseDelayed = resolve; });
  const delayedStarted = new Promise<void>((resolve) => { markDelayedStarted = resolve; });
  const delayedFinished = new Promise<void>((resolve) => { markDelayedFinished = resolve; });

  await page.route('**/api/auth/bootstrap', async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: false,
        needsInitialSetup: false,
        session: null,
        accounts,
        setupAccounts: [],
      }),
    });
  });

  await page.route('**/api/auth/login', async (route: Route) => {
    const body = route.request().postDataJSON() as { memberId?: string };
    const actor = body.memberId === 'actor-a' ? 'a' : 'b';
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session(actor)) });
  });

  await page.route('**/api/auth/impersonate', async (route: Route) => {
    const impersonated = session('b', 'Actor A');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(impersonated) });
  });

  await page.route('**/api/auth/logout', async (route: Route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });

  let holdReleaseMutations = false;
  let releaseMutationRequests = 0;
  let releaseReleaseMutations!: () => void;
  let markTwoReleaseMutationsStarted!: () => void;
  const releaseMutationGate = new Promise<void>((resolve) => { releaseReleaseMutations = resolve; });
  const twoReleaseMutationsStarted = new Promise<void>((resolve) => { markTwoReleaseMutationsStarted = resolve; });

  await page.route('**/api/reserves/*/release', async (route: Route) => {
    if (holdReleaseMutations) {
      releaseMutationRequests += 1;
      if (releaseMutationRequests === 2) markTwoReleaseMutationsStarted();
      await releaseMutationGate;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'released', status: 'released' }) });
  });

  let actorAStockOverride: number | undefined;

  await page.route('**/api/reserves', async (route: Route) => {
    reserveMutationRequests += 1;
    const payload = route.request().postDataJSON() as { clientName?: string };
    if (
      route.request().headers().authorization === 'Bearer synthetic-token-a' &&
      payload.clientName === 'AT-125 unknown outcome'
    ) {
      await route.abort('failed');
      return;
    }
    if (
      route.request().headers().authorization === 'Bearer synthetic-token-a' &&
      payload.clientName === 'AT-126 stock conflict'
    ) {
      if (reserveMutationRequests === 1) {
        actorAStockOverride = 2;
        await route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'STATE_CONFLICT',
            error: 'Свободный остаток изменился: доступно 2 шт.',
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'reserve-at126', status: 'active' }),
      });
      return;
    }
    if (
      route.request().headers().authorization === 'Bearer synthetic-token-a' &&
      payload.clientName === 'Expire session A'
    ) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Synthetic session expired during reserve submit' }),
      });
      return;
    }
    if (
      route.request().headers().authorization === 'Bearer synthetic-token-a' &&
      payload.clientName === 'Snapshot race A'
    ) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'reserve-snapshot-race-a', status: 'active' }) });
      return;
    }
    if (route.request().headers().authorization === 'Bearer synthetic-token-a') {
      markMutationStarted();
      await mutationGate;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'reserve-a', status: 'active' }) });
      markMutationFinished();
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'reserve-b', status: 'active' }) });
  });

  await page.route('**/api/csv/exports', async (route: Route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({
        status: 202, contentType: 'application/json',
        body: JSON.stringify({ jobId: 'export-job-a', state: 'queued' }),
      });
      return;
    }
    await route.continue();
  });
  await page.route('**/api/csv/exports/export-job-a', async (route: Route) => {
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ jobId: 'export-job-a', state: 'succeeded' }),
    });
  });
  await page.route('**/api/csv/exports/export-job-a/download-grant', async (route: Route) => {
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ grant: 'synthetic-one-time-export-grant' }),
    });
  });
  await page.route('**/api/csv/exports/export-job-a/file', async (route: Route) => {
    if (route.request().headers().authorization === 'Bearer synthetic-token-a') {
      markExportStarted();
      await exportGate;
      await route.fulfill({ status: 200, contentType: 'text/csv', body: 'sku,name\\nA,private' });
      markExportFinished();
      return;
    }
    await route.fulfill({ status: 200, contentType: 'text/csv', body: 'sku,name\\nB,private' });
  });

  await page.route('**/api/state', async (route: Route) => {
    const authorization = route.request().headers().authorization;
    if (authorization === 'Bearer synthetic-token-a') {
      actorAStateRequests += 1;
      if (holdOutOfOrderSnapshots && actorAStateRequests === 2) {
        markOutOfOrderFirstStarted();
        await outOfOrderFirstGate;
        if (outOfOrderFirstStatus === 500) {
          await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Synthetic stale snapshot failure' }) });
        } else {
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(snapshot('A-old')) });
        }
        markOutOfOrderFirstFinished();
        return;
      }
      if (holdOutOfOrderSnapshots && actorAStateRequests === 3) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(snapshot('A-new')) });
        markOutOfOrderSecondFinished();
        return;
      }
      if (actorAStateRequests === 2 && holdFollowupSnapshot) {
        markFollowupSnapshotStarted();
        await followupSnapshotGate;
        if (failNextFollowupSnapshot) {
          await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Synthetic refresh unavailable' }) });
        } else {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(snapshot('A')),
          });
        }
        markFollowupSnapshotFinished();
        return;
      }
      markDelayedStarted();
      await delayedGate;
      if (delayedStatus === 'abort') {
        await route.abort('failed');
        markDelayedFinished();
        return;
      }
      if (delayedStatus === 401) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Expired synthetic actor A session' }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(snapshot('A', actorAStockOverride ?? 1)),
        });
      }
      markDelayedFinished();
      return;
    }
    if (authorization === 'Bearer synthetic-token-b') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(snapshot('B')),
      });
      return;
    }
    await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthorized' }) });
  });

  return {
    releaseDelayed, delayedStarted, delayedFinished, releaseExport, exportStarted, exportFinished,
    releaseMutation, mutationStarted, mutationFinished,
    get reserveMutationRequestCount() { return reserveMutationRequests; },
    get actorAStateRequestCount() { return actorAStateRequests; },
    setActorAStock: (stock: number) => { actorAStockOverride = stock; },
    holdNextFollowupSnapshot: () => { holdFollowupSnapshot = true; },
    failNextFollowupSnapshot: () => { holdFollowupSnapshot = true; failNextFollowupSnapshot = true; },
    releaseFollowupSnapshot, followupSnapshotStarted, followupSnapshotFinished,
    holdOutOfOrderSnapshotReads: (firstStatus: 200 | 500) => {
      holdOutOfOrderSnapshots = true;
      outOfOrderFirstStatus = firstStatus;
    },
    holdReleaseMutations: () => { holdReleaseMutations = true; },
    releaseTwoReleaseMutations: releaseReleaseMutations,
    twoReleaseMutationsStarted,
    releaseOutOfOrderFirstSnapshot: releaseOutOfOrderFirst,
    outOfOrderFirstSnapshotStarted: outOfOrderFirstStarted,
    outOfOrderFirstSnapshotFinished: outOfOrderFirstFinished,
    outOfOrderSecondSnapshotFinished: outOfOrderSecondFinished,
  };
}

async function loginAs(page: Page, actor: 'a' | 'b') {
  await page.getByRole('button', { name: new RegExp(`Actor ${actor.toUpperCase()}`) }).click();
  await page.getByPlaceholder('Введите пароль').fill('synthetic-password');
  await page.getByRole('button', { name: 'Войти в систему' }).click();
}

async function switchFromAtoB(page: Page) {
  await page.getByRole('button', { name: 'Выйти' }).click();
  await expect(page.getByRole('button', { name: /Actor B/ })).toBeVisible();
  await loginAs(page, 'b');
  await expect(page.getByText('Actor B', { exact: true })).toBeVisible();
  await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
}

test.describe('W1-F-CLIENT-01 — session generation isolation', () => {
  test('AT-123: a delayed successful response from actor A cannot overwrite actor B', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();

    await switchFromAtoB(page);
    mocks.releaseDelayed();
    await mocks.delayedFinished;

    await expect(page.getByText('Actor B', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByText('A private inventory', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Настройки управления' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();
  });

  test('AT-123: a stale network failure from actor A cannot affect actor B', async ({ page }) => {
    const mocks = await installSessionMocks(page, 'abort');
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;

    await switchFromAtoB(page);
    mocks.releaseDelayed();
    await mocks.delayedFinished;

    await expect(page.getByText('Actor B', { exact: true })).toBeVisible();
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();
    await expect(page.getByText('Вход в складскую систему')).toHaveCount(0);
  });

  test('AT-123/AT-135: a delayed reserve mutation callback cannot write into the next session', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('Synthetic client A');
    await page.getByRole('button', { name: 'Поставить в резерв' }).click();
    await mocks.mutationStarted;

    // Cancel closes the reserve modal while the submitted mutation remains in flight.
    await page.getByRole('button', { name: 'Отмена' }).click();
    await expect(page.getByRole('heading', { name: 'Постановка позиции в резерв' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Выйти' }).click();
    await expect(page.getByRole('button', { name: /Actor B/ })).toBeVisible();
    await loginAs(page, 'b');
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Постановка позиции в резерв' })).toHaveCount(0);

    mocks.releaseMutation();
    await mocks.mutationFinished;
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByText('Позиция поставлена в резерв')).toHaveCount(0);
    await expect(page.getByText('A private inventory', { exact: true })).toHaveCount(0);
  });

  test('AT-135: session expiry during form submit clears the open modal before the next login', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('Expire session A');
    await page.getByRole('button', { name: 'Поставить в резерв' }).click();

    await expect(page.getByRole('button', { name: /Actor A/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Постановка позиции в резерв' })).toHaveCount(0);
    await loginAs(page, 'b');
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Постановка позиции в резерв' })).toHaveCount(0);
  });

  test('AT-135: a stale 401 from actor A cannot clear actor B or restore A permissions', async ({ page }) => {
    const mocks = await installSessionMocks(page, 401);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;

    await switchFromAtoB(page);
    mocks.releaseDelayed();
    await mocks.delayedFinished;

    await expect(page.getByText('Actor B', { exact: true })).toBeVisible();
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByText('Вход в складскую систему')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Настройки управления' })).toHaveCount(0);
  });
  test('AT-123/AT-135: impersonation switch resets UI state and blocks an old CSV download', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    let downloadCount = 0;
    page.on('download', () => { downloadCount += 1; });

    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'RUB (₽)' }).click();
    await expect(page.getByRole('button', { name: 'RUB (₽)' })).toHaveClass(/text-white/);
    await page.getByRole('button', { name: 'Выгрузить CSV' }).click();
    await mocks.exportStarted;

    await page.getByRole('button', { name: 'Настройки управления' }).click();
    await page.getByRole('button', { name: /Команда, пароли и вход в профили/ }).click();
    await page.getByRole('button', { name: 'Войти в профиль' }).click();

    await expect(page.getByText('Actor B', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByText(/инициатор:/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Настройки управления' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'USD ($)' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'RUB (₽)' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Выгрузить CSV' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: /Стоп/ })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Склад' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Транзит' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Резерв' })).toHaveCount(0);

    mocks.releaseExport();
    await mocks.exportFinished;
    await expect(page.getByText('Actor B', { exact: true }).first()).toBeVisible();
    expect(downloadCount).toBe(0);
    await expect(page.getByText('A private inventory', { exact: true })).toHaveCount(0);
  });

  test('AT-123/AT-135: stale mutation continuation stops when its follow-up snapshot belongs to an old session', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    mocks.holdNextFollowupSnapshot();
    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('Snapshot race A');
    await page.getByRole('button', { name: 'Поставить в резерв' }).click();
    await mocks.followupSnapshotStarted;

    // The mutation has returned and only its follow-up snapshot is pending; close the modal
    // so the test can switch identity while the old continuation remains suspended.
    await page.getByRole('button', { name: 'Закрыть окно' }).click();
    await page.getByRole('button', { name: 'Выйти' }).click();
    await expect(page.getByRole('button', { name: /Actor B/ })).toBeVisible();
    await loginAs(page, 'b');
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();

    mocks.releaseFollowupSnapshot();
    await mocks.followupSnapshotFinished;
    await expect(page.getByText('B private inventory', { exact: true })).toBeVisible();
    await expect(page.getByText('Позиция поставлена в резерв')).toHaveCount(0);
    await expect(page.getByText('A private inventory', { exact: true })).toHaveCount(0);
  });

  test('W1-API-ERROR-CONTRACT-01: browser client preserves safe API error metadata', async ({ page }) => {
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const moduleUrl = new URL('/src/api.ts', window.location.origin).href;
      const client = await import(/* @vite-ignore */ moduleUrl);
      const validResponse = new Response(JSON.stringify({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid field',
          requestId: 'browser-request-1',
          fieldErrors: [{ field: 'name', code: 'REQUIRED', message: 'Name is required' }],
          retryAfterSeconds: null,
        },
      }), { status: 400, headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'browser-request-1' } });
      const valid = await client.parseApiErrorResponse(validResponse);
      const unsafeResponse = new Response(JSON.stringify({
        error: { code: 'INTERNAL_ERROR', message: 'stack trace secret token=abc', requestId: 'browser-request-2' },
      }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      const unsafe = await client.parseApiErrorResponse(unsafeResponse);
      return {
        status: valid.status,
        code: valid.code,
        requestId: valid.requestId,
        fieldErrors: valid.fieldErrors,
        retryAfterSeconds: valid.retryAfterSeconds,
        serverFailureStatus: unsafe.status,
        serverFailureMessage: unsafe.message,
        serverFailureCode: unsafe.code,
      };
    });
    expect(result.status).toBe(400);
    expect(result.code).toBe('VALIDATION_ERROR');
    expect(result.requestId).toBe('browser-request-1');
    expect(result.fieldErrors).toEqual([{ field: 'name', code: 'REQUIRED', message: 'Name is required' }]);
    expect(result.retryAfterSeconds).toBeNull();
    expect(result.serverFailureStatus).toBe(500);
    expect(result.serverFailureCode).toBe('INTERNAL_ERROR');
    expect(result.serverFailureMessage).toBe('Внутренняя ошибка сервера');
    expect(result.serverFailureMessage).not.toContain('secret');
  });

  test('W1-P3: successful reservation remains successful when follow-up snapshot refresh fails', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Данные синхронизированы' })).toBeVisible();

    mocks.failNextFollowupSnapshot();
    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('Refresh failure after commit');
    await page.getByRole('button', { name: 'Поставить в резерв' }).click();
    await mocks.mutationStarted;
    mocks.releaseMutation();
    await mocks.mutationFinished;
    await mocks.followupSnapshotStarted;
    mocks.releaseFollowupSnapshot();
    await mocks.followupSnapshotFinished;

    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Данные могут быть устаревшими' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Причина:' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Последнее успешное обновление:' })).toBeVisible();
    await expect(page.getByText('Позиция поставлена в резерв')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Обновить данные' })).toBeEnabled();
    await page.getByRole('button', { name: 'Обновить данные' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Данные синхронизированы' })).toBeVisible();
  });

  test('AT-124: synchronous duplicate submit attempts dispatch only one reservation command', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('AT-124 duplicate submit');
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Поставить в резерв' }) });
    await form.evaluate((element) => {
      const target = element as HTMLFormElement;
      target.requestSubmit();
      target.requestSubmit();
    });
    await mocks.mutationStarted;
    expect(mocks.reserveMutationRequestCount).toBe(1);

    mocks.releaseMutation();
    await mocks.mutationFinished;
    await expect(page.getByText('Позиция поставлена в резерв')).toBeVisible();
    expect(mocks.reserveMutationRequestCount).toBe(1);
  });

  test('AT-125: mutation network failure shows unknown outcome with operationRef and blocks blind resubmit until server state check', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('AT-125 unknown outcome');
    const submitBtn = page.getByRole('button', { name: 'Поставить в резерв' });
    await submitBtn.click();

    await expect(page.getByRole('alert')).toContainText('Результат операции не подтверждён');
    await expect(page.getByRole('alert')).toContainText(/Ссылка операции: op-/);
    await expect(page.getByText('Позиция поставлена в резерв')).toHaveCount(0);
    await expect(submitBtn).toBeDisabled();
    expect(mocks.reserveMutationRequestCount).toBe(1);

    const stateCountBeforeCheck = mocks.actorAStateRequestCount;
    await page.getByRole('button', { name: 'Проверить состояние на сервере' }).click();
    await expect(page.getByRole('alert')).toContainText('Состояние сервера обновлено');
    expect(mocks.actorAStateRequestCount).toBeGreaterThan(stateCountBeforeCheck);
    await expect(submitBtn).toBeEnabled();
  });

  test('AT-126: 409 conflict triggers authoritative refresh and requires explicit re-confirmation before retry', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    mocks.setActorAStock(5);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    await page.getByPlaceholder('Например: ООО «Телеком-Юг» / Счёт №412').fill('AT-126 stock conflict');
    const qtyInput = page.locator('input[type="number"]').first();
    await qtyInput.fill('4');
    const submitBtn = page.getByRole('button', { name: 'Поставить в резерв' });
    await submitBtn.click();

    await expect(page.getByRole('alert')).toContainText('Конфликт состояния на сервере');
    await expect(page.getByRole('alert')).toContainText('Свободный остаток изменился: доступно 2 шт.');
    await expect(page.getByRole('alert')).toContainText('Остатки обновлены с сервера');
    expect(mocks.reserveMutationRequestCount).toBe(1);
    expect(mocks.actorAStateRequestCount).toBeGreaterThanOrEqual(2);
    await expect(submitBtn).toBeDisabled();

    await qtyInput.fill('2');
    await expect(submitBtn).toBeDisabled();
    await page.getByLabel('Подтверждаю операцию с учётом обновлённых остатков').check();
    await expect(submitBtn).toBeEnabled();

    await submitBtn.click();
    await expect(page.getByText('Позиция поставлена в резерв')).toBeVisible();
    expect(mocks.reserveMutationRequestCount).toBe(2);
  });

  test('AT-131: unified screen states separate empty, filtered no-results, and partial resource error with retry', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.route('**/api/ledger/actors', async (route: Route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    });
    let ledgerCalls = 0;
    await page.route(/\/api\/ledger(\?.*)?$/, async (route: Route) => {
      ledgerCalls += 1;
      if (ledgerCalls === 1) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Synthetic ledger outage' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], total: 0, page: 1, limit: 50, totalPages: 1 }),
      });
    });

    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    // 1. Filtered no-results + reset in Catalog
    const catalogSearch = page.getByPlaceholder('Быстрый поиск по артикулу или номенклатуре...');
    await catalogSearch.fill('NO-SUCH-SKU-AT131');
    await expect(page.locator('[data-screen-state="no-results"]')).toContainText('По выбранным фильтрам позиции не найдены');
    await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    // 2. Truly empty state in Transfers
    await page.getByRole('button', { name: /Перемещения/ }).click();
    await expect(page.locator('[data-screen-state="empty"]')).toContainText('Перемещений между складами пока нет');

    // 3. Partial resource failure in Audit does NOT mask error as empty list, and recovers on retry
    await page.getByRole('button', { name: /Движение и аудит/ }).click();
    await expect(page.locator('[data-screen-state="error"]')).toContainText('Не удалось загрузить журнал аудита');
    await expect(page.locator('[data-screen-state="empty"]')).toHaveCount(0);
    await expect(page.locator('[data-screen-state="no-results"]')).toHaveCount(0);

    await page.locator('[data-screen-state="error"]').getByRole('button', { name: 'Повторить загрузку' }).click();
    await expect(page.locator('[data-screen-state="empty"]')).toContainText('Записей в журнале пока нет');
    expect(ledgerCalls).toBe(2);
  });

  test('AT-132 + AT-133: untrusted XSS payloads render inert and browser storage holds no session secrets', async ({ page }) => {
    const xssPayload = '<img src=x onerror="window.__at132Xss=true"><script>window.__at132Xss=true</script>';
    await page.route('**/api/auth/bootstrap', async (route: Route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          authenticated: false,
          needsInitialSetup: false,
          session: null,
          accounts: [
            { memberId: 'actor-a', login: 'actor-a', name: 'Actor A', role: 'admin', roleTitle: 'Руководитель' },
          ],
          setupAccounts: [],
        }),
      });
    });
    await page.route('**/api/auth/login', async (route: Route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session('a')) });
    });
    await page.route('**/api/state', async (route: Route) => {
      const data = snapshot('A');
      data.products[0].name = xssPayload;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });

    await page.goto('/');
    await loginAs(page, 'a');
    await expect(page.getByText(xssPayload, { exact: true })).toBeVisible();

    const securityCheck = await page.evaluate(() => ({
      xssExecuted: Boolean((window as unknown as Record<string, unknown>).__at132Xss),
      localStorageKeys: Object.keys(window.localStorage),
      sessionStorageKeys: Object.keys(window.sessionStorage),
    }));
    expect(securityCheck.xssExecuted).toBe(false);
    expect(securityCheck.localStorageKeys).toEqual([]);
    expect(securityCheck.sessionStorageKeys).toEqual([]);
  });

  test('AT-122: newer same-session snapshot response wins when requests finish out of order', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    mocks.holdOutOfOrderSnapshotReads(200);
    mocks.holdReleaseMutations();
    await page.getByRole('navigation', { name: 'Разделы склада' }).getByRole('button', { name: /^Резервы\s/ }).click();
    await expect(page.getByText('RSV-OLD', { exact: true })).toBeVisible();
    // Hold both mutation responses so both UI actions can start before either
    // follow-up snapshot sets the page-level loading state.
    await page.getByRole('button', { name: 'Снять' }).nth(0).click();
    await page.getByRole('button', { name: 'Снять' }).nth(1).click();
    await mocks.twoReleaseMutationsStarted;
    mocks.releaseTwoReleaseMutations();
    await mocks.outOfOrderFirstSnapshotStarted;
    await mocks.outOfOrderSecondSnapshotFinished;
    await expect(page.getByText('A-new private inventory', { exact: true }).first()).toBeVisible();

    mocks.releaseOutOfOrderFirstSnapshot();
    await mocks.outOfOrderFirstSnapshotFinished;
    await expect(page.getByText('A-new private inventory', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('A-old private inventory', { exact: true })).toHaveCount(0);
  });

  test('AT-122: stale same-session snapshot error cannot replace newer state', async ({ page }) => {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await expect(page.getByText('A private inventory', { exact: true })).toBeVisible();

    mocks.holdOutOfOrderSnapshotReads(500);
    mocks.holdReleaseMutations();
    await page.getByRole('navigation', { name: 'Разделы склада' }).getByRole('button', { name: /^Резервы\s/ }).click();
    await expect(page.getByText('RSV-OLD', { exact: true })).toBeVisible();
    // Hold both mutation responses until both independent follow-up reads can start.
    await page.getByRole('button', { name: 'Снять' }).nth(0).click();
    await page.getByRole('button', { name: 'Снять' }).nth(1).click();
    await mocks.twoReleaseMutationsStarted;
    mocks.releaseTwoReleaseMutations();
    await mocks.outOfOrderFirstSnapshotStarted;
    await mocks.outOfOrderSecondSnapshotFinished;
    await expect(page.getByText('A-new private inventory', { exact: true }).first()).toBeVisible();

    mocks.releaseOutOfOrderFirstSnapshot();
    await mocks.outOfOrderFirstSnapshotFinished;
    await expect(page.getByText('A-new private inventory', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Не удалось загрузить данные склада')).toHaveCount(0);
    await expect(page.getByText('Synthetic stale snapshot failure')).toHaveCount(0);
  });

});


test('AT-127 bounded UI resource states expose loading, safe errors, empty and retry', async ({ page }) => {
  const mocks = await installSessionMocks(page, 200);
  const keys = ['company', 'products', 'fxHistory', 'transit', 'actors', 'ledger'] as const;
  type ResourceKey = typeof keys[number];
  const attempts: Record<ResourceKey, number> = {
    company: 0, products: 0, fxHistory: 0, transit: 0, actors: 0, ledger: 0,
  };
  const gates = Object.fromEntries(keys.map((key) => {
    let markStarted!: () => void;
    let release!: () => void;
    const started = new Promise<void>((resolve) => { markStarted = resolve; });
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    return [key, { started, markStarted, waiting, release }];
  })) as Record<ResourceKey, {
    started: Promise<void>; markStarted: () => void; waiting: Promise<void>; release: () => void;
  }>;
  const failOnce = async (route: Route, key: ResourceKey) => {
    attempts[key] += 1;
    if (attempts[key] === 1) {
      gates[key].markStarted();
      await gates[key].waiting;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify(at127ErrorEnvelope(503, 'INTERNAL_ERROR', 'stack trace secret token=fixture', `at127-${key}-1`)),
      });
      return true;
    }
    return false;
  };

  await page.route('**/api/company-profile', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    if (await failOnce(route, 'company')) return;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ name: 'Synthetic Demo LLC', inn: '0000000000' }) });
  });
  await page.route('**/api/products*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    if (await failOnce(route, 'products')) return;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(NEXORA_AT_127_UI_FIXTURE.emptyPage) });
  });
  await page.route('**/api/fx-rate/history*', async (route) => {
    if (await failOnce(route, 'fxHistory')) return;
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/api/inbound-transit/review', async (route) => {
    if (await failOnce(route, 'transit')) return;
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/api/ledger/actors', async (route) => {
    if (await failOnce(route, 'actors')) return;
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/api/ledger?*', async (route) => {
    if (await failOnce(route, 'ledger')) return;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(NEXORA_AT_127_UI_FIXTURE.emptyPage) });
  });

  await page.goto('/');
  await loginAs(page, 'a');
  await mocks.delayedStarted;
  mocks.releaseDelayed();
  await mocks.delayedFinished;

  await page.getByRole('button', { name: 'Настройки управления' }).click();

  await gates.company.started;
  await expect(page.getByText('Загрузка профиля компании...')).toBeVisible();
  gates.company.release();
  await expect(page.getByRole('alert').filter({ has: page.getByText('Внутренняя ошибка сервера', { exact: true }) })).toBeVisible();
  await expect(page.locator('#company-name')).toBeDisabled();
  await page.getByRole('button', { name: 'Повторить загрузку' }).click();
  await expect(page.locator('#company-name')).toHaveValue('Synthetic Demo LLC');
  await expect(page.locator('#company-inn')).toHaveValue('0000000000');

  await page.getByRole('button', { name: /Позиции, цены и мин\. остатки/ }).click();
  await gates.products.started;
  await expect(page.getByText('Загрузка позиций каталога...')).toBeVisible();
  gates.products.release();
  await expect(page.getByText('Внутренняя ошибка сервера').first()).toBeVisible();
  await page.getByRole('button', { name: 'Повторить загрузку' }).click();
  await expect(page.getByText('По заданным фильтрам позиции не найдены.')).toBeVisible();

  await page.getByRole('button', { name: 'Курс, CSV и права' }).click();
  await Promise.all([gates.fxHistory.started, gates.transit.started]);
  await expect(page.getByRole('status').filter({ hasText: 'Загрузка истории курса...' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Загрузка реестра транзита...' })).toBeVisible();
  gates.fxHistory.release();
  gates.transit.release();
  await expect(page.getByText('История курса недоступна.')).toBeVisible();
  await expect(page.getByText('Не удалось загрузить записи.')).toBeVisible();
  const fxRetries = page.getByRole('button', { name: 'Повторить загрузку' });
  await fxRetries.nth(0).click();
  await fxRetries.nth(0).click();
  await expect(page.getByText('Записей об изменениях курса пока нет.')).toBeVisible();
  await expect(page.getByText('Записей пока нет.')).toBeVisible();

  await page.getByRole('navigation', { name: 'Разделы склада' }).getByRole('button', { name: /^Движение и аудит/ }).click();
  await Promise.all([gates.actors.started, gates.ledger.started]);
  await expect(page.getByRole('option', { name: 'Загрузка сотрудников...' })).toBeAttached();
  await expect(page.getByText('Загрузка записей журнала...')).toBeVisible();
  gates.actors.release();
  gates.ledger.release();
  await expect(page.getByText(/Список сотрудников недоступен/)).toBeVisible();
  await expect(page.getByRole('alert').filter({ has: page.getByText('Внутренняя ошибка сервера', { exact: true }) })).toBeVisible();
  const auditRetries = page.getByRole('button', { name: 'Повторить загрузку' });
  await auditRetries.nth(0).click();
  await auditRetries.nth(0).click();
  await expect(page.getByRole('combobox', { name: 'Фильтр по сотруднику' })).toBeEnabled();
  await expect(page.getByText('Записей в журнале пока нет')).toBeVisible();

  expect(attempts).toEqual({ company: 2, products: 2, fxHistory: 2, transit: 2, actors: 2, ledger: 2 });
  await expect(page.getByText(/stack trace|token=fixture/i)).toHaveCount(0);
});

test('AT-127 API transport errors are classified without exposing low-level details', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const moduleUrl = new URL('/src/api.ts', window.location.origin).href;
    const client = await import(/* @vite-ignore */ moduleUrl);
    const offline = client.classifyApiTransportError(new TypeError('fetch failed'), undefined, false);
    const network = client.classifyApiTransportError(new TypeError('fetch failed'), undefined, true);
    const timeout = client.classifyApiTransportError(
      new TypeError('aborted'),
      AbortSignal.abort(new DOMException('deadline exceeded', 'TimeoutError')),
      true,
    );
    const aborted = client.classifyApiTransportError(
      new DOMException('caller cancelled', 'AbortError'),
      AbortSignal.abort(),
      true,
    );
    const malformed = client.classifyApiTransportError(new SyntaxError('token=secret stack trace'), undefined, true);
    const unknownCode = await client.parseApiErrorResponse(new Response(JSON.stringify({
      code: 'UNRECOGNIZED_SECRET_CODE',
      error: 'internal stack trace token=secret',
    }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
    return {
      errors: [offline, network, timeout, aborted, malformed].map((error) => ({
        kind: error.kind,
        message: error.message,
      })),
      unknownCode: unknownCode.code,
      unknownMessage: unknownCode.message,
    };
  });
  expect(result.errors.map((error) => error.kind)).toEqual(['offline', 'network', 'timeout', 'aborted', 'invalid_response']);
  expect(result.errors.every((error) => !/token=|stack trace|secret/i.test(error.message))).toBe(true);
  expect(result.errors.every((error) => error.message.length > 0)).toBe(true);
  expect(result.unknownCode).toBe('VALIDATION_ERROR');
  expect(result.unknownMessage).toBe('Не удалось выполнить запрос');
});


test.describe('NEXORA-AT-129 bounded ModalShell keyboard lifecycle', () => {
  async function openReserveModal(page: Page) {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    await page.getByRole('button', { name: 'Резерв', exact: true }).click();
    return page.getByRole('dialog', { name: 'Постановка позиции в резерв' });
  }

  test('AT-129: dialog is named, receives initial focus, traps keyboard focus and restores its trigger', async ({ page }) => {
    const dialog = await openReserveModal(page);
    const heading = dialog.getByRole('heading', { name: 'Постановка позиции в резерв' });

    await expect(dialog).toBeVisible();
    await expect(heading).toBeFocused();
    expect(await dialog.getAttribute('aria-labelledby')).toBe(await heading.getAttribute('id'));

    // A programmatic focus escape is recovered on the next keyboard traversal.
    await page.evaluate(() => (document.body as HTMLElement).focus());
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Закрыть окно' })).toBeFocused();

    // Shift+Tab from the first control wraps to the last enabled control.
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Поставить в резерв' })).toBeFocused();

    // Escape follows the existing close policy and restores the invoking control.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Резерв', exact: true })).toBeFocused();
  });

  test('AT-129: explicit close works when the invoking control is no longer connected', async ({ page }) => {
    const dialog = await openReserveModal(page);
    const trigger = page.getByRole('button', { name: 'Резерв', exact: true });

    await trigger.evaluate((element) => element.remove());
    await dialog.getByRole('button', { name: 'Закрыть окно' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('body')).toBeFocused();
    expect(await trigger.count()).toBe(0);
  });
});


test.describe('NEXORA-AT-130 bounded clipboard and notification lifecycle', () => {
  async function openCatalog(page: Page) {
    const mocks = await installSessionMocks(page, 200);
    await page.goto('/');
    await loginAs(page, 'a');
    await mocks.delayedStarted;
    mocks.releaseDelayed();
    await mocks.delayedFinished;
    return mocks;
  }

  test('AT-130: clipboard success is announced only after the browser promise resolves', async ({ page }) => {
    await openCatalog(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            window.name = `pending:${value}`;
            await new Promise<void>((resolve) => {
              (window as Window & { __resolveClipboard?: () => void }).__resolveClipboard = resolve;
            });
          },
        },
      });
    });

    await page.getByRole('button', { name: 'Скопировать артикул NX-DEMO-001' }).click();
    await expect.poll(() => page.evaluate(() => window.name)).toBe('pending:NX-DEMO-001');
    await expect(page.getByRole('status').filter({ hasText: 'Артикул скопирован.' })).toHaveCount(0);
    await page.evaluate(() => {
      (window as Window & { __resolveClipboard?: () => void }).__resolveClipboard?.();
    });
    await expect(page.getByRole('status').filter({ hasText: 'Артикул скопирован.' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'Скопируйте его вручную' })).toHaveCount(0);
  });

  test('AT-130: rejected clipboard operation shows a safe manual-copy fallback, never success', async ({ page }) => {
    await openCatalog(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async () => { throw new DOMException('NotAllowedError', 'NotAllowedError'); } },
      });
    });

    await page.getByRole('button', { name: 'Скопировать артикул NX-DEMO-001' }).click();
    await expect(page.getByRole('alert').filter({
      hasText: 'Не удалось автоматически скопировать артикул. Скопируйте его вручную.',
    })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Артикул для ручного копирования' })).toHaveValue('NX-DEMO-001');
    await expect(page.getByRole('status').filter({ hasText: 'Артикул скопирован.' })).toHaveCount(0);
    await expect(page.getByRole('alert')).not.toContainText('NX-DEMO-001');
  });

  test('AT-130: unavailable Clipboard API is treated as failure with manual fallback', async ({ page }) => {
    await openCatalog(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    });

    await page.getByRole('button', { name: 'Скопировать артикул NX-DEMO-001' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Скопируйте его вручную.' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Артикул для ручного копирования' })).toHaveValue('NX-DEMO-001');
    await expect(page.getByRole('status').filter({ hasText: 'Артикул скопирован.' })).toHaveCount(0);
  });

  test('AT-130: a previous identical toast timer cannot dismiss the newer notification', async ({ page }) => {
    await page.clock.install();
    const mocks = await openCatalog(page);
    const exportCsv = page.getByRole('button', { name: 'Выгрузить CSV' });
    const triggerToast = async () => {
      await exportCsv.click();
      await mocks.exportStarted;
      mocks.releaseExport();
      await mocks.exportFinished;
      await expect(page.getByRole('status').filter({ hasText: 'Выгрузка CSV сформирована' })).toBeVisible();
      await expect(exportCsv).toBeEnabled();
    };

    await triggerToast();
    await page.clock.fastForward(2000);
    await triggerToast();
    await page.clock.fastForward(1200);
    await expect(page.getByRole('status').filter({ hasText: 'Выгрузка CSV сформирована' })).toBeVisible();
    await page.clock.fastForward(2100);
    await expect(page.getByRole('status').filter({ hasText: 'Выгрузка CSV сформирована' })).toHaveCount(0);
  });

  test('AT-130: session reset clears the active notification timer', async ({ page }) => {
    await page.clock.install();
    const mocks = await openCatalog(page);
    await page.getByRole('button', { name: 'Выгрузить CSV' }).click();
    await mocks.exportStarted;
    mocks.releaseExport();
    await mocks.exportFinished;
    await expect(page.getByRole('status').filter({ hasText: 'Выгрузка CSV сформирована' })).toBeVisible();

    await page.getByRole('button', { name: 'Выйти' }).click();
    await expect(page.getByRole('button', { name: /Actor A/ })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Выгрузка CSV сформирована' })).toHaveCount(0);
    await page.clock.fastForward(4000);
    await expect(page.getByRole('status').filter({ hasText: 'Выгрузка CSV сформирована' })).toHaveCount(0);
  });
});
