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

const patternSource=readFileSync(new URL('./fixtures/m4/illustrator-pattern-symbol.svg',import.meta.url),'utf8');
test('local pattern fills, inherited patterns and symbol/use clones remain byte-identical as a project resource',()=>{
 const info=validatePreservedSVG(patternSource,undefined);
 assert.deepEqual([info.width,info.height,info.hasComplexEffects],[320,200,true]);
 const tree=scanSafeSVGXML(patternSource).list;
 assert.equal(tree.filter(n=>n.localName==='pattern').length,2);
 assert.equal(tree.filter(n=>n.localName==='use').length,2);
 assert.equal(tree.find(n=>n.localName==='pattern')?.getAttribute('patternTransform'),'rotate(10)');
 const p=project(patternSource);
 assert.strictEqual(validateSource(p),p);
 assert.equal(Buffer.from(p.files[1].data,'base64').toString(),patternSource);
});
test('pattern/use only accept internal drawable links and disallow executable or cross-origin references',()=>{
 const mutations=[
  patternSource.replace('xlink:href="#cornerIcon"','xlink:href="https://bad.example/icon"'),
  patternSource.replace('xlink:href="#cornerIcon"','xlink:href="//bad.example/icon"'),
  patternSource.replace('xlink:href="#cornerIcon"','xlink:href="data:image/svg+xml;base64,AAAA"'),
  patternSource.replace('href="#cornerIcon"','href="javascript:alert(1)"'),
  patternSource.replace('href="#cornerIcon"','href="#chrome"'),
  patternSource.replace('href="#cornerIcon"','href="#metalTile"'),
  patternSource.replace('href="#cornerIcon"','href="#missingDrawable"'),
  patternSource.replace('xlink:href="#metalTile"','xlink:href="#cornerIcon"'),
  patternSource.replace('xlink:href="#metalTile"','xlink:href="https://bad.example/pattern"'),
  patternSource.replace('<use href="#cornerIcon"','<use onclick="alert(1)" href="#cornerIcon"'),
  patternSource.replace('<use href="#cornerIcon"','<use style="fill:url(https://bad.example)" href="#cornerIcon"'),
  patternSource.replace('<symbol id="cornerIcon"','<symbol id="cornerIcon" xmlns="http://www.w3.org/1999/xhtml"'),
  patternSource.replace('</svg>','<script>alert(1)</script></svg>'),
  patternSource.replace('patternTransform="rotate(10)"','patternTransform="url(javascript:alert(1))"'),
  patternSource.replace('<pattern id="metalTile"','<pattern id="metalTile" href="#metalTile"'),
  patternSource.replace('<pattern id="metalTile"','<pattern id="metalTile" href="#shiftedTile"'),
  patternSource.replace('</symbol>','<use href="#cornerIcon" x="0" y="0" width="26" height="26"/></symbol>'),
  patternSource.replace('<path d="M3 3','<path fill="url(#shiftedTile)" d="M3 3'),
  patternSource.replace('<use href="#cornerIcon" x="130"','<use href="#cornerIcon" id="iconClone"><use href="#cornerIcon"/></use><use x="130"'),
 ];
 for(const [index,mutated] of mutations.entries()){
  assert.notEqual(mutated,patternSource,'effective mutation '+index);
  assert.throws(()=>validatePreservedSVG(mutated,undefined),undefined,'Reject unsafe pattern/use variant '+index);
  assert.throws(()=>validateSource(project(mutated)),undefined,'Reject unsafe pattern/use project variant '+index);
 }
});
test('deep local symbol and pattern chains cannot bypass graph cycle checks',()=>{
 let aliases='';
 for(let i=0;i<12;i++)aliases+='<pattern id="alias'+i+'" href="#'+(i===11?'metalTile':'alias'+(i+1))+'" />';
 const acyclic=patternSource.replace('</defs>',aliases+'</defs>');
 assert.doesNotThrow(()=>validatePreservedSVG(acyclic,undefined));
 const cyclic=acyclic.replace('href="#metalTile" />','href="#alias0" />');
 assert.throws(()=>validatePreservedSVG(cyclic,undefined),/循环引用|递归/);
 const sourceWithLongChain=patternSource.replace('xlink:href="#metalTile"','xlink:href="#alias0"').replace('</defs>',aliases+'</defs>');
 assert.doesNotThrow(()=>validatePreservedSVG(sourceWithLongChain,undefined));
});

test('actual Illustrator-style legacy enable-background and line-wrapped path attributes remain safe',()=>{
 const svg='<?xml version="1.0" encoding="utf-8"?>'+
  '<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style="enable-background:new 0 0 48 48;">'+
  '<style>.st0{fill:#28a8ea;stroke-miterlimit:10;overflow:visible;}</style>'+
  '<g><path class="st0" d="M0 0 L48 0\n L48 48 L0 48 Z"/></g></svg>';
 const parsed=validatePreservedSVG(svg,undefined);
 assert.equal(parsed.width,48);assert.equal(parsed.height,48);
 assert.equal(scanSafeSVGXML(svg).list.find(n=>n.localName==='path').getAttribute('d').includes('\n'),false);
 assert.throws(()=>validatePreservedSVG(svg.replace('enable-background:new 0 0 48 48','enable-background:url(https://bad.example/a)'),undefined));
 assert.throws(()=>validatePreservedSVG(svg.replace('overflow:visible','overflow:expression(alert(1))'),undefined));
 assert.throws(()=>validatePreservedSVG(svg.replace('stroke-miterlimit:10','stroke-miterlimit:10;behavior:url(javascript:evil)'),undefined));
});
