# NEXORA — Role × Resource × Action Permission Matrix
## Working draft 0.1 — 2026-12-04

**Status:** Draft derived from approved owner decisions and canonical requirements. NOT implementation evidence. Server-side enforcement is mandatory. Exact endpoint/field-level exceptions remain linked TBDs.

Legend: **A** = allowed within tenant and ownership scope; **L** = limited to explicitly assigned/linked records; **D** = Director-only; **N** = prohibited; **TBD** = detailed action/field matrix must be finalized before implementation/security sign-off.

| Resource / action | Director | Manager | Warehousekeeper | Enforcement / notes |
|---|---:|---:|---:|---|
| Employee administration and role assignment | D | N | N | Multiple active Directors; last active Director protected |
| Employee self profile | A | A | A | Sensitive fields minimized |
| Company profile completion | A | L | L | Global UI/API work gate; distinguish from admin bootstrap |
| Seller organization registry | D | L | N | Manager selects only assigned seller allowlist |
| Seller allowlist assignment | D | N | N | Server-side validation on every quote action |
| Shared counterparty create/reuse | A | A | N | Manager may add/reuse; shared master |
| Counterparty requisites correction/archive | D | TBD | N | Manager field editing and PII scope require NS-344/391/435 |
| Counterparty bank requisites | A | L/TBD | N | Manager access only as required for authorized quote; field-level matrix TBD |
| Product catalogue read | A | A | L | Warehousekeeper sees operationally necessary fields only |
| Product create/edit | D | TBD | N | Product role/field matrix NS-368 |
| Product archive/restore | D | TBD | N | Restore preserves identity/history; exact Manager scope TBD |
| Product taxonomy administration | D | L | N | Manager may select valid taxonomy values; dictionary admin Director |
| Warehouse directory administration | D | N | N | Operational visibility limited by assignment where relevant |
| Stock read | A | L | L | Manager and Warehousekeeper scoped to authorized operations |
| Physical stock receipt/put-away | A | N | L | Inbound permissions and transition matrix apply |
| Physical transfer execution/receipt | A | N | L | Approval and self-approval restrictions apply |
| Transfer approval/rejection | D | N | N | Separate permission; no self-approval |
| Manual stock adjustment | D | N | TBD | Controlled reason, before/after, actor/time; Warehousekeeper scope requires explicit operation grant |
| Inventory count execution | A | N | L | Director approves and applies |
| Inventory count approval | D | N | N | Stale snapshot blocked |
| Reservation create/manage | A | L | L | Manager only for quotes currently accessible; warehouse limited to physical actions |
| Reservation extend | D | TBD | N | Exact manager extension authority/expiry TBD |
| Reservation release | A | L | L | Separate action, mandatory reason and audit; Warehousekeeper only permitted physical workflow |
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
| Audit ledger export | A | L | L/TBD | Exact event/field/export matrix NS-160/266 |
| Own session inventory/revoke | A | A | A | Employee can inspect/revoke own sessions |
| Other employee session inventory/revoke | D | N | N | Director can terminate any employee session |
| MFA configuration | D | A | A | Mandatory Director; voluntary Manager/Warehousekeeper MVP |
| Impersonation | D | N | N | Explicit entry/exit; real + represented actor recorded |
| Tenant backup/restore infrastructure | Operator | N | N | SaaS operator owns platform backup/DR; customer-level export/config only within supported capabilities |
| Customer business data export | D | L | L | Role-scoped export; termination retrieval window 30 days |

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
- Warehousekeeper's precise adjustment, reservation and transfer physical-operation grants.
- Artifact access/retention by revision, role and legal hold (NS-462).
- Impersonation return grant/re-auth, expiry and replay protection (NS-473).
- Manager reservation extension and expiry authority (NS-385).
