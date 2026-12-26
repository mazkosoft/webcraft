'use strict';
// Custom Site Cursor + HTML Embed Component Block (head libs + HTML + CSS + JS) + Site <head>/<body> Code Injection
// Zero external dependencies required by editor, strict validation, isolated iframe preview, clean static ZIP output.

const cursorSvgUri = svg => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));

const SITE_CURSOR_PRESETS = {
 default: [
  { key: 'auto', name: '系统默认' },
  {
   key: 'glass-arrow', name: '晴空玻璃箭头', x: 3, y: 2,
   src: cursorSvgUri('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#8ed8ff"/><stop offset="100%" stop-color="#1570d8"/></linearGradient></defs><path d="M4 3L21 14L13.5 15.8L10.5 23.5Z" fill="url(#g)" stroke="#0d4b96" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 5.8L16.2 12.6L11.4 13.8Z" fill="#ffffff" opacity="0.65"/></svg>')
  },
  {
   key: 'dot', name: '极简光点', x: 10, y: 10,
   src: cursorSvgUri('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5" fill="rgba(255,255,255,0.28)" stroke="#1570d8" stroke-width="1.5"/><circle cx="10" cy="10" r="2.8" fill="#1570d8"/></svg>')
  },
  {
   key: 'crosshair', name: '精密十字', x: 12, y: 12,
   src: cursorSvgUri('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2v7M12 15v7M2 12h7M15 12h7" stroke="#0f3e78" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#38b6ff" stroke="#ffffff" stroke-width="1"/></svg>')
  },
  {
   key: 'spark', name: '星芒指针', x: 12, y: 12,
   src: cursorSvgUri('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5Z" fill="#e6f7ff" stroke="#1266c8" stroke-width="1.4" stroke-linejoin="round"/></svg>')
  }
 ],
 pointer: [
  { key: 'auto', name: '系统手型 / 跟随默认' },
  {
   key: 'glass-hand', name: '蓝玻璃光环指针', x: 14, y: 14,
   src: cursorSvgUri('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><defs><radialGradient id="r" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#7dd4ff" stop-opacity="0.72"/><stop offset="100%" stop-color="#0e68d4" stop-opacity="0.88"/></radialGradient></defs><circle cx="14" cy="14" r="10.5" fill="url(#r)" stroke="#ffffff" stroke-width="1.6"/><circle cx="14" cy="14" r="3.2" fill="#ffffff"/></svg>')
  },
  {
   key: 'ring', name: '柔和扩散圈', x: 12, y: 12,
   src: cursorSvgUri('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="rgba(56,182,255,0.22)" stroke="#0f66cc" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="#ffffff" stroke="#0f66cc" stroke-width="1"/></svg>')
  }
 ]
};

const EMBED_SNIPPETS = [
 {
  key: 'badge',
  name: '毛玻璃徽章',
  head: '',
  html: '<div class="wc-demo-badge"><span class="dot"></span><strong>ONLINE · 2026</strong><em>晴空视觉档案</em></div>',
  css: '.wc-demo-badge{height:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 18px;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.88),rgba(205,235,255,.78));border:1px solid rgba(74,148,216,.65);box-shadow:inset 0 1px 0 #fff,0 6px 18px rgba(16,80,150,.16);font:600 13px/1 system-ui,sans-serif;color:#0e3d70}.wc-demo-badge .dot{width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#e8ffff,#0fa4ff 60%,#0a4fa8);box-shadow:0 0 8px #38d0ff}.wc-demo-badge em{font-style:normal;font-weight:500;opacity:.75}',
  js: '',
  runInEditor: false
 },
 {
  key: 'svg-wave',
  name: 'SVG 水波卡',
  head: '',
  html: '<div class="wc-wave-card"><svg viewBox="0 0 360 140" preserveAspectRatio="none"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#88d8ff" stop-opacity=".75"/><stop offset="100%" stop-color="#1778e2" stop-opacity=".9"/></linearGradient></defs><path d="M0 64 Q 90 22 180 60 T 360 54 L 360 140 L 0 140 Z" fill="url(#wg)"/></svg><div class="cap"><strong>SVG 自定义嵌入块</strong><span>支持前置库 &lt;head&gt;、HTML、CSS 与 JS</span></div></div>',
  css: '.wc-wave-card{position:relative;width:100%;height:100%;border-radius:12px;overflow:hidden;background:linear-gradient(180deg,#eef8ff,#cdeaff);border:1px solid #8bc2ee;font-family:system-ui,sans-serif}.wc-wave-card svg{position:absolute;inset:0;width:100%;height:100%}.wc-wave-card .cap{position:relative;z-index:1;padding:18px;color:#0d3b6e}.wc-wave-card strong{display:block;font-size:15px;margin-bottom:4px}.wc-wave-card span{font-size:12px;opacity:.8}',
  js: '',
  runInEditor: false
 },
 {
  key: 'clock',
  name: '动态时钟 (JS)',
  head: '<!-- 可在此处引入任意外部库 <link> / <script src="..."> -->',
  html: '<div class="wc-clock"><small>LOCAL STUDIO TIME</small><strong id="wcClockVal">--:--:--</strong></div>',
  css: '.wc-clock{height:100%;display:grid;place-content:center;gap:4px;text-align:center;border-radius:12px;background:linear-gradient(180deg,#eff8ff,#cce6ff);border:1px solid #7ab5e8;box-shadow:inset 0 1px 0 #fff;font-family:ui-monospace,Consolas,monospace;color:#0c3b70}.wc-clock small{font-size:10px;letter-spacing:.12em;opacity:.75}.wc-clock strong{font-size:24px;font-weight:700}',
  js: 'const el=document.getElementById("wcClockVal");const tick=()=>{if(el)el.textContent=new Date().toLocaleTimeString("zh-CN",{hour12:false})};tick();setInterval(tick,1000);',
  runInEditor: true
 },
 {
  key: 'form',
  name: '留言订阅框',
  head: '',
  html: '<form class="wc-mini-form" onsubmit="event.preventDefault();this.querySelector(\'button\').textContent=\'已订阅 ✓\'"><input type="email" required placeholder="输入你的邮箱"><button type="submit">订阅更新</button></form>',
  css: '.wc-mini-form{height:100%;display:flex;align-items:center;gap:8px;padding:10px;border-radius:10px;background:rgba(255,255,255,.86);border:1px solid #9ec7e8;box-sizing:border-box;font-family:system-ui,sans-serif}.wc-mini-form input{flex:1;min-width:0;height:36px;padding:0 12px;border:1px solid #b5d5f0;border-radius:8px;font-size:13px;outline:none}.wc-mini-form button{height:36px;padding:0 16px;border:0;border-radius:8px;background:linear-gradient(180deg,#30a0ff,#0f66d0);color:#fff;font-size:13px;font-weight:600;cursor:pointer}',
  js: '',
  runInEditor: false
 }
];

function validCursorSlot(s) {
 if (s == null) return true;
 if (typeof s !== 'object' || Array.isArray(s)) return false;
 if (s.preset != null && (typeof s.preset !== 'string' || s.preset.length > 40)) return false;
 if (s.src != null && (typeof s.src !== 'string' || s.src.length > 260000 || !/^data:image\/(png|svg\+xml|x-icon|vnd\.microsoft\.icon|webp|jpeg);base64,/i.test(s.src))) return false;
 if (s.x != null && !(typeof s.x === 'number' && Number.isFinite(s.x) && s.x >= 0 && s.x <= 128)) return false;
 if (s.y != null && !(typeof s.y === 'number' && Number.isFinite(s.y) && s.y >= 0 && s.y <= 128)) return false;
 return true;
}
function validSiteCursor(c) {
 if (c == null) return true;
 if (typeof c !== 'object' || Array.isArray(c)) return false;
 return validCursorSlot(c.default) && validCursorSlot(c.pointer);
}
function validCustomCode(c) {
 if (c == null) return true;
 if (typeof c !== 'object' || Array.isArray(c)) return false;
 if (c.head != null && (typeof c.head !== 'string' || c.head.length > 65536)) return false;
 if (c.body != null && (typeof c.body !== 'string' || c.body.length > 65536)) return false;
 return true;
}

function resolveCursorSlot(slot, kind) {
 if (!slot) return null;
 if (slot.src) return { src: slot.src, x: clamp(Math.round(slot.x || 0), 0, 128), y: clamp(Math.round(slot.y || 0), 0, 128) };
 if (slot.preset && slot.preset !== 'auto') {
  const found = (SITE_CURSOR_PRESETS[kind] || []).find(p => p.key === slot.preset);
  if (found?.src) return { src: found.src, x: found.x || 0, y: found.y || 0 };
 }
 return null;
}

function siteCursorCSS(project = doc, fileMap = null, rootSel = 'html,body') {
 const c = project?.siteCursor;
 if (!c) return '';
 const def = resolveCursorSlot(c.default, 'default');
 const ptr = resolveCursorSlot(c.pointer, 'pointer');
 if (!def && !ptr) return '';
 const emitUrl = (item, name) => {
  if (!fileMap) return item.src;
  const [head, raw] = item.src.split(',');
  const mime = head.slice(5).split(';')[0].toLowerCase();
  const ext = mime.includes('svg') ? 'svg' : mime.includes('icon') ? 'ico' : mime.split('/')[1] || 'png';
  const fpath = 'assets/' + name + '.' + ext;
  fileMap[fpath] = Uint8Array.from(atob(raw), ch => ch.charCodeAt(0));
  return fpath;
 };
 let css = '';
 if (def) {
  const u = emitUrl(def, 'cursor-default');
  css += `${rootSel}{cursor:url("${u}") ${def.x} ${def.y},auto}`;
 }
 if (ptr) {
  const u = emitUrl(ptr, 'cursor-pointer');
  const sel = rootSel === 'html,body'
   ? 'a,button,[role="link"],[role="button"],.wc-hfx,[data-jump]'
   : `${rootSel} a,${rootSel} button,${rootSel} [role="link"],${rootSel} [role="button"],${rootSel} .wc-hfx,${rootSel} [data-jump]`;
  css += `${sel}{cursor:url("${u}") ${ptr.x} ${ptr.y},pointer!important}`;
 }
 return css;
}

function collectEmbedHeads(p) {
 if (!p?.layers) return '';
 const seen = new Set(), out = [];
 for (const o of p.layers) {
  if (o.kind !== 'embed') continue;
  const sources = [o, ...Object.values(o.variants || {})];
  for (const s of sources) {
   const raw = typeof s?.head === 'string' ? s.head.trim() : '';
   if (raw && !seen.has(raw)) { seen.add(raw); out.push(raw); }
  }
 }
 return out.join('\n');
}

function siteCursorUI() {
 const c = doc.siteCursor || {};
 const def = c.default || {}, ptr = c.pointer || {};
 const hasCustom = !!(def.src || ptr.src || (def.preset && def.preset !== 'auto') || (ptr.preset && ptr.preset !== 'auto'));
 const activeName = def.src ? '自定义' : (SITE_CURSOR_PRESETS.default.find(x => x.key === def.preset && x.key !== 'auto')?.name || (ptr.src || (ptr.preset && ptr.preset !== 'auto') ? '已设置' : ''));
 const open = openDetail === 'siteCursor';
 const labelText = hasCustom ? '自定义鼠标光标 · ' + activeName : '自定义鼠标光标';
 const slotRow = (kind, rowTitle, cur) => {
  const optsHtml = SITE_CURSOR_PRESETS[kind].map(p =>
   `<option value="${p.key}" ${(cur.src ? 'custom' : (cur.preset || 'auto')) === p.key ? 'selected' : ''}>${esc(p.name)}</option>`
  ).join('') + (cur.src ? '<option value="custom" selected>已上传自定义光标</option>' : '');
  const resolvedCur = resolveCursorSlot(cur, kind);
  const previewChip = resolvedCur ? `<img class="cursorThumb" src="${esc(resolvedCur.src)}" alt="">` : '<span class="cursorThumb empty" aria-hidden="true">' + I('mouse-pointer-2', 13) + '</span>';
  const hotspot = cur.src ? pair(
   `<label class="field"><span>热点 X</span><input type="number" data-cursor-hot="${kind}:x" min="0" max="128" value="${Math.round(cur.x || 0)}"><em>px</em></label>`,
   `<label class="field"><span>热点 Y</span><input type="number" data-cursor-hot="${kind}:y" min="0" max="128" value="${Math.round(cur.y || 0)}"><em>px</em></label>`
  ) : '';
  return `<div class="cursorSlot"><div class="cursorSlotHead"><span>${rowTitle}</span>${cur.src || (cur.preset && cur.preset !== 'auto') ? ico('clearCursor:' + kind, 'x', '恢复系统光标') : ''}</div>` +
   `<div class="cursorRow">${previewChip}<label class="pick cursorPick"><select data-cursor-preset="${kind}" aria-label="${rowTitle}">${optsHtml}</select>${I('chevron-down', 13)}</label>${ico('pickCursor:' + kind, 'upload', '上传自定义光标（PNG/SVG/CUR ≤ 128KB）')}</div>${hotspot}</div>`;
 };
 const body = open ? div('block siteSubBlock',
  slotRow('default', '默认光标', def) +
  slotRow('pointer', '悬停按钮/链接光标', ptr) +
  '<p class="hint">按 P 预览可实时体验光标，导出 ZIP 自动写入 assets。</p>') : '';
 return div('jump', B('details:siteCursor', 'mouse-pointer-2', labelText) + I(open ? 'chevron-down' : 'chevron-right', 14)) + body;
}

function siteCustomCodeUI() {
 const cc = doc.customCode || {};
 const hasHead = !!(cc.head && cc.head.trim()), hasBody = !!(cc.body && cc.body.trim());
 const open = openDetail === 'siteCode';
 const summaryTag = hasHead || hasBody ? [hasHead ? 'Head' : '', hasBody ? 'Body' : ''].filter(Boolean).join(' + ') : '';
 const labelText = summaryTag ? 'HTML 代码与组件 · ' + summaryTag : 'HTML 代码与组件';
 const body = open ? div('block siteSubBlock',
  B('openSiteCode', 'code-xml', hasHead || hasBody ? '编辑站点 <head> / <body> 代码' : '添加站点 <head> / <body> 代码', 'menuAction', '向导出网页注入全局依赖库、CSS、字体或脚本') +
  B('insertEmbed', 'plus', '在画布插入 HTML 代码块', 'menuAction', '创建支持前置库 <head>、HTML、CSS 与 JS 的自由组件块')) : '';
 return div('jump', B('details:siteCode', 'code-xml', labelText) + I(open ? 'chevron-down' : 'chevron-right', 14)) + body;
}

function embedSrcdoc(v, allowScripts = false) {
 const headExtra = allowScripts ? (v.head || '') : String(v.head || '').replace(/<script[\s\S]*?<\/script>/gi, '');
 const kitCss = typeof projectRawCssForIframe === 'function' ? projectRawCssForIframe(doc) : '';
 const css = '*{box-sizing:border-box}html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent}' + kitCss + '\n' + (v.css || '');
 const body = allowScripts ? (v.html || '') : String(v.html || '').replace(/<script[\s\S]*?<\/script>/gi, '');
 const jsBlock = allowScripts && v.js?.trim() ? '<script>(function(){try{' + v.js + '\n}catch(e){console.error(e)}})();<\/script>' : '';
 return '<!doctype html><html><head><meta charset="utf-8">' + headExtra + '<style>' + css + '</style></head><body>' + body + jsBlock + '</body></html>';
}

function embedPreviewMarkup(v, live = false, website = false) {
 if (website) {
  const cssBlock = v.css?.trim() ? '<style>' + v.css + '</style>' : '';
  const jsBlock = v.js?.trim() ? '<script>(function(){' + v.js + '\n})();<\/script>' : '';
  return '<div class="wc-embed-root" style="width:100%;height:100%;overflow:visible;border-radius:inherit;color:#111111;text-align:left;white-space:normal">' +
   cssBlock + (v.html || '') + jsBlock + '</div>';
 }
 // Pure HTML/CSS retro OS kit widgets render synchronously inline so backdrop-filter glass blurs the wallpaper
 // and Home screen thumbnails + wheel scrollboxes work instantaneously with zero iframe overhead!
 if (v.inlineKit && !v.js?.trim()) {
  const safeHtml = String(v.html || '').replace(/<script[\s\S]*?<\/script>/gi, '');
  const cssBlock = v.css?.trim() ? '<style>' + v.css + '</style>' : '';
  return '<div class="wc-embed-inline" style="' + (live ? 'pointer-events:none;' : 'pointer-events:auto;') + '">' + cssBlock + safeHtml + '</div>';
 }
 const allow = !live || !!v.runInEditor;
 const sandbox = allow ? 'allow-scripts allow-same-origin' : '';
 const pe = live ? 'pointer-events:none;' : '';
 return '<iframe class="wc-embed-frame" sandbox="' + sandbox + '" style="width:100%;height:100%;border:0;display:block;background:transparent;border-radius:inherit;' + pe + '" srcdoc="' + esc(embedSrcdoc(v, allow)) + '"></iframe>';
}

function insertEmbedBlock(snippetKey = 'badge') {
 if (!doc || bench || preview) return;
 const sn = EMBED_SNIPPETS.find(s => s.key === snippetKey) || EMBED_SNIPPETS[0];
 const w = dev === 2 ? Math.min(340, width() - 24) : 340, h = 120;
 const x = Math.max(16, Math.round((width() - w) / 2)), y = Math.max(80, Math.round(height() * 0.28));
 const o = shape('embed', x, y, w, h, {
  name: 'HTML 代码块', color: 'transparent', r: 10,
  head: sn.head || '', html: sn.html, css: sn.css || '', js: sn.js || '',
  ...(sn.runInEditor ? { runInEditor: true } : {})
 });
 newItem(o);
 notice('已插入 HTML 代码块 · 双击或在右侧可编辑前置库 <head> / HTML / CSS / JS');
}

function writeEmbedFields(o, fields) {
 for (const [k, val] of Object.entries(fields)) {
  o[k] = val;
  if (o.variants) {
   for (const q of Object.values(o.variants)) if (q && Object.hasOwn(q, k)) delete q[k];
  }
 }
}

function embedInspectorUI(o, v) {
 const tags = [
  v.head?.trim() ? 'Head' : '',
  v.html?.trim() ? 'HTML' : '',
  v.css?.trim() ? 'CSS' : '',
  v.js?.trim() ? 'JS' : ''
 ].filter(Boolean).join(' · ') || '空代码块';
 const runToggle = `<label class="embedRunRow" title="允许此代码块在画布沙箱中执行 JS 与加载 <head> 依赖库"><input type="checkbox" data-embed-run${v.runInEditor ? ' checked' : ''}><span>在画布运行脚本与前置库</span></label>`;
 return group('HTML 代码块',
  B('editEmbed', 'code-xml', '编辑代码', 'outline embedEditBtn', '打开 4 标签代码编辑器（支持前置库 <head> / HTML / CSS / JS，也可双击代码块）') +
  runToggle +
  '<p class="hint embedStatusHint">已配置：' + esc(tags) + '</p>');
}

function parseFullHtmlSnippet(raw) {
 const s = String(raw || '');
 const headMatch = s.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
 const bodyMatch = s.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
 if (!headMatch && !bodyMatch) return null;
 let head = headMatch ? headMatch[1].trim() : '';
 let html = bodyMatch ? bodyMatch[1].trim() : s;
 const styles = [];
 head = head.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, c) => { styles.push(c.trim()); return ''; }).trim();
 html = html.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, c) => { styles.push(c.trim()); return ''; }).trim();
 const scripts = [];
 html = html.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (_, c) => { scripts.push(c.trim()); return ''; }).trim();
 return { head, html, css: styles.join('\n'), js: scripts.join('\n') };
}

function openEmbedCodeDialog(o = one()) {
 if (!o || o.kind !== 'embed' || o.locked) return;
 const v = inspected(o);
 const state = { head: v.head || '', html: v.html || '', css: v.css || '', js: v.js || '', runInEditor: !!v.runInEditor };
 const tabDef = [
  ['head', '前置库 <head>', '可填写外部库 <script src="...">、<link rel="stylesheet" href="..."> 或自定义字体引用（导出时自动提升到页面 <head> 去重）'],
  ['html', 'HTML', '编写组件 HTML / SVG 结构；也可以直接粘贴完整含 <head>/<body> 的代码后点「智能拆分」'],
  ['css', 'CSS', '编写此组件的样式规则（可选）'],
  ['js', 'JS 脚本', '编写组件初始化与交互脚本（可选，开启下方「在画布运行脚本」即可实时预览）']
 ];
 const rawName = itemName(o);
 const modalTitle = rawName && rawName !== 'HTML 代码块' ? 'HTML 代码块 · ' + esc(rawName) : 'HTML 代码块';
 dialog(dialogHead(modalTitle) +
  '<form class="codeModalForm">' +
  '<div class="codeSnipBar"><span>示例：</span>' + EMBED_SNIPPETS.map(s => `<button type="button" class="quiet" data-code-snip="${s.key}">${esc(s.name)}</button>`).join('') +
  '<button type="button" class="outline codeSplitBtn" data-code-split title="把当前粘贴的完整 HTML 文档自动拆分到 Head / HTML / CSS / JS 四个标签">智能拆分整页</button></div>' +
  '<div class="embedTabs" role="tablist">' + tabDef.map(([k, name], i) => `<button type="button" role="tab" data-embed-tab="${k}" aria-selected="${i === 1}">${esc(name)}</button>`).join('') + '</div>' +
  '<p class="codeTabTip" id="embedTabTip"></p>' +
  '<div class="codeField"><textarea id="embedCodeArea" rows="12" spellcheck="false"></textarea></div>' +
  '<label class="inline embedRunCheck"><input type="checkbox" id="embedRunInEditor"' + (state.runInEditor ? ' checked' : '') + '><span>在画布沙箱中运行脚本与前置依赖库（适合 Chart / Lottie / 时钟等动态组件）</span></label>' +
  '<footer>' + B('cancel', '', '取消') + '<button class="primary" type="submit">保存并应用</button></footer></form>', true);

 const form = $('.codeModalForm', modal), area = $('#embedCodeArea', modal), tipEl = $('#embedTabTip', modal), runEl = $('#embedRunInEditor', modal);
 let activeTab = 'html';
 const switchTab = k => {
  state[activeTab] = area.value;
  activeTab = k;
  const info = tabDef.find(x => x[0] === k) || tabDef[1];
  tipEl.textContent = info[2];
  area.value = state[k];
  area.placeholder = info[2];
  for (const b of form.querySelectorAll('[data-embed-tab]')) b.setAttribute('aria-selected', String(b.dataset.embedTab === k));
  area.focus();
 };
 area.addEventListener('input', () => { state[activeTab] = area.value; });
 form.addEventListener('click', e => {
  const tabBtn = e.target.closest('[data-embed-tab]');
  if (tabBtn) { switchTab(tabBtn.dataset.embedTab); return; }
  const snipBtn = e.target.closest('[data-code-snip]');
  if (snipBtn) {
   const sn = EMBED_SNIPPETS.find(s => s.key === snipBtn.dataset.codeSnip);
   if (sn) {
    state.head = sn.head || ''; state.html = sn.html || ''; state.css = sn.css || ''; state.js = sn.js || '';
    runEl.checked = !!sn.runInEditor;
    area.value = state[activeTab];
   }
   return;
  }
  if (e.target.closest('[data-code-split]')) {
   state[activeTab] = area.value;
   const parsed = parseFullHtmlSnippet(state[activeTab] || state.html);
   if (!parsed) { notice('未检测到 <head> 或 <body> 标签，无需拆分'); return; }
   state.head = [state.head, parsed.head].filter(Boolean).join('\n');
   state.html = parsed.html;
   state.css = [state.css, parsed.css].filter(Boolean).join('\n');
   state.js = [state.js, parsed.js].filter(Boolean).join('\n');
   area.value = state[activeTab];
   notice('已自动拆分到 前置库 <head> / HTML / CSS / JS');
  }
 });
 const commit = () => {
  state[activeTab] = area.value;
  const head = state.head.slice(0, 65536), html = state.html.slice(0, 65536), css = state.css.slice(0, 65536), js = state.js.slice(0, 65536);
  const runInEditor = !!runEl.checked;
  modal.close();
  change(() => {
   writeEmbedFields(o, { head, html, css, js, runInEditor });
  });
  notice('已更新 HTML 代码块');
 };
 form.onsubmit = e => { e.preventDefault(); commit(); };
 form.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); commit(); } });
 switchTab('html');
}

let siteSettingsModalState = null;
function cursorSlotMarkup(kind, rowTitle, cur) {
 const optsHtml = SITE_CURSOR_PRESETS[kind].map(p =>
  `<option value="${p.key}" ${(cur.src ? 'custom' : (cur.preset || 'auto')) === p.key ? 'selected' : ''}>${esc(p.name)}</option>`
 ).join('') + (cur.src ? '<option value="custom" selected>已上传自定义光标</option>' : '');
 const resolvedCur = resolveCursorSlot(cur, kind);
 const previewChip = resolvedCur ? `<img class="cursorThumb" src="${esc(resolvedCur.src)}" alt="">` : '<span class="cursorThumb empty" aria-hidden="true">' + I('mouse-pointer-2', 13) + '</span>';
 const hotspot = cur.src ? pair(
  `<label class="field"><span>热点 X</span><input type="number" data-cursor-hot="${kind}:x" min="0" max="128" value="${Math.round(cur.x || 0)}"><em>px</em></label>`,
  `<label class="field"><span>热点 Y</span><input type="number" data-cursor-hot="${kind}:y" min="0" max="128" value="${Math.round(cur.y || 0)}"><em>px</em></label>`
 ) : '';
 return `<div class="cursorSlot"><div class="cursorSlotHead"><span>${rowTitle}</span>${cur.src || (cur.preset && cur.preset !== 'auto') ? ico('clearCursor:' + kind, 'x', '恢复系统光标') : ''}</div>` +
  `<div class="cursorRow">${previewChip}<label class="pick cursorPick"><select data-cursor-preset="${kind}" aria-label="${rowTitle}">${optsHtml}</select>${I('chevron-down', 13)}</label>${ico('pickCursor:' + kind, 'upload', '上传自定义光标（PNG/SVG/CUR ≤ 128KB）')}</div>${hotspot}</div>`;
}

function openSiteSettingsDialog(initialTab = 'meta', pageIndex = pi) {
 if (!doc) return;
 const idx = Number.isInteger(pageIndex) && doc.pages[pageIndex] ? pageIndex : pi;
 const targetPage = doc.pages[idx] || pg();
 const defaultTitle = targetPage.name + ' · ' + (doc.siteTitle || doc.name);
 const fav = doc.favicon;
 const c = doc.siteCursor || {};
 const cc = doc.customCode || {};
 const active = ['meta', 'cursor', 'code'].includes(initialTab) ? initialTab : 'meta';
 siteSettingsModalState = { tab: active, pageIndex: idx };

 dialog(dialogHead('站点设置') +
  '<form class="codeModalForm siteSettingsForm" id="siteSettingsForm">' +
  '<div class="siteSettingsTabs" role="tablist">' +
   [['meta', '基础信息与图标'], ['cursor', '自定义光标'], ['code', '全局代码']].map(([k, name]) =>
    `<button type="button" role="tab" data-site-tab="${k}" aria-selected="${k === active}">${esc(name)}</button>`
   ).join('') +
  '</div>' +
  '<div class="siteTabPane" data-site-pane="meta"' + (active === 'meta' ? '' : ' hidden') + '>' +
   '<label class="metaField"><span>页面标题 &lt;title&gt;（' + esc(targetPage.name) + '）</span><input type="text" id="sitePageTitle" maxlength="120" value="' + esc(targetPage.title || '') + '" placeholder="' + esc(defaultTitle) + '"></label>' +
   '<label class="metaField"><span>站点简介</span><input type="text" id="siteDescInput" maxlength="300" value="' + esc(doc.siteDescription || '') + '" placeholder="用于浏览器与分享卡片说明"></label>' +
   '<div class="metaField"><span>网站图标（Favicon）</span><div class="faviconRow">' +
    (fav ? '<img class="faviconThumb" src="' + esc(fav) + '" alt="Favicon">' : '<span class="faviconThumb empty" aria-hidden="true">' + I('globe', 14) + '</span>') +
    B('pickFavicon', 'image', fav ? '更换网站图标' : '上传网站图标', 'outline siteFavBtn', '支持 PNG / SVG / ICO / WebP（≤ 256 KB）') +
    (fav ? ico('clearFavicon', 'x', '清除网站图标') : '') +
   '</div></div>' +
  '</div>' +
  '<div class="siteTabPane" data-site-pane="cursor"' + (active === 'cursor' ? '' : ' hidden') + '>' +
   cursorSlotMarkup('default', '默认光标', c.default || {}) +
   cursorSlotMarkup('pointer', '悬停按钮 / 链接光标', c.pointer || {}) +
   (() => {
    const fx = doc.siteEffects || {};
    const cOpts = [['none','关闭拖尾特效'],['fairyDust','Tinkerbell 魔法星尘（MF2FM 经典）'],['bubble','漂浮透明气泡'],['snowflake','飘落雪花拖尾'],['rainbow','彩虹残影拖尾'],['ghost','复古幽灵残影'],['followingDot','Cargo 极简跟手光点'],['character','自定义符号拖尾（如 ✦ ✧ ★）']];
    const aOpts = [['none','无全屏氛围'],['snow','全屏飘雪（MF2FM）'],['petals','花瓣 / 落叶飘落'],['stars','夜空闪烁星点']];
    const kOpts = [['none','无点击特效'],['spark','Clicksplosion 点击星火绽放'],['hearts','Clicksplosion 点击爱心绽放']];
    return '<div class="siteFxBox">' +
     '<div class="animSub" style="margin-top:8px">复古 / 现代互动特效（内置 MIT cursor-effects + Canvas，离线可用）</div>' +
     '<label class="metaField"><span>光标动态拖尾</span><select id="siteCursorFx">' + cOpts.map(([k, n]) => `<option value="${k}"${(fx.cursorFx || 'none') === k ? ' selected' : ''}>${n}</option>`).join('') + '</select></label>' +
     '<label class="metaField"><span>自定义拖尾符号（仅「自定义符号」生效）</span><input type="text" id="siteCursorFxText" maxlength="24" value="' + esc(fx.cursorText || '✦ ✧ ★ ✩') + '" placeholder="✦ ✧ ★ ✩"></label>' +
     '<div class="siteFxTwoCol">' +
      '<label class="metaField"><span>全屏页面氛围</span><select id="siteAmbientFx">' + aOpts.map(([k, n]) => `<option value="${k}"${(fx.ambientFx || 'none') === k ? ' selected' : ''}>${n}</option>`).join('') + '</select></label>' +
      '<label class="metaField"><span>鼠标点击绽放</span><select id="siteClickFx">' + kOpts.map(([k, n]) => `<option value="${k}"${(fx.clickFx || 'none') === k ? ' selected' : ''}>${n}</option>`).join('') + '</select></label>' +
     '</div></div>';
   })() +
   '<p class="hint">按 P 预览可实时体验光标、拖尾与氛围特效，导出静态网站 ZIP 时自动打包离线运行。</p>' +
  '</div>' +
  '<div class="siteTabPane" data-site-pane="code"' + (active === 'code' ? '' : ' hidden') + '>' +
   '<label class="codeField"><span>&lt;head&gt; 前置代码（外部库 / CSS / 字体 / Meta）</span><textarea id="siteHeadCode" rows="6" spellcheck="false" placeholder="<link rel=&quot;stylesheet&quot; href=&quot;...&quot;>\n<script src=&quot;...&quot;></script>">' + esc(cc.head || '') + '</textarea></label>' +
   '<label class="codeField"><span>&lt;body&gt; 末尾代码（全局脚本 / 浮动小组件）</span><textarea id="siteBodyCode" rows="5" spellcheck="false" placeholder="<div>...</div> 或 <script>...</script>">' + esc(cc.body || '') + '</textarea></label>' +
   '<p class="hint">留空则不注入。导出静态网站 ZIP 时会自动写入每个导出页面。</p>' +
  '</div>' +
  '<footer>' + B('cancel', '', '关闭') + '<button class="primary" type="submit">保存设置</button></footer></form>', true);

 const form = $('#siteSettingsForm', modal);
 const switchTab = k => {
  siteSettingsModalState = { tab: k, pageIndex: idx };
  for (const b of form.querySelectorAll('[data-site-tab]')) b.setAttribute('aria-selected', String(b.dataset.siteTab === k));
  for (const p of form.querySelectorAll('[data-site-pane]')) p.hidden = p.dataset.sitePane !== k;
 };
 form.addEventListener('click', e => {
  const tb = e.target.closest('[data-site-tab]');
  if (tb) switchTab(tb.dataset.siteTab);
 });
 const commit = () => {
  const titleVal = ($('#sitePageTitle', form)?.value || '').trim().slice(0, 120);
  const descVal = ($('#siteDescInput', form)?.value || '').trim().slice(0, 300);
  const head = ($('#siteHeadCode', form)?.value || '').slice(0, 65536);
  const body = ($('#siteBodyCode', form)?.value || '').slice(0, 65536);
  const cursorFx = $('#siteCursorFx', form)?.value || 'none';
  const cursorText = ($('#siteCursorFxText', form)?.value || '').trim().slice(0, 24);
  const ambientFx = $('#siteAmbientFx', form)?.value || 'none';
  const clickFx = $('#siteClickFx', form)?.value || 'none';
  siteSettingsModalState = null;
  modal.close();
  change(() => {
   const tp = doc.pages[idx] || pg();
   if (titleVal) tp.title = titleVal; else delete tp.title;
   if (descVal) doc.siteDescription = descVal; else delete doc.siteDescription;
   if (cursorFx === 'none' && ambientFx === 'none' && clickFx === 'none') delete doc.siteEffects;
   else doc.siteEffects = { ...(cursorFx !== 'none' ? { cursorFx } : {}), ...(cursorFx === 'character' && cursorText ? { cursorText } : {}), ...(ambientFx !== 'none' ? { ambientFx } : {}), ...(clickFx !== 'none' ? { clickFx } : {}) };
   if (!head.trim() && !body.trim()) delete doc.customCode;
   else doc.customCode = { ...(head.trim() ? { head } : {}), ...(body.trim() ? { body } : {}) };
  });
  notice('已保存站点设置与特效');
 };
 form.onsubmit = e => { e.preventDefault(); commit(); };
 form.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); commit(); } });
}

function refreshOpenSiteSettings(fallbackTab = 'meta') {
 if (modal.open && $('#siteSettingsForm', modal)) {
  const st = siteSettingsModalState || { tab: fallbackTab, pageIndex: pi };
  openSiteSettingsDialog(st.tab || fallbackTab, st.pageIndex ?? pi);
 }
}

function openSiteCodeDialog() {
 openSiteSettingsDialog('code', pi);
}

const AERO_MODULE_CATALOG = [
 // 整站与分栏布局
 { key: 'twoCol', cat: 'layout', name: '双栏主页骨架', icon: 'layout-dashboard', groups: ['grp-sora-profile', 'grp-sora-gallery'], tip: '插入经典左栏档案 + 右侧主展窗双栏结构（三端响应）' },
 { key: 'works', cat: 'layout', name: '三栏作品网格', icon: 'columns-3', groups: ['grp-sora-works'], tip: '插入银雾圆珠标题栏 + 三列高透玻璃作品卡片' },
 { key: 'leftExtras', cat: 'layout', name: '左栏双特辑', icon: 'panels-top-left', groups: ['grp-sora-feature', 'grp-sora-contact'], tip: '插入左栏「晴日水光特辑蓝卡 + 约稿交流卡」组合' },
 { key: 'fullSkeleton', cat: 'layout', name: '整页晴空骨架', icon: 'layout-template', groups: ['grp-sora-sky', 'grp-sora-hero', 'grp-sora-nav', 'grp-sora-profile', 'grp-sora-gallery', 'grp-sora-feature', 'grp-sora-contact', 'grp-sora-works', 'grp-sora-notes', 'grp-sora-footer'], tip: '一键铺入完整 SORA 晴空多栏响应骨架' },
 // 页面大模块
 { key: 'sky', cat: 'section', name: '晴空背景天幕', icon: 'sun', groups: ['grp-sora-sky'], bgLayer: true, tip: '铺设晴空渐变天幕与双斜切折射光面（自动置底）' },
 { key: 'hero', cat: 'section', name: '顶部晴空横幅', icon: 'wand-sparkles', groups: ['grp-sora-hero'], tip: '插入蓝玻璃大横幅、折射玻片、双水晶球与主副标题' },
 { key: 'nav', cat: 'section', name: '顶部珍珠导航', icon: 'panel-top', groups: ['grp-sora-nav'], tip: '插入珍珠银磨砂导航条、蓝/白玻璃胶囊按钮与在线圆珠' },
 { key: 'profile', cat: 'section', name: '关于站长档案', icon: 'badge-check', groups: ['grp-sora-profile'], tip: '插入银雾圆珠标题栏、玻璃头像窗、简介与 4 行属性表' },
 { key: 'gallery', cat: 'section', name: '主展窗画廊', icon: 'image', groups: ['grp-sora-gallery'], tip: '插入蓝玻璃主视觉展窗、底部信息条与 3 枚切换按钮' },
 { key: 'notes', cat: 'section', name: '日常随笔列表', icon: 'list', groups: ['grp-sora-notes'], tip: '插入银雾标题栏与多行带胶囊分类标签的随笔列表' },
 { key: 'feature', cat: 'section', name: '晴日水光特辑', icon: 'sparkle', groups: ['grp-sora-feature'], tip: '插入通透天蓝特辑推广卡片与发光行动按钮' },
 { key: 'contact', cat: 'section', name: '约稿与交流卡', icon: 'send', groups: ['grp-sora-contact'], tip: '插入浅蓝玻璃提示卡与高透行动按钮' },
 { key: 'footer', cat: 'section', name: '底部玻璃页脚', icon: 'minus', groups: ['grp-sora-footer'], footerLayer: true, tip: '插入银雾玻璃页脚（版权信息与快捷链接）' },
 // 标题栏与基础部件
 { key: 'titlebar', cat: 'ui', name: '银雾标题栏', icon: 'panel-top-open', groups: ['grp-sora-gallery-title'], tip: '银雾圆珠标题栏：SORA 标志性独立标题条，可自由贴到任意卡片顶部' }
];

let componentStyleFilter = 'all'; // 'all' | 'modern' | 'sora'

function buildModernComponent(key) {
 const hfxCard = { ms: 200, hoverY: -4, hoverScale: 101, hoverBright: 102, hoverBg: '', hoverColor: '', hoverBorder: '', hoverShadow: true, activeY: 0, activeScale: 99, activeBright: 98 };
 const hfxBtn = { ms: 160, hoverY: -2, hoverScale: 102, hoverBright: 108, hoverBg: '', hoverColor: '', hoverBorder: '', hoverShadow: true, activeY: 1, activeScale: 97, activeBright: 94 };
 const mkFrame = (name, x, y, w, h, opts = {}) => shape('frame', x, y, w, h, { name, contentFrame: true, ...opts });
 const mkText = (name, str, x, y, size, w, h, opts = {}) => text(str, x, y, size, { name, w, h, font: 'Microsoft YaHei', ...opts });

 if (key === 'modNavbar') {
  const nav = mkFrame('现代极简导航栏', 160, 24, 1120, 68, { color: '#ffffff', r: 14, stroke: 1, edge: '#e4e7ec', layoutMode: 'row', flow: true, flowGap: 20, flowPad: 16, flowAlign: 'between', phoneStack: true, frameFitH: true });
  const brand = mkText('品牌名', 'STUDIO.', 0, 0, 18, 120, 32, { weight: 700, color: '#111827', lh: 32, parent: nav.id });
  const links = mkFrame('导航链接组', 0, 0, 260, 34, { color: 'transparent', layoutMode: 'row', flow: true, flowGap: 20, flowPad: 4, flowAlign: 'center', phoneStack: false, frameFitH: true, parent: nav.id });
  const l1 = mkText('链接 · 作品', '作品集', 0, 0, 14, 62, 26, { weight: 500, color: '#374151', align: 'center', lh: 26, parent: links.id, hoverFx: hfxBtn });
  const l2 = mkText('链接 · 关于', '关于我', 0, 0, 14, 62, 26, { weight: 500, color: '#374151', align: 'center', lh: 26, parent: links.id, hoverFx: hfxBtn });
  const l3 = mkText('链接 · 随笔', '随笔', 0, 0, 14, 52, 26, { weight: 500, color: '#374151', align: 'center', lh: 26, parent: links.id, hoverFx: hfxBtn });
  const cta = mkText('导航主按钮', '联系合作', 0, 0, 13, 96, 34, { weight: 600, color: '#ffffff', bg: '#111827', r: 999, align: 'center', lh: 34, parent: nav.id, hoverFx: hfxBtn });
  return [nav, brand, links, l1, l2, l3, cta];
 }
 if (key === 'modHero') {
  const hero = mkFrame('极简首屏 Banner', 160, 110, 1120, 320, { color: '#f8f9fb', r: 20, stroke: 1, edge: '#e5e7eb', layoutMode: 'column', flow: true, flowGap: 16, flowPad: 44, flowAlign: 'start', phoneStack: true, frameFitH: true });
  const kicker = mkText('首屏眉标', 'PORTFOLIO  ·  2026', 0, 0, 12, 240, 20, { weight: 600, color: '#6b7280', spacing: 1.5, lh: 20, parent: hero.id });
  const h1 = mkText('首屏主标题', '以清晰的结构与留白，\n呈现值得细看的作品。', 0, 0, 44, 680, 116, { weight: 700, color: '#111827', lh: 56, parent: hero.id, layoutFill: true });
  const sub = mkText('首屏副标题', '独立视觉与交互设计师，专注品牌系统、编辑风网页与数字产品体验。', 0, 0, 16, 560, 28, { weight: 400, color: '#4b5563', lh: 26, parent: hero.id, layoutFill: true });
  const btnRow = mkFrame('首屏按钮组', 0, 0, 280, 44, { color: 'transparent', layoutMode: 'row', flow: true, flowGap: 12, flowPad: 0, flowAlign: 'start', phoneStack: false, frameFitH: true, parent: hero.id });
  const b1 = mkText('主行动按钮', '浏览精选作品  ↗', 0, 0, 14, 142, 42, { weight: 600, color: '#ffffff', bg: '#111827', r: 999, align: 'center', lh: 42, parent: btnRow.id, hoverFx: hfxBtn });
  const b2 = mkText('次行动按钮', '下载简历', 0, 0, 14, 108, 42, { weight: 600, color: '#111827', bg: '#ffffff', r: 999, align: 'center', lh: 42, parent: btnRow.id, hoverFx: hfxBtn, paints: [{ type: 'stroke', target: 'box', enabled: true, mode: 'normal', alpha: 100, color: '#cfd5df', width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }] });
  return [hero, kicker, h1, sub, btnRow, b1, b2];
 }
 if (key === 'modWorkGrid') {
  const grid = mkFrame('三栏响应式作品网格', 160, 120, 1120, 340, { color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 20, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true });
  const itemsData = [
   ['01 · 品牌重塑', '静物光学年鉴', '视觉系统 / 2026', '#e6ebf2'],
   ['02 · 网页设计', '建筑档案数字馆', '交互体验 / 2026', '#e9ece8'],
   ['03 · 动态影像', '声波实验展刊', '平面与动效 / 2025', '#efeae6']
  ];
  const out = [grid];
  for (let i = 0; i < itemsData.length; i++) {
   const [tag, title, meta, tint] = itemsData[i];
   const card = mkFrame('作品卡 0' + (i + 1), 0, 0, 340, 300, { color: '#ffffff', r: 16, stroke: 1, edge: '#e5e7eb', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 14, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: grid.id, hoverFx: hfxCard });
   const cover = shape('rect', 0, 0, 312, 176, { name: '作品封面图 0' + (i + 1), color: tint, r: 10, parent: card.id, layoutFill: true });
   const tTag = mkText('作品分类 0' + (i + 1), tag, 0, 0, 11, 200, 16, { weight: 600, color: '#6b7280', lh: 16, parent: card.id, layoutFill: true });
   const tName = mkText('作品标题 0' + (i + 1), title, 0, 0, 17, 260, 24, { weight: 700, color: '#111827', lh: 24, parent: card.id, layoutFill: true });
   const tMeta = mkText('作品年份 0' + (i + 1), meta, 0, 0, 13, 220, 20, { weight: 400, color: '#6b7280', lh: 20, parent: card.id, layoutFill: true });
   out.push(card, cover, tTag, tName, tMeta);
  }
  return out;
 }
 if (key === 'modSplitAbout') {
  const split = mkFrame('图文双栏介绍区', 160, 120, 1120, 360, { color: '#ffffff', r: 20, stroke: 1, edge: '#e5e7eb', layoutMode: 'grid', gridCols: 2, flow: true, flowGap: 32, flowPad: 28, flowAlign: 'start', phoneStack: true, frameFitH: true });
  const visual = shape('rect', 0, 0, 500, 300, { name: '主视觉图片位', color: '#e5e9f0', r: 14, parent: split.id, layoutFill: true });
  const col = mkFrame('文字介绍栏', 0, 0, 500, 300, { color: 'transparent', layoutMode: 'column', flow: true, flowGap: 14, flowPad: 12, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: split.id });
  const k = mkText('栏目眉标', 'ABOUT STUDIO', 0, 0, 12, 200, 18, { weight: 600, color: '#6b7280', spacing: 1.4, lh: 18, parent: col.id });
  const h = mkText('介绍标题', '把复杂信息整理成安静顺手的阅读体验', 0, 0, 28, 440, 76, { weight: 700, color: '#111827', lh: 38, parent: col.id, layoutFill: true });
  const p = mkText('介绍正文', '我们长期服务独立工作室、建筑事务所与文化机构，用克制的栅格和细腻交互打造经得起时间检验的网站。', 0, 0, 15, 440, 76, { weight: 400, color: '#4b5563', lh: 25, parent: col.id, layoutFill: true });
  const b = mkText('了解按钮', '查看工作方式  →', 0, 0, 13, 136, 38, { weight: 600, color: '#111827', bg: '#f3f4f6', r: 999, align: 'center', lh: 38, parent: col.id, hoverFx: hfxBtn });
  return [split, visual, col, k, h, p, b];
 }
 if (key === 'modFeatureRow') {
  const grid = mkFrame('三栏服务特点卡', 160, 120, 1120, 210, { color: 'transparent', layoutMode: 'grid', gridCols: 3, flow: true, flowGap: 18, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true });
  const rows = [
   ['01', '品牌视觉系统', '标志、字体层级、色彩规范与延展物料一站式设计。'],
   ['02', '响应式个人官网', '三端自适应排版，离线静态输出，加载轻快无负担。'],
   ['03', '展陈与画册排版', '面向摄影师、插画师与创作者的作品档案编排。']
  ];
  const out = [grid];
  for (const [num, title, desc] of rows) {
   const card = mkFrame('特点卡 ' + num, 0, 0, 340, 170, { color: '#f9fafb', r: 16, stroke: 1, edge: '#e5e7eb', layoutMode: 'column', flow: true, flowGap: 10, flowPad: 22, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: grid.id, hoverFx: hfxCard });
   const n = mkText('编号 ' + num, num, 0, 0, 13, 60, 20, { weight: 700, color: '#9ca3af', font: 'Courier New', lh: 20, parent: card.id });
   const t = mkText('标题 ' + num, title, 0, 0, 18, 260, 26, { weight: 700, color: '#111827', lh: 26, parent: card.id, layoutFill: true });
   const d = mkText('说明 ' + num, desc, 0, 0, 14, 260, 48, { weight: 400, color: '#4b5563', lh: 22, parent: card.id, layoutFill: true });
   out.push(card, n, t, d);
  }
  return out;
 }
 if (key === 'modCtaBar') {
  const bar = mkFrame('行动号召横条', 160, 120, 1120, 116, { color: '#18191b', r: 18, layoutMode: 'row', flow: true, flowGap: 24, flowPad: 28, flowAlign: 'between', phoneStack: true, frameFitH: true });
  const textCol = mkFrame('号召文字区', 0, 0, 620, 60, { color: 'transparent', layoutMode: 'column', flow: true, flowGap: 6, flowPad: 0, flowAlign: 'start', phoneStack: true, frameFitH: true, parent: bar.id, layoutFill: true });
  const h = mkText('号召标题', '有新项目或合作想法？欢迎随时来信聊聊', 0, 0, 22, 560, 30, { weight: 700, color: '#ffffff', lh: 30, parent: textCol.id, layoutFill: true });
  const s = mkText('号召副标', '通常在 24 小时内回复 · 支持远程与长期项目合作', 0, 0, 13, 460, 20, { weight: 400, color: '#a1a1aa', lh: 20, parent: textCol.id, layoutFill: true });
  const btn = mkText('预约按钮', '发送邮件  ↗', 0, 0, 14, 128, 42, { weight: 600, color: '#111827', bg: '#ffffff', r: 999, align: 'center', lh: 42, parent: bar.id, hoverFx: hfxBtn });
  return [bar, textCol, h, s, btn];
 }
 if (key === 'modFooter') {
  const ft = mkFrame('现代极简页脚', 160, 120, 1120, 64, { color: '#ffffff', r: 12, stroke: 1, edge: '#e5e7eb', layoutMode: 'row', flow: true, flowGap: 16, flowPad: 18, flowAlign: 'between', phoneStack: true, frameFitH: true });
  const left = mkText('版权信息', '© 2026 STUDIO · 保留所有权利', 0, 0, 13, 300, 22, { weight: 400, color: '#6b7280', lh: 22, parent: ft.id });
  const right = mkText('页脚导航', '作品集   ·   关于   ·   随笔   ·   邮箱', 0, 0, 13, 280, 22, { weight: 500, color: '#374151', align: 'right', lh: 22, parent: ft.id });
  return [ft, left, right];
 }
 if (key === 'modBtnPrimary') {
  return [mkText('现代主按钮', '立即探索  ↗', 160, 120, 14, 136, 42, { weight: 600, color: '#ffffff', bg: '#111827', r: 999, align: 'center', lh: 42, hoverFx: hfxBtn })];
 }
 if (key === 'modBtnGhost') {
  return [mkText('现代描边按钮', '了解更多', 160, 120, 14, 124, 42, { weight: 600, color: '#111827', bg: '#ffffff', r: 999, align: 'center', lh: 42, hoverFx: hfxBtn, paints: [{ type: 'stroke', target: 'box', enabled: true, mode: 'normal', alpha: 100, color: '#cfd5df', width: 1, pattern: 'solid', place: 'inside', join: 'round', cap: 'round' }] })];
 }
 return [];
}

const MODERN_MODULE_CATALOG = [
 { key: 'modWorkGrid', cat: 'layout', name: '三栏响应式作品网', tip: '真正 3 列网格容器（手机端自动折行为单列）' },
 { key: 'modSplitAbout', cat: 'layout', name: '图文双栏介绍区', tip: '2 列响应式图文双栏（手机端自动上下堆叠）' },
 { key: 'modFeatureRow', cat: 'layout', name: '三栏服务特点卡', tip: '3 列等宽特点卡片网格（手机端自动单列）' },
 { key: 'modNavbar', cat: 'section', name: '现代极简导航栏', tip: '横向自动布局导航栏（品牌 + 链接 + 行动按钮）' },
 { key: 'modHero', cat: 'section', name: '极简首屏 Banner', tip: '纵向自动布局首屏（眉标 + 大标题 + 简介 + 双按钮）' },
 { key: 'modCtaBar', cat: 'section', name: '深色行动号召条', tip: '高对比现代 CTA 横条（桌面左右排、手机自动堆叠）' },
 { key: 'modFooter', cat: 'section', name: '现代极简页脚', tip: '简洁响应页脚（左版权 + 右导航）' },
 { key: 'modBtnPrimary', cat: 'ui', name: '现代主按钮', tip: '深色胶囊主按钮（内置悬停与按下反馈）' },
 { key: 'modBtnGhost', cat: 'ui', name: '现代描边按钮', tip: '高质感白底细描边按钮（内置悬停反馈）' }
];

function insertModernModule(key) {
 if (!doc || bench || preview || partEdit) return;
 const def = MODERN_MODULE_CATALOG.find(m => m.key === key);
 const built = buildModernComponent(key);
 if (!def || !built.length) return;
 const root = built[0];
 change(() => {
  const p = pg();
  const fgLayers = p.layers.filter(o => !isSkyLayer(o));
  const maxB0 = fgLayers.reduce((mx, o) => Math.max(mx, (rawResolved(o, 0).y || 0) + (rawResolved(o, 0).h || 0)), 0);
  const startY = fgLayers.length ? Math.round(maxB0 + 28) : (key === 'modNavbar' ? 24 : 80);
  const dy = startY - root.y;
  const targetX = dev === 2 ? 16 : Math.max(20, Math.round((width(0) - root.w) / 2));
  const dx = targetX - root.x;
  for (const c of built) {
   c.x = round(c.x + dx);
   c.y = round(c.y + dy);
  }
  // Ensure clean mobile width fitting on root container
  if (root.w > 358) {
   root.variants ??= {};
   root.variants[2] = { x: 16, w: 358 };
  }
  p.layers.push(...built);
  const needH0 = Math.ceil(root.y + root.h + 120);
  if (needH0 > (p.height || 900)) p.height = needH0;
  p.sizes ??= {};
  if (needH0 > (p.sizes[0] || p.height || 900)) p.sizes[0] = needH0;
  sel = [root.id];
  groupFocus = null;
 });
 const placed = pg().layers.find(o => o.id === root.id);
 if (placed) reveal(placed);
 notice('已放入「' + def.name + '」· 已开启响应式布局，可在右侧随时调列数、间距与手机折行');
}

function getModernModuleThumb(key) {
 const raw = buildModernComponent(key);
 const pad = ['modBtnPrimary', 'modBtnGhost'].includes(key) ? 24 : 14;
 return renderMiniMarkup('modern:' + key, raw, { pad });
}

function aeroTemplatePage() {
 return globalThis.aeroTemplate?.pages?.[0] || null;
}

function isSkyLayer(o) {
 return !!(o && (o.name?.includes('天幕') || o.name?.includes('折射光面') || (o.w >= 1200 && o.h >= 900 && o.x <= 0 && o.y <= 0)));
}

function collectTemplateGroupTree(srcPage, rootGid) {
 const groups = srcPage.groups || [];
 const byGid = new Map(groups.map(g => [g.id, g]));
 const rootG = byGid.get(rootGid);
 if (!rootG) return { groups: [], layerIds: [] };
 const collectedGroups = [];
 const visit = (g) => {
  collectedGroups.push(g);
  for (const sub of groups) if (sub.parentGroup === g.id) visit(sub);
 };
 visit(rootG);
 const idSet = new Set();
 for (const g of collectedGroups) for (const mid of g.members) idSet.add(mid);
 // Preserve original layer stack order from srcPage.layers
 const layerIds = srcPage.layers.filter(l => idSet.has(l.id)).map(l => l.id);
 return { groups: collectedGroups, layerIds };
}

function insertAeroModule(key) {
 if (!doc || bench || preview || partEdit) return;
 const def = AERO_MODULE_CATALOG.find(m => m.key === key);
 const srcPage = aeroTemplatePage();
 if (!def || !srcPage) return notice('模板模块未就绪');
 const byId = new Map(srcPage.layers.map(l => [l.id, l]));
 const packs = [];
 for (const gid of def.groups || []) {
  const tree = collectTemplateGroupTree(srcPage, gid);
  if (!tree.layerIds.length) continue;
  const raw = tree.layerIds.map(mid => byId.get(mid)).filter(Boolean);
  if (raw.length) packs.push({ rootGroup: tree.groups[0], subGroups: tree.groups, name: tree.groups[0].name, layers: raw, bgLayer: gid === 'grp-sora-sky', footerLayer: gid === 'grp-sora-footer' });
 }
 if (!packs.length) return;

 let lastGroupId = null, firstPlacedId = null;
 change(() => {
  const p = pg();
  p.groups ??= [];
  const fgLayers = () => p.layers.filter(o => !isSkyLayer(o));
  const maxBottomFor = (d) => fgLayers().reduce((mx, o) => {
   const v = rawResolved(o, d);
   return Math.max(mx, (v.y || 0) + (v.h || 0));
  }, 0);

  for (const pack of packs) {
   const cloned = pack.layers.map(l => clone(l));
   const idMap = new Map();
   for (const c of cloned) { const nid = id(); idMap.set(c.id, nid); c.id = nid; }
   for (const c of cloned) {
    if (c.parent && idMap.has(c.parent)) c.parent = idMap.get(c.parent);
    else if (c.parent) delete c.parent;
    delete c.part; delete c.style; delete c.local;
   }
   const newIds = cloned.map(c => c.id);
   if (!firstPlacedId) firstPlacedId = newIds[0];

   if (pack.bgLayer) {
    p.layers.unshift(...cloned);
    p.height = Math.max(p.height || 900, 1152);
    p.sizes = { ...(p.sizes || {}), 0: Math.max(p.sizes?.[0] || p.height || 900, 1152), 1: Math.max(p.sizes?.[1] || 900, 1146), 2: Math.max(p.sizes?.[2] || 900, 2224) };
   } else {
    const minX = Math.min(...cloned.map(c => c.x || 0));
    const maxX = Math.max(...cloned.map(c => (c.x || 0) + (c.w || 0)));
    const minY = Math.min(...cloned.map(c => c.y || 0));
    const maxY = Math.max(...cloned.map(c => (c.y || 0) + (c.h || 0)));
    const existingFg = fgLayers();
    const collides = existingFg.some(o => {
     const v = rawResolved(o, 0);
     return v.x < maxX - 4 && (v.x + v.w) > minX + 4 && v.y < maxY - 4 && (v.y + v.h) > minY + 4;
    });
    const curBottom0 = maxBottomFor(0);
    const shouldShift = collides || (pack.footerLayer && curBottom0 + 14 > minY);
    if (shouldShift) {
     const dy0 = Math.max(20, Math.round(curBottom0 + 18)) - minY;
     const curBottom1 = maxBottomFor(1);
     const minY1 = Math.min(...cloned.map(c => c.variants?.[1]?.y ?? c.y ?? 0));
     const dy1 = Math.max(16, Math.round(curBottom1 + 14)) - minY1;
     const curBottom2 = maxBottomFor(2);
     const minY2 = Math.min(...cloned.map(c => c.variants?.[2]?.y ?? c.y ?? 0));
     const dy2 = Math.max(16, Math.round(curBottom2 + 14)) - minY2;
     for (const c of cloned) {
      c.y = round((c.y || 0) + dy0);
      if (c.variants?.[1] && Number.isFinite(c.variants[1].y)) c.variants[1].y = round(c.variants[1].y + dy1);
      if (c.variants?.[2] && Number.isFinite(c.variants[2].y)) c.variants[2].y = round(c.variants[2].y + dy2);
     }
    }
    p.layers.push(...cloned);
    const newB0 = Math.max(...cloned.map(c => (c.y || 0) + (c.h || 0))) + 44;
    const newB1 = Math.max(...cloned.map(c => (c.variants?.[1]?.y ?? c.y ?? 0) + (c.variants?.[1]?.h ?? c.h ?? 0))) + 40;
    const newB2 = Math.max(...cloned.map(c => (c.variants?.[2]?.y ?? c.y ?? 0) + (c.variants?.[2]?.h ?? c.h ?? 0))) + 48;
    if (newB0 > (p.height || 900)) p.height = Math.ceil(newB0);
    p.sizes ??= {};
    if (newB0 > (p.sizes[0] || p.height || 900)) p.sizes[0] = Math.ceil(newB0);
    if (newB1 > (p.sizes[1] || 900)) p.sizes[1] = Math.ceil(newB1);
    if (newB2 > (p.sizes[2] || 900)) p.sizes[2] = Math.ceil(newB2);
   }

   // Remap root group + ALL nested sub-groups cleanly
   const gIdMap = new Map(pack.subGroups.map(sg => [sg.id, id()]));
   const existingCount = p.groups.filter(g => !g.parentGroup && (g.name === pack.name || g.name.startsWith(pack.name + ' '))).length;
   for (const sg of pack.subGroups) {
    const isRoot = sg === pack.rootGroup;
    const mappedName = isRoot && existingCount ? pack.name + ' ' + (existingCount + 1) : sg.name;
    const mappedParent = !isRoot && sg.parentGroup && gIdMap.has(sg.parentGroup) ? gIdMap.get(sg.parentGroup) : undefined;
    p.groups.push({
     id: gIdMap.get(sg.id),
     name: mappedName,
     members: sg.members.map(mid => idMap.get(mid)).filter(Boolean),
     ...(mappedParent ? { parentGroup: mappedParent } : {})
    });
   }
   lastGroupId = gIdMap.get(pack.rootGroup.id);
  }
 });

 if (lastGroupId && !def.bgLayer && def.key !== 'fullSkeleton') {
  selectVirtualGroup(lastGroupId);
  const firstLayer = pg().layers.find(x => x.id === firstPlacedId);
  if (firstLayer) reveal(firstLayer);
 } else {
  sel = [];
  render();
 }
 if (typeof lessonAck === 'function') lessonAck('aeroModule', { key, page: pg().id });
 notice('已放入「' + def.name + '」· 已保留内部子分组，可展开精细调整或整体缩放');
}

const aeroThumbCache = new Map();

function collectModuleRawLayers(def) {
 const srcPage = aeroTemplatePage();
 if (!def || !srcPage) return [];
 const byId = new Map(srcPage.layers.map(l => [l.id, l]));
 const idSet = new Set();
 for (const gid of def.groups || []) {
  const tree = collectTemplateGroupTree(srcPage, gid);
  for (const mid of tree.layerIds) idSet.add(mid);
 }
 return srcPage.layers.filter(l => idSet.has(l.id));
}

function renderMiniMarkup(cacheKey, rawLayers, opts = {}) {
 if (aeroThumbCache.has(cacheKey)) return aeroThumbCache.get(cacheKey);
 if (!rawLayers || !rawLayers.length || typeof pageArt !== 'function') return '';
 try {
  const cloned = rawLayers.map(l => clone(l));
  const idMap = new Map();
  for (const c of cloned) { const nid = id(); idMap.set(c.id, nid); c.id = nid; }
  for (const c of cloned) {
   if (c.parent && idMap.has(c.parent)) c.parent = idMap.get(c.parent);
   else delete c.parent;
   delete c.part; delete c.style; delete c.local; delete c.variants;
  }
  const fullCanvas = !!opts.fullCanvas;
  const pad = opts.pad ?? 14;
  // Pre-compose auto-layout frames so composed child bounds & container heights are accurate before cropping
  const oldDoc = doc;
  let boxW, boxH, art = '';
  try {
   if (!fullCanvas && cloned.some(c => c.layoutMode && c.layoutMode !== 'free')) {
    const preDoc = { schema: 'webcraft-study-1', id: 'pre-' + cacheKey, name: '', width: 1440, height: 1200, styles: {}, pages: [{ id: 'p', name: '', bg: 'transparent', layers: cloned }] };
    doc = preDoc;
    composePage(preDoc.pages[0], 0);
    const root = cloned[0];
    const rv = resolved(root, 0);
    const dx = pad - rv.x, dy = pad - rv.y;
    for (const c of cloned) { c.x = round((c.x || 0) + dx); c.y = round((c.y || 0) + dy); }
    boxW = Math.max(40, Math.ceil(rv.w + pad * 2));
    boxH = Math.max(24, Math.ceil(rv.h + pad * 2));
   } else if (fullCanvas) {
    boxW = opts.w || 1440;
    boxH = opts.h || 1152;
   } else {
    const minX = Math.min(...cloned.map(c => c.x || 0));
    const minY = Math.min(...cloned.map(c => c.y || 0));
    const maxX = Math.max(...cloned.map(c => (c.x || 0) + (c.w || 0)));
    const maxY = Math.max(...cloned.map(c => (c.y || 0) + (c.h || 0)));
    boxW = Math.max(40, Math.ceil(maxX - minX + pad * 2));
    boxH = Math.max(24, Math.ceil(maxY - minY + pad * 2));
    for (const c of cloned) {
     c.x = round((c.x || 0) - minX + pad);
     c.y = round((c.y || 0) - minY + pad);
    }
   }
   const tmpDoc = { schema: 'webcraft-study-1', id: 'thumb-' + cacheKey, name: '', width: boxW, height: boxH, styles: {}, pages: [{ id: 'p', name: '', bg: 'transparent', layers: cloned }] };
   doc = tmpDoc;
   composePage(tmpDoc.pages[0], 0);
   art = pageArt(tmpDoc.pages[0], 0);
  } finally {
   doc = oldDoc;
  }
  const html = `<div class="mini" inert aria-hidden="true" style="width:${boxW}px;height:${boxH}px">${art}</div>`;
  aeroThumbCache.set(cacheKey, html);
  return html;
 } catch {
  return '';
 }
}

function getAeroModuleThumb(key) {
 const def = AERO_MODULE_CATALOG.find(m => m.key === key);
 if (!def) return '';
 const raw = collectModuleRawLayers(def);
 if (key === 'sky') return renderMiniMarkup('mod:' + key, raw, { fullCanvas: true, w: 1440, h: 900 });
 if (key === 'fullSkeleton') return renderMiniMarkup('mod:' + key, raw, { fullCanvas: true, w: 1440, h: 1152 });
 const pad = ['titlebar', 'nav', 'footer'].includes(key) ? 16 : 12;
 return renderMiniMarkup('mod:' + key, raw, { pad });
}

function getAtomicWidgetThumb(key) {
 try {
  if (key === 'aeroPanelPart' && typeof aeroPanelComponent === 'function') return renderMiniMarkup('w:' + key, aeroPanelComponent(), { pad: 14 });
  if (key === 'aeroWorkCardPart' && typeof aeroWorkCardComponent === 'function') return renderMiniMarkup('w:' + key, aeroWorkCardComponent(), { pad: 14 });
  if (key === 'aquaPillPart' && typeof aquaButtonComponent === 'function') return renderMiniMarkup('w:' + key, aquaButtonComponent(true), { pad: 22 });
  if (key === 'pearlPillPart' && typeof pearlButtonComponent === 'function') return renderMiniMarkup('w:' + key, pearlButtonComponent(true), { pad: 22 });
  if (key === 'aquaRectPart' && typeof aquaButtonComponent === 'function') return renderMiniMarkup('w:' + key, aquaButtonComponent(false), { pad: 22 });
  if (key === 'pearlRectPart' && typeof pearlButtonComponent === 'function') return renderMiniMarkup('w:' + key, pearlButtonComponent(false), { pad: 22 });
 } catch {}
 return '';
}

let componentSearchQuery = '';
const USER_COMP_FOLDERS_KEY = 'webcraft-user-comp-folders-v1';
const RETRO_SNIPPET_CATALOG = [
 { key: 'retroWin98', name: 'Win98 窗框卡', tip: '插入一个正版 98.css 复古窗口组件（并自动开启 98.css 主题）', kit: '98', html: '<div class="window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><div class="title-bar-text">My Retro Window (98.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div><div class="window-body" style="flex:1;padding:12px"><p style="margin:0 0 10px">双击即可修改这个 98.css 窗口的内容。</p><button>点击互动</button></div></div>', w: 360, h: 190 },
 { key: 'retroWin7', name: 'Win7 玻璃窗', tip: '插入一个真透光 7.css Aero 玻璃窗口组件', kit: '7', html: '<div class="window glass active" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="title-bar"><div class="title-bar-text">Aero Glass Card (7.css)</div><div class="title-bar-controls"><button aria-label="Minimize"></button><button aria-label="Close"></button></div></div><div class="window-body has-space" style="flex:1;display:flex;flex-direction:column;gap:8px"><div style="font-size:12.5px">透光毛玻璃进度展示</div><div role="progressbar" class="animate" aria-valuenow="78"><div style="width:78%"></div></div></div></div>', w: 380, h: 170 },
 { key: 'retroMacAqua', name: 'OS X Aqua 窗', tip: '插入一个 Mac OS X Aqua 红黄绿彩球窗口组件', kit: 'aqua', html: '<div class="aqua-window" style="width:100%;height:100%;display:flex;flex-direction:column"><div class="aqua-titlebar"><div class="aqua-lights"><span class="aqua-dot red"></span><span class="aqua-dot yellow"></span><span class="aqua-dot green"></span></div><div class="aqua-title">Aqua Window — OS X</div></div><div class="aqua-body" style="flex:1;padding:14px;display:flex;flex-direction:column;gap:10px"><div style="font-size:13px;color:#1f2937">经典 Mac OS X Aqua 细条纹光泽面板。</div><div><button class="aqua-btn primary">Confirm</button> <button class="aqua-btn">Cancel</button></div></div></div>', w: 380, h: 184 },
 { key: 'retroScrollBox', name: '区域滚动留言框', tip: '插入一个支持框内独立滚轮滑动的留言卡片容器', kit: null, kind: 'scrollbox' },
 { key: 'retroStamps', name: '88×31 徽章排', tip: '插入一组独立网页 88×31 像素友链徽章', kit: null, kind: 'stamps' }
];

function loadUserCompFolders() {
 try {
  const raw = JSON.parse(localStorage.getItem(USER_COMP_FOLDERS_KEY) || 'null');
  if (Array.isArray(raw) && raw.length) return raw;
 } catch {}
 return [{ id: 'fld-default', name: '我的常用组件', collapsed: false, items: [] }];
}
function saveUserCompFolders(list) {
 try { localStorage.setItem(USER_COMP_FOLDERS_KEY, JSON.stringify(list)); } catch {}
}
function insertRetroSnippet(key) {
 const spec = RETRO_SNIPPET_CATALOG.find(x => x.key === key);
 if (!spec || !doc) return;
 change(() => {
  if (spec.kit) {
   doc.cssKits = Array.isArray(doc.cssKits) ? doc.cssKits : [];
   if (!doc.cssKits.includes(spec.kit)) doc.cssKits.push(spec.kit);
  }
  const cx = Math.round(Math.max(40, (width() - (spec.w || 360)) / 2));
  const cy = Math.round(Math.max(60, 120 + (items().length % 6) * 28));
  if (spec.kind === 'scrollbox') {
   const f = shape('frame', cx, cy, 380, 220, {
    name: '区域滚动留言框', color: '#ffffff', r: 12, stroke: 1, edge: '#cbd5e1',
    scrollBox: 'y', scrollSkin: 'slim', layoutMode: 'column', flow: true, flowGap: 8, flowPad: 12, flowAlign: 'start', frameFitH: false
   });
   const entries = ['12/26 · 欢迎来到我的个人小站！', '12/24 · 这个区域支持框内独立滚轮滑动 ↕', '12/20 · 双击任意文字即可修改内容', '12/16 · 可以在右侧继续复制添加更多条', '12/12 · 支持 slim / classic / retro98 滚动条'];
   const rows = entries.map((txt, idx) => text(txt, 0, 0, 12.5, { name: '留言 ' + (idx + 1), w: 348, h: 42, lh: 22, color: '#334155', bg: '#f8fafc', r: 8, stroke: 1, edge: '#e2e8f0', parent: f.id, layoutFill: true }));
   items().push(f, ...rows);
   sel = [f.id];
  } else if (spec.kind === 'stamps') {
   const f = shape('frame', cx, cy, 316, 54, {
    name: '88×31 友链徽章排', color: '#18181b', r: 10, stroke: 1, edge: '#3f3f46',
    layoutMode: 'row', flow: true, flowGap: 10, flowPad: 10, flowAlign: 'center', frameFitH: false
   });
   const s1 = shape('image', 0, 0, 88, 31, { name: '98 徽章', source: 'stamp-98', fit: 'contain', parent: f.id });
   const s2 = shape('image', 0, 0, 88, 31, { name: 'Navi 徽章', source: 'stamp-navi', fit: 'contain', parent: f.id });
   const s3 = shape('image', 0, 0, 88, 31, { name: 'Aurora 徽章', source: 'stamp-aurora', fit: 'contain', parent: f.id });
   items().push(f, s1, s2, s3);
   sel = [f.id];
  } else {
   const em = {
    id: id(), kind: 'embed', name: spec.name, x: cx, y: cy, w: spec.w, h: spec.h, r: 0, opacity: 100, rotation: 0,
    color: 'transparent', head: '', html: spec.html, css: '', js: '', inlineKit: true
   };
   items().push(em);
   sel = [em.id];
  }
 });
 notice('已插入组件「' + spec.name + '」');
}
function saveSelectionToCompFolder(folderId) {
 const targets = groupSelection();
 if (!targets.length) { notice('请先在画布中选中要收藏的图层或画框'); return; }
 const folders = loadUserCompFolders();
 const fld = folders.find(f => f.id === folderId) || folders[0];
 if (!fld) return;
 const rootName = itemName(targets[0]) || '自定义组件';
 promptText('保存到文件夹「' + fld.name + '」的组件名称', rootName.slice(0, 28), labelName => {
  const name = (labelName || '').trim();
  if (!name) return;
  const copied = cloneTree(targets, 0, 0, true);
  // Normalize coordinates relative to top-left of bounding box
  const minX = Math.min(...copied.map(o => o.x || 0));
  const minY = Math.min(...copied.map(o => o.y || 0));
  for (const n of copied) { n.x = round((n.x || 0) - minX); n.y = round((n.y || 0) - minY); delete n.variants; }
  fld.items.unshift({ id: 'uc-' + Date.now().toString(36), name, layers: copied, count: copied.length, created: Date.now() });
  fld.collapsed = false;
  saveUserCompFolders(folders);
  render();
  notice('已保存「' + name + '」到文件夹「' + fld.name + '」');
 });
}
function insertUserFolderItem(folderId, itemId) {
 const folders = loadUserCompFolders();
 const fld = folders.find(f => f.id === folderId);
 const entry = fld?.items?.find(x => x.id === itemId);
 if (!entry?.layers?.length || !doc) return;
 change(() => {
  const cloned = cloneTree(entry.layers, 80, 100, true);
  items().push(...cloned);
  sel = [cloned[0].id];
 });
 notice('已插入我的组件「' + entry.name + '」');
}

function renderCompShelfInner(parts) {
 const q = componentSearchQuery.trim().toLowerCase();
 const matchQ = (...fields) => !q || q.split(/\s+/).every(tok => fields.join(' ').toLowerCase().includes(tok));
 const vCard = (action, title, tip, thumbHtml, stageClass = '') =>
  `<button type="button" class="modCard modVisualCard" data-a="${action}" title="${esc(tip || title)}">` +
  `<span class="modThumb${stageClass ? ' ' + stageClass : ''}">${thumbHtml}</span>` +
  `<span class="modLabel">${esc(title)}</span></button>`;
 const cat = (title, itemsHtml) => itemsHtml ? `<div class="modCatHead">${title}</div><div class="modCardGrid">${itemsHtml}</div>` : '';

 const showModern = componentStyleFilter === 'all' || componentStyleFilter === 'modern';
 const showSora = componentStyleFilter === 'all' || componentStyleFilter === 'sora';
 const showRetro = componentStyleFilter === 'all' || componentStyleFilter === 'retro';
 const showFolders = componentStyleFilter === 'all' || componentStyleFilter === 'folders';
 const embedThumb = '<span class="modCodePreview"><b>&lt;/&gt;</b><small>Head · HTML · CSS · JS</small></span>';

 const modernLayouts = showModern ? MODERN_MODULE_CATALOG.filter(m => m.cat === 'layout' && matchQ(m.name, m.tip, '现代 布局')).map(m =>
  vCard('insertModernModule:' + m.key, m.name, m.tip, getModernModuleThumb(m.key), 'neutral')
 ).join('') : '';
 const modernSections = showModern ? MODERN_MODULE_CATALOG.filter(m => m.cat === 'section' && matchQ(m.name, m.tip, '现代 模块')).map(m =>
  vCard('insertModernModule:' + m.key, m.name, m.tip, getModernModuleThumb(m.key), 'neutral')
 ).join('') : '';
 const modernUi = showModern ? MODERN_MODULE_CATALOG.filter(m => m.cat === 'ui' && matchQ(m.name, m.tip, '现代 按钮 卡片')).map(m =>
  vCard('insertModernModule:' + m.key, m.name, m.tip, getModernModuleThumb(m.key), 'neutral')
 ).join('') : '';

 const soraLayouts = showSora ? AERO_MODULE_CATALOG.filter(m => m.cat === 'layout' && matchQ(m.name, m.tip, '晴空 玻璃 aero')).map(m =>
  vCard('insertAeroModule:' + m.key, m.name, m.tip, getAeroModuleThumb(m.key))
 ).join('') : '';
 const soraSections = showSora ? AERO_MODULE_CATALOG.filter(m => m.cat === 'section' && matchQ(m.name, m.tip, '晴空 玻璃 aero')).map(m =>
  vCard('insertAeroModule:' + m.key, m.name, m.tip, getAeroModuleThumb(m.key))
 ).join('') : '';
 const soraUi = showSora ? [
  ...AERO_MODULE_CATALOG.filter(m => m.cat === 'ui' && matchQ(m.name, m.tip, '晴空 玻璃 aero')).map(m => vCard('insertAeroModule:' + m.key, m.name, m.tip, getAeroModuleThumb(m.key))),
  !parts.some(([, p]) => p.aeroPanel) && matchQ('银雾圆珠容器', '玻璃 晴空') ? vCard('aeroPanelPart', '银雾圆珠容器', '插入空银雾圆珠玻璃容器框（联动部件）', getAtomicWidgetThumb('aeroPanelPart')) : '',
  !parts.some(([, p]) => p.aeroWorkCard) && matchQ('玻璃作品小卡', '玻璃 晴空') ? vCard('aeroWorkCardPart', '玻璃作品小卡', '插入单张高透玻璃作品卡片（联动部件）', getAtomicWidgetThumb('aeroWorkCardPart')) : '',
  !parts.some(([, p]) => p.aquaPill) && matchQ('蓝玻璃胶囊', '按钮 玻璃') ? vCard('aquaPillPart', '蓝玻璃胶囊', '插入蓝玻璃高透胶囊按钮', getAtomicWidgetThumb('aquaPillPart')) : '',
  !parts.some(([, p]) => p.pearlPill) && matchQ('高透白胶囊', '按钮 玻璃 白色') ? vCard('pearlPillPart', '高透白胶囊', '插入高透白玻璃胶囊按钮', getAtomicWidgetThumb('pearlPillPart')) : '',
  !parts.some(([, p]) => p.aquaRect) && matchQ('蓝玻璃矩形', '按钮 玻璃') ? vCard('aquaRectPart', '蓝玻璃矩形', '插入蓝玻璃矩形按钮', getAtomicWidgetThumb('aquaRectPart')) : '',
  !parts.some(([, p]) => p.pearlRect) && matchQ('高透白矩形', '按钮 玻璃 白色') ? vCard('pearlRectPart', '高透白矩形', '插入高透白玻璃矩形按钮', getAtomicWidgetThumb('pearlRectPart')) : ''
 ].filter(Boolean).join('') : '';

 const retroCards = showRetro ? RETRO_SNIPPET_CATALOG.filter(r => matchQ(r.name, r.tip, r.kit || '', '复古 系统 滚动 徽章')).map(r =>
  vCard('insertRetroSnippet:' + r.key, r.name, r.tip, `<span class="modCodePreview"><b>${r.kit ? r.kit.toUpperCase() : '✦'}</b><small>${esc(r.name)}</small></span>`, 'dark')
 ).join('') : '';

 const embedCard = (showModern || showRetro) && matchQ('HTML 代码块', 'html css js code') ? vCard('insertEmbed', 'HTML 代码块', '插入支持前置库 <head> / HTML / CSS / JS 的自由代码块', embedThumb, 'dark') : '';

 // Custom User Folders (跨项目持久化自定义文件夹)
 let foldersHtml = '';
 if (showFolders) {
  const folders = loadUserCompFolders();
  const folderBlocks = folders.map(f => {
   const filteredItems = (f.items || []).filter(it => matchQ(it.name, f.name, '我的 文件夹'));
   if (q && !filteredItems.length && !matchQ(f.name)) return '';
   const itemsGrid = filteredItems.length
    ? '<div class="modCardGrid">' + filteredItems.map(it =>
      `<div class="compUserItem">` +
      vCard('insertCompFolderItem:' + f.id + ':' + it.id, it.name, '点击插入我的组件（' + it.count + ' 层）', `<span class="modCodePreview"><b>${it.count}层</b><small>${esc(it.name)}</small></span>`, 'neutral') +
      `<button type="button" class="compUserDel" data-a="delCompFolderItem:${f.id}:${it.id}" title="移除组件" aria-label="移除组件">${I('x', 11)}</button></div>`
     ).join('') + '</div>'
    : '<div class="compFolderEmpty">暂无组件 · 选中画布元素点右上角「＋」存入</div>';
   return `<div class="compFolder">` +
    `<div class="compFolderHead">` +
    `<button type="button" class="folderToggle" data-a="toggleCompFolder:${f.id}">${I(f.collapsed ? 'chevron-right' : 'chevron-down', 13)}${I('folder-open', 13)}<span>${esc(f.name)}</span><small>(${(f.items || []).length})</small></button>` +
    ico('saveToCompFolder:' + f.id, 'plus', '保存当前选区到此文件夹') +
    ico('renameCompFolder:' + f.id, 'pencil', '重命名文件夹') +
    (folders.length > 1 ? ico('delCompFolder:' + f.id, 'trash-2', '删除文件夹') : '') +
    `</div>` +
    (f.collapsed ? '' : `<div class="compFolderBody">${itemsGrid}</div>`) +
    `</div>`;
  }).filter(Boolean).join('');
  foldersHtml = `<div class="modCatHead" style="display:flex;align-items:center;justify-content:space-between"><span>我的组件文件夹</span>${B('newCompFolder', 'plus', '新建文件夹', 'quiet', '新建自定义组件文件夹')}</div>` + folderBlocks;
 }

 const out = (componentStyleFilter === 'folders' ? foldersHtml : '') +
  cat('整站与分栏布局', modernLayouts + soraLayouts) +
  cat('页面大模块', modernSections + soraSections) +
  cat('复古系统与特色互动件', retroCards) +
  cat('标题栏、按钮与基础件', modernUi + soraUi + embedCard) +
  (componentStyleFilter !== 'folders' ? foldersHtml : '');
 return out || '<div class="compFolderEmpty">没有找到匹配的组件，试试清空搜索词。</div>';
}

function refreshCompShelfOnly() {
 const host = $('#compShelfBody');
 if (!host || !doc) return;
 host.innerHTML = renderCompShelfInner(Object.entries(doc.parts || {}));
}

function aeroModuleShelfUI(parts) {
 const searchRow = '<div class="compSearchRow"><label class="compSearchBox">' + I('search', 13) +
  '<input id="compSearchInput" type="search" value="' + esc(componentSearchQuery) + '" placeholder="搜索组件、按钮、文件夹…" aria-label="搜索组件"></label>' +
  ico('newCompFolder', 'plus', '新建组件文件夹') + '</div>';
 const filterBar = div('segments compStyleTabs', [
  ['all', '全部'],
  ['modern', '现代'],
  ['sora', '晴空'],
  ['retro', '复古'],
  ['folders', '文件夹']
 ].map(([k, t]) => B('compStyleFilter:' + k, '', t, componentStyleFilter === k ? 'on' : '', '筛选' + t + '组件')).join(''));
 return searchRow + filterBar + '<div id="compShelfBody">' + renderCompShelfInner(parts) + '</div>';
}

let pendingCursorKind = 'default';
function customExtrasAction(a, k, v) {
 if (!doc) return false;
 if (a === 'compStyleFilter') {
  if (['all', 'modern', 'sora', 'retro', 'folders'].includes(k)) { componentStyleFilter = k; render(); }
  return true;
 }
 if (a === 'insertRetroSnippet') { insertRetroSnippet(k); return true; }
 if (a === 'newCompFolder') {
  promptText('新建组件文件夹名称', '我的组件夹', name => {
   const clean = (name || '').trim(); if (!clean) return;
   const folders = loadUserCompFolders();
   folders.push({ id: 'fld-' + Date.now().toString(36), name: clean.slice(0, 24), collapsed: false, items: [] });
   saveUserCompFolders(folders);
   componentStyleFilter = 'folders';
   render();
   notice('已创建文件夹「' + clean + '」');
  });
  return true;
 }
 if (a === 'toggleCompFolder') {
  const folders = loadUserCompFolders();
  const f = folders.find(x => x.id === k);
  if (f) { f.collapsed = !f.collapsed; saveUserCompFolders(folders); refreshCompShelfOnly(); }
  return true;
 }
 if (a === 'saveToCompFolder') { saveSelectionToCompFolder(k); return true; }
 if (a === 'insertCompFolderItem') { insertUserFolderItem(k, v); return true; }
 if (a === 'renameCompFolder') {
  const folders = loadUserCompFolders();
  const f = folders.find(x => x.id === k);
  if (!f) return true;
  promptText('重命名组件文件夹', f.name, name => {
   const clean = (name || '').trim(); if (!clean) return;
   f.name = clean.slice(0, 24);
   saveUserCompFolders(folders);
   refreshCompShelfOnly();
  });
  return true;
 }
 if (a === 'delCompFolder') {
  const folders = loadUserCompFolders().filter(x => x.id !== k);
  saveUserCompFolders(folders.length ? folders : [{ id: 'fld-default', name: '我的常用组件', collapsed: false, items: [] }]);
  refreshCompShelfOnly();
  notice('已删除组件文件夹');
  return true;
 }
 if (a === 'delCompFolderItem') {
  const folders = loadUserCompFolders();
  const f = folders.find(x => x.id === k);
  if (f) { f.items = (f.items || []).filter(x => x.id !== v); saveUserCompFolders(folders); refreshCompShelfOnly(); }
  return true;
 }
 if (a === 'insertModernModule') { insertModernModule(k); return true; }
 if (a === 'insertAeroModule') { insertAeroModule(k); return true; }
 if (a === 'openSiteSettings') {
  const tab = k || 'meta';
  const pageIdx = v != null && Number.isInteger(+v) ? +v : pi;
  openSiteSettingsDialog(tab, pageIdx);
  if (typeof lessonAck === 'function') lessonAck('siteSettings', { page: pg().id });
  return true;
 }
 if (a === 'pickCursor') {
  pendingCursorKind = k === 'pointer' ? 'pointer' : 'default';
  $('#cursorPick')?.click();
  return true;
 }
 if (a === 'clearCursor') {
  const kind = k === 'pointer' ? 'pointer' : 'default';
  change(() => {
   if (!doc.siteCursor) return;
   delete doc.siteCursor[kind];
   if (!doc.siteCursor.default && !doc.siteCursor.pointer) delete doc.siteCursor;
  });
  refreshOpenSiteSettings('cursor');
  notice('已恢复系统光标');
  return true;
 }
 if (a === 'openSiteCode') { openSiteCodeDialog(); return true; }
 if (a === 'insertEmbed') { insertEmbedBlock(k || 'badge'); return true; }
 if (a === 'editEmbed') { openEmbedCodeDialog(one()); return true; }
 if (a === 'embedToggleRun') {
  const o = one();
  if (o?.kind === 'embed' && !o.locked) change(() => writeEmbedFields(o, { runInEditor: !resolved(o).runInEditor }));
  return true;
 }
 if (a === 'embedSnippet') {
  const o = one(), sn = EMBED_SNIPPETS.find(s => s.key === k);
  if (o?.kind === 'embed' && !o.locked && sn) {
   change(() => {
    writeEmbedFields(o, { head: sn.head || '', html: sn.html, css: sn.css || '', js: sn.js || '', runInEditor: !!sn.runInEditor });
   });
   notice('已套用「' + sn.name + '」代码片段');
  }
  return true;
 }
 return false;
}

document.addEventListener('change', e => {
 if (!doc || preview) return;
 const presetKind = e.target?.dataset?.cursorPreset;
 if (presetKind === 'default' || presetKind === 'pointer') {
  const val = e.target.value;
  if (val === 'custom') return;
  change(() => {
   doc.siteCursor ??= {};
   if (val === 'auto') delete doc.siteCursor[presetKind];
   else doc.siteCursor[presetKind] = { preset: val };
   if (!doc.siteCursor.default && !doc.siteCursor.pointer) delete doc.siteCursor;
  });
  refreshOpenSiteSettings('cursor');
  notice(val === 'auto' ? '已恢复系统光标' : '已切换自定义光标 · 按 P 预览即可体验');
  return;
 }
 if (e.target?.hasAttribute?.('data-embed-run')) {
  const o = one();
  if (o?.kind === 'embed' && !o.locked) change(() => writeEmbedFields(o, { runInEditor: !!e.target.checked }));
  return;
 }
 const hot = e.target?.dataset?.cursorHot;
 if (hot) {
  const [kind, axis] = hot.split(':');
  const n = clamp(Math.round(Number(e.target.value) || 0), 0, 128);
  if (!doc.siteCursor?.[kind]) return;
  change(() => { doc.siteCursor[kind][axis] = n; });
 }
});

const cursorPickInput = $('#cursorPick');
if (cursorPickInput) {
 cursorPickInput.onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !doc) return;
  if (f.size > 131072) return notice('光标文件请控制在 128 KB 以内（推荐 24–48px PNG / SVG）');
  const reader = new FileReader();
  const dataUrl = await new Promise((res, rej) => { reader.onload = () => res(reader.result); reader.onerror = rej; reader.readAsDataURL(f); }).catch(() => '');
  if (!/^data:image\/(png|svg\+xml|x-icon|vnd\.microsoft\.icon|webp|jpeg);base64,/i.test(dataUrl)) {
   return notice('仅支持 PNG / SVG / ICO / WebP 格式光标图片');
  }
  const kind = pendingCursorKind;
  change(() => {
   doc.siteCursor ??= {};
   doc.siteCursor[kind] = { src: dataUrl, x: 4, y: 4 };
  });
  refreshOpenSiteSettings('cursor');
  notice('已上传自定义光标 · 按 P 预览即可体验');
 };
}
