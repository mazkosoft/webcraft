import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validatePreservedSVG} from '../src/svg-preserve.js';
import {scanSafeSVGXML} from '../src/safe-svg-xml.js';
import {validateSource} from '../src/source-project.js';

const source=readFileSync(new URL('./fixtures/m4/illustrator-full-effects.svg',import.meta.url),'utf8');
const id='12345678-1234-4123-8123-123456789abc';
const asset='assets/studio-'+id+'.svg';
const project=(xml=source)=>({id:'svg-node-validator',name:'SVG project',entry:'index.html',
 files:[{path:'index.html',data:Buffer.from('<!doctype html><html><body></body></html>').toString('base64')},{path:asset,data:Buffer.from(xml).toString('base64')}],
 patches:{'index.html':{['[data-studio-added="'+id+'"]']:{element:{kind:'image',id,src:asset,x:10,y:10,w:260,h:180,naturalWidth:260,naturalHeight:180}}}}
});

test('complex SVG preserves local gradient, clip, mask, filter and XML comments in Node without DOMParser',()=>{
 const parsed=validatePreservedSVG(source,undefined);
 assert.equal(parsed.width,260);
 assert.equal(parsed.height,180);
 assert.equal(parsed.hasComplexEffects,true);
 assert.ok(parsed.elementCount>10);
 assert.equal(scanSafeSVGXML(source).root.localName,'svg');
 const p=project();assert.strictEqual(validateSource(p),p);
 assert.equal(Buffer.from(p.files[1].data,'base64').toString(),source);
});
test('node-side project validation rejects executable or remote SVG assets even with forged paths',()=>{
 const attacks=[
  source.replace('</svg>','<script>alert(1)</script></svg>'),
  source.replace('<g clip-path','<g onload="alert(1)" clip-path'),
  source.replace('url(#metalPaint)','url(https://bad.example/px)'),
  source.replace('url(#metalPaint)','url(javascript:alert(1))'),
  source.replace('</svg>','<animate attributeName="opacity" dur="1s"/></svg>'),
  source.replace('</svg>','<foreignObject><div xmlns="http://www.w3.org/1999/xhtml"/></foreignObject></svg>'),
  source.replace('<style>','<style>@import "https://bad.example/evil.css";'),
  source.replace('url(#aiClip)','url(#noLocalId)'),
  source.replace('<linearGradient id="metalPaint"','<linearGradient href="https://bad.example/paint" id="metalPaint"'),
  source.replace('<linearGradient id="metalPaint"','<linearGradient id="metalPaint" id="duplicate"'),
  source.replace('<rect class="metal"','<rect xmlns="http://www.w3.org/1999/xhtml" class="metal"'),
  source.replace('</svg>','<feImage href="data:image/png;base64,AAAA"/></svg>'),
  source.replace('<g clip-path','<g style="filter:u\\72l(https://bad.example/)" clip-path'),
  source.replace('</svg>','<?evil command?></svg>'),
  source.replace('</svg>','<!DOCTYPE svg></svg>'),
  source.replace('</svg>','<![CDATA[unsafe]]></svg>'),
  source.replace('filter="url(#aiSoftFocus)"','filter="url(&#x6a;avascript:alert(1))"'),
  source.replace('fill:url(#metalPaint)','fill:ur&#108;(https://bad.example/pixel)')
 ];
 for(const [index,s] of attacks.entries()){
  assert.throws(()=>validatePreservedSVG(s,undefined),undefined,'Node parser should reject attack '+index);
  assert.throws(()=>validateSource(project(s)),undefined,'Project should reject attack '+index);
 }
});
test('strict XML reader rejects mismatched, duplicate, unclosed, unknown-entity and nested-tag evasions',()=>{
 const errors=[
  '<svg xmlns="http://www.w3.org/2000/svg"><g></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"></g></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"></svg><svg xmlns="http://www.w3.org/2000/svg"/>',
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns="http://www.w3.org/2000/svg"></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="&evil;"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="&#0;"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="&amp;&evil;"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"><rect title=unsafe/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"><style>.a{color:red}<rect/></style></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg"><g a="hello>world"></g',
  '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'
 ];
 for(const [index,s]of errors.entries())assert.throws(()=>validatePreservedSVG(s,undefined),undefined,'Malformed XML '+index);
});
