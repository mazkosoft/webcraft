/**
 * Source-backed HTML moves preserve original files. Reparent is explicit and
 * reversible, never a conversion to CSS absolute positioning.
 */
const contentTags=new Set(['section','article','main','div','header','footer','nav','aside']);
const importTags=new Set([...contentTags,'p','h1','h2','h3','h4','h5','h6','img','figure','figcaption','span','ul','ol','li','a','button']);
export const stableImportedSelector=key=>typeof key==='string'&&
 (/^#[a-zA-Z_][a-zA-Z0-9_-]*$/.test(key)||/^\[data-studio-node="[a-zA-Z0-9-]{1,90}"\]$/.test(key));
export const stableStructureSelector=key=>stableImportedSelector(key)||typeof key==='string'&&/^\[data-studio-added="[a-zA-Z0-9-]{1,90}"\]$/.test(key);
// Only studio-authored free Frames may opt into flow via the structure grip.
export function isFreeFramePatch(patch){
 const tag=patch?.element?.snapshot?.tag;
 const placement=['position','left','top','right','bottom','inset','inset-inline','inset-block','transform','translate','rotate','scale'];
 return patch?.element?.kind==='snapshot'&&['section','header','footer','nav'].includes(tag)&&!patch.element.anchor&&
  patch.css?.position==='absolute'&&/^[-\d.]+px$/.test(patch.css.left)&&/^[-\d.]+px$/.test(patch.css.top)&&
  !['right','bottom','inset','inset-inline','inset-block','transform','translate','rotate','scale'].some(k=>patch.css[k]!==undefined)&&!patch.motion&&!patch.behavior&&!patch.componentRef&&
  patch.design?.smart!==true&&!['width','height','rotation','scaleX','scaleY'].some(k=>patch.design?.[k]!==undefined)&&
  !Object.values(patch.variants||{}).some(v=>Object.keys(v.css||{}).some(k=>placement.includes(k))||v.design&&Object.keys(v.design).some(k=>['x','y','rotation','scaleX','scaleY'].includes(k)));
}
const selectedSource=(nodes,patches,selected,joinFlow=false)=>{
 if(!Array.isArray(nodes)||!patches||!Array.isArray(selected)||selected.length!==1)return null;
 const source=nodes.find(n=>n.key===selected[0]),patch=patches[selected[0]],element=patch?.element;
 if(!source||source.locked)return null;
 if(element){
  if(element.kind!=='snapshot'||!importTags.has(element.snapshot?.tag))return null;
  const pos=patch.css?.position,free=joinFlow&&isFreeFramePatch(patch);
  if(!free&&!['relative','static'].includes(pos)||element.anchor||
   !free&&['x','y','width','height','rotation','scaleX','scaleY'].some(key=>patch.design?.[key]!==undefined)||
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
export const canPlaceNativeDOM=(nodes,patches,key)=>!!selectedSource(nodes,patches,[key]);
export function nativeDOMDestinations(nodes,patches,selected,joinFlow=false){
 const source=selectedSource(nodes,patches,selected,joinFlow);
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
export function stageNativeDOMReparent(patches,nodes,selected,target,placement=null,joinFlow=false){
 if(placement){
  const enteringFlow=placement.joinsFlow===true;
  if(enteringFlow&&(selected.length!==1||!isFreeFramePatch(patches[selected[0]])))throw Error('此对象不能安全加入正常排列');
  const sources=selected.map(key=>selectedSource(nodes,patches,[key],enteringFlow));
  if(!sources.length||sources.some(source=>!source||source.hidden))throw Error('此对象不能安全调整 HTML 结构');
  const parent=sources[0].domParentKey||sources[0].parent||'body';
  if(parent!==placement.sourceParent||sources.some(source=>(source.domParentKey||source.parent||'body')!==parent)||parent!==target&&sources.length>1)
   throw Error('源容器已变化，请重新拖动');
  const order=placement.order;
  const direct=new Set(nodes.filter(node=>(node.domParentKey||node.parent||'body')===target).map(node=>node.key));
  if(!Array.isArray(order)||selected.some(key=>!order.includes(key))||order.length>1000||new Set(order).size!==order.length||order.some(key=>!stableStructureSelector(key)||!selected.includes(key)&&!direct.has(key)))
   throw Error('插入位置已变化，请重新拖动');
  if(target!=='body'&&nodes.find(node=>node.key===target)?.locked)throw Error('目标容器已锁定');
  const sameParent=parent===target;
  const next=sameParent?structuredClone(patches):stageNativeDOMReparent(patches,nodes,selected,target,null,enteringFlow);
  if(enteringFlow){
   const frame=next[selected[0]];
   Object.assign(frame.css,{position:'relative',left:'auto',top:'auto'});
   delete frame.design?.x;delete frame.design?.y;
  }
  (next[target]??={}).domOrder=[...order];
  return next;
 }

 if(typeof target!=='string'||!nativeDOMDestinations(nodes,patches,selected,joinFlow).some(item=>item.key===target))
  throw Error('目标 HTML 容器不可用、被锁定或可能形成循环嵌套');
 const next=structuredClone(patches),source=selected[0],element=next[source]?.element;
 // Remove the moved child from any predecessor container's saved slots.
 for(const patch of Object.values(next))if(patch.domOrder?.includes(source)){
  patch.domOrder=patch.domOrder.filter(key=>key!==source);
  if(!patch.domOrder.length)delete patch.domOrder;
 }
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
