import {icon} from './icons.js';
import {rasterAssetURL} from './ux-control-model.js';
import {snapshotThumbnail,resourceContentSignature} from './resource-thumbnail.js';
import {styleCatalog} from './css-source.js';
import {namedSiteStyle} from './site-style-defaults.js';
import {vectorSVG} from './drawing.js';
import {m5MyLibraryKey,normalizeMyLibrary} from './m5-resource-pack.js';

export function mountLeftDock({files,layers,styles,onShowStyles,onLeaveStyles,getProject,openResources,openResourceOriginal,onPathPanel,applyNamedStyle,insertAsset,workspace}){
 const pages=document.createElement('div'),resources=document.createElement('div'),paths=document.createElement('div');
 paths.className='left-paths';
 resources.className='left-resources';
 const open=document.createElement('button');
 open.type='button';
 open.textContent='打开组件与资源';
 open.onclick=()=>openResources();
 const search=document.createElement('input');
 search.type='search';search.placeholder='搜索资源';search.setAttribute('aria-label',search.placeholder);
 search.oninput=()=>refreshResources();
 const resourceSummary=document.createElement('p');
 resourceSummary.setAttribute('role','status');
 const components=document.createElement('ul');
 const filters=document.createElement('div');
 filters.className='resource-type-tabs';
 filters.setAttribute('role','group');
 filters.setAttribute('aria-label','资源类型');
 const toolbar=document.createElement('div');
 toolbar.className='resource-browse-controls';
 toolbar.innerHTML='<select aria-label="资源库"><option value="project">当前项目</option><option value="personal">个人库</option></select><button type="button" aria-label="列表视图" aria-pressed="false">列表</button><input type="range" min="36" max="96" value="44" aria-label="缩略图大小">';
 const scope=toolbar.querySelector('select'),view=toolbar.querySelector('button'),thumbnailSize=toolbar.querySelector('input');
 scope.onchange=()=>{filters.hidden=scope.value==='personal';refreshResources();};
 view.onclick=()=>{
  const list=components.classList.toggle('resource-list-view');
  view.setAttribute('aria-pressed',String(list));thumbnailSize.disabled=list;
 };
 thumbnailSize.oninput=()=>components.style.setProperty('--thumbnail-size',thumbnailSize.value+'px');
 const favoriteKey='webcraft:resource-favorites:'+getProject().id;
 let favorites=new Set();
 try{favorites=new Set(JSON.parse(localStorage.getItem(favoriteKey)||'[]'));}catch{}
 const onlyFavorites=document.createElement('button');
 onlyFavorites.type='button';onlyFavorites.textContent='收藏';
 onlyFavorites.setAttribute('aria-pressed','false');
 onlyFavorites.onclick=()=>{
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
 groupSelect.onchange=()=>{renameGroup.disabled=deleteGroup.disabled=!groupSelect.value;resourceSignature=null;refreshResources();};
 renameGroup.onclick=()=>{const group=groups.find(g=>g.name===groupSelect.value);if(!group)return;const name=prompt('新的分组名称',group.name)?.trim().slice(0,48);if(!name||name===group.name)return;if(groups.some(g=>g.name===name)){alert('分组名称已存在');return;}group.name=name;renderGroups();groupSelect.value=name;renameGroup.disabled=deleteGroup.disabled=false;persistGroups();};
 deleteGroup.onclick=()=>{const name=groupSelect.value;if(!name||!confirm('移除分组“'+name+'”？资源本身不会删除。'))return;groups=groups.filter(g=>g.name!==name);renderGroups();persistGroups();};
 renderGroups();groupControls.append(groupSelect,newGroup,renameGroup,deleteGroup);
 let type='all';
 for(const [key,label] of [['all','全部'],['style','外观'],['component','智能对象'],['structure','结构模板'],['layout','公共版式'],['asset','图片素材']]){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;
  button.setAttribute('aria-pressed',String(type===key));
  button.onclick=()=>{
   type=key;
   for(const item of filters.children)item.setAttribute('aria-pressed',String(item===button));
   refreshResources();
  };
  filters.append(button);
 }
 resources.append(toolbar,search,filters,groupControls,resourceSummary,components,open);
 function thumbnail(component,style=null,asset=null,files=getProject().files,layout=null){
  const preview=document.createElement('span');
  preview.className='resource-thumbnail';preview.setAttribute('aria-hidden','true');
  const element=component?.template.element;
  const imageURL=asset?rasterAssetURL(asset):element?.kind==='image'?rasterAssetURL(files.find(file=>file.path===element.src)):snapshotThumbnail(element,component?.template.css,files);
  if(imageURL){const image=document.createElement('img');image.alt='';image.loading='lazy';image.src=imageURL;preview.append(image);}
  else if(style){
   preview.textContent='Aa';
   for(const property of ['background-color','background-image','border-width','border-style','border-color','border-radius','box-shadow','color','font-family','font-weight']){const value=style.css?.[property];if(value&&!/(?:url|image-set|var)\s*\(/i.test(value))preview.style.setProperty(property,value);}
  }else if(element?.vector){
   const image=document.createElement('img');
   image.alt='';image.loading='lazy';
   image.src='data:image/svg+xml,'+encodeURIComponent(vectorSVG({id:'preview',vector:element.vector}));
   preview.append(image);
  }else if(layout){
   const masters=layout.regionIds.map(id=>getProject().components?.find(c=>c.id===id)).filter(Boolean);
   const regions=document.createElement('span');regions.className='resource-layout-preview';
   const appendRegion=master=>{const data=snapshotThumbnail(master.template.element,master.template.css,files);if(!data)return;const img=document.createElement('img');img.alt='';img.loading='lazy';img.src=data;regions.append(img);};
   for(const master of masters.filter(m=>m.template.element.snapshot?.tag!=='footer'))appendRegion(master);
   const content=document.createElement('span');content.className='resource-layout-content';content.textContent='正文';regions.append(content);
   for(const master of masters.filter(m=>m.template.element.snapshot?.tag==='footer'))appendRegion(master);preview.append(regions);
  }else if(element?.kind==='text'){
   preview.textContent=element.text?.trim().slice(0,12)||'Aa';
  }else preview.innerHTML=icon(component?'smart':'file',20);
  return preview;
 }
 function card(row,button,item){
  const caption=document.createElement('span');
  caption.className='resource-name';caption.textContent=item.name;caption.title=item.name;
  button.title=[item.name,button.title].filter(Boolean).join(' · ');
  button.className='resource-card';
  const personal=item.pack,master=item.template?item:personal?.components?.[0];
  button.replaceChildren(thumbnail(master,item.rule||personal?.styles?.[0],item.asset,personal?.files||getProject().files,item.regionIds?item:null),caption);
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
    resourceSummary.textContent='个人资源库暂时无法读取。';
    components.replaceChildren();return;
   }
   resourceSummary.textContent=items.length?items.length+' 项个人资源':query?'没有匹配的个人资源':'个人资源库为空';
   components.replaceChildren(...items.map(item=>{
    const row=document.createElement('li'),button=document.createElement('button');
    button.type='button';button.title='在个人资源库中打开';
    button.onclick=()=>openResources(null,item.name);
    card(row,button,item);return row;
   }));
   return;
  }
  const independent=type==='structure';
 const entries=['all','component','structure'].includes(type)?(project.components||[]).filter(item=>matches(item)&&(!independent||item.template.element.kind==='snapshot')):[];
  const layouts=['all','layout'].includes(type)?(project.publicLayouts||[]).filter(matches):[];
  const looks=['all','style'].includes(type)?styleCatalog(project).filter(rule=>namedSiteStyle(rule)&&!rule.conditions.length).map(rule=>({id:rule.id,name:namedSiteStyle(rule),rule})).filter(matches):[];
  const assets=['all','asset'].includes(type)?project.files.filter(file=>/\.(?:png|jpe?g|gif|webp|avif)$/i.test(file.path)).map(asset=>({id:'asset:'+asset.path,name:asset.path,asset})).filter(matches):[];
  // Avoid serializing complete base64 project payloads on each selection update.
  const signature=type+':'+JSON.stringify([entries,layouts,looks,assets].map(items=>items.map(resourceContentSignature)))+JSON.stringify(layouts.flatMap(layout=>layout.regionIds.map(id=>project.components?.find(c=>c.id===id))).filter(Boolean).map(resourceContentSignature));
  if(signature===resourceSignature)return;
  resourceSignature=signature;
  resourceSummary.textContent=independent?(entries.length?entries.length+' 个结构模板 · 拖入生成独立副本':'暂无结构模板。可从容器捕获可复用结构。'):entries.length||layouts.length||looks.length||assets.length?[looks.length+' 个外观',entries.length+' 个组件',layouts.length+' 个版式',assets.length+' 张图片'].join(' · '):query?'没有匹配的资源':'项目中还没有已保存的资源';
  function originalCard(button,id,layout){
   const label=button.textContent;
   if(!openResourceOriginal)return;
   button.setAttribute('aria-pressed','false');
   button.onclick=event=>{
    if(!event.detail){openResourceOriginal(id,layout);return;}
    for(const card of components.querySelectorAll('[data-resource-original]'))card.setAttribute('aria-pressed',String(card===button));
   };
   button.ondblclick=event=>{event.preventDefault();openResourceOriginal(id,layout);};
   button.dataset.resourceOriginal='';
   button.title+='；双击或 Enter 编辑原版';
   button.setAttribute('aria-label',label+' · 双击或 Enter 编辑原版');
  }
  components.replaceChildren(...assets.map(item=>{const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.title='图片素材 · 单击置入或拖入画布';button.draggable=true;button.dataset.assetDrag=item.asset.path;button.onclick=()=>insertAsset?.(item.asset.path);card(row,button,item);return row;}),...looks.map(item=>{const row=document.createElement('li'),button=document.createElement('button');button.type='button';button.title='外观 · 单击应用到选择对象，拖入画布选择目标';button.draggable=!item.rule.selector.includes('::');if(button.draggable)button.dataset.styleDrag=item.id;button.onclick=()=>applyNamedStyle?.(item.id);card(row,button,item);return row;}),...layouts.map(layout=>{
   const row=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.textContent=layout.name;button.draggable=true;
   button.dataset.publicLayoutDrag=layout.id;
   button.title='公共版式 · 拖入页面画布';
   button.onclick=()=>openResources();originalCard(button,layout.id,true);card(row,button,layout);return row;
  }),...entries.map(component=>{
   const row=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.textContent=component.name;button.draggable=true;
   button.dataset.componentDrag=component.id;
   if(independent)button.dataset.componentPlacement='copy';
   button.title=independent?'结构模板 · 拖入生成独立副本，不会跟随母版':'共享组件 · 拖入画布放置关联实例';
   button.onclick=()=>openResources(component.id);originalCard(button,component.id,false);card(row,button,component);return row;
  }));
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
 const toggleBrowser=event=>{event.preventDefault();workspace.toggleResources();if(workspace.isOpen('resources'))search.focus({preventScroll:true});};
 workbench?.addEventListener('webcraft:toggle-resources',toggleBrowser);
 return {showStyles:()=>workspace.show('styles'),showLayers:()=>workspace.show('layers'),refresh(){
  if(workspace.isOpen('resources'))refreshResources();
  if(workspace.isOpen('paths'))onPathPanel(paths);
 },destroy(){workbench?.removeEventListener('webcraft:toggle-resources',toggleBrowser);}};
}
