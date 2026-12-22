'use strict';

// Parameters are shared desktop design pixels, not CSS pixels from a zoomed canvas.
const groupShadowSeed=Object.freeze({enabled:true,x:12,y:20,blur:14,alpha:56,color:'#28343f'});
const groupShadowNumbers={x:[-80,80],y:[-80,80],blur:[0,64],alpha:[0,100]};
const groupShadowLabels={x:'水平偏移',y:'垂直偏移',blur:'模糊',alpha:'不透明度'};
const groupShadowFieldText={x:'X 偏移',y:'Y 偏移',blur:'模糊',alpha:'不透明度'};
let groupShadowFork=null,groupShadowDraft=null,groupShadowCompareColorJob=null;
// Only successful Compare numeric edits can save while the applied input retains focus.
const groupShadowCompareApplied=new WeakMap();
function groupShadowValid(a){
 if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==7||typeof a.groupId!=='string'||
    typeof a.enabled!=='boolean'||!/^#[a-f0-9]{6}$/.test(a.color))return false;
 return Object.entries(groupShadowNumbers).every(([k,[lo,hi]])=>Number.isFinite(a[k])&&a[k]>=lo&&a[k]<=hi)
}
function groupShadowValidateProject(p,keyOk){
 const marked=hasGroupShadowSchema(p);
 if(Object.hasOwn(p,'groupShadowBase')!==marked||marked&&(!hasGroupMaskSchema(p)||typeof p.groupShadowBase!=='string'||p.groupShadowBase===groupShadowSchema))
  throw Error('裁切组外阴影需要相容的新版工程。');
 for(const page of p.pages)if(Object.hasOwn(page,'groupShadows')){
  const a=page.groupShadows;
  if(!marked||!Array.isArray(a)||a.length!==1||!groupShadowValid(a[0])||!keyOk(a[0].groupId)||
     !page.groupMasks?.some(x=>x.groupId===a[0].groupId))
   throw Error('裁切组外阴影必须保留有效蒙版关系，且每页限一项。')
 }
}
const groupShadowRecord=(p,id)=>hasGroupShadowSchema(doc)?p.groupShadows?.find(x=>x.groupId===id):undefined;
const groupShadowUnits=(n,w,unit)=>n===0?'0'+unit:(n*(unit==='vw'?100:w)/doc.width).toFixed(6)+unit;
function groupShadowCSS(plan,unit){
 const a=plan.shadow;if(!a?.enabled||a.alpha===0)return '';
 const [x,y,b]=['x','y','blur'].map(k=>groupShadowUnits(a[k],plan.viewWidth,unit));
 return 'filter:drop-shadow('+x+' '+y+' '+b+' '+hexAlpha(a.color,a.alpha)+');'
}
function groupShadowProjected(p,plan,d,live){
 const a=groupShadowRecord(p,plan.g.id);
 if(!a)return undefined;
 return live&&d===dev&&groupShadowDraft?.group===plan.g.id&&groupShadowDraft.valid()?{...a,color:groupShadowDraft.color}:a
}
function groupShadowSubject(g=currentVirtualGroup()){
 const c=clipWorkspaceContext();
 if(!c||c.g!==g||!c.contiguous||plateSeparatePathMaskBase(doc))return null;
 const owns=groupShadowRecord(c.p,g.id);
 if(!owns&&(!c.record.active||c.p.groupShadows?.length||groupMaskLabStatus(c.p,g,c.record)!=='已启用'))return null;
 return {...c,owns}
}
const groupShadowWritable=c=>!!c&&groupMaskLabForWrite()&&!drafts.size&&!pathEditing&&!editing;
// Only the existing numeric fields on a proven inner clip are offered on the desktop/phone pair.
function groupShadowCompareNumbers(c){
 if(!compare||!c?.owns?.enabled||!c.record.active||!groupMaskLabForWorkspace()||drafts.size||pathEditing||editing||
    duo.length!==2||!duo.includes(0)||!duo.includes(2))return false;
 const level=nestedClipForPage(c.p),inner=level?.inner===c.g&&groupMaskLabPlan(c.p,c.g,c.source,hasGroupMemberStateSchema(doc));
 if(!inner||!level.r.mask?.enabled)return false;
 return [0,2].every(d=>{const w=width(d),parent=nestedClipProjection(c.p,d,w,false);
  return !!parent&&!parent.blocked&&parent.child===c.g.id&&!!groupMaskLabProjected(inner,c.p,d,w,false)?.paintMembers.length
 })
}
const groupShadowKey=c=>JSON.stringify([doc.id,c.p.id,c.g.id,c.source.id,dev,scope,rev,compare?duo:null]);
const groupShadowNumberInput=k=>Object.hasOwn(groupShadowNumbers,k)?$('#right input[data-group-shadow-field="'+k+'"]'):null;
const groupShadowCompareInputAllowed=(c,k,el)=>!!el&&el===groupShadowNumberInput(k)&&!el.disabled&&scope==='all'&&groupShadowCompareNumbers(c);
function groupShadowScopeNote(c,compareNumbers=false){
 if(compare)return !compareNumbers?'对照查看 · 当前组合只读':scope==='all'?'数值按回车 · 颜色单独确认；开关只读':'对照查看 · 切到所有屏幕可改阴影';
 return scope!=='all'?'各屏共用 · 切到「所有屏幕」可修改':!c.record.active?'已暂停裁切 · 阴影设置保留':'各屏共用 · 数值以桌面画布为基准';
}
const groupShadowCapability=text=>label(text,'groupShadowCapability');
const outerGroupShadowCapability=(compareNumbers=false)=>compareNumbers&&scope==='all'?'可调参数':'对照只读';
function syncGroupShadowCompareReference(){
 if(!compare)return;
 if(cancelStaleGroupShadowCompareColor())paint();
 const c=groupShadowSubject(),compareNumbers=groupShadowCompareNumbers(c);
 for(const k of Object.keys(groupShadowNumbers)){
  const el=groupShadowNumberInput(k);if(!el)continue;
  groupShadowCompareApplied.delete(el);el.value=el.defaultValue;
  if(c?.owns)el.dataset.groupShadowKey=groupShadowKey(c);else delete el.dataset.groupShadowKey;
  el.disabled=!compareNumbers||scope!=='all'
 }
 const note=$('#groupShadowScopeNote');if(note)note.textContent=groupShadowScopeNote(c,compareNumbers);
 const capability=$('#right .outerClipShadow .groupShadowCapability');if(capability)capability.textContent=outerGroupShadowCapability(compareNumbers);
 syncGroupShadowCompareColor()
}
const groupShadowFocus=a=>$('#right [data-a="'+a+'"]')?.focus({preventScroll:true});
function groupShadowPanel(g){
 if(plateSeparatePathMaskBase(doc)&&groupMaskLabOwnsGroup(g))return group('组图层样式','<p class="dim">此组合仅支持普通路径蒙版，暂不支持组外阴影。</p>');
 const c=groupShadowSubject(g);if(!c)return '';
 const a=c.owns, disabled=groupShadowWritable(c)?'':' disabled';
 if(!a)return group('组图层样式',B('groupShadowAdd','plus','添加组外阴影','subaction','给裁切后的整组添加外阴影',disabled)+
   (disabled?'<small class="dim">'+(compare?compareClipReadOnlyNote:'切到「所有屏幕」可添加')+'</small>':''));
 const compareNumbers=groupShadowCompareNumbers(c),key=esc(groupShadowKey(c)),fields=Object.keys(groupShadowNumbers).map(k=>{
  const [lo,hi]=groupShadowNumbers[k],unit=k==='alpha'?'%':'px',label=groupShadowLabels[k]+' '+unit;
  return '<label class="field"><span>'+groupShadowFieldText[k]+'</span><input type="number" aria-label="组外阴影'+label+'" min="'+lo+'" max="'+hi+'" step="1" value="'+a[k]+
    '" data-group-shadow-field="'+k+'" data-group-shadow-key="'+key+'"'+(compare?' aria-describedby="groupShadowScopeNote"':'')+
   (compareNumbers&&scope==='all'?'':disabled)+'><em aria-hidden="true">'+unit+'</em></label>'
 }).join('');
 const message=groupShadowScopeNote(c,compareNumbers);
 return group('组外阴影'+(compare?groupShadowCapability(outerGroupShadowCapability(compareNumbers)):''),div('groupShadowBox',B('groupShadowColor','','<span style="background:'+a.color+'"></span> 颜色','fxColor','组外阴影颜色',disabled)+
   div('groupShadowFields',fields)+'<p class="dim" id="groupShadowScopeNote">'+message+'</p>'+
   (compare?'<p class="dim" id="groupShadowColorPlacementNote" hidden>空间不足，切单画布取色。</p>':'')+B('groupShadowRemove','trash-2','移除外阴影','subaction','仅移除组外阴影',disabled)),
   ico('groupShadowToggle',a.enabled?'eye':'eye-off',a.enabled?'停用组外阴影':'启用组外阴影','',disabled),'outerClipShadow')
}
function groupShadowWrite(p,g,value){
 if(value)p.groupShadows=[{groupId:g.id,...value}];else delete p.groupShadows
}
function groupShadowStart(c,inner=false){
 const label=inner?'裁后内阴影':'组外阴影',start=inner?groupInnerShadowSubject:groupShadowSubject;
 const owner=doc,key=groupShadowKey(c),name=doc.name.slice(0,40)+' · '+label+'副本';
 const job=groupShadowFork={pending:false},same=()=>{
  const now=start();
  return groupShadowFork===job&&doc===owner&&groupShadowWritable(now)&&now.g===c.g&&!now.owns&&groupShadowKey(now)===key
 };
 dialog(dialogHead('启用'+label)+'<form class="prompt groupShadowFork"><p>这项样式需要新版工程。旧稿保持原样。</p><strong>'+
  esc(name)+'</strong><p role="status" hidden></p><footer>'+B('cancel','','取消')+
  '<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.groupShadowFork',modal),submit=$('[type=submit]',form),status=$('[role=status]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(!same()||job.pending)return;
  const buttons=Array.from(modal.querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);job.pending=true;
  form.setAttribute('aria-busy','true');status.hidden=false;status.textContent='正在保存独立的'+label+'副本…';
  let before,copy;
  try{
   validate(owner);before=snapshot();before.doc.id=id();before.doc.name=name;before.doc.time=Date.now();delete before.doc.template;
   if(inner){before.doc.groupInnerShadowBase=visualRootSchema(before.doc);writeVisualRootStored(before.doc,groupInnerShadowSchema)}
   else{before.doc.groupShadowBase=visualRootSchema(before.doc);writeVisualRootSchema(before.doc,groupShadowSchema)}
   copy=clone(before.doc);
   (inner?groupInnerShadowWrite:groupShadowWrite)(copy.pages[before.pi],c.g,inner?groupInnerShadowSeed:groupShadowSeed);validate(copy);
   if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',copy)
  }catch{
   job.pending=false;buttons.forEach(b=>b.disabled=false);form.removeAttribute('aria-busy');
   status.textContent='未能创建副本。原稿没有改动，可以重试或取消。';submit.focus({preventScroll:true});return
  }
  if(!same()){groupShadowFork=null;if(modal.open)modal.close();notice(label+'副本已保存，旧稿未改。');return}
  groupShadowFork=null;modal.close();recoverySession=null;doc=copy;beginRecovery(copy);
  restoreVirtualFocus(before.virtualGroup);clearPointTypeRun();past=[before];future=[];rev=++savedRev;dirty=false;render();
  groupShadowFocus(inner?'groupInnerShadowColor':'groupShadowColor');notice('已打开'+label+'副本。旧稿保留。')
 };
}
modal.addEventListener('cancel',e=>{if(groupShadowFork?.pending)e.preventDefault()});
modal.addEventListener('close',()=>{if(!modal.open&&!groupShadowFork?.pending)groupShadowFork=null});
// Comparison-only, conservative bounds from two actual rendered clip plans; no raster sampling.
function groupShadowColorContext(c){
 return scope==='all'&&!focusMode&&!!c?.owns?.alpha&&groupShadowCompareNumbers(c)
}
function groupShadowIntersect(a,b){
 const r={left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)};
 return r.right>r.left&&r.bottom>r.top?r:null
}
function groupShadowCompareColorTargets(c){
 if(!groupShadowColorContext(c))return null;
 const well=$('#well'),level=nestedClipForPage(c.p);if(!well||!level)return null;
 const stage=well.getBoundingClientRect(),screen={left:0,top:0,right:innerWidth,bottom:innerHeight};
 const rooms=[];
 for(const [i,d] of duo.entries()){
  const board=$(d===dev?'#board':'#other'),plans=groupMaskLabProjection(c.p,d,width(d),false);
  const child=plans?.find(q=>!q.blocked&&q.g.id===c.g.id&&q.source.id===c.source.id),
   parent=plans?.find(q=>!q.blocked&&q.g.id===level.r.id&&q.child===c.g.id);
  if(!board||!child?.shadow||!child.paintMembers?.length||!parent)return null;
  const boardBox=board.getBoundingClientRect(),pane=comparisonPane(well,i),
   paneBox={left:stage.left+pane.L,top:stage.top+pane.T,right:stage.left+pane.L+pane.W,bottom:stage.top+pane.T+pane.H};
  const clipped=groupShadowIntersect(boardBox,paneBox),stageArea=groupShadowIntersect(stage,screen),visible=clipped&&stageArea&&groupShadowIntersect(clipped,stageArea);
  if(!visible||!boardBox.width||!boardBox.height)return null;
  const bounds=plan=>{
   const shell=board.querySelector('[data-wc-group-clip="'+CSS.escape(plan.g.id)+'"]'),node=shell?.querySelector(':scope>svg>defs>clipPath>path');
   if(!node||node.getAttribute('d')!==plan.d||node.getAttribute('clip-rule')!==plan.rule)return null;
   try{
    const b=node.getBBox(),x=boardBox.width/1000,y=boardBox.height/1000;
    if(![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return null;
    return {left:boardBox.left+b.x*x,top:boardBox.top+b.y*y,right:boardBox.left+(b.x+b.width)*x,bottom:boardBox.top+(b.y+b.height)*y}
   }catch{return null}
  };
  const ink=bounds(child),outer=bounds(parent);if(!ink||!outer)return null;
  const scale=boardBox.width/doc.width,dx=child.shadow.x*scale,dy=child.shadow.y*scale,spread=child.shadow.blur*scale*4+2;
  const extent={left:Math.min(ink.left,ink.left+dx-spread),top:Math.min(ink.top,ink.top+dy-spread),
   right:Math.max(ink.right,ink.right+dx+spread),bottom:Math.max(ink.bottom,ink.bottom+dy+spread)};
  const withinOuter=groupShadowIntersect(outer,extent),target=withinOuter&&groupShadowIntersect(withinOuter,visible);
  if(!target||!groupShadowIntersect(ink,visible))return null;
  rooms.push({target,paper:visible,active:d===dev})
 }
 return rooms
}
function groupShadowCompareColorPlacement(c,{width:w,height:h,manual=null,previous=null}){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<495||h<340)return null;
 const rooms=groupShadowCompareColorTargets(c),anchor=$('#right [data-a=groupShadowColor]')?.getBoundingClientRect(),
  toolbar=$('.top')?.getBoundingClientRect(),tools=$('.toolstrip')?.getBoundingClientRect();
 if(!rooms||!anchor||!toolbar)return null;
 const pad=14,maxX=Math.floor(innerWidth-w-8),maxY=Math.floor(innerHeight-h-8),minX=8,minY=Math.max(8,Math.ceil(toolbar.bottom+6));
 if(maxX<minX||maxY<minY)return null;
 const clean=(x,y)=>x>=minX&&x<=maxX&&y>=minY&&y<=maxY&&rooms.every(({target:r})=>
  x+w+pad<=r.left||x-pad>=r.right||y+h+pad<=r.top||y-pad>=r.bottom);
 const preserved=manual||previous;
 if(preserved)return clean(preserved.x,preserved.y)?preserved:null;
 const a=rooms.find(q=>q.active).paper,near={x:Math.round(a.left+4),y:Math.ceil(a.bottom+pad)};
 if(clean(near.x,near.y))return near;
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n)),
  xs=[minX,maxX,Math.floor(anchor.left-w-12),Math.ceil(anchor.right+12),near.x],
  ys=[minY,maxY,Math.floor(anchor.top-22),near.y];
 for(const {target:r} of rooms){xs.push(Math.floor(r.left-w-pad),Math.ceil(r.right+pad));ys.push(Math.floor(r.top-h-pad),Math.ceil(r.bottom+pad))}
 if(tools){ys.push(Math.floor(tools.top-h-8));xs.push(Math.floor(tools.left-w-8),Math.ceil(tools.right+8))}
 let best=null;
 for(const xx of xs)for(const yy of ys){
  const x=clamp(xx,minX,maxX),y=clamp(yy,minY,maxY);if(!clean(x,y))continue;
  const overlap=r=>r?Math.max(0,Math.min(x+w,r.right)-Math.max(x,r.left))*Math.max(0,Math.min(y+h,r.bottom)-Math.max(y,r.top)):0;
  const score=overlap(tools)*3+overlap(anchor)*3+Math.hypot(x-(anchor.left-w-12),y-(anchor.top-22));
  if(!best||score<best.score)best={x,y,score}
 }
 return best
}
function syncGroupShadowCompareColor(){
 if(!compare)return;
 const el=$('#right [data-a=groupShadowColor]'),note=$('#groupShadowColorPlacementNote'),c=el&&groupShadowSubject();if(!el||!note)return;
 const context=groupShadowColorContext(c),manual=globalThis.openBasePaint?.manualPosition?.();
 const fits=context&&!!groupShadowCompareColorPlacement(c,{width:496,height:380,manual});
 el.disabled=!fits;note.hidden=!context||fits;
 if(!note.hidden){
  note.textContent=manual?'手动位置会挡住作品，切单画布取色。':'空间不足，切单画布取色。';
  el.setAttribute('aria-describedby','groupShadowColorPlacementNote')
 }else el.removeAttribute('aria-describedby')
}
function cancelStaleGroupShadowCompareColor(){
 const job=groupShadowCompareColorJob;
 if(job&&!job.valid()){job.close?.();return true}
 return false
}
function groupShadowCompareReferenceColor(p,d,plans){
 const draft=groupShadowDraft;
 if(!draft?.inPair||!compare||d===dev||!duo.includes(d)||p!==pg()||!draft.valid())return plans;
 return plans.map(v=>!v.blocked&&v.g.id===draft.group&&v.source.id===draft.source&&v.shadow?
  {...v,shadow:{...v.shadow,color:draft.color}}:v)
}
function groupShadowColor(c,el,inPair=false){
 const picker=globalThis.openBasePaint;if(!el?.isConnected||!picker||inPair&&el.disabled)return;
 const owner=doc,key=groupShadowKey(c),initial=c.owns.color;
 const valid=()=>{const n=clipWorkspaceContext()&&groupShadowSubject();return doc===owner&&n?.g===c.g&&!!n.owns&&
  (inPair?groupShadowColorContext(n):groupShadowWritable(n))&&groupShadowKey(n)===key};
 const target=()=>doc===owner&&(!inPair||valid())&&currentVirtualGroup()===c.g?$('#right [data-a=groupShadowColor]'):null;
 const job={group:c.g.id,source:c.source.id,valid,color:initial,inPair};
 const clear=()=>{if(groupShadowCompareColorJob===job)groupShadowCompareColorJob=null;if(groupShadowDraft===job){groupShadowDraft=null;return true}return false};
 let shown=false;if(inPair)groupShadowCompareColorJob=job;
 const close=picker({color:initial,hexDigits:6,alphaEnabled:false,title:'组外阴影 · 颜色',subject:c.g.name,focusTarget:target,
  workspace:()=>paintWorkspaceArea(target()?.closest('#right')),
  ...(inPair?{guardedPlacement:size=>valid()?groupShadowCompareColorPlacement(groupShadowSubject(),size):null}:{}),
  preview:({hex})=>{hex=String(hex).toLowerCase();if(!shown||!valid()||!/^#[a-f0-9]{6}$/.test(hex))return;job.color=hex;groupShadowDraft=job;paint()},
  cancel:()=>{if(clear()&&valid())paint();if(inPair)syncGroupShadowCompareColor()},
  apply:({hex})=>queueMicrotask(()=>{const was=clear();hex=String(hex).toLowerCase();
   if(!valid()||!/^#[a-f0-9]{6}$/.test(hex)||hex===initial){if(was&&valid())paint();return}
   change(()=>groupShadowWrite(c.p,c.g,{...c.owns,color:hex}))
  })});
 if(inPair){if(!close){clear();syncGroupShadowCompareColor();return}job.close=close}
 shown=true
}
function groupShadowAction(a,el){
 const c=groupShadowSubject();
 if(compare&&a==='groupShadowColor'){
  if(el===$('#right [data-a=groupShadowColor]')&&groupShadowColorContext(c))groupShadowColor(c,el,true);
  return
 }
 if(!groupShadowWritable(c))return;
 if(a==='groupShadowAdd'){
  if(c.owns)return;
  if(!hasGroupShadowSchema(doc))return groupShadowStart(c);
  change(()=>groupShadowWrite(c.p,c.g,groupShadowSeed));groupShadowFocus('groupShadowColor');return
 }
 if(!c.owns)return;
 if(a==='groupShadowColor')return groupShadowColor(c,el);
 if(a==='groupShadowToggle'){change(()=>groupShadowWrite(c.p,c.g,{...c.owns,enabled:!c.owns.enabled}));groupShadowFocus(a)}
 if(a==='groupShadowRemove'){change(()=>groupShadowWrite(c.p,c.g,null));groupShadowFocus('groupShadowAdd')}
}
function groupShadowCommitNumber(el,fromKey=false){
 const c=groupShadowSubject(),k=el.dataset.groupShadowField,t=el.value.trim(),limits=groupShadowNumbers[k];
 // In a comparison, ordinary blur can precede the click that takes over the reference paper.
 const allowed=compare?fromKey&&groupShadowCompareInputAllowed(c,k,el):groupShadowWritable(c);
 if(!allowed||!c.owns||groupShadowKey(c)!==el.dataset.groupShadowKey||!limits||!t||!Number.isFinite(+t)||+t<limits[0]||+t>limits[1]){
  el.value=el.defaultValue;return
 }
 const v=Math.round(+t);if(v===c.owns[k]){el.value=el.defaultValue;return}
 const beforeRev=rev;
 change(()=>groupShadowWrite(c.p,c.g,{...c.owns,[k]:v}));
 if(fromKey){
  const next=$('[data-group-shadow-field="'+k+'"]');
  if(compare&&next&&rev!==beforeRev){
   const now=groupShadowSubject();
   if(now?.g===c.g&&now.owns?.[k]===v&&groupShadowCompareInputAllowed(now,k,next)&&
      next.dataset.groupShadowKey===groupShadowKey(now))groupShadowCompareApplied.set(next,next.dataset.groupShadowKey)
  }
  next?.focus({preventScroll:true})
 }
}
document.addEventListener('change',e=>{if(e.target.matches('input[data-group-shadow-field]'))groupShadowCommitNumber(e.target)});
document.addEventListener('focusout',e=>groupShadowCompareApplied.delete(e.target));
document.addEventListener('keydown',e=>{
 const el=e.target,k=el.dataset?.groupShadowField;
 if(compare&&el===document.activeElement&&el===groupShadowNumberInput(k)&&
    (e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='s'){
  // Keep the native browser Save Page action away from this one active editor input.
  e.preventDefault();e.stopPropagation();
  if(e.repeat||e.isComposing)return;
  const c=groupShadowSubject(),key=el.dataset.groupShadowKey;
  if(!groupShadowCompareInputAllowed(c,k,el)||key!==groupShadowKey(c))return;
  if(el.value!==el.defaultValue){notice('回车应用后再保存');return}
  if(groupShadowCompareApplied.get(el)===key)save();
  return
 }
 if(!el.matches('input[data-group-shadow-field]')||!['Enter','Escape'].includes(e.key)||e.isComposing)return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Escape'){e.target.value=e.target.defaultValue;e.target.blur();return}
 groupShadowCommitNumber(e.target,true)
});

const groupInnerShadowSeed=Object.freeze({enabled:true,x:3,y:10,blur:16,alpha:48,color:'#151a20'});
const groupInnerShadowScope=p=>hasGroupMaskSchema(p)&&!p.custom&&!separateBoards(p)&&!hasResponsiveTree(p)&&!hasResponsiveColumnSchema(p)&&!hasV1LayoutSchema(p)&&!hasPlateLayout(p);
function validateGroupInnerShadowProject(project,keyOk){
 const marked=hasGroupInnerShadowSchema(project);
 const error=()=>{throw Error('裁后内阴影需要新版及有效的同页普通裁切组。原稿未改。')};
 if(Object.hasOwn(project,'groupInnerShadowBase')!==marked||marked&&
  (typeof project.groupInnerShadowBase!=='string'||project.groupInnerShadowBase===groupInnerShadowSchema||!groupInnerShadowScope(project))||
  Object.hasOwn(project.bench||{},'groupInnerShadows'))error();
 for(const p of project.pages)if(Object.hasOwn(p,'groupInnerShadows')){
  const rows=p.groupInnerShadows,r=Array.isArray(rows)&&rows[0];
  if(!marked||!Array.isArray(rows)||rows.length!==1||!groupShadowValid(r)||!keyOk(r.groupId)||
   !p.groupMasks?.some(m=>m.groupId===r.groupId)||!p.groups?.some(g=>g.id===r.groupId&&!g.structure)||!nestedClipInnerTarget(project,p,r.groupId))error()
 }
}
function groupInnerShadowRecord(p,id){return hasGroupInnerShadowSchema(doc)?p.groupInnerShadows?.find(q=>q.groupId===id):undefined}
function groupInnerShadowSubject(g=currentVirtualGroup()){
 const c=clipWorkspaceContext();if(!c||c.g!==g||!c.contiguous||!groupInnerShadowScope(doc)||!nestedClipInnerTarget(doc,c.p,g.id))return null;
 const owns=groupInnerShadowRecord(c.p,g.id);
 if(!owns&&(c.p.groupInnerShadows?.length||!c.record.active||groupMaskLabStatus(c.p,g,c.record)!=='已启用'))return null;
 return {...c,owns}
}
function groupInnerShadowWrite(p,g,a){if(a)p.groupInnerShadows=[{groupId:g.id,...a}];else delete p.groupInnerShadows}
function groupInnerShadowPanel(g){
 const c=groupInnerShadowSubject(g);if(!c)return '';
 const a=c.owns,writable=groupShadowWritable(c),attrs=writable?'':' disabled';
 if(!a)return group('裁后内阴影',B('groupInnerShadowAdd','plus','添加裁后内阴影','subaction','给本页已裁切的整组加内阴影',attrs));
 const fields=Object.entries(groupShadowNumbers).map(([k,[lo,hi]])=>{
  const unit=k==='alpha'?'%':'px';
  return '<label class="field"><span>'+groupShadowFieldText[k]+'</span><input type="number" aria-label="裁后内阴影'+groupShadowLabels[k]+
   '" min="'+lo+'" max="'+hi+'" step="1" value="'+a[k]+'" data-group-inner-field="'+k+'" data-group-inner-key="'+esc(groupShadowKey(c))+'"'+attrs+' aria-describedby="innerClipShadowEditNote"><em aria-hidden="true">'+unit+'</em></label>';
 }).join('');
 const state=writable?'':groupShadowCapability(compare?'对照只读':'只读');
 const busy=!!(drafts.size||pathEditing||editing);
 const text=busy?'先完成当前图层编辑。':compare?(scope==='all'?'单画布可编辑各屏共用值':'退出后切「所有屏幕」'):scope!=='all'?'各屏共用 · 切到「所有屏幕」可改':c.record.active?'只沿实际可见边缘向内绘制，包括孔边。':'已暂停裁切 · 内阴影设置保留';
 const note='<p class="dim" id="innerClipShadowEditNote">'+text+'</p>';
 const route=compare&&!busy?div('innerClipShadowAccess',note+B('groupInnerShadowSingle','arrow-left','退出对照','subaction','保留选区与当前修改范围，回单画布查看此组')):note;
 return group('裁后内阴影'+state,div('groupShadowBox',B('groupInnerShadowColor','','<span style="background:'+esc(a.color)+'"></span> 颜色','fxColor','裁后内阴影颜色',attrs)+
  div('groupShadowFields',fields)+route+
  B('groupInnerShadowRemove','trash-2','移除裁后内阴影','subaction','仅移除此效果',attrs)),
  ico('groupInnerShadowToggle',a.enabled?'eye':'eye-off',a.enabled?'停用裁后内阴影':'启用裁后内阴影','',attrs),writable?'':'innerClipShadowReadOnly');
}
function groupInnerShadowAction(a,el){
 const c=groupInnerShadowSubject();if(!el.closest('#right'))return;
 if(a==='groupInnerShadowSingle'){
  if(compare&&c?.owns&&!drafts.size&&!pathEditing&&!editing)toggleComparison({keepScope:true,focus:()=>
   groupShadowWritable(groupInnerShadowSubject(c.g))?$('#right [data-group-inner-field="y"]'):$('.top [data-a="scope"]')});
  return
 }
 if(!groupShadowWritable(c))return;
 if(a==='groupInnerShadowAdd'&&!c.owns){
  if(!hasGroupInnerShadowSchema(doc))return groupShadowStart(c,true);
  change(()=>groupInnerShadowWrite(c.p,c.g,groupInnerShadowSeed));groupShadowFocus('groupInnerShadowColor');return
 }
 if(!c.owns)return;
 if(a==='groupInnerShadowToggle'){change(()=>groupInnerShadowWrite(c.p,c.g,{...c.owns,enabled:!c.owns.enabled}));groupShadowFocus(a);return}
 if(a==='groupInnerShadowRemove'){change(()=>groupInnerShadowWrite(c.p,c.g,null));groupShadowFocus('groupInnerShadowAdd');return}
 if(a==='groupInnerShadowColor'){
  const key=groupShadowKey(c);
  openBasePaint({color:c.owns.color,hexDigits:6,alphaEnabled:false,title:'裁后内阴影 · 颜色',subject:c.g.name,
   focusTarget:()=>$('#right [data-a="groupInnerShadowColor"]'),workspace:()=>paintWorkspaceArea($('#right')),
   apply:({hex})=>queueMicrotask(()=>{
    const now=groupInnerShadowSubject(),color=String(hex).toLowerCase();
    if(groupShadowWritable(now)&&now.owns&&groupShadowKey(now)===key&&/^#[a-f0-9]{6}$/.test(color)&&color!==now.owns.color)
     change(()=>groupInnerShadowWrite(now.p,now.g,{...now.owns,color}))
   })})
 }
}
function groupInnerShadowNumber(el,focus=false){
 const c=groupInnerShadowSubject(),k=el.dataset.groupInnerField,limits=groupShadowNumbers[k],v=+el.value;
 if(!groupShadowWritable(c)||!c.owns||!limits||groupShadowKey(c)!==el.dataset.groupInnerKey||!el.value.trim()||
    !Number.isFinite(v)||v<limits[0]||v>limits[1]){el.value=el.defaultValue;return}
 if(Math.round(v)!==c.owns[k])change(()=>groupInnerShadowWrite(c.p,c.g,{...c.owns,[k]:Math.round(v)}));
 if(focus)$('[data-group-inner-field="'+k+'"]')?.focus({preventScroll:true})
}
document.addEventListener('change',e=>{if(e.target.matches?.('#right [data-group-inner-field]'))groupInnerShadowNumber(e.target)});
document.addEventListener('keydown',e=>{
 const field=e.target;if(e.isComposing||!field.matches?.('#right [data-group-inner-field]')||!['Enter','Escape'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Enter')groupInnerShadowNumber(field,true);else{field.value=field.defaultValue;field.blur()}
});
let groupInnerShadowSerial=0;
function groupInnerShadowMarkup(plan,common,content){
 const a=plan.inner,w=plan.viewWidth,h=plan.viewHeight;
 if(!a?.enabled||!a.alpha||!groupShadowValid(a)||!Number.isFinite(w+h)||w<=0||h<=0)return content;
 const f=n=>Number(n.toFixed(9)),s=w/doc.width,blur=a.blur/2,d='wc-group-result-inset-'+(++groupInnerShadowSerial);
 const dx=f(-a.x*s/w),dy=f(-a.y*s/h),rx=f(blur*s/w),ry=f(blur*s/h);
 const ex=f((Math.abs(a.x)+3*blur+2)*s/w),ey=f((Math.abs(a.y)+3*blur+2)*s/h);
 // Filter the already-clipped artwork once. SourceGraphic is the actual
 // editable content; atop keeps its exact alpha for the existing outer shadow.
 return '<svg aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;pointer-events:none"><defs><filter id="'+d+
 '" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB" x="'+(-ex)+'" y="'+(-ey)+'" width="'+f(1+2*ex)+'" height="'+f(1+2*ey)+'">'+
 innerAlphaPrimitives(dx,dy,rx,ry,hexAlpha(a.color,a.alpha))+'<feComposite in2="SourceGraphic" operator="atop"/></filter></defs></svg>'+
 '<div data-wc-group-inner-shadow="" style="'+common+'filter:url(#'+d+')">'+content+'</div>'
}