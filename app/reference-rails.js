'use strict';
// Formal Lab98 precision-geometry.js (8dee8092de2f95bb): document-pixel snapping and bounded guide updates.
function precisionGeometry(action,data){
 if(action==='snap'){
  const {box,targets=[],guides=[],tolerance=6,grid=8,gridEnabled=false,axes=['x','y']}=data,result={x:box.x,y:box.y,lines:[]};
  for(const axis of axes){const size=axis==='x'?'w':'h';let best=null;const offer=(position,own,kind,priority)=>{const delta=position-(box[axis]+box[size]*own);if(Math.abs(delta)>tolerance)return;if(!best||priority<best.priority||priority===best.priority&&Math.abs(delta)<Math.abs(best.delta))best={delta,position,kind,priority};};
   for(const g of guides.filter(g=>g.axis===axis))for(const own of [0,.5,1])offer(g.position,own,'guide',0);
   for(const t of targets)for(const own of [0,.5,1])for(const edge of [0,.5,1])offer(t[axis]+t[size]*edge,own,'object',1);
   if(!best&&gridEnabled&&grid>0)offer(Math.round(box[axis]/grid)*grid,0,'grid',2);
   if(best){result[axis]+=best.delta;result.lines.push({axis,position:best.position,kind:best.kind});}
  }return result;
 }
 return null;
}
function upsertPrecisionGuide(list,g){
 const remaining=list.filter(item=>item.id!==g.id);if(g.remove)return {accepted:true,list:remaining};
 if(!['x','y'].includes(g.axis)||!Number.isFinite(g.position)||Math.abs(g.position)>=100000)return {accepted:false,list,reason:'请输入有效的参考线位置（-99999 至 99999 px）'};
 if(remaining.length>=100)return {accepted:false,list,reason:'当前页面最多保存 100 条参考线，请先删除不需要的参考线'};
 const item={id:g.id,axis:g.axis,position:Math.round(g.position*100)/100},index=list.findIndex(item=>item.id===g.id);if(index>=0){const next=list.slice();next[index]=item;return {accepted:true,list:next};}return {accepted:true,list:[...remaining,item]};
}

let referenceDraft=null;
const referenceMode=()=>!!doc&&!preview&&!bench&&!compare&&rulers;
const referenceList=(p=pg(),d=dev)=>p.referenceGuides?.[d]??[];
const referenceLimit=axis=>axis==='x'?width():height();
function validReferenceGuides(record){
 if(!record||typeof record!=='object'||Array.isArray(record)||Object.keys(record).length>4)return false;
 return Object.entries(record).every(([d,list])=>/^[0-3]$/.test(d)&&Array.isArray(list)&&list.length<=100&&
  new Set(list.map(g=>g?.id)).size===list.length&&list.every(g=>g&&typeof g==='object'&&Object.keys(g).length===3&&
    typeof g.id==='string'&&/^[a-f0-9-]{36}$/i.test(g.id)&&['x','y'].includes(g.axis)&&Number.isFinite(g.position)&&g.position>=0&&g.position<100000))
}
const visibleReferences=()=>referenceMode()?referenceList().filter(g=>g.position<=referenceLimit(g.axis)):[];
function referenceStroke(board,g,draft=false){
 const line=document.createElement('i');line.className='referenceStroke '+g.axis+(draft?' isDraft':'');
 line.style[g.axis==='x'?'left':'top']=g.position+'px';line.setAttribute('aria-hidden','true');board.append(line)
}
function drawReferenceStrokes(){
 const board=$('#board');if(!board)return;
 $$('.referenceStroke',board).forEach(n=>n.remove());
 for(const g of visibleReferences())if(g.id!==referenceDraft?.id)referenceStroke(board,g);
 if(referenceDraft&&inReferenceGesture(referenceDraft)&&referenceDraft.position!=null)referenceStroke(board,referenceDraft,true)
}
function referenceRuler(bar,axis,offset,len){
 if(!referenceMode())return;
 // The top ruler carries X handles for vertical lines, and the left ruler Y
 // handles for horizontal lines. Creating a line starts on the opposite ruler.
 bar.dataset.referenceCreate=axis==='x'?'y':'x';
 for(const g of visibleReferences())if(g.axis===axis){
  const pos=g.position*scale+offset;if(pos<13||pos>len-6)continue;
  const h=document.createElement('button');h.type='button';h.className='referenceHandle';
  h.dataset.referenceId=g.id;h.style[axis==='x'?'left':'top']=pos+'px';
  const name='参考线 '+axis.toUpperCase()+' '+g.position+' px';
  h.setAttribute('aria-label',name);h.title=name+' · 拖动移动，双击或 Delete 删除';bar.append(h)
 }
}
function inReferenceGesture(r){return referenceMode()&&doc===r.owner&&pg()===r.page&&dev===r.dev}
function commitReference(g,refocus=false){
 const p=pg(),list=referenceList(),old=list.find(n=>n.id===g.id),next=upsertPrecisionGuide(list,g);
 if(!next.accepted){notice(next.reason);return false}
 if(g.remove?!old:old&&next.list.find(n=>n.id===g.id).position===old.position)return false;
 change(()=>{
  if(next.list.length)(p.referenceGuides??={})[dev]=next.list;
  else if(p.referenceGuides){delete p.referenceGuides[dev];if(!Object.keys(p.referenceGuides).length)delete p.referenceGuides}
 });
 if(refocus&&!g.remove)$('[data-reference-id="'+g.id+'"]')?.focus({preventScroll:true});
 return true
}
function referenceEventPosition(e,job){
 if(!inReferenceGesture(job)||!e.target.closest?.('#well'))return null;
 const board=$('#board'),well=$('#well'),r=board?.getBoundingClientRect(),wr=well?.getBoundingClientRect();
 if(!r||!wr||e.clientX<wr.left||e.clientX>wr.right||e.clientY<wr.top||e.clientY>wr.bottom)return null;
 const inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
 const rail=e.target.closest?.('.ruler');
 if(!inside&&!(job.editing&&rail?.classList.contains(job.axis)))return null;
 if(!job.editing&&rail)return null;
 const pos=(job.axis==='x'?e.clientX-r.x:e.clientY-r.y)/scale;
 return pos>=0&&pos<=referenceLimit(job.axis)?pos:null
}
function referencePointer(e){
 if(!referenceMode()||e.button!==0||held||photoPlacement)return false;
 const rail=e.target.closest?.('[data-reference-create]');if(!rail)return false;
 const handle=e.target.closest?.('[data-reference-id]'),old=handle&&referenceList().find(g=>g.id===handle.dataset.referenceId);
 const job={owner:doc,page:pg(),dev,axis:old?.axis??rail.dataset.referenceCreate,id:old?.id??id(),editing:!!old,position:null};
 e.preventDefault();dismiss();handle?.focus({preventScroll:true});
 gesture(e,(dx,dy,ev)=>{
  if(!inReferenceGesture(job))return;
  const p=referenceEventPosition(ev,job);
  job.position=p;referenceDraft=p==null?null:job;drawReferenceStrokes();
  if(p==null)$('.measure')?.remove();else measurement(ev,job.axis.toUpperCase()+' '+Math.round(p*100)/100+' px')
 },(m,c,ev)=>{
  referenceDraft=null;$('.measure')?.remove();drawReferenceStrokes();
  if(!m||c||!inReferenceGesture(job))return;
  const position=referenceEventPosition(ev,job);if(position!=null)commitReference({...job,position},!!old)
 },4);return true
}
function referenceDoubleClick(e){
 const h=e.target.closest?.('[data-reference-id]');if(!h||!referenceMode())return false;
 e.preventDefault();commitReference({id:h.dataset.referenceId,remove:true});return true
}
function referenceKey(e){
 const h=e.target.closest?.('[data-reference-id]');if(!h||!referenceMode())return false;
 const g=referenceList().find(n=>n.id===h.dataset.referenceId);if(!g)return false;
 if(['Delete','Backspace'].includes(e.key)){e.preventDefault();commitReference({id:g.id,remove:true});return true}
 const step=g.axis==='x'?({ArrowLeft:-1,ArrowRight:1})[e.key]:({ArrowUp:-1,ArrowDown:1})[e.key];
 if(!step)return false;
 e.preventDefault();commitReference({...g,position:clamp(g.position+step*(e.shiftKey?10:1),0,referenceLimit(g.axis))},true);return true
}

