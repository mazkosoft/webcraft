import test from 'node:test';
import assert from 'node:assert/strict';
import {m6GuideSteps,normalizeGuideState,stepGuide} from '../src/m6-guide.js';
import {analyzePublishedSite,requirePublishSafety} from '../src/m6-publish-safety.js';
import {siteFolderAvailable,planSiteFolderWrites,inspectSiteFolder,writeSiteFolder} from '../src/m6-directory-output.js';
import {validateSource} from '../src/source-project.js';
const encode=s=>Buffer.from(s).toString('base64');
const sample=()=>({id:'00000000-0000-4000-8000-000000000001',name:'M6',entry:'index.html',
 files:[{path:'index.html',data:encode('<!doctype html><html><body>Hi</body></html>')}],patches:{}});
const files=()=>({'index.html':'<!doctype html><html><body><h1>Hello</h1></body></html>',
 'assets/site.css':'body{font-family:system-ui}'});
test('M6 guide stays inside an actual editable project, supports skip back and bounded state',()=>{
 const p=sample();
 let guide=normalizeGuideState();
 assert.equal(guide.index,0);
 assert.equal(m6GuideSteps.length,7);
 guide=stepGuide(guide,'visit');guide=stepGuide(guide,'skip');
 assert.deepEqual(guide.visited,['structure']);
 assert.deepEqual(guide.skipped,['layout']);
 guide=stepGuide(guide,'back');
 assert.equal(guide.index,1);
 guide=stepGuide(guide,'visit');
 assert.deepEqual(guide.skipped,[]);
 for(let i=0;i<5;i++)guide=stepGuide(guide,'skip');
 assert.equal(guide.index,7);
 guide=stepGuide(guide,'finish');
 assert.equal(guide.dismissed,true);
 p.editorGuide=guide;validateSource(p);
 assert.deepEqual(p.editorGuide,guide);
 assert.throws(()=>normalizeGuideState({...guide,index:500}),/引导/);
 assert.throws(()=>normalizeGuideState({...guide,visited:['attack']}),/引导/);
});
test('M6 preflight detects editor private files, private keys, real secret patterns and missing assets',()=>{
 const safe=files();const audit=requirePublishSafety(safe);
 assert.equal(audit.blockers.length,0);
 const suspicious={...safe,'private/my-pass.json':'{}'};
 assert.throws(()=>requirePublishSafety(suspicious),/公开网站导出被隐私检查阻止/);
 for(const secret of ['ghp_'+'Q'.repeat(40),'sk_live_'+'A'.repeat(36),
  '-----BEGIN PRIVATE KEY-----\nSecret\n-----END PRIVATE KEY-----']){
  const page={'index.html':'<!doctype html><html><body>'+secret+'</body></html>'};
  assert.ok(analyzePublishedSite(page).blockers.length);
 }
 assert.ok(analyzePublishedSite({'index.html':'<script type="application/json" data-studio-project-patches>{"value":5}</script>'}).blockers.length);
 const incomplete=analyzePublishedSite({'index.html':'<img src="assets/lost.png">'});
 assert.ok(incomplete.warnings.some(w=>w.code==='missing-asset'));
 assert.equal(analyzePublishedSite(files()).blockers.length,0);
});
class FakeFile{
 constructor(root,name){this.root=root;this.name=name;this.kind='file';}
 async createWritable(){
  let pending;
  return {write:async bytes=>{pending=Buffer.from(bytes)},close:async()=>{this.root.files.set(this.name,pending)},
   abort:async()=>{pending=undefined}};
 }
}
class FakeDirectory{
 kind='directory';files=new Map();folders=new Map();
 async getDirectoryHandle(name,{create=false}={}){
  if(!this.folders.has(name)){
   if(!create)throw Object.assign(Error('missing'),{name:'NotFoundError'});
   this.folders.set(name,new FakeDirectory());
  }
  return this.folders.get(name);
 }
 async getFileHandle(name,{create=false}={}){
  if(!this.files.has(name)&&!create)throw Object.assign(Error('missing'),{name:'NotFoundError'});
  return new FakeFile(this,name);
 }
}
test('M6 folder write needs authorized handle and explicit overwrite; never deletes unrelated files',async()=>{
 const plan=planSiteFolderWrites(files());
 assert.equal(plan.entries.length,2);
 const folder=new FakeDirectory();
 let result=await writeSiteFolder(folder,plan);
 assert.equal(result.written,2);
 assert.equal(folder.files.get('index.html').toString().includes('Hello'),true);
 assert.equal(folder.folders.get('assets').files.get('site.css').toString().startsWith('body'),true);
 folder.files.set('secret-unrelated.txt',Buffer.from('PRIVATE'));
 const check=await inspectSiteFolder(folder,plan);
 assert.deepEqual(check.existing,['index.html','assets/site.css']);
 result=await writeSiteFolder(folder,plan,{confirmOverwrite:()=>false});
 assert.equal(result.cancelled,true);
 assert.equal(folder.files.get('secret-unrelated.txt').toString(),'PRIVATE');
 result=await writeSiteFolder(folder,plan,{confirmOverwrite:()=>true});
 assert.equal(result.written,2);
 assert.equal(folder.files.get('secret-unrelated.txt').toString(),'PRIVATE');
 assert.equal(siteFolderAvailable({isSecureContext:true,showDirectoryPicker:()=>{}}),true);
 assert.equal(siteFolderAvailable({isSecureContext:false,showDirectoryPicker:()=>{}}),false);
 assert.throws(()=>planSiteFolderWrites({'index.html':'hello','assets/.env':'secret'}),/隐私检查/);
 assert.throws(()=>planSiteFolderWrites({'index.html':'x','INDEX.HTML':'y'}),/大小写冲突/);
});
test('M6 rejects hidden authoring metadata and never claims site export means publish',()=>{
 const source=sample();source.editorGuide=stepGuide(normalizeGuideState(),'skip');validateSource(source);
 const publicSite=files();
 publicSite['index.html']='<h1>Example</h1>';
 const audit=requirePublishSafety(publicSite);
 assert.equal(audit.blockers.length,0);
 assert.ok(audit.limitations.some(value=>value.includes('个人信息')));
 assert.ok(!Object.keys(publicSite).some(value=>value.startsWith('editor/')));
});
