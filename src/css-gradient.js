import {defaultGradient} from './drawing.js';
export function readCSSGradient(value,dimensions){
 const match=String(value).match(/^(linear|radial)-gradient\((.*)\)$/);if(!match)return null;let depth=0,start=0,parts=[];for(let i=0;i<match[2].length;i++){const ch=match[2][i];if(ch==='(')depth++;if(ch===')')depth--;if(ch===','&&!depth){parts.push(match[2].slice(start,i).trim());start=i+1;}}parts.push(match[2].slice(start).trim());const g=defaultGradient(match[1]),geometry=match[1]==='linear'&&dimensions?.w>0&&dimensions?.h>0,canvas=document.createElement('canvas');canvas.width=canvas.height=1;const ctx=canvas.getContext('2d');
 let cssAngle=180;
 if(/deg$|^to /.test(parts[0])){const direction=parts.shift(),angle=direction.startsWith('to ')?({'to right':90,'to left':270,'to bottom':180,'to top':0}[direction]??180):parseFloat(direction);cssAngle=angle;const a=(angle-90)*Math.PI/180;g.start={x:.5-Math.cos(a)/2,y:.5-Math.sin(a)/2};g.end={x:.5+Math.cos(a)/2,y:.5+Math.sin(a)/2};}else if(match[1]==='radial'&&!CSS.supports('color',parts[0])){const at=parts.shift().match(/at\s+([\d.]+)%\s+([\d.]+)%/);if(at){g.cx=Number(at[1])/100;g.cy=Number(at[2])/100;}}
 const stops=[];for(const part of parts){const m=part.match(/^(.*?)(?:\s+(-?[\d.]+)%)(?:\s+(-?[\d.]+)%)?$/),color=m?m[1]:part;if(!CSS.supports('color',color))return null;ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);const [r,b,c,a]=ctx.getImageData(0,0,1,1).data,hex='#'+[r,b,c].map(n=>n.toString(16).padStart(2,'0')).join('');stops.push({position:m?(geometry?Number(m[2])/100:Math.max(0,Math.min(1,Number(m[2])/100))):null,color:hex,opacity:a/255});if(m?.[3])stops.push({...stops.at(-1),position:Number(m[3])/100});}
 if(stops.length<2||stops.length>16)return null;stops[0].position??=0;stops.at(-1).position??=1;for(let i=1;i<stops.length-1;i++)if(stops[i].position===null){let j=i;while(stops[j].position===null)j++;const a=stops[i-1].position,b=stops[j].position;for(let k=i;k<j;k++)stops[k].position=a+(b-a)*(k-i+1)/(j-i+1);i=j-1;}if(geometry){
  const {w,h}=dimensions,direction=cssAngle*Math.PI/180,x=Math.sin(direction),y=-Math.cos(direction);
  const length=Math.abs(w*x)+Math.abs(h*y),start=stops[0].position,end=stops.at(-1).position;
  const point=position=>({x:.5+(position-.5)*length*x/w,y:.5+(position-.5)*length*y/h});
  g.start=point(start);g.end=point(end);
  if(end<=start||[g.start.x,g.start.y,g.end.x,g.end.y].some(v=>!Number.isFinite(v)||Math.abs(v)>4))return null;
  for(const stop of stops)stop.position=Math.max(0,Math.min(1,(stop.position-start)/(end-start)));
 }
 g.stops=stops;return g;
}
