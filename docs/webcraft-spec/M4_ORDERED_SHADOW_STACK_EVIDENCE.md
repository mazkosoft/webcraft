# M4-02: Ordered editable SVG multi-shadow effect stack

Date: 2026-11-20

**Incremental result:** New SVG shadow effect-stack editor, not full M4-02 or AT-07/AT-13 sign-off.

## User-facing feature

Select an editable SVG shape, switch the Inspector to **外观**, expand **图层效果**, and use **多重投影 · 从上到下叠加**. A vector can hold up to **8 independent shadow effects**, each with X/Y offset (px), blur radius (px), and HEX/RGB/RGBA color. **添加投影**, per-layer **↑/↓** and **删除** actions change the ordered effect stack as ordinary, undoable Webcraft edits.

Effects are represented by standard browser-native CSS `filter: drop-shadow(...) drop-shadow(...)`. There is no editor-private runtime representation or rasterization. The original vector shape, anchor/path coordinates, layer placement, text layout, opacity, gradient strokes and any independent blend mode remain unchanged. Existing single-shadow CSS filters are parsed into one editable effect. Copies, named style presets and canvas appearance sampling already transfer filter CSS and can carry the entire stack to compatible shapes. Reordering effects matters: CSS sequentially applies one drop-shadow effect after another.

The UI is intentionally limited to **editor-owned editable vector layers**; standard HTML elements continue using their existing `box-shadow` control. If a vector already uses **non-shadow filter functions** (`blur(...)`, `url(...)`, etc.), the shadow stack is read-only, with an explanation, rather than replacing or silently dropping those effects. Advanced CSS editing remains separate. Importing complex Illustrator SVG as a preserved image remains unaffected. Limit of 8 and numeric bounds prevent pathological CSS and accidental performance regressions. Failed edits do not commit patches.

## Code and safety

- `src/shadow-stack.js`: independent pure parser, immutable edit operations and serializer for ordered drop-shadow filters. Handles nested RGB(A) argument parentheses, either color-first computed filter representation or color-last author syntax, negative X/Y offsets and multi-effect CSS. Rejects malformed CSS, unsupported mixed filters, oversize stacks, forbidden colors, unsafe values and invalid indices.
- `src/appearance-panel.js`: dedicated scoped shadow stack UI within the existing visual appearance Inspector. Actions reuse the standard `set(css)` path, which calls project validation and `updatePatches` for one undoable history entry each. Invalid values are marked without destructive changes. Existing single-shadow dropdown remains available for HTML; SVG owners use the ordered stack instead.
- `src/design-workflow.css`: neutral compact stacked controls, keyboard-focusable fields and per-effect row actions.
- No changes to `src/source-project.js` schema or static export runtime are required: the stack is native CSS and passes existing project validation.

## Automated checks

- `tests/shadow-stack.test.mjs` (4 tests): RGBA + computed-color parsing, serialization, add/reorder/edit/remove immutable transactions, rejection of invalid colors, dangerous or mixed filter functions, bounds/max-layer protection, and style clipboard transfer between independent editable vector shapes.
- `tests/blank-canvas-ui.mjs`: new real Chrome/Edge test. Creates a vector, adds two shadows via real mouse events, changes second color, X and blur, reorders them, checks the **actual computed CSS filter**, Undo/Redo, rejects invalid blur without visual mutation, deletes a layer and undoes the deletion, confirms source path geometry stays intact, saves/reopens, copies the whole effect stack to another vector, tests undo/redo of that paste without geometry loss, and exports a script-free **strict static HTML/CSS ZIP** containing both effects on both objects. Evidence screenshot: `test-results/ui-blank-canvas/<browser>/m4-ordered-svg-shadow-stack.png`.
- Existing layout, crop, SVG import/export, styles, and resource-safety suites are run in full regression; totals recorded in `VALIDATION.md`.

## Remaining gaps

This does **not** implement multiple independently edited vector fill/stroke layers, true Illustrator appearance stack compositing/isolated group effects, per-shadow spread (not supported by SVG CSS `drop-shadow`), or editable complex mixed CSS filter pipelines. Webcraft's M4-02 and AT-07 remain partial. The resulting CSS is standards-based but filter rendering may vary subtly by browser.
