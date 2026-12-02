# NEXORA — LEGACY NS IDENTIFIER COLLISION RESOLUTION

Дата: 2026-12-03  
Статус: Phase 2 — решение по коллизиям идентификаторов, semantic merge proposal  
Источник строк: \`NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv\` и checkpoint, строки указаны в таблице.

## 1. Правило

Legacy NS ID не является уникальным ключом. При одинаковом NS сохраняются оба исходных определения. Каноническая идентичность определяется сочетанием:
- source audit section;
- source checkpoint line;
- source inventory working key;
- canonical requirement key, назначаемый после семантического сравнения.

Исходные checkpoint и CSV inventory не переписываются. Этот документ задаёт proposed canonical mapping для двух конфликтных серий.

## 2. Коллизия NS-084…NS-094 — одинаковый номер, разные требования

В двух разделах блока 30 требования относятся к разным инвариантам/операциям. **Ни одна пара не объединяется.** Для каждой строки назначается самостоятельный canonical key.

| Legacy NS | Inventory key A / строка | Inventory key B / строка | Решение |
|---|---|---|---|
| NS-084 | NEXORA-REQ-0047 / 1214 | NEXORA-REQ-0058 / 1267 | KEEP SEPARATE — strict quantity validation; второе определение расширяет покрытие write paths |
| NS-085 | NEXORA-REQ-0048 / 1215 | NEXORA-REQ-0059 / 1268 | KEEP SEPARATE — conditional bucket updates vs reservation aggregate reconciliation |
| NS-086 | NEXORA-REQ-0049 / 1216 | NEXORA-REQ-0060 / 1269 | KEEP SEPARATE — reserve fulfillment vs transit receive/cancel integrity |
| NS-087 | NEXORA-REQ-0050 / 1217 | NEXORA-REQ-0061 / 1270 | KEEP SEPARATE — remove instantReceive vs concurrency safety |
| NS-088 | NEXORA-REQ-0051 / 1218 | NEXORA-REQ-0062 / 1271 | KEEP SEPARATE — transfer workflow vs fault injection/ledger coupling |
| NS-089 | NEXORA-REQ-0052 / 1219 | NEXORA-REQ-0063 / 1272 | KEEP SEPARATE — physical transfer cancellation vs DB constraints/reconciliation |
| NS-090 | NEXORA-REQ-0053 / 1220 | NEXORA-REQ-0064 / 1273 | KEEP SEPARATE — operation idempotency vs workflow bypass removal |
| NS-091 | NEXORA-REQ-0054 / 1221 | NEXORA-REQ-0065 / 1274 | KEEP SEPARATE — fault-injection testing vs physical return decision |
| NS-092 | NEXORA-REQ-0055 / 1222 | NEXORA-REQ-0066 / 1329 | KEEP SEPARATE — database constraints vs HTTP permission regression |
| NS-093 | NEXORA-REQ-0056 / 1223 | NEXORA-REQ-0067 / 1330 | KEEP SEPARATE — adjustment reason/audit vs transfer permission matrix |
| NS-094 | NEXORA-REQ-0057 / 1224 | NEXORA-REQ-0068 / 1331 | KEEP SEPARATE — multi-process concurrency tests vs idempotency contract |

**Canonicalization result:** 22 source definitions → 22 independent canonical requirements. Не допускать автоматического объединения по legacy ID.

## 3. Коллизия NS-506…NS-519 — перекрывающиеся печатные требования

В двух разделах блока 68 часть требований — точные/почти точные повторы, часть — разные уровни одной подсистемы. Решение ниже разделяет их.

| Legacy NS | Inventory key A / строка | Inventory key B / строка | Решение |
|---|---|---|---|
| NS-506 | NEXORA-REQ-0480 / 4455 — print template structure | NEXORA-REQ-0494 / 4563 — canonical PDF artifact | KEEP SEPARATE |
| NS-507 | NEXORA-REQ-0481 / 4456 — seller-specific branding | NEXORA-REQ-0495 / 4564 — immutable quote snapshot | KEEP SEPARATE |
| NS-508 | NEXORA-REQ-0482 / 4457 — canonical PDF bytes per revision | NEXORA-REQ-0496 / 4565 — document structure | MERGE CANDIDATE with NS-506/A and NS-519? No: canonical PDF bytes is paired with NS-506/B; document structure is paired with NS-506/A |
| NS-509 | NEXORA-REQ-0483 / 4458 — artifact integrity metadata | NEXORA-REQ-0497 / 4566 — renderer/template versioning | KEEP SEPARATE |
| NS-510 | NEXORA-REQ-0484 / 4459 — immutable template/assets version | NEXORA-REQ-0498 / 4567 — PDF typography/pagination | KEEP SEPARATE |
| NS-511 | NEXORA-REQ-0485 / 4460 — DOCX derivative | NEXORA-REQ-0499 / 4568 — DOCX derivative per revision | MERGE CANDIDATE |
| NS-512 | NEXORA-REQ-0486 / 4461 — XLSX derivative | NEXORA-REQ-0500 / 4569 — XLSX from snapshot/calculation | MERGE CANDIDATE |
| NS-513 | NEXORA-REQ-0487 / 4462 — seller brand asset management | NEXORA-REQ-0501 / 4570 — private artifact storage | KEEP SEPARATE |
| NS-514 | NEXORA-REQ-0488 / 4463 — deterministic fonts/locale | NEXORA-REQ-0502 / 4571 — secure brand asset upload | KEEP SEPARATE |
| NS-515 | NEXORA-REQ-0489 / 4464 — multi-page print layout | NEXORA-REQ-0503 / 4572 — immutable asset versions | KEEP SEPARATE |
| NS-516 | NEXORA-REQ-0490 / 4465 — artifact authorization | NEXORA-REQ-0504 / 4573 — record-level artifact authorization | MERGE |
| NS-517 | NEXORA-REQ-0491 / 4466 — download is not sent | NEXORA-REQ-0505 / 4574 — atomic document preparation | KEEP SEPARATE |
| NS-518 | NEXORA-REQ-0492 / 4467 — artifact failure atomicity | NEXORA-REQ-0506 / 4575 — artifact integrity metadata | KEEP SEPARATE |
| NS-519 | NEXORA-REQ-0493 / 4468 — print regression suite | NEXORA-REQ-0507 / 4576 — cross-format parity | KEEP SEPARATE |

### 3.1. Clarification of crossed duplicate pairs

The duplicate concepts are not aligned by the same NS number:

- Document structure: \`NEXORA-REQ-0480\` (NS-506, first section) + \`NEXORA-REQ-0496\` (NS-508, second section). MERGE CANDIDATE into one canonical requirement covering required blocks and legally approved content.
- Canonical PDF bytes: \`NEXORA-REQ-0482\` (NS-508, first section) + \`NEXORA-REQ-0494\` (NS-506, second section). MERGE CANDIDATE into one canonical requirement for persisted immutable PDF artifact per prepared/issued revision. Exact lifecycle boundary must be reconciled with quote status requirements.
- DOCX derivative: \`NEXORA-REQ-0485\` + \`NEXORA-REQ-0499\`. MERGE into one requirement.
- XLSX derivative: \`NEXORA-REQ-0486\` + \`NEXORA-REQ-0500\`. MERGE into one requirement.
- Artifact authorization: \`NEXORA-REQ-0490\` + \`NEXORA-REQ-0504\`. MERGE into one requirement; include list, preview, download and export endpoints.

The table's NS-508 row must therefore be interpreted together with this crossed-pair section, not as an independent same-number merge.

### 3.2. Proposed canonical groups

| Proposed canonical key | Source working keys | Canonical meaning |
|---|---|---|
| NEXORA-CAN-DOC-001 | REQ-0480 + REQ-0496 | Quote document content structure and approved sections |
| NEXORA-CAN-DOC-002 | REQ-0482 + REQ-0494 | Immutable canonical PDF bytes per revision |
| NEXORA-CAN-DOC-003 | REQ-0485 + REQ-0499 | DOCX derivative tied to a specific revision |
| NEXORA-CAN-DOC-004 | REQ-0486 + REQ-0500 | XLSX derivative tied to same snapshot/calculation |
| NEXORA-CAN-DOC-005 | REQ-0490 + REQ-0504 | Record-level authorization for artifact listing/preview/download/export |

All other definitions in NS-506…NS-519 remain separate canonical requirements. Similar topic is not sufficient reason to merge.

## 4. Totals

- Collision groups reviewed: 25 legacy NS IDs.
- Source definitions reviewed in these groups: 50.
- NS-084…NS-094: 22 → 22 canonical requirements, no merges.
- NS-506…NS-519: 28 → 23 canonical requirements after 5 semantic merges.
- Total proposed reduction from collisions: 5 redundant definitions, not 25.
- Historical source definitions remain intact and traceable.

## 5. Important boundary

This is a semantic identity resolution, not a claim that these features are implemented. Every canonical requirement still needs:
- current code and test evidence;
- acceptance criteria;
- MVP/Future classification;
- role matrix;
- dependencies;
- status (implemented / partial / missing / product decision / future).

The initial verification report remains preliminary. No tests were run and no application code or data was changed.
