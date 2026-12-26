'use strict';
// Ruthless Real-Browser Geometric Layout Auditor for Webcraft Templates
// Checks EVERY layer in Preview (1440px) for:
// 1. Parent-child containment spills (children spilling outside their non-scrollBox parent frame)
// 2. Sibling overlaps inside the same parent container
// 3. Text vertical/horizontal clipping (scrollHeight > clientHeight + 3)
// 4. Elements extending past the page canvas bounds (x < 0, x+w > 1440, y+h > page.height)
const pw = require('M:\\WC-Development\\browser-tools\\node_modules\\playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const rel = req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  const full = path.resolve(ROOT, 'app', rel);
  if (!full.startsWith(path.resolve(ROOT, 'app')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await pw.chromium.launch({ channel: 'chrome', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1100 } })).newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-a="sample:5"]');

  const targets = [
    { idx: 0, name: 'SORA 晴空' },
    { idx: 1, name: 'CARGO EDITORIAL' },
    { idx: 2, name: 'BENTO STUDIO' },
    { idx: 3, name: 'AURORA NOIR' },
    { idx: 4, name: 'NAVI ANGEL' },
    { idx: 5, name: 'WIN7 PORTAL' },
    { idx: 6, name: 'WIN98 BUNKER' },
    { idx: 7, name: 'WINXP LUNA' },
    { idx: 8, name: 'MAC OS 7' },
    { idx: 9, name: 'MAC OS X AQUA' }
  ];

  let totalIssues = 0;
  for (const t of targets) {
    await page.evaluate(() => { dirty = false; });
    if (await page.locator('.top [data-a="home"]').count()) await page.locator('.top [data-a="home"]').click();
    await page.waitForSelector(`[data-a="sample:${t.idx}"]`);
    await page.locator(`[data-a="sample:${t.idx}"]`).click();
    await page.waitForSelector('#board');
    await page.waitForTimeout(200);
    await page.locator('.top [data-a="preview"]').click();
    await page.waitForSelector('.previewSite');
    await page.waitForTimeout(300);

    const report = await page.evaluate(() => {
      const p = pg();
      const byId = new Map(p.layers.map(l => [l.id, l]));
      const pageW = width(0), pageH = heightFor(p, 0);
      const issues = [];

      // 1. Model-level composed bounds check (parent containment & sibling overlap)
      composePage(p, 0);
      const boxes = new Map();
      for (const l of p.layers) {
        const v = resolved(l, 0);
        if (!v.hidden) boxes.set(l.id, { l, v });
      }
      const isInsideScroll = (layer) => {
        let cur = layer.parent, guard = 0;
        while (cur && guard++ < 20) {
          const pRec = boxes.get(cur);
          if (!pRec) break;
          if (pRec.v.scrollBox && pRec.v.scrollBox !== 'none') return true;
          cur = pRec.l.parent;
        }
        return false;
      };
      // Check containment
      for (const [id, { l, v }] of boxes) {
        if (l.locked || l.name.includes('折射光面')) continue;
        if (!isInsideScroll(l) && (v.x < -2 || v.x + v.w > pageW + 2 || v.y + v.h > pageH + 2)) {
          issues.push(`[PAGE_BOUNDS] ${l.name} (${l.id}): x=${v.x},y=${v.y},w=${v.w},h=${v.h} exceeds ${pageW}x${pageH}`);
        }
        if (l.parent && boxes.has(l.parent)) {
          const par = boxes.get(l.parent);
          const pv = par.v;
          const isScroll = pv.scrollBox && pv.scrollBox !== 'none';
          if (!isScroll) {
            const ovR = (v.x + v.w) - (pv.x + pv.w);
            const ovB = (v.y + v.h) - (pv.y + pv.h);
            const ovL = pv.x - v.x;
            const ovT = pv.y - v.y;
            if (ovR > 3 || ovB > 3 || ovL > 3 || ovT > 3) {
              issues.push(`[SPILL] ${l.name} (${l.id}) spills outside parent ${par.l.name} (${par.l.id}): L=${Math.round(ovL)} T=${Math.round(ovT)} R=${Math.round(ovR)} B=${Math.round(ovB)}`);
            }
          }
        }
      }
      // Check sibling overlaps within same parent frame
      const byParent = new Map();
      for (const [id, rec] of boxes) {
        if (!rec.l.parent) continue;
        if (!byParent.has(rec.l.parent)) byParent.set(rec.l.parent, []);
        byParent.get(rec.l.parent).push(rec);
      }
      for (const [pid, kids] of byParent) {
        for (let i = 0; i < kids.length; i++) {
          for (let j = i + 1; j < kids.length; j++) {
            const a = kids[i].v, b = kids[j].v;
            const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (ix > 2 && iy > 2) {
              issues.push(`[SIB_OVERLAP] inside ${byId.get(pid)?.name}: "${kids[i].l.name}" overlaps "${kids[j].l.name}" by ${Math.round(ix)}x${Math.round(iy)}px`);
            }
          }
        }
      }
      // 2. Real DOM check in .previewSite for text clipping & margin shift
      const site = document.querySelector('.previewSite');
      for (const el of site.querySelectorAll('.object.text')) {
        if (el.classList.contains('wc-marquee')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none') continue;
        if (el.scrollHeight > el.clientHeight + 4) {
          issues.push(`[TEXT_CLIP_Y] "${el.textContent.trim().slice(0, 26)}" scrollH=${el.scrollHeight} > clientH=${el.clientHeight}`);
        }
        if (el.scrollWidth > el.clientWidth + 6 && !el.closest('.wc-scrollbox')) {
          issues.push(`[TEXT_CLIP_X] "${el.textContent.trim().slice(0, 26)}" scrollW=${el.scrollWidth} > clientW=${el.clientWidth}`);
        }
      }
      for (const el of site.querySelectorAll('.object')) {
        const cs = getComputedStyle(el);
        if (parseFloat(cs.marginTop) > 0 || parseFloat(cs.marginLeft) > 0) {
          issues.push(`[MARGIN_SHIFT] class="${el.className}" has margin ${cs.marginTop}/${cs.marginLeft}`);
        }
      }
      // 3. Real DOM check inside .wc-embed-inline: chrome (.title-bar, .status-bar, .window-body, .aqua-status, button) MUST stay inside its .object.embed box!
      for (const host of site.querySelectorAll('.object.embed')) {
        const hr = host.getBoundingClientRect();
        if (hr.width < 1 || hr.height < 1) continue;
        for (const ch of host.querySelectorAll('.wc-embed-inline .title-bar, .wc-embed-inline .status-bar, .wc-embed-inline .aqua-status, .wc-embed-inline .window-body, .wc-embed-inline button')) {
          const cr = ch.getBoundingClientRect();
          if (cr.width < 1 || cr.height < 1) continue;
          const ovL = hr.left - cr.left, ovR = cr.right - hr.right, ovT = hr.top - cr.top, ovB = cr.bottom - hr.bottom;
          if (ovL > 4 || ovR > 4 || ovT > 4 || ovB > 4) {
            issues.push(`[EMBED_CHILD_SPILL] <${ch.tagName.toLowerCase()} class="${ch.className}"> spills outside embed (${Math.round(hr.width)}x${Math.round(hr.height)}): L=${Math.round(ovL)} T=${Math.round(ovT)} R=${Math.round(ovR)} B=${Math.round(ovB)}`);
          }
        }
      }
      return issues;
    });

    console.log(`\n=== ${t.name}: ${report.length} issues ===`);
    for (const line of report) console.log('  ' + line);
    totalIssues += report.length;

    await page.locator('[data-a="exitPreview"]').click();
    await page.waitForSelector('#board');
  }
  console.log(`\nTOTAL GEOMETRIC ISSUES ACROSS ALL ${targets.length} TEMPLATES: ${totalIssues}`);
  await browser.close();
  srv.close();
  if (totalIssues > 0) process.exitCode = 1;
})();
