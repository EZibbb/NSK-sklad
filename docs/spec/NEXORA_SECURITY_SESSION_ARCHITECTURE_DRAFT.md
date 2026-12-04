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
