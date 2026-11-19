/**
 * Source-backed HTML moves preserve original files. Reparent is explicit and
 * reversible, never a conversion to CSS absolute positioning.
 */
const contentTags=new Set(['section','article','main','div','header','footer','nav','aside']);
const importTags=new Set([...contentTags,'p','h1','h2','h3','h4','h5','h6','img','figure','figcaption','span','ul','ol','li']);
export const stableImportedSelector=key=>typeof key==='string'&&
 (/^#[a-zA-Z_][a-zA-Z0-9_-]*$/.test(key)||/^\[data-studio-node="[a-zA-Z0-9-]{1,90}"\]$/.test(key));
const selectedSource=(nodes,patches,selected)=>{
 if(!Array.isArray(nodes)||!patches||!Array.isArray(selected)||selected.length!==1)return null;
 const source=nodes.find(n=>n.key===selected[0]),patch=patches[selected[0]],element=patch?.element;
 if(!source||source.locked)return null;
 if(element){
  if(element.kind!=='snapshot'||!contentTags.has(element.snapshot?.tag))return null;
  const pos=patch.css?.position;
  if(!['relative','static'].includes(pos)||element.anchor||
   ['x','y','width','height','rotation','scaleX','scaleY'].some(key=>patch.design?.[key]!==undefined)||
   patch.css?.transform&&!['none',''].includes(patch.css.transform))return null;
  return source;
 }
 // An imported element has no source-owned element. Only stable source
 // bindings can survive its move; nth-child addresses would drift.
 if(!stableImportedSelector(source.key)||!importTags.has(source.tag)||
  source.smart||!['static','relative'].includes(source.position)||
  !['none',''].includes(source.transform||'none')||
  !['none',''].includes(source.translate||'none')||
  !['none',''].includes(source.rotate||'none')||
  !['none',''].includes(source.scale||'none')||
  ['x','y','rotation','scaleX','scaleY','width','height'].some(k=>patch?.design?.[k]!==undefined)||
  patch?.motion||patch?.behavior)return null;
 return source;
};
export function nativeDOMDestinations(nodes,patches,selected){
 const source=selectedSource(nodes,patches,selected);
 if(!source)return [];
 const imported=!patches[source.key]?.element;
 const map=new Map(nodes.map(n=>[n.key,n]));
 const safeChain=key=>{
  const visited=new Set();
  for(let cursor=key;cursor;){
   if(cursor===source.key||visited.has(cursor)||!map.has(cursor)||map.get(cursor).locked)return false;
   visited.add(cursor);cursor=map.get(cursor).parent;
  }
  return true;
 };
 const sourceVisited=new Set();
 for(let cursor=source.key;cursor;){
  if(sourceVisited.has(cursor)||!map.has(cursor)||map.get(cursor).locked)return [];
  sourceVisited.add(cursor);cursor=map.get(cursor).parent;
 }
 const destinations=nodes.filter(node=>contentTags.has(node.tag)&&
  !node.locked&&node.key!==source.key&&node.key!==source.parent&&safeChain(node.key)&&
  (!imported||((stableImportedSelector(node.key)||patches[node.key]?.element?.kind==='snapshot')&&
   !node.smart&&!node.hidden&&(!node.position||['static','relative'].includes(node.position)))))
  .map(node=>({key:node.key,name:node.name||node.tag}));
 // Imported nodes may also move to body: live preview, runtime export and
 // static export now share the same root-container contract.
 if(source.parent&&source.parent!=='body')destinations.unshift({key:'body',name:'网页根层（body）'});
 return destinations;
}
export function stageNativeDOMReparent(patches,nodes,selected,target){
 if(typeof target!=='string'||!nativeDOMDestinations(nodes,patches,selected).some(item=>item.key===target))
  throw Error('目标 HTML 容器不可用、被锁定或可能形成循环嵌套');
 const next=structuredClone(patches),source=selected[0],element=next[source]?.element;
 if(element){
  if(target==='body')delete element.parent;
  else element.parent=target;
 }else{
  // Explicit body target is needed to distinguish "moved to the root"
  // from "no pending move" on reopen, undo and native website export.
  (next[source]??={}).domParent={parent:target};
 }
 return next;
}
