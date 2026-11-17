/**
 * M1-01d: browser-only, read-only DOM/SVG rebinding *candidate* planner.
 * Does not write project patches, identity ledgers, HTML or editor bindings.
 * Unique id / data-studio-node and a unique stable ancestor are necessary
 * clues but NEVER proof of continuous identity across an external edit.
 * Every proposed candidate needs review before its old ID can be re-used.
 */
const MAX_HTML_LENGTH=2_000_000;
const MAX_SELECTORS=500;
const NS_HTML='http://www.w3.org/1999/xhtml';

const own=(o,key)=>Object.prototype.hasOwnProperty.call(o,key);
const identityKeys=['data-studio-node','id'];
const anchorKey=(kind,value)=>kind+'\0'+value;

function indexAnchors(doc){
 const found=new Map();
 for(const el of doc.querySelectorAll('[id],[data-studio-node]')){
  for(const kind of identityKeys){
   const value=el.getAttribute(kind);
   if(!value)continue;
   const key=anchorKey(kind,value),arr=found.get(key)||[];
   arr.push(el);found.set(key,arr);
  }
 }
 return found;
}
function stableAnchor(el,index){
 if(!el||el.nodeType!==1)return null;
 for(const kind of identityKeys){
  const value=el.getAttribute(kind);
  if(value&&index.get(anchorKey(kind,value))?.length===1)
   return {kind,value,tag:el.localName,ns:el.namespaceURI};
 }
 return null;
}
function enclosingAnchor(el,index){
 for(let parent=el.parentElement;parent;parent=parent.parentElement){
  const anchor=stableAnchor(parent,index);
  if(anchor)return anchor;
 }
 return null;
}
function matchingAnchor(a,b){
 return a&&b&&a.kind===b.kind&&a.value===b.value&&a.tag===b.tag&&a.ns===b.ns;
}
function locator(anchor){
 // CSS.escape handles external ids, including punctuation/whitespace.
 if(anchor.kind==='id')return '#'+CSS.escape(anchor.value);
 return '[data-studio-node="'+CSS.escape(anchor.value)+'"]';
}
function parseDocument(html){
 if(typeof document==='undefined'||typeof document.createElement!=='function')
  throw new Error('Browser HTML template parsing is required');
 // A detached <template> keeps scripts, images, frames and SVG resources
 // inert; do not append it to the live DOM or load an external URL.
 const template=document.createElement('template');
 template.innerHTML=html;
 return template.content;
}

/**
 * Compare actual, detached browser DOM trees from two raw source versions.
 * Returns a REVIEW-ONLY plan, not an identity transfer authorization.
 *
 * Keys are legacy patch selectors in the BEFORE source. Source page identity
 * and source file bytes must be checked separately by the migration layer.
 */
export function planDOMRebindingCandidates(beforeHTML,afterHTML,selectors){
 if(typeof beforeHTML!=='string'||typeof afterHTML!=='string'||
  beforeHTML.length>MAX_HTML_LENGTH||afterHTML.length>MAX_HTML_LENGTH||
  !Array.isArray(selectors)||selectors.length>MAX_SELECTORS||
  selectors.some(s=>typeof s!=='string'||!s||s.length>3000))
  throw new Error('DOM rebind input too large or malformed');
 if(new Set(selectors).size!==selectors.length)throw new Error('Repeated patch selectors');
 const oldDoc=parseDocument(beforeHTML),newDoc=parseDocument(afterHTML);
 const oldIndex=indexAnchors(oldDoc),newIndex=indexAnchors(newDoc);
 const matches=[],unresolved=[];
 const conflict=(selector,reason)=>unresolved.push({selector,reason});
 for(const selector of selectors){
  // Studio-owned objects are not present in the imported source DOM.
  if(selector.startsWith('@text/')||selector.startsWith('[data-studio-added=')||
   selector.startsWith('@')){conflict(selector,'not-source-dom');continue;}
  let oldNodes;
  try{oldNodes=oldDoc.querySelectorAll(selector);}catch{conflict(selector,'invalid-old-selector');continue;}
  if(oldNodes.length!==1){conflict(selector,oldNodes.length?'ambiguous-old-selector':'missing-old-target');continue;}
  const before=oldNodes[0],anchor=stableAnchor(before,oldIndex);
  if(!anchor){
   const weak=identityKeys.some(k=>before.getAttribute(k));
   conflict(selector,weak?'duplicate-old-anchor':'missing-stable-anchor');continue;
  }
  const key=anchorKey(anchor.kind,anchor.value),newNodes=newIndex.get(key)||[];
  if(newNodes.length!==1){conflict(selector,newNodes.length?'duplicate-new-anchor':'missing-new-anchor');continue;}
  const after=newNodes[0];
  if(after.namespaceURI!==before.namespaceURI||after.localName!==before.localName){
   conflict(selector,'element-type-or-namespace-changed');continue;
  }
  // Require a distinct, uniquely identifiable ancestor. A same-id element
  // moved under a different section is only a conflict, not a safe candidate.
  const scopeBefore=enclosingAnchor(before,oldIndex),scopeAfter=enclosingAnchor(after,newIndex);
  if(!scopeBefore||!scopeAfter){conflict(selector,'unanchored-parent-context');continue;}
  if(!matchingAnchor(scopeBefore,scopeAfter)){conflict(selector,'parent-context-changed');continue;}
  // A second durable attribute disagreeing is stronger negative evidence.
  const contradictory=identityKeys.some(kind=>{
   if(kind===anchor.kind)return false;
   const left=before.getAttribute(kind),right=after.getAttribute(kind);
   return left&&right&&left!==right;
  });
  if(contradictory){conflict(selector,'conflicting-durable-attributes');continue;}
  const toSelector=locator(anchor);
  let resolved;
  try{resolved=newDoc.querySelectorAll(toSelector);}catch{conflict(selector,'unresolvable-target-selector');continue;}
  if(resolved.length!==1||resolved[0]!==after){conflict(selector,'unresolvable-target-selector');continue;}
  matches.push({selector,toSelector,anchorType:anchor.kind,
   tag:before.localName,namespace:before.namespaceURI||NS_HTML,
   parentAnchor:{type:scopeBefore.kind,value:scopeBefore.value},
   status:'candidate-needs-review'});
 }
 // Multiple legacy patches selecting one same target cannot be promoted as
 // two independent object identities, even when each had a unique selector.
 const seen=new Map();
 for(const m of matches){
  const key=m.anchorType+'\0'+m.toSelector;
  const arr=seen.get(key)||[];arr.push(m);seen.set(key,arr);
 }
 const valid=matches.filter(m=>{
  const aliases=seen.get(m.anchorType+'\0'+m.toSelector);
  if(aliases.length>1){conflict(m.selector,'multiple-patches-one-target');return false;}
  return true;
 });
 return {format:'webcraft-dom-rebind-plan',version:1,
  status:'review-required',candidates:valid,unresolved,
  counts:{reviewCandidates:valid.length,conflicts:unresolved.length},
  sourceBytesUnchanged:beforeHTML===afterHTML,
  readOnly:true};
}
