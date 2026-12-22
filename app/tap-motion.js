'use strict';
// Based on the formal dom-effects player: a true click starts bounded WAAPI
// frames, with single ownership and cleanup. This adapter only paints light
// inside a target; it never changes the editable object or its outer mask.
function mountTapMotion(root,listen=true,visibility=null){
 const active=new Map(),media=window.matchMedia('(prefers-reduced-motion: reduce)');
 const stop=target=>{
  const job=active.get(target);if(!job)return;
  active.delete(target);job.motion.cancel();job.housing.remove()
 };
 const stopAll=()=>{for(const target of [...active.keys()])stop(target)};
 function play(target,direction,ms){
  if(!target||!target.isConnected||!root.contains(target)||!['right','left','down','up'].includes(direction)||!Number.isFinite(ms)||ms<120||ms>3000)return false;
  if(media.matches||typeof target.animate!=='function'||getComputedStyle(target).display==='none'||getComputedStyle(target).visibility==='hidden')return false;
  stop(target);
  const wrap=document.createElement('span'),beam=document.createElement('span'),vertical=direction==='up'||direction==='down';
  const negative=direction==='left'||direction==='up',angles={right:106,left:74,down:164,up:16};
  wrap.className='wc-tap-window';wrap.setAttribute('aria-hidden','true');
  wrap.style.cssText='position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none';
  beam.style.cssText='position:absolute;inset:-18%;pointer-events:none;background:linear-gradient('+angles[direction]+'deg,transparent 43%,rgba(237,244,255,.11) 47%,rgba(248,251,255,.76) 50%,rgba(237,244,255,.11) 53%,transparent 57%)';
  wrap.append(beam);target.append(wrap);
  const shift=n=>vertical?'0 '+n+'%':n+'% 0',sign=negative?-1:1;
  const motion=beam.animate([{offset:0,translate:shift(-64*sign),opacity:0},{offset:.12,opacity:1},{offset:.86,opacity:1},{offset:1,translate:shift(64*sign),opacity:0}],{duration:ms,easing:'linear',iterations:1});
  const job={motion,housing:wrap};active.set(target,job);
  const close=()=>{if(active.get(target)===job)active.delete(target);wrap.remove()};
  motion.onfinish=motion.oncancel=close;
  return true
 }
 function activate(event){
  const hit=event.target?.closest?.('[data-wc-tap-target],[data-wc-visibility-next],[data-wc-visibility-close]');
  if(!hit||!root.contains(hit)||event.target.closest('a[href],[data-jump]')||hit.closest('a[href],[data-jump]'))return;
  if(event.type==='keydown'){
   if(!['Enter',' '].includes(event.key)||event.repeat||event.target!==hit)return;
   event.preventDefault()
  }
  const art=hit.closest('.previewSite, main.web'),key=hit.dataset.wcTapTarget;
  if(art&&visibility&&(hit.hasAttribute('data-wc-visibility-next')||hit.hasAttribute('data-wc-visibility-close'))){visibility(art,hit);return}
  if(!art||!/^\d{1,5}$/.test(key))return;
  play(art.querySelector('[data-wc-tap-layer="'+key+'"]'),hit.dataset.wcTapDirection,Number(hit.dataset.wcTapMs))
 }
 if(listen){
  root.addEventListener('click',activate);root.addEventListener('keydown',activate)
 }
 media.addEventListener('change',stopAll);
 return {play,dispose(){
  stopAll();root.removeEventListener('click',activate);root.removeEventListener('keydown',activate);media.removeEventListener('change',stopAll)
 }}
}
const tapFolders=['right','left','down','up'],tapTargetKinds=['image','rect','circle'];
const tapInitial=()=>({target:null,direction:'right',ms:760});
function validTapMotion(v){
 return v===null||!!(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3&&
  (v.target===null||typeof v.target==='string'&&/^[a-z0-9-]{1,80}$/i.test(v.target)&&!['constructor','prototype'].includes(v.target.toLowerCase()))&&
  tapFolders.includes(v.direction)&&Number.isInteger(v.ms)&&v.ms>=120&&v.ms<=3000)
}
function tapSourceSafe(o,v){
 return !!o&&!v.hidden&&v.link==null&&!v.hitOwner;
}
function tapTargetSafe(o,v,lookup){
 return !!o&&tapTargetKinds.includes(v.kind)&&!v.hidden&&v.link==null&&!v.hitOwner&&(!v.clipPathRef||maskSourceShape(lookup(v.clipPathRef.id)))
}
function tapChoices(source){
 return sceneItems().filter(o=>o!==source&&deviceOnlyRoot(o)===deviceOnlyRoot(source)&&tapTargetSafe(o,resolved(o),id=>sceneItems().find(n=>n.id===id))).map(o=>{
  const r=resolved(o),parent=o.parent&&items().find(n=>n.id===o.parent);
  const place=r.clipPathRef?' · 蒙版内':parent?' · '+itemName(parent):'';
  return [o.id,itemName(o)+place+' · X '+round(r.x)+' / Y '+round(r.y)]
 })
}
function tapEditing(o=one()){
 return !bench&&!master&&!partEdit&&!preview&&sel.length===1&&o&&!o.locked
}
function tapConfigure(t){
 const o=one();if(!tapEditing(o)||!t.isConnected)return false;
 const v=resolved(o),code=t.dataset.choice;
 if(code==='state'&&t.value==='click'){
  if(!tapSourceSafe(o,v))return notice('跳页链接保留原操作，请另选触发图层。'),true;
  change(()=>write(o,'tapMotion',tapInitial()));return true
 }
 if(code==='state'&&v.tapMotion){
  change(()=>{write(o,'tapMotion',null);write(o,'motion',{...(v.motion||{effect:'lift',ms:240}),state:t.value})});return true
 }
 if(!['tapTarget','tapDirection'].includes(code)&&t.dataset.layerVal!=='tapMs')return false;
 if(!v.tapMotion||!tapSourceSafe(o,v))return true;
 const m={...v.tapMotion};
 if(code==='tapTarget'){
  if(t.value&&!tapChoices(o).some(([id])=>id===t.value))return true;
  m.target=t.value||null
 }else if(code==='tapDirection'){m.direction=t.value}
 else if(t.value.trim()&&Number.isFinite(+t.value)){m.ms=Math.round(clamp(+t.value,120,3000))}
 else {t.value=v.tapMotion.ms;return true}
 if(validTapMotion(m)&&JSON.stringify(m)!==JSON.stringify(v.tapMotion))change(()=>write(o,'tapMotion',m));
 return true
}
let activeTapPlayer=null;
function clearTapPlayer(){activeTapPlayer?.dispose();activeTapPlayer=null}
function previewTapPlayer(){clearTapPlayer();activeTapPlayer=mountTapMotion($('.previewSite'),true,waveVisibility)}
function editorTapProof(){
 const o=one();if(!tapEditing(o))return;
 const v=resolved(o),m=v.tapMotion;
 if(!m||!tapSourceSafe(o,v)||!tapChoices(o).some(([k])=>k===m.target))return notice('先选择当前画板上可见的图层。');
 clearTapPlayer();const board=$('#board');activeTapPlayer=mountTapMotion(board,false);
 if(!activeTapPlayer.play($('[data-obj="'+m.target+'"]',board),m.direction,m.ms)&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  notice('已遵循减少动态偏好，保留静态画面。')
}
function tapPlan(p,d,w=width(d),trial=null){
 const layers=boardScene(p,d,w);
 const spots=new Map(layers.map((o,i)=>[o.id,{o,key:i+1}])),triggers=new Map(),targets=new Map();
 for(const o of layers){
  const v=resolved(o,d,w),m=v.tapMotion;
  if(!m?.target||!validTapMotion(m)||!tapSourceSafe(o,v)||o.id===m.target)continue;
  const to=spots.get(m.target);
  if(!to||deviceOnlyRoot(o,p)!==deviceOnlyRoot(to.o,p)||!tapTargetSafe(to.o,resolved(to.o,d,w),id=>spots.get(id)?.o))continue;
  triggers.set(o.id,{key:to.key,ms:m.ms,direction:m.direction});
  targets.set(to.o.id,to.key)
 }
 return {triggers,targets,visibility:visibleGroups(p,d,spots,w,trial)}
}
function tapAttributes(o,plan){
 const t=plan?.triggers.get(o.id),k=plan?.targets.get(o.id);
 return (t?'data-wc-tap-target="'+t.key+'" data-wc-tap-ms="'+t.ms+'" data-wc-tap-direction="'+t.direction+'" ':'')+(k?'data-wc-tap-layer="'+k+'" ':'')
}
function tapCloneFields(o,map){
 for(const state of [o,...Object.values(o.variants||{})]){
  if(!state.tapMotion?.target)continue;
  const target=map.get(state.tapMotion.target);
  state.tapMotion=target?{...state.tapMotion,target}:null
 }
}

const tapFocusCss='[data-wc-tap-target]{cursor:pointer}[data-wc-tap-target]:focus-visible{outline:3px solid currentColor;outline-offset:3px;box-shadow:0 0 0 2px white}';
document.head.insertAdjacentHTML('beforeend','<style>'+tapFocusCss+'</style>');

