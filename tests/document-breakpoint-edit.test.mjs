import test from 'node:test';
import assert from 'node:assert/strict';
import {effectivePatch,mergeBreakpointEdit,mergeEditedCSS} from '../src/document-model.js';

test('creating an unrelated object on mobile does not copy effective overrides into the desktop document',()=>{
 const base={region:{css:{display:'grid','grid-template-columns':'minmax(0, 1.2fr) minmax(0, .8fr)'},design:{name:'内容区'},variants:{
  mobile:{css:{'grid-template-columns':'minmax(0, 1fr)','row-gap':'16px'},design:{width:380},attributes:{title:'手机版'}}
 }}};
 const canvas={region:effectivePatch(base.region,390),added:{element:{kind:'snapshot',id:'new'},css:{position:'relative'}}};
 const committed=mergeBreakpointEdit(base,canvas,390,false,{effective:true});
 assert.deepEqual(committed.region,base.region);
 assert.deepEqual(committed.added,canvas.added);
});
test('global edits at a local viewport keep intentional edits while restoring untouched local overrides',()=>{
 const base={card:{css:{padding:'20px',display:'grid'},element:{shape:{radii:[1,2]}},variants:{mobile:{
  css:{padding:'12px',display:'block'},shape:{radii:[4,5]},properties:{color:'#fff'}
 }}}};
 const effective=effectivePatch(base.card,390);effective.css.padding='18px';effective.element.shape.corner='cut';
 const next=mergeBreakpointEdit(base,{card:effective},390,false,{effective:true});
 const {css,element,color}=next.card;
 assert.deepEqual(css,{padding:'18px',display:'grid'});
 assert.deepEqual(element.shape,{radii:[1,2],corner:'cut'});
 assert.equal(color,undefined);assert.deepEqual(next.card.variants,base.card.variants);
 assert.deepEqual(mergeBreakpointEdit(base,{card:effective},390,false).card.css,effective.css);
});

test('host inspector writes only changed CSS slots across breakpoint scopes',()=>{
 const original={width:'100%','grid-template-columns':'repeat(3, 1fr)'};
 const visible={...original,'grid-template-columns':'1fr','row-gap':'10px'};
 assert.deepEqual(mergeEditedCSS(original,visible,{...visible,width:'fit-content'}),{...original,width:'fit-content'});
 assert.deepEqual(mergeEditedCSS(original,visible,{width:'100%','row-gap':'10px'}),{width:'100%'});
});
test('local CSS editing does not clear a different object’s mobile variant',()=>{
 const base={header:{css:{color:'blue'},variants:{mobile:{css:{color:'red'}}}},target:{css:{width:'10px'}}};
 const next={...base,target:{css:{width:'20px'}}};
 assert.deepEqual(mergeBreakpointEdit(base,next,390,true).header,base.header);
});
