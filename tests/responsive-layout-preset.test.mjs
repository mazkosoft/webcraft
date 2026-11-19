import test from 'node:test';
import assert from 'node:assert/strict';
import {stageMobileSingleColumn} from '../src/responsive-layout-preset.js';

test('mobile Flex stack is an independent reversible override without base mutation',()=>{
 const original={css:{display:'flex','flex-direction':'row',gap:'24px'},
  variants:{mobile:{css:{gap:'8px'},design:{hidden:false}},
   tablet:{css:{'flex-direction':'row-reverse'}}},design:{z:9}};
 const before=structuredClone(original);
 const next=stageMobileSingleColumn(original,'row');
 assert.deepEqual(original,before);
 assert.equal(next.css['flex-direction'],'row');
 assert.equal(next.variants.mobile.css['flex-direction'],'column');
 assert.equal(next.variants.mobile.css.gap,'8px');
 assert.deepEqual(next.variants.tablet,before.variants.tablet);
 assert.deepEqual(next.variants.mobile.design,{hidden:false});
 assert.notStrictEqual(next,original);
});

test('mobile Grid preset creates one track and preserves existing unrelated mobile CSS',()=>{
 const original={css:{display:'grid','grid-template-columns':'repeat(3, minmax(0,1fr))'},
  variants:{mobile:{css:{color:'blue','row-gap':'10px'}}}};
 const next=stageMobileSingleColumn(original,'grid');
 assert.equal(next.css['grid-template-columns'],original.css['grid-template-columns']);
 assert.equal(next.variants.mobile.css['grid-template-columns'],'minmax(0, 1fr)');
 assert.equal(next.variants.mobile.css.color,'blue');
 assert.equal(next.variants.mobile.css['row-gap'],'10px');
});

test('unknown layout modes and locked edits fail before any project mutation',()=>{
 for(const mode of ['column','flow',null,undefined,'ruby']){
  assert.throws(()=>stageMobileSingleColumn({css:{}},mode),/Flex|Grid/);
 }
 const locked={design:{locked:true},variants:{}};
 assert.throws(()=>stageMobileSingleColumn(locked,'row'),/锁定/);
 assert.deepEqual(locked,{design:{locked:true},variants:{}});
 assert.throws(()=>stageMobileSingleColumn(null,'grid'),/容器/);
});
