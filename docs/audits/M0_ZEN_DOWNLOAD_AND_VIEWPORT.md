# Webcraft M0 — Zen ZIP download to disk and compact viewport acceptance

- Date: 2026-11-17
- Base branch: `test/m0-zen-import-edit-20261117`, commit `f4e652c`
- Test branch: `test/m0-zen-download-zoom-20261117`
- Browser: Zen 1.24.1b / Firefox Gecko 159 on Windows, **isolated headless profile**
- Scope: add tests to the Marionette harness and this audit report; **no production code changes**
- Result: **23/23 PASS** when both optional regression flags are enabled.

## Verified additions to the existing 20 checks

### 21. Real ZIP download on Windows

The previous test only verified the `application/zip` Blob. The new opt-in `WEBCRAFT_ZEN_DOWNLOAD_DIR` path enables end-to-end download validation:

1. Snapshot any existing ZIP files and their modification times in the designated isolated test directory; do not remove preexisting files.
2. Trigger Webcraft's existing **strict static ZIP** export flow in Zen. Intercept `URL.createObjectURL` only to retain and hash the **actual** export Blob; Webcraft still triggers the original anchor download.
3. Poll the test directory for a newly created/modified `site-b-edited*.zip`.
4. Compare its byte length and SHA-256 digest to the browser's original Blob. A stale file or mismatched digest must fail.

Observed:
- ZIP size: **5,637 bytes**.
- Browser SHA-256: `c48f6d2ccb7586f28cdc1357b6a0fccbd1b8fb7156551c32b8128840d0195d96`.
- Actual downloaded ZIP SHA-256: identical.
- ZIP verified using `System.IO.Compression.ZipFile` on Windows, with **seven readable entries**:
  `index.html`, `about.html`, `works.html`, `style.css`, `assets/logo.svg`, `assets/preview.svg`, and `homepage-studio-export-report.json`.
- Download destination is `%TEMP%\webcraft-zen-m0-download-files`, **not** the user's ordinary Downloads folder.
- Zen's repeated download behavior safely appended `(1)`, `(2)`, etc. to the filename; the test accepts that and verifies fresh timestamps and hashes.

### 22–23. Constrained Gecko content viewport

The `WEBCRAFT_ZEN_COMPACT_VIEWPORT=1` flag uses Gecko's native `WebDriver:SetWindowRect` to test a genuine smaller browser viewport. The harness explicitly establishes a standard 1280×800 *outer window* first, then resizes to an 832×537 *outer window*, and restores the large window in `finally`.

Observed *inner content viewports*:
- Standard: **1086 × 783 CSS px**
- Compact: **638 × 520 CSS px**
- `devicePixelRatio=1` in both configurations: this is a **narrow viewport test, not Windows 125% DPI scaling**.
- The Webcraft iframe still has **216 CSS px** visible width under compact layout, all 12 editor tools remain discoverable, and Window menu remains available.
- Using **native Gecko WebDriver keyboard actions**, `ArrowRight` on the right splitter still decreases its stored dock width by 10px.
- The browser is returned to the large window size after the test, and the restored viewport is checked.

## Security and test environment

The test uses a separate Zen profile and an isolated download path; the user's regular browser profile, bookmarks and download settings are unaffected.

Zen's headless mode did not change `devicePixelRatio` in response to native automated `Ctrl + +` attempts. The privileged Marionette `chrome` context also requires the environment variable `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`, which was **not enabled** for safety. Instead the test uses standard unprivileged WebDriver window resizing. These behaviors are **automation limitations**, not confirmed Webcraft defects.

Zen native OS folder picker testing remains blocked via `WebDriver:ElementSendKeys` on a directory path, as documented in `M0_ZEN_GECKO_EXTENDED.md`; the multi-page import logic was tested with a fixture-backed `FileList` preserving `webkitRelativePath`.

## Repeatable setup

Start a separate Zen process with the following `user.js` preferences in a fresh test profile (example PowerShell; keep the profile separate from your normal Zen installation):

```powershell
$profile = Join-Path $env:TEMP 'webcraft-zen-m0-download-profile'
$downloads = Join-Path $env:TEMP 'webcraft-zen-m0-download-files'
New-Item -ItemType Directory -Force -Path $profile,$downloads | Out-Null
$escaped = $downloads.Replace('\', '\\')
@(
  'user_pref("marionette.port", 29301);'
  'user_pref("marionette.enabled", true);'
  'user_pref("browser.download.folderList", 2);'
  ('user_pref("browser.download.dir", "' + $escaped + '");')
  'user_pref("browser.download.useDownloadDir", true);'
  'user_pref("browser.helperApps.neverAsk.saveToDisk", "application/zip,application/octet-stream");'
) | Set-Content -Path (Join-Path $profile 'user.js') -Encoding ASCII
$env:MOZ_MARIONETTE = '1'
& 'M:\zen\zen.exe' --headless --no-remote --marionette --profile $profile 'http://127.0.0.1:43155'
```

Start Webcraft using `$env:PORT='43155'; node scripts/server.mjs` from the project root in another terminal.

Then, from `M:\git clone\webcraft`, run:

```powershell
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43155'
$env:WEBCRAFT_ZEN_PORT='29301'
$env:WEBCRAFT_ZEN_DOWNLOAD_DIR=Join-Path $env:TEMP 'webcraft-zen-m0-download-files'
$env:WEBCRAFT_ZEN_COMPACT_VIEWPORT='1'
node tests/m0-zen-gecko.mjs
```

The base 20 checks remain runnable without optional env flags, giving 20/20 when successful; the two flags enable three additional checks (21/21 for download only, 22/22 for compact only, 23/23 for both).

## Remaining M0 gates

- Physical Windows OS 125% display scaling, including interaction across real monitor DPI changes: **NOT_RUN**
- Manual Zen file/folder chooser and five-task designer UX with continuous screen recording: **NOT_RUN**
- Official standalone Firefox build, cross-browser accessibility and visual quality review: **NOT_RUN**
- Main remains untouched. M0 not finally accepted, M1 NOT_STARTED. Draft PR only.
