/**
 * Native DOM parent moves are deliberately narrower than virtual layer groups.
 * Only source-owned, flow-positioned snapshot containers can move without
 * flattening imported HTML or guessing coordinate transformations.
 */
const contentTags=new Set(['section','article','main','div','header','footer','nav','aside']);
const selectedSource=(nodes,patches,selected)=>{
 if(!Array.isArray(nodes)||!patches||!Array.isArray(selected)||selected.length!==1)return null;
 const source=nodes.find(n=>n.key===selected[0]),patch=patches[selected[0]],element=patch?.element;
 if(!source||source.locked||element?.kind!=='snapshot'||!contentTags.has(element.snapshot?.tag))return null;
 const pos=patch.css?.position;
 if(!['relative','static'].includes(pos)||element.anchor||
  ['x','y','width','height','rotation','scaleX','scaleY'].some(key=>patch.design?.[key]!==undefined)||
  patch.css?.transform&&!['none',''].includes(patch.css.transform))return null;
 return source;
};
export function nativeDOMDestinations(nodes,patches,selected){
 const source=selectedSource(nodes,patches,selected);
 if(!source)return [];
 const map=new Map(nodes.map(n=>[n.key,n]));
 const safeChain=key=>{
  const visited=new Set();
  for(let cursor=key;cursor;){
   if(cursor===source.key||visited.has(cursor)||!map.has(cursor)||map.get(cursor).locked)return false;
   visited.add(cursor);cursor=map.get(cursor).parent;
  }
  return true;
 };
 // An existing malformed tree cannot be used as the basis for a safe move.
 const sourceVisited=new Set();
 for(let cursor=source.key;cursor;){
  if(sourceVisited.has(cursor)||!map.has(cursor)||map.get(cursor).locked)return [];
  sourceVisited.add(cursor);cursor=map.get(cursor).parent;
 }
 const destinations=nodes.filter(node=>contentTags.has(node.tag)&&
  !node.locked&&node.key!==source.key&&node.key!==source.parent&&safeChain(node.key))
  .map(node=>({key:node.key,name:node.name||node.tag}));
 if(source.parent)destinations.unshift({key:'body',name:'网页根层（body）'});
 return destinations;
}
export function stageNativeDOMReparent(patches,nodes,selected,target){
 if(typeof target!=='string'||!nativeDOMDestinations(nodes,patches,selected).some(item=>item.key===target))
  throw Error('目标 HTML 容器不可用、被锁定或可能形成循环嵌套');
 const next=structuredClone(patches),element=next[selected[0]].element;
 if(target==='body')delete element.parent;
 else element.parent=target;
 // These are only defined for free-positioned source elements, which were
 // rejected above. Keep original CSS flow, dimensions and breakpoints intact.
 return next;
}
