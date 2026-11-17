# Webcraft M0 — Keyboard dock splitter direction repair

- Date: 2026-11-17
- Base: `fix/m0-floating-panels-20261117` at `df754fe`
- Branch: `fix/m0-keyboard-splitters-20261117`
- Scope: keyboard accessibility and dock sizing only; no M1 document history/model changes.

## Confirmed defect
All three splitters previously adjusted their saved dock size with one generic arrow mapping: ArrowLeft/ArrowUp decremented width/height, ArrowRight/ArrowDown incremented it. For the **right** splitter this was backwards: pressing ArrowRight physically should move the divider right, shrinking the right dock. The existing handler instead increased its width from 338 to 348 pixels. For the **bottom** splitter ArrowUp should move the divider upward, increasing the bottom dock height, but previously decreased it.

A native Chrome keyboard regression was added *before* editing the production code; it failed with `348 !== 328` on right splitter ArrowRight.

## Fix
In `src/workspace-layout.js`, compute adjustment by splitter side and the corresponding axis:
- Left: ArrowRight increases left width 10px; ArrowLeft decreases left width 10px.
- Right: ArrowRight decreases right width 10px; ArrowLeft increases right width 10px.
- Bottom: ArrowUp increases bottom height 10px; ArrowDown decreases bottom height 10px.
- Ignore unrelated vertical arrows on horizontal splitters and unrelated horizontal arrows on the bottom splitter; do not prevent default for those unrelated keys.
- Keep existing stored size clamps, render, and localStorage persistence.

## Automated evidence
- Chrome nominal 800×650: dock/history/multi-panel/keyboard suite 30/30 PASS.
- Edge nominal 800×650: 30/30 PASS.
- Chrome emulated 125% effective viewport (640×520 CSS px, deviceScaleFactor 1.25): 30/30 PASS.
- Chrome blank canvas, shape and reopen 12/12 PASS.
- Chrome import/edit/undo/export/images/multi-page acceptance 18/18 PASS.
- Node unit and contract tests 222/222 PASS; production build PASS.
- Chrome standard viewport 30/30 PASS again after final axis-only shortcut refinement.

## Remaining gates
Firefox not installed at the common Windows locations. Real Windows DPI/zoom, user acceptance 5 tasks, continuous screen recording, and broader manual keyboard accessibility remain NOT_RUN. M0 not yet fully accepted, no main merge, M1 not started.
