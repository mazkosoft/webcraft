'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('M:/WC-Development/browser-tools/node_modules/playwright-core');

const APP_URL = 'http://127.0.0.1:12898/';
const OUT = 'C:/Users/mazko/.gemini/antigravity/brain/edce0b23-a36b-40b9-83d8-8dfdd116eeb2/review-phase1';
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

  // Open SORA template
  await page.locator('[data-a^="sample:"]').first().click();
  await page.waitForSelector('#board', { timeout: 8000 });
  await page.waitForTimeout(250);

  // 1. Desktop group macro resize/scale + unified radius
  await page.locator('#left .folderGroup [data-a^="selectGroup:"]').nth(1).click();
  await page.waitForTimeout(200);
  const groupState = await page.evaluate(() => {
    const box = document.querySelector('#board .groupScaleBox');
    const handles = box ? [...box.querySelectorAll('[data-group-handle]')].map(h => h.dataset.groupHandle) : [];
    const hasMacroW = !!document.querySelector('#right [data-group-macro="w"]');
    const hasMacroR = !!document.querySelector('#right [data-group-macro="r"]');
    const hasModeResize = !!document.querySelector('#right [data-a="groupResizeMode:resize"].on');
    return { hasBox: !!box, handles, hasMacroW, hasMacroR, hasModeResize };
  });
  assert(groupState.hasBox, `[${channel}] Group scale box visible on desktop`);
  assert(groupState.handles.length === 8, `[${channel}] 8 resize handles on desktop group (got ${groupState.handles.length})`);
  assert(groupState.hasMacroW && groupState.hasMacroR && groupState.hasModeResize, `[${channel}] Macro W/H, unified radius, and resize mode visible`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-01-group-desktop-macro-scale.png') });

  // Test Constrained Resize width + Unified Radius + Proportional Scale
  const macroBefore = await page.evaluate(() => {
    const g = currentVirtualGroup();
    const members = activeVirtualMembers(g);
    const txt = members.find(m => m.kind === 'text');
    const shell = members.filter(m => m.kind === 'rect' || m.kind === 'frame').sort((a, b) => b.w * b.h - a.w * a.h)[0];
    return { w: groupMacroMetrics().w, txtSize: txt ? resolved(txt).size : null, shellR: shell ? resolved(shell).r : null };
  });
  await page.locator('#right [data-group-macro="w"]').fill(String(macroBefore.w + 80));
  await page.locator('#right [data-group-macro="w"]').dispatchEvent('change');
  await page.waitForTimeout(150);
  const afterResize = await page.evaluate(() => {
    const g = currentVirtualGroup();
    const members = activeVirtualMembers(g);
    const txt = members.find(m => m.kind === 'text');
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    return { w: groupMacroMetrics().w, txtSize: txt ? resolved(txt).size : null, err };
  });
  assert(Math.abs(afterResize.w - (macroBefore.w + 80)) <= 4, `[${channel}] Constrained resize widened group cleanly (${macroBefore.w} -> ${afterResize.w})`);
  assert(afterResize.txtSize === macroBefore.txtSize, `[${channel}] Constrained resize preserved crisp text font size`);
  assert(!afterResize.err, `[${channel}] validate(doc) passes after constrained resize: ${afterResize.err}`);

  // Switch to Proportional Scale mode & verify font size + radius scale together
  await page.locator('#right [data-a="groupResizeMode:scale"]').click();
  await page.waitForTimeout(150);
  const scaleWBefore = await page.evaluate(() => groupMacroMetrics().w);
  await page.locator('#right [data-group-macro="w"]').fill(String(Math.round(scaleWBefore * 0.8)));
  await page.locator('#right [data-group-macro="w"]').dispatchEvent('change');
  await page.waitForTimeout(150);
  const afterScale = await page.evaluate(() => {
    const g = currentVirtualGroup();
    const txt = activeVirtualMembers(g).find(m => m.kind === 'text');
    return { w: groupMacroMetrics().w, txtSize: txt ? resolved(txt).size : null };
  });
  assert(afterScale.txtSize < macroBefore.txtSize, `[${channel}] Proportional scale scaled font size down (${macroBefore.txtSize} -> ${afterScale.txtSize})`);

  // Test unified radius adjustment
  await page.locator('#right [data-a="groupRadius:inc"]').click();
  await page.waitForTimeout(120);
  const afterRad = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    return { outerR: groupMacroMetrics().outerR, err };
  });
  assert(!afterRad.err, `[${channel}] validate(doc) passes after unified radius adjust`);

  // Undo back to clean state
  await page.locator('[data-a="undo"]').click();
  await page.locator('[data-a="undo"]').click();
  await page.locator('[data-a="undo"]').click();
  await page.waitForTimeout(150);

  // 2. PS-grade Gradient Engine: 5 styles + 3 methods + Reverse
  // Select a hero banner gradient layer directly so gradient UI is active
  await page.evaluate(() => {
    const gradLayer = items().find(o => !o.locked && paintList(o).some(l => l.enabled && l.type === 'linear'));
    if (gradLayer) selected(gradLayer.id);
  });
  await page.waitForTimeout(150);
  await page.locator('#right [data-work-shell-tab="look"]').click();
  await page.waitForTimeout(200);
  // Pick the first linear gradient layer in the stack
  await page.evaluate(() => {
    const idx = paintList(resolved(one())).findIndex(l => l.enabled && l.type === 'linear');
    if (idx >= 0) { fxIndex = idx; render(); }
  });
  await page.waitForTimeout(150);

  const gradOpts = await page.evaluate(() => {
    const s = document.querySelector('#right select[data-layer-val="gradStyle"]');
    const m = document.querySelector('#right select[data-layer-val="gradMethod"]');
    const rev = document.querySelector('#right [data-a="gradientReverse"]');
    return {
      styles: s ? [...s.options].map(o => o.value) : [],
      methods: m ? [...m.options].map(o => o.value) : [],
      hasReverse: !!rev
    };
  });
  assert(gradOpts.styles.join(',') === 'linear,radial,conic,reflected,diamond', `[${channel}] All 5 PS gradient styles present: ${gradOpts.styles}`);
  assert(gradOpts.methods.join(',') === 'classic,perceptual,smooth', `[${channel}] All 3 PS gradient methods present: ${gradOpts.methods}`);
  assert(gradOpts.hasReverse, `[${channel}] Gradient reverse button present`);

  // Switch to reflected + perceptual, verify CSS & validation
  await page.selectOption('#right select[data-layer-val="gradStyle"]', 'reflected');
  await page.waitForTimeout(120);
  await page.selectOption('#right select[data-layer-val="gradMethod"]', 'perceptual');
  await page.waitForTimeout(150);
  const reflectedInfo = await page.evaluate(() => {
    const l = paintList(resolved(one()))[fxIndex];
    const css = paintColor(l);
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    return { css, err };
  });
  assert(reflectedInfo.css.includes('in oklch') && reflectedInfo.css.includes('50%'), `[${channel}] Reflected + Perceptual CSS valid: ${reflectedInfo.css}`);
  assert(!reflectedInfo.err, `[${channel}] validate(doc) passes for reflected/perceptual: ${reflectedInfo.err}`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-02-gradient-ps-modes.png') });

  // Also test conic, diamond, smooth, and reverse
  for (const [st, mt, mustContain] of [
    ['conic', 'classic', 'conic-gradient(from '],
    ['diamond', 'smooth', 'linear-gradient(to top left']
  ]) {
    await page.selectOption('#right select[data-layer-val="gradStyle"]', st);
    await page.waitForTimeout(80);
    await page.selectOption('#right select[data-layer-val="gradMethod"]', mt);
    await page.waitForTimeout(80);
    const check = await page.evaluate(() => {
      const l = paintList(resolved(one()))[fxIndex];
      let err = null; try { validate(doc); } catch (e) { err = e.message; }
      return { css: paintColor(l), err };
    });
    assert(check.css.includes(mustContain), `[${channel}] ${st}/${mt} CSS contains "${mustContain}": ${check.css}`);
    assert(!check.err, `[${channel}] validate(doc) passes for ${st}/${mt}: ${check.err}`);
  }
  const colorBeforeRev = await page.evaluate(() => {
    const l = paintList(resolved(one()))[fxIndex];
    return [l.color, l.endColor];
  });
  await page.locator('#right [data-a="gradientReverse"]').click();
  await page.waitForTimeout(100);
  const colorAfterRev = await page.evaluate(() => {
    const l = paintList(resolved(one()))[fxIndex];
    return [l.color, l.endColor];
  });
  assert(colorAfterRev[0] === colorBeforeRev[1] && colorAfterRev[1] === colorBeforeRev[0], `[${channel}] Gradient reverse swapped colors cleanly`);

  // 3. Preview Exit Button at Top-Right Original Position
  await page.locator('[data-a="preview"]').click();
  await page.waitForSelector('.previewShell', { timeout: 6000 });
  await page.waitForTimeout(200);
  const previewPos = await page.evaluate(() => {
    const btn = document.querySelector('.previewShell [data-a="exitPreview"]');
    const exp = document.querySelector('.previewShell [data-a="export"]');
    const r = btn?.getBoundingClientRect();
    const er = exp?.getBoundingClientRect();
    return { x: r?.x || 0, right: r?.right || 0, expX: er?.x || 0, vw: window.innerWidth, text: btn?.textContent.trim() };
  });
  assert(previewPos.x > previewPos.vw * 0.65, `[${channel}] Preview exit button is at top-right (x=${previewPos.x} of ${previewPos.vw})`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-03-preview-exit-topright.png') });
  await page.locator('.previewShell [data-a="exitPreview"]').click();
  await page.waitForSelector('#board', { timeout: 6000 });
  await page.waitForTimeout(200);

  // 4. Layer Tree Drag-Out of Frame + Nested Groups + Right-Click Context Menu on Group Folder
  // Create a clean test page to test drag-in, drag-out, nested groups, and right-click ungroup!
  await page.evaluate(() => {
    const p = freshPage('层级测试页');
    const f1 = shape('frame', 80, 80, 320, 220, { name: '外层画框', color: '#eaf4ff', r: 14 });
    const f2 = shape('frame', 440, 80, 260, 180, { name: '目标画框', color: '#f3f7fc', r: 14 });
    const t1 = text('框内文字', 110, 130, 24, { name: '框内文字', w: 180, h: 40, parent: f1.id, color: '#1b3556' });
    const r1 = shape('rect', 80, 340, 120, 60, { name: '按钮底层', color: '#2b8cff', r: 12 });
    const r2 = shape('rect', 84, 344, 112, 26, { name: '顶部高光', color: '#ffffff', r: 10 });
    const t2 = text('主按钮', 100, 355, 16, { name: '按钮标签', w: 80, h: 28, color: '#ffffff' });
    const r3 = shape('rect', 240, 340, 140, 60, { name: '辅助卡片', color: '#dceeff', r: 12 });
    p.layers.push(f1, t1, f2, r1, r2, t2, r3);
    p.groups = [
      { id: 'grp-outer-demo', name: '演示外层组', members: [r3.id] },
      { id: 'grp-sub-btn', name: '玻璃按钮子组', members: [r1.id, r2.id, t2.id], parentGroup: 'grp-outer-demo' }
    ];
    doc.pages.push(p);
    expandedGroups.add('grp-outer-demo');
    expandedGroups.add('grp-sub-btn');
    switchPage(doc.pages.length - 1);
  });
  await page.waitForTimeout(250);

  const nestedValid = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    const groups = [...document.querySelectorAll('#left [data-group]')].map(el => el.dataset.group);
    return { err, groups };
  });
  assert(!nestedValid.err, `[${channel}] Nested group schema validates cleanly: ${nestedValid.err}`);
  assert(nestedValid.groups.includes('grp-outer-demo') && nestedValid.groups.includes('grp-sub-btn'), `[${channel}] Both outer group and nested subgroup rendered with data-group`);

  // Verify dragging child '框内文字' OUT of '外层画框' onto top edge of '目标画框' clears parent!
  const dragOutResult = await page.evaluate(() => {
    const child = items().find(o => o.name === '框内文字');
    const target = items().find(o => o.name === '目标画框');
    const childRow = document.querySelector(`#left [data-layer="${child.id}"]`);
    const targetRow = document.querySelector(`#left [data-layer="${target.id}"]`);
    const tr = targetRow.getBoundingClientRect();
    const dt = new DataTransfer();
    childRow.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    targetRow.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: tr.left + 40, clientY: tr.top + 2, dataTransfer: dt }));
    targetRow.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: tr.left + 40, clientY: tr.top + 2, dataTransfer: dt }));
    childRow.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
    const updated = items().find(o => o.id === child.id);
    return { parentAfter: updated.parent ?? null };
  });
  assert(dragOutResult.parentAfter === null, `[${channel}] Dragging child out of frame in layer tree cleared parent (got ${dragOutResult.parentAfter})`);

  // Right-click on the nested subgroup folder row -> verify context menu with '取消编组' and '移出外层组'
  const subRow = page.locator('#left [data-group="grp-sub-btn"]');
  await subRow.click({ button: 'right' });
  await page.waitForTimeout(200);
  const menuText = await page.locator('#popup').textContent();
  assert(menuText.includes('取消编组') && menuText.includes('重命名组') && menuText.includes('移出外层组'), `[${channel}] Right-click on nested group folder opens complete menu: ${menuText}`);
  if (saveSnaps) await page.screenshot({ path: path.join(OUT, 'after-04-layer-nested-group-contextmenu.png') });

  // Click '取消编组' -> subgroup dissolves cleanly and members move up into parent group!
  await page.locator('#popup [data-a="ungroupRegular"]').click();
  await page.waitForTimeout(150);
  const afterUngroup = await page.evaluate(() => {
    let err = null; try { validate(doc); } catch (e) { err = e.message; }
    const subExists = pageGroups().some(g => g.id === 'grp-sub-btn');
    const outer = pageGroups().find(g => g.id === 'grp-outer-demo');
    return { err, subExists, outerCount: outer?.members.length || 0 };
  });
  assert(!afterUngroup.err && !afterUngroup.subExists && afterUngroup.outerCount === 4, `[${channel}] Subgroup dissolved cleanly into parent group (count=${afterUngroup.outerCount})`);

  assert(errors.length === 0, `[${channel}] Zero runtime errors: ${errors.join(' | ')}`);
  await browser.close();
}

(async () => {
  await runForChannel('chrome', true);
  await runForChannel('msedge', false);
  console.log('ALL_PHASE1_DUAL_BROWSER_TESTS_PASSED');
})().catch(e => { console.error(e); process.exit(1); });
