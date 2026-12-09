# NEXORA — PHASE 2 COLLISION REVIEW: NS-084…094 AND NS-506…519

Дата: 2026-12-03  
Статус: first collision batch reviewed; semantic merge decisions are provisional  
Source: `NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv`, checkpoint lines shown below

## 1. Rules

- Legacy NS number is not a unique identifier when reused in different checkpoint sections.
- The `NEXORA-REQ-xxxx` values below are the inventory's current working keys. They preserve source-row identity; they are not yet approved final semantic IDs.
- Similar requirements are merged only when they protect the same invariant and have compatible scope. Related requirements with distinct acceptance criteria remain separate.
- Historical checkpoint text is not rewritten.

## 2. Collision batch A — NS-084…NS-094

The first occurrence is from section 30, “Складские операции и целостность количеств” (checkpoint lines 1214–1224). The second occurrence is from the second section 30, “Аудит целостности складских операций и конкурентного доступа” (lines 1267–1277, with NS-092…094 continuing in section 31 at lines 1329–1331).

| Legacy NS | First source key / line | First definition | Second source key / line | Second definition | Relationship decision |
|---|---|---|---|---|---|
| NS-084 | NEXORA-REQ-0047 / 1214 | Strict finite positive integer quantity validation; no rounding | NEXORA-REQ-0058 / 1267 | Same validation across all write paths incl. future inbound paths | **MERGE CANDIDATE** — one canonical quantity-validation invariant; second source adds explicit path coverage |
| NS-085 | NEXORA-REQ-0048 / 1215 | Conditional reserve/transit updates; rollback instead of MAX(0) | NEXORA-REQ-0059 / 1268 | Active reservation aggregate must reconcile with stock reserve; no clamp masking | **KEEP SEPARATE** — conditional bucket update vs reservation aggregate reconciliation |
| NS-086 | NEXORA-REQ-0049 / 1216 | Fulfill requires active reservation, stock >= qty and reserve >= qty; atomic close | NEXORA-REQ-0060 / 1269 | Receive/cancel require enough transit; atomic document/bucket/ledger change | **KEEP SEPARATE** — reserve fulfillment vs transfer transit integrity |
| NS-087 | NEXORA-REQ-0050 / 1217 | Remove instantReceive from API/store/types | NEXORA-REQ-0061 / 1270 | Concurrent safety under parallel quantity operations, busy/retry handling | **KEEP SEPARATE** — bypass-path removal vs concurrency correctness |
| NS-088 | NEXORA-REQ-0051 / 1218 | Transfer request/approval/reject/send/partial receipt and role separation | NEXORA-REQ-0062 / 1271 | Fault injection and ledger coupling/rollback | **KEEP SEPARATE** — business workflow vs transaction-failure proof |
| NS-089 | NEXORA-REQ-0052 / 1219 | Physical cancellation/return must not restore stock without evidence | NEXORA-REQ-0063 / 1272 | DB constraints and reconciliation diagnostic report | **KEEP SEPARATE** — physical event semantics vs database invariants/reconciliation |
| NS-090 | NEXORA-REQ-0053 / 1220 | Idempotency for reserve/transfer/adjust/receive | NEXORA-REQ-0064 / 1273 | Remove/isolate instantReceive and enforce approved workflow | **KEEP SEPARATE** — request replay safety vs workflow bypass prevention; related to NS-087 first occurrence |
| NS-091 | NEXORA-REQ-0054 / 1221 | Fault-injection tests across reserve/transfer/adjust/ledger/import | NEXORA-REQ-0065 / 1274 | Physical return evidence and loss/damage handling | **KEEP SEPARATE** — test strategy vs physical return business rule |
| NS-092 | NEXORA-REQ-0055 / 1222 | DB CHECK/STRICT constraints and safe migration | NEXORA-REQ-0066 / 1329 | HTTP permission regression matrix | **KEEP SEPARATE** — persistence invariants vs API authorization |
| NS-093 | NEXORA-REQ-0056 / 1223 | Mandatory stock adjustment reason, before/after and actor | NEXORA-REQ-0067 / 1330 | Transfer workflow permissions split by action | **KEEP SEPARATE** — adjustment audit vs transfer authorization |
| NS-094 | NEXORA-REQ-0057 / 1224 | Multi-connection/process concurrency tests | NEXORA-REQ-0068 / 1331 | Idempotency across all quantitative write operations incl. inbound and CSV confirm | **KEEP SEPARATE** — concurrency race proof vs idempotency contract |

### Batch A provisional merge result

One clear merge candidate: NS-084 first + NS-084 second. Keep both source keys as provenance and carry the broader endpoint coverage into one canonical acceptance criterion. All other pairs remain separate at this stage. Related pairs (instantReceive, physical return, concurrency/idempotency) are cross-referenced, not merged.

## 3. Collision batch B — NS-506…NS-519

Both definitions come from duplicated section 68 headings. First occurrence source keys are NEXORA-REQ-0480…0493 (checkpoint lines 4455–4468). Second occurrence source keys are NEXORA-REQ-0494…0507 (lines 4563–4576).

| Legacy NS | First source key | First definition | Second source key | Second definition | Relationship decision |
|---|---|---|---|---|---|
| NS-506 | NEXORA-REQ-0480 | Quote print template structure: seller/buyer, number/revision/date, lines, totals, terms, validity, contacts | NEXORA-REQ-0494 | Immutable original PDF per prepared revision | **CROSS-ID MERGE CANDIDATE** with NS-508 second occurrence; distinct from PDF immutability |
| NS-507 | NEXORA-REQ-0481 | Seller-specific branding and seller asset binding | NEXORA-REQ-0495 | Immutable quote revision snapshot as PDF source | **KEEP SEPARATE** — seller branding vs document data snapshot |
| NS-508 | NEXORA-REQ-0482 | Preserve original PDF bytes per issued revision | NEXORA-REQ-0496 | Document structure: seller/buyer, line table, discounts, taxes, totals, terms | **CROSS-ID MERGE CANDIDATE** with NS-506 first occurrence; PDF bytes are separate |
| NS-509 | NEXORA-REQ-0483 | Artifact checksum/MIME/size/revision/template/renderer metadata | NEXORA-REQ-0497 | Renderer/template versions, locale/timezone/calculation version | **KEEP SEPARATE, LINK** — integrity metadata vs deterministic render provenance |
| NS-510 | NEXORA-REQ-0484 | Immutable template and asset version pinning per revision | NEXORA-REQ-0498 | PDF typography/pagination and Cyrillic/A4 regression | **KEEP SEPARATE** — template immutability vs visual layout correctness |
| NS-511 | NEXORA-REQ-0485 | DOCX optional derivative from same snapshot | NEXORA-REQ-0499 | DOCX derivative bound to a specific revision | **MERGE CANDIDATE** — same derivative/export invariant |
| NS-512 | NEXORA-REQ-0486 | XLSX optional derivative with fixed values and totals | NEXORA-REQ-0500 | XLSX from same snapshot totals/calculation model | **MERGE CANDIDATE** — same cross-format calculation invariant |
| NS-513 | NEXORA-REQ-0487 | Private seller asset storage, validation, checksum/version/audit | NEXORA-REQ-0501 | Private artifact storage and per-download authorization | **KEEP SEPARATE** — source brand assets vs generated quote artifacts |
| NS-514 | NEXORA-REQ-0488 | Embedded Cyrillic fonts and locale/timezone/currency/rounding snapshot | NEXORA-REQ-0502 | Secure brand asset upload validation and versioning | **KEEP SEPARATE** — deterministic document rendering vs secure asset ingestion |
| NS-515 | NEXORA-REQ-0489 | Multi-page A4 layout, repeated headers, wrapping and page numbering | NEXORA-REQ-0503 | Immutable asset versions pinned to issued document | **KEEP SEPARATE** — pagination vs asset snapshot |
| NS-516 | NEXORA-REQ-0490 | Server-side quote/revision ACL for preview/download | NEXORA-REQ-0504 | Record-level ACL for listing/preview/download/re-export | **MERGE CANDIDATE** — same artifact authorization invariant; retain full action coverage |
| NS-517 | NEXORA-REQ-0491 | Download/preview/print must not mark quote as sent; explicit send event | NEXORA-REQ-0505 | Atomic document preparation; no partial prepared state or lost number | **KEEP SEPARATE** — send lifecycle vs preparation transaction |
| NS-518 | NEXORA-REQ-0492 | Failed generation must not leave issued status without PDF | NEXORA-REQ-0506 | Artifact integrity metadata: SHA-256, MIME, size, actor/time and versions | **KEEP SEPARATE** — failure atomicity vs artifact metadata; link to NS-509 first |
| NS-519 | NEXORA-REQ-0493 | Print regression suite covering typography, ACL, checksum, rollback | NEXORA-REQ-0507 | PDF/DOCX/XLSX parity from one snapshot/calculation model | **KEEP SEPARATE** — regression coverage vs format parity contract |

### Batch B provisional merge result

- Merge candidates: NS-506 first + NS-508 second (document structure); NS-508 first + NS-506 second (immutable PDF artifact); NS-511 pair; NS-512 pair; NS-516 pair.
- Keep separate but cross-link: NS-509/NS-518 integrity metadata and NS-517/NS-518 preparation/send atomicity are related but have different acceptance criteria.
- All original source keys remain traceable. No source rows are deleted.

## 4. Status and next work

- Reviewed 22 duplicated legacy-number pairs (NS-084…094 and NS-506…519).
- Batch A: 1 clear merge candidate; remaining pairs kept separate pending full canonical requirement synthesis.
- Batch B: 5 merge candidates (including two cross-number pairings); remaining pairs kept separate.
- This is a semantic review, not a final implementation status. The source inventory remains `NOT_REVERIFIED / TO_CLASSIFY / PENDING_SEMANTIC_REVIEW` until canonical requirements and evidence mapping are completed.
- No application code, schema, database, catalog, stock or user data changed.
- Tests were not run.

Next: process the remaining 13 collision numbers outside these two duplicated ranges, then synthesize the first canonical stock/inventory/transfer requirement family.
