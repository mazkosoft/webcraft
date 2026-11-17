import test from 'node:test';
import assert from 'node:assert/strict';
import {createGridTrackEditor} from '../src/grid-track-editor.js';
const grid=createGridTrackEditor();
test('expands finite repeat and preserves minmax track proportions',()=>{
 const d=grid.describe('repeat(3, minmax(0, 1fr))','100px 100px 100px');
 assert.equal(d.tracks.length,3);assert.deepEqual(d.safePairs,[true,true]);assert.equal(d.inherited,false);
 const next=grid.resize('repeat(3, minmax(0, 1fr))','100px 100px 100px',0,20);
 assert.equal(next.value,'minmax(0, 1.2fr) minmax(0, 0.8fr) minmax(0, 1fr)');
});
test('px tracks retain total width and enforce minimum',()=>{
 const next=grid.resize('90px 110px','90px 110px',0,90);
 assert.equal(next.value,'180px 20px');
 const back=grid.resize('90px 110px','90px 110px',0,-999);
 assert.equal(back.value,'20px 180px');
});
test('computed track fallback explicitly signals a local pixel override',()=>{
 const d=grid.describe('repeat(auto-fit, minmax(180px, 1fr))','200px 200px 200px');
 assert.equal(d.inherited,true);
 assert.equal(grid.resize('repeat(auto-fit, minmax(180px, 1fr))','200px 200px 200px',1,30).value,'200px 230px 170px');
});
test('unsafe mixed units, track count mismatch and unknown expressions cannot resize',()=>{
 const d=grid.describe('1fr 200px','160px 200px');assert.deepEqual(d.safePairs,[false]);
 assert.throws(()=>grid.resize('1fr 200px','160px 200px',0,30));
 assert.equal(grid.describe('subgrid','none').editable,false);
 assert.equal(grid.describe('2fr 1fr','120px').editable,false);
 assert.equal(grid.describe('minmax(100px, 1fr) 1fr','120px 80px').inherited,true);
});
test('negative, malicious and invalid movement must not enter CSS',()=>{
 assert.throws(()=>grid.resize('1fr 1fr','100px 100px',0,Infinity));
 assert.equal(grid.describe('repeat(99, 1fr)','100px 100px').inherited,true);
 assert.equal(grid.expand('repeat(auto-fit, 1fr)'),null);
});
test('iframe injector serializes the actual grid track editor and is parseable',async()=>{
 const {renderSourceHTML}=await import('../src/source-project.js');
 const html=renderSourceHTML('<body><div id="a">Hello</div></body>',{},'http://127.0.0.1:4173');
 const script=html.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script?.includes('createGridTrackEditor'));
 const {Script}=await import('node:vm');assert.doesNotThrow(()=>new Script(script));
});
