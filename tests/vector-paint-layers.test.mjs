import test from 'node:test';
import assert from 'node:assert/strict';
import {shapeVector,defaultGradient,validateVector,vectorSVG} from '../src/drawing.js';
import {validatePaintLayers,editPaintLayers} from '../src/vector-paint-layers.js';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {vectorStyleForText} from '../src/vector-text-style.js';

test('ordered overlays are valid independently of base path and preserve geometry',()=>{
 const path=shapeVector('rect').paths[0],before=structuredClone(path);
 let p=editPaintLayers(path,'fill',{type:'add'});
 p=editPaintLayers(p,'fill',{type:'add'});
 p=editPaintLayers(p,'fill',{type:'edit',index:0,field:'color',value:'#aabbcc'});
 p=editPaintLayers(p,'fill',{type:'edit',index:0,field:'opacity',value:.3});
 p=editPaintLayers(p,'fill',{type:'move',index:0,delta:1});
 p=editPaintLayers(p,'stroke',{type:'add'});
 p=editPaintLayers(p,'stroke',{type:'edit',index:0,field:'width',value:8.5});
 assert.equal(p.fillLayers[1].color,'#aabbcc');
 assert.equal(p.fillLayers[1].opacity,.3);
 assert.equal(p.strokeLayers[0].width,8.5);
 assert.deepEqual(p.commands,before.commands);
 assert.equal(p.fill,before.fill);
 assert.equal(p.stroke,before.stroke);
 assert.deepEqual(path,before);
 p=editPaintLayers(p,'fill',{type:'remove',index:0});
 assert.equal(p.fillLayers.length,1);
 const v={viewBox:[0,0,200,160],paths:[p]};
 const validated=validateVector(v);
 assert.equal(validated.paths[0].strokeLayers.length,1);
 const svg=vectorSVG({id:'e789',vector:v});
 assert.equal((svg.match(/data-vector-path="/g)||[]).length,1);
 assert.equal((svg.match(/data-vector-fill-layer="/g)||[]).length,1);
 assert.equal((svg.match(/data-vector-stroke-layer="/g)||[]).length,1);
 assert.ok(svg.includes('pointer-events="none"'));
 assert.ok(svg.includes('stroke-width="8.5"'));
});
test('gradient paint overlay is exported as its own paint server without replacing original gradient',()=>{
 const v=shapeVector('ellipse');
 const original=defaultGradient();
 v.paths[0].gradient=original;
 v.paths[0].fillLayers=[{color:'#00aaff',opacity:.6,gradient:defaultGradient('radial')}];
 const svg=vectorSVG({id:'layer-gradient',vector:v});
 assert.equal((svg.match(/<radialGradient/g)||[]).length,1);
 assert.equal((svg.match(/<linearGradient/g)||[]).length,1);
 assert.equal((svg.match(/data-vector-path="/g)||[]).length,1);
 assert.equal((svg.match(/data-vector-fill-layer="/g)||[]).length,1);
 assert.deepEqual(v.paths[0].gradient,original);
});
test('paint overlay copy paste is deep and the destination path commands never change',()=>{
 const a={element:{kind:'vector',id:'a',vector:shapeVector('rect'),x:0,y:0,w:200,h:160}};
 a.element.vector.paths[0].fillLayers=[{color:'#3377aa',opacity:.65,gradient:null}];
 a.element.vector.paths[0].strokeLayers=[{color:'#22ccdd',opacity:.8,width:7}];
 const b={element:{kind:'vector',id:'b',vector:shapeVector('ellipse'),x:25,y:36,w:180,h:140},design:{rotation:22}};
 const saved=structuredClone(b),clip=captureLayerStyle(a),pasted=applyLayerStyle(b,clip);
 assert.equal(pasted.element.id,'b');
 assert.equal(pasted.element.x,25);
 assert.equal(pasted.element.y,36);
 assert.equal(pasted.design.rotation,22);
 assert.deepEqual(pasted.element.vector.paths[0].commands,saved.element.vector.paths[0].commands);
 assert.deepEqual(pasted.element.vector.paths[0].fillLayers,a.element.vector.paths[0].fillLayers);
 assert.deepEqual(pasted.element.vector.paths[0].strokeLayers,a.element.vector.paths[0].strokeLayers);
 assert.deepEqual(b,saved);
 pasted.element.vector.paths[0].fillLayers[0].color='#ffffff';
 assert.equal(a.element.vector.paths[0].fillLayers[0].color,'#3377aa');
 assert.throws(()=>vectorStyleForText(clip),/多层填充/);
});
test('invalid layer counts, fields, opacity, colors, gradient data or widths are rejected atomically',()=>{
 const initial=shapeVector('rect').paths[0],before=structuredClone(initial);
 for(const [kind,field,value] of [
  ['fill','color','url(javascript:evil)'],
  ['fill','opacity',NaN],
  ['fill','opacity',1.5],
  ['fill','width',7],
  ['stroke','width',-2],
  ['stroke','width',Infinity],
  ['stroke','color','<script>'],
  ['stroke','gradient',defaultGradient()]
 ]){
  const path=editPaintLayers(initial,kind,{type:'add'});
  assert.throws(()=>editPaintLayers(path,kind,{type:'edit',index:0,field,value}));
 }
 assert.throws(()=>validatePaintLayers(new Array(5).fill({color:'#fff',opacity:1}),'fill'),/最多/);
 assert.throws(()=>validateVector({...shapeVector('rect'),paths:[{...initial,fillLayers:[{color:'#ff00aa',opacity:1,gradient:{invalid:true}}]}]}));
 const layer=editPaintLayers(initial,'stroke',{type:'add'});
 for(const action of [{type:'remove',index:4},{type:'move',index:0,delta:-1},{type:'edit',index:0,field:'unknown',value:1}])
  assert.throws(()=>editPaintLayers(layer,'stroke',action));
 assert.deepEqual(initial,before);
});
