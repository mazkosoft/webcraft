/** Nine-point bounding-box reference; view coordinates, not CSS transform-origin. */
export function referencePoint(bounds,anchor=[0,0]){
 const [ax,ay]=Array.isArray(anchor)&&anchor.length===2&&anchor.every(v=>[0,.5,1].includes(v))?anchor:[0,0];
 return {x:bounds.x+bounds.w*ax,y:bounds.y+bounds.h*ay};
}
export function signedScale(value){
 if(typeof value!=="number"||!Number.isFinite(value)||value===0)throw Error('缩放必须为非零数值');
 return Math.sign(value)*Math.min(100,Math.max(.01,Math.abs(value)));
}
export function sizeWithAspect(axis,value,bounds,linked){
 if(!['w','h'].includes(axis)||!Number.isFinite(value)||value<=0)throw Error('尺寸必须为正数');
 const result={[axis]:value};
 if(linked&&bounds?.w>0&&bounds?.h>0){const other=axis==='w'?'h':'w';result[other]=value*bounds[other]/bounds[axis];}
 return result;
}
