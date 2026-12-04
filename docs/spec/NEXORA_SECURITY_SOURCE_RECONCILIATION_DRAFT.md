# NEXORA — Security and Session Source Reconciliation
## SPEC-018 v0.1 — 2026-12-05

**Status:** Source-inspected reconciliation and target mapping; NOT APPROVED FOR IMPLEMENTATION.  
**Target:** SPEC-008 v0.2.

## 1. Verified current-source baseline

Based on source inspection recorded in SPEC-008 v0.1:
- Browser currently uses HttpOnly cookie and JavaScript-memory Bearer token; login/setup return raw token in JSON and set cookie.
- Server prefers Bearer when supplied; invalid Bearer suppresses fallback to a valid cookie.
- Observed cookie: opticstock_session, Path=/, HttpOnly, seven-day Max-Age; HTTPS uses SameSite=None; Secure; Partitioned, HTTP uses SameSite=Lax.
- Cookie unsafe-method guard checks custom marker and same-host Origin only when Origin exists; missing Origin passes current helper. Bearer path bypasses cookie CSRF guard.
- Session token is 32 random bytes/base64url; SHA-256 hash stored server-side. Session rows include member, role, display name, creation, absolute expiry, revocation and impersonator.
- Verification checks hash, revocation, expiry and active employee; role/name are read from current employee record.
- Seven-day absolute lifetime observed; no last-activity field/update or 30-minute idle enforcement observed in inspected path.
- Password hashing uses scrypt/random salt. Current validation observed 8–128 Unicode code points, below approved minimum 12 and without full compromised/common/history control in inspected path.
- Existing auth integration tests cover selected CSRF, logout/revocation, role-change revocation and rate-limit paths. Test source was inspected, not executed.
- Inspected baseline does not establish approved TOTP MFA, single-use recovery codes, session inventory/revocation UX or bounded impersonation return grant.

## 2. Gap-to-target matrix

| Gap | Current observation | Target mapping | Required evidence |
|---|---|---|---|
| AUTH-01 dual credential | Cookie + Bearer + token JSON | SPEC-008 §12; NS-233 open | Browser request capture; no token JSON; machine-client isolation |
| AUTH-02 CSRF origin | Missing Origin accepted; Bearer bypass | SPEC-008 §12 | Missing/malformed/foreign Origin denied on mutations |
| AUTH-03 idle session | No last-activity enforcement observed | SPEC-008 §11; S6 | 30-minute boundary and concurrency tests |
| AUTH-04 password policy | 8-character minimum observed | SPEC-008 §9; S4/NS-164 | 12-char, compromised/common and last-five history tests |
| AUTH-05 MFA | TOTP enforcement not evidenced in inspected baseline | SPEC-008 §10; S5 | Director enrollment/enforcement and recovery replay tests |
| AUTH-06 session inventory | Per-session inventory evidence incomplete | SPEC-008 §11; S6 | own-session listing/revoke; cross-user denial; Director administration |
| AUTH-07 revocation | Some password/role/deactivation revocation observed | SPEC-008 §11; A4/S6 | atomic revocation for membership, reset, role, termination and admin action |
| AUTH-08 impersonation | Impersonator reference exists; secure return unresolved | SPEC-008 §13; NS-473 | dual identity, MFA, exit reauth/grant replay/expiry tests |
| AUTH-09 rate limits | Selected account/IP limits and tests exist | SPEC-008 §§9,16; NS-258 | thresholds, distributed storage, monitoring and enumeration tests |
| AUTH-10 trusted ingress | trust proxy=1 observed; topology unknown | SPEC-008 §16; NS-053/218 | deployed topology, trusted-hop test and Secure cookie verification |
| AUTH-11 audit/privacy | retention/integrity not fully resolved | SPEC-008 §14,16 | secret redaction, field ACL, retention and tamper evidence |
| AUTH-12 recovery/key custody | reset/MFA key custody incomplete | SPEC-008 §§9–10,16 | single-use, TTL, key rotation/restore and abuse tests |

## 3. Approved policy vs open architecture choices

Approved: S1–S6, including password minimum/history, Director TOTP MFA, single-use recovery codes, 30-minute idle and seven-day absolute session lifetime, own-session inventory/revocation and Director session administration.

Open: NS-233 transport choice; NS-473 impersonation return; NS-258 rate-limit values/storage; NS-053/218 ingress/proxy topology; NS-025/048/266 audit/retention/privacy. These are not marked approved.

## 4. Security release blockers

Before affected security features are implemented, dispositions must exist for NS-233, NS-473, NS-258, NS-053/218 and applicable retention/privacy items. Regardless of those choices, S1–S6 policy remains mandatory. Release exposing Director functions without mandatory MFA, or accepting sessions beyond approved idle/absolute lifetime, fails the security gate.

## 5. Verification boundary

This maps existing source observations to the expanded target; it does not claim fresh code inspection beyond the baseline recorded in SPEC-008 v0.1. No tests, build, runtime flows, migrations or code changes were performed. Implementation remains NOT_VERIFIED.


## SPEC-018 v0.2 — proposed technical dispositions for residual security items
**Date:** 2026-12-05  
**Status:** Recommendations only; owner/operations disposition pending; NOT APPROVED FOR IMPLEMENTATION.

| Item | Recommended MVP disposition | Approval/evidence still required |
|---|---|---|
| NS-233 | Cookie-only same-origin browser credential; no raw token in JSON or JS; exact allowlisted Origin + custom CSRF header + Fetch Metadata; machine clients are a separate contract. | Explicit owner approval; deployment origin and trusted ingress configuration. |
| NS-473 | Prefer fresh Director password + TOTP reauthentication on explicit exit; atomically close impersonation instance and rotate session; no reusable return token. | Owner confirms mechanism; direct-HTTP, replay, revocation and dual-identity evidence. |
| NS-025 | Canonical append-only events, per-tenant/platform chain, previous-hash digest, signed checkpoints in independently administered immutable storage, verifier for modification/deletion/reorder/truncation. | Owner/operations approves trust model and custodian; cadence, key custody, event taxonomy and retention remain TBD. |
| NS-048 | Preserve actor attribution; separate identity reference from minimized/anonymized personal profile. | Qualified legal approval of basis, retention, exceptions and anonymization schedule. |

These recommendations narrow the technical choices but do not close the tracker rows, create owner approval, or authorize implementation. NS-025/048 retention and legal requirements remain external gates. No test, build, migration or runtime evidence is claimed.
