import {sourcePages} from './source-project.js';

const viewportWidth=1200;
const viewportHeight=760;
const maxActive=10;

/** Render saved projects through the existing, isolated browser preview. */
export function mountProjectCovers(home,readProject){
 const entries=new Map();
 let running=0;
 const release=id=>{if(id)void fetch('/api/source-project/'+encodeURIComponent(id),{method:'DELETE',keepalive:true}).catch(()=>{});};
 function scale(entry){
  const {clientWidth:w,clientHeight:h}=entry.host;
  if(w&&h&&entry.frame)entry.frame.style.transform='scale('+Math.max(w/viewportWidth,h/viewportHeight)+')';
 }
 const resize=new ResizeObserver(items=>{
  for(const {target} of items){const entry=entries.get(target);if(entry)scale(entry);}
 });
 function unload(entry){
  entry.generation++;
  if(entry.frame){entry.frame.remove();entry.frame=null;running--;}
  if(entry.session){release(entry.session);entry.session=null;}
  if(!entry.failed)entry.host.dataset.coverState='idle';
 }
 async function load(entry){
  running++;
  entry.host.dataset.coverState='loading';
  const generation=++entry.generation;
  const stale=()=>entry.generation!==generation||!entry.host.isConnected||home.hidden;
  let id,attached=false;
  try{
   const project=await readProject(entry.id);
   if(stale())return;
   const pages=sourcePages(project),path=pages.find(path=>path===project.projectCover)||pages[0];
   if(!path)throw Error('没有可预览的页面');
   const response=await fetch('/api/source-project',{method:'POST',headers:{'Content-Type':'application/json','X-Webcraft-Project-Cover':'1'},body:JSON.stringify(project)});
   if(!response.ok)throw Error('无法打开预览服务');
   const session=await response.json();id=session.id;
   if(stale())return;
   if(!entry.visible){entry.host.dataset.coverState='idle';return;}
   const frame=document.createElement('iframe');
   frame.title='项目封面预览';frame.tabIndex=-1;frame.inert=true;
   frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
   frame.width=viewportWidth;frame.height=viewportHeight;
   frame.onload=()=>{if(entry.frame===frame&&!stale())entry.host.dataset.coverState='ready';};
   frame.src=session.url+'/'+path.split('/').map(encodeURIComponent).join('/');
   entry.frame=frame;entry.session=id;attached=true;
   entry.host.append(frame);scale(entry);
  }catch{
   if(!stale()){entry.failed=true;entry.host.dataset.coverState='failed';}
  }finally{
   if(!attached){release(id);running--;pump();}
  }
 }
 function pump(){
  if(home.hidden)return;
  for(const entry of entries.values()){
   if(running>=maxActive)break;
   if(entry.visible&&!entry.failed&&entry.host.dataset.coverState==='idle')void load(entry);
  }
 }
 const intersection=new IntersectionObserver(records=>{
  for(const item of records){
   const entry=entries.get(item.target);if(!entry)continue;
   entry.visible=item.isIntersecting;
   if(!entry.visible&&entry.frame)unload(entry);
  }
  pump();
 },{rootMargin:'70px 0px'});
 function clear(){
  intersection.disconnect();resize.disconnect();
  for(const entry of entries.values())unload(entry);
  entries.clear();
 }
 function scan(){
  for(const host of home.querySelectorAll('.ux-preview')){
   if(entries.has(host))continue;
   const id=host.closest('[data-project-id]')?.dataset.projectId;
   if(!id)continue;
   entries.set(host,{host,id,generation:0,visible:false});
   host.dataset.coverState='idle';intersection.observe(host);resize.observe(host);
  }
 }
 addEventListener('pagehide',clear);
 addEventListener('pageshow',scan);
 return {clear,scan};
}
