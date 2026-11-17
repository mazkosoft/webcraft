# Webcraft M0 — Scaled viewport, layout persistence and type-specific inspector evidence

- Date: 2026-11-17
- Base branch: `fix/m0-panel-inspector-20261117` at `243c474`
- Test branch: `fix/m0-scaled-workspace-20261117`
- Status: **automated checks PASS; human/OS scaling gates NOT_RUN**

## Scope
Test and documentation only. No production code, object model, project format, project data, migration, or main branch changes.

## Added automated coverage
- `tests/m0-dock-viewport.mjs`: `WEBCRAFT_SCALED_VIEWPORT=1` runs Chromium CDP `Emulation.setDeviceMetricsOverride` at 640 × 520 CSS pixels and deviceScaleFactor 1.25 to approximate the effective viewport of an 800 × 650 physical display under 125% scaling. This is **not** a claim that Windows OS DPI scaling was tested.
- Assert history close, native Escape drag rollback, normal float/dock return, icon-strip, compact preset, workspace reset, and left/right width restoration at the simulated scale.
- Hide properties through Window menu; close the document; resume in the same browser profile; verify the properties dock stays hidden, its checkbox stays unchecked, and reopening it restores its width. Covers lifecycle and localStorage persistence, not just same-session state.
- `tests/blank-canvas-ui.mjs`: create an ellipse then verify the type-specific `#shape-properties` is visible and polygon side count / linked-corner inputs are hidden for an ellipse.
- `tests/m0-acceptance-browser.mjs`: import fixture FIX-B; use the actual layer tree button for the logo image; verify `#source-image-row` becomes visible and the image inspector is enabled. Retains the attempted direct canvas click's selected label in the test's evidence output without considering it proof of direct image picking.

## Verified outcomes
- Chrome ordinary compact viewport (800×650 window): dock 18/18 PASS.
- Chrome simulated 125% effective viewport (640×520 CSS px, deviceScaleFactor 1.25): dock 18/18 PASS.
- Edge simulated 125% effective viewport: dock 18/18 PASS.
- Chrome fixture-based M0 browser acceptance: 17/17 PASS.
- Chrome blank-canvas and shape inspector: 12/12 PASS.
- Node unit and contract tests: 222/222 PASS.
- `node scripts/build.mjs`: PASS.

## Open investigation — image click vs. layer selection
On fixture FIX-B, an attempted CDP mouse click calculated from the preview iframe + `img.logo` rectangles displayed `div` in the selection label, while the layer tree contained an independent `img [站点标志]` and selecting that button successfully revealed image-specific controls. A similar attempt on `img.cover` did not select the image. This is **not yet classified as a confirmed production defect**, because the test's coordinate mapping could be affected by viewport scaling / preview transforms, selection hierarchy, or pointer overlays. Investigate with verified frame-to-screen coordinate mapping, capture actual pointer event target, and compare normal click, Ctrl/direct selection and layer-tree selection before modifying canvas hit-testing.

## Gates still open
- Physical Windows 125% scaling, actual browser zoom, real user high-frequency operation / continuous screen recording, complete float/dock combinations, full inspector object matrix, and Firefox.
- Human usability checklist (five independent tasks): NOT_RUN.
- Main branch unchanged; M1 NOT_STARTED.

## Rollback
This branch only adds tests and an audit report; close its Draft PR to omit the additional coverage.
