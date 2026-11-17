import test from 'node:test';
import assert from 'node:assert/strict';
import {describeDesignerScope,describeDocumentStatus} from '../src/designer-context.js';

test('scope communicates exactly how broad a change will be',()=>{
 assert.deepEqual([describeDesignerScope().scopeLabel,describeDesignerScope({keys:['a']}).impactCount],['无选择',1]);
 assert.equal(describeDesignerScope({keys:['a'],shared:true,matchCount:30}).impactLabel,'预计影响 30 个匹配对象');
 assert.equal(describeDesignerScope({keys:['a'],shared:true}).impactCount,null);
 assert.equal(describeDesignerScope({shared:true,matchCount:4}).editable,true);
 assert.equal(describeDesignerScope({keys:['a'],appearancePart:'before'}).mode,'appearance');
 assert.equal(describeDesignerScope({keys:['a','b','c']}).impactLabel,'同时修改 3 个选中对象');
});

test('read only, locked and mismatched styles never claim to be editable',()=>{
 for(const state of [{locked:true},{readOnly:true},{matched:false}]){
  const scope=describeDesignerScope({keys:['a'],...state});
  assert.equal(scope.editable,false);assert.ok(scope.reason);
 }
});

test('save status distinguishes applied document edits from pending source',()=>{
 assert.equal(describeDocumentStatus({phase:'saved',pendingSource:true}).state,'warning');
 assert.equal(describeDocumentStatus({phase:'saving'}).state,'saving');
 assert.equal(describeDocumentStatus({phase:'failed'}).state,'error');
 assert.equal(describeDocumentStatus({phase:'dirty'}).label,'未保存');
});
