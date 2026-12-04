# NEXORA — Data Model / SQLite Source Reconciliation

**Version:** 0.2  
**Date:** 2026-12-04  
**Status:** SOURCE-INSPECTED DRAFT — NOT APPROVED FOR IMPLEMENTATION  
**Scope:** Read-only comparison of the logical NEXORA data model with the current SQLite migrations and store access patterns.  
**Implementation impact:** Documentation only. No source code, database, customer data, migration or tests changed/run.

## 1. Executive result

The current SQLite schema is a single-company warehouse application schema. It is not the target multi-tenant NEXORA logical model. Several target entities are absent, and some existing relationships/invariants are weaker than the target contract.

The most important findings are:

1. **No tenant key is present in the inspected schema.** Existing business tables are global to the database; there is no tenant parent or tenant-scoped composite relationship.
2. **The schema contains no full quote, seller-organization, counterparty, quote-revision or document-artifact model.** This matches the historical audit finding that the commercial quote domain is not implemented in the current application.
3. **Stock and reservation persistence differs from the target model.** Current stock uses stock_levels(stock, transit, reserve) per product/warehouse; reservation is a single-product/single-warehouse record with text client name and price tier, without stable owner user ID, quote linkage, line allocations, expiry or operation ID.
4. **Transfer persistence is a single-product/full-quantity workflow.** It has no transfer-line entity, partial receipt/loss/damage quantities or idempotency record.
5. **Foreign-key and CHECK coverage is incomplete.** stock_levels.product_id cascades on product deletion; transfers/reservations lack declared foreign keys to product/warehouse; several quantity/state columns have no DB CHECK constraints.
6. **Audit/ledger immutability is not database-enforced in the inspected migrations.** The table has an auto-increment ID and unique entry UID, but no append-only triggers or tamper-evidence structure.
7. **The logical data model's session/MFA/impersonation model is ahead of current persistence.** Current sessions are token-hash keyed with member/role/name, absolute expiry and revocation; no session ID, last activity, MFA credential or return-grant fields were found in the inspected schema.

These are source-to-target gaps, not claims about deployed production configuration. Source inspection only; tests were not executed.

## 2. Source snapshots inspected

| File | Blob SHA | Inspected scope |
|---|---|---|
| server/db.ts | b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1 | All migrations 0001–0008, SQLite pragmas and migration runner |
| server/store.ts | 600328ee5460f9e4b2f28efbacb556a3bb6accb8 | Stock, reservation, transfer, ledger, product and session query/mutation patterns |
| shared/types.ts | 67e517ecda43b548b92925e7b2078eecf9bc6f86 | Current domain DTOs and role/status types |
| docs/spec/NEXORA_DATA_MODEL_DRAFT.md | a04992be92ab8358e4a8ca322a9bb7037f566441 | Target logical entities and persistence invariants |

Line references are relative to these snapshots and must be refreshed before any future code change.

## 3. Current schema inventory

| Current table | Current purpose / key observations | Target mapping |
|---|---|---|
| warehouses | Global warehouse directory; no tenant_id | Tenant-owned Warehouse |
| products | SKU/name/free-text taxonomy, five USD REAL price tiers, archive flag and mutation counter | Product + Product Version + typed attributes/taxonomy |
| stock_levels | Composite product/warehouse key; integer stock/transit/reserve; product FK cascades on delete | Tenant-scoped Stock Bucket + explicit transit semantics |
| transfers | One product and quantity per row; from/to warehouse IDs; creator name/role; no FK declarations | Transfer + Transfer Line + explicit lifecycle events |
| reservations | One product/warehouse/quantity; client_name, price_tier, creator name/role; no owner user ID or quote ID | Reservation + Reservation Line + quote/owner/expiry links |
| ledger | Append-like application writes; actor fields partly added by later migration; no immutability triggers | Tenant-scoped Audit Event + Stock Ledger Event |
| team_members | Single-company employee directory and role; login/password fields added by migration | Tenant-scoped User + role/permission assignment |
| sessions | token_hash, member_id, role, user_name, created_at, expires_at, revoked_at, impersonated_by | Session + impersonation context, idle tracking and session ID |
| settings | Key/value singleton settings incl. company profile | Tenant settings / seller organization separation |
| fx_rates | FX history and REAL rates; actor name only for manual metadata | FX rate source/history with exact decimal and actor/audit |
| sequences | Generic sequence names/values | Separate reservation/transfer/quote numbering scopes |
| login_rate_limits, login_rate_limit_reservations | Persistent shared login rate limiting | Security/operations support |
| inbound_transit_review_items | CSV review registry with source hash/row and workflow status; no shipment entity | Supplier Review Item only; Supplier Shipment/Receipt remain absent |

## 4. Confirmed target gaps

### DATA-01 — Tenant isolation absent from schema
No tenant_id columns, Tenant table, tenant-scoped unique indexes or composite tenant foreign keys were found in the inspected migrations. Target model requires tenant ownership or enforceable tenant-scoped parent relationships for all business data. Tenant architecture and migration/bootstrap strategy are release-blocking design decisions.

### DATA-02 — Product identity and lifecycle constraints incomplete
Current SKU index is deliberately non-unique. Product taxonomy is stored as text fields. Product has a version counter but no append-only product-version table. Product archive is a flag; restore endpoint/model was not found in inspected route inventory. stock_levels.product_id uses ON DELETE CASCADE, which conflicts with target preservation of operational/history references unless hard-delete is blocked before cascade can execute.

### DATA-03 — Stock bucket and quantity invariants not fully protected
Current stock bucket has integer columns but no declared CHECK constraints for nonnegative stock/reserve/transit or reserve ≤ stock. Store code contains MAX(0, ...) quantity updates in release/transfer paths; this is a source-level behavior requiring later correction and regression tests. Current transit field does not itself encode separate internal-transfer and supplier-inbound semantics in a normalized domain model.

### DATA-04 — Reservation ownership and lifecycle model incomplete
Reservation has creator display name/role but no stable creator user ID, current owner/assignee, quote linkage, expiry, line allocation, release reason, operation ID or explicit partial fulfilment quantities. Store operations select by reservation ID. Target requires explicit ownership, quote ACL linkage, controlled expiry and idempotent partial fulfillment/release.

### DATA-05 — Transfer and inbound models incomplete
Transfer stores a single product and total quantity; no line table, per-line received/lost/damaged totals, explicit dispatch/partial receive or physical-return event. Inbound review rows exist, but supplier order, shipment, shipment line, receipt operation and supplier return entities do not. The review registry is not a supplier shipment ledger.

### DATA-06 — Audit and ledger integrity incomplete
Ledger includes actor_id/impersonated_by/details_json columns from migration 0004, but no database triggers preventing UPDATE/DELETE, hash chain, signed checkpoints, immutable external archive or other tamper-evidence mechanism. The target append-only requirement therefore remains unimplemented at DB boundary; NS-025 mechanism and retention are open.

### DATA-07 — Commercial quote domain absent
No tables for seller organizations, seller assignments, counterparties, quote headers, quote lines, quote revisions, quote events, document artifacts or template/brand versions were found in migrations. The current company profile stored in settings is not a seller registry. Quote domain is target design scope, not current functionality.

### DATA-08 — Session and MFA persistence incomplete
Current session table does not include last_activity_at, session_id, device metadata, MFA state or return-grant fields. No MFA credential/recovery-code table was found. The current session token hash approach is positive but does not establish target idle timeout or impersonation exit behavior.

### DATA-09 — Exact money and FX persistence incomplete
Product prices and FX fields use SQLite REAL. The target model requires exact decimal-safe monetary values, explicit currency/scale and immutable quote revision snapshots. No quote FX snapshot entity exists.

### DATA-10 — Constraints/indexes and migration policy need full design
Some indexes exist for status, product, warehouse, actor and timestamps. No tenant/ACL composite indexes can exist before tenant/ACL model is introduced. Foreign-key coverage is inconsistent; migration strategy must preserve IDs, stock buckets, reservations, transfers, ledger and audit history without silent normalization or stock correction.

## 5. Reconciliation matrix

| Target logical entity / invariant | Current evidence | Status |
|---|---|---|
| Tenant and tenant-scoped FK/unique constraints | No tenant table/key in inspected migrations | GAP / BLOCKER |
| User membership scoped to tenant | team_members is global | GAP |
| Session token hash and revocation | sessions.token_hash, revoked_at exist | PARTIAL |
| Idle timeout / last activity | No last_activity field in session schema/path inspected | GAP |
| MFA credentials and recovery codes | No persistence table found | GAP |
| Stable Product ID | products.id primary key exists | PARTIAL |
| Product version history | version counter only; no version table | GAP |
| Product archive with reference-safe deletion | is_archived; stock FK cascades on hard delete | GAP |
| Taxonomy stable parent-child IDs | category/subcategory/subgroup text columns | GAP |
| Stock bucket per product/warehouse | stock_levels composite PK | PARTIAL |
| DB quantity CHECK invariants | no stock/reserve/transit CHECK in migration | GAP |
| Reservation owner/quote/expiry/lines | only single row with creator name/role | GAP |
| Transfer partial/loss/damage line model | one product/quantity transfer row | GAP |
| Supplier shipment and receipt | inbound review registry only | GAP |
| Append-only audit / ledger enforcement | no DB immutability triggers found | GAP |
| Seller/counterparty/quote/revision/document entities | no corresponding migrations found | GAP |
| Exact money/currency snapshots | REAL product/FX fields; no quote snapshot | GAP |
| Idempotency persistence for business mutations | no general business idempotency table found | GAP |
| Backup/migration evidence records | no corresponding domain table found | GAP / external runbook decision |

## 6. Required design decisions before implementation

1. Tenant migration and isolation model, including composite keys, tenant-scoped uniqueness and controlled bootstrap.
2. Product hard-delete prohibition and migration away from cascading stock deletion.
3. Stock bucket CHECK constraints, ledger append-only enforcement and atomic operation/idempotency model.
4. Reservation/transfer/inbound entity decomposition and ownership/warehouse scope.
5. Quote/seller/counterparty/revision/artifact schema and immutable snapshots.
6. Exact money representation, currency scale and rounding.
7. Session idle tracking, MFA credentials and impersonation return mechanism.
8. Audit tamper evidence, retention and legal hold.
9. SQLite migration compatibility and rollback/restore procedure.

## 7. Verification limits and next actions

- This is read-only source inspection; no tests, migration rehearsal, database introspection against a production copy, load tests or restore tests were run.
- No runtime schema snapshot was inspected; conclusions describe the migration definitions in the fetched repository snapshot.
- Before implementation, create a migration-by-migration schema inventory and data-preservation plan using a disposable copy of the current DB.
- Add acceptance tests for tenant cross-read/write denial, FK/constraint enforcement, concurrent stock operations, idempotent replay, partial fulfilment/receipt, immutable audit, archive/restore and migration rollback.
- Do not mark any target entity or invariant IMPLEMENTED from this document. Current implementation status remains NOT_VERIFIED.


## 8. Target model v0.2 reconciliation addendum — 2026-12-05

SPEC-007 v0.2 expands the logical model and closes the target-design definition for the ten source gap groups without claiming implementation:

| Source gap | Target model v0.2 response | Remaining closure evidence |
|---|---|---|
| DATA-01 Tenant isolation | Tenant-owned aggregate roots, tenant-consistent composite FK pattern, tenant-scoped uniqueness, separate User/Membership concept, server-derived tenant context | Choose final MVP account/membership policy; table DDL; cross-tenant migration and negative tests |
| DATA-02 Product identity/lifecycle | Stable product IDs, append-only Product Version, typed taxonomy/attributes, archive/restore, RESTRICT history references | SKU normalization/uniqueness owner policy; exact taxonomy/attribute schema; safe migration away from cascade |
| DATA-03 Stock constraints | Physical/reserved bucket invariant, separate transit domains, exact integer/fractional UOM policy, ledger-linked atomic operations | SQLite CHECK/trigger DDL; current bucket reconciliation; concurrency and invariant tests |
| DATA-04 Reservation | Header + lines, immutable creator/current responsible manager, optional quote link, expiry snapshot, partial fulfil/release operation history | NS-385 expiry/extension policy; source row conversion; quantity reconciliation and concurrency evidence |
| DATA-05 Transfer/inbound | Transfer header/lines with received/lost/damaged; post-dispatch cancellation/return distinction; supplier order/shipment/receipt decomposition | Physical migration map, state-machine schema and partial receipt/return tests |
| DATA-06 Audit/ledger | Separate append-only audit and stock ledger, actor/represented actor, before/after references, trigger/application controls and retention process | NS-025 tamper-evidence and retention; privileged DB threat model and tamper tests |
| DATA-07 Commercial domain | Seller organizations/assignments, typed counterparties/addresses/contacts/bank requisites, quote root/revisions/lines/events, immutable artifacts/templates | NS-344/391/424/425/426/430/462 legal field and retention disposition; full field dictionary |
| DATA-08 Session/MFA | Session identity/idle state, encrypted MFA credentials/recovery, impersonation session and return-grant hash | NS-233 transport/CSRF; NS-473 return grant; MFA/recovery policy; security DDL |
| DATA-09 Exact finance | Minor-unit or exact-decimal strategy; immutable FX and quote calculation snapshots; no authoritative REAL | Currency/scale matrix, finance rounding/tax/discount policy and qualified review |
| DATA-10 Integrity/migration | Explicit FK/unique/CHECK/index/trigger strategy, transaction/idempotency boundaries, migration ledger and 10-point physical design acceptance checklist | Actual SQLite capability matrix, data mapping, disposable-copy rehearsal, failure/restore proof |

### Clarifications and constraints
- SPEC-007 v0.2 is a logical contract. It intentionally does not choose a final account-to-tenant cardinality, exact legal-field schema, currency precision/rounding, retention period or SQLite DDL before the relevant owner/legal/finance/operations inputs exist.
- The target uses tenant-consistent composite references as the preferred relational defense. Application authorization remains mandatory; database constraints do not replace SPEC-003.
- The conceptual ER diagram is not a complete schema. All entities and cardinalities must be expanded into the physical schema dictionary before migration approval.
- Existing source facts in sections 1–7 are unchanged. No runtime DB was inspected, no migration was rehearsed, no code or data changed, and no tests were run. Implementation remains NOT_VERIFIED.
