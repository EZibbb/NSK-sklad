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

  // Register taxonomy path (D008 strict controlled taxonomy)
  const sfpCat = store.createTaxonomyNode({
    level: 'category',
    name: 'SFP+',
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  store.createTaxonomyNode({
    level: 'subcategory',
    parentId: sfpCat.id,
    name: '10G',
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });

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

  // D006 (AT-142): without signing key, tamperVerified MUST be false
  const unsignedVerify = store.verifyAuditIntegrity(null);
  assert.equal(unsignedVerify.valid, true);
  assert.equal(unsignedVerify.signingKeyConfigured, false);
  assert.equal(unsignedVerify.tamperVerified, false);
  assert.equal(unsignedVerify.headHmacSha256, null);

  const unsignedBundle = store.exportAuditBundle(null);
  assert.equal(unsignedBundle.signingKeyConfigured, false);
  assert.equal(unsignedBundle.tamperVerified, false);
  assert.equal(unsignedBundle.hmacSha256, null);
  const unsignedBundleCheck = verifyAuditExportBundle(unsignedBundle, null);
  assert.equal(unsignedBundleCheck.valid, true);
  assert.equal(unsignedBundleCheck.tamperVerified, false);

  // D006 (AT-142): with signing key, HMAC-SHA256 verifies tamper-evidence and rejects tampered signatures/wrong keys
  const testSecret = 'nexora-test-audit-hmac-secret-2026';
  const signedVerify = store.verifyAuditIntegrity(testSecret);
  assert.equal(signedVerify.valid, true);
  assert.equal(signedVerify.signingKeyConfigured, true);
  assert.equal(signedVerify.tamperVerified, true);
  assert.match(signedVerify.headHmacSha256 ?? '', /^[0-9a-f]{64}$/);

  const signedBundle = store.exportAuditBundle(testSecret);
  assert.equal(signedBundle.signingKeyConfigured, true);
  assert.equal(signedBundle.tamperVerified, true);
  assert.match(signedBundle.hmacSha256 ?? '', /^[0-9a-f]{64}$/);

  const signedBundleCheck = verifyAuditExportBundle(signedBundle, testSecret);
  assert.equal(signedBundleCheck.valid, true);
  assert.equal(signedBundleCheck.tamperVerified, true);

  const wrongKeyCheck = verifyAuditExportBundle(signedBundle, 'different-wrong-signing-key-9999');
  assert.equal(wrongKeyCheck.valid, false);
  assert.equal(wrongKeyCheck.tamperVerified, false);
  assert.equal(wrongKeyCheck.reason, 'hmac_signature_mismatch');

  const missingSigCheck = verifyAuditExportBundle(unsignedBundle, testSecret);
  assert.equal(missingSigCheck.valid, false);
  assert.equal(missingSigCheck.reason, 'missing_hmac_signature');

  // D006 (AT-143): 5-year retention policy (1825 days) and legal hold enforcement
  const retentionBefore = store.getAuditRetentionPolicy();
  assert.equal(retentionBefore.retentionDays, 1825);
  assert.equal(retentionBefore.activeLegalHoldsCount, 0);

  // Purge inside 5-year retention window is rejected and logged
  assert.throws(
    () => store.attemptAuditPurge({
      beforeIso: '2026-01-01T00:00:00.000Z',
      nowIso: '2026-12-09T00:00:00.000Z',
      actorId: 'usr-director',
      actorName: 'Руководитель',
      actorRole: 'admin',
    }),
    /до истечения срока хранения \(1825 дн\.\)/,
  );

  // Active legal hold blocks even >5-year-old purge attempts
  const hold = store.createAuditLegalHold({
    reason: 'AT-143 tax & legal audit hold',
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  assert.equal(store.getAuditRetentionPolicy().activeLegalHoldsCount, 1);

  assert.throws(
    () => store.attemptAuditPurge({
      beforeIso: '2015-01-01T00:00:00.000Z',
      nowIso: '2026-12-09T00:00:00.000Z',
      actorId: 'usr-director',
      actorName: 'Руководитель',
      actorRole: 'admin',
    }),
    /активным legal hold/,
  );

  // Release legal hold and verify full audit chain integrity includes all blocked purge + hold lifecycle events
  const released = store.releaseAuditLegalHold({
    holdId: hold.id,
    actorId: 'usr-director',
    actorName: 'Руководитель',
    actorRole: 'admin',
  });
  assert.equal(released.active, false);
  assert.equal(store.getAuditRetentionPolicy().activeLegalHoldsCount, 0);

  const finalCheck = store.verifyAuditIntegrity(testSecret);
  assert.equal(finalCheck.valid, true);
  assert.equal(finalCheck.tamperVerified, true);
  assert.ok(finalCheck.checkedCount >= verification.checkedCount + 4, 'hold create/release and blocked purges are recorded in audit_events');
  });

  store.close();
  console.log('Audit append-only hash-chain, HMAC signing, retention/legal-hold & verifiable export tests (AT-142, AT-143, AT-144) passed.');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
