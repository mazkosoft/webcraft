/**
 * M1-01c experimental identity-ledger adapter. Not wired into live editing.
 * A path/selector is a locator, NOT a permanent identity. Renames require an
 * explicit one-to-one mapping; changed external source is never silently
 * rebound by CSS selector or sibling position.
 */
import {sourcePages,validateSource} from './source-project.js';

export const SOURCE_IDENTITY_FORMAT='webcraft-source-identities';
export const SOURCE_IDENTITY_VERSION=1;
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const idOK=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(id);
const copy=value=>structuredClone(value);
const paths=project=>sourcePages(project);
const getFile=(project,path)=>project.files.find(file=>file.path===path);
const newId=()=>globalThis.crypto.randomUUID();

/**
 * Validate standalone identity metadata against a *specific* source project.
 * This ledger is not part of the legacy project and cannot mutate live storage.
 */
export function validateSourceIdentityLedger(input,ledger){
 const project=validateSource(copy(input));
 if(!record(ledger)||Object.keys(ledger).sort().join(',')!=='format,pages,projectId,version'||ledger.format!==SOURCE_IDENTITY_FORMAT||
  ledger.version!==SOURCE_IDENTITY_VERSION||ledger.projectId!==project.id||
  !record(ledger.pages)||Object.keys(ledger.pages).length!==paths(project).length)
  throw new Error('站点身份登记的版本、工程或页面数量不匹配');
 const used=new Set();
 const take=id=>{
  if(!idOK(id)||used.has(id))throw new Error('身份标识无效或重复');
  used.add(id);
 };
 for(const page of paths(project)){
  if(!Object.hasOwn(ledger.pages,page))throw new Error('身份登记缺少页面：'+page);
  const entry=ledger.pages[page],selectors=Object.keys(project.patches[page]||{});
  if(!record(entry)||Object.keys(entry).sort().join(',')!=='id,nodes'||!record(entry.nodes)||Object.keys(entry.nodes).length!==selectors.length)
   throw new Error('页面对象身份登记与编辑记录不一致：'+page);
  take(entry.id);
  for(const selector of selectors){
   if(!Object.hasOwn(entry.nodes,selector))throw new Error('身份登记缺少对象：'+selector);
   take(entry.nodes[selector]);
  }
  for(const key of Object.keys(entry.nodes))
   if(!Object.hasOwn(project.patches[page]||{},key))throw new Error('身份登记出现未知对象：'+key);
 }
 for(const page of Object.keys(ledger.pages))
  if(!paths(project).includes(page))throw new Error('身份登记出现未知页面：'+page);
 return copy(ledger);
}

export function createSourceIdentityLedger(input,{idFactory=newId}={}){
 const project=validateSource(copy(input)),used=new Set();
 const allocate=()=>{
  const id=idFactory();
  if(!idOK(id)||used.has(id))throw new Error('无法生成唯一身份标识');
  used.add(id);return id;
 };
 const pages=Object.create(null);
 for(const path of paths(project)){
  const nodes=Object.create(null);
  for(const selector of Object.keys(project.patches[path]||{}))nodes[selector]=allocate();
  pages[path]={id:allocate(),nodes};
 }
 const ledger={format:SOURCE_IDENTITY_FORMAT,version:SOURCE_IDENTITY_VERSION,projectId:project.id,pages};
 return validateSourceIdentityLedger(project,ledger);
}

const addedElementID=selector=>{
 const match=/^\[data-studio-added="([-a-z0-9]+)"\]$/i.exec(selector);
 return match?.[1]||null;
};
/**
 * Explicit rename plan. A renamed HTML source must be byte-identical to its
 * previous source; otherwise the migration cannot prove it is the same page.
 * On changed external HTML, existing patch selectors do NOT establish node
 * identity. Replacements receive new IDs and are reported for manual review.
 * Studio-owned nodes can retain IDs when their explicit element.id survives.
 */
export function migrateSourceIdentityLedger(beforeInput,afterInput,ledger,
 {pageRenames={},idFactory=newId}={}){
 const before=validateSource(copy(beforeInput)),after=validateSource(copy(afterInput));
 const source=validateSourceIdentityLedger(before,ledger);
 if(before.id!==after.id)throw new Error('不能跨工程迁移身份');
 if(!record(pageRenames))throw new Error('页面重命名映射无效');
 const oldPaths=new Set(paths(before)),newPaths=new Set(paths(after));
 const targets=new Set();
 for(const [oldPath,newPath] of Object.entries(pageRenames)){
  if(!oldPaths.has(oldPath)||!newPaths.has(newPath)||oldPath===newPath||
   targets.has(newPath)||oldPaths.has(newPath)||newPaths.has(oldPath))
   throw new Error('页面重命名路径冲突或不存在');
  if(getFile(before,oldPath).data!==getFile(after,newPath).data)
   throw new Error('页面重命名来源内容变化，不能自动继承 ID');
  targets.add(newPath);
 }
 const reverse=new Map(Object.entries(pageRenames).map(([a,b])=>[b,a]));
 // No implicit mapping based on equal content: copying a page creates a new identity.
 const used=new Set(Object.values(source.pages).flatMap(p=>[p.id,...Object.values(p.nodes)]));
 const allocate=()=>{
  const id=idFactory();
  if(!idOK(id)||used.has(id))throw new Error('无法生成唯一身份标识');
  used.add(id);return id;
 };
 const result=Object.create(null),unresolved=[],retired=[];
 for(const page of paths(after)){
  const oldPath=reverse.get(page)??(oldPaths.has(page)?page:null);
  const previous=oldPath?source.pages[oldPath]:null;
  const sourceUnchanged=oldPath&&getFile(before,oldPath).data===getFile(after,page).data;
  const nodes=Object.create(null),oldPatches=before.patches[oldPath]||{},newPatches=after.patches[page]||{};
  for(const [selector,patch] of Object.entries(newPatches)){
   const oldPatch=oldPatches[selector],explicitAdded=addedElementID(selector);
   const studioOwned=explicitAdded&&oldPatch?.element?.id===explicitAdded&&patch.element?.id===explicitAdded&&oldPatch.element.kind===patch.element.kind;
   if(previous&&Object.hasOwn(previous.nodes,selector)&&(sourceUnchanged||studioOwned))
    nodes[selector]=previous.nodes[selector];
   else{
    nodes[selector]=allocate();
    if(previous&&Object.hasOwn(previous.nodes,selector))
     unresolved.push({page,selector,oldId:previous.nodes[selector],newId:nodes[selector],reason:'source-changed-unverified'});
   }
  }
  if(previous)for(const [selector,id] of Object.entries(previous.nodes))
   if(!Object.hasOwn(newPatches,selector))retired.push({page,selector,id});
  result[page]={id:previous?.id||allocate(),nodes};
 }
 for(const oldPath of oldPaths)
  if(!newPaths.has(oldPath)&&!Object.hasOwn(pageRenames,oldPath))
   retired.push({page:oldPath,id:source.pages[oldPath].id});
 const next={format:SOURCE_IDENTITY_FORMAT,version:SOURCE_IDENTITY_VERSION,projectId:after.id,pages:result};
 return {ledger:validateSourceIdentityLedger(after,next),unresolved,retired,requiresReview:unresolved.length>0};
}
