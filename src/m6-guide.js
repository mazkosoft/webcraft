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
export function mountM6Guide({root,getProject,onChange,openStructure,openLayout,openStyle,
 openComponents,insertText,openDetails,togglePreview}){
 const section=document.createElement('aside');
 section.id='m6-guide';section.className='m6-guide';section.hidden=true;
 section.setAttribute('aria-label','实战入门引导');
 section.innerHTML='<header><div><small>WEBCRAFT / REAL PROJECT</small><strong>跟着自己的项目完成网站</strong></div><button type="button" id="m6-guide-close" aria-label="隐藏引导">×</button></header>'+
 '<div class="m6-guide-progress" role="progressbar" aria-label="入门引导进度" aria-valuemin="0" aria-valuemax="7"></div>'+
 '<h3 id="m6-guide-step" tabindex="-1" aria-live="polite"></h3><p id="m6-guide-description"></p><p class="m6-guide-note">所有操作都会发生在当前项目；没有示范工程，关闭或跳过不会清空作品。</p>'+
 '<nav><button id="m6-guide-back">上一步</button><button id="m6-guide-action">前往操作</button><button id="m6-guide-skip">跳过</button><button id="m6-guide-next">完成这一步</button></nav><div id="m6-guide-status" role="status"></div>';
 root.append(section);
 const $=query=>section.querySelector(query);
 const actions=[openStructure,openLayout,openStyle,openComponents,insertText,openDetails,togglePreview];
 let returnFocus=null;
 function focusStep(){$('#m6-guide-step').focus();}
 function restoreFocus(){
  const target=returnFocus?.isConnected&&!returnFocus.closest('[hidden]')?returnFocus:root.querySelector('#m6-guide-open');
  if(target&&!target.disabled)target.focus();
  returnFocus=null;
 }
 function state(){return normalizeGuideState(getProject().editorGuide);}
 function mutate(action){
  const before=state(),after=stepGuide(before,action);
  getProject().editorGuide=after;
  onChange({before,after,action});
  render();
 }
 function render(){
  if(section.hidden)return;
  const s=state(),end=s.index>=m6GuideSteps.length;
  const progress=Math.min(s.index,m6GuideSteps.length);
  $('.m6-guide-progress').setAttribute('aria-valuenow',String(progress));
  $('.m6-guide-progress').style.setProperty('--m6-progress',(progress/m6GuideSteps.length*100)+'%');
  $('#m6-guide-back').disabled=s.index===0;
  $('#m6-guide-action').hidden=end;$('#m6-guide-skip').hidden=end;
  $('#m6-guide-next').textContent=end?'结束引导，继续编辑':'完成这一步';
  $('#m6-guide-step').textContent=end?'入门流程已走完':(s.index+1)+' / '+m6GuideSteps.length+' · '+m6GuideSteps[s.index].name;
  $('#m6-guide-description').textContent=end?
   '回到当前画布继续编辑；完成新手引导不会自动保存、导出或公开你的网页。':
   m6GuideSteps[s.index].description;
  $('#m6-guide-action').textContent=end?'':m6GuideSteps[s.index].action;
  $('#m6-guide-status').textContent=s.visited.length+' 步已体验 · '+s.skipped.length+' 步已跳过';
 }
 const open=()=>{
  if(!getProject())return;
  if(!section.hidden)return;
  returnFocus=document.activeElement;
  if(state().index===m6GuideSteps.length){
   // Review from the beginning without erasing completed document content.
   mutate('reset');
  }
  section.hidden=false;mutate('resume');focusStep();
 };
 const close=()=>{mutate('close');section.hidden=true;restoreFocus();};
 $('#m6-guide-close').onclick=close;
 section.addEventListener('keydown',event=>{if(event.key==='Escape'&&!section.hidden){event.preventDefault();event.stopPropagation();close();}});
 $('#m6-guide-back').onclick=()=>{mutate('back');focusStep();};
 $('#m6-guide-skip').onclick=()=>{mutate('skip');focusStep();};
 $('#m6-guide-next').onclick=()=>{mutate(state().index>=m6GuideSteps.length?'finish':'visit');
  if(state().dismissed){section.hidden=true;restoreFocus();}else focusStep();};
 $('#m6-guide-action').onclick=()=>{
  const s=state(),run=actions[s.index];
  if(!run)return;
  run();
  $('#m6-guide-status').textContent='已打开真实编辑工具。操作完成后点击「完成这一步」，或选择跳过。';
 };
 return {open,render,destroy(){section.remove();}};
}
