# Webcraft M0 narrow-viewport engineering follow-up — 2026-11-17

## Scope and branch
- Base: `fix/blank-canvas-ui-refresh` (`5b8454f`).
- Development branch: `fix/m0-viewport-dock-20261117`; draft PR #4.
- Modified: `src/workspace-layout.css`; added `tests/m0-dock-viewport.mjs`.
- No M1 model, document data, serialization, or export changes; `main` untouched.

## Fix and review correction
- At browser viewport widths <=950px, cap dock columns relative to the viewport, retaining layout and splitter alignment.
- Independent review found the original `max(140px,min(...))` and `max(170px,min(...))` expressions **incorrectly reserved space for zero-width hidden docks and 40px icon strips**.
- Corrected to `min(var(--dock-left),max(140px,22vw))` and `min(var(--dock-right),max(170px,27vw))`; zero and icon-mode widths remain respected.
- No stored user width values are rewritten. CSS-only rollback: revert commits `37bd593` and `f8c1bf1`.

## Reproduced browser evidence (Windows, Node 24.22.3)
- `node --test tests/*.test.mjs`: 222/222 PASS.
- `node scripts/build.mjs`: PASS.
- Chrome at 800x650, `node tests/m0-dock-viewport.mjs`: 6/6 PASS; computed columns check default, focus canvas, restore, icon strip, return to tabs, and compact preset.
- Edge at 800x650, `node tests/m0-dock-viewport.mjs`: 6/6 PASS (same six states as Chrome).
- Chrome at 800x650, `node tests/blank-canvas-ui.mjs`: 11/11 PASS.
- Chrome, `node tests/m0-acceptance-browser.mjs`: 15/15 PASS; covers import, edit, undo/redo, save/reopen, backup, static export, multi-page and script-disabled fixture.

## Outstanding gates
- Firefox: BLOCKED (not found at known installation locations).
- Human 5-task evaluation, focus tracking and continuous screen recording: NOT_RUN.
- Full floating/docking drag paths, six inspector object states, subjective UI quality and all tool types: NOT_RUN.
- M1: NOT_STARTED.
- At very small browser widths, the minimum 180px canvas column may still create horizontal overflow; no mobile UX claim is made.

## Local Git caveat
Found Git in GitHub Desktop's bundled tools (`app-3.6.11/resources/app/git/cmd/git.exe`). Verified all three local file Git hashes matched the remote PR branch, safely saved a local pre-switch mirror in stash (`stash@{0}`), fetched the remote branch and switched the local checkout to `fix/m0-viewport-dock-20261117` at `ea8a4b8`. Git status was clean after the switch. Leave the safety stash in place until the PR is reviewed.
