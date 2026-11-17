import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve} from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'fixtures','m0');
const read=(site,file)=>readFile(join(root,site,file),'utf8');
test('M0-A: blank site is a self-contained HTML starting point',async()=>{
 const html=await read('site-a','index.html');
 assert.match(html,/<main\b/i);
 assert.match(html,/<meta\s+name="viewport"/i);
 assert.match(html,/id="editable-area"/);
 assert.doesNotMatch(html,/<script\b/i);
});
test('M0-B: three independent static pages share navigable site structure',async()=>{
 const pages=['index.html','about.html','works.html'];
 for(const page of pages){
  const html=await read('site-b',page);
  assert.match(html,/<nav\b[^>]*aria-label="主导航"/);
  assert.match(html,/<header\b/);
  assert.match(html,/<footer\b/);
  assert.match(html,/href="style\.css"/);
  for(const target of pages)assert.ok(html.includes('href="'+target+'"'),page+' missing '+target);
 }
});
test('M0-B: responsive CSS and SVG resources exist locally',async()=>{
 const css=await read('site-b','style.css');
 assert.match(css,/@media\s*\(max-width:650px\)/);
 for(const path of ['assets/logo.svg','assets/preview.svg']){
  const svg=await read('site-b',path);
  assert.match(svg,/<svg\b/);
  assert.ok((await stat(join(root,'site-b',path))).size>50);
 }
});
test('M0-C: external CSS/JS fixture deliberately requires compatibility review',async()=>{
 const html=await read('site-c','index.html');
 assert.match(html,/href="site\.css"/);
 assert.match(html,/src="site\.js"/);
 assert.match(await read('site-c','site.js'),/addEventListener/);
});
