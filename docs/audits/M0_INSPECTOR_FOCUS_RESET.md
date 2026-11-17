# Webcraft M0 — Inspector and focus-reset regression (2026-11-17)

## Scope
- Base: `fix/m0-keyboard-focus-20261117` at `32ebaec`.
- Branch: `fix/m0-panel-inspector-20261117`.
- M0 work only. No document model, project format, backup, export or M1 changes. Main untouched.

## Confirmed defect: reset while focusing the canvas
- Reproduced in Chrome: invoke `Alt+Shift+F` to focus the canvas, then choose `恢复默认布局` from the workspace menu.
- Before fix, left/right panels returned but the tool rail remained hidden (`--dock-tools:0px`); resetting removed the temporary focus state without restoring the rail.
- Fix in `src/workspace-layout.js`: when resetting from focus mode, restore the original tools.hidden value, clear temporary focus state, and dispatch `studio:focus-change` inactive before applying defaults.
- Test in `tests/m0-dock-viewport.mjs`: assert reset returns the tool rail, both docks and measured grid columns.

## State and inspector verification
- Chrome and Edge at 800x650: `tests/m0-dock-viewport.mjs` 16/16 PASS each. Added tests for hide/show of the properties panel via menu, grid width reclamation/restoration, localStorage persistence, focus-mode reset.
- M0 browser acceptance: `tests/m0-acceptance-browser.mjs` 16/16 PASS. New coverage sends trusted-origin preview selection messages for no selection and two selected objects. Verified stale single-object controls are hidden and existing selection count context is retained.
- Existing single-selection state and multi-selection context were already supported; no duplicate inspector UI was added.

## Other regression evidence
- `node --test tests/*.test.mjs`: 222/222 PASS.
- `node scripts/build.mjs`: PASS.
- Chrome 800x650 `tests/blank-canvas-ui.mjs`: 11/11 PASS, including shapes, text, save and reopen.

## Outstanding M0 gates
- Human 5-task GUI/recording assessment, Firefox, 125% Windows system scale, inspector coverage for image/shape/component and detailed multi-select behavior, full docking geometry and subjective UI review remain NOT_RUN / BLOCKED.
- M1 NOT_STARTED. Keep PR Draft, do not merge to main.

## Rollback
Revert the changes on this branch, or close the Draft PR. No migrations or user project rewrites.
