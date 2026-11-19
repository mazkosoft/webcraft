import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeBreakpointEdit,effectivePatch} from '../src/document-model.js';

const base=()=>({
 parent:{css:{display:'grid','grid-template-columns':'minmax(12rem, 2fr) minmax(30%, 1fr)'},
  variants:{mobile:{css:{'grid-template-columns':'minmax(0, 1fr)'}}},
  element:{kind:'snapshot',id:'parent',snapshot:{tag:'section',attrs:{},styles:{},children:[]}},
  design:{name:'Layout'}},
 child:{css:{'min-width':'0',padding:'8px'},element:{kind:'snapshot',id:'child',
  snapshot:{tag:'section',attrs:{},styles:{},children:[]}},design:{name:'Child'}}
});

test('tablet-only edited Grid track creates one variant, not empty unrelated variants',()=>{
 const original=base(),before=structuredClone(original);
 const next=structuredClone(original);
 next.parent=effectivePatch(original.parent,800);
 next.parent.css['grid-template-columns']='repeat(2, minmax(8rem, 1fr))';
 next.child=effectivePatch(original.child,800);
 const result=mergeBreakpointEdit(original,next,800,true);
 assert.equal(result.parent.variants.tablet.css['grid-template-columns'],'repeat(2, minmax(8rem, 1fr))');
 assert.deepEqual(result.parent.variants.mobile,before.parent.variants.mobile);
 assert.equal(result.parent.css['grid-template-columns'],before.parent.css['grid-template-columns']);
 assert.equal(result.child.variants,undefined,'unchanged nested child must not acquire empty tablet variant');
 assert.deepEqual(original,before,'scoped merge must not mutate the original');
 assert.equal(effectivePatch(result.parent,375).css['grid-template-columns'],'minmax(0, 1fr)');
 assert.equal(effectivePatch(result.parent,800).css['grid-template-columns'],'repeat(2, minmax(8rem, 1fr))');
 assert.equal(effectivePatch(result.parent,1440).css['grid-template-columns'],before.parent.css['grid-template-columns']);
});

test('scoped no-op does not create empty variants or change unrelated breakpoint records',()=>{
 const original=base();
 const next=Object.fromEntries(Object.entries(original).map(([k,v])=>[k,effectivePatch(v,800)]));
 const result=mergeBreakpointEdit(original,next,800,true);
 assert.equal(result.parent.variants.tablet,undefined);
 assert.equal(result.child.variants,undefined);
 assert.deepEqual(result.parent.variants.mobile,original.parent.variants.mobile);
});

test('no-op cleanup does not delete existing meaningful responsive CSS or tablet attributes',()=>{
 const original=base();
 original.child.variants={tablet:{css:{padding:'10px'},attributes:{title:'small'}}};
 const next=Object.fromEntries(Object.entries(original).map(([k,v])=>[k,effectivePatch(v,800)]));
 const result=mergeBreakpointEdit(original,next,800,true);
 assert.equal(result.child.variants.tablet.css.padding,'10px');
 assert.equal(result.child.variants.tablet.attributes.title,'small');
 assert.equal(result.child.variants.mobile,undefined);
});
