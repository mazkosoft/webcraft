import {nodeStyle,nodeContent,pageBackground} from './render.js';
import {clone} from './model.js';
import {sceneOrder,worldPose,rootIds,selectionBounds,nodeBounds,transformSelection,snapMove,normalizeAngle,pointInParent,rotatePoint,resizeGeometry} from './scene.js';

function overlay(stage,className,style){const el=document.createElement('div');el.className='canvas-overlay '+className;el.style.cssText=style;stage.append(el);return el;}
export function renderCanvas(c){
 const page=c.page(),stage=document.querySelector('#stage');stage.style.cssText=`width:${page.width}px;height:${page.height}px;background:${pageBackground(page)};transform:scale(${c.zoom});`;
 document.querySelector('#stage-holder').style.cssText=`width:${page.width*c.zoom}px;height:${page.height*c.zoom}px`;stage.classList.toggle('show-grid',c.grid);stage.querySelectorAll('.canvas-overlay').forEach(el=>el.remove());
 const existing=new Map([...stage.children].map(el=>[el.dataset.id,el]));
 for(const [index,{node}]of sceneOrder(page).entries()){
  const pose=worldPose(page,node.id),el=existing.get(node.id)||document.createElement('div');existing.delete(node.id);el.className='canvas-node'+(c.selected.includes(node.id)?' selected':'')+(pose.locked?' locked':'')+(node.type==='group'?' group-node':'');el.dataset.id=node.id;el.style.cssText=nodeStyle(pose);const content=nodeContent(node,c.project);if(el._content!==content){el.innerHTML=content;el._content=content;}el.setAttribute('aria-label',node.name);el.tabIndex=-1;
  if(stage.children[index]!==el)stage.insertBefore(el,stage.children[index]||null);
 }for(const el of existing.values())el.remove();
 const movable=rootIds(page,c.selected).filter(id=>!worldPose(page,id).locked);
 if(movable.length){const p=movable.length===1?worldPose(page,movable[0]):selectionBounds(page,movable);const frame=overlay(stage,'selection-frame',`left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;transform:rotate(${p.rotation||0}deg)`);frame.innerHTML=['nw','n','ne','e','se','s','sw','w'].map(direction=>`<span class="resize-handle" data-resize="${direction}" title="调整大小；Shift 等比" aria-label="${direction} 缩放"></span>`).join('')+'<span class="rotation-stem"></span><button class="rotation-handle" data-rotate="yes" title="旋转；Shift 吸附到 15°" aria-label="旋转选中图层"></button>';}
 for(const guide of c.guides||[])overlay(stage,'alignment-guide '+guide.axis,guide.axis==='x'?`left:${guide.position}px;height:${page.height}px`:`top:${guide.position}px;width:${page.width}px`);
 if(c.marquee)overlay(stage,'marquee-selection',`left:${c.marquee.x}px;top:${c.marquee.y}px;width:${c.marquee.w}px;height:${c.marquee.h}px`);
 c.renderExtras?.(stage);
}
function pickedId(c,id,direct){if(direct||c.selected.includes(id))return id;let node=c.page().nodes.find(n=>n.id===id),result=id;while(node?.parentId){node=c.page().nodes.find(n=>n.id===node.parentId);if(node?.type==='group')result=node.id;}return result;}
export function bindCanvas(c){
 const workspace=document.querySelector('#workspace'),stage=document.querySelector('#stage');let gesture=null;
 c.cancelCanvasGesture=()=>{gesture=null;c.guides=[];c.marquee=null;};
 const point=e=>{const box=stage.getBoundingClientRect();return {x:(e.clientX-box.left)/c.zoom,y:(e.clientY-box.top)/c.zoom};};
 c.zoomAt=(delta,e)=>{const anchor=point(e);c.zoom=Math.min(1.5,Math.max(.25,c.zoom+delta));c.renderSelection();const box=stage.getBoundingClientRect();workspace.scrollLeft+=box.left+anchor.x*c.zoom-e.clientX;workspace.scrollTop+=box.top+anchor.y*c.zoom-e.clientY;};
 workspace.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('[contenteditable=true]'))return;
  if(c.tool==='hand'||c.spacePan){gesture={kind:'pan',x:e.clientX,y:e.clientY,left:workspace.scrollLeft,top:workspace.scrollTop};workspace.setPointerCapture(e.pointerId);return;}
  if(c.studioPointerDown?.(e,point(e)))return;
  const pos=point(e),handle=e.target.closest('[data-resize],[data-rotate]'),el=e.target.closest('.canvas-node');
  if(!handle&&!el){if(e.target===stage||e.target.closest('#stage-holder')){gesture={kind:'marquee',point:pos,initial:e.shiftKey?[...c.selected]:[],changed:false};c.selected=gesture.initial;c.renderSelection();}else{c.selected=[];c.renderSelection();}return;}
  if(!handle){const id=pickedId(c,el.dataset.id,e.ctrlKey||e.metaKey),pose=worldPose(c.page(),id);if(pose.hidden)return;if(e.shiftKey){c.selected=c.selected.includes(id)?c.selected.filter(n=>n!==id):[...c.selected,id];c.renderSelection();return;}if(!c.selected.includes(id)){c.selected=[id];c.renderSelection();}if(pose.locked)return;}
  if(e.altKey&&el)c.duplicateAtPointer?.();
  const ids=rootIds(c.page(),c.selected).filter(id=>!worldPose(c.page(),id).locked),bounds=selectionBounds(c.page(),ids);if(!bounds)return;const pivot={x:bounds.x+bounds.w/2,y:bounds.y+bounds.h/2};
  e.preventDefault();gesture={kind:handle?.dataset.rotate?'rotate':handle?.dataset.resize?'resize':'move',handle:handle?.dataset.resize,point:pos,before:clone(c.page().nodes),ids,bounds,pivot,angle:Math.atan2(pos.y-pivot.y,pos.x-pivot.x)*180/Math.PI,changed:false};
 });
 document.addEventListener('pointermove',e=>{
  if(!gesture)return;if(gesture.kind==='pan'){workspace.scrollLeft=gesture.left-(e.clientX-gesture.x);workspace.scrollTop=gesture.top-(e.clientY-gesture.y);return;}
  const pos=point(e),dx=pos.x-gesture.point.x,dy=pos.y-gesture.point.y;if(Math.abs(dx)+Math.abs(dy)<2&&!gesture.changed)return;gesture.changed=true;
  if(gesture.kind==='marquee'){
   c.marquee={x:Math.min(pos.x,gesture.point.x),y:Math.min(pos.y,gesture.point.y),w:Math.abs(dx),h:Math.abs(dy)};const b=c.marquee;
   const candidates=new Set(c.page().nodes.map(n=>pickedId(c,n.id,false)));const hits=[...candidates].filter(id=>{const pose=worldPose(c.page(),id),r=nodeBounds(pose);return !pose.hidden&&!pose.locked&&r.x>=b.x&&r.y>=b.y&&r.x+r.w<=b.x+b.w&&r.y+r.h<=b.y+b.h;});c.selected=[...new Set([...gesture.initial,...hits])];renderCanvas(c);return;
  }
  c.page().nodes=clone(gesture.before);c.guides=[];
  try{
   if(gesture.kind==='move'){
    const b=gesture.bounds;let x=Math.max(0,b.x+dx),y=Math.max(0,b.y+dy);if(c.snap){const aligned=snapMove(c.page(),gesture.ids,{...b,x,y},5/c.zoom);x=aligned.guides.some(g=>g.axis==='x')?aligned.x:Math.round(x/8)*8;y=aligned.guides.some(g=>g.axis==='y')?aligned.y:Math.round(y/8)*8;c.guides=aligned.guides;}transformSelection(c.page(),gesture.ids,{dx:x-b.x,dy:y-b.y});
   }else if(gesture.kind==='rotate'){
    let angle=normalizeAngle(Math.atan2(pos.y-gesture.pivot.y,pos.x-gesture.pivot.x)*180/Math.PI-gesture.angle);if(e.shiftKey)angle=Math.round(angle/15)*15;transformSelection(c.page(),gesture.ids,{rotation:angle,pivot:gesture.pivot});
   }else{
    const ids=gesture.ids,first=c.page().nodes.find(n=>n.id===ids[0]),pose=ids.length===1?worldPose(c.page(),ids[0]):{...gesture.bounds,rotation:0},resized=resizeGeometry(pose,{x:dx,y:dy},gesture.handle,e.shiftKey||ids.length>1||first.type==='group');
    if(ids.length===1&&first.type!=='group'){
     const center=pointInParent(c.page(),first.parentId,{x:resized.x+resized.w/2,y:resized.y+resized.h/2});first.w=resized.w;first.h=resized.h;first.x=Math.min(12000,Math.max(-5000,center.x-first.w/2));first.y=Math.min(12000,Math.max(-5000,center.y-first.h/2));
    }else transformSelection(c.page(),ids,{scale:resized.ratio,anchor:resized.anchor});
   }
  }catch{c.page().nodes=clone(gesture.before);}
  renderCanvas(c);document.querySelector('#coordinates').textContent=gesture.kind==='rotate'?'旋转 · Shift 15°':`X ${Math.round(dx)}  Y ${Math.round(dy)}`;
 });
 const end=e=>{if(!gesture)return;if(gesture.kind==='marquee'){c.marquee=null;c.renderSelection();}else if(gesture.changed){c.guides=[];if(e.type==='pointercancel'){c.page().nodes=gesture.before;c.renderSelection();}else c.commit();}gesture=null;};document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
 stage.addEventListener('dblclick',e=>{
  if(c.studioDoubleClick?.(e))return;
  const el=e.target.closest('.canvas-node');if(!el)return;const n=c.page().nodes.find(n=>n.id===el.dataset.id);if(worldPose(c.page(),n.id).locked)return;c.selected=[n.id];c.renderSelection();
  if(n.type==='image'){c.replaceImage=n.id;document.querySelector('#upload').click();return;}
  if(n.type==='group'){c.selected=c.page().nodes.filter(child=>child.parentId===n.id).map(child=>child.id);c.renderSelection();return;}
  if(!['text','heading','button','badge','sticker','marquee'].includes(n.type))return;
  el.contentEditable='true';el.textContent=n.text;el.focus();const range=document.createRange();range.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(range);
  el.addEventListener('blur',()=>{const current=c.page().nodes.find(node=>node.id===n.id);if(current)current.text=el.textContent;el.contentEditable='false';el._content=null;c.commit();},{once:true});
 });
 stage.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});workspace.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';});
 workspace.addEventListener('drop',async e=>{
  e.preventDefault();const pos=point(e),x=Math.max(0,pos.x),y=Math.max(0,pos.y);if(e.dataTransfer.files.length){const image=e.target.closest('.canvas-node');c.replaceImage=image&&c.page().nodes.find(n=>n.id===image.dataset.id)?.type==='image'?image.dataset.id:null;await c.upload(e.dataTransfer.files,{x,y});return;}
  const type=e.dataTransfer.getData('text/studio-type'),asset=e.dataTransfer.getData('text/studio-asset');if(type)c.add(type,{x:Math.round(x),y:Math.round(y)});else if(asset)c.add('image',{x,y,assetId:asset});
 });
 workspace.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();c.zoomAt(e.deltaY<0?.05:-.05,e);}},{passive:false});
}
