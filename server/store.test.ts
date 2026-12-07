/**
 * Тесты критичных сценариев склада на SQLite.
 * Запуск: npm test  (tsx server/store.test.ts)
 *
 * Каждый тест работает на изолированной БД во временной директории.
 * Сид-CSV доступен из рабочей директории проекта, поэтому начальные
 * номера документов уже частично израсходованы — тесты проверяют
 * формат и инкрементность номеров, а не конкретные значения.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { inspectAndParseCatalogCsv, serializeCatalogCsv, serializeWarehousekeeperCsv, parseCsvRows, validateWarehouseStockColumns } from './csvParser.ts';
import { WarehouseStore, HttpError, runWithTenantScope } from './store.ts';
import { openDatabase } from './db.ts';
import { importLegacyJsonIfPresent } from './legacyImport.ts';

const ACTOR = { actorName: 'Тест', actorRole: 'admin' as const };

function makeStore(): { store: WarehouseStore; dbPath: string; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-test-'));
  const dbPath = path.join(dir, 'test.sqlite');
  const store = new WarehouseStore(dbPath);
  return { store, dbPath, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

function seedProduct(store: WarehouseStore, sku: string, stock: { msk: number; spb: number; rov: number }) {
  return store.createProduct({
    sku,
    name: `Позиция ${sku}`,
    category: 'Трансиверы',
    subcategory: '',
    pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
    initialStock: stock,
    ...ACTOR,
  });
}

let passed = 0;
function test(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log(`  ok — ${name}`);
  } catch (err) {
    console.error(`  FAIL — ${name}`);
    throw err;
  }
}

test('store operations fail closed when no verified tenant scope is present', () => {
  const { store, cleanup } = makeStore();
  try {
    assert.throws(() => store.getProducts(), /Verified tenant scope is required/);
  } finally {
    store.close();
    cleanup();
  }
});

runWithTenantScope('tenant-legacy-default', () => {
console.log('Тесты склада (SQLite):');

// 1. Инициализация: склады и команда засеяны
{
  const { store, cleanup } = makeStore();
  const snap = store.getSnapshot();
  test('склады засеяны из справочника (3 шт.)', () => {
    assert.equal(snap.warehouses.length, 3);
    assert.deepEqual(snap.warehouses.map((w) => w.id), ['msk', 'spb', 'rov']);
  });
  test('команда по умолчанию создана', () => {
    assert.deepEqual(snap.teamMembers.map((member) => member.login).sort(), ['director', 'manager1', 'storekeeper']);
  });
  test('первичная инициализация не импортирует сводный seed без складской разбивки', () => {
    assert.equal(snap.products.length, 0);
  });
  cleanup();
}

// 2. Создание позиции: остатки по всем складам, уникальность SKU
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'SFP-10G-LR', { msk: 10, spb: 5, rov: 0 });
  test('созданная позиция имеет остатки по всем складам', () => {
    assert.equal(p.warehouses.msk.stock, 10);
    assert.equal(p.warehouses.spb.stock, 5);
    assert.equal(p.warehouses.rov.stock, 0);
    assert.equal(p.warehouses.rov.transit, 0);
  });
  test('дубликат SKU отклоняется с 409', () => {
    assert.throws(() => seedProduct(store, 'SFP-10G-LR', { msk: 1, spb: 0, rov: 0 }), (e) => e instanceof HttpError && e.status === 409);
  });
  cleanup();
}

// 3. Резервы: нехватка, создание, отгрузка, снятие
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'QSFP-100G', { msk: 8, spb: 0, rov: 0 });

  test('резерв больше свободного остатка отклоняется', () => {
    assert.throws(
      () => store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 9, clientName: 'X', priceTier: 'wholesale', comment: '', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  const r1 = store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 5, clientName: 'Клиент А', priceTier: 'wholesale', comment: '', ...ACTOR });
  test('резерв создаётся с номером формата RES-N и статусом active', () => {
    assert.match(r1.number, /^RES-\d+$/);
    assert.equal(r1.status, 'active');
  });

  const r2 = store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 3, clientName: 'Клиент Б', priceTier: 'wholesale', comment: '', ...ACTOR });
  test('нумерация резервов строго инкрементна', () => {
    const n1 = Number(r1.number.slice(4));
    const n2 = Number(r2.number.slice(4));
    assert.equal(n2, n1 + 1);
  });

  test('двойной резерв последней единицы невозможен (имитация гонки)', () => {
    // свободно 3 (8 - 5); резерв r2 забрал 3, ещё 1 — должна упасть
    assert.throws(
      () => store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 1, clientName: 'Клиент В', priceTier: 'wholesale', comment: '', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  const fulfilled = store.fulfillReserve({ reservationId: r1.id, ...ACTOR });
  test('отгрузка резерва уменьшает и резерв, и остаток', () => {
    assert.equal(fulfilled.status, 'fulfilled');
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.equal(after.warehouses.msk.stock, 3); // 8 - 5
    assert.equal(after.warehouses.msk.reserve, 3); // 5 + 3 - 5
  });

  test('повторная отгрузка закрытого резерва отклоняется', () => {
    assert.throws(
      () => store.fulfillReserve({ reservationId: r1.id, ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  const snap = store.getSnapshot();
  const active = snap.reservations.find((r) => r.status === 'active')!;
  store.releaseReserve({ reservationId: active.id, ...ACTOR });
  test('снятие резерва возвращает свободный остаток', () => {
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.equal(after.warehouses.msk.reserve, 0);
    assert.equal(after.warehouses.msk.stock, 3);
  });
  cleanup();
}

// 4. Перемещения: транзит, приёмка, отмена, нумерация
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'DAC-1M', { msk: 10, spb: 0, rov: 0 });

  const t1 = store.createTransfer({ productId: p.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 4, comment: '', ...ACTOR });
  test('отправка в транзит: списано с исходного, транзит на целевом', () => {
    assert.match(t1.number, /^MOV-\d+$/);
    assert.equal(t1.status, 'in_transit');
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.equal(after.warehouses.msk.stock, 6);
    assert.equal(after.warehouses.spb.transit, 4);
  });

  store.receiveTransfer({ transferId: t1.id, ...ACTOR });
  test('приёмка: транзит переходит в остаток', () => {
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.equal(after.warehouses.spb.transit, 0);
    assert.equal(after.warehouses.spb.stock, 4);
  });

  const t2 = store.createTransfer({ productId: p.id, fromWarehouse: 'msk', toWarehouse: 'rov', quantity: 2, comment: '', ...ACTOR });
  store.cancelTransfer({ transferId: t2.id, ...ACTOR });
  test('отмена: товар возвращается на исходный склад', () => {
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.equal(after.warehouses.msk.stock, 6);
    assert.equal(after.warehouses.rov.transit, 0);
  });

  test('нумерация перемещений инкрементна', () => {
    assert.equal(Number(t2.number.slice(4)), Number(t1.number.slice(4)) + 1);
  });

  test('перемещение на тот же склад отклоняется', () => {
    assert.throws(
      () => store.createTransfer({ productId: p.id, fromWarehouse: 'msk', toWarehouse: 'msk', quantity: 1, comment: '', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 400,
    );
  });
  cleanup();
}

// 5. Приход/списание с учётом резерва
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'AOC-5M', { msk: 5, spb: 0, rov: 0 });
  store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 4, clientName: 'C', priceTier: 'retail', comment: '', ...ACTOR });

  test('нельзя списать зарезервированное', () => {
    assert.throws(
      () => store.adjustStock({ productId: p.id, warehouseId: 'msk', mode: 'out', quantity: 2, comment: '', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });
  store.adjustStock({ productId: p.id, warehouseId: 'msk', mode: 'out', quantity: 1, comment: 'брак', ...ACTOR });
  test('списание свободного остатка работает', () => {
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.equal(after.warehouses.msk.stock, 4);
    assert.equal(after.warehouses.msk.reserve, 4);
  });
  cleanup();
}

// 6. CSV replace_all: транзакционность и закрытие открытых документов
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'OLD-SKU', { msk: 3, spb: 0, rov: 0 });
  store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 2, clientName: 'C', priceTier: 'wholesale', comment: '', ...ACTOR });
  store.createTransfer({ productId: p.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1, comment: '', ...ACTOR });

  const csv = [
    'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв',
    'NEW-1,"Новая позиция 1",5,6,7,8,9,10,0,0',
    'NEW-2,"Новая позиция 2",1,2,3,4,5,4,0,0',
  ].join('\r\n');

  const result = store.importCsv({ csvText: csv, mode: 'replace_all', ...ACTOR });
  test('replace_all заменяет каталог целиком', () => {
    assert.equal(result.importedCount, 2);
    const products = store.getProducts();
    assert.equal(products.length, 2);
    assert.ok(products.every((x) => x.sku.startsWith('NEW-')));
  });

  test('открытые резервы и перемещения закрыты, висячих ссылок нет', () => {
    const snap = store.getSnapshot();
    assert.ok(snap.reservations.every((r) => r.status !== 'active'));
    assert.ok(snap.transfers.every((t) => t.status !== 'in_transit'));
  });
  test('replace_all сохраняет архивный продукт, нулевые buckets и ledger references', () => {
    const db = (store as unknown as { db: ReturnType<typeof openDatabase> }).db;
    const archived = db.prepare('SELECT is_archived FROM products WHERE tenant_id = ? AND id = ?')
      .get('tenant-legacy-default', p.id) as { is_archived: number } | undefined;
    assert.deepEqual(archived, { is_archived: 1 });
    assert.deepEqual(db.prepare(`
      SELECT stock, transit, reserve FROM stock_levels
      WHERE tenant_id = ? AND product_id = ? AND warehouse_id = 'msk'
    `).get('tenant-legacy-default', p.id), { stock: 0, transit: 0, reserve: 0 });
    assert.ok((db.prepare('SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = ? AND product_id = ?')
      .get('tenant-legacy-default', p.id) as { c: number }).c > 0);
  });
  cleanup();
}

// 7. Журнал: без обрезки до 500 записей
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'LEDGER-CHK', { msk: 2000, spb: 0, rov: 0 });
  for (let i = 0; i < 600; i += 1) {
    store.adjustStock({ productId: p.id, warehouseId: 'msk', mode: 'in', quantity: 1, comment: `i=${i}`, ...ACTOR });
  }
  test('snapshot хранит только количество записей, а полный журнал доступен через пагинацию', () => {
    const snap = store.getSnapshot();
    const page = store.queryLedgerPaginated({ page: 1, limit: 200 });

    assert.ok(snap.ledgerCount > 600, `ожидалось > 600, получено ${snap.ledgerCount}`);
    assert.equal('ledger' in snap, false);
    assert.equal(page.total, snap.ledgerCount);
    assert.equal(page.items.length, 200);
  });
  cleanup();
}

// 8. Последний администратор не деактивируется, пароли в хеше
{
  const { store, cleanup } = makeStore();
  test('деактивация последнего администратора запрещена', () => {
    assert.throws(
      () => store.removeTeamMember('usr-director'),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });
  const added = store.addTeamMember({
    name: 'Второй админ',
    login: 'admin2',
    role: 'admin',
    title: '',
    password: 'secret123',
  });
  store.removeTeamMember('usr-director');
  test('при наличии второго админа прежний руководитель деактивируется без потери идентичности', () => {
    const members = store.getTeamMembers();
    const formerDirector = members.find((m) => m.id === 'usr-director');
    assert.ok(formerDirector);
    assert.equal(formerDirector.isActive, false);
    assert.ok(members.some((m) => m.id === added.id && m.isActive));
  });
  test('пароль хранится только в виде хеша', () => {
    const raw = store.getTeamMembers().find((m) => m.id === added.id)!;
    assert.equal(raw.login, 'admin2');
    assert.equal(raw.hasPassword, true);
    assert.ok(!('passwordHash' in raw));
    assert.ok(!('pinHash' in raw));
  });
  cleanup();
}

// 9. Справочник складов: создание, обновление, архивация с блокерами
{
  const { store, cleanup } = makeStore();

  // Изолируемся от сид-каталога: заменяем его одной нулевой позицией,
  // чтобы остатки CSV не мешали сценариям архивации
  store.importCsv({
    csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nZERO,"Нулевая позиция",,,,,,0,0,0',
    mode: 'replace_all',
    ...ACTOR,
  });

  const p = seedProduct(store, 'WH-CHK', { msk: 10, spb: 0, rov: 0 });

  const created = store.createWarehouse({ code: 'krd', city: 'Краснодар', ...ACTOR });
  test('новый склад появляется в справочнике с нормализованным кодом', () => {
    assert.equal(created.id, 'krd');
    assert.equal(created.code, 'KRD');
    assert.equal(created.isActive, true);
    const snap = store.getSnapshot();
    assert.equal(snap.warehouses.length, 4);
  });

  test('у существующих позиций появляется нулевой остаток на новом складе', () => {
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.deepEqual(after.warehouses.krd, { stock: 0, transit: 0, reserve: 0 });
  });

  const p2 = seedProduct(store, 'WH-NEW', { msk: 1, spb: 0, rov: 0 });
  test('позиция, созданная после склада, получает бакет по нему', () => {
    assert.deepEqual(p2.warehouses.krd, { stock: 0, transit: 0, reserve: 0 });
  });

  test('дубликат кода склада отклоняется с 409', () => {
    assert.throws(
      () => store.createWarehouse({ code: 'KRD', city: 'Другой город', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  const updated = store.updateWarehouse({ warehouseId: 'krd', city: 'Краснодар-2', shortName: 'Кубань', ...ACTOR });
  test('обновление реквизитов склада работает', () => {
    assert.equal(updated.city, 'Краснодар-2');
    assert.equal(updated.shortName, 'Кубань');
  });

  test('архивация склада с остатками запрещена', () => {
    assert.throws(
      () => store.archiveWarehouse({ warehouseId: 'msk', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  // Открытое перемещение со склада блокирует архивацию даже при нулевом остатке
  const t = store.createTransfer({ productId: p.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 10, comment: '', ...ACTOR });
  test('архивация со склада с открытым перемещением запрещена', () => {
    assert.throws(
      () => store.archiveWarehouse({ warehouseId: 'msk', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  store.cancelTransfer({ transferId: t.id, ...ACTOR });
  store.adjustStock({ productId: p.id, warehouseId: 'msk', mode: 'out', quantity: 10, comment: 'вывод', ...ACTOR });
  store.adjustStock({ productId: p2.id, warehouseId: 'msk', mode: 'out', quantity: 1, comment: 'вывод', ...ACTOR });
  const archived = store.archiveWarehouse({ warehouseId: 'msk', ...ACTOR });
  test('пустой склад архивируется', () => {
    assert.equal(archived.isActive, false);
  });

  test('операции на архивированном складе отклоняются', () => {
    assert.throws(
      () => store.adjustStock({ productId: p.id, warehouseId: 'msk', mode: 'in', quantity: 1, comment: '', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
    assert.throws(
      () => store.createReserve({ productId: p.id, warehouseId: 'msk', quantity: 1, clientName: 'C', priceTier: 'wholesale', comment: '', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  store.archiveWarehouse({ warehouseId: 'spb', ...ACTOR });
  store.archiveWarehouse({ warehouseId: 'krd', ...ACTOR });
  test('последний активный склад архивировать нельзя', () => {
    assert.throws(
      () => store.archiveWarehouse({ warehouseId: 'rov', ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  const restored = store.restoreWarehouse({ warehouseId: 'msk', ...ACTOR });
  test('склад возвращается из архива с бакетами по всем позициям', () => {
    assert.equal(restored.isActive, true);
    const after = store.getProducts().find((x) => x.id === p.id)!;
    assert.deepEqual(after.warehouses.msk, { stock: 0, transit: 0, reserve: 0 });
  });

  test('журнал фиксирует операции со складами', () => {
    const ledgerPage = store.queryLedgerPaginated({ page: 1, limit: 200 });
    const whActions = ledgerPage.items.filter((e) => e.action.startsWith('warehouse_'));
    assert.ok(whActions.length >= 4, `ожидалось >= 4 записей о складах, получено ${whActions.length}`);
  });
  cleanup();
}

// 10. Сессии в SQLite: выпуск, проверка, переживание рестарта, отзыв и удаление сотрудника
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-session-test-'));
  const dbPath = path.join(dir, 'sessions.sqlite');
  const store1 = new WarehouseStore(dbPath);

  const token = store1.issueSession({
    memberId: 'usr-manager-1',
    role: 'manager',
    userName: 'Менеджер 1',
  });

  test('выпущенная сессия валидируется и отсекает поддельный токен', () => {
    const verified = store1.verifySessionToken(token);
    assert.deepEqual(verified, {
      userId: 'user:usr-manager-1',
      membershipId: 'usr-manager-1',
      tenantId: 'tenant-legacy-default',
      memberId: 'usr-manager-1',
      login: 'manager1',
      role: 'manager',
      userName: 'Менеджер 1',
      impersonatedBy: null,
    });
    assert.equal(store1.verifySessionToken(`${token}tampered`), null);
    assert.equal(store1.verifySessionToken(undefined), null);
  });

  // Имитация рестарта сервера: закрываем БД и открываем заново
  store1.close();
  const store2 = new WarehouseStore(dbPath);

  test('сессия переживает перезапуск сервера (переоткрытие БД)', () => {
    const verified = store2.verifySessionToken(token);
    assert.deepEqual(verified, {
      userId: 'user:usr-manager-1',
      membershipId: 'usr-manager-1',
      tenantId: 'tenant-legacy-default',
      memberId: 'usr-manager-1',
      login: 'manager1',
      role: 'manager',
      userName: 'Менеджер 1',
      impersonatedBy: null,
    });
  });

  test('одиночный отзыв сессии (logout) аннулирует токен', () => {
    assert.equal(store2.revokeSessionByToken(token), true);
    assert.equal(store2.verifySessionToken(token), null);
    assert.equal(store2.revokeSessionByToken(token), false);
  });

  const tempMember = store2.addTeamMember({
    name: 'Временный менеджер',
    login: 'temp_mgr',
    role: 'manager',
    title: 'Стажёр',
    password: 'temp-password',
  });
  const tokenA = store2.issueSession({
    memberId: tempMember.id,
    role: tempMember.role,
    userName: tempMember.name,
  });
  const tokenB = store2.issueSession({
    memberId: tempMember.id,
    role: tempMember.role,
    userName: tempMember.name,
  });

  test('деактивация членства автоматически отзывает все его активные сессии', () => {
    assert.ok(store2.verifySessionToken(tokenA));
    assert.ok(store2.verifySessionToken(tokenB));
    store2.removeTeamMember(tempMember.id);
    assert.equal(store2.verifySessionToken(tokenA), null);
    assert.equal(store2.verifySessionToken(tokenB), null);
  });

  const shortToken = store2.issueSession({
    memberId: 'usr-manager-1',
    role: 'manager',
    userName: 'Менеджер 1',
    ttlMs: 5,
  });
  const waitUntil = Date.now() + 20;
  while (Date.now() < waitUntil) {
    // ждём истечения 5мс TTL
  }
  test('просроченная сессия отклоняется при проверке', () => {
    assert.equal(store2.verifySessionToken(shortToken), null);
  });

  const cleanupToken = store2.issueSession({
    memberId: 'usr-manager-1',
    role: 'manager',
    userName: 'Менеджер 1',
  });
  const inspectionDb = new Database(dbPath);
  test('выдача новой сессии очищает отозванные и просроченные записи', () => {
    const staleRows = inspectionDb
      .prepare('SELECT COUNT(*) AS count FROM sessions WHERE revoked_at IS NOT NULL OR expires_at <= ?')
      .get(new Date().toISOString()) as { count: number };
    const totalRows = inspectionDb
      .prepare('SELECT COUNT(*) AS count FROM sessions')
      .get() as { count: number };
    assert.equal(staleRows.count, 0);
    assert.equal(totalRows.count, 1);
    assert.ok(store2.verifySessionToken(cleanupToken));
  });

  test('индексы очистки сессий установлены миграцией', () => {
    const indexes = inspectionDb
      .prepare('PRAGMA index_list(sessions)')
      .all() as Array<{ name: string }>;
    assert.ok(indexes.some((index) => index.name === 'idx_sessions_expires_at'));
    assert.ok(indexes.some((index) => index.name === 'idx_sessions_revoked_at'));
  });
  inspectionDb.close();

  store2.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 11. Шаг 3: Первичная настройка, пароли, impersonation, мин. остаток, массовые цены, удаление SKU, миграция 0002
{
  const { store, cleanup } = makeStore();

  test('свежая БД требует первичной настройки пароля Руководителя', () => {
    assert.equal(store.needsInitialSetup(), true);
    assert.throws(
      () => store.authenticateWithPassword({ login: 'director', password: 'any' }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  test('новые пароли требуют минимум 8 и максимум 128 символов', () => {
    assert.throws(
      () => store.completeInitialSetup({ directorPassword: '1234567' }),
      (e) => e instanceof HttpError && e.status === 400,
    );
    assert.throws(
      () => store.completeInitialSetup({ directorPassword: 'x'.repeat(129) }),
      (e) => e instanceof HttpError && e.status === 400,
    );
  });

  const setupRes = store.completeInitialSetup({
    directorPassword: 'dir-secret-2026',
    memberPasswords: {
      'usr-manager-1': 'mgr1-pass',
    },
  });

  test('completeInitialSetup задаёт пароль Руководителя и опционально команде, повторный setup заблокирован', () => {
    assert.equal(setupRes.memberId, 'usr-director');
    assert.equal(store.needsInitialSetup(), false);
    assert.throws(
      () => store.completeInitialSetup({ directorPassword: 'another-password' }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  test('пароли с пробелами и Unicode принимаются без обрезки', () => {
    const unicodePassphrase = 'пароль 🔐';
    const member = store.addTeamMember({
      name: 'Unicode пароль',
      login: 'unicode_pwd',
      role: 'manager',
      title: '',
      password: unicodePassphrase,
    });
    assert.equal(
      store.authenticateWithPassword({ memberId: member.id, password: unicodePassphrase }).login,
      'unicode_pwd',
    );
  });

  test('аутентификация по логину/memberId и паролю работает и отклоняет неверные данные', () => {
    const okDirector = store.authenticateWithPassword({
      login: 'Director',
      password: 'dir-secret-2026',
    });
    assert.equal(okDirector.role, 'admin');

    const okManager = store.authenticateWithPassword({
      memberId: 'usr-manager-1',
      password: 'mgr1-pass',
    });
    assert.equal(okManager.login, 'manager1');

    assert.throws(
      () => store.authenticateWithPassword({ login: 'director', password: 'wrong' }),
      (e) => e instanceof HttpError && e.status === 401,
    );
    // Неинициализированная учётная запись отсутствует и не может войти
    assert.throws(
      () => store.authenticateWithPassword({ login: 'manager2', password: 'any-password' }),
      (e) => e instanceof HttpError && e.status === 401,
    );
  });

  test('impersonation Руководителя работает для сотрудников, запрещён не-админам и для других админов', () => {
    const imp = store.impersonateMember({
      actorMemberId: 'usr-director',
      actorRole: 'admin',
      actorName: 'Руководитель',
      targetMemberId: 'usr-manager-1',
    });
    assert.equal(imp.memberId, 'usr-manager-1');
    assert.equal(imp.impersonatedBy, 'usr-director');

    const impToken = store.issueSession({
      memberId: imp.memberId,
      role: imp.role,
      userName: imp.userName,
      impersonatedBy: imp.impersonatedBy,
    });
    const verified = store.verifySessionToken(impToken)!;
    assert.equal(verified.impersonatedBy, 'usr-director');

    assert.throws(
      () =>
        store.impersonateMember({
          actorMemberId: 'usr-manager-1',
          actorRole: 'manager',
          actorName: 'Менеджер 1',
          targetMemberId: 'usr-director',
        }),
      (e) => e instanceof HttpError && e.status === 403,
    );

    const secondAdmin = store.addTeamMember({
      name: 'Второй руководитель',
      login: 'director2',
      role: 'admin',
      title: '',
      password: 'dir2-password',
    });
    assert.throws(
      () =>
        store.impersonateMember({
          actorMemberId: 'usr-director',
          actorRole: 'admin',
          actorName: 'Руководитель',
          targetMemberId: secondAdmin.id,
        }),
      (e) => e instanceof HttpError && e.status === 403,
    );
  });

  test('updateTeamMember отзывает сессии при смене пароля/роли/отключении и защищает последнего админа', () => {
    const activeToken = store.issueSession({
      memberId: 'usr-manager-1',
      role: 'manager',
      userName: 'Менеджер 1',
    });
    assert.ok(store.verifySessionToken(activeToken));

    store.updateTeamMember({
      memberId: 'usr-manager-1',
      actorMemberId: 'usr-director',
      newPassword: 'new-mgr1-password',
    });
    assert.equal(store.verifySessionToken(activeToken), null);

    // Проверка входа со старым и новым паролем
    assert.throws(
      () => store.authenticateWithPassword({ login: 'manager1', password: 'mgr1-pass' }),
      (e) => e instanceof HttpError && e.status === 401,
    );
    assert.equal(
      store.authenticateWithPassword({ login: 'manager1', password: 'new-mgr1-password' }).memberId,
      'usr-manager-1',
    );

    // Отключение блокирует вход
    store.updateTeamMember({
      memberId: 'usr-manager-1',
      actorMemberId: 'usr-director',
      isActive: false,
    });
    assert.throws(
      () => store.authenticateWithPassword({ login: 'manager1', password: 'new-mgr1-password' }),
      (e) => e instanceof HttpError && e.status === 401,
    );

    // Нельзя отключить себя
    assert.throws(
      () =>
        store.updateTeamMember({
          memberId: 'usr-director',
          actorMemberId: 'usr-director',
          isActive: false,
        }),
      (e) => e instanceof HttpError && e.status === 409,
    );

    // Если остаётся только один активный админ, его нельзя разжаловать
    store.removeTeamMember(
      store.getTeamMembers().find((m) => m.login === 'director2')!.id,
      { memberId: 'usr-director' },
    );
    assert.throws(
      () =>
        store.updateTeamMember({
          memberId: 'usr-director',
          actorMemberId: 'usr-director',
          role: 'manager',
        }),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });

  test('minStock, массовая переоценка в USD и безопасное удаление SKU', () => {
    const created = store.createProduct({
      sku: 'MIN-CHK-1',
      name: 'Позиция с порогом',
      category: 'ТестКатегория',
      subcategory: '',
      minStock: 12,
      pricesUsd: { stop: 100, partner: 120, wholesale: 150, retail: 200, site: 220 },
      initialStock: { msk: 5, spb: 0, rov: 0 },
      ...ACTOR,
    });
    assert.equal(created.minStock, 12);

    const edited = store.updateProduct({
      productId: created.id,
      minStock: 18,
      ...ACTOR,
    });
    assert.equal(edited.minStock, 18);

    const updatedCount = store.bulkAdjustPrices({
      category: 'ТестКатегория',
      tiers: ['wholesale', 'retail'],
      percent: 10,
      ...ACTOR,
    });
    assert.equal(updatedCount, 1);
    const afterBulk = store.getProducts().find((p) => p.id === created.id)!;
    assert.equal(afterBulk.pricesUsd.wholesale, 165);
    assert.equal(afterBulk.pricesUsd.retail, 220);
    assert.equal(afterBulk.pricesUsd.stop, 100);

    // Блокируем удаление при наличии активного резерва
    const res = store.createReserve({
      productId: created.id,
      warehouseId: 'msk',
      quantity: 2,
      clientName: 'Клиент',
      priceTier: 'wholesale',
      comment: '',
      ...ACTOR,
    });
    assert.throws(
      () => store.deleteProduct({ productId: created.id, ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
    store.releaseReserve({ reservationId: res.id, ...ACTOR });

    // Блокируем удаление при наличии перемещения в пути
    const tr = store.createTransfer({
      productId: created.id,
      fromWarehouse: 'msk',
      toWarehouse: 'spb',
      quantity: 1,
      comment: '',
      ...ACTOR,
    });
    assert.throws(
      () => store.deleteProduct({ productId: created.id, ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
    store.cancelTransfer({ transferId: tr.id, ...ACTOR });

    // Валидация некорректной массовой переоценки
    assert.throws(
      () =>
        store.bulkAdjustPrices({
          category: 'all',
          tiers: [],
          percent: 5,
          ...ACTOR,
        }),
      (e) => e instanceof HttpError && e.status === 400,
    );
    assert.throws(
      () =>
        store.bulkAdjustPrices({
          category: 'all',
          tiers: ['retail'],
          percent: -100,
          ...ACTOR,
        }),
      (e) => e instanceof HttpError && e.status === 400,
    );

    // Теперь удаление (мягкое архивирование) проходит
    store.deleteProduct({ productId: created.id, ...ACTOR });
    assert.ok(!store.getProducts().some((p) => p.id === created.id));

    // Архивированный товар не должен блокировать архивацию пустого по активным SKU склада
    const tempWh = store.createWarehouse({
      code: 'TMP',
      city: 'Тестград',
      shortName: 'Тест',
      address: 'ул. Тестовая',
      ...ACTOR,
    });
    const prodOnTempWh = store.createProduct({
      sku: 'TMP-WH-SKU',
      name: 'Позиция на временном складе',
      category: 'ТестКатегория',
      subcategory: '',
      minStock: 0,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: 0, spb: 0, rov: 0, [tempWh.id]: 7 },
      ...ACTOR,
    });
    assert.throws(
      () => store.archiveWarehouse({ warehouseId: tempWh.id, ...ACTOR }),
      (e) => e instanceof HttpError && e.status === 409,
    );
    store.deleteProduct({ productId: prodOnTempWh.id, ...ACTOR });
    const archivedWh = store.archiveWarehouse({ warehouseId: tempWh.id, ...ACTOR });
    assert.equal(archivedWh.isActive, false);
  });

  cleanup();
}

// 12. Проверка миграции существующей БД со схемы 0001 до 0002_auth_and_min_stock
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0002-'));
  const dbPath = path.join(dir, 'legacy0001.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO products VALUES ('prd-1', 'SKU-1', 'Товар 1', 'Кат', '', '', 10, 12, 15, 20, 22, 0, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO stock_levels VALUES ('prd-1', 'msk', 5, 0, 0);
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'admin', 'Директор', NULL, 0, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-extra-1', 'Иван', 'manager', 'Менеджер', NULL, 0, 1, '2026-01-02T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-extra-2', 'Иван', 'manager', 'Менеджер', NULL, 0, 1, '2026-01-03T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-disabled', 'Мария', 'storekeeper', 'Кладовщик', NULL, 0, 0, '2026-01-03T12:00:00.000Z');
    INSERT INTO sessions (token_hash, member_id, role, user_name, created_at, expires_at, revoked_at)
      VALUES ('legacy-session-hash', 'usr-extra-1', 'manager', 'Иван', '2026-01-04T00:00:00.000Z', '2099-01-01T00:00:00.000Z', NULL);
    INSERT INTO sessions (token_hash, member_id, role, user_name, created_at, expires_at, revoked_at)
      VALUES ('orphan-session-hash', 'usr-missing', 'manager', 'Unknown', '2026-01-04T00:00:00.000Z', '2099-01-01T00:00:00.000Z', NULL);
    INSERT INTO sessions (token_hash, member_id, role, user_name, created_at, expires_at, revoked_at)
      VALUES ('disabled-session-hash', 'usr-disabled', 'storekeeper', 'Мария', '2026-01-04T00:00:00.000Z', '2099-01-01T00:00:00.000Z', NULL);
  `);
  rawDb.close();

  const migrated = new WarehouseStore(dbPath);
  test('миграция 0002 добавляет уникальные логины, min_stock и impersonated_by на существующей БД 0001', () => {
    const snap = migrated.getSnapshot();
    assert.equal(snap.products[0].minStock, 0);
    const logins = snap.teamMembers.map((m) => m.login);
    assert.equal(new Set(logins).size, logins.length);
    assert.ok(logins.includes('director'));
    assert.ok(logins.includes('ivan'));
    assert.ok(logins.includes('ivan_2'));
    assert.equal(logins.length, 4, 'all active and inactive legacy employees receive a unique login');
    assert.equal(migrated.needsInitialSetup(), true);

    const preLoginDb = new Database(dbPath);
    try {
      const orphanSession = preLoginDb.prepare(
        "SELECT user_id, active_membership_id, revoked_at FROM sessions WHERE token_hash = 'orphan-session-hash'",
      ).get() as { user_id: string | null; active_membership_id: string | null; revoked_at: string | null };
      assert.equal(orphanSession.user_id, null);
      assert.equal(orphanSession.active_membership_id, null);
      assert.ok(orphanSession.revoked_at);
      const disabledSession = preLoginDb.prepare(
        "SELECT revoked_at FROM sessions WHERE token_hash = 'disabled-session-hash'",
      ).get() as { revoked_at: string | null };
      assert.ok(disabledSession.revoked_at);
      assert.throws(
        () => migrated.issueSession({ memberId: 'usr-disabled', role: 'storekeeper', userName: 'Мария' }),
        (error) => error instanceof HttpError && error.status === 401,
      );
    } finally {
      preLoginDb.close();
    }

    const token = migrated.issueSession({ memberId: 'usr-director', role: 'admin', userName: 'ignored-client-name' });
    const verified = migrated.verifySessionToken(token);
    assert.equal(verified?.userId, 'user:usr-director');
    assert.equal(verified?.membershipId, 'usr-director');
    assert.equal(verified?.tenantId, 'tenant-legacy-default');
    assert.equal(verified?.userName, 'Руководитель');

    const extraMemberToken = migrated.issueSession({ memberId: 'usr-extra-2', role: 'manager', userName: 'Иван' });
    migrated.removeTeamMember('usr-extra-2', { memberId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
    assert.equal(migrated.verifySessionToken(extraMemberToken), null);

    const verifyDb = new Database(dbPath);
    try {
      const legacySession = verifyDb.prepare(
        "SELECT user_id, active_membership_id FROM sessions WHERE token_hash = 'legacy-session-hash'",
      ).get() as { user_id: string; active_membership_id: string };
      assert.deepEqual(legacySession, { user_id: 'user:usr-extra-1', active_membership_id: 'usr-extra-1' });
      assert.equal((verifyDb.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type = 'table' AND name = 'team_members_legacy'").get() as { c: number }).c, 0);
      const membership = verifyDb.prepare(
        "SELECT status, deactivated_at FROM memberships WHERE membership_id = 'usr-extra-2'",
      ).get() as { status: string; deactivated_at: string | null };
      assert.equal(membership.status, 'disabled');
      assert.ok(membership.deactivated_at);
      assert.equal((verifyDb.prepare("SELECT COUNT(*) AS c FROM users WHERE user_id = 'user:usr-extra-2'").get() as { c: number }).c, 1);
      const disabledMembership = verifyDb.prepare(`
        SELECT m.status AS membership_status, u.status AS user_status
        FROM memberships m JOIN users u ON u.user_id = m.user_id
        WHERE m.membership_id = 'usr-disabled'
      `).get() as { membership_status: string; user_status: string };
      assert.deepEqual(disabledMembership, { membership_status: 'disabled', user_status: 'active' });
      assert.deepEqual(verifyDb.pragma('foreign_key_check'), []);
      assert.deepEqual(verifyDb.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      assert.throws(() => verifyDb.prepare(`
        INSERT INTO sessions
          (token_hash, member_id, user_id, active_membership_id, role, user_name, created_at, expires_at)
        VALUES ('cross-membership-session', 'usr-extra-1', 'user:usr-extra-2', 'usr-extra-1',
          'manager', 'spoof', '2026-01-01', '2099-01-01')
      `).run(), /FOREIGN KEY constraint failed/);
    } finally {
      verifyDb.close();
    }
  });
  migrated.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 13. Шаг 4: Экспорт и импорт CSV с колонками складов + стратегии распределения
{
  const { store, cleanup } = makeStore();
  // Очищаем сид одной позицией, чтобы точно проверить round-trip
  store.importCsv({
    csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-0,"База",1,2,3,4,5,0,0,0',
    mode: 'replace_all',
    ...ACTOR,
  });

  seedProduct(store, 'RT-1', { msk: 17, spb: 3, rov: 9 });
  seedProduct(store, 'RT-2', { msk: 0, spb: 12, rov: 1 });

  const activeWh = store.listWarehouses().filter((w) => w.isActive);
  const exportedCsv = serializeCatalogCsv(store.getProducts(), activeWh);
  const narrowWarehouseCsv = serializeCatalogCsv(store.getProducts(), [activeWh[0]]);
  const narrowRows = parseCsvRows(narrowWarehouseCsv);
  const rt1Narrow = narrowRows.find((row) => row[0] === 'RT-1')!;
  test('CSV totals include only warehouses actually present in the export', () => {
    assert.equal(rt1Narrow[10], '17');
    assert.equal(rt1Narrow[11], '0');
    assert.equal(rt1Narrow[12], '0');
  });
  const maliciousOperationalCsv = serializeWarehousekeeperCsv([{
    id: 'formula-test', sku: '=1+1', name: '@SUM(A1:A2)', category: '+cmd', subgroup: '',
    subcategory: '-formula', minStock: 0, updatedAt: new Date().toISOString(),
    warehouses: { msk: { stock: 1, transit: 0, reserve: 0 } },
  } as any], [{ id: 'msk', code: 'MSK', city: 'Москва', shortName: 'Москва', isActive: true, sortOrder: 0 }]);
  test('Warehousekeeper operational CSV neutralizes formula prefixes and omits commercial columns', () => {
    assert.ok(maliciousOperationalCsv.includes("'=1+1"));
    assert.ok(maliciousOperationalCsv.includes("'@SUM(A1:A2)"));
    assert.ok(!maliciousOperationalCsv.includes('Стоп 
  const summaryCsv = [
    'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв',
    'SUM-1,"Сводная позиция",10,12,15,20,22,10,0,0',
  ].join('\r\n');

  const preview = store.previewCsvImport({ csvText: exportedCsv });

  test('предпросмотр экспортированного CSV распознаёт колонки всех активных складов', () => {
    assert.equal(preview.hasWarehouseColumns, true);
    assert.equal(preview.detectedWarehouses.length, 3);
    assert.equal(preview.totalRows, 3);
    assert.equal(preview.matchedExisting, 3);
    assert.equal(preview.newProducts, 0);
    assert.equal(preview.totalStockUnits, 17 + 3 + 9 + 12 + 1);
  });
  test('строгая проверка принимает файл с отдельными колонками всех складов', () => {
    assert.deepEqual(validateWarehouseStockColumns(exportedCsv, activeWh), []);
    assert.doesNotThrow(() => store.previewCsvImport({ csvText: exportedCsv, requireWarehouseColumns: true }));
  });

  test('строгая проверка отклоняет сводный остаток без складской разбивки', () => {
    assert.ok(validateWarehouseStockColumns(summaryCsv, activeWh).some((message) => message.includes('отсутствует обязательная колонка')));
    assert.throws(
      () => store.previewCsvImport({ csvText: summaryCsv, requireWarehouseColumns: true }),
      (error) => error instanceof HttpError && error.status === 400,
    );
  });
  test('строгий импорт отклоняет общий остаток до изменения каталога', () => {
    const beforeSkus = store.getProducts().map((product) => product.sku);
    assert.throws(
      () => store.importCsv({
        csvText: summaryCsv,
        mode: 'replace_all',
        requireWarehouseColumns: true,
        ...ACTOR,
      }),
      (error) => error instanceof HttpError && error.status === 400,
    );
    assert.deepEqual(store.getProducts().map((product) => product.sku), beforeSkus);
  });

  test('строгая проверка допускает строки-разделы каталога без SKU', () => {
    const sectionCsv = [
      'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Москва (Склад),Санкт-Петербург (Склад),Ростов-на-Дону (Склад)',
      ',"Трансиверы",,,,,,,,',
      'SECTION-1,"Тестовая позиция",1,2,3,4,5,2,3,4',
    ].join('\r\n');
    assert.deepEqual(validateWarehouseStockColumns(sectionCsv, activeWh), []);
  });


  test('строгая проверка требует числовое значение в каждой складской ячейке', () => {
    const incompleteCsv = exportedCsv.replace('17,3,9', '17,,9');
    assert.ok(validateWarehouseStockColumns(incompleteCsv, activeWh).some((message) => message.includes('укажите целое неотрицательное количество')));
  });


  store.importCsv({
    csvText: exportedCsv,
    mode: 'replace_all',
    ...ACTOR,
  });

  test('round-trip экспорт → импорт replace_all сохраняет точные остатки по каждому складу', () => {
    const after = store.getProducts();
    const rt1 = after.find((p) => p.sku === 'RT-1')!;
    const rt2 = after.find((p) => p.sku === 'RT-2')!;
    assert.equal(rt1.warehouses.msk.stock, 17);
    assert.equal(rt1.warehouses.spb.stock, 3);
    assert.equal(rt1.warehouses.rov.stock, 9);
    assert.equal(rt2.warehouses.msk.stock, 0);
    assert.equal(rt2.warehouses.spb.stock, 12);
    assert.equal(rt2.warehouses.rov.stock, 1);
  });

  const summaryPreview = store.previewCsvImport({ csvText: summaryCsv });
  test('сводный CSV без колонок складов помечается hasWarehouseColumns = false', () => {
    assert.equal(summaryPreview.hasWarehouseColumns, false);
    assert.deepEqual(summaryPreview.detectedWarehouses, []);
    assert.equal(summaryPreview.totalStockUnits, 10);
  });

  store.importCsv({
    csvText: summaryCsv,
    mode: 'replace_all',
    distribution: 'single_warehouse',
    targetWarehouseId: 'spb',
    ...ACTOR,
  });
  test('стратегия single_warehouse зачисляет весь остаток на выбранный склад без деления', () => {
    const p = store.getProducts().find((x) => x.sku === 'SUM-1')!;
    assert.equal(p.warehouses.msk.stock, 0);
    assert.equal(p.warehouses.spb.stock, 10);
    assert.equal(p.warehouses.rov.stock, 0);
  });

  store.importCsv({
    csvText: summaryCsv,
    mode: 'replace_all',
    distribution: 'equal',
    ...ACTOR,
  });
  test('стратегия equal распределяет остатки равномерно с сохранением суммы', () => {
    const p = store.getProducts().find((x) => x.sku === 'SUM-1')!;
    assert.equal(p.warehouses.msk.stock, 4);
    assert.equal(p.warehouses.spb.stock, 3);
    assert.equal(p.warehouses.rov.stock, 3);
    assert.equal(p.warehouses.msk.stock + p.warehouses.spb.stock + p.warehouses.rov.stock, 10);
  });

  const ratioBundle = inspectAndParseCatalogCsv(summaryCsv, activeWh, {
    distribution: 'ratio_50_30_20',
  });
  test('явная стратегия ratio_50_30_20 делит 10 шт. как 5 / 3 / 2', () => {
    const w = ratioBundle.items[0].product.warehouses;
    assert.equal(w.msk.stock, 5);
    assert.equal(w.spb.stock, 3);
    assert.equal(w.rov.stock, 2);
  });

  cleanup();
}

// 14. Шаг 4: История курса USD/RUB и запись fx_update в журнал
{
  const { store, cleanup } = makeStore();
  const updated1 = store.updateFxSettings({
    manualOverride: 95.5,
    markupPercent: 2,
    ...ACTOR,
  });
  const updated2 = store.updateFxSettings({
    manualOverride: null,
    markupPercent: 5,
    ...ACTOR,
  });

  test('updateFxSettings сохраняет снимки истории в fx_rates и пишет fx_update в журнал', () => {
    assert.equal(updated1.usdToRub, 97.41);
    assert.ok(updated2.usdToRub > 0);
    const history = store.getFxHistory(10);
    assert.ok(history.length >= 2);
    assert.equal(history[0].manualOverride, null);
    assert.equal(history[0].markupPercent, 5);
    assert.equal(history[0].actorName, 'Тест');
    assert.equal(history[1].manualOverride, 95.5);
    assert.equal(history[1].markupPercent, 2);
    assert.equal(history[1].effectiveRate, 97.41);

    const ledgerFx = store.queryLedgerPaginated({ action: 'fx_update', page: 1, limit: 10 });
    assert.equal(ledgerFx.total, 2);
    assert.equal(ledgerFx.items[0].action, 'fx_update');
  });

  cleanup();
}

// 15. Шаг 4: Серверная пагинация и фильтрация каталога и журнала (SQLite LIMIT/OFFSET)
{
  const { store, cleanup } = makeStore();
  store.importCsv({
    csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-P,"База",1,2,3,4,5,0,0,0',
    mode: 'replace_all',
    ...ACTOR,
  });

  for (let i = 1; i <= 25; i += 1) {
    const p = store.createProduct({
      sku: `PAG-${String(i).padStart(2, '0')}`,
      name: i <= 5 ? `Дефицитный модуль ${i}` : `Обычный модуль ${i}`,
      category: i % 2 === 0 ? 'SFP+' : 'QSFP28 100G',
      subcategory: '',
      minStock: i <= 5 ? 10 : 0,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: i <= 5 ? 3 : 20, spb: 0, rov: 0 },
      ...ACTOR,
    });
    if (i <= 3) {
      store.adjustStock({
        productId: p.id,
        warehouseId: 'spb',
        mode: 'in',
        quantity: 2,
        comment: `пополнение-${i}`,
        ...ACTOR,
      });
    }
  }

  test('queryProductsPaginated корректно считает totalPages, поиск, категорию и дефицит', () => {
    const p1 = store.queryProductsPaginated({ page: 1, limit: 10 });
    assert.equal(p1.total, 26);
    assert.equal(p1.totalPages, 3);
    assert.equal(p1.items.length, 10);

    const p3 = store.queryProductsPaginated({ page: 3, limit: 10 });
    assert.equal(p3.page, 3);
    assert.equal(p3.items.length, 6);

    const deficit = store.queryProductsPaginated({ deficitOnly: true, limit: 20 });
    assert.equal(deficit.total, 5);
    assert.ok(deficit.items.every((x) => x.minStock > 0));

    const searchRes = store.queryProductsPaginated({ search: 'PAG-04', category: 'SFP+' });
    assert.equal(searchRes.total, 1);
    assert.equal(searchRes.items[0].sku, 'PAG-04');
  });

  test('queryLedgerPaginated фильтрует по действию, складу, поиску и режет страницы', () => {
    const allPage1 = store.queryLedgerPaginated({ page: 1, limit: 7 });
    assert.ok(allPage1.total >= 29);
    assert.equal(allPage1.items.length, 7);

    const spbIn = store.queryLedgerPaginated({
      action: 'stock_in',
      warehouseId: 'spb',
      search: 'пополнение-2',
    });
    assert.equal(spbIn.total, 1);
    assert.equal(spbIn.items[0].sku, 'PAG-02');
    assert.equal(spbIn.items[0].warehouseId, 'spb');
  });

  cleanup();
}

// 16. Шаг 4: Миграция существующей БД со схемы 0002 до 0003_fx_history_and_indexes
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0003-'));
  const dbPath = path.join(dir, 'legacy0002.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, min_stock INTEGER NOT NULL DEFAULT 0, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, password_hash TEXT, has_password INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, impersonated_by TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0002_auth_and_min_stock', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'director', 'admin', 'Директор', NULL, 0, 'hash', 1, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO fx_rates (cbr_rate, source, rate_date, fetched_at) VALUES (89.12, 'ЦБ РФ', '2026-01-01', '2026-01-01T10:00:00.000Z');
  `);
  rawDb.close();

  const migrated0003 = new WarehouseStore(dbPath);
  test('миграция 0003 добавляет поля истории курса и заполняет effective_rate для старых записей', () => {
    const history = migrated0003.getFxHistory(10);
    assert.equal(history.length, 1);
    assert.equal(history[0].cbrRate, 89.12);
    assert.equal(history[0].effectiveRate, 89.12);
    assert.equal(history[0].markupPercent, 0);
    assert.equal(history[0].manualOverride, null);
  });
  migrated0003.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 17. История изменений руководителя: детали Было -> Стало, просмотр профиля, фильтры и экспорт CSV
{
  const { store, cleanup } = makeStore();
  const prod = store.createProduct({
    sku: 'AUD-DIFF-1',
    name: 'Трансивер для аудита',
    category: 'SFP+',
    subcategory: '',
    minStock: 4,
    pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
    initialStock: { msk: 10, spb: 0, rov: 0 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  // Обновляем только minStock, Опт $ и Розница $ — остальные поля не должны попасть в diff
  store.updateProduct({
    productId: prod.id,
    minStock: 8,
    pricesUsd: { stop: 10, partner: 12, wholesale: 17.5, retail: 25, site: 22 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  test('updateProduct фиксирует структурированный diff Было -> Стало только по изменённым полям', () => {
    const res = store.queryLedgerPaginated({ action: 'price_update', search: 'AUD-DIFF-1' });
    assert.equal(res.total, 1);
    const changes = res.items[0].changes ?? [];
    assert.equal(changes.length, 3);
    assert.deepEqual(changes.map((c) => c.field), ['minStock', 'wholesale', 'retail']);
    assert.equal(changes[0].before, '4 шт.');
    assert.equal(changes[0].after, '8 шт.');
    assert.equal(changes[1].before, '$15.00');
    assert.equal(changes[1].after, '$17.50');
    assert.equal(changes[2].before, '$20.00');
    assert.equal(changes[2].after, '$25.00');
  });

  // Создаём резерв от имени Менеджера 1 в режиме просмотра профиля Руководителем
  store.createReserve({
    productId: prod.id,
    warehouseId: 'msk',
    quantity: 2,
    clientName: '=HYPERLINK("http://evil")',
    priceTier: 'wholesale',
    comment: '+тест-формула',
    actorId: 'usr-manager-1',
    actorName: 'Менеджер 1',
    actorRole: 'manager',
    impersonatedBy: 'usr-director',
  });

  test('impersonatedBy сохраняется как имя инициатора и скрывается при includeImpersonatedBy = false', () => {
    const adminView = store.queryLedgerPaginated({
      group: 'reserves',
      actor: 'usr-manager-1',
      includeImpersonatedBy: true,
    });
    assert.equal(adminView.total, 1);
    assert.equal(adminView.items[0].actorId, 'usr-manager-1');
    assert.equal(adminView.items[0].impersonatedBy, 'Руководитель');

    const managerView = store.queryLedgerPaginated({
      action: 'reserve_create',
      includeImpersonatedBy: false,
    });
    assert.equal(managerView.total, 1);
    assert.equal(managerView.items[0].impersonatedBy, undefined);
  });

  test('queryLedgerPaginated фильтрует по группам событий, сотруднику и диапазону дат', () => {
    const pricingGroup = store.queryLedgerPaginated({ group: 'pricing', search: 'AUD-DIFF-1' });
    assert.equal(pricingGroup.total, 2); // product_create + price_update

    const byName = store.queryLedgerPaginated({ actor: 'Менеджер 1' });
    assert.equal(byName.total, 1);
    assert.equal(byName.items[0].action, 'reserve_create');

    const today = new Date().toISOString().slice(0, 10);
    const inRange = store.queryLedgerPaginated({ dateFrom: today, dateTo: today });
    assert.ok(inRange.total >= 3);

    const pastRange = store.queryLedgerPaginated({ dateFrom: '2020-01-01', dateTo: '2020-01-31' });
    assert.equal(pastRange.total, 0);
  });

  test('getLedgerActors объединяет активных сотрудников и исторических акторов без дублей', () => {
    // Создаём историческую системную запись явно: импорт выше выполнялся от имени тестового пользователя.
    store.importCsv({
      csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-P,"База",1,2,3,4,5,0,0,0',
      mode: 'update_prices',
      actorName: 'Система',
      actorRole: 'admin',
    });
    const actors = store.getLedgerActors();
    assert.ok(actors.some((a) => a.id === 'usr-director' && a.isActive));
    assert.ok(actors.some((a) => a.id === 'usr-manager-1' && a.isActive));
    assert.ok(actors.some((a) => a.name === 'Система'));
    const directorMatches = actors.filter((a) => a.id === 'usr-director');
    assert.equal(directorMatches.length, 1);
  });

  test('exportLedgerCsv формирует отфильтрованный CSV с UTF-8 BOM, diff и защитой от формул', () => {
    const csvPrices = store.exportLedgerCsv({ group: 'pricing', search: 'AUD-DIFF-1' });
    assert.ok(csvPrices.startsWith('\uFEFF'));
    assert.ok(csvPrices.includes('Изменения (Было -> Стало)'));
    assert.ok(csvPrices.includes('Опт $: $15.00 -> $17.50'));
    assert.ok(!csvPrices.includes('reserve_create'));

    // Проверка нейтрализации формулы, начинающейся с '='
    store.adjustStock({
      productId: prod.id,
      warehouseId: 'msk',
      mode: 'in',
      quantity: 1,
      comment: '=cmd|calc',
      actorId: 'usr-storekeeper',
      actorName: '=AdminName',
      actorRole: 'storekeeper',
    });
    const csvStock = store.exportLedgerCsv({ group: 'stock', actor: '=AdminName' });
    assert.ok(csvStock.includes("'=AdminName"));
  });

  cleanup();
}

// 18. Миграция существующей БД со схемы 0003 до 0004_audit_enhancements
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0004-'));
  const dbPath = path.join(dir, 'legacy0003.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, min_stock INTEGER NOT NULL DEFAULT 0, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, password_hash TEXT, has_password INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, impersonated_by TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, effective_rate REAL, manual_override REAL, markup_percent REAL NOT NULL DEFAULT 0, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL, actor_name TEXT);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0002_auth_and_min_stock', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0003_fx_history_and_indexes', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'director', 'admin', 'Директор', NULL, 0, 'hash', 1, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role, warehouse_id, sku, quantity_delta, details)
      VALUES ('ldg-legacy-1', '2026-01-10T10:00:00.000Z', 'stock_in', 'Архивный Кладовщик', 'storekeeper', 'msk', 'OLD-SKU', 5, 'Старая запись');
    INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role, warehouse_id, sku, quantity_delta, details)
      VALUES ('ldg-legacy-dir', '2026-01-11T10:00:00.000Z', 'price_update', 'Руководитель', 'admin', NULL, 'OLD-SKU', NULL, 'Старая правка цены');
  `);
  rawDb.close();

  const migrated0004 = new WarehouseStore(dbPath);
  test('миграция 0004 добавляет колонки аудита и сохраняет совместимость со старыми записями ledger', () => {
    const page = migrated0004.queryLedgerPaginated({ page: 1, limit: 10 });
    const legacy = page.items.find((e) => e.id === 'ldg-legacy-1');
    assert.ok(legacy);
    assert.equal(legacy.actorName, 'Архивный Кладовщик');
    assert.equal(legacy.actorId, null);
    assert.equal(legacy.impersonatedBy, null);
    assert.equal(legacy.changes, undefined);

    const byMemberId = migrated0004.queryLedgerPaginated({ actor: 'usr-director' });
    assert.equal(byMemberId.total, 1);
    assert.equal(byMemberId.items[0].id, 'ldg-legacy-dir');

    const actors = migrated0004.getLedgerActors();
    assert.ok(actors.some((a) => a.name === 'Архивный Кладовщик' && !a.isActive));
  });
  migrated0004.close();
  fs.rmSync(dir, { recursive: true, force: true });
}


// 12. Атомарное резервирование попыток входа между экземплярами SQLite
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-login-rate-limit-'));
  const dbPath = path.join(dir, 'login-rate-limit.sqlite');
  const store1 = new WarehouseStore(dbPath);
  const store2 = new WarehouseStore(dbPath);
  const ipKey = 'ip:192.0.2.10';
  const accountKeys = ['account:192.0.2.10:director', 'member:usr-director'];
  const reservations: string[] = [];

  test('резервирования двух экземпляров совместно ограничивают параллельные попытки', () => {
    for (let i = 0; i < 5; i += 1) {
      reservations.push(store1.reserveLoginRateLimit(ipKey, accountKeys));
    }
    for (let i = 0; i < 5; i += 1) {
      reservations.push(store2.reserveLoginRateLimit(ipKey, accountKeys));
    }
    assert.throws(
      () => store1.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  test('неудачные результаты превращают резервирования в постоянные счётчики', () => {
    for (const reservationId of reservations) {
      store2.completeLoginRateLimit(
        reservationId, ipKey, accountKeys, 'failure',
      );
    }
    assert.throws(
      () => store1.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  store1.close();
  store2.close();

  const store3 = new WarehouseStore(dbPath);
  test('счётчики сохраняются после повторного открытия SQLite', () => {
    assert.throws(
      () => store3.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  test('повторное завершение одного резервирования не увеличивает счётчик повторно', () => {
    const duplicateIpKey = 'ip:192.0.2.12';
    const duplicateAccountKeys = ['account:192.0.2.12:director'];

    const reservation = store3.reserveLoginRateLimit(
      duplicateIpKey,
      duplicateAccountKeys,
    );
    store3.completeLoginRateLimit(
      reservation, duplicateIpKey, duplicateAccountKeys, 'failure',
    );
    store3.completeLoginRateLimit(
      reservation, duplicateIpKey, duplicateAccountKeys, 'failure',
    );

    const activeReservations: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      activeReservations.push(
        store3.reserveLoginRateLimit(duplicateIpKey, duplicateAccountKeys),
      );
    }

    assert.throws(
      () => store3.reserveLoginRateLimit(duplicateIpKey, duplicateAccountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );

    for (const activeReservation of activeReservations) {
      store3.completeLoginRateLimit(
        activeReservation, duplicateIpKey, duplicateAccountKeys, 'release',
      );
    }
  });

  test('успешный вход сбрасывает аккаунт, но сохраняет общий счётчик IP', () => {
    const freshIpKey = 'ip:192.0.2.11';
    const freshAccount = ['account:192.0.2.11:director', 'member:usr-rate-limit-test'];

    for (let i = 0; i < 9; i += 1) {
      const reservation = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
      store3.completeLoginRateLimit(reservation, freshIpKey, freshAccount, 'failure');
    }

    const successfulReservation = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
    store3.completeLoginRateLimit(
      successfulReservation, freshIpKey, freshAccount, 'success',
    );

    const afterSuccess = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
    store3.completeLoginRateLimit(afterSuccess, freshIpKey, freshAccount, 'release');

    for (let i = 0; i < 41; i += 1) {
      const keys = [`account:192.0.2.11:other-${i}`];
      const reservation = store3.reserveLoginRateLimit(freshIpKey, keys);
      store3.completeLoginRateLimit(reservation, freshIpKey, keys, 'failure');
    }

    assert.throws(
      () => store3.reserveLoginRateLimit(
        freshIpKey, ['account:192.0.2.11:final'],
      ),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  store3.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 13. Первичная настройка: rollback при ошибке и сохранение после повторного открытия SQLite
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-initial-setup-'));
  const dbPath = path.join(dir, 'initial-setup.sqlite');
  let store = new WarehouseStore(dbPath);

  test('ошибка при установке пароля сотрудника откатывает всю первичную настройку', () => {
    assert.throws(
      () => store.completeInitialSetup({
        directorPassword: 'Director-Password-2026',
        memberPasswords: {
          'usr-manager-1': 'Manager-Password-2026',
          'usr-storekeeper': 'short',
        },
      }),
      (err) => err instanceof HttpError && err.status === 400,
    );
    assert.equal(store.needsInitialSetup(), true,
      'failed setup must leave initial setup enabled');
    const members = store.getTeamMembers();
    assert.equal(members.find((member) => member.id === 'usr-director')?.hasPassword, false,
      'director password must be rolled back');
    assert.equal(members.find((member) => member.id === 'usr-manager-1')?.hasPassword, false,
      'first employee password must be rolled back');
    assert.equal(members.find((member) => member.id === 'usr-storekeeper')?.hasPassword, false,
      'invalid storekeeper password must not be stored');
  });

  test('после отката первичную настройку можно повторить успешно', () => {
    store.completeInitialSetup({
      directorPassword: 'Director-Password-2026',
      memberPasswords: {
        'usr-manager-1': 'Manager-Password-2026',
      },
    });
    assert.equal(store.needsInitialSetup(), false);
    assert.equal(
      store.authenticateWithPassword({ login: 'director', password: 'Director-Password-2026' }).role,
      'admin',
    );
  });

  store.close();
  store = new WarehouseStore(dbPath);
  test('завершённая первичная настройка сохраняется после повторного открытия SQLite', () => {
    assert.equal(store.needsInitialSetup(), false);
    assert.equal(
      store.authenticateWithPassword({ login: 'director', password: 'Director-Password-2026' }).role,
      'admin',
    );
    assert.equal(
      store.authenticateWithPassword({ login: 'manager1', password: 'Manager-Password-2026' }).login,
      'manager1',
    );
  });

  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}


 // Company profile: validation and durable SQLite persistence.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-company-profile-'));
  const dbPath = path.join(dir, 'company.sqlite');
  let store = new WarehouseStore(dbPath);
  test('профиль компании изначально пустой и не подменяется демоданными', () => {
    assert.deepEqual(store.getCompanyProfile(), { name: '', inn: '', updatedAt: null });
  });
  test('профиль компании сохраняет наименование и ИНН', () => {
    const saved = store.updateCompanyProfile({ name: 'ООО «НСКом»', inn: '1234567890' });
    assert.equal(saved.name, 'ООО «НСКом»');
    assert.equal(saved.inn, '1234567890');
    assert.ok(saved.updatedAt);
  });
  test('ИНН проверяется при сохранении профиля компании', () => {
    assert.throws(
      () => store.updateCompanyProfile({ name: 'ООО «НСКом»', inn: '12345' }),
      (err) => err instanceof HttpError && err.status === 400,
    );
  });
  store.close();
  store = new WarehouseStore(dbPath);
  test('профиль компании сохраняется после повторного открытия SQLite', () => {
    assert.deepEqual(
      { name: store.getCompanyProfile().name, inn: store.getCompanyProfile().inn },
      { name: 'ООО «НСКом»', inn: '1234567890' },
    );
  });
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// Persistent inbound supplier transit registry: idempotent source import, separate from stock.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-inbound-transit-review-'));
  const dbPath = path.join(dir, 'inbound-transit.sqlite');
  let store = new WarehouseStore(dbPath);
  const sourceCsv = [
    'Артикул,Номенклатура,Стоп $,Склад,Транзит,Резерв',
    'SKU-TRANSIT-1,"Оптический модуль",10,Текстовое значение,7,2',
    'SKU-TRANSIT-2,"Кабель оптический",20,,3,0',
    'SKU-NO-TRANSIT,"Патч-корд",5,,0,0',
  ].join('\r\n');

  const preview = store.previewInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'nscom-source.csv',
  });
  test('предпросмотр входящего транзита выделяет только ненулевые строки без изменения склада', () => {
    assert.equal(preview.totalTransitItems, 2);
    assert.equal(preview.totalTransitUnits, 10);
    assert.deepEqual(preview.items.map((item) => item.quantity), [7, 3]);
    assert.equal(preview.items[0].sku, 'SKU-TRANSIT-1');
    assert.equal(preview.items[0].sourceRow, 2);
    assert.equal(preview.newItems, 2);
    assert.equal(store.getProducts().length, 0);
  });

  const firstImport = store.importInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'nscom-source.csv',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  test('сохранение создаёт постоянные записи и не создаёт товары или складские остатки', () => {
    assert.equal(firstImport.createdCount, 2);
    assert.equal(firstImport.existingCount, 0);
    assert.equal(store.listInboundTransitReviewItems().length, 2);
    assert.equal(store.getProducts().length, 0);
  });

  const secondImport = store.importInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'renamed-copy.csv',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  test('повторная загрузка того же содержимого не создаёт дубликаты', () => {
    assert.equal(secondImport.createdCount, 0);
    assert.equal(secondImport.existingCount, 2);
    assert.equal(store.listInboundTransitReviewItems().length, 2);
  });

  assert.throws(
    () => store.previewInboundTransitSource({
      csvText: 'Артикул,Номенклатура,Транзит\nSKU-BAD,"Ошибка",1.5',
      sourceFileName: 'invalid.csv',
    }),
    (err) => err instanceof HttpError && err.status === 400,
  );
  test('дробное количество входящего транзита отклоняется без округления', () => {
    assert.equal(store.listInboundTransitReviewItems().length, 2);
  });

  store.close();
  store = new WarehouseStore(dbPath);
  test('реестр входящего транзита сохраняется после повторного открытия SQLite', () => {
    const items = store.listInboundTransitReviewItems();
    assert.equal(items.length, 2);
    assert.ok(items.every((item) => item.status === 'requires_details'));
    assert.ok(items.every((item) => item.sender === null && item.destinationWarehouseId === null));
  });
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 14. Migration 0009 legacy JSON import writes canonical User/Membership records idempotently.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-identity-legacy-import-'));
  const db = openDatabase(path.join(dir, 'identity-import.sqlite'));
  const jsonPath = path.join(dir, 'warehouse-db.json');
  try {
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('msk', 'tenant-legacy-default', 'MSK', 'Москва', 'Москва', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    const legacy = {
      products: [{
        id: 'legacy-product-1',
        sku: 'LEGACY-1',
        name: 'Legacy product',
        category: 'Legacy',
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        warehouses: { msk: { stock: 7, transit: 1, reserve: 2 } },
        updatedAt: '2026-01-02T00:00:00.000Z',
      }],
      teamMembers: [
        {
          id: 'legacy-manager',
          name: 'Legacy Manager',
          login: 'legacy_manager',
          role: 'manager' as const,
          title: 'Manager',
          hasPassword: true,
          passwordHash: 'preserved-password-hash',
          isActive: true,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 'legacy-disabled',
          name: 'Legacy Disabled',
          login: 'legacy_disabled',
          role: 'storekeeper' as const,
          title: 'Storekeeper',
          isActive: false,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    };
    fs.writeFileSync(jsonPath, JSON.stringify(legacy), 'utf8');
    assert.throws(
      () => importLegacyJsonIfPresent(db, jsonPath, undefined as unknown as string),
      /Verified tenant scope is required for legacy import/,
    );
    assert.equal(importLegacyJsonIfPresent(db, jsonPath, 'tenant-legacy-default'), true);
    const activeIdentity = db.prepare(`
      SELECT u.user_id, u.login, u.password_hash, m.membership_id, m.tenant_id, m.status
      FROM users u JOIN memberships m ON m.user_id = u.user_id
      WHERE m.membership_id = 'legacy-manager'
    `).get() as {
      user_id: string; login: string; password_hash: string; membership_id: string; tenant_id: string; status: string;
    };
    assert.deepEqual(activeIdentity, {
      user_id: 'user:legacy-manager',
      login: 'legacy_manager',
      password_hash: 'preserved-password-hash',
      membership_id: 'legacy-manager',
      tenant_id: 'tenant-legacy-default',
      status: 'active',
    });
    const disabledIdentity = db.prepare(`
      SELECT m.status AS membership_status, u.status AS user_status
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.membership_id = 'legacy-disabled'
    `).get() as { membership_status: string; user_status: string };
    assert.deepEqual(disabledIdentity, { membership_status: 'disabled', user_status: 'active' });
    assert.deepEqual(db.prepare(
      "SELECT stock, transit, reserve FROM stock_levels WHERE product_id = 'legacy-product-1' AND warehouse_id = 'msk'",
    ).get(), { stock: 7, transit: 1, reserve: 2 });
    const before = {
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      memberships: (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    };
    assert.equal(importLegacyJsonIfPresent(db, jsonPath, 'tenant-legacy-default'), true);
    assert.deepEqual({
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      memberships: (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    }, before);
    db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES ('tenant-b', 'Tenant B', 'active', '2026-01-01T00:00:00.000Z')").run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('tenant-b-warehouse', 'tenant-b', 'TEN-B', 'Tenant B City', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    const tenantBLegacyPath = path.join(dir, 'warehouse-db-tenant-b.json');
    const tenantBLegacy = {
      products: [{
        id: 'tenant-b-legacy-product', sku: 'TENANT-B-LEGACY', name: 'Tenant B legacy product',
        category: 'Legacy', subgroup: '', subcategory: '',
        pricesUsd: { stop: 11, partner: 12, wholesale: 13, retail: 14, site: 15 },
        warehouses: { 'tenant-b-warehouse': { stock: 3, transit: 1, reserve: 0 } },
        updatedAt: '2026-01-03T00:00:00.000Z',
      }],
      nextTransferSeq: 42,
      nextReserveSeq: 24,
    };
    fs.writeFileSync(tenantBLegacyPath, JSON.stringify(tenantBLegacy), 'utf8');
    test('legacy JSON import scopes business rows and sequences to the requested tenant and rejects foreign identity reuse', () => {
      assert.equal(importLegacyJsonIfPresent(db, tenantBLegacyPath, 'tenant-b'), true);
      assert.equal(importLegacyJsonIfPresent(db, tenantBLegacyPath, 'tenant-b'), true);
      assert.deepEqual(db.prepare(
        "SELECT tenant_id, sku FROM products WHERE id = 'tenant-b-legacy-product'",
      ).get(), { tenant_id: 'tenant-b', sku: 'TENANT-B-LEGACY' });
      assert.deepEqual(db.prepare(
        "SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'tenant-b-legacy-product' AND warehouse_id = 'tenant-b-warehouse'",
      ).get(), { stock: 3, transit: 1, reserve: 0 });
      assert.equal((db.prepare("SELECT value FROM sequences WHERE tenant_id = 'tenant-b' AND name = 'transfer'").get() as { value: number }).value, 41);
      assert.equal((db.prepare("SELECT value FROM sequences WHERE tenant_id = 'tenant-b' AND name = 'reserve'").get() as { value: number }).value, 23);

      const conflictPath = path.join(dir, 'warehouse-db-tenant-conflict.json');
      fs.writeFileSync(conflictPath, JSON.stringify({
        products: [{ ...tenantBLegacy.products[0], sku: 'MUST-NOT-OVERWRITE' }],
      }), 'utf8');
      assert.throws(
        () => importLegacyJsonIfPresent(db, conflictPath, 'tenant-legacy-default'),
        /Legacy import product ID belongs to another tenant/,
      );
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM products WHERE id = 'tenant-b-legacy-product'").get() as { c: number }).c, 1);
      assert.equal((db.prepare("SELECT sku FROM products WHERE id = 'tenant-b-legacy-product'").get() as { sku: string }).sku, 'TENANT-B-LEGACY');
    });

    db.prepare(`
      INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
      VALUES ('user:shared-legacy-id', 'shared_legacy', 'original-hash', 1, NULL, 0, 'active', '2026-01-04T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
      VALUES ('membership-tenant-b-shared', 'tenant-b', 'user:shared-legacy-id',
        'Shared legacy user', 'manager', 'Manager', 'active', '2026-01-04T00:00:00.000Z')
    `).run();
    const sharedIdentityPath = path.join(dir, 'warehouse-db-shared-identity.json');
    fs.writeFileSync(sharedIdentityPath, JSON.stringify({
      products: [{
        id: 'must-not-import-product', sku: 'MUST-NOT-IMPORT', name: 'Must not import',
        category: 'Legacy', pricesUsd: { stop: 1, partner: 1, wholesale: 1, retail: 1, site: 1 },
        warehouses: { msk: { stock: 1, transit: 0, reserve: 0 } },
      }],
      teamMembers: [{
        id: 'shared-legacy-id', name: 'Conflicting legacy identity', login: 'shared_legacy_replaced',
        role: 'manager', title: 'Manager', hasPassword: true, passwordHash: 'replacement-hash',
        isActive: true, createdAt: '2026-01-05T00:00:00.000Z',
      }],
    }), 'utf8');
    test('legacy import rejects a user ID already linked to another tenant without changing credentials or business rows', () => {
      assert.throws(
        () => importLegacyJsonIfPresent(db, sharedIdentityPath, 'tenant-legacy-default'),
        /Legacy import user identity belongs to another tenant or membership: user:shared-legacy-id/,
      );
      assert.deepEqual(db.prepare(
        'SELECT login, password_hash FROM users WHERE user_id = ?',
      ).get('user:shared-legacy-id'), { login: 'shared_legacy', password_hash: 'original-hash' });
      assert.equal((db.prepare(
        "SELECT COUNT(*) AS c FROM memberships WHERE membership_id = 'shared-legacy-id'",
      ).get() as { c: number }).c, 0);
      assert.equal((db.prepare(
        "SELECT COUNT(*) AS c FROM products WHERE id = 'must-not-import-product'",
      ).get() as { c: number }).c, 0);
    });

    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// 18b. W1-TENANT-DATA-01: populated pre-0010 database migration rehearsal
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-data-legacy-rehearsal-'));
  const dbPath = path.join(dir, 'legacy-populated.sqlite');
  const orphanDbPath = path.join(dir, 'legacy-orphan.sqlite');
  const orphanActorDbPath = path.join(dir, 'legacy-orphan-actor.sqlite');
  const backupPath = path.join(dir, 'legacy-pre-0010-backup.sqlite');
  const restoredPath = path.join(dir, 'legacy-restored-from-backup.sqlite');
  const legacy = new Database(dbPath);
  legacy.pragma('journal_mode = WAL');
  legacy.pragma('foreign_keys = ON');
  const tables = [
    'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
    'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
  ] as const;

  try {
    legacy.exec(`
      CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE tenants (
        tenant_id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE users (
        user_id TEXT PRIMARY KEY, login TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT,
        has_password INTEGER NOT NULL DEFAULT 0, pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL
      );
      CREATE TABLE memberships (
        membership_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL,
        display_name TEXT NOT NULL, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL, created_at TEXT NOT NULL, deactivated_at TEXT,
        UNIQUE (tenant_id, user_id), UNIQUE (membership_id, user_id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
        FOREIGN KEY (user_id) REFERENCES users(user_id)
      );
      CREATE TABLE warehouses (
        id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );
      CREATE TABLE products (
        id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '',
        subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '',
        price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL,
        price_retail_usd REAL, price_site_usd REAL, is_archived INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL, min_stock INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE stock_levels (
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
        stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0,
        reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id)
      );
      CREATE TABLE transfers (
        id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
        sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL,
        to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL,
        created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT
      );
      CREATE TABLE reservations (
        id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
        sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL,
        quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL,
        created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL,
        action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL,
        warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT,
        quantity_delta REAL, details TEXT NOT NULL DEFAULT '', actor_id TEXT,
        impersonated_by TEXT, details_json TEXT
      );
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE fx_rates (
        id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL,
        rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL, effective_rate REAL,
        manual_override REAL, markup_percent REAL NOT NULL DEFAULT 0, actor_name TEXT
      );
      CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
      CREATE TABLE inbound_transit_review_items (
        id TEXT PRIMARY KEY, source_hash TEXT NOT NULL, source_file_name TEXT NOT NULL,
        source_row INTEGER NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        status TEXT NOT NULL DEFAULT 'requires_details'
          CHECK (status IN ('requires_details', 'converted_to_inbound_shipment', 'closed_without_shipment')),
        sender TEXT, destination_warehouse_id TEXT REFERENCES warehouses(id),
        shipment_date TEXT, expected_arrival_date TEXT, converted_shipment_id TEXT,
        closure_reason TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE(source_hash, source_row)
      );
      INSERT INTO tenants VALUES ('tenant-legacy-default', 'Legacy tenant', 'active', '2026-01-01T00:00:00.000Z');
      INSERT INTO users VALUES ('user:legacy-member-1', 'legacy_member_1', NULL, 0, NULL, 0, 'active', '2026-01-01T00:00:00.000Z');
      INSERT INTO memberships VALUES ('legacy-member-1', 'tenant-legacy-default', 'user:legacy-member-1',
        'Legacy member', 'manager', 'Manager', 'active', '2026-01-01T00:00:00.000Z', NULL);
      INSERT INTO warehouses VALUES
        ('legacy-wh-a', 'LEG-A', 'Legacy City A', 'A', 'Address A', 1, 1, '2026-01-01T00:00:00.000Z'),
        ('legacy-wh-b', 'LEG-B', 'Legacy City B', 'B', 'Address B', 1, 2, '2026-01-01T00:00:00.000Z');
      INSERT INTO products VALUES
        ('legacy-product-1', 'LEGACY-SKU-1', 'Legacy product (archived)', 'Optics', 'SFP', '10G',
          10.25, 11.5, 12.75, 14.0, 15.25, 1, 7, '2026-01-02T03:04:05.000Z', 3),
        ('legacy-product-2', 'LEGACY-SKU-1', 'Legacy active duplicate SKU', 'Optics', 'SFP', '10G',
          20.25, 21.5, 22.75, 24.0, 25.25, 0, 2, '2026-01-02T04:04:05.000Z', 1);
      INSERT INTO stock_levels VALUES ('legacy-product-1', 'legacy-wh-a', 17, 4, 2);
      INSERT INTO transfers VALUES
        ('legacy-transfer-1', 'MOV-0007', 'legacy-product-1', 'LEGACY-SKU-1', 'Legacy product',
          'legacy-wh-a', 'legacy-wh-b', 4, 'in_transit', 'Preserve transfer comment',
          'Legacy transfer actor snapshot', 'manager', '2026-01-03T00:00:00.000Z', NULL, NULL);
      INSERT INTO reservations VALUES
        ('legacy-reservation-1', 'RES-0009', 'legacy-product-1', 'LEGACY-SKU-1', 'Legacy product',
          'legacy-wh-a', 2, 'Synthetic client', 'wholesale', 'Preserve reservation comment',
          'active', 'Legacy reservation actor snapshot', 'manager', '2026-01-04T00:00:00.000Z',
          '2026-01-04T01:00:00.000Z');
      INSERT INTO ledger
        (id, entry_uid, ts, action, actor_name, actor_role, warehouse_id, target_warehouse_id,
         product_id, sku, quantity_delta, details, actor_id, impersonated_by, details_json)
      VALUES
        (71, 'legacy-ledger-71', '2026-01-05T00:00:00.000Z', 'stock_in', 'Legacy actor snapshot',
         'manager', 'legacy-wh-a', 'legacy-wh-b', 'legacy-product-1', 'LEGACY-SKU-1',
         17, 'Preserve ledger snapshot', 'legacy-member-1', 'Legacy director snapshot',
         '{"source":"migration-fixture","immutable":true}');
      INSERT INTO settings VALUES ('fx', '{"usdToRub":91.25,"source":"legacy-fixture"}');
      INSERT INTO fx_rates
        (id, cbr_rate, source, rate_date, fetched_at, effective_rate, manual_override, markup_percent, actor_name)
      VALUES
        (81, 91.25, 'legacy-fixture', '2026-01-05', '2026-01-05T00:00:00.000Z',
         92.5, 90.0, 1.5, 'Legacy FX actor');
      INSERT INTO sequences VALUES ('transfer', 107), ('reserve', 209);
      INSERT INTO inbound_transit_review_items
        (id, source_hash, source_file_name, source_row, sku, product_name, quantity, status,
         sender, destination_warehouse_id, shipment_date, expected_arrival_date,
         converted_shipment_id, closure_reason, created_at, updated_at)
      VALUES
        ('legacy-inbound-1', 'sha256-legacy-1', 'legacy.csv', 12, 'LEGACY-SKU-1',
         'Legacy product', 6, 'requires_details', 'Synthetic supplier', 'legacy-wh-b',
         '2026-01-06', '2026-01-10', NULL, NULL,
         '2026-01-06T00:00:00.000Z', '2026-01-06T01:00:00.000Z');
      -- Simulate previously deleted rows: migration must not lower these AUTOINCREMENT counters.
      UPDATE sqlite_sequence SET seq = 171 WHERE name = 'ledger';
      UPDATE sqlite_sequence SET seq = 181 WHERE name = 'fx_rates';
    `);
    legacy.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(
      '0001_init', '2026-01-01T00:00:00.000Z',
    );
    for (const id of [
      '0002_auth_and_min_stock', '0003_fx_history_and_indexes', '0004_audit_enhancements',
      '0005_persistent_login_rate_limits', '0006_login_rate_limit_reservations',
      '0007_session_cleanup_indexes', '0008_inbound_transit_review_registry',
      '0009_tenant_identity_foundation',
    ]) {
      legacy.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(id, '2026-01-01T00:00:00.000Z');
    }

    const beforeColumns = Object.fromEntries(tables.map((table) => [
      table,
      (legacy.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name),
    ])) as Record<(typeof tables)[number], string[]>;
    const readRows = (db: ReturnType<typeof openDatabase>, table: (typeof tables)[number], columns: string[]) =>
      db.prepare(`SELECT ${columns.map((column) => `"${column}"`).join(', ')} FROM "${table}" ORDER BY rowid`).all();
    const beforeRows = Object.fromEntries(tables.map((table) => [table, readRows(legacy, table, beforeColumns[table])]));
    // Rehearse the §5.21 recovery point: checkpoint WAL, close the disposable DB, and capture a byte-verified backup.
    const checkpointResult = legacy.pragma('wal_checkpoint(TRUNCATE)') as Array<{ busy: number; log: number; checkpointed: number }>;
    assert.equal(checkpointResult[0]?.busy ?? 0, 0, 'WAL checkpoint completes before backup');
    legacy.close();
    fs.copyFileSync(dbPath, backupPath);
    const backupSha256 = createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex');

    // Clone the populated pre-0010 fixture and introduce one orphan with FK enforcement disabled.
    fs.copyFileSync(dbPath, orphanDbPath);
    const orphanDb = new Database(orphanDbPath);
    orphanDb.pragma('foreign_keys = OFF');
    orphanDb.prepare(
      'INSERT INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?)',
    ).run('missing-product', 'legacy-wh-a', 1, 0, 0);
    const orphanRowsBefore = orphanDb.prepare(
      'SELECT product_id, warehouse_id, stock, transit, reserve FROM stock_levels ORDER BY product_id',
    ).all();
    orphanDb.close();

    fs.copyFileSync(dbPath, orphanActorDbPath);
    const orphanActorDb = new Database(orphanActorDbPath);
    orphanActorDb.prepare("UPDATE ledger SET actor_id = 'missing-membership' WHERE id = 71").run();
    const actorRowsBefore = orphanActorDb.prepare(
      'SELECT id, actor_id, actor_name, impersonated_by FROM ledger ORDER BY id',
    ).all();
    orphanActorDb.close();

    test('migration 0010 fails closed and preserves the populated legacy database on orphan references', () => {
      assert.throws(
        () => openDatabase(orphanDbPath),
        /0010 preflight failed: orphan stock_levels product\/warehouse reference/,
      );
      const afterFailure = new Database(orphanDbPath);
      try {
        const productColumns = afterFailure.pragma('table_info(products)') as Array<{ name: string }>;
        assert.ok(!productColumns.some((column) => column.name === 'tenant_id'),
          'legacy schema remains unchanged after preflight rejection');
        assert.deepEqual(afterFailure.prepare(
          'SELECT product_id, warehouse_id, stock, transit, reserve FROM stock_levels ORDER BY product_id',
        ).all(), orphanRowsBefore, 'valid and orphan rows remain untouched');
        assert.equal((afterFailure.prepare(
          "SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'",
        ).get() as { c: number }).c, 0, 'failed migration marker is not committed');
      } finally {
        afterFailure.close();
      }
    });

    test('migration 0010 rejects unclassified canonical actor IDs without rewriting snapshots', () => {
      assert.throws(
        () => openDatabase(orphanActorDbPath),
        /0010 preflight failed: unclassified ledger actor_id membership reference/,
      );
      const afterFailure = new Database(orphanActorDbPath);
      try {
        assert.deepEqual(afterFailure.prepare(
          'SELECT id, actor_id, actor_name, impersonated_by FROM ledger ORDER BY id',
        ).all(), actorRowsBefore);
        assert.ok(!(afterFailure.pragma('table_info(products)') as Array<{ name: string }>).some((column) => column.name === 'tenant_id'));
        assert.equal((afterFailure.prepare(
          "SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'",
        ).get() as { c: number }).c, 0);
      } finally {
        afterFailure.close();
      }
    });

    const skuWarnings: string[] = [];
    const originalWarn = console.warn;
    let migrated: ReturnType<typeof openDatabase>;
    console.warn = (...args: unknown[]) => { skuWarnings.push(args.map(String).join(' ')); };
    try {
      migrated = openDatabase(dbPath);
    } finally {
      console.warn = originalWarn;
    }
    try {
      test('migration 0010 rehearses a populated legacy schema and preserves every business column', () => {
        for (const table of tables) {
          const columns = beforeColumns[table];
          const afterColumns = (migrated.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name);
          assert.ok(afterColumns.includes('tenant_id'), `${table} has tenant_id`);
          const afterRows = readRows(migrated, table, columns);
          assert.deepEqual(afterRows, beforeRows[table], `${table} values, IDs and snapshots are preserved`);
          assert.equal(
            (migrated.prepare(`SELECT COUNT(*) AS c FROM "${table}" WHERE tenant_id = ?`).get('tenant-legacy-default') as { c: number }).c,
            beforeRows[table].length,
            `${table} rows are backfilled exactly once`,
          );
        }
        assert.equal((migrated.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
        assert.equal((migrated.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
        assert.ok(skuWarnings.some((warning) => warning.includes('1 duplicate SKU group(s)')),
          'preflight inventories duplicate SKUs without applying a unique constraint');
        assert.equal((migrated.prepare("SELECT COUNT(*) AS c FROM products WHERE tenant_id = ? AND sku = ?")
          .get('tenant-legacy-default', 'LEGACY-SKU-1') as { c: number }).c, 2,
          'active and archived duplicate SKU rows are preserved');
        const productIndexes = migrated.pragma('index_list(products)') as Array<{ name: string; unique: number }>;
        assert.equal(productIndexes.find((index) => index.name === 'idx_products_tenant_sku')?.unique, 0,
          'tenant SKU index remains non-unique pending explicit product-identity decision');
        assert.throws(() => migrated.prepare(`
          INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, actor_id)
          VALUES ('tenant-legacy-default', 'unknown-actor-ledger', '2026-01-06T00:00:00.000Z',
            'stock_in', 'Unknown actor snapshot', 'manager', 'missing-membership')
        `).run(), /FOREIGN KEY constraint failed/, 'ledger actor_id must reference a canonical membership');
        assert.equal((migrated.prepare("SELECT COUNT(*) AS c FROM ledger WHERE entry_uid = 'unknown-actor-ledger'").get() as { c: number }).c, 0);
        assert.deepEqual(migrated.pragma('foreign_key_check'), []);
        assert.deepEqual(migrated.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      });

      test('§5.21 WAL-checkpoint backup restores a populated pre-migration database for a clean rehearsal', () => {
        assert.equal(
          createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex'),
          backupSha256,
          'captured backup checksum remains stable',
        );
        fs.copyFileSync(backupPath, restoredPath);
        const restored = openDatabase(restoredPath);
        try {
          for (const table of tables) {
            assert.deepEqual(readRows(restored, table, beforeColumns[table]), beforeRows[table],
              `${table} values, IDs and snapshots survive backup restore and migration`);
            assert.equal(
              (restored.prepare(`SELECT COUNT(*) AS c FROM "${table}" WHERE tenant_id = ?`)
                .get('tenant-legacy-default') as { c: number }).c,
              beforeRows[table].length,
              `${table} rows are backfilled exactly once after restore`,
            );
          }
          assert.equal((restored.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
          assert.equal((restored.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
          assert.deepEqual(restored.pragma('foreign_key_check'), []);
          assert.deepEqual(restored.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
        } finally {
          restored.close();
        }
      });

      test('migration 0010 is a no-op on a second open of the migrated populated database', () => {
        const before = Object.fromEntries(tables.map((table) => [table, readRows(migrated, table, beforeColumns[table])]));
        assert.equal(
          (migrated.prepare("SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'").get() as { c: number }).c,
          1,
        );
        migrated.close();
        const reopened = openDatabase(dbPath);
        try {
          for (const table of tables) {
            assert.deepEqual(readRows(reopened, table, beforeColumns[table]), before[table], `${table} unchanged after repeat open`);
          }
          assert.equal((reopened.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
          assert.equal((reopened.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
          assert.deepEqual(reopened.pragma('foreign_key_check'), []);
          assert.deepEqual(reopened.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
        } finally {
          reopened.close();
        }
      });
    } finally {
      try { migrated.close(); } catch { /* closed before idempotency reopen */ }
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } finally {
    try { legacy.close(); } catch { /* closed after pre-migration snapshot */ }
  }
}

// 19. W1-TENANT-DATA-01: tenant-owned schema, preservation and composite-reference isolation
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-data-0010-'));
  const dbPath = path.join(dir, 'tenant-data.sqlite');
  const store = new WarehouseStore(dbPath);
  const product = seedProduct(store, 'TENANT-A-PRODUCT', { msk: 7, spb: 2, rov: 0 });
  store.close();

  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  try {
    test('migration 0010 backfills existing business rows to the bootstrap tenant', () => {
      for (const table of [
        'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
        'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
      ]) {
        const columns = db.pragma(`table_info(${table})`) as Array<{ name: string }>;
        assert.ok(columns.some((column) => column.name === 'tenant_id'), `${table} has tenant_id`);
        const foreignTenant = db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE tenant_id <> 'tenant-legacy-default'`).get() as { c: number };
        assert.equal(foreignTenant.c, 0, `${table} backfill uses the bootstrap tenant`);
      }
      const persisted = db.prepare('SELECT id, sku FROM products WHERE id = ?').get(product.id) as { id: string; sku: string };
      assert.deepEqual(persisted, { id: product.id, sku: 'TENANT-A-PRODUCT' });
      assert.deepEqual(db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', product.id, 'msk'), { stock: 7, transit: 0, reserve: 0 });
    });

    test('composite product and warehouse foreign keys reject cross-tenant stock references', () => {
      db.prepare(`INSERT INTO tenants (tenant_id, name, status, created_at)
        VALUES ('tenant-b', 'Synthetic tenant B', 'active', '2026-01-01T00:00:00.000Z')`).run();
      db.prepare(`INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
        VALUES ('warehouse-b', 'tenant-b', 'TEN-B', 'Test city', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')`).run();
      db.prepare(`INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        is_archived, version, updated_at, min_stock)
        VALUES ('product-b', 'tenant-b', 'TEN-B-SKU', 'Tenant B product', '', '', '', 0, 1,
          '2026-01-01T00:00:00.000Z', 0)`).run();

      assert.throws(() => db.prepare(`
        INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
        VALUES ('tenant-b', ?, 'warehouse-b', 1, 0, 0)
      `).run(product.id), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.prepare(`
        INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
        VALUES ('tenant-b', 'product-b', 'msk', 1, 0, 0)
      `).run(), /FOREIGN KEY constraint failed/);
    });

    test('composite document foreign keys reject cross-tenant transfer and reservation links', () => {
      assert.throws(() => db.prepare(`
        INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name,
          from_warehouse_id, to_warehouse_id, quantity, status, comment, created_by,
          created_by_role, created_at)
        VALUES ('transfer-cross', 'tenant-b', 'MOV-B-1', ?, 'X', 'X',
          'warehouse-b', 'warehouse-b', 1, 'in_transit', '', 'actor-b', 'manager',
          '2026-01-01T00:00:00.000Z')
      `).run(product.id), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.prepare(`
        INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name,
          warehouse_id, quantity, client_name, price_tier, comment, status, created_by,
          created_by_role, created_at, updated_at)
        VALUES ('reservation-cross', 'tenant-b', 'RES-B-1', ?, 'X', 'X',
          'warehouse-b', 1, 'Client', 'wholesale', '', 'active', 'actor-b', 'manager',
          '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
      `).run(product.id), /FOREIGN KEY constraint failed/);
    });

    test('migration is idempotent and preserves tenant A rows after reopen', () => {
      const before = {
        products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
        stock: (db.prepare('SELECT COUNT(*) AS c FROM stock_levels').get() as { c: number }).c,
        ledger: (db.prepare('SELECT COUNT(*) AS c FROM ledger').get() as { c: number }).c,
      };
      assert.deepEqual(db.pragma('foreign_key_check'), []);
      assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'").get() as { c: number }).c, 1);
      db.close();

      const reopened = openDatabase(dbPath);
      try {
        assert.deepEqual({
          products: (reopened.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
          stock: (reopened.prepare('SELECT COUNT(*) AS c FROM stock_levels').get() as { c: number }).c,
          ledger: (reopened.prepare('SELECT COUNT(*) AS c FROM ledger').get() as { c: number }).c,
        }, before);
        assert.equal((reopened.prepare('SELECT COUNT(*) AS c FROM products WHERE id = ? AND tenant_id = ?').get(product.id, 'tenant-legacy-default') as { c: number }).c, 1);
      } finally {
        reopened.close();
      }
    });
  } finally {
    try { db.close(); } catch { /* closed in the idempotency assertion */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// 20. W1-TENANT-DATA-01: store read/write scope follows verified async request tenant
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-store-scope-'));
  const dbPath = path.join(dir, 'tenant-scope.sqlite');
  const store = new WarehouseStore(dbPath);
  const productA = seedProduct(store, 'TENANT-A-STORE-SCOPE', { msk: 5, spb: 0, rov: 0 });
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  try {
    db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES ('tenant-b', 'Tenant B', 'active', '2026-01-01T00:00:00.000Z')").run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-b', 'tenant-b', 'TEN-B', 'Tenant B city', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        is_archived, version, updated_at, min_stock)
      VALUES ('product-b', 'tenant-b', 'TENANT-B-STORE-SCOPE', 'Tenant B product', '', '', '', 0, 1,
        '2026-01-01T00:00:00.000Z', 0)
    `).run();
    db.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-b', 'warehouse-b', 9, 0, 0)
    `).run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-b2', 'tenant-b', 'TEN-B2', 'Tenant B city 2', 'B2', '', 1, 1, '2026-01-01T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-b', 'warehouse-b2', 0, 0, 0)
    `).run();
    db.prepare("INSERT INTO settings (tenant_id, key, value) VALUES ('tenant-b', 'fx', ?)")
      .run(JSON.stringify({
        usdToRub: 98.5, cbrRate: 98.5, markupPercent: 0, manualOverride: null,
        source: 'Synthetic tenant B', updatedAt: '2026-01-01T00:00:00.000Z', cbrDate: '2026-01-01',
      }));
    db.prepare("INSERT INTO sequences (tenant_id, name, value) VALUES ('tenant-b', 'transfer', 100), ('tenant-b', 'reserve', 500)").run();
    db.prepare(`
      INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, warehouse_id,
        product_id, sku, quantity_delta, details)
      VALUES ('tenant-b', 'ledger-tenant-b', '2026-01-01T00:00:00.000Z', 'stock_in',
        'Tenant B actor', 'manager', 'warehouse-b', 'product-b', 'TENANT-B-STORE-SCOPE', 9, 'B only')
    `).run();
    db.prepare(`
      INSERT INTO inbound_transit_review_items
        (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity,
         status, sender, destination_warehouse_id, created_at, updated_at)
      VALUES
        ('inbound-a', 'tenant-legacy-default', 'hash-a', 'a.csv', 1, 'A-SKU', 'A item', 2,
         'requires_details', 'Supplier A', 'msk', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
        ('inbound-b', 'tenant-b', 'hash-b', 'b.csv', 1, 'B-SKU', 'B item', 3,
         'requires_details', 'Supplier B', 'warehouse-b', '2026-01-03T00:00:00.000Z', '2026-01-03T00:00:00.000Z')
    `).run();

    test('snapshot, catalogue, warehouses and ledger are isolated by the bound tenant', () => {
      const aSnapshot = runWithTenantScope('tenant-legacy-default', () => store.getSnapshot());
      const bSnapshot = runWithTenantScope('tenant-b', () => store.getSnapshot());
      assert.ok(aSnapshot.products.some((p) => p.id === productA.id));
      assert.ok(!aSnapshot.products.some((p) => p.id === 'product-b'));
      assert.deepEqual(bSnapshot.products.map((p) => p.id), ['product-b']);
      assert.deepEqual(bSnapshot.warehouses.map((w) => w.id), ['warehouse-b', 'warehouse-b2']);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryProductsPaginated({ search: 'TENANT-A-STORE-SCOPE' })).total, 0);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryLedgerPaginated({ search: 'B only' })).total, 1);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryLedgerPaginated({ search: 'Руководитель' })).total, 0);
    });

    test('foreign product IDs fail closed and cannot change another tenant stock', () => {
      const before = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', productA.id, 'msk');
      assert.throws(() => runWithTenantScope('tenant-b', () => store.adjustStock({
        productId: productA.id,
        warehouseId: 'msk',
        mode: 'in',
        quantity: 4,
        comment: 'cross tenant attempt',
        ...ACTOR,
      })), HttpError);
      const after = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', productA.id, 'msk');
      assert.deepEqual(after, before);
    });

    test('tenant-local company profile and FX history do not cross tenant boundaries', () => {
      runWithTenantScope('tenant-legacy-default', () => store.updateCompanyProfile({ name: 'Tenant A Ltd', inn: '7701234567' }));
      assert.equal(runWithTenantScope('tenant-b', () => store.getCompanyProfile()).name, '');
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getCompanyProfile()).name, 'Tenant A Ltd');
      assert.equal(runWithTenantScope('tenant-b', () => store.getFxHistory()).length, 0);
    });

    test('reservations, transfers, document sequences and FX settings stay tenant-local', () => {
      const sequenceValue = (tenantId: string, name: string) =>
        (db.prepare('SELECT value FROM sequences WHERE tenant_id = ? AND name = ?').get(tenantId, name) as { value: number }).value;
      const aReserveBefore = sequenceValue('tenant-legacy-default', 'reserve');
      const bReserveBefore = sequenceValue('tenant-b', 'reserve');
      const aTransferBefore = sequenceValue('tenant-legacy-default', 'transfer');
      const bTransferSeqBefore = sequenceValue('tenant-b', 'transfer');

      const reserveA = runWithTenantScope('tenant-legacy-default', () => store.createReserve({
        productId: productA.id, warehouseId: 'msk', quantity: 1, clientName: 'A client',
        priceTier: 'wholesale', comment: 'A reservation', ...ACTOR,
      }));
      const reserveB = runWithTenantScope('tenant-b', () => store.createReserve({
        productId: 'product-b', warehouseId: 'warehouse-b', quantity: 1, clientName: 'B client',
        priceTier: 'wholesale', comment: 'B reservation', ...ACTOR,
      }));
      const transferA = runWithTenantScope('tenant-legacy-default', () => store.createTransfer({
        productId: productA.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1,
        comment: 'A transfer', ...ACTOR,
      }));
      const transferB = runWithTenantScope('tenant-b', () => store.createTransfer({
        productId: 'product-b', fromWarehouse: 'warehouse-b', toWarehouse: 'warehouse-b2',
        quantity: 1, comment: 'B transfer', ...ACTOR,
      }));

      assert.equal(sequenceValue('tenant-legacy-default', 'reserve'), aReserveBefore + 1);
      assert.equal(sequenceValue('tenant-b', 'reserve'), bReserveBefore + 1);
      assert.equal(sequenceValue('tenant-legacy-default', 'transfer'), aTransferBefore + 1);
      assert.equal(sequenceValue('tenant-b', 'transfer'), bTransferSeqBefore + 1);
      assert.match(reserveB.number, /^RES-501$/);
      assert.match(transferB.number, /^MOV-101$/);

      const aSnapshot = runWithTenantScope('tenant-legacy-default', () => store.getSnapshot());
      const bSnapshot = runWithTenantScope('tenant-b', () => store.getSnapshot());
      assert.deepEqual(aSnapshot.reservations.map((item) => item.id), [reserveA.id]);
      assert.deepEqual(bSnapshot.reservations.map((item) => item.id), [reserveB.id]);
      assert.deepEqual(aSnapshot.transfers.map((item) => item.id), [transferA.id]);
      assert.deepEqual(bSnapshot.transfers.map((item) => item.id), [transferB.id]);

      const bStockBefore = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-b', 'product-b', 'warehouse-b');
      const bReservationBefore = db.prepare('SELECT status FROM reservations WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', reserveB.id);
      const bTransferBefore = db.prepare('SELECT status FROM transfers WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', transferB.id);
      const bLedgerBefore = (db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c;

      assert.throws(() => runWithTenantScope('tenant-legacy-default', () => store.releaseReserve({
        reservationId: reserveB.id, ...ACTOR,
      })), (error) => error instanceof HttpError && error.status === 404);
      assert.throws(() => runWithTenantScope('tenant-legacy-default', () => store.receiveTransfer({
        transferId: transferB.id, ...ACTOR,
      })), (error) => error instanceof HttpError && error.status === 404);
      assert.deepEqual(db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-b', 'product-b', 'warehouse-b'), bStockBefore);
      assert.deepEqual(db.prepare('SELECT status FROM reservations WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', reserveB.id), bReservationBefore);
      assert.deepEqual(db.prepare('SELECT status FROM transfers WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', transferB.id), bTransferBefore);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c, bLedgerBefore);
    });

    test('FX history and inbound review rows remain isolated by tenant', () => {
      runWithTenantScope('tenant-legacy-default', () => store.updateFxSettings({
        manualOverride: 91, markupPercent: 0, ...ACTOR,
      }));
      runWithTenantScope('tenant-b', () => store.updateFxSettings({
        manualOverride: 99, markupPercent: 0, ...ACTOR,
      }));
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getSnapshot().fx.manualOverride), 91);
      assert.equal(runWithTenantScope('tenant-b', () => store.getSnapshot().fx.manualOverride), 99);
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getFxHistory()).length, 1);
      assert.equal(runWithTenantScope('tenant-b', () => store.getFxHistory()).length, 1);
      assert.deepEqual(runWithTenantScope('tenant-legacy-default', () => store.listInboundTransitReviewItems()).map((item) => item.id), ['inbound-a']);
      assert.deepEqual(runWithTenantScope('tenant-b', () => store.listInboundTransitReviewItems()).map((item) => item.id), ['inbound-b']);
    });

    const tenantBLedgerCountBeforeCsv = (db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b' AND product_id = 'product-b'").get() as { c: number }).c;
    const tenantBCatalogue = runWithTenantScope('tenant-b', () => store.getProducts());
    const tenantBWarehouses = runWithTenantScope('tenant-b', () => store.listWarehouses().filter((w) => w.isActive));
    const tenantBCsv = serializeCatalogCsv(tenantBCatalogue, tenantBWarehouses);
    runWithTenantScope('tenant-b', () => store.importCsv({
      csvText: tenantBCsv,
      mode: 'replace_all',
      requireWarehouseColumns: true,
      ...ACTOR,
    }));
    test('CSV import replace-all changes only the active tenant and preserves other tenant catalogue', () => {
      assert.ok(runWithTenantScope('tenant-legacy-default', () => store.getProducts()).some((p) => p.id === productA.id));
      assert.deepEqual(runWithTenantScope('tenant-b', () => store.getProducts()).map((p) => p.sku), ['TENANT-B-STORE-SCOPE']);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b' AND product_id = 'product-b'").get() as { c: number }).c, tenantBLedgerCountBeforeCsv);
    });

    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
  } finally {
    db.close();
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

  // W1-WH-GRANTS-01: migration, lifecycle, offboarding and both-end transfer enforcement.
  {
    const { store, dbPath, cleanup } = makeStore();
    const product = seedProduct(store, 'GRANT-TRANSFER-1', { msk: 12, spb: 0, rov: 0 });
    const db = new Database(dbPath);
    db.pragma('foreign_keys = ON');
    try {
      test('migration 0011 creates tenant-bound warehouse grants and partial active uniqueness', () => {
        assert.ok(db.prepare("SELECT id FROM _migrations WHERE id = '0011_warehouse_grants'").get());
        assert.deepEqual(db.pragma('foreign_key_check'), []);
        const fks = db.pragma('foreign_key_list(warehouse_grants)') as Array<{ table: string; from: string; to: string }>;
        assert.ok(fks.some((fk) => fk.table === 'memberships' && fk.from === 'membership_id'));
        assert.ok(fks.some((fk) => fk.table === 'warehouses' && fk.from === 'warehouse_id'));
        const indexes = db.pragma('index_list(warehouse_grants)') as Array<{ name: string; unique: number; partial: number }>;
        assert.ok(indexes.some((index) => index.name === 'idx_warehouse_grants_one_active' && index.unique === 1 && index.partial === 1));
        assert.deepEqual(store.listWarehouseGrants('usr-storekeeper'), []);
      });
      const sourceGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Работа с исходным складом',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      test('Director can create an attributed active warehouse grant', () => {
        assert.equal(sourceGrant.grantedByMembershipId, 'usr-director');
        assert.equal(sourceGrant.revokedAt, null);
        assert.equal(sourceGrant.grantReason, 'Работа с исходным складом');
      });
      test('duplicate active grant is idempotent', () => {
        const duplicate = store.grantWarehouseAccess({
          membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Повторный запрос',
          actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
        });
        assert.equal(duplicate.grantId, sourceGrant.grantId);
      });
      test('Manager cannot administer warehouse grants', () => assert.throws(() => store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'rov', reason: 'forbidden',
        actorId: 'usr-manager-1', actorName: 'Менеджер', actorRole: 'manager',
      }), (error) => error instanceof HttpError && error.status === 403));
      const before = store.getProducts().find((item) => item.id === product.id)!;
      const ledgerBefore = store.getSnapshot().ledgerCount;
      test('source-only grant denies transfer before writes', () => {
        assert.throws(() => store.createTransfer({
          productId: product.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2,
          comment: 'source only', actorId: 'usr-storekeeper', actorName: 'Кладовщик', actorRole: 'storekeeper',
        }), (error) => error instanceof HttpError && error.status === 403);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, before.warehouses);
        assert.equal(store.getSnapshot().transfers.length, 0);
        assert.equal(store.getSnapshot().ledgerCount, ledgerBefore);
      });
      const dest = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Работа с целевым складом',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const transfer = store.createTransfer({
        productId: product.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 3,
        comment: 'grant-backed transfer', actorId: 'usr-storekeeper', actorName: 'Кладовщик',
        actorRole: 'storekeeper', membershipId: 'usr-storekeeper',
      });
      test('Warehousekeeper with both grants can dispatch', () => {
        assert.equal(transfer.status, 'in_transit');
        const after = store.getProducts().find((item) => item.id === product.id)!;
        assert.equal(after.warehouses.msk.stock, 9); assert.equal(after.warehouses.spb.transit, 3);
      });
      store.revokeWarehouseGrant({ grantId: dest.grantId, reason: 'Проверка отзыва перед приёмкой',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      const beforeDenied = store.getProducts().find((item) => item.id === product.id)!;
      test('revoked destination grant denies receipt with no side effects', () => {
        assert.throws(() => store.receiveTransfer({
          transferId: transfer.id, actorId: 'usr-storekeeper', actorName: 'Кладовщик',
          actorRole: 'storekeeper', membershipId: 'usr-storekeeper',
        }), (error) => error instanceof HttpError && error.status === 403);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, beforeDenied.warehouses);
        assert.equal(store.getSnapshot().transfers.find((item) => item.id === transfer.id)?.status, 'in_transit');
      });
      store.grantWarehouseAccess({ membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Повторное назначение',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      store.receiveTransfer({ transferId: transfer.id, actorId: 'usr-storekeeper', actorName: 'Кладовщик',
        actorRole: 'storekeeper', membershipId: 'usr-storekeeper' });
      test('Warehousekeeper with both active grants can receive', () => {
        const after = store.getProducts().find((item) => item.id === product.id)!;
        assert.equal(after.warehouses.spb.stock, 3); assert.equal(after.warehouses.spb.transit, 0);
      });
      test('instantReceive is rejected before stock mutation', () => {
        const beforeInstant = store.getProducts().find((item) => item.id === product.id)!;
        assert.throws(() => store.createTransfer({ productId: product.id, fromWarehouse: 'msk', toWarehouse: 'rov',
          quantity: 1, comment: 'instant', instantReceive: true, actorId: 'usr-director',
          actorName: 'Руководитель', actorRole: 'admin' }), (error) => error instanceof HttpError && error.status === 409);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, beforeInstant.warehouses);
      });
      store.grantWarehouseAccess({ membershipId: 'usr-storekeeper', warehouseId: 'rov', reason: 'Дополнительная зона',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      store.updateTeamMember({ memberId: 'usr-storekeeper', isActive: false, actorMemberId: 'usr-director',
        actorName: 'Руководитель', actorRole: 'admin' });
      const offboarded = store.listWarehouseGrants('usr-storekeeper');
      test('offboarding revokes grants and reactivation does not restore them', () => {
        assert.equal(offboarded.filter((g) => g.revokedAt === null).length, 0);
        const automaticallyRevoked = offboarded.filter((g) => g.revokeReason === 'Членство деактивировано');
        assert.ok(automaticallyRevoked.length >= 2);
        assert.ok(automaticallyRevoked.every((g) => g.revokedByMembershipId === 'usr-director'));
        store.updateTeamMember({ memberId: 'usr-storekeeper', isActive: true, actorMemberId: 'usr-director',
          actorName: 'Руководитель', actorRole: 'admin' });
        assert.equal(store.listWarehouseGrants('usr-storekeeper').filter((g) => g.revokedAt === null).length, 0);
      });
      test('Warehousekeeper reserve create/release/fulfil are denied at store boundary', () => {
        assert.throws(() => store.createReserve({ productId: product.id, warehouseId: 'msk', quantity: 1,
          clientName: 'X', priceTier: 'wholesale', comment: '', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
        assert.throws(() => store.releaseReserve({ reservationId: 'missing', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
        assert.throws(() => store.fulfillReserve({ reservationId: 'missing', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
      });
      test('grant and revoke events remain attributed in ledger', () => {
        const history = store.listWarehouseGrants('usr-storekeeper');
        assert.ok(history.length >= 4);
        const events = store.queryLedgerPaginated({ limit: 200 }).items.filter((entry) => entry.details.includes('назначение склада') || entry.details.includes('Назначен склад'));
        assert.ok(events.length >= 4); assert.ok(events.every((entry) => entry.actorId === 'usr-director'));
      });
    } finally { db.close(); store.close(); cleanup(); }
  }


  // W1-WH-PROJECTION-01: least-privilege read projection and grant-derived scope.
  {
    const { store, cleanup } = makeStore();
    try {
      const assignedProduct = seedProduct(store, 'WH-PROJECTION-ASSIGNED', { msk: 10, spb: 4, rov: 0 });
      seedProduct(store, 'WH-PROJECTION-UNASSIGNED', { msk: 0, spb: 0, rov: 7 });
      const sourceGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Projection source',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const destinationGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Projection destination',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const transfer = store.createTransfer({
        productId: assignedProduct.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2,
        comment: 'private transfer note', actorId: 'usr-storekeeper', membershipId: 'usr-storekeeper',
        actorName: 'Кладовщик', actorRole: 'storekeeper',
      });
      const reservation = store.createReserve({
        productId: assignedProduct.id, warehouseId: 'msk', quantity: 1, clientName: 'Private customer',
        priceTier: 'wholesale', comment: 'private reservation note',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const ledgerBeforeRead = store.getSnapshot().ledgerCount;
      const snapshot = store.getWarehousekeeperSnapshot('usr-storekeeper');
      test('Warehousekeeper projection is grant-scoped and excludes unassigned-only products', () => {
        assert.deepEqual(snapshot.warehouses.map((w) => w.id), ['msk', 'spb']);
        assert.deepEqual(snapshot.products.map((p) => p.id), [assignedProduct.id]);
        assert.deepEqual(Object.keys(snapshot.products[0].warehouses).sort(), ['msk', 'spb']);
        assert.ok(!('pricesUsd' in snapshot.products[0]));
        assert.ok(!('address' in snapshot.warehouses[0]));
        assert.ok(!('fx' in snapshot) && !('ledgerCount' in snapshot));
        assert.ok(!('teamMembers' in snapshot) && !('accountOptions' in snapshot));
      });
      test('Warehousekeeper transfer and reservation DTOs omit actor, customer and commercial fields', () => {
        assert.deepEqual(snapshot.transfers.map((t) => t.id), [transfer.id]);
        assert.ok(!('comment' in snapshot.transfers[0]) && !('createdBy' in snapshot.transfers[0]));
        assert.deepEqual(snapshot.reservations.map((r) => r.id), [reservation.id]);
        assert.ok(!('clientName' in snapshot.reservations[0]));
        assert.ok(!('priceTier' in snapshot.reservations[0]));
        assert.ok(!('comment' in snapshot.reservations[0]));
        assert.ok(!('createdBy' in snapshot.reservations[0]));
      });
      test('Warehousekeeper paginated product search and counts use assigned operational scope', () => {
        const hidden = store.queryWarehousekeeperProductsPaginated({
          search: 'WH-PROJECTION-UNASSIGNED', page: 1, limit: 10,
        }, 'usr-storekeeper');
        assert.equal(hidden.total, 0);
        const visible = store.queryWarehousekeeperProductsPaginated({
          search: 'WH-PROJECTION-ASSIGNED', page: 1, limit: 10,
        }, 'usr-storekeeper');
        assert.equal(visible.total, 1);
        assert.ok(!('pricesUsd' in visible.items[0]));
      });
      test('Warehousekeeper read projection has no database side effects', () => {
        store.getWarehousekeeperSnapshot('usr-storekeeper');
        store.listWarehousekeeperWarehouses('usr-storekeeper');
        store.queryWarehousekeeperProductsPaginated({}, 'usr-storekeeper');
        assert.equal(store.getSnapshot().ledgerCount, ledgerBeforeRead);
      });
      store.revokeWarehouseGrant({
        grantId: destinationGrant.grantId, reason: 'Destination revoked',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const afterRevoke = store.getWarehousekeeperSnapshot('usr-storekeeper');
      test('revoked destination grant removes warehouse and cross-warehouse transfer visibility', () => {
        assert.deepEqual(afterRevoke.warehouses.map((w) => w.id), ['msk']);
        assert.deepEqual(afterRevoke.transfers, []);
        assert.deepEqual(Object.keys(afterRevoke.products[0].warehouses), ['msk']);
      });
      store.revokeWarehouseGrant({
        grantId: sourceGrant.grantId, reason: 'Source revoked',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      test('no active grants yields an empty operational projection', () => {
        const empty = store.getWarehousekeeperSnapshot('usr-storekeeper');
        assert.deepEqual(empty.warehouses, []);
        assert.deepEqual(empty.products, []);
        assert.deepEqual(empty.transfers, []);
        assert.deepEqual(empty.reservations, []);
      });
      store.updateTeamMember({
        memberId: 'usr-storekeeper', isActive: false, actorMemberId: 'usr-director',
        actorName: 'Руководитель', actorRole: 'admin',
      });
      test('inactive membership cannot obtain the Warehousekeeper projection', () => {
        assert.throws(
          () => store.getWarehousekeeperSnapshot('usr-storekeeper'),
          (error) => error instanceof HttpError && error.status === 403,
        );
      });
    } finally { store.close(); cleanup(); }
  }


});

console.log(`\nВсе тесты пройдены: ${passed}`);


));
    assert.ok(!maliciousOperationalCsv.includes('Партнер 
  const summaryCsv = [
    'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв',
    'SUM-1,"Сводная позиция",10,12,15,20,22,10,0,0',
  ].join('\r\n');

  const preview = store.previewCsvImport({ csvText: exportedCsv });

  test('предпросмотр экспортированного CSV распознаёт колонки всех активных складов', () => {
    assert.equal(preview.hasWarehouseColumns, true);
    assert.equal(preview.detectedWarehouses.length, 3);
    assert.equal(preview.totalRows, 3);
    assert.equal(preview.matchedExisting, 3);
    assert.equal(preview.newProducts, 0);
    assert.equal(preview.totalStockUnits, 17 + 3 + 9 + 12 + 1);
  });
  test('строгая проверка принимает файл с отдельными колонками всех складов', () => {
    assert.deepEqual(validateWarehouseStockColumns(exportedCsv, activeWh), []);
    assert.doesNotThrow(() => store.previewCsvImport({ csvText: exportedCsv, requireWarehouseColumns: true }));
  });

  test('строгая проверка отклоняет сводный остаток без складской разбивки', () => {
    assert.ok(validateWarehouseStockColumns(summaryCsv, activeWh).some((message) => message.includes('отсутствует обязательная колонка')));
    assert.throws(
      () => store.previewCsvImport({ csvText: summaryCsv, requireWarehouseColumns: true }),
      (error) => error instanceof HttpError && error.status === 400,
    );
  });
  test('строгий импорт отклоняет общий остаток до изменения каталога', () => {
    const beforeSkus = store.getProducts().map((product) => product.sku);
    assert.throws(
      () => store.importCsv({
        csvText: summaryCsv,
        mode: 'replace_all',
        requireWarehouseColumns: true,
        ...ACTOR,
      }),
      (error) => error instanceof HttpError && error.status === 400,
    );
    assert.deepEqual(store.getProducts().map((product) => product.sku), beforeSkus);
  });

  test('строгая проверка допускает строки-разделы каталога без SKU', () => {
    const sectionCsv = [
      'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Москва (Склад),Санкт-Петербург (Склад),Ростов-на-Дону (Склад)',
      ',"Трансиверы",,,,,,,,',
      'SECTION-1,"Тестовая позиция",1,2,3,4,5,2,3,4',
    ].join('\r\n');
    assert.deepEqual(validateWarehouseStockColumns(sectionCsv, activeWh), []);
  });


  test('строгая проверка требует числовое значение в каждой складской ячейке', () => {
    const incompleteCsv = exportedCsv.replace('17,3,9', '17,,9');
    assert.ok(validateWarehouseStockColumns(incompleteCsv, activeWh).some((message) => message.includes('укажите целое неотрицательное количество')));
  });


  store.importCsv({
    csvText: exportedCsv,
    mode: 'replace_all',
    ...ACTOR,
  });

  test('round-trip экспорт → импорт replace_all сохраняет точные остатки по каждому складу', () => {
    const after = store.getProducts();
    const rt1 = after.find((p) => p.sku === 'RT-1')!;
    const rt2 = after.find((p) => p.sku === 'RT-2')!;
    assert.equal(rt1.warehouses.msk.stock, 17);
    assert.equal(rt1.warehouses.spb.stock, 3);
    assert.equal(rt1.warehouses.rov.stock, 9);
    assert.equal(rt2.warehouses.msk.stock, 0);
    assert.equal(rt2.warehouses.spb.stock, 12);
    assert.equal(rt2.warehouses.rov.stock, 1);
  });

  const summaryPreview = store.previewCsvImport({ csvText: summaryCsv });
  test('сводный CSV без колонок складов помечается hasWarehouseColumns = false', () => {
    assert.equal(summaryPreview.hasWarehouseColumns, false);
    assert.deepEqual(summaryPreview.detectedWarehouses, []);
    assert.equal(summaryPreview.totalStockUnits, 10);
  });

  store.importCsv({
    csvText: summaryCsv,
    mode: 'replace_all',
    distribution: 'single_warehouse',
    targetWarehouseId: 'spb',
    ...ACTOR,
  });
  test('стратегия single_warehouse зачисляет весь остаток на выбранный склад без деления', () => {
    const p = store.getProducts().find((x) => x.sku === 'SUM-1')!;
    assert.equal(p.warehouses.msk.stock, 0);
    assert.equal(p.warehouses.spb.stock, 10);
    assert.equal(p.warehouses.rov.stock, 0);
  });

  store.importCsv({
    csvText: summaryCsv,
    mode: 'replace_all',
    distribution: 'equal',
    ...ACTOR,
  });
  test('стратегия equal распределяет остатки равномерно с сохранением суммы', () => {
    const p = store.getProducts().find((x) => x.sku === 'SUM-1')!;
    assert.equal(p.warehouses.msk.stock, 4);
    assert.equal(p.warehouses.spb.stock, 3);
    assert.equal(p.warehouses.rov.stock, 3);
    assert.equal(p.warehouses.msk.stock + p.warehouses.spb.stock + p.warehouses.rov.stock, 10);
  });

  const ratioBundle = inspectAndParseCatalogCsv(summaryCsv, activeWh, {
    distribution: 'ratio_50_30_20',
  });
  test('явная стратегия ratio_50_30_20 делит 10 шт. как 5 / 3 / 2', () => {
    const w = ratioBundle.items[0].product.warehouses;
    assert.equal(w.msk.stock, 5);
    assert.equal(w.spb.stock, 3);
    assert.equal(w.rov.stock, 2);
  });

  cleanup();
}

// 14. Шаг 4: История курса USD/RUB и запись fx_update в журнал
{
  const { store, cleanup } = makeStore();
  const updated1 = store.updateFxSettings({
    manualOverride: 95.5,
    markupPercent: 2,
    ...ACTOR,
  });
  const updated2 = store.updateFxSettings({
    manualOverride: null,
    markupPercent: 5,
    ...ACTOR,
  });

  test('updateFxSettings сохраняет снимки истории в fx_rates и пишет fx_update в журнал', () => {
    assert.equal(updated1.usdToRub, 97.41);
    assert.ok(updated2.usdToRub > 0);
    const history = store.getFxHistory(10);
    assert.ok(history.length >= 2);
    assert.equal(history[0].manualOverride, null);
    assert.equal(history[0].markupPercent, 5);
    assert.equal(history[0].actorName, 'Тест');
    assert.equal(history[1].manualOverride, 95.5);
    assert.equal(history[1].markupPercent, 2);
    assert.equal(history[1].effectiveRate, 97.41);

    const ledgerFx = store.queryLedgerPaginated({ action: 'fx_update', page: 1, limit: 10 });
    assert.equal(ledgerFx.total, 2);
    assert.equal(ledgerFx.items[0].action, 'fx_update');
  });

  cleanup();
}

// 15. Шаг 4: Серверная пагинация и фильтрация каталога и журнала (SQLite LIMIT/OFFSET)
{
  const { store, cleanup } = makeStore();
  store.importCsv({
    csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-P,"База",1,2,3,4,5,0,0,0',
    mode: 'replace_all',
    ...ACTOR,
  });

  for (let i = 1; i <= 25; i += 1) {
    const p = store.createProduct({
      sku: `PAG-${String(i).padStart(2, '0')}`,
      name: i <= 5 ? `Дефицитный модуль ${i}` : `Обычный модуль ${i}`,
      category: i % 2 === 0 ? 'SFP+' : 'QSFP28 100G',
      subcategory: '',
      minStock: i <= 5 ? 10 : 0,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: i <= 5 ? 3 : 20, spb: 0, rov: 0 },
      ...ACTOR,
    });
    if (i <= 3) {
      store.adjustStock({
        productId: p.id,
        warehouseId: 'spb',
        mode: 'in',
        quantity: 2,
        comment: `пополнение-${i}`,
        ...ACTOR,
      });
    }
  }

  test('queryProductsPaginated корректно считает totalPages, поиск, категорию и дефицит', () => {
    const p1 = store.queryProductsPaginated({ page: 1, limit: 10 });
    assert.equal(p1.total, 26);
    assert.equal(p1.totalPages, 3);
    assert.equal(p1.items.length, 10);

    const p3 = store.queryProductsPaginated({ page: 3, limit: 10 });
    assert.equal(p3.page, 3);
    assert.equal(p3.items.length, 6);

    const deficit = store.queryProductsPaginated({ deficitOnly: true, limit: 20 });
    assert.equal(deficit.total, 5);
    assert.ok(deficit.items.every((x) => x.minStock > 0));

    const searchRes = store.queryProductsPaginated({ search: 'PAG-04', category: 'SFP+' });
    assert.equal(searchRes.total, 1);
    assert.equal(searchRes.items[0].sku, 'PAG-04');
  });

  test('queryLedgerPaginated фильтрует по действию, складу, поиску и режет страницы', () => {
    const allPage1 = store.queryLedgerPaginated({ page: 1, limit: 7 });
    assert.ok(allPage1.total >= 29);
    assert.equal(allPage1.items.length, 7);

    const spbIn = store.queryLedgerPaginated({
      action: 'stock_in',
      warehouseId: 'spb',
      search: 'пополнение-2',
    });
    assert.equal(spbIn.total, 1);
    assert.equal(spbIn.items[0].sku, 'PAG-02');
    assert.equal(spbIn.items[0].warehouseId, 'spb');
  });

  cleanup();
}

// 16. Шаг 4: Миграция существующей БД со схемы 0002 до 0003_fx_history_and_indexes
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0003-'));
  const dbPath = path.join(dir, 'legacy0002.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, min_stock INTEGER NOT NULL DEFAULT 0, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, password_hash TEXT, has_password INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, impersonated_by TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0002_auth_and_min_stock', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'director', 'admin', 'Директор', NULL, 0, 'hash', 1, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO fx_rates (cbr_rate, source, rate_date, fetched_at) VALUES (89.12, 'ЦБ РФ', '2026-01-01', '2026-01-01T10:00:00.000Z');
  `);
  rawDb.close();

  const migrated0003 = new WarehouseStore(dbPath);
  test('миграция 0003 добавляет поля истории курса и заполняет effective_rate для старых записей', () => {
    const history = migrated0003.getFxHistory(10);
    assert.equal(history.length, 1);
    assert.equal(history[0].cbrRate, 89.12);
    assert.equal(history[0].effectiveRate, 89.12);
    assert.equal(history[0].markupPercent, 0);
    assert.equal(history[0].manualOverride, null);
  });
  migrated0003.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 17. История изменений руководителя: детали Было -> Стало, просмотр профиля, фильтры и экспорт CSV
{
  const { store, cleanup } = makeStore();
  const prod = store.createProduct({
    sku: 'AUD-DIFF-1',
    name: 'Трансивер для аудита',
    category: 'SFP+',
    subcategory: '',
    minStock: 4,
    pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
    initialStock: { msk: 10, spb: 0, rov: 0 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  // Обновляем только minStock, Опт $ и Розница $ — остальные поля не должны попасть в diff
  store.updateProduct({
    productId: prod.id,
    minStock: 8,
    pricesUsd: { stop: 10, partner: 12, wholesale: 17.5, retail: 25, site: 22 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  test('updateProduct фиксирует структурированный diff Было -> Стало только по изменённым полям', () => {
    const res = store.queryLedgerPaginated({ action: 'price_update', search: 'AUD-DIFF-1' });
    assert.equal(res.total, 1);
    const changes = res.items[0].changes ?? [];
    assert.equal(changes.length, 3);
    assert.deepEqual(changes.map((c) => c.field), ['minStock', 'wholesale', 'retail']);
    assert.equal(changes[0].before, '4 шт.');
    assert.equal(changes[0].after, '8 шт.');
    assert.equal(changes[1].before, '$15.00');
    assert.equal(changes[1].after, '$17.50');
    assert.equal(changes[2].before, '$20.00');
    assert.equal(changes[2].after, '$25.00');
  });

  // Создаём резерв от имени Менеджера 1 в режиме просмотра профиля Руководителем
  store.createReserve({
    productId: prod.id,
    warehouseId: 'msk',
    quantity: 2,
    clientName: '=HYPERLINK("http://evil")',
    priceTier: 'wholesale',
    comment: '+тест-формула',
    actorId: 'usr-manager-1',
    actorName: 'Менеджер 1',
    actorRole: 'manager',
    impersonatedBy: 'usr-director',
  });

  test('impersonatedBy сохраняется как имя инициатора и скрывается при includeImpersonatedBy = false', () => {
    const adminView = store.queryLedgerPaginated({
      group: 'reserves',
      actor: 'usr-manager-1',
      includeImpersonatedBy: true,
    });
    assert.equal(adminView.total, 1);
    assert.equal(adminView.items[0].actorId, 'usr-manager-1');
    assert.equal(adminView.items[0].impersonatedBy, 'Руководитель');

    const managerView = store.queryLedgerPaginated({
      action: 'reserve_create',
      includeImpersonatedBy: false,
    });
    assert.equal(managerView.total, 1);
    assert.equal(managerView.items[0].impersonatedBy, undefined);
  });

  test('queryLedgerPaginated фильтрует по группам событий, сотруднику и диапазону дат', () => {
    const pricingGroup = store.queryLedgerPaginated({ group: 'pricing', search: 'AUD-DIFF-1' });
    assert.equal(pricingGroup.total, 2); // product_create + price_update

    const byName = store.queryLedgerPaginated({ actor: 'Менеджер 1' });
    assert.equal(byName.total, 1);
    assert.equal(byName.items[0].action, 'reserve_create');

    const today = new Date().toISOString().slice(0, 10);
    const inRange = store.queryLedgerPaginated({ dateFrom: today, dateTo: today });
    assert.ok(inRange.total >= 3);

    const pastRange = store.queryLedgerPaginated({ dateFrom: '2020-01-01', dateTo: '2020-01-31' });
    assert.equal(pastRange.total, 0);
  });

  test('getLedgerActors объединяет активных сотрудников и исторических акторов без дублей', () => {
    // Создаём историческую системную запись явно: импорт выше выполнялся от имени тестового пользователя.
    store.importCsv({
      csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-P,"База",1,2,3,4,5,0,0,0',
      mode: 'update_prices',
      actorName: 'Система',
      actorRole: 'admin',
    });
    const actors = store.getLedgerActors();
    assert.ok(actors.some((a) => a.id === 'usr-director' && a.isActive));
    assert.ok(actors.some((a) => a.id === 'usr-manager-1' && a.isActive));
    assert.ok(actors.some((a) => a.name === 'Система'));
    const directorMatches = actors.filter((a) => a.id === 'usr-director');
    assert.equal(directorMatches.length, 1);
  });

  test('exportLedgerCsv формирует отфильтрованный CSV с UTF-8 BOM, diff и защитой от формул', () => {
    const csvPrices = store.exportLedgerCsv({ group: 'pricing', search: 'AUD-DIFF-1' });
    assert.ok(csvPrices.startsWith('\uFEFF'));
    assert.ok(csvPrices.includes('Изменения (Было -> Стало)'));
    assert.ok(csvPrices.includes('Опт $: $15.00 -> $17.50'));
    assert.ok(!csvPrices.includes('reserve_create'));

    // Проверка нейтрализации формулы, начинающейся с '='
    store.adjustStock({
      productId: prod.id,
      warehouseId: 'msk',
      mode: 'in',
      quantity: 1,
      comment: '=cmd|calc',
      actorId: 'usr-storekeeper',
      actorName: '=AdminName',
      actorRole: 'storekeeper',
    });
    const csvStock = store.exportLedgerCsv({ group: 'stock', actor: '=AdminName' });
    assert.ok(csvStock.includes("'=AdminName"));
  });

  cleanup();
}

// 18. Миграция существующей БД со схемы 0003 до 0004_audit_enhancements
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0004-'));
  const dbPath = path.join(dir, 'legacy0003.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, min_stock INTEGER NOT NULL DEFAULT 0, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, password_hash TEXT, has_password INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, impersonated_by TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, effective_rate REAL, manual_override REAL, markup_percent REAL NOT NULL DEFAULT 0, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL, actor_name TEXT);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0002_auth_and_min_stock', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0003_fx_history_and_indexes', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'director', 'admin', 'Директор', NULL, 0, 'hash', 1, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role, warehouse_id, sku, quantity_delta, details)
      VALUES ('ldg-legacy-1', '2026-01-10T10:00:00.000Z', 'stock_in', 'Архивный Кладовщик', 'storekeeper', 'msk', 'OLD-SKU', 5, 'Старая запись');
    INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role, warehouse_id, sku, quantity_delta, details)
      VALUES ('ldg-legacy-dir', '2026-01-11T10:00:00.000Z', 'price_update', 'Руководитель', 'admin', NULL, 'OLD-SKU', NULL, 'Старая правка цены');
  `);
  rawDb.close();

  const migrated0004 = new WarehouseStore(dbPath);
  test('миграция 0004 добавляет колонки аудита и сохраняет совместимость со старыми записями ledger', () => {
    const page = migrated0004.queryLedgerPaginated({ page: 1, limit: 10 });
    const legacy = page.items.find((e) => e.id === 'ldg-legacy-1');
    assert.ok(legacy);
    assert.equal(legacy.actorName, 'Архивный Кладовщик');
    assert.equal(legacy.actorId, null);
    assert.equal(legacy.impersonatedBy, null);
    assert.equal(legacy.changes, undefined);

    const byMemberId = migrated0004.queryLedgerPaginated({ actor: 'usr-director' });
    assert.equal(byMemberId.total, 1);
    assert.equal(byMemberId.items[0].id, 'ldg-legacy-dir');

    const actors = migrated0004.getLedgerActors();
    assert.ok(actors.some((a) => a.name === 'Архивный Кладовщик' && !a.isActive));
  });
  migrated0004.close();
  fs.rmSync(dir, { recursive: true, force: true });
}


// 12. Атомарное резервирование попыток входа между экземплярами SQLite
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-login-rate-limit-'));
  const dbPath = path.join(dir, 'login-rate-limit.sqlite');
  const store1 = new WarehouseStore(dbPath);
  const store2 = new WarehouseStore(dbPath);
  const ipKey = 'ip:192.0.2.10';
  const accountKeys = ['account:192.0.2.10:director', 'member:usr-director'];
  const reservations: string[] = [];

  test('резервирования двух экземпляров совместно ограничивают параллельные попытки', () => {
    for (let i = 0; i < 5; i += 1) {
      reservations.push(store1.reserveLoginRateLimit(ipKey, accountKeys));
    }
    for (let i = 0; i < 5; i += 1) {
      reservations.push(store2.reserveLoginRateLimit(ipKey, accountKeys));
    }
    assert.throws(
      () => store1.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  test('неудачные результаты превращают резервирования в постоянные счётчики', () => {
    for (const reservationId of reservations) {
      store2.completeLoginRateLimit(
        reservationId, ipKey, accountKeys, 'failure',
      );
    }
    assert.throws(
      () => store1.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  store1.close();
  store2.close();

  const store3 = new WarehouseStore(dbPath);
  test('счётчики сохраняются после повторного открытия SQLite', () => {
    assert.throws(
      () => store3.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  test('повторное завершение одного резервирования не увеличивает счётчик повторно', () => {
    const duplicateIpKey = 'ip:192.0.2.12';
    const duplicateAccountKeys = ['account:192.0.2.12:director'];

    const reservation = store3.reserveLoginRateLimit(
      duplicateIpKey,
      duplicateAccountKeys,
    );
    store3.completeLoginRateLimit(
      reservation, duplicateIpKey, duplicateAccountKeys, 'failure',
    );
    store3.completeLoginRateLimit(
      reservation, duplicateIpKey, duplicateAccountKeys, 'failure',
    );

    const activeReservations: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      activeReservations.push(
        store3.reserveLoginRateLimit(duplicateIpKey, duplicateAccountKeys),
      );
    }

    assert.throws(
      () => store3.reserveLoginRateLimit(duplicateIpKey, duplicateAccountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );

    for (const activeReservation of activeReservations) {
      store3.completeLoginRateLimit(
        activeReservation, duplicateIpKey, duplicateAccountKeys, 'release',
      );
    }
  });

  test('успешный вход сбрасывает аккаунт, но сохраняет общий счётчик IP', () => {
    const freshIpKey = 'ip:192.0.2.11';
    const freshAccount = ['account:192.0.2.11:director', 'member:usr-rate-limit-test'];

    for (let i = 0; i < 9; i += 1) {
      const reservation = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
      store3.completeLoginRateLimit(reservation, freshIpKey, freshAccount, 'failure');
    }

    const successfulReservation = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
    store3.completeLoginRateLimit(
      successfulReservation, freshIpKey, freshAccount, 'success',
    );

    const afterSuccess = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
    store3.completeLoginRateLimit(afterSuccess, freshIpKey, freshAccount, 'release');

    for (let i = 0; i < 41; i += 1) {
      const keys = [`account:192.0.2.11:other-${i}`];
      const reservation = store3.reserveLoginRateLimit(freshIpKey, keys);
      store3.completeLoginRateLimit(reservation, freshIpKey, keys, 'failure');
    }

    assert.throws(
      () => store3.reserveLoginRateLimit(
        freshIpKey, ['account:192.0.2.11:final'],
      ),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  store3.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 13. Первичная настройка: rollback при ошибке и сохранение после повторного открытия SQLite
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-initial-setup-'));
  const dbPath = path.join(dir, 'initial-setup.sqlite');
  let store = new WarehouseStore(dbPath);

  test('ошибка при установке пароля сотрудника откатывает всю первичную настройку', () => {
    assert.throws(
      () => store.completeInitialSetup({
        directorPassword: 'Director-Password-2026',
        memberPasswords: {
          'usr-manager-1': 'Manager-Password-2026',
          'usr-storekeeper': 'short',
        },
      }),
      (err) => err instanceof HttpError && err.status === 400,
    );
    assert.equal(store.needsInitialSetup(), true,
      'failed setup must leave initial setup enabled');
    const members = store.getTeamMembers();
    assert.equal(members.find((member) => member.id === 'usr-director')?.hasPassword, false,
      'director password must be rolled back');
    assert.equal(members.find((member) => member.id === 'usr-manager-1')?.hasPassword, false,
      'first employee password must be rolled back');
    assert.equal(members.find((member) => member.id === 'usr-storekeeper')?.hasPassword, false,
      'invalid storekeeper password must not be stored');
  });

  test('после отката первичную настройку можно повторить успешно', () => {
    store.completeInitialSetup({
      directorPassword: 'Director-Password-2026',
      memberPasswords: {
        'usr-manager-1': 'Manager-Password-2026',
      },
    });
    assert.equal(store.needsInitialSetup(), false);
    assert.equal(
      store.authenticateWithPassword({ login: 'director', password: 'Director-Password-2026' }).role,
      'admin',
    );
  });

  store.close();
  store = new WarehouseStore(dbPath);
  test('завершённая первичная настройка сохраняется после повторного открытия SQLite', () => {
    assert.equal(store.needsInitialSetup(), false);
    assert.equal(
      store.authenticateWithPassword({ login: 'director', password: 'Director-Password-2026' }).role,
      'admin',
    );
    assert.equal(
      store.authenticateWithPassword({ login: 'manager1', password: 'Manager-Password-2026' }).login,
      'manager1',
    );
  });

  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}


 // Company profile: validation and durable SQLite persistence.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-company-profile-'));
  const dbPath = path.join(dir, 'company.sqlite');
  let store = new WarehouseStore(dbPath);
  test('профиль компании изначально пустой и не подменяется демоданными', () => {
    assert.deepEqual(store.getCompanyProfile(), { name: '', inn: '', updatedAt: null });
  });
  test('профиль компании сохраняет наименование и ИНН', () => {
    const saved = store.updateCompanyProfile({ name: 'ООО «НСКом»', inn: '1234567890' });
    assert.equal(saved.name, 'ООО «НСКом»');
    assert.equal(saved.inn, '1234567890');
    assert.ok(saved.updatedAt);
  });
  test('ИНН проверяется при сохранении профиля компании', () => {
    assert.throws(
      () => store.updateCompanyProfile({ name: 'ООО «НСКом»', inn: '12345' }),
      (err) => err instanceof HttpError && err.status === 400,
    );
  });
  store.close();
  store = new WarehouseStore(dbPath);
  test('профиль компании сохраняется после повторного открытия SQLite', () => {
    assert.deepEqual(
      { name: store.getCompanyProfile().name, inn: store.getCompanyProfile().inn },
      { name: 'ООО «НСКом»', inn: '1234567890' },
    );
  });
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// Persistent inbound supplier transit registry: idempotent source import, separate from stock.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-inbound-transit-review-'));
  const dbPath = path.join(dir, 'inbound-transit.sqlite');
  let store = new WarehouseStore(dbPath);
  const sourceCsv = [
    'Артикул,Номенклатура,Стоп $,Склад,Транзит,Резерв',
    'SKU-TRANSIT-1,"Оптический модуль",10,Текстовое значение,7,2',
    'SKU-TRANSIT-2,"Кабель оптический",20,,3,0',
    'SKU-NO-TRANSIT,"Патч-корд",5,,0,0',
  ].join('\r\n');

  const preview = store.previewInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'nscom-source.csv',
  });
  test('предпросмотр входящего транзита выделяет только ненулевые строки без изменения склада', () => {
    assert.equal(preview.totalTransitItems, 2);
    assert.equal(preview.totalTransitUnits, 10);
    assert.deepEqual(preview.items.map((item) => item.quantity), [7, 3]);
    assert.equal(preview.items[0].sku, 'SKU-TRANSIT-1');
    assert.equal(preview.items[0].sourceRow, 2);
    assert.equal(preview.newItems, 2);
    assert.equal(store.getProducts().length, 0);
  });

  const firstImport = store.importInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'nscom-source.csv',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  test('сохранение создаёт постоянные записи и не создаёт товары или складские остатки', () => {
    assert.equal(firstImport.createdCount, 2);
    assert.equal(firstImport.existingCount, 0);
    assert.equal(store.listInboundTransitReviewItems().length, 2);
    assert.equal(store.getProducts().length, 0);
  });

  const secondImport = store.importInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'renamed-copy.csv',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  test('повторная загрузка того же содержимого не создаёт дубликаты', () => {
    assert.equal(secondImport.createdCount, 0);
    assert.equal(secondImport.existingCount, 2);
    assert.equal(store.listInboundTransitReviewItems().length, 2);
  });

  assert.throws(
    () => store.previewInboundTransitSource({
      csvText: 'Артикул,Номенклатура,Транзит\nSKU-BAD,"Ошибка",1.5',
      sourceFileName: 'invalid.csv',
    }),
    (err) => err instanceof HttpError && err.status === 400,
  );
  test('дробное количество входящего транзита отклоняется без округления', () => {
    assert.equal(store.listInboundTransitReviewItems().length, 2);
  });

  store.close();
  store = new WarehouseStore(dbPath);
  test('реестр входящего транзита сохраняется после повторного открытия SQLite', () => {
    const items = store.listInboundTransitReviewItems();
    assert.equal(items.length, 2);
    assert.ok(items.every((item) => item.status === 'requires_details'));
    assert.ok(items.every((item) => item.sender === null && item.destinationWarehouseId === null));
  });
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 14. Migration 0009 legacy JSON import writes canonical User/Membership records idempotently.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-identity-legacy-import-'));
  const db = openDatabase(path.join(dir, 'identity-import.sqlite'));
  const jsonPath = path.join(dir, 'warehouse-db.json');
  try {
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('msk', 'tenant-legacy-default', 'MSK', 'Москва', 'Москва', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    const legacy = {
      products: [{
        id: 'legacy-product-1',
        sku: 'LEGACY-1',
        name: 'Legacy product',
        category: 'Legacy',
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        warehouses: { msk: { stock: 7, transit: 1, reserve: 2 } },
        updatedAt: '2026-01-02T00:00:00.000Z',
      }],
      teamMembers: [
        {
          id: 'legacy-manager',
          name: 'Legacy Manager',
          login: 'legacy_manager',
          role: 'manager' as const,
          title: 'Manager',
          hasPassword: true,
          passwordHash: 'preserved-password-hash',
          isActive: true,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 'legacy-disabled',
          name: 'Legacy Disabled',
          login: 'legacy_disabled',
          role: 'storekeeper' as const,
          title: 'Storekeeper',
          isActive: false,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    };
    fs.writeFileSync(jsonPath, JSON.stringify(legacy), 'utf8');
    assert.throws(
      () => importLegacyJsonIfPresent(db, jsonPath, undefined as unknown as string),
      /Verified tenant scope is required for legacy import/,
    );
    assert.equal(importLegacyJsonIfPresent(db, jsonPath, 'tenant-legacy-default'), true);
    const activeIdentity = db.prepare(`
      SELECT u.user_id, u.login, u.password_hash, m.membership_id, m.tenant_id, m.status
      FROM users u JOIN memberships m ON m.user_id = u.user_id
      WHERE m.membership_id = 'legacy-manager'
    `).get() as {
      user_id: string; login: string; password_hash: string; membership_id: string; tenant_id: string; status: string;
    };
    assert.deepEqual(activeIdentity, {
      user_id: 'user:legacy-manager',
      login: 'legacy_manager',
      password_hash: 'preserved-password-hash',
      membership_id: 'legacy-manager',
      tenant_id: 'tenant-legacy-default',
      status: 'active',
    });
    const disabledIdentity = db.prepare(`
      SELECT m.status AS membership_status, u.status AS user_status
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.membership_id = 'legacy-disabled'
    `).get() as { membership_status: string; user_status: string };
    assert.deepEqual(disabledIdentity, { membership_status: 'disabled', user_status: 'active' });
    assert.deepEqual(db.prepare(
      "SELECT stock, transit, reserve FROM stock_levels WHERE product_id = 'legacy-product-1' AND warehouse_id = 'msk'",
    ).get(), { stock: 7, transit: 1, reserve: 2 });
    const before = {
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      memberships: (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    };
    assert.equal(importLegacyJsonIfPresent(db, jsonPath, 'tenant-legacy-default'), true);
    assert.deepEqual({
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      memberships: (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    }, before);
    db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES ('tenant-b', 'Tenant B', 'active', '2026-01-01T00:00:00.000Z')").run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('tenant-b-warehouse', 'tenant-b', 'TEN-B', 'Tenant B City', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    const tenantBLegacyPath = path.join(dir, 'warehouse-db-tenant-b.json');
    const tenantBLegacy = {
      products: [{
        id: 'tenant-b-legacy-product', sku: 'TENANT-B-LEGACY', name: 'Tenant B legacy product',
        category: 'Legacy', subgroup: '', subcategory: '',
        pricesUsd: { stop: 11, partner: 12, wholesale: 13, retail: 14, site: 15 },
        warehouses: { 'tenant-b-warehouse': { stock: 3, transit: 1, reserve: 0 } },
        updatedAt: '2026-01-03T00:00:00.000Z',
      }],
      nextTransferSeq: 42,
      nextReserveSeq: 24,
    };
    fs.writeFileSync(tenantBLegacyPath, JSON.stringify(tenantBLegacy), 'utf8');
    test('legacy JSON import scopes business rows and sequences to the requested tenant and rejects foreign identity reuse', () => {
      assert.equal(importLegacyJsonIfPresent(db, tenantBLegacyPath, 'tenant-b'), true);
      assert.equal(importLegacyJsonIfPresent(db, tenantBLegacyPath, 'tenant-b'), true);
      assert.deepEqual(db.prepare(
        "SELECT tenant_id, sku FROM products WHERE id = 'tenant-b-legacy-product'",
      ).get(), { tenant_id: 'tenant-b', sku: 'TENANT-B-LEGACY' });
      assert.deepEqual(db.prepare(
        "SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'tenant-b-legacy-product' AND warehouse_id = 'tenant-b-warehouse'",
      ).get(), { stock: 3, transit: 1, reserve: 0 });
      assert.equal((db.prepare("SELECT value FROM sequences WHERE tenant_id = 'tenant-b' AND name = 'transfer'").get() as { value: number }).value, 41);
      assert.equal((db.prepare("SELECT value FROM sequences WHERE tenant_id = 'tenant-b' AND name = 'reserve'").get() as { value: number }).value, 23);

      const conflictPath = path.join(dir, 'warehouse-db-tenant-conflict.json');
      fs.writeFileSync(conflictPath, JSON.stringify({
        products: [{ ...tenantBLegacy.products[0], sku: 'MUST-NOT-OVERWRITE' }],
      }), 'utf8');
      assert.throws(
        () => importLegacyJsonIfPresent(db, conflictPath, 'tenant-legacy-default'),
        /Legacy import product ID belongs to another tenant/,
      );
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM products WHERE id = 'tenant-b-legacy-product'").get() as { c: number }).c, 1);
      assert.equal((db.prepare("SELECT sku FROM products WHERE id = 'tenant-b-legacy-product'").get() as { sku: string }).sku, 'TENANT-B-LEGACY');
    });

    db.prepare(`
      INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
      VALUES ('user:shared-legacy-id', 'shared_legacy', 'original-hash', 1, NULL, 0, 'active', '2026-01-04T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
      VALUES ('membership-tenant-b-shared', 'tenant-b', 'user:shared-legacy-id',
        'Shared legacy user', 'manager', 'Manager', 'active', '2026-01-04T00:00:00.000Z')
    `).run();
    const sharedIdentityPath = path.join(dir, 'warehouse-db-shared-identity.json');
    fs.writeFileSync(sharedIdentityPath, JSON.stringify({
      products: [{
        id: 'must-not-import-product', sku: 'MUST-NOT-IMPORT', name: 'Must not import',
        category: 'Legacy', pricesUsd: { stop: 1, partner: 1, wholesale: 1, retail: 1, site: 1 },
        warehouses: { msk: { stock: 1, transit: 0, reserve: 0 } },
      }],
      teamMembers: [{
        id: 'shared-legacy-id', name: 'Conflicting legacy identity', login: 'shared_legacy_replaced',
        role: 'manager', title: 'Manager', hasPassword: true, passwordHash: 'replacement-hash',
        isActive: true, createdAt: '2026-01-05T00:00:00.000Z',
      }],
    }), 'utf8');
    test('legacy import rejects a user ID already linked to another tenant without changing credentials or business rows', () => {
      assert.throws(
        () => importLegacyJsonIfPresent(db, sharedIdentityPath, 'tenant-legacy-default'),
        /Legacy import user identity belongs to another tenant or membership: user:shared-legacy-id/,
      );
      assert.deepEqual(db.prepare(
        'SELECT login, password_hash FROM users WHERE user_id = ?',
      ).get('user:shared-legacy-id'), { login: 'shared_legacy', password_hash: 'original-hash' });
      assert.equal((db.prepare(
        "SELECT COUNT(*) AS c FROM memberships WHERE membership_id = 'shared-legacy-id'",
      ).get() as { c: number }).c, 0);
      assert.equal((db.prepare(
        "SELECT COUNT(*) AS c FROM products WHERE id = 'must-not-import-product'",
      ).get() as { c: number }).c, 0);
    });

    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// 18b. W1-TENANT-DATA-01: populated pre-0010 database migration rehearsal
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-data-legacy-rehearsal-'));
  const dbPath = path.join(dir, 'legacy-populated.sqlite');
  const orphanDbPath = path.join(dir, 'legacy-orphan.sqlite');
  const orphanActorDbPath = path.join(dir, 'legacy-orphan-actor.sqlite');
  const backupPath = path.join(dir, 'legacy-pre-0010-backup.sqlite');
  const restoredPath = path.join(dir, 'legacy-restored-from-backup.sqlite');
  const legacy = new Database(dbPath);
  legacy.pragma('journal_mode = WAL');
  legacy.pragma('foreign_keys = ON');
  const tables = [
    'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
    'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
  ] as const;

  try {
    legacy.exec(`
      CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE tenants (
        tenant_id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE users (
        user_id TEXT PRIMARY KEY, login TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT,
        has_password INTEGER NOT NULL DEFAULT 0, pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL
      );
      CREATE TABLE memberships (
        membership_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL,
        display_name TEXT NOT NULL, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL, created_at TEXT NOT NULL, deactivated_at TEXT,
        UNIQUE (tenant_id, user_id), UNIQUE (membership_id, user_id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
        FOREIGN KEY (user_id) REFERENCES users(user_id)
      );
      CREATE TABLE warehouses (
        id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );
      CREATE TABLE products (
        id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '',
        subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '',
        price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL,
        price_retail_usd REAL, price_site_usd REAL, is_archived INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL, min_stock INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE stock_levels (
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
        stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0,
        reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id)
      );
      CREATE TABLE transfers (
        id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
        sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL,
        to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL,
        created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT
      );
      CREATE TABLE reservations (
        id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
        sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL,
        quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL,
        created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL,
        action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL,
        warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT,
        quantity_delta REAL, details TEXT NOT NULL DEFAULT '', actor_id TEXT,
        impersonated_by TEXT, details_json TEXT
      );
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE fx_rates (
        id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL,
        rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL, effective_rate REAL,
        manual_override REAL, markup_percent REAL NOT NULL DEFAULT 0, actor_name TEXT
      );
      CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
      CREATE TABLE inbound_transit_review_items (
        id TEXT PRIMARY KEY, source_hash TEXT NOT NULL, source_file_name TEXT NOT NULL,
        source_row INTEGER NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        status TEXT NOT NULL DEFAULT 'requires_details'
          CHECK (status IN ('requires_details', 'converted_to_inbound_shipment', 'closed_without_shipment')),
        sender TEXT, destination_warehouse_id TEXT REFERENCES warehouses(id),
        shipment_date TEXT, expected_arrival_date TEXT, converted_shipment_id TEXT,
        closure_reason TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE(source_hash, source_row)
      );
      INSERT INTO tenants VALUES ('tenant-legacy-default', 'Legacy tenant', 'active', '2026-01-01T00:00:00.000Z');
      INSERT INTO users VALUES ('user:legacy-member-1', 'legacy_member_1', NULL, 0, NULL, 0, 'active', '2026-01-01T00:00:00.000Z');
      INSERT INTO memberships VALUES ('legacy-member-1', 'tenant-legacy-default', 'user:legacy-member-1',
        'Legacy member', 'manager', 'Manager', 'active', '2026-01-01T00:00:00.000Z', NULL);
      INSERT INTO warehouses VALUES
        ('legacy-wh-a', 'LEG-A', 'Legacy City A', 'A', 'Address A', 1, 1, '2026-01-01T00:00:00.000Z'),
        ('legacy-wh-b', 'LEG-B', 'Legacy City B', 'B', 'Address B', 1, 2, '2026-01-01T00:00:00.000Z');
      INSERT INTO products VALUES
        ('legacy-product-1', 'LEGACY-SKU-1', 'Legacy product (archived)', 'Optics', 'SFP', '10G',
          10.25, 11.5, 12.75, 14.0, 15.25, 1, 7, '2026-01-02T03:04:05.000Z', 3),
        ('legacy-product-2', 'LEGACY-SKU-1', 'Legacy active duplicate SKU', 'Optics', 'SFP', '10G',
          20.25, 21.5, 22.75, 24.0, 25.25, 0, 2, '2026-01-02T04:04:05.000Z', 1);
      INSERT INTO stock_levels VALUES ('legacy-product-1', 'legacy-wh-a', 17, 4, 2);
      INSERT INTO transfers VALUES
        ('legacy-transfer-1', 'MOV-0007', 'legacy-product-1', 'LEGACY-SKU-1', 'Legacy product',
          'legacy-wh-a', 'legacy-wh-b', 4, 'in_transit', 'Preserve transfer comment',
          'Legacy transfer actor snapshot', 'manager', '2026-01-03T00:00:00.000Z', NULL, NULL);
      INSERT INTO reservations VALUES
        ('legacy-reservation-1', 'RES-0009', 'legacy-product-1', 'LEGACY-SKU-1', 'Legacy product',
          'legacy-wh-a', 2, 'Synthetic client', 'wholesale', 'Preserve reservation comment',
          'active', 'Legacy reservation actor snapshot', 'manager', '2026-01-04T00:00:00.000Z',
          '2026-01-04T01:00:00.000Z');
      INSERT INTO ledger
        (id, entry_uid, ts, action, actor_name, actor_role, warehouse_id, target_warehouse_id,
         product_id, sku, quantity_delta, details, actor_id, impersonated_by, details_json)
      VALUES
        (71, 'legacy-ledger-71', '2026-01-05T00:00:00.000Z', 'stock_in', 'Legacy actor snapshot',
         'manager', 'legacy-wh-a', 'legacy-wh-b', 'legacy-product-1', 'LEGACY-SKU-1',
         17, 'Preserve ledger snapshot', 'legacy-member-1', 'Legacy director snapshot',
         '{"source":"migration-fixture","immutable":true}');
      INSERT INTO settings VALUES ('fx', '{"usdToRub":91.25,"source":"legacy-fixture"}');
      INSERT INTO fx_rates
        (id, cbr_rate, source, rate_date, fetched_at, effective_rate, manual_override, markup_percent, actor_name)
      VALUES
        (81, 91.25, 'legacy-fixture', '2026-01-05', '2026-01-05T00:00:00.000Z',
         92.5, 90.0, 1.5, 'Legacy FX actor');
      INSERT INTO sequences VALUES ('transfer', 107), ('reserve', 209);
      INSERT INTO inbound_transit_review_items
        (id, source_hash, source_file_name, source_row, sku, product_name, quantity, status,
         sender, destination_warehouse_id, shipment_date, expected_arrival_date,
         converted_shipment_id, closure_reason, created_at, updated_at)
      VALUES
        ('legacy-inbound-1', 'sha256-legacy-1', 'legacy.csv', 12, 'LEGACY-SKU-1',
         'Legacy product', 6, 'requires_details', 'Synthetic supplier', 'legacy-wh-b',
         '2026-01-06', '2026-01-10', NULL, NULL,
         '2026-01-06T00:00:00.000Z', '2026-01-06T01:00:00.000Z');
      -- Simulate previously deleted rows: migration must not lower these AUTOINCREMENT counters.
      UPDATE sqlite_sequence SET seq = 171 WHERE name = 'ledger';
      UPDATE sqlite_sequence SET seq = 181 WHERE name = 'fx_rates';
    `);
    legacy.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(
      '0001_init', '2026-01-01T00:00:00.000Z',
    );
    for (const id of [
      '0002_auth_and_min_stock', '0003_fx_history_and_indexes', '0004_audit_enhancements',
      '0005_persistent_login_rate_limits', '0006_login_rate_limit_reservations',
      '0007_session_cleanup_indexes', '0008_inbound_transit_review_registry',
      '0009_tenant_identity_foundation',
    ]) {
      legacy.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(id, '2026-01-01T00:00:00.000Z');
    }

    const beforeColumns = Object.fromEntries(tables.map((table) => [
      table,
      (legacy.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name),
    ])) as Record<(typeof tables)[number], string[]>;
    const readRows = (db: ReturnType<typeof openDatabase>, table: (typeof tables)[number], columns: string[]) =>
      db.prepare(`SELECT ${columns.map((column) => `"${column}"`).join(', ')} FROM "${table}" ORDER BY rowid`).all();
    const beforeRows = Object.fromEntries(tables.map((table) => [table, readRows(legacy, table, beforeColumns[table])]));
    // Rehearse the §5.21 recovery point: checkpoint WAL, close the disposable DB, and capture a byte-verified backup.
    const checkpointResult = legacy.pragma('wal_checkpoint(TRUNCATE)') as Array<{ busy: number; log: number; checkpointed: number }>;
    assert.equal(checkpointResult[0]?.busy ?? 0, 0, 'WAL checkpoint completes before backup');
    legacy.close();
    fs.copyFileSync(dbPath, backupPath);
    const backupSha256 = createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex');

    // Clone the populated pre-0010 fixture and introduce one orphan with FK enforcement disabled.
    fs.copyFileSync(dbPath, orphanDbPath);
    const orphanDb = new Database(orphanDbPath);
    orphanDb.pragma('foreign_keys = OFF');
    orphanDb.prepare(
      'INSERT INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?)',
    ).run('missing-product', 'legacy-wh-a', 1, 0, 0);
    const orphanRowsBefore = orphanDb.prepare(
      'SELECT product_id, warehouse_id, stock, transit, reserve FROM stock_levels ORDER BY product_id',
    ).all();
    orphanDb.close();

    fs.copyFileSync(dbPath, orphanActorDbPath);
    const orphanActorDb = new Database(orphanActorDbPath);
    orphanActorDb.prepare("UPDATE ledger SET actor_id = 'missing-membership' WHERE id = 71").run();
    const actorRowsBefore = orphanActorDb.prepare(
      'SELECT id, actor_id, actor_name, impersonated_by FROM ledger ORDER BY id',
    ).all();
    orphanActorDb.close();

    test('migration 0010 fails closed and preserves the populated legacy database on orphan references', () => {
      assert.throws(
        () => openDatabase(orphanDbPath),
        /0010 preflight failed: orphan stock_levels product\/warehouse reference/,
      );
      const afterFailure = new Database(orphanDbPath);
      try {
        const productColumns = afterFailure.pragma('table_info(products)') as Array<{ name: string }>;
        assert.ok(!productColumns.some((column) => column.name === 'tenant_id'),
          'legacy schema remains unchanged after preflight rejection');
        assert.deepEqual(afterFailure.prepare(
          'SELECT product_id, warehouse_id, stock, transit, reserve FROM stock_levels ORDER BY product_id',
        ).all(), orphanRowsBefore, 'valid and orphan rows remain untouched');
        assert.equal((afterFailure.prepare(
          "SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'",
        ).get() as { c: number }).c, 0, 'failed migration marker is not committed');
      } finally {
        afterFailure.close();
      }
    });

    test('migration 0010 rejects unclassified canonical actor IDs without rewriting snapshots', () => {
      assert.throws(
        () => openDatabase(orphanActorDbPath),
        /0010 preflight failed: unclassified ledger actor_id membership reference/,
      );
      const afterFailure = new Database(orphanActorDbPath);
      try {
        assert.deepEqual(afterFailure.prepare(
          'SELECT id, actor_id, actor_name, impersonated_by FROM ledger ORDER BY id',
        ).all(), actorRowsBefore);
        assert.ok(!(afterFailure.pragma('table_info(products)') as Array<{ name: string }>).some((column) => column.name === 'tenant_id'));
        assert.equal((afterFailure.prepare(
          "SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'",
        ).get() as { c: number }).c, 0);
      } finally {
        afterFailure.close();
      }
    });

    const skuWarnings: string[] = [];
    const originalWarn = console.warn;
    let migrated: ReturnType<typeof openDatabase>;
    console.warn = (...args: unknown[]) => { skuWarnings.push(args.map(String).join(' ')); };
    try {
      migrated = openDatabase(dbPath);
    } finally {
      console.warn = originalWarn;
    }
    try {
      test('migration 0010 rehearses a populated legacy schema and preserves every business column', () => {
        for (const table of tables) {
          const columns = beforeColumns[table];
          const afterColumns = (migrated.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name);
          assert.ok(afterColumns.includes('tenant_id'), `${table} has tenant_id`);
          const afterRows = readRows(migrated, table, columns);
          assert.deepEqual(afterRows, beforeRows[table], `${table} values, IDs and snapshots are preserved`);
          assert.equal(
            (migrated.prepare(`SELECT COUNT(*) AS c FROM "${table}" WHERE tenant_id = ?`).get('tenant-legacy-default') as { c: number }).c,
            beforeRows[table].length,
            `${table} rows are backfilled exactly once`,
          );
        }
        assert.equal((migrated.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
        assert.equal((migrated.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
        assert.ok(skuWarnings.some((warning) => warning.includes('1 duplicate SKU group(s)')),
          'preflight inventories duplicate SKUs without applying a unique constraint');
        assert.equal((migrated.prepare("SELECT COUNT(*) AS c FROM products WHERE tenant_id = ? AND sku = ?")
          .get('tenant-legacy-default', 'LEGACY-SKU-1') as { c: number }).c, 2,
          'active and archived duplicate SKU rows are preserved');
        const productIndexes = migrated.pragma('index_list(products)') as Array<{ name: string; unique: number }>;
        assert.equal(productIndexes.find((index) => index.name === 'idx_products_tenant_sku')?.unique, 0,
          'tenant SKU index remains non-unique pending explicit product-identity decision');
        assert.throws(() => migrated.prepare(`
          INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, actor_id)
          VALUES ('tenant-legacy-default', 'unknown-actor-ledger', '2026-01-06T00:00:00.000Z',
            'stock_in', 'Unknown actor snapshot', 'manager', 'missing-membership')
        `).run(), /FOREIGN KEY constraint failed/, 'ledger actor_id must reference a canonical membership');
        assert.equal((migrated.prepare("SELECT COUNT(*) AS c FROM ledger WHERE entry_uid = 'unknown-actor-ledger'").get() as { c: number }).c, 0);
        assert.deepEqual(migrated.pragma('foreign_key_check'), []);
        assert.deepEqual(migrated.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      });

      test('§5.21 WAL-checkpoint backup restores a populated pre-migration database for a clean rehearsal', () => {
        assert.equal(
          createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex'),
          backupSha256,
          'captured backup checksum remains stable',
        );
        fs.copyFileSync(backupPath, restoredPath);
        const restored = openDatabase(restoredPath);
        try {
          for (const table of tables) {
            assert.deepEqual(readRows(restored, table, beforeColumns[table]), beforeRows[table],
              `${table} values, IDs and snapshots survive backup restore and migration`);
            assert.equal(
              (restored.prepare(`SELECT COUNT(*) AS c FROM "${table}" WHERE tenant_id = ?`)
                .get('tenant-legacy-default') as { c: number }).c,
              beforeRows[table].length,
              `${table} rows are backfilled exactly once after restore`,
            );
          }
          assert.equal((restored.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
          assert.equal((restored.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
          assert.deepEqual(restored.pragma('foreign_key_check'), []);
          assert.deepEqual(restored.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
        } finally {
          restored.close();
        }
      });

      test('migration 0010 is a no-op on a second open of the migrated populated database', () => {
        const before = Object.fromEntries(tables.map((table) => [table, readRows(migrated, table, beforeColumns[table])]));
        assert.equal(
          (migrated.prepare("SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'").get() as { c: number }).c,
          1,
        );
        migrated.close();
        const reopened = openDatabase(dbPath);
        try {
          for (const table of tables) {
            assert.deepEqual(readRows(reopened, table, beforeColumns[table]), before[table], `${table} unchanged after repeat open`);
          }
          assert.equal((reopened.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
          assert.equal((reopened.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
          assert.deepEqual(reopened.pragma('foreign_key_check'), []);
          assert.deepEqual(reopened.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
        } finally {
          reopened.close();
        }
      });
    } finally {
      try { migrated.close(); } catch { /* closed before idempotency reopen */ }
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } finally {
    try { legacy.close(); } catch { /* closed after pre-migration snapshot */ }
  }
}

// 19. W1-TENANT-DATA-01: tenant-owned schema, preservation and composite-reference isolation
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-data-0010-'));
  const dbPath = path.join(dir, 'tenant-data.sqlite');
  const store = new WarehouseStore(dbPath);
  const product = seedProduct(store, 'TENANT-A-PRODUCT', { msk: 7, spb: 2, rov: 0 });
  store.close();

  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  try {
    test('migration 0010 backfills existing business rows to the bootstrap tenant', () => {
      for (const table of [
        'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
        'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
      ]) {
        const columns = db.pragma(`table_info(${table})`) as Array<{ name: string }>;
        assert.ok(columns.some((column) => column.name === 'tenant_id'), `${table} has tenant_id`);
        const foreignTenant = db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE tenant_id <> 'tenant-legacy-default'`).get() as { c: number };
        assert.equal(foreignTenant.c, 0, `${table} backfill uses the bootstrap tenant`);
      }
      const persisted = db.prepare('SELECT id, sku FROM products WHERE id = ?').get(product.id) as { id: string; sku: string };
      assert.deepEqual(persisted, { id: product.id, sku: 'TENANT-A-PRODUCT' });
      assert.deepEqual(db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', product.id, 'msk'), { stock: 7, transit: 0, reserve: 0 });
    });

    test('composite product and warehouse foreign keys reject cross-tenant stock references', () => {
      db.prepare(`INSERT INTO tenants (tenant_id, name, status, created_at)
        VALUES ('tenant-b', 'Synthetic tenant B', 'active', '2026-01-01T00:00:00.000Z')`).run();
      db.prepare(`INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
        VALUES ('warehouse-b', 'tenant-b', 'TEN-B', 'Test city', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')`).run();
      db.prepare(`INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        is_archived, version, updated_at, min_stock)
        VALUES ('product-b', 'tenant-b', 'TEN-B-SKU', 'Tenant B product', '', '', '', 0, 1,
          '2026-01-01T00:00:00.000Z', 0)`).run();

      assert.throws(() => db.prepare(`
        INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
        VALUES ('tenant-b', ?, 'warehouse-b', 1, 0, 0)
      `).run(product.id), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.prepare(`
        INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
        VALUES ('tenant-b', 'product-b', 'msk', 1, 0, 0)
      `).run(), /FOREIGN KEY constraint failed/);
    });

    test('composite document foreign keys reject cross-tenant transfer and reservation links', () => {
      assert.throws(() => db.prepare(`
        INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name,
          from_warehouse_id, to_warehouse_id, quantity, status, comment, created_by,
          created_by_role, created_at)
        VALUES ('transfer-cross', 'tenant-b', 'MOV-B-1', ?, 'X', 'X',
          'warehouse-b', 'warehouse-b', 1, 'in_transit', '', 'actor-b', 'manager',
          '2026-01-01T00:00:00.000Z')
      `).run(product.id), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.prepare(`
        INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name,
          warehouse_id, quantity, client_name, price_tier, comment, status, created_by,
          created_by_role, created_at, updated_at)
        VALUES ('reservation-cross', 'tenant-b', 'RES-B-1', ?, 'X', 'X',
          'warehouse-b', 1, 'Client', 'wholesale', '', 'active', 'actor-b', 'manager',
          '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
      `).run(product.id), /FOREIGN KEY constraint failed/);
    });

    test('migration is idempotent and preserves tenant A rows after reopen', () => {
      const before = {
        products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
        stock: (db.prepare('SELECT COUNT(*) AS c FROM stock_levels').get() as { c: number }).c,
        ledger: (db.prepare('SELECT COUNT(*) AS c FROM ledger').get() as { c: number }).c,
      };
      assert.deepEqual(db.pragma('foreign_key_check'), []);
      assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'").get() as { c: number }).c, 1);
      db.close();

      const reopened = openDatabase(dbPath);
      try {
        assert.deepEqual({
          products: (reopened.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
          stock: (reopened.prepare('SELECT COUNT(*) AS c FROM stock_levels').get() as { c: number }).c,
          ledger: (reopened.prepare('SELECT COUNT(*) AS c FROM ledger').get() as { c: number }).c,
        }, before);
        assert.equal((reopened.prepare('SELECT COUNT(*) AS c FROM products WHERE id = ? AND tenant_id = ?').get(product.id, 'tenant-legacy-default') as { c: number }).c, 1);
      } finally {
        reopened.close();
      }
    });
  } finally {
    try { db.close(); } catch { /* closed in the idempotency assertion */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// 20. W1-TENANT-DATA-01: store read/write scope follows verified async request tenant
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-store-scope-'));
  const dbPath = path.join(dir, 'tenant-scope.sqlite');
  const store = new WarehouseStore(dbPath);
  const productA = seedProduct(store, 'TENANT-A-STORE-SCOPE', { msk: 5, spb: 0, rov: 0 });
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  try {
    db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES ('tenant-b', 'Tenant B', 'active', '2026-01-01T00:00:00.000Z')").run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-b', 'tenant-b', 'TEN-B', 'Tenant B city', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        is_archived, version, updated_at, min_stock)
      VALUES ('product-b', 'tenant-b', 'TENANT-B-STORE-SCOPE', 'Tenant B product', '', '', '', 0, 1,
        '2026-01-01T00:00:00.000Z', 0)
    `).run();
    db.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-b', 'warehouse-b', 9, 0, 0)
    `).run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-b2', 'tenant-b', 'TEN-B2', 'Tenant B city 2', 'B2', '', 1, 1, '2026-01-01T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-b', 'warehouse-b2', 0, 0, 0)
    `).run();
    db.prepare("INSERT INTO settings (tenant_id, key, value) VALUES ('tenant-b', 'fx', ?)")
      .run(JSON.stringify({
        usdToRub: 98.5, cbrRate: 98.5, markupPercent: 0, manualOverride: null,
        source: 'Synthetic tenant B', updatedAt: '2026-01-01T00:00:00.000Z', cbrDate: '2026-01-01',
      }));
    db.prepare("INSERT INTO sequences (tenant_id, name, value) VALUES ('tenant-b', 'transfer', 100), ('tenant-b', 'reserve', 500)").run();
    db.prepare(`
      INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, warehouse_id,
        product_id, sku, quantity_delta, details)
      VALUES ('tenant-b', 'ledger-tenant-b', '2026-01-01T00:00:00.000Z', 'stock_in',
        'Tenant B actor', 'manager', 'warehouse-b', 'product-b', 'TENANT-B-STORE-SCOPE', 9, 'B only')
    `).run();
    db.prepare(`
      INSERT INTO inbound_transit_review_items
        (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity,
         status, sender, destination_warehouse_id, created_at, updated_at)
      VALUES
        ('inbound-a', 'tenant-legacy-default', 'hash-a', 'a.csv', 1, 'A-SKU', 'A item', 2,
         'requires_details', 'Supplier A', 'msk', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
        ('inbound-b', 'tenant-b', 'hash-b', 'b.csv', 1, 'B-SKU', 'B item', 3,
         'requires_details', 'Supplier B', 'warehouse-b', '2026-01-03T00:00:00.000Z', '2026-01-03T00:00:00.000Z')
    `).run();

    test('snapshot, catalogue, warehouses and ledger are isolated by the bound tenant', () => {
      const aSnapshot = runWithTenantScope('tenant-legacy-default', () => store.getSnapshot());
      const bSnapshot = runWithTenantScope('tenant-b', () => store.getSnapshot());
      assert.ok(aSnapshot.products.some((p) => p.id === productA.id));
      assert.ok(!aSnapshot.products.some((p) => p.id === 'product-b'));
      assert.deepEqual(bSnapshot.products.map((p) => p.id), ['product-b']);
      assert.deepEqual(bSnapshot.warehouses.map((w) => w.id), ['warehouse-b', 'warehouse-b2']);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryProductsPaginated({ search: 'TENANT-A-STORE-SCOPE' })).total, 0);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryLedgerPaginated({ search: 'B only' })).total, 1);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryLedgerPaginated({ search: 'Руководитель' })).total, 0);
    });

    test('foreign product IDs fail closed and cannot change another tenant stock', () => {
      const before = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', productA.id, 'msk');
      assert.throws(() => runWithTenantScope('tenant-b', () => store.adjustStock({
        productId: productA.id,
        warehouseId: 'msk',
        mode: 'in',
        quantity: 4,
        comment: 'cross tenant attempt',
        ...ACTOR,
      })), HttpError);
      const after = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', productA.id, 'msk');
      assert.deepEqual(after, before);
    });

    test('tenant-local company profile and FX history do not cross tenant boundaries', () => {
      runWithTenantScope('tenant-legacy-default', () => store.updateCompanyProfile({ name: 'Tenant A Ltd', inn: '7701234567' }));
      assert.equal(runWithTenantScope('tenant-b', () => store.getCompanyProfile()).name, '');
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getCompanyProfile()).name, 'Tenant A Ltd');
      assert.equal(runWithTenantScope('tenant-b', () => store.getFxHistory()).length, 0);
    });

    test('reservations, transfers, document sequences and FX settings stay tenant-local', () => {
      const sequenceValue = (tenantId: string, name: string) =>
        (db.prepare('SELECT value FROM sequences WHERE tenant_id = ? AND name = ?').get(tenantId, name) as { value: number }).value;
      const aReserveBefore = sequenceValue('tenant-legacy-default', 'reserve');
      const bReserveBefore = sequenceValue('tenant-b', 'reserve');
      const aTransferBefore = sequenceValue('tenant-legacy-default', 'transfer');
      const bTransferSeqBefore = sequenceValue('tenant-b', 'transfer');

      const reserveA = runWithTenantScope('tenant-legacy-default', () => store.createReserve({
        productId: productA.id, warehouseId: 'msk', quantity: 1, clientName: 'A client',
        priceTier: 'wholesale', comment: 'A reservation', ...ACTOR,
      }));
      const reserveB = runWithTenantScope('tenant-b', () => store.createReserve({
        productId: 'product-b', warehouseId: 'warehouse-b', quantity: 1, clientName: 'B client',
        priceTier: 'wholesale', comment: 'B reservation', ...ACTOR,
      }));
      const transferA = runWithTenantScope('tenant-legacy-default', () => store.createTransfer({
        productId: productA.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1,
        comment: 'A transfer', ...ACTOR,
      }));
      const transferB = runWithTenantScope('tenant-b', () => store.createTransfer({
        productId: 'product-b', fromWarehouse: 'warehouse-b', toWarehouse: 'warehouse-b2',
        quantity: 1, comment: 'B transfer', ...ACTOR,
      }));

      assert.equal(sequenceValue('tenant-legacy-default', 'reserve'), aReserveBefore + 1);
      assert.equal(sequenceValue('tenant-b', 'reserve'), bReserveBefore + 1);
      assert.equal(sequenceValue('tenant-legacy-default', 'transfer'), aTransferBefore + 1);
      assert.equal(sequenceValue('tenant-b', 'transfer'), bTransferSeqBefore + 1);
      assert.match(reserveB.number, /^RES-501$/);
      assert.match(transferB.number, /^MOV-101$/);

      const aSnapshot = runWithTenantScope('tenant-legacy-default', () => store.getSnapshot());
      const bSnapshot = runWithTenantScope('tenant-b', () => store.getSnapshot());
      assert.deepEqual(aSnapshot.reservations.map((item) => item.id), [reserveA.id]);
      assert.deepEqual(bSnapshot.reservations.map((item) => item.id), [reserveB.id]);
      assert.deepEqual(aSnapshot.transfers.map((item) => item.id), [transferA.id]);
      assert.deepEqual(bSnapshot.transfers.map((item) => item.id), [transferB.id]);

      const bStockBefore = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-b', 'product-b', 'warehouse-b');
      const bReservationBefore = db.prepare('SELECT status FROM reservations WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', reserveB.id);
      const bTransferBefore = db.prepare('SELECT status FROM transfers WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', transferB.id);
      const bLedgerBefore = (db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c;

      assert.throws(() => runWithTenantScope('tenant-legacy-default', () => store.releaseReserve({
        reservationId: reserveB.id, ...ACTOR,
      })), (error) => error instanceof HttpError && error.status === 404);
      assert.throws(() => runWithTenantScope('tenant-legacy-default', () => store.receiveTransfer({
        transferId: transferB.id, ...ACTOR,
      })), (error) => error instanceof HttpError && error.status === 404);
      assert.deepEqual(db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-b', 'product-b', 'warehouse-b'), bStockBefore);
      assert.deepEqual(db.prepare('SELECT status FROM reservations WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', reserveB.id), bReservationBefore);
      assert.deepEqual(db.prepare('SELECT status FROM transfers WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', transferB.id), bTransferBefore);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c, bLedgerBefore);
    });

    test('FX history and inbound review rows remain isolated by tenant', () => {
      runWithTenantScope('tenant-legacy-default', () => store.updateFxSettings({
        manualOverride: 91, markupPercent: 0, ...ACTOR,
      }));
      runWithTenantScope('tenant-b', () => store.updateFxSettings({
        manualOverride: 99, markupPercent: 0, ...ACTOR,
      }));
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getSnapshot().fx.manualOverride), 91);
      assert.equal(runWithTenantScope('tenant-b', () => store.getSnapshot().fx.manualOverride), 99);
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getFxHistory()).length, 1);
      assert.equal(runWithTenantScope('tenant-b', () => store.getFxHistory()).length, 1);
      assert.deepEqual(runWithTenantScope('tenant-legacy-default', () => store.listInboundTransitReviewItems()).map((item) => item.id), ['inbound-a']);
      assert.deepEqual(runWithTenantScope('tenant-b', () => store.listInboundTransitReviewItems()).map((item) => item.id), ['inbound-b']);
    });

    const tenantBLedgerCountBeforeCsv = (db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b' AND product_id = 'product-b'").get() as { c: number }).c;
    const tenantBCatalogue = runWithTenantScope('tenant-b', () => store.getProducts());
    const tenantBWarehouses = runWithTenantScope('tenant-b', () => store.listWarehouses().filter((w) => w.isActive));
    const tenantBCsv = serializeCatalogCsv(tenantBCatalogue, tenantBWarehouses);
    runWithTenantScope('tenant-b', () => store.importCsv({
      csvText: tenantBCsv,
      mode: 'replace_all',
      requireWarehouseColumns: true,
      ...ACTOR,
    }));
    test('CSV import replace-all changes only the active tenant and preserves other tenant catalogue', () => {
      assert.ok(runWithTenantScope('tenant-legacy-default', () => store.getProducts()).some((p) => p.id === productA.id));
      assert.deepEqual(runWithTenantScope('tenant-b', () => store.getProducts()).map((p) => p.sku), ['TENANT-B-STORE-SCOPE']);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b' AND product_id = 'product-b'").get() as { c: number }).c, tenantBLedgerCountBeforeCsv);
    });

    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
  } finally {
    db.close();
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

  // W1-WH-GRANTS-01: migration, lifecycle, offboarding and both-end transfer enforcement.
  {
    const { store, dbPath, cleanup } = makeStore();
    const product = seedProduct(store, 'GRANT-TRANSFER-1', { msk: 12, spb: 0, rov: 0 });
    const db = new Database(dbPath);
    db.pragma('foreign_keys = ON');
    try {
      test('migration 0011 creates tenant-bound warehouse grants and partial active uniqueness', () => {
        assert.ok(db.prepare("SELECT id FROM _migrations WHERE id = '0011_warehouse_grants'").get());
        assert.deepEqual(db.pragma('foreign_key_check'), []);
        const fks = db.pragma('foreign_key_list(warehouse_grants)') as Array<{ table: string; from: string; to: string }>;
        assert.ok(fks.some((fk) => fk.table === 'memberships' && fk.from === 'membership_id'));
        assert.ok(fks.some((fk) => fk.table === 'warehouses' && fk.from === 'warehouse_id'));
        const indexes = db.pragma('index_list(warehouse_grants)') as Array<{ name: string; unique: number; partial: number }>;
        assert.ok(indexes.some((index) => index.name === 'idx_warehouse_grants_one_active' && index.unique === 1 && index.partial === 1));
        assert.deepEqual(store.listWarehouseGrants('usr-storekeeper'), []);
      });
      const sourceGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Работа с исходным складом',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      test('Director can create an attributed active warehouse grant', () => {
        assert.equal(sourceGrant.grantedByMembershipId, 'usr-director');
        assert.equal(sourceGrant.revokedAt, null);
        assert.equal(sourceGrant.grantReason, 'Работа с исходным складом');
      });
      test('duplicate active grant is idempotent', () => {
        const duplicate = store.grantWarehouseAccess({
          membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Повторный запрос',
          actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
        });
        assert.equal(duplicate.grantId, sourceGrant.grantId);
      });
      test('Manager cannot administer warehouse grants', () => assert.throws(() => store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'rov', reason: 'forbidden',
        actorId: 'usr-manager-1', actorName: 'Менеджер', actorRole: 'manager',
      }), (error) => error instanceof HttpError && error.status === 403));
      const before = store.getProducts().find((item) => item.id === product.id)!;
      const ledgerBefore = store.getSnapshot().ledgerCount;
      test('source-only grant denies transfer before writes', () => {
        assert.throws(() => store.createTransfer({
          productId: product.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2,
          comment: 'source only', actorId: 'usr-storekeeper', actorName: 'Кладовщик', actorRole: 'storekeeper',
        }), (error) => error instanceof HttpError && error.status === 403);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, before.warehouses);
        assert.equal(store.getSnapshot().transfers.length, 0);
        assert.equal(store.getSnapshot().ledgerCount, ledgerBefore);
      });
      const dest = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Работа с целевым складом',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const transfer = store.createTransfer({
        productId: product.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 3,
        comment: 'grant-backed transfer', actorId: 'usr-storekeeper', actorName: 'Кладовщик',
        actorRole: 'storekeeper', membershipId: 'usr-storekeeper',
      });
      test('Warehousekeeper with both grants can dispatch', () => {
        assert.equal(transfer.status, 'in_transit');
        const after = store.getProducts().find((item) => item.id === product.id)!;
        assert.equal(after.warehouses.msk.stock, 9); assert.equal(after.warehouses.spb.transit, 3);
      });
      store.revokeWarehouseGrant({ grantId: dest.grantId, reason: 'Проверка отзыва перед приёмкой',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      const beforeDenied = store.getProducts().find((item) => item.id === product.id)!;
      test('revoked destination grant denies receipt with no side effects', () => {
        assert.throws(() => store.receiveTransfer({
          transferId: transfer.id, actorId: 'usr-storekeeper', actorName: 'Кладовщик',
          actorRole: 'storekeeper', membershipId: 'usr-storekeeper',
        }), (error) => error instanceof HttpError && error.status === 403);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, beforeDenied.warehouses);
        assert.equal(store.getSnapshot().transfers.find((item) => item.id === transfer.id)?.status, 'in_transit');
      });
      store.grantWarehouseAccess({ membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Повторное назначение',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      store.receiveTransfer({ transferId: transfer.id, actorId: 'usr-storekeeper', actorName: 'Кладовщик',
        actorRole: 'storekeeper', membershipId: 'usr-storekeeper' });
      test('Warehousekeeper with both active grants can receive', () => {
        const after = store.getProducts().find((item) => item.id === product.id)!;
        assert.equal(after.warehouses.spb.stock, 3); assert.equal(after.warehouses.spb.transit, 0);
      });
      test('instantReceive is rejected before stock mutation', () => {
        const beforeInstant = store.getProducts().find((item) => item.id === product.id)!;
        assert.throws(() => store.createTransfer({ productId: product.id, fromWarehouse: 'msk', toWarehouse: 'rov',
          quantity: 1, comment: 'instant', instantReceive: true, actorId: 'usr-director',
          actorName: 'Руководитель', actorRole: 'admin' }), (error) => error instanceof HttpError && error.status === 409);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, beforeInstant.warehouses);
      });
      store.grantWarehouseAccess({ membershipId: 'usr-storekeeper', warehouseId: 'rov', reason: 'Дополнительная зона',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      store.updateTeamMember({ memberId: 'usr-storekeeper', isActive: false, actorMemberId: 'usr-director',
        actorName: 'Руководитель', actorRole: 'admin' });
      const offboarded = store.listWarehouseGrants('usr-storekeeper');
      test('offboarding revokes grants and reactivation does not restore them', () => {
        assert.equal(offboarded.filter((g) => g.revokedAt === null).length, 0);
        const automaticallyRevoked = offboarded.filter((g) => g.revokeReason === 'Членство деактивировано');
        assert.ok(automaticallyRevoked.length >= 2);
        assert.ok(automaticallyRevoked.every((g) => g.revokedByMembershipId === 'usr-director'));
        store.updateTeamMember({ memberId: 'usr-storekeeper', isActive: true, actorMemberId: 'usr-director',
          actorName: 'Руководитель', actorRole: 'admin' });
        assert.equal(store.listWarehouseGrants('usr-storekeeper').filter((g) => g.revokedAt === null).length, 0);
      });
      test('Warehousekeeper reserve create/release/fulfil are denied at store boundary', () => {
        assert.throws(() => store.createReserve({ productId: product.id, warehouseId: 'msk', quantity: 1,
          clientName: 'X', priceTier: 'wholesale', comment: '', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
        assert.throws(() => store.releaseReserve({ reservationId: 'missing', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
        assert.throws(() => store.fulfillReserve({ reservationId: 'missing', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
      });
      test('grant and revoke events remain attributed in ledger', () => {
        const history = store.listWarehouseGrants('usr-storekeeper');
        assert.ok(history.length >= 4);
        const events = store.queryLedgerPaginated({ limit: 200 }).items.filter((entry) => entry.details.includes('назначение склада') || entry.details.includes('Назначен склад'));
        assert.ok(events.length >= 4); assert.ok(events.every((entry) => entry.actorId === 'usr-director'));
      });
    } finally { db.close(); store.close(); cleanup(); }
  }


  // W1-WH-PROJECTION-01: least-privilege read projection and grant-derived scope.
  {
    const { store, cleanup } = makeStore();
    try {
      const assignedProduct = seedProduct(store, 'WH-PROJECTION-ASSIGNED', { msk: 10, spb: 4, rov: 0 });
      seedProduct(store, 'WH-PROJECTION-UNASSIGNED', { msk: 0, spb: 0, rov: 7 });
      const sourceGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Projection source',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const destinationGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Projection destination',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const transfer = store.createTransfer({
        productId: assignedProduct.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2,
        comment: 'private transfer note', actorId: 'usr-storekeeper', membershipId: 'usr-storekeeper',
        actorName: 'Кладовщик', actorRole: 'storekeeper',
      });
      const reservation = store.createReserve({
        productId: assignedProduct.id, warehouseId: 'msk', quantity: 1, clientName: 'Private customer',
        priceTier: 'wholesale', comment: 'private reservation note',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const ledgerBeforeRead = store.getSnapshot().ledgerCount;
      const snapshot = store.getWarehousekeeperSnapshot('usr-storekeeper');
      test('Warehousekeeper projection is grant-scoped and excludes unassigned-only products', () => {
        assert.deepEqual(snapshot.warehouses.map((w) => w.id), ['msk', 'spb']);
        assert.deepEqual(snapshot.products.map((p) => p.id), [assignedProduct.id]);
        assert.deepEqual(Object.keys(snapshot.products[0].warehouses).sort(), ['msk', 'spb']);
        assert.ok(!('pricesUsd' in snapshot.products[0]));
        assert.ok(!('address' in snapshot.warehouses[0]));
        assert.ok(!('fx' in snapshot) && !('ledgerCount' in snapshot));
        assert.ok(!('teamMembers' in snapshot) && !('accountOptions' in snapshot));
      });
      test('Warehousekeeper transfer and reservation DTOs omit actor, customer and commercial fields', () => {
        assert.deepEqual(snapshot.transfers.map((t) => t.id), [transfer.id]);
        assert.ok(!('comment' in snapshot.transfers[0]) && !('createdBy' in snapshot.transfers[0]));
        assert.deepEqual(snapshot.reservations.map((r) => r.id), [reservation.id]);
        assert.ok(!('clientName' in snapshot.reservations[0]));
        assert.ok(!('priceTier' in snapshot.reservations[0]));
        assert.ok(!('comment' in snapshot.reservations[0]));
        assert.ok(!('createdBy' in snapshot.reservations[0]));
      });
      test('Warehousekeeper paginated product search and counts use assigned operational scope', () => {
        const hidden = store.queryWarehousekeeperProductsPaginated({
          search: 'WH-PROJECTION-UNASSIGNED', page: 1, limit: 10,
        }, 'usr-storekeeper');
        assert.equal(hidden.total, 0);
        const visible = store.queryWarehousekeeperProductsPaginated({
          search: 'WH-PROJECTION-ASSIGNED', page: 1, limit: 10,
        }, 'usr-storekeeper');
        assert.equal(visible.total, 1);
        assert.ok(!('pricesUsd' in visible.items[0]));
      });
      test('Warehousekeeper read projection has no database side effects', () => {
        store.getWarehousekeeperSnapshot('usr-storekeeper');
        store.listWarehousekeeperWarehouses('usr-storekeeper');
        store.queryWarehousekeeperProductsPaginated({}, 'usr-storekeeper');
        assert.equal(store.getSnapshot().ledgerCount, ledgerBeforeRead);
      });
      store.revokeWarehouseGrant({
        grantId: destinationGrant.grantId, reason: 'Destination revoked',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const afterRevoke = store.getWarehousekeeperSnapshot('usr-storekeeper');
      test('revoked destination grant removes warehouse and cross-warehouse transfer visibility', () => {
        assert.deepEqual(afterRevoke.warehouses.map((w) => w.id), ['msk']);
        assert.deepEqual(afterRevoke.transfers, []);
        assert.deepEqual(Object.keys(afterRevoke.products[0].warehouses), ['msk']);
      });
      store.revokeWarehouseGrant({
        grantId: sourceGrant.grantId, reason: 'Source revoked',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      test('no active grants yields an empty operational projection', () => {
        const empty = store.getWarehousekeeperSnapshot('usr-storekeeper');
        assert.deepEqual(empty.warehouses, []);
        assert.deepEqual(empty.products, []);
        assert.deepEqual(empty.transfers, []);
        assert.deepEqual(empty.reservations, []);
      });
      store.updateTeamMember({
        memberId: 'usr-storekeeper', isActive: false, actorMemberId: 'usr-director',
        actorName: 'Руководитель', actorRole: 'admin',
      });
      test('inactive membership cannot obtain the Warehousekeeper projection', () => {
        assert.throws(
          () => store.getWarehousekeeperSnapshot('usr-storekeeper'),
          (error) => error instanceof HttpError && error.status === 403,
        );
      });
    } finally { store.close(); cleanup(); }
  }


});

console.log(`\nВсе тесты пройдены: ${passed}`);


));
  });
  const largeProducts = Array.from({ length: 10_001 }, (_, index) => ({
    id: 'large-' + index, sku: 'LARGE-' + index, name: 'Large product ' + index,
    category: 'Test', subgroup: '', subcategory: '', minStock: 0,
    pricesUsd: { stop: null, partner: null, wholesale: null, retail: null, site: null },
    warehouses: { msk: { stock: 1, transit: 0, reserve: 0 } }, updatedAt: '2026-01-01T00:00:00.000Z',
  }));
  const largeCsv = serializeCatalogCsv(largeProducts as any, [activeWh[0]]);
  test('CSV serializer emits every row in a dataset larger than 10,000 rows', () => {
    assert.equal(parseCsvRows(largeCsv).length, 10_002);
  });

  const summaryCsv = [
    'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв',
    'SUM-1,"Сводная позиция",10,12,15,20,22,10,0,0',
  ].join('\r\n');

  const preview = store.previewCsvImport({ csvText: exportedCsv });

  test('предпросмотр экспортированного CSV распознаёт колонки всех активных складов', () => {
    assert.equal(preview.hasWarehouseColumns, true);
    assert.equal(preview.detectedWarehouses.length, 3);
    assert.equal(preview.totalRows, 3);
    assert.equal(preview.matchedExisting, 3);
    assert.equal(preview.newProducts, 0);
    assert.equal(preview.totalStockUnits, 17 + 3 + 9 + 12 + 1);
  });
  test('строгая проверка принимает файл с отдельными колонками всех складов', () => {
    assert.deepEqual(validateWarehouseStockColumns(exportedCsv, activeWh), []);
    assert.doesNotThrow(() => store.previewCsvImport({ csvText: exportedCsv, requireWarehouseColumns: true }));
  });

  test('строгая проверка отклоняет сводный остаток без складской разбивки', () => {
    assert.ok(validateWarehouseStockColumns(summaryCsv, activeWh).some((message) => message.includes('отсутствует обязательная колонка')));
    assert.throws(
      () => store.previewCsvImport({ csvText: summaryCsv, requireWarehouseColumns: true }),
      (error) => error instanceof HttpError && error.status === 400,
    );
  });
  test('строгий импорт отклоняет общий остаток до изменения каталога', () => {
    const beforeSkus = store.getProducts().map((product) => product.sku);
    assert.throws(
      () => store.importCsv({
        csvText: summaryCsv,
        mode: 'replace_all',
        requireWarehouseColumns: true,
        ...ACTOR,
      }),
      (error) => error instanceof HttpError && error.status === 400,
    );
    assert.deepEqual(store.getProducts().map((product) => product.sku), beforeSkus);
  });

  test('строгая проверка допускает строки-разделы каталога без SKU', () => {
    const sectionCsv = [
      'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Москва (Склад),Санкт-Петербург (Склад),Ростов-на-Дону (Склад)',
      ',"Трансиверы",,,,,,,,',
      'SECTION-1,"Тестовая позиция",1,2,3,4,5,2,3,4',
    ].join('\r\n');
    assert.deepEqual(validateWarehouseStockColumns(sectionCsv, activeWh), []);
  });


  test('строгая проверка требует числовое значение в каждой складской ячейке', () => {
    const incompleteCsv = exportedCsv.replace('17,3,9', '17,,9');
    assert.ok(validateWarehouseStockColumns(incompleteCsv, activeWh).some((message) => message.includes('укажите целое неотрицательное количество')));
  });


  store.importCsv({
    csvText: exportedCsv,
    mode: 'replace_all',
    ...ACTOR,
  });

  test('round-trip экспорт → импорт replace_all сохраняет точные остатки по каждому складу', () => {
    const after = store.getProducts();
    const rt1 = after.find((p) => p.sku === 'RT-1')!;
    const rt2 = after.find((p) => p.sku === 'RT-2')!;
    assert.equal(rt1.warehouses.msk.stock, 17);
    assert.equal(rt1.warehouses.spb.stock, 3);
    assert.equal(rt1.warehouses.rov.stock, 9);
    assert.equal(rt2.warehouses.msk.stock, 0);
    assert.equal(rt2.warehouses.spb.stock, 12);
    assert.equal(rt2.warehouses.rov.stock, 1);
  });

  const summaryPreview = store.previewCsvImport({ csvText: summaryCsv });
  test('сводный CSV без колонок складов помечается hasWarehouseColumns = false', () => {
    assert.equal(summaryPreview.hasWarehouseColumns, false);
    assert.deepEqual(summaryPreview.detectedWarehouses, []);
    assert.equal(summaryPreview.totalStockUnits, 10);
  });

  store.importCsv({
    csvText: summaryCsv,
    mode: 'replace_all',
    distribution: 'single_warehouse',
    targetWarehouseId: 'spb',
    ...ACTOR,
  });
  test('стратегия single_warehouse зачисляет весь остаток на выбранный склад без деления', () => {
    const p = store.getProducts().find((x) => x.sku === 'SUM-1')!;
    assert.equal(p.warehouses.msk.stock, 0);
    assert.equal(p.warehouses.spb.stock, 10);
    assert.equal(p.warehouses.rov.stock, 0);
  });

  store.importCsv({
    csvText: summaryCsv,
    mode: 'replace_all',
    distribution: 'equal',
    ...ACTOR,
  });
  test('стратегия equal распределяет остатки равномерно с сохранением суммы', () => {
    const p = store.getProducts().find((x) => x.sku === 'SUM-1')!;
    assert.equal(p.warehouses.msk.stock, 4);
    assert.equal(p.warehouses.spb.stock, 3);
    assert.equal(p.warehouses.rov.stock, 3);
    assert.equal(p.warehouses.msk.stock + p.warehouses.spb.stock + p.warehouses.rov.stock, 10);
  });

  const ratioBundle = inspectAndParseCatalogCsv(summaryCsv, activeWh, {
    distribution: 'ratio_50_30_20',
  });
  test('явная стратегия ratio_50_30_20 делит 10 шт. как 5 / 3 / 2', () => {
    const w = ratioBundle.items[0].product.warehouses;
    assert.equal(w.msk.stock, 5);
    assert.equal(w.spb.stock, 3);
    assert.equal(w.rov.stock, 2);
  });

  cleanup();
}

// 14. Шаг 4: История курса USD/RUB и запись fx_update в журнал
{
  const { store, cleanup } = makeStore();
  const updated1 = store.updateFxSettings({
    manualOverride: 95.5,
    markupPercent: 2,
    ...ACTOR,
  });
  const updated2 = store.updateFxSettings({
    manualOverride: null,
    markupPercent: 5,
    ...ACTOR,
  });

  test('updateFxSettings сохраняет снимки истории в fx_rates и пишет fx_update в журнал', () => {
    assert.equal(updated1.usdToRub, 97.41);
    assert.ok(updated2.usdToRub > 0);
    const history = store.getFxHistory(10);
    assert.ok(history.length >= 2);
    assert.equal(history[0].manualOverride, null);
    assert.equal(history[0].markupPercent, 5);
    assert.equal(history[0].actorName, 'Тест');
    assert.equal(history[1].manualOverride, 95.5);
    assert.equal(history[1].markupPercent, 2);
    assert.equal(history[1].effectiveRate, 97.41);

    const ledgerFx = store.queryLedgerPaginated({ action: 'fx_update', page: 1, limit: 10 });
    assert.equal(ledgerFx.total, 2);
    assert.equal(ledgerFx.items[0].action, 'fx_update');
  });

  cleanup();
}

// 15. Шаг 4: Серверная пагинация и фильтрация каталога и журнала (SQLite LIMIT/OFFSET)
{
  const { store, cleanup } = makeStore();
  store.importCsv({
    csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-P,"База",1,2,3,4,5,0,0,0',
    mode: 'replace_all',
    ...ACTOR,
  });

  for (let i = 1; i <= 25; i += 1) {
    const p = store.createProduct({
      sku: `PAG-${String(i).padStart(2, '0')}`,
      name: i <= 5 ? `Дефицитный модуль ${i}` : `Обычный модуль ${i}`,
      category: i % 2 === 0 ? 'SFP+' : 'QSFP28 100G',
      subcategory: '',
      minStock: i <= 5 ? 10 : 0,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: i <= 5 ? 3 : 20, spb: 0, rov: 0 },
      ...ACTOR,
    });
    if (i <= 3) {
      store.adjustStock({
        productId: p.id,
        warehouseId: 'spb',
        mode: 'in',
        quantity: 2,
        comment: `пополнение-${i}`,
        ...ACTOR,
      });
    }
  }

  test('queryProductsPaginated корректно считает totalPages, поиск, категорию и дефицит', () => {
    const p1 = store.queryProductsPaginated({ page: 1, limit: 10 });
    assert.equal(p1.total, 26);
    assert.equal(p1.totalPages, 3);
    assert.equal(p1.items.length, 10);

    const p3 = store.queryProductsPaginated({ page: 3, limit: 10 });
    assert.equal(p3.page, 3);
    assert.equal(p3.items.length, 6);

    const deficit = store.queryProductsPaginated({ deficitOnly: true, limit: 20 });
    assert.equal(deficit.total, 5);
    assert.ok(deficit.items.every((x) => x.minStock > 0));

    const searchRes = store.queryProductsPaginated({ search: 'PAG-04', category: 'SFP+' });
    assert.equal(searchRes.total, 1);
    assert.equal(searchRes.items[0].sku, 'PAG-04');
  });

  test('queryLedgerPaginated фильтрует по действию, складу, поиску и режет страницы', () => {
    const allPage1 = store.queryLedgerPaginated({ page: 1, limit: 7 });
    assert.ok(allPage1.total >= 29);
    assert.equal(allPage1.items.length, 7);

    const spbIn = store.queryLedgerPaginated({
      action: 'stock_in',
      warehouseId: 'spb',
      search: 'пополнение-2',
    });
    assert.equal(spbIn.total, 1);
    assert.equal(spbIn.items[0].sku, 'PAG-02');
    assert.equal(spbIn.items[0].warehouseId, 'spb');
  });

  cleanup();
}

// 16. Шаг 4: Миграция существующей БД со схемы 0002 до 0003_fx_history_and_indexes
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0003-'));
  const dbPath = path.join(dir, 'legacy0002.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, min_stock INTEGER NOT NULL DEFAULT 0, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, password_hash TEXT, has_password INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, impersonated_by TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0002_auth_and_min_stock', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'director', 'admin', 'Директор', NULL, 0, 'hash', 1, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO fx_rates (cbr_rate, source, rate_date, fetched_at) VALUES (89.12, 'ЦБ РФ', '2026-01-01', '2026-01-01T10:00:00.000Z');
  `);
  rawDb.close();

  const migrated0003 = new WarehouseStore(dbPath);
  test('миграция 0003 добавляет поля истории курса и заполняет effective_rate для старых записей', () => {
    const history = migrated0003.getFxHistory(10);
    assert.equal(history.length, 1);
    assert.equal(history[0].cbrRate, 89.12);
    assert.equal(history[0].effectiveRate, 89.12);
    assert.equal(history[0].markupPercent, 0);
    assert.equal(history[0].manualOverride, null);
  });
  migrated0003.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 17. История изменений руководителя: детали Было -> Стало, просмотр профиля, фильтры и экспорт CSV
{
  const { store, cleanup } = makeStore();
  const prod = store.createProduct({
    sku: 'AUD-DIFF-1',
    name: 'Трансивер для аудита',
    category: 'SFP+',
    subcategory: '',
    minStock: 4,
    pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
    initialStock: { msk: 10, spb: 0, rov: 0 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  // Обновляем только minStock, Опт $ и Розница $ — остальные поля не должны попасть в diff
  store.updateProduct({
    productId: prod.id,
    minStock: 8,
    pricesUsd: { stop: 10, partner: 12, wholesale: 17.5, retail: 25, site: 22 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  test('updateProduct фиксирует структурированный diff Было -> Стало только по изменённым полям', () => {
    const res = store.queryLedgerPaginated({ action: 'price_update', search: 'AUD-DIFF-1' });
    assert.equal(res.total, 1);
    const changes = res.items[0].changes ?? [];
    assert.equal(changes.length, 3);
    assert.deepEqual(changes.map((c) => c.field), ['minStock', 'wholesale', 'retail']);
    assert.equal(changes[0].before, '4 шт.');
    assert.equal(changes[0].after, '8 шт.');
    assert.equal(changes[1].before, '$15.00');
    assert.equal(changes[1].after, '$17.50');
    assert.equal(changes[2].before, '$20.00');
    assert.equal(changes[2].after, '$25.00');
  });

  // Создаём резерв от имени Менеджера 1 в режиме просмотра профиля Руководителем
  store.createReserve({
    productId: prod.id,
    warehouseId: 'msk',
    quantity: 2,
    clientName: '=HYPERLINK("http://evil")',
    priceTier: 'wholesale',
    comment: '+тест-формула',
    actorId: 'usr-manager-1',
    actorName: 'Менеджер 1',
    actorRole: 'manager',
    impersonatedBy: 'usr-director',
  });

  test('impersonatedBy сохраняется как имя инициатора и скрывается при includeImpersonatedBy = false', () => {
    const adminView = store.queryLedgerPaginated({
      group: 'reserves',
      actor: 'usr-manager-1',
      includeImpersonatedBy: true,
    });
    assert.equal(adminView.total, 1);
    assert.equal(adminView.items[0].actorId, 'usr-manager-1');
    assert.equal(adminView.items[0].impersonatedBy, 'Руководитель');

    const managerView = store.queryLedgerPaginated({
      action: 'reserve_create',
      includeImpersonatedBy: false,
    });
    assert.equal(managerView.total, 1);
    assert.equal(managerView.items[0].impersonatedBy, undefined);
  });

  test('queryLedgerPaginated фильтрует по группам событий, сотруднику и диапазону дат', () => {
    const pricingGroup = store.queryLedgerPaginated({ group: 'pricing', search: 'AUD-DIFF-1' });
    assert.equal(pricingGroup.total, 2); // product_create + price_update

    const byName = store.queryLedgerPaginated({ actor: 'Менеджер 1' });
    assert.equal(byName.total, 1);
    assert.equal(byName.items[0].action, 'reserve_create');

    const today = new Date().toISOString().slice(0, 10);
    const inRange = store.queryLedgerPaginated({ dateFrom: today, dateTo: today });
    assert.ok(inRange.total >= 3);

    const pastRange = store.queryLedgerPaginated({ dateFrom: '2020-01-01', dateTo: '2020-01-31' });
    assert.equal(pastRange.total, 0);
  });

  test('getLedgerActors объединяет активных сотрудников и исторических акторов без дублей', () => {
    // Создаём историческую системную запись явно: импорт выше выполнялся от имени тестового пользователя.
    store.importCsv({
      csvText: 'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\nBASE-P,"База",1,2,3,4,5,0,0,0',
      mode: 'update_prices',
      actorName: 'Система',
      actorRole: 'admin',
    });
    const actors = store.getLedgerActors();
    assert.ok(actors.some((a) => a.id === 'usr-director' && a.isActive));
    assert.ok(actors.some((a) => a.id === 'usr-manager-1' && a.isActive));
    assert.ok(actors.some((a) => a.name === 'Система'));
    const directorMatches = actors.filter((a) => a.id === 'usr-director');
    assert.equal(directorMatches.length, 1);
  });

  test('exportLedgerCsv формирует отфильтрованный CSV с UTF-8 BOM, diff и защитой от формул', () => {
    const csvPrices = store.exportLedgerCsv({ group: 'pricing', search: 'AUD-DIFF-1' });
    assert.ok(csvPrices.startsWith('\uFEFF'));
    assert.ok(csvPrices.includes('Изменения (Было -> Стало)'));
    assert.ok(csvPrices.includes('Опт $: $15.00 -> $17.50'));
    assert.ok(!csvPrices.includes('reserve_create'));

    // Проверка нейтрализации формулы, начинающейся с '='
    store.adjustStock({
      productId: prod.id,
      warehouseId: 'msk',
      mode: 'in',
      quantity: 1,
      comment: '=cmd|calc',
      actorId: 'usr-storekeeper',
      actorName: '=AdminName',
      actorRole: 'storekeeper',
    });
    const csvStock = store.exportLedgerCsv({ group: 'stock', actor: '=AdminName' });
    assert.ok(csvStock.includes("'=AdminName"));
  });

  cleanup();
}

// 18. Миграция существующей БД со схемы 0003 до 0004_audit_enhancements
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-mig0004-'));
  const dbPath = path.join(dir, 'legacy0003.sqlite');
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE warehouses (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE products (id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL, price_retail_usd REAL, price_site_usd REAL, min_stock INTEGER NOT NULL DEFAULT 0, is_archived INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
    CREATE TABLE stock_levels (product_id TEXT NOT NULL, warehouse_id TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0, reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id));
    CREATE TABLE transfers (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL, to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT);
    CREATE TABLE reservations (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL, created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL, action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT, quantity_delta REAL, details TEXT NOT NULL DEFAULT '');
    CREATE TABLE team_members (id TEXT PRIMARY KEY, name TEXT NOT NULL, login TEXT, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0, password_hash TEXT, has_password INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, role TEXT NOT NULL, user_name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, impersonated_by TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE fx_rates (id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, effective_rate REAL, manual_override REAL, markup_percent REAL NOT NULL DEFAULT 0, source TEXT NOT NULL, rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL, actor_name TEXT);
    CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);

    INSERT INTO _migrations VALUES ('0001_init', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0002_auth_and_min_stock', '2026-01-01T00:00:00.000Z');
    INSERT INTO _migrations VALUES ('0003_fx_history_and_indexes', '2026-01-01T00:00:00.000Z');
    INSERT INTO warehouses VALUES ('msk', 'MSK', 'Москва', 'Москва', 'Адрес', 1, 0, '2026-01-01T00:00:00.000Z');
    INSERT INTO team_members VALUES ('usr-director', 'Руководитель', 'director', 'admin', 'Директор', NULL, 0, 'hash', 1, 1, '2026-01-01T00:00:00.000Z');
    INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role, warehouse_id, sku, quantity_delta, details)
      VALUES ('ldg-legacy-1', '2026-01-10T10:00:00.000Z', 'stock_in', 'Архивный Кладовщик', 'storekeeper', 'msk', 'OLD-SKU', 5, 'Старая запись');
    INSERT INTO ledger (entry_uid, ts, action, actor_name, actor_role, warehouse_id, sku, quantity_delta, details)
      VALUES ('ldg-legacy-dir', '2026-01-11T10:00:00.000Z', 'price_update', 'Руководитель', 'admin', NULL, 'OLD-SKU', NULL, 'Старая правка цены');
  `);
  rawDb.close();

  const migrated0004 = new WarehouseStore(dbPath);
  test('миграция 0004 добавляет колонки аудита и сохраняет совместимость со старыми записями ledger', () => {
    const page = migrated0004.queryLedgerPaginated({ page: 1, limit: 10 });
    const legacy = page.items.find((e) => e.id === 'ldg-legacy-1');
    assert.ok(legacy);
    assert.equal(legacy.actorName, 'Архивный Кладовщик');
    assert.equal(legacy.actorId, null);
    assert.equal(legacy.impersonatedBy, null);
    assert.equal(legacy.changes, undefined);

    const byMemberId = migrated0004.queryLedgerPaginated({ actor: 'usr-director' });
    assert.equal(byMemberId.total, 1);
    assert.equal(byMemberId.items[0].id, 'ldg-legacy-dir');

    const actors = migrated0004.getLedgerActors();
    assert.ok(actors.some((a) => a.name === 'Архивный Кладовщик' && !a.isActive));
  });
  migrated0004.close();
  fs.rmSync(dir, { recursive: true, force: true });
}


// 12. Атомарное резервирование попыток входа между экземплярами SQLite
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-login-rate-limit-'));
  const dbPath = path.join(dir, 'login-rate-limit.sqlite');
  const store1 = new WarehouseStore(dbPath);
  const store2 = new WarehouseStore(dbPath);
  const ipKey = 'ip:192.0.2.10';
  const accountKeys = ['account:192.0.2.10:director', 'member:usr-director'];
  const reservations: string[] = [];

  test('резервирования двух экземпляров совместно ограничивают параллельные попытки', () => {
    for (let i = 0; i < 5; i += 1) {
      reservations.push(store1.reserveLoginRateLimit(ipKey, accountKeys));
    }
    for (let i = 0; i < 5; i += 1) {
      reservations.push(store2.reserveLoginRateLimit(ipKey, accountKeys));
    }
    assert.throws(
      () => store1.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  test('неудачные результаты превращают резервирования в постоянные счётчики', () => {
    for (const reservationId of reservations) {
      store2.completeLoginRateLimit(
        reservationId, ipKey, accountKeys, 'failure',
      );
    }
    assert.throws(
      () => store1.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  store1.close();
  store2.close();

  const store3 = new WarehouseStore(dbPath);
  test('счётчики сохраняются после повторного открытия SQLite', () => {
    assert.throws(
      () => store3.reserveLoginRateLimit(ipKey, accountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  test('повторное завершение одного резервирования не увеличивает счётчик повторно', () => {
    const duplicateIpKey = 'ip:192.0.2.12';
    const duplicateAccountKeys = ['account:192.0.2.12:director'];

    const reservation = store3.reserveLoginRateLimit(
      duplicateIpKey,
      duplicateAccountKeys,
    );
    store3.completeLoginRateLimit(
      reservation, duplicateIpKey, duplicateAccountKeys, 'failure',
    );
    store3.completeLoginRateLimit(
      reservation, duplicateIpKey, duplicateAccountKeys, 'failure',
    );

    const activeReservations: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      activeReservations.push(
        store3.reserveLoginRateLimit(duplicateIpKey, duplicateAccountKeys),
      );
    }

    assert.throws(
      () => store3.reserveLoginRateLimit(duplicateIpKey, duplicateAccountKeys),
      (err) => err instanceof HttpError && err.status === 429,
    );

    for (const activeReservation of activeReservations) {
      store3.completeLoginRateLimit(
        activeReservation, duplicateIpKey, duplicateAccountKeys, 'release',
      );
    }
  });

  test('успешный вход сбрасывает аккаунт, но сохраняет общий счётчик IP', () => {
    const freshIpKey = 'ip:192.0.2.11';
    const freshAccount = ['account:192.0.2.11:director', 'member:usr-rate-limit-test'];

    for (let i = 0; i < 9; i += 1) {
      const reservation = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
      store3.completeLoginRateLimit(reservation, freshIpKey, freshAccount, 'failure');
    }

    const successfulReservation = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
    store3.completeLoginRateLimit(
      successfulReservation, freshIpKey, freshAccount, 'success',
    );

    const afterSuccess = store3.reserveLoginRateLimit(freshIpKey, freshAccount);
    store3.completeLoginRateLimit(afterSuccess, freshIpKey, freshAccount, 'release');

    for (let i = 0; i < 41; i += 1) {
      const keys = [`account:192.0.2.11:other-${i}`];
      const reservation = store3.reserveLoginRateLimit(freshIpKey, keys);
      store3.completeLoginRateLimit(reservation, freshIpKey, keys, 'failure');
    }

    assert.throws(
      () => store3.reserveLoginRateLimit(
        freshIpKey, ['account:192.0.2.11:final'],
      ),
      (err) => err instanceof HttpError && err.status === 429,
    );
  });

  store3.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 13. Первичная настройка: rollback при ошибке и сохранение после повторного открытия SQLite
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-initial-setup-'));
  const dbPath = path.join(dir, 'initial-setup.sqlite');
  let store = new WarehouseStore(dbPath);

  test('ошибка при установке пароля сотрудника откатывает всю первичную настройку', () => {
    assert.throws(
      () => store.completeInitialSetup({
        directorPassword: 'Director-Password-2026',
        memberPasswords: {
          'usr-manager-1': 'Manager-Password-2026',
          'usr-storekeeper': 'short',
        },
      }),
      (err) => err instanceof HttpError && err.status === 400,
    );
    assert.equal(store.needsInitialSetup(), true,
      'failed setup must leave initial setup enabled');
    const members = store.getTeamMembers();
    assert.equal(members.find((member) => member.id === 'usr-director')?.hasPassword, false,
      'director password must be rolled back');
    assert.equal(members.find((member) => member.id === 'usr-manager-1')?.hasPassword, false,
      'first employee password must be rolled back');
    assert.equal(members.find((member) => member.id === 'usr-storekeeper')?.hasPassword, false,
      'invalid storekeeper password must not be stored');
  });

  test('после отката первичную настройку можно повторить успешно', () => {
    store.completeInitialSetup({
      directorPassword: 'Director-Password-2026',
      memberPasswords: {
        'usr-manager-1': 'Manager-Password-2026',
      },
    });
    assert.equal(store.needsInitialSetup(), false);
    assert.equal(
      store.authenticateWithPassword({ login: 'director', password: 'Director-Password-2026' }).role,
      'admin',
    );
  });

  store.close();
  store = new WarehouseStore(dbPath);
  test('завершённая первичная настройка сохраняется после повторного открытия SQLite', () => {
    assert.equal(store.needsInitialSetup(), false);
    assert.equal(
      store.authenticateWithPassword({ login: 'director', password: 'Director-Password-2026' }).role,
      'admin',
    );
    assert.equal(
      store.authenticateWithPassword({ login: 'manager1', password: 'Manager-Password-2026' }).login,
      'manager1',
    );
  });

  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}


 // Company profile: validation and durable SQLite persistence.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-company-profile-'));
  const dbPath = path.join(dir, 'company.sqlite');
  let store = new WarehouseStore(dbPath);
  test('профиль компании изначально пустой и не подменяется демоданными', () => {
    assert.deepEqual(store.getCompanyProfile(), { name: '', inn: '', updatedAt: null });
  });
  test('профиль компании сохраняет наименование и ИНН', () => {
    const saved = store.updateCompanyProfile({ name: 'ООО «НСКом»', inn: '1234567890' });
    assert.equal(saved.name, 'ООО «НСКом»');
    assert.equal(saved.inn, '1234567890');
    assert.ok(saved.updatedAt);
  });
  test('ИНН проверяется при сохранении профиля компании', () => {
    assert.throws(
      () => store.updateCompanyProfile({ name: 'ООО «НСКом»', inn: '12345' }),
      (err) => err instanceof HttpError && err.status === 400,
    );
  });
  store.close();
  store = new WarehouseStore(dbPath);
  test('профиль компании сохраняется после повторного открытия SQLite', () => {
    assert.deepEqual(
      { name: store.getCompanyProfile().name, inn: store.getCompanyProfile().inn },
      { name: 'ООО «НСКом»', inn: '1234567890' },
    );
  });
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// Persistent inbound supplier transit registry: idempotent source import, separate from stock.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-inbound-transit-review-'));
  const dbPath = path.join(dir, 'inbound-transit.sqlite');
  let store = new WarehouseStore(dbPath);
  const sourceCsv = [
    'Артикул,Номенклатура,Стоп $,Склад,Транзит,Резерв',
    'SKU-TRANSIT-1,"Оптический модуль",10,Текстовое значение,7,2',
    'SKU-TRANSIT-2,"Кабель оптический",20,,3,0',
    'SKU-NO-TRANSIT,"Патч-корд",5,,0,0',
  ].join('\r\n');

  const preview = store.previewInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'nscom-source.csv',
  });
  test('предпросмотр входящего транзита выделяет только ненулевые строки без изменения склада', () => {
    assert.equal(preview.totalTransitItems, 2);
    assert.equal(preview.totalTransitUnits, 10);
    assert.deepEqual(preview.items.map((item) => item.quantity), [7, 3]);
    assert.equal(preview.items[0].sku, 'SKU-TRANSIT-1');
    assert.equal(preview.items[0].sourceRow, 2);
    assert.equal(preview.newItems, 2);
    assert.equal(store.getProducts().length, 0);
  });

  const firstImport = store.importInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'nscom-source.csv',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  test('сохранение создаёт постоянные записи и не создаёт товары или складские остатки', () => {
    assert.equal(firstImport.createdCount, 2);
    assert.equal(firstImport.existingCount, 0);
    assert.equal(store.listInboundTransitReviewItems().length, 2);
    assert.equal(store.getProducts().length, 0);
  });

  const secondImport = store.importInboundTransitSource({
    csvText: sourceCsv,
    sourceFileName: 'renamed-copy.csv',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  test('повторная загрузка того же содержимого не создаёт дубликаты', () => {
    assert.equal(secondImport.createdCount, 0);
    assert.equal(secondImport.existingCount, 2);
    assert.equal(store.listInboundTransitReviewItems().length, 2);
  });

  assert.throws(
    () => store.previewInboundTransitSource({
      csvText: 'Артикул,Номенклатура,Транзит\nSKU-BAD,"Ошибка",1.5',
      sourceFileName: 'invalid.csv',
    }),
    (err) => err instanceof HttpError && err.status === 400,
  );
  test('дробное количество входящего транзита отклоняется без округления', () => {
    assert.equal(store.listInboundTransitReviewItems().length, 2);
  });

  store.close();
  store = new WarehouseStore(dbPath);
  test('реестр входящего транзита сохраняется после повторного открытия SQLite', () => {
    const items = store.listInboundTransitReviewItems();
    assert.equal(items.length, 2);
    assert.ok(items.every((item) => item.status === 'requires_details'));
    assert.ok(items.every((item) => item.sender === null && item.destinationWarehouseId === null));
  });
  store.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// 14. Migration 0009 legacy JSON import writes canonical User/Membership records idempotently.
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-identity-legacy-import-'));
  const db = openDatabase(path.join(dir, 'identity-import.sqlite'));
  const jsonPath = path.join(dir, 'warehouse-db.json');
  try {
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('msk', 'tenant-legacy-default', 'MSK', 'Москва', 'Москва', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    const legacy = {
      products: [{
        id: 'legacy-product-1',
        sku: 'LEGACY-1',
        name: 'Legacy product',
        category: 'Legacy',
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        warehouses: { msk: { stock: 7, transit: 1, reserve: 2 } },
        updatedAt: '2026-01-02T00:00:00.000Z',
      }],
      teamMembers: [
        {
          id: 'legacy-manager',
          name: 'Legacy Manager',
          login: 'legacy_manager',
          role: 'manager' as const,
          title: 'Manager',
          hasPassword: true,
          passwordHash: 'preserved-password-hash',
          isActive: true,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
        {
          id: 'legacy-disabled',
          name: 'Legacy Disabled',
          login: 'legacy_disabled',
          role: 'storekeeper' as const,
          title: 'Storekeeper',
          isActive: false,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    };
    fs.writeFileSync(jsonPath, JSON.stringify(legacy), 'utf8');
    assert.throws(
      () => importLegacyJsonIfPresent(db, jsonPath, undefined as unknown as string),
      /Verified tenant scope is required for legacy import/,
    );
    assert.equal(importLegacyJsonIfPresent(db, jsonPath, 'tenant-legacy-default'), true);
    const activeIdentity = db.prepare(`
      SELECT u.user_id, u.login, u.password_hash, m.membership_id, m.tenant_id, m.status
      FROM users u JOIN memberships m ON m.user_id = u.user_id
      WHERE m.membership_id = 'legacy-manager'
    `).get() as {
      user_id: string; login: string; password_hash: string; membership_id: string; tenant_id: string; status: string;
    };
    assert.deepEqual(activeIdentity, {
      user_id: 'user:legacy-manager',
      login: 'legacy_manager',
      password_hash: 'preserved-password-hash',
      membership_id: 'legacy-manager',
      tenant_id: 'tenant-legacy-default',
      status: 'active',
    });
    const disabledIdentity = db.prepare(`
      SELECT m.status AS membership_status, u.status AS user_status
      FROM memberships m JOIN users u ON u.user_id = m.user_id
      WHERE m.membership_id = 'legacy-disabled'
    `).get() as { membership_status: string; user_status: string };
    assert.deepEqual(disabledIdentity, { membership_status: 'disabled', user_status: 'active' });
    assert.deepEqual(db.prepare(
      "SELECT stock, transit, reserve FROM stock_levels WHERE product_id = 'legacy-product-1' AND warehouse_id = 'msk'",
    ).get(), { stock: 7, transit: 1, reserve: 2 });
    const before = {
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      memberships: (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    };
    assert.equal(importLegacyJsonIfPresent(db, jsonPath, 'tenant-legacy-default'), true);
    assert.deepEqual({
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      memberships: (db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    }, before);
    db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES ('tenant-b', 'Tenant B', 'active', '2026-01-01T00:00:00.000Z')").run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('tenant-b-warehouse', 'tenant-b', 'TEN-B', 'Tenant B City', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    const tenantBLegacyPath = path.join(dir, 'warehouse-db-tenant-b.json');
    const tenantBLegacy = {
      products: [{
        id: 'tenant-b-legacy-product', sku: 'TENANT-B-LEGACY', name: 'Tenant B legacy product',
        category: 'Legacy', subgroup: '', subcategory: '',
        pricesUsd: { stop: 11, partner: 12, wholesale: 13, retail: 14, site: 15 },
        warehouses: { 'tenant-b-warehouse': { stock: 3, transit: 1, reserve: 0 } },
        updatedAt: '2026-01-03T00:00:00.000Z',
      }],
      nextTransferSeq: 42,
      nextReserveSeq: 24,
    };
    fs.writeFileSync(tenantBLegacyPath, JSON.stringify(tenantBLegacy), 'utf8');
    test('legacy JSON import scopes business rows and sequences to the requested tenant and rejects foreign identity reuse', () => {
      assert.equal(importLegacyJsonIfPresent(db, tenantBLegacyPath, 'tenant-b'), true);
      assert.equal(importLegacyJsonIfPresent(db, tenantBLegacyPath, 'tenant-b'), true);
      assert.deepEqual(db.prepare(
        "SELECT tenant_id, sku FROM products WHERE id = 'tenant-b-legacy-product'",
      ).get(), { tenant_id: 'tenant-b', sku: 'TENANT-B-LEGACY' });
      assert.deepEqual(db.prepare(
        "SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = 'tenant-b' AND product_id = 'tenant-b-legacy-product' AND warehouse_id = 'tenant-b-warehouse'",
      ).get(), { stock: 3, transit: 1, reserve: 0 });
      assert.equal((db.prepare("SELECT value FROM sequences WHERE tenant_id = 'tenant-b' AND name = 'transfer'").get() as { value: number }).value, 41);
      assert.equal((db.prepare("SELECT value FROM sequences WHERE tenant_id = 'tenant-b' AND name = 'reserve'").get() as { value: number }).value, 23);

      const conflictPath = path.join(dir, 'warehouse-db-tenant-conflict.json');
      fs.writeFileSync(conflictPath, JSON.stringify({
        products: [{ ...tenantBLegacy.products[0], sku: 'MUST-NOT-OVERWRITE' }],
      }), 'utf8');
      assert.throws(
        () => importLegacyJsonIfPresent(db, conflictPath, 'tenant-legacy-default'),
        /Legacy import product ID belongs to another tenant/,
      );
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM products WHERE id = 'tenant-b-legacy-product'").get() as { c: number }).c, 1);
      assert.equal((db.prepare("SELECT sku FROM products WHERE id = 'tenant-b-legacy-product'").get() as { sku: string }).sku, 'TENANT-B-LEGACY');
    });

    db.prepare(`
      INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
      VALUES ('user:shared-legacy-id', 'shared_legacy', 'original-hash', 1, NULL, 0, 'active', '2026-01-04T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
      VALUES ('membership-tenant-b-shared', 'tenant-b', 'user:shared-legacy-id',
        'Shared legacy user', 'manager', 'Manager', 'active', '2026-01-04T00:00:00.000Z')
    `).run();
    const sharedIdentityPath = path.join(dir, 'warehouse-db-shared-identity.json');
    fs.writeFileSync(sharedIdentityPath, JSON.stringify({
      products: [{
        id: 'must-not-import-product', sku: 'MUST-NOT-IMPORT', name: 'Must not import',
        category: 'Legacy', pricesUsd: { stop: 1, partner: 1, wholesale: 1, retail: 1, site: 1 },
        warehouses: { msk: { stock: 1, transit: 0, reserve: 0 } },
      }],
      teamMembers: [{
        id: 'shared-legacy-id', name: 'Conflicting legacy identity', login: 'shared_legacy_replaced',
        role: 'manager', title: 'Manager', hasPassword: true, passwordHash: 'replacement-hash',
        isActive: true, createdAt: '2026-01-05T00:00:00.000Z',
      }],
    }), 'utf8');
    test('legacy import rejects a user ID already linked to another tenant without changing credentials or business rows', () => {
      assert.throws(
        () => importLegacyJsonIfPresent(db, sharedIdentityPath, 'tenant-legacy-default'),
        /Legacy import user identity belongs to another tenant or membership: user:shared-legacy-id/,
      );
      assert.deepEqual(db.prepare(
        'SELECT login, password_hash FROM users WHERE user_id = ?',
      ).get('user:shared-legacy-id'), { login: 'shared_legacy', password_hash: 'original-hash' });
      assert.equal((db.prepare(
        "SELECT COUNT(*) AS c FROM memberships WHERE membership_id = 'shared-legacy-id'",
      ).get() as { c: number }).c, 0);
      assert.equal((db.prepare(
        "SELECT COUNT(*) AS c FROM products WHERE id = 'must-not-import-product'",
      ).get() as { c: number }).c, 0);
    });

    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// 18b. W1-TENANT-DATA-01: populated pre-0010 database migration rehearsal
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-data-legacy-rehearsal-'));
  const dbPath = path.join(dir, 'legacy-populated.sqlite');
  const orphanDbPath = path.join(dir, 'legacy-orphan.sqlite');
  const orphanActorDbPath = path.join(dir, 'legacy-orphan-actor.sqlite');
  const backupPath = path.join(dir, 'legacy-pre-0010-backup.sqlite');
  const restoredPath = path.join(dir, 'legacy-restored-from-backup.sqlite');
  const legacy = new Database(dbPath);
  legacy.pragma('journal_mode = WAL');
  legacy.pragma('foreign_keys = ON');
  const tables = [
    'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
    'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
  ] as const;

  try {
    legacy.exec(`
      CREATE TABLE _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE tenants (
        tenant_id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE users (
        user_id TEXT PRIMARY KEY, login TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT,
        has_password INTEGER NOT NULL DEFAULT 0, pin_hash TEXT, has_pin INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL
      );
      CREATE TABLE memberships (
        membership_id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL,
        display_name TEXT NOT NULL, role TEXT NOT NULL, title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL, created_at TEXT NOT NULL, deactivated_at TEXT,
        UNIQUE (tenant_id, user_id), UNIQUE (membership_id, user_id),
        FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id),
        FOREIGN KEY (user_id) REFERENCES users(user_id)
      );
      CREATE TABLE warehouses (
        id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, city TEXT NOT NULL, short_name TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '', is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );
      CREATE TABLE products (
        id TEXT PRIMARY KEY, sku TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '',
        subgroup TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '',
        price_stop_usd REAL, price_partner_usd REAL, price_wholesale_usd REAL,
        price_retail_usd REAL, price_site_usd REAL, is_archived INTEGER NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL, min_stock INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE stock_levels (
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
        stock INTEGER NOT NULL DEFAULT 0, transit INTEGER NOT NULL DEFAULT 0,
        reserve INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (product_id, warehouse_id)
      );
      CREATE TABLE transfers (
        id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
        sku TEXT NOT NULL, product_name TEXT NOT NULL, from_warehouse_id TEXT NOT NULL,
        to_warehouse_id TEXT NOT NULL, quantity INTEGER NOT NULL, status TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL, created_by_role TEXT NOT NULL,
        created_at TEXT NOT NULL, completed_at TEXT, completed_by TEXT
      );
      CREATE TABLE reservations (
        id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
        sku TEXT NOT NULL, product_name TEXT NOT NULL, warehouse_id TEXT NOT NULL,
        quantity INTEGER NOT NULL, client_name TEXT NOT NULL, price_tier TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_by TEXT NOT NULL,
        created_by_role TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT, entry_uid TEXT NOT NULL UNIQUE, ts TEXT NOT NULL,
        action TEXT NOT NULL, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL,
        warehouse_id TEXT, target_warehouse_id TEXT, product_id TEXT, sku TEXT,
        quantity_delta REAL, details TEXT NOT NULL DEFAULT '', actor_id TEXT,
        impersonated_by TEXT, details_json TEXT
      );
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE fx_rates (
        id INTEGER PRIMARY KEY AUTOINCREMENT, cbr_rate REAL NOT NULL, source TEXT NOT NULL,
        rate_date TEXT NOT NULL, fetched_at TEXT NOT NULL, effective_rate REAL,
        manual_override REAL, markup_percent REAL NOT NULL DEFAULT 0, actor_name TEXT
      );
      CREATE TABLE sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
      CREATE TABLE inbound_transit_review_items (
        id TEXT PRIMARY KEY, source_hash TEXT NOT NULL, source_file_name TEXT NOT NULL,
        source_row INTEGER NOT NULL, sku TEXT NOT NULL, product_name TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        status TEXT NOT NULL DEFAULT 'requires_details'
          CHECK (status IN ('requires_details', 'converted_to_inbound_shipment', 'closed_without_shipment')),
        sender TEXT, destination_warehouse_id TEXT REFERENCES warehouses(id),
        shipment_date TEXT, expected_arrival_date TEXT, converted_shipment_id TEXT,
        closure_reason TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE(source_hash, source_row)
      );
      INSERT INTO tenants VALUES ('tenant-legacy-default', 'Legacy tenant', 'active', '2026-01-01T00:00:00.000Z');
      INSERT INTO users VALUES ('user:legacy-member-1', 'legacy_member_1', NULL, 0, NULL, 0, 'active', '2026-01-01T00:00:00.000Z');
      INSERT INTO memberships VALUES ('legacy-member-1', 'tenant-legacy-default', 'user:legacy-member-1',
        'Legacy member', 'manager', 'Manager', 'active', '2026-01-01T00:00:00.000Z', NULL);
      INSERT INTO warehouses VALUES
        ('legacy-wh-a', 'LEG-A', 'Legacy City A', 'A', 'Address A', 1, 1, '2026-01-01T00:00:00.000Z'),
        ('legacy-wh-b', 'LEG-B', 'Legacy City B', 'B', 'Address B', 1, 2, '2026-01-01T00:00:00.000Z');
      INSERT INTO products VALUES
        ('legacy-product-1', 'LEGACY-SKU-1', 'Legacy product (archived)', 'Optics', 'SFP', '10G',
          10.25, 11.5, 12.75, 14.0, 15.25, 1, 7, '2026-01-02T03:04:05.000Z', 3),
        ('legacy-product-2', 'LEGACY-SKU-1', 'Legacy active duplicate SKU', 'Optics', 'SFP', '10G',
          20.25, 21.5, 22.75, 24.0, 25.25, 0, 2, '2026-01-02T04:04:05.000Z', 1);
      INSERT INTO stock_levels VALUES ('legacy-product-1', 'legacy-wh-a', 17, 4, 2);
      INSERT INTO transfers VALUES
        ('legacy-transfer-1', 'MOV-0007', 'legacy-product-1', 'LEGACY-SKU-1', 'Legacy product',
          'legacy-wh-a', 'legacy-wh-b', 4, 'in_transit', 'Preserve transfer comment',
          'Legacy transfer actor snapshot', 'manager', '2026-01-03T00:00:00.000Z', NULL, NULL);
      INSERT INTO reservations VALUES
        ('legacy-reservation-1', 'RES-0009', 'legacy-product-1', 'LEGACY-SKU-1', 'Legacy product',
          'legacy-wh-a', 2, 'Synthetic client', 'wholesale', 'Preserve reservation comment',
          'active', 'Legacy reservation actor snapshot', 'manager', '2026-01-04T00:00:00.000Z',
          '2026-01-04T01:00:00.000Z');
      INSERT INTO ledger
        (id, entry_uid, ts, action, actor_name, actor_role, warehouse_id, target_warehouse_id,
         product_id, sku, quantity_delta, details, actor_id, impersonated_by, details_json)
      VALUES
        (71, 'legacy-ledger-71', '2026-01-05T00:00:00.000Z', 'stock_in', 'Legacy actor snapshot',
         'manager', 'legacy-wh-a', 'legacy-wh-b', 'legacy-product-1', 'LEGACY-SKU-1',
         17, 'Preserve ledger snapshot', 'legacy-member-1', 'Legacy director snapshot',
         '{"source":"migration-fixture","immutable":true}');
      INSERT INTO settings VALUES ('fx', '{"usdToRub":91.25,"source":"legacy-fixture"}');
      INSERT INTO fx_rates
        (id, cbr_rate, source, rate_date, fetched_at, effective_rate, manual_override, markup_percent, actor_name)
      VALUES
        (81, 91.25, 'legacy-fixture', '2026-01-05', '2026-01-05T00:00:00.000Z',
         92.5, 90.0, 1.5, 'Legacy FX actor');
      INSERT INTO sequences VALUES ('transfer', 107), ('reserve', 209);
      INSERT INTO inbound_transit_review_items
        (id, source_hash, source_file_name, source_row, sku, product_name, quantity, status,
         sender, destination_warehouse_id, shipment_date, expected_arrival_date,
         converted_shipment_id, closure_reason, created_at, updated_at)
      VALUES
        ('legacy-inbound-1', 'sha256-legacy-1', 'legacy.csv', 12, 'LEGACY-SKU-1',
         'Legacy product', 6, 'requires_details', 'Synthetic supplier', 'legacy-wh-b',
         '2026-01-06', '2026-01-10', NULL, NULL,
         '2026-01-06T00:00:00.000Z', '2026-01-06T01:00:00.000Z');
      -- Simulate previously deleted rows: migration must not lower these AUTOINCREMENT counters.
      UPDATE sqlite_sequence SET seq = 171 WHERE name = 'ledger';
      UPDATE sqlite_sequence SET seq = 181 WHERE name = 'fx_rates';
    `);
    legacy.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(
      '0001_init', '2026-01-01T00:00:00.000Z',
    );
    for (const id of [
      '0002_auth_and_min_stock', '0003_fx_history_and_indexes', '0004_audit_enhancements',
      '0005_persistent_login_rate_limits', '0006_login_rate_limit_reservations',
      '0007_session_cleanup_indexes', '0008_inbound_transit_review_registry',
      '0009_tenant_identity_foundation',
    ]) {
      legacy.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(id, '2026-01-01T00:00:00.000Z');
    }

    const beforeColumns = Object.fromEntries(tables.map((table) => [
      table,
      (legacy.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name),
    ])) as Record<(typeof tables)[number], string[]>;
    const readRows = (db: ReturnType<typeof openDatabase>, table: (typeof tables)[number], columns: string[]) =>
      db.prepare(`SELECT ${columns.map((column) => `"${column}"`).join(', ')} FROM "${table}" ORDER BY rowid`).all();
    const beforeRows = Object.fromEntries(tables.map((table) => [table, readRows(legacy, table, beforeColumns[table])]));
    // Rehearse the §5.21 recovery point: checkpoint WAL, close the disposable DB, and capture a byte-verified backup.
    const checkpointResult = legacy.pragma('wal_checkpoint(TRUNCATE)') as Array<{ busy: number; log: number; checkpointed: number }>;
    assert.equal(checkpointResult[0]?.busy ?? 0, 0, 'WAL checkpoint completes before backup');
    legacy.close();
    fs.copyFileSync(dbPath, backupPath);
    const backupSha256 = createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex');

    // Clone the populated pre-0010 fixture and introduce one orphan with FK enforcement disabled.
    fs.copyFileSync(dbPath, orphanDbPath);
    const orphanDb = new Database(orphanDbPath);
    orphanDb.pragma('foreign_keys = OFF');
    orphanDb.prepare(
      'INSERT INTO stock_levels (product_id, warehouse_id, stock, transit, reserve) VALUES (?, ?, ?, ?, ?)',
    ).run('missing-product', 'legacy-wh-a', 1, 0, 0);
    const orphanRowsBefore = orphanDb.prepare(
      'SELECT product_id, warehouse_id, stock, transit, reserve FROM stock_levels ORDER BY product_id',
    ).all();
    orphanDb.close();

    fs.copyFileSync(dbPath, orphanActorDbPath);
    const orphanActorDb = new Database(orphanActorDbPath);
    orphanActorDb.prepare("UPDATE ledger SET actor_id = 'missing-membership' WHERE id = 71").run();
    const actorRowsBefore = orphanActorDb.prepare(
      'SELECT id, actor_id, actor_name, impersonated_by FROM ledger ORDER BY id',
    ).all();
    orphanActorDb.close();

    test('migration 0010 fails closed and preserves the populated legacy database on orphan references', () => {
      assert.throws(
        () => openDatabase(orphanDbPath),
        /0010 preflight failed: orphan stock_levels product\/warehouse reference/,
      );
      const afterFailure = new Database(orphanDbPath);
      try {
        const productColumns = afterFailure.pragma('table_info(products)') as Array<{ name: string }>;
        assert.ok(!productColumns.some((column) => column.name === 'tenant_id'),
          'legacy schema remains unchanged after preflight rejection');
        assert.deepEqual(afterFailure.prepare(
          'SELECT product_id, warehouse_id, stock, transit, reserve FROM stock_levels ORDER BY product_id',
        ).all(), orphanRowsBefore, 'valid and orphan rows remain untouched');
        assert.equal((afterFailure.prepare(
          "SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'",
        ).get() as { c: number }).c, 0, 'failed migration marker is not committed');
      } finally {
        afterFailure.close();
      }
    });

    test('migration 0010 rejects unclassified canonical actor IDs without rewriting snapshots', () => {
      assert.throws(
        () => openDatabase(orphanActorDbPath),
        /0010 preflight failed: unclassified ledger actor_id membership reference/,
      );
      const afterFailure = new Database(orphanActorDbPath);
      try {
        assert.deepEqual(afterFailure.prepare(
          'SELECT id, actor_id, actor_name, impersonated_by FROM ledger ORDER BY id',
        ).all(), actorRowsBefore);
        assert.ok(!(afterFailure.pragma('table_info(products)') as Array<{ name: string }>).some((column) => column.name === 'tenant_id'));
        assert.equal((afterFailure.prepare(
          "SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'",
        ).get() as { c: number }).c, 0);
      } finally {
        afterFailure.close();
      }
    });

    const skuWarnings: string[] = [];
    const originalWarn = console.warn;
    let migrated: ReturnType<typeof openDatabase>;
    console.warn = (...args: unknown[]) => { skuWarnings.push(args.map(String).join(' ')); };
    try {
      migrated = openDatabase(dbPath);
    } finally {
      console.warn = originalWarn;
    }
    try {
      test('migration 0010 rehearses a populated legacy schema and preserves every business column', () => {
        for (const table of tables) {
          const columns = beforeColumns[table];
          const afterColumns = (migrated.pragma(`table_info(${table})`) as Array<{ name: string }>).map((column) => column.name);
          assert.ok(afterColumns.includes('tenant_id'), `${table} has tenant_id`);
          const afterRows = readRows(migrated, table, columns);
          assert.deepEqual(afterRows, beforeRows[table], `${table} values, IDs and snapshots are preserved`);
          assert.equal(
            (migrated.prepare(`SELECT COUNT(*) AS c FROM "${table}" WHERE tenant_id = ?`).get('tenant-legacy-default') as { c: number }).c,
            beforeRows[table].length,
            `${table} rows are backfilled exactly once`,
          );
        }
        assert.equal((migrated.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
        assert.equal((migrated.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
        assert.ok(skuWarnings.some((warning) => warning.includes('1 duplicate SKU group(s)')),
          'preflight inventories duplicate SKUs without applying a unique constraint');
        assert.equal((migrated.prepare("SELECT COUNT(*) AS c FROM products WHERE tenant_id = ? AND sku = ?")
          .get('tenant-legacy-default', 'LEGACY-SKU-1') as { c: number }).c, 2,
          'active and archived duplicate SKU rows are preserved');
        const productIndexes = migrated.pragma('index_list(products)') as Array<{ name: string; unique: number }>;
        assert.equal(productIndexes.find((index) => index.name === 'idx_products_tenant_sku')?.unique, 0,
          'tenant SKU index remains non-unique pending explicit product-identity decision');
        assert.throws(() => migrated.prepare(`
          INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, actor_id)
          VALUES ('tenant-legacy-default', 'unknown-actor-ledger', '2026-01-06T00:00:00.000Z',
            'stock_in', 'Unknown actor snapshot', 'manager', 'missing-membership')
        `).run(), /FOREIGN KEY constraint failed/, 'ledger actor_id must reference a canonical membership');
        assert.equal((migrated.prepare("SELECT COUNT(*) AS c FROM ledger WHERE entry_uid = 'unknown-actor-ledger'").get() as { c: number }).c, 0);
        assert.deepEqual(migrated.pragma('foreign_key_check'), []);
        assert.deepEqual(migrated.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      });

      test('§5.21 WAL-checkpoint backup restores a populated pre-migration database for a clean rehearsal', () => {
        assert.equal(
          createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex'),
          backupSha256,
          'captured backup checksum remains stable',
        );
        fs.copyFileSync(backupPath, restoredPath);
        const restored = openDatabase(restoredPath);
        try {
          for (const table of tables) {
            assert.deepEqual(readRows(restored, table, beforeColumns[table]), beforeRows[table],
              `${table} values, IDs and snapshots survive backup restore and migration`);
            assert.equal(
              (restored.prepare(`SELECT COUNT(*) AS c FROM "${table}" WHERE tenant_id = ?`)
                .get('tenant-legacy-default') as { c: number }).c,
              beforeRows[table].length,
              `${table} rows are backfilled exactly once after restore`,
            );
          }
          assert.equal((restored.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
          assert.equal((restored.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
          assert.deepEqual(restored.pragma('foreign_key_check'), []);
          assert.deepEqual(restored.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
        } finally {
          restored.close();
        }
      });

      test('migration 0010 is a no-op on a second open of the migrated populated database', () => {
        const before = Object.fromEntries(tables.map((table) => [table, readRows(migrated, table, beforeColumns[table])]));
        assert.equal(
          (migrated.prepare("SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'").get() as { c: number }).c,
          1,
        );
        migrated.close();
        const reopened = openDatabase(dbPath);
        try {
          for (const table of tables) {
            assert.deepEqual(readRows(reopened, table, beforeColumns[table]), before[table], `${table} unchanged after repeat open`);
          }
          assert.equal((reopened.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'ledger'").get() as { seq: number }).seq, 171);
          assert.equal((reopened.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'fx_rates'").get() as { seq: number }).seq, 181);
          assert.deepEqual(reopened.pragma('foreign_key_check'), []);
          assert.deepEqual(reopened.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
        } finally {
          reopened.close();
        }
      });
    } finally {
      try { migrated.close(); } catch { /* closed before idempotency reopen */ }
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } finally {
    try { legacy.close(); } catch { /* closed after pre-migration snapshot */ }
  }
}

// 19. W1-TENANT-DATA-01: tenant-owned schema, preservation and composite-reference isolation
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-data-0010-'));
  const dbPath = path.join(dir, 'tenant-data.sqlite');
  const store = new WarehouseStore(dbPath);
  const product = seedProduct(store, 'TENANT-A-PRODUCT', { msk: 7, spb: 2, rov: 0 });
  store.close();

  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  try {
    test('migration 0010 backfills existing business rows to the bootstrap tenant', () => {
      for (const table of [
        'warehouses', 'products', 'stock_levels', 'transfers', 'reservations',
        'ledger', 'settings', 'fx_rates', 'sequences', 'inbound_transit_review_items',
      ]) {
        const columns = db.pragma(`table_info(${table})`) as Array<{ name: string }>;
        assert.ok(columns.some((column) => column.name === 'tenant_id'), `${table} has tenant_id`);
        const foreignTenant = db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE tenant_id <> 'tenant-legacy-default'`).get() as { c: number };
        assert.equal(foreignTenant.c, 0, `${table} backfill uses the bootstrap tenant`);
      }
      const persisted = db.prepare('SELECT id, sku FROM products WHERE id = ?').get(product.id) as { id: string; sku: string };
      assert.deepEqual(persisted, { id: product.id, sku: 'TENANT-A-PRODUCT' });
      assert.deepEqual(db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', product.id, 'msk'), { stock: 7, transit: 0, reserve: 0 });
    });

    test('composite product and warehouse foreign keys reject cross-tenant stock references', () => {
      db.prepare(`INSERT INTO tenants (tenant_id, name, status, created_at)
        VALUES ('tenant-b', 'Synthetic tenant B', 'active', '2026-01-01T00:00:00.000Z')`).run();
      db.prepare(`INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
        VALUES ('warehouse-b', 'tenant-b', 'TEN-B', 'Test city', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')`).run();
      db.prepare(`INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        is_archived, version, updated_at, min_stock)
        VALUES ('product-b', 'tenant-b', 'TEN-B-SKU', 'Tenant B product', '', '', '', 0, 1,
          '2026-01-01T00:00:00.000Z', 0)`).run();

      assert.throws(() => db.prepare(`
        INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
        VALUES ('tenant-b', ?, 'warehouse-b', 1, 0, 0)
      `).run(product.id), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.prepare(`
        INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
        VALUES ('tenant-b', 'product-b', 'msk', 1, 0, 0)
      `).run(), /FOREIGN KEY constraint failed/);
    });

    test('composite document foreign keys reject cross-tenant transfer and reservation links', () => {
      assert.throws(() => db.prepare(`
        INSERT INTO transfers (id, tenant_id, number, product_id, sku, product_name,
          from_warehouse_id, to_warehouse_id, quantity, status, comment, created_by,
          created_by_role, created_at)
        VALUES ('transfer-cross', 'tenant-b', 'MOV-B-1', ?, 'X', 'X',
          'warehouse-b', 'warehouse-b', 1, 'in_transit', '', 'actor-b', 'manager',
          '2026-01-01T00:00:00.000Z')
      `).run(product.id), /FOREIGN KEY constraint failed/);
      assert.throws(() => db.prepare(`
        INSERT INTO reservations (id, tenant_id, number, product_id, sku, product_name,
          warehouse_id, quantity, client_name, price_tier, comment, status, created_by,
          created_by_role, created_at, updated_at)
        VALUES ('reservation-cross', 'tenant-b', 'RES-B-1', ?, 'X', 'X',
          'warehouse-b', 1, 'Client', 'wholesale', '', 'active', 'actor-b', 'manager',
          '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
      `).run(product.id), /FOREIGN KEY constraint failed/);
    });

    test('migration is idempotent and preserves tenant A rows after reopen', () => {
      const before = {
        products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
        stock: (db.prepare('SELECT COUNT(*) AS c FROM stock_levels').get() as { c: number }).c,
        ledger: (db.prepare('SELECT COUNT(*) AS c FROM ledger').get() as { c: number }).c,
      };
      assert.deepEqual(db.pragma('foreign_key_check'), []);
      assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM _migrations WHERE id = '0010_tenant_business_data'").get() as { c: number }).c, 1);
      db.close();

      const reopened = openDatabase(dbPath);
      try {
        assert.deepEqual({
          products: (reopened.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
          stock: (reopened.prepare('SELECT COUNT(*) AS c FROM stock_levels').get() as { c: number }).c,
          ledger: (reopened.prepare('SELECT COUNT(*) AS c FROM ledger').get() as { c: number }).c,
        }, before);
        assert.equal((reopened.prepare('SELECT COUNT(*) AS c FROM products WHERE id = ? AND tenant_id = ?').get(product.id, 'tenant-legacy-default') as { c: number }).c, 1);
      } finally {
        reopened.close();
      }
    });
  } finally {
    try { db.close(); } catch { /* closed in the idempotency assertion */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}


// 20. W1-TENANT-DATA-01: store read/write scope follows verified async request tenant
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-tenant-store-scope-'));
  const dbPath = path.join(dir, 'tenant-scope.sqlite');
  const store = new WarehouseStore(dbPath);
  const productA = seedProduct(store, 'TENANT-A-STORE-SCOPE', { msk: 5, spb: 0, rov: 0 });
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  try {
    db.prepare("INSERT INTO tenants (tenant_id, name, status, created_at) VALUES ('tenant-b', 'Tenant B', 'active', '2026-01-01T00:00:00.000Z')").run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-b', 'tenant-b', 'TEN-B', 'Tenant B city', 'B', '', 1, 0, '2026-01-01T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO products (id, tenant_id, sku, name, category, subgroup, subcategory,
        is_archived, version, updated_at, min_stock)
      VALUES ('product-b', 'tenant-b', 'TENANT-B-STORE-SCOPE', 'Tenant B product', '', '', '', 0, 1,
        '2026-01-01T00:00:00.000Z', 0)
    `).run();
    db.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-b', 'warehouse-b', 9, 0, 0)
    `).run();
    db.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('warehouse-b2', 'tenant-b', 'TEN-B2', 'Tenant B city 2', 'B2', '', 1, 1, '2026-01-01T00:00:00.000Z')
    `).run();
    db.prepare(`
      INSERT INTO stock_levels (tenant_id, product_id, warehouse_id, stock, transit, reserve)
      VALUES ('tenant-b', 'product-b', 'warehouse-b2', 0, 0, 0)
    `).run();
    db.prepare("INSERT INTO settings (tenant_id, key, value) VALUES ('tenant-b', 'fx', ?)")
      .run(JSON.stringify({
        usdToRub: 98.5, cbrRate: 98.5, markupPercent: 0, manualOverride: null,
        source: 'Synthetic tenant B', updatedAt: '2026-01-01T00:00:00.000Z', cbrDate: '2026-01-01',
      }));
    db.prepare("INSERT INTO sequences (tenant_id, name, value) VALUES ('tenant-b', 'transfer', 100), ('tenant-b', 'reserve', 500)").run();
    db.prepare(`
      INSERT INTO ledger (tenant_id, entry_uid, ts, action, actor_name, actor_role, warehouse_id,
        product_id, sku, quantity_delta, details)
      VALUES ('tenant-b', 'ledger-tenant-b', '2026-01-01T00:00:00.000Z', 'stock_in',
        'Tenant B actor', 'manager', 'warehouse-b', 'product-b', 'TENANT-B-STORE-SCOPE', 9, 'B only')
    `).run();
    db.prepare(`
      INSERT INTO inbound_transit_review_items
        (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity,
         status, sender, destination_warehouse_id, created_at, updated_at)
      VALUES
        ('inbound-a', 'tenant-legacy-default', 'hash-a', 'a.csv', 1, 'A-SKU', 'A item', 2,
         'requires_details', 'Supplier A', 'msk', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
        ('inbound-b', 'tenant-b', 'hash-b', 'b.csv', 1, 'B-SKU', 'B item', 3,
         'requires_details', 'Supplier B', 'warehouse-b', '2026-01-03T00:00:00.000Z', '2026-01-03T00:00:00.000Z')
    `).run();

    test('snapshot, catalogue, warehouses and ledger are isolated by the bound tenant', () => {
      const aSnapshot = runWithTenantScope('tenant-legacy-default', () => store.getSnapshot());
      const bSnapshot = runWithTenantScope('tenant-b', () => store.getSnapshot());
      assert.ok(aSnapshot.products.some((p) => p.id === productA.id));
      assert.ok(!aSnapshot.products.some((p) => p.id === 'product-b'));
      assert.deepEqual(bSnapshot.products.map((p) => p.id), ['product-b']);
      assert.deepEqual(bSnapshot.warehouses.map((w) => w.id), ['warehouse-b', 'warehouse-b2']);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryProductsPaginated({ search: 'TENANT-A-STORE-SCOPE' })).total, 0);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryLedgerPaginated({ search: 'B only' })).total, 1);
      assert.equal(runWithTenantScope('tenant-b', () => store.queryLedgerPaginated({ search: 'Руководитель' })).total, 0);
    });

    test('foreign product IDs fail closed and cannot change another tenant stock', () => {
      const before = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', productA.id, 'msk');
      assert.throws(() => runWithTenantScope('tenant-b', () => store.adjustStock({
        productId: productA.id,
        warehouseId: 'msk',
        mode: 'in',
        quantity: 4,
        comment: 'cross tenant attempt',
        ...ACTOR,
      })), HttpError);
      const after = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-legacy-default', productA.id, 'msk');
      assert.deepEqual(after, before);
    });

    test('tenant-local company profile and FX history do not cross tenant boundaries', () => {
      runWithTenantScope('tenant-legacy-default', () => store.updateCompanyProfile({ name: 'Tenant A Ltd', inn: '7701234567' }));
      assert.equal(runWithTenantScope('tenant-b', () => store.getCompanyProfile()).name, '');
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getCompanyProfile()).name, 'Tenant A Ltd');
      assert.equal(runWithTenantScope('tenant-b', () => store.getFxHistory()).length, 0);
    });

    test('reservations, transfers, document sequences and FX settings stay tenant-local', () => {
      const sequenceValue = (tenantId: string, name: string) =>
        (db.prepare('SELECT value FROM sequences WHERE tenant_id = ? AND name = ?').get(tenantId, name) as { value: number }).value;
      const aReserveBefore = sequenceValue('tenant-legacy-default', 'reserve');
      const bReserveBefore = sequenceValue('tenant-b', 'reserve');
      const aTransferBefore = sequenceValue('tenant-legacy-default', 'transfer');
      const bTransferSeqBefore = sequenceValue('tenant-b', 'transfer');

      const reserveA = runWithTenantScope('tenant-legacy-default', () => store.createReserve({
        productId: productA.id, warehouseId: 'msk', quantity: 1, clientName: 'A client',
        priceTier: 'wholesale', comment: 'A reservation', ...ACTOR,
      }));
      const reserveB = runWithTenantScope('tenant-b', () => store.createReserve({
        productId: 'product-b', warehouseId: 'warehouse-b', quantity: 1, clientName: 'B client',
        priceTier: 'wholesale', comment: 'B reservation', ...ACTOR,
      }));
      const transferA = runWithTenantScope('tenant-legacy-default', () => store.createTransfer({
        productId: productA.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 1,
        comment: 'A transfer', ...ACTOR,
      }));
      const transferB = runWithTenantScope('tenant-b', () => store.createTransfer({
        productId: 'product-b', fromWarehouse: 'warehouse-b', toWarehouse: 'warehouse-b2',
        quantity: 1, comment: 'B transfer', ...ACTOR,
      }));

      assert.equal(sequenceValue('tenant-legacy-default', 'reserve'), aReserveBefore + 1);
      assert.equal(sequenceValue('tenant-b', 'reserve'), bReserveBefore + 1);
      assert.equal(sequenceValue('tenant-legacy-default', 'transfer'), aTransferBefore + 1);
      assert.equal(sequenceValue('tenant-b', 'transfer'), bTransferSeqBefore + 1);
      assert.match(reserveB.number, /^RES-501$/);
      assert.match(transferB.number, /^MOV-101$/);

      const aSnapshot = runWithTenantScope('tenant-legacy-default', () => store.getSnapshot());
      const bSnapshot = runWithTenantScope('tenant-b', () => store.getSnapshot());
      assert.deepEqual(aSnapshot.reservations.map((item) => item.id), [reserveA.id]);
      assert.deepEqual(bSnapshot.reservations.map((item) => item.id), [reserveB.id]);
      assert.deepEqual(aSnapshot.transfers.map((item) => item.id), [transferA.id]);
      assert.deepEqual(bSnapshot.transfers.map((item) => item.id), [transferB.id]);

      const bStockBefore = db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-b', 'product-b', 'warehouse-b');
      const bReservationBefore = db.prepare('SELECT status FROM reservations WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', reserveB.id);
      const bTransferBefore = db.prepare('SELECT status FROM transfers WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', transferB.id);
      const bLedgerBefore = (db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c;

      assert.throws(() => runWithTenantScope('tenant-legacy-default', () => store.releaseReserve({
        reservationId: reserveB.id, ...ACTOR,
      })), (error) => error instanceof HttpError && error.status === 404);
      assert.throws(() => runWithTenantScope('tenant-legacy-default', () => store.receiveTransfer({
        transferId: transferB.id, ...ACTOR,
      })), (error) => error instanceof HttpError && error.status === 404);
      assert.deepEqual(db.prepare(
        'SELECT stock, transit, reserve FROM stock_levels WHERE tenant_id = ? AND product_id = ? AND warehouse_id = ?',
      ).get('tenant-b', 'product-b', 'warehouse-b'), bStockBefore);
      assert.deepEqual(db.prepare('SELECT status FROM reservations WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', reserveB.id), bReservationBefore);
      assert.deepEqual(db.prepare('SELECT status FROM transfers WHERE tenant_id = ? AND id = ?')
        .get('tenant-b', transferB.id), bTransferBefore);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b'").get() as { c: number }).c, bLedgerBefore);
    });

    test('FX history and inbound review rows remain isolated by tenant', () => {
      runWithTenantScope('tenant-legacy-default', () => store.updateFxSettings({
        manualOverride: 91, markupPercent: 0, ...ACTOR,
      }));
      runWithTenantScope('tenant-b', () => store.updateFxSettings({
        manualOverride: 99, markupPercent: 0, ...ACTOR,
      }));
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getSnapshot().fx.manualOverride), 91);
      assert.equal(runWithTenantScope('tenant-b', () => store.getSnapshot().fx.manualOverride), 99);
      assert.equal(runWithTenantScope('tenant-legacy-default', () => store.getFxHistory()).length, 1);
      assert.equal(runWithTenantScope('tenant-b', () => store.getFxHistory()).length, 1);
      assert.deepEqual(runWithTenantScope('tenant-legacy-default', () => store.listInboundTransitReviewItems()).map((item) => item.id), ['inbound-a']);
      assert.deepEqual(runWithTenantScope('tenant-b', () => store.listInboundTransitReviewItems()).map((item) => item.id), ['inbound-b']);
    });

    const tenantBLedgerCountBeforeCsv = (db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b' AND product_id = 'product-b'").get() as { c: number }).c;
    const tenantBCatalogue = runWithTenantScope('tenant-b', () => store.getProducts());
    const tenantBWarehouses = runWithTenantScope('tenant-b', () => store.listWarehouses().filter((w) => w.isActive));
    const tenantBCsv = serializeCatalogCsv(tenantBCatalogue, tenantBWarehouses);
    runWithTenantScope('tenant-b', () => store.importCsv({
      csvText: tenantBCsv,
      mode: 'replace_all',
      requireWarehouseColumns: true,
      ...ACTOR,
    }));
    test('CSV import replace-all changes only the active tenant and preserves other tenant catalogue', () => {
      assert.ok(runWithTenantScope('tenant-legacy-default', () => store.getProducts()).some((p) => p.id === productA.id));
      assert.deepEqual(runWithTenantScope('tenant-b', () => store.getProducts()).map((p) => p.sku), ['TENANT-B-STORE-SCOPE']);
      assert.equal((db.prepare("SELECT COUNT(*) AS c FROM ledger WHERE tenant_id = 'tenant-b' AND product_id = 'product-b'").get() as { c: number }).c, tenantBLedgerCountBeforeCsv);
    });

    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(db.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
  } finally {
    db.close();
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

  // W1-WH-GRANTS-01: migration, lifecycle, offboarding and both-end transfer enforcement.
  {
    const { store, dbPath, cleanup } = makeStore();
    const product = seedProduct(store, 'GRANT-TRANSFER-1', { msk: 12, spb: 0, rov: 0 });
    const db = new Database(dbPath);
    db.pragma('foreign_keys = ON');
    try {
      test('migration 0011 creates tenant-bound warehouse grants and partial active uniqueness', () => {
        assert.ok(db.prepare("SELECT id FROM _migrations WHERE id = '0011_warehouse_grants'").get());
        assert.deepEqual(db.pragma('foreign_key_check'), []);
        const fks = db.pragma('foreign_key_list(warehouse_grants)') as Array<{ table: string; from: string; to: string }>;
        assert.ok(fks.some((fk) => fk.table === 'memberships' && fk.from === 'membership_id'));
        assert.ok(fks.some((fk) => fk.table === 'warehouses' && fk.from === 'warehouse_id'));
        const indexes = db.pragma('index_list(warehouse_grants)') as Array<{ name: string; unique: number; partial: number }>;
        assert.ok(indexes.some((index) => index.name === 'idx_warehouse_grants_one_active' && index.unique === 1 && index.partial === 1));
        assert.deepEqual(store.listWarehouseGrants('usr-storekeeper'), []);
      });
      const sourceGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Работа с исходным складом',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      test('Director can create an attributed active warehouse grant', () => {
        assert.equal(sourceGrant.grantedByMembershipId, 'usr-director');
        assert.equal(sourceGrant.revokedAt, null);
        assert.equal(sourceGrant.grantReason, 'Работа с исходным складом');
      });
      test('duplicate active grant is idempotent', () => {
        const duplicate = store.grantWarehouseAccess({
          membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Повторный запрос',
          actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
        });
        assert.equal(duplicate.grantId, sourceGrant.grantId);
      });
      test('Manager cannot administer warehouse grants', () => assert.throws(() => store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'rov', reason: 'forbidden',
        actorId: 'usr-manager-1', actorName: 'Менеджер', actorRole: 'manager',
      }), (error) => error instanceof HttpError && error.status === 403));
      const before = store.getProducts().find((item) => item.id === product.id)!;
      const ledgerBefore = store.getSnapshot().ledgerCount;
      test('source-only grant denies transfer before writes', () => {
        assert.throws(() => store.createTransfer({
          productId: product.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2,
          comment: 'source only', actorId: 'usr-storekeeper', actorName: 'Кладовщик', actorRole: 'storekeeper',
        }), (error) => error instanceof HttpError && error.status === 403);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, before.warehouses);
        assert.equal(store.getSnapshot().transfers.length, 0);
        assert.equal(store.getSnapshot().ledgerCount, ledgerBefore);
      });
      const dest = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Работа с целевым складом',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const transfer = store.createTransfer({
        productId: product.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 3,
        comment: 'grant-backed transfer', actorId: 'usr-storekeeper', actorName: 'Кладовщик',
        actorRole: 'storekeeper', membershipId: 'usr-storekeeper',
      });
      test('Warehousekeeper with both grants can dispatch', () => {
        assert.equal(transfer.status, 'in_transit');
        const after = store.getProducts().find((item) => item.id === product.id)!;
        assert.equal(after.warehouses.msk.stock, 9); assert.equal(after.warehouses.spb.transit, 3);
      });
      store.revokeWarehouseGrant({ grantId: dest.grantId, reason: 'Проверка отзыва перед приёмкой',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      const beforeDenied = store.getProducts().find((item) => item.id === product.id)!;
      test('revoked destination grant denies receipt with no side effects', () => {
        assert.throws(() => store.receiveTransfer({
          transferId: transfer.id, actorId: 'usr-storekeeper', actorName: 'Кладовщик',
          actorRole: 'storekeeper', membershipId: 'usr-storekeeper',
        }), (error) => error instanceof HttpError && error.status === 403);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, beforeDenied.warehouses);
        assert.equal(store.getSnapshot().transfers.find((item) => item.id === transfer.id)?.status, 'in_transit');
      });
      store.grantWarehouseAccess({ membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Повторное назначение',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      store.receiveTransfer({ transferId: transfer.id, actorId: 'usr-storekeeper', actorName: 'Кладовщик',
        actorRole: 'storekeeper', membershipId: 'usr-storekeeper' });
      test('Warehousekeeper with both active grants can receive', () => {
        const after = store.getProducts().find((item) => item.id === product.id)!;
        assert.equal(after.warehouses.spb.stock, 3); assert.equal(after.warehouses.spb.transit, 0);
      });
      test('instantReceive is rejected before stock mutation', () => {
        const beforeInstant = store.getProducts().find((item) => item.id === product.id)!;
        assert.throws(() => store.createTransfer({ productId: product.id, fromWarehouse: 'msk', toWarehouse: 'rov',
          quantity: 1, comment: 'instant', instantReceive: true, actorId: 'usr-director',
          actorName: 'Руководитель', actorRole: 'admin' }), (error) => error instanceof HttpError && error.status === 409);
        assert.deepEqual(store.getProducts().find((item) => item.id === product.id)!.warehouses, beforeInstant.warehouses);
      });
      store.grantWarehouseAccess({ membershipId: 'usr-storekeeper', warehouseId: 'rov', reason: 'Дополнительная зона',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin' });
      store.updateTeamMember({ memberId: 'usr-storekeeper', isActive: false, actorMemberId: 'usr-director',
        actorName: 'Руководитель', actorRole: 'admin' });
      const offboarded = store.listWarehouseGrants('usr-storekeeper');
      test('offboarding revokes grants and reactivation does not restore them', () => {
        assert.equal(offboarded.filter((g) => g.revokedAt === null).length, 0);
        const automaticallyRevoked = offboarded.filter((g) => g.revokeReason === 'Членство деактивировано');
        assert.ok(automaticallyRevoked.length >= 2);
        assert.ok(automaticallyRevoked.every((g) => g.revokedByMembershipId === 'usr-director'));
        store.updateTeamMember({ memberId: 'usr-storekeeper', isActive: true, actorMemberId: 'usr-director',
          actorName: 'Руководитель', actorRole: 'admin' });
        assert.equal(store.listWarehouseGrants('usr-storekeeper').filter((g) => g.revokedAt === null).length, 0);
      });
      test('Warehousekeeper reserve create/release/fulfil are denied at store boundary', () => {
        assert.throws(() => store.createReserve({ productId: product.id, warehouseId: 'msk', quantity: 1,
          clientName: 'X', priceTier: 'wholesale', comment: '', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
        assert.throws(() => store.releaseReserve({ reservationId: 'missing', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
        assert.throws(() => store.fulfillReserve({ reservationId: 'missing', actorName: 'Кладовщик', actorRole: 'storekeeper' }),
          (error) => error instanceof HttpError && error.status === 403);
      });
      test('grant and revoke events remain attributed in ledger', () => {
        const history = store.listWarehouseGrants('usr-storekeeper');
        assert.ok(history.length >= 4);
        const events = store.queryLedgerPaginated({ limit: 200 }).items.filter((entry) => entry.details.includes('назначение склада') || entry.details.includes('Назначен склад'));
        assert.ok(events.length >= 4); assert.ok(events.every((entry) => entry.actorId === 'usr-director'));
      });
    } finally { db.close(); store.close(); cleanup(); }
  }


  // W1-WH-PROJECTION-01: least-privilege read projection and grant-derived scope.
  {
    const { store, cleanup } = makeStore();
    try {
      const assignedProduct = seedProduct(store, 'WH-PROJECTION-ASSIGNED', { msk: 10, spb: 4, rov: 0 });
      seedProduct(store, 'WH-PROJECTION-UNASSIGNED', { msk: 0, spb: 0, rov: 7 });
      const sourceGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'msk', reason: 'Projection source',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const destinationGrant = store.grantWarehouseAccess({
        membershipId: 'usr-storekeeper', warehouseId: 'spb', reason: 'Projection destination',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const transfer = store.createTransfer({
        productId: assignedProduct.id, fromWarehouse: 'msk', toWarehouse: 'spb', quantity: 2,
        comment: 'private transfer note', actorId: 'usr-storekeeper', membershipId: 'usr-storekeeper',
        actorName: 'Кладовщик', actorRole: 'storekeeper',
      });
      const reservation = store.createReserve({
        productId: assignedProduct.id, warehouseId: 'msk', quantity: 1, clientName: 'Private customer',
        priceTier: 'wholesale', comment: 'private reservation note',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const ledgerBeforeRead = store.getSnapshot().ledgerCount;
      const snapshot = store.getWarehousekeeperSnapshot('usr-storekeeper');
      test('Warehousekeeper projection is grant-scoped and excludes unassigned-only products', () => {
        assert.deepEqual(snapshot.warehouses.map((w) => w.id), ['msk', 'spb']);
        assert.deepEqual(snapshot.products.map((p) => p.id), [assignedProduct.id]);
        assert.deepEqual(Object.keys(snapshot.products[0].warehouses).sort(), ['msk', 'spb']);
        assert.ok(!('pricesUsd' in snapshot.products[0]));
        assert.ok(!('address' in snapshot.warehouses[0]));
        assert.ok(!('fx' in snapshot) && !('ledgerCount' in snapshot));
        assert.ok(!('teamMembers' in snapshot) && !('accountOptions' in snapshot));
      });
      test('Warehousekeeper transfer and reservation DTOs omit actor, customer and commercial fields', () => {
        assert.deepEqual(snapshot.transfers.map((t) => t.id), [transfer.id]);
        assert.ok(!('comment' in snapshot.transfers[0]) && !('createdBy' in snapshot.transfers[0]));
        assert.deepEqual(snapshot.reservations.map((r) => r.id), [reservation.id]);
        assert.ok(!('clientName' in snapshot.reservations[0]));
        assert.ok(!('priceTier' in snapshot.reservations[0]));
        assert.ok(!('comment' in snapshot.reservations[0]));
        assert.ok(!('createdBy' in snapshot.reservations[0]));
      });
      test('Warehousekeeper paginated product search and counts use assigned operational scope', () => {
        const hidden = store.queryWarehousekeeperProductsPaginated({
          search: 'WH-PROJECTION-UNASSIGNED', page: 1, limit: 10,
        }, 'usr-storekeeper');
        assert.equal(hidden.total, 0);
        const visible = store.queryWarehousekeeperProductsPaginated({
          search: 'WH-PROJECTION-ASSIGNED', page: 1, limit: 10,
        }, 'usr-storekeeper');
        assert.equal(visible.total, 1);
        assert.ok(!('pricesUsd' in visible.items[0]));
      });
      test('Warehousekeeper read projection has no database side effects', () => {
        store.getWarehousekeeperSnapshot('usr-storekeeper');
        store.listWarehousekeeperWarehouses('usr-storekeeper');
        store.queryWarehousekeeperProductsPaginated({}, 'usr-storekeeper');
        assert.equal(store.getSnapshot().ledgerCount, ledgerBeforeRead);
      });
      store.revokeWarehouseGrant({
        grantId: destinationGrant.grantId, reason: 'Destination revoked',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      const afterRevoke = store.getWarehousekeeperSnapshot('usr-storekeeper');
      test('revoked destination grant removes warehouse and cross-warehouse transfer visibility', () => {
        assert.deepEqual(afterRevoke.warehouses.map((w) => w.id), ['msk']);
        assert.deepEqual(afterRevoke.transfers, []);
        assert.deepEqual(Object.keys(afterRevoke.products[0].warehouses), ['msk']);
      });
      store.revokeWarehouseGrant({
        grantId: sourceGrant.grantId, reason: 'Source revoked',
        actorId: 'usr-director', actorName: 'Руководитель', actorRole: 'admin',
      });
      test('no active grants yields an empty operational projection', () => {
        const empty = store.getWarehousekeeperSnapshot('usr-storekeeper');
        assert.deepEqual(empty.warehouses, []);
        assert.deepEqual(empty.products, []);
        assert.deepEqual(empty.transfers, []);
        assert.deepEqual(empty.reservations, []);
      });
      store.updateTeamMember({
        memberId: 'usr-storekeeper', isActive: false, actorMemberId: 'usr-director',
        actorName: 'Руководитель', actorRole: 'admin',
      });
      test('inactive membership cannot obtain the Warehousekeeper projection', () => {
        assert.throws(
          () => store.getWarehousekeeperSnapshot('usr-storekeeper'),
          (error) => error instanceof HttpError && error.status === 403,
        );
      });
    } finally { store.close(); cleanup(); }
  }


});

console.log(`\nВсе тесты пройдены: ${passed}`);


