# NEXORA — FINAL LEGACY NS COLLISION RESOLUTION

Дата: 2026-12-03  
Статус: FINAL SEMANTIC MAPPING FOR THE REVIEWED COLLISION SETS  
Scope: NS-084…NS-094 and NS-506…NS-519 (50 source definitions)

## 1. Authority and preservation

This document supersedes conflicting provisional interpretations in:
- `NEXORA_COLLISION_RESOLUTION_PHASE2.md`;
- `NEXORA_LEGACY_ID_COLLISION_RESOLUTION.md`.

It does not rewrite or delete either historical decision document, the source inventory, or the audit checkpoint. The authoritative source-level mapping is `NEXORA_COLLISION_CANONICAL_MAPPING.csv`, with one row per original source definition.

Legacy NS is not a unique key. Source identity is the tuple of source working key, source audit section and checkpoint line. Canonical IDs below identify semantic requirements; source keys remain provenance.

## 2. Final decision — NS-084…NS-094

### NS-084 — MERGE

- `NEXORA-REQ-0047`, section 30, checkpoint line 1214;
- `NEXORA-REQ-0058`, second section 30, checkpoint line 1267.

Both definitions require finite positive integer stock quantities with no rounding. The second explicitly broadens the same invariant to additional write paths, including future inbound paths. This is one invariant with a broader acceptance-criteria path list, not two independent requirements.

Canonical key: **NEXORA-CAN-STK-QUANTITY-001**.

### NS-085…NS-094 — KEEP SEPARATE

The following pairs remain separate because they protect different invariants, workflows or evidence obligations:

| Legacy ID | First source | Second source | Final treatment |
|---|---|---|---|
| NS-085 | REQ-0048 | REQ-0059 | Separate: conditional bucket update/rollback vs active reservation aggregate reconciliation |
| NS-086 | REQ-0049 | REQ-0060 | Separate: reserve fulfillment vs transfer transit receive/cancel integrity |
| NS-087 | REQ-0050 | REQ-0061 | Separate: workflow bypass removal vs concurrency correctness |
| NS-088 | REQ-0051 | REQ-0062 | Separate: transfer business workflow vs fault-injection/ledger rollback proof |
| NS-089 | REQ-0052 | REQ-0063 | Separate: physical cancellation semantics vs DB constraints/reconciliation |
| NS-090 | REQ-0053 | REQ-0064 | Separate: idempotency vs approved workflow enforcement |
| NS-091 | REQ-0054 | REQ-0065 | Separate: fault-injection test strategy vs physical return/loss handling |
| NS-092 | REQ-0055 | REQ-0066 | Separate: DB persistence constraints vs HTTP permission regression |
| NS-093 | REQ-0056 | REQ-0067 | Separate: adjustment actor/reason audit vs transfer permission matrix |
| NS-094 | REQ-0057 | REQ-0068 | Separate: multi-process concurrency proof vs idempotency contract |

Result: 22 source definitions → 21 canonical requirements. Only one merge.

## 3. Final decision — NS-506…NS-519

The five merges are semantic cross-number pairings. They must not be interpreted as same-number merges:

| Canonical key | Source working keys | Legacy IDs | Final meaning |
|---|---|---|---|
| NEXORA-CAN-DOC-001 | REQ-0480 + REQ-0496 | NS-506 + NS-508 | Quote document content structure and approved sections |
| NEXORA-CAN-DOC-002 | REQ-0482 + REQ-0494 | NS-508 + NS-506 | Immutable canonical PDF bytes per quote revision |
| NEXORA-CAN-DOC-003 | REQ-0485 + REQ-0499 | NS-511 + NS-511 | DOCX derivative bound to a specific revision |
| NEXORA-CAN-DOC-004 | REQ-0486 + REQ-0500 | NS-512 + NS-512 | XLSX derivative tied to the same snapshot and calculation |
| NEXORA-CAN-DOC-005 | REQ-0490 + REQ-0504 | NS-516 + NS-516 | Record-level authorization for artifact listing, preview, download and export |

All remaining source definitions in REQ-0481, REQ-0483, REQ-0484, REQ-0487, REQ-0488, REQ-0489, REQ-0491, REQ-0492, REQ-0493, REQ-0495, REQ-0497, REQ-0498, REQ-0501, REQ-0502, REQ-0503, REQ-0505, REQ-0506 and REQ-0507 remain separate. Similar subject matter is not sufficient reason to merge different acceptance criteria.

Result: 28 source definitions → 23 canonical requirements. Five merges.

## 4. Final totals

| Collision set | Source definitions | Canonical requirements | Merges |
|---|---:|---:|---:|
| NS-084…NS-094 | 22 | 21 | 1 |
| NS-506…NS-519 | 28 | 23 | 5 |
| **Total** | **50** | **44** | **6** |

The mapping CSV therefore contains 50 source rows, 12 rows marked MERGED (six pairs) and 38 rows retained separately. No original source definition is discarded.

## 5. Implementation status is independent

This resolution establishes semantic identity only. It does not assert that any requirement is implemented. Every canonical requirement still needs:
- acceptance criteria and MVP/Future classification;
- current code evidence and relevant test evidence;
- source provenance and dependency links;
- a separate implementation status (IMPLEMENTED / PARTIAL / MISSING / NOT VERIFIED / NEEDS OWNER DECISION).

No code, database schema/data, catalog, stock or user data was changed. Tests/build/CI were not run.
