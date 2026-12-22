'use strict';
// One rule per real container. Its parent supplies the available width and
// position; this rule does not choose roles or reorder physical children.
const responsiveColumnDevices=[0,1,2],columnField='responsiveColumn';
const columnRuleValid=c=>isOrderedSectionRule(c)||!!c&&Object.keys(c).length===4&&c.axis==='column'&&typeof c.enabled==='boolean'&&
 Number.isFinite(c.maxWidth)&&c.maxWidth>=120&&c.maxWidth<=2400&&Number.isFinite(c.gap)&&c.gap>=0&&c.gap<=120;
let columnEnvelope=null,columnPreparation=null,columnPending=false;
function rememberColumnEnvelope(page,frame){columnEnvelope={owner:doc,page,frame,witness:JSON.stringify(frame)}}
function validateResponsiveColumnVersion(project){
 const has=hasResponsiveColumnSchema(project);
 if(Object.hasOwn(project,'responsiveColumnBase')!==has||(has&&typeof project.responsiveColumnBase!=='string'))throw Error('随排版需要相容的新版工程。');
 if(project.bench?.layers?.some(o=>Object.hasOwn(o,columnField)))throw Error('样式画板不能保存随排版规则。');
 for(const page of project.pages)for(const o of Array.isArray(page.layers)?page.layers:[]){
  if(Object.values(o.variants||{}).some(q=>q&&Object.hasOwn(q,columnField)))throw Error('随排版规则不能写在设备覆盖中。');
  if(Object.hasOwn(o,columnField)&&(!has||o.parent||o.part||o.kind!=='frame'||!o.contentFrame||!columnRuleValid(o[columnField])))throw Error('随排版规则必须属于有效的普通根内容框。');
  if(plateSeparateOrderedBase(project)&&Object.hasOwn(o,columnField)&&(!isOrderedSectionRule(o[columnField])||o[columnField].overlay||o[columnField].blocks||page.id===project.plateLayout.page))
   throw Error('两态手机图版只可与另一页的普通图文段落并用；不在图版页叠加，亦不启用装饰或嵌套排版。');
  if(isOrderedSectionRule(o[columnField]))validateOrderedSection(project,page,o,o[columnField])
 }
}
function columnChildren(p,f){return p.layers.filter(o=>o.parent===f.id)}
function columnSimple(p,o,v){
 return !o.part&&!o.style&&!o.own&&!o.local&&!o.role&&!o.ratio&&!o.locked&&o.staticBoard==null&&!v.hidden&&!v.rotation&&!v.clipPathRef&&
  !v.tapMotion&&!v.visitorToggle&&!v.motion&&(!v.mask||v.mask==='none')&&!v.maskArea&&!p.layers.some(n=>n.parent===o.id)&&
  (v.kind==='image'?plainFramePhoto(v)&&v.link==null:v.kind==='text'&&plainFrameLink(v,p)&&!!v.text?.trim())
}
function responsiveColumnFrame(p,o,v,d,w){
 const config=o[columnField];if(!config?.enabled||!columnRuleValid(config)||isOrderedSectionRule(config)||o.parent||o.part||o.kind!=='frame'||d>2)return null;
 const rows=columnChildren(p,o);if(rows.length<2||rows.length>12||rows.some(n=>!columnSimple(p,n,rawResolved(n,d))))return null;
 const outer=Math.min(config.maxWidth,w-v.x-16),padding=frameFlowPadding(outer),room=outer-2*padding;
 if(!Number.isFinite(room)||room<80||rows.some(n=>{const a=n.variants?.[d];return Number.isFinite(a?.w)&&a.w>room+.05}))return null;
 const local=o.variants?.[d]?.stackGap;
 return {...v,w:outer,flow:true,frameAxis:'column',stackGap:validStackGap(local)?local:config.gap,responsiveLayout:config};
}
function responsiveColumnItem(o,v,d,available){
 const q=o.variants?.[d]||{},base=rawResolved({...o,variants:undefined},0);
 if(v.kind==='image'){
  const w=q.w??Math.min(available,base.w),h=q.h??round(base.h*w/base.w);
  return {...v,w,h}
 }
 const size=q.size??base.size,lh=q.lh??(Object.hasOwn(q,'size')?round(base.lh*size/base.size):base.lh);
 const ink=pointGeometry({...v,size,lh,pointFit:true,paragraph:false});
 const width=q.w??available,paragraph=v.paragraph===true||ink.w>width,
  w=paragraph?width:q.w??ink.w;
 const h=q.h??(paragraph?lh:ink.h);
 return {...v,size,lh,w,h,paragraph};
}
function columnSnapshot(p,d){
 composePage(p,d);return new Map(p.layers.map(n=>{const x=resolved(n,d);return [n.id,x]}))
}
function columnIntersects(a,b){
 return !a.hidden&&!b.hidden&&a.x+a.w>b.x+.05&&b.x+b.w>a.x+.05&&a.y+a.h>b.y+.05&&b.y+b.h>a.y+.05
}
function responsiveColumnPlan(p,frame,cfg,initial){
 const rows=columnChildren(p,frame),ids=rows.map(o=>o.id),inside=new Set([frame.id,...ids]);
 const initialText='先让各屏的对象处于同一列、从上到下次序一致；自由位置未改。';
 if(rows.length<2||rows.length>4||new Set(ids).size!==rows.length)return {reason:'只支持同一框内的 2–4 个普通文字或 PNG。'};
 const old=clone(p),next=clone(p),sf=next.layers.find(o=>o.id===frame.id);sf[columnField]=cfg;
 const moves=[];
 for(const d of responsiveColumnDevices){
  const before=columnSnapshot(old,d),after=columnSnapshot(next,d),layout=after.get(frame.id);
  if(!responsiveColumnFrame(next,sf,rawResolved(sf,d),d,width(d))||!layout||layout.x<0||layout.y<0||layout.x+layout.w>width(d)+.05)
   return {reason:deviceNames[d]+'留不下现有原生文字、图片或本端宽度。自由位置未改。'};
  const prior=ids.map(k=>before.get(k)),following=ids.map(k=>after.get(k));
  if(initial&&(prior.some((q,i)=>i&&q.y<prior[i-1].y+prior[i-1].h-.05)||
   Math.max(...prior.map(q=>q.x))-Math.min(...prior.map(q=>q.x))>9))return {reason:initialText};
  if(next.layers.filter(n=>!inside.has(n.id)).some(n=>{const a=before.get(n.id),b=after.get(n.id);
   return ['x','y','w','h','link','hitOwner'].some(k=>a[k]!==b[k])||following.some(x=>columnIntersects(b,x));
  }))return {reason:'会碰到框外对象。原来的布局未改。'};
  moves.push({d,items:rows.filter((n,i)=>['x','y','w','h','size','lh'].some(k=>following[i][k]!==prior[i][k])).map(n=>itemName(n)),w:layout.w});
 }
 return {moves,items:rows.map(itemName),previewPage:next};
}
function freshColumnFrame(o){
 const e=columnEnvelope;return !!(o&&e?.owner===doc&&e.page===pg()&&e.frame===o&&e.witness===JSON.stringify(o)&&
  !o.parent&&!o.part&&!o.style&&!o.locked&&!bench&&!master&&!partEdit&&!preview&&!editing&&!separateBoards()&&!doc.custom&&sel.length===1&&
  doc.schema==='webcraft-study-1'&&dev<=2&&!drafts.size);
}
function prepareResponsiveColumn(){
 const frame=one();if(scope!=='all'||!freshColumnFrame(frame))return;
 const cfg={axis:'column',enabled:true,maxWidth:Math.min(2400,Math.max(120,round(frame.w))),gap:18};
 const plan=responsiveColumnPlan(pg(),frame,cfg,true);
 columnPreparation={owner:doc,page:pg(),frame,rev,device:dev,cfg,plan,
  view:{device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
 render();$('#right [data-a="columnCancel"]')?.focus({preventScroll:true});
}
function cancelResponsiveColumn(){if(columnPending)return;const setup=doc&&currentColumnPreparation(one()),j=currentColumnTrial()??(setup?.ordered?.saved?setup:null);columnPreparation=null;render();if(j?.ordered?.saved)return focusSavedOrderedSection(j,'orderedSectionPrepare');$(j?.gallery?'#right [data-gallery-slot],#right [data-tree-portfolio-order]':j?.phoneNative?'#right [data-a="flow:stack"]':j?.ordered?'#right [data-a="orderedSectionPrepare"]':j?.mechanism?'#right [data-a="pairPrepare"]':'#right :is([data-a="columnPrepare"],[data-a="treePrepare"])')?.focus({preventScroll:true})}
const currentColumnPreparation=o=>columnPreparation?.owner===doc&&columnPreparation.page===pg()&&columnPreparation.frame===o&&
 columnPreparation.rev===rev&&columnPreparation.device===dev&&(columnPreparation.phoneNative?scope==='device'&&dev===2:scope==='all')?columnPreparation:null;
// Preview owns only cloned projection and private viewing cameras. Assigning the
// candidate field here never touches the open/saved document or its recovery lease.
function currentColumnTrial(){
 const j=doc&&columnPreparation&&currentColumnPreparation(one());
 return j?.plan.previewPage&&!preview&&!bench&&!master&&!partEdit?j:null
}
function columnTrialDeviceControls(j){
 return div('segments columnTrialViews',responsiveColumnDevices.map(d=>
  B('columnPreviewDevice:'+d,devices[d],'','icon '+(j.view.device===d?'on':''),'查看'+deviceNames[d],
   'aria-label="查看'+deviceNames[d]+'" aria-pressed="'+(j.view.device===d)+'"')).join(''));
}
const columnTrialMayNarrow=j=>!!((j?.assembly?.sideWindows||j?.mechanism||j?.mixed||j?.ordered||j?.gallery||j?.phoneNative?.vector)&&(j.view.pair||[j.view.device]).includes(2));
const columnTrialNarrowActive=(j,d)=>d===2&&j?.view.narrowPhone===true&&columnTrialMayNarrow(j);
const columnTrialWidth=(j,d)=>columnTrialNarrowActive(j,d)?320:width(d);
const columnTrialCameraKey=(j,d)=>columnTrialWidth(j,d)===width(d)?d:d+':narrow';
function columnTrialCheckControl(j){
 return columnTrialMayNarrow(j)?B('columnPreviewNarrow','','检查 320 px','quiet'+(j.view.narrowPhone?' on':''),'检查 320 px，不改变编辑画板','aria-pressed="'+(j.view.narrowPhone===true)+'"'):'';
}
function columnTrialStage(){
 const j=currentColumnTrial();
 return '<div class="stageTop columnTrialHeader"><span class="columnPreviewStatus" role="status">正在预览 · 工程未修改</span>'+((j.mechanism||j.mixed)?'<span class="hint v1PaperLabel" data-v1-paper-label></span>':'')+'<div class="grow"></div><span class="columnPreviewWidth" data-column-current-width aria-live="polite"></span><span data-column-width-check>'+columnTrialCheckControl(j)+'</span>'+
  ico('columnPreviewZoom:out','minus','缩小预览')+B('columnPreviewZoom:fit','','100%','zoom columnTrialZoom','重置预览缩放')+ico('columnPreviewZoom:in','plus','放大预览')+
  '</div><div class="well columnTrialView" id="well"><div id="board" class="webPaper" inert></div><div id="other" class="webPaper" inert hidden></div><div id="viewNames"></div></div>';
}
function columnTrialCamera(j,d){
 const c=j.view.cameras,key=columnTrialCameraKey(j,d);
 if(!c.has(key))c.set(key,key===d?{...(cameras.get(cameraKey(d))||{z:1,x:0,y:0})}:{z:1,x:0,y:0});
 return c.get(key)
}
function columnTrialSingle(j,d){
 const s=j.view.singles,key=columnTrialCameraKey(j,d),standard=key===d&&d===j.device;
 if(!s.has(key))s.set(key,{page:j.plan.previewPage,device:d,pan:standard?pan.slice():[0,0],zoom:standard?zoom:0});
 return s.get(key)
}
function columnTrialPaper(host,p,d,mirror,w=width(d)){
 if(host.dataset.vectorPhoneTrial){delete host.dataset.vectorPhoneTrial;host.style.containerType=''}
 if(d===2&&currentColumnTrial()?.phoneNative?.vector){
  const site=pageArt(p,d,false,'',true,w);
  if(w!==width(d)){host.dataset.vectorPhoneTrial='scaled';host.style.containerType='inline-size';host.innerHTML=responsiveUnits(site,d,'cqw')}
  else host.innerHTML=site;
  return
 }
 const windowPlan=treeSideOnPage(p);
 if(windowPlan){composePage(p,d,undefined,w);host.innerHTML=responsiveTreeVisitorArt(p,windowPlan,d,w,false);return}
 const html=pageArt(p,d,true);
 host.innerHTML=mirror?html.replaceAll('data-obj=','data-mirror='):html
}
function paintColumnTrial(j){
 const well=$('#well'),board=$('#board'),p=j.plan.previewPage,d=j.view.device;if(!well||!board)return;
 if(j.view.pair){
  for(const side of j.view.pair)composePage(p,side,undefined,columnTrialWidth(j,side));
  paintPair(well,board,null,-1,j)
 }else{
  const w=columnTrialWidth(j,d);composePage(p,d,undefined,w);
  j.view.scale=pageCamera(well,board,w,j.mechanism?v1TrialPageHeight(j,d,w):j.mixed?mixedTrialPageHeight(j,d,w):j.ordered?orderedSectionHeight(j,d,w):j.gallery&&d===2?Math.max(heightFor(p,d,w),treeSideTargetHeight(j.review,w)):heightFor(p,d,w),columnTrialSingle(j,d));
  if(j.gallery)treePaintGalleryTrial(board,j,d,w);else if(j.mechanism)v1TrialRender(board,j,d,w,false);else if(j.mixed)mixedTrialPaint(board,j,d,w,false);else if(j.ordered)orderedSectionPaint(board,j,d,w,false);else columnTrialPaper(board,p,d,false,w)
 }
 const widthLabel=$('[data-column-current-width]'),check=$('[data-column-width-check]');
 const widthText=j.view.pair?'':(columnTrialNarrowActive(j,d)?'窄屏检查':'试排')+' · '+deviceNames[d]+' '+columnTrialWidth(j,d)+' px';
 if(widthLabel&&widthLabel.textContent!==widthText)widthLabel.textContent=widthText;
 // Device switches can repaint without regenerating the trial header.
 if(check&&!!check.firstElementChild!==columnTrialMayNarrow(j))check.innerHTML=columnTrialCheckControl(j);
 const zoomLabel=$('.columnTrialZoom');if(zoomLabel)zoomLabel.textContent=Math.round(j.view.scale*100)+'%';
 if(j.mechanism)v1TrialInspector(j);else if(j.mixed)mixedTrialInspector(j);else if(j.ordered)orderedSectionInspector(j);else if(j.tree&&j.setup&&j.assembly?.nav?.length===3)treeTrialNavReadability(j)
}
function columnTrialInert(){
 for(const panel of $$('.editor > .top .projectbar,.editor > .top .actions'))panel.inert=true;
 for(const el of $$('#left button,#left select,#left input,#left a,#left [tabindex]'))
  if(!columnTrialAllowed(el))el.inert=true
}
function columnTrialAllowed(el){
 const a=el?.dataset.a||'',right=el?.closest('#right');
 return Boolean(el?.isConnected&&(right&&(['columnCancel','columnEnable','v1PairEnable'].includes(a)||a==='v1TextPageEnable'&&!!currentColumnTrial()?.v1TextPage||['galleryApply','galleryBack'].includes(a)&&!!currentColumnTrial()?.gallery||['nativePhoneOrderApply','nativePhoneOrderBack'].includes(a)&&!!currentColumnTrial()?.phoneNative||['orderedSectionEdit','orderedSectionEnable'].includes(a)&&!!currentColumnTrial()?.ordered&&el.closest('.columnReview')||a==='mixedTrialVisit'&&!!currentColumnTrial()?.mixed&&el.closest('.columnReview')||(a==='v1TrialWidth'&&el.matches('input[data-v1-width]')||a==='v1TrialNarrowFit'&&el.matches('input[data-v1-narrow-fit]'))&&currentColumnTrial()?.mechanism||a==='pairEdit'&&currentColumnTrial()?.editorial&&el.closest('.columnReview')||a==='treePreviewEdit'&&currentColumnTrial()?.tree&&el.closest('.columnReview'))||
   el.closest('.columnTrialHeader')&&(/^columnPreviewZoom:(?:fit|out|in)$/.test(a)||a==='columnPreviewNarrow'&&columnTrialMayNarrow(currentColumnTrial()))||
   el.closest('.top .columnTrialViews')&&/^columnPreviewDevice:[012]$/.test(a)||
   el.closest('#left')&&/^page:\d+$/.test(a)));
}
function columnTrialClick(el){
 const j=currentColumnTrial();if(!j)return false;
 if(columnPending||!columnTrialAllowed(el))return true;
 const [a,k]=el.dataset.a.split(':');
 if(a==='page'){columnPreparation=null;return false}
 if(a==='columnCancel'||a==='columnEnable'||a==='v1PairEnable'||a==='v1TextPageEnable'||a==='treePreviewEdit'||a==='pairEdit'||a==='mixedTrialVisit'||a==='nativePhoneOrderApply'||a==='nativePhoneOrderBack'||a==='galleryApply'||a==='galleryBack'||(a==='orderedSectionEdit'||a==='orderedSectionEnable'))return false;
 if(a==='v1TrialWidth'||a==='v1TrialNarrowFit')return true;
 if(a==='columnPreviewNarrow'&&columnTrialMayNarrow(j)){
  j.view.narrowPhone=!j.view.narrowPhone;render();$('.columnTrialHeader [data-a="columnPreviewNarrow"]')?.focus({preventScroll:true});return true
 }
 if(a==='columnPreviewDevice'){
  const next=+k,prior=j.view.device,pair=j.view.pair;
  if(!responsiveColumnDevices.includes(next)||next===prior)return true;
  if(pair&&!pair.includes(next))pair[pair.indexOf(prior)]=next;
  j.view.device=next;
  for(const b of $$('.columnTrialViews button')){
   const active=b===el;b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active))
  }
  if(j.assembly?.sideWindows||j.ordered)render('columnPreviewDevice:'+k);
  else paintColumnTrial(j);
  return true
 }
 if(k==='fit'){
  j.view.cameras.clear();j.view.singles.clear();
  for(const d of (j.view.pair||[j.view.device])){
   j.view.cameras.set(d,{z:1,x:0,y:0});Object.assign(columnTrialSingle(j,d),{pan:[0,0],zoom:0})
  }
  paintColumnTrial(j)
 }else columnTrialZoom(j,j.view.device,k==='in'?1.2:1/1.2);
 return true
}
function columnTrialZoom(j,d,factor,e){
 if(j.view.pair)return pairedZoom(d,factor,e,columnTrialCamera(j,d));
 const c=columnTrialSingle(j,d);c.zoom=clamp(j.view.scale*factor,.08,5);paintColumnTrial(j)
}
// Only views and the explicit confirmation reach the workbench while a trial
// is visible. Canvas authoring (pointer, keyboard, clipboard and drop) stays off.
function columnTrialStop(e){e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()}
window.addEventListener('pointerdown',e=>{if(currentColumnTrial()&&!columnTrialAllowed(e.target.closest('[data-a]')))columnTrialStop(e)},true);
for(const name of ['dblclick','contextmenu','dragstart','dragover','drop','paste','cut','beforeinput'])
 window.addEventListener(name,e=>{if(currentColumnTrial())columnTrialStop(e)},true);
window.addEventListener('keydown',e=>{
 if(!currentColumnTrial())return;
 if(e.key==='Tab'){e.stopImmediatePropagation();return}
 if(currentColumnTrial()?.mechanism&&e.target.matches?.('#right input[data-v1-width]')&&/^(?:Arrow(?:Left|Right|Up|Down)|Home|End|PageUp|PageDown)$/.test(e.key)){e.stopImmediatePropagation();return}
 if(['Enter',' '].includes(e.key)&&columnTrialAllowed(e.target.closest('[data-a]'))){e.stopImmediatePropagation();return}
 columnTrialStop(e);if(e.key==='Escape'&&!e.isComposing)cancelResponsiveColumn()
},true);
window.addEventListener('wheel',e=>{
 const j=currentColumnTrial(),well=e.target.closest('#well');if(!j||!well)return;
 columnTrialStop(e);
 const pair=j.view.pair,d=pair?pair[e.clientX-well.getBoundingClientRect().left<well.clientWidth/2?0:1]:j.view.device;
 if(e.ctrlKey||e.metaKey)return columnTrialZoom(j,d,Math.exp(-e.deltaY*.002),e);
 if(pair){const c=columnTrialCamera(j,d);c.x-=e.deltaX;c.y-=e.deltaY}
 else{const c=columnTrialSingle(j,d);c.pan[0]-=e.deltaX;c.pan[1]+=e.deltaY}
 paintColumnTrial(j)
},{capture:true,passive:false});

function phoneOnlyTextFrameChoice(o){
 if(dev!==2||compare||!frameAxisTarget(o))return false;
 const page=pg(),picture=page.layers.find(n=>n.kind==='image'&&!n.parent);
 return !!(picture&&editorialSelectedBranches(page,[o,picture])?.ok)
}
function responsiveColumnPanel(o){
 if(!o)return '';const ordered=orderedSectionPanel(o);if(ordered)return ordered;const c=o[columnField],isFresh=freshColumnFrame(o);if(!c&&!isFresh)return '';
 if(!c){
  const j=currentColumnPreparation(o);
  // Show the existing local axis controls instead of the common trial panel for this exact text-frame alternate.
  if(scope==='device'&&phoneOnlyTextFrameChoice(o))return '';
  if(scope!=='all')return group('内容排列',label('自由 · 保留原位置')+'<p class="hint">切到「所有屏幕」可查看随排版变化。</p>');
  if(!j)return group('内容排列',label('自由 · 保留原位置')+B('columnPrepare','layout-template','查看随排版变化','subaction'));
  if(j.plan.reason){
   const page=pg(),other=freshColumnFrame(o)&&!j.tree&&!j.editorial&&pairLeaves(page,o);
   let pairHint='',phoneHint='';
   if(!other&&j.plan.reason==='会碰到框外对象。原来的布局未改。'&&!j.tree&&!j.editorial&&page.layers.length===5&&tool==='select'&&!editing&&!pathEditing){
    const picture=page.layers.find(n=>n.kind==='image'&&!n.parent),nodes=[o,picture],pair=picture&&editorialSelectedBranches(page,nodes);
    if(pair?.ok&&planSelectionFrame({page,nodes,set:new Set(nodes.map(n=>n.id)),branchKeys:pair.keys})){
     pairHint='各屏图文一起排：保留这个文字框，关闭后按住 Shift 加选'+v1SiteLabel(picture)+'，再用「… → 用选区建立画框」。';
     if(phoneOnlyTextFrameChoice(o))phoneHint='只想改手机：关闭后切到「仅手机」，在这个文字框选「垂直排布」。桌面不变。';
    }
   }
   return group('内容排列',label('自由 · 保留原位置')+'<p class="hint" role="status">'+esc(j.plan.reason)+'</p>'+
    (phoneHint?'<p class="hint">'+esc(phoneHint)+'</p>':'')+(pairHint?'<p class="hint">'+esc(pairHint)+'</p>':'')+
    (other?div('editorialChoiceSet',B('pairPrepare','layout-template','改试图文排版','subaction')+
     B('columnCancel','','关闭','quiet')):B('columnCancel','','关闭','quiet')));
  }
  const lists=new Map();
  for(const x of j.plan.moves){const k=JSON.stringify(x.items),entry=lists.get(k)||{screens:[],items:x.items};entry.screens.push(deviceNames[x.d]);lists.set(k,entry)}
  const changes=[...lists.values()].map(x=>'<small>'+x.screens.join('、')+'：'+esc(x.items.length===j.plan.items.length?'这 '+x.items.length+' 项会重新排列':x.items.length?x.items.map(s=>s.slice(0,11)).join('、')+'会重新排列':'位置与尺寸保持')+'</small>').join('');
  const sequence=j.plan.items.map(s=>s.length>11?s.slice(0,11)+'…':s).join(' → ');
  return group('内容排列',div('columnReview','<strong>随排版 · 从上到下</strong><small>'+esc(sequence)+'</small>'+changes+
   '<p class="hint">保留手机字级、图框尺寸与取景。旧工程不覆盖。</p>')+
   div('taskLine',B('columnCancel','','取消','quiet','',''+(columnPending?'disabled':''))+B('columnEnable','file-plus','在副本中启用','primary','',''+(columnPending?'disabled':''))));
 }
 const detail=c.enabled?'随排版：内容从上到下，旧坐标仍保留。':'自由：恢复原来的位置。';
 const ok=!c.enabled||!!responsiveColumnFrame(pg(),o,rawResolved(o),dev,width());
 const input=(key,text)=>'<label class="field"><span>'+text+'</span><input inputmode="decimal" data-responsive-column="'+key+'" value="'+c[key]+'" aria-label="'+text+'"'+(scope!=='all'||!c.enabled?' disabled':'')+'><em>px</em></label>';
 const locked=scope!=='all'?'disabled':'';
 return group('内容排列',div('segments fxTarget',B('columnMode:free','','自由',!c.enabled?'on':'','',locked)+B('columnMode:follow','','随排版',c.enabled?'on':'','',locked))+
  (c.enabled?pair(input('maxWidth','共用最大宽'),input('gap','共用间距')):'')+'<p class="hint">'+esc(!ok?'当前内容超出可排范围，暂按自由显示，处理后再导出。':locked?'先切到「所有屏幕」再改共用排列。本端文字和取景可继续单独编辑。':detail)+'</p>');
}
async function enableResponsiveColumn(){
 const frame=one(),job=currentColumnPreparation(frame);
 if(columnPending||!job||job.mechanism||job.plan.reason||!(job.tree?canReviewResponsiveTree(frame):freshColumnFrame(frame)))return;
 if((job.editorial?pairPlan(job.page,frame,job.config):job.tree?responsiveTreePlan(job.page,frame,job.cfg,true,job.assembly):responsiveColumnPlan(job.page,frame,job.cfg,true)).reason)return;
 const here=()=>currentColumnPreparation(frame)===job&&one()===frame;
 columnPending=true;render();let before,copy;
 try{
  before=snapshot();before.doc.id=id();before.doc.name=doc.name.slice(0,38)+' · 随排版副本';before.doc.time=Date.now();delete before.doc.template;
   if(job.editorial){
    before.doc.editorialPairBase=before.doc.schema;before.doc.schema=job.config.gutterPolicy===pairGutterPolicy?editorialPairGutterSchema:editorialPairSchema;
    copy=clone(before.doc);copy.pages[pi]=makePairPage(copy.pages[pi],copy.pages[pi].layers.find(o=>o.id===frame.id),job.config);
   }else if(job.tree){
    before.doc.responsiveTreeBase=before.doc.schema;before.doc.schema=responsiveTreeSchema;
    if(job.assembly){before.doc.responsiveTreeOrderBase=responsiveTreeSchema;before.doc.schema=responsiveTreeOrderSchema;}
    if(job.assembly?.sideWindows){before.doc.responsiveSideWindowsBase=responsiveTreeOrderSchema;before.doc.schema=responsiveSideWindowsSchema;}
    copy=clone(before.doc);installTreeRules(copy.pages[pi],frame.id,job.cfg,job.assembly);
   }
  else{before.doc.responsiveColumnBase=before.doc.schema;before.doc.schema=responsiveColumnSchema;copy=clone(before.doc);copy.pages[pi].layers.find(n=>n.id===frame.id)[columnField]=job.cfg}
  validate(copy);if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('WCP size');
  await storage('add',copy);
 }catch{columnPending=false;if(here())render('columnEnable');notice('未能建立副本，旧工程没有改变。');return}
 const keep=here();columnPending=false;columnPreparation=null;columnEnvelope=null;
 if(!keep)return notice('随排版副本已独立保存，旧工程未改。');
 recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
 clearPointTypeRun();section='layers';render('columnMode:free');
}
function toggleResponsiveColumn(enabled){
 const o=one(),c=o?.[columnField];if(!c||c.enabled===enabled)return;
 if(scope!=='all')return notice('请先从范围菜单选择所有屏幕。');
 const cfg={...c,enabled};
 if(enabled){const plan=responsiveColumnPlan(pg(),o,cfg,true);if(plan.reason)return notice(plan.reason)}
 change(()=>o[columnField]=cfg);
}
function commitResponsiveColumn(input){
 const o=one(),c=o?.[columnField],key=input.dataset.responsiveColumn;
 if(!input.isConnected||input.disabled||!c?.enabled||scope!=='all'||!['maxWidth','gap'].includes(key))return;
 const raw=input.value.trim(),v=+raw;if(raw&&v===c[key])return;
 const cfg={...c,[key]:v};if(!raw||!columnRuleValid(cfg)){input.value=input.defaultValue;notice('请输入合适的共用宽度或间距。');return}
 const plan=responsiveColumnPlan(pg(),o,cfg,false);if(plan.reason){input.value=input.defaultValue;notice(plan.reason);return}
 change(()=>o[columnField]=cfg);
}
function assertResponsiveColumnOutput(){
 if(!hasResponsiveColumnSchema(doc))return;
 for(const page of doc.pages)for(const frame of page.layers.filter(o=>o[columnField]?.enabled&&!isOrderedSectionRule(o[columnField]))){
  for(const d of responsiveColumnDevices){
   const shown=columnSnapshot(page,d),box=responsiveColumnFrame(page,frame,rawResolved(frame,d),d,width(d)),m=shown.get(frame.id);
   const nodes=columnChildren(page,frame),family=new Set([frame.id,...nodes.map(n=>n.id)]);
   if(!box||!m||m.x<0||m.y<0||m.x+m.w>width(d)+.05||nodes.some(o=>page.layers.some(n=>!family.has(n.id)&&columnIntersects(shown.get(o.id),shown.get(n.id)))))
    throw Error(page.name+' · '+deviceNames[d]+'的随排版需要调整，未导出。也可以先切回自由。');
  }
 }
}
