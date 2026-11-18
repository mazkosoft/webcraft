/**
 * M1 batch B: opt-in human review for changed HTML source and the existing
 * DOM/SVG stable-anchor candidate planner. The UI never executes pasted HTML,
 * never changes the live workbench, and never writes without a reviewed
 * transaction plus an exact-ID confirmation. Conflicts are fail-closed.
 */
import {prepareReviewedSourceHTMLUpdate} from './source-reviewed-transaction.js';
import {stageM1ReviewedDOMRebind,collectM1RebindRelationships} from './m1-reviewed-dom-rebind.js';

const MAX_HTML=2_000_000;
const $=id=>document.getElementById(id);
const utf8=new TextEncoder();
const decoder=new TextDecoder('utf-8',{fatal:true});
const decode=data=>decoder.decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
const encode=text=>{
 const bytes=utf8.encode(text);
 if(bytes.byteLength>MAX_HTML)throw new Error('HTML 审核上限为 2 MB');
 let raw='';
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(raw);
};
export function bindM1ReviewedHTMLUI({getSelected,openStore,onCommitted,isBusy,setBusy,isCSSDirty,status,refreshActions}){
 const panel=$('html-review-panel'),pick=$('html-review-file'),source=$('html-review-code');
 const examine=$('html-review-analyze'),commit=$('html-review-commit');
 const undoRebind=$('html-review-undo-rebind'),redoRebind=$('html-review-redo-rebind');
 const summary=$('html-review-summary'),list=$('html-review-list');
 const agree=$('html-review-agree'),typed=$('html-review-id');
 let preview=null,reference=null,revision=0,decisions={},relationDecisions={},proposal=null;
 const eligible=()=>getSelected()?.committed&&!isBusy()&&!isCSSDirty();
 const file=()=>getSelected()?.project?.files?.find(item=>item.path===pick.value&&/\.html?$/i.test(item.path));
 const dirty=()=>{
  const entry=file();
  if(!entry||source.disabled)return false;
  try{return encode(source.value)!==entry.data;}catch{return true;}
 };
 const isDirty=()=>!!getSelected()?.committed&&dirty();
 function clearReview(note='请修改已有 HTML，然后点击「分析身份候选」。'){
  preview=null;proposal=null;decisions={};relationDecisions={};reference=null;
  list.replaceChildren();summary.textContent=note;
  agree.checked=false;typed.value='';
  update();
 }
 function update(){
  const valid=eligible()&&!!file()&&!source.disabled;
  const dirtyNow=dirty();
  pick.disabled=!getSelected()?.committed||isBusy();
  source.readOnly=isBusy();
  examine.disabled=!valid||!dirtyNow;
  const current=getSelected();
  const matching=preview&&reference===current&&revision===current.revision&&dirtyNow;
  commit.disabled=!matching||preview.status!=='ready-in-memory'||
   !agree.checked||typed.value!==current.project.id;
  const clean=eligible()&&!isDirty();
  undoRebind.disabled=!clean||current.journal?.undo?.at(-1)?.kind!=='rebind';
  redoRebind.disabled=!clean||current.journal?.redo?.at(-1)?.kind!=='rebind';
  refreshActions();
 }
 function load(preferred=''){
  const item=getSelected();
  const files=item?.committed?item.project.files.filter(f=>/\.html?$/i.test(f.path)):[];
  panel.hidden=!item?.committed;
  pick.replaceChildren();
  for(const entry of files){
   const option=document.createElement('option');option.value=entry.path;option.textContent=entry.path;
   pick.append(option);
  }
  pick.value=files.some(f=>f.path===preferred)?preferred:files[0]?.path||'';
  pick.dataset.path=pick.value;
  const selectedFile=file();
  source.disabled=true;source.value='';
  try{
   if(selectedFile&&selectedFile.data.length*3/4<=MAX_HTML){
    source.value=decode(selectedFile.data);
    source.disabled=false;
   }
  }catch{}
  const note=!selectedFile?'该工程没有 HTML 页面。':source.disabled?
   '页面 HTML 不是有效 UTF-8 或超出 2 MB 审核上限。不能在此提交。':
   '只分析来源 HTML 的稳定锚点证据；不会运行脚本，也不代表已核验资源依赖或网页视觉效果。';
  clearReview(note);
 }
 function decisionsFor(){
  const page=pick.value,checked={};
  for(const selector of Object.keys(decisions))
   if(decisions[selector])checked[selector]='confirm';
  return {[page]:checked};
 }
 function relationApprovalsFor(){
  const confirmed={};
  for(const [key,approved] of Object.entries(relationDecisions))if(approved)confirmed[key]='confirm';
  return confirmed;
 }
 function prepare(){
  const item=getSelected();
  if(!item?.committed||!file()||source.disabled)throw new Error('需要已持久化的 M1 HTML 工程');
  if(!dirty())throw new Error('HTML 未更改，无须创建新修订');
  if(isCSSDirty())throw new Error('请先保存 CSS 草稿，再审核 HTML');
  const after=structuredClone(item.project);
  after.files.find(f=>f.path===pick.value).data=encode(source.value);
  const plan=prepareReviewedSourceHTMLUpdate(item.project,after,item.identityLedger,decisionsFor());
  // Once all individual approvals are present, also validate the *actual*
  // selector rekey. A visual candidate alone is insufficient to prove that
  // behavior targets, group references or the existing history are safe.
  if(plan.status==='ready-in-memory'&&plan.review.some(row=>row.selector!==row.toSelector)){
   try{stageM1ReviewedDOMRebind(item.project,item.identityLedger,item.journal,
    {path:pick.value,html:source.value,decisions:decisionsFor()[pick.value],
     relationApprovals:relationApprovalsFor()});}
   catch(error){plan.status='blocked';plan.conflicts.push({page:pick.value,
    reason:'身份迁移仍需处理：'+(error?.message||String(error))});}
  }
  return {plan,after};
 }
 function renderConflicts(){
  for(const prior of list.querySelectorAll('.html-review-conflict'))prior.remove();
  for(const issue of preview?.conflicts||[]){
   const block=document.createElement('p');block.className='html-review-conflict';
   block.textContent='无法自动确认 · '+issue.page+' / '+(issue.selector||'整页')+'：'+issue.reason;
   list.append(block);
  }
 }
 function showReview(){
  list.replaceChildren();
  if(!preview)return update();
  const eligibleCandidates=preview.review;
  for(const match of eligibleCandidates){
   const row=document.createElement('label');row.className='html-review-candidate';
   const checkbox=document.createElement('input');checkbox.type='checkbox';
   checkbox.dataset.selector=match.selector;checkbox.checked=!!decisions[match.selector];
   checkbox.setAttribute('aria-label','确认同一对象：'+match.selector);
   const detail=document.createElement('span');
   const heading=document.createElement('strong');heading.textContent=match.selector+' → '+match.toSelector;
   const description=document.createElement('small');
   description.textContent='稳定锚点 '+match.anchorType+' · 父级 '+match.parentAnchor.type+': '+match.parentAnchor.value;
   detail.append(heading,description);row.append(checkbox,detail);list.append(row);
   checkbox.onchange=()=>{
    decisions[match.selector]=checkbox.checked;
    // Reconfirm relationships after changing any identity approval.
    relationDecisions={};
    for(const input of list.querySelectorAll('.html-review-relation input'))input.checked=false;
    try{preview=prepare().plan;summary.textContent=summaryText(preview);}
    catch(error){preview=null;summary.textContent='审核已失效：'+error.message;}
    renderConflicts();update();
   };
  }
  // D2: changing a behavior target is a distinct user-approved graph edit.
  // Each relationship stays unchecked even when the node identities are
  // individually confirmed; a general HTML consent is not enough.
  for(const item of collectM1RebindRelationships(getSelected()?.project,pick.value,preview.review)){
   const relation=document.createElement('label');relation.className='html-review-relation';
   const checkbox=document.createElement('input');checkbox.type='checkbox';
   checkbox.dataset.relationKey=item.approvalKey;
   checkbox.checked=!!relationDecisions[item.approvalKey];
   checkbox.setAttribute('aria-label','单独批准交互关系：'+item.ownerBefore+' '+item.from+' → '+item.to);
   const detail=document.createElement('span');
   detail.textContent='单独批准交互目标迁移 · '+item.ownerBefore+' → '+item.ownerAfter+
    '：'+item.from+' → '+item.to+'（不批准则禁止整体提交）';
   relation.append(checkbox,detail);list.append(relation);
   checkbox.onchange=()=>{
    relationDecisions[item.approvalKey]=checkbox.checked;
    try{preview=prepare().plan;summary.textContent=summaryText(preview);}
    catch(error){preview=null;summary.textContent='审核失效：'+error.message;}
    renderConflicts();update();
   };
  }
  renderConflicts();
  update();
 }
 function summaryText(plan){
  const n=plan.review.length,c=plan.conflicts.length,p=plan.pendingOrRejected.length;
  return c?'发现 '+c+' 项冲突：不能提交；请恢复可验证锚点或另行备份并处理。':
   p?'有 '+n+' 项可审核候选，尚未确认 '+p+' 项；每项必须由你明确确认。':
   '全部 '+n+' 项候选已确认，'+(plan.review.some(row=>row.selector!==row.toSelector)?
    '将按确认结果迁移真实补丁选择器及 UUID，并建立可撤销的单条重绑定历史。':
    'HTML 源码更改不需要重映射补丁选择器。')+
   ' 请勾选总确认并输入工程 ID。';
 }
 function analyze(){
  if(!eligible()||!dirty())return;
  try{
   decisions={};relationDecisions={};
   const result=prepare();
   preview=result.plan;proposal=result.after;
   reference=getSelected();revision=reference.revision;
   summary.textContent=summaryText(preview);agree.checked=false;typed.value='';
   showReview();
  }catch(error){
   clearReview('分析被阻止：'+(error?.message||String(error)));
   status('HTML 审核未通过：'+(error?.message||String(error)),'error');
  }
 }
 async function save(){
  const item=getSelected();
  if(!item?.committed||isBusy()||commit.disabled||!preview||reference!==item)return;
  let store;
  setBusy(true);
  try{
   // Regenerate the trusted handoff from the current textarea and the actual
   // checkbox approvals; do not trust old preview objects or user-editable UI.
   const {plan}=prepare();
   if(plan.status!=='ready-in-memory'||item.revision!==revision||
    typed.value!==item.project.id||!agree.checked)
    throw new Error('HTML 审核内容、授权或修订号已变化');
   store=await openStore();
   let saved;
   if(plan.review.some(row=>row.selector!==row.toSelector)){
    const action={type:'apply',confirmationId:item.project.id,page:pick.value,
     html:source.value,decisions:decisionsFor()[pick.value],
     relations:relationApprovalsFor()};
    // Browser-inert stage before IDB submission; the store repeats this
    // stage against its latest persisted project inside the CAS transaction.
    stageM1ReviewedDOMRebind(item.project,item.identityLedger,item.journal,
     {path:pick.value,html:source.value,decisions:action.decisions,
     relationApprovals:action.relations});
    saved=await store.commitReviewedRebind(item.project.id,revision,action);
   }else saved=await store.commitReviewed(item.project.id,revision,plan);
   onCommitted(saved,pick.value);
   status(saved.record.receipt.mode==='reviewed-dom-rebind'?
    '已原子重绑定 DOM/SVG 身份修订 '+saved.record.revision+'；可撤销、重做。':
    '已按逐项确认结果原子保存 HTML 修订 '+saved.record.revision+'；未修改正式工作台。','ok');
  }catch(error){
   status('HTML 审核提交失败：'+(error?.message||String(error)),'error');
   summary.textContent='写入失败，原修订未被此操作改变；请重新恢复最新工程并分析。';
   preview=null;
  }finally{store?.close();setBusy(false);update();}
 }
 async function historyRebind(direction){
  const item=getSelected(),control=direction==='undo'?undoRebind:redoRebind;
  if(!item?.committed||isBusy()||control.disabled)return;
  let store;setBusy(true);
  try{
   store=await openStore();
   const saved=await store.commitReviewedRebind(item.project.id,item.revision,
    {type:direction,confirmationId:item.project.id});
   onCommitted(saved,saved.record.receipt.page);
   status('DOM/SVG 身份重绑定'+(direction==='undo'?'撤销':'重做')+
    '已原子保存为修订 '+saved.record.revision+'。','ok');
  }catch(error){status('DOM/SVG 历史操作已拒绝：'+(error?.message||String(error)),'error');}
  finally{store?.close();setBusy(false);update();}
 }
 undoRebind.addEventListener('click',()=>void historyRebind('undo'));
 redoRebind.addEventListener('click',()=>void historyRebind('redo'));
 source.addEventListener('input',()=>{clearReview('HTML 草稿已更改；需要重新分析。');update();});
 pick.addEventListener('change',()=>{
  const old=pick.dataset.path;
  if(old&&old!==pick.value){
   const entry=getSelected()?.project?.files?.find(f=>f.path===old);
   let modified=false;
   try{modified=!source.disabled&&!!entry&&encode(source.value)!==entry.data;}catch{modified=true;}
   if(modified&&!confirm('切换页面会放弃尚未保存的 HTML 草稿。继续吗？')){pick.value=old;return;}
  }
  load(pick.value);
 });
 examine.addEventListener('click',analyze);
 agree.addEventListener('change',update);typed.addEventListener('input',update);
 commit.addEventListener('click',()=>void save());
 return {show:load,isDirty};
}
