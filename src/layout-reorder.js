/**
 * Layout preview semantics. CSS `order` is only meaningful for flex/grid children.
 * This helper deliberately never edits the DOM or assumes a computed order is an HTML order.
 */
export function visualChildren(children=[],direction='row'){
 return children.map((child,index)=>({...child,_index:index})).sort((a,b)=>{
  const first=Number(a.order??0),second=Number(b.order??0);
  return (Number.isFinite(first)?first:0)-(Number.isFinite(second)?second:0)||a._index-b._index;
 }).map(({_index,...child})=>child)[/^(?:row|column)-reverse$/.test(direction)?'reverse':'slice']();
}

/** A safety gate: do not claim CSS order changes normal flow, free elements or explicitly placed grid tracks. */
export function reorderCapability({mode='flow',children=[],shared=false,enabled=false,truncated=false}={}){
 if(!enabled)return {ok:false,reason:'请先选择可编辑的布局容器'};
 if(shared)return {ok:false,reason:'共享样式模式不能调整单个实例的子项顺序；请返回当前对象'};
 if(!['row','column','grid'].includes(mode))return {ok:false,reason:'常规流中的子项顺序需调整 HTML 结构，不能使用 CSS 排序'};
 if(truncated||children.length>12)return {ok:false,reason:'子项超过 12 个时先到图层面板处理；此处不对未展示的对象排序'};
 if(children.some(child=>!child.key)||new Set(children.map(child=>child.key)).size!==children.length)return {ok:false,reason:'存在无法唯一识别的子项，不能安全排序'};
 if(children.some(child=>child.outOfFlow))return {ok:false,reason:'存在自由摆放的子项；请先分离后再排序，避免误解排列结果'};
 if(children.some(child=>child.explicitGridPlacement))return {ok:false,reason:'子项使用了固定 Grid 网格线；仅调整 order 可能不会改变实际位置'};
 if(children.some(child=>child.locked))return {ok:false,reason:'包含已锁定子项，请先解除锁定'};
 return {ok:children.length>1,reason:children.length>1?'拖动子项或按 Alt + 方向键调整视觉顺序':'至少需要两个子项'};
}

/**
 * Produce one batch of CSS order declarations for a user-requested *visual* order.
 * For reversed flex axes, CSS order and visual direction are opposite.
 * The result does not mutate the source array.
 */
export function planVisualReorder(children,moving,target,side='before',direction='row'){
 if(!['before','after'].includes(side))throw Error('未知排序方向');
 const visible=visualChildren(children,direction).map(child=>child.key);
 if(moving===target||!visible.includes(moving)||!visible.includes(target))return null;
 const desired=visible.filter(key=>key!==moving),at=desired.indexOf(target)+(side==='after'?1:0);
 desired.splice(at,0,moving);
 if(desired.every((key,index)=>key===visible[index]))return null;
 const cssOrder=/^(?:row|column)-reverse$/.test(direction)?[...desired].reverse():desired;
 return {visual:desired,orderByKey:Object.fromEntries(cssOrder.map((key,index)=>[key,String(index)]))};
}
