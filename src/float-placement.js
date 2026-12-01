// Pick a position within the existing workspace. Coordinates passed by the
// caller are real viewport rectangles (e.g. a zoomed iframe selection).
export function floatPlacement(area,{width,height,anchor,avoid=[],gutter=12}){
 const w=Math.max(1,Math.min(width,area.width-gutter*2)),h=Math.max(1,Math.min(height,area.height-gutter*2));
 const lastX=Math.max(gutter,area.width-w-gutter),lastY=Math.max(gutter,area.height-h-gutter);
 const local=r=>({left:r.left-area.left,top:r.top-area.top,right:r.right-area.left,bottom:r.bottom-area.top});
 const live=r=>r&&[r.left,r.top,r.right,r.bottom].every(Number.isFinite);
 const focus=live(anchor)?local(anchor):{left:area.width/2,top:area.height/2,right:area.width/2,bottom:area.height/2};
 const obstacles=avoid.filter(live).map(local);
 const candidateX=[lastX,gutter,focus.right+gutter,focus.left-w-gutter,focus.left,focus.right-w];
 const candidateY=[gutter,lastY,focus.top,focus.bottom+gutter,focus.top-h-gutter,focus.bottom-h];
 const overlap=(x,y,r)=>Math.max(0,Math.min(r.right+gutter/2,x+w)-Math.max(r.left-gutter/2,x))*Math.max(0,Math.min(r.bottom+gutter/2,y+h)-Math.max(r.top-gutter/2,y));
 let best={score:Infinity};
 for(const X of candidateX)for(const Y of candidateY){
  const x=Math.max(gutter,Math.min(lastX,X)),y=Math.max(gutter,Math.min(lastY,Y));
  const distance=Math.hypot(x+w/2-(focus.left+focus.right)/2,y+h/2-(focus.top+focus.bottom)/2);
  const score=overlap(x,y,focus)*1000+obstacles.reduce((n,r)=>n+overlap(x,y,r)*50,0)+distance+(x+w>area.width/2?0:10);
  if(score<best.score)best={x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),score};
 }
 const {score,...geometry}=best;return geometry;
}
