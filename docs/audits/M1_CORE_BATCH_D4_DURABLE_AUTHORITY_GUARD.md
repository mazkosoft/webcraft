# M1 D4 — Durable authority guard and atomic legacy write exclusion

Date: 2026-11-18
Branch: `feat/m1-integration`
Status: implementation and isolated browser verification; M1/ADR-01/ADR-02 overall acceptance remains pending.

## Defect

D3 only blocked export from a missing canonical M1 source record while the current browser session retained its CAS token. If an old program or manual database repair removed `m1-source-authority:<id>` but left a valid legacy `project:<id>` row, closing and reopening the browser could forget that this project was previously protected. The legacy save route could then write a new project and history without CAS checks.

A separate `get(authority)` preflight is insufficient, because it races with another tab creating an authority row before the subsequent legacy readwrite transaction.

## Implemented

- Every **newly confirmed M1 workbench copy** writes a small `m1-source-authority-guard:<id>` record in the **same IndexedDB transaction** as its initial canonical authority, project, history and current pointer. Every subsequent successful canonical CAS save also writes the marker. A forced abort rolls it back with the other keys.
- Canonical read, native export/sync acquisition and read-only rescue all refuse to silently downgrade if the authority row is missing while its durable guard survives.
- `saveLegacySourceWithoutM1Authority()` replaces the old generic workbench source write transaction. It checks both authority and guard keys in the **same readwrite transaction** used to write the project's legacy mirrors. Other ordinary legacy projects remain editable.
- The formal editor also checks the durable guard when reopening a damaged protected project, preserving a visible save conflict and blocking the unsafe writer.
- No existing user document is rewritten, no damaged project is automatically repaired, and no isolated M1 v2 source record is modified.

## Acceptance evidence

- `tests/m1-source-authority-browser.mjs` adds positive and negative coverage: protected first import; ordinary legacy save; CAS rollback with no phantom guard; canonical deletion across database reopen; blocked export, blocked legacy write and unmodified mirror.
- Chrome + Edge real IndexedDB tests: **20/20 each**.
- Production M1 browser GUI: **93/93 Chrome and Edge**; existing M0 UI: **19/19 Chrome and Edge**.
- Node unit suite: **354/354 PASS**; `node scripts/build.mjs`: **PASS**; tests use isolated temporary profiles. The unit total includes five independent native-inventory tests also present in this working tree.

## Boundaries

- The durable marker applies immediately to newly created M1 workbench copies. **Existing pre-D4 C1 copies without a marker gain it on their next successful authenticated CAS save**; an existing copy whose authority row disappeared *before* that save cannot be distinguished mechanically from a legacy imported copy. This does not retroactively prove all historic local records.
- Deleting both the authority and its guard would evade this particular lost-row signal; no claims are made against deliberate coordinated corruption.
- This does **not** make two separate IndexedDB databases atomic, and it does not settle the M1 v3 data model, cross-page DOM/SVG relationships, or AT-10/18.
