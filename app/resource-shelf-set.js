
'use strict';
// A bundle transports a set of explicitly selected originals, not an editor
// project, a published website, or placed instances. Existing v1/v2 readers
// still own their exact individual payload rules.
const resourceSetFormat='webcraft-study-portable-resource-set-3',resourceSetLimit=4800*1024;

const portableShapeStyleKinds=new Set(['rect','circle','frame']);
function portableStyleKind(kind){return kind==='path'||portableShapeStyleKinds.has(kind)}
function validateSetStyle(origin,style){
 if(style?.kind==='path'){portableValidate({format:portableFormat,origin,style});return style}
 if(!portableRecord(style,['kind','name','values'])||!portableShapeStyleKinds.has(style.kind)||!portableLabel(style.name))
  portabilityError('这个资源包只支持路径或原生形状的视觉样式。');
 portableFields(style.values,{...portableLook,paints:l=>{if(!Array.isArray(l)||l.length>24)return false;l.forEach(x=>portablePaint(x,true));return true}});
 if(!Object.keys(style.values).length)portabilityError('形状样式没有可带走的外观。');
 return style
}
function setStyleFrom(owner,id){
 const s=owner.styles?.[id];
 if(!s||!portableStyleKind(s.kind))portabilityError('请选择项目中可带走的路径或形状样式。');
 const origin=portableTrim(owner.name,'未命名项目');
 return validateSetStyle(origin,{kind:s.kind,name:portableTrim(s.name,'视觉样式'),values:clone(s.values)})
}

const setMaxParts=8,setMaxStyles=12,setMaxImages=4,plainKinds=['text','rect','circle'];
const plainTextValue=v=>typeof v==='string'&&v.length<=4096&&!v.includes('\0');
const plainBox=Object.freeze({...maskedGeometry,...portableLook});
const plainText={...plainBox,text:plainTextValue,font:v=>typeof v==='string'&&/^[\p{L}\p{N} -]{1,48}$/u.test(v),size:portableRange(1,600),lh:portableRange(1,1000),spacing:portableRange(-200,200),weight:portableRange(100,1000),paragraph:portableBool,pointFit:portableBool,align:portableEnum(['left','center','right']),italic:portableBool,underline:portableBool,bg:portableColor};
function plainValues(kind){return kind==='text'?plainText:plainBox}
function nativeFrameEntry(owner,key){
 const p=owner.parts?.[key],t=p?.tree,r=t?.[0];
 return maskedWorkspace(owner)&&p?.root===key&&Array.isArray(t)&&t.length>=2&&t.length<=12&&r?.parent==null&&r?.contentFrame===true&&r.kind==='frame'&&r.part===key&&t.slice(1).every(n=>plainKinds.includes(n.kind)&&n.parent===r.id)?t:null
}
function checkNativeFrame(p){
 if(!portableRecord(p,['name','nodes'])||!portableLabel(p.name)||!Array.isArray(p.nodes)||p.nodes.length<2||p.nodes.length>12)portabilityError('原生部件的子层清单无效。');
 for(const [i,n] of p.nodes.entries()){
  if(!portableRecord(n,['key','kind','parent','name','values'])||n.key!=='n-'+i||!portableLabel(n.name)||
     (i===0?n.kind!=='frame'||n.parent!==null:!plainKinds.includes(n.kind)||n.parent!=='n-0'))portabilityError('原生部件的层级不完整。');
  portableFields(n.values,plainValues(n.kind));
  if(!['x','y','w','h','rotation','color','r','opacity'].every(k=>Object.hasOwn(n.values,k))||
     i===0&&(n.values.x!==0||n.values.y!==0)||n.kind==='text'&&!['text','font','size','lh','weight','align'].every(k=>Object.hasOwn(n.values,k)))portabilityError('原生部件的文字或外观数据不完整。');
 }
 return p
}
const nativeFrameSourceHasLink=p=>p?.source?.link!=null;
// Check the snapshot being packaged, not a particular page's live instance.
function nativeFrameSiteNavigation(owner,key){
 return !!nativeFrameEntry(owner,key)?.some(n=>{
  const part=owner.parts?.[n.part];
  return part?.root===key&&nativeFrameSourceHasLink(part)
 })
}
function exportNativeFrame(owner,key){
 const tree=nativeFrameEntry(owner,key),r=tree?.[0];
 if(!r||new Set(tree.map(o=>o.id)).size!==tree.length||new Set(tree.map(o=>o.part)).size!==tree.length)portabilityError('所选原生部件的层级有重复或并不完整。');
 const nodes=tree.map((n,i)=>{
  const rules=plainValues(n.kind),part=owner.parts[n.part];
  if(part?.root!==key||!portableRecord(part.source,n.kind==='text'?['link','text']:['link'])||nativeFrameSourceHasLink(part)||
     !portableRecord(n,[...Object.keys(rules),'name','id','kind','part','parent','placement',...(i===0?['contentFrame']:[])])||n.placement!=null)
   portabilityError('所选部件含不能带走的链接、局部版式或其它依赖。请取消勾选该项。');
  const values=portableFieldsFrom(n,rules);values.x=round(n.x-r.x);values.y=round(n.y-r.y);
  // Native original edits store current shared wording in the member source.
  // The tree snapshot may legitimately retain its earlier content.
  if(n.kind==='text'&&Object.hasOwn(part.source,'text'))values.text=part.source.text;
  return {key:'n-'+i,kind:n.kind,parent:i===0?null:'n-0',name:portableTrim(n.name,names[n.kind]||'图层'),values}
 });
 return checkNativeFrame({name:portableTrim(owner.parts[key].name,'原生部件'),nodes})
}
// A group is an ordered collection of native siblings. Its local origin is
// different on each screen. Neither a page nor a linked master crosses the file boundary.
const groupAssetType='native-group',groupChoicePrefix='group@';
function checkGroupAsset(part,lookup,wire=true){
 if(!portableRecord(part,['name','nodes'])||!portableLabel(part.name)||!Array.isArray(part.nodes)||
    part.nodes.length<2||part.nodes.length>32)portabilityError('普通组需要 2 至 32 个原生子层。');
 const ids=new Set();
 for(const [i,n] of part.nodes.entries()){
  if(!n||!['text','rect','circle','path'].includes(n.kind))portabilityError('只支持原生矩形、椭圆、文字和单条纯色闭合路径。');
  const path=n.kind==='path',rules=plainValues(n.kind);
  if((wire?n.id!=='n-'+i:typeof n.id!=='string')||ids.has(n.id))portabilityError('子层标识重复或顺序不完整。');
  if(!portableRecord(n,['id','name','kind','variants','style',...Object.keys(rules),...(path?['pathData']:['own'])])||
    n.name!==undefined&&!portableLabel(n.name))
   portabilityError('组合含不支持的层级、互动或其他依赖。请保留工程副本。');
  ids.add(n.id);
  if(!['x','y','w','h','color','r','rotation','opacity','style'].every(k=>Object.hasOwn(n,k))||n.rotation!==0||
     n.kind==='text'&&!['font','text','weight','size','lh','align'].every(k=>Object.hasOwn(n,k)))
   portabilityError('子层缺少必要的尺寸、内容或材质标识，或含旋转。');
  portableFields(portableFieldsFrom(n,rules),rules);
  if(n.style!==null){
   if(typeof n.style!=='string'||path||n.kind==='text'||lookup(n.style)?.kind!==n.kind)
    portabilityError('组合的材质缺失或类型不符，未加入任何资源。');
  }
  if(n.own!==undefined){
   if(!n.style)portabilityError('找不到局部外观的原样式。');
   portableFields(n.own,portableLook)
  }
  if(path&&!reusablePureClosedPath(n))portabilityError('只能带走可编辑的单条纯色闭合路径。');
  if(!portableRecord(n.variants,['1','2'])||!n.variants[1]||!n.variants[2])portabilityError('组合缺少平板或手机排版，未加入任何资源。');
  const local={x:maskedGeometry.x,y:maskedGeometry.y,w:maskedGeometry.w,h:maskedGeometry.h,
   ...(n.kind==='text'?{size:plainText.size,lh:plainText.lh,spacing:plainText.spacing}:{})};
  for(const d of [1,2]){
   const v=n.variants[d];portableFields(v,local);
   if(!Object.hasOwn(v,'x')||!Object.hasOwn(v,'y'))portabilityError('缺少平板或手机的局部坐标。')
  }
 }
 for(const d of [0,1,2]){
  const points=part.nodes.map(n=>d?n.variants[d]:n);
  if(Math.min(...points.map(o=>o.x))!==0||Math.min(...points.map(o=>o.y))!==0)
   portabilityError('组合的屏幕原点不完整。')
 }
 return part
}
function groupAssetSource(owner,key){
 if(!maskedWorkspace(owner))portabilityError('普通组需要标准 1440 工程和桌面、平板、手机三种版式。');
 const lookup=k=>setStyleFrom(owner,k),stored=owner.parts?.[key];
 if(stored?.groupTree)return checkGroupAsset({name:stored.name,nodes:stored.groupTree},lookup,false);
 const page=pg(),g=pageGroups(page).find(t=>groupChoicePrefix+t.id===key);
 if(owner!==doc||!g)portabilityError('请选择当前页面的普通组。');
 if(groupMaskLabOwnsGroup(g,page))portabilityError('含组路径蒙版。请下载新版工程保留关系。');
 const ids=new Set(g.members),layers=page.layers.filter(o=>ids.has(o.id)),first=page.layers.indexOf(layers[0]);
 if(layers.length!==g.members.length||layers.some((o,i)=>o!==page.layers[first+i])||
    page.layers.some(o=>ids.has(o.parent)||clipboardStates(o).some(v=>clipboardInternalRefs(v).some(k=>ids.has(k)))))
  portabilityError('组内图层不连续，或有组外裁切、定位或互动依赖。请改用工程副本。');
 // Rebase actual coordinates, preserving sparse sizes. A label can sit
 // outside the shell on a phone, even when it sits inside on desktop.
 const nodes=layers.map(o=>{
  const n=clone(o);
  if(n.placement!=null||n.link!=null||n.parent!=null||n.variants!==undefined&&!portableRecord(n.variants,['1','2']))
   portabilityError('组合含链接、嵌套、定位或额外设备覆盖，不能无损带走。');
  delete n.placement;delete n.link;delete n.parent;
  n.style??=null;n.variants??={};
  for(const d of [1,2]){
   const v=n.variants[d]??={};
   if(v.placement!=null)portabilityError('设备排版依赖组外位置。');
   delete v.placement;
   const actual=rawResolved(o,d);v.x=actual.x;v.y=actual.y
  }
  return n
 });
 for(const d of [0,1,2]){
  const positions=nodes.map(o=>d?o.variants[d]:o),x=Math.min(...positions.map(o=>o.x)),y=Math.min(...positions.map(o=>o.y));
  for(const v of positions){v.x=round(v.x-x);v.y=round(v.y-y)}
 }
 const name=portableTrim((g.name==='组'?page.name+' · '+(owner.structureOriginals?.find(s=>s.id===g.structure?.original)?.name||'组合 '+(page.groups.indexOf(g)+1)):g.name),'普通组');
 return checkGroupAsset({name,nodes},lookup,false)
}
function exportGroupAsset(owner,key,refs){
 const {name,nodes}=groupAssetSource(owner,key);
 return {name,nodes:nodes.map((n,i)=>({...clone(n),id:'n-'+i,style:n.style?refs.get(n.style):null}))}
}
function importGroupAsset(owner,part,name,styles,reserved){
 if(!maskedWorkspace(owner))portabilityError('请在标准 1440 工程中接收可编辑组合。');
 const key=portableFresh(owner,reserved);
 const groupTree=part.nodes.map(n=>({...clone(n),id:portableFresh(owner,reserved),style:n.style?styles.get(n.style):null}));
 owner.parts[key]={name,root:key,source:{link:null},groupTree}
}
function validateGroupAssets(p){
 for(const [k,r] of Object.entries(p.parts||{})){
  if(!r||!Object.hasOwn(r,'groupTree'))continue;
  if(r.root!==k||r.tree!==undefined||!portableRecord(r,['name','root','source','groupTree'])||
     !portableRecord(r.source,['link'])||r.source.link!==null)portabilityError('普通组资源的层级无效。');
  checkGroupAsset({name:r.name,nodes:r.groupTree},id=>Object.hasOwn(p.styles,id)&&p.styles[id],false)
 }
}
function resourceMemberType(owner,key){
 if(key.startsWith(groupChoicePrefix)||owner.parts?.[key]?.groupTree)return groupAssetType;
 if(owner.parts?.[key]?.figureSlot)return '';
 if(maskedEntry(owner,key))return 'masked-png';
 if(portableCurveEntry(key,owner.parts?.[key]))return 'curve';
 if(nativeFrameEntry(owner,key))return 'native-frame';
 return ''
}
function scopedSetRows(rows,key,max,what){
 if(!Array.isArray(rows)||rows.length>max)portabilityError(what+'超出这个版本可验证的范围。');
 const map=new Map();
 for(const r of rows){
  if(!r||typeof r.key!=='string'||!key.test(r.key)||map.has(r.key))portabilityError(what+'的标识缺失或重复。');
  map.set(r.key,r)
 }
 return map
}
function setMasked(entry,asset,origin){
 return validateMaskedKit({format:maskedKitFormat,type:maskedKitType,origin,part:entry.part,asset:{key:'png-1',mime:asset.mime,data:asset.data}})
}
function validateResourceSet(p){
 if(!portableRecord(p,['format','origin','parts','styles','assets','selectedStyles'])||p.format!==resourceSetFormat||!portableLabel(p.origin))portabilityError('这不是受支持的 Webcraft 资源组合。');
 const parts=scopedSetRows(p.parts,/^p-[1-8]$/,setMaxParts,'部件'),styles=scopedSetRows(p.styles,/^s-(?:[1-9]|1[0-2])$/,setMaxStyles,'样式'),assets=scopedSetRows(p.assets,/^a-[1-4]$/,setMaxImages,'PNG');
 if(!parts.size&&!styles.size||!Array.isArray(p.selectedStyles)||p.selectedStyles.length>styles.size||new Set(p.selectedStyles).size!==p.selectedStyles.length||p.selectedStyles.some(k=>!styles.has(k)))portabilityError('所选资源清单无效。');
 const usedStyles=new Set(p.selectedStyles),usedImages=new Set(),imageBytes=new Set();
 for(const x of styles.values()){
  if(!portableRecord(x,['key','style'])||!x.style)portabilityError('样式定义不完整。');
  validateSetStyle(p.origin,x.style)
 }
 for(const x of assets.values()){
  if(!portableRecord(x,['key','mime','data'])||x.mime!=='image/png'||imageBytes.has(x.data))portabilityError('PNG 依赖缺失、重复或无法验证。');
  maskedPNG(x.data);imageBytes.add(x.data)
 }
 for(const x of parts.values()){
  if(!portableRecord(x,['key','type','part','style','asset'])||!x.part)portabilityError('部件定义不完整。');
  if(x.type==='curve'){
   if(Object.hasOwn(x,'asset')||x.part.styleRef!==Object.hasOwn(x,'style')||x.part.styleRef&&!styles.has(x.style))portabilityError('曲线的共享样式依赖缺失或不一致。');
   const style=styles.get(x.style)?.style;
   if(style)usedStyles.add(x.style);
   portableValidate({format:portableFormat,origin:p.origin,part:x.part,...(style?{style}:{})})
  }else if(x.type==='masked-png'){
   if(Object.hasOwn(x,'style')||!assets.has(x.asset))portabilityError('找不到部件所用的 PNG。');
   setMasked(x,assets.get(x.asset),p.origin);usedImages.add(x.asset)
  }else if(x.type===groupAssetType){
   if(Object.hasOwn(x,'asset')||Object.hasOwn(x,'style'))portabilityError('普通组只通过子层引用材质。');
   checkGroupAsset(x.part,k=>{usedStyles.add(k);return styles.get(k)?.style})
  }else if(x.type==='native-frame'){
   if(Object.hasOwn(x,'asset')||Object.hasOwn(x,'style'))portabilityError('这个原生框不支持外部依赖。');
   checkNativeFrame(x.part)
  }else portabilityError('资源包含这个版本不能保全的部件类型。');
 }
 if(usedStyles.size!==styles.size||usedImages.size!==assets.size)portabilityError('资源缺少必要依赖，或包含未使用的额外资料。');
 return p
}
function resourceSelection(form){
 return {parts:[...form.querySelectorAll('input[name=resourcePart]:checked')].map(el=>el.value),styles:[...form.querySelectorAll('input[name=resourceStyle]:checked')].map(el=>el.value)}
}
function resourceNeeds(owner,sel){
 const styles=new Set(sel.styles),linked=new Set(),requiredImages=new Set();
 for(const k of styles)setStyleFrom(owner,k);
 for(const k of sel.parts){
  if(owner.parts?.[k]?.figureSlot)portabilityError('图件位原版不能写入跨工程资源包；请改用工程副本。');
  const t=resourceMemberType(owner,k);if(!t)portabilityError('所选部件不能完整带走，请取消勾选。');
  if(t==='curve'){
   const style=owner.parts[k].tree[0].style;
   if(style){if(owner.styles[style]?.kind!=='path')portabilityError('找不到所选曲线的共享路径样式。');styles.add(style);linked.add(style)}
  }
  if(t==='masked-png')requiredImages.add(maskedEntry(owner,k)[2].source)
  if(t==='native-frame')exportNativeFrame(owner,k)
  if(t===groupAssetType)for(const n of groupAssetSource(owner,k).nodes)if(n.style){styles.add(n.style);linked.add(n.style)}
 }
 if(sel.parts.length>setMaxParts||styles.size>setMaxStyles||requiredImages.size>setMaxImages)
  portabilityError('本次最多带走 8 个部件、12 种样式和 4 张必要 PNG。');
 return {styles:[...styles],linked:[...linked],imageCount:requiredImages.size}
}
function formatResourceSelection(owner,sel){
 const wanted=resourceNeeds(owner,sel),types=sel.parts.map(k=>resourceMemberType(owner,k));
 if(!sel.parts.length&&sel.styles.length===1&&owner.styles[sel.styles[0]]?.kind==='path')return portableBuild(owner,null,sel.styles[0]);
 if(sel.parts.length===1&&types[0]==='masked-png'&&!wanted.styles.length)return buildMaskedKit(owner,sel.parts[0]);
 if(sel.parts.length===1&&types[0]==='curve'&&wanted.styles.length<=1&&wanted.styles.every(k=>owner.styles[k]?.kind==='path')){
  const actual=owner.parts[sel.parts[0]].tree[0].style;
  if(actual===wanted.styles[0]||!actual)return portableBuild(owner,sel.parts[0],wanted.styles[0])
 }
 if(!sel.parts.length&&!wanted.styles.length)portabilityError('请先选择要带走的部件或样式。');
 const from=portableTrim(owner.name,'未命名项目'),byStyle=new Map(),byImage=new Map(),assets=[];
 const styles=wanted.styles.map((id,i)=>{
  const key='s-'+(i+1);byStyle.set(id,key);
  return {key,style:setStyleFrom(owner,id)}
 });
 const parts=sel.parts.map((id,i)=>{
  const key='p-'+(i+1),type=types[i];
  if(type===groupAssetType)return {key,type,part:exportGroupAsset(owner,id,byStyle)};
  if(type==='curve'){
   const node=owner.parts[id].tree[0],ref=node.style;
   if(!portableRecord(node,[...Object.keys(portableGeometry),...Object.keys(portableLook),'id','kind','name','parent','part','style','own','variants','pathData','placement','mask','x','y'])||node.placement!=null||
      Object.values(node.variants||{}).some(v=>v.placement!=null||Object.hasOwn(v,'hidden')))
    portabilityError('所选曲线含不能保全的放置关系或屏幕显隐。请取消勾选该项。');
   const p=portableBuild(owner,id,ref);
   return {key,type,part:p.part,...(ref?{style:byStyle.get(ref)}:{})}
  }
  if(type==='masked-png'){
   const v=buildMaskedKit(owner,id),raw=v.asset.data;
   if(!byImage.has(raw)){const k='a-'+(assets.length+1);byImage.set(raw,k);assets.push({key:k,mime:'image/png',data:raw})}
   return {key,type,part:v.part,asset:byImage.get(raw)}
  }
  return {key,type,part:exportNativeFrame(owner,id)}
 });
 return validateResourceSet({format:resourceSetFormat,origin:from,parts,styles,assets,selectedStyles:sel.styles.map(id=>byStyle.get(id))})
}
async function verifyResourceSetMedia(p){
 for(const asset of p.assets)await maskedDecode(asset)
}
function resourceSetNames(owner,p){
 function reserve(entries,existing,nameOf){
  const used=Object.values(existing||{}),out={};
  for(const e of entries){
   const n=portableName(nameOf(e),used);
   used.push({name:n});out[e.key]=n
  }
  return out
 }
 return {parts:reserve(p.parts,owner.parts,e=>e.part.name),styles:reserve(p.styles,owner.styles,e=>e.style.name)}
}
function importNativeFrame(owner,p,planName,reserved){
 if(!maskedWorkspace(owner))portabilityError('原生框和带 PNG 的部件请选择 1440 基准的普通工程接收。');
 const entries=checkNativeFrame(p).nodes,ids=entries.map(()=>portableFresh(owner,reserved)),keys=entries.map(()=>portableFresh(owner,reserved));
 const tree=entries.map((n,i)=>{
  const item={id:ids[i],kind:n.kind,name:n.name,part:keys[i],placement:null,...clone(n.values)};
  if(i===0)item.contentFrame=true;else item.parent=ids[0];
  owner.parts[keys[i]]={name:i===0?planName:n.name,root:keys[0],source:{link:null,...(n.kind==='text'?{text:item.text}:{})}};
  return item
 });
 owner.parts[keys[0]].tree=tree
}
function prepareResourceSet(owner,p,namesPlan){
 validateResourceSet(p);
 const staged={...owner,parts:{...(owner.parts||{})},styles:{...owner.styles}};
 const reserved=new Set([owner.id,...owner.pages.flatMap(q=>[q.id,...q.layers.map(n=>n.id)]),...Object.values(staged.parts).flatMap(q=>(q.tree||q.groupTree||[]).map(n=>n.id))]);
 const styles=new Map(),assets=new Map(p.assets.map(x=>[x.key,x]));
 for(const s of p.styles){
  const id=portableFresh(staged,reserved);styles.set(s.key,id);
  staged.styles[id]={name:namesPlan.styles[s.key],kind:s.style.kind,values:clone(s.style.values)}
 }
 for(const x of p.parts){
  if(x.type==='masked-png'){
   staged.parts=prepareMaskedKit(staged,setMasked(x,assets.get(x.asset),p.origin),namesPlan.parts[x.key]);
   // Reserve identities allocated by the v2 materializer for following roots.
   for(const [k,r] of Object.entries(staged.parts)){reserved.add(k);for(const o of r.tree||[])reserved.add(o.id)}
  }else if(x.type===groupAssetType)importGroupAsset(staged,x.part,namesPlan.parts[x.key],styles,reserved);
  else if(x.type==='native-frame')importNativeFrame(staged,x.part,namesPlan.parts[x.key],reserved);
  else{
   const item=x.part.node,key=portableFresh(staged,reserved);
   const node=shape('path',0,0,item.w,item.h,{id:portableFresh(staged,reserved),rotation:item.rotation,name:item.name,pathData:clone(item.pathData),part:key,...clone(item.look)});
   if(item.own)node.own=clone(item.own);
   if(item.variants)node.variants=clone(item.variants);
   if(x.style)node.style=styles.get(x.style);
   staged.parts[key]={name:namesPlan.parts[x.key],root:key,source:{link:null},tree:[node]}
  }
 }
 validate(staged);
 return {parts:staged.parts,styles:staged.styles}
}
