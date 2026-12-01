import {componentContentFields,componentSlotCandidates,componentVariantFields,isNavigationLinkURL} from './m5-component-model.js';
// M5 cohesive, project-owned component and two-level resource workbench.
import {esc} from './render.js';
import {captureLayerStyle,applyLayerStyle,transferableStyleKeys} from './style-clipboard.js';
import {siteStyleRules,siteStyleDefaults,portableSiteFontFamily} from './site-style-defaults.js';
import {packProjectComponents,importComponentPack,inspectPackConflicts,
 m5MyLibraryKey,myLibraryEmpty,normalizeMyLibrary,addToMyLibrary,
 normalizeComponentPack} from './m5-resource-pack.js';
import {addNavigationMaster,promoteSelectedMaster,addInstance,addHTMLPage,hasPageCommonComponents,pageCreationPath,componentMasterUsage,deleteComponentMaster,replaceComponentReferences,canReplaceComponent,
 editNavigationMaster,applyInstanceOverride,detachInstance,setInstanceVisibility,updateMasterFromInstance,
 saveProjectStyle,applyProjectStyle,moveHTMLPage,renameHTMLPage,saveComponentSlot,saveComponentVariant,applyInstanceVariant,addCapturedComponent,editNestedMaster} from './m5-project-ops.js';
import {sourcePages} from './source-project.js';
import {basicLayouts} from './basic-layouts.js';
import {snapshotThumbnail} from './resource-thumbnail.js';
import {rasterAssetURL} from './ux-control-model.js';
const str=value=>String(value??'');
const fileBytesLimit=8*1024*1024;
const utf8=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
export function installM5Workbench({root,getProject,getSelection,capture,commit,download,toast,openMaster,previewPublicLayout,pageLabel=(_project,path)=>path}){
 const body=document.createElement('dialog');
 body.id='m5-dialog';body.className='m5-library-dialog';
 body.innerHTML='<header><div><h2>组件与资源</h2></div><button type="button" id="m5-close">关闭 ×</button></header>'+
 '<p class="m5-description">一个主件关联多页实例，局部覆盖不影响其他页面；解除关联后成为独立可编辑对象。资源包可在另一台设备离线恢复。</p>'+
 '<div class="m5-toolbar"><label>搜索 / 分类 <input id="m5-search" placeholder="导航、项目样式、作者…" autocomplete="off"></label><label>资源范围<select id="m5-type-filter"><option value="all">全部</option><option value="component">主组件</option><option value="style">样式</option><option value="mine">我的资源</option></select></label></div>'+
 '<div class="m5-toolbar m5-selection-tools" aria-label="资源共享"><button type="button" id="m5-export-selection" disabled>导出选中资源</button><button type="button" id="m5-import-pack">导入资源包…</button><span id="m5-selection-count" role="status">未选择资源</span></div>'+
 '<section class="m5-pack-review" id="m5-pack-review" hidden aria-labelledby="m5-review-title"><h3 id="m5-review-title" tabindex="-1">确认导入独立副本</h3><p id="m5-review-summary"></p><ul id="m5-review-content"></ul><div class="m5-toolbar"><button type="button" id="m5-review-confirm">导入副本</button><button type="button" id="m5-review-cancel">取消</button></div></section>'+
 '<section class="m5-section" data-m5-section="component"><h3>项目 · 共享组件</h3><div class="m5-fieldrow"><label>新组件名称<input id="m5-new-name" value="网站导航" maxlength="70"></label><label>许可证<input id="m5-new-license" value="原创" maxlength="100"></label></div><div class="m5-toolbar"><button id="m5-create-nav">创建共享导航主件</button><button id="m5-promote">将选中图层设为共享主件</button><button id="m5-capture" title="以当前宽度的显示为依据，复制容器的独立结构和外观">从容器创建组件副本</button></div><div id="m5-master-list"></div>'+
 '<details id="m5-slot-editor" hidden><summary>主组件内容插槽</summary><div class="m5-fieldrow"><label>组件内的内容<select id="m5-slot-candidate"></select></label><label>实例中显示的名称<input id="m5-slot-label" maxlength="70"></label></div><label id="m5-slot-text">所有未覆盖实例的默认内容<input id="m5-slot-value"></label><label id="m5-slot-image" hidden>所有未覆盖实例的默认图片<select id="m5-slot-image-value"></select></label><button id="m5-slot-save">保存并同步</button></details>'+
 '<details id="m5-variant-editor" hidden><summary>共享外观变体</summary><div class="m5-fieldrow"><label>变体<select id="m5-variant-definition"></select></label><label>名称<input id="m5-variant-name" maxlength="70"></label></div><div id="m5-variant-fields"></div><button type="button" id="m5-variant-save">保存变体</button></details>'+
 '<details id="m5-nested-editor" hidden><summary>组合子组件</summary><div id="m5-nested-list"></div><div class="m5-fieldrow"><label>插入到当前主件<select id="m5-nested-choice"></select></label><button type="button" id="m5-nested-add">添加关联子组件</button></div></details>'+
 '<details id="m5-nav-editor"><summary>编辑导航主件：颜色、字体和链接</summary><label>选择主件<select id="m5-master-picker"></select></label><div class="m5-fieldrow"><label>背景色 <input type="color" id="m5-nav-bg"></label><label>文字色 <input type="color" id="m5-nav-color"></label><label>字号 px <input type="number" id="m5-nav-font" min="10" max="80"></label><label>字体 <select id="m5-nav-family"><option value="system-ui">系统字体</option><option>Arial</option><option>sans-serif</option><option>serif</option><option>monospace</option></select></label></div><button type="button" id="m5-nav-from-pages" title="用项目中的页面替换下方草稿；保存前不会修改网站">从项目页面生成导航</button><label>导航项（一行「名称|页面文件.html」，最多 20 项）<textarea id="m5-nav-links" rows="5" spellcheck="false"></textarea></label><button id="m5-nav-save">保存主件并同步所有已关联页面</button><small>允许本地 HTML 路径、站内锚点和 HTTPS；不允许 JavaScript、外部脚本及循环组件。</small></details></section>'+
 '<section class="m5-section"><h3>实例 · 本页局部覆盖</h3><p id="m5-instance-status"></p><button id="m5-instance-visibility" type="button" hidden></button><div class="m5-fieldrow" id="m5-instance-variant-row" hidden><label>实例外观<select id="m5-instance-variant"></select></label><button type="button" id="m5-variant-apply">应用到此实例</button></div><div id="m5-instance-content"></div><div class="m5-fieldrow"><label>本页高度覆盖 px <input type="number" id="m5-local-height" min="1" max="5000" value="72"></label><button id="m5-height-apply">只覆盖当前实例高度</button><button id="m5-height-reset">重置高度覆盖</button><button id="m5-detach">解除关联（保留当前外观）</button><button id="m5-push-master">将此实例外观更新到主件</button></div></section>'+
 '<details class="m5-creation-disclosure"><summary>新建页面</summary><section class="m5-section m5-page-creation"><label>页面名称<input id="m5-page-name" maxlength="100" placeholder="例如 作品集"></label><label>从哪里开始<select id="m5-page-mode"><option value="blank">空白页</option><option value="layout">基础布局</option><option value="duplicate">复制当前页面</option><option value="shared" hidden>插入关联组件</option><option value="independent" hidden>复制独立组件</option></select></label><label id="m5-page-layout-row" hidden>布局<select id="m5-page-layout"></select></label><label id="m5-page-common-row"><input type="checkbox" id="m5-page-common" checked> 沿用公共导航和页脚</label><label hidden>公共版式<select id="m5-public-layout"></select></label><p id="m5-page-creation-hint"></p><details id="m5-page-advanced"><summary>高级设置</summary><label>页面路径<input id="m5-page-slug" placeholder="自动生成"></label><label id="m5-page-master-row" hidden>选择组件<select id="m5-page-master"></select></label></details><button id="m5-page-create">创建页面</button></section></details>'+
 '<section class="m5-section"><h3>页面管理 · 排序与更名</h3><div id="m5-page-list" class="m5-page-list"></div><div class="m5-fieldrow"><label>更名页面<select id="m5-rename-from"></select></label><label>新路径（不含 .html）<input id="m5-rename-slug" placeholder="portfolio"></label><button id="m5-page-rename">安全更名并修复共享导航链接</button></div><small>排序保留实际 URL；更名会更新共享组件的本地链接。若导入的源码/脚本直接引用旧路径，为防止坏链会阻止操作并说明原因。</small></section>'+
 '<section class="m5-section" data-m5-section="style"><h3>项目 · 可编辑样式</h3><div class="m5-fieldrow"><label>样式名<input id="m5-style-name" value="我的外观" maxlength="70"></label><label>分类<input id="m5-style-category" value="外观" maxlength="32"></label><label>许可证<input id="m5-style-license" value="原创" maxlength="100"></label></div><button id="m5-style-save">从选中图层保存到工程样式</button><div id="m5-style-list"></div><h4>已保存网站外观</h4><p class="m5-website-look-note">复制常用外观用于分享，不会带走原项目的全站规则、状态或断点。</p><div id="m5-site-look-list"></div><small>应用时复制独立的填充、描边与效果，不会把对象位置或尺寸关联起来。</small></section>'+
 '<section class="m5-section" data-m5-section="mine"><h3>我的资源库 · 个人浏览器</h3><div id="m5-my-list"></div><div class="m5-toolbar"><button id="m5-my-backup">下载个人资源库备份</button><button id="m5-my-restore">从 JSON 恢复个人资源库</button></div><small>资源留在当前浏览器，导出备份或组件包后才能搬到其他设备。重复名称必须确认，不会覆盖旧资源。</small></section>'+
 '<section class="m5-section"><h3>可移植组件包</h3><label><input type="checkbox" id="m5-include-private"> 同时包含尚未在项目中使用的私有主件和样式（默认不包含）</label><div class="m5-toolbar"><button id="m5-export-pack">导出项目组件包 JSON</button></div><small>自动收集所需资源及许可证。冲突创建独立 ID 和明确命名的新副本；导入前验证所有依赖和安全边界。</small></section>'+
 '<section class="m5-section"><h3>公共版式</h3><div id="m5-public-layouts"></div></section>'+
'<p id="m5-status" role="status"></p>'+
 '<input type="file" id="m5-pack-file" accept=".json,application/json" hidden>'+
 '<input type="file" id="m5-pack-review-file" accept=".json,application/json" hidden>'+
 '<input type="file" id="m5-library-file" accept=".json,application/json" hidden>';
 root.append(body);
 const pageTools=body.querySelector('#m5-page-list').closest('section');
 const reviewPanel=body.querySelector('#m5-pack-review');
 const $=s=>body.querySelector(s)||pageTools.querySelector(s)||(reviewPanel.matches(s)?reviewPanel:reviewPanel.querySelector(s)),project=()=>getProject();
 let compactImport=null,reviewEpoch=0;
 const formatPack=pack=>new Blob([JSON.stringify(pack,null,2)],{type:'application/json'});
 const picks={component:new Set(),style:new Set(),look:new Set()};
 let pickProject=null,pendingReview=null;
 function updatePicks(){
  const count=picks.component.size+picks.style.size+picks.look.size;
  $('#m5-export-selection').disabled=!count;
  $('#m5-selection-count').textContent=count?'已选 '+count+' 项 · 只包含选中资源及必需依赖':'未选择资源';
 }
 function shareSelect(row,item,type){
  const label=document.createElement('label');
  label.className='m5-pick-asset';
  const box=document.createElement('input');box.type='checkbox';
  box.setAttribute('aria-label','选择'+(type==='style'?'样式 ':type==='look'?'网站外观 ':'组件 ')+item.name);
  box.checked=picks[type].has(item.id);row.classList.toggle('m5-resource-picked',box.checked);
  box.onchange=()=>{
   picks[type][box.checked?'add':'delete'](item.id);
   row.classList.toggle('m5-resource-picked',box.checked);updatePicks();
  };
  label.append(box);row.prepend(label);
 }
 const lookStyle=()=>{
  const rules=siteStyleRules(project()),defaults=siteStyleDefaults(project());
  const roles=new Map(Object.entries(defaults).map(([role,id])=>[id,role]));
  return Object.entries(rules).map(([id,css])=>{
   const name=id.slice('hs-style-'.length),role=roles.get(id);
   const sample=role==='button'||role==='secondary'||/按钮|button/i.test(name)?'按钮':
    role==='frame'||/边框|内容框|card|frame/i.test(name)?'':role==='navigation'?'▤':undefined;
   return {id,name,category:'网站外观',license:'未声明',style:{css},sample};
  });
 };
 function portableLook(look,existing){
  const raw=look.style.css;
  // Import/export uses the existing M5 copy-of-appearance contract, not a new
  // kind of shared rule. Reject unresolved author variables instead of faking it.
  const declarations=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,
   key==='font-family'?portableSiteFontFamily(value):value.replace(/(url\(\s*["']?)\/assets\//gi,'$1assets/')]));
  const scratch=document.createElement('span').style;
  for(const [key,value] of Object.entries(declarations))scratch.setProperty(key,value);
  if(declarations.border){
   for(const key of ['border-color','border-width','border-style']){
    const resolved=scratch.getPropertyValue(key);if(resolved&&!(key in declarations))declarations[key]=resolved;
   }
  }
  if(declarations.background){
   for(const key of ['background-color','background-image']){
    const resolved=scratch.getPropertyValue(key);if(resolved&&!(key in declarations))declarations[key]=resolved;
   }
  }
  if(Object.entries(declarations).some(([key,value])=>transferableStyleKeys.has(key)&&/var\s*\(/i.test(value)))
   throw Error('「'+look.name+'」依赖 CSS 变量；不能在脱离原项目时保证外观，未导出。');
  const style=captureLayerStyle({css:declarations});
  if(!Object.keys(style.css).length)throw Error('「'+look.name+'」没有可以独立分享的外观属性。');
  const names=new Set(existing.map(x=>nameKey(x.name)));
  const base=look.name.slice(0,60);
  let name=base,n=2;
  while(names.has(nameKey(name)))name=base.slice(0,43)+'（外观 '+n+++'）';
  return {id:crypto.randomUUID(),name,category:look.category,license:look.license,style};
 }
 const nameKey=name=>name.toLocaleLowerCase();
 const stylePreviewProps=/^(?:background|border|background-(?:color|image)|(?:border(?:-(?:top|right|bottom|left))?)-(?:color|width|style|radius)|color|box-shadow|opacity)$/;
 function miniPreview(row,item,type,files=project().files||[]){
  const node=document.createElement('span');node.className='m5-resource-thumbnail';node.setAttribute('aria-hidden','true');
  const swatch=document.createElement('span');swatch.className='m5-resource-thumb-swatch';
  let element=item.template?.element, href;
  if(type==='component'&&element){
   href=snapshotThumbnail(element,item.template?.css,files);
   if(!href&&element.kind==='image'){
    const file=files.find(file=>file.path===element.src);
    if(file?.data?.length<180000)href=rasterAssetURL(file);
   }
  }
  if(href){
   const img=document.createElement('img');img.alt='';img.src=href;node.append(img);
  }else{
   node.classList.add('m5-resource-thumb-'+type);
   const paints=item.style?.css||item.template?.css||{};
   for(const [key,value] of Object.entries(paints)){
    if(stylePreviewProps.test(key)&&typeof value==='string'&&!/(?:url|image-set|var|image)\s*\(/i.test(value)&&CSS.supports(key,value))swatch.style.setProperty(key,value);
   }
   swatch.textContent=type==='style'?(item.sample??(item.style?.css?.['font-family']||item.style?.css?.color?'Aa':'')):(type==='layout'?'▤':element?.kind==='vector'?'◇':'▦');
   node.append(swatch);
  }
  const name=row.querySelector('b,strong');name?.before(node);
 }
 async function canvasMaster(id,isPublic=false){
  if(!openMaster)return;
  body.close();
  await openMaster(id,isPublic);
 }
 function bindMasterRow(row,id,isPublic=false){
  if(!openMaster)return;
  const name=row.querySelector('b,strong');if(name){name.title='双击在画布中打开原版';name.classList.add('m5-master-name');}
  row.ondblclick=event=>{
   if(event.target.closest('button,select,input,label,details'))return;
   void canvasMaster(id,isPublic).catch(failure);
  };
 }
 for(const [id,layout] of Object.entries(basicLayouts))$('#m5-page-layout').add(new Option(layout.name,id));
 const pageSettings=()=>{
  const mode=$('#m5-page-mode').value,manual=['shared','independent'].includes(mode);
  const layouts=project().publicLayouts||[],layoutPicker=$('#m5-public-layout');
  const currentLayout=layoutPicker.value;
  layoutPicker.replaceChildren(new Option('不指定',''),...layouts.map(item=>new Option(item.name,item.id)));
  if(layouts.some(item=>item.id===currentLayout))layoutPicker.value=currentLayout;
  layoutPicker.closest('label').hidden=!layouts.length||!['blank','layout'].includes(mode);
  $('#m5-page-layout-row').hidden=mode!=='layout';
  $('#m5-page-layout').disabled=mode!=='layout';
  $('#m5-page-common-row').hidden=manual||!hasPageCommonComponents(project());
  $('#m5-page-master-row').hidden=!manual;
  $('#m5-page-master').disabled=!manual||!(project().components||[]).length;
  $('#m5-page-creation-hint').textContent=mode==='layout'?basicLayouts[$('#m5-page-layout').value]?.description||'':'';
  $('#m5-page-slug').placeholder=pageCreationPath(project(),$('#m5-page-name').value,mode);
 };
 $('#m5-page-name').oninput=pageSettings;
 $('#m5-page-name').onkeydown=event=>{
  if(event.key!=='Enter'||event.isComposing)return;
  event.preventDefault();
  $('#m5-page-create').click();
 };
 $('#m5-page-advanced').ontoggle=event=>{
  for(const option of $('#m5-page-mode').options)if(['shared','independent'].includes(option.value))option.hidden=!event.target.open;
 };
 $('#m5-page-layout').onchange=pageSettings;
 const rasterAssets=()=>project().files.filter(file=>/\.(?:png|jpe?g|gif|webp|avif)$/i.test(file.path)).map(file=>file.path);
 let masterId=null,busy=false;
 function readMine(){
  const data=localStorage.getItem(m5MyLibraryKey);
  return data===null?myLibraryEmpty():normalizeMyLibrary(JSON.parse(data));
 }
 function saveMine(value){
  const checked=normalizeMyLibrary(value);
  localStorage.setItem(m5MyLibraryKey,JSON.stringify(checked));
  return checked;
 }
 const selection=()=>{
  const d=getSelection(),p=project();
  return d?.page===p.entry?{
   page:d.page,key:d.selector,patch:p.patches?.[d.page]?.[d.selector],
   locked:!!d.locked
  }:null;
 };
 const success=message=>{$('#m5-status').textContent=message;toast(message);};
 const failure=error=>{$('#m5-status').textContent='操作未完成：'+error.message;toast('M5：'+error.message);};
 const wrap=async(label,mutate,options)=>{
  if(busy)return;
  busy=true;
  try{
   const staged=await commit(label,mutate,options);
   render();
   success(label+'已完成，可撤销');
   return staged;
  }catch(error){failure(error);}
  finally{busy=false;}
 };
 const readJSON=async file=>{
  if(!file||file.size<2||file.size>fileBytesLimit)throw Error('JSON 文件必须在 8 MB 以内');
  return JSON.parse(await file.text());
 };
 const showField=(id,value)=>{const input=$(id);if(input&&document.activeElement!==input)input.value=str(value);};
 const filtered=(item,type)=>{
  const q=$('#m5-search').value.trim().toLocaleLowerCase(),filter=$('#m5-type-filter').value;
  if(filter!=='all'&&filter!==type)return false;
  return !q||[item.name,item.category,item.license,item.id].some(v=>str(v).toLocaleLowerCase().includes(q));
 };
 function fillMasterPicker(){
  const masters=project().components||[],picker=$('#m5-master-picker'),pagePicker=$('#m5-page-master');
  const prior=masterId;
  for(const sel of [picker,pagePicker]){
   const old=sel.value;
   sel.replaceChildren();
   const initial=document.createElement('option');initial.value='';initial.textContent='选择主件';sel.append(initial);
   for(const item of masters){
    const option=document.createElement('option');option.value=item.id;option.textContent=item.name+' · '+item.category;sel.append(option);
   }
   sel.value=masters.some(item=>item.id===old)?old:'';
  }
  masterId=masters.some(item=>item.id===prior)?prior:masters.find(item=>item.nav)?.id||masters[0]?.id||null;
  picker.value=masterId||'';
  if(masters.some(item=>item.id===prior)&&!pagePicker.value)pagePicker.value=prior;
  else if(!pagePicker.value&&masterId)pagePicker.value=masterId;
  fillNavFields();
 }
 function fillNavFields(){
  const master=(project().components||[]).find(m=>m.id===masterId);
  fillSlotFields(master);fillVariantFields(master);fillNestedFields(master);
  $('#m5-nav-editor').hidden=!master?.nav;
  if(!master?.nav)return;
  showField('#m5-nav-bg',master.nav.background);
  showField('#m5-nav-color',master.nav.color);
  showField('#m5-nav-font',master.nav.fontSize);
  showField('#m5-nav-family',master.nav.fontFamily);
  showField('#m5-nav-links',master.nav.links.map(link=>link.label+'|'+link.href).join('\n'));
 }
 function fillNestedFields(master){
  const editor=$('#m5-nested-editor'),picker=$('#m5-nested-choice'),list=$('#m5-nested-list');
  editor.hidden=!master||!!master.nav||master.template.element.kind!=='snapshot';
  if(editor.hidden)return;
  const masters=project().components||[],options=masters.filter(item=>item.id!==master.id&&item.template.element.kind==='snapshot');
  const signature=JSON.stringify([master.id,master.nested,options.map(({id,name})=>[id,name])]);
  if(picker.dataset.signature===signature)return;
  picker.dataset.signature=signature;
  picker.replaceChildren(new Option('选择 HTML 主组件…',''),...options.map(item=>new Option(item.name,item.id)));
  $('#m5-nested-add').disabled=options.length===0||(master.nested?.length||0)>=8;
  list.replaceChildren();
  for(const [index,id] of (master.nested||[]).entries()){
   const row=document.createElement('div');row.className='m5-fieldrow';
   const name=document.createElement('span');name.textContent=masters.find(item=>item.id===id)?.name||'主件已不存在';
   const remove=document.createElement('button');remove.type='button';remove.dataset.removeNested=String(index);remove.textContent='移除';
   remove.setAttribute('aria-label','移除 '+name.textContent);row.append(name,remove);list.append(row);
  }
 }
 function fillVariantFields(master){
  const editor=$('#m5-variant-editor'),picker=$('#m5-variant-definition');
  editor.hidden=!master;
  if(!master)return;
  const signature=JSON.stringify([master.id,master.variants]);
  if(picker.dataset.signature===signature)return;
  const selected=picker.dataset.master===master.id?picker.value:'';
  picker.dataset.signature=signature;picker.dataset.master=master.id;
  picker.replaceChildren(new Option('新建变体',''),...(master.variants||[]).map(variant=>new Option(variant.name,variant.id)));
  picker.value=master.variants?.some(variant=>variant.id===selected)?selected:'';
  showVariantDefinition(master);
 }
 function showVariantDefinition(master){
  const variant=master?.variants?.find(item=>item.id===$('#m5-variant-definition').value);
  $('#m5-variant-name').value=variant?.name||'';
  const host=$('#m5-variant-fields');host.replaceChildren();
  for(const [property,name] of Object.entries(componentVariantFields)){
   const label=document.createElement('label'),input=document.createElement('input');
   label.textContent=name;
   input.dataset.variantField=property;
   input.placeholder=property==='opacity'?'默认（0–100%）':property.includes('color')?'默认（#RRGGBB）':'默认（px）';
   const current=variant?.css[property];
   input.value=current===undefined?'':property==='opacity'?String(Math.round(Number(current)*10000)/100):current.replace(/px$/,'');
   label.append(input);host.append(label);
  }
 }
 function fillSlotFields(master){
  const editor=$('#m5-slot-editor'),picker=$('#m5-slot-candidate');
  const candidates=master?.nav?[]:componentSlotCandidates(master?.template.element);
  editor.hidden=!candidates.length;
  if(editor.hidden)return;
  const signature=JSON.stringify([master.id,master.slots,rasterAssets(),candidates.map(({caption,owner,property})=>[caption,owner[property]])]);
  if(picker.dataset.signature===signature)return;
  const selected=picker.dataset.master===master.id?picker.value:'0';
  picker.dataset.master=master.id;picker.dataset.signature=signature;
  picker.replaceChildren(...candidates.map((item,index)=>{
   const slot=master.slots?.find(slot=>slot.property===item.property&&slot.path.join('/')===item.path.join('/'));
   return new Option(slot?slot.label+' · '+item.caption:item.caption,String(index));
  }));
  picker.value=candidates[Number(selected)]?selected:'0';
  showSelectedSlot(master,candidates);
 }
 function showSelectedSlot(master,candidates){
  const target=candidates[Number($('#m5-slot-candidate').value)];
  if(!target)return;
  const slot=master.slots?.find(item=>item.property===target.property&&item.path.join('/')===target.path.join('/'));
  $('#m5-slot-label').value=slot?.label||'';
  const image=target.property==='src';
  $('#m5-slot-text').hidden=image;$('#m5-slot-image').hidden=!image;
  if(image){
   const select=$('#m5-slot-image-value');select.replaceChildren(...rasterAssets().map(path=>new Option(path,path)));
   select.value=target.owner.src;
  }else $('#m5-slot-value').value=target.owner[target.property];
 }
 let pageSignature='';
 function renderPages(){
  const pageOrder=sourcePages(project()),pageList=$('#m5-page-list'),
   renameFrom=$('#m5-rename-from'),previousRename=renameFrom.value;
  const signature=JSON.stringify([project().entry,pageOrder]);
  if(signature===pageSignature)return;
  pageSignature=signature;
  pageList.replaceChildren();
  renameFrom.replaceChildren();
  for(const [index,path]of pageOrder.entries()){
   const row=document.createElement('div');row.className='m5-library-row m5-page-row';
   const heading=document.createElement('strong');heading.textContent=path;
   if(path===project().entry)heading.textContent+=' · 当前';
   row.append(heading);
   const actions=document.createElement('div');actions.className='m5-inline-actions';
   for(const [label,direction]of [['上移',-1],['下移',1]]){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.dataset.m5PageMove=String(direction);button.dataset.m5PagePath=path;
    button.disabled=index+direction<0||index+direction>=pageOrder.length;
    actions.append(button);
   }
   row.append(actions);pageList.append(row);
   const option=document.createElement('option');option.value=path;option.textContent=path;
   renameFrom.append(option);
  }
  renameFrom.value=pageOrder.includes(previousRename)?previousRename:project().entry;
  if(!pageOrder.includes(previousRename)||!$('#m5-rename-slug').value)
   $('#m5-rename-slug').value=renameFrom.value.split('/').at(-1).replace(/\.html?$/i,'');
  $('#m5-page-rename').disabled=!pageOrder.length;
 }
 function render(){
  if(!body.open)return;
  const context=project().id,siteLooks=lookStyle();
  if(pickProject!==context){picks.component.clear();picks.style.clear();picks.look.clear();pickProject=context;clearReview();}
  for(const [type,items] of Object.entries({component:project().components||[],style:project().componentStyles||[],look:siteLooks})){
   const valid=new Set(items.map(item=>item.id));
   for(const id of picks[type])if(!valid.has(id))picks[type].delete(id);
  }
  updatePicks();
  const layouts=$('#m5-public-layouts');layouts.replaceChildren();
  for(const layout of project().publicLayouts||[]){
   const row=document.createElement('div'),name=document.createElement('strong'),apply=document.createElement('button');
   row.className='m5-library-row';name.textContent=layout.name;
   apply.type='button';apply.textContent='应用到当前页面';apply.dataset.m5ApplyPublicLayout=layout.id;
   row.append(name,apply);
   if(openMaster){
    const edit=document.createElement('button');edit.type='button';edit.textContent='在画布编辑公共版式';edit.dataset.m5CanvasPublic=layout.id;row.append(edit);
   }
   miniPreview(row,layout,'layout');bindMasterRow(row,layout.id,true);layouts.append(row);
  }
  layouts.parentElement.hidden=!layouts.childElementCount;
  const masters=project().components||[],styles=project().componentStyles||[],
   used=new Set(Object.values(project().patches||{}).flatMap(page=>Object.values(page)
    .map(p=>p.componentRef?.masterId).filter(Boolean)));
  for(const master of masters)for(const nested of master.nested||[])used.add(nested);
  for(const layout of project().publicLayouts||[])for(const region of layout.regionIds)used.add(region);
  const masterList=$('#m5-master-list');masterList.replaceChildren();
  for(const item of masters.filter(x=>filtered(x,'component'))){
   const row=document.createElement('div');row.className='m5-library-row';
   row.innerHTML='<b>'+esc(item.name)+'</b><small>'+esc(item.category)+' · '+esc(item.license)+
    (used.has(item.id)?' · 已使用':' · 未使用')+'</small><div class="m5-inline-actions">'+
    '<button data-m5-insert="'+item.id+'">插入当前页面</button>'+
    (item.template.element.kind==='snapshot'?'<button data-m5-insert-copy="'+item.id+'" title="保留当前结构和外观，后续母版修改不会同步到此副本">插入独立结构副本</button>':'')+
    '<button data-m5-pick="'+item.id+'">编辑主件</button>'+
    (openMaster?'<button data-m5-canvas-master="'+item.id+'">在画布编辑母版</button>':'')+
    '<button data-m5-save-mine-component="'+item.id+'">保存到我的资源</button>'+
    '<button data-m5-remove-master="'+item.id+'">删除母版</button></div>';
   const candidates=masters.filter(master=>canReplaceComponent(item,master));
   if(used.has(item.id)&&candidates.length){
    const details=document.createElement('details');
    const summary=document.createElement('summary');summary.textContent='替换引用';
    const select=document.createElement('select');select.setAttribute('aria-label','替换为母版');
    select.append(new Option('请选择',''),...candidates.map(master=>new Option(master.name,master.id)));
    const apply=document.createElement('button');apply.type='button';apply.textContent='替换全部引用';
    apply.dataset.m5ReplaceMaster=item.id;apply.disabled=true;
    select.onchange=()=>{apply.disabled=!select.value;};
    details.append(summary,select,apply);row.append(details);
   }
   shareSelect(row,item,'component');miniPreview(row,item,'component');bindMasterRow(row,item.id);masterList.append(row);
  }
  if(!masterList.childElementCount)masterList.textContent='暂无匹配的主件，可创建共享导航，或从普通图层建立主件。';
  fillMasterPicker();
  const current=selection(),ref=current?.patch?.componentRef,linked=!!ref;
  const owner=masters.find(m=>m.id===ref?.masterId);
  const visibility=$('#m5-instance-visibility');
  visibility.hidden=!linked;
  visibility.disabled=!linked||current.locked;
  visibility.textContent=current?.patch?.design?.hidden?'恢复在本页显示':'只在本页隐藏';
  $('#m5-instance-status').textContent=linked?
   '当前实例关联 '+(owner?.name||'未知主件')+'，可调整这个实例的尺寸与可用内容。':
   '请在画布上选中一个关联实例，才能编辑当前页局部覆盖。';
  for(const id of ['#m5-height-apply','#m5-height-reset','#m5-detach','#m5-push-master'])
   $(id).disabled=!linked||current.locked;
  $('#m5-push-master').disabled=!linked||!!owner?.nav||!!current?.locked||!!ref?.variantId;
  const instanceVariant=$('#m5-instance-variant'),variantSignature=JSON.stringify([current?.key,owner?.variants,ref?.variantId]);
  $('#m5-instance-variant-row').hidden=!owner?.variants?.length;
  if(instanceVariant.dataset.signature!==variantSignature){
   instanceVariant.dataset.signature=variantSignature;
   instanceVariant.replaceChildren(new Option('默认外观',''),...(owner?.variants||[]).map(item=>new Option(item.name,item.id)));
   instanceVariant.value=ref?.variantId||'';
  }
  instanceVariant.disabled=$('#m5-variant-apply').disabled=!linked||!!current?.locked;
  const contentHost=$('#m5-instance-content'),fields=componentContentFields(owner);
  const content=current?.patch?.componentRef?.overrides?.content||{},images=fields.some(field=>field.property==='src')?rasterAssets():[];
  const contentSignature=JSON.stringify([current?.key,current?.locked,fields,content,images]);
  if(contentHost.dataset.signature!==contentSignature){
   contentHost.dataset.signature=contentSignature;contentHost.replaceChildren();
   for(const {id:field,property,label:caption,value}of fields){
    const row=document.createElement('div');row.className='m5-fieldrow';row.dataset.instanceContent=field;
    const label=document.createElement('label');label.textContent=caption;
    const input=document.createElement(property==='src'?'select':'input');input.dataset.m5ContentValue=field;
    if(property==='src')input.replaceChildren(...images.map(path=>new Option(path,path)));
    const overridden=Object.hasOwn(content,field);
    const origin=document.createElement('small');origin.dataset.fieldOrigin=overridden?'override':'master';
    origin.id='m5-field-origin-'+contentHost.childElementCount;
    origin.textContent=overridden?'实例覆盖':'继承主件';
    input.setAttribute('aria-describedby',origin.id);
    input.value=content[field]??value;input.disabled=!!current.locked;label.append(input);row.append(label);
    for(const [action,title]of [['apply','应用到此实例'],['reset','恢复继承']]){
     const button=document.createElement('button');button.type='button';button.dataset.m5ContentAction=action;button.textContent=title;
     button.disabled=!!current.locked||action==='reset'&&!overridden;row.append(button);
    }
    row.append(origin);contentHost.append(row);
   }
  }
  const ownHeight=current?.patch?.componentRef?.overrides?.css?.height;
  showField('#m5-local-height',ownHeight?parseFloat(ownHeight):current?.patch?.element?.h||72);
  pageSettings();
  const styleList=$('#m5-style-list');styleList.replaceChildren();
  for(const item of styles.filter(x=>filtered(x,'style'))){
   const row=document.createElement('div');row.className='m5-library-row';
   row.innerHTML='<b>'+esc(item.name)+'</b><small>'+esc(item.category)+' · '+esc(item.license)+
    '</small><div class="m5-inline-actions"><button data-m5-apply-style="'+item.id+'">应用到选中图层</button>'+
    '<button data-m5-save-mine-style="'+item.id+'">保存到我的资源</button></div>';
   shareSelect(row,item,'style');miniPreview(row,item,'style');styleList.append(row);
  }
  if(!styleList.childElementCount)styleList.textContent='当前项目没有匹配样式。';
  const siteList=$('#m5-site-look-list');siteList.replaceChildren();
  for(const item of siteLooks.filter(x=>filtered(x,'style'))){
   const row=document.createElement('div');row.className='m5-library-row';
   const name=document.createElement('b');name.textContent=item.name;
   const meta=document.createElement('small');meta.textContent='网站样式 · 分享为独立外观';
   const personal=document.createElement('button');personal.type='button';personal.textContent='保存到我的资源';personal.dataset.m5SaveMineSiteLook=item.id;
   row.append(name,meta,personal);shareSelect(row,item,'look');miniPreview(row,item,'style');siteList.append(row);
  }
  siteList.hidden=!siteList.childElementCount;
  $('#m5-site-look-list').previousElementSibling.hidden=siteList.hidden;
  $('#m5-site-look-list').previousElementSibling.previousElementSibling.hidden=siteList.hidden;
  const mine=$('#m5-my-list');mine.replaceChildren();
  try{
   for(const item of readMine().items.filter(x=>filtered(x,'mine'))){
    const row=document.createElement('div');row.className='m5-library-row';
    row.innerHTML='<b>'+esc(item.name)+'</b><small>'+esc(item.category)+'</small>'+
     '<div class="m5-inline-actions"><button data-m5-use-mine="'+item.id+'">导入到当前项目</button>'+
     '<button data-m5-export-mine="'+item.id+'">下载此资源包</button>'+
     '<button data-m5-delete-mine="'+item.id+'">删除我的副本</button></div>';
    if(item.pack.components[0])miniPreview(row,item.pack.components[0],'component',item.pack.files);
    else if(item.pack.styles[0])miniPreview(row,item.pack.styles[0],'style',item.pack.files);
    mine.append(row);
   }
   if(!mine.childElementCount)mine.textContent='个人资源库为空，可从项目组件或样式中保存。';
  }catch(error){mine.textContent='个人资源库损坏，已停止写入以保护数据：'+error.message;}
 }
 function clearReview(){
  pendingReview=null;reviewPanel.hidden=true;
  if(reviewPanel.parentElement!==body)body.insertBefore(reviewPanel,body.querySelector('[data-m5-section=component]'));
 }
 function dismissResourceReview(){reviewEpoch++;compactImport=null;clearReview();}
 function selectionPack(p,items){
  const components=new Set(),styles=new Set(),extra=[];
  const looks=new Map(lookStyle().map(item=>[item.id,item]));
  const byClass=new Map((p.components||[]).filter(item=>item.lookClass).map(item=>[item.lookClass,item]));
  for(const {kind,id,lookClass} of items){
   if(kind==='component'){if(!p.components?.some(item=>item.id===id))throw Error('组件已移除，请重新选择');components.add(id);}
   else if(kind==='project-style'){if(!p.componentStyles?.some(item=>item.id===id))throw Error('外观已移除，请重新选择');styles.add(id);}
   else if(kind==='look'){
    if(byClass.has(lookClass)){components.add(byClass.get(lookClass).id);continue;}
    const look=looks.get(lookClass);
    if(!look)throw Error('该规则不属于可独立分享的网站样式；原文件不变。');
    extra.push(portableLook(look,[...(p.componentStyles||[]),...extra]));
   }else throw Error('此资源类型不能独立导出，请使用已支持的组件依赖或工程备份。');
  }
  if(!components.size&&!styles.size&&!extra.length)throw Error('请先选择资源');
  return packProjectComponents({...p,componentStyles:[...(p.componentStyles||[]),...extra]},
   {components:[...components],styles:[...styles,...extra.map(item=>item.id)]});
 }
 function keepSelection(p,items){
  let library=readMine();
  for(const item of items){
   const pack=selectionPack(p,[item]),category=pack.components.length?'组件':'样式',name=pack.components[0]?.name||pack.styles[0].name;
   library=addToMyLibrary(library,{id:crypto.randomUUID(),name,category,pack});
  }
  saveMine(library);
 }
 async function insertMaster(masterId,independent){
  await wrap(independent?'插入独立结构副本':'插入共享实例',p=>{
   const master=p.components?.find(item=>item.id===masterId);
   if(!master)throw Error('组件已移除，请重新选择');
   if(independent&&master.template.element.kind!=='snapshot')throw Error('请选择可复制的结构资源');
   const offset=independent?(Object.values(p.patches[p.entry]||{}).filter(item=>item.element&&!item.design?.deleted).length%6)*18:0;
   const position=master.nav?{x:0,y:0,flowEdge:'start'}:{x:35+offset,y:30+offset};
   return addInstance(p,p.entry,masterId,{...position,linked:!independent});
  });
 }
 async function applyProjectLook(styleId){
  const sel=selection();
  if(!sel?.patch||sel.locked){failure(Error('请选择一个未锁定的目标图层'));return;}
  await wrap('应用可独立编辑的工程样式',p=>applyProjectStyle(p,sel.page,sel.key,styleId,applyLayerStyle));
 }
 async function compactAction(event){
  const {name,items=[],host,trigger}=event.detail||{},p=project();if(!p)return;
  if(name==='import'){
   if(root.dataset.masterDocument==='true')throw Error('请先返回网站文档，再导入项目资源。');
   compactImport={owner:p,host,trigger,epoch:reviewEpoch};$('#m5-pack-review-file').click();return;
  }
  if(name==='apply'&&items.length===1){
   if(root.hasAttribute('data-artboard-active')&&items[0].kind!=='layout'){failure(Error('先双击画板进入单页，再应用或插入资源。'));return;}
   const item=items[0];
   if(item.kind==='component')await insertMaster(item.id,item.independent);
   else if(item.kind==='project-style')await applyProjectLook(item.id);
   else if(item.kind==='layout')previewPublicLayout(p.entry,item.id);
   else if(item.kind==='personal'){
    if(root.dataset.masterDocument==='true')throw Error('请先返回网站文档，再导入个人库资源。');
    const entry=readMine().items.find(c=>c.id===item.id);
    if(!entry)throw Error('资源已变化，请重新选择');
    showPackReview(entry.pack,'从我的资源库导入',trigger,host);
   }
   return;
  }
  if(name==='export'){
   const personal=items.length===1&&items[0].kind==='personal'&&readMine().items.find(item=>item.id===items[0].id);
   const pack=personal?personal.pack:selectionPack(p,items);
   download(formatPack(pack),personal?personal.name+'.m5.json':'webcraft-selected-resources.m5.json');
   success('已下载所选资源及必需依赖，未包含其他资源。');return;
  }
  if(name==='personal'&&items.length){
   keepSelection(p,items);success('已将 '+items.length+' 项资源作为独立副本收入个人库。');return;
  }
 }
 const handleCompactAction=e=>{void compactAction(e).catch(failure);};
 root.addEventListener('webcraft:resources-action',handleCompactAction);
 function showPackReview(data,label,source,host=null){
  const valid=normalizeComponentPack(data),conflicts=inspectPackConflicts(project(),valid),review=$('#m5-pack-review');
  const bytes=valid.files.reduce((total,file)=>total+Math.floor(file.data.length*3/4)-(file.data.endsWith('==')?2:file.data.endsWith('=')?1:0),0);
  clearReview();if(host?.isConnected)host.append(review);
  pendingReview={owner:project(),epoch:reviewEpoch,label,valid,source};
  const conflictText=conflicts.length?'同名：'+conflicts.map(c=>c.type+'「'+c.name+'」').join('、')+'。将另建带“导入”后缀的副本，保留原资源。':'无同名资源；新建项目独立副本。';
  $('#m5-review-summary').textContent=valid.components.length+' 个组件 · '+valid.styles.length+' 项样式 · '+valid.files.length+' 个依赖文件（'+bytes.toLocaleString()+' 字节）'+
   (valid.siteStyles?' · '+Object.keys(valid.siteStyles).length+' 项共享外观依赖':'')+'。'+conflictText;
  const list=$('#m5-review-content');list.replaceChildren();
  for(const name of [valid.info.licenseNote,...valid.components.map(c=>c.name+' · 作者声明：'+c.license),...valid.styles.map(c=>c.name+' · 作者声明：'+c.license),...valid.files.map(f=>f.path)].filter(Boolean)){
   const item=document.createElement('li');item.textContent=name;list.append(item);
  }
  review.hidden=false;$('#m5-review-title').focus();
 }
 const loadPackIntoProject=async(data,label)=>{
  const valid=normalizeComponentPack(data),conflicts=inspectPackConflicts(project(),valid);
  if(conflicts.length&&!confirm('检测到同名资源：'+conflicts.map(c=>c.type+'「'+c.name+'」').join('、')+
   '。将创建带“导入”后缀的新副本，原资源保持不变。继续吗？'))return;
  await wrap(label,p=>importComponentPack(p,valid,{allowRename:conflicts.length>0}),{includeStyleDependencies:!!valid.siteStyles});
 };
 async function dispatch(event){
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const id=button.id,sel=selection(),p=project();
  const newName=$('#m5-new-name').value.trim(),license=$('#m5-new-license').value.trim();
  if(id==='m5-close'){clearReview();body.close();return;}
  if(id==='m5-review-cancel'){const source=pendingReview?.source;clearReview();source?.focus();return;}
  if(id==='m5-review-confirm'){
   const review=pendingReview;if(!review||review.owner!==p){clearReview();failure(Error('项目已切换，请重新选择文件'));return;}
   clearReview();
   await wrap(review.label,owner=>{
    if(owner!==review.owner||reviewEpoch!==review.epoch)throw Error('项目已切换，请重新选择文件');
    return importComponentPack(owner,review.valid,{allowRename:true});
   },{includeStyleDependencies:!!review.valid.siteStyles});review.source?.focus();return;
  }
  if(button.dataset.m5CanvasPublic){await canvasMaster(button.dataset.m5CanvasPublic,true);return;}
  if(button.dataset.m5ApplyPublicLayout){
   body.close();
   previewPublicLayout(p.entry,button.dataset.m5ApplyPublicLayout);
   return;
  }
  if(button.dataset.m5ReplaceMaster){
   const from=button.dataset.m5ReplaceMaster,to=button.previousElementSibling.value;
   const {pages,masters,layouts}=componentMasterUsage(p,from);
   const count=pages.reduce((total,page)=>total+page.count,0);
   const target=p.components.find(item=>item.id===to);
   if(!target||!confirm('将 '+count+' 个实例、'+masters.length+' 个嵌套母版及 '+layouts.length+' 个公共版式的引用替换为「'+target.name+'」？有无法映射的内容时会停止。'))return;
   await wrap('替换母版引用',project=>replaceComponentReferences(project,from,to));
   return;
  }
  if(button.dataset.m5RemoveMaster){
   const masterId=button.dataset.m5RemoveMaster;
   const master=p.components?.find(item=>item.id===masterId);
   if(!master)return;
   const {pages,masters,layouts}=componentMasterUsage(p,masterId);
   if(pages.length||masters.length||layouts.length){
    const locations=[...pages.map(({path,count})=>path+'（'+count+' 个实例）'),...masters.map(item=>'母版「'+item.name+'」'),...layouts.map(item=>'公共版式「'+item.name+'」')];
    failure(Error('「'+master.name+'」仍被使用：'+locations.join('、')+'。请先解除关联或替换。'));
    return;
   }
   if(!confirm('删除母版「'+master.name+'」？可撤销此操作。'))return;
   await wrap('删除未使用母版',project=>deleteComponentMaster(project,masterId));
   return;
  }
  if(button.dataset.m5CanvasMaster){
   await canvasMaster(button.dataset.m5CanvasMaster);return;
  }
  if(id==='m5-create-nav'){await wrap('创建共享导航',p=>addNavigationMaster(p,{name:newName,license}));return;}
  if(id==='m5-capture'){
   if(!sel?.key||sel.locked){failure(Error('请选中一个未锁定的 HTML 容器'));return;}
   const patch=await capture(sel.key);
   if(project().id!==p.id||project().entry!==sel.page)throw Error('画布已切换，请重新选择');
   await wrap('创建容器组件副本',p=>addCapturedComponent(p,patch,{name:newName,license}));
   return;
  }
  if(id==='m5-promote'){
   if(!sel?.patch||sel.locked){failure(Error('请选择一个可编辑的独立文字、图片或图形对象'));return;}
   await wrap('建立共享主组件',p=>promoteSelectedMaster(p,sel.page,sel.key,{name:newName,license}));
   return;
  }
  if(id==='m5-nested-add'||button.dataset.removeNested!==undefined){
   const choice=$('#m5-nested-choice').value,removing=button.dataset.removeNested!==undefined;
   if(!removing&&!choice){failure(Error('请选择要插入的主组件'));return;}
   const change=removing?{removeIndex:Number(button.dataset.removeNested)}:{childId:choice};
   await wrap(removing?'移除子组件':'组合关联子组件',p=>editNestedMaster(p,masterId,change));return;
  }
  if(id==='m5-variant-save'){
   const css=Object.fromEntries([...body.querySelectorAll('[data-variant-field]')].flatMap(input=>{
    const key=input.dataset.variantField,value=input.value.trim();
    if(!value)return [];
    if(!key.includes('color')&&!/^\d+(?:\.\d+)?$/.test(value))throw Error('请输入有效数字');
    return [[key,key.includes('color')?value:key==='opacity'?String(Number(value)/100):value+'px']];
   }));
   const data={variantId:$('#m5-variant-definition').value,name:$('#m5-variant-name').value.trim(),css};
   const saved=await wrap('保存共享外观变体',p=>saveComponentVariant(p,masterId,data));
   if(saved){$('#m5-variant-definition').value=saved;showVariantDefinition(project().components.find(item=>item.id===masterId));}
   return;
  }
  if(id==='m5-variant-apply'){
   if(!sel?.patch?.componentRef||sel.locked){failure(Error('请选中未锁定的关联实例'));return;}
   const variant=$('#m5-instance-variant').value;
   await wrap('切换实例外观',p=>applyInstanceVariant(p,sel.page,sel.key,variant));
   return;
  }
  if(id==='m5-slot-save'){
   const candidate=Number($('#m5-slot-candidate').value),label=$('#m5-slot-label').value.trim(),value=$('#m5-slot-image').hidden?$('#m5-slot-value').value:$('#m5-slot-image-value').value;
   await wrap('同步主组件内容插槽',p=>saveComponentSlot(p,masterId,{candidate,label,value}));
   return;
  }
  if(id==='m5-nav-from-pages'){
   const paths=sourcePages(p);
   const supported=paths.filter(isNavigationLinkURL);
   if(!supported.length){failure(Error('没有可添加的页面路径'));return;}
   const limit=20;
   const names=supported.slice(0,limit).map(path=>{
    const clean=value=>String(value).replace(/[|<>\x00-\x1f]+/g,' ').trim().slice(0,70);
    const label=path==='index.html'?'首页':clean(pageLabel(p,path))||clean(path);
    return label+'|'+path;
   });
   const draft=$('#m5-nav-links');
   draft.value=names.join('\n');draft.focus();
   $('#m5-status').textContent='已生成 '+names.length+' 个导航项，确认后保存。'+
    (paths.length>names.length?' 未加入 '+(paths.length-names.length)+' 个页面（地址不支持或超过 20 项）。':'');
   return;
  }
  if(id==='m5-nav-save'){
   const master=(p.components||[]).find(m=>m.id===masterId);
   if(!master?.nav){failure(Error('请先选择一个导航主件'));return;}
   const links=$('#m5-nav-links').value.split(/\r?\n/).filter(s=>s.trim()).map(raw=>{
    const parts=raw.split('|');
    if(parts.length!==2)throw Error('每个菜单项须使用「名称|href」格式');
    return {label:parts[0].trim(),href:parts[1].trim()};
   });
   await wrap('更新导航主件',p=>editNavigationMaster(p,masterId,{
    background:$('#m5-nav-bg').value,color:$('#m5-nav-color').value,
    fontSize:Number($('#m5-nav-font').value),fontFamily:$('#m5-nav-family').value,links}));
   return;
  }
  if(id==='m5-page-create'){
   const name=$('#m5-page-name').value,slug=$('#m5-page-slug').value.trim(),
    mode=$('#m5-page-mode').value,source=$('#m5-page-master').value;
   const publicLayoutId=['blank','layout'].includes(mode)?$('#m5-public-layout').value:undefined;
   const result=await wrap('创建并切换页面',p=>addHTMLPage(p,{name,slug,mode,masterId:source,layout:$('#m5-page-layout').value,inheritCommon:$('#m5-page-common').checked,publicLayoutId}));
   if(result&&body.dataset.pageCreation==='true')body.close();
   return;
  }
  if(button.dataset.m5PageMove){
   const path=button.dataset.m5PagePath,direction=Number(button.dataset.m5PageMove);
   await wrap('调整页面顺序',p=>moveHTMLPage(p,path,direction));
   return;
  }
  if(id==='m5-page-rename'){
   const from=$('#m5-rename-from').value,to=$('#m5-rename-slug').value.trim();
   if(!from||!to){failure(Error('选择页面和新的英文路径名'));return;}
   const destination=from.slice(0,from.lastIndexOf('/')+1)+to+'.html';
   if(!confirm('将 '+from+' 更名为 '+destination+'？将同步更新共享导航链接并保留撤销记录。'))return;
   await wrap('更名页面并同步导航',p=>renameHTMLPage(p,from,to));
   return;
  }
  if(button.dataset.m5ContentAction){
   if(!sel?.patch?.componentRef||sel.locked){failure(Error('请选中未锁定的关联实例'));return;}
   const row=button.closest('[data-instance-content]'),field=row.dataset.instanceContent,reset=button.dataset.m5ContentAction==='reset';
   await wrap(reset?'恢复实例内容继承':'修改实例内容',p=>applyInstanceOverride(p,sel.page,sel.key,{field,reset,value:row.querySelector('[data-m5-content-value]').value}));
   return;
  }
  if(id==='m5-instance-visibility'){
   if(!sel?.patch?.componentRef||sel.locked)return;
   const visible=!!sel.patch.design?.hidden;
   await wrap(visible?'恢复实例显示':'在本页隐藏实例',p=>setInstanceVisibility(p,sel.page,sel.key,visible));
   return;
  }
  if(id==='m5-height-apply'||id==='m5-height-reset'||id==='m5-detach'||id==='m5-push-master'){
   if(!sel?.patch?.componentRef||sel.locked){failure(Error('请选中未锁定的关联实例'));return;}
   if(id==='m5-detach'){await wrap('解除当前实例关联',p=>detachInstance(p,sel.page,sel.key));return;}
   if(id==='m5-push-master'){await wrap('更新关联主件',p=>updateMasterFromInstance(p,sel.page,sel.key));return;}
   await wrap(id==='m5-height-reset'?'重置实例高度':'覆盖实例高度',
    p=>applyInstanceOverride(p,sel.page,sel.key,{field:'height',
     ...(id==='m5-height-reset'?{reset:true}:{value:$('#m5-local-height').value})}));
   return;
  }
  if(id==='m5-style-save'){
   if(!sel?.patch||sel.locked){failure(Error('请先选择一个可编辑图层'));return;}
   await wrap('保存工程样式',p=>saveProjectStyle(p,{
    name:$('#m5-style-name').value.trim(),category:$('#m5-style-category').value.trim(),
    license:$('#m5-style-license').value.trim(),style:captureLayerStyle(sel.patch)}));
   return;
  }
  if(id==='m5-export-pack'){
   try{
    const pack=packProjectComponents(p,{includePrivate:$('#m5-include-private').checked});
    download(new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),'webcraft-components.json');
    success('已下载可移植组件包；默认不含未使用的私有样式。');
   }catch(error){failure(error);}
   return;
  }
  if(id==='m5-export-selection'){
   try{
    if(!picks.component.size&&!picks.style.size&&!picks.look.size)return;
    const pack=selectionPack(p,[
     ...[...picks.component].map(id=>({id,kind:'component'})),...[...picks.style].map(id=>({id,kind:'project-style'})),
     ...[...picks.look].map(lookClass=>({lookClass,kind:'look'}))
    ]);
    download(formatPack(pack),'webcraft-selected-resources.m5.json');
    success('已下载所选资源及必需依赖，未包含其他资源。');
   }catch(error){failure(error);}
   return;
  }
  if(id==='m5-import-pack'){compactImport=null;$('#m5-pack-review-file').click();return;}
  if(id==='m5-my-backup'){
   try{download(new Blob([JSON.stringify(readMine(),null,2)],{type:'application/json'}),
    'webcraft-my-resources.json');success('已下载个人资源库备份');}
   catch(error){failure(error);}return;
  }
  if(id==='m5-my-restore'){$('#m5-library-file').click();return;}
  const masterInsert=button.dataset.m5Insert||button.dataset.m5InsertCopy,masterPick=button.dataset.m5Pick,
   toMine=button.dataset.m5SaveMineComponent,styleSave=button.dataset.m5SaveMineStyle,
   applyStyle=button.dataset.m5ApplyStyle,importMine=button.dataset.m5UseMine,
   exportMine=button.dataset.m5ExportMine,removeMine=button.dataset.m5DeleteMine;
  if(masterInsert){await insertMaster(masterInsert,!!button.dataset.m5InsertCopy);return;}
  if(masterPick){
   masterId=masterPick;$('#m5-master-picker').value=masterId;fillNavFields();
   const editor=p.components.find(item=>item.id===masterId)?.nav?$('#m5-nav-editor'):$('#m5-slot-editor');
   const shown=editor.hidden?$('#m5-variant-editor'):editor;
   shown.open=true;shown.querySelector('summary').focus();
   return;
  }
  if(applyStyle){await applyProjectLook(applyStyle);return;}
  if(button.dataset.m5SaveMineSiteLook){
   try{
    keepSelection(p,[{kind:'look',lookClass:button.dataset.m5SaveMineSiteLook}]);render();
    success('已将网站外观的可移植副本收入个人库。');
   }catch(error){failure(error);}
   return;
  }
  if(toMine||styleSave){
   try{
    const isMaster=!!toMine,entry=isMaster?
     p.components.find(c=>c.id===toMine):p.componentStyles.find(s=>s.id===styleSave);
    if(!entry)throw Error('源资源不存在');
    const pack=packProjectComponents(p,{components:isMaster?[entry.id]:[],
     styles:isMaster?[]:[entry.id]});
    saveMine(addToMyLibrary(readMine(),{id:crypto.randomUUID(),
     name:entry.name,category:isMaster?'组件':'样式',pack}));
    render();success('已保存到我的资源库：'+entry.name);
   }catch(error){failure(error);}return;
  }
  if(importMine||exportMine||removeMine){
   try{
    const library=readMine(),entry=library.items.find(c=>c.id===(importMine||exportMine||removeMine));
    if(!entry)throw Error('资源已变化，请刷新');
    if(exportMine){
     download(new Blob([JSON.stringify(entry.pack,null,2)],{type:'application/json'}),entry.name+'.m5.json');
     success('已下载 '+entry.name);return;
    }
    if(removeMine){
     if(!confirm('删除个人资源「'+entry.name+'」？已导入的项目副本不会受影响。'))return;
     saveMine({...library,items:library.items.filter(x=>x.id!==entry.id)});
     render();success('个人资源已删除');return;
    }
    showPackReview(entry.pack,'从我的资源库导入',button);
   }catch(error){failure(error);}
  }
 }
 const handleClick=e=>{void (async()=>{try{await dispatch(e);}catch(error){failure(error);}})();};
 body.addEventListener('click',handleClick);pageTools.addEventListener('click',handleClick);
 reviewPanel.addEventListener('click',event=>{event.stopPropagation();handleClick(event);});
 const reviewKeydown=event=>{
  if(!pendingReview||reviewPanel.parentElement===body||!reviewPanel.contains(event.target))return;
  if(event.key==='Escape'){
   event.preventDefault();event.stopImmediatePropagation();const source=pendingReview.source;clearReview();source?.focus();
  }else if(['Enter',' '].includes(event.key)&&event.target.closest('button'))event.stopImmediatePropagation();
 };
 window.addEventListener('keydown',reviewKeydown,true);
 $('#m5-master-picker').onchange=e=>{masterId=e.target.value;fillNavFields();};
 $('#m5-variant-definition').onchange=()=>showVariantDefinition(project().components.find(item=>item.id===masterId));
 $('#m5-slot-candidate').onchange=()=>{
  const master=project().components.find(item=>item.id===masterId);
  showSelectedSlot(master,componentSlotCandidates(master?.template.element));
 };
 $('#m5-page-mode').onchange=pageSettings;
 $('#m5-rename-from').onchange=()=>{$('#m5-rename-slug').value=$('#m5-rename-from').value.split('/').at(-1).replace(/\.html?$/i,'');};
 $('#m5-search').oninput=()=>render();
 $('#m5-type-filter').onchange=()=>render();
 $('#m5-pack-file').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  try{await loadPackIntoProject(await readJSON(file),'导入独立组件包');}
  catch(error){failure(error);}
 };
 $('#m5-pack-review-file').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  const request=compactImport;compactImport=null;
  if(!request&&!body.open)return;
  const owner=request?.owner||project(),epoch=request?.epoch??reviewEpoch;
  clearReview();
  try{
   const data=await readJSON(file);
   if(project()!==owner||reviewEpoch!==epoch||(!body.open&&!request?.host?.isConnected))return;
   showPackReview(data,'导入独立组件包',request?.trigger||$('#m5-import-pack'),request?.host);
  }
  catch(error){failure(error);}
 };
 body.addEventListener('cancel',event=>{
  if(!pendingReview)return;
  event.preventDefault();
  const source=pendingReview.source;clearReview();source?.focus();
 });
 body.addEventListener('close',()=>{if(reviewPanel.parentElement===body)clearReview();});
 $('#m5-library-file').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  try{
   const incoming=normalizeMyLibrary(await readJSON(file)),previous=readMine(),names=new Set(previous.items.map(i=>i.category+'|'+i.name.toLocaleLowerCase()));
   const conflicts=incoming.items.filter(i=>names.has(i.category+'|'+i.name.toLocaleLowerCase()));
   if(conflicts.length&&!confirm('个人库含 '+conflicts.length+' 条同名资源。将新副本自动重命名，旧资源不覆盖。继续吗？'))return;
   const merged=structuredClone(previous);
   for(const item of incoming.items){
    const copy=structuredClone(item);copy.id=crypto.randomUUID();
    const base=copy.name;let number=2;
    while(merged.items.some(x=>x.category===copy.category&&x.name.toLocaleLowerCase()===copy.name.toLocaleLowerCase()))
     copy.name=base.slice(0,48)+' (导入 '+number+++')';
    merged.items.push(copy);
   }
   saveMine(merged);render();success('已恢复 '+incoming.items.length+' 项个人资源，旧数据未覆盖');
  }catch(error){failure(error);}
 };
 const open=options=>{
  const newPage=options?.focus==='new-page',captureFrame=options?.focus==='capture',creation=$('.m5-creation-disclosure');
  body.dataset.pageCreation=String(newPage);creation.open=newPage;creation.querySelector('summary').hidden=newPage;
  body.querySelector('header h2').textContent=newPage?'新建页面':captureFrame?'保存为内容框':'组件与资源';
  if(options?.focus==='personal'){ $('#m5-type-filter').value='mine'; $('#m5-search').value=options.name||''; }
  if(!body.open){clearReview();body.showModal();}render();
  if(newPage){$('#m5-page-name').focus();return;}
  if(captureFrame){$('#m5-new-name').value='';$('#m5-new-name').focus();return;}
  if(options?.focus==='master'){
   const ref=selection()?.patch?.componentRef;
   const master=project().components?.find(item=>item.id===(options.masterId||ref?.masterId));
   if(master){masterId=master.id;fillMasterPicker();fillNavFields();const editor=master.nav?$('#m5-nav-editor'):$('#m5-slot-editor');const shown=editor.hidden?$('#m5-variant-editor'):editor;if(!shown.hidden){shown.open=true;shown.querySelector('summary').focus();}}
  }else if(options?.focus==='instance'){
   const field=$('#m5-instance-content').querySelector('input,select')||$('#m5-local-height');field.focus();field.scrollIntoView({block:'center'});
  }
 };
 root.querySelector('#m5-open').onclick=open;
 return {open,dismissResourceReview,mountPageTools(host){host.append(pageTools);renderPages();},refresh(){renderPages();if(body.open)render();},destroy(){dismissResourceReview();window.removeEventListener('keydown',reviewKeydown,true);root.removeEventListener('webcraft:resources-action',handleCompactAction);reviewPanel.remove();pageTools.remove();body.remove();}};
}
