'use strict';
// Modern Motion Engine for Webcraft powered by vendored MIT open-source libraries:
// - Anime.js v3.2.2 (juliangarnier/anime, MIT) for Scroll Reveal, Spring Physics, Stagger & Ambient Loops
// - Rellax.js (dixonandmoe/rellax, MIT) for 60fps Scroll Parallax
// Zero external CDN dependencies; works identically in Editor canvas replay, Visitor Preview, and Offline ZIP Export.

const ANIM_REVEALS = [
 { key: '', name: '无入场' },
 { key: 'fadeUp', name: '淡入上浮' },
 { key: 'blurUp', name: '柔焦浮现' },
 { key: 'scalePop', name: '微缩弹入' },
 { key: 'slideLeft', name: '左侧滑入' },
 { key: 'slideRight', name: '右侧滑入' },
 { key: 'clipUp', name: '遮罩揭开' }
];
const ANIM_EASES = [
 ['easeOutExpo', '电影感 Expo'],
 ['easeOutCubic', '丝滑减速'],
 ['spring', '物理弹簧']
];
const ANIM_LOOPS = [
 { key: '', name: '无循环' },
 { key: 'float', name: '轻柔悬浮' },
 { key: 'pulse', name: '呼吸微光' },
 { key: 'drift', name: '缓慢漂移' },
 { key: 'sway', name: '微幅摇曳' },
 { key: 'spin', name: '缓慢自转' }
];
const ANIM_PARALLAX_PRESETS = [
 [0, '关闭'],
 [-1.5, '慢 -1.5'],
 [1.5, '浮 +1.5'],
 [-3, '强 -3']
];

const vendorMotionCode = { anime: '', rellax: '' };
if (typeof fetch === 'function') {
 fetch('assets/anime.min.js').then(r => r.ok ? r.text() : '').then(t => { if (t) vendorMotionCode.anime = t; }).catch(() => {});
 fetch('assets/rellax.min.js').then(r => r.ok ? r.text() : '').then(t => { if (t) vendorMotionCode.rellax = t; }).catch(() => {});
}

const ANIM_SCROLL_FX = [
 ['', '无随滚变换'],
 ['zoomOut', '首屏缩放沉降'],
 ['driftLeft', '随滚向左错位'],
 ['driftRight', '随滚向右错位'],
 ['fadeOut', '随滚出渐隐']
];
const ANIM_TEXT_FX = [
 ['', '无文字动效'],
 ['wobble', '波浪摇摆'],
 ['rainbow', '彩虹流动'],
 ['glitch', '信号故障']
];

function validAnim(a) {
 if (a == null) return true;
 if (typeof a !== 'object' || Array.isArray(a)) return false;
 const okR = a.reveal == null || ['', 'fadeUp', 'blurUp', 'scalePop', 'slideLeft', 'slideRight', 'clipUp'].includes(a.reveal);
 const okT = a.trigger == null || ['scroll', 'load'].includes(a.trigger);
 const okE = a.ease == null || ['easeOutExpo', 'easeOutCubic', 'spring'].includes(a.ease);
 const okMs = a.ms == null || (typeof a.ms === 'number' && Number.isFinite(a.ms) && a.ms >= 150 && a.ms <= 3000);
 const okD = a.delay == null || (typeof a.delay === 'number' && Number.isFinite(a.delay) && a.delay >= 0 && a.delay <= 2000);
 const okL = a.loop == null || ['', 'float', 'pulse', 'drift', 'sway', 'spin'].includes(a.loop);
 const okLS = a.loopSec == null || (typeof a.loopSec === 'number' && Number.isFinite(a.loopSec) && a.loopSec >= 1.5 && a.loopSec <= 24);
 const okP = a.parallax == null || (typeof a.parallax === 'number' && Number.isFinite(a.parallax) && a.parallax >= -6 && a.parallax <= 6);
 const okS = a.scrollFx == null || ['', 'zoomOut', 'driftLeft', 'driftRight', 'fadeOut'].includes(a.scrollFx);
 const okTx = a.textFx == null || ['', 'wobble', 'rainbow', 'glitch'].includes(a.textFx);
 return okR && okT && okE && okMs && okD && okL && okLS && okP && okS && okTx;
}

function hasActiveAnim(v) {
 const a = v?.anim;
 return !!(
  (a && (a.reveal || a.loop || a.scrollFx || a.textFx || (Number.isFinite(a.parallax) && Math.abs(a.parallax) >= 0.1))) ||
  (v?.sticky && v.sticky !== 'none') ||
  v?.anchorTarget ||
  (v?.kind === 'image' && v?.lightbox) ||
  (v?.marquee && v.marquee !== 'none')
 );
}
function validSticky(s) { return s == null || ['none', 'top', 'fixed'].includes(s); }

function animAttrs(v, live = false, objId = '', stickyHost = null) {
 if (live) return '';
 let out = '';
 if (objId) out += ' data-wc-sec-id="' + esc(objId) + '"';
 const stMode = stickyHost?.sticky || v?.sticky;
 if (stMode === 'top' || stMode === 'fixed') {
  const stTop = Math.round(clamp(Number((stickyHost?.stickyTop ?? v?.stickyTop) ?? 24), 0, 400));
  out += ' data-wc-sticky="' + esc(stMode) + '" data-wc-sticky-top="' + stTop + '"';
  if (stickyHost?.id) out += ' data-wc-sticky-owner="' + esc(stickyHost.id) + '"';
 }
 if (v?.anchorTarget && typeof v.anchorTarget === 'string') {
  out += ' data-wc-scroll-to="' + esc(v.anchorTarget) + '" role="button" tabindex="0"';
 }
 if (v?.kind === 'image' && v?.lightbox) {
  out += ' data-wc-lightbox="1" data-wc-lightbox-alt="' + esc(v.name || '图片预览') + '" role="button" tabindex="0" aria-label="点击查看大图：' + esc(v.name || '图片') + '"';
 }
 const a = v?.anim;
 if (a) {
  if (a.reveal) {
   out += ' data-wc-reveal="' + esc(a.reveal) + '"';
   if (a.trigger === 'load') out += ' data-wc-trigger="load"';
   if (Number.isFinite(a.ms)) out += ' data-wc-ms="' + Math.round(a.ms) + '"';
   if (Number.isFinite(a.delay) && a.delay > 0) out += ' data-wc-delay="' + Math.round(a.delay) + '"';
   if (a.ease) out += ' data-wc-ease="' + esc(a.ease) + '"';
  }
  if (a.loop) {
   out += ' data-wc-loop="' + esc(a.loop) + '"';
   if (Number.isFinite(a.loopSec)) out += ' data-wc-loop-sec="' + a.loopSec + '"';
  }
  if (Number.isFinite(a.parallax) && Math.abs(a.parallax) >= 0.1) {
   out += ' data-wc-parallax="' + a.parallax + '" data-rellax-speed="' + a.parallax + '"';
  }
  if (a.scrollFx) {
   out += ' data-wc-scroll-fx="' + esc(a.scrollFx) + '"';
  }
 }
 return out;
}

function animClass(v, live = false) {
 if (live) return '';
 const a = v?.anim, cls = [];
 if (a?.reveal) cls.push('wc-anim-reveal');
 if (a?.loop) cls.push('wc-anim-loop');
 if (Number.isFinite(a?.parallax) && Math.abs(a.parallax) >= 0.1) cls.push('wc-rellax');
 if (v?.anchorTarget) cls.push('wc-anchor-link');
 if (v?.kind === 'image' && v?.lightbox) cls.push('wc-lightbox-img');
 return cls.join(' ');
}

const modernMotionCSS =
 '@keyframes wc-kf-float{0%,100%{translate:0 0}50%{translate:0 -10px}}' +
 '@keyframes wc-kf-pulse{0%,100%{opacity:1;scale:1}50%{opacity:.72;scale:1.03}}' +
 '@keyframes wc-kf-drift{0%,100%{translate:0 0}50%{translate:8px -6px}}' +
 '@keyframes wc-kf-sway{0%,100%{rotate:-2deg}50%{rotate:2deg}}' +
 '@keyframes wc-kf-spin{from{rotate:0deg}to{rotate:360deg}}' +
 '.wc-anchor-link{cursor:pointer!important;pointer-events:auto!important}' +
 '.wc-lightbox-img{cursor:zoom-in!important;pointer-events:auto!important;transition:filter .2s ease}' +
 '.wc-lightbox-img:hover{filter:brightness(1.04)}' +
 '.wc-lightbox-overlay{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;background:rgba(8,10,14,.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:wc-lb-in .2s ease}' +
 '@keyframes wc-lb-in{from{opacity:0}to{opacity:1}}' +
 '.wc-lightbox-overlay img{max-width:min(92vw,1360px);max-height:82vh;object-fit:contain;border-radius:8px;box-shadow:0 24px 64px rgba(0,0,0,.6);user-select:none}' +
 '.wc-lightbox-cap{color:#e4e4e7;font:500 13px/1.4 system-ui,sans-serif;opacity:.88;max-width:80vw;text-align:center}' +
 '.wc-lightbox-close{position:fixed;top:18px;right:22px;width:38px;height:38px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(20,20,24,.75);color:#fff;font:600 20px/1 system-ui,sans-serif;cursor:pointer;display:grid;place-items:center}' +
 '.wc-lightbox-close:hover{background:rgba(255,255,255,.18)}' +
 '@media(prefers-reduced-motion:reduce){.wc-anim-reveal,.wc-anim-loop,.wc-rellax{animation:none!important;transition:none!important;opacity:1!important;filter:none!important;clip-path:none!important;translate:0 0!important}}';

document.head.insertAdjacentHTML('beforeend', '<style>' + modernMotionCSS + '</style>');

// Unified Anime.js + Rellax.js runtime (used in BOTH Visitor Preview AND standalone Offline Export!)
function mountModernMotion(root, scrollContainer) {
 if (typeof window === 'undefined') return null;
 if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
 const cleanups = [];
 const useAnime = typeof window.anime === 'function';

 const easeOf = name => name === 'spring' ? 'spring(1, 80, 12, 0)' : (name === 'easeOutCubic' ? 'easeOutCubic' : 'easeOutExpo');

 const runReveal = (el) => {
  if (el.dataset.wcRevealed === '1') return;
  el.dataset.wcRevealed = '1';
  const kind = el.dataset.wcReveal;
  const ms = Math.max(150, Number(el.dataset.wcMs) || 680);
  const delay = Math.max(0, Number(el.dataset.wcDelay) || 0);
  const ease = easeOf(el.dataset.wcEase || 'easeOutExpo');
  if (useAnime) {
   const cfg = { targets: el, duration: ms, delay, easing: ease, complete: () => { el.style.willChange = ''; } };
   el.style.willChange = 'transform, opacity, filter';
   if (kind === 'fadeUp') Object.assign(cfg, { opacity: [0, 1], translateY: [28, 0] });
   else if (kind === 'blurUp') Object.assign(cfg, { opacity: [0, 1], translateY: [20, 0], filter: ['blur(10px)', 'blur(0px)'] });
   else if (kind === 'scalePop') Object.assign(cfg, { opacity: [0, 1], scale: [0.9, 1], translateY: [14, 0] });
   else if (kind === 'slideLeft') Object.assign(cfg, { opacity: [0, 1], translateX: [-36, 0] });
   else if (kind === 'slideRight') Object.assign(cfg, { opacity: [0, 1], translateX: [36, 0] });
   else if (kind === 'clipUp') Object.assign(cfg, { opacity: [0.01, 1], clipPath: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'], translateY: [18, 0] });
   const inst = window.anime(cfg);
   cleanups.push(() => { try { inst.pause(); } catch {} });
  } else {
   el.style.transition = 'opacity ' + ms + 'ms cubic-bezier(.16,1,.3,1) ' + delay + 'ms, transform ' + ms + 'ms cubic-bezier(.16,1,.3,1) ' + delay + 'ms';
   el.style.opacity = '1';
   el.style.transform = 'none';
  }
 };

 const reveals = [...root.querySelectorAll('[data-wc-reveal]')];
 if (reveals.length) {
  const scrollEls = [];
  for (const el of reveals) {
   el.style.opacity = '0';
   if (el.dataset.wcTrigger === 'load') runReveal(el);
   else scrollEls.push(el);
  }
  if (scrollEls.length && typeof IntersectionObserver === 'function') {
   const io = new IntersectionObserver((entries) => {
    for (const ent of entries) {
     if (ent.isIntersecting) {
      runReveal(ent.target);
      io.unobserve(ent.target);
     }
    }
   }, { root: scrollContainer || null, threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
   for (const el of scrollEls) io.observe(el);
   cleanups.push(() => io.disconnect());
   // Immediately reveal items already visible inside initial fold
   const safety = setTimeout(() => {
    const viewRect = scrollContainer ? scrollContainer.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    for (const el of scrollEls) {
     if (el.dataset.wcRevealed === '1') continue;
     const r = el.getBoundingClientRect();
     if (r.top < viewRect.bottom + 20 && r.bottom > viewRect.top - 20) runReveal(el);
    }
   }, 80);
   cleanups.push(() => clearTimeout(safety));
  } else {
   for (const el of scrollEls) runReveal(el);
  }
 }

 const loops = [...root.querySelectorAll('[data-wc-loop]')];
 for (const el of loops) {
  const kind = el.dataset.wcLoop;
  const sec = Math.max(1.5, Number(el.dataset.wcLoopSec) || 5);
  const kfMap = { float: 'wc-kf-float', pulse: 'wc-kf-pulse', drift: 'wc-kf-drift', sway: 'wc-kf-sway', spin: 'wc-kf-spin' };
  const kf = kfMap[kind];
  if (kf) {
   el.style.animation = kf + ' ' + sec + 's ' + (kind === 'spin' ? 'linear' : 'ease-in-out') + ' infinite';
   cleanups.push(() => { el.style.animation = ''; });
  }
 }

 // Scroll Parallax via vendored MIT Rellax.js (or clean scroll rAF inside scaled preview wrapper)
 const parallaxEls = [...root.querySelectorAll('[data-wc-parallax]')];
 if (parallaxEls.length) {
  if (!scrollContainer && typeof window.Rellax === 'function') {
   try {
    const rx = new window.Rellax('.wc-rellax', { center: true });
    cleanups.push(() => { try { rx.destroy(); } catch {} });
   } catch {}
  } else if (scrollContainer) {
   let rafId = 0;
   const update = () => {
    rafId = 0;
    const st = scrollContainer.scrollTop;
    for (const el of parallaxEls) {
     const sp = Number(el.dataset.wcParallax) || 0;
     el.style.translate = '0 ' + Math.round(st * sp * 0.08) + 'px';
    }
   };
   const onScroll = () => { if (!rafId) rafId = requestAnimationFrame(update); };
   scrollContainer.addEventListener('scroll', onScroll, { passive: true });
   cleanups.push(() => { scrollContainer.removeEventListener('scroll', onScroll); if (rafId) cancelAnimationFrame(rafId); });
  }
 }

 // Sticky / Fixed Positioning (works cleanly in BOTH scaled Preview AND standalone exported HTML!)
 const stickyEls = [...root.querySelectorAll('[data-wc-sticky]')];
 if (stickyEls.length) {
  const scroller = scrollContainer || window;
  const hostBox = scrollContainer ? root : document.querySelector('main.web');
  const getScale = () => {
   if (!scrollContainer || !hostBox) return 1;
   const m = hostBox.style.transform && hostBox.style.transform.match(/scale\(([\d.]+)\)/);
   return m ? Math.max(0.1, parseFloat(m[1])) : 1;
  };
  const metas = stickyEls.map(el => {
   const ownerId = el.dataset.wcStickyOwner;
   const ownerEl = ownerId ? root.querySelector('[data-wc-sec-id="' + ownerId.replace(/"/g, '\\"') + '"]') : null;
   const refEl = ownerEl || el;
   return {
    el,
    mode: el.dataset.wcSticky,
    topOff: Math.max(0, Number(el.dataset.wcStickyTop) || 0),
    origTop: refEl.offsetTop,
    origH: refEl.offsetHeight
   };
  });
  let sRaf = 0;
  const syncSticky = () => {
   sRaf = 0;
   const z = getScale();
   const st = (scrollContainer ? scrollContainer.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0)) / z;
   const viewW = scrollContainer ? (hostBox ? hostBox.offsetWidth : 1440) : window.innerWidth;
   const pageH = hostBox ? hostBox.offsetHeight : document.documentElement.scrollHeight;
   for (const m of metas) {
    // On narrow mobile screens, only keep compact navbars sticky (avoid pinning tall split-screen columns over content)
    if (viewW <= 640 && m.origH > 110 && m.mode === 'top') { m.el.style.translate = ''; continue; }
    const maxShift = Math.max(0, pageH - m.origTop - m.origH - 24);
    if (m.mode === 'fixed') {
     const delta = Math.round(st + m.topOff - m.origTop);
     m.el.style.zIndex = '70';
     m.el.style.translate = '0 ' + delta + 'px';
    } else if (st + m.topOff > m.origTop) {
     const delta = Math.min(maxShift, Math.round(st + m.topOff - m.origTop));
     m.el.style.zIndex = '60';
     m.el.style.translate = '0 ' + delta + 'px';
    } else {
     m.el.style.translate = '';
    }
   }
  };
  const onStickyScroll = () => { if (!sRaf) sRaf = requestAnimationFrame(syncSticky); };
  scroller.addEventListener('scroll', onStickyScroll, { passive: true });
  syncSticky();
  cleanups.push(() => { scroller.removeEventListener('scroll', onStickyScroll); if (sRaf) cancelAnimationFrame(sRaf); for (const m of metas) m.el.style.translate = ''; });
 }

 // In-Page Smooth Anchor Scrolling ([data-wc-scroll-to])
 const anchorTriggers = [...root.querySelectorAll('[data-wc-scroll-to]')];
 if (anchorTriggers.length) {
  const onAnchor = (e) => {
   const trigger = e.target.closest('[data-wc-scroll-to]');
   if (!trigger || !root.contains(trigger)) return;
   e.preventDefault(); e.stopPropagation();
   const tid = trigger.dataset.wcScrollTo;
   const target = root.querySelector('[data-wc-sec-id="' + tid.replace(/"/g, '\\"') + '"]');
   if (!target) return;
   if (scrollContainer) {
    const m = root.style.transform && root.style.transform.match(/scale\(([\d.]+)\)/);
    const z = m ? parseFloat(m[1]) : 1;
    const dest = Math.max(0, Math.round((target.offsetTop - 28) * z));
    scrollContainer.scrollTo({ top: dest, behavior: 'smooth' });
   } else {
    const y = target.getBoundingClientRect().top + (window.scrollY || 0) - 28;
    window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: 'smooth' });
   }
  };
  root.addEventListener('click', onAnchor);
  cleanups.push(() => root.removeEventListener('click', onAnchor));
 }

 // Image Click Lightbox ([data-wc-lightbox])
 const lbImgs = [...root.querySelectorAll('[data-wc-lightbox]')];
 if (lbImgs.length) {
  let activeOv = null;
  const closeLb = () => { if (activeOv) { activeOv.remove(); activeOv = null; } };
  const openLb = (el) => {
   const imgEl = el.querySelector('img');
   if (!imgEl?.src) return;
   closeLb();
   const ov = document.createElement('div');
   ov.className = 'wc-lightbox-overlay';
   ov.setAttribute('role', 'dialog');
   ov.setAttribute('aria-modal', 'true');
   const cap = el.dataset.wcLightboxAlt || imgEl.alt || '';
   ov.innerHTML = '<button type="button" class="wc-lightbox-close" aria-label="关闭大图">×</button><img src="' + imgEl.src + '" alt="' + cap.replace(/"/g, '&quot;') + '">' + (cap ? '<div class="wc-lightbox-cap">' + cap.replace(/</g, '&lt;') + '</div>' : '');
   ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('.wc-lightbox-close')) closeLb(); });
   document.body.appendChild(ov);
   activeOv = ov;
  };
  const onLbClick = (e) => {
   const host = e.target.closest('[data-wc-lightbox]');
   if (!host || !root.contains(host)) return;
   e.preventDefault(); e.stopPropagation();
   openLb(host);
  };
  const onLbKey = (e) => { if (e.key === 'Escape' && activeOv) { e.stopPropagation(); closeLb(); } };
  root.addEventListener('click', onLbClick);
  document.addEventListener('keydown', onLbKey, true);
  cleanups.push(() => { closeLb(); root.removeEventListener('click', onLbClick); document.removeEventListener('keydown', onLbKey, true); });
 }

 // Cargo Scroll-Choreographed Motion ([data-wc-scroll-fx])
 const sfxEls = [...root.querySelectorAll('[data-wc-scroll-fx]')];
 if (sfxEls.length) {
  const scroller = scrollContainer || window;
  let fxRaf = 0;
  const syncScrollFx = () => {
   fxRaf = 0;
   const st = scrollContainer ? scrollContainer.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
   const vh = scrollContainer ? scrollContainer.clientHeight : window.innerHeight;
   const p = Math.max(0, Math.min(1, st / Math.max(260, vh)));
   for (const el of sfxEls) {
    const kind = el.dataset.wcScrollFx;
    if (kind === 'zoomOut') {
     el.style.scale = (1.08 - p * 0.08).toFixed(4);
     el.style.translate = '0 ' + Math.round(p * 36) + 'px';
    } else if (kind === 'driftLeft') {
     el.style.translate = Math.round(-p * 72) + 'px 0';
    } else if (kind === 'driftRight') {
     el.style.translate = Math.round(p * 72) + 'px 0';
    } else if (kind === 'fadeOut') {
     el.style.opacity = Math.max(0.12, 1 - p * 0.88).toFixed(3);
    }
   }
  };
  const onSfx = () => { if (!fxRaf) fxRaf = requestAnimationFrame(syncScrollFx); };
  syncScrollFx();
  scroller.addEventListener('scroll', onSfx, { passive: true });
  cleanups.push(() => { scroller.removeEventListener('scroll', onSfx); if (fxRaf) cancelAnimationFrame(fxRaf); });
 }

 return () => { for (const fn of cleanups) try { fn(); } catch {} };
}

let activePreviewMotionStop = null, activeSiteFxStop = null;
function stopPreviewMotion() {
 if (activePreviewMotionStop) { activePreviewMotionStop(); activePreviewMotionStop = null; }
 if (activeSiteFxStop) { activeSiteFxStop(); activeSiteFxStop = null; }
}
function startPreviewMotion() {
 stopPreviewMotion();
 const site = $('.previewSite'), frame = $('.previewFrame');
 if (site) activePreviewMotionStop = mountModernMotion(site, frame || null);
 if (typeof mountSiteEffects === 'function' && typeof activeSiteEffects === 'function') {
  const fx = activeSiteEffects(doc);
  if (fx) activeSiteFxStop = mountSiteEffects(frame || null, fx);
 }
}

// Replay reveal or loop motion right inside the editor canvas using Anime.js!
function replayEditorAnim(o = one()) {
 if (!o || !hasActiveAnim(resolved(o))) return;
 const el = $('#board [data-obj="' + CSS.escape(o.id) + '"]');
 if (!el) return;
 const a = resolved(o).anim;
 if (a.reveal && typeof window.anime === 'function') {
  window.anime.remove(el);
  const ms = Math.max(150, Number(a.ms) || 680);
  const ease = a.ease === 'spring' ? 'spring(1, 80, 12, 0)' : (a.ease === 'easeOutCubic' ? 'easeOutCubic' : 'easeOutExpo');
  const cfg = { targets: el, duration: ms, easing: ease, complete: () => { el.style.opacity = ''; el.style.filter = ''; el.style.clipPath = ''; el.style.transform = ''; } };
  if (a.reveal === 'fadeUp') Object.assign(cfg, { opacity: [0, 1], translateY: [28, 0] });
  else if (a.reveal === 'blurUp') Object.assign(cfg, { opacity: [0, 1], translateY: [20, 0], filter: ['blur(10px)', 'blur(0px)'] });
  else if (a.reveal === 'scalePop') Object.assign(cfg, { opacity: [0, 1], scale: [0.9, 1], translateY: [14, 0] });
  else if (a.reveal === 'slideLeft') Object.assign(cfg, { opacity: [0, 1], translateX: [-36, 0] });
  else if (a.reveal === 'slideRight') Object.assign(cfg, { opacity: [0, 1], translateX: [36, 0] });
  else if (a.reveal === 'clipUp') Object.assign(cfg, { opacity: [0.01, 1], clipPath: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'], translateY: [18, 0] });
  window.anime(cfg);
  notice('正在画布试播「' + (ANIM_REVEALS.find(x => x.key === a.reveal)?.name || '入场动效') + '」');
 } else if (a.loop) {
  const kf = { float: 'wc-kf-float', pulse: 'wc-kf-pulse', drift: 'wc-kf-drift', sway: 'wc-kf-sway', spin: 'wc-kf-spin' }[a.loop];
  if (kf) {
   el.style.animation = kf + ' ' + Math.min(2.2, Number(a.loopSec) || 2) + 's ease-in-out 1';
   setTimeout(() => { if (el.isConnected) el.style.animation = ''; }, 2400);
   notice('正在画布试播「' + (ANIM_LOOPS.find(x => x.key === a.loop)?.name || '环境动效') + '」');
  }
 }
}

function modernMotionUI(v, source) {
 if (!source || source.locked || bench || master || partEdit || preview) return '';
 const a = v.anim && validAnim(v.anim) ? v.anim : {};
 const rev = a.reveal || '', loop = a.loop || '', par = Number.isFinite(a.parallax) ? a.parallax : 0;
 const trig = a.trigger || 'scroll', ease = a.ease || 'easeOutExpo';
 const ms = Number.isFinite(a.ms) ? Math.round(a.ms) : 680;
 const delay = Number.isFinite(a.delay) ? Math.round(a.delay) : 0;
 const loopSec = Number.isFinite(a.loopSec) ? a.loopSec : 5;

 const revChips = div('animChipGrid', ANIM_REVEALS.map(r =>
  B('animReveal:' + r.key, '', r.name, 'animChip' + (rev === r.key ? ' on' : ''), '入场动效：' + r.name)
 ).join(''));
 const revDetail = rev ? (
  div('segments animTrigSeg', [['scroll', '滚入视口触发'], ['load', '页面加载播放']].map(([k, t]) =>
   B('animTrigger:' + k, '', t, trig === k ? 'on' : '')
  ).join('')) +
  pair(
   `<label class="field wideField"><span>时长</span><input type="number" min="150" max="3000" step="50" value="${ms}" data-anim-num="ms" aria-label="入场时长 ms"><em>ms</em></label>`,
   `<label class="field wideField"><span>延迟</span><input type="number" min="0" max="2000" step="40" value="${delay}" data-anim-num="delay" aria-label="交错延迟 ms"><em>ms</em></label>`
  ) +
  `<label class="pick animEasePick"><select data-anim-sel="ease" aria-label="缓动曲线">${ANIM_EASES.map(([k, t]) => `<option value="${k}"${ease === k ? ' selected' : ''}>${t}</option>`).join('')}</select>${I('chevron-down', 13)}</label>`
 ) : '';

 const loopChips = div('animChipGrid', ANIM_LOOPS.map(l =>
  B('animLoop:' + l.key, '', l.name, 'animChip' + (loop === l.key ? ' on' : ''), '持续微动效：' + l.name)
 ).join(''));
 const loopDetail = loop ? `<label class="field wideField animLoopSec"><span>周期</span><input type="number" min="1.5" max="24" step="0.5" value="${loopSec}" data-anim-num="loopSec" aria-label="循环周期 秒"><em>s</em></label>` : '';

 const parRow = div('segments animParSeg', ANIM_PARALLAX_PRESETS.map(([val, lbl]) =>
  B('animParallax:' + val, '', lbl, Math.abs(par - val) < 0.05 ? 'on' : '', 'Rellax 滚动视差速率 ' + val)
 ).join(''));

 // Cargo Scroll-Choreographed Motion
 const curScrollFx = a.scrollFx || '';
 const scrollFxBlock = '<div class="animSub">Cargo 随滚变换动效</div>' +
  `<label class="pick animEasePick"><select data-anim-sel="scrollFx" aria-label="随滚变换动效">${ANIM_SCROLL_FX.map(([k, t]) => `<option value="${k}"${curScrollFx === k ? ' selected' : ''}>${t}</option>`).join('')}</select>${I('chevron-down', 13)}</label>`;

 // MF2FM Text Kinetic FX (for text layers)
 const curTextFx = a.textFx || '';
 const textFxBlock = source.kind === 'text' ? (
  '<div class="animSub">文字动态特效（波浪 / 彩虹 / 故障）</div>' +
  div('segments animTrigSeg', ANIM_TEXT_FX.map(([k, t]) =>
   B('animTextFx:' + k, '', t, curTextFx === k ? 'on' : '')
  ).join(''))
 ) : '';

 // Infinite Marquee (for text & frame layers!)
 const curMq = v.marquee || 'none';
 const curMqSpeed = Number.isFinite(v.marqueeSpeed) ? Math.round(v.marqueeSpeed) : 14;
 const mqChoices = source.kind === 'frame'
  ? [['none', '关闭'], ['left', '向左 ←'], ['right', '向右 →'], ['up', '向上 ↑'], ['down', '向下 ↓']]
  : [['none', '关闭'], ['left', '向左 ←'], ['right', '向右 →']];
 const marqueeBlock = (source.kind === 'text' || source.kind === 'frame') ? (
  '<div class="animSub">无限循环滚动（文字跑马灯 / 图片轮播带）</div>' +
  div('segments animTrigSeg', mqChoices.map(([k, t]) => B('setMarquee:' + k, '', t, curMq === k ? 'on' : '')).join('')) +
  (curMq !== 'none' ? (
   `<label class="field wideField animLoopSec"><span>循环时长</span><input type="number" min="4" max="40" step="1" value="${curMqSpeed}" data-anim-num="marqueeSpeed" aria-label="循环滚动时长 秒"><em>s</em></label>` +
   `<label class="layoutCheck"><input type="checkbox" data-a="toggleMarqueePause"${v.marqueePause === false ? '' : ' checked'}><span>鼠标悬停时暂停滚动</span></label>`
  ) : '')
 ) : '';

 const replayBtn = (rev || loop) ? B('animReplay', 'play', '试播', 'quiet animReplayBtn', '在画布实时重播当前动效') : '';
 const clearBtn = (rev || loop || curScrollFx || curTextFx || Math.abs(par) >= 0.1) ? B('animClear', '', '清空', 'quiet') : '';

 // In-page smooth anchor target selector
 const anchorTargets = pg().layers.filter(l => l.id !== source.id && !l.hidden && (l.kind === 'frame' || l.kind === 'text' || l.kind === 'image')).slice(0, 40);
 const curAnchor = v.anchorTarget || '';
 const anchorBlock = `<div class="animSub">页内平滑滚动（同页锚点）</div><label class="pick animEasePick"><select data-anim-sel="anchorTarget" aria-label="点击平滑滚动到本页区块"><option value="">无页内跳转</option>${anchorTargets.map(t => `<option value="${esc(t.id)}"${curAnchor === t.id ? ' selected' : ''}>滚动到：${esc(itemName(t).slice(0, 22))}</option>`).join('')}</select>${I('chevron-down', 13)}</label>`;

 // Sticky / Fixed scroll positioning
 const curSticky = v.sticky || 'none';
 const curStickyTop = Number.isFinite(v.stickyTop) ? Math.round(v.stickyTop) : 24;
 const stickyBlock = '<div class="animSub">滚动固定 / 吸顶定位</div>' +
  div('segments animTrigSeg', [['none', '正常滚动'], ['top', '吸顶 Sticky'], ['fixed', '悬浮 Fixed']].map(([k, t]) =>
   B('animSticky:' + k, '', t, curSticky === k ? 'on' : '')
  ).join('')) +
  (curSticky !== 'none' ? `<label class="field wideField animLoopSec"><span>距顶偏移</span><input type="number" min="0" max="400" step="4" value="${curStickyTop}" data-anim-num="stickyTop" aria-label="吸顶距顶偏移 px"><em>px</em></label>` : '');

 return div('animCard',
  '<div class="hfxHead"><strong>入场 · 循环 · 视差动效</strong><div class="animHeadActs">' + replayBtn + clearBtn + '</div></div>' +
  '<div class="animSub">入场 / 滚动显现（Anime.js）</div>' + revChips + revDetail +
  '<div class="animSub">持续环境微动效</div>' + loopChips + loopDetail +
  '<div class="animSub">滚动视差景深（Rellax.js）</div>' + parRow +
  scrollFxBlock + textFxBlock + marqueeBlock + stickyBlock + anchorBlock
 );
}

function updateLayerAnim(o, patch) {
 if (!o || o.locked) return;
 change(() => {
  const next = { ...(o.anim || {}), ...patch };
  if (!next.reveal) { delete next.reveal; delete next.trigger; delete next.ms; delete next.delay; delete next.ease; }
  if (!next.loop) { delete next.loop; delete next.loopSec; }
  if (!next.scrollFx) delete next.scrollFx;
  if (!next.textFx) delete next.textFx;
  if (!Number.isFinite(next.parallax) || Math.abs(next.parallax) < 0.1) delete next.parallax;
  if (!Object.keys(next).length) delete o.anim;
  else o.anim = next;
  if (o.variants) for (const q of Object.values(o.variants)) if (q && Object.hasOwn(q, 'anim')) delete q.anim;
 });
}

function modernMotionCommand(a, k) {
 if (!doc || !['animReveal', 'animTrigger', 'animLoop', 'animParallax', 'animReplay', 'animClear', 'animSticky', 'toggleLightbox', 'animTextFx', 'setMarquee', 'toggleMarqueePause'].includes(a)) return false;
 const o = one();
 if (!o || o.locked) return true;
 if (a === 'animTextFx') {
  updateLayerAnim(o, { textFx: k || '' });
  notice(k ? '已应用文字动态特效（预览与导出均生效）' : '已关闭文字动态特效');
  return true;
 }
 if (a === 'setMarquee') {
  if (['none', 'left', 'right', 'up', 'down'].includes(k)) {
   change(() => {
    if (k === 'none') { delete o.marquee; delete o.marqueeSpeed; delete o.marqueePause; }
    else { o.marquee = k; if (!Number.isFinite(o.marqueeSpeed)) o.marqueeSpeed = 14; if (o.marqueePause === undefined) o.marqueePause = true; }
    if (o.variants) for (const q of Object.values(o.variants)) if (q) { delete q.marquee; delete q.marqueeSpeed; delete q.marqueePause; }
   });
   notice(k === 'none' ? '已关闭循环滚动' : '已开启无缝循环滚动（按 P 预览查看实时效果）');
  }
  return true;
 }
 if (a === 'toggleMarqueePause') {
  change(() => { o.marqueePause = o.marqueePause === false ? true : false; });
  return true;
 }
 if (a === 'animSticky') {
  if (['none', 'top', 'fixed'].includes(k)) {
   change(() => {
    if (k === 'none') { delete o.sticky; delete o.stickyTop; }
    else { o.sticky = k; if (!Number.isFinite(o.stickyTop)) o.stickyTop = 24; }
    if (o.variants) for (const q of Object.values(o.variants)) if (q) { delete q.sticky; delete q.stickyTop; }
   });
   notice(k === 'none' ? '已恢复正常滚动' : k === 'top' ? '已开启吸顶固定（预览与导出均生效）' : '已开启视口悬浮固定');
  }
  return true;
 }
 if (a === 'toggleLightbox') {
  if (o.kind === 'image') {
   change(() => {
    if (o.lightbox) delete o.lightbox;
    else o.lightbox = true;
    if (o.variants) for (const q of Object.values(o.variants)) if (q) delete q.lightbox;
   });
   notice(o.lightbox ? '已开启点击查看大图灯箱预览' : '已关闭点击大图预览');
  }
  return true;
 }
 if (a === 'animReveal') {
  updateLayerAnim(o, { reveal: k || '', ...(k && !o.anim?.ms ? { ms: 680, ease: 'easeOutExpo', trigger: 'scroll' } : {}) });
  if (k) { replayEditorAnim(o); if (typeof lessonAck === 'function') lessonAck('modernMotion', { id: o.id, kind: k }); }
  return true;
 }
 if (a === 'animTrigger') { updateLayerAnim(o, { trigger: k === 'load' ? 'load' : 'scroll' }); return true; }
 if (a === 'animLoop') {
  updateLayerAnim(o, { loop: k || '', ...(k && !o.anim?.loopSec ? { loopSec: 5 } : {}) });
  if (k) { replayEditorAnim(o); if (typeof lessonAck === 'function') lessonAck('modernMotion', { id: o.id, kind: k }); }
  return true;
 }
 if (a === 'animParallax') {
  const n = Number(k);
  if (Number.isFinite(n)) {
   updateLayerAnim(o, { parallax: clamp(n, -6, 6) });
   if (Math.abs(n) >= 0.1 && typeof lessonAck === 'function') lessonAck('modernMotion', { id: o.id, kind: 'parallax' });
  }
  return true;
 }
 if (a === 'animReplay') { replayEditorAnim(o); return true; }
 if (a === 'animClear') { updateLayerAnim(o, { reveal: '', loop: '', scrollFx: '', textFx: '', parallax: 0 }); return true; }
 return false;
}

document.addEventListener('change', e => {
 if (!doc || preview) return;
 const an = e.target?.dataset?.animNum;
 if (an && e.target.isConnected) {
  const o = one(), n = Number(e.target.value);
  if (o && !o.locked && Number.isFinite(n)) {
   if (an === 'stickyTop') {
    e.target.blur();
    change(() => { o.stickyTop = Math.round(clamp(n, 0, 400)); });
    return;
   }
   if (an === 'marqueeSpeed') {
    e.target.blur();
    change(() => { o.marqueeSpeed = Math.round(clamp(n, 4, 40)); });
    return;
   }
   const bounds = { ms: [150, 3000], delay: [0, 2000], loopSec: [1.5, 24] }[an];
   if (bounds) {
    const val = an === 'loopSec' ? round(clamp(n, bounds[0], bounds[1])) : Math.round(clamp(n, bounds[0], bounds[1]));
    e.target.blur();
    updateLayerAnim(o, { [an]: val });
   }
  }
  return;
 }
 const as = e.target?.dataset?.animSel;
 if (as === 'ease' && e.target.isConnected) {
  const o = one();
  if (o && !o.locked && ['easeOutExpo', 'easeOutCubic', 'spring'].includes(e.target.value)) {
   updateLayerAnim(o, { ease: e.target.value });
  }
 } else if (as === 'scrollFx' && e.target.isConnected) {
  const o = one();
  if (o && !o.locked && ['', 'zoomOut', 'driftLeft', 'driftRight', 'fadeOut'].includes(e.target.value)) {
   updateLayerAnim(o, { scrollFx: e.target.value });
  }
 } else if (as === 'anchorTarget' && e.target.isConnected) {
  const o = one(), val = e.target.value;
  if (o && !o.locked) {
   change(() => {
    if (!val) delete o.anchorTarget;
    else { o.anchorTarget = val; delete o.link; }
    if (o.variants) for (const q of Object.values(o.variants)) if (q) delete q.anchorTarget;
   });
   notice(val ? '已绑定页内平滑滚动目标' : '已清除页内锚点滚动');
  }
 }
});

// Export helper: bundles vendored MIT Anime.js + Rellax.js into exported ZIP when any layer uses modern motion
function attachMotionExportAssets(project, files) {
 const needsAnime = project.pages.some(p => p.layers.some(o => o.anim?.reveal));
 const needsRellax = project.pages.some(p => p.layers.some(o => Number.isFinite(o.anim?.parallax) && Math.abs(o.anim.parallax) >= 0.1));
 const tags = [];
 if (needsAnime && vendorMotionCode.anime) {
  files['assets/anime.min.js'] = new TextEncoder().encode(vendorMotionCode.anime);
  tags.push('<script src="assets/anime.min.js"></script>');
 }
 if (needsRellax && vendorMotionCode.rellax) {
  files['assets/rellax.min.js'] = new TextEncoder().encode(vendorMotionCode.rellax);
  tags.push('<script src="assets/rellax.min.js"></script>');
 }
 return { needsAny: needsAnime || needsRellax || project.pages.some(p => p.layers.some(o => o.anim?.loop || o.anim?.scrollFx || (o.sticky && o.sticky !== 'none') || o.anchorTarget || (o.kind === 'image' && o.lightbox))), tags: tags.join('') };
}
function exportedMotionScriptTag(hasModernAnim, vendorTags) {
 if (!hasModernAnim) return '';
 return vendorTags + '<script>(function(){const run=' + mountModernMotion.toString() + ';document.addEventListener("DOMContentLoaded",function(){run(document,null)});})();<\/script>';
}

// Canvas Cursor 3-Mode Display Preference (G12 / B14): 'auto' | 'site' | 'editor'
// Affects ONLY the authoring canvas preference; NEVER alters saved project siteCursor or export.
let canvasCursorPref = 'auto';
function canvasCursorCSS() {
 if (!doc || preview || canvasCursorPref === 'editor') return '';
 if (canvasCursorPref === 'auto' && tool !== 'select') return '';
 return typeof siteCursorCSS === 'function' ? siteCursorCSS(doc, null, '#board') : '';
}
function canvasCursorCycleLabel() {
 return { auto: '画布光标：自动', site: '画布光标：网站光标', editor: '画布光标：编辑光标' }[canvasCursorPref] || '画布光标：自动';
}
function syncCanvasCursorStyle() {
 let el = document.getElementById('wcCanvasCursorStyle');
 if (!el) { el = document.createElement('style'); el.id = 'wcCanvasCursorStyle'; document.head.appendChild(el); }
 el.textContent = canvasCursorCSS();
}
function cycleCanvasCursorPref() {
 const order = ['auto', 'site', 'editor'];
 canvasCursorPref = order[(order.indexOf(canvasCursorPref) + 1) % order.length];
 syncCanvasCursorStyle();
 render();
 notice(canvasCursorCycleLabel() + '（仅影响画布显示，导出仍保留网站光标）');
}
