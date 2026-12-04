# NEXORA — Test Harness Gap Analysis and Execution Architecture

**Document ID:** SPEC-017  
**Version:** 0.1  
**Date:** 2026-12-04  
**Status:** SOURCE-INSPECTED TEST ARCHITECTURE DRAFT — NOT APPROVED FOR IMPLEMENTATION  
**Scope:** Compare the existing repository test harness with the requirements of SPEC-015 and SPEC-016. This is static source inspection; no test command was run.

## 1. Existing repository baseline (source-inspected)

The current `package.json` defines:

- `npm test`: `tsx server/store.test.ts && tsx server/auth.integration.test.ts`
- `npm run lint`: `tsc --noEmit`
- `npm run build`: `vite build`

The existing tests already provide useful foundations:

| Existing capability | Source evidence | Assessment |
|---|---|---|
| Temporary SQLite database for store tests | `server/store.test.ts` creates a temp directory and passes a temporary `test.sqlite` path to `WarehouseStore` | Present |
| Store-level assertions for stock/reservation/transfer/CSV/ledger/warehouse behavior | `server/store.test.ts` | Present; coverage is current-source behavior, not the full target contract |
| Temporary database and separate server process for HTTP auth tests | `server/auth.integration.test.ts` spawns `server.ts` with `DB_PATH`, test port and API-only mode | Present |
| Real HTTP requests for authentication | `server/auth.integration.test.ts` uses `fetch` against a local test server | Present |
| A concurrent initial-setup race scenario | `server/auth.integration.test.ts` creates a race DB and barrier directory and manages child processes | Partial; does not establish general business-operation concurrency coverage |
| Migration execution on DB open | `server/db.ts` applies ordered migrations and enables SQLite foreign keys/WAL/busy timeout | Present; migration rollback/preservation matrix remains incomplete |
| Fixed clock / deterministic ID injection | Inspected test helpers and source paths use wall-clock time and generated IDs; no common fixed-clock/ID-injection harness was identified | Gap |
| Reusable deterministic target fixture loader | Existing store test has local `seedProduct` helper; no common TEN-A/TEN-B and full-domain fixture loader identified | Gap |
| Multi-tenant and quote-domain fixtures | Current inspected source model lacks target tenant and quote/seller/counterparty entities | Target-only / not currently executable |
| General transaction fault injection | No common named fault-point harness identified in inspected files | Gap |
| Cross-process stock/transfer race matrix | One initial-setup race exists; no complete independent-connection race suite identified | Gap |
| Decimal reference oracle independent of application logic | No dedicated oracle identified in inspected files | Gap |
| Unified test evidence manifest with build/migration SHA and reviewer | No common evidence manifest identified in inspected files | Gap |

Important caveat: reading test code does not prove that the tests currently pass. This analysis does not run tests, alter statuses or claim runtime success.

## 2. Harness architecture required by SPEC-015 / SPEC-016

### H-01 — Test environment bootstrap

- Pin Node/runtime and dependency installation from the repository lockfile.
- Run against a clean checkout and isolated temporary directory.
- Capture repository commit SHA, Node version, package manager version, dependency lockfile hash and test command.
- Disable external FX/network synchronization or replace it with a deterministic stub.
- Set `NODE_ENV=test`, API-only mode where appropriate, explicit `DB_PATH`, fixed test port allocation and test-specific data/storage roots.
- Fail fast if a test attempts to access production paths, production credentials or external services.

### H-02 — Database lifecycle and migration harness

- Create one unique temporary SQLite database per isolated scenario.
- Apply all migrations from an empty DB and record ordered migration IDs/checksums.
- Assert `PRAGMA foreign_keys = ON`, expected journal mode and required SQLite version/capabilities.
- Provide fixtures for clean, legacy-valid, corrupt/inconsistent and interrupted-migration databases.
- Verify migration idempotency, failure rollback, restart behavior and preservation of business rows/IDs/ledger.
- Run `PRAGMA foreign_key_check` and domain reconciliation after migrations.
- Never silently round, clamp, delete or reassign inconsistent legacy stock.

### H-03 — Deterministic time and identifiers

- Inject a fixed UTC clock into session, expiry, quote, reservation, import and audit paths.
- Support explicit clock advancement to test boundary conditions without sleeps.
- Inject deterministic ID/operation-ID generators for fixtures; production randomness remains unchanged.
- Ensure every test asserts exact timestamps/expiry boundaries only when the clock is controlled.

### H-04 — Fixture loader

- Implement SPEC-016 fixture sets and dependency ordering.
- Validate fixture graph before insertion: foreign references, tenant ownership, unique keys, stock/reserve arithmetic, active reservation aggregates and transfer/inbound quantity limits.
- Support named overlays, not ad hoc hidden mutations.
- Record fixture manifest and content hash with each test result.
- Provide deliberate corruption helpers only for negative integrity/reconciliation tests; never mix corrupted state into valid baseline fixtures.

### H-05 — HTTP and authorization harness

- Start an isolated server process with per-test DB and file roots.
- Use independent cookie jars and explicit bearer/cookie modes.
- Control Host, Origin, Referer, Fetch Metadata, custom CSRF headers, forwarded protocol and client IP.
- Provide login/session factories for each role; credentials are generated per run and never committed as reusable secrets.
- Parameterize role × resource × action × tenant/object/warehouse scope.
- Assert both HTTP response and zero forbidden side effects in DB, ledger, exports and artifacts.

### H-06 — Concurrency and idempotency harness

- Use independent SQLite connections and separate processes where the behavior crosses process boundaries.
- Synchronize requests with barriers; do not infer concurrency safety from sequential calls or a single-connection simulation.
- Test last-unit reserve, duplicate fulfil/release, duplicate transfer receipt, same operation key/same payload, same key/different payload, stale expected version and retry after client timeout.
- Capture all responses, operation records, buckets, documents and ledger events.
- Assert exactly-once business effects, not necessarily exactly-once HTTP delivery.

### H-07 — Fault injection and atomicity

- Define named injectable failure points after each relevant write stage (bucket update, document insert/update, idempotency record, ledger/audit append, commit boundary).
- For each failure point, assert full rollback or explicitly documented resumable chunk semantics.
- Ensure failure injection is available only in test mode and cannot be activated in production.
- Capture before/after snapshots and verify no orphan records or partial stock changes.

### H-08 — Finance oracle

- Implement a separate decimal-safe reference calculator that does not import production calculation functions.
- Parameterize currency, FX snapshot, unit price, quantity, discount, tax and rounding policy.
- Use approved owner decisions as oracle parameters; unresolved policy stays TBD and blocks definitive expected totals.
- Cover values at rounding boundaries, large values, null/zero prices, currency conversion and stale FX.

### H-09 — Evidence and reporting

Every run must produce a machine-readable evidence record with:

- Test ID and criterion ID.
- Repository/build commit SHA and lockfile hash.
- Runtime, OS/container and SQLite version.
- Migration IDs/checksums and fixture manifest hash.
- Test command, start/end time under UTC, exit code and result.
- Relevant stdout/stderr and structured assertion output.
- Before/after DB snapshots or scoped diffs, sanitized HTTP request/response and relevant ledger/audit IDs.
- Evidence artifact hashes and storage location.
- Runner and reviewer identities.
- Linked defect/gap ID for FAIL/BLOCKED results.

Never include plaintext passwords, session tokens, production personal data, private keys or unredacted secrets in evidence.

## 3. Execution layers and ownership

| Layer | Main scope | Required runner | Execution status |
|---|---|---|---|
| L0 — Static contract checks | Catalogue IDs, crosswalk, fixture manifest consistency, schema/type validation | Node script / CI job | NOT_CONFIGURED |
| L1 — Unit/domain | Pure validators, quantity/finance oracles, transition guards | Node test runner / tsx or adopted runner | NOT_CONFIGURED for target |
| L2 — Store/database integration | Migrations, constraints, transactions, ledger, reconciliation | Temporary SQLite DB, independent connections | PARTIAL current-source tests |
| L3 — HTTP integration | Auth, role matrix, CSRF, request validation, side effects | Spawned API-only server + isolated HTTP client | PARTIAL current auth tests |
| L4 — Browser/UI | User workflows, visibility, accessibility, session behavior | Browser automation runner TBD | NOT_CONFIGURED |
| L5 — Operational/recovery | Build, startup/readiness, backup/restore, shutdown, load and migration recovery | CI/container/operations environment TBD | NOT_CONFIGURED |

No particular browser automation or CI product is prescribed until repository and owner constraints are reconciled.

## 4. Current test command limitations

- Existing `npm test` is a serial shell chain of two TypeScript test files. A failure in the first prevents the second from running.
- Store tests create a temporary DB, but the current `WarehouseStore` initialization can load the repository seed CSV when products are absent. Some existing tests explicitly replace or avoid that seed; the target harness must eliminate dependence on external default seed contents.
- Store-level tests use actor context objects directly in many scenarios; these do not prove HTTP authentication or authorization.
- HTTP auth tests provide a real server process and network requests, but they do not constitute the complete role × route × tenant/object/warehouse matrix.
- Existing test code contains test credentials for its isolated test accounts. New fixture tooling must generate ephemeral credentials and prevent their inclusion in logs/evidence.
- The test suite's presence and source structure are not a passing test result. No command was executed in this documentation batch.

## 5. Gap register and closure criteria

| Gap ID | Gap | Required closure evidence | Status |
|---|---|---|---|
| HG-01 | Fixed clock and deterministic ID providers | Unit test proving deterministic time/ID behavior across expiry and replay boundaries | OPEN |
| HG-02 | Reusable fixture loader for SPEC-016 | Fixture manifest validation + repeatable clean DB load | OPEN |
| HG-03 | Remove dependence on default seed CSV in acceptance tests | Tests pass with seed CSV unavailable and explicit fixture setup | OPEN |
| HG-04 | Migration preservation/corruption matrix | Clean/legacy/corrupt/interrupted migration evidence and FK check | OPEN |
| HG-05 | Full HTTP role × resource × action matrix | Parameterized route tests with side-effect assertions | OPEN |
| HG-06 | Tenant/object/warehouse isolation | Cross-tenant and cross-scope negative HTTP tests | TARGET MODEL / OPEN |
| HG-07 | General multi-process concurrency and idempotency | Barrier-controlled independent-connection/process test evidence | OPEN |
| HG-08 | Named transaction fault injection | Failure-point matrix proving rollback/no partial writes | OPEN |
| HG-09 | Independent finance oracle | Approved policy parameter set + independent decimal test vectors | BLOCKED BY POLICY TBD |
| HG-10 | Browser/UI automation | Reproducible browser suite and artifact evidence | OPEN |
| HG-11 | Operational recovery tests | Backup restore, startup/readiness, shutdown, migration recovery evidence | OPEN |
| HG-12 | Evidence manifest and reviewer workflow | CI artifact schema, immutable run record and reviewer sign-off | OPEN |

## 6. Readiness decision

The current repository already has a useful foundation: isolated SQLite store tests and a spawned HTTP authentication test server. It is not yet a complete acceptance harness for the 148 target criteria.

The next implementation planning unit is the harness foundation, in this order:

1. H-01/H-02: environment bootstrap, DB isolation and migration evidence.
2. H-03/H-04: fixed clock, stable IDs and SPEC-016 fixture loader.
3. H-05: HTTP session/role matrix.
4. H-06/H-07: concurrency, idempotency and fault injection.
5. H-08/H-09: finance oracle and evidence manifest.
6. H-10/H-11: browser and operational recovery layers.

Implementation remains prohibited until `NEXORA MASTER TECHNICAL SPECIFICATION v1.0` is formally approved. This draft is planning documentation only.
