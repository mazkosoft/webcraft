# M4 / AT-13 — Pattern paint and local symbol reuse as safe, intact SVG resources

Date: 2026-11-20

Status: **Incremental automated evidence; AT-13 and M4 overall are not signed off.**

## User-facing behavior

- Smart SVG import now recognizes `<pattern>`, `<symbol>` and `<use>` as complex visual content. Rather than reducing the artwork to incomplete editable paths, the UI offers to preserve the original bytes as an SVG image layer, which can be moved, scaled, saved, reopened and published.
- Local SVG paint servers such as `fill="url(#metalTile)"` can reference patterns; patterns may contain repeated local symbols or inherit another pattern definition using `href="#otherPattern"`. SVG `patternUnits`, `patternContentUnits` and `patternTransform` attributes are retained. Both `href` and legacy `xlink:href` must be fragment-only local references.
- The inspector explicitly says the intact resource cannot be edited anchor by anchor. Explicit "SVG 转路径" displays a user-confirmable warning naming **图案填充** and **符号复用** among the effects that will be lost; cancel adds nothing.

## Security and compatibility

- `src/svg-preserve.js` extends the existing **positive SVG element/attribute whitelist** with `pattern`, `symbol`, `use` and their bounded pattern properties. URL and href checks continue rejecting network, data, script, CSS escapes, undeclared IDs, event handlers, animation, embedded image and unknown elements.
- A `use` is permitted only when pointing at a local drawable shape, group, SVG, symbol, another use or text object; not a filter/gradient/pattern or metadata element. A `pattern` href is permitted only to another local pattern, never to a symbol or external document. `use` nodes containing child SVG structures are rejected.
- To prevent browser crashes or hidden cyclic paint dependencies, the validator builds a dependency graph from all ID-bearing elements, their children, local href references and `url(#id)` paint references, and rejects both direct recursion and indirect cycles such as `pattern -> use -> symbol -> pattern`. The XML scanner still bounds source bytes, node count and nesting.
- The resource is not an independent pattern-editing UI or group component: internal symbols are **not** exposed as standalone editable Webcraft components. Unsupported local features remain fail-closed. The successful case is a static original-resource fidelity fallback, not universal Adobe Illustrator import parity.

## Automated verification

- Synthetic fixture: `tests/fixtures/m4/illustrator-pattern-symbol.svg` combines a linear gradient, symbol containing multiple shapes, repeating pattern with a local `xlink:href` use, inherited pattern via `xlink:href`, pattern transform, clipPath and an additional `href` use.
- Three new Node cases in `tests/svg-preserve.test.mjs` check positive source/project validation, 19 representative hostile or invalid local references, and acyclic vs cyclic pattern inheritance chains, including indirect descendant-symbol references.
- A new end-to-end case in `tests/blank-canvas-ui.mjs` uses a real browser and file picker, checks the image loads at the SVG's native dimensions, verifies the "not individually editable" inspector disclosure, saves/reopens, downloads a **strictly static, script-free** website ZIP and asserts the packaged SVG file is **byte-identical** to the source. It also rejects cyclic assets in-browser without modification and verifies cancelling explicit lossy path conversion leaves the existing project untouched.
- The fixture is a deliberately constructed Illustrator-style SVG, **not an actual Adobe Illustrator-exported artifact**. Exact render parity with Illustrator and other browser engines still requires genuine files and reference screenshots.

Full project test counts and final build outcome: `VALIDATION.md`.
