/** Absolute SVG path operations; self-contained for serialization into the editing frame. */
export function createPathEditor(){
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
