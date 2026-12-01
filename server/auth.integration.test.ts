/**
 * Изолированные HTTP integration tests авторизации.
 * Запуск: npm test
 * Сервер стартует отдельным процессом на временной SQLite DB.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opticstock-auth-http-'));
const dbPath = path.join(tempDir, 'auth-test.sqlite');
const port = 31000 + (process.pid % 20000);
const baseUrl = `http://127.0.0.1:${port}`;
const managerPassword = 'Manager-Test-2026!';
const directorPassword = 'Director-Test-2026!';

const child = spawn(
  process.execPath,
  ['./node_modules/tsx/dist/cli.mjs', 'server.ts'],
  {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DB_PATH: dbPath,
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

async function request(
  route: string,
  options: { method?: string; token?: string; cookie?: string; body?: unknown; requestedWith?: boolean } = {},
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.requestedWith) headers['X-Requested-With'] = 'OpticStock';
  return fetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function run(): Promise<void> {
  await waitForServer();

  const unauthenticated = await request('/api/team');
  assert.equal(unauthenticated.status, 401, 'unauthenticated API request must be rejected');

  const setup = await request('/api/auth/setup', {
    method: 'POST',
    body: {
      directorPassword,
      memberPasswords: { 'usr-manager-1': managerPassword },
    },
  });
  assert.equal(setup.status, 200, 'first-time setup should succeed');
  const directorSession = await setup.json() as { token: string };
  assert.ok(directorSession.token, 'setup should issue an admin session token');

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

  const managerTeamRead = await request('/api/team', { token: managerSession.token });
  assert.equal(managerTeamRead.status, 200, 'authenticated manager can read account hints/team DTO');

  const managerActors = await request('/api/ledger/actors', { token: managerSession.token });
  assert.equal(managerActors.status, 403, 'manager cannot read privileged ledger actor directory');

  const managerAuditExport = await request('/api/ledger/export', { token: managerSession.token });
  assert.equal(managerAuditExport.status, 403, 'manager cannot export audit ledger');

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

  console.log('HTTP auth integration tests: 13 assertions passed.');
}

try {
  await run();
} finally {
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    if (child.exitCode !== null) return resolve(undefined);
    child.once('exit', () => resolve(undefined));
    setTimeout(resolve, 3_000);
  });
  fs.rmSync(tempDir, { recursive: true, force: true });
}
