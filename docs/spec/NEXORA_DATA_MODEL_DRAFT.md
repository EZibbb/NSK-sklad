# NEXORA — Logical Data Model and Persistence Invariants
## Working draft 0.1 — 2026-12-04

**Status:** Logical model; not a migration script and not a claim that current schema matches it. Physical types/indexes/foreign keys must be reconciled against the live repository schema before implementation approval.

## 1. Common conventions
- Every business row has an opaque stable primary key; mutable SKU/name/email are never primary keys.
- Every tenant-owned row carries `tenant_id` or is reachable only through a tenant-scoped parent with enforceable composite references.
- Use UTC timestamps, explicit created/updated actor IDs, and optimistic `version` where concurrent edits are possible.
- Use foreign keys with deliberate RESTRICT/CASCADE policy. Business history is not cascade-deleted.
- Store money as integer minor units or exact decimal representation with explicit currency and scale; never binary float.
- Quantity fields are integers with CHECK constraints appropriate to operation; no silent rounding.
- Soft archive is distinct from deletion. Historical snapshots remain immutable.

## 2. Core identity and access
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Tenant | tenant_id, name, status, profile_completed_at | Parent of tenant business data; no cross-tenant references |
| User | user_id, tenant_id, status, role, display_name, login identifier | Unique normalized login within defined scope; protect last active Director |
| Session | session_id, user_id, token_hash, created_at, expires_at, revoked_at, session_generation | Store token hash, never raw token; revocation indexed by user |
| MFA Credential | credential_id, user_id, secret_encrypted, enabled_at, revoked_at | Encrypted secret; mandatory Director policy |
| Impersonation Session | id, real_actor_id, represented_user_id, started_at, ended_at, return_grant_hash, expires_at | Both identities immutable in event context; short-lived protected return TBD |
| Role/Permission | role_id, permission_key, scope, field_policy | Deny by default; server-side policy evaluation |
| Audit Event | event_id, tenant_id, real_actor_id, represented_actor_id, action, resource_type/id, occurred_at, reason, before/after reference, correlation_id | Append-only; no UPDATE/DELETE; retention/tamper evidence TBD |

## 3. Product and taxonomy
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Product | product_id, tenant_id, sku, name, status, sale_state, version | Stable product ID; SKU normalization/uniqueness policy; archive guarded by live references |
| Product Version | version_id, product_id, version_no, snapshot_json, actor_id, occurred_at, source, reason | Unique(product_id, version_no); append-only |
| Category | category_id, tenant_id, parent_id, name, status, sort_order | Stable IDs; parent-child integrity; prevent cycles; archive/reassign before removal |
| Product Attribute Definition | attribute_id, category_id, key, type, unit, validation, quote_visible | Typed category-dependent fields; optional empty fields do not block save |
| Product Attribute Value | product_id, attribute_id, typed value columns | Enforce declared type and one value per product/attribute |
| Product Alias | alias_id, product_id, alias, source, approved_mapping | Explicit mapping only; no automatic entity merge |

## 4. Warehouse, stock and movements
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Warehouse | warehouse_id, tenant_id, name, status | Stable warehouse identity |
| Stock Bucket | tenant_id, product_id, warehouse_id, physical_qty, reserve_qty, version | Unique(tenant, product, warehouse); nonnegative; reserve ≤ physical |
| Reservation | reservation_id, tenant_id, quote_id, owner_user_id, status, expires_at, version | Quote linkage optional; explicit owner/current quote ACL |
| Reservation Line | line_id, reservation_id, product_id, warehouse_id, requested_qty, reserved_qty, fulfilled_qty, released_qty | Immutable product/warehouse reference; quantity reconciliation |
| Transfer | transfer_id, source_warehouse_id, destination_warehouse_id, requester_id, approver_id, status, version | Source != destination; no self-approval |
| Transfer Line | line_id, transfer_id, product_id, requested_qty, dispatched_qty, received_qty, lost_qty, damaged_qty | received+lost+damaged cannot exceed dispatched; integer quantities |
| Supplier Review Item | review_id, source_file_id, source_row, status, close_reason, shipment_id | At most one shipment per review item |
| Supplier Order | order_id, supplier_id, destination_warehouse_id, status, external_reference | Separate from shipment and review item |
| Supplier Shipment | shipment_id, supplier_id, destination_warehouse_id, status, dispatched_at, actor_id | Dispatch is explicit; shipment lines track actual dispatched quantity |
| Supplier Shipment Line | line_id, shipment_id, product_id, source_sku/name, dispatched_qty, received_qty | received ≤ dispatched; snapshots preserved |
| Receipt Operation | receipt_id, shipment_line_id, operation_id, qty, actor_id, occurred_at | Unique operation ID; atomic transit decrease/physical increase |
| Stock Ledger Event | event_id, tenant_id, product_id, warehouse_id, bucket, delta, before_qty, after_qty, source_type/id, operation_id, actor_id, occurred_at | Append-only; unique operation/event semantics; transactionally linked |

## 5. Commercial domain
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Seller Organization | seller_id, tenant_id, legal_type, legal_name, tax identifiers, addresses, bank details, status | Conditional legal-field validation; multiple sellers; allowlist assignment |
| Seller Assignment | seller_id, user_id, assigned_by, assigned_at, revoked_at | Manager can use only active assignments |
| Counterparty | counterparty_id, tenant_id, subject_type, legal/contact fields, status, version | Shared directory; field-level privacy and type-specific validation |
| Counterparty Version | version_id, counterparty_id, snapshot, actor_id, occurred_at | Immutable historic values |
| Quote | quote_id, tenant_id, creator_id, current_assignee_id, seller_id, counterparty_id, status, validity, version | Creator immutable; assignee mutable with audit; ACL on every read |
| Quote Revision | revision_id, quote_id, revision_no, seller_snapshot, buyer_snapshot, terms_snapshot, totals_snapshot, created_at, created_by | Unique(quote_id, revision_no); immutable after issue/send |
| Quote Line | line_id, revision_id, product_id nullable, product_snapshot, uom_snapshot, quantity, unit_price, discount, tax, total | Custom line explicitly has null product reference; money exact |
| Quote Event | event_id, quote_id, from_status, to_status, actor_id, occurred_at, reason, operation_id | Append-only lifecycle evidence |
| Document Artifact | artifact_id, revision_id, artifact_type, storage_key, content_hash, created_at, created_by, retention_state | Exact revision link; access controlled; preserve historical artifact |
| Template / Brand Asset | template_id, seller_id, version, asset_key, active_from, archived_at | Versioned assets; generation reproducible |

## 6. Import, registry and operations
| Entity | Key fields | Relationships / constraints |
|---|---|---|
| Import Job | job_id, tenant_id, actor_id, source_hash, schema_version, catalog_version, status, expires_at | Preview token single-use; binds immutable plan |
| Import Row Result | job_id, source_row, action, entity_id, before_snapshot, after_snapshot, diagnostics | Unique(job_id, source_row); preserves original row mapping |
| Registry Saved Filter | filter_id, tenant_id, user_id, filter_json, created_at | Allowlisted filter schema; ACL applied on execution |
| Export Job | export_id, actor_id, scope_digest, status, storage_key, expires_at, content_hash | Scope-bound, audited, time-limited download |
| Backup Record | backup_id, created_at, size_bytes, checksum, location, encryption_key_ref, result, verified_at | No secret material in metadata; restore test evidence |
| Migration Record | migration_id, checksum, applied_at, runner_id, result | Single controlled runner; immutable applied migration identity |
| Idempotency Record | tenant_id, actor_id, operation_type, operation_id, payload_hash, response_ref, created_at | Unique scope; same key+same hash replay-safe; different hash conflict |

## 7. Required database invariants
1. `physical_qty >= 0`, `reserve_qty >= 0`, `reserve_qty <= physical_qty`.
2. All operation quantities are finite positive integers; no floating-point quantity columns.
3. Foreign keys enabled and checked; tenant consistency enforced by composite constraints or equivalent transaction guards.
4. Product and warehouse references in historical records use RESTRICT semantics; archive is not physical deletion.
5. Transfer received/lost/damaged totals cannot exceed dispatched quantity.
6. Supplier received quantity cannot exceed confirmed dispatched quantity.
7. Reservation aggregate equals sum of active reserved line quantities; mismatch blocks dangerous writes and appears in read-only reconciliation.
8. Every stock-changing operation commits bucket, domain document, idempotency record and ledger event atomically.
9. Product versions, quote revisions, audit events and ledger events are append-only.
10. Uniqueness protects operation IDs, revision numbers, product version numbers, review-to-shipment relation and normalized identifiers.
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
