'use strict';
const fxNames={fill:'纯色填充',linear:'线性渐变',radial:'径向渐变',stroke:'描边',shadow:'外投影',inner:'内阴影',contourInner:'轮廓内阴影',glow:'外发光',blur:'高斯模糊',backdrop:'背景模糊',tone:'饱和度'};
const blends=[['normal','正常'],['multiply','正片叠底'],['screen','滤色'],['overlay','叠加'],['soft-light','柔光'],['difference','差值']];
const motionEffects=[['lift','上浮'],['zoom','轻放大'],['fade','淡入'],['turn','轻旋转']];
const paintList=v=>v.paints||[];
const hexAlpha=(c,n)=>c+Math.round(n*2.55).toString(16).padStart(2,'0');
const paintStops=l=>l.stops??(l.midColor!=null?[{at:l.midAt,color:l.midColor}]:[]);
const stopAlphaVal=n=>typeof n==='number'&&Number.isFinite(n)?clamp(round(n),0,100):100;
const stopColorCss=(hex,a)=>{const alpha=stopAlphaVal(a);if(alpha>=100)return hex;const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);return `rgba(${r},${g},${b},${+(alpha/100).toFixed(3)})`};
const GRAD_STYLES=[['linear','线性'],['radial','径向'],['conic','角度'],['reflected','对称（镜像）'],['diamond','菱形']];
const GRAD_METHODS=[['classic','古典'],['perceptual','感知（鲜亮）'],['smooth','平滑（柔顺）']];
const gradStyleOf=l=>['linear','radial','conic','reflected','diamond'].includes(l?.gradStyle)?l.gradStyle:(l?.type==='radial'?'radial':'linear');
const gradMethodOf=l=>['classic','perceptual','smooth'].includes(l?.gradMethod)?l.gradMethod:'classic';
const radialCenter=l=>[Number.isFinite(l.cx)?clamp(l.cx,0,100):50,Number.isFinite(l.cy)?clamp(l.cy,0,100):50];
const radialSize=l=>[Number.isFinite(l.rx)?clamp(round(l.rx),10,200):null,Number.isFinite(l.ry)?clamp(round(l.ry),10,200):null];
const radialPosKey=(l,k)=>['radial','conic','diamond'].includes(gradStyleOf(l))&&(k==='cx'||k==='cy');
const radialSizeKey=(l,k)=>gradStyleOf(l)==='radial'&&(k==='rx'||k==='ry');
function editableGradient(l){l=clone(l);if(Object.hasOwn(l,'midColor')){l.stops=paintStops(l);delete l.midColor;delete l.midAt}return l}
const stopStartAt=l=>typeof l.startAt==='number'&&Number.isFinite(l.startAt)?clamp(round(l.startAt),0,99):0;
const stopEndAt=l=>typeof l.endAt==='number'&&Number.isFinite(l.endAt)?clamp(round(l.endAt),1,100):100;
function hexRgbParts(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]}
function mixStopColor(a,b,t){
 const ra=hexRgbParts(a.color),rb=hexRgbParts(b.color);
 const r=Math.round(ra[0]+(rb[0]-ra[0])*t),g=Math.round(ra[1]+(rb[1]-ra[1])*t),bl=Math.round(ra[2]+(rb[2]-ra[2])*t);
 const hex='#'+[r,g,bl].map(x=>clamp(x,0,255).toString(16).padStart(2,'0')).join('');
 return {color:hex,alpha:round(a.alpha+(b.alpha-a.alpha)*t)};
}
function buildGradStopList(l,opts={}){
 const raw=[{at:stopStartAt(l),color:l.color,alpha:stopAlphaVal(l.startAlpha)},...paintStops(l).map(s=>({at:s.at,color:s.color,alpha:stopAlphaVal(s.alpha)})),{at:stopEndAt(l),color:l.endColor,alpha:stopAlphaVal(l.endAlpha)}].sort((a,b)=>a.at-b.at);
 const method=gradMethodOf(l);
 let pts=raw;
 if(method==='smooth'){
  pts=[];
  for(let i=0;i<raw.length;i++){
   pts.push(raw[i]);
   if(i<raw.length-1){
    const a=raw[i],b=raw[i+1];
    if(b.at-a.at>=2){
     for(const f of [0.2,0.4,0.6,0.8]){
      const ease=0.5-0.5*Math.cos(Math.PI*f);
      const m=mixStopColor(a,b,ease);
      pts.push({at:round(a.at+(b.at-a.at)*f),color:m.color,alpha:m.alpha});
     }
    }
   }
  }
 }
 if(opts.reflect){
  const forward=pts.map(s=>({...s,at:round(50+s.at*0.5)}));
  const backward=pts.slice().reverse().map(s=>({...s,at:round(50-s.at*0.5)}));
  pts=[...backward,...forward];
 }
 return pts.map((s,idx)=>{
  const pos=opts.conic?round(s.at*3.6)+'deg':s.at+'%';
  if(!opts.conic&&!opts.reflect&&idx===0&&s.at===0&&method!=='smooth')return stopColorCss(s.color,s.alpha);
  if(!opts.conic&&!opts.reflect&&idx===pts.length-1&&s.at===100&&method!=='smooth')return stopColorCss(s.color,s.alpha);
  return stopColorCss(s.color,s.alpha)+' '+pos;
 }).join(',');
}
const paintColor=l=>{
 if(l.type==='backdrop')return 'linear-gradient(135deg,#edf8ff,#8bc6e8)';
 if(!['linear','radial'].includes(l.type))return l.color;
 const style=gradStyleOf(l),method=gradMethodOf(l),space=method==='perceptual'?' in oklch':'';
 const [cx,cy]=radialCenter(l),pos=cx===50&&cy===50?'center':cx+'% '+cy+'%';
 if(style==='radial'){
  const [rx,ry]=radialSize(l),shape=rx!=null||ry!=null?`ellipse ${rx??100}% ${ry??100}%`:'ellipse';
  return `radial-gradient(${shape} at ${pos}${space},${buildGradStopList(l)})`;
 }
 if(style==='conic'){
  const ang=Number.isFinite(l.angle)?l.angle:0;
  return `conic-gradient(from ${ang}deg at ${pos}${space},${buildGradStopList(l,{conic:true})})`;
 }
 if(style==='reflected'){
  return `linear-gradient(${l.angle}deg${space},${buildGradStopList(l,{reflect:true})})`;
 }
 if(style==='diamond'){
  const stopStr=buildGradStopList(l);
  const w1=clamp(cx,1,99),w2=100-w1,h1=clamp(cy,1,99),h2=100-h1;
  return `linear-gradient(to top left${space},${stopStr}) 0 0/${w1}% ${h1}% no-repeat,`+
   `linear-gradient(to top right${space},${stopStr}) 100% 0/${w2}% ${h1}% no-repeat,`+
   `linear-gradient(to bottom left${space},${stopStr}) 0 100%/${w1}% ${h2}% no-repeat,`+
   `linear-gradient(to bottom right${space},${stopStr}) 100% 100%/${w2}% ${h2}% no-repeat`;
 }
 return `linear-gradient(${l.angle}deg${space},${buildGradStopList(l)})`;
};
const dashName=s=>['dotted','dashed','double'].includes(s)?s:'solid';

function innerAlphaPrimitives(dx,dy,sx,sy,color){
 return '<feOffset in="SourceAlpha" dx="'+dx+'" dy="'+dy+'" result="shifted"/>'+
  '<feGaussianBlur in="shifted" stdDeviation="'+sx+' '+sy+'" result="soft"/>'+
  '<feComposite in="SourceAlpha" in2="soft" operator="out" result="inside"/>'+
  '<feFlood flood-color="'+color+'" result="ink"/><feComposite in="ink" in2="inside" operator="in"/>'
}
let contourInsetKey=0;
function contourInset(v,l,maskSource){
 if(v.kind!=='image'||!pathRefShape(v.clipPathRef)||!maskSource||l.target!=='shape')return '';
 if(![v.w,v.h,l.x,l.y,l.radius,l.alpha].every(n=>typeof n==='number'&&Number.isFinite(n))||
    v.w<=0||v.h<=0||v.w>50000||v.h>50000||Math.abs(l.x)>240||Math.abs(l.y)>240||
    l.radius<0||l.radius>200||l.alpha<=0||l.alpha>100||!/^#[a-f0-9]{6}$/i.test(l.color))return '';
 const c=maskCommandsInTarget(maskSource,v);
 if(!c||c.some(k=>k.values.some(n=>!Number.isFinite(n)||Math.abs(n)>1e7)))return '';
 const fmt=n=>Number(n.toFixed(8)),sd=l.radius/2,n=pathScale;
 const dx=fmt(-l.x*n/v.w),dy=fmt(-l.y*n/v.h),sx=fmt(sd*n/v.w),sy=fmt(sd*n/v.h);
 const px=fmt((Math.abs(l.x)+sd*3+2)*n/v.w),py=fmt((Math.abs(l.y)+sd*3+2)*n/v.h);
 const id='wc-contour-inset-'+(++contourInsetKey),mode=blends.some(([k])=>k===l.mode)?l.mode:'normal';
 const css='position:absolute;inset:0;pointer-events:none;display:block;overflow:hidden;opacity:'+l.alpha/100+';mix-blend-mode:'+mode+';';
 // The path is the same image-local silhouette as its mask. Only the
 // translucent inner-shadow pixels are emitted, not another copy of the image.
 return '<svg aria-hidden="true" focusable="false" data-contour-inset="" viewBox="0 0 '+n+' '+n+'" width="100%" height="100%" preserveAspectRatio="none" style="'+esc(css)+'"><defs>'+
  '<filter id="'+id+'" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="'+(-px)+'" y="'+(-py)+'" width="'+fmt(n+2*px)+'" height="'+fmt(n+2*py)+'">'+
  innerAlphaPrimitives(dx,dy,sx,sy,l.color)+'</filter></defs><path d="'+formalPathTools.string(c)+'" fill="white" filter="url(#'+id+')"/></svg>'
}
function canAddContourInset(o=one()){
 if(o?.kind!=='image'||o.locked||sel.length!==1||bench||master||preview)return false;
 const v=resolved(o),m=v.clipPathRef&&findVectorSource(v);
 return !v.hidden&&!!m&&!!maskCommandsInTarget(resolved(m),v)
}
let glyphReliefKey=0;
// Limited to the current text clone's alpha. Filter geometry is relative to
// the box so the same values travel with the existing responsive renderer.
function glyphInset(v,l,body,attrs){
 const nums=[v.w,v.h,l.x,l.y,l.radius,l.alpha];
 if(!nums.every(n=>typeof n==='number'&&Number.isFinite(n))||v.w<=0||v.h<=0||v.w>50000||v.h>50000||
    Math.abs(l.x)>240||Math.abs(l.y)>240||l.radius<0||l.radius>200||l.alpha<=0||l.alpha>100||
    !/^#[a-f0-9]{6}$/i.test(l.color))return '';
 const validBlend=blends.some(([mode])=>mode===l.mode)?l.mode:'normal';
 const id='wc-glyph-inset-'+(++glyphReliefKey);
 const fmt=n=>Number(n.toFixed(8));
 const sd=l.radius/2,x=(Math.abs(l.x)+sd*3+2)/v.w,y=(Math.abs(l.y)+sd*3+2)/v.h;
 const dx=fmt(-l.x/v.w),dy=fmt(-l.y/v.h),sx=fmt(sd/v.w),sy=fmt(sd/v.h);
 const svg='<svg width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;pointer-events:none;overflow:hidden">'+
  '<defs><filter id="'+id+'" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB" x="'+fmt(-x)+'" y="'+fmt(-y)+'" width="'+fmt(1+2*x)+'" height="'+fmt(1+2*y)+'">'+
  innerAlphaPrimitives(dx,dy,sx,sy,l.color)+
  '</filter></defs></svg>';
 const css=attrs+'opacity:'+l.alpha/100+';mix-blend-mode:'+validBlend+';color:#ffffff;-webkit-text-fill-color:#ffffff;-webkit-text-stroke:0 transparent;text-shadow:none;user-select:none;filter:url(#'+id+');';
 return svg+'<span aria-hidden="true" data-glyph-inset="" style="'+esc(css)+'">'+body+'</span>'
}


function renderLooks(v,body,maskSource=null){
 const glyph=v.kind==='text',vector=v.kind==='path',open=openNativePath(v);
 let under='',above='',filter=[],backdrop=[],base='',top='';
 const attrs=`position:absolute;inset:0;pointer-events:none;box-sizing:border-box;border-radius:inherit;white-space:inherit;overflow-wrap:inherit;`;
 const layer=(css,content='')=>`<span aria-hidden="true" style="${esc(attrs+css)}">${content}</span>`;
 const path=(fill,stroke='none',w=0,cap='round',join='round',dash='')=>pathMarkup(v,fill,stroke,w,cap,join,dash);
 if(vector)body=path(open?'none':v.color);
 for(const l of [...paintList(v)].reverse()){
  if(!l.enabled)continue;
  const type=l.type,ink=l.color,alpha=l.alpha/100,g=glyph&&l.target==='glyph',prefix=`opacity:${alpha};mix-blend-mode:${l.mode};`,fill=['linear','radial','fill'].includes(type);
  if(open&&fill)continue;
  if(g&&type==='inner'){above+=glyphInset(v,l,body,attrs);continue}
  if(type==='contourInner'){above+=contourInset(v,l,maskSource);continue}
  if(type==='backdrop'){if(!vector&&!g){const sat=Number.isFinite(l.saturate)?clamp(round(l.saturate),50,250):100;backdrop.push('blur('+clamp(Number(l.radius)||0,0,60)+'px)'+(sat!==100?' saturate('+sat+'%)':''))}continue}
  if(type==='blur'||type==='tone'){filter.push(type==='blur'?'blur('+l.radius+'px)':'saturate('+l.radius+'%)');continue}
  if(vector&&v.pathData&&['linear','radial'].includes(type)){const p=realPathPaint(v,l);if(p)above+=layer(prefix,pathMarkup(v,p.fill,'none',0,'round','round','',p.defs));continue}
 if(vector&&['fill','stroke'].includes(type)){
   above+=layer(prefix,path(fill?ink:'none',fill?'none':ink,l.width,l.cap,l.join,l.pattern==='dashed'?'10 5':l.pattern==='dotted'?'1 5':''));continue
  }
  if(fill){
   if(g)above+=layer(prefix+'background:'+paintColor(l)+';background-clip:text;-webkit-background-clip:text;color:transparent;',body);
   else under+=layer(prefix+'background:'+paintColor(l)+';');
  }else if(type==='stroke'){
   if(g)above+=glyphStrokeMarkup(v,l,attrs)||layer(prefix+'color:transparent;-webkit-text-stroke:'+l.width+'px '+ink+';',body);
   else{
    const inset=l.place==='outer'?-l.width:l.place==='center'?-l.width/2:0;
    above+=layer(prefix+'inset:'+inset+'px;border:'+l.width+'px '+dashName(l.pattern)+' '+ink+';')
   }
  }else{
   const shadow=`${l.x}px ${l.y}px ${l.radius}px`;
   if(g)under+=layer(prefix+'color:transparent;text-shadow:'+shadow+' '+ink+';',body);
   else if(vector)filter.push('drop-shadow('+shadow+' '+hexAlpha(ink,l.alpha)+')');
   else{const out=layer(prefix+'box-shadow:'+(type==='inner'?'inset ':'')+shadow+' '+l.spread+'px '+ink+';');if(type==='inner')above+=out;else under+=out}
  }
 }
 if(filter.length)base+='filter:'+filter.join(' ')+';';
 if(backdrop.length)base+='backdrop-filter:'+backdrop.join(' ')+';-webkit-backdrop-filter:'+backdrop.join(' ')+';';
 if(v.blend)base+='mix-blend-mode:'+v.blend+';';
 base+=v.clipPathRef?pathMaskStyle(v,maskSource):maskCss(v);
 if(v.motion)base+='transition:scale '+v.motion.ms+'ms,translate '+v.motion.ms+'ms,rotate '+v.motion.ms+'ms,filter '+v.motion.ms+'ms;';
 return {style:base,body:under+(glyph&&under?'<span style="position:relative">'+body+'</span>':body)+above}
}
const motionCSS=['hover','pressed','focus'].flatMap((state,i)=>['lift','zoom','fade','turn'].map((effect,j)=>`:is(.previewSite,main.web) .act-${state}-${effect}:${['hover','active','focus-visible'][i]}{${['translate:0 -6px','scale:1.05','filter:opacity(.58) !important','rotate:-4deg'][j]}}`)).join('');
const hoverFxCSS=':is(.previewSite,main.web) .wc-hfx,#board .wc-hfx.wc-hfx-sim-hover,#board .wc-hfx.wc-hfx-sim-active{transition:translate var(--wc-hfx-ms,180ms) cubic-bezier(.22,1,.36,1),scale var(--wc-hfx-ms,180ms) cubic-bezier(.22,1,.36,1),filter var(--wc-hfx-ms,180ms) ease,background-color var(--wc-hfx-ms,180ms) ease,color var(--wc-hfx-ms,180ms) ease,border-color var(--wc-hfx-ms,180ms) ease,box-shadow var(--wc-hfx-ms,180ms) ease}:is(.previewSite,main.web) .wc-hfx{cursor:pointer}:is(.previewSite,main.web) .wc-hfx:hover,#board .wc-hfx.wc-hfx-sim-hover{translate:0 var(--wc-hfx-hy,0px);scale:var(--wc-hfx-hs,1);filter:brightness(var(--wc-hfx-hb,1))}:is(.previewSite,main.web) .wc-hfx.wc-hfx-hbg:hover,#board .wc-hfx.wc-hfx-hbg.wc-hfx-sim-hover{background-color:var(--wc-hfx-hbg)!important}:is(.previewSite,main.web) .wc-hfx.wc-hfx-hfg:hover,#board .wc-hfx.wc-hfx-hfg.wc-hfx-sim-hover{color:var(--wc-hfx-hfg)!important}:is(.previewSite,main.web) .wc-hfx.wc-hfx-hbd:hover,#board .wc-hfx.wc-hfx-hbd.wc-hfx-sim-hover{border-color:var(--wc-hfx-hbd)!important}:is(.previewSite,main.web) .wc-hfx.wc-hfx-hsh:hover,#board .wc-hfx.wc-hfx-hsh.wc-hfx-sim-hover{box-shadow:0 10px 26px rgba(10,45,95,.22),0 2px 8px rgba(0,0,0,.12)!important}:is(.previewSite,main.web) .wc-hfx:active,#board .wc-hfx.wc-hfx-sim-active{translate:0 var(--wc-hfx-ay,0px);scale:var(--wc-hfx-as,1);filter:brightness(var(--wc-hfx-ab,1))}@media(prefers-reduced-motion:reduce){:is(.previewSite,main.web) .wc-hfx{transition:none}:is(.previewSite,main.web) .wc-hfx:hover,:is(.previewSite,main.web) .wc-hfx:active{translate:0 0;scale:1}}';
const HOVER_FX_PRESETS=[
 {key:'glass',name:'玻璃微亮轻浮',data:{ms:180,hoverY:-2,hoverScale:102,hoverBright:108,hoverBg:'',hoverColor:'',hoverBorder:'',hoverShadow:true,activeY:1,activeScale:98,activeBright:94}},
 {key:'press',name:'按钮轻按回弹',data:{ms:140,hoverY:-1,hoverScale:101,hoverBright:105,hoverBg:'',hoverColor:'',hoverBorder:'',hoverShadow:false,activeY:2,activeScale:96,activeBright:90}},
 {key:'card',name:'卡片柔影抬升',data:{ms:220,hoverY:-4,hoverScale:101,hoverBright:103,hoverBg:'',hoverColor:'',hoverBorder:'',hoverShadow:true,activeY:0,activeScale:99,activeBright:97}},
 {key:'glow',name:'高亮轻放大',data:{ms:200,hoverY:0,hoverScale:105,hoverBright:112,hoverBg:'',hoverColor:'',hoverBorder:'',hoverShadow:true,activeY:0,activeScale:98,activeBright:95}}
];
let hoverFxSim=null;
function activeHoverFxSim(o){return hoverFxSim&&doc&&hoverFxSim.doc===doc&&hoverFxSim.id===o?.id&&!preview&&sel.includes(o?.id)?hoverFxSim.state:''}
function validHoverFx(v){
 if(v===null)return true;
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const num=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
 const hex=s=>s===''||s==null||(typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s));
 return num(v.ms,0,2000)&&num(v.hoverY,-40,40)&&num(v.hoverScale,80,125)&&num(v.hoverBright,50,160)&&
  num(v.activeY,-40,40)&&num(v.activeScale,80,125)&&num(v.activeBright,50,160)&&
  typeof v.hoverShadow==='boolean'&&hex(v.hoverBg)&&hex(v.hoverColor)&&hex(v.hoverBorder);
}
function hoverFxVars(v){
 const h=v.hoverFx;if(!h||!validHoverFx(h))return '';
 return `--wc-hfx-ms:${Math.round(h.ms)}ms;--wc-hfx-hy:${h.hoverY}px;--wc-hfx-hs:${+(h.hoverScale/100).toFixed(3)};--wc-hfx-hb:${+(h.hoverBright/100).toFixed(3)};--wc-hfx-ay:${h.activeY}px;--wc-hfx-as:${+(h.activeScale/100).toFixed(3)};--wc-hfx-ab:${+(h.activeBright/100).toFixed(3)};`+
  (h.hoverBg?`--wc-hfx-hbg:${h.hoverBg};`:'')+(h.hoverColor?`--wc-hfx-hfg:${h.hoverColor};`:'')+(h.hoverBorder?`--wc-hfx-hbd:${h.hoverBorder};`:'');
}
function hoverFxClass(v,o,live){
 const h=v.hoverFx;if(!h||!validHoverFx(h))return '';
 const sim=live?activeHoverFxSim(o):'';
 return 'wc-hfx'+(h.hoverBg?' wc-hfx-hbg':'')+(h.hoverColor?' wc-hfx-hfg':'')+(h.hoverBorder?' wc-hfx-hbd':'')+(h.hoverShadow?' wc-hfx-hsh':'')+(sim==='hover'?' wc-hfx-sim-hover':sim==='active'?' wc-hfx-sim-active':'');
}
function hoverFxUI(v,source){
 if(!source||source.locked||bench||master||partEdit||preview||source.kind==='path')return '';
 const h=v.hoverFx&&validHoverFx(v.hoverFx)?v.hoverFx:null;
 const presets=div('hfxPresets',HOVER_FX_PRESETS.map(p=>B('hfxPreset:'+p.key,'',p.name,'hfxPresetBtn','套用「'+p.name+'」悬停与按下反馈')).join(''));
 if(!h)return div('hfxCard','<div class="hfxHead"><strong>悬停与按下状态</strong><small>支持链接按钮与任意卡片</small></div>'+presets);
 const sim=activeHoverFxSim(source)||'rest';
 const simBar=div('segments hfxSim',[['rest','常态'],['hover','预览悬停'],['active','预览按下']].map(([k,t])=>B('hfxSim:'+k,'',t,sim===k?'on':'')).join(''));
 const num=(k,val,label,unit,min,max)=>`<label class="field"><span>${label}</span><input type="number" data-hfx="${k}" min="${min}" max="${max}" value="${Number(val)}" aria-label="${label} ${unit}"><em>${unit}</em></label>`;
 const cBtn=(k,val,label)=>`<button type="button" class="fxColor fxPaintButton hfxColorBtn" data-a="hfxColor:${k}" title="${label}"><span style="background:${esc(val||'transparent')}"></span>${label}</button>`;
 return div('hfxCard',
  '<div class="hfxHead"><strong>悬停与按下状态</strong>'+B('hfxClear','','清除','quiet','移除悬停与按下反馈')+'</div>'+
  simBar+presets+
  '<div class="hfxSub">悬停（Hover）</div>'+
  pair(num('hoverY',h.hoverY,'上移','px',-40,40),num('hoverScale',h.hoverScale,'缩放','%',80,125))+
  pair(num('hoverBright',h.hoverBright,'亮度','%',50,160),num('ms',h.ms,'过渡','ms',0,2000))+
  div('hfxColors',cBtn('hoverBg',h.hoverBg,'底色')+cBtn('hoverColor',h.hoverColor,'字色')+cBtn('hoverBorder',h.hoverBorder,'描边'))+
  B('hfxShadow',h.hoverShadow?'check':'square','悬停柔影抬升','menuAction hfxToggle')+
  '<div class="hfxSub">按下（Active）</div>'+
  pair(num('activeY',h.activeY,'位移','px',-40,40),num('activeScale',h.activeScale,'缩放','%',80,125))+
  num('activeBright',h.activeBright,'亮度','%',50,160)
 )
}
function hoverFxCommand(a,k,el){
 if(!doc||!['hfxSim','hfxPreset','hfxClear','hfxShadow','hfxColor'].includes(a))return false;
 const o=one();
 if(a==='hfxSim'){
  if(!o)return true;
  hoverFxSim=k==='rest'?null:{doc,id:o.id,state:k};
  render();return true;
 }
 if(a==='hfxPreset'){
  const p=HOVER_FX_PRESETS.find(x=>x.key===k);if(!o||o.locked||!p)return true;
  change(()=>write(o,'hoverFx',clone(p.data)));
  if(typeof lessonAck==='function')lessonAck('hoverFx',{id:o.id,preset:k});
  notice('已启用「'+p.name+'」· 可点「预览悬停 / 预览按下」查看效果');
  return true;
 }
 if(a==='hfxClear'){
  if(!o||o.locked)return true;
  hoverFxSim=null;change(()=>write(o,'hoverFx',null));return true;
 }
 if(a==='hfxShadow'){
  if(!o||o.locked)return true;
  const cur=resolved(o).hoverFx;if(!cur)return true;
  change(()=>write(o,'hoverFx',{...cur,hoverShadow:!cur.hoverShadow}));return true;
 }
 if(a==='hfxColor'){
  if(!o||o.locked||!['hoverBg','hoverColor','hoverBorder'].includes(k)||!globalThis.openBasePaint)return true;
  const cur=resolved(o).hoverFx;if(!cur)return true;
  const labels={hoverBg:'悬停底色',hoverColor:'悬停字色',hoverBorder:'悬停描边'};
  const initial=cur[k]||(k==='hoverColor'?'#0b5bd3':k==='hoverBorder'?'#6bb7ff':'#eaf5ff');
  globalThis.openBasePaint({
   color:initial,alphaEnabled:false,hexDigits:6,rememberRecent:true,
   title:labels[k],subject:itemName(o),clearLabel:'不覆盖此色',
   apply:({hex,clear})=>{
    const now=one();if(!now||now.id!==o.id||now.locked)return;
    const latest=resolved(now).hoverFx;if(!latest)return;
    const next=clear?'':hex.toLowerCase();
    if((latest[k]||'')===next)return;
    change(()=>write(now,'hoverFx',{...latest,[k]:next}));
   }
  });
  return true;
 }
 return false;
}
document.addEventListener('change',e=>{
 const k=e.target?.dataset?.hfx;if(!k||!doc||preview)return;
 const o=one();if(!o||o.locked)return;
 const cur=resolved(o).hoverFx;if(!cur)return;
 const n=Number(e.target.value);if(!Number.isFinite(n))return;
 const bounds={ms:[0,2000],hoverY:[-40,40],hoverScale:[80,125],hoverBright:[50,160],activeY:[-40,40],activeScale:[80,125],activeBright:[50,160]}[k];
 if(!bounds)return;
 const val=k==='ms'?Math.round(clamp(n,bounds[0],bounds[1])):round(clamp(n,bounds[0],bounds[1]));
 if(cur[k]===val)return;
 change(()=>write(o,'hoverFx',{...cur,[k]:val}));
});
const motionClass=v=>v.motion&&!v.tapMotion?'act-'+v.motion.state+'-'+v.motion.effect:'';
const opts=(k,value,list,t)=>`<label class="pick"><select aria-label="${t}" data-layer-val="${k}">${list.map(([id,name])=>`<option value="${id}" ${value===id?'selected':''}>${name}</option>`).join('')}</select>${I('chevron-down',13)}</label>`;
const fxNum=(k,v,name,min=0,max=200,unit='')=>`<label class="field"><span>${name}</span><input type="number" aria-label="${name}${unit?' '+unit:''}" min="${min}" max="${max}" value="${Number(v)}" data-layer-val="${k}">${unit?`<em>${unit}</em>`:''}</label>`;
const chip=(k,v,name)=>'<button type="button" class="fxColor fxPaintButton" data-a="fxColor:'+k+'" aria-label="'+esc(name)+'" title="'+esc(name)+'"><span style="background:'+esc(v)+'"></span>'+esc(name)+'</button>';
function newPaint(type,target=one().kind==='text'?fxTarget:'shape'){
 if(type==='contourInner')return {type,target:'shape',enabled:true,mode:'normal',alpha:44,color:'#191a19',radius:9,x:1.5,y:5};
 const int=type==='inner'&&target==='glyph';
 return {type,target,enabled:true,mode:'normal',alpha:int?42:['shadow','inner'].includes(type)?36:type==='fill'?82:100,color:['shadow','stroke','inner'].includes(type)?'#191a19':type==='glow'?'#ffd056':type==='backdrop'?'#bfe2f5':type==='linear'||type==='radial'?'#dbeafe':'#3b82f6',endColor:'#3b82f6',angle:125,radius:int?3:type==='tone'?50:type==='blur'?3:type==='backdrop'?14:18,...(type==='backdrop'?{saturate:145}:{}),x:int?1.5:0,y:int?2.5:['inner','shadow'].includes(type)?7:0,spread:0,width:2,pattern:'solid',place:'inside',join:'round',cap:'round'}
}


// A one-off material sample is not a library item or a linked instance.
let materialClipboard=null;
const materialKinds=new Set(['rect','circle','frame']);
const materialFields=['color','edge','stroke','shadow','dx','dy','blur','ink','paints'];
function materialObject(o=one()){
 return o&&sel.length===1&&materialKinds.has(o.kind)&&!o.locked&&!resolved(o).hidden&&
  !bench&&!master&&!partEdit&&!preview&&!compare&&!editing&&!separateBoards()&&!desktopRoot(o)&&!drafts.size?o:null
}
function materialSnapshot(v){
 return {color:v.color,edge:v.edge||'#161616',stroke:v.stroke||0,shadow:!!v.shadow,dx:v.dx||0,dy:v.dy??8,blur:v.blur??22,ink:v.ink||'#000000',paints:clone(paintList(v))}
}
function canPasteMaterial(o=one()){
 return !!(materialObject(o)&&!o.part&&!o.style&&!o.own&&!o.local&&materialClipboard?.project===doc.id&&materialClipboard.source!==o.id)
}
function materialMenuItems(o){
 if(!materialObject(o))return '';
 return '<hr>'+menu('copyMaterial','copy','复制填充与效果')+
  (canPasteMaterial(o)?menu('pasteMaterial','files','粘贴为独立外观',scope==='all'?'共用 · 保留各屏单独值':'仅'+deviceNames[dev]):'')
}
function copyMaterial(){
 const o=materialObject();if(!o)return;
 materialClipboard={project:doc.id,source:o.id,look:materialSnapshot(inspected(o))};
 notice('已复制填充与效果；不会复制对象或建立关联。')
}
function pasteMaterial(){
 const o=one();if(!canPasteMaterial(o))return;
 const look=materialClipboard.look,old=materialSnapshot(scope==='all'?rawResolved({...o,variants:{}},dev):inspected(o));
 if(sameField(look,old))return notice('该范围的填充与效果已相同');
 // Shared paste changes the baseline, not explicit per-device decisions.
 const preserve=scope==='all'?Object.entries(o.variants||{}).map(([dev,entry])=>[dev,Object.fromEntries(materialFields.filter(k=>Object.hasOwn(entry,k)).map(k=>[k,clone(entry[k])]))]):[];
 gradientSession=gradientDraft=null;fxIndex=0;
 change(()=>{
  for(const k of materialFields)write(o,k,clone(look[k]));
  for(const [d,fields] of preserve)Object.assign(o.variants[d],fields)
 });
 notice(scope==='all'?'已应用独立外观；各屏单独值已保留。':'已应用独立外观 · 仅'+deviceNames[dev])
}

let paintClipboard=null;
const paintKinds=new Set(['frame','rect','circle','text']);
function paintCopySource(){
 const o=one();if(!o||!paintKinds.has(o.kind)||o.locked||resolved(o).hidden||sel.length!==1||preview||!appearanceTaskActive(o))return null;
 const layer=paintList(inspected(o))[fxIndex];
 if(!layer)return null;
 return {o,layer}
}
function pastePaintTarget(){
 const o=one();
 if(!paintClipboard||!o||!paintKinds.has(o.kind)||o.locked||resolved(o).hidden||sel.length!==1||preview||!appearanceTaskActive(o)||bench||master||partEdit)return null;
 return !glyphStrokeMark(paintClipboard)&&paintClipboard.target===(o.kind==='text'?fxTarget:'shape')?o:null
}
function copyPaintLayer(){
 const p=paintCopySource();if(!p)return;
 paintClipboard=clone(p.layer);notice('已复制'+fxNames[p.layer.type]+'外观层')
}
function pastePaintLayer(){
 const o=pastePaintTarget();if(!o)return;
 const add=l=>[clone(paintClipboard),...clone(l||[])];
 let shared=null,overrides=[];
 if(scope==='all'){
  shared=add(paintList(rawResolved({...o,variants:{}},0)));
  overrides=Object.entries(o.variants||{}).filter(([,v])=>Object.hasOwn(v,'paints')).map(([d,v])=>[d,add(v.paints)]);
 }
 gradientSession=gradientDraft=null;fxIndex=0;
 change(()=>{
  if(shared){
   write(o,'paints',shared);
   for(const [d,l] of overrides)o.variants[d].paints=l
  }else write(o,'paints',add(paintList(inspected(o))))
 })
}
function fxEdit(fn){
 const o=one();if(!o||resolved(o).hidden||o.locked||sel.length!==1)return;
 const before=paintList(inspected(o)),list=clone(before);
 fn(list,list[fxIndex]);if(JSON.stringify(before)!==JSON.stringify(list)){change(()=>write(o,'paints',list));if(!master)lessonAck('appearance',{id:o.id,dev})}
}
function paintPicker(el){
 const text=one().kind==='text',vector=one().kind==='path',open=openNativePath(one());
 const contour=canAddContourInset();
 const allowed=Object.entries(fxNames).filter(([t])=>(t!=='contourInner'||contour)&&!(t==='inner'&&vector)&&!(t==='backdrop'&&(vector||text&&fxTarget==='glyph'))&&!(open&&['fill','linear','radial'].includes(t))&&!(vector&&!one().pathData&&['linear','radial'].includes(t)));
 popup(el,'<h4>添加到'+(text?fxTarget==='glyph'?'字形':'文字框':vector?'路径':'对象')+'</h4>'+
 (pastePaintTarget()?menu('pastePaint','files','叠加'+fxNames[paintClipboard.type],scope==='all'?'所有屏幕':'仅'+deviceNames[dev])+'<hr>':'')+allowed.map(([k,s])=>menu('addFx:'+k,k==='stroke'?'square':k==='fill'?'circle':'blend',s)).join('')+contourStrokeAddItem(),true,'paint')
}

let fxSubject;
function currentEffect(v){
 const ordinaryText=v.kind==='text'&&!bench&&!master&&!partEdit;
 const list=paintList(v),identity=(ordinaryText?railAppearanceKey():railAppearanceShown)||[v.id,dev,master].join('.');
 if(identity!==fxSubject){
  fxSubject=identity;fxIndex=list.length?0:-1;
  fxTarget=v.kind==='text'?(ordinaryText?'glyph':list[0]?.target||'glyph'):'shape'
 }
 if(v.kind==='text'){
  if(list[fxIndex]?.target!==fxTarget)fxIndex=list.findIndex(l=>l.target===fxTarget)
 }else{
  fxTarget='shape';if(!list[fxIndex])fxIndex=list.length?0:-1
 }
 return list[fxIndex]
}

let gradientSession=null,gradientDraft=null,gradientActiveStop='start';
function activeGradientStop(l){
 const stops=gradientValues(l),cur=gradientSession?.stop??gradientActiveStop;
 return stops.some(s=>s.key===cur)?cur:'start';
}
function setActiveGradientStop(key){
 gradientActiveStop=key;
 if(gradientSession)gradientSession.stop=key;
}
function gradientSubject(){
 const o=one();
 if(!o||resolved(o).hidden||o.locked||sel.length!==1||preview||!appearanceTaskActive(o))return null;
 const list=paintList(inspected(o)),layer=list[fxIndex];
 if(!layer||!['linear','radial'].includes(layer.type)||o.kind==='path'&&!o.pathData||!layer.enabled||o.kind==='text'&&layer.target!==fxTarget)return null;
 const key=JSON.stringify([doc.id,pg().id,o.id,dev,scope,master,fxIndex,layer.type]);
 return {o,list,layer,index:fxIndex,key}
}
function syncGradient(){
 if(!gradientSession)return;
 const t=gradientSubject();
 if(t?.key!==gradientSession.key){gradientSession=null;gradientDraft=null}
}
function openGradient(reset=false){
 const g=gradientSubject();if(!g)return;
 if(!reset&&gradientSession?.key===g.key){gradientSession=null;gradientDraft=null;return}
 gradientSession={key:g.key,stop:activeGradientStop(g.layer)};gradientDraft=null
}
function gradientCurrent(){
 const g=gradientSubject();return g&&gradientSession?.key===g.key?g:null
}
function gradientValues(l){
 return [{key:'start',at:stopStartAt(l),color:l.color,alpha:stopAlphaVal(l.startAlpha)},...paintStops(l).map((s,i)=>({...s,alpha:stopAlphaVal(s.alpha),key:String(i)})),{key:'end',at:stopEndAt(l),color:l.endColor,alpha:stopAlphaVal(l.endAlpha)}]
}
function gradientColorAt(l,pct){
 const series=gradientValues(l).sort((a,b)=>a.at-b.at);
 if(pct<=series[0].at)return {color:series[0].color,alpha:series[0].alpha};
 const last=series[series.length-1];
 if(pct>=last.at)return {color:last.color,alpha:last.alpha};
 for(let i=1;i<series.length;i++){
  const a=series[i-1],b=series[i];
  if(pct<=b.at){
   const t=b.at===a.at?0:(pct-a.at)/(b.at-a.at);
   const hex='#'+[1,3,5].map(idx=>Math.round(parseInt(a.color.slice(idx,idx+2),16)*(1-t)+parseInt(b.color.slice(idx,idx+2),16)*t).toString(16).padStart(2,'0')).join('');
   return {color:hex,alpha:round(a.alpha*(1-t)+b.alpha*t)};
  }
 }
 return {color:series[0].color,alpha:series[0].alpha};
}
function gradientAddAt(l,pct){
 l.stops??=[];
 if(l.stops.length>=8)return false;
 const at=clamp(round(pct),1,99),sample=gradientColorAt(l,at);
 const stop={at,color:sample.color};
 if(sample.alpha<100)stop.alpha=sample.alpha;
 setActiveGradientStop(String(l.stops.length));
 l.stops.push(stop);
 return true;
}
function gradientRemoveStop(l,key){
 const list=l.stops||[];
 if(!list.length)return false;
 if(key==='start'){
  let best=0;for(let i=1;i<list.length;i++)if(list[i].at<list[best].at)best=i;
  const s=list.splice(best,1)[0];
  l.color=s.color;if(s.alpha!=null&&s.alpha<100)l.startAlpha=s.alpha;else delete l.startAlpha;
  if(s.at>0)l.startAt=clamp(round(s.at),0,99);else delete l.startAt;
  if(!list.length)delete l.stops;setActiveGradientStop('start');return true;
 }
 if(key==='end'){
  let best=0;for(let i=1;i<list.length;i++)if(list[i].at>list[best].at)best=i;
  const s=list.splice(best,1)[0];
  l.endColor=s.color;if(s.alpha!=null&&s.alpha<100)l.endAlpha=s.alpha;else delete l.endAlpha;
  if(s.at<100)l.endAt=clamp(round(s.at),1,100);else delete l.endAt;
  if(!list.length)delete l.stops;setActiveGradientStop('end');return true;
 }
 const idx=+key;
 if(!Number.isInteger(idx)||!list[idx])return false;
 list.splice(idx,1);if(!list.length)delete l.stops;
 setActiveGradientStop('start');return true;
}
function gradientReverse(l){
 const c=l.color,ec=l.endColor,sa=l.startAlpha,ea=l.endAlpha,sat=stopStartAt(l),eat=stopEndAt(l);
 l.color=ec;l.endColor=c;
 if(ea!=null&&ea<100)l.startAlpha=ea;else delete l.startAlpha;
 if(sa!=null&&sa<100)l.endAlpha=sa;else delete l.endAlpha;
 const nSat=clamp(round(100-eat),0,99),nEat=clamp(round(100-sat),1,100);
 if(nSat>0)l.startAt=nSat;else delete l.startAt;
 if(nEat<100)l.endAt=nEat;else delete l.endAt;
 if(Array.isArray(l.stops)&&l.stops.length){
  l.stops=l.stops.map(s=>({...s,at:clamp(round(100-s.at),1,99)})).reverse();
 }
}
function gradientMark(l){
 const stops=gradientValues(l),activeKey=activeGradientStop(l),current=stops.find(s=>s.key===activeKey)||stops[0],canDel=stops.length>2;
 const stripBg=paintColor({...l,type:'linear',gradStyle:gradStyleOf(l)==='reflected'?'reflected':'linear',angle:90});
 const strip='<div class="gradientRail" data-grad-rail="1" title="点击色条加色标 · 左右拖动调位置 · 向下拖出删除 · 双击换色" style="--color-strip:'+esc(stripBg)+'">'+stops.map(s=>'<button type="button" data-a="gradientStop:'+s.key+'" data-grad-rail-stop="'+s.key+'" style="--at:'+s.at+'%;--dot:'+esc(stopColorCss(s.color,s.alpha))+'" title="'+s.at+'% · 左右拖动调位置'+(canDel?' · 向下拖出或按 Del 删除':'')+' · 双击换色" aria-label="渐变色标 '+s.at+'%" aria-pressed="'+(s.key===current.key)+'"></button>').join('')+'</div>';
 const delBtn=ico('gradientRemove','trash-2',canDel?'删除当前色标（或向下拖出色条 / 按 Del）':'至少保留 2 个色标','gradDelBtn',canDel?'':'disabled');
 const stopRow=div('gradStopRow',
  `<button type="button" class="gradSwatchBtn" data-a="fxColor:gradColor" title="点击修改当前色标颜色与透明度" aria-label="色标颜色"><span style="background:${esc(stopColorCss(current.color,current.alpha))}"></span></button>`+
  fxNum('gradAt',current.at,'位置',current.key==='start'?0:1,current.key==='end'?100:99,'%')+
  fxNum('gradAlpha',current.alpha,'透明',0,100,'%')+
  delBtn);
 return strip+stopRow
}
function editGradient(operation){
 const g=gradientSubject();if(!g)return;
 const l=editableGradient(g.layer),old=JSON.stringify(l);operation(l);
 if(JSON.stringify(l)===old)return;
 const list=clone(g.list);list[g.index]=l;change(()=>write(g.o,'paints',list))
}
function gradientAdd(l){
 l.stops??=[];
 if(l.stops.length>=8)return;
 const series=gradientValues(l).sort((a,b)=>a.at-b.at);
 let best=1;for(let n=2;n<series.length;n++)if(series[n].at-series[n-1].at>series[best].at-series[best-1].at)best=n;
 const a=series[best-1],b=series[best],at=Math.round((a.at+b.at)/2);
 gradientAddAt(l,at)
}
function gradientSet(l,k,value){
 const active=activeGradientStop(l);
 if(k==='gradColor'){
  if(!/^#[0-9a-f]{6}$/i.test(value))return;
  if(active==='start')l.color=value;else if(active==='end')l.endColor=value;else if(l.stops?.[active])l.stops[active].color=value;
 }
 if(k==='gradAt'&&Number.isFinite(value)){
  if(active==='start'){const at=clamp(round(value),0,99);if(at===0)delete l.startAt;else l.startAt=at}
  else if(active==='end'){const at=clamp(round(value),1,100);if(at===100)delete l.endAt;else l.endAt=at}
  else if(l.stops?.[active])l.stops[active].at=clamp(round(value),1,99);
 }
 if(k==='gradAlpha'&&Number.isFinite(value)){
  const a=clamp(round(value),0,100);
  if(active==='start'){if(a>=100)delete l.startAlpha;else l.startAlpha=a}
  else if(active==='end'){if(a>=100)delete l.endAlpha;else l.endAlpha=a}
  else if(l.stops?.[active]){if(a>=100)delete l.stops[active].alpha;else l.stops[active].alpha=a}
 }
 if(radialPosKey(l,k)&&Number.isFinite(value)){const v=clamp(round(value),0,100);if(v===50)delete l[k];else l[k]=v}
 if(radialSizeKey(l,k)&&Number.isFinite(value))l[k]=clamp(round(value),10,200)
}
function gradientGeometry(w,h,angle){
 const a=angle*Math.PI/180,x=Math.sin(a),y=-Math.cos(a);
 return {x,y,half:(Math.abs(x)*w+Math.abs(y)*h)/2,w,h}
}
function gradientPoint(g,at){
 return [g.w/2+(at/50-1)*g.half*g.x,g.h/2+(at/50-1)*g.half*g.y].map(round)
}
function gradientAxis(v){
 const g=gradientCurrent();if(!g||!['linear','radial'].includes(g.layer.type)||g.o.id!==v.id||v.w<12||v.h<5)return '';
 const l=validGradientDraft(g)?.layer||g.layer,b=projectedPathPaintBounds(v);
 if(g.layer.type==='radial'){
  const [cx,cy]=radialCenter(l),[rrx,rry]=radialSize(l),px=round(b.x+b.w*cx/100),py=round(b.y+b.h*cy/100);
  const rx=round(Math.max(8,b.w*(rrx??50)/200)),ry=round(Math.max(8,b.h*(rry??50)/200));
  const handle='<button type="button" data-grad-handle="center" style="left:'+px+'px;top:'+py+'px;--dot:'+esc(stopColorCss(l.color,l.startAlpha))+'" aria-label="径向渐变中心点 · 拖动或方向键调整（'+cx+'%, '+cy+'%）" class="gradCurrent"></button>';
  return '<div class="gradientAxis"><svg viewBox="0 0 '+v.w+' '+v.h+'" preserveAspectRatio="none" aria-hidden="true"><ellipse class="gradRadialGuide" cx="'+px+'" cy="'+py+'" rx="'+rx+'" ry="'+ry+'"/></svg>'+handle+'</div>'
 }
 const d=gradientGeometry(b.w,b.h,l.angle);
 const point=at=>{const [x,y]=gradientPoint(d,at);return [round(x+b.x),round(y+b.y)]};
 const [x1,y1]=point(0),[x2,y2]=point(100);
 const handles=gradientValues(l).map(s=>{
  const [x,y]=point(s.at),m=s.key==='start'?'start':s.key==='end'?'end':s.key;
  return '<button type="button" data-grad-handle="'+m+'" style="left:'+x+'px;top:'+y+'px;--dot:'+esc(s.color)+'" aria-label="'+(m==='start'?'渐变起点 · 拖动调整方向':m==='end'?'渐变终点 · 拖动调整方向':'移动渐变色标 '+s.at+'%')+'"'+(s.key===gradientSession.stop?' class="gradCurrent"':'')+'></button>'
 }).join('');
 return '<div class="gradientAxis"><svg viewBox="0 0 '+v.w+' '+v.h+'" preserveAspectRatio="none" aria-hidden="true"><line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/></svg>'+handles+'</div>'
}
function validGradientDraft(g){
 return g&&gradientDraft&&gradientDraft.key===g.key&&gradientDraft.owner===doc&&gradientDraft?.rev===rev&&gradientDraft?.session===gradientSession&&gradientDraft?.stamp===JSON.stringify(g.list)?gradientDraft:null
}
function gradientRender(v,d,live){
 if(!live||d!==dev||!gradientDraft)return v;
 const g=gradientCurrent(),s=g&&g.o.id===v.id&&validGradientDraft(g);if(!s)return v;
 const verified=paintList(v);
 // An overridden instance may show different styling while editing a shared original.
 if(JSON.stringify(verified)!==s.stamp)return v;
 return {...v,paints:verified.map((p,i)=>i===g.index?s.layer:p)}
}
function gradientTransform(l,which,m,x,y){
 if(which==='center'){
  const cx=clamp(round(x*100/(m.w||1)),0,100),cy=clamp(round(y*100/(m.h||1)),0,100);
  if(cx===50)delete l.cx;else l.cx=cx;
  if(cy===50)delete l.cy;else l.cy=cy;
  return
 }
 if(which==='start'||which==='end'){
  x-=m.w/2;y-=m.h/2;
  if(Math.hypot(x,y)<2)return;
  const a=Math.atan2(x,-y)*180/Math.PI;
  l.angle=round(((which==='start'?a+180:a)+360)%360);if(l.angle===360)l.angle=0
 }else if(l.stops?.[which]&&m.half>0){
  const along=(x-m.w/2)*m.x+(y-m.h/2)*m.y;l.stops[which].at=clamp(round(50+50*along/m.half),1,99)
 }
}
function gradientPointer(e,handle){
 const g=gradientCurrent();if(!g)return;
 const r=resolved(g.o),matrix=handle.closest('.gradientAxis')?.querySelector('svg')?.getScreenCTM();
 if(!matrix)return;
 const local=matrix.inverse(),b=projectedPathPaintBounds(r),m=gradientGeometry(b.w,b.h,g.layer.angle),which=handle.dataset.gradHandle;
 const owner={key:g.key,owner:doc,stamp:JSON.stringify(g.list),rev,session:gradientSession,layer:editableGradient(g.layer)};
 gradientDraft=owner;if(which!=='center')gradientSession.stop=which;e.preventDefault();handle.focus({preventScroll:true});
 gesture(e,(dx,dy,ev)=>{
  if(!validGradientDraft(gradientCurrent()))return;
  const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(local);
  gradientTransform(owner.layer,which,m,p.x-b.x,p.y-b.y);paint()
 },(m,cancel)=>{
  const live=gradientCurrent(),valid=validGradientDraft(live)&&gradientDraft===owner;
  if(gradientDraft===owner)gradientDraft=null;
  if(valid&&m&&!cancel&&JSON.stringify(editableGradient(live.layer))!==JSON.stringify(owner.layer)){
   const list=clone(live.list);list[live.index]=owner.layer;change(()=>write(live.o,'paints',list))
  }else if(valid){render()}
  if(gradientCurrent())$('[data-grad-handle="'+which+'"]')?.focus({preventScroll:true})
 })
}
function gradientKey(e,handle){
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','Enter',' '].includes(e.key))return false;
 e.preventDefault();
 if(e.key==='Escape'){gradientSession=null;gradientDraft=null;render();$('[data-a=gradientCanvas]')?.focus();return true}
 const g=gradientCurrent(),k=handle.dataset.gradHandle;if(!g)return true;
 if(k!=='center')gradientSession.stop=k;
 const sign=['ArrowDown','ArrowLeft'].includes(e.key)?-1:1,step=e.shiftKey?10:1,n=sign*step;
 if(e.key==='Enter'||e.key===' ')render();
 else editGradient(l=>{
  if(k==='center'){
   const [cx,cy]=radialCenter(l);
   const rx=clamp(round(cx+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0)),0,100);
   const ry=clamp(round(cy+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)),0,100);
   if(rx===50)delete l.cx;else l.cx=rx;
   if(ry===50)delete l.cy;else l.cy=ry;
  }else if(k==='start'||k==='end')l.angle=(l.angle+n+360)%360;
  else if(l.stops?.[k])l.stops[k].at=clamp(round(l.stops[k].at+n),1,99)
 });
 $('[data-grad-handle="'+k+'"]')?.focus({preventScroll:true});return true
}

function appearInstancePaintScope(v){
 const o=one();
 if(!o||o.id!==v.id||sel.length!==1||bench||master||partEdit||preview||separateBoards()||o.locked||v.hidden||desktopRoot(o)||!identityOf(o))return '';
 return scope==='all'?'本处 · 所有屏幕':scope==='device'&&deviceNames[dev]?'本处 · 仅'+deviceNames[dev]:''
}

function legacyGlyphEffects(v){
 const stroke=Number(v.stroke)>0;
 if(!stroke&&!v.shadow)return '';
 const owner=esc(JSON.stringify([doc.id,pg().id,v.id,dev,scope,'legacy-glyph']));
 const retained=(stroke?pair(color('edge',v.edge||'#151515','字形描边'),field('stroke',v.stroke,'字形描边','px')):'')+(v.shadow?effects(v):'');
 return '<details class="proBasic proLegacyText" data-appearance-subject="'+owner+'"><summary>'+I('chevron-right',14)+'原有基础效果</summary>'+div('proBasicContent',retained)+'</details>'
}
function fxEditor(v,commonBase=false){
 const list=paintList(v),glyph=v.kind==='text',vector=v.kind==='path',l=currentEffect(v);
 const nav=glyph?div('segments fxTarget',['glyph','box'].map((k,i)=>B('fxTarget:'+k,i?'square':'type',i?'文字框':'字形',fxTarget===k?'on':'')).join('')):'';
 const fxRowLabel=r=>['linear','radial'].includes(r.type)?({linear:'线性渐变',radial:'径向渐变',conic:'角度渐变',reflected:'对称渐变',diamond:'菱形渐变'}[gradStyleOf(r)]||fxNames[r.type]):fxNames[r.type];
 const rows=list.map((r,i)=>`<div class="fxRow ${i===fxIndex?'current':''}">${ico('toggleLayer:'+i,r.enabled?'eye':'eye-off',r.enabled?'停用':'启用')}<button data-a="fxPick:${i}"><span class="fxSample" style="background:${esc(paintColor(r))}"></span>${fxRowLabel(r)}<small>${glyph?['tone','blur','backdrop'].includes(r.type)?'整体':r.target==='glyph'?'字形':'框':''}</small></button>${ico('removeFx:'+i,'x','移除')}</div>`).join('');
 const instanceScope=appearInstancePaintScope(v);
 const stack=group('外观层'+(instanceScope?label(instanceScope,'fxInstanceScope'):''),nav+(rows?div('fxStackRows',rows):'')+div('fxAdd',B('addPaint','plus','添加外观层')+(l&&list.length>1?B('fxUp','','↑','','上移',movePaintIndex(list,fxIndex,-1)>=0?'':'disabled')+B('fxDown','','↓','','下移',movePaintIndex(list,fxIndex,1)>=0?'':'disabled'):'')),list.length?label(list.length+' 层','count'):'','fxStackBlock'+(instanceScope?' hasInstancePaintScope':''));
 let inner='';
 if(l){
  const t=l.type,g=glyph&&l.target==='glyph',filter=t==='blur'||t==='tone'||t==='backdrop',isGrad=['linear','radial'].includes(t)&&!(vector&&!v.pathData);
  if(filter)inner=t==='backdrop'?pair(fxNum('radius',l.radius,'模糊',0,60,'px'),fxNum('saturate',Number.isFinite(l.saturate)?l.saturate:100,'饱和',50,250,'%')):fxNum('radius',l.radius,t==='blur'?'模糊':'饱和',0,t==='blur'?40:300,t==='blur'?'px':'%');
  else{
   inner=pair(chip('color',l.color,'颜色'),fxNum('alpha',l.alpha,'不透明',0,100,'%'));
   const gStyle=isGrad?gradStyleOf(l):t,gMethod=gradMethodOf(l);
   const hasAngle=['linear','reflected','conic'].includes(gStyle),hasCenter=['radial','conic','diamond'].includes(gStyle),hasRadii=gStyle==='radial';
   const [rcx,rcy]=hasCenter?radialCenter(l):[50,50],[rrx,rry]=hasRadii?radialSize(l):[null,null];
   if(isGrad){
    const modeRow=pair(opts('gradStyle',gStyle,GRAD_STYLES,'渐变样式'),opts('gradMethod',gMethod,GRAD_METHODS,'渐变过渡方法'));
    inner=modeRow+gradientMark(l)+pair(fxNum('alpha',l.alpha,'层透明',0,100,'%'),hasAngle?fxNum('angle',l.angle,'角度',-360,360,'°'):'')+
     (hasCenter?pair(fxNum('cx',rcx,'中心 X',0,100,'%'),fxNum('cy',rcy,'中心 Y',0,100,'%')):'')+
     (hasRadii?pair(fxNum('rx',rrx??100,'半径 X',10,200,'%'),fxNum('ry',rry??100,'半径 Y',10,200,'%')):'');
   }else if(['linear','radial'].includes(t)){
    inner+=pair(chip('endColor',l.endColor,'终点'),t==='linear'?fxNum('angle',l.angle,'角度',-360,360,'°'):'')+
     (t==='radial'?pair(fxNum('cx',rcx,'中心 X',0,100,'%'),fxNum('cy',rcy,'中心 Y',0,100,'%')):'');
   }
   if(t==='stroke'){
    inner+=pair(fxNum('width',l.width,'粗细',.5,80,'px'),g?glyphStrokeControl(v,l):opts('pattern',l.pattern,[['solid','实线'],['dashed','虚线'],['dotted','点线'],...vector?[]:[['double','双线']]],'线型'));
    if(!g)inner+=vector?pair(opts('join',l.join,[['round','圆角'],['bevel','斜角'],['miter','尖角']],'连接'),opts('cap',l.cap,[['butt','平头'],['round','圆头'],['square','方头']],'端点')):opts('place',l.place,[['inside','向内描边'],['center','居中描边'],['outer','向外描边']],'边框位置')
   }
   if(['glow','shadow','inner','contourInner'].includes(t))inner+=pair(fxNum('x',l.x,'水平',-240,240,'px'),fxNum('y',l.y,'垂直',-240,240,'px'))+pair(fxNum('radius',l.radius,'模糊',0,200,'px'),g||vector||t==='contourInner'?'':fxNum('spread',l.spread,'扩展',-100,100,'px'));
   if(!(vector&&['glow','shadow'].includes(t)))inner+=opts('mode',l.mode,blends,'混合方式');
  }
  const gradTools=isGrad?
   ico('gradientAdd','plus','在渐变条中间添加色标','',paintStops(l).length>=8?'disabled':'')+
   ico('gradientReverse','move-horizontal','反向翻转渐变色标')+
   (l.enabled&&['linear','radial','reflected'].includes(gradStyleOf(l))?ico('gradientCanvas','sliders-horizontal',gradientCurrent()?'结束画布方向调整':'在画布拖动渐变方向',gradientCurrent()?'on':''):''):'';
  const fxTitle=isGrad?({linear:'线性渐变',radial:'径向渐变',conic:'角度渐变',reflected:'对称渐变',diamond:'菱形渐变'}[gradStyleOf(l)]||fxNames[t]):fxNames[t];
  inner=group(fxTitle,inner,div('fxHeadActs',gradTools+ico('fxLayerMenu','ellipsis','此外观层的操作')),'fxActiveBlock'+(['stroke','shadow'].includes(t)?' compactProEffect':''));
 }
 const blend=group('对象混合方式',pick('blend',v.blend||'normal',blends,'对象混合方式'));
 const basics=textLayerWorkflow(v)&&fxTarget==='glyph'?legacyGlyphEffects(v):commonBase?'':'<details class="proBasic" data-appearance-subject="'+esc(JSON.stringify([doc.id,pg().id,v.id,dev,scope,master,partEdit?.key||'']))+'"><summary>'+I('chevron-right',14)+'基础外观</summary>'+div('proBasicContent',
   pair(glyph&&fxTarget==='box'?color('bg',v.bg,'文字框底色'):openNativePath(v)?label('开放路径 · 无填充','dim'):v.kind==='image'?field('r',v.r,'圆角'):color('color',v.color,glyph?'文字颜色':'填充'),field('opacity',v.opacity,'不透明度','%'))+(glyph&&fxTarget==='box'?pair(field('r',v.r,'框圆角','px'),v.bg?B('noBg','','移除底色','subaction'):''):['text','rect','circle','image','frame'].includes(v.kind)?inkControls(v,true):''))+'</details>';
 return stack+contourStrokeControls(v)+inner+blend+maskUI(v)+basics
}
// One optional authored press tint, separate from motion, link and base paint.
const nativePressKind=o=>o?.kind==='frame'||o?.kind==='rect';
const validNativePressHex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
function plainNativePress(v){
 return nativePressKind(v)&&!v.hidden&&!v.hitOwner&&v.opacity>0&&!v.clipPathRef&&(!v.mask||v.mask==='none')&&
  (validNativePressHex(v.color)||v.color==='transparent')&&!paintList(v).some(l=>l.enabled&&l.alpha>0&&['fill','linear','radial'].includes(l.type))
}
const validNativePressLink=v=>Number.isInteger(v?.link)&&!!doc.pages[v.link];
const nativePressCSS=':is(.previewSite > .object[data-jump],main.web > a.object)[data-wc-native-press-fill]:active{background-color:var(--wc-native-press-fill)!important}';
document.head.insertAdjacentHTML('beforeend','<style>'+nativePressCSS+'</style>');
function nativePressHosts(p){
 const hosts=new WeakSet();
 if(separateBoards(p))return hosts;
 const add=o=>{
  if(!nativePressKind(o))return;
  hosts.add(o);
  for(const [d,q] of Object.entries(o.variants||{}))if(/^[0-3]$/.test(d)&&q&&typeof q==='object'&&!Array.isArray(q))hosts.add(q)
 };
 for(const page of p.pages)for(const o of Array.isArray(page.layers)?page.layers:[])add(o);
 for(const [key,part] of Object.entries(p.parts||{})){
  if(part?.root!==key||!Array.isArray(part.tree))continue;
  for(const o of part.tree){
   add(o);
   const data=p.parts?.[o?.part];
   if(nativePressKind(o)&&data?.root===key&&data?.source&&typeof data.source==='object'&&!Array.isArray(data.source))hosts.add(data.source)
  }
 }
 return hosts
}
function masterPressMember(o){
 const c=partEdit?.context,root=partEdit?.key;
 if(!c||partEdit.geometry||!root||!nativePressKind(o))return null;
 const m=c.doc.parts?.[root]?.tree?.find(n=>n.id===o.id&&n.kind===o.kind),data=c.doc.parts?.[m?.part];
 return data?.root===root&&data.source?data:null
}
function nativePressControlJob(o,v){
 if(!o||o.locked||sel.length!==1||preview||master||compare||editing||separateBoards()||partEdit?.geometry||bench&&!partEdit||
    !nativePressKind(o)||!validNativePressLink(v))return null;
 if(!plainNativePress(v))return {readOnly:'仅基础填色支持按下变色；多层填色或蒙版保持原样。'};
 const masterData=masterPressMember(o);
 if(partEdit&&!masterData)return null;
 if(o.part&&!partEdit)return {readOnly:'从部件原版编辑按下时的填充。',color:v.nativePressFill};
 const scoped=!partEdit&&scope==='device',slot=scoped?dev:null;
 const old=masterData?(partEdit.pressColors?.has(o.id)?partEdit.pressColors.get(o.id):masterData.source.nativePressFill):scoped?o.variants?.[dev]?.nativePressFill:o.nativePressFill;
 const zone=masterData?'关联原版':scoped?'仅'+deviceNames[dev]:'所有屏幕';
 return {old,slot,zone,masterData,part:partEdit}
}
function nativePressControls(v,o){
 const j=nativePressControlJob(o,v);if(!j)return '';
 if(j.readOnly)return '<small class="hint">'+esc(j.readOnly)+(validNativePressHex(j.color)?' · '+esc(j.color):'')+'</small>';
 const existing=validNativePressHex(j.old),value=existing?j.old:j.slot!==null&&validNativePressHex(o.nativePressFill)?'沿用 '+o.nativePressFill:'未设置';
 return '<div class="motionField"><small>按下时填充 · '+esc(j.zone)+'</small>'+
 B('nativePressPick','','<span class="swatch" style="background:'+esc(existing?j.old:'transparent')+'"></span> '+esc(value),'outline','按下时填充 · '+j.zone)+'</div>'
}
let nativePressDraft=null;
function nativePressCommand(a){
 if(a!=='nativePressPick')return false;
 const o=one(),v=o&&resolved(o),j=nativePressControlJob(o,v);
 if(!j||j.readOnly||!globalThis.openBasePaint)return true;
 const d=doc,p=pg(),screen=dev,range=scope,version=rev,session=j.part;
 const active=()=>doc===d&&pg()===p&&dev===screen&&scope===range&&rev===version&&partEdit===session&&one()===o&&!preview;
 const initial=j.old||((j.slot!==null&&o.nativePressFill)||v.nativePressFill)|| (validNativePressHex(v.color)?v.color:'#c6dae8');
 const job={id:o.id,active,hex:initial};
 const release=()=>{if(nativePressDraft!==job)return;nativePressDraft=null;if(active())paint()};
 globalThis.openBasePaint({color:initial,alphaEnabled:false,hexDigits:6,rememberRecent:false,
  title:'按下时填充 · '+j.zone,subject:itemName(o),placementSession:materialPickerSession(),
  clearLabel:j.slot===null?'不设置按下色':'沿用所有屏幕',
  focusTarget:()=>doc===d&&pg()===p&&dev===screen&&scope===range&&partEdit===session&&one()===o?$('[data-a="nativePressPick"]'):null,
  preview:({hex})=>{if(!active()||!validNativePressHex(hex))return;nativePressDraft=job;job.hex=hex;paint()},
  cancel:release,
  apply:({hex,clear})=>{
   const current=active()&&nativePressControlJob(o,resolved(o));release();
   if(!current||current.readOnly||(!clear&&!validNativePressHex(hex)))return;
   const value=clear?undefined:hex.toLowerCase();if(value===j.old)return;
   if(session){
    const map=session.pressColors??=new Map(),base=j.masterData.source.nativePressFill;
    if(value===base)map.delete(o.id);else map.set(o.id,value);
    render();return
   }
   change(()=>{
    if(j.slot===null){if(value===undefined)delete o.nativePressFill;else o.nativePressFill=value;return}
    if(value!==undefined){((o.variants??={})[j.slot]??={}).nativePressFill=value;return}
    const q=o.variants?.[j.slot];if(!q)return;
    delete q.nativePressFill;if(!Object.keys(q).length)delete o.variants[j.slot];
    if(!Object.keys(o.variants).length)delete o.variants
   })
  }});
 return true
}
function commitMasterPress(key,colors){
 const tree=doc.parts?.[key]?.tree;
 for(const [id,value] of colors){
  const m=tree?.find(n=>n.id===id),data=doc.parts?.[m?.part];
  if(!nativePressKind(m)||data?.root!==key||!data.source||value!==undefined&&!validNativePressHex(value))throw Error('原版链接图层已经变化');
  if(value===undefined)delete data.source.nativePressFill;else data.source.nativePressFill=value
 }
}
const motionLabel=(t,input)=>div('motionField','<small>'+t+'</small>'+input);
const nativePageLinkButton=v=>B('link','link-2',v.link==null?'链接到页面':esc(doc.pages[v.link]?.name),'outline');
function motionUI(v,linkInObject=false,inTab=false){
 const m=v.motion,tap=v.tapMotion,source=one(),toggle=visitorVisibilityUI(v,source,linkInObject),permitted=tapEditing(source)&&tapSourceSafe(source,v);
 const choices=[['hover','悬停'],['pressed','按下'],['focus','键盘聚焦'],...(permitted||tap?[['click','点按后带动一层']]:[])];
 let control='';
 if(toggle)control=toggle;
 else if(tap){
  const targets=permitted?tapChoices(source):[],has=targets.some(([k])=>k===tap.target);
  control=motionLabel('触发方式',pick('state','click',choices,'触发'))+(permitted?
    motionLabel('带动图层',pick('tapTarget',has?tap.target:'',[['','选择本页图层'],...targets],'带动图层'))+
    pair(pick('tapDirection',tap.direction,[['right','向右掠过'],['left','向左掠过'],['down','向下掠过'],['up','向上掠过']],'掠光方向'),fxNum('tapMs',tap.ms,'时长',120,3000,'ms'))+
    div('tapBrief',label(has?'单次 · 回到原位':'请选择当前画板的可见图层')+(has?B('playFx','play','试播'):'')):
    '<p class="hint">这个链接仍会直接跳页。请另选一个图层承接点按。</p>')+B('motionOff','minus','移除动效')
 }else if(m){
  control=pair(motionLabel('触发方式',pick('state',m.state,choices,'触发')),motionLabel('本对象效果',pick('effect',m.effect,motionEffects,'效果')))+pair(fxNum('ms',m.ms,'时长',0,3000,'ms'),B('playFx','play','试播'))+B('motionOff','minus','移除动效')
 }else control=typeof modernMotionUI==='function'?'':B('motionOn','plus','添加动效');
 const inner=(linkInObject?'':nativePageLinkButton(v))+linkOpeningHint(source)+hoverFxUI(v,source)+(typeof modernMotionUI==='function'?modernMotionUI(v,source):'')+nativePressControls(v,source)+control;
 return inTab?div('tabMotionBody',inner):div('inlineMore',inner)
}

function fxCommands(a,k,el){
 if(contourStrokeAction(a,el)||nativePressCommand(a)||inkCommand(a,k)||visibilityCommand(a)||hoverFxCommand(a,k,el))return true;
 switch(a){
 case 'fxTarget':fxTarget=k;break;
 case 'fxPick':fxIndex=+k;fxTarget=paintList(inspected(one()))[fxIndex].target;openGradient(true);break;
 case 'gradientCanvas':openGradient();break;
 case 'gradientColors':openGradient(true);break;
 case 'fxColor':openEffectColor(k,el);return true;
 case 'gradientStop':setActiveGradientStop(k);render();$('[data-a="gradientStop:'+k+'"]')?.focus({preventScroll:true});return true;
 case 'gradientAdd':editGradient(gradientAdd);$('[data-a="gradientStop:'+gradientActiveStop+'"]')?.focus({preventScroll:true});return true;
 case 'gradientReverse':editGradient(gradientReverse);return true;
 case 'gradientRemove':editGradient(l=>gradientRemoveStop(l,activeGradientStop(l)));$('[data-a="gradientStop:'+gradientActiveStop+'"]')?.focus({preventScroll:true});return true;
 case 'addPaint':paintPicker(el);return true;
 case 'fxLayerMenu':{
  if(!one()||one().locked||sel.length!==1||!paintList(inspected(one()))[fxIndex])return true;
  popup(el,menu('cloneFx','copy-plus','在此对象复制一层')+(paintCopySource()?menu('copyPaint','copy','复制此外观层'):''),true);return true
 }
 case 'copyPaint':copyPaintLayer();return true;
 case 'pastePaint':pastePaintLayer();return true;
 case 'addFx':{const o=one();if(!o||openNativePath(o)&&['fill','linear','radial'].includes(k)||k==='contourInner'&&!canAddContourInset(o)||k==='backdrop'&&(o.kind==='path'||o.kind==='text'&&fxTarget==='glyph')||(o.kind==='path'&&!o.pathData&&['linear','radial'].includes(k)))return true;fxIndex=0;fxEdit(list=>list.unshift(newPaint(k)));if(k==='radial'||o.kind==='path'&&o.pathData&&k==='linear'){openGradient(true);render()}return true}
 case 'cloneFx':fxEdit((list,l)=>list.splice(fxIndex,0,clone(l)));return true;
 case 'toggleLayer':fxEdit(list=>list[k].enabled=!list[k].enabled);return true;
 case 'removeFx':fxEdit(list=>{list.splice(+k,1);if(+k<fxIndex)fxIndex--});return true;
 case 'fxUp':case 'fxDown':if(fxIndex<0)return true;fxEdit(list=>{const n=movePaintIndex(list,fxIndex,a==='fxUp'?-1:1);if(n<0)return;[list[n],list[fxIndex]]=[list[fxIndex],list[n]];fxIndex=n});return true;
 case 'motionOn':{
 const o=one();if(!tapEditing(o))return true;
 const v=resolved(o),can=tapSourceSafe(o,v);
 if(v.motion||v.tapMotion||v.visitorToggle)return true;
 popup(el,'<h4>添加动效</h4>'+menu('motionOwnStart','sliders-horizontal','对象自身反馈','悬停 / 按下 / 聚焦')+
 (can?menu('motionTapStart','play','点按后带动一层','播放一次')+(canConfigureVisibility(o)?menu('visibilityEdit','eye','切换显示','点击后显示或隐藏所选图层'):''):'<p>此对象保留原有跳页行为。可在另一图层设置点按播放。</p>'),true);return true
}
case 'motionOwnStart':{const o=one();if(!tapEditing(o)||resolved(o).motion||resolved(o).tapMotion||resolved(o).visitorToggle)return true;set('motion',{state:'hover',effect:'lift',ms:240});return true}
case 'motionTapStart':{const o=one();if(!tapEditing(o))return true;const v=resolved(o);if(v.motion||v.tapMotion||v.visitorToggle||!tapSourceSafe(o,v))return true;change(()=>write(o,'tapMotion',tapInitial()));return true}
 case 'motionOff':if(resolved(one()).tapMotion){if(tapEditing())change(()=>{write(one(),'tapMotion',null);write(one(),'motion',null)})}else set('motion',null);return true;
 case 'playFx':{if(resolved(one()).tapMotion){editorTapProof();return true}const m=resolved(one()).motion;$('#board .selected').animate([{},({lift:{translate:'0 -6px'},zoom:{scale:1.05},fade:{opacity:.58},turn:{rotate:'-4deg'}})[m.effect],{}],{duration:Math.max(150,m.ms)*2});return true}
 default:return false
 }render();return true
}
// An old number input can fire change during the render of a newly selected layer.
const appearanceNumberJobs=new WeakMap();
function appearanceNumberOwner(t){
 const k=t?.dataset?.layerVal;
 if(!t?.matches('input[type="number"][data-layer-val]')||['tapMs','ms'].includes(k)||t.disabled||t.readOnly||bench||master||partEdit||preview)return null;
 const o=one();
 if(!o||sel.length!==1||o.locked||resolved(o).hidden||!appearanceTaskActive(o))return null;
 const list=paintList(inspected(o)),layer=list[fxIndex],gradient=k==='gradAt'||k==='gradAlpha'?gradientSubject():null;
 const backdropSatKey=(l,k)=>l?.type==='backdrop'&&k==='saturate';
 if(!layer||(k==='gradAt'?!gradient:k==='gradAlpha'?!gradient:!Object.hasOwn(layer,k)&&!radialPosKey(layer,k)&&!radialSizeKey(layer,k)&&!backdropSatKey(layer,k)))return null;
 return {doc,page:pg(),o,dev,scope,rev,list,layer,index:fxIndex,rail:railAppearanceShown,
  gradient:gradient?gradient.key:null,stop:gradient?activeGradientStop(gradient.layer):null,k,
  stamp:JSON.stringify(list)};
}
function commitAppearanceNumber(t,inPlace=false){
 if(!appearanceNumberJobs.has(t))return false;
 const prior=appearanceNumberJobs.get(t),now=t.isConnected&&appearanceNumberOwner(t);
 if(!prior||!now||['doc','page','o','dev','scope','rev','index','rail','gradient','stop','k','stamp'].some(key=>prior[key]!==now[key])){
  appearanceNumberJobs.set(t,null);return true
 }
 const n=t.valueAsNumber;
 if(!Number.isFinite(n)||t.validity.badInput){t.value=t.defaultValue;return true}
 const list=clone(now.list),l=list[now.index],v=clamp(n,Number(t.min),Number(t.max));
 if(now.gradient){list[now.index]=editableGradient(l);gradientSet(list[now.index],now.k,v)}
 else if(radialPosKey(l,now.k)){const rv=clamp(round(v),0,100);if(rv===50)delete l[now.k];else l[now.k]=rv}
 else if(radialSizeKey(l,now.k))l[now.k]=clamp(round(v),10,200);
 else if(l.type==='backdrop'&&now.k==='saturate')l.saturate=clamp(round(v),50,250);
 else l[now.k]=v;
 if(JSON.stringify(list)===now.stamp)return true;
 appearanceNumberJobs.set(t,null);
 if(inPlace){
  // The active canvas action will render the new selection; don't invalidate its pointer target.
  const before=snapshot();push(before);write(now.o,'paints',list);finishAuthorCommit(before)
 }else change(()=>write(now.o,'paints',list));
 if(!now.gradient)lessonAck('appearance',{id:now.o.id,dev:now.dev},!inPlace);
 return true
}
document.addEventListener('focusin',e=>{
 const t=e.target,job=appearanceNumberOwner(t);
 if(job)appearanceNumberJobs.set(t,job)
});
document.addEventListener('keydown',e=>{
 const t=e.target;
 if(!appearanceNumberJobs.get(t)||e.isComposing||!['Enter','Escape'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='Escape'){appearanceNumberJobs.set(t,null);t.value=t.defaultValue;t.blur()}
 else commitAppearanceNumber(t)
});
document.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.layerVal;
 if(commitAppearanceNumber(t)||!k||!t.isConnected)return;
 if(k==='glyphStrokePosition'){glyphStrokeChoice(t,t.value);return}
 if(k==='tapMs'){tapConfigure(t);return}
 let value=t.type==='number'?clamp(Number(t.value),Number(t.min),Number(t.max)):t.value;
 if(k==='gradStyle'){
  fxEdit((a,l)=>{
   if(!['linear','radial'].includes(l.type))return;
   if(!['linear','radial','conic','reflected','diamond'].includes(value))return;
   l.type=value==='radial'?'radial':'linear';
   if(value==='linear'||value==='radial')delete l.gradStyle;else l.gradStyle=value;
  });return
 }
 if(k==='gradMethod'){
  fxEdit((a,l)=>{
   if(!['linear','radial'].includes(l.type))return;
   if(value==='classic')delete l.gradMethod;else if(['perceptual','smooth'].includes(value))l.gradMethod=value;
  });return
 }
 if(k==='gradColor'||k==='gradAt'||k==='gradAlpha'){editGradient(l=>gradientSet(l,k,value));return}
 if(k==='cx'||k==='cy'){fxEdit((a,l)=>{if(!radialPosKey(l,k))return;const rv=clamp(round(value),0,100);if(rv===50)delete l[k];else l[k]=rv});return}
 if(k==='rx'||k==='ry'){fxEdit((a,l)=>{if(!radialSizeKey(l,k))return;l[k]=clamp(round(value),10,200)});return}
 if(k==='ms')set('motion',{...resolved(one()).motion,ms:value});else fxEdit((a,l)=>l[k]=value)
});
document.head.insertAdjacentHTML('beforeend','<style>'+motionCSS+hoverFxCSS+'</style>')

// Coordinates are local percentages of the object, independent of screen size.
function maskArea(v){
 const m=v.maskArea||{};
 const pct=(n,a,b,f)=>Number.isFinite(n)?clamp(n,a,b):f;
 return {x:pct(m.x,0,100,50),y:pct(m.y,0,100,50),w:pct(m.w,6,160,100),h:pct(m.h,6,160,100),stop:pct(m.stop,0,99,50)}
}
function maskCss(v){
 const {x,y,w,h,stop}=maskArea(v);
 if(v.mask==='round')return 'clip-path:ellipse('+w/2+'% '+h/2+'% at '+x+'% '+y+'%);';
 if(v.mask==='fade')return 'mask-image:linear-gradient(#000 '+stop+'%,transparent);';
 if(v.mask==='reverse')return 'mask-image:linear-gradient(transparent,#000 '+stop+'%);';
 return ''
}
function maskUI(v){
 const eligible=vectorMaskTargets(one()),options=[['none','无蒙版'],['round','椭圆剪切'],['fade','底部渐隐'],['reverse','顶部渐隐']];
 if(v.clipPathRef&&!eligible){
  const o=one(),source=findVectorSource(v),origin=identityOf(o);
  const location=origin?'继承自「'+esc(origin.master.name)+'」':'路径绑定在当前状态只读';
  const detail=source?'<small>来源 · '+esc(itemName(source))+'</small>':'<small>源路径暂不可用，图片仍被遮住。</small>';
  const action=origin&&!bench&&!master&&!o.locked?B('openPart','layers','','icon','编辑蒙版所在原版'):'';
  return group('蒙版',div('inheritedPathMask','<div><strong>路径剪切</strong><small>'+location+'</small>'+detail+'</div>'+action))
 }
 if(eligible)options.push(['pathRef','同页路径剪切']);
 const type=pick('mask',eligible&&v.clipPathRef?'pathRef':v.mask||'none',options,'蒙版');
 if(eligible&&v.clipPathRef){
  const source=findVectorSource(v),edit=source&&pathShapeScope(source),name=source?itemName(source):'';
  const access=source?B('pathMaskSource',edit?'pen-tool':'scan',esc(edit?name:'定位 · '+name),'quiet',(edit?'编辑蒙版源路径':'定位蒙版轮廓')+' · '+name):'<span class="hint">源路径暂不可用，图片仍被遮住。</span>';
  return group('蒙版',type+div('vectorMaskOwn',access+B('pathMaskSources','','换路径','quiet')+B('unlinkPathMask','','解除','quiet','解除路径蒙版')+'<small class="hint">裁切关系各屏共用，不改原图取景。</small>'))
 }
 if(!maskCss(v))return group('蒙版',type);
 const sample=v.kind==='image'?'<img draggable="false" src="'+esc(asset(v.source))+'" style="object-fit:'+v.fit+';object-position:'+(v.focus??50)+'% '+(v.focusY??50)+'%">':'';
 const plate=sample||'<span class="swatch" style="background:'+esc(v.color)+'"></span>';
 const pad='<div class="maskPlate" role="group" aria-label="调整蒙版" style="aspect-ratio:'+clamp(v.w/v.h,1.25,3.2)+'"><div class="ghost">'+plate+'</div><div class="plate">'+plate+'</div><i></i><button data-h="center" aria-label="移动蒙版 · 方向键"></button>'+(v.mask==='round'?'<button data-h="edge" aria-label="调整范围 · 方向键"></button>':'')+'</div>';
 return group('蒙版',type+pad,B('resetMask','','重置','subaction'))
}
function setupMask(){
 const pad=$('.maskPlate');if(!pad||!one())return;
 const o=one(),start=inspected(o),circle=start.mask==='round',center=$('[data-h=center]',pad),edge=$('[data-h=edge]',pad);
 const sync=()=>{
  const v=inspected(o),m=maskArea(v),r=$('i',pad);
  $('.plate',pad).style.cssText=maskCss(v);
  r.style.cssText=circle?'left:'+(m.x-m.w/2)+'%;top:'+(m.y-m.h/2)+'%;width:'+m.w+'%;height:'+m.h+'%;border-radius:50%':'left:0;right:0;top:'+m.stop+'%;height:0';
  center.style.left=circle?m.x+'%':'50%';center.style.top=(circle?m.y:m.stop)+'%';
  if(edge){
   const sx=m.x>50?-1:1,sy=m.y>50?-1:1;
   edge.style.left=(m.x+sx*m.w*Math.SQRT1_2/2)+'%';edge.style.top=(m.y+sy*m.h*Math.SQRT1_2/2)+'%';
   edge.style.cursor=sx===sy?'nwse-resize':'nesw-resize'
  }
 };
 function next(a,k,dx,dy){
  const limit=(v,min,max)=>round(clamp(v,min,max));
  if(!circle)return {...a,stop:limit(a.stop+dy,0,99)};
  if(k==='edge')return {...a,w:limit(a.w+dx,6,160),h:limit(a.h+dy,6,160)};
  return {...a,x:limit(a.x+dx,0,100),y:limit(a.y+dy,0,100)}
 }
 sync();
 pad.onpointerdown=e=>{
  if(e.button!==0)return;e.preventDefault();e.stopPropagation();
  const snap=snapshot(),r=pad.getBoundingClientRect(),m=maskArea(inspected(o)),k=e.target.dataset.h;
  gesture(e,(x,y)=>{
   const dx=x*100/r.width,dy=y*100/r.height;
   const value=k==='edge'?next(m,k,dx*(m.x>50?-1:1)*Math.SQRT2*2,dy*(m.y>50?-1:1)*Math.SQRT2*2):next(m,k,dx,dy);
   write(o,'maskArea',value);paint();sync()
  },(moved,cancel)=>{if(moved)finishGesture(snap,cancel)})
 };
 pad.onkeydown=e=>{
  const delta={ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowUp:[0,-1]}[e.key];if(!delta)return;
  e.preventDefault();e.stopPropagation();const key=e.target.dataset.h;
  set('maskArea',next(maskArea(inspected(o)),key,...delta.map(n=>n*(e.shiftKey?5:1))));
  $('.maskPlate [data-h='+key+']')?.focus({preventScroll:true})
 }
}


let effectColorDraft=null;
function readEffectColorJob(which){
 const o=one();
 if(!o||o.locked||resolved(o).hidden||sel.length!==1||preview||!appearanceTaskActive(o))return null;
 const list=paintList(inspected(o)),layer=list[fxIndex],g=gradientSubject();
 if(!layer||!['color','endColor','gradColor'].includes(which)||
   (which==='endColor'&&!['linear','radial'].includes(layer.type))||(which==='gradColor'&&!g))return null;
 const stop=which==='gradColor'?activeGradientStop(layer):null;
 const stopObj=stop?gradientValues(layer).find(s=>s.key===stop):null;
 const color=stop?stopObj?.color:layer[which];
 const alpha=stop?(stopObj?.alpha??100)/100:1;
 if(!/^#[a-f0-9]{6}$/i.test(color||''))return null;
 return {owner:doc,page:pg(),layerId:o.id,dev,scope,master,rev,index:fxIndex,target:layer.target,tool:layer.type,stop,which,color,alpha,stamp:JSON.stringify(list),rail:railAppearanceShown}
}
function effectColorOwner(job,requireRevision=true){
 if(!job||doc!==job.owner||!doc||pg()!==job.page||job.rail&&!sameRailAppearanceContext(job.rail))return null;
 const now=readEffectColorJob(job.which);
 return now&&now.layerId===job.layerId&&now.dev===job.dev&&now.scope===job.scope&&now.master===job.master&&
  now.index===job.index&&now.target===job.target&&now.tool===job.tool&&now.stop===job.stop&&(!requireRevision||now.rev===job.rev&&now.stamp===job.stamp)?now:null
}
function recolorEffect(layer,job,hex,a){
 if(!/^#[a-f0-9]{6}$/i.test(hex))return;
 if(job.which!=='gradColor'){layer[job.which]=hex;return}
 const pct=typeof a==='number'&&Number.isFinite(a)?clamp(round(a*100),0,100):null;
 if(job.stop==='start'){layer.color=hex;if(pct!=null){if(pct>=100)delete layer.startAlpha;else layer.startAlpha=pct}}
 else if(job.stop==='end'){layer.endColor=hex;if(pct!=null){if(pct>=100)delete layer.endAlpha;else layer.endAlpha=pct}}
 else if(layer.stops?.[job.stop]){layer.stops[job.stop].color=hex;if(pct!=null){if(pct>=100)delete layer.stops[job.stop].alpha;else layer.stops[job.stop].alpha=pct}}
}
function effectColorPaint(v,d,live){
 const state=effectColorDraft;
 if(!live||!state||d!==state.job.dev||v.id!==state.job.layerId||
   !effectColorOwner(state.job)||JSON.stringify(paintList(v))!==state.job.stamp)return v;
 const list=clone(paintList(v));recolorEffect(list[state.job.index],state.job,state.hex,state.a);
 return {...v,paints:list}
}
// The same professional dock test as the short chooser. Only borrow space
// outside the actual paper and any visible art reaching into that gutter.
function paintWorkspaceArea(host){
 const paper=$('#board'),well=$('#well');
 if(!host||!paper||!well||compare||focusMode)return null;
 const pane=host.getBoundingClientRect(),view=well.getBoundingClientRect(),board=paper.getBoundingClientRect();
 if(!pane.width||!pane.height||!board.width)return null;
 let edge=board.right;
 const layers=new Map(sceneItems().map(o=>[o.id,o]));
 for(const node of $$('[data-obj]',paper)){
  const o=layers.get(node.dataset.obj);if(!o||!node.getClientRects().length)continue;
  const v=resolved(o);if(v.hidden)continue;
  let right=node.getBoundingClientRect().right,margin=v.shadow?Math.hypot(v.dx||0,v.dy??8)+4*(v.blur??22):0;
  if(v.kind==='text'){const range=document.createRange();range.selectNodeContents(node);right=Math.max(right,range.getBoundingClientRect().right)}
  if(v.kind==='path'&&v.pathData){const b=projectedPathPaintBounds(v);margin+=2*Math.max(0,-b.x,-b.y,b.x+b.w-v.w,b.y+b.h-v.h)}
  for(const paint of paintList(v)){
   if(!paint.enabled||!(paint.alpha>0))continue;
   if(paint.type==='stroke')margin+=2*paint.width;
   if(['blur','shadow','glow'].includes(paint.type))margin+=4*(paint.radius||0)+Math.hypot(paint.x||0,paint.y||0)+Math.abs(paint.spread||0);
  }
  edge=Math.max(edge,right+(margin+1)*scale);
 }
 return {occupied:Math.min(edge,view.right),right:pane.right,top:pane.top,bottom:pane.bottom}
}
function openEffectColor(which,el){
 const job=readEffectColorJob(which);if(!job||!globalThis.openEffectPaint)return;
 const cancel=()=>{if(effectColorDraft?.job===job){effectColorDraft=null;if(doc===job.owner&&!preview)paint()}};
 let appliedStamp='';
 const focusTarget=()=>{
  const current=effectColorOwner(job,false),sameRow=current&&(!job.rail||current.stamp===job.stamp||current.stamp===appliedStamp);
  if(sameRow)return $('[data-a="fxColor:'+which+'"]');
  if(sameRailAppearanceContext(job.rail))return $('#right .railAppearance [data-a=addPaint]');
  return null
 };
 const oldTitle=el.getAttribute('aria-label')||'颜色',layerTitle=job.rail&&fxNames[job.tool];
 const colorField={color:'颜色',endColor:'终点颜色',gradColor:'色标颜色'}[job.which];
 const isGrad=job.which==='gradColor';
 globalThis.openEffectPaint({color:job.color,alpha:isGrad?job.alpha:1,alphaEnabled:isGrad,title:layerTitle&&colorField?layerTitle+colorField:oldTitle,
  workspace:()=>paintWorkspaceArea(professionalDock(focusTarget())?.host),subject:itemName(one()),
  preview:({hex,a})=>{if(effectColorOwner(job)){effectColorDraft={job,hex,a:isGrad?a:undefined};paint()}},cancel,focusTarget,
  apply:({hex,a})=>queueMicrotask(()=>{
   if(effectColorDraft?.job===job)effectColorDraft=null;
   if(!effectColorOwner(job)){if(doc===job.owner&&!preview)paint();return}
   const alphaChanged=isGrad&&Math.round((a??1)*100)!==Math.round((job.alpha??1)*100);
   if(hex===job.color&&!alphaChanged){paint();return}
   if(job.rail){const expected=clone(paintList(inspected(one())));recolorEffect(expected[job.index],job,hex,isGrad?a:undefined);appliedStamp=JSON.stringify(expected)}
   if(which==='gradColor')editGradient(l=>recolorEffect(l,job,hex,a));else fxEdit((list,l)=>recolorEffect(l,job,hex))
  })
 })
}
// PS/AI-style direct pointer interactions on .gradientRail:
// click track -> insert stop, drag horizontally -> slide stop %, drag vertically off -> delete stop, dblclick -> color picker.
document.addEventListener('pointerdown',e=>{
 const rail=e.target.closest('[data-grad-rail]');
 if(!rail||e.button!==0||!e.isPrimary)return;
 const g=gradientSubject();if(!g)return;
 const stopBtn=e.target.closest('[data-grad-rail-stop]');
 const rect=rail.getBoundingClientRect();
 if(!rect.width)return;
 if(!stopBtn){
  e.preventDefault();e.stopPropagation();
  const pct=clamp(round((e.clientX-rect.left)/rect.width*100),1,99);
  if(paintStops(g.layer).length>=8){notice('最多支持 10 个渐变色标');return}
  editGradient(l=>gradientAddAt(l,pct));
  return;
 }
 e.preventDefault();e.stopPropagation();
 const key=stopBtn.dataset.gradRailStop;
 setActiveGradientStop(key);
 const snap=snapshot(),centerY=rect.top+rect.height/2,canDelete=gradientValues(g.layer).length>2;
 let pulledOff=false,movedPct=null;
 gesture(e,(dx,dy,ev)=>{
  const pct=clamp(round((ev.clientX-rect.left)/rect.width*100),key==='start'?0:key==='end'?1:1,key==='end'?100:99);
  pulledOff=canDelete&&Math.abs(ev.clientY-centerY)>28;
  stopBtn.classList.toggle('isPullingOff',pulledOff);
  const live=gradientSubject();if(!live)return;
  const list=clone(live.list),layer=editableGradient(list[live.index]);
  if(pulledOff){
   gradientRemoveStop(layer,key);
  }else{
   movedPct=pct;
   if(key==='start'){if(pct===0)delete layer.startAt;else layer.startAt=pct}
   else if(key==='end'){if(pct===100)delete layer.endAt;else layer.endAt=pct}
   else if(layer.stops?.[key])layer.stops[key].at=pct;
   stopBtn.style.setProperty('--at',pct+'%');
  }
  list[live.index]=layer;
  rail.style.setProperty('--color-strip',paintColor({...layer,type:'linear',angle:90}));
  write(live.o,'paints',list);
  paint();
  const atInp=$('#right [data-layer-val="gradAt"]');
  if(atInp&&!pulledOff&&movedPct!=null)atInp.value=String(movedPct);
 },(m,c)=>{
  stopBtn.classList.remove('isPullingOff');
  if(!m){render();$('[data-grad-rail-stop="'+key+'"]')?.focus({preventScroll:true});return}
  finishGesture(snap,c);
  if(!c&&pulledOff)notice('已移除渐变色标');
 });
});
document.addEventListener('dblclick',e=>{
 const stopBtn=e.target.closest('[data-grad-rail-stop]');
 if(!stopBtn)return;
 setActiveGradientStop(stopBtn.dataset.gradRailStop);
 openEffectColor('gradColor',stopBtn);
});
document.addEventListener('keydown',e=>{
 const stopBtn=document.activeElement?.closest?.('[data-grad-rail-stop]');
 if(!stopBtn||!['Delete','Backspace'].includes(e.key))return;
 const g=gradientSubject();if(!g||gradientValues(g.layer).length<=2)return;
 e.preventDefault();e.stopPropagation();
 editGradient(l=>gradientRemoveStop(l,stopBtn.dataset.gradRailStop));
 notice('已移除渐变色标');
});


// Basic color replaces only the authored fill or glyph base, not a text box or paint layer.
// A material session covers the current work page and device, not a particular chip.
const materialPickerContexts=new WeakMap();
function materialPickerSession(){
 if(!doc||preview||bench||partEdit||compare||separateBoards())return null;
 const page=pg(),w=width(),old=materialPickerContexts.get(doc);
 if(old?.page===page&&old.device===dev&&old.w===w)return old.key;
 const key={};materialPickerContexts.set(doc,{page,device:dev,w,key});return key
}
let sharedFillColorDraft=null;
function sharedFillColorPaint(o,v,d,live){
 const s=sharedFillColorDraft;
 if(!live||!s||d!==s.device||o.style!==s.style||v.hidden||!s.valid())return v;
 // Simulate only the shared-color slot. Explicit exceptions win, even if their value looked identical.
 if(Object.hasOwn(o.own||{},'color')||Object.hasOwn(componentValues(o),'color')||
    Object.hasOwn(o.variants?.[d]||{},'color'))return v;
 return {...v,color:s.hex}
}
let basicColorDraft=null;
const basicFillChip='#right > .insBody [data-a="color:color"],#right > .railAppearance > .proBody [data-a="color:color"]';
function basicFillJob(chip){
 if(!chip?.matches(basicFillChip)||!doc||preview||bench||master||separateBoards()||compare||editing||sel.length!==1)return null;
 const o=one();if(!o||o.locked||o.part||o.style||!['rect','circle','path','text'].includes(o.kind))return null;
 const v=resolved(o),glyph=v.kind==='text';
 if(v.hidden||v.opacity===0||!paperHex(v.color)||openNativePath(v)||$('#board [data-obj="'+CSS.escape(o.id)+'"]')?.classList.contains('maskGuideOnly')||
  (glyph&&!v.text?.trim())||paintList(v).some(l=>l.enabled&&l.alpha>0&&(!glyph||l.target==='glyph')&&['fill','linear','radial'].includes(l.type)))return null;
 return {owner:doc,page:pg(),o,device:dev,scope,rev,color:v.color,glyph};
}
function sameBasicFillJob(job,focus=false){
 if(doc!==job.owner||!doc||pg()!==job.page||!focus&&rev!==job.rev||scope!==job.scope||dev!==job.device)return false;
 const now=basicFillJob($(basicFillChip));return !!now&&now.o===job.o;
}
let livePropColorDraft=null;
function basicColorPaint(v,d,live){
 const draft=basicColorDraft;
 if(live&&draft&&d===draft.job.device&&v.id===draft.job.o.id&&sameBasicFillJob(draft.job))return {...v,color:draft.hex};
 const prop=livePropColorDraft;
 if(live&&prop&&d===prop.device&&prop.ids.has(v.id)&&prop.valid())return {...v,[prop.field]:prop.hex};
 return v;
}
function openBasicFillColor(chip){
 const job=basicFillJob(chip);if(!job||!globalThis.openBasePaint)return false;
 const focusTarget=()=>sameBasicFillJob(job,true)?$(basicFillChip):null;
 const workspace=()=>{const host=focusTarget()?.closest('#right');return paintWorkspaceArea(host&&(!host.querySelector(':scope>.pro')||host.querySelector(':scope>.railAppearance'))?host:null);};
 const clear=()=>{if(basicColorDraft?.job===job){basicColorDraft=null;return true}return false};
 let opened=false,picked=false;
 globalThis.openBasePaint({color:job.color,alphaEnabled:false,hexDigits:6,presets:swatches,placementSession:materialPickerSession(),
  title:job.glyph?itemName(job.o)+' · 文字颜色':chip.getAttribute('aria-label')||'填充颜色',subject:job.glyph?null:itemName(job.o),workspace,focusTarget,
  preview:({hex})=>{if(opened&&sameBasicFillJob(job)&&paperHex(hex)){picked=true;basicColorDraft={job,hex};paint()}},
  cancel:()=>{if(clear()&&doc===job.owner&&!preview)paint()},
  apply:({hex})=>queueMicrotask(()=>{
   const had=clear(),valid=sameBasicFillJob(job),o=job.o,same=(a,b)=>a?.toLowerCase()===b?.toLowerCase();
   // All-screens writes existing base + override reset, not merely the effective current swatch.
   const unchanged=job.scope==='device'?same(hex,job.color):same(hex,o.color)&&!Object.values(o.variants||{}).some(q=>Object.hasOwn(q,'color'));
   if(valid&&picked&&paperHex(hex)&&!unchanged)set('color',hex);
   else if(had&&doc===job.owner&&!preview)paint();
  })
 });
 opened=true;return true;
}
