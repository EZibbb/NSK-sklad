import crypto from 'node:crypto';

export const AUDIT_GENESIS_HASH = '0'.repeat(64);
export const AUDIT_DEFAULT_RETENTION_DAYS = 1825; // 5 years per owner decision D006 (NS-025/048)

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
  signingKeyConfigured: boolean;
  tamperVerified: boolean;
  checkedCount: number;
  headSeq: number;
  headHash: string;
  headHmacSha256: string | null;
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
  signingKeyConfigured: boolean;
  tamperVerified: boolean;
  hmacSha256: string | null;
  events: AuditChainEvent[];
}

export interface AuditExportVerificationResult {
  valid: boolean;
  tamperVerified: boolean;
  status: 'COMPLETE' | 'PARTIAL' | 'FAILED';
  reason: string | null;
  chainVerification: AuditChainVerificationResult;
}

export function normalizeAuditHmacSecret(secret?: string | null): string | null {
  if (typeof secret !== 'string') return null;
  const trimmed = secret.trim();
  return trimmed.length >= 16 ? trimmed : null;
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

export function computeAuditHeadHmac(
  tenantId: string,
  headSeq: number,
  headHash: string,
  hmacSecret: string,
): string {
  return crypto
    .createHmac('sha256', hmacSecret)
    .update(`${tenantId}|${headSeq}|${headHash}`, 'utf8')
    .digest('hex');
}

export function computeAuditExportHmac(
  bundle: Pick<
    AuditExportBundle,
    'exportId' | 'tenantId' | 'exportedAt' | 'status' | 'count' | 'expectedTotalCount' | 'firstSeq' | 'lastSeq' | 'headHash' | 'contentSha256'
  >,
  hmacSecret: string,
): string {
  const canonical = JSON.stringify([
    bundle.exportId,
    bundle.tenantId,
    bundle.exportedAt,
    bundle.status,
    bundle.count,
    bundle.expectedTotalCount,
    bundle.firstSeq,
    bundle.lastSeq,
    bundle.headHash,
    bundle.contentSha256,
  ]);
  return crypto.createHmac('sha256', hmacSecret).update(canonical, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAuditChain(
  events: AuditChainEvent[],
  expectedTenantId?: string,
  rawHmacSecret?: string | null,
): AuditChainVerificationResult {
  const secret = normalizeAuditHmacSecret(rawHmacSecret);
  let expectedPrevHash = AUDIT_GENESIS_HASH;
  let expectedSeq = 1;

  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    if (expectedTenantId && event.tenantId !== expectedTenantId) {
      return {
        valid: false,
        signingKeyConfigured: Boolean(secret),
        tamperVerified: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        headHmacSha256: null,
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
        signingKeyConfigured: Boolean(secret),
        tamperVerified: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        headHmacSha256: null,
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
        signingKeyConfigured: Boolean(secret),
        tamperVerified: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        headHmacSha256: null,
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
        signingKeyConfigured: Boolean(secret),
        tamperVerified: false,
        checkedCount: i,
        headSeq: expectedSeq - 1,
        headHash: expectedPrevHash,
        headHmacSha256: null,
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

  const tenantKey = expectedTenantId ?? events[0]?.tenantId ?? '';
  const headHmacSha256 = secret
    ? computeAuditHeadHmac(tenantKey, events.length, expectedPrevHash, secret)
    : null;

  return {
    valid: true,
    signingKeyConfigured: Boolean(secret),
    tamperVerified: Boolean(secret),
    checkedCount: events.length,
    headSeq: events.length,
    headHash: expectedPrevHash,
    headHmacSha256,
    firstFailure: null,
  };
}

export function verifyAuditExportBundle(
  bundle: AuditExportBundle,
  rawHmacSecret?: string | null,
): AuditExportVerificationResult {
  const secret = normalizeAuditHmacSecret(rawHmacSecret);
  const chainVerification = verifyAuditChain(bundle.events, bundle.tenantId, secret);

  if (bundle.status !== 'COMPLETE') {
    return {
      valid: false,
      tamperVerified: false,
      status: bundle.status,
      reason: `export_status_${bundle.status.toLowerCase()}`,
      chainVerification,
    };
  }
  if (bundle.events.length !== bundle.count || bundle.count !== bundle.expectedTotalCount) {
    return {
      valid: false,
      tamperVerified: false,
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
      tamperVerified: false,
      status: 'FAILED',
      reason: 'sequence_bounds_mismatch',
      chainVerification,
    };
  }
  if (!chainVerification.valid) {
    return {
      valid: false,
      tamperVerified: false,
      status: 'FAILED',
      reason: `chain_${chainVerification.firstFailure?.reason ?? 'invalid'}`,
      chainVerification,
    };
  }
  if (chainVerification.headHash !== bundle.headHash) {
    return {
      valid: false,
      tamperVerified: false,
      status: 'FAILED',
      reason: 'head_hash_mismatch',
      chainVerification,
    };
  }
  const actualDigest = computeAuditEventsDigest(bundle.events);
  if (actualDigest !== bundle.contentSha256) {
    return {
      valid: false,
      tamperVerified: false,
      status: 'FAILED',
      reason: 'manifest_digest_mismatch',
      chainVerification,
    };
  }

  // AT-142: if a signing key is provided or bundle claims an HMAC signature, verify it strictly.
  if (secret) {
    if (!bundle.hmacSha256) {
      return {
        valid: false,
        tamperVerified: false,
        status: 'FAILED',
        reason: 'missing_hmac_signature',
        chainVerification,
      };
    }
    const expectedHmac = computeAuditExportHmac(bundle, secret);
    if (!timingSafeHexEqual(bundle.hmacSha256, expectedHmac)) {
      return {
        valid: false,
        tamperVerified: false,
        status: 'FAILED',
        reason: 'hmac_signature_mismatch',
        chainVerification,
      };
    }
    return {
      valid: true,
      tamperVerified: true,
      status: 'COMPLETE',
      reason: null,
      chainVerification,
    };
  }

  // Without signing key, structural hash-chain is valid, but tamperVerified MUST be false.
  return {
    valid: true,
    tamperVerified: false,
    status: 'COMPLETE',
    reason: null,
    chainVerification,
  };
}
