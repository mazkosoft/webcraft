import test from 'node:test';import assert from 'node:assert/strict';
import {newNavigationMaster,instantiateComponent,validateComponents,updateNavigationMaster,validateComponentRef,validateProjectStyles} from '../src/m5-component-model.js';
import {validateSource,sourceFiles} from '../src/source-project.js';
const id=(n)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const encode=t=>Buffer.from(t).toString('base64');
const project=()=>({id:id(77),name:'M5 test',entry:'index.html',files:[{path:'index.html',data:encode('<!doctype html><html><body></body></html>')}],patches:{'index.html':{}}});
test('M5 creates static safe navigation master, validated instance and links in ZIP',()=>{
 const p=project(),master=newNavigationMaster({id:id(1),name:'共享导航'});
 p.components=[master];
 const patch=instantiateComponent(master,{id:id(2),x:10,y:20});
 p.patches['index.html']['[data-studio-added="'+id(2)+'"]']=patch;
 assert.doesNotThrow(()=>validateSource(p));
 assert.equal(patch.element.snapshot.children[0].attrs.href,'index.html');
 assert.equal(p.components[0].template.element.snapshot.children[0].attrs.href,'index.html');
 assert.equal(p.patches['index.html']['[data-studio-added="'+id(2)+'"]'].componentRef.masterId,id(1));
});
test('M5 blocks fake master, unsafe navigation link and orphan instance',()=>{
 const p=project(),master=newNavigationMaster({id:id(1),name:'导航'});
 assert.throws(()=>updateNavigationMaster(master,{links:[{label:'注入',href:'javascript:alert(1)'}]}));
 assert.throws(()=>validateComponents([master,{...master,id:id(3)}]),/名称重复/);
 const patch=instantiateComponent(master,{id:id(4)});
 assert.throws(()=>validateComponentRef(patch.componentRef,[],patch),/主件/);
 p.patches['index.html']['[data-studio-added="'+id(4)+'"]']=patch;
 assert.throws(()=>validateSource(p),/主件/);
 assert.deepEqual(validateProjectStyles([]),[]);
});
