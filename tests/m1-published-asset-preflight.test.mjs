import test from 'node:test';
import assert from 'node:assert/strict';
import {scanProjectAssets,scanPublishedSiteAssets} from '../src/project-preflight.js';

const b64=text=>Buffer.from(text,'utf8').toString('base64');
const source=files=>({files:Object.entries(files).map(([path,content])=>({path,data:b64(content)}))});
const missing=report=>report.warnings.map(w=>w.resolved).sort();

test('M1 publication preflight discovers missing CSS URL introduced after editing original source',()=>{
 const original=source({'index.html':'<html><body><h1 id="hero">Good</h1></body></html>'});
 assert.deepEqual(missing(scanProjectAssets(original)),[]);
 const exportFiles={'index.html':'<html><body><h1 id="hero" style="background-image:url(assets/edited-missing.svg)">Good</h1></body></html>'};
 const report=scanPublishedSiteAssets(exportFiles);
 assert.equal(report.scope,'published-site');
 assert.deepEqual(missing(report),['assets/edited-missing.svg']);
 assert.deepEqual(missing(scanProjectAssets(original)),[],'editable source must stay unchanged');
});

test('M1 publication scanner checks SVG external <use>, <image> and feImage resources',()=>{
 const files={
  'index.html':'<svg><use href="assets/sprite.svg#icon"/></svg>',
  'assets/sprite.svg':'<svg><use href="#internal"/><image href="missing/photo.png"/><feImage xlink:href="../filters/texture.png"/></svg>',
  'style.css':'body{background:url("assets/bg-missing.svg")}',
 };
 const report=scanPublishedSiteAssets(files);
 assert.deepEqual(missing(report),[
  'assets/bg-missing.svg','assets/missing/photo.png','filters/texture.png'
 ]);
});

test('M1 preflight ignores HTML/JS/CSS comments and JS HTML strings, but keeps real script src',()=>{
 const files={
  'index.html':`<html><head><script src="app.js"></script><style>
    /* background:url(styles/comment-only.svg) */
    body{background:url("found.svg")}
   </style></head><body><!-- <img src="comment-only.png"> -->
   <script>const fake = '<img src="script-string-only.svg">';</script>
   <img src="missing.png"></body></html>`,
  'app.js':'console.log("loaded")',
  'found.svg':'<svg xmlns="http://www.w3.org/2000/svg"></svg>'
 };
 const report=scanProjectAssets(source(files));
 assert.deepEqual(missing(report),['missing.png']);
 assert.deepEqual(missing(scanPublishedSiteAssets(Object.fromEntries(Object.entries(files).map(([p,v])=>[p,new TextEncoder().encode(v)])))),['missing.png']);
});

test('M1 published site scan respects nested page/CSS relative paths and query fragments',()=>{
 const files={
  'index.html':'<a href="pages/about.html#intro">About</a>',
  'pages/about.html':'<img src="../assets/icon.svg"><object data="../media/diagram.svg?size=2#root"></object>',
  'assets/icon.svg':'<svg><image href="../media/photo.png"/></svg>',
  'styles/site.css':'body{background:url("../assets/icon.svg")}',
  'media/diagram.svg':'<svg></svg>',
  'media/photo.png':new Uint8Array([1,2])
 };
 assert.deepEqual(missing(scanPublishedSiteAssets(files)),[]);
});

test('M1 published-site preflight discovers a missing script, stylesheet and standalone SVG image',()=>{
 const report=scanPublishedSiteAssets({
  'index.html':'<script src="js/missing.js"></script><link rel="stylesheet" href="css/missing.css"><img src="assets/icon.svg">',
  'assets/icon.svg':'<svg xmlns="http://www.w3.org/2000/svg"><image href="missing.png"/></svg>',
 });
 assert.deepEqual(missing(report),['assets/missing.png','css/missing.css','js/missing.js']);
});

test('M1 scanner decodes serialized HTML style entities without misreporting file paths',()=>{
 const report=scanPublishedSiteAssets({'index.html':
  '<div style="background-image: url(&quot;assets/target.svg&quot;)"></div><img src="assets/not-packed%20icon.png">'}
 );
 assert.deepEqual(missing(report),['assets/not-packed icon.png','assets/target.svg']);
});

test('M1 published-site preflight does not mutate ZIP byte arrays or editor project',()=>{
 const bytes=new TextEncoder().encode('<img src="missing.svg">'),original=Buffer.from(bytes);
 const files={'index.html':bytes};
 const report=scanPublishedSiteAssets(files);
 assert.equal(report.warnings.length,1);
 assert.deepEqual(Buffer.from(bytes),original);
 assert.equal(files['homepage-studio-assets-report.json'],undefined);
});
