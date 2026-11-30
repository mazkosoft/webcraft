/**
 * M6 in-document, resumable onboarding. Every stage points to a REAL editor
 * control; no demo-only project, template screenshot, hidden auto-edits or
 * forced completion. Skip/back/close always preserve the current document.
 */
export const m6GuideSteps=[
 {id:'structure',name:'建立结构',description:'先规划内容层级：打开结构面板，认识页面与容器。也可以先创建页面。',action:'打开页面结构'},
 {id:'layout',name:'组织布局',description:'在实际画布添加内容区或调整 Flex / Grid 布局；不需要编写 CSS。',action:'打开布局工具'},
 {id:'style',name:'建立风格',description:'调整配色、背景、文字和共享样式，预览最终视觉。',action:'打开网站设计'},
 {id:'component',name:'复用组件',description:'将导航或图形创建成主件，再在页面插入关联实例；局部覆盖可以保持独立。',action:'打开组件与资源'},
 {id:'assemble',name:'拼装内容',description:'在正在编辑的 HTML 页面放置文字、图形和图片等真实内容。',action:'插入文字'},
 {id:'detail',name:'检查细节',description:'选中并调整对象的尺寸、颜色和文本；用撤销和重做检验操作。',action:'打开属性面板'},
 {id:'preview',name:'预览网站',description:'切换到测试交互模式，确认链接和状态；保存仍是本地行为，之后再单独发布。',action:'切换测试交互'}
];
export function normalizeGuideState(value){
 if(value===undefined||value===null)return {version:1,index:0,visited:[],skipped:[],dismissed:false};
 if(!value||typeof value!=='object'||Array.isArray(value)||
  Object.keys(value).some(key=>!['version','index','visited','skipped','dismissed'].includes(key))||
  value.version!==1||!Number.isInteger(value.index)||value.index<0||value.index>m6GuideSteps.length||
  !Array.isArray(value.visited)||!Array.isArray(value.skipped)||typeof value.dismissed!=='boolean')
  throw Error('M6 引导进度格式无效');
 const known=new Set(m6GuideSteps.map(step=>step.id));
 for(const items of [value.visited,value.skipped])
  if(items.length>m6GuideSteps.length||new Set(items).size!==items.length||
    items.some(id=>!known.has(id)))throw Error('M6 引导阶段无效');
 return {version:1,index:value.index,visited:[...value.visited],skipped:[...value.skipped],dismissed:value.dismissed};
}
export function stepGuide(value,action){
 const next=normalizeGuideState(value);
 if(action==='reset')return normalizeGuideState();
 if(action==='resume'){next.dismissed=false;return next;}
 if(action==='close'){next.dismissed=true;return next;}
 if(action==='back'){next.index=Math.max(0,next.index-1);next.dismissed=false;return next;}
 if(!['visit','skip','finish'].includes(action))throw Error('无效的引导操作');
 if(action==='finish'){
  next.dismissed=true;next.index=m6GuideSteps.length;return next;
 }
 if(next.index>=m6GuideSteps.length)throw Error('引导已经结束');
 const id=m6GuideSteps[next.index].id,target=action==='skip'?'skipped':'visited',other=target==='visited'?'skipped':'visited';
 next[target]=[...new Set([...next[target],id])];
 next[other]=next[other].filter(v=>v!==id);
 next.index=Math.min(next.index+1,m6GuideSteps.length);
 return next;
}
