'use strict';
// Phase 4 / v1.6 E2E Verification:
// 1. Vendored MIT Anime.js + Rellax.js + 3 offline editorial photography assets (0 external requests)
// 2. Home 4 truly distinct showcase sites: SORA 空镜, MONO SPLIT (dark split-screen), KINETIC 09 (brutalist concrete), SHIRO (paper spine)
// 3. Preview Desktop & Mobile + cross-page link navigation + offline ZIP export (bundling anime.min.js + real JPEG photography)
// 4. Prominent Top Bar '站点设置' + Empty-Canvas Right Inspector '站点设置与光标' + 3-mode canvas cursor toggle
// 5. Pure template-free hands-on '跟着做' tutorial (zero template picker, zero auto-generate cheat buttons, clean purple proportion guide)

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('M:/WC-Development/browser-tools/node_modules/playwright-core');

const channel = process.argv[2] || 'chrome';
const outDir = process.argv[3] || path.join('C:', 'Users', 'mazko', '.gemini', 'antigravity', 'brain', 'edce0b23-a36b-40b9-83d8-8dfdd116eeb2', 'review-phase5');
fs.mkdirSync(outDir, { recursive: true });

function assert(cond, msg) {
 if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

async function startServer() {
 const port = 13510 + Math.floor(Math.random() * 400);
 const proc = spawn(process.execPath, [path.join(__dirname, '..', 'app', 'server.cjs')], {
  env: { ...process.env, WEBCRAFT_STUDY_PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe']
 });
 await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Server timeout')), 10000);
  proc.stdout.on('data', d => {
   if (String(d).includes('http://127.0.0.1:')) { clearTimeout(timer); resolve(); }
  });
  proc.on('exit', c => { clearTimeout(timer); reject(new Error('Server exited ' + c)); });
 });
 return { proc, url: `http://127.0.0.1:${port}/` };
}

(async () => {
 const { proc, url } = await startServer();
 const browser = await chromium.launch({ channel, headless: true });
 const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
 const page = await context.newPage();

 const errors = [];
 const externalRequests = [];
 page.on('console', msg => { if (msg.type() === 'error') errors.push('console.error: ' + msg.text()); });
 page.on('pageerror', err => errors.push('pageerror: ' + err.message));
 page.on('request', req => {
  const u = req.url();
  if (!u.startsWith('http://127.0.0.1:') && !u.startsWith('data:') && !u.startsWith('blob:')) externalRequests.push(u);
 });

 try {
  // 1. Home: MIT engines + 4 truly differentiated showcases
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('.studioFeature .card', { timeout: 8000 });
  await page.waitForTimeout(300);
  const homeInfo = await page.evaluate(() => ({
   hasAnime: typeof window.anime === 'function',
   hasRellax: typeof window.Rellax === 'function',
   bundledPhotos: ['dark-hardware', 'editorial-arch', 'paper-still-life'].every(k => typeof bundled[k] === 'string' && bundled[k].startsWith('data:image/jpeg')),
   titles: [...document.querySelectorAll('.studioFeature .card strong')].map(n => n.textContent.trim())
  }));
  console.log('1. Home & Assets:', JSON.stringify(homeInfo));
  assert(homeInfo.hasAnime && homeInfo.hasRellax && homeInfo.bundledPhotos, 'MIT engines and bundled offline photos must load');
  assert(homeInfo.titles.length === 4 && homeInfo.titles[1].includes('MONO SPLIT') && homeInfo.titles[3].includes('SHIRO'), 'Expected 4 distinct showcase templates');
  await page.screenshot({ path: path.join(outDir, 'after-01-home-4-distinct-showcases.png') });

  // 2. MONO SPLIT (sample:1) — Dark Split-Screen + Real Hardware Photo + Offline Export
  await page.locator('[data-a="sample:1"]').click();
  await page.waitForSelector('#board .object', { timeout: 8000 });
  await page.waitForTimeout(250);
  await page.locator('[data-a="preview"]').click();
  await page.waitForSelector('.previewSite .object', { timeout: 8000 });
  await page.waitForTimeout(1050);
  await page.screenshot({ path: path.join(outDir, 'after-02-mono-split-preview-desktop.png') });
  await page.locator('.previewShell [data-a="dev:2"]').click();
  await page.waitForTimeout(950);
  await page.screenshot({ path: path.join(outDir, 'after-03-mono-split-preview-mobile.png') });
  await page.locator('.previewShell [data-a="dev:0"]').click();
  await page.waitForTimeout(300);
  await page.locator('.previewSite [data-jump="1"]').first().click();
  await page.waitForTimeout(900);
  const msP2 = await page.evaluate(() => document.querySelector('.previewPageTitle')?.textContent?.trim() || '');
  console.log('2. MONO SPLIT jumped to:', msP2);
  assert(msP2.includes('硬件界面案例'), 'MONO SPLIT must jump to Page 2');
  await page.locator('[data-a="exitPreview"]').click();
  await page.waitForSelector('#board', { timeout: 6000 });

  const msExport = await page.evaluate(() => {
   validate(doc);
   const files = staticFiles(doc);
   const keys = Object.keys(files);
   const html = new TextDecoder().decode(files['index.html']);
   return {
    keys,
    hasAnime: keys.includes('assets/anime.min.js'),
    hasPhoto: keys.some(k => /^assets\/image-\d+\.jpeg$/.test(k)),
    hasExternalHttp: /https?:\/\//i.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/gi, ''))
   };
  });
  console.log('   MONO SPLIT Offline Export:', JSON.stringify(msExport));
  assert(msExport.hasAnime && msExport.hasPhoto && !msExport.hasExternalHttp, 'Offline export must bundle anime.min.js and local hardware JPEG with zero external URLs');

  // 3. KINETIC 09 (sample:2) — Brutalist Concrete Photography + Rellax Parallax
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-a="sample:2"]', { timeout: 8000 });
  await page.locator('[data-a="sample:2"]').click();
  await page.waitForSelector('#board .object', { timeout: 8000 });
  await page.locator('[data-a="preview"]').click();
  await page.waitForSelector('.previewSite .object', { timeout: 8000 });
  await page.waitForTimeout(1050);
  await page.screenshot({ path: path.join(outDir, 'after-04-kinetic-editorial-arch-desktop.png') });
  await page.locator('.previewShell [data-a="dev:2"]').click();
  await page.waitForTimeout(950);
  await page.screenshot({ path: path.join(outDir, 'after-05-kinetic-editorial-arch-mobile.png') });
  await page.locator('[data-a="exitPreview"]').click();

  // 4. SHIRO · 纸上个人目录 (sample:3) — Centered Paper Spine + Kinfolk Photo
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-a="sample:3"]', { timeout: 8000 });
  await page.locator('[data-a="sample:3"]').click();
  await page.waitForSelector('#board .object', { timeout: 8000 });
  await page.locator('[data-a="preview"]').click();
  await page.waitForSelector('.previewSite .object', { timeout: 8000 });
  await page.waitForTimeout(1050);
  await page.screenshot({ path: path.join(outDir, 'after-06-shiro-paper-spine-desktop.png') });
  await page.locator('.previewShell [data-a="dev:2"]').click();
  await page.waitForTimeout(950);
  await page.screenshot({ path: path.join(outDir, 'after-07-shiro-paper-spine-mobile.png') });
  await page.locator('.previewShell [data-a="dev:0"]').click();
  await page.waitForTimeout(300);
  await page.locator('.previewSite [data-jump="1"]').first().click();
  await page.waitForTimeout(900);
  const shP2 = await page.evaluate(() => document.querySelector('.previewPageTitle')?.textContent?.trim() || '');
  console.log('4. SHIRO jumped to:', shP2);
  assert(shP2.includes('手记与作品'), 'SHIRO must jump to Page 2');
  await page.locator('[data-a="exitPreview"]').click();
  await page.waitForSelector('#board', { timeout: 6000 });

  // 5. Prominent Top Bar '站点设置' + Empty-Canvas Right Inspector '站点设置与光标' + 3-mode canvas cursor
  await page.evaluate(() => { sel = []; render(); });
  await page.waitForTimeout(200);
  const siteUi = await page.evaluate(() => ({
   hasTopSiteBtn: !!document.querySelector('.top [data-a="openSiteSettings:meta"]'),
   hasRightCursorBtn: !!document.querySelector('#right [data-a="openSiteSettings:cursor"]'),
   hasRightMetaBtn: !!document.querySelector('#right [data-a="openSiteSettings:meta"]')
  }));
  console.log('5. Prominent Site Settings & Cursor UI:', JSON.stringify(siteUi));
  assert(siteUi.hasTopSiteBtn && siteUi.hasRightCursorBtn && siteUi.hasRightMetaBtn, 'Site Settings & Cursor must be prominently exposed in Top Bar and Empty-Canvas Inspector');
  await page.screenshot({ path: path.join(outDir, 'after-08-top-bar-and-empty-canvas-site-cursor.png') });

  // Click right-panel '自定义光标' -> opens directly on Cursor tab! Set preset & test 3-mode canvas cursor toggle
  await page.locator('#right [data-a="openSiteSettings:cursor"]').click();
  await page.waitForSelector('dialog[open] select[data-cursor-preset="default"]', { timeout: 6000 });
  await page.locator('dialog[open] select[data-cursor-preset="default"]').selectOption('dot');
  await page.waitForTimeout(200);
  await page.locator('dialog[open] button[type="submit"]').click();
  await page.waitForSelector('.stageTop [data-a="cycleCanvasCursor"]', { timeout: 6000 });
  const curCheck = await page.evaluate(() => {
   const before = canvasCursorPref;
   const lenAuto = (document.getElementById('wcCanvasCursorStyle')?.textContent || '').length;
   return { before, lenAuto };
  });
  await page.locator('.stageTop [data-a="cycleCanvasCursor"]').click(); // site
  await page.locator('.stageTop [data-a="cycleCanvasCursor"]').click(); // editor
  const curEditorLen = await page.evaluate(() => (document.getElementById('wcCanvasCursorStyle')?.textContent || '').length);
  assert(curCheck.lenAuto > 20 && curEditorLen === 0, 'Canvas cursor 3-mode toggle must work cleanly');

  // 6. Pure Template-Free Hands-On '跟着做' Tutorial (NO template picker, NO auto-generate cheat buttons!)
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-a="practice"]', { timeout: 8000 });
  await page.locator('[data-a="practice"]').click();
  await page.waitForSelector('.pathCard .lessonZoneGrid', { timeout: 6000 });
  const tutStep1 = await page.evaluate(() => ({
   hasStylePicker: !!document.querySelector('.lessonStyleGrid'),
   hasAssistCheat: !!document.querySelector('.lessonAssistBtn')
  }));
  console.log('6. Pure Hands-On Tutorial Step 1:', JSON.stringify(tutStep1));
  assert(!tutStep1.hasStylePicker && !tutStep1.hasAssistCheat, 'Guided tutorial must NOT stuff templates or auto-generate cheat buttons inside');

  // Advance to Step 3 (frame) and confirm clean purple proportion reference guide appears on canvas!
  await page.locator('[data-a="lessonZoneDone"]').click();
  await page.waitForTimeout(200);
  await page.locator('.pathCard [data-a="lessonSkip"]').click();
  await page.waitForSelector('#board .lessonBlueprint', { timeout: 6000 });
  await page.waitForTimeout(200);
  const tutStep3 = await page.evaluate(() => ({
   guideText: document.querySelector('#board .lessonBlueprint')?.textContent?.trim() || '',
   hasAssistCheat: !!document.querySelector('.lessonAssistBtn')
  }));
  console.log('   Pure Hands-On Tutorial Step 3:', JSON.stringify(tutStep3));
  assert(tutStep3.guideText.includes('参考比例') && !tutStep3.hasAssistCheat, 'Step 3 must show clean proportion guide only');
  await page.screenshot({ path: path.join(outDir, 'after-09-pure-hands-on-guided-tutorial.png') });

  assert(errors.length === 0, 'Console/Page errors: ' + errors.join('; '));
  assert(externalRequests.length === 0, 'External requests: ' + externalRequests.join('; '));

  console.log(`\nALL v1.6 / PHASE 4 CHECKS PASSED [${channel}]! Zero errors, zero external requests.`);
 } finally {
  await browser.close();
  proc.kill();
 }
})().catch(err => { console.error(err); process.exit(1); });
