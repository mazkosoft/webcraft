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

 // ============================================================================
 // 7. WIN7 AERO · 7.css 极光玻璃桌面 (Inspired by xxtsoft.top + SpaceHey #106466!)
 // Powered by REAL vendored MIT khang-nd/7.css!
 // Luminous Frutiger Aurora teal-cyan-emerald wallpaper behind genuine 7.css
 // .window.glass.active translucent Aero Glass windows, glowing caption buttons,
 // animated glossy green Aero progressbars, scrollable glass log & Lightbox.
 // ============================================================================
 function buildWin7AeroTemplate() {
  const mkEmbed = (idKey, name, x, y, w, h, html, opts = {}) => ({
   id: uid(idKey), kind: 'embed', name, x, y, w, h, r: 0, opacity: 100, rotation: 0,
   color: 'transparent', head: '', html, css: opts.css || '', js: '', inlineKit: true, ...opts
  });

  const p1 = [];
  // Luminous Frutiger Aurora Wallpaper Ribbons (cyan / emerald / cobalt aurora glow!)
  p1.push(
   mkRect('w7-aur1', '极光蓝绿光带', -80, -60, 960, 620, {
    color: 'transparent', r: 300,
    paints: [radBg('#1ef0d8', '#062638', 42, 38, 65, 65, { startAlpha: 42, endAlpha: 0 })],
    variants: { 1: { w: 620, h: 460 }, 2: { w: 390, h: 360 } }
   }),
   mkRect('w7-aur2', '极光深海钴蓝光晕', 520, 140, 980, 680, {
    color: 'transparent', r: 320,
    paints: [radBg('#38a3ff', '#071b2e', 55, 48, 68, 68, { startAlpha: 46, endAlpha: 0 })],
    variants: { 1: { x: 220, w: 580, h: 520 }, 2: { x: 0, y: 240, w: 390, h: 420 } }
   }),
   mkRect('w7-aur3', '极光翡翠微光', 260, 480, 880, 440, {
    color: 'transparent', r: 260,
    paints: [radBg('#34d399', '#051d28', 50, 50, 65, 65, { startAlpha: 30, endAlpha: 0 })],
    variants: { 1: { x: 80, w: 600 }, 2: { x: 0, y: 540, w: 390 } }
   })
  );

  // Main Windows 7 Aero Glass Explorer Window (REAL 7.css .window.glass.active!)
  const w7MainHtml =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar">' +
     '<div class="title-bar-text">Aurora Explorer — 极光数字工坊 (Windows 7 Aero)</div>' +
     '<div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div>' +
    '</div>' +
    '<ul role="menubar" style="margin:0">' +
     '<li role="menuitem" tabindex="0">首页(H)</li>' +
     '<li role="menuitem" tabindex="0">作品(W)</li>' +
     '<li role="menuitem" tabindex="0">多媒体(M)</li>' +
     '<li role="menuitem" tabindex="0">关于(A)</li>' +
    '</ul>' +
    '<div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:12px;min-height:0">' +
     '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">' +
      '<div><div style="font-size:18px;font-weight:700;color:#0b2a4a">欢迎来到极光 Aero 个人站</div><div style="font-size:12px;color:#475569;margin-top:2px">由正版 MIT 开源 <b>7.css</b> 原生渲染毛玻璃窗框、发光控件与绿色进度条</div></div>' +
      '<div style="display:flex;gap:6px"><button class="default" data-jump="1">浏览作品详录 ↗</button><button>关于本站</button></div>' +
     '</div>' +
     '<div style="flex:1;min-height:0;border:1px solid #b6c8dc;border-radius:4px;background:rgba(255,255,255,0.65);padding:12px;display:flex;flex-direction:column;gap:10px">' +
      '<div style="font-size:12px;font-weight:600;color:#0f4c81">● FEATURED HARDWARE &amp; UI ARCHIVE</div>' +
      '<div style="font-size:12.5px;line-height:1.65;color:#1e293b">本模板参考 <b>xxtsoft.top</b> 的 Windows Vista / 7 Aero 极光门户与 <b>SpaceHey #106466 Aero Dark</b> 极光通透视觉：背景是流动的青绿钴蓝极光，前景由正版 <code>7.css</code> 渲染真实半透明磨砂玻璃窗框、发光红/蓝标题按钮、动画绿进度条与内置滚动日志窗。</div>' +
      '<div style="margin-top:auto">' +
       '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#334155;margin-bottom:4px"><span>2026 个人作品集归档进度</span><b>82%</b></div>' +
       '<div role="progressbar" class="animate" aria-valuemin="0" aria-valuemax="100" aria-valuenow="82"><div style="width:82%"></div></div>' +
      '</div>' +
     '</div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">状态：在线 · Windows 7 Aero Glass</p><p class="status-bar-field">正版 MIT 7.css 驱动</p><p class="status-bar-field">离线零外链</p></div>' +
   '</div>';

  // Right Windows 7 Aero Glass Scrollable Updates & Media Window (REAL 7.css .window.glass.active + .has-scrollbar!)
  const w7SideHtml =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar">' +
     '<div class="title-bar-text">开发日志与动态 · Updates (滚轮滑动 ↕)</div>' +
     '<div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div>' +
    '</div>' +
    '<div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:10px;min-height:0">' +
     '<div class="has-scrollbar" style="flex:1;min-height:0;max-height:560px;overflow-y:auto;border:1px solid #b6c8dc;background:#fff;padding:10px;border-radius:3px;font-size:12px;line-height:1.6;color:#1e293b">' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.26 · 正版 7.css 接入</b><br>告别手搓假暗黑框！现在直接内置 MIT 开源 7.css、98.css、XP.css 与 Classic Mac OS system.css，并支持一键导入你自己的 .css 样式表。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.24 · Aero 极光通透玻璃</b><br>利用原生 <code>.window.glass.active</code> 配合背景青蓝极光，窗口边框呈现真实的 Windows 7 磨砂折射质感。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.20 · 区域内滚动与灯箱</b><br>鼠标放进本日志框即可用滚轮独立滚动；点击左下方的工业硬件实拍图可弹出全屏模糊灯箱。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.16 · Windows Media Player 风格</b><br>下方内嵌高光悬停换图 PLAY 按钮，鼠标悬停即点亮蓝晶高光状态，支持 PNG 与动图 GIF。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.14 · 自定义 .css 外部导入</b><br>不仅支持 7.css / 98.css / XP.css / system.css，还可以直接导入本地任意 .css 样式文件并实时绑定图层类名。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.12 · 透明气泡光标拖尾</b><br>内置 MIT 开源 tholman/cursor-effects 驱动透明水泡光标，移动鼠标即可看到柔和的 Aero 气泡漂浮。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0"><b style="color:#0369a1">2026.12.11 · 无缝跑马灯与复古字效</b><br>支持单行文字跑马灯、图片贴纸无限滚动带，以及 MF2FM 经典的波浪摇摆字与彩虹流光字。</p>' +
      '<p style="margin:0"><b style="color:#0369a1">2026.12.10 · 离线静态 ZIP 导出</b><br>点击右上角导出，自动打包 assets/kit-7.css 与所有实拍图，双击 index.html 永久运行。</p>' +
     '</div>' +
     '<div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#334155;margin-bottom:4px"><span>Aero 主题组件完成度</span><b>94%</b></div>' +
      '<div role="progressbar" class="animate" aria-valuemin="0" aria-valuemax="100" aria-valuenow="94"><div style="width:94%"></div></div>' +
     '</div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">5 条日志 · 可滚动</p><p class="status-bar-field">7.css</p></div>' +
   '</div>';

  // Bottom-Left Aero Hardware Showcase Window (pairs real 7.css glass frame with native Lightbox photo & Hover-Swap Play button!)
  const w7MediaShell = mkFrame('w7-media', 'Win7 媒体与实拍玻璃窗', 76, 428, 796, 366, {
   color: 'transparent', cssClass: 'window glass active',
   layoutMode: 'column', flow: true, flowGap: 10, flowPad: 14, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 410, w: 728, h: 320 }, 2: { x: 12, y: 430, w: 366, h: 310 } }
  });
  const w7MediaPhoto = mkImg('w7-photo', '工业铝制旋钮硬件实拍', 'dark-hardware', 0, 0, 768, 256, {
   r: 4, stroke: 1, edge: '#7ab2dc', parent: w7MediaShell.id, layoutFill: true, lightbox: true,
   variants: { 1: { h: 210 }, 2: { h: 184 } }
  });
  const w7MediaBar = mkFrame('w7-mbar', 'Aero 播放控制条', 0, 0, 768, 56, {
   color: 'transparent', r: 6, stroke: 1, edge: '#5cb4e8',
   paints: [
    { type: 'fill', target: 'shape', enabled: true, mode: 'normal', alpha: 76, color: '#0c2842', endColor: '#0c2842', angle: 180, radius: 0, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' },
    { type: 'backdrop', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: '#ffffff', endColor: '#ffffff', angle: 180, radius: 10, saturate: 140, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }
   ],
   layoutMode: 'row', flow: true, flowGap: 14, flowPad: 8, flowAlign: 'between', phoneStack: false, frameFitH: false,
   parent: w7MediaShell.id, layoutFill: true
  });
  const w7PlayBtn = mkImg('w7-play', '高光悬停换图播放按钮', 'gloss-play', 0, 0, 156, 40, {
   r: 6, fit: 'contain', parent: w7MediaBar.id, link: 1,
   hoverSource: 'gloss-play-hover', hoverSwapFade: true
  });
  const w7NowText = mkText('w7-now', '媒体播放提示', 'NOW PLAYING · FRUTIGER AURORA TAPE (2009)  ·  点击上方照片查看大图 ↗', 0, 0, 12, 480, 24, {
   font: 'Microsoft YaHei', weight: 600, color: '#e0f4ff', align: 'right', lh: 24, parent: w7MediaBar.id, layoutFill: true,
   variants: { 2: { size: 11 } }
  });

  // Bottom Win7 Aero Glass Taskbar
  const w7Taskbar = mkFrame('w7-task', 'Win7 Aero 透明任务栏', 0, 822, 1440, 46, {
   color: 'transparent',
   paints: [
    linBg('#164b74', '#061a2e', 180, [{ at: 48, color: '#0c3152', alpha: 84 }, { at: 52, color: '#061b30', alpha: 92 }]),
    { type: 'backdrop', target: 'shape', enabled: true, mode: 'normal', alpha: 100, color: '#ffffff', endColor: '#ffffff', angle: 180, radius: 14, saturate: 150, x: 0, y: 0, spread: 0, width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }
   ],
   stroke: 1, edge: '#6ec4f5',
   layoutMode: 'row', flow: true, flowGap: 16, flowPad: 14, flowAlign: 'between', phoneStack: false, frameFitH: false,
   variants: { 1: { w: 768 }, 2: { y: 1220, w: 390 } }
  });

  p1.push(
   mkEmbed('w7-main', 'Win7 Aero 极光主窗口 (7.css)', 76, 40, 796, 366, w7MainHtml, {
    variants: { 1: { x: 20, y: 24, w: 728, h: 368 }, 2: { x: 12, y: 18, w: 366, h: 396 } }
   }),
   mkEmbed('w7-side', 'Win7 Aero 滚动日志窗 (7.css)', 898, 40, 466, 754, w7SideHtml, {
    variants: { 1: { x: 20, y: 748, w: 728, h: 420 }, 2: { x: 12, y: 758, w: 366, h: 430 } }
   }),
   w7MediaShell, w7MediaPhoto, w7MediaBar, w7PlayBtn, w7NowText,
   w7Taskbar,
   mkText('w7-orb', 'Aero 开始按钮', '❖  Aurora Start   |   Explorer   |   Media Archive', 0, 0, 12.5, 420, 20, { weight: 700, color: '#e6f7ff', lh: 20, parent: w7Taskbar.id, link: 1 }),
   mkText('w7-clk', 'Aero 托盘时钟', '7.css · MIT   |   02:08 AM', 0, 0, 12, 240, 20, { font: 'Courier New', weight: 700, color: '#bae6fd', align: 'right', lh: 20, parent: w7Taskbar.id })
  );

  // Page 2: Aero 作品详录
  const w7P2Html =
   '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">Aero 作品详录 · Case Study (7.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:12px">' +
     '<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:20px;color:#0b2a4a">Windows 7 Aero 极光个人站档案</h2><button class="default" data-jump="0">← 返回极光桌面</button></div>' +
     '<p style="margin:0;font-size:13px;line-height:1.7;color:#1e293b">点击顶部栏「CSS 主题」可以随时切换 <b>98.css / XP.css / 7.css / system.css</b>，或者从本地导入任意 <code>.css</code> 样式表，并在右侧「自定义 CSS 类名」直接把任何图层绑定到开源样式类上。</p>' +
     '<div role="progressbar" class="animate" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div style="width:100%"></div></div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">正版 7.css · 100% 离线导出</p></div>' +
   '</div>';
  const p2 = [
   mkEmbed('w7-p2win', 'Win7 作品详录窗口', 160, 48, 1120, 260, w7P2Html, { variants: { 1: { x: 20, w: 728 }, 2: { x: 12, w: 366, h: 300 } } }),
   mkImg('w7-p2img', '作品详录实拍图', 'dark-hardware', 160, 336, 1120, 460, { r: 8, stroke: 1, edge: '#7ab2dc', lightbox: true, variants: { 1: { x: 20, w: 728, h: 340 }, 2: { x: 12, y: 368, w: 366, h: 220 } } })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-win7-aero-v1',
   name: 'WIN7 AERO · 7.css 极光玻璃桌面',
   siteTitle: 'Aurora 7 — Windows 7 Aero 极光玻璃个人站',
   siteDescription: '内置正版 MIT 开源 7.css 驱动的 Windows 7 Aero 极光玻璃个人网站（参考 xxtsoft.top 与 SpaceHey #106466）：磨砂玻璃窗、动画绿进度条、区域滚动日志与悬停换图。',
   cssKits: ['7'],
   siteEffects: { cursorFx: 'bubble' },
   width: 1440,
   height: 880,
   styles: {},
   pages: [
    { id: 'w7-page-1', name: '极光桌面', title: 'Aurora Explorer · 7.css', bg: '#071e30', height: 880, sizes: { 0: 880, 1: 1240, 2: 1280 }, layers: p1 },
    { id: 'w7-page-2', name: 'Aero 详录', title: '作品详录 · Aurora 7', bg: '#071e30', height: 860, sizes: { 0: 860, 1: 760, 2: 680 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 8. WIN98 · 正版 98.css 复古桌面 (Inspired by killing-machine.neocities.org & SpaceHey #4188!)
 // Powered by REAL vendored MIT jdan/98.css (11.6k★)!
 // Real 98.css windows, pixel Minimize/Maximize/Close controls, collapsible
 // ul.tree-view Explorer sidebar, real .sunken-panel scrollable Notepad diary,
 // 2 hover-swap pixel buttons, marquee status bar, wobble title & Tinkerbell sparkles!
 // ============================================================================
 function buildWin98ArchiveTemplate() {
  const mkEmbed = (idKey, name, x, y, w, h, html, opts = {}) => ({
   id: uid(idKey), kind: 'embed', name, x, y, w, h, r: 0, opacity: 100, rotation: 0,
   color: 'transparent', head: '', html, css: opts.css || '', js: '', inlineKit: true, ...opts
  });

  // Left Window: REAL 98.css Explorer Tree-View (inspired by killing-machine.neocities.org!)
  const w98TreeHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">Computer (C:)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">' +
     '<ul class="tree-view" style="flex:1;overflow-y:auto;margin:0;font-size:12px">' +
      '<li><b>My Computer</b><ul>' +
       '<li><details open><summary>Local Disk (C:)</summary><ul>' +
        '<li><details open><summary>MY_ROOM_98</summary><ul>' +
         '<li>index.htm</li><li>gallery.gif</li><li>webring.url</li>' +
        '</ul></details></li>' +
        '<li><details open><summary>PORTFOLIO</summary><ul>' +
         '<li>works.exe</li><li>stickers.png</li><li>guestbook.txt</li>' +
        '</ul></details></li>' +
       '</ul></details></li>' +
       '<li>Control Panel</li><li>Network Neighborhood</li>' +
      '</ul></li>' +
     '</ul>' +
     '<div class="field-row" style="justify-content:center"><button data-jump="1">打开 WORKS.EXE</button></div>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">6 object(s)</p><p class="status-bar-field">98.css</p></div>' +
   '</div>';

  // Right Window: REAL 98.css Notepad with REAL .sunken-panel Inner Scrollbox!
  const w98DiaryHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">DIARY_LOG.TXT - Notepad</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0">' +
     '<div style="font-size:11px;color:#222">File &nbsp; Edit &nbsp; Search &nbsp; Help &nbsp; (滚轮滑动下方凹陷滚动区 ↕)</div>' +
     '<div class="sunken-panel wc-98-scroll" style="flex:1;min-height:0;max-height:560px;overflow-y:auto;background:#fff;padding:10px;font-size:12px;line-height:1.6;color:#000">' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.26 · 02:05 AM</b><br>终于换成正版 MIT 开源 <b>jdan/98.css</b>（11.6k★）啦！每个像素边框、斜切高光、标题栏按钮和滚动条都是原汁原味的 Windows 98。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.24 · 11:15 PM</b><br>装上了 MF2FM 同款 Tinkerbell 魔法星尘光标拖尾，还有鼠标点击星火特效！全部离线内置，零外部 CDN。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.21 · 08:30 PM</b><br>中间窗口的 WORKS.EXE 与 WEB RING 是「图片悬停换图按钮」，鼠标放上去即刻切换形态，支持 PNG 与动态 GIF。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.18 · 04:05 PM</b><br>黄色状态条是无缝循环跑马灯（Marquee），悬停自动暂停方便阅读；上方标题使用了 MF2FM 波浪摇摆字特效。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.14 · 09:20 PM</b><br>点击顶部「CSS 主题」还能一键切换 XP.css、7.css、Classic Mac OS system.css，或者直接导入自己的 .css 文件！</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.12 · 10:05 PM</b><br>左侧的 Explorer 树形文件夹（tree-view）可以直接点击小箭头折叠或展开目录，还原老派桌面操作感。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.11 · 07:45 PM</b><br>如果你喜欢 killing-machine 或 SpaceHey 复古风，随时可以在顶部「CSS 主题」导入任何自定义 .css，并在右侧给图层填上类名。</p>' +
      '<p style="margin:0 0 10px;padding-bottom:8px;border-bottom:1px dotted #808080"><b>&gt;&gt; 1998.12.10 · 03:30 PM</b><br>支持直接上传动态 GIF 贴纸与透明 PNG 按钮，悬停换图无需手写一行 JavaScript。</p>' +
      '<p style="margin:0"><b>&gt;&gt; 1998.12.08 · 02:10 PM</b><br>导出静态 ZIP 后自动打包 assets/kit-98.css 与 cursor-effects.js，传到 Neocities 或 GitHub Pages 立刻上线。</p>' +
     '</div>' +
     '<section class="field-row" style="justify-content:flex-end"><button data-jump="1">进入作品册</button><button>签写留言</button></section>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">Ln 1, Col 1</p><p class="status-bar-field">MIT 98.css</p></div>' +
   '</div>';

  // Center Main Window Frame styled natively with cssClass: 'window' (98.css!)
  const centerWin = mkFrame('w98-w1', 'Win98 主主页窗口 (98.css)', 346, 36, 616, 736, {
   color: '#c0c0c0', r: 0, cssClass: 'window',
   layoutMode: 'column', flow: true, flowGap: 10, flowPad: 6, flowAlign: 'start', phoneStack: true, frameFitH: false,
   variants: { 1: { x: 20, y: 24, w: 728, h: 660 }, 2: { x: 10, y: 16, w: 370, h: 620 } }
  });
  const w1TitleBar = mkEmbed('w98-tb', '98.css 原生标题栏', 0, 0, 604, 24,
   '<div class="title-bar" style="width:100%"><div class="title-bar-text">C:\MY_ROOM_98.HTM — Microsoft Internet Explorer</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>',
   { parent: centerWin.id, layoutFill: true }
  );
  const w1Inner = mkFrame('w98-w1in', '主窗口凹陷内页 (sunken-panel)', 0, 0, 604, 650, {
   color: '#ffffff', r: 0, cssClass: 'sunken-panel',
   layoutMode: 'column', flow: true, flowGap: 12, flowPad: 14, flowAlign: 'start', phoneStack: true, frameFitH: true,
   parent: centerWin.id, layoutFill: true
  });
  const w1Title = mkText('w98-wob', 'MF2FM 波浪标题字', "★ WELCOME TO KIKO'S 1998 CYBER ROOM ★", 0, 0, 19, 560, 30, {
   font: 'Courier New', weight: 700, color: '#000080', align: 'center', lh: 30,
   anim: { textFx: 'wobble' }, parent: w1Inner.id, layoutFill: true, variants: { 2: { size: 14, lh: 22 } }
  });
  const w1Marquee = mkText('w98-mq', '复古无限跑马灯状态条', '✦ POWERED BY REAL MIT 98.CSS   ✦   MOVE CURSOR FOR TINKERBELL MAGIC SPARKLES   ✦   SCROLL NOTEPAD ON THE RIGHT   ✦   HOVER PIXEL BUTTONS BELOW!   ', 0, 0, 12, 560, 28, {
   font: 'Courier New', weight: 700, color: '#000080', bg: '#ffffcc', stroke: 1, edge: '#808080', lh: 28,
   marquee: 'left', marqueeSpeed: 18, marqueePause: true, parent: w1Inner.id, layoutFill: true
  });
  const btnRow = mkFrame('w98-btns', '悬停换图复古像素按钮排', 0, 0, 560, 56, {
   color: '#dfdfdf', r: 0, cssClass: 'sunken-panel',
   layoutMode: 'row', flow: true, flowGap: 14, flowPad: 6, flowAlign: 'center', phoneStack: false, frameFitH: true,
   parent: w1Inner.id, layoutFill: true
  });
  const btnWorks = mkImg('w98-bw', '悬停换图 · 作品集按钮', 'win98-btn-works', 0, 0, 142, 44, {
   r: 0, fit: 'contain', parent: btnRow.id, link: 1, hoverSource: 'win98-btn-works-hover', hoverSwapFade: false
  });
  const btnLinks = mkImg('w98-bl', '悬停换图 · 友链按钮', 'win98-btn-links', 0, 0, 142, 44, {
   r: 0, fit: 'contain', parent: btnRow.id, link: 1, hoverSource: 'win98-btn-links-hover', hoverSwapFade: false
  });
  const retroPhoto = mkImg('w98-photo', '复古画框相片', 'paper-still-life', 0, 0, 560, 344, {
   r: 0, stroke: 2, edge: '#808080', parent: w1Inner.id, layoutFill: true, lightbox: true,
   variants: { 1: { h: 260 }, 2: { h: 204 } }
  });
  const counterBar = mkText('w98-cnt', '复古访客计数器', '[ HIT COUNTER: 004188 ]  ·  98.CSS + MF2FM SPARKLES  ·  CLICK FOR SPARKS ✦', 0, 0, 11.5, 560, 26, {
   font: 'Courier New', weight: 700, color: '#00ff66', bg: '#000000', align: 'center', lh: 26,
   parent: w1Inner.id, layoutFill: true
  });
  const w1Status = mkEmbed('w98-stbar', '98.css 底部状态栏', 0, 0, 604, 24,
   '<div class="status-bar" style="width:100%"><p class="status-bar-field">Done</p><p class="status-bar-field">Internet Zone</p><p class="status-bar-field">jdan/98.css · MIT</p></div>',
   { parent: centerWin.id, layoutFill: true }
  );

  // Bottom Authentic 98.css Start Taskbar
  const taskbarHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;align-items:center;gap:8px;padding:3px 6px">' +
    '<button data-jump="1" style="font-weight:700;display:inline-flex;align-items:center;gap:5px;min-width:68px">⊞ Start</button>' +
    '<div class="status-bar" style="flex:1;margin:0"><p class="status-bar-field" style="font-weight:700">MY_ROOM_98.HTM</p><p class="status-bar-field">Computer (C:)</p><p class="status-bar-field">DIARY_LOG.TXT</p></div>' +
    '<div class="status-bar" style="margin:0"><p class="status-bar-field">✦ 02:05 AM</p></div>' +
   '</div>';

  const p1 = [
   mkEmbed('w98-tree', 'Win98 文件夹树窗口 (98.css)', 38, 36, 286, 736, w98TreeHtml, {
    variants: { 1: { x: 20, y: 706, w: 350, h: 360 }, 2: { x: 10, y: 656, w: 370, h: 280 } }
   }),
   centerWin, w1TitleBar, w1Inner, w1Title, w1Marquee, btnRow, btnWorks, btnLinks, retroPhoto, counterBar, w1Status,
   mkEmbed('w98-diary', 'Win98 凹陷滚轮记事本 (98.css)', 984, 36, 418, 736, w98DiaryHtml, {
    variants: { 1: { x: 390, y: 706, w: 358, h: 360 }, 2: { x: 10, y: 954, w: 370, h: 340 } }
   }),
   mkEmbed('w98-taskbar', 'Win98 原生开始任务栏 (98.css)', 0, 818, 1440, 42, taskbarHtml, {
    variants: { 1: { y: 1096, w: 768 }, 2: { y: 1316, w: 390 } }
   })
  ];

  // Page 2: 像素作品册 (REAL 98.css!)
  const p2WinHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><div class="title-bar-text">C:\WORKS.EXE — Pixel Gallery (98.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div>' +
    '<div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:10px">' +
     '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13px">欢迎来到 WORKS.EXE 像素与摄影展馆</b><button data-jump="0">← 返回 MY_ROOM_98.HTM</button></div>' +
     '<p style="margin:0;font-size:12px;line-height:1.6">通过 WORKS.EXE 悬停换图按钮跳转进入本页。整站采用正版 MIT 开源 98.css 渲染，双击任意窗口可修改文字或添加新的 98.css 控件。</p>' +
    '</div>' +
    '<div class="status-bar"><p class="status-bar-field">WORKS.EXE</p><p class="status-bar-field">98.css · MIT</p></div>' +
   '</div>';
  const p2 = [
   mkEmbed('w98-p2w', 'Win98 作品册窗口 (98.css)', 160, 40, 1120, 190, p2WinHtml, { variants: { 1: { x: 20, w: 728 }, 2: { x: 10, w: 370, h: 210 } } }),
   mkImg('w98-p2im', '展品大图', 'editorial-arch', 160, 250, 1120, 480, { r: 0, cssClass: 'sunken-panel', lightbox: true, variants: { 1: { x: 20, w: 728, h: 340 }, 2: { x: 10, y: 268, w: 370, h: 220 } } })
  ];

  return {
   schema: 'webcraft-study-1',
   id: 'tpl-win98-archive-v1',
   name: 'WIN98 · 正版 98.css 复古桌面',
   siteTitle: 'KIKO 98 — 正版 98.css 复古桌面个人站',
   siteDescription: '内置正版 MIT 开源 98.css（11.6k★，参考 killing-machine.neocities.org 与 SpaceHey #4188）：像素级树形资源管理器、凹陷滚轮记事本、悬停换图按钮与魔法星尘。',
   cssKits: ['98'],
   siteEffects: { cursorFx: 'fairyDust', clickFx: 'spark' },
   width: 1440,
   height: 870,
   styles: {},
   pages: [
    { id: 'w98-page-1', name: '桌面主页', title: 'MY_ROOM_98.HTM', bg: '#008080', height: 870, sizes: { 0: 870, 1: 1150, 2: 1370 }, layers: p1 },
    { id: 'w98-page-2', name: '像素作品册', title: 'WORKS.EXE · KIKO 98', bg: '#008080', height: 780, sizes: { 0: 780, 1: 680, 2: 560 }, layers: p2 }
   ]
  };
 }

 // ============================================================================
 // 9. MAC OS CLASSIC · 正版 system.css 经典苹果桌面 (MIT sakofchit/system.css)
 // ============================================================================
 function buildMacClassicTemplate() {
  const mkEmbed = (idKey, name, x, y, w, h, html, opts = {}) => ({
   id: uid(idKey), kind: 'embed', name, x, y, w, h, r: 0, opacity: 100, rotation: 0,
   color: 'transparent', head: '', html, css: opts.css || '', js: '', inlineKit: true, ...opts
  });
  const macHtml =
   '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column">' +
    '<div class="title-bar"><button aria-label="Close" class="close"></button><h1 class="title">Macintosh HD — Personal Archive</h1><button aria-label="Resize" class="resize"></button></div>' +
    '<div class="details-bar"><span>4 items</span><span>1989 KB in archive</span><span>system.css · MIT</span></div>' +
    '<div class="window-pane" style="flex:1;overflow-y:auto;padding:20px;line-height:1.7">' +
     '<h2 style="margin:0 0 10px">Hello from Classic Mac OS.</h2>' +
     '<p style="margin:0 0 16px">由正版 MIT 开源 <b>sakofchit/system.css</b>（3.9k★）渲染的经典 Macintosh System 6/7 黑白条纹桌面与 Chicago 复古字体风格。</p>' +
     '<section style="display:flex;gap:12px"><button class="btn btn-default">Selected Works</button><button class="btn">Read Notes</button></section>' +
    '</div>' +
   '</div>';
  return {
   schema: 'webcraft-study-1',
   id: 'tpl-mac-classic-v1',
   name: 'MAC OS · system.css 经典苹果桌面',
   siteTitle: 'Macintosh HD — Classic Mac OS 个人站',
   siteDescription: '内置正版 MIT 开源 system.css 驱动的复古苹果 System 6/7 黑白条纹桌面个人网站。',
   cssKits: ['system'],
   width: 1440,
   height: 860,
   styles: {},
   pages: [
    { id: 'mac-page-1', name: 'Macintosh HD', title: 'Macintosh HD', bg: '#d8d8d8', height: 860, sizes: { 0: 860, 1: 860, 2: 860 }, layers: [
     mkEmbed('mac-win', 'Classic Mac OS 主窗口 (system.css)', 260, 80, 920, 420, macHtml, { variants: { 1: { x: 24, w: 720 }, 2: { x: 12, w: 366 } } }),
     mkImg('mac-img', '静物摄影图版', 'paper-still-life', 260, 526, 920, 270, { r: 0, stroke: 2, edge: '#000000', lightbox: true, variants: { 1: { x: 24, w: 720 }, 2: { x: 12, w: 366, h: 200 } } })
    ] }
   ]
  };
 }

 window.modernPortfolioTemplate = buildModernPortfolioTemplate();
 window.cargoLookbookTemplate = buildCargoLookbookTemplate();
 window.win7AeroTemplate = buildWin7AeroTemplate();
 window.win98ArchiveTemplate = buildWin98ArchiveTemplate();
 window.macClassicTemplate = buildMacClassicTemplate();
 window.monoSplitTemplate = buildMonoSplitTemplate();
 window.kineticEditorialTemplate = buildKineticEditorialTemplate();
 window.shiroPaperTemplate = buildShiroPaperTemplate();
 window.starterLayoutTemplates = [buildStarterPortfolioGrid(), buildStarterEditorialSplit(), buildStarterBioCard()];
})();
