import {createNode,clone,uid} from './model.js';

const radians=degrees=>degrees*Math.PI/180;
export const normalizeAngle=angle=>((angle+180)%360+360)%360-180;
export function rotatePoint(point,angle){const a=radians(angle),cos=Math.cos(a),sin=Math.sin(a);return {x:point.x*cos-point.y*sin,y:point.x*sin+point.y*cos};}
export function resizeGeometry(pose,delta,handle='se',proportional=false){
 const sx=handle.includes('e')?1:handle.includes('w')?-1:0,sy=handle.includes('s')?1:handle.includes('n')?-1:0,local=rotatePoint(delta,-(pose.rotation||0));
 let w=Math.min(5000,Math.max(16,pose.w+sx*local.x)),h=Math.min(12000,Math.max(12,pose.h+sy*local.y));
 if(proportional){const dx=sx?(w-pose.w)/pose.w:0,dy=sy?(h-pose.h)/pose.h:0;const ratio=Math.min(5000/pose.w,12000/pose.h,Math.max(16/pose.w,12/pose.h,1+(Math.abs(dx)>=Math.abs(dy)?dx:dy)));w=pose.w*ratio;h=pose.h*ratio;}
 const shift=rotatePoint({x:sx*(w-pose.w)/2,y:sy*(h-pose.h)/2},pose.rotation||0),opposite=rotatePoint({x:-sx*pose.w/2,y:-sy*pose.h/2},pose.rotation||0);
 return {x:pose.x+pose.w/2+shift.x-w/2,y:pose.y+pose.h/2+shift.y-h/2,w,h,ratio:w/pose.w,anchor:{x:pose.x+pose.w/2+opposite.x,y:pose.y+pose.h/2+opposite.y}};
}
const find=(page,id)=>page.nodes.find(n=>n.id===id);
export function childrenOf(page,id=null){return page.nodes.filter(n=>(n.parentId||null)===id);}
export function sceneOrder(page){const result=[],seen=new Set();function visit(parent,depth){for(const node of childrenOf(page,parent)){if(seen.has(node.id))continue;seen.add(node.id);result.push({node,depth});visit(node.id,depth+1);}}visit(null,0);return result;}
export function descendants(page,id){const result=[];function visit(parent){for(const n of childrenOf(page,parent)){result.push(n.id);visit(n.id);}}visit(id);return result;}
export function rootIds(page,ids){const selected=new Set(ids);return page.nodes.filter(n=>{if(!selected.has(n.id))return false;let parent=n.parentId;while(parent){if(selected.has(parent))return false;parent=find(page,parent)?.parentId;}return true;}).map(n=>n.id);}
export function worldPose(page,id){
 const node=find(page,id);if(!node)throw new Error('图层不存在');
 if(!node.parentId)return {...node};
 const p=worldPose(page,node.parentId),offset=rotatePoint({x:node.x+node.w/2-p.w/2,y:node.y+node.h/2-p.h/2},p.rotation);
 return {...node,x:p.x+p.w/2+offset.x-node.w/2,y:p.y+p.h/2+offset.y-node.h/2,rotation:normalizeAngle(node.rotation+p.rotation),opacity:node.opacity*p.opacity,hidden:node.hidden||p.hidden,locked:node.locked||p.locked};
}
export function pointInParent(page,parentId,point){if(!parentId)return point;const p=worldPose(page,parentId),v=rotatePoint({x:point.x-p.x-p.w/2,y:point.y-p.y-p.h/2},-p.rotation);return {x:v.x+p.w/2,y:v.y+p.h/2};}
export function nodeBounds(pose){const center={x:pose.x+pose.w/2,y:pose.y+pose.h/2},corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{const v=rotatePoint({x:x*pose.w/2,y:y*pose.h/2},pose.rotation);return {x:center.x+v.x,y:center.y+v.y};});const x=Math.min(...corners.map(p=>p.x)),y=Math.min(...corners.map(p=>p.y));return {x,y,w:Math.max(...corners.map(p=>p.x))-x,h:Math.max(...corners.map(p=>p.y))-y};}
export function selectionBounds(page,ids){const poses=rootIds(page,ids).map(id=>nodeBounds(worldPose(page,id)));if(!poses.length)return null;const x=Math.min(...poses.map(p=>p.x)),y=Math.min(...poses.map(p=>p.y));return {x,y,w:Math.max(...poses.map(p=>p.x+p.w))-x,h:Math.max(...poses.map(p=>p.y+p.h))-y};}
function normalizeOrder(page){page.nodes=sceneOrder(page).map(row=>row.node);}
function setWorldCenter(page,node,center,rotation){const local=pointInParent(page,node.parentId,center);node.x=local.x-node.w/2;node.y=local.y-node.h/2;node.rotation=normalizeAngle(rotation-(node.parentId?worldPose(page,node.parentId).rotation:0));}
function scaleVisual(node,ratio){for(const key of ['fontSize','letterSpacing','padding','paddingTop','paddingRight','paddingBottom','paddingLeft','borderWidth','borderRadius'])if(node.style[key]!==undefined)node.style[key]=Number(node.style[key])*ratio;if(node.style.shadow)node.style.shadow=node.style.shadow.replace(/(-?[\d.]+)px/g,(_,value)=>Number(value)*ratio+'px');}
function scaleDescendants(page,id,ratio){for(const n of childrenOf(page,id)){n.x*=ratio;n.y*=ratio;n.w*=ratio;n.h*=ratio;scaleVisual(n,ratio);scaleDescendants(page,n.id,ratio);}}
function sceneChange(page,action){const before=clone(page.nodes);try{const result=action();for(const n of page.nodes)if(!Number.isFinite(n.x)||n.x< -5000||n.x>12000||!Number.isFinite(n.y)||n.y< -5000||n.y>12000||!Number.isFinite(n.w)||n.w<1||n.w>5000||!Number.isFinite(n.h)||n.h<1||n.h>12000)throw new Error('变换后的图层超出尺寸或坐标范围，请减小变换幅度');return result;}catch(error){page.nodes=before;throw error;}}
export const groupNodes=(page,ids)=>sceneChange(page,()=>groupScene(page,ids));
export const ungroupNodes=(page,ids)=>sceneChange(page,()=>ungroupScene(page,ids));
export const reparentNode=(page,id,parentId)=>sceneChange(page,()=>reparentScene(page,id,parentId));
export const transformSelection=(page,ids,change)=>sceneChange(page,()=>transformScene(page,ids,change));

function groupScene(page,ids){
 const roots=rootIds(page,ids).map(id=>find(page,id));if(roots.length<2)throw new Error('至少选择两个同一父级中的未锁定图层');
 const parentId=roots[0].parentId||null;if(roots.some(n=>(n.parentId||null)!==parentId||worldPose(page,n.id).locked))throw new Error('只能组合同一父级中的未锁定图层');
 if(page.nodes.length>=500)throw new Error('每页最多 500 个图层');
 let depth=0,parent=parentId;while(parent){depth++;parent=find(page,parent)?.parentId;}const maxChildDepth=Math.max(...roots.map(n=>sceneDepth(page,n.id)));if(depth+maxChildDepth+1>12)throw new Error('嵌套深度最多 12 层');
 const bounds=roots.map(nodeBounds),x=Math.min(...bounds.map(b=>b.x)),y=Math.min(...bounds.map(b=>b.y));
 const g=createNode('group',{name:'组合',parentId,x,y,w:Math.max(...bounds.map(b=>b.x+b.w))-x,h:Math.max(...bounds.map(b=>b.y+b.h))-y});
 const index=Math.min(...roots.map(n=>page.nodes.indexOf(n)));page.nodes.splice(index,0,g);for(const n of roots){n.x-=x;n.y-=y;n.parentId=g.id;}normalizeOrder(page);return g;
}
function sceneDepth(page,id){return 1+Math.max(0,...childrenOf(page,id).map(n=>sceneDepth(page,n.id)));}
function ungroupScene(page,ids){
 const result=[];for(const id of rootIds(page,ids)){
  const group=find(page,id);if(group.type!=='group'||worldPose(page,id).locked)continue;
  const children=childrenOf(page,id),poses=children.map(n=>worldPose(page,n.id)),index=page.nodes.indexOf(group);
  children.forEach((node,i)=>{const pose=poses[i];node.parentId=group.parentId||null;setWorldCenter(page,node,{x:pose.x+pose.w/2,y:pose.y+pose.h/2},pose.rotation);node.opacity*=group.opacity;node.hidden=node.hidden||group.hidden;});
  page.nodes=page.nodes.filter(n=>n.id!==id&&!children.includes(n));page.nodes.splice(index,0,...children);result.push(...children.map(n=>n.id));
 }normalizeOrder(page);return result;
}
function reparentScene(page,id,parentId){
 const n=find(page,id),parent=parentId?find(page,parentId):null;if(!n)throw new Error('图层不存在');
 if(parentId&&(!parent||!['container','group'].includes(parent.type)))throw new Error('父级必须是容器或组合');
 if(parentId===id||descendants(page,id).includes(parentId))throw new Error('不能将图层放入自身或子级');
 if(worldPose(page,id).locked||(parentId&&worldPose(page,parentId).locked))throw new Error('请先解锁图层及父级');
 let depth=0,p=parent;while(p){depth++;p=p.parentId?find(page,p.parentId):null;}if(depth+sceneDepth(page,id)>12)throw new Error('嵌套深度最多 12 层');
 const pose=worldPose(page,id);n.parentId=parentId||null;setWorldCenter(page,n,{x:pose.x+pose.w/2,y:pose.y+pose.h/2},pose.rotation);normalizeOrder(page);
}
function transformScene(page,ids,change){
 const roots=rootIds(page,ids).filter(id=>!worldPose(page,id).locked),bounds=selectionBounds(page,roots);if(!bounds)return;
 const first=find(page,roots[0]);let ratio=change.scale??1;
 if(change.w!==undefined)ratio=change.w/(roots.length===1&&first.type==='group'?first.w:bounds.w);
 if(change.h!==undefined)ratio=change.h/(roots.length===1&&first.type==='group'?first.h:bounds.h);
 if(!Number.isFinite(ratio)||ratio<.01||ratio>100)throw new Error('缩放超出允许范围');
 const angle=change.rotation||0,pivot=change.pivot||{x:bounds.x+bounds.w/2,y:bounds.y+bounds.h/2},anchor=change.anchor||{x:bounds.x,y:bounds.y};
 const poses=roots.map(id=>({node:find(page,id),pose:worldPose(page,id)}));
 for(const {node,pose}of poses){
  let center={x:pose.x+pose.w/2,y:pose.y+pose.h/2};center={x:anchor.x+(center.x-anchor.x)*ratio,y:anchor.y+(center.y-anchor.y)*ratio};
  const rotated=rotatePoint({x:center.x-pivot.x,y:center.y-pivot.y},angle);center={x:pivot.x+rotated.x+(change.dx??(change.x===undefined?0:change.x-bounds.x)),y:pivot.y+rotated.y+(change.dy??(change.y===undefined?0:change.y-bounds.y))};
  node.w*=ratio;node.h*=ratio;scaleVisual(node,ratio);scaleDescendants(page,node.id,ratio);setWorldCenter(page,node,center,pose.rotation+angle);
 }
}
export function copyNodes(page,ids,world=true){
 const roots=rootIds(page,ids),all=new Set(roots.flatMap(id=>[id,...descendants(page,id)]));
 return sceneOrder(page).filter(({node})=>all.has(node.id)).map(({node})=>{const n=clone(node);if(world&&roots.includes(n.id)){const pose=worldPose(page,n.id);Object.assign(n,{parentId:null,x:pose.x,y:pose.y,rotation:pose.rotation,opacity:pose.opacity,hidden:pose.hidden});}return n;});
}
export function pasteNodes(page,source,offset=24){
 if(page.nodes.length+source.length>500)throw new Error('每页最多 500 个图层');const map=new Map(source.map(n=>[n.id,uid()])),roots=[];
 for(const original of source){const n=clone(original);n.id=map.get(original.id);n.parentId=map.get(original.parentId)||original.parentId||null;if(!map.has(original.parentId)){n.x+=offset;n.y+=offset;roots.push(n.id);}page.nodes.push(n);}normalizeOrder(page);return roots;
}
export function removeNodes(page,ids){const all=new Set(rootIds(page,ids).flatMap(id=>[id,...descendants(page,id)]));page.nodes=page.nodes.filter(n=>!all.has(n.id));}
export function snapMove(page,ids,proposed,tolerance){
 const roots=rootIds(page,ids),excluded=new Set(roots.flatMap(id=>[id,...descendants(page,id)])),parent=roots.length?find(page,roots[0]).parentId||null:null;
 const targets=page.nodes.filter(n=>!excluded.has(n.id)&&(n.parentId||null)===parent&&!worldPose(page,n.id).hidden).map(n=>nodeBounds(worldPose(page,n.id)));
 if(!parent)targets.push({x:0,y:0,w:page.width,h:page.height});else targets.push(nodeBounds(worldPose(page,parent)));
 const result={x:proposed.x,y:proposed.y,guides:[]};
 for(const [axis,size]of [['x','w'],['y','h']]){let best=null;for(const target of targets)for(const own of [0,.5,1])for(const edge of [0,.5,1]){const position=target[axis]+target[size]*edge,delta=position-(proposed[axis]+proposed[size]*own);if(Math.abs(delta)<=tolerance&&(!best||Math.abs(delta)<Math.abs(best.delta)))best={delta,position};}if(best){result[axis]+=best.delta;result.guides.push({axis,position:best.position});}}
 return result;
}
