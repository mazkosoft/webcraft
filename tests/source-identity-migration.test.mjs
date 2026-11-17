import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
import {SOURCE_IDENTITY_FORMAT,SOURCE_IDENTITY_VERSION,
 createSourceIdentityLedger,validateSourceIdentityLedger,migrateSourceIdentityLedger} from '../src/source-identity-migration.js';
import {projectLegacySite,validateProjectedSite,restoreUnchangedLegacyProject} from '../src/site-document-contract.js';

const file=(path,html)=>({path,data:Buffer.from(html).toString('base64')});
const html='<html><body><h1 id="headline">Hello</h1><p>Body</p></body></html>';
const fixture=(id='site-A')=>({
 id,name:'M1 identity fixture',entry:'index.html',runScripts:false,
 files:[file('index.html',html),file('about.html',html)],
 patches:{'index.html':{'#headline':{text:'Homepage'}},
 'about.html':{'#headline':{text:'Biography'},p:{css:{color:'#123456'}}}}
});
const ids=()=>{let n=0;return ()=>('uuid-test-'+String(++n).padStart(8,'0'));};

test('M1-01c creates a standalone versioned ledger with unique cross-page and node IDs',()=>{
 const input=fixture(),before=structuredClone(input),ledger=createSourceIdentityLedger(input,{idFactory:ids()});
 assert.equal(ledger.format,SOURCE_IDENTITY_FORMAT);
 assert.equal(ledger.version,SOURCE_IDENTITY_VERSION);
 assert.equal(ledger.projectId,input.id);
 assert.deepEqual(Object.keys(ledger.pages),['index.html','about.html']);
 const all=Object.values(ledger.pages).flatMap(p=>[p.id,...Object.values(p.nodes)]);
 assert.equal(new Set(all).size,all.length);
 assert.deepEqual(input,before,'live source project must not change');
 assert.deepEqual(validateSourceIdentityLedger(input,ledger),ledger);
});

test('M1-01c explicit byte-identical page rename preserves page, node and appearance IDs',()=>{
 const before=fixture(),ledger=createSourceIdentityLedger(before,{idFactory:ids()});
 const after=structuredClone(before);
 after.files.find(f=>f.path==='about.html').path='bio.html';
 after.patches['bio.html']=after.patches['about.html'];delete after.patches['about.html'];
 const result=migrateSourceIdentityLedger(before,after,ledger,{pageRenames:{'about.html':'bio.html'},idFactory:ids()});
 assert.deepEqual(result.unresolved,[]);assert.deepEqual(result.retired,[]);assert.equal(result.requiresReview,false);
 assert.equal(result.ledger.pages['bio.html'].id,ledger.pages['about.html'].id);
 assert.equal(result.ledger.pages['bio.html'].nodes['#headline'],ledger.pages['about.html'].nodes['#headline']);
 assert.equal(result.ledger.pages['bio.html'].nodes.p,ledger.pages['about.html'].nodes.p);
 const oldView=projectLegacySite(before,'source',{identityLedger:ledger});
 const newView=projectLegacySite(after,'source',{identityLedger:result.ledger});
 const oldPage=oldView.pages.find(p=>p.path==='about.html'),newPage=newView.pages.find(p=>p.path==='bio.html');
 assert.equal(oldPage.id,newPage.id);assert.equal(oldPage.nodes[0].id,newPage.nodes[0].id);
 assert.equal(oldPage.nodes[1].appearanceId,newPage.nodes[1].appearanceId);
 assert.deepEqual(validateProjectedSite(newView),newView);
 assert.deepEqual(restoreUnchangedLegacyProject(newView),after);
 assert.deepEqual(validateProjectedSite(JSON.parse(JSON.stringify(newView))),JSON.parse(JSON.stringify(newView)));
});

test('M1-01c copying an identical HTML page never mistakes it for a rename',()=>{
 const before=fixture(),ledger=createSourceIdentityLedger(before,{idFactory:ids()});
 const after=structuredClone(before);
 after.files.push({...after.files[1],path:'copy.html'});
 after.patches['copy.html']=structuredClone(after.patches['about.html']);
 let n=1000;const result=migrateSourceIdentityLedger(before,after,ledger,{idFactory:()=>('uuid-extra-'+(++n))});
 assert.notEqual(result.ledger.pages['copy.html'].id,ledger.pages['about.html'].id);
 assert.notEqual(result.ledger.pages['copy.html'].nodes.p,ledger.pages['about.html'].nodes.p);
 assert.equal(result.ledger.pages['about.html'].id,ledger.pages['about.html'].id);
});

test('M1-01c changed external DOM does not silently inherit selector IDs',()=>{
 const before=fixture(),ledger=createSourceIdentityLedger(before,{idFactory:ids()});
 const after=structuredClone(before);
 after.files[1]=file('about.html','<html><body><p>Inserted sibling</p><h1 id="headline">Hello</h1><p>Body</p></body></html>');
 let n=500;const result=migrateSourceIdentityLedger(before,after,ledger,{idFactory:()=>('uuid-changed-'+(++n))});
 assert.equal(result.ledger.pages['about.html'].id,ledger.pages['about.html'].id);
 assert.notEqual(result.ledger.pages['about.html'].nodes.p,ledger.pages['about.html'].nodes.p);
 assert.notEqual(result.ledger.pages['about.html'].nodes['#headline'],ledger.pages['about.html'].nodes['#headline']);
 assert.deepEqual(result.unresolved.map(x=>x.selector).sort(),['#headline','p']);
 assert.equal(result.unresolved.every(x=>x.reason==='source-changed-unverified'),true);
 assert.equal(result.requiresReview,true,'external source change must be explicitly reviewed');
 assert.deepEqual(restoreUnchangedLegacyProject(projectLegacySite(after,'source',{identityLedger:result.ledger})),after);
});

test('M1-01c explicit Studio-added node survives external source byte changes',()=>{
 const before=fixture(),key='[data-studio-added="object-a"]';
 before.patches['about.html'][key]={element:{kind:'text',id:'object-a',x:0,y:0,w:100,h:50,text:'Caption'}};
 const ledger=createSourceIdentityLedger(before,{idFactory:ids()}),after=structuredClone(before);
 after.files[1]=file('about.html','<html><body><h1 id="headline">Changed</h1></body></html>');
 let n=300;const result=migrateSourceIdentityLedger(before,after,ledger,{idFactory:()=>('uuid-rebind-'+(++n))});
 assert.equal(result.ledger.pages['about.html'].nodes[key],ledger.pages['about.html'].nodes[key]);
 assert.equal(result.unresolved.length,2);
});

test('M1-01c ledger rejects duplicate IDs, stale paths and fake selectors',()=>{
 const input=fixture(),ledger=createSourceIdentityLedger(input,{idFactory:ids()});
 const duplicate=structuredClone(ledger);duplicate.pages['about.html'].id=duplicate.pages['index.html'].id;
 assert.throws(()=>validateSourceIdentityLedger(input,duplicate),/重复/);
 const stale=structuredClone(ledger);delete stale.pages['about.html'];
 assert.throws(()=>validateSourceIdentityLedger(input,stale),/页面数量/);
 const fake=structuredClone(ledger);fake.pages['index.html'].nodes['#foreign']='uuid-invalid-000001';
 assert.throws(()=>validateSourceIdentityLedger(input,fake),/不一致|未知/);
 const invalid=structuredClone(ledger);invalid.pages['about.html'].nodes.p='../../a';
 assert.throws(()=>validateSourceIdentityLedger(input,invalid),/标识无效/);
 assert.throws(()=>validateSourceIdentityLedger(fixture('site-B'),ledger),/不匹配/);
});

test('M1-01c refuses unproven renames, collisions and cross-project rekeying',()=>{
 const before=fixture(),ledger=createSourceIdentityLedger(before,{idFactory:ids()}),after=structuredClone(before);
 after.files.find(f=>f.path==='about.html').path='bio.html';
 after.patches['bio.html']=after.patches['about.html'];delete after.patches['about.html'];
 after.files.find(f=>f.path==='bio.html').data=Buffer.from('<p>External replacement</p>').toString('base64');
 assert.throws(()=>migrateSourceIdentityLedger(before,after,ledger,{pageRenames:{'about.html':'bio.html'}}),/来源内容变化/);
 after.files.find(f=>f.path==='bio.html').data=before.files[1].data;
 assert.throws(()=>migrateSourceIdentityLedger(before,after,ledger,{pageRenames:{'about.html':'index.html'}}),/冲突/);
 assert.throws(()=>migrateSourceIdentityLedger(before,after,ledger,{pageRenames:{'unknown.html':'bio.html'}}),/冲突/);
 after.id='other-project';
 assert.throws(()=>migrateSourceIdentityLedger(before,after,ledger,{pageRenames:{'about.html':'bio.html'}}),/跨工程/);
});

test('M1-01c real FIX-B website rename retains original HTML/CSS/SVG files',()=>{
 const root=resolve('tests/fixtures/m0/site-b'),files=[];
 const walk=dir=>{for(const entry of readdirSync(dir,{withFileTypes:true})){
  const full=join(dir,entry.name);
  if(entry.isDirectory())walk(full);
  else if(entry.isFile())files.push({path:relative(root,full).replaceAll('\\','/'),data:readFileSync(full).toString('base64')});
 }};
 walk(root);files.sort((a,b)=>a.path.localeCompare(b.path));
 const before={id:'real-fixture-b',name:'Site B',entry:'index.html',runScripts:false,files,
  patches:{'about.html':{'h1':{text:'About updated'}}}};
 const saved=structuredClone(before),ledger=createSourceIdentityLedger(before,{idFactory:ids()});
 const after=structuredClone(before);
 after.files.find(f=>f.path==='about.html').path='bio.html';
 after.patches['bio.html']=after.patches['about.html'];delete after.patches['about.html'];
 const migrated=migrateSourceIdentityLedger(before,after,ledger,{pageRenames:{'about.html':'bio.html'},idFactory:ids()});
 assert.deepEqual(migrated.unresolved,[]);
 assert.equal(migrated.ledger.pages['bio.html'].id,ledger.pages['about.html'].id);
 assert.equal(migrated.ledger.pages['bio.html'].nodes.h1,ledger.pages['about.html'].nodes.h1);
 const from=projectLegacySite(before,'source',{identityLedger:ledger}),to=projectLegacySite(after,'source',{identityLedger:migrated.ledger});
 assert.equal(from.pages.find(p=>p.path==='about.html').id,to.pages.find(p=>p.path==='bio.html').id);
 for(const asset of before.files.filter(f=>!f.path.endsWith('.html')))
  assert.equal(after.files.find(f=>f.path===asset.path)?.data,asset.data,'asset changed: '+asset.path);
 assert.ok(before.files.some(f=>f.path.endsWith('.svg')),'real fixture must contain SVG');
 assert.deepEqual(before,saved,'source project must remain unchanged');
 assert.deepEqual(restoreUnchangedLegacyProject(to),after);
});

test('M1-01c malformed registry cannot be used by read-only unified projection',()=>{
 const input=fixture(),registry=createSourceIdentityLedger(input,{idFactory:ids()});
 const view=projectLegacySite(input,'source',{identityLedger:registry});
 const altered=structuredClone(view);altered.pages[0].id='uuid-fake-0000';
 assert.throws(()=>validateProjectedSite(altered),/只读投影已被修改/);
 const malformed=structuredClone(registry);malformed.pages['about.html'].nodes.p='bad';
 assert.throws(()=>projectLegacySite(input,'source',{identityLedger:malformed}),/无效/);
 assert.throws(()=>projectLegacySite(input,'freeform',{identityLedger:registry}));
});
