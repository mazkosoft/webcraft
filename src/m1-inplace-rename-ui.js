/**
 * B3: explicit same-ID path rename, CAS-guarded commit and reversible journal.
 * Unlike B2 fresh-copy export, this never mutates production storage and can
 * only move existing paths after a separate human approval for the original ID.
 */
import {stageM1InPlacePathRename} from './m1-inplace-path-rename.js';

const $=id=>document.getElementById(id);
export function bindM1InPlaceRenameUI({
 getSelected,openStore,isBusy,setBusy,isCSSDirty,isHTMLDirty,
 status,refreshActions,onCommitted
}){
 const from=$('rename-from'),to=$('rename-to'),typed=$('rename-id');
 const approve=$('rename-inplace-agree'),note=$('rename-inplace-note');
 const commit=$('rename-commit-original'),undo=$('rename-inplace-undo'),redo=$('rename-inplace-redo');
 const analyze=$('rename-analyze');
 let plan=null,source=null,revision=-1,signature='';
 const clean=()=>!!getSelected()?.committed&&!isBusy()&&!isCSSDirty()&&!isHTMLDirty();
 const verified=()=>{
  const item=getSelected();
  return clean()&&source===item&&revision===item.revision&&
   signature===JSON.stringify(item.project)&&plan&&
   from.value===plan.receipt.from&&to.value.trim()===plan.receipt.to;
 };
 function update(){
  const item=getSelected();
  const confirmed=!!item&&approve.checked&&typed.value===item.project.id;
  commit.disabled=!confirmed||!verified();
  undo.disabled=!clean()||!confirmed||item.journal.undo.at(-1)?.kind!=='rename';
  redo.disabled=!clean()||!confirmed||item.journal.redo.at(-1)?.kind!=='rename';
  refreshActions();
 }
 function reset(message='同 ID 更名需要重新分析。'){
  plan=null;source=null;revision=-1;signature='';
  note.textContent=message;
  approve.checked=false;
  update();
 }
 function show(){
  reset('原 M1 修订和身份账本不会被自动修改；如需同 ID 写回，请分析静态引用后单独确认。撤销/重做仅适用于当前历史栈顶的路径更名。');
 }
 function examine(){
  const item=getSelected();
  plan=null;source=null;
  if(!clean()||!from.value||!to.value)return update();
  try{
   const staged=stageM1InPlacePathRename(item.project,item.identityLedger,item.journal,
    {type:'apply',from:from.value,to:to.value.trim(),confirmationId:item.project.id});
   plan=staged;source=item;revision=item.revision;signature=JSON.stringify(item.project);
   note.textContent='同 ID 原子写回可用：修订 '+item.revision+' → '+(item.revision+1)+
    '；可逆更名命令 1 项，改写 '+staged.references.length+' 处静态引用，'+
    '将保留已有 '+item.journal.undo.length+' 条撤销历史、现有页面/DOM/SVG 身份、原始备份。';
  }catch(error){
   note.textContent='同 ID 写回不安全：'+(error?.message||String(error))+
    '。可继续使用上方独立新 ID ZIP，不会覆盖原存档。';
  }
  update();
 }
 async function run(type){
  const item=getSelected();
  const authorized=clean()&&item&&approve.checked&&typed.value===item.project.id&&
   (type==='apply'?verified():type==='undo'?
    item.journal.undo.at(-1)?.kind==='rename':item.journal.redo.at(-1)?.kind==='rename');
  if(!authorized)return;
  const expected=item.revision;
  const action={type,confirmationId:item.project.id};
  if(type==='apply'){action.from=from.value;action.to=to.value.trim();}
  const oldSignature=JSON.stringify(item.project);
  setBusy(true);update();
  let store;
  try{
   // Recheck against the exact in-memory view. The authoritative store
   // independently regenerates the operation WITHIN the same IDB transaction.
   stageM1InPlacePathRename(item.project,item.identityLedger,item.journal,action);
   if(getSelected()!==item||item.revision!==expected||
    JSON.stringify(item.project)!==oldSignature)
    throw Error('审核期间工程内容已发生变化，必须重新分析');
   store=await openStore();
   const saved=await store.commitPathRename(item.project.id,expected,action);
   onCommitted(saved);
   status('已以同一工程 ID 原子'+(type==='apply'?'保存路径更名':type==='undo'?'撤销更名':'重做更名')+
    '，当前 M1 修订 '+saved.record.revision+'。历史、身份、预设及原始备份已保留。','ok');
  }catch(error){
   status('同 ID 路径更名未提交：'+(error?.message||String(error)),'error');
   note.textContent='操作被拒绝，不会覆盖原工程；如其他页面已更新修订，请先恢复最新 M1 工程。';
   plan=null;
  }finally{store?.close();setBusy(false);update();}
 }
 from.addEventListener('change',()=>reset('源路径已改变，需要重新分析。'));
 to.addEventListener('input',()=>reset('新路径已改变，需要重新分析。'));
 analyze.addEventListener('click',examine);
 approve.addEventListener('change',update);
 typed.addEventListener('input',update);
 commit.addEventListener('click',()=>void run('apply'));
 undo.addEventListener('click',()=>void run('undo'));
 redo.addEventListener('click',()=>void run('redo'));
 return {show,update};
}
