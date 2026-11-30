import {behaviorSteps} from './interaction-model.js';
/**
 * M1 D1: a single reviewed DOM/SVG selector-key rebind.
 *
 * Changes a page's HTML bytes and re-keys its existing visual patches while
 * keeping the exact same node UUIDs. No object is allocated/retired. Dynamic
 * selector references, cached bindings, ambiguous anchors, and unreviewed
 * candidates are rejected. Only the isolated M1 store can commit it.
 */
import {validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';
import {planDOMRebindingCandidates} from './source-dom-rebinding.js';
import {packJournal,JOURNAL_LIMIT} from './history-journal.js';

const clone=x=>structuredClone(x);
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const canonical=x=>JSON.stringify(x,(k,v)=>obj(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const same=(a,b)=>canonical(a)===canonical(b);
const decode=s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
const MAX_HTML=2_000_000;
const hasOwn=(record,key)=>record&&own(record,key);
const encode=s=>{
 const bytes=new TextEncoder().encode(s);
 if(bytes.byteLength>MAX_HTML)throw Error('重绑定 HTML 超过 2 MB');
 let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(text);
};
function rewriteBehaviorTarget(patch,remaps){
 const updated=clone(patch);
 for(const step of behaviorSteps(updated?.behavior))if(remaps.has(step.target))step.target=remaps.get(step.target);
 return updated;
}
/** All deterministic relationship rewrites needing separate user approval. */
export function collectM1RebindRelationships(project,path,candidates){
 if(!obj(project?.patches?.[path])||!Array.isArray(candidates))return [];
 const lookup=new Map(candidates.map(c=>[c.selector,c.toSelector]));
 const result=[];
 for(const [owner,patch] of Object.entries(project.patches[path])){
  for(const target of new Set(behaviorSteps(patch?.behavior).map(step=>step.target))){
   const to=lookup.get(target);
  if(typeof target!=='string'||!to||to===target)continue;
  const ownerAfter=lookup.get(owner);
  if(!ownerAfter)throw Error('交互关系所属对象未纳入逐项审核');
  result.push({ownerBefore:owner,ownerAfter,kind:'behavior-target',from:target,to,
   approvalKey:JSON.stringify([owner,target,to])});
  }
 }
 return result;
}
function validateChange(change){
 if(!obj(change)||change.kind!=='rebind'||typeof change.path!=='string'||!/\.html?$/i.test(change.path)||
  !obj(change.before)||!obj(change.after)||!Array.isArray(change.mapping)||
  !['data','patches'].every(k=>own(change.before,k)&&own(change.after,k))||
  Object.keys(change.before).sort().join('|')!=='data|patches'||
  Object.keys(change.after).sort().join('|')!=='data|patches'||
  !obj(change.before.patches)||!obj(change.after.patches)||
  typeof change.before.data!=='string'||typeof change.after.data!=='string'||
  change.before.data===change.after.data||!change.mapping.length||
  Object.keys(change).some(k=>!['kind','path','before','after','mapping','label','at'].includes(k)))
  throw Error('M1 DOM/SVG 重绑定历史格式无效');
 const oldKeys=Object.keys(change.before.patches);
 const newKeys=Object.keys(change.after.patches);
 if(oldKeys.length!==newKeys.length||change.mapping.length!==oldKeys.length||
  new Set(newKeys).size!==oldKeys.length)throw Error('重绑定必须完整一对一保留已有对象');
 const keys=new Set();
 const targets=new Set();
 const remaps=new Map(change.mapping.map(m=>[m.from,m.to]));
 for(const m of change.mapping){
  if(!obj(m)||Object.keys(m).sort().join('|')!=='from|id|to'||
   typeof m.from!=='string'||typeof m.to!=='string'||
   typeof m.id!=='string'||!/^[\w-]{8,100}$/.test(m.id)||
   !oldKeys.includes(m.from)||!newKeys.includes(m.to)||
   keys.has(m.from)||targets.has(m.to))
   throw Error('M1 DOM/SVG 重绑定身份、选择器或对象快照不匹配');
  keys.add(m.from);targets.add(m.to);
 }
 for(const m of change.mapping){
  const updated=rewriteBehaviorTarget(change.before.patches[m.from],remaps);
  if(!same(updated,change.after.patches[m.to]))
   throw Error('DOM/SVG 迁移历史出现未经审核的补丁或交互目标变更');
 }
 return clone(change);
}
export const validateM1RebindHistoryChange=validateChange;

export function readM1RebindHistoryState(project,change){
 const checked=validateChange(change);
 const page=project.files?.find(f=>f.path===checked.path);
 if(!page)throw Error('历史所指 HTML 页面已删除');
 return {data:page.data,patches:clone(project.patches?.[checked.path]||{})};
}
export function applyM1RebindHistoryProject(project,change,{forward=true}={}){
 const checked=validateChange(change);
 const current=forward?checked.before:checked.after;
 const next=forward?checked.after:checked.before;
 if(!same(readM1RebindHistoryState(project,checked),current))
  throw Error('DOM/SVG 重绑定历史与当前文件/补丁不一致');
 const file=project.files.find(f=>f.path===checked.path);
 file.data=next.data;
 project.patches[checked.path]=clone(next.patches);
 return {kind:'rebind',path:checked.path,refresh:true,refreshPatches:true};
}
export function applyM1RebindHistoryLedger(projectBefore,projectAfter,ledger,change,{forward=true}={}){
 const checked=validateChange(change);
 const old=validateSourceIdentityLedger(projectBefore,ledger),page=old.pages[checked.path];
 const next=clone(old),nodes={};
 for(const m of checked.mapping){
  const from=forward?m.from:m.to,to=forward?m.to:m.from;
  if(page.nodes[from]!==m.id||hasOwn(nodes,to))
   throw Error('重绑定的持久对象 ID 与现有登记不吻合');
  nodes[to]=m.id;
 }
 if(Object.keys(nodes).length!==Object.keys(page.nodes).length)
  throw Error('重绑定对象集合与原身份账本不一致');
 next.pages[checked.path].nodes=nodes;
 return validateSourceIdentityLedger(projectAfter,next);
}
function guardReferences(project,page,renames){
 // Rebinding a key must not leave an old locator in another patch's
 // parent/group/source reference, including within the same page. This
 // first slice rejects such graphs rather than rewriting them heuristically.
 const paths=Object.keys(project.patches||{});
 for(const path of paths)for(const [selector,patch] of Object.entries(project.patches[path]||{})){
  const value=patch?.element;
  const links=[value?.parent,value?.source,
   ...(Array.isArray(value?.members)?value.members:[])];
  if(path===page&&links.some(link=>typeof link==='string'&&
   [...renames].some(old=>link.includes(old))))
   throw Error('对象 '+selector+' 的父级/编组/复制关系依赖已更名的选择器，需要单独审核');
  if(path===page&&behaviorSteps(patch?.behavior).some(({target})=>
   [...renames].some(old=>target!==old&&target.includes(old))))
   throw Error('交互行为使用复合旧选择器，需要单独审核后再迁移');
 }
}
function checkHistory(journal,change){
 if(!obj(journal)||!Array.isArray(journal.undo)||!Array.isArray(journal.redo)||
  journal.undo.length>=JOURNAL_LIMIT||journal.redo.length)
  throw Error('重绑定前必须清空重做栈并保留完整撤销历史容量');
 const undo=[...clone(journal.undo),change];
 const packed=packJournal(undo,[]);
 if(!same(packed.undo,undo)||packed.redo.length)
  throw Error('重绑定历史预算不足，禁止静默裁剪之前的命令');
 return {undo:packed.undo,redo:[]};
}
export function stageM1ReviewedDOMRebind(projectInput,ledgerInput,journalInput,
 {path,html,decisions,relationApprovals={}}={}){
 const before=validateSource(clone(projectInput));
 const ledger=validateSourceIdentityLedger(before,ledgerInput);
 if(typeof path!=='string'||!/\.html?$/i.test(path)||
  typeof html!=='string'||!obj(decisions)||
  Object.keys(decisions).some(k=>decisions[k]!=='confirm'))
  throw Error('重绑定缺少安全页面或逐项确认');
 const file=before.files.find(f=>f.path===path);
 if(!file)throw Error('待重绑定的 HTML 页面不存在');
 if(before.editorBindings?.[path]||before.bindingDiagnostics?.[path])
  throw Error('原项目存在过期的 HTML 绑定缓存，必须先重建并单独审核');
 const htmlB64=encode(html);
 if(htmlB64===file.data)throw Error('HTML 未改变');
 const oldSelectors=Object.keys(before.patches?.[path]||{});
 if(!oldSelectors.length)throw Error('页面没有已编辑对象，不需要身份重绑定');
 if(Object.keys(decisions).length!==oldSelectors.length||
  !oldSelectors.every(key=>decisions[key]==='confirm'))
  throw Error('所有旧对象均须逐项确认');
 const plan=planDOMRebindingCandidates(decode(file.data),html,oldSelectors);
 if(plan.unresolved.length||plan.candidates.length!==oldSelectors.length)
  throw Error('存在重复/缺失/无法证明的 DOM/SVG 对象，不可按旧身份迁移');
 const rename=new Set(plan.candidates.filter(c=>c.selector!==c.toSelector).map(c=>c.selector));
 if(!rename.size)throw Error('对象选择器未变化，应使用普通 HTML 逐项审核');
 const targets=new Set(plan.candidates.map(c=>c.toSelector));
 if(targets.size!==plan.candidates.length)throw Error('存在重复重绑定目标');
 guardReferences(before,path,rename);
 const relationshipChanges=collectM1RebindRelationships(before,path,plan.candidates);
 if(!obj(relationApprovals)||Object.keys(relationApprovals).length!==relationshipChanges.length||
  !relationshipChanges.every(relation=>relationApprovals[relation.approvalKey]==='confirm')||
  Object.values(relationApprovals).some(value=>value!=='confirm'))
  throw Error('交互目标引用发生变化，需逐项单独批准每条目标关系');
 const after=clone(before);
 after.files.find(f=>f.path===path).data=htmlB64;
 const patch={},mapping=[];
 const remaps=new Map(plan.candidates.map(c=>[c.selector,c.toSelector]));
 for(const item of plan.candidates){
  patch[item.toSelector]=rewriteBehaviorTarget(before.patches[path][item.selector],remaps);
  mapping.push({from:item.selector,to:item.toSelector,id:ledger.pages[path].nodes[item.selector]});
 }
 after.patches[path]=patch;
 validateSource(after);
 const change=validateChange({
  kind:'rebind',path,
  before:{data:file.data,patches:clone(before.patches[path])},
  after:{data:htmlB64,patches:clone(patch)},mapping,
  label:'逐项审核 DOM/SVG 身份迁移 · '+path
 });
 const afterLedger=applyM1RebindHistoryLedger(before,after,ledger,change,{forward:true});
 const trial=clone(before);applyM1RebindHistoryProject(trial,change,{forward:true});
 if(!same(trial,after))throw Error('重绑定历史回放与目标项目不一致');
 applyM1RebindHistoryProject(trial,change,{forward:false});
 if(!same(trial,before))throw Error('重绑定无法完整撤销');
 const journal=checkHistory(journalInput,change);
 return {project:after,identityLedger:afterLedger,journal,change,plan,relationshipChanges};
}
export function stageM1ReviewedDOMRebindHistory(projectInput,ledgerInput,journalInput,direction){
 if(!['undo','redo'].includes(direction))throw Error('不支持的 DOM/SVG 历史方向');
 const project=validateSource(clone(projectInput));
 const ledger=validateSourceIdentityLedger(project,ledgerInput);
 const journal=clone(journalInput);
 const stack=direction==='undo'?journal.undo:journal.redo;
 if(!Array.isArray(stack)||!Array.isArray(journal.undo)||!Array.isArray(journal.redo)||!stack.length)
  throw Error('DOM/SVG 历史栈为空');
 const change=validateChange(stack.at(-1));
 const next=clone(project);
 applyM1RebindHistoryProject(next,change,{forward:direction==='redo'});
 validateSource(next);
 const nextLedger=applyM1RebindHistoryLedger(project,next,ledger,change,{forward:direction==='redo'});
 const undo=clone(journal.undo),redo=clone(journal.redo);
 if(direction==='undo'){undo.pop();redo.push(change);}
 else {redo.pop();undo.push(change);}
 const packed=packJournal(undo,redo);
 if(!same(packed.undo,undo)||!same(packed.redo,redo))
  throw Error('重绑定撤销/重做将裁剪历史，已拒绝');
 return {project:next,identityLedger:nextLedger,journal:{undo,redo},change};
}
