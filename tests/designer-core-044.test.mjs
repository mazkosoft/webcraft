import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newProject,createNode,History} from '../src/model.js';
import {applySourceHistoryChange} from '../src/source-history-operations.js';
import {createGridTrackEditor} from '../src/grid-track-editor.js';
const code=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');

test('Grid row and column tracks preserve author units on safe adjacent edits',()=>{
 const grid=createGridTrackEditor();
 const resized=grid.resize('1fr 2fr 1fr','100px 200px 100px',0,25);
 assert.equal(resized.value,'1.25fr 1.75fr 1fr');
 assert.throws(()=>grid.resize('minmax(0, 80px) 120px','80px 120px',0,10),/约束/);
 assert.equal(grid.resize('80px 120px','80px 120px',0,10).value,'90px 110px');
 assert.equal(grid.describe('auto 1fr','60px 80px').editable,true); // computed fallback is explicit and warns inherited
 assert.equal(grid.describe('repeat(auto-fit, minmax(140px,1fr))','140px 140px').inherited,true);
});

test('Grid row controls are present in both inspector and live canvas',()=>{
 const panel=code('layout-panel.js'),canvas=code('dom-canvas.js');
 assert.match(panel,/data-track-axis="row"/);
 assert.match(panel,/grid-template-rows/);
 assert.match(panel,/trackAxis==='row'\?'clientY':'clientX'/);
 assert.match(panel,/computed=s.css\?\.\[gridProperty\(\)\]/); // row gestures must never read the column sizes
 assert.match(canvas,/for\(const axis of \['column','row'\]\)/);
 assert.match(canvas,/dataset.gridAxis=axis/);
 assert.match(canvas,/g.axis==='row'\?b.y-a.y:b.x-a.x/);
});

test('HTML file undo keeps the current entry point unchanged',()=>{
 const project={entry:'index.html',files:[{path:'index.html',data:'main'},{path:'pages/other.html',data:'new'}],patches:{}};
 const effect=applySourceHistoryChange(project,{kind:'file',path:'pages/other.html',before:'old',after:'new'});
 assert.equal(effect.path,'pages/other.html');assert.equal(project.entry,'index.html');
 assert.equal(project.files[1].data,'old');
 applySourceHistoryChange(project,{kind:'file',path:'pages/other.html',before:'old',after:'new'},{forward:true});
 assert.equal(project.files[1].data,'new');assert.equal(project.entry,'index.html');
});

test('corrupt history actions are rejected before consuming undo state',()=>{
 const project={entry:'index.html',files:[{path:'index.html',data:'original'}],patches:{}};
 assert.throws(()=>applySourceHistoryChange(project,{kind:'file',path:'missing.html',before:'changed',after:'z'}),/不存在/);
 assert.equal(project.files[0].data,'original');
});

test('HTML patch and stylesheet history produce explicit follow-up effects',()=>{
 const project={entry:'index.html',files:[{path:'index.html',data:'html'}],patches:{'index.html':{}}};
 const result=applySourceHistoryChange(project,{kind:'patch',path:'index.html',before:{'#title':{text:'a'}},after:{'#title':{text:'b'}}});
 assert.equal(result.refreshPatches,true);assert.equal(project.patches['index.html']['#title'].text,'a');
 assert.deepEqual(applySourceHistoryChange(project,{kind:'styles',path:'index.html',before:{files:[{path:'index.html',data:'before'}]},after:{files:[{path:'index.html',data:'after'}]}}),{kind:'styles',path:'index.html',refreshStyles:true,refreshPatches:false});
 assert.equal(project.files[0].data,'before');
});

test('freeform history restores undo and redo after restarting a project',()=>{
 const project=newProject();const history=new History(project);
 const a=structuredClone(project);a.name='First';history.push(a);
 const b=structuredClone(a);b.name='Second';history.push(b);
 const undone=history.undo();assert.equal(undone.name,'First');
 const packet=history.pack();assert.equal(packet.items.length,3);assert.equal(packet.index,1);
 const restored=History.restore(undone,packet);
 assert.equal(restored.undo().name,project.name);
 assert.equal(restored.redo().name,'First');
 assert.equal(restored.redo().name,'Second');
});

test('freeform history drops unsafe or mismatched journals',()=>{
 const project=newProject(),history=new History(project);history.push({...project,name:'Draft'});
 const packed=history.pack();assert.equal(History.restore(project,packed).items.length,1);
 assert.equal(History.restore(project,{format:'wrong',items:[]}).items.length,1);
 assert.equal(History.restore(project,history.pack({maxBytes:10})).items.length,1);
});

test('freeform work can be copied into the real HTML/CSS workflow without changing its source',async()=>{
 const {freeformToSource}=await import('../src/freeform-to-source.js');
 const {sourceFiles}=await import('../src/source-project.js');
 const original=newProject('个人主页');
 original.pages[0].nodes.push(createNode('heading',{text:'MY HOMEPAGE',x:120,y:40}));
 original.pages[0].nodes.push(createNode('button',{text:'Go inside',href:'#',x:140,y:175}));
 const originalJSON=JSON.stringify(original);
 const converted=freeformToSource(original,{id:'copy-project'});
 assert.equal(converted.id,'copy-project');assert.equal(converted.entry,'index.html');
 assert.equal(converted.runScripts,false);assert.deepEqual(converted.patches,{});
 const files=sourceFiles(converted),html=new TextDecoder().decode(files['index.html']);
 assert.match(html,/MY HOMEPAGE/);assert.match(html,/Go inside/);
 assert.match(html,/style.css/);assert.ok(files['style.css']);assert.ok(files['site.js']);
 assert.equal(JSON.stringify(original),originalJSON,'conversion must not mutate the freeform document');
});

test('freeform image assets remain in converted source project',async()=>{
 const {freeformToSource}=await import('../src/freeform-to-source.js');
 const {sourceFiles}=await import('../src/source-project.js');
 const original=newProject();
 original.assets.push({id:'asset-1',name:'tiny.png',type:'image/png',data:'data:image/png;base64,aGVsbG8=',width:1,height:1,size:5});
 original.pages[0].nodes.push(createNode('image',{assetId:'asset-1'}));
 const converted=freeformToSource(original,{id:'asset-copy'});
 const files=sourceFiles(converted);
 assert.equal(new TextDecoder().decode(files['assets/asset-1.png']),'hello');
 assert.match(new TextDecoder().decode(files['index.html']),/assets\/asset-1\.png/);
});

test('validated freeform documents preserve their last edit time for history consistency',()=>{
 const project=newProject();project.updatedAt=123456789;
 const validated=(History.restore(project,{format:'invalid'})).items[0];
 assert.equal(validated.updatedAt,123456789);
});

test('legacy conversion chooser lists saved works rather than silently converting only the active one',()=>{
 const ui=code('source-ui.js');
 assert.match(ui,/import \{listProjects\} from '\.\/storage\.js'/);
 assert.match(ui,/const works=\(await listProjects\(\)\)\.sort/);
 assert.match(ui,/picker\.showModal\(\)/);
 assert.match(ui,/freeformToSource\(legacy\)/);
 assert.match(ui,/source-from-freeform/);
});

test('oversized freeform history produces a visible save limitation instead of silent loss',()=>{
 const app=code('app.js');
 assert.match(app,/historyNotSaved=journal===null/);
 assert.match(app,/历史因体积过大未持久化/);
});
