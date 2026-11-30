import test from 'node:test';
import assert from 'node:assert/strict';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {shapeVector,defaultGradient} from '../src/drawing.js';

test('copy/paste paint is immutable and preserves destination geometry, layout and interactions',()=>{
 const source={css:{'background-color':'#aabbcc','border-radius':'12px','box-shadow':'0 2px 5px #000',width:'50%',display:'grid',gap:'1rem',transform:'rotate(20deg)'},design:{x:123,y:45,locked:false}};
 const target={css:{width:'80%',display:'flex',gap:'4px',color:'#111111'},design:{x:9,y:8,locked:false},behavior:{click:{kind:'none'}},element:{kind:'snapshot',id:'one'}};
 const copy=captureLayerStyle(source);
 assert.deepEqual(copy.css,{'background-color':'#aabbcc','border-radius':'12px','box-shadow':'0 2px 5px #000'});
 const before=structuredClone(target),after=applyLayerStyle(target,copy);
 assert.equal(after.css.width,'80%');assert.equal(after.css.display,'flex');assert.equal(after.css.gap,'4px');
 assert.equal(after.css['background-color'],'#aabbcc');assert.equal(after.css.color,'#111111');
 assert.deepEqual(after.design,before.design);assert.deepEqual(after.behavior,before.behavior);
 assert.deepEqual(after.element,before.element);assert.deepEqual(target,before);
 source.css['background-color']='#000000';
 assert.equal(copy.css['background-color'],'#aabbcc');
});
test('style clipboard refuses unknown, executable and layout properties',()=>{
 for(const css of [{width:'1px'},{position:'fixed'},{'background-color':'url(javascript:alert(1))'}])
  assert.throws(()=>applyLayerStyle({}, {css}));
 assert.throws(()=>captureLayerStyle({css:{'background-color':'url(javascript:alert(1))'}}));
});
test('stroke gradient style transfer is reversible, deep copied, and never changes geometry',()=>{
 const gradient={type:'linear',start:{x:0,y:0},end:{x:1,y:1},cx:.5,cy:.5,radius:1,stops:[
  {position:0,color:'#ff0000',opacity:1},{position:1,color:'#0000ff',opacity:.75}
 ]};
 const source={design:{strokeGradient:gradient,x:22,y:18,width:140}};
 const target={design:{x:4,y:5,width:70,rotation:15,strokeGradient:null},css:{width:'50%',gap:'1rem'}};
 const clip=captureLayerStyle(source),before=structuredClone(target),after=applyLayerStyle(target,clip);
 assert.deepEqual(after.design.strokeGradient,gradient);
 assert.equal(after.design.x,4);assert.equal(after.design.y,5);
 assert.equal(after.design.width,70);assert.equal(after.design.rotation,15);
 assert.equal(after.css.width,'50%');assert.equal(after.css.gap,'1rem');
 assert.deepEqual(target,before);
 source.design.strokeGradient.stops[0].color='#00ff00';
 assert.equal(after.design.strokeGradient.stops[0].color,'#ff0000');
 assert.throws(()=>applyLayerStyle(target,{css:{},strokeGradient:{type:'radial',stops:[]}}));
});


test('style copy includes inspector opacity and CSS opacity wins over stale target design opacity',()=>{
 const source={css:{color:'#aabbcc',opacity:'0.88'},design:{opacity:.37,x:150}};
 const target={css:{color:'#000000',opacity:'0.66'},design:{opacity:.95,x:19,width:250}};
 const copy=captureLayerStyle(source),after=applyLayerStyle(target,copy);
 assert.equal(Object.hasOwn(copy.css,'opacity'),false);
 assert.equal(Object.hasOwn(after.css,'opacity'),false);
 assert.equal(after.design.opacity,.37);
 assert.equal(after.design.x,19);
 assert.equal(after.design.width,250);
 assert.equal(target.design.opacity,.95);
 const cssOnly=captureLayerStyle({css:{opacity:'0.24'}});
 const reset=applyLayerStyle(target,cssOnly);
 assert.equal(reset.css.opacity,'0.24');
 assert.equal(Object.hasOwn(reset.design,'opacity'),false);
 for(const opacity of [-.1,1.01,NaN,Infinity,'1'])
  assert.throws(()=>applyLayerStyle(target,{css:{},opacity}));
});

test('editable vector path style copy transfers gradients, stroke and alpha without copying geometry',()=>{
 const gradient=defaultGradient(),strokeGradient=defaultGradient('radial');
 gradient.stops[0].color='#aa3355';
 const a={element:{kind:'vector',id:'source',x:10,y:20,w:200,h:160,vector:shapeVector('ellipse')},design:{opacity:.75,x:10},css:{'box-shadow':'0 2px 4px #000'}};
 const b={element:{kind:'vector',id:'target',x:30,y:50,w:120,h:90,vector:shapeVector('rect')},design:{opacity:1,x:30},css:{width:'50%',transform:'scale(1.3)'}};
 Object.assign(a.element.vector.paths[0],{
  fill:'#aa3355',stroke:'#112233',strokeWidth:8,opacity:.63,gradient,strokeGradient,
  fillOpacity:.8,strokeOpacity:.3,lineCap:'round',lineJoin:'bevel',dash:[8,3],dashOffset:4
 });
 const before=structuredClone(b),styles=captureLayerStyle(a);
 const result=applyLayerStyle(b,styles);
 const bp=before.element.vector.paths[0],rp=result.element.vector.paths[0],ap=a.element.vector.paths[0];
 for(const key of ['name','commands','matrix'])assert.deepEqual(rp[key],bp[key],key+' must retain target geometry');
 assert.deepEqual(result.element.vector.viewBox,before.element.vector.viewBox);
 for(const key of ['fill','stroke','strokeWidth','opacity','gradient','strokeGradient','fillOpacity','strokeOpacity','lineCap','lineJoin','dash','dashOffset'])
  assert.deepEqual(rp[key],ap[key],key+' paint must copy');
 assert.equal(result.design.opacity,.75);
 assert.deepEqual(result.css,{...before.css,'box-shadow':'0 2px 4px #000'});
 assert.deepEqual(b,before);
 styles.vectorPaint[0].gradient.stops[0].color='#000000';
 assert.equal(result.element.vector.paths[0].gradient.stops[0].color,'#aa3355');
 assert.equal(a.element.vector.paths[0].gradient.stops[0].color,'#aa3355');
 const badCount=structuredClone(b);badCount.element.vector.paths.push(structuredClone(bp));
 assert.throws(()=>applyLayerStyle(badCount,captureLayerStyle(a)),/路径数/);
 assert.throws(()=>applyLayerStyle({element:{kind:'snapshot',id:'x'}},captureLayerStyle(a)),/不兼容/);
 for(const change of [{commands:[]},{strokeWidth:-4},{fill:'url(javascript:alert(1))'},{opacity:5}]){
  const malicious=structuredClone(captureLayerStyle(a));Object.assign(malicious.vectorPaint[0],change);
  assert.throws(()=>applyLayerStyle(b,malicious),undefined,JSON.stringify(change));
 }
});

test('pseudo appearance transfer preserves destination geometry, visibility, name, transform and independent gradient stops',()=>{
 const gradient=defaultGradient();gradient.stops[0].color='#ff8800';
 const a={appearance:{before:{name:'源伪元素',hidden:false,css:{left:'100px',top:'20px',width:'200px',height:'70px',transform:'rotate(20deg)',opacity:'0.4','background-color':'#ff9900','box-shadow':'0 4px 6px #000'},gradient}}};
 const b={appearance:{before:{name:'目标标签',hidden:true,css:{left:'3px',top:'10px',width:'40px',height:'36px',transform:'rotate(0deg)',opacity:'0.9','border-radius':'12px'}},after:{css:{left:'5px',color:'#123456'},name:'背层'}}};
 const original=structuredClone(b),clipboard=captureLayerStyle(a);
 assert.deepEqual(clipboard.appearance.before.css,{opacity:'0.4','background-color':'#ff9900','box-shadow':'0 4px 6px #000'});
 assert.equal(clipboard.appearance.before.name,undefined);
 assert.equal(clipboard.appearance.before.hidden,undefined);
 assert.equal(clipboard.appearance.before.gradient.stops[0].color,'#ff8800');
 const applied=applyLayerStyle(b,clipboard),pseudo=applied.appearance.before;
 assert.equal(pseudo.name,'目标标签');
 assert.equal(pseudo.hidden,true);
 for(const property of ['left','top','width','height','transform'])
  assert.equal(pseudo.css[property],original.appearance.before.css[property],property+' must belong to destination');
 assert.equal(pseudo.css.opacity,'0.4');
 assert.equal(pseudo.css['background-color'],'#ff9900');
 assert.equal(pseudo.css['border-radius'],'12px');
 assert.deepEqual(applied.appearance.after,original.appearance.after);
 clipboard.appearance.before.gradient.stops[0].color='#000000';
 assert.equal(applied.appearance.before.gradient.stops[0].color,'#ff8800');
 assert.deepEqual(b,original);
 for(const bad of [
  {css:{width:'100px'}},
  {css:{left:'40px'}},
  {name:'改掉目标标签'},
  {hidden:false},
  {css:{'background-color':'url(javascript:alert(1))'}}
 ]){
  const poisoned=structuredClone(captureLayerStyle(a));
  poisoned.appearance.before={...poisoned.appearance.before,...bad};
  assert.throws(()=>applyLayerStyle(b,poisoned));
 }
});


test('style transfer preserves independently authored corners without copying object dimensions',()=>{
 const source={css:{'border-radius':'1rem','border-top-left-radius':'10%','border-bottom-right-radius':'calc(1rem + 2px)',width:'200px'},appearance:{after:{css:{'border-top-right-radius':'2rem',width:'70%'}}}};
 const target={css:{width:'80%'},appearance:{after:{css:{width:'35%',left:'2px'}}}};
 const result=applyLayerStyle(target,captureLayerStyle(source));
 assert.equal(result.css['border-top-left-radius'],'10%');assert.equal(result.css['border-bottom-right-radius'],'calc(1rem + 2px)');assert.equal(result.css.width,'80%');assert.equal(result.appearance.after.css['border-top-right-radius'],'2rem');assert.equal(result.appearance.after.css.width,'35%');assert.equal(result.appearance.after.css.left,'2px');
});
