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
  desc: '像素级 Win98 经典 3D 浮雕窗口、标题栏控件、树形文件夹、凹陷滚轮框与状态栏。',
  chips: ['window', 'title-bar', 'window-body', 'sunken-panel', 'status-bar', 'field-row']
 },
 {
  id: '7', name: 'Windows 7 Aero Glass', lib: '7.css', stars: '2.5k★ MIT',
  desc: '正版 Win7 极光毛玻璃窗框、发光红/蓝标题栏按钮、绿色 Aero 进度条与命令栏。',
  chips: ['window glass active', 'title-bar', 'window-body has-space', 'status-bar', 'has-scrollbar']
 },
 {
  id: 'xp', name: 'Windows XP Luna', lib: 'XP.css', stars: '3.1k★ MIT',
  desc: '经典蓝绿 Luna 质感窗口、圆角高光蓝色标题栏、橙边悬停按钮与经典标签页。',
  chips: ['window', 'title-bar', 'window-body', 'sunken-panel', 'status-bar']
 },
 {
  id: 'system', name: 'Classic Apple Mac OS', lib: 'system.css', stars: '3.9k★ MIT',
  desc: '复古 Macintosh System 6/7 黑白条纹标题栏、Chicago 像素字与极简桌面弹窗。',
  chips: ['window', 'standard-dialog', 'title-bar', 'window-pane', 'btn', 'btn-default']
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

// Pre-scope all 4 vendored MIT CSS kits ONCE under isolated .wc-kit-<id> classes
(function mountVendoredCssKits() {
 if (typeof document === 'undefined' || !window.WEBCRAFT_CSS_KITS) return;
 if (document.getElementById('wcCssKitsStyle')) return;
 const chunks = [];
 for (const [kitId, meta] of Object.entries(window.WEBCRAFT_CSS_KITS)) {
  if (!meta?.css) continue;
  // Normalize embed wrapper defaults inside kits so retro OS chrome fills cleanly
  const scoped = scopeCssRules(meta.css, '.wc-kit-' + kitId);
  chunks.push(`/* === ${meta.name} (${meta.repo}, MIT) === */\n${scoped}`);
 }
 chunks.push(
  '.wc-embed-inline{width:100%;height:100%;overflow:visible;border-radius:inherit;text-align:left;white-space:normal;color:#111111}' +
  '.wc-embed-inline *{box-sizing:border-box}' +
  '.wc-kit-98 .wc-embed-inline,.wc-kit-98 .window{color:#000000;font-family:"Pixelated MS Sans Serif",Arial,sans-serif}' +
  '.wc-kit-7 .wc-embed-inline,.wc-kit-7 .window{color:#111111;font-family:"Segoe UI","Microsoft YaHei",sans-serif}' +
  '.wc-kit-xp .wc-embed-inline,.wc-kit-xp .window{color:#000000}' +
  '.wc-kit-xp .wc-embed-inline button:not([aria-label]){color:#111111;text-shadow:none}' +
  '.wc-kit-system .wc-embed-inline,.wc-kit-system .window{color:#000000}'
 );
 const st = document.createElement('style');
 st.id = 'wcCssKitsStyle';
 st.textContent = chunks.join('\n');
 document.head.appendChild(st);
})();

let lastCustomCssSig = '';
function syncProjectCustomCss(project = doc) {
 if (typeof document === 'undefined') return;
 const list = (project?.customCssFiles || []).filter(f => f && f.enabled !== false && f.css?.trim());
 const sig = list.map(f => f.id + ':' + f.css.length + ':' + f.css.slice(0, 64)).join('|');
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
  if (['98', 'xp', '7', 'system'].includes(k)) cls.push('wc-kit-' + k);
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
  const kit = window.WEBCRAFT_CSS_KITS?.[k];
  if (kit?.css) out += '\n' + kit.css;
 }
 for (const f of (project.customCssFiles || [])) {
  if (f && f.enabled !== false && f.css?.trim()) out += '\n' + f.css;
 }
 return out;
}

// Validation helpers
function validCssKits(kits) {
 if (kits === undefined || kits === null) return true;
 if (!Array.isArray(kits) || kits.length > 8) return false;
 return kits.every(k => ['98', 'xp', '7', 'system'].includes(k));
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
 const kits = (project?.cssKits || []).filter(k => window.WEBCRAFT_CSS_KITS?.[k]?.css);
 for (const k of kits) {
  const fname = 'assets/kit-' + k + '.css';
  files[fname] = new TextEncoder().encode(window.WEBCRAFT_CSS_KITS[k].css);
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
  `<button type="button" class="animChip" data-a="appendCssClass:${esc(cls)}" title="附加类名 ${esc(cls)}">+ ${esc(cls)}</button>`
 )).join('');
 const val = v.cssClass || '';
 return group('自定义 CSS 类名',
  `<label class="field wideField"><span>class</span><input type="text" data-css-class-input value="${esc(val)}" placeholder="如 window active / card" maxlength="160" aria-label="图层自定义 CSS 类名"></label>` +
  (chips ? `<div class="animChipGrid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:6px">${chips}</div>` : '') +
  '<p class="hint">配合「CSS 主题库」或导入的 .css 文件，为任意图层赋予原生样式类名。</p>',
  B('openCssStudio', 'palette', 'CSS 库', 'quiet', '管理内置复古系统 CSS 套件或导入本地 .css')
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
  return `<div class="cssKitCard${on ? ' on' : ''}">` +
   `<div class="cssKitHead"><strong>${esc(k.name)}</strong><span class="cssKitBadge">${esc(k.lib)} · ${esc(k.stars)}</span></div>` +
   `<p>${esc(k.desc)}</p>` +
   `<div class="cssKitActs">` +
    `<button type="button" class="${on ? 'primary' : 'outline'}" data-css-toggle-kit="${k.id}">${on ? '已启用 ✓（点击关闭）' : '启用此 CSS 套件'}</button>` +
   `</div></div>`;
 }).join('') + '</div>' +
 '<p class="hint" style="margin-top:8px">所有套件均已内置离线（含像素字体与系统图标），启用后在画布、预览和导出 ZIP 内即时生效，且自动隔离不影响编辑器界面。</p>';

 const importHtml =
  '<div class="cssImportTop">' +
   '<button type="button" class="primary" data-css-pick-file>' + I('upload', 14) + ' 从电脑导入 .css 文件</button>' +
   '<button type="button" class="outline" data-css-new-paste>' + I('file-code-2', 14) + ' 粘贴 / 新建样式表</button>' +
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
globalThis.validCssKits = validCssKits;
globalThis.validCustomCssFiles = validCustomCssFiles;
globalThis.validCssClass = validCssClass;
globalThis.attachCssStudioExport = attachCssStudioExport;
globalThis.layerCssClassUI = layerCssClassUI;
globalThis.insertRetroOsWidget = insertRetroOsWidget;
globalThis.openCssStudioDialog = openCssStudioDialog;
