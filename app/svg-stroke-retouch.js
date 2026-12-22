'use strict';
// This is a temporary source-retouch work position, not a second project editor.
let svgStrokeSession=null;
function svgStrokeHint(o,v=one()&&resolved(one())){
 if(!o||o.kind!=='image'||!staticSvgImage.is(v?.source))return '';
 if(compareClipReadOnlySource(o))return compareClipReadOnlyNote;
 if(bench||master||separateBoards())return '请从普通页面中的独立 SVG 作品进入';
 if(o.part)return '关联部件不改原版；此处仅支持独立 SVG 作品。';
 if(scope!=='all')return '此图像由各屏幕共用；切到「所有屏幕」才能改此作品的描边。';
 const m=staticSvgImage.verify(v.source);
 if(!m.pickableStroke)return '没有受支持的纯色描边，可继续整体使用。';
 if(m.width>4096||m.height>4096)return '作品超出描边精修画面的尺寸上限，可继续整体使用。';
 if(o.locked||v.hidden||!v.opacity||v.fit!=='contain'||v.clipPathRef||v.mask&&v.mask!=='none'||Object.values(o.variants||{}).some(t=>Object.hasOwn(t,'source')))return '只支持未裁切、整幅显示的此处 SVG 作品。';
 return ''
}
function compoundUsesImageSlot(o,v){
 return compoundPicture(o)&&!staticSvgImage.verify((v||resolved(o)).source).pickableStroke
}
function svgStrokeControls(o,v){
 if(compoundUsesImageSlot(o,v)){
  if(pathEditing?.authority==='compound'&&pathEditingLayer(o))return compoundPathControls(o,true);
  const limited=scope!=='all',local=vectorInstanceRole(o);
  if(local)return label('填色只改此处 · 路径几何跟随原版','dim')+B('openCompoundPath','pen-tool','编辑此处矢量填色','subaction','编辑此处矢量填色',limited?'disabled title="请切到所有屏幕"':'');
  return label((v.svgCompound||compoundSvgTemplate(v.source))?.type===svgContourSetType?'SVG · 轮廓可编辑':'完整 SVG · 一个作品图层','dim')+B('openCompoundPath','pen-tool','编辑矢量','subaction','编辑矢量',limited?'disabled aria-describedby="compoundImageScope"':'')+(limited?'<span class="dim" id="compoundImageScope">'+(groupMaskLabActiveSource(o)?'蒙版共用锚点 · 请切到所有屏幕':'路径几何各屏共用')+'</span>':'')
 }
 const tip=svgStrokeHint(o,v);
 return label(tip?'完整 SVG · 一个作品图层':'完整 SVG · 可改此图的描边颜色','dim')+B('svgStrokeRetouch','pen-tool','改 SVG 描边','subaction',tip||'只改此处 SVG 作品的原有纯色描边',tip?'disabled':'')+(tip?label(esc(tip),'dim'):'')
}
function openSvgStroke(el){
 const o=one(),v=o&&resolved(o);if(!o||sel.length!==1||!staticSvgImage.is(v?.source)||preview||modal.open||svgStrokeHint(o,v))return;
 let copy;try{copy=staticSvgImage.prepareStrokeCopy(v.source)}catch(err){notice(err.message);return}
 const {width:w,height:h}=copy.measure;if(w>4096||h>4096){notice('此作品可继续整体使用；超过描边精修画面的尺寸上限。');return}
 const s={doc,page:pg(),dev,scope,id:o.id,rev,source:v.source,copy,part:o.part};svgStrokeSession=s;
 dialog(dialogHead('改此处 SVG 描边')+
   '<div class="sourceRetouch svgStroke"><div class="sourceRetouchBar"><b>'+esc(itemName(o))+'</b><span>只改当前图像图层 · 图像供各屏幕共用；原文件和其它图层不变</span></div>'+
   '<div class="sourceRetouchWork"><div class="sourceRetouchViewport"><iframe title="隔离的 SVG 描边精修画布" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe></div>'+
   '<aside><p class="svgStrokeStatus" role="status">在图上点一条实际可见的纯色描边。</p><div class="svgStrokeColor" hidden><label for="svgStrokeHex">描边颜色 HEX</label><div class="svgStrokeColorRow"><button type="button" class="svgStrokeSwatch" aria-label="从色区选择描边颜色" title="从色区选择描边颜色"><span aria-hidden="true"></span></button><input id="svgStrokeHex" spellcheck="false" autocomplete="off" maxlength="7" type="text"></div></div></aside></div>'+
   '<footer>'+B('cancel','','取消','outline')+'<button type="button" class="primary" data-svg-stroke-apply disabled>应用到当前图像图层</button></footer></div>',true);
 modal.classList.add('source-retouch-shell');
 const ui=modal.querySelector('.svgStroke'),frame=ui.querySelector('iframe'),field=ui.querySelector('input'),hint=ui.querySelector('[role="status"]'),apply=ui.querySelector('[data-svg-stroke-apply]'),swatch=ui.querySelector('.svgStrokeSwatch'),colorControl=ui.querySelector('.svgStrokeColor');
 const active=()=>svgStrokeSession===s&&modal.open&&modal.contains(ui)&&doc===s.doc&&pg()===s.page&&dev===s.dev&&scope===s.scope&&!preview&&!bench&&rev===s.rev&&sel.length===1&&one()?.id===s.id&&resolved(one()).source===s.source&&!svgStrokeHint(one());
 let picked=null,resize=null,painted=null,pickColorJob=null,lastColor=null;
 const htmlCss='html,body{margin:0;padding:0;overflow:hidden}svg{display:block}';
 function cancel(){if(svgStrokeSession===s&&modal.open&&modal.contains(ui))modal.close()}
 function dispose(){
  resize?.disconnect();modal.removeEventListener('close',dispose);
  const owner=pickColorJob;pickColorJob=null;owner?.close?.();
  if(svgStrokeSession===s){svgStrokeSession=null;if(doc===s.doc&&pg()===s.page&&dev===s.dev&&one()?.id===s.id)(el.isConnected?el:$('#right [data-a="svgStrokeRetouch"]'))?.focus({preventScroll:true})}
 }
 modal.addEventListener('close',dispose);
 function setMessage(message){hint.textContent=message}
 function readColor(){const value=field.value.trim().replace(/^#/,'');return /^[a-f\d]{6}$/i.test(value)?'#'+value.toLowerCase():null}
 function showSwatch(hex){swatch.firstElementChild.style.backgroundColor=hex}
 function fit(){
  if(!active()||!painted)return;
  const r=frame.parentElement.getBoundingClientRect(),z=Math.min(r.width/w,r.height/h);
  if(z>0){frame.style.width=w+'px';frame.style.height=h+'px';frame.style.transform='scale('+z+')'}
 }
 function updateDraft(){
  if(!active()||!picked)return;
  const v=readColor();apply.disabled=!v||v===picked.info.color.toLowerCase();
  if(v){lastColor=v;showSwatch(v);picked.node.setAttribute('stroke',v);setMessage(apply.disabled?'已选描边。输入新颜色可预览。':'仅预览这条描边；确认后才写入当前作品。')}
 }
 field.addEventListener('input',()=>{if(!pickColorJob)updateDraft()});
 field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!pickColorJob){e.preventDefault();if(!apply.disabled)apply.click()}});
 swatch.onclick=()=>{
  if(!active()||!picked||pickColorJob||!globalThis.openEffectPaint)return;
  const job={target:picked,display:picked.node.getAttribute('stroke'),initial:lastColor||picked.info.color,close:null};
  pickColorJob=job;swatch.focus({preventScroll:true});
  const same=()=>active()&&picked===job.target&&painted?.contains(job.target.node);
  const valid=()=>pickColorJob===job&&same();
  job.close=globalThis.openEffectPaint({color:job.initial,hexDigits:6,alphaEnabled:false,rememberRecent:false,title:'SVG 描边颜色',
   focusTarget:()=>same()?swatch:null,
   paintArea:()=>{
    if(!same())return null;
    // A window resize can precede the viewport ResizeObserver. Measure
    // the same fitted sandbox the artist will see, in parent CSS pixels.
    fit();
    const art=frame.getBoundingClientRect(),box=job.target.node.getBoundingClientRect();
    if(!art.width||!art.height||!frame.clientWidth||!frame.clientHeight)return null;
    const x=n=>art.left+n*art.width/frame.clientWidth,y=n=>art.top+n*art.height/frame.clientHeight;
    const px=x(job.target.x),py=y(job.target.y);
    return {art,target:{left:x(box.left),top:y(box.top),right:x(box.right),bottom:y(box.bottom)},
     hit:{left:px,right:px,top:py,bottom:py}}
   },
   preview:({hex})=>{if(valid()&&paperHex(hex))job.target.node.setAttribute('stroke',hex)},
   cancel:()=>{if(valid())job.target.node.setAttribute('stroke',job.display);if(pickColorJob===job)pickColorJob=null},
   apply:({hex})=>{const keep=valid();if(pickColorJob===job)pickColorJob=null;if(keep&&paperHex(hex)){field.value=hex;updateDraft()}}
  });
 };
 apply.onclick=()=>{
  if(!active()){cancel();return}
  if(pickColorJob||apply.disabled||!picked)return;
  const color=readColor();let next;try{next=staticSvgImage.recolorStroke(copy,picked.info.address,color)}catch(err){setMessage(err.message);return}
  if(!next)return;
  const target=one();modal.close();replaceHere(target,next,itemName(o));
 };
 const authorCSS='default-src \'none\'; script-src \'none\'; style-src \'sha256-jqBg3UYBW8KfI/UgxVV0OgYTOWbAma8lq/gC/z1dKHQ=\'; img-src \'none\'; font-src \'none\'; object-src \'none\'; frame-src \'none\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'';
 const mount=()=>{
  if(!active())return;
  const d=frame.contentDocument;if(!d?.querySelector('meta[http-equiv="Content-Security-Policy"]'))return;
  const authored=d.importNode(copy.svg.documentElement,true);painted=authored;
  // The source remains a separate SVG picture serialized only on genuine application.
  // Only the verified DOM tree is mounted in the separate script-disabled document.
  authored.setAttribute('width',String(w));authored.setAttribute('height',String(h));d.body.replaceChildren(authored);
  resize=new ResizeObserver(fit);resize.observe(frame.parentElement);fit();
  d.addEventListener('keydown',e=>{if(e.key==='Escape'&&active()&&!pickColorJob){e.preventDefault();e.stopImmediatePropagation();cancel()}});
  d.addEventListener('pointerdown',e=>{
   if(!active()||pickColorJob||!e.isTrusted||e.button!==0)return;
   const hit=e.target;
   if(hit?.localName!=='path'||!painted.contains(hit)){setMessage('这里没有可改的可见纯色描边。');return}
   const address=[];for(let n=hit;n&&n!==painted;n=n.parentElement){const parent=n.parentElement;if(!parent)return;address.unshift([...parent.children].indexOf(n))}
   const info=staticSvgImage.strokeAt(copy,address);let real=false;
   try{
    const dwin=d.defaultView,computed=dwin.getComputedStyle(hit),m=hit.getScreenCTM();let opacity=Number(computed.strokeOpacity);
    for(let n=hit;n;n=n.parentElement){opacity*=Number(dwin.getComputedStyle(n).opacity);if(n===painted)break}
    real=!!(m&&opacity>0&&computed.visibility==='visible'&&hit.isPointInStroke(new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())));
   }catch{}
   if(!info||hit.getAttribute('d')!==info.d||!real){setMessage('这里没有可改的可见纯色描边。');return}
   if(picked?.node===hit){picked.x=e.clientX;picked.y=e.clientY;return}
   if(picked)picked.node.setAttribute('stroke',picked.info.color);
   picked={node:hit,info,x:e.clientX,y:e.clientY};hit.setAttribute('stroke',info.color.toLowerCase()==='#f8f8f4'?'#303430':'#f8f8f4');
   colorControl.hidden=false;field.value=lastColor=info.color;showSwatch(lastColor);apply.disabled=true;setMessage('已选中一条描边。输入新颜色，旁边的线不变。');
  });
 };
 frame.addEventListener('load',mount);
 frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+authorCSS+'"><style>'+htmlCss+'</style></head><body></body></html>';
}
