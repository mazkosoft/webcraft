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
const OUT_DIR = process.env.V17_OUT_DIR || path.join(ROOT, 'tests', 'out-v17');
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
  console.log(`\n=== Running v1.7.0 Full Suite on [${channel}] ===`);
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
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-a="sample:1"]', { timeout: 8000 });

    // 1. Open CARGO (sample:1) & verify Unified Motion UI + Sticky + Anchor Scroll + Lightbox
    await page.locator('[data-a="sample:1"]').click();
    await page.waitForSelector('#board', { timeout: 8000 });
    await page.waitForTimeout(250);

    // Select sticky nav (cg-nav-*) and open reuse tab
    const msIds = await page.evaluate(() => {
      const spine = pg().layers.find(o => o.id.startsWith('cg-nav-'));
      const name = pg().layers.find(o => o.id.startsWith('cg-brand-'));
      const exph = pg().layers.find(o => o.id.startsWith('cg-idx-'));
      if (spine) selected(spine.id);
      return { spine: spine?.id, name: name?.id, exph: exph?.id };
    });
    assert(msIds.spine && msIds.name && msIds.exph, 'Found CARGO sticky & anchor dynamic IDs: ' + JSON.stringify(msIds));
    await page.waitForTimeout(150);
    await page.locator('#right [data-work-shell-tab="reuse"]').click();
    await page.waitForTimeout(200);

    const motionPanelAudit = await page.evaluate(() => ({
      hasLegacyAddMotion: !!document.querySelector('#right [data-a="addMotion"]'),
      hasStickyCtrl: !!document.querySelector('#right [data-a="animSticky:top"]'),
      hasAnchorSelect: !!document.querySelector('#right [data-anim-sel="anchorTarget"]'),
      stickyActive: !!document.querySelector('#right [data-a="animSticky:top"].on')
    }));
    assert(!motionPanelAudit.hasLegacyAddMotion, 'Legacy competing + 添加动效 button retired: ' + JSON.stringify(motionPanelAudit));
    assert(motionPanelAudit.hasStickyCtrl && motionPanelAudit.hasAnchorSelect && motionPanelAudit.stickyActive,
      'Sticky & Anchor controls active on MONO SPLIT leftSpine: ' + JSON.stringify(motionPanelAudit));
    await snap('01-unified-motion-sticky-anchor-panel.png');

    // Open Preview -> test lockstep Sticky, Anchor smooth scroll, and Image Lightbox
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewFrame .previewSite', { timeout: 8000 });
    await page.waitForTimeout(450);

    const stickyBefore = await page.evaluate((ids) => {
      const pf = document.querySelector('.previewFrame');
      const spine = pf.querySelector(`[data-wc-sec-id="${ids.spine}"]`);
      const name = pf.querySelector(`[data-wc-sec-id="${ids.name}"]`);
      return {
        pfTop: pf.getBoundingClientRect().top,
        spineTop: spine ? spine.getBoundingClientRect().top : -999,
        nameTop: name ? name.getBoundingClientRect().top : -999
      };
    }, msIds);

    await page.evaluate(() => {
      const pf = document.querySelector('.previewFrame');
      pf.scrollTop = 520;
      pf.dispatchEvent(new Event('scroll'));
    });
    await page.waitForTimeout(250);

    const stickyAfter = await page.evaluate((ids) => {
      const pf = document.querySelector('.previewFrame');
      const spine = pf.querySelector(`[data-wc-sec-id="${ids.spine}"]`);
      const name = pf.querySelector(`[data-wc-sec-id="${ids.name}"]`);
      return {
        scrollTop: pf.scrollTop,
        pfTop: pf.getBoundingClientRect().top,
        spineTop: spine ? spine.getBoundingClientRect().top : -999,
        nameTop: name ? name.getBoundingClientRect().top : -999,
        spineTranslate: spine ? spine.style.translate : '',
        nameTranslate: name ? name.style.translate : ''
      };
    }, msIds);
    assert(stickyAfter.scrollTop >= 200, 'Preview frame actually scrolled: ' + stickyAfter.scrollTop);
    assert(stickyAfter.spineTranslate.includes('px') && stickyAfter.nameTranslate === stickyAfter.spineTranslate,
      'Sticky spine & child name move in exact lockstep: ' + JSON.stringify(stickyAfter));
    assert(Math.abs((stickyAfter.spineTop - stickyAfter.pfTop) - (stickyBefore.spineTop - stickyBefore.pfTop)) < 25,
      'Sticky leftSpine stays pinned near top on scroll: before=' + JSON.stringify(stickyBefore) + ' after=' + JSON.stringify(stickyAfter));
    await snap('02-mono-split-sticky-scrolled.png');

    // Test in-page smooth anchor scroll: reset scrollTop to 0, click 02 EXPERIENCE
    await page.evaluate(() => {
      const pf = document.querySelector('.previewFrame');
      pf.scrollTop = 0;
      pf.dispatchEvent(new Event('scroll'));
    });
    await page.waitForTimeout(150);
    await page.locator(`.previewFrame [data-wc-scroll-to="${msIds.exph}"]`).click();
    await page.waitForTimeout(650);
    const anchorScrollTop = await page.evaluate(() => document.querySelector('.previewFrame').scrollTop);
    assert(anchorScrollTop > 120, 'Clicking 02 EXPERIENCE smoothly scrolled preview frame to EXPERIENCE section (scrollTop=' + anchorScrollTop + ')');

    // Scroll back up to hardware photo & test Image Lightbox
    await page.evaluate(() => {
      const pf = document.querySelector('.previewFrame');
      pf.scrollTop = 0;
      pf.dispatchEvent(new Event('scroll'));
    });
    await page.waitForTimeout(150);
    const lbTarget = page.locator('.previewFrame [data-wc-lightbox]').first();
    assert(await lbTarget.count() === 1, 'MONO SPLIT preview has lightbox-enabled showcase photo');
    await lbTarget.click();
    await page.waitForSelector('.wc-lightbox-overlay', { timeout: 5000 });
    await page.waitForTimeout(200);
    const lbVisible = await page.evaluate(() => {
      const ov = document.querySelector('.wc-lightbox-overlay');
      const im = ov && ov.querySelector('img');
      return !!(ov && im && im.getBoundingClientRect().width > 200);
    });
    assert(lbVisible, 'Full-screen image lightbox opened with crisp zoomed image');
    await snap('03-mono-split-image-lightbox.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert(await page.locator('.wc-lightbox-overlay').count() === 0, 'Escape closed image lightbox cleanly');

    // Exit preview & verify offline export includes sticky/anchor/lightbox attributes + runtime
    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board', { timeout: 8000 });
    const exportAudit = await page.evaluate(() => {
      validate(doc);
      const files = staticFiles();
      const html = new TextDecoder('utf-8').decode(files['index.html']);
      return {
        hasSticky: html.includes('data-wc-sticky='),
        hasScrollTo: html.includes('data-wc-scroll-to='),
        hasLightbox: html.includes('data-wc-lightbox='),
        hasLightboxCss: html.includes('.wc-lightbox-overlay')
      };
    });
    assert(exportAudit.hasSticky && exportAudit.hasScrollTo && exportAudit.hasLightbox && exportAudit.hasLightboxCss,
      'Offline export includes sticky + anchor scroll + lightbox runtime: ' + JSON.stringify(exportAudit));

    // 2. Test Advanced PrismJS Code Workbench (Top Bar 源码)
    await page.locator('.top [data-a="openCodeWorkbench"]').click();
    await page.waitForSelector('.cwShell', { timeout: 6000 });
    await page.waitForTimeout(300);

    // Edit CSS first so PrismJS highlights CSS tokens live, switch to Mobile 390px split preview
    const customCss = '/* Webcraft v1.7 custom accent */\nbody {\n  outline: 3px solid #5eead4;\n  outline-offset: -3px;\n}\n';
    await page.fill('#cwInput', customCss);
    await page.waitForTimeout(450);

    const cwInit = await page.evaluate(() => ({
      prismLoaded: typeof window.Prism !== 'undefined',
      hasTokens: document.querySelectorAll('#cwHighlight .token').length > 3,
      gutterText: document.querySelector('#cwGutter')?.textContent || '',
      hasIframe: !!document.querySelector('#cwPreviewFrame')
    }));
    assert(cwInit.prismLoaded && cwInit.hasTokens && cwInit.gutterText.includes('4') && cwInit.hasIframe,
      'PrismJS Code Workbench rendered with syntax tokens, synced gutter, and live split preview: ' + JSON.stringify(cwInit));

    await page.locator('.cwShell [data-cw-dev="mobile"]').click();
    await page.waitForTimeout(250);
    await snap('05-prism-code-workbench-split.png');

    await page.locator('.cwShell [data-cw-tab="html"]').click();
    await page.waitForTimeout(200);
    const htmlTokens = await page.evaluate(() => document.querySelectorAll('#cwHighlight .token').length);
    assert(htmlTokens > 20, 'HTML full-source tab highlights markup with PrismJS tokens (count=' + htmlTokens + ')');

    await page.locator('.cwShell [data-cw-tab="css"]').click();
    await page.waitForTimeout(100);
    await page.locator('.cwShell [data-cw-apply]').click();
    await page.waitForTimeout(200);
    const savedOverride = await page.evaluate(() => {
      validate(doc);
      return (doc.customCode?.head || '').includes('data-wc-code-override') && (doc.customCode?.head || '').includes('#5eead4');
    });
    assert(savedOverride, 'Code Workbench saved CSS override cleanly into doc.customCode.head');
    await page.evaluate(() => { if (modal.open) modal.close(); });
    await page.waitForTimeout(150);

    // 3. Test External HTML Style Fidelity (Gradient / Glass / Shadow / Inline SVG) + Single-HTML Retouch via REAL UI + JS/React SPA Hydration via REAL UI
    const richCheck = await page.evaluate(async () => {
      const { importHTMLFolder } = await import('./static-html-import.js');
      const richHtml = `<!doctype html><html><body style="margin:0;background:#090d16;width:1440px;min-height:900px;font-family:sans-serif">
        <div style="position:relative;margin:48px auto;width:980px;padding:40px;border-radius:18px;background:linear-gradient(135deg,#0ea5e9,#6366f1);box-shadow:0 24px 48px rgba(0,0,0,0.4)">
          <h1 style="margin:0 0 12px;color:#fff;font-size:46px">External CSS Fidelity Test</h1>
          <div style="display:inline-flex;align-items:center;gap:12px;padding:14px 20px;border-radius:12px;background:rgba(255,255,255,0.16);backdrop-filter:blur(12px)">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#ffffff" stroke-width="2.5"/></svg>
            <span style="color:#fff;font-size:16px">Glass Badge + Inline SVG</span>
          </div>
        </div></body></html>`;
      const f1 = new File([richHtml], 'rich.html', { type: 'text/html' });
      const resRich = await importHTMLFolder([f1], { width: 1440 });
      const richItems = resRich.project.pages[0].nodes || [];
      const hasLinear = richItems.some(o => String(o.style?.background || '').includes('linear-gradient'));
      const hasBackdrop = richItems.some(o => Number(o.style?.backdropBlur || 0) >= 8);
      const hasShadow = richItems.some(o => o.style?.shadow && o.style.shadow !== 'none');
      const hasSvgImg = richItems.some(o => o.type === 'image') && (resRich.project.assets || []).some(a => String(a.data || '').startsWith('data:image/'));
      return { hasLinear, hasBackdrop, hasShadow, hasSvgImg, nodeCount: richItems.length };
    });
    assert(richCheck.hasLinear && richCheck.hasBackdrop && richCheck.hasShadow && richCheck.hasSvgImg,
      'Rich external HTML extracts linear-gradient, backdrop-filter, box-shadow & inline SVG: ' + JSON.stringify(richCheck));

    // Single-HTML Retouch via REAL UI (保留原站，只改图文)
    await page.evaluate(() => {
      const fSolo = new File(['<!doctype html><html><head><meta charset="utf-8"></head><body><main><h1>Solo Page</h1><button>Contact Me</button></main></body></html>'], 'solo.html', { type: 'text/html' });
      openStaticHTML(fSolo);
    });
    await page.waitForSelector('#modal [data-a="htmlIntentSource"]', { timeout: 5000 });
    await page.locator('#modal [data-a="htmlIntentSource"]').click();
    await page.waitForSelector('#modal [data-a="htmlRetouch"]', { timeout: 5000 });
    await page.locator('#modal [data-a="htmlRetouch"]').click();
    await page.waitForTimeout(400);
    const retouchHasButton = await page.evaluate(() => (document.querySelector('#modal')?.textContent || '').includes('Contact Me'));
    assert(retouchHasButton, 'Single-HTML Retouch UI opens and exposes editable <button> Contact Me');
    await page.evaluate(() => { if (modal.open) modal.close(); });
    await page.waitForTimeout(150);

    // Real UI flow for JS/React/Vue SPA Hydrated Import -> Converts to native Webcraft paints & layers!
    await page.evaluate(() => {
      const spaHtml = `<!doctype html><html><body style="margin:0;background:#0b1120;color:#f8fafc;font-family:system-ui,sans-serif">
        <div id="root"></div>
        <script>
          setTimeout(function(){
            document.getElementById('root').innerHTML =
              '<div style="width:1040px;margin:64px auto;padding:52px;border-radius:20px;background:linear-gradient(135deg,#111827,#1e293b);border:1px solid rgba(148,163,184,0.28);box-shadow:0 28px 60px rgba(0,0,0,0.45)">' +
              '<p style="margin:0 0 12px;color:#38bdf8;font-size:13px;letter-spacing:2px;font-weight:700">REACT / SPA HYDRATED SNAPSHOT</p>' +
              '<h1 style="margin:0 0 18px;color:#f8fafc;font-size:52px;line-height:1.15">Hydrated React SPA Portfolio</h1>' +
              '<p style="margin:0 0 28px;color:#cbd5e1;font-size:18px;line-height:1.65;max-width:680px">Dynamically mounted by client-side JavaScript inside a sandboxed iframe, then converted into native editable Webcraft layers with gradients and shadows intact.</p>' +
              '<a style="display:inline-block;padding:14px 28px;border-radius:999px;background:linear-gradient(90deg,#38bdf8,#818cf8);color:#0f172a;font-weight:700;font-size:15px">Inspect Editable Layers</a>' +
              '</div>';
          }, 50);
        </script>
      </body></html>`;
      const fSpa = new File([spaHtml], 'spa.html', { type: 'text/html' });
      openStaticHTML(fSpa);
    });
    await page.waitForSelector('#modal [data-a="htmlIntentStatic"]', { timeout: 5000 });
    assert(await page.locator('#modal [data-a="htmlIntentCode"]').count() === 1, 'Import modal shows 3rd mode: 高级源码工作台直编');
    await page.locator('#modal [data-a="htmlIntentStatic"]').click();
    await page.waitForSelector('#staticRunJs', { timeout: 5000 });
    await page.check('#staticRunJs');
    await page.locator('#modal [data-a="htmlMeasure"]').click();
    try {
      await page.waitForSelector('#modal [data-a="htmlCommit"]', { timeout: 8000 });
    } catch (e) {
      const modalTxt = await page.evaluate(() => document.querySelector('#modal')?.innerText || '(no modal)');
      throw new Error('htmlCommit did not appear; modal text was: ' + modalTxt);
    }
    await page.locator('#modal [data-a="htmlCommit"]').click();
    await page.waitForTimeout(400);

    const spaAudit = await page.evaluate(() => {
      const layers = pg().layers;
      const texts = layers.filter(o => o.kind === 'text').map(o => o.text);
      const hasLinear = layers.some(o => (o.paints || []).some(p => p.type === 'linear'));
      const hasShadow = layers.some(o => (o.paints || []).some(p => p.type === 'shadow'));
      return {
        layerCount: layers.length,
        hasTitle: texts.some(t => t.includes('Hydrated React SPA Portfolio')),
        hasCta: texts.some(t => t.includes('Inspect Editable Layers')),
        hasLinear, hasShadow
      };
    });
    assert(spaAudit.hasTitle && spaAudit.hasCta && spaAudit.hasLinear && spaAudit.hasShadow,
      'JS/React SPA hydrated snapshot converted via real UI with native linear-gradient & shadow paints: ' + JSON.stringify(spaAudit));
    await snap('04-imported-react-spa-hydrated.png');

    // 4. Test Upgraded Multi-Guide Practice + Curated Offline Photography in Left 素材 Panel
    await page.locator('.top [data-a="home"]').click();
    await page.waitForSelector('[data-a="practice"]', { timeout: 8000 });
    await page.locator('[data-a="practice"]').click();
    await page.waitForSelector('.pathCard', { timeout: 8000 });
    await page.locator('[data-a="lessonZoneDone"]').click();
    await page.waitForTimeout(150);
    await page.locator('#right [data-a="paperMode:linear"]').click();
    await page.waitForTimeout(150);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    const blueprintCount = await page.locator('#board .lessonBlueprint').count();
    assert(blueprintCount === 2, 'Step 3 practice canvas shows 2 designer proportion guides (nav + hero), got ' + blueprintCount);

    // Open Left 素材 tab and insert curated offline photo
    await page.locator('#left [data-a="tab:assets"]').click();
    await page.waitForTimeout(200);
    const curatedCount = await page.locator('#left .curatedAssetCell').count();
    assert(curatedCount === 3, 'Left 素材 panel offers all 3 curated offline editorial photos (count=' + curatedCount + ')');
    await snap('06-practice-guides-and-curated-assets.png');

    await page.locator('#left [data-a="curatedPhoto:editorial-arch"]').click();
    await page.waitForTimeout(200);
    const placedPhotoAudit = await page.evaluate(() => {
      const imgLayer = pg().layers.find(o => o.kind === 'image');
      return imgLayer ? { source: imgLayer.source, lightbox: !!imgLayer.lightbox, r: imgLayer.r } : null;
    });
    assert(placedPhotoAudit && placedPhotoAudit.source === 'editorial-arch' && placedPhotoAudit.lightbox,
      'Clicking curated photo inserts editorial-arch with lightbox enabled: ' + JSON.stringify(placedPhotoAudit));

    assert(pageErrors.length === 0, `[${channel}] 0 pageErrors: ` + pageErrors.join('; '));
    assert(consoleErrors.length === 0, `[${channel}] 0 consoleErrors: ` + consoleErrors.join('; '));
    assert(externalRequests.length === 0, `[${channel}] 0 externalRequests: ` + externalRequests.join(', '));
    console.log(`=== [${channel}] ALL v1.7.0 CHECKS PASSED (0 errors, 0 external requests) ===`);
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
    console.log('\nALL_V17_TESTS_PASSED');
  } catch (err) {
    console.error('\nTEST FAILURE:', err);
    process.exitCode = 1;
  } finally {
    appSrv.server.close();
  }
})();
