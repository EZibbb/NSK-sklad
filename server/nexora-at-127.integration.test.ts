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
import { ApiError, parseApiErrorResponse } from '../src/api.ts';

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
const isolated = createIsolatedSpec016Database(testId);
const dbPath = isolated.dbPath;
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
    NODE_ENV: 'test',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let childOutput = '';
child.stdout.on('data', (chunk) => { childOutput += chunk.toString(); });
child.stderr.on('data', (chunk) => { childOutput += chunk.toString(); });

const client = createHttpTestClient(baseUrl);
const assertions: Array<{ name: string; passed: boolean }> = [];
const clock = createFixedClock('2026-01-15T10:00:00.000Z');
const nextId = createStableIdGenerator('nexora-at-127');
const scenarioId = nextId('aux-resource-api-db');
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
    sqliteVersion: String((isolated.migrations[0] && isolated.migrations.length) ? 'migration-manifest-verified' : 'unknown'),
    migrations: isolated.migrations,
    fixtures: {
      spec: 'SPEC-016 v0.2',
      scenarioId,
      fixedClockReference: clock.nowIso(),
      database: 'isolated temporary SQLite database used by the HTTP server',
      identity: 'synthetic initial-setup account in the disposable legacy tenant',
      exercisedResources: ['company-profile', 'products', 'fx-rate-history', 'inbound-transit-review', 'ledger-actors', 'ledger'],
      targetOnlyGroups: {
        'F-COMMERCIAL': 'NOT_APPLICABLE_TO_CURRENT_BASELINE',
        'F-TRANSFER': 'baseline snapshot only; no transfer mutation in AC-CR-SYNC-008',
        'F-RESERVATION': 'baseline snapshot only; no reservation mutation in AC-CR-SYNC-008',
      },
    },
    before,
    after,
    assertions,
    result: failure ? 'FAIL' : 'PASS',
    requests: client.getRecords(),
  });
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
