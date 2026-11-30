import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutEdit,layoutDescription,layoutProperties,paddingLinkDefault,layoutSizeMode} from '../src/layout-model.js';
import {mergeBreakpointEdit,effectivePatch} from '../src/document-model.js';

test('layout modes express real flow and preserve unrelated appearance',()=>{
 const next=layoutEdit({color:'red',gap:'12px'},'mode','row');
 assert.deepEqual(next,{color:'red',gap:'12px',display:'flex','flex-direction':'row'});
 assert.equal(layoutEdit(next,'mode','grid').display,'grid');
 assert.equal(layoutEdit({display:'block'},'wrap',true)['flex-wrap'],'wrap');
 assert.equal(layoutEdit({display:'grid'},'columns',3)['grid-template-columns'],'repeat(3, minmax(0, 1fr))');
 assert.equal(layoutEdit({},'auto-columns',220)['grid-template-columns'],'repeat(auto-fit, minmax(min(100%, 220px), 1fr))');
});
test('sizes and independent row/column spacing validate without changing child transforms',()=>{
 assert.deepEqual(layoutEdit({},'width-mode','fill'),{width:'100%','box-sizing':'border-box'});
 assert.equal(layoutEdit({height:'100px'},'height-mode','content').height,'auto');
 assert.equal(layoutEdit({display:'block'},'column-gap',18)['column-gap'],'18px');
 assert.throws(()=>layoutEdit({},'columns',0));assert.throws(()=>layoutEdit({},'row-gap',-1));
 assert.throws(()=>layoutEdit({},'mode','evil'));assert.throws(()=>layoutEdit({},'auto-columns',NaN));
});
test('layout descriptions show modes, preserve unknown grid expressions',()=>{
 assert.equal(layoutDescription({display:'flex','flex-direction':'column'}).mode,'column');
 assert.equal(layoutDescription({display:'grid','grid-template-columns':'repeat(3, minmax(0, 1fr))'}).columns,3);
 assert.equal(layoutDescription({display:'grid','grid-template-columns':'180px 2fr auto'}).columns,3);
 assert.ok(layoutProperties.includes('flex-wrap'));assert.ok(!layoutProperties.includes('transform'));
});
test('responsive layout changes and removing overrides preserve the base and other breakpoints',()=>{
 const base={'#a':{css:{display:'flex','flex-direction':'row',gap:'24px'},variants:{tablet:{css:{gap:'16px'}}}}};
 const mobile={'#a':effectivePatch(base['#a'],390)};
 mobile['#a'].css=layoutEdit(mobile['#a'].css,'mode','column');
 const next=mergeBreakpointEdit(base,mobile,390,true);
 assert.equal(effectivePatch(next['#a'],1440).css['flex-direction'],'row');
 assert.equal(effectivePatch(next['#a'],390).css['flex-direction'],'column');
 assert.equal(effectivePatch(next['#a'],768).css.gap,'16px');
});

test('padding linkage distinguishes unequal non-pixel lengths and expressions',()=>{
 assert.equal(paddingLinkDefault({padding:'1rem 2rem 3rem 4rem'}),false);
 assert.equal(paddingLinkDefault({padding:'10% 20%'}),false);
 assert.equal(paddingLinkDefault({padding:'var(--top) var(--side)'}),false);
 assert.equal(paddingLinkDefault({padding:'1rem','padding-left':'2rem'}),false);
 assert.equal(paddingLinkDefault({padding:'1rem'}),true);
 assert.equal(paddingLinkDefault({padding:'calc(1rem + 4px)'}),true);
 assert.equal(paddingLinkDefault({padding:'8px 8.0px'}),true);
});

test('size mode is derived from explicit CSS, never inferred from measured width',()=>{
 assert.equal(layoutSizeMode({},'width'),null);
 assert.equal(layoutSizeMode({width:'640px'},'width'),'fixed');
 assert.equal(layoutSizeMode({width:'100%','max-width':'60rem'},'width'),'limit');
 assert.equal(layoutSizeMode({width:'100%','max-width':'none'},'width'),'fill');
 assert.equal(layoutSizeMode({width:'fit-content'},'width'),'fit');
 assert.equal(layoutSizeMode({height:'auto'},'height'),'content');
 assert.equal(layoutSizeMode({width:'60%'},'width'),null);
});

test('size constraints can restore native CSS keywords without fabricating zero or pixel values',()=>{
 assert.equal(layoutEdit({'max-width':'240px'},'size-constraint',{property:'max-width',value:'none'})['max-width'],'none');
 assert.equal(layoutEdit({width:'100%'},'size-constraint',{property:'width',value:'auto'}).width,'auto');
 assert.equal(layoutEdit({'min-height':'0px'},'size-constraint',{property:'min-height',value:'auto'})['min-height'],'auto');
 assert.equal(layoutEdit({},'size-constraint',{property:'width',value:'fit-content'}).width,'fit-content');
 assert.throws(()=>layoutEdit({},'size-constraint',{property:'max-width',value:'auto'}));
 assert.throws(()=>layoutEdit({},'size-constraint',{property:'width',value:'none'}));
});

test('selecting an existing layout mode preserves reverse and inline formatting',()=>{
 const reversed={display:'inline-flex','flex-direction':'row-reverse',gap:'1rem'};
 assert.deepEqual(layoutEdit(reversed,'mode','row'),reversed);
 assert.deepEqual(layoutEdit(reversed,'mode','column'),{...reversed,'flex-direction':'column'});
 assert.equal(layoutEdit(reversed,'mode','grid').display,'inline-grid');
 assert.equal(layoutEdit(reversed,'mode','flow').display,'inline-block');
 const grid={display:'inline-grid','grid-template-columns':'repeat(3, 1fr)'};
 assert.deepEqual(layoutEdit(grid,'mode','grid'),grid);
 assert.equal(layoutEdit({display:'inline-block'},'mode','row').display,'inline-flex');
});

test('physical alignment matrix follows reverse flex axes and reports the same visual position',()=>{
 for(const direction of ['row','row-reverse','column','column-reverse']){
  for(const wrap of ['nowrap','wrap-reverse']){
   const next=layoutEdit({display:'flex','flex-direction':direction,'flex-wrap':wrap},'alignment',{horizontal:'flex-start',vertical:'flex-end'});
   const result=layoutDescription(next);
   assert.equal(result.horizontal,'flex-start');assert.equal(result.vertical,'flex-end');
   assert.equal(next['flex-direction'],direction);assert.equal(next['flex-wrap'],wrap);
   if(direction==='row-reverse')assert.equal(next['justify-content'],'flex-end');
   if(direction==='column-reverse')assert.equal(next['justify-content'],'flex-start');
  }
 }
});
