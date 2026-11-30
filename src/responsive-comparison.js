const widths=[320,360,375,414,480,640,768,992,1024,1280,1440,1920];

/** Uses a temporary, script-disabled snapshot of the active source project. */
export function openResponsiveComparison({root,snapshot,compile,runtimeVersion,editAt,initialWidth}){
 const dialog=document.createElement('dialog');dialog.className='responsive-comparison';dialog.setAttribute('aria-label','并排比较网页宽度');
 dialog.innerHTML='<header><h2>并排比较网页宽度</h2><button type="button" data-compare-close>返回编辑</button></header><button type="button" data-compare-scan disabled>检查十二种宽度</button><div data-compare-results aria-live="polite"></div><p role="status" data-compare-status>正在准备对照预览…</p><div data-compare-views></div>';
 root.append(dialog);
 const status=dialog.querySelector('[data-compare-status]'),views=dialog.querySelector('[data-compare-views]');
 const cards=[];let project,session,closed=false,scan=null;
 const scanButton=dialog.querySelector('[data-compare-scan]'),scanResults=dialog.querySelector('[data-compare-results]');
 const release=id=>fetch('/api/source-project/'+id,{method:'DELETE'}).catch(()=>{});
 const observer=new ResizeObserver(entries=>{for(const {target}of entries)cards.find(card=>card.stage===target)?.fit();});
 function close(){
  if(closed)return;closed=true;observer.disconnect();window.removeEventListener('message',receive);
  for(const card of cards)clearTimeout(card.timer);
  stopScan();
  if(session)void release(session.id);
  dialog.remove();
 }
 dialog.addEventListener('close',close,{once:true});
 dialog.querySelector('[data-compare-close]').onclick=()=>dialog.close();
 function receive(event){
  if(closed||!session||event.origin!==session.url||event.data?.page!==project.entry)return;
  if(scan&&event.source===scan.frame.contentWindow){
   if(event.data.type==='source-ready')scanWidth();
   else if(event.data.type==='source-responsive-audit'&&event.data.request===scan.request){
    const data=event.data,width=widths[scan.index];
    const item=document.createElement('button');item.type='button';
    item.textContent=width+' px · '+(data.overflow>1?'溢出 '+Math.round(data.overflow)+' px':'通过横向检查');
    item.onclick=()=>{dialog.close();editAt(width);};scanResults.append(item);
    if(++scan.index<widths.length)scanWidth();else stopScan();
   }
   return;
  }
  const card=cards.find(item=>item.frame?.contentWindow===event.source);if(!card)return;
  const data=event.data;
  if(data.type==='source-ready'){
   try{
    const send=message=>event.source.postMessage(message,session.url);
    send({type:'source-patches',patches:compile(project,card.width),compiled:true});
    send({type:'source-mode',selecting:false});
    send({type:'canvas-command',action:'inspect-responsive',request:card.request});
   }catch(error){card.status.textContent=error.message;}
  }else if(data.type==='source-responsive-audit'&&data.request===card.request){
   clearTimeout(card.timer);
   card.status.textContent=data.overflow>1?'页面多出 '+Math.round(data.overflow)+' px 横向滚动':'页面没有横向滚动溢出';
   card.edit.disabled=false;
  }
 }
 function stopScan(){
  if(!scan)return;
  clearTimeout(scan.timer);scan.frame.remove();scan=null;
  scanButton.disabled=false;scanButton.textContent='重新检查十二种宽度';
 }
 function scanWidth(){
  const width=widths[scan.index];scan.frame.style.width=width+'px';scan.request=crypto.randomUUID();
  try{
   const send=message=>scan.frame.contentWindow.postMessage(message,session.url);
   send({type:'source-patches',patches:compile(project,width),compiled:true});
   send({type:'source-mode',selecting:false});
   send({type:'canvas-command',action:'inspect-responsive',request:scan.request});
  }catch(error){status.textContent=error.message;stopScan();}
 }
 const previewURL=()=>session.url+'/'+project.entry.split('/').map(encodeURIComponent).join('/')+'?webcraft_mode=edit';
 scanButton.onclick=()=>{
  if(!session||scan)return;
  scanResults.replaceChildren();scanButton.disabled=true;scanButton.textContent='正在检查…';
  const frame=document.createElement('iframe');frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
  frame.setAttribute('sandbox','allow-scripts allow-same-origin');
  frame.style.cssText='position:fixed;left:-12000px;top:0;width:320px;height:900px;border:0;box-sizing:content-box;pointer-events:none';
  scan={frame,index:0,timer:setTimeout(()=>{stopScan();status.textContent='部分宽度未完成检查，可重新尝试。';},12000)};
  dialog.append(frame);frame.src=previewURL();
 };
 function createCard(initial,label){
  const column=document.createElement('section');column.innerHTML='<label><span></span> <select></select></label><button type="button">以此宽度返回编辑</button><p role="status"></p><div class="responsive-comparison-stage"></div>';
  const stage=column.querySelector('.responsive-comparison-stage'),select=column.querySelector('select');
  const card={stage,status:column.querySelector('p'),edit:column.querySelector('button')};
  column.querySelector('span').textContent=label;
  select.replaceChildren(...[...new Set([...widths,initial])].sort((a,b)=>a-b).map(width=>new Option(width+' px',width)));
  select.value=String(initial);
  card.fit=()=>{
   if(!card.frame)return;
   const scale=Math.min(1,stage.clientWidth/card.width);
   card.frame.style.transform='scale('+scale+')';
   card.frame.style.height=Math.max(560,stage.clientHeight/Math.max(.05,scale))+'px';
  };
  function load(){
   const width=Number(select.value);clearTimeout(card.timer);
   card.width=width;card.request=crypto.randomUUID();card.edit.disabled=true;
   card.status.textContent='正在测量…';
   const frame=document.createElement('iframe');card.frame=frame;
   frame.title=label+' '+width+' px';frame.setAttribute('sandbox','allow-scripts allow-same-origin');
   frame.tabIndex=-1;frame.style.width=width+'px';
   stage.replaceChildren(frame);card.fit();
   frame.src=previewURL();
   card.timer=setTimeout(()=>{card.status.textContent='预览尚未返回结果，可重新选择宽度。';},10000);
  }
  select.onchange=load;card.edit.onclick=()=>{dialog.close();editAt(card.width);};
  views.append(column);cards.push(card);observer.observe(stage);load();
 }
 window.addEventListener('message',receive);dialog.showModal();
 void (async()=>{
  try{
   project=await snapshot();if(closed)return;
   const response=await fetch('/api/source-project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(project)});
   const next=await response.json();
   if(!response.ok)throw Error(next.error||'无法建立对照预览');
   if(closed){await release(next.id);return;}
   session=next;
   if(session.runtimeVersion!==runtimeVersion){void release(session.id);session=null;throw Error('请重新启动本目录的编辑器服务。');}
   status.textContent='同一页面的只读对照。选择一个宽度可返回画布继续编辑。';
   scanButton.disabled=false;
   createCard(initialWidth,'左侧宽度');createCard(initialWidth<=480?1440:375,'右侧宽度');
  }catch(error){if(!closed)status.textContent=error.message;}
 })();
}
