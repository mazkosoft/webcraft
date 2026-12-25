'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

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
if (!playwright) { console.error('Playwright not found'); process.exit(1); }

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = process.env.V12P_OUT_DIR || path.join(ROOT, 'tests', 'out-v12-polish');
fs.mkdirSync(OUT_DIR, { recursive: true });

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

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

async function runBrowser(channel, appUrl, captureScreenshots) {
  console.log(`\n=== Running V1.2 Polish Verification on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];

  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('request', req => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) externalRequests.push(u);
  });

  const snap = async (filename) => {
    if (!captureScreenshots) return;
    await page.screenshot({ path: path.join(OUT_DIR, filename) });
    console.log(`  [screenshot] ${filename}`);
  };

  try {
    // 1. Home: verify zero raw HTML tags in ANY button title / aria-label
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('.home .starts button', { timeout: 8000 });
    const badTooltips = await page.evaluate(() => {
      return [...document.querySelectorAll('button[title],button[aria-label]')].filter(b => {
        const t = (b.getAttribute('title') || '') + (b.getAttribute('aria-label') || '');
        return /<[a-z]/i.test(t);
      }).map(b => b.getAttribute('title'));
    });
    assert(badTooltips.length === 0, 'Zero HTML tags in button tooltips: ' + JSON.stringify(badTooltips));
    const startTips = await page.evaluate(() => [...document.querySelectorAll('.starts button')].map(b => b.getAttribute('title')));
    assert(startTips.every(t => t && !t.includes('<svg')), 'Start choice tooltips are clean Chinese text: ' + JSON.stringify(startTips));

    // 2. Open SORA template -> verify 10 collapsible module folders + clean Assets shelf
    await page.locator('[data-a^="sample:"]').first().click();
    await page.waitForSelector('#board', { timeout: 8000 });
    await page.waitForTimeout(300);

    const soraFolders = await page.evaluate(() => {
      const folders = [...document.querySelectorAll('#left .folderGroup')];
      const flatRows = [...document.querySelectorAll('#left .treeRow')];
      let validErr = null;
      try { validate(doc); } catch (e) { validErr = e.message; }
      return { folderCount: folders.length, flatCount: flatRows.length, names: folders.map(f => f.textContent.trim()), validErr };
    });
    assert(soraFolders.folderCount === 10, 'SORA left panel renders 10 collapsed module folders (got ' + soraFolders.folderCount + ')');
    assert(soraFolders.flatCount === 0, 'Collapsed SORA folders hide flat clutter (flatRows=' + soraFolders.flatCount + ')');
    assert(soraFolders.validErr === null, 'validate(doc) passes for grouped SORA: ' + soraFolders.validErr);
    await snap('01-sora-module-folders.png');

    // Check Assets tab has zero legacy bundled paper/signal clutter
    await page.locator('#left [data-a="tab:assets"]').click();
    await page.waitForTimeout(150);
    const assetText = await page.locator('#left').textContent();
    assert(!assetText.includes('折光') && !assetText.includes('振幅图谱'), 'Legacy paper/signal assets removed from shelf');
    await page.locator('#left [data-a="tab:layers"]').click();
    await page.waitForTimeout(150);

    // 3. Sticky Back Header + PS/AI Interactive Gradient Bar + Global Numeric Scrub + Click-Away Color Picker
    const testLayerIds = await page.evaluate(() => {
      const p = page('交互升级实测');
      p.bg = '#eef6ff';
      const box = shape('rect', 240, 180, 420, 220, { name: '渐变测试卡片', color: '#2b86e2', r: 20 });
      const title = text('点击画板自动确认颜色', 240, 110, 34, { name: '测试标题', weight: 700, color: '#113f6e' });
      p.layers.push(box, title);
      doc.pages.push(p);
      switchPage(doc.pages.length - 1);
      return { boxId: box.id, titleId: title.id };
    });
    await page.waitForTimeout(250);

    // 3a. Click-away auto-apply color picker on text layer
    await page.evaluate(id => selected(id), testLayerIds.titleId);
    await page.waitForTimeout(200);
    const beforeColor = await page.evaluate(id => resolved(pg().layers.find(x => x.id === id)).color, testLayerIds.titleId);
    await page.locator('#right [data-a="color:color"]').first().click();
    await page.waitForSelector('.studio-color-dialog[open]', { timeout: 5000 });
    await page.fill('#picker-hex', '#e11d48');
    await page.locator('#picker-hex').dispatchEvent('input');
    await page.waitForTimeout(150);
    // Click outside picker dialog (top-left of viewport over canvas/sidebar, outside dialog box)
    const dlgBox = await page.locator('.studio-color-dialog').boundingBox();
    const clickOutX = dlgBox.x > 60 ? 20 : 1420;
    const clickOutY = dlgBox.y > 60 ? 20 : 880;
    await page.mouse.click(clickOutX, clickOutY);
    await page.waitForTimeout(250);
    const pickerState = await page.evaluate(id => ({
      stillOpen: !!document.querySelector('.studio-color-dialog[open]'),
      color: resolved(pg().layers.find(x => x.id === id)).color
    }), testLayerIds.titleId);
    assert(!pickerState.stillOpen, 'Color picker auto-closed when clicking outside');
    assert(pickerState.color.toLowerCase() === '#e11d48' && pickerState.color !== beforeColor, 'Color auto-applied on click-away: ' + pickerState.color);

    // 3b. PS/AI Interactive Gradient Bar + Sticky Back Header + Global Scrub
    await page.evaluate(id => selected(id), testLayerIds.boxId);
    await page.waitForTimeout(200);
    await page.locator('[data-a="quickFx:linear"]').first().click();
    await page.waitForTimeout(250);

    // Unified 3-tab workShell header + clean .proHeader (drag grip FIRST, zero duplicate <- back button when docked inside 3-tab shell)
    const proHeadAudit = await page.evaluate(() => {
      const h = document.querySelector('.proHeader');
      const kids = [...h.children];
      const gripIdx = kids.findIndex(el => el.tagName.toLowerCase() === 'svg');
      const tabs = [...document.querySelectorAll('#right .workShellTasks button')].map(b => b.textContent.trim());
      const closeBtns = [...document.querySelectorAll('.pro [data-a="closePro"]')];
      const dupBottom = !!document.querySelector('.pro .back');
      const hasBigAddStop = !!document.querySelector('.fxActiveBlock button[data-a="gradientAdd"]:not(.icon)');
      return { gripIdx, tabs, closeCount: closeBtns.length, dupBottom, hasBigAddStop };
    });
    assert(proHeadAudit.gripIdx === 0, 'Drag grip is FIRST in .proHeader (idx=' + proHeadAudit.gripIdx + ')');
    assert(proHeadAudit.tabs.join('|') === '对象|外观|交互与复用', 'Unified 3-tab modular right inspector active on shape: ' + proHeadAudit.tabs.join('|'));
    assert(proHeadAudit.closeCount === 0, 'Zero duplicate back button when docked under modular 3-tab bar: ' + JSON.stringify(proHeadAudit));
    assert(!proHeadAudit.dupBottom, 'Zero duplicate bottom <- 返回属性 button');
    assert(!proHeadAudit.hasBigAddStop, 'Removed redundant full-width + 色标 button');
    // Gradient rail immediately visible without clicking 在画布调整
    const rail = page.locator('[data-grad-rail]').first();
    assert(await rail.isVisible(), 'Interactive PS/AI .gradientRail visible directly');
    const railBox = await rail.boundingBox();
    // Click track at 50% to insert new stop
    await page.mouse.click(railBox.x + railBox.width * 0.5, railBox.y + railBox.height / 2);
    await page.waitForTimeout(200);
    const stopsAfterAdd = await page.locator('[data-grad-rail-stop]').count();
    assert(stopsAfterAdd === 3, 'Clicking gradient rail inserts new stop (count=' + stopsAfterAdd + ')');

    // Drag the middle stop horizontally to ~70%
    const midStop = page.locator('[data-grad-rail-stop="0"]').first();
    const midBox = await midStop.boundingBox();
    await page.mouse.move(midBox.x + midBox.width / 2, midBox.y + midBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(railBox.x + railBox.width * 0.72, midBox.y + midBox.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const movedAt = await page.evaluate(id => resolved(pg().layers.find(x => x.id === id)).paints[0].stops[0].at, testLayerIds.boxId);
    assert(movedAt >= 65 && movedAt <= 78, 'Dragging gradient stop horizontally updates % (at=' + movedAt + ')');

    // Drag start stop slightly right (~15%) to verify PS/AI startAt compression works
    const startStop = page.locator('[data-grad-rail-stop="start"]').first();
    const startBox = await startStop.boundingBox();
    await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(railBox.x + railBox.width * 0.16, startBox.y + startBox.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const startAtVal = await page.evaluate(id => resolved(pg().layers.find(x => x.id === id)).paints[0].startAt, testLayerIds.boxId);
    assert(startAtVal >= 10 && startAtVal <= 22, 'Start stop draggable for gradient scaling (startAt=' + startAtVal + ')');

    // Global horizontal scrub on fxNum (angle)
    const angleBefore = await page.evaluate(id => resolved(pg().layers.find(x => x.id === id)).paints[0].angle, testLayerIds.boxId);
    const angleLabel = page.locator('#right .field:has(input[data-layer-val="angle"]) > span').first();
    const aBox = await angleLabel.boundingBox();
    await page.mouse.move(aBox.x + aBox.width / 2, aBox.y + aBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(aBox.x + aBox.width / 2 + 35, aBox.y + aBox.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const angleAfter = await page.evaluate(id => resolved(pg().layers.find(x => x.id === id)).paints[0].angle, testLayerIds.boxId);
    assert(angleAfter !== angleBefore, `Global scrub updated fxNum angle (${angleBefore} -> ${angleAfter})`);
    await snap('02-ps-gradient-bar-and-sticky-back.png');

    // Pull middle stop vertically off the rail (>45px down) to delete it like PS/AI
    const midBox2 = await page.locator('[data-grad-rail-stop="0"]').first().boundingBox();
    await page.mouse.move(midBox2.x + midBox2.width / 2, midBox2.y + midBox2.height / 2);
    await page.mouse.down();
    await page.mouse.move(midBox2.x + midBox2.width / 2, midBox2.y + midBox2.height / 2 + 52, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const stopsAfterPullOff = await page.locator('[data-grad-rail-stop]').count();
    assert(stopsAfterPullOff === 2, 'Pulling stop off gradient rail deletes stop (count=' + stopsAfterPullOff + ')');

    // Switch back to Tab 1 (对象) via modular tab bar (no duplicate <- button needed)
    await page.locator('#right [data-work-shell-tab="object"]').click();
    await page.waitForTimeout(200);
    assert(!(await page.locator('.proHeader').isVisible()), 'Switching to 对象 tab exits pro appearance cleanly');

    // 4. Pure Blank Canvas Inspector + Left Panel Site Settings (3 tabs) + Left Page Delete + Bottom Toolbar Embed Insert
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const blankAudit = await page.evaluate(() => ({
      blocks: [...document.querySelectorAll('#right .blockhead strong')].map(el => el.textContent.trim()),
      jumpCount: document.querySelectorAll('#right .jump').length,
      hasLeftSiteBtn: !!document.querySelector('#left [data-a="openSiteSettings"]')
    }));
    assert(blankAudit.blocks.join('|') === '页面背景|网页尺寸|站点设置与光标', 'Blank right inspector shows 页面背景, 网页尺寸, and prominent 站点设置与光标 (got: ' + blankAudit.blocks.join('|') + ')');
    assert(blankAudit.jumpCount === 0, 'Zero accordions/jumps on blank right inspector');
    assert(blankAudit.hasLeftSiteBtn, 'Site settings button lives cleanly in left 页面 panel');

    // Open 3-Tab Site Settings Modal from Left Panel -> configure Custom Cursor + Global <head>/<body> Code
    await page.locator('#left [data-a="openSiteSettings"]').click();
    await page.waitForSelector('#siteSettingsForm', { timeout: 5000 });
    await page.locator('[data-site-tab="cursor"]').click();
    await page.waitForTimeout(120);
    await page.selectOption('[data-cursor-preset="default"]', 'glass-arrow');
    await page.waitForTimeout(150);
    await page.selectOption('[data-cursor-preset="pointer"]', 'glass-hand');
    await page.waitForTimeout(150);
    await page.locator('[data-site-tab="code"]').click();
    await page.waitForTimeout(120);
    await page.fill('#siteHeadCode', '<meta name="wc-custom-head" content="verified">');
    await page.fill('#siteBodyCode', '<!-- wc-custom-body-verified -->');
    await page.locator('#siteSettingsForm button[type="submit"]').click();
    await page.waitForTimeout(200);

    // Insert HTML Embed Block via bottom toolbar ... (creation action, not page property)
    await page.locator('.toolstrip [data-a="moreTools"]').click();
    await page.waitForTimeout(150);
    await page.locator('#popup [data-a="insertEmbed"]').click();
    await page.waitForTimeout(250);
    await page.locator('[data-a="editEmbed"]').first().click();
    await page.waitForSelector('.embedTabs', { timeout: 5000 });
    const modalStyleCheck = await page.evaluate(() => {
      const h2 = document.querySelector('#modal h2')?.textContent?.trim() || '';
      const dotCount = document.querySelectorAll('.embedTabs button i').length;
      return { h2, dotCount };
    });
    assert(modalStyleCheck.h2 === 'HTML 代码块', 'No duplicate title in code modal (got: ' + modalStyleCheck.h2 + ')');
    assert(modalStyleCheck.dotCount === 0, 'Zero unnecessary colored dots on code modal tabs (got: ' + modalStyleCheck.dotCount + ')');
    // Choose live JS clock snippet, switch to 前置库 <head> tab & add a custom head dependency tag
    await page.locator('[data-code-snip="clock"]').click();
    await page.locator('[data-embed-tab="head"]').click();
    await page.fill('#embedCodeArea', '<meta name="wc-embed-head-lib" content="loaded">');
    await page.waitForTimeout(150);
    await snap('03-html-embed-4tab-code-modal.png');
    await page.locator('.codeModalForm button[type="submit"]').click();
    await page.waitForTimeout(350);

    // Verify Left Page Menu supports deleting an extra page safely
    const pagesBefore = await page.evaluate(() => doc.pages.length);
    await page.evaluate(() => { doc.pages.push(freshPage('临时测试页')); render(); });
    await page.waitForTimeout(150);
    const tempIdx = pagesBefore;
    await page.locator(`#left [data-a="pageMenu:${tempIdx}"]`).click({ force: true });
    await page.waitForTimeout(120);
    await page.locator(`#popup [data-a="pageDelete:${tempIdx}"]`).click();
    await page.waitForTimeout(150);
    const pagesAfter = await page.evaluate(() => doc.pages.length);
    assert(pagesAfter === pagesBefore, 'Left page menu deletes extra page cleanly');
    // Re-select the embed on page 2 for snapshot & export checks
    await page.evaluate(() => { switchPage(1); const e = pg().layers.find(x => x.kind === 'embed'); if (e) selected(e.id); });
    await page.waitForTimeout(250);

    const embedCheck = await page.evaluate(() => {
      const iframe = document.querySelector('#board .object.embed iframe.wc-embed-frame');
      let validErr = null;
      try { validate(doc); } catch (e) { validErr = e.message; }
      return { hasIframe: !!iframe, sandbox: iframe?.getAttribute('sandbox'), srcdoc: iframe?.getAttribute('srcdoc') || '', validErr };
    });
    assert(embedCheck.hasIframe && embedCheck.sandbox.includes('allow-scripts'), 'HTML embed enables sandboxed script execution when toggled on');
    assert(embedCheck.srcdoc.includes('wc-embed-head-lib'), 'HTML embed iframe includes <head> library tag');
    assert(embedCheck.validErr === null, 'validate(doc) passes with cursor, customCode & 4-part embed: ' + embedCheck.validErr);
    await snap('04-live-js-embed-on-canvas.png');

    // Verify Static ZIP Export includes cursor assets, customCode, hoisted embed <head> libs, and native HTML/CSS/JS
    const expFiles = await page.evaluate(() => {
      const files = staticFiles();
      const dec = new TextDecoder('utf-8');
      return Object.fromEntries(Object.entries(files).map(([k, v]) => [k, k.endsWith('.html') || k.endsWith('.svg') ? dec.decode(v) : Array.from(v)]));
    });
    const page2Html = expFiles['page-2.html'];
    assert(typeof expFiles['assets/cursor-default.svg'] === 'string' && expFiles['assets/cursor-default.svg'].includes('<svg'), 'ZIP emits assets/cursor-default.svg');
    assert(typeof expFiles['assets/cursor-pointer.svg'] === 'string' && expFiles['assets/cursor-pointer.svg'].includes('<svg'), 'ZIP emits assets/cursor-pointer.svg');
    assert(page2Html.includes('cursor:url("assets/cursor-default.svg")'), 'Exported HTML applies default custom cursor CSS');
    assert(page2Html.includes('cursor:url("assets/cursor-pointer.svg")'), 'Exported HTML applies pointer custom cursor CSS');
    assert(page2Html.includes('<meta name="wc-custom-head" content="verified">'), 'Exported HTML injects site <head> code');
    assert(page2Html.includes('<meta name="wc-embed-head-lib" content="loaded">'), 'Exported HTML hoists embed <head> library tag into page <head>');
    assert(page2Html.includes('<!-- wc-custom-body-verified -->'), 'Exported HTML injects site <body> code');
    assert(page2Html.includes('wc-embed-root') && page2Html.includes('wc-clock') && page2Html.includes('wcClockVal'), 'Exported HTML outputs native HTML/CSS/JS embed');

    // Render exported page-2.html live in browser to verify zero errors & clean visuals
    const expDir = path.join(OUT_DIR, `exported-${channel}`);
    fs.rmSync(expDir, { recursive: true, force: true });
    for (const [rel, content] of Object.entries(expFiles)) {
      const full = path.join(expDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, typeof content === 'string' ? content : Buffer.from(content));
    }
    const expSrv = await startStaticDirServer(expDir);
    try {
      const expPage = await context.newPage();
      const expErr = [];
      expPage.on('pageerror', e => expErr.push(e.message));
      await expPage.setViewportSize({ width: 1440, height: 900 });
      await expPage.goto(`http://127.0.0.1:${expSrv.port}/page-2.html`, { waitUntil: 'networkidle' });
      await expPage.waitForTimeout(300);
      assert(expErr.length === 0, 'Exported page-2.html 0 pageErrors: ' + expErr.join('; '));
      if (captureScreenshots) {
        await expPage.screenshot({ path: path.join(OUT_DIR, '04-exported-cursor-and-embed-live.png') });
        console.log('  [screenshot] 04-exported-cursor-and-embed-live.png');
      }
      await expPage.close();
    } finally {
      expSrv.server.close();
    }

    // 5. Rebuilt Beginner Guided Tutorial: Interface Tour First + Vivid Purple Spotlight + Accurate Demo Cursor
    await page.evaluate(() => { dirty = false; home(); });
    await page.waitForSelector('[data-a="practice"]', { timeout: 6000 });
    await page.locator('[data-a="practice"]').click();
    await page.waitForSelector('.pathCard .lessonZoneGrid', { timeout: 6000 });
    await page.waitForTimeout(250);

    const tourCheck = await page.evaluate(() => ({
      stepLabel: document.querySelector('.pathCard .pathControls small')?.textContent?.trim(),
      title: document.querySelector('.pathCard strong')?.textContent?.trim(),
      zoneCount: document.querySelectorAll('.lessonZoneBtn').length,
      hasPurpleCue: !!document.querySelector('.lessonActionCue'),
      hasFromZeroCreationSteps: firstSitePath.some(([c, t]) => c === 'create' && t === 'frame') && firstSitePath.some(([c, t]) => c === 'create' && t === 'group')
    }));
    assert(tourCheck.stepLabel.includes('1 / 12'), 'Tutorial starts at 1 / 12: ' + tourCheck.stepLabel);
    assert(tourCheck.title.includes('认识工作台'), 'Step 1 is Interface Recognition: ' + tourCheck.title);
    assert(tourCheck.zoneCount === 4, 'All 4 workspace zone buttons shown');
    assert(tourCheck.hasPurpleCue, 'Purple .lessonActionCue spotlight is active');
    assert(tourCheck.hasFromZeroCreationSteps, 'True from-zero frame/layout/group creation skills included in firstSitePath');

    // Click Zone 4 (右侧属性) and capture screenshot with vivid purple spotlight + centered demo cursor
    await page.locator('[data-a="lessonZone:right"]').click();
    await page.waitForTimeout(250);
    const rightCue = await page.evaluate(() => document.querySelector('#right')?.classList.contains('lessonActionCue'));
    assert(rightCue, 'Clicking Zone 4 lights up #right with purple .lessonActionCue');
    await snap('05-rebuilt-guided-tutorial-purple.png');

    // Click "我认识了，开始建站" -> advances to Step 2 / 12 (SORA Sky Backdrop)
    await page.locator('[data-a="lessonZoneDone"]').click();
    await page.waitForTimeout(200);
    const step2Label = await page.locator('.pathCard .pathControls small').textContent();
    assert(step2Label.includes('2 / 12'), 'Advances cleanly to Step 2 / 12 (got ' + step2Label + ')');

    assert(pageErrors.length === 0, `0 pageErrors (got ${pageErrors.length}: ${pageErrors.join('; ')})`);
    assert(consoleErrors.length === 0, `0 consoleErrors (got ${consoleErrors.length}: ${consoleErrors.join('; ')})`);
    assert(externalRequests.length === 0, `0 externalRequests (got ${externalRequests.length}: ${externalRequests.join('; ')})`);

    console.log(`=== [${channel}] ALL V1.2 POLISH CHECKS PASSED (0 errors, 0 external requests) ===`);
  } catch (err) {
    if (pageErrors.length) console.error('  [pageErrors]', pageErrors);
    if (consoleErrors.length) console.error('  [consoleErrors]', consoleErrors);
    throw err;
  } finally {
    await browser.close();
  }
}

(async () => {
  const app = await startStaticDirServer(path.join(ROOT, 'app'));
  console.log('Started local Webcraft server at', app.url);
  try {
    await runBrowser('chrome', app.url, true);
    await runBrowser('msedge', app.url, false);
    console.log('\nALL_V12_POLISH_DUAL_BROWSER_TESTS_PASSED');
  } finally {
    try { app.server.close(); } catch {}
  }
})().catch(err => {
  console.error('\nV12_POLISH_TEST_FAILED:', err);
  process.exit(1);
});
