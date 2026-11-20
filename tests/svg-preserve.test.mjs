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


const annotated=readFileSync(new URL('./fixtures/m4/illustrator-typography-metadata.svg',import.meta.url),'utf8');
test('Illustrator-style namespaced metadata and CDATA text/tspan/textPath preserve full source in Node',()=>{
 const parsed=validatePreservedSVG(annotated,undefined);
 assert.ok(Math.abs(parsed.width-340.15748)<.02);
 assert.ok(Math.abs(parsed.height-226.77165)<.02);
 assert.equal(parsed.hasComplexEffects,true);
 const {list}=scanSafeSVGXML(annotated);
 assert.equal(list.filter(n=>n.localName==='tspan').length,2);
 assert.equal(list.find(n=>n.localName==='li')?.textContent,'Luminous & Metallic');
 assert.equal(list.find(n=>n.localName==='textPath')?.textContent,'ELECTRO · 2003');
 assert.ok(list.find(n=>n.localName==='style')?.textContent.includes('font-family:Arial'));
 const p=project(annotated);
 assert.strictEqual(validateSource(p),p);
 assert.equal(Buffer.from(p.files[1].data,'base64').toString(),annotated);
});
test('Illustrator metadata is deliberately constrained to inert recognized namespaces and local text paths',()=>{
 const attacks=[
  annotated.replace('xmlns:a="http://ns.adobe.com/AdobeSVGViewerExtensions/3.0/"','xmlns:a="https://attacker.example/namespace"'),
  annotated.replace('xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"','xmlns:rdf="https://attacker.example/rdf"'),
  annotated.replace('<rdf:RDF>','<rdf:RDF><rdf:script>alert(1)</rdf:script>'),
  annotated.replace('rdf:about=""','rdf:about="https://attacker.example/"'),
  annotated.replace('<dc:format>','<dc:format onclick="alert(1)">'),
  annotated.replace('<dc:format>','<dc:format rdf:resource="https://attacker.example/">'),
  annotated.replace('<rdf:RDF>','<rdf:RDF><foreignObject/>'),
  annotated.replace('<rdf:RDF>','<rdf:RDF><img src="https://attacker.example/"/>'),
  annotated.replace('<metadata ','<metadata filter="url(https://attacker.example/f)" '),
  annotated.replace('xmlns:cc="http://creativecommons.org/ns#"','xmlns:cc="http://attacker.example/"'),
  annotated.replace('xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"','xmlns:rdf2="http://www.w3.org/1999/02/22-rdf-syntax-ns#"'),
  annotated.replace('xlink:href="#titleArc"','xlink:href="https://attacker.example/arc"'),
  annotated.replace('xlink:href="#titleArc"','xlink:href="#metalPaint"'),
  annotated.replace('xlink:href="#titleArc"','xlink:href="#unknownLocal"'),
  annotated.replace('<tspan x="0"','<tspan onload="alert(1)" x="0"'),
  annotated.replace('font-family:Arial','font-family:Arial;behavior:url(https://attacker.example/evil)'),
  annotated.replace('font-family:Arial','font-family:Arial;fill:u\\72l(https://attacker.example/evil)'),
  annotated.replace('<![CDATA[','<![CDATA[.cls-3{fill:url(https://attacker.example/x)} '),
  annotated.replace('<![CDATA[','<![CDATA[.cls-3{fill:expression(alert(1))} '),
  annotated.replace('<tspan x="0"','<tspan xmlns="http://www.w3.org/1999/xhtml" x="0"'),
  annotated.replace('<text class="cls-2"','<text xmlns:evil="https://attacker.example/" class="cls-2"'),
  annotated.replace('<dc:format>','<dc:format xml:lang="zz" unknown:payload="1">')
 ];
 for(const [i,attack] of attacks.entries()){
  assert.notEqual(attack,annotated,'attack mutation '+i+' must be effective');
  assert.throws(()=>validatePreservedSVG(attack,undefined),undefined,'Node must reject Illustrator injection '+i);
  assert.throws(()=>validateSource(project(attack)),undefined,'project validation must reject injection '+i);
 }
});
test('strict XML scanner treats Adobe SVG styling CDATA as static CSS only',()=>{
 const svg=annotated.replace('font-family:Arial','font-family:Arial;fill:#00ffaa');
 assert.doesNotThrow(()=>validatePreservedSVG(svg,undefined));
 const bads=[
  annotated.replace('<![CDATA[','<![CDATA[<script>alert(1)</script>'),
  annotated.replace('<style type="text/css">','<style type="text/css"><!DOCTYPE svg>'),
  annotated.replace('<![CDATA[','<![CDATA[.cls-1{fill:red}\\65vil('),
  annotated.replace('<dc:title>','<dc:title><![CDATA[secret]]>'),
  annotated.replace('xmlns:xlink="http://www.w3.org/1999/xlink"','xmlns:xlink="https://wrong.example/xlink"')
 ];
 for(const str of bads)assert.throws(()=>validatePreservedSVG(str,undefined));
});
