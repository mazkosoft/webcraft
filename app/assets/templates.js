'use strict';
// High-craft responsive templates built 100% with native Webcraft layers & responsive auto-layout containers.
// Zero external dependencies; desktop, tablet, and mobile auto-reflow via composePage().
(function(){
 let seq = 0;
 const uid = p => p + '-' + (++seq);
 const hfxBtn = { ms: 160, hoverY: -2, hoverScale: 102, hoverBright: 108, hoverBg: '', hoverColor: '', hoverBorder: '', hoverShadow: true, activeY: 1, activeScale: 97, activeBright: 94 };
 const hfxCard = { ms: 200, hoverY: -4, hoverScale: 101, hoverBright: 101, hoverBg: '', hoverColor: '', hoverBorder: '', hoverShadow: true, activeY: 0, activeScale: 99, activeBright: 98 };
 const boxStroke = (color = '#d6d3cd', width = 1) => [{ type: 'stroke', target: 'box', enabled: true, mode: 'normal', alpha: 100, color, width, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }];
 const linBg = (c1, c2, angle = 135, stops = []) => ({ type: 'linear', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: c1, endColor: c2, angle, ...(stops.length ? { stops } : {}), radius: 0, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });
 const radBg = (c1, c2, cx = 50, cy = 40, rx = 70, ry = 70, extra = {}) => ({ type: 'radial', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: c1, endColor: c2, angle: 180, cx, cy, rx, ry, ...extra, radius: 0, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });
 const shd = (y = 10, radius = 24, alpha = 8, color = '#000000') => ({ type: 'shadow', target: 'shape', enabled: true, mode: 'normal', alpha, color, endColor: color, angle: 180, radius, x: 0, y, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });

 const mkFrame = (idKey, name, x, y, w, h, opts = {}) => ({
  id: uid(idKey), kind: 'frame', name, x, y, w, h, r: opts.r ?? 0, opacity: opts.opacity ?? 100, rotation: opts.rotation ?? 0,
  color: opts.color ?? 'transparent', contentFrame: true, ...opts
 });
 const mkRect = (idKey, name, x, y, w, h, opts = {}) => ({
  id: uid(idKey), kind: 'rect', name, x, y, w, h, r: opts.r ?? 0, opacity: opts.opacity ?? 100, rotation: opts.rotation ?? 0,
  color: opts.color ?? '#e5e7eb', ...opts
 });
 const mkCircle = (idKey, name, x, y, w, h, opts = {}) => ({
  id: uid(idKey), kind: 'circle', name, x, y, w, h, r: 0, opacity: opts.opacity ?? 100, rotation: 0,
  color: opts.color ?? '#d1d5db', ...opts
 });
 const mkImg = (idKey, name, source, x, y, w, h, opts = {}) => ({
  id: uid(idKey), kind: 'image', name, source, fit: opts.fit ?? 'cover', focus: opts.focus ?? 50, focusY: opts.focusY ?? 50,
  x, y, w, h, r: opts.r ?? 0, opacity: opts.opacity ?? 100, rotation: 0, color: '#18181b', ...opts
 });
 const mkText = (idKey, name, textStr, x, y, size, w, h, opts = {}) => ({
  id: uid(idKey), kind: 'text', name, text: textStr, x, y, w, h, size,
  lh: opts.lh ?? Math.round(size * 1.4), weight: opts.weight ?? 400,
  font: opts.font ?? 'Microsoft YaHei', spacing: opts.spacing ?? 0,
  align: opts.align ?? 'left', color: opts.color ?? '#18181b',
  opacity: opts.opacity ?? 100, rotation: 0, r: opts.r ?? 0, ...opts
 });

 function makePortfolioNav(activeIdx, mobVariants = true) {
  const nav = mkFrame('mp-nav', '顶部导航栏', 140, 24, 1160, 64, {
   color: '#ffffff', r: 14, stroke: 1, edge: '#e7e5e0',
   layoutMode: 'row', flow: true, flowGap: 20, flowPad: 16, flowAlign: 'between', phoneStack: true, frameFitH: true,
   paints: [shd(4, 16, 4)],
   ...(mobVariants ? { variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } } } : {})
  });
  const brand = mkText('mp-brand', '站点标志', 'LIN ARCHIVE.', 0, 0, 17, 150, 32, {
   weight: 700, spacing: 0.8, color: '#141413', lh: 32, parent: nav.id, link: 0
  });
  const links = mkFrame('mp-links', '主导航链接组', 0, 0, 280, 32, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 22, flowPad: 2, flowAlign: 'center', phoneStack: false, frameFitH: true, parent: nav.id
  });
  const mkNavLink = (label, idx) => mkText('mp-nl', '导航 · ' + label, label, 0, 0, 14, 72, 28, {
   weight: activeIdx === idx ? 700 : 500, color: activeIdx === idx ? '#141413' : '#6b6a65',
   align: 'center', lh: 28, parent: links.id, link: idx, hoverFx: hfxBtn
  });
  const cta = mkText('mp-ncta', '预约按钮', '预约合作 ↗', 0, 0, 13, 108, 34, {
   weight: 600, color: '#ffffff', bg: '#141413', r: 999, align: 'center', lh: 34, parent: nav.id, link: 2, hoverFx: hfxBtn
  });
  return [nav, brand, links, mkNavLink('作品首页', 0), mkNavLink('项目详情', 1), mkNavLink('关于联系', 2), cta];
 }

 function makePortfolioFooter(yPos) {
  const ft = mkFrame('mp-ft', '底部页脚', 140, yPos, 1160, 62, {
   color: '#ffffff', r: 12, stroke: 1, edge: '#e7e5e0',
   layoutMode: 'row', flow: true, flowGap: 16, flowPad: 18, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  const c1 = mkText('mp-fc1', '版权信息', '© 2026 LIN ARCHIVE · 独立视觉与网页设计档案', 0, 0, 13, 360, 22, { color: '#6b6a65', lh: 22, parent: ft.id });
  const c2 = mkText('mp-fc2', '页脚快捷链接', '作品首页   ·   项目详情   ·   关于与联系', 0, 0, 13, 280, 22, { weight: 500, color: '#292826', align: 'right', lh: 22, parent: ft.id, link: 0 });
  return [ft, c1, c2];
 }

 // 1. Complete 3-Page Responsive Modern Portfolio Site
 function buildModernPortfolioTemplate() {
  // === Page 1: 作品首页 ===
  const p1Layers = [...makePortfolioNav(0)];

  // Editorial Hero
  const hero = mkFrame('mp-hero', '首屏主视觉区', 140, 108, 1160, 326, {
   color: '#ffffff', r: 20, stroke: 1, edge: '#e7e5e0',
   layoutMode: 'column', flow: true, flowGap: 18, flowPad: 46, flowAlign: 'start', phoneStack: true, frameFitH: true,
   anim: { reveal: 'fadeUp', trigger: 'load', ms: 700, ease: 'easeOutExpo' },
   paints: [shd(8, 28, 4)],
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 24 } }
  });
  const kicker = mkText('mp-hk', '首屏眉标', 'SELECTED WORKS  ·  2024 — 2026', 0, 0, 12, 280, 20, { weight: 600, color: '#78756e', font: 'Courier New', spacing: 1.4, lh: 20, parent: hero.id });
  const h1 = mkText('mp-hh1', '首屏主标题', '以克制的结构与留白，\n呈现经得起细看的视觉作品。', 0, 0, 48, 780, 126, {
   weight: 700, color: '#141413', lh: 62, spacing: -1, parent: hero.id, layoutFill: true,
   variants: { 1: { size: 36, lh: 48 }, 2: { size: 28, lh: 38 } }
  });
  const sub = mkText('mp-hsub', '首屏简介', '专注品牌识别系统、编辑风个人网站与数字展陈。所有页面均以三端响应容器搭建，支持自由改字换图与离线静态导出。', 0, 0, 16, 680, 48, {
   color: '#57554f', lh: 26, parent: hero.id, layoutFill: true,
   variants: { 2: { size: 14, lh: 22 } }
  });
  const ctaRow = mkFrame('mp-hcta', '首屏按钮组', 0, 0, 310, 44, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: true, parent: hero.id, layoutFill: true
  });
  const b1 = mkText('mp-hb1', '主按钮', '查看重点案例  ↗', 0, 0, 14, 150, 42, { weight: 600, color: '#ffffff', bg: '#141413', r: 999, align: 'center', lh: 42, parent: ctaRow.id, link: 1, hoverFx: hfxBtn });
  const b2 = mkText('mp-hb2', '次按钮', '关于与履历', 0, 0, 14, 122, 42, { weight: 600, color: '#141413', bg: '#ffffff', r: 999, align: 'center', lh: 42, parent: ctaRow.id, link: 2, hoverFx: hfxBtn, paints: boxStroke('#d0cdc6', 1) });
  p1Layers.push(hero, kicker, h1, sub, ctaRow, b1, b2);

  // Section Header: Selected Works
  const secHead = mkFrame('mp-sh1', '精选作品栏头', 140, 466, 1160, 40, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 6, flowPad: 4, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  const shTitle = mkText('mp-sht', '栏目标题', '精选作品集  /  06', 0, 0, 20, 260, 28, { weight: 700, color: '#141413', lh: 28, parent: secHead.id });
  const shNote = mkText('mp-shn', '栏目说明', '点击卡片可查看完整案例详情 →', 0, 0, 13, 240, 22, { color: '#78756e', align: 'right', lh: 22, parent: secHead.id, link: 1, variants: { 2: { align: 'left' } } });
  p1Layers.push(secHead, shTitle, shNote);

  // 3-Column Responsive Works Grid (6 portfolio items!)
  const worksGrid = mkFrame('mp-grid', '精选作品三栏网格', 140, 514, 1160, 680, {
   color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 22, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712, gridCols: 2 }, 2: { x: 16, w: 358 } }
  });
  p1Layers.push(worksGrid);

  const workItems = [
   ['01 · 品牌与网页', '静物光学年鉴', '视觉系统 / 官网', '2026', '#dfe7f2', '#c3d5ec', '#ffffff'],
   ['02 · 数字展陈', '北岸建筑档案室', '空间导视 / 网页', '2026', '#e6eae3', '#cad4c5', '#f6f8f4'],
   ['03 · 平面出版', '纸面声波季刊', '书籍装帧 / 动效', '2025', '#efe8e1', '#dfd0c2', '#faf5f0'],
   ['04 · 交互设计', '昼夜器物商店', '电商视觉 / UI', '2025', '#e6e4ec', '#ccc8dc', '#f5f4f8'],
   ['05 · 视觉识别', '素描实验室 04', '标志系统 / 海报', '2025', '#eceae4', '#d4d0c5', '#f8f7f3'],
   ['06 · 动态影像', '晴日折射研究', '3D 静物 / 网页', '2024', '#e0ecf0', '#bfd9e2', '#f2f9fb']
  ];
  for (let i = 0; i < workItems.length; i++) {
   const [cat, title, role, year, c1, c2, accent] = workItems[i];
   const card = mkFrame('mp-wc', '作品卡 0' + (i + 1) + ' · ' + title, 0, 0, 370, 326, {
    color: '#ffffff', r: 16, stroke: 1, edge: '#e7e5e0',
    layoutMode: 'column', flow: true, flowGap: 10, flowPad: 14, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: worksGrid.id, link: 1, hoverFx: hfxCard,
    anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 620, delay: (i % 3) * 80, ease: 'easeOutExpo' },
    paints: [shd(6, 18, 4)]
   });
   const plate = mkFrame('mp-wp', '封面画幅 0' + (i + 1), 0, 0, 342, 198, {
    color: c1, r: 11, parent: card.id, layoutFill: true,
    paints: [linBg(c1, c2, 138), radBg(accent, c2, 72, 28, 65, 65, { startAlpha: 68, endAlpha: 0 })]
   });
   const badge = mkText('mp-wb', '封面编号 0' + (i + 1), 'NO. 0' + (i + 1), 12, 12, 11, 56, 22, {
    weight: 600, font: 'Courier New', color: '#292826', bg: '#ffffff', opacity: 88, r: 999, align: 'center', lh: 22, parent: plate.id,
    variants: { 2: { x: 10, y: 10, w: 54, h: 22, size: 11, lh: 22, r: 999 } }
   });
   const tCat = mkText('mp-wcat', '分类 0' + (i + 1), cat, 0, 0, 11, 220, 16, { weight: 600, color: '#78756e', font: 'Courier New', lh: 16, parent: card.id, layoutFill: true });
   const tTitle = mkText('mp-wt', '标题 0' + (i + 1), title, 0, 0, 18, 280, 26, { weight: 700, color: '#141413', lh: 26, parent: card.id, layoutFill: true });
   const metaRow = mkFrame('mp-wm', '元信息行 0' + (i + 1), 0, 0, 340, 22, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 8, flowPad: 0, flowAlign: 'between', phoneStack: false, frameFitH: true, parent: card.id, layoutFill: true
   });
   const tRole = mkText('mp-wr', '职责 0' + (i + 1), role, 0, 0, 13, 200, 20, { color: '#57554f', lh: 20, parent: metaRow.id });
   const tYear = mkText('mp-wy', '年份 0' + (i + 1), year, 0, 0, 12, 54, 20, { color: '#8a877f', font: 'Courier New', align: 'right', lh: 20, parent: metaRow.id });
   p1Layers.push(card, plate, badge, tCat, tTitle, metaRow, tRole, tYear);
  }

  // Capabilities 3-Column Strip
  const capGrid = mkFrame('mp-cap', '专业能力三联卡', 140, 1226, 1160, 176, {
   color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 20, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  p1Layers.push(capGrid);
  for (const [num, title, desc] of [
   ['01', '品牌视觉系统', '从标志几何、字体层级到色彩与印刷物料，建立统一可延展的视觉语言。'],
   ['02', '响应式个人官网', '面向工作室与独立创作者的轻量多页网站，桌面平板手机三端自然适配。'],
   ['03', '展陈与数字画册', '结合静物摄影、留白编排与微交互反馈，让作品获得安静完整的阅读节奏。']
  ]) {
   const c = mkFrame('mp-cc', '能力卡 ' + num, 0, 0, 360, 166, {
    color: '#ffffff', r: 16, stroke: 1, edge: '#e7e5e0',
    layoutMode: 'column', flow: true, flowGap: 8, flowPad: 22, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: capGrid.id
   });
   p1Layers.push(c,
    mkText('mp-cn', '编号 ' + num, num, 0, 0, 12, 60, 18, { weight: 700, font: 'Courier New', color: '#8a877f', lh: 18, parent: c.id }),
    mkText('mp-ct', '标题 ' + num, title, 0, 0, 17, 280, 24, { weight: 700, color: '#141413', lh: 24, parent: c.id, layoutFill: true }),
    mkText('mp-cd', '描述 ' + num, desc, 0, 0, 14, 280, 56, { color: '#57554f', lh: 22, parent: c.id, layoutFill: true })
   );
  }

  // Dark CTA Banner
  const cta = mkFrame('mp-cta', '合作号召横条', 140, 1432, 1160, 124, {
   color: '#18181b', r: 18,
   layoutMode: 'row', flow: true, flowGap: 24, flowPad: 32, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 22 } }
  });
  const ctaText = mkFrame('mp-ctat', '号召文字组', 0, 0, 680, 62, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 6, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: cta.id, layoutFill: true
  });
  p1Layers.push(cta, ctaText,
   mkText('mp-ctah', '号召标题', '正在筹备新品牌、展览或个人网站？', 0, 0, 24, 620, 32, { weight: 700, color: '#ffffff', lh: 32, parent: ctaText.id, layoutFill: true, variants: { 2: { size: 19, lh: 26 } } }),
   mkText('mp-ctas', '号召副标', '2026 年第二季度档期开放中 · 欢迎直接写信说明项目目标与时间', 0, 0, 14, 580, 22, { color: '#a1a1aa', lh: 22, parent: ctaText.id, layoutFill: true }),
   mkText('mp-ctab', '联系按钮', '预约沟通  ↗', 0, 0, 14, 134, 42, { weight: 600, color: '#141413', bg: '#ffffff', r: 999, align: 'center', lh: 42, parent: cta.id, link: 2, hoverFx: hfxBtn })
  );
  p1Layers.push(...makePortfolioFooter(1584));

  // === Page 2: 项目详情 ===
  const p2Layers = [...makePortfolioNav(1)];
  const caseHead = mkFrame('mp-ch', '案例头部信息', 140, 108, 1160, 224, {
   color: '#ffffff', r: 20, stroke: 1, edge: '#e7e5e0',
   layoutMode: 'column', flow: true, flowGap: 14, flowPad: 40, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 22 } }
  });
  const caseMeta = mkFrame('mp-cm', '案例属性三栏', 0, 0, 1080, 52, {
   color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 16, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: caseHead.id, layoutFill: true
  });
  p2Layers.push(caseHead,
   mkText('mp-ck', '案例编号', 'CASE 01  ·  品牌与官方网站', 0, 0, 12, 260, 18, { weight: 600, font: 'Courier New', color: '#78756e', spacing: 1.2, lh: 18, parent: caseHead.id }),
   mkText('mp-ct1', '案例标题', '静物光学年鉴  —  数字档案与品牌系统', 0, 0, 38, 820, 52, { weight: 700, color: '#141413', lh: 50, parent: caseHead.id, layoutFill: true, variants: { 2: { size: 26, lh: 34 } } }),
   caseMeta,
   mkText('mp-cm1', '客户', '客户：OPTIC PRESS 光学出版社', 0, 0, 13, 300, 22, { color: '#57554f', lh: 22, parent: caseMeta.id }),
   mkText('mp-cm2', '职责', '职责：视觉识别 · 交互排版 · 响应式网站', 0, 0, 13, 300, 22, { color: '#57554f', lh: 22, parent: caseMeta.id }),
   mkText('mp-cm3', '年份', '交付：2026 年 3 月 · 中英双语', 0, 0, 13, 300, 22, { color: '#57554f', lh: 22, parent: caseMeta.id })
  );
  const caseHeroImg = mkFrame('mp-chi', '案例主展图幅', 140, 360, 1160, 420, {
   color: '#dce6f3', r: 20, stroke: 1, edge: '#d5dde8',
   paints: [linBg('#e4ecf6', '#bdd1eb', 142), radBg('#ffffff', '#bdd1eb', 74, 24, 62, 58, { startAlpha: 72, endAlpha: 0 })],
   variants: { 1: { x: 28, w: 712, h: 300 }, 2: { x: 16, w: 358, h: 210 } }
  });
  p2Layers.push(caseHeroImg,
   mkText('mp-chic', '展图注记', 'FIG 01 · 主视觉封面与光学质感研究（可替换为你的真实作品高清图）', 24, 376, 12, 620, 20, { color: '#3b4f69', font: 'Courier New', lh: 20, parent: caseHeroImg.id })
  );
  const caseStory = mkFrame('mp-cs', '案例双栏解析', 140, 808, 1160, 240, {
   color: 'transparent', layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 24, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  const cs1 = mkFrame('mp-cs1', '背景卡片', 0, 0, 560, 210, { color: '#ffffff', r: 16, stroke: 1, edge: '#e7e5e0', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 28, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: caseStory.id });
  const cs2 = mkFrame('mp-cs2', '方案卡片', 0, 0, 560, 210, { color: '#ffffff', r: 16, stroke: 1, edge: '#e7e5e0', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 28, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: caseStory.id });
  p2Layers.push(caseStory, cs1,
   mkText('mp-cs1h', '背景标题', '01 / 设计挑战', 0, 0, 18, 300, 26, { weight: 700, color: '#141413', lh: 26, parent: cs1.id }),
   mkText('mp-cs1b', '背景正文', '如何在展示大量摄影静物与文献资料的同时，避免页面沦为沉重的图片墙？我们以清晰的栅格与充足页边距建立冷静秩序，让每张作品独立呼吸。', 0, 0, 15, 480, 84, { color: '#57554f', lh: 25, parent: cs1.id, layoutFill: true }),
   cs2,
   mkText('mp-cs2h', '方案标题', '02 / 结构与响应', 0, 0, 18, 300, 26, { weight: 700, color: '#141413', lh: 26, parent: cs2.id }),
   mkText('mp-cs2b', '方案正文', '全站采用统一的三栏/双栏响应式容器：桌面端保留宽幅横向视野，平板自动重排为双栏，手机端折行为单列阅读流，导出的纯静态文件无需任何后端即可秒开。', 0, 0, 15, 480, 84, { color: '#57554f', lh: 25, parent: cs2.id, layoutFill: true })
  );
  const backBar = mkFrame('mp-cb', '底部切换条', 140, 1068, 1160, 68, {
   color: '#ffffff', r: 14, stroke: 1, edge: '#e7e5e0', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 16, flowAlign: 'between', phoneStack: false, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  p2Layers.push(backBar,
   mkText('mp-cb1', '返回首页键', '← 返回全部作品', 0, 0, 14, 146, 36, { weight: 600, color: '#141413', bg: '#f4f3ef', r: 999, align: 'center', lh: 36, parent: backBar.id, link: 0, hoverFx: hfxBtn }),
   mkText('mp-cb2', '前往关于键', '关于与联系 →', 0, 0, 14, 136, 36, { weight: 600, color: '#ffffff', bg: '#141413', r: 999, align: 'center', lh: 36, parent: backBar.id, link: 2, hoverFx: hfxBtn })
  );
  p2Layers.push(...makePortfolioFooter(1164));

  // === Page 3: 关于与联系 ===
  const p3Layers = [...makePortfolioNav(2)];
  const aboutSplit = mkFrame('mp-ab', '关于站长双栏', 140, 108, 1160, 390, {
   color: '#ffffff', r: 20, stroke: 1, edge: '#e7e5e0',
   layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 34, flowPad: 34, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 20 } }
  });
  const portrait = mkFrame('mp-abp', '个人形象画幅', 0, 0, 520, 320, {
   color: '#e8e5df', r: 14, parent: aboutSplit.id, layoutFill: true,
   paints: [linBg('#eceae4', '#d5d1c7', 145), radBg('#ffffff', '#d5d1c7', 35, 30, 58, 58, { startAlpha: 65, endAlpha: 0 })]
  });
  const abCol = mkFrame('mp-abc', '个人简介栏', 0, 0, 520, 320, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 14, flowPad: 6, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: aboutSplit.id
  });
  p3Layers.push(aboutSplit, portrait,
   mkText('mp-abpt', '画幅标注', 'PORTRAIT  /  SHANGHAI · TOKYO', 20, 282, 11, 260, 18, { font: 'Courier New', color: '#57554f', lh: 18, parent: portrait.id }),
   abCol,
   mkText('mp-abk', '关于眉标', 'ABOUT  ·  林岚 Studio', 0, 0, 12, 220, 18, { weight: 600, font: 'Courier New', color: '#78756e', lh: 18, parent: abCol.id }),
   mkText('mp-abh', '关于标题', '独立视觉设计师，\n热爱安静的网格与真实材质。', 0, 0, 30, 480, 84, { weight: 700, color: '#141413', lh: 40, parent: abCol.id, layoutFill: true }),
   mkText('mp-abb', '关于正文', '过去六年里，我与独立出版社、建筑师、独立音乐人合作完成了超过 40 个品牌与网站项目。我相信好的个人网站应当轻量、清晰、完全属于创作者自己。', 0, 0, 15, 480, 84, { color: '#57554f', lh: 25, parent: abCol.id, layoutFill: true }),
   mkText('mp-abmail', '联系邮箱', 'hello@lin-archive.studio   ·   微信 / 预约沟通', 0, 0, 14, 420, 24, { weight: 600, color: '#141413', lh: 24, parent: abCol.id, layoutFill: true })
  );

  const expCard = mkFrame('mp-exp', '履历与合作清单', 140, 528, 1160, 240, {
   color: '#ffffff', r: 18, stroke: 1, edge: '#e7e5e0',
   layoutMode: 'column', flow: true, flowGap: 14, flowPad: 32, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 20 } }
  });
  p3Layers.push(expCard,
   mkText('mp-exph', '履历标题', '经历与展览记录', 0, 0, 19, 260, 26, { weight: 700, color: '#141413', lh: 26, parent: expCard.id }),
   mkText('mp-ex1', '履历 01', '2024 — 至今     LIN ARCHIVE 独立工作室主理人 · 品牌系统与数字官网', 0, 0, 15, 860, 26, { color: '#292826', lh: 26, parent: expCard.id, layoutFill: true }),
   mkText('mp-ex2', '履历 02', '2022 — 2024     北岸视觉事务所 · 高级交互与平面设计师', 0, 0, 15, 860, 26, { color: '#57554f', lh: 26, parent: expCard.id, layoutFill: true }),
   mkText('mp-ex3', '履历 03', '2020 — 2022     独立出版与展览策展协作 · 上海 / 东京', 0, 0, 15, 860, 26, { color: '#57554f', lh: 26, parent: expCard.id, layoutFill: true })
  );
  p3Layers.push(...makePortfolioFooter(804));

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-modern-portfolio-v1',
   name: '白昼档案 · 现代个人作品集',
   siteTitle: 'LIN ARCHIVE · 个人视觉作品集',
   siteDescription: '克制现代的 3 页响应式个人作品集模板，含首页网格、项目详情与关于联系页。',
   width: 1440,
   height: 1680,
   styles: {},
   pages: [
    { id: 'mp-page-home', name: '作品首页', title: '作品首页 · LIN ARCHIVE', bg: '#fafaf9', height: 1680, sizes: { 0: 1680, 1: 1960, 2: 3360 }, layers: p1Layers },
    { id: 'mp-page-case', name: '项目详情', title: '静物光学年鉴 · 项目详情', bg: '#fafaf9', height: 1260, sizes: { 0: 1260, 1: 1420, 2: 1980 }, layers: p2Layers },
    { id: 'mp-page-about', name: '关于联系', title: '关于与联系 · LIN ARCHIVE', bg: '#fafaf9', height: 920, sizes: { 0: 920, 1: 1080, 2: 1460 }, layers: p3Layers }
   ]
  };
 }

 // 2. Three Architectural Starter Layouts (replacing bare gray basic(1) / basic(2))
 function buildStarterPortfolioGrid() {
  const layers = [];
  const nav = mkFrame('st-nav', '顶部导航栏架构', 140, 24, 1160, 62, {
   color: '#ffffff', r: 12, stroke: 1, edge: '#e4e7ec', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 16, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  layers.push(nav,
   mkText('st-nb', '品牌名', 'YOUR NAME.', 0, 0, 16, 150, 28, { weight: 700, color: '#111827', lh: 28, parent: nav.id }),
   mkText('st-nl', '导航项', '作品   ·   关于   ·   联系', 0, 0, 14, 210, 28, { color: '#4b5563', align: 'right', lh: 28, parent: nav.id })
  );
  const hero = mkFrame('st-hero', '首屏简介区', 140, 110, 1160, 224, {
   color: '#f8fafc', r: 16, stroke: 1, edge: '#e2e8f0', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 36, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 22 } }
  });
  layers.push(hero,
   mkText('st-hk', '眉标', 'PORTFOLIO ARCHITECTURE', 0, 0, 12, 220, 18, { weight: 600, font: 'Courier New', color: '#64748b', lh: 18, parent: hero.id }),
   mkText('st-hh', '主标题', '在这里写下你的一句话定位与代表方向', 0, 0, 38, 760, 52, { weight: 700, color: '#0f172a', lh: 50, parent: hero.id, layoutFill: true, variants: { 2: { size: 26, lh: 34 } } }),
   mkText('st-hs', '副标题', '已预置三栏响应式作品网格，桌面端三列展示、手机端自动折行为单列。直接换图改字或切右侧外观调色。', 0, 0, 15, 680, 44, { color: '#475569', lh: 24, parent: hero.id, layoutFill: true })
  );
  const grid = mkFrame('st-grid', '三栏响应式作品网格', 140, 362, 1160, 620, {
   color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 20, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712, gridCols: 2 }, 2: { x: 16, w: 358 } }
  });
  layers.push(grid);
  for (let i = 1; i <= 6; i++) {
   const card = mkFrame('st-c', '作品卡 0' + i, 0, 0, 370, 290, {
    color: '#ffffff', r: 14, stroke: 1, edge: '#e2e8f0', layoutMode: 'column', flow: true, flowGap: 8, flowPad: 14, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: grid.id, hoverFx: hfxCard
   });
   layers.push(card,
    mkRect('st-cp', '作品图位 0' + i, 0, 0, 342, 184, { color: i % 2 ? '#e9eef5' : '#eef1f4', r: 9, parent: card.id, layoutFill: true }),
    mkText('st-ct', '作品名 0' + i, '精选作品  0' + i, 0, 0, 16, 260, 24, { weight: 700, color: '#0f172a', lh: 24, parent: card.id, layoutFill: true }),
    mkText('st-cm', '分类年份 0' + i, '类别说明 · 2026', 0, 0, 13, 220, 20, { color: '#64748b', lh: 20, parent: card.id, layoutFill: true })
   );
  }
  const ft = mkFrame('st-ft', '页脚架构', 140, 1020, 1160, 58, {
   color: '#ffffff', r: 12, stroke: 1, edge: '#e2e8f0', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 16, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  layers.push(ft,
   mkText('st-f1', '版权', '© 2026 YOUR STUDIO', 0, 0, 13, 220, 20, { color: '#64748b', lh: 20, parent: ft.id }),
   mkText('st-f2', '外链', '邮箱 · GitHub · 作品集', 0, 0, 13, 220, 20, { color: '#334155', align: 'right', lh: 20, parent: ft.id })
  );
  return {
   schema: 'webcraft-study-1', id: 'starter-portfolio-grid', name: '作品集三栏网格架构',
   width: 1440, height: 1140, styles: {},
   pages: [{ id: 'st-p1', name: '首页', bg: '#f8fafc', height: 1140, sizes: { 0: 1140, 1: 1480, 2: 2460 }, layers }]
  };
 }

 function buildStarterEditorialSplit() {
  const layers = [];
  const head = mkFrame('ed-h', '顶部专栏横幅', 160, 28, 1120, 116, {
   color: '#ffffff', r: 16, stroke: 1, edge: '#e5e7eb', layoutMode: 'row', flow: true, flowGap: 20, flowPad: 28, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358, flowPad: 18 } }
  });
  layers.push(head,
   mkText('ed-ht', '站点名', 'ARCHIVE & NOTES · 个人专栏', 0, 0, 26, 460, 36, { weight: 700, color: '#111827', lh: 36, parent: head.id }),
   mkText('ed-hn', '导航', '归档   ·   随笔   ·   书签   ·   关于', 0, 0, 14, 280, 28, { color: '#4b5563', align: 'right', lh: 28, parent: head.id })
  );
  const body = mkFrame('ed-body', '双栏主体布局', 160, 168, 1120, 680, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 24, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, w: 358 } }
  });
  const aside = mkFrame('ed-aside', '左栏站长档案', 0, 0, 310, 440, {
   color: '#ffffff', r: 16, stroke: 1, edge: '#e5e7eb', layoutMode: 'column', flow: true, flowGap: 14, flowPad: 22, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: body.id
  });
  const feed = mkFrame('ed-feed', '右栏文章列表', 0, 0, 786, 620, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 16, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: body.id, layoutFill: true
  });
  layers.push(body, aside,
   mkCircle('ed-av', '头像占位', 0, 0, 72, 72, { color: '#e2e8f0', parent: aside.id }),
   mkText('ed-an', '站长名', '站长昵称 · Writer', 0, 0, 18, 240, 26, { weight: 700, color: '#111827', lh: 26, parent: aside.id, layoutFill: true }),
   mkText('ed-ab', '简介', '记录设计思考、工具评测与日常阅读笔记。左栏固定信息 + 右栏内容流，适合个人博客与主题小站。', 0, 0, 14, 240, 88, { color: '#4b5563', lh: 22, parent: aside.id, layoutFill: true }),
   mkText('ed-at', '标签目录', '# 网页设计   # 字体排版   # 工具收藏', 0, 0, 12, 240, 22, { font: 'Courier New', color: '#6b7280', lh: 22, parent: aside.id, layoutFill: true }),
   feed
  );
  for (const [date, title, excerpt] of [
   ['2026.12.20 · 设计手记', '为什么克制的网格结构比复杂装饰更耐看', '梳理近年来个人网站与数字档案的排版趋势，以及如何用简单的间距比例建立清晰层次。'],
   ['2026.12.08 · 工具与流程', '从空白画布到纯静态部署：一份离线建站清单', '不依赖数据库和复杂框架，仅用标准 HTML/CSS 也能维护清爽快速的个人长期主页。'],
   ['2026.11.24 · 视觉摘录', '整理十个值得反复翻看的独立创作者主页', '从日本独立摄影师到北欧设计工作室，记录它们在字体、留白与导航结构上的巧思。']
  ]) {
   const post = mkFrame('ed-p', '文章卡 · ' + title.slice(0, 8), 0, 0, 760, 166, {
    color: '#ffffff', r: 16, stroke: 1, edge: '#e5e7eb', layoutMode: 'column', flow: true, flowGap: 8, flowPad: 24, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: feed.id, layoutFill: true, hoverFx: hfxCard
   });
   layers.push(post,
    mkText('ed-pd', '日期分类', date, 0, 0, 12, 300, 18, { font: 'Courier New', color: '#6b7280', lh: 18, parent: post.id }),
    mkText('ed-pt', '文章标题', title, 0, 0, 20, 680, 28, { weight: 700, color: '#111827', lh: 28, parent: post.id, layoutFill: true }),
    mkText('ed-pe', '文章摘要', excerpt, 0, 0, 14, 680, 44, { color: '#4b5563', lh: 23, parent: post.id, layoutFill: true })
   );
  }
  return {
   schema: 'webcraft-study-1', id: 'starter-editorial-split', name: '双栏档案与博客架构',
   width: 1440, height: 960, styles: {},
   pages: [{ id: 'ed-p1', name: '首页', bg: '#f7f7f5', height: 960, sizes: { 0: 960, 1: 1120, 2: 1580 }, layers }]
  };
 }

 function buildStarterBioCard() {
  const layers = [];
  const shell = mkFrame('bio-shell', '居中个人名片主框', 420, 56, 600, 740, {
   color: '#ffffff', r: 24, stroke: 1, edge: '#e5e7eb',
   layoutMode: 'column', flow: true, flowGap: 16, flowPad: 36, flowAlign: 'center', phoneStack: true, frameFitH: true,
   paints: [shd(12, 36, 6)],
   variants: { 1: { x: 104, w: 560 }, 2: { x: 16, w: 358, flowPad: 22 } }
  });
  layers.push(shell,
   mkCircle('bio-av', '个人头像', 0, 0, 88, 88, { color: '#dfe6f0', parent: shell.id, paints: [linBg('#dbeafe', '#93c5fd', 135)] }),
   mkText('bio-name', '个人名字', '林岚  /  Sora Lin', 0, 0, 24, 360, 32, { weight: 700, color: '#111827', align: 'center', lh: 32, parent: shell.id, layoutFill: true }),
   mkText('bio-desc', '个人一句话介绍', '独立视觉设计师 · 摄影爱好者 · 长期维护个人作品与灵感收藏', 0, 0, 14, 440, 24, { color: '#4b5563', align: 'center', lh: 22, parent: shell.id, layoutFill: true })
  );
  for (const [label, dark] of [
   ['浏览精选作品集  ↗', true],
   ['最新摄影与视觉随笔', false],
   ['约稿说明与合作档期', false],
   ['GitHub / 社交与常用链接', false]
  ]) {
   layers.push(mkText('bio-btn', '链接按钮 · ' + label.slice(0, 6), label, 0, 0, 15, 520, 50, {
    weight: 600, color: dark ? '#ffffff' : '#111827', bg: dark ? '#111827' : '#f8fafc', r: 14,
    align: 'center', lh: 50, parent: shell.id, layoutFill: true, hoverFx: hfxBtn,
    ...(dark ? {} : { paints: boxStroke('#e2e8f0', 1) })
   }));
  }
  const miniGrid = mkFrame('bio-mg', '双栏精选展示卡', 0, 0, 528, 130, {
   color: 'transparent', layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 12, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: true, parent: shell.id, layoutFill: true
  });
  layers.push(miniGrid,
   mkFrame('bio-m1', '精选卡 01', 0, 0, 250, 118, { color: '#f1f5f9', r: 14, stroke: 1, edge: '#e2e8f0', layoutMode: 'column', flow: true, flowGap: 4, flowPad: 16, parent: miniGrid.id, hoverFx: hfxCard }),
   mkFrame('bio-m2', '精选卡 02', 0, 0, 250, 118, { color: '#f3f4f6', r: 14, stroke: 1, edge: '#e2e8f0', layoutMode: 'column', flow: true, flowGap: 4, flowPad: 16, parent: miniGrid.id, hoverFx: hfxCard })
  );
  const m1 = layers[layers.length - 2], m2 = layers[layers.length - 1];
  layers.push(
   mkText('bio-m1t', '卡1标题', '最新画册 · 2026', 0, 0, 14, 200, 22, { weight: 700, color: '#0f172a', lh: 22, parent: m1.id, layoutFill: true }),
   mkText('bio-m1s', '卡1副标', '12 组静物与光影习作', 0, 0, 12, 200, 18, { color: '#64748b', lh: 18, parent: m1.id, layoutFill: true }),
   mkText('bio-m2t', '卡2标题', '订阅更新邮件', 0, 0, 14, 200, 22, { weight: 700, color: '#0f172a', lh: 22, parent: m2.id, layoutFill: true }),
   mkText('bio-m2s', '卡2副标', '每月一封精选设计笔记', 0, 0, 12, 200, 18, { color: '#64748b', lh: 18, parent: m2.id, layoutFill: true }),
   mkText('bio-ft', '名片页脚', '© 2026 SORA LIN · 由 Webcraft 离线构建', 0, 0, 12, 360, 20, { color: '#9ca3af', align: 'center', lh: 20, parent: shell.id, layoutFill: true })
  );
  return {
   schema: 'webcraft-study-1', id: 'starter-bio-hub', name: '单页个人名片与链接中心',
   width: 1440, height: 900, styles: {},
   pages: [{ id: 'bio-p1', name: '个人名片', bg: '#f3f4f6', height: 900, sizes: { 0: 900, 1: 960, 2: 960 }, layers }]
  };
 }

 // ============================================================================
 // 3. MONO SPLIT · 暗墨分屏档案 (2 Linked Responsive Pages)
 // Grounded in MIT bchiang7/v4 (8.3k★) & onur.dev (2.3k★) split-screen craft:
 // NO top navbar, NO glowing orbs — true 38% / 62% Asymmetric Split-Screen +
 // Real Dieter Rams / Teenage Engineering dark hardware still-life photography +
 // Crisp experience timeline & restrained #5eead4 mint pinpoint accents.
 // ============================================================================
 function buildMonoSplitTemplate() {
  const hfxRow = { ms: 180, hoverY: -2, hoverScale: 100, hoverBright: 112, hoverBg: '#111a28', hoverColor: '', hoverBorder: '#26354d', hoverShadow: false, activeY: 0, activeScale: 99, activeBright: 96 };
  const hfxLink = { ms: 150, hoverY: 0, hoverScale: 102, hoverBright: 112, hoverBg: '', hoverColor: '#5eead4', hoverBorder: '', hoverShadow: false, activeY: 1, activeScale: 98, activeBright: 95 };

  // === Page 1: 暗墨分屏主页 (True Asymmetric Split-Screen, ZERO Top Navbar!) ===
  const p1 = [];
  const splitShell = mkFrame('ms-shell', '左右非对称分屏主框架', 96, 64, 1248, 1140, {
   color: 'transparent',
   layoutMode: 'row', flow: true, flowGap: 64, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, y: 40, w: 712, flowGap: 32 }, 2: { x: 16, y: 28, w: 358, flowGap: 28 } }
  });
  p1.push(splitShell);

  // LEFT COLUMN (38%): Identity, Vertical Numbered Index Spine & Contact (TRUE Sticky!)
  const leftSpine = mkFrame('ms-left', '左侧身份与目录脊', 0, 0, 420, 680, {
   color: 'transparent',
   layoutMode: 'column', flow: true, flowGap: 18, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: splitShell.id, sticky: 'top', stickyTop: 48,
   anim: { reveal: 'fadeUp', trigger: 'load', ms: 660, ease: 'easeOutExpo' }
  });
  const monoTag = mkText('ms-tag', '定位编号', '00 // SHANGHAI · UTC+8', 0, 0, 12, 260, 18, {
   font: 'Courier New', weight: 600, spacing: 1.2, color: '#5eead4', lh: 18, parent: leftSpine.id
  });
  const nameH1 = mkText('ms-name', '个人姓名', '陈屿  CHEN YU', 0, 0, 42, 400, 52, {
   weight: 700, color: '#e6f1ff', lh: 50, spacing: -1.2, parent: leftSpine.id, layoutFill: true,
   variants: { 1: { size: 32, lh: 40 }, 2: { size: 32, lh: 40 } }
  });
  const roleH2 = mkText('ms-role', '职业定位', '设计工程师 · 工业硬件与交互原型', 0, 0, 17, 380, 26, {
   weight: 600, color: '#ccd6f6', lh: 26, parent: leftSpine.id, layoutFill: true
  });
  const bio = mkText('ms-bio', '个人简介', '在物理硬件旋钮与数字界面之间工作。专注声学仪器控制界面、设计系统与低延迟离线网页架构。', 0, 0, 14, 380, 68, {
   color: '#8892b0', lh: 24, parent: leftSpine.id, layoutFill: true
  });

  // Vertical Numbered Navigation Spine (bchiang7/v4 signature)
  const spineNav = mkFrame('ms-nav', '左侧纵向编号目录', 0, 0, 320, 138, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: true,
   parent: leftSpine.id, layoutFill: true
  });
  const navRows = [
   ['——   01   ABOUT / 精选硬件界面', 0, '#5eead4', 700],
   ['—     02   EXPERIENCE / 履历时间轴', 1, '#8892b0', 500],
   ['—     03   CASE STUDY / 声学控制台解析 ↗', 1, '#8892b0', 500]
  ].map(([txt, dest, col, wt], i) => mkText('ms-n' + i, '目录项 0' + (i + 1), txt, 0, 0, 12, 310, 24, {
   font: 'Courier New', weight: wt, spacing: 0.6, color: col, lh: 24, parent: spineNav.id, layoutFill: true, link: dest, hoverFx: hfxLink
  }));

  const spineRule = mkRect('ms-lrule', '左栏分隔细线', 0, 0, 320, 1, { color: '#1e2b40', parent: leftSpine.id, layoutFill: true });
  const spineMeta = mkText('ms-lmeta', '左栏外部坐标', 'GITHUB  ·  READ.CV  ·  HELLO@CHENYU.DEV\n当前开放 2026 Q2 硬件界面与产品顾问席位', 0, 0, 12, 360, 44, {
   font: 'Courier New', color: '#64748b', lh: 22, parent: leftSpine.id, layoutFill: true
  });
  const spineBtn = mkText('ms-lbtn', '主行动链接', '阅读代表硬件案例  ↗', 0, 0, 13, 196, 40, {
   font: 'Courier New', weight: 700, color: '#5eead4', bg: '#0f1f2b', r: 4, align: 'center', lh: 40,
   parent: leftSpine.id, link: 1, hoverFx: hfxLink, paints: boxStroke('#265b5c', 1)
  });
  p1.push(leftSpine, monoTag, nameH1, roleH2, bio, spineNav, ...navRows, spineRule, spineMeta, spineBtn);

  // RIGHT COLUMN (62%): Curated Hardware Still-Life Showcase + Experience Timeline
  const rightFeed = mkFrame('ms-right', '右侧内容与履历流', 0, 0, 764, 1120, {
   color: 'transparent',
   layoutMode: 'column', flow: true, flowGap: 28, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: splitShell.id, layoutFill: true
  });
  p1.push(rightFeed);

  // Featured Hardware Photograph Frame (Real Dieter Rams / Teenage Engineering studio photograph!)
  const featCard = mkFrame('ms-feat', '代表硬件实拍展区', 0, 0, 764, 466, {
   color: '#101827', r: 8, stroke: 1, edge: '#1f2d44',
   layoutMode: 'column', flow: true, flowGap: 14, flowPad: 18, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: rightFeed.id, layoutFill: true, link: 1, hoverFx: hfxRow,
   anim: { reveal: 'fadeUp', trigger: 'load', ms: 720, delay: 80, ease: 'easeOutExpo' }
  });
  const featPhoto = mkImg('ms-photo', '工业铝制旋钮控制器实拍', 'dark-hardware', 0, 0, 728, 344, {
   r: 5, parent: featCard.id, layoutFill: true, lightbox: true,
   variants: { 1: { h: 240 }, 2: { h: 204 } }
  });
  const featMeta = mkFrame('ms-fmeta', '实拍图注栏', 0, 0, 728, 64, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 2, flowAlign: 'between', phoneStack: true, frameFitH: true,
   parent: featCard.id, layoutFill: true
  });
  const featTextCol = mkFrame('ms-ftcol', '案例标题列', 0, 0, 520, 56, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 4, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: featMeta.id, layoutFill: true
  });
  p1.push(featCard, featPhoto, featMeta, featTextCol,
   mkText('ms-fk', '案例编号', 'FEATURED CASE 01 // HARDWARE & EMBEDDED UI · 2026', 0, 0, 11, 380, 16, { font: 'Courier New', weight: 600, color: '#5eead4', lh: 16, parent: featTextCol.id, layoutFill: true }),
   mkText('ms-ft', '案例标题', 'M-01 桌面声学控制器与微距 OLED 界面系统', 0, 0, 19, 500, 26, { weight: 700, color: '#e6f1ff', lh: 26, parent: featTextCol.id, layoutFill: true }),
   mkText('ms-fl', '案例入口', '查看工程拆解 ↗', 0, 0, 12, 116, 28, { font: 'Courier New', weight: 600, color: '#5eead4', align: 'right', lh: 28, parent: featMeta.id, variants: { 2: { align: 'left' } } })
  );

  // Experience Timeline Section Header
  const expHead = mkText('ms-exph', '履历栏头', '02 // EXPERIENCE & SELECTED SYSTEMS', 0, 0, 12, 360, 20, {
   font: 'Courier New', weight: 700, spacing: 1.1, color: '#5eead4', lh: 20, parent: rightFeed.id, layoutFill: true
  });
  // Bind smooth in-page anchor scrolling on left spine items 01 & 02!
  navRows[0].anchorTarget = featCard.id; delete navRows[0].link;
  navRows[1].anchorTarget = expHead.id; delete navRows[1].link;
  p1.push(expHead);

  // 3 Clean Hairline Experience Rows (NO bulky boxes!)
  const expRows = [
   ['2024 — 至今', '首席设计工程师 · KINETIC AUDIO LABS', '主导 M-01 物理旋钮控制器固件 UI、WebAudio 浏览器校准工具与设计令牌体系，帧率稳定 120Hz。', ['TypeScript', 'WebAudio', 'Canvas'], 80],
   ['2022 — 2024', '高级交互工程师 · MONO DIGITAL STUDIO', '为独立硬件团队与创意工作室构建高对比度产品官网、定制动效引擎与零依赖静态交付工作流。', ['Anime.js', 'CSS Grid', 'Design Systems'], 160],
   ['2020 — 2022', '前端架构与视觉设计师 · INDEPENDENT', '长期维护 12 个独立创作者档案站与数字展刊，沉淀纯静态离线建站与三端响应式排版规范。', ['Static Web', 'Typography', 'A11y'], 240]
  ];
  for (let i = 0; i < expRows.length; i++) {
   const [period, title, desc, pills, dly] = expRows[i];
   const row = mkFrame('ms-er', '履历行 0' + (i + 1), 0, 0, 764, 152, {
    color: '#0e1624', r: 6, stroke: 1, edge: '#1b283d',
    layoutMode: 'row', flow: true, flowGap: 20, flowPad: 20, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: rightFeed.id, layoutFill: true, hoverFx: hfxRow,
    anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 620, delay: dly, ease: 'easeOutExpo' }
   });
   const dCol = mkText('ms-ed', '时间 ' + i, period, 0, 0, 12, 126, 22, { font: 'Courier New', weight: 600, color: '#64748b', lh: 22, parent: row.id });
   const bodyCol = mkFrame('ms-eb', '履历正文列 ' + i, 0, 0, 560, 112, {
    color: 'transparent', layoutMode: 'column', flow: true, flowGap: 8, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: row.id, layoutFill: true
   });
   const pillRow = mkFrame('ms-ep', '技术标签行 ' + i, 0, 0, 420, 26, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 8, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: true,
    parent: bodyCol.id, layoutFill: true
   });
   p1.push(row, dCol, bodyCol,
    mkText('ms-et', '职位 ' + i, title, 0, 0, 16, 520, 24, { weight: 700, color: '#e6f1ff', lh: 24, parent: bodyCol.id, layoutFill: true }),
    mkText('ms-edesc', '职责 ' + i, desc, 0, 0, 13, 520, 44, { color: '#8892b0', lh: 22, parent: bodyCol.id, layoutFill: true }),
    pillRow,
    ...pills.map((pl, j) => mkText('ms-pl' + i + j, '标签 ' + pl, pl, 0, 0, 11, 96, 24, {
     font: 'Courier New', weight: 600, color: '#5eead4', bg: '#11292e', r: 999, align: 'center', lh: 24, parent: pillRow.id
    }))
   );
  }

  // === Page 2: 硬件界面案例 ===
  const p2 = [];
  const p2Wrap = mkFrame('ms-p2w', '案例详情窄栏容器', 220, 56, 1000, 960, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 24, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, w: 712 }, 2: { x: 16, y: 28, w: 358 } }
  });
  p2.push(p2Wrap,
   mkText('ms-p2bk', '返回主页', '←  RETURN TO MONO SPLIT', 0, 0, 12, 220, 26, { font: 'Courier New', weight: 700, color: '#5eead4', lh: 26, parent: p2Wrap.id, link: 0, hoverFx: hfxLink }),
   mkText('ms-p2h1', '案例标题', 'M-01 桌面声学控制器界面系统', 0, 0, 38, 860, 52, { weight: 700, color: '#e6f1ff', lh: 48, parent: p2Wrap.id, layoutFill: true, anim: { reveal: 'fadeUp', trigger: 'load', ms: 660 }, variants: { 2: { size: 26, lh: 34 } } }),
   mkText('ms-p2sub', '案例导语', '从阳极氧化铝物理阻尼旋钮的刻度感出发，将屏幕像素对比度、呼吸指示灯与微交互曲线统一为一套极度克制的工业视觉语言。', 0, 0, 15, 760, 52, { color: '#94a3b8', lh: 26, parent: p2Wrap.id, layoutFill: true }),
   mkImg('ms-p2img', '案例全宽硬件实拍', 'dark-hardware', 0, 0, 1000, 480, { r: 10, parent: p2Wrap.id, layoutFill: true, anim: { reveal: 'fadeUp', trigger: 'load', ms: 720, delay: 100 }, variants: { 1: { h: 360 }, 2: { h: 210 } } })
  );
  const specGrid = mkFrame('ms-p2sp', '三项工程参数', 0, 0, 1000, 130, {
   color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 16, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: p2Wrap.id, layoutFill: true
  });
  p2.push(specGrid);
  for (const [val, lbl] of [['120 Hz', '物理编码器同步刷新'], ['0.8 ms', '声学链路监测延迟'], ['100% 离线', '纯静态 HTML 交付']]) {
   const cell = mkFrame('ms-sp', '参数 ' + val, 0, 0, 320, 104, {
    color: '#101827', r: 6, stroke: 1, edge: '#1f2d44', layoutMode: 'column', flow: true, flowGap: 6, flowPad: 20, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: specGrid.id
   });
   p2.push(cell,
    mkText('ms-spv', '值', val, 0, 0, 26, 200, 32, { font: 'Courier New', weight: 700, color: '#5eead4', lh: 32, parent: cell.id }),
    mkText('ms-spl', '项', lbl, 0, 0, 13, 240, 20, { color: '#94a3b8', lh: 20, parent: cell.id, layoutFill: true })
   );
  }

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-mono-split-v1',
   name: 'MONO SPLIT · 暗墨分屏档案',
   siteTitle: 'CHEN YU — 暗墨分屏设计工程档案',
   siteDescription: '参考 MIT 开源经典 bchiang7/v4 的左右分屏暗色个人站，搭配工业硬件实拍与履历时间轴。',
   width: 1440,
   height: 1240,
   styles: {},
   pages: [
    { id: 'ms-page-1', name: '暗墨分屏主页', title: 'CHEN YU · 暗墨分屏档案', bg: '#0b111c', height: 1240, sizes: { 0: 1240, 1: 1520, 2: 2180 }, layers: p1 },
    { id: 'ms-page-2', name: '硬件界面案例', title: 'M-01 声学控制器 · 案例解析', bg: '#0b111c', height: 1040, sizes: { 0: 1040, 1: 1180, 2: 1420 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 4. KINETIC 09 · 先锋大字报建筑展刊 (2 Linked Responsive Pages)
 // Swiss Brutalist Editorial #f2f1ed + 1px Hairlines + Real Brutalist Concrete
 // Photography (editorial-arch) + International Orange #ff4d00 + Clip Reveal & Rellax
 // ============================================================================
 function buildKineticEditorialTemplate() {
  const hfxSharp = { ms: 140, hoverY: -2, hoverScale: 101, hoverBright: 105, hoverBg: '', hoverColor: '', hoverBorder: '', hoverShadow: false, activeY: 1, activeScale: 98, activeBright: 95 };

  function makeKineticNav(activeIdx) {
   const nav = mkFrame('ke-nav', '展刊顶部通栏导航', 72, 24, 1296, 54, {
    color: 'transparent',
    layoutMode: 'row', flow: true, flowGap: 16, flowPad: 4, flowAlign: 'between', phoneStack: false, frameFitH: true,
    variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } }
   });
   const brand = mkText('ke-brand', '刊名标志', 'KINETIC 09®', 0, 0, 18, 150, 32, { font: 'Arial Black', weight: 900, spacing: -0.6, color: '#0c0c0c', lh: 32, parent: nav.id, link: 0 });
   const issue = mkText('ke-issue', '期号说明', 'ISSUE 09 // CONCRETE & MOTION · 2026', 0, 0, 12, 320, 28, { font: 'Courier New', weight: 600, color: '#52524e', align: 'center', lh: 28, parent: nav.id, variants: { 2: { hidden: true } } });
   const rGroup = mkFrame('ke-nrg', '右侧导航链接', 0, 0, 224, 34, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 0, flowAlign: 'end', phoneStack: false, frameFitH: true, parent: nav.id,
    variants: { 2: { w: 186, flowGap: 10 } }
   });
   const a0 = mkText('ke-na0', '封面链接', '封面', 0, 0, 13, 44, 30, { weight: activeIdx === 0 ? 700 : 500, color: activeIdx === 0 ? '#ff4d00' : '#0c0c0c', align: 'center', lh: 30, parent: rGroup.id, link: 0 });
   const a1 = mkText('ke-na1', '档案链接', '档案', 0, 0, 13, 44, 30, { weight: activeIdx === 1 ? 700 : 500, color: activeIdx === 1 ? '#ff4d00' : '#0c0c0c', align: 'center', lh: 30, parent: rGroup.id, link: 1 });
   const idxBtn = mkText('ke-nbtn', '索引按钮', 'INDEX ↗', 0, 0, 12, 88, 32, { font: 'Courier New', weight: 700, color: '#ffffff', bg: '#ff4d00', r: 2, align: 'center', lh: 32, parent: rGroup.id, link: 1, hoverFx: hfxSharp });
   const rule = mkRect('ke-nrule', '导航下方 1px 分隔线', 72, 84, 1296, 1, { color: '#0c0c0c', variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } } });
   return [nav, brand, issue, rGroup, a0, a1, idxBtn, rule];
  }

  // === Page 1: 展刊封面 ===
  const p1 = [...makeKineticNav(0)];

  const mast = mkFrame('ke-mast', '先锋大字报首屏刊头', 72, 108, 1296, 268, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 24, flowPad: 0, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } }
  });
  const giantH1 = mkText('ke-h1', '巨型先锋主标题', 'FORM FOLLOWS\nMOTION.', 0, 0, 108, 920, 236, {
   font: 'Arial Black', weight: 900, color: '#0c0c0c', lh: 108, spacing: -3.5, parent: mast.id, layoutFill: true,
   anim: { reveal: 'clipUp', trigger: 'load', ms: 820, ease: 'easeOutExpo' },
   variants: { 1: { size: 68, lh: 72, spacing: -2 }, 2: { size: 42, lh: 46, spacing: -1 } }
  });
  const mastSide = mkFrame('ke-mside', '刊头右侧号数与宣言', 0, 0, 320, 236, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 14, flowPad: 6, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: mast.id
  });
  const bigNum = mkText('ke-num', '电光橙巨型期号', '09', 0, 0, 88, 160, 88, {
   font: 'Arial Black', weight: 900, color: '#ff4d00', lh: 84, spacing: -3, parent: mastSide.id,
   anim: { reveal: 'slideRight', trigger: 'load', ms: 720, delay: 120, ease: 'easeOutExpo' }
  });
  const manifesto = mkText('ke-man', '展刊导语', '以瑞士建筑网格、高反差粗黑字体、真实粗野混凝土摄影与 Rellax 滚动视差，构建出版物级视觉展刊。', 0, 0, 14, 308, 86, {
   color: '#2c2c2a', lh: 23, parent: mastSide.id, layoutFill: true,
   anim: { reveal: 'fadeUp', trigger: 'load', ms: 680, delay: 200, ease: 'easeOutExpo' }
  });
  p1.push(mast, giantH1, mastSide, bigNum, manifesto);

  p1.push(mkRect('ke-rule2', '主分隔线 02', 72, 396, 1296, 1, { color: '#0c0c0c', variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } } }));

  // Asymmetric Editorial Spread: Real Architectural Concrete Photography Plate + Numbered Index
  const spreadRow = mkFrame('ke-spread', '非对称展刊主版面', 72, 424, 1296, 444, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 28, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } }
  });
  const posterPlate = mkFrame('ke-plate', '粗野混凝土建筑摄影画幅', 0, 0, 820, 440, {
   color: '#181816', r: 2, stroke: 1, edge: '#0c0c0c', parent: spreadRow.id, layoutFill: true,
   anim: { reveal: 'clipUp', trigger: 'scroll', ms: 780, ease: 'easeOutExpo' },
   variants: { 2: { h: 256 } }
  });
  const archPhoto = mkImg('ke-archimg', '瑞士粗野建筑摄影主图', 'editorial-arch', 0, 0, 820, 440, {
   parent: posterPlate.id, focus: 55, focusY: 48, lightbox: true,
   anim: { parallax: -1.5 },
   variants: { 1: { w: 720, h: 440 }, 2: { w: 358, h: 256 } }
  });
  const plateScrim = mkRect('ke-scrim', '底部可读性渐暗层', 0, 270, 820, 170, {
   color: 'transparent', parent: posterPlate.id,
   paints: [{ type: 'linear', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: '#0c0c0c', endColor: '#0c0c0c', startAlpha: 0, endAlpha: 72, angle: 180, radius: 0, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }],
   variants: { 2: { y: 120, w: 358, h: 136 } }
  });
  const plateTag = mkText('ke-ptag', '画幅编号', 'PLATE 01 // CONCRETE LIGHT STUDY · ZURICH', 24, 24, 11, 316, 24, {
   font: 'Courier New', weight: 700, color: '#ffffff', bg: '#0c0c0c', opacity: 86, r: 2, align: 'center', lh: 24, parent: posterPlate.id,
   variants: { 2: { x: 14, y: 14, w: 260, size: 10, lh: 22, h: 22 } }
  });
  const plateCaption = mkText('ke-pcap', '画幅大字注解', '混凝土折光与\n建筑空间张力', 28, 314, 34, 360, 96, {
   weight: 700, color: '#ffffff', lh: 44, parent: posterPlate.id,
   variants: { 2: { x: 16, y: 170, w: 280, size: 22, lh: 28 } }
  });

  const indexCol = mkFrame('ke-idx', '右侧目录索引栏', 0, 0, 448, 440, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: spreadRow.id
  });
  p1.push(spreadRow, posterPlate, archPhoto, plateScrim, plateTag, plateCaption, indexCol);

  const entries = [
   ['01', '粗野主义建筑摄影', '以大画幅混凝土自然光影替代装饰性图形，让网页呈现实体画册的重量感。', 80],
   ['02', '遮罩揭开与视差景深', '结合 Anime.js Clip Reveal 与 Rellax 视差，赋予建筑摄影克制的动态呼吸。', 160],
   ['03', '1px 瑞士网格体系', '高反差纯黑、建筑灰与国际橙三色构图，目录与正文层级一望即明。', 240]
  ];
  for (const [n, title, body, dly] of entries) {
   const row = mkFrame('ke-er', '索引条目 ' + n, 0, 0, 448, 146, {
    color: '#f2f1ed', stroke: 1, edge: '#0c0c0c',
    layoutMode: 'column', flow: true, flowGap: 8, flowPad: 22, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: indexCol.id, layoutFill: true, link: 1, hoverFx: hfxSharp,
    anim: { reveal: 'slideRight', trigger: 'scroll', ms: 640, delay: dly, ease: 'easeOutExpo' }
   });
   p1.push(row,
    mkText('ke-en', '序号 ' + n, 'SECTION ' + n + '  ↗', 0, 0, 12, 160, 18, { font: 'Courier New', weight: 700, color: '#ff4d00', lh: 18, parent: row.id }),
    mkText('ke-et', '标题 ' + n, title, 0, 0, 22, 380, 28, { weight: 700, color: '#0c0c0c', lh: 28, parent: row.id, layoutFill: true }),
    mkText('ke-eb', '说明 ' + n, body, 0, 0, 13, 380, 42, { color: '#454542', lh: 21, parent: row.id, layoutFill: true })
   );
  }

  const duoGrid = mkFrame('ke-duo', '高反差黑白橙双海报区', 72, 896, 1296, 238, {
   color: 'transparent', layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 24, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } }
  });
  const blackCard = mkFrame('ke-bc', '黑底宣言海报卡', 0, 0, 636, 228, {
   color: '#0c0c0c', r: 2,
   layoutMode: 'column', flow: true, flowGap: 12, flowPad: 34, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: duoGrid.id, link: 1, hoverFx: hfxSharp,
   anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 660, ease: 'easeOutExpo' }
  });
  const orangeCard = mkFrame('ke-oc', '国际橙行动海报卡', 0, 0, 636, 228, {
   color: '#ff4d00', r: 2,
   layoutMode: 'column', flow: true, flowGap: 12, flowPad: 34, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: duoGrid.id, link: 1, hoverFx: hfxSharp,
   anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 660, delay: 120, ease: 'easeOutExpo' }
  });
  p1.push(duoGrid, blackCard,
   mkText('ke-bck', '眉标', 'EXHIBITION ARCHIVE // 2026', 0, 0, 11, 240, 18, { font: 'Courier New', weight: 700, color: '#ff4d00', lh: 18, parent: blackCard.id }),
   mkText('ke-bct', '标题', '进入完整视觉档案库  →', 0, 0, 30, 520, 42, { weight: 700, color: '#ffffff', lh: 40, parent: blackCard.id, layoutFill: true }),
   mkText('ke-bcd', '副文', '浏览全部 4 组大画幅建筑海报、动态图形实验与参数标注。', 0, 0, 14, 500, 26, { color: '#a8a8a3', lh: 22, parent: blackCard.id, layoutFill: true }),
   orangeCard,
   mkText('ke-ock', '眉标', 'OPEN CALL // COLLABORATION', 0, 0, 11, 240, 18, { font: 'Courier New', weight: 700, color: '#0c0c0c', lh: 18, parent: orangeCard.id }),
   mkText('ke-oct', '标题', '预约独立视觉企划  ↗', 0, 0, 30, 520, 42, { weight: 700, color: '#ffffff', lh: 40, parent: orangeCard.id, layoutFill: true }),
   mkText('ke-ocd', '副文', '接受品牌艺术指导、交互展览官网与独立出版物委托。', 0, 0, 14, 500, 26, { color: '#fff3ec', lh: 22, parent: orangeCard.id, layoutFill: true })
  );

  // === Page 2: 视觉档案 ===
  const p2 = [...makeKineticNav(1)];
  const p2Head = mkFrame('ke-p2h', '档案页大字页头', 72, 108, 1296, 126, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 0, flowAlign: 'between', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } }
  });
  p2.push(p2Head,
   mkText('ke-p2t', '档案大标题', 'ARCHIVE // 01—04', 0, 0, 68, 760, 82, { font: 'Arial Black', weight: 900, color: '#0c0c0c', lh: 76, spacing: -2, parent: p2Head.id, anim: { reveal: 'clipUp', trigger: 'load', ms: 740, ease: 'easeOutExpo' }, variants: { 2: { size: 36, lh: 42 } } }),
   mkText('ke-p2bk', '返回封面', '← 返回展刊封面', 0, 0, 14, 156, 42, { font: 'Courier New', weight: 700, color: '#ffffff', bg: '#0c0c0c', r: 2, align: 'center', lh: 42, parent: p2Head.id, link: 0, hoverFx: hfxSharp })
  );
  const p2Grid = mkFrame('ke-p2g', '四联档案海报网', 72, 248, 1296, 680, {
   color: 'transparent', layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 24, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 24, w: 720 }, 2: { x: 16, w: 358 } }
  });
  p2.push(p2Grid);
  for (const [code, title, bg, fg, accent] of [
   ['ARC-01', '混凝土声学展场导视', '#0c0c0c', '#ffffff', '#ff4d00'],
   ['ARC-02', '零重力字形动力学刊', '#ffffff', '#0c0c0c', '#ff4d00'],
   ['ARC-03', '机械时钟与折光装置', '#ff4d00', '#ffffff', '#0c0c0c'],
   ['ARC-04', '纯静态数字画册宣言', '#1c1c1a', '#f2f1ed', '#ff4d00']
  ]) {
   const card = mkFrame('ke-ac', '档案卡 ' + code, 0, 0, 636, 310, {
    color: bg, r: 2, stroke: 1, edge: '#0c0c0c',
    layoutMode: 'column', flow: true, flowGap: 14, flowPad: 34, flowAlign: 'between', phoneStack: true, frameFitH: true,
    parent: p2Grid.id, hoverFx: hfxSharp,
    anim: { reveal: 'clipUp', trigger: 'scroll', ms: 700, ease: 'easeOutExpo' }
   });
   p2.push(card,
    mkText('ke-ack', '档案码', code + '  //  2026', 0, 0, 12, 200, 18, { font: 'Courier New', weight: 700, color: accent, lh: 18, parent: card.id }),
    mkText('ke-act', '档案标题', title, 0, 0, 32, 520, 48, { weight: 700, color: fg, lh: 42, parent: card.id, layoutFill: true }),
    mkText('ke-acb', '底部索引', 'SWISS GRID · ANIME.JS · RELLAX PARALLAX', 0, 0, 11, 360, 18, { font: 'Courier New', color: fg, opacity: 72, lh: 18, parent: card.id })
   );
  }

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-kinetic-editorial-v1',
   name: 'KINETIC 09 · 先锋大字报展刊',
   siteTitle: 'KINETIC 09® — 先锋大字报建筑展刊',
   siteDescription: '瑞士网格与粗野主义先锋展刊，融合巨型大字报排版、真实建筑摄影与 Rellax 视差。',
   width: 1440,
   height: 1180,
   styles: {},
   pages: [
    { id: 'ke-page-1', name: '展刊封面', title: 'KINETIC 09® · 展刊封面', bg: '#f2f1ed', height: 1180, sizes: { 0: 1180, 1: 1480, 2: 2240 }, layers: p1 },
    { id: 'ke-page-2', name: '视觉档案', title: 'KINETIC 09® · 视觉档案', bg: '#f2f1ed', height: 980, sizes: { 0: 980, 1: 1220, 2: 1620 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 5. SHIRO · 纸上个人目录 (2 Linked Responsive Pages)
 // Grounded in MIT Innei/Shiro (4.2k★) & Paco Coursey / Rauno craft:
 // Pure 760px centered single-column reading spine on warm archival paper #faf9f5,
 // ZERO chunky SaaS card boxes, Kinfolk ceramic/linen photography, hairline tabular index.
 // ============================================================================
 function buildShiroPaperTemplate() {
  const hfxPaperRow = { ms: 160, hoverY: 0, hoverScale: 100, hoverBright: 98, hoverBg: '#f1efe8', hoverColor: '', hoverBorder: '', hoverShadow: false, activeY: 0, activeScale: 99, activeBright: 96 };
  const hfxPaperLink = { ms: 140, hoverY: 0, hoverScale: 100, hoverBright: 85, hoverBg: '', hoverColor: '#1c1b19', hoverBorder: '', hoverShadow: false, activeY: 0, activeScale: 99, activeBright: 80 };

  function makeShiroSpine(activeIdx, extraLayers) {
   const spine = mkFrame('sh-spine', '居中窄栏纸面阅读脊', 340, 56, 760, 1140, {
    color: 'transparent',
    layoutMode: 'column', flow: true, flowGap: 26, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
    variants: { 1: { x: 48, y: 40, w: 672 }, 2: { x: 18, y: 28, w: 354, flowGap: 20 } }
   });
   const top = mkFrame('sh-top', '极简文字导航栏', 0, 0, 760, 32, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 0, flowAlign: 'between', phoneStack: false, frameFitH: true,
    parent: spine.id, layoutFill: true
   });
   const brand = mkText('sh-brand', '纸上标志', 'Shiro · 白纸纪事', 0, 0, 16, 170, 28, {
    font: 'Georgia', weight: 700, color: '#1c1b19', lh: 28, parent: top.id, link: 0,
    variants: { 2: { w: 142, size: 15 } }
   });
   const navLinks = mkFrame('sh-nlinks', '右侧轻导航', 0, 0, 160, 28, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 20, flowPad: 0, flowAlign: 'end', phoneStack: false, frameFitH: true, parent: top.id,
    variants: { 2: { w: 132, flowGap: 12 } }
   });
   const nl0 = mkText('sh-nl0', '目录链接', '目录', 0, 0, 14, 42, 26, { weight: activeIdx === 0 ? 700 : 400, color: activeIdx === 0 ? '#1c1b19' : '#78746a', align: 'right', lh: 26, parent: navLinks.id, link: 0, hoverFx: hfxPaperLink, variants: { 2: { w: 36, size: 13 } } });
   const nl1 = mkText('sh-nl1', '手记链接', '手记与作品', 0, 0, 14, 78, 26, { weight: activeIdx === 1 ? 700 : 400, color: activeIdx === 1 ? '#1c1b19' : '#78746a', align: 'right', lh: 26, parent: navLinks.id, link: 1, hoverFx: hfxPaperLink, variants: { 2: { w: 74, size: 13 } } });
   return { spine, layers: [spine, top, brand, navLinks, nl0, nl1, ...extraLayers(spine)] };
  }

  // === Page 1: 纸上目录 ===
  const p1 = makeShiroSpine(0, spine => {
   const arr = [];
   const intro = mkFrame('sh-intro', '安静自述区', 0, 0, 760, 126, {
    color: 'transparent', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 8, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: spine.id, layoutFill: true, anim: { reveal: 'fadeUp', trigger: 'load', ms: 680, ease: 'easeOutExpo' }
   });
   arr.push(intro,
    mkText('sh-h1', '作者名题', '林白 — 独立设计师、摄影与慢网页作者。', 0, 0, 30, 720, 44, {
     font: 'Georgia', weight: 700, color: '#1c1b19', lh: 42, spacing: -0.5, parent: intro.id, layoutFill: true,
     variants: { 2: { size: 24, lh: 34 } }
    }),
    mkText('sh-bio', '自述正文', '相信网页可以像一本安静的纸质书：少一点浮夸装饰与弹窗，把注意力留给文字、器物光影与经得起时间检验的目录结构。', 0, 0, 15, 680, 52, {
     color: '#5c5850', lh: 26, parent: intro.id, layoutFill: true
    })
   );

   // Real Kinfolk / Muji Ceramic & Linen Notebook Photograph
   const fig = mkFrame('sh-fig', '静物摄影图版', 0, 0, 760, 392, {
    color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: spine.id, layoutFill: true, anim: { reveal: 'fadeUp', trigger: 'load', ms: 720, delay: 100, ease: 'easeOutExpo' }
   });
   arr.push(fig,
    mkImg('sh-img', '白陶与亚麻笔记本晨光摄影', 'paper-still-life', 0, 0, 760, 360, { r: 6, parent: fig.id, layoutFill: true, lightbox: true, variants: { 2: { h: 204 } } }),
    mkText('sh-cap', '摄影图注', '晨光、手造白陶与空白亚麻笔记 · 东京代官山工作室，2026 年冬', 0, 0, 12, 540, 20, { font: 'Georgia', italic: true, color: '#8f8b81', lh: 20, parent: fig.id, layoutFill: true })
   );

   // Hairline Tabular Selected Index (ZERO chunky card boxes!)
   const secHead = mkFrame('sh-sh', '精选目录栏头', 0, 0, 760, 26, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'between', phoneStack: false, frameFitH: true,
    parent: spine.id, layoutFill: true
   });
   arr.push(secHead,
    mkText('sh-sht', '栏目标题', '精选作品与目录  /  SELECTED INDEX', 0, 0, 12, 280, 20, { font: 'Courier New', weight: 700, spacing: 0.9, color: '#8f8b81', lh: 20, parent: secHead.id, variants: { 2: { w: 236, size: 11, spacing: 0.3 } } }),
    mkText('sh-shc', '条目数', '04 ENTRIES', 0, 0, 12, 100, 20, { font: 'Courier New', color: '#a8a398', align: 'right', lh: 20, parent: secHead.id, variants: { 2: { w: 82, size: 11 } } })
   );

   const table = mkFrame('sh-tbl', '细线目录列表', 0, 0, 760, 272, {
    color: 'transparent', layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: spine.id, layoutFill: true
   });
   arr.push(table);

   const rows = [
    ['器物与光 · 2026 静物画册', '摄影与装帧', '2026  ↗', 60],
    ['纸上慢网页设计手记', '文章与排版', '2026  ↗', 120],
    ['京都独立书店导览地图', '信息设计', '2025  ↗', 180],
    ['无声时钟 · 桌面极简小工具', '交互实验', '2025  ↗', 240]
   ];
   for (let i = 0; i < rows.length; i++) {
    const [title, cat, yr, dly] = rows[i];
    arr.push(mkRect('sh-r' + i, '细线 ' + i, 0, 0, 760, 1, { color: '#e6e3da', parent: table.id, layoutFill: true }));
    const item = mkFrame('sh-row' + i, '目录条目 · ' + title.slice(0, 6), 0, 0, 760, 62, {
     color: 'transparent', r: 4,
     layoutMode: 'row', flow: true, flowGap: 14, flowPad: 14, flowAlign: 'between', phoneStack: true, frameFitH: true,
     parent: table.id, layoutFill: true, link: 1, hoverFx: hfxPaperRow,
     anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 560, delay: dly, ease: 'easeOutExpo' }
    });
    arr.push(item,
     mkText('sh-rt' + i, '标题', title, 0, 0, 16, 360, 26, { weight: 600, color: '#1c1b19', lh: 26, parent: item.id }),
     mkText('sh-rc' + i, '分类', cat, 0, 0, 13, 140, 24, { color: '#78746a', align: 'center', lh: 24, parent: item.id, variants: { 2: { align: 'left' } } }),
     mkText('sh-ry' + i, '年份', yr, 0, 0, 12, 84, 24, { font: 'Courier New', color: '#8f8b81', align: 'right', lh: 24, parent: item.id, variants: { 2: { align: 'left' } } })
    );
   }
   arr.push(mkRect('sh-rend', '底部细线', 0, 0, 760, 1, { color: '#e6e3da', parent: table.id, layoutFill: true }));

   // Quiet Footer
   const foot = mkFrame('sh-ft', '纸面页脚', 0, 0, 760, 30, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 4, flowAlign: 'between', phoneStack: true, frameFitH: true,
    parent: spine.id, layoutFill: true
   });
   arr.push(foot,
    mkText('sh-f1', '版权', '© 2026 Shiro · 白纸纪事', 0, 0, 12, 220, 20, { font: 'Georgia', color: '#8f8b81', lh: 20, parent: foot.id }),
    mkText('sh-f2', '通讯', 'RSS  ·  EMAIL  ·  阅读最新手记 →', 0, 0, 12, 240, 20, { font: 'Courier New', color: '#5c5850', align: 'right', lh: 20, parent: foot.id, link: 1, variants: { 2: { align: 'left' } } })
   );
   return arr;
  }).layers;

  // === Page 2: 手记与作品 ===
  const p2 = makeShiroSpine(1, spine => [
   mkText('sh-p2bk', '返回目录', '← 返回纸上目录', 0, 0, 13, 140, 24, { color: '#78746a', lh: 24, parent: spine.id, link: 0, hoverFx: hfxPaperLink }),
   mkText('sh-p2h1', '文章标题', '纸上慢网页：把留白与呼吸还给个人主页', 0, 0, 32, 720, 46, { font: 'Georgia', weight: 700, color: '#1c1b19', lh: 44, parent: spine.id, layoutFill: true, anim: { reveal: 'fadeUp', trigger: 'load', ms: 640 }, variants: { 2: { size: 24, lh: 34 } } }),
   mkText('sh-p2meta', '文章日期', '2026 年 12 月  ·  阅读约 3 分钟  ·  静物与数字排版', 0, 0, 12, 420, 20, { font: 'Courier New', color: '#8f8b81', lh: 20, parent: spine.id, layoutFill: true }),
   mkImg('sh-p2img', '文章题图', 'paper-still-life', 0, 0, 760, 340, { r: 6, parent: spine.id, layoutFill: true, variants: { 2: { h: 204 } } }),
   mkText('sh-p2b1', '正文第一段', '多数个人网站之所以让人疲惫，是因为它们模仿了推销软件的落地页：巨大的渐变卡片、闪烁的徽章、一排排等待点击的框格。而真正耐看的独立主页，往往只有一条安静的阅读脊、几行克制的目录，以及一张经得起凝视的照片。', 0, 0, 16, 720, 92, { color: '#33312d', lh: 30, parent: spine.id, layoutFill: true }),
   mkText('sh-p2b2', '正文第二段', '在 Webcraft 中，这整张页面仅由一个居中纵排容器、几条 1px 细线与原生图文构成——不依赖任何外部框架，导出后双击 HTML 即可长期离线保存。', 0, 0, 16, 720, 64, { color: '#5c5850', lh: 30, parent: spine.id, layoutFill: true })
  ]).layers;

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-shiro-paper-v1',
   name: 'SHIRO · 纸上个人目录',
   siteTitle: 'Shiro · 白纸纪事 — 极简纸张个人目录',
   siteDescription: '参考 MIT 开源 Innei/Shiro 与极简目录流打造的居中单栏纸面个人网站，零冗余卡片。',
   width: 1440,
   height: 1180,
   styles: {},
   pages: [
    { id: 'sh-page-1', name: '纸上目录', title: 'Shiro · 白纸纪事', bg: '#faf9f5', height: 1180, sizes: { 0: 1180, 1: 1240, 2: 1480 }, layers: p1 },
    { id: 'sh-page-2', name: '手记与作品', title: '纸上慢网页 · Shiro', bg: '#faf9f5', height: 1020, sizes: { 0: 1020, 1: 1080, 2: 1260 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 6. CARGO · 全幅平面画报 (High-Fashion Flat Graphic Editorial, Cargo.site inspired)
 // Full-bleed 1440x860 hero with scroll-zoom, pinned Swiss corner nav,
 // infinite black editorial marquee ticker, asymmetric museum plates + Lightbox,
 // followingDot studio cursor.
 // ============================================================================
 function buildCargoLookbookTemplate() {
  const hfxNav = { ms: 150, hoverY: 0, hoverScale: 100, hoverBright: 112, hoverBg: '', hoverColor: '#e03a26', hoverBorder: '', hoverShadow: false, activeY: 0, activeScale: 98, activeBright: 95 };
  const hfxRow = { ms: 180, hoverY: -2, hoverScale: 100, hoverBright: 100, hoverBg: '#eeede7', hoverColor: '#e03a26', hoverBorder: '', hoverShadow: false, activeY: 0, activeScale: 99, activeBright: 98 };

  const p1 = [];
  // 1. Full-Bleed Editorial Hero Plate (Edge-to-Edge 1440 x 860 with Scroll ZoomOut!)
  const heroPhoto = mkImg('cg-hero', '全幅建筑光影主视觉', 'editorial-arch', 0, 0, 1440, 860, {
   r: 0, fit: 'cover', focus: 50, focusY: 46,
   anim: { scrollFx: 'zoomOut' },
   variants: { 1: { w: 768, h: 640 }, 2: { w: 390, h: 540 } }
  });
  const heroScrim = mkRect('cg-scrim', '首屏底部压暗遮罩', 0, 440, 1440, 420, {
   color: 'transparent', r: 0,
   paints: [linBg('#0d0d0f', '#0d0d0f', 180, [])].map(g => ({ ...g, startAlpha: 0, endAlpha: 56 })),
   variants: { 1: { y: 300, w: 768, h: 340 }, 2: { y: 240, w: 390, h: 300 } }
  });
  p1.push(heroPhoto, heroScrim);

  // Subordinated Pinned Swiss Corner Navigation (Sticky Top with crisp frosted readability over both photo & paper!)
  const topBar = mkFrame('cg-nav', '极简吸顶角标导航', 0, 0, 1440, 58, {
   color: 'transparent', sticky: 'top', stickyTop: 0,
   paints: [
    { type: 'fill', target: 'shape', enabled: true, mode: 'normal', alpha: 62, color: '#111111', endColor: '#111111', angle: 180, radius: 0, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' },
    { type: 'backdrop', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: '#ffffff', endColor: '#ffffff', angle: 180, radius: 10, saturate: 120, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }
   ],
   layoutMode: 'row', flow: true, flowGap: 24, flowPad: 18, flowAlign: 'between', phoneStack: false, frameFitH: false,
   variants: { 1: { w: 768, flowPad: 14 }, 2: { w: 390, flowPad: 12, h: 48 } }
  });
  const brandMark = mkText('cg-brand', '画报徽标', 'ATELIER VERA ®', 0, 0, 13, 180, 20, {
   font: 'Courier New', weight: 700, spacing: 1.6, color: '#ffffff', lh: 20, parent: topBar.id,
   shadow: true, dx: 0, dy: 1, blur: 6, ink: '#000000'
  });
  const navLinks = mkFrame('cg-nlinks', '右侧角标目录', 0, 0, 340, 22, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 26, flowPad: 0, flowAlign: 'end', phoneStack: false, frameFitH: true,
   parent: topBar.id, variants: { 2: { w: 196, flowGap: 12 } }
  });
  const navPlates = mkText('cg-nl1', '导航 · 画幅', '[01 PLATES]', 0, 0, 12, 92, 20, {
   font: 'Courier New', weight: 700, spacing: 0.8, color: '#ffffff', lh: 20, parent: navLinks.id, hoverFx: hfxNav,
   shadow: true, dx: 0, dy: 1, blur: 6, ink: '#000000'
  });
  const navIndex = mkText('cg-nl2', '导航 · 目录', '[02 INDEX]', 0, 0, 12, 86, 20, {
   font: 'Courier New', weight: 700, spacing: 0.8, color: '#ffffff', lh: 20, parent: navLinks.id, hoverFx: hfxNav,
   shadow: true, dx: 0, dy: 1, blur: 6, ink: '#000000'
  });
  const navAbout = mkText('cg-nl3', '导航 · 展览详录', 'NOTES ↗', 0, 0, 12, 68, 20, {
   font: 'Courier New', weight: 700, spacing: 0.8, color: '#ffffff', lh: 20, parent: navLinks.id, link: 1, hoverFx: hfxNav,
   shadow: true, dx: 0, dy: 1, blur: 6, ink: '#000000'
  });
  p1.push(topBar, brandMark, navLinks, navPlates, navIndex, navAbout);

  // Oversized Swiss Editorial Display Headline over Full-Bleed Hero
  const heroTitle = mkText('cg-h1', '首屏超大平面标题', 'SPATIAL\nARCHIVE 04', 64, 578, 92, 920, 194, {
   font: 'Arial Black', weight: 900, spacing: -3.2, color: '#ffffff', lh: 94,
   anim: { reveal: 'clipUp', trigger: 'load', ms: 780, ease: 'easeOutExpo', scrollFx: 'driftLeft' },
   variants: { 1: { x: 32, y: 420, size: 64, lh: 66, w: 660, h: 140 }, 2: { x: 18, y: 356, size: 42, lh: 44, w: 354, h: 96 } }
  });
  const heroSub = mkText('cg-sub', '首屏角注坐标', 'GRAPHIC DIRECTION · SPATIAL OBJECTS · PRINT MONOGRAPHS\nSHANGHAI / ZURICH  —  EDITION 2026', 68, 788, 12, 560, 42, {
   font: 'Courier New', weight: 600, spacing: 1.1, color: '#e7e5e0', lh: 20,
   anim: { reveal: 'fadeUp', trigger: 'load', ms: 620, delay: 140 },
   variants: { 1: { x: 32, y: 574, w: 500 }, 2: { x: 18, y: 468, w: 354, size: 11, lh: 18 } }
  });
  const heroScrollCue = mkText('cg-cue', '下滑提示角标', '[ SCROLL TO EXPLORE ↓ ]', 1148, 804, 12, 228, 22, {
   font: 'Courier New', weight: 700, spacing: 1.0, color: '#ffffff', align: 'right', lh: 22,
   anim: { loop: 'float', loopSec: 4 },
   variants: { 1: { x: 520, y: 586, w: 216 }, 2: { x: 18, y: 512, w: 210, align: 'left' } }
  });
  p1.push(heroTitle, heroSub, heroScrollCue);

  // 2. Stark Black Infinite Editorial Marquee Ribbon (Cargo / Fashion Ticker Tape!)
  const mqBar = mkFrame('cg-mqbar', '平面无限跑马灯横带', 0, 860, 1440, 50, {
   color: '#111111', r: 0,
   variants: { 1: { y: 640, w: 768 }, 2: { y: 540, w: 390, h: 42 } }
  });
  const mqText = mkText('cg-mqt', '画报循环跑马文字', 'ATELIER VERA   ✦   ISSUE 04 : ARCHITECTURE & PRINT   ✦   NEW MONOGRAPH AVAILABLE   ✦   SHANGHAI · ZURICH   ✦   OPEN FOR 2026 COMMISSIONS   ✦   ', 0, 860, 13, 1440, 50, {
   font: 'Courier New', weight: 700, spacing: 2.0, color: '#f6f5f1', lh: 50, marquee: 'left', marqueeSpeed: 22, marqueePause: true,
   variants: { 1: { y: 640, w: 768 }, 2: { y: 540, w: 390, h: 42, lh: 42, size: 11 } }
  });
  p1.push(mqBar, mqText);

  // 3. Asymmetric Flat Editorial Spread (NO bulky SaaS boxes — pure print typography & full-bleed plates!)
  const spread = mkFrame('cg-spread', '非对称画报展区', 64, 984, 1312, 580, {
   color: 'transparent',
   layoutMode: 'row', flow: true, flowGap: 56, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, y: 744, w: 712, flowGap: 28 }, 2: { x: 16, y: 620, w: 358, flowGap: 24 } }
  });
  const plateCol = mkFrame('cg-pcol', '主作品图版列', 0, 0, 770, 560, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: spread.id, layoutFill: true
  });
  const plateImg = mkImg('cg-pimg', '静物陶瓷画报图版', 'paper-still-life', 0, 0, 770, 496, {
   r: 0, fit: 'cover', parent: plateCol.id, layoutFill: true, lightbox: true,
   anim: { reveal: 'clipUp', trigger: 'scroll', ms: 760, ease: 'easeOutExpo' },
   variants: { 1: { h: 340 }, 2: { h: 248 } }
  });
  const plateCap = mkText('cg-pcap', '图版角注', 'PLATE 01  —  VESSEL & ALABASTER STUDY  (CLICK IMAGE FOR FULL-SCREEN LIGHTBOX)', 0, 0, 11, 640, 20, {
   font: 'Courier New', weight: 600, spacing: 0.8, color: '#6b6861', lh: 20, parent: plateCol.id, layoutFill: true
  });
  const essayCol = mkFrame('cg-ecol', '右侧平面宣言列', 0, 0, 480, 520, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 18, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: spread.id
  });
  p1.push(spread, plateCol, plateImg, plateCap, essayCol,
   mkText('cg-num', '朱红大编号', '01', 0, 0, 68, 120, 68, { font: 'Arial Black', weight: 900, color: '#e03a26', lh: 68, spacing: -2, parent: essayCol.id, anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 580 } }),
   mkText('cg-eh2', '宣言主标题', '以杂志跨页的节奏，\n排布每一件实体作品。', 0, 0, 30, 440, 86, { font: 'Georgia', weight: 700, color: '#111111', lh: 42, parent: essayCol.id, layoutFill: true, variants: { 2: { size: 24, lh: 34 } } }),
   mkText('cg-ebody', '宣言正文', '抛弃圆角卡片堆砌与套壳模板感。ATELIER VERA 使用全幅摄影、高对比瑞士平面网格与克制的滚动动效，让访客第一眼只看见你的作品与视觉秩序。', 0, 0, 15, 440, 108, { color: '#45433e', lh: 27, parent: essayCol.id, layoutFill: true }),
   mkRect('cg-erule', '朱红短尺', 0, 0, 48, 3, { color: '#e03a26', parent: essayCol.id }),
   mkText('cg-ebtn', '阅读详录按钮', 'READ EXHIBITION ESSAY  ↗', 0, 0, 12, 232, 42, {
    font: 'Courier New', weight: 700, spacing: 1.0, color: '#f6f5f1', bg: '#111111', r: 0, align: 'center', lh: 42,
    parent: essayCol.id, link: 1, hoverFx: { ms: 160, hoverY: -2, hoverScale: 100, hoverBright: 100, hoverBg: '#e03a26', hoverColor: '#ffffff', hoverBorder: '', hoverShadow: false, activeY: 0, activeScale: 98, activeBright: 95 }
   })
  );

  // 4. Flat Hairline Exhibition Index Table
  const idxWrap = mkFrame('cg-idx', '平面极简作品索引', 64, 1624, 1312, 360, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 28, y: 1280, w: 712 }, 2: { x: 16, y: 1260, w: 358 } }
  });
  p1.push(idxWrap,
   mkText('cg-idxh', '索引栏标', '02  //  SELECTED ARCHIVE INDEX  (2024 — 2026)', 0, 0, 12, 420, 32, { font: 'Courier New', weight: 700, spacing: 1.4, color: '#111111', lh: 32, parent: idxWrap.id, layoutFill: true })
  );
  const idxRows = [
   ['01', 'CONCRETE LIGHT — 混凝土空间光影画册', 'ART DIRECTION / PRINT', '2026'],
   ['02', 'VESSEL MONOGRAPH — 器物静物摄影集', 'PHOTOGRAPHY / BOOK', '2025'],
   ['03', 'KINETIC TYPE SYSTEM — 动态平面字体展', 'IDENTITY / EXHIBITION', '2024']
  ];
  for (let i = 0; i < idxRows.length; i++) {
   const [no, title, cat, yr] = idxRows[i];
   p1.push(mkRect('cg-ir' + i, '索引细线 ' + i, 0, 0, 1312, 1, { color: '#111111', parent: idxWrap.id, layoutFill: true }));
   const row = mkFrame('cg-row' + i, '作品行 ' + no, 0, 0, 1312, 74, {
    color: 'transparent', layoutMode: 'row', flow: true, flowGap: 20, flowPad: 20, flowAlign: 'between', phoneStack: true, frameFitH: true,
    parent: idxWrap.id, layoutFill: true, link: 1, hoverFx: hfxRow,
    anim: { reveal: 'fadeUp', trigger: 'scroll', ms: 540, delay: i * 80 }
   });
   p1.push(row,
    mkText('cg-rn' + i, '编号', no, 0, 0, 13, 44, 24, { font: 'Courier New', weight: 700, color: '#e03a26', lh: 24, parent: row.id }),
    mkText('cg-rt' + i, '标题', title, 0, 0, 18, 560, 28, { weight: 700, color: '#111111', lh: 28, parent: row.id, layoutFill: true }),
    mkText('cg-rc' + i, '分类', cat, 0, 0, 12, 220, 24, { font: 'Courier New', color: '#6b6861', lh: 24, parent: row.id }),
    mkText('cg-ry' + i, '年份', yr + '  ↗', 0, 0, 12, 84, 24, { font: 'Courier New', weight: 700, color: '#111111', align: 'right', lh: 24, parent: row.id, variants: { 2: { align: 'left' } } })
   );
  }
  p1.push(mkRect('cg-irend', '索引底线', 0, 0, 1312, 1, { color: '#111111', parent: idxWrap.id, layoutFill: true }));

  // Bind smooth in-page anchor targets on pinned Cargo nav
  navPlates.anchorTarget = spread.id;
  navIndex.anchorTarget = idxWrap.id;
  heroScrollCue.anchorTarget = spread.id;

  // Page 2: 展览详录
  const p2Wrap = mkFrame('cg-p2w', '展览详录主列', 180, 64, 1080, 960, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 26, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true,
   variants: { 1: { x: 36, y: 40, w: 696 }, 2: { x: 16, y: 24, w: 358 } }
  });
  const p2 = [
   p2Wrap,
   mkText('cg-p2bk', '返回画报首页', '←  RETURN TO ISSUE 04', 0, 0, 12, 200, 24, { font: 'Courier New', weight: 700, spacing: 1.0, color: '#e03a26', lh: 24, parent: p2Wrap.id, link: 0, hoverFx: hfxNav }),
   mkText('cg-p2h1', '展览标题', 'CONCRETE LIGHT — 空间与印物详录', 0, 0, 44, 960, 56, { font: 'Georgia', weight: 700, color: '#111111', lh: 54, parent: p2Wrap.id, layoutFill: true, variants: { 2: { size: 28, lh: 36 } } }),
   mkImg('cg-p2img', '展览主图版', 'editorial-arch', 0, 0, 1080, 460, { r: 0, parent: p2Wrap.id, layoutFill: true, lightbox: true, variants: { 2: { h: 220 } } }),
   mkText('cg-p2txt', '策展说明', '本画报受 Cargo.site 独立出版物与瑞士平面网格启发：全幅无边距首屏进入视线，配合滚动缩放沉降与无线循环标题带，让作品与文字在极简秩序中建立强烈张力。点击任意摄影图版即可呼出全屏高清灯箱。', 0, 0, 16, 860, 88, { color: '#3a3833', lh: 30, parent: p2Wrap.id, layoutFill: true })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-cargo-lookbook-v1',
   name: 'CARGO · 全幅平面画报',
   siteTitle: 'ATELIER VERA — Cargo 风格全幅平面作品集',
   siteDescription: '参考 Cargo.site 打造的高端全幅平面画报网站：全屏摄影随滚缩放、吸顶角标导航、无限跑马灯、极简跟手光点与全屏灯箱。',
   siteEffects: { cursorFx: 'followingDot' },
   width: 1440,
   height: 2060,
   styles: {},
   pages: [
    { id: 'cg-page-1', name: '全幅画报', title: 'ATELIER VERA · Issue 04', bg: '#f6f5f1', height: 2060, sizes: { 0: 2060, 1: 1860, 2: 1880 }, layers: p1 },
    { id: 'cg-page-2', name: '展览详录', title: '展览详录 · ATELIER VERA', bg: '#f6f5f1', height: 960, sizes: { 0: 960, 1: 980, 2: 1080 }, layers: p2 }
   ]
  };
 }

 // Shared helper for inline CSS-kit embeds & paint layers
 const mkEmbed = (idKey, name, x, y, w, h, html, opts = {}) => ({
  id: uid(idKey), kind: 'embed', name, x, y, w, h, r: opts.r ?? 0, opacity: opts.opacity ?? 100, rotation: 0,
  color: 'transparent', head: '', html, css: opts.css || '', js: '', inlineKit: true, ...opts
 });
 const fillCoat = (color, alpha = 78) => ({ type: 'fill', target: 'shape', enabled: true, mode: 'normal', alpha, color, endColor: color, angle: 180, radius: 0, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });
 const blurCoat = (radius = 14, saturate = 145) => ({ type: 'backdrop', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: '#ffffff', endColor: '#ffffff', angle: 180, radius, saturate, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });
 const innerRim = (color = '#ffffff', y = 1, radius = 2, alpha = 34) => ({ type: 'inner', target: 'shape', enabled: true, mode: 'normal', alpha, color, endColor: color, angle: 180, radius, x: 0, y, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });
 const glowCoat = (color = '#38f2ff', radius = 16, alpha = 28) => ({ type: 'glow', target: 'shape', enabled: true, mode: 'normal', alpha, color, endColor: color, angle: 180, radius, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' });

 // ============================================================================
 // 7. AURORA NOIR · 暗黑极光玻璃志 (Faithful to SpaceHey #106466 "Aero Dark"!)
 // Pure Native Webcraft — NO Retro OS CSS!
 // Pitch-black starry night sky + dramatic right-edge emerald/cobalt aurora sweep,
 // smoked obsidian charcoal glass panels with crisp silver-white translucent rims,
 // Vista-style two-tone silver-black glossy header bars, pure white text + subtle
 // sky-aqua & aurora-green accents, packed with refined personal-web micro-widgets!
 // ============================================================================
 function buildAuroraNoirTemplate() {
  // Authentic SpaceHey #106466 smoked obsidian glass (NO neon cyan borders!)
  const smokedGlass = [
   fillCoat('#0d0f13', 76),
   blurCoat(16, 128),
   innerRim('#ffffff', 1, 2, 26),
   shd(12, 32, 54, '#000000')
  ];
  // Authentic Vista / Aero Dark two-tone glossy silver-to-black metallic title bar
  const glossyBar = [
   linBg('#586069', '#12151a', 180, [
    { at: 46, color: '#2b3036', alpha: 92 },
    { at: 50, color: '#090b0e', alpha: 96 },
    { at: 88, color: '#181c22', alpha: 92 }
   ]),
   innerRim('#ffffff', 1, 1, 44)
  ];
  const hfxGlass = { ms: 160, hoverY: -1, hoverScale: 101, hoverBright: 112, hoverBg: '', hoverColor: '#52d6ff', hoverBorder: '#a8b3bf', hoverShadow: false, activeY: 1, activeScale: 99, activeBright: 95 };

  const mkAeroDarkHeader = (idKey, label, rightTag, parentId, w) => {
   const bar = mkFrame(idKey, label + ' 光泽标题条', 0, 0, w, 30, {
    color: 'transparent', r: 9, stroke: 1, edge: '#6d7680', paints: glossyBar,
    layoutMode: 'row', flow: true, flowGap: 8, flowPad: 11, flowAlign: 'between', phoneStack: false, frameFitH: false,
    parent: parentId, layoutFill: true
   });
   const res = [
    bar,
    mkText(idKey + '-t', '标题', label, 0, 0, 12, Math.max(120, w - 172), 18, { weight: 700, color: '#f3f5f8', lh: 18, parent: bar.id })
   ];
   if (rightTag) {
    res.push(mkText(idKey + '-r', '副标', rightTag, 0, 0, 11, 136, 18, { font: 'Courier New', color: '#52d6ff', align: 'right', lh: 18, parent: bar.id }));
   }
   return res;
  };

  const p1 = [];
  // Pitch-black starry night sky with dramatic emerald/cobalt aurora sweep along right edge!
  p1.push(mkImg('an-wall', '星海黑曜石极光壁纸', 'aero-dark-wall', 0, 0, 1440, 1020, {
   fit: 'cover', locked: true,
   variants: { 1: { w: 768, h: 1860 }, 2: { w: 390, h: 2240 } }
  }));

  // 1. Full-Width Vista Glossy Black-Silver Top Navigation Bar (sticky!)
  const nav = mkFrame('an-nav', '暗黑极光光泽顶栏', 0, 0, 1440, 46, {
   color: 'transparent', r: 0, stroke: 1, edge: '#5a626b', sticky: 'top', stickyTop: 0,
   paints: [
    linBg('#4b525a', '#0c0e12', 180, [
     { at: 46, color: '#24292e', alpha: 90 },
     { at: 50, color: '#07080a', alpha: 94 },
     { at: 90, color: '#14171c', alpha: 90 }
    ]),
    blurCoat(14, 130),
    innerRim('#ffffff', 1, 1, 38),
    shd(6, 20, 48, '#000000')
   ],
   layoutMode: 'row', flow: true, flowGap: 18, flowPad: 22, flowAlign: 'between', phoneStack: false, frameFitH: false,
   variants: { 1: { w: 768, flowPad: 14 }, 2: { w: 390, flowPad: 10 } }
  });
  const navLinks = mkFrame('an-nlinks', '顶栏导航链接', 0, 0, 520, 26, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 14, flowPad: 0, flowAlign: 'center', phoneStack: false, frameFitH: true, parent: nav.id,
   variants: { 2: { hidden: true } }
  });
  const mkNavIt = (txt, active, link) => mkText('an-nl', '导航 · ' + txt, txt, 0, 0, 12.5, 68, 24, {
   weight: active ? 700 : 500, color: active ? '#52d6ff' : '#e5e9ef', align: 'center', lh: 24, parent: navLinks.id,
   ...(link != null ? { link } : {}), hoverFx: hfxGlass
  });
  p1.push(
   nav,
   mkText('an-brand', '站点标识', '◈  aero.dark  /  nocturne', 0, 0, 15, 224, 24, { weight: 700, spacing: 0.4, color: '#ffffff', lh: 24, parent: nav.id, link: 0 }),
   navLinks,
   mkNavIt('Home', true, 0), mkNavIt('Journal', false, 1), mkNavIt('Archive', false, 1), mkNavIt('Music', false, 1), mkNavIt('Friends', false, 1), mkNavIt('Guestbook', false, 1),
   mkText('an-nstat', '在线状态胶囊', '●  ONLINE  ·  ARCHIVE ↗', 0, 0, 11.5, 168, 26, {
    font: 'Courier New', weight: 700, color: '#4ade80', bg: '#090c10', stroke: 1, edge: '#5a636e', r: 999, align: 'center', lh: 26, parent: nav.id, link: 1, hoverFx: hfxGlass
   })
  );

  // ============================================================================
  // LEFT COLUMN (x: 132, w: 396) — Authentic SpaceHey Aero Dark Profile Rail!
  // ============================================================================
  // Card L1: Profile Identity Smoked-Glass Card
  const profWin = mkFrame('an-prof', '暗黑极光站长名片卡', 132, 66, 396, 250, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 12, flowPad: 16, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 66, w: 354, h: 250 }, 2: { x: 12, y: 62, w: 366, h: 250 } }
  });
  const profTop = mkFrame('an-ptop', '头像与档案行', 0, 0, 364, 116, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 14, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: profWin.id, layoutFill: true
  });
  const profMeta = mkFrame('an-pmeta', '档案文字列', 0, 0, 234, 112, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 5, flowPad: 2, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: profTop.id, layoutFill: true
  });
  p1.push(
   profWin,
   mkText('an-uname', '站长昵称', 'Nocturne', 0, 0, 22, 364, 28, { weight: 700, color: '#ffffff', lh: 28, parent: profWin.id, layoutFill: true }),
   profTop,
   mkImg('an-ava', '玻璃球头像', 'aurora-avatar', 0, 0, 112, 112, {
    r: 10, stroke: 2, edge: '#9aa4b0', parent: profTop.id, lightbox: true,
    paints: [shd(6, 16, 48, '#000000')]
   }),
   profMeta,
   mkText('an-bio1', '签名状态', '“在深黑星海与极光玻璃之间，搭一间安静的个人数字档案室。”', 0, 0, 12, 230, 40, { color: '#e2e6ec', lh: 19, parent: profMeta.id, layoutFill: true }),
   mkText('an-onl', '在线闪烁标记', '●  ONLINE NOW  ·  KYOTO', 0, 0, 11.5, 220, 18, { font: 'Courier New', weight: 700, color: '#4ade80', lh: 18, parent: profMeta.id }),
   mkText('an-mood', '当前心情', 'Mood: ✦ calm & glassy (2009)', 0, 0, 11.5, 220, 18, { color: '#b4bec9', lh: 18, parent: profMeta.id }),
   mkText('an-vmy', '快捷入口', 'View my:  Blog  |  Portfolio  |  Music', 0, 0, 11.5, 220, 18, { weight: 600, color: '#52d6ff', lh: 18, parent: profMeta.id, link: 1 }),
   mkRect('an-psep', '银色分割线', 0, 0, 364, 1, { color: '#394048', parent: profWin.id, layoutFill: true }),
   mkText('an-pfoot', '名片脚注', 'Last Login: 2026.12.26  ·  Pure Native Webcraft Glass  ·  No Retro OS CSS', 0, 0, 11, 364, 18, { color: '#8f9aa6', lh: 18, parent: profWin.id, layoutFill: true })
  );

  // Card L2: Contacting / Quick Actions Smoked-Glass Card (SpaceHey signature 2x3 action grid!)
  const actWin = mkFrame('an-act', '快捷互动面板', 132, 332, 396, 164, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 394, y: 66, w: 354, h: 250 }, 2: { x: 12, y: 328, w: 366, h: 168 } }
  });
  const actGrid = mkFrame('an-ag', '快捷操作双列网', 0, 0, 396, 132, {
   color: 'transparent', layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 8, flowPad: 12, flowAlign: 'start', phoneStack: false, frameFitH: false,
   parent: actWin.id, layoutFill: true
  });
  p1.push(actWin, ...mkAeroDarkHeader('an-ah', 'Contacting Nocturne', 'QUICK LINKS', actWin.id, 396), actGrid);
  const actLinks = [
   ['✉  Send Message', '#52d6ff'], ['★  Add to Favorites', '#4ade80'],
   ['◈  Open Portfolio', '#52d6ff'], ['♪  Listen Synth', '#4ade80'],
   ['⌘  Web Ring Links', '#52d6ff'], ['✎  Sign Guestbook', '#4ade80']
  ];
  for (let i = 0; i < actLinks.length; i++) {
   p1.push(mkText('an-al' + i, '操作项 ' + (i + 1), actLinks[i][0], 0, 0, 12, 178, 30, {
    weight: 600, color: actLinks[i][1], bg: '#12161c', stroke: 1, edge: '#3b434d', r: 6, align: 'center', lh: 30,
    parent: actGrid.id, link: 1, hoverFx: hfxGlass
   }));
  }

  // Card L3: Interests & Setup Glass Table (Classic SpaceHey Aero Dark 2-column specs!)
  const intWin = mkFrame('an-int', '兴趣与设备档案表', 132, 512, 396, 304, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 332, w: 354, h: 304 }, 2: { x: 12, y: 512, w: 366, h: 312 } }
  });
  const intBody = mkFrame('an-ib', '兴趣列表主体', 0, 0, 396, 272, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 8, flowPad: 12, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: intWin.id, layoutFill: true
  });
  p1.push(intWin, ...mkAeroDarkHeader('an-ih', "Nocturne's Interests", 'PROFILE', intWin.id, 396), intBody);
  const intRows = [
   ['General', 'Frutiger Aero、暗夜玻璃拟物、独立个人站、光学静物与黑胶收藏'],
   ['Music', 'Ambient Techno、千禧年电子、Shoegaze、深夜合成器现场'],
   ['Visuals', '深黑星海、翡翠极光折射、低饱和银灰描边与通透磨砂层次'],
   ['Tools', 'Webcraft 离线创作、模拟合成器、胶片扫描仪与开源字库']
  ];
  for (let i = 0; i < intRows.length; i++) {
   const r = mkFrame('an-ir' + i, '兴趣行 ' + i, 0, 0, 372, 56, {
    color: 'transparent', r: 6, stroke: 1, edge: '#343b44', paints: [fillCoat('#0a0c10', 68)],
    layoutMode: 'row', flow: true, flowGap: 10, flowPad: 8, flowAlign: 'start', phoneStack: false, frameFitH: false,
    parent: intBody.id, layoutFill: true
   });
   p1.push(
    r,
    mkText('an-ik' + i, '分类', intRows[i][0], 0, 0, 11.5, 68, 38, { weight: 700, color: i % 2 === 0 ? '#52d6ff' : '#4ade80', lh: 19, parent: r.id }),
    mkText('an-iv' + i, '详情', intRows[i][1], 0, 0, 11.5, 274, 38, { color: '#dce1e8', lh: 19, parent: r.id, layoutFill: true })
   );
  }

  // Card L4: Site URL & 88x31 Pixel Button Box
  const urlWin = mkFrame('an-url', '站点互链与 88x31 徽章', 132, 832, 396, 148, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 394, y: 332, w: 354, h: 304 }, 2: { x: 12, y: 1990, w: 366, h: 162 } }
  });
  const urlBody = mkFrame('an-ub', '互链内容区', 0, 0, 396, 116, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 12, flowAlign: 'center', phoneStack: false, frameFitH: false, parent: urlWin.id, layoutFill: true
  });
  const stRow = mkFrame('an-strow', '88x31 徽章排', 0, 0, 368, 34, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'center', phoneStack: false, frameFitH: true, parent: urlBody.id, layoutFill: true
  });
  p1.push(
   urlWin, ...mkAeroDarkHeader('an-uh', 'Site URL & 88×31 Ring', 'LINK BACK', urlWin.id, 396), urlBody, stRow,
   mkImg('an-st1', 'Aurora 徽章', 'stamp-aurora', 0, 0, 88, 31, { fit: 'contain', parent: stRow.id }),
   mkImg('an-st2', 'Navi 徽章', 'stamp-navi', 0, 0, 88, 31, { fit: 'contain', parent: stRow.id }),
   mkImg('an-st3', '98 徽章', 'stamp-98', 0, 0, 88, 31, { fit: 'contain', parent: stRow.id }),
   mkText('an-urlbox', '站点地址条', 'aurora-noir.local/nocturne   ·   HITS: 0106466', 0, 0, 11.5, 368, 28, {
    font: 'Courier New', color: '#cbd3dc', bg: '#080a0d', stroke: 1, edge: '#464f59', r: 6, align: 'center', lh: 28, parent: urlBody.id, layoutFill: true
   })
  );

  // ============================================================================
  // RIGHT COLUMN (x: 546, w: 762) — SpaceHey Aero Dark Content Portal!
  // ============================================================================
  // Card R1: Latest Blog & Works Entries
  const blogWin = mkFrame('an-blog', '最新日志索引玻璃窗', 546, 66, 762, 160, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 652, w: 728, h: 170 }, 2: { x: 12, y: 840, w: 366, h: 196 } }
  });
  const blogBody = mkFrame('an-bb', '日志条目列', 0, 0, 762, 128, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 7, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: blogWin.id, layoutFill: true
  });
  p1.push(blogWin, ...mkAeroDarkHeader('an-bh', "Nocturne's Latest Blog Entries", 'VIEW ALL ↗', blogWin.id, 762), blogBody);
  const entries = [
   '▸  [2026.12.26]  Aero Dark 通透黑曜石玻璃重构：去掉廉价青色霓虹框，回归银灰高光边  (view more)',
   '▸  [2026.12.22]  如何用星海夜空 + 右侧翡翠极光渐变衬出半透明炭黑玻璃质感  (view more)',
   '▸  [2026.12.18]  在个人网站里保留高密度小组件：名片、兴趣表、作品墙与滚轮留言板  (view more)',
   '▸  [2026.12.14]  离线静态站点导出实测：零外部 CDN、全屏灯箱与悬停换图按钮  (view more)'
  ];
  for (let i = 0; i < entries.length; i++) {
   p1.push(mkText('an-be' + i, '日志条目 ' + (i + 1), entries[i], 0, 0, 12, 730, 21, {
    color: i === 0 ? '#52d6ff' : '#dfe4ea', weight: i === 0 ? 600 : 400, lh: 21, parent: blogBody.id, layoutFill: true, link: 1, hoverFx: hfxGlass
   }));
  }

  // Card R2: Blurbs (About Me + Currently Building + Embedded Gloss Play Audio Bar!)
  const blurbWin = mkFrame('an-blurb', '自我介绍与音频玻璃窗', 546, 242, 762, 244, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 838, w: 728, h: 268 }, 2: { x: 12, y: 1052, w: 366, h: 320 } }
  });
  const blurbBody = mkFrame('an-blb', '自我介绍主体', 0, 0, 762, 212, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 16, flowAlign: 'start', phoneStack: true, frameFitH: false, parent: blurbWin.id, layoutFill: true
  });
  const audioStrip = mkFrame('an-aud', '内嵌黑曜石播放条', 0, 0, 730, 56, {
   color: 'transparent', r: 8, stroke: 1, edge: '#4d5660',
   paints: [fillCoat('#07090c', 78), innerRim('#ffffff', 1, 1, 20)],
   layoutMode: 'row', flow: true, flowGap: 14, flowPad: 9, flowAlign: 'between', phoneStack: false, frameFitH: false, parent: blurbBody.id, layoutFill: true
  });
  const audProg = mkFrame('an-ap', '音频进度区', 0, 0, 390, 36, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 6, flowPad: 2, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: audioStrip.id, layoutFill: true
  });
  const eqTrack = mkFrame('an-eqt', '进度槽', 0, 0, 370, 7, { color: '#141920', r: 999, stroke: 1, edge: '#46505a', parent: audProg.id, layoutFill: true });
  const eqFill = mkRect('an-eqf', '极光绿蓝进度', 1, 1, 248, 5, { r: 999, parent: eqTrack.id, paints: [linBg('#4ade80', '#52d6ff', 90)] });
  p1.push(
   blurbWin, ...mkAeroDarkHeader('an-blh', "Nocturne's Blurbs", 'ABOUT & AUDIO', blurbWin.id, 762), blurbBody,
   mkText('an-ab1', '关于我小标', 'About me:', 0, 0, 13, 220, 18, { weight: 700, color: '#52d6ff', lh: 18, parent: blurbBody.id }),
   mkText('an-ab2', '关于我正文', '这套暗黑极光模板忠实致敬 SpaceHey #106466「Aero Dark」：用深黑星海衬托右侧翡翠钴蓝极光，所有面板都是通透炭黑烟熏玻璃配银白高光细边与 Vista 双段金属光泽标题栏，不套用任何复古操作系统 CSS。', 0, 0, 12.5, 730, 42, { color: '#e6ebf1', lh: 21, parent: blurbBody.id, layoutFill: true }),
   mkText('an-ab3', '正在听小标', 'Now playing & experimenting:', 0, 0, 13, 280, 18, { weight: 700, color: '#4ade80', lh: 18, parent: blurbBody.id }),
   audioStrip,
   mkImg('an-play', '高光悬停换图播放钮', 'gloss-play', 0, 0, 138, 36, { r: 6, fit: 'contain', parent: audioStrip.id, link: 1, hoverSource: 'gloss-play-hover', hoverSwapFade: true }),
   audProg,
   mkText('an-atitle', '曲目名', '♪  04. Midnight Prism (Aero Dark Mix)  —  03:18 / 04:42', 0, 0, 11.5, 360, 16, { font: 'Courier New', color: '#e2e8f0', lh: 16, parent: audProg.id, layoutFill: true }),
   eqTrack, eqFill,
   mkText('an-abpm', '音质标记', 'FLAC · 48kHz', 0, 0, 11, 92, 18, { font: 'Courier New', color: '#4ade80', align: 'right', lh: 18, parent: audioStrip.id, variants: { 2: { hidden: true } } })
  );

  // Card R3: Featured Showcase / Friend Space (4 silver-beveled glossy tiles — click for Lightbox!)
  const galWin = mkFrame('an-gal', '精选展品与好友墙', 546, 502, 762, 232, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 1122, w: 728, h: 256 }, 2: { x: 12, y: 1388, w: 366, h: 320 } }
  });
  const galGrid = mkFrame('an-gg', '四格展品网格', 0, 0, 762, 198, {
   color: 'transparent', layoutMode: 'grid', gridCols: 4, flow: true, flowGap: 14, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: false,
   parent: galWin.id, layoutFill: true, variants: { 2: { gridCols: 2 } }
  });
  p1.push(galWin, ...mkAeroDarkHeader('an-gh', 'Featured Showcase & Visuals', 'CLICK LIGHTBOX ↗', galWin.id, 762), galGrid);
  const galItems = [
   ['aurora-avatar', 'Aero Orb 01', '#52d6ff', 'cover'],
   ['dark-hardware', 'Machined Knob', '#4ade80', 'cover'],
   ['editorial-arch', 'Concrete Light', '#52d6ff', 'cover'],
   ['noir-cyber-art', 'Prism Horizon', '#4ade80', 'contain']
  ];
  for (let i = 0; i < galItems.length; i++) {
   const tile = mkFrame('an-gt' + i, '展品卡 ' + (i + 1), 0, 0, 172, 166, {
    color: 'transparent', r: 8, stroke: 1, edge: '#525b65', paints: [fillCoat('#0a0d11', 72), innerRim('#ffffff', 1, 1, 20)],
    layoutMode: 'column', flow: true, flowGap: 7, flowPad: 8, flowAlign: 'center', phoneStack: false, frameFitH: false,
    parent: galGrid.id, hoverFx: hfxCard
   });
   p1.push(
    tile,
    mkText('an-gcap' + i, '展品名', galItems[i][1], 0, 0, 11.5, 152, 18, { weight: 700, color: galItems[i][2], align: 'center', lh: 18, parent: tile.id, layoutFill: true }),
    mkImg('an-gim' + i, galItems[i][1], galItems[i][0], 0, 0, 154, 122, { r: 6, fit: galItems[i][3], color: '#05080c', stroke: 1, edge: '#7c8691', parent: tile.id, layoutFill: true, lightbox: true })
   );
  }

  // Card R4: Scrollable Comments / Guestbook Glass Window (scrollBox: 'y' + subtle marquee!)
  const logWin = mkFrame('an-logw', '访客留言板滚动玻璃窗', 546, 750, 762, 230, {
   color: 'transparent', r: 12, stroke: 1, edge: '#626b75', paints: smokedGlass,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 1394, w: 728, h: 250 }, 2: { x: 12, y: 1724, w: 366, h: 250 } }
  });
  const logScroll = mkFrame('an-lscr', '留言板滚轮容器', 0, 0, 762, 166, {
   color: 'transparent', scrollBox: 'y', scrollSkin: 'slim',
   layoutMode: 'column', flow: true, flowGap: 8, flowPad: 12, flowAlign: 'start', phoneStack: true, frameFitH: false, parent: logWin.id, layoutFill: true
  });
  p1.push(logWin, ...mkAeroDarkHeader('an-lh', "Nocturne's Comments · 滚轮翻看留言 ↕", '6 COMMENTS', logWin.id, 762), logScroll);
  const anLogs = [
   ['Sora · 2026.12.26', '这一版 Aero Dark 终于对味了！炭黑烟熏玻璃配银白高光边，右侧星海翡翠极光透出来高级太多了。'],
   ['Mina · 2026.12.24', '很喜欢双段光泽金属标题栏和左侧的兴趣参数表，完美还原 2000s 末期个人空间的精致密度。'],
   ['Kiko · 2026.12.21', '上面的四格展品墙每一张都能点开高清灯箱，音频条的 PLAY 按钮悬停还会切高光形态！'],
   ['Ren · 2026.12.18', '留言板支持区域内滚轮独立滑动，就算积累几十条访客记录也不会把整页撑得乱七八糟。'],
   ['Yuki · 2026.12.14', '拿走了左下角的 88×31 像素徽章放到我自己的个人站友情链接栏啦，期待常更新！'],
   ['Zero · 2026.12.10', '纯原生 Webcraft 图层搭建、没有套用复古系统 CSS，导出离线包双击即可打开，太赞了。']
  ];
  for (let i = 0; i < anLogs.length; i++) {
   const row = mkFrame('an-lr' + i, '留言行 ' + (i + 1), 0, 0, 732, 42, {
    color: 'transparent', r: 6, stroke: 1, edge: '#343b44', paints: [fillCoat('#090b0f', 70)],
    layoutMode: 'row', flow: true, flowGap: 12, flowPad: 9, flowAlign: 'start', phoneStack: true, frameFitH: true,
    parent: logScroll.id, layoutFill: true
   });
   p1.push(
    row,
    mkText('an-ld' + i, '访客与时间', anLogs[i][0], 0, 0, 11.5, 134, 20, { font: 'Courier New', weight: 700, color: i % 2 === 0 ? '#52d6ff' : '#4ade80', lh: 20, parent: row.id }),
    mkText('an-lt' + i, '留言正文', anLogs[i][1], 0, 0, 12, 560, 20, { color: '#e2e6ec', lh: 20, parent: row.id, layoutFill: true })
   );
  }
  p1.push(mkText('an-mqline', '暗夜极光跑马灯', '✦  AERO DARK SMOKED OBSIDIAN GLASS   ·   PURE NATIVE WEBCRAFT LAYERS   ·   INSPIRED BY SPACEHEY #106466   ·   ZERO RETRO OS CSS   ', 0, 0, 11, 762, 28, {
   font: 'Courier New', color: '#9aa6b2', bg: '#080a0d', stroke: 1, edge: '#3a424b', r: 0, lh: 28,
   marquee: 'left', marqueeSpeed: 20, marqueePause: true, parent: logWin.id, layoutFill: true
  }));

  // Page 2: 暗夜档案
  const p2 = [
   mkImg('an-p2wall', '星海黑曜石壁纸', 'aero-dark-wall', 0, 0, 1440, 920, { fit: 'cover', locked: true, variants: { 1: { w: 768 }, 2: { w: 390, h: 1080 } } }),
   mkFrame('an-p2card', '档案详录烟熏玻璃卡', 140, 56, 1160, 780, {
    color: 'transparent', r: 14, stroke: 1, edge: '#6d7680', paints: smokedGlass,
    layoutMode: 'column', flow: true, flowGap: 20, flowPad: 28, flowAlign: 'start', phoneStack: true, frameFitH: true,
    variants: { 1: { x: 20, w: 728 }, 2: { x: 12, w: 366, flowPad: 18 } }
   })
  ];
  const p2c = p2[1];
  p2.push(
   mkText('an-p2bk', '返回主页', '←  RETURN TO AERO DARK HOME', 0, 0, 12, 260, 28, { font: 'Courier New', weight: 700, color: '#52d6ff', lh: 28, parent: p2c.id, link: 0, hoverFx: hfxGlass }),
   mkText('an-p2h1', '档案标题', 'AERO DARK · 黑曜石极光个人志详录', 0, 0, 32, 860, 44, { weight: 700, color: '#ffffff', lh: 44, parent: p2c.id, layoutFill: true }),
   mkImg('an-p2im1', '暗光硬件实拍', 'dark-hardware', 0, 0, 1104, 380, { r: 10, stroke: 1, edge: '#7c8691', parent: p2c.id, layoutFill: true, lightbox: true, variants: { 2: { h: 200 } } }),
   mkText('an-p2tx', '设计说明', '参考 SpaceHey #106466「Aero Dark」打造：深黑星海底图 + 右侧翡翠极光光带、烟熏黑曜石磨砂面板、银白细边高光与 Vista 双段金属标题栏，完全由 Webcraft 原生图层拼装，不依赖任何复古操作系统 CSS。', 0, 0, 14, 960, 62, { color: '#dce1e8', lh: 26, parent: p2c.id, layoutFill: true })
  );

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-aurora-noir-v1',
   name: 'AURORA NOIR · 暗黑极光玻璃志',
   siteTitle: 'Aero Dark — 黑曜石暗黑极光玻璃个人站',
   siteDescription: '忠实参考 SpaceHey #106466「Aero Dark」的纯原生暗黑极光玻璃个人站（不套复古 OS CSS）：深黑星海翡翠极光、烟熏黑曜石磨砂面板、双段金属标题栏、兴趣档案表、四格展品墙与滚动留言板。',
   siteEffects: { ambientFx: 'stars', clickFx: 'spark' },
   width: 1440,
   height: 1020,
   styles: {},
   pages: [
    { id: 'an-page-1', name: '暗黑极光主页', title: 'aero.dark · Nocturne', bg: '#040608', height: 1020, sizes: { 0: 1020, 1: 1860, 2: 2240 }, layers: p1 },
    { id: 'an-page-2', name: '暗夜档案', title: 'Archive · aero.dark', bg: '#040608', height: 920, sizes: { 0: 920, 1: 920, 2: 1080 }, layers: p2 }
   ]
  };
 }
 // ============================================================================
 // 8. NAVI ANGEL · Y2K 珍珠白硬件站 (Pure Native Webcraft — NO Retro OS CSS!)
 // Directly inspired by unicodeangel.neocities.org!
 // Dreamy pale icy-blue light-stream backdrop + sculpted pearl-white embossed
 // hardware modules with circular × buttons, 3D silver orb NAVI menu, PictoChat
 // scrollable updates bubbles, 88x31 button box, blue halftone dot-matrix & LCD stats!
 // ============================================================================
 function buildNaviAngelTemplate() {
  const pearlWinPaints = [
   linBg('#ffffff', '#eaf2fa', 180, [{ at: 45, color: '#f7fafd', alpha: 96 }, { at: 96, color: '#e6eff8', alpha: 95 }]),
   innerRim('#ffffff', 2, 3, 95),
   shd(10, 26, 16, '#5c83ad')
  ];
  const pearlHeadPaints = [
   linBg('#f7fbff', '#dfeaf5', 180, [{ at: 48, color: '#edf4fb', alpha: 100 }, { at: 52, color: '#dbe7f4', alpha: 100 }]),
   innerRim('#ffffff', 1, 1, 90)
  ];
  const hfxNavi = { ms: 160, hoverY: -1, hoverScale: 102, hoverBright: 103, hoverBg: '#e4f0fb', hoverColor: '#2563a6', hoverBorder: '#9ec2e6', hoverShadow: false, activeY: 1, activeScale: 98, activeBright: 97 };

  const mkPearlHeader = (idKey, title, parentId, w) => {
   const hd = mkFrame(idKey, title + ' 顶栏', 0, 0, w, 34, {
    color: 'transparent', r: 12, stroke: 1, edge: '#c6d9eb', paints: pearlHeadPaints,
    layoutMode: 'row', flow: true, flowGap: 8, flowPad: 10, flowAlign: 'between', phoneStack: false, frameFitH: false,
    parent: parentId, layoutFill: true
   });
   return [
    hd,
    mkText(idKey + '-t', '标题', title, 0, 0, 11.5, Math.max(120, w - 58), 18, { font: 'Courier New', weight: 700, spacing: 1.5, color: '#4c759e', lh: 18, parent: hd.id }),
    mkText(idKey + '-x', '关闭圆钮', '×', 0, 0, 12, 20, 20, {
     font: 'Arial', weight: 700, color: '#6b8eb2', bg: '#ffffff', stroke: 1, edge: '#b8cde2', r: 999, align: 'center', lh: 18, parent: hd.id,
     paints: [linBg('#ffffff', '#dce8f5', 180), innerRim('#ffffff', 1, 1, 90)]
    })
   ];
  };

  const p1 = [];
  // Dreamy pale icy-blue/white Y2K diagonal light-stream sky wallpaper
  p1.push(mkImg('nv-wall', '冰蓝光束云端背景', 'navi-sky-wall', 0, 0, 1440, 960, {
   fit: 'cover', locked: true,
   variants: { 1: { w: 768, h: 1760 }, 2: { w: 390, h: 2140 } }
  }));

  // ===== LEFT COLUMN (x: 80, w: 254): NAVI / MOOD / BUTTON =====
  // 1. NAVI Hardware Menu Card (braille motif + 5 silver 3D orb bullets!)
  const naviWin = mkFrame('nv-navi', 'NAVI 珍珠白导航模块', 80, 44, 254, 336, {
   color: 'transparent', r: 16, stroke: 1, edge: '#b4cce3', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 26, w: 238, h: 336 }, 2: { x: 12, y: 20, w: 366, h: 316 } }
  });
  const naviBody = mkFrame('nv-nb', 'NAVI 列表区', 0, 0, 254, 298, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 16, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: naviWin.id, layoutFill: true
  });
  p1.push(naviWin, ...mkPearlHeader('nv-nh', 'NAVI  ⠒⠞⠗', naviWin.id, 254), naviBody);
  const naviItems = [
   ['HOME', '主页云端', 0, true],
   ['INFO', '关于我', 1, false],
   ['BLOG', '心情碎念', 1, false],
   ['LINKS', '友链名录', 1, false],
   ['CACHE', '数字缓存', 1, false]
  ];
  for (let i = 0; i < naviItems.length; i++) {
   const [en, zh, pgLink, act] = naviItems[i];
   const row = mkFrame('nv-nr' + i, '导航项 · ' + en, 0, 0, 222, 42, {
    color: act ? '#e8f3fd' : '#f8fbff', r: 10, stroke: 1, edge: act ? '#8ebae3' : '#d2e2f1',
    paints: [linBg(act ? '#f2f8ff' : '#ffffff', act ? '#dcecfb' : '#eef5fc', 180), innerRim('#ffffff', 1, 2, 90)],
    layoutMode: 'row', flow: true, flowGap: 12, flowPad: 10, flowAlign: 'start', phoneStack: false, frameFitH: false,
    parent: naviBody.id, layoutFill: true, link: pgLink, hoverFx: hfxNavi
   });
   const orb = mkCircle('nv-orb' + i, '银白3D圆珠', 0, 0, 18, 18, {
    color: '#c9dcf0', stroke: 1, edge: '#89accf', parent: row.id,
    paints: [radBg('#ffffff', act ? '#5ba4e5' : '#96b4d2', 32, 28, 72, 72), shd(2, 5, 18, '#5882ab')]
   });
   p1.push(
    row, orb,
    mkText('nv-ne' + i, '英文标', en, 0, 0, 12.5, 68, 20, { font: 'Courier New', weight: 700, spacing: 1.2, color: act ? '#245d96' : '#4a6b8c', lh: 20, parent: row.id }),
    mkText('nv-nz' + i, '中文标', zh, 0, 0, 11.5, 86, 20, { color: '#7b99b8', align: 'right', lh: 20, parent: row.id, layoutFill: true })
   );
  }

  // 2. MOOD Hardware Card
  const moodWin = mkFrame('nv-mood', 'MOOD 状态硬件模块', 80, 400, 254, 184, {
   color: 'transparent', r: 16, stroke: 1, edge: '#b4cce3', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 382, w: 238, h: 184 }, 2: { x: 12, y: 356, w: 366, h: 176 } }
  });
  const moodBody = mkFrame('nv-mb', 'MOOD 主体', 0, 0, 254, 148, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 16, flowAlign: 'center', phoneStack: false, frameFitH: false, parent: moodWin.id, layoutFill: true
  });
  p1.push(
   moodWin, ...mkPearlHeader('nv-mh', 'MOOD  ✧', moodWin.id, 254), moodBody,
   mkText('nv-mpill', '心情胶囊', 'feeling :  ✦ angelic', 0, 0, 12.5, 210, 32, {
    font: 'Courier New', weight: 700, color: '#3b6ea5', bg: '#e8f3fc', stroke: 1, edge: '#b2cde6', r: 999, align: 'center', lh: 32, parent: moodBody.id, layoutFill: true,
    paints: [innerRim('#b9d3ec', 2, 4, 48)]
   }),
   mkText('nv-mkao', '颜文字装饰', '( ｡•̀ᴗ-)✧  ^._.^ zzz', 0, 0, 14, 210, 24, { font: 'Courier New', color: '#5882ab', align: 'center', lh: 24, parent: moodBody.id, layoutFill: true }),
   mkText('nv-mbgm', '当前播放', '♪ ambient piano · 02:14', 0, 0, 11.5, 210, 20, { font: 'Courier New', color: '#7a9ab8', align: 'center', lh: 20, parent: moodBody.id, layoutFill: true })
  );

  // 3. BUTTON 88x31 Stamp & Hotlink Card
  const btnWin = mkFrame('nv-btnw', 'BUTTON 88x31 徽章模块', 80, 604, 254, 224, {
   color: 'transparent', r: 16, stroke: 1, edge: '#b4cce3', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 586, w: 238, h: 224 }, 2: { x: 12, y: 1860, w: 366, h: 210 } }
  });
  const btnBody = mkFrame('nv-bb', '徽章内容', 0, 0, 254, 188, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 16, flowAlign: 'center', phoneStack: false, frameFitH: false, parent: btnWin.id, layoutFill: true
  });
  p1.push(
   btnWin, ...mkPearlHeader('nv-bh', 'BUTTON  88×31', btnWin.id, 254), btnBody,
   mkImg('nv-stamp', 'NAVI ANGEL 88x31 像素按钮', 'stamp-navi', 0, 0, 88, 31, { fit: 'contain', r: 2, parent: btnBody.id }),
   mkText('nv-bdesc', '互链提示', 'take my button & link back ✧', 0, 0, 11.5, 218, 18, { font: 'Courier New', color: '#6b8eb2', align: 'center', lh: 18, parent: btnBody.id, layoutFill: true }),
   mkText('nv-bcode', '热链代码框', '<a href="navi.angel">\n <img src="navi88x31.png">\n</a>', 0, 0, 10.5, 220, 66, {
    font: 'Courier New', color: '#4c759e', bg: '#eef5fc', stroke: 1, edge: '#bdd3e8', r: 8, lh: 20, parent: btnBody.id, layoutFill: true,
    paints: [innerRim('#bdd3e8', 2, 4, 42)]
   })
  );

  // ===== CENTER COLUMN (x: 356, w: 588): Tall WELCOME Hardware Window + Blue Halftone Dot Trim =====
  const welWin = mkFrame('nv-wel', 'WELCOME 珍珠白主硬件窗', 356, 44, 588, 784, {
   color: 'transparent', r: 18, stroke: 1, edge: '#aec8e2', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false,
   anim: { reveal: 'fadeUp', trigger: 'load', ms: 600, ease: 'easeOutExpo' },
   variants: { 1: { x: 278, y: 26, w: 470, h: 784 }, 2: { x: 12, y: 552, w: 366, h: 660 } }
  });
  const welBody = mkFrame('nv-wb', 'WELCOME 主体内容', 0, 0, 588, 748, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 16, flowPad: 26, flowAlign: 'center', phoneStack: true, frameFitH: false, parent: welWin.id, layoutFill: true
  });
  const welCloudFrame = mkFrame('nv-wcf', '云端晴空插画框', 0, 0, 536, 176, {
   color: 'transparent', r: 14, stroke: 1, edge: '#b5d0e8',
   paints: [linBg('#f0f8ff', '#d6e9fb', 135), innerRim('#ffffff', 2, 4, 92)],
   parent: welBody.id, layoutFill: true
  });
  const welNotesRow = mkFrame('nv-wnr', '双列云端小纸条', 0, 0, 536, 114, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 14, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false, parent: welBody.id, layoutFill: true
  });
  const noteA = mkFrame('nv-na', '小纸条左', 0, 0, 261, 114, {
   color: '#f5fafe', r: 12, stroke: 1, edge: '#c8dcef', paints: [innerRim('#ffffff', 1, 2, 90)],
   layoutMode: 'column', flow: true, flowGap: 6, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: welNotesRow.id, layoutFill: true
  });
  const noteB = mkFrame('nv-nb2', '小纸条右', 0, 0, 261, 114, {
   color: '#f5fafe', r: 12, stroke: 1, edge: '#c8dcef', paints: [innerRim('#ffffff', 1, 2, 90)],
   layoutMode: 'column', flow: true, flowGap: 6, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: welNotesRow.id, layoutFill: true
  });
  p1.push(
   welWin, ...mkPearlHeader('nv-wh', 'WELCOME  ·  PEARL CLOUD 04', welWin.id, 588), welBody,
   mkText('nv-wh1', '冰蓝轮廓主标', 'W E L C O M E', 0, 0, 42, 536, 54, {
    font: 'Arial', weight: 700, spacing: 6, color: '#ffffff', stroke: 2, edge: '#6aa4da', align: 'center', lh: 52,
    shadow: true, dx: 0, dy: 4, blur: 14, ink: '#6fa9df', parent: welBody.id, layoutFill: true,
    variants: { 2: { size: 28, spacing: 3, lh: 36 } }
   }),
   mkRect('nv-hr1', '细银分割线1', 0, 0, 536, 1, { color: '#cde0f0', parent: welBody.id, layoutFill: true }),
   mkText('nv-kao1', '猫猫颜文字欢迎条', '(=^･ω･^=)   welcome to my pearl-white cyber garden   (｡･∀･)', 0, 0, 13, 536, 24, {
    font: 'Courier New', weight: 700, color: '#4d7aa6', align: 'center', lh: 24, parent: welBody.id, layoutFill: true
   }),
   mkText('nv-intro', '主欢迎段落', '这里是受 unicodeangel.neocities.org 启发的 Y2K 珍珠白硬件风格个人站。干净柔和的冰蓝天空光束、浮雕圆角白色硬件模块、银色 3D 圆珠导航与 PictoChat 气泡更新日志，全部由 Webcraft 原生图层拼装，点击任意块就能自由改字、换图、改色。', 0, 0, 13.5, 536, 86, {
    color: '#46627d', align: 'center', lh: 24, parent: welBody.id, layoutFill: true
   }),
   mkText('nv-mq', '冰蓝无线跑马灯', '✧  NAVI ANGEL PEARL HARDWARE   ✧   DREAMY Y2K CYBER CLOUD   ✧   COLLECT 88×31 STAMPS   ✧   PURE NATIVE WEBCRAFT   ', 0, 0, 11.5, 536, 30, {
    font: 'Courier New', weight: 700, color: '#3b6ea5', bg: '#eaf4fd', stroke: 1, edge: '#bdd6ed', r: 999, lh: 30,
    marquee: 'left', marqueeSpeed: 18, marqueePause: true, parent: welBody.id, layoutFill: true
   }),
   welCloudFrame,
   mkImg('nv-wcfimg', '云端光束插画', 'navi-sky-wall', 6, 6, 524, 164, { r: 10, fit: 'cover', parent: welCloudFrame.id, lightbox: true, variants: { 1: { w: 406 }, 2: { w: 302 } } }),
   mkText('nv-wcftxt', '云端叠字标语', '✦  SOFT HARDWARE  //  2004 — 2026  ✦\nclick to preview sky archive in lightbox', 0, 56, 13, 536, 54, {
    font: 'Courier New', weight: 700, color: '#2b598a', align: 'center', lh: 24, parent: welCloudFrame.id,
    variants: { 1: { w: 418 }, 2: { w: 314, size: 11 } }
   }),
   welNotesRow, noteA,
   mkText('nv-na1', '正在收集', '✦ CURRENTLY', 0, 0, 11, 220, 18, { font: 'Courier New', weight: 700, color: '#4d7aa6', lh: 18, parent: noteA.id }),
   mkText('nv-na2', '收集内容', '整理 88×31 像素徽章、透明 PNG 贴纸与独立网页排版灵感。', 0, 0, 12.5, 226, 64, { color: '#587490', lh: 21, parent: noteA.id, layoutFill: true }),
   noteB,
   mkText('nv-nb1t', '网站理念', '✦ WEB PHILOSOPHY', 0, 0, 11, 220, 18, { font: 'Courier New', weight: 700, color: '#4d7aa6', lh: 18, parent: noteB.id }),
   mkText('nv-nb2t', '理念正文', '把个人网站做回充满温度的手工数字房间，而不是千篇一律的卡片流。', 0, 0, 12.5, 226, 64, { color: '#587490', lh: 21, parent: noteB.id, layoutFill: true }),
   mkRect('nv-hr2', '细银分割线2', 0, 0, 536, 1, { color: '#cde0f0', parent: welBody.id, layoutFill: true }),
   mkText('nv-wfoot', '主窗页脚', '✧  last synced 2026.12.26  ·  optimized for dreamy desktops  ·  enter cache ↗', 0, 0, 11.5, 536, 22, {
    font: 'Courier New', color: '#6b8eb2', align: 'center', lh: 22, parent: welBody.id, layoutFill: true, link: 1, hoverFx: hfxNavi
   })
  );

  // Iconic Blue Halftone Dot-Matrix Trim beneath WELCOME (unicodeangel signature detail!)
  const dotRow = mkFrame('nv-dots', '冰蓝网点装饰带', 380, 846, 540, 52, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 18, flowPad: 6, flowAlign: 'center', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 278, y: 826, w: 470 }, 2: { hidden: true } }
  });
  p1.push(dotRow);
  const dotSizes = [10, 14, 18, 22, 26, 28, 26, 22, 18, 14, 10];
  for (let i = 0; i < dotSizes.length; i++) {
   const sz = dotSizes[i];
   p1.push(mkCircle('nv-dt' + i, '网点 ' + (i + 1), 0, 0, sz, sz, {
    color: '#8ec4f0', opacity: Math.round(35 + (sz / 28) * 55), parent: dotRow.id
   }));
  }

  // ===== RIGHT COLUMN (x: 966, w: 394): UPDATES (Scrollable PictoChat) / GALLERY / STATS =====
  // 1. UPDATES Scrollable PictoChat Speech-Bubble Window
  const updWin = mkFrame('nv-upd', 'UPDATES 气泡滚动日志模块', 966, 44, 394, 376, {
   color: 'transparent', r: 16, stroke: 1, edge: '#b4cce3', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 896, w: 728, h: 340 }, 2: { x: 12, y: 1232, w: 366, h: 320 } }
  });
  const updScroll = mkFrame('nv-uscr', '气泡日志滚动框', 0, 0, 394, 338, {
   color: 'transparent', scrollBox: 'y', scrollSkin: 'slim',
   layoutMode: 'column', flow: true, flowGap: 10, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: updWin.id, layoutFill: true
  });
  p1.push(updWin, ...mkPearlHeader('nv-uh', 'UPDATES  ·  滚轮滑动 ↕', updWin.id, 394), updScroll);
  const chatLogs = [
   ['12/26', '换上全新的珍珠白浮雕硬件外壳与冰蓝光束天空壁纸，每个模块右上角都有经典圆形 × 钮！'],
   ['12/24', '参考 PictoChat 的气泡样式做了本滚动日志框，鼠标移进来就能用滚轮上下翻看旧动态。'],
   ['12/21', '画了全新的 88×31 像素友链徽章（在左下角 BUTTON 框里），欢迎拿去互链 ✧'],
   ['12/18', '给整个页面加上了柔和的星尘拖尾，在淡冰蓝底图上晃动鼠标特别梦幻。'],
   ['12/15', 'GALLERY 卡片收录了新拍的建筑白影图版，点击即可打开全屏模糊灯箱。'],
   ['12/12', '右侧下方做了一枚凹陷 LCD 计数器模块，记录本站的每一次造访。']
  ];
  for (let i = 0; i < chatLogs.length; i++) {
   const bub = mkFrame('nv-cb' + i, '气泡日志 ' + (i + 1), 0, 0, 358, 72, {
    color: i % 2 === 0 ? '#ffffff' : '#eef6fd', r: 12, stroke: 1, edge: '#c3d9ee',
    paints: [innerRim('#ffffff', 1, 2, 92)],
    layoutMode: 'column', flow: true, flowGap: 4, flowPad: 11, flowAlign: 'start', phoneStack: false, frameFitH: true,
    parent: updScroll.id, layoutFill: true
   });
   p1.push(
    bub,
    mkText('nv-cd' + i, '日期', '✦  ' + chatLogs[i][0] + '  ·  NAVI', 0, 0, 10.5, 160, 16, { font: 'Courier New', weight: 700, color: '#4d82b5', lh: 16, parent: bub.id }),
    mkText('nv-ct' + i, '气泡正文', chatLogs[i][1], 0, 0, 12, 330, 38, { color: '#47627d', lh: 19, parent: bub.id, layoutFill: true })
   );
  }

  // 2. GALLERY Latest Post Hardware Card
  const galWin = mkFrame('nv-gal', 'GALLERY 最新画廊硬件模块', 966, 440, 394, 206, {
   color: 'transparent', r: 16, stroke: 1, edge: '#b4cce3', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 1256, w: 354, h: 210 }, 2: { x: 12, y: 1572, w: 366, h: 268 } }
  });
  const galBody = mkFrame('nv-gb', '画廊主体', 0, 0, 394, 170, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 14, flowPad: 16, flowAlign: 'start', phoneStack: true, frameFitH: false, parent: galWin.id, layoutFill: true
  });
  const galInfo = mkFrame('nv-gi', '画廊说明列', 0, 0, 210, 134, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 8, flowPad: 2, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: galBody.id, layoutFill: true
  });
  p1.push(
   galWin, ...mkPearlHeader('nv-gh', 'GALLERY  ·  LATEST', galWin.id, 394), galBody,
   mkImg('nv-gim', '画廊预览图', 'editorial-arch', 0, 0, 134, 134, { r: 10, stroke: 1, edge: '#b8d0e7', parent: galBody.id, lightbox: true }),
   galInfo,
   mkText('nv-gt1', '图册名称', 'Cloud Archive Vol.04', 0, 0, 14, 196, 22, { weight: 700, color: '#335d8a', lh: 22, parent: galInfo.id, layoutFill: true }),
   mkText('nv-gt2', '图册简介', '干净冷白的建筑几何与光影切片，单击左图全屏预览。', 0, 0, 12, 196, 56, { color: '#5d7a96', lh: 19, parent: galInfo.id, layoutFill: true }),
   mkText('nv-gbtn', '进入缓存按钮', 'OPEN CACHE  ↗', 0, 0, 11.5, 132, 30, {
    font: 'Courier New', weight: 700, color: '#2b5d92', bg: '#e8f3fd', stroke: 1, edge: '#9fc3e6', r: 999, align: 'center', lh: 30,
    parent: galInfo.id, link: 1, hoverFx: hfxNavi
   })
  );

  // 3. STATS Recessed LCD Counter Hardware Card
  const statWin = mkFrame('nv-stat', 'STATS LCD 计数器模块', 966, 666, 394, 162, {
   color: 'transparent', r: 16, stroke: 1, edge: '#b4cce3', paints: pearlWinPaints,
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 394, y: 1256, w: 354, h: 210 }, 2: { x: 12, y: 2090, w: 366, h: 162 } }
  });
  const statBody = mkFrame('nv-stb', '计数器主体', 0, 0, 394, 126, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 16, flowAlign: 'center', phoneStack: false, frameFitH: false, parent: statWin.id, layoutFill: true
  });
  p1.push(
   statWin, ...mkPearlHeader('nv-sth', 'STATS  ·  LCD', statWin.id, 394), statBody,
   mkText('nv-lcd', '凹陷LCD访客数字', '0 3 5 9 9 2   h i t', 0, 0, 19, 340, 42, {
    font: 'Courier New', weight: 700, spacing: 2, color: '#2e5d8c', bg: '#dceaf7', stroke: 1, edge: '#a6c4e0', r: 999, align: 'center', lh: 42,
    paints: [innerRim('#9ebcd9', 2, 5, 58)], parent: statBody.id, layoutFill: true
   }),
   mkText('nv-smeta', '建站日期信息', 'CREATED: 2024.06.01   |   UPDATED: 2026.12.26', 0, 0, 11, 340, 18, {
    font: 'Courier New', color: '#6b8eb2', align: 'center', lh: 18, parent: statBody.id, layoutFill: true
   })
  );

  // Page 2: 数字缓存 Cache
  const p2 = [
   mkImg('nv-p2wall', '冰蓝光束背景', 'navi-sky-wall', 0, 0, 1440, 900, { fit: 'cover', locked: true, variants: { 1: { w: 768 }, 2: { w: 390, h: 980 } } }),
   mkFrame('nv-p2win', '数字缓存硬件窗口', 160, 54, 1120, 760, {
    color: 'transparent', r: 18, stroke: 1, edge: '#aec8e2', paints: pearlWinPaints,
    layoutMode: 'column', flow: true, flowGap: 18, flowPad: 28, flowAlign: 'start', phoneStack: true, frameFitH: true,
    variants: { 1: { x: 20, w: 728 }, 2: { x: 12, w: 366, flowPad: 18 } }
   })
  ];
  const nvP2W = p2[1];
  p2.push(
   mkText('nv-p2bk', '返回云端主页', '←  BACK TO NAVI ANGEL HOME', 0, 0, 12, 240, 30, { font: 'Courier New', weight: 700, color: '#3b6ea5', bg: '#eaf4fd', stroke: 1, edge: '#b5d0e8', r: 999, align: 'center', lh: 30, parent: nvP2W.id, link: 0, hoverFx: hfxNavi }),
   mkText('nv-p2h1', '缓存标题', 'CACHE  //  数字缓存与收藏册', 0, 0, 30, 860, 42, { weight: 700, color: '#335d8a', lh: 42, parent: nvP2W.id, layoutFill: true }),
   mkImg('nv-p2im', '云端收藏大图', 'editorial-arch', 0, 0, 1064, 380, { r: 14, stroke: 1, edge: '#b8d0e7', parent: nvP2W.id, layoutFill: true, lightbox: true, variants: { 2: { h: 200 } } }),
   mkText('nv-p2tx', '缓存说明', '受 Y2K 珍珠白个人网页启发：所有硬件模块、银色圆珠、PictoChat 气泡框和 88×31 徽章均为纯原生 Webcraft 图层，支持一键复制并拼装出你自己的个人云端小站。', 0, 0, 14, 900, 62, { color: '#4d6a87', lh: 26, parent: nvP2W.id, layoutFill: true })
  );

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-navi-angel-v1',
   name: 'NAVI ANGEL · Y2K 珍珠白硬件站',
   siteTitle: 'NAVI ANGEL — Y2K 珍珠白浮雕硬件个人站',
   siteDescription: '参考 unicodeangel.neocities.org 打造的纯原生 Y2K 珍珠白硬件个人站：冰蓝光束天空、浮雕圆角模块、3D 银珠导航、PictoChat 滚动气泡、88×31 徽章与 LCD 计数器。',
   siteEffects: { cursorFx: 'fairyDust' },
   width: 1440,
   height: 960,
   styles: {},
   pages: [
    { id: 'nv-page-1', name: '云端主页', title: 'NAVI ANGEL ✧ PEARL CLOUD', bg: '#e6f3fc', height: 960, sizes: { 0: 960, 1: 1520, 2: 2290 }, layers: p1 },
    { id: 'nv-page-2', name: '数字缓存', title: 'CACHE · NAVI ANGEL', bg: '#e6f3fc', height: 900, sizes: { 0: 900, 1: 900, 2: 980 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 9. WIN7 PORTAL · 7.css 极光门户 (Directly inspired by xxtsoft.top — NO TASKBAR!)
 // Powered by REAL vendored MIT khang-nd/7.css!
 // Genuine dense personal blog & portfolio website borrowing 7.css Aero Glass
 // frames (NOT an OS desktop simulator — ZERO fake bottom taskbar!), packed with
 // refined micro-widgets: announcement card, 10-entry filterable article portal,
 // 4 animated green Aero progress bars, quick-tools rail, profile card & media deck!
 // ============================================================================
 function buildWin7AeroTemplate() {
  const p1 = [];
  // Luminous fresh teal-sky Aero Aurora backdrop
  p1.push(mkImg('w7-wall', '晴空极光门户壁纸', 'aurora-light-wall', 0, 0, 1440, 1010, {
   fit: 'cover', locked: true,
   variants: { 1: { w: 768, h: 1820 }, 2: { w: 390, h: 2180 } }
  }));

  // 1. Sleek Full-Width Vista/Aero Website Header Bar + Sub Command Menubar (just like xxtsoft.top!)
  const w7SiteTop =
   '<div style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div style="height:40px;padding:0 74px;display:flex;align-items:center;justify-content:space-between;background:linear-gradient(180deg,rgba(42,56,70,0.92) 0%,rgba(18,28,38,0.96) 50%,rgba(8,14,22,0.98) 51%,rgba(22,36,50,0.94) 100%);border-bottom:1px solid rgba(255,255,255,0.28);color:#fff">' +
     '<div style="display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px;letter-spacing:0.4px"><span>❖</span><span>aurora-portal.site</span><span style="font-size:11px;font-weight:400;color:#93c5fd">· 晴空极光个人秘密基地</span></div>' +
     '<div style="font-size:11.5px;color:#cbd5e1">正版 MIT 7.css 驱动 · 离线个人门户</div>' +
    '</div>' +
    '<ul role="menubar" style="margin:0;padding:3px 68px;background:linear-gradient(180deg,#f4f9fd 0%,#dcebf8 100%);border-bottom:1px solid #96b8d6">' +
     '<li role="menuitem" tabindex="0">首页(H)</li>' +
     '<li role="menuitem" tabindex="0">文章日志(A)</li>' +
     '<li role="menuitem" tabindex="0">作品下载(D)</li>' +
     '<li role="menuitem" tabindex="0">多媒体(M)</li>' +
     '<li role="menuitem" tabindex="0">留言本(G)</li>' +
     '<li role="menuitem" tabindex="0">关于本站(B)</li>' +
    '</ul>' +
   '</div>';

  // 2. Left Main Top: Greeting & Golden Notice Card (signature xxtsoft.top hero!)
  const w7HeroHtml =
   '<div style="width:100%;height:100%;display:flex;flex-direction:column;gap:10px;padding:16px 20px;background:rgba(248,252,255,0.84);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.85);box-shadow:0 6px 24px rgba(10,55,95,0.14);border-radius:8px">' +
    '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px">' +
     '<div style="font-size:24px;font-weight:700;color:#0b2f55">Ciallo ~ (∠·ω&lt; )⌒☆  欢迎来到晴空极光小站</div>' +
     '<button class="default" data-jump="1">浏览完整作品集 ↗</button>' +
    '</div>' +
    '<div style="font-size:12.5px;color:#334155;line-height:1.55">这里是借用正版 <b>7.css</b> Aero 毛玻璃边框搭建的个人网站与数字档案馆——不是模仿操作系统桌面，而是把经典 Vista/Win7 的晶透质感化作高密度的文章列表、项目进度、歌单与小组件！</div>' +
    '<div style="background:linear-gradient(180deg,#fffbeb,#fef3c7);border:1px solid #e5c36c;border-radius:4px;padding:7px 12px;display:flex;align-items:center;gap:8px;font-size:12px;color:#78350f">' +
     '<b>📢 公告栏：</b><span>v2.1 全面去掉冗余任务栏，新增文章分类索引、站长名片、四条动态绿色项目进度条与悬停换图媒体窗！</span>' +
    '</div>' +
   '</div>';

  // 3. Left Main Center: Dense Filterable Articles & Works Portal (7.css window + .has-scrollbar!)
  const w7ArticlesHtml =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">主页 · 最新文章与作品归档 (滚轮滑动查看全部 10 篇 ↕)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">' +
     '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
      '<div style="display:flex;gap:5px"><button class="default">全部 (10)</button><button>视觉设计</button><button>前端笔记</button><button>工具发布</button><button>生活随笔</button></div>' +
      '<input type="search" placeholder="筛选文章关键词..." style="width:190px">' +
     '</div>' +
     '<div class="has-scrollbar" style="flex:1;min-height:0;max-height:310px;overflow-y:auto;background:#fff;border:1px solid #b6c8dc;border-radius:3px;padding:6px 10px;font-size:12.5px">' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#0369a1;font-weight:600">✦ 借用 7.css 边框做真实个人门户：告别假桌面与任务栏 <span style="background:#ef4444;color:#fff;font-size:10px;padding:1px 5px;border-radius:3px;margin-left:4px">NEW</span></span><span style="color:#64748b;font-size:11.5px">2026-12-26</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#0369a1;font-weight:600">❖ CSS 双层渐变实现纯正 Vista / Win7 玻璃反射高光 <span style="background:#f97316;color:#fff;font-size:10px;padding:1px 5px;border-radius:3px;margin-left:4px">HOT</span></span><span style="color:#64748b;font-size:11.5px">2026-12-22</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">◈ 个人作品集的信息密度美学：如何让每个小组件既精致又好用</span><span style="color:#64748b;font-size:11.5px">2026-12-19</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">♪ 自制 2009 千禧极光氛围歌单与 Web 媒体卡片布局指南</span><span style="color:#64748b;font-size:11.5px">2026-12-15</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">🖼 透明 PNG 与动态 GIF 悬停换图按钮：零 JS 实现拟物反馈</span><span style="color:#64748b;font-size:11.5px">2026-12-12</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">📦 离线打包 98.css / XP.css / 7.css / system.css 的样式隔离方案</span><span style="color:#64748b;font-size:11.5px">2026-12-09</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">🫧 使用 MIT 开源 cursor-effects 给网页加上清透 Aero 水泡光标</span><span style="color:#64748b;font-size:11.5px">2026-12-05</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">📷 工业铝制旋钮与光学静物实拍：个人网站配图的质感法则</span><span style="color:#64748b;font-size:11.5px">2026-11-29</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">🔖 88×31 像素友链徽章复兴：给独立网站加上手工温度</span><span style="color:#64748b;font-size:11.5px">2026-11-21</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">🌐 从零导出静态 ZIP 到 GitHub Pages / Neocities 完整步骤</span><span style="color:#64748b;font-size:11.5px">2026-11-14</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">🎨 Frutiger Aero 色彩配方：晴空蓝、翡翠绿与白晶高光比例</span><span style="color:#64748b;font-size:11.5px">2026-11-06</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px;border-bottom:1px solid #edf2f7"><span style="color:#1e40af">🎹 千禧年网站音乐盒设计：从 Windows Media 到现代极简条</span><span style="color:#64748b;font-size:11.5px">2026-10-28</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:7px 4px"><span style="color:#1e40af">📁 建站四周年记：在算法信息流之外维护一片安静的数字自留地</span><span style="color:#64748b;font-size:11.5px">2026-10-15</span></div>' +
     '</div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">共 10 篇归档 · 框内滚轮滑动</p><p class="status-bar-field">正版 MIT 7.css</p><p class="status-bar-field">零外部 CDN</p></div>' +
   '</div>';

  // 4. Left Main Bottom: Media & Portfolio Gallery Aero Glass Window (native Lightbox photos + Hover-Swap Play Button!)
  const w7MediaShell = mkFrame('w7-media', '多媒体与视觉展台 (7.css)', 72, 668, 886, 312, {
   color: 'transparent', cssClass: 'window glass active',
   layoutMode: 'column', flow: true, flowGap: 10, flowPad: 12, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 690, w: 728, h: 310 }, 2: { x: 12, y: 740, w: 366, h: 320 } }
  });
  const w7MediaRow = mkFrame('w7-mrow', '展台双栏图区', 0, 0, 862, 214, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false, parent: w7MediaShell.id, layoutFill: true
  });
  const w7MediaPhoto = mkImg('w7-photo', '工业旋钮实拍图', 'dark-hardware', 0, 0, 520, 214, {
   r: 4, stroke: 1, edge: '#7ab2dc', parent: w7MediaRow.id, layoutFill: true, lightbox: true, variants: { 2: { h: 140 } }
  });
  const w7MediaPhoto2 = mkImg('w7-photo2', '建筑几何实拍图', 'editorial-arch', 0, 0, 326, 214, {
   r: 4, stroke: 1, edge: '#7ab2dc', parent: w7MediaRow.id, lightbox: true, variants: { 1: { w: 220 }, 2: { hidden: true } }
  });
  const w7MediaBar = mkFrame('w7-mbar', 'Aero 播放控制条', 0, 0, 862, 54, {
   color: 'transparent', r: 6, stroke: 1, edge: '#6ec4f5',
   paints: [fillCoat('#0b3559', 76), blurCoat(10, 145)],
   layoutMode: 'row', flow: true, flowGap: 14, flowPad: 8, flowAlign: 'between', phoneStack: false, frameFitH: false,
   parent: w7MediaShell.id, layoutFill: true
  });
  const w7PlayBtn = mkImg('w7-play', '悬停换图播放按钮', 'gloss-play', 0, 0, 148, 38, {
   r: 6, fit: 'contain', parent: w7MediaBar.id, link: 1, hoverSource: 'gloss-play-hover', hoverSwapFade: true
  });
  const w7NowText = mkText('w7-now', '播放提示', '♪  NOW PLAYING · FRUTIGER AURORA TAPE (2009)   |   点击上方实拍打开高清灯箱 ↗', 0, 0, 12, 560, 24, {
   weight: 600, color: '#e6f7ff', align: 'right', lh: 24, parent: w7MediaBar.id, layoutFill: true, variants: { 2: { size: 11 } }
  });

  // 5. Right Rail Widget 1: Quick Tools / Functions (xxtsoft.top signature sidebar!)
  const w7ToolsHtml =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">功能导航 · Quick Tools</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body has-space" style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;align-content:start;font-size:12px">' +
     '<button data-jump="1" style="text-align:left">🔍 站内索引</button>' +
     '<button data-jump="1" style="text-align:left">📝 访客留言本</button>' +
     '<button data-jump="1" style="text-align:left">📊 趣味投票</button>' +
     '<button data-jump="1" style="text-align:left">🏛 数字博物馆</button>' +
     '<button data-jump="1" style="text-align:left">🎵 氛围歌单</button>' +
     '<button data-jump="1" style="text-align:left">🎁 神秘传送门</button>' +
     '<button data-jump="1" style="text-align:left">📦 离线下载</button>' +
     '<button data-jump="1" style="text-align:left">🔗 友情链接</button>' +
    '</div>' +
   '</div>';

  // 6. Right Rail Widget 2: Author Profile Mini Aero Card (native avatar + status!)
  const w7ProfShell = mkFrame('w7-prof', '站长名片小组件 (7.css)', 976, 286, 392, 186, {
   color: 'transparent', cssClass: 'window glass active',
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 394, y: 1020, w: 354, h: 196 }, 2: { x: 12, y: 1290, w: 366, h: 190 } }
  });
  const w7ProfTb = mkEmbed('w7-ptb', '名片标题栏', 0, 0, 392, 30,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">站长名片 · Profile</div><div class="title-bar-controls"><button aria-label="Close"></button></div></div>',
   { parent: w7ProfShell.id, layoutFill: true }
  );
  const w7ProfBody = mkFrame('w7-pbd', '名片主体', 0, 0, 392, 152, {
   color: '#f7fbff', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 12, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: w7ProfShell.id, layoutFill: true
  });
  const w7ProfCol = mkFrame('w7-pcol', '名片资料列', 0, 0, 260, 122, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 5, flowPad: 2, flowAlign: 'start', phoneStack: false, frameFitH: false, parent: w7ProfBody.id, layoutFill: true
  });
  p1.push(
   w7ProfShell, w7ProfTb, w7ProfBody,
   mkImg('w7-ava', 'Aero 玻璃球头像', 'aurora-avatar', 0, 0, 84, 84, { r: 8, stroke: 1, edge: '#7ab2dc', parent: w7ProfBody.id }),
   w7ProfCol,
   mkText('w7-pn', '站长名', 'Sora · Aero Maker', 0, 0, 14, 240, 20, { weight: 700, color: '#0b3b6b', lh: 20, parent: w7ProfCol.id }),
   mkText('w7-ps', '状态', '● 在线 · 正在打磨 7.css 玻璃站', 0, 0, 11.5, 240, 18, { weight: 600, color: '#059669', lh: 18, parent: w7ProfCol.id }),
   mkText('w7-pb', '简介', '收集千禧晴空质感、离线独立网页与开源设计工具。', 0, 0, 11.5, 240, 36, { color: '#475569', lh: 18, parent: w7ProfCol.id, layoutFill: true }),
   mkText('w7-pl', '进入详录', '查看作品集与联系  ↗', 0, 0, 11.5, 160, 20, { weight: 700, color: '#0284c7', lh: 20, parent: w7ProfCol.id, link: 1 })
  );

  // 7. Right Rail Widget 3: Project Progress (4 REAL animated green 7.css progressbars — signature xxtsoft.top!)
  const w7ProgHtml =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">项目进度 · Project Progress</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:10px;font-size:12px;color:#1e293b">' +
     '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px"><span>Webcraft V2.1 核心引擎</span><b>94%</b></div><div role="progressbar" class="animate" aria-valuenow="94"><div style="width:94%"></div></div></div>' +
     '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px"><span>Frutiger Aero 玻璃组件库</span><b>86%</b></div><div role="progressbar" class="animate" aria-valuenow="86"><div style="width:86%"></div></div></div>' +
     '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px"><span>2026 个人摄影与视觉归档</span><b>72%</b></div><div role="progressbar" class="animate" aria-valuenow="72"><div style="width:72%"></div></div></div>' +
     '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px"><span>零外链离线静态打包器</span><b>100%</b></div><div role="progressbar" class="animate" aria-valuenow="100"><div style="width:100%"></div></div></div>' +
    '</div>' +
   '</div>';

  // 8. Right Rail Widget 4: Interactive Controls & 88x31 Stamps
  const w7CtrlShell = mkFrame('w7-ctrl', '互动偏好与友链小组件 (7.css)', 976, 738, 392, 242, {
   color: 'transparent', cssClass: 'window glass active',
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 1236, w: 728, h: 224 }, 2: { x: 12, y: 1740, w: 366, h: 244 } }
  });
  const w7CtrlBody = mkEmbed('w7-cbd', 'Aero 互动表单', 0, 0, 392, 176,
   '<div style="width:100%">' +
    '<div class="title-bar"><div class="title-bar-text">互动偏好与友链 · Widgets</div><div class="title-bar-controls"><button aria-label="Close"></button></div></div>' +
    '<div class="window-body has-space" style="display:flex;flex-direction:column;gap:8px;font-size:12px">' +
     '<div class="field-row"><input id="w7-c1" type="checkbox" checked><label for="w7-c1">启用 Aero Glass 毛玻璃反射</label></div>' +
     '<div class="field-row"><input id="w7-c2" type="checkbox" checked><label for="w7-c2">启用透明水泡光标拖尾 (Bubble FX)</label></div>' +
     '<div class="field-row"><label for="w7-rng">透光率</label><input id="w7-rng" type="range" min="1" max="100" value="80" style="flex:1"></div>' +
    '</div>' +
   '</div>',
   { parent: w7CtrlShell.id, layoutFill: true }
  );
  const w7Stamps = mkFrame('w7-stamps', '88x31 友链徽章排', 0, 0, 392, 56, {
   color: '#eef6fc', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 10, flowAlign: 'center', phoneStack: false, frameFitH: false, parent: w7CtrlShell.id, layoutFill: true
  });
  p1.push(
   mkEmbed('w7-top', 'Win7 门户顶部导航栏', 0, 0, 1440, 72, w7SiteTop, { variants: { 1: { w: 768 }, 2: { w: 390 } } }),
   mkEmbed('w7-hero', '欢迎与公告栏卡片', 72, 88, 886, 152, w7HeroHtml, { variants: { 1: { x: 20, w: 728, h: 170 }, 2: { x: 12, w: 366, h: 214 } } }),
   mkEmbed('w7-art', '最新文章与作品窗 (7.css)', 72, 256, 886, 396, w7ArticlesHtml, { variants: { 1: { x: 20, y: 274, w: 728, h: 400 }, 2: { x: 12, y: 318, w: 366, h: 406 } } }),
   w7MediaShell, w7MediaRow, w7MediaPhoto, w7MediaPhoto2, w7MediaBar, w7PlayBtn, w7NowText,
   mkEmbed('w7-tools', '功能导航小组件 (7.css)', 976, 88, 392, 182, w7ToolsHtml, { variants: { 1: { x: 20, y: 1020, w: 354, h: 196 }, 2: { x: 12, y: 1080, w: 366, h: 194 } } }),
   mkEmbed('w7-prog', '项目进度小组件 (7.css)', 976, 488, 392, 234, w7ProgHtml, { variants: { 1: { x: 20, y: 1476, w: 728, h: 240 }, 2: { x: 12, y: 1496, w: 366, h: 228 } } }),
   w7CtrlShell, w7CtrlBody, w7Stamps,
   mkImg('w7-s1', 'Aurora 徽章', 'stamp-aurora', 0, 0, 88, 31, { fit: 'contain', parent: w7Stamps.id }),
   mkImg('w7-s2', 'Navi 徽章', 'stamp-navi', 0, 0, 88, 31, { fit: 'contain', parent: w7Stamps.id }),
   mkImg('w7-s3', '98 徽章', 'stamp-98', 0, 0, 88, 31, { fit: 'contain', parent: w7Stamps.id })
  );

  // Page 2: Aero 作品详录
  const w7P2Html =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">Aurora Portal 7 — 作品详录 (7.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:12px">' +
     '<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:20px;color:#0b3b6b">Windows 7 Aero 晴空极光个人门户详录</h2><button class="default" data-jump="0">← 返回极光门户</button></div>' +
     '<p style="margin:0;font-size:13px;line-height:1.7;color:#1e293b">整站直接借鉴 xxtsoft.top 的真实个人网站结构，去掉多余的系统任务栏，只借用正版 MIT <b>7.css</b> 的晶透毛玻璃窗框与动画绿色进度条来承载高密度小组件。</p>' +
     '<div role="progressbar" class="animate" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div style="width:100%"></div></div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">正版 7.css · 100% 离线导出</p></div>' +
   '</div>';
  const p2 = [
   mkImg('w7-p2wall', '晴空极光壁纸', 'aurora-light-wall', 0, 0, 1440, 860, { fit: 'cover', locked: true, variants: { 1: { w: 768 }, 2: { w: 390 } } }),
   mkEmbed('w7-p2win', 'Win7 详录窗口', 160, 48, 1120, 260, w7P2Html, { variants: { 1: { x: 20, w: 728 }, 2: { x: 12, w: 366, h: 300 } } }),
   mkImg('w7-p2img', '作品实拍大图', 'dark-hardware', 160, 332, 1120, 460, { r: 8, stroke: 1, edge: '#7ab2dc', lightbox: true, variants: { 1: { x: 20, w: 728, h: 340 }, 2: { x: 12, y: 368, w: 366, h: 220 } } })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-win7-aero-v1',
   name: 'WIN7 PORTAL · 7.css 极光门户',
   siteTitle: 'Aurora Portal 7 — 7.css 晴空极光个人门户',
   siteDescription: '参考 xxtsoft.top 的无任务栏真实个人网站门户（正版 MIT 7.css）：顶部双层 Aero 导航、公告栏、10 篇可滚动文章列表、4 条动态绿色项目进度条、站长名片与多媒体灯箱。',
   cssKits: ['7'],
   siteEffects: { cursorFx: 'bubble' },
   width: 1440,
   height: 1010,
   styles: {},
   pages: [
    { id: 'w7-page-1', name: '极光门户', title: 'Aurora Portal 7 · 7.css', bg: '#bfe8f7', height: 1010, sizes: { 0: 1010, 1: 1820, 2: 2180 }, layers: p1 },
    { id: 'w7-page-2', name: 'Aero 详录', title: '作品详录 · Aurora Portal 7', bg: '#bfe8f7', height: 860, sizes: { 0: 860, 1: 760, 2: 680 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 10. WIN98 BUNKER · 98.css 自由重叠小站 (Inspired by killing-machine.neocities.org!)
 // Powered by REAL vendored MIT jdan/98.css (11.6k★) — NO TASKBAR, NO DESKTOP ICONS!
 // 7 dense, overlapping indie-web personal website modules borrowing 98.css frames:
 // Site Map + Clap Stats, Top Banner Strip, Welcome Bunker, Tape Deck, AIM Buddy
 // Status, Scrollable Shoutbox Guestbook, and 88x31 Web Ring + Radio Mini Poll!
 // ============================================================================
 function buildWin98ArchiveTemplate() {
  // Subtle dark-teal pixel grid backdrop (NOT a fake Windows desktop — pure indie web!)
  const w98GridBg = '<div style="width:100%;height:100%;pointer-events:none;background-color:#0b4f52;background-image:linear-gradient(rgba(255,255,255,0.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.06) 1px,transparent 1px);background-size:20px 20px"></div>';

  // Module 1 (Left Tall): Site Map, Clap Stats & Site Button (killing-machine inspired!)
  const w98NavHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">Navigation &amp; Stats</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">' +
     '<fieldset style="margin:0"><legend>Site Stats</legend>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px"><span>👏 <b>528</b> claps</span><button data-jump="1" style="min-width:52px">Clap +1</button></div>' +
      '<div style="font-size:11px;color:#333;margin-top:4px">Updated: <b>1998.12.26</b><br>Mood: ✦ building indie web</div>' +
     '</fieldset>' +
     '<ul class="tree-view" style="flex:1;overflow-y:auto;margin:0;font-size:12px">' +
      '<li><b>Bunker Index</b><ul>' +
       '<li><details open><summary>Personal (C:)</summary><ul>' +
        '<li>Home / Welcome</li><li>About Webmaster</li><li>Visual Journal</li><li>Music Tape Deck</li>' +
       '</ul></details></li>' +
       '<li><details open><summary>Archive (D:)</summary><ul>' +
        '<li>Works Gallery</li><li>88×31 Stamps</li><li>Guestbook Chat</li><li>Link Exchange</li>' +
       '</ul></details></li>' +
       '<li>Credits &amp; Colophon</li>' +
      '</ul></li>' +
     '</ul>' +
     '<div class="field-row" style="justify-content:center"><button data-jump="1" style="width:100%;font-weight:700">进入 WORKS.EXE 展馆 ↗</button></div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">9 pages</p><p class="status-bar-field">MIT 98.css</p></div>' +
   '</div>';

  // Module 2 (Top-Center Floating Promo Strip): CLICK NOW! Indie Banner (just like killing-machine top!)
  const w98PromoHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">CLICK NOW! — Indie Web Banner</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px">' +
     '<div><div style="font-size:15px;font-weight:700;letter-spacing:1px;color:#000080">KIKO WEB BUNKER 98</div><div style="font-size:11px;color:#333">借用正版 98.css 窗框拼装的自由重叠独立个人小站 · 无假任务栏！</div></div>' +
     '<button data-jump="1" style="font-weight:700">+ Follow ↗</button>' +
    '</div>' +
   '</div>';

  // Module 3 (Center-Upper Overlapping): WELCOME.HTM Hero Module
  const centerWin = mkFrame('w98-w1', 'Win98 主页核心窗 (98.css)', 326, 126, 594, 444, {
   color: '#c0c0c0', r: 0, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 7, flowPad: 5, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 20, w: 728, h: 460 }, 2: { x: 10, y: 16, w: 370, h: 460 } }
  });
  const w1TitleBar = mkEmbed('w98-tb', '98.css 标题栏', 0, 0, 584, 24,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">Welcome to Kiko Web Bunker — Personal Homepage</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>',
   { parent: centerWin.id, layoutFill: true }
  );
  const w1Inner = mkFrame('w98-w1in', '凹陷主内容区', 0, 0, 584, 372, {
   color: '#ffffff', r: 0, cssClass: 'sunken-panel',
   layoutMode: 'column', flow: true, flowGap: 9, flowPad: 11, flowAlign: 'start', phoneStack: true, frameFitH: false,
   parent: centerWin.id, layoutFill: true
  });
  const w1Title = mkText('w98-wob', 'MF2FM 波浪摇摆主标', "★ WELCOME TO KIKO'S 1998 BUNKER ★", 0, 0, 17.5, 550, 26, {
   font: 'Courier New', weight: 700, color: '#000080', align: 'center', lh: 26,
   anim: { textFx: 'wobble' }, parent: w1Inner.id, layoutFill: true, variants: { 2: { size: 13.5, lh: 20 } }
  });
  const w1Marquee = mkText('w98-mq', '黄色无缝跑马灯', '✦ REAL MIT 98.CSS PERSONAL WEBSITE (NO FAKE TASKBAR!)   ✦   TINKERBELL SPARKLES   ✦   HOVER PIXEL BUTTONS BELOW   ', 0, 0, 11.5, 550, 24, {
   font: 'Courier New', weight: 700, color: '#000080', bg: '#ffffcc', stroke: 1, edge: '#808080', lh: 24,
   marquee: 'left', marqueeSpeed: 18, marqueePause: true, parent: w1Inner.id, layoutFill: true
  });
  const bannerImg = mkImg('w98-banner', '16-bit 像素地平线横幅', 'win98-banner', 0, 0, 550, 184, {
   r: 0, fit: 'contain', color: '#08041c', stroke: 2, edge: '#808080', parent: w1Inner.id, layoutFill: true, lightbox: true,
   variants: { 2: { h: 138 } }
  });
  const btnRow = mkFrame('w98-btns', '悬停换图像素按钮排', 0, 0, 550, 54, {
   color: '#dfdfdf', r: 0, cssClass: 'sunken-panel',
   layoutMode: 'row', flow: true, flowGap: 14, flowPad: 5, flowAlign: 'center', phoneStack: false, frameFitH: true,
   parent: w1Inner.id, layoutFill: true
  });
  const btnWorks = mkImg('w98-bw', '悬停换图 · 作品集', 'win98-btn-works', 0, 0, 142, 44, {
   r: 0, fit: 'contain', parent: btnRow.id, link: 1, hoverSource: 'win98-btn-works-hover', hoverSwapFade: false
  });
  const btnLinks = mkImg('w98-bl', '悬停换图 · 友链', 'win98-btn-links', 0, 0, 142, 44, {
   r: 0, fit: 'contain', parent: btnRow.id, link: 1, hoverSource: 'win98-btn-links-hover', hoverSwapFade: false
  });
  const w1Status = mkEmbed('w98-stbar', '98.css 状态栏', 0, 0, 584, 24,
   '<div class="status-bar" style="width:100%"><p class="status-bar-field">Online · No Taskbar</p><p class="status-bar-field">16-bit Cyber Horizon</p><p class="status-bar-field">jdan/98.css</p></div>',
   { parent: centerWin.id, layoutFill: true }
  );

  // Module 4 (Lower-Left Overlapping): TAPE_DECK.EXE Media Player with bespoke pixel vinyl art
  const tapeWin = mkFrame('w98-tape', 'Win98 磁带唱盘重叠窗 (98.css)', 34, 576, 368, 336, {
   color: '#c0c0c0', r: 0, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 7, flowPad: 5, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 500, w: 356, h: 330 }, 2: { x: 10, y: 492, w: 370, h: 320 } }
  });
  const tapeTb = mkEmbed('w98-ttb', '唱盘标题栏', 0, 0, 358, 24,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">Nexus Tape Player — Now Spinning</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>',
   { parent: tapeWin.id, layoutFill: true }
  );
  const tapeImg = mkImg('w98-timg', '像素黑胶唱盘封面', 'win98-vinyl', 0, 0, 358, 204, {
   r: 0, cssClass: 'sunken-panel', parent: tapeWin.id, layoutFill: true, lightbox: true
  });
  const tapeCtrl = mkEmbed('w98-tctl', '唱盘98控件', 0, 0, 358, 82,
   '<div style="display:flex;flex-direction:column;gap:6px;width:100%">' +
    '<div style="background:#000;color:#00ff66;font:700 11px Courier New,monospace;padding:4px 8px;border:2px inset #808080">♪ SIDE A — NEON MODEM 56K (01:48)</div>' +
    '<div style="display:flex;align-items:center;gap:6px"><button style="min-width:34px">|◀</button><button style="min-width:56px;font-weight:700">▶ PLAY</button><button style="min-width:48px">■ STOP</button><input type="range" min="1" max="100" value="78" style="flex:1"></div>' +
   '</div>',
   { parent: tapeWin.id, layoutFill: true }
  );

  // Module 5 (Lower-Center Overlapping): Instant Messenger Buddy List (just like killing-machine AIM widget!)
  const w98AimHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">Instant Messenger · Buddies</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">' +
     '<div style="background:#000080;color:#fff;padding:6px 10px;font-size:12px;font-weight:700">💬 Kiko Messenger · Online (4/12)</div>' +
     '<div class="sunken-panel" style="flex:1;background:#fff;padding:8px;font-size:12px;line-height:1.75;overflow-y:auto">' +
      '<div><b>▾ Online Buddies (4)</b></div>' +
      '<div style="padding-left:12px">🟢 <b>kiko_98</b> — building sites</div>' +
      '<div style="padding-left:12px">🟢 <b>sora_aero</b> — glass buttons</div>' +
      '<div style="padding-left:12px">🟡 <b>navi_angel</b> — collecting 88×31</div>' +
      '<div style="padding-left:12px">🟢 <b>nocturne</b> — synth loop</div>' +
      '<div style="margin-top:6px"><b>▸ Away / Offline (8)</b></div>' +
     '</div>' +
     '<div style="display:flex;justify-content:space-between;gap:6px"><button data-jump="1" style="flex:1">Send IM</button><button style="flex:1">Add Buddy</button></div>' +
    '</div>' +
   '</div>';

  // Module 6 (Upper-Right Overlapping): Shoutbox / Guestbook Live Chat (real .sunken-panel scrollbox!)
  const w98DiaryHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">Chat — Guestbook &amp; Updates (滚轮滑动 ↕)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">' +
     '<div style="font-size:11px;color:#222">Guestbook Shoutbox &nbsp;·&nbsp; 8 recent messages (滚轮翻看 ↕)</div>' +
     '<div class="sunken-panel wc-98-scroll" style="flex:1;min-height:0;max-height:405px;overflow-y:auto;background:#fff;padding:10px;font-size:12px;line-height:1.6;color:#000">' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>etpkpas</b> <span style="color:#666;font-size:11px">· 1998.12.26</span><br>去掉底部任务栏之后太对了！现在完全是一个精致的重叠风独立个人网站，7 个 98.css 小窗口信息密度拉满！</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>vanilla_sky</b> <span style="color:#666;font-size:11px">· 1998.12.24</span><br>好喜欢左下角的像素黑胶唱盘和中间的 AIM 好友列表，每个窗框的内容都满满当当不空洞。</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>patro_98</b> <span style="color:#666;font-size:11px">· 1998.12.21</span><br>鼠标移动时的 Tinkerbell 魔法星尘太梦幻了，点击还会有复古星火！</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>navi_cloud</b> <span style="color:#666;font-size:11px">· 1998.12.18</span><br>在右下角投票给了 98.css 窗框，顺便把你的 88×31 像素按钮加入我的友链啦！</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>pixel_cat</b> <span style="color:#666;font-size:11px">· 1998.12.14</span><br>主窗里的 WORKS.EXE 和 WEB RING 是悬停换图按钮，放上去就会切换高亮形态！</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>modem56k</b> <span style="color:#666;font-size:11px">· 1998.12.11</span><br>左侧的折叠树形网站导航和 Clap 计数器超像真正的 Neocities 宝藏小站。</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>crt_glow</b> <span style="color:#666;font-size:11px">· 1998.12.09</span><br>正版 jdan/98.css 渲染的斜切按钮和像素滚动条质感绝了，每个小窗都很耐看！</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dotted #808080"><b>synth_kid</b> <span style="color:#666;font-size:11px">· 1998.12.08</span><br>刚试了播放窗的黑胶唱片和底部跑马灯，整个页面的复古氛围特别到位。</p>' +
      '<p style="margin:0"><b>webcraft</b> <span style="color:#666;font-size:11px">· 1998.12.06</span><br>导出静态 ZIP 自动打包 assets/kit-98.css，零外链永久运行！</p>' +
     '</div>' +
     '<div style="display:flex;gap:6px"><input type="text" placeholder="留下一句访客签名..." style="flex:1"><button data-jump="1">发送留言</button></div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">8 messages</p><p class="status-bar-field">MIT 98.css</p></div>' +
   '</div>';

  // Module 7 (Lower-Right Overlapping): Web Ring 88x31 Badges + Mini Radio Poll!
  const ringWin = mkFrame('w98-ring', 'Win98 友链徽章与小投票窗 (98.css)', 768, 578, 636, 334, {
   color: '#c0c0c0', r: 0, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 7, flowPad: 5, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 1220, w: 728, h: 300 }, 2: { x: 10, y: 1210, w: 370, h: 310 } }
  });
  const ringTb = mkEmbed('w98-rtb', '友链与投票标题栏', 0, 0, 626, 24,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">WEB_RING.URL — 88×31 Badges &amp; Visitor Poll</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>',
   { parent: ringWin.id, layoutFill: true }
  );
  const ringSunken = mkFrame('w98-rsnk', '徽章展示槽', 0, 0, 626, 108, {
   color: '#dfdfdf', r: 0, cssClass: 'sunken-panel',
   layoutMode: 'column', flow: true, flowGap: 8, flowPad: 10, flowAlign: 'center', phoneStack: false, frameFitH: false,
   parent: ringWin.id, layoutFill: true
  });
  const ringRow = mkFrame('w98-rrow', '三枚像素徽章排', 0, 0, 590, 34, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 0, flowAlign: 'center', phoneStack: false, frameFitH: true,
   parent: ringSunken.id, layoutFill: true
  });
  const counterBar = mkText('w98-cnt', '霓虹绿访客计数器', '[ HIT COUNTER: 004188 ]   ·   INDEPENDENT WEB RING   ·   CLICK FOR SPARKS ✦', 0, 0, 11.5, 590, 26, {
   font: 'Courier New', weight: 700, color: '#00ff66', bg: '#000000', align: 'center', lh: 26,
   parent: ringSunken.id, layoutFill: true
  });
  const ringPoll = mkEmbed('w98-poll', '98 复古小投票区', 0, 0, 626, 174,
   '<div style="display:flex;gap:10px;padding:4px 4px 0;height:100%">' +
    '<fieldset style="flex:1;margin:0"><legend>访客趣味投票 · Poll</legend>' +
     '<div class="field-row"><input id="p98-1" type="radio" name="p98" checked><label for="p98-1">自由重叠 98.css 窗框</label></div>' +
     '<div class="field-row"><input id="p98-2" type="radio" name="p98"><label for="p98-2">像素悬停换图按钮</label></div>' +
     '<div class="field-row"><input id="p98-3" type="radio" name="p98"><label for="p98-3">魔法星尘 + 跑马灯</label></div>' +
     '<div style="margin-top:8px"><button data-jump="1" style="font-weight:700">提交投票</button></div>' +
    '</fieldset>' +
    '<fieldset style="flex:1;margin:0;display:flex;flex-direction:column;justify-content:space-between"><legend>互换友链代码</legend>' +
     '<div style="background:#fff;border:2px inset #808080;padding:6px;font:11px Courier New,monospace;color:#000">&lt;a href="bunker98"&gt;&lt;img src="98.png"&gt;&lt;/a&gt;</div>' +
     '<div style="display:flex;gap:6px;justify-content:flex-end"><button data-jump="1">WORKS.EXE</button><button>复制代码</button></div>' +
    '</fieldset>' +
   '</div>',
   { parent: ringWin.id, layoutFill: true }
  );

  const p1 = [
   mkEmbed('w98-bg', '复古青绿网格底纹', 0, 0, 1440, 936, w98GridBg, { locked: true, variants: { 1: { w: 768, h: 1580 }, 2: { w: 390, h: 1920 } } }),
   mkEmbed('w98-tree', 'Win98 站点导航与统计窗 (98.css)', 34, 24, 274, 536, w98NavHtml, {
    variants: { 1: { x: 392, y: 500, w: 356, h: 330 }, 2: { x: 10, y: 828, w: 370, h: 360 } }
   }),
   mkEmbed('w98-promo', '顶部横幅小窗 (98.css)', 334, 18, 574, 94, w98PromoHtml, {
    variants: { 1: { hidden: true }, 2: { hidden: true } }
   }),
   centerWin, w1TitleBar, w1Inner, w1Title, w1Marquee, bannerImg, btnRow, btnWorks, btnLinks, w1Status,
   mkEmbed('w98-diary', 'Win98 留言板滚动窗 (98.css)', 934, 24, 472, 538, w98DiaryHtml, {
    variants: { 1: { x: 20, y: 850, w: 728, h: 350 }, 2: { x: 10, y: 1536, w: 370, h: 360 } }
   }),
   tapeWin, tapeTb, tapeImg, tapeCtrl,
   mkEmbed('w98-aim', 'Win98 即时通讯好友窗 (98.css)', 416, 586, 336, 326, w98AimHtml, {
    variants: { 1: { hidden: true }, 2: { hidden: true } }
   }),
   ringWin, ringTb, ringSunken, ringRow,
   mkImg('w98-s1', '98 徽章', 'stamp-98', 0, 0, 88, 31, { fit: 'contain', parent: ringRow.id }),
   mkImg('w98-s2', 'Navi 徽章', 'stamp-navi', 0, 0, 88, 31, { fit: 'contain', parent: ringRow.id }),
   mkImg('w98-s3', 'Aurora 徽章', 'stamp-aurora', 0, 0, 88, 31, { fit: 'contain', parent: ringRow.id }),
   counterBar, ringPoll
  ];

  // Page 2: WORKS.EXE 像素展馆
  const p2WinHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">WORKS.EXE — Pixel Gallery (98.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:10px">' +
     '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13px">欢迎来到 WORKS.EXE 复古像素作品展馆</b><button data-jump="0">← 返回 98 重叠小站</button></div>' +
     '<p style="margin:0;font-size:12px;line-height:1.6">通过悬停换图按钮跳转进入本页。整站借用正版 MIT 开源 98.css 窗框打造高密度个人站点，无假桌面任务栏。</p>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">WORKS.EXE</p><p class="status-bar-field">98.css · MIT</p></div>' +
   '</div>';
  const p2 = [
   mkEmbed('w98-p2bg', '青绿网格底纹', 0, 0, 1440, 700, w98GridBg, { locked: true, variants: { 1: { w: 768, h: 920 }, 2: { w: 390, h: 760 } } }),
   mkEmbed('w98-p2w', 'Win98 作品册窗口', 140, 40, 1160, 184, p2WinHtml, { variants: { 1: { x: 20, w: 728 }, 2: { x: 10, w: 370, h: 210 } } }),
   mkImg('w98-p2im1', '地平线像素画', 'win98-banner', 140, 248, 660, 380, { r: 0, cssClass: 'sunken-panel', lightbox: true, variants: { 1: { x: 20, w: 728, h: 300 }, 2: { x: 10, y: 268, w: 370, h: 210 } } }),
   mkImg('w98-p2im2', '像素黑胶唱盘', 'win98-vinyl', 824, 248, 476, 380, { r: 0, cssClass: 'sunken-panel', lightbox: true, variants: { 1: { x: 20, y: 568, w: 728, h: 300 }, 2: { x: 10, y: 496, w: 370, h: 210 } } })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-win98-archive-v1',
   name: 'WIN98 BUNKER · 98.css 自由重叠小站',
   siteTitle: 'KIKO 98 BUNKER — 正版 98.css 自由重叠个人小站',
   siteDescription: '参考 killing-machine.neocities.org，借用正版 MIT 98.css 窗框打造的无任务栏自由重叠个人站：7 个高密度小组件（树形导航+赞赏统计、地平线主窗、像素黑胶唱盘、AIM 好友列表、滚轮留言板与 88×31 投票窗）。',
   cssKits: ['98'],
   siteEffects: { cursorFx: 'fairyDust', clickFx: 'spark' },
   width: 1440,
   height: 936,
   styles: {},
   pages: [
    { id: 'w98-page-1', name: '重叠小站主页', title: 'KIKO 98 BUNKER', bg: '#0b4f52', height: 936, sizes: { 0: 936, 1: 1580, 2: 1920 }, layers: p1 },
    { id: 'w98-page-2', name: 'WORKS.EXE', title: 'WORKS.EXE · KIKO 98', bg: '#0b4f52', height: 700, sizes: { 0: 700, 1: 920, 2: 760 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 11. WINXP LUNA · XP.css 晴空个人志 (NO FAKE START TASKBAR — Dense 3-Column XP Portal!)
 // Powered by REAL vendored MIT botoxparty/XP.css!
 // Bright Bliss sky & emerald hills backdrop + top XP portal navbar + 7 refined
 // XP.css personal-website micro-widgets: Profile Card, 2003 Playlist, Mini Poll,
 // Tabbed Featured Gallery + Dual Progressbars, MSN Status, Scrollable Journal & 88x31 Ring!
 // ============================================================================
 function buildWinXpLunaTemplate() {
  const p1 = [];
  // Bespoke Bliss blue sky + rolling green hills backdrop
  p1.push(mkImg('xp-wall', '蓝天白云绿野背景', 'xp-bliss-wall', 0, 0, 1440, 960, {
   fit: 'cover', locked: true,
   variants: { 1: { w: 768, h: 1680 }, 2: { w: 390, h: 2040 } }
  }));

  // 1. Top XP Portal Navigation Header Window (replaces fake taskbar with real website header!)
  const xpNavHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">KIKO 2003 STUDIO — 蓝天绿野晴空个人志 (正版 MIT XP.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;align-items:center;justify-content:space-between;padding:4px 12px;margin:0">' +
     '<div style="display:flex;gap:8px"><button data-jump="0" style="font-weight:700">☀ 首页概览</button><button data-jump="1">🖼 作品画廊</button><button data-jump="1">📓 每日日记</button><button data-jump="1">♪ 2003 歌单</button><button data-jump="1">🔗 友链名录</button></div>' +
     '<span style="font-size:11.5px;color:#003399;font-weight:700">✦ 借用 XP.css 经典蓝白边框 · 无假任务栏</span>' +
    '</div>' +
   '</div>';

  // 2. Left Column Top: Author Profile XP Card (native avatar + online badge + tags!)
  const xpProf = mkFrame('xp-prof', 'WinXP 站长档案卡 (XP.css)', 52, 98, 314, 344, {
   color: '#ece9d8', r: 8, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 98, w: 354, h: 344 }, 2: { x: 10, y: 94, w: 370, h: 330 } }
  });
  const xpProfTb = mkEmbed('xp-ptb', '档案标题栏', 0, 0, 314, 28,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">站长名片 · Profile</div><div class="title-bar-controls"><button aria-label="Close"></button></div></div>',
   { parent: xpProf.id, layoutFill: true }
  );
  const xpProfBd = mkFrame('xp-pbd', '档案主体', 0, 0, 314, 312, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 12, flowAlign: 'center', phoneStack: false, frameFitH: false, parent: xpProf.id, layoutFill: true
  });
  const xpProfBtns = mkEmbed('xp-pbt', '档案按钮', 0, 0, 290, 34,
   '<div style="display:flex;gap:8px;justify-content:center;width:100%"><button data-jump="1" style="font-weight:700">浏览画廊 ↗</button><button>发送消息</button></div>',
   { parent: xpProfBd.id, layoutFill: true }
  );
  p1.push(
   xpProf, xpProfTb, xpProfBd,
   mkImg('xp-ava', '晴空玻璃头像', 'aurora-avatar', 0, 0, 96, 96, { r: 8, stroke: 2, edge: '#7f9db9', parent: xpProfBd.id }),
   mkText('xp-pname', '昵称', 'KIKO_2003  (Online)', 0, 0, 14, 280, 20, { weight: 700, color: '#003399', align: 'center', lh: 20, parent: xpProfBd.id, layoutFill: true }),
   mkText('xp-pbio', '简介', '热爱千禧年晴空视觉、工业硬件摄影与独立个人网站，把每件作品放进清透的蓝白小窗。', 0, 0, 12, 280, 56, { color: '#333333', align: 'center', lh: 19, parent: xpProfBd.id, layoutFill: true }),
   mkText('xp-ptags', '个人标签', '[ 摄影 ]  ·  [ 硬件设计 ]  ·  [ 2003 夏 ]', 0, 0, 11.5, 280, 24, { font: 'Courier New', weight: 700, color: '#0055aa', bg: '#ffffff', stroke: 1, edge: '#7f9db9', r: 4, align: 'center', lh: 24, parent: xpProfBd.id, layoutFill: true }),
   xpProfBtns
  );

  // 3. Left Column Mid: 2003 Playlist Audio Player XP Widget
  const xpMusicHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">♪ 2003 音乐盒 · Playlist</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;padding:10px">' +
     '<div style="background:#fff;border:1px solid #7f9db9;padding:7px 9px;font-size:12px;line-height:1.7">' +
      '<div style="color:#003399;font-weight:700">▶ 01. Bliss Morning (03:24)</div>' +
      '<div>&nbsp;&nbsp; 02. Summer Cloud 2003 (04:12)</div>' +
      '<div>&nbsp;&nbsp; 03. Blue Sky Horizon (02:58)</div>' +
     '</div>' +
     '<div class="field-row"><label for="xp-vol">音量</label><input id="xp-vol" type="range" min="0" max="100" value="80" style="flex:1"></div>' +
     '<div style="display:flex;gap:6px;justify-content:center"><button>|◀</button><button style="font-weight:700">▶ 播放</button><button>■ 停止</button><button>▶|</button></div>' +
    '</div>' +
   '</div>';

  // 4. Left Column Bottom: Visitor Mini Poll XP Widget
  const xpPollHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">访客小调查 · Mini Poll</div><div class="title-bar-controls"><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:7px;padding:10px;font-size:12px">' +
     '<div style="font-weight:700;color:#003399">你最喜欢哪个页面小组件？</div>' +
     '<div class="field-row"><input id="xpp-1" type="radio" name="xpp" checked><label for="xpp-1">蓝白 XP 标签页作品窗</label></div>' +
     '<div class="field-row"><input id="xpp-2" type="radio" name="xpp"><label for="xpp-2">2003 怀旧音乐盒</label></div>' +
     '<div class="field-row"><input id="xpp-3" type="radio" name="xpp"><label for="xpp-3">滚轮碎念日记本</label></div>' +
     '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto"><span style="color:#555;font-size:11px">已有 312 人参与</span><button data-jump="1" style="font-weight:700">投票</button></div>' +
    '</div>' +
   '</div>';

  // 5. Center Column Main: Tabbed Featured Works Window + Dual Green Progress Bars!
  const xpMain = mkFrame('xp-main', 'WinXP 精选作品窗 (XP.css)', 384, 98, 594, 590, {
   color: '#ece9d8', r: 8, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 460, w: 728, h: 520 }, 2: { x: 10, y: 440, w: 370, h: 500 } }
  });
  const xpMainTop = mkEmbed('xp-mtop', 'XP 标题与标签头', 0, 0, 594, 174,
   '<div style="width:100%">' +
    '<div class="title-bar"><div class="title-bar-text">Featured Portfolio — 精选作品与进度</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="padding:12px 14px 6px">' +
     '<menu role="tablist" style="margin:0 0 10px"><button aria-selected="true">精选展品</button><button>摄影日志</button><button>收藏清单</button></menu>' +
     '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
      '<div><div style="font-size:16.5px;font-weight:700;color:#003399">晴空下的工业设计与个人档案馆</div><div style="font-size:12px;color:#444;margin-top:3px">点击下方高清实拍可呼出全屏灯箱 · 所有组件自由拖拽编辑</div></div>' +
      '<button data-jump="1" style="font-weight:700">打开画廊 ↗</button>' +
     '</div>' +
    '</div>' +
   '</div>',
   { parent: xpMain.id, layoutFill: true }
  );
  const xpHeroBox = mkFrame('xp-hbox', 'XP 主图与进度内框', 0, 0, 594, 386, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 14, flowAlign: 'start', phoneStack: false, frameFitH: false,
   parent: xpMain.id, layoutFill: true
  });
  const xpHeroImg = mkImg('xp-art', '2003 硬件实拍作品图', 'dark-hardware', 0, 0, 566, 266, {
   r: 4, stroke: 1, edge: '#7f9db9', parent: xpHeroBox.id, layoutFill: true, lightbox: true, variants: { 2: { h: 176 } }
  });
  const xpProg = mkEmbed('xp-prog', 'XP 双绿色分段进度条', 0, 0, 566, 78,
   '<div style="display:flex;flex-direction:column;gap:8px;width:100%">' +
    '<div style="display:flex;align-items:center;gap:10px"><span style="font-size:11.5px;color:#222;width:128px">2026 作品集归档：</span><progress max="100" value="88" style="flex:1"></progress><b style="font-size:11.5px;color:#003399;width:34px;text-align:right">88%</b></div>' +
    '<div style="display:flex;align-items:center;gap:10px"><span style="font-size:11.5px;color:#222;width:128px">胶片与器物图库：</span><progress max="100" value="74" style="flex:1"></progress><b style="font-size:11.5px;color:#003399;width:34px;text-align:right">74%</b></div>' +
   '</div>',
   { parent: xpHeroBox.id, layoutFill: true }
  );
  const xpMainFoot = mkEmbed('xp-mft', 'XP 状态栏', 0, 0, 594, 24,
   '<div class="status-bar" style="width:100%"><p class="status-bar-field">Bliss Personal Portal</p><p class="status-bar-field">正版 MIT XP.css</p><p class="status-bar-field">离线零外链</p></div>',
   { parent: xpMain.id, layoutFill: true }
  );

  // 6. Center Column Bottom: 88x31 Web Ring & Marquee Window
  const xpStampsWin = mkFrame('xp-stwin', 'WinXP 友链徽章与跑马灯窗 (XP.css)', 384, 704, 594, 232, {
   color: '#ece9d8', r: 8, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 6, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 1000, w: 728, h: 210 }, 2: { x: 10, y: 960, w: 370, h: 220 } }
  });
  const xpStTb = mkEmbed('xp-sttb', 'XP 友链标题栏', 0, 0, 594, 28,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">My Friends &amp; 88×31 Web Ring</div><div class="title-bar-controls"><button aria-label="Close"></button></div></div>',
   { parent: xpStampsWin.id, layoutFill: true }
  );
  const xpStBody = mkFrame('xp-stbd', 'XP 徽章主体', 0, 0, 594, 192, {
   color: 'transparent', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 14, flowAlign: 'center', phoneStack: false, frameFitH: false,
   parent: xpStampsWin.id, layoutFill: true
  });
  const xpStRow = mkFrame('xp-strow', 'XP 徽章排', 0, 0, 560, 36, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 0, flowAlign: 'center', phoneStack: false, frameFitH: true,
   parent: xpStBody.id, layoutFill: true
  });

  // 7. Right Column Top: MSN Status & Settings XP Widget
  const xpMsnHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">MSN 动态与访客设定</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:9px;padding:10px">' +
     '<div style="background:#fff;border:1px solid #7f9db9;border-radius:4px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center">' +
      '<div><b style="color:#003399;font-size:12.5px">● 当前签名</b><div style="font-size:11.5px;color:#444;margin-top:2px">在蓝天绿野里做一页清爽小站 ☀</div></div>' +
      '<button data-jump="1">打招呼</button>' +
     '</div>' +
     '<fieldset style="margin:0"><legend>站点体验开关 (XP.css)</legend>' +
      '<div class="field-row"><input id="xp-c1" type="checkbox" checked><label for="xp-c1">开启点击星火动效 (Click Spark)</label></div>' +
      '<div class="field-row"><input id="xp-c2" type="checkbox" checked><label for="xp-c2">允许好友互换 88×31 徽章</label></div>' +
      '<div class="field-row"><input id="xp-c3" type="checkbox" checked><label for="xp-c3">开启作品高清灯箱预览</label></div>' +
     '</fieldset>' +
    '</div>' +
   '</div>';

  // 8. Right Column Bottom: Scrollable 2003 Journal XP Widget
  const xpDiaryHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">每日碎念 · Journal (滚轮滑动 ↕)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0;padding:10px">' +
     '<div style="flex:1;min-height:0;max-height:425px;overflow-y:auto;background:#fff;border:1px solid #7f9db9;padding:10px;font-size:12px;line-height:1.65;color:#111">' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dashed #b9c9dd"><b style="color:#003399">2026.12.26 · 去掉任务栏，升级 7 个小组件！</b><br>不再假装操作系统桌面，而是用正版 MIT <b>XP.css</b> 亮蓝边框做一套清爽规整的三栏个人志。</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dashed #b9c9dd"><b style="color:#003399">2026.12.22 · 左侧新增音乐盒与小调查</b><br>加上了 2003 怀旧歌单播放器和访客趣味投票，每一个窗口的内容都扎实饱满。</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dashed #b9c9dd"><b style="color:#003399">2026.12.18 · 清晰黑字按钮与双进度条</b><br>修复了 XP.css 按钮文字对比度，配合两条经典绿色分段进度条，阅读体验非常舒适。</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dashed #b9c9dd"><b style="color:#003399">2026.12.14 · 工业硬件实拍灯箱</b><br>中间主窗展示高质感铝制旋钮实拍，单击即可呼出全屏模糊灯箱欣赏细节。</p>' +
      '<p style="margin:0 0 9px;padding-bottom:7px;border-bottom:1px dashed #b9c9dd"><b style="color:#003399">2026.12.09 · 顶部站点导航条</b><br>用真正的网页导航条替代假任务栏，点击即可跳转作品画廊二级页。</p>' +
      '<p style="margin:0"><b style="color:#003399">2026.12.05 · 100% 离线打包导出</b><br>一键导出静态 ZIP 自动包含 assets/kit-xp.css 与蓝天绿野壁纸。</p>' +
     '</div>' +
     '<div style="display:flex;justify-content:flex-end;gap:8px"><button data-jump="1" style="font-weight:700">进入作品画廊</button><button>签写留言</button></div>' +
    '</div>' +
   '</div>';

  p1.push(
   mkEmbed('xp-nav', 'WinXP 顶部导航栏 (XP.css)', 52, 16, 1336, 68, xpNavHtml, { variants: { 1: { x: 20, w: 728 }, 2: { x: 10, w: 370 } } }),
   mkEmbed('xp-music', 'WinXP 音乐盒小组件 (XP.css)', 52, 458, 314, 240, xpMusicHtml, { variants: { 1: { x: 394, y: 98, w: 354, h: 240 }, 2: { x: 10, y: 1200, w: 370, h: 240 } } }),
   mkEmbed('xp-poll', 'WinXP 访客小调查 (XP.css)', 52, 714, 314, 222, xpPollHtml, { variants: { 1: { hidden: true }, 2: { x: 10, y: 1460, w: 370, h: 210 } } }),
   xpMain, xpMainTop, xpHeroBox, xpHeroImg, xpProg, xpMainFoot,
   xpStampsWin, xpStTb, xpStBody, xpStRow,
   mkImg('xp-st1', '98 徽章', 'stamp-98', 0, 0, 88, 31, { fit: 'contain', parent: xpStRow.id }),
   mkImg('xp-st2', 'Navi 徽章', 'stamp-navi', 0, 0, 88, 31, { fit: 'contain', parent: xpStRow.id }),
   mkImg('xp-st3', 'Aurora 徽章', 'stamp-aurora', 0, 0, 88, 31, { fit: 'contain', parent: xpStRow.id }),
   mkText('xp-mq', 'XP 蓝色无线跑马灯', '☀  KIKO 2003 STUDIO · BORROWING REAL MIT XP.CSS FRAMES (NO FAKE TASKBAR) · CLICK ANY GALLERY PHOTO FOR LIGHTBOX   ', 0, 0, 11.5, 560, 28, {
    weight: 700, color: '#003399', bg: '#ffffff', stroke: 1, edge: '#7f9db9', r: 4, lh: 28,
    marquee: 'left', marqueeSpeed: 18, marqueePause: true, parent: xpStBody.id, layoutFill: true
   }),
   mkText('xp-hint', '访客计数', 'VISITORS: 0 2 0 0 3 8   ·   XP.CSS PERSONAL PORTAL   ·   100% OFFLINE', 0, 0, 11, 560, 22, { font: 'Courier New', weight: 700, color: '#444444', align: 'center', lh: 22, parent: xpStBody.id, layoutFill: true }),
   mkEmbed('xp-msn', 'WinXP MSN 动态窗 (XP.css)', 996, 98, 392, 260, xpMsnHtml, { variants: { 1: { x: 20, y: 1230, w: 728, h: 220 }, 2: { x: 10, y: 1690, w: 370, h: 260 } } }),
   mkEmbed('xp-diary', 'WinXP 滚轮碎念日记 (XP.css)', 996, 374, 392, 562, xpDiaryHtml, { variants: { 1: { x: 20, y: 1468, w: 728, h: 360 }, 2: { hidden: true } } })
  );

  // Page 2: XP 作品画廊
  const xpP2Html =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">My Pictures — 2003 作品画廊 (XP.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="padding:14px;display:flex;justify-content:space-between;align-items:center">' +
     '<div><b style="font-size:15px;color:#003399">Windows XP 蓝天绿野作品画廊</b><div style="font-size:12px;color:#444;margin-top:4px">点击下方图版可全屏灯箱细看，整站借用正版 MIT XP.css 离线构建。</div></div>' +
     '<button data-jump="0" style="font-weight:700">← 返回 XP 个人志</button>' +
    '</div>' +
   '</div>';
  const p2 = [
   mkImg('xp-p2wall', '蓝天绿野壁纸', 'xp-bliss-wall', 0, 0, 1440, 860, { fit: 'cover', locked: true, variants: { 1: { w: 768 }, 2: { w: 390 } } }),
   mkEmbed('xp-p2win', 'XP 画廊窗口', 160, 44, 1120, 140, xpP2Html, { variants: { 1: { x: 20, w: 728 }, 2: { x: 10, w: 370, h: 170 } } }),
   mkImg('xp-p2im1', '画廊作品1', 'dark-hardware', 160, 210, 548, 420, { r: 6, stroke: 2, edge: '#ffffff', lightbox: true, variants: { 1: { x: 20, w: 728, h: 300 }, 2: { x: 10, y: 234, w: 370, h: 220 } } }),
   mkImg('xp-p2im2', '画廊作品2', 'editorial-arch', 732, 210, 548, 420, { r: 6, stroke: 2, edge: '#ffffff', lightbox: true, variants: { 1: { x: 20, y: 530, w: 728, h: 300 }, 2: { x: 10, y: 472, w: 370, h: 220 } } })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-winxp-luna-v1',
   name: 'WINXP LUNA · XP.css 晴空个人志',
   siteTitle: 'KIKO 2003 — XP.css 蓝天绿野个人志',
   siteDescription: '借用正版 MIT XP.css 蓝白边框打造的无任务栏三栏个人网站：顶部站点导航、站长档案卡、2003 音乐盒、访客小调查、标签页精选作品窗、双绿进度条、MSN 动态与滚轮碎念日记。',
   cssKits: ['xp'],
   siteEffects: { clickFx: 'spark' },
   width: 1440,
   height: 960,
   styles: {},
   pages: [
    { id: 'xp-page-1', name: '晴空个人志', title: 'KIKO 2003 · XP.css', bg: '#3b7dd8', height: 960, sizes: { 0: 960, 1: 1850, 2: 2040 }, layers: p1 },
    { id: 'xp-page-2', name: 'XP 作品画廊', title: 'My Pictures · XP.css', bg: '#3b7dd8', height: 860, sizes: { 0: 860, 1: 880, 2: 740 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 12. MAC OS 7 · system.css 经典黑白志 (6 Refined Overlapping 1-Bit Website Modules!)
 // Powered by REAL vendored MIT sakofchit/system.css (3.9k★) — ZERO coffee cup!
 // Authentic 1-bit pixel stipple backdrop, sleek 1-bit website top nav bar,
 // 6 dense overlapping System 7 personal-website modules: Portfolio Index,
 // Happy Mac Scrapbook, Scrollable Essay, Author Colophon, 88x31 Links & Note Pad!
 // ============================================================================
 function buildMacClassicTemplate() {
  const macBgHtml = '<div style="width:100%;height:100%;pointer-events:none;background-color:#d8d8d8;background-image:radial-gradient(#000 0.85px,transparent 0),radial-gradient(#000 0.85px,#d8d8d8 0);background-size:4px 4px;background-position:0 0,2px 2px;opacity:0.35"></div>';

  // Top Crisp 1-Bit Personal Website Header Bar (site nav, NOT fake OS desktop!)
  const macMenuHtml =
   '<div style="width:100%;height:100%;background:#fff;border-bottom:2px solid #000;display:flex;align-items:center;justify-content:space-between;padding:0 24px;font-family:Chicago,Geneva,monospace;font-size:13px;font-weight:700;color:#000">' +
    '<div style="display:flex;align-items:center;gap:22px"><span style="display:inline-flex;align-items:center;gap:8px"><svg width="14" height="15" viewBox="0 0 14 16" fill="#000" aria-hidden="true"><path d="M9.6 1.2c.6-.7 1-1.7.9-2.6-.9.1-2 .6-2.6 1.3-.6.7-1.1 1.7-.9 2.6 1 .1 2-.5 2.6-1.3zm2.1 7.2c0-1.9 1.6-2.9 1.6-2.9-.9-1.3-2.3-1.5-2.8-1.5-1.2-.1-2.3.7-2.9.7-.6 0-1.5-.7-2.5-.7-1.3 0-2.5.7-3.1 1.9-1.3 2.3-.3 5.7 1 7.6.6.9 1.4 2 2.4 1.9 1 0 1.3-.6 2.5-.6 1.2 0 1.5.6 2.5.6 1 0 1.7-.9 2.3-1.9.7-1.1 1-2.1 1-2.2 0-.1-2-.8-2-2.9z" transform="translate(0 1.4) scale(0.95)"/></svg>KIKO MONO ARCHIVE</span><span>Directory</span><span>Scrapbook</span><span>Essays</span><span>Guestbook</span><span>Colophon</span></div>' +
    '<div style="display:flex;align-items:center;gap:14px"><span>1-Bit Edition</span><span>system.css · MIT</span></div>' +
   '</div>';

  // Module 1 (Upper-Left): Structured Monochrome Portfolio Index
  const macHdHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><button aria-label="Close" class="close"></button><h1 class="title">Portfolio · 作品目录</h1><button aria-label="Resize" class="resize"></button></div>' +
    '<div class="details-bar"><span>6 works</span><span>1-Bit Archive</span><span>1984—2026</span></div>' +
    '<div class="window-pane" style="flex:1;padding:12px 14px;display:flex;flex-direction:column;gap:8px;font-size:12.5px">' +
     '<div style="display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px solid #000"><b>01. Type Specimen 1984</b><span>Typography</span></div>' +
     '<div style="display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px dotted #000"><b>02. Happy Mac 1-Bit Icons</b><span>Pixel Art</span></div>' +
     '<div style="display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px dotted #000"><b>03. Monochrome Print Zine</b><span>Editorial</span></div>' +
     '<div style="display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px dotted #000"><b>04. HyperCard Web Stack</b><span>Interactive</span></div>' +
     '<div style="display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px dotted #000"><b>05. Analog Tape Loops</b><span>Sound</span></div>' +
     '<div style="display:flex;justify-content:space-between;padding:6px 4px"><b>06. Offline Site Colophon</b><span>Archive</span></div>' +
     '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;border-top:2px solid #000;padding-top:10px">' +
      '<span style="font-size:11.5px">Click to enter HyperCard</span>' +
      '<button class="btn btn-default" data-jump="1">Open Stack ↗</button>' +
     '</div>' +
    '</div>' +
   '</div>';

  // Module 2 (Center-Overlap): Scrapbook featuring bespoke 1-bit Happy Mac art
  const scrapWin = mkFrame('mac-scrap', 'Mac OS 7 剪贴簿展窗 (system.css)', 448, 92, 454, 466, {
   color: '#ffffff', r: 0, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 420, w: 728, h: 460 }, 2: { x: 10, y: 420, w: 370, h: 410 } }
  });
  const scrapTb = mkEmbed('mac-stb', '剪贴簿标题栏', 0, 0, 454, 36,
   '<div class="title-bar" style="width:100%"><button aria-label="Close" class="close"></button><h1 class="title">Scrapbook — 1-Bit Studio</h1><button aria-label="Resize" class="resize"></button></div>',
   { parent: scrapWin.id, layoutFill: true }
  );
  const scrapBody = mkFrame('mac-sbd', '剪贴簿画布区', 0, 0, 454, 368, {
   color: '#ffffff', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 12, flowAlign: 'center', phoneStack: false, frameFitH: false,
   parent: scrapWin.id, layoutFill: true
  });
  const scrapImg = mkImg('mac-art', '1-bit Happy Mac 经典插画', 'mac-1bit-art', 0, 0, 426, 330, {
   r: 0, fit: 'contain', stroke: 2, edge: '#000000', parent: scrapBody.id, layoutFill: true, lightbox: true,
   variants: { 2: { h: 256 } }
  });
  const scrapFoot = mkEmbed('mac-sft', '剪贴簿翻页栏', 0, 0, 454, 56,
   '<div style="border-top:2px solid #000;padding:8px 14px;display:flex;justify-content:space-between;align-items:center;font-size:12px">' +
    '<span><b>1 / 4</b> · Happy Mac (1-Bit)</span>' +
    '<div style="display:flex;gap:8px"><button class="btn">◀ Prev</button><button class="btn btn-default" data-jump="1">Next ▶</button></div>' +
   '</div>',
   { parent: scrapWin.id, layoutFill: true }
  );

  // Module 3 (Upper-Right, completely unclipped!): ReadMe.txt TeachText Scrollable Essay
  const macReadHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><button aria-label="Close" class="close"></button><h1 class="title">ReadMe.txt — 站长随笔</h1><button aria-label="Resize" class="resize"></button></div>' +
    '<div class="details-bar"><span>Monochrome Essay</span><span>Scroll ↕</span></div>' +
    '<div class="window-pane" style="flex:1;min-height:0;max-height:385px;overflow-y:auto;padding:15px;font-size:12.5px;line-height:1.7">' +
     '<h3 style="margin:0 0 8px">1-Bit Monochrome Personal Web.</h3>' +
     '<p style="margin:0 0 11px">这是一套借用正版 MIT 开源 <b>sakofchit/system.css</b>（3.9k★）条纹窗框搭建的经典黑白个人作品与随笔志，不是模拟电脑桌面，而是把 1-bit 极简黑白美学变成精致的网站小组件。</p>' +
     '<p style="margin:0 0 11px">全站包含 6 个错落有致的黑白模块：左上角作品目录、居中 Happy Mac 剪贴簿（支持灯箱大图）、右侧可滚动随笔、左下角作者自述、底部 88×31 友链与右下角访客便签。</p>' +
     '<p style="margin:0 0 11px">每个窗口都支持在 Webcraft 编辑器里自由拖动调整叠放层次，双击文字即可改写成你自己的个人主页、书单志或设计档案。</p>' +
     '<p style="margin:0 0 11px">彻底告别彩色咖啡杯等违和素材，整站从点阵底纹到 Happy Mac 像素插画统一保持纯正 1-bit 黑白反差。</p>' +
     '<p style="margin:0 0 11px">点击左下角「Open Portfolio Stack」或左上角「Open Stack」按钮，即可进入第二页 HyperCard 复古黑白展板。</p>' +
     '<p style="margin:0 0 11px">随时可点击顶部栏「CSS 主题」一键切换 98.css、XP.css、7.css 或导入本地任意外部 .css 样式文件，自由给画布上的任何图层绑定样式类名。</p>' +
     '<p style="margin:0 0 11px">经典 1-Bit 黑白点阵排版极耐看，非常适合摄影目录、平面作品集、书单笔记与独立数字出版志。</p>' +
     '<p style="margin:0">点击右上角导出 ZIP，自动打包 assets/kit-system.css 与全套 1-bit 资源，零外链永久运行。</p>' +
    '</div>' +
   '</div>';

  // Module 4 (Lower-Left): Author Profile & Colophon Standard Dialog
  const macAboutHtml =
   '<div class="standard-dialog" style="width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:16px;box-sizing:border-box">' +
    '<div>' +
     '<h2 class="dialog-text" style="margin:0 0 8px;font-size:17px">Author &amp; Colophon · 站长自述</h2>' +
     '<p class="dialog-text" style="margin:0 0 10px;font-size:12.5px;line-height:1.6">Independent visual designer &amp; pixel archivist. Crafting quiet 1-bit websites with MIT <b>system.css</b> pinstripes and crisp Chicago typography.</p>' +
     '<div style="border-top:1px solid #000;border-bottom:1px solid #000;padding:8px 0;font-size:12px;line-height:1.7">' +
      '<div>☑ Pure 1-Bit Monochrome Palette</div>' +
      '<div>☑ 6 Rich Overlapping Web Modules</div>' +
      '<div>☑ 100% Offline Static ZIP Export</div>' +
     '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:10px">' +
     '<button class="btn">Guestbook</button>' +
     '<button class="btn btn-default" data-jump="1">Open Portfolio Stack</button>' +
    '</div>' +
   '</div>';

  // Module 5 (Lower-Center): 88x31 Friend Links & 1-Bit Marquee Ticker Window
  const macLinksWin = mkFrame('mac-links', '1-Bit 友链与跑马灯小窗 (system.css)', 490, 582, 412, 314, {
   color: '#ffffff', r: 0, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 0, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: false,
   variants: { 1: { x: 20, y: 1560, w: 728, h: 240 }, 2: { x: 10, y: 1610, w: 370, h: 260 } }
  });
  const macLinksTb = mkEmbed('mac-ltb', '友链标题栏', 0, 0, 412, 34,
   '<div class="title-bar" style="width:100%"><button aria-label="Close" class="close"></button><h1 class="title">Links &amp; 88×31 Index</h1></div>',
   { parent: macLinksWin.id, layoutFill: true }
  );
  const macLinksBd = mkFrame('mac-lbd', '友链主体', 0, 0, 412, 274, {
   color: '#ffffff', layoutMode: 'column', flow: true, flowGap: 12, flowPad: 14, flowAlign: 'center', phoneStack: false, frameFitH: false,
   parent: macLinksWin.id, layoutFill: true
  });
  const macStampsRow = mkFrame('mac-srow', '徽章排', 0, 0, 380, 36, {
   color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'center', phoneStack: false, frameFitH: true,
   parent: macLinksBd.id, layoutFill: true
  });
  const macLinksLayers = [
   macLinksWin, macLinksTb, macLinksBd, macStampsRow,
   mkImg('mac-s1', '98 徽章', 'stamp-98', 0, 0, 88, 31, { fit: 'contain', parent: macStampsRow.id }),
   mkImg('mac-s2', 'Navi 徽章', 'stamp-navi', 0, 0, 88, 31, { fit: 'contain', parent: macStampsRow.id }),
   mkImg('mac-s3', 'Aurora 徽章', 'stamp-aurora', 0, 0, 88, 31, { fit: 'contain', parent: macStampsRow.id }),
   mkText('mac-mq', '黑白像素跑马灯', '★  KIKO MONO ARCHIVE   ·   1-BIT PIXEL PERSONAL WEBSITE   ·   POWERED BY MIT SYSTEM.CSS   ·   VISITOR NO. 001984   ', 0, 0, 11.5, 380, 28, {
    font: 'Courier New', weight: 700, color: '#ffffff', bg: '#000000', lh: 28,
    marquee: 'left', marqueeSpeed: 18, marqueePause: true, parent: macLinksBd.id, layoutFill: true
   }),
   mkText('mac-ltxt', '推荐独立站', '↗  unicodeangel.neocities.org — Y2K Pearl\n↗  killing-machine.neocities.org — 98.css\n↗  xxtsoft.top — Frutiger Aero Portal', 0, 0, 12, 380, 74, {
    font: 'Courier New', color: '#000000', bg: '#f4f4f4', stroke: 1, edge: '#000000', lh: 23, parent: macLinksBd.id, layoutFill: true
   }),
   mkText('mac-lcnt', '印记编号', 'EDITION: 1984—2026   |   COUNTER: 001984', 0, 0, 11, 380, 20, { font: 'Courier New', weight: 700, color: '#000000', align: 'center', lh: 20, parent: macLinksBd.id, layoutFill: true })
  ];

  // Module 6 (Lower-Right): Guestbook & Note Pad
  const macNoteHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><button aria-label="Close" class="close"></button><h1 class="title">Guestbook &amp; Note Pad</h1></div>' +
    '<div class="window-pane" style="flex:1;padding:14px;display:flex;flex-direction:column;justify-content:space-between;font-size:12px;line-height:1.6">' +
     '<div>' +
      '<div style="border-bottom:1px solid #000;padding-bottom:6px;margin-bottom:8px"><b>Recent Notes · 访客便签</b></div>' +
      '<div style="margin-bottom:6px">• <b>Sora:</b> 1-bit 黑白点阵与条纹标题栏太克制高级了！</div>' +
      '<div style="margin-bottom:6px">• <b>Kiko:</b> Happy Mac 剪贴簿配作品目录特别适合做设计档案。</div>' +
      '<div style="margin-bottom:8px">• <b>Navi:</b> 已互换 88×31 友链徽章，期待下一期 Zine！</div>' +
      '<div style="border-top:1px dotted #000;padding-top:6px"><b>TO-DO:</b> ☑ Build 1-bit site &nbsp; □ Draw icon pack &nbsp; □ Print zine</div>' +
     '</div>' +
     '<div style="border-top:2px solid #000;padding-top:8px;display:flex;justify-content:space-between;align-items:center">' +
      '<span>Page 1 of 8 · <b>001984</b></span>' +
      '<button class="btn" data-jump="1">Sign Guestbook</button>' +
     '</div>' +
    '</div>' +
   '</div>';

  const p1 = [
   mkEmbed('mac-bg', '经典 1-bit 黑白点阵底纹', 0, 0, 1440, 920, macBgHtml, { locked: true, variants: { 1: { w: 768, h: 1840 }, 2: { w: 390, h: 2040 } } }),
   mkEmbed('mac-bar', '1-bit 个人站顶部导航栏', 0, 0, 1440, 36, macMenuHtml, { variants: { 1: { w: 768 }, 2: { w: 390 } } }),
   mkEmbed('mac-hd', '作品目录窗 (system.css)', 46, 54, 388, 434, macHdHtml, { variants: { 1: { x: 20, y: 50, w: 728, h: 350 }, 2: { x: 10, y: 50, w: 370, h: 350 } } }),
   mkEmbed('mac-read', 'ReadMe.txt 随笔滚动窗 (system.css)', 918, 54, 474, 470, macReadHtml, { variants: { 1: { x: 20, y: 900, w: 728, h: 380 }, 2: { x: 10, y: 850, w: 370, h: 420 } } }),
   scrapWin, scrapTb, scrapBody, scrapImg, scrapFoot,
   mkEmbed('mac-about', '作者自述对话框 (system.css)', 46, 514, 412, 382, macAboutHtml, { variants: { 1: { x: 20, y: 1300, w: 728, h: 240 }, 2: { x: 10, y: 1290, w: 370, h: 300 } } }),
   ...macLinksLayers,
   mkEmbed('mac-note', 'Guestbook 便签窗 (system.css)', 918, 544, 474, 352, macNoteHtml, { variants: { 1: { hidden: true }, 2: { hidden: true } } })
  ];

  // Page 2: HyperCard Stack Portfolio
  const macP2Html =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><button aria-label="Close" class="close"></button><h1 class="title">HyperCard — Portfolio Stack (1 of 3)</h1><button aria-label="Resize" class="resize"></button></div>' +
    '<div class="window-pane" style="flex:1;padding:22px;display:flex;flex-direction:column;gap:14px">' +
     '<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">HyperCard 经典黑白作品卡片</h2><button class="btn btn-default" data-jump="0">← Return to Archive</button></div>' +
     '<p style="margin:0;line-height:1.7">借用正版 MIT <b>system.css</b> 驱动的复古 1-Bit 个人作品志，点击下方插画可呼出全屏灯箱细看像素细节。</p>' +
    '</div>' +
   '</div>';
  const p2 = [
   mkEmbed('mac-p2bg', '黑白点阵底纹', 0, 0, 1440, 860, macBgHtml, { locked: true, variants: { 1: { w: 768 }, 2: { w: 390 } } }),
   mkEmbed('mac-p2bar', '顶部导航栏', 0, 0, 1440, 36, macMenuHtml, { variants: { 1: { w: 768 }, 2: { w: 390 } } }),
   mkEmbed('mac-p2w', 'HyperCard 窗口', 220, 68, 1000, 214, macP2Html, { variants: { 1: { x: 20, w: 728 }, 2: { x: 10, w: 370, h: 250 } } }),
   mkImg('mac-p2im', 'Happy Mac 1-Bit 原图', 'mac-1bit-art', 220, 308, 1000, 480, { r: 0, fit: 'contain', stroke: 2, edge: '#000000', color: '#ffffff', lightbox: true, variants: { 1: { x: 20, w: 728, h: 360 }, 2: { x: 10, y: 338, w: 370, h: 260 } } })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-mac-classic-v1',
   name: 'MAC OS 7 · system.css 经典黑白志',
   siteTitle: 'Kiko Mono Archive — 1-Bit system.css 个人志',
   siteDescription: '借用正版 MIT system.css 条纹窗框打造的 1-Bit 黑白重叠个人作品志（无假桌面）：顶部 1-Bit 站点导航、6 枚高密度重叠窗口、作品目录、Happy Mac 剪贴簿、随笔滚动窗与友链便签。',
   cssKits: ['system'],
   width: 1440,
   height: 920,
   styles: {},
   pages: [
    { id: 'mac-page-1', name: '黑白档案首页', title: 'Kiko Mono Archive · system.css', bg: '#d8d8d8', height: 920, sizes: { 0: 920, 1: 1840, 2: 2040 }, layers: p1 },
    { id: 'mac-page-2', name: 'HyperCard Stack', title: 'HyperCard · Kiko Mono Archive', bg: '#d8d8d8', height: 860, sizes: { 0: 860, 1: 760, 2: 680 }, layers: p2 }
   ]
  };
 }
 window.modernPortfolioTemplate = buildModernPortfolioTemplate();
 window.cargoLookbookTemplate = buildCargoLookbookTemplate();
 window.auroraNoirTemplate = buildAuroraNoirTemplate();
 window.naviAngelTemplate = buildNaviAngelTemplate();
 window.win7AeroTemplate = buildWin7AeroTemplate();
 window.win98ArchiveTemplate = buildWin98ArchiveTemplate();
 window.winXpLunaTemplate = buildWinXpLunaTemplate();
 window.macClassicTemplate = buildMacClassicTemplate();
 window.monoSplitTemplate = buildMonoSplitTemplate();
 window.kineticEditorialTemplate = buildKineticEditorialTemplate();
 window.shiroPaperTemplate = buildShiroPaperTemplate();
 window.starterLayoutTemplates = [buildStarterPortfolioGrid(), buildStarterEditorialSplit(), buildStarterBioCard()];
})();
