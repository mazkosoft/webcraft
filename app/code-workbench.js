'use strict';
// Advanced Code Workbench for Webcraft — powered by vendored MIT PrismJS v1.29.0
// Supports live syntax-highlighted editing of:
// 1. Active Retro/System CSS Kits (98.css / 7.css / XP.css / system.css / aqua.css) with 1-click Reset
// 2. Imported Custom .css files (doc.customCssFiles)
// 3. Site-wide CSS overrides & JS scripts (doc.customCode)
// 4. Full exported page HTML snapshot (with 100% inlined kit/custom CSS + scaled desktop/mobile live preview)

(function () {
 const prismThemeCSS =
  '.cwShell{display:grid;grid-template-rows:auto 1fr auto;gap:10px;width:min(1220px,95vw);height:min(780px,88vh);min-height:480px}' +
  'dialog:has(.cwShell){width:min(1260px,96vw);max-width:none;padding:14px 16px}' +
  '.cwTopBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
  '.cwTabs{display:inline-flex;gap:3px;padding:3px;border-radius:8px;background:#1a1a1c;border:1px solid #35353a;flex-wrap:wrap;max-width:100%}' +
  '.cwTabs button{height:27px;padding:0 11px;border-radius:6px;font-size:12px;color:#a8a8b2;background:transparent;border:0;display:inline-flex;align-items:center;gap:5px;white-space:nowrap}' +
  '.cwTabs button:hover{color:#fff;background:rgba(255,255,255,.06)}' +
  '.cwTabs button[aria-selected="true"]{background:#3a3a40;color:#fff;font-weight:600}' +
  '.cwTabs button .cwDot{width:6px;height:6px;border-radius:50%;background:#a78bfa;flex:none}' +
  '.cwPreviewModes{margin-left:auto;display:inline-flex;gap:4px;align-items:center}' +
  '.cwDevSeg{display:inline-flex;gap:2px;padding:2px;border-radius:7px;background:#1a1a1c;border:1px solid #35353a}' +
  '.cwDevSeg button{height:25px;padding:0 9px;border-radius:5px;font-size:11.5px;color:#a8a8b2;background:transparent;border:0;display:inline-flex;align-items:center;gap:5px}' +
  '.cwDevSeg button[aria-pressed="true"]{background:#e6e6e4;color:#171717;font-weight:600}' +
  '.cwBody{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);gap:12px;min-height:0}' +
  '@media(max-width:940px){.cwBody{grid-template-columns:1fr;grid-template-rows:1fr 1fr}}' +
  '.cwEditorWrap{position:relative;display:grid;grid-template-columns:46px minmax(0,1fr);border:1px solid #38383d;border-radius:9px;background:#151518;overflow:hidden;min-height:0}' +
  '.cwGutter{padding:12px 8px 12px 0;text-align:right;font:12px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;color:#62626d;background:#111114;border-right:1px solid #28282f;user-select:none;overflow:hidden;white-space:pre}' +
  '.cwStage{position:relative;overflow:hidden;min-height:0}' +
  '.cwHighlight,.cwInput{position:absolute;inset:0;margin:0;padding:12px 14px;font:12px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;tab-size:2;white-space:pre;overflow:auto;border:0;outline:none;box-sizing:border-box;width:100%;height:100%}' +
  '.cwHighlight{pointer-events:none;color:#d8dce4;background:transparent}' +
  '.cwInput{background:transparent;color:transparent;caret-color:#f4f4f6;resize:none;-webkit-text-fill-color:transparent}' +
  '.cwInput::selection{background:rgba(139,92,246,.32);color:transparent}' +
  '.cwPreviewPane{display:grid;grid-template-rows:auto 1fr;border:1px solid #38383d;border-radius:9px;background:#101013;overflow:hidden;min-height:0}' +
  '.cwPreviewBar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 11px;border-bottom:1px solid #2a2a30;background:#18181c;font-size:11.5px;color:#9e9ea8}' +
  '.cwPreviewStage{position:relative;overflow:auto;background:#0d0d10;padding:10px;display:flex;justify-content:center;align-items:flex-start}' +
  '.cwScaleBox{position:relative;flex:none;overflow:hidden;border-radius:6px;box-shadow:0 8px 28px rgba(0,0,0,.45);background:#fff}' +
  '.cwPreviewFrame{display:block;border:0;background:#fff;transform-origin:top left}' +
  '.cwFoot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:2px}' +
  '.cwFootNote{font-size:11.5px;color:#9c9ca6;min-width:0;flex:1}' +
  '.cwFootActs{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
  // PrismJS neutral dark syntax tokens
  '.cwHighlight .token.comment,.cwHighlight .token.prolog,.cwHighlight .token.doctype{color:#6b7280;font-style:italic}' +
  '.cwHighlight .token.punctuation{color:#94a3b8}' +
  '.cwHighlight .token.tag,.cwHighlight .token.selector,.cwHighlight .token.deleted{color:#f472b6}' +
  '.cwHighlight .token.attr-name,.cwHighlight .token.property,.cwHighlight .token.number,.cwHighlight .token.boolean{color:#7dd3fc}' +
  '.cwHighlight .token.attr-value,.cwHighlight .token.string,.cwHighlight .token.inserted{color:#86efac}' +
  '.cwHighlight .token.keyword,.cwHighlight .token.atrule{color:#c4b5fd}' +
  '.cwHighlight .token.function,.cwHighlight .token.class-name{color:#fcd34d}' +
  '.cwHighlight .token.operator,.cwHighlight .token.entity{color:#cbd5e1}';

 if (!document.getElementById('wcCodeWorkbenchStyle')) {
  document.head.insertAdjacentHTML('beforeend', '<style id="wcCodeWorkbenchStyle">' + prismThemeCSS + '</style>');
 }

 function formatCssPretty(raw) {
  const s = String(raw || '');
  // Only pretty-format minified CSS (very few newlines relative to length)
  const nl = (s.match(/\n/g) || []).length;
  if (s.length < 240 || nl > s.length / 110) return s;
  let out = '', depth = 0, q = '', inUrl = 0;
  for (let i = 0; i < s.length; i++) {
   const ch = s[i];
   if (q) { out += ch; if (ch === q && s[i - 1] !== '\\') q = ''; continue; }
   if (ch === '"' || ch === "'") { q = ch; out += ch; continue; }
   if (ch === '(') { inUrl++; out += ch; continue; }
   if (ch === ')') { inUrl = Math.max(0, inUrl - 1); out += ch; continue; }
   if (inUrl > 0) { out += ch; continue; }
   if (ch === '{') {
    depth++;
    out = out.trimEnd() + ' {\n' + '  '.repeat(depth);
   } else if (ch === '}') {
    depth = Math.max(0, depth - 1);
    out = out.trimEnd() + '\n' + '  '.repeat(depth) + '}\n' + (depth === 0 ? '\n' : '  '.repeat(depth));
   } else if (ch === ';' && depth > 0) {
    out += ';\n' + '  '.repeat(depth);
   } else {
    out += ch;
   }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim() + '\n';
 }

 function highlightCode(text, lang) {
  const safe = String(text || '');
  // Cap Prism syntax highlighting on huge CSS (>120KB) to keep typing silky smooth
  if (safe.length <= 120000 && typeof window.Prism !== 'undefined' && window.Prism.languages?.[lang]) {
   try {
    return window.Prism.highlight(safe, window.Prism.languages[lang], lang) + '\n';
   } catch {}
  }
  return esc(safe) + '\n';
 }
 globalThis.wcHighlightCode = highlightCode;

 function extractOverrideStyle(headStr) {
  const m = String(headStr || '').match(/<style\s+data-wc-code-override>([\s\S]*?)<\/style>/i);
  return m ? m[1].trim() : '';
 }
 function stripOverrideStyle(headStr) {
  return String(headStr || '').replace(/<style\s+data-wc-code-override>[\s\S]*?<\/style>\s*/gi, '').trim();
 }
 function extractOverrideScript(bodyStr) {
  const m = String(bodyStr || '').match(/<script\s+data-wc-code-override>([\s\S]*?)<\/script>/i);
  return m ? m[1].trim() : '';
 }
 function stripOverrideScript(bodyStr) {
  return String(bodyStr || '').replace(/<script\s+data-wc-code-override>[\s\S]*?<\/script>\s*/gi, '').trim();
 }

 function buildCurrentPageHtmlPreview(extraCss, extraJs, kitDrafts = {}, customDrafts = {}) {
  if (!doc) return '<!doctype html><html><body></body></html>';
  try {
   const files = staticFiles(doc);
   const idx = pi || 0;
   const fname = idx ? 'page-' + (idx + 1) + '.html' : 'index.html';
   const bytes = files[fname] || files['index.html'];
   if (!bytes) return '<!doctype html><html><body></body></html>';
   let html = new TextDecoder().decode(bytes);
   const dec = new TextDecoder();

   // Inline ALL exported local assets (images, CSS kits, custom CSS files, motion & cursor scripts)
   for (const [k, b] of Object.entries(files)) {
    if (k.startsWith('assets/image-') || k.startsWith('assets/cursor-')) {
     const ext = k.split('.').pop().toLowerCase();
     const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'ico' ? 'image/x-icon' : 'image/' + ext;
     let bin = '';
     for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
     const dataUri = 'data:' + mime + ';base64,' + btoa(bin);
     html = html.replaceAll('src="' + k + '"', 'src="' + dataUri + '"');
     html = html.replaceAll('url("' + k + '")', 'url("' + dataUri + '")');
     html = html.replaceAll("url('" + k + "')", "url('" + dataUri + "')");
    } else if (/^assets\/kit-([a-z0-9]+)\.css$/i.test(k)) {
     const kitId = k.match(/^assets\/kit-([a-z0-9]+)\.css$/i)[1];
     const guard = typeof WC_KIT_EXPORT_GUARD === 'string' ? WC_KIT_EXPORT_GUARD : '';
     const cssText = Object.hasOwn(kitDrafts, kitId) ? (kitDrafts[kitId] + guard) : dec.decode(b);
     html = html.replaceAll(`<link rel="stylesheet" href="${k}">`, () => `<style data-wc-inlined-kit="${kitId}">${cssText}</style>`);
    } else if (/^assets\/custom-(\d+)-.+\.css$/i.test(k)) {
     const idxNum = Number(k.match(/^assets\/custom-(\d+)-/i)[1]) - 1;
     const enabledCustoms = (doc.customCssFiles || []).filter(f => f && f.enabled !== false && f.css?.trim());
     const matched = enabledCustoms[idxNum];
     const cssText = (matched && Object.hasOwn(customDrafts, matched.id)) ? customDrafts[matched.id] : dec.decode(b);
     html = html.replaceAll(`<link rel="stylesheet" href="${k}">`, () => `<style data-wc-inlined-custom="${idxNum}">${cssText}</style>`);
    } else if (k === 'assets/anime.min.js' && typeof vendorMotionCode !== 'undefined' && vendorMotionCode?.anime) {
     html = html.replaceAll('<script src="assets/anime.min.js"></script>', () => '<script>' + vendorMotionCode.anime + '<\/script>');
    } else if (k === 'assets/rellax.min.js' && typeof vendorMotionCode !== 'undefined' && vendorMotionCode?.rellax) {
     html = html.replaceAll('<script src="assets/rellax.min.js"></script>', () => '<script>' + vendorMotionCode.rellax + '<\/script>');
    } else if (k === 'assets/cursor-effects.js' && typeof vendorCursorEffectsCode !== 'undefined' && vendorCursorEffectsCode?.js) {
     html = html.replaceAll('<script src="assets/cursor-effects.js"></script>', () => '<script>' + vendorCursorEffectsCode.js + '<\/script>');
    }
   }
   html = stripOverrideStyle(html);
   html = stripOverrideScript(html);
   if (extraCss?.trim()) {
    const styleBlock = '<style data-wc-code-override>' + extraCss + '</style>';
    if (html.includes('</head>')) html = html.replace('</head>', () => styleBlock + '</head>');
    else if (html.includes('</style>')) html = html.replace('</style>', () => '</style>' + styleBlock);
    else if (html.includes('<main')) html = html.replace('<main', () => styleBlock + '<main');
    else html = styleBlock + html;
   }
   if (extraJs?.trim()) {
    const scriptBlock = '<script data-wc-code-override>' + extraJs + '<\/script>';
    if (html.includes('</html>')) html = html.replace('</html>', () => scriptBlock + '</html>');
    else html += scriptBlock;
   }
   return html;
  } catch (err) {
   return '<!doctype html><html><body style="font-family:system-ui;padding:24px;color:#333">预览构建提示：' + esc(err.message) + '</body></html>';
  }
 }

 function openCodeWorkbench(opts = {}) {
  const isExternal = opts.mode === 'external';
  if (!isExternal && !doc) return;

  const activeKits = !isExternal ? (doc.cssKits || []).filter(k => typeof getEffectiveKitCss === 'function' && !!getEffectiveKitCss(k, doc)) : [];
  const customFiles = !isExternal ? (doc.customCssFiles || []).filter(f => f && f.id) : [];

  const kitDrafts = {};
  for (const k of activeKits) kitDrafts[k] = formatCssPretty(getEffectiveKitCss(k, doc));
  const customDrafts = {};
  for (const f of customFiles) customDrafts[f.id] = f.css || '';

  const defaultTab = isExternal
   ? 'html'
   : (opts.tab || (activeKits.length ? 'kit:' + activeKits[0] : (customFiles.length ? 'custom:' + customFiles[0].id : 'css')));

  const state = isExternal
   ? { tab: 'html', html: String(opts.html || ''), css: '', js: '', kitDrafts, customDrafts, previewDevice: 'desktop', filename: opts.title || 'edited-page.html' }
   : {
     tab: defaultTab,
     css: extractOverrideStyle(doc.customCode?.head || ''),
     js: extractOverrideScript(doc.customCode?.body || ''),
     kitDrafts,
     customDrafts,
     html: '',
     htmlDirty: false,
     previewDevice: 'desktop',
     filename: (pg()?.name || 'index') + '.html'
    };

  if (!isExternal) state.html = buildCurrentPageHtmlPreview(state.css, state.js, state.kitDrafts, state.customDrafts);

  const tabSpecs = isExternal
   ? [['html', '完整 HTML 源码', false]]
   : [
     ...activeKits.map(k => ['kit:' + k, (k === 'aqua' ? 'aqua.css' : k + '.css'), !!(doc.cssKitOverrides?.[k])]),
     ...customFiles.map(f => ['custom:' + f.id, f.name, false]),
     ['css', '站点覆盖 CSS', !!state.css.trim()],
     ['js', '交互脚本 JS', !!state.js.trim()],
     ['html', '导出完整 HTML', false]
    ];

  const tabsHtml = '<div class="cwTabs" role="tablist">' +
   tabSpecs.map(([k, lbl, dot]) =>
    `<button type="button" role="tab" data-cw-tab="${esc(k)}" aria-selected="${state.tab === k}">${dot ? '<i class="cwDot" aria-hidden="true"></i>' : ''}${esc(lbl)}</button>`
   ).join('') + '</div>';

  const title = isExternal ? '源码工作台 · ' + esc(state.filename) : '源码工作台 · ' + esc(pg()?.name || doc.name);
  dialog(dialogHead(title) +
   '<div class="cwShell">' +
   '<div class="cwTopBar">' + tabsHtml +
   '<div class="cwPreviewModes">' +
    '<div class="cwDevSeg" role="group" aria-label="预览设备">' +
     '<button type="button" data-cw-dev="desktop" aria-pressed="true">' + I('monitor', 13) + ' 桌面</button>' +
     '<button type="button" data-cw-dev="mobile" aria-pressed="false">' + I('smartphone', 13) + ' 手机</button>' +
    '</div>' +
    '<button type="button" class="outline" id="cwResetKitBtn" data-cw-reset-kit hidden>' + I('rotate-ccw', 13) + ' 还原默认</button>' +
    '<button type="button" class="outline" data-cw-copy>' + I('copy', 13) + ' 复制</button>' +
   '</div></div>' +
   '<div class="cwBody">' +
    '<div class="cwEditorWrap"><div class="cwGutter" id="cwGutter">1</div><div class="cwStage"><pre class="cwHighlight" id="cwHighlight" aria-hidden="true"></pre><textarea class="cwInput" id="cwInput" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="源码编辑器"></textarea></div></div>' +
    '<div class="cwPreviewPane"><div class="cwPreviewBar"><span id="cwPreviewLabel">实时自适应预览（已内联全部 CSS 套件）</span><span id="cwStatus">就绪</span></div><div class="cwPreviewStage" id="cwPreviewStage"><div class="cwScaleBox" id="cwScaleBox"><iframe class="cwPreviewFrame" id="cwPreviewFrame" title="源码实时预览" sandbox="allow-scripts allow-same-origin"></iframe></div></div></div>' +
   '</div>' +
   '<div class="cwFoot"><span class="cwFootNote" id="cwFootNote"></span><div class="cwFootActs">' +
    '<button type="button" class="outline" data-a="cancel">关闭</button>' +
    '<button type="button" class="outline" data-cw-download>' + I('download', 13) + ' 下载单页 HTML</button>' +
    (!isExternal ? '<button type="button" class="primary" data-cw-apply>保存全部代码到站点</button>' : '') +
   '</div></div></div>', true);

  const shell = $('.cwShell', modal);
  const input = $('#cwInput', shell), pre = $('#cwHighlight', shell), gutter = $('#cwGutter', shell);
  const frame = $('#cwPreviewFrame', shell), scaleBox = $('#cwScaleBox', shell), previewStage = $('#cwPreviewStage', shell);
  const statusEl = $('#cwStatus', shell), noteEl = $('#cwFootNote', shell), resetKitBtn = $('#cwResetKitBtn', shell);
  let timer = 0;

  function readTabValue(t) {
   if (t.startsWith('kit:')) return state.kitDrafts[t.slice(4)] ?? '';
   if (t.startsWith('custom:')) return state.customDrafts[t.slice(7)] ?? '';
   return state[t] ?? '';
  }
  function writeTabValue(t, val) {
   if (t.startsWith('kit:')) state.kitDrafts[t.slice(4)] = val;
   else if (t.startsWith('custom:')) state.customDrafts[t.slice(7)] = val;
   else state[t] = val;
  }

  const langForTab = t => (t === 'css' || t.startsWith('kit:') || t.startsWith('custom:')) ? 'css' : t === 'js' ? 'javascript' : 'markup';
  const noteForTab = t => isExternal
   ? '直接编辑外部网页 HTML/CSS/JS，右侧实时预览，完成后点击「下载单页 HTML」导出。'
   : t.startsWith('kit:')
   ? `正在直接编辑当前项目的 ${t.slice(4)}.css 样式表：改完点「保存全部代码到站点」即实时作用到画布、预览与离线 ZIP，随时可点「还原默认」。`
   : t.startsWith('custom:')
   ? '正在编辑已导入的自定义 .css 样式表，右侧实时预览，保存后立即同步到画布。'
   : t === 'css'
   ? '编写站点全局覆盖 CSS（如微调颜色、圆角、阴影、自定义类名），保存后与可视化编辑共存并同步导出。'
   : t === 'js'
   ? '编写站点自定义 JS 交互脚本，保存后在预览与导出网站中自动运行。'
   : '当前页生成的完整离线 HTML 快照（如需修改模块内容，请双击画布图层或点「下载单页 HTML」带走二次开发）。';

  function fitPreviewFrame() {
   const stageW = Math.max(260, (previewStage.clientWidth || 520) - 22);
   const stageH = Math.max(300, (previewStage.clientHeight || 520) - 22);
   const targetW = state.previewDevice === 'mobile' ? 390 : (doc?.width || 1440);
   const targetH = Math.max(state.previewDevice === 'mobile' ? 844 : (doc ? (pg()?.height || doc.height || 900) : 900), 900);
   const z = Math.min(1, stageW / targetW);
   frame.style.width = targetW + 'px';
   frame.style.height = Math.max(targetH, Math.round(stageH / z)) + 'px';
   frame.style.transform = `scale(${z})`;
   scaleBox.style.width = Math.round(targetW * z) + 'px';
   scaleBox.style.height = Math.round(Math.max(targetH, Math.round(stageH / z)) * z) + 'px';
  }

  function syncVisual() {
   const val = input.value;
   const lang = langForTab(state.tab);
   pre.innerHTML = highlightCode(val, lang);
   const lines = Math.max(1, val.split('\n').length);
   let nums = '';
   for (let i = 1; i <= lines; i++) nums += i + '\n';
   gutter.textContent = nums;
   pre.scrollTop = input.scrollTop;
   pre.scrollLeft = input.scrollLeft;
   gutter.scrollTop = input.scrollTop;
  }

  function refreshPreview() {
   fitPreviewFrame();
   const docHtml = isExternal ? state.html : (state.tab === 'html' && state.htmlDirty ? state.html : buildCurrentPageHtmlPreview(state.css, state.js, state.kitDrafts, state.customDrafts));
   frame.srcdoc = docHtml;
   statusEl.textContent = '已同步 · ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
  }

  function queueRefresh() {
   clearTimeout(timer);
   statusEl.textContent = '更新中…';
   timer = setTimeout(refreshPreview, 320);
  }

  function switchTab(next, isInitial = false) {
   if (!isInitial) {
    writeTabValue(state.tab, input.value);
    if (!isExternal && state.tab !== 'html' && !state.htmlDirty) {
     state.html = buildCurrentPageHtmlPreview(state.css, state.js, state.kitDrafts, state.customDrafts);
    }
   }
   state.tab = next;
   if (!isExternal && next === 'html' && !state.htmlDirty) {
    state.html = buildCurrentPageHtmlPreview(state.css, state.js, state.kitDrafts, state.customDrafts);
   }
   for (const b of shell.querySelectorAll('[data-cw-tab]')) {
    b.setAttribute('aria-selected', String(b.dataset.cwTab === next));
   }
   resetKitBtn.hidden = !next.startsWith('kit:');
   input.value = readTabValue(next);
   if (!isExternal && next === 'css' && !input.value) input.placeholder = '/* 在这里编写自定义 CSS 覆盖规则，例如：*/\n.window.glass { backdrop-filter: blur(16px) !important; }';
   else if (!isExternal && next === 'js' && !input.value) input.placeholder = '// 在这里编写站点交互脚本（DOMContentLoaded 后自动执行）';
   else input.placeholder = '';
   noteEl.textContent = noteForTab(next);
   syncVisual();
   refreshPreview();
  }

  input.addEventListener('input', () => {
   writeTabValue(state.tab, input.value);
   if (state.tab === 'html') state.htmlDirty = true;
   syncVisual();
   queueRefresh();
  });
  input.addEventListener('scroll', () => {
   pre.scrollTop = input.scrollTop;
   pre.scrollLeft = input.scrollLeft;
   gutter.scrollTop = input.scrollTop;
  });
  input.addEventListener('keydown', e => {
   if (e.key === 'Tab') {
    e.preventDefault();
    const s = input.selectionStart, end = input.selectionEnd;
    input.value = input.value.slice(0, s) + '  ' + input.value.slice(end);
    input.selectionStart = input.selectionEnd = s + 2;
    input.dispatchEvent(new Event('input'));
   }
  });

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fitPreviewFrame()) : null;
  if (ro) ro.observe(previewStage);
  modal.addEventListener('close', () => { if (ro) ro.disconnect(); }, { once: true });

  shell.addEventListener('click', e => {
   const tabBtn = e.target.closest('[data-cw-tab]');
   if (tabBtn) { switchTab(tabBtn.dataset.cwTab); return; }
   const devBtn = e.target.closest('[data-cw-dev]');
   if (devBtn) {
    state.previewDevice = devBtn.dataset.cwDev;
    for (const b of shell.querySelectorAll('[data-cw-dev]')) b.setAttribute('aria-pressed', String(b === devBtn));
    fitPreviewFrame();
    return;
   }
   if (e.target.closest('[data-cw-reset-kit]') && state.tab.startsWith('kit:')) {
    const kid = state.tab.slice(4);
    const orig = window.WEBCRAFT_CSS_KITS?.[kid]?.css || '';
    state.kitDrafts[kid] = orig;
    input.value = orig;
    syncVisual();
    refreshPreview();
    notice('已还原为默认 ' + kid + '.css（点击保存即可应用）');
    return;
   }
   if (e.target.closest('[data-cw-copy]')) {
    navigator.clipboard?.writeText(input.value).then(() => notice('已复制当前标签代码到剪贴板')).catch(() => notice('复制失败，请手动 Ctrl+C'));
    return;
   }
   if (e.target.closest('[data-cw-download]')) {
    writeTabValue(state.tab, input.value);
    const outHtml = isExternal ? state.html : (state.htmlDirty ? state.html : buildCurrentPageHtmlPreview(state.css, state.js, state.kitDrafts, state.customDrafts));
    download(new Blob([outHtml], { type: 'text/html;charset=utf-8' }), state.filename.endsWith('.html') ? state.filename : state.filename + '.html');
    notice('已导出 HTML 源码文件：' + state.filename);
    return;
   }
   if (e.target.closest('[data-cw-apply]') && !isExternal) {
    writeTabValue(state.tab, input.value);
    const baseHead = stripOverrideStyle(doc.customCode?.head || '');
    const baseBody = stripOverrideScript(doc.customCode?.body || '');
    const nextHead = [baseHead, state.css.trim() ? '<style data-wc-code-override>\n' + state.css.trim() + '\n</style>' : ''].filter(Boolean).join('\n').slice(0, 65536);
    const nextBody = [baseBody, state.js.trim() ? '<script data-wc-code-override>\n' + state.js.trim() + '\n<\/script>' : ''].filter(Boolean).join('\n').slice(0, 65536);
    // Preserve overrides of temporarily disabled kits and validate aggregate size bounds
    const nextOverrides = { ...(doc.cssKitOverrides || {}) };
    for (const [kid, cssText] of Object.entries(state.kitDrafts)) {
     const defCss = window.WEBCRAFT_CSS_KITS?.[kid]?.css || '';
     if (cssText.trim() && cssText !== defCss) nextOverrides[kid] = cssText.slice(0, 400000);
     else delete nextOverrides[kid];
    }
    if (typeof validCssKitOverrides === 'function' && !validCssKitOverrides(nextOverrides)) {
     notice('所有 CSS 套件覆盖总大小超出上限（1.4 MB），请精简后保存');
     return;
    }
    change(() => {
     if (Object.keys(nextOverrides).length) doc.cssKitOverrides = nextOverrides;
     else delete doc.cssKitOverrides;
     if (Array.isArray(doc.customCssFiles)) {
      let totalCustom = 0;
      for (const f of doc.customCssFiles) {
       if (Object.hasOwn(state.customDrafts, f.id)) {
        const nextCss = String(state.customDrafts[f.id] || '').slice(0, 350000);
        if (totalCustom + nextCss.length <= 1200000) f.css = nextCss;
       }
       totalCustom += (f.css || '').length;
      }
     }
     if (!nextHead && !nextBody) delete doc.customCode;
     else doc.customCode = { head: nextHead, body: nextBody };
    });
    if (typeof syncProjectCustomCss === 'function') syncProjectCustomCss(doc);
    notice('已保存全部 CSS 样式表与脚本到站点，画布与预览已实时生效');
    modal.close();
   }
  });

  switchTab(state.tab, true);
 }

 globalThis.openCodeWorkbench = openCodeWorkbench;
})();
