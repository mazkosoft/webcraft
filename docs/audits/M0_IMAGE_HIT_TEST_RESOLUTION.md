# Webcraft M0 — Issue #8 iframe image hit-test resolution

Date: 2026-11-17
Branch: `fix/m0-image-hit-20261117`
Base: `fix/m0-scaled-workspace-20261117` / `38c427b`
Scope: test correctness, not a product selection algorithm change.

## Cause

Prior browser test computed click positions as `frame.getBoundingClientRect().left + img.getBoundingClientRect().left` (and similarly for Y). But the editor renders an internal 1440 × 900 iframe inside a scaled 679 × 424.375 bounding box, using `transform: matrix(0.471528, 0, 0, 0.471528, 0, 0)`. The internal `img.getBoundingClientRect()` coordinates are in the unscaled iframe CSS pixel space. Adding them directly to the host-frame screen coordinates misses the intended image.

Example from Chrome:
- Internal iframe: 1440 × 900 CSS px.
- Rendered iframe: 679 × 424.375 CSS px; horizontal scale ≈ 0.4715.
- Logo image center: (236, 99) iframe-local px.
- Correct screen center: (574 + 236×679/1440, 397 + 99×424.375/900) ≈ (685.28, 443.68) host viewport px.

Formula:
```js
const image = await frameEval("(() => { const r = document.querySelector('img.logo').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()");
const host = await evaluate("(() => { const r=document.querySelector('#source-frame').getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; })()");
const child = await frameEval("({w:innerWidth,h:innerHeight})");
const x = host.x + image.x * host.w / child.w;
const y = host.y + image.y * host.h / child.h;
```

## Verified
- Chrome: browser-native CDP click directly on fixture FIX-B `img.logo` selects `站点标志` and enables image-specific inspector. Clicking the image in the layer tree also selects the same image.
- Chrome: a second direct scaled-frame click on `img.cover` selects `几何装饰` with image-specific inspector.
- Edge: same complete fixture flow, including both direct image selections, PASS.
- Complete M0 acceptance flow: Chrome 18/18, Edge 18/18.
- No evidence of a production canvas hit-test defect in these two sample objects. Do not change `src/dom-canvas.js` on the basis of the earlier incorrect coordinate test.

## Limitations
This validates transformed iframe hit testing for the FIX-B logo and cover images in automated Chromium browsers. It does not establish that every nested image, zoom/pan combination, touch input or manual UX workflow has passed. Remaining physical Windows scaling, Firefox, and independent human usability tasks are still not run.

## Rollback
Revert this test/report commit or close its Draft PR. No production changes or data format changes.
