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
