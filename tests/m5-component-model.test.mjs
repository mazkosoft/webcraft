import test from 'node:test';import assert from 'node:assert/strict';
import {newNavigationMaster,instantiateComponent,validateComponents,updateNavigationMaster,validateComponentRef,validateProjectStyles,setComponentContent,syncComponentMaster,componentContentValues} from '../src/m5-component-model.js';
import {validateSource,sourceFiles} from '../src/source-project.js';
import {addCapturedComponent,addInstance,applyInstanceOverride,duplicateHTMLPage,saveComponentSlot,editNestedMaster} from '../src/m5-project-ops.js';
import {packProjectComponents,importComponentPack} from '../src/m5-resource-pack.js';
import {validateSourcePagePatchEdit} from '../src/source-project.js';
const id=(n)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const encode=t=>Buffer.from(t).toString('base64');
const project=()=>({id:id(77),name:'M5 test',entry:'index.html',files:[{path:'index.html',data:encode('<!doctype html><html><body></body></html>')}],patches:{'index.html':{}}});
test('M5 creates static safe navigation master, validated instance and links in ZIP',()=>{
 const p=project(),master=newNavigationMaster({id:id(1),name:'共享导航'});
 p.components=[master];
 const patch=instantiateComponent(master,{id:id(2),x:10,y:20});
 p.patches['index.html']['[data-studio-added="'+id(2)+'"]']=patch;
 assert.doesNotThrow(()=>validateSource(p));
 assert.equal(patch.element.snapshot.children[0].attrs.href,'index.html');
 assert.equal(p.components[0].template.element.snapshot.children[0].attrs.href,'index.html');
 assert.equal(p.patches['index.html']['[data-studio-added="'+id(2)+'"]'].componentRef.masterId,id(1));
});
test('M5 blocks fake master, unsafe navigation link and orphan instance',()=>{
 const p=project(),master=newNavigationMaster({id:id(1),name:'导航'});
 assert.throws(()=>updateNavigationMaster(master,{links:[{label:'注入',href:'javascript:alert(1)'}]}));
 assert.throws(()=>validateComponents([master,{...master,id:id(3)}]),/名称重复/);
 const patch=instantiateComponent(master,{id:id(4)});
 assert.throws(()=>validateComponentRef(patch.componentRef,[],patch),/主件/);
 p.patches['index.html']['[data-studio-added="'+id(4)+'"]']=patch;
 assert.throws(()=>validateSource(p),/主件/);
 assert.deepEqual(validateProjectStyles([]),[]);
});

test('linked component content overrides survive a master visual update and reset independently',()=>{
 const p=project(),node=(tag,attrs,children)=>({tag,attrs,styles:{},children});
 const master={id:id(4),name:'作品卡片',category:'卡片',license:'原创',template:{element:{kind:'snapshot',x:0,y:0,w:300,h:100,snapshot:
  node('article',{},[node('h2',{},[{text:'原始标题'}]),node('a',{href:'index.html'},[{text:'查看'}])])},css:{}}};
 const first=instantiateComponent(master,{id:id(5)}),second=instantiateComponent(master,{id:id(6)});
 const firstKey='[data-studio-added="'+id(5)+'"]',secondKey='[data-studio-added="'+id(6)+'"]';
 p.files.push({path:'work.html',data:p.files[0].data});p.components=[master];p.patches['work.html']={[secondKey]:second};
 let local=setComponentContent(first,master,{field:'text',value:'独立标题'});
 local=setComponentContent(local,master,{field:'href',value:'work.html'});
 p.patches['index.html'][firstKey]=local;
 const previous=structuredClone(master);master.template.css['border-radius']='12px';syncComponentMaster(p,master.id,previous);
 assert.deepEqual(componentContentValues(local.element),{text:'独立标题',href:'work.html'});
 assert.deepEqual(componentContentValues(second.element),{text:'原始标题',href:'index.html'});
 assert.equal(local.css['border-radius'],'12px');assert.equal(second.css['border-radius'],'12px');
 assert.doesNotThrow(()=>validateSource(p));
 const reset=setComponentContent(local,master,{field:'text',reset:true});
 assert.deepEqual(componentContentValues(reset.element),{text:'原始标题',href:'work.html'});
 assert.throws(()=>setComponentContent(local,master,{field:'href',value:'javascript:alert(1)'}));
});

test('named raster slots remain portable and missing resources stop the transaction',()=>{
 const p=project();
 const asset='assets/card.png', replacement='assets/other.png';
 p.files.push({path:asset,data:encode('raster')},{path:replacement,data:encode('other-raster')});
 const master={id:id(13),name:'卡片',category:'卡片',license:'原创',template:{element:{kind:'snapshot',x:0,y:0,w:300,h:100,snapshot:{
  tag:'article',attrs:{},styles:{},children:[{tag:'img',attrs:{src:asset,alt:'作品预览'},styles:{'object-fit':'cover'},children:[]}]
 }},css:{}}};
 const key='[data-studio-added="'+id(14)+'"]';
 p.components=[master];p.patches['index.html'][key]=instantiateComponent(master,{id:id(14)});
 saveComponentSlot(p,master.id,{candidate:0,label:'封面图',value:asset});
 const [slot]=p.components[0].slots;
 assert.throws(()=>applyInstanceOverride(p,'index.html',key,{field:slot.id,value:'assets/missing.png'}),/图片资源/);
 applyInstanceOverride(p,'index.html',key,{field:slot.id,value:replacement});
 assert.equal(p.patches['index.html'][key].element.snapshot.children[0].attrs.src,replacement);
 assert.doesNotThrow(()=>validateSource(p));
 const pack=packProjectComponents(p);
 assert.deepEqual(pack.files.map(file=>file.path),[asset]);
 const target=project();target.files.push({path:asset,data:encode('conflicting asset')});
 importComponentPack(target,pack);
 const imported=target.components[0];
 assert.equal(imported.slots[0].id,slot.id);
 assert.notEqual(imported.template.element.snapshot.children[0].attrs.src,asset);
 assert.doesNotThrow(()=>validateSource(target));
});

test('duplicating a page remaps nested and direct action targets without changing the original',()=>{
 const p=project(),patches=p.patches['index.html'],root='[data-studio-added="'+id(16)+'"]';
 const child=root+' > span:nth-of-type(1)',text='@text/'+encodeURIComponent(child)+'/0~seed';
 patches[root]={element:{kind:'text',id:id(16),text:'Example',x:1,y:1,w:20,h:20}};
 patches[text]={text:'Changed'};
 patches['#button']={behavior:{event:'click',action:'show',target:child,condition:'hidden'}};
 duplicateHTMLPage(p,'duplicate.html');
 const copy=p.patches['duplicate.html'],newRoot=Object.keys(copy).find(key=>key.startsWith('[data-studio-added'));
 assert.notEqual(newRoot,root);
 const target=newRoot+' > span:nth-of-type(1)';
 assert.equal(copy['#button'].behavior.target,target);
 assert.deepEqual(copy['@text/'+encodeURIComponent(target)+'/0~seed'],{text:'Changed'});
 assert.equal(patches['#button'].behavior.target,child);
});

test('a local patch candidate validates before changing the project, including reassigned asset bytes',()=>{
 const p=project();
 validateSource(p);
 const candidate={'#title':{text:'New'}},original=p.patches['index.html'];
 assert.equal(validateSourcePagePatchEdit(p,'index.html',candidate),candidate);
 assert.equal(p.patches['index.html'],original);
 assert.throws(()=>validateSourcePagePatchEdit(p,'index.html',{'#title':{behavior:{event:'click',action:'bad',target:'#menu'}}}),/当前只支持/);
 p.files[0].data='!!!1';
 assert.throws(()=>validateSourcePagePatchEdit(p,'index.html',candidate),/编码不正确/);
});

test('linked child masters update parent instances and travel with resource packs',()=>{
 const p=project(),node=(tag,children)=>({tag,attrs:{},styles:{},children});
 const make=(num,name,tag)=>({id:id(num),name,category:'网页',license:'原创',template:{css:{},element:{
  kind:'snapshot',x:0,y:0,w:320,h:120,snapshot:node(tag,[node('h2',[{text:name}])])}}});
 const parent=make(20,'容器','section'),child=make(21,'卡片','article');
 p.components=[parent,child];
 const inserted=addInstance(p,p.entry,parent.id);
 editNestedMaster(p,parent.id,{childId:child.id});
 assert.equal(p.patches[p.entry][inserted.key].element.snapshot.children[1].tag,'article');
 applyInstanceOverride(p,p.entry,inserted.key,{field:'text',value:'实例独立标题'});
 saveComponentSlot(p,child.id,{candidate:0,label:'卡片标题',value:'更新后卡片'});
 const snapshot=p.patches[p.entry][inserted.key].element.snapshot;
 assert.equal(snapshot.children[0].children[0].text,'实例独立标题');
 assert.equal(snapshot.children[1].children[0].children[0].text,'更新后卡片');
 const before=structuredClone(p.components);
 assert.throws(()=>editNestedMaster(p,child.id,{childId:parent.id}),/不能循环/);
 assert.deepEqual(p.components,before);
 const pack=packProjectComponents(p,{components:[parent.id]});
 const other=project(),imported=importComponentPack(other,pack).components;
 assert.equal(imported.length,2);
 assert.equal(imported[0].nested[0],imported[1].id);
 editNestedMaster(p,parent.id,{removeIndex:0});
 assert.equal(p.patches[p.entry][inserted.key].element.snapshot.children.length,1);
});


test('captured button states stay portable and isolated from the authored tree',()=>{
 const p=project();
 const states={hover:{'background-color':'#663355'},focus:{opacity:'0.5'},transitionMs:150};
 const captured={element:{kind:'snapshot',w:250,h:100,snapshot:{
  tag:'section',attrs:{},styles:{},children:[{
   tag:'button',attrs:{type:'button'},styles:{},states,children:[{text:'Preview'}]
  }]
 }}};
 const master=addCapturedComponent(p,captured,{name:'Stateful control'});
 addInstance(p,'index.html',master.id);
 assert.deepEqual(master.template.element.snapshot.children[0].states,states);
 const instance=Object.values(p.patches['index.html']).find(patch=>patch.componentRef?.masterId===master.id);
 assert.deepEqual(instance.element.snapshot.children[0].states,states);
 states.hover['background-color']='#ffffff';
 assert.equal(instance.element.snapshot.children[0].states.hover['background-color'],'#663355');
 assert.doesNotThrow(()=>validateSource(p));
 const bad=structuredClone(master);
 bad.template.element.snapshot.children[0].states.hover['background-image']='url(https://example.invalid/image.png)';
 assert.throws(()=>validateComponents([bad]),/状态/);
 delete bad.template.element.snapshot.children[0].states.hover['background-image'];
 bad.template.element.snapshot.children[0].states.hover['background-color']='red;}';
 assert.throws(()=>validateComponents([bad]),/状态/);
});
