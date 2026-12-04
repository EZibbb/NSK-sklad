# NEXORA — Specification Documen| SPEC-006 | `docs/spec/NEXORA_API_CONTRACT_DRAFT.md` | Target API v0.3: /api/v1 boundary, exact quantity representation, operation identity/concurrency, ACL-bound cursors, durable CSV/jobs, exports/artifacts and Open| SPEC-011 | `docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md` | Current SQLite source-to-target reconciliation: ten data gap groups, target logical model v0.3 and physical migration| SPEC-012 | `docs/spec/NEXORA_API_SOURCE_RECONCILIATION_DRAFT.md` | Current HTTP API source-to-target reconciliation: ten route/contract gap groups against target API v0.3 and SPEC-004 authorization. | WORKING DRAFT / REGISTERED | d5c5ec6c053ab76fd60557826dfa734a72218a42 |
**Snapshot date:** 2026-12-05  
**Purpose:** Single index of specification documents and their current role/status.  
**Authority:** This register records document existence and verification, not implementation compliance.

| Artifact ID | Document path | Content / responsibility | Status | Latest verified blob SHA |
|---|---|---|---|---|
| SPEC-001 | `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` | Master scope, 13 canonical families, reconciled acceptance traceability, authorization, API/persistence, residual decisions, current score and approval gates. | WORKING DRAFT / REGISTERED | 3c3c1f6700d50c9c8abbe4595611b9d63c3b0234 |
| SPEC-002 | `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md` | 148 numbered criteria across 13 families with criterion-specific positive/negative scenarios; 13 deprecated family-level fallbacks remain unused; all NOT_VERIFIED. | WORKING DRAFT / REGISTERED | 7b9ecec64f7f4f43e95f629d46013531b713d9ee |
| SPEC-003 | `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.md` | All 568 source rows mapped to numbered acceptance criteria; zero family-only mappings, unknown IDs or orphan criteria; 13 legacy family fallbacks deprecated. | WORKING DRAFT / REGISTERED | f32f9cdfdd1e9d3a5f8bf99f7ab0d01c0c6c4865 |
| SPEC-004 | `docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md` | Director, Manager and Warehousekeeper role × resource × action × field × scope baseline; v0.3 route-to-policy enforcement crosswalk and release-blocking negative dimensions. | WORKING DRAFT / REGISTERED | be62b6e35b5942ddb56565e584b14d64a4a0eeb5 |
| SPEC-005 | `docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md` | Target domain state-machine contract v0.2: product, reservation, transfer, supplier inbound, stocktake/adjustment, quote, CSV and audit lifecycles; quantity conservation and command invariants. | WORKING DRAFT / REGISTERED | 12726b7c27c4678a2a29103bbc4dcc9ecbf5ac0a |
| SPEC-006 | `docs/spec/NEXORA_API_CONTRACT_DRAFT.md` | Target API v0.3: /api/v1 boundary, exact quantity representation, operation identity/concurrency, ACL-bound cursors, durable CSV/jobs, exports/artifacts and OpenAPI gates. | WORKING DRAFT / REGISTERED | 5998e3235837f54f27cd99882be4968883be4e77 |
| SPEC-007 | `docs/spec/NEXORA_DATA_MODEL_DRAFT.md` | Target logical data model v0.3: User/Membership separation, tenant-scoped actors, reservation responsibility, transfer returns, quote numbering, exact quantities and transaction invariants. | WORKING DRAFT / REGISTERED | 045bbd8548cdf41b2aa788e6c000e9b1e727264d |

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
Any new document or material edit must update this register and the Specification Change Log in the same work session, with post-write exact-content verification. Update the master specification index as well when the artifact is part of the v1.0 package.

| CTRL-001 | `docs/history/NEXORA_SPECIFICATION_CHANGELOG.md` | Chronological record of specification changes and verification evidence | ACTIVE CONTROL / VERIFIED | `e2c7cd171f41a8e6a623931d80f2e67521637db1` |
| CTRL-002 | `docs/history/NEXORA_SPECIFICATION_DOCUMENT_REGISTER.md` | Index of specification artifacts and their status | ACTIVE CONTROL / VERIFIED | SELF-REFERENCE — see current GitHub blob |

| CTRL-003 | `docs/history/NEXORA_OPEN_DECISION_BACKLOG_2026-12-04.md` | Exact 20-row backlog with seven MVP policy closures, safe deny/hold defaults and legal/operational evidence gates; source tracker statuses unchanged | ACTIVE BACKLOG / VERIFIED | 91543755865d22ba3ded96299781f431994993c0 |

| SPEC-008 | `docs/spec/NEXORA_SECURITY_SESSION_ARCHITECTURE_DRAFT.md` | Security/session target v0.2: approved S1–S6 policy, password history, Director TOTP MFA, recovery, session lifecycle, CSRF target, impersonation and 12 acceptance cases | TECHNICAL PROPOSAL / NOT APPROVED FOR IMPLEMENTATION | 4941f58ca517fc3ef982f5e9f0247dc9082873cf |

| SPEC-009 | `docs/history/NEXORA_SPECIFICATION_COMPLETION_SCORECARD.md` | Weighted specification completion scorecard (76.35%; 76.4% to one decimal), ten approval gates, definition of done and evidence-based progress rules | ACTIVE CONTROL / BASELINE 2026-12-05 | c5022f8746ae72dc6c8ca3f69bfc3aa6907ab471 |
| SPEC-010 | `docs/spec/NEXORA_SERVER_AUTHORIZATION_AUDIT_DRAFT.md` | Source-inspected route × role inventory, direct-HTTP authorization gaps, tenant/object/warehouse scope findings and negative acceptance tests | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | `620a60807da228fd3ff35fbbd8ac1de976434954` |


| SPEC-012 | docs/spec/NEXORA_API_SOURCE_RECONCILIATION_DRAFT.md | Source-inspected comparison of target API contract v0.2 with Express routes and browser client; ten gap groups mapped to target provisions; no tests run | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | 21d8f203a376e51ca3e865c124372054be7bbce7 |

| SPEC-013 | docs/spec/NEXORA_STATE_MACHINE_SOURCE_RECONCILIATION_DRAFT.md | Source-inspected reconciliation of current workflows against target state-machine contract v0.2; six gap groups, approved P1/P2/P3 and C24/S7-S9 rules mapped; no tests run | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | 069333b26afd4e64367f9529a2afd852ecb13039 |

| SPEC-014 | docs/spec/NEXORA_ACCEPTANCE_CRITERIA_QUALITY_AUDIT_DRAFT.md | Quantified acceptance-catalogue quality audit; 148 numbered criteria across all 13 families have concrete positive/negative scenarios; all 30 former family-only mappings remapped to numbered criteria; 13 family fallbacks deprecated; all 148 criteria referenced by source crosswalk | TECHNICAL REVIEW / NOT APPROVED FOR IMPLEMENTATION | audit SHA 1c1e49e297dc99c19b27cb7ce13f04b15cc28865; catalogue SHA 7b9ecec64f7f4f43e95f629d46013531b713d9ee; scorecard SHA 0189f7c1c76e8a4664bd957e1d9acf88681b1312; master SHA 3a06aacf70057b6a9fd1e1652a1bbc66dc4a2461; crosswalk SHA f32f9cdfdd1e9d3a5f8bf99f7ab0d01c0c6c4865 |

| SPEC-015 | docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md | One primary test ID for each of 148 numbered acceptance criteria; fixture/runner/evidence placeholders; all NOT_DESIGNED, no execution evidence | TEST PLANNING / NOT APPROVED FOR IMPLEMENTATION | 27cbe4c87dca8d20fe1cb56f6ec11caf2c6cc441 |

| SPEC-016 | docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md | Deterministic synthetic fixture catalogue, quantity/finance oracles, isolation rules and family-to-fixture mapping; test harness not implemented | TEST DATA DESIGN / NOT APPROVED FOR IMPLEMENTATION | d5280c54a9a0556e5a12a3d45ed4fac2481d8282 |

| SPEC-017 | docs/spec/NEXORA_TEST_HARNESS_GAP_ANALYSIS_DRAFT.md | Source-inspected current test scripts and test harness foundations; target harness architecture H-01–H-09 and 12 closure gaps | TEST ARCHITECTURE / NOT APPROVED FOR IMPLEMENTATION | 40b13bf43eca6527e698b9fb0c84f589a59a33bc |

| SPEC-011 | `docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md` | Source-inspected SQLite comparison; DATA-01–DATA-10 mapped to logical model v0.2; no migrations/tests run | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | `562e6b361017154547b3a5d6858b268f433727fa` |

| SPEC-018 | `docs/spec/NEXORA_SECURITY_SOURCE_RECONCILIATION_DRAFT.md` | Source-to-target security reconciliation: 12 auth/session/MFA/CSRF/impersonation/rate-limit/ingress/audit gap groups mapped to SPEC-008 v0.2; no tests run | TECHNICAL AUDIT / NOT APPROVED FOR IMPLEMENTATION | c7f32f455be32c317159ca9bdec9b3c337ab6095 |
