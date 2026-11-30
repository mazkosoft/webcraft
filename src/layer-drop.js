import {nativeDOMDestinations,stableStructureSelector} from './native-dom-reparent.js';

export const isFlowLayer=node=>!!node?.domParentKey&&['static','relative','sticky'].includes(node.position);

export function orderLayerSiblings(rows,parent){
 if(parent?.tag==='group')return rows;
 const flow=rows.filter(isFlowLayer).sort((a,b)=>a.domIndex-b.domIndex);
 let index=0;
 return rows.map(node=>isFlowLayer(node)?flow[index++]:node);
}

export function planLayerDrop({nodes,keys,target,zone,local,destinations,canPlace}){
 const byKey=new Map(nodes.map(node=>[node.key,node]));
 const row=byKey.get(target);
 const sources=keys.map(key=>byKey.get(key));
 const insideSource=key=>{
  const seen=new Set();
  for(let cursor=key;cursor&&!seen.has(cursor);cursor=byKey.get(cursor)?.parent){
   if(keys.includes(cursor))return true;
   seen.add(cursor);
  }
  return false;
 };
 if(!row||!sources.length||sources.some(node=>!node||node.locked)||row.locked||insideSource(target))return null;
 const single=sources.length===1?sources[0]:null;
 const parent=node=>node.domParentKey||'body';
 const flowing=node=>isFlowLayer(node)&&byKey.get(node.parent)?.tag!=='group';
 if(zone==='inside'){
  if(row.tag==='group')return {mode:'inside',target};
  if(!local&&single&&destinations.has(target))return {mode:'inside-dom',target};
  return null;
 }
 if(!local&&sources.every(flowing)&&flowing(row)){
  const container=parent(row),sourceParent=parent(sources[0]);
  if(!canPlace||sources.some(node=>parent(node)!==sourceParent)||container!==sourceParent&&(!single||!destinations.has(container)))return null;
  if(![...keys,target,container].every(key=>key==='body'||stableStructureSelector(key)))return null;
  const siblings=nodes.filter(node=>!keys.includes(node.key)&&node.domParentKey===container&&Number.isInteger(node.domIndex));
  if([...siblings,...sources].some(node=>!stableStructureSelector(node.key)||node.locked||node.cssOrder||node.explicitGridPlacement))return null;
  const order=siblings.sort((a,b)=>a.domIndex-b.domIndex).map(node=>node.key);
  const index=order.indexOf(target);
  if(index<0)return null;
  const moving=[...sources].sort((a,b)=>a.domIndex-b.domIndex).map(node=>node.key);
  order.splice(index+Number(zone==='after'),0,...moving);
  const oldOrder=nodes.filter(node=>node.domParentKey===container&&Number.isInteger(node.domIndex)).sort((a,b)=>a.domIndex-b.domIndex).map(node=>node.key);
  if(order.every((key,i)=>key===oldOrder[i]))return null;
  return {mode:zone,target:container,placement:{sourceParent,order}};
 }
 if(sources.some(flowing)&&flowing(row))return null;
 return {mode:zone,target};
}

export function layerDropDestinations(nodes,patches,keys){
 return new Set(nativeDOMDestinations(nodes,patches,keys).map(node=>node.key));
}
