import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('before/after preview is transient, gated by a live canvas, and restores real patches',()=>{
 const ui=code('source-ui.js'),canvas=code('dom-workspace.js');
 assert.match(ui,/id="source-compare"/);
 assert.match(ui,/pointerdown/);assert.match(ui,/pointercancel/);assert.match(ui,/lostpointercapture/);
 assert.match(canvas,/compareOriginal\(active\)/);
 assert.match(canvas,/patches:\{\},compiled:true/);
 assert.match(canvas,/sendPatches\(getProject\(\)\.patches\[page\]\|\|\{\}\)/);
 assert.match(canvas,/if\(active&&\(adjusting\|\|transforming\|\|sharedStyles\.pending\)\)return false/);
});

test('only one viewport control and the edit range is visible',()=>{
 const ui=code('source-ui.js'),viewport=code('viewport.js');
 assert.doesNotMatch(ui,/id="source-width"/);
 assert.match(viewport,/id="canvas-scope-status"/);
 assert.match(viewport,/describeViewportScope/);
});

test('source and legacy editor publish selection using one shared protocol',()=>{
 assert.match(code('app.js'),/designSession\.publish/);
 assert.match(code('dom-workspace.js'),/function publishCurrentTarget/);
 assert.match(code('source-ui.js'),/designSession\.subscribe/);
});
