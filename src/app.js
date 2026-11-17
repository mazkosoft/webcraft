import {registry,createNode,newProject,newPage,History,clone,uid,validateProject,safeHref,cleanStyle,remapPageLinks} from './model.js';
import {esc,landscapeUrl} from './render.js';
import {loadActive,saveProject,listProjects,deleteProject,loadProjectHistory} from './storage.js';
import {exportZip,download,previewHTML} from './export.js';
import {icon} from './icons.js';
import {shortcutAction} from './shortcuts.js';
import {createWorkspace} from './workspace-layout.js';
import {installScrub} from './scrub.js';
import {renderCanvas,bindCanvas} from './canvas.js';
import {importHTMLFolder} from './html-import.js';
import {bindStudio,studioInspector,studioOverlay,layerThumbnail} from './studio.js';
import {bindSourceEditor} from './source-ui.js';
import {designSession} from './design-session.js';
import {runtimeVersion} from './version.js';
import {childrenOf,sceneOrder,worldPose,rootIds,descendants,selectionBounds,groupNodes,ungroupNodes,reparentNode,transformSelection,copyNodes,pasteNodes,removeNodes} from './scene.js';

const $=s=>document.querySelector(s);
const button=(action,label,ico,cls='')=>`<button data-action="${action}" class="${cls}" title="${label}" aria-label="${label}">${ico?icon(ico):''}<span>${label}</span></button>`;
const field=(label,key,value,type='text',extra='')=>`<label class="field"><span>${label}</span><input data-prop="${key}" aria-label="${label}" type="${type}" value="${esc(value)}" maxlength="200" ${extra}></label>`;
let timer,toastTimer,saveSeq=0,dirty=false,folderWidth=960,folderBusy=false;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);}
const c={project:newProject(),selected:[],collapsed:new Set(),zoom:.72,grid:false,snap:true,tool:'cursor',tab:'elements',query:'',replaceImage:null,
 page(){return this.project.pages.find(p=>p.id===this.project.activePageId)||this.project.pages[0];},
 commit(){if(this.paramAdjust){renderCanvas(this);return;}if(this.transformSession){this.renderSelection();return;}this.project.updatedAt=Date.now();this.history.push(this.project);dirty=true;this.renderSelection();scheduleSave();},
 add(type,values={}){if(this.page().nodes.length>=500){toast('每个页面最多 500 个组件');return;}const n=createNode(type,{x:80+(this.page().nodes.length%8)*16,y:80+(this.page().nodes.length%8)*16,...values});this.page().nodes.push(n);this.selected=[n.id];this.commit();},
 renderSelection(){renderCanvas(this);renderProperties();studioInspector(this);renderLayers();renderChrome();const node=this.selected.length===1?this.page().nodes.find(n=>n.id===this.selected[0]):null;designSession.publish({engine:'freeform',documentId:this.project.id,page:this.page().id,keys:this.selected,name:node?.name||node?.text?.slice(0,60)||undefined,path:[this.page().name,node?.name||node?.type].filter(Boolean),editable:!!this.selected.length&&!node?.locked,width:this.page().width});},
 async upload(files,pos){
  try{
   const accepted=[];
   for(const file of Array.from(files)){
    if(!['image/png','image/jpeg','image/gif','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('仅支持 PNG/JPG/GIF/WebP，单个文件最多 10 MB。');
    if(this.project.assets.length+accepted.length>=100)throw new Error('每个项目最多 100 个素材。');
    const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(file);});
    const image=new Image();image.src=data;await image.decode();accepted.push({id:uid(),name:file.name,type:file.type,data,width:image.naturalWidth,height:image.naturalHeight,size:file.size});
   }
   if(JSON.stringify(this.project).length+accepted.reduce((sum,a)=>sum+a.data.length,0)>60e6)throw new Error('项目素材总大小超过 60 MB，请减少图片。');
   this.project.assets.push(...accepted);
   accepted.forEach((asset,i)=>{const target=i===0&&this.replaceImage?this.page().nodes.find(n=>n.id===this.replaceImage):null;if(target){target.assetId=asset.id;target.text=asset.name;}else if(pos){const n=createNode('image',{x:pos.x+i*20,y:pos.y+i*20,w:320,h:Math.max(30,Math.round(320*asset.height/asset.width)),assetId:asset.id,text:asset.name});this.page().nodes.push(n);this.selected=[n.id];}});
   this.replaceImage=null;this.commit();renderLeft();toast(`已导入 ${accepted.length} 个素材`);
  }catch(error){this.replaceImage=null;toast(error.message);}
 }
};
c.history=new History(c.project);

function shell(){
 $('#app').innerHTML=`<header class="topbar"><div class="brand">Homepage Studio</div><div class="header-divider"></div><button data-action="projects" class="project-menu">${icon('folder')}<span>我的项目</span></button><input id="project-name" aria-label="项目名称" value="${esc(c.project.name)}"><span class="save-status" id="save-status">本地项目</span><div class="header-spacer"></div>${button('undo','撤销','undo','icon-button')}${button('redo','重做','redo','icon-button')}<div class="header-divider"></div>${button('preview','预览','eye')}${button('save','保存','save')}${button('export','导出网站','download','primary')}</header>
 <div class="subbar"><div class="breadcrumb">工作台 <span>/</span> <strong id="page-crumb">首页</strong></div><div class="canvas-tools">${button('cursor','选择工具 V','cursor','icon-button active')}${button('hand','平移工具 H','hand','icon-button')}<i></i>${button('group','组合','layers','group-tool')}${button('ungroup','取消组合','box','group-tool')}<i></i><button data-action="device-desktop" class="device active" title="桌面预览" aria-label="桌面预览">${icon('desktop')}</button><button data-action="device-tablet" class="device" title="平板预览" aria-label="平板预览">${icon('tablet')}</button><button data-action="device-phone" class="device" title="手机预览" aria-label="手机预览">${icon('phone')}</button></div><div class="sub-actions">${button('help','快捷键','help')}<span>作品仅保存在此浏览器</span></div></div>
 <main class="workbench"><aside class="left-panel"><nav class="panel-tabs">${[['elements','组件','box'],['assets','素材','image'],['pages','页面','file']].map(([id,label,ico])=>`<button data-tab="${id}" title="${label}" class="${id===c.tab?'active':''}">${icon(ico)}<span>${label}</span></button>`).join('')}</nav><div id="left-content"></div><div class="left-footer">${icon('lock',13)} 本地优先 · 自由创作</div></aside>
 <section class="center-panel"><div class="canvas-title"><span><i></i> <b id="canvas-page-name">首页</b> <small id="canvas-size"></small></span><span>双击编辑文字 · 拖放添加组件</span></div><div class="ruler"><span>0</span><span>100</span><span>200</span><span>300</span><span>400</span><span>500</span><span>600</span><span>700</span><span>800</span><span>900</span></div><div id="workspace"><div id="stage-holder"><div id="stage"></div></div></div><div class="canvas-bottom"><div>${button('grid','网格','grid')}${button('snap','吸附','align','active')}<span id="coordinates">自由画布</span></div><div>${button('zoom-out','缩小','minus','icon-button')}<button data-action="fit" id="zoom-label">72%</button>${button('zoom-in','放大','plus','icon-button')}<button data-action="fit">适应画布</button></div></div></section>
 <aside class="right-panel"><div class="inspector-heading"><strong>设计属性</strong><span>DESIGN</span></div><div id="properties"></div><section class="layers-section"><div class="section-heading"><b>图层</b><span id="layer-count"></span></div><div class="layer-tools">${button('backward','下移一层','minus')}${button('forward','上移一层','plus')}${button('duplicate','复制','copy','icon-button')}${button('delete','删除','trash','icon-button')}</div><div id="layers"></div></section></aside></main><footer class="app-footer"><span><i></i> Homepage Studio <small>${runtimeVersion} · 网页设计</small></span><span id="footer-detail">一小块真正属于你的互联网。</span><button data-action="backup">下载项目备份</button></footer>`;
 bindCanvas(c);c.renderExtras=stage=>studioOverlay(c,stage);bindStudio(c,{toast,showModal,actions});
 const openSource=bindSourceEditor({saveCanvas:save,toast});actions['start-workbench']=()=>openSource.start();actions['start-workbench-home']=()=>openSource.showHome();actions['source-project']=()=>{$('#modal').close();return openSource();};actions['new-document']=()=>{$('#modal').close();return openSource.newDocument();};
 document.querySelector('[data-action="preview"]').insertAdjacentHTML('beforebegin',button('new-document','新建文档','plus')+button('source-project','导入网页','folder'));
 renderLeft();c.renderSelection();
}
function renderChrome(){
 const p=c.page();$('#project-name').value=c.project.name;$('#page-crumb').textContent=p.name;$('#canvas-page-name').textContent=p.name;$('#canvas-size').textContent=`${p.width} × ${p.height}`;$('#zoom-label').textContent=Math.round(c.zoom*100)+'%';$('#layer-count').textContent=p.nodes.length+' 个';$('#footer-detail').textContent=c.transformSession?'自由变换 · Enter 确认 / Esc 取消':c.selected.length?`已选择 ${c.selected.length} 个图层`:'自由画布 · 固定宽度展示';
 document.querySelectorAll('[data-action=undo]').forEach(el=>el.disabled=c.history.index===0);document.querySelectorAll('[data-action=redo]').forEach(el=>el.disabled=c.history.index===c.history.items.length-1);
 document.querySelector('[data-action=group]').disabled=selectedNodes().length<2;document.querySelector('[data-action=ungroup]').disabled=!selectedNodes().some(n=>n.type==='group');
 for(const a of ['grid','snap','cursor','hand'])document.querySelector(`[data-action=${a}]`)?.classList.toggle('active',a==='cursor'||a==='hand'?c.tool===a:c[a]);
}
function renderLeft(){
 document.querySelectorAll('[data-tab]').forEach(el=>el.classList.toggle('active',el.dataset.tab===c.tab));
 let html='';
 if(c.tab==='elements'){
  const groups=[['基础组件',['text','heading','image','container','button','divider']],['旧日互联网',['badge','marquee','clock','sticker']]];
  html=`<div class="panel-intro"><h2>添加元素</h2><p>拖入画布或使用左侧绘图工具。</p></div><label class="search-box">${icon('search',15)}<input id="element-search" placeholder="搜索组件…" aria-label="搜索组件" value="${esc(c.query)}"></label>`;
  html+=groups.map(([name,types])=>`<div class="group-label">${name}<span>${types.length}</span></div><div class="component-grid">${types.filter(t=>registry[t].label.includes(c.query)||t.includes(c.query.toLowerCase())).map(t=>`<button class="component-card" draggable="true" data-type="${t}"><div class="component-preview preview-${t}">${t==='badge'?'<b>88 × 31</b>':t==='heading'?'<b>Heading</b>':t==='text'?'<span>Aa</span>':icon(registry[t].icon,26)}</div><span>${registry[t].label}</span></button>`).join('')}</div>`).join('');
 }else if(c.tab==='assets'){
  html=`<div class="panel-intro"><h2>自己的素材箱</h2><p>图片将随项目保存在此浏览器。</p></div>${button('upload','上传图片 / GIF','upload','upload-button')}<p class="panel-note">支持批量上传。PNG、JPG、GIF、WebP，每张 ≤ 10 MB。拖入画布或双击添加。</p><div class="asset-list">${c.project.assets.map(a=>`<div class="asset-card" draggable="true" data-asset="${a.id}"><img src="${esc(a.data)}" alt="${esc(a.name)}"><div><b>${esc(a.name)}</b><small>${a.width} × ${a.height} · ${(a.size/1024).toFixed(0)} KB</small></div><button data-asset-rename="${a.id}" title="重命名素材">改名</button><button data-asset-delete="${a.id}" title="删除素材">${icon('trash',14)}</button></div>`).join('')||'<div class="empty-state">你的图片还没到场。<br>上传一张，或直接拖到画布。</div>'}</div><div class="group-label">原创基础素材</div><button data-type="image" class="builtin-asset" draggable="true"><img src="${landscapeUrl}" alt="原创 SVG 山景"><span>山间风景 · 原创插画</span></button>`;
 }else{
  html=`<div class="panel-intro"><h2>网站的每一页</h2><p>每个页面都会导出为独立 HTML。</p></div><div class="page-list">${c.project.pages.map(p=>`<button data-page="${p.id}" class="page-row ${p.id===c.page().id?'active':''}">${icon('file')}<span><b>${esc(p.name)}</b><small>${esc(p.path)}</small></span></button>`).join('')}</div>${button('add-page','添加页面','plus','upload-button')}<div class="page-settings"><div class="group-label">页面设置 / SEO</div>${field('页面名称','page.name',c.page().name)}${field('文件路径','page.path',c.page().path)}${field('页面标题','page.title',c.page().title)}${field('页面描述','page.description',c.page().description)}${button('delete-page','删除当前页面','trash')}</div>`;
 }
 $('#left-content').innerHTML=html;
}
function renderProperties(){
 const nodes=rootIds(c.page(),c.selected).map(id=>c.page().nodes.find(n=>n.id===id)),n=nodes[0];let html='';
 if(!n){html=`<div class="selection-title">${icon('file')}<div><b>页面画布</b><small>自由定位 / Freeform</small></div></div><div class="property-group"><h3>画布设置</h3><div class="two-fields">${field('页面宽度','page.width',c.page().width,'number','min="240" max="2400"')}${field('页面高度','page.height',c.page().height,'number','min="200" max="12000"')}</div>${field('画布背景','page.background',c.page().background,'color')}<label class="field"><span>手机适配策略</span><select data-prop="mobileStrategy"><option value="fixed" ${c.project.mobileStrategy==='fixed'?'selected':''}>固定宽度，横向滚动</option><option value="stack" ${c.project.mobileStrategy==='stack'?'selected':''}>垂直重排（按图层顺序）</option></select></label><p class="property-note">自由画布不会自动适配。垂直重排将取消移动端的重叠和旋转。</p></div><div class="select-hint">${icon('cursor',24)}<b>选择一个元素</b><p>在这里微调它的位置、文字与外观。</p></div>`;}
 else if(nodes.length>1){const b=selectionBounds(c.page(),c.selected);html=`<div class="selection-title">${icon('layers')}<div><b>已选择 ${nodes.length} 个图层</b><small>整体变换 / 等比缩放</small></div></div><div class="property-group"><h3>整体变换</h3><div class="two-fields">${field('X','x',Math.round(b.x),'number')}${field('Y','y',Math.round(b.y),'number')}${field('宽 W','w',Math.round(b.w),'number','min="1" max="5000"')}${field('高 H','h',Math.round(b.h),'number','min="1" max="12000"')}${field('旋转增量 °','rotation',0,'number','min="-360" max="360"')}</div><p class="property-note">宽高按比例联动。拖动旋转手柄可整体旋转。</p><div class="align-buttons">${button('align-left','左对齐','align')}${button('align-center','水平居中','box')}</div>${button('group','组合选中图层','layers','upload-button')}</div><div class="property-group"><h3>多选操作</h3><p class="property-note">Shift 点击增减选择。框选完整包含的图层；Ctrl / Command 点击可选择组合内部图层。</p>${button('duplicate','复制选中图层','copy')}${button('delete','删除选中图层','trash')}</div>`;}
 else{
  html=`<div class="selection-title">${icon(registry[n.type].icon)}<div><b>${nodes.length>1?`已选择 ${nodes.length} 个元素`:esc(n.name)}</b><small>${n.type.toUpperCase()} / ${n.locked?'已锁定':'自由定位'}</small></div><button data-action="deselect" aria-label="取消选择">${icon('close',14)}</button></div><div class="property-group"><h3>变换 <small>TRANSFORM</small></h3><div class="two-fields">${field('X','x',Math.round(n.x),'number')}${field('Y','y',Math.round(n.y),'number')}${field('宽 W','w',Math.round(n.w),'number','min="1" max="5000"')}${field('高 H','h',Math.round(n.h),'number','min="1" max="12000"')}${field('旋转 °','rotation',n.rotation,'number','min="-360" max="360"')}${field('透明度','opacity',n.opacity,'number','step="0.05" min="0" max="1"')}</div><div class="align-buttons">${button('align-left','左对齐','align')}${button('align-center','水平居中','box')}</div></div>`;
  const excluded=new Set([n.id,...descendants(c.page(),n.id)]),parents=sceneOrder(c.page()).filter(({node})=>!excluded.has(node.id)&&['container','group'].includes(node.type));
  html+=`<div class="property-group"><h3>层级关系</h3><label class="field"><span>父级容器</span><select data-prop="parentId" aria-label="父级容器"><option value="">页面根级</option>${parents.map(({node,depth})=>`<option value="${node.id}" ${node.id===n.parentId?'selected':''} ${worldPose(c.page(),node.id).locked?'disabled':''}>${'　'.repeat(depth)}${esc(node.name)}</option>`).join('')}</select></label><p class="property-note">${n.parentId?'X / Y 相对父级；更换父级保持画布中的位置。':'X / Y 相对页面。'}${worldPose(c.page(),n.id).locked?' 图层或父级已锁定。':''}</p>${n.type==='group'?`${button('ungroup','取消组合','box','upload-button')}<p class="property-note">组合整体等比缩放；Ctrl 点击或双击内部元素可编辑。</p>`:''}</div>`;
  if(n.type!=='container'&&n.type!=='divider'&&n.type!=='clock'&&n.type!=='group'&&n.type!=='vector')html+=`<div class="property-group"><h3>${n.type==='image'?'图片':'内容'}</h3><label class="field"><span>${n.type==='image'?'替代文字':'文字内容'}</span><textarea data-prop="text" aria-label="文字内容" rows="3">${esc(n.text)}</textarea></label>${n.type==='image'?`${button('replace-image','替换图片','image','upload-button')}<p class="property-note">也可将文件直接拖到图片上。</p>`:''}${n.type==='button'?field('链接地址','href',n.href):''}</div>`;
  if(n.type!=='image'&&n.type!=='container'&&n.type!=='divider'&&n.type!=='group'&&n.type!=='vector')html+=`<div class="property-group"><h3>文字 <small>TYPOGRAPHY</small></h3><label class="field"><span>字体</span><select data-prop="style.fontFamily">${[['Georgia, serif','Georgia / 宋体'],['Arial, sans-serif','Arial / 黑体'],['monospace','等宽字体']].map(([v,k])=>`<option value="${v}" ${n.style.fontFamily===v?'selected':''}>${k}</option>`).join('')}</select></label><div class="two-fields">${field('字号','style.fontSize',n.style.fontSize,'number','min="6" max="200"')}<label class="field"><span>字重</span><select data-prop="style.fontWeight"><option value="400" ${n.style.fontWeight==='400'?'selected':''}>常规</option><option value="700" ${n.style.fontWeight==='700'?'selected':''}>粗体</option></select></label>${field('行高','style.lineHeight',n.style.lineHeight,'number','min="0.5" max="4" step="0.1"')}${field('字间距','style.letterSpacing',n.style.letterSpacing,'number','min="-10" max="40"')}</div>${field('文字颜色','style.color',n.style.color,'color')}</div>`;
  html+=`<div class="property-group"><h3>外观 <small>APPEARANCE</small></h3>${field('背景','style.background',n.style.background)}<div class="color-presets">${['transparent','#ffffff','#edf0df','#2e4333','#d8e7f1','#eee9dc'].map(col=>`<button data-bg="${col}" style="background:${col}" title="背景 ${col}" aria-label="背景 ${col}"></button>`).join('')}</div><div class="two-fields">${field('圆角','style.borderRadius',n.style.borderRadius,'number','min="0" max="500"')}${field('边框宽度','style.borderWidth',n.style.borderWidth,'number','min="0" max="30"')}${field('内边距','style.padding',n.style.padding,'number','min="0" max="200"')}${field('边框颜色','style.borderColor',n.style.borderColor,'color')}</div><label class="field"><span>阴影</span><select data-prop="style.shadow">${[['none','无阴影'],['0 4px 14px #00000022','柔和阴影'],['4px 4px 0 #00000044','硬边阴影'],['inset 0 2px 4px #ffffff88','内高光']].map(([v,k])=>`<option value="${v}" ${n.style.shadow===v?'selected':''}>${k}</option>`).join('')}</select></label></div>`;
 }
 $('#properties').innerHTML=html;
}
function renderLayers(){
 function rows(parent=null,depth=0){return childrenOf(c.page(),parent).reverse().map(n=>{const pose=worldPose(c.page(),n.id),hasChildren=childrenOf(c.page(),n.id).length,closed=c.collapsed.has(n.id);return `<div class="layer-row ${c.selected.includes(n.id)?'selected':''} ${pose.hidden?'muted':''}" style="padding-left:${8+depth*14}px;border-left-color:${n.labelColor||'transparent'}" draggable="true" data-layer="${n.id}" data-depth="${depth}">${hasChildren?`<button data-collapse="${n.id}" class="layer-collapse ${closed?'':'expanded'}" aria-label="${closed?'展开':'折叠'} ${esc(n.name)}">${icon('chevron',10)}</button>`:icon(registry[n.type].icon,14)}<button class="layer-thumb" data-layer-choose="${n.id}" aria-label="选择 ${esc(n.name)}">${layerThumbnail(n,c.project)}</button><button class="layer-name" data-select="${n.id}" title="双击重命名">${esc(n.name)}</button><button data-visibility="${n.id}" class="layer-toggle" title="${n.hidden?'显示':'隐藏'}图层" aria-label="${n.hidden?'显示':'隐藏'} ${esc(n.name)}">${icon('eye',14)}</button><button data-lock="${n.id}" class="layer-toggle ${pose.locked?'is-locked':''}" title="${n.locked?'解锁':'锁定'}图层" aria-label="${n.locked?'解锁':'锁定'} ${esc(n.name)}">${icon(pose.locked?'lock':'unlock',13)}</button></div>${closed?'':rows(n.id,depth+1)}`;}).join('');}
 const html=rows()||'<p class="empty-state">画布还是空白的。<br>从左侧拖入第一个组件。</p>';
 if($('#layers')._html!==html){$('#layers').innerHTML=html;$('#layers')._html=html;}
}
function scheduleSave(){clearTimeout(timer);$('#save-status').textContent='有未保存更改';timer=setTimeout(()=>save(),650);}
async function save(){clearTimeout(timer);const seq=++saveSeq,projectId=c.project.id,updatedAt=c.project.updatedAt,journal=c.history.pack(),historyNotSaved=journal===null&&c.history.items.length>1;$('#save-status').textContent='保存中…';try{await saveProject(c.project,journal);if(seq===saveSeq&&c.project.id===projectId&&c.project.updatedAt===updatedAt){dirty=false;$('#save-status').textContent=historyNotSaved?'已保存 · 历史因体积过大未持久化':'已保存到本地';$('#save-status').title=historyNotSaved?'作品本身已保存。历史快照超过容量上限，请下载项目备份；重新打开后可能无法撤销到以前的步骤。':'项目与可保存的操作历史均已存入本机浏览器';}return true;}catch(e){$('#save-status').textContent='保存失败，请备份';toast('本地保存失败：'+e.message);return false;}}
async function openProject(project,{restoreHistory=false}={}){if(!await save())return false;c.project=validateProject(project);c.history=restoreHistory?History.restore(c.project,await loadProjectHistory(c.project.id).catch(()=>null)):new History(c.project);c.selected=[];c.query='';dirty=false;renderLeft();c.renderSelection();return await save();}
function selectedNodes(){return rootIds(c.page(),c.selected).map(id=>c.page().nodes.find(n=>n.id===id)).filter(n=>!worldPose(c.page(),n.id).locked);}
c.duplicateAtPointer=()=>duplicate(0,false);
let clipboard=[];
function duplicate(offset=0,commit=true){const nodes=copyNodes(c.page(),selectedNodes().map(n=>n.id),false);if(!nodes.length)return;c.selected=pasteNodes(c.page(),nodes,offset);if(commit)c.commit();else c.renderSelection();}
function moveLayer(delta){const page=c.page(),selected=new Set(selectedNodes().map(n=>n.id));for(const n of (delta>0?[...page.nodes].reverse():[...page.nodes])){if(!selected.has(n.id))continue;const siblings=childrenOf(page,n.parentId||null),i=siblings.indexOf(n),target=siblings[i+delta];if(target&&!selected.has(target.id)){const a=page.nodes.indexOf(n),b=page.nodes.indexOf(target);[page.nodes[a],page.nodes[b]]=[page.nodes[b],page.nodes[a]];}}page.nodes=sceneOrder(page).map(row=>row.node);c.commit();}
function showModal(html){const modal=$('#modal');modal.innerHTML=`<button class="modal-close" data-action="close" aria-label="关闭">${icon('close')}</button>${html}`;if(!modal.open)modal.showModal();}
function preview(width=c.page().width){
 const workspace=$('#workspace');let wrap=$('#inline-preview');if(wrap&&arguments.length===0){wrap.remove();$('#stage-holder').hidden=false;c.livePreview=false;return;}
 if(!wrap){wrap=document.createElement('div');wrap.id='inline-preview';wrap.innerHTML='<button class="inline-preview-close" data-action="preview">返回编辑</button><iframe id="preview-frame" title="当前画布实时预览" sandbox="allow-same-origin"></iframe>';workspace.append(wrap);}$('#stage-holder').hidden=true;c.livePreview=true;c.previewWidth=width;const frame=wrap.querySelector('iframe');frame.style.width=width+'px';frame.style.height=Math.max(700,workspace.clientHeight-60)+'px';frame.srcdoc=previewHTML(c.project,c.page());
 frame.onload=()=>frame.contentDocument.querySelectorAll('a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const [path,hash]=a.getAttribute('href').split('#'),page=c.project.pages.find(p=>p.path===path)||(!path?c.page():null);if(page){c.project.activePageId=page.id;c.selected=[];frame.srcdoc=previewHTML(c.project,page);if(hash)setTimeout(()=>frame.contentDocument.getElementById(hash)?.scrollIntoView());}}));
}

async function projects(){const all=await listProjects();showModal(`<div class="modal-heading"><div><small>LOCAL PROJECTS</small><h2>我的网页作品</h2></div>${button('blank','创建空白项目','plus','primary')}</div><div class="project-list">${all.sort((a,b)=>b.updatedAt-a.updatedAt).map(p=>`<div class="project-card"><div class="project-cover">${icon('file',32)}</div><div><b>${esc(p.name)}</b><p>${p.pages.length} 页 · ${new Date(p.updatedAt).toLocaleString('zh-CN')}</p></div><button data-open-project="${p.id}">打开</button><button data-copy-project="${p.id}" aria-label="复制项目">${icon('copy')}</button><button data-delete-project="${p.id}" aria-label="删除项目">${icon('trash')}</button></div>`).join('')}</div><div class="modal-footer">${button('import','导入项目备份','upload')}${button('backup','备份当前项目','download')}</div>`);}
const actions={
 'confirm-transform'(){if(c.transformSession){c.transformSession=null;c.commit();}},
 async blank(){if(await openProject(newProject('我的新网页'))){$('#modal').close();toast('空白项目已创建');}},
 projects,save:async()=>{actions['confirm-transform']();if(await save())toast('已保存到本地');},
 undo(){const pageId=c.page().id;c.project=c.history.undo();if(c.project.pages.some(p=>p.id===pageId))c.project.activePageId=pageId;c.selected=[];dirty=true;c.renderSelection();renderLeft();scheduleSave();},
 redo(){const pageId=c.page().id;c.project=c.history.redo();if(c.project.pages.some(p=>p.id===pageId))c.project.activePageId=pageId;c.selected=[];dirty=true;c.renderSelection();renderLeft();scheduleSave();},
 cursor(){c.tool='cursor';$('#workspace').classList.remove('hand-tool');c.renderSelection();},hand(){c.tool='hand';$('#workspace').classList.add('hand-tool');c.renderSelection();},
 grid(){c.grid=!c.grid;c.renderSelection();},snap(){c.snap=!c.snap;renderChrome();},
 'zoom-in'(){c.zoom=Math.min(1.5,c.zoom+.1);c.renderSelection();},'zoom-out'(){c.zoom=Math.max(.25,c.zoom-.1);c.renderSelection();},fit(){c.zoom=Math.min(1,Math.max(.25,($('#workspace').clientWidth-100)/c.page().width));c.renderSelection();},
 deselect(){c.selected=[];c.renderSelection();},duplicate,
 group(){c.selected=[groupNodes(c.page(),selectedNodes().map(n=>n.id)).id];c.commit();},
 ungroup(){c.selected=ungroupNodes(c.page(),c.selected);c.commit();},
 delete(){const ids=selectedNodes().map(n=>n.id);if(!ids.length)return;removeNodes(c.page(),ids);c.selected=[];c.commit();},
 backward(){moveLayer(-1);},forward(){moveLayer(1);},
 'align-left'(){const nodes=selectedNodes(),bounds=selectionBounds(c.page(),nodes.map(n=>n.id));if(!bounds)return;const left=nodes.length>1?bounds.x:0;nodes.forEach(n=>transformSelection(c.page(),[n.id],{x:left}));c.commit();},
 'align-center'(){const nodes=selectedNodes(),bounds=selectionBounds(c.page(),nodes.map(n=>n.id));if(!bounds)return;const center=nodes.length>1?bounds.x+bounds.w/2:c.page().width/2;nodes.forEach(n=>{const b=selectionBounds(c.page(),[n.id]);transformSelection(c.page(),[n.id],{x:center-b.w/2});});c.commit();},
 upload(){c.replaceImage=null;$('#upload').click();},'replace-image'(){c.replaceImage=c.selected[0];$('#upload').click();},
 preview:()=>preview(),'device-desktop':()=>preview(c.page().width),'device-tablet':()=>preview(768),'device-phone':()=>preview(390),
 'preview-window'(){const page=c.project.pages.find(p=>p.id===$('#preview-page')?.value)||c.page();const doc=`<!doctype html><meta charset="utf-8"><title>网页预览</title><style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe sandbox srcdoc="${esc(previewHTML(c.project,page))}"></iframe>`;const url=URL.createObjectURL(new Blob([doc],{type:'text/html'}));window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);},
 export(){try{download(exportZip(c.project),c.project.name+'.zip');toast('网站 ZIP 已生成，解压后打开 index.html');}catch(e){toast('导出失败：'+e.message);}},
 backup(){download(new Blob([JSON.stringify(c.project,null,2)],{type:'application/json'}),c.project.name+'.homepage.json');},
 import(){$('#import').click();},close(){$('#modal').close();},
 'import-html'(){if(folderBusy){toast('正在转换文件夹，请稍候');return;}showModal(`<div class="modal-heading"><div><small>IMPORT HTML FOLDER</small><h2>将静态 HTML 转为画布</h2></div></div><div class="html-import-info"><p>MAX.OS 等含脚本或复杂样式的网站，请优先使用顶部“原网页项目”，保留原布局和交互。此处适合简单静态网页。</p><p>选择包含 HTML、CSS 和图片的整个网站文件夹。导入会创建一个独立项目，当前作品会先保存。</p><label class="field"><span>转换时的桌面宽度（px）</span><input id="html-import-width" type="number" value="960" min="240" max="2400"></label><p>文字、图片、链接和基础外观会转换为可编辑图层。原网页脚本不会执行，动画、复杂布局和媒体查询可能不同；完成后会列出转换报告。</p>${button('choose-html-folder','选择 HTML 网站文件夹','folder','primary')}</div>`);},
 'choose-html-folder'(){folderWidth=Number($('#html-import-width').value);if(!Number.isFinite(folderWidth)||folderWidth<240||folderWidth>2400){toast('宽度需在 240–2400 px 之间');return;}$('#html-folder').click();},
 'add-page'(){if(c.project.pages.length>=30){toast('每个项目最多 30 个页面');return;}const name=prompt('新页面名称','新页面');if(!name)return;let i=1;while(c.project.pages.some(p=>p.path===`page-${i}.html`))i++;const page=newPage(name,`page-${i}.html`);c.project.pages.push(page);c.project.activePageId=page.id;c.selected=[];c.commit();renderLeft();},
 'delete-page'(){if(c.page().path==='index.html'){toast('首页 index.html 需要保留');return;}if(!confirm('删除当前页面？指向此页的链接也会清空。可以撤销。'))return;const path=c.page().path;c.project.pages=c.project.pages.filter(p=>p.id!==c.page().id);remapPageLinks(c.project,path,null);c.project.activePageId=c.project.pages[0].id;c.selected=[];c.commit();renderLeft();},
 help(){showModal(`<div class="modal-heading"><div><small>MAKE YOURSELF AT HOME</small><h2>让创作顺手一点</h2></div></div><div class="shortcut-list">${[['组合 / 取消组合','Ctrl G / Ctrl Shift G'],['旋转角度吸附','拖动旋转手柄时按 Shift'],['撤销 / 重做','Ctrl Z / Ctrl Shift Z'],['复制 / 粘贴','Ctrl C / Ctrl V'],['复制图层','Ctrl J'],['取消选择','Ctrl D'],['自由变换','Ctrl T → Enter / Esc'],['文字 / 形状 / 渐变','T / U / G'],['适应 / 实际大小','Ctrl 0 / Ctrl 1'],['删除图层','Delete / Backspace'],['保存项目','Ctrl S'],['移动 / 快速移动','方向键 / Shift + 方向键'],['多选','Shift + 点击'],['全选','Ctrl A'],['选择 / 平移工具','V / H'],['临时抓手','按住空格拖动'],['缩放画布','Ctrl + 滚轮'],['修改图层名称','双击图层名称']].map(([a,b])=>`<div><span>${a}</span><kbd>${b}</kbd></div>`).join('')}</div><p class="modal-note">支持嵌套容器和组合。Ctrl G 组合，Ctrl Shift G 取消组合；Ctrl 点击或双击可选择组合内部图层。</p>`);}
};

document.addEventListener('click',async e=>{
 const el=e.target.closest('button');if(!el)return;
 try{
  if(el.dataset.action){await actions[el.dataset.action]?.();return;}
  if(el.dataset.collapse){c.collapsed.has(el.dataset.collapse)?c.collapsed.delete(el.dataset.collapse):c.collapsed.add(el.dataset.collapse);renderLayers();return;}
  if(el.dataset.tab){c.tab=el.dataset.tab;c.query='';renderLeft();return;}
  if(el.dataset.type){c.add(el.dataset.type);return;}
  if(el.dataset.page){c.project.activePageId=el.dataset.page;c.selected=[];c.renderSelection();renderLeft();scheduleSave();return;}
  if(el.dataset.select){if(e.shiftKey)c.selected=c.selected.includes(el.dataset.select)?c.selected.filter(id=>id!==el.dataset.select):[...c.selected,el.dataset.select];else c.selected=[el.dataset.select];c.renderSelection();return;}
  for(const [key,prop] of [['visibility','hidden'],['lock','locked']])if(el.dataset[key]){const n=c.page().nodes.find(n=>n.id===el.dataset[key]);n[prop]=!n[prop];c.commit();return;}
  if(el.dataset.bg!==undefined){selectedNodes().forEach(n=>n.style.background=el.dataset.bg);c.commit();return;}
  if(el.dataset.openProject){const p=(await listProjects()).find(p=>p.id===el.dataset.openProject);if(await openProject(p,{restoreHistory:true}))$('#modal').close();return;}
  if(el.dataset.copyProject){const p=clone((await listProjects()).find(p=>p.id===el.dataset.copyProject));p.id=uid();p.name+=' 副本';await saveProject(p);await projects();return;}
  if(el.dataset.deleteProject){if(el.dataset.deleteProject===c.project.id){toast('不能删除当前打开的项目，请先打开其他作品');return;}if(confirm('永久删除此项目及素材？')){await deleteProject(el.dataset.deleteProject);await projects();}return;}
  if(el.dataset.assetRename){const a=c.project.assets.find(a=>a.id===el.dataset.assetRename);const name=prompt('素材名称',a.name);if(name){a.name=name;c.commit();renderLeft();}return;}
  if(el.dataset.assetDelete){const id=el.dataset.assetDelete;if(c.project.pages.some(p=>p.nodes.some(n=>n.assetId===id))){toast('此素材正在使用，请先替换或删除引用它的图片。');return;}c.project.assets=c.project.assets.filter(a=>a.id!==id);c.commit();renderLeft();}
 }catch(error){toast(error.message);}
});
document.addEventListener('change',e=>{
 const el=e.target,key=el.dataset.prop;if(!key)return;
 try{
  let value=el.type==='number'?Number(el.value):el.value;
  if(el.type==='number'&&(!Number.isFinite(value)||(el.min!==''&&value<Number(el.min))||(el.max!==''&&value>Number(el.max))))throw new Error('数值超出允许范围');
  if(key==='mobileStrategy')c.project.mobileStrategy=value;
  else if(key.startsWith('page.')){const prop=key.slice(5);if(prop==='path'){if(c.page().path==='index.html'&&value!=='index.html')throw new Error('首页路径固定为 index.html');if(!/^[a-z0-9][a-z0-9_-]*\.html$/i.test(value)||c.project.pages.some(p=>p.id!==c.page().id&&p.path===value))throw new Error('路径须为唯一的英文字母文件名，例如 about.html');remapPageLinks(c.project,c.page().path,value);}if(prop==='background')cleanStyle(value);c.page()[prop]=value;}
  else{const nodes=selectedNodes();if(!nodes.length)throw new Error('请先解锁图层及其父级');if(key==='href'&&!safeHref(value))throw new Error('链接须为 https://、mailto:、# 或项目 .html 文件名');if(key.startsWith('style.'))cleanStyle(value);
   if(key==='parentId')nodes.forEach(n=>reparentNode(c.page(),n.id,value||null));
   else if(['x','y','w','h','rotation'].includes(key)&&nodes.length>1)transformSelection(c.page(),nodes.map(n=>n.id),{[key]:value});
   else if(['w','h'].includes(key)&&nodes.length===1&&nodes[0].type==='group')transformSelection(c.page(),[nodes[0].id],{[key]:value});
   else nodes.forEach(n=>{if(key.startsWith('style.')){n.style[key.slice(6)]=value;if(key==='style.padding')for(const side of ['Top','Right','Bottom','Left'])delete n.style['padding'+side];}else n[key]=value;});
  }
  c.commit();if(key.startsWith('page.'))renderLeft();
 }catch(error){toast(error.message);c.renderSelection();}
});
document.addEventListener('input',e=>{if(e.target.id==='element-search'){c.query=e.target.value;const start=e.target.selectionStart;renderLeft();$('#element-search').focus();$('#element-search').setSelectionRange(start,start);}});
document.addEventListener('dblclick',e=>{const layer=e.target.closest('[data-select]');if(layer){const n=c.page().nodes.find(n=>n.id===layer.dataset.select);const name=prompt('图层名称',n.name);if(name){n.name=name;c.commit();}}const a=e.target.closest('[data-asset]');if(a&&!e.target.closest('button'))c.add('image',{assetId:a.dataset.asset,text:c.project.assets.find(x=>x.id===a.dataset.asset).name});});
document.addEventListener('dragstart',e=>{const type=e.target.closest('[data-type]'),asset=e.target.closest('[data-asset]'),layer=e.target.closest('[data-layer]');if(type)e.dataTransfer.setData('text/studio-type',type.dataset.type);if(asset)e.dataTransfer.setData('text/studio-asset',asset.dataset.asset);if(layer)e.dataTransfer.setData('text/studio-layer',layer.dataset.layer);});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-layer]'))e.preventDefault();});
document.addEventListener('drop',e=>{const target=e.target.closest('[data-layer]');if(!target)return;e.preventDefault();const id=e.dataTransfer.getData('text/studio-layer'),page=c.page(),n=page.nodes.find(n=>n.id===id),other=page.nodes.find(n=>n.id===target.dataset.layer);if(!n||!other||n===other||worldPose(page,n.id).locked)return;try{if(e.shiftKey&&['group','container'].includes(other.type))reparentNode(page,n.id,other.id);else{if((n.parentId||null)!==(other.parentId||null))throw new Error('跨层级请使用父级选择器，或按 Shift 拖入容器');const from=page.nodes.indexOf(n),to=page.nodes.indexOf(other);page.nodes.splice(from,1);page.nodes.splice(to,0,n);page.nodes=sceneOrder(page).map(row=>row.node);}c.selected=[n.id];c.commit();}catch(error){toast(error.message);}});
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||!document.querySelector('#studio-home')?.hidden)return;
 if(c.studioKeyDown?.(e))return;
 const input=e.target.closest('input,textarea,select,[contenteditable=true]');if(input){if(shortcutAction(e)==='save'){e.preventDefault();input.blur();actions.save();}return;}
 const action=shortcutAction(e);if(!action)return;e.preventDefault();
 try{
  if(c.transformSession&&action==='undo'){c.cancelCanvasGesture?.();const original=c.transformSession;c.transformSession=null;c.project=original;c.renderSelection();return;}
  if(c.transformSession&&!['transform','confirm','cancel','left','right','up','down'].includes(action))actions['confirm-transform']();
  if(['undo','redo','duplicate','deselect','group','ungroup','zoom-in','zoom-out','fit','cursor','hand','delete'].includes(action))actions[action]();
  else if(action==='save'){actions['confirm-transform']();actions.save();}
  else if(action==='actual'){c.zoom=1;c.renderSelection();}
  else if(action==='transform'){if(selectedNodes().length){c.transformSession??=clone(c.project);c.tool='cursor';c.renderSelection();toast('自由变换：Enter 确认，Esc 取消');}}
  else if(action==='confirm')actions['confirm-transform']();
  else if(action==='cancel'){if(c.transformSession){c.cancelCanvasGesture?.();const project=c.transformSession;c.transformSession=null;c.project=project;c.renderSelection();}else actions.deselect();}
  else if(action==='select-all'){c.selected=rootIds(c.page(),c.page().nodes.filter(n=>!worldPose(c.page(),n.id).hidden).map(n=>n.id));c.renderSelection();}
  else if(action==='copy')clipboard=copyNodes(c.page(),selectedNodes().map(n=>n.id));
  else if(action==='paste'&&clipboard.length){c.selected=pasteNodes(c.page(),clipboard);c.commit();}
  else if(['left','right','up','down'].includes(action)){const d=e.shiftKey?10:1;transformSelection(c.page(),selectedNodes().map(n=>n.id),{dx:action==='left'?-d:action==='right'?d:0,dy:action==='up'?-d:action==='down'?d:0});c.commit();}
  else if(action==='cycle-shape'){const shapes=['rect','rounded','ellipse','line','polygon'];c.setStudioTool(shapes[(shapes.indexOf(c.tool)+1)%shapes.length]);}
  else if(['text','rect','pen','path','gradient','zoom'].includes(action))c.setStudioTool(action);
 }catch(error){toast(error.message);}
});
$('#upload').onchange=async e=>{await c.upload(e.target.files);e.target.value='';};
$('#html-folder').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(!files.length||folderBusy)return;folderBusy=true;
 try{
  showModal('<div class="modal-heading"><h2>正在导入网页…</h2></div><p id="html-import-progress" role="status">正在读取文件夹</p>');
  const {project,report}=await importHTMLFolder(files,{width:folderWidth,onProgress:message=>{if($('#html-import-progress'))$('#html-import-progress').textContent=message;}});
  if(!await openProject(project))throw new Error('本地保存失败，请先备份当前作品再重试');c.tab='pages';renderLeft();
  showModal(`<div class="modal-heading"><div><small>IMPORT COMPLETE</small><h2>网页已转为可编辑项目</h2></div>${button('close','开始编辑','check','primary')}</div><div class="import-summary"><b>${report.pages} 个页面</b><b>${report.nodes} 个图层</b><b>${report.assets} 个图片素材</b></div><p class="modal-note">原文件夹不会被修改。现在可以选择图层、修改文字、替换图片、移动位置，并重新导出网站。</p><details><summary>页面路径映射</summary><ul class="import-warnings">${report.paths.map(p=>`<li>${esc(p.source)} → ${esc(p.path)}</li>`).join('')}</ul></details><h3>转换报告</h3><ul class="import-warnings">${report.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`);
 }catch(error){showModal(`<div class="modal-heading"><h2>未能完成导入</h2></div><p>${esc(error.message)}</p><p class="modal-note">未完成的转换不会覆盖原作品。可选择包含静态 HTML 的较小文件夹重试。</p>${button('import-html','重新选择文件夹','folder')}`);}finally{folderBusy=false;}
};
$('#import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>80e6)throw new Error('备份文件不能超过 80 MB');const p=validateProject(JSON.parse(await file.text()));p.id=uid();p.name+='（导入）';await openProject(p);$('#modal').close();toast('备份已导入');}catch(error){toast('无法导入：'+error.message);}e.target.value='';};
window.addEventListener('beforeunload',e=>{if(dirty||c.transformSession){e.preventDefault();e.returnValue='';}});
async function init(){try{const saved=await loadActive();if(saved)c.project=validateProject(saved);}catch(error){toast('无法恢复本地项目：'+error.message);}c.history=History.restore(c.project,await loadProjectHistory(c.project.id).catch(()=>null));shell();$('#project-name').onchange=e=>{c.project.name=e.target.value.trim()||'未命名网页';c.commit();};await save();if(new URLSearchParams(location.search).get('legacy')!=='1'){$('#app').hidden=true;await actions['start-workbench-home']();}}
setInterval(()=>{const time=new Date().toLocaleTimeString('en-GB');document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=time);$('#preview-frame')?.contentDocument?.querySelectorAll('[data-clock]').forEach(el=>el.textContent=time);},1000);
init();
