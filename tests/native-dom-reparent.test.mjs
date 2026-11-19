import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDOMDestinations,stageNativeDOMReparent} from '../src/native-dom-reparent.js';

const a='[data-studio-added="aaa"]',b='[data-studio-added="bbb"]',c='[data-studio-added="ccc"]';
const nodes=()=>[
 {key:a,tag:'section',parent:null,locked:false,name:'外层'},
 {key:b,tag:'section',parent:a,locked:false,name:'目标'},
 {key:c,tag:'section',parent:b,locked:false,name:'内容'},
 {key:'#imported',tag:'main',parent:null,locked:false,name:'原页面'},
 {key:'#locked',tag:'div',parent:null,locked:true,name:'锁定'},
 {key:'#image',tag:'img',parent:null,locked:false,name:'图片'}
];
const project=()=>Object.fromEntries([a,b,c].map((key,i)=>[key,{
 element:{kind:'snapshot',id:['aaa','bbb','ccc'][i],snapshot:{tag:'section',attrs:{},styles:{},children:[]},
  ...(i?{parent:i===1?a:b}:{ }),x:0,y:0,w:600,h:160},
 css:{position:'relative',left:'auto',top:'auto',width:'100%',height:'auto'},
 design:{name:'可编辑布局容器',z:1000+i},variants:{mobile:{css:{'min-width':'0'}}}
}]));
test('flow snapshot can change real DOM parent with other CSS and breakpoints preserved',()=>{
 const before=project(),snapshot=structuredClone(before);
 const targets=nativeDOMDestinations(nodes(),before,[c]).map(x=>x.key);
 assert.ok(targets.includes(a));assert.ok(targets.includes('#imported'));assert.ok(targets.includes('body'));
 assert.ok(!targets.includes(c));assert.ok(!targets.includes(b));assert.ok(!targets.includes('#locked'));
 const next=stageNativeDOMReparent(before,nodes(),[c],a);
 assert.equal(next[c].element.parent,a);
 assert.deepEqual(next[c].css,before[c].css);
 assert.deepEqual(next[c].variants,before[c].variants);
 assert.deepEqual(before,snapshot);
 const root=stageNativeDOMReparent(next,[...nodes().map(n=>n.key===c?{...n,parent:a}:n)], [c],'body');
 assert.equal(root[c].element.parent,undefined);
 assert.equal(root[c].css.position,'relative');
});
test('ancestor cannot be moved inside its descendants or under locked containers',()=>{
 const before=project();
 assert.ok(!nativeDOMDestinations(nodes(),before,[a]).some(n=>[b,c].includes(n.key)));
 for(const dest of [a,b,c,'#locked','#image','#nonexistent'])
  assert.throws(()=>stageNativeDOMReparent(before,nodes(),[a],dest),undefined,String(dest));
 assert.deepEqual(before,project());
});
test('free positioned objects, locked layers and imported elements cannot be implicitly moved',()=>{
 const before=project();
 const free=structuredClone(before);free[c].css.position='absolute';
 assert.deepEqual(nativeDOMDestinations(nodes(),free,[c]),[]);
 const anchor=structuredClone(before);anchor[c].element.anchor={x:0,y:0};
 assert.deepEqual(nativeDOMDestinations(nodes(),anchor,[c]),[]);
 const scaled=structuredClone(before);scaled[c].design.rotation=20;
 assert.deepEqual(nativeDOMDestinations(nodes(),scaled,[c]),[]);
 const locked=nodes();locked.find(n=>n.key===c).locked=true;
 assert.deepEqual(nativeDOMDestinations(locked,before,[c]),[]);
 assert.deepEqual(nativeDOMDestinations(nodes(),before,['#imported']),[]);
 assert.deepEqual(nativeDOMDestinations(nodes(),before,[b,c]),[]);
});
test('malformed ancestor chains are rejected before producing a patch',()=>{
 const cyclic=nodes();cyclic.find(n=>n.key===a).parent=c;
 assert.deepEqual(nativeDOMDestinations(cyclic,project(),[c]),[]);
 const missing=nodes();missing.find(n=>n.key===b).parent='#missing';
 assert.deepEqual(nativeDOMDestinations(missing,project(),[c]),[]);
});

test('locked ancestors prevent moving descendants into or out of protected subtrees',()=>{
 const before=project();
 const lockedSource=nodes();lockedSource.find(n=>n.key===b).locked=true;
 assert.deepEqual(nativeDOMDestinations(lockedSource,before,[c]),[]);
 assert.throws(()=>stageNativeDOMReparent(before,lockedSource,[c],a));
 const lockedTarget=nodes();lockedTarget.find(n=>n.key===a).locked=true;
 const targets=nativeDOMDestinations(lockedTarget,before,[c]);
 assert.ok(!targets.some(n=>n.key===b||n.key===a));
 assert.throws(()=>stageNativeDOMReparent(before,lockedTarget,[c],a));
 assert.deepEqual(before,project());
});
test('imported stable image and text nodes can move between safe flow containers without copying imported markup',()=>{
 const nodes=[
  {key:'#site',tag:'main',parent:null,locked:false,name:'Site',position:'static'},
  {key:'#left',tag:'div',parent:'#site',locked:false,name:'Left',position:'static'},
  {key:'#right',tag:'div',parent:'#site',locked:false,name:'Right',position:'relative'},
  {key:'#photo',tag:'img',parent:'#left',locked:false,name:'Photo',position:'static',transform:'none'},
  {key:'[data-studio-node="sabc-1"]',tag:'p',parent:'#left',locked:false,name:'Copy',position:'static',transform:'none'}
 ];
 const original={'#photo':{css:{width:'60%'}}},copy=structuredClone(original);
 const choice=nativeDOMDestinations(nodes,original,['#photo']);
 assert.ok(choice.some(n=>n.key==='#right'));
 assert.ok(choice.some(n=>n.key==='body'),'imported root move is supported by preview and export');
 const next=stageNativeDOMReparent(original,nodes,['#photo'],'#right');
 assert.deepEqual(next['#photo'].domParent,{parent:'#right'});
 assert.equal(next['#photo'].css.width,'60%');
 assert.deepEqual(original,copy);
 const text=stageNativeDOMReparent(original,nodes,['[data-studio-node="sabc-1"]'],'#right');
 assert.equal(text['[data-studio-node="sabc-1"]'].domParent.parent,'#right');
 const root=stageNativeDOMReparent(next,nodes.map(n=>n.key==='#photo'?{...n,parent:'#right'}:n),['#photo'],'body');
 assert.deepEqual(root['#photo'].domParent,{parent:'body'});
 assert.equal(root['#photo'].css.width,'60%');
 assert.equal(next['#photo'].domParent.parent,'#right');
 assert.deepEqual(original,copy);
});
test('imported positional selectors, absolute placement, transforms, smart objects and cyclic targets are rejected',()=>{
 const nodes=[
  {key:'#root',tag:'section',parent:null,locked:false,position:'static'},
  {key:'#left',tag:'section',parent:'#root',locked:false,position:'static'},
  {key:'#right',tag:'div',parent:'#root',locked:false,position:'static'},
  {key:'#image',tag:'img',parent:'#left',locked:false,position:'static'},
  {key:'html > body > div:nth-of-type(2)',tag:'img',parent:'#left',locked:false,position:'static'}
 ];
 assert.deepEqual(nativeDOMDestinations(nodes,{},['html > body > div:nth-of-type(2)']),[]);
 for(const change of [
  {position:'absolute'},{position:'fixed'},{transform:'matrix(1,0,0,1,4,5)'},
  {rotate:'20deg'},{scale:'1.2 1.2'},{translate:'4px 2px'},{smart:true},{locked:true}
 ]){
  const altered=nodes.map(n=>n.key==='#image'?{...n,...change}:n);
  assert.deepEqual(nativeDOMDestinations(altered,{},['#image']),[],JSON.stringify(change));
 }
 const locked=nodes.map(n=>n.key==='#left'?{...n,locked:true}:n);
 assert.deepEqual(nativeDOMDestinations(locked,{},['#image']),[]);
 const cycle=nodes.map(n=>n.key==='#root'?{...n,parent:'#image'}:n);
 assert.deepEqual(nativeDOMDestinations(cycle,{},['#image']),[]);
});
