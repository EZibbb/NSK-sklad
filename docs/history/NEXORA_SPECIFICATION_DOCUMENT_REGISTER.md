# NEXORA — Specification Document Register

**Repository:** `EZibbb/NSK-sklad`  
**Snapshot date:** 2026-12-05  
**Purpose:** Single authoritative index of specification and control artifacts, their status and latest verified content SHA.  
**Authority:** This register records document existence and verification, not implementation compliance.

| Artifact ID | Document path | Content / responsibility | Status | Latest verified blob SHA |
|---|---|---|---|---|
| SPEC-001 | `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` | Single normative v1.0 baseline; owner-approved normative content SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`; current file SHA-1 after administrative status synchronization `4a89e8af32b919902ea67c3c7735d86506bdcd3c`; §§1–21; 148 acceptance criteria; 20 explicit residual tracker rows; SPEC-015 v0.3 test-design boundary; TBDs and external release gates retained. | OWNER APPROVED / v1.0 SPECIFICATION BASELINE (IMPLEMENTATION NOT APPROVED) | 4a89e8af32b919902ea67c3c7735d86506bdcd3c |
| SPEC-002 | `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md` | 148 numbered criteria across 13 families with criterion-specific positive/negative scenarios; 13 deprecated family-level fallbacks unused; all NOT_VERIFIED. | WORKING DRAFT / REGISTERED | 7b9ecec64f7f4f43e95f629d46013531b713d9ee |
| SPEC-003 | `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.md` | 568/568 source rows mapped to 148 numbered criteria; zero family-only mappings, unknown IDs, orphan criteria or duplicate keys; row 262 implementation status explicitly NOT_VERIFIED. | WORKING DRAFT / REGISTERED | 2830a231e5975913218873db4702f5b5ff4f5957 |
| SPEC-004 | `docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md` | Director/Manager/Warehousekeeper role × resource × action × field × scope baseline; v0.3 route-to-policy enforcement crosswalk and negative test dimensions. | WORKING DRAFT / REGISTERED | be62b6e35b5942ddb56565e584b14d64a4a0eeb5 |
| SPEC-005 | `docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md` | Target product, reservation, transfer, supplier inbound, stocktake, quote, CSV and audit lifecycles; conservation and command invariants. | WORKING DRAFT / REGISTERED | 12726b7c27c4678a2a29103bbc4dcc9ecbf5ac0a |
| SPEC-006 | `docs/spec/NEXORA_API_CONTRACT_DRAFT.md` | Target API v0.3: /api/v1 boundary, exact quantity representation, operation identity/concurrency, ACL-bound cursors, durable jobs, exports/artifacts and OpenAPI gates. | WORKING DRAFT / REGISTERED | 1f673fa68cb628087ec7a05d52dda2fb32bee897 |
| SPEC-007 | `docs/spec/NEXORA_DATA_MODEL_DRAFT.md` | Target logical data model v0.3: User/Membership separation, membership-bound sessions and tenant-scoped actors, reservation responsibility, transfer returns, quote numbering, exact quantities and transaction invariants. | WORKING DRAFT / REGISTERED | 93cacd669a4e2ba5e68ba151073cfbf4666c6fb4 |
| SPEC-008 | `docs/spec/NEXORA_SECURITY_SESSION_ARCHITECTURE_DRAFT.md` | Security/session target v0.3: approved S1–S6 plus proposed impersonation exit, tamper-evident audit chain and negative acceptance overlays. | TECHNICAL PROPOSAL / NOT APPROVED FOR IMPLEMENTATION | d1a7ec4a6b27aea3618bbeab7ef8a16d26cb41c9 |
| SPEC-009 | `docs/history/NEXORA_SPECIFICATION_COMPLETION_SCORECARD.md` | Weighted specification readiness scorecard 76.35/100, ten approval gates, definition of done and evidence-based progress rules. | ACTIVE CONTROL / BASELINE 2026-12-05 | c5022f8746ae72dc6c8ca3f69bfc3aa6907ab471 |
| SPEC-010 | `docs/spec/NEXORA_SERVER_AUTHORIZATION_AUDIT_DRAFT.md` | Source-inspected route × role inventory, direct-HTTP authorization gaps, tenant/object/warehouse scope findings and negative acceptance dimensions. | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | 620a60807da228fd3ff35fbbd8ac1de976434954 |
| SPEC-011 | `docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md` | Current SQLite source-to-target reconciliation: DATA-01–DATA-10, target logical model v0.3 and physical migration gates. | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | 59cd28ad80ce23397e27e3909750e1f315b3e3a6 |
| SPEC-012 | `docs/spec/NEXORA_API_SOURCE_RECONCILIATION_DRAFT.md` | Current HTTP API source-to-target reconciliation: ten route/contract gap groups against API v0.3 and SPEC-004 authorization. | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | d5c5ec6c053ab76fd60557826dfa734a72218a42 |
| SPEC-013 | `docs/spec/NEXORA_STATE_MACHINE_SOURCE_RECONCILIATION_DRAFT.md` | Current workflow source reconciliation: six gap groups and approved P1/P2/P3, C24 and S7–S9 target rules; no tests run. | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | 069333b26afd4e64367f9529a2afd852ecb13039 |
| SPEC-014 | `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_QUALITY_AUDIT_DRAFT.md` | Acceptance quality audit: all 148 numbered criteria have positive/negative scenarios; 30 former family-only mappings remapped; 13 family fallbacks deprecated. | TECHNICAL REVIEW / NOT APPROVED FOR IMPLEMENTATION | 1c1e49e297dc99c19b27cb7ce13f04b15cc28865 |
| SPEC-015 | `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md` | v0.3: 148/148 tests mapped; canonical fixture namespace, JSON evidence manifest, assertion categories and status transitions defined; all DESIGN_COMPLETE_BLOCKED; zero executed. | TEST DESIGN / EXECUTION BLOCKED | 3c977e98efedddac41e3b8540d456908ab6b98e3 |
| SPEC-016 | `docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md` | 13 canonical deterministic fixture groups incl. finance and revision-bound documents; SPEC-015 v0.3 overlays, isolation, concurrency, fault-injection and privacy invariants. | TEST DATA DESIGN / NOT APPROVED FOR IMPLEMENTATION | 67e66ceae393b444982fc553cafea8c0a3e071c2 |
| SPEC-017 | `docs/spec/NEXORA_TEST_HARNESS_GAP_ANALYSIS_DRAFT.md` | Source-inspected test scripts and harness foundations; target harness architecture H-01–H-09 and 12 closure gaps. | TEST ARCHITECTURE / NOT APPROVED FOR IMPLEMENTATION | 40b13bf43eca6527e698b9fb0c84f589a59a33bc |
| SPEC-018 | `docs/spec/NEXORA_SECURITY_SOURCE_RECONCILIATION_DRAFT.md` | Source-to-target security reconciliation v0.2: 12 gap groups plus proposed NS-233/473/025/048 dispositions; no tests run. | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | e861c9db28433fe97984c9eb3b22fb3fa0ec3525 |
| CTRL-001 | `docs/history/NEXORA_SPECIFICATION_CHANGELOG.md` | Chronological record of specification changes, owner approval, current controlling status, and post-write verification evidence. | ACTIVE CONTROL / VERIFIED | c1969d02b2efe4c4eccf84a85363fb4e5bcb943a |
| CTRL-002 | `docs/history/NEXORA_SPECIFICATION_DOCUMENT_REGISTER.md` | This authoritative index of specification artifacts and their status. | ACTIVE CONTROL / SELF-REFERENCE | SELF-REFERENCE — see current GitHub blob |
| CTRL-004 | `docs/history/NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` | Recorded owner approvals A1–A10, B1–B15, C1–C35, S1–S9, T1–T3 and P1–P3; dated proposals and residual TBDs retained. | ACTIVE CONTROL / VERIFIED | b15744fcde089b8ddc2d6642a9a72ef81c97cee1 |
| CTRL-005 | `docs/history/NEXORA_OWNER_DECISION_RECONCILIATION_PHASE5.md` | Current 2026-12-05 tracker snapshot: 568 rows, 547 semantic, 1 complete, 20 owner-decision-required; exact backlog match and residual dispositions. | ACTIVE CONTROL / VERIFIED | da380ccf07ed9ede2344a59ad3552c3b85902419 |
| CTRL-003 | `docs/history/NEXORA_OPEN_DECISION_BACKLOG_2026-12-04.md` | Exact 20 tracker rows with row-level dispositions and proposed security mechanics for owner/operations disposition; tracker statuses unchanged. | ACTIVE BACKLOG / VERIFIED | 98f9ca4f84e9c637587169da308f9464ba2427c1 |

## Governing review records
- `docs/history/NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` — owner decisions and approvals.
- `docs/history/NEXORA_REQUIREMENT_REVIEW_TRACKER.csv` — source-row review status; 568 rows.
- `docs/history/NEXORA_REQUIREMENT_REVIEW_LOG.md` — chronological semantic review record.
- `docs/history/NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md` — canonical requirement baseline.
- `docs/history/NEXORA_UNIFIED_REQUIREMENTS_REGISTER_PHASE3.md` — unified requirements register.
- `docs/history/NEXORA_OWNER_DECISION_RECONCILIATION_PHASE5.md` — approved decisions reconciled to source rows.

## Status definitions
- **WORKING DRAFT:** Content exists but is not approved as implementation baseline.
- **REGISTERED:** Path and exact content were fetched and indexed.
- **OWNER APPROVED:** Explicit owner approval is recorded in the governing decision records.
- **IMPLEMENTATION VERIFIED:** Only after code/schema/runtime evidence and relevant tests are reviewed; document approval alone is insufficient.

## Update rule
Any new document or material edit must update this register and the Specification Change Log in the same work session, with post-write exact-content verification. Update the Master Specification as well when the artifact is part of the v1.0 package.

Owner approval record: Master Spec v1.0 was approved for the exact content SHA-1 `75e2847947d9ec588c7e03269d10161bef052024` on 2026-12-05. Approval covers the specification baseline with all explicit TBD items and external/legal/accounting/operations release gates retained. It does not approve implementation, claim tests were executed, or close those gates. See CHG-2026-12-05-004 in `docs/history/NEXORA_SPECIFICATION_CHANGELOG.md`.
