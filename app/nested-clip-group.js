'use strict';
const nestedClipKey=k=>typeof k==='string'&&/^[a-z0-9-]{1,80}$/i.test(k)&&!['prototype','constructor'].includes(k);
const nestedClipError='外层组须保留同页相邻的内组与一个普通图层；未改变原图层。';

const nestedClipInnerReason='现有裁后内阴影只能保留在同页的内层裁切组。原组和效果未改。';
const nestedClipOuterMaskInnerReason='须先让内层裁切在各屏有效，才能加外层裁切；原组和阴影未改。';
const nestedClipInnerKeepsMask=(p,edge)=>!edge.mask?.enabled||p.groupMasks?.some(m=>m.groupId===edge.innerId&&m.enabled);
const nestedClipPageIn=project=>hasNestedClipSchema(project)?project.pages.find(p=>p.nestedClipGroup):undefined;
function nestedClipInnerTarget(project,p,id){
 const outer=nestedClipPageIn(project),edge=outer?.nestedClipGroup;
 return !edge||p===outer&&edge.innerId===id&&nestedClipInnerKeepsMask(p,edge);
}
function nestedClipInnerCompatible(project,page,edge){
 return project.pages.every(p=>{
  const rows=p.groupInnerShadows;
  return rows===undefined||Array.isArray(rows)&&(!rows.length||p===page&&nestedClipInnerKeepsMask(p,edge)&&rows.every(a=>a?.groupId===edge.innerId));
 });
}
const nestedClipInnerBound=(p,r)=>p.groupInnerShadows?.some(q=>q.groupId===r.innerId);
const nestedCropHasChildAppearance=project=>hasNestedClipSchema(project)&&project.pages.some(p=>p.nestedClipGroup?.mask&&nestedClipInnerBound(p,p.nestedClipGroup));

// This is a bounded grouping edge, not a scene parent or a second flat owner.
function nestedClipPlan(project,p,r){
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['id','name','innerId','leafId','mask'].includes(k))||
    ![r.id,r.innerId,r.leafId].every(nestedClipKey)||new Set([r.id,r.innerId,r.leafId]).size!==3||
    typeof r.name!=='string'||!r.name.trim()||r.name.length>80||!Array.isArray(p?.layers)||!Array.isArray(p.groups))return null;
 if(p.layers.some(o=>o.id===r.id)||p.groups.some(g=>g.id===r.id)||!nestedClipInnerCompatible(project,p,r))return null;
 const inner=p.groups.find(g=>g.id===r.innerId),direct=p.layers.find(o=>o.id===r.leafId);
 if(!inner||inner.structure||!direct||p.groups.some(g=>g.members.includes(direct.id))||
    !groupMaskLabMemberOkay(direct,p,false,true)||photoLinkOf(direct,p,project))return null;
 const masks=p.groupMasks||[],m=masks.find(x=>x.groupId===inner.id);
 if(!m||masks.length!==1)return null;
 const innerSource=p.layers.find(o=>o.id===m.sourceId);
 if(!groupMaskLabPlan(p,inner,innerSource,hasGroupMemberStateSchema(project))||direct===innerSource)return null;
 const owned=new Set([...inner.members,r.leafId]);
 const members=p.layers.filter(o=>owned.has(o.id)),first=p.layers.indexOf(members[0]);
 if(members.length!==owned.size||first<0||members.some((o,i)=>o!==p.layers[first+i]))return null;
 if(p.layers.some(o=>o.parent===direct.id||groupMaskLabFields(o).some(v=>groupMaskLabEdges(v).includes(direct.id))))return null;
 const level={r,inner,direct,innerSource,owned,members,firstId:members[0].id};
 if(Object.hasOwn(r,'mask')){
  const value=r.mask;
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||
     !nestedClipKey(value.sourceId)||typeof value.enabled!=='boolean')return null;
  level.canvas=nestedClipCanvas(p,level,p.layers.find(o=>o.id===value.sourceId));
  if(!level.canvas)return null
 }
 return level
}

function nestedClipCanvas(p,level,source){
 if(source===level.innerSource||source?.kind!=='path'||!maskSourceShape(source))return null;
 return groupMaskLabPlan(p,{id:level.r.id,name:level.r.name,members:level.members.map(o=>o.id)},source,true)
}
// Pausing the outer clip changes the composite, not ownership of its source.
const nestedClipBoundSource=p=>hasNestedClipSchema(doc)?p?.nestedClipGroup?.mask?.sourceId:null;
function nestedClipProjection(p,d,w,live){
 const r=p.nestedClipGroup;if(!hasNestedClipSchema(doc)||!r?.mask?.enabled)return null;
 // The admitted phone-reading draft changes only its own frame. Validate the
 // exact temporary page in its owner context, never against the old page object.
 const trial=currentColumnTrial(),isReadingDraft=trial?.phoneNative&&trial.owner===doc&&trial.plan.previewPage===p&&
  trial.page.id===p.id&&doc.pages.includes(trial.page);
 const owner=isReadingDraft?{...doc,pages:doc.pages.map(page=>page===trial.page?p:page)}:doc;
 const level=nestedClipPlan(owner,p,r),plan=level?.canvas&&groupMaskLabProjected(level.canvas,p,d,w,live),child=r.innerId;
 if(plan)return {...plan,child};
 const inner=(p.groups||[]).find(g=>g.id===child);
 return {blocked:true,child,g:{id:r.id},source:{id:r.mask.sourceId},set:new Set([...(inner?.members||[]),r.leafId]),members:[]}
}
function nestedClipRequirements(p){
 const records=p.groupMasks?.filter(x=>x.enabled)||[];
 const r=p.nestedClipGroup;if(r?.mask?.enabled)records.push({groupId:r.id,sourceId:r.mask.sourceId});
 return records
}
function validateNestedClipProject(project){
 const marked=hasNestedClipSchema(project);
 if(Object.hasOwn(project,'nestedClipBase')!==marked||marked&&(typeof project.nestedClipBase!=='string'||project.nestedClipBase===nestedClipSchema||
    !hasGroupMaskSchema(project)||project.custom||separateBoards(project))||Object.hasOwn(project.bench||{},'nestedClipGroup'))
  throw Error('外层组需要相容的新版工程。');
 const attached=project.pages.filter(p=>Object.hasOwn(p,'nestedClipGroup'));
 if(attached.length>1||attached.length&&(!marked||!nestedClipPlan(project,attached[0],attached[0].nestedClipGroup)))
  throw Error(nestedClipError)
}
function nestedClipForPage(p=pg()){
 return p?.nestedClipGroup&&hasNestedClipSchema(doc)?nestedClipPlan(doc,p,p.nestedClipGroup):null
}
function currentNestedClipGroup(){
 if(!doc||bench||master||partEdit||preview||groupFocus?.page!==pg().id||groupFocus.selection!==sel)return null;
 const p=pg();
 return p.nestedClipGroup?.id===groupFocus.id?p.nestedClipGroup:null
}
function paintNestedClipSelection(board){
 const selected=currentNestedClipGroup();
 if(!selected||selected.mask?.enabled||pathEditing||editing||board!==$('#board'))return;
 const level=nestedClipForPage();if(!level||level.r!==selected)return;
 const rendered=new Set($$('[data-obj]',board).map(o=>o.dataset.obj));
 const boxes=level.members.filter(o=>rendered.has(o.id)).map(o=>resolved(o)).filter(v=>!v.hidden);
 if(!boxes.length||boxes.some(v=>v.rotation||![v.x,v.y,v.w,v.h].every(Number.isFinite)||v.w<=0||v.h<=0))return;
 const x=Math.min(...boxes.map(v=>v.x)),y=Math.min(...boxes.map(v=>v.y));
 const w=Math.max(...boxes.map(v=>v.x+v.w))-x,h=Math.max(...boxes.map(v=>v.y+v.h))-y;
 const outline=document.createElement('div');outline.className='bbox nestedClipSelectionBounds';
 outline.setAttribute('aria-hidden','true');outline.style.pointerEvents='none';
 placeGroupScaleBox(outline,{x,y,w,h});board.append(outline);
}
function nestedClipSelectionIntent(){
 if(!groupMaskLabForWorkspace()||tool!=='select'||drafts.size||pathEditing||currentVirtualGroup()||currentNestedClipGroup()||sel.length<3)return null;
 const p=pg(),keys=new Set(sel);
 for(const inner of p.groups||[]){
  if(!groupMaskLabOwnsGroup(inner,p)||inner.members.length!==keys.size-1||!inner.members.every(k=>keys.has(k)))continue;
  const leaf=p.layers.find(o=>keys.has(o.id)&&!inner.members.includes(o.id));
  if(!leaf||p.groups.some(g=>g.members.includes(leaf.id))||p.groupMasks.some(m=>m.sourceId===leaf.id))return null;
  const intent={inner,leaf,candidate:null,reason:''};
  const stop=reason=>({...intent,reason});
  if(compare)return stop(compareClipReadOnlyNote);
  if(scope!=='all')return stop('外层组各屏共用。切到「所有屏幕」再创建。');
  if(plateSeparatePathMaskBase(doc))return stop('含手机图版的工程可在另一页使用普通路径蒙版，暂不支持再建外层裁切组。');
  if(doc.pages.some(q=>q.nestedClipGroup))return stop('工程已含一个外层组；这版只支持一处。');
  const paint=p.layers.filter(o=>keys.has(o.id)),start=p.layers.indexOf(paint[0]),end=p.layers.indexOf(paint.at(-1));
  const gap=p.layers.slice(start,end+1).filter(o=>!keys.has(o.id));
  if(gap.length){
   const named=gap.find(o=>!groupMaskLabActiveSource(o,p))||gap[0],n=itemName(named).slice(0,35);
   return stop('「'+n+'」处在两项之间。外层组要求实际图层顺序相邻。若确实要改变叠放，先单选要移动的图层，在左侧「实际图层顺序」拖到相邻，再选这两项。当前未改。');
  }
  const candidate={innerId:inner.id,leafId:leaf.id};
  if(!nestedClipInnerCompatible(doc,p,candidate))return stop(nestedClipInnerReason);
  return nestedClipPlan(doc,p,{id:'nested-clip-probe',name:'外层组',...candidate})?{...intent,candidate}:stop('当前裁切组或直接图层含不能用于外层组的结构。未改变原图层。');
 }return null;
}
function nestedClipSelection(){return nestedClipSelectionIntent()?.candidate||null}
function nestedClipSelectionPanel(intent){
 const title=esc(intent.inner.name),leaf=esc(itemName(intent.leaf)),summary=div('clipRoleContext',
  '<p><strong>内层裁切组：</strong>'+title+' · '+intent.inner.members.length+' 个图层<br><strong>独立图层：</strong>'+leaf+'</p>'+
  (intent.reason?'<p class="hint" role="status">'+esc(intent.reason)+'</p>':
   '<p>保留内层裁切、原图层位置和叠放。</p>'+B('groupRegular','layers','建立外层组','subaction')));
 return group('2 项 · 外层组',summary)
}
function nestedClipTreeFocus(){
 const r=currentNestedClipGroup();
 if(r)$('#left [data-a="selectGroup:'+CSS.escape(r.id)+'"]')?.focus({preventScroll:true})
}
function nestedClipSelect(key,draw=true){
 const p=pg(),g=nestedClipForPage(p);if(g?.r.id!==key)return false;
 if(photoPlacement)clearPhotoPlacement();
 sel=[];master=special='';tool='select';restoreVirtualFocus(key);
 if(draw){render();nestedClipTreeFocus()}return true
}
function nestedClipGroupPanel(r){
 const g=nestedClipForPage();if(!g||g.r!==r)return '';
 const role=g.r.mask?(g.r.mask.enabled?'外层裁切 · 已启用':'外层裁切 · 已关闭'):'未添加外层裁切';
 const members=B('selectGroup:'+g.inner.id,'layers',esc(g.inner.name),'subaction','选择内层裁切组 · '+g.inner.name)+
  B('select:'+g.direct.id,kindIcon[g.direct.kind],esc(itemName(g.direct)),'subaction','选择直接图层 · '+itemName(g.direct));
 return group('包含',div('clipRoleContext',members+'<p>'+role+' · 不移动图层。</p>'+(compare?'<small>'+compareClipReadOnlyNote+'</small>':'')))
}

let nestedClipFork=null;
function makeNestedClipGroup(candidate){
 const owner=doc,p=pg(),d=dev,s=scope,n=rev,list=sel;
 const same=()=>doc===owner&&pg()===p&&dev===d&&scope===s&&rev===n&&sel===list&&
  JSON.stringify(nestedClipSelection())===JSON.stringify(candidate);
 const edge={id:id(),name:'外层组',...candidate};
 const insert=()=>{
  pg().nestedClipGroup=edge;
  expandedGroups.add(edge.id);section='layers';clipWorkspaceView=null;nestedClipSelect(edge.id,false)
 };
 if(hasNestedClipSchema(owner)){
  try{const checked=clone(owner);checked.pages[pi].nestedClipGroup=edge;validate(checked)}
  catch{return notice(nestedClipError)}
  change(insert);nestedClipTreeFocus();return
 }
 return nestedClipOfferCopy({same,edge,write:insert,title:'创建外层组',suffix:'外层组',detail:'外层组需要新版工程。旧稿保持原样，不移动原图层。'})
}
function nestedClipOfferCopy({same,edge,write,title,suffix,detail}){
 const name=doc.name.slice(0,40)+' · '+suffix+'副本',job=nestedClipFork={pending:false};
 dialog(dialogHead(title)+'<form class="prompt nestedClipFork"><p>'+detail+'</p><strong>'+
  esc(name)+'</strong><p role="status" hidden></p><footer>'+B('cancel','','取消')+'<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.nestedClipFork',modal),status=$('[role=status]',form),confirm=$('[type=submit]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(job.pending||nestedClipFork!==job||!same())return;
  const buttons=$$('button',modal);buttons.forEach(b=>b.disabled=true);job.pending=true;
  status.hidden=false;status.textContent='正在保存独立的工程副本…';
  let before,copy;
  try{
   validate(doc);before=snapshot();before.doc.id=id();before.doc.name=name;before.doc.time=Date.now();delete before.doc.template;
   if(!hasNestedClipSchema(before.doc)){before.doc.nestedClipBase=before.doc.schema;before.doc.schema=nestedClipSchema}
   copy=clone(before.doc);copy.pages[pi].nestedClipGroup=edge;validate(copy);
   if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',copy)
  }catch{
   buttons.forEach(b=>b.disabled=false);job.pending=false;status.textContent='未能创建副本。原稿没有改动。';confirm.focus({preventScroll:true});return
  }
  const here=same();nestedClipFork=null;if(modal.open)modal.close();
  if(!here){notice(suffix+'副本已保存，旧稿未改。');return}
  recoverySession=null;doc=copy;beginRecovery(copy);if(write)write();else nestedClipSelect(edge.id,false);
  clearPointTypeRun();past=[before];future=[];rev=++savedRev;dirty=false;render();nestedClipTreeFocus()
 }
}
modal.addEventListener('cancel',e=>{if(nestedClipFork?.pending)e.preventDefault()});
modal.addEventListener('close',()=>{if(!modal.open&&!nestedClipFork?.pending)nestedClipFork=null});

function dissolveNestedClipGroup(){
 const r=currentNestedClipGroup();if(!r)return false;
 if(compare){notice(compareClipReadOnlyNote);return true}
 if(scope!=='all'){notice('外层组各屏共用。请切到「所有屏幕」再解除外层组。');return true}
 if(r.mask){notice('请先移除外层裁切，再解除外层组。内层组保持原样。');return true}
 change(()=>{delete pg().nestedClipGroup;selectVirtualGroup(r.innerId,false)});
 clipWorkspaceFocus();return true
}

function nestedClipInnerReady(p,level){
 if(!nestedClipInnerBound(p,level.r))return true;
 const m=p.groupMasks.find(m=>m.groupId===level.inner.id);
 const plan=m?.enabled&&groupMaskLabPlan(p,level.inner,level.innerSource,hasGroupMemberStateSchema(doc));
 return !!plan&&[0,1,2].every(d=>!!groupMaskLabProjected(plan,p,d,width(d),false))
}
function nestedClipSources(level){
 if(!level||!groupMaskLabForWrite())return [];
 const p=pg();if(!nestedClipInnerReady(p,level))return [];
 return p.layers.filter(o=>{
  const plan=nestedClipCanvas(p,level,o);
  return plan&&[0,1,2].every(d=>groupMaskLabProjected(plan,p,d,width(d),false))
 })
}
function nestedClipMenu(r){
 if(!groupMaskLabForInspect())return '';
 const p=pg(),level=nestedClipForPage();if(!level)return '';
 if(!r.mask&&scope==='all'&&!nestedClipInnerReady(p,level))return '<p>'+esc(nestedClipOuterMaskInnerReason)+'</p><hr>';
 return (r.mask||nestedClipSources(level).length)?menu('nestedClipChoose','scan','外层路径蒙版 · 各屏共用',r.mask?(r.mask.enabled?'已启用':'已关闭'):'')+'<hr>':
  scope==='all'?'<div><button type="button" class="menuAction" disabled>暂无可用的外层轮廓</button><p>请先在同页画一条独立闭合路径，不移动原组。</p></div><hr>':''
}
function nestedClipChoice(a,k,el){
 const r=currentNestedClipGroup(),level=nestedClipForPage(),p=pg();
 if(!r||!level||!groupMaskLabForInspect())return;
 const anchor=groupMaskLabMenuAnchor();if(!anchor?.getClientRects().length)return;
 const c={doc,page:p,dev,scope,group:r.id,at:0};
 if(a==='nestedClipChoose'){
  const prev=r.mask,title='<h4>外层路径蒙版 · 各屏共用</h4>';
  if(!groupMaskLabForWrite())return groupMaskLabRenderChoice(anchor,title+'<p>请切到「所有屏幕」修改外层裁切。</p>',c);
  const rows=nestedClipSources(level).map(o=>menu('nestedClipSet:'+o.id,'pen-tool',itemName(o),o.id===prev?.sourceId?'当前路径':'')).join('');
  const manage=prev?menu('nestedClipToggle','eye',prev.enabled?'暂时关闭外层裁切':'重新启用外层裁切')+
   menu('nestedClipRemove','x','移除外层裁切，保留两组')+'<hr>':'';
  const note=nestedClipInnerBound(p,r)?'<p>外层轮廓裁切内组的完整结果（含内外阴影）及独立图层。内组与原图层保持可编辑。</p>':'';
  return groupMaskLabRenderChoice(anchor,title+note+manage+rows,c)
 }
 if(!groupMaskLabForWrite()||pathEditing||editing||drafts.size)return;
 const next=a==='nestedClipRemove'?null:a==='nestedClipToggle'&&r.mask?{...r.mask,enabled:!r.mask.enabled}:
  a==='nestedClipSet'&&nestedClipSources(level).some(x=>x.id===k)?{sourceId:k,enabled:true}:undefined;
 if(next===undefined||JSON.stringify(next)===JSON.stringify(r.mask))return;
 if(next?.enabled&&!nestedClipSources(level).some(q=>q.id===next.sourceId))return notice(nestedClipInnerReady(p,level)?'外层轮廓不再适用，内层裁切与阴影未改变。':nestedClipOuterMaskInnerReason);
 if(next?.enabled&&!r.mask&&nestedClipInnerBound(p,r)){
  const edge={...r,mask:next},n=rev;
  const same=()=>groupMaskLabSameChoice(c)&&rev===n&&pg().nestedClipGroup===r&&nestedClipSources(nestedClipForPage()).some(o=>o.id===next.sourceId);
  groupMaskLabChoice=null;dismiss();return nestedClipOfferCopy({same,edge,title:'启用外层裁切',suffix:'外层裁切',
   detail:'外层轮廓裁切内组的完整结果（含内外阴影）及独立图层。需要支持此组合的新版；旧稿保留，不移动任何原图层。'})
 }
 const old=groupMaskLabChoice;groupMaskLabChoice=null;
 change(()=>{if(next)r.mask=next;else delete r.mask});
 groupMaskLabFocusOrigin(old||c)
}