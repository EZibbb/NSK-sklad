# NEXORA — Role × Resource × Action Permission Matrix
## Working draft 0.1 — 2026-12-04

**Status:** Draft v0.2 — authorization baseline consolidated from approved owner decisions. NOT implementation evidence. Server-side enforcement is mandatory. Conservative deny-by-default rules below apply wherever a more specific grant is not explicitly listed.

Legend: **A** = allowed within tenant and ownership scope; **L** = limited to explicitly assigned/linked records; **D** = Director-only; **N** = prohibited; **TBD** = detailed action/field matrix must be finalized before implementation/security sign-off.

| Resource / action | Director | Manager | Warehousekeeper | Enforcement / notes |
|---|---:|---:|---:|---|
| Employee administration and role assignment | D | N | N | Multiple active Directors; last active Director protected |
| Employee self profile | A | A | A | Sensitive fields minimized |
| Company profile completion | A | L | L | Global UI/API work gate; distinguish from admin bootstrap |
| Seller organization registry | D | L | N | Manager selects only assigned seller allowlist |
| Seller allowlist assignment | D | N | N | Server-side validation on every quote action |
| Shared counterparty create/reuse | A | A | N | Manager may add/reuse; shared master |
| Counterparty requisites correction/archive | D | N (until field grant is approved) | N | Manager may create/reuse and maintain quote-linked contact selection, but cannot alter shared legal identity, registration or archive records |
| Counterparty bank requisites | A | L (masked/minimum necessary) | N | Manager may select an approved bank profile for an accessible quote; full values are exposed only to authorized quote/document workflow; no general bank-directory export |
| Product catalogue read | A | A | L | Warehousekeeper sees operationally necessary fields only |
| Product create/edit | D | N pending explicit field grant | N | Director-only baseline for product master writes; Manager may use existing catalogue values but cannot alter shared master data in MVP baseline |
| Product archive/restore | D | N | N | Director-only; archive is reversible and preserves references/history; hard delete prohibited except P3 exception |
| Product taxonomy administration | D | L | N | Manager may select valid taxonomy values; dictionary admin Director |
| Warehouse directory administration | D | N | N | Operational visibility limited by assignment where relevant |
| Stock read | A | L | L | Manager and Warehousekeeper scoped to authorized operations |
| Physical stock receipt/put-away | A | N | L | Inbound permissions and transition matrix apply |
| Physical transfer execution/receipt | A | N | L | Approval and self-approval restrictions apply |
| Transfer approval/rejection | D | N | N | Separate permission; no self-approval |
| Manual stock adjustment | D | N | N | Director-only under P2; Warehousekeeper may execute approved physical count/receipt/transfer workflows but cannot create free-form stock adjustments |
| Inventory count execution | A | N | L | Director approves and applies |
| Inventory count approval | D | N | N | Stale snapshot blocked |
| Reservation create/manage | A | L | L | Manager only for quotes currently accessible; warehouse limited to physical actions |
| Reservation extend | D | N pending expiry policy | N | No extension until explicit expiry/extension policy is configured; Director is the only eligible approver after policy exists |
| Reservation release | A | L (own/currently assigned quote only) | N for policy release | Manager/Director release is explicit, quantity-specific, reasoned and audited; Warehousekeeper cannot release or change reservation policy |
| Quote list/view | A | L | N | ACL before search, suggestions, filters, aggregates and errors |
| Quote draft create/edit | A | L | N | Manager only own/currently assigned quotes |
| Quote issue/send | A | L | N | Manager only own/currently assigned quotes |
| Quote cancel | A | N | N | Manager may request; Director performs cancellation |
| Quote reassignment | D | N | N | Immutable creator; assignment history recorded |
| Quote revision history | A | L | N | Access follows current quote ACL; director all |
| Quote PDF/artifact access | A | L | N | Exact revision linkage; role/ownership and retention matrix TBD |
| Quote registry export | A | L | N | Server-side ACL; manager no company-wide admin export |
| Warehouse operational export | A | L | L | Warehousekeeper only necessary warehouse fields |
| Company audit ledger | A | L | L | Director full; Manager own authorized operations; Warehousekeeper relevant operational events |
| Audit ledger export | A | L (own authorized scope, minimized fields) | L (assigned warehouse operational events, minimized fields) | No global ledger export for Manager/Warehousekeeper; Director export remains tenant-scoped and audited |
| Own session inventory/revoke | A | A | A | Employee can inspect/revoke own sessions |
| Other employee session inventory/revoke | D | N | N | Director can terminate any employee session |
| MFA configuration | D | A | A | Mandatory Director; voluntary Manager/Warehousekeeper MVP |
| Impersonation | D | N | N | Explicit entry/exit; real + represented actor recorded |
| Tenant backup/restore infrastructure | Operator | N | N | SaaS operator owns platform backup/DR; customer-level export/config only within supported capabilities |
| Customer business data export | D | L (assigned/owned business records only) | L (warehouse operational data only) | Export is a separate permission, ACL-scoped before serialization and audited; 30-day termination retrieval window per approved policy |

## Mandatory cross-cutting rules

1. Every API command independently authenticates actor, tenant, role, ownership/assignment and resource state.
2. UI visibility is never the authorization boundary.
3. Search, autocomplete, filters, counts, dashboards, pagination, exports and artifact URLs apply the same ACL before returning data.
4. Denied actions do not mutate data; errors and timing must not leak existence of unauthorized accounts or records.
5. Every critical state transition records actor, timestamp, reason where required, and linked business/ledger event.
6. Director reassignment changes current working access but never rewrites immutable creator identity or historical attribution.
7. Warehousekeeper never receives quote access or unnecessary commercial, bank or personal data.

## Open matrix refinements before v1.0

- Endpoint/command × role × ownership × tenant × field × export matrix (NS-160, NS-266).
- Counterparty subject-type and personal/contact/bank field matrix (NS-344, NS-391, NS-430, NS-435).
- Product create/edit/archive/restore and per-field matrix (NS-368).
- Remaining Warehousekeeper physical-operation refinements: count execution/approval separation and any additional receipt/put-away reason-code controls. Physical reservation fulfilment is permitted only for an active membership with a current grant to the reservation warehouse; policy release/extension and free-form stock adjustment remain denied.
- Artifact access/retention by revision, role and legal hold (NS-462).
- Impersonation return grant/re-auth, expiry and replay protection (NS-473).
- Manager reservation extension and expiry authority (NS-385).


## Authorization contract v0.2 — normative baseline

### 1. Evaluation order and deny-by-default

For every request the server MUST evaluate, in order: (1) authenticated session and active employee; (2) server-derived tenant; (3) role capability; (4) resource tenant ownership; (5) object ownership/current assignment; (6) warehouse grant for every source and destination warehouse touched; (7) field projection; (8) resource state and transition preconditions; (9) export/artifact-specific grant. A failure at any layer denies the operation before data mutation. Client-supplied tenant, actor, owner, role or warehouse scope is never authoritative.

A successful list/read permission does not imply write, export, artifact download, audit export, bank-field reveal or administrative permission. A parent record grant does not automatically grant access to every linked record: linked reservations, artifacts, seller records and counterparty fields must be checked against their own policy.

### 2. Role and object scope

- **Director:** tenant-wide access to authorized business records and administration. Director access is still tenant-scoped; platform-operator access is a separate control plane and is not inherited from the customer Director role.
- **Manager:** quote access is limited to quotes created by that Manager or currently assigned to that Manager. Creator identity is immutable provenance and does not preserve access after reassignment. Reassignment transfers current access to the new assignee and removes the former assignee's access unless the Director explicitly reassigns it back. Linked quote revisions, PDFs, reservations, counterparty snapshots and seller snapshots follow the current quote ACL.
- **Warehousekeeper:** no quote or commercial-domain access. Operational access is limited to warehouses explicitly assigned to the employee and to the minimum stock, product, reservation and transfer fields required for an assigned physical workflow. No price, discount, margin, bank, seller, quote, or unnecessary personal/contact fields.
- **Warehouse scope:** for a transfer, both source and destination warehouse grants are required. For a reservation fulfillment, the grant must cover the reservation's allocated warehouse. A multi-warehouse operation is denied if any affected warehouse is outside the actor's grants.
- **No implicit elevation:** multiple roles are not combined from client payloads; role changes take effect from the authoritative employee record and invalidate/re-evaluate existing sessions according to the account/session policy.

### 3. Field classification and projections

| Classification | Director | Manager | Warehousekeeper |
|---|---|---|---|
| Operational product identity (SKU, name, taxonomy, unit, active/archive state) | Read/write per product administration | Read; no master write in MVP baseline | Read minimum fields for assigned operations |
| Physical quantities, warehouse, stock bucket, transfer/reservation operational state | Tenant-wide read; authorized transitions | Read only within authorized quote/operation scope; no physical warehouse execution unless separately granted | Read/write only for assigned physical workflow and assigned warehouses |
| Commercial prices, discounts, margins, price tiers, quote totals | Read/write under finance policy | Read only for own/currently assigned quote and permitted catalogue fields | Never |
| Quote content, seller/counterparty identity, quote revisions | Tenant-wide | Own/currently assigned quotes only | Never |
| Counterparty legal identity and registration fields | Read/write/administer | Minimum read/use for accessible quote; no shared-master correction/archive | Never |
| Counterparty contact details | Read/write/administer | Minimum contact details for accessible quote; no global contact directory export | Never unless a narrowly defined physical delivery instruction requires a single non-sensitive field |
| Bank requisites and payment account identifiers | Read/write; sensitive access audited | Select/use only for accessible quote; mask by default in general profile views; full reveal only in quote issue/document workflow where required | Never |
| Seller legal requisites | Read/write/administer | Select only from assigned seller allowlist; read snapshot for accessible quote | Never |
| Audit/security metadata | Tenant-wide business audit; sensitive security events per security policy | Own/currently assigned business events and actions | Assigned warehouse operational events only |
| Password hashes, MFA secrets, recovery codes, session tokens | Never readable as ordinary profile data; controlled security operations only | Never | Never |

Field projections MUST be applied in the repository/service layer before serialization, not merely hidden in the UI. Unknown/new fields are denied by default until classified. Search terms, autocomplete, validation errors, facets, counts, aggregates, exports and timing must not reveal hidden values or record existence.

### 4. Command-specific baseline

- **Shared counterparties:** Manager may create a new typed counterparty or reuse an existing one. Duplicate identity match produces a review warning; it never silently merges records. Director alone corrects shared legal identity, changes registration identifiers, merges records, archives/restores and administers global directory rules. Manager may edit only quote-local contact/communication details that do not mutate the shared legal master; the exact editable field allowlist is an implementation gate.
- **Products:** Director owns product master create/edit/archive/restore and bulk master changes in the MVP baseline. Manager and Warehousekeeper may consume permitted read projections only. A later Manager write grant requires a separately approved NS-368 field/action policy; no implicit write permission is inferred.
- **Stock:** Director administers adjustments and reason codes. P2 requires controlled reason codes and immutable before/after, actor, timestamp, reason and comment. Warehousekeeper may perform only explicitly assigned physical receipt, put-away, count execution, transfer dispatch/receipt and reservation fulfillment actions; these do not confer free-form adjustment or approval rights.
- **Transfers:** Warehousekeeper may execute physical dispatch/receipt only for assigned source/destination warehouses. Director approves/rejects. Initiator cannot approve own transfer. Post-dispatch cancellation never restores stock; only physically confirmed receipt changes stock (P1).
- **Reservations:** Manager may create/manage a reservation only through an own/currently assigned quote and may release an explicitly specified quantity with reason and audit. Director may administer all tenant reservations. Warehousekeeper may view/fulfill the assigned physical allocation only; no expiry, extension, policy-release or commercial authority (S9). Expiry/extension is disabled until NS-385 policy parameters are formally configured; no silent auto-release.
- **Quotes and artifacts:** Manager may draft/edit/issue/send own/currently assigned quotes and access only their current revisions/artifacts. Cancellation is a request to Director. Director may cancel/reassign. Warehousekeeper is denied. Every artifact URL is independently authorized at download time and bound to immutable quote revision.
- **Exports:** export is a distinct capability, never inferred from list/read. Apply tenant/object/warehouse/field projection before file generation. Record requester, scope/filter, format, result count, timestamp and outcome. Warehousekeeper export is limited to operational warehouse fields. Manager export is limited to own/currently assigned business records.
- **Audit:** filters supplied by clients can narrow an already-authorized scope but can never broaden it. Counts, actor directories, export and search all use the same server-derived visibility predicate.
- **Sessions and impersonation:** own-session list/revoke is allowed to all roles; Director may administer employee sessions. Impersonation is Director-only, requires explicit entry and exit, records real and represented actors on every action, and must not turn the represented identity into an authentication principal. A secure return grant/reauthentication, expiry and replay protection remain release-blocking design details under NS-473.

### 5. Explicitly unresolved parameters (not permission ambiguity)

The following remain controlled TBDs because approved policy does not supply exact legal, jurisdictional or operational values: counterparty/seller mandatory fields by legal form and jurisdiction (NS-344/424/425); exact shared-counterparty contact-field edit allowlist (NS-391/435); bank account cardinality/format and document display rules (NS-430); artifact deletion/retention schedule and legal hold (NS-462/B14); reservation expiry duration and start event (NS-385); impersonation return-grant mechanism and lifetime (NS-473); audit event retention/tamper-evidence (NS-025/048/266). These TBDs do not grant permissive access: deny-by-default rules above apply until their respective policy is completed.

### 6. Required authorization test dimensions

For each endpoint/command and each resource family, the test matrix must include: unauthenticated; disabled employee; wrong tenant; wrong role; wrong object owner; former assignee after reassignment; unassigned warehouse; source allowed/destination denied; hidden field requested directly; hidden field in nested response; autocomplete/search/facet/count leakage; export bypass; artifact URL replay; stale session; concurrent reassignment during mutation; denied request leaves database and audit/business state unchanged. Verify both HTTP response and persisted state.

## 7. Route-to-policy enforcement crosswalk — v0.3

This section closes the design-level matrix refinements by mapping the inspected legacy route surface to mandatory target enforcement. It does not assert that any listed control is currently implemented.

| Existing route / route family (source audit SPEC-010) | Target authorization contract | Required disposition before implementation acceptance |
|---|---|---|
| `GET /api/state`, `GET /api/products`, `GET /api/warehouses`, FX reads | Role-specific DTO projection; tenant and warehouse scope; no hidden-field leakage | Replace broad snapshot with bounded v1 resources; Warehousekeeper must never receive price tiers, FX or commercial fields |
| `GET /api/csv/export`, ledger export and future export jobs | Export is a distinct capability; apply ACL and field projection before serialization; audit request and outcome | Remove authenticated-only full-catalogue export; define per-role scope and recheck authorization at download |
| `GET /api/ledger`, actor/search/filter/count endpoints | Server-derived visibility predicate before all client filters, counts, pagination and serialization | Director tenant scope; Manager own/currently assigned business scope; Warehousekeeper assigned-warehouse operational scope |
| Reservation create/release/fulfil commands | Quote-linked current assignment for Manager; warehouse grant for physical fulfilment; explicit quantity/reason/audit for release | Reject guessed IDs and former-assignee access; Warehousekeeper cannot policy-release or extend |
| Transfer create/approve/dispatch/receive/return commands | Source and destination warehouse grants; approval separated from physical execution; initiator cannot self-approve | Validate every affected warehouse and state transition in one transaction; post-dispatch cancellation never restores stock |
| Stock adjustment and inventory count | Director-controlled adjustment reason and before/after audit; Warehousekeeper count execution only | No generic Warehousekeeper adjustment permission; count approval remains separate |
| Product create/update/archive/restore/bulk changes | Director-only product master writes in MVP; guarded archive/restore; stable identity | Manager/Warehousekeeper read-only unless a future explicit field/action grant is approved |
| Team, company profile, role and session administration | Director-only tenant administration; own-session operations for every role | Protect last active Director; role/session changes must be re-evaluated server-side |
| Impersonation entry and exit | Director-only, real + represented actor audit, separate return grant | No release acceptance until NS-473 return-grant/reauth, expiry and replay controls are specified |
| Future quotes, sellers, counterparties and artifacts | No current legacy route is evidence of support; enforce S7–S9, C26–C27 and revision-bound artifact ACL | Every new route requires method/schema/role/tenant/owner/field/warehouse/export/audit/test mapping before release |

### 7.1 Non-bypassable authorization predicate

For a read or command, the effective scope is the intersection of: authenticated active membership; server-derived tenant; role capability; resource tenant; current object/quote assignment; every affected warehouse grant; field allowlist; valid resource state; and operation-specific export/artifact/sensitive-field grant. A missing dimension is a denial, not a wildcard. Director privilege does not cross tenant boundaries and does not confer platform-operator access.

For list-like operations the predicate is applied before search, autocomplete, sorting, counts, facets, aggregation, cursor creation, pagination and serialization. For writes it is re-evaluated inside the transaction against current assignment and resource version, so a concurrent reassignment or warehouse-scope change cannot leave a stale authorization window. A denied request must leave business state, stock buckets, idempotency outcome and business ledger unchanged; a separately permitted security-denial event may be recorded without exposing the target resource.

### 7.2 Field and command decisions fixed by the current approved baseline

- Manager may create/reuse a shared counterparty, but may not alter shared legal identity, registration identifiers, global archive/merge state or global bank requisites. Quote-local contact selection/editing is limited to an explicit non-sensitive allowlist; until that allowlist is defined, edits to shared contact records are denied.
- Manager may select an approved seller only from the current assigned allowlist; cannot administer seller records or requisites. Issued quote keeps immutable seller/counterparty snapshots.
- Director alone performs product master writes, shared-counterparty legal-master correction/archive, seller administration, transfer approval and stock adjustments in the MVP baseline.
- Warehousekeeper physical commands are limited to assigned warehouses and explicitly enumerated receipt, put-away, count execution, transfer dispatch/receipt and reservation fulfilment steps. No price, FX, quote, seller, bank, margin, global ledger or policy-release access.
- Quote-linked reservation working access follows current quote assignment; creator remains immutable provenance. Warehousekeeper's physical fulfilment permission does not grant quote visibility or commercial reservation controls.
- Export, artifact download, audit export and full bank-requisite reveal each require a separate grant and are re-authorized at execution/download time.

### 7.3 Release-blocking acceptance dimensions

The authorization suite must cover every endpoint and resource family across role × tenant × object owner/current assignee × warehouse × field projection × resource state × export/artifact grant. Required negative cases include former assignee after reassignment; Manager A against Manager B's reservation; source warehouse allowed but destination denied; hidden fields requested directly or nested; search/count/facet leakage; export bypass; artifact URL replay after reassignment/revocation; concurrent permission change; and denied mutation with unchanged persisted state.

**Status:** Design-level route and field contract consolidated. Exact jurisdictional/legal field requirements, retention, NS-385 expiry parameters and NS-473 return-grant mechanism remain explicit TBDs. Current implementation remains NOT_VERIFIED; source findings are in SPEC-010.