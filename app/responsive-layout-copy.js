'use strict';
// Internal V1 authoring copy: data is source membership and shared rules only.
const v1LayoutProblem='该排版副本不再符合原生图文的范围。原稿没有改动。';
const v1OutputHeld='当前响应排版不能导出网站 ZIP；可以下载可编辑工程副本。';
const v1RuleKeys='allowGutters,frame,gap,image,maxWidth,order,page,threshold';
const v1BranchUuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
function v1ClosedNestedFamily(project,p,frame,r){
 const b=r.textBranch;
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).sort().join(',')!=='frame,returnPage,version'||
    b.version!==1||!v1BranchUuid(b.frame)||!v1BranchUuid(b.returnPage)||!p||!Array.isArray(p.layers)||!frame||
    ![p.id,r.frame,r.image,...r.order].every(v1BranchUuid)||p.id===b.returnPage||
    project.pages.filter(q=>q.id===p.id).length!==1||project.pages.filter(q=>q.id===b.returnPage).length!==1)throw Error(v1LayoutProblem);
 const link=p.layers.find(o=>r.order.includes(o.id)&&Number.isInteger(o.link)&&project.pages[o.link]?.id===b.returnPage);
 if(!link)throw Error('请保留文字框的原站内链接。未更改工程。');
 const family=editorialExistingFamily(p,frame,project);
 if(!family?.ok||family.textFrame.id!==b.frame||family.photo.id!==r.image||
    r.order.some(id=>!family.rows.some(o=>o.kind==='text'&&o.id===id))||
    project.pages.some(q=>q!==p&&q.layers?.some(o=>family.keys.has(o.id))))throw Error(v1LayoutProblem);
 return family;
}
// Width-based image/text can be added without moving an existing local phone rule.
function v1PairAuthorSchema(project,p){
 return project?.schema==='webcraft-study-1'||project?.schema===frameAxisSchema&&
  project.frameAxisBase==='webcraft-study-1'&&!!v1CarriedPhonePages(project,p?.id)
}
function v1ComposedPhoneBase(project){
 return project.layoutV1Base===frameAxisSchema&&project.frameAxisBase==='webcraft-study-1'
}
function v1ValidateLayout(project){
 const marked=hasV1LayoutSchema(project);
 if(Object.hasOwn(project,'layoutV1')!==marked||Object.hasOwn(project,'layoutV1Base')!==marked||
    marked&&(project.layoutV1Base!=='webcraft-study-1'&&!v1ComposedPhoneBase(project)||project.custom||project.template))throw Error(v1LayoutProblem);
 if(!marked||project.layoutV1===null)return;
 const r=project.layoutV1;
 if(!r||Array.isArray(r)||Object.keys(r).filter(k=>k!=='narrowFit'&&k!=='textPages'&&k!=='textBranch').sort().join(',')!==v1RuleKeys||
    Object.hasOwn(r,'narrowFit')&&r.narrowFit!==true||
    Object.hasOwn(r,'textPages')&&(!Array.isArray(r.textPages)||!r.textPages.length||r.textPages.length>=project.pages.length||
      new Set(r.textPages.map(x=>x?.page)).size!==r.textPages.length||r.textPages.some(x=>!v1TextPageDecision(project,x,r.page)))||typeof r.allowGutters!=='boolean'||
    !treeNumber(r.gap,8,80)||!treeNumber(r.threshold,650,1400)||!treeNumber(r.maxWidth,320,3840)||
    [r.frame,r.page,r.image].some(s=>typeof s!=='string')||
    !Array.isArray(r.order)||r.order.length!==3||new Set(r.order).size!==3||r.order.some(s=>typeof s!=='string'))throw Error(v1LayoutProblem);
 const p=project.pages.find(q=>q.id===r.page),frame=p?.layers?.find(q=>q.id===r.frame);
  if(v1ComposedPhoneBase(project)){const carried=v1CarriedPhonePages(project,r.page);
   if(!carried||r.textPages?.some(q=>carried.has(q.page)))throw Error('无法保留已有手机文字画框；原工程没有改动。')
  }
 if(Object.hasOwn(r,'textBranch')){v1ClosedNestedFamily(project,p,frame,r);return}
 const rows=p&&pairLeaves(p,frame,project);
 if(!rows||p.layers.length!==rows.length+1||!rows.some(o=>o.kind==='image'&&o.id===r.image)||
    r.order.some(id=>!rows.some(o=>o.kind==='text'&&o.id===id))||
    p.layers.some(o=>o.editorialPair||o.responsiveColumn||o.responsiveTree))throw Error(v1LayoutProblem)
}
function v1RuleFor(project,p){
 return hasV1LayoutSchema(project)&&project.layoutV1?.page===p?.id?project.layoutV1:null
}
function v1StructureRoot(project,p,o){
 const r=v1RuleFor(project,p);
 return r&&(o.id===r.frame||r.image===o.id||r.textBranch?.frame===o.id||r.order.includes(o.id))?p.layers.find(n=>n.id===r.frame):null
}
function v1AuthoredWidth(project,d){return [project.width,768,390,project.custom||1100][d]}
function v1FrameOrigin(project,frame,d){
 const k=v1AuthoredWidth(project,d)/project.width,v=frame.variants?.[d]||{};
 return {x:Math.max(0,v.x??round(frame.x*k)),y:Math.max(0,v.y??round(frame.y*k))}
}
const v1Pads={inline:16,block:12},v1RightInset=16,v1TextGap=12,v1MinimumLeft=8;
function v1SceneRule(project,p,r,d){
 const frame=p.layers.find(o=>o.id===r.frame),origin=v1FrameOrigin(project,frame,d),geo=v1AuthoredWidth(project,d);
 const fixed=r.allowGutters&&d===2?Math.max(0,...[...r.order,r.image].map(id=>{
  const o=p.layers.find(n=>n.id===id);
  return o?.variants?.[d]?.w??(id===r.image?o?.w:0)
 })):0;
 return {origin,geo,gutter:fixed>0?{required:fixed+v1RightInset+2*v1Pads.inline+v1MinimumLeft,room:fixed+v1RightInset+2*v1Pads.inline}:null}
}
function v1Calculate(project,p,r,d,w,draft){
 const basis=v1SceneRule(project,p,r,d),origin={...basis.origin},g=basis.gutter;
 if(g&&w>=g.required)origin.x=Math.min(origin.x,w-g.room);
 const owner={projectId:project.id,pageId:p.id,revision:project===doc?rev:0};
 return planAuthoringPage(project,p,{owner,viewport:{width:w,height:Math.max(1,project.height)},
  profile:{id:v1Profiles[d],designWidth:basis.geo},draft:{owner,root:'draft-root',sourceFrame:r.frame,...(r.textBranch?{sourceTextFrame:r.textBranch.frame}:{}),narrowFit:r.narrowFit===true,containers:[
   {id:'draft-root',children:['draft-text',r.image],maxWidth:r.maxWidth,origin,rightInset:v1RightInset,
    padding:v1Pads,gap:r.gap,axis:{before:'column',after:'row',at:r.threshold}},
   {id:'draft-text',children:r.order.slice(),axis:'column',gap:v1TextGap}
  ]}},draft)
}
function v1AssertStandardFits(project){
 const r=project.layoutV1;if(!hasV1LayoutSchema(project)||!r)return;
 const p=project.pages.find(q=>q.id===r.page);
 for(const d of [0,1,2]){
  const q=v1Calculate(project,p,r,d,v1AuthoredWidth(project,d));
  if(!q.ok)throw Error(deviceNames[d]+'：'+v1TrialReason({page:p},q))
 }
}
function v1RulesFromTrial(j){
 const m=j.mechanism;
 const route=m.textFrame&&j.owner.pages[j.page.layers.find(o=>m.order.includes(o.id)&&Number.isInteger(o.link))?.link];
 return {frame:j.frame.id,page:j.page.id,gap:m.gap,threshold:m.threshold,maxWidth:m.maxWidth,
  order:m.order.slice(),image:m.image,allowGutters:m.allowGutters,...(m.textFrame?{textBranch:{version:1,frame:m.textFrame,returnPage:route?.id}}:{}),...(m.narrowFit?{narrowFit:true}:{})}
}
function v1CommitInspection(j){
 const r=v1RulesFromTrial(j),p=j.page;
 if(r.textBranch)try{v1ClosedNestedFamily(j.owner,p,j.frame,r)}catch(e){return e.message}
 if(!r.textBranch&&p.layers.some(o=>o.id!==r.frame&&o.id!==r.image&&!r.order.includes(o.id)))return '当前只可为不含框外图层的图文建立试用副本。';
 for(const d of [0,1,2]){
  const q=v1TrialProject(j,d,width(d));
  if(!q.ok)return deviceNames[d]+'：'+v1TrialReason(j,q)
 }
 return ''
}
async function v1EnableLayout(el){
 const j=currentColumnTrial();
 if(!j?.mechanism||columnPending||!el.closest('#right .columnReview')||scope!=='all'||!v1PairAuthorSchema(doc,j.page))return;
 const issue=v1CommitInspection(j);
 if(issue)return notice(issue);
 const keep=()=>currentColumnTrial()===j&&doc===j.owner;
 const before=snapshot(),copy=clone(before.doc);
 copy.id=id();copy.name=doc.name.slice(0,38)+' · 响应排版副本';copy.time=Date.now();delete copy.template;
 copy.layoutV1Base=copy.schema;copy.schema=v1LayoutSchema;copy.layoutV1=v1RulesFromTrial(j);
 columnPending=true;render();
 try{
  validate(copy);if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('WCP size');
  await storage('add',copy)
 }catch{
  columnPending=false;if(keep())render('v1PairEnable');return notice('未能建立副本，旧工程和恢复记录未改。')
 }
 const current=keep();columnPending=false;
 if(!current)return notice('响应排版副本已独立保存，旧工程未改。');
 before.doc=clone(copy);before.doc.layoutV1=null;
 columnPreparation=null;editorialSetup=null;columnEnvelope=null;recoverySession=null;
 doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
 clearPointTypeRun();section='layers';rememberSavedEditorPage(copy.id,copy.layoutV1.page);
 render();notice('已启用响应排版副本，原工程保留。')
}
function v1SavedInspector(o){
 const r=doc&&v1RuleFor(doc,pg());
 if(r?.frame!==o?.id)return '';
 const q=v1Calculate(doc,pg(),r,dev,width());
 return group('内容排列',label('响应排版副本 · 共用顺序')+'<p class="hint">'+esc(q.ok?
  '框内达到 '+r.threshold+' px 并排；不足时上下显示。文字和图片取景仍可编辑。':
  v1TrialReason({page:pg()},q))+'</p>'+(r.textBranch?
  '<label class="inline" data-v1-saved-pair><input type="checkbox" data-a="v1SavedPairFit" data-v1-saved-pair-fit'+(r.narrowFit?' checked':'')+
   (scope==='all'?'':' disabled')+'> 窄时图文随框宽</label><p class="hint">'+
   (scope==='all'?'开：只在放不下时按原比例收图，保留取景和原字号。关：保留原图宽，过窄不出站。':'切到「所有屏幕」才可修改此画框的共用排版。')+'</p>':''))
}
function v1ToggleSavedPairFit(el){
 const r=doc?.layoutV1,o=one(),p=doc&&pg();
 if(!r?.textBranch||r.page!==p?.id||r.frame!==o?.id||!el.matches('#right [data-v1-saved-pair] [data-v1-saved-pair-fit]')||
    scope!=='all'||bench||preview||master||partEdit||currentColumnTrial()||el.checked===!!r.narrowFit)return;
 change(()=>{if(el.checked)r.narrowFit=true;else delete r.narrowFit});
 $('#right [data-v1-saved-pair-fit]')?.focus({preventScroll:true})
}
