/**
 * Browser-only deterministic overlay for the bounded AT-127 UI lifecycle checks.
 * This is deliberately not the SPEC-016 database fixture loader and does not
 * claim tenant/quote-domain or before/after-database acceptance coverage.
 */
export const NEXORA_AT_127_UI_FIXTURE = {
  testId: 'NEXORA-AT-127',
  fixedNow: '2026-12-07T00:00:00.000Z',
  currentBaselineAliases: {
    director: 'usr-director',
    manager: 'usr-manager-1',
    warehousekeeper: 'usr-storekeeper',
    warehouses: ['msk', 'spb', 'rov'],
  },
  notImplementedInCurrentBaseline: [
    'TEN-A/TEN-B tenant entities',
    'F-COMMERCIAL seller/counterparty/quote/artifact records',
  ],
  emptyPage: {
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
  },
} as const;

export function at127ErrorEnvelope(status: number, code: string, message: string, requestId: string) {
  return {
    error: { code, message, requestId, fieldErrors: [], retryAfterSeconds: null },
    requestId,
    status,
  };
}
