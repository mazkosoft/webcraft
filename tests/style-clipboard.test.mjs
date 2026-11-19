import test from 'node:test';
import assert from 'node:assert/strict';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';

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
