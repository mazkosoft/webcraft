import {imageFillGeometry,validateImageFill} from './image-fill.js';
import {gradientPaint} from './gradient-data.js';
import {validatePaintLayers} from './vector-paint-layers.js';
const fail=message=>{throw new Error(message||'无效的矢量或渐变数据');};
const finite=(v,min=-1e6,max=1e6)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const counts={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
export function parsePath(source){
 const fail=message=>{throw new Error(message||'无效路径');},finite=(v,min=-1e6,max=1e6)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,counts={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
 if(typeof source!=='string'||source.length>100000)fail('路径过长');
 const tokens=source.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)||[];
 if(source.replace(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?|[\s,]/g,''))fail('路径包含非法字符');
 let i=0,command='',x=0,y=0,sx=0,sy=0,last=null;const result=[];
 while(i<tokens.length){
  if(/^[a-z]$/i.test(tokens[i]))command=tokens[i++];if(!command||counts[command.toUpperCase()]===undefined)fail('不支持的路径命令');const upper=command.toUpperCase(),relative=command!==upper,n=counts[upper];
  if(!result.length&&upper!=='M')fail('路径必须以 M 开始');
  if(upper==='Z'){result.push({type:'Z',values:[]});x=sx;y=sy;last=result.at(-1);command='';continue;}
  if(i+n>tokens.length||tokens.slice(i,i+n).some(t=>/^[a-z]$/i.test(t)))fail('路径参数不完整');
  let v=tokens.slice(i,i+n).map(Number);i+=n;if(v.some(n=>!finite(n)))fail('路径坐标超出范围');
  let type=upper;
  if(upper==='H'){v=[relative?x+v[0]:v[0],y];type='L';}
  else if(upper==='V'){v=[x,relative?y+v[0]:v[0]];type='L';}
  else if(upper==='A'){if(v[0]<0||v[1]<0||![0,1].includes(v[3])||![0,1].includes(v[4]))fail('圆弧参数无效');if(relative){v[5]+=x;v[6]+=y;}}
  else{if(relative)for(let k=0;k<v.length;k+=2){v[k]+=x;v[k+1]+=y;}
   if(upper==='S'){const prev=last?.type==='C'?last.values.slice(2,4):[x,y];v=[2*x-prev[0],2*y-prev[1],...v];type='C';}
   if(upper==='T'){const prev=last?.type==='Q'?last.values.slice(0,2):[x,y];v=[2*x-prev[0],2*y-prev[1],...v];type='Q';}
  }
  x=v.at(-2);y=v.at(-1);if(type==='M'){sx=x;sy=y;command=relative?'l':'L';}
  last={type,values:v};result.push(last);if(result.length>2000)fail('单条路径最多 2000 个命令');
 }if(!result.length)fail('路径为空');return result;
}
const round=n=>Math.round(n*1000)/1000;
export const pathString=commands=>commands.map(c=>c.type+c.values.map(round).join(' ')).join(' ');
export function pathPoints(commands){const points=[];commands.forEach((c,index)=>{const pairs=c.type==='C'?[0,2,4]:c.type==='Q'?[0,2]:c.type==='A'?[5]:c.type==='Z'?[]:[0];for(const pair of pairs)points.push({index,pair,x:c.values[pair],y:c.values[pair+1],kind:pair===pairs.at(-1)?'anchor':'control'});});return points;}
export function movePoint(commands,index,pair,x,y){
 if(!finite(x)||!finite(y))fail('节点坐标超出范围');const c=commands[index],point=pathPoints(commands).find(p=>p.index===index&&p.pair===pair);if(!point)fail('节点不存在');const dx=x-c.values[pair],dy=y-c.values[pair+1];
 if(point.kind==='anchor'){if(c.type==='C'){c.values[2]+=dx;c.values[3]+=dy;}if(c.type==='Q'){c.values[0]+=dx;c.values[1]+=dy;}const next=commands[index+1];if(next&&['C','Q'].includes(next.type)){next.values[0]+=dx;next.values[1]+=dy;}}
 c.values[pair]=x;c.values[pair+1]=y;
}
export function shapeVector(kind){
 const paths={rect:'M0 0 H200 V160 H0 Z',rounded:'M20 0 H180 Q200 0 200 20 V140 Q200 160 180 160 H20 Q0 160 0 140 V20 Q0 0 20 0 Z',ellipse:'M200 80 A100 80 0 1 1 0 80 A100 80 0 1 1 200 80 Z',line:'M0 80 L200 80',polygon:'M100 0 L200 60 L165 160 L35 160 L0 60 Z',path:'M10 130 C50 0 150 0 190 130'};
 if(!paths[kind])fail('未知形状');return {viewBox:[0,0,200,160],paths:[{name:kind,commands:parsePath(paths[kind]),fill:kind==='line'||kind==='path'?'none':'#8ba878',stroke:'#42633c',strokeWidth:kind==='line'?4:2,opacity:1,matrix:[1,0,0,1,0,0],gradient:null}]};
}
export function defaultGradient(type='linear'){return {type,start:{x:0,y:.5},end:{x:1,y:.5},cx:.5,cy:.5,radius:.5,stops:[{position:0,color:'#d7dce5',opacity:1},{position:1,color:'#424b60',opacity:1}]};}
export function validateGradient(g){
 if(g==null)return null;if(!['linear','radial'].includes(g.type)||!g.start||!g.end||![g.start.x,g.start.y,g.end.x,g.end.y,g.cx,g.cy].every(n=>finite(n,-4,4))||!finite(g.radius,.001,4)||!Array.isArray(g.stops)||g.stops.length<2||g.stops.length>16)fail('渐变格式无效');
 const stops=g.stops.map(s=>{if(!finite(s.position,0,1)||!/^#[a-f0-9]{6}$/i.test(s.color)||!finite(s.opacity,0,1))fail('渐变色标无效');if(s.midpoint!==undefined&&!finite(s.midpoint,.01,.99))fail('渐变中点无效');return {position:s.position,color:s.color,opacity:s.opacity,...(s.midpoint!==undefined?{midpoint:s.midpoint}:{})};}).sort((a,b)=>a.position-b.position);
 let opacityStops;if(g.opacityStops){if(!Array.isArray(g.opacityStops)||g.opacityStops.length<2||g.opacityStops.length>16)fail('透明度色标无效');opacityStops=g.opacityStops.map(s=>{if(!finite(s.position,0,1)||!finite(s.opacity,0,1)||s.midpoint!==undefined&&!finite(s.midpoint,.01,.99))fail('透明度色标无效');return {position:s.position,opacity:s.opacity,midpoint:s.midpoint??.5};}).sort((a,b)=>a.position-b.position);}return {...g,start:{...g.start},end:{...g.end},stops,...(opacityStops?{opacityStops}:{})};
}
const rgba=s=>`rgba(${parseInt(s.color.slice(1,3),16)},${parseInt(s.color.slice(3,5),16)},${parseInt(s.color.slice(5,7),16)},${s.opacity})`;
export function gradientCSS(input,w=960,h=1100){const g=validateGradient(input);return g?gradientPaint(g,w,h):'';}
export function safePaint(value){if(typeof value!=='string'||value.length>100||!(/^(none|currentColor|[a-z]+|#[a-f\d]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/+\-]+\))$/i.test(value)))fail('不支持的填充颜色');return value;}
export function validateVector(v){
 if(!v||!Array.isArray(v.viewBox)||v.viewBox.length!==4||!v.viewBox.every(n=>finite(n))||v.viewBox[2]<=0||v.viewBox[3]<=0||!Array.isArray(v.paths)||!v.paths.length||v.paths.length>200)fail('矢量尺寸或路径数量无效');
 return {viewBox:[...v.viewBox],paths:v.paths.map(p=>{
  if(!Array.isArray(p.commands)||p.commands.length>2000||!Array.isArray(p.matrix)||p.matrix.length!==6||!p.matrix.every(n=>finite(n))||!finite(p.strokeWidth,0,10000)||!finite(p.opacity,0,1))fail();
  const commands=p.commands.map(c=>{if(!['M','L','C','Q','A','Z'].includes(c.type)||!Array.isArray(c.values)||c.values.length!==counts[c.type]||!c.values.every(n=>finite(n)))fail('路径命令无效');return {type:c.type,values:[...c.values]};});parsePath(pathString(commands));
  if(p.fillRule&&!['nonzero','evenodd'].includes(p.fillRule)||p.lineCap&&!['butt','round','square'].includes(p.lineCap)||p.lineJoin&&!['miter','round','bevel'].includes(p.lineJoin))fail('路径描边参数无效');
  if(p.dash!==undefined&&(!Array.isArray(p.dash)||p.dash.length>16||p.dash.some(n=>!finite(n,0,10000))||p.dash.length&&!p.dash.some(n=>n>0)))fail('虚线参数无效');if(p.dashOffset!==undefined&&!finite(p.dashOffset,-100000,100000))fail('虚线偏移无效');
  for(const key of ['fillOpacity','strokeOpacity'])if(p[key]!==undefined&&!finite(p[key],0,1))fail('路径透明度无效');
  return {name:String(p.name||'路径').slice(0,100),commands,fill:safePaint(p.fill),stroke:safePaint(p.stroke),strokeWidth:p.strokeWidth,opacity:p.opacity,matrix:[...p.matrix],gradient:validateGradient(p.gradient),fillRule:p.fillRule||'nonzero',lineCap:p.lineCap||'butt',lineJoin:p.lineJoin||'miter',fillOpacity:p.fillOpacity??1,strokeOpacity:p.strokeOpacity??1,strokeGradient:validateGradient(p.strokeGradient),dash:p.dash||[],dashOffset:p.dashOffset||0,fillLayers:validatePaintLayers(p.fillLayers,'fill'),strokeLayers:validatePaintLayers(p.strokeLayers,'stroke')};
 })};
}
const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function gradientSVG(g,id){g=validateGradient(g);const common=`id="${id}"`;return g.type==='linear'?`<linearGradient ${common} x1="${g.start.x}" y1="${g.start.y}" x2="${g.end.x}" y2="${g.end.y}">${gradientPaint(g,200,100,true).map(s=>`<stop offset="${s.position}" stop-color="${s.color}" stop-opacity="${s.opacity}"/>`).join('')}</linearGradient>`:`<radialGradient ${common} cx="${g.cx}" cy="${g.cy}" r="${g.radius}">${gradientPaint(g,200,100,true).map(s=>`<stop offset="${s.position}" stop-color="${s.color}" stop-opacity="${s.opacity}"/>`).join('')}</radialGradient>`;}
export function vectorSVG(node){
 const v=validateVector(node.vector),defs=[],paths=[];
 for(const [i,p] of v.paths.entries()){
  const gradient=node.gradient||p.gradient,id='paint-'+node.id+'-'+i;
  if(gradient)defs.push(gradientSVG(gradient,id));
  const sg=p.strokeGradient,sid=id+'-stroke';
  if(sg)defs.push(gradientSVG(sg,sid));
  const geometry='d="'+pathString(p.commands)+'" fill-rule="'+p.fillRule+'" transform="matrix('+p.matrix.join(' ')+')"';
  paths.push('<path data-vector-path="'+i+'" '+geometry+' fill="'+(node.imageFill?'none':gradient?'url(#'+id+')':escape(p.fill))+'" stroke="'+(sg?'url(#'+sid+')':escape(p.stroke))+'" stroke-dasharray="'+(p.dash.length?p.dash.join(' '):'none')+'" stroke-dashoffset="'+p.dashOffset+'" stroke-width="'+p.strokeWidth+'" opacity="'+p.opacity+'" stroke-linecap="'+p.lineCap+'" stroke-linejoin="'+p.lineJoin+'" fill-opacity="'+p.fillOpacity+'" stroke-opacity="'+p.strokeOpacity+'"/>');
  for(const [j,layer] of p.fillLayers.entries()){
   const fid=id+'-extra-'+j;
   if(layer.gradient)defs.push(gradientSVG(layer.gradient,fid));
   paths.push('<path data-vector-fill-layer="'+i+'-'+j+'" pointer-events="none" '+geometry+' fill="'+(layer.gradient?'url(#'+fid+')':escape(layer.color))+'" fill-opacity="'+layer.opacity+'" stroke="none"/>');
  }
  for(const [j,layer] of p.strokeLayers.entries())
   paths.push('<path data-vector-stroke-layer="'+i+'-'+j+'" pointer-events="none" '+geometry+' fill="none" stroke="'+escape(layer.color)+'" stroke-width="'+layer.width+'" stroke-opacity="'+layer.opacity+'" stroke-linecap="'+p.lineCap+'" stroke-linejoin="'+p.lineJoin+'"/>');
 }
 let image='';
 if(node.imageFill){
  const fill=validateImageFill(node.imageFill),b=imageFillGeometry(fill,v.viewBox,node.renderSize),id='clip-'+node.id;
  defs.push('<clipPath id="'+id+'" clipPathUnits="userSpaceOnUse">'+v.paths.map(p=>'<path d="'+pathString(p.commands)+'" fill-rule="'+p.fillRule+'" clip-rule="'+p.fillRule+'" transform="matrix('+p.matrix.join(' ')+')"/>').join('')+'</clipPath>');
  image='<image data-vector-image="true" href="'+escape(node.imageHref||'/'+fill.src)+'" x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'" preserveAspectRatio="none" clip-path="url(#'+id+')"/>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+v.viewBox.join(' ')+'" preserveAspectRatio="none" style="width:100%;height:100%;display:block;overflow:visible"><defs>'+defs.join('')+'</defs>'+image+paths.join('')+'</svg>';
}

export function importSVG(source){
 if(source.length>2e6)fail('SVG 文件最多 2 MB');if(/<!DOCTYPE|<!ENTITY/i.test(source))fail('SVG 不能包含 DTD 或实体声明');
 const doc=new DOMParser().parseFromString(source,'image/svg+xml'),svg=doc.documentElement;if(svg.localName!=='svg'||doc.querySelector('parsererror'))fail('SVG 文件格式不正确');
 const warnings=new Set(),paths=[],vb=(svg.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number);const width=parseFloat(svg.getAttribute('width'))||vb[2]||300,height=parseFloat(svg.getAttribute('height'))||vb[3]||150,viewBox=vb.length===4?vb:[0,0,width,height];
 const rules=[];for(const style of doc.querySelectorAll('style')){const sheet=new CSSStyleSheet();try{sheet.replaceSync(style.textContent);for(const rule of sheet.cssRules){if(rule.selectorText&&rule.style)rules.push(rule);else warnings.add('SVG 的媒体规则、字体及其他 CSS at-rule 未导入。');}if(/@import/i.test(style.textContent))warnings.add('外部 SVG 样式表未加载。');}catch{warnings.add('SVG 内部样式表有未解析的规则。');}}
 function value(el,key){let result=el.getAttribute(key)||'',best=-1;for(const rule of rules){try{if(!el.matches(rule.selectorText)||!rule.style.getPropertyValue(key))continue;const selector=rule.selectorText,score=(selector.match(/#/g)||[]).length*100+(selector.match(/[.\[:]/g)||[]).length*10+(selector.match(/(?:^|[\s>+~])\w/g)||[]).length+(rule.style.getPropertyPriority(key)?100000:0);if(score>=best){best=score;result=rule.style.getPropertyValue(key).trim();}}catch{warnings.add('部分 SVG CSS 选择器未解析。');}}const inline=el.style?.getPropertyValue(key);if(inline&&(el.style.getPropertyPriority(key)||best<100000))result=inline;return result;}
 const opacityValue=raw=>raw?.endsWith('%')?parseFloat(raw)/100:Number(raw||1);
 if(doc.querySelectorAll('*').length>3000)fail('SVG 元素过多');
 const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 function gradient(ref){const el=doc.getElementById(ref),g=defaultGradient(el?.localName==='radialGradient'?'radial':'linear');if(!el||!['linearGradient','radialGradient'].includes(el.localName))return null;if(el.getAttribute('gradientUnits')==='userSpaceOnUse'||el.hasAttribute('gradientTransform')){warnings.add('使用绝对坐标或变换的渐变暂不支持，已用默认填充替代。');return null;}
  const coord=(key,d)=>{const raw=el.getAttribute(key);return raw==null?d:raw.endsWith('%')?parseFloat(raw)/100:Number(raw);};g.start={x:coord('x1',0),y:coord('y1',0)};g.end={x:coord('x2',1),y:coord('y2',0)};g.cx=coord('cx',.5);g.cy=coord('cy',.5);g.radius=coord('r',.5);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');g.stops=[...el.querySelectorAll('stop')].map(stop=>{const raw=stop.getAttribute('offset')||'0',color=value(stop,'stop-color')||'#000000';ctx.fillStyle='#000000';ctx.fillStyle=safePaint(color);let hex=ctx.fillStyle;if(!/^#[a-f\d]{6}$/i.test(hex))hex='#000000';return {position:Math.min(1,Math.max(0,raw.endsWith('%')?parseFloat(raw)/100:Number(raw))),color:hex,opacity:opacityValue(value(stop,'stop-opacity'))};});if(g.stops.length<2)return null;return validateGradient(g);
 }
 function walk(el,inherited,matrix,opacity){
  const tag=el.localName;if(['defs','title','desc','metadata','style'].includes(tag))return;if(['script','foreignObject','image','use','text','animate','animateTransform','set','filter','clipPath','mask'].includes(tag)){warnings.add(`未导入 <${tag}>：仅导入静态矢量图形。`);return;}
  const style={...inherited};for(const key of ['color','fill','stroke','stroke-width','fill-opacity','stroke-opacity','fill-rule','stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-dashoffset','display','visibility']){const v=value(el,key);if(v)style[key]=v;}if(style.display==='none'||style.visibility==='hidden')return;
  if(tag==='svg'&&el!==svg)warnings.add('嵌套 SVG 的独立视口未保留。');
  for(const a of el.attributes)if(/^on/i.test(a.name)||/href/i.test(a.name))warnings.add('已忽略脚本事件和外部引用。');if(el.hasAttribute('filter')||el.hasAttribute('clip-path')||el.hasAttribute('mask'))warnings.add('滤镜、裁切和蒙版未保留。');
  const local=el.transform?.baseVal?.consolidate()?.matrix;if(local)matrix=mul(matrix,[local.a,local.b,local.c,local.d,local.e,local.f]);opacity*=opacityValue(value(el,'opacity'));
  let d='';const n=(key,fallback=0)=>Number(el.getAttribute(key)??fallback);
  if(tag==='path')d=el.getAttribute('d')||'';
  else if(tag==='rect'){const x=n('x'),y=n('y'),w=n('width'),h=n('height'),r=Math.min(n('rx',n('ry')),w/2,h/2);d=r?`M${x+r} ${y}H${x+w-r}Q${x+w} ${y} ${x+w} ${y+r}V${y+h-r}Q${x+w} ${y+h} ${x+w-r} ${y+h}H${x+r}Q${x} ${y+h} ${x} ${y+h-r}V${y+r}Q${x} ${y} ${x+r} ${y}Z`:`M${x} ${y}h${w}v${h}h${-w}Z`;}
  else if(tag==='circle'||tag==='ellipse'){const cx=n('cx'),cy=n('cy'),rx=n('rx',n('r')),ry=n('ry',n('r'));d=`M${cx+rx} ${cy}A${rx} ${ry} 0 1 1 ${cx-rx} ${cy}A${rx} ${ry} 0 1 1 ${cx+rx} ${cy}Z`;}
  else if(tag==='line')d=`M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
  else if(tag==='polygon'||tag==='polyline'){const pts=(el.getAttribute('points')||'').trim().split(/[ ,]+/).map(Number);if(pts.length%2||pts.length<4||!pts.every(Number.isFinite))fail('多边形坐标无效');d='M'+pts.slice(0,2).join(' ')+' '+pts.slice(2).reduce((s,v,i)=>s+(i%2?' '+v:' L'+v),'')+(tag==='polygon'?' Z':'');}
  else if(!['svg','g','a'].includes(tag)){warnings.add(`未支持的 SVG 元素：${tag}`);return;}
  if(d){
   const color=paint=>paint==='currentColor'?style.color||'#000000':paint;
   const resolvePaint=(raw,role)=>{
    let paint=color(raw||(role==='fill'?'#000000':'none')),g=null;
    // Only SVG-local gradient fragments are supported; no network fetches.
    const ref=paint.match(/^url\(\s*["']?#([\w.-]+)["']?\s*\)$/);
    if(ref){g=gradient(ref[1]);paint=role==='fill'?'#000000':'none';if(!g)warnings.add('未解析的'+(role==='fill'?'填充':'描边')+'渐变已使用安全替代色。');}
    else if(/url\s*\(/i.test(paint)){warnings.add('外部'+(role==='fill'?'填充':'描边')+'引用已移除。');paint='none';}
    return {paint:safePaint(paint),gradient:g};
   };
   const fill=resolvePaint(style.fill||'#000000','fill'),stroke=resolvePaint(style.stroke||'none','stroke');
   const dashRaw=(style['stroke-dasharray']||'none').trim(),dashOffsetRaw=(style['stroke-dashoffset']||'0').trim();
   const number=/^\+?(?:\d+\.?\d*|\.\d+)$/;
   const signedNumber=/^[+-]?(?:\d+\.?\d*|\.\d+)$/;
   let dash=[],dashOffset=0;
   if(dashRaw!=='none'&&dashRaw){
    const parts=dashRaw.split(/[\s,]+/).filter(Boolean);
    if(parts.length<=16&&parts.every(part=>number.test(part))&&parts.some(part=>Number(part)>0))dash=parts.map(Number);
    else warnings.add('虚线描边包含尚不支持的长度单位或语法，已改为实线。');
   }
   if(signedNumber.test(dashOffsetRaw))dashOffset=Number(dashOffsetRaw);
   else warnings.add('虚线偏移包含尚不支持的单位，已用 0 替代。');
   paths.push({name:el.id||tag,commands:parsePath(d),fill:fill.paint,stroke:stroke.paint,
    strokeWidth:parseFloat(style['stroke-width']||1),opacity,gradient:fill.gradient,strokeGradient:stroke.gradient,
    dash,dashOffset,matrix:[...matrix],fillRule:style['fill-rule']||'nonzero',
    lineCap:style['stroke-linecap']||'butt',lineJoin:style['stroke-linejoin']||'miter',
    fillOpacity:opacityValue(style['fill-opacity']),strokeOpacity:opacityValue(style['stroke-opacity'])});
  }
  for(const child of el.children)walk(child,style,matrix,opacity);
 }walk(svg,{},[1,0,0,1,0,0],1);if(!paths.length)fail('没有可编辑的 SVG 路径');
 const vector=validateVector({viewBox,paths});return {vector,width:Math.min(5000,Math.max(1,width)),height:Math.min(12000,Math.max(1,height)),warnings:[...warnings]};
}

export function reverseGradient(value){const g=structuredClone(value);for(const key of ['stops','opacityStops']){const list=g[key];if(!list)continue;g[key]=list.map((s,i)=>({...s,position:1-s.position,midpoint:i?1-(list[i-1].midpoint??.5):.5})).reverse();}return validateGradient(g);}
