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
const OUT_DIR = process.env.V18_OUT_DIR || path.join(ROOT, 'tests', 'out-v18');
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
  console.log(`\n=== Running v1.8.0 Full Suite on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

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
    // 1. Home 4 Art-Directed Templates + MIT cursor-effects vendored check
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.studioFeature .card', { timeout: 8000 });
    await page.waitForTimeout(300);
    const homeAudit = await page.evaluate(() => ({
      hasCursorEffects: typeof window.cursoreffects === 'object' && typeof window.cursoreffects.fairyDustCursor === 'function',
      titles: [...document.querySelectorAll('.studioFeature .card strong')].map(n => n.textContent.trim())
    }));
    assert(homeAudit.hasCursorEffects, 'Vendored MIT tholman/cursor-effects loaded offline');
    assert(homeAudit.titles.length === 4 && homeAudit.titles[1].includes('CARGO') && homeAudit.titles[2].includes('GLOSS 2010') && homeAudit.titles[3].includes('WIN98'),
      'Expected 4 art-directed showcase templates: ' + JSON.stringify(homeAudit.titles));
    await snap('01-home-4-new-templates.png');

    // 2. CARGO · 全幅平面画报 (sample:1) — Full-bleed Hero + Scroll ZoomOut + Marquee + FollowingDot
    await page.locator('[data-a="sample:1"]').click();
    await page.waitForSelector('#board', { timeout: 8000 });
    await page.waitForTimeout(200);
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite .object', { timeout: 8000 });
    await page.waitForTimeout(850);
    await snap('02-cargo-fullbleed-hero.png');

    // Scroll down to verify ScrollFx zoomOut + Marquee + Asymmetric Plate Spread
    const cargoScroll = await page.evaluate(() => {
      const pf = document.querySelector('.previewFrame');
      pf.scrollTop = 760;
      pf.dispatchEvent(new Event('scroll'));
      return {
        hasMarquee: !!pf.querySelector('.wc-mq-text-track.wc-mq-left'),
        hasScrollFx: !!pf.querySelector('[data-wc-scroll-fx="zoomOut"]'),
        hasLightbox: !!pf.querySelector('[data-wc-lightbox]')
      };
    });
    await page.waitForTimeout(700);
    const cargoZoom = await page.evaluate(() => {
      const hero = document.querySelector('.previewFrame [data-wc-scroll-fx="zoomOut"]');
      return { scale: hero?.style.scale || '', translate: hero?.style.translate || '' };
    });
    assert(cargoScroll.hasMarquee && cargoScroll.hasScrollFx && cargoScroll.hasLightbox, 'CARGO preview has marquee, scrollFx & lightbox: ' + JSON.stringify(cargoScroll));
    assert(cargoZoom.scale && cargoZoom.translate.includes('px'), 'CARGO hero scrollFx zoomOut responds to scroll: ' + JSON.stringify(cargoZoom));
    await snap('03-cargo-editorial-spread-scrolled.png');

    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board', { timeout: 6000 });
    const cargoExp = await page.evaluate(() => {
      validate(doc);
      const files = staticFiles(doc);
      const html = new TextDecoder().decode(files['index.html']);
      return {
        hasCursorJs: !!files['assets/cursor-effects.js'],
        hasMarqueeCss: html.includes('wc-mq-left'),
        hasScrollFx: html.includes('data-wc-scroll-fx="zoomOut"'),
        hasExternalHttp: /https?:\/\//i.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/gi, ''))
      };
    });
    assert(cargoExp.hasCursorJs && cargoExp.hasMarqueeCss && cargoExp.hasScrollFx && !cargoExp.hasExternalHttp, 'CARGO offline export clean: ' + JSON.stringify(cargoExp));

    // 3. GLOSS 2010 · 暗黑高光拟物志 (sample:2) — Real Dark-Gloss Inner Scrollbox + Hover-Swap Image Button
    await page.locator('.top [data-a="home"]').click();
    await page.waitForSelector('[data-a="sample:2"]', { timeout: 8000 });
    await page.locator('[data-a="sample:2"]').click();
    await page.waitForSelector('#board', { timeout: 8000 });
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite .wc-scrollbox', { timeout: 8000 });
    await page.waitForTimeout(450);

    const glossAudit = await page.evaluate(() => {
      const sb = document.querySelector('.previewSite .wc-scrollbox.wc-sb-y.wc-sb-slim');
      const swap = document.querySelector('.previewSite .wc-img-swap');
      const hoverImg = swap?.querySelector('.wc-img-hover');
      const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 40);
      if (sb) sb.scrollTop = 140;
      return {
        hasScrollBox: !!sb,
        canScroll,
        scrollTop: sb ? sb.scrollTop : 0,
        scrollHeight: sb ? sb.scrollHeight : 0,
        clientHeight: sb ? sb.clientHeight : 0,
        hasHoverSwap: !!(swap && hoverImg && hoverImg.src)
      };
    });
    assert(glossAudit.hasScrollBox && glossAudit.canScroll && glossAudit.scrollTop >= 80 && glossAudit.hasHoverSwap,
      'GLOSS 2010 inner scrollbox scrolls cleanly & hover-swap Play button mounted: ' + JSON.stringify(glossAudit));
    await snap('04-gloss2010-scrollbox-and-rollover.png');

    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board', { timeout: 6000 });
    const glossExp = await page.evaluate(() => {
      validate(doc);
      const files = staticFiles(doc);
      const html = new TextDecoder().decode(files['index.html']);
      const imgCount = Object.keys(files).filter(k => k.startsWith('assets/image-')).length;
      return { imgCount, hasScrollCss: html.includes('.wc-scrollbox'), hasSwapCss: html.includes('.wc-img-swap') };
    });
    assert(glossExp.imgCount >= 3 && glossExp.hasScrollCss && glossExp.hasSwapCss,
      'GLOSS 2010 export bundles normal + hover PNGs & scrollbox/rollover CSS: ' + JSON.stringify(glossExp));

    // 4. WIN98 ARCHIVE · 复古桌面滚动窗 (sample:3) — Retro98 Scrollbox + 2 Hover-Swap Pixel Buttons + Marquee + Wobble + FairyDust + ClickSpark
    await page.locator('.top [data-a="home"]').click();
    await page.waitForSelector('[data-a="sample:3"]', { timeout: 8000 });
    await page.locator('[data-a="sample:3"]').click();
    await page.waitForSelector('#board', { timeout: 8000 });
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite .wc-sb-retro98', { timeout: 8000 });
    await page.waitForTimeout(450);

    // Move cursor & click inside preview (on empty Win98 teal desktop margin) to trigger Tinkerbell Fairy Dust + Clicksplosion
    await page.mouse.move(120, 180);
    await page.mouse.move(160, 260, { steps: 6 });
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(180);

    const win98Audit = await page.evaluate(() => {
      const sb = document.querySelector('.previewSite .wc-scrollbox.wc-sb-y.wc-sb-retro98');
      const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 40);
      if (sb) sb.scrollTop = 180;
      return {
        hasRetroScroll: !!sb,
        canScroll,
        scrollTop: sb ? sb.scrollTop : 0,
        swapButtons: document.querySelectorAll('.previewSite .wc-img-swap .wc-img-hover').length,
        hasMarquee: !!document.querySelector('.previewSite .wc-mq-text-track.wc-mq-left'),
        wobbleChars: document.querySelectorAll('.previewSite .wc-textfx-wobble .wc-wch').length,
        fxCanvases: document.querySelectorAll('canvas').length
      };
    });
    assert(win98Audit.hasRetroScroll && win98Audit.canScroll && win98Audit.scrollTop >= 100 && win98Audit.swapButtons === 2 && win98Audit.hasMarquee && win98Audit.wobbleChars > 10 && win98Audit.fxCanvases >= 1,
      'WIN98 ARCHIVE retro98 scrollbox, 2 rollover buttons, marquee, wobble chars & fairyDust/spark canvases active: ' + JSON.stringify(win98Audit));
    await snap('05-win98-scrollbox-marquee-wobble-sparkle.png');

    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board', { timeout: 6000 });

    // Verify Win98 Offline Export
    const win98Exp = await page.evaluate(() => {
      validate(doc);
      const files = staticFiles(doc);
      const html = new TextDecoder().decode(files['index.html']);
      return {
        hasCursorEffectsJs: !!files['assets/cursor-effects.js'],
        hasRetro98Css: html.includes('.wc-sb-retro98'),
        hasWobbleCss: html.includes('.wc-textfx-wobble'),
        hasFairyDustConfig: html.includes('"fairyDust"'),
        hasClickSparkConfig: html.includes('"spark"')
      };
    });
    assert(win98Exp.hasCursorEffectsJs && win98Exp.hasRetro98Css && win98Exp.hasWobbleCss && win98Exp.hasFairyDustConfig && win98Exp.hasClickSparkConfig,
      'WIN98 offline export packages cursor-effects.js + retro98 + wobble + fairyDust + clickSpark: ' + JSON.stringify(win98Exp));

    // 5. Editor Controls UI Audit (Scrollbox Inspector + Rollover Inspector + Site Effects Modal + Tiled Preset)
    await page.evaluate(() => {
      const sb = pg().layers.find(o => o.id.startsWith('w98-scroll-'));
      if (sb) selected(sb.id);
    });
    await page.waitForTimeout(150);
    const sbUiActive = await page.evaluate(() => ({
      yOn: !!document.querySelector('#right [data-a="setScrollBox:y"].on'),
      retroOn: !!document.querySelector('#right [data-a="setScrollSkin:retro98"].on')
    }));
    assert(sbUiActive.yOn && sbUiActive.retroOn, 'Right Inspector displays active Scrollbox y + retro98 controls: ' + JSON.stringify(sbUiActive));

    await page.evaluate(() => {
      const bw = pg().layers.find(o => o.id.startsWith('w98-bw-'));
      if (bw) selected(bw.id);
    });
    await page.waitForTimeout(150);
    const rollUi = await page.evaluate(() => !!document.querySelector('#right .imgRolloverBox .rollThumb'));
    assert(rollUi, 'Picture Inspector shows live hover-swap thumbnail & controls');

    // Open Site Settings -> Cursor & Effects tab
    await page.locator('.top [data-a^="openSiteSettings"]').click();
    await page.waitForSelector('#siteSettingsForm', { timeout: 5000 });
    await page.locator('[data-site-tab="cursor"]').click();
    await page.waitForTimeout(180);
    const fxModalAudit = await page.evaluate(() => ({
      cursorFx: document.querySelector('#siteCursorFx')?.value,
      clickFx: document.querySelector('#siteClickFx')?.value,
      ambientOptions: document.querySelectorAll('#siteAmbientFx option').length
    }));
    assert(fxModalAudit.cursorFx === 'fairyDust' && fxModalAudit.clickFx === 'spark' && fxModalAudit.ambientOptions >= 4,
      'Site Settings modal shows MIT cursor trails + ambient + click FX: ' + JSON.stringify(fxModalAudit));
    await snap('06-editor-scrollbox-rollover-sitefx-ui.png');
    await page.locator('#siteSettingsForm [data-a="cancel"]').click();
    await page.waitForTimeout(150);

    // Test 1-click Tiled Pattern Preset on empty canvas
    await page.evaluate(() => { sel = []; render(); });
    await page.waitForTimeout(150);
    await page.locator('#right [data-a="applyTiledPreset:dots"]').click();
    await page.waitForTimeout(200);
    const tiledOk = await page.evaluate(() => pageSurface(pg()).kind === 'image' && pageSurface(pg()).fit === 'tile');
    assert(tiledOk, '1-click tiled pattern preset applies seamlessly to page surface');

    assert(pageErrors.length === 0, `[${channel}] 0 pageErrors: ` + pageErrors.join('; '));
    assert(consoleErrors.length === 0, `[${channel}] 0 consoleErrors: ` + consoleErrors.join('; '));
    assert(externalRequests.length === 0, `[${channel}] 0 externalRequests: ` + externalRequests.join(', '));
    console.log(`=== [${channel}] ALL v1.8.0 CHECKS PASSED (0 errors, 0 external requests) ===`);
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
    console.log('\nALL_V18_TESTS_PASSED');
  } catch (err) {
    console.error('\nTEST FAILURE:', err);
    process.exitCode = 1;
  } finally {
    appSrv.server.close();
  }
})();
