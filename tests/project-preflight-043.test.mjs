import test from 'node:test';
import assert from 'node:assert/strict';
import {scanProjectAssets} from '../src/project-preflight.js';
const file=(path,source)=>({path,data:Buffer.from(source).toString('base64')});

test('preflight finds missing local image, style and linked file with relative paths',()=>{
 const project={files:[
  file('index.html','<html><head><link href="styles/site.css" rel="stylesheet"></head><body><img src="assets/hero.png"><a href="about.html">About</a><a href="/dashboard">App route</a></body></html>'),
  file('styles/site.css','body{background:url(../images/bg.svg)}'),
  file('about.html','<p>About</p>')
 ]};
 const result=scanProjectAssets(project);
 assert.deepEqual(result.warnings.map(w=>w.resolved).sort(),['assets/hero.png','images/bg.svg']);
 assert.equal(result.checkedFiles,3);
});

test('preflight ignores external, data, fragment, route and valid relative references',()=>{
 const result=scanProjectAssets({files:[
  file('pages/index.html','<a href="#faq">jump</a><a href="mailto:a@b.com">mail</a><a href="/products">route</a><img src="../images/a.png"><img src="https://a.example/x.png"><img src="data:image/png;base64,abc">'),
  file('images/a.png','...')
 ]});
 assert.equal(result.warnings.length,0);
});
