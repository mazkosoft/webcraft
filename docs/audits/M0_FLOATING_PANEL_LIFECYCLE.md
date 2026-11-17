# Webcraft M0 — Multi-panel docking, float collapse and reopen regression

- Date: 2026-11-17
- Base: `fix/m0-image-hit-20261117` at `a2e1490`
- Branch: `fix/m0-floating-panels-20261117`
- Scope: automated M0 verification only, no production logic or project format changes.

## Test paths added
Enhanced `tests/m0-dock-viewport.mjs` beyond the previous 18 checks:

1. Move the properties inspector from right to bottom through its actual docking menu and confirm the panel is physically in the bottom dock.
2. Move layers to an independent floating window while properties remains bottom-docked; verify the floating panel is visible and has measurable dimensions.
3. Collapse the floating layers panel and verify it **visually shrinks to at most 36 CSS pixels** (observed 28px), not merely its CSS state class.
4. Close the document and resume the project; verify the layers panel is still floating and collapsed with a 28px actual height, and the properties panel remains bottom docked.
5. Re-expand layers and verify restored floating height ≥120px.
6. Enter and exit canvas focus mode, confirming both nondefault panel placements survive.
7. Restore default workspace and assert layers return left and properties right.

## Browser evidence
- Chrome, nominal 800×650 browser window: 23/23 checks PASS.
- Edge, nominal 800×650 browser window: 23/23 checks PASS.
- Chrome, CDP simulated 125% effective viewport (640×520 CSS px, deviceScaleFactor 1.25): 23/23 PASS.

## Conclusions and limits
The tested complex layouts persist across document reopen and focus-mode changes. Floating collapse truly shrinks the element; reopening preserves the collapsed measurement. No production defect confirmed in this pass, so the code for docking was not modified.

This is programmatic browser validation. It is not a substitute for Windows OS physical DPI tests, Firefox, user recording, drag interactions across all panel combinations, accessibility audits, or five-task independent usability acceptance.

Keep M0 open, PR Draft, M1 not started and main untouched.
