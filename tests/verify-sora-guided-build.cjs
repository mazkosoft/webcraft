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
const OUT_DIR = process.env.SORA_GUIDE_OUT_DIR || path.join(ROOT, 'tests', 'out-sora-guided');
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
  console.log(`\n=== Running Visual Component Gallery + From-Zero 12-Step Course on [${channel}] ===`);
  const browser = await playwright.chromium.launch({ channel, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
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
    await page.waitForSelector('[data-a="practice"]', { timeout: 8000 });
    await page.locator('[data-a="practice"]').click();
    await page.waitForSelector('.pathCard', { timeout: 8000 });
    await page.waitForTimeout(250);

    // Step 1/12: 认识工作台 4 大区域
    assert((await page.locator('.pathControls small').textContent()).includes('1 / 12'), 'Starts at Step 1 / 12');
    for (const z of ['top', 'left', 'stage', 'right']) {
      await page.locator(`[data-a="lessonZone:${z}"]`).click();
      await page.waitForTimeout(80);
    }
    await page.locator('[data-a="lessonZoneDone"]').click();
    await page.waitForTimeout(200);

    // Step 2/12: 渐变页面背景 (From zero!)
    assert((await page.locator('.pathControls small').textContent()).includes('2 / 12'), 'At Step 2 / 12 (Page Gradient Background)');
    await page.locator('#right [data-a="paperMode:linear"]').click();
    await page.waitForTimeout(200);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 3/12: 用画框工具亲手画出首屏主卡片
    assert((await page.locator('.pathControls small').textContent()).includes('3 / 12'), 'At Step 3 / 12 (Draw Frame)');
    await page.locator('.toolstrip [data-a="tool:frame"]').click();
    await page.waitForTimeout(120);
    const boardBox = await page.locator('#board').boundingBox();
    await page.mouse.move(boardBox.x + boardBox.width * 0.2, boardBox.y + 40);
    await page.mouse.down();
    await page.mouse.move(boardBox.x + boardBox.width * 0.8, boardBox.y + 150, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    assert(await page.locator('.pathCard [data-a="lessonNext"]').isVisible(), 'Step 3 auto-completed after drawing real frame on canvas');
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 4/12: 手搓玻璃质感（外观标签 + 渐变 + 毛玻璃/投影）
    assert((await page.locator('.pathControls small').textContent()).includes('4 / 12'), 'At Step 4 / 12 (Hand-craft Glass Appearance)');
    await page.locator('#right [data-a="quickFx:linear"]').click();
    await page.waitForTimeout(200);
    await snap('02-from-zero-handcraft-glass.png');
    assert(await page.locator('.pathCard [data-a="lessonNext"]').isVisible(), 'Step 4 auto-completed after adding linear gradient');
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 5/12: 用文字工具亲手写出主标题
    assert((await page.locator('.pathControls small').textContent()).includes('5 / 12'), 'At Step 5 / 12 (Write Headline)');
    await page.evaluate(() => {
      const t = text('我的晴空个人档案站', 320, 72, 34, { name: '首页主标题', weight: 700, color: '#ffffff' });
      change(() => { pg().layers.push(t); sel = [t.id]; });
      lessonAck('content', { id: t.id, page: pg().id });
    });
    await page.waitForTimeout(200);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 6/12: 多栏卡片复制布局 (Ctrl+D / Alt+Drag)
    assert((await page.locator('.pathControls small').textContent()).includes('6 / 12'), 'At Step 6 / 12 (Multi-column Layout)');
    await page.evaluate(() => {
      const card1 = shape('frame', 280, 260, 280, 180, { name: '作品卡 01', r: 10, color: '#ffffff' });
      const card2 = shape('frame', 580, 260, 280, 180, { name: '作品卡 02', r: 10, color: '#ffffff' });
      const card3 = shape('frame', 880, 260, 280, 180, { name: '作品卡 03', r: 10, color: '#ffffff' });
      change(() => { pg().layers.push(card1, card2, card3); sel = [card1.id]; });
    });
    await page.waitForTimeout(200);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 7/12: 编组整理成折叠文件夹 (Ctrl+G)
    assert((await page.locator('.pathControls small').textContent()).includes('7 / 12'), 'At Step 7 / 12 (Group into Folder)');
    await page.evaluate(() => {
      sel = pg().layers.slice(0, 2).map(o => o.id);
      render();
    });
    await page.keyboard.press('Control+g');
    await page.waitForTimeout(200);
    const groupCount = await page.evaluate(() => (pg().groups || []).length);
    assert(groupCount >= 1, 'Ctrl+G created collapsible folder group (count=' + groupCount + ')');
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 8/12: 可视缩略图部件库 & 光学样式预设！
    assert((await page.locator('.pathControls small').textContent()).includes('8 / 12'), 'At Step 8 / 12 (Visual Component Gallery & Reuse)');
    await page.locator('#left [data-a="tab:styles"]').click();
    await page.waitForTimeout(250);
    const visualGalleryAudit = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#left .modVisualCard')];
      const minis = [...document.querySelectorAll('#left .modVisualCard .modThumb .mini')];
      const scaled = minis.filter(m => m.style.transform && m.style.transform.includes('scale('));
      const nonEmpty = minis.filter(m => m.innerHTML.trim().length > 40);
      return { cardCount: cards.length, miniCount: minis.length, scaledCount: scaled.length, nonEmptyCount: nonEmpty.length };
    });
    assert(visualGalleryAudit.cardCount >= 20, 'Visual gallery renders >= 20 cards: ' + JSON.stringify(visualGalleryAudit));
    assert(visualGalleryAudit.miniCount >= 19 && visualGalleryAudit.scaledCount === visualGalleryAudit.miniCount && visualGalleryAudit.nonEmptyCount === visualGalleryAudit.miniCount,
      'Every component/module card renders a real live scaled miniature preview: ' + JSON.stringify(visualGalleryAudit));
    await snap('01-visual-component-gallery.png');

    // Scroll slightly inside Parts shelf to inspect buttons & titlebar visual thumbnails too
    await page.evaluate(() => {
      const sc = document.querySelector('#left .shelfScroll');
      if (sc) sc.scrollTop = sc.scrollHeight * 0.48;
    });
    await page.waitForTimeout(200);
    await snap('03-visual-ui-parts-and-presets.png');

    // Apply coordinated optical glass preset to one of the self-drawn cards
    await page.evaluate(() => {
      const c1 = pg().layers.find(o => o.name === '作品卡 01');
      if (c1) selected(c1.id);
    });
    await page.waitForTimeout(150);
    await page.locator('[data-a="applyStylePreset:frostedCardGlass"]').click();
    await page.waitForTimeout(200);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 9/12: 悬停与按下交互动效
    assert((await page.locator('.pathControls small').textContent()).includes('9 / 12'), 'At Step 9 / 12 (Hover Fx)');
    await page.locator('#right [data-work-shell-tab="reuse"]').click();
    await page.waitForTimeout(200);
    await page.locator('[data-a="hfxPreset:glass"]').click();
    await page.waitForTimeout(200);
    await snap('04-from-zero-hover-and-tabs.png');
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 10/12: 左侧新建第二页并连线
    assert((await page.locator('.pathControls small').textContent()).includes('10 / 12'), 'At Step 10 / 12 (Page 2 & Link)');
    await page.locator('#left [data-a="tab:layers"]').click();
    await page.waitForTimeout(150);
    await page.locator('#left [data-a="pageAdd"]').click();
    await page.waitForSelector('#modal input', { timeout: 5000 });
    await page.fill('#modal input', '作品');
    await page.locator('#modal button[type="submit"]').click();
    await page.waitForTimeout(200);
    // Back to page 1 & link card 1 to page 2
    await page.evaluate(() => {
      switchPage(0);
      const c1 = pg().layers.find(o => o.name === '作品卡 01');
      if (c1) selected(c1.id);
    });
    await page.waitForTimeout(150);
    await page.locator('#right [data-work-shell-tab="reuse"]').click();
    await page.waitForTimeout(150);
    await page.locator('#right [data-a="link"]').click();
    await page.waitForTimeout(120);
    await page.locator('#popup [data-a="to:1"]').click();
    await page.waitForTimeout(200);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 11/12: 站点设置 + 手机端检查
    assert((await page.locator('.pathControls small').textContent()).includes('11 / 12'), 'At Step 11 / 12 (Site & Mobile)');
    await page.locator('#left [data-a="openSiteSettings"]').click();
    await page.waitForSelector('#siteSettingsForm', { timeout: 5000 });
    await page.locator('[data-site-tab="cursor"]').click();
    await page.selectOption('[data-cursor-preset="default"]', 'glass-arrow');
    await page.locator('#siteSettingsForm button[type="submit"]').click();
    await page.waitForTimeout(200);
    await page.locator('.pathCard [data-a="lessonNext"]').click();
    await page.waitForTimeout(200);

    // Step 12/12: 导出离线网站验证
    assert((await page.locator('.pathControls small').textContent()).includes('12 / 12'), 'At Step 12 / 12 (Export)');
    const expCheck = await page.evaluate(() => {
      validate(doc);
      const files = staticFiles();
      const dec = new TextDecoder('utf-8');
      return {
        hasIndex: typeof files['index.html'] !== 'undefined',
        hasPage2: typeof files['page-2.html'] !== 'undefined',
        hasCursor: typeof files['assets/cursor-default.svg'] !== 'undefined',
        indexHasTitle: dec.decode(files['index.html']).includes('我的晴空个人档案站')
      };
    });
    assert(expCheck.hasIndex && expCheck.hasPage2 && expCheck.hasCursor && expCheck.indexHasTitle, 'Full from-zero multi-page site exports cleanly: ' + JSON.stringify(expCheck));

    assert(pageErrors.length === 0, `[${channel}] 0 pageErrors: ` + pageErrors.join('; '));
    assert(consoleErrors.length === 0, `[${channel}] 0 consoleErrors: ` + consoleErrors.join('; '));
    assert(externalRequests.length === 0, `[${channel}] 0 externalRequests: ` + externalRequests.join(', '));
    console.log(`=== [${channel}] ALL VISUAL GALLERY & FROM-ZERO 12-STEP CHECKS PASSED (0 errors, 0 external requests) ===`);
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
    console.log('\nALL_VISUAL_GALLERY_AND_FROM_ZERO_TESTS_PASSED');
  } catch (err) {
    console.error('\nTEST_FAILED:', err);
    process.exitCode = 1;
  } finally {
    appSrv.server.close();
  }
})();
