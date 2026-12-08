import { createHash } from 'node:crypto';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, getMigrationManifest, type MigrationEvidence, type SqliteDb } from '../db.ts';

export function createFixedClock(initial: string) {
  let time = Date.parse(initial);
  if (!Number.isFinite(time)) throw new Error('Invalid fixed-clock timestamp');
  return {
    now: () => new Date(time),
    nowIso: () => new Date(time).toISOString(),
    advanceBy: (milliseconds: number) => {
      if (!Number.isFinite(milliseconds) || milliseconds < 0) throw new Error('Clock can only advance by a non-negative duration');
      time += milliseconds;
    },
    advanceTo: (value: string) => {
      const next = Date.parse(value);
      if (!Number.isFinite(next) || next < time) throw new Error('Clock cannot move backwards');
      time = next;
    },
  };
}

export function createStableIdGenerator(namespace: string) {
  const prefix = namespace.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!prefix) throw new Error('Stable ID namespace is required');
  let sequence = 0;
  return (label: string) => {
    const part = label.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!part) throw new Error('Stable ID label is required');
    sequence += 1;
    return prefix + '-' + part + '-' + String(sequence).padStart(4, '0');
  };
}

export function createIsolatedSpec016Database(testId: string) {
  const safe = testId.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!safe) throw new Error('Stable test ID is required');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-' + safe + '-'));
  const dbPath = path.join(directory, 'scenario.sqlite');
  let db: SqliteDb | undefined;
  try {
    db = openDatabase(dbPath);
    if ((db.pragma('foreign_keys', { simple: true }) as number) !== 1) throw new Error('SQLite foreign keys are disabled');
    const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>;
    if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') throw new Error('Fresh test DB failed integrity_check');
    const migrations = getMigrationManifest(db);
    if (!migrations.length || migrations.some((entry) => !entry.applied || !/^[a-f0-9]{64}$/.test(entry.checksum))) {
      throw new Error('Migration application/checksum evidence is incomplete');
    }
    return {
      directory,
      dbPath,
      db,
      migrations,
      cleanup: () => {
        if (db && db.open) db.close();
        fs.rmSync(directory, { recursive: true, force: true });
      },
    };
  } catch (error) {
    if (db && db.open) db.close();
    fs.rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}

function sha256(value: Buffer | string): string {
  return createHash('sha256').update(value).digest('hex');
}

export class TestFaultInjectedError extends Error {
  constructor(point: string) {
    super('SPEC-016 test fault injected at ' + point);
    this.name = 'TestFaultInjectedError';
  }
}

export function createTestFaultInjector(failAt?: string) {
  const reached: string[] = [];
  return {
    hit(point: string) {
      reached.push(point);
      if (failAt === point) throw new TestFaultInjectedError(point);
    },
    getReachedPoints: () => reached.slice(),
  };
}

export function loadSpec016CurrentSourceFixtures(
  db: SqliteDb,
  clock: ReturnType<typeof createFixedClock>,
  options: { faultAt?: string } = {},
) {
  const now = clock.nowIso();
  const fault = createTestFaultInjector(options.faultAt);
  const seed = db.transaction(() => {
  const tenant = db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES (?, ?, 'active', ?)");
  tenant.run('tenant-a', 'Nexora Demo LLC', now);
  tenant.run('tenant-b', 'Contoso Demo Ltd.', now);
  fault.hit('after-tenants');

  const user = db.prepare("INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at) VALUES (?, ?, NULL, 0, NULL, 0, ?, ?)");
  [['user-dir-a', 'director-a', 'active'], ['user-mgr-a', 'manager-a', 'active'], ['user-mgr-a2', 'manager-a2', 'active'], ['user-wh-a', 'warehouse-a', 'active'], ['user-dir-b', 'director-b', 'active'], ['user-disabled-a', 'disabled-a', 'disabled'], ['user-no-tenant', 'outside-a', 'active']]
    .forEach((row) => user.run(row[0], row[1], row[2], now));

  const member = db.prepare("INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at, deactivated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
  [['usr-director', 'tenant-a', 'user-dir-a', 'Director A', 'admin'], ['usr-manager-1', 'tenant-a', 'user-mgr-a', 'Manager A', 'manager'], ['usr-manager-2', 'tenant-a', 'user-mgr-a2', 'Manager A2', 'manager'], ['usr-storekeeper', 'tenant-a', 'user-wh-a', 'Warehousekeeper A', 'storekeeper'], ['member-dir-b', 'tenant-b', 'user-dir-b', 'Director B', 'admin']]
    .forEach((row) => member.run(row[0], row[1], row[2], row[3], row[4], row[4], 'active', now, null));
  member.run('user-disabled-a', 'tenant-a', 'user-disabled-a', 'Former employee A', 'manager', 'Former manager', 'disabled', now, now);
  fault.hit('after-identity');

  const warehouse = db.prepare("INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
  [['msk', 'tenant-a', 'MSK', 'Moscow', 'Moscow', 1, 0], ['spb', 'tenant-a', 'SPB', 'Saint Petersburg', 'Saint Petersburg', 1, 1], ['rov', 'tenant-a', 'ROV', 'Rostov-on-Don', 'Rostov', 1, 2], ['warehouse-archived', 'tenant-a', 'ARCH', 'Synthetic', 'Archived', 0, 3], ['warehouse-blocked', 'tenant-a', 'BLOCK', 'Synthetic', 'Blocked', 1, 4], ['msk-b', 'tenant-b', 'MSK', 'Moscow', 'Moscow B', 1, 0]]
    .forEach((row) => warehouse.run(row[0], row[1], row[2], row[3], row[4], 'Synthetic address', row[5], row[6], now));
  fault.hit('after-warehouses');

  const product = db.prepare("INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory, price_stop_usd, price_partner_usd, price_wholesale_usd, price_retail_usd, price_site_usd, is_archived, version, updated_at, min_stock) VALUES (?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?, ?, 1, ?, ?)");
  [
    ['product-a', 'tenant-a', 'NX-DEMO-001', 'Demo pump', 'Equipment', 80, 90, 100, 125, 130, 0, 5],
    ['product-b', 'tenant-a', 'NX-DEMO-002', 'Demo valve', 'Components', 12.5, 14, 15, 18, 19, 0, 2],
    ['product-c', 'tenant-a', 'NX-DEMO-003', 'Demo sensor', 'Components', null, null, null, null, null, 0, 0],
    ['product-archived', 'tenant-a', 'NX-DEMO-004', 'Archived demo part', 'Components', 5, 6, 7, 8, 9, 1, 0],
    ['product-a-b', 'tenant-b', 'NX-DEMO-001', 'Tenant B demo pump', 'Equipment', 80, 90, 100, 125, 130, 0, 5],
  ].forEach((row) => product.run(row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9], row[10], now, row[11]));
  fault.hit('after-products');

  const stock = db.prepare("INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, 0, ?)");
  [['tenant-a', 'product-a', 'msk', 20, 5], ['tenant-a', 'product-a', 'spb', 8, 2], ['tenant-a', 'product-a', 'rov', 0, 0], ['tenant-a', 'product-b', 'msk', 3, 0], ['tenant-a', 'product-b', 'spb', 10, 0], ['tenant-a', 'product-c', 'msk', 0, 0], ['tenant-b', 'product-a-b', 'msk-b', 20, 5]]
    .forEach((row) => stock.run(row[0], row[1], row[2], row[3], row[4]));
  fault.hit('after-stock');

  const reservation = db.prepare("INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name, warehouse_id, quantity, client_name, price_tier, comment, status, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  reservation.run('RSV-ACT-01', 'tenant-a', 'RSV-0001', 'product-a', 'NX-DEMO-001', 'Demo pump', 'msk', 5, 'Contoso Demo', 'retail', '', 'active', 'Manager A', 'manager', now, now);
  reservation.run('RSV-ACT-03', 'tenant-a', 'RSV-0003', 'product-a', 'NX-DEMO-001', 'Demo pump', 'spb', 2, 'Contoso Demo', 'retail', '', 'active', 'Manager A', 'manager', now, now);
  reservation.run('RSV-TERM-01', 'tenant-a', 'RSV-0005', 'product-b', 'NX-DEMO-002', 'Demo valve', 'spb', 2, 'Contoso Demo', 'retail', '', 'fulfilled', 'Manager A', 'manager', now, now);
  fault.hit('after-reservations');

  const transfer = db.prepare("INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name, from_warehouse_id, to_warehouse_id, quantity, status, comment, created_by, created_by_role, created_at, completed_at, completed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  transfer.run('TR-RECEIVED-01', 'tenant-a', 'TR-0001', 'product-b', 'NX-DEMO-002', 'Demo valve', 'spb', 'rov', 3, 'received', 'Synthetic terminal transfer', 'Manager A', 'manager', now, now, 'Manager A');
  transfer.run('TR-CANCEL-01', 'tenant-a', 'TR-0002', 'product-a', 'NX-DEMO-001', 'Demo pump', 'msk', 'rov', 2, 'cancelled', 'Synthetic cancelled transfer', 'Manager A', 'manager', now, now, 'Manager A');
  fault.hit('after-transfers');

  const inbound = db.prepare("INSERT INTO inbound_transit_review_items (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity, status, sender, destination_warehouse_id, shipment_date, expected_arrival_date, converted_shipment_id, closure_reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  inbound.run('REV-01', 'tenant-a', 'a'.repeat(64), 'synthetic-inbound.csv', 2, 'NX-DEMO-001', 'Demo pump', 12, 'requires_details', 'Northwind Parts Demo', 'spb', null, '2026-01-20', null, null, now, now);
  inbound.run('REV-02', 'tenant-a', 'b'.repeat(64), 'synthetic-inbound.csv', 3, 'NX-DEMO-002', 'Demo valve', 5, 'closed_without_shipment', 'Northwind Parts Demo', 'msk', null, null, null, 'Synthetic duplicate review', now, now);
  fault.hit('after-inbound');

  const setting = db.prepare('INSERT INTO settings (tenant_id, key, value) VALUES (?, ?, ?)');
  setting.run('tenant-a', 'company_profile', JSON.stringify({ companyName: 'Nexora Demo LLC', legalName: 'Nexora Demo LLC', taxIdentifier: 'TEST-TAX-001', address: 'Synthetic only' }));
  setting.run('tenant-a', 'fx', JSON.stringify({ usdToRub: 90.5, cbrRate: 90.5, markupPercent: 0, manualOverride: null, source: 'SPEC-016 synthetic fixture', updatedAt: now, cbrDate: now.slice(0, 10) }));

  const fx = db.prepare("INSERT INTO fx_rates (tenant_id, cbr_rate, source, rate_date, fetched_at, effective_rate, manual_override, markup_percent, actor_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
  fx.run('tenant-a', 90.5, 'SPEC-016 synthetic fixture', '2026-01-14', now, 90.5, null, 0, 'Fixture');
  fx.run('tenant-a', 91.25, 'SPEC-016 synthetic fixture', '2026-01-15', now, 91.25, null, 0, 'Fixture');
  fault.hit('after-fx');

  const ledger = db.prepare("INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, warehouse_id, target_warehouse_id, product_id, sku, quantity_delta, details, actor_id, impersonated_by, details_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  ledger.run('tenant-a', 'LEDGER-SPEC016-001', now, 'stock_received', 'Manager A', 'manager', 'msk', null, 'product-a', 'NX-DEMO-001', 2, 'Synthetic fixture event', 'usr-manager-1', null, JSON.stringify({ fixture: true }));
  ledger.run('tenant-a', 'LEDGER-SPEC016-002', now, 'transfer_received', 'Director A', 'admin', 'spb', 'rov', 'product-b', 'NX-DEMO-002', 3, 'Synthetic fixture event', 'usr-director', null, JSON.stringify({ fixture: true }));
  fault.hit('after-ledger');

  const grant = db.prepare("INSERT INTO warehouse_grants (grant_id, tenant_id, membership_id, warehouse_id, granted_by_membership_id, granted_at, grant_reason) VALUES (?, ?, ?, ?, ?, ?, ?)");
  grant.run('GRANT-WH-A-MSK', 'tenant-a', 'usr-storekeeper', 'msk', 'usr-director', now, 'Synthetic fixture grant');
  grant.run('GRANT-WH-A-SPB', 'tenant-a', 'usr-storekeeper', 'spb', 'usr-director', now, 'Synthetic fixture grant');
  fault.hit('after-grants');

  return {
    schemaVersion: 'SPEC-016 v0.2',
    createdAt: now,
    fixtureGroupsLoaded: ['F-IDENTITY (current-source subset)', 'F-WAREHOUSE (current-source subset)', 'F-PRODUCT (valid baseline; duplicate candidate deferred)', 'F-STOCK', 'F-RESERVATION (baseline; overlays deferred)', 'F-TRANSFER (terminal baseline; overlays deferred)', 'F-INBOUND', 'F-SECURITY (identity/grants subset)', 'F-FINANCE (FX-history only)'],
    fixtureIds: ['TEN-A', 'TEN-B', 'CO-A', 'U-DIR-A', 'U-MGR-A', 'U-MGR-A2', 'U-WH-A', 'U-DIR-B', 'U-DISABLED-A', 'U-OUTSIDE', 'WH-MSK', 'WH-SPB', 'WH-ROV', 'WH-ARCH', 'WH-BLOCK', 'PRD-A', 'PRD-B', 'PRD-C', 'PRD-ARCH', 'RSV-ACT-01', 'RSV-ACT-03', 'RSV-TERM-01', 'TR-RECEIVED-01', 'TR-CANCEL-01', 'REV-01', 'REV-02'],
    deferredFixtureGroups: {
      'F-COMMERCIAL': 'NOT_APPLICABLE_TO_CURRENT_BASELINE: seller/counterparty/quote aggregates are absent',
      'F-IMPORT': 'NOT_APPLICABLE_TO_CURRENT_BASELINE: durable import-job model is absent',
      'F-DOCUMENT': 'NOT_APPLICABLE_TO_CURRENT_BASELINE: revision-bound document artifacts are absent',
      'F-FINANCE': 'PARTIAL/BLOCKED: FX history is seeded; decimal oracle awaits approved tax/rounding policy',
      'F-OPERATIONS': 'PARTIAL: migration and integrity evidence is available; backup/restore fixtures are not part of this slice',
      'F-SECURITY': 'PARTIAL: synthetic identities and grants are seeded; full session/MFA/impersonation matrix is not part of this slice',
    },
    deferredScenarioOverlays: {
      'PRD-DUP': 'Negative-only duplicate-SKU candidate; excluded from the valid baseline',
      'RSV-ACT-02': 'Requires dedicated reserve=8 scenario snapshot',
      'RSV-EXP-01': 'Expiry-specific overlay under controlled clock',
      'TR-DRAFT-01': 'Draft/approval transition overlay',
      'TR-TRANSIT-01': 'Transit quantity overlay',
      'TR-SELF-APPROVE-01': 'Negative authorization overlay',
      'WH-BLOCK': 'Warehouse row is seeded; active-stock/document archive-blocker overlay is deferred',
    },
  };
  });
  return seed();
}

export interface DatabaseSnapshot {
  schemaVersion: 1;
  tables: Array<{ name: string; rows: Array<Record<string, unknown>> }>;
}

export function snapshotSqliteDatabase(db: SqliteDb): DatabaseSnapshot {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Array<{ name: string }>;
  return {
    schemaVersion: 1,
    tables: tables.map(({ name }) => {
      const escaped = '"' + name.replace(/"/g, '""') + '"';
      const columns = db.pragma('table_info(' + escaped + ')') as Array<{ name: string; pk: number }>;
      const keys = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk).map((column) => '"' + column.name.replace(/"/g, '""') + '"');
      const order = keys.length ? ' ORDER BY ' + keys.join(', ') : ' ORDER BY rowid';
      const rows = db.prepare('SELECT * FROM ' + escaped + order).all() as Array<Record<string, unknown>>;
      const safeRows = rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => {
        if (value === null || value === undefined) return [key, value];
        if (/password|pin_hash|token_hash|grant_hash|secret|credential|cookie/i.test(key)) return [key, 'sha256:' + sha256(Buffer.isBuffer(value) ? value : String(value))];
        if (Buffer.isBuffer(value)) return [key, 'sha256:' + sha256(value)];
        if (typeof value === 'bigint') return [key, value.toString()];
        return [key, value];
      })));
      return { name, rows: safeRows };
    }),
  };
}

export function hashFixtureFile(filePath: string): { byteLength: number; sha256: string } {
  const loaded = loadFixtureFile(path.dirname(path.resolve(filePath)), path.basename(filePath));
  return { byteLength: loaded.byteLength, sha256: loaded.sha256 };
}

export function writeSpec016Evidence(input: {
  outputDirectory: string;
  testId: string;
  criterionId: string | null;
  buildSha: string | null;
  sqliteVersion: string;
  migrations: MigrationEvidence[];
  fixtures: unknown;
  before: DatabaseSnapshot;
  after: DatabaseSnapshot;
  assertions: Array<{ name: string; passed: boolean }>;
  result: 'PASS' | 'FAIL' | 'BLOCKED';
  requests?: Array<Record<string, unknown>>;
  review?: { reviewerId: string; reviewedOn: string; decision: 'ACCEPTED'; reference: string };
}) {
  if (input.review && (!input.review.reviewerId.trim() || !/^\\d{4}-\\d{2}-\\d{2}$/.test(input.review.reviewedOn) || input.review.decision !== 'ACCEPTED' || !input.review.reference.trim())) {
    throw new Error('Invalid SPEC-016 reviewer sign-off metadata');
  }
  fs.mkdirSync(input.outputDirectory, { recursive: true });
  const reviewerText = input.review
    ? `OWNER ACCEPTED — reviewer: ${input.review.reviewerId}; reviewedOn: ${input.review.reviewedOn}; decision: ${input.review.decision}; reference: ${input.review.reference}.\n`
    : 'NOT_ASSIGNED — automated harness evidence only; owner/reviewer acceptance is pending.\n';
  const files: Record<string, string> = {
    'before-after-db.json': JSON.stringify({ before: input.before, after: input.after }, null, 2),
    'request-response.log': (input.requests || []).map((request) => JSON.stringify(request)).join('\n') + '\n',
    'assertions.json': JSON.stringify(input.assertions, null, 2),
    'reviewer.txt': reviewerText,
  };
  const hashes: Record<string, string> = {};
  Object.entries(files).forEach(([name, content]) => {
    fs.writeFileSync(path.join(input.outputDirectory, name), content, { encoding: 'utf8', mode: 0o600 });
    hashes[name] = sha256(content);
  });
  const manifest = {
    testId: input.testId,
    criterionId: input.criterionId,
    result: input.result,
    buildSha: input.buildSha || 'NOT_AVAILABLE',
    nodeVersion: process.version,
    platform: process.platform,
    sqliteVersion: input.sqliteVersion,
    command: 'npm test',
    migrationManifest: input.migrations,
    fixtureManifest: input.fixtures,
    fixtureManifestSha256: sha256(JSON.stringify(input.fixtures)),
    evidenceFiles: hashes,
    reviewerStatus: input.review ? 'OWNER_ACCEPTED' : 'NOT_ASSIGNED',
    review: input.review || null,
  };
  const text = JSON.stringify(manifest, null, 2);
  fs.writeFileSync(path.join(input.outputDirectory, 'manifest.json'), text, { encoding: 'utf8', mode: 0o600 });
  hashes['manifest.json'] = sha256(text);
  return { directory: input.outputDirectory, artifactHashes: hashes };
}

export function openIndependentSpec016Connection(dbPath: string): SqliteDb {
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  if ((db.pragma('foreign_keys', { simple: true }) as number) !== 1) {
    db.close();
    throw new Error('Independent SQLite connection did not enable foreign keys');
  }
  return db;
}

export function createAsyncBarrier(parties: number) {
  if (!Number.isInteger(parties) || parties < 1) throw new Error('Barrier parties must be a positive integer');
  let arrivals = 0;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  return {
    wait: async () => {
      arrivals += 1;
      if (arrivals > parties) throw new Error('Barrier received more arrivals than configured');
      if (arrivals === parties) release();
      await gate;
    },
    get arrived() { return arrivals; },
  };
}

export function loadFixtureFile(rootDirectory: string, relativePath: string): { bytes: Buffer; byteLength: number; sha256: string } {
  const root = path.resolve(rootDirectory);
  const target = path.resolve(root, relativePath);
  const relative = path.relative(root, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Fixture file path must stay inside its declared root');
  }
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('Fixture must be a regular non-symlink file');
  const bytes = fs.readFileSync(target);
  return { bytes, byteLength: bytes.byteLength, sha256: sha256(bytes) };
}
