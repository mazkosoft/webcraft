import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeVector,defaultGradient} from '../src/drawing.js';
import {captureLayerStyle} from '../src/style-clipboard.js';
import {stageStylePresetBatch} from '../src/style-preset-batch.js';

const selector=id=>'[data-studio-added="'+id+'"]';
const mk=(id,kind)=>{
 const vector=shapeVector(kind);
 return {element:{kind:'vector',id,vector,x:id.length*5,y:40,w:150,h:120},design:{name:id},css:{width:'150px',display:'block'}};
};
const source=mk('a','rect');
source.element.vector.paths[0].gradient=defaultGradient();
source.element.vector.paths[0].strokeGradient=defaultGradient('radial');
source.element.vector.paths[0].strokeWidth=8;
source.css.filter='drop-shadow(0 8px 24px #000000)';
source.css.opacity='.77';
const clip=captureLayerStyle(source);
const initial={
 [selector('a')]:source,
 [selector('b')]:mk('b','ellipse'),
 [selector('c')]:mk('c','rect'),
 [selector('d')]:mk('d','ellipse')
};

test('batch preview copies all paint without touching geometry and source, in one immutable result',()=>{
 const before=structuredClone(initial);
 const keys=[selector('b'),selector('c'),selector('d')];
 const staged=stageStylePresetBatch(initial,keys,clip);
 assert.deepEqual(initial,before);
 assert.equal(staged[selector('a')].css.filter,source.css.filter);
 for(const key of keys){
  const target=staged[key],old=before[key],p=target.element.vector.paths[0];
  assert.deepEqual(p.commands,old.element.vector.paths[0].commands);
  assert.equal(target.element.x,old.element.x);
  assert.equal(target.element.y,old.element.y);
  assert.deepEqual(p.strokeGradient,source.element.vector.paths[0].strokeGradient);
  assert.equal(target.css.filter,clip.css.filter);
  assert.equal(target.css.display,old.css.display);
  assert.equal(target.css.width,old.css.width);
 }
 staged[selector('b')].element.vector.paths[0].gradient.stops[0].color='#333333';
 assert.notEqual(staged[selector('c')].element.vector.paths[0].gradient.stops[0].color,'#333333');
 assert.notEqual(clip.vectorPaint[0].gradient.stops[0].color,'#333333');
});
test('locked, missing, invalid and incompatible members reject whole batch, not a partial stage',()=>{
 const vector2=mk('two','rect');vector2.element.vector.paths.push(structuredClone(shapeVector('ellipse').paths[0]));
 const orig={...initial,[selector('two')]:vector2};
 const snapshot=structuredClone(orig);
 const good=selector('b'),bad=selector('two');
 assert.throws(()=>stageStylePresetBatch(orig,[good,bad],clip),/不兼容/);
 const locked=structuredClone(orig);locked[bad].design.locked=true;
 assert.throws(()=>stageStylePresetBatch(locked,[good,bad],clip),/锁定/);
 assert.throws(()=>stageStylePresetBatch(orig,[good,selector('c')],clip,{isLocked:k=>k===selector('c')}),/锁定/);
 assert.throws(()=>stageStylePresetBatch(orig,[good,selector('missing')],clip),/无效/);
 assert.throws(()=>stageStylePresetBatch(orig,[good,good],clip),/重复/);
 assert.throws(()=>stageStylePresetBatch(orig,[good],clip),/2–100/);
 assert.throws(()=>stageStylePresetBatch(orig,[good,'@text/5'],clip),/无效/);
 assert.throws(()=>stageStylePresetBatch(orig,[good,selector('a')],{...clip,css:{width:'100000px'}}),/不兼容/);
 assert.deepEqual(orig,snapshot);
});

test('CSS-only preset can style multiple existing native HTML patches without moving layout',()=>{
 const native={
  '#hero':{css:{display:'grid',width:'60%',color:'#555555','box-shadow':'none'}},
  '#subtitle':{css:{display:'flex','font-size':'14px',opacity:'1'}}
 };
 const clone=structuredClone(native);
 const style={css:{color:'#eeff77',opacity:'0.6','box-shadow':'0 4px 8px #000000'}};
 const staged=stageStylePresetBatch(native,['#hero','#subtitle'],style);
 assert.deepEqual(native,clone);
 assert.equal(staged['#hero'].css.width,'60%');
 assert.equal(staged['#hero'].css.display,'grid');
 assert.equal(staged['#subtitle'].css.display,'flex');
 assert.equal(staged['#subtitle'].css['font-size'],'14px');
 assert.equal(staged['#hero'].css.color,'#eeff77');
 assert.equal(staged['#subtitle'].css.opacity,'0.6');
 assert.equal(staged['#subtitle'].css['box-shadow'],'0 4px 8px #000000');
});
