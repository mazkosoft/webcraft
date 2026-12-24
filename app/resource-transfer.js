'use strict';
// Reuse m5's typed selection, exact dependencies, and fresh-key materialization.
// This deliberately narrower format is not a main-editor or legacy library bundle.
const portableFormat='webcraft-study-portable-resources-1',portableLimit=192*1024;
const portableColor=v=>typeof v==='string'&&/^(?:#[0-9a-f]{6}|transparent)$/i.test(v);
const portableHex=v=>portableColor(v)&&v!=='transparent';
const portableLabel=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=120&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
const portabilityError=(message='资源包含有不支持的字段或资源')=>{throw Error(message)};
const portableRecord=(x,keys)=>!!(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k)));
const portableNumber=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const portableRange=(min,max)=>n=>portableNumber(n,min,max);
const portableEnum=values=>v=>values.includes(v);
const portableBool=b=>typeof b==='boolean';
const portableBlend=portableEnum(['normal','multiply','screen','overlay','soft-light','difference']);
const portablePaintTypes=['fill','linear','radial','stroke','shadow','glow','blur','backdrop','tone'];
const portableStop=o=>portableRecord(o,['at','color','alpha'])&&portableNumber(o.at,1,99)&&portableHex(o.color)&&(o.alpha===undefined||portableNumber(o.alpha,0,100));
const portablePaintRules={
 type:portableEnum(portablePaintTypes),target:portableEnum(['shape']),enabled:portableBool,mode:portableBlend,alpha:portableRange(0,100),
 color:portableHex,endColor:portableHex,startAlpha:portableRange(0,100),endAlpha:portableRange(0,100),angle:portableRange(-360,720),radius:portableRange(0,1000),x:portableRange(-1000,1000),y:portableRange(-1000,1000),spread:portableRange(-1000,1000),
 width:portableRange(0,1000),pattern:portableEnum(['solid','dashed','dotted','double']),place:portableEnum(['inside','center','outer']),
 join:portableEnum(['round','miter','bevel']),cap:portableEnum(['round','butt','square']),
 midColor:portableHex,midAt:portableRange(1,99),stops:s=>Array.isArray(s)&&s.length<=8&&s.every(portableStop),cx:portableRange(0,100),cy:portableRange(0,100),rx:portableRange(10,200),ry:portableRange(10,200)
};
function portableFields(obj,rules){
 if(!portableRecord(obj,Object.keys(rules))||Object.entries(obj).some(([k,v])=>!rules[k](v)))portabilityError();
}
function portablePaint(l,shape=false){
 portableFields(l,shape===true?{...portablePaintRules,type:portableEnum([...portablePaintTypes,'inner'])}:portablePaintRules);
 if(!['type','target','enabled','mode','alpha','color','endColor','angle','radius','x','y','spread','width','pattern','place'].every(k=>Object.hasOwn(l,k))||
   Object.hasOwn(l,'midColor')!==Object.hasOwn(l,'midAt')||(l.stops&&Object.hasOwn(l,'midColor')))portabilityError('外观层或渐变色标不完整');
}
const portableLook={
 color:portableColor,opacity:portableRange(0,100),r:portableRange(0,49999),stroke:portableRange(0,1000),edge:portableColor,ink:portableColor,
 shadow:portableBool,blur:portableRange(0,1000),dx:portableRange(-1000,1000),dy:portableRange(-1000,1000),
 blend:portableBlend,paints:l=>{if(!Array.isArray(l)||l.length>24)return false;l.forEach(portablePaint);return true}
};
const portableGeometry={
 w:portableRange(1,49999),h:portableRange(1,49999),rotation:portableRange(-360,720)
};
function portableValidate(p){
 if(p?.format!==portableFormat)portabilityError('请选择用这一版导出的资源包（.wcr.json），不是旧部件包或完整工程。');
 if(!portableRecord(p,['format','origin','part','style'])||!portableLabel(p.origin)||(!p.part&&!p.style)||
  Object.hasOwn(p,'part')&&!p.part||Object.hasOwn(p,'style')&&!p.style)portabilityError();
 if(p.style){
  if(!portableRecord(p.style,['name','kind','values'])||p.style.kind!=='path'||!portableLabel(p.style.name))portabilityError('只支持可编辑的路径样式');
  portableFields(p.style.values,portableLook);
  if(!Object.keys(p.style.values).length)portabilityError('路径样式没有可交换的外观');
 }
 if(p.part){
  if(!portableRecord(p.part,['name','node','styleRef'])||!portableLabel(p.part.name)||!portableBool(p.part.styleRef)||p.part.styleRef&&!p.style)portabilityError('曲线路径的样式依赖不完整');
  const n=p.part.node;
  if(!portableRecord(n,['name','w','h','rotation','pathData','look','own','variants'])||!portableLabel(n.name)||
     !Object.entries(portableGeometry).every(([k,f])=>f(n[k])))portabilityError('曲线路径的几何或名称无效');
  if(!hasPathClosure(n.pathData)||!pathGeometry(n.pathData)||!n.pathData.commands.some(c=>c.type==='C'))portabilityError('仅支持可编辑的闭合曲线路径');
  portableFields(n.look,portableLook);
  if(!Object.hasOwn(n.look,'color')||!Object.hasOwn(n.look,'opacity')||!Object.hasOwn(n.look,'r'))portabilityError();
  if(n.own){if(!p.part.styleRef)portabilityError('找不到局部外观的样式来源');portableFields(n.own,portableLook)}
  if(n.variants){
   if(!portableRecord(n.variants,['0','1','2','3']))portabilityError('存在未知屏幕版式');
   for(const v of Object.values(n.variants))portableFields(v,{...portableGeometry,...portableLook});
  }
 }
 return p
}
const portableTrim=(value,fallback)=>String(value||fallback).trim().slice(0,120).trim()||fallback;
function portableFieldsFrom(source,rules){
 const out={};
 for(const k of Object.keys(rules))if(Object.hasOwn(source,k))out[k]=clone(source[k]);
 return out
}
function portableCurveEntry(k,p){
 return p?.root===k&&p.tree?.length===1&&p.tree[0]?.kind==='path'&&hasPathClosure(p.tree[0].pathData)&&p.tree[0]?.pathData?.commands?.some(c=>c.type==='C')
}
function portableBuild(owner,partKey,styleKey){
 if(!partKey&&!styleKey)portabilityError('先选择要带走的曲线部件或路径样式。');
 const p={format:portableFormat,origin:portableTrim(owner.name,'未命名项目')};
 if(styleKey){
  const s=owner.styles[styleKey];
  if(!s||s.kind!=='path')portabilityError('请选择项目中的路径样式。');
  p.style={name:portableTrim(s.name,'路径样式'),kind:'path',values:clone(s.values)};
 }
 if(partKey){
  const entry=owner.parts?.[partKey];
  if(!portableCurveEntry(partKey,entry))portabilityError('只支持由一枚原生曲线组成的部件。');
  const o=entry.tree[0];
  if(o.style&&o.style!==styleKey){
   const s=owner.styles[o.style];
   portabilityError(s?'请同时选中这枚曲线使用的路径样式「'+s.name+'」。':'曲线引用的路径样式不在当前项目中。');
  }
  if(o.parent||o.part!==partKey||o.clipPathRef||o.tapMotion||o.source||o.link!=null||o.local||o.mask&&o.mask!=='none'||o.maskArea||o.motion||o.flow||
     Object.keys(entry.source||{}).some(k=>k!=='link'||entry.source.link!==null))portabilityError('所选曲线还有链接、蒙版或其他资源，不能安全移入这个精简资源包。');
  const n={name:portableTrim(o.name,'曲线路径'),w:o.w,h:o.h,rotation:o.rotation,pathData:clone(o.pathData),look:portableFieldsFrom(o,portableLook)};
  if(o.own)n.own=clone(o.own);
  if(o.variants){
   n.variants={};
   for(const [d,v] of Object.entries(o.variants)){
    // Source-page placement is not transferable. Preserve only editable size/appearance.
    if(Object.keys(v).some(k=>!Object.hasOwn(portableGeometry,k)&&!Object.hasOwn(portableLook,k)&&!['x','y','placement','hidden'].includes(k)))portabilityError('曲线有暂不支持移出的屏幕设置。');
    n.variants[d]=portableFieldsFrom(v,{...portableGeometry,...portableLook})
   }
  }
  p.part={name:portableTrim(entry.name,'曲线部件'),styleRef:!!o.style,node:n};
 }
 return portableValidate(p)
}
function portableName(name,existing){
 const keys=new Set(Object.values(existing||{}).map(o=>String(o.name).normalize('NFC').toLowerCase()));
 const taken=s=>keys.has(s.normalize('NFC').toLowerCase());
 if(!taken(name))return name;
 let i=1,next;
 do{const suffix=i===1?' · 导入':' · 导入 '+i;next=name.slice(0,120-suffix.length)+suffix;i++}while(taken(next));
 return next
}
function portablePlan(owner,p){
 return {part:p.part&&portableName(p.part.name,owner.parts),style:p.style&&portableName(p.style.name,owner.styles)}
}
function portableFresh(owner,keys){
 let key;do{key=id()}while(keys.has(key)||Object.hasOwn(owner.parts||{},key)||Object.hasOwn(owner.styles,key));
 keys.add(key);return key
}
function portableMaterialize(owner,p,names){
 const keys=new Set(), styleKey=p.style&&portableFresh(owner,keys),partKey=p.part&&portableFresh(owner,keys);
 const style=styleKey&&{name:names.style,kind:'path',values:clone(p.style.values)};
 const part=partKey&&(()=>{
  const n=p.part.node,node=shape('path',0,0,n.w,n.h,{id:portableFresh(owner,keys),rotation:n.rotation,name:n.name,pathData:clone(n.pathData),part:partKey,...clone(n.look)});
  if(n.own)node.own=clone(n.own);
  if(n.variants)node.variants=clone(n.variants);
  if(p.part.styleRef)node.style=styleKey;
  return {name:names.part,root:partKey,source:{link:null},tree:[node]}
 })();
 return {partKey,part,styleKey,style}
}


// Separate v2 carrier. The normal WCP still uses its existing native component tree.
const maskedKitFormat='webcraft-study-portable-resources-2',maskedKitType='masked-png-part',maskedKitBoards=[1440,768,390];
const maskedPngBytes=1024*1024,maskedKitLimit=1450*1024,maskedRoles=['frame','path','image'];
const maskedGeometry={x:portableRange(-3800,3800),y:portableRange(-7000,7000),w:portableRange(1,3800),h:portableRange(1,7000),rotation:portableRange(-360,360)};
const maskedFrameLook={color:portableColor,r:portableRange(0,1000),opacity:portableRange(0,100),stroke:portableRange(0,120),edge:portableColor};
const maskedPaintLook={...maskedFrameLook,blend:portableBlend};
const maskedImageLook={...maskedPaintLook,fit:portableEnum(['cover','contain','fill']),focus:portableRange(0,100),focusY:portableRange(0,100)};
const maskedLooks={frame:maskedFrameLook,path:maskedPaintLook,image:maskedImageLook};
const maskedBoxFields=kind=>({...maskedGeometry,...maskedLooks[kind]});
const maskedWorkspace=p=>p?.width===1440&&p.custom==null&&!separateBoards(p);
function maskedPNG(raw){
 if(typeof raw!=='string'||raw.length<44||raw.length>4*Math.ceil(maskedPngBytes/3)||raw.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))portabilityError('图片依赖不是受支持的 PNG（最多 1 MB）。');
 const str=atob(raw);
 if(str.length>maskedPngBytes||btoa(str)!==raw||str.slice(0,8)!=='\x89PNG\r\n\x1a\n'||str.slice(8,16)!=='\0\0\0\rIHDR')portabilityError('PNG 图片格式无效。');
 const u=o=>str.charCodeAt(o)*16777216+str.charCodeAt(o+1)*65536+str.charCodeAt(o+2)*256+str.charCodeAt(o+3),w=u(16),h=u(20);
 if(w<1||h<1||w>4096||h>4096||w*h>12000000)portabilityError('PNG 图片尺寸超出限制。');
 return {str,w,h};
}
async function maskedDecode(asset){
 const {str,w,h}=maskedPNG(asset.data);let bitmap;
 try{bitmap=await createImageBitmap(new Blob([Uint8Array.from(str,c=>c.charCodeAt(0))],{type:'image/png'}));if(bitmap.width!==w||bitmap.height!==h)throw Error()}
 catch{portabilityError('无法读取唯一的 PNG 图片依赖，未导入。')}
 finally{bitmap?.close()}
}
function validateMaskedKit(p){
 if(!portableRecord(p,['format','type','origin','part','asset'])||p.format!==maskedKitFormat||p.type!==maskedKitType||!portableLabel(p.origin)||
    !portableRecord(p.part,['name','boards','frame','path','image'])||!portableLabel(p.part.name)||
    !Array.isArray(p.part.boards)||p.part.boards.length!==3||!maskedKitBoards.every((w,i)=>p.part.boards[i]===w))portabilityError('不支持这一版裁切部件包。');
 const {frame,path,image}=p.part;
 if(!portableRecord(frame,['name','states','contentFrame'])||frame.contentFrame!==true||
    !portableRecord(path,['name','states','parent','geometry'])||path.parent!=='frame'||
    !portableRecord(image,['name','states','parent','clip','asset'])||image.parent!=='frame'||image.clip!=='path')
  portabilityError('部件的画框、裁切路径与图像关系不完整。');
 if(!portableRecord(p.asset,['key','mime','data'])||p.asset.key!=='png-1'||image.asset!==p.asset.key||p.asset.mime!=='image/png')
  portabilityError('缺少部件所用的唯一 PNG 图片。');
 if(!hasPathClosure(path.geometry)||path.geometry.commands.length>130||path.geometry.commands.some(c=>!c||!['M','L','Z'].includes(c.type)))
  portabilityError('裁切源必须是一条真实闭合折线路径。');
 pathGeometry(path.geometry);
 for(const kind of maskedRoles){
  const n=p.part[kind];if(!portableLabel(n.name)||!Array.isArray(n.states)||n.states.length!==3)portabilityError('部件版式信息不完整。');
  for(const state of n.states){
   portableFields(state,maskedBoxFields(kind));
   if(![...Object.keys(maskedGeometry),'color','opacity','r',...(kind==='image'?['fit']:[])].every(k=>Object.hasOwn(state,k))||
      kind==='frame'&&(state.x!==0||state.y!==0||state.rotation!==0||state.color!=='transparent'))
    portabilityError('部件的本地几何或外观不完整。');
  }
 }
 maskedPNG(p.asset.data);return p
}
function maskedEntry(owner,key){
 const p=owner.parts?.[key],t=p?.tree;
 if(!maskedWorkspace(owner)||p?.root!==key||!Array.isArray(t)||t.length!==3||!maskedRoles.every((k,i)=>t[i]?.kind===k))return null;
 const [frame,path,image]=t;
 if(frame.part!==key||frame.parent!=null||frame.contentFrame!==true||path.parent!==frame.id||image.parent!==frame.id||
    !hasPathClosure(path.pathData)||!path.pathData.commands.every(o=>o?.type!=='C')||!image.clipPathRef||!pathRefShape(image.clipPathRef)||image.clipPathRef.id!==path.id||
    new Set(t.map(o=>o.id)).size!==3||new Set(t.map(o=>o.part)).size!==3||!t.every(o=>owner.parts[o.part]?.root===key)||
    typeof image.source!=='string'||!image.source.startsWith('data:image/png;base64,')||owner.parts[image.part].source?.source!==image.source)
  return null;
 return t
}
function buildMaskedKit(owner,key){
 const t=maskedEntry(owner,key);if(!t||owner!==doc)portabilityError('这个部件不符合完整裁切包的范围。');
 const [frame,path,image]=t;
 const box=(o,d)=>{
  const f=rawResolved(frame,d),v=rawResolved(o,d);
  return {...portableFieldsFrom(v,maskedLooks[o.kind]),w:v.w,h:v.h,rotation:v.rotation,x:round(v.x-f.x),y:round(v.y-f.y)};
 };
 const node=(o,fallback,more)=>({name:portableTrim(o.name,fallback),states:[0,1,2].map(d=>box(o,d)),...more});
 for(const o of t){
  const k=o.kind;
  const extras=k==='frame'?['contentFrame']:k==='path'?['pathData']:['source','clipPathRef','mask'];
  if(!portableRecord(o,[...Object.keys(maskedBoxFields(k)),'id','kind','name','parent','part','variants','placement',...extras])||
     o.placement!=null||o.mask!==undefined&&o.mask!=='round'&&o.mask!=='none')
    portabilityError('此部件含本包无法保留的局部关联或外观。');
  const tied=owner.parts[o.part].source;
  if(!portableRecord(tied,k==='image'?['source','link']:['link'])||tied.link!=null)portabilityError('此部件还关联了来源页面或外部资料。');
  if(o.variants){
   if(!portableRecord(o.variants,['0','1','2']))portabilityError('暂不携带自定义版式。');
   for(const state of Object.values(o.variants)){
    if(!portableRecord(state,[...Object.keys(maskedBoxFields(k)),'placement',...(k==='image'?['mask']:[])])||
       state.placement!=null||state.mask!==undefined&&state.mask!=='round'&&state.mask!=='none')
     portabilityError('这个部件仍依赖来源位置或不支持的版式。');
   }
  }
 }
 return validateMaskedKit({format:maskedKitFormat,type:maskedKitType,origin:portableTrim(owner.name,'未命名项目'),part:{
  name:portableTrim(owner.parts[key].name,'路径裁切部件'),boards:maskedKitBoards.slice(),
  frame:node(frame,'自由画框',{contentFrame:true}),path:node(path,'闭合路径',{parent:'frame',geometry:clone(path.pathData)}),
  image:node(image,'PNG 图片',{parent:'frame',clip:'path',asset:'png-1'})
 },asset:{key:'png-1',mime:'image/png',data:image.source.slice('data:image/png;base64,'.length)}});
}
function prepareMaskedKit(owner,p,name){
 if(!maskedWorkspace(owner))portabilityError('请在 1440 基准的普通工程中接收此部件。');
 validateMaskedKit(p);
 const reserved=new Set([owner.id,...owner.pages.flatMap(q=>[q.id,...q.layers.map(o=>o.id)]),...Object.values(owner.parts||{}).flatMap(q=>(q.tree||[]).map(o=>o.id))]);
 const keys=Object.fromEntries(maskedRoles.map(k=>[k,portableFresh(owner,reserved)]));
 const ids=Object.fromEntries(maskedRoles.map(k=>[k,portableFresh(owner,reserved)]));
 const src='data:image/png;base64,'+p.asset.data,parts={...(owner.parts||{})};
 const tree=maskedRoles.map(kind=>{
  const n=p.part[kind],o={id:ids[kind],kind,name:n.name,part:keys[kind],...clone(n.states[0]),
   variants:{1:clone(n.states[1]),2:clone(n.states[2])},placement:null};
  if(kind==='frame')o.contentFrame=true;
  else o.parent=ids.frame;
  if(kind==='path')o.pathData=clone(n.geometry);
  if(kind==='image'){o.source=src;o.clipPathRef={id:ids.path}}
  parts[keys[kind]]={name:kind==='frame'?name:n.name,root:keys.frame,source:{link:null,...(kind==='image'?{source:src}:{})}};
  return o
 });
 parts[keys.frame].tree=tree;
 if(!maskSourceShape(tree[1])||!pathRefShape(tree[2].clipPathRef)||tree[2].clipPathRef.id!==tree[1].id)portabilityError('裁切关系无法重建。');
 validate({...owner,parts});
 return parts
}

// Only in the real project library; no auto place, publish, or other output.
let portableRead=null,portableReview=null;
const portableOpenAllowed=()=>!!doc&&!bench&&!partEdit&&!master&&!preview;

function portableExportUI(){
 const pieces=Object.entries(doc.parts||{}).flatMap(([k,p])=>{
  if(p.root!==k)return [];
  const type=resourceMemberType(doc,k);
  if(!p.figureSlot&&!type)return [];
  const navigation=type==='native-frame'&&nativeFrameSiteNavigation(doc,k);
  return [[k,{name:p.name,figureSlot:!!p.figureSlot,navigation,type}]]
 });
 const groups=pageGroups().map(g=>{
  const key=groupChoicePrefix+g.id;
  try{
   const asset=groupAssetSource(doc,key);
   return [key,{name:asset.name+' · '+asset.nodes.length+' 层 · 组内三屏排版'}]
  }catch(e){return [key,{name:g.name+' · '+e.message,unavailable:true}]}
 });
 const allStyles=Object.entries(doc.styles),styles=allStyles.filter(([,s])=>portableStyleKind(s.kind));
 const excludedParts=Object.entries(doc.parts||{}).filter(([k,p])=>p.root===k&&!p.figureSlot&&!resourceMemberType(doc,k));
 const unknown=allStyles.length-styles.length,excluded=excludedParts.length+unknown;
 const boundary=excluded?'<small class="hint">另有 '+excluded+' 项暂不能完整带走。复杂层级或依赖请使用工程副本保留。</small>':'';
 const row=(rows,name,title,empty)=>'<fieldset class="transferChoices"><legend>'+title+'</legend>'+rows.map(([k,o])=>
  '<label><input type="checkbox" name="'+name+'" value="'+esc(k)+'"'+(o.figureSlot||o.unavailable||o.navigation?' disabled':'')+'><span>'+esc(o.name)+(o.figureSlot?' · 资源包不支持图件位':'')+(o.type==='masked-png'?' · 含 PNG 裁切':'')+(o.navigation?'<small class="transferChoiceReason">站内链接需用工程副本保留。</small>':'')+'</span></label>').join('')+
  (rows.length?'':'<p>'+empty+'</p>')+'</fieldset>';
 return '<p>选择要带走的部件或样式，所用材质随件带走。'+(groups.length?'普通组保留子层和组内的桌面、平板和手机相对排版，不保留站内结构关联。':'')+'不含网页，不与源工程联动。</p>'+
  '<form id="resourceExport" class="transferList">'+(groups.length?row(groups,'resourcePart','本页普通组',''):'')+row(pieces,'resourcePart','部件','没有符合条件的部件')+
  row(styles,'resourceStyle','视觉样式','没有可导出的路径或形状样式')+'</form>'+boundary+
  '<p id="resourceSelectionSummary" role="status">尚未选择资源。</p>'+
  '<footer>'+B('makeResourcePack','file-down','下载所选资源包','primary','','disabled')+'</footer>'
}
function syncPortableExport(form){
 const submit=$('[data-a=makeResourcePack]',modal),summary=$('#resourceSelectionSummary',modal);
 if(!submit||!summary)return;
 const selected=resourceSelection(form),total=selected.parts.length+selected.styles.length;
 const error=$('#deliveryError');if(error)error.textContent='';
 submit.disabled=!total;
 if(!total){summary.textContent='尚未选择资源。';return}
 try{
  const needs=resourceNeeds(doc,selected),extra=needs.styles.filter(k=>!selected.styles.includes(k)).map(k=>doc.styles[k].name);
  summary.textContent='已选 '+selected.parts.length+' 个部件、'+selected.styles.length+' 种样式。'+
   ((extra.length||needs.imageCount)?'随件依赖：'+[extra.join('、'),needs.imageCount?needs.imageCount+' 张 PNG':''].filter(Boolean).join('；')+'。':'没有额外资源。');
 }catch(e){submit.disabled=true;summary.textContent=e.message}
}
async function downloadPortable(el){
 const form=$('#resourceExport');if(!form||el.disabled||!portableOpenAllowed())return;
 try{
  const owner=doc,revision=rev,selection=resourceSelection(form),pack=formatResourceSelection(owner,selection);
  const bundle=pack.format===resourceSetFormat,masked=pack.format===maskedKitFormat;
  const file=new Blob([JSON.stringify(pack)],{type:'application/json'});
  if(file.size>(bundle?resourceSetLimit:masked?maskedKitLimit:portableLimit))portabilityError('资源包超出大小限制。请取消勾选部分资源后再试。');
  if(masked||bundle&&pack.assets.length){
   el.disabled=true;try{if(bundle)await verifyResourceSetMedia(pack);else await maskedDecode(pack.asset)}finally{if(el.isConnected)syncPortableExport(form)}
   if(doc!==owner||rev!==revision||!modal.open||form!==$('#resourceExport')||!el.isConnected||!sameField(selection,resourceSelection(form)))return;
  }
  download(file,titleSafe()+'.wcr.json');modal.close()
 }catch(e){showOutError(e)}
}
function portableReturn(job){
 const owner=job?.owner;portableReview=null;
 if(doc===owner&&modal.open)modal.close();
 if(doc===owner)$('#left [data-a=importResourcePack]')?.focus({preventScroll:true})
}

function showPortableReview(owner,revision,pack){
 const bundle=pack.format===resourceSetFormat,masked=pack.format===maskedKitFormat;
 const job={owner,revision,pack,names:bundle?resourceSetNames(owner,pack):portablePlan(owner,pack)};portableReview=job;
 const line=(label,oldName,name)=>'<li><small>'+label+'</small><strong>'+esc(name)+'</strong>'+(oldName!==name?'<span>保留现有「'+esc(oldName)+'」，此项另存。</span>':'')+'</li>';
 const list=bundle?pack.parts.map(x=>line(x.type===groupAssetType?'普通组 · '+x.part.nodes.length+' 层':'可编辑部件',x.part.name,job.names.parts[x.key])).join('')+
  pack.styles.map(x=>line(x.style.kind==='path'?(pack.selectedStyles.includes(x.key)?'已选路径样式':'随附路径样式'):'形状外观样式',x.style.name,job.names.styles[x.key])).join(''):
  (pack.part?line(masked?'可编辑部件':'曲线部件',pack.part.name,job.names.part):'')+(pack.style?line('路径样式',pack.style.name,job.names.style):'');
 const relation=bundle?((pack.assets.length?'<p>随附 '+pack.assets.length+' 张必要 PNG。</p>':'')+
  (pack.parts.some(x=>x.type===groupAssetType)?'<p>保留组内的桌面、平板和手机相对排版。在「所有屏幕」放置独立组，可逐层编辑。材质在本工程内共享，直接改色只改所选层。</p>':'')+
  (pack.parts.some(x=>x.style)?'<p>包内相同的共享样式仍共用一份，不使用接收工程里的同名样式。</p>':'')+
  '<p>整套加入当前工程的资源库，仍可分别编辑。不含网页、不自动放到页面，也不与源工程联动。</p>'):
  (pack.part?.styleRef?'<p>新曲线继续关联包内样式，不使用接收工程里的同名样式。</p>':'')+
  (masked?'<p>导入为独立可编辑的部件，含 1 张图片和裁切路径，不含原网页。不在页面放置。</p>':'<p>只加入当前工程的资源，不会在页面上放置对象。</p>');
 dialog(dialogHead(bundle?'导入所选资源':masked?pack.part.name:'导入资源包')+'<div class="transferReview"><dl><dt>包内标注来源</dt><dd>'+esc(pack.origin)+'</dd><dt>加入当前工程</dt><dd>'+esc(owner.name)+'</dd></dl><ul>'+list+'</ul>'+relation+'</div><footer>'+B('cancelResourcePack','','取消')+
   B('confirmResourcePack','plus',masked?'导入到部件库':'加入资源库','primary')+'</footer>');
 $('[data-a=cancelResourcePack]',modal)?.focus()
}
function confirmPortable(){
 const job=portableReview;
 if(!job||!portableOpenAllowed()||job.owner!==doc||job.revision!==rev||!modal.open||!$('.transferReview',modal)){
  if(job)portableReturn(job);return
 }
 if(job.pack.format===resourceSetFormat){
  let next;try{next=prepareResourceSet(doc,job.pack,job.names)}catch(error){portableReturn(job);notice(error.message);return}
  portableReturn(job);change(()=>{doc.parts=next.parts;doc.styles=next.styles});$('#left [data-a=importResourcePack]')?.focus({preventScroll:true});notice('所选资源已整套加入当前工程');return
 }
 if(job.pack.format===maskedKitFormat){
  let next;try{next=prepareMaskedKit(doc,job.pack,job.names.part)}catch(error){portableReturn(job);notice(error.message);return}
  portableReturn(job);change(()=>{doc.parts=next});$('#left [data-a=importResourcePack]')?.focus({preventScroll:true});notice('已导入到当前部件库');return
 }
 const {partKey,part,styleKey,style}=portableMaterialize(doc,job.pack,job.names);
 // Build and validate while staging. Only this point adds resources, in one undo step.
 portableReturn(job);
 change(()=>{
  if(style)doc.styles[styleKey]=style;
  if(part)(doc.parts??={})[partKey]=part;
 });
 $('#left [data-a=importResourcePack]')?.focus({preventScroll:true});
 notice('已加入当前工程的资源库')
}
function portableAction(a,el){
 if(a==='makeResourcePack'){downloadPortable(el);return true}
 if(a==='importResourcePack'){
  if(portableOpenAllowed()&&!modal.open){
   portableRead={owner:doc,revision:rev};
   $('#resourcePackage').click()
  }
  return true
 }
 if(a==='cancelResourcePack'){portableReturn(portableReview);return true}
 if(a==='confirmResourcePack'){confirmPortable();return true}
 return false
}
$('#resourcePackage').addEventListener('change',async e=>{
 const handoff=portableRead,f=e.target.files[0];e.target.value='';
 if(!handoff||!f)return;
 const current=()=>portableRead===handoff&&doc===handoff.owner&&rev===handoff.revision&&portableOpenAllowed()&&!modal.open;
 try{
  if(!current())return;
   if(f.size>resourceSetLimit)portabilityError('资源包超出大小限制。请检查是否选对文件。');
  let raw;
  try{raw=JSON.parse(await f.text())}catch{portabilityError('无法读取此资源包。请选择这一版导出的 .wcr.json 文件。')}
   const bundle=raw?.format===resourceSetFormat,masked=raw?.format===maskedKitFormat;
  if(f.size>(bundle?resourceSetLimit:masked?maskedKitLimit:portableLimit))portabilityError('资源包超出该格式的大小限制。请检查是否选对文件。');
  const p=bundle?validateResourceSet(raw):masked?validateMaskedKit(raw):portableValidate(raw);
  if((masked||bundle&&p.parts.some(x=>x.type!=='curve'))&&!maskedWorkspace(handoff.owner))portabilityError('请在 1440 基准的普通工程中接收这些部件。');
  if(bundle)await verifyResourceSetMedia(p);
  if(masked)await maskedDecode(p.asset);
  if(current())showPortableReview(handoff.owner,handoff.revision,p)
 }catch(err){
  if(current()){
   dialog(dialogHead('无法导入资源包')+'<p role="alert">'+esc(err.message)+'</p><footer>'+B('cancel','','返回资源库','primary')+'</footer>');
   $('[data-a=cancel]:last-child',modal)?.focus()
  }
 }finally{if(portableRead===handoff)portableRead=null}
});
document.addEventListener('change',e=>{if(e.target.form?.id==='resourceExport')syncPortableExport(e.target.form)});
modal.addEventListener('close',()=>{
 if(modal.open)return;
 if(portableReview){const job=portableReview;portableReview=null;if(doc===job.owner)$('#left [data-a=importResourcePack]')?.focus({preventScroll:true})}
});

