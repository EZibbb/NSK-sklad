# NEXORA — SEMANTIC REQUIREMENTS CLUSTERS, PHASE 2

Дата: 2026-12-03  
Статус: thematic normalization proposal; not final master specification.

## 1. Цель

Свести повторяющиеся требования по складам, входящим поставкам, КП и финансовой модели в смысловые группы. Это не механическое объединение всех требований одной темы: отдельные инварианты, сущности, роли и контрольные механизмы остаются отдельными canonical requirements.

Для каждой группы приведены legacy источники. Полные исходные формулировки находятся в \`NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv\`.

## 2. Входящие поставки и транзит

### 2.1. Кандидаты на общую предметную группу

| Предметная область | Legacy источники | Каноническая граница |
|---|---|---|
| Persistent CSV review registry | NS-120…NS-123, NS-274…NS-275, NS-563…NS-580 | Сохранять исходную строку, hash, row, SKU/name/quantity и review status; импорт не является фактической поставкой |
| Отдельная supplier shipment model | NS-120, NS-274, NS-563…NS-580 | Отдельная сущность поставки/строк, не TransferOrder и не review item |
| Review item conversion/closure | NS-121…NS-122, NS-275 | Явные переходы с обязательными полями или причиной закрытия, идемпотентность перехода |
| Product identity resolution | NS-123, NS-282 | Разрешение исходного SKU в immutable productId; неоднозначность требует выбора, исходные данные сохраняются |
| Partial supplier receipt | NS-124…NS-127, NS-276…NS-277 | Несколько приёмок, remaining quantity, over-receipt guard, атомарный stock+ledger update |
| Actor/audit trail | NS-128, NS-278, NS-559 | Actor ID/name/role, impersonation, time, before/after и связь с source/document/receipt |
| Source deduplication | NS-129, NS-279, NS-282 | Exact-file dedup и semantic/business-key review — разные уровни, автоматическое слияние по SKU/qty запрещено |
| Shipment reconciliation | NS-130, NS-281, NS-549…NS-562 | Сверка заявлено/отправлено/принято/остаток в пути/расхождение; не изменять остатки автоматически |
| Status and transition integrity | NS-131, NS-275, NS-281 | Серверные команды, обязательные поля для статуса, запрет невалидных переходов |
| Supplier directory and external refs | NS-132, NS-423…NS-435 | Справочник поставщика и исторический snapshot реквизитов; отдельная сущность от seller/counterparty в КП, пока не принято решение об общей модели |
| Role matrix and tests | NS-133, NS-280, NS-584? | Разделять право импорта CSV, оформления поставки и физической приёмки |

**Уточнение:** диапазон NS-563…NS-580 из блока 72 повторяет/расширяет registry и supplier shipment concerns, но не каждое его требование является дубликатом NS-120…NS-133 или NS-274…NS-282. В частности, actor attribution, endpoint permissions, отсутствие conversion/close endpoints и разница между review registry и реальным receipt workflow требуют самостоятельных критериев.

### 2.2. Разделение процессов

1. CSV source → review registry: только фиксация ожидаемого/заявленного транзита; физические остатки не меняются.
2. Review item → supplier shipment: формализация поставки и привязка к исходной строке.
3. Supplier shipment → receipt: фактическая приёмка одной или несколькими операциями.
4. Receipt → stock + ledger: только подтверждённое принятое количество увеличивает физический остаток в одной транзакции.
5. Supplier return/damage/shortage: отдельные документированные исходы, не маскирующие исходное заявленное количество.

Эти этапы связаны, но не должны сливаться в одну операцию «импортировать транзит».

## 3. Складские количества, резервы и внутренние перемещения

| Каноническая тема | Legacy источники | Не объединять с |
|---|---|---|
| Strict integer quantity validation | NS-084, NS-377, NS-549…NS-562 | Decimal money quantities; товарные цены могут иметь иную точность |
| Physical stock / reserve / free invariant | NS-269, NS-271…NS-273, NS-535…NS-548 | Incoming supplier transit, который не входит в physical stock |
| Reservation document ↔ reserve aggregate | NS-085, NS-086, NS-269, NS-374…NS-398 | Transfer transit aggregate |
| Transfer document ↔ transit aggregate | NS-086, NS-270, NS-271, NS-374…NS-398 | Supplier shipment remaining quantity |
| Atomicity and rollback | NS-088, NS-091, NS-273, NS-550…NS-562 | Idempotency: это самостоятельная гарантия |
| Concurrency safety | NS-087, NS-094, NS-273, NS-277, NS-546 | Fault-injection: отдельный вид проверки |
| Idempotency | NS-090, NS-094, NS-127, NS-277, NS-546 | Concurrency safety; обе гарантии нужны |
| DB-level constraints | NS-092, NS-272, NS-560 | Application validation; constraints дополняют её |
| Workflow bypass prevention | NS-087, NS-090, NS-088, NS-093…NS-094 | Permission checks; bypass и ACL — разные риски |
| Internal transfer lifecycle | NS-088…NS-089, NS-093, NS-264…NS-268, NS-535…NS-548 | Supplier shipment lifecycle |
| Physical return/cancel semantics | NS-089, NS-091, NS-535…NS-548 | Simple cancellation status; физическое перемещение груза должно быть доказуемо |
| Manual adjustments, returns, inventory | NS-549…NS-562 | Reserve release/fulfillment and supplier receipt; отдельные типы движения |
| Ledger integrity and reconciliation | NS-147…NS-158, NS-549…NS-562 | Automatic stock repair; reconciliation initially reports discrepancies only |

### 3.1. Обязательные количественные инварианты

- \`stock\` — физическое количество на складе.
- \`reserve\` — часть физического stock.
- \`free = stock - reserve\`.
- \`stock = free + reserve\`.
- \`0 <= reserve <= stock\`.
- Incoming supplier transit не включается в stock/free до фактической приёмки.
- Internal transfer transit и incoming supplier shipment — разные учётные сущности.
- Недостаточное количество должно приводить к явному отказу и rollback, а не к clamp через MAX(0,...).
- Reconciliation выявляет расхождения и не корректирует реальные остатки автоматически.

## 4. Коммерческие предложения и денежная модель

| Каноническая тема | Legacy источники | Граница |
|---|---|---|
| Quote lifecycle and revisions | NS-399…NS-411, NS-449…NS-463 | State machine, immutable revisions, numbering, send/cancel events |
| Quote header and lines | NS-490…NS-505 | Document editor, line identity, UOM, quantities, price and snapshots |
| Quote ownership and ACL | NS-464…NS-477, NS-478…NS-489 | Record-level access, owner/assigned manager, ACL before pagination |
| Quote registry | NS-478…NS-489 | Search/filter/pagination and role-scoped metrics |
| Seller/counterparty directory | NS-423…NS-435, NS-521…NS-534 | Seller is issuing legal entity; counterparty is customer; separate roles and snapshots |
| Quote-reservation linkage | NS-374…NS-398, NS-535…NS-548 | Explicit reserve command, quote and line references, no stock effect on quote save |
| FX snapshot | NS-315…NS-318, NS-412…NS-414 | Rate source/date/pair/override and immutable quote revision snapshot |
| Decimal-safe money | NS-316…NS-317, NS-417…NS-422 | Exact stored values, currency precision, explicit rounding and display separation |
| Tax/discount model | NS-415…NS-416, NS-490…NS-505 | Owner decision required; do not invent VAT/tax rules |
| Print artifacts and templates | NS-436…NS-448, NS-506…NS-520, NS-521…NS-534 | Canonical PDF, derivatives, immutable template/assets, secure storage and authorization |

### 4.1. Distinctions to preserve

- Quote revision snapshot ≠ generated PDF artifact.
- Canonical PDF ≠ DOCX/XLSX derivative.
- Template version ≠ renderer version.
- Seller organization ≠ customer/counterparty.
- Catalog currency ≠ quote document currency.
- FX display value ≠ immutable applied FX snapshot.
- Exact stored money ≠ localized display formatting.
- Quote download/preview ≠ explicit confirmation that it was sent.
- Quote save/edit ≠ reservation creation.

## 5. Preliminary merge policy

The following can be merged at the wording/evidence level where criteria are equivalent:
- repeated descriptions of the same immutable artifact;
- repeated descriptions of DOCX/XLSX derivatives from the same snapshot;
- repeated descriptions of the same artifact ACL enforcement;
- repeated source-registry persistence/dedup requirements where the exact source identity and expected behavior match.

The following must remain distinct:
- supplier receipt vs internal transfer receipt;
- reserve aggregate vs transfer transit aggregate;
- idempotency vs concurrency;
- DB constraints vs application validation;
- fault injection vs ordinary regression tests;
- immutable business snapshot vs immutable binary artifact;
- actor attribution vs record-level authorization;
- seller directory vs counterparty directory unless a deliberate shared-party domain model is approved;
- physical stock reconciliation vs automatic correction.

## 6. Open owner decisions retained (not inferred)

- Whether standalone supplier purchase orders are required in MVP, or supplier shipment plus external reference is sufficient.
- Who confirms supplier dispatch.
- Whether shortage/excess/damage/quarantine are MVP receipt outcomes.
- Whether multiple review rows can be grouped into one shipment/line.
- Whether multiple shipments may fulfil one supplier PO.
- Whether managers may view/edit each other's quotes.
- Whether managers are restricted to assigned seller organizations.
- VAT/tax regime and whether prices include tax.
- Currency precision and rounding policy.
- Quote revision rules after prepared/sent.
- Physical return workflow for dispatched internal transfers.
- Whether inventory counts require director approval and whether adjustments require evidence attachments.

## 7. Status

This document is a semantic map, not a final canonical requirement register. It does not mark features as implemented. Current code evidence is maintained separately in \`NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md\`. Tests have not been run as part of this mapping.
