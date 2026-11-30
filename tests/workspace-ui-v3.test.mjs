import test from 'node:test';
import assert from 'node:assert/strict';
import {enabledShortcut,pageRows} from '../src/workspace-ui-v3.js';
const state={engine:'html',editable:true,scope:'instance',keys:['a']};
test('workspace proxies require the real command, editable HTML target and selection',()=>{
 assert.equal(enabledShortcut({disabled:false},state),true);
 for(const s of [{...state,engine:'freeform'},{...state,editable:false},{...state,keys:[]}])assert.equal(enabledShortcut({disabled:false},s),false);
 assert.equal(enabledShortcut(null,state),false);assert.equal(enabledShortcut({disabled:true},state),false);
});
test('structure and single-object shortcuts respect selection scope',()=>{
 for(const scope of ['shared','appearance'])assert.equal(enabledShortcut({}, {...state,scope},{structure:true}),false);
 assert.equal(enabledShortcut({}, {...state,scope:'multiple',keys:['a','b']},{single:true}),false);
 assert.equal(enabledShortcut({}, {...state,scope:'multiple',keys:['a','b']},{structure:true}),true);
});
test('page rows reflect the native page order, search filter and disabled groups',()=>{
 const group={tagName:'OPTGROUP',label:'内部',disabled:true};const hidden={tagName:'OPTGROUP',hidden:true};
 const select={options:[{value:'one',textContent:'首页'},{value:'two',textContent:'关于',parentElement:group},{value:'three',textContent:'隐藏',hidden:true},{value:'four',textContent:'隐藏组',parentElement:hidden}]};
 assert.deepEqual(pageRows(select),[{key:'one',label:'首页',group:'',disabled:false},{key:'two',label:'关于',group:'内部',disabled:true}]);
});
