# M1 D3 — Production export / origin-sync authoritative snapshot guard

Date: 2026-11-18
Branch: `feat/m1-integration`
Status: implementation verified; M1 overall acceptance and ADR-01/02 remain pending.

## Defect
The production source workbench's `readM1ExportSource()` read only the legacy `current`, `project:<id>`, and `history:<id>` rows. A confirmed M1 import already has an authoritative CAS record `m1-source-authority:<id>` in the same IndexedDB store. A legacy writer could diverge the mirror rows from that canonical source. Exporting or syncing from unverified mirrors would incorrectly advertise stale content as safe.

## Change
- `readM1SourceExportSnapshot()` reads current pointer, project, journal and optional canonical authority in one readonly transaction.
- For M1 authority rows, it validates the canonical record and exact project/history mirror parity, then returns authoritative project and history with revision/token/savedAt evidence.
- The production workbench verifies its currently held CAS token against the returned snapshot before using it for M1 ZIP export or origin synchronization.
- For legacy projects without an authority row, the existing read-only export compatibility path remains available.
- No cross-database atomicity is claimed, and no existing user project or database is rewritten by the guard.

## Evidence
- `node --test tests/*.test.mjs`: 349/349 PASS.
- `node scripts/build.mjs`: PASS.
- `tests/m1-source-authority-browser.mjs`: Chrome 16/16 PASS, Edge 16/16 PASS.
- Includes inactive-project refusal, unchanged legacy reads, correct authoritative snapshot, and refusal after a legacy writer corrupts compatibility rows.
- `git diff --check`: PASS.

## Remaining boundaries
D3 protects production-source export and origin-sync snapshot acquisition. It does not unify the source and isolated M1 databases, establish a final v3 site model, guarantee arbitrary third-party DOM/SVG migration, or satisfy AT-10/18.

## Extended production/browser regression

The existing production GUI workflow now includes a separate D3 readback of a **real, user-confirmed M1 workbench copy**, verifying that the export source, undo/redo journal, CAS token and revision all exactly match the same canonical source authority.

- `tests/m1-migration-ui-browser.mjs`: **Chrome 93/93 PASS; Edge 93/93 PASS** (fresh temporary browser profiles).
- `tests/m0-acceptance-browser.mjs`: **Chrome 19/19 PASS; Edge 19/19 PASS**.
- `tests/m1-native-archive-browser.mjs`: **Chrome 11/11 PASS; Edge 11/11 PASS**.
- `tests/m1-reviewed-dom-rebind-browser.mjs`: **Chrome 19/19 PASS; Edge 19/19 PASS**.
- The standalone Edge rerun completed 93/93; one earlier parallel-run attempt timed out at a C4 UI readiness wait, without a reported data-integrity assertion failure. This remains a test-timing observation, not a product acceptance claim.
- A live M1 editor with a known CAS token also rejects native export if the corresponding canonical authority row disappears, rather than falling back to an unverified compatibility row.

This regression protects source acquisition only. The two IndexedDBs remain separate, and final M1 acceptance is still gated.
