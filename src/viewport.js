import {describeViewportScope} from './designer-context.js';
export function createViewport({root,frame,stage,initial,onDevice=()=>{}}){
 const viewport=root.querySelector('.source-preview'),surface=document.createElement('div');surface.className='canvas-surface';stage.before(surface);surface.append(stage);stage.style.margin='0';let width=1440,height=900,zoom=1,fit=true,device='desktop',timer,lastLayout=null;
 viewport.style.overflowAnchor='none';
 const controls=document.createElement('div');controls.className='viewport-controls';controls.innerHTML='<select id="canvas-device" aria-label="设备"><option value="desktop">桌面</option><option value="tablet">平板</option><option value="mobile">手机</option><option value="landscape">手机横屏</option><option value="custom">自定义</option></select><label>W <input id="canvas-width" type="number" min="240" max="3840" value="1440" aria-label="画布宽度"></label><label>H <input id="canvas-height" type="number" min="240" max="3000" value="900" aria-label="画布高度"></label><button id="canvas-orientation" title="交换宽高">交换</button><label><input id="canvas-breakpoint" type="checkbox" title="仅当前编辑器宽度档（非原站媒体查询）应用改动">仅当前宽度档</label><span id="canvas-scope-status" aria-live="polite" title="这是编辑器定义的宽度档；原网页的媒体查询不会被改写">所有宽度</span>';root.querySelector('.source-controls').prepend(controls);
 const preset={desktop:[1440,900],tablet:[768,1024],mobile:[390,844],landscape:[844,390]};
 const more=document.createElement('details');more.className='viewport-options';
 const summary=document.createElement('summary');summary.textContent='视口选项';more.append(summary);
 for(const selector of ['#canvas-height','#canvas-orientation','#canvas-breakpoint','#canvas-scope-status']){
  const control=controls.querySelector(selector);more.append(control.closest('label')||control);
 }
 controls.append(more);
 function updateScope(){const info=describeViewportScope(width,{local:controls.querySelector('#canvas-breakpoint').checked});const summary=controls.querySelector('#canvas-scope-status');summary.textContent=info.label;summary.title=info.detail;summary.dataset.band=info.band;summary.dataset.local=String(controls.querySelector('#canvas-breakpoint').checked);}
 // Automatic reflow preserves the design coordinate at the viewport center.
 function layout(center=true){
  const compact=viewport.closest('[data-compact-dock=right]')!==null;
  const pinTop=compact||lastLayout?.compact;
  const vw=viewport.clientWidth,vh=viewport.clientHeight;
  if(vw<=0||vh<=0)return;
  if(!center&&lastLayout&&lastLayout.vw===vw&&lastLayout.vh===vh&&lastLayout.width===width&&lastLayout.height===height&&lastLayout.zoom===zoom&&lastLayout.compact===compact&&lastLayout.windowWidth===innerWidth&&lastLayout.windowHeight===innerHeight)return;
  const anchor=lastLayout?{x:(viewport.scrollLeft+lastLayout.vw/2-lastLayout.x)/lastLayout.zoom,y:(viewport.scrollTop+(pinTop?0:lastLayout.vh/2)-lastLayout.y)/lastLayout.zoom}:null;
  if(fit&&(center||!lastLayout||lastLayout.vw!==viewport.clientWidth||lastLayout.vh!==viewport.clientHeight)){
   const heightLimit=compact&&!center&&lastLayout?lastLayout.zoom:(viewport.clientHeight-64)/height;
   zoom=Math.max(.15,Math.min(1,(viewport.clientWidth-64)/width,heightLimit));
  }
  frame.style.width=width+'px';frame.style.height=height+'px';frame.style.transform=`scale(${zoom})`;const w=width*zoom,h=height*zoom,sw=Math.max(viewport.clientWidth,w+innerWidth*2),sh=Math.max(viewport.clientHeight,h+innerHeight*2);surface.style.cssText=`position:relative;width:${sw}px;height:${sh}px;min-width:100%;min-height:100%`;stage.style.cssText=`position:absolute;left:${(sw-w)/2}px;top:${(sh-h)/2}px;width:${w}px;height:${h}px;margin:0`;
  if(center){viewport.scrollLeft=(sw-viewport.clientWidth)/2;viewport.scrollTop=(sh-viewport.clientHeight)/2;}else if(anchor){viewport.scrollLeft=(sw-w)/2+anchor.x*zoom-viewport.clientWidth/2;viewport.scrollTop=(sh-h)/2+anchor.y*zoom-(pinTop?0:viewport.clientHeight/2);}lastLayout={x:(sw-w)/2,y:(sh-h)/2,vw:viewport.clientWidth,vh:viewport.clientHeight,zoom,compact,width,height,windowWidth:innerWidth,windowHeight:innerHeight};const label=root.querySelector('#dom-zoom');if(label)label.textContent=Math.round(zoom*100)+'%';
 }
 function change(w,h,next='custom',{preserveView=false}={}){
  if(document.activeElement?.closest('.dom-geometry,.appearance-pane,.parameter-module,.animation-pane'))document.activeElement.blur();
  width=Math.max(240,Math.min(3840,Math.round(w)));height=Math.max(240,Math.min(3000,Math.round(h)));device=next;controls.querySelector('#canvas-device').value=device;controls.querySelector('#canvas-width').value=width;controls.querySelector('#canvas-height').value=height;updateScope();layout(!preserveView);onDevice({width,height,device,local:controls.querySelector('#canvas-breakpoint').checked});
 }
 controls.querySelector('#canvas-device').onchange=e=>{if(preset[e.target.value])change(...preset[e.target.value],e.target.value);};const sizeInput=(e,axis)=>{if(e.type==='input'&&!root.classList.contains('is-scrubbing'))return;const value=e.target.valueAsNumber;if(!Number.isFinite(value)){e.target.value=axis==='width'?width:height;return;}change(axis==='width'?value:width,axis==='height'?value:height);};controls.querySelector('#canvas-width').oninput=controls.querySelector('#canvas-width').onchange=e=>sizeInput(e,'width');controls.querySelector('#canvas-height').oninput=controls.querySelector('#canvas-height').onchange=e=>sizeInput(e,'height');controls.querySelector('#canvas-orientation').onclick=()=>change(height,width,'custom');controls.querySelector('#canvas-breakpoint').onchange=()=>{updateScope();onDevice({width,height,device,local:controls.querySelector('#canvas-breakpoint').checked});};
 const grip=document.createElement('button');grip.type='button';grip.className='viewport-edge';
 grip.setAttribute('aria-label','调整视口宽度');grip.title='拖动调整视口宽度，方向键微调，Esc 取消拖动';stage.append(grip);
 let drag=null,resizeFrame=0;
 function applyWidth(value,next='custom'){
  if(Math.max(240,Math.min(3840,Math.round(value)))!==width||device!==next)change(value,height,next,{preserveView:true});
 }
 const widthAt=x=>drag.width+(x-drag.x)/drag.zoom;
 grip.onpointerdown=event=>{
  if(event.button!==0||drag)return;
  drag={pointer:event.pointerId,x:event.clientX,width,zoom,device,next:width};
  grip.setPointerCapture(event.pointerId);grip.focus({preventScroll:true});event.preventDefault();
 };
 grip.onpointermove=event=>{
  if(drag?.pointer!==event.pointerId)return;
  drag.next=widthAt(event.clientX);
  if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;if(drag)applyWidth(drag.next);});
 };
 function endResize(cancel,x){
  if(!drag)return;
  cancelAnimationFrame(resizeFrame);resizeFrame=0;
  const start=drag,value=cancel?start.width:Number.isFinite(x)?widthAt(x):start.next;drag=null;
  applyWidth(value,cancel||value===start.width?start.device:'custom');
  if(grip.hasPointerCapture(start.pointer))grip.releasePointerCapture(start.pointer);
 }
 grip.onpointerup=event=>{if(drag?.pointer===event.pointerId)endResize(false,event.clientX);};
 grip.onpointercancel=grip.onlostpointercapture=event=>{if(drag?.pointer===event.pointerId)endResize(true);};
 // A captured pointer gesture owns Escape even when reflow moves focus.
 const cancelResizeKey=event=>{if(event.key==='Escape'&&drag){event.preventDefault();event.stopImmediatePropagation();endResize(true);}};
 window.addEventListener('keydown',cancelResizeKey,true);
 grip.onkeydown=event=>{
  if(event.key==='Escape'&&drag){event.preventDefault();endResize(true);return;}
  if(!['ArrowLeft','ArrowRight'].includes(event.key)||drag)return;
  event.preventDefault();applyWidth(width+(event.key==='ArrowRight'?1:-1)*(event.shiftKey?10:1));
 };
 updateScope();if(initial&&Number.isFinite(initial.width)&&Number.isFinite(initial.height)){controls.querySelector('#canvas-breakpoint').checked=!!initial.local;change(initial.width,initial.height,preset[initial.device] ? initial.device:'custom');}
 if(!initial&&root.clientWidth<=650)change(...preset.mobile,'mobile');
 const observer=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>layout(false),30);});observer.observe(viewport);requestAnimationFrame(()=>layout());
 return {setWidth(value){if(Number.isFinite(value)&&value!==width)change(value,height);},restoreDimensions(v){controls.querySelector('#canvas-breakpoint').checked=!!v.local;change(v.width,v.height,v.device);},reflow:()=>layout(false),capture:()=>({fit,zoom,left:viewport.scrollLeft,top:viewport.scrollTop,center:{x:(viewport.scrollLeft+viewport.clientWidth/2-stage.offsetLeft)/zoom,y:(viewport.scrollTop+viewport.clientHeight/2-stage.offsetTop)/zoom}}),restore(v){fit=v.fit;zoom=v.zoom;layout(false);if(Number.isFinite(v.center?.x)&&Number.isFinite(v.center?.y)){viewport.scrollLeft=stage.offsetLeft+v.center.x*zoom-viewport.clientWidth/2;viewport.scrollTop=stage.offsetTop+v.center.y*zoom-viewport.clientHeight/2;}else{viewport.scrollLeft=v.left;viewport.scrollTop=v.top;}},fit(){fit=true;layout();},actual(){fit=false;zoom=1;layout();},zoom(delta,anchor=null){fit=false;const r=stage.getBoundingClientRect(),old=zoom,x=anchor?.x??width/2,y=anchor?.y??height/2,screenX=r.x+x*old,screenY=r.y+y*old;zoom=Math.max(.15,Math.min(3,zoom+delta));layout(false);const n=stage.getBoundingClientRect();viewport.scrollLeft+=n.x+x*zoom-screenX;viewport.scrollTop+=n.y+y*zoom-screenY;},focus(b){if(!b)return;fit=false;zoom=Math.max(.15,Math.min(2,(viewport.clientWidth-80)/b.w,(viewport.clientHeight-80)/b.h));layout(false);viewport.scrollLeft=stage.offsetLeft+(b.x+b.w/2)*zoom-viewport.clientWidth/2;viewport.scrollTop=stage.offsetTop+(b.y+b.h/2)*zoom-viewport.clientHeight/2;},size:()=>({width,height,device,local:controls.querySelector('#canvas-breakpoint').checked}),destroy(){window.removeEventListener('keydown',cancelResizeKey,true);observer.disconnect();clearTimeout(timer);cancelAnimationFrame(resizeFrame);}};
}
