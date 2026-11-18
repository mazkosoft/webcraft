import test from 'node:test';
import assert from 'node:assert/strict';
import {planM1SafePathRename,exportM1SafeRenamedCopy} from '../src/m1-safe-path-rename.js';
import {scanProjectAssets} from '../src/project-preflight.js';
import {validateSourceIdentityLedger} from '../src/source-identity-migration.js';
import {openM1NativeRevisionArchive} from '../src/m1-native-revision-archive.js';

const b64=s=>Buffer.from(s,'utf8').toString('base64'),text=x=>Buffer.from(x,'base64').toString('utf8');
const file=(path,content)=>({path,data:b64(content)});
function base(){
 return {id:'m1-b2-original',name:'Original multipage',entry:'index.html',runScripts:false,
  files:[
   file('index.html','<!doctype html><html><head><link rel="stylesheet" href="css/main.css"><style>main{background:url("images/logo.svg")}</style></head><body><a id="next" href="pages/about.html?go=1#sec">About</a><img id="hero" src="images/logo.svg" srcset="images/logo.svg 1x, images/alt.svg 2x"><main id="root" style="background:url(images/logo.svg)">Hello</main></body></html>'),
   file('pages/about.html','<!doctype html><html><body><a href="../index.html">Home</a><img src="../images/logo.svg" /></body></html>'),
   file('css/main.css','@import "ui.css"; body{background:url("../images/logo.svg#mark")}'),
   file('css/ui.css','a{color:blue}'),
   file('images/logo.svg','<svg xmlns="http://www.w3.org/2000/svg"><path d="M 0 0"/></svg>'),
   file('images/alt.svg','<svg xmlns="http://www.w3.org/2000/svg"/>')],
  patches:{'index.html':{'#hero':{text:'headline'}},'pages/about.html':{'#next':{text:'next'}}}
 };
}
const stage=(project,from,to)=>planM1SafePathRename(project,{from,to,newProjectId:'m1-b2-fresh-project'});
test('B2 asset rename updates HTML URLs, CSS url, srcset, inline CSS and cross-page paths',()=>{
 const p=base(),before=JSON.stringify(p),plan=stage(p,'images/logo.svg','images/brand.svg');
 assert.equal(plan.record.project.id,'m1-b2-fresh-project');
 assert.equal(plan.record.project.files.length,p.files.length);
 assert.equal(plan.record.project.files.some(f=>f.path==='images/logo.svg'),false);
 assert.equal(plan.record.project.files.some(f=>f.path==='images/brand.svg'),true);
 assert.equal(plan.references.length,7);
 const homepage=text(plan.record.project.files.find(f=>f.path==='index.html').data);
 const second=text(plan.record.project.files.find(f=>f.path==='pages/about.html').data);
 const css=text(plan.record.project.files.find(f=>f.path==='css/main.css').data);
 assert.ok(homepage.includes('images/brand.svg'));assert.ok(second.includes('../images/brand.svg'));
 assert.ok(css.includes('../images/brand.svg#mark'));
 assert.ok(homepage.includes('images/alt.svg 2x'));
 assert.equal(scanProjectAssets(plan.record.project).warnings.length,0);
 assert.doesNotThrow(()=>validateSourceIdentityLedger(plan.record.project,plan.record.identityLedger));
 assert.equal(plan.sourceHistoryReset,true);
 assert.equal(JSON.stringify(p),before,'mutated original');
});
test('B2 HTML page filename rename retargets navigation and entry while moving keyed patches',()=>{
 const p=base(),plan=stage(p,'pages/about.html','pages/team.html'),next=plan.record.project;
 assert.ok(next.files.some(f=>f.path==='pages/team.html'));
 assert.ok(!next.files.some(f=>f.path==='pages/about.html'));
 assert.ok(text(next.files.find(f=>f.path==='index.html').data).includes('href="pages/team.html?go=1#sec"'));
 assert.deepEqual(next.patches['pages/team.html'],p.patches['pages/about.html']);
 assert.equal(next.patches['pages/about.html'],undefined);
 assert.equal(scanProjectAssets(next).warnings.length,0);
 const home=stage(p,'index.html','start.html').record.project;
 assert.equal(home.entry,'start.html');
 assert.ok(text(home.files.find(f=>f.path==='pages/about.html').data).includes('../start.html'));
});
test('B2 CSS file rename resolves stylesheet link without altering unrelated CSS imports',()=>{
 const p=base(),plan=stage(p,'css/main.css','css/theme.css');
 assert.ok(text(plan.record.project.files.find(f=>f.path==='index.html').data).includes('href="css/theme.css"'));
 assert.ok(text(plan.record.project.files.find(f=>f.path==='css/theme.css').data).includes('@import "ui.css"'));
 assert.equal(scanProjectAssets(plan.record.project).warnings.length,0);
});
test('B2 staged new archive separates history and identity (ZIP roundtrip is browser tested)',()=>{
 const p=base(),plan=stage(p,'images/logo.svg','images/brand.svg');
 assert.equal(plan.record.id,'m1-b2-fresh-project');
 assert.equal(plan.record.revision,1);
 assert.equal(plan.record.project.m1PathRenamedFrom.sourceProjectId,p.id);
 assert.deepEqual(plan.journal,{undo:[],redo:[]});
 assert.equal(plan.record.identityLedger.projectId,'m1-b2-fresh-project');
});
test('B2 rejects path traversal, overwrite, extension change and cross-directory move',()=>{
 const p=base();
 for(const target of ['../brand.svg','images/alt.svg','other/brand.svg','images/brand.png','images/logo.svg','images/.hidden.svg','images/BRAND?svg'])
  assert.throws(()=>stage(p,'images/logo.svg',target),target);
 assert.throws(()=>stage(p,'no-such-file.svg','images/logo.svg'));
});
test('B2 does not guess or reuse old node IDs / project ID on path change',()=>{
 const p=base();
 assert.throws(()=>planM1SafePathRename(p,{from:'index.html',to:'start.html',newProjectId:p.id}));
 const renamed=stage(p,'index.html','start.html');
 assert.equal(renamed.record.identityLedger.projectId,renamed.record.project.id);
 assert.notEqual(renamed.record.id,p.id);
 assert.equal(p.entry,'index.html');
});
test('B2 declines ambiguous inline JS references instead of changing executing code',()=>{
 const p=base();
 p.files[0].data=b64(text(p.files[0].data).replace('</body>','<script>const img="images/logo.svg"</script></body>'));
 assert.throws(()=>stage(p,'images/logo.svg','images/brand.svg'),/脚本/);
 const q=base();q.files.push(file('scripts/app.js','const img="images/logo.svg"'));
 assert.throws(()=>stage(q,'images/logo.svg','images/brand.svg'),/旧路径文本/);
 const encoded=base();encoded.files.push(file('scripts/app.js','const img="images/logo%2Esvg"'));
 assert.throws(()=>stage(encoded,'images/logo.svg','images/brand.svg'),/旧路径文本/);
});
test('B2 blocks HTML base URL and unknown string references, without any persistence',()=>{
 const p=base();p.files[0].data=b64(text(p.files[0].data).replace('<head>','<head><base href="/">'));
 assert.throws(()=>stage(p,'images/logo.svg','images/brand.svg'),/<base>/);
 const q=base();q.files[0].data=b64(text(q.files[0].data).replace('Hello','<meta content="images/logo.svg">Hello'));
 assert.throws(()=>stage(q,'images/logo.svg','images/brand.svg'),/旧路径文本/);
});
test('B2 preserves pre-existing asset warnings while refusing newly broken literal references',()=>{
 const p=base(),missing='missing/legacy.png';
 p.files[0].data=b64(text(p.files[0].data).replace('Hello',`<img src="${missing}">Hello`));
 const stageResult=stage(p,'images/logo.svg','images/brand.svg');
 assert.equal(scanProjectAssets(stageResult.record.project).warnings.length,1);
});
