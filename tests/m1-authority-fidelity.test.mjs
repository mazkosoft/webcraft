import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
import {newPage,newProject,createNode} from '../src/model.js';
import {projectLegacySite,restoreUnchangedLegacyProject} from '../src/site-document-contract.js';
import {buildPortableProject,openPortableProject} from '../src/native-project.js';
import {readStoredZip,zipBytes} from '../src/zip.js';
import {rankBindingMatches} from '../src/source-bindings.js';

const encoder=new TextEncoder();
function sourceFixture(folder='site-b'){
 const root=resolve('tests/fixtures/m0',folder),paths=[];
 const walk=dir=>{for(const entry of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,entry.name);
  if(entry.isDirectory())walk(path);
  else if(entry.isFile())paths.push(relative(root,path).replaceAll('\\','/'));
 }};
 walk(root);paths.sort();
 return {id:'m1-'+folder,name:'Imported '+folder,entry:'index.html',runScripts:false,patches:{},
  files:paths.map(path=>({path,data:readFileSync(join(root,path)).toString('base64')}))};
}

test('M1-01b source project ZIP preserves all original source bytes, resources and page paths',()=>{
 const original=sourceFixture();
 const view=projectLegacySite(original,'source');
 assert.deepEqual(restoreUnchangedLegacyProject(view),original);
 const archive=buildPortableProject(original);
 const content=readStoredZip(archive);
 const roundtrip=openPortableProject(archive);
 assert.deepEqual(roundtrip.project.files,original.files);
 assert.equal(roundtrip.project.entry,original.entry);
 assert.equal(roundtrip.siteFiles>0,true);
 for(const file of original.files){
  const raw=content.get('source/'+file.path);
  assert.ok(raw,'missing source file '+file.path);
  assert.deepEqual(Buffer.from(raw),Buffer.from(file.data,'base64'),'changed original file: '+file.path);
 }
 for(const ext of ['.svg','.css'])assert.ok(original.files.some(file=>file.path.endsWith(ext)),ext+' fixture missing');
 assert.ok(content.has('site/index.html'),'deployable site snapshot missing');
 assert.ok(content.has('webcraft-project.json'),'editable manifest missing');
});

test('M1-01b changes to deployable output must not overwrite the editable source',()=>{
 const original=sourceFixture(),archive=buildPortableProject(original);
 const read=readStoredZip(archive),changed=Object.fromEntries(read);
 changed['site/index.html']=encoder.encode('<!doctype html><title>Untrusted external replacement</title>');
 const rewrapped=zipBytes(changed);
 assert.throws(()=>openPortableProject(rewrapped),/发布文件已被外部修改/);
 assert.deepEqual(openPortableProject(archive).project.files,original.files,'original archive must remain usable');
});

test('M1-01b HTML source page rename currently changes unified view IDs despite byte-identical content',()=>{
 const original=sourceFixture();
 original.patches['about.html']={'h1':{text:'Updated about heading'}};
 const renamed=structuredClone(original);
 renamed.files.find(file=>file.path==='about.html').path='bio.html';
 renamed.patches['bio.html']=renamed.patches['about.html'];delete renamed.patches['about.html'];
 const before=projectLegacySite(original,'source'),after=projectLegacySite(renamed,'source');
 const a=before.pages.find(p=>p.path==='about.html'),b=after.pages.find(p=>p.path==='bio.html');
 assert.ok(a&&b);
 assert.notEqual(a.id,b.id,'path-based identity changes on rename');
 assert.equal(a.nodes.length,1);assert.equal(b.nodes.length,1);
 assert.notEqual(a.nodes[0].id,b.nodes[0].id,'patched DOM object identity is also coupled to page path');
 assert.equal(original.files.find(f=>f.path==='about.html').data,renamed.files.find(f=>f.path==='bio.html').data,'HTML contents must be identical');
 assert.equal(after.origin.identity.includes('not-stable-across-renames'),true);
 // The existing freeform page model has an actual UUID, which does survive a path rename.
 const legacy=newProject('Freeform'),page=newPage('About','about.html');page.nodes.push(createNode('heading'));
 legacy.pages.push(page);
 const renamedFreeform=structuredClone(legacy);renamedFreeform.pages[1].path='bio.html';
 const oldView=projectLegacySite(legacy,'freeform'),newView=projectLegacySite(renamedFreeform,'freeform');
 assert.equal(oldView.pages[1].id,newView.pages[1].id);
 assert.equal(oldView.pages[1].nodes[0].id,newView.pages[1].nodes[0].id);
});

test('M1-01b repeated imported DOM siblings must not receive a guessed permanent ID',()=>{
 const make=(path,text='',attrs={})=>({tag:'img',ns:'http://www.w3.org/1999/xhtml',
  path,parent:'html:1/body:1/div:1',siblings:2,classes:'thumbnail',text,attrs});
 const old=[make('html:1/body:1/div:1/img:1','',{src:'same.png'}),
  make('html:1/body:1/div:1/img:2','',{src:'same.png'})];
 const after=[make('html:1/body:1/div:1/img:1','',{src:'same.png'}),
  make('html:1/body:1/div:1/img:2','',{src:'same.png'})];
 assert.equal(rankBindingMatches(old,after).size,0,'ambiguous identical elements must not be rebound by order');
 // A truly unique attribute is acceptable evidence, but cannot establish page identity by itself.
 const uniqueBefore=[make('a/img:1','',{id:'hero-image'})],uniqueAfter=[make('b/img:2','',{id:'hero-image'})];
 assert.equal(rankBindingMatches(uniqueBefore,uniqueAfter).get(0),0);
});

test('M1-01b source patches cannot be treated as the complete imported DOM',()=>{
 const input=sourceFixture();
 input.patches['index.html']={'#headline':{text:'Edited heading'}};
 const view=projectLegacySite(input,'source');
 const home=view.pages.find(p=>p.path==='index.html');
 assert.equal(home.coverage,'patched-elements-only');
 assert.equal(home.nodes.length,1,'unpatched DOM elements are absent from this projection');
 assert.equal(view.legacySnapshot.files.length,input.files.length);
 assert.deepEqual(restoreUnchangedLegacyProject(view),input);
});
