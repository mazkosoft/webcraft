'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const zlib = require('zlib');

// Resolve Playwright from workspace or local prototype tools
const pwCandidates = [
  'M:\\WC-Development\\browser-tools\\node_modules\\playwright',
  'M:\\WC-Development\\Webcraft-UI-Prototype\\tools\\node_modules\\playwright',
  path.join(__dirname, '..', 'node_modules', 'playwright'),
  'playwright'
];
let playwright = null;
for (const c of pwCandidates) {
  try { playwright = require(c); break; } catch {}
}
if (!playwright) {
  console.error('Playwright not found in:', pwCandidates);
  process.exit(1);
}

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = process.env.V12_OUT_DIR || path.join(ROOT, 'tests', 'out-v12');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal 16x16 blue glass PNG (valid PNG binary)
const SAMPLE_FAVICON_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAMklEQVR4nGNg+M9AQMDw////GQYGBgYGJgYGBhYGBgYmBgYGRgYGJgYGJiYGBkYGhgEAA/oDA05t5/QAAAAASUVORK5CYII=',
  'base64'
);

function parseZipEntries(buf) {
  const entries = new Map();
  let off = 0;
  while (off + 30 <= buf.length) {
    if (buf.readUInt32LE(off) !== 0x04034b50) break;
    const compMethod = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = buf.slice(off + 30, off + 30 + nameLen).toString('utf8');
    const dataStart = off + 30 + nameLen + extraLen;
    const raw = buf.slice(dataStart, dataStart + compSize);
    const data = compMethod === 0 ? raw : compMethod === 8 ? zlib.inflateRawSync(raw) : raw;
    entries.set(name, data);
    off = dataStart + compSize;
  }
  return entries;
}

function startStaticDirServer(dir) {
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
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

function startAppServer() {
  return startStaticDirServer(path.join(ROOT, 'app'));
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

async function runBrowser(channel, appUrl, captureScreenshots) {
  console.log(`\n=== Running V1.2 Verification on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];

  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('request', req => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) {
      externalRequests.push(u);
    }
  });

  const snap = async (filename) => {
    if (!captureScreenshots) return;
    await page.screenshot({ path: path.join(OUT_DIR, filename) });
    console.log(`  [screenshot] ${filename}`);
  };

  try {
    // 1. Open Home & verify clean boot
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.home', { timeout: 8000 });
    const sampleBtn = page.locator('[data-a^="sample:"]').first();
    assert((await sampleBtn.count()) > 0, 'Sample template button exists on Home');
    await sampleBtn.click();
    await page.waitForSelector('#board', { timeout: 8000 });
    await page.waitForTimeout(350);

    // 2. Site Title, Description & Custom Favicon via Left Panel -> 3-Tab Site Settings Modal
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    // Verify blank canvas right inspector is pure (no site meta inputs, no duplicate page block)
    assert((await page.locator('#right [data-meta="pageTitle"]').count()) === 0, 'Blank canvas right inspector has no permanent admin form');
    await page.locator('#left [data-a="openSiteSettings"]').click();
    await page.waitForSelector('#sitePageTitle', { timeout: 5000 });
    await page.fill('#sitePageTitle', 'SORA 光学档案 · V1.2');
    await page.fill('#siteDescInput', '纯离线静态网页导出与玻璃质感实测');
    const favFile = path.join(OUT_DIR, 'test-favicon.png');
    fs.writeFileSync(favFile, SAMPLE_FAVICON_PNG);
    await page.setInputFiles('#faviconPick', favFile);
    await page.waitForSelector('img.faviconThumb', { timeout: 5000 });
    // Re-fill after modal refresh on favicon upload, then submit cleanly
    await page.fill('#sitePageTitle', 'SORA 光学档案 · V1.2');
    await page.fill('#siteDescInput', '纯离线静态网页导出与玻璃质感实测');
    await snap('01-site-meta-favicon.png');
    await page.locator('#siteSettingsForm button[type="submit"]').click();
    await page.waitForTimeout(200);
    const metaState = await page.evaluate(() => ({
      title: pg().title,
      desc: doc.siteDescription,
      hasFav: typeof doc.favicon === 'string' && doc.favicon.startsWith('data:image/png;base64,'),
      validErr: (() => { try { validate(doc); return null; } catch (e) { return e.message; } })()
    }));
    assert(metaState.title === 'SORA 光学档案 · V1.2', 'Page title stored');
    assert(metaState.desc === '纯离线静态网页导出与玻璃质感实测', 'Site description stored');
    assert(metaState.hasFav, 'Favicon PNG stored');
    assert(metaState.validErr === null, 'validate(doc) passes with meta & favicon: ' + metaState.validErr);

    // 3. Frosted Glass Saturate + Text Gradient quick buttons
    const pickIds = await page.evaluate(() => {
      const shapes = pg().layers.filter(o => ['rect', 'frame'].includes(o.kind) && !o.locked && !resolved(o).hidden);
      const btn = [...shapes].reverse().find(o => /按钮|胶囊|CTA|pill|btn/i.test(o.name || '')) || shapes.at(-1);
      const btn2 = [...shapes].reverse().find(o => o !== btn && /按钮|卡片|胶囊/i.test(o.name || '')) || shapes.at(-2);
      const texts = pg().layers.filter(o => o.kind === 'text' && !o.locked && !resolved(o).hidden && (o.text || '').trim().length >= 3);
      const heading = texts.find(o => (resolved(o).size || 0) >= 24) || texts[0];
      return { shapeId: btn?.id, shape2Id: btn2?.id, textId: heading?.id };
    });
    assert(pickIds.shapeId && pickIds.textId, 'Found editable shape and text layers');

    await page.evaluate(id => selected(id), pickIds.shapeId);
    await page.waitForTimeout(200);
    // Open appearance if quick button is in appearance panel
    if (!(await page.locator('[data-a="quickFx:backdrop"]').isVisible())) {
      const lookBtn = page.locator('#right [data-a="special:look"], #right [data-work-shell-tab="object"]').first();
      if (await lookBtn.isVisible()) await lookBtn.click();
      await page.waitForTimeout(150);
    }
    const backdropBtn = page.locator('[data-a="quickFx:backdrop"]').first();
    assert(await backdropBtn.isVisible(), '+ 毛玻璃 quick button visible on shape');
    await backdropBtn.click();
    await page.waitForTimeout(200);
    const glassInfo = await page.evaluate(id => {
      const o = pg().layers.find(x => x.id === id);
      const layer = (resolved(o).paints || []).find(l => l.type === 'backdrop');
      const dom = document.querySelector(`#board [data-obj="${id}"]`);
      return { layer, css: dom ? dom.getAttribute('style') : '' };
    }, pickIds.shapeId);
    assert(glassInfo.layer && glassInfo.layer.saturate === 145, 'Backdrop layer created with saturate=145');
    assert(glassInfo.css.includes('saturate(145%)'), 'Rendered DOM has backdrop-filter saturate(145%)');

    // Select text layer (close pro look panel first so normal inspector shows + 文字渐变)
    await page.evaluate(id => { special = ''; selected(id); }, pickIds.textId);
    await page.waitForTimeout(200);
    const textGradBtn = page.locator('[data-a="quickFx:textLinear"]').first();
    assert(await textGradBtn.isVisible(), '+ 文字渐变 quick button visible on text');
    await textGradBtn.click();
    await page.waitForTimeout(200);
    const textGradInfo = await page.evaluate(id => {
      const o = pg().layers.find(x => x.id === id);
      const hasGrad = (resolved(o).paints || []).some(l => l.type === 'linear' && l.enabled);
      const dom = document.querySelector(`#board [data-obj="${id}"]`);
      return { hasGrad, html: dom ? dom.innerHTML : '' };
    }, pickIds.textId);
    assert(textGradInfo.hasGrad, 'Text linear gradient paint added');
    assert(textGradInfo.html.includes('background-clip:text'), 'Text gradient uses background-clip:text');
    await snap('02-material-glass-and-text-gradient.png');

    // Verify Undo/Redo on text gradient
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(150);
    const afterUndo = await page.evaluate(id => (resolved(pg().layers.find(x => x.id === id)).paints || []).some(l => l.type === 'linear'), pickIds.textId);
    assert(!afterUndo, 'Undo removes text gradient');
    await page.keyboard.press('Control+Shift+Z');
    await page.waitForTimeout(150);
    const afterRedo = await page.evaluate(id => (resolved(pg().layers.find(x => x.id === id)).paints || []).some(l => l.type === 'linear'), pickIds.textId);
    assert(afterRedo, 'Redo reapplies text gradient');

    // 4. Hover & Active State Editor (hoverFx) via Modular Tab 3 (交互与复用)
    await page.evaluate(id => { special = ''; selected(id); }, pickIds.shapeId);
    await page.waitForTimeout(200);
    await page.locator('#right [data-work-shell-tab="reuse"]').click();
    await page.waitForTimeout(250);
    const glassPresetBtn = page.locator('[data-a="hfxPreset:glass"]').first();
    assert(await glassPresetBtn.isVisible(), 'Hover/Active preset button directly visible inside Tab 3 (交互与复用)');
    await glassPresetBtn.click();
    await page.waitForTimeout(200);

    // Preview Hover live in editor
    await page.locator('[data-a="hfxSim:hover"]').first().click();
    await page.waitForTimeout(200);
    const hfxHoverCheck = await page.evaluate(id => {
      const dom = document.querySelector(`#board [data-obj="${id}"]`);
      return {
        hasClass: dom?.classList.contains('wc-hfx') && dom?.classList.contains('wc-hfx-sim-hover'),
        style: dom?.getAttribute('style') || '',
        validErr: (() => { try { validate(doc); return null; } catch (e) { return e.message; } })()
      };
    }, pickIds.shapeId);
    assert(hfxHoverCheck.hasClass, 'Canvas object gets wc-hfx and wc-hfx-sim-hover in hover preview');
    assert(hfxHoverCheck.style.includes('--wc-hfx-hy:-2px'), 'CSS custom properties emitted');
    assert(hfxHoverCheck.validErr === null, 'validate(doc) passes with hoverFx: ' + hfxHoverCheck.validErr);
    await snap('03-hover-fx-editor-live-preview.png');

    // Preview Active live in editor, then back to normal
    await page.locator('[data-a="hfxSim:active"]').first().click();
    await page.waitForTimeout(150);
    const isActiveSim = await page.evaluate(id => document.querySelector(`#board [data-obj="${id}"]`)?.classList.contains('wc-hfx-sim-active'), pickIds.shapeId);
    assert(isActiveSim, 'Canvas object gets wc-hfx-sim-active');
    await page.locator('[data-a="hfxSim:rest"]').first().click();
    await page.waitForTimeout(150);

    // Test Copy/Paste Full Style transfers hoverFx
    if (pickIds.shape2Id) {
      await page.evaluate(() => copyFullStyle());
      await page.evaluate(id => selected(id), pickIds.shape2Id);
      await page.evaluate(() => pasteFullStyle());
      const pasted = await page.evaluate(id => !!resolved(pg().layers.find(x => x.id === id)).hoverFx, pickIds.shape2Id);
      assert(pasted, 'copyFullStyle / pasteFullStyle transfers hoverFx');
    }

    // 5. Save & Export Offline ZIP + Inspect & Render Exported Site
    await page.evaluate(() => save());
    await page.waitForTimeout(300);
    const zipInfo = await page.evaluate(() => {
      const files = staticFiles();
      const dec = new TextDecoder('utf-8');
      return Object.fromEntries(Object.entries(files).map(([k, v]) => [
        k,
        k.endsWith('.html') || k.endsWith('.css') || k.endsWith('.svg') ? dec.decode(v) : Array.from(v)
      ]));
    });
    assert(typeof zipInfo['index.html'] === 'string', 'ZIP contains index.html');
    assert(zipInfo['index.html'].includes('<title>SORA 光学档案 · V1.2</title>'), 'Exported HTML has custom <title>');
    assert(zipInfo['index.html'].includes('<meta name="description" content="纯离线静态网页导出与玻璃质感实测">'), 'Exported HTML has meta description');
    assert(zipInfo['index.html'].includes('<link rel="icon" type="image/png" href="assets/favicon.png">'), 'Exported HTML links assets/favicon.png');
    assert(Array.isArray(zipInfo['assets/favicon.png']) && zipInfo['assets/favicon.png'].length > 50, 'ZIP emits assets/favicon.png binary');
    assert(zipInfo['index.html'].includes('.wc-hfx:hover'), 'Exported HTML includes pure-CSS hoverFx stylesheet');
    assert(zipInfo['index.html'].includes('saturate(145%)'), 'Exported HTML includes frosted glass saturate');

    // Write exported site to temp dir & render in browser (1440px & 390px)
    const expDir = path.join(OUT_DIR, `exported-${channel}`);
    fs.rmSync(expDir, { recursive: true, force: true });
    for (const [rel, content] of Object.entries(zipInfo)) {
      const full = path.join(expDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, typeof content === 'string' ? content : Buffer.from(content));
    }
    const expSrv = await startStaticDirServer(expDir);
    try {
      const expPage = await context.newPage();
      const expErrors = [];
      const expExt = [];
      expPage.on('pageerror', e => expErrors.push(e.message));
      expPage.on('request', req => {
        const u = req.url();
        if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) expExt.push(u);
      });
      await expPage.setViewportSize({ width: 1440, height: 900 });
      await expPage.goto(`http://127.0.0.1:${expSrv.port}/index.html`, { waitUntil: 'networkidle' });
      await expPage.waitForTimeout(300);
      assert((await expPage.title()) === 'SORA 光学档案 · V1.2', 'Exported site live document.title matches');
      const hfxNode = expPage.locator('.wc-hfx').first();
      assert((await hfxNode.count()) > 0, 'Exported site renders .wc-hfx interactive element');
      await hfxNode.hover();
      await expPage.waitForTimeout(250);
      if (captureScreenshots) {
        await expPage.screenshot({ path: path.join(OUT_DIR, '06-exported-site-desktop.png') });
        console.log('  [screenshot] 06-exported-site-desktop.png');
      }
      await expPage.setViewportSize({ width: 390, height: 844 });
      await expPage.waitForTimeout(300);
      if (captureScreenshots) {
        await expPage.screenshot({ path: path.join(OUT_DIR, '07-exported-site-mobile.png') });
        console.log('  [screenshot] 07-exported-site-mobile.png');
      }
      assert(expErrors.length === 0, 'Exported site 0 pageErrors: ' + expErrors.join('; '));
      assert(expExt.length === 0, 'Exported site 0 external requests: ' + expExt.join('; '));
      await expPage.close();
    } finally {
      expSrv.server.close();
    }

    // 6. Smart Distance Guides, Alt+Drag Duplicate, and Double-Click Group Isolation
    // Create a clean dedicated test page in the same project for crisp visual demonstration
    const testIds = await page.evaluate(() => {
      const p = page('画布交互实测');
      p.bg = '#e9f2fb';
      const a = shape('rect', 120, 180, 220, 140, { name: '卡片 A', color: '#4da3ff', r: 18 });
      const b = shape('rect', 420, 180, 220, 140, { name: '卡片 B', color: '#ffffff', r: 18, stroke: 1, edge: '#9ac6f5' });
      const c = shape('rect', 760, 180, 220, 140, { name: '卡片 C', color: '#2b7de9', r: 18 });
      const t = text('组内标题文本', 145, 232, 22, { weight: 600, color: '#ffffff', name: '卡片 A 标题' });
      p.layers.push(a, b, c, t);
      doc.pages.push(p);
      switchPage(doc.pages.length - 1);
      return { a: a.id, b: b.id, c: c.id, t: t.id };
    });
    await page.waitForTimeout(250);

    // 6a. Smart Distance Guides: drag Card B right by +20px so left gap (100px) == right gap (100px) => equal spacing!
    const bBox = await page.locator(`#board [data-obj="${testIds.b}"]`).boundingBox();
    assert(bBox, 'Card B bounding box found');
    const dragScale = await page.evaluate(() => scale);
    await page.mouse.move(bBox.x + bBox.width / 2, bBox.y + bBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(bBox.x + bBox.width / 2 + Math.round(20 * dragScale), bBox.y + bBox.height / 2, { steps: 8 });
    await page.waitForTimeout(180);
    const guidesState = await page.evaluate(() => {
      const guides = [...document.querySelectorAll('#board .distGuide')];
      return {
        count: guides.length,
        hasEqual: guides.some(g => g.classList.contains('equal')),
        labels: guides.map(g => g.textContent.trim())
      };
    });
    assert(guidesState.count >= 2, 'Smart distance guides rendered during drag (got ' + guidesState.count + ')');
    assert(guidesState.hasEqual, 'Equal spacing guide highlighted when left==right gap: ' + JSON.stringify(guidesState.labels));
    await snap('04-smart-distance-guides.png');
    await page.mouse.up();
    await page.waitForTimeout(200);

    // 6b. Alt + Drag In-Place Duplicate + Single Undo
    const countBeforeAlt = await page.evaluate(() => pg().layers.length);
    const cBox = await page.locator(`#board [data-obj="${testIds.c}"]`).boundingBox();
    await page.keyboard.down('Alt');
    await page.mouse.move(cBox.x + cBox.width / 2, cBox.y + cBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(cBox.x + cBox.width / 2, cBox.y + cBox.height / 2 + Math.round(190 * dragScale), { steps: 10 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await page.keyboard.up('Alt');
    await page.waitForTimeout(200);
    const countAfterAlt = await page.evaluate(() => pg().layers.length);
    assert(countAfterAlt === countBeforeAlt + 1, `Alt+Drag duplicated object (${countBeforeAlt} -> ${countAfterAlt})`);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(200);
    const countAfterUndoAlt = await page.evaluate(() => pg().layers.length);
    assert(countAfterUndoAlt === countBeforeAlt, `Single Ctrl+Z reverted Alt+Drag duplicate (${countAfterUndoAlt} == ${countBeforeAlt})`);

    // 6c. Double-Click Group Isolation Editing
    await page.evaluate(({ a, t }) => { sel = [a, t]; makeVirtualGroup(); }, testIds);
    await page.waitForTimeout(200);
    // Click blank area first so we also test single-click re-selecting the whole group
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const aBox = await page.locator(`#board [data-obj="${testIds.a}"]`).boundingBox();
    // Single click on group member -> selects whole group
    await page.mouse.click(aBox.x + 25, aBox.y + 25);
    await page.waitForTimeout(180);
    const singleGroupSel = await page.evaluate(() => ({ len: sel.length, hasGroup: !!currentVirtualGroup(), iso: !!activeIsolatedGroup() }));
    assert(singleGroupSel.len === 2 && singleGroupSel.hasGroup && !singleGroupSel.iso, 'Single-click selects whole virtual group: ' + JSON.stringify(singleGroupSel));

    // Double-click on group member -> enters isolation mode
    await page.mouse.click(aBox.x + 25, aBox.y + 25, { clickCount: 2, delay: 60 });
    await page.waitForTimeout(250);
    const isoState = await page.evaluate(() => ({
      iso: !!activeIsolatedGroup(),
      selLen: sel.length,
      barVisible: !!document.querySelector('.groupIsolationBar'),
      boardIsolated: !!document.querySelector('#board.isGroupIsolated')
    }));
    assert(isoState.iso && isoState.selLen === 1 && isoState.barVisible && isoState.boardIsolated, 'Double-click enters group isolation mode: ' + JSON.stringify(isoState));
    await snap('05-group-isolation-mode.png');

    // Escape exits isolation & re-selects the whole group
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const afterEscIso = await page.evaluate(() => ({ iso: !!activeIsolatedGroup(), selLen: sel.length, hasGroup: !!currentVirtualGroup() }));
    assert(!afterEscIso.iso && afterEscIso.selLen === 2 && afterEscIso.hasGroup, 'Esc exits isolation and re-selects whole group');

    // 7. Upgraded Beginner "跟着做" Tutorial (11 steps + V1.2 searchable help)
    await page.evaluate(() => { dirty = false; home(); });
    await page.waitForSelector('[data-a="practice"]', { timeout: 6000 });
    await page.locator('[data-a="practice"]').click();
    await page.waitForSelector('.pathCard', { timeout: 6000 });
    await page.waitForTimeout(250);
    const pathHead = await page.locator('.pathCard .pathControls small').textContent();
    assert(pathHead.includes('1 / 12'), 'First-site path upgraded to 12 real SORA steps (got: ' + pathHead + ')');
    await page.locator('.pathCard [data-a="lessonCatalog"]').click();
    await page.waitForSelector('.lessonDirectoryHelp input', { timeout: 5000 });
    await page.fill('.lessonDirectoryHelp input', '悬停');
    await page.waitForTimeout(150);
    const helpOpen = await page.evaluate(() => !!document.querySelector('.lessonPolishHelp[open]'));
    assert(helpOpen, 'Searchable tutorial help finds V1.2 hover/glass/favicon guide');
    await snap('08-guided-tutorial-v12.png');

    assert(pageErrors.length === 0, `0 pageErrors (got ${pageErrors.length}: ${pageErrors.join('; ')})`);
    assert(consoleErrors.length === 0, `0 consoleErrors (got ${consoleErrors.length}: ${consoleErrors.join('; ')})`);
    assert(externalRequests.length === 0, `0 externalRequests (got ${externalRequests.length}: ${externalRequests.join('; ')})`);

    console.log(`=== [${channel}] ALL V1.2 CHECKS PASSED (0 errors, 0 external requests) ===`);
  } catch (err) {
    if (pageErrors.length) console.error('  [pageErrors]', pageErrors);
    if (consoleErrors.length) console.error('  [consoleErrors]', consoleErrors);
    throw err;
  } finally {
    await browser.close();
  }
}

(async () => {
  const app = await startAppServer();
  console.log('Started local Webcraft server at', app.url);
  try {
    await runBrowser('chrome', app.url, true);
    await runBrowser('msedge', app.url, false);
    console.log('\nALL_V12_DUAL_BROWSER_TESTS_PASSED');
  } finally {
    try { app.server.close(); } catch {}
  }
})().catch(err => {
  console.error('\nV12_TEST_FAILED:', err);
  process.exit(1);
});
