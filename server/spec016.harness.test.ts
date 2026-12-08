import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createFixedClock,
  createIsolatedSpec016Database,
  createStableIdGenerator,
  loadSpec016CurrentSourceFixtures,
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
  function check(name: string, assertion: () => void): void {
    assertion();
    assertions.push({ name, passed: true });
  }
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
    const result = hashFixtureFile(fixturePath);
    assert.equal(result.byteLength, Buffer.byteLength('synthetic-only-fixture'));
    assert.match(result.sha256, /^[a-f0-9]{64}$/);
  });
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
    result: 'PASS',
  });
  assert.ok(fs.existsSync(path.join(evidenceDirectory, 'manifest.json')));
  assert.ok(fs.existsSync(path.join(evidenceDirectory, 'before-after-db.json')));
  console.log('SPEC-016 harness smoke passed (' + assertions.length + ' assertions); evidence: ' + evidenceDirectory);
} finally {
  isolated.cleanup();
}
