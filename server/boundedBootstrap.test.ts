import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LEGACY_TENANT_ID, WarehouseStore, runWithTenantScope } from './store.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-at146-bootstrap-'));
const dbPath = path.join(tmpDir, 'bootstrap.sqlite');

try {
  const store = new WarehouseStore(dbPath);
  runWithTenantScope(LEGACY_TENANT_ID, () => {
    const warehouses = store.listWarehouses();
    const wh1 = warehouses[0].id;
    const wh2 = warehouses[1]?.id ?? wh1;
    const directorMembership = store.getTeamMembers().find((m) => m.role === 'admin')!;
    const managerMembership = store.getTeamMembers().find((m) => m.role === 'manager')!;
    const storekeeperMembership = store.getTeamMembers().find((m) => m.role === 'storekeeper')!;

    // Baseline bootstrap size before adding many growing records
    const beforeBootstrap = store.getBoundedBootstrapState('admin', directorMembership.id);
    assert.equal(beforeBootstrap.bounded, true);
    assert.equal('products' in beforeBootstrap, false, 'bootstrap must not embed products collection');
    assert.equal('transfers' in beforeBootstrap, false, 'bootstrap must not embed transfers collection');
    assert.equal('reservations' in beforeBootstrap, false, 'bootstrap must not embed reservations collection');
    assert.equal('ledger' in beforeBootstrap, false, 'bootstrap must not embed ledger collection');
    const beforeBytes = Buffer.byteLength(JSON.stringify(beforeBootstrap), 'utf8');

    // Register taxonomy path (D008 strict controlled taxonomy)
    const sfpCat = store.createTaxonomyNode({
      level: 'category',
      name: 'SFP+',
      actorId: directorMembership.id,
      actorName: directorMembership.name,
      actorRole: 'admin',
    });
    store.createTaxonomyNode({
      level: 'subcategory',
      parentId: sfpCat.id,
      name: '10G',
      actorId: directorMembership.id,
      actorName: directorMembership.name,
      actorRole: 'admin',
    });

    // Create 25 products, 12 reservations, and 12 transfers
    const createdProducts: string[] = [];
    for (let i = 0; i < 25; i += 1) {
      const p = store.createProduct({
        sku: `AT146-SKU-${String(i + 1).padStart(3, '0')}`,
        name: `AT-146 Bounded Product ${i + 1}`,
        category: 'SFP+',
        subgroup: '',
        subcategory: '10G',
        minStock: 1,
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        initialStock: { [wh1]: 50 },
        actorId: directorMembership.id,
        actorName: directorMembership.name,
        actorRole: 'admin',
      });
      createdProducts.push(p.id);
    }
    for (let i = 0; i < 12; i += 1) {
      store.createReserve({
        productId: createdProducts[i],
        warehouseId: wh1,
        quantity: 1,
        clientName: `AT-146 Client ${i + 1}`,
        priceTier: 'wholesale',
        comment: '',
        actorId: directorMembership.id,
        actorName: directorMembership.name,
        actorRole: 'admin',
      });
      if (wh2 !== wh1) {
        store.createTransfer({
          productId: createdProducts[i],
          fromWarehouse: wh1,
          toWarehouse: wh2,
          quantity: 1,
          comment: `AT-146 Transfer ${i + 1}`,
          instantReceive: false,
          actorId: directorMembership.id,
          actorName: directorMembership.name,
          actorRole: 'admin',
        });
      }
    }

    // AT-146 negative: bootstrap payload remains strictly bounded (O(1) size) despite growing collections
    const afterBootstrap = store.getBoundedBootstrapState('admin', directorMembership.id);
    const afterBytes = Buffer.byteLength(JSON.stringify(afterBootstrap), 'utf8');
    assert.equal(afterBootstrap.bounded, true);
    assert.ok(afterBootstrap.counts.products >= 25);
    assert.ok(afterBootstrap.counts.activeReserves >= 12);
    assert.ok(afterBootstrap.counts.ledger >= 37);
    assert.ok(
      Math.abs(afterBytes - beforeBytes) < 128,
      `bootstrap payload grew unexpectedly from ${beforeBytes}B to ${afterBytes}B`,
    );

    // Role-scoped bootstrap checks: manager has restricted FX and 0 other-actor reserves; storekeeper has null FX
    const managerBootstrap = store.getBoundedBootstrapState('manager', managerMembership.id);
    assert.equal(managerBootstrap.fx?.source, 'restricted');
    assert.equal(managerBootstrap.counts.activeReserves, 0);
    assert.equal(managerBootstrap.teamMembers.length, 0);

    const storekeeperBootstrap = store.getBoundedBootstrapState('storekeeper', storekeeperMembership.id);
    assert.equal(storekeeperBootstrap.fx, null);
    assert.equal(storekeeperBootstrap.counts.products, 0, 'storekeeper with no grants sees 0 products');
    assert.equal(storekeeperBootstrap.teamMembers.length, 0);

    // AT-146 positive: paginated transfers & reservations with strict limit cap (<= 100)
    const resPage1 = store.queryReservationsPaginated({ page: 1, limit: 5 }, 'admin', directorMembership.id);
    assert.equal(resPage1.items.length, 5);
    assert.equal(resPage1.total, 12);
    assert.equal(resPage1.totalPages, 3);
    assert.equal(resPage1.page, 1);

    const resCapped = store.queryReservationsPaginated({ page: 1, limit: 99999 }, 'admin', directorMembership.id);
    assert.equal(resCapped.limit, 100, 'unbounded limit request must be capped at 100');

    const mgrRes = store.queryReservationsPaginated({ page: 1, limit: 10 }, 'manager', managerMembership.id);
    assert.equal(mgrRes.total, 0, 'manager only sees own reservations');

    if (wh2 !== wh1) {
      const trPage1 = store.queryTransfersPaginated({ page: 1, limit: 5 }, 'admin', directorMembership.id);
      assert.equal(trPage1.items.length, 5);
      assert.equal(trPage1.total, 12);
      assert.equal(trPage1.totalPages, 3);

      const trCapped = store.queryTransfersPaginated({ page: 1, limit: 99999 }, 'admin', directorMembership.id);
      assert.equal(trCapped.limit, 100, 'unbounded transfer limit request must be capped at 100');
    }

    // Grant storekeeper access to wh1 and verify least-privilege reservation DTO via paginated query
    store.grantWarehouseAccess({
      membershipId: storekeeperMembership.id,
      warehouseId: wh1,
      reason: 'AT-146 test grant',
      actorId: directorMembership.id,
      actorName: directorMembership.name,
      actorRole: 'admin',
    });
    const skRes = store.queryReservationsPaginated({ page: 1, limit: 5 }, 'storekeeper', storekeeperMembership.id);
    assert.equal(skRes.items.length, 5);
    assert.equal('clientName' in skRes.items[0], false, 'storekeeper paginated reservation omits clientName');
    assert.equal('priceTier' in skRes.items[0], false, 'storekeeper paginated reservation omits priceTier');
  });

  store.close();
  console.log('Bounded bootstrap & paginated resource tests (AT-146) passed.');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
