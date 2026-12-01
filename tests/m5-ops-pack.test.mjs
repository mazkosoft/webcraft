import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM5,applyM5History,addNavigationMaster,addHTMLPage,addCapturedComponent,replaceComponentMasterArtwork,setHTMLPageGroup,deleteHTMLPage,setHTMLHomepage,
 editNavigationMaster,applyInstanceOverride,detachInstance,saveProjectStyle,applyProjectStyle,promoteSelectedMaster,addInstance,renameHTMLPage,duplicateHTMLPage,replaceComponentReferences,capturePublicLayout,applyPublicLayout,addPublicLayoutVariant,updatePublicLayoutContent,editPublicLayoutZone,publicLayoutZoneUsage} from '../src/m5-project-ops.js';
import {packProjectComponents,normalizeComponentPack,importComponentPack,
 myLibraryEmpty,addToMyLibrary,normalizeMyLibrary,inspectPackConflicts} from '../src/m5-resource-pack.js';
import {validateSource} from '../src/source-project.js';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {shapeVector} from '../src/drawing.js';
import {createComponentMasterDraft,readComponentMasterArtwork} from '../src/component-master-draft.js';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const project=()=>({id:uuid(70),name:'M5 fixtures',entry:'index.html',
 files:[{path:'index.html',data:Buffer.from('<!doctype html><html><body></body></html>').toString('base64')}],
 patches:{'index.html':{}}});
const linked=(project,page)=>Object.values(project.patches[page]).find(p=>p.componentRef);

test('Extracting a standalone public region preserves source content and optionally creates an association',()=>{
 const p=project(),id=uuid(29),key='[data-studio-added="'+id+'"]';
 const element={kind:'snapshot',id,x:8,y:18,w:300,h:60,
  snapshot:{tag:'header',attrs:{},styles:{padding:'8px'},children:[{text:'原标题'}]}};
 p.patches['index.html'][key]={element:structuredClone(element),design:{name:'原页眉'}};
 const action=stageM5(p,()=>capturePublicLayout(p,'index.html','共享版式',[key],{linkSource:true}));
 assert.deepEqual(p.patches['index.html'][key].element,element);
 assert.equal(p.patches['index.html'][key].componentRef.masterId,action.output.regionIds[0]);
 applyM5History(p,action);
 assert.equal(p.patches['index.html'][key].componentRef,undefined);
 const detached=stageM5(p,()=>capturePublicLayout(p,'index.html','备用版式',[key]));
 assert.equal(p.patches['index.html'][key].componentRef,undefined);
 assert.equal(p.components[0].id,detached.output.regionIds[0]);
});

test('Replacing references updates only the selected master use sites and supports undo',()=>{
 const p=project();
 const from=stageM5(p,()=>addNavigationMaster(p,{name:'原导航'})).output;
 const to=stageM5(p,()=>addNavigationMaster(p,{name:'新导航'})).output;
 stageM5(p,()=>editNavigationMaster(p,to.id,{background:'#123456'}));
 const {key}=stageM5(p,()=>addInstance(p,'index.html',from.id,{x:46,y:12})).output;
 stageM5(p,()=>applyInstanceOverride(p,'index.html',key,{field:'height',value:90}));
 const change=stageM5(p,()=>replaceComponentReferences(p,from.id,to.id));
 assert.deepEqual(change.output,{instances:1,parents:0});
 assert.equal(linked(p,'index.html').componentRef.masterId,to.id);
 assert.equal(linked(p,'index.html').element.x,46);
 assert.equal(linked(p,'index.html').design.height,90);
 assert.equal(linked(p,'index.html').element.snapshot.styles['background-color'],'#123456');
 applyM5History(p,change);
 assert.equal(linked(p,'index.html').componentRef.masterId,from.id);
});

test('Inherited public regions surround the page layout in document flow and retain it on master updates',()=>{
 const p=project();
 const {output:nav}=stageM5(p,()=>addNavigationMaster(p,{name:'菜单'}));
 const {output:footer}=stageM5(p,()=>addCapturedComponent(p,{element:{kind:'snapshot',w:600,h:56,snapshot:{
  tag:'footer',attrs:{},styles:{},children:[{text:'页脚'}]
 }}},{name:'共享页脚'}));
 for(const master of [nav,footer])stageM5(p,()=>addInstance(p,'index.html',master.id));
 stageM5(p,()=>addHTMLPage(p,{name:'新页面',slug:'next',inheritCommon:true}));
 const regions=()=>Object.values(p.patches['next.html']);
 assert.deepEqual(regions().map(item=>item.element.snapshot.tag),['nav','footer']);
 assert.ok(regions().every(item=>item.css.position==='relative'&&item.css.height==='auto'));
 stageM5(p,()=>editNavigationMaster(p,nav.id,{fontSize:24}));
 assert.equal(regions()[0].css.position,'relative');
 assert.equal(regions()[0].css.height,'auto');
});

test('A linked page copy preserves the public layout variant and points to its own content',()=>{
 const p=project(),bodyId=uuid(31),bodyKey='[data-studio-added="'+bodyId+'"]';
 p.patches['index.html'][bodyKey]={element:{kind:'snapshot',id:bodyId,x:0,y:0,w:600,h:100,
  snapshot:{tag:'main',attrs:{},styles:{},children:[{text:'Content'}]}}};
 const nav=stageM5(p,()=>addNavigationMaster(p,{name:'Navigation'})).output;
 stageM5(p,()=>addInstance(p,'index.html',nav.id));
 const layout=stageM5(p,()=>capturePublicLayout(p,'index.html','Portfolio')).output;
 const variant=stageM5(p,()=>addPublicLayoutVariant(p,layout.id,'Compact',{'max-width':'700px'})).output;
 stageM5(p,()=>applyPublicLayout(p,'index.html',layout.id,[bodyKey],variant.id));
 const copy=stageM5(p,()=>addHTMLPage(p,{name:'Linked copy',slug:'linked',mode:'duplicate',inheritCommon:true}));
 const [target]=p.pagePublicLayoutTargets['linked.html'];
 assert.notEqual(target,bodyKey);
 assert.equal(p.pagePublicLayouts['linked.html'],layout.id);
 assert.equal(p.pagePublicLayoutVariants['linked.html'],variant.id);
 assert.equal(p.patches['linked.html'][target].css['max-width'],'700px');
 stageM5(p,()=>updatePublicLayoutContent(p,layout.id,{'padding-left':'20px'}));
 assert.equal(p.patches['linked.html'][target].css['padding-left'],'20px');
 applyM5History(p,copy);
 assert.equal(p.pagePublicLayouts['linked.html'],undefined);
});

test('Removing layout zones migrates mappings or preserves detached content and is undoable',()=>{
 const p=project();
 const body=[{key:'#content',name:'Content',tag:'main'},{key:'#notes',name:'Notes',tag:'aside'}];
 p.patches['index.html']={'#content':{text:'First'},'#notes':{text:'Second'}};
 const nav=stageM5(p,()=>addNavigationMaster(p,{name:'Navigation'})).output;
 stageM5(p,()=>addInstance(p,p.entry,nav.id));
 const layout=stageM5(p,()=>capturePublicLayout(p,p.entry,'Portfolio',[nav.id],{linkSource:true,contentTargets:body})).output;
 const [content,notes]=layout.contentZones;
 stageM5(p,()=>updatePublicLayoutContent(p,layout.id,{'max-width':'700px'}));
 assert.deepEqual(publicLayoutZoneUsage(p,layout.id,notes.id),[{page:'index.html',targets:['#notes']}]);
 const merge=stageM5(p,()=>editPublicLayoutZone(p,layout.id,notes.id,{replacementId:content.id}));
 assert.deepEqual(p.pagePublicLayoutTargets['index.html'],{[content.id]:['#content','#notes']});
 applyM5History(p,merge);
 assert.deepEqual(p.pagePublicLayoutTargets['index.html'][notes.id],['#notes']);
 stageM5(p,()=>editPublicLayoutZone(p,layout.id,notes.id));
 stageM5(p,()=>editPublicLayoutZone(p,layout.id,content.id));
 assert.deepEqual(p.pagePublicLayoutTargets['index.html'],{});
 stageM5(p,()=>updatePublicLayoutContent(p,layout.id,{'max-width':'960px'}));
 assert.deepEqual(p.patches['index.html']['#notes'],{text:'Second',css:{'max-width':'700px'}});
 assert.deepEqual(p.patches['index.html']['#content'],{text:'First',css:{'max-width':'700px'}});
});

test('Editing a navigation master draft updates authored link labels and linked instances',()=>{
 const p=project();
 const {output:master}=stageM5(p,()=>addNavigationMaster(p,{name:'菜单'}));
 stageM5(p,()=>addInstance(p,'index.html',master.id));
 const draft=createComponentMasterDraft(p,master.id);
 draft.branch.patches[draft.page]['#link']={text:'新菜单文字'};
 Object.assign(draft.branch.patches[draft.page][draft.key].css,{'font-size':'24px','background-color':'rgb(12, 34, 56)'});
 const artwork=readComponentMasterArtwork(draft,{'#link':[0]});
 const change=stageM5(p,()=>replaceComponentMasterArtwork(p,master.id,artwork));
 assert.equal(p.components[0].nav.links[0].label,'新菜单文字');
 assert.equal(linked(p,'index.html').element.snapshot.children[0].children[0].text,'新菜单文字');
 assert.equal(p.components[0].nav.fontSize,24);
 assert.equal(p.components[0].nav.background,'#0c2238');
 applyM5History(p,change);
 assert.equal(p.components[0].nav.links[0].label,master.nav.links[0].label);
});

test('Nested page rename preserves its directory and blocks source references to the old file name',()=>{
 const p=project();
 const data=btoa('<img src="../picture.png" alt="">');
 p.files.push({path:'work/detail.html',data});
 p.patches['work/detail.html']={};
 p.pageNames={'work/detail.html':'作品详情'};
 p.files.push({path:'work/list.html',data:btoa('<a href="detail.html">Detail</a>')});
 assert.throws(()=>stageM5(p,()=>renameHTMLPage(p,'work/detail.html','project')),/仍|旧路径/);
 p.files.pop();
 p.files.push({path:'work/list.html',data:btoa('<a id="entry">Detail</a>')});
 p.patches['work/list.html']={'#entry':{attributes:{href:'./detail.html#summary'}}};
 const change=stageM5(p,()=>renameHTMLPage(p,'work/detail.html','project'));
 assert.equal(p.files.find(file=>file.path==='work/project.html').data,data);
 assert.equal(p.pageNames['work/project.html'],'作品详情');
 assert.equal(p.patches['work/list.html']['#entry'].attributes.href,'./project.html#summary');
 applyM5History(p,change);
 assert.equal(p.pageNames['work/detail.html'],'作品详情');
});

test('Homepage exchange moves authored bytes, managed links and editor views together',()=>{
 const p=project();
 const {output:master}=stageM5(p,()=>addNavigationMaster(p,{name:'菜单'}));
 stageM5(p,()=>addHTMLPage(p,{name:'Works',slug:'work',mode:'shared',masterId:master.id}));
 stageM5(p,()=>editNavigationMaster(p,master.id,{links:[
  {label:'原首页',href:'index.html'},{label:'作品',href:'work.html'}
 ]}));
 p.editorArtboards={'index.html':{x:5,y:20},'work.html':{x:40,y:8}};
 const before=structuredClone(p);
 const change=stageM5(p,()=>setHTMLHomepage(p,'work.html'));
 assert.equal(p.files.find(file=>file.path==='index.html').data,before.files.find(file=>file.path==='work.html').data);
 assert.deepEqual(p.components[0].nav.links.map(item=>item.href),['work.html','index.html']);
 assert.deepEqual(p.editorArtboards['index.html'],before.editorArtboards['work.html']);
 const history={...change};
 applyM5History(p,history);
 assert.deepEqual(p.editorArtboards,before.editorArtboards);
 assert.deepEqual(p.components,before.components);
 applyM5History(p,history,{forward:true});
 assert.deepEqual(p.editorArtboards['work.html'],before.editorArtboards['index.html']);
});

test('Page removal protects references and restores the exact removed page under undo',()=>{
 const p=project();
 stageM5(p,()=>addHTMLPage(p,{name:'Archive',slug:'archive'}));
 const original=p.files[0].data;
 p.files[0].data=btoa('<a href="./archive.html#item">Archive</a>');
 assert.throws(()=>stageM5(p,()=>deleteHTMLPage(p,'archive.html')),/index\.html 仍引用/);
 assert.equal(p.files.length,2);
 p.files[0].data=original;
 stageM5(p,()=>setHTMLPageGroup(p,'archive.html','案例'));
 const before=structuredClone(p);
 const change=stageM5(p,()=>deleteHTMLPage(p,'archive.html'));
 assert.equal(p.entry,'index.html');
 assert.equal(p.pageGroups,undefined);
 assert.deepEqual(p.files.map(file=>file.path),['index.html']);
 applyM5History(p,change);
 assert.deepEqual(p.files,before.files);
 assert.deepEqual(p.patches,before.patches);
 assert.deepEqual(p.pageGroups,before.pageGroups);
});

test('Page grouping is reversible presentation metadata and retains website file paths',()=>{
 const p=project();
 const paths=p.files.map(item=>item.path);
 const change=stageM5(p,()=>setHTMLPageGroup(p,'index.html',' 案例 '));
 assert.deepEqual(p.pageGroups,{'index.html':'案例'});
 assert.deepEqual(p.files.map(item=>item.path),paths);
 assert.equal(p.entry,'index.html');
 applyM5History(p,change);
 assert.equal(p.pageGroups,undefined);
 applyM5History(p,change,{forward:true});
 assert.deepEqual(p.pageGroups,{'index.html':'案例'});
 stageM5(p,()=>setHTMLPageGroup(p,'index.html',''));
 assert.equal(p.pageGroups,undefined);
});

test('Master draft can be passed through source validation without editing original pages or authored files',()=>{
 const p=project();
 const {output:master}=stageM5(p,()=>addCapturedComponent(p,{element:{kind:'snapshot',w:210,h:100,snapshot:{
  tag:'section',attrs:{},styles:{},children:[{text:'母版原文'}]
 }}},{name:'内容框'}));
 const collision='webcraft-component-draft-'+master.id+'.html';
 p.files.push({path:collision,data:p.files[0].data});
 p.pageOrder=['index.html',collision];
 const before=structuredClone(p),draft=createComponentMasterDraft(p,master.id);
 assert.notEqual(draft.page,collision);
 assert.equal(draft.branch.entry,draft.page);
 assert.equal(draft.branch.runScripts,false);
 draft.branch.patches[draft.page][draft.key].css.color='#ad2345';
 const artwork=readComponentMasterArtwork(draft);
 assert.equal(artwork.css.color,'#ad2345');
 assert.equal(artwork.componentRef,undefined);
 assert.deepEqual(p,before);
 assert.equal(draft.baseline.css.color,undefined);
 draft.branch.patches[draft.page][draft.key].design={deleted:true};
 assert.throws(()=>readComponentMasterArtwork(draft),/可见的根对象/);
});

test('Replacing master artwork keeps instance identity, layout and local text through undo and redo',()=>{
 const p=project();
 const art={element:{kind:'snapshot',x:0,y:0,w:120,h:44,snapshot:{
  tag:'section',attrs:{},styles:{},children:[{tag:'h2',attrs:{},styles:{},children:[{text:'原版标题'}]}]
 }}};
 const {output:master}=stageM5(p,()=>addCapturedComponent(p,art,{name:'标题区域'}));
 stageM5(p,()=>addInstance(p,'index.html',master.id,{x:32,y:48}));
 const key=Object.keys(p.patches['index.html'])[0];
 const patch=linked(p,'index.html');
 patch.element.parent='#container';
 patch.element.anchor={x:18,y:26};
 patch.componentRef.overrides.content={text:'此页标题'};
 patch.element.snapshot.children[0].children[0].text='此页标题';
 const next=structuredClone(art);
 next.element.snapshot.children[0].styles.color='#aa1144';
 next.element.snapshot.children[0].children[0].text='新版标题';
 const change=stageM5(p,()=>replaceComponentMasterArtwork(p,master.id,next));
 assert.equal(change.output,1);
 const fresh=p.patches['index.html'][key].element;
 assert.equal(fresh.parent,'#container');
 assert.deepEqual(fresh.anchor,{x:18,y:26});
 assert.deepEqual([fresh.x,fresh.y,fresh.w,fresh.h],[32,48,120,44]);
 assert.equal(fresh.snapshot.children[0].styles.color,'#aa1144');
 assert.equal(fresh.snapshot.children[0].children[0].text,'此页标题');
 const invalid=structuredClone(next);
 invalid.element.snapshot.children=[];
 assert.throws(()=>stageM5(p,()=>replaceComponentMasterArtwork(p,master.id,invalid)),/内容插槽/);
 assert.equal(p.patches['index.html'][key].element.snapshot.children[0].styles.color,'#aa1144');
 applyM5History(p,change);
 assert.equal(p.patches['index.html'][key].element.snapshot.children[0].styles.color,undefined);
 applyM5History(p,change,{forward:true});
 assert.equal(p.patches['index.html'][key].element.snapshot.children[0].styles.color,'#aa1144');
});

test('M5 shared navigation syncs three pages and detachment preserves local overrides under history',()=>{
 const p=project();
 const {before:first,after:second,output:master}=stageM5(p,()=>addNavigationMaster(p,{name:'Main Menu'}));
 const home=stageM5(p,()=>{p.patches['index.html']={};return addHTMLPage(p,{name:'Work',slug:'work',mode:'shared',masterId:master.id});});
 const about=stageM5(p,()=>addHTMLPage(p,{name:'About',slug:'about',mode:'shared',masterId:master.id}));
 const portfolio=stageM5(p,()=>addHTMLPage(p,{name:'Portfolio',slug:'portfolio',mode:'shared',masterId:master.id}));
 const workKey=Object.keys(p.patches['work.html'])[0],aboutKey=Object.keys(p.patches['about.html'])[0];
 assert.equal(linked(p,'work.html').componentRef.masterId,master.id);
 for(const page of ['work.html','about.html','portfolio.html']){
  const nav=linked(p,page);
  assert.equal(nav.element.flowEdge,'start','shared page navigation must reserve space above newly added content');
  assert.equal(nav.css.position,'relative');
  assert.equal(nav.css.width,'100%');
 }
 stageM5(p,()=>applyInstanceOverride(p,'work.html',workKey,{field:'height',value:111}));
 stageM5(p,()=>editNavigationMaster(p,master.id,{background:'#dcffee'}));
 assert.equal(linked(p,'work.html').design.height,111);
 assert.equal(linked(p,'about.html').element.snapshot.styles['background-color'],'#dcffee');
 stageM5(p,()=>detachInstance(p,'about.html',aboutKey));
 stageM5(p,()=>editNavigationMaster(p,master.id,{fontSize:22,
  links:[{label:'首页',href:'index.html'},{label:'作品',href:'work.html'},
   {label:'关于',href:'about.html'},{label:'新动态',href:'portfolio.html'}]}));
 assert.equal(linked(p,'work.html').element.snapshot.children.length,4);
 assert.equal(p.patches['about.html'][aboutKey].element.snapshot.children.length,3);
 assert.equal(linked(p,'work.html').design.height,111);
 assert.equal(linked(p,'portfolio.html').element.snapshot.children.length,4);
 validateSource(p);
 applyM5History(p,portfolio,{forward:false});
 assert.equal(p.files.some(f=>f.path==='portfolio.html'),false);
 applyM5History(p,portfolio,{forward:true});
 assert.equal(p.files.some(f=>f.path==='portfolio.html'),true);
 // Earlier history pair still round-trips a standalone component registry.
 const bare=project();
 applyM5History(bare,{before:first,after:second},{forward:true});
 assert.equal(bare.components[0].name,'Main Menu');
 assert.deepEqual(home.output,{path:'work.html',mode:'shared',instance:home.output.instance});
 assert.ok(about.after.files.some(f=>f.path==='about.html'));
 const independent=stageM5(p,()=>addHTMLPage(p,{name:'Press',slug:'press',mode:'independent',masterId:master.id}));
 const detached=p.patches['press.html'][independent.output.instance.key];
 assert.equal(detached.element.flowEdge,'start');
 assert.equal(detached.componentRef,undefined);

});
test('M5 portable component pack excludes unused private styles and detects conflicts',()=>{
 const p=project();
 const master=stageM5(p,()=>addNavigationMaster(p,{name:'Navigation'})).output;
 stageM5(p,()=>addHTMLPage(p,{name:'Work',slug:'work',mode:'shared',masterId:master.id}));
 const source={element:{kind:'vector',id:uuid(90),vector:shapeVector('rect'),x:10,y:10,w:200,h:160},css:{filter:'drop-shadow(1px 2px 4px #000000)'}};
 const first=stageM5(p,()=>saveProjectStyle(p,{name:'Visual',style:captureLayerStyle(source)})).output;
 stageM5(p,()=>saveProjectStyle(p,{name:'Private Unused',style:captureLayerStyle(source)}));
 // Assign an independently editable style copy to an unrelated vector layer.
 const key='[data-studio-added="'+uuid(90)+'"]';
 p.patches['index.html'][key]=source;
 stageM5(p,()=>applyProjectStyle(p,'index.html',key,first.id,applyLayerStyle));
 const output=packProjectComponents(p);
 assert.deepEqual(output.components.map(c=>c.name),['Navigation']);
 assert.deepEqual(output.styles.map(c=>c.name),['Visual']);
 assert.equal(output.files.length,0);
 assert.deepEqual(normalizeComponentPack(output),output);
 assert.equal(inspectPackConflicts(p,output).length,2);
 assert.throws(()=>importComponentPack(p,output),/同名资源/);
 const saved=addToMyLibrary(myLibraryEmpty(),{id:crypto.randomUUID(),name:'Nav from M5',category:'组件',
  pack:packProjectComponents(p,{components:[master.id],styles:[]})});
 assert.equal(normalizeMyLibrary(saved).items.length,1);
 const fresh=project();
 const result=stageM5(fresh,()=>importComponentPack(fresh,output));
 assert.equal(result.output.components.length,1);
 assert.equal(result.output.styles.length,1);
 assert.notEqual(result.output.components[0].id,master.id);
 assert.equal(fresh.patches['index.html']&&Object.keys(fresh.patches['index.html']).length,0);
 const renamed=stageM5(p,()=>importComponentPack(p,output,{allowRename:true}));
 assert.ok(renamed.output.components[0].name.includes('导入'));
 assert.notEqual(renamed.output.styles[0].id,first.id);
 validateSource(fresh);
});
test('M5 rejects malicious assets, unclosed dependencies, malformed refs and ID collision',()=>{
 const p=project(),master=stageM5(p,()=>addNavigationMaster(p,{name:'Menu'})).output;
 const valid=packProjectComponents(p,{components:[master.id],styles:[]});
 assert.throws(()=>normalizeComponentPack({...valid,files:[{path:'assets/secrets.png',data:'AAAA'}]}),/额外私有/);
 assert.throws(()=>normalizeComponentPack({...valid,components:[{...master,template:{
  element:{...master.template.element,snapshot:{tag:'iframe',attrs:{src:'https://bad.example'},styles:{},children:[]}}}}]}));
 assert.throws(()=>stageM5(p,()=>addHTMLPage(p,{name:'Evil',slug:'../../secrets',mode:'blank'})));
 assert.equal(p.files.length,1);
 assert.throws(()=>stageM5(p,()=>editNavigationMaster(p,master.id,{links:[{label:'bad',href:'data:text/html,evil'}]})));
 assert.equal(p.components[0].nav.links.length,3);
});

test('M5 image dependency closure survives conflicts with independent asset IDs and blocks missing binaries',()=>{
 const p=project(),png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO//jWUAAAAASUVORK5CYII=';
 p.files.push({path:'assets/image.png',data:png});
 const picture={element:{kind:'image',id:uuid(22),src:'assets/image.png',x:20,y:30,w:80,h:80}};
 const key='[data-studio-added="'+uuid(22)+'"]';
 p.patches['index.html'][key]=picture;
 const {output:master}=stageM5(p,()=>promoteSelectedMaster(p,'index.html',key,{name:'Hero Logo',category:'图形'}));
 const pack=packProjectComponents(p);
 assert.deepEqual(pack.files.map(x=>x.path),['assets/image.png']);
 assert.equal(pack.components[0].template.element.src,'assets/image.png');
 assert.throws(()=>normalizeComponentPack({...pack,files:[]}),/缺失图片依赖/);
 const fresh=project();
 fresh.files.push({path:'assets/image.png',data:Buffer.from('different byte content').toString('base64')});
 const imported=stageM5(fresh,()=>importComponentPack(fresh,pack)).output.components[0];
 assert.ok(imported.template.element.src.startsWith('assets/m5-'));
 assert.notEqual(imported.template.element.src,'assets/image.png');
 assert.equal(fresh.files.find(f=>f.path===imported.template.element.src).data,png);
 const instance=addInstance(fresh,'index.html',imported.id,{x:0,y:0});
 assert.equal(fresh.patches['index.html'][instance.key].element.src,imported.template.element.src);
 validateSource(fresh);
 const clean=project();
 stageM5(clean,()=>importComponentPack(clean,pack));
 stageM5(clean,()=>importComponentPack(clean,pack,{allowRename:true}));
 assert.equal(clean.files.filter(f=>f.path==='assets/image.png').length,1);
});
test('M5 local style edits on a linked instance survive unrelated master updates',()=>{
 const p=project(),master=stageM5(p,()=>addNavigationMaster(p,{name:'Shared'})).output;
 const key=stageM5(p,()=>addInstance(p,'index.html',master.id)).output.key;
 p.patches['index.html'][key].css={'filter':'drop-shadow(1px 1px 2px black)','background-color':'#ddeeff'};
 stageM5(p,()=>editNavigationMaster(p,master.id,{fontSize:24}));
 assert.equal(p.patches['index.html'][key].css.filter,'drop-shadow(1px 1px 2px black)');
 assert.equal(p.patches['index.html'][key].css['background-color'],'#ddeeff');
 stageM5(p,()=>editNavigationMaster(p,master.id,{fontSize:27}));
 assert.equal(p.patches['index.html'][key].css.filter,'drop-shadow(1px 1px 2px black)');
 assert.equal(p.patches['index.html'][key].componentRef.overrides.css['background-color'],'#ddeeff');
});

test('M5 component package includes CSS background image dependencies and remaps conflicting imported styles',()=>{
 const p=project();
 const image='assets/backdrop.png',png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO//jWUAAAAASUVORK5CYII=';
 p.files.push({path:image,data:png});
 const target={element:{kind:'vector',id:uuid(55),vector:shapeVector('rect'),x:0,y:0,w:200,h:160},
  css:{'background-image':'url("assets/backdrop.png")'}};
 const key='[data-studio-added="'+uuid(55)+'"]';
 p.patches['index.html'][key]=target;
 const preset=stageM5(p,()=>saveProjectStyle(p,{name:'Wallpaper',style:captureLayerStyle(target)})).output;
 stageM5(p,()=>applyProjectStyle(p,'index.html',key,preset.id,applyLayerStyle));
 const pkg=packProjectComponents(p);
 assert.deepEqual(pkg.styles.map(s=>s.name),['Wallpaper']);
 assert.deepEqual(pkg.files.map(f=>f.path),[image]);
 assert.throws(()=>normalizeComponentPack({...pkg,files:[]}),/缺失图片依赖/);
 const missing=project();
 assert.throws(()=>stageM5(missing,()=>importComponentPack(missing,{...pkg,files:[]})));
 assert.equal(missing.componentStyles?.length||0,0);
 const newProject=project();
 newProject.files.push({path:image,data:Buffer.from('different bytes').toString('base64')});
 const imported=stageM5(newProject,()=>importComponentPack(newProject,pkg)).output;
 const copied=imported.styles[0].style.css['background-image'];
 assert.match(copied,/^url\("assets\/m5-[0-9a-f-]+\.png"\)$/);
 assert.ok(newProject.files.find(f=>copied.includes(f.path)&&f.data===png));
 assert.notEqual(copied,preset.style.css['background-image']);
 validateSource(newProject);
 const malicious={...pkg,styles:[{...pkg.styles[0],style:{...pkg.styles[0].style,
  css:{'background-image':'url("https://example.com/no.png")'}}}]};
 assert.throws(()=>normalizeComponentPack(malicious),/无法安全携带/);
});

test('M5 reusable master captures CSS image dependencies and keeps the link valid after asset name conflicts',()=>{
 const p=project(),png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO//jWUAAAAASUVORK5CYII=';
 p.files.push({path:'assets/banner.png',data:png});
 const key='[data-studio-added="'+uuid(111)+'"]';
 p.patches['index.html'][key]={element:{kind:'vector',id:uuid(111),vector:shapeVector('rect'),x:5,y:5,w:200,h:160},
  css:{'background-image':'url("assets/banner.png")'}};
 const master=stageM5(p,()=>promoteSelectedMaster(p,'index.html',key,{name:'Banner Master'})).output;
 const pack=packProjectComponents(p);
 assert.deepEqual(pack.files.map(f=>f.path),['assets/banner.png']);
 const fresh=project();
 fresh.files.push({path:'assets/banner.png',data:Buffer.from('different-content').toString('base64')});
 const imported=stageM5(fresh,()=>importComponentPack(fresh,pack)).output.components[0];
 assert.equal(imported.name,'Banner Master');
 assert.match(imported.template.css['background-image'],/^url\("assets\/m5-.*\.png"\)$/);
 const used=fresh.files.find(f=>imported.template.css['background-image'].includes(f.path));
 assert.equal(used.data,png);
 const clone=stageM5(fresh,()=>addInstance(fresh,'index.html',imported.id)).output;
 assert.equal(fresh.patches['index.html'][clone.key].css['background-image'],imported.template.css['background-image']);
 validateSource(fresh);
});

test('M5 duplicates whole HTML page with independent vector and text identities, detached master links and reversible history',()=>{
 const p=project(),nav=stageM5(p,()=>addNavigationMaster(p,{name:'Shared Nav'})).output;
 const key=stageM5(p,()=>addInstance(p,'index.html',nav.id,{x:12,y:8})).output.key;
 const shapeKey='[data-studio-added="'+uuid(88)+'"]';
 p.patches['index.html'][shapeKey]={element:{kind:'vector',id:uuid(88),vector:shapeVector('rect'),x:20,y:40,w:200,h:160},css:{filter:'drop-shadow(2px 3px 4px black)'}};
 const original=structuredClone(p.patches['index.html']);
 const copied=stageM5(p,()=>addHTMLPage(p,{name:'Complete Copy',slug:'copy',mode:'duplicate'}));
 assert.equal(copied.output.copiedObjects,2);
 assert.equal(p.entry,'copy.html');
 assert.equal(p.files.find(f=>f.path==='copy.html').data,p.files.find(f=>f.path==='index.html').data);
 assert.equal(Object.keys(p.patches['copy.html']).length,2);
 const separate=Object.entries(p.patches['copy.html']);
 assert.equal(separate.filter(([,patch])=>patch.componentRef).length,0);
 assert.ok(separate.every(([key,patch])=>key==='[data-studio-added="'+patch.element.id+'"]'));
 assert.ok(separate.every(([key])=>!Object.hasOwn(original,key)));
 const copiedVector=separate.find(([,patch])=>patch.element.kind==='vector')[1];
 assert.deepEqual(copiedVector.element.vector,original[shapeKey].element.vector);
 assert.equal(copiedVector.css.filter,original[shapeKey].css.filter);
 assert.equal(copiedVector.element.x,20);
 copiedVector.element.vector.paths[0].fill='#ffffff';
 assert.equal(original[shapeKey].element.vector.paths[0].fill,'#8ba878');
 stageM5(p,()=>editNavigationMaster(p,nav.id,{fontSize:29}));
 assert.equal(p.patches['index.html'][key].element.snapshot.styles['font-size'],'29px');
 assert.equal(separate.find(([,patch])=>patch.element.kind==='snapshot')[1].element.snapshot.styles['font-size'],'16px');
 assert.doesNotThrow(()=>validateSource(p));
 applyM5History(p,copied,{forward:false});
 assert.equal(p.files.some(file=>file.path==='copy.html'),false);
 assert.equal(p.entry,'index.html');
 applyM5History(p,copied,{forward:true});
 assert.equal(p.files.some(file=>file.path==='copy.html'),true);
 assert.equal(p.entry,'copy.html');
 assert.doesNotThrow(()=>validateSource(p));
});
test('M5 entire-page duplicate rejects missing cross-directory source and name collision without mutation',()=>{
 const p=project();
 assert.throws(()=>stageM5(p,()=>addHTMLPage(p,{name:'Duplicate',slug:'index',mode:'duplicate'})),/已存在/);
 assert.equal(p.files.length,1);
 p.files.push({path:'sub/site.html',data:p.files[0].data});p.patches['sub/site.html']={};p.entry='sub/site.html';
 assert.throws(()=>stageM5(p,()=>duplicateHTMLPage(p,'bad.html')),/同目录/);
 assert.equal(p.files.some(f=>f.path==='bad.html'),false);
 const copy=stageM5(p,()=>addHTMLPage(p,{name:'Work',slug:'work',mode:'duplicate'}));
 assert.equal(copy.output.path,'sub/work.html');
 assert.equal(p.files.find(file=>file.path==='sub/work.html').data,p.files.find(file=>file.path==='sub/site.html').data);
});

test('M5 page order and safe rename keep shared and detached navigation targets, page identity and reversible file bytes',async()=>{
 const {moveHTMLPage,renameHTMLPage}=await import('../src/m5-project-ops.js');
 const {sourcePages}=await import('../src/source-project.js');
 const p=project(),master=stageM5(p,()=>addNavigationMaster(p,{name:'Ordered Header'})).output;
 stageM5(p,()=>addInstance(p,'index.html',master.id,{x:0,y:0}));
 stageM5(p,()=>addHTMLPage(p,{name:'Works',slug:'works',mode:'shared',masterId:master.id}));
 const detached=stageM5(p,()=>addHTMLPage(p,{name:'About',slug:'about',mode:'independent',masterId:master.id}));
 const aboutKey=detached.output.instance.key;
 const workKey=Object.keys(p.patches['works.html'])[0];
 const aboutBefore=structuredClone(p.patches['about.html'][aboutKey]);
 assert.equal(aboutBefore.componentRef,undefined);
 stageM5(p,()=>editNavigationMaster(p,master.id,{links:[
  {label:'主页',href:'index.html'},{label:'作品',href:'works.html'},{label:'关于',href:'about.html'}
 ]}));
 const orderBefore=sourcePages(p);
 assert.deepEqual(orderBefore,['index.html','works.html','about.html']);
 const moved=stageM5(p,()=>moveHTMLPage(p,'about.html',-1));
 assert.deepEqual(sourcePages(p),['index.html','about.html','works.html']);
 assert.throws(()=>stageM5(p,()=>moveHTMLPage(p,'index.html',-1)),/边界/);
 p.editorArtboards={'works.html':{x:370,y:72},'about.html':{x:0,y:420}};
 p.editorLastWebsitePage='works.html';
 const renamed=stageM5(p,()=>renameHTMLPage(p,'works.html','portfolio'));
 assert.deepEqual(p.editorArtboards,{'portfolio.html':{x:370,y:72},'about.html':{x:0,y:420}});
 assert.equal(p.editorLastWebsitePage,'portfolio.html');
 assert.deepEqual(sourcePages(p),['index.html','about.html','portfolio.html']);
 assert.equal(p.entry,'about.html');
 assert.ok(!p.files.some(f=>f.path==='works.html'));
 assert.equal(p.files.some(f=>f.path==='portfolio.html'),true);
 assert.equal(p.components[0].nav.links[1].href,'portfolio.html');
 assert.equal(p.patches['portfolio.html'][workKey].element.snapshot.children[1].attrs.href,'portfolio.html');
 assert.equal(p.patches['about.html'][aboutKey].element.snapshot.children[1].attrs.href,'portfolio.html');
 assert.doesNotThrow(()=>validateSource(p));
 p.editorArtboards['portfolio.html'].x=400;
 applyM5History(p,renamed,{forward:false});
 assert.deepEqual(p.editorArtboards,{'works.html':{x:400,y:72},'about.html':{x:0,y:420}});
 assert.equal(p.editorLastWebsitePage,'works.html');
 assert.deepEqual(sourcePages(p),['index.html','about.html','works.html']);
 assert.equal(p.files.some(f=>f.path==='works.html'),true);
 assert.equal(p.components[0].nav.links[1].href,'works.html');
 assert.equal(p.patches['about.html'][aboutKey].element.snapshot.children[1].attrs.href,'works.html');
 applyM5History(p,moved,{forward:false});
 assert.deepEqual(sourcePages(p),['index.html','works.html','about.html']);
 applyM5History(p,moved,{forward:true});
 assert.deepEqual(sourcePages(p),['index.html','about.html','works.html']);
 applyM5History(p,renamed,{forward:true});
 assert.deepEqual(p.editorArtboards,{'portfolio.html':{x:400,y:72},'about.html':{x:0,y:420}});
 assert.deepEqual(sourcePages(p),['index.html','about.html','portfolio.html']);
});
test('M5 page rename fails closed on author-owned HTML references and rolls back without damaging files',async()=>{
 const {renameHTMLPage}=await import('../src/m5-project-ops.js');
 const p=project(),master=stageM5(p,()=>addNavigationMaster(p,{name:'Links'})).output;
 stageM5(p,()=>addHTMLPage(p,{name:'Works',slug:'works',mode:'shared',masterId:master.id}));
 const copy=structuredClone(p);
 p.files.find(f=>f.path==='index.html').data=Buffer.from('<a href="works.html">Works</a>').toString('base64');
 const pre=structuredClone(p);
 assert.throws(()=>stageM5(p,()=>renameHTMLPage(p,'works.html','portfolio')),/安全文件更名/);
 assert.deepEqual(p,pre);
 assert.ok(!p.files.some(f=>f.path==='portfolio.html'));
 assert.throws(()=>stageM5(p,()=>renameHTMLPage(p,'works.html','index')),/已被占用/);
 assert.equal(p.files.find(f=>f.path==='index.html').data,pre.files.find(f=>f.path==='index.html').data);
});
