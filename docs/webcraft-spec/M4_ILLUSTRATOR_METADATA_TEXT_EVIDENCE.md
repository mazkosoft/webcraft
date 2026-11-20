# M4 / AT-13 — Illustrator SVG typography, metadata and namespace compatibility

Date: 2026-11-20

Status: **Automated incremental evidence only; NOT full AT-13 acceptance.**

## What was added

- `src/safe-svg-xml.js`: the Node/browser shared fail-closed XML reader now resolves selected static namespace prefixes and allows strictly checked Adobe SVG Viewer namespace declarations and RDF/DC/CC/XMP metadata. Text and tspan text nodes, locally referenced textPath, and well-formed CSS CDATA inside SVG style nodes are parsed without discarding source bytes.
- `src/svg-preserve.js`: supports SVG `text`, `tspan`, `textPath`, and constrained non-rendering metadata. Recognizes character styling (font family, weight, style, spacing, baseline, anchor) as paint-only static properties. Detects missing or non-path textPath targets; unsafe script, animation, embedded media, foreignObject, unrecognized element/namespace, unknown metadata, external URI and arbitrary CSS remain rejected. Physical width/height units (mm/cm/in/pt/pc/q) are converted to CSS pixels for image placement; the SVG bytes are never rewritten.
- `src/dom-workspace.js`: automatic import now treats metadata and SVG text as non-convertible content, preserving it as one **image resource** instead of silently converting only geometry to editable vector paths. Explicit lossy conversion always presents a warning mentioning text and metadata, even if the legacy path importer reports no loss.

**Editable meaning:** The imported resource can move, resize and publish, but internal text/tspan is not mapped to a separately editable Webcraft text layer; original fonts must be available to the rendering browser for exact glyph appearance. Text may render differently from Illustrator even though source bytes remain unchanged.

## Evidence

- Fixture `tests/fixtures/m4/illustrator-typography-metadata.svg`: **synthetic** Adobe export-shaped SVG with `xmlns:a`, `xmlns:xlink`, RDF/DC/CC metadata, CDATA stylesheet, bilingual text, nested `tspan`, a local textPath, physical mm sizes and a clip/gradient. It was constructed for automated regression; it is **not a file actually exported by Adobe Illustrator**.
- `tests/svg-preserve.test.mjs`: three additional positive/negative cases covering Node-side and project validation, metadata safe allowlists, text and XML entities, unsupported prefixes, externally referenced text paths, deceptive CSS, and CDATA injection.
- `tests/blank-canvas-ui.mjs`: new real-browser case checks the SVG loads as a native image with correct dimensions and the non-editable disclosure, survives save/reopen, exports a runtime-free static ZIP with the image asset **byte-identical**, and rejects explicit lossy conversion when canceled with no document mutation.
- Existing AT-13 complex filter/clip/mask tests remain part of full regression, including Undo/Redo and project preview-server compatibility.

## Explicit limitations

The whitelist supports only a constrained subset of metadata vocabulary, not unrestricted XMP or embedded Illustrator-private editability data. It still rejects DTD/entity packs, unknown namespaces, linked/embedded images, animated SVG and unsafe external resources rather than claiming universal preservation. Full AT-13 must be evaluated on **genuine Adobe Illustrator export files**, with typefaces, font outlines and raster-like effects inspected in Chrome/Edge and ideally Safari against known reference renders. M4 and AT-13 are not signed off.

Public references informing fixture structure: Adobe Illustrator SVG save/export guidance and Adobe community samples showing text/tspan and the AdobeSVGViewerExtensions namespace.
