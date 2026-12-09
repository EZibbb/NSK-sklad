# NEXORA — REQUIREMENTS VERIFICATION, PHASE 2 (INITIAL CODE CROSSWALK)

Дата: 2026-12-03  
Статус: initial verification sample; not a complete requirement-by-requirement certification.

## 1. Scope and evidence

The source inventory is stored in \`NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv\`. It contains 568 extracted requirement definitions with their original NS number, audit section and checkpoint line.

This report records a first verification pass against the current default-branch code for three high-impact clusters: incoming supplier transit, stock/reservations/internal transfers, and commercial quotes. It is not a test run and does not authorize implementation.

### Files read

| File | Blob SHA |
|---|---|
| \`server.ts\` | \`86818ec2f210874361c64f55048c19b3d833da6e\` |
| \`server/store.ts\` | \`600328ee5460f9e4b2f28efbacb556a3bb6accb8\` |
| \`shared/types.ts\` | \`67e517ecda43b548b92925e7b2078eecf9bc6f86\` |
| \`server/db.ts\` | \`b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1\` |
| \`server/store.test.ts\` | \`5316218a98d4bb79956becb22a3bf242244beb4c\` |
| \`src/components/AdminControlView.tsx\` | \`2bf6e56f8cba4641542ddcb6d8581786ec688518\` |

The repository default branch code-search results point to commit \`7dc1a0de31f05fa08b294d60c25e671c9a3d6a49\`; the file blob SHAs above identify the exact file versions inspected.

## 2. Initial evidence matrix

| Cluster | Observed implementation | Missing / incomplete against target | Preliminary status |
|---|---|---|---|
| Incoming transit review registry | Persistent \`inbound_transit_review_items\`; CSV preview/import/list; SHA-256 exact-source dedup; SQLite unique(source_hash, source_row); no stock mutation during import; test coverage for persistence, duplicate exact file, fractional rejection and SQLite reopen | No supplier shipment/order/receipt entities found in inspected schema/types; no conversion/close transitions; converted_shipment_id has no FK; no actor member ID/time persisted for review lifecycle; endpoints use canImportCsv; UI only imports and lists | PARTIALLY IMPLEMENTED |
| Supplier partial receipt | None found in inspected supplier-inbound model/API | Shipment lines, received/remaining buckets, partial receipt, over-receipt guard, receipt ledger coupling, supplier return workflow absent in inspected surfaces | MISSING (preliminary) |
| Reservation | Reservation entity and create/release/fulfill methods; transactions; ledger events; active/fulfilled/released statuses | quantity is Math.round before validation; release uses MAX(0,reserve-qty); fulfill checks stock but not reserve aggregate then clamps reserve/stock; no idempotency key visible in method signature; creator stored as display name and role, not stable member ID in reservation record | PARTIALLY IMPLEMENTED |
| Internal transfer | Transfer entity; create/receive/cancel; transaction and ledger events; transit bucket | instantReceive remains supported; quantity is Math.round; receive/cancel clamp transit with MAX(0); no partial receive; current implementation lacks approval/request state in TransferOrder type; cancel restores source stock without proving physical return | PARTIALLY IMPLEMENTED |
| Commercial quotes | No Quote/QuoteLine/QuoteDocument type found in shared/types.ts; no quote table found in server/db.ts; no quote route found in inspected server.ts; targeted code searches for quote model/quoteId/quote lines returned no matches | Quote entity/lifecycle/lines/seller and counterparty snapshots/registry/renderer/artifact storage/quote-linked reservation absent from inspected primary surfaces | MISSING (preliminary; broaden repository scan before final certification) |

## 3. Detailed evidence

### 3.1 Incoming supplier transit

- \`server/db.ts:313-339\`: migration \`0008_inbound_transit_review_registry\` creates \`inbound_transit_review_items\`. Quantity is integer and CHECK > 0; status is limited to requires_details / converted_to_inbound_shipment / closed_without_shipment; sender, destination, dates, converted_shipment_id and closure_reason are nullable; UNIQUE(source_hash, source_row). \`converted_shipment_id\` is not declared as a foreign key.
- \`server/store.ts:3087-3135\`: CSV preview validates headers, nonnegative integer transit quantity, skips zero, requires SKU and name for nonzero values, hashes exact CSV bytes/content with SHA-256, and reports existing rows by source hash + source row.
- \`server/store.ts:3137-3161\`: import inserts only review rows using INSERT OR IGNORE; actorName and actorRole are accepted but not written to the review table; no product/stock/transit posting occurs in this method.
- \`server/store.ts:3164-3188\`: list reads current status and nullable metadata.
- \`server.ts:1041-1084\`: GET/preview/import endpoints all require canImportCsv. Import passes display actor name and role only.
- \`src/components/AdminControlView.tsx:361-410\`: UI loads, previews and imports registry rows. The inspected code has no transition action for converting or closing an item.
- \`server/store.test.ts:1533-1604\`: tests assert nonzero rows only, no stock/product mutation, exact-content duplicate suppression, fractional rejection, persistence after SQLite reopen. These tests were read, not executed.

### 3.2 Reservations and internal transfers

- \`shared/types.ts:145-183\`: TransferOrder only has in_transit / received / cancelled. Reservation only has active / fulfilled / released. No quote linkage or stable creator member ID appears in these interfaces.
- \`server/store.ts:2243-2326\`: createReserve rounds quantity with Math.round, checks free stock, increments reserve and inserts reservation plus ledger event in a transaction.
- \`server/store.ts:2329-2373\`: releaseReserve uses \`reserve = MAX(0, reserve - ?)\`, then closes reservation and writes ledger event.
- \`server/store.ts:2375-2420\`: fulfillReserve checks physical stock, then uses MAX(0) for both reserve and stock decrement, closes reservation and writes ledger event.
- \`server/store.ts:2437-2536\`: createTransfer accepts optional instantReceive, rounds quantity, decrements source stock, then either immediately increases destination stock or increases transit. It inserts transfer and ledger event.
- \`server/store.ts:2538-2582\`: receiveTransfer accepts only full transfer quantity and clamps transit with MAX(0), then increments stock and closes transfer.
- \`server/store.ts:2584-2610+\`: cancelTransfer removes transit with MAX(0) and restores source stock automatically.
- \`server/store.ts:2640-2654\`: adjustStock also rounds quantity before checking it.
- \`server.ts:815+\` and \`835+\`: transfer create and receive routes call store methods; detailed route permission matrix still needs a separate full pass.

### 3.3 Commercial quotes

The inspected \`shared/types.ts\` contains Reservation and TransferOrder models but no Quote/QuoteLine types. The inspected \`server/db.ts\` migration list contains no quote table. The inspected \`server.ts\` has no quote route, and targeted repository code searches for QuoteDocument/QuoteLine, quoteId, quoteNumber and quote status/seller/counterparty model returned no results.

This is sufficient for a preliminary finding that quote implementation is absent from the principal schema/type/API surfaces. Before final status, Phase 2 must still scan the entire repository for alternative naming, branches and generated assets. The historical audits describe intended scope, not implemented code.

## 4. Requirement families covered by this first pass

This first crosswalk primarily informs the following source ranges/clusters (it does not yet assign every individual NS item a final status):

- NS-084…NS-094 and NS-269…NS-273: quantity validation, reserve/transit integrity, concurrency and fault safety.
- NS-120…NS-133, NS-274…NS-282, NS-563…NS-580: inbound transit registry and supplier shipment lifecycle.
- NS-374…NS-398, NS-535…NS-548: reservation lifecycle, quote linkage, ownership and fulfillment.
- NS-549…NS-562: adjustments, returns, inventory and reconciliation.
- NS-399…NS-534: commercial quote lifecycle, money, templates, artifacts, access and registry.

Duplicate legacy IDs remain ambiguous until each source section is cross-referenced; no canonical merge is declared in this report.

## 5. What has and has not been done

Done:
- Extracted all 568 NS definition lines into the source inventory.
- Recorded 543 unique legacy numbers and 25 duplicate-number collisions.
- Read the primary current code files listed above.
- Produced an initial evidence-backed status for the three high-impact clusters.

Not done:
- Tests have NOT been run.
- No application code, database, catalog, stock or user data has been changed.
- No final semantic merge of all 568 definitions.
- No full repository scan for every quote/finance/document feature.
- No complete role/permission matrix or line-by-line acceptance criteria mapping.
- No final status assignment for every canonical requirement.

## 6. Next verification sequence

1. Scan the full repository for all commercial quote, seller, counterparty, artifact, tax, FX snapshot and template structures.
2. Extract source definitions into canonical semantic groups, starting with the 25 legacy-ID collisions.
3. Verify all stock/transfer/adjustment/return/ledger requirements against code and tests.
4. Verify auth, permissions, team lifecycle, session revocation, audit log and backups.
5. Verify product lifecycle, CSV round-trip, warehouse settings and deployment/production controls.
6. Add exact code/test evidence and acceptance criteria to each canonical requirement.
7. Only then produce the owner-decision register and draft MASTER TECHNICAL SPECIFICATION v1.0.

No test execution or application changes were performed in this phase.


## 7. Expanded commercial-document repository scan (2026-12-03)

A broader default-branch search was performed after the initial pass. It covered alternative feature names and implementation markers, including: `proposal`, `commercial offer`, `counterparty`, `seller`, `quoteId`, `quoteNumber`, `quoteStatus`, `commercialProposal`, `sellerId`, `counterpartyId`, `offerNumber`, `pdfmake`, `jspdf`, `docx`, `exceljs`, `xlsx`, and generic `quote`.

Observed search results:
- No application-code matches for proposal/commercial offer, quote identifiers/status, seller/counterparty identifiers, or the searched PDF/DOCX/XLSX generator packages.
- Generic `quote` only matched CSV parser quote-escaping state in `server/csvParser.ts`; this is CSV syntax, not a commercial quote feature.
- Seller/counterparty/document matches surfaced historical audit documentation in `docs/history/README.md`, not implementation modules.
- `package.json` (blob SHA `d10d8b411493c2d4ecaf53b09686388f9f938f08`) contains the runtime dependencies React, Express, better-sqlite3, Vite and related tooling; no dedicated PDF, DOCX or XLSX generation dependency is declared.
- Freshly re-read `shared/types.ts` (blob SHA `67e517ecda43b548b92925e7b2078eecf9bc6f86`): no quote, seller or counterparty model declarations.
- Freshly re-read `server/db.ts` (blob SHA `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`): no quote/seller/counterparty schema or migration markers.
- Freshly re-read `server.ts` (blob SHA `86818ec2f210874361c64f55048c19b3d833da6e`): the only matching commercial-profile route text is `/api/company-profile` at lines 402 and 411; no quote/seller/counterparty routes.
- Freshly re-read `server/store.ts` (blob SHA `600328ee5460f9e4b2f28efbacb556a3bb6accb8`): `getCompanyProfile()` at line 915 reads `settings.value` for the singleton key `company_profile`; save at line 934 upserts that same key. This is one company profile, not a multi-seller registry.
- Existing `src/components/AdminControlView.tsx` contains the company profile and operational admin UI, but the targeted code search did not identify quote editor, quote registry, seller directory, counterparty directory or document artifact UI.

### Updated conclusion

**Commercial quotes remain MISSING in the current default-branch MVP implementation (high-confidence preliminary finding).** The absence is supported across the primary type, migration, API, store, dependency and targeted UI/search surfaces. This is stronger than the initial three-file observation, but it is not a formal proof about every historical branch, unindexed generated file, or external deployment artifact. The conclusion applies to the current default branch examined on 2026-12-03. No implementation or dependency was added.

The singleton company profile is present and already used by the application; it must not be misclassified as seller directory functionality. CSV parser quote escaping must not be misclassified as commercial quote functionality.

Tests were not run. No application code, database, catalog, stock or user data was changed.


## 8. CR-INB — адресный implementation crosswalk

Проверка опирается на ранее зафиксированные ссылки текущей default branch (2026-12-03); это адресное сопоставление уже исследованного кода с консолидированной семьёй, не новый тематический аудит.

| Каноническое требование | Наблюдаемое состояние в проверенных поверхностях | Статус |
|---|---|---|
| CR-INB-001 Разделение review/order/shipment | Review registry существует; отдельная supplier shipment/line модель в проверенных типах, миграциях и store не обнаружена | MISSING — предварительно |
| CR-INB-002 Lifecycle review item | Миграция хранит статусы requires_details/converted_to_inbound_shipment/closed_without_shipment; просмотренные API/UI дают import/list, но не transition commands | PARTIAL |
| CR-INB-003 Supplier/warehouse/product identity | Registry хранит исходную строку и обязательные поля review item; полноценное productId resolution при оформлении shipment не подтверждено | NOT VERIFIED / MISSING shipment path |
| CR-INB-004 Dispatch confirmation | Отдельная команда/событие подтверждения фактической отправки не обнаружена в просмотренных основных поверхностях | NOT VERIFIED |
| CR-INB-005 Partial receipt | Supplier shipment receipt model и несколько приёмок по строке не обнаружены в проверенных основных поверхностях | MISSING — предварительно |
| CR-INB-006 Atomic receipt posting | CSV review import не меняет stock; атомарная supplier receipt операция не обнаружена | MISSING — предварительно |
| CR-INB-007 Receipt idempotency/concurrency | Дедуп импорта файла не является idempotency receipt; receipt operation/unique key не подтверждены | NOT VERIFIED |
| CR-INB-008 Discrepancy/reconciliation | Специализированная shipment reconciliation не подтверждена | NOT VERIFIED |
| CR-INB-009 Actor/audit trace | В импортируемом review registry actorName/actorRole передаются, но в проверенном INSERT не сохраняются; actor member ID/time для lifecycle transitions отсутствуют вместе с самими transitions | GAP CONFIRMED для рассмотренного insert path |
| CR-INB-010 Semantic dedup | Подтверждена точная дедупликация по SHA-256 содержимого; бизнес-дедуп поставок с изменённым файлом не подтверждена | PARTIAL |
| CR-INB-011 Workflow ACL | Импорт/list routes защищены canImportCsv; отдельная матрица прав на оформление, dispatch, receipt и close не подтверждена | NOT VERIFIED |
| CR-INB-012 Supplier return/cancel | Отдельный supplier return workflow не обнаружен в просмотренных основных поверхностях | NOT VERIFIED |

### Доказательства, ранее прочитанные

- `server/db.ts:313-339`: migration `0008_inbound_transit_review_registry`; таблица `inbound_transit_review_items`, quantity CHECK(quantity > 0), status enum; sender/destination/shipment_date/expected_arrival_date/converted_shipment_id/closure_reason nullable; converted_shipment_id без FK.
- `server/store.ts:3087-3135`: CSV transit preview, строгая неотрицательная целочисленная валидация, zero rows skipped, для ненулевого количества требуются SKU/name, SHA-256 exact content.
- `server/store.ts:3137-3161`: INSERT OR IGNORE persistent review records; actorName/actorRole передаются, но не сохраняются.
- `server/store.ts:3164-3188`: list review records.
- `server.ts:1041-1084`: GET/preview/import routes под canImportCsv.
- `src/components/AdminControlView.tsx:361-410`: UI загружает/предпросматривает/импортирует registry; transition actions в просмотренном диапазоне отсутствуют.
- `server/store.test.ts:1533-1604`: тесты проверяют отсутствие product/stock mutation, duplicate suppression, fractional rejection и persistence после reopen. Тесты прочитаны, НЕ запускались.

Эти ссылки не доказывают отсутствие любого альтернативного пути во всём репозитории; вывод ограничен ранее проверенными основными поверхностями. Код, БД, каталог, остатки и пользовательские данные не изменялись.
