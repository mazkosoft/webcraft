import test from 'node:test';
import assert from 'node:assert/strict';
import {addAuthoredLook,authoredLookDelta} from '../src/authored-look.js';
import {starterSiteFiles} from '../src/site-style-defaults.js';
import {appendRule,editRule} from '../src/css-source.js';
import {managedSiteTheme} from '../src/site-design-theme.js';
import {packProjectComponents,importComponentPack} from '../src/m5-resource-pack.js';
import {validateComponents} from '../src/m5-component-model.js';
const project=()=>{const p={id:crypto.randomUUID(),name:'原版测试',entry:'index.html',files:[{path:'index.html',data:btoa('<!doctype html><html><head></head><body></body></html>')}],patches:{'index.html':{}}};p.files=starterSiteFiles(p);return p;};
const source={element:{kind:'snapshot',w:140,h:44,snapshot:{tag:'button',attrs:{type:'button'},styles:{'background-color':'#424242','border-top-width':'2px',padding:'10px'},children:[{text:'夜间目录'}]}}};
test('one editable original with a managed rule and exact compatibility roundtrip',()=>{
 const p=project(),name='hs-style-新按钮',sheet=managedSiteTheme(p);
 const {rule}=appendRule(p,sheet,'.'+name);editRule(p,rule.id,{'background-color':'#424242','border-width':'2px'});
 const master=addAuthoredLook(p,source,{name:'新按钮',lookClass:name,css:rule.css});
 assert.equal(master.lookClass,name);assert.deepEqual(validateComponents(p.components),p.components);
 assert.throws(()=>addAuthoredLook(p,source,{name:'冲突的来源',lookClass:name,css:{}}),/原版/);
 const q=project();
 const alias=appendRule(q,managedSiteTheme(q),'.'+name).rule;editRule(q,alias.id,{'background-color':'#101010'});
 const result=importComponentPack(q,packProjectComponents(p,{components:[master.id],styles:[]}),{allowRename:true});
 const imported=q.components.find(c=>c.id!==master.id);
 assert.ok(result);assert.notEqual(imported.lookClass,name);assert.equal(imported.template.element.snapshot.attrs.class,imported.lookClass);
});
test('master CSS delta only migrates changed artwork tokens, never local instance layout',()=>{
 const original={css:{'background-color':'#424242',width:'140px'}},draft={css:{'background-color':'#b35278',width:'160px','border-radius':'12px'}};
 assert.deepEqual(authoredLookDelta(original,draft),{'background-color':'#b35278','border-radius':'12px'});
 assert.deepEqual(draft.css,{width:'160px'});
});
test('unsupported authored effects never become a flattened editable original',async()=>{
 const {editableLookCaptureBoundary}=await import('../src/authored-look.js');
 assert.equal(editableLookCaptureBoundary({css:{color:'black'},states:{hover:{opacity:'.5'}}}),null);
 assert.match(editableLookCaptureBoundary({variants:{tablet:{css:{color:'red'}}}}),/设备/);
 assert.match(editableLookCaptureBoundary({appearance:{before:{css:{color:'red'}}}}),/装饰/);
});
test('published master keeps exact newly referenced bitmap bytes only',async()=>{
 const {addMasterDraftBitmaps}=await import('../src/authored-look.js');
 const p=project(),file={path:'assets/original.png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/WQAAAAASUVORK5CYII='};
 const branch={files:[file,{...file,path:'assets/private.png'}]};
 const artwork={element:{kind:'snapshot',snapshot:{tag:'section',children:[{tag:'img',attrs:{src:file.path},children:[]}]}}};
 addMasterDraftBitmaps(p,branch,[artwork]);
 assert.deepEqual(p.files.filter(f=>f.path.startsWith('assets/')),[file]);
 assert.throws(()=>addMasterDraftBitmaps(p,{files:[{...file,data:'AAAA'}]},[artwork]),/冲突/);
});
test('legacy instance-to-master shortcuts cannot drop authored identity or bypass the draft',async()=>{
 const {addInstance,updateMasterFromInstance}=await import('../src/m5-project-ops.js');
 const p=project(),name='hs-style-已发布',sheet=managedSiteTheme(p);
 const {rule}=appendRule(p,sheet,'.'+name);editRule(p,rule.id,{color:'#444444'});
 const master=addAuthoredLook(p,source,{name:'已发布组件',lookClass:name,css:{color:'#444444'}});
 const instance=addInstance(p,p.entry,master.id);
 const before=JSON.stringify(p);
 assert.throws(()=>updateMasterFromInstance(p,p.entry,instance.key),/原版编辑/);
 assert.equal(JSON.stringify(p),before);
});
