import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutEdit,layoutDescription,paddingValues,layoutProperties} from '../src/layout-model.js';

test('visual alignment maps physical directions correctly for row, column and grid',()=>{
 const value={horizontal:'flex-end',vertical:'flex-start'};
 const row=layoutEdit({display:'flex','flex-direction':'row'},'alignment',value);
 assert.equal(row['justify-content'],'flex-end');assert.equal(row['align-items'],'flex-start');
 const column=layoutEdit({display:'flex','flex-direction':'column'},'alignment',value);
 assert.equal(column['align-items'],'flex-end');assert.equal(column['justify-content'],'flex-start');
 const grid=layoutEdit({display:'grid'},'alignment',value);
 assert.equal(grid['justify-items'],'flex-end');assert.equal(grid['align-items'],'flex-start');
 assert.equal(layoutDescription(grid).horizontal,'flex-end');
 assert.equal(layoutDescription(column).vertical,'flex-start');
 assert.throws(()=>layoutEdit({display:'block'},'alignment',value));
 assert.throws(()=>layoutEdit({display:'flex'},'alignment',{horizontal:'middle',vertical:'center'}));
});
test('two gaps can be changed together, while individual gaps remain independent',()=>{
 const css={display:'grid','row-gap':'12px','column-gap':'24px',color:'red'};
 const updated=layoutEdit(css,'gap-preset',16);
 assert.equal(updated['column-gap'],'16px');assert.equal(updated['row-gap'],'16px');assert.equal(updated.color,'red');
 assert.equal(layoutEdit(updated,'column-gap',20)['row-gap'],'16px');
 assert.throws(()=>layoutEdit(css,'gap-preset',''));assert.throws(()=>layoutEdit(css,'gap-preset',-1));
});
test('four-sided CSS padding retains shorthand semantics and does not delete imported styles',()=>{
 assert.deepEqual(paddingValues({padding:'8px'}),[8,8,8,8]);
 assert.deepEqual(paddingValues({padding:'8px 16px'}),[8,16,8,16]);
 assert.deepEqual(paddingValues({padding:'1px 2px 3px'}),[1,2,3,2]);
 assert.deepEqual(paddingValues({padding:'1px 2px 3px 4px'}),[1,2,3,4]);
 assert.deepEqual(paddingValues({padding:'10% 5px'}),[null,5,null,5]);
 const before={padding:'4px 8px',color:'red'},after=layoutEdit(before,'padding-left',28);
 assert.equal(after.padding,'4px 8px');assert.equal(after['padding-left'],'28px');assert.equal(after.color,'red');
 assert.ok(layoutProperties.includes('padding-left'));
 assert.ok(layoutProperties.includes('justify-items'));
});
