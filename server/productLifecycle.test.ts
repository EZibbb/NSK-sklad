/**
 * Wave 2 — W2-P1 acceptance & regression test suite:
 * - AC-CR-PRD-001 (AT-040): immutable internal product identity & tenant-scoped SKU uniqueness (active + archived)
 * - AC-CR-PRD-002 (AT-041) & D007: controlled archive/restore, saleState ('sellable' | 'not_for_sale'), strict preconditions
 * - AC-CR-PRD-003 (AT-042): referential integrity, historical reference resolution, SQLite hard-delete prevention
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { HttpError, LEGACY_TENANT_ID, WarehouseStore, runWithTenantScope } from './store.ts';
import type { Product } from '../shared/types.ts';

async function findAvailablePort(): Promise<number> {
  const probe = net.createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => resolve());
  });
  const address = probe.address();
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    throw new Error('Unable to reserve a local test port');
  }
  const availablePort = address.port;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => (error ? reject(error) : resolve()));
  });
  return availablePort;
}

async function waitForServer(baseUrl: string, timeoutMs = 15000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/bootstrap`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Timed out waiting for server to start');
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-w2-p1-'));

try {
  // =========================================================================
  // Part 1: Store & SQLite invariants (AT-040, AT-041, AT-042, D007)
  // =========================================================================
  const dbPath = path.join(tempDir, 'store-lifecycle.sqlite');
  const store = new WarehouseStore(dbPath);
  const rawDb = new Database(dbPath);

  try {
    runWithTenantScope(LEGACY_TENANT_ID, () => {
      const director = store.getTeamMembers().find((m) => m.role === 'admin')!;
      const actor = {
        actorId: director.id,
        actorName: director.name,
        actorRole: 'admin' as const,
      };

      // Register controlled taxonomy (D008 strict directory)
      const sfpCat = store.createTaxonomyNode({ level: 'category', name: 'SFP+', ...actor });
      store.createTaxonomyNode({ level: 'subcategory', parentId: sfpCat.id, name: '10G', ...actor });

      // AT-040: opaque UUID product IDs independent of SKU, name, or timestamp
      const p1 = store.createProduct({
        sku: '  SFP-10G  LR ',
        name: 'Transceiver 10G LR',
        category: 'SFP+',
        subgroup: '',
        subcategory: '10G',
        minStock: 2,
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        initialStock: { msk: 5, spb: 0, rov: 0 },
        ...actor,
      });
      const p2 = store.createProduct({
        sku: 'СФП-10G-КИР',
        name: 'Кириллический артикул',
        category: 'SFP+',
        subgroup: '',
        subcategory: '10G',
        minStock: 0,
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        initialStock: { msk: 0, spb: 0, rov: 0 },
        ...actor,
      });
      assert.match(p1.id, /^prd-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      assert.match(p2.id, /^prd-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      assert.notEqual(p1.id, p2.id);
      assert.equal(p1.saleState, 'sellable');
      assert.equal(p1.isArchived, false);
      assert.equal(p1.version, 1);

      // AT-040 negative: case-insensitive, whitespace-normalized, and Cyrillic SKU collisions fail with 409 even with different name
      assert.throws(
        () =>
          store.createProduct({
            sku: 'sfp-10g lr',
            name: 'Completely Different Name',
            category: 'SFP+',
            subgroup: '',
            subcategory: '10G',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      assert.throws(
        () =>
          store.createProduct({
            sku: 'сфп-10g-кир',
            name: 'Дубликат кириллицы',
            category: 'SFP+',
            subgroup: '',
            subcategory: '10G',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // Link reservation, transfer, and ledger to p1, then rename + change SKU + update via CSV
      const reserve = store.createReserve({
        productId: p1.id,
        warehouseId: 'msk',
        quantity: 2,
        clientName: 'Historical Client',
        priceTier: 'wholesale',
        comment: 'AT-040 link',
        ...actor,
      });
      const transfer = store.createTransfer({
        productId: p1.id,
        fromWarehouse: 'msk',
        toWarehouse: 'spb',
        quantity: 1,
        comment: 'AT-040 transfer',
        instantReceive: false,
        ...actor,
      });

      const renamed = store.updateProduct({
        productId: p1.id,
        sku: 'SFP-10G-LR-NEW',
        name: 'Transceiver 10G LR Renamed',
        ...actor,
      });
      assert.equal(renamed.id, p1.id, 'productId must stay immutable across SKU/name change');

      // CSV update_prices matches by normalized SKU and preserves productId
      const csvUpdate = [
        'Артикул,Номенклатура,Категория,Подкатегория,Стоп $,Партнер $,Опт $,Розница $,Сайт $',
        'sfp-10g-lr-new,Transceiver 10G LR CSV,SFP+,10G,11,13,16,21,23',
      ].join('\n');
      const importRes = store.importCsv({ csvText: csvUpdate, mode: 'update_prices', ...actor });
      assert.equal(importRes.updatedCount, 1);
      assert.equal(importRes.importedCount, 0);
      const afterCsv = store.getProductById(p1.id) as Product;
      assert.equal(afterCsv.id, p1.id);
      assert.equal(afterCsv.pricesUsd.wholesale, 16);

      // Historical references still point to the exact same productId
      const resRow = rawDb.prepare('SELECT product_id FROM reservations WHERE id = ?').get(reserve.id) as { product_id: string };
      const trRow = rawDb.prepare('SELECT product_id FROM transfers WHERE id = ?').get(transfer.id) as { product_id: string };
      assert.equal(resRow.product_id, p1.id);
      assert.equal(trRow.product_id, p1.id);

      // DB-level identity immutability trigger
      assert.throws(
        () => rawDb.prepare('UPDATE products SET id = ? WHERE id = ?').run('prd-mutated', p1.id),
        /product identity \(id, tenant_id\) is immutable/,
      );

      // D007: saleState = 'not_for_sale' blocks new reserves while allowing stock/transfer/reserve closeout
      const notForSale = store.updateProduct({
        productId: p1.id,
        saleState: 'not_for_sale',
        expectedVersion: afterCsv.version,
        ...actor,
      });
      assert.equal(notForSale.saleState, 'not_for_sale');
      assert.throws(
        () =>
          store.createReserve({
            productId: p1.id,
            warehouseId: 'msk',
            quantity: 1,
            clientName: 'Blocked Client',
            priceTier: 'retail',
            comment: '',
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409,
        'not_for_sale product must reject new reservations',
      );

      // AT-041 negative: archive blocked by active reservation
      assert.throws(
        () => store.archiveProduct({ productId: p1.id, reason: 'Try early', ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /активные резервы/i.test(err.message),
      );
      store.releaseReserve({ reservationId: reserve.id, ...actor });

      // AT-041 negative: archive blocked by in_transit transfer
      assert.throws(
        () => store.archiveProduct({ productId: p1.id, reason: 'Try early', ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /перемещения в пути/i.test(err.message),
      );
      store.receiveTransfer({ transferId: transfer.id, ...actor });

      // AT-041 negative: archive blocked by nonzero stock (4 on msk, 1 on spb)
      assert.throws(
        () => store.archiveProduct({ productId: p1.id, reason: 'Try with stock', ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /ненулевыми складскими остатками/i.test(err.message),
      );

      // Clear remaining stock (allowed while not_for_sale!)
      store.adjustStock({ productId: p1.id, warehouseId: 'msk', mode: 'out', quantity: 4, comment: 'Clear msk', ...actor });
      store.adjustStock({ productId: p1.id, warehouseId: 'spb', mode: 'out', quantity: 1, comment: 'Clear spb', ...actor });

      // AT-041 negative: archive blocked by open inbound_transit_review_items matching normalized SKU
      rawDb.prepare(`
        INSERT INTO inbound_transit_review_items
          (id, tenant_id, source_hash, source_file_name, source_row, sku, product_name, quantity, status, created_at, updated_at)
        VALUES ('inb-block-1', ?, 'hash-1', 'inb.csv', 1, 'sfp-10g-lr-new', 'Test', 3, 'requires_details', ?, ?)
      `).run(LEGACY_TENANT_ID, new Date().toISOString(), new Date().toISOString());
      assert.throws(
        () => store.archiveProduct({ productId: p1.id, reason: 'Blocked by inbound', ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /входящего транзита/i.test(err.message),
      );
      rawDb.prepare("UPDATE inbound_transit_review_items SET status = 'closed_without_shipment' WHERE id = 'inb-block-1'").run();

      // Stale expectedVersion check on archive
      const latestP1 = store.getProductById(p1.id) as Product;
      assert.throws(
        () => store.archiveProduct({ productId: p1.id, expectedVersion: (latestP1.version ?? 1) - 1, ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /Конфликт версий/i.test(err.message),
      );

      // AT-041 positive: clean archive succeeds with actor/time/reason
      const archived = store.archiveProduct({
        productId: p1.id,
        reason: 'Модель снята с производства',
        expectedVersion: latestP1.version,
        ...actor,
      });
      assert.equal(archived.id, p1.id);
      assert.equal(archived.isArchived, true);
      assert.equal(archived.archiveReason, 'Модель снята с производства');
      assert.equal(archived.archivedByMembershipId, director.id);
      assert.ok(archived.archivedAt);

      // AT-042 positive: archived product excluded from active catalog by default, resolvable by ID
      assert.ok(!store.getProducts().some((p) => p.id === p1.id));
      assert.ok(!store.queryProductsPaginated({ status: 'active' }).items.some((p) => p.id === p1.id));
      assert.ok(store.queryProductsPaginated({ status: 'archived' }).items.some((p) => p.id === p1.id));
      const resolvedArchived = store.getProductById(p1.id) as Product;
      assert.equal(resolvedArchived.id, p1.id);
      assert.equal(resolvedArchived.isArchived, true);

      // AT-040 / AT-041 negative: archived SKU can NEVER be reused in create, update, or CSV update_prices
      assert.throws(
        () =>
          store.createProduct({
            sku: 'sfp-10g-lr-new',
            name: 'Attempt SKU reuse',
            category: 'SFP+',
            subgroup: '',
            subcategory: '10G',
            pricesUsd: { stop: 1, partner: 2, wholesale: 3, retail: 4, site: 5 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409 && /архивной/i.test(err.message),
      );
      assert.throws(
        () =>
          store.updateProduct({
            productId: p2.id,
            sku: 'SFP-10G-LR-NEW',
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409 && /архивной/i.test(err.message),
      );
      assert.throws(
        () => store.importCsv({ csvText: csvUpdate, mode: 'update_prices', ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /архивной/i.test(err.message),
      );
      // Editing an archived product directly is blocked until restored
      assert.throws(
        () => store.updateProduct({ productId: p1.id, name: 'Edit while archived', ...actor }),
        (err) => err instanceof HttpError && err.status === 409 && /архиве/i.test(err.message),
      );

      // AT-042 negative: hard-delete is blocked at SQLite DB level
      assert.throws(
        () => rawDb.prepare('DELETE FROM products WHERE id = ?').run(p1.id),
        /products cannot be hard-deleted/,
      );
      assert.throws(
        () => rawDb.prepare('DELETE FROM products WHERE id = ?').run(p2.id),
        /products cannot be hard-deleted/,
      );

      // Add a new warehouse while p1 is archived, then restore p1
      const newWh = store.createWarehouse({
        code: 'EKB',
        city: 'Екатеринбург',
        shortName: 'ЕКБ',
        address: 'ул. Ленина, 1',
        ...actor,
      });

      // AT-041 positive: restore returns the EXACT same productId without creating duplicates
      const restored = store.restoreProduct({
        productId: p1.id,
        reason: 'Возврат по запросу клиента',
        expectedVersion: archived.version,
        ...actor,
      });
      assert.equal(restored.id, p1.id);
      assert.equal(restored.isArchived, false);
      assert.equal(restored.restoredByMembershipId, director.id);
      assert.ok(restored.restoredAt);
      assert.deepEqual(restored.warehouses[newWh.id], { stock: 0, transit: 0, reserve: 0 });
      assert.equal(
        (rawDb.prepare('SELECT COUNT(*) AS c FROM products WHERE tenant_id = ? AND sku_normalized = ?')
          .get(LEGACY_TENANT_ID, 'sfp-10g-lr-new') as { c: number }).c,
        1,
      );

      // Verify audit_events captured both product_archive and product_restore
      const auditActions = (
        rawDb
          .prepare('SELECT action FROM audit_events WHERE tenant_id = ? AND product_id = ? ORDER BY chain_seq ASC')
          .all(LEGACY_TENANT_ID, p1.id) as Array<{ action: string }>
      ).map((r) => r.action);
      assert.ok(auditActions.includes('product_create'));
      assert.ok(auditActions.includes('product_archive'));
      assert.ok(auditActions.includes('product_restore'));

      // Verify foreign_key_check & integrity_check
      assert.deepEqual(rawDb.pragma('foreign_key_check'), []);
      assert.deepEqual(rawDb.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
    });

    // Cross-tenant SKU independence: Tenant B may use the exact same SKU as Tenant A
    rawDb.prepare(`
      INSERT INTO tenants (tenant_id, name, status, created_at)
      VALUES ('tenant-b', 'Tenant B', 'active', ?)
    `).run(new Date().toISOString());
    rawDb.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('wh-b-1', 'tenant-b', 'B1', 'City B', 'B1', '', 1, 0, ?)
    `).run(new Date().toISOString());
    rawDb.prepare(`
      INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
      VALUES ('user:dir-b', 'dir_b', NULL, 0, NULL, 0, 'active', ?)
    `).run(new Date().toISOString());
    rawDb.prepare(`
      INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
      VALUES ('mem-dir-b', 'tenant-b', 'user:dir-b', 'Director B', 'admin', 'Director', 'active', ?)
    `).run(new Date().toISOString());

    runWithTenantScope('tenant-b', () => {
      const sfpCatB = store.createTaxonomyNode({
        level: 'category',
        name: 'SFP+',
        actorId: 'mem-dir-b',
        actorName: 'Director B',
        actorRole: 'admin',
      });
      store.createTaxonomyNode({
        level: 'subcategory',
        parentId: sfpCatB.id,
        name: '10G',
        actorId: 'mem-dir-b',
        actorName: 'Director B',
        actorRole: 'admin',
      });
      const tenantBProduct = store.createProduct({
        sku: 'SFP-10G-LR-NEW',
        name: 'Same SKU in Tenant B',
        category: 'SFP+',
        subgroup: '',
        subcategory: '10G',
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        initialStock: { 'wh-b-1': 0 },
        actorId: 'mem-dir-b',
        actorName: 'Director B',
        actorRole: 'admin',
      });
      assert.equal(tenantBProduct.sku, 'SFP-10G-LR-NEW');
    });
  } finally {
    rawDb.close();
    store.close();
  }

  // =========================================================================
  // Part 2: HTTP integration tests for /api/products lifecycle & ACL
  // =========================================================================
  const httpDbPath = path.join(tempDir, 'http-lifecycle.sqlite');
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ['./node_modules/tsx/dist/cli.mjs', 'server.ts'],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DB_PATH: httpDbPath,
        PORT: String(port),
        OPTICSTOCK_API_ONLY: '1',
        NODE_ENV: 'test',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let childErr = '';
  child.stderr.on('data', (chunk) => { childErr += chunk.toString(); });

  try {
    await waitForServer(baseUrl);

    const api = async (
      method: string,
      urlPath: string,
      token?: string,
      body?: unknown,
    ): Promise<{ status: number; json: unknown }> => {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, json };
    };

    // Initial setup for director + manager + storekeeper
    const setupRes = await api('POST', '/api/auth/setup', undefined, {
      directorPassword: 'Director-W2-2026!',
      memberPasswords: {
        'usr-manager-1': 'Manager-W2-2026!',
        'usr-storekeeper': 'Storekeeper-W2-2026!',
      },
    });
    assert.equal(setupRes.status, 200, `initial setup failed: ${JSON.stringify(setupRes.json)} ${childErr}`);
    const dirToken = (setupRes.json as { token: string }).token;

    const mgrLogin = await api('POST', '/api/auth/login', undefined, {
      memberId: 'usr-manager-1',
      password: 'Manager-W2-2026!',
    });
    assert.equal(mgrLogin.status, 200);
    const mgrToken = (mgrLogin.json as { token: string }).token;

    const skLogin = await api('POST', '/api/auth/login', undefined, {
      memberId: 'usr-storekeeper',
      password: 'Storekeeper-W2-2026!',
    });
    assert.equal(skLogin.status, 200);
    const skToken = (skLogin.json as { token: string }).token;

    // Register controlled taxonomy nodes (D008 strict directory)
    const httpCatRes = await api('POST', '/api/taxonomy/nodes', dirToken, {
      level: 'category',
      name: 'SFP+',
    });
    assert.equal(httpCatRes.status, 201);
    const httpCat = httpCatRes.json as { id: string };
    const httpSubcatRes = await api('POST', '/api/taxonomy/nodes', dirToken, {
      level: 'subcategory',
      parentId: httpCat.id,
      name: '10G',
    });
    assert.equal(httpSubcatRes.status, 201);

    // Create product via HTTP
    const createRes = await api('POST', '/api/products', dirToken, {
      sku: 'HTTP-W2-001',
      name: 'HTTP Lifecycle Test Product',
      category: 'SFP+',
      subcategory: '10G',
      minStock: 1,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: 2, spb: 0, rov: 0 },
    });
    assert.equal(createRes.status, 201);
    const created = createRes.json as Product;
    assert.match(created.id, /^prd-[0-9a-f-]{36}$/);
    assert.equal(created.saleState, 'sellable');

    // Manager & Storekeeper cannot view archived catalog or archive/restore
    assert.equal((await api('GET', '/api/products?status=archived', mgrToken)).status, 403);
    assert.equal((await api('GET', '/api/products?status=archived', skToken)).status, 403);
    assert.equal((await api('POST', `/api/products/${created.id}/archive`, mgrToken, {})).status, 403);
    assert.equal((await api('POST', `/api/products/${created.id}/restore`, mgrToken, {})).status, 403);

    // Toggle saleState -> not_for_sale, block reserve, clear stock, then archive via POST /archive
    const patchRes = await api('PATCH', `/api/products/${created.id}`, dirToken, {
      saleState: 'not_for_sale',
      expectedVersion: created.version,
    });
    assert.equal(patchRes.status, 200);
    assert.equal((patchRes.json as Product).saleState, 'not_for_sale');

    const blockedReserve = await api('POST', '/api/reserves', dirToken, {
      productId: created.id,
      warehouseId: 'msk',
      quantity: 1,
      clientName: 'Should Fail',
      priceTier: 'retail',
      comment: '',
    });
    assert.equal(blockedReserve.status, 409);

    // Archive rejected while stock = 2
    assert.equal(
      (await api('POST', `/api/products/${created.id}/archive`, dirToken, { reason: 'Too early' })).status,
      409,
    );

    // Zero stock and archive
    const clearRes = await api('POST', '/api/stock/adjust', dirToken, {
      productId: created.id,
      warehouseId: 'msk',
      mode: 'out',
      quantity: 2,
      comment: 'Clear before archive',
    });
    assert.equal(clearRes.status, 200);

    const archRes = await api('POST', `/api/products/${created.id}/archive`, dirToken, {
      reason: 'HTTP archive test',
    });
    assert.equal(archRes.status, 200);
    const archivedHttp = archRes.json as Product;
    assert.equal(archivedHttp.isArchived, true);
    assert.equal(archivedHttp.archiveReason, 'HTTP archive test');

    // Active list hides archived; archived list shows it; GET /api/products/:id resolves it
    const activeList = (await api('GET', '/api/products', dirToken)).json as { items: Product[] };
    assert.ok(!activeList.items.some((p) => p.id === created.id));
    const archivedList = (await api('GET', '/api/products?status=archived', dirToken)).json as { items: Product[] };
    assert.ok(archivedList.items.some((p) => p.id === created.id));

    const getByIdDir = await api('GET', `/api/products/${created.id}`, dirToken);
    assert.equal(getByIdDir.status, 200);
    assert.equal((getByIdDir.json as Product).isArchived, true);

    // Manager GET /api/products/:id resolves historical reference with redacted prices/warehouses
    const getByIdMgr = await api('GET', `/api/products/${created.id}`, mgrToken);
    assert.equal(getByIdMgr.status, 200);
    const mgrProd = getByIdMgr.json as Product;
    assert.equal(mgrProd.id, created.id);
    assert.equal(mgrProd.isArchived, true);
    assert.equal(mgrProd.pricesUsd.stop, null);
    assert.deepEqual(mgrProd.warehouses, {});

    // Storekeeper without warehouse grant gets 404 (no existence leak)
    const getByIdSk = await api('GET', `/api/products/${created.id}`, skToken);
    assert.equal(getByIdSk.status, 404);

    // Restore via HTTP returns same productId
    const restoreRes = await api('POST', `/api/products/${created.id}/restore`, dirToken, {
      reason: 'HTTP restore test',
      expectedVersion: archivedHttp.version,
    });
    assert.equal(restoreRes.status, 200);
    const restoredHttp = restoreRes.json as Product;
    assert.equal(restoredHttp.id, created.id);
    assert.equal(restoredHttp.isArchived, false);

    // DELETE /api/products/:id performs soft archive (never hard delete)
    const delRes = await api('DELETE', `/api/products/${created.id}`, dirToken);
    assert.equal(delRes.status, 200);
    assert.equal((delRes.json as { ok: boolean; product: Product }).ok, true);
    assert.equal((delRes.json as { ok: boolean; product: Product }).product.isArchived, true);
  } finally {
    child.kill('SIGTERM');
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        resolve();
      }, 3000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  console.log('W2-P1 product identity, SKU uniqueness, saleState, archive/restore & hard-delete protection tests passed (AT-040, AT-041, AT-042).');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
