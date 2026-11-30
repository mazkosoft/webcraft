import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutGapHandles} from '../src/layout-gap-geometry.js';
test('两行三列网格能识别多个真实邻接间距',()=>{
 const boxes=[];for(let row=0;row<2;row++)for(let col=0;col<3;col++)boxes.push({x:col*110,y:row*65,w:100,h:55});
 const handles=layoutGapHandles(boxes);
 assert.ok(handles.filter(h=>h.axis==='x').length>=2);
 assert.ok(handles.filter(h=>h.axis==='y').length>=2);
 assert.ok(handles.every(h=>Number.isFinite(h.x)&&Number.isFinite(h.y)));
});
test('相互重叠、不规则及自由浮动误差不产生无效把手',()=>{
 assert.deepEqual(layoutGapHandles([{x:0,y:0,w:30,h:30},{x:0,y:0,w:30,h:30}]),[]);
 assert.deepEqual(layoutGapHandles([{x:0,y:0,w:0,h:30},{x:90,y:0,w:30,h:30}]),[]);
 assert.deepEqual(layoutGapHandles([null,{x:0,y:0,w:20,h:20}]),[]);
});
test('复杂页面限制把手数量并合并重复中心点',()=>{
 const blocks=Array.from({length:100},(_,i)=>({x:i%10*45,y:Math.floor(i/10)*45,w:40,h:40}));
 const handles=layoutGapHandles(blocks,{max:8});
 assert.equal(handles.length,8);
});

test('CSS gap handles reject visual spacing caused by margins or distributed alignment',()=>{
 const boxes=[{x:0,y:0,w:80,h:40},{x:120,y:0,w:80,h:40}];
 assert.equal(layoutGapHandles(boxes,{expectedGaps:{x:0,y:0}}).length,0);
 assert.equal(layoutGapHandles(boxes,{expectedGaps:{x:20,y:0}}).length,0);
 const exact=layoutGapHandles(boxes,{expectedGaps:{x:40,y:0}});
 assert.equal(exact.length,1);
 assert.equal(exact[0].axis,'x');
 assert.equal(exact[0].gap,40);
});
test('inherited CSS gap can be edited only where the measured adjacency agrees',()=>{
 const boxes=[{x:0,y:0,w:100,h:50},{x:116,y:0,w:100,h:50}];
 assert.equal(layoutGapHandles(boxes,{expectedGaps:{x:16,y:0}}).length,1);
 assert.equal(layoutGapHandles(boxes,{expectedGaps:{x:12,y:0}}).length,0);
 assert.equal(layoutGapHandles(boxes).length,1,'existing geometry-only consumers still work');
});
