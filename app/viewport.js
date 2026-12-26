'use strict';
// Device dimensions and editor decorations are deliberately independent of document extent.
let guidesOn=false,foldOn=true;
const metric=(v,z,min,max)=>Number.isFinite(v)?clamp(Math.round(v),min,max):z;
function lens(d=dev){
 const w=width(d),p=doc.viewrefs?.[d]||{},cols=metric(p.cols,d===2?4:d===1?8:12,1,24);
 const inset=metric(p.inset,Math.round(w/20),0,Math.floor(w*.4));
 return {h:metric(p.h,[900,1024,844,768][d],240,2400),cols,inset,gap:metric(p.gap,d===2?12:20,0,Math.min(120,Math.floor((w-2*inset-1)/Math.max(1,cols-1))))}
}
function columnGuides(d=dev){
 const {inset,cols,gap}=lens(d),w=(width(d)-2*inset+gap)/cols;
 return Array.from({length:cols},(_,i)=>[inset+w*i,w-gap])
}
function guideSnap(axis,start,delta,ev){
 if(bench||!guidesOn||!snapping||ev.altKey||axis!=='x')return delta;
 const p=start+delta,points=columnGuides().flatMap(([x,w])=>[x,x+w]);
 const x=points.reduce((a,v)=>Math.abs(p-v)<Math.abs(p-a)?v:a,Infinity);
 return Math.abs(x-p)*scale<=6?round(x-start):delta
}
function viewControl(){
 return B('viewOptions','panels-top-left','首屏 '+lens().h+' '+I('chevron-down',13),'viewControl','首屏高度与分栏参考')
}
const paperHex=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const paperSource=s=>typeof s==='string'&&/^(paper|signal|data:image\/(jpeg|png|webp|gif);base64,[a-z0-9+/=]+)$/i.test(s);
const fitKinds=['cover','contain','width','original','stretch','tile'];
const paperKinds=['solid','linear','image'];
const paperNumber=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const paperRefValid=r=>Array.isArray(r)&&r.length===4&&r.every(n=>paperNumber(n,200,12000));
function validPaper(s){
 if(!s||typeof s!=='object'||!paperHex(s.color)||!(s.ref==null||paperRefValid(s.ref))||!(s.opacity==null||paperNumber(s.opacity,0,100)))return false;
 if(Object.hasOwn(s,'pinToViewport')&&(s.kind!=='image'||s.pinToViewport!==true))return false;
 if(s.kind==='solid')return true;
 if(s.kind==='linear')return paperHex(s.end)&&paperNumber(s.angle,0,359);
 if(s.kind!=='image'||!paperSource(s.source)||!fitKinds.includes(s.fit)||!['top','center','bottom'].includes(s.anchor)||!(s.focusX==null||paperNumber(s.focusX,0,100)))return false;
 if(!(s.pixelW==null&&s.pixelH==null||paperNumber(s.pixelW,1,65000)&&paperNumber(s.pixelH,1,65000)))return false;
 return s.params==null||typeof s.params==='object'&&!Array.isArray(s.params)&&Object.entries(s.params).every(([f,v])=>fitKinds.includes(f)&&v&&paperNumber(v.x,0,100)&&paperNumber(v.y,0,100)&&paperNumber(v.zoom,10,400)&&(v.wide==null||paperNumber(v.wide,10,400))&&(v.tall==null||paperNumber(v.tall,10,400)));
}
function validPaperModes(m){
 return m&&typeof m==='object'&&paperKinds.includes(m.active)&&!!m[m.active]&&
  Object.entries(m).every(([k,s])=>k==='active'||paperKinds.includes(k)&&s?.kind===k&&validPaper(s));
}
const paperGeometryKeys=['x','y','zoom','wide','tall'];
const paperGeometryValues=m=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.entries(m).every(([k,n])=>paperGeometryKeys.includes(k)&&paperNumber(n,['x','y'].includes(k)?0:10,['x','y'].includes(k)?100:400));
const paperFitValues=m=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.entries(m).every(([k,v])=>fitKinds.includes(k)&&paperGeometryValues(v));
function validPaperLayout(m){
 return !!m&&typeof m==='object'&&Object.keys(m).every(k=>['base','devices','legacy'].includes(k))&&
  (m.base==null||paperFitValues(m.base))&&
  (m.devices==null||typeof m.devices==='object'&&!Array.isArray(m.devices)&&Object.entries(m.devices).every(([k,v])=>/^[0-3]$/.test(k)&&paperFitValues(v)))&&
  (m.legacy==null||paperSource(m.legacy.source)&&paperNumber(m.legacy.pixelW,1,65000)&&paperNumber(m.legacy.pixelH,1,65000)&&paperRefValid(m.legacy.ref))
}
const solidPaper=color=>({kind:'solid',color});
const oldPagePaper=p=>p.surface||solidPaper(p.bg);
const oldSitePaper=()=>doc.siteSurface||(doc.siteColor?solidPaper(doc.siteColor):null);
const activePaper=m=>m?.[m.active];
const sitePaper=()=>activePaper(doc.sitePaper)||oldSitePaper();
const pageSurface=p=>(p.useSiteColor&&sitePaper())||activePaper(p.paper)||oldPagePaper(p);
const pinnedPaper=s=>s?.kind==='image'&&s.pinToViewport===true;
const usesPinnedPaper=p=>[p.sitePaper?.image,p.siteSurface,...p.pages.flatMap(q=>[q.paper?.image,q.surface])].some(pinnedPaper);
const paperRef=(s,d)=>s.ref?.[d]??lens(d).h;
const fixedPaperRef=()=>[0,1,2,3].map(d=>lens(d).h);
const currentPaperRef=p=>[0,1,2,3].map(d=>{composePage(p,d);return Math.max(200,Math.min(12000,heightFor(p,d)))});
const anchorValue=a=>({top:0,center:50,bottom:100})[a]??0;
function paperParams(s,fit=s.fit){
 return s.params?.[fit]||{x:fit===s.fit?(s.focusX??50):50,y:fit===s.fit?anchorValue(s.anchor):0,zoom:100}
}
function paperForDrawing(p,s){
 const q=p.paperLayout?.legacy;
 return s.kind==='image'&&!s.pixelW&&q?.source===s.source?{...s,pixelW:q.pixelW,pixelH:q.pixelH,ref:q.ref}:s
}
// A scope changes only named parameters. It doesn't fork or promote the material.
function layoutForPaper(p,s,d,ghost){
 const fit=s.fit,z=p.paperLayout,applies=ghost?.fit===fit;
 const own=z?.devices?.[d]?.[fit],base={...paperParams(s),...z?.base?.[fit]};
 if(applies&&ghost.dev==null)Object.assign(base,ghost.values);
 if(d==null)return base;
 return {...base,...own,...(applies&&ghost.dev===d?ghost.values:null)}
}
const hasPaperFit=(map,fit)=>!!Object.keys(map?.[fit]||{}).length;
function paperLayoutOrigin(p,s,d){
 const fit=s.fit,base=p.paperLayout?.base,device=p.paperLayout?.devices?.[d];
 const fromSite=!!(p.useSiteColor&&sitePaper()),pageOwn=hasPaperFit(base,fit),deviceOwn=hasPaperFit(device,fit);
 const stableWebsite=fromSite&&s.pixelW>0&&s.pixelH>0;
 return {fit,base,device,fromSite,deviceOwn,stableWebsite,siteRecovery:stableWebsite&&pageOwn,websiteBase:fromSite&&!pageOwn}
}
function resetPaperComposition(k){
 if(bench||preview||separateBoards())return;
 const p=pg(),material=pageSurface(p);if(material.kind!=='image')return;
 const {fit,base,device,siteRecovery,deviceOwn}=paperLayoutOrigin(p,material,dev);
 // Remove one override layer, not the material, other fits, or sparse device fields.
 if(k==='site'&&scope==='all'&&siteRecovery)change(()=>delete base[fit]);
 else if(!k&&scope==='device'&&deviceOwn)change(()=>delete device[fit])
}
function commitPaperLayout(p,s,dim,values){
 change(()=>{
  const q=p.paperLayout??={};
  if(!pageSurface(p).pixelW&&s.pixelW){
   q.legacy={source:s.source,pixelW:s.pixelW,pixelH:s.pixelH,ref:s.ref}
  }
  const map=dim==null?(q.base??={}):((q.devices??={})[dim]??={});
  Object.assign(map[s.fit]??={},values)
 });
 lessonAck('paper')
}
function paperGeometry(s,d,m=paperParams(s)){
 const W=width(d),H=paperRef(s,d),iw=s.pixelW,ih=s.pixelH;
 const factor=({cover:Math.max(W/iw,H/ih),contain:Math.min(W/iw,H/ih),width:W/iw,original:1,stretch:1,tile:1})[s.fit]*m.zoom/100;
 const w=s.fit==='stretch'?W*(m.wide??100)/100:iw*factor,h=s.fit==='stretch'?H*(m.tall??100)/100:ih*factor,x=s.fit==='tile'?-w*m.x/100:(W-w)*m.x/100,y=s.fit==='tile'?-h*m.y/100:(H-h)*m.y/100;
 return {x,y,w,h,W,H}
}
// Preserve the same texel at the centre of the authored view when the repeat grid changes size.
function paperZoomValues(s,d,m,zoom){
 if(s.fit!=='tile'||zoom===m.zoom)return {zoom};
 const before=paperGeometry(s,d,m),after=paperGeometry(s,d,{...m,zoom});
 const phase=(position,anchor,oldSize,newSize)=>{
  const n=position/100+anchor/oldSize-anchor/newSize;
  return Math.round(((n%1+1)%1)*100000)/1000
 };
 return {zoom,x:phase(m.x,before.W/2,before.w,after.w),y:phase(m.y,before.H/2,before.h,after.h)}
}
// Every user-facing surface consumes the same dimensions and transforms them to its CSS units.
function pageBackground(p,resolve=asset,d=dev,outW=width(d),unit='px',draft=null,ghost=null){
 const s=paperForDrawing(p,draft||pageSurface(p)),len=n=>String(Math.round(n*(unit==='vw'?100/width(d):outW/width(d))*1e5)/1e5)+unit;
 if(s.kind==='linear'){
  if(!s.ref)return 'linear-gradient('+s.angle+'deg,'+s.color+','+s.end+')';
  const a=s.angle*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a),H=heightFor(p,d),wanted=paperRef(s,d);
  // Keep the original gradient line's stops, extending the first/last color with
  // CSS stop rules instead of stretching the line to the new document height.
  const start=(wanted-H)*Math.min(0,dy),end=start+Math.abs(dx)*width(d)+Math.abs(dy)*wanted;
  return 'linear-gradient('+s.angle+'deg,'+s.color+' '+len(start)+','+s.end+' '+len(end)+')'
 }
 if(s.kind==='image'){
  const repeat=s.fit==='tile'?'repeat':'no-repeat',m=layoutForPaper(p,s,d,ghost),opacity=s.opacity??100;
  const cover=opacity===100?'':(()=>{const rgb=[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16));const tone='rgba('+rgb.join(',')+','+(100-opacity)/100+')';return 'linear-gradient('+tone+','+tone+'),'})();
  if(!s.pixelW||!s.pixelH){
   const size=s.fit==='tile'?'auto':s.fit==='width'?'100% auto':s.fit,x=s.fit==='cover'&&s.focusX!=null?s.focusX+'%':'center';
   return cover+'url("'+resolve(s.source)+'") '+x+' '+s.anchor+' / '+size+' '+repeat+' '+s.color
  }
  const g=paperGeometry(s,d,m);
  if(s.fit==='original'){
   // Unlike a responsive fitted material, the original image's pixels are
   // physical browser CSS pixels, including at widths between device presets.
   const x=unit==='vw'?'calc('+m.x+'vw - '+round(g.w*m.x/100)+'px)':round((outW-g.w)*m.x/100)+'px';
   const y=unit==='vw'?'calc('+round(g.H*m.y/width(d))+'vw - '+round(g.h*m.y/100)+'px)':round((g.H*outW/width(d)-g.h)*m.y/100)+'px';
   return cover+'url("'+resolve(s.source)+'") '+x+' '+y+' / '+round(g.w)+'px '+round(g.h)+'px '+repeat+' '+s.color
  }
  return cover+'url("'+resolve(s.source)+'") '+len(g.x)+' '+len(g.y)+' / '+len(g.w)+' '+len(g.h)+' '+repeat+' '+s.color
 }
 return s.color
}
function paperSet(m,prior,s){
 const q={...m};if(prior&&!q[prior.kind])q[prior.kind]=prior;q.active=s.kind;q[s.kind]=clone(s);return q
}
const hasOwnPagePaper=p=>!p.useSiteColor&&!!(p.localColor||p.surface||p.paper);
function setSiteColor(chosen=null,keepOwn=false){
 if(chosen&&!validPaper(chosen))return;
 const p=pg(),s=clone(chosen||paperForDrawing(p,pageSurface(p))),base=!chosen&&s.kind==='image'?p.paperLayout?.base:null;
 if(base){s.params={...s.params};for(const [f,data] of Object.entries(base))s.params[f]={...paperParams(s,f),...data}}
 change(()=>{
  if(base)delete p.paperLayout.base;
  doc.sitePaper=paperSet(doc.sitePaper,oldSitePaper(),s);doc.siteColor=s.color;delete doc.siteSurface;
  for(const q of doc.pages)if(q.useSiteColor||q===p&&(!keepOwn||!hasOwnPagePaper(q))){q.bg=s.color;q.useSiteColor=true;delete q.localColor}
 });
 lessonAck('paper')
}
function applyPaper(s){
 if(bench||!validPaper(s))return;
 const p=pg(),before=pageSurface(p);
 if(!p.useSiteColor&&p.localColor&&JSON.stringify(before)===JSON.stringify(s))return;
 change(()=>{p.paper=paperSet(p.paper,before,s);p.bg=s.color;delete p.surface;p.localColor=true;delete p.useSiteColor;if(pinnedPaper(s))stampPaperViewportSchema()});
 lessonAck('paper')
}
function paperPinTo(mode){
 if(bench||preview||separateBoards()||!['page','viewport'].includes(mode))return;
 const s=pageSurface(pg()),pin=mode==='viewport';
 if(s.kind!=='image'||pinnedPaper(s)===pin)return;
 const next={...s};if(pin)next.pinToViewport=true;else delete next.pinToViewport;
 applyPaper(next)
}
function pageTint(color){if(paperHex(color))applyPaper(solidPaper(color))}
function freshPage(name){
 const p=page(name),surface=sitePaper();p.useSiteColor=true;if(surface)p.bg=surface.color;return p
}
function paperModeTo(k){
 if(bench||preview||!paperKinds.includes(k))return;
 const p=pg(),s=pageSurface(p);if(k===s.kind)return;
 const stored=p.paper?.[k]||(p.surface?.kind===k?p.surface:null)||
  (p.useSiteColor?doc.sitePaper?.[k]||(doc.siteSurface?.kind===k?doc.siteSurface:null):null);
 if(stored)return applyPaper(stored);
 if(k==='image')return pickPaperFile();
 if(k==='solid')return pageTint(s.color);
 const light=parseInt(s.color.slice(1,3),16)>127;
 applyPaper({kind:'linear',color:s.color,end:light?'#ddd9d2':'#414543',angle:145,ref:fixedPaperRef()})
}
function pageBase(){
 const s=pageSurface(pg()),base=sitePaper();
 const kind=div('segments paperModes',[['solid','纯色'],['linear','渐变'],['image','图片']].map(([k,t])=>B('paperMode:'+k,'',t,k===s.kind?'on':'')).join(''));
 const swatch=(k,title,c)=>B('paperColor:'+k,'','<span style="background:'+esc(c)+'"></span><b>'+esc(title)+'</b><small>'+esc(c.toUpperCase())+'</small>','paperPaintChip',title+' '+c);
 const short=(c,v,min,max,label,key)=>'<label><span>'+c+'</span><input type="number" data-paper="'+key+'" value="'+v+'" min="'+min+'" max="'+max+'" aria-label="'+label+'">'+(['x','y','wide','tall'].includes(key)?'<small>%</small>':'')+'</label>';
 const dimension=scope==='all'?null:dev,m=s.kind==='image'?layoutForPaper(pg(),s,dimension):null;
 const contrast='<div class="paperZoom paperFade"><label>图像不透明度<input type="range" data-paper-slider="opacity" aria-label="图像不透明度" min="0" max="100" value="'+(s.opacity??100)+'"></label>'+
  '<input type="number" data-paper="opacity" min="0" max="100" step="1" value="'+(s.opacity??100)+'" aria-label="图像不透明度百分比"><small>%</small></div>';
 const {base:fitOverrides,fromSite,stableWebsite,siteRecovery,deviceOwn,websiteBase}=paperLayoutOrigin(pg(),s,dev);
 const common=websiteBase?(stableWebsite?'网站':'网站参数'):'本页共用',currentFit=s.kind==='image';
 const layoutName=dimension==null?'构图 · '+(websiteBase?'沿用'+common:'本页共用')+(deviceOwn?'（此屏单独）':''):
  '构图 · '+(deviceOwn?'仅'+deviceNames[dev]:'随'+common);
 const siteReset=currentFit&&dimension==null&&siteRecovery,deviceReset=currentFit&&dimension!=null&&deviceOwn;
 const scopes=div('paperLayoutScope',label(layoutName)+
   (siteReset?B('resetPaperGeometry:site','','恢复网站构图','quiet','只恢复本页当前适配；未单独设置的构图参数随网站。'):
    deviceReset?B('resetPaperGeometry','',websiteBase?(stableWebsite?'恢复网站构图':'恢复共用构图'):'恢复本页共用构图','quiet','只恢复当前屏幕、当前适配；跟随'+common+'。'):''));

 const body=s.kind==='solid'?swatch('color','背景色',s.color)+div('pageSwatches',
   [['#ffffff','白'],['#808080','灰'],['#181818','黑']].map(([c,n])=>'<button data-a="pageColor:'+c+'" style="background:'+c+'" title="'+n+'" aria-label="背景 '+n+'"></button>').join('')):
 s.kind==='linear'?div('paperPreview','<i style="background:'+esc('linear-gradient('+s.angle+'deg,'+s.color+','+s.end+')')+'"></i>')+
  div('paperChips',swatch('color','起点',s.color)+swatch('end','终点',s.end))+div('paperNumberRow',short('方向 °',s.angle,0,359,'渐变方向','angle')):
 '<div class="paperCropUI"><div class="paperCrop"><img src="'+esc(asset(s.source))+'" alt="原始背景图片全幅" draggable="false"><i hidden></i></div>'+
  B('paperReplace','image','更换图片','subaction')+'</div>'+
  swatch('color','图片底色',s.color)+contrast+
   '<div class="segments paperMotion" role="group" aria-label="访客滚动时的背景">'+B('paperPin:page','','随页面滚动',pinnedPaper(s)?'':'on','图片随页面内容一起滚动')+B('paperPin:viewport','','固定在视窗',pinnedPaper(s)?'on':'','仅在访客预览和网站中固定，内容独立滚动')+'</div>' +
  div('segments paperFits',[['cover','覆盖'],['contain','完整'],['width','适合宽度'],['original','原尺寸'],['stretch','拉伸'],['tile','平铺']].map(([k,t])=>B('paperFit:'+k,'',t,k===s.fit?'on':'')).join(''))+scopes+
  (s.fit==='stretch'?div('paperNumberRow',short('W',m.wide??100,10,400,'背景拉伸宽度','wide')+short('H',m.tall??100,10,400,'背景拉伸高度','tall')):'<div class="paperZoom"><label>'+ (s.fit==='tile'?'图格大小':'缩放') +'<input type="range" data-paper-slider="zoom" aria-label="'+(s.fit==='tile'?'平铺密度':'图片缩放')+'" min="10" max="400" step="1" value="'+m.zoom+'"></label>'+
  '<input type="number" data-paper="zoom" min="10" max="400" step="1" value="'+m.zoom+'" aria-label="缩放百分比"><small>%</small></div>')+
  div('paperNumberRow',short('X',m.x,0,100,'背景横向对齐','x')+short('Y',m.y,0,100,'背景纵向对齐','y'));
 const tiledChips=(typeof TILED_PATTERN_PRESETS!=='undefined')
  ?'<div class="animSub" style="margin-top:6px">一键平铺底纹预设</div><div class="tiledPresetGrid">'+TILED_PATTERN_PRESETS.map(tp=>`<button type="button" class="tiledPresetBtn" data-a="applyTiledPreset:${tp.id}" title="应用「${esc(tp.label)}」平铺底纹"><span class="tiledSwatch sw-${esc(tp.id)}" aria-hidden="true"></span><span>${esc(tp.label)}</span></button>`).join('')+'</div>':'';
 return group('页面背景',kind+body+tiledChips+div('baseLine paperOrigin',label(s.kind==='image'?'图片与底色各屏共用':'背景各屏共用')+
 div('paperOriginActions',(!pg().useSiteColor&&base?B('inheritTint','refresh-ccw','沿用网站背景','quiet'):'')+
 (!pg().useSiteColor||!base||currentFit&&Object.keys(fitOverrides||{}).some(fit=>hasPaperFit(fitOverrides,fit))?B('setSiteColor','','设为网站背景','quiet','同步到沿用网站背景的页面和新页面'):''))),label((currentFit?'素材 · ':'')+(fromSite?(currentFit?'沿用网站':'沿用网站背景'):'本页独立'),'paperOwner'),'paperSettings')+
 group('网页尺寸',pair(field('pw',width(),'宽','px'),field('ph',height(),'长','px'))+
 div('heightHint',label('首屏 '+lens().h+' px')+B('lengthen','plus','向下延伸','quiet','延伸 640 px，宽度和缩放不变'))+
 div('paperScale','<i style="width:'+Math.min(100,100*lens().h/height())+'%"></i>')+
 '<small class="paperTip">'+(height()>lens().h?'首屏以下可滚动 · '+(height()-lens().h)+' px':'内容超出底边时自动延长')+'</small>')
}
const paperImageMeta=new Map();
function paperImageReady(s,pic){
 const metadata=pic?.naturalWidth&&pic?.naturalHeight?{pixelW:pic.naturalWidth,pixelH:pic.naturalHeight}:paperImageMeta.get(s.source);
 const existing=paperForDrawing(pg(),s);if(existing.pixelW&&existing.pixelH)return existing;
 if(!metadata)return null;
 // An explicitly edited legacy background starts with the rectangle the author
 // was already seeing; mode switches and ordinary opening do not migrate it.
 return {...s,...metadata,ref:currentPaperRef(pg())}
}
let paperFocus=null;
function drawEditorPaper(p,draft,ghost){
 for(const [sel,d] of [['#board',dev],...(compare?[['#other',duo.find(n=>n!==dev)]]:[])]){
  const paper=$(sel);if(paper&&d!=null)paper.style.background=pageBackground(p,asset,d,width(d),'px',draft,ghost)
 }
}
function setupPaperCrop(){
 const wrap=$('.paperCrop'),pic=wrap&&$('img',wrap);if(!pic)return;
 const owner=doc,p=pg(),device=dev,dimension=scope==='all'?null:dev,original=pageSurface(p);
 const live=(draft,ghost)=>drawEditorPaper(p,draft,ghost);
 function valid(){return doc===owner&&!preview&&!bench&&pg()===p&&dev===device&&wrap.isConnected}
 function restore(){
  if(paperFocus?.owner!==owner||paperFocus.page!==p.id||paperFocus.dev!==dev)return;
  const {selector}=paperFocus;paperFocus=null;$(selector)?.focus({preventScroll:true})
 }
 function start(){
  if(!valid()||!pic.naturalWidth)return;
  const ratio=pic.naturalWidth/pic.naturalHeight;wrap.style.width=Math.min(wrap.parentElement.clientWidth,145*ratio)+'px';wrap.style.aspectRatio=ratio;
  paperImageMeta.set(original.source,{pixelW:pic.naturalWidth,pixelH:pic.naturalHeight});
  const img=paperImageReady(original,pic),initial=layoutForPaper(p,img,dimension),rect=$('i',wrap),range=$('[data-paper-slider="zoom"]'),alpha=$('[data-paper-slider="opacity"]');
  const display=(s,m=initial)=>{
   const g=paperGeometry(s,dev,m),ww=Math.min(1,g.W/g.w),hh=Math.min(1,g.H/g.h);
   rect.hidden=s.fit==='tile'||ww>.999&&hh>.999;
   if(!rect.hidden)rect.style.cssText='width:'+ww*100+'%;height:'+hh*100+'%;left:'+(1-ww)*m.x+'%;top:'+(1-hh)*m.y+'%';
   return {ww,hh}
  };
  display(img);restore();
  const hint=(values)=>({fit:img.fit,dev:dimension,values});
  const focus=k=>{paperFocus={owner,page:p.id,dev,selector:'[data-paper-slider="'+k+'"]'}};
  function scrub(input,key,zero,draw,commit,revert){
   if(!input)return;
   input.oninput=()=>{if(valid()){$('[data-paper="'+key+'"]').value=input.value;draw(Number(input.value))}};
   input.onchange=()=>{if(valid()&&Number(input.value)!==zero){focus(key);commit(Number(input.value))}};
   input.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();input.value=zero;$('[data-paper="'+key+'"]').value=zero;revert()}}
  }
  const zoomValues=v=>paperZoomValues(img,device,initial,v);
 scrub(range,'zoom',initial.zoom,v=>{const values=zoomValues(v);live(img,hint(values));display(img,{...initial,...values})},
   v=>commitPaperLayout(p,img,dimension,zoomValues(v)),()=>{live(original);display(img)});
  scrub(alpha,'opacity',original.opacity??100,v=>live({...original,opacity:v}),
   v=>applyPaper({...original,opacity:v}),()=>live(original));
  wrap.onpointerdown=e=>{
   if(!valid()||e.button!==0||img.fit==='tile')return;
   const {ww,hh}=display(img);if(ww>.999&&hh>.999)return;
   e.preventDefault();e.stopPropagation();
   const r=wrap.getBoundingClientRect(),f=rect.getBoundingClientRect(),inside=e.target===rect;
   const ox=inside?f.x+f.width/2-e.clientX:0,oy=inside?f.y+f.height/2-e.clientY:0;
   let latest=initial;
   const update=ev=>{
    if(!valid())return;
    const xx=ww>.999?initial.x:Math.round(clamp(((ev.clientX+ox-r.x)/r.width-ww/2)/(1-ww)*100,0,100));
    const yy=hh>.999?initial.y:Math.round(clamp(((ev.clientY+oy-r.y)/r.height-hh/2)/(1-hh)*100,0,100));
    latest={...initial,x:xx,y:yy};const values={};if(ww<.999)values.x=xx;if(hh<.999)values.y=yy;live(img,hint(values));display(img,latest)
   };
   if(!inside)update(e);
   gesture(e,(dx,dy,ev)=>update(ev),(m,c,ev)=>{
    if(!valid())return;
    if(!c&&m)update(ev);
    if(c||latest.x===initial.x&&latest.y===initial.y){live(original);display(img);return}
    const values={};if(latest.x!==initial.x)values.x=latest.x;if(latest.y!==initial.y)values.y=latest.y;
    commitPaperLayout(p,img,dimension,values)
   })
  }
 }
 pic.addEventListener('load',start,{once:true});if(pic.complete)start()
}
function paperEdit(k,v){
 const s=pageSurface(pg());
 if(s.kind==='linear'&&k==='angle')return applyPaper({...s,angle:((Math.round(v)%360+360)%360),ref:s.ref||currentPaperRef(pg())});
 if(s.kind!=='image')return;
 if(k==='opacity'){
  const alpha=clamp(Math.round(v),0,100);if(alpha!==(s.opacity??100))applyPaper({...s,opacity:alpha});return
 }
 const p=pg(),img=paperImageReady(s,$('.paperCrop img'));if(!img)return;
 const dimension=scope==='all'?null:dev,m=layoutForPaper(p,img,dimension);
 if(k==='fit'&&s.fit!==v&&fitKinds.includes(v))return applyPaper({...img,fit:v});
 if(['x','y','zoom','wide','tall'].includes(k)){
  const percent=['x','y'].includes(k),lo=percent?0:10,hi=percent?100:400,val=clamp(Math.round(v),lo,hi);
  if(val!==(m[k]??100))commitPaperLayout(p,img,dimension,k==='zoom'?paperZoomValues(img,dev,m,val):{[k]:val})
 }
}
// A picker draft belongs to the current editor paper, not to the project or site material.
let paperColorJob=null;
function samePaperColorContext(job){
 return doc===job.owner&&!preview&&!bench&&pg()===job.page&&
  dev===job.device&&scope===job.scope&&compare===job.compare&&
  (!compare||duo.every((d,i)=>d===job.duo[i]))
}
function currentPaperColorJob(job){return paperColorJob===job&&samePaperColorContext(job)&&rev===job.rev}
function syncPaperColorJob(){if(paperColorJob&&!currentPaperColorJob(paperColorJob))paperColorJob=null}
function editorPaperBackground(p,d){
 const job=paperColorJob,draft=job?.page===p&&currentPaperColorJob(job)?job.draft:null;
 return pageBackground(p,asset,d,width(d),'px',draft)
}
function editPaperColor(k,el){
 const p=pg(),owner=doc,s=pageSurface(p);
 if(!['color','end'].includes(k)||k==='end'&&s.kind!=='linear'||!paperHex(s[k])||!globalThis.openBackgroundColor)return;
 // Both linear stops share the same ephemeral draft as a solid or image base.
 const job={owner,page:p,device:dev,scope,rev,compare,duo:duo.slice(),draft:null};paperColorJob=job;
 const sameColor=hex=>hex.toLowerCase()===s[k].toLowerCase();
 const finish=()=>{
  if(paperColorJob!==job)return false;
  const current=currentPaperColorJob(job);paperColorJob=null;
  if(current&&job.draft)drawEditorPaper(p);
  return current
 };
 const focusTarget=()=>samePaperColorContext(job)?$('[data-a="paperColor:'+k+'"]'):null;
 const workspace=()=>{
  if(doc!==owner||pg()!==p||preview||bench||separateBoards())return null;
  const swatch=focusTarget();
  return paintWorkspaceArea(swatch?.closest("#right .paperSettings")?swatch.closest("#right"):null)
 };
 globalThis.openBackgroundColor({color:s[k],alphaEnabled:false,title:el.title,workspace,
  preview:({hex})=>{
   if(!currentPaperColorJob(job)||!paperHex(hex))return;
   const draft=sameColor(hex)?null:{...s,[k]:hex};
   if(draft?.[k]===job.draft?.[k])return;
   job.draft=draft;drawEditorPaper(p,draft)
  },cancel:finish,
  // Keep the existing commit/focus recovery; a no-op cannot fork a site's paper.
  apply:({hex})=>queueMicrotask(()=>{
   if(!finish()||!paperHex(hex))return;
   if(doc===owner&&!preview&&!bench&&pg()===p&&!sameColor(hex))applyPaper({...s,[k]:hex})
  }),focusTarget})
}
let selectedPaperFile=null;
function pickPaperFile(){
 if(bench)return;
 selectedPaperFile={owner:doc,page:pg().id};$('#paperPicture').click()
}
$('#paperPicture').onchange=async e=>{
 const picked=selectedPaperFile,f=e.target.files[0];e.target.value='';selectedPaperFile=null;
 if(!f||!picked)return;
 if(!/^image\/(png|gif|jpeg|webp)$/.test(f.type)||f.size>12000000)return notice('请选择 12 MB 内的 PNG、JPEG、GIF 或 WebP');
 let url,pic;
 try{
  url=await new Promise((yes,no)=>{const r=new FileReader();r.onload=()=>yes(r.result);r.onerror=no;r.readAsDataURL(f)});
  if(!paperSource(url))return;pic=new Image();pic.src=url;await pic.decode()
 }catch{return notice('无法读取背景图片')}
 if(picked.owner!==doc||bench||picked.page!==pg().id||preview||!pic.naturalWidth)return;
 const p=pg(),s=pageSurface(p),cached=s.kind==='image'?s:p.paper?.image;
 const next=cached?{...cached,source:url}:{kind:'image',color:s.color,source:url,fit:'cover',anchor:'top'};
 applyPaper({...next,pixelW:pic.naturalWidth,pixelH:pic.naturalHeight,ref:next.ref||fixedPaperRef()})
};
document.addEventListener('change',e=>{
 const k=e.target.dataset.paper;if(!k||!doc||bench||preview)return;
 const n=e.target.valueAsNumber;if(!Number.isFinite(n))return;paperEdit(k,n)
});


function newTextInk(){
 const dark='#141414',light='#f6f5ef';if(bench)return dark;
 const s=pageSurface(pg());if(s.kind!=='solid'||!paperHex(s.color))return dark;
 const lum=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const bg=lum(s.color),contrast=ink=>{const t=lum(ink);return (Math.max(t,bg)+.05)/(Math.min(t,bg)+.05)};
 if(contrast(dark)>=4.5)return dark;if(contrast(light)>=4.5)return light;
 return contrast('#000000')>=contrast('#ffffff')?'#000000':'#ffffff'
}
let singleView;
function toggleComparison(leave=null){
 if(!compare){
  singleView={key:cameraKey(dev),pan:pan.slice(),zoom};
  compare=true;if(!duo.includes(dev))duo=[0,dev];device(dev)
 }else{
  compare=false;if(!leave?.keepScope)scope='device';
  if(singleView?.key===cameraKey(dev)){pan=singleView.pan;zoom=singleView.zoom}else{pan=[0,0];zoom=0}
  singleView=null;render();(leave?.focus?.()||$('.top [data-a=compare]'))?.focus({preventScroll:!leave?.focus})
 }
}
function pageCamera(well,board,cw,ch,view=null){
 const d=view?.device??dev,p=view?.page??pg(),offset=view?.pan??pan,w=well.clientWidth,h=well.clientHeight,ref=lens(d).h;
 const s=(view?.zoom??zoom)||Math.min(1,(w-56)/cw,(h-64)/ref);
 if(!view)scale=s;
 const y0=28,tail=Math.max(0,ch*s-h+60);
 offset[1]=clamp(offset[1],0,tail);
 board.style.cssText='width:'+cw+'px;height:'+ch+'px;left:'+((w-cw*s)/2+offset[0])+'px;top:'+(y0-offset[1])+'px;background:'+editorPaperBackground(p,d)+';transform-origin:0 0;transform:scale('+s+');--inv:'+1/s;
 return s
}
function frameRefs(el,d){
 if(bench)return;
 const {h}=lens(d),edge=height(d);
 if(guidesOn)el.insertAdjacentHTML('beforeend','<div class="columnsRef">'+columnGuides(d).map(([x,w])=>'<i style="left:'+x+'px;width:'+w+'px"></i>').join('')+'</div>');
 if(foldOn&&edge>=h){
  el.insertAdjacentHTML('beforeend','<div class="screenFold '+(edge===h?'atEnd':'')+'" style="top:'+h+'px"><i></i><i></i></div>')
 }
}
function pageExtras(){
 const well=$('#well'),board=$('#board');
 if(bench)return;
 frameRefs(board,dev);
 if(compare)frameRefs($('#other'),duo.find(d=>d!==dev));
 const start=board.querySelector('.starter');if(start)start.style.top=(Math.min(height(),lens().h)*.5)+'px';
 const r=board.getBoundingClientRect(),p=well.getBoundingClientRect(),bottom=r.bottom-p.top;
 if(!compare&&bottom>0&&bottom<=p.height-31){
  well.insertAdjacentHTML('beforeend','<div class="pageEnd" style="top:'+(bottom+4)+'px">'+B('extendView','plus','延伸网页','','继续向下设计')+'<span>'+height()+' px</span></div>')
 }
 if(!compare&&foldOn&&height()>lens().h){
  const y=r.top-p.top+lens().h*scale;
  if(y>12&&y<p.height-16)well.insertAdjacentHTML('beforeend','<span class="edgeFold" style="top:'+y+'px;left:'+Math.max(0,r.left-p.left-25)+'px">首屏</span>')
 }
 const v=one()&&resolved(one());
 if(v&&(v.x<-.5||v.x+v.w>width()+.5)&&sel.length===1){
  const n=Math.ceil(Math.max(-v.x,v.x+v.w-width()));
  well.insertAdjacentHTML('beforeend','<span class="overflowTip">超出网页 '+n+' px · 发布时裁切</span>')
 }
}
function showReferences(){
 const p=lens(),num=(k,t,v,l,h)=>'<label>'+t+'<input type="number" data-ref="'+k+'" value="'+v+'" min="'+l+'" max="'+h+'"></label>';
 dialog(dialogHead('首屏与参考线')+'<div class="refDialog"><div class="refExample"><div></div></div><div class="refRead"></div><div class="refRow">'+
 num('h','首屏高度',p.h,240,2400)+num('cols','分栏',p.cols,1,24)+num('inset','边距',p.inset,0,Math.floor(width()*.4))+num('gap','栏间距',p.gap,0,120)+'</div><div class="refToggles">'+
 [['refFold','首屏线',foldOn],['refGrid','分栏参考',guidesOn],['refSnap','吸附',snapping],['refBars','标尺',rulers]].map(([k,t,b])=>'<label><input id="'+k+'" type="checkbox" '+(b?'checked':'')+'>'+t+'</label>').join('')+'</div><small>只辅助构图，不改变网页尺寸。按住 Alt 可临时忽略吸附。</small></div><footer>'+B('cancel','','取消')+B('useRefs','','应用','primary')+'</footer>',true);
 const sample=()=>{
  const q=refInput(),w=width(),h=Math.max(q.h,height());
  $('.refExample div').style.cssText='margin-inline:'+q.inset*100/w+'%;gap:'+q.gap*100/w+'%;--fold:'+q.h*100/h+'%';
  $('.refExample div').innerHTML=Array.from({length:q.cols},()=>'<i></i>').join('');
  $('.refRead').textContent=deviceNames[dev]+'　'+w+' × '+q.h+' px　 /　网页总高 '+height()+' px'
 };
 $$('.refRow input').forEach(n=>n.oninput=()=>{if(n.dataset.ref!=='h')$('#refGrid').checked=true;sample()});sample()
}
function refInput(){
 return Object.fromEntries($$('[data-ref]',modal).map(t=>[t.dataset.ref,metric(t.valueAsNumber,lens()[t.dataset.ref],+t.min,+t.max)]))
}
function pageAction(a,k,el){
 if(guideAction(a,k)||deliveryAction(a,k,el))return true;
 switch(a){
 case 'viewOptions':showReferences();return true;
 case 'useRefs':{
  const p=refInput();if(!$$('[data-ref]',modal).every(t=>t.reportValidity()))return true;
  if(p.gap*(p.cols-1)+p.inset*2>=width())return notice('请减小边距或栏间距'),true;
  guidesOn=$('#refGrid').checked;foldOn=$('#refFold').checked;snapping=$('#refSnap').checked;rulers=$('#refBars').checked;
  modal.close();if(JSON.stringify(lens())!==JSON.stringify(p))change(()=>{(doc.viewrefs??={})[dev]=p});else render();return true
 }
  case 'inheritTint':if(sitePaper()){change(()=>{pg().bg=sitePaper().color;pg().useSiteColor=true;delete pg().localColor});lessonAck('paper')}return true;
  case 'setSiteColor':setSiteColor();notice('网站背景已设置 · 保留其他页面的单独背景');return true;
  case 'paperReplace':if(!bench)pickPaperFile();return true;
  case 'paperMode':paperModeTo(k);return true;
  case 'paperPin':paperPinTo(k);return true;
  case 'paperFit':paperEdit('fit',k);return true;
     case 'paperColor':editPaperColor(k,el);return true;
   case 'resetPaperGeometry':resetPaperComposition(k);return true;
 case 'extendView':case 'lengthen':{
  const prev=height();change(()=>{(pg().sizes??={})[dev]=prev+640});
  if(!compare&&a==='extendView'){pan[1]=Math.max(pan[1],prev*scale-$('#well').clientHeight*.35);paint()}
  return true
 }
 }
 return false
}

