/**
 * Safe mobile-first layout preset. The project retains its canonical base CSS
 * and every other breakpoint. Only one mobile override is added atomically.
 */
export function stageMobileSingleColumn(patch,mode){
 if(!patch||typeof patch!=='object'||Array.isArray(patch))
  throw Error('请先选择一个可编辑布局容器');
 if(!['row','grid'].includes(mode))
  throw Error('只有水平 Flex 或 Grid 布局可以一键转换成手机单列');
 const next=structuredClone(patch);
 if(next.design?.locked)throw Error('对象已锁定，不能修改移动端布局');
 const mobile={...(next.variants?.mobile||{})};
 const css={...(mobile.css||{})};
 if(mode==='grid'){
  css.display='grid';
  css['grid-template-columns']='minmax(0, 1fr)';
 }else{
  css.display='flex';
  css['flex-direction']='column';
 }
 next.variants={...(next.variants||{}),mobile:{...mobile,css}};
 return next;
}
