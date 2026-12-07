/**
 * Изолированные HTTP integration tests авторизации.
 * Запуск: npm test
 * Сервер стартует отдельным процессом на временной SQLite DB.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opticstock-auth-http-'));
const dbPath = path.join(tempDir, 'auth-test.sqlite');
const exportDir = path.join(tempDir, 'private-exports');
const raceDbPath = path.join(tempDir, 'initial-setup-race.sqlite');
const raceBarrierDir = path.join(tempDir, 'initial-setup-race-barrier');
fs.mkdirSync(raceBarrierDir);

async function findAvailablePort(): Promise<number> {
  const probe = net.createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => resolve());
  });
  const address = probe.address();
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    throw new Error('Unable to reserve a local test port');
  }
  const availablePort = address.port;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => error ? reject(error) : resolve());
  });
  return availablePort;
}

const port = await findAvailablePort();
const baseUrl = `http://127.0.0.1:${port}`;
const managerPassword = 'Manager-Test-2026!';
const storekeeperPassword = 'Storekeeper-Test-2026!';
const directorPassword = 'Director-Test-2026!';

const child = spawn(
  process.execPath,
  ['./node_modules/tsx/dist/cli.mjs', 'server.ts'],
  {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DB_PATH: dbPath,
      EXPORT_STORAGE_DIR: exportDir,
      PORT: String(port),
      OPTICSTOCK_API_ONLY: '1',
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);

let childOutput = '';
child.stdout.on('data', (chunk) => { childOutput += chunk.toString(); });
child.stderr.on('data', (chunk) => { childOutput += chunk.toString(); });
const raceChildren: Array<ReturnType<typeof spawn>> = [];

async function waitForServer(): Promise<void> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Test server exited early:\n${childOutput}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/auth/bootstrap`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Test server did not become ready:\n${childOutput}`);
}

async function requestAt(
  targetBaseUrl: string,
  route: string,
  options: { method?: string; token?: string; cookie?: string; body?: unknown; requestedWith?: boolean; origin?: string; forwardedFor?: string; exportGrant?: string } = {},
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.requestedWith) headers['X-Requested-With'] = 'OpticStock';
  if (options.origin) headers.Origin = options.origin;
  if (options.forwardedFor) headers['X-Forwarded-For'] = options.forwardedFor;
  if (options.exportGrant) headers['X-Export-Grant'] = options.exportGrant;
  return fetch(`${targetBaseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function request(
  route: string,
  options: { method?: string; token?: string; cookie?: string; body?: unknown; requestedWith?: boolean; origin?: string; forwardedFor?: string; exportGrant?: string } = {},
): Promise<Response> {
  return requestAt(baseUrl, route, options);
}


async function waitForExportJob(token: string, jobId: string): Promise<Record<string, unknown>> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const response = await request('/api/csv/exports/' + encodeURIComponent(jobId), { token });
    assert.equal(response.status, 200, 'requester can observe their own export job');
    const job = await response.json() as Record<string, unknown>;
    if (job.state === 'succeeded') return job;
    if (['failed', 'cancelled', 'expired'].includes(String(job.state))) {
      throw new Error('Export job failed: ' + JSON.stringify(job));
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Export job did not finish before integration test timeout');
}

async function runMultiprocessLoginRateLimitTest(): Promise<void> {
  const workerPort = await findAvailablePort();
  const workerBaseUrl = `http://127.0.0.1:${workerPort}`;
  const worker = spawn(
    process.execPath,
    ['./node_modules/tsx/dist/cli.mjs', 'server.ts'],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DB_PATH: dbPath,
        PORT: String(workerPort),
        OPTICSTOCK_API_ONLY: '1',
        NODE_ENV: 'test',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  let output = '';
  worker.stdout.on('data', (chunk) => { output += chunk.toString(); });
  worker.stderr.on('data', (chunk) => { output += chunk.toString(); });
  raceChildren.push(worker);

  const deadline = Date.now() + 20_000;
  let ready = false;

  while (Date.now() < deadline) {
    if (worker.exitCode !== null) {
      throw new Error(`Login rate-limit worker exited early:\n${output}`);
    }
    try {
      const response = await fetch(`${workerBaseUrl}/api/auth/bootstrap`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      // Второй процесс ещё запускается.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  assert.ok(ready, `Login rate-limit worker did not become ready:\n${output}`);

  const forwardedFor = '198.51.100.77';
  const attempts = Array.from({ length: 20 }, (_, index) => {
    const target = index % 2 === 0 ? baseUrl : workerBaseUrl;
    return requestAt(target, '/api/auth/login', {
      method: 'POST',
      forwardedFor,
      body: {
        memberId: 'multi-process-rate-limit-test',
        password: 'Wrong-Password-2026!',
      },
    });
  });

  const responses = await Promise.all(attempts);
  const statuses = responses.map((response) => response.status);
  const unauthorized = statuses.filter((status) => status === 401).length;
  const limited = statuses.filter((status) => status === 429).length;

  assert.equal(
    unauthorized,
    10,
    `Expected exactly 10 permitted failures across two processes; got ${unauthorized}; statuses=${statuses.join(',')}; worker=${output}`,
  );
  assert.equal(
    limited,
    10,
    `Expected exactly 10 rate-limited requests across two processes; got ${limited}; statuses=${statuses.join(',')}; worker=${output}`,
  );

  console.log('Multi-process login rate-limit test passed (10 HTTP 401, 10 HTTP 429).');
}

async function runMultiprocessInitialSetupRace(): Promise<void> {
  const sourceDb = new Database(dbPath);
  try {
    await sourceDb.backup(raceDbPath);
  } finally {
    sourceDb.close();
  }

  const workers: Array<{
    worker: ReturnType<typeof spawn>;
    workerBaseUrl: string;
    getOutput: () => string;
  }> = [];

  async function startRaceWorker(workerId: 'a' | 'b') {
    const workerPort = await findAvailablePort();
    const workerBaseUrl = `http://127.0.0.1:${workerPort}`;
    const worker = spawn(
      process.execPath,
      ['./node_modules/tsx/dist/cli.mjs', 'server/initial-setup-race-server.ts'],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          DB_PATH: raceDbPath,
          PORT: String(workerPort),
          OPTICSTOCK_API_ONLY: '1',
          NODE_ENV: 'test',
          RACE_BARRIER_DIR: raceBarrierDir,
          RACE_WORKER_ID: workerId,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let output = '';
    worker.stdout.on('data', (chunk) => { output += chunk.toString(); });
    worker.stderr.on('data', (chunk) => { output += chunk.toString(); });
    raceChildren.push(worker);
    const entry = { worker, workerBaseUrl, getOutput: () => output };
    workers.push(entry);

    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      if (worker.exitCode !== null) {
        throw new Error(`Multi-process test server exited early:\n${entry.getOutput()}`);
      }
      try {
        const response = await fetch(`${workerBaseUrl}/api/team`);
        if (response.status === 401) return entry;
      } catch {
        // Server is still starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Multi-process test server did not become ready:\n${entry.getOutput()}`);
  }

  // Start sequentially so SQLite initialization itself is not part of the race.
  await startRaceWorker('a');
  await startRaceWorker('b');

  const body = {
    directorPassword: 'Director-Race-Process-2026!',
    memberPasswords: {
      'usr-manager-1': 'Manager-Race-Process-2026!',
    },
  };
  const responses = await Promise.all(workers.map((entry) =>
    requestAt(entry.workerBaseUrl, '/api/auth/setup', { method: 'POST', body }),
  ));
  const statuses = responses.map((response) => response.status).sort();
  const responseBodies = await Promise.all(responses.map((response) => response.text()));
  assert.deepEqual(
    statuses,
    [200, 409],
    `two separate Node processes sharing one SQLite file must produce one success and one HTTP 409; statuses=${statuses.join(',')}; bodies=${responseBodies.join(' | ')}; workers=${workers.map((entry) => entry.getOutput()).join(' | ')}`,
  );

  const resultDb = new Database(raceDbPath);
  try {
    const director = resultDb.prepare(
      "SELECT has_password, password_hash FROM users WHERE user_id = 'user:usr-director'",
    ).get() as { has_password: number; password_hash: string | null };
    assert.equal(director.has_password, 1);
    assert.ok(director.password_hash);
  } finally {
    resultDb.close();
  }

  console.log('Multi-process initial setup race test passed (one HTTP 200, one HTTP 409).');
}

async function run(): Promise<void> {
  await waitForServer();
  await runMultiprocessInitialSetupRace();

  const publicBootstrapResponse = await request('/api/auth/bootstrap');
  assert.equal(publicBootstrapResponse.status, 200);
  const publicBootstrap = await publicBootstrapResponse.json() as {
    needsInitialSetup: boolean;
    accounts: Array<Record<string, unknown>>;
    setupAccounts: Array<Record<string, unknown>>;
  };
  assert.equal(publicBootstrap.needsInitialSetup, true,
    'fresh test database must report that initial setup is required');
  assert.ok(publicBootstrap.accounts.length > 0);
  for (const account of [...publicBootstrap.accounts, ...publicBootstrap.setupAccounts]) {
    assert.deepEqual(Object.keys(account).sort(), ['id', 'name'],
      'public account hints expose only id and display name');
  }
  assert.ok(!publicBootstrap.setupAccounts.some((account) => account.id === 'usr-director'),
    'initial setup list excludes the director account');

  const unauthenticated = await request('/api/team');
  assert.equal(unauthenticated.status, 401, 'unauthenticated API request must be rejected');

  const shortDirectorSetup = await request('/api/auth/setup', {
    method: 'POST',
    body: { directorPassword: '1234567' },
  });
  assert.equal(shortDirectorSetup.status, 400, 'new director password shorter than 8 characters is rejected');

  const shortMemberSetup = await request('/api/auth/setup', {
    method: 'POST',
    body: {
      directorPassword,
      memberPasswords: { 'usr-manager-1': '1234567' },
    },
  });
  assert.equal(shortMemberSetup.status, 400, 'new employee password shorter than 8 characters is rejected');

  const setupBody = {
    directorPassword,
    memberPasswords: {
      'usr-manager-1': managerPassword,
      'usr-storekeeper': storekeeperPassword,
    },
  };
  const concurrentSetupResponses = await Promise.all([
    request('/api/auth/setup', { method: 'POST', body: setupBody }),
    request('/api/auth/setup', { method: 'POST', body: setupBody }),
  ]);
  const setupStatuses = concurrentSetupResponses.map((response) => response.status).sort();
  assert.deepEqual(setupStatuses, [200, 409],
    'only one concurrent initial setup request may succeed');
  const setup = concurrentSetupResponses.find((response) => response.status === 200)!;
  const directorSession = await setup.json() as { token: string };
  assert.ok(directorSession.token, 'setup should issue an admin session token');

  const completedBootstrapResponse = await request('/api/auth/bootstrap');
  assert.equal(completedBootstrapResponse.status, 200);
  const completedBootstrap = await completedBootstrapResponse.json() as {
    needsInitialSetup: boolean;
    setupAccounts: Array<Record<string, unknown>>;
  };
  assert.equal(completedBootstrap.needsInitialSetup, false,
    'bootstrap must report setup complete after admin password is set');
  assert.deepEqual(completedBootstrap.setupAccounts, [],
    'initial setup account hints must disappear after setup completes');

  // Create a temporary legacy account explicitly; manager2 is no longer part of the MVP default team.
  const legacyEmployeeResponse = await request('/api/team', {
    method: 'POST',
    token: directorSession.token,
    body: {
      name: 'Legacy Manager',
      login: 'legacy_manager',
      role: 'manager',
      password: 'Legacy-Temp-2026!',
    },
  });
  assert.equal(legacyEmployeeResponse.status, 201, 'admin can create a temporary legacy test account');
  const legacyEmployee = await legacyEmployeeResponse.json() as { id: string };

  // Simulate a pre-existing legacy account with a short password. Login must remain compatible.
  const legacyPassword = 'oldpw';
  const legacySalt = crypto.randomBytes(16).toString('hex');
  const legacyHash = crypto.scryptSync(legacyPassword, legacySalt, 32).toString('hex');
  const legacyDb = new Database(dbPath);
  legacyDb.prepare(
    'UPDATE users SET password_hash = ?, has_password = 1 WHERE user_id = (SELECT user_id FROM memberships WHERE membership_id = ?)',
  ).run(`${legacySalt}:${legacyHash}`, legacyEmployee.id);
  legacyDb.close();

  const repeatedSetup = await request('/api/auth/setup', {
    method: 'POST',
    body: { directorPassword: 'Another-Director-Password!' },
  });
  assert.equal(repeatedSetup.status, 409, 'repeated setup must be rejected');

  const managerLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-manager-1', password: managerPassword },
  });
  assert.equal(managerLogin.status, 200, 'manager password login should succeed');
  const managerSession = await managerLogin.json() as { token: string };
  assert.ok(managerSession.token);
  const identityDb = new Database(dbPath);
  try {
    const identityRow = identityDb.prepare(
      'SELECT user_id, active_membership_id FROM sessions WHERE token_hash = ?',
    ).get(crypto.createHash('sha256').update(managerSession.token, 'utf8').digest('hex')) as
      | { user_id: string; active_membership_id: string }
      | undefined;
    assert.deepEqual(identityRow, {
      user_id: 'user:usr-manager-1',
      active_membership_id: 'usr-manager-1',
    }, 'HTTP login session is bound to server-resolved User and Membership');
  } finally {
    identityDb.close();
  }

  // W1-TENANT-DATA-01: two authenticated tenants must remain isolated on direct HTTP paths.
  const tenantAProductResponse = await request('/api/products', {
    method: 'POST',
    token: directorSession.token,
    body: {
      tenantId: 'tenant-b',
      sku: 'HTTP-TENANT-A-ONLY',
      name: 'Tenant A HTTP fixture',
      category: 'Test',
      subcategory: '',
      pricesUsd: { stop: 1, partner: 1, wholesale: 1, retail: 1, site: 1 },
      initialStock: { msk: 5, spb: 0, rov: 0 },
    },
  });
  assert.equal(tenantAProductResponse.status, 201, 'tenant A can create its own product even if body spoofs tenant B');
  const tenantAProduct = await tenantAProductResponse.json() as { id: string; sku: string };

  const unassignedOnlyProductResponse = await request('/api/products', {
    method: 'POST',
    token: directorSession.token,
    body: {
      sku: 'HTTP-UNASSIGNED-ONLY',
      name: 'Unassigned warehouse-only fixture',
      category: 'Test',
      subcategory: '',
      pricesUsd: { stop: 10, partner: 11, wholesale: 12, retail: 13, site: 14 },
      initialStock: { msk: 0, spb: 0, rov: 5 },
    },
  });
  assert.equal(unassignedOnlyProductResponse.status, 201);


  const tenantBPassword = 'Tenant-B-Password-2026!';
  const tenantBSalt = crypto.randomBytes(16).toString('hex');
  const tenantBHash = crypto.scryptSync(tenantBPassword, tenantBSalt, 32).toString('hex');
  const tenantDb = new Database(dbPath);
  tenantDb.pragma('foreign_keys = ON');
  try {
    tenantDb.prepare(`
      INSERT INTO tenants (tenant_id, name, status, created_at)
      VALUES ('tenant-b', 'Synthetic Tenant B', 'active', '2026-01-01T00:00:00.000Z')
    `).run();
    tenantDb.prepare(`
      INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
      VALUES ('user:tenant-b-director', 'tenant_b_director', ?, 1, NULL, 0, 'active', '2026-01-01T00:00:00.000Z')
    `).run(`${tenantBSalt}:${tenantBHash}`);
    tenantDb.prepare(`
      INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
      VALUES ('membership-tenant-b-director', 'tenant-b', 'user:tenant-b-director',
        'Tenant B Director', 'admin', 'Director', 'active', '2026-01-01T00:00:00.000Z')
    `).run();
    tenantDb.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-tenant-b', 'tenant-b', 'TEN-B', 'Tenant B City', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    tenantDb.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-tenant-b2', 'tenant-b', 'TEN-B2', 'Tenant B City 2', 'B2', '', 1, 1, '2026-01-01T00:00:00.000Z')
    `).run();
    tenantDb.prepare(`
      INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
        min_stock, is_archived, version, updated_at)
      VALUES ('product-tenant-b', 'tenant-b', 'HTTP-TENANT-B-ONLY', 'Tenant B HTTP fixture',
        'Test', '', '', 1, 1, 1, 1, 1, 0, 0, 1, '2026-01-01T00:00:00.000Z')
    `).run();
    tenantDb.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-tenant-b', 'warehouse-tenant-b', 9, 0, 0)
    `).run();
    tenantDb.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-tenant-b', 'warehouse-tenant-b2', 0, 0, 0)
    `).run();
    tenantDb.prepare(`
      INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, warehouse_id,
        product_id, sku, quantity_delta, details)
      VALUES ('tenant-b', 'http-tenant-b-ledger', '2026-01-01T00:00:00.000Z', 'stock_in',
        'Tenant B actor', 'admin', 'warehouse-tenant-b', 'product-tenant-b',
        'HTTP-TENANT-B-ONLY', 9, 'tenant B only ledger event')
    `).run();
    tenantDb.prepare("INSERT INTO settings (tenant_id, key, value) VALUES ('tenant-b', 'fx', ?)")
      .run(JSON.stringify({
        usdToRub: 98.5, cbrRate: 98.5, markupPercent: 0, manualOverride: null,
        source: 'Synthetic tenant B', updatedAt: '2026-01-01T00:00:00.000Z', cbrDate: '2026-01-01',
      }));
    tenantDb.prepare(`
      INSERT INTO fx_rates
        (id, tenant_id, cbr_rate, effective_rate, manual_override, markup_percent, source, rate_date, fetched_at, actor_name)
      VALUES (81, 'tenant-b', 98.5, 98.5, NULL, 0, 'Synthetic tenant B', '2026-01-01',
        '2026-01-01T00:00:00.000Z', 'Tenant B actor')
    `).run();
    tenantDb.prepare("INSERT INTO sequences (tenant_id, name, value) VALUES ('tenant-b', 'transfer', 100), ('tenant-b', 'reserve', 500)").run();
    tenantDb.prepare(`
      INSERT INTO inbound_transit_review_items
        (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity,
         status, sender, destination_warehouse_id, created_at, updated_at)
      VALUES ('inbound-tenant-b', 'tenant-b', 'http-hash-b', 'tenant-b.csv', 1, 'HTTP-TENANT-B-ONLY',
        'Tenant B inbound item', 2, 'requires_details', 'Synthetic supplier', 'warehouse-tenant-b',
        '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
    `).run();
  } finally {
    tenantDb.close();
  }

  const tenantBLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { login: 'tenant_b_director', password: tenantBPassword },
  });
  assert.equal(tenantBLogin.status, 200, 'globally unique login resolves the single active tenant B membership');
  const tenantBSession = await tenantBLogin.json() as { token: string };

  const beforeCrossTenantBusiness = new Database(dbPath);
  const crossTenantBusinessBefore = {
    stock: beforeCrossTenantBusiness.prepare(
      "SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'product-tenant-b' AND warehouse_id = 'warehouse-tenant-b'",
    ).get(),
    reservations: (beforeCrossTenantBusiness.prepare("SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = 'tenant-b'").get() as { c: number }).c,
    transfers: (beforeCrossTenantBusiness.prepare("SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = 'tenant-b'").get() as { c: number }).c,
    ledger: (beforeCrossTenantBusiness.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c,
  };
  beforeCrossTenantBusiness.close();

  const deniedForeignReserve = await request('/api/reserves', {
    method: 'POST',
    token: directorSession.token,
    body: {
      tenantId: 'tenant-b', productId: 'product-tenant-b', warehouseId: 'warehouse-tenant-b',
      quantity: 1, clientName: 'Foreign tenant client', priceTier: 'wholesale', comment: 'cross-tenant attempt',
    },
  });
  assert.equal(deniedForeignReserve.status, 404, 'tenant A cannot reserve a tenant B product by guessed ID');

  const deniedForeignTransfer = await request('/api/transfers', {
    method: 'POST',
    token: directorSession.token,
    body: {
      tenantId: 'tenant-b', productId: 'product-tenant-b',
      fromWarehouse: 'warehouse-tenant-b', toWarehouse: 'warehouse-tenant-b2',
      quantity: 1, comment: 'cross-tenant attempt',
    },
  });
  assert.equal(deniedForeignTransfer.status, 404, 'tenant A cannot transfer a tenant B product by guessed ID');

  const afterCrossTenantBusiness = new Database(dbPath);
  const crossTenantBusinessAfter = {
    stock: afterCrossTenantBusiness.prepare(
      "SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'product-tenant-b' AND warehouse_id = 'warehouse-tenant-b'",
    ).get(),
    reservations: (afterCrossTenantBusiness.prepare("SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = 'tenant-b'").get() as { c: number }).c,
    transfers: (afterCrossTenantBusiness.prepare("SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = 'tenant-b'").get() as { c: number }).c,
    ledger: (afterCrossTenantBusiness.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c,
  };
  afterCrossTenantBusiness.close();
  assert.deepEqual(crossTenantBusinessAfter, crossTenantBusinessBefore,
    'denied reservation/transfer attempts leave tenant B stock, documents and ledger unchanged');

  const tenantAInboundHttp = await request('/api/inbound-transit/review?tenantId=tenant-b', { token: directorSession.token });
  assert.equal(tenantAInboundHttp.status, 200);
  assert.deepEqual(await tenantAInboundHttp.json(), [], 'tenant A cannot list tenant B inbound review rows');

  const tenantBInboundHttp = await request('/api/inbound-transit/review?tenantId=tenant-legacy-default', { token: tenantBSession.token });
  assert.equal(tenantBInboundHttp.status, 200);
  assert.deepEqual(((await tenantBInboundHttp.json()) as Array<{ id: string }>).map((item) => item.id), ['inbound-tenant-b'],
    'tenant B can list its own inbound review rows');

  const tenantAFxHistoryHttp = await request('/api/fx-rate/history?tenantId=tenant-b', { token: directorSession.token });
  assert.equal(tenantAFxHistoryHttp.status, 200);
  const tenantAFxHistory = await tenantAFxHistoryHttp.json() as Array<{ source: string }>;
  assert.ok(!tenantAFxHistory.some((item) => item.source === 'Synthetic tenant B'),
    'tenant A FX history excludes tenant B entries while retaining its own system history');

  const tenantBFxHistoryHttp = await request('/api/fx-rate/history?tenantId=tenant-legacy-default', { token: tenantBSession.token });
  assert.equal(tenantBFxHistoryHttp.status, 200);
  assert.deepEqual(((await tenantBFxHistoryHttp.json()) as Array<{ id: number }>).map((item) => item.id), [81],
    'tenant B can read its own FX history');

  const tenantAProductsHttp = await request('/api/products?tenantId=tenant-b&search=HTTP-TENANT', {
    token: directorSession.token,
  });
  assert.equal(tenantAProductsHttp.status, 200);
  const tenantAProductsPayload = await tenantAProductsHttp.json() as { items: Array<{ id: string; sku: string }>; total: number };
  assert.ok(tenantAProductsPayload.items.some((item) => item.id === tenantAProduct.id));
  assert.ok(!tenantAProductsPayload.items.some((item) => item.id === 'product-tenant-b'));
  assert.ok(!tenantAProductsPayload.items.some((item) => item.sku === 'HTTP-TENANT-B-ONLY'));

  const tenantBProductsHttp = await request('/api/products?tenantId=tenant-legacy-default&search=HTTP-TENANT', {
    token: tenantBSession.token,
  });
  assert.equal(tenantBProductsHttp.status, 200);
  const tenantBProductsPayload = await tenantBProductsHttp.json() as { items: Array<{ id: string; sku: string }>; total: number };
  assert.deepEqual(tenantBProductsPayload.items.map((item) => item.id), ['product-tenant-b']);
  assert.ok(!tenantBProductsPayload.items.some((item) => item.id === tenantAProduct.id));

  const tenantALedgerHttp = await request('/api/ledger?tenantId=tenant-b&search=HTTP-TENANT-B-ONLY', {
    token: directorSession.token,
  });
  assert.equal(tenantALedgerHttp.status, 200);
  assert.equal(((await tenantALedgerHttp.json()) as { total: number }).total, 0,
    'ledger search/count does not reveal tenant B rows to tenant A');
  const tenantBLedgerHttp = await request('/api/ledger?tenantId=tenant-legacy-default&search=HTTP-TENANT-B-ONLY', {
    token: tenantBSession.token,
  });
  assert.equal(tenantBLedgerHttp.status, 200);
  assert.equal(((await tenantBLedgerHttp.json()) as { total: number }).total, 1,
    'tenant B ledger search/count remains available inside tenant B');

  const tenantBStateHttp = await request('/api/state?tenantId=tenant-legacy-default', { token: tenantBSession.token });
  assert.equal(tenantBStateHttp.status, 200);
  const tenantBState = await tenantBStateHttp.json() as { products: Array<{ id: string }>; warehouses: Array<{ id: string }> };
  assert.deepEqual(tenantBState.products.map((item) => item.id), ['product-tenant-b']);
  assert.deepEqual(tenantBState.warehouses.map((item) => item.id), ['warehouse-tenant-b', 'warehouse-tenant-b2']);

  const foreignStockDbBefore = new Database(dbPath);
  const foreignStockBefore = foreignStockDbBefore.prepare(
    "SELECT stock FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'product-tenant-b' AND warehouse_id = 'warehouse-tenant-b'",
  ).get() as { stock: number };
  foreignStockDbBefore.close();
  const deniedForeignMutation = await request('/api/stock/adjust', {
    method: 'POST',
    token: directorSession.token,
    body: {
      tenantId: 'tenant-b',
      productId: 'product-tenant-b',
      warehouseId: 'warehouse-tenant-b',
      mode: 'in',
      quantity: 3,
      comment: 'cross-tenant direct HTTP attempt',
    },
  });
  assert.equal(deniedForeignMutation.status, 404, 'tenant A cannot mutate a guessed tenant B product/warehouse ID');
  const foreignStockDbAfter = new Database(dbPath);
  const foreignStockAfter = foreignStockDbAfter.prepare(
    "SELECT stock FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'product-tenant-b' AND warehouse_id = 'warehouse-tenant-b'",
  ).get() as { stock: number };
  foreignStockDbAfter.close();
  assert.deepEqual(foreignStockAfter, foreignStockBefore, 'denied cross-tenant mutation has no side effects');

  const tenantBStockUpdate = await request('/api/stock/adjust', {
    method: 'POST',
    token: tenantBSession.token,
    body: {
      tenantId: 'tenant-legacy-default',
      productId: 'product-tenant-b',
      warehouseId: 'warehouse-tenant-b',
      mode: 'in',
      quantity: 2,
      comment: 'tenant B own stock update',
    },
  });
  assert.equal(tenantBStockUpdate.status, 200, 'tenant B can update its own stock despite body spoofing tenant A');

  const tenantBBootstrap = await request('/api/auth/bootstrap', { token: tenantBSession.token });
  assert.equal(tenantBBootstrap.status, 200);
  const tenantBBootstrapPayload = await tenantBBootstrap.json() as { accounts: Array<{ id: string }> };
  assert.deepEqual(tenantBBootstrapPayload.accounts.map((account) => account.id), ['membership-tenant-b-director'],
    'authenticated bootstrap resolves account hints inside the session tenant');

  const legacySyncExport = await request('/api/csv/export?tenantId=tenant-b', { token: directorSession.token });
  assert.equal(legacySyncExport.status, 410, 'legacy synchronous export is disabled');

  const managerExport = await request('/api/csv/exports', {
    method: 'POST', token: managerSession.token, body: { operationId: crypto.randomUUID() },
  });
  assert.equal(managerExport.status, 403, 'Manager cannot create a company-wide catalogue export');

  const tenantAExportCreate = await request('/api/csv/exports', {
    method: 'POST', token: directorSession.token, body: { operationId: crypto.randomUUID() },
  });
  assert.equal(tenantAExportCreate.status, 202, 'Director export submission returns an observable job');
  const tenantAJob = await tenantAExportCreate.json() as { jobId: string };
  const tenantAJobDone = await waitForExportJob(directorSession.token, tenantAJob.jobId);
  assert.equal(tenantAJobDone.state, 'succeeded');
  assert.ok(Number(tenantAJobDone.rowCount) >= 1);
  const tenantACrossTenantJob = await request('/api/csv/exports/' + tenantAJob.jobId, { token: tenantBSession.token });
  assert.equal(tenantACrossTenantJob.status, 404, 'job IDs cannot cross tenant boundaries');

  const grantResponse = await request('/api/csv/exports/' + tenantAJob.jobId + '/download-grant', {
    method: 'POST', token: directorSession.token,
  });
  assert.equal(grantResponse.status, 200, 'authorized Director receives a short-lived download grant');
  const downloadGrant = await grantResponse.json() as { grant: string };
  assert.equal(downloadGrant.grant.length, 43, 'grant contains 256 bits of unguessable token material');
  const tenantACsv = await request('/api/csv/exports/' + tenantAJob.jobId + '/file', {
    token: directorSession.token, exportGrant: downloadGrant.grant,
  });
  assert.equal(tenantACsv.status, 200);
  const tenantACsvText = await tenantACsv.text();
  assert.ok(tenantACsvText.includes('HTTP-TENANT-A-ONLY'));
  assert.ok(!tenantACsvText.includes('HTTP-TENANT-B-ONLY'));
  const replayedDownload = await request('/api/csv/exports/' + tenantAJob.jobId + '/file', {
    token: directorSession.token, exportGrant: downloadGrant.grant,
  });
  assert.equal(replayedDownload.status, 403, 'download grant is single-use');

  const tenantBExportCreate = await request('/api/csv/exports', {
    method: 'POST', token: tenantBSession.token, body: { operationId: crypto.randomUUID() },
  });
  assert.equal(tenantBExportCreate.status, 202);
  const tenantBJob = await tenantBExportCreate.json() as { jobId: string };
  await waitForExportJob(tenantBSession.token, tenantBJob.jobId);
  const tenantBGrantResponse = await request('/api/csv/exports/' + tenantBJob.jobId + '/download-grant', {
    method: 'POST', token: tenantBSession.token,
  });
  const tenantBGrant = await tenantBGrantResponse.json() as { grant: string };
  const tenantBCsv = await request('/api/csv/exports/' + tenantBJob.jobId + '/file', {
    token: tenantBSession.token, exportGrant: tenantBGrant.grant,
  });
  assert.equal(tenantBCsv.status, 200);
  const tenantBCsvText = await tenantBCsv.text();
  assert.ok(tenantBCsvText.includes('HTTP-TENANT-B-ONLY'));
  assert.ok(!tenantBCsvText.includes('HTTP-TENANT-A-ONLY'));

  // Destructive CSV replace-all is disabled at the HTTP boundary until preview/validate/confirm exists.
  const readReplaceAllState = () => {
    const snapshotDb = new Database(dbPath);
    try {
      return {
        product: snapshotDb.prepare(`
          SELECT p.sku, p.is_archived, sl.stock, sl.transit, sl.reserve
          FROM products p
          JOIN stock_levels sl ON sl.tenant_id = p.tenant_id AND sl.product_id = p.id
          WHERE p.tenant_id = 'tenant-legacy-default' AND p.id = ?
          ORDER BY sl.warehouse_id
        `).all(tenantAProduct.id),
        activeReservations: (snapshotDb.prepare(
          "SELECT COUNT(*) AS c FROM reservations WHERE tenant_id = 'tenant-legacy-default' AND status = 'active'",
        ).get() as { c: number }).c,
        inTransitTransfers: (snapshotDb.prepare(
          "SELECT COUNT(*) AS c FROM transfers WHERE tenant_id = 'tenant-legacy-default' AND status = 'in_transit'",
        ).get() as { c: number }).c,
        ledgerEntries: (snapshotDb.prepare(
          "SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-legacy-default'",
        ).get() as { c: number }).c,
      };
    } finally {
      snapshotDb.close();
    }
  };
  const replaceAllStateBefore = readReplaceAllState();
  const blockedReplaceAll = await request('/api/csv/import', {
    method: 'POST',
    token: directorSession.token,
    body: {
      csvText: 'Артикул,Наименование\\nREPLACE-ALL-ATTEMPT,Must not import',
      mode: 'replace_all',
    },
  });
  assert.equal(blockedReplaceAll.status, 409, 'replace_all is rejected before reaching the mutating store operation');
  assert.deepEqual(await blockedReplaceAll.json(), {
    error: 'Полная замена каталога временно отключена до реализации безопасного подтверждения импорта',
    code: 'CSV_REPLACE_ALL_DISABLED',
  });
  assert.deepEqual(readReplaceAllState(), replaceAllStateBefore,
    'blocked replace_all leaves products, stock, reservations, transfers and ledger unchanged');

  // A second active membership makes login/session resolution ambiguous; the existing session fails closed.
  const ambiguityDb = new Database(dbPath);
  ambiguityDb.prepare(`
    INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
    VALUES ('membership-tenant-b-second', 'tenant-legacy-default', 'user:tenant-b-director',
      'Tenant B second membership', 'manager', 'Manager', 'active', '2026-01-02T00:00:00.000Z')
  `).run();
  ambiguityDb.close();
  const ambiguousTenantSession = await request('/api/products', { token: tenantBSession.token });
  assert.equal(ambiguousTenantSession.status, 401,
    'a session fails closed when its User acquires more than one active Membership');

  const managerTeamRead = await request('/api/team', { token: managerSession.token });
  assert.equal(managerTeamRead.status, 403, 'manager cannot read the full team directory');

  const managerCompanyProfile = await request('/api/company-profile', { token: managerSession.token });
  assert.equal(managerCompanyProfile.status, 403, 'manager cannot read or edit company legal details');

  const initialCompanyProfile = await request('/api/company-profile', { token: directorSession.token });
  assert.equal(initialCompanyProfile.status, 200);
  assert.deepEqual(await initialCompanyProfile.json(), { name: '', inn: '', updatedAt: null });

  const savedCompanyProfile = await request('/api/company-profile', {
    method: 'PATCH',
    token: directorSession.token,
    body: { name: 'ООО «НСКом»', inn: '1234567890' },
  });
  assert.equal(savedCompanyProfile.status, 200, 'director can save the company profile');
  const savedCompany = await savedCompanyProfile.json() as { name: string; inn: string };
  assert.equal(savedCompany.name, 'ООО «НСКом»');
  assert.equal(savedCompany.inn, '1234567890');

  const invalidCompanyProfile = await request('/api/company-profile', {
    method: 'PATCH',
    token: directorSession.token,
    body: { name: 'ООО «НСКом»', inn: '12345' },
  });
  assert.equal(invalidCompanyProfile.status, 400, 'invalid INN is rejected by the API');

  const persistedCompanyProfile = await request('/api/company-profile', { token: directorSession.token });
  assert.equal(persistedCompanyProfile.status, 200);
  const persistedCompany = await persistedCompanyProfile.json() as { name: string; inn: string };
  assert.equal(persistedCompany.inn, '1234567890', 'invalid update does not overwrite the saved INN');

  const managerStateResponse = await request('/api/state', { token: managerSession.token });
  assert.equal(managerStateResponse.status, 200);
  const managerState = await managerStateResponse.json() as {
    teamMembers: unknown[];
    accountOptions: Array<Record<string, unknown>>;
  };
  assert.deepEqual(managerState.teamMembers, [],
    'non-admin state snapshot omits the full team directory');
  assert.ok(managerState.accountOptions.length > 0);
  for (const account of managerState.accountOptions) {
    assert.deepEqual(Object.keys(account).sort(), ['id', 'name'],
      'account switch options expose only id and display name');
  }


  // W1-WH-PROJECTION-01: direct HTTP least-privilege projection for Warehousekeeper.
  const grantMsk = await request('/api/warehouse-grants', {
    method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'HTTP projection source grant' },
  });
  assert.equal(grantMsk.status, 201, 'Director grants the source warehouse');
  const grantSpb = await request('/api/warehouse-grants', {
    method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'HTTP projection destination grant' },
  });
  assert.equal(grantSpb.status, 201, 'Director grants the destination warehouse');

  const reserveForProjection = await request('/api/reserves', {
    method: 'POST', token: directorSession.token,
    body: {
      productId: tenantAProduct.id, warehouseId: 'msk', quantity: 1,
      clientName: 'PRIVATE-CUSTOMER-MUST-NOT-LEAK', priceTier: 'wholesale',
      comment: 'PRIVATE-RESERVATION-COMMENT-MUST-NOT-LEAK',
    },
  });
  assert.equal(reserveForProjection.status, 201, 'Director creates synthetic reservation fixture');

  const projectionStorekeeperLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(projectionStorekeeperLogin.status, 200, 'Warehousekeeper login succeeds');
  const projectionStorekeeperSession = await projectionStorekeeperLogin.json() as { token: string };
  assert.ok(projectionStorekeeperSession.token);

  const transferForProjection = await request('/api/transfers', {
    method: 'POST', token: projectionStorekeeperSession.token,
    body: {
      productId: tenantAProduct.id, fromWarehouse: 'msk', toWarehouse: 'spb',
      quantity: 1, comment: 'PRIVATE-TRANSFER-COMMENT-MUST-NOT-LEAK',
    },
  });
  assert.equal(transferForProjection.status, 201, 'Warehousekeeper can dispatch with both active grants');

  const beforeProjectionReads = new Database(dbPath);
  const projectionCountsBefore = {
    ledger: (beforeProjectionReads.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-legacy-default'").get() as { c: number }).c,
    fx: (beforeProjectionReads.prepare("SELECT COUNT(*) AS c FROM fx_rates WHERE tenant_id = 'tenant-legacy-default'").get() as { c: number }).c,
  };
  beforeProjectionReads.close();

  const storekeeperStateResponse = await request('/api/state?tenantId=tenant-b&warehouseId=rov', {
    token: projectionStorekeeperSession.token,
  });
  assert.equal(storekeeperStateResponse.status, 200);
  const storekeeperState = await storekeeperStateResponse.json() as Record<string, any>;
  assert.equal(storekeeperState.role, 'storekeeper');
  assert.deepEqual(storekeeperState.warehouses.map((w: { id: string }) => w.id), ['msk', 'spb']);
  assert.ok(storekeeperState.products.some((p: { id: string }) => p.id === tenantAProduct.id));
  assert.ok(!storekeeperState.products.some((p: { sku: string }) => p.sku === 'HTTP-UNASSIGNED-ONLY'));
  assert.ok(!storekeeperState.products.some((p: { sku: string }) => p.sku === 'HTTP-TENANT-B-ONLY'),
    'Warehousekeeper projection excludes foreign-tenant product rows');
  assert.ok(storekeeperState.transfers.length === 1);
  assert.ok(storekeeperState.reservations.length === 1);
  const forbiddenProjectionKeys = new Set([
    'pricesUsd', 'fx', 'ledgerCount', 'accountOptions', 'teamMembers', 'clientName',
    'priceTier', 'comment', 'createdBy', 'createdByRole', 'completedBy', 'address',
  ]);
  const collectKeys = (value: unknown, found = new Set<string>()): Set<string> => {
    if (Array.isArray(value)) value.forEach((item) => collectKeys(item, found));
    else if (value && typeof value === 'object') {
      for (const [key, nested] of Object.entries(value)) {
        found.add(key);
        collectKeys(nested, found);
      }
    }
    return found;
  };
  for (const key of forbiddenProjectionKeys) {
    assert.ok(!collectKeys(storekeeperState).has(key), `Warehousekeeper state must not contain ${key}`);
  }
  assert.ok(!JSON.stringify(storekeeperState).includes('PRIVATE-CUSTOMER-MUST-NOT-LEAK'));
  assert.ok(!JSON.stringify(storekeeperState).includes('PRIVATE-RESERVATION-COMMENT-MUST-NOT-LEAK'));
  assert.ok(!JSON.stringify(storekeeperState).includes('PRIVATE-TRANSFER-COMMENT-MUST-NOT-LEAK'));

  const storekeeperProductsResponse = await request(
    '/api/products?search=HTTP-TENANT-A-ONLY&warehouseId=rov&tenantId=tenant-b&page=1&limit=200',
    { token: projectionStorekeeperSession.token },
  );
  assert.equal(storekeeperProductsResponse.status, 200);
  const storekeeperProducts = await storekeeperProductsResponse.json() as {
    items: Array<Record<string, any>>; total: number;
  };
  assert.equal(storekeeperProducts.total, 1);
  assert.ok(!('pricesUsd' in storekeeperProducts.items[0]));
  assert.deepEqual(Object.keys(storekeeperProducts.items[0].warehouses).sort(), ['msk', 'spb']);

  const hiddenStorekeeperProducts = await request('/api/products?search=HTTP-UNASSIGNED-ONLY&warehouseId=rov', {
    token: projectionStorekeeperSession.token,
  });
  assert.equal(hiddenStorekeeperProducts.status, 200);
  assert.equal(((await hiddenStorekeeperProducts.json()) as { total: number }).total, 0,
    'search/count cannot reveal products stocked only in an unassigned warehouse');

  const storekeeperWarehouses = await request('/api/warehouses?warehouseId=rov', {
    token: projectionStorekeeperSession.token,
  });
  assert.equal(storekeeperWarehouses.status, 200);
  assert.deepEqual(((await storekeeperWarehouses.json()) as Array<{ id: string }>).map((w) => w.id), ['msk', 'spb']);

  assert.equal((await request('/api/fx-rate', { token: projectionStorekeeperSession.token })).status, 403);
  assert.equal((await request('/api/ledger', { token: projectionStorekeeperSession.token })).status, 403);
  assert.equal((await request('/api/csv/export', { token: projectionStorekeeperSession.token })).status, 403);
  assert.equal((await request('/api/state')).status, 401);

  const afterProjectionReads = new Database(dbPath);
  const projectionCountsAfter = {
    ledger: (afterProjectionReads.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-legacy-default'").get() as { c: number }).c,
    fx: (afterProjectionReads.prepare("SELECT COUNT(*) AS c FROM fx_rates WHERE tenant_id = 'tenant-legacy-default'").get() as { c: number }).c,
  };
  afterProjectionReads.close();
  assert.deepEqual(projectionCountsAfter, projectionCountsBefore,
    'Warehousekeeper GET projection and denied read surfaces do not write ledger or FX history');

  const directorProductProjection = await request('/api/products?search=HTTP-TENANT-A-ONLY', {
    token: directorSession.token,
  });
  assert.equal(directorProductProjection.status, 200);
  const directorProductsBody = await directorProductProjection.json() as { items: Array<Record<string, unknown>> };
  assert.ok('pricesUsd' in directorProductsBody.items[0], 'Director product response retains commercial tiers');

  const managerFxCurrent = await request('/api/fx-rate', { token: managerSession.token });
  assert.equal(managerFxCurrent.status, 200, 'Manager current-FX behavior remains unchanged');

  const managerProductProjection = await request('/api/products?search=HTTP-TENANT-A-ONLY', {
    token: managerSession.token,
  });
  assert.equal(managerProductProjection.status, 200);
  const managerProductsBody = await managerProductProjection.json() as { items: Array<Record<string, unknown>> };
  assert.ok('pricesUsd' in managerProductsBody.items[0], 'Manager product response retains commercial tiers');

  const shortNewEmployee = await request('/api/team', {
    method: 'POST',
    token: directorSession.token,
    body: { name: 'Short Password', login: 'short_password', role: 'manager', password: '1234567' },
  });
  assert.equal(shortNewEmployee.status, 400, 'new team member password shorter than 8 characters is rejected');

  const validNewEmployee = await request('/api/team', {
    method: 'POST',
    token: directorSession.token,
    body: {
      name: 'Password Test',
      login: 'password_test',
      role: 'manager',
      password: 'eight888',
      tenantId: 'tenant-attacker',
      userId: 'user-attacker',
      membershipId: 'membership-attacker',
      actorId: 'usr-attacker',
    },
  });
  assert.equal(validNewEmployee.status, 201, 'new team member accepts an 8-character password');
  const passwordTestMember = await validNewEmployee.json() as { id: string };
  const spoofCheckDb = new Database(dbPath);
  try {
    const identity = spoofCheckDb.prepare(`
      SELECT m.tenant_id, m.user_id
      FROM memberships m WHERE m.membership_id = ?
    `).get(passwordTestMember.id) as { tenant_id: string; user_id: string };
    assert.deepEqual(identity, {
      tenant_id: 'tenant-legacy-default',
      user_id: `user:${passwordTestMember.id}`,
    }, 'client-supplied tenant/user/membership IDs do not control server identity');
    const actor = spoofCheckDb.prepare(`
      SELECT actor_id FROM ledger
      WHERE action = 'team_update' AND details LIKE '%Password Test%'
      ORDER BY id DESC LIMIT 1
    `).get() as { actor_id: string | null };
    assert.equal(actor.actor_id, 'usr-director', 'audit actor comes from the verified Director membership');
  } finally {
    spoofCheckDb.close();
  }

  const shortPasswordReset = await request(`/api/team/${passwordTestMember.id}`, {
    method: 'PATCH',
    token: directorSession.token,
    body: { newPassword: '1234567' },
  });
  assert.equal(shortPasswordReset.status, 400, 'password reset rejects fewer than 8 characters');

  const validPasswordReset = await request(`/api/team/${passwordTestMember.id}`, {
    method: 'PATCH',
    token: directorSession.token,
    body: { newPassword: 'newpass8' },
  });
  assert.equal(validPasswordReset.status, 200, 'password reset accepts 8 characters');

  const adminTeamRead = await request('/api/team', { token: directorSession.token });
  assert.equal(adminTeamRead.status, 200, 'admin can read the full team directory');
  const adminStateResponse = await request('/api/state', { token: directorSession.token });
  assert.equal(adminStateResponse.status, 200);
  const adminState = await adminStateResponse.json() as { teamMembers: unknown[] };
  assert.ok(adminState.teamMembers.length > 0, 'admin snapshot retains full team data for team management');

  const managerActors = await request('/api/ledger/actors', { token: managerSession.token });
  assert.equal(managerActors.status, 403, 'manager cannot read privileged ledger actor directory');

  const managerAuditExport = await request('/api/ledger/export', { token: managerSession.token });
  assert.equal(managerAuditExport.status, 403, 'manager cannot export audit ledger');

  const directorFxHistory = await request('/api/fx-rate/history?limit=10', {
    token: directorSession.token,
  });
  assert.equal(directorFxHistory.status, 200, 'director can read FX history');
  const directorFxHistoryBody = await directorFxHistory.json();
  assert.ok(Array.isArray(directorFxHistoryBody), 'FX history response remains an array');

  const managerFxHistory = await request('/api/fx-rate/history?limit=10', {
    token: managerSession.token,
  });
  assert.equal(managerFxHistory.status, 403, 'manager cannot read company-wide FX history');

  const anonymousFxHistory = await request('/api/fx-rate/history?limit=10');
  assert.equal(anonymousFxHistory.status, 401, 'anonymous user cannot read FX history');

  const managerFxWrite = await request('/api/fx-rate', {
    method: 'PATCH',
    token: managerSession.token,
    body: { manualOverride: 95, markupPercent: 0 },
  });
  assert.equal(managerFxWrite.status, 403, 'manager cannot change FX settings');

  const setupCookie = setup.headers.get('set-cookie');
  assert.ok(setupCookie, 'setup should issue HttpOnly session cookie');
  const cookiePair = setupCookie.split(';', 1)[0];

  const cookiePostWithoutMarker = await request('/api/team', {
    method: 'POST',
    cookie: cookiePair,
    body: {},
  });
  assert.equal(cookiePostWithoutMarker.status, 403, 'cookie-authenticated unsafe request requires X-Requested-With');

  const cookiePostWithMarker = await request('/api/team', {
    method: 'POST',
    cookie: cookiePair,
    requestedWith: true,
    body: {},
  });
  assert.equal(cookiePostWithMarker.status, 400, 'valid CSRF marker passes guard and reaches route validation');

  const appOrigin = `http://127.0.0.1:${port}`;
  const cookieGetWithoutMarker = await request('/api/team', { cookie: cookiePair });
  assert.equal(cookieGetWithoutMarker.status, 200, 'cookie-authenticated GET does not require a CSRF marker');

  const cookiePostSameOrigin = await request('/api/team', {
    method: 'POST',
    cookie: cookiePair,
    requestedWith: true,
    origin: appOrigin,
    body: {},
  });
  assert.equal(cookiePostSameOrigin.status, 400, 'matching Origin passes CSRF guard and reaches route validation');

  const cookiePostForeignOrigin = await request('/api/team', {
    method: 'POST',
    cookie: cookiePair,
    requestedWith: true,
    origin: 'https://attacker.example',
    body: {},
  });
  assert.equal(cookiePostForeignOrigin.status, 403, 'cookie-authenticated unsafe request rejects a foreign Origin');

  const cookieLogoutWithoutMarker = await request('/api/auth/logout', {
    method: 'POST',
    cookie: cookiePair,
  });
  assert.equal(cookieLogoutWithoutMarker.status, 403, 'cookie logout also requires the CSRF marker');

  const adminFxWrite = await request('/api/fx-rate', {
    method: 'PATCH',
    token: directorSession.token,
    body: { manualOverride: 95, markupPercent: 0 },
  });
  assert.equal(adminFxWrite.status, 200, 'admin can change FX settings');

  const logout = await request('/api/auth/logout', {
    method: 'POST',
    token: managerSession.token,
  });
  assert.equal(logout.status, 200, 'logout should succeed');

  const afterLogout = await request('/api/team', { token: managerSession.token });
  assert.equal(afterLogout.status, 401, 'revoked session must no longer authorize requests');

  // Role changes revoke the old session; a fresh login receives the current role.
  const managerRelogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-manager-1', password: managerPassword },
  });
  assert.equal(managerRelogin.status, 200, 'manager can log in before role change');
  const managerReloginSession = await managerRelogin.json() as { token: string };
  const roleChange = await request('/api/team/usr-manager-1', {
    method: 'PATCH',
    token: directorSession.token,
    body: { role: 'storekeeper' },
  });
  assert.equal(roleChange.status, 200, 'admin can change manager role');
  const afterRoleChange = await request('/api/team', { token: managerReloginSession.token });
  assert.equal(afterRoleChange.status, 401, 'role change revokes the existing session');
  const storekeeperLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-manager-1', password: managerPassword },
  });
  assert.equal(storekeeperLogin.status, 200, 'member can log in after role change');
  const storekeeperSession = await storekeeperLogin.json() as {
    token: string;
    role: string;
    permissions: { canFulfillReserve: boolean; canExportCsv: boolean };
  };
  assert.equal(storekeeperSession.role, 'storekeeper', 'fresh session uses the updated role');
  assert.equal(storekeeperSession.permissions.canFulfillReserve, false, 'Warehousekeeper fulfilment remains denied pending its own grant-backed slice');
  assert.equal(storekeeperSession.permissions.canExportCsv, true, 'Warehousekeeper receives only the separate operational export capability');
  const managerRoleWarehouseGrant = await request('/api/warehouse-grants', {
    method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'HTTP operational export test grant' },
  });
  assert.equal(managerRoleWarehouseGrant.status, 201);
  const warehousekeeperExportCreate = await request('/api/csv/exports', {
    method: 'POST', token: storekeeperSession.token, body: { operationId: crypto.randomUUID() },
  });
  assert.equal(warehousekeeperExportCreate.status, 202, 'Warehousekeeper can create an operational export from an active grant');
  const warehousekeeperJob = await warehousekeeperExportCreate.json() as { jobId: string };
  await waitForExportJob(storekeeperSession.token, warehousekeeperJob.jobId);
  const warehousekeeperGrantResponse = await request('/api/csv/exports/' + warehousekeeperJob.jobId + '/download-grant', {
    method: 'POST', token: storekeeperSession.token,
  });
  assert.equal(warehousekeeperGrantResponse.status, 200);
  const warehousekeeperGrant = await warehousekeeperGrantResponse.json() as { grant: string };
  const warehousekeeperCsvResponse = await request('/api/csv/exports/' + warehousekeeperJob.jobId + '/file', {
    token: storekeeperSession.token, exportGrant: warehousekeeperGrant.grant,
  });
  assert.equal(warehousekeeperCsvResponse.status, 200);
  const warehousekeeperCsv = await warehousekeeperCsvResponse.text();
  assert.ok(warehousekeeperCsv.includes('HTTP-TENANT-A-ONLY'));
  assert.ok(!warehousekeeperCsv.includes('Стоп 
  const storekeeperFxHistory = await request('/api/fx-rate/history?limit=10', {
    token: storekeeperSession.token,
  });

  assert.equal(storekeeperFxHistory.status, 403, 'warehousekeeper cannot read company-wide FX history');

  // W1-WH-GRANTS-01: Director-only grant APIs and grant-enforced transfer workflow.
  const managerGrantLogin = await request('/api/auth/login', { method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword } });
  assert.equal(managerGrantLogin.status, 200);
  const managerGrantSession = await managerGrantLogin.json() as { token: string };
  const grantDb = new Database(dbPath);
  try {
    grantDb.prepare(`INSERT INTO products
      (id, tenant_id, sku, name, category, subgroup, subcategory, price_stop_usd,
       price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
       is_archived, version, updated_at, min_stock)
      VALUES ('grant-test-product', 'tenant-legacy-default', 'GRANT-TEST-1', 'Grant test product',
       'Test', '', '', 1, 1, 1, 1, 1, 0, 1, '2026-12-07T00:00:00.000Z', 0)`).run();
    const ins = grantDb.prepare(`INSERT INTO stock_levels
      (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-legacy-default', 'grant-test-product', ?, ?, 0, 0)`);
    ins.run('msk', 10); ins.run('spb', 0); ins.run('rov', 0);
  } finally { grantDb.close(); }
  assert.equal((await request('/api/warehouse-grants?membershipId=usr-storekeeper', { token: managerGrantSession.token })).status, 403);
  assert.equal((await request('/api/warehouse-grants', { method: 'POST', token: storekeeperSession.token,
    body: { membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'not allowed' } })).status, 403);

  const sourceResponse = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'Source warehouse duty' } });
  assert.equal(sourceResponse.status, 201);
  const source = await sourceResponse.json() as { grantId: string };
  const duplicate = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'Duplicate request' } });
  assert.equal(duplicate.status, 201);
  assert.equal(((await duplicate.json()) as { grantId: string }).grantId, source.grantId);
  assert.equal((await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2 } })).status, 403);

  const destinationResponse = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'spb', reason: 'Destination warehouse duty' } });
  assert.equal(destinationResponse.status, 201);
  const destination = await destinationResponse.json() as { grantId: string };
  const instant = await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1, instantReceive: true } });
  assert.equal(instant.status, 409);
  assert.equal((await instant.json() as { code: string }).code, 'TRANSFER_INSTANT_RECEIVE_DISABLED');

  const sent = await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2 } });
  assert.equal(sent.status, 201);
  const transfer = await sent.json() as { id: string; status: string };
  assert.equal(transfer.status, 'in_transit');
  const cancel = await request(`/api/transfers/${transfer.id}/cancel`, { method: 'POST', token: storekeeperSession.token });
  assert.equal(cancel.status, 409);
  assert.equal((await cancel.json() as { code: string }).code, 'TRANSFER_RETURN_WORKFLOW_REQUIRED');

  assert.equal((await request(`/api/warehouse-grants/${destination.grantId}/revoke`, { method: 'POST',
    token: directorSession.token, body: { reason: 'Temporary revoke' } })).status, 200);
  assert.equal((await request(`/api/transfers/${transfer.id}/receive`, { method: 'POST',
    token: storekeeperSession.token })).status, 403);
  assert.equal((await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'spb', reason: 'Restore destination assignment' } })).status, 201);
  assert.equal((await request(`/api/transfers/${transfer.id}/receive`, { method: 'POST',
    token: storekeeperSession.token })).status, 200);

  for (const route of ['/api/reserves', '/api/reserves/missing/release', '/api/reserves/missing/fulfill']) {
    assert.equal((await request(route, { method: 'POST', token: storekeeperSession.token,
      body: { productId: 'grant-test-product', warehouseId: 'msk', quantity: 1 } })).status, 403);
  }
  const historyResponse = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  const history = await historyResponse.json() as Array<{ revokedAt: string | null }>;
  assert.ok(history.some((g) => g.revokedAt !== null));
  assert.equal((await request('/api/team/usr-manager-1', { method: 'PATCH', token: directorSession.token,
    body: { isActive: false } })).status, 200);
  const offboardResponse = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  const offboard = await offboardResponse.json() as Array<{ revokedAt: string | null; revokedByMembershipId: string | null; revokeReason: string | null }>;
  assert.equal(offboard.filter((g) => g.revokedAt === null).length, 0);
  const automaticallyRevoked = offboard.filter((g) => g.revokeReason === 'Членство деактивировано');
  assert.ok(automaticallyRevoked.length >= 2);
  assert.ok(automaticallyRevoked.every((g) => g.revokedByMembershipId === 'usr-director'));
  assert.equal((await request('/api/team/usr-manager-1', { method: 'PATCH', token: directorSession.token,
    body: { isActive: true } })).status, 200);
  const afterReactivate = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  assert.equal(((await afterReactivate.json()) as Array<{ revokedAt: string | null }>).filter((g) => g.revokedAt === null).length, 0);


  // Deactivation revokes existing sessions and blocks subsequent password login.
  const manager2Login = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword },
  });
  assert.equal(manager2Login.status, 200, 'second manager can log in before deactivation');
  const manager2Session = await manager2Login.json() as { token: string };
  const deactivateManager = await request(`/api/team/${legacyEmployee.id}`, {
    method: 'PATCH',
    token: directorSession.token,
    body: { isActive: false },
  });
  assert.equal(deactivateManager.status, 200, 'admin can deactivate a member');
  const manager2AfterDeactivation = await request('/api/team', { token: manager2Session.token });
  assert.equal(manager2AfterDeactivation.status, 401, 'deactivation revokes the existing session');
  const disabledLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword },
  });
  assert.equal(disabledLogin.status, 401, 'disabled member cannot log in again');

  // Legacy DELETE compatibility route revokes sessions and deactivates without deleting identity.
  const seededStorekeeperLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(seededStorekeeperLogin.status, 200, 'storekeeper can log in before deletion');
  const seededStorekeeperSession = await seededStorekeeperLogin.json() as { token: string };
  const deleteStorekeeper = await request('/api/team/usr-storekeeper', {
    method: 'DELETE',
    token: directorSession.token,
  });
  assert.equal(deleteStorekeeper.status, 200, 'admin can use the legacy DELETE route to deactivate another membership');
  const storekeeperAfterDeletion = await request('/api/team', { token: seededStorekeeperSession.token });
  assert.equal(storekeeperAfterDeletion.status, 401, 'deletion revokes the existing session');
  const deletedLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(deletedLogin.status, 401, 'deactivated membership cannot log in again');
  const offboardingDb = new Database(dbPath);
  try {
    const retained = offboardingDb.prepare(`
      SELECT m.membership_id, m.status, u.user_id
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.membership_id = 'usr-storekeeper'
    `).get() as { membership_id: string; status: string; user_id: string } | undefined;
    assert.deepEqual(retained, {
      membership_id: 'usr-storekeeper',
      status: 'disabled',
      user_id: 'user:usr-storekeeper',
    }, 'DELETE compatibility route deactivates but preserves User and Membership');
    assert.equal((offboardingDb.prepare(
      "SELECT COUNT(*) AS c FROM ledger WHERE actor_id = 'usr-director' AND details LIKE '%Деактивировано членство%'",
    ).get() as { c: number }).c >= 1, true, 'deactivation is audited with the stable actor membership ID');
  } finally {
    offboardingDb.close();
  }

  // Invalid credentials use the same public error response for unknown and known accounts.
  const unknownAccountLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-does-not-exist', password: 'Wrong-Password-2026!' },
  });
  const knownAccountWrongPassword = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-manager-1', password: 'Wrong-Password-2026!' },
  });
  assert.equal(unknownAccountLogin.status, 401);
  assert.equal(knownAccountWrongPassword.status, 401);
  assert.deepEqual(await unknownAccountLogin.json(), await knownAccountWrongPassword.json(),
    'unknown account and wrong password return the same public error');

  // One real account shares its failure counter across IPs and login identifier forms.
  for (let i = 0; i < 10; i += 1) {
    const body = i < 5
      ? { memberId: passwordTestMember.id, password: 'Wrong-Password-2026!' }
      : { login: 'password_test', password: 'Wrong-Password-2026!' };

    const failed = await request('/api/auth/login', {
      method: 'POST',
      forwardedFor: `198.51.100.${i + 1}`,
      body,
    });
    assert.equal(failed.status, 401, `account-wide failure ${i + 1} is allowed`);
  }

  const accountWideBlocked = await request('/api/auth/login', {
    method: 'POST',
    forwardedFor: '198.51.100.50',
    body: { memberId: passwordTestMember.id, password: 'Wrong-Password-2026!' },
  });
  assert.equal(accountWideBlocked.status, 429,
    'the 11th failure for the same real account is blocked across IPs and identifier forms');

  // Ten failures for one key are allowed; the next attempt is rate-limited.
  for (let i = 0; i < 10; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: 'rate-limit-single-key', password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `failed login ${i + 1} for one key is counted`);
  }
  const blockedAttempt = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'rate-limit-single-key', password: 'Wrong-Password-2026!' },
  });
  assert.equal(blockedAttempt.status, 429, 'the 11th failed attempt for one key is rate-limited');

  // Distinct caller-supplied identifiers create distinct buckets for the same client IP.
  for (let i = 0; i < 11; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: `rate-limit-many-keys-${i}`, password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `distinct identifier ${i + 1} gets a separate bucket`);
  }

  // A successful login clears the same IP+account bucket before its threshold is reached.
  for (let i = 0; i < 9; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: 'usr-director', password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401);
  }
  const resetBySuccess = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-director', password: directorPassword },
  });
  assert.equal(resetBySuccess.status, 200, 'successful login is allowed before the rate limit threshold');
  const afterSuccessfulReset = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-director', password: 'Wrong-Password-2026!' },
  });
  assert.equal(afterSuccessfulReset.status, 401, 'successful login clears the prior account failure counter');

  // Changing caller-supplied account identifiers cannot bypass the independent IP-wide limit.
  for (let i = 0; i < 15; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: `rate-limit-ip-wide-${i}`, password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `IP-wide failure ${i + 1} is allowed up to the shared threshold`);
  }
  const ipWideBlockedAttempt = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'rate-limit-ip-wide-final', password: 'Wrong-Password-2026!' },
  });
  assert.equal(ipWideBlockedAttempt.status, 429, 'the 51st failed attempt from one IP is rate-limited across account identifiers');

  await runMultiprocessLoginRateLimitTest();

  console.log('HTTP auth integration tests passed.');
}

try {
  await run();
} finally {
  for (const raceChild of raceChildren) raceChild.kill('SIGTERM');
  child.kill('SIGTERM');
  await Promise.all([child, ...raceChildren].map((processChild) => new Promise((resolve) => {
    if (processChild.exitCode !== null) return resolve(undefined);
    processChild.once('exit', () => resolve(undefined));
    setTimeout(resolve, 3_000);
  })));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
) && !warehousekeeperCsv.includes('Партнер 
  const storekeeperFxHistory = await request('/api/fx-rate/history?limit=10', {
    token: storekeeperSession.token,
  });

  assert.equal(storekeeperFxHistory.status, 403, 'warehousekeeper cannot read company-wide FX history');

  // W1-WH-GRANTS-01: Director-only grant APIs and grant-enforced transfer workflow.
  const managerGrantLogin = await request('/api/auth/login', { method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword } });
  assert.equal(managerGrantLogin.status, 200);
  const managerGrantSession = await managerGrantLogin.json() as { token: string };
  const grantDb = new Database(dbPath);
  try {
    grantDb.prepare(`INSERT INTO products
      (id, tenant_id, sku, name, category, subgroup, subcategory, price_stop_usd,
       price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
       is_archived, version, updated_at, min_stock)
      VALUES ('grant-test-product', 'tenant-legacy-default', 'GRANT-TEST-1', 'Grant test product',
       'Test', '', '', 1, 1, 1, 1, 1, 0, 1, '2026-12-07T00:00:00.000Z', 0)`).run();
    const ins = grantDb.prepare(`INSERT INTO stock_levels
      (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-legacy-default', 'grant-test-product', ?, ?, 0, 0)`);
    ins.run('msk', 10); ins.run('spb', 0); ins.run('rov', 0);
  } finally { grantDb.close(); }
  assert.equal((await request('/api/warehouse-grants?membershipId=usr-storekeeper', { token: managerGrantSession.token })).status, 403);
  assert.equal((await request('/api/warehouse-grants', { method: 'POST', token: storekeeperSession.token,
    body: { membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'not allowed' } })).status, 403);

  const sourceResponse = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'Source warehouse duty' } });
  assert.equal(sourceResponse.status, 201);
  const source = await sourceResponse.json() as { grantId: string };
  const duplicate = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'Duplicate request' } });
  assert.equal(duplicate.status, 201);
  assert.equal(((await duplicate.json()) as { grantId: string }).grantId, source.grantId);
  assert.equal((await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2 } })).status, 403);

  const destinationResponse = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'spb', reason: 'Destination warehouse duty' } });
  assert.equal(destinationResponse.status, 201);
  const destination = await destinationResponse.json() as { grantId: string };
  const instant = await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1, instantReceive: true } });
  assert.equal(instant.status, 409);
  assert.equal((await instant.json() as { code: string }).code, 'TRANSFER_INSTANT_RECEIVE_DISABLED');

  const sent = await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2 } });
  assert.equal(sent.status, 201);
  const transfer = await sent.json() as { id: string; status: string };
  assert.equal(transfer.status, 'in_transit');
  const cancel = await request(`/api/transfers/${transfer.id}/cancel`, { method: 'POST', token: storekeeperSession.token });
  assert.equal(cancel.status, 409);
  assert.equal((await cancel.json() as { code: string }).code, 'TRANSFER_RETURN_WORKFLOW_REQUIRED');

  assert.equal((await request(`/api/warehouse-grants/${destination.grantId}/revoke`, { method: 'POST',
    token: directorSession.token, body: { reason: 'Temporary revoke' } })).status, 200);
  assert.equal((await request(`/api/transfers/${transfer.id}/receive`, { method: 'POST',
    token: storekeeperSession.token })).status, 403);
  assert.equal((await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'spb', reason: 'Restore destination assignment' } })).status, 201);
  assert.equal((await request(`/api/transfers/${transfer.id}/receive`, { method: 'POST',
    token: storekeeperSession.token })).status, 200);

  for (const route of ['/api/reserves', '/api/reserves/missing/release', '/api/reserves/missing/fulfill']) {
    assert.equal((await request(route, { method: 'POST', token: storekeeperSession.token,
      body: { productId: 'grant-test-product', warehouseId: 'msk', quantity: 1 } })).status, 403);
  }
  const historyResponse = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  const history = await historyResponse.json() as Array<{ revokedAt: string | null }>;
  assert.ok(history.some((g) => g.revokedAt !== null));
  assert.equal((await request('/api/team/usr-manager-1', { method: 'PATCH', token: directorSession.token,
    body: { isActive: false } })).status, 200);
  const offboardResponse = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  const offboard = await offboardResponse.json() as Array<{ revokedAt: string | null; revokedByMembershipId: string | null; revokeReason: string | null }>;
  assert.equal(offboard.filter((g) => g.revokedAt === null).length, 0);
  const automaticallyRevoked = offboard.filter((g) => g.revokeReason === 'Членство деактивировано');
  assert.ok(automaticallyRevoked.length >= 2);
  assert.ok(automaticallyRevoked.every((g) => g.revokedByMembershipId === 'usr-director'));
  assert.equal((await request('/api/team/usr-manager-1', { method: 'PATCH', token: directorSession.token,
    body: { isActive: true } })).status, 200);
  const afterReactivate = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  assert.equal(((await afterReactivate.json()) as Array<{ revokedAt: string | null }>).filter((g) => g.revokedAt === null).length, 0);


  // Deactivation revokes existing sessions and blocks subsequent password login.
  const manager2Login = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword },
  });
  assert.equal(manager2Login.status, 200, 'second manager can log in before deactivation');
  const manager2Session = await manager2Login.json() as { token: string };
  const deactivateManager = await request(`/api/team/${legacyEmployee.id}`, {
    method: 'PATCH',
    token: directorSession.token,
    body: { isActive: false },
  });
  assert.equal(deactivateManager.status, 200, 'admin can deactivate a member');
  const manager2AfterDeactivation = await request('/api/team', { token: manager2Session.token });
  assert.equal(manager2AfterDeactivation.status, 401, 'deactivation revokes the existing session');
  const disabledLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword },
  });
  assert.equal(disabledLogin.status, 401, 'disabled member cannot log in again');

  // Legacy DELETE compatibility route revokes sessions and deactivates without deleting identity.
  const seededStorekeeperLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(seededStorekeeperLogin.status, 200, 'storekeeper can log in before deletion');
  const seededStorekeeperSession = await seededStorekeeperLogin.json() as { token: string };
  const deleteStorekeeper = await request('/api/team/usr-storekeeper', {
    method: 'DELETE',
    token: directorSession.token,
  });
  assert.equal(deleteStorekeeper.status, 200, 'admin can use the legacy DELETE route to deactivate another membership');
  const storekeeperAfterDeletion = await request('/api/team', { token: seededStorekeeperSession.token });
  assert.equal(storekeeperAfterDeletion.status, 401, 'deletion revokes the existing session');
  const deletedLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(deletedLogin.status, 401, 'deactivated membership cannot log in again');
  const offboardingDb = new Database(dbPath);
  try {
    const retained = offboardingDb.prepare(`
      SELECT m.membership_id, m.status, u.user_id
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.membership_id = 'usr-storekeeper'
    `).get() as { membership_id: string; status: string; user_id: string } | undefined;
    assert.deepEqual(retained, {
      membership_id: 'usr-storekeeper',
      status: 'disabled',
      user_id: 'user:usr-storekeeper',
    }, 'DELETE compatibility route deactivates but preserves User and Membership');
    assert.equal((offboardingDb.prepare(
      "SELECT COUNT(*) AS c FROM ledger WHERE actor_id = 'usr-director' AND details LIKE '%Деактивировано членство%'",
    ).get() as { c: number }).c >= 1, true, 'deactivation is audited with the stable actor membership ID');
  } finally {
    offboardingDb.close();
  }

  // Invalid credentials use the same public error response for unknown and known accounts.
  const unknownAccountLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-does-not-exist', password: 'Wrong-Password-2026!' },
  });
  const knownAccountWrongPassword = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-manager-1', password: 'Wrong-Password-2026!' },
  });
  assert.equal(unknownAccountLogin.status, 401);
  assert.equal(knownAccountWrongPassword.status, 401);
  assert.deepEqual(await unknownAccountLogin.json(), await knownAccountWrongPassword.json(),
    'unknown account and wrong password return the same public error');

  // One real account shares its failure counter across IPs and login identifier forms.
  for (let i = 0; i < 10; i += 1) {
    const body = i < 5
      ? { memberId: passwordTestMember.id, password: 'Wrong-Password-2026!' }
      : { login: 'password_test', password: 'Wrong-Password-2026!' };

    const failed = await request('/api/auth/login', {
      method: 'POST',
      forwardedFor: `198.51.100.${i + 1}`,
      body,
    });
    assert.equal(failed.status, 401, `account-wide failure ${i + 1} is allowed`);
  }

  const accountWideBlocked = await request('/api/auth/login', {
    method: 'POST',
    forwardedFor: '198.51.100.50',
    body: { memberId: passwordTestMember.id, password: 'Wrong-Password-2026!' },
  });
  assert.equal(accountWideBlocked.status, 429,
    'the 11th failure for the same real account is blocked across IPs and identifier forms');

  // Ten failures for one key are allowed; the next attempt is rate-limited.
  for (let i = 0; i < 10; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: 'rate-limit-single-key', password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `failed login ${i + 1} for one key is counted`);
  }
  const blockedAttempt = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'rate-limit-single-key', password: 'Wrong-Password-2026!' },
  });
  assert.equal(blockedAttempt.status, 429, 'the 11th failed attempt for one key is rate-limited');

  // Distinct caller-supplied identifiers create distinct buckets for the same client IP.
  for (let i = 0; i < 11; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: `rate-limit-many-keys-${i}`, password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `distinct identifier ${i + 1} gets a separate bucket`);
  }

  // A successful login clears the same IP+account bucket before its threshold is reached.
  for (let i = 0; i < 9; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: 'usr-director', password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401);
  }
  const resetBySuccess = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-director', password: directorPassword },
  });
  assert.equal(resetBySuccess.status, 200, 'successful login is allowed before the rate limit threshold');
  const afterSuccessfulReset = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-director', password: 'Wrong-Password-2026!' },
  });
  assert.equal(afterSuccessfulReset.status, 401, 'successful login clears the prior account failure counter');

  // Changing caller-supplied account identifiers cannot bypass the independent IP-wide limit.
  for (let i = 0; i < 15; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: `rate-limit-ip-wide-${i}`, password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `IP-wide failure ${i + 1} is allowed up to the shared threshold`);
  }
  const ipWideBlockedAttempt = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'rate-limit-ip-wide-final', password: 'Wrong-Password-2026!' },
  });
  assert.equal(ipWideBlockedAttempt.status, 429, 'the 51st failed attempt from one IP is rate-limited across account identifiers');

  await runMultiprocessLoginRateLimitTest();

  console.log('HTTP auth integration tests passed.');
}

try {
  await run();
} finally {
  for (const raceChild of raceChildren) raceChild.kill('SIGTERM');
  child.kill('SIGTERM');
  await Promise.all([child, ...raceChildren].map((processChild) => new Promise((resolve) => {
    if (processChild.exitCode !== null) return resolve(undefined);
    processChild.once('exit', () => resolve(undefined));
    setTimeout(resolve, 3_000);
  })));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
),
    'Warehousekeeper export omits all commercial price columns');
  assert.ok(!warehousekeeperCsv.includes('HTTP-TENANT-B-ONLY'),
    'Warehousekeeper export contains only products visible in the granted warehouse');

  const storekeeperFxHistory = await request('/api/fx-rate/history?limit=10', {
    token: storekeeperSession.token,
  });

  assert.equal(storekeeperFxHistory.status, 403, 'warehousekeeper cannot read company-wide FX history');

  // W1-WH-GRANTS-01: Director-only grant APIs and grant-enforced transfer workflow.
  const managerGrantLogin = await request('/api/auth/login', { method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword } });
  assert.equal(managerGrantLogin.status, 200);
  const managerGrantSession = await managerGrantLogin.json() as { token: string };
  const grantDb = new Database(dbPath);
  try {
    grantDb.prepare(`INSERT INTO products
      (id, tenant_id, sku, name, category, subgroup, subcategory, price_stop_usd,
       price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
       is_archived, version, updated_at, min_stock)
      VALUES ('grant-test-product', 'tenant-legacy-default', 'GRANT-TEST-1', 'Grant test product',
       'Test', '', '', 1, 1, 1, 1, 1, 0, 1, '2026-12-07T00:00:00.000Z', 0)`).run();
    const ins = grantDb.prepare(`INSERT INTO stock_levels
      (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-legacy-default', 'grant-test-product', ?, ?, 0, 0)`);
    ins.run('msk', 10); ins.run('spb', 0); ins.run('rov', 0);
  } finally { grantDb.close(); }
  assert.equal((await request('/api/warehouse-grants?membershipId=usr-storekeeper', { token: managerGrantSession.token })).status, 403);
  assert.equal((await request('/api/warehouse-grants', { method: 'POST', token: storekeeperSession.token,
    body: { membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'not allowed' } })).status, 403);

  const sourceResponse = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'Source warehouse duty' } });
  assert.equal(sourceResponse.status, 201);
  const source = await sourceResponse.json() as { grantId: string };
  const duplicate = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'msk', reason: 'Duplicate request' } });
  assert.equal(duplicate.status, 201);
  assert.equal(((await duplicate.json()) as { grantId: string }).grantId, source.grantId);
  assert.equal((await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2 } })).status, 403);

  const destinationResponse = await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'spb', reason: 'Destination warehouse duty' } });
  assert.equal(destinationResponse.status, 201);
  const destination = await destinationResponse.json() as { grantId: string };
  const instant = await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1, instantReceive: true } });
  assert.equal(instant.status, 409);
  assert.equal((await instant.json() as { code: string }).code, 'TRANSFER_INSTANT_RECEIVE_DISABLED');

  const sent = await request('/api/transfers', { method: 'POST', token: storekeeperSession.token,
    body: { productId: 'grant-test-product', fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2 } });
  assert.equal(sent.status, 201);
  const transfer = await sent.json() as { id: string; status: string };
  assert.equal(transfer.status, 'in_transit');
  const cancel = await request(`/api/transfers/${transfer.id}/cancel`, { method: 'POST', token: storekeeperSession.token });
  assert.equal(cancel.status, 409);
  assert.equal((await cancel.json() as { code: string }).code, 'TRANSFER_RETURN_WORKFLOW_REQUIRED');

  assert.equal((await request(`/api/warehouse-grants/${destination.grantId}/revoke`, { method: 'POST',
    token: directorSession.token, body: { reason: 'Temporary revoke' } })).status, 200);
  assert.equal((await request(`/api/transfers/${transfer.id}/receive`, { method: 'POST',
    token: storekeeperSession.token })).status, 403);
  assert.equal((await request('/api/warehouse-grants', { method: 'POST', token: directorSession.token,
    body: { membershipId: 'usr-manager-1', warehouseId: 'spb', reason: 'Restore destination assignment' } })).status, 201);
  assert.equal((await request(`/api/transfers/${transfer.id}/receive`, { method: 'POST',
    token: storekeeperSession.token })).status, 200);

  for (const route of ['/api/reserves', '/api/reserves/missing/release', '/api/reserves/missing/fulfill']) {
    assert.equal((await request(route, { method: 'POST', token: storekeeperSession.token,
      body: { productId: 'grant-test-product', warehouseId: 'msk', quantity: 1 } })).status, 403);
  }
  const historyResponse = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  const history = await historyResponse.json() as Array<{ revokedAt: string | null }>;
  assert.ok(history.some((g) => g.revokedAt !== null));
  assert.equal((await request('/api/team/usr-manager-1', { method: 'PATCH', token: directorSession.token,
    body: { isActive: false } })).status, 200);
  const offboardResponse = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  const offboard = await offboardResponse.json() as Array<{ revokedAt: string | null; revokedByMembershipId: string | null; revokeReason: string | null }>;
  assert.equal(offboard.filter((g) => g.revokedAt === null).length, 0);
  const automaticallyRevoked = offboard.filter((g) => g.revokeReason === 'Членство деактивировано');
  assert.ok(automaticallyRevoked.length >= 2);
  assert.ok(automaticallyRevoked.every((g) => g.revokedByMembershipId === 'usr-director'));
  assert.equal((await request('/api/team/usr-manager-1', { method: 'PATCH', token: directorSession.token,
    body: { isActive: true } })).status, 200);
  const afterReactivate = await request('/api/warehouse-grants?membershipId=usr-manager-1', { token: directorSession.token });
  assert.equal(((await afterReactivate.json()) as Array<{ revokedAt: string | null }>).filter((g) => g.revokedAt === null).length, 0);


  // Deactivation revokes existing sessions and blocks subsequent password login.
  const manager2Login = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword },
  });
  assert.equal(manager2Login.status, 200, 'second manager can log in before deactivation');
  const manager2Session = await manager2Login.json() as { token: string };
  const deactivateManager = await request(`/api/team/${legacyEmployee.id}`, {
    method: 'PATCH',
    token: directorSession.token,
    body: { isActive: false },
  });
  assert.equal(deactivateManager.status, 200, 'admin can deactivate a member');
  const manager2AfterDeactivation = await request('/api/team', { token: manager2Session.token });
  assert.equal(manager2AfterDeactivation.status, 401, 'deactivation revokes the existing session');
  const disabledLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: legacyEmployee.id, password: legacyPassword },
  });
  assert.equal(disabledLogin.status, 401, 'disabled member cannot log in again');

  // Legacy DELETE compatibility route revokes sessions and deactivates without deleting identity.
  const seededStorekeeperLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(seededStorekeeperLogin.status, 200, 'storekeeper can log in before deletion');
  const seededStorekeeperSession = await seededStorekeeperLogin.json() as { token: string };
  const deleteStorekeeper = await request('/api/team/usr-storekeeper', {
    method: 'DELETE',
    token: directorSession.token,
  });
  assert.equal(deleteStorekeeper.status, 200, 'admin can use the legacy DELETE route to deactivate another membership');
  const storekeeperAfterDeletion = await request('/api/team', { token: seededStorekeeperSession.token });
  assert.equal(storekeeperAfterDeletion.status, 401, 'deletion revokes the existing session');
  const deletedLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-storekeeper', password: storekeeperPassword },
  });
  assert.equal(deletedLogin.status, 401, 'deactivated membership cannot log in again');
  const offboardingDb = new Database(dbPath);
  try {
    const retained = offboardingDb.prepare(`
      SELECT m.membership_id, m.status, u.user_id
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.membership_id = 'usr-storekeeper'
    `).get() as { membership_id: string; status: string; user_id: string } | undefined;
    assert.deepEqual(retained, {
      membership_id: 'usr-storekeeper',
      status: 'disabled',
      user_id: 'user:usr-storekeeper',
    }, 'DELETE compatibility route deactivates but preserves User and Membership');
    assert.equal((offboardingDb.prepare(
      "SELECT COUNT(*) AS c FROM ledger WHERE actor_id = 'usr-director' AND details LIKE '%Деактивировано членство%'",
    ).get() as { c: number }).c >= 1, true, 'deactivation is audited with the stable actor membership ID');
  } finally {
    offboardingDb.close();
  }

  // Invalid credentials use the same public error response for unknown and known accounts.
  const unknownAccountLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-does-not-exist', password: 'Wrong-Password-2026!' },
  });
  const knownAccountWrongPassword = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-manager-1', password: 'Wrong-Password-2026!' },
  });
  assert.equal(unknownAccountLogin.status, 401);
  assert.equal(knownAccountWrongPassword.status, 401);
  assert.deepEqual(await unknownAccountLogin.json(), await knownAccountWrongPassword.json(),
    'unknown account and wrong password return the same public error');

  // One real account shares its failure counter across IPs and login identifier forms.
  for (let i = 0; i < 10; i += 1) {
    const body = i < 5
      ? { memberId: passwordTestMember.id, password: 'Wrong-Password-2026!' }
      : { login: 'password_test', password: 'Wrong-Password-2026!' };

    const failed = await request('/api/auth/login', {
      method: 'POST',
      forwardedFor: `198.51.100.${i + 1}`,
      body,
    });
    assert.equal(failed.status, 401, `account-wide failure ${i + 1} is allowed`);
  }

  const accountWideBlocked = await request('/api/auth/login', {
    method: 'POST',
    forwardedFor: '198.51.100.50',
    body: { memberId: passwordTestMember.id, password: 'Wrong-Password-2026!' },
  });
  assert.equal(accountWideBlocked.status, 429,
    'the 11th failure for the same real account is blocked across IPs and identifier forms');

  // Ten failures for one key are allowed; the next attempt is rate-limited.
  for (let i = 0; i < 10; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: 'rate-limit-single-key', password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `failed login ${i + 1} for one key is counted`);
  }
  const blockedAttempt = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'rate-limit-single-key', password: 'Wrong-Password-2026!' },
  });
  assert.equal(blockedAttempt.status, 429, 'the 11th failed attempt for one key is rate-limited');

  // Distinct caller-supplied identifiers create distinct buckets for the same client IP.
  for (let i = 0; i < 11; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: `rate-limit-many-keys-${i}`, password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `distinct identifier ${i + 1} gets a separate bucket`);
  }

  // A successful login clears the same IP+account bucket before its threshold is reached.
  for (let i = 0; i < 9; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: 'usr-director', password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401);
  }
  const resetBySuccess = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-director', password: directorPassword },
  });
  assert.equal(resetBySuccess.status, 200, 'successful login is allowed before the rate limit threshold');
  const afterSuccessfulReset = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'usr-director', password: 'Wrong-Password-2026!' },
  });
  assert.equal(afterSuccessfulReset.status, 401, 'successful login clears the prior account failure counter');

  // Changing caller-supplied account identifiers cannot bypass the independent IP-wide limit.
  for (let i = 0; i < 15; i += 1) {
    const failed = await request('/api/auth/login', {
      method: 'POST',
      body: { memberId: `rate-limit-ip-wide-${i}`, password: 'Wrong-Password-2026!' },
    });
    assert.equal(failed.status, 401, `IP-wide failure ${i + 1} is allowed up to the shared threshold`);
  }
  const ipWideBlockedAttempt = await request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 'rate-limit-ip-wide-final', password: 'Wrong-Password-2026!' },
  });
  assert.equal(ipWideBlockedAttempt.status, 429, 'the 51st failed attempt from one IP is rate-limited across account identifiers');

  await runMultiprocessLoginRateLimitTest();

  console.log('HTTP auth integration tests passed.');
}

try {
  await run();
} finally {
  for (const raceChild of raceChildren) raceChild.kill('SIGTERM');
  child.kill('SIGTERM');
  await Promise.all([child, ...raceChildren].map((processChild) => new Promise((resolve) => {
    if (processChild.exitCode !== null) return resolve(undefined);
    processChild.once('exit', () => resolve(undefined));
    setTimeout(resolve, 3_000);
  })));
  fs.rmSync(tempDir, { recursive: true, force: true });
}
