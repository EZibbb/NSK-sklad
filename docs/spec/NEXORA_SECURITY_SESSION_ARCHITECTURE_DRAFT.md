# NEXORA — Security and Session Architecture (Draft)

**Version:** 0.1  
**Date:** 2026-12-04  
**Status:** Technical proposal — NOT APPROVED FOR IMPLEMENTATION  
**Related decisions:** S4–S6, A10, NS-233, NS-473; CR-SEC, CR-ACL, CR-OPS  
**Evidence inspected:** `server.ts`, `server/store.ts`, `src/api.ts`, `server/auth.integration.test.ts`, `docs/history/CURRENT_STATE.md`.

## 1. Executive conclusion

The current implementation uses two simultaneous session transports: an HttpOnly cookie and a JavaScript-memory Bearer token. The server prefers a Bearer token whenever the header is present, otherwise it falls back to the cookie. The login/setup response returns the raw token in JSON and also sets the cookie.

**Recommended target:** a same-origin, cookie-only browser session. The browser must never receive the raw session token in JSON or JavaScript. The cookie is the sole browser credential. Bearer support should be removed from the browser application after a compatibility/migration plan is approved. This is a proposal for NS-233, not an owner-approved decision and not authorization to change code.

The recommendation is based on the product's first-party web application model and the existing HttpOnly cookie. It avoids keeping a second, JavaScript-readable credential and removes ambiguity when both credential channels are present. If a separate frontend origin or third-party embedding becomes a real requirement, it must be treated as a separate architecture decision rather than silently enabling cross-site cookies.

## 2. Current implementation — verified by source inspection

### 2.1 Credential transport
- `server.ts` defines cookie `opticstock_session`, Path=/, Max-Age 7 days, HttpOnly.
- For HTTPS, cookie attributes currently include `SameSite=None; Secure; Partitioned`; for HTTP, `SameSite=Lax`.
- `src/api.ts` sends `credentials: 'include'`, always sends `X-Requested-With: OpticStock`, and adds `Authorization: Bearer <token>` when an in-memory token exists.
- Login and initial setup return the raw session token in JSON and set the same token as an HttpOnly cookie.
- `server.ts` chooses Bearer first. If an invalid/stale Bearer header is present, a valid cookie is not attempted as a fallback.
- Cookie-authenticated unsafe methods are checked for the custom header and, when Origin is present, same-host Origin. Missing Origin currently passes the same-origin helper.
- Bearer-authenticated requests bypass the cookie CSRF guard.

### 2.2 Server-side session storage
- `server/store.ts` generates 32 random bytes and encodes the token as base64url.
- Only SHA-256(token) is stored in SQLite; raw token is returned to the caller.
- Session rows include member, role, display name, creation time, absolute expiry, revocation time and impersonator.
- Verification checks token hash, revocation, expiry and active employee. The effective role/name are read from the current employee record.
- The default session lifetime is seven days.
- The inspected verification path does not enforce a 30-minute idle timeout and the inspected session row/verification path has no last-activity field/update.
- Password/role changes and deactivation trigger revocation of that employee's sessions in the inspected team update flow. A separate all-session revocation method exists.
- Password hashing uses scrypt with a random salt; new-password validation is 8–128 Unicode code points. This is below the owner-approved target minimum of 12 characters and additional compromised/common-password checks in S4/NS-164; this is a direct specification-to-code gap, not a claim that tests were run.

### 2.3 Existing tests
- `server/auth.integration.test.ts` covers cookie CSRF marker rejection, matching/foreign Origin behavior, cookie logout guard, logout revocation, role-change revocation, account/IP login rate limits and a multi-process rate-limit scenario.
- The inspected test helper can send Bearer or cookie credentials. The current suite does not establish a cookie-only target because the implementation still supports both.
- Static inspection and reading existing test source are not equivalent to executing tests in this session. No test command was run for this specification pass.

## 3. Proposed target contract

### 3.1 Browser credential
1. Use one opaque, cryptographically random session token per session.
2. Store only a strong one-way token hash server-side; never store raw tokens in SQLite, logs, analytics or audit payloads.
3. Set the token only in an HttpOnly cookie. Do not include it in login, setup, refresh or impersonation JSON responses.
4. Browser requests use same-origin URLs and `credentials: 'same-origin'` (or `include` only if a future reviewed deployment requires it). No Authorization Bearer header is sent by the browser.
5. Remove the JavaScript-memory token as the source of authentication after migration; do not replace it with localStorage/sessionStorage.
6. Use a neutral cookie name such as `nexora_session`; do not use a `__Host-` prefix until the deployment guarantees Secure cookies on every supported production request.

### 3.2 Cookie attributes
- `HttpOnly`: mandatory.
- `Secure`: mandatory in production; local HTTP development may use an explicitly isolated development configuration.
- `SameSite=Lax`: default for the same-origin web application.
- `Path=/`.
- No `Domain` attribute (host-only cookie).
- Absolute Max-Age no greater than seven days; server-side expiry remains authoritative.
- Do not use `SameSite=None` or `Partitioned` for the default same-origin application. Cross-site embedding is not an approved requirement.

### 3.3 CSRF and request origin
- Every state-changing cookie-authenticated request, including login, initial setup, logout, impersonation and all mutation routes, must pass a server-side CSRF/source check.
- Require an exact allowlisted Origin matching the externally visible application origin. Missing or malformed Origin is rejected for browser mutation requests; if non-browser automation is needed, define a separate explicit machine-auth contract.
- Require a non-simple custom request header (retain/rename the current marker) and reject cross-site Fetch Metadata values where present.
- Do not enable permissive credentialed CORS. Same-origin is the default deployment contract.
- GET/HEAD/OPTIONS must remain side-effect free. A route must not mutate state through query parameters.
- CSRF protections are defense in depth; SameSite alone is not the complete control.

### 3.4 Session lifecycle
- Support multiple active sessions per employee, subject to operational limits and monitoring.
- Enforce both owner-approved limits: 30-minute idle timeout and seven-day absolute lifetime. Idle timeout must be checked server-side on every authenticated request, not only in the UI.
- Add a persisted last-activity timestamp (or equivalent monotonic server-side idle marker). Define bounded update frequency so every request does not create unnecessary SQLite write contention; expiry decisions must remain correct under concurrent requests.
- Logout revokes only the current session and clears its cookie.
- Password change revokes all other sessions for the employee; define whether the current session is rotated/retained in the password-change transaction and test it explicitly.
- Employee termination/deactivation revokes all sessions. Director may terminate any employee session as approved by S6.
- Role change revokes existing sessions or guarantees immediate current-role enforcement; preserve the stricter existing revocation behavior.
- Impersonation creates a distinct represented session and records both real Director actor and represented employee for every action. Exit is a separate audited action; exact return mechanism remains open under NS-473.
- Session rotation/revocation must be atomic with the corresponding account/security change.

### 3.5 Authentication response and account enumeration
- Login/setup/impersonation responses return only non-secret session metadata and permission state; never return the raw token.
- Preserve uniform public login failure behavior and dummy password verification for unknown identities.
- Bootstrap may expose only the minimum unauthenticated data explicitly required by the chosen sign-in UX. Current public account hints contain active employee IDs and names; whether this is acceptable is a separate privacy/UX decision and must not be mistaken for a session transport requirement.
- Do not log passwords, raw session tokens, cookies, Authorization headers, CSRF values or request bodies for auth/setup routes.

### 3.6 Trusted ingress and TLS
- Production must terminate TLS at a documented ingress and must not expose an untrusted direct application origin.
- Do not trust arbitrary `X-Forwarded-Proto` or client-supplied forwarding headers. Configure Express proxy trust only for the actual known proxy hop(s)/CIDRs selected by deployment.
- Cookie Secure decisions must use the trusted request-security context, not a raw untrusted header.
- Hosting, proxy topology, external origin and ingress allowlist remain TBD under NS-053/NS-218. Do not change `trust proxy` until that topology is selected.

## 4. Required acceptance tests

1. Login, setup and impersonation set the session cookie and never return a raw token in JSON.
2. Browser API client sends no Authorization header and uses cookie credentials.
3. Valid cookie authenticates; missing, malformed, expired, revoked or unknown cookie returns 401.
4. If a Bearer header is supplied to the browser API, it is ignored or rejected consistently; it never overrides a valid cookie silently.
5. Cookie mutation without CSRF marker is rejected; missing/malformed/foreign Origin is rejected; exact allowlisted Origin plus marker succeeds.
6. Login, setup, logout and impersonation receive the same CSRF/source protection as other state-changing routes.
7. GET/HEAD/OPTIONS do not mutate state.
8. Idle timeout is enforced at 30 minutes; absolute timeout at seven days; boundary and clock-skew behavior are tested.
9. Concurrent requests near idle expiry cannot extend a session beyond the absolute expiry or revive a revoked session.
10. Multiple sessions coexist; logout revokes only one; password change revokes other sessions according to the approved current-session rule; deactivation/termination revokes all.
11. Role change prevents stale permissions immediately; director-initiated session termination is tested.
12. Impersonation audit events preserve both real and represented identities; exit cannot restore an unbounded admin session.
13. Production cookie attributes are verified behind the selected trusted proxy; HTTP development behavior is isolated and explicit.
14. Logs and error responses contain no raw credentials, token, cookie, secret or stack/SQL details.
15. Account bootstrap returns only the approved minimal fields and is tested for unauthenticated and authenticated callers.

## 5. Gaps against current source

| Area | Current source observation | Target / status |
|---|---|---|
| Credential model | Cookie + JSON Bearer token + in-memory JS token | Replace with cookie-only after approval; NS-233 open |
| Token JSON exposure | Login/setup return token | Remove raw token from JSON |
| Cookie policy | HTTPS uses SameSite=None; Secure; Partitioned | SameSite=Lax, host-only; production Secure |
| CSRF Origin | Missing Origin currently passes | Require exact allowlisted Origin on mutation |
| Idle timeout | No last-activity enforcement observed | Implement 30-minute server-side idle timeout |
| Absolute expiry | Seven-day default | Retain and test |
| Password policy | 8–128 characters observed | Align with approved 12-character minimum, compromised/common-password screening and history rule |
| Proxy trust | `trust proxy = 1` in server startup | Do not assume correct until topology selected |
| Test evidence | Existing integration test source covers some CSRF/session cases | Execute and extend full acceptance matrix after implementation authorization |

## 6. Decisions still open

- **NS-233:** Owner approval of cookie-only same-origin architecture (recommended), or an explicitly justified alternative.
- **NS-473:** Reauthentication vs short-lived scoped return grant for impersonation exit, including expiry and replay protection.
- **NS-053 / NS-218:** Hosting, trusted proxy, TLS and external origin.
- **NS-048:** Exact legal retention/anonymization period for actor/personal data.
- Password-change current-session retention/rotation semantics should be explicitly recorded alongside S4 before implementation.

## 7. Implementation gate

This document is a technical proposal only. No production code, schema, tests, credentials, sessions or operational data were changed. Do not implement this architecture until the Master Technical Specification v1.0 is formally approved and the hosting/proxy assumptions are resolved. When approved, implement on a dedicated branch with schema migration, compatibility plan, HTTP/browser tests, CI evidence and rollback path.


## Version 0.2 — normative security, identity and session contract
**Date:** 2026-12-05  
**Status:** Expanded target contract; approved policies are distinguished from technical proposals. NOT APPROVED FOR IMPLEMENTATION.

### 8. Approved security policy

The following owner decisions are approved and are not open choices:
- S1 / NS-160: role-based read/export access and personal-data minimization.
- S2 / NS-161: no unauthenticated employee/account enumeration; username-based login.
- S3 / NS-162: multiple active Directors permitted; last active Director protected.
- S4 / NS-164: password minimum 12 characters; common/compromised-password checks; single-use temporary/recovery credentials; no arbitrary periodic rotation; legacy short-password sunset; prevent reuse of the last five passwords per employee. Plaintext password history is prohibited.
- S5 / NS-165: TOTP MFA mandatory for Directors and optional for other roles; recovery codes single-use; WebAuthn future option.
- S6 / NS-166/171: 30-minute idle timeout and seven-day absolute session lifetime; own-session inventory/revocation; Director session administration; automatic cleanup and boundary tests.

Approval of policy is not implementation evidence. Implementation remains NOT_VERIFIED until source, tests and runtime evidence establish compliance.

### 9. Authentication and password lifecycle

- Login identifier is username. Public login failures MUST be indistinguishable for unknown username, inactive account and wrong password. No unauthenticated endpoint may reveal account existence, employee ID, role, display name or tenant membership.
- Login throttling applies by normalized account identifier and source network signal. Exact thresholds, windows, progressive delay and distributed storage remain NS-258 TBD; no numeric limits are invented here.
- Unknown-user login performs dummy password verification to reduce timing-based enumeration.
- Password minimum is 12 Unicode code points; maximum 128 unless a reviewed hash implementation imposes a lower safe limit.
- Reject common/compromised passwords using an approved local or privacy-preserving screening source. Provider and update cadence remain TBD; passwords must not be sent to an unapproved third party.
- Compare new passwords against the last five successful password hashes. Store only secure password hashes and algorithm metadata, never plaintext or reversible password material.
- Password reset/recovery credentials are random, single-use, purpose-bound and time-bounded. Exact validity and delivery channel remain TBD.
- No arbitrary periodic rotation. Force reset only for compromise, administrative recovery or explicit security event.
- Password change/reset revokes all other active sessions atomically. Until current-session rotation semantics are explicitly approved, safest target is revoke all sessions and require fresh login.
- Audit password lifecycle events without recording passwords, reset secrets or tokens.

### 10. MFA and recovery

- Every Director MUST enroll and use TOTP MFA before protected application access. Enrollment remains pending until successful proof of possession.
- Non-Director MFA is optional; once enrolled, it is required at login.
- TOTP secrets are encrypted at rest; key custody, rotation and recovery are deployment TBDs. Secret values never appear in API responses, logs or audit.
- TOTP accepts only a narrow configured clock-drift window; exact window and rate limits are TBD.
- Recovery codes are high-entropy, displayed once, stored only as one-way hashes, individually single-use and invalidated on use or regeneration. Regeneration invalidates all prior codes.
- Director MFA reset requires a separate high-assurance recovery procedure and audited authorized action; ordinary profile editing cannot bypass MFA.
- Enrollment, challenge failure, recovery-code use, reset and factor removal generate security audit events. WebAuthn remains future scope.

### 11. Session data model and lifecycle

A session record MUST include opaque session ID, token hash, user/member and tenant membership reference, created-at, last-activity-at, absolute-expiry-at, revoked-at/reason, authentication assurance/MFA timestamp, minimized device metadata, minimized network metadata, impersonation real actor/represented subject and row version.

Raw session token exists only at issuance and in the HttpOnly cookie. It is never persisted, logged, returned in API JSON or copied to client storage.

Session lifecycle: CREATED → ACTIVE → EXPIRED_IDLE / EXPIRED_ABSOLUTE / REVOKED_LOGOUT / REVOKED_SECURITY / REVOKED_ADMIN / REVOKED_MEMBERSHIP / REVOKED_PASSWORD_CHANGE.

- Every authenticated request validates token hash, session state, absolute expiry, idle expiry, active user and active tenant membership.
- Idle expiry is 30 minutes since qualifying authenticated activity. Absolute expiry is seven days from creation and cannot be extended by activity.
- Activity writes may be throttled to reduce SQLite contention, but effective validity must never extend beyond the 30-minute idle policy.
- Concurrent activity cannot revive revoked/expired sessions; revocation wins over activity updates.
- Multiple active sessions are supported. Session inventory exposes only the user's own sessions; Directors have separately authorized employee-session administration.
- Logout revokes only current session and clears its cookie. Password reset/security compromise may revoke all sessions.
- Employee deactivation/termination and membership removal revoke all sessions for affected membership. Role/permission changes take effect immediately; revocation of existing sessions is preferred for sensitive changes.
- Cleanup may purge expired metadata only after approved retention; delayed cleanup cannot preserve effective session validity.
- Inventory never exposes raw tokens, full IP history or unnecessary fingerprinting data.

### 12. CSRF, browser transport and origin boundary

Cookie-only same-origin browser authentication remains the recommended target under NS-233, but is NOT yet owner-approved.
If approved:
- Browser credential is HttpOnly cookie only; no JSON token, JS-memory bearer, localStorage or sessionStorage credential.
- Production cookie is Secure, HttpOnly, SameSite=Lax, Path=/, host-only, no Domain, absolute lifetime at most seven days. Use __Host- prefix only when all supported production ingress paths guarantee Secure/host-only semantics.
- State-changing requests require exact allowlisted Origin, non-simple custom header and rejection of cross-site Fetch Metadata where present. Missing/malformed Origin is rejected.
- No permissive credentialed CORS. GET/HEAD/OPTIONS are side-effect free.
- Login, setup, logout, password change/reset and impersonation entry/exit receive appropriate source/CSRF protections.
- Any machine-client bearer support is a separately documented client class with separate credentials, scopes, rotation and audit; it is not a browser fallback.
- Current Bearer-first ambiguity (invalid Bearer suppresses valid-cookie fallback) must be removed or made an explicit client-class rule.

### 13. Impersonation security — NS-473 open

- Impersonation is a distinct elevated session context, not a change to the real authentication principal.
- Every request/audit event carries real Director actor and represented employee, plus authorization to enter and a reason.
- Entry requires recent Director authentication and MFA; represented identity cannot elevate beyond its own role.
- Exit terminates represented context and restores Director context only through an explicit bounded return mechanism.
- Candidate mechanisms: fresh Director reauthentication (preferred) or a one-time hash-stored, audience/session-bound return grant. If selected, grant is single-use, short-lived, bound to initiating Director session and invalidated on logout/revocation. Exact TTL remains owner decision.
- NS-473 remains OPEN until mechanism, expiry and replay rules are approved. No implicit return token or unbounded admin-session restoration is permitted.

### 14. Audit, secrets and privacy

Never log passwords, password history, raw session tokens, cookies, Authorization values, TOTP secrets, recovery codes, CSRF values or reset grants.
Security events include actor, tenant, event type, session/resource reference, timestamp, result, reason, correlation ID and represented identity where applicable. Secret material is excluded from before/after payloads.
Counterparty bank requisites, personal contacts, audit exports and session inventory follow field/role ACL. Warehousekeeper receives no bank requisites or quote/commercial data.
Security logs and business audit events have distinct access/retention. Retention, anonymization and tamper-evidence remain NS-025/048/266 TBDs. Device/IP metadata is minimized and retention-governed.

### 15. Security acceptance matrix additions

| ID | Positive case | Negative/boundary case |
|---|---|---|
| SEC-001 | username login establishes authenticated session | unknown/inactive/wrong-password responses do not reveal account existence |
| SEC-002 | compliant password accepted | 11-character, common/compromised and last-five reused passwords rejected |
| SEC-003 | Director enrolls TOTP and completes challenge | Director cannot access protected functions without enrolled MFA |
| SEC-004 | unused recovery code restores access through approved flow | reused, invalidated or guessed recovery code rejected |
| SEC-005 | own session inventory and revocation work | another user's inventory/revocation denied |
| SEC-006 | idle expiry at 30 minutes; absolute expiry at seven days | activity cannot extend absolute expiry; concurrency cannot revive revoked session |
| SEC-007 | logout revokes current session | replay of logged-out token denied |
| SEC-008 | membership deactivation/role change invalidates stale access | stale session cannot retain old role or tenant scope |
| SEC-009 | approved Origin + CSRF marker permits mutation | missing/malformed/foreign Origin or missing marker rejected |
| SEC-010 | impersonated action records real and represented identities | represented identity cannot elevate; exit grant cannot replay or outlive bound session |
| SEC-011 | login throttling applies to account/network signals | distributed attempts cannot bypass configured limiter or reveal account existence |
| SEC-012 | authorized auditor can query security events | logs/API/audit contain no credential or MFA secret material |

All cases require applicable role, tenant, session-state and direct-HTTP negative coverage, including exact expiry boundaries, concurrency, clock drift, replay, membership revocation and key rotation.

### 16. Open decisions and release gates

| Item | Status | Required disposition |
|---|---|---|
| NS-233 cookie-only vs alternative transport | OPEN OWNER DECISION | Select browser credential architecture and machine-client separation |
| NS-473 impersonation exit/return grant | OPEN OWNER DECISION | Select reauthentication or one-time scoped grant, TTL and replay rules |
| NS-258 rate-limit thresholds/storage | OPEN PARAMETER | Define account/network limits, windows, lockout/backoff and distributed storage |
| NS-053/218 TLS, ingress and proxy trust | OPEN OPERATIONS | Record hosting topology, trusted hops/CIDRs, external origin and TLS termination |
| NS-025/048/266 audit/privacy | OPEN LEGAL/OWNER | Retention, tamper evidence, access/export and anonymization |
| Password reset validity/delivery | OPEN SECURITY PARAMETER | Approve TTL, delivery and recovery assurance |
| TOTP drift/key management | OPEN SECURITY/OPERATIONS | Approve drift window, key custody, rotation and backup recovery |
| Device/IP metadata retention | OPEN PRIVACY/LEGAL | Minimize and approve exact retention/access |

These open items do not invalidate S1–S6. They gate affected production behavior.

### 17. Implementation and evidence boundary

Current source observations remain those in v0.1 §2. Known gaps include dual cookie/Bearer transport and raw token JSON exposure, missing-Origin acceptance in current CSRF helper, no observed idle timeout, and password minimum below approved policy. Existing test source is not execution evidence. No source code, DB schema, migrations, builds or tests were changed/run for v0.2. Implementation remains NOT_VERIFIED.


## Version 0.3 — proposed closure mechanics for impersonation and audit integrity
**Date:** 2026-12-05  
**Status:** Technical recommendations for owner disposition; NOT OWNER-APPROVED and NOT APPROVED FOR IMPLEMENTATION.

### 18. NS-473 — recommended impersonation exit contract

The recommended MVP choice is **fresh Director reauthentication**, rather than a return grant. This avoids introducing a second bearer-like secret and makes the exit event depend on fresh proof of the real Director identity.

1. The real Director principal and represented employee principal remain separate server-side identities for the entire impersonation instance. The represented principal never replaces or overwrites the real principal.
2. Entry requires an active Director membership, recent password verification and successful TOTP challenge. The Director supplies a mandatory reason; entry and denial are audited.
3. Every request in the impersonation context is authorized using the represented employee's role and tenant membership, while privileged audit fields retain the real Director actor, represented subject, impersonation instance ID and reason.
4. Exit is an explicit state-changing endpoint. It requires fresh Director password verification plus TOTP; the request is bound to the active session and impersonation instance. The server atomically closes the impersonation instance, records the exit event and rotates the session credential before returning to the Director context.
5. No implicit exit on client-side role switch, no reusable return token, no restoration after logout/revocation, and no represented-user action may invoke or forge Director exit.
6. If the real Director membership is disabled, revoked or loses Director authority, the impersonation context is terminated and the session is revoked; it is not restored.
7. The exit event records success/failure, actor, represented subject, instance, timestamp, reason/result and correlation ID without secrets.

**Owner disposition required:** confirm fresh password + TOTP reauthentication as the MVP exit mechanism. If a one-time return grant is preferred instead, it must be separately specified with cryptographic randomness, hash-only storage, one-use atomic consumption, binding to the initiating Director session and impersonation instance, short expiry, replay denial and invalidation on session revocation. No TTL is proposed as an approved value.

### 19. NS-025 — recommended tamper-evident audit contract

The recommended MVP design is append-only application events plus an independently verifiable hash chain and externally controlled checkpoints. An application database constraint alone is not sufficient evidence of tamper resistance.

1. Each audit event has a canonical, versioned serialization and includes tenant, event ID, event type, actor membership, represented actor where applicable, resource reference, UTC timestamp, outcome, reason, correlation ID and minimized before/after data.
2. Events are ordered within a clearly defined chain scope. The preferred initial scope is one chain per tenant, with a separate platform-security chain for cross-tenant/operator events. Chain scope and ordering semantics must be confirmed against expected write volume.
3. Each event stores the previous event hash and its own cryptographic digest over the canonical event plus previous hash. Updates/deletes are prohibited through application authorization and database-level controls where available.
4. Periodic signed checkpoints cover the latest chain position and are exported to separately administered immutable/WORM storage. The application database administrator must not be able to silently rewrite both the event history and its trusted checkpoint.
5. Verification tooling must detect missing, reordered, modified and truncated events, identify the last verified checkpoint and produce an auditable verification report. Restore procedures must re-verify the chain before the system resumes writes.
6. Signing-key custody, rotation, checkpoint cadence, archive provider, legal retention, event taxonomy and access/export policy remain explicit NS-025/048/053/218/266 decisions. No provider, cadence or retention period is invented here.
7. Hash chaining does not prevent a privileged attacker from deleting an uncheckpointed tail; the external checkpoint interval and independent custody are therefore security-critical.

**Owner/operations disposition required:** approve the integrity model and nominate the independent checkpoint custodian; legal/operations owners must set retention and checkpoint cadence before production release.

### 20. Proposed acceptance overlays for NS-473 and NS-025

- Impersonation: entry without Director MFA denied; represented identity cannot elevate; all writes preserve both identities; exit requires fresh password and TOTP; wrong/replayed exit denied; session revocation terminates the instance; audit records entry, exit and failures.
- Audit integrity: modifying, deleting, reordering or truncating an event is detected; a forged checkpoint is rejected; checkpoint custody is independent of application DB administration; restore is blocked until verification passes; secrets and prohibited personal data are absent from event payloads.
- These are target scenarios, not executable tests or implementation evidence. SPEC-015 must receive exact fixtures/assertions/evidence paths after v1.0 approval.
