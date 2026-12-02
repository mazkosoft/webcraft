import {validateSourcePagePatchEdit} from './source-project.js';
import {styleCatalog,appendRule,editRule,stylePageIndex,stylePages,stylePayload} from './css-source.js';
import {validateStyleValue} from './structural-model.js';
import {parseColor,cssColor} from './color-model.js';
import {transferableStyleKeys} from './style-clipboard.js';
import {gradientPaint} from './gradient-data.js';
import {cornerKeys} from './ux-control-model.js';
import {addStylePreset,deleteStylePreset,mergeStylePresets,normalizeStylePresets,stylePresetKey,validatePresetStyle} from './style-presets.js';
import {siteStyleRoles,siteStyleDefaultPrefix,siteStyleDefaults,portableSiteFontFamily} from './site-style-defaults.js';
import {managedSiteTheme,planSiteTheme,siteThemeDefaults as defaults,siteThemeTokens} from './site-design-theme.js';

import {snapshotThumbnail} from './resource-thumbnail.js';
import {addInstance} from './m5-project-ops.js';
import {lookAppearanceKeys as appearanceKeys,managedLookRule,editableLookCaptureBoundary} from './authored-look.js';
const themeGroups=[
 ['色彩',['accent','surface','text','border']],
 ['文字',['font','title-size','body-size','leading']],
 ['形状与节奏',['space','radius','shadow']]
];
const themeChoices={
 font:[['系统字体','system-ui, sans-serif'],['无衬线','Arial, sans-serif'],['衬线','Georgia, serif'],['等宽','monospace']],
 'title-size':[['紧凑','1.5rem'],['随宽度变化','clamp(2rem, 4vw, 3rem)'],['大标题','3rem']],
 'body-size':[['小','0.875rem'],['标准','1rem'],['大','1.25rem']],
 leading:[['紧凑','1.35'],['标准','1.6'],['疏朗','1.85']],
 radius:[['直角','0px'],['微圆','4px'],['圆润','12px'],['大圆','24px']],
 space:[['紧凑','8px'],['标准','16px'],['疏朗','24px'],['宽松','40px']],
 shadow:[['无','none'],['轻','0 2px 8px rgb(0 0 0 / 12%)'],['中','0 6px 18px rgb(0 0 0 / 18%)'],['深','0 12px 28px rgb(0 0 0 / 25%)']]
};
export function createSiteDesign({getProject,getState,commitFiles,commitSiteTheme,colorPicker,send,refreshStyles,setCSS,editShared,capturePreset,canCapturePreset,presetSelection,applyPreset,notice,commitAuthoredLook,openMaster,captureLook}){
 const element=document.createElement('section');element.className='site-design-panel';element.innerHTML=`<header class="site-design-scope"><button type="button" data-site-connect>让所有页面使用此主题</button><details><summary>高级设置</summary><label>样式来源<select data-site-source></select></label><p data-site-impact></p><p>连接主题时添加共享样式表。选「应用页面基础」后，背景和字体开始使用主题。</p></details></header>
 <nav role="tablist" aria-label="网站设计分类"><button data-site-tab="overview" role="tab" aria-selected="true">主题</button><button data-site-tab="variables" role="tab" aria-selected="false">设计变量</button></nav>
 <section data-site-section="overview"><div class="site-design-sample"><strong>标题样式</strong><span>正文样式与段落间距</span><b>强调色</b></div><div class="site-theme-controls"></div><button type="button" data-site-base>应用页面基础</button></section>
 <section data-site-section="variables" hidden><p>只有引用同一变量的对象会同步变化。</p><button data-site-defaults>建立基础变量</button><div class="site-variable-list"></div><details><summary>编辑自定义变量</summary><label>变量名称<input data-site-variable-name placeholder="--site-accent"></label><label>变量值<input data-site-variable-value placeholder="#739cc7 / 24px"></label><button data-site-variable-save>保存变量</button></details><button data-site-theme>将基础变量应用到页面</button></section>
 <p class="site-design-status" role="status"></p>`;
 const library=document.createElement('section');library.className='visual-style-library';
 library.innerHTML=`<div class="visual-style-segments" aria-label="样式库范围"><button type="button" data-style-shelf="project" aria-pressed="true">项目</button><button type="button" data-style-shelf="global" aria-pressed="false">我的样式</button></div><label>搜索样式<input type="search" data-visual-style-search placeholder="输入名称"></label><div class="visual-style-segments" aria-label="样式类别"><button type="button" data-style-category="all" aria-pressed="true">全部</button><button type="button" data-style-category="look" aria-pressed="false">外观</button><button type="button" data-style-category="type" aria-pressed="false">文字</button></div><details class="visual-style-create"><summary>保存当前外观</summary><label>样式名称<input data-site-style-name maxlength="60" placeholder="例如 主按钮"></label><button type="button" data-site-style-save>保存并应用</button><button type="button" data-site-style-save-only>仅保存到样式库</button><input type="checkbox" data-site-replace-local checked hidden></details><div class="visual-style-transfer" hidden><button type="button" data-global-style-import>导入样式</button><button type="button" data-global-style-export>导出样式</button><input type="file" id="dom-style-preset-file" accept=".json,application/json" hidden></div><div class="site-style-list"></div><p class="site-style-status" role="status"></p>`;
 let shelf='project',styleCategory='all',selectedStyleName=null;
 const localStyles=()=>normalizeStylePresets(JSON.parse(localStorage.getItem(stylePresetKey)||'[]'));
 const updateLocalStyles=list=>localStorage.setItem(stylePresetKey,JSON.stringify(list));
 const $=selector=>element.querySelector(selector)||library.querySelector(selector);
 let signature='',sourceKey=null,preferredSource=null,projectId=null,connectedPage=null,cachedFiles=[],scopeOptions=[],connecting=false;
 const currentSource=()=>scopeOptions.find(option=>option.key===sourceKey);
 const sourceRules=()=>styleCatalog(getProject()).filter(rule=>rule.key===sourceKey);
 const ownerFor=name=>sourceRules().findLast(rule=>rule.selector===':root'&&!rule.conditions.length&&!rule.readOnly&&Object.hasOwn(rule.css,name));
 function status(message){$('.site-design-status').textContent=message;$('.site-style-status').textContent=message;}
 function sync(ids=[],createdKeys=[]){
  const allowCreateRules=Array.isArray(ids)?ids:[ids];
  refreshStyles();
  const sheets=stylePayload(getProject()).map(sheet=>({
   ...sheet,allowCreate:createdKeys.includes(sheet.key),allowCreateRules:allowCreateRules.filter(id=>sheet.rules.some(rule=>rule.id===id))
  }));
  send({type:'style-sheets',full:true,sheets});refresh();
 }
 function refreshScope(){
  const project=getProject(),page=project.entry;
  if(project.id===projectId&&page===connectedPage&&cachedFiles.length===project.files.length&&cachedFiles.every((file,index)=>file.path===project.files[index].path&&file.data===project.files[index].data))return;
  const previous=sourceKey,managed=managedSiteTheme(project);
  if(project.id!==projectId){sourceKey=null;preferredSource=null;}
  projectId=project.id;connectedPage=page;cachedFiles=project.files.map(({path,data})=>({path,data}));
  const sheets=stylePayload(project),pageIndex=stylePageIndex(project,sheets);
  const themePages=pageIndex.get(managed)||[];
  $('[data-site-connect]').hidden=!!managed&&project.files.filter(file=>/\.html?$/i.test(file.path)).every(file=>themePages.includes(file.path));
  const inline=sheets.filter(sheet=>sheet.path===page&&!sheet.media);
  scopeOptions=inline.map(sheet=>({key:sheet.key,pages:[page],name:'当前页面 · 样式 '+(sheet.block+1)}));
  if(!inline.length)scopeOptions.push({key:page,pages:[page],name:'当前页面 · 新建内联样式'});
  for(const sheet of sheets){
   if(sheet.kind!=='external')continue;
   const pages=pageIndex.get(sheet.key)||[];if(pages.includes(page))scopeOptions.push({key:sheet.key,pages,name:sheet.path});
  }
  sourceKey=scopeOptions.find(option=>option.key===preferredSource)?.key||scopeOptions.find(option=>option.key===managed)?.key||scopeOptions[0]?.key;
  const select=$('[data-site-source]'),optionSignature=scopeOptions.map(item=>item.key+'\n'+item.name).join('\n');
  if(select.dataset.signature!==optionSignature){select.dataset.signature=optionSignature;select.replaceChildren(...scopeOptions.map(item=>new Option(item.name,item.key)));}
  if(select.value!==sourceKey)select.value=sourceKey;
  if(previous!==sourceKey)signature='';
  $('[data-site-connect]').textContent=managed?'连接主题到其余页面':'让所有页面使用此主题';
 }
 function renderImpact(){
  const source=currentSource();if(!source)return;
  const impact=$('[data-site-impact]');
  impact.textContent=(source.pages.length===1?'影响 1 个页面':'影响 '+source.pages.length+' 个页面')+' · '+source.pages.slice(0,3).join('、')+(source.pages.length>3?' 等':'');
  impact.title=source.pages.join('\n');
 }
 function applyDeclarations(entries,label){
  const project=getProject(),createdIds=[],createdKeys=[];let before,after;
  for(const [selector,changes] of entries){
   const old=sourceRules().findLast(rule=>rule.selector===selector&&!rule.conditions.length&&!rule.readOnly);
   const delta=Object.fromEntries(Object.entries(changes).filter(([property,value])=>old?.css[property]!==value));
   if(!Object.keys(delta).length)continue;
   if(old){const result=editRule(project,old.id,delta);before??=result.before;after=result.after;continue;}
   const key=stylePayload(project).find(sheet=>sheet.key===sourceKey)?.key||stylePayload(project).findLast(sheet=>sheet.path===sourceKey)?.key||sourceKey;
   const created=appendRule(project,key,selector),updated=editRule(project,created.rule.id,delta);
   before??=created.before;after=updated.after;createdIds.push(created.rule.id);if(created.createdKey)createdKeys.push(created.createdKey);
  }
  if(before){commitFiles(before,after,label);sync(createdIds,createdKeys);}
 }
 const write=(selector,changes,label)=>applyDeclarations([[selector,changes]],label);
 function saveToken(name,value){
  if(!/^--[-_\p{L}][-_\p{L}\p{N}]*$/u.test(name))throw Error('变量名称以 -- 开头，后面使用文字、数字或连字符');
  if(!value.trim())throw Error('请输入变量值');
  validateStyleValue(value);
  const type=siteThemeTokens[name]?.[1];if(type&&!CSS.supports(type,value))throw Error('数值不符合「'+siteThemeTokens[name][0]+'」的格式');
  const owner=ownerFor(name);
  if(owner){
   if(owner.css[name]===value)return;
   const result=editRule(getProject(),owner.id,{[name]:value});commitFiles(result.before,result.after,'修改设计变量 '+name);sync();
  }else write(':root',{[name]:value},'新增设计变量 '+name);
 }
 function establishDefaults(){
  const present=Object.assign({},...sourceRules().filter(rule=>rule.selector===':root'&&!rule.conditions.length).map(rule=>rule.css));
  write(':root',Object.fromEntries(Object.entries(defaults).filter(([key])=>present[key]===undefined)),'建立网站基础变量');
 }
 function applyBase(){
  applyDeclarations([['body',{'background-color':'var(--site-surface, #fff)',color:'var(--site-text, #252525)','font-family':'var(--site-font, Arial, sans-serif)','font-size':'var(--site-body-size, 1rem)','line-height':'var(--site-leading, 1.6)'}],[':where(h1)',{'font-size':'var(--site-title-size, 2rem)'}]],'应用网站基础主题');
  status('已应用页面背景、文字、字体与标题字号；其他来源的更高优先级仍然有效。');
 }
 function linkAppearance(p,state,className,part,css){
  const replace=$('[data-site-replace-local]').checked;
  let classes=(p.attributes?.class??state.info.attributes?.class??'').split(/\s+/).filter(Boolean);
  if(replace){
   const ending=part?'::'+part:'';
   const known=new Set(namedStyles().filter(rule=>rule.selector.endsWith(ending)&&/^\.hs-style-[^ :]+(?:::before|::after)?$/.test(rule.selector)&&(!part?!/::/.test(rule.selector):true)).map(rule=>rule.selector.slice(1,ending?-ending.length:undefined)));
   classes=classes.filter(name=>!known.has(CSS.escape(name)));
  }
  (p.attributes??={}).class=[...new Set(classes.concat(className))].join(' ');
  p.binding??={tag:state.info.tag,namespace:state.info.namespace};
  if(!replace)return;
  const target=part?p.appearance?.[part]:p;if(!target)return;
  for(const key of Object.keys(css)){delete target.css?.[key];if(['color','background-color'].includes(key))delete target[key];}
  // The uniform radius editor writes both the shorthand and its four longhands.
  // Adopting a shared shorthand must not leave the inline longhands overriding it.
  if(css['border-radius']!==undefined)for(const key of cornerKeys)delete target.css?.[key];
  if(css['background-image']!==undefined){delete target.gradient;delete target.design?.gradient;delete target.design?.background;}
  if(css.opacity!==undefined)delete target.design?.opacity;
  if(css['font-size']!==undefined)delete target.design?.fontSize;
 }
 function unlinkStyle(rule){
  const state=getState(),project=getProject(),path=project.entry;
  if(!state.enabled||state.shared||state.part||!/^[.][\p{L}\p{N}_-]+$/u.test(rule.selector))throw Error('请选择关联了此外观的对象整体');
  const name=rule.selector.slice(1),before=structuredClone(project.patches[path]||{}),next=structuredClone(before),patch=next[state.key]??={};
  const classes=(patch.attributes?.class??state.info.attributes?.class??'').split(/\s+/).filter(Boolean);
  if(!classes.includes(name))throw Error('选中对象没有关联此外观');
  if(namedStyleAlternatives(rule))throw Error('此外观包含不同屏幕或交互状态的版本，请先在高级样式核对这些版本。');
  (patch.attributes??={}).class=classes.filter(item=>item!==name).join(' ');
  patch.binding??={tag:state.info.tag,namespace:state.info.namespace};
  patch.css={...Object.fromEntries(Object.keys(rule.css).map(key=>[key,state.css[key]??rule.css[key]])),...patch.css};
  if(patch.css['background-image']?.includes('url(')&&rule.css['background-image']&&!(before[state.key]?.css?.['background-image']))patch.css['background-image']=rule.css['background-image'];
  validateSourcePagePatchEdit(project,path,next);
  project.patches[path]=next;
  const snapshots={files:[],bindings:structuredClone(project.editorBindings||{})};
  commitFiles({...snapshots,pagePatches:{[path]:before}},{...snapshots,pagePatches:{[path]:next}},'解除外观关联');
  send({type:'source-patches',patches:next});status('已保留当前外观。以后修改共享样式时，此对象独立。');
 }
 function namedStyleAlternatives(rule){
  return styleCatalog(getProject()).some(item=>item.id!==rule.id&&(item.selector===rule.selector&&item.conditions.length||item.selector.startsWith(rule.selector+':')));
 }
 function applyStyle(rule,{backgroundOnly=false,preview=false}={}){
  const state=getState();if(!state.enabled||state.shared)throw Error('请选择一个可编辑的对象');
  const project=getProject(),path=project.entry;
  if(!stylePages(project,rule.key).includes(path))throw Error('此样式来自另一页；先在高级样式中连接它的来源。');
  const before=structuredClone(project.patches[path]||{}),next=structuredClone(before),p=next[state.key]??={};
  const className=rule.selector.replace(/::(?:before|after)$/,'').slice(1),part=/::(before|after)$/.exec(rule.selector)?.[1];
  if(backgroundOnly){
   const background=Object.fromEntries(Object.entries(rule.css).filter(([name])=>name.startsWith('background-')));
   if(!Object.keys(background).length)throw Error('此外观没有可应用的背景');
   p.css={...p.css,...background};
   delete p['background-color'];
   delete p.design?.gradient;
   delete p.design?.background;
  }else linkAppearance(p,state,className,part,rule.css);
  validateSourcePagePatchEdit(project,path,next);
  if(preview){send({type:'source-patches',patches:next});return;}
  if(JSON.stringify(before)===JSON.stringify(next)){status('此对象已关联该外观。');return;}
  project.patches[path]=next;const snapshots={files:[],bindings:structuredClone(project.editorBindings||{})};
  commitFiles({...snapshots,pagePatches:{[path]:before}},{...snapshots,pagePatches:{[path]:next}},(backgroundOnly?'应用独立背景 ':'应用共享外观 ')+className);
  send({type:'source-patches',patches:next});status(backgroundOnly?'已应用独立背景。':'已应用样式。');
 }
 function saveGlobal(){
  const state=getState(),name=$('[data-site-style-name]').value.trim();
  if(!canCapturePreset?.()||state.shared)throw Error('请先选择一个可编辑的对象');
  const css=Object.fromEntries(appearanceKeys.map(key=>[key,state.own[key]??state.css[key]])
   .filter(([key,value])=>transferableStyleKeys.has(key)&&typeof value==='string'&&!/(?:url|var)\s*\(/i.test(value)));
  const original=capturePreset?.()||{};
  const style=validatePresetStyle(original.vectorPaint?original:state.part?{css:{},appearance:{[state.part]:{css}}}:{...original,css:{...css,...original.css}});
  updateLocalStyles(addStylePreset(localStyles(),{id:crypto.randomUUID(),name,style}));
  renderStyles();status('已保存到我的样式');
 }
 async function saveStyle(associate=false){
  if(shelf==='global')return saveGlobal();
  const state=getState();if(!state.enabled||state.shared)throw Error('请选择一个当前对象或它的独立外观');const name=$('[data-site-style-name]').value.trim();if(!name)throw Error('请输入外观名称');const className='hs-style-'+name.replace(/[^-_\p{L}\p{N}]/gu,'-').slice(0,70),selector='.'+CSS.escape(className)+(state.part?'::'+state.part:'');if(styleCatalog(getProject()).some(r=>r.selector===selector))throw Error('同名外观已存在，请修改名称或编辑已有样式');const css=Object.fromEntries(appearanceKeys.map(k=>[k,state.own[k]??state.css[k]]).filter(([,v])=>typeof v==='string'&&v));for(const [key,value]of Object.entries(css))css[key]=value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>{try{const url=new URL(a??b??c,state.frameURL);return url.origin===new URL(state.frameURL).origin?'url('+JSON.stringify(url.pathname+url.search+url.hash)+')':all;}catch{return all;}});if(state.part){Object.assign(css,Object.fromEntries(['position','left','top','right','bottom','width','height'].map(k=>[k,state.own[k]??state.css[k]]).filter(([,v])=>v)));const content=state.info.appearance?.find(item=>item.part===state.part)?.content;if(content){try{validateStyleValue(content);css.content=content;}catch{}}}
  if(css['font-family'])css['font-family']=portableSiteFontFamily(css['font-family']);
  const project=getProject(),page=project.entry;
  // A portable selection can have an original regardless of where it was
  // drawn or whether its source instance is explicitly linked.
  let capture=null,boundary=state.part?'独立装饰目前保存为 CSS，不能生成结构原版。':null;
  if(!boundary&&commitAuthoredLook){
   boundary=editableLookCaptureBoundary(project.patches[page]?.[state.key]);
   if(!boundary)try{capture=await captureLook(state.key);}catch{boundary='此来源不能安全捕获为原版。';}
   const current=getState();
   if(getProject()!==project||project.entry!==page||current.key!==state.key||!current.enabled||current.shared)
    throw Error('选区已变化，未保存样式');
  }
  const originalBindings=structuredClone(project.editorBindings||{});
  const plan=planSiteTheme(project,project.files.filter(file=>/\.html?$/i.test(file.path)).map(file=>file.path));
  const files=plan.linked.includes(page);
  const staged={...project,files:project.files.map(file=>({...file})),editorBindings:structuredClone(originalBindings)};
  const planByPath=new Map(files?plan.after.map(file=>[file.path,file]):[]);
  for(const file of staged.files)if(planByPath.has(file.path)){file.data=planByPath.get(file.path).data;planByPath.delete(file.path);}
  staged.files.push(...planByPath.values());
  if(files){
   for(const file of plan.after)if(/\.html?$/i.test(file.path)){
    if(plan.afterBindings[file.path])staged.editorBindings[file.path]=plan.afterBindings[file.path];
    else delete staged.editorBindings[file.path];
   }
  }
  const key=files?plan.key:sourceKey;
  const created=appendRule(staged,key,selector);editRule(staged,created.rule.id,css);
  const originals=new Map(project.files.map(file=>[file.path,file]));
  const modified=staged.files.filter(file=>originals.get(file.path)?.data!==file.data);
  const before={files:modified.map(file=>originals.get(file.path)).filter(Boolean),bindings:originalBindings};
  const after={files:modified,bindings:staged.editorBindings};
  if([...before.files,...after.files].reduce((size,file)=>size+file.data.length,0)>8e6)throw Error('相关页面过大，无法保留整次修改的撤销记录。');
  const next=structuredClone(project.patches[page]||{});
  if(associate){
   const patch=next[state.key]??={};
   linkAppearance(patch,state,className,state.part,css);
   before.pagePatches={[page]:structuredClone(project.patches[page]||{})};after.pagePatches={[page]:next};
  }
  if(capture&&files){
   selectedStyleName=name;
   const authored=await commitAuthoredLook({project,page,next,files:staged.files,bindings:staged.editorBindings,
    sheet:plan.key,capture,name,lookClass:className,css});
   if(authored){$('.visual-style-create').open=false;status('已保存可编辑原版；双击缩略图打开原版草稿。');return;}
   boundary='此来源不能安全提交为原版。';
  }else if(capture&&!files)boundary='此页面未能安全引用项目样式表，不能生成结构原版。';
  if(associate)project.patches[page]=next;
  selectedStyleName=name;
  project.files=staged.files;project.editorBindings=staged.editorBindings;
  commitFiles(before,after,(associate?'保存并关联样式 ':'保存样式 ')+name,{reloadPreview:files&&plan.after.length>0});
  const newSheet=files&&plan.after.some(file=>file.path===plan.key);
  sync(created.rule.id,[...(created.createdKey?[created.createdKey]:[]),...(newSheet?[plan.key]:[])]);
  if(associate)send({type:'source-patches',patches:project.patches[page]});
  $('.visual-style-create').open=false;
  status('已保存'+(associate?'并关联':'')+'。选中另一个对象，点击样式缩略图即可应用。'+(files?'':'此样式限当前页面。')+(boundary?' '+boundary+' 已保留为共享 CSS。':''));

 }
 const properties=[['background-color','填充'],['color','文字'],['border-radius','圆角'],['gap','间距'],['padding','内距'],['font-family','字体'],['font-size','字号'],['line-height','行高'],['border-color','描边'],['box-shadow','阴影']];
 function tokenValues(){
  const map=new Map();
  for(const rule of sourceRules())if(rule.selector===':root'&&!rule.conditions.length)
   for(const [key,value]of Object.entries(rule.css))if(key.startsWith('--')&&!key.startsWith(siteStyleDefaultPrefix))map.set(key,value);
  return map;
 }
 function updateSample(values){
  const sample=$('.site-design-sample');
  for(const [key,description]of Object.entries(siteThemeTokens))sample.style.setProperty(key,values.get(key)||description[2]);
  sample.dataset.themeDefined=String([...values.keys()].some(key=>Object.hasOwn(siteThemeTokens,key)));
 }
 function applyVariable(name,property){
  const state=getState();if(!state.enabled&&!state.shared){notice('先选择可编辑对象');return;}
  setCSS({...state.own,[property]:'var('+name+')'});status('已将 '+name+' 关联到当前对象；继续修改变量可更新所有引用。');
 }
 function updateToken(name,value){
  try{saveToken(name,value.trim());status('已更新 '+(siteThemeTokens[name]?.[0]||name)+'。引用它的对象会同步更新。');}
  catch(error){status(error.message);signature='';refresh();}
 }
 function paintTokenPreview(rule,name,value){
  if(!rule)return;
  const style=document.createElement('span').style;style.cssText=rule.declarationText;
  style.setProperty(name,value,rule.priorities[name]?'important':'');
  send({type:'style-declarations',key:rule.key,id:rule.id,css:{...rule.css,[name]:value},declarationText:style.cssText});
 }
 function fillThemeControls(values){
  const container=$('.site-theme-controls');container.replaceChildren();
  for(const [title,ids]of themeGroups){
   const group=document.createElement('fieldset'),heading=document.createElement('legend');
   group.className='site-theme-group';heading.textContent=title;group.append(heading);
   for(const id of ids)group.append(themeControl('--site-'+id,values));
   container.append(group);
  }
 }
 function themeControl(name,values){
   const [label,type,fallback]=siteThemeTokens[name];
   const row=document.createElement('div'),title=document.createElement('label'),input=document.createElement('input');
   row.className='site-theme-control';title.textContent=label;
   const value=values.get(name)||fallback;input.id='site-token-'+name.slice(2);title.htmlFor=input.id;input.value=values.get(name)||'';input.placeholder=fallback;input.dataset.siteToken=name;
   input.spellcheck=false;input.onchange=()=>updateToken(name,input.value);
   input.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();input.blur();}};
   row.append(title,input);
   if(type==='color'||type==='border-color'){
    const swatch=document.createElement('button');swatch.type='button';swatch.className='site-theme-swatch';
    swatch.title='选择'+label;swatch.setAttribute('aria-label',swatch.title);swatch.style.setProperty('--swatch-color',value);
    swatch.onclick=()=>{
     const initial=parseColor(value)||parseColor(fallback);
     const rule=ownerFor(name);
     colorPicker.open({color:initial.hex,alpha:initial.a,title:label,
      preview:color=>{const next=new Map(values).set(name,cssColor(color.hex,color.a));updateSample(next);paintTokenPreview(rule,name,cssColor(color.hex,color.a));},
      cancel:()=>{updateSample(values);if(rule)sync();},apply:color=>{if(rule)sync();updateToken(name,cssColor(color.hex,color.a));}});
    };
    row.append(swatch);
   }
   const choices=themeChoices[name.slice(7)];
   if(choices){
    const select=document.createElement('select');select.dataset.sitePreset=name;
    select.setAttribute('aria-label',label+'预设');
    select.append(new Option('预设',''),...choices.map(([title,value])=>new Option(title,value)));
    select.value=choices.some(([,choice])=>choice===value)?value:'';
    select.onchange=()=>{if(select.value)updateToken(name,select.value);};
    row.append(select);
   }
   return row;
 }
 function fillVariables(values){
  const list=$('.site-variable-list');list.replaceChildren();
  for(const [name,value]of values){
   const row=document.createElement('div');row.className='site-variable-row';
   const button=document.createElement('button');button.type='button';button.textContent=(siteThemeTokens[name]?.[0]||name)+'  '+value;button.title=name+' · 编辑变量';
   button.onclick=()=>{
    const field=$('[data-site-variable-value]');field.closest('details').open=true;
    $('[data-site-variable-name]').value=name;field.value=value;field.focus();
   };row.append(button);
   for(const [property,title]of properties){
    const type=siteThemeTokens[name]?.[1];
    if(!CSS.supports(property,value)||type&&property!==type&&!(type==='color'&&property.endsWith('color'))&&!(type==='gap'&&property==='padding'))continue;
    const apply=document.createElement('button');apply.type='button';apply.textContent=title;apply.title='将 '+name+' 用于所选对象的'+title;
    apply.dataset.siteUseVariable=name;apply.dataset.siteVariableProperty=property;apply.onclick=()=>applyVariable(name,property);row.append(apply);
   }
   list.append(row);
  }
 }
 const namedStyles=()=>styleCatalog(getProject()).filter(rule=>/^\.hs-style-/.test(rule.selector)&&!rule.conditions.length);
 function setRoleDefault(rule,role){
  const project=getProject(),key=managedSiteTheme(project);
  if(!key||rule.key!==key||!/^[\p{L}\p{N}_-]+$/u.test(rule.selector.slice(1)))throw Error('请先把外观保存为全站样式');
  const owner=styleCatalog(project).find(item=>item.key===key&&item.selector===':root'&&!item.conditions.length&&!item.readOnly);
  if(!owner)throw Error('找不到网站基础样式');
  const className=rule.selector.slice(1),changes={};
  for(const name of Object.keys(siteStyleRoles)){
   const property=siteStyleDefaultPrefix+name;
   if(name===role)changes[property]=className;
   else if(owner.css[property]===className)changes[property]=null;
  }
  if(!Object.keys(changes).length)return;
  const result=editRule(project,owner.id,changes);
  commitFiles(result.before,result.after,role?'设置默认'+siteStyleRoles[role]+'样式':'清除默认样式');
  sync();status(role?'新建'+siteStyleRoles[role]+'时将自动使用此样式。':'以后新建对象将使用当前角色的默认外观。');
 }
 function openOriginal(id){
  const rule=namedStyles().find(r=>r.id===id);
  if(!rule)return;
  const name=rule.selector.slice(1),project=getProject(),master=project.components?.find(item=>item.lookClass===name);
  if(master&&managedLookRule(project,name)?.id===rule.id&&openMaster){void openMaster(master.id);return;}
  notice('此资源是源 CSS 规则，没有可定位的原始画布对象。');editShared(rule.id);
 }
 function renderStyles(styles=namedStyles()){
  const list=$('.site-style-list'),needle=$('[data-visual-style-search]').value.trim().toLocaleLowerCase();list.replaceChildren();
  const entries=shelf==='project'?styles.map(rule=>({name:rule.selector.replace(/^\.hs-style-/,'').replace(/::(?:before|after)$/,''),css:rule.css,rule})):
   localStyles().map(preset=>({name:preset.name,css:preset.style.css||Object.values(preset.style.appearance||{})[0]?.css||{},preset}));
  const defaults=siteStyleDefaults(getProject());
  for(const {name,css,rule,preset} of entries){
   const text=Object.keys(css).some(key=>/^(?:font-|text-|line-height|letter-spacing)/.test(key));
   const look=Object.keys(css).some(key=>/^(?:background|border-|box-shadow|opacity|fill|stroke)/.test(key));
   if(!name.toLocaleLowerCase().includes(needle)||styleCategory==='look'&&!look||styleCategory==='type'&&!text)continue;
   const row=document.createElement('div');row.className='visual-style-card';
   const apply=document.createElement('button');apply.type='button';apply.dataset.siteApplyStyle=rule?.id||preset.id;apply.title=apply.ariaLabel='应用「'+name+'」到选中对象';
   const swatch=document.createElement('span');swatch.className='site-style-preview';swatch.setAttribute('aria-hidden','true');
   for(const property of ['background-color','background-image','border-width','border-style','border-color','border-radius','box-shadow','color','font-family','font-weight','letter-spacing']){
    if(css[property]&&!/(?:url|image-set|var)\s*\(/i.test(css[property]))swatch.style.setProperty(property,css[property]);
   }
   if(preset?.style.vectorPaint?.length){
    const paint=preset.style.vectorPaint[0],g=preset.style.gradient;
    if(g)swatch.style.backgroundImage=gradientPaint(g,112,44);
    else if(paint.fill)swatch.style.backgroundColor=paint.fill;
   }
   const original=rule&&getProject().components?.find(c=>c.lookClass===rule.selector.slice(1));
   const raster=original&&snapshotThumbnail(original.template.element,css,getProject().files);
   if(raster){
    const image=document.createElement('img');image.src=raster;image.alt='';image.loading='lazy';swatch.replaceChildren(image);
    swatch.classList.add('has-original-thumbnail');
   }else{
    swatch.textContent=text&&!look?'Aa':'';
    if(look&&!text)swatch.classList.add('visual-paint-thumbnail');
   }
   const label=document.createElement('span');label.textContent=name;const preview=document.createElement('button');preview.type='button';preview.className='site-style-item';
   preview.append(swatch,label);
   if(rule){preview.title=name+' · 单击预览，双击编辑原版或源规则';
    preview.setAttribute('aria-pressed',String(selectedStyleName===name));
    if(!rule.selector.includes('::')){preview.draggable=true;preview.dataset.styleDrag=rule.id;}
    preview.onclick=()=>{selectedStyleName=name;for(const item of list.querySelectorAll('.site-style-item'))item.setAttribute('aria-pressed',String(item===preview));
     for(const role of list.querySelectorAll('[data-site-role-default]'))role.hidden=role.closest('.visual-style-card')!==row;};
    preview.ondblclick=()=>openOriginal(rule.id);preview.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();openOriginal(rule.id);}};
   }else preview.onclick=()=>apply.click();
   apply.textContent='应用';apply.dataset.styleLabel=name;
   apply.onclick=()=>{try{if(rule)applyStyle(rule);else{const count=applyPreset(preset.style);status('已将「'+name+'」应用到 '+count+' 个图层。');}}catch(error){status(error.message);}};
   const detail=document.createElement('button');detail.type='button';detail.className='visual-style-detail';detail.dataset.siteStyleDetail=rule?.id||preset.id;
   detail.textContent=rule?'修改使用处':'删除';if(original)detail.title='高级：直接编辑源规则（即时修改引用）';detail.title=rule?'在画布修改所有使用「'+name+'」的对象':'从我的样式移除「'+name+'」';
   detail.onclick=()=>{try{if(rule)editShared(rule.id);else if(confirm('删除样式「'+name+'」？已应用的对象保持当前外观。')){updateLocalStyles(deleteStylePreset(localStyles(),preset.id));renderStyles();status('已移除「'+name+'」');}}catch(error){status(error.message);}};
   row.append(preview,apply,detail);
   if(rule){
    const selected=getState(),classes=selected.info?.attributes?.class?.split(/\s+/)||[];
    if(selected.enabled&&!selected.shared&&!selected.part&&classes.includes(rule.selector.slice(1))){
     const detach=document.createElement('button');detach.type='button';detach.className='visual-style-detail';detach.textContent='解除关联，保留外观';
     detach.onclick=()=>{try{unlinkStyle(rule);}catch(error){status(error.message);}};
     row.append(detach);
    }
   }
   if(rule?.key===managedSiteTheme(getProject())&&/^\.hs-style-[\p{L}\p{N}_-]+$/u.test(rule.selector)){
    const role=document.createElement('select');role.dataset.siteRoleDefault=rule.id;
    role.setAttribute('aria-label',name+'的默认用途');
    role.append(new Option('普通样式',''),...Object.entries(siteStyleRoles).map(([id,label])=>new Option('默认'+label,id)));
    role.value=Object.keys(defaults).find(id=>defaults[id]===rule.selector.slice(1))||'';
    role.onchange=()=>{try{setRoleDefault(rule,role.value);}catch(error){status(error.message);}};
    role.hidden=selectedStyleName!==name;row.append(role);
   }
   list.append(row);
  }
  if(!list.childElementCount){
   const empty=document.createElement('p');empty.textContent=needle?'没有找到匹配的样式':'还没有样式。选中做好的对象，可把它的外观保存到这里。';list.append(empty);
  }
  updateStyleButtons();
 }
 let styleSignature='';
 function refresh(){
  refreshScope();renderImpact();
  const values=tokenValues(),styles=namedStyles();
  const next=JSON.stringify([sourceKey,[...values]]);
  if(next!==signature){signature=next;updateSample(values);fillThemeControls(values);fillVariables(values);}
  if(library.isConnected&&!library.closest('[hidden]')){
   const selected=getState();
   const catalog=JSON.stringify([styles.map(rule=>[rule.id,rule.selector,rule.css]),siteStyleDefaults(getProject()),selected.key,selected.info?.attributes?.class,selected.shared,selected.part,localStorage.getItem(stylePresetKey)]);
   if(catalog!==styleSignature){styleSignature=catalog;try{renderStyles(styles);}catch(error){status(error.message);}}
  }
  updateStyleButtons();
 }
 function updateStyleButtons(){
  const state=getState(),count=shelf==='global'?(presetSelection?.()||0):Number(state.enabled&&!state.shared);
  for(const button of library.querySelectorAll('[data-site-style-save],[data-site-style-save-only]'))button.disabled=shelf==='global'?!canCapturePreset?.():!state.enabled||state.shared;
  for(const button of library.querySelectorAll('[data-site-apply-style]')){
   button.disabled=!count;
   button.setAttribute('aria-label','应用「'+button.dataset.styleLabel+'」到 '+count+' 个图层');
  }
 }
 library.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  try{
   if(button.dataset.styleShelf){
    shelf=button.dataset.styleShelf;
    for(const item of library.querySelectorAll('[data-style-shelf]'))item.setAttribute('aria-pressed',String(item===button));
    $('.visual-style-transfer').hidden=shelf!=='global';$('[data-site-style-save]').hidden=shelf==='global';
    renderStyles();
   }
   if(button.dataset.styleCategory){
    styleCategory=button.dataset.styleCategory;
    for(const item of library.querySelectorAll('[data-style-category]'))item.setAttribute('aria-pressed',String(item===button));
    renderStyles();
   }
   if(button.hasAttribute('data-site-style-save-only'))await saveStyle();
   if(button.hasAttribute('data-site-style-save'))await saveStyle(true);
   if(button.hasAttribute('data-global-style-import'))library.querySelector('[type=file]').click();
   if(button.hasAttribute('data-global-style-export')){
    const blob=new Blob([JSON.stringify({format:'webcraft-style-presets',version:1,presets:localStyles()},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='webcraft-styles.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   }
  }catch(error){status(error.message);}
 });
 $('[data-visual-style-search]').oninput=()=>{try{renderStyles();}catch(error){status(error.message);}};
 library.querySelector('[type=file]').onchange=async event=>{
  const file=event.target.files?.[0];event.target.value='';if(!file)return;
  try{
   if(file.size>4*1024*1024)throw Error('样式文件超过大小上限');
   const data=JSON.parse(await file.text());
   if(data.format!=='webcraft-style-presets'||data.version!==1)throw Error('这不是 Webcraft 样式文件');
   updateLocalStyles(mergeStylePresets(localStyles(),data.presets));renderStyles();status('已导入样式');
  }catch(error){status(error.message);}
 };
 function tab(name){
  for(const button of element.querySelectorAll('[data-site-tab]')){
   const active=button.dataset.siteTab===name;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
  }
  for(const section of element.querySelectorAll('[data-site-section]'))section.hidden=section.dataset.siteSection!==name;
 }
 element.querySelector('nav').onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  const buttons=[...element.querySelectorAll('[data-site-tab]')],current=buttons.indexOf(document.activeElement);
  const index=event.key==='Home'?0:event.key==='End'?buttons.length-1:(current+buttons.length+(event.key==='ArrowLeft'?-1:1))%buttons.length;
  tab(buttons[index].dataset.siteTab);buttons[index].focus();
 };
 $('[data-site-source]').onchange=event=>{preferredSource=sourceKey=event.target.value;status('');refresh();};
 $('[data-site-connect]').onclick=async()=>{
  if(connecting||!commitSiteTheme)return;
  connecting=true;$('[data-site-connect]').disabled=true;
  try{
   const result=await commitSiteTheme();
   preferredSource=result.key;cachedFiles=[];refresh();
   status('主题已连接到 '+result.linked.length+' 个页面。'+(result.excluded.length?' 未连接 '+result.excluded.join('、')+'，请检查页面的基础 URL 或编码。':''));
  }catch(error){status(error.message);}
  finally{connecting=false;$('[data-site-connect]').disabled=false;}
 };
 element.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  try{
   if(button.dataset.siteTab)tab(button.dataset.siteTab);
   if(button.hasAttribute('data-site-defaults')){establishDefaults();status('基础变量已建立。选中对象后可引用变量。');}
   if(button.hasAttribute('data-site-theme')||button.hasAttribute('data-site-base'))applyBase();
   if(button.hasAttribute('data-site-variable-save'))updateToken($('[data-site-variable-name]').value.trim(),$('[data-site-variable-value]').value);
  }catch(error){status(error.message);}
 });
 tab('overview');
 return {element,library,refresh,applyNamedStyle(id){const rule=namedStyles().find(item=>item.id===id);if(!rule)throw Error('该外观已移除');return applyStyle(rule);},dropStyle(id,key){
  const project=getProject(),path=project.entry,rule=namedStyles().find(item=>item.id===id);
  if(!rule||!getState().enabled||getState().key!==key)throw Error('请放到可设置外观的网页对象上');
  const root=element.closest('#source-workbench');
  const popup=document.createElement('dialog');
  popup.className='source-export-modal';
  popup.setAttribute('aria-label','应用拖入的外观');
  popup.innerHTML='<form method="dialog" class="source-export-body"><h2>应用拖入的外观</h2><p></p><label><input type="radio" name="scope" value="full" checked> 完整外观 · 保持关联</label><label><input type="radio" name="scope" value="background"> 仅背景 · 独立副本</label><div class="export-modal-buttons"><button type="button" data-cancel>取消</button><button type="submit">应用外观</button></div></form>';
  const form=popup.firstElementChild;
  form.querySelector('p').textContent=rule.selector.slice('.hs-style-'.length)+' → '+getState().info.name;
  form.querySelector('[value=background]').disabled=!Object.keys(rule.css).some(name=>name.startsWith('background-'));
  function apply(preview){
   if(getProject()!==project||project.entry!==path||getState().key!==key)throw Error('目标已变化，请重新拖放');
   applyStyle(rule,{backgroundOnly:form.elements.scope.value==='background',preview});
  }
  form.onchange=()=>{try{apply(true);}catch(error){notice(error.message);}};
  form.onsubmit=event=>{event.preventDefault();try{apply(false);popup.close();}catch(error){notice(error.message);}};
  form.querySelector('[data-cancel]').onclick=()=>popup.close();
  popup.addEventListener('close',()=>{if(getProject()===project&&project.entry===path)send({type:'source-patches',patches:project.patches[path]||{}});popup.remove();},{once:true});
  root.append(popup);popup.showModal();form.onchange();
 },insertNamedStyle(id,placement){
  const project=getProject(),path=project.entry,rule=namedStyles().find(item=>item.id===id);
  if(!rule||!stylePages(project,rule.key).includes(path))throw Error('此外观未连接到当前页面');
  if(!/^\.hs-style-[\p{L}\p{N}_-]+$/u.test(rule.selector))throw Error('独立外观需要先应用到兼容对象，不能单独插入');
  const {x,y}=placement||{};
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('未找到有效的画布落点');
  const before=structuredClone(project.patches[path]||{}),next=structuredClone(before);
  const flow=placement.flow,parent=flow?.target==='body'?undefined:flow?.target;
  const className=rule.selector.slice(1);
  const original=managedLookRule(project,className)?.id===rule.id&&project.components?.find(item=>item.lookClass===className);
  let key;
  if(original){
   const staged={...project,patches:{...project.patches,[path]:next}};
   // Empty canvas drop inserts the actual original. Dropping onto an existing
   // object stays on the independent paint-only apply path.
   ({key}=addInstance(staged,path,original.id,{x,y,linked:true}));
   const instance=next[key];
   if(parent)instance.element.parent=parent;
   if(flow)instance.css={...instance.css,position:'relative',left:'auto',top:'auto','max-width':'100%'};
   else instance.css={...instance.css,position:'absolute',left:x+'px',top:y+'px'};
  }else{
   const uuid=crypto.randomUUID();
   key='[data-studio-added="'+uuid+'"]';
   next[key]={element:{kind:'snapshot',id:uuid,x,y,w:230,h:125,...(parent?{parent}:{}),snapshot:{tag:'section',attrs:{},styles:{},children:[]}},
    attributes:{class:className},design:{name:'内容框 · '+rule.selector.slice('.hs-style-'.length),smart:false},
    css:{'box-sizing':'border-box','min-height':'125px',...(flow?{position:'relative',left:'auto',top:'auto',width:'100%','max-width':'100%',height:'auto'}:{position:'absolute'})}};
  }
  if(flow?.order?.length>1)(next[flow.target]??={}).domOrder=flow.order.map(item=>item==='@resource-new'?key:item);
  validateSourcePagePatchEdit(project,path,next);
  project.patches[path]=next;const snapshots={files:[],bindings:structuredClone(project.editorBindings||{})};
  commitFiles({...snapshots,pagePatches:{[path]:before}},{...snapshots,pagePatches:{[path]:next}},original?'放置与原版关联的对象':'插入带共享外观的内容框');
  send({type:'source-patches',patches:next});status(original?'已插入与原版关联的完整对象。':'已插入可编辑内容框；外观保持关联。');return key;
 },openOriginal,showStyles(){styleSignature='';refresh();},focusStyleName(){library.querySelector('.visual-style-create').open=true;requestAnimationFrame(()=>$('[data-site-style-name]').focus({preventScroll:true}));}};
}
