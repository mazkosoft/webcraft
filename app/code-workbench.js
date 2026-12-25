'use strict';
// Advanced Code Workbench for Webcraft — powered by vendored MIT PrismJS v1.29.0
// Gives developers syntax-highlighted HTML / CSS / JS editing with synchronized line numbers,
// live Desktop/Mobile split preview, project CSS/JS override sync, and standalone HTML export.

(function () {
 const prismThemeCSS =
  '.cwShell{display:grid;grid-template-rows:auto 1fr auto;gap:10px;width:min(1180px,94vw);height:min(760px,86vh);min-height:460px}' +
  'dialog:has(.cwShell){width:min(1220px,96vw);max-width:none;padding:14px 16px}' +
  '.cwTopBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
  '.cwTabs{display:inline-flex;gap:3px;padding:3px;border-radius:7px;background:#1a1a1a;border:1px solid #363636}' +
  '.cwTabs button{height:27px;padding:0 11px;border-radius:5px;font-size:12px;color:#a8a8a8;background:transparent;border:0}' +
  '.cwTabs button[aria-selected="true"]{background:#383838;color:#fff;font-weight:600}' +
  '.cwPreviewModes{margin-left:auto;display:inline-flex;gap:4px;align-items:center}' +
  '.cwBody{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;min-height:0}' +
  '@media(max-width:920px){.cwBody{grid-template-columns:1fr;grid-template-rows:1fr 1fr}}' +
  '.cwEditorWrap{position:relative;display:grid;grid-template-columns:42px minmax(0,1fr);border:1px solid #383838;border-radius:8px;background:#161618;overflow:hidden;min-height:0}' +
  '.cwGutter{padding:12px 6px 12px 0;text-align:right;font:12.5px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;color:#62626a;background:#121214;border-right:1px solid #2b2b30;user-select:none;overflow:hidden;white-space:pre}' +
  '.cwStage{position:relative;overflow:hidden;min-height:0}' +
  '.cwHighlight,.cwInput{position:absolute;inset:0;margin:0;padding:12px 14px;font:12.5px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;tab-size:2;white-space:pre;overflow:auto;border:0;outline:none;box-sizing:border-box;width:100%;height:100%}' +
  '.cwHighlight{pointer-events:none;color:#d8dce4;background:transparent}' +
  '.cwInput{background:transparent;color:transparent;caret-color:#f4f4f6;resize:none;-webkit-text-fill-color:transparent}' +
  '.cwInput::selection{background:rgba(139,92,246,.32);color:transparent}' +
  '.cwPreviewPane{display:grid;grid-template-rows:auto 1fr;border:1px solid #383838;border-radius:8px;background:#111113;overflow:hidden;min-height:0}' +
  '.cwPreviewBar{display:flex;align-items:center;justify-content:space-between;padding:6px 10px;border-bottom:1px solid #2b2b30;background:#19191c;font-size:11.5px;color:#9e9ea6}' +
  '.cwPreviewStage{display:grid;place-items:center;overflow:auto;background:#0d0d0f;padding:10px}' +
  '.cwPreviewFrame{width:100%;height:100%;border:0;border-radius:5px;background:#fff;transition:width .2s ease}' +
  '.cwPreviewFrame.mobile{width:390px;max-width:100%;border:1px solid #333;border-radius:12px}' +
  '.cwFoot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}' +
  '.cwFootNote{font-size:11.5px;color:#9a9aa2}' +
  '.cwFootActs{display:flex;align-items:center;gap:8px}' +
  // PrismJS neutral dark syntax tokens
  '.cwHighlight .token.comment,.cwHighlight .token.prolog,.cwHighlight .token.doctype{color:#6b7280;font-style:italic}' +
  '.cwHighlight .token.punctuation{color:#94a3b8}' +
  '.cwHighlight .token.tag,.cwHighlight .token.selector,.cwHighlight .token.deleted{color:#f472b6}' +
  '.cwHighlight .token.attr-name,.cwHighlight .token.property,.cwHighlight .token.number,.cwHighlight .token.boolean{color:#7dd3fc}' +
  '.cwHighlight .token.attr-value,.cwHighlight .token.string,.cwHighlight .token.inserted{color:#86efac}' +
  '.cwHighlight .token.keyword,.cwHighlight .token.atrule{color:#c4b5fd}' +
  '.cwHighlight .token.function,.cwHighlight .token.class-name{color:#fcd34d}' +
  '.cwHighlight .token.operator,.cwHighlight .token.entity{color:#cbd5e1}';

 document.head.insertAdjacentHTML('beforeend', '<style id="wcCodeWorkbenchStyle">' + prismThemeCSS + '</style>');

 function highlightCode(text, lang) {
  const safe = String(text || '');
  if (typeof window.Prism !== 'undefined' && window.Prism.languages?.[lang]) {
   try {
    return window.Prism.highlight(safe, window.Prism.languages[lang], lang) + '\n';
   } catch {}
  }
  return esc(safe) + '\n';
 }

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

 function buildCurrentPageHtmlPreview(extraCss, extraJs) {
  if (!doc) return '<!doctype html><html><body></body></html>';
  try {
   const files = staticFiles(doc);
   const idx = pi || 0;
   const fname = idx ? 'page-' + (idx + 1) + '.html' : 'index.html';
   const bytes = files[fname] || files['index.html'];
   if (!bytes) return '<!doctype html><html><body></body></html>';
   let html = new TextDecoder().decode(bytes);
   // Inline local exported image/js assets for self-contained live srcdoc preview
   for (const [k, b] of Object.entries(files)) {
    if (k.startsWith('assets/image-')) {
     const ext = k.split('.').pop().toLowerCase();
     const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/' + ext;
     let bin = '';
     for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
     html = html.replaceAll('src="' + k + '"', 'src="data:' + mime + ';base64,' + btoa(bin) + '"');
    } else if (k === 'assets/anime.min.js' && vendorMotionCode?.anime) {
     html = html.replaceAll('<script src="assets/anime.min.js"></script>', '<script>' + vendorMotionCode.anime + '<\/script>');
    } else if (k === 'assets/rellax.min.js' && vendorMotionCode?.rellax) {
     html = html.replaceAll('<script src="assets/rellax.min.js"></script>', '<script>' + vendorMotionCode.rellax + '<\/script>');
    }
   }
   html = stripOverrideStyle(html);
   html = stripOverrideScript(html);
   if (extraCss?.trim()) html = html.replace('</style>', '</style><style data-wc-code-override>' + extraCss + '</style>');
   if (extraJs?.trim()) html = html.replace('</html>', '<script data-wc-code-override>' + extraJs + '<\/script></html>');
   return html;
  } catch (err) {
   return '<!doctype html><html><body style="font-family:system-ui;padding:24px;color:#333">预览构建提示：' + esc(err.message) + '</body></html>';
  }
 }

 function openCodeWorkbench(opts = {}) {
  const isExternal = opts.mode === 'external';
  if (!isExternal && !doc) return;

  const state = isExternal
   ? { tab: 'html', html: String(opts.html || ''), css: '', js: '', previewDevice: 'desktop', filename: opts.title || 'edited-page.html' }
   : {
     tab: opts.tab || 'css',
     css: extractOverrideStyle(doc.customCode?.head || ''),
     js: extractOverrideScript(doc.customCode?.body || ''),
     html: '',
     htmlDirty: false,
     previewDevice: 'desktop',
     filename: (pg()?.name || 'index') + '.html'
    };

  if (!isExternal) state.html = buildCurrentPageHtmlPreview(state.css, state.js);

  const tabsHtml = isExternal
   ? '<div class="cwTabs" role="tablist"><button type="button" role="tab" data-cw-tab="html" aria-selected="true">完整 HTML 源码</button></div>'
   : '<div class="cwTabs" role="tablist">' +
     [['css', '样式覆盖 (CSS)'], ['js', '交互脚本 (JS)'], ['html', '页面完整源码 (HTML)']].map(([k, label]) =>
      `<button type="button" role="tab" data-cw-tab="${k}" aria-selected="${state.tab === k}">${label}</button>`
     ).join('') + '</div>';

  const title = isExternal ? '高级源码工作台 · ' + esc(state.filename) : '高级源码工作台 · ' + esc(pg()?.name || doc.name);
  dialog(dialogHead(title) +
   '<div class="cwShell">' +
   '<div class="cwTopBar">' + tabsHtml +
   '<div class="cwPreviewModes">' +
    '<button type="button" class="quiet" data-cw-dev="desktop" aria-pressed="true">' + I('monitor', 14) + ' 桌面预览</button>' +
    '<button type="button" class="quiet" data-cw-dev="mobile" aria-pressed="false">' + I('smartphone', 14) + ' 手机 390px</button>' +
    '<button type="button" class="outline" data-cw-copy>' + I('copy', 13) + ' 复制代码</button>' +
   '</div></div>' +
   '<div class="cwBody">' +
    '<div class="cwEditorWrap"><div class="cwGutter" id="cwGutter">1</div><div class="cwStage"><pre class="cwHighlight" id="cwHighlight" aria-hidden="true"></pre><textarea class="cwInput" id="cwInput" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="源码编辑器"></textarea></div></div>' +
    '<div class="cwPreviewPane"><div class="cwPreviewBar"><span>实时沙箱预览（PrismJS 语法高亮）</span><span id="cwStatus">就绪</span></div><div class="cwPreviewStage"><iframe class="cwPreviewFrame" id="cwPreviewFrame" title="源码实时预览" sandbox="allow-scripts allow-same-origin"></iframe></div></div>' +
   '</div>' +
   '<div class="cwFoot"><span class="cwFootNote" id="cwFootNote"></span><div class="cwFootActs">' +
    '<button type="button" class="outline" data-a="cancel">关闭</button>' +
    '<button type="button" class="outline" data-cw-download>' + I('download', 13) + ' 下载此页 HTML</button>' +
    (!isExternal ? '<button type="button" class="primary" data-cw-apply>保存 CSS / JS 到站点</button>' : '') +
   '</div></div></div>', true);

  const shell = $('.cwShell', modal);
  const input = $('#cwInput', shell), pre = $('#cwHighlight', shell), gutter = $('#cwGutter', shell);
  const frame = $('#cwPreviewFrame', shell), statusEl = $('#cwStatus', shell), noteEl = $('#cwFootNote', shell);
  let timer = 0;

  const langForTab = t => t === 'css' ? 'css' : t === 'js' ? 'javascript' : 'markup';
  const noteForTab = t => isExternal
   ? '直接编辑外部网页 HTML/CSS/JS，右侧实时预览，完成后点击「下载此页 HTML」导出。'
   : t === 'css'
   ? '编写自定义 CSS（如微调字体、伪元素、自定义动画），保存后与可视化编辑无缝共存并同步导出。'
   : t === 'js'
   ? '编写自定义 JS 脚本（如交互逻辑、数据请求），保存后随站点一起导出运行。'
   : '实时查看并可手动精修当前页生成的完整离线 HTML，点击「下载此页 HTML」即可带走单页源码。';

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
   const docHtml = isExternal ? state.html : (state.tab === 'html' && state.htmlDirty ? state.html : buildCurrentPageHtmlPreview(state.css, state.js));
   frame.srcdoc = docHtml;
   statusEl.textContent = '已同步 · ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
  }

  function queueRefresh() {
   clearTimeout(timer);
   statusEl.textContent = '更新中…';
   timer = setTimeout(refreshPreview, 320);
  }

  function switchTab(next) {
   state[state.tab] = input.value;
   if (!isExternal && state.tab !== 'html' && !state.htmlDirty) {
    state.html = buildCurrentPageHtmlPreview(state.css, state.js);
   }
   state.tab = next;
   if (!isExternal && next === 'html' && !state.htmlDirty) {
    state.html = buildCurrentPageHtmlPreview(state.css, state.js);
   }
   for (const b of shell.querySelectorAll('[data-cw-tab]')) {
    b.setAttribute('aria-selected', String(b.dataset.cwTab === next));
   }
   input.value = state[next] || '';
   if (!isExternal && next === 'css' && !input.value) input.placeholder = '/* 在这里编写自定义 CSS 覆盖规则，例如：*/\nbody { scroll-behavior: smooth; }';
   else if (!isExternal && next === 'js' && !input.value) input.placeholder = '// 在这里编写站点交互脚本（DOMContentLoaded 后自动执行）';
   else input.placeholder = '';
   noteEl.textContent = noteForTab(next);
   syncVisual();
   refreshPreview();
  }

  input.addEventListener('input', () => {
   state[state.tab] = input.value;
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

  shell.addEventListener('click', e => {
   const tabBtn = e.target.closest('[data-cw-tab]');
   if (tabBtn) { switchTab(tabBtn.dataset.cwTab); return; }
   const devBtn = e.target.closest('[data-cw-dev]');
   if (devBtn) {
    state.previewDevice = devBtn.dataset.cwDev;
    frame.classList.toggle('mobile', state.previewDevice === 'mobile');
    for (const b of shell.querySelectorAll('[data-cw-dev]')) b.setAttribute('aria-pressed', String(b === devBtn));
    return;
   }
   if (e.target.closest('[data-cw-copy]')) {
    navigator.clipboard?.writeText(input.value).then(() => notice('已复制当前标签代码到剪贴板')).catch(() => notice('复制失败，请手动 Ctrl+C'));
    return;
   }
   if (e.target.closest('[data-cw-download]')) {
    state[state.tab] = input.value;
    const outHtml = isExternal ? state.html : (state.htmlDirty ? state.html : buildCurrentPageHtmlPreview(state.css, state.js));
    download(new Blob([outHtml], { type: 'text/html;charset=utf-8' }), state.filename.endsWith('.html') ? state.filename : state.filename + '.html');
    notice('已导出 HTML 源码文件：' + state.filename);
    return;
   }
   if (e.target.closest('[data-cw-apply]') && !isExternal) {
    state[state.tab] = input.value;
    const baseHead = stripOverrideStyle(doc.customCode?.head || '');
    const baseBody = stripOverrideScript(doc.customCode?.body || '');
    const nextHead = [baseHead, state.css.trim() ? '<style data-wc-code-override>\n' + state.css.trim() + '\n</style>' : ''].filter(Boolean).join('\n');
    const nextBody = [baseBody, state.js.trim() ? '<script data-wc-code-override>\n' + state.js.trim() + '\n<\/script>' : ''].filter(Boolean).join('\n');
    change(() => {
     if (!nextHead && !nextBody) delete doc.customCode;
     else doc.customCode = { head: nextHead, body: nextBody };
    });
    notice('已保存自定义 CSS / JS 到站点，预览与导出将自动生效');
    modal.close();
   }
  });

  switchTab(state.tab);
 }

 globalThis.openCodeWorkbench = openCodeWorkbench;
})();
