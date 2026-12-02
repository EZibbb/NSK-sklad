# NSCOM MVP — CSV import and warehouse stock rules

**Date:** 2026-12-02  
**Repository:** `EZibbb/NSK-sklad` (private)  
**PR:** [#19 — require explicit warehouse stock columns for CSV imports](https://github.com/EZibbb/NSK-sklad/pull/19)  
**Merge commit:** `72f591e84ff050bfe19057197491feffbb3376ae`

## Result

PR #19 was merged into `main` by squash merge after explicit approval from the project owner.

The change enforces warehouse-by-warehouse stock values for CSV preview/import through the HTTP API and adds a downloadable Excel-compatible CSV template. The default team for a fresh installation is now the agreed three roles/accounts: director, manager 1, and storekeeper. Existing populated databases and existing team records are not rewritten.

## CSV import rules

- Every active warehouse must have its own explicit stock column.
- Every product row must provide a non-negative integer quantity for each active warehouse.
- A single summary stock column is not accepted as a substitute; no automatic 50/30/20 distribution is applied by the strict HTTP import path.
- Catalog section rows without SKU remain supported when they contain only a section name and otherwise empty cells.
- The admin UI offers a downloadable `opticstock-import-template.csv` with one column per active warehouse. It includes a UTF-8 BOM and CRLF line endings for Excel compatibility.
- Import preview and confirmation remain part of the workflow.
- The previous embedded seed CSV has only a summary stock column. Strict seed validation therefore skips it safely on a fresh database; the catalog remains empty until the owner enters products manually or imports a compliant file.
- Existing databases are not reseeded, and existing stock quantities are not redistributed or overwritten.

## Default team

A fresh installation creates:
- Director (`director`)
- Manager 1 (`manager1`)
- Storekeeper (`storekeeper`)

Manager 2 is no longer created by the default-team seed. Existing team records are preserved; this is not a migration that deletes existing employees.

## Verification

The owner ran the following in Codespaces on the PR branch at head `e9066f9b669b381b22ca881a6f80a88708c06649`:

- `npm test`: all 86 SQLite/store tests passed; multi-process initial-setup race passed; multi-process login rate-limit passed; HTTP auth integration tests passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed (no output/error).
- GitHub Actions PR CI run #160: success.
- PR had no outstanding review threads; GitHub reported mergeable.

The build emitted a pre-existing Vite warning about `__dirname` in `vite.config.ts:22`; it did not prevent the successful production build.

## Boundaries and next work

- The change does not deploy the application or configure production hosting.
- It does not import the legacy summary-only seed automatically.
- It does not change any existing stock balances.
- Before production use, validate the fresh-install workflow, manually enter or prepare the approved NSCOM catalog file with per-warehouse quantities, configure persistent SQLite storage, and test backup/restore and deployment smoke checks.
- Do not record the company's real tax identifier, passwords, tokens, or other secrets in this history.
