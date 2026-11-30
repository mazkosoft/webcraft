import test from 'node:test';
import assert from 'node:assert/strict';
import {planResponsiveLayout,safeLayoutSnapshot} from '../src/native-responsive-layout.js';
import {planStaticAddedElement} from '../src/static-added-export.js';

const id='12345678-1234-4234-8234-123456789012';
const selector='[data-studio-added="'+id+'"]';
const snapshot={
 tag:'section',attrs:{},styles:{},children:[
  {tag:'section',attrs:{},styles:{'min-width':'0',padding:'16px','background-color':'#eeeeee'},children:[
   {tag:'p',attrs:{},styles:{margin:'0'},children:[{text:'双击编辑内容'}]}
  ]},
  {tag:'section',attrs:{},styles:{'min-width':'0',padding:'16px'},children:[]}
 ]
};
const patch={element:{kind:'snapshot',id,snapshot,x:0,y:0,w:600,h:160},
 design:{name:'双栏',smart:false},
 css:{position:'relative',left:'auto',top:'auto',display:'grid','grid-template-columns':'repeat(2, minmax(0, 1fr))'},
 variants:{mobile:{css:{display:'grid','grid-template-columns':'minmax(0, 1fr)'}}}};

test('plain nested layout snapshots and mobile CSS variant are static-plan eligible',()=>{
 assert.equal(safeLayoutSnapshot(snapshot),true);
 const plan=planStaticAddedElement(selector,patch);
 assert.equal(plan.kind,'snapshot');
 assert.equal(plan.snapshot.children.length,2);
 const nested=structuredClone(patch);nested.element.parent='[data-studio-added="aaaaaaaa-1234-4234-8234-123456789012"]';
 assert.equal(planStaticAddedElement(selector,nested).parent,nested.element.parent);
 assert.deepEqual(planResponsiveLayout(patch.variants).map(x=>x.breakpoint),['mobile']);
});

test('responsive plan preserves local appearance and rejects active or unknown declarations',()=>{
 const css={'border-radius':'26px','background-image':'linear-gradient(62deg, #fff, #000)','font-size':'22px'};
 assert.deepEqual(planResponsiveLayout({mobile:{css}})[0].declarations,Object.entries(css));
 assert.equal(planResponsiveLayout({mobile:{css:{display:'flex','flex-direction':'column'}}})[0].declarations[1][1],'column');
 for(const variants of [
  {mobile:{design:{opacity:.5},css:{display:'grid'}}},
  {mobile:{css:{'background-image':'url(https://x.test/a.png)'}}},
  {mobile:{css:{display:'grid; color:red'}}},
  {mobile:{css:{display:'grid</style><script>evil</script>'}}},
  {mobile:{css:{}}},
  {printer:{css:{display:'grid'}}},
  {mobile:{css:{transform:'translate(30px)'}}}
 ])assert.equal(planResponsiveLayout(variants),null,JSON.stringify(variants));
});

test('non-passive nested layout structures cannot silently become static DOM',()=>{
 for(const change of [
  p=>{p.element.snapshot.children[0].attrs.onclick='evil()';},
  p=>{p.element.snapshot.children[0].tag='script';},
  p=>{p.element.snapshot.children[0].styles['background-color']='red</style><script>evil()</script>';},
  p=>{p.element.snapshot.children[0].backgroundSrc='assets/external.png';},
  p=>{p.element.parent=selector;},
  p=>{p.variants.mobile.attributes={title:'mobile'};},
  p=>{p.element.snapshot.children[0].children[0].children[0].text=undefined;}
 ]){
  const copy=structuredClone(patch);
  change(copy);
  assert.equal(planStaticAddedElement(selector,copy),null);
 }
});
