import test from 'node:test';
import assert from 'node:assert/strict';
import {selectionAncestors} from '../src/designer-context.js';

test('M0: publishing empty selection must not read ancestors from null',()=>{
 assert.deepEqual(selectionAncestors(null,[]),[]);
 assert.deepEqual(selectionAncestors(undefined,[]),[]);
 assert.deepEqual(selectionAncestors({selector:undefined,ancestors:[{name:'wrong'}]},[]),[]);
});

test('M0: selection paths apply only to matching single object',()=>{
 const path=[{name:'body',key:'body'},{name:'h1',key:'#heading'}];
 const info={selector:'#heading',ancestors:path};
 assert.equal(selectionAncestors(info,['#heading']),path);
 assert.deepEqual(selectionAncestors(info,['#other']),[]);
 assert.deepEqual(selectionAncestors(info,['#heading','#other']),[]);
 assert.deepEqual(selectionAncestors({selector:'#heading',ancestors:null},['#heading']),[]);
});
