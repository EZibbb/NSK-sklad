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
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WarehouseStore, HttpError } from './store.ts';

const ACTOR = { actorName: 'Тест', actorRole: 'admin' as const };

function makeStore(): { store: WarehouseStore; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsk-test-'));
  const store = new WarehouseStore(path.join(dir, 'test.sqlite'));
  return { store, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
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
    assert.ok(snap.teamMembers.length >= 4);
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
  cleanup();
}

// 7. Журнал: без обрезки до 500 записей
{
  const { store, cleanup } = makeStore();
  const p = seedProduct(store, 'LEDGER-CHK', { msk: 2000, spb: 0, rov: 0 });
  for (let i = 0; i < 600; i += 1) {
    store.adjustStock({ productId: p.id, warehouseId: 'msk', mode: 'in', quantity: 1, comment: `i=${i}`, ...ACTOR });
  }
  test('журнал хранится без лимита 500', () => {
    const snap = store.getSnapshot();
    assert.ok(snap.ledger.length > 600, `ожидалось > 600, получено ${snap.ledger.length}`);
  });
  cleanup();
}

// 8. Последний администратор не удаляется
{
  const { store, cleanup } = makeStore();
  test('удаление последнего администратора запрещено', () => {
    assert.throws(
      () => store.removeTeamMember('usr-director'),
      (e) => e instanceof HttpError && e.status === 409,
    );
  });
  const added = store.addTeamMember({ name: 'Второй админ', role: 'admin', title: '', pin: '1234' });
  store.removeTeamMember('usr-director');
  test('при наличии второго админа удаление работает', () => {
    const members = store.getTeamMembers();
    assert.ok(!members.some((m) => m.id === 'usr-director'));
    assert.ok(members.some((m) => m.id === added.id));
  });
  test('ПИН хранится только в виде хеша', () => {
    const raw = store.getTeamMembers().find((m) => m.id === added.id)!;
    assert.equal(raw.hasPin, true);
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
    const snap = store.getSnapshot();
    const whActions = snap.ledger.filter((e) => e.action.startsWith('warehouse_'));
    assert.ok(whActions.length >= 4, `ожидалось >= 4 записей о складах, получено ${whActions.length}`);
  });
  cleanup();
}

console.log(`\nВсе тесты пройдены: ${passed}`);
