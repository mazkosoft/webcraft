import test from 'node:test';
import assert from 'node:assert/strict';
import {stageSampledLayerColor} from '../src/layer-color-sampler.js';
import {shapeVector,defaultGradient} from '../src/drawing.js';

test('sampled flat fill replaces target vector paint but not geometry, shape or source patch',()=>{
 const original={element:{kind:'vector',id:'ellipse',x:23,y:51,w:140,h:90,vector:shapeVector('ellipse')},design:{rotation:25,x:18}};
 original.element.vector.paths[0].gradient=defaultGradient();
 const saved=structuredClone(original);
 const result=stageSampledLayerColor(original,{color:'rgb(171, 52, 86)',opacity:.54},{tag:'div'});
 assert.equal(result.channel,'fill');
 assert.equal(result.patch.element.vector.paths[0].fill,'#ab3456');
 assert.equal(result.patch.element.vector.paths[0].fillOpacity,.54);
 assert.equal(result.patch.element.vector.paths[0].gradient,null);
 assert.equal(result.patch.element.vector.paths[0].stroke,saved.element.vector.paths[0].stroke);
 assert.deepEqual(result.patch.element.vector.paths[0].commands,saved.element.vector.paths[0].commands);
 assert.deepEqual(result.patch.design,saved.design);
 assert.deepEqual(original,saved);
});

test('stroke sampled from SVG preserves target path and uses distinct stroke alpha',()=>{
 const original={element:{kind:'vector',id:'line',vector:shapeVector('line')}};
 original.element.vector.paths[0].strokeGradient=defaultGradient();
 const result=stageSampledLayerColor(original,{color:'rgba(23, 100, 200, .6)',opacity:.5},{channel:'stroke'});
 assert.equal(result.patch.element.vector.paths[0].stroke,'#1764c8');
 assert.equal(result.patch.element.vector.paths[0].strokeOpacity,.3);
 assert.equal(result.patch.element.vector.paths[0].strokeGradient,null);
 assert.ok(original.element.vector.paths[0].strokeGradient);
 assert.equal(result.patch.element.vector.paths[0].fill,'none');
});

test('HTML text/background samples are single-property editable patches with no geometry mutation',()=>{
 const base={css:{width:'50%',gap:'1rem','background-image':'linear-gradient(red,blue)'},design:{x:12,gradient:defaultGradient()}};
 const before=structuredClone(base);
 const background=stageSampledLayerColor(base,{color:'rgb(10, 20, 30)'},{tag:'section'});
 assert.equal(background.channel,'background');
 assert.equal(background.patch.css['background-color'],'#0a141e');
 assert.equal(background.patch.css['background-image'],'none');
 assert.equal(background.patch.css.width,'50%');
 assert.equal(background.patch.design.x,12);
 assert.equal(background.patch.design.gradient,undefined);
 const text=stageSampledLayerColor(base,{color:'#abcdef',opacity:.5},{tag:'p'});
 assert.equal(text.patch.css.color,'rgba(171, 205, 239, 0.5)');
 assert.equal(text.patch.css['background-image'],before.css['background-image']);
 assert.deepEqual(base,before);
});

test('unknown channels, invalid input, path mismatch and unsafe colors reject atomically',()=>{
 const v={element:{kind:'vector',id:'x',vector:shapeVector('rect')}},snapshot=structuredClone(v);
 for(const [sample,options] of [
  [{color:'url(javascript:alert(1))'},{}],
  [{color:'#000000',opacity:2},{}],
  [{color:'#000000',opacity:NaN},{}],
  [{color:'#000000'},{channel:'onmouseover'}],
  [{color:'#000000'},{channel:'stroke',pathIndex:1}]
 ])assert.throws(()=>stageSampledLayerColor(v,sample,options));
 assert.deepEqual(v,snapshot);
 assert.throws(()=>stageSampledLayerColor({}, {color:'#123456'}, {channel:'stroke',tag:'div'}));
});
