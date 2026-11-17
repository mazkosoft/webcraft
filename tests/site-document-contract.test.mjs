import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {newPage,newProject,createNode} from '../src/model.js';
import {SITE_DOCUMENT_FORMAT,SITE_DOCUMENT_VERSION,
 projectLegacySite,validateProjectedSite,restoreUnchangedLegacyProject} from '../src/site-document-contract.js';

const encoded=value=>Buffer.from(value).toString('base64');
function freeformFixture(){
 const project=newProject('M1 兼容性');
 const parent=createNode('container',{name:'正文框'});
 const child=createNode('heading',{parentId:parent.id,name:'欢迎'});
 project.pages[0].nodes.push(parent,child);
 project.pages.push(newPage('关于','about.html'));
 project.assets.push({id:'image-1',name:'Photo',data:'data:image/png;base64,YWJjZA==',width:32,height:24,size:4});
 return project;
}
function sourceFixture(){
 return {id:'source-example',name:'Imported website',entry:'index.html',runScripts:false,patches:{
  'index.html':{'#hero':{text:'Edited',css:{color:'#f00'}},'[data-studio-added="note"]':{element:{kind:'text',id:'note',x:10,y:20,w:100,h:40,text:'Hello'}}},
  'about.html':{'#hero':{text:'About'}}
 },files:[
  {path:'index.html',data:encoded('<html><body><h1 id="hero">Home</h1></body></html>')},
  {path:'about.html',data:encoded('<html><body><h1 id="hero">About</h1></body></html>')},
  {path:'assets/icon.svg',data:encoded('<svg xmlns="http://www.w3.org/2000/svg"></svg>')},
  {path:'styles/site.css',data:encoded('h1{color:red}')}
 ]};
}

test('M1-01a projects freeform pages, nested nodes, appearances, and assets with stable IDs',()=>{
 const legacy=freeformFixture(),before=structuredClone(legacy);
 const a=projectLegacySite(legacy,'freeform');
 const b=projectLegacySite(legacy,'freeform');
 assert.equal(a.format,SITE_DOCUMENT_FORMAT);assert.equal(a.version,SITE_DOCUMENT_VERSION);
 assert.equal(a.mode,'read-only-projection');assert.equal(a.origin.engine,'freeform');
 assert.deepEqual(a.pages.map(p=>p.path),['index.html','about.html']);
 assert.equal(a.pages[0].coverage,'complete-freeform-nodes');
 assert.equal(a.pages[0].nodes[1].kind,'element');
 assert.equal(a.pages[0].nodes[0].kind,'frame');
 assert.equal(a.pages[0].nodes[1].parentId,a.pages[0].nodes[0].id);
 assert.equal(a.appearances.length,2);assert.equal(a.assets.length,1);
 assert.deepEqual(a.pages.map(p=>p.id),b.pages.map(p=>p.id));
 assert.deepEqual(a.pages[0].nodes.map(n=>n.id),b.pages[0].nodes.map(n=>n.id));
 assert.deepEqual(legacy,before,'projection must not mutate legacy editor data');
 assert.deepEqual(restoreUnchangedLegacyProject(a),before);
 assert.deepEqual(validateProjectedSite(a),a);
});

test('M1-01a source projection explicitly indexes overlays, not the entire DOM',()=>{
 const legacy=sourceFixture(),before=structuredClone(legacy);
 const view=projectLegacySite(legacy,'source');
 assert.equal(view.origin.engine,'source');
 assert.equal(view.origin.identity.includes('not-stable-across-renames'),true);
 assert.deepEqual(view.pages.map(p=>p.path),['index.html','about.html']);
 assert.equal(view.site.entry,'index.html');
 assert.equal(view.pages[0].coverage,'patched-elements-only');
 assert.notEqual(view.pages[0].nodes[0].id,view.pages[1].nodes[0].id,'same selector on different pages must not collide');
 assert.equal(view.pages[0].nodes[1].legacyType,'text');
 assert.ok(view.appearances.some(a=>a.properties.css?.color==='#f00'));
 assert.deepEqual(view.assets.map(a=>a.path),['assets/icon.svg','styles/site.css']);
 assert.equal(view.components.length,0,'no invented shared components');
 assert.deepEqual(restoreUnchangedLegacyProject(view),before);
 assert.deepEqual(legacy,before);
});

test('M1-01a preserves real three-page imported site files and page identity',()=>{
 const root=resolve('tests/fixtures/m0/site-b');
 const paths=[];
 function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true})){
  const full=join(dir,item.name);
  if(item.isDirectory())walk(full);else if(item.isFile())paths.push(relative(root,full).replaceAll('\\','/'));
 }}
 walk(root);paths.sort();
 const legacy={id:'fixture-b',name:'Fixture B',entry:'index.html',runScripts:false,patches:{},
  files:paths.map(path=>({path,data:readFileSync(join(root,path)).toString('base64')}))};
 const view=projectLegacySite(legacy,'source');
 assert.deepEqual(view.pages.map(p=>p.path),['index.html','about.html','works.html']);
 assert.equal(view.pages.every(p=>p.nodes.length===0&&p.coverage==='patched-elements-only'),true);
 assert.ok(view.assets.some(a=>a.path==='assets/logo.svg'));
 assert.deepEqual(restoreUnchangedLegacyProject(view),legacy);
});

test('M1-01a read-only projection rejects stealth edits instead of dropping them on export',()=>{
 const view=projectLegacySite(freeformFixture(),'freeform');
 const edited=structuredClone(view);
 edited.pages[0].nodes[0].name='Unsaved edit';
 assert.throws(()=>restoreUnchangedLegacyProject(edited),/只读投影已被修改/);
 const changedSnapshot=structuredClone(view);
 changedSnapshot.legacySnapshot.name='Different';
 assert.throws(()=>restoreUnchangedLegacyProject(changedSnapshot),/只读投影已被修改/);
 const badVersion=structuredClone(view);badVersion.version=99;
 assert.throws(()=>validateProjectedSite(badVersion),/版本不受支持/);
 const unsupported=structuredClone(view);unsupported.mode='editable';
 assert.throws(()=>restoreUnchangedLegacyProject(unsupported),/格式或版本不受支持/);
 const restored=restoreUnchangedLegacyProject(view);restored.pages[0].name='Changed';
 assert.notEqual(restored.pages[0].name,view.legacySnapshot.pages[0].name,'restore must return detached copy');
});

test('M1-01a read-only projections survive JSON transport without becoming writable models',()=>{
 for(const [fixture,engine] of [[freeformFixture(),'freeform'],[sourceFixture(),'source']]){
  const original=fixture;
  const view=projectLegacySite(original,engine);
  const transported=JSON.parse(JSON.stringify(view));
  assert.deepEqual(validateProjectedSite(transported),transported);
  assert.deepEqual(restoreUnchangedLegacyProject(transported),original);
  transported.origin.identity='unverified';
  assert.throws(()=>validateProjectedSite(transported),/只读投影已被修改/);
 }
});

test('M1-01a cannot bypass existing legacy validation',()=>{
 assert.throws(()=>projectLegacySite(freeformFixture(),'unknown'),/工程类型/);
 const badFreeform=freeformFixture();badFreeform.pages[0].nodes[0].parentId=badFreeform.pages[0].nodes[1].id;
 assert.throws(()=>projectLegacySite(badFreeform,'freeform'),/格式不正确/);
 const badSource=sourceFixture();badSource.files.push({...badSource.files[0]});
 assert.throws(()=>projectLegacySite(badSource,'source'),/重复文件/);
 assert.throws(()=>projectLegacySite(null,'source'));
});
