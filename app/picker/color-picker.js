import {rgbToHsv,hsvToRgb,rgbHex,colorRGB,parseColor,cssColor,clamp} from './color-model.js';
import {installScrub} from './scrub.js';
import {numberSurface} from './parameter-ui.js';

// Re-resolve the live control after a commit which replaces its DOM. Only
// recover while the document has lost focus; user input cancels recovery.
export function restorePaintFocus(document,resolve){
 const window=document.defaultView;let stopped=false,observer,timer;
 const stop=()=>{if(stopped)return;stopped=true;observer?.disconnect();window.clearTimeout(timer);document.removeEventListener('pointerdown',stop,true);document.removeEventListener('keydown',stop,true);document.removeEventListener('focusin',onFocus,true);};
 const target=()=>{const el=resolve();return el?.isConnected&&!el.disabled&&el.getClientRects().length?el:null;};
 const isFallback=(active,el)=>!active||active===document.body||active===document.documentElement||!!(active.matches?.('dialog[open]')&&el&&active.contains(el));
 const recover=()=>{if(stopped)return;const el=target(),active=document.activeElement;if(active===el)return;if(!isFallback(active,el)){stop();return;}if(el)el.focus({preventScroll:true});};
 const onFocus=e=>{const el=target();if(e.target!==el&&!isFallback(e.target,el))stop();};
 document.addEventListener('pointerdown',stop,true);document.addEventListener('keydown',stop,true);document.addEventListener('focusin',onFocus,true);
 observer=new window.MutationObserver(recover);observer.observe(document.body,{childList:true,subtree:true});
 timer=window.setTimeout(()=>{recover();stop();},400);recover();return stop;
}
// A single editable value surface: the swatch opens the common picker;
// the original input retains arbitrary CSS, gradients, and native events.
export function paintValueSurface(input,chip){
 const box=input.ownerDocument.createElement('span');box.className='wc-paint-value-surface';input.before(box);
 chip.classList.add('wc-paint-inline-trigger');box.append(chip,input);return box;
}
export function createColorPicker(document=globalThis.document){const window=document.defaultView;
 const dialog=document.createElement('dialog');dialog.className='studio-color-dialog';dialog.setAttribute('aria-labelledby','picker-title');dialog.innerHTML=`<header><i class="picker-grip" aria-hidden="true"></i><strong id="picker-title">颜色</strong><button type="button" data-picker="close" aria-label="关闭取色器">×</button></header>
 <div class="picker-body">
  <div class="picker-visual">
   <div class="picker-square" role="slider" tabindex="0" aria-label="饱和度与明度"><span class="picker-cursor"></span></div>
   <input class="picker-hue" type="range" min="0" max="360" step="1" aria-label="色相条">
  </div>
  <div class="picker-values">
   <div class="picker-comparison"><label>原色<button type="button" class="picker-old" title="恢复原颜色" aria-label="恢复原颜色"></button></label><label>新色<span class="picker-new"></span></label></div>
   <div class="picker-entry"><label class="picker-hex-label">HEX<input id="picker-hex" spellcheck="false" maxlength="9" aria-label="HEX 颜色"></label><button type="button" data-picker="eyedropper">吸管</button></div>
   <div class="picker-channels">${[['H','h',0,360,'°'],['S','s',0,100,'%'],['B','v',0,100,'%'],['R','r',0,255,''],['G','g',0,255,''],['B','b',0,255,''],['透明度','a',0,100,'%']].map(([label,key,min,max,unit])=>`<label><span>${label}</span><input data-channel="${key}" type="number" min="${min}" max="${max}" step="1" aria-label="${{h:'色相 H',s:'饱和度 S',v:'明度 B',r:'红 R',g:'绿 G',b:'蓝 B',a:'颜色透明度'}[key]}"><small>${unit}</small></label>`).join('')}</div>
   <div class="picker-actions"><label class="picker-alpha-label">透明度<input class="picker-alpha" type="range" min="0" max="100" step="1" aria-label="透明度条"></label><button type="button" data-picker="transparent">透明</button></div>
   <p class="picker-hint">sRGB 网页颜色 · 标签可拖动数值</p>
   <p class="picker-error" role="status"></p>
  </div>
 </div>
 <section class="picker-swatches"><span>最近使用</span><div></div></section>
 <footer><button type="button" data-picker="cancel">取消</button><button type="button" data-picker="apply">确定</button></footer>`;document.body.append(dialog);
 let cancelFocusRecovery=()=>{},options=null,original=null,color={h:0,s:0,v:0,a:1},recent=[],squareDrag=false;try{recent=JSON.parse(localStorage.getItem('studio-recent-colors')||'[]').filter(v=>parseColor(v));}catch{}
 const checker=c=>'linear-gradient('+c+','+c+'),repeating-conic-gradient(#656565 0% 25%,#999 0% 50%) 0 0 / 8px 8px';
 const $=s=>dialog.querySelector(s),current=()=>({hex:rgbHex(hsvToRgb(color.h,color.s,color.v)),a:color.a});
 function render(preview=true,field=null){const c=current(),rgb=colorRGB(c.hex);$('.picker-square').style.backgroundColor=rgbHex(hsvToRgb(color.h,100,100));$('.picker-cursor').style.left=color.s+'%';$('.picker-cursor').style.top=100-color.v+'%';$('.picker-hue').value=color.h;$('.picker-alpha').value=Math.round(color.a*100);$('.picker-alpha').style.background=`linear-gradient(90deg,transparent,${c.hex}),repeating-conic-gradient(#656565 0% 25%,#999 0% 50%) 0 0 / 8px 8px`;$('.picker-new').style.background=checker(cssColor(c.hex,c.a));$('.picker-old').style.background=checker(cssColor(original.hex,original.a));for(const [key,value]of Object.entries({...color,...rgb,a:color.a*100}))if($('[data-channel="'+key+'"]')!==field)$('[data-channel="'+key+'"]').value=Math.round(value);if($('#picker-hex')!==field){$('#picker-hex').value=c.hex;$('.picker-error').textContent='';}$('.picker-square').setAttribute('aria-valuetext',`饱和度 ${Math.round(color.s)}%，明度 ${Math.round(color.v)}%`);if(preview)options?.preview?.(c);}
 function typedHex(value){
  if(options?.hexDigits)value=value.trim();
 const raw=value.startsWith('#')?value:'#'+value;
  return options?.hexDigits===6&&!/^#[0-9a-f]{6}$/i.test(raw)?null:parseColor(raw);
  }
  function load(value){const c=parseColor(value.hex)||{hex:'#000000',a:1};color={...rgbToHsv(...Object.values(colorRGB(c.hex))),a:value.a??c.a};render();}
 // Popup placement belongs to this one modal, never to a project or color draft.
 let anchor=null,manual=null,automatic=null,drag=null;
 const titlebar=$('header');
 function bounded(x,y,r){
  const pad=8;
  return {x:clamp(Math.round(x),pad,Math.max(pad,Math.floor(window.innerWidth-r.width-pad))),
   y:clamp(Math.round(y),pad,Math.max(pad,Math.floor(window.innerHeight-r.height-pad)))};
 }
 function pinAt(x,y){
  const point=bounded(x,y,dialog.getBoundingClientRect());
  dialog.style.left=point.x+'px';dialog.style.top=point.y+'px';return point
 }
 // Keep the existing anchor placement if clear. Otherwise try the edges of
 // the visible subject and window, without changing the work surface or zoom.
 function overlapAt({x,y},r,box,pad=0){
  if(!box)return 0;
  const w=Math.min(x+r.width,box.right+pad)-Math.max(x,box.left-pad);
  const h=Math.min(y+r.height,box.bottom+pad)-Math.max(y,box.top-pad);
  return Math.max(0,w)*Math.max(0,h)
 }
 function avoidArt(origin,r,trigger,area){
  if(!area?.target)return origin;
  const {target,art,hit}=area,gap=14;
  const overlap=(point,box,pad)=>overlapAt(point,r,box,pad);
  if(!overlap(origin,target,gap)&&!overlap(origin,art))return origin;
  const xs=[origin.x,8,window.innerWidth-r.width-8],ys=[origin.y,8,window.innerHeight-r.height-8];
  for(const box of [target,trigger,hit,art])if(box){
   xs.push(Math.floor(box.left-gap-r.width),Math.ceil(box.right+gap));
   ys.push(Math.floor(box.top-gap-r.height),Math.ceil(box.bottom+gap))
  }
  // A sweeping path can span the entire view. Protect the segment the
  // artist actually picked first, then its extent, the swatch and the artwork.
  const ax=trigger?(trigger.left+trigger.right)/2:origin.x;
  const ay=trigger?(trigger.top+trigger.bottom)/2:origin.y;
  let best=origin,score;
  for(const x of xs)for(const y of ys){
   const pt=bounded(x,y,r);
   // Compare the distance from the swatch with the equivalent strip of
   // covered art. Saving a few pixels should not push the picker far away.
   const reach=Math.hypot(ax-clamp(ax,pt.x,pt.x+r.width),ay-clamp(ay,pt.y,pt.y+r.height));
   const next=[overlap(pt,hit,gap),overlap(pt,target,gap),overlap(pt,trigger,8),
    reach+overlap(pt,art)/Math.min(r.width,r.height),Math.hypot(pt.x-origin.x,pt.y-origin.y)];
   const diff=score?next.findIndex((v,i)=>v!==score[i]):-1;
   if(!score||diff>=0&&next[diff]<score[diff]){score=next;best=pt}
  }
  return best
 }
 function placeWindow(){
  if(!dialog.open)return;
  if(options?.guardedPlacement){
   const r=dialog.getBoundingClientRect(),point=options.guardedPlacement({width:r.width,height:r.height,manual,previous:options.placed});
   if(!point)return false;
   options.placed=pinAt(point.x,point.y);return true
  }
  if(manual){pinAt(manual.x,manual.y);return}
  const r=dialog.getBoundingClientRect(),a=anchor?.isConnected&&anchor.getClientRects().length?anchor.getBoundingClientRect():null;
  const W=window.innerWidth,H=window.innerHeight,gap=12;
  let origin=bounded((W-r.width)/2,(H-r.height)/2,r);
  if(a&&a.bottom>0&&a.right>0&&a.top<H&&a.left<W){
   if(a.right+gap+r.width+8<=W)origin=bounded(a.right+gap,a.top-22,r);
   else if(a.left-gap-r.width>=8)origin=bounded(a.left-gap-r.width,a.top-22,r);
   else if(a.bottom+gap+r.height+8<=H)origin=bounded(a.left+(a.width-r.width)/2,a.bottom+gap,r);
   else if(a.top-gap-r.height>=8)origin=bounded(a.left+(a.width-r.width)/2,a.top-gap-r.height,r);
  }
  const area=options?.paintArea?.(),key=options?.placementSession;
  const recentPoint=key&&automatic?.key===key?automatic.point:null;
  const inside=recentPoint&&bounded(recentPoint.x,recentPoint.y,r);
  const suitable=inside&&inside.x===recentPoint.x&&inside.y===recentPoint.y&&area?.target&&
   !overlapAt(inside,r,area.target,14)&&!overlapAt(inside,r,area.hit,14)&&!overlapAt(inside,r,a,8);
  const point=suitable?inside:avoidArt(origin,r,a,area);
  const placed=pinAt(point.x,point.y);
  if(key)automatic={key,point:placed}
 }
 function finishTitleDrag(e,keep){
  const d=drag;if(!d||e&&e.pointerId!==d.id)return;
  drag=null;dialog.classList.remove('picker-dragging');
  if(keep&&d.where)manual=d.where;else if(!keep&&d.where)placeWindow();
  if(titlebar.hasPointerCapture(d.id))titlebar.releasePointerCapture(d.id);
 }
 titlebar.addEventListener('pointerdown',e=>{
  if(!dialog.open||drag||!e.isPrimary||e.button!==0||e.target.closest('button,input,textarea,select,a'))return;
  const r=dialog.getBoundingClientRect();
  try{titlebar.setPointerCapture(e.pointerId)}catch{return}
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,where:null};
  e.preventDefault();e.stopPropagation()
 });
 titlebar.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;if(!drag.where&&Math.hypot(x,y)<3)return;
  dialog.classList.add('picker-dragging');drag.where=pinAt(drag.left+x,drag.top+y)
 });
 titlebar.addEventListener('pointerup',e=>finishTitleDrag(e,true));
 titlebar.addEventListener('pointercancel',e=>finishTitleDrag(e,false));
 titlebar.addEventListener('lostpointercapture',e=>finishTitleDrag(e,false));
 const resize=()=>{if(dialog.open){finishTitleDrag(null,false);if(placeWindow()===false)finish(false)}};
 window.addEventListener('resize',resize);
 function finish(apply,clear=false,restore=true){if(!options)return;const config=options,result=clear?{...current(),clear:true}:current();options=null;finishTitleDrag(null,false);squareDrag=false;if(apply){if(!clear&&config.rememberRecent!==false){recent=[result.hex,...recent.filter(v=>v!==result.hex)].slice(0,14);try{localStorage.setItem('studio-recent-colors',JSON.stringify(recent));}catch{}}config.apply(result);}else config.cancel?.();dialog.close();anchor=null;if(!restore)return;if(config.focusTarget){cancelFocusRecovery();cancelFocusRecovery=restorePaintFocus(document,config.focusTarget);}else config.returnFocus?.();}
 function numeric(input){if(input.value===''||!Number.isFinite(input.valueAsNumber))return;const key=input.dataset.channel,value=clamp(input.value,Number(input.min),Number(input.max));if(['r','g','b'].includes(key)){const rgb=colorRGB(current().hex);rgb[key]=value;color={...color,...rgbToHsv(rgb.r,rgb.g,rgb.b)};}else if(key==='a')color.a=value/100;else color[key]=value;input.value=value;$('.picker-error').textContent='';render();}
 dialog.addEventListener('input',e=>{if(e.target.dataset.channel)numeric(e.target);else if(e.target.matches('.picker-hue')){color.h=Number(e.target.value);render();}else if(e.target.matches('.picker-alpha')){color.a=Number(e.target.value)/100;render();}else if(e.target.id==='picker-hex'){const parsed=typedHex(e.target.value);if(parsed){color={...color,...rgbToHsv(...Object.values(colorRGB(parsed.hex)))};if(e.target.value.replace('#','').length===8)color.a=parsed.a;$('.picker-error').textContent='';render(true,e.target);}else $('.picker-error').textContent=options?.hexDigits===6?'请输入六位 HEX，例如 #3b82f6':'请输入 3 或 6 位 HEX，例如 #3b82f6';}});
 for(const input of dialog.querySelectorAll('[data-channel]')){const unit=input.nextElementSibling;unit.classList.add('wc-parameter-unit');numberSurface(input,unit);}
 const stopScrub=installScrub(dialog,{preview:numeric,commit:numeric,cancel:numeric});
 $('.picker-square').onpointerdown=e=>{squareDrag=true;e.currentTarget.setPointerCapture(e.pointerId);square(e);};function square(e){const r=$('.picker-square').getBoundingClientRect();color.s=clamp((e.clientX-r.x)/r.width*100,0,100);color.v=100-clamp((e.clientY-r.y)/r.height*100,0,100);render();}$('.picker-square').onpointermove=e=>{if(squareDrag)square(e);};$('.picker-square').onpointerup=()=>squareDrag=false;$('.picker-square').onpointercancel=()=>squareDrag=false;$('.picker-square').onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const delta=e.shiftKey?10:1;color.s=clamp(color.s+(e.key==='ArrowLeft'?-delta:e.key==='ArrowRight'?delta:0),0,100);color.v=clamp(color.v+(e.key==='ArrowDown'?-delta:e.key==='ArrowUp'?delta:0),0,100);render();}};
 $('.picker-old').onclick=()=>load(original);
 // Clicking outside the picker dialog (e.g. on the canvas) auto-applies the chosen color & closes cleanly.
 dialog.addEventListener('pointerdown',e=>{
  if(!dialog.open||drag||squareDrag||e.target!==dialog||!e.isPrimary||e.button!==0)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){
   e.preventDefault();
   if(typedHex($('#picker-hex').value))finish(true);else finish(false);
  }
 });
 dialog.addEventListener('keydown',e=>{if(options?.guardedPlacement&&e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();finish(false);return}if(e.key==='Enter'&&!e.isComposing&&!(options?.presets&&e.target.closest('button'))){e.preventDefault();dialog.querySelector('[data-picker=apply]').click();}});dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});dialog.onclick=async e=>{const action=e.target.closest('[data-picker]')?.dataset.picker;if(action==='cancel'||action==='close')finish(false);if(action==='apply'){if(!typedHex($('#picker-hex').value)){$('.picker-error').textContent='请先修正 HEX 颜色';return;}finish(true);}if(action==='transparent'){if(options?.clearLabel){finish(true,true);return}color.a=0;render();}if(action==='eyedropper'){if(!window.EyeDropper){$('.picker-error').textContent='此浏览器不支持屏幕取色，请使用数值或色区';return;}const owner=options;try{const result=await new EyeDropper().open();if(owner&&options===owner)load({hex:result.sRGBHex,a:color.a});}catch(error){if(owner&&options===owner&&error.name!=='AbortError')$('.picker-error').textContent='取色未完成，请重试';}}};
 function samples(config){
  const palette=Array.isArray(config.presets)?config.presets.filter(v=>/^#[0-9a-f]{6}$/i.test(v)):[];
  const list=$('.picker-swatches>div');list.replaceChildren();$('.picker-swatches>span').textContent=palette.length?'色样':'最近使用';
  const button=(value,preset)=>{
   const b=document.createElement('button');b.type='button';b.style.background=value;b.title=(preset?'套用色样 ':'最近使用 ')+value;b.setAttribute('aria-label',b.title);
   if(preset)b.dataset.pickerPreset=value;
   b.onclick=()=>{load({hex:value,a:color.a});if(preset)finish(true);};list.append(b);
  };
  for(const value of palette)button(value,true);
  for(const value of recent)if(!palette.some(p=>p.toLowerCase()===value.toLowerCase()))button(value,false);
 }
 return {open(config){if(options)finish(false);cancelFocusRecovery();const trigger=config.focusTarget?.()||document.activeElement;anchor=trigger&&!dialog.contains(trigger)?trigger:null;const owner=options={...config};original={hex:parseColor(config.color)?.hex||'#000000',a:config.alpha??parseColor(config.color)?.a??1};const heading=(config.subject?config.subject+' · ':'')+(config.title||'颜色');$('#picker-title').textContent=heading;$('#picker-title').title=heading;$('.picker-error').textContent='';$('.picker-alpha-label').hidden=config.alphaEnabled===false;$('[data-channel=a]').closest('label').hidden=config.alphaEnabled===false;const clear=$('[data-picker=transparent]');clear.hidden=config.alphaEnabled===false&&!config.clearLabel;clear.textContent=config.clearLabel||'透明';$('[data-picker=eyedropper]').disabled=!window.EyeDropper;$('[data-picker=eyedropper]').title=window.EyeDropper?'从屏幕任意位置取色':'此浏览器不提供屏幕取色，可继续使用数值与色区';samples(config);
 if(config.guardedPlacement)dialog.style.visibility='hidden';
 dialog.showModal();load(original);const placed=placeWindow();
 if(config.guardedPlacement){dialog.style.visibility='';if(placed===false){finish(false,false,false);return null}
  // Hidden during placement, so showModal could not choose its usual first control.
  $('[data-picker=close]').focus({preventScroll:true});
 }
 return ()=>{if(options===owner){stopScrub.cancel();finish(false,false,false)}}},manualPosition(){return manual&&{...manual}},destroy(){if(options)finish(false);cancelFocusRecovery();stopScrub();window.removeEventListener('resize',resize);dialog.remove();}};
}
// One live paint swatch face, independent of the data model and the host.
// SVG attributes, authored CSS, vector paths and gradient stops keep their
// own adapters; they do not silently acquire unsupported paint capabilities.
export function createPaintChip(document,button=document.createElement('button')){
 button.type='button';button.classList.add('color-chip','wc-paint-chip');
 if(!button.querySelector(':scope>span'))button.append(document.createElement('span'),document.createElement('small'));
 button.setAttribute('aria-haspopup','dialog');return button;
}
export function syncPaintChip(button,{color,alpha=1,empty=false,label='编辑颜色',valueText}={}){
 const parsed=parseColor(color),a=clamp(alpha,0,1),hex=parsed?.hex?.toUpperCase();
 const text=valueText??(empty?'无颜色':hex||'自定颜色');
 const state=empty?'none':!parsed?(/^(?:url\(|渐变\/引用)/i.test(valueText||'')?'reference':'custom'):a===0?'transparent':'color';
 if(button.dataset.paintState!==state)button.dataset.paintState=state;
 if(button.dataset.empty!==String(empty))button.dataset.empty=String(empty);
 const name=label+' · '+text+(parsed&&!empty?' · '+Math.round(a*100)+'%':'');
 if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
 if(button.title!==name+' · 打开颜色面板')button.title=name+' · 打开颜色面板';
 const swatch=button.querySelector(':scope>span'),small=button.querySelector(':scope>small');
 const fill=parsed&&!empty?cssColor(parsed.hex,a):'transparent';
 const background='linear-gradient('+fill+','+fill+'),repeating-conic-gradient(#656565 0% 25%,#999 0% 50%) 0 0 / 6px 6px';
 if(swatch.style.background!==background)swatch.style.background=background;
 if(small.textContent!==text)small.textContent=text;
}
export function installColorInputs(root,picker,resolve=()=>null){const document=root.ownerDocument;
 let queued=false;
 function refresh(){queued=false;for(const input of root.querySelectorAll('input[type=color]')){
  let button=input.nextElementSibling;
  if(!button?.matches('.color-chip')){button=createPaintChip(document);input.after(button);}
  else createPaintChip(document,button);
  input.classList.add('native-color-value');input.tabIndex=-1;input.setAttribute('aria-hidden','true');
  button.onclick=()=>{
   if(input.disabled||button.disabled)return;
   const config=resolve(input)||{color:input.value,alphaEnabled:false,apply:({hex})=>{input.value=hex;input.dispatchEvent(new Event('change',{bubbles:true}));}};
   const returnFocus=config.returnFocus||(()=>{if(button.isConnected&&!button.disabled&&button.getClientRects().length)button.focus({preventScroll:true});});
   picker.open({...config,returnFocus,title:config.title||input.getAttribute('aria-label')||input.closest('label')?.childNodes[0]?.textContent||'颜色'});
  };
  if(button.disabled!==input.disabled)button.disabled=input.disabled;
  const config=resolve(input),label=input.getAttribute('aria-label')||input.closest('label')?.childNodes[0]?.textContent?.trim()||'编辑颜色';
  syncPaintChip(button,{color:input.value,alpha:Number(((input.dataset.css==='background-color'||input.hasAttribute('data-palette-color'))?input.dataset.alpha:undefined)??config?.alpha??input.dataset.alpha??1),empty:input.dataset.noPaint==='true',label});
 }}
 const observer=new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(refresh);}});
 observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','value','data-alpha','data-no-paint']});
 root.addEventListener('change',refresh);refresh();return {refresh,destroy(){observer.disconnect();root.removeEventListener('change',refresh);}};
}
