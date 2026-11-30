import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');

test('document, mode and contextual controls are distinct functional regions',()=>{
 const ui=source('source-ui.js');
 assert.match(ui,/<\/header>\s*<div class="source-controls studio-modebar">/);
 assert.match(source('context-properties.js'),/className='context-quickbar'/);
 assert.match(ui,/class="source-controls studio-modebar"/);
});


test('the file menu owns folder import and the document bar owns save/export',()=>{
 const ui=source('source-ui.js');
 assert.match(ui,/fileMenu\.querySelector\('\.ws-window-list'\)\.insertBefore\(\$\('#source-new'\)/);
 assert.doesNotMatch(ui,/source-open-menu/);
 assert.match(ui,/id="source-save"/);
 assert.match(ui,/id="source-export"/);
});

test('preview is an explicit mode without implicit activation of user scripts',()=>{
 const ui=source('source-ui.js');
 assert.match(ui,/source-preview-mode/);
 assert.match(ui,/source-select-mode'\)\.dispatchEvent/);
 assert.match(ui,/project\.runScripts\?'测试网页交互/);
 const canvas=source('dom-workspace.js');
 assert.match(canvas,/if\(action==='tool'\)/);
 assert.match(canvas,/mode\.dispatchEvent\(new Event\('change'/);
});

test('document badge and selected object feedback use the shared target model',()=>{
 const ui=source('source-ui.js'),dom=source('dom-workspace.js');
 assert.match(ui,/describeDocumentStatus/);
 assert.match(ui,/source-save-state/);
 assert.match(dom,/describeDesignerScope/);
 assert.match(dom,/inspector-scope-feedback/);
 assert.doesNotMatch(ui,/data-inspector-tool="(?:text|rect)"/);
 assert.match(dom,/data-quick-add="text"/);
 assert.match(dom,/data-quick-add="rect"/);
});

test('release version comes from runtime, not a stale hardcoded version',()=>{
 const ui=source('source-ui.js');
 assert.match(ui,/home-logo[\s\S]*?<strong>Webcraft<\/strong>/);
 assert.match(ui,/workbench-version">\$\{runtimeVersion\}/);
 assert.doesNotMatch(ui,/0\.40 · 设计工作区/);
});
