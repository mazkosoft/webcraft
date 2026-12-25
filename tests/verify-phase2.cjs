'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('M:/WC-Development/browser-tools/node_modules/playwright-core');

const APP_URL = 'http://127.0.0.1:12898/';
const OUT = 'C:/Users/mazko/.gemini/antigravity/brain/edce0b23-a36b-40b9-83d8-8dfdd116eeb2/review-phase2';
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

  // 1. Open SORA template -> verify 10 collapsed top-level folders + nested sub-groups inside '近期作品区'
  await page.locator('[data-a^="sample:"]').first().click();
  await page.waitForSelector('#board', { timeout: 8000 });
  await page.waitForTimeout(250);

  const soraCheck = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    const topFolders = [...document.querySelectorAll('#left .folderGroup')].length;
    return { err, topFolders };
  });
  assert(!soraCheck.err, `[${channel}] SORA nested sub-group schema validates cleanly: ${soraCheck.err}`);
  assert(soraCheck.topFolders === 10, `[${channel}] 10 top-level SORA folders collapsed (got ${soraCheck.topFolders})`);

  // Expand '近期作品区' -> verify 4 clean sub-folders instead of 38 flat layers!
  await page.locator('#left [data-a="foldGroup:grp-sora-works"]').click();
  await page.waitForTimeout(200);
  const worksSub = await page.evaluate(() => {
    const subRows = [...document.querySelectorAll('#left .folderGroup[data-group^="grp-sora-works-"]')].map(el => el.textContent.trim());
    const flatVisible = [...document.querySelectorAll('#left .treeRow')].length;
    return { subRows, flatVisible };
  });
  assert(worksSub.subRows.length === 4, `[${channel}] '近期作品区' expands to 4 neat sub-folders (got ${worksSub.subRows.length}: ${worksSub.subRows})`);
  assert(worksSub.flatVisible === 1, `[${channel}] Only 1 direct background frame visible alongside 4 collapsed sub-folders (got ${worksSub.flatVisible})`);

  // Select '作品卡 02' sub-group -> verify macro scale box selects ONLY Card 02!
  await page.locator('#left [data-a="selectGroup:grp-sora-works-card2"]').click();
  await page.waitForTimeout(200);
  const card2Sel = await page.evaluate(() => ({
    hasBox: !!document.querySelector('#board .groupScaleBox'),
    name: currentVirtualGroup()?.name,
    w: groupMacroMetrics()?.w
  }));
  assert(card2Sel.hasBox && card2Sel.w < 260, `[${channel}] Card 02 sub-group selected cleanly with macro box (w=${card2Sel.w})`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-03-sora-works-nested-subgroups.png') });

  // 2. Test explicit Responsive Container Layout (Free -> Grid 3-col -> Mobile Auto-Stack + Child Fill/Absolute + Wrap)
  await page.evaluate(() => {
    const p = freshPage('响应式布局测试');
    const f = shape('frame', 160, 80, 1120, 260, { name: '作品网格容器', color: '#f5f7fa', r: 16, stroke: 1, edge: '#dde3ec', contentFrame: true, variants: { 2: { x: 16, w: 358 } } });
    const c1 = shape('rect', 180, 100, 220, 160, { name: '卡片 01', color: '#dfe8f5', r: 10, parent: f.id });
    const c2 = shape('rect', 420, 100, 220, 160, { name: '卡片 02', color: '#cfe0f2', r: 10, parent: f.id });
    const c3 = shape('rect', 660, 100, 220, 160, { name: '卡片 03', color: '#bfd6ee', r: 10, parent: f.id });
    const rA = shape('rect', 160, 420, 180, 72, { name: '自由块 A', color: '#e5e7eb', r: 10 });
    const rB = shape('rect', 370, 420, 180, 72, { name: '自由块 B', color: '#d1d5db', r: 10 });
    p.layers.push(f, c1, c2, c3, rA, rB);
    doc.pages.push(p);
    switchPage(doc.pages.length - 1);
    selected(f.id);
  });
  await page.waitForTimeout(200);

  // Switch frame to 3-column Grid layout
  await page.locator('#right [data-a="setLayoutMode:grid"]').click();
  await page.waitForTimeout(200);
  const gridDesktop = await page.evaluate(() => {
    const f = one(), kids = items().filter(o => o.parent === f.id).map(o => resolved(o));
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    return { err, layoutMode: f.layoutMode, xs: kids.map(k => k.x), ys: kids.map(k => k.y), ws: kids.map(k => k.w) };
  });
  assert(!gridDesktop.err, `[${channel}] Grid layout validates cleanly: ${gridDesktop.err}`);
  assert(gridDesktop.xs[0] < gridDesktop.xs[1] && gridDesktop.xs[1] < gridDesktop.xs[2], `[${channel}] 3 cards laid out in 3 columns on desktop: ${gridDesktop.xs}`);
  assert(gridDesktop.ys[0] === gridDesktop.ys[1] && gridDesktop.ys[1] === gridDesktop.ys[2], `[${channel}] 3 cards share exact row Y on desktop: ${gridDesktop.ys}`);
  assert(Math.abs(gridDesktop.ws[0] - gridDesktop.ws[1]) <= 1, `[${channel}] 3 grid columns equal width: ${gridDesktop.ws}`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-01-responsive-grid-desktop.png') });

  // Switch to Mobile (390px) -> verify automatic single-column stack!
  await page.locator('[data-a="dev:2"]').click();
  await page.waitForTimeout(250);
  const gridMobile = await page.evaluate(() => {
    const f = items().find(o => o.name === '作品网格容器');
    const fv = resolved(f, 2);
    const kids = items().filter(o => o.parent === f.id).map(o => resolved(o, 2));
    return { fw: fv.w, xs: kids.map(k => k.x), ys: kids.map(k => k.y), ws: kids.map(k => k.w) };
  });
  assert(gridMobile.xs[0] === gridMobile.xs[1] && gridMobile.xs[1] === gridMobile.xs[2], `[${channel}] Mobile phoneStack stacks 3 cards in 1 column: xs=${gridMobile.xs}`);
  assert(gridMobile.ys[0] < gridMobile.ys[1] && gridMobile.ys[1] < gridMobile.ys[2], `[${channel}] Mobile stacked cards flow vertically: ys=${gridMobile.ys}`);
  assert(gridMobile.ws[0] <= 358, `[${channel}] Mobile stacked card width fits inside 390px viewport: w=${gridMobile.ws[0]}`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-02-responsive-grid-mobile-autostack.png') });

  // Return to Desktop, test child layout panel & multi-select wrapAutoLayout
  await page.locator('[data-a="dev:0"]').click();
  await page.waitForTimeout(150);
  await page.evaluate(() => { const c1 = items().find(o => o.name === '卡片 01'); if (c1) selected(c1.id); });
  await page.waitForTimeout(150);
  const hasChildPanel = await page.locator('#right [data-a="childLayoutAbs"]').count();
  assert(hasChildPanel === 1, `[${channel}] Child inside auto-layout frame displays child layout panel`);

  await page.evaluate(() => {
    const a = items().find(o => o.name === '自由块 A'), b = items().find(o => o.name === '自由块 B');
    sel = [a.id, b.id]; groupFocus = null; render();
  });
  await page.waitForTimeout(120);
  await page.locator('#right [data-a="wrapAutoLayout"]').click();
  await page.waitForTimeout(150);
  const wrapped = await page.evaluate(() => {
    const f = one();
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    return { err, kind: f?.kind, mode: f?.layoutMode, kidCount: items().filter(o => o.parent === f?.id).length };
  });
  assert(!wrapped.err && wrapped.kind === 'frame' && wrapped.mode === 'row' && wrapped.kidCount === 2, `[${channel}] wrapAutoLayout wrapped 2 horizontal items into row frame: ${JSON.stringify(wrapped)}`);

  // 3. Modern Neutral Responsive Component Library + Style Filter + Live Miniature Previews
  await page.evaluate(() => {
    const p = freshPage('现代组件实搭页');
    doc.pages.push(p);
    switchPage(doc.pages.length - 1);
  });
  await page.waitForTimeout(150);
  await page.locator('#left [data-a="tab:styles"]').click();
  await page.waitForTimeout(250);
  await page.locator('#left [data-a="compStyleFilter:modern"]').click();
  await page.waitForTimeout(250);

  const modernCards = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#left .modVisualCard[data-a^="insertModernModule:"]')];
    const validThumbs = cards.filter(c => {
      const m = c.querySelector('.modThumb .mini');
      return m && m.innerHTML.trim().length > 20;
    });
    return { total: cards.length, validThumbs: validThumbs.length };
  });
  assert(modernCards.total === 9 && modernCards.validThumbs === 9, `[${channel}] All 9 modern components render live miniature thumbnails (${modernCards.validThumbs}/${modernCards.total})`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-04-modern-components-gallery.png') });

  // Insert Navbar + Hero + 3-Col Work Grid + CTA onto the blank page!
  for (const key of ['modNavbar', 'modHero', 'modWorkGrid', 'modCtaBar']) {
    await page.locator(`#left [data-a="insertModernModule:${key}"]`).click();
    await page.waitForTimeout(160);
  }
  const builtPage = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    sel = []; render();
    const grid = items().find(o => o.name === '三栏响应式作品网格');
    const cards0 = items().filter(o => o.parent === grid?.id).map(o => resolved(o, 0));
    composePage(pg(), 2);
    const cards2 = items().filter(o => o.parent === grid?.id).map(o => resolved(o, 2));
    return { err, count: items().length, deskCols: cards0.map(c => c.x), mobXs: cards2.map(c => c.x), mobYs: cards2.map(c => c.y) };
  });
  assert(!builtPage.err, `[${channel}] Built modern responsive page validates cleanly: ${builtPage.err}`);
  assert(builtPage.deskCols[0] < builtPage.deskCols[1] && builtPage.deskCols[1] < builtPage.deskCols[2], `[${channel}] Modern 3-col work grid lays out horizontally on desktop`);
  assert(builtPage.mobXs[0] === builtPage.mobXs[1] && builtPage.mobYs[0] < builtPage.mobYs[1], `[${channel}] Modern 3-col work grid auto-stacks vertically on mobile`);
  await page.waitForTimeout(200);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-05-modern-built-page.png') });

  // Also test inserting a SORA module ('works') onto a new page -> verify nested sub-groups are preserved!
  await page.locator('#left [data-a="compStyleFilter:sora"]').click();
  await page.waitForTimeout(150);
  await page.locator('#left [data-a="insertAeroModule:works"]').click();
  await page.waitForTimeout(200);
  const insertedSora = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    const rootG = pageGroups().find(g => !g.parentGroup && g.name.includes('近期作品'));
    const subs = rootG ? pageGroups().filter(g => g.parentGroup === rootG.id) : [];
    return { err, rootName: rootG?.name, subNames: subs.map(s => s.name) };
  });
  assert(!insertedSora.err && insertedSora.subNames.length === 4, `[${channel}] Inserted SORA module preserves all 4 nested sub-groups: ${JSON.stringify(insertedSora)}`);

  // Reset filter to 'all'
  await page.locator('#left [data-a="compStyleFilter:all"]').click();

  assert(errors.length === 0, `[${channel}] Zero runtime errors: ${errors.join(' | ')}`);
  await browser.close();
}

(async () => {
  await runForChannel('chrome', true);
  await runForChannel('msedge', false);
  console.log('ALL_PHASE2_DUAL_BROWSER_TESTS_PASSED');
})().catch(e => { console.error(e); process.exit(1); });
