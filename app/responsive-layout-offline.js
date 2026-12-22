'use strict';
// The native ZIP path compiles authored rules; it neither mutates the WCP
// nor feeds any exported DOM back to the project model.
const v1SiteId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function v1SiteLabel(o){return '「'+itemName(o).slice(0,26)+'」'}
const v1TextNativeKeys=new Set('id kind name x y w h rotation r opacity color text size weight lh spacing font align placement pointFit paragraph underline italic link style'.split(' '));
const v1TextDeviceKeys=new Set('x y w h rotation r opacity color size weight lh spacing font align placement pointFit paragraph underline italic'.split(' '));
const v1TypeStyleKeys=new Set('size lh weight spacing font align color italic underline'.split(' '));
function v1PlainTextStyle(project,o){
 if(!o.style)return true;
 const style=Object.hasOwn(project.styles,o.style)&&project.styles[o.style];
 return !!style&&style.kind==='text'&&!!style.values&&Object.entries(style.values).every(([k,v])=>
  v1TypeStyleKeys.has(k)||k==='r'&&v===0||k==='opacity'&&v===100)
}
function v1SiteFlatLeaf(project,p,o){
 return o.kind==='text'&&typeof o.text==='string'&&o.text.trim()&&v1SiteId.test(o.id)&&
  Object.keys(o).every(k=>v1TextNativeKeys.has(k)||k==='variants'||k==='parent')&&
  Object.entries(o.variants||{}).every(([d,v])=>/^[012]$/.test(d)&&v&&!Array.isArray(v)&&Object.keys(v).every(k=>v1TextDeviceKeys.has(k)))&&
  treeNative({...o,style:undefined})&&v1PlainTextStyle(project,o)&&!p.groups?.length
}
// Use the existing ordinary phone column. Explicit neutral import fields are
// checked without changing the stored layers or their actual paint.
function v1CarriedPhonePages(project,primary){
 if(!primary||project.custom||project.template||!Array.isArray(project.pages))return null;
 const result=new Map();
 for(const p of project.pages){
  const axes=p.layers.filter(hasFrameAxis);if(!axes.length)continue;
  if(p.id===primary||axes.length!==1||p.art||p.groups?.length||p.groupMasks?.length||p.nestedClipGroup||p.sizes?.[3])return null;
  const frame=axes[0],rule=nativePhoneRule(frame);
  if(!v1BranchUuid(frame.id)||rule?.axis!=='column'||Object.hasOwn(frame,'frameAxis')||
     Object.entries(frame.variants||{}).some(([d,v])=>d!=='2'&&Object.hasOwn(v,'frameAxis')))return null;
  const rows=nativePhoneRows(project,p,frame,rule);
  if(!rows||rows.length+1!==p.layers.length||rows.some(o=>{
   const {bg,stroke,edge,...plain}=o;
   return bg!=null&&bg!=='transparent'||stroke!=null&&stroke!==0||edge!=null&&!/^#[0-9a-f]{6}$/i.test(edge)||
    o.locked||o.link!=null&&(!Number.isInteger(o.link)||!project.pages[o.link]||project.pages[o.link]===p)||
    !v1SiteFlatLeaf(project,p,plain)
  }))return null;
  result.set(p.id,{frame,rows,rule})
 }
 return result.size?result:null
}
function v1TextFrame(project,p,id){
 const f=p?.layers?.find(o=>o.id===id),rows=f&&p.layers.filter(o=>o!==f);
 return f&&f.contentFrame&&f.color==='transparent'&&!f.parent&&!f.locked&&v1SiteId.test(f.id)&&treeNative(f,true)&&rows.length&&
  rows.every(o=>o.parent===id&&v1SiteFlatLeaf(project,p,o))?{f,rows}:null
}
function v1ExistingTextFrame(project,p){
 const f=p.layers.find(o=>o.kind==='frame'&&v1TextFrame(project,p,o.id));
 return f?v1TextFrame(project,p,f.id):null
}
function v1TextPageDecision(project,x,home){
 if(!x||x.page===home)return false;
 const f=v1TextFrame(project,project.pages.find(p=>p.id===x.page),x.frame);if(!f)return false;
 const keys=Object.keys(x).sort().join(',');
 return keys==='frame,page'||keys==='frame,keepType,order,page'&&x.keepType===true&&Array.isArray(x.order)&&
  x.order.length===f.rows.length&&new Set(x.order).size===x.order.length&&x.order.every(id=>f.rows.some(o=>o.id===id))
}
function v1PhoneTextOrder(rows){
 const items=rows.map(o=>({o,v:rawResolved(o,0)})).sort((a,b)=>a.v.y-b.v.y);
 if(items.length<2||items.length>4||Math.max(...items.map(t=>t.v.x))-Math.min(...items.map(t=>t.v.x))>6||
  items.some((t,i)=>i>0&&t.v.y+.05<items[i-1].v.y+items[i-1].v.h))return null;
 return items.map(t=>t.o.id)
}
function v1PhoneTextItems(project,p,rows,w,chosen){
 const ordered=chosen.order.map(id=>rows.find(o=>o.id===id));
 const fail=(o,why)=>{const e=Error(p.name+' · '+w+' px：'+v1SiteLabel(o)+why);e.v1Overlap={page:p.id,layer:o.id,width:w};throw e};
 if(ordered.some(o=>!o)||!sameField(v1PhoneTextOrder(rows),chosen.order))throw Error(p.name+'：此页已不是确认时的同一列阅读顺序，请重新核对。');
 const out=[];let prev=null;
 for(const o of ordered){
  const old=rawResolved(o,2),common=rawResolved({...o,variants:undefined},0),local=o.variants?.[2]||{};
  if(Object.hasOwn(local,'y'))fail(o,'已有独立手机 Y；不会在这次试排替换它。');
  const size=local.size??common.size,baseLH=common.lh??common.size*1.2,lh=local.lh??(local.size!=null?round(baseLH*size/common.size):baseLH),
   spacing=local.spacing??common.spacing??0,cap=local.w??common.w,room=round(w-old.x-4);
  if(![old.x,old.y,size,lh,spacing,cap,room].every(Number.isFinite)||old.x<0||old.y<0||
      size<12||lh<size||cap<1||room<Math.min(size,36)||local.w!=null&&room+.05<cap)fail(o,'的字号或明确行宽在此手机纸面不能安全保留。');
  if(out.length&&Math.abs(old.x-out[0].v.x)>6)fail(o,'在手机并非同一列；不会自动移动横向位置。');
  const gap=prev?Math.max(12,round(old.y-prev.old.y-prev.old.h)):old.y,
   row={...old,y:prev?round(prev.v.y+prev.v.h+gap):old.y,w:Math.min(cap,room),size,lh,spacing,paragraph:true},
   h=Math.max(local.h??lh,paragraphHeight(row));
  if(!Number.isFinite(h)||row.y+h>12000)fail(o,'无法确认换行后的可用高度。');
  prev={o,v:{...row,h},old,cap,gap,explicit:local.w!=null,minH:local.h??lh,keepType:true};out.push(prev)
 }
 return {out,extent:Math.max(v1AuthoredWidth(project,2)===390?844:0,prev.v.y+prev.v.h+24)}
}
function v1TextPageControl(o){
 const r=doc?.layoutV1,p=doc&&pg();
 if(!hasV1LayoutSchema(doc)||!r||!p||p.id===r.page||!v1TextFrame(doc,p,o?.id)||bench||partEdit||master||preview)return '';
 const saved=r.textPages?.find(x=>x.page===p.id&&x.frame===o.id),on=saved?.keepType===true;
 return group('内容排列',B('v1TextPageFit','text',on?'已启用 · 关闭手机保字号':saved?'改试手机保字号':'试排手机保字号','subaction','','aria-pressed="'+on+'"'+(scope==='all'?'':' disabled'))+
  (saved&&!on?B('v1TextPageFit','','关闭旧换行','quiet','','data-legacy-text-off'+(scope==='all'?'':' disabled')):'')+
  '<p class="hint">'+(scope==='all'?(saved&&!on?'此页沿用旧换行规则。可试排保字号并向下让位；不动桌面。':'先试排此页手机字号与换行；后续文字可向下让位，桌面不动。'):'切到「所有屏幕」可选择此页的排版。')+'</p>')
}
function v1ToggleTextPage(el){
 const o=one(),p=pg(),r=doc?.layoutV1;
 if(!r||!el?.closest('#right')||scope!=='all'||!v1TextPageControl(o)||!v1TextFrame(doc,p,o.id))return;
 const prev=r.textPages?.find(x=>x.page===p.id&&x.frame===o.id);
 const legacyOff=el.hasAttribute('data-legacy-text-off');
 if(legacyOff&&(!prev||prev.keepType===true))return;
 if(prev?.keepType===true||legacyOff)return change(()=>{
  const list=r.textPages.filter(x=>x.page!==p.id);if(list.length)r.textPages=list;else delete r.textPages
 });
 const frame=v1TextFrame(doc,p,o.id),order=frame&&v1PhoneTextOrder(frame.rows);
 if(!order)return notice('这组文字不是明确独立的同一列。请先检查桌面顺序；未修改。');
 const selection={page:p.id,frame:o.id,keepType:true,order};
 const issue=v1TextPageTrialIssue({owner:doc,page:p,selection});
 if(issue)return notice(issue,6500);
 columnPreparation={owner:doc,page:p,frame:o,device:dev,rev,v1TextPage:true,selection,plan:{previewPage:p},
  view:{device:2,pair:compare&&duo.includes(2)?duo.slice():[0,2],cameras:new Map(),singles:new Map()}};
 render();$('#right [data-a="v1TextPageEnable"]')?.focus({preventScroll:true});
}
function v1TextPageTrialIssue(j){
 const family=v1TextFrame(j.owner,j.page,j.selection.frame);
 if(!family)return '此页文字画框有变化，未修改。';
 try{for(const w of [320,390])v1PhoneTextItems(j.owner,j.page,family.rows,w,j.selection);return ''}catch(e){return e.message}
}
function v1TextPageTrialPanel(j){
 const issue=v1TextPageTrialIssue(j);
 return group('内容排列',div('columnReview','<strong>手机保字号 · 只试排</strong><p class="hint">按所示同列顺序换行，后续内容向下让位。桌面与平板不改，工程尚未修改。</p><ol>'+
  j.selection.order.map(id=>'<li>'+esc(itemName(j.page.layers.find(o=>o.id===id)))+'</li>').join('')+'</ol>'+(issue?'<p class="hint" role="status">'+esc(issue)+'</p>':'')+
  div('taskLine',B('columnCancel','','退出试排','quiet')+B('v1TextPageEnable','check','应用到此页手机','primary','',issue?'disabled':''))))
}
function v1EnableTextPageTrial(el){
 const j=currentColumnTrial();if(!j?.v1TextPage||!el?.closest('#right .columnReview')||scope!=='all'||v1TextPageTrialIssue(j))return;
 const r=doc.layoutV1;columnPreparation=null;
 change(()=>{r.textPages=[...(r.textPages||[]).filter(x=>x.page!==j.page.id),structuredClone(j.selection)]})
}
function v1SiteSolid(project,p){
 const own=m=>m?.[m.active];
 const global=own(project.sitePaper)||project.siteSurface||(project.siteColor&&{kind:'solid',color:project.siteColor});
 const surface=p.useSiteColor&&global||own(p.paper)||p.surface||{kind:'solid',color:p.bg};
 if(surface.kind!=='solid'||typeof surface.color!=='string'||!/^#[0-9a-f]{6}$/i.test(surface.color))
  throw Error(p.name+'：此导出范围只接受已有纯色底。');
 return surface.color
}
function v1FlatPaper(p,rows,project,d,available,opted){
 const W=v1AuthoredWidth(project,d);
 if(d===2&&opted?.keepType===true)return v1PhoneTextItems(project,p,rows,available,opted);
 composePage(p,d,undefined,W);
 const out=v1FitPaperItems(p,rows.map(o=>({o,v:resolved(o,d,W)})),available,opted);
 return {out,extent:Math.max(heightFor(p,d,W),...out.map(x=>x.v.y+x.v.h+4))}
}
function v1FitPaperItems(p,authored,available,opted){
 const pad=4,out=[];
 for(const {o,v} of authored){
  const room=round(available-v.x-pad);
  if(!Number.isFinite(room)||room<1||v.x<0||v.y<0)
   throw Error(p.name+' · '+available+' px：'+v1SiteLabel(o)+'的原位置不在可读范围。');
  if(!opted&&room+.05<v.w){
   const error=Error(p.name+' · '+available+' px：'+v1SiteLabel(o)+'需 '+round(v.w)+' px，可用 '+room+' px；可在此页文字画框明确选择按原字号换行。');
   error.v1Review={page:p.id,layer:o.id,width:available,need:round(v.w),available:room};throw error
  }
  const w=opted?Math.min(v.w,room):v.w,wrap=v.paragraph===true||opted;
  if(w<Math.min(v.size,36))throw Error(p.name+' · '+available+' px：'+v1SiteLabel(o)+'没有一个完整字的可用宽度。');
  const h=wrap?Math.max(v.h,paragraphHeight({...v,w})):v.h;
  if(!Number.isFinite(h))throw Error(p.name+'：不能确认'+v1SiteLabel(o)+'的换行高度。');
  out.push({o,v:{...v,w,h},old:v})
 }
 const overlaps=(a,b)=>a.x+a.w>b.x+.05&&b.x+b.w>a.x+.05&&a.y+a.h>b.y+.05&&b.y+b.h>a.y+.05;
 for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++)if(overlaps(out[i].v,out[j].v)&&!overlaps(out[i].old,out[j].old)){
  const e=Error(p.name+' · '+available+' px：'+v1SiteLabel(out[i].o)+'换行后会压到'+v1SiteLabel(out[j].o)+'；请在此页调整。');
  e.v1Overlap={page:p.id,layer:out[i].o.id,width:available};throw e
 }
 return out
}
function v1NarrowTextGeometry(project,p,w,d,view,layers){
 const r=project?.layoutV1,trial=columnPreparation?.v1TextPage&&columnPreparation.page===p&&currentColumnTrial()===columnPreparation?columnPreparation:null,
  chosen=trial?.selection??r?.textPages?.find(x=>x.page===p.id);
 if(!hasV1LayoutSchema(project)||!chosen||d>2||w<320)return null;
 const f=v1TextFrame(project,p,chosen.frame);if(!f)return null;
 if(chosen.keepType===true){if(d!==2)return null;try{return v1PhoneTextItems(project,p,f.rows,w,chosen).out}catch{return null}}
 if(w>=v1AuthoredWidth(project,d))return null;
 try{
  const authored=f.rows.map(o=>({o,v:{...rawResolved(o,d),...view.get(o)}}));
  return v1FitPaperItems(p,authored,w,true)
 }catch{return null}
}

function v1PNGBytes(url){
 if(typeof url!=='string'||url.length>48*1024*1024||!/^data:image\/png;base64,[a-z0-9+/]+=*$/i.test(url))throw Error('需要可读取的本地 PNG。');
 const b=Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0));
 if(b.length<45||b.subarray(0,8).join(',')!=='137,80,78,71,13,10,26,10')throw Error('PNG 头不完整。');
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let at=8,header=false,data=false;
 const crc=new Uint32Array(256);
 for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xedb88320:0);crc[n]=c>>>0}
 while(at+12<=b.length){
  const len=v.getUint32(at),end=at+8+len;
  if(end+4>b.length||len>32*1024*1024)throw Error('PNG 图像数据不完整。');
  const t=String.fromCharCode(...b.subarray(at+4,at+8));
  let sum=0xffffffff;for(let k=at+4;k<end;k++)sum=(sum>>>8)^crc[(sum^b[k])&255];
  if(((sum^0xffffffff)>>>0)!==v.getUint32(end))throw Error('PNG 图像校验不符。');
  if(!header){
   if(t!=='IHDR'||len!==13||v.getUint32(at+8)<1||v.getUint32(at+12)<1)throw Error('PNG 图像尺寸不完整。');
   header=true
  }else if(t==='IHDR')throw Error('PNG 头重复。');
  if(t==='IDAT')data=true;
  if(t==='IEND'){
   if(!data||len!==0||end+4!==b.length)throw Error('PNG 图像数据不完整。');
   return b
  }
  at=end+4
 }
 throw Error('PNG 图像没有结束记录。')
}
function v1NativeRaster(url){
 // Preserve the existing PNG acceptance and exact bytes; ordinary new raster
 // formats share the same passive container and dimensions check as galleries.
 if(typeof url==='string'&&/^data:image\/png;base64,/i.test(url))return {ext:'png',bytes:v1PNGBytes(url)};
 const asset=treeTargetRaster({source:url});
 if(!asset)throw Error('需要可读取的本地静态 PNG、JPEG 或 WebP。');
 return asset
}
function v1DesignPixelPreview(project,p,d,w){
 if(!hasV1LayoutSchema(project)||!project.layoutV1||d>2||w<320||w>3840)return false;
 const r=project.layoutV1;
 if(p.id===r.page)return v1Calculate(project,p,r,d,w).ok;
 const rule=r.textPages?.find(x=>x.page===p.id),family=rule&&v1TextFrame(project,p,rule.frame);
 if(!family)return false;
 try{if(rule.keepType===true&&d===2)v1PhoneTextItems(project,p,family.rows,w,rule);else v1FitPaperItems(p,family.rows.map(o=>({o,v:resolved(o,d,w)})),w,true);return true}catch{return false}
}
function v1NativeZipReport(project){
 const errors=[];
 const checked={errors,detail:new Map(),flat:new Map(),pages:new Map(),routes:new Map(),fixes:new Map(),policies:new Map(),carried:new Map(),bands:[]};
 if(project!==doc||!hasV1LayoutSchema(project)||!project.layoutV1)return {...checked,errors:[v1OutputHeld]};
 try{validate(project)}catch(e){return {...checked,errors:[e.message]}}
 const r=project.layoutV1;
 if(v1ComposedPhoneBase(project))checked.carried=v1CarriedPhonePages(project,r.page);
 const ref=project.pages.find(p=>p.id===r.page),breaks=exportBreakpoints(ref);
 if(breaks.map(x=>x.d).join(',')!=='0,1,2'||breaks[2].max<320||breaks[1].max<=breaks[2].max)
  return {...checked,errors:['此工程的标准桌面、平板、手机画板宽度没有独立的范围，未导出。']};
 const bands=checked.bands=[{lo:breaks[1].max+1,hi:3840},{lo:breaks[2].max+1,hi:breaks[1].max},{lo:320,hi:breaks[2].max}];
 const ids=new Set(),seen=new Set(),pageOrder=project.pages.map(p=>p.id);
 const put=e=>{if(e&&!errors.includes(e))errors.push(e)};
 for(const p of project.pages){
  if(!v1SiteId.test(p.id)||seen.has(p.id))put(p.name+'：页面身份不唯一。');
  seen.add(p.id);
  try{checked.pages.set(p.id,v1SiteSolid(project,p))}catch(e){put(e.message)}
  for(const o of p.layers){if(!v1SiteId.test(o.id)||ids.has(o.id))put(p.name+'：'+v1SiteLabel(o)+'身份不唯一。');ids.add(o.id)}
 }
 for(const p of project.pages){
  const isDetail=p===ref,chosen=r.textPages?.find(x=>x.page===p.id);
  let rows,pendingFrame=null;
  const carried=checked.carried.get(p.id);
  if(carried){
   rows=carried.rows;
   checked.policies.set(p.id,'保留作者已确认的仅手机阅读顺序和原字号；桌面与平板照旧。');
   const issue=nativePhoneSpace(p,carried.frame,rows,carried.rule);
   if(issue)put(p.name+'：'+issue);
  }else if(isDetail){
   const label=r.narrowFit?'图文按框宽并排或上下；窄时文字保字号，图片保取景。':'图文按框宽并排或上下；原图宽保留，过窄时不输出。';
   checked.policies.set(p.id,(r.textBranch?'保留原文字框。':'')+label);
   if(r.textBranch){
    try{rows=v1ClosedNestedFamily(project,p,p.layers.find(o=>o.id===r.frame),r).rows}catch(e){put(p.name+'：'+e.message);continue}
   }else{
    const membership=new Set([r.frame,...r.order,r.image]);
    if(membership.size!==p.layers.length||p.layers.some(o=>!membership.has(o.id)||o.id!==r.frame&&o.parent!==r.frame)){
     put(p.name+'：不是封闭的图文画框，框外对象不会被移入排版。');continue
    }
    rows=p.layers.filter(o=>o.id!==r.frame);
   }
  }else{
   const frame=chosen&&v1TextFrame(project,p,chosen.frame);
   pendingFrame=!chosen&&v1ExistingTextFrame(project,p);
   rows=frame?.rows??pendingFrame?.rows??p.layers;
   checked.policies.set(p.id,chosen?.keepType?'此页手机按确认顺序保字号换行；桌面与平板不改。':chosen?'此页沿用原位置换行。':pendingFrame?'此页的文字画框尚未选择窄宽换行。':'保留作者的文字位置和行宽。');
   const visibleForeign=r.textBranch&&rows.find(o=>!['text','frame'].includes(o.kind)&&!o.hidden);
   const offender=visibleForeign||rows.find(o=>!v1SiteFlatLeaf(project,p,o)||o.parent&&!frame&&!pendingFrame);
   if(!rows.length||offender||chosen&&!frame){
    const message=p.name+'：'+(offender?v1SiteLabel(offender):'当前页面')+'不属于此浏览器验证过的纯文字范围；不会丢层生成网站。';
    put(message);if(r.textBranch&&offender)checked.fixes.set(p.id,{kind:'foreign',page:p.id,layer:offender.id,frame:null,width:null,message});
    continue
   }
  }
  const routes=new Set();
  for(const o of rows)if(o.link!=null){
   if(!Number.isInteger(o.link)||!pageOrder[o.link])put(p.name+'：'+v1SiteLabel(o)+'的站内目标不存在。');
   else routes.add(pageOrder[o.link])
  }
  checked.routes.set(p.id,routes);
  if(carried)continue;
  if(!isDetail){
   try{
    const drawing=rows;
    if(chosen?.keepType===true)rows=chosen.order.map(id=>drawing.find(o=>o.id===id));
    const samples=bands.map((s,d)=>v1FlatPaper(p,rows,project,d,s.lo,chosen??false));
    if(pendingFrame){
     const message=p.name+'：此页文字画框尚未选择「窄时按原字号换行」。';
     put(message);checked.fixes.set(p.id,{page:p.id,layer:null,frame:pendingFrame.f.id,width:null,message});
    }else checked.flat.set(p.id,{rows,chosen,samples,...(chosen?.keepType?{drawing}:{})})
   }catch(e){
    put(e.message);
    if(r.textBranch&&chosen&&e.v1Overlap)checked.fixes.set(p.id,{...e.v1Overlap,kind:'overlap',frame:null,message:e.message});
    if(!chosen&&e.v1Review&&(pendingFrame||rows.length>=2&&rows.length<=4&&rows.every(o=>!o.parent&&!o.locked)))
     checked.fixes.set(p.id,{...e.v1Review,frame:pendingFrame?.f.id??null,message:e.message});
   }
   continue
  }
  const samples=[],assets=new Set();
  const complete=q=>{
   if(!q.ok||!sameField(q.readingOrder,[...r.order,r.image])||q.assets.length!==1)return false;
   if(!r.textBranch)return true;
   const by=new Map(q.nodes.map(n=>[n.id,n])),root=by.get(q.root),branch=by.get('draft-text');
   return q.nodes.length===6&&by.size===6&&root?.kind==='container'&&branch?.kind==='container'&&
    sameField(root.children,['draft-text',r.image])&&sameField(branch.children,r.order)&&branch.parent===q.root&&
    sameField(q.sourceZ,p.layers.map(o=>o.id))&&sameField(q.passthroughIds,p.layers.filter(o=>[r.frame,r.textBranch.frame].includes(o.id)).map(o=>o.id))&&
    r.order.every(id=>by.get(id)?.kind==='text'&&by.get(id).parent===branch.id)&&
    by.get(r.image)?.kind==='image'&&by.get(r.image).parent===q.root&&
    r.order.filter(id=>by.get(id)?.link?.pageId===r.textBranch.returnPage).length===1
  };
  for(const [d,band] of bands.entries()){
   const {origin,gutter}=v1SceneRule(project,p,r,d);
   const hinge=Math.ceil(origin.x+v1RightInset+2*v1Pads.inline+r.threshold);
   const cuts=new Set([band.lo,band.hi,...(d===2?[344,390]:d===1?[482,768]:[1440])].filter(w=>w>=band.lo&&w<=band.hi));
   for(const pivot of [hinge,gutter?.required].filter(Number.isFinite))for(const w of [pivot-1,pivot,pivot+1])
    if(w>=band.lo&&w<=band.hi)cuts.add(w);
   for(const w of cuts){
    const q=v1Calculate(project,p,r,d,w);
    if(!q.ok){
     const message=p.name+' · '+w+' px：'+v1TrialReason({page:p},q)+(r.narrowFit?'':r.textBranch?' 可定位图文画框，再选择是否随框宽。':' 可以返回图文试排，明确选择窄时图文随框宽。');
     put(message);
     const issue=q.diagnostics[0];
     if(r.textBranch&&!checked.fixes.has(p.id))checked.fixes.set(p.id,{kind:'detail',page:p.id,frame:r.frame,
      layer:p.layers.some(o=>o.id===issue?.id)?issue.id:null,width:w,need:issue?.need,available:issue?.available,message});
     continue
    }
    if(!complete(q)){put(p.name+'：阅读顺序或素材不完整。');continue}
    assets.add(q.assets[0].source)
   }
   const safe=v1Calculate(project,p,r,d,v1AuthoredWidth(project,d));
   if(complete(safe))samples.push(safe);else put(p.name+'：'+(safe.ok?'原生图文与文字框归属不完整。':v1TrialReason({page:p},safe)));
  }
  if(assets.size!==1)put(p.name+'：需要各档共用同一张本地静态图片。');
  if(assets.size===1)try{v1NativeRaster(assets.values().next().value)}catch(e){put(p.name+'：'+e.message)}
  checked.detail.set(p.id,{samples})
 }
 const visit=new Set(pageOrder.slice(0,1));
 for(const k of visit)for(const t of checked.routes.get(k)||[])visit.add(t);
 for(const p of project.pages)if(!visit.has(p.id)){
  const destination=project.pages.find(q=>q.id===r.textBranch?.returnPage),origin=destination&&checked.flat.get(destination.id);
  const intoReturn=origin&&visit.has(destination.id)&&p.id===r.page&&!checked.routes.get(destination.id)?.has(p.id);
  const message=p.name+'：从首页找不到真实站内入口。'+(intoReturn?'请检查「'+destination.name+'」的站内链接。':'');
  put(message);
  if(intoReturn&&!checked.fixes.has(destination.id)){
   const f=origin.chosen?.frame??null;
   checked.fixes.set(destination.id,{kind:'route',page:destination.id,frame:f,layer:f?null:origin.rows[0]?.id,width:null,target:p.id,message});
  }
 }
 return checked
}
function v1NativeSiteFiles(project,emitCarried){
 const report=v1NativeZipReport(project);
 if(report.errors.length)throw Error(report.errors.join('；'));
 const retained=report.carried.size?emitCarried(report.carried):null;
 return v1EmitNativeSiteFiles(project,report,retained)
}

function v1EmitNativeSiteFiles(project,report,retained){
 const files={},assets=new Map(),dset=[0,1,2],r=project.layoutV1,ix=project.pages.findIndex(p=>p.id===r.page);
 const pageName=i=>i===0?'index.html':'page-'+(i+1)+'.html';
 const authId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 const ink=/^(?:#[0-9a-f]{6}|transparent)$/i;
 const pageIndex=new Map(project.pages.map((p,i)=>[p.id,i]));
 if(pageIndex.size!==project.pages.length||project.pages.some(p=>!authId.test(p.id)))throw Error(v1LayoutProblem);
 const fmt=(n,dimension='px')=>Number(n.toFixed(5))+dimension;
 const cssInk=x=>{if(typeof x!=='string'||!ink.test(x))throw Error(v1LayoutProblem);return x};
 const safeAlign=x=>['left','center','right'].includes(x)?x:'left';
 const weight=v=>{const n=v.weight??400;if(!Number.isFinite(n)||n<1||n>1000)throw Error('不能安全输出此字重。');return n};
 const cssText=(v,px=fmt)=>'font:'+ (v.italic?'italic ':'')+weight(v)+' '+px(v.size)+'/'+px(v.lh)+' '+cssFont(v.font)+
  ';letter-spacing:'+px(v.spacing??0)+';color:'+cssInk(v.color??'#141414')+';text-align:'+safeAlign(v.align)+
  ';opacity:'+fmt((v.opacity??100)/100,'')+';text-decoration:'+(v.underline?'underline':'none')+';';
 const z=(n,i)=>'.n'+i+'{z-index:'+n+'}';
 const profiles=defs=>defs[0]+'@media(max-width:'+report.bands[1].hi+'px){'+defs[1]+'}@media(max-width:'+report.bands[2].hi+'px){'+defs[2]+'}';
 const node=(o,i,link)=>{
  const href=link==null?null:pageIndex.get(link);
  if(link!=null&&href==null)throw Error('站内链接目标不存在。');
  const t=href==null?'div':'a';
  return '<'+t+' class="native n'+i+'" data-layer-id="'+esc(o.id)+'"'+(href==null?'':' href="'+pageName(href)+'"')+'>'+esc(o.text)+'</'+t+'>'
 };
 function putRaster(url){
  if(!assets.has(url)){
   const media=v1NativeRaster(url),name=treeRasterName(assets.size+1,media);
   files[name]=media.bytes;assets.set(url,name)
  }
  return assets.get(url)
 }
 const CSS='*{box-sizing:border-box}body{margin:0}main{position:relative;display:flow-root;width:100%}'+
  'a{color:inherit}a:focus-visible{outline:2px solid #19312d;outline-offset:3px}a .native{display:block}'+
  '.native{white-space:pre-wrap;overflow-wrap:anywhere}img{display:block}';
 function html(p,css,content){
  return fflate.strToU8('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   '<title>'+esc(p.name)+' · '+esc(project.name)+'</title><style>'+CSS+'body{background:'+report.pages.get(p.id)+'}'+css+
   '</style><main>'+content+'</main></html>')
 }
 function legacyNative(p){
  const {rows,chosen,samples,drawing}=report.flat.get(p.id);
  const defs=dset.map(d=>{
   const W=v1AuthoredWidth(project,d),baseline=v1FlatPaper(p,rows,project,d,W,chosen??false);
   if(d===2&&chosen?.keepType===true)return 'main{min-height:'+fmt(samples[d].extent)+'}section[data-v1-keep-type]{display:flow-root;padding-top:'+fmt(baseline.out[0].gap)+'}'+
    baseline.out.map(({o,v,cap,gap,explicit,minH},i)=>'.n'+i+'{display:block;position:relative;left:'+fmt(v.x)+';top:auto;width:'+
     (explicit?fmt(cap):'min('+fmt(cap)+',calc(100% - '+fmt(v.x+4)+'))')+';min-height:'+fmt(minH)+';margin-top:'+fmt(i?gap:0)+';'+
     cssText(v)+'border-radius:'+fmt(v.r??0)+';white-space:pre-wrap;overflow-wrap:anywhere}'+z(drawing.indexOf(o),i)).join('');
   const metrics=baseline.out.map(({o,v,old},i)=>
    '.n'+i+'{position:absolute;left:'+fmt(v.x)+';top:'+fmt(v.y)+';width:'+
     (chosen?'min('+fmt(old.w)+',calc(100% - '+fmt(v.x+4)+'))':fmt(old.w))+
     ';min-height:'+fmt(v.h)+';'+cssText(v)+'border-radius:'+fmt(v.r??0)+';white-space:'+(chosen||v.paragraph?'pre-wrap':'pre')+'}'+z(drawing?drawing.indexOf(o):i,i)).join('');
   return 'main{min-height:'+fmt(samples[d].extent)+'}'+metrics
  });
  const native=rows.map((o,i)=>node(o,i,o.link==null?null:project.pages[o.link].id)).join('');
  return html(p,profiles(defs),chosen?'<section data-text-frame="'+esc(chosen.frame)+'"'+(chosen.keepType?' data-v1-keep-type':'')+'>'+native+'</section>':native)
 }

 function reactive(p){
  const lookup=new Map(p.layers.map(o=>[o.id,o])),{samples:sample}=report.detail.get(p.id);
  const familyOrder=sample[0].readingOrder;
  const {gap,padding,threshold,maxWidth}=sample[0].nodes[0].rule,spacing=sample[0].nodes[1].rule.gap;
  const css='.shell{display:flow-root;container:paper / inline-size}.responsive{container:author / inline-size;'+
   'margin-left:var(--left);margin-top:var(--top);width:min('+fmt(maxWidth)+',calc(100% - var(--left) - '+fmt(v1RightInset)+'));'+
   'padding:'+fmt(padding.block)+' '+fmt(padding.inline)+'}.layout,.reading{display:grid;align-items:start;grid-template-columns:minmax(0,1fr)}'+
   '.layout{gap:'+fmt(gap)+'}.reading{gap:'+fmt(spacing)+'}.responsive .native{position:relative;justify-self:start}'+
   '@container author (width >= '+fmt(threshold.at)+'){.layout{grid-template-columns:minmax(0,1fr) var(--pw)}}';
  const defs=dset.map((d)=>{
   const {origin,gutter}=v1SceneRule(project,p,r,d),entry=sample[d],text=new Map(entry.nodes.map(n=>[n.id,n]));
   const pic=text.get(r.image),image=lookup.get(r.image),ownImage={...image,...image.variants?.[d]};
   // Reading CSS must cap at the actual authored image, not the already
   // fitted image on the sample paper. At wider widths its original crop returns.
   return '.responsive{--left:'+fmt(origin.x)+';--top:'+fmt(origin.y)+';--pw:'+fmt(r.textBranch?ownImage.w:pic.box.w)+'}'+
    (gutter?'@container paper (width >= '+fmt(gutter.required)+'){.responsive{--left:min('+fmt(origin.x)+',calc(100% - '+fmt(gutter.room)+'))}}':'')+
    familyOrder.map((id,i)=>{
     const o=lookup.get(id),n=text.get(id),v=o.variants?.[d]||{},raw={...o,...v};
     if(n.kind==='image'){
      const imageWidth=r.textBranch?ownImage.w:n.box.w,imageHeight=r.textBranch?ownImage.h:n.box.h;
      return '.n'+i+'{width:'+(r.narrowFit?'min(100%,'+fmt(imageWidth)+')':fmt(imageWidth))+';'+
       (r.narrowFit?'height:auto;aspect-ratio:'+imageWidth+' / '+imageHeight+';':'height:'+fmt(imageHeight)+';')+'object-fit:'+n.image.fit+';object-position:'+
       fmt(n.image.focus,'%')+' '+fmt(n.image.focusY,'%')+';border-radius:'+fmt(n.style.r)+';opacity:'+fmt(n.style.opacity/100,'')+'}'+z(n.z,i)
     }
     const w=Object.hasOwn(v,'w')?fmt(v.w):raw.paragraph?'min(100%,'+fmt(raw.w)+')':'max-content';
     return '.n'+i+'{width:'+w+';max-width:100%;min-height:'+fmt(raw.h)+';'+cssText(n.type)+'}'+z(n.z,i)
    }).join('')
  });
  const nativeText=familyOrder.slice(0,-1).map((id,i)=>{
   const n=sample[0].nodes.find(o=>o.id===id);return node(n,i,n.link?.pageId??null)
  }).join('');
  const n=sample[0].nodes.find(o=>o.id===r.image),asset=putRaster(sample[0].assets.find(a=>a.id===n.assetId)?.source);
  const art='<img class="native n'+(familyOrder.length-1)+'" data-layer-id="'+esc(n.id)+'" src="'+asset+'" alt="'+esc(itemName(lookup.get(n.id)))+'">';
  const reading=r.textBranch?'<section class="reading" data-layer-id="'+esc(r.textBranch.frame)+'">'+nativeText+'</section>':
   '<div class="reading">'+nativeText+'</div>';
  return html(p,css+profiles(defs),'<div class="shell"><section class="responsive" data-layer-id="'+esc(r.frame)+'"><div class="layout">'+reading+art+'</div></section></div>')
 }
 for(const [i,p] of project.pages.entries()){
  const name=pageName(i);
  if(report.carried.has(p.id)){
   if(!retained?.[name])throw Error(p.name+'：原手机读序页面未完整生成，未下载。');
   files[name]=retained[name];
  }else files[name]=i===ix?reactive(p):legacyNative(p);
 }
 const reviewed=siteOutputReview.audit(files,{mode:'native',entry:'index.html',required:Object.keys(files)});
 if(reviewed.blockers.length)throw Error(siteOutputReview.failure(reviewed,false));
 return files
}
