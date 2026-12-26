'use strict';
const mainTools=[['select','mouse-pointer-2','移动','V'],['frame','frame','画框','F'],['rect','square','矩形','R'],['path','pen-tool','钢笔','G'],['circle','circle','椭圆','O'],['text','type','文字','T'],['image','image','置入图片或路径 SVG','I'],['hand','hand','抓手','H']];
const swatches=['#ffffff','#deddd9','#a7a7a7','#545556','#191919','#000000','#ed3217','#ff785b','#ffce54','#9ec8a9','#4453cf','#b497d2'];
let compare=false,homeMode='start',toastTimer,scale=1,preview=false,showGrid=false,sourceId='',copyBuffer,editing=null,hoverHint=false;
const cssFont=v=>v==='system-ui'?'system-ui':"'"+String(v||'Arial').replace(/[^\w -]/g,'')+"','Microsoft YaHei',sans-serif";
const label=(s,c='')=>`<span class="${c}">${esc(s)}</span>`;
const nativeLinkFocusSelector=':is(.previewSite > .object[data-jump],main.web > a.object):focus-visible';
// Keep the focus marker separate from the artwork's authored fill, shadow and motion.
const nativeLinkFocusCSS=nativeLinkFocusSelector+'{outline:none}'+nativeLinkFocusSelector+'::after{content:"";box-sizing:border-box;position:absolute;inset:-2px;z-index:1;pointer-events:none;border:2px solid #fff;outline:2px solid #181818;border-radius:inherit}'+
 '@media(forced-colors:active){'+nativeLinkFocusSelector+'{outline:2px solid Highlight;outline-offset:-1px}'+nativeLinkFocusSelector+'::after{display:none}}';
document.head.insertAdjacentHTML('beforeend','<style>'+nativeLinkFocusCSS+'</style>');
function styleOf(v){
 const boxedText=v.kind==='text'&&!v.marquee&&((v.bg&&v.bg!=='transparent')||v.paints?.some(p=>p.enabled&&p.type==='stroke'&&p.target==='box'));
 const textPad=boxedText?(v.paragraph?'padding:7px 10px;box-sizing:border-box;':(v.align==='center'?'padding:0 8px;box-sizing:border-box;':'padding:0 10px;box-sizing:border-box;')):'';
 const hasCss=!!(v.cssClass&&String(v.cssClass).trim());
 const radStyle=v.kind==='circle'?'border-radius:50%;':(hasCss&&!(v.r>0)?'':'border-radius:'+(v.r||0)+'px;');
 const bgVal=v.kind==='text'?v.bg||'transparent':['image','path'].includes(v.kind)?'transparent':v.color;
 const bgStyle=hasCss&&bgVal==='transparent'?'':'background:'+bgVal+';';
 const strokeStyle=v.kind==='text'?'-webkit-text-stroke:'+(v.stroke||0)+'px '+(v.edge||'#161616')+';':(hasCss&&!(v.stroke>0)?'':'border:'+(v.stroke||0)+'px solid '+(v.edge||'#161616')+';');
 return `position:absolute;left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px;opacity:${v.opacity/100};transform:rotate(${v.rotation}deg);${radStyle}${bgStyle}color:${v.color};font-family:${cssFont(v.font)};font-size:${v.size||16}px;letter-spacing:${v.spacing||0}px;font-weight:${v.weight||400};font-style:${v.italic?'italic':'normal'};line-height:${v.lh||20}px;text-align:${v.align||'left'};text-decoration:${v.underline?'underline':'none'};${textPad}${strokeStyle}${v.shadow?`${v.kind==='text'?'text-shadow':'box-shadow'}:${v.dx||0}px ${v.dy??8}px ${v.blur??22}px ${v.ink||'#000000'}42;`:''}${v.hidden?'display:none;':''}`
}
function plainStructuralFrameSurface(o,v,interaction){
 // A free layout outline is editable, not an invisible visitor hotspot.
 return v.kind==='frame'&&v.contentFrame===true&&v.color==='transparent'&&frameAxisMode(v)==='free'&&!v.responsiveColumn&&!v.responsiveTreeRule&&
   !o.part&&!o.style&&!o.own&&!o.local&&!o.role&&!o.figureSlot&&v.link==null&&!interaction&&!v.text&&!v.stroke&&!v.shadow&&
   !v.motion&&!v.tapMotion&&!v.visitorToggle&&!v.nativePressFill&&!v.clipPathRef&&!v.maskArea&&(!v.mask||v.mask==='none')&&
   (!v.blend||v.blend==='normal')&&!paintList(v).some(p=>p.enabled)
}
function passThroughToHoverAncestor(o,v,d,actualWidth){
 if(!doc||!o)return false;
 const page=doc.pages?.find(p=>p.layers.includes(o))||pg();
 if(!page)return false;
 const list=page.layers;
 if(o.parent){
  const byId=new Map(list.map(n=>[n.id,n]));
  let cur=byId.get(o.parent),depth=0;
  while(cur&&depth++<24){
   const rv=resolved(cur,d,actualWidth);
   if(rv.hoverFx&&validHoverFx(rv.hoverFx))return true;
   cur=cur.parent?byId.get(cur.parent):null;
  }
 }
 // Also let compact button labels and glass gloss overlays layered visually over a hoverFx button pass hover/click through
 if(['text','path','rect','circle'].includes(v.kind)){
  const idx=list.indexOf(o);
  for(let i=idx-1;i>=0;i--){
   const base=list[i];if(!['frame','rect','circle'].includes(base.kind))continue;
   const rv=resolved(base,d,actualWidth);
   if(!rv.hidden&&rv.hoverFx&&validHoverFx(rv.hoverFx)&&rv.w<=380&&rv.h<=96&&
      v.x>=rv.x-4&&v.y>=rv.y-4&&v.x+v.w<=rv.x+rv.w+4&&v.y+v.h<=rv.y+rv.h+4)return true;
  }
 }
 return false
}
function object(o,d,live=false,lessonButton='',recordVisit=false,pathModels=null,taps=null,actualWidth=width(d),viewId=d,groupMaskGuide=false,mirror=false,website=false,paintIndex=null){
 if(!onStaticBoard(o,d))return '';
 const author=live&&!mirror;
 if(!live&&pathModels?.has(o.id))return '';
 const compact=!live&&taps?.visibility.sources.get(o.id)?.compact,actionLabels=!live&&taps?.visibility.sources.get(o.id)?.actionLabels;
 const v=sharedFillColorPaint(o,basicColorPaint(effectColorPaint(gradientRender(vectorLayer(studioPreview(resolved(o,d,actualWidth),d,author),d,author),d,author),d,author),d,author),d,author),active=author&&sel.includes(o.id);
 const hasHoverSwap=v.kind==='image'&&(!!v.hoverSource||!!v.activeSource);
 const imgStyle=`object-fit:${v.fit};object-position:${v.focus??50}% ${v.focusY??50}%`;
 const imgBody=hasHoverSwap
  ?`<img class="wc-img-base${v.hoverSource?' wc-img-hide-on-hover':''}" alt="${esc(itemName(o))}" draggable="false" style="${imgStyle}" src="${asset(v.source)}">`+
   (v.hoverSource?`<img class="wc-img-hover" alt="" aria-hidden="true" draggable="false" style="${imgStyle}" src="${asset(v.hoverSource)}">`:'')+
   (v.activeSource?`<img class="wc-img-active" alt="" aria-hidden="true" draggable="false" style="${imgStyle}" src="${asset(v.activeSource)}">`:'')
  :`<img alt="${esc(itemName(o))}" draggable="false" style="${imgStyle}" src="${asset(v.source)}">`;
 const textMarquee=!live&&v.kind==='text'&&(v.marquee==='left'||v.marquee==='right');
 const textWobble=!live&&v.kind==='text'&&v.anim?.textFx==='wobble'&&!textMarquee;
 const plainTextBody=textMarquee
  ?`<div class="wc-mq-text-track wc-mq-${v.marquee}${v.marqueePause===false?'':' wc-mq-pause'}" style="--wc-mq-dur:${clamp(Number(v.marqueeSpeed)||14,4,40)}s"><span>${esc(v.text)}</span><span aria-hidden="true">${esc(v.text)}</span></div>`
  :textWobble
  ?[...String(v.text||'')].map((ch,ci)=>ch===' '?' ':`<span class="wc-wch" style="--i:${ci}">${esc(ch)}</span>`).join('')
  :esc(v.text);
 const body=v.kind==='image'?imgBody:v.kind==='embed'?embedPreviewMarkup(v,live,website):compact?'<span data-wc-collapsed-text>'+esc(v.text)+'</span><span data-wc-expanded-text>'+esc(compact)+'</span>':actionLabels?'<span data-wc-action-label-text>'+esc(actionLabels[0])+'</span>':plainTextBody;
 const looks=live&&pathModels?.has(o.id)?{style:'',body:pathMarkup(v,'none','#c9cfce',1,'round','round','4 4')}:renderLooks(v,body,pathModels?.get(v.clipPathRef?.id));if(!live&&(v.hitOwner||(v.link==null&&!v.hoverFx&&!v.motion&&!v.tapMotion&&!v.visitorToggle&&passThroughToHoverAncestor(o,v,d,actualWidth))))looks.style+='pointer-events:none;';if(v.paragraph)looks.style+=wrapStyle;if(!pathModels?.has(o.id)&&!groupMaskGuide)looks.body+=contourStrokeMarkup(v,d,live);
 const linked=!live&&v.link!=null,structure=live&&v.contentFrame&&v.color==='transparent'&&!v.stroke&&!v.shadow&&!paintList(v).some(l=>l.enabled);
 const trigger=!live&&taps?.triggers.has(o.id),toggle=!live&&taps?.visibility.sources.has(o.id),closer=!live&&taps?.visibility.targets.get(o.id)?.closer,attrs=!live?tapAttributes(o,taps)+visibilityAttrs(o,viewId,taps?.visibility):'';
 if(!live&&(recordVisit||website)&&!groupMaskGuide&&plainStructuralFrameSurface(o,v,attrs))looks.style+='pointer-events:none;';
 const ink=toggle?visitorInkMarkup(v,taps.visibility.sources.get(o.id).rule):null;if(ink)looks.style+=ink.style;
 const press=linked&&validNativePressLink(v)&&plainNativePress(v)&&validNativePressHex(v.nativePressFill)?v.nativePressFill:null;
 if(press)looks.style+='--wc-native-press-fill:'+press+';';
 if(live&&d===dev&&active&&nativePressDraft?.id===o.id&&nativePressDraft.active()&&plainNativePress(v))looks.style+='background-color:'+nativePressDraft.hex+';';
 if(live&&active&&d===dev&&sel.length===1){const j=currentVisibilityDraft(o),c=currentInk(j,o);if(c)looks.style+='color:'+c+';'}
 const extras=linked?'data-jump="'+v.link+'" role="link" tabindex="0"'+(v.visitorName?' aria-label="'+esc(v.visitorName)+'"':''):(closer||toggle)?'role="button" tabindex="0"'+(compact||actionLabels?'':' aria-label="'+esc((closer||taps?.visibility.sources.get(o.id)?.closer?'':'切换显示 · ')+itemName(v))+'"'):trigger?'role="button" tabindex="0" aria-label="'+esc('播放掠光 · '+itemName(v))+'"':!live&&v.hitOwner?'aria-hidden="true"':!live&&v.motion&&!v.tapMotion?'tabindex="0"':'';
 const hfxVars=hoverFxVars(v),hfxCls=hoverFxClass(v,o,live);
 let stickyHost=null;
 if(!live){
  let cur=o,seenS=new Set();
  while(cur&&!seenS.has(cur.id)){
   seenS.add(cur.id);
   if(cur.sticky==='top'||cur.sticky==='fixed'){stickyHost=resolved(cur,d,actualWidth);break}
   cur=cur.parent?pg()?.layers?.find(x=>x.id===cur.parent)||null:null;
  }
 }
 const aAttrs=typeof animAttrs==='function'?animAttrs(v,live,o.id,stickyHost):'',aCls=typeof animClass==='function'?animClass(v,live):'';
 const swapCls=hasHoverSwap?(' wc-img-swap'+(v.hoverSwapFade===false?'':' wc-img-swap-fade')):'';
 const mqEdCls=live&&v.marquee&&v.marquee!=='none'?' wc-ed-marquee':textMarquee?' wc-marquee':'';
 const sbEdCls=live&&v.kind==='frame'&&v.scrollBox&&v.scrollBox!=='none'?' wc-ed-scrollbox':'';
 const tfxCls=!live&&v.kind==='text'&&['wobble','rainbow','glitch'].includes(v.anim?.textFx)?(' wc-textfx-'+v.anim.textFx):'';
 const customCls=v.cssClass?' '+esc(v.cssClass):'';
 const iso=author&&typeof activeIsolatedGroup==='function'?activeIsolatedGroup():null;
 const isoMember=iso&&iso.members.includes(o.id);
 // In editor mode, cleanly clip children overflowing an ancestor scrollBox so they don't spill over status bars
 let edSbClip='';
 if(live&&o.parent&&!active){
  const list=pg()?.layers||[];
  let curId=o.parent,guard=0;
  while(curId&&guard++<12){
   const anc=list.find(x=>x.id===curId);
   if(!anc)break;
   const av=resolved(anc,d,actualWidth);
   if(av.kind==='frame'&&av.scrollBox&&av.scrollBox!=='none'){
    const topC=Math.max(0,round(av.y-v.y)),botC=Math.max(0,round((v.y+v.h)-(av.y+av.h)));
    const leftC=Math.max(0,round(av.x-v.x)),rightC=Math.max(0,round((v.x+v.w)-(av.x+av.w)));
    if(v.y>=av.y+av.h||v.y+v.h<=av.y||v.x>=av.x+av.w||v.x+v.w<=av.x){edSbClip='visibility:hidden;pointer-events:none;';}
    else if(topC||botC||leftC||rightC){edSbClip=`clip-path:inset(${topC}px ${rightC}px ${botC}px ${leftC}px);`;}
    break;
   }
   curId=anc.parent;
  }
 }
 return '<div '+(press?'data-wc-native-press-fill ':'')+(ink?.attrs||'')+attrs+aAttrs+extras+(linked&&recordVisit?' data-visit-object="'+esc(o.id)+'"':'')+(recordVisit&&!live&&v.kind==='text'?' data-visit-text="'+esc(o.id)+'"':'')+(linked&&o.id===lessonButton?' data-lesson-link="'+esc(o.id)+'"':'')+' class="object '+motionClass(v)+(hfxCls?' '+hfxCls:'')+(aCls?' '+aCls:'')+swapCls+mqEdCls+sbEdCls+tfxCls+customCls+' '+v.kind+' '+(structure?'structureCue ':'')+(live&&pathModels?.has(o.id)?'maskGuideOnly ':'')+(groupMaskGuide?'wcGroupMaskGuide ':'')+(isoMember?'inIsolatedGroup ':'')+(active?'selected':'')+' '+(v.locked?'locked':'')+'" style="'+esc(styleOf(v)+looks.style+hfxVars+edSbClip+(paintIndex==null?'':'z-index:'+paintIndex+';'))+'" '+(live?(mirror?'data-mirror':'data-obj')+'="'+o.id+'"':'')+'>'+looks.body+'</div>'
}
function pageArt(p,d,live=false,lessonButton='',recordVisit=false,w=width(d),trial=null){const masks=pagePathModels(p,d,w,live),taps=!live?tapPlan(p,d,w,trial):null;const plans=groupMaskLabProjection(p,d,w,live);if(plans)return groupMaskLabArt(p,d,live,lessonButton,recordVisit,w,masks,taps,plans);const scene=boardScene(p,d,w);
const draw=(o,i)=>object(o,d,live,lessonButton,recordVisit,masks,taps,w,d,false,false,false,i);
if(!live&&recordVisit){
 const plateRead=platePhoneScene(p,scene,d,w,draw);if(plateRead!==null)return plateRead;
 const two=d===2&&w>=320&&orderedUnitsOnPage(p),rg=two&&orderedUnitGeometry(doc,p,two.root,two.rule,w);
 if(rg?.data){const by=new Map(scene.map((o,i)=>[o.id,{o,i}]));return [...rg.foreign,...rg.units.flatMap(u=>u.leaves)].map(n=>{const a=by.get(n.id);return a?draw(a.o,a.i):''}).join('')}
 const root=orderedFixedArtRoot(p);
 if(root){
  const r=root.responsiveColumn,byId=new Map(scene.map((o,i)=>[o.id,{o,i}])),flow=new Set(r.order);
  const authored=r.order.map(id=>byId.get(id));
  if(authored.every(Boolean)){
   let i=0;return scene.map((o,z)=>{
    if(o.id===r.overlay)return draw(o,z).replace(/^<div /,'<div aria-hidden="true" ');
    if(!flow.has(o.id))return draw(o,z);
    const at=authored[i++];return draw(at.o,at.i)
   }).join('')
  }
 }
}
if(typeof composeSpecialContainers==='function'){
 const composed=composeSpecialContainers(p,scene,d,w,draw,'px',live);
 if(composed!==null)return composed;
}
return live?scene.map(o=>draw(o)).join(''):paintNativePhoneColumns(p,scene,d,draw)}
function thumb(project,index=0){
 const old=doc;doc=project;const p=doc.pages[index];composePage(p,0);const scopeCls=typeof projectCssScopeClasses==='function'?projectCssScopeClasses(project):'';const safeArt=pageArt(p,0).replace(/<(\/?)button\b/gi,'<$1span');let html=`<div class="mini${scopeCls}" inert aria-hidden="true" style="background:${esc(pageBackground(p,asset,0))};width:${doc.width}px;height:${heightFor(p,0)}px">${safeArt}</div>`;doc=old;return html
}
const fitThumb=()=>$$('.mini').forEach(el=>{let par=el.parentElement;let k=Math.min(par.clientWidth/el.offsetWidth,par.clientHeight/el.offsetHeight);el.style.transform='translate(-50%,-50%) scale('+k+')'});
function notice(t,duration=2300){clearTimeout(toastTimer);const e=$('#toast');e.textContent=t;e.hidden=false;toastTimer=setTimeout(()=>e.hidden=true,duration)}
let dockedChoice=null;
function closeDockedChoice(){
 const c=dockedChoice;if(!c)return;
 dockedChoice=null;c.body.inert=c.priorInert;c.host.classList.remove('dockedChoiceHost');
 pop.classList.remove('dockedChooser');for(const a of ['style','role','aria-labelledby'])pop.removeAttribute(a);
 document.body.insertBefore(pop,modal);
}
function focusDockedChoiceOrigin(c,addedPaint=false){
 if(!c||doc!==c.doc||pg()!==c.page||dev!==c.device||one()?.id!==c.subject||preview||c.rail&&!sameRailAppearanceContext(c.rail))return;
 if(c.paint&&addedPaint&&rev!==c.revision){
  const field=$('#right > .pro:not(.floating) > .proBody .fxActiveBlock :is(button[data-a^="fxColor:"], input, select):not(:disabled)');
  if(field){field.focus();return}
 }
 const anchor=c.anchor.isConnected?c.anchor:[...$$('#right > .pro button[data-a],#right > .pro select[data-choice]')]
  .find(el=>c.action?el.dataset.a===c.action:el.dataset.choice===c.choice);
 anchor?.focus({preventScroll:true})
}
function professionalDock(anchor,paint=false){
 const body=anchor?.closest('#right > .pro:not(.floating) > .proBody'),host=body?.closest('#right'),header=body?.previousElementSibling;
 const subject=paint&&header?.matches('.proIdentity')&&header.previousElementSibling?.matches('.proHeader');
 return host&&(subject||header?.matches('.proHeader,.railAppearanceHead'))&&!fold?{host,header,body}:null
}
function openDockedChoice(anchor,task){
 const paint=task==='paint',dock=professionalDock(anchor,paint);
 if(!dock||!paint&&innerWidth<1150||dock.host.clientWidth<(paint?195:250))return false;
 const {host,body,header}=dock;
 const top=header.getBoundingClientRect().bottom-host.getBoundingClientRect().top;
 if(host.clientHeight-top<200)return false;
 const c={host,body,anchor,paint,revision:rev,priorInert:body.inert,doc,page:pg(),device:dev,subject:one()?.id,action:anchor.dataset.a,choice:anchor.dataset.choice,rail:header.matches('.railAppearanceHead')?railAppearanceKey():''};
 dockedChoice=c;host.classList.add('dockedChoiceHost');host.append(pop);pop.classList.add('dockedChooser');if(paint)pop.removeAttribute('style');pop.style.top=top+'px';
 const title=$('h4',pop);if(title){title.id||='dockedChooserTitle';pop.setAttribute('role','group');pop.setAttribute('aria-labelledby',title.id)}
 // Let a native select finish its input/change/click sequence before moving focus.
 requestAnimationFrame(()=>{
  if(dockedChoice!==c||pop.hidden)return;
  const active=document.activeElement;
  if(active===anchor||active===document.body||body.contains(active))$('button:not(:disabled)',pop)?.focus({preventScroll:true});
  body.inert=true
 });
 return true
}
function cancelDockedChoice(e){
 if(!dockedChoice)return false;
 const c=dockedChoice;e.preventDefault();dismiss();focusDockedChoiceOrigin(c);return true
}
let referencePicker=null;
function dismiss(){if(typeof clearPointLayerMenu==='function')clearPointLayerMenu();referencePicker=null;resetVectorMaskChoice();pop.hidden=true;closeDockedChoice();pop.innerHTML=''}
function dialog(html,wide=false){dismiss();modal.className=wide?'wide':'';modal.innerHTML=html;modal.showModal()}
const dialogHead=t=>`<header><h2>${t}</h2>${ico('cancel','x','关闭')}</header>`;
function popup(el,html,side=false,task=false){
 const fromPopup=el instanceof Element&&pop.contains(el)&&!pop.hidden;
 const prevRect=fromPopup?pop.getBoundingClientRect():null;
 const raw=el?.getBoundingClientRect?.()||{};
 const rx=Number.isFinite(raw.left)?raw.left:Number.isFinite(raw.x)?raw.x:8;
 const ry=Number.isFinite(raw.top)?raw.top:Number.isFinite(raw.y)?raw.y:8;
 const rw=Number.isFinite(raw.width)?raw.width:0,rh=Number.isFinite(raw.height)?raw.height:0;
 const r={left:rx,top:ry,right:Number.isFinite(raw.right)?raw.right:rx+rw,bottom:Number.isFinite(raw.bottom)?raw.bottom:ry+rh,width:rw,height:rh};
 resetVectorMaskChoice();closeDockedChoice();pop.innerHTML=html;pop.style.left='0px';pop.style.top='0px';pop.hidden=false;
 if(task&&openDockedChoice(el,task))return;
 const pw=pop.offsetWidth,ph=pop.offsetHeight,maxL=Math.max(8,innerWidth-pw-8),maxT=Math.max(8,innerHeight-ph-8);
 let left,top;
 if(prevRect){
  left=side?prevRect.right-pw:prevRect.left;top=prevRect.top;
 }else if(side){
  left=r.left-pw-8;if(left<8&&r.right+8+pw<=innerWidth-8)left=r.right+8;top=r.top;
 }else{
  const gap=r.height?6:0,below=r.bottom+gap,above=r.top-ph-gap;
  left=r.left;top=below+ph<=innerHeight-8||above<8?below:above;
 }
 pop.style.left=clamp(left,8,maxL)+'px';pop.style.top=clamp(top,8,maxT)+'px';
 if(['reuse','link'].includes(lessonActivePath()?.topic))lessonRefresh()
}
// Miniature page compositions, drawn with the same neutral ink as the workspace.
function startChoices(){
 const scene=(a,name,detail,art)=>B(a,'','<svg class="startPrint" viewBox="0 0 100 74" fill="none" aria-hidden="true">'+art+'</svg><span><b>'+name+'</b><small>'+detail+'</small></span>'+I('arrow-up-right',17),'',name+' · '+detail);
 return div('starts',scene('new','空白网页','自由创作',
  '<path d="M16 12h67v50H16z" fill="none" stroke="currentColor" stroke-dasharray="3 3"/><path d="M21 7h67v50H21z" fill="currentColor"/><path d="M48 33h14m-7-7v14" stroke="var(--stock)" stroke-width="2"/>')+
  scene('practice','跟着做','搭建并导出第一个网站',
  '<rect x="10" y="9" width="70" height="53" rx="2" fill="currentColor"/><path d="M17 16h14m32 0h10" stroke="var(--stock)" stroke-width="2"/><path d="M17 24h29v4H17zm0 7h19v4H17zm0 16h12v6H17z" fill="var(--stock)"/><circle cx="60" cy="37" r="13" fill="var(--stock)"/><path d="M63 38l26 9-10 4 6 10-5 3-6-10-6 8z" fill="currentColor" stroke="var(--stock)" stroke-width="2"/>')+
  scene('imageStart','从图片开始','置入图片或 SVG，自由排版',
  '<path d="M9 21l61-14 11 43-62 15z" stroke="currentColor"/><path fill="currentColor" stroke="var(--stock)" stroke-width="3" d="M21 15h69v48H21z"/><path d="M26 57l16-18 9 10 14-20 19 28z" fill="var(--stock)"/><circle cx="41" cy="29" r="6" fill="var(--stock)"/>'))
}
let homeLoad=0,lessonReturnId=null;
async function home(mode='start'){
 if(doc){const t=lessonActivePath();lessonReturnId=t&&!t.pause&&t.topic==='reopen'&&doc.time&&!dirty?doc.id:null}
 const homeTicket=++homeLoad;recoverySession=null;styleMasterReturn=null;clearPointTypeRun();
 clearTapPlayer();clearPhotoPlacement();dismiss();clearVisitor();resetPath();doc=null;cancelStaleGroupShadowCompareColor();homeMode=mode;document.title='Webcraft · 工作台';const [projects,resumes,edition]=await Promise.all([visibleSavedProjects().catch(()=>[]),mode==='templates'?null:listRecovery().catch(()=>null),mode==='mine'?null:loadEditionSample()]);
 if(doc||homeTicket!==homeLoad)return;saved=projects;recoveryRows=mode==='mine'?resumes?.rows||[]:[];
 const recoverable=resumes?.available||0;
 const projectNavLabel=recoverable?'本机项目，'+recoverable+' 份未保存的恢复副本':'本机项目';
 const projectNavText=recoverable?'<span class="homeProjectNavText"><span>本机项目</span><small class="homeRecoveryCount" aria-hidden="true">'+recoverable+' 份可恢复</small></span>':'本机项目';
 const newest=mode==='start'?saved.find(p=>!p.template&&!isLegacyProject(p)&&Number.isFinite(p.time)&&p.time>0):null;
 const card=(p,i,local=false)=>{
  const resume=local&&p===newest,aria=resume?' aria-label="'+esc('继续编辑 · '+p.name+' · '+p.pages.length+' 个页面')+'"':'';
  return '<article class="card'+(resume?' resumeRecent':'')+(local&&p.id===lessonReturnId?' returnLesson':'')+'">'+
   '<button data-a="'+(local?'recent':'sample')+':'+i+'"'+aria+'>'+
   (local&&mode==='start'&&i===0&&hasPhoneDesign(p)?studioCover(p):'<div class="thumb">'+thumb(p)+'</div>')+
   '<div class="caption"><strong'+(resume?' title="'+esc(p.name)+'"':'')+'>'+esc(p.name)+'</strong>'+
   (resume?'<span class="homeResumeCTA" aria-hidden="true">继续编辑 '+I('arrow-up-right',14)+'</span>':I('arrow-up-right'))+
   '<small>'+p.pages.length+' 个页面　·　'+(local&&isLegacyProject(p)?'旧库 · 打开副本':local?new Date(p.time).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'三端晴空玻璃 · 可复用模板')+'</small></div></button>'+
   (local&&p.id===lessonReturnId?'<span class="returnLabel">重新打开 · 继续跟着做</span>':'')+
   (local&&!isLegacyProject(p)?ico('remove:'+i,'trash-2','删除本机副本'):'')+'</article>'
 };
 const recentRows=saved.flatMap((p,i)=>p.template?[]:[{p,i}]),startRows=recentRows.slice(0,3);
 const lead=newest&&recentRows.find(row=>row.p===newest);
 if(lead&&!startRows.includes(lead))startRows[2]=lead;
 const recent=(mode==='start'?startRows:recentRows).map(({p,i})=>card(p,i,true));
 const featured=samples[0]&&(mode==='templates'||mode==='start');
 const address=/^https?:$/.test(location.protocol)?location.origin:'';
 app.innerHTML=`<main class="home${lead?' hasRecentContinue':''}"><nav class="homeNav"><div class="wordmark">${mark}Webcraft</div>
 ${mode==='start'?'':B('new','plus','新建网页','primary big')}${B('open','folder-open','打开工程或网页','big outline')}${B('lib:layout','layout-template','版式与模板','big')}
 <div class="navGroup">${B('start','house','首页',mode==='start'?'active':'')}${B('mine','files',projectNavText,mode==='mine'?'active':'',projectNavLabel)}${B('templates','layout-template','设计示例',mode==='templates'?'active':'')}</div>
 <div class="grow"></div>${B('keys','keyboard','快捷键')}${B('about','circle-help','关于原型')}</nav>
 <section class="shelf"><div class="shelfInner"><div class="shelfHead"><h1>${mode==='start'?'开始创作':mode==='templates'?'设计示例':'本机项目'}</h1><span>${I('monitor',15)} ${address?'此浏览器 · '+esc(address):'仅存于此浏览器'}</span></div>
 ${mode==='start'?startChoices():''}
 ${mode==='mine'?recoveryShelf():''}
 ${mode!=='templates'&&recent.length?`<h3>${mode==='start'?'最近保存':'所有项目'}<span>${recentRows.length}</span></h3><div class="cards">${recent.join('')}</div>`:mode==='mine'?`<div class="emptyHome"><h2>${recoveryRows.length?'这里还没有正式保存的工程':'这里还没有工程'}</h2><p>旧稿不在这里？用原浏览器打开原地址。在旧工作区下载可编辑工程，再到新版打开。</p>${B('new','plus','新建网页','primary')}</div>`:''}
 ${mode!=='mine'&&featured?`<h3>设计示例 <small>打开副本，自由编辑</small></h3>${typeof featuredSamplesGrid==='function'?featuredSamplesGrid(samples):aeroFeatureCard(samples[0])}`:''}
 </div></section></main>`;fitThumb()
}
function startDialog(){
 dialog(dialogHead('新建网页')+`<div class="create"><label>项目名称<input id="projName" placeholder="未命名网页" maxlength="48" autocomplete="off"></label><h4>起始视口 · 网页可向下延伸</h4><div class="choices">${devices.map((ic,i)=>`<button class="choice ${i===0?'on':''}" data-a="startDev:${i}">${I(ic,24)}${deviceNames[i]}<small>${['1440 × 900','768 × 1024','390 × 844','1100 × 768'][i]}</small></button>`).join('')}</div></div><footer>${B('lib:layout','','版式与模板')}${B('cancel','','取消')}${B('create','','创建网页','primary')}</footer>`);$('#projName').focus()
}
function launch(p,d=0,practice=false,local=false,emptyStart=false,reopenAuthor=false,claimed=null,editorPage=null){
 clearPointTypeRun();const remembered=reopenAuthor?savedAuthorDevice(p):null;if(remembered!==null)d=remembered;
 const startPage=local&&reopenAuthor&&!claimed&&editorPage?Math.max(0,p.pages.findIndex(page=>page.id===editorPage)):0;
 resetPath();proofRun=null;clearVisitor();dismiss();if(modal.open)modal.close();bench=false;tour=0;paused=hintDraft=false;paintClipboard=materialClipboard=null;tourPos=null;duo=[0,2];openDetail='';doc=clone(p);if(remembered===null)delete doc.authorDevice;if(!local){doc.id=id();delete doc.time;delete doc.template}pi=startPage;dev=d;sel=startPage?[]:sceneItems().filter(e=>onStaticBoard(e)&&e.kind==='text'&&e.size>=90).slice(0,1).map(e=>e.id);past=[];future=[];rev=0;dirty=!!claimed;beginRecovery(doc,claimed);tool='select';section='layers';scope=emptyStart&&d===0&&!separateBoards()?'all':'device';special=master='';zoom=0;pan=[0,0];guidePos=null;compare=false;guide=0;focusMode=preview=showGrid=fold=false;floating=false;fxPos=null;layerOverviewVisited.clear();foldedParents.clear();if(!practice&&sceneItems().length>28){const kids=new Set(sceneItems().map(c=>c.parent).filter(Boolean));for(const o of sceneItems())if(o.kind==='frame'&&!o.parent&&kids.has(o.id))foldedParents.add(o.id)}if(!practice&&heavyLayerBranches().length)sel=[];restorePanel();render();if(practice)enterBench()
}
const group=(title,body,aux='',cls='')=>`<section class="block ${cls}"><div class="blockhead"><strong>${title}</strong>${aux}</div>${body}</section>`;
function toolbarTop(){
 return `<header class="top"><div class="projectbar"><button class="brand" data-a="home" title="返回主页" aria-label="返回主页">${mark}</button><i></i><button class="projectname" data-a="file"><b>${esc(doc.name)}</b>${I('chevron-down',14)}</button><span id="savedMark"></span>${bench||separateBoards()?'':topWork()}</div>
 <div class="viewport">${partEdit?div('editCap',B('cancelPart','arrow-left','取消')+artTitle()+B('commitPart','check',esc(partApplyLabel()),'primary')):bench?label('部件画板　 /　 '+doc.name,'benchTitle'):devicesTop()}</div>
 <div class="actions">${ico('undo','undo-2','撤销 Ctrl Z','',past.length?'':'disabled')}${ico('redo','redo-2','重做 Ctrl Shift Z','',future.length?'':'disabled')}<i></i>${partEdit?'':ico('save','save','保存到本机 Ctrl S')}${bench?'':ico('preview','play','预览 P')+B('export','arrow-up-right','导出','primary')}</div></header>`
}
function devicesTop(){const j=currentColumnTrial();if(j)return columnTrialDeviceControls(j);return `<div class="segments">${devices.slice(0,separateBoards()?3:4).map((n,i)=>ico('dev:'+i,n,deviceNames[i],dev===i?'on':'')).join('')}</div>${B('compare','panels-top-left','对照',compare?'on':'','并排对照两种画布宽度')}${B('screens','',width()+' <em>px</em>'+I('chevron-down',13),'viewportSize','画板与访客宽度')}<i></i><span class="scopeLabel">${separateBoards()?label('仅'+deviceNames[dev]+' · 独立版式','masterScope'):master?`<span class="masterScope">${I('link-2',15)}原版 · ${refs(master).length} 个对象</span>`:B('scope',scope==='all'?'layers':devices[dev],'<span class="scopePrefix">'+(scope==='all'?'修改':'排版')+'</span>'+(scope==='all'?'所有屏幕':'仅'+deviceNames[dev])+I('chevron-down',14),'scope '+(scope==='all'?'all':''),'修改范围')}</span>`}
let pageRailFolded=false;
function pageRailState(){
 const held=!!(tour||lessonActivePath()),closed=pageRailFolded&&!held,name=pg().name;
 return {held,closed,text:closed?name:'页面',label:held?'教学期间展开页面列表':closed?'展开页面列表 · 当前页：'+name:'收起页面列表'}
}
function pageRail(){
 const {held,closed,text,label}=pageRailState();
 const toggle=B('pageRail','chevron-right','<span>'+esc(text)+'</span>','pageRailToggle',label,
  'aria-controls="leftPageList" aria-expanded="'+!closed+'"'+(held?' disabled':''));
 const siteBtn=separateBoards()?'':ico('openSiteSettings','settings-2','站点设置（标题、图标、光标与全局代码）');
 return '<section class="block pgBlock"><div class="blockhead">'+toggle+siteBtn+ico('pageAdd','plus','新建页面')+'</div>' + `<div class="pageList" id="leftPageList"${closed?' hidden':''}>${doc.pages.map((p,i)=>`<div class="row pageRow ${pi===i?'sel':''}"><button data-a="page:${i}" title="${esc(p.name)}"><span class="pagePic">${thumb(doc,i)}</span><span>${esc(p.name)}</span></button>${ico('pageMenu:'+i,'ellipsis','页面操作','muted')}</div>`).join('')}</div>` + '</section>'
}
function syncPageRail(){
 const list=$('#leftPageList'),btn=$('#left .pageRailToggle');if(!list||!btn)return;
 const {held,closed,text,label}=pageRailState(),changed=list.hidden!==closed;
 btn.disabled=held;btn.setAttribute('aria-expanded',String(!closed));btn.setAttribute('aria-label',label);btn.title=label;
 $('span',btn).textContent=text;
 if(changed&&closed&&list.contains(document.activeElement))btn.focus({preventScroll:true});
 list.hidden=closed;if(changed&&!closed)fitThumb()
}
function togglePageRail(el){
 if(!el.isConnected||el!==$('#left .pageRailToggle')||pageRailState().held)return;
 pageRailFolded=!pageRailFolded;rememberPanel();syncPageRail()
}
function left(){if(bench)return benchLeft();
 const tabs=separateBoards()?[['layers','图层'],['assets','素材']]:[['layers','图层'],['assets','素材'],['styles','部件与样式']];
 let inner=`<div class="tabs">${tabs.map(([k,t])=>B('tab:'+k,'',t,section===k?'on':'')).join('')}</div>`;
 if(section==='layers'){
  inner+=pageRail();
 inner+=`<div class="layers"><div class="blockhead"><strong>图层</strong>${clipWorkspaceModeButton()}${ico('find','search','查找图层')}</div><div class="layerRows">${layerHierarchy()}</div></div>`
 }else if(section==='assets'){
 inner+=imageShelfUI();
 }else inner+=styleShelf();
 return inner
}
function localFields(o){
 const props=Object.keys(doc.styles[o.style]?.values||{});
 return props.filter(k=>Object.hasOwn(o.own||{},k)||Object.hasOwn(o.variants?.[dev]||{},k))
}
function styleShelf(){
 const shelf=Object.entries(doc.styles).map(([k,o])=>{
  const count=refs(k).length,same=one()?.style===k,ty=o.kind||refs(k)[0]?.kind;
  return `<div class="styleChoice ${master===k?'current':''}"><button class="styleRow" data-style="${k}" data-a="useStyle:${k}" title="编辑原版 · ${esc(o.name)}"><span class="Aa" style="font-weight:${o.values.weight||500}">${ty==='text'?'Aa':I(kindIcon[ty])}</span><span>${esc(o.name)}<small>${count} 个对象</small></span></button>${!master&&one()&&one().kind===ty&&!one().locked&&!same?B('applyStyle:'+k,'','套用到选区','applyStyle','所选对象的所有屏幕共用此样式；保留已有单独设置'):same?I('link-2',15):''}</div>`
 }).join('');
 const used=master?doc.pages.flatMap((p,i)=>p.layers.filter(o=>o.style===master).map(o=>{
  const details=localFields(o).length?' · 有覆盖':'',back=styleMasterOriginRow(p,o);
  const action=back?'returnStyleOrigin':'showRef:'+i+':'+o.id,
   title=back?'返回编辑位置 · '+p.name+' · '+itemName(o):itemName(o),
   hint=back?'返回编辑位置':itemName(o)+details;
  return `<button class="refItem ${sel.includes(o.id)?'on':''}" data-a="${esc(action)}" title="${esc(title)}"${back?' aria-label="'+esc(title)+'"':''}><span class="pagePic">${thumb(doc,i)}</span><span><strong>${esc(p.name)}</strong><small>${esc(hint)}</small></span></button>`
 })).join(''):'';
 return div('shelfScroll',(master?'':kitShelf()+stylePresetShelf())+group('共享样式',shelf+(master?'':'<p class="hint">'+(shelf?'点样式名称编辑原版。套用只改选中对象，各屏共用，保留单独设置。':'')+(sharedStyleNeedsAll()?'切到「所有屏幕」后，可用 ＋ 创建共享样式。':shelf?'':'选中一个对象，用 ＋ 保存它的外观。')+'</p>'),master?'':sharedStyleCreateEntry(true))+(master?group('关联位置',used):kitAuthoring()))
}
const refs=k=>doc.pages.flatMap(p=>p.layers.filter(o=>o.style===k));
function updateStatus(){let el=$('#savedMark');if(!el)return;const recovered=recoveryLabel();el.innerHTML=drafts.size?'<small>正文未应用</small>':dirty?(recovered?'<small>'+esc(recovered)+'</small>':'<u></u>'):doc.time?I('check',15):'';el.title=dirty?'有未保存的修改':doc.time?'已保存到本机':'正在编辑独立副本'}
function tools(){
 if(partEdit?.geometry)return div('toolstrip',ico('tool:select','mouse-pointer-2','移动 · V',tool==='select'?'on':'')+ico('tool:hand','hand','抓手 · H',tool==='hand'?'on':''));
 const named={frame:'容纳图层',rect:'绘制形状'};
 const buttons=mainTools.map(([k,n,t,s])=>named[k]
  ?B('tool:'+k,n,label(t,'toolName'),'icon toolNamed'+(k===tool?' on':''),t+' · '+named[k]+' · '+s,`aria-pressed="${k===tool}"`)
  :ico('tool:'+k,n,t+'  '+s,k===tool?'on':''));
 return `<div class="toolstrip">${buttons.join('')}<i></i>${ico('moreTools','ellipsis','工作区与快捷键')}</div>`
}
function stage(){
 const review=currentColumnTrial();if(review)return columnTrialStage(review);
 const iso=typeof activeIsolatedGroup==='function'?activeIsolatedGroup():null;
 const isoBar=iso?`<div class="groupIsolationBar" role="status">${I('layers',13)}<span>正在编辑组「${esc(iso.name)}」</span>${B('exitGroupIsolation','x','退出组','quiet','按 Esc 或点击空白也可退出')}</div>`:'';
 const hasSiteCur=!!(doc?.siteCursor&&((doc.siteCursor.default?.preset&&doc.siteCursor.default.preset!=='auto')||doc.siteCursor.default?.src||(doc.siteCursor.pointer?.preset&&doc.siteCursor.pointer.preset!=='auto')||doc.siteCursor.pointer?.src));
 const curModeBtn=hasSiteCur&&typeof canvasCursorCycleLabel==='function'?ico('cycleCanvasCursor','mouse-pointer',canvasCursorCycleLabel()+'（点击切换，不影响导出）',canvasCursorPref==='site'?'on':''):'';
 if(typeof syncProjectCustomCss==='function')syncProjectCustomCss(doc);
 const stageCssCls=typeof projectCssScopeClasses==='function'?projectCssScopeClasses(doc):'';
 return `<div class="stageTop">${bench?label(partEdit?'原版画布':'样式设计','benchTitle'):B('pageList','file',(workShellAvailable()?'<span class="workShellPageLead" aria-hidden="true">页面</span>':'')+esc(pageScene())+I('chevron-down',13),'currentPage','切换页面')}${bench||separateBoards()?'':B('background','','<span class="pageDot" style="background:'+esc(pageBackground(pg()))+'"></span> 背景','bgBtn','页面背景与高度')}${selectionPath()}<div class="grow"></div>${bench?'':viewControl()}${curModeBtn}${ico('ruler','grid-3x3','标尺',rulers?'on':'')}${ico('out','minus','缩小')}${B('fit','','100%','zoom','适合首屏 Ctrl 0')}${ico('in','plus','放大')}${ico('focus',focusMode?'shrink':'maximize','专注模式 Tab')}</div><div class="well" id="well">${isoBar}<div id="board" class="${!bench||partEdit?'webPaper':''}${iso?' isGroupIsolated':''}${stageCssCls}"></div><div id="other" class="${bench?'':'webPaper'}${stageCssCls}" hidden></div><div id="viewNames"></div></div>${tools()}${tour?tourUI():''}<div id="coach"></div>`
}

const field=(k,v,t='',unit='',step=1,tip='',lineWidth='')=>`<label class="field${lineWidth?' lineWidth':''}"><span class="scrub" data-scrub="${k}" title="左右拖动调整 · Shift 加速">${t.startsWith('@')?I(t.slice(1),15):esc(t)}</span><input ${dev&&k==='pw'?'disabled':''} aria-label="${esc(lineWidth==='auto'?'行宽：自动，输入固定宽度可换行':lineWidth==='fit'?'自动行宽，输入数值转为固定行宽':lineWidth==='fixed'?'行宽，像素':(({x:'X',y:'Y',w:'宽度',h:'高度',size:'字号',lh:'行距',spacing:'字距',rotation:'旋转',opacity:'不透明度',r:'圆角',stroke:'描边宽度',dx:'水平偏移',dy:'垂直偏移',blur:'模糊'})[k]||k))}" data-val="${k}" value="${lineWidth==='auto'?'':round(v??0)}"${lineWidth?' data-line-width="'+lineWidth+'"':''}${lineWidth==='auto'?' placeholder="自动"':''} inputmode="decimal" data-step="${step}"${tip?' title="'+esc(tip)+'"':''}><em>${unit}</em></label>`;
function lineWidthState(o,v){
 if(!o||!v||preview||master||separateBoards()||v.hidden||o.locked||o.staticBoard!=null||!isLooseText(o,v))return '';
 if(v.pointFit)return v.paragraph?'fixed':'fit';
 if(bench||partEdit||o.part||o.parent||o.style)return '';
 // Preserve explicitly nonwrapping snapshot controls instead of guessing source layout.
 return v.paragraph?'fixed':rawResolved(o).paragraph===undefined?'auto':''
}
const color=(key,v,t='颜色')=>`<button data-a="color:${key}" class="color" title="${t}" aria-label="${t}"><span style="background:${esc(v)}"></span>${v==='transparent'?'无填充':esc(v||'无').toUpperCase().replace('#','')}</button>`;
const pick=(k,v,list,t)=>`<label class="pick"><select data-choice="${k}" aria-label="${t}">${list.map(([key,name])=>`<option value="${esc(key)}" ${String(v)===String(key)?'selected':''}>${esc(name)}</option>`).join('')}</select>${I('chevron-down',13)}</label>`;
const pair=(a,b)=>div('pair',a+b);
function typeFields(v,deep=false,basicInk=''){
 return pick('font',v.font,[['Arial','Arial'],['Microsoft YaHei','微软雅黑'],['system-ui','系统黑体'],['SimSun','宋体'],['Georgia','Georgia'],['Courier New','Courier New'],['Arial Black','Arial Black']],'字体')+
 basicInk+typeFieldMetrics(v,!!basicInk)+
 div('typeActions',div('segments',['left','center','right'].map((a,i)=>ico('align:'+a,'align-'+a,['左对齐','居中对齐','右对齐'][i],v.align===a?'on':'')).join(''))+
 div('segments',ico('bold','bold','粗体 Ctrl B',v.weight>=700?'on':'')+ico('italic','italic','斜体',v.italic?'on':'')+ico('underline','underline','下划线',v.underline?'on':'')))+
 (deep?div('presets',[[16,24],[24,36],[48,56],[72,84]].map(([a,b])=>B('preset:'+a+':'+b,'',a+' / '+b,'','字号与行距 '+a+' / '+b)).join('')):'')
}
function typeFieldMetrics(v,together){
 const selected=sel.length===1&&one()?.id===v.id?one():null;
 const ordered=selected&&orderedSectionTypography(selected),shared=scope==='all'&&ordered;
 const linked=together&&selected&&textLayerWorkflow(v);
 const tip=linked||shared?'调字号会按当前比例调整行距。行距可单独输入，但不会锁定。':'';
 const units=ordered?'<small class="orderedTypeUnits">'+(shared?'共用字号、行距 · 保留单屏覆盖':'字号、行距 · 仅'+deviceNames[dev])+'，单位 px</small>':'';
 const sizeField=field('size',shared?shared.size:v.size,'字号','px',1,tip);
 const metrics=pair(pick('weight',v.weight,[[400,'常规'],[500,'中等'],[600,'半粗'],[700,'粗体'],[900,'特粗']],'字重'),tip?sizeField.replace('data-val="size"','aria-description="'+esc(tip)+'" data-val="size"'):sizeField)+
  pair(field('lh',shared?shared.lh:v.lh,'行距'),field('spacing',v.spacing,'字距','',.1));
 return together?div('taskTypeMetrics',units+metrics):units+metrics
}
function effects(v){return group('投影',(!v.shadow?`<div class="presetRow">${['柔和','悬浮','硬边'].map((t,i)=>B('shadow:'+i,'',t)).join('')}</div>`:pair(field('dx',v.dx,'X','px'),field('dy',v.dy??8,'Y','px'))+pair(field('blur',v.blur??22,'模糊'),color('ink',v.ink||'#000000','阴影颜色'))),ico('toggleFx',v.shadow?'minus':'plus',v.shadow?'移除投影':'添加投影'))}
function appearance(v,deep=false){
 return group(v.kind==='text'?'文字颜色':v.kind==='image'||openNativePath(v)?'外观':paintList(v).some(l=>l.enabled&&['fill','linear','radial'].includes(l.type))?'底层填充':'填充',pair(openNativePath(v)?label('开放路径 · 无填充','dim'):v.kind==='image'?field('r',v.r,'圆角','px'):color('color',v.color,'填充颜色'),field('opacity',v.opacity,'不透明度','%'))+
 (deep?div('range',`<input type="range" min="0" max="100" value="${v.opacity}" data-range="opacity" aria-label="不透明度滑杆">`):''),!deep?ico('details:quick','sliders-horizontal','展开常用描边与投影'):'')+
 (deep?group('描边',pair(color('edge',v.edge||'#151515','描边颜色'),field('stroke',v.stroke,'线宽','px')))+(v.kind==='text'?group('底色',pair(color('bg',v.bg,'背景色'),field('r',v.r,'圆角','px')),v.bg?ico('noBg','minus','清空底色'):''):'')+effects(v):'')
}
let railAppearanceShown='',railAppearanceDismissed='';
function railAppearanceKey(o=one()){
 return o&&doc&&!bench&&!master&&!partEdit?JSON.stringify([doc.id,pg().id,o.id,dev,scope,o.part||'',o.style||'']):''
}
function railAppearanceAvailable(o=one()){
 if(!requestedRail||requestedRail!==railAppearanceKey(o))return false;
 if(!doc||!o||sel.length!==1||o.locked||special||floating||fold||compare||focusMode||preview||bench||master||partEdit||separateBoards()||variant!=='rail'||innerWidth<1181||innerHeight<800)return false;
 const v=inspected(o);if(v.hidden||railAppearanceDismissed===railAppearanceKey(o))return false;
 return paintList(v).filter(l=>l&&Object.hasOwn(fxNames,l.type)).length>=2
}
function appearanceTaskActive(o=one()){
 if(special==='look')return !fold;
 return !!railAppearanceShown&&railAppearanceShown===railAppearanceKey(o)
}
function sameRailAppearanceContext(key){return !!key&&railAppearanceShown===key&&key===railAppearanceKey()}
function refreshRailAppearanceOnResize(){
 if(!doc||preview||editing||$('dialog[open]')||document.activeElement?.matches('#right input,#right textarea,#right select'))return false;
 if((railAppearanceAvailable()?railAppearanceKey():'')===railAppearanceShown)return false;
 render();return true
}
function typeWorkplaceAvailable(o,v,rail){
 return !rail&&!master&&!preview&&!separateBoards()&&v.kind==='text'&&!v.hidden&&!o.locked
}
// A shared base for direct edits and professional appearance.
function basicInkFields(v,task=false,inTask=false){
 const text=v.kind==='text',image=v.kind==='image';
 const fill=image?field('r',v.r,punchedPath(v)?'外框圆角':'圆角','px'):color('color',v.color,text?'文字颜色':'填充颜色');
 const ink=task&&text?fill.replace('</span>','</span><small class="taskInkLabel">字色</small>'):fill;
 const opacity=field('opacity',v.opacity,inTask?'整体不透明度':'不透明度','%',1,inTask?(text?'应用于整个文字对象（包括文字框和效果）':'应用于整个图像对象'):'');
 return inTask?div('taskSurface',ink+opacity):pair(ink,opacity)
}
function textLayerWorkflow(v){
 return v?.kind==='text'&&!bench&&!master&&!partEdit&&!separateBoards()
}
function textBoxFields(v){
 return pair(color('bg',v.bg||'transparent','文字框底色'),field('r',v.r,'框圆角','px'))+(v.bg&&v.bg!=='transparent'?B('noBg','','移除文字框底色','subaction'):'')
}
function textBoxProperties(v){
 const open=openDetail==='quick',title='文字框底色与圆角';
 return B('details:quick',open?'chevron-down':'chevron-right',title,'studioDisclosure taskBasicLook',title)+(open?div('inkExtra',textBoxFields(v)):'')
}
function inkControls(v,deep=false,task=false,inTask=false){
 const text=v.kind==='text';
 const stroke=pair(color('edge',v.edge||'#151515',text?'字形描边':'描边'),field('stroke',v.stroke,text?'字形描边':'描边','px'));
 const box=text?textBoxFields(v):'';
 if(deep)return stroke+box+effects(v);
 const expanded=openDetail==='quick';
 const details=punchedPath(v)?'外框描边与投影':task?(text&&inTask?'文字框、描边与投影':'常用描边与投影'):(text?'文字框与投影':'投影');
 const activeStroke=!task||v.stroke>0;
 const summary=B('details:quick',expanded?'chevron-down':'chevron-right',details+(v.shadow?' · 已开启':''),task?'studioDisclosure taskBasicLook':'studioDisclosure',details);
 const base=(inTask?'':basicInkFields(v,task))+(activeStroke?stroke:'');
 return (base?div('inkControls',base):'')+summary+(expanded?div('inkExtra',(activeStroke?'':stroke)+box+effects(v)):'')
}
function batchSizePanel(rail){
 if(rail)return "";
 const job=batchSizeContext();if(!job)return "";
 const values=job.nodes.map(o=>rawResolved(o).size),mixed=values.some(v=>v!==values[0]),screen="仅"+deviceNames[dev];
 return '<label class="field batchSize"><span class="batchSizeLabel">字号 <small>'+screen+'</small></span><input data-batch-size="'+esc(job.key)+'" aria-label="字号 · '+screen+'" title="只改选中文字的字号，保留行宽和行距" inputmode="decimal" value="'+(mixed?'':round(values[0]))+'"'+(mixed?' placeholder="混合"':'')+'><em>px</em></label>'
}
const taskGeometryOpen=new Set();
function pictureInspector(o,v,task=false,raster=false){
 const bound=photoAssetRecord(o),boundHere=bound&&boundPhotoEditable(o),eligible=photoEditAllowed(o),linked=eligible&&photoLinkOf(o);
 const relation=boundHere?B('photoPeers','link-2','共用原图 · '+photoAssetUses(photoAssetKey(o)).length+' 处','subaction photoRelation','查看同一张原图的使用位置','aria-haspopup="true"'):eligible?B('photoPeers','link-2',linked?'共用图片 · '+linked.length+' 处':'共用图片…',
  'subaction photoRelation',linked?'查看共用此图的位置，或解除此处关联':'与工程中的另一张图片共用素材，构图分别保留','aria-haspopup="true"'):'';
 const replace=bound?boundHere?B('replaceSharedPhoto','refresh-ccw','换共用图','subaction','各处换同一原图，各自取景不变'):'':linkedVectorModel(o)||vectorMasterRole(o)?'':linked?B('replaceSharedPhoto','refresh-ccw','换共用图','subaction','替换 '+linked.length+' 处图片 · 所有屏幕，保留各自构图'):
  B('replace','refresh-ccw',v.part?'替换此处':'换图','subaction',(v.part?'仅替换此处图片':'替换图片')+' · '+scopeText());
 const fields=(staticSvgImage.is(v.source)?svgStrokeControls(o,v):'')+(linkedVectorModel(o)||vectorMasterRole(o)?'':pick('fit',v.fit,[['cover','填满画框'],['contain','完整显示'],['fill','拉伸填满']],'图片显示方式'))+(v.fit==='cover'?'<div class="cropNav"><div class="cropSource" role="group" aria-label="拖动取景框" title="拖动白框调整构图"><img alt="" draggable="false" src="'+asset(v.source)+'"><i></i></div></div><div class="cropHint"><span>拖动白框取景</span>'+B('centerCrop','','居中')+'</div>':'');
 const actions=task?div('taskLine',replace+B('resetFit','maximize','原图比例','subaction','保持宽度，按图片原比例调整高度')):relation?div('taskLine',replace):'';
 const lbToggle=!bench&&!master&&!partEdit&&!o.locked?`<label class="layoutCheck imgLightboxCheck"><input type="checkbox" ${v.lightbox?'checked':''} data-a="toggleLightbox"><span>点击查看大图（灯箱预览）</span></label>`:'';
 const rolloverBlock=!bench&&!master&&!partEdit&&!o.locked
  ?'<div class="imgRolloverBox"><div class="animSub">图片按钮悬停换图 (PNG / GIF)</div>'+
   '<div class="imgRolloverRow">'+
    (v.hoverSource?'<img class="rollThumb" src="'+esc(asset(v.hoverSource))+'" alt="悬停形态">':'')+
    B('pickHoverImage','image-plus',v.hoverSource?'更换悬停图':'设置悬停图','subaction','鼠标悬浮在此图上时切换为另一张 PNG/GIF')+
    (v.hoverSource?ico('clearHoverImage','x','移除悬停图'):'')+
   '</div>'+
   (v.hoverSource?'<div class="imgRolloverRow" style="margin-top:5px">'+
    (v.activeSource?'<img class="rollThumb" src="'+esc(asset(v.activeSource))+'" alt="按下形态">':'')+
    B('pickActiveImage','mouse-pointer-click',v.activeSource?'更换按下图':'可选：按下图','quiet','鼠标按下时切换为第 3 形态图片')+
    (v.activeSource?ico('clearActiveImage','x','移除按下图'):'')+
   '</div><label class="layoutCheck"><input type="checkbox" '+(v.hoverSwapFade!==false?'checked':'')+' data-a="toggleHoverSwapFade"><span>悬停切换柔和淡入</span></label>':'')+
   '</div>':'';
 return group(linked||bound?'此处构图':editableVectorIdentity(o)?'可编辑矢量':'图像',fields+actions+lbToggle+rolloverBlock+(raster?basicInkFields(v,true,true):''),relation||(!task?replace:''))
}
function railTaskName(text,id){return '<span class="railTaskName" data-rail-task-subject="'+esc(id)+'" title="'+esc(text)+'">'+esc(text)+'</span>'}
function railTaskScope(text,why=text){return '<small class="railTaskScope" title="'+esc(why)+'">'+esc(text)+'</small>'}
function railClipTarget(group,{outer=false,parent=null}={}){
 const back=parent?ico('selectGroup:'+parent.id,'chevron-left','返回外层组 · '+parent.name,'railTaskBack','data-rail-task-return'):I('layers',15);
 const name=outer?group.name:'内层裁切组 · '+group.name;
 const effectSplit=compare&&!outer&&!!groupShadowSubject(group)?.owns;
 const status=compare?(effectSplit?'对照':'对照只读'):scope==='all'?'各屏共用':'共用 · 只读';
 const why='裁切与组外观各屏共用。'+(compare?(effectSplit?'蒙版在对照中只读；外观可改的项目见下。':'对照只读。'):scope==='all'?'':'当前仅'+deviceNames[dev]+'；切到「所有屏幕」修改。');
 return '<div class="target railTaskTarget">'+back+'<strong tabindex="-1">'+railTaskName(name,group.id)+'</strong>'+railTaskScope(status,why)+
  (compare?'':ico('objMenu','ellipsis',outer?'外层组操作':'普通组操作'))+'</div>';
}
function arrangeControls(count){
 const alignRow='<div class="presetRow arrangeRow">'+
  ico('arrange:left','align-start-vertical','左对齐')+
  ico('arrange:center','align-horizontal-justify-center','水平居中')+
  ico('arrange:right','align-end-vertical','右对齐')+
  ico('arrange:top','arrow-up-to-line','顶对齐')+
  ico('arrange:middle','align-vertical-justify-center','垂直居中')+
  ico('arrange:bottom','arrow-down-to-line','底对齐')+'</div>';
 const distRow=count>=3?'<div class="presetRow distRow">'+
  B('arrange:distH','between-vertical-start','水平等距')+
  B('arrange:distV','between-horizontal-start','垂直等距')+'</div>':'';
 return alignRow+distRow;
}
function mixedInspector(nodes,kinds){
 const labels={text:n=>n+' 层文字',image:n=>n+' 张图片',vector:n=>n+' 个可编辑矢量',rect:n=>n+' 个矩形',circle:n=>n+' 个椭圆',frame:n=>n+' 个画框',path:n=>n+' 条路径'};
 const vectors=nodes.filter(editableVectorIdentity).length;
 if(vectors){const images=kinds.get('image')-vectors;if(images)kinds.set('image',images);else kinds.delete('image');kinds.set('vector',vectors)}
 const types=Object.keys(labels).filter(k=>kinds.has(k)).map(k=>labels[k](kinds.get(k))).join(' · ');
 const writableAll=writable().length===nodes.length;
 const a=nodes.map(o=>inspected(o).opacity??100),varies=a.some(v=>v!==a[0]);
 const opacity=writableAll?(varies?
  '<label class="field"><span>不透明度</span><input data-val="opacity" aria-label="不透明度 · 混合值" inputmode="decimal" placeholder="混合" title="输入一个值会应用到所有选中对象"><em>%</em></label>':
  field('opacity',a[0],'不透明度','%',1,'应用到所有选中对象')):'';
 const arrange=writableAll?arrangeControls(nodes.length):'';
 const structure=frameSelectionMenu(true);
 const direct=punchButton();
 const locked=nodes.find(o=>o.locked||inspected(o).hidden);
 const maskMember=nodes.find(o=>groupMaskLabTouches([o.id]));
 const unresolved=!structure&&!direct&&maskMember?div('hint','「'+esc(itemName(maskMember))+'」属于路径蒙版结构。原位建框不会拆开裁切组。'):'';
 const status=separateBoards()||scope!=='all'?'仅'+deviceNames[dev]:'所有屏幕';
 const wrapBtn=writableAll&&!currentVirtualGroup()?B('wrapAutoLayout','layout-grid','用响应式布局框包裹','menuAction wrapAutoBtn','将所选对象装入支持横排/纵排/网格的响应式容器画框'):'';
 return '<div class="target railTaskTarget">'+I('layers',15)+'<strong>'+nodes.length+' 个对象</strong>'+railTaskScope(status)+
  ico('objMenu','ellipsis','选区操作')+'</div>'+plateInspector()+
  group('选区构成','<p class="hint">'+esc(types)+'</p>'+wrapBtn+structure+direct+unresolved,'','mixedSelectionInfo')+
  (writableAll?group('共同属性',opacity+arrange):group('共同属性','<p class="hint">'+
   (locked?'「'+esc(itemName(locked))+'」当前不可编辑。':'部分对象在当前范围不能编辑。')+'需要全部可编辑才显示共同控件。</p>'))+
  group('操作',B('duplicate','copy',selectionDuplicateLabel('复制选区'))+B('delete','trash-2',selectionRemovalLabel())+figureSlotMultiControls());
}
function inspector(rail=false){
 const o=one(),v=o&&inspected(o),count=sel.length,g=currentVirtualGroup();
 if(orderedSectionEditTask(o))return div('insBody railOrderedSetup',orderedSectionPanel(o));
 const tab=`<div class="insTop"><b>${master?'样式原版':'属性'}</b>${master?B('finishMaster','','完成','primary'):ico('panelMenu','settings-2','参数与工作区')}</div>`;
 if(partEdit?.geometry)return groupStructure.inspector(o,v);
 const outer=currentNestedClipGroup();
 if(outer)return tab+railClipTarget(outer,{outer:true})+nestedClipGroupPanel(outer);
 const owner=g&&nestedClipForPage()?.inner===g?nestedClipForPage().r:null;
 if(owner)return tab+railClipTarget(g,{parent:owner})+clipWorkspaceGroupProperties(g);
 if(g){
  const m=typeof groupMacroMetrics==='function'?groupMacroMetrics():null;
  const macro=m?group('宏观变换与缩放',
   div('segments groupModeTabs',[['resize','约束拉伸'],['scale','等比缩放']].map(([k,t])=>B('groupResizeMode:'+k,'',t,groupResizeMode===k?'on':'',k==='resize'?'拉伸宽高时保留圆角、高光与字号比例':'连同字号、圆角、描边与投影一起等比放大缩小')).join(''))+
   pair(
    `<label class="field"><span>W</span><input type="number" min="16" max="4000" value="${m.w}" data-group-macro="w" aria-label="整组宽度 px"><em>px</em></label>`,
    `<label class="field"><span>H</span><input type="number" min="12" max="4000" value="${m.h}" data-group-macro="h" aria-label="整组高度 px"><em>px</em></label>`
   )+
   '<p class="hint">'+(groupResizeMode==='resize'?'拖动选框四角/四边可自由拉长拉宽，自动保持高光与圆角协调；按住 Alt 可临时等比缩放。':'拖动选框四角可连同字号、圆角、描边与阴影整体等比缩放。')+'</p>',
   label(m.memberCount+' 层','count'))+
   (m.shapeCount?group('统一圆角',
    `<label class="field wideField"><span>外框圆角</span><input type="number" min="0" max="300" value="${m.outerR??0}" data-group-macro="r" aria-label="整组统一外框圆角 px"><em>px</em></label>`+
    div('groupRadiusRow',B('groupRadius:dec','','-2','groupChipBtn','所有多层圆角同步减小')+B('groupRadius:inc','','+2','groupChipBtn','所有多层圆角同步增大')+B('groupRadius:pill','','胶囊','groupChipBtn','一键设为协调胶囊圆角')+B('groupRadius:sharp','','直角','groupChipBtn','一键归零圆角'))+
    '<p class="hint">修改外框圆角时，内层高光与嵌套框会自动按边距同心缩放圆角。</p>'):''):'';
  const groupActs=group('分组操作',
   div('groupActRow',
    (!g.structure&&!groupMaskLabOwnsGroup(g)?B('enterGroupIso','folder-open','进入组内','groupChipBtn','进入组内隔离编辑（或直接双击画布）'):'')+
    B('renameGroup','pencil','重命名','groupChipBtn')+
    B('ungroupRegular','layers','取消编组','groupChipBtn','解开此组（Ctrl+Shift+G）')
   )+(g.parentGroup?B('ejectGroupParent','corner-up-left','移出外层组','menuAction'):''));
  return tab+'<div class="target">'+I('layers',15)+'<strong>'+esc(g.name)+'</strong>'+(compareClipReadOnlyGroup()?'':ico('objMenu','ellipsis','普通组操作'))+'</div>'+
   div('insBody',(clipWorkspaceGroupProperties(g)||groupStructure.groupPanel(g)||'')+macro+groupActs);
 }
 const nested=nestedClipSelectionIntent();if(nested)return tab+nestedClipSelectionPanel(nested);
 if(!v)return tab+pageSetup();
 if(count>1){
  const checked=new Set(sel),nodes=sceneItems().filter(n=>checked.has(n.id)),kinds=new Map();
  for(const n of nodes)kinds.set(n.kind,(kinds.get(n.kind)||0)+1);
  if(nodes.length===count&&kinds.size>1)return tab+mixedInspector(nodes,kinds);
 }
 if(count>1)return tab+plateInspector()+group(count+' 个对象',batchSizePanel(rail)+(!rail&&phoneTypeSelection()?div('taskLine',B('phoneTypePreview','type','手机排版起点…','subaction')):'')+arrangeControls(count)+B('wrapAutoLayout','layout-grid','用响应式布局框包裹','menuAction wrapAutoBtn','将所选对象装入支持横排/纵排/网格的响应式容器画框')+punchButton())+appearance(v)+group('操作',B('duplicate','copy',selectionDuplicateLabel('复制选区'))+B('delete','trash-2',selectionRemovalLabel())+figureSlotMultiControls(),(canMakeVirtualGroup()||mixedLayoutAttempt())?ico('objMenu','ellipsis','选区操作'):'');
 const text=v.kind==='text',st=doc.styles[v.style],hasLocal=Object.keys(v.variants?.[dev]||{}).length>0;
 const title=`<div class="target">${I(editableVectorIdentity(o)?'pen-tool':kindIcon[v.kind],15)}<strong>${esc(itemName(v))}</strong>${!master&&hasLocal&&!o.locked?deviceOrigin(o):''}${ico('objMenu','ellipsis','对象操作')}</div>`;
 if(compareClipReadOnlySource(o))return tab+'<div class="target">'+I(kindIcon[o.kind],15)+'<strong>'+esc(itemName(o))+'</strong></div>'+
  group('轮廓',clipWorkspaceRoleProperties(o)+'<p class="hint">'+compareClipReadOnlyNote+'</p>');
 if(o.locked)return tab+title+group('已锁定',B('lock:'+o.id,'lock-open','解锁图层','outline'));
 const style=master?masterIntro(o):st?`<div class="bind">${B('master:'+o.style,'link-2',esc(st.name)+(localFields(o).length?' · 有覆盖':''),'','编辑样式原版')}${ico('styleMenu','chevron-down','关联与局部修改')}</div>`:'';
 const position=treePositionOwned(o)?treeSideTransform(o)||div('hint','位置由上级排版决定'):pair(field('x',v.x,'X'),field('y',v.y,'Y'));
 const orderedLine=orderedSectionPhoneLine(o,v),widthState=lineWidthState(o,v),widthField=orderedLine?
  scope==='device'&&orderedLine.max!=null?field('w',orderedLine.fixed??v.w,'行宽','px',1,'仅手机固定行宽 · 1–'+orderedLine.max+' px',orderedLine.fixed==null?'auto':'fixed'):
   div('hint orderedTextLineRead','行宽 '+round(v.w)+' px · '+(orderedLine.fixed!=null?'仅手机固定':'由画框决定')):
  (o.responsiveColumn?.enabled||o[treeRule])?div('hint','当前宽 '+round(v.w)+' px'):widthState?field('w',v.w,'行宽',widthState!=='auto'?'px':'',1,'',widthState):field('w',v.w,'W');
 const dimensions=pair(widthField,o[treeRule]?div('hint','当前高 '+round(v.h)+' px'):field('h',v.h,'H','',1,v.kind==='frame'&&v.frameFitH&&!v.flow&&v.h>rawResolved(o).h?'为保留内容，实际高度至少 '+round(v.h)+' px':''))+pair(field('rotation',v.rotation,'@rotate-cw','°'),v.kind==='text'?B('editText','text-cursor','编辑文字','inlineEdit','编辑正文 · '+scopeText()):v.kind==='image'?B('resetFit','maximize','原图比例','inlineEdit','保持宽度，按图片原比例调整高度'):field('r',v.r,'@radius','px')),ratio=ico('ratio',o.ratio?'lock':'lock-open','锁定宽高比',o.ratio?'on':'');
 const geoPanel=group('变换',position+dimensions,lineControl(o,v)+frameSizeChoice(o)+(activeFrameScale()?ico('scaleContents','lock','返回仅调整画框','on'):ratio),'transformBlock');
 const ordinaryHead=clipWorkspaceRoleProperties(o)+groupStructure.memberPanel(o)+style+binding(o)+figureSlotControls(o),typeWork=typeWorkplaceAvailable(o,v,rail);
 const compact=!master&&!rail&&!bench&&!separateBoards()&&['text','rect','circle','image','frame'].includes(v.kind);
 const glyphWorkflow=textLayerWorkflow(v);
 const more=openDetail==='quick'&&!glyphWorkflow?div('inlineMore',inPlace(v)):'';
 const shell=workShellSubject()===o;
 const shellReuse=shell?div('workShellReuse',
  (master?'':group('链接与动效',motionUI(v,false,true)))+
  reuseSection(o)+objectAccess(o)):'';
 const task=!rail&&!bench&&!master&&!preview&&!partEdit&&!separateBoards()&&!v.hidden&&['text','image','path'].includes(v.kind);
 if(task){
  const childLay=typeof childLayoutPanel==='function'?childLayoutPanel(o,v):'';
  const raster=v.kind==='image'&&!punchedPath(o)&&!staticSvgImage.is(v.source)&&(/^(?:[a-z][a-z0-9_\-]*$|data:image\/(?:png|jpeg|gif|webp);base64,)/i.test(v.source||''));
  const inTask=text||raster;
  const editTextAction=B('editText','text-cursor','编辑文字','inlineEdit','编辑正文 · '+scopeText());
  const lineEdit=orderedLine?lineControl(o,v):'';
  const lineFields=orderedLine?(lineEdit?pair(widthField,lineEdit):widthField)+
   '<small class="orderedTextLineNote">'+(scope==='device'?orderedLine.max==null?'此页手机宽度还不能核验。':(orderedLine.fixed!=null?'当前 ':'随框 ')+round(v.w)+' px；固定宽上限 '+orderedLine.max+' px。':'设手机固定行宽用「仅手机」；共用文字框宽在桌面修改。')+'</small>':pair(widthField,lineControl(o,v));
  const textQuickFx=text&&!o.locked&&!bench&&!master&&!partEdit?div('studioQuickFx cols2 textInlineFx',[['textLinear','+ 文字渐变','给字形添加渐变填充'],['textShadow','+ 字形投影','给字形添加外投影']].map(([k,t,tip])=>B('quickFx:'+k,'',t,'studioQuickBtn',tip)).join('')):'';
  const typography=group('文字',div('taskLine',editTextAction+B('special:type','','排版 '+I('sliders-horizontal',14),'subaction','字符与段落'))+typeFields(v,false,text?basicInkFields(v,true,true):'')+textQuickFx+lineFields+treeSideTitleControl(o),'','typeWorkplace');
  // The same photo source, crop gesture and editing controls as the standard inspector.
  const crop=punchedPath(o)&&compoundPicture(o)?holePanel(o):v.kind==='image'?pictureInspector(o,v,true,raster):'';
  const vector=v.kind==='path'?div('taskVector',appearance(v)+pathEditControl(v)+compoundPathControls(o)+more):'';
  const taskHead='<div class="taskTools" data-task-tools="'+v.kind+'">'+(text?typography:v.kind==='image'?crop:vector)+'</div>';
  const open=shell||taskGeometryOpen.has(v.kind),sizes=round(v.w)+' × '+round(v.h);
  const collapse=shell?'':B('toggleTaskGeometry',open?'chevron-down':'chevron-right','尺寸与旋转 <small>'+sizes+'</small>','taskGeoToggle','尺寸与旋转','aria-expanded="'+open+'"');
  const sizeFields=text?pair(field('h',v.h,'H'),field('rotation',v.rotation,'@rotate-cw','°')):
   v.kind==='image'?pair(widthField,field('h',v.h,'H'))+field('rotation',v.rotation,'@rotate-cw','°'):dimensions;
  const taskGeo=div('taskGeometry transformBlock',position+collapse+(open?group(shell?'尺寸与旋转':'',sizeFields,ratio):''));
  const ink=div('taskAppearance',v.kind==='path'?studioMaterials(v,false,true):(glyphWorkflow?textBoxProperties(v):inkControls(v,false,true,inTask))+studioMaterials(v,true,true));
  const rest=shell?shellReuse:quickPanel(v,true,v.kind==='path',false)+objectAccess(o);
  return title+(shell?div('workShellScope',esc(appearanceEditScope(o))):'')+
   div('insBody taskInspector',ordinaryHead+plateRoutePanel(o)+childLay+taskHead+ink+taskGeo+rest)
 }
 if(shell){
  const quickFx=!o.locked&&['frame','rect','circle'].includes(v.kind)?div('studioQuickFx',[['linear','+ 渐变','添加线性渐变'],['radial','+ 径向','添加径向渐变'],['shadow','+ 投影','添加外投影'],['backdrop','+ 毛玻璃','添加背景模糊（透光毛玻璃）']].map(([k,t,tip])=>B('quickFx:'+k,'',t,'studioQuickBtn',tip)).join('')):'';
  const childLay=typeof childLayoutPanel==='function'?childLayoutPanel(o,v):'';
  const objPane=div('workShellObjectPane',
   (v.kind==='embed'?embedInspectorUI(o,v):'')+
   geoPanel+
   (v.kind==='frame'?frameArrangement(v):childLay)+
   (typeof layerCssClassUI==='function'?layerCssClassUI(o,v):'')+
   quickFx+
   (v.kind==='embed'?'':inkControls(v))+
   treeLinkReturnMarkup(one()));
  return title+div('workShellScope',esc(appearanceEditScope(o)))+
   div('insBody modularInspector',ordinaryHead+plateRoutePanel(o)+objPane+shellReuse);
 }
 const content=(bench&&v.kind==='text'?group(roleNames[o.role]||'文字框',pair(color('bg',v.bg||'#ffffff','文字框底色'),field('r',v.r,'圆角','px'))):'')+
 (text?group('文字',typeFields(v,false,rail&&glyphWorkflow?basicInkFields(v,true,true):''),B('special:type','','排版 '+I('sliders-horizontal',14),'subaction','字符与段落')+treeSideTitleControl(o),typeWork?'typeWorkplace':''):v.kind==='image'?pictureInspector(o,v):v.kind==='embed'?embedInspectorUI(o,v):'')+
 (rail&&glyphWorkflow?textBoxProperties(v):compact?studioMaterials(v,true)+inkControls(v)+geoPanel:appearance(v)+more+(master||rail?'':geoPanel))+(rail?'':quickPanel(v,compact)+objectAccess(o));
 if(!rail)return (master?tab:'')+title+div('insBody',ordinaryHead+content);
 const geometry=div('railTransformDock',div('railPosition transformBlock',position)+'<details class="railTransform"><summary>变换 '+I('chevron-down',14)+'</summary>'+group('',dimensions,ratio,'transformBlock')+'</details>');
 return div('pro railAppearance',div('railAppearanceHead',B('closePro','arrow-left','返回属性','studioBack')+title+ordinaryHead)+div('proBody',geometry+fxEditor(v,true)+content))
}
function masterIntro(o){
 const names={size:'字号',color:'颜色',weight:'字重',lh:'行距',opacity:'不透明度',font:'字体',spacing:'字距',align:'对齐',bg:'底色',shadow:'投影'};
 const own=localFields(o).map(k=>names[k]||'外观');
 return `<div class="master"><strong>${esc(doc.styles[master].name)}</strong><p>${own.length?'此处单独设置了'+[...new Set(own)].join('、')+'，保留这些值。':'修改的属性将同步到关联位置。'}</p></div>`
}
function appearanceEditScope(o){
 const deviceLabel=d=>deviceNames[d]||'当前画板',ref=identityOf(o);
 return master?'样式原版 · 共用外观':partEdit?.geometry?'结构原版 · 所有屏幕':partEdit
   ?'原版 · '+(partEdit.context.dev?'仅'+deviceLabel(partEdit.context.dev)+'外观':'共用外观')
   :bench?'样式设计 · 当前画板':separateBoards()?'独立画板 · '+deviceLabel(dev)
   :(ref?'本处':'本页')+' · '+(scope==='device'?'仅'+deviceLabel(dev):deviceOnlyRoot(o)?'本部件外观':'所有屏幕');
}
function appearanceSubject(o,v){
 const kind=kindIcon[v.kind],name=itemName(v),ref=identityOf(o),style=doc.styles[o.style];
 const source=master||bench?'':ref?ref.type+' · '+ref.master.name:style?'样式 · '+style.name:'';
 const editScope=appearanceEditScope(o);
 const local=!bench&&!master&&!separateBoards()&&Object.keys(o.variants?.[dev]||{}).length>0;
 return div('proIdentity',div('proObjectName',I(kind,15)+'<strong title="'+esc(name)+'">'+esc(name)+'</strong>')+
   (source?'<small class="proObjectSource" title="'+esc(source)+'">'+esc(source)+'</small>':'')+
   div('proObjectScope',label(editScope)+(local?label('当前屏有覆盖','proObjectOverride'):'')))
}
function professional(){
 let o=one();if(!o||sel.length!==1||!special||o.locked)return '';
 let v=inspected(o),ty=special==='type'&&v.kind==='text';
 return dockHeader(ty)+`${fold?'':(ty?"":appearanceSubject(o,v))+div('proBody',(ty?div('target',I(kindIcon[v.kind],15)+label(itemName(v))):'')+(master?masterIntro(o):'')+(ty?group('字符',typeFields(v,true))+(textLayerWorkflow(v)?group('文字颜色',basicInkFields(v)):appearance(v))+(master?'':group('正文 · '+scopeText(),`<textarea id="copy" rows="3" spellcheck="false">${esc(drafts.get(o.id)??v.text)}</textarea><div class="copyActions">${B('discardCopy','','取消')}${B('applyCopy','','应用正文','outline')}</div>`)):fxEditor(v)) )}`
}
const noCanvasItems=()=>!sceneItems().some(o=>onStaticBoard(o));
function firstCanvasIntent(){
 if(bench||compare||guide||partEdit||!noCanvasItems())return '';
 return ['text','frame'].includes(tool)?tool:tool==='image'&&samePhotoContext(photoPlacement)?'image':''
}
function firstCanvasControls(){
 const intent=firstCanvasIntent();
 if(intent){
  const gesture={text:'点一下画布，开始写字',frame:'拖出画框，或点一下放置',image:'点一下放图片，或拖出大小'}[intent];
  return '<div class="starter starterIntent"><div role="status" id="firstCanvasGesture"><strong>'+gesture+'</strong><small>Enter 放置 · Esc 返回</small></div></div>'
 }
 return tool==='select'&&!guide&&noCanvasItems()?`<div class="starter"${globalThis.firstSitePaperStep?.()?' hidden':''}>${B('tool:text','type','写文字')}${B('tool:image','image','放图片')}${B('tool:frame','frame','画框')}</div>`:''
}
function syncFirstCanvasIntent(board){
 if(firstCanvasIntent()){
  board.tabIndex=0;board.setAttribute('aria-describedby','firstCanvasGesture')
 }else if(board.getAttribute('aria-describedby')==='firstCanvasGesture'){
  board.removeAttribute('aria-describedby');board.removeAttribute('tabindex')
 }
}
function paint(){
 if(!doc||preview||!$('#board'))return;const review=currentColumnTrial();if(review)return paintColumnTrial(review);composeActive();
 const well=$('#well'),board=$('#board'),cw=width(),ch=height();
 if(!bench)pageCamera(well,board,cw,ch);else{
 const base=Math.min((well.clientWidth-56)/cw,(well.clientHeight-58)/Math.min(ch,dev===2?844:900));scale=zoom||Math.min(base,partEdit?.geometry?1.6:1);
 board.style.cssText=`width:${cw}px;height:${ch}px;background:${partEdit?.paper??pg().bg};transform:translate(-50%,-50%) translate(${pan[0]}px,${pan[1]}px) scale(${scale});--inv:${1/scale}`;
 if(!compare&&ch*scale>well.clientHeight){const max=(ch*scale-well.clientHeight)/2+28;pan[1]=clamp(pan[1],0,2*max);board.style.transform='translate(-50%,-50%) translate('+pan[0]+'px,'+(max-pan[1])+'px) scale('+scale+')'}
 }
 if(compare)paintPair(well,board);else{$('#other').hidden=true;$('#viewNames').innerHTML=''}
 board.innerHTML=pageArt(pg(),dev,true)+(showGrid?'<div class="grid"></div>':'')+
 sel.map(k=>sceneItems().find(o=>o.id===k)).filter(o=>o&&!resolved(o).hidden&&!o.locked).map(o=>{
 const p=resolved(o),a=pathEditingLayer(o)?editPathBounds(o,p):p;const handleList=['frame','rect','circle','image','embed'].includes(o.kind)?['nw','ne','sw','se','n','s','w','e']:['nw','ne','sw','se'];return `<div class="bbox ${sel.length>1?'groupMemberBox':''}" style="left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px;transform:rotate(${a.rotation}deg)">${sel.length===1&&!pathEditingLayer(o)&&!o.responsiveColumn?.enabled&&!o[treeRule]&&!treePositionOwned(o)&&!(orderedSectionPhoneLine(o,p)&&scope!=='device')?handleList.map(h=>`<b data-handle="${h}"></b>`).join(''):''}${sel.length===1?lineGrip(o,a)+gradientAxis(a):''}</div>`}).join('')+(pathEditingLayer(one())?pathCanvasOverlay(one()):'')+firstCanvasControls()+linkOpeningMarkup();
 syncFirstCanvasIntent(board);
 drawInlineRecovery();
 paintGroupScaleBox(board);paintNestedClipSelection(board);
 markOccupiedFrames();$('.zoom').textContent=Math.round(scale*100)+'%';well.dataset.tool=tool;stageExtras();pageExtras();paintPhotoPlacement();paintVectorTools();sharedLayoutPaint();paintPartPoint();syncGroupShadowCompareColor();syncTreeRoleCue();
}
// Finish a canvas text edit without rebuilding the inspector, layer controls,
// or any element that the same pointer sequence may already be pressing.
function refreshInlineText(o,el){
 const p=pg(),well=$('#well'),board=$('#board');if(!well||!board||!el.isConnected)return;
 composeActive();
 const byId=new Map(p.layers.map(n=>[n.id,n]));
 function projectInto(host,d,field){
  for(const node of $$('[data-'+field+']',host)){
   const n=byId.get(node.dataset[field]);if(!n)continue;
   const a=resolved(n,d);
   if(n===o){
    // Rebuild the edited glyph contents through the same appearance renderer.
    const tpl=document.createElement('template');tpl.innerHTML=object(o,d,true);
    const next=tpl.content.firstElementChild;if(next){
     node.style.cssText=next.style.cssText;node.className=next.className;
     node.replaceChildren(...next.childNodes)
    }
   }else Object.assign(node.style,{left:a.x+'px',top:a.y+'px',width:a.w+'px',height:a.h+'px'})
  }
 }
 if(compare)paintPair(well,board,(mirror,d)=>{
  if(paintMaskedReference(mirror,p,d))frameRefs(mirror,d);
  else projectInto(mirror,d,'mirror')
 });
 else if(!bench)pageCamera(well,board,width(),height());
 else board.style.height=height()+'px';
 projectInto(board,dev,'obj');
 const v=resolved(o);
 if(sel.length===1&&one()===o){
  const box=$('.bbox',board);if(box)Object.assign(box.style,{left:v.x+'px',top:v.y+'px',width:v.w+'px',height:v.h+'px'});
  for(const key of ['x','y','w','h']){
   const input=$('#right [data-val="'+key+'"]');
   if(input&&input.dataset.lineWidth!=='auto'&&input.value===input.defaultValue&&input!==document.activeElement){input.value=String(v[key]);input.defaultValue=input.value}
  }
  const labelNode=$('#right .target strong,.proBody .target > span');
  if(labelNode)labelNode.textContent=itemName(v);
  const copy=$('#copy');if(copy&&!drafts.has(o.id)&&copy!==document.activeElement)copy.defaultValue=copy.value=v.text
 }
 for(const button of $$('[data-a="select:'+o.id+'"]')){
  const name=itemName(v),word=$('span:last-child',button);if(word)word.textContent=name;button.title=name
 }
 const footer=$('.pageEnd',well),footHeight=footer&&$('span',footer);
 if(footHeight)footHeight.textContent=height()+' px';
 updateStatus()
}
function render(lessonFocus=''){
 cancelStaleGroupShadowCompareColor();syncSideReadingReview();
 if(guideIntroPlacement&&!guideIntroArmed())clearGuideIntroPlacement();
 clearTapPlayer();syncPhotoPlacement();syncPartPoint();syncShelfDropOutline();syncPaperColorJob();if(!doc)return;syncPointTypeRun();resetVectorOnContext();syncGradient();alignLesson();syncTreeArrangement();syncEditorialSetup();syncOuterOrderDraft();dismiss();composeActive();cullStyleMasterReturn();
 if(columnPreparation?.ordered?.saved&&(preview||!currentColumnPreparation(one())))columnPreparation=null;
 if(preview)return drawPreview();
 const selectedGroup=currentVirtualGroup();const visible=(selectedGroup?activeVirtualMembers(selectedGroup).map(o=>o.id):sel).filter(k=>sceneItems().some(o=>o.id===k&&!resolved(o).hidden));
 if(visible.length!==sel.length||visible.some((k,i)=>k!==sel[i])){sel=visible;special=master='';restoreVirtualFocus(selectedGroup?.id);syncGradient();resetVectorOnContext()}
 const lastObject=$('#right')?.dataset.inspected,selectionKey=pg().id+':'+sel.join(',');
 const oldRail=railAppearanceShown,context=railAppearanceKey(),oldGeometry=$('.railAppearance .railTransform')?.open||false;
 const stackY=$('.studioStack')?.scrollTop||0,openedBasics=$('.proBasic[open]')?.dataset.appearanceSubject;
 const freshLayerOverview=seedLayerOverview();
 const priorRight=$('.insBody'),leftY=freshLayerOverview?0:$('.layerRows')?.scrollTop||0,rightY=priorRight?.scrollTop||0,proY=$('.proBody')?.scrollTop||0;
 if(requestedRail!==context||special)requestedRail='';
 if(railAppearanceDismissed&&context!==railAppearanceDismissed)railAppearanceDismissed='';
 railAppearanceShown=railAppearanceAvailable()?context:'';
 document.title=doc.name+' · Webcraft';
 const trial=currentColumnTrial(),pro=!trial&&professional(),detached=pro&&floating,shell=workShellCurrent();
 trimSharedLayoutJob();syncNativePhoneOrder();linkOpeningInspection=inspectLinkOpening();
 app.innerHTML=`<main class="editor ${partEdit?'inMaster':''} ${focusMode?'focus':''} ${variant}${shell?' workShellBase':''}"${shell?' data-work-shell-drawer="'+shell.drawer+'"':''}>${toolbarTop()}<aside id="left">${workShellLayers(shell)}${left()}</aside><main class="stage">${stage()}</main><aside id="right"${shell?.o?' data-work-shell="'+shell.view+'"':''}>${workShellTasks(shell)}${v1AuthorReviewPanel()}${sideReadingReviewPanel()}${orderedPageReviewPanel()}${pro&&!floating?div('pro',pro)+(fold?inspector():''):trial?div('insBody',trial.v1TextPage?v1TextPageTrialPanel(trial):trial.gallery?treeGalleryTrialPanel(trial):trial.phoneNative?nativePhoneOrderTrialPanel(trial):trial.mixed?mixedTrialPanel(trial):trial.editorial?editorialPairPanel(trial.frame):trial.tree?responsiveTreePanel(trial.frame):responsiveColumnPanel(trial.frame)):inspector(!!railAppearanceShown)}</aside>${detached?div('pro floating',pro):''}</main>`;
 $('#right').dataset.inspected=selectionKey;
 const basics=$('.proBasic');if(basics&&openedBasics===basics.dataset.appearanceSubject)basics.open=true;
 updateStatus();paint();fitThumb();positionFloat();coach();setupCrop();setupPaperCrop();setupMask();setupRailPositionPointer();workspaceReady();lessonRefresh(lessonFocus);if(guide===3&&$('.shine input'))$('.shine input').scrollIntoView({block:'nearest'});
 if(railAppearanceShown&&oldRail===railAppearanceShown&&oldGeometry)$('.railAppearance .railTransform').open=true;
 for(let [q,y] of [['.studioStack',stackY],['.layerRows',leftY],['.insBody',lastObject!==selectionKey||!!priorRight?.classList.contains('railOrderedSetup')!==!!$('.railOrderedSetup')?0:rightY],['.proBody',lastObject!==selectionKey||oldRail!==railAppearanceShown?0:proY]])if($(q))$(q).scrollTop=y;
 if(trial)columnTrialInert();
 settleSelection();paintOrigins();syncCrossDeviceTextMarks();if(typeof syncCanvasCursorStyle==='function')syncCanvasCursorStyle();
}
function setupCrop(){
 const src=$('.cropSource'),pic=src?.querySelector('img');
 if(!pic)return;
 const ready=()=>{
  if(!src.isConnected||!pic.naturalWidth)return;
  const v=resolved(one()),ratio=pic.naturalWidth/pic.naturalHeight,box=v.w/v.h,frame=$('i',src);
  const fw=Math.min(1,box/ratio),fh=Math.min(1,ratio/box);
  src.style.width=Math.min(src.parentElement.clientWidth,ratio*148)+'px';
  src.style.aspectRatio=ratio;
  frame.style.cssText=`width:${fw*100}%;height:${fh*100}%;left:${(1-fw)*(v.focus??50)}%;top:${(1-fh)*(v.focusY??50)}%`;
  const fixed=fw>.999&&fh>.999;
  src.classList.toggle('fixed',fixed);
  $('.cropHint span').textContent=fixed?'原图完整显示':'拖动白框取景';
  $('.cropHint button').hidden=fixed;
  src.onpointerdown=e=>{
   if(fixed||e.button!==0)return;
   e.preventDefault();
   const snap=snapshot(),r=src.getBoundingClientRect(),o=one();
   const shift=(ev)=>{
    for(const [axis,p,k,size,side] of [['left',ev.clientX-r.left,'focus',r.width,fw],['top',ev.clientY-r.top,'focusY',r.height,fh]]){
     if(side>=1)continue;
     const n=round(clamp((p/size-side/2)/(1-side)*100,0,100));
     write(o,k,n);frame.style[axis]=(1-side)*n+'%'
    }
    paint()
   };
   const b=frame.getBoundingClientRect(),inside=e.target===frame,ox=inside?b.x+b.width/2-e.clientX:0,oy=inside?b.y+b.height/2-e.clientY:0;
   if(!inside)shift(e);
   gesture(e,(x,y,ev)=>shift({clientX:ev.clientX+ox,clientY:ev.clientY+oy}),(m,c)=>{if(m||!inside)finishGesture(snap,c)})
  }
 };
 if(pic.naturalWidth)ready();else pic.onload=ready
}
let compactAppearanceWindow=null;
function appearanceParking(well,stage,w,h,prior){
 const vv=window.visualViewport,L=vv?.offsetLeft??0,T=vv?.offsetTop??0,R=L+(vv?.width??innerWidth),B=T+(vv?.height??innerHeight);
 const safe={l:Math.max(L+6,stage.left+10),r:Math.min(R-6,stage.right-10),t:Math.max(T+6,stage.top+10),b:Math.min(B-6,stage.bottom-10)};
 const occupied=[];
 for(const [id,side] of [['#board',duo.indexOf(dev)],['#other',1-duo.indexOf(dev)]]){
  const paper=$(id);if(!paper||paper.hidden||side<0)return null;
  const a=paper.getBoundingClientRect(),v=comparisonPane(well,side);
  const l=Math.max(safe.l,Math.max(a.left,stage.left+v.L-6)-9),r=Math.min(safe.r,Math.min(a.right,stage.left+v.L+v.W+6)+9),
   t=Math.max(safe.t,Math.max(a.top,stage.top+v.T-6)-9),b=Math.min(safe.b,Math.min(a.bottom,stage.top+v.T+v.H+6)+9);
  if(r>l&&b>t)occupied.push({l,r,t,b})
 }
 const fits=(x,y)=>x>=safe.l&&y>=safe.t&&x+w<=safe.r+.01&&y+h<=safe.b+.01&&
  !occupied.some(r=>x<r.r&&x+w>r.l&&y<r.b&&y+h>r.t);
 if(prior&&fits(...prior))return prior;
 const xs=[safe.l,safe.r-w,...occupied.flatMap(r=>[r.r,r.l-w])],ys=[safe.t,safe.b-h,...occupied.flatMap(r=>[r.b,r.t-h])];
 return ys.sort((a,b)=>b-a).flatMap(y=>xs.slice().sort((a,b)=>b-a).filter(x=>fits(x,y)).map(x=>[x,y]))[0]||null
}
function prepareCompactAppearance(f,well,view){
 const active=f.querySelector('.proBody > .fxActiveBlock'),stack=f.querySelector('.proBody > .fxStackBlock');
 const eligible=compare&&!bench&&!master&&!partEdit&&!fold&&special==='look'&&duo.length===2&&duo.includes(dev)&&
  !!stack&&!!active?.classList.contains('compactProEffect');
 const old=compactAppearanceWindow,same=old?.owner===doc&&old.page===pg()&&old.dev===dev&&old.scope===scope&&old.pair===duo.join('.');
 const context={owner:doc,page:pg(),dev,scope,pair:duo.join('.'),compact:false,spot:null};
 if(!eligible||fxPos&&!same){f.classList.remove('compactProWindow');compactAppearanceWindow=context;return null}
 if(fxPos&&!old.compact){f.classList.remove('compactProWindow');return null}
 f.classList.add('compactProWindow');
 const r=f.getBoundingClientRect(),body=f.querySelector('.proBody');
 const fitsControls=r.width>=422&&r.height>=212&&Math.max(stack.offsetHeight,active.offsetHeight)<=body.clientHeight+1;
 const spot=!fxPos&&fitsControls?appearanceParking(well,view,r.width,r.height,same?old.spot:null):null;
 if(!fitsControls||!spot&&!fxPos){f.classList.remove('compactProWindow');compactAppearanceWindow=context;return null}
 compactAppearanceWindow={...context,compact:true,spot:same&&fxPos?old.spot:spot};return spot
}
function positionFloat(keepLayout=false){
 const f=$('.pro.floating'),well=$('#well');if(!f||!well)return;
 const view=well.getBoundingClientRect(),parked=keepLayout?null:prepareCompactAppearance(f,well,view);
 if(parked){f.style.left=parked[0]+'px';f.style.top=parked[1]+'px';return}
 const w=f.offsetWidth,h=f.offsetHeight;
 let [x,y]=fxPos||[view.right-w-14,view.top+10];
 if(!fxPos){
  const obj=$('#board [data-obj].selected')?.getBoundingClientRect();
  if(obj&&obj.right>x-12&&obj.left<x+w+12&&obj.bottom>y-12&&obj.top<y+h+12){
   if(obj.right+12+w<=innerWidth-6)x=Math.max(x,obj.right+12);
   else if(obj.left-w-12>=6)x=Math.max(6,Math.min(view.left+12,obj.left-w-12));
   else if(obj.bottom+12+h<=innerHeight-6)y=obj.bottom+12;
   else if(obj.top-h-12>=6)y=obj.top-h-12
  }
 }
 f.style.left=clamp(x,6,innerWidth-w-6)+'px';f.style.top=clamp(y,6,innerHeight-h-6)+'px'
}
function coach(){
 if(!guide||!$('#coach'))return;
 const paused=guide<0,n=Math.abs(guide),writing=!!editing;
 let steps=['','选画框工具，拖出海报的底色。','选文字工具，点画布写标题。','在右栏把标题的字号改大。','拖动标题，找到合适的位置。','完成了，接下来可以自由设计。'];
 if(tool==='frame')steps[1]='按住鼠标拖出底色，松开完成。';
 if(tool==='text')steps[2]='在底色上点一下，写下标题。';
 if(writing)steps[2]='输入标题，按 Enter 完成。';
 if(n>2&&n<5&&one()?.kind!=='text')steps[n]='先选中标题，或按 T 写一段文字。';
 const target=[null,'[data-a="tool:frame"]','[data-a="tool:text"]','[data-val=size]','[data-a="tool:select"]'][guide];
 if(target&&!writing)$(target)?.closest('button,.field')?.classList.add('shine');
 const inner=paused?B('pauseGuide','','继续练习'):(`<b>${Math.min(n,4)} / 4</b><span>${steps[n]}</span>`+(n<5?B('pauseGuide','','暂停')+B('skip','','跳过'):''));
 $('#coach').innerHTML=`<div class="coach" data-drag="guide">${I('grip-vertical',14)}${inner}${ico('endGuide','x','退出练习')}</div>`;
 const c=$('.coach'),bar=$('.stageTop').getBoundingClientRect();
 const [x,y]=guidePos||[bar.left+(bar.width-c.offsetWidth)/2,bar.top+(bar.height-c.offsetHeight)/2];
 c.style.left=clamp(x,0,innerWidth-c.offsetWidth)+'px';c.style.top=clamp(y,0,innerHeight-c.offsetHeight)+'px';
 const board=$('#board');
 if(!board||board.querySelector('.teachingMark')||writing)return;
 if(guide===1&&!items().length)board.insertAdjacentHTML('beforeend',`<div class="teachingMark trace"><div><span>${I('mouse-pointer-2',23)}</span></div></div>`);
 if(guide===2&&tool==='text'){
 const f=items().findLast(o=>o.kind==='frame'),r=f&&resolved(f);
 const x=r?r.x+r.w*.12:width()*.13,y=r?r.y+r.h*.24:height()*.24;
 board.insertAdjacentHTML('beforeend',`<div class="teachingMark writeHere" style="left:${x}px;top:${y}px">${I('text-cursor',20)} 点一下写标题</div>`)
 }
}
let guidePos=null,visitorOrigin=null,visitorView=null;
const authorScrollPanels=['.layerRows','.insBody','.proBody','.studioStack'];
function clearVisitor(){if(typeof stopPreviewMotion==='function')stopPreviewMotion();if(platePending)platePending.running=false;preview=false;visitorOrigin=visitorView=null}
function rememberVisitOrigin(){
 visitorOrigin={owner:doc,pageId:pg().id,dev,sel:sel.slice(),scope,pan:pan.slice(),zoom,master,special,section,duo:duo.slice(),
  nestedGroup:currentNestedClipGroup()?.id,sideScroll:authorScrollPanels.map(q=>$(q)?.scrollTop??null),geometry:$('.railAppearance .railTransform')?.open||false};
}
function visitorContext(){
 const v=visitorView;if(!preview||!v||v.owner!==doc)return null;
 const index=doc.pages.findIndex(p=>p.id===v.pageId),page=doc.pages[index];if(!page)return null;
 return {view:v,index,page,device:v.width===null?v.device:visitorDevice(page,v.width)}
}
function beginVisitor(p=pg(),w=null,mixed=null,actionTrial=null){
 if(!doc.pages.includes(p))return;
 const current=visitorContext();
 if(!current){
  rememberVisitOrigin();
  if(actionTrial)visitorOrigin.actionTrial=actionTrial;
  if(mixed?.mixed&&mixed===currentColumnTrial())visitorOrigin.mixedTrial=mixed;
  const device=visitorOrigin.mixedTrial?.view.device??dev;
  visitorView={owner:doc,pageId:p.id,device,width:w??(device===3&&doc.customOutputPaused?width():null),scroll:[]};
 }else{
  const v=current.view;
  if(v.pageId!==p.id||w!==null&&v.width!==w)v.scroll=[];
  v.pageId=p.id;if(w!==null)v.width=w
 }
 preview=true;render();if(actionTrial)$('.previewShell [data-a=exitPreview]')?.focus({preventScroll:true})
}
function changeVisitorDevice(d){
 const c=visitorContext();if(visitorOrigin?.actionTrial||!c||!Number.isInteger(d)||d<0||d>(separateBoards()?2:3))return;
 const v=c.view;
 if(v.width!==null||d===3&&doc.customOutputPaused)v.width=width(d);else v.device=d;
 v.scroll=[];render()
}
function followVisitorLink(link){
 const c=visitorContext(),dest=Number(link.dataset.jump),target=Number.isInteger(dest)&&doc.pages[dest];
 if(!c||!link.closest('.previewSite')||!target)return;
 if(visitorOrigin?.actionTrial)return notice('这里仅试本页交互；站内链接请从正式预览打开。');
 const trial=activeMixedVisitor();if(!trial)visitLesson(link.dataset.lessonLink,dest,c.page,c.view.device);
 c.view.pageId=target.id;c.view.scroll=[];render();
 if(!trial)lessonAck('visit',{page:c.page.id,id:link.dataset.visitObject,target:target.id})
}
function canEditVisitedPhone(c=visitorContext()){
 const origin=visitorOrigin;
 return !origin?.actionTrial&&!activeMixedVisitor()&&!!c&&origin?.owner===doc&&doc.pages.some(p=>p.id===origin.pageId)&&c.device===2&&c.view.width===null&&
  !separateBoards()&&!bench&&!partEdit&&(c.page.id!==origin.pageId||origin.dev!==2||origin.scope!=='device')
}
function editVisitedPhone(){
 const c=visitorContext();if(!canEditVisitedPhone(c))return;
 clearVisitor();pi=c.index;compare=false;groupFocus=null;sel=[];master=special='';section='layers';focusMode=false;
 setupDevice(2);
 $('.top [data-a="dev:2"]')?.focus({preventScroll:true})
}
function leaveVisitor(editHere=false){
 if(!preview)return;
 const v=visitorContext(),origin=visitorOrigin;
 const source=origin?.owner===doc?doc.pages.findIndex(p=>p.id===origin.pageId):-1;
 if(editHere&&(activeMixedVisitor()||!v||source<0||v.index===source))return;
 clearVisitor();
 if(source>=0){
  pi=source;({dev,sel,scope,pan,zoom,master,special,section,duo}=origin);
  if(editHere){groupFocus=null;return switchPage(v.index)}if(origin.nestedGroup)restoreVirtualFocus(origin.nestedGroup);
 }
 render();
 if(source>=0){
  authorScrollPanels.forEach((q,i)=>{const el=$(q),y=origin.sideScroll[i];if(el&&y!==null)el.scrollTop=y});
  const g=$('.railAppearance .railTransform');if(g&&origin.geometry)g.open=true;
 }
 const back=origin?.actionTrial?.draft&&currentVisibilityDraft(one())===origin.actionTrial.draft?$('#right [data-a="visibilityPreview"]'):
  origin?.mixedTrial&&currentColumnTrial()===origin.mixedTrial?$('#right [data-a="mixedTrialVisit"]'):
  (origin?.sharedPlateActionReturn&&origin.sharedPlateActionReturn===one()?.id&&$('#right [data-a="sharedPlateActionVisit"]'))||$('.top [data-a="preview"]');if(back?.getClientRects().length)back.focus({preventScroll:true})
}
function askVisitorWidth(){
 if(bench||visitorOrigin?.actionTrial)return;
 const owner=doc,c=visitorContext(),p=c?.page??pg(),minimum=treeSideNarrowInspection(p);
 promptText('检查访客宽度 · '+minimum+' 至 3840 px',String(c?.view.width??width(c?.view.device??dev)),s=>{
  if(doc!==owner||!doc.pages.includes(p))return;
  const floor=treeSideNarrowInspection(p),w=Number(s);
  if(!Number.isFinite(w)||w<floor||w>3840)return notice('请输入 '+floor+' 至 3840');
  beginVisitor(p,Math.round(w));
  $('[data-a="visitorWidth"]')?.focus({preventScroll:true})
 })
}
function drawPreview(){
 clearTapPlayer();const c=visitorContext();if(!c)return;
 const {page:p,device:d,view}=c,visitWidth=view.width,w=visitWidth??width(d),ref=lens(d).h,mixed=activeMixedVisitor(),mixedPage=mixed?.page===p,
  privateRule=visitorOrigin?.actionTrial,actionTrial=privateRule?.page===p&&privateRule.device===d&&visitWidth===null?privateRule:null;
 composePage(p,d,undefined,w);
 const targetFlow=treeSideTargetActive(p),linkedReading=d===2||targetFlow?.gallery?.length?targetFlow:null;
 const fixedRoot=orderedFixedArtRoot(p),fixedPixels=!!(fixedRoot&&orderedSectionProjectFrame(p,fixedRoot,rawResolved(fixedRoot,d),d,w)),
  flow=responsiveTreeOnPage(p),native=fixedPixels||!!platePhoneState(p,d,w)||!!(d===2&&w>=320&&orderedUnitsOnPage(p))||v1DesignPixelPreview(doc,p,d,w),projectedH=heightFor(p,d,w),title=d===2?treeSideTitleActive(p):null,docH=mixedPage?mixedTrialPageHeight(mixed,d,w):native?projectedH:linkedReading&&d===2?Math.max(ref,projectedH*w/width(d),treeSideTargetHeight(linkedReading,w)):title?Math.max(ref,projectedH*w/width(d),title.y*w/doc.width+(title.lh??title.size*1.2)*Math.ceil(title.text.length/Math.max(1,Math.floor((w-Math.min(24,w*.16))/title.size)))+24):flow?Math.max(projectedH,projectedH*w/width(d)):projectedH*w/width(d),h=Math.max(docH,ref),z=Math.min(1,(innerWidth-32)/w,(innerHeight-84)/ref);
 const html=mixedPage?mixedTrialMarkup(mixed,d,w,true):flow?responsiveTreeVisitorArt(p,flow,d,w,visitWidth!==null):linkedReading?treeSideTargetRowsMarkup(p,linkedReading,d,w):pageArt(p,d,false,!actionTrial&&lessonActive(5)&&p.id===lesson.current.page?lesson.current.button:'',true,w,actionTrial);
 const crossed=p.id!==visitorOrigin?.pageId;
 const back=B('exitPreview','x',actionTrial?'返回交互设置':mixed?'返回试排':'退出预览','previewExitBtn','退出预览并返回编辑（Esc / P）');
 const edit=canEditVisitedPhone(c)?B('editVisitorDevice','','编辑手机排版','outline',p.name+' · 仅调整手机排版，正文各屏共用'):
  !mixed&&crossed?B('editVisitedPage','','编辑此页','outline','编辑此页：'+p.name):'';
 const routeTrial=platePreviewState()?.running&&platePreviewState()?.route,routeHeld=d===2&&!routeTrial&&unresolvedPlateRoute(doc,p);
 const actions=actionTrial?'<small>两种画面 · '+esc(deviceNames[d])+' '+w+' px · 草稿未应用</small>':null;
 const routeState=routeTrial?'<small>链接试排 · 未修改工程</small>':routeHeld?'<small role="status">保留已确认图版 · 新链接待纳入</small>':'';
 const paint=esc(pageBackground(p,asset,d,w)),pin=pinnedPaper(pageSurface(p));
 document.title=(p.title||(p.name+' · '+(doc.siteTitle||doc.name)))+' · 预览';
 const backdrop=pin?'<div class="previewPaperPin" aria-hidden="true"><i style="width:'+w+'px;height:'+ref+'px;background:'+paint+';transform:scale('+z+')"></i></div>':'';
 const curCSS=typeof siteCursorCSS==='function'?siteCursorCSS(doc,null,'.previewSite'):'';
 const leftInfo='<div class="previewExit previewLeft"><span class="previewPageTitle">'+I('eye',14)+'<span>'+esc(p.name)+'</span></span>'+edit+'</div>';
 if(typeof syncProjectCustomCss==='function')syncProjectCustomCss(doc);
 const previewCssCls=typeof projectCssScopeClasses==='function'?projectCssScopeClasses(doc):'';
 app.innerHTML=`<div class="previewShell"><header>${leftInfo}${actionTrial?'':'<div class="segments">'+devices.slice(0,mixed||separateBoards()?3:4).map((n,i)=>ico('dev:'+i,n,deviceNames[i],d===i?'on':'')).join('')+'</div>'}<div class="previewExit">${actions??(mixed?'<small>试排访客 · 工程未修改</small>':B('visitorWidth','',w+' × '+ref+I('chevron-down',13),'viewportSize','检查访客宽度'))}${visitWidth!==null?'<small>'+deviceNames[d]+'版式</small>':''}${routeState}${back}${mixed||actionTrial?'':platePreviewState()?.running?B('plateSave','file-plus',routeTrial?'在副本中确认手机链接':'在副本中启用手机图版','primary'):B('export','arrow-up-right','导出','primary')}</div></header><div class="previewArea"><div class="previewFrame" style="width:${w*z}px;height:${ref*z}px"><div class="previewSheet${pin?' hasViewportPaper':''}" style="width:${w*z}px;height:${h*z}px;background:${esc(pageSurface(p).color)}">${backdrop}<div class="previewSite${previewCssCls}" style="width:${w}px;height:${docH}px;background:${pin?'none':paint};transform:scale(${z});${visitWidth!==null?'container-type:inline-size;':''}">${visitWidth!==null&&!flow&&!native&&!mixedPage?responsiveUnits(html,d,'cqw'):html}</div></div></div></div>${curCSS?'<style>'+curCSS+'</style>':''}${linkedReading&&d===2?'<style>'+treeSideTargetFlowCSS('.previewSite',linkedReading,w)+'</style>':title?'<style>.previewSite > .object.text{'+treeSideTitleNarrowStyle(title)+'}</style>':''}${tour?tourUI():''}</div>`;
 ['.previewFrame','.previewArea'].forEach((q,i)=>{const el=$(q),pos=view.scroll[i];if(!el)return;if(pos){el.scrollLeft=pos[0];el.scrollTop=pos[1]}el.addEventListener('scroll',()=>{if(el.isConnected&&visitorContext()?.view===view)view.scroll[i]=[el.scrollLeft,el.scrollTop]},{passive:true})});
 previewTapPlayer();if(typeof startPreviewMotion==='function')startPreviewMotion();workspaceReady();lessonRefresh()
}

// A camera belongs to a particular device on a particular page. Picking a side
// must never re-fit the opposite artboard, nor let it cover the other workspace.
const cameras=new Map();
const cameraKey=d=>doc.id+':'+pg().id+':'+d;
function readCamera(d){
 const key=cameraKey(d);if(!cameras.has(key))cameras.set(key,{z:1,x:0,y:0});return cameras.get(key)
}
function localPair(e){const well=$('#well').getBoundingClientRect();return duo[e.clientX-well.left<well.width/2?0:1]}
function pairedZoom(d,factor,e,cam=readCamera(d)){
 const next=clamp(cam.z*factor,.3,Math.max(1,4/(cam.base||1))),ratio=next/cam.z;
 const r=$('#well').getBoundingClientRect(),x=e?e.clientX-r.left-cam.cx:0,y=e?e.clientY-r.top-cam.cy:0;
 cam.x=x-(x-cam.x)*ratio;cam.y=y-(y-cam.y)*ratio;cam.z=next;paint()
}
function comparisonPane(well,side){
 return {L:side*well.clientWidth/2+12,T:46,W:Math.max(100,well.clientWidth/2-24),H:Math.max(90,well.clientHeight-72)}
}
function comparisonLayerOutside(o){
 const well=$('#well'),board=$('#board'),side=duo.indexOf(dev);if(!well||!board||side<0)return false;
 const node=board.querySelector('[data-obj="'+CSS.escape(o.id)+'"]');if(!node?.getClientRects().length)return false;
 const view=comparisonPane(well,side),stage=well.getBoundingClientRect(),paper=board.getBoundingClientRect(),r=node.getBoundingClientRect();
 const left=Math.max(r.left,paper.left),right=Math.min(r.right,paper.right),top=Math.max(r.top,paper.top),bottom=Math.min(r.bottom,paper.bottom);
 if(right<=left||bottom<=top)return false;
 return right<=stage.left+view.L||left>=stage.left+view.L+view.W||bottom<=stage.top+view.T||top>=stage.top+view.T+view.H
}
function paintMaskedReference(host,p,d){
 const w=width(d),plans=groupMaskLabProjection(p,d,w,false);
 if(!plans)return false;
 // Same authored composite as the editable sheet, but no selection, source
 // guide, visitor handlers, or device-local edit drafts on the reference.
 host.innerHTML=groupMaskLabArt(p,d,true,'',false,w,pagePathModels(p,d,w),null,groupShadowCompareReferenceColor(p,d,plans),true);
 return true
}
// A confirmed destination layout is a read-only likeness of the phone visitor,
// not another editing projection. The editor keeps the original native objects.
function pairTargetReading(p,d){
 if(d!==2||bench||partEdit||master)return null;
 const q=treeSideTitleCheck(doc,p);
 if(q?.key?.page!==p.id)return null;
 const paper=treeSideProjectPaper(doc,p);
 return q.active&&!q.reason&&!p.art&&paper?.kind==='solid'&&paperHex(paper.color)?{q,paper}: {invalid:true}
}
function paintPairTargetReading(el,p,d,w,{q}){
 composePage(p,d,undefined,w);
 const root='#other > .wcCompareTargetReading';
 const html=q.items?treeSideTargetRowsMarkup(p,q,d,w,false):
  object(q.title,d,false,'',false,null,null,w,d);
 const css=q.items?treeSideTargetFlowCSS(root,q,w):root+' > .object.text{'+treeSideTitleNarrowStyle(q.title)+'}';
 el.innerHTML='<style>'+css+'</style><div class="wcCompareTargetReading" inert aria-hidden="true" style="position:absolute;inset:0;pointer-events:none">'+html+'</div>';
}
function paintPair(well,board,refreshMirror,onlySide=-1,trial=null){
 const other=$('#other'),names=$('#viewNames'),p=trial?.plan.previewPage??pg(),activeDevice=trial?.view.device??dev;
 if(!refreshMirror&&onlySide<0)names.innerHTML='';other.hidden=false;
 for(const [i,d] of (trial?.view.pair??duo).entries()){
   if(onlySide>=0&&(i!==onlySide||d===activeDevice))continue;
   const cam=trial?columnTrialCamera(trial,d):readCamera(d),active=activeDevice===d,el=active?board:other;
  const {L,T,W,H}=comparisonPane(well,i),mid=L+W/2,cy=T+H/2;
  const paperW=trial?columnTrialWidth(trial,d):width(d),ref=!trial&&!active?pairTargetReading(p,d):null;
  const mode=ref?.q?'visitor':ref?.invalid?'invalid':'',previous=active?'':el.dataset.targetCompare||'';
  if(!active){if(mode)el.dataset.targetCompare=mode;else delete el.dataset.targetCompare;}
  cam.cx=mid;cam.cy=T;cam.base=Math.min(W/paperW,H/lens(d).h,1);
  const existingHeight=trial?.mechanism?v1TrialPageHeight(trial,d,paperW):trial?.mixed?mixedTrialPageHeight(trial,d,paperW):trial?.ordered?orderedSectionHeight(trial,d,paperW):trial?.gallery&&d===2?Math.max(heightFor(p,d,paperW),treeSideTargetHeight(trial.review,paperW)):heightFor(p,d,paperW);
  const q=ref?.q,minimum=q?.items?treeSideTargetHeight(q,paperW):q?
   q.title.y*paperW/doc.width+(q.title.lh??q.title.size*1.2)*Math.ceil(q.title.text.length/Math.max(1,Math.floor((paperW-Math.min(24,paperW*.16))/q.title.size)))+24:0;
  const height=q?Math.max(lens(d).h,existingHeight,minimum):existingHeight,current=cam.base*cam.z,w=current*paperW,h=current*height;
  const bound=(v,a,b)=>{const m=Math.max(0,(b-a)/2);return clamp(v,-m,m)};
  cam.x=bound(cam.x,W,w);cam.y=clamp(cam.y,Math.min(0,H-h),0);
  const x=mid+cam.x-w/2,y=T+cam.y;
  const clip=[T-y,x+w-L-W,y+h-T-H,L-x].map(v=>round(Math.max(-6,v)/current)+'px').join(' ');
  if(active){if(trial)trial.view.scale=current;else scale=current}
  el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+paperW+'px;height:'+height+'px;background:'+(q?ref.paper.color:editorPaperBackground(p,d))+';--inv:'+(1/current)+';transform-origin:top left;transform:scale('+current+');clip-path:inset('+clip+');z-index:'+(active?2:1);
  if(trial?.gallery)treePaintGalleryTrial(el,trial,d,paperW);
  else if(trial?.mechanism)v1TrialRender(el,trial,d,paperW,!active);
   else if(trial?.mixed)mixedTrialPaint(el,trial,d,paperW,!active);
   else if(trial?.ordered)orderedSectionPaint(el,trial,d,paperW,!active);
   else if(trial)columnTrialPaper(el,p,d,!active,paperW);
  else if(!active&&q){paintPairTargetReading(el,p,d,paperW,ref);if(onlySide>=0||refreshMirror)frameRefs(el,d)}
  else if(!active&&refreshMirror&&mode===previous)refreshMirror(el,d);
  else if(!active){
    const masked=paintMaskedReference(el,pg(),d);
    if(!masked){el.innerHTML=pageArt(pg(),d,true,'',false,paperW).replace(/data-obj=/g,'data-mirror=')}
    if(onlySide>=0&&masked||refreshMirror)frameRefs(el,d)
   }
  if(!refreshMirror||!active&&mode!==previous){
    const subtitle=mode==='visitor'?' <small>访客排版 · 只读</small>':mode==='invalid'?' <small>访客规则未通过 · 编辑参考</small>':'';
    const paperLabel=mode?paperW+' px':width(d)+' × '+lens(d).h;
    const label=trial?div('viewLabel '+(active?'isActive':''),I(devices[d],15)+esc(deviceNames[d])+' <em>'+paperW+' px</em>'+(columnTrialNarrowActive(trial,d)?' <small>窄屏检查</small>':'')):B('pairDevice:'+d,devices[d],deviceNames[d]+' <em>'+paperLabel+'</em>'+(active?'<b>正在编辑</b>':subtitle),'viewLabel '+(active?'isActive':''),'编辑'+deviceNames[d])+(active?'':ico('pickSide:'+i,'chevron-down','更换参照设备'));
    const cap='<div class="pairCap" data-pair-slot="'+i+'" style="left:'+L+'px;width:'+W+'px">'+label+'</div>';
    const prior=(onlySide>=0||refreshMirror)&&names.querySelector('[data-pair-slot="'+i+'"]');
    if(prior)prior.outerHTML=cap;else names.insertAdjacentHTML('beforeend',cap);
   }
 }
}

