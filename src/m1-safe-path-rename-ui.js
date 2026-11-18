/**
 * B2 experimental safe path rename UI. Never writes to the current M1 IDB;
 * the only artifact is a reviewed, independently identified native ZIP.
 */
import {planM1SafePathRename,exportM1SafeRenamedCopy} from './m1-safe-path-rename.js';

const $=id=>document.getElementById(id);
export function bindM1SafePathRenameUI({getSelected,isBusy,setBusy,isCSSDirty,isHTMLDirty,status,refreshActions}){
 const panel=$('rename-panel'),from=$('rename-from'),to=$('rename-to');
 const analyze=$('rename-analyze'),summary=$('rename-summary'),refs=$('rename-references');
 const agree=$('rename-agree'),typed=$('rename-id'),download=$('rename-download');
 let preview=null,source=null,revision=0,sourceSignature=null;
 const clean=()=>getSelected()?.committed&&!isBusy()&&!isCSSDirty()&&!isHTMLDirty();
 function update(){
  from.disabled=!getSelected()?.committed||isBusy();
  to.disabled=!getSelected()?.committed||isBusy();
  analyze.disabled=!clean()||!from.value||!to.value||from.value===to.value;
  const item=getSelected(),valid=preview&&source===item&&revision===item?.revision&&
   sourceSignature===JSON.stringify(item.project)&&from.value===preview.from&&to.value===preview.to;
  download.disabled=!clean()||!valid||!agree.checked||typed.value!==item?.project.id;
  refreshActions();
 }
 function invalidate(message='修改更名路径后，需要重新进行只读引用检查。'){
  preview=null;source=null;sourceSignature=null;revision=0;
  agree.checked=false;typed.value='';refs.replaceChildren();summary.textContent=message;
  update();
 }
 function show(){
  const item=getSelected();
  panel.hidden=!item?.committed;from.replaceChildren();
  const empty=document.createElement('option');empty.value='';empty.textContent='请选择已有文件';
  from.append(empty);
  for(const file of item?.committed?item.project.files:[]){
   const opt=document.createElement('option');opt.value=file.path;opt.textContent=file.path;
   from.append(opt);
  }
  from.value='';to.value='';
  invalidate('只读分析相对链接与图片、CSS、SVG 引用，原项目不会改变。');
 }
 function examine(){
  if(!clean()||!from.value||!to.value)return;
  invalidate('正在分析工程路径引用…');
  try{
   const item=getSelected(),newProjectId=crypto.randomUUID();
   const candidate=planM1SafePathRename(item.project,{from:from.value,to:to.value.trim(),newProjectId});
   preview=candidate;source=item;revision=item.revision;
   sourceSignature=JSON.stringify(item.project);
   summary.textContent='可生成独立 M1 工程：'+from.value+' → '+to.value.trim()+
    '；需重写 '+candidate.references.length+' 处引用，涉及 '+candidate.changedFiles.length+
    ' 个文本文件；新工程 ID '+candidate.record.id+
    '。撤销历史从空栈开始，旧工程与历史保持不变。';
   refs.replaceChildren();
   if(!candidate.references.length){
    const note=document.createElement('p');note.className='hint';
    note.textContent='未发现需要替换的静态引用。';refs.append(note);
   }
   for(const r of candidate.references){
    const node=document.createElement('p');node.className='rename-ref';
    node.textContent=r.file+' · '+r.kind+'：'+r.before+' → '+r.after;
    refs.append(node);
   }
   update();
  }catch(error){
   invalidate('安全检查拒绝：'+(error?.message||String(error))+'。没有修改任何项目。');
  }
 }
 async function exportReviewed(){
  const item=getSelected();
  if(download.disabled||!preview||!clean()||!item)return;
  setBusy(true);
  try{
   // Re-plan on exact current project and inputs, rather than trusting
   // a stale preview or submitted user-controlled candidate JSON.
   if(source!==item||revision!==item.revision||sourceSignature!==JSON.stringify(item.project)||
    typed.value!==item.project.id||!agree.checked)throw Error('授权或来源修订已经变化');
   const rechecked=planM1SafePathRename(item.project,{
    from:from.value,to:to.value.trim(),newProjectId:preview.record.id
   });
   if(JSON.stringify(rechecked.record.project)!==JSON.stringify(preview.record.project)||
    JSON.stringify(rechecked.references)!==JSON.stringify(preview.references))
    throw Error('路径更名方案已变化，必须重新审核');
   const bytes=exportM1SafeRenamedCopy(rechecked,{presets:item.presets});
   const blob=new Blob([bytes],{type:'application/zip'}),url=URL.createObjectURL(blob);
   const a=document.createElement('a');a.href=url;
   a.download='webcraft-m1-rename-'+rechecked.record.id.slice(0,8)+'.zip';
   a.hidden=true;document.body.append(a);
   try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),12000);}
   status('已生成独立 M1 路径更名工程 ZIP（'+bytes.length+' 字节）；原项目与旧历史没有被改写。','ok');
   invalidate('导出后如需再次更名，请重新分析；新的 ZIP 可从实验室重新导入为新的工程。');
  }catch(error){status('路径更名导出失败：'+(error?.message||String(error)),'error');}
  finally{setBusy(false);update();}
 }
 from.addEventListener('change',()=>{
  const path=from.value;
  to.value=path;invalidate('请输入不同的新文件名（同一目录、同一扩展名）。');
 });
 to.addEventListener('input',()=>invalidate());
 analyze.addEventListener('click',examine);
 agree.addEventListener('change',update);
 typed.addEventListener('input',update);
 download.addEventListener('click',()=>void exportReviewed());
 return {show,isReady:()=>!!preview};
}
