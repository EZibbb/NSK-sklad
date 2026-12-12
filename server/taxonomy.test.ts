import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  TAXONOMY_CLEAR_TOKEN,
  type Product,
  type TaxonomyAlias,
  type TaxonomyCatalog,
  type TaxonomyNode,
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

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-w2-p2-taxonomy-'));

try {
  // =========================================================================
  // Part 1: Store & SQLite invariants (W2-P2, D008 Variant B, AC-CR-PRD-012 / AT-050)
  // =========================================================================
  const dbPath = path.join(tempDir, 'store-taxonomy.sqlite');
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

      // 1. Default seeded root category exists
      const initialCatalog = store.listTaxonomy({ includeArchived: true, includeAliases: true });
      const defaultCat = initialCatalog.nodes.find((n) => n.level === 'category' && n.name === 'Трансиверы');
      assert.ok(defaultCat, 'default root category Трансиверы must be seeded');
      assert.match(defaultCat.id, /^tax-/);

      // 2. 3-level controlled hierarchy CRUD: category -> subcategory -> subgroup
      const catSfp = store.createTaxonomyNode({
        level: 'category',
        name: '  SFP+  Модули ',
        ...actor,
      });
      assert.equal(catSfp.name, 'SFP+ Модули');
      assert.equal(catSfp.parentId, null);
      assert.equal(catSfp.status, 'active');
      assert.match(catSfp.id, /^tax-[0-9a-f-]{36}$/);

      const catQsfp = store.createTaxonomyNode({
        level: 'category',
        name: 'QSFP28',
        ...actor,
      });

      // Sibling duplicate check: case-insensitive + collapsed spaces + Cyrillic
      assert.throws(
        () => store.createTaxonomyNode({ level: 'category', name: 'sfp+ модули', ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // Parent-level validation
      assert.throws(
        () => store.createTaxonomyNode({ level: 'category', parentId: catSfp.id, name: 'BadRoot', ...actor }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      assert.throws(
        () => store.createTaxonomyNode({ level: 'subcategory', name: 'NoParent', ...actor }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      assert.throws(
        () => store.createTaxonomyNode({ level: 'subgroup', parentId: catSfp.id, name: 'WrongParentLevel', ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      const sub10g = store.createTaxonomyNode({
        level: 'subcategory',
        parentId: catSfp.id,
        name: '10GBASE',
        ...actor,
      });
      const sub25g = store.createTaxonomyNode({
        level: 'subcategory',
        parentId: catSfp.id,
        name: '25GBASE',
        ...actor,
      });
      const sub100g = store.createTaxonomyNode({
        level: 'subcategory',
        parentId: catQsfp.id,
        name: '100GBASE',
        ...actor,
      });

      const sgLr = store.createTaxonomyNode({
        level: 'subgroup',
        parentId: sub10g.id,
        name: 'LR 10km',
        ...actor,
      });
      const sgSr = store.createTaxonomyNode({
        level: 'subgroup',
        parentId: sub10g.id,
        name: 'SR 300m',
        ...actor,
      });
      const sgLr4 = store.createTaxonomyNode({
        level: 'subgroup',
        parentId: sub100g.id,
        name: 'LR4 10km',
        ...actor,
      });

      // Same label under a different parent IS allowed (sibling uniqueness is scoped to parent)
      const sgSrUnder25g = store.createTaxonomyNode({
        level: 'subgroup',
        parentId: sub25g.id,
        name: 'SR 300m',
        ...actor,
      });
      assert.equal(sgSrUnder25g.parentId, sub25g.id);

      // 3. Strict D008 Variant B: unknown/unregistered taxonomy rejected on createProduct
      assert.throws(
        () =>
          store.createProduct({
            sku: 'D008-UNKNOWN-CAT',
            name: 'Unknown Category Product',
            category: 'Несуществующая категория',
            subcategory: '',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      assert.throws(
        () =>
          store.createProduct({
            sku: 'D008-UNKNOWN-SUBCAT',
            name: 'Unknown Subcategory Product',
            category: catSfp.name,
            subcategory: 'Несуществующая подкатегория',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      assert.throws(
        () =>
          store.createProduct({
            sku: 'D008-SG-WITHOUT-SC',
            name: 'Subgroup Without Subcategory',
            category: catSfp.name,
            subcategory: '',
            subgroup: sgLr.name,
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      // Incompatible parent-child IDs -> 409
      assert.throws(
        () =>
          store.createProduct({
            sku: 'D008-BAD-PARENT-CHILD',
            name: 'Incompatible Hierarchy',
            categoryId: catSfp.id,
            subcategoryId: sub100g.id, // belongs to catQsfp!
            category: catSfp.name,
            subcategory: sub100g.name,
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // 4. Explicit alias governance: NO implicit fuzzy auto-merge
      assert.throws(
        () =>
          store.createProduct({
            sku: 'D008-NO-FUZZY',
            name: 'Unapproved Synonym',
            category: 'SFP+ Modules',
            subcategory: '10G',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );

      const aliasCat = store.createTaxonomyAlias({
        targetNodeId: catSfp.id,
        alias: 'SFP+ Modules',
        source: 'manual',
        ...actor,
      });
      const aliasSub = store.createTaxonomyAlias({
        targetNodeId: sub10g.id,
        alias: '10G',
        source: 'manual',
        ...actor,
      });
      assert.equal(aliasCat.status, 'active');
      assert.equal(aliasSub.status, 'active');

      // Ambiguous alias colliding with sibling canonical name or existing active alias -> 409
      assert.throws(
        () => store.createTaxonomyAlias({ targetNodeId: catQsfp.id, alias: 'sfp+ modules', ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      assert.throws(
        () => store.createTaxonomyAlias({ targetNodeId: catQsfp.id, alias: 'SFP+ Модули', ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // Creating product via approved aliases resolves to canonical names and stable IDs!
      const pAlias = store.createProduct({
        sku: 'W2P2-ALIAS-01',
        name: 'Resolved Via Approved Alias',
        category: '  sfp+   modules ',
        subcategory: '10g',
        subgroup: 'lr 10km',
        minStock: 3,
        pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
        initialStock: { msk: 5, spb: 0, rov: 0 },
        ...actor,
      });
      assert.equal(pAlias.categoryId, catSfp.id);
      assert.equal(pAlias.category, 'SFP+ Модули');
      assert.equal(pAlias.subcategoryId, sub10g.id);
      assert.equal(pAlias.subcategory, '10GBASE');
      assert.equal(pAlias.subgroupId, sgLr.id);
      assert.equal(pAlias.subgroup, 'LR 10km');

      // Revoking alias immediately stops resolution (400)
      const revoked = store.revokeTaxonomyAlias({ aliasId: aliasSub.aliasId, ...actor });
      assert.equal(revoked.status, 'revoked');
      assert.throws(
        () =>
          store.createProduct({
            sku: 'W2P2-REVOKED-ALIAS',
            name: 'After Alias Revoke',
            category: catSfp.name,
            subcategory: '10G',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );

      // 5. AC-CR-PRD-012 / AT-050: PRESERVE / CLEAR / INVALID edit semantics
      // 5a. Unrelated edit (name, minStock, pricesUsd) MUST preserve all 3 taxonomy levels & IDs
      const afterUnrelatedEdit = store.updateProduct({
        productId: pAlias.id,
        name: 'Updated Name Only',
        minStock: 7,
        pricesUsd: { stop: 11, partner: 13, wholesale: 16, retail: 21, site: 23 },
        ...actor,
      });
      assert.equal(afterUnrelatedEdit.name, 'Updated Name Only');
      assert.equal(afterUnrelatedEdit.minStock, 7);
      assert.equal(afterUnrelatedEdit.categoryId, catSfp.id);
      assert.equal(afterUnrelatedEdit.category, 'SFP+ Модули');
      assert.equal(afterUnrelatedEdit.subcategoryId, sub10g.id);
      assert.equal(afterUnrelatedEdit.subcategory, '10GBASE');
      assert.equal(afterUnrelatedEdit.subgroupId, sgLr.id);
      assert.equal(afterUnrelatedEdit.subgroup, 'LR 10km');

      // 5b. Negative: empty/cleared category rejected (400)
      for (const badCat of [
        { category: '' },
        { category: '   ' },
        { category: null },
        { category: TAXONOMY_CLEAR_TOKEN },
        { categoryId: null },
        { categoryId: '' },
      ]) {
        assert.throws(
          () => store.updateProduct({ productId: pAlias.id, ...badCat, ...actor }),
          (err) => err instanceof HttpError && err.status === 400,
        );
      }

      // 5c. Negative: empty string '' on non-empty subcategory/subgroup rejected (400), never silently cleared
      assert.throws(
        () => store.updateProduct({ productId: pAlias.id, subcategory: '', ...actor }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      assert.throws(
        () => store.updateProduct({ productId: pAlias.id, subgroup: '', ...actor }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      assert.throws(
        () => store.updateProduct({ productId: pAlias.id, subgroupId: '', ...actor }),
        (err) => err instanceof HttpError && err.status === 400,
      );

      // 5d. Negative: changing category without updating/clearing incompatible subcategory -> 409 (no silent wipe!)
      assert.throws(
        () => store.updateProduct({ productId: pAlias.id, categoryId: catQsfp.id, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      // Changing subcategory without updating/clearing incompatible subgroup -> 409
      assert.throws(
        () => store.updateProduct({ productId: pAlias.id, subcategoryId: sub25g.id, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      // Clearing subcategory while subgroup is still populated -> 409
      assert.throws(
        () => store.updateProduct({ productId: pAlias.id, subcategoryId: null, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // Verify persisted classification was untouched by all rejected mutations
      const afterRejections = store.getProductById(pAlias.id) as Product;
      assert.equal(afterRejections.categoryId, catSfp.id);
      assert.equal(afterRejections.subcategoryId, sub10g.id);
      assert.equal(afterRejections.subgroupId, sgLr.id);

      // 5e. Positive explicit CLEAR: null clears subgroup; __CLEAR__ clears subcategory + subgroup
      const clearedSubgroup = store.updateProduct({
        productId: pAlias.id,
        subgroupId: null,
        ...actor,
      });
      assert.equal(clearedSubgroup.categoryId, catSfp.id);
      assert.equal(clearedSubgroup.subcategoryId, sub10g.id);
      assert.equal(clearedSubgroup.subgroupId, null);
      assert.equal(clearedSubgroup.subgroup, '');
      // Audit ledger recorded Подгруппа diff
      const ledgerAfterClear = store.queryLedgerPaginated({ action: 'price_update', limit: 5 });
      assert.ok(
        ledgerAfterClear.items[0]?.changes?.some(
          (c) => c.field === 'subgroup' && c.before === 'LR 10km' && c.after === '—',
        ),
        'subgroup clear must be recorded in audit field diff',
      );

      // Re-assign to different valid path (catQsfp -> sub100g -> sgLr4)
      const movedPath = store.updateProduct({
        productId: pAlias.id,
        categoryId: catQsfp.id,
        subcategoryId: sub100g.id,
        subgroupId: sgLr4.id,
        ...actor,
      });
      assert.equal(movedPath.categoryId, catQsfp.id);
      assert.equal(movedPath.subcategoryId, sub100g.id);
      assert.equal(movedPath.subgroupId, sgLr4.id);

      // Clear both subcategory & subgroup using __CLEAR__ sentinel
      const clearedBoth = store.updateProduct({
        productId: pAlias.id,
        subcategory: TAXONOMY_CLEAR_TOKEN,
        subgroup: TAXONOMY_CLEAR_TOKEN,
        ...actor,
      });
      assert.equal(clearedBoth.categoryId, catQsfp.id);
      assert.equal(clearedBoth.subcategoryId, null);
      assert.equal(clearedBoth.subcategory, '');
      assert.equal(clearedBoth.subgroupId, null);
      assert.equal(clearedBoth.subgroup, '');

      // Re-attach to catSfp -> sub10g -> sgLr for propagation & archive tests
      store.updateProduct({
        productId: pAlias.id,
        categoryId: catSfp.id,
        subcategoryId: sub10g.id,
        subgroupId: sgLr.id,
        ...actor,
      });

      // 6. Atomic rename & reparent propagation to linked products
      const renamedCat = store.updateTaxonomyNode({
        nodeId: catSfp.id,
        name: 'SFP+ Трансиверы',
        ...actor,
      });
      assert.equal(renamedCat.name, 'SFP+ Трансиверы');
      assert.equal(store.getProductById(pAlias.id)!.category, 'SFP+ Трансиверы');

      // Reparent sub10g (which has child sgLr and linked product pAlias) under catQsfp!
      // First create an alias on sub25g colliding with '100GBASE' to verify reparent alias collision guard
      store.createTaxonomyAlias({
        targetNodeId: sub25g.id,
        alias: '100GBASE',
        ...actor,
      });
      assert.throws(
        () => store.updateTaxonomyNode({ nodeId: sub25g.id, parentId: catQsfp.id, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
        'reparenting node whose active alias collides with target parent sibling must be rejected with 409',
      );

      // Valid reparent of sub10g under catQsfp atomically updates product category_id & category
      const reparentedSub = store.updateTaxonomyNode({
        nodeId: sub10g.id,
        parentId: catQsfp.id,
        name: '10G-Reparented',
        ...actor,
      });
      assert.equal(reparentedSub.parentId, catQsfp.id);
      const pAfterReparent = store.getProductById(pAlias.id) as Product;
      assert.equal(pAfterReparent.categoryId, catQsfp.id);
      assert.equal(pAfterReparent.category, 'QSFP28');
      assert.equal(pAfterReparent.subcategoryId, sub10g.id);
      assert.equal(pAfterReparent.subcategory, '10G-Reparented');
      assert.equal(pAfterReparent.subgroupId, sgLr.id);

      // 7. Archive & restore lifecycle
      // Cannot archive node with active children
      assert.throws(
        () => store.archiveTaxonomyNode({ nodeId: catQsfp.id, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      // Cannot archive leaf subgroup used by active product
      assert.throws(
        () => store.archiveTaxonomyNode({ nodeId: sgLr.id, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );
      // Unused leaf sgSr CAN be archived, and archived node is rejected for new product assignment
      const archivedSgSr = store.archiveTaxonomyNode({ nodeId: sgSr.id, ...actor });
      assert.equal(archivedSgSr.status, 'archived');
      assert.throws(
        () =>
          store.updateProduct({
            productId: pAlias.id,
            subgroupId: sgSr.id,
            ...actor,
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );
      // Restore works when parent is active
      const restoredSgSr = store.restoreTaxonomyNode({ nodeId: sgSr.id, ...actor });
      assert.equal(restoredSgSr.status, 'active');

      // Archive sgSrUnder25g -> archive sub25g -> restoring sgSrUnder25g while parent archived must fail (409)
      store.archiveTaxonomyNode({ nodeId: sgSrUnder25g.id, ...actor });
      store.archiveTaxonomyNode({ nodeId: sub25g.id, ...actor });
      assert.throws(
        () => store.restoreTaxonomyNode({ nodeId: sgSrUnder25g.id, ...actor }),
        (err) => err instanceof HttpError && err.status === 409,
      );

      // 8. SQLite trigger invariants (defense in depth)
      assert.throws(
        () => rawDb.prepare('DELETE FROM taxonomy_nodes WHERE id = ?').run(sgSrUnder25g.id),
        /cannot be hard-deleted/,
      );
      assert.throws(
        () => rawDb.prepare("UPDATE taxonomy_nodes SET level = 'category', parent_id = NULL WHERE id = ?").run(sub10g.id),
        /identity \(id, tenant_id, level\) is immutable/,
      );
      assert.throws(
        () => rawDb.prepare('UPDATE taxonomy_nodes SET parent_id = id WHERE id = ?').run(sub10g.id),
        /hierarchy violation/,
      );
      assert.throws(
        () =>
          rawDb
            .prepare('UPDATE products SET category_id = ?, subcategory_id = ? WHERE id = ?')
            .run(catSfp.id, sub100g.id, pAlias.id),
        /violate tenant\/parent-child hierarchy/,
      );
    });

    // 9. Tenant isolation on taxonomy nodes
    rawDb.prepare(`
      INSERT INTO tenants (tenant_id, name, status, created_at)
      VALUES ('tenant-tax-b', 'Taxonomy Tenant B', 'active', ?)
    `).run(new Date().toISOString());
    rawDb.prepare(`
      INSERT INTO warehouses (id, tenant_id, code, city, short_name, address, is_active, sort_order, created_at)
      VALUES ('wh-tax-b', 'tenant-tax-b', 'TB1', 'City B', 'B1', '', 1, 0, ?)
    `).run(new Date().toISOString());
    rawDb.prepare(`
      INSERT INTO users (user_id, login, password_hash, has_password, pin_hash, has_pin, status, created_at)
      VALUES ('user:tax-b', 'tax_b', NULL, 0, NULL, 0, 'active', ?)
    `).run(new Date().toISOString());
    rawDb.prepare(`
      INSERT INTO memberships (membership_id, tenant_id, user_id, display_name, role, title, status, created_at)
      VALUES ('mem-tax-b', 'tenant-tax-b', 'user:tax-b', 'Director B', 'admin', 'Director', 'active', ?)
    `).run(new Date().toISOString());

    const tenantACatId = runWithTenantScope(LEGACY_TENANT_ID, () =>
      store.listTaxonomy().nodes.find((n) => n.level === 'category')!.id,
    );
    runWithTenantScope('tenant-tax-b', () => {
      // Tenant B cannot reference Tenant A's taxonomy node ID
      assert.throws(
        () =>
          store.createProduct({
            sku: 'CROSS-TENANT-TAX',
            name: 'Cross Tenant Taxonomy Attempt',
            categoryId: tenantACatId,
            category: 'Трансиверы',
            subcategory: '',
            pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
            initialStock: {},
            actorId: 'mem-tax-b',
            actorName: 'Director B',
            actorRole: 'admin',
          }),
        (err) => err instanceof HttpError && err.status === 400,
      );
    });
  } finally {
    rawDb.close();
    store.close();
  }

  // =========================================================================
  // Part 2: HTTP integration tests for /api/taxonomy* & /api/products (AT-050)
  // =========================================================================
  const httpDbPath = path.join(tempDir, 'http-taxonomy.sqlite');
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

    const setupRes = await api('POST', '/api/auth/setup', undefined, {
      directorPassword: 'Director-Tax-2026!',
      memberPasswords: {
        'usr-manager-1': 'Manager-Tax-2026!',
        'usr-storekeeper': 'Storekeeper-Tax-2026!',
      },
    });
    assert.equal(setupRes.status, 200, `setup failed: ${JSON.stringify(setupRes.json)} ${childErr}`);
    const dirToken = (setupRes.json as { token: string }).token;

    const mgrToken = (
      (await api('POST', '/api/auth/login', undefined, {
        memberId: 'usr-manager-1',
        password: 'Manager-Tax-2026!',
      })).json as { token: string }
    ).token;

    const skToken = (
      (await api('POST', '/api/auth/login', undefined, {
        memberId: 'usr-storekeeper',
        password: 'Storekeeper-Tax-2026!',
      })).json as { token: string }
    ).token;

    // ACL checks on /api/taxonomy*
    assert.equal((await api('GET', '/api/taxonomy?includeArchived=1', mgrToken)).status, 403);
    assert.equal((await api('GET', '/api/taxonomy?includeArchived=1', skToken)).status, 403);
    assert.equal((await api('POST', '/api/taxonomy/nodes', mgrToken, { level: 'category', name: 'Denied' })).status, 403);
    assert.equal((await api('POST', '/api/taxonomy/nodes', skToken, { level: 'category', name: 'Denied' })).status, 403);

    // Director creates 3-level tree + alias
    const c1 = (await api('POST', '/api/taxonomy/nodes', dirToken, { level: 'category', name: 'Оптика' })).json as TaxonomyNode;
    const c2 = (await api('POST', '/api/taxonomy/nodes', dirToken, { level: 'category', name: 'Кабели' })).json as TaxonomyNode;
    const sc1 = (await api('POST', '/api/taxonomy/nodes', dirToken, { level: 'subcategory', parentId: c1.id, name: 'SFP+' })).json as TaxonomyNode;
    const sg1 = (await api('POST', '/api/taxonomy/nodes', dirToken, { level: 'subgroup', parentId: sc1.id, name: 'WDM' })).json as TaxonomyNode;
    const aliasRes = await api('POST', '/api/taxonomy/aliases', dirToken, {
      targetNodeId: c1.id,
      alias: 'Optics',
      source: 'manual',
    });
    assert.equal(aliasRes.status, 201);
    const alias = aliasRes.json as TaxonomyAlias;

    // Director sees aliases; Manager gets active nodes with empty aliases
    const dirTax = (await api('GET', '/api/taxonomy', dirToken)).json as TaxonomyCatalog;
    assert.ok(dirTax.aliases.some((a) => a.aliasId === alias.aliasId));
    const mgrTax = (await api('GET', '/api/taxonomy', mgrToken)).json as TaxonomyCatalog;
    assert.equal(mgrTax.aliases.length, 0);
    assert.ok(mgrTax.nodes.some((n) => n.id === sg1.id));

    // Strict D008 Variant B over HTTP: unknown category -> 400
    const badCreate = await api('POST', '/api/products', dirToken, {
      sku: 'HTTP-TAX-BAD',
      name: 'Unregistered Category',
      category: 'UnknownCat',
      subcategory: '',
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: 1, spb: 0, rov: 0 },
    });
    assert.equal(badCreate.status, 400);

    // Create via approved alias over HTTP -> 201 with canonical values & IDs
    const goodCreate = await api('POST', '/api/products', dirToken, {
      sku: 'HTTP-TAX-001',
      name: 'HTTP Taxonomy Product',
      category: 'Optics',
      subcategory: 'SFP+',
      subgroup: 'WDM',
      minStock: 2,
      pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
      initialStock: { msk: 1, spb: 0, rov: 0 },
    });
    assert.equal(goodCreate.status, 201);
    const prod = goodCreate.json as Product;
    assert.equal(prod.category, 'Оптика');
    assert.equal(prod.categoryId, c1.id);
    assert.equal(prod.subcategory, 'SFP+');
    assert.equal(prod.subcategoryId, sc1.id);
    assert.equal(prod.subgroup, 'WDM');
    assert.equal(prod.subgroupId, sg1.id);

    // AT-050 HTTP round-trip: unrelated PATCH preserves full classification
    const patchUnrelated = await api('PATCH', `/api/products/${prod.id}`, dirToken, {
      name: 'HTTP Taxonomy Product v2',
      minStock: 5,
    });
    assert.equal(patchUnrelated.status, 200);
    const p2 = patchUnrelated.json as Product;
    assert.equal(p2.categoryId, c1.id);
    assert.equal(p2.subcategoryId, sc1.id);
    assert.equal(p2.subgroupId, sg1.id);

    // AT-050 negative HTTP: empty string on non-empty subgroup -> 400; incompatible category change -> 409
    assert.equal((await api('PATCH', `/api/products/${prod.id}`, dirToken, { subgroup: '' })).status, 400);
    assert.equal((await api('PATCH', `/api/products/${prod.id}`, dirToken, { categoryId: c2.id })).status, 409);

    // AT-050 positive explicit clear via null
    const patchClearSg = await api('PATCH', `/api/products/${prod.id}`, dirToken, {
      subgroupId: null,
    });
    assert.equal(patchClearSg.status, 200);
    const p3 = patchClearSg.json as Product;
    assert.equal(p3.subcategoryId, sc1.id);
    assert.equal(p3.subgroupId, null);
    assert.equal(p3.subgroup, '');

    // Rename node via PATCH /api/taxonomy/nodes/:id and revoke alias via DELETE /api/taxonomy/aliases/:aliasId
    const renameRes = await api('PATCH', `/api/taxonomy/nodes/${sc1.id}`, dirToken, { name: 'SFP+ 10G' });
    assert.equal(renameRes.status, 200);
    const reloaded = (await api('GET', `/api/products/${prod.id}`, dirToken)).json as Product;
    assert.equal(reloaded.subcategory, 'SFP+ 10G');

    const revokeRes = await api('DELETE', `/api/taxonomy/aliases/${alias.aliasId}`, dirToken);
    assert.equal(revokeRes.status, 200);
    assert.equal((revokeRes.json as TaxonomyAlias).status, 'revoked');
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

  console.log('W2-P2 controlled taxonomy, alias governance & edit semantics tests passed (D008, AC-CR-PRD-012 / AT-050).');
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
