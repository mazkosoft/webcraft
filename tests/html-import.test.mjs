import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveLocalPath,planPages,rootAttributeSources} from '../src/html-import.js';
import {cleanStyle} from '../src/model.js';

test('page discovery excludes tool directories and supports long safe gradients',()=>{
 assert.deepEqual(planPages(['index.html','.worktrees/build/index.html','node_modules/demo.html','.git/test.html']).map(p=>p.source),['index.html']);
 const gradient='linear-gradient(90deg,'+Array.from({length:12},(_,i)=>`rgb(${i*20}, ${i*20}, ${i*20}) ${i*9}%`).join(',')+')';
 assert.equal(cleanStyle(gradient),gradient);
 assert.throws(()=>cleanStyle('url(https://example.com)'));
});
test('folder references resolve nested paths, percent encoding and root-relative assets',()=>{
 assert.equal(resolveLocalPath('pages/about.html','../images/a%20b.png?v=1'),'images/a b.png');
 assert.equal(resolveLocalPath('css/theme.css','/img/photo.jpg'),'img/photo.jpg');
 assert.equal(resolveLocalPath('pages/about.html','?preview=true'),'pages/about.html');
 for(const path of ['../../secret','https://example.com/a','//example.com/a','javascript:alert(1)','file:///etc/a','bad%00.png'])assert.equal(resolveLocalPath('index.html',path),null);
});
test('root attributes preserve body inline styling without reading tags inside comments or scripts',()=>{
 const attrs=rootAttributeSources('<!-- <body bad> --><script>"<body wrong>"</script><html lang="zh"><body style="background:red" title="a>b"><p>hello</p></body></html>');
 assert.ok(attrs.body.includes('background:red'));assert.ok(attrs.body.includes('a>b'));assert.ok(attrs.html.includes('lang="zh"'));assert.ok(!attrs.body.includes('wrong'));
});
test('page planning picks an entry point and remaps nested and non-ASCII filenames without collisions',()=>{
 const pages=planPages(['about/index.html','index.htm','关于.html','a/b.html','a-b.html','_hidden.html']);
 assert.equal(pages[0].source,'index.htm');assert.equal(pages[0].path,'index.html');
 assert.equal(new Set(pages.map(p=>p.path)).size,6);assert.ok(pages.every(p=>/^[a-z0-9][a-z0-9_-]*\.html$/.test(p.path)));
});
