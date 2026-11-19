import test from 'node:test';
import assert from 'node:assert/strict';
import {gridTrackExpression} from '../src/grid-track-expression.js';

test('Grid track editor preserves authored rem, percent, minmax, repeat and CSS variables exactly',()=>{
 for(const value of [
  'minmax(12rem, 2fr) minmax(30%, 1fr)',
  'repeat(auto-fit, minmax(12rem, 1fr))',
  'minmax(0, 1fr)',
  '1fr 50%',
  'auto minmax(6rem, 40vh)',
  'repeat(3, minmax(0, 1fr))',
  'var(--site-grid-tracks)',
  'calc(100% - 2rem) minmax(0, 2fr)'
 ])assert.equal(gridTrackExpression(value),value);
 assert.equal(gridTrackExpression('  minmax(8rem, 2fr)  '),'minmax(8rem, 2fr)');
 assert.equal(gridTrackExpression('auto 1fr',{property:'grid-template-rows'}),'auto 1fr');
});

test('Grid track editor rejects ambiguous, unsafe, malformed or unsupported input',()=>{
 for(const input of [
  '', '24', 'repeat(2, 1fr', 'repeat(2, 1fr))', 'url(https://example.com/a)',
  'expression(alert(1))','1fr; display:none', '1fr\n2fr',
  '1fr <script>malicious</script>', 'calc(100% - 5px)!important',
  'rgb(255, 0, 0)', 'auto_foo()', 'repeat(repeat(repeat(repeat(repeat(repeat(repeat(repeat(repeat(2,1fr)))))))))',
  'x'.repeat(481)
 ])assert.throws(()=>gridTrackExpression(input),undefined,input);
 assert.throws(()=>gridTrackExpression('1fr',{property:'grid-auto-flow'}));
});

test('CSS.supports governs browser-only final validation without losing authored expression',()=>{
 const before=globalThis.CSS;
 try{
  globalThis.CSS={supports:(property,value)=>property==='grid-template-columns'&&value.includes('minmax')};
  assert.equal(gridTrackExpression('minmax(10rem, 1fr)'),'minmax(10rem, 1fr)');
  assert.throws(()=>gridTrackExpression('1fr 1fr'),/不支持/);
  assert.throws(()=>gridTrackExpression('auto',{property:'grid-template-rows'}),/不支持/);
 }finally{
  if(before===undefined)delete globalThis.CSS;
  else globalThis.CSS=before;
 }
});
