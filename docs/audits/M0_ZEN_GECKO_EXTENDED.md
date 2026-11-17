# Webcraft M0 — Zen Gecko extended edit, layout and multi-page export acceptance

- Date: 2026-11-17
- Base: `test/m0-zen-gecko-20261117` at `c4551da`
- Branch: `test/m0-zen-import-edit-20261117`
- Browser: user's installed Zen 1.24.1b / Gecko 159 on Windows
- Mode: isolated headless Zen profile, native Marionette protocol 3
- Scope: browser regression tests and audit only; no production code or project data-format changes

## Automated verification: 20/20 assertion groups PASS

`tests/m0-zen-gecko.mjs` uses native Gecko WebDriver commands where supported.

1. Load Webcraft project home.
2. Create blank project and enter working editor with preview and tools.
3. Draw an actual shape with `WebDriver:PerformActions` mouse actions; verify a selected layer exists.
4. Hide inspector through the Window menu; verify right dock releases physical width.
5. Restore inspector; verify physical width and checkbox state.
6. Save, close and reopen the drawn rectangle; confirm layer remains.
7. Import FIX-A `index.html` using Gecko `WebDriver:ElementSendKeys` to a real HTML file input.
8. Switch WebDriver context to the preview iframe and inspect the imported `h1`.
9. Select imported `h1` from the actual layer tree; verify property text.
10. Edit title in property inspector and verify actual iframe DOM reflects the change.
11. Undo and redo; verify iframe DOM matches original / revised title.
12. Save, close and resume; verify the edited title survives.
13. Send **native** Gecko ArrowRight to right splitter; check persisted right width decreases 10px.
14. Send **native** Gecko ArrowUp to bottom splitter; check persisted height increases 10px.
15. Dock properties bottom, float layers, collapse layers; verify the floating window actually shrinks to 28px.
16. Close and resume; verify bottom/float locations and collapsed geometry persist.
17. Reset workspace; verify layers left and properties right.
18. Import FIX-B directory files with an injected `FileList` built from **real** fixture bytes, preserving `site-b/...` relative paths. Verify 3 HTML pages; both relative SVG image resources load successfully.
19. Switch project entry to `about.html` and verify the Gecko iframe title and heading.
20. Trigger actual Webcraft strict-static ZIP generation in Zen; intercept only the generated `application/zip` Blob to inspect its bytes. Confirm ZIP signature `PK\x03\x04`, file size 5637 bytes, and filenames `index.html`, `about.html`, `works.html`, `assets/logo.svg`, and `assets/preview.svg`.

## Key limitation: Gecko WebDriver directory upload

`WebDriver:ElementSendKeys` with the real absolute folder path `tests/fixtures/m0/site-b` returns `invalid argument: File not found` from Marionette. This is a **WebDriver automation limitation**; the user's manual Zen folder chooser has **not** been tested or shown defective.

To exercise Webcraft's actual `folder.onchange` import handler instead, the test reads the six fixture files, reconstructs `File` objects in the Gecko browser with their original bytes and `webkitRelativePath`, populates a `DataTransfer.files` list, and dispatches `change`. This covers Gecko File APIs, relative path parsing, multi-page project import, resources and page navigation. It does not validate the OS native folder chooser.

The strict static ZIP is the application's real ZIP Blob, not a mock. Its ZIP signature, size and file entries were checked, but download completion to a physical disk path was **not** verified.

## Reproduction

Start the isolated Zen Marionette browser and the Webcraft local server using the commands in `docs/audits/M0_ZEN_GECKO_SMOKE.md`, then run:

```powershell
Set-Location 'M:\git clone\webcraft'
$env:WEBCRAFT_TEST_URL = 'http://127.0.0.1:43155'
$env:WEBCRAFT_ZEN_PORT = '29300'
node tests/m0-zen-gecko.mjs
```

This suite only requires Node built-in libraries. It runs against the local web server; it does not access the user's everyday Zen profile.

## M0 acceptance status

The Zen 20/20 browser suite extends, but does not replace, Chrome/Edge coverage. Official Firefox release, physical Windows DPI 125%, true Zen folder chooser use, successful download to disk, comprehensive visual/accessibility checks, and five-task independent user testing with screen recording remain **NOT_RUN**. Do not mark M0 complete or start M1. Keep PR Draft and main unchanged.
