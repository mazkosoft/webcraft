# Webcraft M0 — Native keyboard and dock restoration (2026-11-17)

## Branch and scope
- Base: `fix/m0-dock-escape-20261117` at `0571be5`.
- Working branch: `fix/m0-keyboard-focus-20261117`.
- No M1 data model, stable-ID, history journal, import/export schema, or `main` changes.

## Reproduced defect
- Prior test generated a synthetic `document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}))`. That path passed, but a native Chromium CDP `Input.dispatchKeyEvent` while dragging a left panel still failed: the panel remained floating after Escape and pointer release.
- Instrumentation confirmed the native `keydown` reached `window` but was consumed before `document`; dragging the tab also removed the focused tab from the DOM.
- The prior synthetic-only passing result was therefore insufficient evidence of physical Escape correctness.

## Surgical fix
- `src/workspace-layout.js`: during panel drag, keep focus inside the editor's workspace container even when the dragged tab disappears from the active tab list; intercept active drag Escape in the window capture phase before other shortcuts or editor handlers; also subscribe to the owning dialog's `cancel` event as an alternate route. All listeners are cleaned up on workspace destroy.
- `tests/m0-dock-viewport.mjs`: use native Chromium keyboard events for both history close and panel cancel; verify normal drag-to-float + mouse release still commits, and the floating panel can dock back to the left. Remove temporary diagnostic logging.
- No persistence format or project data changes.

## Windows verification
- Chrome at 800x650: dock/history browser checks 12/12 PASS (including native Escape while dragging).
- Edge at 800x650: dock/history browser checks 12/12 PASS.
- Node v24.22.3: 222/222 unit and contract tests PASS; `node scripts/build.mjs` PASS.
- Chrome at 800x650: blank canvas and save/reopen 11/11 PASS.
- Chrome: M0 import, property changes, undo/redo, backup roundtrip, multi-page and export 15/15 PASS.
- An initial blank-canvas retry hung on an older preview session; a serial retry on fresh server port 43149 passed. Do not count the stalled run as a pass.

## Remaining gates
- Actual human keyboard and 125% OS scaling, continuous full-session recording, exhaustive multi-panel float/dock geometry and all inspector object states: NOT_RUN.
- Firefox: BLOCKED (browser not installed in checked locations).
- Human UX baseline tasks from `docs/audits/M0_HUMAN_UX_CHECKLIST.md`: NOT_RUN.
- M1: NOT_STARTED.

## Rollback
Revert the code/test changes in this branch or close its Draft PR. Prior PR #5 stays as the base. `main` remains unchanged.
