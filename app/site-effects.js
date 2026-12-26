'use strict';
// Webcraft v1.8.0 Interactive & Classic Indie-Web Engine:
// 1. Inner Scrollable Containers (scrollBox: y / x / both + slim / classic / hidden / retro98 scrollbars)
// 2. Infinite Marquee Ticker & Image Strips (marquee: left / right / up / down, pure CSS seamless loop)
// 3. Image Hover/Press Rollover Swap (hoverSource / activeSource, supports PNG/WebP/animated GIF)
// 4. MF2FM / Indie-Web Site Effects (vendored MIT tholman/cursor-effects + Canvas Snow/Petals/Stars/Clicksplosion)
// 5. Built-in Tiled Pattern Background Presets

const specialContainerCSS =
 // Inner Scrollbox
 '.wc-scrollbox{pointer-events:auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}' +
 '.wc-scrollbox.wc-sb-y{overflow-y:auto!important;overflow-x:hidden!important}' +
 '.wc-scrollbox.wc-sb-x{overflow-x:auto!important;overflow-y:hidden!important}' +
 '.wc-scrollbox.wc-sb-both{overflow:auto!important}' +
 '.wc-sb-slim{scrollbar-width:thin;scrollbar-color:rgba(100,116,139,.58) rgba(148,163,184,.12)}' +
 '.wc-sb-slim::-webkit-scrollbar{width:7px;height:7px}' +
 '.wc-sb-slim::-webkit-scrollbar-track{background:rgba(148,163,184,.12);border-radius:99px}' +
 '.wc-sb-slim::-webkit-scrollbar-thumb{background:rgba(100,116,139,.52);border-radius:99px}' +
 '.wc-sb-slim::-webkit-scrollbar-thumb:hover{background:rgba(71,85,105,.78)}' +
 '.wc-sb-hidden{scrollbar-width:none}.wc-sb-hidden::-webkit-scrollbar{display:none}' +
 '.wc-sb-retro98{scrollbar-width:auto;scrollbar-color:#c0c0c0 #dfdfdf}' +
 '.wc-sb-retro98::-webkit-scrollbar{width:16px;height:16px;background:#dfdfdf}' +
 '.wc-sb-retro98::-webkit-scrollbar-track{background:repeating-conic-gradient(#dfdfdf 0% 25%,#ffffff 0% 50%) 50% / 2px 2px}' +
 '.wc-sb-retro98::-webkit-scrollbar-thumb{background:#c0c0c0;border-top:2px solid #ffffff;border-left:2px solid #ffffff;border-right:2px solid #404040;border-bottom:2px solid #404040}' +
 '.wc-sb-retro98::-webkit-scrollbar-button{background:#c0c0c0;height:16px;width:16px;border-top:2px solid #ffffff;border-left:2px solid #ffffff;border-right:2px solid #404040;border-bottom:2px solid #404040}' +
 // Editor badges for scrollbox & marquee (only visible on hover/select so idle canvas stays 100% clean WYSIWYG)
 '#board .object.wc-ed-scrollbox{overflow:hidden!important}' +
 '#board .object.wc-ed-scrollbox::after{content:"↕ 区域滚动";position:absolute;top:4px;right:4px;z-index:20;padding:1px 6px;border-radius:4px;background:rgba(24,24,27,.86);color:#e4e4e7;font:600 10px/1.5 system-ui,sans-serif;pointer-events:none;border:1px solid rgba(255,255,255,.18);opacity:0;transition:opacity .12s ease}' +
 '#board .object.wc-ed-marquee::after{content:"⇄ 循环滚动";position:absolute;top:4px;right:4px;z-index:20;padding:1px 6px;border-radius:4px;background:rgba(24,24,27,.86);color:#e4e4e7;font:600 10px/1.5 system-ui,sans-serif;pointer-events:none;border:1px solid rgba(255,255,255,.18);opacity:0;transition:opacity .12s ease}' +
 '#board .object.wc-ed-scrollbox:is(:hover,.selected)::after,#board .object.wc-ed-marquee:is(:hover,.selected)::after{opacity:.94}' +
 // Infinite Marquee (Frame Strip & Text Ticker)
 '.wc-marquee{overflow:hidden!important;pointer-events:auto!important;box-sizing:border-box!important;padding:0 8px!important}' +
 '.wc-mq-track{display:flex;position:relative;will-change:transform}' +
 '.wc-mq-track.wc-mq-left{flex-direction:row;animation:wc-mq-left var(--wc-mq-dur,14s) linear infinite}' +
 '.wc-mq-track.wc-mq-right{flex-direction:row;animation:wc-mq-right var(--wc-mq-dur,14s) linear infinite}' +
 '.wc-mq-track.wc-mq-up{flex-direction:column;animation:wc-mq-up var(--wc-mq-dur,14s) linear infinite}' +
 '.wc-mq-track.wc-mq-down{flex-direction:column;animation:wc-mq-down var(--wc-mq-dur,14s) linear infinite}' +
 '.wc-marquee:hover .wc-mq-pause{animation-play-state:paused}' +
 '.wc-mq-seg{flex:none;position:relative}' +
 '.wc-mq-text-track{display:inline-flex;align-items:center;height:100%;white-space:nowrap;will-change:transform}' +
 '.wc-mq-text-track.wc-mq-left{animation:wc-mq-left var(--wc-mq-dur,14s) linear infinite}' +
 '.wc-mq-text-track.wc-mq-right{animation:wc-mq-right var(--wc-mq-dur,14s) linear infinite}' +
 '.wc-mq-text-track span{flex:none;padding-right:3.5em}' +
 '@keyframes wc-mq-left{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-50%,0,0)}}' +
 '@keyframes wc-mq-right{0%{transform:translate3d(-50%,0,0)}100%{transform:translate3d(0,0,0)}}' +
 '@keyframes wc-mq-up{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(0,-50%,0)}}' +
 '@keyframes wc-mq-down{0%{transform:translate3d(0,-50%,0)}100%{transform:translate3d(0,0,0)}}' +
 // Image Hover / Active Rollover Swap
 '.wc-img-swap{cursor:pointer!important;pointer-events:auto!important}' +
 '.wc-img-swap img{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}' +
 '.wc-img-swap .wc-img-hover,.wc-img-swap .wc-img-active{opacity:0;pointer-events:none}' +
 '.wc-img-swap-fade .wc-img-hover,.wc-img-swap-fade .wc-img-active,.wc-img-swap-fade .wc-img-base{transition:opacity .18s ease}' +
 '.wc-img-swap:hover .wc-img-hover,.wc-img-swap:focus-visible .wc-img-hover{opacity:1}' +
 '.wc-img-swap:hover .wc-img-base.wc-img-hide-on-hover{opacity:0}' +
 '.wc-img-swap:active .wc-img-active{opacity:1}' +
 // Classic MF2FM Kinetic Text FX
 '@keyframes wc-wobble-char{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}' +
 '.wc-textfx-wobble .wc-wch{display:inline-block;animation:wc-wobble-char 1.4s ease-in-out infinite;animation-delay:calc(var(--i,0) * 75ms)}' +
 '@keyframes wc-rainbow-flow{0%{background-position:0% 50%}100%{background-position:200% 50%}}' +
 '.wc-textfx-rainbow{background-image:linear-gradient(90deg,#ff4d6d,#ffb703,#38b000,#00b4d8,#8338ec,#ff4d6d)!important;background-size:200% auto!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:wc-rainbow-flow 3.6s linear infinite}' +
 '@keyframes wc-glitch-jitter{0%,86%,100%{transform:translate(0,0);text-shadow:none}88%{transform:translate(-2px,0);text-shadow:2px 0 #00f0ff,-2px 0 #ff2a6d}92%{transform:translate(2px,1px);text-shadow:-2px 0 #00f0ff,2px 0 #ff2a6d}96%{transform:translate(-1px,-1px);text-shadow:1px 0 #00f0ff,-1px 0 #ff2a6d}}' +
 '.wc-textfx-glitch{animation:wc-glitch-jitter 2.8s steps(1) infinite}' +
 '@media(prefers-reduced-motion:reduce){.wc-mq-track,.wc-mq-text-track,.wc-textfx-wobble .wc-wch,.wc-textfx-rainbow,.wc-textfx-glitch{animation:none!important}}';

if (typeof document !== 'undefined' && !document.getElementById('wcSpecialContainerStyle')) {
 document.head.insertAdjacentHTML('beforeend', '<style id="wcSpecialContainerStyle">' + specialContainerCSS + '</style>');
}

// Vendored MIT cursor-effects source cache for standalone offline export
const vendorCursorEffectsCode = { js: '' };
if (typeof fetch === 'function') {
 fetch('assets/cursor-effects.js').then(r => r.ok ? r.text() : '').then(t => { if (t) vendorCursorEffectsCode.js = t; }).catch(() => {});
}

// Validation helpers
const validScrollBox = v => v === undefined || v === null || ['none', 'y', 'x', 'both'].includes(v);
const validScrollSkin = v => v === undefined || v === null || ['slim', 'classic', 'hidden', 'retro98'].includes(v);
const validMarquee = v => v === undefined || v === null || ['none', 'left', 'right', 'up', 'down'].includes(v);
const validSiteEffects = e => {
 if (e === undefined || e === null) return true;
 if (typeof e !== 'object' || Array.isArray(e)) return false;
 const okCursor = ['none', 'fairyDust', 'bubble', 'snowflake', 'rainbow', 'ghost', 'followingDot', 'character'];
 const okAmb = ['none', 'snow', 'petals', 'stars'];
 const okClick = ['none', 'spark', 'hearts'];
 if (e.cursorFx !== undefined && !okCursor.includes(e.cursorFx)) return false;
 if (e.ambientFx !== undefined && !okAmb.includes(e.ambientFx)) return false;
 if (e.clickFx !== undefined && !okClick.includes(e.clickFx)) return false;
 if (e.cursorText !== undefined && (typeof e.cursorText !== 'string' || e.cursorText.length > 24)) return false;
 return true;
};

// Shift absolute left/top CSS coordinates ONLY on the rendered element's outer opening tag
function shiftOuterPos(html, dx, dy) {
 return html.replace(/^(<(?:div|a)\b[^>]*?\bstyle=")([^"]*)"/i, (_, pre, st) => {
  const next = st
   .replace(/(^|;)left:(-?[\d.]+)px/i, (_, p, n) => p + 'left:' + round(Number(n) + dx) + 'px')
   .replace(/(^|;)top:(-?[\d.]+)px/i, (_, p, n) => p + 'top:' + round(Number(n) + dy) + 'px');
  return pre + next + '"';
 });
}

// Recursively compose real nested DOM containers for:
// 1. Frames with cssClass (7.css / 98.css / XP.css / system.css / aqua.css / imported CSS) in Editor, Preview & Export
//    so native CSS descendant/child selectors (.window.glass > .title-bar, .window.active .title-bar-controls, etc.) match authentically!
// 2. Inner Scrollboxes & Frame Infinite Marquees in Visitor Preview & Offline Export!
function composeSpecialContainers(p, scene, d, w, drawRaw, unit = 'px', live = false) {
 const byId = new Map(scene.map((o, idx) => [o.id, { o, idx }]));
 const specialFrames = [];
 for (const o of scene) {
  if (o.kind !== 'frame') continue;
  const v = resolved(o, d, w);
  if (v.hidden) continue;
  const isSB = !live && !!(v.scrollBox && v.scrollBox !== 'none');
  const isMQ = !live && !!(v.marquee && v.marquee !== 'none');
  const isCssHost = !!(v.cssClass && v.cssClass.trim());
  if (isSB || isMQ || isCssHost) specialFrames.push({ o, v, isSB, isMQ, isCssHost });
 }
 if (!specialFrames.length) return null;

 // Map each layer to its nearest nested host frame
 const specialIds = new Set(specialFrames.map(s => s.o.id));
 const specialById = new Map(specialFrames.map(s => [s.o.id, s]));
 const kidsBySpecial = new Map(specialFrames.map(s => [s.o.id, []]));
 const claimed = new Set();

 const nearestSpecialAncestor = (o) => {
  let cur = o.parent, guard = 0;
  while (cur && guard++ < 24) {
   if (specialIds.has(cur)) return cur;
   cur = byId.get(cur)?.o?.parent || null;
  }
  return null;
 };

 for (const o of scene) {
  const hostId = nearestSpecialAncestor(o);
  if (hostId) {
   claimed.add(o.id);
   kidsBySpecial.get(hostId).push(o);
  }
 }

 const conv = (html) => unit === 'vw' ? responsiveUnits(html, d, 'vw') : html;

 const renderSpecialFrame = (entry, zIndex) => {
  const { o, v, isSB, isMQ } = entry;
  const baseHtml = live ? drawRaw(o) : drawRaw(o, zIndex);
  if (!baseHtml) return '';
  const kids = kidsBySpecial.get(o.id) || [];
  let minX = Infinity, minY = Infinity, maxX = 0, maxY = 0;
  const renderedKids = [];
  for (const k of kids) {
   const kv = resolved(k, d, w);
   if (kv.hidden) continue;
   const rx = kv.x - v.x, ry = kv.y - v.y;
   minX = Math.min(minX, rx);
   minY = Math.min(minY, ry);
   maxX = Math.max(maxX, rx + kv.w);
   maxY = Math.max(maxY, ry + kv.h);
   const kIdx = byId.get(k.id)?.idx ?? zIndex;
   const rawKid = specialById.has(k.id) ? renderSpecialFrame(specialById.get(k.id), kIdx) : (live ? drawRaw(k) : drawRaw(k, kIdx));
   if (rawKid) renderedKids.push(shiftOuterPos(rawKid, -v.x, -v.y));
  }

  let innerMarkup = '';
  let extraCls = '';
  if (isMQ) {
   const dir = v.marquee;
   const horiz = dir === 'left' || dir === 'right';
   const dur = clamp(Number(v.marqueeSpeed) || 14, 4, 40);
   const pauseCls = v.marqueePause === false ? '' : ' wc-mq-pause';
   const padGap = 24;
   const segW = horiz ? Math.max(v.w, (Number.isFinite(maxX) ? maxX : v.w) + padGap) : v.w;
   const segH = !horiz ? Math.max(v.h, (Number.isFinite(maxY) ? maxY : v.h) + padGap) : v.h;
   const kidsJoined = renderedKids.join('');
   const segStyle = `width:${round(segW)}px;height:${round(segH)}px;`;
   const trackStyle = `--wc-mq-dur:${dur}s;` + (horiz ? `width:${round(segW * 2)}px;height:${round(segH)}px;` : `width:${round(segW)}px;height:${round(segH * 2)}px;`);
   innerMarkup = `<div class="wc-mq-track wc-mq-${dir}${pauseCls}" style="${trackStyle}"><div class="wc-mq-seg" style="${segStyle}">${kidsJoined}</div><div class="wc-mq-seg" aria-hidden="true" style="${segStyle}">${kidsJoined}</div></div>`;
   extraCls = ' wc-marquee';
  } else if (isSB) {
   const skin = ['slim', 'classic', 'hidden', 'retro98'].includes(v.scrollSkin) ? v.scrollSkin : 'slim';
   const padBottom = 16;
   const innerW = Math.max(v.w - (v.scrollBox === 'y' ? 2 : 0), (Number.isFinite(maxX) ? maxX + 12 : v.w));
   const innerH = Math.max(v.h - (v.scrollBox === 'x' ? 2 : 0), (Number.isFinite(maxY) ? maxY + padBottom : v.h));
   innerMarkup = `<div class="wc-sb-inner" style="position:relative;width:${round(innerW)}px;height:${round(innerH)}px;pointer-events:auto">${renderedKids.join('')}</div>`;
   extraCls = ` wc-scrollbox wc-sb-${v.scrollBox} wc-sb-${skin}`;
  } else if (renderedKids.length) {
   // Real DOM child nesting for cssClass containers (7.css / 98.css / XP.css / system.css / aqua.css / custom CSS!)
   innerMarkup = renderedKids.join('');
  }

  let out = extraCls ? baseHtml.replace(/class="([^"]*)"/, (_, c) => `class="${c}${extraCls}"`) : baseHtml;
  if (innerMarkup) out = out.replace(/<\/(div|a)>$/, innerMarkup + '</$1>');
  return out;
 };

 const chunks = [];
 for (let i = 0; i < scene.length; i++) {
  const o = scene[i];
  if (claimed.has(o.id)) continue;
  if (specialById.has(o.id)) chunks.push(conv(renderSpecialFrame(specialById.get(o.id), i)));
  else chunks.push(conv(live ? drawRaw(o) : drawRaw(o, i)));
 }
 return chunks.join('');
}

// Built-in 1-click offline tiled pattern presets (lossless tiny SVG/PNG data URIs!)
function makeTiledPatternPng(kind) {
 if (typeof document === 'undefined') return '';
 const c = document.createElement('canvas');
 const ctx = c.getContext('2d');
 if (kind === 'dots') {
  c.width = 24; c.height = 24;
  ctx.fillStyle = '#f6f5f2'; ctx.fillRect(0, 0, 24, 24);
  ctx.fillStyle = 'rgba(24,24,27,0.16)'; ctx.beginPath(); ctx.arc(12, 12, 1.35, 0, Math.PI * 2); ctx.fill();
 } else if (kind === 'win98') {
  c.width = 4; c.height = 4;
  ctx.fillStyle = '#008080'; ctx.fillRect(0, 0, 4, 4);
  ctx.fillStyle = '#007575'; ctx.fillRect(0, 0, 2, 2); ctx.fillRect(2, 2, 2, 2);
 } else if (kind === 'grid') {
  c.width = 32; c.height = 32;
  ctx.fillStyle = '#f8f8f6'; ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = 'rgba(20,20,24,0.08)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(32, 0.5); ctx.moveTo(0.5, 0); ctx.lineTo(0.5, 32); ctx.stroke();
 } else if (kind === 'darkChecker') {
  c.width = 16; c.height = 16;
  ctx.fillStyle = '#111216'; ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#17191f'; ctx.fillRect(0, 0, 8, 8); ctx.fillRect(8, 8, 8, 8);
 }
 return c.toDataURL('image/png');
}

const TILED_PATTERN_PRESETS = [
 { id: 'dots', label: '极简点阵', bg: '#f6f5f2', zoom: 100 },
 { id: 'grid', label: '平面网格', bg: '#f8f8f6', zoom: 100 },
 { id: 'win98', label: 'Win98 复古蓝绿', bg: '#008080', zoom: 100 },
 { id: 'darkChecker', label: '暗黑细格纹', bg: '#111216', zoom: 100 }
];

// Self-contained MF2FM & MIT cursor-effects runtime (works in BOTH Visitor Preview AND Standalone Offline Export!)
function mountSiteEffects(container, cfg) {
 if (typeof window === 'undefined' || !cfg) return null;
 if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
 const cleanups = [];
 const host = container || document.body;
 const isWindow = !container || container === document.body || container === document.documentElement;

 // 1. MIT tholman/cursor-effects trails
 const cfx = cfg.cursorFx;
 if (cfx && cfx !== 'none' && window.cursoreffects) {
  const map = {
   fairyDust: () => new window.cursoreffects.fairyDustCursor({ element: isWindow ? undefined : host, colors: ['#ffe66d', '#7dd3fc', '#f472b6', '#ffffff'] }),
   bubble: () => new window.cursoreffects.bubbleCursor({ element: isWindow ? undefined : host }),
   snowflake: () => new window.cursoreffects.snowflakeCursor({ element: isWindow ? undefined : host }),
   rainbow: () => new window.cursoreffects.rainbowCursor({ element: isWindow ? undefined : host, length: 14, size: 3 }),
   ghost: () => new window.cursoreffects.ghostCursor({ element: isWindow ? undefined : host }),
   followingDot: () => new window.cursoreffects.followingDotCursor({ element: isWindow ? undefined : host, color: ['rgba(20,20,24,0.34)'] }),
   character: () => {
    const chars = String(cfg.cursorText || '✦ ✧ ★ ✩').trim().split(/\s+/).filter(Boolean);
    return new window.cursoreffects.characterCursor({ element: isWindow ? undefined : host, characters: chars.length ? chars : ['✦', '✧', '★'], colors: ['#ffffff', '#fde047', '#93c5fd', '#f9a8d4'] });
   }
  };
  try {
   const inst = map[cfx]?.();
   if (inst && typeof inst.destroy === 'function') cleanups.push(() => { try { inst.destroy(); } catch {} });
  } catch {}
 }

 // 2. Zero-dep Canvas Ambient FX (MF2FM Snow / Petals / Stars) + Clicksplosion (Spark / Hearts)
 const amb = cfg.ambientFx && cfg.ambientFx !== 'none' ? cfg.ambientFx : '';
 const clk = cfg.clickFx && cfg.clickFx !== 'none' ? cfg.clickFx : '';
 if (amb || clk) {
  const cvs = document.createElement('canvas');
  cvs.setAttribute('aria-hidden', 'true');
  if (isWindow) {
   cvs.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:99980';
   document.body.appendChild(cvs);
  } else {
   // Mount inside host so effects work cleanly even inside Top-Layer <dialog> elements!
   if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
   cvs.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:99980';
   host.appendChild(cvs);
  }
  const ctx = cvs.getContext('2d');
  let W = 0, H = 0, raf = 0;
  const syncSize = () => {
   if (isWindow) {
    W = window.innerWidth; H = window.innerHeight;
    cvs.width = W; cvs.height = H;
   } else {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    cvs.width = W; cvs.height = H;
   }
  };
  syncSize();
  window.addEventListener('resize', syncSize, { passive: true });
  cleanups.push(() => window.removeEventListener('resize', syncSize));

  const drops = [];
  if (amb) {
   const count = amb === 'stars' ? 42 : 48;
   for (let i = 0; i < count; i++) {
    drops.push({
     x: Math.random() * W, y: Math.random() * H,
     r: amb === 'stars' ? 1 + Math.random() * 2.2 : 2 + Math.random() * 4.5,
     vx: (Math.random() - 0.5) * (amb === 'petals' ? 1.1 : 0.6),
     vy: amb === 'stars' ? 0 : 0.6 + Math.random() * 1.4,
     a: Math.random() * Math.PI * 2,
     va: (Math.random() - 0.5) * 0.04,
     c: amb === 'petals' ? ['#fda4af', '#fecdd3', '#fb7185', '#fef3c7'][i % 4] : '#ffffff'
    });
   }
  }
  const bursts = [];
  const onClick = (e) => {
   const r = isWindow ? { left: 0, top: 0 } : host.getBoundingClientRect();
   const cx = e.clientX - r.left, cy = e.clientY - r.top;
   if (cx < 0 || cy < 0 || cx > W || cy > H) return;
   const palette = clk === 'hearts' ? ['#ff4d6d', '#ff85a1', '#ffb3c1', '#ffffff'] : ['#fde047', '#38bdf8', '#f472b6', '#ffffff'];
   for (let i = 0; i < 14; i++) {
    const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.3;
    const sp = 1.6 + Math.random() * 3.4;
    bursts.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 1.1, life: 1, sym: clk === 'hearts' ? '♥' : '✦', c: palette[i % palette.length], sz: 10 + Math.random() * 7 });
   }
  };
  if (clk) {
   (isWindow ? window : host).addEventListener('pointerdown', onClick, { passive: true });
   cleanups.push(() => (isWindow ? window : host).removeEventListener('pointerdown', onClick));
  }

  const tick = () => {
   ctx.clearRect(0, 0, W, H);
   if (amb) {
    for (const p of drops) {
     p.a += p.va;
     if (amb === 'stars') {
      const alpha = 0.25 + 0.75 * Math.abs(Math.sin(p.a * 1.8));
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
     } else {
      p.x += p.vx + Math.sin(p.a) * 0.45;
      p.y += p.vy;
      if (p.y > H + 12) { p.y = -12; p.x = Math.random() * W; }
      if (p.x > W + 12) p.x = -12; else if (p.x < -12) p.x = W + 12;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = p.c; ctx.globalAlpha = amb === 'snow' ? 0.78 : 0.85;
      if (amb === 'petals') {
       ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.3, p.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      } else {
       ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
     }
    }
   }
   for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.x += b.vx; b.y += b.vy; b.vy += 0.08; b.life -= 0.028;
    if (b.life <= 0) { bursts.splice(i, 1); continue; }
    ctx.save(); ctx.globalAlpha = b.life; ctx.fillStyle = b.c;
    ctx.font = `700 ${Math.round(b.sz)}px system-ui,sans-serif`;
    ctx.fillText(b.sym, b.x - b.sz / 2, b.y + b.sz / 2);
    ctx.restore();
   }
   raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  cleanups.push(() => { cancelAnimationFrame(raf); cvs.remove(); });
 }

 return () => { for (const fn of cleanups) try { fn(); } catch {} };
}

function activeSiteEffects(project = doc) {
 const e = project?.siteEffects;
 if (!e || typeof e !== 'object') return null;
 const has = (e.cursorFx && e.cursorFx !== 'none') || (e.ambientFx && e.ambientFx !== 'none') || (e.clickFx && e.clickFx !== 'none');
 return has ? e : null;
}

function attachSiteEffectsExport(project, files) {
 const e = activeSiteEffects(project);
 if (!e) return { tags: '', runtime: '' };
 let tags = '';
 if (e.cursorFx && e.cursorFx !== 'none' && vendorCursorEffectsCode.js) {
  files['assets/cursor-effects.js'] = new TextEncoder().encode(vendorCursorEffectsCode.js);
  tags += '<script src="assets/cursor-effects.js"></script>';
 }
 const cfgJson = JSON.stringify(e).replace(/</g, '\\u003c');
 const runtime = tags + '<script>(function(){const fn=' + mountSiteEffects.toString() + ';window.addEventListener("DOMContentLoaded",function(){fn(null,' + cfgJson + ');});})();<\/script>';
 return { tags, runtime };
}

globalThis.specialContainerCSS = specialContainerCSS;
globalThis.validScrollBox = validScrollBox;
globalThis.validScrollSkin = validScrollSkin;
globalThis.validMarquee = validMarquee;
globalThis.validSiteEffects = validSiteEffects;
globalThis.composeSpecialContainers = composeSpecialContainers;
globalThis.makeTiledPatternPng = makeTiledPatternPng;
globalThis.TILED_PATTERN_PRESETS = TILED_PATTERN_PRESETS;
globalThis.mountSiteEffects = mountSiteEffects;
globalThis.activeSiteEffects = activeSiteEffects;
globalThis.attachSiteEffectsExport = attachSiteEffectsExport;
