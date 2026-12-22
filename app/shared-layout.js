
'use strict';
// Native public layouts reference real masters, never a copied page or HTML.
let sharedLayoutJob=null,sharedLayoutFrame=0;
const sharedLayoutList=()=>doc?.sharedLayouts||[];
const sharedLayoutReady=()=>!!doc&&section==='styles'&&!bench&&!master&&!preview&&!compare&&!separateBoards()&&!editing&&!drafts.size&&!photoPlacement&&tool==='select'&&placementMode(true)==='all';
const sharedLayoutRoot=(o)=>o&&!o.parent&&o.part&&partRoot(o)===o.part&&!o.desktopPart&&!o.locked;
const sharedLayoutBody=(o)=>o&&!o.parent&&!o.part&&!o.locked&&!resolved(o).hidden;
const sharedLayoutKey=/^[a-z0-9-]{1,80}$/i;
function validateSharedLayouts(p){
 const layouts=p.sharedLayouts;
 if(!hasSharedLayoutsSchema(p)){if(Object.hasOwn(p,'sharedLayouts')||Object.hasOwn(p,'sharedLayoutsBase'))throw Error('公共版式需要新工程格式');return}
 if(separateBoards(p)||!Array.isArray(layouts)||!layouts.length||layouts.length>24)throw Error('公共版式记录无效');
 const ids=new Set();
 for(const l of layouts){
  if(!l||typeof l!=='object'||Array.isArray(l)||Object.keys(l).sort().join()!=='id,name,regions'||!sharedLayoutKey.test(l.id)||ids.has(l.id)||
     typeof l.name!=='string'||!l.name.trim()||typeof l.id!=='string'||l.name.length>60||/[\x00-\x1f]/.test(l.name)||
     !Array.isArray(l.regions)||l.regions.length!==2||new Set(l.regions).size!==2||
     l.regions.some(k=>typeof k!=='string'||!sharedLayoutKey.test(k)||p.parts?.[k]?.root!==k||!p.parts[k]?.tree?.some(o=>o.part===k&&!o.parent)))
   throw Error('公共版式或引用的两个原版无效');
  ids.add(l.id)
 }
}
function sharedLayoutTreeTree(list,key){
 const tree=clipboardPartTree(list,key);
 if(!tree)return null;
 const origin={pages:doc.pages.map(q=>q.id)};
 if(list.some(o=>o.locked||[o,...Object.values(o.variants||{})].some(v=>v.locked||v.tapMotion||v.visitorToggle||v.placement?.id)))return null;
 return clipboardRelationships(list,tree,origin)?tree:null
}
function sharedLayoutRead(layout){
 const page=pg(), protect=page.layers.filter(o=>sel.includes(o.id)), regions=[];
 if(!sharedLayoutReady())throw Error('先回普通页面，在「所有屏幕」范围应用版式。');
 if(!protect.length||protect.length!==sel.length||!protect.every(sharedLayoutBody))throw Error('请先选这页要保留的标题或正文图层。');
 for(const k of layout.regions){
  const part=doc.parts?.[k],name=part?.name||'共享页段',master=sharedLayoutTreeTree(part?.tree,k);
  if(!master)throw Error('「'+name+'」有无法安全带到此页的关系。');
  // Retain an explicit current instance, never match a name or guessed order.
  const matches=page.layers.filter(o=>o.part===k);
  if(matches.length>1)throw Error('「'+name+'」在本页不止一处，无法自动判断要保留哪一件。');
  if(!matches.length){regions.push({key:k,name,keep:null});continue}
  const root=matches[0], owned=clipboardFamily(page.layers,root.id),real=sharedLayoutTreeTree(owned,k);
  if(!sharedLayoutRoot(root)||!real||!sameClipboardStructure(owned,real,master)||rawResolved(root).hidden)
   throw Error('「'+name+'」当前实例的层级、位置或权限不适合套用。');
  regions.push({key:k,name,keep:root.id})
 }
 return {regions,protectedIds:protect.map(o=>o.id),protectedNames:protect.map(itemName)}
}
function sharedLayoutContext(j=sharedLayoutJob){
 if(j?.kind===bodyInsetType)return bodyInsetCurrent(j);
 return !!j&&sharedLayoutReady()&&doc===j.doc&&pg()===j.page&&j.devices.includes(dev)&&rev===j.rev&&
   sharedLayoutList().find(l=>l.id===j.layout.id)===j.layout&&sameField(sel,j.selection);
}
function sharedLayoutScene(j,added=[]){return {...j.page,layers:[...j.page.layers.map(o=>({...o})),...added]}}
function sharedLayoutCheck(scene,region,start,place){
 if(!place)return {reason:'这个位置让内容越界或挤到了原有内容。'};
 const test={...scene,layers:[...scene.layers,...place.tree]};
 for(const d of start.screens){
  const box=place.outlines[d];if(!box)continue;
  composePage(scene,d);const existing=boardScene(scene,d).filter(n=>!resolved(n,d).hidden).map(n=>partDropBox([n],d)).filter(Boolean);
  if(existing.some(n=>linkedBoxesOverlap(box,n)))return {reason:deviceNames[d]+'上的新页段会和已有内容重叠。'};
  composePage(test,d);const paths=pagePathModels(test,d);
  if(place.tree.some(n=>n.kind==='image'&&n.clipPathRef&&!paths?.has(n.clipPathRef.id)))return {reason:'「'+region.name+'」的裁切在'+deviceNames[d]+'无法验证。'};
 }
 return {key:region.key,outlines:place.outlines,complete:start.screens.every(d=>place.outlines[d]),tree:place.tree}
}
function sharedLayoutPlan(j,locations){
 let scene=sharedLayoutScene(j),added=[],frames=[];
 for(const [i,placement] of locations.entries()){
  if(!placement)break;
  const region=j.missing[i];if(!region)return {reason:'没有新的待放页段。'};
  const start=preciseLinkedStart(doc.parts[region.key],region.key,'all',scene);
  if(!start)return {reason:'「'+region.name+'」在至少一个设备放不下。'};
  const frame=sharedLayoutCheck(scene,region,start,preciseLinkedPositions(start,placement));
  if(frame.reason)return frame;
  frames.push(frame);
  if(!frame.complete)break;
  added.push(...frame.tree);scene.layers.push(...frame.tree)
 }
 return {added,frames}
}
const sharedLayoutPlanComplete=j=>j.plan.frames.length===j.missing.length&&j.plan.frames.every(f=>f.complete);
function sharedLayoutStage(j){
 const i=j.plan.frames.findIndex(f=>!f.complete);
 return i<0?(j.plan.frames.length<j.missing.length?j.plan.frames.length:-1):i
}
function sharedLayoutEditSlot(j,point){
 const next=sharedLayoutStage(j);
 if(next>=0)return next;
 // After all positions are chosen, only an existing dashed proof is editable.
 return j.plan.frames.findIndex(f=>{const o=f.outlines[dev];return o&&point.x>=o.x&&point.y>=o.y&&point.x<=o.x+o.w&&point.y<=o.y+o.h})
}
function sharedLayoutTryPoint(j,point){
 const i=sharedLayoutEditSlot(j,point);
 if(i<0)return null;
 const region=j.missing[i],added=j.plan.frames.slice(0,i).flatMap(f=>f.tree),scene=sharedLayoutScene(j,added);
 const start=preciseLinkedStart(doc.parts[region.key],region.key,'all',scene);
 if(!start)return {reason:'「'+region.name+'」在至少一个设备放不下。'};
 const prior=j.locations[i]||{};
 function attempt(pos){
  const locations=j.locations.slice();locations[i]=pos;
  const plan=sharedLayoutPlan(j,locations);
  return {...plan,locations,slot:i}
 }
 if(!Object.keys(prior).length){
  const projected=preciseLinkedPlan(start,point,[0,0]);
  if(projected){const all=attempt(projected.placed);if(!all.reason)return all}
 }
 return attempt({...prior,[dev]:point})
}
function sharedLayoutShelf(){
 if(!doc||bench||separateBoards())return '';
 const list=sharedLayoutList(), roots=sel.map(k=>items().find(o=>o.id===k));
 const capture=roots.length===2&&roots.every(sharedLayoutRoot)&&roots[0].part!==roots[1].part;
 const body=bodyInsetLayouts(),canBody=bodyInsetEligible();
 if(!list.length&&!capture&&!body.length&&!canBody)return '';
 const selected=sharedLayoutContext()?sharedLayoutJob:null;
 const rows=list.map(l=>B('useSharedLayout:'+l.id,'layout-template',esc(l.name),'menuAction', '预演应用此公共版式')).join('')+
 body.map(l=>B('useSharedLayout:'+l.id,'layout-template',esc(l.name)+'<small>'+deviceNames[l.device]+' · '+l.top+' px</small>','menuAction',l.name+' · 仅正文上内距')).join('');
 if(selected?.kind===bodyInsetType)return bodyInsetPreview(selected);
 if(selected){
  const j=selected,i=sharedLayoutStage(j),next=j.missing[i],staged=j.plan.frames[i]?.outlines||{};
  const ready=j.devices.filter(d=>staged[d]),waiting=j.devices.filter(d=>!staged[d]),names=ids=>ids.map(d=>deviceNames[d]).join('、');
  const keep=j.regions.filter(a=>a.keep).map(a=>a.name).join('、'),insert=j.missing.map(a=>a.name).join('、');
  const summary=(keep?'保留 '+keep:'')+(keep&&insert?' · ':'')+(insert?'新增 '+insert:'');
  const state=next?(ready.length?names(ready)+'已落位 · '+names(waiting)+'待落位':'待落位：'+names(waiting)):(j.missing.length?'各屏已落位':'本页已应用，无需再添加。');
  const step=next?(staged[dev]?'可切到待落位的设备，再在这一页纸上放置。':'在纸上选「'+next.name+'」的位置。'):'';
  return group('应用版式','<p>'+esc(summary)+'</p><small>保留正文：'+esc(j.protectedNames.join('、'))+'</small>'+
   '<p id="sharedLayoutHint" aria-live="polite">本页各设备 · '+esc(state)+'</p>'+
   (step?'<p class="hint">'+esc(step)+'</p>':'')+
   B('cancelSharedLayout','','取消','quiet')+
   (sharedLayoutPlanComplete(j)?B('commitSharedLayout','check','应用到「'+esc(pg().name)+'」','outline'):''))
 }
 return group('公共版式',rows+(capture?B('saveSharedLayout','plus','保存所选页段','outline'):canBody&&!bodyInsetOwner(pg(),canBody.o.id,dev)?B('saveSharedLayout','plus','保存正文上内距','outline'):''))
}
function sharedLayoutPaint(){
 const board=$('#board');if(!board)return;
 $$('.sharedLayoutCue',board).forEach(n=>n.remove());
 if(!sharedLayoutContext())return;
 const j=sharedLayoutJob;
 if(j.kind===bodyInsetType){
  const c=j.plan.cue;if(!c)return;
  const q=document.createElement('div');q.className='bbox partDropCue sharedLayoutCue';q.setAttribute('aria-hidden','true');
  q.style.cssText='left:'+c.x+'px;top:'+c.y+'px;width:'+Math.min(18,c.w)+'px;height:'+Math.max(c.top,1)+'px';board.append(q);return
 }
 const boxes=j.plan.frames.flatMap((f,i)=>i===j.hover?.slot?[]:(f.outlines[dev]?[f.outlines[dev]]:[]));
 if(j.hover?.box)boxes.push(j.hover.box);
 for(const b of boxes){
  const node=document.createElement('div');node.className='bbox partDropCue sharedLayoutCue';node.setAttribute('aria-hidden','true');
  node.style.cssText='left:'+b.x+'px;top:'+b.y+'px;width:'+b.w+'px;height:'+b.h+'px';
  board.append(node)
 }
}
function trimSharedLayoutJob(){if(sharedLayoutJob&&!sharedLayoutContext()){sharedLayoutJob=null;cancelAnimationFrame(sharedLayoutFrame);sharedLayoutFrame=0}}
function sharedLayoutCancel(focus=true){
 const j=sharedLayoutJob,same=sharedLayoutContext(j);sharedLayoutJob=null;cancelAnimationFrame(sharedLayoutFrame);sharedLayoutFrame=0;
 if(j?.kind===bodyInsetType){if(doc&&!preview){render();if(same&&focus)$('[data-a="'+CSS.escape(j.opener)+'"]')?.focus({preventScroll:true})}return}
 if(doc&&!preview){if(same){dev=j.startDevice;pan=j.startPan.slice();zoom=j.startZoom}render();if(j&&focus)$('[data-a="useSharedLayout:'+CSS.escape(j.layout.id)+'"]')?.focus({preventScroll:true})}
}
function sharedLayoutDevice(d){
 const j=sharedLayoutJob;if(d===dev)return true;
 composePage(j.page,d);
 const target=boardScene(j.page,d);
 if(j.selection.some(id=>!target.some(o=>o.id===id&&!resolved(o,d).hidden)))return notice('本页要保留的正文在该设备不可见，未切换。'),true;
 j.hover=null;cancelAnimationFrame(sharedLayoutFrame);sharedLayoutFrame=0;setupDevice(d,true);
 $('.top [data-a="dev:'+d+'"]')?.focus({preventScroll:true});return true
}
const sharedLayoutPoint=e=>{const r=$('#board')?.getBoundingClientRect();return r&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom?{x:round((e.clientX-r.left)/scale),y:round((e.clientY-r.top)/scale)}:null};
function sharedLayoutPointer(e){
 if(!sharedLayoutContext()||sharedLayoutJob.kind===bodyInsetType||held||e.button!==0||!e.target.closest('#board'))return false;
 const current=sharedLayoutJob,start=sharedLayoutPoint(e);
 if(!start||sharedLayoutEditSlot(current,start)<0)return false;
 const frameDevice=dev;
 e.preventDefault();gesture(e,()=>{},(m,c,ev)=>{
  if(m||c||dev!==frameDevice||!sharedLayoutContext(current))return;
  const point=sharedLayoutPoint(ev);if(!point)return;
  const plan=sharedLayoutTryPoint(current,point);if(!plan)return;
  if(plan.reason){const label=$('#sharedLayoutHint');if(label)label.textContent=plan.reason;current.hover=null;sharedLayoutPaint();return}
  current.locations=plan.locations;current.plan=plan;current.hover=null;render()
 });
 return true
}
document.addEventListener('pointermove',e=>{
 if(!sharedLayoutContext()||sharedLayoutJob.kind===bodyInsetType)return;
 const j=sharedLayoutJob,d=dev,point=e.target.closest('#board')?sharedLayoutPoint(e):null;
 cancelAnimationFrame(sharedLayoutFrame);
 sharedLayoutFrame=requestAnimationFrame(()=>{
  if(dev!==d||!sharedLayoutContext(j))return;
  const index=sharedLayoutStage(j),result=point&&index>=0&&sharedLayoutTryPoint(j,point);
  j.hover=result&&!result.reason?{slot:result.slot,box:result.frames[result.slot]?.outlines[d]}:null;
  sharedLayoutPaint()
 })
});
function sharedLayoutAction(a,k){
 if(a==='dev'&&sharedLayoutContext()&&sharedLayoutJob.kind!==bodyInsetType&&sharedLayoutJob.devices.includes(+k))return sharedLayoutDevice(+k);
 if(a==='commitBodyInset'){commitBodyInset();return true}
 if(a==='saveSharedLayout'){
  if(bodyInsetEligible()){startBodyInset();return true}
  if(!sharedLayoutReady())return notice('先回普通页面，在「所有屏幕」范围保存页段。'),true;
  const roots=sel.map(id=>items().find(o=>o.id===id));
  if(roots.length!==2||!roots.every(sharedLayoutRoot)||roots[0].part===roots[1].part||
     !roots.every(o=>sharedLayoutTreeTree(doc.parts[o.part].tree,o.part)))return notice('请选择两个关系完整、不同原版的共享页段。'),true;
  const owner=doc,revision=rev,page=pg(),keys=roots.map(o=>o.part);
  promptText('保存公共版式','',name=>{
   if(doc!==owner||pg()!==page||rev!==revision||!sharedLayoutReady())return;
   name=name.slice(0,60);
   if(sharedLayoutList().length>=24||sharedLayoutList().some(l=>l.name.toLowerCase()===name.toLowerCase()))return notice('请给版式取一个不同的名字。');
   change(()=>{(doc.sharedLayouts??=[]).push({id:id(),name,regions:keys});stampSharedLayoutsSchema()})
  });return true
 }
 if(a==='useSharedLayout'){
  const body=bodyInsetLayouts().find(l=>l.id===k);if(body){startBodyInset(body);return true}
  const layout=sharedLayoutList().find(l=>l.id===k);if(!layout)return true;
  try{
   const spec=sharedLayoutRead(layout),missing=spec.regions.filter(r=>!r.keep);
   const first=missing.length?preciseLinkedStart(doc.parts[missing[0].key],missing[0].key,'all'):null;
   if(missing.length&&!first)throw Error('「'+missing[0].name+'」在至少一个设备放不下，已保留本页。');
   for(const r of missing.slice(1))if(!preciseLinkedStart(doc.parts[r.key],r.key,'all'))throw Error('「'+r.name+'」在至少一个设备放不下，已保留本页。');
   const ctx={...spec,layout,doc,page:pg(),startDevice:dev,startPan:pan.slice(),startZoom:zoom,dev,rev,selection:sel.slice(),missing,devices:first?.screens||[dev],locations:[],plan:{frames:[]},hover:null};
   sharedLayoutJob=ctx;render()
  }catch(e){notice(e.message)}
  return true
 }
 if(a==='cancelSharedLayout'){sharedLayoutCancel();return true}
 if(a==='commitSharedLayout'){
  const j=sharedLayoutJob;if(!sharedLayoutContext(j)||j.kind===bodyInsetType||!sharedLayoutPlanComplete(j)){sharedLayoutCancel();return true}
  try{
   const again=sharedLayoutRead(j.layout);if(!sameField(again.regions,j.regions)||!sameField(again.protectedIds,j.protectedIds))throw Error('本页选区或关联已有变化，请重新预演。');
   const plan=sharedLayoutPlan(j,j.locations);if(plan.reason||plan.frames.length!==j.missing.length||!plan.frames.every(f=>f.complete))throw Error(plan.reason||'还有设备未落位。');
   sharedLayoutJob=null;
   if(!plan.added.length){render();notice('本页已应用，没有新增图层。');return true}
   const candidate={...doc,pages:doc.pages.map(p=>p===j.page?{...p,layers:[...p.layers,...plan.added]}:p)};
   validate(candidate);
   change(()=>{j.page.layers.push(...plan.added)});notice('已应用公共版式，正文保持不变。')
  }catch(e){notice(e.message)}
  return true
 }
 return false
}


// Body-only records share this shelf and preview, never the two-part shell validator.
const bodyInsetLayouts=(p=doc)=>p?.sharedBodyInsets||[];
const validBodyInset=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=120;
const bodyInsetType='body-top-inset';
function validateBodyInsetLayouts(p){
 const body=p.sharedBodyInsets;
 if(!hasBodyInsetSchema(p)){
  if(Object.hasOwn(p,'sharedBodyInsets')||Object.hasOwn(p,'bodyInsetBase'))throw Error('正文上内距需要新版工程格式');
  return
 }
 if(separateBoards(p)||!Array.isArray(body)||!body.length||body.length>24)throw Error('正文上内距记录无效');
 const names=new Set(),ids=new Set(sharedLayoutListFor(p).map(o=>o.id)),targets=new Set();
 for(const l of body){
  if(!l||Object.keys(l).sort().join()!=='device,id,kind,name,targets,top'||l.kind!==bodyInsetType||![0,1,2].includes(l.device)||
     typeof l.id!=='string'||!sharedLayoutKey.test(l.id)||ids.has(l.id)||typeof l.name!=='string'||!l.name.trim()||l.name.length>60||
     /[\x00-\x1f]/.test(l.name)||names.has(l.name)||!validBodyInset(l.top)||!Array.isArray(l.targets)||l.targets.length>p.pages.length)
   throw Error('共享正文上内距记录无效');
  ids.add(l.id);names.add(l.name);
  const pages=new Set();
  for(const t of l.targets){
   if(!t||!['frame,page','frame,page,top'].includes(Object.keys(t).sort().join())||typeof t.page!=='string'||typeof t.frame!=='string'||
      !sharedLayoutKey.test(t.page)||!sharedLayoutKey.test(t.frame)||pages.has(t.page)||Object.hasOwn(t,'top')&&!validBodyInset(t.top))
    throw Error('正文上内距绑定目标无效');
   const page=p.pages.find(q=>q.id===t.page),k=l.device+':'+t.page+':'+t.frame;
   if(targets.has(k)||!page?.layers?.some(o=>o.id===t.frame&&o.kind==='frame'))
    throw Error('缺少正文画框或重复绑定');
   targets.add(k);pages.add(t.page)
  }
 }
}
const sharedLayoutListFor=p=>Array.isArray(p.sharedLayouts)?p.sharedLayouts:[];
function forgetBodyInsetTargets(page,keys){
 for(const l of bodyInsetLayouts())l.targets=l.targets.filter(t=>t.page!==page.id||!keys.has(t.frame))
}
function bodyInsetFrame(p,o,d){
 if(!o||!o.contentFrame||o.kind!=='frame'||o.parent||o.part||o.style||o.desktopPart||o.locked||separateBoards()||![0,1,2].includes(d))return null;
 const v=rawResolved(o,d);
 if(v.hidden||v.locked||v.rotation||v.link!=null||!(/^(?:transparent|#[0-9a-f]{6})$/i.test(v.color))||v.shadow||v.stroke||v.clipPathRef||
   v.motion||v.tapMotion||v.visitorToggle||paintList(v).some(l=>l.enabled)||frameAxisMode(v)!=='column')return null;
 const kids=p.layers.filter(n=>n.parent===o.id);
 if(!kids.length||kids.length>50)return null;
 const set=new Set([o.id,...kids.map(n=>n.id)]);
 if(p.groups?.some(g=>g.members?.some(k=>set.has(k)))||p.layers.some(n=>kids.some(k=>k.id===n.parent)))return null;
 if(kids.some(n=>{
  const q=rawResolved(n,d);
  return n.kind!=='text'||n.part||n.desktopPart||n.locked||q.hidden||q.locked||q.paragraph!==true||q.link!=null||
   q.rotation||q.placement?.id||q.motion||q.tapMotion||q.visitorToggle||q.clipPathRef
 }))return null;
 return {o,v,kids}
}
const bodyInsetBinding=(l,p,frame)=>l.targets.find(t=>t.page===p.id&&t.frame===frame);
const bodyInsetOwner=(p,frame,d)=>bodyInsetLayouts().find(l=>l.device===d&&bodyInsetBinding(l,p,frame));
function bodyInsetTop(p,frame,d){
 if(!frame)return;
 const l=bodyInsetOwner(p,frame,d),t=l&&bodyInsetBinding(l,p,frame);
 if(t&&bodyInsetFrame(p,p.layers.find(o=>o.id===frame),d))return Object.hasOwn(t,'top')?t.top:l.top
}
function bodyInsetEligible(){
 if(!doc||section!=='styles'||bench||master||preview||compare||floating||editing||drafts.size||photoPlacement||
    tool!=='select'||scope!=='device'||sel.length!==1)return null;
 return bodyInsetFrame(pg(),one(),dev)
}
function bodyInsetCurrent(j){
 return !!j&&j.kind===bodyInsetType&&j.doc===doc&&j.page===pg()&&j.dev===dev&&j.rev===rev&&
   bodyInsetEligible()?.o.id===j.frame&&(j.mode==='new'||bodyInsetLayouts().includes(j.layout))
}
function bodyInsetRect(v){
 let x=v.x,w=v.w,h=v.h;
 if(v.kind==='text'&&!v.paragraph){
  const ink=pointGeometry({...v,pointFit:true,paragraph:false});
  if(ink.w>w){x-=(ink.w-w)*(v.align==='right'?1:v.align==='center'?0.5:0);w=ink.w}
  h=Math.max(h,ink.h)
 }
 const a=(v.rotation||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
 const rw=w*c+h*s,rh=w*s+h*c;
 return {x:x+(w-rw)/2,y:v.y+(h-rh)/2,w:rw,h:rh}
}
function bodyInsetFit(p,frame,d,top){
 const info=bodyInsetFrame(p,p.layers.find(o=>o.id===frame),d);
 if(!info)throw Error('「'+p.name+'」必须保有当前设备的普通垂直正文画框。');
 if(!validBodyInset(top))throw Error('请输入 0–120 px 的上内距。');
 const trial={...p,layers:p.layers.map(o=>({...o}))},ids=new Set(info.kids.map(n=>n.id)),w=width(d);
 const sample=draft=>{
  composePage(trial,d,draft,w);
  return {h:heightFor(trial,d,w),v:new Map(trial.layers.map(n=>[n.id,resolved(n,d,w)]))}
 };
 const base=sample(),after=sample({bodyInset:new Map([[frame,top]])}),oldFrame=base.v.get(frame),newFrame=after.v.get(frame);
 const beforeFirst=base.v.get(info.kids[0].id),first=after.v.get(info.kids[0].id);
 const g=o=>['x','y','w','h','hidden'].map(k=>o[k]);
 const same=(a,b)=>Math.abs(a-b)<.051;
 const delta=first.y-beforeFirst.y;
 const fail=()=>{throw Error('「'+p.name+'」的正文内距会挤到现有内容或超出页面，未应用。')};
 if(!same(after.h,base.h)||!same(newFrame.x,oldFrame.x)||!same(newFrame.y,oldFrame.y)||!same(newFrame.w,oldFrame.w)||
    newFrame.y+newFrame.h>base.h+.05||!same(first.y-newFrame.y,top))fail();
 const others=trial.layers.filter(n=>n.id!==frame&&!ids.has(n.id));
 if(others.some(n=>!sameField(g(base.v.get(n.id)),g(after.v.get(n.id)))))fail();
 const visible=others.map(n=>after.v.get(n.id)).filter(q=>!q.hidden&&!(q.kind==='frame'&&q.contentFrame&&q.color==='transparent'&&!q.stroke&&!q.shadow&&!paintList(q).some(l=>l.enabled)));
 function grewAcross(a,b,q){
  const x=bodyInsetRect(q);if(!linkedBoxesOverlap(b,x))return false;
  const overlap=z=>Math.max(0,Math.min(z.x+z.w,x.x+x.w)-Math.max(z.x,x.x))*Math.max(0,Math.min(z.y+z.h,x.y+x.h)-Math.max(z.y,x.y));
  return overlap(b)>overlap(a)+.1
 }
 if(newFrame.color!=='transparent'&&visible.some(q=>grewAcross(bodyInsetRect(oldFrame),bodyInsetRect(newFrame),q)))fail();
 for(const id of ids){
  const old=base.v.get(id),v=after.v.get(id),b=bodyInsetRect(v),a=bodyInsetRect(old);
  if(!same(v.x,old.x)||!same(v.w,old.w)||!same(v.h,old.h)||!same(v.y-old.y,delta)||
    b.x<-.05||b.y<-.05||b.x+b.w>w+.05||b.y+b.h>base.h+.05)fail();
  if(!same(delta,0)&&visible.some(q=>q.link!=null?linkedBoxesOverlap(b,bodyInsetRect(q)):grewAcross(a,b,q)))fail()
 }
 return {x:newFrame.x,y:newFrame.y,w:newFrame.w,top:round(first.y-newFrame.y)}
}

function bodyInsetCompute(j){
 const n=j.value,layout=j.layout,own=layout&&bodyInsetBinding(layout,j.page,j.frame);
 const assess=(t,d,newTop)=>bodyInsetFit(doc.pages.find(p=>p.id===t.page),t.frame,d,newTop);
 try{
  if(j.mode==='new'){
   if(!j.name.trim()||j.name.length>60||bodyInsetLayouts().length>=24||bodyInsetLayouts().some(l=>l.name===j.name.trim()))throw Error('请为正文上内距输入一个不同的名称。');
   return {cue:bodyInsetFit(j.page,j.frame,j.dev,n)}
  }
  if(j.mode==='bind'){
   if(bodyInsetOwner(j.page,j.frame,j.dev)||layout.targets.some(t=>t.page===j.page.id))throw Error('本页或此画框已有绑定，不能重叠应用。');
   return {cue:bodyInsetFit(j.page,j.frame,j.dev,layout.top)}
  }
  if(!own)throw Error('原正文绑定已变化，需重新打开。');
  if(j.write==='shared'){
   if(!validBodyInset(n))throw Error('请输入 0–120 px 的上内距。');
   for(const t of layout.targets)assess(t,layout.device,Object.hasOwn(t,'top')?t.top:n);
   return {cue:assess(own,layout.device,Object.hasOwn(own,'top')?own.top:n)}
  }
  return {cue:assess(own,layout.device,j.write==='inherit'?layout.top:n)}
 }catch(e){return {reason:e.message}}
}
function startBodyInset(layout){
 const frame=bodyInsetEligible();
 if(!frame)return notice('请选择当前设备下已垂直排布的普通正文画框。');
 if(layout&&layout.device!==dev)return notice('此正文只绑定'+deviceNames[layout.device]+'版式。');
 const own=layout&&bodyInsetBinding(layout,pg(),frame.o.id),owner=bodyInsetOwner(pg(),frame.o.id,dev);
 if(!layout&&owner||layout&&owner&&owner!==layout)return notice('这页正文画框已经绑定了一个上内距。');
 const mode=!layout?'new':own?'edit':'bind';
 let name='正文上内距';
 for(let i=2;!layout&&bodyInsetLayouts().some(l=>l.name===name);i++)name='正文上内距 '+i;
 const job={kind:bodyInsetType,mode,layout,doc,page:pg(),frame:frame.o.id,dev,rev,name,write:'shared',
  value:layout?layout.top:frameFlowPadding(frame.v.w),opener:layout?'useSharedLayout:'+layout.id:'saveSharedLayout'};
 job.plan=bodyInsetCompute(job);sharedLayoutJob=job;render();$('#bodyInsetName,#bodyInsetValue,#bodyInsetApply')?.focus({preventScroll:true})
}
function bodyInsetPreview(j){
 const own=j.layout&&bodyInsetBinding(j.layout,j.page,j.frame),edit=j.mode==='edit',hasHere=own&&Object.hasOwn(own,'top'),
   action=j.mode==='new'?'保存并绑定':j.mode==='bind'?'应用到「'+pg().name+'」':'应用上内距',
   scopeText='仅'+deviceNames[j.dev],
   name=j.mode==='new'?'<label>版式名称<input id="bodyInsetName" data-body-inset="name" maxlength="60" value="'+esc(j.name)+'"></label>':'';
 const options=edit?'<label>修改范围<select aria-label="上内距修改范围" data-body-inset="write"><option value="shared" '+(j.write==='shared'?'selected':'')+'>本版式已绑定的页面</option><option value="local" '+(j.write==='local'?'selected':'')+'>仅本页覆盖</option>'+(hasHere?'<option value="inherit" '+(j.write==='inherit'?'selected':'')+'>本页恢复跟随</option>':'')+'</select></label>':'';
 const number=j.mode==='bind'||j.write==='inherit'?'<p>正文上内距 '+esc(j.layout.top)+' px</p>':
  '<label>正文上内距<input id="bodyInsetValue" data-body-inset="value" aria-label="正文上内距，像素" inputmode="decimal" value="'+esc(Number.isFinite(j.value)?j.value:'')+'"><em>px</em></label>';
 const state=edit&&hasHere?' · 本页覆盖 '+own.top+' px':'';
 return group(j.mode==='new'?'保存公共版式':'应用版式',
  '<p>只跟随正文上内距 · '+scopeText+state+'</p>'+name+options+number+
  '<p id="bodyInsetResult" role="status">'+esc(j.plan.reason||'只改画框到第一行的距离，正文保留。')+'</p>'+
  B('cancelSharedLayout','','取消','quiet')+
  B('commitBodyInset','check',esc(action),'outline',action,'id="bodyInsetApply" '+(j.plan.reason?'disabled':'')))
}
document.addEventListener('input',e=>{
 const t=e.target,f=t.dataset?.bodyInset,j=sharedLayoutJob;
 if(!f||!bodyInsetCurrent(j))return;
 if(f==='write'){
  j.write=t.value;
  const own=bodyInsetBinding(j.layout,j.page,j.frame);
  j.value=j.write==='local'&&Object.hasOwn(own,'top')?own.top:j.layout.top;
  j.plan=bodyInsetCompute(j);render();$('[data-body-inset="write"]')?.focus({preventScroll:true});return
 }
 if(f==='name')j.name=t.value;
 if(f==='value')j.value=/^\d+(?:\.\d)?$/.test(t.value.trim())?Number(t.value):NaN;
 j.plan=bodyInsetCompute(j);
 $('#bodyInsetResult').textContent=j.plan.reason||'只改画框到第一行的距离，正文保留。';
 $('#bodyInsetApply').disabled=!!j.plan.reason;sharedLayoutPaint()
});
function commitBodyInset(){
 const j=sharedLayoutJob;
 if(!bodyInsetCurrent(j))return sharedLayoutCancel();
 const p=bodyInsetCompute(j);
 if(p.reason)return notice(p.reason);
 const next=clone(bodyInsetLayouts()),l=j.layout&&next.find(l=>l.id===j.layout.id);
 if(j.mode==='new')next.push({id:id(),kind:bodyInsetType,name:j.name.trim(),device:j.dev,top:j.value,targets:[{page:j.page.id,frame:j.frame}]});
 else if(j.mode==='bind')l.targets.push({page:j.page.id,frame:j.frame});
 else {
  const t=bodyInsetBinding(l,j.page,j.frame);
  if(j.write==='shared')l.top=j.value;else if(j.write==='local')t.top=j.value;else delete t.top
 }
 if(sameField(next,bodyInsetLayouts()))return sharedLayoutCancel();
 try{const c={...doc,sharedBodyInsets:next};stampBodyInsetSchema(c);validate(c)}
 catch(e){return notice(e.message)}
 sharedLayoutJob=null;change(()=>{doc.sharedBodyInsets=next;stampBodyInsetSchema()});
 notice('已应用正文上内距')
}
