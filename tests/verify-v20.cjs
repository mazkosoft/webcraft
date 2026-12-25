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
const OUT_DIR = process.env.V20_OUT_DIR || path.join(ROOT, 'tests', 'out-v20');
fs.mkdirSync(OUT_DIR, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

async function runBrowser(channel, appUrl, captureScreenshots) {
  console.log(`\n=== Running v2.0.0 6-Website Overhaul Suite on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);

  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];
  page.on('pageerror', e => { console.error('  [PAGEERROR]', e.message); pageErrors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error') { console.error('  [CONSOLE_ERR]', m.text()); consoleErrors.push(m.text()); } });
  page.on('request', req => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) externalRequests.push(u);
  });

  const snap = async (name, fullPage = false) => {
    if (!captureScreenshots) return;
    await page.screenshot({ path: path.join(OUT_DIR, name), fullPage, timeout: 30000 });
    console.log(`  [screenshot] ${name}`);
  };

  try {
    // 1. Home Screen: 8 showcase templates + category filter tabs
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.studioFeature .card', { timeout: 10000 });
    await page.waitForTimeout(350);

    const homeAudit = await page.evaluate(() => {
      const titles = [...document.querySelectorAll('.studioFeature .card strong')].map(n => n.textContent.trim());
      const tabs = [...document.querySelectorAll('.sampleFilterRow button')].map(b => b.textContent.trim());
      // Validate ALL 8 samples and audit forbidden coffee-cup reuse & retro CSS rules
      const report = samples.map((s, idx) => {
        validate(s);
        const allLayers = s.pages.flatMap(p => p.layers || []);
        const imgSources = allLayers.filter(o => o.kind === 'image').map(o => o.source);
        const hasCoffee = imgSources.includes('paper-still-life');
        return { idx, id: s.id, name: s.name, cssKits: s.cssKits || [], hasCoffee, pageCount: s.pages.length };
      });
      return { titles, tabs, report };
    });
    console.log('  [homeAudit]', JSON.stringify(homeAudit.titles));
    assert(homeAudit.titles.length === 8, 'Home should display all 8 flagship showcase templates, got ' + homeAudit.titles.length);
    assert(homeAudit.tabs.length === 3, 'Home should display 3 category filter pills');

    // Enforce user's strict aesthetic constraints
    const auroraRec = homeAudit.report.find(r => r.id === 'tpl-aurora-noir-v1');
    const naviRec = homeAudit.report.find(r => r.id === 'tpl-navi-angel-v1');
    const win7Rec = homeAudit.report.find(r => r.id === 'tpl-win7-aero-v1');
    const win98Rec = homeAudit.report.find(r => r.id === 'tpl-win98-archive-v1');
    const winXpRec = homeAudit.report.find(r => r.id === 'tpl-winxp-luna-v1');
    const macRec = homeAudit.report.find(r => r.id === 'tpl-mac-classic-v1');
    assert(auroraRec && auroraRec.cssKits.length === 0 && !auroraRec.hasCoffee, 'AURORA NOIR must NOT use retro OS CSS and must NOT use coffee cup');
    assert(naviRec && naviRec.cssKits.length === 0 && !naviRec.hasCoffee, 'NAVI ANGEL must NOT use retro OS CSS and must NOT use coffee cup');
    assert(win7Rec && win7Rec.cssKits.includes('7') && !win7Rec.hasCoffee, 'WIN7 PORTAL must use 7.css and must NOT use coffee cup');
    assert(win98Rec && win98Rec.cssKits.includes('98') && !win98Rec.hasCoffee, 'WIN98 BUNKER must use 98.css and must NOT use coffee cup');
    assert(winXpRec && winXpRec.cssKits.includes('xp') && !winXpRec.hasCoffee, 'WINXP LUNA must use xp.css and must NOT use coffee cup');
    assert(macRec && macRec.cssKits.includes('system') && !macRec.hasCoffee, 'MAC OS 7 must use system.css and must NOT use coffee cup');

    // Test Home category filter tabs work and restore All
    await page.locator('[data-a="sampleCat:retro"]').click();
    await page.waitForTimeout(150);
    const retroCount = await page.locator('.studioFeature .card').count();
    assert(retroCount === 4, 'Retro CSS filter should show 4 retro OS templates, got ' + retroCount);
    await page.locator('[data-a="sampleCat:native"]').click();
    await page.waitForTimeout(150);
    const nativeCount = await page.locator('.studioFeature .card').count();
    assert(nativeCount === 4, 'Native filter should show 4 non-retro templates, got ' + nativeCount);
    await page.locator('[data-a="sampleCat:all"]').click();
    await page.waitForTimeout(250);
    await snap('01-home-8-templates-gallery.png');

    // Helper to open template by sample index, preview, verify, export & snap!
    const verifyTemplate = async (idx, expectedKit, snapName, customCheck) => {
      await page.locator(`[data-a="sample:${idx}"]`).click();
      await page.waitForSelector('#board', { timeout: 10000 });
      await page.waitForTimeout(250);
      await page.locator('.top [data-a="preview"]').click();
      await page.waitForSelector('.previewSite', { timeout: 10000 });
      await page.waitForTimeout(500);

      // Hide floating preview chrome pill temporarily? No, keep authentic preview view (or check clean full site)
      const checkRes = await page.evaluate((kit) => {
        const site = document.querySelector('.previewSite');
        const imgs = [...site.querySelectorAll('img')];
        const brokenImgs = imgs.filter(im => !im.complete || im.naturalWidth === 0).map(im => im.alt || im.src.slice(0, 40));
        const hasKitClass = kit ? site.classList.contains('wc-kit-' + kit) : !/wc-kit-/.test(site.className);
        return { imgCount: imgs.length, brokenImgs, hasKitClass, siteClass: site.className };
      }, expectedKit);
      assert(checkRes.brokenImgs.length === 0, `${snapName} has broken images: ${JSON.stringify(checkRes.brokenImgs)}`);
      assert(checkRes.hasKitClass, `${snapName} kit class mismatch: ${checkRes.siteClass}`);

      if (customCheck) await customCheck();
      await snap(snapName);

      // Exit preview & test offline export staticFiles(doc)
      await page.locator('[data-a="exitPreview"]').click();
      await page.waitForSelector('#board', { timeout: 8000 });
      const expRes = await page.evaluate((kit) => {
        validate(doc);
        const files = staticFiles(doc);
        const html = new TextDecoder().decode(files['index.html']);
        const hasExternal = /<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["']https?:\/\/|url\(["']?https?:\/\//i.test(html);
        return {
          fileCount: Object.keys(files).length,
          hasKitFile: kit ? !!files[`assets/kit-${kit}.css`] : true,
          linksKit: kit ? html.includes(`assets/kit-${kit}.css`) : !html.includes('assets/kit-'),
          hasExternal
        };
      }, expectedKit);
      assert(expRes.hasKitFile && expRes.linksKit && !expRes.hasExternal, `${snapName} offline export check failed: ${JSON.stringify(expRes)}`);
      console.log(`  [PASS] ${snapName} -> imgs:${checkRes.imgCount}, exportFiles:${expRes.fileCount}`);

      await page.evaluate(async () => { dirty = false; await home(); });
      await page.waitForSelector('.studioFeature .card', { timeout: 15000 });
      await page.waitForTimeout(180);
    };

    // 2. AURORA NOIR (index 2, NO retro OS CSS)
    await verifyTemplate(2, null, '02-aurora-noir-dark-glass.png', async () => {
      const a = await page.evaluate(() => {
        const sb = document.querySelector('.previewSite .wc-scrollbox');
        const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 20);
        if (sb) sb.scrollTop = 90;
        return { canScroll, scrollTop: sb ? sb.scrollTop : 0, hasHoverSwap: !!document.querySelector('.previewSite .wc-img-swap .wc-img-hover'), hasMarquee: !!document.querySelector('.previewSite .wc-mq-text-track') };
      });
      assert(a.canScroll && a.scrollTop > 30 && a.hasHoverSwap && a.hasMarquee, 'AURORA NOIR audit failed: ' + JSON.stringify(a));
    });

    // 3. NAVI ANGEL (index 3, NO retro OS CSS)
    await verifyTemplate(3, null, '03-navi-angel-y2k-pearl.png', async () => {
      const a = await page.evaluate(() => {
        const sb = document.querySelector('.previewSite .wc-scrollbox');
        const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 20);
        if (sb) sb.scrollTop = 100;
        return { canScroll, scrollTop: sb ? sb.scrollTop : 0, hasMarquee: !!document.querySelector('.previewSite .wc-mq-text-track') };
      });
      assert(a.canScroll && a.scrollTop > 30 && a.hasMarquee, 'NAVI ANGEL audit failed: ' + JSON.stringify(a));
    });

    // 4. WIN7 PORTAL (index 4, real 7.css, light luminous Aero)
    await verifyTemplate(4, '7', '04-win7-portal-7css-light-aero.png', async () => {
      const a = await page.evaluate(() => {
        const sb = document.querySelector('.previewSite .has-scrollbar');
        const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 20);
        if (sb) sb.scrollTop = 100;
        return { canScroll, scrollTop: sb ? sb.scrollTop : 0, glassWins: document.querySelectorAll('.previewSite .window.glass').length, pbs: document.querySelectorAll('.previewSite [role="progressbar"]').length };
      });
      assert(a.canScroll && a.scrollTop > 30 && a.glassWins >= 5 && a.pbs >= 2, 'WIN7 PORTAL audit failed: ' + JSON.stringify(a));
    });

    // 5. WIN98 BUNKER (index 5, real 98.css, freeform overlapping desktop)
    await verifyTemplate(5, '98', '05-win98-bunker-98css-overlapping.png', async () => {
      const a = await page.evaluate(() => {
        const sb = document.querySelector('.previewSite .wc-98-scroll');
        const canScroll = !!(sb && sb.scrollHeight > sb.clientHeight + 20);
        if (sb) sb.scrollTop = 120;
        return { canScroll, scrollTop: sb ? sb.scrollTop : 0, wins: document.querySelectorAll('.previewSite .window').length, hasTree: !!document.querySelector('.previewSite ul.tree-view'), swaps: document.querySelectorAll('.previewSite .wc-img-swap .wc-img-hover').length };
      });
      assert(a.canScroll && a.scrollTop > 40 && a.wins >= 5 && a.hasTree && a.swaps === 2, 'WIN98 BUNKER audit failed: ' + JSON.stringify(a));
    });

    // 6. WINXP LUNA (index 6, real XP.css, Bliss desktop)
    await verifyTemplate(6, 'xp', '06-winxp-luna-xpcss-bliss.png', async () => {
      const a = await page.evaluate(() => {
        const wins = document.querySelectorAll('.previewSite .window').length;
        const tabs = document.querySelectorAll('.previewSite [role="tablist"] button').length;
        return { wins, tabs, hasMarquee: !!document.querySelector('.previewSite .wc-mq-text-track') };
      });
      assert(a.wins >= 4 && a.tabs >= 3 && a.hasMarquee, 'WINXP LUNA audit failed: ' + JSON.stringify(a));
    });

    // 7. MAC OS 7 (index 7, real system.css, 1-bit overlapping desktop)
    await verifyTemplate(7, 'system', '07-macos7-systemcss-overlapping.png', async () => {
      const a = await page.evaluate(() => {
        const wins = document.querySelectorAll('.previewSite .window, .previewSite .standard-dialog').length;
        const panes = [...document.querySelectorAll('.previewSite .window-pane')];
        const sb = panes.find(el => el.scrollHeight > el.clientHeight + 20);
        if (sb) sb.scrollTop = 90;
        return { wins, canScroll: !!sb, scrollTop: sb ? sb.scrollTop : 0 };
      });
      assert(a.wins >= 5 && a.canScroll && a.scrollTop > 30, 'MAC OS 7 audit failed: ' + JSON.stringify(a));
    });

    assert(pageErrors.length === 0, 'Zero pageerror expected, got: ' + JSON.stringify(pageErrors));
    assert(consoleErrors.length === 0, 'Zero console.error expected, got: ' + JSON.stringify(consoleErrors));
    assert(externalRequests.length === 0, 'Zero external CDN/HTTP requests expected, got: ' + JSON.stringify(externalRequests));
    console.log(`=== [${channel}] ALL v2.0.0 CHECKS PASSED (0 errors, 0 external requests) ===`);
  } finally {
    await browser.close();
  }
}

(async () => {
  const appUrl = 'http://127.0.0.1:12898/';
  await runBrowser('chrome', appUrl, true);
  await runBrowser('msedge', appUrl, false);
  console.log('\nALL v2.0.0 VERIFICATION SUITES PASSED ON CHROME & EDGE!');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
