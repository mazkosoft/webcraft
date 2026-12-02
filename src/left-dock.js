import {icon} from './icons.js';
import {rasterAssetURL} from './ux-control-model.js';
import {snapshotThumbnail,resourceContentSignature} from './resource-thumbnail.js';
import {styleCatalog} from './css-source.js';
import {namedSiteStyle,siteStyleDefaults,siteStyleRules} from './site-style-defaults.js';
import {vectorSVG} from './drawing.js';
import {m5MyLibraryKey,normalizeMyLibrary} from './m5-resource-pack.js';

export function mountLeftDock({files,layers,styles,onShowStyles,onLeaveStyles,onNewStyle,getProject,openResources,openResourceOriginal,openStyleOriginal,onPathPanel,applyNamedStyle,insertAsset,workspace}){
 const pages=document.createElement('div'),resources=document.createElement('div'),paths=document.createElement('div');
 paths.className='left-paths';
 resources.className='left-resources';
 const open=document.createElement('button');
 open.type='button';
 open.textContent='打开组件与资源';
 open.onclick=()=>openResources();
 const search=document.createElement('input');
 search.type='search';search.placeholder='搜索资源';search.setAttribute('aria-label',search.placeholder);
 search.oninput=()=>{chosen.clear();refreshResources();};
 const resourceSummary=document.createElement('p');
 resourceSummary.className='resource-browse-summary';
 const summaryLabel=document.createElement('span'),summarySelection=document.createElement('span');
 resourceSummary.append(summaryLabel,summarySelection);
 let summaryText='';
 resourceSummary.setAttribute('role','status');
 const components=document.createElement('ul');
 const filters=document.createElement('div');
 filters.className='resource-type-tabs';
 filters.setAttribute('role','group');
 filters.setAttribute('aria-label','资源类型');
 const toolbar=document.createElement('div');
 toolbar.className='resource-browse-controls';
 toolbar.innerHTML='<select aria-label="资源库"><option value="project">当前项目</option><option value="personal">个人库</option></select><button type="button" aria-label="列表视图" aria-pressed="false">列表</button><input type="range" min="36" max="108" value="60" aria-label="缩略图大小">';
 const scope=toolbar.querySelector('select'),view=toolbar.querySelector('button'),thumbnailSize=toolbar.querySelector('input');
 scope.onchange=()=>{chosen.clear();filters.hidden=scope.value==='personal';if(filters.hidden){type='all';for(const [i,button] of [...filters.children].entries())button.setAttribute('aria-pressed',String(i===0));}resourceSignature=null;refreshResources();};
 view.onclick=()=>{
  const list=components.classList.toggle('resource-list-view');
  view.setAttribute('aria-pressed',String(list));thumbnailSize.disabled=list;
 };
 thumbnailSize.oninput=()=>components.style.setProperty('--thumbnail-size',thumbnailSize.value+'px');
 thumbnailSize.oninput();
 const favoriteKey='webcraft:resource-favorites:'+getProject().id;
 let favorites=new Set();
 try{favorites=new Set(JSON.parse(localStorage.getItem(favoriteKey)||'[]'));}catch{}
 const onlyFavorites=document.createElement('button');
 onlyFavorites.type='button';onlyFavorites.textContent='收藏';
 onlyFavorites.setAttribute('aria-pressed','false');
 onlyFavorites.onclick=()=>{
  chosen.clear();
  onlyFavorites.setAttribute('aria-pressed',String(onlyFavorites.getAttribute('aria-pressed')!=='true'));
  refreshResources();
 };
 toolbar.insertBefore(onlyFavorites,thumbnailSize);
 const groupKey='webcraft:resource-groups:'+getProject().id;
 let groups=[];
 try{
  const saved=JSON.parse(localStorage.getItem(groupKey)||'[]');
  if(Array.isArray(saved))groups=saved.filter(group=>typeof group?.name==='string'&&Array.isArray(group.keys));
 }catch{}
 const groupControls=document.createElement('div');
 groupControls.className='resource-group-controls';
 const groupSelect=document.createElement('select'),newGroup=document.createElement('button'),renameGroup=document.createElement('button'),deleteGroup=document.createElement('button');renameGroup.type=deleteGroup.type='button';renameGroup.textContent='改名';deleteGroup.textContent='删除分组';deleteGroup.title='只移除分组，不删除任何资源';
 groupSelect.setAttribute('aria-label','资源分组');
 newGroup.type='button';newGroup.textContent='新建分组';
 function renderGroups(){
  const previous=groupSelect.value;
  groupSelect.replaceChildren(new Option('全部分组',''),...groups.map(group=>new Option(group.name)));
  if(groups.some(group=>group.name===previous))groupSelect.value=previous;renameGroup.disabled=deleteGroup.disabled=!groupSelect.value;
 }
 function persistGroups(){
  try{localStorage.setItem(groupKey,JSON.stringify(groups));}catch{}
  resourceSignature=null;
  refreshResources();
 }
 newGroup.onclick=()=>{
  const name=prompt('资源分组名称')?.trim().slice(0,48);
  if(!name)return;
  if(!groups.some(group=>group.name===name))groups.push({name,keys:[]});
  renderGroups();groupSelect.value='';renameGroup.disabled=deleteGroup.disabled=true;persistGroups();
 };
 groupSelect.onchange=()=>{chosen.clear();renameGroup.disabled=deleteGroup.disabled=!groupSelect.value;resourceSignature=null;refreshResources();};
 renameGroup.onclick=()=>{const group=groups.find(g=>g.name===groupSelect.value);if(!group)return;const name=prompt('新的分组名称',group.name)?.trim().slice(0,48);if(!name||name===group.name)return;if(groups.some(g=>g.name===name)){alert('分组名称已存在');return;}group.name=name;renderGroups();groupSelect.value=name;renameGroup.disabled=deleteGroup.disabled=false;persistGroups();};
 deleteGroup.onclick=()=>{const name=groupSelect.value;if(!name||!confirm('移除分组“'+name+'”？资源本身不会删除。'))return;groups=groups.filter(g=>g.name!==name);renderGroups();persistGroups();};
 renderGroups();groupControls.append(groupSelect,newGroup,renameGroup,deleteGroup);
 let type='all';
 for(const [key,label] of [['all','全部'],['style','外观'],['component','智能对象'],['structure','结构模板'],['layout','公共版式'],['asset','图片素材']]){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;
  button.setAttribute('aria-pressed',String(type===key));
  button.onclick=()=>{
   chosen.clear();type=key;
   for(const item of filters.children)item.setAttribute('aria-pressed',String(item===button));
   refreshResources();
  };
  filters.append(button);
 }
 const chosen=new Map(),actionBar=document.createElement('div'),reviewHost=document.createElement('div'),visibleTools=document.createElement('div');
 visibleTools.className='resource-visible-tools';
 actionBar.className='resource-action-bar';actionBar.setAttribute('role','group');actionBar.setAttribute('aria-label','选中资源的操作');
 reviewHost.className='resource-review-host';
 const actions={
  apply:['应用','应用外观到当前对象，或插入所选资源'],
  original:['原版','在画布编辑原版；外部 CSS 使用原规则编辑器'],
  export:['导出','导出所选资源及必要依赖'],
  import:['导入','导入资源包，先预览再确认'],
  personal:['收录','将选中资源收入个人库']
 };
 function callM5(name,items=[]){resources.dispatchEvent(new CustomEvent('webcraft:resources-action',{bubbles:true,detail:{name,items,host:reviewHost,trigger:controls[name]}}));}
 const controls=Object.fromEntries(Object.entries(actions).map(([key,[text,help]])=>{
  const b=document.createElement('button');b.type='button';b.dataset.resourceAction=key;b.textContent=text;b.title=help;actionBar.append(b);return [key,b];
 }));
 function descriptor(item){return {id:item.id,name:item.name,kind:item.kind,independent:item.independent,lookClass:item.rule?.selector?.replace(/^[.]/,'')};}
 function shareable(item){return item.kind==='look'?item.shareable: ['component','project-style','personal'].includes(item.kind);}
 function displaySelection(){
  const items=[...chosen.values()],single=items.length===1?items[0]:null;
  controls.apply.disabled=!single||single.kind==='asset'&&!insertAsset||single.kind==='look'&&!applyNamedStyle;
  controls.apply.textContent=({asset:'插入',component:'插入',personal:'导入副本',layout:'预览版式'})[single?.kind]||'应用';
  controls.apply.title=single?.kind==='personal'?'预览并导入独立的项目副本':single?.kind==='layout'?'预览公共版式，再选择应用或取消':actions.apply[1];
  controls.original.disabled=!single||(single.kind==='look'?!(openStyleOriginal||single.artwork&&openResourceOriginal):!['component','layout'].includes(single.kind)||!openResourceOriginal);
  controls.original.textContent=single?.kind==='look'&&!single.artwork?'规则':'原版';
  controls.export.disabled=!items.length||!items.every(shareable)||items.length>1&&items.some(x=>x.kind==='personal');
  const nonPortable=single?.kind==='asset'?'图片可置入或随组件依赖打包；此版本不能作为独立 M5 包导出。':single?.kind==='layout'?'完整公共版式请使用工程备份，不将它扁平化为组件。':single?.kind==='look'&&!single.shareable?'此源 CSS 规则没有兼容包中的独立资源。':'';
  controls.export.title=nonPortable|| (items.length>1&&items.some(x=>x.kind==='personal')?'个人库当前一次下载一个原包。':actions.export[1]);
  controls.personal.disabled=!items.length||items.some(x=>x.kind==='personal'||!shareable(x));controls.personal.title=nonPortable||actions.personal[1];
  actionBar.title=items.length?(items.length===1?'已选：'+items[0].name:'已选 '+items.length+' 项 · Ctrl/Command 单击加选'):'单击预览 · Ctrl/Command 单击多选 · Enter/双击打开原版';
  selectVisible.disabled=scope.value==='personal'||!shareCandidates().length;
  resources.dataset.selectionCount=String(items.length);
  const hint=single?.kind==='component'&&single.template?.element?.kind==='snapshot'?' · Shift 拖入流式容器':
   single?.kind==='look'?' · 可拖到对象，Shift 拖入流式容器':'';
  // Selecting a tile must not change the vertical position of the grid:
  // otherwise the second pointer event could open the original of another tile.
  summaryLabel.textContent=summaryText;
  summaryLabel.title=summaryText;
  summarySelection.textContent=items.length?'已选 '+items.length+' 项':'';
  summarySelection.title=items.length?'已选 '+items.length+' 项'+hint:'';
  if(hint)controls.apply.title+=hint;
  for(const card of components.querySelectorAll('[data-resource-key]')){
   card.setAttribute('aria-pressed',String(chosen.has(card.dataset.resourceKey)));
  }
 }
 const selectedOne=()=>chosen.size===1?[...chosen.values()][0]:null;
 function editOriginal(item){
  if(item.kind==='look'){if(openStyleOriginal)openStyleOriginal(item.id);else if(item.artwork)openResourceOriginal?.(item.artwork.id,false);return;}
  if(item.kind==='component'||item.kind==='layout')openResourceOriginal?.(item.id,item.kind==='layout');
 }
 controls.apply.onclick=()=>{
  const item=selectedOne();if(!item)return;
  if(item.kind==='asset')insertAsset?.(item.asset.path);
  else if(item.kind==='look')applyNamedStyle?.(item.id);
  else callM5('apply',[descriptor(item)]);
 };
 controls.original.onclick=()=>{const item=selectedOne();if(item)editOriginal(item);};
 controls.export.onclick=()=>callM5('export',[...chosen.values()].map(descriptor));
 controls.import.onclick=()=>callM5('import');
 controls.personal.onclick=()=>callM5('personal',[...chosen.values()].map(descriptor));
 const selectVisible=document.createElement('button');selectVisible.type='button';selectVisible.textContent='全选可分享';
 selectVisible.title='只选择当前筛选中可打包的资源，不包含被搜索、收藏或分组筛选隐藏的项';
 const shareCandidates=()=>[...components.querySelectorAll('.resource-card')].filter(button=>shareable(button.resourceItem));
 selectVisible.onclick=()=>{
  if(scope.value==='personal')return;
  chosen.clear();
  for(const button of shareCandidates())chosen.set(button.dataset.resourceKey,button.resourceItem);
  displaySelection();
 };
 const newStyle=document.createElement('button');newStyle.type='button';newStyle.dataset.newResourceStyle='';
 newStyle.innerHTML=icon('plus',14)+'<span>新建样式</span>';
 newStyle.onclick=()=>onNewStyle?.();
 const groupTools=document.createElement('details');groupTools.className='resource-group-disclosure';
 const groupSummary=document.createElement('summary');groupSummary.textContent='分组管理';
 groupTools.append(groupSummary,groupControls);
 visibleTools.append(newStyle,selectVisible,open);
 resources.append(toolbar,search,filters,groupTools,actionBar,reviewHost,resourceSummary,components,visibleTools);
 displaySelection();
 function thumbnail(component,style=null,asset=null,files=getProject().files,layout=null,role='',classStyles={}){
  const preview=document.createElement('span');
  preview.className='resource-thumbnail';preview.setAttribute('aria-hidden','true');
  const element=component?.template.element;
  const imageURL=asset?rasterAssetURL(asset):element?.kind==='image'?rasterAssetURL(files.find(file=>file.path===element.src)):snapshotThumbnail(element,component?.template.css,files,classStyles);
  if(imageURL){const image=document.createElement('img');image.alt='';image.loading='lazy';image.src=imageURL;preview.append(image);}
  else if(style){
   const sample=document.createElement('span'),css=style.style?.css||style.css||{};
   const shape=role==='button'||role==='secondary'?'button':role==='text'||/^(?:heading|type)$/.test(role)?'text':role==='navigation'?'nav':'frame';
   sample.className='resource-style-sample';sample.dataset.resourceShape=shape;
   sample.textContent={button:'按钮',text:'Aa',nav:'•••',frame:''}[shape];
   for(const property of ['background','border','background-color','background-image','border-width','border-style','border-color','border-radius','box-shadow','color','font-family','font-weight']){const value=css[property];if(value&&!/(?:url|image-set|var)\s*\(/i.test(value))sample.style.setProperty(property,value);}
   preview.append(sample);
  }else if(element?.vector){
   const image=document.createElement('img');
   image.alt='';image.loading='lazy';
   image.src='data:image/svg+xml,'+encodeURIComponent(vectorSVG({id:'preview',vector:element.vector}));
   preview.append(image);
  }else if(layout){
   const masters=layout.regionIds.map(id=>getProject().components?.find(c=>c.id===id)).filter(Boolean);
   const regions=document.createElement('span');regions.className='resource-layout-preview';
   const appendRegion=master=>{const data=snapshotThumbnail(master.template.element,master.template.css,files,classStyles);if(!data)return;const img=document.createElement('img');img.alt='';img.loading='lazy';img.src=data;regions.append(img);};
   for(const master of masters.filter(m=>m.template.element.snapshot?.tag!=='footer'))appendRegion(master);
   const content=document.createElement('span');content.className='resource-layout-content';content.textContent='正文';regions.append(content);
   for(const master of masters.filter(m=>m.template.element.snapshot?.tag==='footer'))appendRegion(master);preview.append(regions);
  }else if(element?.kind==='text'){
   preview.textContent=element.text?.trim().slice(0,12)||'Aa';
  }else preview.innerHTML=icon(component?'smart':'file',20);
  return preview;
 }
 function card(row,button,item,classStyles={}){
  const caption=document.createElement('span');
  caption.className='resource-name';caption.textContent=item.name;caption.title=item.name;
  button.title=[item.name,button.title].filter(Boolean).join(' · ');
  button.className='resource-card';
  const personal=item.pack,master=item.artwork|| (item.template?item:personal?.components?.[0]);
  button.replaceChildren(thumbnail(master,item.rule||item.style||personal?.styles?.[0],item.asset,personal?.files||getProject().files,item.regionIds?item:null,item.role,personal?.siteStyles||classStyles),caption);
  if(item.artwork&&item.role){
   button.querySelector('.resource-thumbnail').dataset.resourceShape=item.role;
  }
  const selectionKey=item.kind+':'+item.id;
  button.dataset.resourceKey=selectionKey;
  button.dataset.resourceKind=item.kind;button.resourceItem=item;
  button.setAttribute('aria-pressed',String(chosen.has(selectionKey)));
  if(chosen.has(selectionKey))chosen.set(selectionKey,item);
  const canEdit=['look','component','layout'].includes(item.kind);
  button.onclick=event=>{
   if(event.detail>1)return; // A double click must never trigger Apply.
   if(event.shiftKey||event.ctrlKey||event.metaKey){if(chosen.has(selectionKey))chosen.delete(selectionKey);else chosen.set(selectionKey,item);}
   else{chosen.clear();chosen.set(selectionKey,item);}
   displaySelection();
  };
  if(canEdit){
   button.title+='；双击或 Enter 编辑'+(item.kind==='look'&&!item.artwork?'源规则':'原版');
   button.ondblclick=event=>{event.preventDefault();editOriginal(item);};
   button.openOriginal=()=>editOriginal(item);
   if(item.kind!=='look'||item.artwork)button.dataset.resourceOriginal='';
  }
  const key=scope.value+':'+item.id;
  const favorite=document.createElement('button');
  favorite.type='button';favorite.className='resource-favorite';favorite.innerHTML=icon('star',14);
  const update=()=>{const active=favorites.has(key);favorite.setAttribute('aria-pressed',String(active));favorite.setAttribute('aria-label',(active?'取消收藏 ':'收藏 ')+item.name);};
  update();
  favorite.onclick=()=>{
   if(favorites.has(key))favorites.delete(key);else favorites.add(key);
   try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]));}catch{}
   update();refreshResources();
  };
  row.append(button,favorite);
  button.addEventListener('contextmenu',event=>{
   if(!groups.length)return;
   event.preventDefault();
   const name=prompt('输入分组名称。留空将资源移出所有分组。',groups.find(item=>item.keys.includes(key))?.name||'');
   if(name===null)return;
   const target=groups.find(item=>item.name===name.trim());
   if(name.trim()&&!target)return;
   for(const item of groups)item.keys=item.keys.filter(member=>member!==key);
   if(target)target.keys.push(key);
   persistGroups();
  });
 }
 let resourceSignature;
 function refreshResources(){
  const project=getProject();
  const query=search.value.trim().toLocaleLowerCase();
  const group=groups.find(item=>item.name===groupSelect.value);
  const matches=item=>{
   const key=scope.value+':'+item.id;
   return item.name.toLocaleLowerCase().includes(query)&&(!group||group.keys.includes(key))&&
    (onlyFavorites.getAttribute('aria-pressed')!=='true'||favorites.has(key));
  };
  if(scope.value==='personal'){
   resourceSignature=null;
   let items;
   try{
    const saved=localStorage.getItem(m5MyLibraryKey);
    items=saved?normalizeMyLibrary(JSON.parse(saved)).items.filter(item=>matches(item)&&(type==='all'||type==='component'&&item.category==='组件'||type==='style'&&item.category==='样式')):[];
   }catch{
    summaryText='个人资源库暂时无法读取。';displaySelection();
    components.replaceChildren();return;
   }
   summaryText=items.length?items.length+' 项个人资源':query?'没有匹配的个人资源':'个人资源库为空';
   components.replaceChildren(...items.map(item=>{
    const row=document.createElement('li'),button=document.createElement('button');
    button.type='button';button.title='在个人资源库中打开';
    button.onclick=()=>openResources(null,item.name);
    card(row,button,{...item,kind:'personal'});return row;
   }));
   displaySelection();return;
  }
  const independent=type==='structure';
  const entries=['all','component','structure'].includes(type)?(project.components||[]).filter(item=>!item.lookClass&&matches(item)&&(!independent||item.template.element.kind==='snapshot')):[];
  const layouts=['all','layout'].includes(type)?(project.publicLayouts||[]).filter(matches):[];
  const roles=new Map(Object.entries(siteStyleDefaults(project)).map(([role,id])=>[id,role]));
  const managed=siteStyleRules(project),rules=styleCatalog(project).filter(rule=>namedSiteStyle(rule)&&!rule.conditions.length);
  const liveLooks=new Map(rules.map(rule=>['look:'+rule.id,rule.selector]));
  const looks=['all','style'].includes(type)?rules.map(rule=>{
   const name=namedSiteStyle(rule),artwork=project.components?.find(master=>'.'+master.lookClass===rule.selector);
   const role=roles.get(rule.selector.slice(1))|| (artwork?.template.element.snapshot?.tag==='button'||/按钮|button/i.test(name)?'button':/正文|文字|标题|text|font/i.test(name)?'text':artwork?.template.element.snapshot?.tag==='nav'?'navigation':'frame');
   return {id:rule.id,name,rule,kind:'look',artwork,role,shareable:!rule.selector.includes('::')&&(!!artwork||Object.hasOwn(managed,rule.selector.slice(1)))};
  }).filter(matches):[];
  const projectStyles=['all','style'].includes(type)?(project.componentStyles||[]).filter(matches).map(item=>({...item,kind:'project-style',style:item.style,role:Object.keys(item.style.css||{}).some(key=>key.startsWith('font-'))?'text':'frame'})):[];
  const assets=['all','asset'].includes(type)?project.files.filter(file=>/\.(?:png|jpe?g|gif|webp|avif)$/i.test(file.path)).map(asset=>({id:'asset:'+asset.path,name:asset.path,asset,kind:'asset'})).filter(matches):[];
  const valid=new Set([...(project.components||[]).map(m=>'component:'+m.id),...(project.publicLayouts||[]).map(m=>'layout:'+m.id),
   ...(project.componentStyles||[]).map(m=>'project-style:'+m.id),...project.files.map(f=>'asset:asset:'+f.path)]);
  for(const [key,item] of chosen)if(item.kind==='look'?liveLooks.get(key)!==item.rule.selector:!valid.has(key))chosen.delete(key);
  const signature=type+':'+JSON.stringify(managed)+JSON.stringify([entries,layouts,looks,projectStyles,assets].map(items=>items.map(resourceContentSignature)))+
   JSON.stringify([...looks.map(e=>e.artwork),...layouts.flatMap(layout=>layout.regionIds.map(id=>project.components?.find(c=>c.id===id)))].filter(Boolean).map(resourceContentSignature));
  if(signature===resourceSignature){displaySelection();return;}
  resourceSignature=signature;
  summaryText=independent?(entries.length?entries.length+' 个结构模板 · 拖入生成独立副本':'暂无结构模板。可从容器捕获可复用结构。'):entries.length||layouts.length||looks.length||assets.length||projectStyles.length?[
   (looks.length+projectStyles.length)+' 个外观',entries.length+' 个组件',layouts.length+' 个版式',assets.length+' 张图片'].join(' · '):query?'没有匹配的资源':'项目中还没有已保存的资源';
  components.replaceChildren(...assets.map(item=>{const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.title='图片素材 · 选中后插入，或拖入画布';button.draggable=true;button.dataset.assetDrag=item.asset.path;card(row,button,item);return row;}),
   ...[...looks,...projectStyles].map(item=>{const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.title=item.kind==='look'?'外观 · 选中后应用，或拖入画布选择目标':'独立外观副本 · 选中后应用';button.draggable=item.kind==='look'&&!item.rule.selector.includes('::');if(button.draggable)button.dataset.styleDrag=item.id;card(row,button,item,managed);return row;}),
   ...layouts.map(layout=>{const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.draggable=true;button.dataset.publicLayoutDrag=layout.id;button.title='公共版式 · 拖入页面画布';card(row,button,{...layout,kind:'layout'},managed);return row;}),
   ...entries.map(component=>{const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.draggable=true;
    button.dataset.componentDrag=component.id;if(independent)button.dataset.componentPlacement='copy';
    button.title=independent?'结构模板 · 拖入生成独立副本':'共享组件 · 拖入画布放置关联实例';card(row,button,{...component,kind:'component',independent},managed);return row;}));
  displaySelection();
 }
 // These are the original live view elements, registered as independent windows.
 for(const [key,panel]of Object.entries({pages,resources,styles,layers,paths})){
  panel.id='left-panel-'+key;panel.hidden=false;
 }
 const masterHint=document.createElement('p');masterHint.className='page-panel-master-hint';masterHint.textContent='正在编辑资源母版。返回项目后管理网页。';pages.append(masterHint);
 workspace.registerPanels([
  {id:'pages',title:'页面',element:pages,side:'left',group:'left-upper',legacyTab:true},
  {id:'resources',title:'资源',element:resources,side:'left',group:'left-upper',legacyTab:true,onVisibility:visible=>{if(visible)refreshResources();}},
  {id:'styles',title:'样式',element:styles,side:'left',group:'left-upper',legacyTab:true,onVisibility:visible=>{if(visible)onShowStyles();},onDeactivate:onLeaveStyles},
  {id:'paths',title:'路径',element:paths,side:'left',group:'left-lower',legacyTab:true,onVisibility:visible=>{if(visible)onPathPanel(paths);}}
 ]);
 const workbench=files.closest('#source-workbench');
 const compactKeys=event=>{
  const button=event.target.closest('button');if(!button||!resources.contains(button)||!['Enter',' '].includes(event.key)||event.isComposing||!button.closest('.resource-action-bar,.resource-card,.resource-visible-tools'))return;
  event.stopImmediatePropagation();
  if(!button.classList.contains('resource-card'))return; // Keep the native button action with no canvas shortcut.
  event.preventDefault();if(event.repeat)return;
  if(event.key==='Enter'&&button.openOriginal&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey)button.openOriginal();
  else button.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:event.ctrlKey,metaKey:event.metaKey,shiftKey:event.shiftKey}));
 };
 window.addEventListener('keydown',compactKeys,true);
 const toggleBrowser=event=>{event.preventDefault();workspace.toggleResources();if(workspace.isOpen('resources'))search.focus({preventScroll:true});};
 workbench?.addEventListener('webcraft:toggle-resources',toggleBrowser);
 return {showStyles:()=>workspace.show('styles'),showLayers:()=>workspace.show('layers'),refresh(){
  if(workspace.isOpen('resources'))refreshResources();
  if(workspace.isOpen('paths'))onPathPanel(paths);
 },destroy(){window.removeEventListener('keydown',compactKeys,true);workbench?.removeEventListener('webcraft:toggle-resources',toggleBrowser);}};
}
