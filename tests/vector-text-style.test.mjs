import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeVector,defaultGradient} from '../src/drawing.js';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {vectorStyleForText,applyVectorStyleToText} from '../src/vector-text-style.js';

const source=()=>{
 const vector=shapeVector('rect'),path=vector.paths[0];
 path.gradient=defaultGradient();path.strokeWidth=3;path.stroke='#aabbcc';
 path.fill='#335577';path.opacity=.9;path.fillOpacity=1;path.strokeOpacity=1;
 return {element:{kind:'vector',id:'vector-a',x:50,y:70,w:200,h:160,vector},
  design:{x:50,y:70,opacity:.7},
  css:{filter:'drop-shadow(0 8px 24px rgba(0,0,0,0.2))','mix-blend-mode':'multiply',
   width:'200px',height:'160px','font-size':'90px'}};
};
const target=()=>({element:{kind:'text',id:'text-a',text:'可编辑文字',x:9,y:11,w:380,h:130},
 css:{'font-size':'36px','font-family':'Arial',width:'380px','line-height':'1.4',color:'#000000'},
 design:{name:'Primary title',x:9,y:11,rotation:15}});

test('gradient vector-to-text converts to editable CSS text gradient and solid stroke without font or geometry changes',()=>{
 const orig=source(),a=structuredClone(orig),t=target(),before=structuredClone(t),clip=captureLayerStyle(orig);
 const converted=vectorStyleForText(clip,{width:380,height:130});
 assert.ok(converted.css['background-image'].startsWith('linear-gradient('));
 assert.equal(converted.css['background-clip'],'text');
 assert.equal(converted.css['-webkit-background-clip'],'text');
 assert.equal(converted.css['-webkit-text-fill-color'],'transparent');
 assert.equal(converted.css['-webkit-text-stroke'],'3px #aabbcc');
 assert.equal(converted.css.color,'transparent');
 assert.equal(converted.css.filter,'drop-shadow(0 8px 24px rgba(0,0,0,0.2))');
 assert.equal(converted.css['font-size'],undefined);
 assert.equal(converted.css.width,undefined);
 assert.equal(converted.opacity,.63);
 const result=applyVectorStyleToText(t,clip,{width:380,height:130});
 assert.deepEqual(result.element,before.element);
 assert.equal(result.css.width,'380px');
 assert.equal(result.css['font-family'],'Arial');
 assert.equal(result.css['font-size'],'36px');
 assert.equal(result.css['line-height'],'1.4');
 assert.equal(result.design.rotation,15);
 assert.equal(result.design.opacity,.63);
 assert.deepEqual(t,before);
 assert.deepEqual(orig,a);
 // Converted text styles can be copied again without losing browser text-clip.
 const reclip=captureLayerStyle(result);
 const again=applyLayerStyle(target(),reclip);
 assert.equal(again.css['background-image'],result.css['background-image']);
 assert.equal(again.css['-webkit-text-fill-color'],'transparent');
 assert.equal(again.css['-webkit-text-stroke'],'3px #aabbcc');
});
test('single solid SVG fill/stroke converts without leaving stale gradient clip or mutable SVG data',()=>{
 const orig=source();orig.element.vector.paths[0].gradient=null;
 orig.element.vector.paths[0].fill='#123456';
 orig.element.vector.paths[0].fillOpacity=.5;
 orig.element.vector.paths[0].strokeOpacity=.5;
 const clip=captureLayerStyle(orig),t=target();
 t.css['background-image']='linear-gradient(red,blue)';
 t.css['-webkit-text-fill-color']='transparent';
 const converted=applyVectorStyleToText(t,clip);
 assert.equal(converted.css.color,'#123456');
 assert.equal(converted.css['-webkit-text-fill-color'],'#123456');
 assert.equal(converted.css['background-image'],'none');
 assert.equal(converted.css['background-clip'],'border-box');
 assert.equal(converted.css['-webkit-background-clip'],'border-box');
 assert.equal(converted.design.opacity,.315);
 const changed=structuredClone(converted);
 changed.css.color='#eeddcc';
 assert.equal(converted.css.color,'#123456');
 assert.equal(orig.element.vector.paths[0].fill,'#123456');
});
test('incompatible SVG styles fail explicitly and atomically without degrading text to a bitmap',()=>{
 const s=source(),t=target(),original=structuredClone(t),clip=captureLayerStyle(s);
 const errorCases=[
  [p=>{p.vectorPaint.push(structuredClone(p.vectorPaint[0]));},/单路径/],
  [p=>{p.vectorPaint[0].strokeGradient=defaultGradient('radial');},/描边渐变/],
  [p=>{p.vectorPaint[0].dash=[6,3];},/虚线/],
  [p=>{p.vectorPaint[0].dashOffset=4;},/虚线/],
  [p=>{p.vectorPaint[0].fillOpacity=.4;},/不同的透明度/],
  [p=>{p.appearance={before:{css:{color:'#000000'}}};},/附加外观/],
  [p=>{p.vectorPaint[0].fill='url(javascript:alert(1))';},/填充颜色/],
  [p=>{p.css.filter='url(javascript:alert(1))';},/样式值|资源地址/]
 ];
 for(const [mutate,pattern] of errorCases){
  const c=structuredClone(clip);mutate(c);
  assert.throws(()=>applyVectorStyleToText(t,c),pattern);
  assert.deepEqual(t,original);
 }
 assert.throws(()=>applyVectorStyleToText({element:{kind:'vector',vector:shapeVector('rect')}},clip),/文字图层/);
 assert.throws(()=>applyVectorStyleToText(t,clip,{width:-4,height:100}),/文字尺寸/);
 assert.throws(()=>applyVectorStyleToText(t,clip,{width:200,height:0}),/文字尺寸/);
});

test('imported native HTML heading can receive compatible gradient text without replacing its binding',()=>{
 const clip=captureLayerStyle(source()),heading={
  binding:{tag:'h1',namespace:'http://www.w3.org/1999/xhtml',source:'index.html'},
  css:{display:'grid',width:'42%','font-size':'58px',color:'#aabbcc'},
  design:{name:'Existing heading',x:11}
 };
 const original=structuredClone(heading);
 const adapted=applyVectorStyleToText(heading,clip,{nativeText:true,width:420,height:90});
 assert.deepEqual(adapted.binding,original.binding);
 assert.equal(adapted.css.display,'grid');
 assert.equal(adapted.css.width,'42%');
 assert.equal(adapted.css['font-size'],'58px');
 assert.equal(adapted.css['background-clip'],'text');
 assert.equal(adapted.css['-webkit-text-stroke'],'3px #aabbcc');
 assert.equal(adapted.design.x,11);
 assert.deepEqual(heading,original);
});
