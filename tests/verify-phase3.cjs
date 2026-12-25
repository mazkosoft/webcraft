'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('M:/WC-Development/browser-tools/node_modules/playwright-core');

const APP_URL = 'http://127.0.0.1:12898/';
const OUT = 'C:/Users/mazko/.gemini/antigravity/brain/edce0b23-a36b-40b9-83d8-8dfdd116eeb2/review-phase3';
fs.mkdirSync(OUT, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
}

async function runForChannel(channel, saveSnaps) {
  const browser = await chromium.launch({ channel, headless: true, args: ['--window-size=1440,900'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home .starts button', { timeout: 8000 });
  await page.waitForTimeout(250);

  // 1. Home screen dual featured showcase
  const featured = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.studioFeature [data-a^="sample:"]')];
    return cards.map(c => ({ act: c.dataset.a, title: c.querySelector('strong')?.textContent.trim(), minis: c.querySelectorAll('.mini').length }));
  });
  assert(featured.length >= 2, `[${channel}] Home displays >=2 featured templates (got ${featured.length})`);
  assert(featured.every(f => f.minis === 2), `[${channel}] Every featured card shows desktop + mobile dual live covers`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-01-home-dual-featured.png') });

  // 2. Template Library modal: 3 architectural starters (zero old bare gray '章节 01')
  await page.locator('[data-a="lib:layout"]').click();
  await page.waitForSelector('.templateCards', { timeout: 6000 });
  await page.waitForTimeout(250);
  const starterMeta = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.templateCards [data-a^="pickSite:"]')];
    return btns.map(b => ({ name: b.querySelector('b')?.textContent.trim(), miniLen: b.querySelector('.mini')?.innerHTML.length || 0 }));
  });
  assert(starterMeta.length === 3, `[${channel}] 3 architectural starter templates in library (got ${starterMeta.length})`);
  assert(starterMeta.every(s => s.miniLen > 200), `[${channel}] All 3 starter thumbnails render rich real layers`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-02-basic-layouts-3-architectures.png') });

  // Verify opening Starter 1 ('作品集三栏网格架构')
  await page.locator('.templateCards [data-a="pickSite:0"]').click();
  await page.waitForSelector('#board', { timeout: 8000 });
  await page.waitForTimeout(250);
  const st1 = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    const grid = items().find(o => o.layoutMode === 'grid');
    const kids0 = items().filter(o => o.parent === grid?.id).map(o => resolved(o, 0));
    composePage(pg(), 2);
    const kids2 = items().filter(o => o.parent === grid?.id).map(o => resolved(o, 2));
    return { err, name: doc.name, gridCols: grid?.gridCols, count: kids0.length, deskX: kids0.slice(0, 3).map(k => k.x), mobX: kids2.slice(0, 3).map(k => k.x), mobY: kids2.slice(0, 3).map(k => k.y) };
  });
  assert(!st1.err && st1.count === 6 && st1.deskX[0] < st1.deskX[1] && st1.deskX[1] < st1.deskX[2], `[${channel}] Starter 1 portfolio grid valid & 3-col desktop: ${JSON.stringify(st1)}`);
  assert(st1.mobX[0] === st1.mobX[1] && st1.mobY[0] < st1.mobY[1], `[${channel}] Starter 1 auto-stacks on mobile`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-03-starter-portfolio-grid.png') });

  // Validate Starter 2 & Starter 3 via library without leaving errors
  for (const idx of [1, 2]) {
    await page.evaluate(i => {
      const tpl = clone(window.starterLayoutTemplates[i]);
      validate(tpl);
      const old = doc; doc = tpl;
      composePage(doc.pages[0], 0);
      composePage(doc.pages[0], 2);
      doc = old;
    }, idx);
  }

  // 3. Return home & open Full 3-Page Modern Portfolio Template from Library -> Full Sites
  await page.locator('[data-a="file"]').click();
  await page.waitForTimeout(100);
  await page.locator('#popup [data-a="home"]').click();
  await page.waitForTimeout(150);
  const dropBtn = page.locator('[data-a="drop"]');
  if (await dropBtn.count()) await dropBtn.click();
  await page.waitForSelector('.home [data-a="lib:layout"]', { timeout: 6000 });
  await page.locator('.home [data-a="lib:layout"]').first().click();
  await page.waitForSelector('[data-a="lib:full"]', { timeout: 6000 });
  await page.locator('[data-a="lib:full"]').click();
  await page.waitForSelector('.templateCards button:has-text("白昼档案")', { timeout: 6000 });
  await page.locator('.templateCards button:has-text("白昼档案")').click();
  await page.waitForSelector('#board', { timeout: 8000 });
  await page.waitForTimeout(250);

  const mpCheck = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    const grid = items().find(o => o.layoutMode === 'grid');
    const cards0 = items().filter(o => o.parent === grid?.id).map(o => resolved(o, 0));
    composePage(pg(), 2);
    const cards2 = items().filter(o => o.parent === grid?.id).map(o => resolved(o, 2));
    return { err, pages: doc.pages.map(p => p.name), cardCount: cards0.length, deskX: cards0.slice(0, 3).map(k => k.x), mobX: cards2.slice(0, 3).map(k => k.x) };
  });
  assert(!mpCheck.err && mpCheck.pages.length === 3 && mpCheck.cardCount === 6, `[${channel}] Modern 3-page portfolio valid: ${JSON.stringify(mpCheck)}`);
  assert(mpCheck.deskX[0] < mpCheck.deskX[1] && mpCheck.deskX[1] < mpCheck.deskX[2], `[${channel}] Modern portfolio 3-col desktop grid`);
  assert(mpCheck.mobX[0] === mpCheck.mobX[1], `[${channel}] Modern portfolio auto-stacks to 1-col on mobile`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-04-modern-portfolio-desktop.png') });

  // Open Preview -> verify desktop + click link to Page 2 ('项目详情') + Mobile preview!
  await page.locator('[data-a="preview"]').click();
  await page.waitForSelector('.previewShell', { timeout: 6000 });
  await page.waitForTimeout(250);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-05-modern-portfolio-preview-desktop.png') });

  // Click primary CTA ('查看重点案例') in preview to jump to Page 2 ('项目详情')
  await page.locator('.previewSite [data-jump="1"]').first().click();
  await page.waitForTimeout(200);
  const jumpedTitle = await page.locator('.previewPageTitle').textContent();
  assert(jumpedTitle.includes('项目详情'), `[${channel}] Preview link navigated to Page 2 '项目详情' (got ${jumpedTitle})`);

  // Switch preview to Mobile (390px) on Page 1
  await page.locator('.previewSite [data-jump="0"]').first().click();
  await page.waitForTimeout(150);
  await page.locator('.previewShell [data-a="dev:2"]').click();
  await page.waitForTimeout(250);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-06-modern-portfolio-preview-mobile.png') });

  assert(errors.length === 0, `[${channel}] Zero runtime errors: ${errors.join(' | ')}`);
  await browser.close();
}

(async () => {
  await runForChannel('chrome', true);
  await runForChannel('msedge', false);
  console.log('ALL_PHASE3_DUAL_BROWSER_TESTS_PASSED');
})().catch(e => { console.error(e); process.exit(1); });
