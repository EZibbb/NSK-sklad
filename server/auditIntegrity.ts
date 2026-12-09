import crypto from 'node:crypto';

export const AUDIT_GENESIS_HASH = '0'.repeat(64);

export interface AuditEventPayload {
  tenantId: string;
  chainSeq: number;
  entryUid: string;
  ledgerEntryUid: string | null;
  ts: string;
  action: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  impersonatedBy: string | null;
  warehouseId: string | null;
  targetWarehouseId: string | null;
  productId: string | null;
  sku: string | null;
  quantityDelta: number | null;
  details: string;
  detailsJson: string | null;
  prevHash: string;
}

export interface AuditChainEvent extends AuditEventPayload {
  entryHash: string;
}

export interface AuditChainFailure {
  index: number;
  entryUid: string;
  chainSeq: number;
  reason: 'sequence_gap' | 'prev_hash_mismatch' | 'entry_hash_mismatch' | 'tenant_mismatch';
}

export interface AuditChainVerificationResult {
  valid: boolean;
  checkedCount: number;
  headSeq: number;
  headHash: string;
  firstFailure: AuditChainFailure | null;
}

export interface AuditExportBundle {
  exportId: string;
  tenantId: string;
  exportedAt: string;
  status: 'COMPLETE' | 'PARTIAL' | 'FAILED';
  count: number;
  expectedTotalCount: number;
  firstSeq: number | null;
  lastSeq: number | null;
  headHash: string;
  contentSha256: string;
  events: AuditChainEvent[];
}

export interface AuditExportVerificationResult {
  valid: boolean;
  status: 'COMPLETE' | 'PARTIAL' | 'FAILED';
  reason: string | null;
  chainVerification: AuditChainVerificationResult;
}

export function computeAuditEntryHash(event: AuditEventPayload): string {
  const canonical = JSON.stringify([
    event.tenantId,
    event.chainSeq,
    event.entryUid,
    event.ledgerEntryUid,
    event.ts,
    event.action,
    event.actorId,
    event.actorName,
    event.actorRole,
    event.impersonatedBy,
    event.warehouseId,
    event.targetWarehouseId,
    event.productId,
    event.sku,
    event.quantityDelta,
    event.details,
    event.detailsJson,
    event.prevHash,
  ]);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function computeAuditEventsDigest(events: AuditChainEvent[]): string {
  return crypto.createHash('sha256').update(JSON.stringify(events), 'utf8').digest('hex');
}

export function verifyAuditChain(
  events: AuditChainEvent[],
  expectedTenantId?: string,
): AuditChainVerificationResult {
  let expectedPrevHash = AUDIT_GENESIS_HASH;
  let expectedSeq = 1;

  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    if (expectedTenantId && event.tenantId !== expectedTenantId) {
      return {
        valid: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        firstFailure: {
          index: i,
          entryUid: event.entryUid,
          chainSeq: event.chainSeq,
          reason: 'tenant_mismatch',
        },
      };
    }
    if (event.chainSeq !== expectedSeq) {
      return {
        valid: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        firstFailure: {
          index: i,
          entryUid: event.entryUid,
          chainSeq: event.chainSeq,
          reason: 'sequence_gap',
        },
      };
    }
    if (event.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        firstFailure: {
          index: i,
          entryUid: event.entryUid,
          chainSeq: event.chainSeq,
          reason: 'prev_hash_mismatch',
        },
      };
    }
    const recomputed = computeAuditEntryHash(event);
    if (recomputed !== event.entryHash) {
      return {
        valid: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        firstFailure: {
          index: i,
          entryUid: event.entryUid,
          chainSeq: event.chainSeq,
          reason: 'entry_hash_mismatch',
        },
      };
    }
    expectedPrevHash = event.entryHash;
    expectedSeq += 1;
  }

  return {
    valid: true,
    checkedCount: events.length,
    headSeq: events.length,
    headHash: expectedPrevHash,
    firstFailure: null,
  };
}

export function verifyAuditExportBundle(bundle: AuditExportBundle): AuditExportVerificationResult {
  const chainVerification = verifyAuditChain(bundle.events, bundle.tenantId);

  if (bundle.status !== 'COMPLETE') {
    return {
      valid: false,
      status: bundle.status,
      reason: `export_status_${bundle.status.toLowerCase()}`,
      chainVerification,
    };
  }
  if (bundle.events.length !== bundle.count || bundle.count !== bundle.expectedTotalCount) {
    return {
      valid: false,
      status: 'PARTIAL',
      reason: 'event_count_mismatch',
      chainVerification,
    };
  }
  const actualFirstSeq = bundle.events[0]?.chainSeq ?? null;
  const actualLastSeq = bundle.events[bundle.events.length - 1]?.chainSeq ?? null;
  if (actualFirstSeq !== bundle.firstSeq || actualLastSeq !== bundle.lastSeq) {
    return {
      valid: false,
      status: 'FAILED',
      reason: 'sequence_bounds_mismatch',
      chainVerification,
    };
  }
  if (!chainVerification.valid) {
    return {
      valid: false,
      status: 'FAILED',
      reason: `chain_${chainVerification.firstFailure?.reason ?? 'invalid'}`,
      chainVerification,
    };
  }
  if (chainVerification.headHash !== bundle.headHash) {
    return {
      valid: false,
      status: 'FAILED',
      reason: 'head_hash_mismatch',
      chainVerification,
    };
  }
  const actualDigest = computeAuditEventsDigest(bundle.events);
  if (actualDigest !== bundle.contentSha256) {
    return {
      valid: false,
      status: 'FAILED',
      reason: 'manifest_digest_mismatch',
      chainVerification,
    };
  }

  return {
    valid: true,
    status: 'COMPLETE',
    reason: null,
    chainVerification,
  };
}
