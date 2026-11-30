import test from 'node:test';
import assert from 'node:assert/strict';
import {planLayoutDrop,applyDOMOrder} from '../src/layout-structure.js';
import {stageNativeDOMReparent} from '../src/native-dom-reparent.js';

const child=(key,x,y=0,extra={})=>({key,rect:{x,y,w:40,h:30},...extra});
const destination=(children,extra={})=>({key:'#target',name:'容器',display:'flex',direction:'row',children,...extra});
const plan=(target,point={x:100,y:15},extra={})=>planLayoutDrop({source:'#a',sourceParent:'#target',target,point,...extra});
test('DOM insertion uses actual slots and accounts for reversed Flex axes',()=>{
 const children=[child('#a',0),child('#b',50),child('#c',100)];
 assert.deepEqual(plan(destination(children),{x:123,y:15}).order,['#b','#c','#a']);
 const reverse=[child('#a',100),child('#b',50),child('#c',0)];
 assert.deepEqual(plan(destination(reverse,{direction:'row-reverse'}),{x:1,y:15}).order,['#b','#c','#a']);
 assert.equal(plan(destination(children),{x:51,y:15}).noop,true);
});
test('wrapped rows and automatic Grid choose the nearest visible row and slot',()=>{
 const children=[child('#a',0),child('#b',50),child('#c',0,45),child('#d',50,45)];
 assert.deepEqual(plan(destination(children,{display:'grid'}),{x:4,y:61}).order,['#b','#a','#c','#d']);
 assert.deepEqual(plan(destination(children),{x:87,y:61}).order,['#b','#c','#d','#a']);
});
test('unsafe layout and local-only structure changes give explicit rejection',()=>{
 const list=[child('#b',5)];
 for(const [target,extra,msg] of [[destination(list),{local:true},/所有宽度/],[destination([child('#b',5,0,{order:2})]),{},/order/],[destination([child('#b',5,0,{placed:true})],{display:'grid'}),{},/网格/],[destination(list,{display:'grid',dense:true}),{},/密集/],[destination(list,{locked:true}),{},/锁定/]]){
  const result=plan(target,{x:1,y:1},extra);assert.equal(result.ok,false);assert.match(result.reason,msg);
 }
});
test('same and cross parent publish one immutable structure patch, preserving variants',()=>{
 const nodes=[{key:'#a',parent:'#left',tag:'div',position:'static'},{key:'#b',parent:'#target',tag:'span',position:'static'},{key:'#left',tag:'div',position:'relative'},{key:'#target',tag:'section',position:'relative'}];
 const original={'#a':{variants:{mobile:{css:{width:'80%'}}}}};
 const next=stageNativeDOMReparent(original,nodes,['#a'],'#target',{sourceParent:'#left',order:['#a','#b']});
 assert.deepEqual(next['#target'].domOrder,['#a','#b']);assert.deepEqual(next['#a'].domParent,{parent:'#target'});
 assert.deepEqual(next['#a'].variants,original['#a'].variants);assert.equal(original['#a'].domParent,undefined);
 assert.throws(()=>stageNativeDOMReparent(original,nodes,['#a'],'#target',{sourceParent:'#left',order:['#a','#left']}),/插入位置/);
});
test('DOM order changes only participating slots and keeps unrelated nodes in place',()=>{
 const a={},b={},script={},parent={childNodes:[a,script,b],insertBefore(node,anchor){const old=this.childNodes.indexOf(node);this.childNodes.splice(old,1);this.childNodes.splice(anchor?this.childNodes.indexOf(anchor):this.childNodes.length,0,node);}};
 applyDOMOrder(parent,[b,a]);assert.deepEqual(parent.childNodes,[b,script,a]);
 applyDOMOrder(parent,[a,b]);assert.deepEqual(parent.childNodes,[a,script,b]);
});

test('a free Frame entering its existing parent is an insertion, not a no-op',()=>{
 const empty=plan(destination([]),{x:10,y:10});assert.equal(empty.ok,true);assert.equal(empty.noop,false);assert.deepEqual(empty.order,['#a']);
 const withSibling=plan(destination([child('#b',50)]),{x:95,y:15});assert.equal(withSibling.noop,false);assert.deepEqual(withSibling.order,['#b','#a']);
 const full=Array.from({length:1000},(_,i)=>child('#item'+i,i*50));assert.equal(plan(destination(full),{x:5,y:15}).ok,false);
 const reorder=plan(destination([child('#a',0),...full.slice(1)]),{x:1,y:15});assert.equal(reorder.ok,true);
});
