import test from 'node:test';
import assert from 'node:assert/strict';
import {nativePatchDependencyOrder} from '../src/native-export.js';

test('static compiler orders a newer HTML parent before an older nested source container',()=>{
 const older='[data-studio-added="older"]',middle='[data-studio-added="middle"]',newer='[data-studio-added="newer"]';
 const patches={
  [older]:{element:{kind:'snapshot',parent:newer}},
  [middle]:{element:{kind:'snapshot',parent:older}},
  [newer]:{element:{kind:'snapshot'}},
  '#heading':{css:{color:'blue'}}
 };
 assert.deepEqual(nativePatchDependencyOrder(patches).map(([key])=>key),[newer,older,middle,'#heading']);
 assert.deepEqual(Object.keys(patches),[older,middle,newer,'#heading']);
});
test('strict compiler rejects cycle instead of generating orphaned or partial DOM',()=>{
 assert.throws(()=>nativePatchDependencyOrder({a:{element:{parent:'b'}},b:{element:{parent:'a'}}}),/循环/);
 assert.deepEqual(nativePatchDependencyOrder({x:{css:{color:'red'}},y:{css:{color:'blue'}}}).map(([key])=>key),['x','y']);
});
test('local descendant overrides wait for their owning native snapshot even when patch order changes',()=>{
 const root='[data-studio-added="5043c26a-9c40-431f-94c3-999e60286e2f"]',child=root+' > section:nth-of-type(1)';
 const patches={[child]:{design:{x:24}},[root]:{element:{kind:'snapshot'}}};
 assert.deepEqual(nativePatchDependencyOrder(patches).map(([key])=>key),[root,child]);
});
