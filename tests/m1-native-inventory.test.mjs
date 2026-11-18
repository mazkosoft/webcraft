import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPortableProject,openPortableProject} from '../src/native-project.js';
import {readStoredZip,zipBytes} from '../src/zip.js';
import {previewLegacySourceMigration} from '../src/m1-native-revision-archive.js';

const enc=new TextEncoder(),dec=new TextDecoder();
const data=text=>Buffer.from(text,'utf8').toString('base64');
function fixture(){
 return {id:'m1-inventory-site',name:'M1 inventory and pages',entry:'index.html',
  runScripts:false,patches:{},
  files:[
   {path:'index.html',data:data('<!doctype html><html><head><link rel="stylesheet" href="styles/site.css"></head><body><h1 id="hero">Original</h1><a href="pages/about.html">About</a><img src="assets/icon.svg"><script src="app.js"></script></body></html>')},
   {path:'pages/about.html',data:data('<!doctype html><html><body><a href="../index.html">Back</a><p>About</p></body></html>')},
   {path:'styles/site.css',data:data('body{background:#eee} h1{color: navy}')},
   {path:'assets/icon.svg',data:data('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><circle cx="4" cy="4" r="3" /></svg>')},
   {path:'app.js',data:data('window.exampleScript=true')}
  ]};
}
function modify(zip,patch){
 const parts=Object.fromEntries(readStoredZip(zip));
 const manifest=JSON.parse(dec.decode(parts['webcraft-project.json']));
 patch(parts,manifest);
 parts['webcraft-project.json']=enc.encode(JSON.stringify(manifest));
 return zipBytes(parts);
}
const open=()=>buildPortableProject(fixture());

test('M1 native roundtrip keeps complex multi-page HTML, stylesheet, SVG, JS and original file bytes',()=>{
 const original=fixture(),zip=open(),contents=readStoredZip(zip),after=openPortableProject(zip);
 assert.deepEqual(after.project.files,original.files);
 assert.equal(after.siteFiles,contents.size-original.files.length-1);
 const manifest=JSON.parse(dec.decode(contents.get('webcraft-project.json')));
 assert.deepEqual([...contents.keys()].sort(),[
  'webcraft-project.json',
  ...manifest.files.map(item=>'source/'+item.path),
  ...manifest.siteSnapshot.map(item=>'site/'+item.path)
 ].sort());
 const migrated=previewLegacySourceMigration(zip);
 assert.equal(migrated.status,'awaiting-opt-in');
 assert.deepEqual(migrated.project.files,original.files);
});

test('M1 native read refuses unlisted site files without modifying source',()=>{
 const old=open(),bad=modify(old,parts=>{
  parts['site/hidden-payload.js']=enc.encode('console.log("unlisted")');
 });
 assert.throws(()=>openPortableProject(bad),/未登记的文件/);
 assert.deepEqual(openPortableProject(old).project.files,fixture().files);
});

test('M1 native read refuses unlisted source and sidecar files',()=>{
 const old=open();
 for(const path of ['source/assets/undeclared.svg','attachments/untrusted.txt','site/private/unknown.html']){
  const bad=modify(old,parts=>{parts[path]=enc.encode('unlisted');});
  assert.throws(()=>openPortableProject(bad),/未登记的文件/,path);
 }
});

test('M1 native read refuses omitted, duplicated or forged publish inventory records',()=>{
 const old=open();
 const badCases=[
  manifest=>manifest.siteSnapshot.pop(),
  manifest=>manifest.siteSnapshot.push({...manifest.siteSnapshot[0]}),
  manifest=>manifest.siteSnapshot[0].path='not-in-the-zip.html',
  manifest=>manifest.siteSnapshot[0].crc32=-1,
  manifest=>manifest.siteSnapshot=undefined
 ];
 for(const change of badCases){
  const bad=modify(old,(parts,manifest)=>change(manifest));
  assert.throws(()=>openPortableProject(bad),/发布文件清单|清单声明|未登记的文件/,String(change));
 }
});

test('M1 native read refuses duplicate, unlisted and malformed source inventory records',()=>{
 const old=open();
 for(const change of [
  m=>m.files.push({...m.files[0]}),
  m=>m.files.splice(0,1),
  m=>m.files[0].crc32='fake',
  m=>m.files[0].path='../escape.html'
 ]){
  const bad=modify(old,(_,manifest)=>change(manifest));
  assert.throws(()=>openPortableProject(bad),/源文件清单|清单声明|未登记的文件/,String(change));
 }
});
