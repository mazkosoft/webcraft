// Self-contained, shared with the isolated imported canvas. Coordinates are document pixels.
export function precisionGeometry(action,data){
 if(action==='snap'){
  const {box,targets=[],guides=[],tolerance=6,grid=8,gridEnabled=false,axes=['x','y']}=data,result={x:box.x,y:box.y,lines:[]};
  for(const axis of axes){const size=axis==='x'?'w':'h';let best=null;const offer=(position,own,kind,priority)=>{const delta=position-(box[axis]+box[size]*own);if(Math.abs(delta)>tolerance)return;if(!best||priority<best.priority||priority===best.priority&&Math.abs(delta)<Math.abs(best.delta))best={delta,position,kind,priority};};
   for(const g of guides.filter(g=>g.axis===axis))for(const own of [0,.5,1])offer(g.position,own,'guide',0);
   for(const t of targets)for(const own of [0,.5,1])for(const edge of [0,.5,1])offer(t[axis]+t[size]*edge,own,'object',1);
   if(!best&&gridEnabled&&grid>0)offer(Math.round(box[axis]/grid)*grid,0,'grid',2);
   if(best){result[axis]+=best.delta;result.lines.push({axis,position:best.position,kind:best.kind});}
  }return result;
 }
 if(action==='distribute'){
  const {axis,items,gap}=data,size=axis==='x'?'w':'h',sorted=items.map(i=>({...i})).sort((a,b)=>a[axis]-b[axis]);if(sorted.length<2)return sorted;
  const spacing=Number.isFinite(gap)?gap:(sorted.at(-1)[axis]+sorted.at(-1)[size]-sorted[0][axis]-sorted.reduce((sum,i)=>sum+i[size],0))/(sorted.length-1);let pos=sorted[0][axis];return sorted.map(item=>{const result={...item,[axis]:pos};pos+=item[size]+spacing;return result;});
 }
 return null;
}
export const defaultPrecision=()=>({grid:false,snap:true,objects:true,canvas:true,guideSnap:true,gridSnap:false,rulers:true,gridSize:8,subdivisions:4,guides:{}});
export function normalizePrecision(input={}){const p=defaultPrecision();if(!input||typeof input!=='object')return p;for(const key of ['grid','snap','objects','canvas','guideSnap','gridSnap','rulers'])if(typeof input[key]==='boolean')p[key]=input[key];if(Number.isFinite(input.gridSize))p.gridSize=Math.max(2,Math.min(512,input.gridSize));if(Number.isInteger(input.subdivisions))p.subdivisions=Math.max(1,Math.min(16,input.subdivisions));for(const [page,list]of Object.entries(input.guides||{}).slice(0,5000)){if(!/\.html?$/i.test(page)||!Array.isArray(list))continue;p.guides[page]=list.slice(0,100).filter(g=>['x','y'].includes(g?.axis)&&Number.isFinite(g.position)&&Math.abs(g.position)<100000).map(g=>({id:typeof g.id==='string'?g.id.slice(0,80):crypto.randomUUID(),axis:g.axis,position:g.position}));}return p;}
export function upsertPrecisionGuide(list,g){
 const remaining=list.filter(item=>item.id!==g.id);if(g.remove)return {accepted:true,list:remaining};
 if(!['x','y'].includes(g.axis)||!Number.isFinite(g.position)||Math.abs(g.position)>=100000)return {accepted:false,list,reason:'请输入有效的参考线位置（-99999 至 99999 px）'};
 if(remaining.length>=100)return {accepted:false,list,reason:'当前页面最多保存 100 条参考线，请先删除不需要的参考线'};
 const item={id:g.id,axis:g.axis,position:Math.round(g.position*100)/100},index=list.findIndex(item=>item.id===g.id);if(index>=0){const next=list.slice();next[index]=item;return {accepted:true,list:next};}return {accepted:true,list:[...remaining,item]};
}
