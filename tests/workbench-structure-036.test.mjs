import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=(path)=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
test('workspace has one options bar, not a second five-step task navigation',()=>{
 const workflow=src('design-workflow.js');
 assert.match(workflow,/querySelector\('\.context-quickbar'\)/);
 assert.doesNotMatch(workflow,/<div class="design-steps"/);
 assert.doesNotMatch(workflow,/className='design-workflow'/);
 assert.match(workflow,/studio-command-trigger/);
 assert.match(workflow,/studio-focus-canvas/);
});
test('inspector is the only category owner, and interaction documents actual support boundaries',()=>{
 const panel=src('dom-workspace.js');
 assert.match(panel,/\['common','属性'/);
 assert.match(panel,/\['interaction','交互与动画'/);
 assert.match(panel,/已有网站的任意 JavaScript 不会被自动转换/);
 assert.match(src('design-workflow.css'),/\.inspector-category-tabs \{display:flex/);
});
