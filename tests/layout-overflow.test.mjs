import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutEdit,layoutProperties} from '../src/layout-model.js';
import {planResponsiveLayout,safeLayoutSnapshot} from '../src/native-responsive-layout.js';
import {mergeBreakpointEdit,effectivePatch} from '../src/document-model.js';

test('overflow editor preserves other styles without mutating the imported CSS',()=>{
 const before={'display':'grid','grid-template-columns':'minmax(12rem,2fr) 30%','overflow-x':'auto'};
 const first=layoutEdit(before,'overflow-x','hidden');
 const next=layoutEdit(first,'overflow-y','scroll');
 assert.equal(next['overflow-x'],'hidden');
 assert.equal(next['overflow-y'],'scroll');
 assert.equal(next['grid-template-columns'],before['grid-template-columns']);
 assert.deepEqual(before,{'display':'grid','grid-template-columns':'minmax(12rem,2fr) 30%','overflow-x':'auto'});
 assert.ok(layoutProperties.includes('overflow-x')&&layoutProperties.includes('overflow-y'));
});

test('unsafe and unknown overflow values cannot become CSS',()=>{
 for(const mode of ['auto!important','visible;display:none','url(https://x)','none',undefined,null,'scroll\ncolor:red'])
  assert.throws(()=>layoutEdit({display:'grid'},'overflow-x',mode),/溢出/);
 assert.throws(()=>layoutEdit({},'overflow', 'scroll'),/布局操作/);
 const css=globalThis.CSS;
 try{
  globalThis.CSS={supports:(_key,value)=>value!=='clip'};
  assert.throws(()=>layoutEdit({},'overflow-y','clip'),/不支持/);
 }finally{
  if(css===undefined)delete globalThis.CSS;else globalThis.CSS=css;
 }
});

test('mobile/tablet overflow variants retain desktop layout, original authored CSS and pure snapshot styles',()=>{
 const original={frame:{
  css:{display:'grid','grid-template-columns':'1fr 1fr','overflow-x':'auto','overflow-y':'hidden'},
  element:{kind:'snapshot',id:'frame',snapshot:{tag:'section',attrs:{},styles:{'overflow-x':'auto','overflow-y':'hidden'},children:[]}},
  design:{}
 }};
 const before=structuredClone(original);
 const mobile=structuredClone(original);
 mobile.frame=effectivePatch(original.frame,375);
 mobile.frame.css['overflow-x']='hidden';
 mobile.frame.css['overflow-y']='scroll';
 const result=mergeBreakpointEdit(original,mobile,375,true);
 assert.deepEqual(original,before);
 assert.equal(result.frame.css['overflow-x'],'auto');
 assert.equal(result.frame.css['overflow-y'],'hidden');
 assert.equal(result.frame.variants.mobile.css['overflow-x'],'hidden');
 assert.equal(result.frame.variants.mobile.css['overflow-y'],'scroll');
 assert.equal(effectivePatch(result.frame,1440).css['overflow-x'],'auto');
 assert.equal(effectivePatch(result.frame,375).css['overflow-y'],'scroll');
 assert.deepEqual(planResponsiveLayout(result.frame.variants)[0].declarations,
  [['overflow-x','hidden'],['overflow-y','scroll']]);
 assert.equal(safeLayoutSnapshot(result.frame.element.snapshot),true);
});
