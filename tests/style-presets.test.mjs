import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeVector,defaultGradient} from '../src/drawing.js';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {stylePresetLimit,normalizeStylePresets,createStylePreset,addStylePreset,deleteStylePreset,mergeStylePresets} from '../src/style-presets.js';

const source=()=>{
 const vector=shapeVector('rect');
 vector.paths[0].fill='#aa3355';vector.paths[0].stroke='#009988';
 vector.paths[0].strokeWidth=7;vector.paths[0].gradient=defaultGradient();
 vector.paths[0].strokeGradient=defaultGradient('radial');vector.paths[0].dash=[7,3];
 return {element:{kind:'vector',id:'source',vector,x:10,y:20,w:200,h:160},
  css:{'box-shadow':'0 3px 9px #000000','mix-blend-mode':'multiply',width:'50%',display:'grid'},
  design:{opacity:.73,x:10,y:20},
  appearance:{before:{name:'source',hidden:false,css:{left:'10px',width:'12px','background-color':'#aa33cc'}}}};
};
const target=()=>{
 const vector=shapeVector('ellipse');
 return {element:{kind:'vector',id:'target',vector,x:50,y:70,w:80,h:60},
  css:{width:'80%',display:'flex'},design:{x:50,y:70},
  appearance:{before:{name:'target',hidden:true,css:{left:'42px',width:'14px',color:'#112233'}}}};
};

test('presets capture vector multi-paint immutably, with no source structure or placement',()=>{
 const a=source(),before=structuredClone(a);
 const preset=createStylePreset(a,' Neon chrome ','id-neon');
 assert.equal(preset.name,'Neon chrome');
 assert.deepEqual(preset.style.vectorPaint[0].gradient,a.element.vector.paths[0].gradient);
 assert.equal(preset.style.css.width,undefined);
 assert.equal(preset.style.appearance.before.css.left,undefined);
 const saved=addStylePreset([],preset);
 const b=target(),bBefore=structuredClone(b),applied=applyLayerStyle(b,saved[0].style);
 assert.deepEqual(applied.element.vector.paths[0].commands,bBefore.element.vector.paths[0].commands);
 assert.equal(applied.element.x,50);assert.equal(applied.element.y,70);
 assert.equal(applied.appearance.before.name,'target');assert.equal(applied.appearance.before.hidden,true);
 assert.equal(applied.appearance.before.css.left,'42px');
 assert.equal(applied.element.vector.paths[0].strokeWidth,7);
 assert.equal(applied.design.opacity,.73);
 assert.equal(applied.css.display,'flex');
 assert.deepEqual(a,before);assert.deepEqual(b,bBefore);
 saved[0].style.vectorPaint[0].gradient.stops[0].color='#ffffff';
 assert.notEqual(applied.element.vector.paths[0].gradient.stops[0].color,'#ffffff');
});
test('presets strictly reject malformed, executable and oversize library without silently losing entries',()=>{
 const item=createStylePreset(source(),'Safe','one');
 const invalid=[
  {...item,evil:1},{...item,id:'../../x'},{...item,name:' '},
  {...item,style:{...item.style,css:{width:'500px'}}},
  {...item,style:{...item.style,css:{'background-color':'url(javascript:alert(1))'}}},
  {...item,style:{...item.style,vectorPaint:[{commands:[{type:'M',values:[0,0]}]}]}},
  {...item,style:{...item.style,vectorPaint:[{...item.style.vectorPaint[0],strokeWidth:-1}]}},
  {...item,style:{...item.style,sessionToken:'secret'}}
 ];
 for(const bad of invalid)assert.throws(()=>normalizeStylePresets([bad]),undefined,JSON.stringify(bad).slice(0,90));
 assert.throws(()=>normalizeStylePresets([item,item]),/标识/);
 assert.throws(()=>normalizeStylePresets(Array(stylePresetLimit+1).fill(item)),/上限/);
 assert.throws(()=>addStylePreset([item],{...item,id:'two'}),/同名/);
 assert.throws(()=>addStylePreset([item],item),/标识/);
 assert.deepEqual(deleteStylePreset([item],'one'),[]);
 assert.throws(()=>deleteStylePreset([item],'missing'),/不存在/);
 const multi=structuredClone(source());multi.element.vector.paths.push(structuredClone(shapeVector('ellipse').paths[0]));
 assert.throws(()=>applyLayerStyle(target(),createStylePreset(multi,'multi','multi').style),/路径数/);
});
test('portable preset merge is atomic and retains originals on conflicting IDs and names',()=>{
 const a=createStylePreset(source(),'Chrome','collision');
 const b=structuredClone(a);b.style.vectorPaint[0].fill='#336699';
 const merged=mergeStylePresets([a],[b],()=> 'new-id');
 assert.equal(merged.length,2);
 assert.deepEqual(merged[0],a);
 assert.equal(merged[1].id,'new-id');
 assert.equal(merged[1].name,'Chrome (导入 1)');
 assert.equal(merged[1].style.vectorPaint[0].fill,'#336699');
 assert.deepEqual(mergeStylePresets([a],[a]),[a]);
 const second=createStylePreset(target(),'Other','ok');
 assert.deepEqual(mergeStylePresets([a],[second]),[a,second]);
 assert.throws(()=>mergeStylePresets([a],[b],()=> 'collision'),/安全 ID/);
});
