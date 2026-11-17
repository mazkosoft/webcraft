export function validateImageFill(fill){
 if(!fill||typeof fill.src!=='string'||!fill.src||!['cover','contain'].includes(fill.fit)||!['width','height','x','y','scale'].every(k=>Number.isFinite(fill[k]))||fill.width<=0||fill.height<=0||fill.width>100000||fill.height>100000||Math.abs(fill.x)>100||Math.abs(fill.y)>100||fill.scale<.01||fill.scale>100)throw Error('图片蒙版参数无效');return fill;
}
/** Self-contained so the same aspect-preserving math can run inside the imported frame. */
export function imageFillGeometry(fill,viewBox,renderSize=null){
 const [vx,vy,vw,vh]=viewBox,nw=fill.width*vw/(renderSize?.[0]||vw),nh=fill.height*vh/(renderSize?.[1]||vh),base=fill.fit==='contain'?Math.min(vw/nw,vh/nh):Math.max(vw/nw,vh/nh),w=nw*base*fill.scale,h=nh*base*fill.scale;
 return {x:vx+fill.x*vw-w/2,y:vy+fill.y*vh-h/2,w,h};
}
