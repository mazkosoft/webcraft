'use strict';
// Webcraft Lab98 path-edit.js and drawing.js pure path math, verified by SHA256.
const formalPathTools=(()=>{
/** Absolute SVG path operations; self-contained for serialization into the editing frame. */
function createPathEditor(){
 const lengths={M:2,L:2,C:6,Q:4,A:7,Z:0};
 const valid=commands=>{if(!Array.isArray(commands)||commands[0]?.type!=='M')throw Error('路径必须从起点开始');return commands.map(c=>{if(lengths[c?.type]===undefined||c.values?.length!==lengths[c.type]||!c.values.every(Number.isFinite))throw Error('路径命令无效');return {type:c.type,values:[...c.values]};});};
 const xy=c=>c.values.slice(-2),same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-8,lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 function scope(p,index){if(!Number.isInteger(index)||index<0||index>=p.length||p[index].type==='Z')throw Error('请选择一个有效锚点');let start=index;while(p[start].type!=='M')start--;let end=start+1;while(end<p.length&&!['M','Z'].includes(p[end].type))end++;return {start,end:end-1,closed:p[end]?.type==='Z',close:end};}
 function asCubic(p,index){const c=p[index],a=xy(p[index-1]),b=xy(c);if(c.type==='C')return;if(c.type==='A')throw Error('圆弧锚点请先转换为贝塞尔路径');if(c.type==='Q'){const q=c.values.slice(0,2);c.values=[...lerp(a,q,2/3),...lerp(b,q,2/3),...b];}else c.values=[...lerp(a,b,1/3),...lerp(a,b,2/3),...b];c.type='C';}
 function moveAnchor(commands,index,x,y){const p=valid(commands),s=scope(p,index);if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('锚点坐标无效');const old=xy(p[index]),dx=x-old[0],dy=y-old[1],incoming=p[index],outgoing=p[index+1];incoming.values.splice(incoming.values.length-2,2,x,y);
  if(incoming.type==='C'){incoming.values[2]+=dx;incoming.values[3]+=dy;}else if(incoming.type==='Q'){incoming.values[0]+=dx;incoming.values[1]+=dy;}
  if(outgoing&&index<s.end&&['C','Q'].includes(outgoing.type)){outgoing.values[0]+=dx;outgoing.values[1]+=dy;}
  if(s.closed&&index===s.start&&s.end>s.start&&same(xy(commands[s.end]),old)){const c=p[s.end];c.values.splice(c.values.length-2,2,x,y);if(c.type==='C'){c.values[2]+=dx;c.values[3]+=dy;}else if(c.type==='Q'){c.values[0]+=dx;c.values[1]+=dy;}}
  if(s.closed&&index===s.end&&same(old,xy(commands[s.start]))){p[s.start].values=[x,y];const c=p[s.start+1];if(['C','Q'].includes(c.type)){c.values[0]+=dx;c.values[1]+=dy;}}
  return p;
 }
 function setAnchorType(commands,index,type){const p=valid(commands);let s=scope(p,index);if(!['corner','smooth'].includes(type))throw Error('未知锚点类型');
  const startPoint=xy(p[s.start]);if(s.closed&&!same(xy(p[s.end]),startPoint)){p.splice(s.close,0,{type:'L',values:startPoint});s=scope(p,index);}
  if(s.closed&&index===s.end&&same(xy(p[index]),startPoint))index=s.start;
  const v=xy(p[index]),incoming=index===s.start?(s.closed?s.end:null):index,outgoing=index===s.start?(s.end>s.start?s.start+1:null):index<s.end?index+1:null;
  const a=incoming!==null?xy(p[incoming-1]):null,b=outgoing!==null?xy(p[outgoing]):null;
  for(const i of [incoming,outgoing])if(i!==null)asCubic(p,i);
  let direction=a&&b?[b[0]-a[0],b[1]-a[1]]:a?[v[0]-a[0],v[1]-a[1]]:b?[b[0]-v[0],b[1]-v[1]]:[1,0];const len=Math.hypot(...direction)||1;direction=direction.map(n=>n/len);
  if(incoming!==null){const distance=type==='corner'?0:Math.hypot(v[0]-a[0],v[1]-a[1])/3;p[incoming].values.splice(2,2,v[0]-direction[0]*distance,v[1]-direction[1]*distance);}
  if(outgoing!==null){const distance=type==='corner'?0:Math.hypot(v[0]-b[0],v[1]-b[1])/3;p[outgoing].values.splice(0,2,v[0]+direction[0]*distance,v[1]+direction[1]*distance);}
  return p;
 }
 // index identifies the anchor at the START of the segment to split.
 function insertAnchor(commands,index,t=.5){const p=valid(commands),s=scope(p,index);if(!Number.isFinite(t)||t<=0||t>=1)throw Error('细分位置必须在0到1之间');let next=index+1;if(index===s.end&&s.closed){p.splice(s.close,0,{type:'L',values:xy(p[s.start])});next=s.close;}const c=p[next];if(!c||!['L','C','Q','A'].includes(c.type))throw Error('该锚点后面没有可细分的路径段');if(c.type==='A')throw Error('Arc 圆弧暂不支持精确细分，请先转换贝塞尔路径');const a=xy(p[index]),b=xy(c);let left,right;
  if(c.type==='L'){left={type:'L',values:lerp(a,b,t)};right={type:'L',values:b};}
  else if(c.type==='Q'){const q=c.values.slice(0,2),aq=lerp(a,q,t),qb=lerp(q,b,t),m=lerp(aq,qb,t);left={type:'Q',values:[...aq,...m]};right={type:'Q',values:[...qb,...b]};}
  else{const v=c.values,q1=v.slice(0,2),q2=v.slice(2,4),p1=lerp(a,q1,t),p2=lerp(q1,q2,t),p3=lerp(q2,b,t),p4=lerp(p1,p2,t),p5=lerp(p2,p3,t),m=lerp(p4,p5,t);left={type:'C',values:[...p1,...p4,...m]};right={type:'C',values:[...p5,...p3,...b]};}
  p.splice(next,1,left,right);return p;
 }
 function removeAnchor(commands,index){const p=valid(commands),s=scope(p,index),duplicate=s.closed&&same(xy(p[s.end]),xy(p[s.start])),count=s.end-s.start+1-(duplicate?1:0);if(count<=(s.closed?3:2))throw Error('开放路径至少保留2个锚点，闭合路径至少保留3个锚点');if(duplicate&&index===s.end)index=s.start;
  if(index===s.start){const v=xy(p[index+1]);p[index+1]={type:'M',values:v};if(duplicate)p[s.end].values.splice(p[s.end].values.length-2,2,...v);}p.splice(index,1);return p;
 }
 function moveControl(commands,index,pair,x,y,{independent=false,snap=false}={}){const p=valid(commands),s=scope(p,index),c=p[index];if(!['C','Q'].includes(c.type)||!Number.isFinite(x)||!Number.isFinite(y)||!(c.type==='C'?[0,2]:[0]).includes(pair))throw Error('控制柄无效');const outgoing=c.type==='C'&&pair===0,anchor=outgoing?xy(p[index-1]):xy(c),old=c.values.slice(pair,pair+2),v=[x-anchor[0],y-anchor[1]];if(snap){const angle=Math.round(Math.atan2(v[1],v[0])/(Math.PI/4))*Math.PI/4,d=Math.hypot(...v);x=anchor[0]+Math.cos(angle)*d;y=anchor[1]+Math.sin(angle)*d;}let otherIndex=outgoing?index-1:index+1,otherPair=outgoing?2:0;if(outgoing&&otherIndex===s.start&&s.closed&&same(xy(p[s.end]),anchor))otherIndex=s.end;if(!outgoing&&index===s.end&&s.closed&&same(anchor,xy(p[s.start])))otherIndex=s.start+1;const other=p[otherIndex];if(!independent&&c.type==='C'&&other?.type==='C'){const a=[old[0]-anchor[0],old[1]-anchor[1]],b=[other.values[otherPair]-anchor[0],other.values[otherPair+1]-anchor[1]],len=Math.hypot(...a)*Math.hypot(...b);if(len>1e-8&&Math.abs(a[0]*b[1]-a[1]*b[0])/len<.02&&a[0]*b[0]+a[1]*b[1]<0){const distance=Math.hypot(...b),n=Math.hypot(x-anchor[0],y-anchor[1])||1;other.values.splice(otherPair,2,anchor[0]-(x-anchor[0])*distance/n,anchor[1]-(y-anchor[1])*distance/n);}}c.values.splice(pair,2,x,y);return p;}
 return {moveAnchor,setAnchorType,insertAnchor,removeAnchor,moveControl};
}

function parsePath(source){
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
const pathString=commands=>commands.map(c=>c.type+c.values.map(round).join(' ')).join(' ');
function pathPoints(commands){const points=[];commands.forEach((c,index)=>{const pairs=c.type==='C'?[0,2,4]:c.type==='Q'?[0,2]:c.type==='A'?[5]:c.type==='Z'?[]:[0];for(const pair of pairs)points.push({index,pair,x:c.values[pair],y:c.values[pair+1],kind:pair===pairs.at(-1)?'anchor':'control'});});return points;}
return {editor:createPathEditor(),parse:parsePath,string:pathString,points:pathPoints};
})();

/*
 * Draw and project the approved first native path/mask chain. The actual SVG
 * commands and anchor math use Webcraft's established drawing helpers above.
 * Author single open or closed line/cubic paths using the formal pen and path math.
 */
const editablePathEngine=formalPathTools.editor, pathScale=1000;
const legacyPeak='M4 90 L35 12 L57 62 L76 26 L96 90Z';
const pathNumber=n=>Math.round(n*1e3)/1e3;
function hasPathClosure(data){return data?.commands?.at?.(-1)?.type==='Z'}
function openNativePath(o){return o?.kind==='path'&&!!o.pathData&&!hasPathClosure(o.pathData)}
function pathGeometry(data){
 if(!data||Array.isArray(data)||Object.keys(data).join()!=='commands'||!Array.isArray(data.commands)||data.commands.length<2||data.commands.length>514)throw Error('路径数据无效');
 const end=data.commands.length-1,closed=hasPathClosure(data),unique=new Set(),length={M:2,L:2,C:6,Z:0};
 for(const [i,k] of data.commands.entries()){
  if(!k||Object.keys(k).length!==2||(i===0?k.type!=='M':closed&&i===end?k.type!=='Z':!['L','C'].includes(k.type))||!Array.isArray(k.values)||k.values.length!==length[k.type]||
     !k.values.every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=100000))throw Error('路径坐标或命令无效');
  if(k.type!=='Z')unique.add(k.values.slice(-2).join(','))
 }
 if(unique.size<(closed?3:2))throw Error(closed?'闭合路径至少三个不同的点':'开放路径至少两个不同的点');
 const result=formalPathTools.string(data.commands);formalPathTools.parse(result);return result
}

// A portable path is typed source data, never imported SVG/HTML markup.
// The old webpage SVG is a different output, even when it contains one path.
const pathSvgNS='http://www.w3.org/2000/svg';
const pathSvgDim=n=>Math.round(n*1e6)/1e6;
const pathSvgColor=s=>{
 const v=s?.trim().toLowerCase();
 if(!v||v==='black')return '#000000';
 if(v==='white')return '#ffffff';
 if(/^#[0-9a-f]{3}$/.test(v))return '#'+v.slice(1).replace(/./g,c=>c+c);
 if(/^#[0-9a-f]{6}$/.test(v))return v;
 throw Error('仅支持单闭合路径的纯色填充');
};
function pathSvgSpan(commands){
 const min=[0,0],max=[1000,1000];
 for(const c of commands)for(let i=0;i<c.values.length;i++){
  const axis=i%2,n=c.values[i];min[axis]=Math.min(min[axis],n);max[axis]=Math.max(max[axis],n)
 }
 return [min[0],min[1],max[0]-min[0],max[1]-min[1]]
}
// Unlike the control hull, these exact cubic extrema tell whether the source
// viewport intentionally clipped visible paint. Merely crossing with a handle
// must not reject an otherwise fully visible curve.
function pathSvgInside(commands){
 const edge=n=>n>=-.01&&n<=1000.01;
 let last=[0,0];
 for(const c of commands){
  if(c.type==='Z')continue;
  const end=c.values.slice(-2);
  if(!end.every(edge))return false;
  if(c.type==='C')for(let i=0;i<2;i++){
   const p=last[i],q=c.values[i],r=c.values[i+2],s=end[i];
   const a=-p+3*q-3*r+s,b=2*(p-2*q+r),k=q-p,delta=b*b-4*a*k;
   const roots=Math.abs(a)<1e-9?(Math.abs(b)>1e-9?[-k/b]:[]):delta<0?[]:[(-b+Math.sqrt(delta))/(2*a),(-b-Math.sqrt(delta))/(2*a)];
   for(const t of roots)if(t>0&&t<1){
    const u=1-t;
    if(!edge(u*u*u*p+3*u*u*t*q+3*u*t*t*r+t*t*t*s))return false
   }
  }
  last=end
 }
 return true
}
function pureClosedPathFields(v){
 return !!v&&v.kind==='path'&&hasPathClosure(v.pathData)&&!v.hidden&&v.opacity===100&&!v.rotation&&!v.shadow&&!v.stroke&&!v.r&&!v.clipPathRef&&
  v.link==null&&!v.hitOwner&&!v.motion&&!v.tapMotion&&(!v.mask||v.mask==='none')&&
  (!v.blend||v.blend==='normal')&&!paintList(v).some(l=>l.enabled)&&
  /^#[0-9a-f]{6}$/i.test(v.color)&&Number.isFinite(v.w)&&Number.isFinite(v.h)&&v.w>=1&&v.h>=1
}
// A reusable path may not paint outside the box that point placement tests.
function reusablePureClosedPath(v){
 if(!pureClosedPathFields(v)||v.maskArea||v.visitorToggle||v.placement?.id)return false;
 try{pathGeometry(v.pathData);return pathSvgInside(v.pathData.commands)}catch{return false}
}
function pureSvgSelection(){
 if(preview||bench||sel.length!==1)return null;
 const o=one();
 if(!o||o.kind!=='path'||!hasPathClosure(o.pathData)||descendantSet(sel).size!==1)return null;
 const v=resolved(o);
 if(!pureClosedPathFields(v)||pagePathModels(pg(),dev)?.has(o.id))return null;
 try{
  const d=pathGeometry(v.pathData),box=pathSvgSpan(v.pathData.commands),w=pathSvgDim(v.w*box[2]/1000),h=pathSvgDim(v.h*box[3]/1000);
  if(w>12000||h>12000||w*h>3.2e7)return null;
  return {d,box,w,h,color:v.color}
 }catch{return null}
}
function purePathXml(v){
 return '<svg xmlns="'+pathSvgNS+'" width="'+v.w+'" height="'+v.h+'" viewBox="'+v.box.join(' ')+'" preserveAspectRatio="none"><path d="'+v.d+'" fill="'+v.color+'"/></svg>'
}
function readPurePathSVG(source){
 const unsupported=()=>Error('仅支持纯色的单闭合 SVG 路径');
 if(typeof source!=='string'||source.length>2*1024*1024||/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(source))throw unsupported();
 const xml=new DOMParser().parseFromString(source,'image/svg+xml'),root=xml.documentElement;
 if(root?.namespaceURI!==pathSvgNS||root.localName!=='svg'||xml.querySelector('parsererror'))throw unsupported();
 if([...root.children].some(n=>n.localName==='foreignObject'&&n.namespaceURI===pathSvgNS))throw Error('这是网页快照；请用「可编辑路径 SVG」重新导出');
 const simple=n=>[...n.childNodes].every(c=>c.nodeType===1||c.nodeType===8||c.nodeType===3&&!c.textContent.trim());
 if(!simple(xml)||!simple(root)||root.children.length!==1)throw unsupported();
 const node=root.firstElementChild;
 if(node.namespaceURI!==pathSvgNS||node.localName!=='path'||node.children.length||!simple(node))throw unsupported();
 const attrs=(e,list)=>[...e.attributes].every(a=>list.includes(a.name)&&(!a.namespaceURI||a.name==='xmlns'&&a.value===pathSvgNS));
 if(!attrs(root,['xmlns','width','height','viewBox','preserveAspectRatio','version','role','id','fill'])||
    !attrs(node,['d','id','fill','stroke','fill-rule'])||
    root.hasAttribute('role')&&root.getAttribute('role')!=='img'||
    node.hasAttribute('stroke')&&node.getAttribute('stroke')!=='none'||
    node.hasAttribute('fill-rule')&&node.getAttribute('fill-rule')!=='nonzero')throw unsupported();
 const number=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
 const dimension=(key,fallback)=>{
  const value=root.getAttribute(key);
  if(value===null)return fallback;
  const n=value.trim().replace(/px$/,'');
  if(!number.test(n))throw unsupported();
  return +n
 };
 const raw=(root.getAttribute('viewBox')||'').trim().split(/[\s,]+/);
 if(root.hasAttribute('viewBox')&&(raw.length!==4||!raw.every(x=>number.test(x)&&Math.abs(+x)<=1e6)))throw unsupported();
 const vw=raw.length===4?+raw[2]:undefined,vh=raw.length===4?+raw[3]:undefined;
 const w=dimension('width',vw),h=dimension('height',vh);
 if(![w,h].every(n=>Number.isFinite(n)&&n>=1&&n<=12000)||w*h>3.2e7)throw unsupported();
 const [x,y,W,H]=vw===undefined?[0,0,w,h]:raw.map(Number);
 if(W<=0||H<=0)throw unsupported();
 const aspect=root.getAttribute('preserveAspectRatio')?.trim()||'xMidYMid meet';
 if(!['none','xMidYMid','xMidYMid meet'].includes(aspect))throw unsupported();
 const meet=Math.min(w/W,h/H),sx=aspect==='none'?w/W:meet,sy=aspect==='none'?h/H:meet,ax=(w-W*sx)/2,ay=(h-H*sy)/2;
 const original=formalPathTools.parse(node.getAttribute('d')||'');if(!hasPathClosure({commands:original}))throw unsupported();pathGeometry({commands:original});
 const commands=original.map(c=>({type:c.type,values:c.values.map((n,i)=>i%2?((n-y)*sy+ay)*1000/h:((n-x)*sx+ax)*1000/w)}));
 const pathData={commands};pathGeometry(pathData);
 if(!pathSvgInside(commands))throw Error('SVG 路径在原画幅中有裁切，暂不转换');
 return {w,h,color:pathSvgColor(node.getAttribute('fill')??root.getAttribute('fill')),pathData}
}


// Lab98 pen segments use the prior outgoing and next incoming tangent,
// including a real final segment to the first point when closure has handles.
const hasPenHandle=(p,side)=>p[side]&&Math.hypot(p[side].x-p.x,p[side].y-p.y)>.001;
function penCommands(points,closed,xy=(x,y)=>[x,y]){
 const [first]=points,commands=[{type:'M',values:xy(first.x,first.y)}];
 const segment=(a,b,closing)=>{
  if(hasPenHandle(a,'out')||hasPenHandle(b,'in')){
   const out=a.out||a,inc=b.in||b;commands.push({type:'C',values:[...xy(out.x,out.y),...xy(inc.x,inc.y),...xy(b.x,b.y)]})
  }else if(!closing)commands.push({type:'L',values:xy(b.x,b.y)})
 };
 for(let i=1;i<points.length;i++)segment(points[i-1],points[i],false);
 if(closed){segment(points.at(-1),first,true);commands.push({type:'Z',values:[]})}
 return commands
}
function pathGeometryFromPoints(points,closed=true){
 if(!Array.isArray(points)||points.length<(closed?3:2)||points.length>512)throw Error('无效画布点');
 const hull=points.flatMap(q=>[q,q?.in,q?.out].filter(Boolean));
 if(points.some(q=>!q)||hull.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y)))throw Error('无效画布点');
 let x=Math.min(...hull.map(p=>p.x)),y=Math.min(...hull.map(p=>p.y));
 let w=Math.max(...hull.map(p=>p.x))-x,h=Math.max(...hull.map(p=>p.y))-y;
 if(closed&&(w<1||h<1))throw Error('至少画出一点宽度和高度');
 if(!closed){if(w<1){x-=(1-w)/2;w=1}if(h<1){y-=(1-h)/2;h=1}}
 const pathData={commands:penCommands(points,closed,(a,b)=>[pathNumber((a-x)*pathScale/w),pathNumber((b-y)*pathScale/h)])};
 pathGeometry(pathData);return {x:pathNumber(x),y:pathNumber(y),w:pathNumber(w),h:pathNumber(h),pathData}
}
function pathRefShape(ref){
 return !!(ref&&typeof ref==='object'&&!Array.isArray(ref)&&Object.keys(ref).length===1&&Object.hasOwn(ref,'id')&&
   (ref.id===null||typeof ref.id==='string'&&/^[a-z0-9-]{1,80}$/i.test(ref.id)&&!['prototype','constructor'].includes(ref.id.toLowerCase())))
}
function editablePathShape(o){
 if(o?.kind!=='path'||!o.pathData)return false;
 try{pathGeometry(o.pathData);return true}catch{return false}
}
function maskSourceShape(o){return hasPathClosure(o?.pathData)&&editablePathShape(o)}
function vectorTransform(r){
 if(!r||![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<=0||r.h<=0)return null;
 const theta=(r.rotation||0)*Math.PI/180;
 return {w:r.w,h:r.h,c:Math.cos(theta),s:Math.sin(theta),cx:r.x+r.w/2,cy:r.y+r.h/2}
}
// Same projected screen and page coordinate space; source and target roll/pan
// in the editor never leak into the saved mask geometry.
function maskCommandsInTarget(source,target){
 const from=vectorTransform(source),to=vectorTransform(target);
 if(!from||!to||!maskSourceShape(source))return null;
 const mapPoint=([x,y])=>{
  const ox=(x/pathScale-.5)*from.w,oy=(y/pathScale-.5)*from.h;
  const worldX=from.cx+from.c*ox-from.s*oy,worldY=from.cy+from.s*ox+from.c*oy,dx=worldX-to.cx,dy=worldY-to.cy;
  return [pathNumber(pathScale*((to.c*dx+to.s*dy)/to.w+.5)),pathNumber(pathScale*((-to.s*dx+to.c*dy)/to.h+.5))]
 };
 return source.pathData.commands.map(k=>{const values=[];for(let i=0;i<k.values.length;i+=2)values.push(...mapPoint(k.values.slice(i,i+2)));return {type:k.type,values}})
}
const hiddenVectorMask='mask-image:linear-gradient(transparent,transparent);mask-mode:alpha;mask-size:100% 100%;mask-repeat:no-repeat;';
function pathMaskStyle(target,source){
 if(!target?.clipPathRef)return '';
 try{
  if(!pathRefShape(target.clipPathRef)||target.kind!=='image')return hiddenVectorMask;
  const c=maskCommandsInTarget(source,target);
  if(!c||c.some(k=>k.values.some(n=>!Number.isFinite(n)||Math.abs(n)>1e7)))return hiddenVectorMask;
  // Mirrors formal visual-mask's isolated alpha SVG, with a constrained
  // typed path and normalized local geometry instead of CSS/state strings.
  const d=formalPathTools.string(c),image='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none"><path d="'+d+'" fill="white"/></svg>';
  return 'mask-image:url('+'data:image/svg+xml,'+encodeURIComponent(image).replace(/'/g,'%27').replace(/\(/g,'%28').replace(/\)/g,'%29')+');mask-mode:alpha;mask-size:100% 100%;mask-repeat:no-repeat;'
 }catch{return hiddenVectorMask}
}
function pagePathModels(p,d,w=width(d),live=false){
 const refs=new Set(boardScene(p,d,w).map(o=>o.clipPathRef?.id).filter(Boolean));
 if(!refs.size)return null;
 const vector=new Map();
 for(const o of boardScene(p,d,w))if(refs.has(o.id)&&maskSourceShape(o))vector.set(o.id,vectorLayer(resolved(o,d,w),d,live));
 return vector
}
function pathMarkup(v,fill,stroke,w,cap,join,dash,defs=''){
 const known=v.pathData?pathGeometry(v.pathData):legacyPeak,n=v.pathData?pathScale:100;
 return '<svg viewBox="0 0 '+n+' '+n+'" preserveAspectRatio="none" width="100%" height="100%" ' + (v.pathData?'style="overflow:visible" ':'') + 'aria-hidden="true">'+(defs?'<defs>'+defs+'</defs>':'')+'<path d="'+known+'" vector-effect="non-scaling-stroke" fill="'+esc(fill)+'" stroke="'+esc(stroke)+'" stroke-width="'+Number(w)+'" stroke-linecap="'+esc(cap)+'" stroke-linejoin="'+esc(join)+'" stroke-dasharray="'+dash+'"/></svg>'
}



// The first native compound is still one picture layer and one site image.
const svgCompoundType='webcraft-svg-two-closed-paths-1',svgPathSetType='webcraft-svg-closed-path-set-1',svgContourSetType='webcraft-svg-editable-contours-1',svgMaxEditablePaths=8;
const svgCompoundId=i=>'path-'+(i+1);
const svgExact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const svgPairSize=(w,h)=>[w,h].every(n=>Number.isFinite(n)&&n>=1&&n<=12000)&&w*h<=3.2e7;
const hasSvgCompound=o=>!!o&&Object.hasOwn(o,'svgCompound');
const editableVectorIdentity=o=>o?.kind==='image'&&(hasSvgCompound(o)||!!linkedVectorModel(o));
// A linked vector has one editable source in the existing part definition.
// Occurrences contribute path-ID colors only; drawing and export use the
// same generated SVG, not an independently stored copy of its geometry.
const linkedVectorModel=(o,p=doc)=>o?.kind==='image'&&o.part?p.parts?.[o.part]?.source?.svgCompound:null;
const hasLinkedVectorParts=p=>Object.values(p?.parts||{}).some(def=>Object.hasOwn(def?.source||{},'svgCompound'));
const linkedVectorProject=p=>!p.custom&&hasCompoundSvgSchema(p)&&!separateBoards(p)&&
 (p.schema===baseProjectSchema(p)||p.schema===frameAxisSchema&&p.frameAxisBase===baseProjectSchema(p));
const vectorDefinitionCache=new WeakMap();
function linkedVectorEffective(model,colors){
 let record=vectorDefinitionCache.get(model);
 if(!record){record={native:compoundSvgSource(model),locals:new WeakMap()};vectorDefinitionCache.set(model,record)}
 if(!colors)return {svgCompound:model,source:record.native};
 let resolved=record.locals.get(colors);
 if(!resolved){
  const svgCompound={...model,paths:model.paths.map(path=>Object.hasOwn(colors,path.id)?{...path,fill:colors[path.id]}:path)};
  resolved={svgCompound,source:compoundSvgSource(svgCompound)};
  record.locals.set(colors,resolved)
 }
 return resolved
}
function linkedVectorGeometry(o,keys,phone=false){
 return o&&Object.keys(o).every(k=>keys.includes(k))&&[o.x,o.y,o.w,o.h].every(Number.isFinite)&&o.w>0&&o.h>0&&
  (!o.variants||!Array.isArray(o.variants)&&Object.entries(o.variants).every(([d,v])=>/^[012]$/.test(d)&&v&&!Array.isArray(v)&&
    Object.entries(v).every(([k,x])=>d==='2'&&(phone==='axis'&&k==='frameAxis'&&(x==='free'||!!orderedPhoneAxis(x)?.keepText)||
    phone==='type'&&(k==='size'&&Number.isFinite(x)&&x>=4&&x<=650||k==='lh'&&Number.isFinite(x)&&x>=1&&x<=1000))||
    ['x','y','w','h'].includes(k)&&Number.isFinite(x)&&(k==='x'||k==='y'||x>0))))
}
const vectorFamilyGeometry='id part parent kind name x y w h opacity rotation r color placement variants'.split(' ');
function linkedVectorShell(o,phone=false){
 return linkedVectorGeometry(o,[...vectorFamilyGeometry,'contentFrame'],phone&&'axis')&&o.kind==='frame'&&!o.parent&&o.contentFrame===true&&
  o.color==='transparent'&&o.opacity===100&&!o.r&&!o.rotation&&!o.placement?.id
}
function vectorPartDefinition(p,key){
 const root=p.parts?.[key],tree=root?.tree,frame=Array.isArray(tree)&&tree.find(n=>n?.part===key);
 if(!root||Object.keys(root).sort().join(',')!=='name,root,source,tree'||root.root!==key||!linkedVectorShell(frame)||tree.length<3||tree.length>10||
    !svgExact(root.source,['link'])||root.source.link!=null||
    new Set(tree.map(n=>n?.id)).size!==tree.length||new Set(tree.map(n=>n?.part)).size!==tree.length)return null;
 const leaf=tree.filter(o=>o?.kind==='image');
 if(leaf.length!==1||!linkedVectorModel(leaf[0],p)||tree.some(o=>o!==frame&&(!o||o.parent!==frame.id||!['image','text'].includes(o.kind)||
    p.parts?.[o.part]?.root!==key||ownVectorMember(o,p.parts[o.part],o===leaf[0],true)===false)))return null;
 return {root,tree,frame,leaf:leaf[0]}
}
function ownVectorMember(o,def,image,original=false){
 if(!def?.source||o.opacity!==100||o.rotation||o.placement?.id)return false;
 if(image){
  if(!linkedVectorGeometry(o,[...vectorFamilyGeometry,'fit','focus','focusY','local'])||o.r||
     o.fit!=='contain'||(o.focus??50)!==50||(o.focusY??50)!==50||
     !svgExact(def.source,['link','svgCompound'])||def.source.link!=null)return false;
  if(!o.local)return true;
  const colors=o.local.svgPathFills;
  return !original&&svgExact(o.local,['svgPathFills'])&&colors&&typeof colors==='object'&&!Array.isArray(colors)&&
   Object.keys(colors).length>0&&Object.entries(colors).every(([k,value])=>def.source.svgCompound.paths.some(path=>path.id===k)&&
    typeof value==='string'&&/^#[0-9a-f]{6}$/.test(value))
 }
 // Use the existing ordinary text appearance/geometry and local text fields,
 // not external action, links, mask or photo dependencies inside the unit.
 return linkedVectorGeometry(o,[...vectorFamilyGeometry,'text','size','lh','spacing','weight','font','align','paragraph','pointFit','italic','underline','bg','local'],!original&&'type')&&
  typeof o.text==='string'&&svgExact(def.source,['link','text'])&&typeof def.source.text==='string'&&def.source.link==null&&
  (!o.local||!original&&svgExact(o.local,['text'])&&typeof o.local.text==='string')&&
  [o.size,o.lh].every(n=>Number.isFinite(n)&&n>0)
}
function linkedVectorAfterLink(project,page,frame,id){
 if(!frame?.part||!id||id===frame.id)return null;
 const links=page.layers.filter(o=>o.id===id),o=links[0];
 if(links.length!==1||o.kind!=='text'||o.parent||o.locked||!treeNative(o)||
    typeof o.text!=='string'||!o.text.trim()||o.text.length>400||!Number.isInteger(o.link)||
    !project.pages[o.link]||project.pages[o.link].id===page.id||
    Object.values(o.variants||{}).some(v=>Object.hasOwn(v,'link'))||
    page.groups?.some(g=>g.members.some(k=>k===id))||
    page.layers.some(n=>n.parent===id||n!==frame&&nativePhoneRule(n)?.afterLink===id||
      clipboardStates(n).some(v=>clipboardInternalRefs(v).includes(id))))return null;
 return o
}
function linkedVectorPhoneRows(project,page,frame,rule=null){
 if(!linkedVectorProject(project)||!frame?.part||!linkedVectorShell(frame,true)||page.sizes?.[3]||page.art||
    page.groupMasks?.length||page.nestedClipGroup)return null;
 const family=vectorPartDefinition(project,frame.part);if(!family)return null;
 const rows=page.layers.filter(o=>o.parent===frame.id),ids=new Set(rows.map(o=>o.id)),keys=new Set(rows.map(o=>o.part));
 if(rows.length<2||rows.length>4||rows.length!==family.tree.length-1||ids.size!==rows.length||keys.size!==rows.length||
    rows.some(o=>!family.tree.some(a=>a.id!==family.frame.id&&a.part===o.part&&a.kind===o.kind)||
     !ownVectorMember(o,project.parts[o.part],o.part===family.leaf.part)||page.layers.some(n=>n.parent===o.id))||
    rule&&(rule.axis!=='column'||rule.order.length!==rows.length||rule.order.some(id=>!ids.has(id))||
    rule.afterLink&&!linkedVectorAfterLink(project,page,frame,rule.afterLink)))return null;
 ids.add(frame.id);
 if(page.groups?.some(g=>g.members.some(id=>ids.has(id)))||page.layers.some(n=>
    clipboardStates(n).some(v=>clipboardInternalRefs(v).some(id=>ids.has(id)))))return null;
 return rows
}
function validateLinkedVectorParts(p){
 const sources=new WeakSet(),colors=new WeakSet(),images=new WeakSet(),roots=new Map(),vectorKeys=Object.entries(p.parts||{}).filter(([,def])=>Object.hasOwn(def?.source||{},'svgCompound'));
 const fail=()=>{throw Error('关联矢量需要原版闭合轮廓、同一普通框及有效的本处路径填色。未修改原稿。')};
 if(!vectorKeys.length)return {sources,colors,images};
 if(!linkedVectorProject(p))fail();
 for(const [key,def] of vectorKeys){
  if(!def.root||roots.has(def.root))fail();
  const family=vectorPartDefinition(p,def.root);if(!family||family.leaf.part!==key)fail();
  const model=def.source.svgCompound;
  if(model?.type===svgContourSetType&&!hasContourSvgSchema(p)||model?.type===svgPathSetType&&!hasPathSetSvgSchema(p))fail();
  try{staticSvgImage.verify(compoundSvgSource(model))}catch{fail()}
  roots.set(def.root,family);sources.add(def.source)
 }
 for(const page of p.pages){
  if(!Array.isArray(page.layers))fail();
  const known=new Set();
  for(const frame of page.layers){
   const family=roots.get(frame.part);if(!family)continue;
   if(!linkedVectorShell(frame,true)||nativePhoneRule(frame)&&!linkedVectorPhoneRows(p,page,frame,nativePhoneRule(frame)))fail();
   const children=page.layers.filter(n=>n.parent===frame.id),set=new Set(children.map(n=>n.part));
   if(children.length!==family.tree.length-1||set.size!==children.length||children.some(o=>
     !family.tree.some(seed=>seed!==family.frame&&seed.part===o.part&&seed.kind===o.kind)||
     !ownVectorMember(o,p.parts[o.part],o.part===family.leaf.part)||page.layers.some(n=>n.parent===o.id)))fail();
   if(page.groups?.some(g=>g.members.some(id=>id===frame.id||children.some(n=>n.id===id))))fail();
   known.add(frame);for(const n of children){
    known.add(n);
    if(n.part===family.leaf.part){images.add(n);if(n.local)colors.add(n.local)}
   }
  }
  const ids=new Set();
  for(const n of known){if(ids.has(n.id)||page.layers.filter(o=>o.id===n.id).length!==1)fail();ids.add(n.id)}
  if(page.layers.some(n=>roots.has(p.parts?.[n.part]?.root)&&!known.has(n)||
     [n,...Object.values(n.variants||{})].some(v=>clipboardInternalRefs(v).some(id=>ids.has(id)))))fail()
 }
 return {sources,colors,images}
}
function vectorPartCreationCandidate(o,p=pg()){
 if(o?.kind!=='frame'||!linkedVectorProject(doc)||!linkedVectorShell(o))return null;
 const kids=p.layers.filter(n=>n.parent===o.id),first=kids.find(hasSvgCompound);
 if(!first||!framedCompoundPicture(first,p))return null;
 return kids.every(n=>n===first||ownVectorMember(n,{source:{link:null,text:n.text}},false,true))?first:null
}
function vectorMasterRole(o){
 if(!bench||!partEdit||partEdit.geometry||partEdit.context.scope!=='all'||!hasSvgCompound(o))return false;
 const family=vectorPartDefinition(partEdit.context.doc,partEdit.key);
 return !!family&&o.id===family.leaf.id&&o.parent===family.frame.id
}
function vectorInstanceRole(o){
 if(!o?.part||bench||partEdit||!linkedVectorModel(o))return false;
 const root=items().find(n=>n.id===o.parent),family=root&&vectorPartDefinition(doc,root.part);
 return !!family&&family.leaf.part===o.part&&ownVectorMember(o,doc.parts[o.part],true)
}
const compoundEditorSource=o=>linkedVectorModel(o)?componentValues(o).source:o?.source;
function setLocalVectorFill(o,key,hex){
 const original=linkedVectorModel(o),path=original.paths.find(path=>path.id===key),values={...o.local?.svgPathFills};
 if(hex===path.fill)delete values[key];else values[key]=hex;
 if(Object.keys(values).length)o.local={svgPathFills:values};else delete o.local
}

function compoundContour(data){
 if(!svgExact(data,['commands'])||!hasPathClosure(data))throw Error('矢量仅支持闭合路径');
 const d=pathGeometry(data);
 if(!pathSvgInside(data.commands))throw Error('矢量轮廓不能越过原图幅');
 return d
}

// Only bounded closed M/L/C contours are stored. The formal editor still
// edits one contour at a time, with the source SVG fill rule retained.
function splitSvgContours(commands){
 if(!Array.isArray(commands)||commands.length>2000)throw Error('矢量轮廓命令超出范围');
 const out=[];let current=null;
 for(const k of commands){
  if(k?.type==='M'){if(current)throw Error('内外轮廓必须分别闭合');current=[]}
  if(!current)throw Error('轮廓没有起点');
  current.push(k);
  if(k.type==='Z'){out.push({commands:current});current=null}
 }
 if(current||out.length<1||out.length>6)throw Error('轮廓未闭合或数量超出范围');
 return out
}
function svgSourceContour(data){
 let previous=null;
 let commands=data.commands.map(k=>{
  let n=k;
  if(k.type==='Q'&&previous){
   const [cx,cy,x,y]=k.values,[a,b]=previous;
   n={type:'C',values:[a+2*(cx-a)/3,b+2*(cy-b)/3,x+2*(cx-x)/3,y+2*(cy-y)/3,x,y]}
  }
  if(n.type!=='Z')previous=n.values.slice(-2);
  return n
 });
 const distinct=new Set(commands.filter(k=>k.type!=='Z').map(k=>k.values.slice(-2).join(',')));
 if(distinct.size===2){
  const i=commands.findIndex(k=>k.type==='C');
  if(i>0)commands=editablePathEngine.insertAnchor(commands,i-1,.5)
 }
 pathGeometry({commands});return commands
}
const svgPartRule=part=>part.rule||'nonzero';
function expandedContourD(data){return splitSvgContours(data.commands).map(compoundContour).join(' ')}
function compoundPartD(part,scaled=null){
 let d;
 if(scaled){
  d=part.rule?splitSvgContours(scaled.commands).map(pathGeometry).join(' '):pathGeometry(scaled)
 }else d=part.rule?expandedContourD(part.data):compoundContour(part.data);
 return '<path fill="'+part.fill+'"'+(part.rule?' fill-rule="'+part.rule+'"':'')+' d="'+d+'"/>'
}
function chosenSvgContour(o,edit=pathEditing){
 const part=currentCompound(o,edit).paths[edit.index];
 return part.rule?splitSvgContours(part.data.commands)[edit.contour||0]:part.data
}
function chooseCompoundContour(i){
 const o=one(),edit=pathEditing;
 if(punchedPath(o)&&!pathEditingLayer(o)&&(i===0||i===1))return startCompoundPathEdit(o,i);
 if(edit?.authority!=='compound'||!pathEditingLayer(o)||!Number.isInteger(i)||i<0)return;
 const part=currentCompound(o,edit).paths[edit.index];
 if(!part.rule||!splitSvgContours(part.data.commands)[i])return;
 pathGesture=null;edit.contour=i;edit.point=null;render();$('[data-a="compoundContour:'+i+'"]')?.focus({preventScroll:true})
}

function compoundSvgText(v){
 if(!svgExact(v,['type','frame','paths'])||!svgExact(v.frame,['w','h'])||
    !svgPairSize(v.frame.w,v.frame.h)||!Array.isArray(v.paths))throw Error('可编辑矢量格式无效');
 const count=v.paths.length,legacy=v.type===svgCompoundType,extra=v.type===svgContourSetType;
 if(legacy?count!==2:extra?count<1||count>svgMaxEditablePaths:v.type!==svgPathSetType||count<3||count>svgMaxEditablePaths)throw Error('可编辑矢量格式无效');
 if(!legacy&&v.paths.reduce((n,part)=>n+(Array.isArray(part?.data?.commands)?part.data.commands.length:0),0)>2000)
  throw Error('可编辑矢量命令超过数量限制');
 const paths=v.paths.map((part,i)=>{
  if(!svgExact(part,extra?['id','fill','data','rule']:['id','fill','data'])||extra&&!['evenodd','nonzero'].includes(part.rule)||part.id!==svgCompoundId(i)||typeof part.fill!=='string'||!/^#[0-9a-f]{6}$/.test(part.fill))
   throw Error('矢量路径身份、顺序或填充无效');
  return compoundPartD(part)
 });
 return '<svg xmlns="'+pathSvgNS+'" width="'+v.frame.w+'" height="'+v.frame.h+'" viewBox="0 0 1000 1000" preserveAspectRatio="none">'+paths.join('')+'</svg>'
}
const compoundSvgSource=v=>'data:image/svg+xml;base64,'+btoa(compoundSvgText(v));
function portableCompoundSvgSelection(){
 if(preview||bench||master||partEdit||sel.length!==1)return null;
 const o=one();
 if(!hasSvgCompound(o)||o.kind!=='image'||resolved(o).hidden)return null;
 try{
  const model=o.svgCompound,{w,h}=model.frame;
  if(o.source!==compoundSvgSource(model))return null;
  // Editor files are stored in a square normalized space; carry coordinates
  // into a proportional viewBox for interoperable SVG import without page styles.
  const content=model.paths.map(part=>{const {data}=part;
   const commands=data.commands.map(({type,values})=>({type,values:values.map((x,i)=>pathSvgDim(x*(i%2?h:w)/pathScale))}));
   return compoundPartD(part,{commands});
  }).join('');
  const svg='<svg xmlns="'+pathSvgNS+'" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+content+'</svg>';
  const restored=compoundSvgTemplate('data:image/svg+xml;base64,'+btoa(svg));
  if(!restored||restored.type!==model.type||restored.paths.length!==model.paths.length)return null;
  if(!model.paths.every((part,i)=>{
   const received=restored.paths[i],commands=part.data.commands;
   return received.id===part.id&&received.fill===part.fill&&received.rule===part.rule&&received.data.commands.length===commands.length&&commands.every((c,j)=>{
    const t=received.data.commands[j];return c.type===t.type&&c.values.length===t.values.length&&c.values.every((x,k)=>Math.abs(x-t.values[k])<=.002)
   })
  }))return null;
  return svg
 }catch{return null}
}

let lastCompoundSource,lastCompoundTemplate;
function compoundSvgTemplate(source){
 if(source===lastCompoundSource)return lastCompoundTemplate;
 lastCompoundSource=source;lastCompoundTemplate=null;
 if(!staticSvgImage.is(source))return null;
 try{
  // Reuse the existing preservation gate, its exact-byte XML scanner and browser cross-check.
  const {tree,measure}=staticSvgImage.prepareStrokeCopy(source),root=tree.root;
  const safe=(n,tag,attrs)=>n?.qualifiedName===tag&&n.namespaceURI===pathSvgNS&&n.attributes.every(a=>attrs.includes(a.name))&&!n.textContent?.trim();
  const count=root.children.length;
  if(count<1||count>svgMaxEditablePaths||tree.list.length!==count+1||!safe(root,'svg',['xmlns','viewBox','width','height','preserveAspectRatio']))return null;
  const numeral=s=>s!=null&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim())?Number(s):NaN;
  const box=root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(numeral);
  if(box?.length!==4||box.some(n=>!Number.isFinite(n)||Math.abs(n)>1e6))return null;
  const [x,y,nw,nh]=box,W=root.getAttribute('width'),H=root.getAttribute('height');
  if(nw<=0||nh<=0||(W===null)!==(H===null))return null;
  const w=W===null?nw:numeral(W),h=H===null?nh:numeral(H),a=root.getAttribute('preserveAspectRatio')?.trim()||'xMidYMid meet';
  if(!svgPairSize(w,h)||w!==measure.width||h!==measure.height||Math.abs(w*nh-h*nw)>1e-9*Math.max(w*nh,h*nw)||!['xMidYMid','xMidYMid meet'].includes(a))return null;
  const inputs=root.children.map(n=>formalPathTools.parse(n.getAttribute('d')||''));
  const extra=root.children.some((n,i)=>n.getAttribute('fill-rule')==='evenodd'||inputs[i].filter(k=>k.type==='M').length>1);
  if(count===1&&!extra)return null;
  const paths=root.children.map((n,i)=>{
   const fill=n.getAttribute('fill'),stroke=n.getAttribute('stroke'),rule=n.getAttribute('fill-rule');
   if(!safe(n,'path',['d','fill','stroke','fill-rule'])||n.children.length||!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(fill||'')||
      stroke!==null&&stroke!=='none'||rule!==null&&!['evenodd','nonzero'].includes(rule))throw Error('不是受支持的纯色闭合路径');
   const commands=extra?splitSvgContours(inputs[i]).flatMap(svgSourceContour):inputs[i];if(!extra)pathGeometry({commands});
   if(commands.at(-1)?.type!=='Z')throw Error('路径未闭合');
   return {id:svgCompoundId(i),fill:pathSvgColor(fill),...(extra?{rule:rule||'nonzero'}:{}),data:{commands:commands.map(c=>({type:c.type,values:c.values.map((p,j)=>j%2?(p-y)*1000/nh:(p-x)*1000/nw)}))}}
  });
  const data={type:extra?svgContourSetType:count===2?svgCompoundType:svgPathSetType,frame:{w,h},paths};compoundSvgText(data);
  return lastCompoundTemplate=data
 }catch{return null}
}
function compoundPicture(o){
 const instance=vectorInstanceRole(o),origin=vectorMasterRole(o),source=compoundEditorSource(o);
 if(o?.kind!=='image'||o.parent&&!instance&&!origin&&!framedCompoundPicture(o,pg())||o.part&&!instance||o.style||o.locked||master||bench&&!origin||preview||compare||
    separateBoards()||sel.length!==1||sel[0]!==o.id||!staticSvgImage.is(source)||
    Object.values(o.variants||{}).some(v=>Object.hasOwn(v||{},'source')))return false;
 const v=resolved(o);
 return !v.hidden&&v.opacity>0&&v.fit==='contain'&&!v.clipPathRef&&(!v.mask||v.mask==='none')&&
  (v.focus??50)===50&&(v.focusY??50)===50&&!!(v.svgCompound||compoundSvgTemplate(source))
}
const compoundEditable=o=>scope==='all'&&compoundPicture(o);
// Author two native outlines in the same normalized coordinate system as
// imported contours. Only the rendered cache is SVG. No source layers survive.
const punchGeometry=(()=>{
 const cmd=(type,...values)=>({type,values:values.map(pathSvgDim)});
 function outline(o,box){
  if(o.kind==='path'){
   if(o!==box||!editablePathShape(o)||!hasPathClosure(o.pathData)||
      o.pathData.commands.some(k=>!['M','L','Z'].includes(k.type)))throw Error('外形请用闭合直线路径、矩形或椭圆');
   compoundContour(o.pathData);return clone(o.pathData.commands)
  }
  const x=(o.x-box.x)*pathScale/box.w,y=(o.y-box.y)*pathScale/box.h,
        w=o.w*pathScale/box.w,h=o.h*pathScale/box.h;
  if(o.kind==='rect')return [cmd('M',x,y),cmd('L',x+w,y),cmd('L',x+w,y+h),cmd('L',x,y+h),cmd('Z')];
  // Eight tangent cubics. The maximum radial error is below 0.000005 R.
  const step=Math.PI/4,k=4/3*Math.tan(step/4),p=(i,t=0)=>{
   const a=(i%8)*step-Math.PI/2,c=Math.cos(a),s=Math.sin(a);
   return [x+w*(1+c-t*s)/2,y+h*(1+s+t*c)/2]
  };
  return [cmd('M',...p(0)),...Array.from({length:8},(_,i)=>cmd('C',...p(i,k),...p(i+1,-k),...p(i+1))),cmd('Z')]
 }
 // Bound the actual curves by chord tubes, including near-tangencies. This
 // polyline is only used for safety tests; the editable curves stay cubic.
 const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 function distance(p,a,b){
  const x=b[0]-a[0],y=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);
  return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t)
 }
 function polygon(commands){
  const pts=[];
  function cubic(a,b,c,d,depth=0){
   if(pts.length>1024||depth>12)throw Error('轮廓过于复杂，未更改');
   if(Math.max(distance(b,a,d),distance(c,a,d))<=.04){pts.push(d);return}
   const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),u=mid(ab,bc),v=mid(bc,cd),m=mid(u,v);
   cubic(a,ab,u,m,depth+1);cubic(m,v,cd,d,depth+1)
  }
  for(const {type,values:q} of commands){
   if(type==='C')cubic(pts.at(-1),q.slice(0,2),q.slice(2,4),q.slice(-2));
   else if(type!=='Z')pts.push(q)
  }
  if(pts.at(-1).every((n,i)=>n===pts[0][i]))pts.pop();
  return pts
 }
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 // Margin covers both flattening envelopes, ellipse approximation and
 // serialization rounding. Reject uncertain fits rather than change the art.
 const gap=.12;
 function meet(a,b,c,d){
  for(let k=0;k<2;k++)if(Math.max(a[k],b[k])+gap<Math.min(c[k],d[k])||Math.max(c[k],d[k])+gap<Math.min(a[k],b[k]))return false;
  return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0||
   Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))<=gap
 }
 function simple(p){
  const n=p.length;
  for(let i=0;i<n;i++){
   const a=p[i],b=p[(i+1)%n],c=p[(i+2)%n];
   if(Math.hypot(a[0]-b[0],a[1]-b[1])<=gap||distance(a,b,c)<=gap||distance(c,a,b)<=gap)return false;
   for(let j=i+2;j<n;j++)if(!(i===0&&j===n-1)&&meet(a,b,p[j],p[(j+1)%n]))return false
  }
  return n>=3
 }
 function nested(outer,inner){
  const u=polygon(outer),v=polygon(inner);
  if(!simple(u)||!simple(v))return false;
  let inside=false;const [x,y]=v[0];
  for(let i=0;i<u.length;i++){
   const a=u[i],b=u[(i+1)%u.length];
   if((a[1]>y)!==(b[1]>y)&&x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))inside=!inside;
   for(let j=0;j<v.length;j++)if(meet(a,b,v[j],v[(j+1)%v.length]))return false
  }
  return inside
 }
 function pair(a,b){
  for(const [outer,inner] of [[a,b],[b,a]]){
   if(inner.kind==='path'||inner.x<=outer.x||inner.y<=outer.y||
      inner.x+inner.w>=outer.x+outer.w||inner.y+inner.h>=outer.y+outer.h)continue;
   const shell=outline(outer,outer),cut=outline(inner,outer);
   if(nested(shell,cut))return {outer,inner,commands:shell.concat(cut)}
  }
  throw Error('内形须完全在外形内，边缘不能相切或相交')
 }
 return {pair,nested}
})();

// Keep this command local to a real two-shape selection. Re-read live layers
// when invoked (including from an overlapping-layer context menu).
function punchSelection(){
 if(!doc||bench||partEdit||master||preview||compare||separateBoards()||sel.length!==2||currentVirtualGroup())return null;
 const pair=items().filter(o=>sel.includes(o.id));
 return pair.length===2&&pair.every(o=>['circle','rect','path'].includes(o.kind))&&pair.some(o=>o.kind!=='path')?pair:null
}
function punchButton(menuRow=false){
 if(!punchSelection())return '';
 const icon='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20"><path fill="currentColor" fill-rule="evenodd" d="M1 10a9 9 0 1 0 18 0a9 9 0 1 0-18 0M6 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0"/></svg>';
 const disabled=scope!=='all';
 return B('punchHole','',icon+'挖孔 <small>'+(disabled?'仅限所有屏幕':'所有屏幕')+'</small>',menuRow?'menuAction':'punchButton',disabled?'请先切到「所有屏幕」':'挖孔 · 所有屏幕，保留外形的填色与层级',disabled?'disabled':'')
}
const punchFields=new Set(['id','name','kind','x','y','w','h','opacity','color','r','rotation','locked','hidden','placement','parent','variants','paints','pathData','stroke','shadow','ratio']);
function punchIssue(pair){
 if(scope!=='all')return '挖孔会改变共用轮廓，请先切到「所有屏幕」';
 if(writable().length!==2||pair.some(o=>o.parent||o.part||o.style||groupContaining(o.id)||desktopRoot(o)||figureContainsLayer(o)))
  return '请选择页面上两个未锁定、未关联的独立形状';
 if(pair.some(o=>Object.values(o.variants||{}).some(q=>Object.keys(q||{}).length)))
  return '存在单独的屏幕设置，未更改共用轮廓';
 if(items().some(o=>sel.includes(o.parent)||clipboardStates(o).some(v=>clipboardInternalRefs(v).some(id=>sel.includes(id)))))
  return '有其他对象引用这个形状，未挖孔';
 for(const o of pair){
  if(o.rotation||o.r||o.placement||!svgPairSize(o.w,o.h)||![o.x,o.y].every(Number.isFinite))
   return '请使用未旋转、无圆角的自由形状';
  if(o.stroke||o.shadow||o.paints?.length||o.ratio||Object.keys(o).some(k=>!punchFields.has(k))||
     !/^#[0-9a-f]{6}$/i.test(o.color)||!(o.opacity>0&&o.opacity<=100))
   return '挖孔只支持独立纯色形状，当前外观或关联无法保留'
 }
 return ''
}
function punchHole(){
 const pair=punchSelection();if(!pair)return;
 const reason=punchIssue(pair);if(reason)return notice(reason);
 let outer,inner,result;
 try{
  const plan=punchGeometry.pair(...pair);({outer,inner}=plan);
  const {w,h}=outer,model={type:svgContourSetType,frame:{w,h},paths:[{id:svgCompoundId(0),fill:outer.color.toLowerCase(),rule:'evenodd',data:{commands:plan.commands}}]};
  const source=compoundSvgSource(model);staticSvgImage.verify(source);
  // Reuse 15355's native editable compound object, schema and SVG/website
  // writers. nativeHole only describes the two roles for the inspector.
  result={id:outer.id,kind:'image',name:outer.name||'复合路径',x:outer.x,y:outer.y,w,h,r:0,rotation:0,opacity:outer.opacity,
          color:outer.color,fit:'contain',source,svgCompound:model,nativeHole:true}
 }catch(e){return notice(e.message||'轮廓无法安全合并，未更改')}
 change(()=>{
  pg().layers=items().filter(o=>o!==inner).map(o=>o===outer?result:o);
  sel=[result.id];special='';stampCompoundSvgSchema(result.svgCompound)
 });
 startCompoundPathEdit(result,1)
}
function punchedPath(o){
 const m=o?.svgCompound,p=m?.paths?.[0];
 return o?.nativeHole===true&&m?.type===svgContourSetType&&m.paths.length===1&&p?.rule==='evenodd'&&p.data.commands.filter(k=>k.type==='M').length===2
}
function holePanel(o){
 const active=pathEditingLayer(o),all=scope==='all';
 const tabs=['外轮廓','内孔'].map((name,i)=>{
  const on=active&&pathEditing.contour===i;
  return B('compoundContour:'+i,'',name,on?'on':'',name+' · 各屏幕共用','aria-pressed="'+on+'"'+(all?'':' disabled'))
 }).join('');
 const fill=o.svgCompound.paths[0].fill;
 return group('轮廓 <small>所有屏幕</small>',div('segments holeContours',tabs)+
  (all?B('compoundFill','','<span style="background:'+esc(fill)+'"></span>填色 '+esc(fill.toUpperCase()),'color compoundFill','复合路径填色'):label('切到「所有屏幕」编辑轮廓','dim'))+
  (active&&pathEditing.contour===1?label('拖动孔内移动 · 拖锚点改形','dim'):''),
  active?B('finishHole','','完成','subaction','完成轮廓编辑 · Esc'):'','holePanel')
}
// In contour mode only, grab the negative space itself. Escape and pointer
// cancellation discard the live vector preview, as with existing anchor edits.
function dragHole(e){
 const o=one();if(!punchedPath(o)||!pathEditingLayer(o))return;
 e.preventDefault();e.stopPropagation();
 if(pathEditing.contour!==1)chooseCompoundContour(1);
 const edit=pathEditing,v=compoundEditingBox(resolved(o)),commands=editableOutline(o).commands;
 const z=scale,t=(v.rotation||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t),stamp=rev;
 let outside=false;
 edit.point=null;
 gesture(e,(dx,dy)=>{
  if(edit!==pathEditing||rev!==stamp||!pathEditingLayer(o))return;
  const x=(c*dx+s*dy)/z/v.w*pathScale,y=(-s*dx+c*dy)/z/v.h*pathScale;
  const data={commands:commands.map(k=>({type:k.type,values:k.values.map((n,i)=>pathSvgDim(n+(i%2?y:x)))}))};
  try{compoundContour(data);outside=false}catch{outside=true;pathGesture=null;paint();return}
  pathGesture={doc,page:pg(),dev,id:o.id,edit,rev:stamp,data};paint()
 },(m,canceled)=>{
  const g=pathGesture;pathGesture=null;
  if(m&&!canceled&&rev===stamp&&edit===pathEditing&&pathEditingLayer(o)){
   if(outside)notice('内孔不能移出外轮廓，已保留原位');
   else if(g?.edit===edit&&commitPathShape(o,edit,g.data))return
  }
  paint()
 },2)
}

function startCompoundPathEdit(o,contour=0){
 if(!compoundEditable(o))return;
 pathDrawing=pathGesture=null;tool='select';special='';
 pathEditing={doc,page:pg(),dev,viewW:width(),id:o.id,scope,authority:'compound',point:null,index:0,contour,localColor:vectorInstanceRole(o),source:compoundEditorSource(o),template:rawResolved(o).svgCompound||compoundSvgTemplate(o.source)};
 render();$(punchedPath(o)?'[data-a="compoundContour:'+contour+'"]':'[data-a="compoundPath:0"]')?.focus({preventScroll:true})
}
function compoundPathControls(o,inImage=false){
 if(pathEditing?.authority!=='compound'||!pathEditingLayer(o)||inImage!==compoundUsesImageSlot(o))return '';
 const paths=currentCompound(o).paths,legacy=paths.length===2,active=paths[pathEditing.index];
 const selectedFill=B('compoundFill','', '<span style="background:'+esc(active.fill)+'"></span>'+esc('填色 '+active.fill.toUpperCase()),'color compoundFill','路径 '+(pathEditing.index+1)+' · 填色');
 return group(pathEditing.localColor?'此处路径填色':'矢量路径',div(legacy?'segments':'segments vectorPathSet',paths.map(({fill},i)=>{
  const on=pathEditing.index===i,t='路径 '+(i+1), chip=legacy?'':'<i class="vectorPathColor" aria-hidden="true" style="background:'+esc(fill)+'"></i>';
  return B('compoundPath:'+i,'',chip+t,on?'on':'','选择内部路径 '+(i+1),'aria-pressed="'+on+'"')
 }).join(''))+(!pathEditing.localColor&&active.rule&&splitSvgContours(active.data.commands).length>1?div('segments vectorPathSet',splitSvgContours(active.data.commands).map((_,i)=>B('compoundContour:'+i,'','轮廓 '+(i+1),(pathEditing.contour||0)===i?'on':'','编辑轮廓 '+(i+1),'aria-pressed="'+((pathEditing.contour||0)===i)+'"')).join('')):'')+selectedFill)
}
function chooseCompoundPath(i,focusRow=true){
 const o=one();
 if(!Number.isInteger(i)||i<0||pathEditing?.authority!=='compound'||!pathEditingLayer(o)||i>=currentCompound(o).paths.length)return;
 pathGesture=null;pathEditing.index=i;pathEditing.contour=0;pathEditing.point=null;render();
 if(focusRow)$('[data-a="compoundPath:'+i+'"]')?.focus({preventScroll:true})
}
function currentCompound(o,edit=pathEditing){return edit.localColor?componentValues(o).svgCompound:o.svgCompound||edit.template}
let compoundFillDraft=null;
function compoundFillOwner(job,checkRevision=true){
 return !!job&&pathEditing===job.edit&&job.edit.index===job.index&&one()===job.o&&pathEditingLayer(job.o)&&(!checkRevision||rev===job.rev&&compoundEditorSource(job.o)===job.source)
}
function compoundFilled(o,edit,index,fill){
 const model=currentCompound(o,edit);
 return {...model,paths:model.paths.map((path,i)=>i===index?{...path,fill}:path)}
}
function openCompoundFill(el){
 const o=one();
 if(punchedPath(o)&&compoundEditable(o)&&!pathEditingLayer(o)){
  startCompoundPathEdit(o,0);
  el=$('#right [data-a="compoundFill"]')
 }
 const edit=pathEditing,open=globalThis.openBasePaint;
 if(!el?.isConnected||!open||edit?.authority!=='compound'||!pathEditingLayer(o))return;
 const index=edit.index, initial=currentCompound(o,edit).paths[index].fill,job={o,edit,index,source:compoundEditorSource(o),rev};
 const focusTarget=()=>compoundFillOwner(job,false)?$('[data-a="compoundFill"]',document):null;
 const clear=()=>{if(compoundFillDraft?.job===job){compoundFillDraft=null;return true}return false};
 const draftSource=hex=>compoundSvgSource(compoundFilled(o,edit,index,hex));
 let opened=false;
 open({color:initial,hexDigits:6,alphaEnabled:false,title:punchedPath(o)?'复合路径 · 填色':'路径 '+(index+1)+' · 填色',subject:itemName(o),
  workspace:()=>paintWorkspaceArea(focusTarget()?.closest('#right')),focusTarget,
  preview:({hex})=>{
   if(!opened||!compoundFillOwner(job)||!/^#[0-9a-f]{6}$/i.test(hex))return;
   hex=hex.toLowerCase();
   if(hex===initial){if(clear())paint();return}
   try{compoundFillDraft={job,source:draftSource(hex)};paint()}catch{}
  },
  cancel:()=>{if(clear()&&compoundFillOwner(job,false))paint()},
  apply:({hex})=>queueMicrotask(()=>{
   const had=clear();
   if(!compoundFillOwner(job)||!/^#[0-9a-f]{6}$/i.test(hex)||hex.toLowerCase()===initial){if(had&&compoundFillOwner(job,false))paint();return}
   try{
    const model=compoundFilled(o,edit,index,hex.toLowerCase()),source=compoundSvgSource(model);
    staticSvgImage.verify(source);
    change(()=>{if(edit.localColor){setLocalVectorFill(o,model.paths[index].id,hex.toLowerCase());edit.source=compoundEditorSource(o);return}
     o.svgCompound=model;if(punchedPath(o))o.color=model.paths[0].fill;o.source=edit.source=source;stampCompoundSvgSchema(model)});
   }catch{if(had&&compoundFillOwner(job,false))paint()}
  })
 });
 opened=true;
}
function patchCompound(o,edit,data){
 compoundContour(data);
 const model=currentCompound(o,edit);
 return {...model,paths:model.paths.map((path,i)=>i!==edit.index?path:{...path,data:path.rule?{commands:splitSvgContours(path.data.commands).flatMap((sub,j)=>j===(edit.contour||0)?data.commands:sub.commands)}:data})}
}
function compoundEditingBox(v,edit=pathEditing){
 if(edit?.authority!=='compound')return v;
 const {frame}=edit.template,k=Math.min(v.w/frame.w,v.h/frame.h),w=frame.w*k,h=frame.h*k;
 return {...v,x:v.x+(v.w-w)/2,y:v.y+(v.h-h)/2,w,h}
}
let pathDrawing=null,pathEditing=null,pathGesture=null,vectorMaskLocation=null;
function vectorHere(g){return !!(g&&doc===g.doc&&doc&&pg()===g.page&&dev===g.dev&&!preview)}
function currentPathDraft(){return tool==='path'&&vectorHere(pathDrawing)?pathDrawing:null}
// A plain free frame is organizational only at these coordinates. This
// contract is for the existing local anchor writer, not the standalone path,
// component, mask or resource checks.
function phonePathInPlainFreeFrame(o){
 return dev===2&&!compare&&!partEdit&&plainFramedPhonePath(o,pg())
}
function plainFramedPhonePath(o,page,wholeGroup=null){
 if(!o.parent)return false;
 // The inspector may pass a projection; the planner may pass a copy of a
 // page. In either case use that page's stored layer, never projected values.
 const layer=page.layers.find(n=>n.id===o.id&&n.parent===o.parent);
 if(!layer||layer.kind!=='path'||layer.part||layer.style||layer.own||layer.local||layer.staticBoard!=null||deviceOnlyRoot(layer,page)||figureContainsLayer(layer,page))return false;
 o=layer;const parent=page.layers.find(n=>n.id===o.parent);
 if(!parent||parent.kind!=='frame'||parent.contentFrame!==true||parent.parent||parent.part||parent.style||parent.own||parent.local||
    parent.staticBoard!=null||deviceOnlyRoot(parent,page)||figureContainsLayer(parent,page)||
    pageGroups(page).some(g=>(g.id!==wholeGroup&&g.members.includes(o.id))||g.members.includes(parent.id)))return false;
 if(wholeGroup&&mixedFramedLayout(page,parent)?.g?.id!==wholeGroup)return false;
 const plain=v=>!v.locked&&!v.hidden&&!v.rotation&&v.link==null&&!v.motion&&!v.tapMotion&&!v.visitorToggle&&!v.clipPathRef&&
  !v.maskArea&&(!v.mask||v.mask==='none')&&(!v.blend||v.blend==='normal')&&!v.placement?.id;
 if([o,parent].some(n=>clipboardStates(n).some(v=>!plain(v))))return false;
 const watched=new Set([o.id,parent.id]);
 if(page.layers.some(n=>n.parent===o.id||clipboardStates(n).some(v=>clipboardInternalRefs(v).some(id=>watched.has(id))||watched.has(v.visitorToggle?.closer))))return false;
 return [0,1,2].every(d=>{
  const a=rawResolved(o,d),box=rawResolved(parent,d);
  if(!reusablePureClosedPath(a)||!pathTopology(o.pathData,a.pathData)||box.color!=='transparent'||box.opacity!==100||
     box.flow||box.frameAxis==='column'||box.frameAxis==='row'||box.flowMeasuredText||box.frameFitH||box.stackGap!=null||
     box.placement!==null||box.r||box.stroke||box.shadow||paintList(box).some(l=>l.enabled))return false;
  return [a.x,a.y,a.w,a.h,box.x,box.y,box.w,box.h].every(Number.isFinite)&&box.w>=1&&box.h>=1&&
   a.x>=box.x-.1&&a.y>=box.y-.1&&a.x+a.w<=box.x+box.w+.1&&a.y+a.h<=box.y+box.h+.1
 })
}
function pathShapeScope(o){
 if(!o||o.part||o.locked||preview||master||compareClipReadOnlySource(o)||!editablePathShape(o))return null;
 if(separateBoards())return onStaticBoard(o)?'board':null;
 if(bench)return 'original';
 if(scope==='all')return pathOverrideAt(o,dev)?null:'shared';
 return !groupMaskLabActiveSource(o)&&devicePathShapeSlot(o,dev)&&(standalonePath(o)||phonePathInPlainFreeFrame(o))?'device':null
}
function pathEditControl(v){
 if(!editablePathShape(v)||v.part)return '';
 const authority=pathShapeScope(v),deviceLabel=deviceNames[dev];
 const local=authority&&!bench&&groupContaining(v.id)?.structure?.ids.includes(v.id);
 const label=scope!=='all'&&groupMaskLabActiveSource(v)?'蒙版共用锚点 · 请切到所有屏幕':local?(authority==='device'?'编辑本页锚点 · 仅'+deviceLabel:'编辑本页锚点 · 所有屏幕'):authority==='device'||authority==='board'?deviceLabel+'\u951a\u70b9':authority==='original'?'\u539f\u7248\u951a\u70b9':authority==='shared'?(hasPathOverrides(v)?'\u5171\u7528\u951a\u70b9 \u00b7 \u4fdd\u7559\u72ec\u7acb\u7248':'\u7f16\u8f91\u5171\u7528\u951a\u70b9'):
  scope==='all'&&pathOverrideAt(v,dev)?'\u5728\u7ee7\u627f\u5171\u7528\u8def\u5f84\u7684\u5c4f\u5e55\u7f16\u8f91':'\u951a\u70b9\u4ec5\u5728\u6240\u6709\u5c4f\u5e55\u53ef\u7f16\u8f91';
 return div('jump',B('openPathEdit','pen-tool',label,'',label,authority?'':'disabled'))
}
function pathEditingLayer(o){return !!(o&&vectorHere(pathEditing)&&pathEditing.viewW===width()&&pathEditing.id===o.id&&pathEditing.scope===scope&&sel.length===1&&sel[0]===o.id&&(pathEditing.authority==='compound'?compoundEditorSource(o)===pathEditing.source&&compoundEditable(o):pathShapeScope(o)===pathEditing.authority&&(pathEditing.authority!=='device'||pathEditing.framePath===(o.parent||null))))}
function pathGestureHere(g){return !!(vectorHere(g)&&g.rev===rev&&g.edit===pathEditing&&pathEditingLayer(one()))}
function editableOutline(o,edit=pathEditing){return edit.authority==='compound'?chosenSvgContour(o,edit):edit.authority==='device'?rawResolved(o,edit.dev).pathData:o.pathData}
const structurePathBounds=edit=>edit?.authority==='original'&&partEdit?.geometry===true;
const boundedPathEdit=edit=>structurePathBounds(edit)||!!edit?.framePath;
// Match the shared original's precise paint boundary, not the cubic control hull.
function acceptStructureSample(edit,data){
 if(!boundedPathEdit(edit))return true;
 const ok=!!data&&pathSvgInside(data.commands);
 edit.structureLimit=!ok;return ok
}
function commitPathShape(o,edit,data){
 if(!data||edit.localColor||edit!==pathEditing||!pathEditingLayer(o)||!pathTopology(edit.authority==='compound'?editableOutline(o,edit):o.pathData,data))return false;
 if(!acceptStructureSample(edit,data))return false;
 if(edit.authority==='compound'){
  if(sameField(editableOutline(o,edit),data))return false;
  let v,source;try{
   v=patchCompound(o,edit,data);
   if(punchedPath(o)&&!punchGeometry.nested(...splitSvgContours(v.paths[0].data.commands).map(c=>c.commands))){
    notice('轮廓不能相交或相切，已保留原形');return false
   }
   source=compoundSvgSource(v);staticSvgImage.verify(source)}catch{return false}
  change(()=>{o.svgCompound=v;o.source=edit.source=source;stampCompoundSvgSchema(v)});return true
 }
 try{pathGeometry(data)}catch{return false}
 if(sameField(editableOutline(o,edit),data))return false;
 change(()=>{
  if(edit.authority!=='device'){o.pathData=data;return}
  const variants=o.variants??={},local=variants[edit.dev]??={};
  if(sameField(o.pathData,data)){
   delete local.pathData;if(!Object.keys(local).length)delete variants[edit.dev];if(!Object.keys(variants).length)delete o.variants
  }else{local.pathData=data;stampDevicePathSchema()}
 });
 return true
}
function vectorLayer(v,d=dev,live=true){
 if(!live||d!==dev)return v;
 if(compoundFillDraft?.job.o.id===v.id&&compoundFillOwner(compoundFillDraft.job))return {...v,source:compoundFillDraft.source};
 if(!pathGestureHere(pathGesture)||pathGesture.id!==v.id)return v;
 const {edit,data}=pathGesture;
 if(edit.authority==='compound')try{const model=patchCompound(one(),edit,data);return {...v,source:compoundSvgSource(model),...(v.contourStroke?{svgCompound:model}:{})}}catch{return v}
 return {...v,pathData:data}
}
function editPathBounds(o,p){
 if(!pathEditingLayer(o)||pathEditing.authority==='compound')return p;
 try{
  const a=vectorLayer(p),b=projectedPathPaintBounds(a),m=vectorTransform(a);
  const dx=b.x+b.w/2-p.w/2,dy=b.y+b.h/2-p.h/2;
  return {...p,x:m.cx+m.c*dx-m.s*dy-b.w/2,y:m.cy+m.s*dx+m.c*dy-b.h/2,w:b.w,h:b.h}
 }catch{return p}
}
function resetVectorOnContext(){
 if(vectorMaskLocation&&!currentVectorMaskLocation())vectorMaskLocation=null;
 if(!currentPathDraft())pathDrawing=null;
 if(!pathEditingLayer(one()))pathEditing=null;
 if(!pathGestureHere(pathGesture))pathGesture=null
}
function finishDrawnPath(closed){
 const active=currentPathDraft();if(!active||active.dragging)return false;
 if(active.points.length<(closed?3:2)){notice(closed?'至少标出三个不同的锚点，再闭合':'至少标出两个不同的锚点，再结束');return false}
 let o;try{
  const box=pathGeometryFromPoints(active.points,closed),curved=box.pathData.commands.some(c=>c.type==='C');
  const look=closed?{color:'#9da5a5'}:{color:'transparent',paints:[newPaint('stroke','shape')]};
  o=shape('path',box.x,box.y,box.w,box.h,{pathData:box.pathData,...look,placement:null,name:curved?'曲线路径':'折线路径'})
 }catch{notice(closed?'路径需要至少三个不同的点，以及可见的宽度和高度':'开放路径需要至少两个不同的锚点');return false}
 pathDrawing=null;newItem(o);return true
}
function markPathPoint(e,x,y){
 if(e.button!==0)return;
 let draft=currentPathDraft();
 if(!draft)draft=pathDrawing={doc,page:pg(),dev,points:[],hover:null,dragging:false};
 const first=draft.points[0],previous=draft.points.at(-1),z=scale;
 if(first&&draft.points.length>=3&&Math.hypot((x-first.x)*z,(y-first.y)*z)<=9){finishDrawnPath(true);return}
 if(previous&&Math.hypot((x-previous.x)*z,(y-previous.y)*z)<3)return;
 if(draft.points.length>=512)return notice('路径已达到 512 个锚点');
 const knot={x,y};draft.points.push(knot);draft.hover=null;draft.dragging=true;paintVectorTools();
 gesture(e,(dx,dy)=>{
  if(currentPathDraft()!==draft)return;
  knot.out={x:knot.x+dx/z,y:knot.y+dy/z};
  knot.in={x:2*knot.x-knot.out.x,y:2*knot.y-knot.out.y};paintVectorTools()
 },(m,c,ev)=>{
  if(currentPathDraft()!==draft)return;
  if(c&&ev?.type==='keydown'){pathDrawing=null;tool='select';render();return}
  if(c&&draft.points.at(-1)===knot)draft.points.pop();
  draft.dragging=false;paintVectorTools()
 })
}
function liveVectorDraft(ev){
 const d=currentPathDraft(),board=$('#board');if(!d||d.dragging||!board)return;
 const r=board.getBoundingClientRect(),x=(ev.clientX-r.x)/scale,y=(ev.clientY-r.y)/scale;
 d.hover=ev.target.closest('#board')&&x>=0&&y>=0&&x<=width()&&y<=height()?{x,y}:null;paintVectorTools()
}
function startPathEdit(o,returnTarget=null){
 const authority=pathShapeScope(o);if(!authority)return;
 if(!sel.includes(o.id)||sel.length!==1)selected(o.id);
 pathDrawing=null;tool='select';special='';pathEditing={doc,page:pg(),dev,viewW:width(),id:o.id,scope,authority,framePath:authority==='device'?(o.parent||null):null,point:null,returnTarget};render();return true
}
const pathAnchorXY=c=>c.values.slice(-2);
function closingCubic(commands){
 if(commands.at(-1)?.type!=='Z')return -1;
 const k=commands.length-2,c=commands[k];if(c?.type!=='C')return -1;
 const [x,y]=pathAnchorXY(c),[a,b]=pathAnchorXY(commands[0]);return Math.hypot(x-a,y-b)<.001?k:-1
}
function pathCanvasOverlay(o){
 const edit=pathEditing,split=edit.authority==='compound',v=compoundEditingBox(vectorLayer(resolved(o)),edit),k=1/Math.max(scale,.08),side=7*k,stroke=1*k;
 const data=split?(pathGestureHere(pathGesture)?pathGesture.data:editableOutline(o,edit)):v.pathData;
 const commands=data.commands,chosen=edit.point,closing=closingCubic(commands);
 const points=edit.localColor?[]:formalPathTools.points(commands).filter(p=>p.kind==='anchor'&&p.index!==closing),pct=n=>pathNumber(n/pathScale*100)+'%';
 const a=points.find(p=>p.index===chosen),handles=[];
  const limited=boundedPathEdit(edit)&&edit.structureLimit&&a;
  const limitHint=limited?'<span class="penDraftHint" data-structure-path-limit style="left:'+
   (clamp(v.x+a.x/pathScale*v.w+9*k,0,Math.max(0,width()-96*k))-v.x)+'px;top:'+
   (clamp(v.y+a.y/pathScale*v.h+11*k,0,Math.max(0,height()-24*k))-v.y)+'px;transform:scale('+k+')">已到轮廓边界</span>':'';
 if(a){
  const add=(index,pair,label)=>{const c=commands[index];if(c?.type!=='C')return;const [x,y]=c.values.slice(pair,pair+2);if(Math.hypot(x-a.x,y-a.y)>.001)handles.push({index,pair,x,y,label})};
  add(chosen===0?closing:chosen,2,'入柄');add(chosen+1,0,'出柄')
 }
 const pos=(x,y)=>'left:'+pct(x)+';top:'+pct(y)+';width:'+side+'px;height:'+side+'px;border-width:'+stroke+'px';
 const wires=handles.map(p=>'<line x1="'+a.x+'" y1="'+a.y+'" x2="'+p.x+'" y2="'+p.y+'" stroke="#1c2022" stroke-width="3" vector-effect="non-scaling-stroke"/><line x1="'+a.x+'" y1="'+a.y+'" x2="'+p.x+'" y2="'+p.y+'" stroke="#eef2f2" stroke-width="1" vector-effect="non-scaling-stroke"/>').join('');
 const hits=split&&!(v.r>0)?currentCompound(o,edit).paths.map((part,i)=>'<path class="vectorInteriorHit" data-compound-path-hit="'+i+'" fill-rule="'+svgPartRule(part)+'" d="'+(part.rule?expandedContourD(i===edit.index&&pathGestureHere(pathGesture)?patchCompound(o,edit,data).paths[i].data:part.data):pathGeometry(i===edit.index?data:part.data))+'" fill="transparent"/>').join(''):'';
 const holeHit=hits&&punchedPath(o)?'<path class="vectorInteriorHit" data-hole-hit="" style="cursor:move" d="'+pathGeometry(edit.contour===1?data:chosenSvgContour(o,{...edit,contour:1}))+'" fill="transparent"/>':'';
 return '<div class="vectorNodeLayer" style="left:'+v.x+'px;top:'+v.y+'px;width:'+v.w+'px;height:'+v.h+'px;transform:rotate('+v.rotation+'deg)">'+
 '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">'+hits+holeHit+'<path d="'+pathGeometry(data)+'" fill="none" stroke="#111315" stroke-width="4" vector-effect="non-scaling-stroke"/><path d="'+pathGeometry(data)+'" fill="none" stroke="#fff" stroke-width="1.4" vector-effect="non-scaling-stroke"/>'+wires+'</svg>'+
 handles.map(p=>'<span class="vectorNode vectorControl" role="button" tabindex="0" data-path-control="'+p.index+':'+p.pair+'" title="Alt 独立拖柄 · Shift 对齐角度" aria-label="路径'+p.label+'" style="'+pos(p.x,p.y)+'"></span>').join('')+
  points.map(({x,y,index})=>{
   const mark=limited&&chosen===index;
   return '<span class="vectorNode'+(chosen===index?' active':'')+'" role="button" tabindex="0" data-path-anchor="'+index+'" aria-label="路径锚点 '+(index+1)+(mark?'，已到轮廓边界':'')+'" aria-pressed="'+(chosen===index)+'" style="'+pos(x,y)+(mark?';outline:1px dashed #f3f5f5;outline-offset:2px':'')+'"></span>'
  }).join('')+limitHint+'</div>'
}
function paintVectorTools(){
 const board=$('#board');if(!board||preview)return;
 $('.vectorSketch',board)?.remove();
 const d=currentPathDraft();if(!d?.points.length)return;
 const size=5/Math.max(scale,.08),r=pathNumber(size*.6),pts=d.points,last=pts.at(-1);
 const first=pts[0],close=d.hover&&pts.length>=3&&Math.hypot((d.hover.x-first.x)*scale,(d.hover.y-first.y)*scale)<=9;
 const ink=(a,b,dashed=false)=>'<line x1="'+pathNumber(a.x)+'" y1="'+pathNumber(a.y)+'" x2="'+pathNumber(b.x)+'" y2="'+pathNumber(b.y)+'" stroke="#262626" stroke-opacity=".7" vector-effect="non-scaling-stroke" '+(dashed?'stroke-dasharray="3 3"':'')+'/>';
 const commands=penCommands(pts,false),face=formalPathTools.string(commands),target=close?first:d.hover;
 const spot=close?first:last, inv=1/Math.max(scale,.08), label=close?'闭合路径':'Enter 结束开放路径 · 点首锚闭合';
 const hintX=clamp(spot.x+12*inv,0,Math.max(0,width()-215*inv)),hintY=clamp(spot.y+12*inv,0,Math.max(0,height()-24*inv));
 const wires=['in','out'].filter(key=>hasPenHandle(last,key)).map(key=>ink(last,last[key])+'<circle cx="'+pathNumber(last[key].x)+'" cy="'+pathNumber(last[key].y)+'" r="'+r+'" fill="#f4f4f4" stroke="#242424" vector-effect="non-scaling-stroke"/>').join('');
 board.insertAdjacentHTML('beforeend','<div class="vectorSketch" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><path d="'+face+'" fill="none" stroke="#111315" stroke-width="4" vector-effect="non-scaling-stroke"/><path d="'+face+'" fill="none" stroke="white" stroke-width="1.4" vector-effect="non-scaling-stroke"/>'+(target?ink(last,target,true):'')+wires+
 pts.map((p,i)=>'<circle cx="'+pathNumber(p.x)+'" cy="'+pathNumber(p.y)+'" r="'+(i===0&&close?2*r:r)+'" stroke="#151719" fill="'+(i===0?'white':'#c2c7c8')+'" vector-effect="non-scaling-stroke"/>').join('')+'</svg><span class="penDraftHint" style="left:'+hintX+'px;top:'+hintY+'px;transform:scale('+inv+')">'+label+'</span></div>')
}
function dragVectorAnchor(e,node){
 const o=one(),edit=pathEditing;if(!pathEditingLayer(o)||e.button!==0)return;
 const index=Number(node.dataset.pathAnchor),v=compoundEditingBox(resolved(o),edit),commands=editableOutline(o,edit).commands,pt=commands[index],startRev=rev;
 if(!pt||pt.type==='Z')return;
 e.preventDefault();e.stopPropagation();
  pathEditing.point=index;edit.structureLimit=false;
  const theta=(v.rotation||0)*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),[px,py]=pathAnchorXY(pt);
 const move=(dx,dy)=>{
  if(!pathEditingLayer(o)||edit!==pathEditing||startRev!==rev)return;
  const x=pathNumber(px+(c*dx+s*dy)/scale/v.w*pathScale),
        y=pathNumber(py+(-s*dx+c*dy)/scale/v.h*pathScale);
   let data;try{data={commands:editablePathEngine.moveAnchor(commands,index,x,y)};if(edit.authority==='compound')compoundContour(data);else pathGeometry(data)}catch{if(edit.authority==='compound'){pathGesture=null;paint()}else if(boundedPathEdit(edit)&&!edit.structureLimit){acceptStructureSample(edit,null);paint()}return}
   const wasLimited=edit.structureLimit;
   if(!acceptStructureSample(edit,data)){if(!wasLimited)paint();return}
   pathGesture={doc,page:pg(),dev,id:o.id,edit,rev:startRev,data};paint()
 };
  gesture(e,move,(m,canceled)=>{
   const g=pathGesture;pathGesture=null;edit.structureLimit=false;
   if(!canceled&&m&&g?.edit===edit&&g.rev===rev&&g.id===o.id&&commitPathShape(o,edit,g.data))return
  paint()
 },2)
}
function pathAnchorKey(e,node){
 const o=one();if(!pathEditingLayer(o))return false;
 const tag=Number(node.dataset.pathAnchor),commands=editableOutline(o).commands,c=commands[tag];
 const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir||!c)return false;
 const v=compoundEditingBox(resolved(o)),mul=e.shiftKey?10:1,[x,y]=pathAnchorXY(c);
 let data;try{data={commands:editablePathEngine.moveAnchor(commands,tag,pathNumber(x+dir[0]*mul*pathScale/v.w),pathNumber(y+dir[1]*mul*pathScale/v.h))};pathGeometry(data)}catch{return true}
  e.preventDefault();pathEditing.point=tag;
  if(!commitPathShape(o,pathEditing,data)){
   if(!boundedPathEdit(pathEditing)||!pathEditing.structureLimit)return true;
   paint()
  }
  $('[data-path-anchor="'+tag+'"]')?.focus({preventScroll:true});
 return true
}
function controlEdit(commands,index,pair,x,y,ev){
 const data={commands:editablePathEngine.moveControl(commands,index,pair,pathNumber(x),pathNumber(y),{independent:ev.altKey,snap:ev.shiftKey})};
 pathGeometry(data);return data
}
function dragVectorControl(e,node){
 const o=one(),edit=pathEditing;if(!pathEditingLayer(o)||e.button!==0)return;
 const [index,pair]=node.dataset.pathControl.split(':').map(Number),v=compoundEditingBox(resolved(o),edit),commands=editableOutline(o,edit).commands,pt=commands[index],startRev=rev;
 if(pt?.type!=='C'||![0,2].includes(pair))return;
 e.preventDefault();e.stopPropagation();
  const [px,py]=pt.values.slice(pair,pair+2),theta=(v.rotation||0)*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),z=scale;
  edit.structureLimit=false;
  gesture(e,(dx,dy,ev)=>{
   if(!pathEditingLayer(o)||edit!==pathEditing||startRev!==rev)return;
   let data;try{data=controlEdit(commands,index,pair,px+(c*dx+s*dy)/z/v.w*pathScale,py+(-s*dx+c*dy)/z/v.h*pathScale,ev);if(edit.authority==='compound')compoundContour(data)}catch{if(edit.authority==='compound'){pathGesture=null;paint()}else if(boundedPathEdit(edit)&&!edit.structureLimit){acceptStructureSample(edit,null);paint()}return}
   const wasLimited=edit.structureLimit;
   if(!acceptStructureSample(edit,data)){if(!wasLimited)paint();return}
   pathGesture={doc,page:pg(),dev,id:o.id,edit,rev:startRev,data};paint()
  },(m,canceled)=>{
   const g=pathGesture;pathGesture=null;edit.structureLimit=false;
  if(!canceled&&m&&g?.edit===edit&&g.rev===rev&&g.id===o.id&&commitPathShape(o,edit,g.data))return
  paint()
 },2)
}
function pathControlKey(e,node){
 const o=one(),dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(!pathEditingLayer(o)||!dir)return false;
 const [index,pair]=node.dataset.pathControl.split(':').map(Number),v=compoundEditingBox(resolved(o)),commands=editableOutline(o).commands,[x,y]=commands[index].values.slice(pair,pair+2);
 e.preventDefault();
 let data;try{data=controlEdit(commands,index,pair,x+dir[0]*pathScale/v.w,y+dir[1]*pathScale/v.h,e)}catch{return true}
  if(!commitPathShape(o,pathEditing,data)){
   if(!boundedPathEdit(pathEditing)||!pathEditing.structureLimit)return true;
   paint()
  }
  $('[data-path-control="'+index+':'+pair+'"]')?.focus({preventScroll:true});return true
}
function vectorMaskTargets(o){return o?.kind==='image'&&sel.length===1&&!o.locked&&!o.part&&!bench&&!master&&!preview}
const usableVectorMaskSource=s=>!desktopRoot(s)&&maskSourceShape(s)&&!hasPathOverrides(s)&&resolved(s).link==null;
let maskPairSampler=null;
function selectedVectorMaskPair(){
 if(!doc||sel.length!==2||scope!=='all'||preview||bench||master||partEdit||compare||separateBoards()||currentVirtualGroup()||pathEditing)return null;
 const nodes=sel.map(k=>sceneItems().find(o=>o.id===k)),target=nodes.find(o=>o?.kind==='image'),source=nodes.find(o=>o?.kind==='path');
 if(!target||!source||!usableVectorMaskSource(source))return null;
 if([target,source].some(o=>o.parent||o.part||o.style||o.own||o.local||o.locked||o.hidden||desktopRoot(o)||o.clipPathRef||
    o.mask&&o.mask!=='none'||o.link!=null||o.tapMotion||o.visitorToggle||Object.keys(o.variants||{}).length))return null;
 const image=resolved(target),outline=resolved(source);
 if(!(image.opacity>0&&outline.opacity>0)||image.hidden||outline.hidden)return null;
 // This shortcut only promises a visible result when the selected shapes
 // overlap. Unusual geometry still has the existing single-target mask picker.
 try{
  const commands=maskCommandsInTarget(outline,image);
  if(!commands||commands.some(c=>c.values.some(n=>!Number.isFinite(n)||Math.abs(n)>1e7)))return null;
  const hit=new Path2D(formalPathTools.string(commands));
  maskPairSampler??=document.createElement('canvas').getContext('2d');
  for(let y=50;y<pathScale;y+=100)for(let x=50;x<pathScale;x+=100)
   if(maskPairSampler?.isPointInPath(hit,x,y))return {target,source};
 }catch{}
 return null
}
function maskPairMenu(){
 const pair=selectedVectorMaskPair();if(!pair)return '';
 return B('maskSelectedPair','scan','用路径裁切图片<small>各屏共用</small>','menuAction',
  '用「'+itemName(pair.source)+'」裁切「'+itemName(pair.target)+'」 · 各屏共用',
  'data-mask-source="'+esc(pair.source.id)+'" data-mask-target="'+esc(pair.target.id)+'"')+'<hr>'
}
function writeVectorMaskReference(target,source,after){
 if(target.clipPathRef?.id===source.id)return false;
 change(()=>{target.clipPathRef={id:source.id};after?.()});return true
}
function applySelectedVectorMask(el){
 const pair=selectedVectorMaskPair();
 if(!pair||!el?.isConnected||!pop.contains(el)||el.dataset.maskSource!==pair.source.id||el.dataset.maskTarget!==pair.target.id)return;
 dismiss();
 if(writeVectorMaskReference(pair.target,pair.source,()=>{sel=[pair.target.id];groupFocus=null;special=''}))
  notice('已用闭合路径裁切 · 原图与轮廓可分别编辑')
}
let vectorMaskChoice=null;
function resetVectorMaskChoice(){
 if(!vectorMaskChoice)return;
 const {anchor}=vectorMaskChoice;vectorMaskChoice=null;anchor.removeAttribute('aria-controls');
 pop.removeAttribute('aria-labelledby');pop.removeAttribute('role');pop.removeAttribute('tabindex')
}
function sameVectorMaskChoice(m){
 return !!m&&!pop.hidden&&m.anchor.isConnected&&doc===m.doc&&pg()===m.page&&dev===m.dev&&one()===m.target&&vectorMaskTargets(m.target)
}
function vectorMaskNativeClick(e){
 const m=vectorMaskChoice;
 // A native select commits with input/change, then may emit its own click.
 // Opening the source list is not an outside click and never writes a mask.
 return sameVectorMaskChoice(m)&&m.anchor.matches('select[data-choice=mask]')&&m.anchor.contains(e.target)
}
function focusMaskOrigin(m){
 if(m.anchor.isConnected){m.anchor.focus({preventScroll:true});return}
 const name=m.anchor.matches('select')?'select[data-choice=mask]':'[data-a=pathMaskSources]';
 ($(name)||$('select[data-choice=mask]'))?.focus({preventScroll:true})
}
function cancelVectorMaskChoice(e){
 const m=vectorMaskChoice;if(!m)return false;
 e.preventDefault();dismiss();if(m.anchor.isConnected)focusMaskOrigin(m);return true
}
function openVectorMaskSources(el){
 const o=one();if(!el?.isConnected||!vectorMaskTargets(o))return;
 const sources=sceneItems().filter(usableVectorMaskSource);
 popup(el,'<h4 id="pathMaskChoicesTitle">用同页闭合路径裁切</h4>'+
 (sources.length?sources.map(s=>menu('attachPathMask:'+s.id,'pen-tool',itemName(s),s.id===o.clipPathRef?.id?'当前':'')).join(''):'<p>没有可用的共用闭合路径。端别路径不作为共用蒙版。</p>'),true,true);
 const m={doc,page:pg(),dev,target:o,anchor:el,initialFocus:document.activeElement};vectorMaskChoice=m;
 el.setAttribute('aria-controls',pop.id);pop.setAttribute('role','group');pop.setAttribute('aria-labelledby','pathMaskChoicesTitle');pop.tabIndex=-1;
 requestAnimationFrame(()=>{
  if(vectorMaskChoice!==m||!sameVectorMaskChoice(m))return;
  const active=document.activeElement;
  if(active===m.initialFocus||active===m.anchor||active===document.body)
   ($('[data-a^="attachPathMask:"]',pop)||pop).focus({preventScroll:true})
 })
}
function chooseVectorMask(k,el){
 const o=one();if(!vectorMaskTargets(o))return;
 if(k==='pathRef'){el.value=o.clipPathRef?'pathRef':resolved(o).mask||'none';openVectorMaskSources(el);return}
 if(!o.clipPathRef){set('mask',k);return}
 change(()=>{delete o.clipPathRef;write(o,'mask',k)})
}
function linkVectorMask(k,button){
 const m=vectorMaskChoice;if(!sameVectorMaskChoice(m)||!button?.isConnected||!pop.contains(button))return;
 const o=m.target,node=sceneItems().find(s=>s.id===k);
 if(!node||!usableVectorMaskSource(node))return;
 dismiss();
 writeVectorMaskReference(o,node);
 focusMaskOrigin(m)
}
function findVectorSource(v){
 return sceneItems().find(o=>o.id===v.clipPathRef?.id&&maskSourceShape(o))
}
function currentVectorMaskLocation(q=vectorMaskLocation){
 return !!(q&&doc===q.doc&&pg()===q.page&&dev===q.dev&&scope===q.scope&&rev===q.rev&&sel===q.selection&&sel.length===1&&
  one()===q.source&&tool==='select'&&!compare&&!preview&&!bench&&!master&&!partEdit&&!editing&&!pathEditing&&
  sceneItems().includes(q.photo)&&!q.photo.locked&&!resolved(q.photo).hidden&&!resolved(q.source).hidden&&
  findVectorSource(resolved(q.photo))===q.source);
}
function editOrLocateVectorMask(el){
 const photo=one(),source=photo&&findVectorSource(resolved(photo));if(!source)return;
 vectorMaskLocation=null;
 if(startPathEdit(source,photo.id)){reveal(source);return}
 const well=$('#well');
 const q=el?.matches('.vectorMaskOwn [data-a=pathMaskSource]')&&scope==='device'&&!compare&&!partEdit&&!editing&&
  vectorMaskTargets(photo)&&!resolved(photo).hidden&&!resolved(source).hidden&&well?
  {doc,page:pg(),dev,scope,rev,photo,source,pan:pan.slice(),zoom,w:well.clientWidth,h:well.clientHeight,
   pro:special==='look'&&!fold&&$('.pro')&&!gradientSession&&!gradientDraft&&!effectColorDraft?
    {floating,index:fxIndex,stamp:JSON.stringify(paintList(inspected(photo)))}:null}:null;
 special='';selected(source.id);reveal(source);
 if(q){q.selection=sel;if(currentVectorMaskLocation(q))vectorMaskLocation=q}
}
function returnVectorMaskLocation(){
 const q=vectorMaskLocation;vectorMaskLocation=null;
 if(!currentVectorMaskLocation(q)||modal.open)return false;
 const well=$('#well');if(well&&well.clientWidth===q.w&&well.clientHeight===q.h&&zoom===q.zoom){pan=q.pan.slice()}
 const pro=q.pro,v=inspected(q.photo),paints=paintList(v);
 if(pro&&pro.floating===floating&&!fold&&JSON.stringify(paints)===pro.stamp){
  special='look';proTabs=['look'];currentEffect(v);
  if(paints[pro.index]){fxIndex=pro.index;fxTarget=paints[pro.index].target}
 }
 selected(q.photo.id);
 const control=$('.pro .vectorMaskOwn [data-a=pathMaskSource]');
 if(control?.getClientRects().length)control.focus({preventScroll:true});
 return true
}


document.addEventListener('pointermove',liveVectorDraft);

// Formal Webcraft drawing.js + gradient-data.js: unchanged, verified source extraction.
const formalVectorPaint=(()=>{
const fail=message=>{throw new Error(message||'无效的矢量或渐变数据');};
const finite=(v,min=-1e6,max=1e6)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
// Self-contained for serialization into exported pages.
function gradientPaint(g,w=200,h=100,samplesOnly=false){
 const colors=g.stops,alpha=g.opacityStops,positions=new Set(colors.map(s=>s.position));if(alpha)alpha.forEach(s=>positions.add(s.position));
 for(const list of [colors,alpha||[]])for(let i=0;i<list.length-1;i++)if(list[i].midpoint!=null&&Math.abs(list[i].midpoint-.5)>.001)for(let k=1;k<12;k++)positions.add(list[i].position+(list[i+1].position-list[i].position)*k/12);
 const mix=(list,p,field)=>{if(p<=list[0].position)return field(list[0]);if(p>=list.at(-1).position)return field(list.at(-1));let i=0;while(i<list.length-2&&p>list[i+1].position)i++;const a=list[i],b=list[i+1],raw=(p-a.position)/(b.position-a.position||1),m=a.midpoint??.5,t=m===.5?raw:Math.pow(raw,Math.log(.5)/Math.log(m)),x=field(a),y=field(b);return Array.isArray(x)?x.map((v,k)=>v+(y[k]-v)*t):x+(y-x)*t;};
 const rgb=s=>[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16));const samples=[...positions].sort((a,b)=>a-b).map(position=>{const color=mix(colors,position,rgb).map(n=>Math.round(n)),opacity=alpha?mix(alpha,position,s=>s.opacity):mix(colors,position,s=>s.opacity);return {position,color:'#'+color.map(n=>n.toString(16).padStart(2,'0')).join(''),opacity};});if(samplesOnly)return samples;
 const rgba=s=>`rgba(${[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16)).join(',')},${s.opacity})`;
 if(g.type==='radial')return `radial-gradient(ellipse ${g.radius*100}% ${g.radius*100}% at ${g.cx*100}% ${g.cy*100}%,${samples.map(s=>rgba(s)+' '+s.position*100+'%').join(',')})`;
 const dx=(g.end.x-g.start.x)*w,dy=(g.end.y-g.start.y)*h,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d,line=Math.abs(w*ux)+Math.abs(h*uy)||1,offset=(((g.start.x-.5)*w*ux+(g.start.y-.5)*h*uy)+line/2)/line;
 return `linear-gradient(${Math.atan2(dx,-dy)*180/Math.PI}deg,${samples.map(s=>rgba(s)+' '+((offset+s.position*d/line)*100).toFixed(3)+'%').join(',')})`;
}
function validateGradient(g){
 if(g==null)return null;if(!['linear','radial'].includes(g.type)||!g.start||!g.end||![g.start.x,g.start.y,g.end.x,g.end.y,g.cx,g.cy].every(n=>finite(n,-4,4))||!finite(g.radius,.001,4)||!Array.isArray(g.stops)||g.stops.length<2||g.stops.length>16)fail('渐变格式无效');
 const stops=g.stops.map(s=>{if(!finite(s.position,0,1)||!/^#[a-f0-9]{6}$/i.test(s.color)||!finite(s.opacity,0,1))fail('渐变色标无效');if(s.midpoint!==undefined&&!finite(s.midpoint,.01,.99))fail('渐变中点无效');return {position:s.position,color:s.color,opacity:s.opacity,...(s.midpoint!==undefined?{midpoint:s.midpoint}:{})};}).sort((a,b)=>a.position-b.position);
 let opacityStops;if(g.opacityStops){if(!Array.isArray(g.opacityStops)||g.opacityStops.length<2||g.opacityStops.length>16)fail('透明度色标无效');opacityStops=g.opacityStops.map(s=>{if(!finite(s.position,0,1)||!finite(s.opacity,0,1)||s.midpoint!==undefined&&!finite(s.midpoint,.01,.99))fail('透明度色标无效');return {position:s.position,opacity:s.opacity,midpoint:s.midpoint??.5};}).sort((a,b)=>a.position-b.position);}return {...g,start:{...g.start},end:{...g.end},stops,...(opacityStops?{opacityStops}:{})};
}
function gradientSVG(g,id){g=validateGradient(g);const common=`id="${id}"`;return g.type==='linear'?`<linearGradient ${common} x1="${g.start.x}" y1="${g.start.y}" x2="${g.end.x}" y2="${g.end.y}">${gradientPaint(g,200,100,true).map(s=>`<stop offset="${s.position}" stop-color="${s.color}" stop-opacity="${s.opacity}"/>`).join('')}</linearGradient>`:`<radialGradient ${common} cx="${g.cx}" cy="${g.cy}" r="${g.radius}">${gradientPaint(g,200,100,true).map(s=>`<stop offset="${s.position}" stop-color="${s.color}" stop-opacity="${s.opacity}"/>`).join('')}</radialGradient>`;}
return {svg:gradientSVG};
})();

// Mapping existing effect angles onto the actual path bounds. The frozen
// renderer below still owns colour samples, stop validation and SVG defs.
let pathGradientSerial=0;
const measuredCurveBounds=new Map();let measuredPath;
function cubicInkBounds(commands){
 const d=formalPathTools.string(commands);let bounds=measuredCurveBounds.get(d);
 if(bounds)return bounds;
 if(!measuredPath){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.style.cssText='position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;';svg.setAttribute('aria-hidden','true');
  measuredPath=document.createElementNS(ns,'path');svg.append(measuredPath);document.body.append(svg)
 }
 measuredPath.setAttribute('d',d);const b=measuredPath.getBBox();
 bounds=[[b.x,b.y],[b.x+b.width,b.y+b.height]];if(measuredCurveBounds.size>=192)measuredCurveBounds.clear();measuredCurveBounds.set(d,bounds);return bounds
}
function projectedPathPaintBounds(v){
 if(v.kind!=='path'||!v.pathData)return {x:0,y:0,w:v.w,h:v.h};
 const commands=v.pathData.commands,coords=commands.some(c=>c.type==='C')?cubicInkBounds(commands):commands.filter(c=>c.type!=='Z').map(c=>c.values.slice(-2));
 if(!coords.length)return {x:0,y:0,w:v.w,h:v.h};
 const lx=Math.min(...coords.map(pt=>pt[0])),ly=Math.min(...coords.map(pt=>pt[1])),
       hx=Math.max(...coords.map(pt=>pt[0])),hy=Math.max(...coords.map(pt=>pt[1]));
 return {x:lx*v.w/pathScale,y:ly*v.h/pathScale,w:Math.max(.01,(hx-lx)*v.w/pathScale),h:Math.max(.01,(hy-ly)*v.h/pathScale)}
}
function realPathPaint(v,layer){
 if(v.kind!=='path'||!v.pathData||!['linear','radial'].includes(layer.type))return null;
 try{
  const b=projectedPathPaintBounds(v),g=gradientGeometry(b.w,b.h,layer.angle);
  // Object bounding boxes use normalized coordinates. Transform the
  // gradient normal, not just its endpoints, to preserve the canvas angle
  // across non-square SVG bounds. This follows the same CSS angle metric.
  const ux=g.x*b.w,uy=g.y*b.h,len=ux*ux+uy*uy||1,dx=g.half*ux/len,dy=g.half*uy/len;
  const [rcx,rcy]=layer.type==='radial'?radialCenter(layer):[50,50];
  const svgData={type:layer.type,start:{x:.5-dx,y:.5-dy},end:{x:.5+dx,y:.5+dy},cx:rcx/100,cy:rcy/100,radius:Math.SQRT1_2,
    stops:gradientValues(layer).map(s=>({position:s.at/100,color:s.color,opacity:s.alpha/100}))};
  const id='wc-pathpaint-'+(++pathGradientSerial),defs=formalVectorPaint.svg(svgData,id);
  return {fill:'url(#'+id+')',defs}
 }catch{return null}
}

