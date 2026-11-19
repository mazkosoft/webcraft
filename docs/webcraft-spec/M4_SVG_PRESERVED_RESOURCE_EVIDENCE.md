# M4 / AT-13 — Complex SVG lossless-resource fallback

Date: 2026-11-20

Status: **Implemented and automated incremental acceptance. AT-13 overall NOT signed off.**

## Scope

When a user imports an SVG from the editor toolbar:

- **Smart SVG** (`#dom-svg`) converts uncomplicated supported SVG paths to the editable Webcraft vector model. If SVG has unsupported effects or complex clip/mask/filter geometry, it offers to **preserve the original file unchanged** as a single SVG image resource. The confirmation explicitly identifies the tradeoff: move, scale, save and export are available, but individual paths and anchor points are not.
- **Explicit convert to paths** (`#dom-svg-paths`) invokes the existing path parser with a clear lossy-conversion warning. Cancel performs no graph modification. Accept creates only supported editable path contents; unsupported artwork effects are discarded *only after the user confirms*.
- A selected intact SVG image has a dedicated disclosure in the inspector (`.preserved-svg-notice`) and does **not** incorrectly expose the path editor. The canvas retains its real SVG rendering by referencing a self-contained SVG image, rather than rasterizing to PNG or manipulating malformed path data.

## Validation and defensive model boundary

- New `src/safe-svg-xml.js`: deliberately small fail-closed XML scanner shared by Node and browsers. It verifies one SVG root and namespace, XML tag matching, attribute syntax/uniqueness, XML entities, safe nesting/count/length limits, and prevents DTD, CDATA, processing instructions and foreign-namespaced elements.
- New `src/svg-preserve.js`: positive SVG element/attribute/CSS-drawing whitelist, including local gradients, clipPath, mask and supported SVG filter primitives. Rejects scripts, event handlers, foreignObject, animation, external links/paints, remote CSS, unsafe style URL, feImage, broken references, and unsupported markup. Browser DOMParser is an additional validation gate; Node uses the same strict XML scanner without relying on DOMParser.
- `src/source-project.js` validates every *referenced* editor-owned SVG image (`assets/studio-<UUID>.svg`) during project verification. A fake project file cannot bypass the SVG safety boundary. File bytes are cached per unchanged object for repeated validations; changed file data is revalidated.
- `src/static-added-export.js` allows eligible internally owned SVG image resources to participate in strictly static-native image publication, provided they are present in the project resource set. It does not allow unknown arbitrary SVG image paths to be silently promoted.
- `src/dom-effects.js` now synchronizes intrinsic dimensions for reused editor-owned image/vector/text DOM nodes. On Undo/Redo the base width/height must not remain stale after a former design.width override has been removed.

**Important:** The intact resource fallback never claims editable anchors. Unsupported exotic Illustrator constructs/metadata are still rejected or must use a user-authorized lossy path option. SVG rendering may differ between browser engines for very complex filters. This is not general-purpose Illustrator import parity.

## Evidence

Fixtures and tests:

- `tests/fixtures/m4/illustrator-full-effects.svg`: synthetic Illustrator-style combination of a local linear gradient, clipPath, mask, Gaussian blur, offset, stylesheet, XML declaration and comment. The file is retained **byte-identically** after smart import and static website ZIP export.
- `tests/svg-preserve.test.mjs`: three Node tests on positive preservation and project verification, 18 representative executable/external/XML-entity evasions, and malformed XML rejection. Specifically covers the earlier bug where Node preview service had no DOMParser and Undo could not reload a complex SVG project.
- `tests/blank-canvas-ui.mjs`: real Chrome and Edge acceptance covers smart import into non-editable intact SVG image; original dimensions and SVG data URL; resize → Undo → Redo; Save → close → reopen; editor inspector disclosure; script-free strictly static website ZIP containing the original SVG resource and a native `<img>`; reimported SVG content confirmed via binary equality. Separate test rejects script/external/active SVG and forged project records, verifies zero modification when canceled, and verifies explicit lossy path conversion with no filter/mask/clip artifacts.
- Revised pre-existing SVG-warning test now checks **both cancelable choices** instead of expecting the obsolete default lossy-only warning.

Full regression logs in `VALIDATION.md`.

## Remaining gaps

- Real Adobe Illustrator SVG exports and substantial samples spanning filters, nested clips/masks, paint servers, fonts, and namespace metadata have **not** been provided/verified.
- Untrusted unsupported elements (e.g. `foreignObject`, animation, external `image`, image-based SVG filters) intentionally fail closed rather than pretending to preserve them.
- This adds a non-destructive *resource mode*, not complete editing or conversion of all individual Illustrator components.
- M4/AT-13, M4 overall, and M7 remain **not signed off**.
