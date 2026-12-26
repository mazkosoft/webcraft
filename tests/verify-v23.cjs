'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

const pwCandidates = [
  'M:\\WC-Development\\browser-tools\\node_modules\\playwright',
  path.join(__dirname, '..', 'node_modules', 'playwright'),
  'playwright'
];
let playwright = null;
for (const c of pwCandidates) {
  try { playwright = require(c); break; } catch {}
}
if (!playwright) { console.error('Playwright not found'); process.exit(1); }

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = process.env.V23_OUT_DIR || path.join(ROOT, 'tests', 'out-v23');
fs.mkdirSync(OUT_DIR, { recursive: true });

function startStaticDirServer(dir) {
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' };
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(dir, rel);
      if (!full.startsWith(path.resolve(dir)) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not Found'); return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

async function runSuite(channel, appUrl, captureShots) {
  console.log(`\n=== Running v2.3.0 Editable CSS Kits, Embed Studio, UI/UX & Native Retro Layers Suite on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);

  const pageErrors = [], consoleErrors = [], externalReqs = [];
  page.on('pageerror', e => { console.error('  [PAGEERROR]', e.message); pageErrors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error') { console.error('  [CONSOLE_ERR]', m.text()); consoleErrors.push(m.text()); } });
  page.on('request', req => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) externalReqs.push(u);
  });

  const snap = async (name) => {
    if (!captureShots) return;
    await page.screenshot({ path: path.join(OUT_DIR, name) });
    console.log(`  [screenshot] ${name}`);
  };

  try {
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-a="sample:5"]');

    // 1. Open WIN7 PORTAL (sample:5) — verify native layered architecture!
    await page.locator('[data-a="sample:5"]').click();
    await page.waitForSelector('#board.wc-kit-7');
    await page.waitForTimeout(300);

    const w7Native = await page.evaluate(() => {
      const ls = pg().layers;
      const texts = ls.filter(o => o.kind === 'text').length;
      const frames = ls.filter(o => o.kind === 'frame').length;
      const embeds = ls.filter(o => o.kind === 'embed').length;
      const hasScrollList = !!ls.find(o => o.id.startsWith('w7-alist-') && o.scrollBox === 'y');
      return { total: ls.length, texts, frames, embeds, hasScrollList };
    });
    console.log('  [WIN7 Layer Breakdown]', JSON.stringify(w7Native));
    assert(w7Native.texts >= 24 && w7Native.frames >= 14 && w7Native.hasScrollList, 'WIN7 is now deeply native-layered: ' + JSON.stringify(w7Native));

    // 2. Open upgraded CSS Studio dialog (6 symmetric cards with live mini previews + Edit CSS buttons!)
    await page.locator('.top [data-a="openCssStudio"]').click();
    await page.waitForSelector('.cssStudioShell .cssKitCard');
    await page.waitForTimeout(200);
    const cssStudioAudit = await page.evaluate(() => ({
      cardCount: document.querySelectorAll('.cssStudioShell [data-css-pane="kits"] .cssKitCard').length,
      previewCount: document.querySelectorAll('.cssStudioShell [data-css-pane="kits"] .cssKitPreview .kitMini').length,
      editBtnCount: document.querySelectorAll('.cssStudioShell [data-css-pane="kits"] [data-css-edit-kit]').length
    }));
    assert(cssStudioAudit.cardCount === 6 && cssStudioAudit.previewCount === 6 && cssStudioAudit.editBtnCount === 5,
      'CSS Studio shows symmetric 6-card grid with visual previews & 5 Edit CSS buttons: ' + JSON.stringify(cssStudioAudit));
    await snap('01-css-studio-6cards-visual-previews.png');

    // 3. Click "编辑 CSS" on 7.css -> opens Code Workbench directly on kit:7 with full scaled preview & real CSS!
    await page.locator('.cssStudioShell [data-css-edit-kit="7"]').click();
    await page.waitForSelector('.cwShell');
    await page.waitForTimeout(600);

    const cwAudit = await page.evaluate(() => {
      const activeTab = document.querySelector('.cwShell [data-cw-tab][aria-selected="true"]')?.dataset?.cwTab;
      const val = document.getElementById('cwInput')?.value || '';
      const frame = document.getElementById('cwPreviewFrame');
      const srcdoc = frame?.getAttribute('srcdoc') || '';
      return {
        activeTab,
        cssLen: val.length,
        hasInlinedKit: srcdoc.includes('data-wc-inlined-kit="7"'),
        hasScaleTransform: (frame?.style?.transform || '').includes('scale(')
      };
    });
    console.log('  [Code Workbench kit:7]', JSON.stringify(cwAudit));
    assert(cwAudit.activeTab === 'kit:7' && cwAudit.cssLen > 5000 && cwAudit.hasInlinedKit && cwAudit.hasScaleTransform,
      'Code Workbench loads real 7.css source + inlines kit into scaled live preview: ' + JSON.stringify(cwAudit));
    await snap('02-code-workbench-edit-7css-live-preview.png');

    // Append a custom CSS rule into 7.css override, save, verify live override + validate + export + reset!
    await page.evaluate(() => {
      const ta = document.getElementById('cwInput');
      ta.value += '\n/* v2.3 user override */ .window.glass { border-color: #38bdf8 !important; }';
      ta.dispatchEvent(new Event('input'));
    });
    await page.waitForTimeout(400);
    await page.locator('.cwShell [data-cw-apply]').click();
    await page.waitForTimeout(250);

    const kitOverrideCheck = await page.evaluate(() => {
      validate(doc);
      const hasOv = !!doc.cssKitOverrides?.['7']?.includes('v2.3 user override');
      const styleTag = document.getElementById('wcCssKitStyle-7')?.textContent || '';
      const files = staticFiles(doc);
      const exportedKit = new TextDecoder().decode(files['assets/kit-7.css']);
      return { hasOv, syncedToDom: styleTag.includes('#38bdf8'), exportedOverride: exportedKit.includes('v2.3 user override') };
    });
    assert(kitOverrideCheck.hasOv && kitOverrideCheck.syncedToDom && kitOverrideCheck.exportedOverride,
      'Edited 7.css override persists, validates, applies live, and exports to assets/kit-7.css: ' + JSON.stringify(kitOverrideCheck));

    // Reset 7.css override cleanly via CSS Studio
    await page.locator('.top [data-a="openCssStudio"]').click();
    await page.waitForSelector('[data-css-reset-kit="7"]');
    await page.locator('[data-css-reset-kit="7"]').click();
    await page.waitForTimeout(200);
    await page.locator('dialog [data-a="cancel"]').first().click();
    await page.waitForTimeout(150);

    // 4. Test Upgraded Site Settings (Cursor & FX with unified .pick dropdowns & live interactive test pad)
    await page.locator('.top [data-a^="openSiteSettings"]').first().click();
    await page.waitForSelector('#siteSettingsForm');
    await page.locator('[data-site-tab="cursor"]').click();
    await page.waitForTimeout(250);
    const siteSettingsAudit = await page.evaluate(() => ({
      charHidden: !!document.getElementById('siteCursorFxTextWrap')?.hidden,
      hasTestPad: !!document.getElementById('cursorTestPad'),
      pickCount: document.querySelectorAll('#siteSettingsForm .siteSelectPick').length
    }));
    assert(siteSettingsAudit.charHidden && siteSettingsAudit.hasTestPad && siteSettingsAudit.pickCount === 3,
      'Site Settings uses unified .pick dropdowns, hides character field by default, and includes live test pad: ' + JSON.stringify(siteSettingsAudit));
    await snap('03-site-settings-upgraded-cursor-pad.png');
    await page.locator('dialog [data-a="cancel"]').first().click();
    await page.waitForTimeout(150);

    // 5. Test Embed Studio (double-click in Layer Panel! Non-empty HTML + Visual Quick-Edit + Live Preview + Decompose!)
    const prbdId = await page.evaluate(() => {
      const em = pg().layers.find(o => o.id.startsWith('w7-prbd-'));
      if (em) { selected(em.id); return em.id; }
      return '';
    });
    assert(!!prbdId, 'Found w7-prbd embed layer');
    await page.waitForTimeout(200);
    await snap('04-embed-inspector-upgraded-and-wrapped-pills.png');

    // Open via layer panel dblclick!
    await page.locator(`[data-layer="${prbdId}"]`).dblclick();
    await page.waitForSelector('.embedStudioForm');
    await page.waitForTimeout(350);

    const embedVisualAudit = await page.evaluate(() => {
      const inputs = [...document.querySelectorAll('#embedVisualPane [data-vis-idx]')];
      const firstVal = inputs[0]?.value || '';
      return { count: inputs.length, firstVal };
    });
    console.log('  [Embed Studio Visual Quick-Edit]', JSON.stringify(embedVisualAudit));
    assert(embedVisualAudit.count >= 4 && embedVisualAudit.firstVal.includes('Webcraft'),
      'Embed Studio Visual Quick-Edit extracts editable text fields cleanly: ' + JSON.stringify(embedVisualAudit));
    await snap('05-embed-studio-visual-quick-edit.png');

    // Edit text visually, then switch to HTML tab and verify non-empty PrismJS highlighted HTML!
    await page.locator('#embedVisualPane [data-vis-idx="0"]').fill('Webcraft V2.3 核心引擎 · 已改');
    await page.locator('.embedStudioForm [data-embed-tab="html"]').click();
    await page.waitForTimeout(250);
    const embedCodeAudit = await page.evaluate(() => {
      const raw = document.getElementById('embedCodeArea')?.value || '';
      const hl = document.getElementById('emHighlight')?.innerHTML || '';
      return { len: raw.length, updated: raw.includes('已改'), hasPrismTokens: hl.includes('class="token') };
    });
    assert(embedCodeAudit.len > 100 && embedCodeAudit.updated && embedCodeAudit.hasPrismTokens,
      'Embed Studio HTML tab preserves full HTML (blank wipe fixed!) with PrismJS highlighting: ' + JSON.stringify(embedCodeAudit));
    await snap('06-embed-studio-prism-html-live-preview.png');

    await page.locator('.embedStudioForm button[type="submit"]').click();
    await page.waitForTimeout(250);

    // Test 1-click "拆解为图层" (Decompose Embed to native editable layers!) + Undo!
    const beforeDecomp = await page.evaluate(() => pg().layers.length);
    await page.locator('[data-a="decomposeEmbed"]').click();
    await page.waitForTimeout(250);
    const afterDecomp = await page.evaluate(() => ({
      len: pg().layers.length,
      hasDecomposedFrame: pg().layers.some(o => o.kind === 'frame' && String(o.name || '').includes('已拆解')),
      valid: (() => { validate(doc); return true; })()
    }));
    assert(afterDecomp.len > beforeDecomp && afterDecomp.hasDecomposedFrame && afterDecomp.valid,
      'Decompose Embed creates valid native editable layers: ' + JSON.stringify(afterDecomp));

    // Undo cleanly restores original embed
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => pg().layers.length) === beforeDecomp, 'Ctrl+Z cleanly undoes Decompose Embed');

    // 6. Verify ALL 5 Refactored Retro CSS Templates pass validate(doc), have deep native layers, render & export cleanly!
    const retroChecks = [
      { idx: 5, name: 'WIN7', shot: '07-refactored-win7-preview.png', minTexts: 24 },
      { idx: 6, name: 'WIN98', shot: '08-refactored-win98-preview.png', minTexts: 22 },
      { idx: 7, name: 'WINXP', shot: '09-refactored-winxp-preview.png', minTexts: 24 },
      { idx: 8, name: 'MAC OS 7', shot: '10-refactored-macos7-preview.png', minTexts: 26 },
      { idx: 9, name: 'MAC OS X', shot: '11-refactored-macosx-preview.png', minTexts: 24 }
    ];
    for (const rc of retroChecks) {
      await page.evaluate(() => { dirty = false; });
      await page.locator('.top [data-a="home"]').click();
      await page.waitForSelector(`[data-a="sample:${rc.idx}"]`);
      await page.locator(`[data-a="sample:${rc.idx}"]`).click();
      await page.waitForSelector('#board');
      await page.waitForTimeout(250);
      const stats = await page.evaluate(() => {
        validate(doc);
        const ls = pg().layers;
        const files = staticFiles(doc);
        return {
          texts: ls.filter(o => o.kind === 'text').length,
          frames: ls.filter(o => o.kind === 'frame').length,
          embeds: ls.filter(o => o.kind === 'embed').length,
          exportFiles: Object.keys(files).length
        };
      });
      console.log(`  [${rc.name} Native Refactor Audit]`, JSON.stringify(stats));
      assert(stats.texts >= rc.minTexts && stats.exportFiles >= 4,
        `${rc.name} refactored cleanly with >=${rc.minTexts} native text layers & valid export: ` + JSON.stringify(stats));

      await page.locator('.top [data-a="preview"]').click();
      await page.waitForSelector('.previewSite');
      await page.waitForTimeout(450);
      const imgAudit = await page.evaluate(() => {
        const imgs = [...document.querySelectorAll('.previewSite img')];
        return { count: imgs.length, broken: imgs.filter(i => !i.complete || i.naturalWidth === 0).length };
      });
      assert(imgAudit.broken === 0, `${rc.name} has 0 broken images`);
      await snap(rc.shot);
      await page.locator('[data-a="exitPreview"]').click();
      await page.waitForSelector('#board');
    }

    assert(pageErrors.length === 0, `[${channel}] 0 pageErrors: ` + pageErrors.join('; '));
    assert(consoleErrors.length === 0, `[${channel}] 0 consoleErrors: ` + consoleErrors.join('; '));
    assert(externalReqs.length === 0, `[${channel}] 0 externalReqs: ` + externalReqs.join(', '));
    console.log(`=== [${channel}] ALL v2.3.0 CHECKS PASSED (0 errors, 0 external requests) ===`);
  } finally {
    await browser.close();
  }
}

(async () => {
  const srv = await startStaticDirServer(path.join(ROOT, 'app'));
  try {
    await runSuite('chrome', srv.url, true);
    await runSuite('msedge', srv.url, false);
    console.log('\nALL v2.3.0 VERIFICATION SUITES PASSED ON CHROME & EDGE!');
  } catch (err) {
    console.error('\nFAILURE:', err);
    process.exitCode = 1;
  } finally {
    srv.server.close();
  }
})();
