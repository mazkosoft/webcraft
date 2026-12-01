export function mountArtboardOverview({center,footer,getProject,getPages,navigate,flush,notice,savePositions,onSelection=()=>{},onActive=()=>{}}){
 const canvas=center.querySelector('.source-preview');
 const panel=document.createElement('section');
 panel.className='artboard-overview';
 panel.hidden=true;
 panel.setAttribute('aria-label','画板总览');
 const grid=document.createElement('div');
 grid.className='artboard-grid';
 panel.append(grid);
 center.append(panel);
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.dataset.artboardOverview='';
 footer.prepend(toggle);
 const cards=new Map(),tiles=new Map(),visible=new Set(),frames=new Map();
 let positions=new Map(),drag=null;
 let session=null,generation=0,active=false,catalog=null;
 const coordinate=value=>Number.isFinite(value)?Math.max(0,Math.min(20000,Math.round(value))):0;
 function arrange(){
  grid.classList.toggle('is-spatial',positions.size>0);
  if(!positions.size){grid.style.minHeight='';grid.style.minWidth='';return;}
  const first=tiles.values().next().value;
  const tileWidth=first?.offsetWidth||0,tileHeight=first?.offsetHeight||0;
  let width=0,height=0;
  for(const [path,tile] of tiles){
   const point=positions.get(path);
   if(!point)continue;
   tile.style.left=point.x+'px';tile.style.top=point.y+'px';
   width=Math.max(width,point.x+tileWidth);
   height=Math.max(height,point.y+tileHeight);
  }
  grid.style.minWidth=width+'px';grid.style.minHeight=height+'px';
 }
 function seed(){
  if(positions.size)return;
  positions=new Map([...tiles].map(([path,tile])=>[path,{x:tile.offsetLeft,y:tile.offsetTop}]));
 }
 function shift(path,x,y){
  positions.set(path,{x:coordinate(x),y:coordinate(y)});
  arrange();
 }
 function moveControl(path,name){
  const control=document.createElement('button');
  control.type='button';control.className='artboard-move';control.textContent='↕';
  control.setAttribute('aria-label','移动画板 '+name);control.title='拖动或使用方向键移动画板';
  control.onpointerdown=event=>{
   if(event.button!==0||drag)return;
   const tile=tiles.get(path);
   const start=positions.get(path)||{x:tile.offsetLeft,y:tile.offsetTop};
   drag={path,control,id:event.pointerId,start,x:event.clientX+panel.scrollLeft,y:event.clientY+panel.scrollTop,moved:false};
   control.setPointerCapture(event.pointerId);
  };
  control.onpointermove=event=>{
   if(drag?.id!==event.pointerId||drag.control!==control)return;
   const x=event.clientX+panel.scrollLeft-drag.x,y=event.clientY+panel.scrollTop-drag.y;
   if(!drag.moved&&Math.hypot(x,y)<4)return;
   seed();drag.moved=true;shift(path,drag.start.x+x,drag.start.y+y);
  };
  const end=(event,cancel)=>{
   if(drag?.id!==event.pointerId||drag.control!==control)return;
   const previous=drag;drag=null;
   if(previous.moved&&cancel)shift(path,previous.start.x,previous.start.y);
   if(previous.moved&&!cancel)savePositions(Object.fromEntries(positions));
   if(control.hasPointerCapture(event.pointerId))control.releasePointerCapture(event.pointerId);
  };
  control.onpointerup=event=>end(event,false);
  control.onpointercancel=control.onlostpointercapture=event=>end(event,true);
  control.onkeydown=event=>{
   const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
   if(!direction)return;
   event.preventDefault();event.stopPropagation();seed();
   const from=positions.get(path),step=event.shiftKey?48:12;
   shift(path,from.x+direction[0]*step,from.y+direction[1]*step);
   savePositions(Object.fromEntries(positions));
  };
  return control;
 }
 const release=id=>{if(id)void fetch('/api/source-project/'+encodeURIComponent(id),{method:'DELETE',keepalive:true}).catch(()=>{});};
 const resize=new ResizeObserver(entries=>{
  for(const {target,contentRect} of entries){
   const frame=frames.get(target);
   if(frame)frame.style.transform='scale('+contentRect.width/1440+')';
  }
 });
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const host=entry.target;
   if(entry.isIntersecting)visible.add(host);
   else{
    visible.delete(host);
    frames.get(host)?.remove();
    frames.delete(host);
   }
  }
  paint();
 },{root:panel});
 function paint(){
  if(!active||!session)return;
  const focus=document.activeElement?.closest('.artboard-tile');
  const preferred=focus?.querySelector('.artboard-preview');
  const region=panel.getBoundingClientRect(),centerY=(region.top+region.bottom)/2;
  const ranked=[...visible].map(host=>{
   const rect=host.getBoundingClientRect();
   return {host,score:host===preferred?-1:Math.abs((rect.top+rect.bottom)/2-centerY)};
  }).sort((a,b)=>a.score-b.score);
  const wanted=new Set(ranked.slice(0,8).map(item=>item.host));
  for(const [host,frame] of frames){
   if(wanted.has(host))continue;
   frame.remove();frames.delete(host);
  }
  for(const host of wanted){
   if(frames.has(host))continue;
   const frame=document.createElement('iframe');
   frame.title='网页画板预览';
   frame.tabIndex=-1;frame.inert=true;
   frame.setAttribute('sandbox','');
   frame.referrerPolicy='no-referrer';
   frame.src=session.url+'/'+host.dataset.path.split('/').map(encodeURIComponent).join('/');
   frame.style.transform='scale('+host.clientWidth/1440+')';
   frames.set(host,frame);host.append(frame);
  }
 }
 function synchronize(){
  if(active&&catalog!==null&&catalog!==JSON.stringify(getPages())){
   close();void open();return;
  }
  const entry=getProject()?.entry;
  for(const [path,button] of cards)button.setAttribute('aria-pressed',String(path===entry));
  onSelection(active&&cards.has(entry)?entry:null);
 }
 function close(){
  generation++;active=false;catalog=null;panel.hidden=true;
  panel.removeAttribute('aria-busy');
  center.classList.remove('is-artboard-overview');
  canvas.inert=false;
  onActive(false);
  onSelection(null);
  toggle.textContent='总览';toggle.setAttribute('aria-pressed','false');
  observer.disconnect();resize.disconnect();
  drag=null;positions.clear();visible.clear();frames.clear();cards.clear();tiles.clear();grid.replaceChildren();arrange();
  release(session?.id);session=null;
 }
 async function open(){
  const project=getProject(),request=++generation;
  if(!project)return;
  active=true;
  toggle.textContent='单页';toggle.setAttribute('aria-pressed','true');
  center.classList.add('is-artboard-overview');
  canvas.inert=true;
  onActive(true);
  panel.hidden=false;panel.setAttribute('aria-busy','true');
  const stale=()=>request!==generation||project!==getProject()||!panel.isConnected;
  try{
   if(!await flush()){if(!stale())close();return;}
   if(stale())return;
   const pages=getPages(),saved=project.editorArtboards;
   catalog=JSON.stringify(pages);
   for(const {path,name} of pages){
    const tile=document.createElement('div');
    tile.className='artboard-tile';
    const button=document.createElement('button'),preview=document.createElement('span'),label=document.createElement('span');
    button.type='button';button.className='artboard-card';button.dataset.artboardPage=path;
    label.textContent=name;preview.className='artboard-preview';preview.dataset.path=path;preview.setAttribute('aria-hidden','true');
    button.append(label,preview);
    button.onclick=()=>navigate(path);
    button.ondblclick=()=>{close();toggle.focus();};
    button.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();navigate(path);close();toggle.focus();}};
    tile.append(button,moveControl(path,name));
    cards.set(path,button);tiles.set(path,tile);grid.append(tile);observer.observe(preview);resize.observe(preview);
   }
   if(pages.some(({path})=>Object.hasOwn(saved||{},path))){
    seed();
    const placed=pages.filter(({path})=>Number.isFinite(saved[path]?.x)&&Number.isFinite(saved[path]?.y));
    const rowHeight=(tiles.values().next().value?.offsetHeight||0)+16;
    const rowWidth=(tiles.values().next().value?.offsetWidth||0)+16;
    const columns=Math.max(1,Math.floor((grid.clientWidth+16)/rowWidth));
    const startY=Math.max(0,...placed.map(({path})=>coordinate(saved[path].y)+rowHeight));
    let unplaced=0;
    for(const {path} of pages){
     const point=saved[path];
     if(Number.isFinite(point?.x)&&Number.isFinite(point?.y))positions.set(path,{x:coordinate(point.x),y:coordinate(point.y)});
     else{
      positions.set(path,{x:coordinate((unplaced%columns)*rowWidth),y:coordinate(startY+Math.floor(unplaced/columns)*rowHeight)});
      unplaced++;
     }
    }
    arrange();
   }
   synchronize();
   const response=await fetch('/api/source-project',{method:'POST',headers:{'Content-Type':'application/json','X-Webcraft-Project-Cover':'1'},body:JSON.stringify(project)});
   if(!response.ok)throw Error('无法加载画板预览');
   const next=await response.json();
   if(stale()){release(next.id);return;}
   session=next;paint();
  }catch(error){if(!stale()){close();notice(error.message);}}
  finally{if(!stale())panel.removeAttribute('aria-busy');}
 }
 toggle.onclick=()=>active?close():void open();
 const exitOnEscape=event=>{if(active&&event.key==='Escape'){event.stopPropagation();event.preventDefault();close();toggle.focus();}};
 panel.onkeydown=toggle.onkeydown=exitOnEscape;
 panel.addEventListener('focusin',paint);
 panel.addEventListener('scroll',()=>{
  if(active)requestAnimationFrame(paint);
 },{passive:true});
 close();
 return {close,synchronize};
}
