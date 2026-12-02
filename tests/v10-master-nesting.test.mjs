import test from 'node:test';
import assert from 'node:assert/strict';
import {readComponentMasterArtwork} from '../src/component-master-draft.js';
const node=(tag='section',styles={},children=[])=>({tag,attrs:{},styles,children});
const bounds={x:32,y:32,w:290,h:103};
const original={element:{kind:'snapshot',...bounds,snapshot:node('section',{position:'relative'},[node('h2',{},[{text:'Project'}])])}};
const first={element:{kind:'snapshot',parent:'root',x:0,y:0,w:145,h:51.5,snapshot:node('section')},css:{width:'50%',height:'50%',position:'relative','border-radius':'17px'}};
const second={element:{kind:'snapshot',parent:'first',x:0,y:0,w:72,h:25,snapshot:node('div')},css:{width:'50%','border-radius':'31px'}};
const root=(patches,locators)=>readComponentMasterArtwork({key:'root',page:'demo.html',branch:{patches:{'demo.html':{root:original,...patches}}}},locators);
test('native appended descendants keep coordinate system, layer identity by path, and authored percentages',()=>{
 const result=root({second,first},{first:[1],second:[1,0]});
 assert.equal(result.element.w,290);assert.equal(result.element.h,103);
 const next=result.element.snapshot.children[1];
 assert.equal(next.styles.width,'50%');assert.equal(next.styles.height,'50%');
 assert.equal(next.styles['border-radius'],'17px');
 assert.equal(next.children[0].styles['border-radius'],'31px');
 assert.equal(result.element.snapshot.children[0].children[0].text,'Project');
 assert.equal(original.element.snapshot.children.length,1,'draft snapshot was not mutated in place');
});
test('unsupported or ambiguous additions are rejected instead of flattened',()=>{
 assert.throws(()=>root({first:{...first,element:{...first.element,kind:'vector'}}},{first:[1]}),/图层|对象/);
 assert.throws(()=>root({first},{first:[0]}),/图层|对象/);
});
test('authored master resizing reaches inheriting instances without overwriting local dimensions',async()=>{
 const {syncComponentInstance}=await import('../src/m5-component-model.js');
 const make=(w,h)=>({id:'11111111-1111-4111-8111-111111111111',name:'Multi',category:'图形',license:'原创',
  lookClass:'hs-style-Multi',template:{element:{kind:'snapshot',x:32,y:32,w,h,snapshot:{...node(),attrs:{class:'hs-style-Multi'}}},css:{}}});
 const previous=make(290,103),next=make(330,108);
 const local=w=>({element:{...structuredClone(previous.template.element),id:'22222222-2222-4222-8222-222222222222',x:150,y:34,w},
  css:{},componentRef:{masterId:previous.id,overrides:{}}});
 const first=local(290),override=local(420);
 syncComponentInstance(first,next,[next],previous);syncComponentInstance(override,next,[next],previous);
 assert.deepEqual([first.element.x,first.element.y,first.element.w,first.element.h],[150,34,330,108]);
 assert.deepEqual([override.element.w,override.element.h],[420,108]);
});
test('draft moves existing and newly drawn nested HTML without freezing percent sizing',()=>{
 const existing={design:{x:24,y:-7},binding:{tag:'h2',namespace:'http://www.w3.org/1999/xhtml'}};
 const result=root({existing,first:{...first,design:{x:13,y:5}}},{existing:[0],first:[1]});
 const [heading,child]=result.element.snapshot.children;
 assert.equal(heading.styles.translate,'24px -7px');
 assert.equal(child.styles.translate,'13px 5px');
 assert.equal(child.styles.width,'50%');
 assert.equal(child.styles.height,'50%');
 assert.equal(original.element.snapshot.children[0].styles.translate,undefined);
});
test('draft composes the previous percentage translation and rejects unsupported conflicts',()=>{
 const seed=structuredClone(original);seed.element.snapshot.children[0].styles.translate='10% 6px';
 const apply=(design,css)=>readComponentMasterArtwork({key:'root',page:'demo.html',branch:{patches:{'demo.html':{root:seed,leaf:{design,...(css?{css}:{})}}}}},{leaf:[0]});
 assert.equal(apply({x:5,y:-3}).element.snapshot.children[0].styles.translate,'calc(10% + 5px) calc(6px - 3px)');
 assert.throws(()=>apply({x:5},{translate:'20% 0px'}),/位移/);
 assert.throws(()=>apply({x:5,rotation:45}),/编辑/);
});
