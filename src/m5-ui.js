// M5 cohesive, project-owned component and two-level resource workbench.
import {esc} from './render.js';
import {captureLayerStyle,applyLayerStyle} from './style-clipboard.js';
import {packProjectComponents,importComponentPack,inspectPackConflicts,
 m5MyLibraryKey,myLibraryEmpty,normalizeMyLibrary,addToMyLibrary,
 normalizeComponentPack} from './m5-resource-pack.js';
import {addNavigationMaster,promoteSelectedMaster,addInstance,addHTMLPage,
 editNavigationMaster,applyInstanceOverride,detachInstance,updateMasterFromInstance,
 saveProjectStyle,applyProjectStyle,moveHTMLPage,renameHTMLPage} from './m5-project-ops.js';
import {sourcePages} from './source-project.js';
const str=value=>String(value??'');
const fileBytesLimit=8*1024*1024;
const utf8=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
export function installM5Workbench({root,getProject,getSelection,commit,download,toast}){
 const body=document.createElement('dialog');
 body.id='m5-dialog';body.className='m5-library-dialog';
 body.innerHTML='<header><div><small>M5 · SHARED COMPONENTS & RESOURCES</small><h2>组件与资源</h2></div><button type="button" id="m5-close">关闭 ×</button></header>'+
 '<p class="m5-description">一个主件关联多页实例，局部覆盖不影响其他页面；解除关联后成为独立可编辑对象。资源包可在另一台设备离线恢复。</p>'+
 '<div class="m5-toolbar"><label>搜索 / 分类 <input id="m5-search" placeholder="导航、项目样式、作者…" autocomplete="off"></label><label>资源范围<select id="m5-type-filter"><option value="all">全部</option><option value="component">主组件</option><option value="style">样式</option><option value="mine">我的资源</option></select></label></div>'+
 '<section class="m5-section" data-m5-section="component"><h3>项目 · 共享组件</h3><div class="m5-fieldrow"><label>新组件名称<input id="m5-new-name" value="网站导航" maxlength="70"></label><label>许可证<input id="m5-new-license" value="原创" maxlength="100"></label></div><div class="m5-toolbar"><button id="m5-create-nav">创建共享导航主件</button><button id="m5-promote">将选中图层设为共享主件</button></div><div id="m5-master-list"></div>'+
 '<details id="m5-nav-editor"><summary>编辑导航主件：颜色、字体和链接</summary><label>选择主件<select id="m5-master-picker"></select></label><div class="m5-fieldrow"><label>背景色 <input type="color" id="m5-nav-bg"></label><label>文字色 <input type="color" id="m5-nav-color"></label><label>字号 px <input type="number" id="m5-nav-font" min="10" max="80"></label><label>字体 <select id="m5-nav-family"><option value="system-ui">系统字体</option><option>Arial</option><option>sans-serif</option><option>serif</option><option>monospace</option></select></label></div><label>导航项（一行「名称|页面文件.html」，最多 20 项）<textarea id="m5-nav-links" rows="5" spellcheck="false"></textarea></label><button id="m5-nav-save">保存主件并同步所有已关联页面</button><small>允许本地 HTML 路径、站内锚点和 HTTPS；不允许 JavaScript、外部脚本及循环组件。</small></details></section>'+
 '<section class="m5-section"><h3>实例 · 本页局部覆盖</h3><p id="m5-instance-status"></p><div class="m5-fieldrow"><label>本页高度覆盖 px <input type="number" id="m5-local-height" min="1" max="5000" value="72"></label><button id="m5-height-apply">只覆盖当前实例高度</button><button id="m5-height-reset">重置高度覆盖</button><button id="m5-detach">解除关联（保留当前外观）</button><button id="m5-push-master">将此实例外观更新到主件</button></div></section>'+
 '<section class="m5-section"><h3>创建新页面</h3><div class="m5-fieldrow"><label>页面名称<input id="m5-page-name" value="作品页面"></label><label>路径名（英文）<input id="m5-page-slug" value="works"></label><label>模式<select id="m5-page-mode"><option value="blank">空白页面</option><option value="shared">关联共享组件</option><option value="independent">复制主组件（解除关联）</option><option value="duplicate">复制当前整页（独立副本）</option></select></label><label>来源主件<select id="m5-page-master"></select></label></div><button id="m5-page-create">创建页面并切换</button><small>“关联”会随主件同步；“复制主组件”仅复制选中主件；“复制当前整页”会复制本页 HTML 和所有图层，脱离组件关联。</small></section>'+
 '<section class="m5-section"><h3>页面管理 · 排序与更名</h3><div id="m5-page-list" class="m5-page-list"></div><div class="m5-fieldrow"><label>更名页面<select id="m5-rename-from"></select></label><label>新路径（不含 .html）<input id="m5-rename-slug" placeholder="portfolio"></label><button id="m5-page-rename">安全更名并修复共享导航链接</button></div><small>排序保留实际 URL；更名会更新共享组件的本地链接。若导入的源码/脚本直接引用旧路径，为防止坏链会阻止操作并说明原因。</small></section>'+
 '<section class="m5-section" data-m5-section="style"><h3>项目 · 可编辑样式</h3><div class="m5-fieldrow"><label>样式名<input id="m5-style-name" value="我的外观" maxlength="70"></label><label>分类<input id="m5-style-category" value="外观" maxlength="32"></label><label>许可证<input id="m5-style-license" value="原创" maxlength="100"></label></div><button id="m5-style-save">从选中图层保存到工程样式</button><div id="m5-style-list"></div><small>应用时复制独立的填充、描边与效果，不会把对象位置或尺寸关联起来。</small></section>'+
 '<section class="m5-section" data-m5-section="mine"><h3>我的资源库 · 个人浏览器</h3><div id="m5-my-list"></div><div class="m5-toolbar"><button id="m5-my-backup">下载个人资源库备份</button><button id="m5-my-restore">从 JSON 恢复个人资源库</button></div><small>资源留在当前浏览器，导出备份或组件包后才能搬到其他设备。重复名称必须确认，不会覆盖旧资源。</small></section>'+
 '<section class="m5-section"><h3>可移植组件包</h3><label><input type="checkbox" id="m5-include-private"> 同时包含尚未在项目中使用的私有主件和样式（默认不包含）</label><div class="m5-toolbar"><button id="m5-export-pack">导出项目组件包 JSON</button><button id="m5-import-pack">导入组件包 JSON</button></div><small>自动收集所需资源及许可证。冲突创建独立 ID 和明确命名的新副本；导入前验证所有依赖和安全边界。</small></section>'+
 '<p id="m5-status" role="status"></p>'+
 '<input type="file" id="m5-pack-file" accept=".json,application/json" hidden>'+
 '<input type="file" id="m5-library-file" accept=".json,application/json" hidden>';
 root.append(body);
 const $=s=>body.querySelector(s),project=()=>getProject();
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
 const wrap=async(label,mutate)=>{
  if(busy)return;
  busy=true;
  try{
   const staged=await commit(label,mutate);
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
  $('#m5-nav-editor').hidden=!master?.nav;
  if(!master?.nav)return;
  showField('#m5-nav-bg',master.nav.background);
  showField('#m5-nav-color',master.nav.color);
  showField('#m5-nav-font',master.nav.fontSize);
  showField('#m5-nav-family',master.nav.fontFamily);
  showField('#m5-nav-links',master.nav.links.map(link=>link.label+'|'+link.href).join('\n'));
 }
 function render(){
  if(!body.open)return;
  const masters=project().components||[],styles=project().componentStyles||[],
   used=new Set(Object.values(project().patches||{}).flatMap(page=>Object.values(page)
    .map(p=>p.componentRef?.masterId).filter(Boolean)));
  const masterList=$('#m5-master-list');masterList.replaceChildren();
  for(const item of masters.filter(x=>filtered(x,'component'))){
   const row=document.createElement('div');row.className='m5-library-row';
   row.innerHTML='<b>'+esc(item.name)+'</b><small>'+esc(item.category)+' · '+esc(item.license)+
    (used.has(item.id)?' · 已使用':' · 未使用')+'</small><div class="m5-inline-actions">'+
    '<button data-m5-insert="'+item.id+'">插入当前页面</button>'+
    '<button data-m5-pick="'+item.id+'">编辑主件</button>'+
    '<button data-m5-save-mine-component="'+item.id+'">保存到我的资源</button></div>';
   masterList.append(row);
  }
  if(!masterList.childElementCount)masterList.textContent='暂无匹配的主件，可创建共享导航，或从普通图层建立主件。';
  fillMasterPicker();
  const current=selection(),ref=current?.patch?.componentRef,linked=!!ref;
  const owner=masters.find(m=>m.id===ref?.masterId);
  $('#m5-instance-status').textContent=linked?
   '当前实例关联 '+(owner?.name||'未知主件')+'，仅当前页可覆盖高度；解除关联会永久停止同步（可撤销）。':
   '请在画布上选中一个关联实例，才能编辑当前页局部覆盖。';
  for(const id of ['#m5-height-apply','#m5-height-reset','#m5-detach','#m5-push-master'])
   $(id).disabled=!linked||current.locked;
  $('#m5-push-master').disabled=!linked||!!owner?.nav||!!current?.locked;
  const ownHeight=current?.patch?.componentRef?.overrides?.css?.height;
  showField('#m5-local-height',ownHeight?parseFloat(ownHeight):current?.patch?.element?.h||72);
  $('#m5-page-master').disabled=['blank','duplicate'].includes($('#m5-page-mode').value)||!masters.length;
  const pageOrder=sourcePages(project()),pageList=$('#m5-page-list'),
   renameFrom=$('#m5-rename-from'),previousRename=renameFrom.value;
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
   $('#m5-rename-slug').value=renameFrom.value.replace(/\.html?$/i,'');
  $('#m5-page-rename').disabled=!pageOrder.length;
  const styleList=$('#m5-style-list');styleList.replaceChildren();
  for(const item of styles.filter(x=>filtered(x,'style'))){
   const row=document.createElement('div');row.className='m5-library-row';
   row.innerHTML='<b>'+esc(item.name)+'</b><small>'+esc(item.category)+' · '+esc(item.license)+
    '</small><div class="m5-inline-actions"><button data-m5-apply-style="'+item.id+'">应用到选中图层</button>'+
    '<button data-m5-save-mine-style="'+item.id+'">保存到我的资源</button></div>';
   styleList.append(row);
  }
  if(!styleList.childElementCount)styleList.textContent='当前项目没有匹配样式。';
  const mine=$('#m5-my-list');mine.replaceChildren();
  try{
   for(const item of readMine().items.filter(x=>filtered(x,'mine'))){
    const row=document.createElement('div');row.className='m5-library-row';
    row.innerHTML='<b>'+esc(item.name)+'</b><small>'+esc(item.category)+'</small>'+
     '<div class="m5-inline-actions"><button data-m5-use-mine="'+item.id+'">导入到当前项目</button>'+
     '<button data-m5-export-mine="'+item.id+'">下载此资源包</button>'+
     '<button data-m5-delete-mine="'+item.id+'">删除我的副本</button></div>';
    mine.append(row);
   }
   if(!mine.childElementCount)mine.textContent='个人资源库为空，可从项目组件或样式中保存。';
  }catch(error){mine.textContent='个人资源库损坏，已停止写入以保护数据：'+error.message;}
 }
 const loadPackIntoProject=async(data,label)=>{
  const valid=normalizeComponentPack(data),conflicts=inspectPackConflicts(project(),valid);
  if(conflicts.length&&!confirm('检测到同名资源：'+conflicts.map(c=>c.type+'「'+c.name+'」').join('、')+
   '。将创建带“导入”后缀的新副本，原资源保持不变。继续吗？'))return;
  await wrap(label,p=>importComponentPack(p,valid,{allowRename:conflicts.length>0}));
 };
 async function dispatch(event){
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const id=button.id,sel=selection(),p=project();
  const newName=$('#m5-new-name').value.trim(),license=$('#m5-new-license').value.trim();
  if(id==='m5-close'){body.close();return;}
  if(id==='m5-create-nav'){await wrap('创建共享导航',p=>addNavigationMaster(p,{name:newName,license}));return;}
  if(id==='m5-promote'){
   if(!sel?.patch||sel.locked){failure(Error('请选择一个可编辑的独立文字、图片或图形对象'));return;}
   await wrap('建立共享主组件',p=>promoteSelectedMaster(p,sel.page,sel.key,{name:newName,license}));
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
   await wrap('创建并切换页面',p=>addHTMLPage(p,{name,slug,mode,masterId:source}));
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
   if(!confirm('将 '+from+' 更名为 '+to+'.html？将同步更新共享导航链接并保留撤销记录。'))return;
   await wrap('更名页面并同步导航',p=>renameHTMLPage(p,from,to));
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
  if(id==='m5-import-pack'){$('#m5-pack-file').click();return;}
  if(id==='m5-my-backup'){
   try{download(new Blob([JSON.stringify(readMine(),null,2)],{type:'application/json'}),
    'webcraft-my-resources.json');success('已下载个人资源库备份');}
   catch(error){failure(error);}return;
  }
  if(id==='m5-my-restore'){$('#m5-library-file').click();return;}
  const masterInsert=button.dataset.m5Insert,masterPick=button.dataset.m5Pick,
   toMine=button.dataset.m5SaveMineComponent,styleSave=button.dataset.m5SaveMineStyle,
   applyStyle=button.dataset.m5ApplyStyle,importMine=button.dataset.m5UseMine,
   exportMine=button.dataset.m5ExportMine,removeMine=button.dataset.m5DeleteMine;
  if(masterInsert){
   await wrap('插入共享实例',p=>addInstance(p,p.entry,masterInsert,{linked:true,x:35,y:30}));return;
  }
  if(masterPick){masterId=masterPick;fillNavFields();$('#m5-nav-editor').open=true;return;}
  if(applyStyle){
   if(!sel?.patch||sel.locked){failure(Error('请选择一个未锁定的目标图层'));return;}
   await wrap('应用可独立编辑的工程样式',p=>
    applyProjectStyle(p,sel.page,sel.key,applyStyle,applyLayerStyle));return;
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
    await loadPackIntoProject(entry.pack,'从我的资源库导入');
   }catch(error){failure(error);}
  }
 }
 body.addEventListener('click',e=>{void (async()=>{try{await dispatch(e);}catch(error){failure(error);}})();});
 $('#m5-master-picker').onchange=e=>{masterId=e.target.value;fillNavFields();};
 $('#m5-page-mode').onchange=()=>{$('#m5-page-master').disabled=['blank','duplicate'].includes($('#m5-page-mode').value);};
 $('#m5-rename-from').onchange=()=>{$('#m5-rename-slug').value=$('#m5-rename-from').value.replace(/\.html?$/i,'');};
 $('#m5-search').oninput=()=>render();
 $('#m5-type-filter').onchange=()=>render();
 $('#m5-pack-file').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  try{await loadPackIntoProject(await readJSON(file),'导入独立组件包');}
  catch(error){failure(error);}
 };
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
 const open=()=>{body.showModal();render();};
 root.querySelector('#m5-open').onclick=open;
 return {open,refresh(){if(body.open)render();},destroy(){body.remove();}};
}
