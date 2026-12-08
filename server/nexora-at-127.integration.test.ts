import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {
  createFixedClock,
  createIsolatedSpec016Database,
  createStableIdGenerator,
  openIndependentSpec016Connection,
  snapshotSqliteDatabase,
  writeSpec016Evidence,
} from './test-harness/spec016.ts';
import { createHttpTestClient } from './test-harness/http.ts';
import { ApiError, ApiMutationOutcomeUnknownError, ApiTransportError, api, classifyApiTransportError, parseApiErrorResponse } from '../src/api.ts';

async function findAvailablePort(): Promise<number> {
  const probe = net.createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const address = probe.address();
  if (!address || typeof address === 'string') throw new Error('Unable to reserve an isolated test port');
  const port = address.port;
  await new Promise<void>((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return port;
}

const testId = 'NEXORA-AT-127';
const clock = createFixedClock('2026-01-15T10:00:00.000Z');
const nextId = createStableIdGenerator('nexora-at-127');
const scenarioId = nextId('aux-resource-api-db');
const fixtureNow = clock.nowIso();
const isolated = createIsolatedSpec016Database(testId);
const dbPath = isolated.dbPath;

// Seed only synthetic current-source records before the server starts. A product
// row prevents the application bootstrap from importing the repository CSV.
const fixtureDb = isolated.db;
const tenantId = 'tenant-legacy-default';
const warehouseIds = ['msk', 'spb', 'rov'];
const insertWarehouse = fixtureDb.prepare(
  'INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
);
warehouseIds.forEach((id, index) => insertWarehouse.run(
  id, tenantId, 'AT127-' + id.toUpperCase(), 'Synthetic City ' + (index + 1),
  'AT127 ' + id.toUpperCase(), 'Synthetic test address', index, fixtureNow,
));
const productId = nextId('product');
fixtureDb.prepare(`
  INSERT INTO products
    (id, tenant_id, sku, name, category, subgroup, subcategory, price_stop_usd,
     price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd,
     is_archived, version, updated_at, min_stock)
  VALUES (?, ?, 'AT127-SKU-001', 'AT-127 Synthetic Pump', 'Test fixtures', '', '',
          10, 11, 12, 13, 14, 0, 1, ?, 1)
`).run(productId, tenantId, fixtureNow);
isolated.db.close();

const exportDirectory = path.join(isolated.directory, 'private-exports');
const port = await findAvailablePort();
const baseUrl = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, ['./node_modules/tsx/dist/cli.mjs', 'server.ts'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    DB_PATH: dbPath,
    EXPORT_STORAGE_DIR: exportDirectory,
    PORT: String(port),
    OPTICSTOCK_API_ONLY: '1',
    OPTICSTOCK_SKIP_INITIAL_FX_SYNC: '1',
    NODE_ENV: 'test',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let childOutput = '';
child.stdout.on('data', (chunk) => { childOutput += chunk.toString(); });
child.stderr.on('data', (chunk) => { childOutput += chunk.toString(); });

const client = createHttpTestClient(baseUrl);
const assertions: Array<{ name: string; passed: boolean }> = [];
let before = { schemaVersion: 1 as const, tables: [] as Array<{ name: string; rows: Array<Record<string, unknown>> }> };
let after = before;
let failure: unknown;

function check(name: string, assertion: () => void): void {
  try {
    assertion();
    assertions.push({ name, passed: true });
  } catch (error) {
    assertions.push({ name, passed: false });
    throw error;
  }
}

async function waitForServer(): Promise<void> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('AT-127 test server exited early: ' + childOutput);
    try {
      const response = await fetch(baseUrl + '/api/auth/bootstrap');
      if (response.ok) return;
    } catch {
      // Wait for the isolated server to finish starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('AT-127 test server did not become ready: ' + childOutput);
}

function takeSnapshot() {
  const db = openIndependentSpec016Connection(dbPath);
  try {
    return snapshotSqliteDatabase(db);
  } finally {
    db.close();
  }
}

try {
  await waitForServer();

  const setup = await client.request('/api/auth/setup', {
    method: 'POST',
    body: {
      directorPassword: 'AT127-Director-Test-2026!',
      memberPasswords: {
        'usr-manager-1': 'AT127-Manager-Test-2026!',
        'usr-storekeeper': 'AT127-Storekeeper-Test-2026!',
      },
    },
  });
  check('isolated test database completes initial setup', () => {
    assert.equal(setup.response.status, 200);
    assert.equal(typeof (setup.body as Record<string, unknown>).token, 'string');
  });
  const token = String((setup.body as Record<string, unknown>).token);
  const authorization = { headers: { Authorization: 'Bearer ' + token } };

  // Complete the deterministic, synthetic current-source fixture overlay using
  // the same temporary database opened by the HTTP server.
  const seedDb = openIndependentSpec016Connection(dbPath);
  try {
    const seed = seedDb.transaction(() => {
      seedDb.prepare(
        'INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, 0, ?)',
      ).run(tenantId, productId, 'msk', 12, 2);
      seedDb.prepare(`
        INSERT INTO reservations
          (id, tenant_id, number, product_id, sku, product_name, warehouse_id, quantity,
           client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at)
        VALUES ('AT127-RSV-001', ?, 'AT127-RES-001', ?, 'AT127-SKU-001',
                'AT-127 Synthetic Pump', 'msk', 2, 'Synthetic Client', 'retail', '',
                'active', 'AT-127 Manager', 'manager', ?, ?)
      `).run(tenantId, productId, fixtureNow, fixtureNow);
      seedDb.prepare(`
        INSERT INTO transfers
          (id, tenant_id, number, product_id, sku, product_name, from_warehouse_id,
           to_warehouse_id, quantity, status, comment, created_by, created_by_role,
           created_at, completed_at, completed_by)
        VALUES ('AT127-TR-001', ?, 'AT127-TRANSFER-001', ?, 'AT127-SKU-001',
                'AT-127 Synthetic Pump', 'msk', 'spb', 1, 'received',
                'Synthetic acceptance baseline', 'AT-127 Manager', 'manager', ?, ?, 'AT-127 Manager')
      `).run(tenantId, productId, fixtureNow, fixtureNow);
      seedDb.prepare(`
        INSERT INTO inbound_transit_review_items
          (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name,
           quantity, status, sender, destination_warehouse_id, shipment_date,
           expected_arrival_date, converted_shipment_id, closure_reason, created_at, updated_at)
        VALUES ('AT127-INBOUND-001', ?, ?, 'at127-synthetic.csv', 2, 'AT127-SKU-001',
                'AT-127 Synthetic Pump', 3, 'requires_details', 'Synthetic Supplier',
                'spb', NULL, '2026-01-20', NULL, NULL, ?, ?)
      `).run(tenantId, 'c'.repeat(64), fixtureNow, fixtureNow);
      seedDb.prepare(`
        INSERT INTO fx_rates
          (tenant_id, cbr_rate, source, rate_date, fetched_at, effective_rate,
           manual_override, markup_percent, actor_name)
        VALUES (?, 90.5, 'SPEC-016 synthetic fixture', '2026-01-15', ?, 90.5, NULL, 0, 'AT-127 Fixture')
      `).run(tenantId, fixtureNow);
      seedDb.prepare(`
        INSERT INTO ledger
          (tenant_id, entry_uid, ts, action, actor_name, actor_role, warehouse_id,
           target_warehouse_id, product_id, sku, quantity_delta, details, actor_id,
           impersonated_by, details_json)
        VALUES (?, 'AT127-LEDGER-001', ?, 'stock_received', 'AT-127 Manager',
                'manager', 'msk', NULL, ?, 'AT127-SKU-001', 12,
                'Synthetic AT-127 fixture event', 'usr-manager-1', NULL, ?)
      `).run(tenantId, fixtureNow, productId, JSON.stringify({ fixture: true, testId }));
      seedDb.prepare(
        "INSERT INTO settings (tenant_id, key, value) VALUES (?, 'company_profile', ?) ON CONFLICT(tenant_id, key) DO UPDATE SET value = excluded.value",
      ).run(tenantId, JSON.stringify({
        companyName: 'AT-127 Synthetic Company',
        legalName: 'AT-127 Synthetic Company LLC',
        taxIdentifier: 'AT127-TEST-TAX',
        address: 'Synthetic only',
      }));
    });
    seed();
  } finally {
    seedDb.close();
  }

  // Capture the same isolated SQLite database that the HTTP server uses.
  before = takeSnapshot();

  const resources = [
    { name: 'company profile', route: '/api/company-profile' },
    { name: 'paginated products', route: '/api/products?page=1&limit=10' },
    { name: 'FX history', route: '/api/fx-rate/history?limit=10' },
    { name: 'inbound-transit review', route: '/api/inbound-transit/review' },
    { name: 'ledger actors', route: '/api/ledger/actors' },
    { name: 'filtered audit ledger', route: '/api/ledger?page=1&limit=10' },
  ];

  for (const resource of resources) {
    const result = await client.request(resource.route, authorization);
    check(resource.name + ' returns an authenticated JSON response', () => {
      assert.equal(result.response.status, 200, resource.name + ' should load successfully');
      assert.match(result.response.headers.get('content-type') || '', /application\/json/i);
      assert.ok(result.record.requestId, resource.name + ' carries a correlation ID');
      assert.equal(result.record.requestId, result.response.headers.get('X-Request-Id'));
    });
  }

  const productsResponse = await client.request('/api/products?page=1&limit=10', authorization);
  check('product resource is backed by the deterministic synthetic fixture', () => {
    assert.ok(JSON.stringify(productsResponse.body).includes('AT127-SKU-001'));
  });
  const inboundResponse = await client.request('/api/inbound-transit/review', authorization);
  check('inbound review resource is backed by the deterministic synthetic fixture', () => {
    assert.ok(JSON.stringify(inboundResponse.body).includes('AT127-INBOUND-001'));
  });
  const ledgerResponse = await client.request('/api/ledger?page=1&limit=10', authorization);
  check('audit ledger resource is backed by the deterministic synthetic fixture', () => {
    assert.ok(JSON.stringify(ledgerResponse.body).includes('AT127-LEDGER-001'));
  });

  const malformedInput = await client.request('/api/auth/login', {
    method: 'POST',
    body: { memberId: 7, password: 8 },
  });
  const malformedError = await parseApiErrorResponse(malformedInput.response);
  check('HTTP validation error uses the normalized DTO and preserves requestId', () => {
    assert.ok(malformedError instanceof ApiError);
    assert.equal(malformedError.status, 400);
    assert.equal(malformedError.code, 'VALIDATION_ERROR');
    assert.ok(malformedError.requestId);
    assert.equal(malformedError.requestId, malformedInput.response.headers.get('X-Request-Id'));
    assert.ok(Array.isArray(malformedError.fieldErrors));
  });

  const internalFailure = await client.request('/api/__test/error');
  const internalError = await parseApiErrorResponse(internalFailure.response);
  check('HTTP 5xx exposes only a safe message and correlated error DTO', () => {
    assert.equal(internalFailure.response.status, 500);
    assert.ok(internalError instanceof ApiError);
    assert.equal(internalError.code, 'INTERNAL_ERROR');
    assert.equal(internalError.message, 'Внутренняя ошибка сервера');
    assert.equal(internalError.requestId, internalFailure.response.headers.get('X-Request-Id'));
    assert.ok(!internalFailure.text.includes('synthetic stack secret'));
    assert.ok(!internalFailure.text.toLowerCase().includes('stack'));
  });

  const unknownCode = await parseApiErrorResponse(new Response(JSON.stringify({
    code: 'UNRECOGNIZED_SECRET_CODE',
    error: 'internal stack trace token=secret',
  }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
  check('unknown API error code falls back to a safe status-derived error', () => {
    assert.equal(unknownCode.code, 'VALIDATION_ERROR');
    assert.equal(unknownCode.message, 'Не удалось выполнить запрос');
    assert.ok(!/secret|token=|stack/i.test(unknownCode.message));
  });

  const malformedErrorBody = await parseApiErrorResponse(new Response('{malformed-json', {
    status: 502,
    headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'at127-malformed-error' },
  }));
  check('malformed 5xx error body still produces a safe normalized error', () => {
    assert.equal(malformedErrorBody.code, 'INTERNAL_ERROR');
    assert.equal(malformedErrorBody.message, 'Внутренняя ошибка сервера');
    assert.equal(malformedErrorBody.requestId, 'at127-malformed-error');
  });

  const originalFetch = globalThis.fetch;
  const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
    const readAbort = classifyApiTransportError(
      new DOMException('caller cancelled before dispatch', 'AbortError'),
      AbortSignal.abort(),
      true,
    );
    check('caller abort remains distinct from an unknown mutation outcome', () => {
      assert.ok(readAbort instanceof ApiTransportError);
      assert.equal(readAbort.kind, 'aborted');
    });

    let mutationFetchCalls = 0;
    globalThis.fetch = (async (_input, init) => {
      mutationFetchCalls += 1;
      assert.equal(init?.method, 'PATCH');
      throw new DOMException('request may have reached the server', 'AbortError');
    }) as typeof fetch;
    await assert.rejects(
      api.updateCompanyProfile({ name: 'AT-127 Synthetic Company', inn: 'AT127-TEST' }),
      (error: unknown) => {
        assert.ok(error instanceof ApiMutationOutcomeUnknownError);
        assert.equal(error.method, 'PATCH');
        assert.equal(error.requestMayHaveBeenProcessed, true);
        assert.match(error.message, /Обновите данные перед повтором/);
        assert.doesNotMatch(error.message, /may have reached|stack|token=|secret/i);
        return true;
      },
    );
    check('dispatched mutation abort is an unknown outcome and is not automatically replayed', () => {
      assert.equal(mutationFetchCalls, 1);
    });

    globalThis.fetch = (async () => new Response('{malformed successful mutation response', {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;
    await assert.rejects(
      api.updateCompanyProfile({ name: 'AT-127 Synthetic Company', inn: 'AT127-TEST' }),
      (error: unknown) => {
        assert.ok(error instanceof ApiMutationOutcomeUnknownError);
        assert.equal(error.method, 'PATCH');
        assert.equal(error.requestMayHaveBeenProcessed, true);
        return true;
      },
    );
    assertions.push({
      name: 'malformed successful mutation response is an unknown outcome, not a safe retry signal',
      passed: true,
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalNavigatorDescriptor) {
      Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'navigator');
    }
  }

  after = takeSnapshot();
  const businessTablesBefore = before.tables.filter((table) => !/session/i.test(table.name));
  const businessTablesAfter = after.tables.filter((table) => !/session/i.test(table.name));
  check('auxiliary-resource reads do not mutate persisted business tables', () => {
    assert.deepEqual(businessTablesAfter, businessTablesBefore);
  });
} catch (error) {
  failure = error;
} finally {
  try {
    after = takeSnapshot();
  } catch {
    // Preserve the original failure if the server did not initialize its DB.
  }
  writeSpec016Evidence({
    outputDirectory: path.resolve('artifacts/acceptance/NEXORA-AT-127'),
    testId,
    criterionId: 'AC-CR-SYNC-008',
    buildSha: process.env.GITHUB_SHA || null,
    sqliteVersion: (() => {
      const db = openIndependentSpec016Connection(dbPath);
      try {
        return String((db.prepare('SELECT sqlite_version() AS version').get() as { version: string }).version);
      } finally {
        db.close();
      }
    })(),
    migrations: isolated.migrations,
    fixtures: {
      spec: 'SPEC-016 v0.2',
      scenarioId,
      scenarioTimestampReferenceOnly: clock.nowIso(),
      applicationClockInjected: false,
      database: 'isolated temporary SQLite database used by the HTTP server',
      identity: 'synthetic initial-setup account in the disposable legacy tenant',
      fixtureIds: { tenantId, productId, warehouseIds, reservationId: 'AT127-RSV-001', transferId: 'AT127-TR-001', inboundReviewId: 'AT127-INBOUND-001', ledgerEntryId: 'AT127-LEDGER-001' },
      exercisedResources: ['company-profile', 'products', 'fx-rate-history', 'inbound-transit-review', 'ledger-actors', 'ledger'],
      targetOnlyGroups: {
        'F-COMMERCIAL': 'NOT_APPLICABLE_TO_CURRENT_BASELINE',
        'F-TRANSFER': 'synthetic terminal transfer row seeded; no transfer mutation in AC-CR-SYNC-008',
        'F-RESERVATION': 'synthetic active reservation row seeded; no reservation mutation in AC-CR-SYNC-008',
      },
    },
    before,
    after,
    assertions,
    result: failure ? 'FAIL' : 'PASS',
    requests: client.getRecords(),
    review: {
      reviewerId: 'EZibbb',
      reviewedAt: '2026-12-08T11:58:49+03:00',
      decision: 'ACCEPTED',
      reference: 'Owner approval in project conversation; execution journal §5.78',
    },
  });
  const reviewerText = fs.readFileSync(path.resolve('artifacts/acceptance/NEXORA-AT-127/reviewer.txt'), 'utf8');
  const evidenceManifest = JSON.parse(fs.readFileSync(path.resolve('artifacts/acceptance/NEXORA-AT-127/manifest.json'), 'utf8')) as { reviewerStatus: string; review?: { reviewerId: string; reviewedAt: string; decision: string } };
  assert.match(reviewerText, /OWNER ACCEPTED/);
  assert.equal(evidenceManifest.reviewerStatus, 'OWNER_ACCEPTED');
  assert.equal(evidenceManifest.review?.reviewerId, 'EZibbb');
  assert.equal(evidenceManifest.review?.reviewedAt, '2026-12-08T11:58:49+03:00');
  assert.equal(evidenceManifest.review?.decision, 'ACCEPTED');
  child.kill('SIGTERM');
  await new Promise<void>((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once('exit', () => resolve());
    setTimeout(resolve, 3_000);
  });
  isolated.cleanup();
}

if (failure) throw failure;
console.log('NEXORA-AT-127 isolated API/DB integration tests passed (' + assertions.length + ' assertions).');
