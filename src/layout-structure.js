/** Persistent order of stable direct children, applied after parent relocation. */
export function applyDOMOrder(parent, ordered, edge){
 if(edge==='start'||edge==='end'){
  const members=new Set(ordered);
  let anchor=edge==='start'?[...parent.childNodes].find(node=>!members.has(node))||null:null;
  for(const node of [...ordered].reverse()){
   if(node.nextSibling!==anchor||node.parentNode!==parent)parent.insertBefore(node,anchor);
   anchor=node;
  }
  return true;
 }
 const members=new Set(ordered);
 const children=Array.from(parent.childNodes);
 const slots=children.map(node=>members.has(node));
 let index=0;
 const desired=children.map((node,i)=>slots[i]?ordered[index++]:node);
 if(index!==ordered.length||new Set(ordered).size!==ordered.length)return false;
 let anchor=null;
 for(let i=desired.length-1;i>=0;i--){
  const node=desired[i];
  // Unrelated DOM nodes are never moved, including script and text nodes.
  if(members.has(node)&&(node.nextSibling!==anchor))parent.insertBefore(node,anchor);
  anchor=node;
 }
 return true;
}

/** Geometry uses iframe client coordinates, matching DOMRect and pointer events. */
export function planLayoutDrop({source,sourceParent,target,point,local=false,sourceProblem='',sourceOrder=0}){
 const fail=reason=>({ok:false,reason,key:target?.key,rect:target?.rect});
 if(!target)return fail('请拖到可接收对象的 HTML 容器');
 if(sourceProblem)return fail(sourceProblem);
 if(target.problem)return fail(target.problem);
 if(target.locked)return fail('目标容器已锁定');
 if(local)return fail('HTML 结构会影响所有宽度，请先关闭「仅当前宽度档」');
 const children=target.children||[],moving=children.find(child=>child.key===source);
 const flex=['flex','inline-flex'].includes(target.display);
 const grid=['grid','inline-grid'].includes(target.display);
 if((flex||grid)&&(Number(sourceOrder)!==0||children.some(child=>Number(child.order||0)!==0)))return fail('存在 CSS order，DOM 顺序不能可靠代表视觉顺序');
 if(grid&&target.dense)return fail('密集网格会自动补空位，无法保证插入预览');
 if(grid&&children.some(child=>child.placed))return fail('子项绑定了固定网格线，请先改为自动网格放置');
 if(children.length+(moving?0:1)>1000)return fail('排列范围超过 1000 个流式子项');
 if(children.some(child=>child.locked))return fail('排列范围包含锁定的子项');
 if(children.some(child=>!child.key||!child.rect?.w||!child.rect?.h))return fail('存在无法识别或测量的流式子项');
 if(target.writingMode&&target.writingMode!=='horizontal-tb')return fail('暂不支持竖排文字容器的插入预览');
 const horizontal=flex?!target.direction?.startsWith('column'):grid?!target.flow?.startsWith('column'):false;
 const reversed=flex&&target.direction?.endsWith('-reverse');
 const sign=(reversed?-1:1)*(horizontal&&target.rtl?-1:1);
 const axis=horizontal?'x':'y',size=horizontal?'w':'h',cross=horizontal?'y':'x',span=horizontal?'h':'w';
 const bandDistance=r=>Math.max(0,r[cross]-point[cross],point[cross]-r[cross]-r[span]);
 let nearest=null;
 for(const child of children){
  const r=child.rect,band=bandDistance(r),distance=Math.abs(point[axis]-r[axis]-r[size]/2);
  if(!nearest||band<nearest.band||band===nearest.band&&distance<nearest.distance)nearest={child,band,distance};
 }
 const remaining=children.filter(child=>child.key!==source).map(child=>child.key);
 const reference=nearest?.child,rect=reference?.rect;
 const after=!!rect&&(point[axis]-rect[axis]-rect[size]/2)*sign>=0;
 const index=!reference?0:reference===moving?children.indexOf(moving):remaining.indexOf(reference.key)+(after?1:0);
 const order=remaining.toSpliced(index,0,source);
 const noop=!!moving&&sourceParent===target.key&&order.length===children.length&&order.every((key,i)=>key===children[i]?.key);
 const line=rect?{axis,edge:rect[axis]+((after?sign>0:sign<0)?rect[size]:0),start:rect[cross],size:rect[span]}:null;
 return {ok:true,noop,source,sourceParent,target:target.key,key:target.key,rect:target.rect,order,line,
  side:reference?(after?'after':'before'):'inside',reference:reference?.key,referenceName:reference?.name,
  name:target.name,layout:flex?'弹性排列':grid?'自动网格':'普通文档流'};
}
