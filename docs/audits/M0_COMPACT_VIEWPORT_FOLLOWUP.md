# M0 compact viewport follow-up — 2026-11-17

- Base: `fix/blank-canvas-ui-refresh` (`5b8454f`).
- Branch: `fix/m0-viewport-dock-20261117`.
- Scope: `src/workspace-layout.css`; only browser widths up to 950px.
- Change: limit the two dock columns to viewport-relative widths, retain minimum usable widths, and align splitter hit targets with the effective widths. Saved dock settings and all editor/document models are unchanged.
- Rollback: revert commit `37bd593` or delete this scoped media rule.

## Independent rerun on Windows / Node.js v24.22.3
- Before change: unit tests 222/222 PASS; build PASS; Chromium 1440x900 blank-canvas 11/11 PASS; Chromium M0 acceptance 15/15 PASS; Chromium 800x650 blank-canvas 11/11 PASS.
- After change: build PASS; Chromium 800x650 blank-canvas 11/11 PASS.
- These browser checks verify interactions and save/reopen, **not** quantitative screenshot comparison or human usability.
- Firefox: BLOCKED (not found in standard installation locations).
- Five human UX tasks and continuous video: NOT_RUN.
- Full floating/docking workflow and all inspector states: NOT_RUN.
- M1: NOT_STARTED.

## Local checkout caveat
Remote Windows PowerShell cannot locate `git.exe`, so the local working directory contains the same CSS edit while its `.git/HEAD` still names `fix/blank-canvas-ui-refresh`. The authoritative reviewed commit is on the separate GitHub branch. Do not switch local branches or reset changes until Git is available and local status has been inspected. No changes were made to main.
