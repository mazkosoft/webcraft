export function createResponsiveAudit({setWidth,inspect,locate,compare,showWidthSource,onMeasurement,canRepairPlacement,repairPlacement}){
 const element=document.createElement('section');element.className='responsive-audit';
 element.innerHTML='<p>在真实页面上检查指定宽度。定位后可以直接编辑该对象。</p><div data-audit-widths role="group" aria-label="检查宽度"></div><button type="button" data-audit-run>检查当前宽度</button><button type="button" data-audit-compare>并排比较两种宽度</button><p role="status" data-audit-result></p><ul></ul>';
 const widths=element.querySelector('[data-audit-widths]'),status=element.querySelector('[data-audit-result]'),list=element.querySelector('ul');
 let pending=null,timer;
 function clear(){
  pending=null;clearTimeout(timer);list.replaceChildren();status.textContent='';
 }
 function run(){
  clear();status.textContent='正在测量…';pending=crypto.randomUUID();
  if(!inspect(pending)){clear();status.textContent='请等待画布加载，并返回网页设计。';return;}
  timer=setTimeout(()=>{clear();status.textContent='当前画布尚未返回测量结果，可重新检查。';},3500);
 }
 for(const width of [320,375,480,640,768,992,1440,1920]){
  const button=document.createElement('button');button.type='button';button.textContent=width+' px';button.dataset.auditWidth=width;
  button.onclick=()=>{setWidth(width);run();};widths.append(button);
 }
 element.querySelector('[data-audit-run]').onclick=run;
 element.querySelector('[data-audit-compare]').onclick=compare;
 function receive(data){
  if(!pending||data.request!==pending)return;
  clear();
  const hits=Array.isArray(data.hits)?data.hits:[];
  status.textContent=data.width+' px · '+(data.overflow>1?'页面横向滚动范围多出 '+Math.round(data.overflow)+' px':'页面没有横向滚动溢出')
   +(hits.length?' · '+hits.length+' 个需检查对象':'')+(data.limited?' · 仅显示部分结果':'')+'（检查时）';
  for(const hit of hits){
   if(typeof hit.key!=='string'||typeof hit.name!=='string'||!Number.isFinite(hit.distance))continue;
   const row=document.createElement('li'),button=document.createElement('button');button.type='button';
   const crop=hit.kind==='text-crop';
   button.textContent=hit.name+(crop?' · 文字可能截断 '+Math.ceil(hit.distance)+' px':' · 越出'+(hit.side==='left'?'左':'右')+'侧 '+Math.ceil(hit.distance)+' px');
   button.onclick=()=>locate(hit.key);
   const source=document.createElement('button');source.type='button';source.textContent=crop?'高度来源':'宽度来源';
   source.setAttribute('aria-label','查看 '+hit.name+(crop?' 的高度来源':' 的宽度来源'));
   source.onclick=()=>showWidthSource(hit.key,source,crop?'height':'width');
   row.append(button,source);
   if(!crop&&canRepairPlacement?.(hit.key)){
    const place=document.createElement('button');place.type='button';
    place.textContent='改为随布局';place.dataset.auditFlowPlacement=hit.key;
    place.title='将固定画布坐标改为随父容器排版，并约束最大宽度。影响所有设备，可撤销。';
    place.onclick=()=>{if(repairPlacement(hit.key))run();};row.append(place);
   }
   list.append(row);
  }
  onMeasurement?.(data);
 }
 return {element,run,clear,receive};
}
