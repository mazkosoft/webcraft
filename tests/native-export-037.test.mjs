import test from 'node:test';import assert from 'node:assert/strict';
import {compileNativePage,nativePatchPlan,planStaticAppearance} from '../src/native-export.js';
import {gradientPaint} from '../src/gradient-data.js';

// Minimal DOM contract for unit testing the compiler without assuming Chromium
// is available in CI. Browser integration is exercised by e2e-export-037.mjs.
class MockStyle{
 constructor(){this.map=new Map();}
 setProperty(k,v,priority){this.map.set(k,`${v}${priority?' !important':''}`);}
 render(){return this.map.size?' style="'+[...this.map].map(([k,v])=>`${k}: ${v};`).join(' ')+'"':'';}
}
class MockNode{
 constructor(tag,attributes={},text=''){this.localName=tag;this.namespaceURI='http://www.w3.org/1999/xhtml';this.attrs={...attributes};this._text=text;this.children=[];this.style=new MockStyle();this.childNodes=[];}
 get textContent(){return this.childNodes.length?this.childNodes[0].nodeValue:this._text;}
 set textContent(value){this._text=value;this.childNodes=[{nodeType:3,nodeValue:value,parentElement:this}];}
 get outerHTML(){return `<${this.localName}`+Object.entries(this.attrs).map(([k,v])=>` ${k}="${v}"`).join('')+this.style.render()+`>${this.textContent}</${this.localName}>`;}
 setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}remove(){}
}
class MockParser{
 parseFromString(html){
  const [,id,text]=/<h1 id="([^"]+)">([^<]+)<\/h1>/.exec(html)||[];
  if(!id)throw Error('test fixture missing h1');
  const h1=new MockNode('h1',{id},text),scripts=[],styles=[];
  h1.textContent=text;
  const body={append(...items){scripts.push(...items);}};
  const head={append(...items){styles.push(...items);}};
  return {
   body,head,documentElement:{getAttribute(k){return k==='data-studio-source'?'abc':null;},get outerHTML(){return `<html><head>${styles.map(el=>el.outerHTML).join('')}</head><body>${h1.outerHTML}${scripts.map(s=>s.outerHTML).join('')}</body></html>`;}},
   querySelectorAll(q){if(q==='script[data-studio-project-patches],script[data-studio-export-runtime]')return [];
    if(q==='#'+id)return [h1];return [];},
   createElement(tag){return new MockNode(tag);},
  };
 }
}
test('simple text and CSS changes bake into HTML rather than depending on scripts',()=>{
 const saved=globalThis.DOMParser;globalThis.DOMParser=MockParser;
 try{
  const result=compileNativePage('<!doctype html><html><body><h1 id="title">OLD TEXT</h1></body></html>',
   {'#title':{text:'NEW TEXT',css:{color:'#ff0000'}}},{strict:true});
  assert.ok(result.html.includes('>NEW TEXT</h1>'));
  assert.ok(result.html.includes('color: #ff0000 !important'));
  assert.equal(result.warnings.length,0);
  assert.equal(result.html.includes('data-studio-export-runtime'),false);
 }finally{if(saved===undefined)delete globalThis.DOMParser;else globalThis.DOMParser=saved;}
});
test('complex motion is reported and forbidden in strict static mode',()=>{
 const saved=globalThis.DOMParser;globalThis.DOMParser=MockParser;
 const html='<html><body><h1 id="title">OLD</h1></body></html>';
 try{
  assert.throws(()=>compileNativePage(html,{'#title':{motion:{trigger:'hover'}}},{strict:true}),/纯静态导出被阻止/);
  const p=compileNativePage(html,{'#title':{motion:{trigger:'hover'}}},{runtimeScript:()=>`window.advanced=true`});
  assert.equal(p.warnings.length,1);assert.equal(p.residuals['#title'].motion.trigger,'hover');
 }finally{if(saved===undefined)delete globalThis.DOMParser;else globalThis.DOMParser=saved;}
});
test('partially compiled design retains transform in runtime while baking opacity',()=>{
 const plan=nativePatchPlan({design:{opacity:.7,x:20,rotation:8,locked:false},css:{padding:'2rem'},variants:{mobile:{css:{padding:'1rem'}}}});
 assert.equal(plan.native.design.opacity,.7);
 assert.equal(plan.residual.design.x,20);
 assert.equal(plan.residual.design.rotation,8);
 assert.equal(plan.residual.variants.mobile.css.padding,'1rem');
 assert.equal(plan.residual.design.locked,undefined);
});

test('text-node canvas patches are compiled to real HTML text, not a deferred runtime',()=>{
 const saved=globalThis.DOMParser;globalThis.DOMParser=MockParser;
 try{
  const selector='@text/'+encodeURIComponent('#title')+'/0~abc';
  const result=compileNativePage('<html><body><h1 id="title">Before</h1></body></html>',
   {[selector]:{text:'After',binding:{tag:'#text',namespace:'http://www.w3.org/1999/xhtml'}}},{strict:true});
  assert.match(result.html,/>After<\/h1>/);
  assert.equal(result.warnings.length,0);
  assert.equal(result.residuals[selector],undefined);
 }finally{if(saved===undefined)delete globalThis.DOMParser;else globalThis.DOMParser=saved;}
});
test('static interactive states override edited inline colors and emit a real hover selector',()=>{
 const saved=globalThis.DOMParser;globalThis.DOMParser=MockParser;
 try{
  const result=compileNativePage('<html><body><h1 id="title">Home</h1></body></html>',
   {'#title':{color:'#ffffff',states:{hover:{color:'#000000','background-color':'#ffffff'}}}},{strict:true});
  assert.match(result.html,/color: #ffffff;/);
  assert.doesNotMatch(result.html,/color: #ffffff !important/);
  assert.match(result.html,/:hover/);
  assert.match(result.html,/color:#000000 !important/);
  assert.ok(result.applied.some(x=>x.includes('状态样式')));
 }finally{if(saved===undefined)delete globalThis.DOMParser;else globalThis.DOMParser=saved;}
});
test('compiled fixed size matches runtime constraints, but unsafe z and hidden-false stay reversible',()=>{
 const plan=nativePatchPlan({design:{width:200,height:110,z:12,hidden:false}});
 assert.deepEqual(plan.native.design,{width:200,height:110});
 assert.deepEqual(plan.residual.design,{z:12,hidden:false});
 const saved=globalThis.DOMParser;globalThis.DOMParser=MockParser;
 try{
  const result=compileNativePage('<html><body><h1 id="title">Home</h1></body></html>',
   {'#title':{design:{width:200,height:110}}},{strict:true});
  assert.match(result.html,/width: 200px !important/);
  assert.match(result.html,/min-width: 0px !important/);
  assert.match(result.html,/max-height: none !important/);
  assert.match(result.html,/flex-shrink: 0 !important/);
 }finally{if(saved===undefined)delete globalThis.DOMParser;else globalThis.DOMParser=saved;}
});

test('native decorations compile to scoped CSS without the editor runtime',()=>{
 const saved=globalThis.DOMParser;globalThis.DOMParser=MockParser;
 try{
  const html='<html><body><h1 id="title">Home</h1></body></html>';
  const result=compileNativePage(html,{'#title':{appearance:{before:{name:'Highlight',css:{content:'""',position:'absolute',width:'100%','background-color':'rgba(255,255,255,.2)'}},after:{css:{opacity:'.5'},hidden:true}}}},{strict:true});
  assert.equal(result.warnings.length,0);
  assert.deepEqual(result.residuals,{});
  assert.match(result.html,/data-webcraft-native-decoration="decoration-1"/);
  assert.match(result.html,/::before\{content:"" !important;position:absolute !important;width:100% !important;/);
  assert.match(result.html,/::after\{opacity:\.5 !important;display:none !important;/);
  assert.doesNotMatch(result.html,/data-studio-export-runtime/);
  assert.throws(()=>compileNativePage(html,{'#title':{appearance:{before:{css:{opacity:'.3'}}},variants:{mobile:{appearance:{before:null}}}}},{strict:true}),/appearance/);
 }finally{if(saved===undefined)delete globalThis.DOMParser;else globalThis.DOMParser=saved;}
});
test('unsupported and unsafe decoration data never receives partial static CSS',()=>{
 assert.equal(planStaticAppearance({before:{css:{opacity:'.4'},gradient:{}}}),null);
 assert.equal(planStaticAppearance({before:{css:{opacity:'.4'}}},{mobile:{appearance:{before:null}}}),null);
 for(const css of [{behavior:'url(x)'},{content:'"</style>"'},{opacity:'0.3 !important'},{opacity:''},{'background-image':'url(javascript:x)'}]){
  assert.equal(planStaticAppearance({before:{css}}),null);
 }
 assert.deepEqual(planStaticAppearance({before:null,after:{name:'Metadata only'}}),[]);
 assert.deepEqual(planStaticAppearance({before:{gradient:null,css:{'background-color':'#f04466','background-image':'none'}}}),[{part:'before',css:'background-color:#f04466 !important;background-image:none !important;'}]);
});

test('size-independent decoration gradients compile to native CSS and diagonal geometry remains residual',()=>{
 const g={type:'radial',start:{x:.1,y:.2},end:{x:.9,y:.8},cx:.4,cy:.3,radius:.65,stops:[{position:0,color:'#ff0000',opacity:1,midpoint:.3},{position:1,color:'#0000ff',opacity:0}],opacityStops:[{position:0,opacity:.8},{position:1,opacity:.1}]};
 for(const gradient of [g,{...g,type:'linear',start:{x:.1,y:.5},end:{x:.9,y:.5}},{...g,type:'linear',start:{x:.5,y:.9},end:{x:.5,y:.1}}]){
  const paint=gradientPaint(gradient,200,100);for(const [w,h] of [[48,900],[1200,40],[300,300]])assert.equal(gradientPaint(gradient,w,h),paint);
  assert.deepEqual(planStaticAppearance({before:{css:{'background-image':'none'},gradient}}),[{part:'before',css:'background-image:'+paint+' !important;'}]);
 }
 assert.equal(planStaticAppearance({after:{gradient:{...g,type:'linear'}}}),null);
 assert.equal(planStaticAppearance({after:{gradient:{...g,type:'linear',end:g.start}}}),null);
 assert.equal(planStaticAppearance({before:{css:{content:'"test/*"'}}}),null);
});
