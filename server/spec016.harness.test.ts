import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:http';
import { createHttpTestClient } from './test-harness/http.ts';
import { applyPercentScaled, divideScaled, fromScaledInteger, multiplyScaled, toScaledInteger } from './test-harness/decimal-oracle.ts';
import {
  createAsyncBarrier,
  createFixedClock,
  createIsolatedSpec016Database,
  createStableIdGenerator,
  loadSpec016CurrentSourceFixtures,
  TestFaultInjectedError,
  loadFixtureFile,
  openIndependentSpec016Connection,
  hashFixtureFile,
  snapshotSqliteDatabase,
  writeSpec016Evidence,
} from './test-harness/spec016.ts';

const isolated = createIsolatedSpec016Database('SPEC016-HARNESS-SMOKE');
try {
  const clock = createFixedClock('2026-01-15T10:00:00.000Z');
  const nextId = createStableIdGenerator('spec016-smoke');
  const fixtures = loadSpec016CurrentSourceFixtures(isolated.db, clock);
  const before = snapshotSqliteDatabase(isolated.db);
  const assertions: Array<{ name: string; passed: boolean }> = [];
const requestRecords: Array<Record<string, unknown>> = [];
  function check(name: string, assertion: () => void): void {
    assertion();
    assertions.push({ name, passed: true });
  }
  async function checkAsync(name: string, assertion: () => Promise<void>): Promise<void> {
    await assertion();
    assertions.push({ name, passed: true });
  }
  check('independent decimal oracle requires explicit rounding and uses integer arithmetic', () => {
    assert.equal(toScaledInteger('12.34', 2, 'HALF_UP'), 1234n);
    assert.equal(fromScaledInteger(1234n, 2), '12.34');
    assert.equal(multiplyScaled(125n, 200n, 2, 'HALF_UP'), 250n);
    assert.equal(divideScaled(100n, 300n, 2, 'HALF_UP'), 33n);
    assert.equal(applyPercentScaled(10000n, 750n, 2, 'HALF_UP'), 750n);
    assert.equal(toScaledInteger('1.005', 2, 'HALF_UP'), 101n);
    assert.equal(toScaledInteger('1.005', 2, 'HALF_EVEN'), 100n);
    assert.equal(toScaledInteger('-1.005', 2, 'HALF_UP'), -101n);
  });
  check('named fixture fault injection rolls back the complete seed transaction', () => {
    const faultDb = createIsolatedSpec016Database('SPEC016-FAULT-ROLLBACK');
    try {
      assert.throws(
        () => loadSpec016CurrentSourceFixtures(faultDb.db, clock, { faultAt: 'after-products' }),
        TestFaultInjectedError,
      );
      assert.equal((faultDb.db.prepare("SELECT COUNT(*) AS count FROM tenants WHERE tenant_id = 'tenant-a'").get() as { count: number }).count, 0);
      assert.equal((faultDb.db.prepare("SELECT COUNT(*) AS count FROM products WHERE tenant_id = 'tenant-a'").get() as { count: number }).count, 0);
      assert.equal((faultDb.db.prepare("SELECT COUNT(*) AS count FROM warehouses WHERE tenant_id = 'tenant-a'").get() as { count: number }).count, 0);
    } finally {
      faultDb.cleanup();
    }
  });
  check('migrations are applied and checksummed', () => {
    assert.ok(isolated.migrations.length >= 12);
    assert.ok(isolated.migrations.every((entry) => entry.applied && /^[a-f0-9]{64}$/.test(entry.checksum)));
  });
  check('foreign-key enforcement and referential integrity are enabled', () => {
    assert.equal(isolated.db.pragma('foreign_keys', { simple: true }), 1);
    assert.deepEqual(isolated.db.pragma('foreign_key_check'), []);
  });
  check('second manager and warehouse blocker fixture identities are seeded', () => {
    assert.equal((isolated.db.prepare("SELECT COUNT(*) AS count FROM memberships WHERE membership_id = 'usr-manager-2'").get() as { count: number }).count, 1);
    assert.equal((isolated.db.prepare("SELECT COUNT(*) AS count FROM warehouses WHERE id = 'warehouse-blocked'").get() as { count: number }).count, 1);
  });
  check('overlapping SKU fixture is tenant-scoped', () => {
    const rows = isolated.db.prepare("SELECT tenant_id, id FROM products WHERE sku = 'NX-DEMO-001' ORDER BY tenant_id").all();
    assert.deepEqual(rows, [{ tenant_id: 'tenant-a', id: 'product-a' }, { tenant_id: 'tenant-b', id: 'product-a-b' }]);
  });
  check('active reservation totals equal reserve buckets', () => {
    const rows = isolated.db.prepare("SELECT s.reserve, COALESCE(SUM(CASE WHEN r.status = 'active' THEN r.quantity ELSE 0 END), 0) AS active_reserved FROM stock_levels s LEFT JOIN reservations r ON r.tenant_id = s.tenant_id AND r.product_id = s.product_id AND r.warehouse_id = s.warehouse_id WHERE s.tenant_id = 'tenant-a' GROUP BY s.product_id, s.warehouse_id, s.reserve").all() as Array<{ reserve: number; active_reserved: number }>;
    assert.ok(rows.every((row) => row.reserve === row.active_reserved));
  });
  check('baseline has no in-flight transfer or hidden transit', () => {
    const open = isolated.db.prepare("SELECT COUNT(*) AS count FROM transfers WHERE tenant_id = 'tenant-a' AND status IN ('draft', 'requested', 'pending_approval', 'in_transit')").get() as { count: number };
    const transit = isolated.db.prepare("SELECT COALESCE(SUM(transit), 0) AS quantity FROM stock_levels WHERE tenant_id = 'tenant-a'").get() as { quantity: number };
    assert.equal(open.count, 0);
    assert.equal(transit.quantity, 0);
  });
  check('fixed clock and stable ID generator are deterministic', () => {
    assert.equal(clock.nowIso(), '2026-01-15T10:00:00.000Z');
    assert.equal(nextId('request'), 'spec016-smoke-request-0001');
    clock.advanceBy(60_000);
    assert.equal(clock.nowIso(), '2026-01-15T10:01:00.000Z');
    clock.advanceTo('2026-01-15T10:02:00.000Z');
    assert.equal(clock.nowIso(), '2026-01-15T10:02:00.000Z');
  });
  check('fixture-file hashing records byte length and SHA-256', () => {
    const fixturePath = path.join(isolated.directory, 'synthetic-fixture.txt');
    fs.writeFileSync(fixturePath, 'synthetic-only-fixture');
    const loaded = loadFixtureFile(isolated.directory, 'synthetic-fixture.txt');
    const result = hashFixtureFile(fixturePath);
    assert.equal(loaded.byteLength, Buffer.byteLength('synthetic-only-fixture'));
    assert.equal(loaded.bytes.toString('utf8'), 'synthetic-only-fixture');
    assert.equal(result.byteLength, loaded.byteLength);
    assert.equal(result.sha256, loaded.sha256);
    assert.match(result.sha256, /^[a-f0-9]{64}$/);
  });
  await checkAsync('independent database connections and concurrency barrier are reusable', async () => {
    const peer = openIndependentSpec016Connection(isolated.dbPath);
    try {
      assert.equal(peer.pragma('foreign_keys', { simple: true }), 1);
      assert.equal((peer.prepare("SELECT COUNT(*) AS count FROM tenants").get() as { count: number }).count, 3);
    } finally {
      peer.close();
    }
    const barrier = createAsyncBarrier(2);
    let bothReleased = false;
    await Promise.all([
      (async () => { await barrier.wait(); assert.equal(barrier.arrived, 2); })(),
      (async () => { await barrier.wait(); assert.equal(barrier.arrived, 2); bothReleased = true; })(),
    ]);
    assert.equal(bothReleased, true);
  });
  const httpServer = createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json');
    if (request.url === '/set-cookie') {
      response.setHeader('Set-Cookie', 'spec016-session=synthetic-cookie-value; HttpOnly; SameSite=Lax');
      response.setHeader('X-Request-Id', 'spec016-http-001');
      response.end(JSON.stringify({ ok: true }));
      return;
    }
    response.setHeader('X-Request-Id', 'spec016-http-002');
    response.end(JSON.stringify({
      cookie: request.headers.cookie || '',
      origin: request.headers.origin || '',
      referer: request.headers.referer || '',
      fetchSite: request.headers['sec-fetch-site'] || '',
    }));
  });
  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(0, '127.0.0.1', resolve);
  });
  try {
    const address = httpServer.address();
    if (!address || typeof address === 'string') throw new Error('Unable to bind local HTTP test server');
    const client = createHttpTestClient('http://127.0.0.1:' + address.port);
    const setCookie = await client.request('/set-cookie', {
      headers: { Authorization: 'Bearer synthetic-secret-value' },
    });
    assert.equal(setCookie.response.status, 200);
    const echo = await client.request('/echo', {
      method: 'POST',
      origin: 'https://test.invalid',
      referer: 'https://test.invalid/form',
      fetchSite: 'same-origin',
      fetchMode: 'cors',
      fetchDest: 'empty',
      body: { password: 'synthetic-secret-value' },
    });
    const echoBody = echo.body as { cookie: string; origin: string; referer: string; fetchSite: string };
    assert.equal(echoBody.cookie, 'spec016-session=synthetic-cookie-value');
    assert.equal(echoBody.origin, 'https://test.invalid');
    assert.equal(echoBody.referer, 'https://test.invalid/form');
    assert.equal(echoBody.fetchSite, 'same-origin');
    assert.equal(client.getRecords().length, 2);
    assert.ok(!JSON.stringify(client.getRecords()).includes('synthetic-secret-value'));
    assert.ok(!JSON.stringify(client.getRecords()).includes('synthetic-cookie-value'));
    await assert.rejects(() => client.request('https://outside.invalid/'), /cannot leave its configured origin/);
    requestRecords.push(...client.getRecords());
    assertions.push({ name: 'reusable HTTP client isolates cookies, controls request metadata and redacts secrets', passed: true });
  } finally {
    await new Promise<void>((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
  }
  check('read-only operations leave the full database snapshot unchanged', () => {
    isolated.db.prepare("SELECT COUNT(*) AS count FROM products WHERE tenant_id = 'tenant-a'").get();
    isolated.db.prepare("SELECT COUNT(*) AS count FROM ledger WHERE tenant_id = 'tenant-a'").get();
    assert.deepEqual(snapshotSqliteDatabase(isolated.db), before);
  });
  const after = snapshotSqliteDatabase(isolated.db);
  const evidenceDirectory = process.env.NEXORA_SPEC016_EVIDENCE_DIR
    ? path.resolve(process.env.NEXORA_SPEC016_EVIDENCE_DIR)
    : path.resolve(process.cwd(), 'artifacts/spec016-harness-smoke');
  writeSpec016Evidence({
    outputDirectory: evidenceDirectory,
    testId: 'SPEC016-HARNESS-SMOKE',
    criterionId: null,
    buildSha: process.env.GITHUB_SHA || null,
    sqliteVersion: String((isolated.db.prepare('SELECT sqlite_version() AS version').get() as { version: string }).version),
    migrations: isolated.migrations,
    fixtures,
    before,
    after,
    assertions,
    requests: requestRecords,
    result: 'PASS',
  });
  assert.ok(fs.existsSync(path.join(evidenceDirectory, 'manifest.json')));
  assert.ok(fs.existsSync(path.join(evidenceDirectory, 'before-after-db.json')));
  assert.ok(fs.readFileSync(path.join(evidenceDirectory, 'reviewer.txt'), 'utf8').endsWith('\n'));
  console.log('SPEC-016 harness smoke passed (' + assertions.length + ' assertions); evidence: ' + evidenceDirectory);
} finally {
  isolated.cleanup();
}
