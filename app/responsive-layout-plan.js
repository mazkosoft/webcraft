
'use strict';
// Read-only authoring planner. The graph describes intentional reading order;
// the authored array still owns Z. No browser APIs, editor globals or storage.
const responsiveLayoutPlan=(()=>{
 const profiles=Object.freeze({desktop:0,tablet:1,phone:2});
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
 const number=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 const stable=(a,b)=>a&&b&&a.projectId===b.projectId&&a.pageId===b.pageId&&a.revision===b.revision;
 const scalar=(n)=>Math.round(n*10)/10,got=(o,k)=>Object.hasOwn(o,k);
 const axisName=v=>v==='row'||v==='column';
 function problem(code,id=null,axis=null,details={}){
  return Object.freeze({ok:false,nodes:[],diagnostics:[{code,id,axis,...details}]})
 }
 function calculate(scene,request,measure){
  const {owner,profile,viewport,draft}=request??{};
  if(!uuid(owner?.projectId)||!uuid(owner?.pageId)||!Number.isInteger(owner.revision)||owner.revision<0||
     owner.projectId!==scene?.projectId||owner.pageId!==scene?.pageId||!stable(owner,draft?.owner))return problem('stale-draft');
  if(!viewport||!number(viewport.width,150,3840)||!number(viewport.height,1,20000)||!profile||
     !got(profiles,profile.id)||!number(profile.designWidth,150,3840))return problem('invalid-context');
  if(!Array.isArray(draft.containers)||!draft.containers.length||draft.containers.length>64||
     !Array.isArray(scene.layers)||!Array.isArray(scene.pageIds)||
     typeof measure?.paragraph!=='function'||typeof measure?.point!=='function')return problem('invalid-tree');
  const source=new Map(scene.layers.map(o=>[o.id,o])),frames=new Map(),parent=new Map();
  if(source.size!==scene.layers.length)return problem('invalid-tree');
  const dimension=(o,k,defaultValue)=>o&&got(o,k)?o[k]:defaultValue;
  for(const x of draft.containers){
   if(!x||typeof x.id!=='string'||!/^draft-[a-z0-9-]{1,60}$/i.test(x.id)||source.has(x.id)||frames.has(x.id)||
      !Array.isArray(x.children)||!x.children.length||x.children.length>64||
      x.maxWidth!=null&&!number(x.maxWidth,1,3840)||!number(dimension(x,'gap',0),0,1000)||
      !number(dimension(x.padding,'inline',0),0,1000)||!number(dimension(x.padding,'block',0),0,1000)||
      (x.origin!=null&&(x.id!==draft.root||!number(x.origin.x,0,3840)||!number(x.origin.y,0,10000)))||
      (x.rightInset!=null&&(x.id!==draft.root||!number(x.rightInset,0,1000)))||
      !(axisName(x.axis)||x.axis&&axisName(x.axis.before)&&axisName(x.axis.after)&&number(x.axis.at,1,3840)))
    return problem('invalid-tree',x?.id??null);
   frames.set(x.id,x)
  }
  if(!frames.has(draft.root))return problem('invalid-tree');
  for(const f of frames.values())for(const k of f.children){
   if(!frames.has(k)&&!source.has(k))return problem('unknown-child',k);
   if(k===draft.root||parent.has(k))return problem('invalid-tree',k);
   parent.set(k,f.id)
  }
  const seen=new Set(),active=new Set();
  function prove(id,depth){
   if(depth>16||active.has(id))return false;
   seen.add(id);const f=frames.get(id);if(!f)return true;
   active.add(id);const good=f.children.every(k=>prove(k,depth+1));active.delete(id);return good
  }
  if(!prove(draft.root,0)||[...frames.keys()].some(k=>!seen.has(k)))return problem('invalid-tree');
  const nodes=[],assets=[],sourceZ=scene.layers.map(o=>o.id),readingOrder=[],bySource=new Map(),leaves=new Map(),d=profiles[profile.id];
  for(const id of seen){
   if(frames.has(id))continue;
   const authored=source.get(id);
   if(!authored.eligible)return problem('unsupported-leaf',id);
   const q=authored.variants?.[d]||{};
   const v={...authored.native,...q};
   if(!number(v.w,1,10000)||!number(v.h,1,20000))return problem('invalid-metrics',id);
   if(v.kind==='text'&&(!number(v.size,4,650)||!number(v.lh,4,1000)||typeof v.text!=='string'||!v.text.trim()))
    return problem('invalid-metrics',id);
   if(v.link!=null&&(!Number.isInteger(v.link)||!scene.pageIds[v.link]))return problem('broken-page-link',id);
   leaves.set(id,{v,q,z:authored.z});
  }
  let fail=null;
  function leaf(id,x,y,offer,fit){
   const {v,q,z}=leaves.get(id);
   const base={id,parent:parent.get(id),kind:v.kind,z};
   if(v.kind==='image'){
    if(!fit&&offer+.05<v.w){fail=problem(got(q,'w')?'profile-width-conflict':'fixed-image-width-conflict',id,'inline',{need:v.w,available:scalar(offer)});return 0}
    const fittedWidth=fit?scalar(Math.min(offer,v.w)):v.w;
    const fittedHeight=fit&&fittedWidth<v.w?scalar(v.h*fittedWidth/v.w):v.h;
    const source=v.source;let asset=bySource.get(source);
    if(!asset){asset={id:'image-'+(assets.length+1),source};bySource.set(source,asset);assets.push(asset)}
    nodes.push({...base,box:{x:scalar(x),y:scalar(y),w:fittedWidth,h:fittedHeight},assetId:asset.id,sourceRef:v.sourceRef,
     image:{fit:v.fit??'contain',focus:v.focus??50,focusY:v.focusY??50},style:{opacity:v.opacity??100,r:v.r??0}});
    readingOrder.push(id);
    return fittedHeight
   }
   if(!fit&&got(q,'w')&&offer+.05<q.w){fail=problem('profile-width-conflict',id,'inline',{need:q.w,available:scalar(offer)});return 0}
   // A native point layer remains point text when it fits. Width pressure only
   // turns its projection into wrapping text, not its authored properties.
   const point=measure.point(v);
   if(!point||!number(point.w,1,20000)||!number(point.h,1,20000)){fail=problem('unmeasured-text',id,'inline');return 0}
   const cap=got(q,'w')?(fit?Math.min(q.w,offer):q.w):v.paragraph===true?Math.min(v.w,offer):offer,paragraph=v.paragraph===true||point.w>cap+.05;
   const width=scalar(paragraph?cap:got(q,'w')?cap:Math.min(point.w,cap));
   const metric=paragraph?measure.paragraph({...v,w:width}):point.h;
   if(!number(width,1,10000)||!number(metric,1,20000)){fail=problem('unmeasured-text',id,'inline');return 0}
   const h=scalar(Math.max(v.h,metric));
   nodes.push({...base,box:{x:scalar(x),y:scalar(y),w:width,h},text:v.text,
    type:{size:v.size,lh:v.lh,font:v.font??'Arial',weight:v.weight??400,spacing:v.spacing??0,align:v.align??'left',
     italic:v.italic===true,underline:v.underline===true,paragraph,color:v.color??'#141414',opacity:v.opacity??100},
    link:v.link==null?null:{pageId:scene.pageIds[v.link]}});
   readingOrder.push(id);
   return h
  }
  function frame(id,x,y,offer,allowFit=false){
   const f=frames.get(id);
   const w=scalar(Math.min(f.maxWidth??offer,offer)),inline=f.padding?.inline??0,block=f.padding?.block??0,gap=f.gap??0,
    innerWidth=scalar(w-2*inline),axes=typeof f.axis==='string'?null:f.axis,
    axis=axes?(innerWidth>=axes.at?axes.after:axes.before):f.axis;
   if(!number(innerWidth,1,3840)){fail=problem('frame-width-conflict',id,'inline');return 0}
   const entry={id,parent:parent.get(id)??null,kind:'container',z:null,children:[...f.children],
    rule:{axis,innerWidth,padding:{inline,block},gap,maxWidth:f.maxWidth??null,threshold:axes?{...axes}:null}};
   const fit=allowFit||id===draft.root&&axis==='column'&&draft.narrowFit===true;
   nodes.push(entry);
   let y0=y+block,x0=x+inline,bottom=0;
   const fixed=f.children.map(k=>axis==='row'&&leaves.get(k)?.v.kind==='image'?leaves.get(k).v.w:null);
   const reserved=fixed.reduce((n,v)=>n+(v??0),0),flex=fixed.filter(v=>v==null).length,
    available=innerWidth-(f.children.length-1)*gap-reserved;
   if(axis==='row'&&(available<-.05||flex&&available/flex<1)){
    fail=problem('row-width-conflict',id,'inline');return 0
   }
   // Last flex receivers use the remaining tenth-pixel so allocation cannot
   // drift past the container edge merely from rounding.
   let rem=available,left=flex;
   for(const [i,k] of f.children.entries()){
    const slot=axis==='column'?innerWidth:fixed[i]??scalar(rem/left);
    if(axis==='row'&&fixed[i]==null){rem-=slot;left--}
    const h=frames.has(k)?frame(k,x0,y0,slot,fit):leaf(k,x0,y0,slot,fit);
    if(fail)return 0;
    if(axis==='row'){x0+=slot+gap;bottom=Math.max(bottom,h)}
    else{bottom+=h+(i?gap:0);y0+=h+gap}
   }
   const h=scalar(bottom+2*block);
   entry.box={x:scalar(x),y:scalar(y),w,h};
   return h
  }
  const root=frames.get(draft.root),x=root.origin?.x??0,y=root.origin?.y??0;
  frame(root.id,x,y,viewport.width-x-(root.rightInset??x));
  return fail??{ok:true,context:{...owner,profile:{id:profile.id,designWidth:profile.designWidth},viewport:{width:viewport.width,height:viewport.height}},
   root:root.id,nodes,sourceZ,readingOrder,
   passthroughIds:sourceZ.filter(id=>!seen.has(id)),assets,diagnostics:[]};
 }

function scopedColumn(scene,request){
 const {owner,frame,units,width,baseWidth,gap}=request??{};
 if(!stable(owner,scene?.owner)||!uuid(frame?.id)||!number(width,150,3840)||!number(baseWidth,150,3840)||!number(gap,0,120))
  return problem('stale-draft',frame?.id);
 const valid=b=>b&&number(b.x,-10000,10000)&&number(b.y,-10000,20000)&&number(b.w,1,10000)&&number(b.h,1,20000);
 if(!valid(frame.box)||!Array.isArray(scene.layers)||!Array.isArray(units)||units.length<2||units.length>8)return problem('invalid-tree',frame.id);
 const indexed=new Map(scene.layers.map(o=>[o.id,o])),owned=new Set(),groupIds=new Set(),selected=[],right=b=>b.x+b.w,bottom=b=>b.y+b.h;
 if(indexed.size!==scene.layers.length)return problem('invalid-tree',frame.id);
 const ordered=units.map(u=>{
  if(!uuid(u?.id)||groupIds.has(u.id)||!Array.isArray(u.members)||u.members.length<1||u.members.length>4)return null;
  groupIds.add(u.id);
  const family=u.members.map(id=>{
   const node=indexed.get(id);
   if(!node||!valid(node.box)||node.parent!==frame.id||owned.has(id))return null;
   owned.add(id);return node;
  });
  if(family.includes(null))return null;
  const x=Math.min(...family.map(n=>n.box.x)),y=Math.min(...family.map(n=>n.box.y));
  return {u,family,x,y,w:scalar(Math.max(...family.map(n=>right(n.box)))-x),h:scalar(Math.max(...family.map(n=>bottom(n.box)))-y)};
 });
 if(ordered.includes(null)||scene.layers.some(o=>o.parent===frame.id&&!owned.has(o.id)))return problem('invalid-tree',frame.id);
 const rightInset=Math.max(0,scalar(baseWidth-right(frame.box))),room=scalar(width-frame.box.x-rightInset);
 let cursor=frame.box.y;
 for(const a of ordered){
  const offer=scalar(room+frame.box.x-a.x);
  if(a.w>offer+.05)return problem('authored-width-conflict',a.u.id,'inline',{need:a.w,available:Math.max(0,offer)});
  const y=scalar(Math.max(cursor,a.y)),dy=scalar(y-a.y);
  for(const n of a.family)selected.push({id:n.id,box:{...n.box,y:scalar(n.box.y+dy)}});
  cursor=scalar(y+a.h+gap);
 }
 const overlap=(a,b)=>Math.max(0,Math.min(right(a),right(b))-Math.max(a.x,b.x))*
  Math.max(0,Math.min(bottom(a),bottom(b))-Math.max(a.y,b.y));
 for(const n of selected)for(const o of scene.layers){
  if(owned.has(o.id)||o.id===frame.id||o.hidden)continue;
  if(o.unbounded)return problem('unsupported-exterior',o.id);
  if(valid(o.box)&&overlap(n.box,o.box)>overlap(indexed.get(n.id).box,o.box)+.05)
   return problem('new-free-layer-overlap',o.id,null,{member:n.id});
 }
 const paintOrder=scene.layers.map(o=>o.id);
 return {ok:true,rootBox:{...frame.box,h:scalar(Math.max(frame.box.h,cursor-gap-frame.box.y))},
  selected,groups:ordered.map(a=>({id:a.u.id,members:[...a.u.members]})),paintOrder,
  readingOrder:ordered.flatMap(a=>a.u.members),outside:paintOrder.filter(k=>k!==frame.id&&!owned.has(k))};
}

 return Object.freeze({calculate,scopedColumn,problem})
})();
