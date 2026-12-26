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
const OUT_DIR = process.env.V19_OUT_DIR || path.join(ROOT, 'tests', 'out-v19');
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

async function runBrowser(channel, appUrl, captureScreenshots) {
  console.log(`\n=== Running v1.9.0 CSS Import & Official Retro OS Kits Suite on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);

  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];
  page.on('pageerror', e => { console.error('  [PAGEERROR]', e.message); pageErrors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error') { console.error('  [CONSOLE_ERR]', m.text()); consoleErrors.push(m.text()); } });
  page.on('request', req => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) externalRequests.push(u);
  });

  const snap = async (name) => {
    if (!captureScreenshots) return;
    await page.screenshot({ path: path.join(OUT_DIR, name) });
    console.log(`  [screenshot] ${name}`);
  };

  try {
    // 1. Home Screen: 4 vendored MIT CSS kits loaded + 4 distinct authentic templates (SORA, CARGO, WIN7 AERO 7.css, WIN98 98.css)
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.studioFeature .card', { timeout: 8000 });
    await page.waitForTimeout(300);

    const homeCheck = await page.evaluate(() => ({
      kits: Object.keys(window.WEBCRAFT_CSS_KITS || {}),
      titles: [...document.querySelectorAll('.studioFeature .card strong')].map(n => n.textContent.trim()),
      mini98: !!document.querySelector('.studioFeature .mini.wc-kit-98'),
      mini7: !!document.querySelector('.studioFeature .mini.wc-kit-7')
    }));
    console.log('  [homeCheck]', JSON.stringify(homeCheck));
    assert(['98', 'xp', '7', 'system'].every(k => homeCheck.kits.includes(k)), 'All 4 MIT CSS kits bundled offline: ' + JSON.stringify(homeCheck.kits));
    assert(homeCheck.titles.some(t => t.includes('WIN7')) && homeCheck.titles.some(t => t.includes('WIN98')) && homeCheck.mini98 && homeCheck.mini7,
      'Home renders isolated real 7.css & 98.css thumbnails simultaneously: ' + JSON.stringify(homeCheck));
    await snap('01-home-real-7css-and-98css-cards.png');

    // 2. WIN7 PORTAL · 7.css 极光门户 (sample:5)
    await page.locator('[data-a="sample:5"]').click();
    await page.waitForSelector('#board.wc-kit-7', { timeout: 8000 });
    await page.waitForTimeout(250);
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite.wc-kit-7 .window.glass', { timeout: 8000 });
    await page.waitForTimeout(450);

    const w7Audit = await page.evaluate(() => {
      const win = document.querySelector('.previewSite .window.glass.active');
      const pb = document.querySelector('.previewSite [role="progressbar"]');
      const sb = document.querySelector('.previewSite .has-scrollbar');
      const swap = document.querySelector('.previewSite .wc-img-swap .wc-img-hover');
      const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 20);
      if (sb) sb.scrollTop = 100;
      return {
        hasGlassWin: !!win,
        hasProgressbar: !!pb,
        canScroll,
        scrollTop: sb ? sb.scrollTop : 0,
        hasHoverSwap: !!swap,
        winBg: win ? getComputedStyle(win).boxShadow : ''
      };
    });
    assert(w7Audit.hasGlassWin && w7Audit.hasProgressbar && w7Audit.canScroll && w7Audit.scrollTop > 40 && w7Audit.hasHoverSwap,
      'WIN7 AERO renders real 7.css glass window, animated progressbar, scrollable log & rollover button: ' + JSON.stringify(w7Audit));
    await snap('02-win7-aero-real-7css-aurora.png');

    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board', { timeout: 6000 });
    const w7Exp = await page.evaluate(() => {
      validate(doc);
      const files = staticFiles(doc);
      const html = new TextDecoder().decode(files['index.html']);
      return {
        hasKit7File: !!files['assets/kit-7.css'],
        linksKit7: html.includes('href="assets/kit-7.css"'),
        hasExternalHttp: /https?:\/\//i.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/gi, ''))
      };
    });
    assert(w7Exp.hasKit7File && w7Exp.linksKit7 && !w7Exp.hasExternalHttp, 'WIN7 offline export bundles unscoped assets/kit-7.css: ' + JSON.stringify(w7Exp));

    // 3. WIN98 BUNKER · 98.css 自由重叠桌面 (sample:6)
    await page.locator('.top [data-a="home"]').click();
    await page.waitForSelector('[data-a="sample:6"]', { timeout: 8000 });
    await page.locator('[data-a="sample:6"]').click();
    await page.waitForSelector('#board.wc-kit-98', { timeout: 8000 });
    await page.waitForTimeout(250);
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite.wc-kit-98 .window', { timeout: 8000 });
    await page.waitForTimeout(450);

    const w98Audit = await page.evaluate(() => {
      const tree = document.querySelector('.previewSite ul.tree-view');
      const sb = document.querySelector('.previewSite .wc-98-scroll');
      const controls = document.querySelectorAll('.previewSite .title-bar-controls button').length;
      const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 30);
      if (sb) sb.scrollTop = 140;
      return {
        hasTreeView: !!tree,
        controls,
        canScroll,
        scrollTop: sb ? sb.scrollTop : 0,
        swapCount: document.querySelectorAll('.previewSite .wc-img-swap .wc-img-hover').length,
        hasMarquee: !!document.querySelector('.previewSite .wc-mq-text-track'),
        wobbleCount: document.querySelectorAll('.previewSite .wc-textfx-wobble .wc-wch').length
      };
    });
    assert(w98Audit.hasTreeView && w98Audit.controls >= 6 && w98Audit.canScroll && w98Audit.scrollTop > 60 && w98Audit.swapCount === 2 && w98Audit.hasMarquee && w98Audit.wobbleCount > 10,
      'WIN98 renders real 98.css tree-view, pixel window buttons, sunken scrollbox, 2 rollover buttons, marquee & wobble: ' + JSON.stringify(w98Audit));
    await snap('03-win98-real-98css-desktop.png');

    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board', { timeout: 6000 });

    // 4. Test CSS Studio Modal + Custom .css Import + Per-Layer cssClass + Real Isolation (zero leak to editor chrome!)
    await page.locator('.top [data-a="openCssStudio"]').click();
    await page.waitForSelector('.cssStudioShell', { timeout: 5000 });
    await page.waitForTimeout(200);
    await snap('04-css-studio-4-retro-os-kits.png');

    // Switch to Import Custom .css tab & paste a custom CSS file with a bold neon style
    await page.locator('.cssStudioShell [data-css-tab="import"]').click();
    await page.waitForTimeout(120);
    await page.locator('.cssStudioShell [data-css-new-paste]').click();
    await page.fill('#cssPasteName', 'spacehey-neon.css');
    await page.fill('#cssPasteBody', '.my-neon-frame { outline: 4px solid #00ffff !important; box-shadow: 0 0 24px rgba(0,255,255,0.65) !important; }\nbutton { border-radius: 99px; }');
    await page.locator('.cssStudioShell [data-css-paste-save]').click();
    await page.waitForTimeout(250);
    await snap('05-css-studio-custom-css-imported.png');

    // Close modal, assign cssClass "my-neon-frame" to a layer, verify scoped CSS applies to canvas layer AND NEVER leaks to editor topbar button!
    await page.locator('.cssStudioShell [data-a="cancel"]').click();
    await page.waitForTimeout(150);
    const isolationAudit = await page.evaluate(() => {
      const target = pg().layers.find(o => o.id.startsWith('w98-w1-'));
      if (target) { selected(target.id); target.cssClass = 'window my-neon-frame'; render(); }
      const boardObj = document.querySelector('#board .my-neon-frame');
      const topBtn = document.querySelector('.top button.benchBtn');
      const files = staticFiles(doc);
      const html = new TextDecoder().decode(files['index.html']);
      return {
        canvasHasBoardCustomClass: !!document.querySelector('#board.wc-custom-css'),
        neonOutlineApplied: boardObj ? getComputedStyle(boardObj).outlineColor : '',
        editorTopBtnRadius: topBtn ? getComputedStyle(topBtn).borderRadius : '',
        exportedKit98: !!files['assets/kit-98.css'],
        exportedCustomCss: Object.keys(files).some(k => k.includes('spacehey-neon.css')),
        htmlLinksCustom: html.includes('spacehey-neon.css')
      };
    });
    assert(isolationAudit.canvasHasBoardCustomClass && isolationAudit.neonOutlineApplied.includes('255') && isolationAudit.editorTopBtnRadius !== '99px' && isolationAudit.exportedKit98 && isolationAudit.exportedCustomCss && isolationAudit.htmlLinksCustom,
      'Custom CSS applies to canvas layers & exports cleanly WITHOUT leaking to editor chrome: ' + JSON.stringify(isolationAudit));

    // 5. Verify Classic Mac OS (system.css) template launches & renders authentic Macintosh pinstripes!
    await page.evaluate(() => {
      launch(structuredClone(window.macClassicTemplate), 0, false, false, false, false, null, 0);
    });
    await page.waitForSelector('#board.wc-kit-system .title-bar', { timeout: 6000 });
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite.wc-kit-system .title-bar', { timeout: 6000 });
    await page.waitForTimeout(350);
    await snap('06-classic-macos-real-systemcss.png');

    assert(pageErrors.length === 0, `[${channel}] 0 pageErrors: ` + pageErrors.join('; '));
    assert(consoleErrors.length === 0, `[${channel}] 0 consoleErrors: ` + consoleErrors.join('; '));
    assert(externalRequests.length === 0, `[${channel}] 0 externalRequests: ` + externalRequests.join(', '));
    console.log(`=== [${channel}] ALL v1.9.0 CHECKS PASSED (0 errors, 0 external requests) ===`);
  } finally {
    await browser.close();
  }
}

(async () => {
  const appSrv = await startStaticDirServer(path.join(ROOT, 'app'));
  console.log('Started local Webcraft server at', appSrv.url);
  try {
    await runBrowser('chrome', appSrv.url, true);
    await runBrowser('msedge', appSrv.url, false);
    console.log('\nALL_V19_TESTS_PASSED');
  } catch (err) {
    console.error('\nTEST FAILURE:', err);
    process.exitCode = 1;
  } finally {
    appSrv.server.close();
  }
})();
