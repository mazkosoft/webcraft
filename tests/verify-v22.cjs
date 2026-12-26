'use strict';
const fs = require('fs');
const path = require('path');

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
const OUT_DIR = process.env.V22_OUT_DIR || path.join(ROOT, 'tests', 'out-v22');
fs.mkdirSync(OUT_DIR, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

async function runBrowser(channel, appUrl, captureScreenshots) {
  console.log(`\n=== Running v2.2.0 Real-Browser UX, Responsive, Folders & 10-Template Suite on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);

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
    await page.screenshot({ path: path.join(OUT_DIR, name), timeout: 30000 });
    console.log(`  [screenshot] ${name}`);
  };

  try {
    // 1. Home Screen: 10 templates (incl. CARGO, BENTO, MAC OS X AQUA), categories & live search
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.studioFeature .card', { timeout: 12000 });
    await page.waitForTimeout(300);

    const homeInfo = await page.evaluate(() => {
      const titles = [...document.querySelectorAll('.studioFeature .card strong')].map(n => n.textContent.trim());
      const kits = Object.keys(window.WEBCRAFT_CSS_KITS || {});
      samples.forEach(s => validate(s));
      return { count: titles.length, titles, kits };
    });
    console.log('  [Home 10 templates]', JSON.stringify(homeInfo.titles));
    assert(homeInfo.count === 10, 'Expected 10 flagship templates on Home, got ' + homeInfo.count);
    assert(homeInfo.titles.some(t => t.includes('CARGO')), 'CARGO template must be preserved!');
    assert(homeInfo.titles.some(t => t.includes('MAC OS X')), 'MAC OS X Aqua template must be present!');
    assert(homeInfo.titles.some(t => t.includes('BENTO')), 'BENTO STUDIO template must be present!');
    assert(['98', 'xp', '7', 'system', 'aqua'].every(k => homeInfo.kits.includes(k)), 'All 5 offline CSS kits must load: ' + JSON.stringify(homeInfo.kits));

    // Test live template search without losing focus
    await page.fill('#sampleSearchInput', 'mac os');
    await page.waitForTimeout(150);
    const macHits = await page.locator('.studioFeature .card').count();
    assert(macHits === 2, 'Searching "mac os" should match MAC OS 7 & MAC OS X, got ' + macHits);
    await page.fill('#sampleSearchInput', 'cargo');
    await page.waitForTimeout(150);
    assert(await page.locator('.studioFeature .card').count() === 1, 'Searching "cargo" should match CARGO');
    await page.fill('#sampleSearchInput', '');
    await page.waitForTimeout(200);
    assert(await page.locator('.studioFeature .card').count() === 10, 'Clearing search should restore all 10 templates');
    await snap('01-home-10-templates-search-categories.png');

    // 2. Real-Browser Editor Responsive Check (1280x800 & 960x720) + Height Editing Unlock + 8 Handles!
    await page.locator('[data-a="sample:3"]').click(); // AURORA NOIR
    await page.waitForSelector('#board', { timeout: 10000 });
    await page.waitForTimeout(250);

    // Select an-nav (top navbar) and test shrinking H from 46 -> 36 and growing to 84!
    const heightTest = await page.evaluate(() => {
      const nav = pg().layers.find(o => o.id.startsWith('an-nav-'));
      selected(nav.id);
      render();
      const initH = resolved(nav).h;
      const handles = [...document.querySelectorAll('#board .bbox b[data-handle]')].map(b => b.dataset.handle);
      const hIn = document.querySelector('#right [data-val="h"]');
      hIn.value = '36';
      hIn.dispatchEvent(new Event('change', { bubbles: true }));
      const shrunkH = resolved(nav).h;
      const hIn2 = document.querySelector('#right [data-val="h"]');
      hIn2.value = '84';
      hIn2.dispatchEvent(new Event('change', { bubbles: true }));
      const grownH = resolved(nav).h;
      // Restore 46
      const hIn3 = document.querySelector('#right [data-val="h"]');
      hIn3.value = '46';
      hIn3.dispatchEvent(new Event('change', { bubbles: true }));
      return { initH, shrunkH, grownH, handles };
    });
    console.log('  [Height Unlock Test]', JSON.stringify(heightTest));
    assert(heightTest.initH === 46 && heightTest.shrunkH === 36 && heightTest.grownH === 84, 'Navbar height must shrink & grow freely without lock: ' + JSON.stringify(heightTest));
    assert(['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'].every(h => heightTest.handles.includes(h)), 'All 8 corner + edge resize handles expected');

    // Check narrow laptop viewports (1280x800 & 960x720): topbar must stay single-line 51px with zero clipping!
    for (const [vw, vh] of [[1280, 800], [960, 720]]) {
      await page.setViewportSize({ width: vw, height: vh });
      await page.waitForTimeout(200);
      const topMetrics = await page.evaluate(() => {
        const top = document.querySelector('header.top');
        const brand = top.querySelector('.brand').getBoundingClientRect();
        const exp = top.querySelector('[data-a="export"]').getBoundingClientRect();
        return { topH: Math.round(top.getBoundingClientRect().height), brandY: Math.round(brand.top), expY: Math.round(exp.top), expR: Math.round(exp.right), vw: window.innerWidth };
      });
      assert(topMetrics.topH <= 54 && topMetrics.brandY >= 0 && topMetrics.brandY < 25 && topMetrics.expY >= 0 && topMetrics.expR <= topMetrics.vw,
        `Topbar broken at ${vw}x${vh}: ${JSON.stringify(topMetrics)}`);
      if (vw === 1280) await snap('02-editor-1280px-clean-height-unlocked.png');
    }

    // 3. Component Library Search + Categories + Custom Folders!
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(150);
    await page.locator('#left [data-a="tab:styles"]').click();
    await page.waitForSelector('#compSearchInput', { timeout: 6000 });
    await page.waitForTimeout(200);

    // Search components
    await page.fill('#compSearchInput', 'win98');
    await page.waitForTimeout(120);
    const searchCount = await page.locator('#compShelfBody .modVisualCard').count();
    assert(searchCount >= 1, 'Component search for "win98" should find Win98 snippet card');
    await page.fill('#compSearchInput', '');
    await page.waitForTimeout(150);

    // Switch to Folders tab, create a custom folder & save current selection into it!
    await page.locator('[data-a="compStyleFilter:folders"]').click();
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      const flds = loadUserCompFolders();
      flds.push({ id: 'fld-test', name: '我的复古收藏', collapsed: false, items: [{ id: 'uc-demo', name: '极光顶栏导航', layers: cloneTree([pg().layers.find(o => o.id.startsWith('an-nav-'))], 0, 0, true), count: 1, created: Date.now() }] });
      saveUserCompFolders(flds);
      render();
    });
    await page.waitForSelector('.compFolder', { timeout: 6000 });
    const folderCount = await page.locator('.compFolder').count();
    assert(folderCount >= 2, 'Custom component folders should render cleanly, got ' + folderCount);
    await snap('03-component-library-search-and-folders.png');

    // Helper to preview, verify & export a template by index
    const previewTemplate = async (idx, snapName, expectedKit, extraFn) => {
      await page.evaluate(async () => { dirty = false; await home(); });
      await page.waitForSelector(`[data-a="sample:${idx}"]`, { timeout: 15000 });
      await page.locator(`[data-a="sample:${idx}"]`).click();
      await page.waitForSelector('#board', { timeout: 10000 });
      await page.waitForTimeout(200);
      await page.locator('.top [data-a="preview"]').click();
      await page.waitForSelector('.previewSite', { timeout: 10000 });
      await page.waitForTimeout(450);

      const audit = await page.evaluate((kit) => {
        const site = document.querySelector('.previewSite');
        const imgs = [...site.querySelectorAll('img')];
        const broken = imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.alt);
        const kitOk = kit ? site.classList.contains('wc-kit-' + kit) : !/wc-kit-/.test(site.className);
        return { imgCount: imgs.length, broken, kitOk };
      }, expectedKit);
      assert(audit.broken.length === 0 && audit.kitOk, `${snapName} audit failed: ${JSON.stringify(audit)}`);
      if (extraFn) await extraFn();
      await snap(snapName);

      await page.locator('[data-a="exitPreview"]').click();
      await page.waitForSelector('#board', { timeout: 8000 });
      const exp = await page.evaluate((kit) => {
        validate(doc);
        const files = staticFiles(doc);
        const html = new TextDecoder().decode(files['index.html']);
        return { files: Object.keys(files).length, kitBundled: kit ? !!files[`assets/kit-${kit}.css`] && html.includes(`assets/kit-${kit}.css`) : true };
      }, expectedKit);
      assert(exp.kitBundled, `${snapName} offline export kit check failed: ${JSON.stringify(exp)}`);
      console.log(`  [PASS] ${snapName} -> imgs:${audit.imgCount}, exportFiles:${exp.files}`);
    };

    // 4. NAVI ANGEL (Rebuilt True Sculpted Pearl-White Hardware!) — index 4
    await previewTemplate(4, '04-navi-angel-true-pearl-hardware.png', null);

    // 5. WIN7 PORTAL (True Translucent Frosted Aero Glass!) — index 5
    await previewTemplate(5, '05-win7-portal-true-translucent-glass.png', '7', async () => {
      const glass = await page.evaluate(() => {
        const w = document.querySelector('.previewSite .window.glass.active');
        const cs = w ? getComputedStyle(w) : null;
        const csa = w ? getComputedStyle(w, '::after') : null;
        const bd = document.querySelector('.previewSite .window-body');
        const bdBg = bd ? getComputedStyle(bd).backgroundColor : '';
        const backdrop = (cs?.backdropFilter && cs.backdropFilter !== 'none') ? cs.backdropFilter : (csa?.backdropFilter || '');
        return { backdrop, bdBg };
      });
      console.log('  [7.css True Glass]', JSON.stringify(glass));
      assert(glass.backdrop.includes('blur') && glass.bdBg.includes('rgba'), '7.css .window.glass must render true translucent blur glass: ' + JSON.stringify(glass));
    });

    // 6. MAC OS 7 (Fixed Zero-Clipping Clean 1-Bit!) — index 8
    await previewTemplate(8, '06-macos7-fixed-clean-1bit.png', 'system');

    // 7. MAC OS X AQUA (Brand-New Tiger Aqua Portal!) — index 9
    await previewTemplate(9, '07-macos-x-aqua-tiger-portal.png', 'aqua', async () => {
      const aq = await page.evaluate(() => {
        const lights = document.querySelectorAll('.previewSite .aqua-dot').length;
        const sc = document.querySelector('.previewSite .aqua-scroll');
        const canScroll = !!(sc && sc.scrollHeight > sc.clientHeight + 20);
        return { lights, canScroll, metal: !!document.querySelector('.previewSite .aqua-metal') };
      });
      assert(aq.lights >= 12 && aq.canScroll && aq.metal, 'MAC OS X Aqua check failed: ' + JSON.stringify(aq));
    });

    // 8. BENTO STUDIO (Brand-New Modern Framer-Style Portfolio!) — index 2
    await previewTemplate(2, '08-bento-studio-modern-portfolio.png', null);

    assert(pageErrors.length === 0, 'Zero pageerror expected: ' + JSON.stringify(pageErrors));
    assert(consoleErrors.length === 0, 'Zero console.error expected: ' + JSON.stringify(consoleErrors));
    assert(externalRequests.length === 0, 'Zero external requests expected: ' + JSON.stringify(externalRequests));
    console.log(`=== [${channel}] ALL v2.2.0 CHECKS PASSED (0 errors, 0 external requests) ===`);
  } finally {
    await browser.close();
  }
}

(async () => {
  const appUrl = 'http://127.0.0.1:12898/';
  await runBrowser('chrome', appUrl, true);
  await runBrowser('msedge', appUrl, false);
  console.log('\nALL v2.2.0 VERIFICATION SUITES PASSED ON CHROME & EDGE!');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
