# NEXORA — Logical Data Model and Persistence Invariants
## Working draft 0.2 — 2026-12-04

**Status:** Target logical persistence contract v0.2; not a migration script and not a claim that current schema matches it. Physical DDL, indexes, triggers and migration steps remain subject to schema rehearsal and approval.

## 1. Common conventions
- Every business row has an opaque stable primary key; mutable SKU/name/email are never primary keys.
- Every tenant-owned row carries `tenant_id` or is reachable only through a tenant-scoped parent with enforceable composite references.
- Use UTC timestamps, explicit created/updated actor IDs, and optimistic `version` where concurrent edits are possible.
- Use foreign keys with deliberate RESTRICT/CASCADE policy. Business history is not cascade-deleted.
- Store money as integer minor units or exact decimal representation with explicit currency and scale; never binary float.
- Quantity fields use integer base units by default. A product/UOM may explicitly define fractional precision; such values use exact scaled-integer or canonical-decimal storage and arithmetic. No silent rounding, truncation or binary floating-point quantity storage.
- Soft archive is distinct from deletion. Historical snapshots remain immutable.

## 2. Core identity and access
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Tenant | tenant_id, name, status, profile_completed_at | Parent of tenant business data; no cross-tenant references |
| User | user_id, global_status, authentication_identifier | Authentication identity only; no authoritative tenant role or tenant scope is stored on the global identity |
| Membership | membership_id, tenant_id, user_id, status, role, display_name, normalized_login (if tenant-scoped) | Tenant-scoped access principal; unique (tenant_id, user_id) unless multiple memberships are explicitly supported; protect last active Director per tenant |
| Session | session_id, user_id, active_membership_id, token_hash, created_at, expires_at, revoked_at, session_generation | Authenticates User and carries exactly one current tenant Membership context; membership must be active on every request; store token hash, never raw token; revocation indexed by user and membership |
| MFA Credential | credential_id, user_id, secret_encrypted, enabled_at, revoked_at | Encrypted secret; mandatory Director policy |
| Impersonation Session | id, real_actor_id, represented_user_id, started_at, ended_at, return_grant_hash, expires_at | Both identities immutable in event context; short-lived protected return TBD |
| Role/Permission | role_id, permission_key, scope, field_policy | Deny by default; server-side policy evaluation |
| Audit Event | event_id, tenant_id, real_actor_id, represented_actor_id, action, resource_type/id, occurred_at, reason, before/after reference, correlation_id | Append-only; no UPDATE/DELETE; retention/tamper evidence TBD |

## 3. Product and taxonomy
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Product | product_id, tenant_id, sku, name, status, sale_state, version | Stable product ID; SKU normalization/uniqueness policy; archive guarded by live references |
| Product Version | version_id, product_id, version_no, snapshot_json, actor_membership_id, occurred_at, source, reason | Unique(product_id, version_no); append-only |
| Category | category_id, tenant_id, parent_id, name, status, sort_order | Stable IDs; parent-child integrity; prevent cycles; archive/reassign before removal |
| Product Attribute Definition | attribute_id, category_id, key, type, unit, validation, quote_visible | Typed category-dependent fields; optional empty fields do not block save |
| Product Attribute Value | product_id, attribute_id, typed value columns | Enforce declared type and one value per product/attribute |
| Product Alias | alias_id, product_id, alias, source, approved_mapping | Explicit mapping only; no automatic entity merge |

## 4. Warehouse, stock and movements
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Warehouse | warehouse_id, tenant_id, name, status | Stable warehouse identity |
| Stock Bucket | tenant_id, product_id, warehouse_id, physical_qty, reserve_qty, version | Unique(tenant, product, warehouse); nonnegative; reserve ≤ physical |
| Reservation | reservation_id, tenant_id, quote_id, creator_membership_id, current_responsible_membership_id, status, expires_at, version | Creator is immutable provenance; current responsible Manager is mutable with audited reassignment; quote linkage optional; ACL follows current quote assignment where linked |
| Reservation Line | line_id, reservation_id, product_id, warehouse_id, requested_qty, reserved_qty, fulfilled_qty, released_qty | Immutable product/warehouse reference; quantity reconciliation |
| Transfer | transfer_id, source_warehouse_id, destination_warehouse_id, requester_membership_id, approver_membership_id, status, version | Source != destination; no self-approval |
| Transfer Line | line_id, transfer_id, product_id, requested_qty, dispatched_qty, received_qty, returned_qty, lost_qty, damaged_qty | received+returned+lost+damaged cannot exceed dispatched; base-unit integer unless explicit product/UOM precision applies |
| Supplier Review Item | review_id, source_file_id, source_row, status, close_reason, shipment_id | At most one shipment per review item |
| Supplier Order | order_id, supplier_id, destination_warehouse_id, status, external_reference | Separate from shipment and review item |
| Supplier Shipment | shipment_id, supplier_id, destination_warehouse_id, status, dispatched_at, actor_membership_id | Dispatch is explicit; shipment lines track actual dispatched quantity |
| Supplier Shipment Line | line_id, shipment_id, product_id, source_sku/name, dispatched_qty, received_qty | received ≤ dispatched; snapshots preserved |
| Receipt Operation | receipt_id, shipment_line_id, operation_id, qty, actor_membership_id, occurred_at | Unique operation ID; atomic transit decrease/physical increase |
| Transfer Return Operation | return_id, transfer_line_id, operation_id, qty, source_warehouse_id, actor_membership_id, occurred_at | Only physically confirmed return receipt restores source physical stock; unique operation ID and atomic ledger linkage |
| Stock Ledger Event | event_id, tenant_id, product_id, warehouse_id, bucket, delta, before_qty, after_qty, source_type/id, operation_id, actor_membership_id, occurred_at | Append-only; unique operation/event semantics; transactionally linked |

## 5. Commercial domain
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Seller Organization | seller_id, tenant_id, legal_type, legal_name, tax identifiers, addresses, bank details, status | Conditional legal-field validation; multiple sellers; allowlist assignment |
| Seller Assignment | seller_id, membership_id, assigned_by_membership_id, assigned_at, revoked_at | Manager can use only active assignments within the same tenant |
| Counterparty | counterparty_id, tenant_id, subject_type, legal/contact fields, status, version | Shared directory; field-level privacy and type-specific validation |
| Counterparty Version | version_id, counterparty_id, snapshot, actor_membership_id, occurred_at | Immutable historic values |
| Quote | quote_id, tenant_id, quote_number, creator_membership_id, current_assignee_membership_id, seller_id, counterparty_id, status, validity, version | Quote number is tenant-unique, assigned atomically at first issue and never reused; creator immutable; assignee mutable with audit; ACL on every read |
| Quote Revision | revision_id, quote_id, revision_no, seller_snapshot, buyer_snapshot, terms_snapshot, totals_snapshot, created_at, created_by_membership_id | Unique(quote_id, revision_no); immutable after issue/send |
| Quote Line | line_id, revision_id, product_id nullable, product_snapshot, uom_snapshot, quantity, unit_price, discount, tax, total | Custom line explicitly has null product reference; money exact |
| Quote Event | event_id, quote_id, from_status, to_status, actor_membership_id, occurred_at, reason, operation_id | Append-only lifecycle evidence |
| Document Artifact | artifact_id, revision_id, artifact_type, storage_key, content_hash, created_at, created_by_membership_id, retention_state | Exact revision link; access controlled; preserve historical artifact |
| Template / Brand Asset | template_id, seller_id, version, asset_key, active_from, archived_at | Versioned assets; generation reproducible |

## 6. Import, registry and operations
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Import Job | job_id, tenant_id, actor_membership_id, source_hash, schema_version, catalog_version, status, expires_at | Preview token single-use; binds immutable plan |
| Import Row Result | job_id, source_row, action, entity_id, before_snapshot, after_snapshot, diagnostics | Unique(job_id, source_row); preserves original row mapping |
| Registry Saved Filter | filter_id, tenant_id, user_id, filter_json, created_at | Allowlisted filter schema; ACL applied on execution |
| Export Job | export_id, tenant_id, requester_membership_id, scope_digest, status, storage_key, expires_at, content_hash | Scope-bound, audited, time-limited download; permission rechecked at download |
| Backup Record | backup_id, created_at, size_bytes, checksum, location, encryption_key_ref, result, verified_at | No secret material in metadata; restore test evidence |
| Migration Record | migration_id, checksum, applied_at, runner_id, result | Single controlled runner; immutable applied migration identity |
| Idempotency Record | tenant_id, actor_membership_id, operation_type, operation_id, payload_hash, response_ref, created_at | Unique tenant + authenticated membership + command family + operation ID scope; same key+same hash replay-safe; different hash conflict |

## 7. Required database invariants
1. `physical_qty >= 0`, `reserve_qty >= 0`, `reserve_qty <= physical_qty`.
2. Quantities are finite, nonnegative exact values in the declared product/UOM precision; stock base-unit operations reject fractions unless that product/UOM explicitly permits them. No implicit rounding or floating-point quantity columns.
3. Foreign keys enabled and checked; tenant consistency enforced by composite constraints or equivalent transaction guards.
4. Product and warehouse references in historical records use RESTRICT semantics; archive is not physical deletion.
5. Transfer received/returned/lost/damaged totals cannot exceed dispatched quantity; only confirmed physical return operations restore source stock.
6. Supplier received quantity cannot exceed confirmed dispatched quantity.
7. Reservation aggregate equals sum of active reserved line quantities; immutable creator and mutable current responsible membership are distinct; mismatch blocks dangerous writes and appears in read-only reconciliation.
8. Every stock-changing operation commits bucket, domain document, idempotency record and ledger event atomically.
9. Product versions, quote revisions, audit events and ledger events are append-only.
10. Uniqueness protects tenant-scoped membership/login rules, quote root numbers, operation IDs, revision numbers, product version numbers, review-to-shipment relation and normalized identifiers.
11. All list/search indexes support tenant and ACL predicates; query plans must be performance-tested at approved scale.
12. No cascade delete may erase audit, ledger, quote revision, receipt, transfer or artifact history.

## 8. Decisions that must be fixed during schema-to-code reconciliation
- Exact tenant strategy and composite foreign-key implementation.
- SQLite version and supported CHECK/partial-index/trigger capabilities.
- Token transport and session persistence model.
- Exact monetary precision/currency/FX schema and rounding policy.
- Tax/legal field conditionality for legal entities and sole proprietors.
- Audit retention/anonymization and tamper-evidence design.
- Physical file storage, encryption, artifact retention and legal hold.
- Numeric performance budgets and pagination maximums.
- Migration strategy from current schema without automatic stock correction.


## 9. Tenant, identity and ownership relational rules

- `tenant_id` is mandatory on every tenant-owned aggregate root. Child tables either carry `tenant_id` and use composite foreign keys, or reference a parent through a database-enforced tenant-consistent composite key. The preferred pattern is `UNIQUE(tenant_id, id)` on parent tables and `FOREIGN KEY(tenant_id, parent_id) REFERENCES parent(tenant_id, id)` on children.
- Tenant-scoped uniqueness is explicit: normalized login, SKU where owner-approved uniqueness applies, quote number, normalized counterparty identifiers, seller identifiers and idempotency scope. Global uniqueness must not be inferred from opaque IDs.
- User is the global authentication identity; Membership is the tenant-scoped authorization principal and carries tenant, role/status, display/access properties and effective dates. A session resolves an active membership explicitly. The data model does not store a tenant role on the global User row; this separation prevents one human's identity from silently becoming authority in another tenant.
- Every mutable business aggregate has `created_at`, `created_by`, `updated_at`, `updated_by` and integer `version` where concurrency applies. Creator provenance is immutable; current assignee/owner is a separate mutable field with append-only reassignment events.
- Cross-tenant foreign keys are structurally impossible, not merely filtered in application code. Tenant context comes from the authenticated membership/session, never from a client-supplied tenant identifier.
- Role/permission definitions may be global configuration, but role assignment, warehouse grants and seller assignments are tenant-scoped and effective-dated/revocable. Every tenant-scoped actor reference (creator, assignee, requester, approver, ledger actor, audit represented actor and idempotency actor) resolves to a Membership, not a bare global User ID; real authentication identity remains separately attributable.

## 10. Normalized commercial and reference data

The commercial model must preserve typed legal identity and history without embedding mutable legal data only in quote headers:

- `Counterparty` is the stable directory identity. Typed subtype/profile data distinguishes legal entity, sole proprietor and individual. Tax/registration identifiers are typed by jurisdiction and subject type; normalized comparison keys are separate from raw entered values. Duplicate candidates are flagged, never automatically merged.
- `CounterpartyAddress` and `CounterpartyContact` are separate child records with type, purpose, validity and active status. A counterparty can have multiple registered, postal, delivery and contact records. Historical quote snapshots copy the selected values.
- Sensitive bank requisites are held in a separately permissioned `CounterpartyBankRequisite` / `SellerBankRequisite` record, not included in ordinary directory DTOs. Access/reveal/use is separately granted and audited. Warehousekeeper has no access.
- `SellerOrganization` is distinct from tenant/company settings and from counterparties. `SellerAssignment` links a manager to a seller with grant/revocation provenance. Issued quote revision snapshots seller legal requisites and selected bank details; later master-data edits do not rewrite an issued quote.
- `Quote` owns stable root number, immutable creator and mutable current assignee. `QuoteRevision` has unique (tenant_id, quote_id, revision_no), immutable issued content and a root quote number that is never reused. Draft edits may be mutable only before issue and must be version-checked.
- `QuoteLine` belongs to one revision and stores exact product/UOM/description/price/tax/discount snapshots. Product reference is nullable for explicitly custom lines; snapshot fields remain mandatory so historical documents survive product archive or edit.
- `QuoteEvent`, `AssignmentEvent`, `QuoteArtifact` and delivery/send events are append-only. Artifact content hash, revision ID, generation inputs/template version and storage reference make a rendered PDF reproducible and tamper-detectable.
- Tax, legal identifier and bank-field conditionality remain qualified-review inputs; no jurisdiction-specific legal schema is invented here.

## 11. Stock, reservation, transfer and inbound accounting model

- Separate physical stock, reserved allocation and in-transit quantities by source domain. Internal transfer transit and supplier inbound transit must be distinguishable by document/line references; a single ambiguous transit scalar is not the authoritative business ledger.
- A stock bucket is unique by tenant/product/warehouse and stores physical quantity plus derived or transactionally maintained reserved quantity. The invariant is `0 <= reserved_qty <= physical_qty`; available quantity is `physical_qty - reserved_qty`. Derived values are not independently editable.
- Reservation header records immutable creator membership, current responsible membership, optional quote linkage, state, expiry policy snapshot and version. Reservation lines identify product and source warehouse and reconcile requested, allocated, fulfilled and released quantities. The sum of line allocations must match header/document totals. Every partial fulfil/release is a separate operation with operation ID and ledger linkage.
- A transfer header records source/destination warehouse, requester, approver and lifecycle; transfer lines record product, requested, dispatched, received-at-destination, physically-returned-to-source, lost and damaged quantities. `received + returned + lost + damaged <= dispatched`; unresolved dispatched balance remains in transit/exception, not silently restored. Cancellation after dispatch never restores source stock; only a separate physically confirmed return operation creates a return receipt and restores source physical stock.
- Supplier review/import rows are staging evidence, not stock receipts. Supplier order, shipment, shipment lines and receipt operations are separate records. Receipt operations increase physical stock only for confirmed quantities and reduce supplier transit atomically.
- Every stock-changing operation has one immutable operation identity and links to one or more stock ledger events. Ledger event captures bucket type, signed delta, before/after, source document/line, actor, timestamp and operation ID. No direct stock bucket mutation without corresponding ledger event.
- Reservation, transfer and inbound line quantities use exact integer units unless a product/UOM contract explicitly permits fractional precision. If fractional units are introduced, the precision and conversion rules are explicit and validated; no implicit rounding.

## 12. Exact financial and quantity representation

- Persist monetary amounts as integer minor units plus ISO currency code where currency minor-unit semantics are suitable. Where a currency/product calculation requires precision not representable as minor units, use canonical decimal text or scaled integer with an explicit scale. The final strategy and supported scale matrix must be approved before DDL.
- Persist FX rates as canonical decimal or scaled integer with source, effective date/time, retrieval/entry actor, rate type and immutable source snapshot. Do not store authoritative financial values in SQLite REAL.
- Quote revision stores the exact applied exchange rate, currency pair, rate timestamp/source, rounding policy identifier and computed line/document totals. Later FX table updates do not recalculate historical revisions.
- Calculation order, tax/discount precedence, rounding mode and precision are governed by the finance specification/owner decision; this model requires storing enough inputs and outputs to reproduce the result, but does not invent those rules.
- Numeric database constraints reject NaN/infinity and out-of-range values. API decimal strings are parsed into exact decimal arithmetic before persistence.

## 13. Referential integrity, uniqueness and append-only enforcement

- Enable and verify SQLite foreign-key enforcement on every connection; migration startup fails closed if enforcement is unavailable. All referenced tenant-owned parents use composite tenant-consistent keys.
- Use `ON DELETE RESTRICT` for products, warehouses, counterparties, sellers and users referenced by operational/history records. Archive/deactivate is the normal lifecycle. No cascade may erase stock, reservations, transfers, ledger, quote revisions, artifacts or audit evidence.
- Use CHECK constraints for nonnegative quantities, legal state enums, valid version numbers, line quantity reconciliation and allowed state-specific nullable fields. Cross-row sums that SQLite CHECK cannot enforce require a transactionally serialized command and consistency audit; triggers may provide additional defense but do not replace command validation.
- Unique constraints cover tenant-scoped normalized identifiers, quote root number, quote revision number, product version number, import source-row identity, review-item-to-shipment mapping and scoped operation/idempotency keys.
- Append-only tables include audit events, stock ledger events, quote revisions after issue, quote/state/assignment events, product versions and import source evidence. Application roles receive INSERT/SELECT only; database triggers reject UPDATE/DELETE where supported. Any privileged retention purge is a separately authorized, logged, policy-governed process and cannot silently rewrite history.
- Do not persist mutable derived totals as independent truth unless they are updated atomically with source rows and reconciled against them.

## 14. Transaction boundaries and idempotency persistence

- A business command transaction includes all affected aggregate rows, stock bucket changes, ledger events, domain events, audit event and idempotency outcome. Either all commit or none commit.
- Idempotency record unique scope follows SPEC-006: tenant + authenticated actor + command family + operationId by default. Store canonical payload hash, status, response/resource reference and timestamps. Same key/same payload replays; same key/different payload conflicts.
- Concurrent writes use optimistic `version` checks plus appropriate SQLite transaction mode/locking. Stock allocation, transfer dispatch/receipt, reservation fulfil/release, quote numbering/issue and import confirmation require serialized conflict-safe commands.
- Quote number allocation and quote issue snapshot creation are atomic; failed issue cannot consume/reuse a number contrary to the approved non-reuse rule. Sequence gaps are acceptable only if the quote-numbering policy explicitly permits them; number reuse is prohibited.
- The exact idempotency retention window, audit retention and operation-result retention are linked operational decisions; no schema default may silently delete replay protection early.

## 15. Import, export, audit, files and operational persistence

- Import job persists source digest, uploader, tenant, parser/schema version, catalog snapshot/version, preview expiry, confirmation operation, row diagnostics and durable terminal result. Row result uniqueness prevents repeated application of the same source row within one job.
- Export job persists requester, tenant, ACL/scope digest, requested projection, creation authorization snapshot, current download authorization checks, file hash, expiry and terminal state. A stored scope digest is evidence, not a substitute for rechecking current permissions.
- Document artifacts persist immutable revision link, type, content hash, storage key/reference, MIME type, size, generation/template version, creator, timestamps and retention/legal-hold state. Secrets or public bearer URLs are not stored as artifact metadata.
- Audit events preserve real actor and represented actor separately for impersonation, plus tenant, action, target, reason, before/after references, request/operation correlation and occurred-at timestamp. Stable historical actor identity is preserved according to approved retention/anonymization policy.
- Migration ledger records migration identifier, checksum, applied timestamp, runner identity and outcome. Backup/restore evidence may be stored in operations records or external control system; it is not a substitute for tested backup procedures.

## 16. Logical relationship and transaction overview

```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : contains
  USER ||--o{ MEMBERSHIP : joins
  TENANT ||--o{ PRODUCT : owns
  TENANT ||--o{ WAREHOUSE : owns
  PRODUCT ||--o{ STOCK_BUCKET : tracked
  WAREHOUSE ||--o{ STOCK_BUCKET : stores
  TENANT ||--o{ QUOTE : owns
  QUOTE ||--o{ QUOTE_REVISION : versions
  QUOTE_REVISION ||--o{ QUOTE_LINE : contains
  QUOTE_REVISION ||--o{ DOCUMENT_ARTIFACT : renders
  TENANT ||--o{ COUNTERPARTY : directory
  TENANT ||--o{ SELLER_ORGANIZATION : configures
  RESERVATION ||--o{ RESERVATION_LINE : allocates
  TRANSFER ||--o{ TRANSFER_LINE : moves
  SUPPLIER_SHIPMENT ||--o{ SUPPLIER_SHIPMENT_LINE : ships
  SUPPLIER_SHIPMENT_LINE ||--o{ RECEIPT_OPERATION : receives
  STOCK_BUCKET ||--o{ STOCK_LEDGER_EVENT : records
  TENANT ||--o{ AUDIT_EVENT : records
```

The diagram is a conceptual subset. Full field-level schemas, indexes, CHECK/trigger DDL and migration order belong to the physical schema design package and must be reviewed against the actual SQLite version and dataset.

## 17. Physical schema design acceptance checklist

Before DDL or migration approval, produce and review:
1. Table-by-table column dictionary with exact SQLite types, nullability, defaults and normalization rules.
2. Primary/unique/composite foreign keys and all ON DELETE/UPDATE actions.
3. CHECK constraints, indexes, partial indexes and trigger definitions with SQLite-version compatibility.
4. Tenant-scoped uniqueness and proof that cross-tenant parent references cannot be constructed.
5. Explicit mapping of every existing table/column/row to target disposition: retain, transform, split, archive or intentionally drop with approval.
6. Migration sequence with preconditions, checksums, backup/restore gate, transaction boundaries, resumability and rollback/forward-recovery plan.
7. Reconciliation totals for products, warehouses, stock buckets, reservations, transfers, ledger rows, sessions and inbound review rows before/after migration.
8. No automatic stock correction, quantity rounding, owner reassignment, quote-number fabrication or history deletion during migration.
9. Disposable-copy rehearsal, failure injection, rollback/restore proof and post-migration invariant queries.
10. Exact DB snapshot/build SHA, test evidence and approval record.

No migration, database mutation or test execution is authorized by this logical model.
