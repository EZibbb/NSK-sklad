import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { buildCatalogTree } from '../shared/catalogTree.ts';
import type {
  BulkPriceAdjustResult,
  PaginatedResult,
  Product,
  ProductVersionDiffResult,
  ProductVersionReconstructionResult,
  ProductVersionRecord,
} from '../shared/types.ts';
import { HttpError, LEGACY_TENANT_ID, WarehouseStore, runWithTenantScope } from './store.ts';

async function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        server.close(() => reject(new Error('Failed to bind ephemeral port')));
        return;
      }
      const { port } = addr;
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl: string, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/auth/bootstrap`);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server did not become ready at ${baseUrl}`);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-w2-p3a-versioning-'));

try {
  // =========================================================================
  // Part 1: Store & SQLite invariants (AT-043..AT-048)
  // =========================================================================
  const dbPath = path.join(tempDir, 'versioning.sqlite');
  const store = new WarehouseStore(dbPath);
  const rawDb = new Database(dbPath);
  rawDb.pragma('foreign_keys = ON');

  try {
    runWithTenantScope(LEGACY_TENANT_ID, () => {
      const director = store.getTeamMembers().find((m) => m.role === 'admin')!;
      const actor = {
        actorId: director.id,
        actorName: director.name,
        actorRole: 'admin' as const,
      };

      const catSfp = store.createTaxonomyNode({ level: 'category', name: 'SFP+', ...actor });
      const sub10g = store.createTaxonomyNode({ level: 'subcategory', parentId: catSfp.id, name: '10G', ...actor });
      const sgLr = store.createTaxonomyNode({ level: 'subgroup', parentId: sub10g.id, name: 'LR', ...actor });

      // Create 3 products
      const p1 = store.createProduct({
        sku: 'VER-001',
        name: 'Original Transceiver v1',
        categoryId: catSfp.id,
        subcategoryId: sub10g.id,
        subgroupId: sgLr.id,
        minStock: 2,
        pricesUsd: { stop: 100, partner: 120, wholesale: 150, retail: 200, site: 220 },
        initialStock: { msk: 10, spb: 0, rov: 0 },
        ...actor,
      });
      const p2 = store.createProduct({
        sku: 'VER-002',
        name: 'Second Transceiver',
        categoryId: catSfp.id,
        subcategoryId: sub10g.id,
        minStock: 1,
        pricesUsd: { stop: 50, partner: 60, wholesale: 80, retail: 100, site: 110 },
        initialStock: { msk: 0, spb: 0, rov: 0 },
        ...actor,
      });
      const p3Unselected = store.createProduct({
        sku: 'VER-003',
        name: 'Unselected Transceiver',
        categoryId: catSfp.id,
        minStock: 0,
        pricesUsd: { stop: 40, partner: 50, wholesale: 60, retail: 70, site: 80 },
        initialStock: { msk: 0, spb: 0, rov: 0 },
        ...actor,
      });

      // -----------------------------------------------------------------------
      // AT-043 / AC-CR-PRD-004: Immutable document snapshots on reservations & transfers
      // -----------------------------------------------------------------------
      const resv = store.createReserve({
        productId: p1.id,
        warehouseId: 'msk',
        quantity: 2,
        clientName: 'Snapshot Client LLC',
        priceTier: 'wholesale',
        comment: 'Initial reserve',
        ...actor,
      });
      const tr = store.createTransfer({
        productId: p1.id,
        fromWarehouse: 'msk',
        toWarehouse: 'spb',
        quantity: 3,
        comment: 'Initial transfer',
        ...actor,
      });
      assert.equal(resv.productSnapshot?.sku, 'VER-001');
      assert.equal(resv.productSnapshot?.name, 'Original Transceiver v1');
      assert.equal(resv.productSnapshot?.productVersion, 1);
      assert.equal(tr.productSnapshot?.sku, 'VER-001');
      assert.equal(tr.productSnapshot?.name, 'Original Transceiver v1');

      // Mutate product SKU, name, and prices with impersonation + correlation context
      const versionBeforeUpdate = (store.getProductById(p1.id) as Product).version!;
      const p1v2 = store.updateProduct({
        productId: p1.id,
        sku: 'VER-001-RENAMED',
        name: 'Renamed Transceiver v2',
        pricesUsd: { stop: 110, partner: 130, wholesale: 165, retail: 215, site: 235 },
        source: 'ui',
        reason: 'Коррекция наименования и прайса',
        correlationId: 'corr-at044-1',
        impersonatedBy: 'Директор (impersonation)',
        ...actor,
      });
      assert.equal(p1v2.version, versionBeforeUpdate + 1);

      // Re-reading documents MUST still show original captured snapshot (never current card!)
      const snapAfterRename = store.getSnapshot();
      const reloadedResv = snapAfterRename.reservations.find((r) => r.id === resv.id)!;
      assert.equal(reloadedResv.sku, 'VER-001');
      assert.equal(reloadedResv.productName, 'Original Transceiver v1');
      assert.equal(reloadedResv.productSnapshot?.sku, 'VER-001');
      assert.equal(reloadedResv.productSnapshot?.name, 'Original Transceiver v1');

      const reloadedTr = snapAfterRename.transfers.find((t) => t.id === tr.id)!;
      assert.equal(reloadedTr.sku, 'VER-001');
      assert.equal(reloadedTr.productName, 'Original Transceiver v1');
      assert.equal(reloadedTr.productSnapshot?.sku, 'VER-001');

      // SQLite triggers block direct mutation of document product snapshot columns
      assert.throws(
        () => rawDb.prepare("UPDATE reservations SET product_name = 'Tampered' WHERE id = ?").run(resv.id),
        /reservation product snapshot is immutable/,
      );
      assert.throws(
        () => rawDb.prepare("UPDATE transfers SET sku = 'TAMPERED' WHERE id = ?").run(tr.id),
        /transfer product snapshot is immutable/,
      );

      // -----------------------------------------------------------------------
      // AT-044 / AC-CR-PRD-005: Atomic version history, typed diff, no-op guard, rollback
      // -----------------------------------------------------------------------
      const histAfterV2 = store.getProductHistory({ productId: p1.id });
      assert.equal(histAfterV2.total, 2, 'must have v1 create + update event');
      const v2Event = histAfterV2.items[0];
      assert.equal(v2Event.beforeVersion, versionBeforeUpdate);
      assert.equal(v2Event.afterVersion, p1v2.version);
      assert.equal(v2Event.source, 'ui');
      assert.equal(v2Event.reason, 'Коррекция наименования и прайса');
      assert.equal(v2Event.correlationId, 'corr-at044-1');
      assert.equal(v2Event.impersonatedBy, 'Директор (impersonation)');
      assert.equal(v2Event.beforeSnapshot?.sku, 'VER-001');
      assert.equal(v2Event.afterSnapshot.sku, 'VER-001-RENAMED');
      assert.ok(
        v2Event.diff.some((d) => d.field === 'pricesUsd.wholesale' && d.before === 150 && d.after === 165),
        'diff must contain typed numeric before/after',
      );

      // No-op update must NOT increment version or create a spurious version event
      const p1NoOp = store.updateProduct({
        productId: p1.id,
        name: 'Renamed Transceiver v2',
        minStock: 2,
        ...actor,
      });
      assert.equal(p1NoOp.version, p1v2.version, 'no-op update must not increment version');
      assert.equal(store.getProductHistory({ productId: p1.id }).total, 2, 'no-op update must not add version event');

      // Atomic rollback test: simulate failure writing product_versions -> products row MUST roll back!
      rawDb.exec(`
        CREATE TRIGGER test_fail_product_versions_insert
        BEFORE INSERT ON product_versions
        BEGIN
          SELECT RAISE(ABORT, 'simulated version store failure');
        END;
      `);
      try {
        assert.throws(
          () =>
            store.updateProduct({
              productId: p1.id,
              name: 'Should Roll Back',
              ...actor,
            }),
          /simulated version store failure/,
        );
        const afterRollback = store.getProductById(p1.id) as Product;
        assert.equal(afterRollback.name, 'Renamed Transceiver v2', 'product update must roll back atomically');
        assert.equal(afterRollback.version, p1v2.version, 'product version must not advance on version write failure');
      } finally {
        rawDb.exec('DROP TRIGGER test_fail_product_versions_insert;');
      }

      // Create next version for diff & reconstruction
      const p1v3 = store.updateProduct({
        productId: p1.id,
        minStock: 9,
        saleState: 'not_for_sale',
        source: 'api',
        reason: 'Вывод из продажи',
        ...actor,
      });
      assert.equal(p1v3.version, p1v2.version! + 1);

      // -----------------------------------------------------------------------
      // AT-045 / AC-CR-PRD-006: History filters, version diff & faithful reconstruction
      // -----------------------------------------------------------------------
      const filteredBySource = store.getProductHistory({ productId: p1.id, source: 'ui' });
      assert.equal(filteredBySource.total, 1);
      assert.equal(filteredBySource.items[0].afterVersion, p1v2.version);

      const diff1to3 = store.compareProductVersions({ productId: p1.id, fromVersion: 1, toVersion: p1v3.version! });
      assert.equal(diff1to3.fromSnapshot.sku, 'VER-001');
      assert.equal(diff1to3.toSnapshot.sku, 'VER-001-RENAMED');
      assert.ok(diff1to3.diff.some((d) => d.field === 'minStock' && d.before === 2 && d.after === 9));
      assert.ok(diff1to3.diff.some((d) => d.field === 'saleState' && d.before === 'sellable' && d.after === 'not_for_sale'));

      const reconV1 = store.reconstructProductVersion({ productId: p1.id, version: 1 });
      assert.equal(reconV1.completeness, 'complete');
      assert.equal(reconV1.matchedVersion, 1);
      assert.equal(reconV1.snapshot?.name, 'Original Transceiver v1');
      assert.equal(reconV1.snapshot?.saleState, 'sellable');

      // Negative reconstruction: date BEFORE earliest event MUST return incomplete + null (never current product!)
      const reconBeforeHistory = store.reconstructProductVersion({
        productId: p1.id,
        at: '2000-01-01T00:00:00.000Z',
      });
      assert.equal(reconBeforeHistory.completeness, 'incomplete');
      assert.equal(reconBeforeHistory.snapshot, null);

      const reconMissingVersion = store.reconstructProductVersion({ productId: p1.id, version: 99 });
      assert.equal(reconMissingVersion.completeness, 'incomplete');
      assert.equal(reconMissingVersion.snapshot, null);

      // -----------------------------------------------------------------------
      // AT-046 / AC-CR-PRD-007: Append-only storage & compensating events
      // -----------------------------------------------------------------------
      assert.throws(
        () => rawDb.prepare("UPDATE product_versions SET reason = 'Tampered' WHERE version_event_id = ?").run(v2Event.versionEventId),
        /append-only/,
      );
      assert.throws(
        () => rawDb.prepare('DELETE FROM product_versions WHERE version_event_id = ?').run(v2Event.versionEventId),
        /append-only/,
      );

      const comp = store.recordCompensatingProductVersionEvent({
        productId: p1.id,
        compensatesEventId: v2Event.versionEventId,
        reason: 'Исправление комментария по согласованию с руководством',
        correlationId: 'corr-comp-1',
        ...actor,
      });
      assert.equal(comp.eventType, 'compensation');
      assert.equal(comp.compensatesEventId, v2Event.versionEventId);
      // Original v2 event remains untouched
      const originalStillIntact = store
        .getProductHistory({ productId: p1.id })
        .items.find((e) => e.versionEventId === v2Event.versionEventId)!;
      assert.equal(originalStillIntact.reason, 'Коррекция наименования и прайса');

      // Cross-product compensation rejected (404)
      assert.throws(
        () =>
          store.recordCompensatingProductVersionEvent({
            productId: p2.id,
            compensatesEventId: v2Event.versionEventId,
            reason: 'Wrong product',
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 404,
      );

      // -----------------------------------------------------------------------
      // AT-047 / AC-CR-PRD-008: Batch repricing with exact productIds & idempotency
      // -----------------------------------------------------------------------
      // Archive p2 (zero stock) to test archived guard in batch
      store.archiveProduct({ productId: p2.id, reason: 'Archive for batch negative test', ...actor });

      // Negative: duplicate productId -> 400
      assert.throws(
        () =>
          store.bulkAdjustPricesBatch({
            productIds: [p1.id, p1.id],
            tiers: ['retail'],
            percent: 10,
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      // Negative: unknown / foreign productId -> 404
      assert.throws(
        () =>
          store.bulkAdjustPricesBatch({
            productIds: [p1.id, 'prd-nonexistent'],
            tiers: ['retail'],
            percent: 10,
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 404,
      );
      // Negative: archived productId -> 409 (and p1 must remain untouched!)
      assert.throws(
        () =>
          store.bulkAdjustPricesBatch({
            productIds: [p1.id, p2.id],
            tiers: ['retail'],
            percent: 10,
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      assert.equal((store.getProductById(p1.id) as Product).pricesUsd.retail, 215);

      // Positive: batch repricing on exact [p1.id] with idempotencyKey
      const batch1 = store.bulkAdjustPricesBatch({
        productIds: [p1.id],
        tiers: ['retail'],
        percent: 10,
        idempotencyKey: 'batch-idem-001',
        reason: 'Плановая индексация +10%',
        ...actor,
      });
      assert.equal(batch1.replayed, false);
      assert.equal(batch1.updatedCount, 1);
      assert.deepEqual(batch1.requestedProductIds, [p1.id]);
      assert.equal(batch1.items[0].beforePricesUsd.retail, 215);
      assert.equal(batch1.items[0].afterPricesUsd.retail, 236.5);
      // Unselected product p3Unselected MUST remain completely untouched!
      assert.equal((store.getProductById(p3Unselected.id) as Product).pricesUsd.retail, 70);
      assert.equal((store.getProductById(p3Unselected.id) as Product).version, 1);

      // Replay with same idempotencyKey -> replayed: true, NO double adjustment!
      const batchReplay = store.bulkAdjustPricesBatch({
        productIds: [p1.id],
        tiers: ['retail'],
        percent: 10,
        idempotencyKey: 'batch-idem-001',
        ...actor,
      });
      assert.equal(batchReplay.replayed, true);
      assert.equal(batchReplay.batchId, batch1.batchId);
      assert.equal((store.getProductById(p1.id) as Product).pricesUsd.retail, 236.5);

      // Reusing same idempotencyKey with different percent -> 409 conflict
      assert.throws(
        () =>
          store.bulkAdjustPricesBatch({
            productIds: [p1.id],
            tiers: ['retail'],
            percent: 20,
            idempotencyKey: 'batch-idem-001',
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // product_change_batches is append-only
      assert.throws(
        () => rawDb.prepare('DELETE FROM product_change_batches WHERE batch_id = ?').run(batch1.batchId),
        /append-only/,
      );

      // -----------------------------------------------------------------------
      // AT-048 / AC-CR-PRD-009: CSV update_prices records version history & preserves identity
      // -----------------------------------------------------------------------
      store.importCsv({
        csvText:
          'Артикул,Номенклатура,Стоп $,Партнер $,Опт $,Розница $,Сайт,Склад,Транзит,Резерв\r\n' +
          'VER-001-RENAMED,"Renamed Transceiver v2",115,135,170,240,260,0,0,0',
        mode: 'update_prices',
        ...actor,
      });
      const histAfterCsv = store.getProductHistory({ productId: p1.id, source: 'csv_import' });
      assert.equal(histAfterCsv.total, 1);
      assert.equal(histAfterCsv.items[0].afterSnapshot.pricesUsd.retail, 240);
    });
  } finally {
    rawDb.close();
    store.close();
  }

  // =========================================================================
  // Part 2: Deterministic O(N) Catalog Tree (AT-049 / AC-CR-PRD-010)
  // =========================================================================
  const fixtureProducts: Product[] = [];
  const expectedCatOrder: string[] = [];
  for (let c = 0; c < 50; c += 1) {
    const catName = `Категория-${String(50 - c).padStart(2, '0')}`; // intentionally non-alphabetical source order
    expectedCatOrder.push(catName);
    for (let sc = 0; sc < 5; sc += 1) {
      const scName = `Подкатегория-${5 - sc}`;
      for (let i = 0; i < 6; i += 1) {
        fixtureProducts.push({
          id: `prd-tree-${c}-${sc}-${i}`,
          sku: `TREE-${c}-${sc}-${i}`,
          name: `Product ${c}-${sc}-${i}`,
          category: catName,
          subcategory: scName,
          subgroup: i % 2 === 0 ? 'Подгруппа-A' : 'Подгруппа-B',
          minStock: 0,
          pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
          warehouses: { msk: { stock: 2, transit: 1, reserve: 0 } },
          updatedAt: '2026-12-11T00:00:00.000Z',
        });
      }
    }
  }
  const t0 = performance.now();
  const tree = buildCatalogTree(fixtureProducts, 'all');
  const elapsedMs = performance.now() - t0;
  assert.equal(tree.length, 50);
  assert.deepEqual(tree.map((n) => n.label), expectedCatOrder, 'catalog tree must preserve exact source category order');
  assert.deepEqual(
    tree[0].subgroups.map((s) => s.label),
    ['Подкатегория-5', 'Подкатегория-4', 'Подкатегория-3', 'Подкатегория-2', 'Подкатегория-1'],
    'catalog tree must preserve exact source subcategory order',
  );
  assert.deepEqual(
    tree[0].subgroups[0].subcategories.map((sg) => sg.label),
    ['Подгруппа-A', 'Подгруппа-B'],
    'catalog tree must preserve exact source subgroup order',
  );
  assert.equal(tree[0].stats.count, 30);
  assert.equal(tree[0].stats.stock, 60);
  assert.ok(elapsedMs < 200, `O(N) buildCatalogTree on 1500 products took ${elapsedMs.toFixed(2)}ms`);

  // =========================================================================
  // Part 3: HTTP Integration & ACL tests for /api/products/:id/history* & bulk-prices
  // =========================================================================
  const httpDbPath = path.join(tempDir, 'http-versioning.sqlite');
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
      extraHeaders?: Record<string, string>,
    ): Promise<{ status: number; json: unknown }> => {
      const headers: Record<string, string> = { ...(extraHeaders ?? {}) };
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

    const setupRes = await api('POST', '/api/auth/setup', undefined, {
      directorPassword: 'Director-Ver-2026!',
      memberPasswords: {
        'usr-manager-1': 'Manager-Ver-2026!',
        'usr-storekeeper': 'Storekeeper-Ver-2026!',
      },
    });
    assert.equal(setupRes.status, 200, `setup failed: ${JSON.stringify(setupRes.json)} ${childErr}`);
    const dirToken = (setupRes.json as { token: string }).token;

    const mgrToken = (
      (await api('POST', '/api/auth/login', undefined, {
        memberId: 'usr-manager-1',
        password: 'Manager-Ver-2026!',
      })).json as { token: string }
    ).token;

    const skToken = (
      (await api('POST', '/api/auth/login', undefined, {
        memberId: 'usr-storekeeper',
        password: 'Storekeeper-Ver-2026!',
      })).json as { token: string }
    ).token;

    const createRes = await api('POST', '/api/products', dirToken, {
      sku: 'HTTP-VER-001',
      name: 'HTTP Versioned Product v1',
      category: 'Трансиверы',
      subcategory: '',
      minStock: 1,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: 5, spb: 0, rov: 0 },
    });
    assert.equal(createRes.status, 201);
    const prod = createRes.json as Product;

    // PATCH v2 with correlation header & reason
    const patchRes = await api(
      'PATCH',
      `/api/products/${prod.id}`,
      dirToken,
      { name: 'HTTP Versioned Product v2', reason: 'HTTP update' },
      { 'x-correlation-id': 'http-corr-1' },
    );
    assert.equal(patchRes.status, 200);
    assert.equal((patchRes.json as Product).version, 2);

    // ACL: Manager & Storekeeper denied on /history*, /compensate, /bulk-prices
    assert.equal((await api('GET', `/api/products/${prod.id}/history`, mgrToken)).status, 403);
    assert.equal((await api('GET', `/api/products/${prod.id}/history`, skToken)).status, 403);
    assert.equal((await api('GET', `/api/products/${prod.id}/history/diff?fromVersion=1&toVersion=2`, mgrToken)).status, 403);
    assert.equal((await api('GET', `/api/products/${prod.id}/history/reconstruct?version=1`, skToken)).status, 403);
    assert.equal((await api('POST', `/api/products/${prod.id}/history/compensate`, mgrToken, { compensatesEventId: 'x', reason: 'y' })).status, 403);

    // Director reads history, diff, reconstruct, and posts compensating event
    const histRes = await api('GET', `/api/products/${prod.id}/history`, dirToken);
    assert.equal(histRes.status, 200);
    const histPage = histRes.json as PaginatedResult<ProductVersionRecord>;
    assert.equal(histPage.total, 2);
    assert.equal(histPage.items[0].correlationId, 'http-corr-1');

    const diffRes = await api('GET', `/api/products/${prod.id}/history/diff?fromVersion=1&toVersion=2`, dirToken);
    assert.equal(diffRes.status, 200);
    assert.ok((diffRes.json as ProductVersionDiffResult).diff.some((d) => d.field === 'name'));

    const reconRes = await api('GET', `/api/products/${prod.id}/history/reconstruct?version=1`, dirToken);
    assert.equal(reconRes.status, 200);
    assert.equal((reconRes.json as ProductVersionReconstructionResult).snapshot?.name, 'HTTP Versioned Product v1');

    const compRes = await api('POST', `/api/products/${prod.id}/history/compensate`, dirToken, {
      compensatesEventId: histPage.items[0].versionEventId,
      reason: 'HTTP compensating note',
    });
    assert.equal(compRes.status, 201);

    // HTTP batch bulk-prices with Idempotency-Key header
    const bulk1 = await api(
      'POST',
      '/api/products/bulk-prices',
      dirToken,
      { productIds: [prod.id], tiers: ['retail'], percent: 10 },
      { 'Idempotency-Key': 'http-idem-1' },
    );
    assert.equal(bulk1.status, 200);
    assert.equal((bulk1.json as BulkPriceAdjustResult).replayed, false);
    assert.equal((bulk1.json as BulkPriceAdjustResult).updatedCount, 1);

    const bulk2 = await api(
      'POST',
      '/api/products/bulk-prices',
      dirToken,
      { productIds: [prod.id], tiers: ['retail'], percent: 10 },
      { 'Idempotency-Key': 'http-idem-1' },
    );
    assert.equal(bulk2.status, 200);
    assert.equal((bulk2.json as BulkPriceAdjustResult).replayed, true);
  } finally {
    child.kill('SIGTERM');
    await new Promise<void>((resolve) => {
      if (child.exitCode !== null) return resolve();
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch { /* already exited */ }
        resolve();
      }, 3000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  console.log('W2-P3a product versioning, immutable snapshots, batch repricing & O(N) catalog tree tests passed (AT-043..AT-049).');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
