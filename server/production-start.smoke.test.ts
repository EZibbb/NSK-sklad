import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { loadRuntimeConfig } from './runtime.ts';

function reservePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => {
      const address = listener.address();
      if (!address || typeof address === 'string') {
        listener.close();
        reject(new Error('Unable to reserve a local TCP port'));
        return;
      }
      const port = address.port;
      listener.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function signalProcessTree(child: ChildProcessWithoutNullStreams, signal: NodeJS.Signals): void {
  if (process.platform !== 'win32' && child.pid !== undefined) {
    try {
      process.kill(-child.pid, signal);
      return;
    } catch {
      // Fall back to signaling the direct child if the process group has already exited.
    }
  }
  child.kill(signal);
}

function waitForClose(child: ChildProcessWithoutNullStreams, timeoutMs: number): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signalProcessTree(child, 'SIGKILL');
      reject(new Error('Production smoke child did not exit before timeout'));
    }, timeoutMs);
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });
}

async function waitForHttp(child: ChildProcessWithoutNullStreams, url: string, readOutput: () => string): Promise<Response> {
  const deadline = Date.now() + 15_000;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Production server exited early: ${readOutput()}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return response;
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = String(error);
    }
    await delay(100);
  }
  throw new Error(`Production server did not become ready: ${lastError}; ${readOutput()}`);
}

async function run(): Promise<void> {
  assert.equal(loadRuntimeConfig({}, '22.14.0').port, 3000);
  assert.equal(loadRuntimeConfig({ PORT: '8080' }, '22.14.0').port, 8080);
  assert.throws(() => loadRuntimeConfig({ PORT: 'not-a-port' }, '22.14.0'), /PORT must be an integer/i);
  assert.throws(() => loadRuntimeConfig({ DB_PATH: '   ' }, '22.14.0'), /DB_PATH must not be empty/i);
  assert.throws(() => loadRuntimeConfig({}, '20.0.0'), /Unsupported Node.js runtime/i);
  assert.throws(() => loadRuntimeConfig({ NODE_ENV: 'staging' }, '22.14.0'), /NODE_ENV must be development, test, or production/i);

  const runtimeDb = new Database(':memory:');
  const sqliteVersion = (runtimeDb.prepare('SELECT sqlite_version() AS version').get() as { version: string }).version;
  runtimeDb.close();
  assert.match(sqliteVersion, /^[0-9]+[.][0-9]+[.][0-9]+$/);

  const repoRoot = process.cwd();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-production-start-'));
  let productionChild: ChildProcessWithoutNullStreams | null = null;
  try {
    assert.ok(fs.statSync(path.join(repoRoot, 'dist', 'index.html')).isFile(), 'production smoke requires the preceding build step');

    const port = await reservePort();
    const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    productionChild = spawn(npmCommand, ['start'], {
      cwd: repoRoot,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(port),
        DB_PATH: path.join(tempDir, 'production.sqlite'),
        EXPORT_STORAGE_DIR: path.join(tempDir, 'private-exports'),
        OPTICSTOCK_SKIP_INITIAL_FX_SYNC: '1',
      },
      stdio: 'pipe',
      detached: process.platform !== 'win32',
    });
    let output = '';
    productionChild.stdout.setEncoding('utf8');
    productionChild.stderr.setEncoding('utf8');
    productionChild.stdout.on('data', (chunk: string) => { output += chunk; });
    productionChild.stderr.on('data', (chunk: string) => { output += chunk; });

    const bootstrap = await waitForHttp(productionChild, `http://127.0.0.1:${port}/api/auth/bootstrap`, () => output);
    assert.equal(bootstrap.status, 200);
    const page = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<html[\s>]/i, 'production command must serve the built SPA');

    signalProcessTree(productionChild, 'SIGTERM');
    const normalExit = await waitForClose(productionChild, 5000);
    assert.ok(normalExit.signal === 'SIGTERM' || normalExit.code === 0 || normalExit.code === 143);
    productionChild = null;

    const emptyCwd = path.join(tempDir, 'missing-dist-cwd');
    fs.mkdirSync(emptyCwd);
    const missingPort = await reservePort();
    const missingDistChild = spawn(process.execPath, [path.join(repoRoot, 'server.ts')], {
      cwd: emptyCwd,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(missingPort),
        DB_PATH: path.join(tempDir, 'missing-dist.sqlite'),
        EXPORT_STORAGE_DIR: path.join(tempDir, 'missing-dist-exports'),
        OPTICSTOCK_SKIP_INITIAL_FX_SYNC: '1',
      },
      stdio: 'pipe',
    });
    let missingOutput = '';
    missingDistChild.stdout.setEncoding('utf8');
    missingDistChild.stderr.setEncoding('utf8');
    missingDistChild.stdout.on('data', (chunk: string) => { missingOutput += chunk; });
    missingDistChild.stderr.on('data', (chunk: string) => { missingOutput += chunk; });
    const missingExit = await waitForClose(missingDistChild, 10_000);
    assert.equal(missingExit.code, 1, `missing production dist must fail closed: ${missingOutput}`);
    assert.match(missingOutput, /production startup requires built frontend assets/i);
    const evidenceDir = path.join(repoRoot, 'artifacts/acceptance/NEXORA-AT-113');
    fs.mkdirSync(evidenceDir, { recursive: true });
    const assertions = [
      { id: 'AT113-01', assertion: 'Node.js 22.x runtime is accepted, unsupported Node major is rejected, and the SQLite engine version is recorded.', passed: true },
      { id: 'AT113-02', assertion: 'PORT defaults to 3000; valid configured port is accepted; malformed port is rejected.', passed: true },
      { id: 'AT113-03', assertion: 'Blank DB_PATH and unsupported NODE_ENV fail runtime configuration validation.', passed: true },
      { id: 'AT113-04', assertion: 'The exact npm start production command serves the API bootstrap and built SPA from dist.', passed: true },
      { id: 'AT113-05', assertion: 'Production startup with missing dist exits with a diagnostic error and does not fall back to Vite.', passed: true },
    ];
    const testedCommit = process.env.NEXORA_TESTED_COMMIT || process.env.GITHUB_SHA || null;
    const runId = process.env.GITHUB_RUN_ID || null;
    const runUrl = runId && process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY
      ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${runId}`
      : null;
    fs.writeFileSync(path.join(evidenceDir, 'manifest.json'), JSON.stringify({
      testId: 'NEXORA-AT-113',
      criterion: 'AC-CR-OPS-006',
      testedCommit,
      workflowRunId: runId,
      workflowRunNumber: process.env.GITHUB_RUN_NUMBER || null,
      workflowRunUrl: runUrl,
      nodeVersion: process.versions.node,
      sqliteVersion,
      platform: process.platform,
      architecture: process.arch,
      runtimeContract: { node: '22.x', portDefault: 3000, databasePath: 'optional DB_PATH; default data/warehouse.sqlite', exportStorage: 'optional EXPORT_STORAGE_DIR; private home-directory default', nodeEnv: ['development', 'test', 'production'] },
      fixtureIds: ['OPS-CLEAN-DB', 'OPS-STARTUP-FAIL'],
      databaseBoundary: 'temporary isolated SQLite files only; no production database or business data',
      reviewerStatus: 'NOT_ASSIGNED',
    }, null, 2) + '\n');
    fs.writeFileSync(path.join(evidenceDir, 'assertions.json'), JSON.stringify(assertions, null, 2) + '\n');
    fs.writeFileSync(path.join(evidenceDir, 'reviewer.txt'), 'reviewerStatus=NOT_ASSIGNED\nreviewer=NOT_ASSIGNED\n');
    console.log('Production start and fail-closed missing-dist smoke checks passed; AT-113 evidence written.');

  } finally {
    if (productionChild && productionChild.exitCode === null) {
      signalProcessTree(productionChild, 'SIGKILL');
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
