# Webcraft M0 — BUG-M0-02 / BUG-M0-03 follow-up (2026-11-17)

## Baseline and scope
- Base: `fix/m0-viewport-dock-20261117` at `112f8c1`; changes on `fix/m0-dock-escape-20261117`.
- UX-02 / AT-06: dragging a dock tab to float and pressing Esc left it floating, rather than restoring its original dock.
- History menu: after opening `#source-history`, there was no clearly visible close action; its history list was positioned separately from the checkpoint actions.
- This task does not change document models, serialization, undo/redo journal, project data, exported sites, or main.

## Implementation
- `src/workspace-layout.js`: keep the original panel state, active tabs and icon-open state for a drag; Esc restores the original placement and removes drop-target feedback, releasing pointer capture. Pointer cancel also rolls back; normal pointer release still commits the drop.
- `src/source-ui.js`: group history list and checkpoint actions in one bounded popover with explicit close button. The history menu closes on Escape or outside pointer press without closing the editor, changing history or saving user data.
- `src/studio-shell.css` and `src/css-artboard.css`: position the entire popover consistently instead of positioning only the `ol` list.
- `tests/m0-dock-viewport.mjs`: test history close, Escape, outside press and dock drag cancel in addition to the six existing dock width/state checks.

## Reproduced and verified
- Before fix, Chrome dock drag + Escape: FAIL; panel remained in `float`.
- After fix, Chrome 800×650: 10/10 PASS (real CDP pointer drag; synthetic document Escape to explicitly exercise editor-owned cancel handling).
- After fix, Edge 800×650: 10/10 PASS.
- Chrome fresh isolated test server `43147`, `blank-canvas-ui.mjs`: 11/11 PASS; `m0-acceptance-browser.mjs`: 15/15 PASS.
- Windows Node v24.22.3: 222/222 unit and contract tests PASS; build PASS.
- Parallel Chrome test attempts on an older preview server hit iframe timeouts; these are recorded as test-environment failures, and do not count as passes. Serial rerun on clean server succeeded.

## Remaining acceptance
- Native physical keyboard focus/real user Escape behavior (including iframe focus), full pointer docking targets, responsive visual review, inspector per-object states and continuous video: NOT_RUN.
- Firefox: BLOCKED (not found on this device).
- M1: NOT_STARTED. No merge to main.

## Rollback
Revert the commits in this branch, or close the associated draft PR. Existing M0 viewport branch and all project/backup formats are unchanged.
