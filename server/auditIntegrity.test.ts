import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase } from './db.ts';
import { LEGACY_TENANT_ID, WarehouseStore, runWithTenantScope } from './store.ts';
import {
  computeAuditEntryHash,
  verifyAuditChain,
  verifyAuditExportBundle,
  type AuditChainEvent,
} from './auditIntegrity.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexora-audit-integrity-'));
const dbPath = path.join(tmpDir, 'audit.sqlite');

try {
  const store = new WarehouseStore(dbPath);
  runWithTenantScope(LEGACY_TENANT_ID, () => {
  const warehouses = store.listWarehouses();
  const wh = warehouses[0]?.id ?? 'msk';

  // Create a deterministic sequence of audit events E1..E3 through business mutations
  const product = store.createProduct({
    sku: 'AT142-SFP-001',
    name: 'AT-142 Audit Transceiver',
    category: 'SFP+',
    subgroup: '',
    subcategory: '10G',
    minStock: 1,
    pricesUsd: { stop: 10, partner: 12, wholesale: 15, retail: 20, site: 22 },
    initialStock: { [wh]: 10 },
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  store.adjustStock({
    productId: product.id,
    warehouseId: wh,
    mode: 'in',
    quantity: 5,
    comment: 'AT-142 event E2',
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  store.adjustStock({
    productId: product.id,
    warehouseId: wh,
    mode: 'out',
    quantity: 2,
    comment: 'AT-142 event E3',
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

  // AT-142 positive: independent chain verification succeeds
  const verification = store.verifyAuditIntegrity();
  assert.equal(verification.valid, true, 'fresh hash-chained audit_events must verify cleanly');
  assert.ok(verification.checkedCount >= 3, 'expected at least 3 chained audit events');
  assert.equal(verification.headSeq, verification.checkedCount);
  assert.match(verification.headHash, /^[0-9a-f]{64}$/);
  assert.equal(verification.firstFailure, null);

  // AT-142 SQLite append-only enforcement: UPDATE and DELETE on audit_events MUST ABORT
  const rawDb = openDatabase(dbPath);
  try {
    assert.throws(
      () => rawDb.prepare("UPDATE audit_events SET details = 'tampered' WHERE chain_seq = 2").run(),
      /audit_events is append-only: UPDATE forbidden/,
      'SQLite trigger must block UPDATE on audit_events',
    );
    assert.throws(
      () => rawDb.prepare('DELETE FROM audit_events WHERE chain_seq = 2').run(),
      /audit_events is append-only: DELETE forbidden/,
      'SQLite trigger must block DELETE on audit_events',
    );
  } finally {
    rawDb.close();
  }

  // AT-144 positive: verifiable COMPLETE export bundle
  const bundle = store.exportAuditBundle();
  assert.equal(bundle.status, 'COMPLETE');
  assert.equal(bundle.count, bundle.events.length);
  assert.equal(bundle.firstSeq, 1);
  assert.equal(bundle.lastSeq, bundle.events.length);
  const bundleCheck = verifyAuditExportBundle(bundle);
  assert.equal(bundleCheck.valid, true);
  assert.equal(bundleCheck.status, 'COMPLETE');
  assert.equal(bundleCheck.reason, null);

  // AT-142 negative tamper scenarios on exported chain:
  // 1) Modify payload E2
  const modifiedPayload: AuditChainEvent[] = bundle.events.map((e, idx) =>
    idx === 1 ? { ...e, details: 'TAMPERED PAYLOAD' } : e,
  );
  const modCheck = verifyAuditChain(modifiedPayload, bundle.tenantId);
  assert.equal(modCheck.valid, false);
  assert.equal(modCheck.firstFailure?.reason, 'entry_hash_mismatch');
  assert.equal(modCheck.firstFailure?.index, 1);

  // 2) Delete E2
  const deletedE2 = bundle.events.filter((_, idx) => idx !== 1);
  const delCheck = verifyAuditChain(deletedE2, bundle.tenantId);
  assert.equal(delCheck.valid, false);
  assert.equal(delCheck.firstFailure?.reason, 'sequence_gap');

  // 3) Reorder E1 and E3
  const reordered = [...bundle.events];
  [reordered[0], reordered[2]] = [reordered[2], reordered[0]];
  const reorderCheck = verifyAuditChain(reordered, bundle.tenantId);
  assert.equal(reorderCheck.valid, false);
  assert.equal(reorderCheck.firstFailure?.reason, 'sequence_gap');

  // 4) Insert forged E2' with valid self-hash but breaking E3 prevHash
  const forgedE2: AuditChainEvent = {
    ...bundle.events[1],
    entryUid: 'aud-forged-e2',
    details: 'FORGED',
    entryHash: '',
  };
  forgedE2.entryHash = computeAuditEntryHash(forgedE2);
  const forgedChain = bundle.events.map((e, idx) => (idx === 1 ? forgedE2 : e));
  const forgedCheck = verifyAuditChain(forgedChain, bundle.tenantId);
  assert.equal(forgedCheck.valid, false);
  assert.equal(forgedCheck.firstFailure?.reason, 'prev_hash_mismatch');
  assert.equal(forgedCheck.firstFailure?.index, 2);

  // 5) Tamper manifest digest
  const tamperedManifestCheck = verifyAuditExportBundle({
    ...bundle,
    contentSha256: 'f'.repeat(64),
  });
  assert.equal(tamperedManifestCheck.valid, false);
  assert.equal(tamperedManifestCheck.reason, 'manifest_digest_mismatch');

  // AT-144 negative: truncated / partial export must never validate as COMPLETE
  const truncatedBundleCheck = verifyAuditExportBundle({
    ...bundle,
    events: bundle.events.slice(0, bundle.events.length - 1),
  });
  assert.equal(truncatedBundleCheck.valid, false);
  assert.equal(truncatedBundleCheck.status, 'PARTIAL');
  assert.equal(truncatedBundleCheck.reason, 'event_count_mismatch');

  const partialMarkedCheck = verifyAuditExportBundle({
    ...bundle,
    status: 'PARTIAL',
  });
  assert.equal(partialMarkedCheck.valid, false);
  assert.equal(partialMarkedCheck.status, 'PARTIAL');
  });

  store.close();
  console.log('Audit append-only hash-chain & verifiable export tests (AT-142, AT-144) passed.');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
