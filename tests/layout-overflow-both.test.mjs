import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutEdit} from '../src/layout-model.js';
import {mergeBreakpointEdit,effectivePatch} from '../src/document-model.js';

test('overflow recovery changes both axes in one transaction without touching layout or children',()=>{
 const before={display:'grid','grid-template-columns':'minmax(14rem, 2fr) minmax(30%, 1fr)',gap:'1rem','overflow-x':'clip','overflow-y':'hidden',color:'#123456'};
 const after=layoutEdit(before,'overflow-both','visible');
 assert.deepEqual(after,{...before,'overflow-x':'visible','overflow-y':'visible'});
 assert.deepEqual(before,{'display':'grid','grid-template-columns':'minmax(14rem, 2fr) minmax(30%, 1fr)',gap:'1rem','overflow-x':'clip','overflow-y':'hidden',color:'#123456'});
 const scroll=layoutEdit(after,'overflow-both','auto');
 assert.equal(scroll['overflow-x'],'auto');assert.equal(scroll['overflow-y'],'auto');
 for(const bad of ['hidden','clip','scroll','fixed',null,undefined])assert.throws(()=>layoutEdit(before,'overflow-both',bad));
});

test('mobile overflow recovery remains scoped to mobile and survives effective patch merge',()=>{
 const base={'#container':{css:{display:'grid','overflow-x':'hidden','overflow-y':'clip',gap:'2rem'},variants:{tablet:{css:{gap:'1rem'}}}}};
 const original=structuredClone(base),mobile={'#container':effectivePatch(base['#container'],390)};
 mobile['#container'].css=layoutEdit(mobile['#container'].css,'overflow-both','visible');
 const merged=mergeBreakpointEdit(base,mobile,390,true);
 assert.equal(effectivePatch(merged['#container'],390).css['overflow-x'],'visible');
 assert.equal(effectivePatch(merged['#container'],390).css['overflow-y'],'visible');
 assert.equal(effectivePatch(merged['#container'],1440).css['overflow-x'],'hidden');
 assert.equal(effectivePatch(merged['#container'],1440).css['overflow-y'],'clip');
 assert.equal(effectivePatch(merged['#container'],768).css.gap,'1rem');
 assert.deepEqual(base,original);
});
