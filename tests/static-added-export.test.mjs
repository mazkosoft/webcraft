import test from 'node:test';
import assert from 'node:assert/strict';
import {planStaticAddedElement} from '../src/static-added-export.js';
import {shapeVector,vectorSVG} from '../src/drawing.js';

const uuid='12345678-1234-4abc-8abc-123456789abc';
const selector=`[data-studio-added="${uuid}"]`;
const textPatch=()=>({
 element:{kind:'text',id:uuid,text:'Hello <World>',x:32,y:76,w:240,h:60},
 design:{name:'Text',z:10001},
 binding:{tag:'div',namespace:'http://www.w3.org/1999/xhtml'}
});
const shapePatch=()=>{const vector=shapeVector('rect');return {
 element:{kind:'vector',id:uuid,shape:{kind:'rect'},vector,svg:vectorSVG({id:uuid,vector}),x:40,y:90,w:200,h:100},design:{z:10001}
};};

test('simple new text is eligible for static HTML with an exact identifier',()=>{
 const info=planStaticAddedElement(selector,textPatch());
 assert.deepEqual(info,{id:uuid,kind:'text',x:32,y:76,w:240,h:60,text:'Hello <World>',svg:undefined,z:10001,translateX:undefined,translateY:undefined,rotation:undefined,scaleX:undefined,scaleY:undefined,src:undefined,snapshot:undefined,parent:undefined});
 assert.equal(planStaticAddedElement(`[data-studio-added="${uuid.slice(0,-1)}0"]`,textPatch()),null);
 assert.equal(planStaticAddedElement('#user-content',textPatch()),null);
});

test('parametric and imported editable paths are eligible; nested or unsafe vectors stay blocked',()=>{
 assert.equal(planStaticAddedElement(selector,shapePatch()).kind,'vector');
 for(const kind of ['ellipse','rounded','polygon','line']){
  const p=shapePatch();p.element.shape.kind=kind;
  assert.equal(planStaticAddedElement(selector,p).kind,'vector');
 }
 const bindingMismatch=shapePatch();bindingMismatch.binding={tag:'svg',namespace:'http://www.w3.org/2000/svg'};
 assert.equal(planStaticAddedElement(selector,bindingMismatch),null);
 const custom=shapePatch();delete custom.element.shape;
 custom.element.vector.paths.push(structuredClone(shapeVector('ellipse').paths[0]));
 custom.element.svg=vectorSVG({id:uuid,vector:custom.element.vector});
 assert.equal(planStaticAddedElement(selector,custom)?.kind,'vector');
 const unsafe=structuredClone(custom);unsafe.element.vector.paths[1].strokeWidth=-4;
 assert.equal(planStaticAddedElement(selector,unsafe),null);
 const nested=shapePatch();nested.element.parent='#hero';
 assert.equal(planStaticAddedElement(selector,nested),null);
 const gradient=shapePatch();gradient.design.gradient={};
 assert.equal(planStaticAddedElement(selector,gradient),null);
});

test('CSS transform longhands may be baked together for safe free text and shapes',()=>{
 for(const original of [textPatch(),shapePatch()]){
  const p=structuredClone(original);
  p.design={...p.design,x:32.5,y:-19.25,rotation:38.75,scaleX:1.5,scaleY:.65};
  const plan=planStaticAddedElement(selector,p);
  assert.ok(plan);
  assert.equal(plan.translateX,32.5);
  assert.equal(plan.translateY,-19.25);
  assert.equal(plan.rotation,38.75);
  assert.equal(plan.scaleX,1.5);
  assert.equal(plan.scaleY,.65);
 }
 const half=textPatch();half.design.x=-10;half.design.scaleX=2;
 assert.equal(planStaticAddedElement(selector,half).translateY,undefined);
});
test('project-owned raster images can compile with portable nested-page URLs',()=>{
 const asset='assets/photo 01.png',image={kind:'image',id:uuid,src:'../'+asset,
  x:24,y:42,w:160,h:120,naturalWidth:640,naturalHeight:480};
 const original={element:image,design:{z:1001,rotation:20,scaleX:1.25,scaleY:.8},
  binding:{tag:'img',namespace:'http://www.w3.org/1999/xhtml'}};
 const prepared=planStaticAddedElement(selector,original,{path:'pages/about.html',assets:new Set([asset])});
 assert.equal(prepared.kind,'image');
 assert.equal(prepared.src,'../assets/photo%2001.png');
 assert.equal(prepared.rotation,20);
 assert.equal(prepared.scaleX,1.25);
 assert.equal(prepared.scaleY,.8);
 assert.equal(planStaticAddedElement(selector,original),null,'no asset manifest must not promote');
 assert.equal(planStaticAddedElement(selector,original,{path:'pages/about.html',assets:new Set(['assets/other.png'])}),null);
});

test('image publishing refuses traversal, remote URLs, SVG and unmatched or unsafe dimensions',()=>{
 const base={element:{kind:'image',id:uuid,src:'assets/image.png',x:20,y:10,w:160,h:90,
  naturalWidth:320,naturalHeight:180},design:{}};
 const opts={path:'index.html',assets:new Set(['assets/image.png','assets/image.svg'])};
 assert.equal(planStaticAddedElement(selector,base,opts)?.src,'assets/image.png');
 for(const src of ['https://example.com/image.png','//example.com/image.png',
  '/assets/image.png','../assets/image.png','data:image/png;base64,abc',
  'assets/image.svg','assets/missing.png','assets/image.png?x=1',
  'assets/../image.png','assets//image.png','assets/image%2f.png']){
  const p=structuredClone(base);p.element.src=src;
  assert.equal(planStaticAddedElement(selector,p,opts),null,src);
 }
 for(const patch of [
  {...base,element:{...base.element,naturalWidth:Infinity}},
  {...base,element:{...base.element,naturalHeight:0}},
  {...base,element:{...base.element,previewSrc:'data:image/png;base64,abc'}},
  {...base,binding:{tag:'div',namespace:'http://www.w3.org/1999/xhtml'}},
  {...base,motion:{frames:[]}}
 ])assert.equal(planStaticAddedElement(selector,patch,opts),null);
});
test('pure CSS visual states remain eligible for new static elements',()=>{
 const patch=textPatch();patch.states={hover:{color:'#454545'},pressed:{opacity:'0.5'}};
 assert.equal(planStaticAddedElement(selector,patch)?.kind,'text');
 patch.states.hover.color='red</style>';
 assert.equal(planStaticAddedElement(selector,patch),null);
});
test('advanced workflows and unsafe dimensions always retain the previous runtime fallback',()=>{
 const additions=[
  p=>p.motion={frames:[]},p=>p.variants={mobile:{css:{}}},
  p=>p.appearance={before:{css:{}}},p=>p.states={invalid:{opacity:.6}},
  p=>p.element.x=Infinity,p=>p.element.h=0,p=>p.element.w=-2,
  p=>p.element.y=NaN,p=>p.design.rotation=Infinity,
  p=>p.design.scaleX=0,p=>p.design.scaleY=-.001,p=>p.design.scaleY=-101,
  p=>p.css={translate:'40px 10px'},p=>p.css={rotate:'30deg'},p=>p.css={scale:'2 1'},
  p=>p.design.z=Infinity,p=>p.element.src='javascript:alert(1)',
  p=>p.element.text={value:'not-text'}
 ];
 for(const mutate of additions){
  const p=textPatch();mutate(p);
  assert.equal(planStaticAddedElement(selector,p),null);
 }
});

// Negative scales are intentional reflection transforms, not unsafe dimensions.
test('explicit horizontal and vertical reflections are retained by static export planning',()=>{
 for(const original of [textPatch(),shapePatch()]){
  const patch=structuredClone(original);patch.design.scaleX=-1;patch.design.scaleY=-2;
  const plan=planStaticAddedElement(selector,patch);assert.ok(plan);
  assert.equal(plan.scaleX,-1);assert.equal(plan.scaleY,-2);
 }
});

test('new HTML content regions with native decorations are admitted only when their full appearance can be statically compiled',()=>{
 const patch={element:{kind:'snapshot',id:uuid,snapshot:{tag:'section',attrs:{},styles:{position:'relative'},children:[]},x:20,y:40,w:240,h:120},appearance:{before:{css:{content:'""',position:'absolute',width:'100%','background-color':'#ffffff'}}}};
 assert.equal(planStaticAddedElement(selector,patch)?.kind,'snapshot');
 assert.equal(planStaticAddedElement(selector,{...patch,appearance:{before:{css:{content:'"</style>"'}}}}),null);
 assert.equal(planStaticAddedElement(selector,{...patch,appearance:{before:{gradient:{}}}}),null);
 assert.equal(planStaticAddedElement(selector,{...patch,variants:{mobile:{appearance:{before:null}}}}),null);
});

test('fixed vector image masks use validated geometry and a project-relative raster path',()=>{
 const patch=shapePatch();
 patch.element.imageFill={src:'assets/plate red.png',fit:'cover',width:800,height:400,x:.5,y:.5,scale:1.3};
 const opts={path:'pages/detail.html',assets:new Set(['assets/plate red.png','assets/plate.svg'])};
 const plan=planStaticAddedElement(selector,patch,opts);
 assert.equal(plan?.maskImage?.src,'../assets/plate%20red.png');
 assert.ok(plan.maskImage.w>0&&plan.maskImage.h>0);
 assert.doesNotMatch(plan.svg,/<image/,'untrusted image markup is not admitted into the SVG validator');
 for(const src of ['https://outside.example/x.png','assets/missing.png','assets/plate.svg','../assets/plate red.png']){
  const invalid=structuredClone(patch);invalid.element.imageFill.src=src;
  assert.equal(planStaticAddedElement(selector,invalid,opts),null,src);
 }
 assert.equal(planStaticAddedElement(selector,{...patch,css:{width:'50%'}},opts),null);
});

test('nested raster images in document flow preserve the parent; active anchors remain explicit',()=>{
 const parent='[data-studio-added="34567890-1234-4abc-8abc-123456789abc"]';
 const image={kind:'image',id:uuid,src:'assets/card.png',x:12,y:14,w:84,h:54,
  naturalWidth:84,naturalHeight:54,parent,anchor:{x:12,y:14}};
 const opts={assets:new Set([image.src])};
 const flow={element:image,css:{position:'static'}};
 assert.equal(planStaticAddedElement(selector,flow,opts)?.parent,parent);
 assert.equal(planStaticAddedElement(selector,{element:image,css:{position:'absolute'}},opts),null);
 assert.equal(planStaticAddedElement(selector,{...flow,element:{...image,anchor:{x:Infinity,y:14}}},opts),null);
});
