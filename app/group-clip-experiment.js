'use strict';

// Persist only the narrowly checked first slice. Feature wrapping is owned by
// the top-level header, not by a type flag on an otherwise old group.
let groupMaskLabSerial=0,groupMaskLabFork=null;
const groupMaskLabKinds=new Set(['text','rect','circle','path','image']);
const groupMaskLabPlatePageWritable=(project,p)=>!hasPlateLayout(project)||!!project.plateLayout&&p.id!==project.plateLayout.page;
const groupMaskLabPlateSeparateNote='含手机图版的工程可在另一页使用普通闭合路径蒙版；不能在图版页叠加。';
function groupMaskLabRulesFor(p){
 if(!hasGroupMaskSchema(doc)||!Array.isArray(p?.groupMasks))return;
 return new Map(p.groupMasks.map(x=>[x.groupId,{source:x.sourceId,active:x.enabled}]))
}

function groupMaskLabPageHas(p=pg()){return !!p?.groupMasks?.length}
function groupMaskLabTouches(keys,p=pg()){
 if(!groupMaskLabPageHas(p))return false;
 const ids=new Set(keys),groups=new Map((p.groups||[]).map(g=>[g.id,g]));
 return p.groupMasks.some(r=>ids.has(r.sourceId)||groups.get(r.groupId)?.members.some(id=>ids.has(id)))||
  !!p.nestedClipGroup&&(ids.has(p.nestedClipGroup.mask?.sourceId)||ids.has(p.nestedClipGroup.leafId))
}
function groupMaskLabOwnsGroup(g,p=pg()){return !!g&&!!p?.groupMasks?.some(r=>r.groupId===g.id)}
function groupMaskLabValidateProject(project,keyOk){
 const marked=hasGroupMaskSchema(project),memberState=hasGroupMemberStateSchema(project);
 if(Object.hasOwn(project,'groupMemberStateBase')!==memberState||memberState&&(!marked||typeof project.groupMemberStateBase!=='string'||project.groupMemberStateBase===groupMemberStateSchema))
  throw Error('蒙版组内图层的显隐和锁定需要相容的新版工程。');
 if(Object.hasOwn(project,'groupMaskBase')!==marked||
  marked&&(!groupMaskBaseIsLegacy(project)||separateBoards(project)||project.custom))throw Error('组路径蒙版需要支持新版的工程格式');
 for(const p of project.pages){
  if(!Object.hasOwn(p,'groupMasks'))continue;
  if(!marked||!Array.isArray(p.groupMasks)||!p.groupMasks.length||p.groupMasks.length>(p.groups?.length??0)||p.groupMasks.length>40)
   throw Error('组路径蒙版的版本或数据不符，未打开工程');
  if(plateSeparatePathMaskBase(project)&&!groupMaskLabPlatePageWritable(project,p))throw Error(groupMaskLabPlateSeparateNote);
  const groups=new Map(p.groups.map(g=>[g.id,g])),objects=new Map(p.layers.map(o=>[o.id,o])),owners=new Set(),sources=new Set();
  for(const r of p.groupMasks){
   if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==3||
     !keyOk(r.groupId)||!keyOk(r.sourceId)||typeof r.enabled!=='boolean'||owners.has(r.groupId)||sources.has(r.sourceId))
    throw Error('组路径蒙版的身份或启用状态无效');
   const source=objects.get(r.sourceId),plan=groupMaskLabPlan(p,groups.get(r.groupId),source,memberState);
   if(plateSeparatePathMaskBase(project)&&source?.kind!=='path')throw Error('「'+p.name+'」须使用可编辑的独立闭合路径，不使用完整 SVG 图层作为轮廓。');
   if(!plan||plan.template&&groupMaskLabFields(source).some(v=>(Object.hasOwn(v,'fit')&&v.fit!=='contain')||
     (Object.hasOwn(v,'focus')&&v.focus!==50)||(Object.hasOwn(v,'focusY')&&v.focusY!==50)||v.r))
    throw Error('组路径蒙版须保留同页相邻成员和有效闭合轮廓');
   owners.add(r.groupId);sources.add(r.sourceId)
  }
 }
}
function groupMaskLabWrite(p,g,source,enabled){
 const entries=p.groupMasks??=[],n=entries.findIndex(a=>a.groupId===g.id);
 const next={groupId:g.id,sourceId:source,enabled};
 if(n<0)entries.push(next);else entries[n]=next
}
function groupMaskLabUseContourCopy(p,g,source,origin){
 // Applying this mask does not raise the minimum reader: the outer contour
 // header and project ID already exclude all pre-contour clients.
 if(!hasContourStrokeSchema(doc)||hasGroupMaskSchema(doc)||!groupMaskLabForWrite()||
    p!==doc.pages[pi]||g!==currentVirtualGroup())return;
 if(drafts.size||editing||pathEditing)return notice('请先完成当前文字或路径编辑。');
 const base=groupedPhysicalSchema(doc);
 try{
  validate(doc);
  const checked=clone(doc),page=checked.pages[pi],group=page.groups.find(x=>x.id===g.id);
  checked.groupMaskBase=base;writeGroupedPhysicalSchema(checked,groupMaskSchema);
  groupMaskLabWrite(page,group,source,true);validate(checked);
 }catch{return notice('当前工程不能安全启用路径蒙版；原稿和副本未改动。')}
 change(()=>{doc.groupMaskBase=base;writeGroupedPhysicalSchema(doc,groupMaskSchema);groupMaskLabWrite(p,g,source,true)});
 groupMaskLabFocusOrigin(origin);
 notice('已在此副本启用路径蒙版 · 各屏共用')
}
function groupMaskLabOfferCopy(p,g,source){
 if(drafts.size||editing)return notice('请先应用正在编辑的文字，再启用路径蒙版');
 const job=groupMaskLabFork={owner:doc,page:p,group:g,source,dev,scope,revision:rev,pending:false};
 const name=doc.name.slice(0,42)+' · 蒙版副本';
 const same=()=>groupMaskLabFork===job&&doc===job.owner&&pg()===job.page&&dev===job.dev&&scope===job.scope&&rev===job.revision&&
  currentVirtualGroup()===g&&!drafts.size&&!editing&&groupMaskLabCandidates(g,p).some(o=>o.id===source);
 const text=hasPlateLayout(doc)?'在此页启用普通路径蒙版，保留另一页现有手机图版。两项同存需要新版，旧稿仍保留。':
  doc.time?'组路径蒙版需要新版工程。旧稿仍留在本机项目。':'组路径蒙版需要新版工程。将保留当前编辑，并打开一份独立工程。';
 dialog(dialogHead('启用组路径蒙版')+'<form class="prompt groupMaskLabFork"><p>'+text+'</p><strong>'+esc(name)+'</strong><p role="status" hidden></p><footer>'+
  B('cancel','','取消')+'<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.groupMaskLabFork',modal),submit=$('[type=submit]',form),status=$('[role=status]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(job.pending||groupMaskLabFork!==job)return;
  if(!same()){submit.disabled=true;status.hidden=false;status.textContent='编辑位置已变化。请取消后重新选择。';return}
  const buttons=$$('button',modal);buttons.forEach(b=>b.disabled=true);
  job.pending=true;form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在保存独立的蒙版副本…';
  let before,copy;
  try{
   before=snapshot();before.doc.id=id();before.doc.name=name;before.doc.time=Date.now();delete before.doc.template;
   before.doc.groupMaskBase=groupedPhysicalSchema(before.doc);
   if(hasPlateLayout(before.doc)){
    if(before.doc.plateBase!=='webcraft-study-1'||!groupMaskLabPlatePageWritable(before.doc,before.doc.pages[before.pi]))throw Error(groupMaskLabPlateSeparateNote);
    before.doc.plateBase=groupMaskSchema;
   }else writeGroupedPhysicalSchema(before.doc,groupMaskSchema);
   copy=clone(before.doc);
   const page0=copy.pages[before.pi],group0=page0.groups.find(x=>x.id===g.id);
   groupMaskLabWrite(page0,group0,source,true);
   validate(copy);if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',copy)
  }catch{
   job.pending=false;form.removeAttribute('aria-busy');buttons.forEach(b=>b.disabled=false);
   status.textContent='未能创建副本。原稿没有改动，可以重试或取消。';submit.focus({preventScroll:true});return
  }
  if(!same()){groupMaskLabFork=null;if(modal.open)modal.close();notice('蒙版副本已保存在本机项目，原稿没有改动。');return}
  groupMaskLabFork=null;modal.close();
  // Do not put into the old key, release an old lease, or retag its timer.
  recoverySession=null;doc=copy;beginRecovery(copy);restoreVirtualFocus(g.id);
  clearPointTypeRun();past=[before];future=[];rev=++savedRev;dirty=false;render();
  $('#right [data-a="objMenu"]')?.focus({preventScroll:true});
  notice('已打开蒙版副本。可以保存和下载新版工程。')
 };
}
modal.addEventListener('cancel',e=>{if(groupMaskLabFork?.pending)e.preventDefault()});
modal.addEventListener('close',()=>{if(!modal.open&&!groupMaskLabFork?.pending)groupMaskLabFork=null});

let groupMaskMemberFork=null;
function groupMaskMemberOwner(p,o){
 if(!hasGroupMaskSchema(doc)||!p?.groupMasks?.length||!o)return null;
 const g=pageGroups(p).find(x=>x.members.includes(o.id));
 return g&&p.groupMasks.some(r=>r.groupId===g.id)?g:null
}
function groupMaskMemberApply(target,kind,next,device,local){
 if(kind==='hidden')setLayerVisibility(target,next,device,local);else target.locked=next
}
function groupMaskMemberRequireCopy(o,kind,next,local){
 if(hasGroupMemberStateSchema(doc)||!next)return false;
 const p=pg(),g=groupMaskMemberOwner(p,o);if(!g)return false;
 if(drafts.size||editing||preview||bench||master||partEdit||pathEditing){
  notice('请先完成当前编辑，再修改蒙版组内的图层。');return true
 }
 if(hasGroupShadowSchema(doc)){
  try{
   validate(doc);const trial=clone(doc),target=trial.pages[pi].layers.find(x=>x.id===o.id);
   stampGroupMemberSchema(trial);groupMaskMemberApply(target,kind,next,dev,local);validate(trial)
  }catch{notice('当前工程不能安全修改蒙版成员，原数据未改。');return true}
  change(()=>{stampGroupMemberSchema(doc);groupMaskMemberApply(o,kind,next,dev,local);if(kind==='locked')sel=sel.filter(k=>k!==o.id);master=special=''});
  clipWorkspaceKeepFocus(kind==='locked'?'lock':'hide',o.id);return true
 }
 const owner=doc,key=o.id,device=dev,range=scope,pair=compare,n=rev,name=doc.name.slice(0,40)+' · 蒙版成员副本';
 const job=groupMaskMemberFork={pending:false};
 const same=()=>groupMaskMemberFork===job&&doc===owner&&pg()===p&&dev===device&&scope===range&&compare===pair&&rev===n&&
  groupMaskMemberOwner(p,o)===g&&sceneItems().includes(o)&&!drafts.size&&!editing&&!pathEditing&&!master&&!partEdit;
 const detail=kind==='locked'?'锁定仅影响编辑，所有屏幕的访客画面不变。':local?'只在'+deviceNames[device]+'隐藏此图层，其他屏幕不变。':'隐藏此图层的共用显示，不覆盖其他屏幕已有的独立设置。';
 dialog(dialogHead(kind==='locked'?'锁定蒙版组内图层':'隐藏蒙版组内图层')+'<form class="prompt groupMaskMemberFork"><p>'+detail+
  '这项修改需要新版工程，旧稿保持原样。</p><strong>'+esc(name)+'</strong><p role="status" hidden></p><footer>'+
  B('cancel','','取消')+'<button type="submit" class="primary">在副本中修改</button></footer></form>');
 const form=$('form.groupMaskMemberFork',modal),submit=$('[type=submit]',form),status=$('[role=status]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(!same()||job.pending)return;
  const buttons=Array.from(modal.querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);job.pending=true;
  form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在保存独立的蒙版成员副本…';
  let before,copy;
  try{
   validate(doc);before=snapshot();
   before.doc.id=id();before.doc.name=name;before.doc.time=Date.now();delete before.doc.template;
   stampGroupMemberSchema(before.doc);
   copy=clone(before.doc);const target=copy.pages[before.pi].layers.find(x=>x.id===key);
   groupMaskMemberApply(target,kind,next,device,local);validate(copy);
   if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',copy)
  }catch{
   job.pending=false;form.removeAttribute('aria-busy');buttons.forEach(b=>b.disabled=false);
   status.textContent='未能创建副本。原稿没有改动，可以重试或取消。';submit.focus({preventScroll:true});return
  }
  if(!same()){groupMaskMemberFork=null;if(modal.open)modal.close();notice('新副本已保存在本机，旧稿保持原样。');return}
  groupMaskMemberFork=null;modal.close();recoverySession=null;doc=copy;beginRecovery(copy);
  sel=sel.filter(id=>id!==key);restoreVirtualFocus(before.virtualGroup);
  master=special='';clearPointTypeRun();past=[before];future=[];rev=++savedRev;dirty=false;render();
  $('#left [data-a="'+(kind==='hidden'?'hide:':'lock:')+CSS.escape(key)+'"]')?.focus({preventScroll:true});
  notice('已打开独立的蒙版成员副本，旧稿保持原样。')
 };
 return true
}
modal.addEventListener('cancel',e=>{if(groupMaskMemberFork?.pending)e.preventDefault()});
modal.addEventListener('close',()=>{if(!modal.open&&!groupMaskMemberFork?.pending)groupMaskMemberFork=null});
const groupMaskLabForWorkspace=()=>!!doc&&!bench&&!master&&!partEdit&&!preview&&!editing&&!separateBoards()&&!doc.custom&&
 (!compare||[0,1,2].includes(dev)&&duo.includes(dev)&&!currentColumnTrial());
const groupMaskLabForInspect=()=>!compare&&groupMaskLabForWorkspace();
const compareClipReadOnlySource=o=>compare&&groupMaskLabActiveSource(o);
const compareClipReadOnlyGroup=()=>compare&&!!(currentNestedClipGroup()||groupMaskLabOwnsGroup(currentVirtualGroup()));
const compareClipReadOnlyNote='对照中只读 · 退出对照可修改各屏共用设置。';
const groupMaskLabForWrite=()=>groupMaskLabForInspect()&&scope==='all';
function groupMaskLabFields(o){return [o,...Object.values(o.variants||{})]}
function groupMaskLabEdges(v){
 return [v.clipPathRef?.id,v.hitOwner,v.placement?.id,v.tapMotion?.target,
  ...(Array.isArray(v.visitorToggle?.targets)?v.visitorToggle.targets:[])]
}
function groupMaskLabMemberOkay(o,p,allowCompound=false,allowMemberState=false){
 return groupMaskLabKinds.has(o.kind)&&!o.parent&&!o.part&&!o.style&&!o.local&&!o.own&&o.staticBoard==null&&!deviceOnlyRoot(o,p)&&
 (allowCompound||!hasSvgCompound(o))&&!o.nativePressFill&&!o.contentFrame&&!o.figureSlot&&
 (allowCompound||o.kind!=='image'||!staticSvgImage.is(o.source))&&
 groupMaskLabFields(o).every(v=>(allowMemberState?['hidden','locked'].every(k=>!Object.hasOwn(v,k)||typeof v[k]==='boolean'):!v.hidden&&!v.locked)&&!v.rotation&&v.link==null&&!v.clipPathRef&&!v.motion&&!v.tapMotion&&
 !v.visitorToggle&&!v.maskArea&&(!v.mask||v.mask==='none')&&!v.hitOwner&&!v.placement?.id&&
 (!v.blend||v.blend==='normal')&&(!Array.isArray(v.paints)||v.paints.every(l=>!l.enabled||(!l.mode||l.mode==='normal'))))
}

function groupMaskLabCompoundTemplate(o){
 if(o?.kind!=='image'||!staticSvgImage.is(o.source)||groupMaskLabFields(o).slice(1).some(v=>Object.hasOwn(v,'source')))return null;
 try{
  const model=o.svgCompound||compoundSvgTemplate(o.source);
  if(model?.type!==svgContourSetType||model.paths.length!==1)return null;
  const part=model.paths[0];if(splitSvgContours(part.data.commands).length<2)return null;
  compoundSvgText(model);
  return model
 }catch{return null}
}
function groupMaskLabCompoundProjection(plan,o,d,live){
 if(o.fit!=='contain'||(o.focus??50)!==50||(o.focusY??50)!==50||o.r)return null;
 let template=plan.template, candidate=template;
 // Rendering consumes typed draft geometry, not the colored SVG-image cache.
 if(live&&d===dev&&pathGestureHere(pathGesture)&&pathGesture.id===plan.source.id&&pathGesture.edit.authority==='compound')
  try{
   const draft=patchCompound(plan.source,pathGesture.edit,pathGesture.data);
   compoundSvgText(draft);
   if(!punchedPath(plan.source)||punchGeometry.nested(...splitSvgContours(draft.paths[0].data.commands).map(v=>v.commands)))candidate=draft
  }catch{}
 const shape=candidate.paths[0], fit=compoundEditingBox(o,{authority:'compound',template});
 return {fit,rule:shape.rule,data:shape.data}
}

function groupMaskLabPlan(p,g,source,allowMemberState=hasGroupMemberStateSchema(doc)) {
 if(!g||g.structure||!source||g.members.includes(source.id)||hasPathOverrides(source))return null;
 const template=maskSourceShape(source)?null:groupMaskLabCompoundTemplate(source);
 if(!template&&!maskSourceShape(source)||!groupMaskLabMemberOkay(source,p,!!template))return null;
 if(pageGroups(p).some(a=>a.members.includes(source.id)))return null;
 const set=new Set(g.members);
 if(set.size<2||set.size!==g.members.length)return null;
 const original=p.layers,first=original.findIndex(o=>set.has(o.id)),members=original.slice(first,first+set.size);
 if(first<0||members.length!==set.size||members.some(o=>!set.has(o.id)||!groupMaskLabMemberOkay(o,p,false,allowMemberState)))return null;
 const all=new Set([...set,source.id]);
 if(original.some(o=>all.has(o.parent)||groupMaskLabFields(o).some(v=>groupMaskLabEdges(v).some(k=>all.has(k)))))return null;
 return {g,source,members,set,firstId:members[0].id,template,allowMemberState}
}

function groupMaskLabProjected(plan,p,d,w,live){
 const source=vectorLayer(resolved(plan.source,d,w),d,live);
 const h=heightFor(p,d,w),scene=boardScene(p,d,w),visible=new Set(scene.map(o=>o.id));
 if(!visible.has(source.id)||source.hidden||source.locked||!plan.members.every(o=>{const v=resolved(o,d,w);return visible.has(o.id)&&(plan.allowMemberState||!v.hidden&&!v.locked)&&[v.x,v.y,v.w,v.h].every(Number.isFinite)&&v.w>0&&v.h>0}))return null;
 const paper={x:0,y:0,w,h,rotation:0};
 const outline=plan.template&&groupMaskLabCompoundProjection(plan,source,d,live);
 if(plan.template&&!outline)return null;
 try{
  const commands=outline?splitSvgContours(outline.data.commands).map(pathData=>
   maskCommandsInTarget({...outline.fit,kind:'path',pathData},paper)): [maskCommandsInTarget(source,paper)];
  if(commands.some(c=>!c||c.some(k=>k.values.some(n=>!Number.isFinite(n)||Math.abs(n)>1e7))))return null;
  const paintMembers=plan.allowMemberState?plan.members.filter(o=>!resolved(o,d,w).hidden):plan.members;
   return {...plan,source,d:formalPathTools.string(commands.flat()),rule:outline?.rule||'nonzero',outline,paintMembers,viewWidth:w,viewHeight:h,shadow:groupShadowProjected(p,plan,d,live),inner:groupInnerShadowRecord(p,plan.g.id)}
 }catch{return null}
}

function groupMaskLabCandidates(g,p=pg()){
 if(!groupMaskLabForWrite()||!g||!groupMaskLabPlatePageWritable(doc,p))return [];
 return p.layers.filter(o=>{if(hasPlateLayout(doc)&&o.kind!=='path')return false;const a=groupMaskLabPlan(p,g,o);return !!a&&[0,1,2].every(d=>!!groupMaskLabProjected(a,p,d,width(d),false))})
}

function groupMaskLabInterleaved(g,p){
 if(!g||g.structure||g.members.length<2)return false;
 const set=new Set(g.members),positions=p.layers.map((o,i)=>set.has(o.id)?i:-1).filter(i=>i>=0);
 return positions.length===set.size&&positions.at(-1)-positions[0]+1>set.size&&positions.every(i=>groupMaskLabMemberOkay(p.layers[i],p))
}

function groupMaskLabActiveSource(o,p=pg()){
 if(!o||!doc||bench||!p)return false;if(p.nestedClipGroup?.mask?.sourceId===o.id)return true;
 const r=groupMaskLabRulesFor(p);return !!r&&[...r.values()].some(rule=>rule.source===o.id)
}
function groupMaskLabSourceStateBlocked(o,next){
 if(!next||!groupMaskLabActiveSource(o))return false;
 notice('要看整组，暂时关闭裁切；要隐藏/锁定轮廓，先移除蒙版，保留原组。',4800);
 return true
}
function groupMaskLabStatus(p,g,record) {
 if(!record.active)return '已关闭';
 const plan=groupMaskLabPlan(p,g,p.layers.find(o=>o.id===record.source));
 return plan&&groupMaskLabProjected(plan,p,dev,width(dev),false)?'已启用':'暂未生效'
}

function groupMaskLabMenu(g){
 if(!groupMaskLabForInspect()||!g)return '';
 const p=pg(),existing=groupMaskLabRulesFor(p)?.get(g.id);
 if(!groupMaskLabPlatePageWritable(doc,p))return '<p>'+esc(groupMaskLabPlateSeparateNote)+'</p><hr>';
 if(existing)return menu('groupMaskExperiment','scan','路径蒙版 · 各屏共用',groupMaskLabStatus(p,g,existing))+'<hr>';
 if(!groupMaskLabForWrite())return '';
 if(groupMaskLabInterleaved(g,p))return '<div><button type="button" class="menuAction" disabled>暂不能添加路径蒙版</button><p>组内图层必须相邻。不会重新排列原图层。</p></div><hr>';
 return groupMaskLabCandidates(g,p).length?menu('groupMaskExperiment','scan',hasContourStrokeSchema(doc)?'添加路径蒙版 · 各屏共用':'路径蒙版 · 需新版工程')+'<hr>':''
}
let groupMaskLabChoice=null;
const groupMaskLabMenuAnchor=()=>$('#right [data-a="objMenu"]');
function focusGroupMaskLabPrimary(){
 $('button[data-a="groupMaskExperiment"]',pop)?.focus({preventScroll:true})
}
function groupMaskLabSameChoice(c){
 return !!c&&doc===c.doc&&pg()===c.page&&dev===c.dev&&scope===c.scope&&(currentVirtualGroup()||currentNestedClipGroup())?.id===c.group
}
function groupMaskLabFocusOrigin(c){
 if(groupMaskLabSameChoice(c))groupMaskLabMenuAnchor()?.focus({preventScroll:true})
}
function openGroupMaskLabChoice(row){
 const anchor=groupMaskLabMenuAnchor(),group=currentVirtualGroup();
 if(pointLayerMenu||!anchor||anchor.getClientRects().length===0||!group||!groupMaskLabForInspect()||!pop.contains(row))return false;
 const ar=anchor.getBoundingClientRect(),pr=pop.getBoundingClientRect();
 // Keep the right edge/top of this actual right-rail menu, not the soon
 // detached row. Context menus invoked elsewhere use the same stable rail.
 const fromRail=Math.abs(pr.right-ar.left+8)<3;
 const c={doc,page:pg(),dev,scope,group:group.id,at:fromRail?pr.top-ar.top:0};
 groupMaskLabEdit('groupMaskExperiment',null,anchor,c);
 return true
}
function groupMaskLabPlaceChoice(c){
 const anchor=groupMaskLabMenuAnchor(),body=$('[data-wc-mask-submenu]',pop);
 if(!anchor||anchor.getClientRects().length===0||!body||pop.hidden||!groupMaskLabSameChoice(c))return;
 const r=anchor.getBoundingClientRect(),floor=Math.max(8,Math.ceil($('.stageTop')?.getBoundingClientRect().bottom||0));
 body.style.maxHeight=Math.max(24,innerHeight-floor-24)+'px';
 body.style.overflowY='auto';
 pop.style.left=clamp(r.left-pop.offsetWidth-8,8,Math.max(8,innerWidth-pop.offsetWidth-8))+'px';
 pop.style.top=clamp(r.top+c.at,floor,Math.max(floor,innerHeight-pop.offsetHeight-8))+'px';
}
function groupMaskLabRenderChoice(anchor,html,c){
 if(!c){popup(anchor,html,true);return}
 groupMaskLabChoice=c;
 // A local wrapper owns scrolling; the shared popup remains unchanged.
 popup(anchor,'<div data-wc-mask-submenu>'+html+'<hr>'+menu('labMaskBack','arrow-left','返回')+'</div>',true);
 groupMaskLabPlaceChoice(c);
 $('button:not([disabled])',pop)?.focus({preventScroll:true})
}
function closeGroupMaskLabChoice(){
 if(pop.hidden||!$('[data-wc-mask-submenu]',pop))return false;
 const c=groupMaskLabChoice;groupMaskLabChoice=null;dismiss();groupMaskLabFocusOrigin(c);return true
}
pop.addEventListener('keydown',e=>{
 const body=e.target.closest('[data-wc-mask-submenu]');
 if(!body||e.isComposing||pop.hidden)return;
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeGroupMaskLabChoice();return}
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
 const buttons=$$('button:not([disabled])',body),i=buttons.indexOf(e.target);
 if(i<0||!buttons.length)return;
 e.preventDefault();e.stopPropagation();
 const n=e.key==='Home'?0:e.key==='End'?buttons.length-1:clamp(i+(e.key==='ArrowUp'?-1:1),0,buttons.length-1);
 buttons[n]?.focus()
});
window.addEventListener('resize',()=>{
 const c=groupMaskLabChoice;
 if(c&&!pop.hidden&&$('[data-wc-mask-submenu]',pop))requestAnimationFrame(()=>{if(groupMaskLabChoice===c)groupMaskLabPlaceChoice(c)})
});
function groupMaskLabEdit(a,k,el,c=null){
 if(!groupMaskLabForInspect())return;
 const p=pg(),g=currentVirtualGroup();if(!g)return;
 if(!groupMaskLabPlatePageWritable(doc,p))return notice(groupMaskLabPlateSeparateNote);
 if(a==='groupMaskExperiment'&&!c){
  const anchor=groupMaskLabMenuAnchor();
  if(anchor?.getClientRects().length){el=anchor;c={doc,page:p,dev,scope,group:g.id,at:0}}
 }
 const origin=a==='groupMaskExperiment'?null:groupMaskLabChoice;
 if(origin)groupMaskLabChoice=null;
 const existing=groupMaskLabRulesFor(p)?.get(g.id);
 if(!groupMaskLabForWrite()){
  if(a==='groupMaskExperiment'&&existing)
   groupMaskLabRenderChoice(el,'<h4>路径蒙版 · 各屏共用</h4><p>'+('当前'+groupMaskLabStatus(p,g,existing)+'。')+'请切到「所有屏幕」，再修改、关闭或移除。</p>',c);
  return
 }
 const sources=groupMaskLabCandidates(g,p).filter(o=>o.id!==nestedClipBoundSource(p));

 if(a==='groupMaskExperiment'){
  const options=sources.map(s=>menu('labMaskSet:'+s.id,'pen-tool',itemName(s),s.id===existing?.source?'当前路径':'')).join('');
    const status=existing&&groupMaskLabStatus(p,g,existing);
  const dependent=existing?.active&&p.nestedClipGroup?.mask?.enabled&&p.nestedClipGroup.innerId===g.id&&!!groupInnerShadowRecord(p,g.id);
  const switchable=existing&&!dependent&&(existing.active||sources.some(o=>o.id===existing.source));
  const authored=existing?(dependent?'<p>外层裁切依赖当前内层结果；先暂停外层裁切，才能暂停内层。</p>':(status==='暂未生效'||!switchable)?'<p>当前轮廓暂不符合裁切条件。可重新指定轮廓或移除蒙版，原图层不变。</p>':'')+
   (switchable?menu('labMaskToggle','eye',existing.active?'暂时关闭裁切':'重新启用裁切'):'')+
   menu('labMaskRemove','x','移除蒙版，保留原组')+'<hr>':'';
  if(authored||options)groupMaskLabRenderChoice(el,'<h4>路径蒙版 · 各屏共用</h4>'+authored+options,c);else dismiss();return
 }
 if(a==='labMaskSet'&&sources.some(o=>o.id===k)){
    if(!hasGroupMaskSchema(doc))return hasContourStrokeSchema(doc)?groupMaskLabUseContourCopy(p,g,k,origin):groupMaskLabOfferCopy(p,g,k);
   if(p.groupMasks?.some(x=>x.groupId!==g.id&&x.sourceId===k))return notice('这条轮廓已用于另一个普通组');
   change(()=>groupMaskLabWrite(p,g,k,true));groupMaskLabFocusOrigin(origin);return
 }
 if(a==='labMaskToggle'&&existing&&(existing.active||sources.some(o=>o.id===existing.source))){
  if(existing.active&&p.nestedClipGroup?.mask?.enabled&&p.nestedClipGroup.innerId===g.id&&groupInnerShadowRecord(p,g.id))
   return notice('请先暂停外层裁切，再暂停内层；原组和阴影未改。');
  change(()=>groupMaskLabWrite(p,g,existing.source,!existing.active));groupMaskLabFocusOrigin(origin);return
 }
 if(a==='labMaskRemove'&&existing){
   if(groupInnerShadowRecord(p,g.id))return notice('请先移除裁后内阴影，再移除蒙版；原组不变。',4500);
  if(groupShadowRecord(p,g.id))return notice('请先在组图层样式中移除外阴影，再移除蒙版；原组不变。',4500);
   change(()=>{p.groupMasks=p.groupMasks.filter(r=>r.groupId!==g.id);if(!p.groupMasks.length)delete p.groupMasks});
  groupMaskLabFocusOrigin(origin)
 }
}
function groupMaskLabProjection(p,d,w,live) {
 const r=groupMaskLabRulesFor(p);if(!r?.size)return null;
 // First slice deliberately prevents shared use of one path as layered groups overlap.
 const plans=[],occupied=new Set();
 for(const [gid,v] of r)if(v.active){
  const g=pageGroups(p).find(a=>a.id===gid),s=p.layers.find(a=>a.id===v.source),plan=groupMaskLabPlan(p,g,s);
  const projected=plan&&groupMaskLabProjected(plan,p,d,w,live);
  if(!projected||occupied.has(projected.source.id)||projected.members.some(o=>occupied.has(o.id))){
   if(hasGroupMemberStateSchema(doc)||hasGroupShadowSchema(doc))plans.push({blocked:true,g,source:{id:v.source},set:new Set(g?.members||[]),members:[]});
   continue
  }
  occupied.add(projected.source.id);for(const o of projected.members)occupied.add(o.id);plans.push(projected)
 }
 const outer=nestedClipProjection(p,d,w,live);if(outer)plans.push(outer);
 return plans.length||nestedClipBoundSource(p)?plans:null
}
function groupMaskLabMarkup(plan,content,unit,live) {
 // The clip belongs to the inner composition only. Group-level visual effects
 // later consume this composited result on the outer shell or an edge sibling.
 // A parent composite can include the whole shell without clipping its own glow twice.
 const id='wc-lab-clip-'+(++groupMaskLabSerial);
 const defs='<svg aria-hidden="true" width="0" height="0" style="position:absolute;pointer-events:none"><defs><clipPath id="'+id+'" clipPathUnits="objectBoundingBox"><path clip-rule="'+plan.rule+'" transform="scale(.001)" d="'+esc(plan.d)+'"/></clipPath></defs></svg>';
 const common='position:absolute;inset:0;pointer-events:none;';
 const shadow=groupShadowCSS(plan,unit);
 return '<div class="wcGroupClipComposite" data-wc-group-clip="'+esc(plan.g.id)+'"'+(shadow?' data-wc-group-shadow'+(live?' data-wc-shadow-design':''):'')+' style="'+common+shadow+'">'+
  '<style>.wcGroupClipInk>.object{pointer-events:auto}</style>'+defs+
  groupInnerShadowMarkup(plan,common,'<div class="wcGroupClipInk" data-wc-group-mask-inner style="'+common+'clip-path:url(#'+id+')">'+content+'</div>')+'</div>'
}

function groupMaskLabCompoundGuide(plan){
 const f=plan.outline.fit,a=plan.source;
 const d=expandedContourD(plan.outline.data),position='position:absolute;left:'+f.x+'px;top:'+f.y+'px;width:'+f.w+'px;height:'+f.h+'px;';
 return '<div class="object image maskGuideOnly wcGroupMaskGuide '+(sel.includes(a.id)?'selected':'')+'" data-obj="'+esc(a.id)+'" style="'+position+'"><svg aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none" width="100%" height="100%"><path d="'+esc(d)+'" fill="none" stroke="#c9cfce" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/></svg></div>'
}
function groupMaskLabCompose(scene,plans,draw,unit='px',live=false){
 if(!plans?.length)return scene.map(draw).join('');
 const parent=plans.find(x=>x.child),child=parent&&plans.find(x=>x.g?.id===parent.child);
 const first=new Map(plans.filter(x=>!x.blocked&&x!==child).map(x=>[x.firstId,x])),members=new Set(plans.flatMap(x=>[...x.set]));
 const renderPlan=plan=>{
  // A parent consumes the complete clipped-and-filtered child, never its bare leaves.
  const visible=new Set(plan.paintMembers.map(o=>o.id));
  const paint=plan===parent&&child?
   plan.members.map(o=>o.id===child.firstId&&!child.blocked?groupMaskLabMarkup(child,child.paintMembers.map(draw).join(''),unit,live):child.set.has(o.id)||!visible.has(o.id)?'':draw(o)).join(''):
   plan.paintMembers.map(draw).join('');
  return groupMaskLabMarkup(plan,paint,unit,live)
 };
 return scene.map(o=>first.has(o.id)?renderPlan(first.get(o.id)):members.has(o.id)?'':draw(o)).join('')
}

// The experimental website path is narrower than the editor. Detect unsupported
// plans before returning any files; never fall back to the old uncut flat scene.
function groupMaskLabWebsiteProblem(){
 if(!hasGroupMaskSchema(doc))return '';
 // Each file already resolves and emits only its own page's clip composition.
 for(const p of doc.pages){
  const active=nestedClipRequirements(p),level=nestedClipForPage(p);
  if(active.length>1&&(active.length!==2||!level||!level.r.mask?.enabled||active[0].groupId!==level.inner.id||active[1].groupId!==level.r.id))
   return '「'+p.name+'」每页仅支持一个独立裁切组，或一对内外裁切。请暂停此页其它裁切后重试。';
  for(const r of active){
   const group=pageGroups(p).find(g=>g.id===r.groupId),ids=new Set([r.sourceId,...(r.groupId===level?.r.id?[...level.owned]:group?.members||[])]);
   if(p.layers.some(o=>ids.has(o.id)&&groupMaskLabFields(o).some(v=>v.link!=null)))
    return '「'+p.name+'」组路径蒙版内不能有站内链接。请先移除组内链接，或移除路径蒙版后再导出。';
  }
 }
  for(const p of doc.pages)if(nativePhoneCropPage(p))for(const o of p.layers){
   const rule=nativePhoneRule(o);if(!rule)continue;
   const rows=nativePhoneRows(doc,p,o,rule);
   const reason=rows?nativePhoneSpace(p,o,rows,rule):'手机文字与路径蒙版不能安全分开。';
   if(reason)return '「'+p.name+'」'+reason;
  }
 return ''
}
function groupMaskLabCheckWebsite(){
 const error=groupMaskLabWebsiteProblem();if(error)throw Error('未生成网站 ZIP：'+error)
}
function groupMaskLabWebsiteProjection(p,d,w,scene){
 const required=nestedClipRequirements(p);if(!required?.length)return null;
 if(d>2||w!==width(d))throw Error('未生成网站 ZIP：「'+p.name+'」的组路径蒙版暂不支持混合断点或自定义宽度。请保留工程，改用标准设备版式后重试。');
 const plans=groupMaskLabProjection(p,d,w,false);
 if(required.length!==plans?.length||required.some((r,i)=>{
  const a=plans[i];if(a.blocked||a.g.id!==r.groupId||a.source.id!==r.sourceId)return true;
  const members=scene.filter(o=>a.set.has(o.id));
  return members.length!==a.members.length||members.some((o,j)=>o.id!==a.members[j].id)||
   !scene.some(o=>o.id===r.sourceId)
 }))throw Error('未生成网站 ZIP：「'+p.name+'」的组路径蒙版无法在所有设备保持有效。请检查轮廓与相邻图层。');
 return plans
}
const groupMaskLabWebsiteWhitespace='main.web .wcGroupClipInk>.object{white-space:pre}';
function groupMaskLabArt(p,d,live,lessonButton,recordVisit,w,masks,taps,plans,mirror=false){
 const allMasks=new Map(masks||[]),compound=new Map();
 const blocked=new Set(plans.filter(x=>x.blocked).map(x=>x.source.id));
 for(const plan of plans){if(plan.blocked)continue;if(plan.outline)compound.set(plan.source.id,plan);else allMasks.set(plan.source.id,plan.source);}
 const scene=boardScene(p,d,w),sources=new Set(plans.map(x=>x.source.id));
 const bound=nestedClipBoundSource(p),guide=bound&&scene.find(o=>o.id===bound);
 if(guide){sources.add(bound);allMasks.set(bound,guide)}
 const draw=o=>blocked.has(o.id)||mirror&&sources.has(o.id)?'':compound.has(o.id)?live?groupMaskLabCompoundGuide(compound.get(o.id)):'':object(o,d,live,lessonButton,recordVisit,allMasks,taps,w,d,live&&sources.has(o.id),mirror);
 return groupMaskLabCompose(scene,plans,live?draw:nativePhoneColumnPaint(p,scene,d,draw,'px'),'px',live&&!mirror)
}

