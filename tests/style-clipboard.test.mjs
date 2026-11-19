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
