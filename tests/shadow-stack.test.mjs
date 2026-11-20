import test from 'node:test';
import assert from 'node:assert/strict';
import {parseShadowFilter,serializeShadowFilter,editShadowStack,defaultShadow} from '../src/shadow-stack.js';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {validateCSSMap} from '../src/structural-model.js';
import {shapeVector} from '../src/drawing.js';

test('ordered SVG shadows parse nested RGBA, computed colors and serialize as browser-native filters',()=>{
 const existing='drop-shadow(0 8px 24px rgba(0, 0, 0, 0.2)) drop-shadow(rgb(31, 64, 97) -4px 2px 6px)';
 const parsed=parseShadowFilter(existing);
 assert.equal(parsed.editable,true);
 assert.deepEqual(parsed.layers,[{x:0,y:8,blur:24,color:'rgba(0, 0, 0, 0.2)'},{x:-4,y:2,blur:6,color:'rgb(31, 64, 97)'}]);
 const filter=serializeShadowFilter(parsed.layers);
 assert.ok(filter.startsWith('drop-shadow('));
 assert.equal(parseShadowFilter(filter).editable,true);
 assert.deepEqual(parseShadowFilter(filter).layers,parsed.layers);
 assert.deepEqual(parseShadowFilter('none').layers,[]);
 assert.deepEqual(parseShadowFilter('drop-shadow(1px 2px)').layers,[{x:1,y:2,blur:0,color:'black'}]);
});
test('add, reorder, individually edit and remove shadows remain a single immutable CSS patch',()=>{
 const initial={filter:'none',opacity:'0.65',width:'500px','mix-blend-mode':'multiply'};
 let css=editShadowStack(initial,{type:'add'});
 assert.deepEqual(parseShadowFilter(css.filter).layers,[defaultShadow()]);
 assert.deepEqual(initial,{filter:'none',opacity:'0.65',width:'500px','mix-blend-mode':'multiply'});
 css=editShadowStack(css,{type:'add'});
 css=editShadowStack(css,{type:'edit',index:1,field:'x',value:-13});
 css=editShadowStack(css,{type:'edit',index:1,field:'blur',value:12});
 css=editShadowStack(css,{type:'edit',index:1,field:'color',value:'#aabbcc'});
 assert.equal(parseShadowFilter(css.filter).layers[1].x,-13);
 assert.equal(parseShadowFilter(css.filter).layers[1].blur,12);
 assert.equal(parseShadowFilter(css.filter).layers[1].color,'#aabbcc');
 css=editShadowStack(css,{type:'move',index:1,delta:-1});
 assert.equal(parseShadowFilter(css.filter).layers[0].color,'#aabbcc');
 assert.equal(parseShadowFilter(css.filter).layers[1].color,defaultShadow().color);
 css=editShadowStack(css,{type:'remove',index:1});
 assert.equal(parseShadowFilter(css.filter).layers.length,1);
 css=editShadowStack(css,{type:'remove',index:0});
 assert.equal(css.filter,'none');
 assert.equal(css.width,'500px');
 assert.equal(css.opacity,'0.65');
 assert.equal(css['mix-blend-mode'],'multiply');
 validateCSSMap(css);
});
test('unsafe colors, out-of-bounds dimensions and non-shadow filter functions refuse without mutation',()=>{
 const css={filter:'blur(6px) drop-shadow(0 5px 8px black)',opacity:'.8'};
 const snapshot=structuredClone(css);
 assert.equal(parseShadowFilter(css.filter).editable,false);
 assert.throws(()=>editShadowStack(css,{type:'add'}),/无法安全拆分/);
 assert.deepEqual(css,snapshot);
 const valid={filter:'drop-shadow(0 5px 8px #abcdef)',width:'70%'};
 const bad=[
  {type:'edit',index:0,field:'color',value:'url(javascript:alert(1))'},
  {type:'edit',index:0,field:'color',value:'rgb(0,0,0);behavior:evil'},
  {type:'edit',index:0,field:'color',value:'" onload="evil'},
  {type:'edit',index:0,field:'x',value:'100000'},
  {type:'edit',index:0,field:'x',value:NaN},
  {type:'edit',index:0,field:'blur',value:-1},
  {type:'edit',index:0,field:'blur',value:1001},
  {type:'edit',index:0,field:'rotation',value:3},
  {type:'remove',index:-1},{type:'remove',index:5},
  {type:'move',index:0,delta:-1},{type:'move',index:0,delta:1},
  {type:'invalid',index:0}
 ];
 for(const command of bad){
  assert.throws(()=>editShadowStack(valid,command),undefined,JSON.stringify(command));
  assert.equal(valid.filter,'drop-shadow(0 5px 8px #abcdef)');
 }
 for(const unsafe of [
  'drop-shadow(0 8px 10px red) drop-shadow(1 2 3 blue) url(https://evil.example/filter)',
  'drop-shadow(0px 8px 4px rgba(0,0,0,.2)) brightness(80%)',
  'drop-shadow(0 8px 2px url(javascript:evil))','drop-shadow(0 8px 6px red',
  'drop-shadow(1 2 3 red)drop-shadow(1 2 3 blue)',
  'drop-shadow(1 2 3 red)'.repeat(9)
 ])assert.equal(parseShadowFilter(unsafe).editable,false,unsafe);
 let layers={filter:'none'};
 for(let i=0;i<8;i++)layers=editShadowStack(layers,{type:'add'});
 assert.equal(parseShadowFilter(layers.filter).layers.length,8);
 assert.throws(()=>editShadowStack(layers,{type:'add'}),/最多/);
 assert.equal(parseShadowFilter(layers.filter).layers.length,8);
});
test('multi-shadow filter survives vector style copy/paste while preserving paths, geometry, opacity and blend',()=>{
 const src={element:{kind:'vector',vector:shapeVector('rect'),id:'source',x:10,y:20,w:220,h:160},
  css:{filter:serializeShadowFilter([{x:0,y:8,blur:20,color:'rgba(0,0,0,.25)'},{x:-3,y:1,blur:5,color:'#31aaff'}]),
   'mix-blend-mode':'screen'},design:{opacity:.75}};
 const dst={element:{kind:'vector',vector:shapeVector('ellipse'),id:'target',x:40,y:50,w:120,h:90},
  css:{width:'120px','font-size':'18px'},design:{rotation:20}};
 const srcBefore=structuredClone(src),dstBefore=structuredClone(dst);
 const pasted=applyLayerStyle(dst,captureLayerStyle(src));
 assert.equal(pasted.element.id,dstBefore.element.id);
 for(const key of ['x','y','w','h'])assert.equal(pasted.element[key],dstBefore.element[key]);
 assert.deepEqual(pasted.element.vector.viewBox,dstBefore.element.vector.viewBox);
 assert.equal(pasted.element.vector.paths[0].d,dstBefore.element.vector.paths[0].d);
 assert.equal(pasted.css.width,'120px');
 assert.equal(pasted.css.filter,src.css.filter);
 assert.equal(pasted.css['mix-blend-mode'],'screen');
 assert.equal(pasted.design.rotation,20);
 assert.equal(pasted.design.opacity,.75);
 assert.deepEqual(src,srcBefore);assert.deepEqual(dst,dstBefore);
});
