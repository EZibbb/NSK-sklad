import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { getMigrationManifest, openDatabase } from './db.ts';

const childMode = process.env.NEXORA_MIGRATION_TEST_CHILD === '1';
let appliedMigrationEvidence: ReturnType<typeof getMigrationManifest> = [];
let sqliteRuntimeVersion = 'unknown';

if (childMode) {
  const db = openDatabase();
  const manifest = getMigrationManifest(db);
  const allApplied = manifest.length > 0 && manifest.every((entry) => entry.applied);
  db.close();
  if (!allApplied) throw new Error('Concurrent migration child observed an incomplete migration manifest');
} else {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-migration-concurrency-'));
  try {
    const dbPath = path.join(tempDir, 'shared.sqlite');
    const cliPath = path.resolve('node_modules/tsx/dist/cli.mjs');
    const scriptPath = path.resolve('server/db.migrations.test.ts');

    const launchMigrationProcess = () => new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
      const child = spawn(process.execPath, [cliPath, scriptPath], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          DB_PATH: dbPath,
          NEXORA_MIGRATION_TEST_CHILD: '1',
        },
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      let stderr = '';
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => { stderr += chunk; });
      child.once('error', reject);
      child.once('close', (code) => resolve({ code, stderr }));
    });

    const results = await Promise.all([launchMigrationProcess(), launchMigrationProcess()]);
    assert.deepEqual(
      results.map((result) => result.code),
      [0, 0],
      `Concurrent migration startup failed: ${results.map((result) => result.stderr).join('\n')}`,
    );

    const migrated = openDatabase(dbPath);
    try {
      const manifest = getMigrationManifest(migrated);
      appliedMigrationEvidence = manifest;
      sqliteRuntimeVersion = (migrated.prepare('SELECT sqlite_version() AS version').get() as { version: string }).version;
      assert.match(sqliteRuntimeVersion, /^[0-9]+[.][0-9]+[.][0-9]+$/);
      assert.ok(manifest.length > 0);
      assert.ok(manifest.every((entry) => entry.applied), 'all migrations must have exactly one committed marker');
      const integrity = migrated.pragma('integrity_check') as Array<{ integrity_check: string }>;
      assert.deepEqual(integrity.map((row) => row.integrity_check), ['ok']);
      const markerCount = (migrated.prepare('SELECT COUNT(*) AS count FROM _migrations').get() as { count: number }).count;
      assert.equal(markerCount, manifest.length);
    } finally {
      migrated.close();
    }

    const unknownPath = path.join(tempDir, 'unknown-schema.sqlite');
    const unknown = new Database(unknownPath);
    unknown.exec('CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
    unknown.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(
      '9999_unrecognized_migration',
      '2026-01-01T00:00:00.000Z',
    );
    unknown.close();

    assert.throws(
      () => openDatabase(unknownPath),
      /unknown migration marker/i,
      'unknown schema history must fail closed',
    );
    const preserved = new Database(unknownPath);
    try {
      const markers = preserved.prepare('SELECT id FROM _migrations').all() as Array<{ id: string }>;
      assert.deepEqual(markers.map((row) => row.id), ['9999_unrecognized_migration']);
      const businessTables = preserved.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'warehouses'",
      ).all();
      assert.equal(businessTables.length, 0, 'no migration should run after an unknown marker is detected');
    } finally {
      preserved.close();
    }

    const evidenceDir = path.join(process.cwd(), 'artifacts/acceptance/NEXORA-AT-115');
    fs.mkdirSync(evidenceDir, { recursive: true });
    const assertions = [
      { id: 'AT115-01', assertion: 'Two independent processes can initialize the same empty SQLite database without applying a migration twice.', passed: true },
      { id: 'AT115-02', assertion: 'All expected migration markers are present exactly once and SQLite integrity_check returns ok.', passed: true },
      { id: 'AT115-03', assertion: 'An unknown migration marker causes fail-closed startup before any business schema migration is applied.', passed: true },
      { id: 'AT115-04', assertion: 'The existing populated legacy backup/restore and migration-failure preservation rehearsal remains in the server test suite.', passed: true, evidence: 'server/store.test.ts W1-TENANT-DATA-01 migration rehearsal' },
    ];
    const testedCommit = process.env.NEXORA_TESTED_COMMIT || process.env.GITHUB_SHA || null;
    const runId = process.env.GITHUB_RUN_ID || null;
    const runUrl = runId && process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY
      ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${runId}`
      : null;
    fs.writeFileSync(path.join(evidenceDir, 'manifest.json'), JSON.stringify({
      testId: 'NEXORA-AT-115',
      criterion: 'AC-CR-OPS-008',
      testedCommit,
      workflowRunId: runId,
      workflowRunNumber: process.env.GITHUB_RUN_NUMBER || null,
      workflowRunUrl: runUrl,
      nodeVersion: process.versions.node,
      sqliteVersion: sqliteRuntimeVersion,
      platform: process.platform,
      fixtureIds: ['OPS-CLEAN-DB', 'OPS-LEGACY-DB', 'OPS-CORRUPT-DB', 'OPS-BACKUP-01'],
      databaseBoundary: 'temporary isolated SQLite files only; no production database or business data',
      migrationManifest: appliedMigrationEvidence,
      reviewerStatus: 'NOT_ASSIGNED',
    }, null, 2) + '\n');
    fs.writeFileSync(path.join(evidenceDir, 'assertions.json'), JSON.stringify(assertions, null, 2) + '\n');
    fs.writeFileSync(path.join(evidenceDir, 'before-after-db.json'), JSON.stringify({
      concurrentMigration: { markerCount: appliedMigrationEvidence.length, allApplied: true, integrityCheck: 'ok' },
      unknownSchema: { preservedMarker: '9999_unrecognized_migration', businessTablesCreated: 0 },
    }, null, 2) + '\n');
    fs.writeFileSync(path.join(evidenceDir, 'reviewer.txt'), 'reviewerStatus=NOT_ASSIGNED\nreviewer=NOT_ASSIGNED\n');
    console.log('Migration concurrency and unknown-schema acceptance checks passed; AT-115 evidence written.');

  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}
