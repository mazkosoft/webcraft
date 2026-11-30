import {behaviorSteps} from './interaction-model.js';
/** Stable annotation IDs for editable DOM objects, with conservative migration. */
export function sourceHash(text){let n=2166136261;for(let i=0;i<text.length;i++){n^=text.charCodeAt(i);n=Math.imul(n,16777619);}return (n>>>0).toString(16);}
export function bindingHTML(project,path,raw){const b=project.editorBindings?.[path];return b?.hash===sourceHash(raw)&&typeof b.html==='string'?b.html:raw;}

export function remapEditorLocator(locator,aliases){
 if(typeof locator!=='string')return locator;
 if(aliases.has(locator))return aliases.get(locator);
 if(locator.startsWith('@text/')){
  const end=locator.lastIndexOf('/');
  if(end<=6)return locator;
  try{
   const owner=decodeURIComponent(locator.slice(6,end)),next=remapEditorLocator(owner,aliases);
   return next===owner?locator:'@text/'+encodeURIComponent(next)+locator.slice(end);
  }catch{return locator;}
 }
 const root=/^\[data-studio-added="[-a-z0-9]+"\](?= > )/i.exec(locator)?.[0];
 return root&&aliases.has(root)?aliases.get(root)+locator.slice(root.length):locator;
}
export function remapEditorPatchReferences(patch,aliases){
 const map=value=>remapEditorLocator(value,aliases);
 if(patch.element){
  for(const key of ['source','parent'])if(patch.element[key])patch.element[key]=map(patch.element[key]);
  if(patch.element.members)patch.element.members=patch.element.members.map(map);
 }
 if(patch.visualMask?.source)patch.visualMask.source=map(patch.visualMask.source);
 if(patch.domOrder)patch.domOrder=patch.domOrder.map(map);
 if(patch.domParent?.parent)patch.domParent.parent=map(patch.domParent.parent);
 for(const step of behaviorSteps(patch.behavior))step.target=map(step.target);
 return patch;
}
export const sourcePageIdPattern=/^[a-z0-9-]{8,90}$/i;
const stableAttributes=['id','data-testid','data-test','name','role','aria-label','href','src','alt'];
function nodeDescriptor(el,cache=new WeakMap()){
 const path=[],parentPath=[];let node=el,lastGroup=null;
 while(node&&node.nodeType===1){
  const parent=node.parentElement;let position=1;
  if(parent){let byTag=cache.get(parent);if(!byTag){byTag=new Map();cache.set(parent,byTag);}
   let group=byTag.get(node.localName);
   if(!group){const members=[...parent.children].filter(x=>x.localName===node.localName),positions=new WeakMap();members.forEach((item,i)=>positions.set(item,i+1));group={positions,length:members.length};byTag.set(node.localName,group);}
   position=group.positions.get(node)||1;if(node===el)lastGroup=group;
  }
  path.unshift(node.localName+':'+position);node=parent;
 }
 parentPath.push(...path.slice(0,-1));
 const attrs=Object.fromEntries(stableAttributes.map(name=>[name,el.getAttribute(name)||'']).filter(([,v])=>v));
 return {tag:el.localName,ns:el.namespaceURI,path:path.join('/'),parent:parentPath.join('/'),
  siblings:lastGroup?.length||1,
  classes:(el.getAttribute('class')||'').split(/\s+/).filter(Boolean).sort().join(' '),
  text:(el.children.length? '':el.textContent||'').trim().replace(/\s+/g,' ').slice(0,200),attrs};
}

/** Pure matching policy: disallow mismatched identities and ambiguous identical siblings. */
export function bindingScore(old,fresh){
 if(old.tag!==fresh.tag||old.ns!==fresh.ns)return -Infinity;
 for(const key of ['id','data-testid','data-test','name'])if(old.attrs[key]&&fresh.attrs[key]&&old.attrs[key]!==fresh.attrs[key])return -Infinity;
 const semantic=stableAttributes.filter(key=>old.attrs[key]&&old.attrs[key]===fresh.attrs[key]);
 const meaningful=semantic.length>0;
 // Where several same-tag siblings exist, positional matching without identity
 // can silently attach a patch to a different item after an insertion.
 if(!meaningful&&Math.max(old.siblings,fresh.siblings)>1){
  // Repeated empty/textless items can shift positions when a designer inserts
  // cards or images. Never equate an nth-child position with object identity.
  if(!old.text||!fresh.text||old.text!==fresh.text)return -Infinity;
 }
 let score=0;
 if(old.path===fresh.path)score+=55;
 if(old.parent===fresh.parent)score+=20;
 if(old.classes&&old.classes===fresh.classes)score+=9;
 if(old.text&&old.text===fresh.text)score+=18;
 for(const key of semantic)score+=['id','data-testid','data-test'].includes(key)?90:24;
 return score;
}
export function rankBindingMatches(oldDescriptors,newDescriptors){
 const results=new Map(),used=new Set(),edges=[];
 // Index candidates by a durable attribute or exact structural path. A generic
 // same-tag match cannot reach the safety threshold unless one of these clues
 // is shared; there is no reason to compare every old node with every new node.
 const key=(item,prefix,identity)=>`${prefix}\0${item.tag}\0${item.ns}\0${identity}`;
 const indexed=new Map(),groups=new Map();
 const duplicateKey=item=>`${item.tag}\0${item.ns}\0${item.parent}\0${item.text}\0${item.classes}\0${JSON.stringify(item.attrs||{})}`;
 const counts=items=>{const map=new Map();for(const item of items){const k=duplicateKey(item);map.set(k,(map.get(k)||0)+1);}return map;};
 const oldCounts=counts(oldDescriptors),newCounts=counts(newDescriptors);
 const ambiguous=(item,counts)=>counts.get(duplicateKey(item))>1;
 const add=(k,i)=>{const list=indexed.get(k)||[];list.push(i);indexed.set(k,list);};
 for(let j=0;j<newDescriptors.length;j++){
  const item=newDescriptors[j];if(ambiguous(item,newCounts))continue;
  add(key(item,'path',item.path),j);
  for(const name of stableAttributes)if(item.attrs?.[name])add(key(item,name,item.attrs[name]),j);
 }
 for(let i=0;i<oldDescriptors.length;i++){
  const old=oldDescriptors[i];if(ambiguous(old,oldCounts))continue;
  const candidates=new Set(indexed.get(key(old,'path',old.path))||[]);
  for(const name of stableAttributes){const value=old.attrs?.[name];if(!value)continue;
   const list=indexed.get(key(old,name,value))||[];
   // Nonunique generic traits (role, shared class URLs) alone cannot safely
   // establish an object's identity in a huge imported page.
   if(list.length<=256)for(const j of list)candidates.add(j);
  }
  for(const j of candidates){const score=bindingScore(old,newDescriptors[j]);if(score>=70)edges.push({i,j,score});}
 }
 edges.sort((a,b)=>b.score-a.score||a.i-b.i||a.j-b.j);
 const byOld=new Map(),byNew=new Map();
 for(const edge of edges){if(!byOld.has(edge.i))byOld.set(edge.i,[]);byOld.get(edge.i).push(edge);if(!byNew.has(edge.j))byNew.set(edge.j,[]);byNew.get(edge.j).push(edge);}
 for(const e of edges){if(used.has(e.j)||results.has(e.i))continue;
  const next=byOld.get(e.i).find(other=>other.j!==e.j&&!used.has(other.j));
  const competing=byNew.get(e.j).find(other=>other.i!==e.i&&!results.has(other.i));
  if(next&&next.score>=e.score-12||competing&&competing.score>=e.score-12)continue;
  results.set(e.i,e.j);used.add(e.j);
 }
 return results;
}

export function prepareProjectBindings(project,validate=()=>{},{createPageId=()=>crypto.randomUUID()}={}){
 if(typeof DOMParser==='undefined')return;
 const legacy=!project.editorBindings;project.editorBindings??={};project.bindingDiagnostics??={};
 const pageOwners=new Map(Object.entries(project.editorBindings).filter(([,binding])=>binding.pageId).map(([path,binding])=>[binding.pageId,path]));
 for(const file of project.files){
  if(!/\.html?$/i.test(file.path))continue;
  const raw=new TextDecoder().decode(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))),hash=sourceHash(raw);
  const previous=project.editorBindings[file.path],unchanged=previous?.hash===hash;
  if(unchanged&&previous.version===3&&previous.pageId)continue;
  const doc=new DOMParser().parseFromString(unchanged?previous.html:raw,'text/html');
  const manifest=doc.querySelector('script[data-studio-project-patches]');
  if(legacy&&manifest&&!Object.keys(project.patches[file.path]||{}).length){
   try{const data=JSON.parse(manifest.textContent);if(data.format!=='homepage-studio-patches'||data.version!==1)throw Error('记录格式无效');project.patches[file.path]=data.patches;validate(project);}
   catch(error){throw Error('导出页编辑记录无效：'+error.message);}
  }
  for(const script of doc.querySelectorAll('script[data-studio-export-runtime],script[data-studio-project-patches]'))script.remove();
  const rawPageId=previous?.pageId||doc.documentElement.getAttribute('data-studio-page')||'';
  const pageId=sourcePageIdPattern.test(rawPageId)&&(!pageOwners.has(rawPageId)||pageOwners.get(rawPageId)===file.path)?
   rawPageId:createPageId(file.path);
  if(!sourcePageIdPattern.test(pageId)||pageOwners.has(pageId)&&pageOwners.get(pageId)!==file.path)
   throw Error('页面身份不合法或重复');
  pageOwners.set(pageId,file.path);
  doc.documentElement.setAttribute('data-studio-page',pageId);
  doc.documentElement.setAttribute('data-studio-source',hash);
  const accept=el=>!['script','style','link','meta','template'].includes(el.localName);
  const fresh=[...doc.body.querySelectorAll('*')].filter(accept);
  const bindingIds=new Map();
  for(const el of fresh){
   const id=el.getAttribute('data-studio-node');
   if(id)bindingIds.set(id,(bindingIds.get(id)||0)+1);
  }
  const assigned=new Set(),ambiguousIds=new Set();
  for(const el of fresh){
   const id=el.getAttribute('data-studio-node');
   if(id===null)continue;
   if(!/^[-a-z0-9]{1,90}$/i.test(id)||bindingIds.get(id)!==1){
    ambiguousIds.add(id);el.removeAttribute('data-studio-node');
   }else assigned.add(id);
  }
  let transferred=0;
  if(previous?.html){
   const oldDoc=new DOMParser().parseFromString(previous.html,'text/html');
   const old=[...oldDoc.body.querySelectorAll('[data-studio-node]')].filter(accept);
   const candidates=fresh.filter(el=>!el.hasAttribute('data-studio-node'));
   const oldCache=new WeakMap(),newCache=new WeakMap();
   const matches=rankBindingMatches(old.map(el=>nodeDescriptor(el,oldCache)),candidates.map(el=>nodeDescriptor(el,newCache)));
   for(const [i,j]of matches){
    const id=old[i].getAttribute('data-studio-node');if(!id||assigned.has(id)||ambiguousIds.has(id)||!/^[-a-z0-9]{1,90}$/i.test(id))continue;
    candidates[j].setAttribute('data-studio-node',id);assigned.add(id);transferred++;
   }
  }
  const idCounts=new Map();for(const el of doc.querySelectorAll('[id]'))idCounts.set(el.id,(idCounts.get(el.id)||0)+1);
  let ordinal=0;
  for(const el of fresh){
   if(!el.hasAttribute('data-studio-node')){
    let id;do{id='s'+hash+'-'+(++ordinal);}while(assigned.has(id));
    el.setAttribute('data-studio-node',id);assigned.add(id);
   }
  }
  if(legacy){
   const patches=project.patches[file.path]||{},aliases=new Map(),references=new Set(Object.keys(patches));
   for(const p of Object.values(patches)){
    for(const key of [...(p.element?.members||[]),...(p.domOrder||[])])references.add(key);
    for(const key of [p.element?.source,p.element?.parent,p.domParent?.parent,...behaviorSteps(p.behavior).map(step=>step.target)])if(key&&key!=='body')references.add(key);
   }
   for(const key of references){
    if(key.startsWith('@')||patches[key]?.element)continue;
    try{const els=doc.querySelectorAll(key),el=els[0];if(els.length===1&&el?.hasAttribute('data-studio-node')&&!(el.id&&idCounts.get(el.id)===1))aliases.set(key,'[data-studio-node="'+el.getAttribute('data-studio-node')+'"]');}catch{}
   }
   // Preserve either legacy record when two old locators already point to the same element.
   const keyCounts=new Map();
   for(const key of Object.keys(patches)){
    const target=remapEditorLocator(key,aliases);
    keyCounts.set(target,(keyCounts.get(target)||0)+1);
   }
   if([...keyCounts.values()].some(count=>count>1)){
    // Avoid a partial rewrite when relationships would become ambiguous too.
    aliases.clear();
   }
   const next=Object.fromEntries(Object.entries(patches).map(([key,value])=>[
    remapEditorLocator(key,aliases),remapEditorPatchReferences(value,aliases)
   ]));
   project.patches[file.path]=next;
  }
  const refs=Object.keys(project.patches[file.path]||{}).filter(k=>!k.startsWith('@')&&!project.patches[file.path][k]?.element);
  const unresolved=refs.filter(selector=>{try{return doc.querySelectorAll(selector).length!==1;}catch{return true;}});
  project.bindingDiagnostics[file.path]={transferred,unresolved};
  const doctype=/<!doctype[^>]*>/i.exec(raw)?.[0]||'<!doctype html>';
  project.editorBindings[file.path]={version:3,pageId,hash,html:doctype+'\n'+doc.documentElement.outerHTML};
 }
}

// Rebuild and compare the complete source projection. Generated workbench
// page UUIDs and local zoom/selection are not part of the source revision.
export function compareWorkbenchProjection(source,workbench,validate){
 const expected=structuredClone(source),candidate=structuredClone(workbench);
 for(const field of ['editorView','editorPageViews']){delete expected[field];delete candidate[field];}
 prepareProjectBindings(expected,validate,{createPageId:path=>{
  // Reuse only a valid random page UUID, only if the intact source did not
  // supply a page ID. The rebuilt cache still has to match every node,
  // reference, hash and HTML byte. No candidate IDs enter the source ledger.
  const assigned=candidate.editorBindings?.[path]?.pageId;
  if(typeof assigned!=='string'||!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(assigned))
   throw new Error('M1 副本缺少合法的本地页面身份；请重新打开工程再试');
  return assigned;
 }});
 return {expected,candidate};
}
