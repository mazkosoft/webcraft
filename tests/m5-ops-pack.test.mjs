import test from 'node:test';
import assert from 'node:assert/strict';
import {stageM5,applyM5History,addNavigationMaster,addHTMLPage,
 editNavigationMaster,applyInstanceOverride,detachInstance,saveProjectStyle,applyProjectStyle,promoteSelectedMaster,addInstance} from '../src/m5-project-ops.js';
import {packProjectComponents,normalizeComponentPack,importComponentPack,
 myLibraryEmpty,addToMyLibrary,normalizeMyLibrary,inspectPackConflicts} from '../src/m5-resource-pack.js';
import {validateSource} from '../src/source-project.js';
import {captureLayerStyle,applyLayerStyle} from '../src/style-clipboard.js';
import {shapeVector} from '../src/drawing.js';

const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const project=()=>({id:uuid(70),name:'M5 fixtures',entry:'index.html',
 files:[{path:'index.html',data:Buffer.from('<!doctype html><html><body></body></html>').toString('base64')}],
 patches:{'index.html':{}}});
const linked=(project,page)=>Object.values(project.patches[page]).find(p=>p.componentRef);

test('M5 shared navigation syncs three pages and detachment preserves local overrides under history',()=>{
 const p=project();
 const {before:first,after:second,output:master}=stageM5(p,()=>addNavigationMaster(p,{name:'Main Menu'}));
 const home=stageM5(p,()=>{p.patches['index.html']={};return addHTMLPage(p,{name:'Work',slug:'work',mode:'shared',masterId:master.id});});
 const about=stageM5(p,()=>addHTMLPage(p,{name:'About',slug:'about',mode:'shared',masterId:master.id}));
 const portfolio=stageM5(p,()=>addHTMLPage(p,{name:'Portfolio',slug:'portfolio',mode:'shared',masterId:master.id}));
 const workKey=Object.keys(p.patches['work.html'])[0],aboutKey=Object.keys(p.patches['about.html'])[0];
 assert.equal(linked(p,'work.html').componentRef.masterId,master.id);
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
