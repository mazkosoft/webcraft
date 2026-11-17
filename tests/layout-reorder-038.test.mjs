import test from 'node:test';
import assert from 'node:assert/strict';
import {visualChildren,reorderCapability,planVisualReorder} from '../src/layout-reorder.js';
const children=[{key:'a',order:0},{key:'b',order:0},{key:'c',order:0}];

test('视觉顺序尊重 CSS order，同值按 DOM 源顺序',()=>{
 assert.deepEqual(visualChildren([{key:'a',order:2},{key:'b',order:0},{key:'c',order:2}]).map(c=>c.key),['b','a','c']);
 assert.deepEqual(visualChildren(children,'row-reverse').map(c=>c.key),['c','b','a']);
});
test('拖动子项生成一次可撤销的 order 更新计划，不修改原数据',()=>{
 const before=structuredClone(children),plan=planVisualReorder(children,'a','c','after');
 assert.deepEqual(plan.visual,['b','c','a']);
 assert.deepEqual(plan.orderByKey,{b:'0',c:'1',a:'2'});
 assert.deepEqual(children,before);
 assert.equal(planVisualReorder(children,'a','b','before'),null);
});
test('反向弹性布局转换 CSS order 时保持屏幕视觉顺序',()=>{
 const plan=planVisualReorder(children,'c','a','after','row-reverse');
 assert.deepEqual(plan.visual,['b','a','c']);
 assert.deepEqual(plan.orderByKey,{c:'0',a:'1',b:'2'});
});
test('对无效/模糊子项或非布局对象拒绝视觉排序',()=>{
 for(const state of [
  {mode:'flow',children},
  {mode:'row',children:[{key:'a'},{key:'a'}]},
  {mode:'grid',children:[{key:'a',explicitGridPlacement:true},{key:'b'}]},
  {mode:'row',children:[{key:'a',outOfFlow:true},{key:'b'}]},
  {mode:'row',children:[{key:'a',locked:true},{key:'b'}]},
  {mode:'row',children,shared:true},
  {mode:'row',children,truncated:true},
 ]){
  assert.equal(reorderCapability({enabled:true,...state}).ok,false);
 }
 assert.equal(reorderCapability({enabled:true,mode:'grid',children}).ok,true);
});
test('排序操作排除自身/不存在的目标并保护非法方向',()=>{
 assert.equal(planVisualReorder(children,'a','a'),null);
 assert.equal(planVisualReorder(children,'missing','b'),null);
 assert.throws(()=>planVisualReorder(children,'a','b','inside'),/排序方向/);
});

import {mergeBreakpointEdit,effectivePatch} from '../src/document-model.js';
test('响应式局部 CSS 排序只写入当前档，保留基础布局与桌面规则',()=>{
 const base={a:{css:{color:'red'}},b:{css:{color:'blue'}}};
 const edited=structuredClone(base);edited.a.css.order='1';edited.b.css.order='0';
 const result=mergeBreakpointEdit(base,edited,375,true);
 assert.equal(result.a.css.order,undefined);
 assert.equal(result.b.css.order,undefined);
 assert.equal(result.a.variants.mobile.css.order,'1');
 assert.equal(result.b.variants.mobile.css.order,'0');
 assert.equal(effectivePatch(result.a,1440).css.order,undefined);
 assert.equal(effectivePatch(result.a,375).css.order,'1');
});
