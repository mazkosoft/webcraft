import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceFiles,sourcePages,validateSource} from '../src/source-project.js';
import {siteThemeMarker} from '../src/site-design-theme.js';
import {packProjectComponents,normalizeComponentPack,importComponentPack} from '../src/m5-resource-pack.js';
import {stageM5,applyM5History} from '../src/m5-project-ops.js';
import {createMasterFromPatch} from '../src/m5-component-model.js';
import {styleCatalog,stylePages} from '../src/css-source.js';
import {applySourceHistoryChange} from '../src/source-history-operations.js';
import {planSiteCursor} from '../src/site-cursor.js';
import {applyDefaultSiteStyle,siteStyleDefaults,starterSiteFiles,starterSiteStyleNames} from '../src/site-style-defaults.js';

const stylePage='webcraft-style-board.html';
const file=(path,data)=>({path,data:Buffer.from(data).toString('base64')});
const page=(path,linked=false)=>file(path,`<!doctype html><html><head>${linked?'<link rel="stylesheet" href="webcraft-theme.css">':''}</head><body></body></html>`);
const model=()=>({
 id:'style-fixture',name:'Semantic defaults',entry:'index.html',editorStylePage:stylePage,
 pageOrder:['index.html','untouched.html'],patches:{},files:[
  page('index.html',true),page('untouched.html'),page(stylePage,true),
  file('webcraft-theme.css',siteThemeMarker+'\n:root{--webcraft-default-frame:hs-style-panel;--webcraft-default-button:missing;--webcraft-default-secondary:hs-style-secondary}\n.hs-style-panel{background-color:#cddbe8}.hs-style-secondary{color:#ddd}')
 ]
});

test('named defaults only apply to newly created role objects on connected website pages',()=>{
 const project=model();
 const item=()=>({element:{kind:'snapshot',snapshot:{tag:'section',attrs:{class:'authored'}}}});
 assert.deepEqual(siteStyleDefaults(project,'index.html'),{frame:'hs-style-panel',secondary:'hs-style-secondary'});
 const frame=item();
 applyDefaultSiteStyle(project,'index.html',frame);
 assert.equal(frame.attributes.class,'authored hs-style-panel');
 for(const path of ['untouched.html',stylePage]){
  const unstyled=item();applyDefaultSiteStyle(project,path,unstyled);
  assert.deepEqual(unstyled,item());
 }
});

test('editor artboard remains portable as source and is excluded from the public page list and website',()=>{
 const project=model();project.entry=stylePage;
 assert.deepEqual(sourcePages(validateSource(project)),['index.html','untouched.html']);
 assert.ok(sourceFiles(project)[stylePage]);
 assert.ok(!sourceFiles(project,{mode:'static'})[stylePage]);
 assert.ok(!sourceFiles(project,{mode:'runtime'})[stylePage]);
 assert.throws(()=>validateSource({...project,editorStylePage:'index.html'}),/样式画板文件名/);
});

test('a component package carries only linked style dependencies and remaps collisions',()=>{
 const origin=model();
 origin.components=[createMasterFromPatch({element:{kind:'snapshot',x:0,y:0,w:200,h:100,
  snapshot:{tag:'section',attrs:{class:'hs-style-panel'},styles:{},children:[{text:'Panel'}]}}},
 {id:crypto.randomUUID(),name:'Panel'})];
 const pack=packProjectComponents(origin,{components:origin.components.map(master=>master.id)});
 assert.deepEqual(Object.keys(pack.siteStyles),['hs-style-panel']);
 assert.throws(()=>normalizeComponentPack({...pack,siteStyles:{}}),/依赖缺失/);
 const target=model();
 const history=stageM5(target,()=>importComponentPack(target,pack),{includeStyleDependencies:true});
 const name=history.output.components[0].template.element.snapshot.attrs.class;
 assert.notEqual(name,'hs-style-panel');
 const rule=styleCatalog(target).find(rule=>rule.selector==='.'+name);
 assert.equal(rule.css['background-color'],'#cddbe8');
 assert.ok(stylePages(target,rule.key).includes('untouched.html'));
 assert.equal(siteStyleDefaults(target).frame,'hs-style-panel');
 applyM5History(target,history);
 assert.ok(!styleCatalog(target).some(rule=>rule.selector==='.'+name));
 assert.equal(stylePages(target,'webcraft-theme.css').includes('untouched.html'),false);
 applyM5History(target,history,{forward:true});
 assert.ok(styleCatalog(target).some(rule=>rule.selector==='.'+name));
});

test('a blank website gets editable starter roles and independent optional cursors',()=>{
 const project={id:'starter',name:'Starter',entry:'index.html',files:[page('index.html')],patches:{}};
 project.files=starterSiteFiles(project);
 assert.deepEqual(siteStyleDefaults(project,'index.html'),starterSiteStyleNames);
 const asset=file('assets/webcraft-cursor-fixture.png','Cursor fixture');
 const change=planSiteCursor(project,asset);
 applySourceHistoryChange(project,change,{forward:true});
 assert.match(styleCatalog(project).find(rule=>rule.selector===':root:where(html)').css.cursor,/webcraft-cursor-fixture/);
 assert.ok(sourceFiles(project,{mode:'static'})[asset.path]);
 applySourceHistoryChange(project,change);
 assert.equal(project.files.some(file=>file.path===asset.path),false);
 assert.deepEqual(siteStyleDefaults(project,'index.html'),starterSiteStyleNames);
});
