import test from 'node:test';
import assert from 'node:assert/strict';
import {planSiteTheme,siteThemeMarker} from '../src/site-design-theme.js';
import {applySourceHistoryChange} from '../src/source-history-operations.js';
import {sourceHash} from '../src/source-bindings.js';
const file=(path,html)=>({path,data:Buffer.from(html).toString('base64')});
const content=item=>Buffer.from(item.data,'base64').toString();
const page=(path,head='',body='')=>file(path,'<!doctype html><html><head>'+head+'</head><body>'+body+'</body></html>');
test('theme linkage retains authored bytes, avoids collisions and uses relative paths on nested pages',()=>{
 const files=[page('index.html','<script>const example = "</head>"</script>','<h1>作品</h1>'),page('work/detail.html'),file('webcraft-theme.css','body{color:red}')];
 const plan=planSiteTheme({files},['index.html','work/detail.html']);
 assert.equal(plan.key,'webcraft-theme-2.css');
 assert.deepEqual(plan.before.map(f=>f.path),['index.html','work/detail.html']);
 assert.equal(content(plan.after[2]).startsWith(siteThemeMarker),true);
 assert.match(content(plan.after[0]),/<\/script><link rel="stylesheet" href="webcraft-theme-2.css"><\/head>/);
 assert.match(content(plan.after[1]),/href="\.\.\/webcraft-theme-2.css"/);
 assert.equal(content(files[2]),'body{color:red}');
});
test('a managed theme never duplicates a link and excludes base URLs and non-UTF8 pages safely',()=>{
 const original=[page('index.html'),page('work.html','<base href="https://example.test/">'),{path:'old.html',data:'/w=='}];
 const first=planSiteTheme({files:original},original.map(f=>f.path));
 assert.deepEqual(first.excluded,['work.html','old.html']);
 assert.equal(first.after.length,2);
 const second=planSiteTheme({files:[...first.after,page('more.html')]},['index.html','more.html']);
 assert.equal(second.key,first.key);
 assert.deepEqual(second.before.map(f=>f.path),['more.html']);
 assert.deepEqual(second.after.map(f=>f.path),['more.html']);
});

test('theme history restores a shared stylesheet and preserves original and bound HTML',()=>{
 const index=page('index.html','','<h1>作品</h1>'),other=file('author.css','h1{font-size:2rem}');
 const binding={hash:sourceHash(content(index)),html:content(index).replace('<h1>','<h1 data-studio-node="h1-key">')};
 const project={files:[index,other],editorBindings:{'index.html':binding}};
 const plan=planSiteTheme(project,['index.html']);
 const tx={kind:'styles',reloadPreview:true,path:'index.html',
  before:{files:plan.before,bindings:plan.beforeBindings},after:{files:plan.after,bindings:plan.afterBindings}};
 const effect=applySourceHistoryChange(project,tx,{forward:true});
 assert.equal(effect.refresh,true);assert.equal(effect.refreshFiles,true);
 assert.ok(project.files.some(file=>file.path==='webcraft-theme.css'));
 assert.match(project.editorBindings['index.html'].html,/data-studio-node="h1-key"/);
 assert.match(project.editorBindings['index.html'].html,/href="webcraft-theme.css"/);
 applySourceHistoryChange(project,tx);
 assert.deepEqual(project.files,[index,other]);assert.deepEqual(project.editorBindings['index.html'],binding);
 applySourceHistoryChange(project,tx,{forward:true});
 assert.equal(project.files.length,3);assert.equal(project.files[1],other);
});
