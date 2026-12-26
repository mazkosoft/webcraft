'use strict';
// Webcraft v1.9.0 CSS Import & Official MIT Retro OS CSS Kit Studio
// Powered by vendored MIT libraries (zero external CDN):
// - 98.css (jdan/98.css, 11.6k★ MIT) — Windows 98
// - XP.css (botoxparty/XP.css, 3.1k★ MIT) — Windows XP Luna
// - 7.css (khang-nd/7.css, 2.5k★ MIT) — Windows 7 Aero Glass
// - system.css (sakofchit/system.css, 3.9k★ MIT) — Classic Apple Mac OS (System 6/7)
// Plus arbitrary local .css file import, safe stage scoping (zero leakage into editor UI),
// per-layer cssClass binding, and clean unscoped <link> bundling on Offline ZIP export.

const CSS_KIT_META = [
 {
  id: '98', name: 'Windows 98', lib: '98.css', stars: '11.6k★ MIT',
  desc: '经典 3D 浮雕灰窗、深蓝渐变标题栏、树形文件夹与凹陷滚轮框。',
  chips: ['window', 'title-bar', 'window-body', 'sunken-panel', 'status-bar'],
  preview: '<div class="kitMini k98"><div class="ktb"><span>My_98.htm</span><i>×</i></div><div class="kbd"><b></b><u></u></div></div>'
 },
 {
  id: '7', name: 'Windows 7 Aero Glass', lib: '7.css', stars: '2.5k★ MIT',
  desc: '真透光 Aero 毛玻璃窗框、发光红蓝标题键与绿色动态进度条。',
  chips: ['window glass active', 'title-bar', 'window-body has-space', 'status-bar', 'has-scrollbar'],
  preview: '<div class="kitMini k7"><div class="ktb"><span>Aero Glass</span><i>×</i></div><div class="kbd"><div class="kbar"><i></i></div></div></div>'
 },
 {
  id: 'xp', name: 'Windows XP Luna', lib: 'XP.css', stars: '3.1k★ MIT',
  desc: '经典蓝绿 Luna 质感窗口、高光圆角蓝顶栏与橙边立体按钮。',
  chips: ['window', 'title-bar', 'window-body', 'sunken-panel', 'status-bar'],
  preview: '<div class="kitMini kxp"><div class="ktb"><span>Luna.exe</span><i>×</i></div><div class="kbd"><b></b><u></u></div></div>'
 },
 {
  id: 'system', name: 'Classic Mac OS 7', lib: 'system.css', stars: '3.9k★ MIT',
  desc: '经典 Macintosh System 6/7 黑白条纹顶栏与极简 1-Bit 像素美学。',
  chips: ['window', 'standard-dialog', 'title-bar', 'window-pane', 'btn'],
  preview: '<div class="kitMini kmac7"><div class="ktb"><em></em><span>Mac HD</span></div><div class="kbd"><b></b></div></div>'
 },
 {
  id: 'aqua', name: 'Mac OS X 10.4 Aqua', lib: 'aqua.css', stars: 'OS X Tiger',
  desc: '经典 Aqua 细条纹/拉丝铝窗框、红黄绿水滴彩球与果冻蓝按钮。',
  chips: ['aqua-window', 'aqua-metal', 'aqua-titlebar', 'aqua-btn primary', 'aqua-progress'],
  preview: '<div class="kitMini kaqua"><div class="ktb"><i></i><i></i><i></i><span>Tiger</span></div><div class="kbd"><div class="kpill"></div></div></div>'
 }
];

// Ready-to-drop authentic OS widgets powered by the real MIT CSS kits (zero hand-faked chrome!)
const RETRO_OS_WIDGETS = [
 {
  kit: '98', key: 'w98-window', name: 'Win98 窗口 + 凹陷滚动区', w: 420, h: 300,
  html: '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><div class="title-bar-text">My_Homepage_98.htm</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div><div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0"><p style="margin:0">正版 <b>98.css</b> 像素窗口组件（双击可自由改文字与内容）。</p><div class="sunken-panel" style="flex:1;overflow-y:auto;padding:8px;background:#fff"><p style="margin:0 0 8px"><b>>> 1998.12.26</b><br>内置真实凹陷滚轮框，放多少行日志都能流畅滚动。</p><p style="margin:0 0 8px"><b>>> 1998.12.24</b><br>所有阴影、像素图标和按钮均由 MIT 开源 98.css 原生渲染。</p><p style="margin:0"><b>>> 1998.12.20</b><br>导出静态 ZIP 时自动打包 assets/kit-98.css。</p></div><section class="field-row" style="justify-content:flex-end"><button>确定</button><button>取消</button></section></div><div class="status-bar"><p class="status-bar-field">就绪</p><p class="status-bar-field">98.css · MIT</p></div></div>'
 },
 {
  kit: '98', key: 'w98-tree', name: 'Win98 我的电脑文件夹树', w: 260, h: 280,
  html: '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><div class="title-bar-text">Explorer (C:)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div><div class="window-body" style="flex:1;overflow-y:auto"><ul class="tree-view" style="height:100%;margin:0"><li>My Computer<ul><li>Local Disk (C:)<ul><li><details open><summary>Portfolio</summary><ul><li>works.htm</li><li>gallery.gif</li><li>guestbook.txt</li></ul></details></li><li><details><summary>Links</summary><ul><li>neocities.url</li><li>webring.htm</li></ul></details></li></ul></li></ul></li></ul></div></div>'
 },
 {
  kit: '7', key: 'w7-aero', name: 'Win7 极光毛玻璃窗口 + 进度条', w: 440, h: 290,
  html: '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><div class="title-bar-text">Aero Glass · 极光玻璃窗</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div><div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:10px;overflow-y:auto"><p style="margin:0">由正版 MIT <b>7.css</b> 驱动的 Windows 7 Aero Glass 玻璃窗框，支持发光标题按钮与透明磨砂边。</p><div role="progressbar" class="animate" aria-valuemin="0" aria-valuemax="100" aria-valuenow="76"><div style="width:76%"></div></div><section class="field-row" style="justify-content:flex-end;margin-top:auto"><button class="default">查看项目</button><button>关闭</button></section></div><div class="status-bar"><p class="status-bar-field">Aero Glass 已启用</p><p class="status-bar-field">7.css · MIT</p></div></div>'
 },
 {
  kit: 'xp', key: 'wxp-dialog', name: 'WinXP Luna 经典弹窗', w: 400, h: 250,
  html: '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><div class="title-bar-text">Windows XP · 个人档案</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Maximize"></button><button aria-label="Close"></button></div></div><div class="window-body" style="flex:1;display:flex;flex-direction:column;gap:10px"><p style="margin:0">正版 MIT <b>XP.css</b> 蓝绿 Luna 质感窗口与经典圆角控件。</p><div class="sunken-panel" style="flex:1;padding:8px;background:#fff;overflow-y:auto">欢迎来到 2003 年的桌面主页！这里可以自由编辑文字、插入图片或配置站内链接。</div><section class="field-row" style="justify-content:flex-end"><button class="default">确定</button><button>应用</button></section></div></div>'
 },
 {
  kit: 'system', key: 'mac-window', name: 'Classic Mac OS 经典条纹窗', w: 420, h: 270,
  html: '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><button aria-label="Close" class="close"></button><h1 class="title">Macintosh HD</h1><button aria-label="Resize" class="resize"></button></div><div class="separator"></div><div class="window-pane" style="flex:1;overflow-y:auto;padding:12px"><p style="margin:0 0 12px">正版 MIT <b>system.css</b> 经典苹果 Macintosh System 6/7 黑白条纹窗口，自带复古像素质感。</p><section style="display:flex;gap:10px;justify-content:flex-end"><button class="btn">Cancel</button><button class="btn btn-default">Open</button></section></div></div>'
 },
 {
  kit: 'aqua', key: 'macosx-aqua', name: 'Mac OS X Aqua 红黄绿彩球窗', w: 430, h: 270,
  html: '<div class="aqua-window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="aqua-titlebar"><div class="aqua-lights"><span class="aqua-dot red"></span><span class="aqua-dot yellow"></span><span class="aqua-dot green"></span></div><div class="aqua-title">Finder — Mac OS X Aqua</div></div><div class="aqua-body" style="flex:1;padding:14px;display:flex;flex-direction:column;gap:10px"><p style="margin:0;font-size:12.5px">经典 <b>Mac OS X 10.4 Tiger Aqua</b> 细条纹质感、红黄绿水滴彩球与果冻蓝按钮。</p><div class="aqua-progress"><div style="width:76%"></div></div><div style="margin-top:auto;display:flex;gap:8px;justify-content:flex-end"><button class="aqua-btn">Cancel</button><button class="aqua-btn primary">Explore</button></div></div></div>'
 }
];

// Balanced-brace CSS scoper: prefixes every rule cleanly under `scopeSel`
// so imported/kit CSS renders authentically on #board/.previewSite/.mini
// WITHOUT ever affecting Webcraft's own editor chrome!
function scopeCssRules(rawCss, scopeSel) {
 const src = String(rawCss || '').replace(/\/\*[\s\S]*?\*\//g, '');
 const len = src.length;
 let i = 0;

 function splitSelectors(selStr) {
  const res = [];
  let cur = '', depth = 0, q = '';
  for (let k = 0; k < selStr.length; k++) {
   const ch = selStr[k];
   if (q) { cur += ch; if (ch === q && selStr[k - 1] !== '\\') q = ''; continue; }
   if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
   if (ch === '(' || ch === '[') { depth++; cur += ch; continue; }
   if (ch === ')' || ch === ']') { depth = Math.max(0, depth - 1); cur += ch; continue; }
   if (ch === ',' && depth === 0) { if (cur.trim()) res.push(cur.trim()); cur = ''; continue; }
   cur += ch;
  }
  if (cur.trim()) res.push(cur.trim());
  return res;
 }

 function prefixSelector(sel) {
  const s = sel.trim();
  if (!s) return '';
  if (/^(from|to|\d+%)$/i.test(s)) return s;
  if (/^(:root|html|body)$/i.test(s)) return scopeSel;
  if (/^(html|body)\b/i.test(s)) return s.replace(/^(html|body)\b/i, scopeSel);
  if (s.startsWith(':root')) return s.replace(/^:root/, scopeSel);
  return `${scopeSel} ${s}`;
 }

 function parseBlock(endAtBrace) {
  let out = '';
  while (i < len) {
   while (i < len && /\s/.test(src[i])) i++;
   if (i >= len) break;
   if (endAtBrace && src[i] === '}') { i++; break; }

   // Read prelude up to '{' or ';'
   let prelude = '', q = '';
   while (i < len) {
    const ch = src[i];
    if (q) { prelude += ch; i++; if (ch === q && src[i - 2] !== '\\') q = ''; continue; }
    if (ch === '"' || ch === "'") { q = ch; prelude += ch; i++; continue; }
    if (ch === '{' || ch === ';' || (endAtBrace && ch === '}')) break;
    prelude += ch; i++;
   }
   prelude = prelude.trim();
   if (i >= len) break;
   if (src[i] === ';') {
    i++;
    // Keep @charset/@import ignored (no external network requests!)
    continue;
   }
   if (src[i] === '}') { if (endAtBrace) i++; break; }

   // Consume '{'
   i++;
   if (prelude.startsWith('@')) {
    const lower = prelude.toLowerCase();
    if (lower.startsWith('@media') || lower.startsWith('@supports') || lower.startsWith('@layer') || lower.startsWith('@container')) {
     out += `${prelude}{${parseBlock(true)}}`;
    } else {
     // @font-face, @keyframes, @property: copy raw body verbatim
     let depth = 1, raw = '';
     while (i < len && depth > 0) {
      const ch = src[i++];
      if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) break; }
      raw += ch;
     }
     out += `${prelude}{${raw}}`;
    }
   } else {
    // Normal style rule: read declarations up to matching '}'
    let depth = 1, decls = '';
    while (i < len && depth > 0) {
     const ch = src[i++];
     if (ch === '{') depth++;
     else if (ch === '}') { depth--; if (depth === 0) break; }
     decls += ch;
    }
    const prefixed = splitSelectors(prelude).map(prefixSelector).filter(Boolean).join(',');
    if (prefixed) out += `${prefixed}{${decls}}`;
   }
  }
  return out;
 }

 return parseBlock(false);
}

const WIN7_TRUE_GLASS_ENHANCEMENT =
 '\n/* Webcraft Authentic Windows 7 Aero Glass Preservation (100% real kit-7.css chrome!) */\n' +
 '.window.glass,.window.glass.active,.window.glass::before,.window.glass::after{border-radius:6px!important}\n' +
 '.window.glass::after,.window.glass.active::after{backdrop-filter:blur(10px) saturate(145%)!important;-webkit-backdrop-filter:blur(10px) saturate(145%)!important}\n' +
 '.window.glass .title-bar{background:transparent!important;border:0!important;box-shadow:none!important;padding:0 0 0 2px!important;align-items:flex-start!important;overflow:visible!important}\n' +
 '.window.glass .title-bar-text{padding:6px 14px 6px 10px!important;margin:-6px 0 -6px -8px!important;align-self:center!important;line-height:20px!important;min-width:0!important;text-shadow:0 0 8px #fff,0 0 8px #fff,0 0 6px #fff,0 0 4px #fff,0 0 2px rgba(255,255,255,.96)!important}\n' +
 '.window.glass .title-bar-controls{align-self:flex-start!important;margin-top:-1px!important;flex:none!important}\n' +
 '.window.glass .window-body{background:rgba(246,251,255,0.92)!important}\n' +
 '.window.glass .status-bar{border:1px solid rgba(0,0,0,0.55)!important;border-top:0!important;box-shadow:0 0 0 1px rgba(255,255,255,0.75)!important;background:rgba(238,245,251,0.94)!important}\n';

const WINXP_LUNA_ENHANCEMENT =
 '\n/* Webcraft Windows XP Luna Rounded Corners & 3px Blue Frame Guard */\n' +
 '.object.window{border-radius:8px 8px 0 0!important;overflow:hidden!important}\n' +
 '.object.window::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;box-shadow:inset -1px -1px #00138c,inset 1px 1px #0831d9,inset -2px -2px #001ea0,inset 2px 2px #166aee,inset -3px -3px #003bda,inset 3px 3px #0855dd;z-index:5}\n';

const MAC_OSX_AQUA_CSS =
 '/* Webcraft Mac OS X 10.4 Tiger Aqua CSS Kit (Offline) */\n' +
 '.aqua-window,.aqua-metal{font-family:"Lucida Grande","Helvetica Neue","Microsoft YaHei",sans-serif;color:#1b1f24;border-radius:8px 8px 6px 6px;overflow:hidden;box-shadow:0 14px 36px rgba(0,18,52,0.34),0 1px 0 rgba(255,255,255,0.85) inset,0 0 0 1px rgba(0,0,0,0.28);background:repeating-linear-gradient(180deg,#f6f7f9 0px,#f6f7f9 2px,#eceef2 2px,#eceef2 4px)!important}\n' +
 '.aqua-metal{background:linear-gradient(180deg,#dfe2e6 0%,#c7cbd2 18%,#b7bcc4 55%,#c4c8cf 88%,#aeb3bc 100%)!important}\n' +
 '.aqua-titlebar{height:26px;padding:0 10px;display:flex;align-items:center;position:relative;background:linear-gradient(180deg,#f5f6f8 0%,#e2e4e8 48%,#cfd3da 52%,#dadde2 100%);border-bottom:1px solid #9aa0a8;box-shadow:inset 0 1px 0 rgba(255,255,255,0.9)}\n' +
 '.aqua-metal .aqua-titlebar{background:linear-gradient(180deg,#e7eaee 0%,#cbcfd6 50%,#b8bdc6 100%);border-bottom:1px solid #8c929b}\n' +
 '.aqua-lights{display:flex;align-items:center;gap:6px;z-index:2}\n' +
 '.aqua-dot{width:12px;height:12px;border-radius:50%;display:inline-block;position:relative;box-shadow:inset 0 1px 2px rgba(0,0,0,0.38),0 1px 0 rgba(255,255,255,0.75)}\n' +
 '.aqua-dot::after{content:"";position:absolute;top:1px;left:2px;right:2px;height:4px;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,0.88),rgba(255,255,255,0.1))}\n' +
 '.aqua-dot.red{background:radial-gradient(circle at 50% 72%,#ff8a80,#e53935 55%,#9e1c1a)}\n' +
 '.aqua-dot.yellow{background:radial-gradient(circle at 50% 72%,#ffe57f,#f6b41c 55%,#b87900)}\n' +
 '.aqua-dot.green{background:radial-gradient(circle at 50% 72%,#a5f58a,#39c142 55%,#1b7a24)}\n' +
 '.aqua-title{position:absolute;top:0;left:56px;right:56px;height:26px;line-height:26px;text-align:center;font-size:12px;font-weight:700;color:#232830;text-shadow:0 1px 0 rgba(255,255,255,0.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n' +
 '.aqua-toolbar{display:flex;align-items:center;gap:8px;padding:6px 10px;background:linear-gradient(180deg,#e9ecf0,#d5d9df);border-bottom:1px solid #a8aeb7;font-size:11.5px;flex-wrap:nowrap;overflow:hidden;min-height:38px;height:38px;box-sizing:border-box}\n' +
 '.aqua-toolbar>*{min-width:0;white-space:nowrap}\n' +
 '.aqua-toolbar .aqua-pill-tab{flex:none}\n' +
 '.aqua-toolbar .aqua-btn{flex:none;padding:0 10px}\n' +
 '.aqua-body{background:rgba(255,255,255,0.82);color:#1f242b;font-size:12px;line-height:1.6}\n' +
 '.aqua-metal .aqua-body{background:transparent}\n' +
 '.aqua-lcd{background:linear-gradient(180deg,#d8e3c5 0%,#e7efd9 55%,#dbe6c9 100%);border:1px solid #7f8c70;border-radius:4px;box-shadow:inset 0 2px 4px rgba(45,60,30,0.22),0 1px 0 rgba(255,255,255,0.65);color:#253318;font-family:"Lucida Grande",monospace}\n' +
 '.aqua-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:22px;height:23px;padding:0 13px;border-radius:999px;font-size:11.5px;font-weight:600;color:#1b2028!important;cursor:pointer;border:1px solid #8c95a2;background:linear-gradient(180deg,#ffffff 0%,#f0f3f7 46%,#dde2e9 50%,#f3f6fa 100%);box-shadow:0 1px 2px rgba(0,0,0,0.16),inset 0 1px 0 rgba(255,255,255,0.95);text-shadow:0 1px 0 rgba(255,255,255,0.8)}\n' +
 '.aqua-btn:hover{filter:brightness(1.04)}\n' +
 '.aqua-btn.primary{color:#052854!important;border-color:#2c66b8;background:linear-gradient(180deg,#bfe4ff 0%,#79befa 46%,#3e93f0 50%,#8fd0ff 100%);box-shadow:0 2px 5px rgba(24,100,208,0.34),inset 0 1px 0 rgba(255,255,255,0.9);text-shadow:0 1px 0 rgba(255,255,255,0.55)}\n' +
 '.aqua-progress{height:13px;border-radius:999px;background:linear-gradient(180deg,#d3d8df,#eef1f5);border:1px solid #969fa9;box-shadow:inset 0 1px 3px rgba(0,0,0,0.2);overflow:hidden}\n' +
 '.aqua-progress>div{height:100%;border-radius:999px;background:repeating-linear-gradient(-45deg,rgba(255,255,255,0.28) 0px,rgba(255,255,255,0.28) 7px,transparent 7px,transparent 14px),linear-gradient(180deg,#a6dcff 0%,#4da6f7 48%,#227ee6 52%,#6cc2ff 100%)}\n' +
 '.aqua-scroll{overflow-y:auto;scrollbar-width:thin;scrollbar-color:#5ba4f5 #eef2f7}\n' +
 '.aqua-scroll::-webkit-scrollbar{width:11px}\n' +
 '.aqua-scroll::-webkit-scrollbar-track{background:linear-gradient(90deg,#dce1e8,#f3f5f8);border-left:1px solid #c2c8d0}\n' +
 '.aqua-scroll::-webkit-scrollbar-thumb{border-radius:999px;border:1px solid #3576c7;background:linear-gradient(90deg,#9bd4ff,#4899ee 50%,#79beff)}\n' +
 '.aqua-pill-tab{display:inline-flex;border-radius:999px;overflow:hidden;border:1px solid #8d96a3;box-shadow:0 1px 0 rgba(255,255,255,0.8)}\n' +
 '.aqua-pill-tab span{padding:2px 12px;font-size:11.5px;font-weight:600;background:linear-gradient(180deg,#fff,#dfe3e9);color:#232830;border-right:1px solid #9ba3ae}\n' +
 '.aqua-pill-tab span:last-child{border-right:0}\n' +
 '.aqua-pill-tab span.on{background:linear-gradient(180deg,#a6dbff,#4b9df2 50%,#79c4ff);color:#04244a}\n' +
 '.aqua-status{height:22px;padding:0 10px;display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#475569;background:linear-gradient(180deg,#eaedf1,#d6dbe1);border-top:1px solid #aeb5bf}\n';

const WC_KIT_EXPORT_GUARD =
 '\n/* Webcraft absolute layer alignment & chrome guard (applies identically to Preview .wc-embed-inline & Export .wc-embed-root) */\n' +
 '.object.window,.object.window-body,.object.status-bar,.object.standard-dialog,.object.sunken-panel,.object.aqua-window,.object.aqua-metal{margin:0!important;box-sizing:border-box!important}\n' +
 '.object.window,.object.standard-dialog{padding:0!important}\n' +
 '.object.image,.object.image[role=button]{padding:0!important;min-width:0!important;min-height:0!important;background:transparent!important;box-shadow:none!important;overflow:hidden!important}\n' +
 '.object.aqua-window,.object.aqua-metal{border-radius:8px 8px 6px 6px!important;overflow:hidden!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root){width:100%;height:100%;font-size:11.5px;line-height:1.35;text-align:left;white-space:normal}\n' +
 ':is(.wc-embed-inline,.wc-embed-root) *{box-sizing:border-box}\n' +
 ':is(.wc-embed-inline,.wc-embed-root) :is(.window-body,.status-bar,.title-bar){margin:0!important;box-sizing:border-box!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root)>.status-bar{width:100%!important;height:100%!important;align-items:center!important;overflow:hidden!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root) .status-bar-field{margin:0!important;font-size:11px!important;line-height:1.2!important;padding:2px 6px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root)>.title-bar{height:100%!important;align-items:center!important;padding:0 6px!important}\n' +
 '.window.glass :is(.wc-embed-inline,.wc-embed-root)>.title-bar{padding:0 0 0 2px!important;align-items:flex-start!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root) .window :is(.title-bar,.status-bar){height:auto!important;flex:none!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root) .title-bar-text{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}\n' +
 ':is(.wc-embed-inline,.wc-embed-root) .title-bar .title{font-size:13px!important;line-height:1.1!important;margin:0!important;padding:0 8px!important}\n';
globalThis.WC_KIT_EXPORT_GUARD = WC_KIT_EXPORT_GUARD;

// Pre-scope all 5 vendored/built-in offline CSS kits ONCE into per-kit <style> tags so overrides replace cleanly
(function mountVendoredCssKits() {
 if (typeof document === 'undefined' || !window.WEBCRAFT_CSS_KITS) return;
 if (window.WEBCRAFT_CSS_KITS['7'] && !window.WEBCRAFT_CSS_KITS['7'].css.includes('Webcraft Authentic Windows 7')) {
  window.WEBCRAFT_CSS_KITS['7'].css += WIN7_TRUE_GLASS_ENHANCEMENT;
 }
 if (window.WEBCRAFT_CSS_KITS['xp'] && !window.WEBCRAFT_CSS_KITS['xp'].css.includes('Webcraft Windows XP Luna')) {
  window.WEBCRAFT_CSS_KITS['xp'].css += WINXP_LUNA_ENHANCEMENT;
 }
 if (!window.WEBCRAFT_CSS_KITS['aqua']) {
  window.WEBCRAFT_CSS_KITS['aqua'] = { name: 'Mac OS X 10.4 Aqua', repo: 'Webcraft Aqua Kit', license: 'MIT', css: MAC_OSX_AQUA_CSS };
 }
 if (document.getElementById('wcCssKitsBaseStyle')) return;
 for (const [kitId, meta] of Object.entries(window.WEBCRAFT_CSS_KITS)) {
  if (!meta?.css) continue;
  const st = document.createElement('style');
  st.id = 'wcCssKitStyle-' + kitId;
  st.textContent = `/* === ${meta.name} (${meta.repo}, MIT) === */\n` + scopeCssRules(meta.css, '.wc-kit-' + kitId);
  document.head.appendChild(st);
 }
 const base = document.createElement('style');
 base.id = 'wcCssKitsBaseStyle';
 base.textContent =
  '.object.window,.object.window-body,.object.status-bar,.object.standard-dialog,.object.sunken-panel,.object.aqua-window,.object.aqua-metal{margin:0!important;box-sizing:border-box!important}' +
  '.object.image,.object.image[role=button]{padding:0!important;min-width:0!important;min-height:0!important;background:transparent!important;box-shadow:none!important;overflow:hidden!important}' +
  '.wc-kit-7 .object.window.glass{padding:0!important;border-radius:6px!important}' +
  '.wc-kit-98 .object.window,.wc-kit-xp .object.window{padding:0!important}' +
  '.wc-kit-xp .object.window{border-radius:8px 8px 0 0!important;overflow:hidden!important}' +
  '.wc-kit-xp .object.window::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;box-shadow:inset -1px -1px #00138c,inset 1px 1px #0831d9,inset -2px -2px #001ea0,inset 2px 2px #166aee,inset -3px -3px #003bda,inset 3px 3px #0855dd;z-index:5}' +
  '.wc-kit-aqua .object.aqua-window,.wc-kit-aqua .object.aqua-metal{border-radius:8px 8px 6px 6px!important;overflow:hidden!important}' +
  '.wc-kit-system .object.window,.wc-kit-system .object.standard-dialog{margin:0!important;padding:0!important;box-shadow:3px 3px 0 #000!important}' +
  '.wc-embed-inline{width:100%;height:100%;overflow:visible;border-radius:inherit;text-align:left;white-space:normal;color:#111111}' +
  '.wc-embed-inline *{box-sizing:border-box}' +
  '.wc-embed-inline .window-body,.wc-embed-inline .status-bar,.wc-embed-inline .title-bar{margin:0!important;box-sizing:border-box!important}' +
  '.wc-kit-98 .wc-embed-inline,.wc-kit-xp .wc-embed-inline,.wc-kit-7 .wc-embed-inline{font-size:11.5px;line-height:1.35}' +
  '.wc-kit-98 .wc-embed-inline>.status-bar,.wc-kit-xp .wc-embed-inline>.status-bar,.wc-kit-7 .wc-embed-inline>.status-bar{width:100%!important;height:100%!important;align-items:center!important;overflow:hidden!important}' +
  '.wc-kit-98 .wc-embed-inline .status-bar-field,.wc-kit-xp .wc-embed-inline .status-bar-field,.wc-kit-7 .wc-embed-inline .status-bar-field{margin:0!important;line-height:1.2!important;padding:2px 6px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}' +
  '.wc-kit-7 .wc-embed-inline>.title-bar{height:100%!important;padding:0 0 0 2px!important;align-items:flex-start!important}' +
  '.wc-kit-98 .wc-embed-inline>.title-bar,.wc-kit-xp .wc-embed-inline>.title-bar{height:100%!important;align-items:center!important}' +
  '.wc-embed-inline .window .title-bar,.wc-embed-inline .window .status-bar{height:auto!important;flex:none!important}' +
  '.wc-embed-inline .title-bar-text{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}' +
  '.wc-kit-98 .wc-embed-inline,.wc-kit-98 .window{color:#000000;font-family:"Pixelated MS Sans Serif",Arial,sans-serif}' +
  '.wc-kit-7 .wc-embed-inline,.wc-kit-7 .window{color:#111111;font-family:"Segoe UI","Microsoft YaHei",sans-serif}' +
  '.wc-kit-xp .wc-embed-inline,.wc-kit-xp .window{color:#000000}' +
  '.wc-kit-xp .wc-embed-inline button:not([aria-label]){color:#111111;text-shadow:none}' +
  '.wc-kit-system .wc-embed-inline,.wc-kit-system .window{color:#000000}' +
  '.wc-kit-system .wc-embed-inline>.title-bar{height:100%!important;margin:0!important;padding:0 6px!important}' +
  '.wc-kit-system .wc-embed-inline .title-bar .title{font-size:13px!important;line-height:1.1!important;margin:0!important;padding:0 8px!important}' +
  '.wc-kit-aqua .wc-embed-inline{color:#1b1f24;font-size:12px;line-height:1.35}';
 document.head.appendChild(base);
})();

function hashCssStr(s) {
 let h = 2166136261 >>> 0;
 const str = String(s || '');
 for (let i = 0; i < str.length; i++) {
  h ^= str.charCodeAt(i);
  h = Math.imul(h, 16777619) >>> 0;
 }
 return str.length + ':' + h.toString(36);
}

let lastCustomCssSig = '';
const lastKitSig = {};

function getEffectiveKitCss(kitId, project = doc) {
 const ov = project?.cssKitOverrides?.[kitId];
 if (typeof ov === 'string' && ov.trim()) return ov;
 return window.WEBCRAFT_CSS_KITS?.[kitId]?.css || '';
}

function syncProjectCustomCss(project = doc) {
 if (typeof document === 'undefined') return;
 // 1. Sync each built-in CSS kit directly into its per-kit <style> tag (deleting rules in override truly takes effect!)
 for (const kid of ['98', 'xp', '7', 'system', 'aqua']) {
  const effective = getEffectiveKitCss(kid, project);
  const sig = hashCssStr(effective);
  if (sig === lastKitSig[kid]) continue;
  lastKitSig[kid] = sig;
  let kst = document.getElementById('wcCssKitStyle-' + kid);
  if (!kst) { kst = document.createElement('style'); kst.id = 'wcCssKitStyle-' + kid; document.head.appendChild(kst); }
  kst.textContent = `/* Kit ${kid}.css */\n` + scopeCssRules(effective, '.wc-kit-' + kid);
 }
 // 2. Sync imported / custom .css files (full FNV-1a hash so same-length edits always update DOM)
 const list = (project?.customCssFiles || []).filter(f => f && f.enabled !== false && f.css?.trim());
 const sig = list.map(f => f.id + ':' + hashCssStr(f.css)).join('|');
 if (sig === lastCustomCssSig) return;
 lastCustomCssSig = sig;
 let st = document.getElementById('wcCustomCssStyle');
 if (!list.length) { if (st) st.textContent = ''; return; }
 if (!st) { st = document.createElement('style'); st.id = 'wcCustomCssStyle'; document.head.appendChild(st); }
 st.textContent = list.map(f => `/* Custom CSS: ${String(f.name || 'custom.css').replace(/\*\//g, '')} */\n` + scopeCssRules(f.css, '.wc-custom-css')).join('\n');
}

function projectCssScopeClasses(project = doc) {
 if (!project) return '';
 const cls = [];
 for (const k of (project.cssKits || [])) {
  if (['98', 'xp', '7', 'system', 'aqua'].includes(k)) cls.push('wc-kit-' + k);
 }
 if ((project.customCssFiles || []).some(f => f && f.enabled !== false && f.css?.trim())) {
  cls.push('wc-custom-css');
 }
 return cls.length ? ' ' + cls.join(' ') : '';
}

function projectRawCssForIframe(project = doc) {
 if (!project) return '';
 let out = '';
 for (const k of (project.cssKits || [])) {
  const css = getEffectiveKitCss(k, project);
  if (css) out += '\n' + css;
 }
 if (out) out += WC_KIT_EXPORT_GUARD;
 for (const f of (project.customCssFiles || [])) {
  if (f && f.enabled !== false && f.css?.trim()) out += '\n' + f.css;
 }
 return out;
}

// Validation helpers
function validCssKits(kits) {
 if (kits === undefined || kits === null) return true;
 if (!Array.isArray(kits) || kits.length > 8) return false;
 return kits.every(k => ['98', 'xp', '7', 'system', 'aqua'].includes(k));
}
function validCssKitOverrides(ov) {
 if (ov === undefined || ov === null) return true;
 if (typeof ov !== 'object' || Array.isArray(ov)) return false;
 let total = 0;
 for (const [k, v] of Object.entries(ov)) {
  if (!['98', 'xp', '7', 'system', 'aqua'].includes(k)) return false;
  if (typeof v !== 'string' || v.length > 400000) return false;
  total += v.length;
 }
 return total <= 1400000;
}
function validCustomCssFiles(list) {
 if (list === undefined || list === null) return true;
 if (!Array.isArray(list) || list.length > 16) return false;
 let total = 0;
 for (const f of list) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return false;
  if (typeof f.id !== 'string' || !f.id || f.id.length > 80) return false;
  if (typeof f.name !== 'string' || !f.name || f.name.length > 120) return false;
  if (typeof f.css !== 'string' || f.css.length > 350000) return false;
  if (f.enabled !== undefined && typeof f.enabled !== 'boolean') return false;
  total += f.css.length;
 }
 return total <= 1200000;
}
function validCssClass(c) {
 if (c === undefined || c === null || c === '') return true;
 return typeof c === 'string' && c.length <= 160 && /^[a-zA-Z0-9_\-\s]+$/.test(c);
}

// Export helper: writes clean unscoped assets/kit-*.css & assets/custom-*.css + returns <link> tags
function attachCssStudioExport(project, files) {
 const links = [];
 const kits = (project?.cssKits || []).filter(k => !!getEffectiveKitCss(k, project));
 for (const k of kits) {
  const fname = 'assets/kit-' + k + '.css';
  files[fname] = new TextEncoder().encode(getEffectiveKitCss(k, project) + WC_KIT_EXPORT_GUARD);
  links.push(`<link rel="stylesheet" href="${fname}">`);
 }
 const customs = (project?.customCssFiles || []).filter(f => f && f.enabled !== false && f.css?.trim());
 customs.forEach((f, idx) => {
  const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.css$/i, '') || ('style-' + (idx + 1));
  const fname = `assets/custom-${idx + 1}-${safe}.css`;
  files[fname] = new TextEncoder().encode(f.css);
  links.push(`<link rel="stylesheet" href="${fname}">`);
 });
 return { links: links.join(''), hasAny: links.length > 0 };
}

// Per-layer CSS Class Name inspector block (Right Inspector -> Object tab)
function layerCssClassUI(o, v) {
 if (!o || o.locked || bench || master || partEdit || preview) return '';
 const activeKits = (doc?.cssKits || []).map(id => CSS_KIT_META.find(m => m.id === id)).filter(Boolean);
 const chips = activeKits.flatMap(m => m.chips.slice(0, 4).map(cls =>
  `<button type="button" class="cssClassPill" data-a="appendCssClass:${esc(cls)}" title="附加类名 ${esc(cls)}">+ ${esc(cls)}</button>`
 )).join('');
 const val = v.cssClass || '';
 return group('自定义 CSS 类名',
  `<label class="field wideField"><span>class</span><input type="text" data-css-class-input value="${esc(val)}" placeholder="如 window active / aqua-window" maxlength="160" aria-label="图层自定义 CSS 类名"></label>` +
  (chips ? `<div class="cssClassPillRow">${chips}</div>` : '') +
  '<p class="hint">配合顶部「CSS 主题」或自定义 .css 样式表，为图层赋予样式类名。</p>',
  B('openCssStudio', 'palette', '管理 / 编辑 CSS', 'quiet', '管理内置复古系统 CSS 套件、编辑 CSS 源码或导入本地 .css')
 );
}

function insertRetroOsWidget(widgetKey) {
 if (!doc || bench || preview) return;
 const wDef = RETRO_OS_WIDGETS.find(w => w.key === widgetKey);
 if (!wDef) return;
 change(() => {
  const curKits = Array.isArray(doc.cssKits) ? [...doc.cssKits] : [];
  if (!curKits.includes(wDef.kit)) { curKits.push(wDef.kit); doc.cssKits = curKits; }
  const x = Math.max(24, Math.round((width() - wDef.w) / 2));
  const y = Math.max(60, Math.round(height() * 0.16));
  const o = shape('embed', x, y, wDef.w, wDef.h, {
   name: wDef.name, color: 'transparent', r: 0,
   head: '', html: wDef.html, css: '', js: '', inlineKit: true
  });
  pg().layers.push(o);
  sel = [o.id];
 });
 if (modal.open) modal.close();
 notice(`已自动启用 ${wDef.kit}.css 并插入「${wDef.name}」`);
}

let cssStudioTab = 'kits';
function openCssStudioDialog(initialTab = cssStudioTab) {
 if (!doc) return;
 cssStudioTab = ['kits', 'import', 'widgets'].includes(initialTab) ? initialTab : 'kits';
 const activeKits = new Set(doc.cssKits || []);
 const customList = doc.customCssFiles || [];

 const kitsHtml = '<div class="cssKitGrid">' + CSS_KIT_META.map(k => {
  const on = activeKits.has(k.id);
  const edited = !!(doc.cssKitOverrides?.[k.id]);
  return `<div class="cssKitCard${on ? ' on' : ''}">` +
   `<div class="cssKitPreview">${k.preview || ''}</div>` +
   `<div class="cssKitHead"><strong>${esc(k.name)}</strong><span class="cssKitBadge">${esc(k.lib)}${edited ? ' · 已改' : ''}</span></div>` +
   `<p>${esc(k.desc)}</p>` +
   `<div class="cssKitActs">` +
    `<button type="button" class="${on ? 'primary' : 'outline'}" data-css-toggle-kit="${k.id}">${on ? '已启用 ✓' : '启用套件'}</button>` +
    `<button type="button" class="outline cssEditBtn" data-css-edit-kit="${k.id}" title="打开源码工作台实时查看和编辑 ${esc(k.lib)} 代码">${I('code-xml', 13)} 编辑 CSS</button>` +
   `</div>` +
   (edited ? `<button type="button" class="quiet cssResetKitBtn" data-css-reset-kit="${k.id}">恢复默认 ${esc(k.lib)}</button>` : '') +
  `</div>`;
 }).join('') +
  `<div class="cssKitCard cssKitImportCard">` +
   `<div class="cssKitPreview"><div class="kitMini kcustom"><span>.my-style { ... }</span></div></div>` +
   `<div class="cssKitHead"><strong>自定义 / 外部 .css</strong><span class="cssKitBadge">${customList.length} 个文件</span></div>` +
   `<p>导入任意 SpaceHey、Neocities 或手写 .css 样式表，支持实时高亮编辑与离线导出。</p>` +
   `<div class="cssKitActs">` +
    `<button type="button" class="outline" data-css-jump-import>${I('upload', 13)} 导入 / 管理</button>` +
   `</div>` +
  `</div>` +
 '</div>' +
 '<p class="hint" style="margin-top:4px">所有内置套件均支持点击「编辑 CSS」实时修改源码与配色，修改仅作用于当前项目且随离线 ZIP 一并导出。</p>';

 const importHtml =
  '<div class="cssImportTop">' +
   '<button type="button" class="primary" data-css-pick-file>' + I('upload', 14) + ' 从电脑导入 .css 文件</button>' +
   '<button type="button" class="outline" data-css-new-paste>' + I('code-xml', 14) + ' 粘贴 / 新建样式表</button>' +
  '</div>' +
  (customList.length
   ? '<div class="cssFileList">' + customList.map(f =>
     `<div class="cssFileRow"><label class="layoutCheck" style="margin:0"><input type="checkbox" data-css-file-toggle="${esc(f.id)}"${f.enabled === false ? '' : ' checked'}><strong>${esc(f.name)}</strong><small>${Math.max(1, Math.round(f.css.length / 1024))} KB</small></label>` +
     `<div class="cssFileActs"><button type="button" class="quiet" data-css-file-edit="${esc(f.id)}">编辑</button><button type="button" class="quiet" data-css-file-del="${esc(f.id)}">删除</button></div></div>`
    ).join('') + '</div>'
   : '<p class="hint" style="margin:12px 0">当前工程尚未导入外部 CSS 文件。你可以导入任意 SpaceHey、Neocities、复古主题或自定义 .css 文件，导入后支持实时预览与离线 ZIP 一并导出。</p>') +
  '<div id="cssPasteEditor" hidden style="margin-top:10px;display:flex;flex-direction:column;gap:8px">' +
   '<input type="text" id="cssPasteName" placeholder="样式表文件名（如 retro-theme.css）" maxlength="100">' +
   '<textarea id="cssPasteBody" rows="7" spellcheck="false" placeholder="粘贴任意标准 CSS 代码，例如：\n.neon-box { border: 2px solid #0ff; box-shadow: 0 0 18px #0ff6; }"></textarea>' +
   '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="outline" data-css-paste-cancel>取消</button><button type="button" class="primary" data-css-paste-save>保存样式表</button></div>' +
  '</div>';

 const widgetsHtml = '<div class="cssKitGrid">' + RETRO_OS_WIDGETS.map(w =>
  `<div class="cssKitCard"><div class="cssKitHead"><strong>${esc(w.name)}</strong><span class="cssKitBadge">${esc(w.kit)}.css</span></div>` +
  `<div class="cssKitActs"><button type="button" class="outline" data-css-insert-widget="${esc(w.key)}">${I('plus', 13)} 插入到画布</button></div></div>`
 ).join('') + '</div><p class="hint" style="margin-top:8px">插入任意系统组件会自动启用对应 MIT 开源 CSS 套件，双击组件即可直接编辑里面的 HTML 文案与结构。</p>';

 dialog(dialogHead('CSS 样式库与外部 CSS 导入') +
  '<div class="cssStudioShell">' +
  '<div class="siteSettingsTabs" role="tablist">' +
   [['kits', '内置复古系统 CSS 套件'], ['import', '导入外部 .css 文件 (' + customList.length + ')'], ['widgets', '插入正版系统组件']].map(([k, t]) =>
    `<button type="button" role="tab" data-css-tab="${k}" aria-selected="${k === cssStudioTab}">${esc(t)}</button>`
   ).join('') +
  '</div>' +
  `<div data-css-pane="kits"${cssStudioTab === 'kits' ? '' : ' hidden'}>${kitsHtml}</div>` +
  `<div data-css-pane="import"${cssStudioTab === 'import' ? '' : ' hidden'}>${importHtml}</div>` +
  `<div data-css-pane="widgets"${cssStudioTab === 'widgets' ? '' : ' hidden'}>${widgetsHtml}</div>` +
  '<footer>' + B('cancel', '', '完成') + '</footer></div>', true);

 const shell = $('.cssStudioShell', modal);
 let editingCssId = null;
 const pasteWrap = $('#cssPasteEditor', shell);
 if (pasteWrap) pasteWrap.style.display = 'none';

 shell.addEventListener('click', e => {
  const tab = e.target.closest('[data-css-tab]');
  if (tab) {
   cssStudioTab = tab.dataset.cssTab;
   for (const b of shell.querySelectorAll('[data-css-tab]')) b.setAttribute('aria-selected', String(b.dataset.cssTab === cssStudioTab));
   for (const p of shell.querySelectorAll('[data-css-pane]')) p.hidden = p.dataset.cssPane !== cssStudioTab;
   return;
  }
  const editKitBtn = e.target.closest('[data-css-edit-kit]');
  if (editKitBtn) {
   const kid = editKitBtn.dataset.cssEditKit;
   if (!(doc.cssKits || []).includes(kid)) {
    change(() => { doc.cssKits = [...(doc.cssKits || []), kid]; });
   }
   if (typeof openCodeWorkbench === 'function') openCodeWorkbench({ tab: 'kit:' + kid });
   return;
  }
  const resetKitBtn = e.target.closest('[data-css-reset-kit]');
  if (resetKitBtn) {
   const kid = resetKitBtn.dataset.cssResetKit;
   change(() => {
    if (doc.cssKitOverrides) {
     delete doc.cssKitOverrides[kid];
     if (!Object.keys(doc.cssKitOverrides).length) delete doc.cssKitOverrides;
    }
   });
   syncProjectCustomCss(doc);
   openCssStudioDialog('kits');
   notice('已恢复 ' + kid + '.css 为默认样式');
   return;
  }
  if (e.target.closest('[data-css-jump-import]')) {
   openCssStudioDialog('import');
   return;
  }
  const kitBtn = e.target.closest('[data-css-toggle-kit]');
  if (kitBtn) {
   const kid = kitBtn.dataset.cssToggleKit;
   change(() => {
    const cur = Array.isArray(doc.cssKits) ? [...doc.cssKits] : [];
    const idx = cur.indexOf(kid);
    if (idx >= 0) cur.splice(idx, 1); else cur.push(kid);
    if (cur.length) doc.cssKits = cur; else delete doc.cssKits;
   });
   openCssStudioDialog('kits');
   return;
  }
  if (e.target.closest('[data-css-pick-file]')) {
   $('#customCssPick')?.click();
   return;
  }
  if (e.target.closest('[data-css-new-paste]')) {
   editingCssId = null;
   $('#cssPasteName', shell).value = 'custom-' + ((doc.customCssFiles?.length || 0) + 1) + '.css';
   $('#cssPasteBody', shell).value = '';
   pasteWrap.hidden = false; pasteWrap.style.display = 'flex';
   $('#cssPasteBody', shell).focus();
   return;
  }
  if (e.target.closest('[data-css-paste-cancel]')) {
   pasteWrap.hidden = true; pasteWrap.style.display = 'none';
   return;
  }
  if (e.target.closest('[data-css-paste-save]')) {
   const name = ($('#cssPasteName', shell).value || 'custom.css').trim().slice(0, 100);
   const css = ($('#cssPasteBody', shell).value || '').slice(0, 350000);
   if (!css.trim()) { notice('请先输入或粘贴 CSS 内容'); return; }
   change(() => {
    const arr = Array.isArray(doc.customCssFiles) ? [...doc.customCssFiles] : [];
    if (editingCssId) {
     const item = arr.find(x => x.id === editingCssId);
     if (item) { item.name = name; item.css = css; }
    } else {
     arr.push({ id: id(), name: /\.css$/i.test(name) ? name : name + '.css', css, enabled: true });
    }
    doc.customCssFiles = arr;
   });
   syncProjectCustomCss(doc);
   openCssStudioDialog('import');
   notice('已保存 CSS 样式表并实时应用到画布');
   return;
  }
  const editBtn = e.target.closest('[data-css-file-edit]');
  if (editBtn) {
   const item = (doc.customCssFiles || []).find(x => x.id === editBtn.dataset.cssFileEdit);
   if (!item) return;
   editingCssId = item.id;
   $('#cssPasteName', shell).value = item.name;
   $('#cssPasteBody', shell).value = item.css;
   pasteWrap.hidden = false; pasteWrap.style.display = 'flex';
   $('#cssPasteBody', shell).focus();
   return;
  }
  const delBtn = e.target.closest('[data-css-file-del]');
  if (delBtn) {
   const did = delBtn.dataset.cssFileDel;
   change(() => {
    const next = (doc.customCssFiles || []).filter(x => x.id !== did);
    if (next.length) doc.customCssFiles = next; else delete doc.customCssFiles;
   });
   syncProjectCustomCss(doc);
   openCssStudioDialog('import');
   return;
  }
  const insBtn = e.target.closest('[data-css-insert-widget]');
  if (insBtn) {
   insertRetroOsWidget(insBtn.dataset.cssInsertWidget);
   return;
  }
 });

 shell.addEventListener('change', e => {
  const tog = e.target.closest('[data-css-file-toggle]');
  if (tog) {
   const fid = tog.dataset.cssFileToggle;
   change(() => {
    const item = (doc.customCssFiles || []).find(x => x.id === fid);
    if (item) item.enabled = !!tog.checked;
   });
   syncProjectCustomCss(doc);
  }
 });
}

// Local .css file import handler
if (typeof document !== 'undefined') {
 document.addEventListener('change', async e => {
  if (e.target?.id === 'customCssPick') {
   const f = e.target.files?.[0];
   e.target.value = '';
   if (!f || !doc) return;
   if (f.size > 350000) { notice('单个 CSS 文件不能超过 350 KB'); return; }
   try {
    const text = await f.text();
    change(() => {
     const arr = Array.isArray(doc.customCssFiles) ? [...doc.customCssFiles] : [];
     arr.push({ id: id(), name: f.name.slice(0, 100), css: text, enabled: true });
     doc.customCssFiles = arr;
    });
    syncProjectCustomCss(doc);
    if (modal.open && $('.cssStudioShell', modal)) openCssStudioDialog('import');
    notice('已导入外部 CSS：「' + f.name + '」');
   } catch { notice('无法读取该 CSS 文件'); }
   return;
  }
  if (e.target?.dataset?.cssClassInput !== undefined && doc && !preview) {
   const o = one();
   if (!o || o.locked) return;
   const clean = String(e.target.value || '').replace(/[^a-zA-Z0-9_\-\s]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
   e.target.value = clean;
   change(() => {
    if (clean) o.cssClass = clean; else delete o.cssClass;
    if (o.variants) for (const q of Object.values(o.variants)) if (q) delete q.cssClass;
   });
  }
 });
}

globalThis.CSS_KIT_META = CSS_KIT_META;
globalThis.RETRO_OS_WIDGETS = RETRO_OS_WIDGETS;
globalThis.scopeCssRules = scopeCssRules;
globalThis.syncProjectCustomCss = syncProjectCustomCss;
globalThis.projectCssScopeClasses = projectCssScopeClasses;
globalThis.projectRawCssForIframe = projectRawCssForIframe;
globalThis.getEffectiveKitCss = getEffectiveKitCss;
globalThis.validCssKits = validCssKits;
globalThis.validCssKitOverrides = validCssKitOverrides;
globalThis.validCustomCssFiles = validCustomCssFiles;
globalThis.validCssClass = validCssClass;
globalThis.attachCssStudioExport = attachCssStudioExport;
globalThis.layerCssClassUI = layerCssClassUI;
globalThis.insertRetroOsWidget = insertRetroOsWidget;
globalThis.openCssStudioDialog = openCssStudioDialog;
