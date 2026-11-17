import {shapeVector,parsePath,validateVector} from './drawing.js';
export function validateShape(s){
 if(!s||!['rect','rounded','ellipse','line','polygon'].includes(s.kind))throw new Error('形状类型无效');const radii=s.radii||[20,20,20,20];if(!Array.isArray(radii)||radii.length!==4||radii.some(n=>!Number.isFinite(n)||n<0||n>10000))throw new Error('圆角无效');const sides=s.sides??5;if(!Number.isInteger(sides)||sides<3||sides>100)throw new Error('边数无效');const cornerStyle=s.cornerStyle??'round';if(!['round','inverted','bevel'].includes(cornerStyle))throw new Error('角样式无效');return {...s,radii:[...radii],sides,cornerStyle};
}
const roundedPolygon=(points,radii,style,limit=.45)=>{if(radii.every(r=>!r))return points.map((p,i)=>`${i?'L':'M'}${p[0]} ${p[1]}`).join(' ')+' Z';const corners=points.map((p,i)=>{const prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length],fa=Math.min(limit,radii[i]/Math.hypot(prev[0]-p[0],prev[1]-p[1])),fb=Math.min(limit,radii[i]/Math.hypot(next[0]-p[0],next[1]-p[1]));return {p,a:[p[0]+(prev[0]-p[0])*fa,p[1]+(prev[1]-p[1])*fa],b:[p[0]+(next[0]-p[0])*fb,p[1]+(next[1]-p[1])*fb],r:radii[i]};});const out=['M'+corners[0].b.join(' ')];for(const i of [...points.keys()].slice(1).concat(0)){const {p,a,b,r}=corners[i];out.push('L'+a.join(' '));out.push(!r||style==='bevel'?'L'+b.join(' '):'Q'+(style==='inverted'?[a[0]+b[0]-p[0],a[1]+b[1]-p[1]]:p).join(' ')+' '+b.join(' '));}return out.join(' ')+' Z';};
export function parametricVector(e,w=e.w,h=e.h){
 const shape=validateShape(e.shape);w=Math.max(1,w);h=Math.max(1,h);let d;
 if(shape.kind==='rect'||shape.kind==='rounded'){const rs=(shape.kind==='rect'?[0,0,0,0]:shape.radii).map(r=>Math.min(r,w/2,h/2));const pts=[[0,0],[w,0],[w,h],[0,h]];d=roundedPolygon(pts,rs,shape.cornerStyle,.5);}
 else if(shape.kind==='ellipse')d=`M${w} ${h/2} A${w/2} ${h/2} 0 1 1 0 ${h/2} A${w/2} ${h/2} 0 1 1 ${w} ${h/2} Z`;
 else if(shape.kind==='line')d=`M0 ${h/2} L${w} ${h/2}`;
 else {const pts=Array.from({length:shape.sides},(_,i)=>{const a=-Math.PI/2+i*Math.PI*2/shape.sides;return [w/2+Math.cos(a)*w/2,h/2+Math.sin(a)*h/2];}),radius=shape.radii[0],corners=pts.map((p,i)=>Math.min(radius,...[pts[(i+pts.length-1)%pts.length],pts[(i+1)%pts.length]].map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])*.45)));d=roundedPolygon(pts,corners,shape.cornerStyle);}
 const original=e.vector||shapeVector(shape.kind);return validateVector({viewBox:[0,0,w,h],paths:[{...original.paths[0],commands:parsePath(d)}]});
}
