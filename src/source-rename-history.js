/**
 * Reversible source-file path move, using compact changed-file snapshots.
 * File bytes of the renamed binary are NOT duplicated in the journal.
 * Input must be constructed by the trusted M1 rename planner.
 */
const clone=x=>structuredClone(x),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const canonical=x=>JSON.stringify(x,(k,v)=>obj(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const same=(a,b)=>canonical(a)===canonical(b);
function side(change,forward){return forward?change.before:change.after;}
function target(change,forward){return forward?change.after:change.before;}
function location(change,forward){return forward?change.path:change.to;}
function destination(change,forward){return forward?change.to:change.path;}
function validState(x){
 return obj(x)&&Object.keys(x).sort().join('|')==='bindings|diagnostics|entry|files'&&
 typeof x.entry==='string'&&Array.isArray(x.files)&&obj(x.bindings)&&obj(x.diagnostics)&&
 x.files.every(f=>obj(f)&&Object.keys(f).sort().join('|')==='data|path'&&
  typeof f.path==='string'&&typeof f.data==='string')&&
 Object.values(x.bindings).every(v=>v===null||obj(v))&&
 Object.values(x.diagnostics).every(v=>v===null||obj(v));
}
export function validateSourceRenameChange(change){
 if(!obj(change)||change.kind!=='rename'||typeof change.path!=='string'||
  typeof change.to!=='string'||change.path===change.to||
  !validState(change.before)||!validState(change.after)||
  Object.keys(change).some(k=>!['kind','path','to','before','after','label','at'].includes(k))||
  (change.label!==undefined&&(typeof change.label!=='string'||change.label.length>160))||
  (change.at!==undefined&&(!Number.isSafeInteger(change.at)||change.at<0)))
  throw Error('M1 文件更名历史格式无效');
 const oldFiles=new Set(),newFiles=new Set();
 for(const [items,paths] of [[change.before.files,oldFiles],[change.after.files,newFiles]]){
  for(const f of items){if(paths.has(f.path))throw Error('M1 更名历史包含重复文件');paths.add(f.path);}
 }
 if(oldFiles.size!==newFiles.size||oldFiles.size>40)
  throw Error('M1 更名历史影响文件数量异常');
 const beforeBindings=Object.keys(change.before.bindings).sort();
 const afterBindings=Object.keys(change.after.bindings).sort();
 if(beforeBindings.length!==afterBindings.length||beforeBindings.length>40||
  Object.keys(change.before.diagnostics).length!==beforeBindings.length||
  Object.keys(change.after.diagnostics).length!==afterBindings.length)
  throw Error('M1 更名绑定缓存历史不完整');
 return clone(change);
}
export function readSourceRenameState(project,change,{forward=true}={}){
 const version=validateSourceRenameChange(change),model=side(version,forward);
 const src=location(version,forward),dst=destination(version,forward);
 if(!project.files.some(f=>f.path===src)||project.files.some(f=>f.path===dst))
  throw Error('更名历史源文件不存在或目标被占用');
 const files=model.files.map(f=>{
  const found=project.files.find(v=>v.path===f.path);
  if(!found)throw Error('更名历史受影响文件不存在：'+f.path);
  return {path:f.path,data:found.data};
 });
 const bindings={},diagnostics={};
 for(const key of Object.keys(model.bindings)){
  bindings[key]=clone(project.editorBindings?.[key]??null);
  diagnostics[key]=clone(project.bindingDiagnostics?.[key]??null);
 }
 return {entry:project.entry,files,bindings,diagnostics};
}
export function applySourcePathRenameHistory(project,change,{forward=true}={}){
 const version=validateSourceRenameChange(change),expected=side(version,forward);
 if(!same(readSourceRenameState(project,version,{forward}),expected))
  throw Error('更名历史前状态与当前工程不一致');
 const from=location(version,forward),to=destination(version,forward);
 const file=project.files.find(f=>f.path===from);
 file.path=to;
 if(/\.html?$/i.test(from)){
  for(const key of ['patches','editorBindings','bindingDiagnostics']){
   const map=project[key];
   if(map&&own(map,from)){
    if(own(map,to))throw Error('更名历史目标页面元数据路径已被占用');
    map[to]=map[from];delete map[from];
   }
  }
 }
 const next=target(version,forward);
 for(const entry of next.files){
  const current=project.files.find(f=>f.path===entry.path);
  if(!current)throw Error('更名历史无法恢复源文件：'+entry.path);
  current.data=entry.data;
 }
 project.entry=next.entry;
 for(const [name,field] of [['bindings','editorBindings'],['diagnostics','bindingDiagnostics']]){
  const values=next[name];
  if(!Object.keys(values).length)continue;
  if(!project[field]&&Object.values(values).some(x=>x!==null))project[field]={};
  for(const [path,value] of Object.entries(values)){
   if(value===null){if(project[field])delete project[field][path];}
   else project[field][path]=clone(value);
  }
  if(project[field]&&Object.keys(project[field]).length===0)delete project[field];
 }
 if(!same(readSourceRenameState(project,version,{forward:!forward}),next))
  throw Error('更名历史应用结果与目标状态不一致');
 return {kind:'rename',path:to,refresh:true};
}
