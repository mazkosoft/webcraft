/**
 * Locate visible, actual adjacent-child gaps for canvas handles. This is geometry
 * only: never infer authored CSS units or make a layout edit from a rectangle.
 */
export function layoutGapHandles(boxes,{max=12,tolerance=6,expectedGaps=null,gapTolerance=3}={}){
 if(!Array.isArray(boxes)||boxes.length<2)return [];
 const valid=boxes.slice(0,80).filter(b=>b&&[b.x,b.y,b.w,b.h].every(Number.isFinite)&&b.w>0&&b.h>0);
 const candidates=[];
 const overlap=(a,b,start,size)=>Math.max(0,Math.min(a[start]+a[size],b[start]+b[size])-Math.max(a[start],b[start]));
 for(const a of valid){
  let right=null,bottom=null;
  for(const b of valid){
   if(a===b)continue;
   const ox=overlap(a,b,'x','w'),oy=overlap(a,b,'y','h');
   const dx=b.x-a.x-a.w,dy=b.y-a.y-a.h;
   if(dx>=-0.5&&oy>=Math.min(a.h,b.h)*.45&&(!right||dx<right.gap))right={a,b,gap:dx};
   if(dy>=-0.5&&ox>=Math.min(a.w,b.w)*.45&&(!bottom||dy<bottom.gap))bottom={a,b,gap:dy};
  }
  if(right){const {b,gap}=right;candidates.push({axis:'x',x:a.x+a.w+Math.max(0,gap)/2,y:(Math.max(a.y,b.y)+Math.min(a.y+a.h,b.y+b.h))/2,gap});}
  if(bottom){const {b,gap}=bottom;candidates.push({axis:'y',x:(Math.max(a.x,b.x)+Math.min(a.x+a.w,b.x+b.w))/2,y:a.y+a.h+Math.max(0,gap)/2,gap});}
 }
 const output=[];for(const c of candidates){
  // CSS gap is not equivalent to visual space from margins or space-between.
  // Only expose a direct CSS gap handle when measured adjacency agrees with it.
  if(expectedGaps){const expected=expectedGaps[c.axis];if(!Number.isFinite(expected)||Math.abs(c.gap-expected)>gapTolerance)continue;}
  if(output.some(p=>p.axis===c.axis&&Math.abs(p.x-c.x)<tolerance&&Math.abs(p.y-c.y)<tolerance))continue;
  output.push(c);if(output.length>=max)break;
 }
 return output;
}
