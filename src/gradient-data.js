// Self-contained for serialization into exported pages.
export function gradientPaint(g,w=200,h=100,samplesOnly=false){
 const colors=g.stops,alpha=g.opacityStops,positions=new Set(colors.map(s=>s.position));if(alpha)alpha.forEach(s=>positions.add(s.position));
 for(const list of [colors,alpha||[]])for(let i=0;i<list.length-1;i++)if(list[i].midpoint!=null&&Math.abs(list[i].midpoint-.5)>.001)for(let k=1;k<12;k++)positions.add(list[i].position+(list[i+1].position-list[i].position)*k/12);
 const mix=(list,p,field)=>{if(p<=list[0].position)return field(list[0]);if(p>=list.at(-1).position)return field(list.at(-1));let i=0;while(i<list.length-2&&p>list[i+1].position)i++;const a=list[i],b=list[i+1],raw=(p-a.position)/(b.position-a.position||1),m=a.midpoint??.5,t=m===.5?raw:Math.pow(raw,Math.log(.5)/Math.log(m)),x=field(a),y=field(b);return Array.isArray(x)?x.map((v,k)=>v+(y[k]-v)*t):x+(y-x)*t;};
 const rgb=s=>[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16));const samples=[...positions].sort((a,b)=>a-b).map(position=>{const color=mix(colors,position,rgb).map(n=>Math.round(n)),opacity=alpha?mix(alpha,position,s=>s.opacity):mix(colors,position,s=>s.opacity);return {position,color:'#'+color.map(n=>n.toString(16).padStart(2,'0')).join(''),opacity};});if(samplesOnly)return samples;
 const rgba=s=>`rgba(${[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16)).join(',')},${s.opacity})`;
 if(g.type==='radial')return `radial-gradient(ellipse ${g.radius*100}% ${g.radius*100}% at ${g.cx*100}% ${g.cy*100}%,${samples.map(s=>rgba(s)+' '+s.position*100+'%').join(',')})`;
 const dx=(g.end.x-g.start.x)*w,dy=(g.end.y-g.start.y)*h,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d,line=Math.abs(w*ux)+Math.abs(h*uy)||1,offset=(((g.start.x-.5)*w*ux+(g.start.y-.5)*h*uy)+line/2)/line;
 return `linear-gradient(${Math.atan2(dx,-dy)*180/Math.PI}deg,${samples.map(s=>rgba(s)+' '+((offset+s.position*d/line)*100).toFixed(3)+'%').join(',')})`;
}
