import {icon} from './icons.js';
import {vectorSVG} from './drawing.js';
import {m5MyLibraryKey,normalizeMyLibrary} from './m5-resource-pack.js';

function tabSet(label, items, select) {
 const list=document.createElement('div');
 list.className='source-mode-tabs';
 list.setAttribute('role','tablist');
 list.setAttribute('aria-label',label);
 for(const [key,text] of items){
  const button=document.createElement('button');
  button.type='button';
  button.id='left-tab-'+key;
  button.dataset.sourceMode=key;
  button.setAttribute('role','tab');
  button.setAttribute('aria-controls','left-panel-'+key);
  button.textContent=text;
  button.onclick=()=>select(key);
  list.append(button);
 }
 list.onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const buttons=[...list.children].filter(button=>button.getClientRects().length);
  const index=buttons.indexOf(event.target);
  if(index<0)return;
  event.preventDefault();
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
   (index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
  buttons[next].click();
  buttons[next].focus();
 };
 return {element:list,select:key=>{
  for(const button of list.children){
   const active=button.dataset.sourceMode===key;
   button.setAttribute('aria-selected',String(active));
   button.tabIndex=active?0:-1;
  }
 }};
}

export function mountLeftDock({files,layers,styles,onShowStyles,onLeaveStyles,getProject,openResources,onPathPanel}){
 const upper=document.createElement('section'),lower=document.createElement('section');
 upper.className='left-dock-upper';
 lower.className='left-dock-lower';
 const pages=document.createElement('div'),resources=document.createElement('div'),paths=document.createElement('div');
 paths.className='left-paths';
 resources.className='left-resources';
 const open=document.createElement('button');
 open.type='button';
 open.textContent='打开组件与资源';
 open.onclick=()=>openResources();
 const search=document.createElement('input');
 search.type='search';search.placeholder='搜索组件与版式';search.setAttribute('aria-label',search.placeholder);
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
 const groupSelect=document.createElement('select'),newGroup=document.createElement('button');
 groupSelect.setAttribute('aria-label','资源分组');
 newGroup.type='button';newGroup.textContent='新建分组';
 function renderGroups(){
  const previous=groupSelect.value;
  groupSelect.replaceChildren(new Option('全部分组',''),...groups.map(group=>new Option(group.name)));
  if(groups.some(group=>group.name===previous))groupSelect.value=previous;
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
  renderGroups();groupSelect.value='';persistGroups();
 };
 groupSelect.onchange=()=>{resourceSignature=null;refreshResources();};
 renderGroups();groupControls.append(groupSelect,newGroup);
 let type='all';
 for(const [key,label] of [['all','全部'],['component','组件'],['layout','公共版式']]){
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
 function thumbnail(component){
  const preview=document.createElement('span');
  preview.className='resource-thumbnail';preview.setAttribute('aria-hidden','true');
  const element=component?.template.element;
  if(element?.vector){
   const image=document.createElement('img');
   image.alt='';image.loading='lazy';
   image.src='data:image/svg+xml,'+encodeURIComponent(vectorSVG({id:'preview',vector:element.vector}));
   preview.append(image);
  }else if(element?.kind==='text'){
   preview.textContent=element.text?.trim().slice(0,12)||'Aa';
  }else preview.innerHTML=icon(component?'smart':'file',20);
  return preview;
 }
 function card(row,button,item){
  const caption=document.createElement('span');
  caption.textContent=item.name;
  button.className='resource-card';
  button.replaceChildren(thumbnail(item.template?item:null),caption);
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
    items=saved?normalizeMyLibrary(JSON.parse(saved)).items.filter(matches):[];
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
  const entries=type==='layout'?[]:(project.components||[]).filter(matches);
  const layouts=type==='component'?[]:(project.publicLayouts||[]).filter(matches);
  const signature=JSON.stringify([entries,layouts].map(items=>items.map(({id,name})=>[id,name])));
  if(signature===resourceSignature)return;
  resourceSignature=signature;
  resourceSummary.textContent=entries.length||layouts.length?[entries.length+' 个组件',layouts.length+' 个版式'].join(' · '):query?'没有匹配的资源':'项目中还没有组件或版式';
  components.replaceChildren(...layouts.map(layout=>{
   const row=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.textContent=layout.name;button.draggable=true;
   button.dataset.publicLayoutDrag=layout.id;
   button.title='公共版式 · 拖入页面画布';
   button.onclick=()=>openResources();card(row,button,layout);return row;
  }),...entries.map(component=>{
   const row=document.createElement('li'),button=document.createElement('button');
   button.type='button';button.textContent=component.name;button.draggable=true;
   button.dataset.componentDrag=component.id;button.title='共享组件 · 拖入画布放置实例';
   button.onclick=()=>openResources(component.id);card(row,button,component);return row;
  }));
 }
 const top={pages,resources,styles},bottom={layers,paths};
 for(const [key,panel] of Object.entries({...top,...bottom})){
  panel.id='left-panel-'+key;
  panel.setAttribute('role','tabpanel');
  panel.setAttribute('aria-labelledby','left-tab-'+key);
 }
 let upperMode='pages';
 function selectUpper(key){
  if(upperMode==='styles'&&key!=='styles')onLeaveStyles();
  upperMode=key;
  for(const [name,panel] of Object.entries(top))panel.hidden=name!==key;
  upperTabs.select(key);
  if(key==='styles')onShowStyles();
  if(key==='resources')refreshResources();
 }
 function selectLower(key){
  for(const [name,panel] of Object.entries(bottom))panel.hidden=name!==key;
  lowerTabs.select(key);
  if(key==='paths')onPathPanel(paths);
 }
 const upperTabs=tabSet('页面与资源',[['pages','页面'],['resources','资源'],['styles','样式']],selectUpper);
 upperTabs.element.querySelector('[data-source-mode=styles]').classList.add('css-board-entry');
 const lowerTabs=tabSet('图层与路径',[['layers','图层'],['paths','路径']],selectLower);
 const separator=document.createElement('div');
 separator.className='left-dock-separator';
 separator.setAttribute('role','separator');
 separator.setAttribute('aria-label','调整上方与下方的面板高度');
 separator.setAttribute('aria-orientation','horizontal');
 upper.id='left-dock-upper';
 separator.setAttribute('aria-controls',upper.id);
 separator.tabIndex=0;
 const key='homepage-workspace:imported-036:left-split';
 let fraction=.35;
 try{const saved=localStorage.getItem(key);if(saved&&Number.isFinite(Number(saved)))fraction=Number(saved);}catch{}
 function size(next,save=false){
  fraction=Math.min(.7,Math.max(.22,next));
  upper.style.flexBasis=(fraction*100)+'%';
  separator.setAttribute('aria-valuemin','22');
  separator.setAttribute('aria-valuemax','70');
  separator.setAttribute('aria-valuenow',String(Math.round(fraction*100)));
  if(save)try{localStorage.setItem(key,String(fraction));}catch{}
 }
 let drag=null;
 separator.onpointerdown=event=>{
  if(event.button!==0||drag)return;
  drag={id:event.pointerId,y:event.clientY,fraction,height:files.clientHeight};
  separator.setPointerCapture(event.pointerId);
  event.preventDefault();
  separator.focus({preventScroll:true});
 };
 separator.onpointermove=event=>{
  if(drag?.id===event.pointerId&&drag.height)size(drag.fraction+(event.clientY-drag.y)/drag.height);
 };
 separator.onpointerup=event=>{if(drag?.id===event.pointerId){drag=null;size(fraction,true);}};
 separator.onlostpointercapture=()=>{if(drag){size(drag.fraction);drag=null;}};
 separator.onkeydown=event=>{
  const value={ArrowUp:fraction-.04,ArrowDown:fraction+.04,Home:.22,End:.7}[event.key];
  if(value===undefined)return;
  event.preventDefault();size(value,true);
 };
 upper.append(upperTabs.element,pages,resources,styles);
 lower.append(lowerTabs.element,layers,paths);
 files.append(upper,separator,lower);
 selectUpper('pages');selectLower('layers');size(fraction);
 return {showStyles:()=>selectUpper('styles'),showLayers:()=>selectLower('layers'),refresh(){
  if(upperMode==='resources')refreshResources();
  if(!paths.hidden)onPathPanel(paths);
 },destroy(){upper.remove();separator.remove();lower.remove();while(layers.firstChild)files.append(layers.firstChild);}};
}
