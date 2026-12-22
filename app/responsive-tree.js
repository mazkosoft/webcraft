'use strict';
// A role is stored on its own real frame. This restricted first format never
// guesses roles, siblings, alignment or breakpoint intent from coordinates.
const treeRule='responsiveTreeRule',treeDevice=[0,1,2],treeRoles=['root','nav','main','aside'];
const treeBad='这组画框不符合两层随排版的结构；原布局未改。';
const treeScopeHint='随排版的顺序与框规则各屏共用。';
const treeReadonly='随排版画框暂不能换上级或拆散，已保存的结构没变。';
const treeChildren=(p,o)=>p.layers.filter(n=>n.parent===o.id);
const treeFields={root:['role','maxWidth','switchAt','gap'],nav:['role','track','switchAt','gap'],main:['role','gap'],aside:['role','track','gap']};
const treeNumber=(n,l,r)=>Number.isFinite(n)&&n>=l&&n<=r;
function treeRuleValid(c){
 const keys=Object.hasOwn(treeFields,c?.role)?treeFields[c.role]:null;if(!keys||Object.keys(c).length!==keys.length||!keys.every(k=>Object.hasOwn(c,k)))return false;
 return treeNumber(c.gap,0,64)&&(!Object.hasOwn(c,'maxWidth')||treeNumber(c.maxWidth,160,2400))&&
   (!Object.hasOwn(c,'track')||treeNumber(c.track,96,420))&&(!Object.hasOwn(c,'switchAt')||Number.isInteger(c.switchAt)&&treeNumber(c.switchAt,160,1440))
}
function treeNative(o,frame=false){
 if(!o||o.part||o.style||o.own||o.local||o.role||o.desktopPart||o.phonePart||o.staticBoard!=null||o.flow||o.frameAxis||
  frame&&(o.kind!=='frame'||!o.contentFrame))return false;
 return [o,...Object.values(o.variants||{})].every(v=>v&&!v.hidden&&!v.rotation&&!v.motion&&!v.tapMotion&&!v.visitorToggle&&!v.nativePressFill&&!v.clipPathRef&&!v.maskArea&&
  (!v.mask||v.mask==='none')&&!v.placement?.id&&!v.paints&&!v.stroke&&!v.shadow&&!v.frameAxis&&!v.flow&&!v.stackGap&&(!frame||v.link==null))
}
function treeFrameShape(p,root){
 if(root?.parent||!treeNative(root,true)||!p.layers?.includes(root))return null;
 const direct=treeChildren(p,root);if(direct.length!==3||direct.some(n=>!treeNative(n,true)))return null;
 const lists=direct.map(x=>treeChildren(p,x)),family=[root,...direct,...lists.flat()],idset=new Set(family.map(n=>n.id));
 if(idset.size!==family.length||p.layers.filter(n=>idset.has(n.id)).length!==family.length)return null;
 if(p.groups?.some(g=>g.members?.some(k=>idset.has(k))))return null;
 if(p.layers.some(n=>!idset.has(n.id)&&[n,...Object.values(n.variants||{})].some(v=>v&&(idset.has(v.placement?.id)||idset.has(v.clipPathRef?.id)||idset.has(v.tapMotion?.target)||v.visitorToggle?.targets?.some(k=>idset.has(k))))))return null;
 return {root,direct,lists,family,idset};
}
const treeNativeLeafShape=(p,o)=>treeNative(o)&&!Object.hasOwn(o,treeRule)&&!treeChildren(p,o).length;
function treeNativeLeaf(p,o){return treeNativeLeafShape(p,o)&&
 (o.kind==='text'&&typeof o.text==='string'&&o.text.trim()||o.kind==='image'&&/^(?:signal|paper|data:image\/png;base64,)/i.test(o.source||''));
}

// Exactly one extra authored level, confined to the role the author chose as
// sidebar. Ordinary treeNative/treeNativeLeaf and the other roles stay strict.
const treeSideField='responsiveSideWindows',treeSideBlock='侧栏三窗口尚未通过更窄访客宽度验证，暂不支持网站导出。请保留可编辑工程。';
const treeSideGutterOK=k=>k==='standard'||k==='compact';
const treeSidePolicyOK=k=>treeSideGutterOK(k)||!!(k&&typeof k==='object'&&!Array.isArray(k)&&
 Object.keys(k).every(x=>['gutters','shrink','pin','reading','titleReading','textReading','textStack'].includes(x))&&treeSideGutterOK(k.gutters)&&typeof k.shrink==='boolean'&&
 (!Object.hasOwn(k,'reading')||k.reading==='vertical'&&k.shrink&&k.pin?.below==='after-text')&&
   (!Object.hasOwn(k,'titleReading')||treeTitleDecisionOK(k.titleReading)||Array.isArray(k.titleReading)&&
    k.titleReading.length>=1&&k.titleReading.length<=2&&new Set(k.titleReading.map(n=>n?.page)).size===k.titleReading.length&&
    k.titleReading.every(n=>treeTitleDecisionOK(n)&&Array.isArray(n.rows)))&&
   (!Object.hasOwn(k,'textReading')||k.textReading==='vertical'&&k.gutters==='compact'&&!k.shrink&&!k.pin&&!k.reading)&&
   (!Object.hasOwn(k,'textStack')||k.textStack===true&&!k.shrink&&!k.pin&&!k.reading)&&
   (k.shrink||Object.hasOwn(k,'pin')||Object.hasOwn(k,'titleReading')||Object.hasOwn(k,'textReading')||k.textStack===true)&&(!Object.hasOwn(k,'pin')||!!(k.pin&&typeof k.pin==='object'&&!Array.isArray(k.pin)&&
 Object.keys(k.pin).every(x=>['id','right','below'].includes(x))&&Object.hasOwn(k.pin,'id')&&typeof k.pin.id==='string'&&
 Object.hasOwn(k.pin,'right')&&treeNumber(k.pin.right,0,96)&&(!Object.hasOwn(k.pin,'below')||k.pin.below==='after-text'))));
const treeSideGutters=k=>typeof k==='string'?k:k?.gutters;
const treeSideMake=(gutters,shrink,pin,reading,titleReading)=>shrink||pin||titleReading?
 {gutters,shrink,...(pin?{pin}:{}),...(reading==='vertical'&&shrink&&pin?.below==='after-text'?{reading}:{}),...(titleReading?{titleReading}:{})}:gutters;
const sideFrameKeys=new Set('id kind parent name x y w h r opacity rotation color hidden locked contentFrame placement variants'.split(' '));
const sideTextKeys=new Set([...sideFrameKeys,'text','size','weight','lh','spacing','font','align','pointFit','paragraph','underline','italic','bg','link']);
// The protected source owns one explicit linked-title decision. The title
// keeps its real layer; neither its normal author geometry nor any variant is rewritten.
const treeLinkedTitleKeys=new Set([...sideTextKeys,'name','edge']);
const treeLinkedId=s=>typeof s==='string'&&/^[a-z0-9-]{1,90}$/i.test(s);
function treeGalleryDecisionOK(k){
 if(!k||Object.keys(k).sort().join(',')!=='gallery,id,page,rows'||!treeLinkedId(k.page)||!treeLinkedId(k.id)||
  !Array.isArray(k.gallery)||k.gallery.length<2||k.gallery.length>4||!Array.isArray(k.rows)||
  k.rows.length!==k.gallery.length+2||k.rows[0]!==k.id||!k.rows.every(treeLinkedId))return false;
 const ids=new Set([k.id,k.rows.at(-1)]);
 if(ids.size!==2)return false;
 for(const [i,f] of k.gallery.entries()){
  if(!f||Object.keys(f).sort().join(',')!=='card,linkLayer,photo'||k.rows[i+1]!==f.card)return false;
  for(const v of [f.card,f.photo,f.linkLayer]){if(!treeLinkedId(v)||ids.has(v))return false;ids.add(v)}
 }
 return true
}
function treeTitleDecisionOK(k){
 if(treeGalleryDecisionOK(k))return true;
 return !!(k&&typeof k==='object'&&!Array.isArray(k)&&treeLinkedId(k.id)&&treeLinkedId(k.page)&&
  (Object.keys(k).sort().join(',')==='id,page'||['id,page,rows','id,page,photo,rows'].includes(Object.keys(k).sort().join(','))&&
   Array.isArray(k.rows)&&k.rows.length>=2&&k.rows.length<=4&&new Set(k.rows).size===k.rows.length&&k.rows[0]===k.id&&k.rows.every(treeLinkedId)&&
   (!Object.hasOwn(k,'photo')||treeLinkedId(k.photo)&&k.rows.length===4&&[1,2].includes(k.rows.indexOf(k.photo)))));
}
function treeOrdinaryDetailDecisionOK(k){
 if(!Object.hasOwn(k||{},'secondary'))return treeTitleDecisionOK(k)&&!!k?.photo;
 return !!(Object.keys(k).sort().join(',')==='id,page,photo,rows,secondary'&&[k.id,k.page,k.photo,k.secondary].every(treeLinkedId)&&
  Array.isArray(k.rows)&&k.rows.length===5&&new Set(k.rows).size===5&&k.rows.every(treeLinkedId)&&k.rows[0]===k.id&&
  [1,2].includes(k.rows.indexOf(k.photo))&&k.rows.slice(3).includes(k.secondary));
}
function treeTitleStoredDecision(root,p){
 const all=root?.[treeSideField]?.titleReading;
 return Array.isArray(all)?all.find(k=>k.page===p.id):all;
}
function treeThreeLinkSource(project,root){
 const home=project.pages[0],t=home?.layers.includes(root)&&treeDescribe(home,root,true,project.pages.length);
 return !!(t&&treeThreeNavFamily(t.lists[0],t.sideWindows,project.pages.length));
}
function treeSideTitleSource(project,p){
 if(!hasResponsiveSideWindows(project)||project.custom||!p||!project.pages.includes(p))return null;
 const index=project.pages.indexOf(p);
 for(const home of project.pages){
  if(home===p)continue;
  const root=home.layers.find(n=>Object.hasOwn(n,treeSideField)),t=root&&treeDescribe(home,root,true,project.pages.length);
  if(!t?.sideWindows||!t.family.some(o=>o.kind==='text'&&o.link===index))continue;
  return root
 }
 return null
}
function treeSideTitleCheck(project,p){
 const root=treeSideTitleSource(project,p);
 if(!root)return ordinaryGalleryPageCheck(project,p);
 if(p.layers.length>1||treeThreeLinkSource(project,root))return treeSideTargetCheck(project,p,root);
 const title=p.layers[0],key=treeTitleStoredDecision(root,p);
 const pick={root,title,key,active:key?.page===p.id&&key.id===title?.id,reason:''};
 pick.reason=p.layers.length!==1||title?.kind!=='text'||title.parent||
  !treeNativeLeaf(p,title)||p.groups?.length||title.locked||title.link!=null?
  '这里只接受一个未分组、没有额外效果的原生标题。':
  Object.values(title.variants||{}).some(v=>Object.keys(v||{}).length)?
  '已有本端位置、字号或外观设置；不会替换。':
  !treeLinkedId(p.id)||!treeLinkedId(title.id)||!Object.keys(title).every(k=>treeLinkedTitleKeys.has(k))||
  !treeNumber(title.size,12,96)||!treeNumber(title.lh??title.size*1.2,12,160)||
  !treeNumber(title.w,1,2400)||!treeNumber(title.x,0,2400)||!treeNumber(title.y,0,1200)||title.opacity!==100||
  !treeNumber(title.spacing??0,-20,40)||!treeNumber(title.weight??400,100,900)||
  !/^#[\da-f]{6}$/i.test(title.color)||!/^#[\da-f]{6}$/i.test(p.bg)||!/^[a-z0-9 _-]{1,40}$/i.test(title.font||"Arial")||
  ![undefined,"left","center","right"].includes(title.align)||
  title.bg&&title.bg!=='transparent'||p.sizes&&Object.keys(p.sizes).length||
  title.text.length>64||/[\n\r]/.test(title.text)?
  '标题、页面尺寸或文字外观不在此窄宽验证范围。':
  key&&!pick.active?'已为另一标题设置过窄宽阅读。':'';
 return pick
}
const treePortfolioImageKeys=new Set([...sideFrameKeys,'source','fit','focus','focusY']);
const treePortfolioImageVariantKeys=new Set('x y w h fit focus focusY placement'.split(' '));
const treeOrdinaryImageVariantKeys=new Set([...treePortfolioImageVariantKeys,'r']);
// Reuse the editor's finite native radius on the current raster crop only.
const treeTargetPhotoRadius=(v,ordinary)=>ordinary?v.r===undefined||treeNumber(v.r,0,1000):!v.r;
const treeTargetPhotoVariants=ordinary=>ordinary?treeOrdinaryImageVariantKeys:treePortfolioImageVariantKeys;
function treeOrdinaryPhotoIssue(o){
 const label=treePortfolioLabel(o);
 if(!treeTargetRaster(o))return label+'不是受支持的普通本地静态图片（PNG、JPEG 或 WebP）。保留原图，未生成。';
 if(![o,...Object.values(o.variants||{})].every(v=>v&&treeTargetPhotoRadius(v,true)))return label+'的原生圆角超出可保留范围。保留原图，未生成。';
 return label+'的外观或图层结构超出此排版的支持范围；请检查蒙版、关联或其他效果。保留原图，未生成。';
}
const treePortfolioTextVariantKeys=new Set('x y w h size lh paragraph pointFit placement'.split(' '));
// Only three-page native target images use this typed raster contract. The
// ordinary editor and all legacy serializers retain the formats they already use.
const treeRasterCache=new WeakMap(),treeRasterExtensions={png:'png',jpeg:'jpeg',webp:'webp'};
const treeRasterName=(index,a)=>'assets/image-'+index+'.'+a.ext;
function treeRasterJPEG(b,v){
 if(b[0]!==255||b[1]!==216)return null;
 let i=2,frame=null,scan=false;
 while(i<b.length){
  if(b[i++]!==255)return null;
  while(b[i]===255)i++;
  const marker=b[i++];
  if(marker===217)return scan&&i===b.length?frame:null;
  if(i+2>b.length)return null;
  const n=v.getUint16(i),end=i+n;
  if(n<2||end>b.length)return null;
  if(marker===192||marker===194){
   if(frame||n<11||b[i+2]!==8)return null;
   const components=b[i+7];
   if(![1,3,4].includes(components)||n!==8+3*components)return null;
   frame=[v.getUint16(i+5),v.getUint16(i+3)];
  }else if(marker===218){
   if(!frame||n<8||n!==6+2*b[i+2])return null;
   let j=end,data=false;
   while(j<b.length){
    if(b[j++]!==255){data=true;continue}
    const mark=j-1;while(b[j]===255)j++;
    const code=b[j];
    if(code===0){data=true;j++;continue}
    if(code>=208&&code<=215){j++;continue}
    j=mark;break
   }
   if(!data||j>=b.length)return null;
   scan=true;i=j;continue
  }else if(marker===226&&n>=6&&v.getUint32(i+2)===0x4d504600)return null; // MPO/MPF is not one photo
  else if(!(marker>=224&&marker<=239||[196,219,221,254].includes(marker)))return null;
  i=end
 }
 return null
}
function treeRasterWebP(b,v){
 const tag=i=>String.fromCharCode(...b.subarray(i,i+4));
 if(tag(0)!=='RIFF'||tag(8)!=='WEBP'||v.getUint32(4,true)!==b.length-8)return null;
 const u24=i=>b[i]+256*b[i+1]+65536*b[i+2], seen=new Set();
 let i=12,canvas=null,size=null,flags=0;
 while(i+8<=b.length){
  const chunk=tag(i),n=v.getUint32(i+4,true),p=i+8,end=p+n,next=end+(n&1);
  if(next>b.length||n===0||seen.has(chunk)||n%2&&b[end]!==0)return null;
  seen.add(chunk);
  if(chunk==='VP8X'){
   if(i!==12||n!==10||b[p]&0xc3||b[p+1]||b[p+2]||b[p+3])return null;
   flags=b[p];canvas=[1+u24(p+4),1+u24(p+7)];
  }else if(chunk==='VP8 '){
   if(size||n<10||b[p]&1||b[p+3]!==157||b[p+4]!==1||b[p+5]!==42)return null;
   size=[v.getUint16(p+6,true)&16383,v.getUint16(p+8,true)&16383];
  }else if(chunk==='VP8L'){
   if(size||n<5||b[p]!==47)return null;
   const bits=v.getUint32(p+1,true);
   if(bits>>>29)return null;
   size=[1+(bits&16383),1+((bits>>>14)&16383)];
  }else if(!canvas||!['ALPH','EXIF','ICCP','XMP '].includes(chunk)||chunk==='ALPH'&&size)return null;
  i=next
 }
 if(i!==b.length||!size||!canvas&&seen.size!==1||canvas&&size.some((n,k)=>n!==canvas[k])||
   Boolean(flags&32)!==seen.has('ICCP')||Boolean(flags&8)!==seen.has('EXIF')||Boolean(flags&4)!==seen.has('XMP ')||
   seen.has('ALPH')&&(!(flags&16)||!seen.has('VP8 '))||flags&16&&seen.has('VP8 ')&&!seen.has('ALPH'))return null;
 return size
}
function treeTargetRaster(o){
 const source=o?.source;
 if(typeof source!=='string'||source.length>16*1024*1024)return null;
 const last=treeRasterCache.get(o);if(last?.source===source)return last.asset;
 let asset=null;
 try{
  const m=/^data:image\/(png|jpeg|webp);base64,((?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?)$/i.exec(source);
  if(m?.[2]?.length){
   const mime=m[1].toLowerCase(),raw=atob(m[2]);
   if(btoa(raw)!==m[2]||raw.length<12||raw.length>12000000)throw Error('noncanonical raster');
   const bytes=mime==='png'?v1PNGBytes(source):Uint8Array.from(raw,c=>c.charCodeAt(0));
   const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   let size;
   if(mime==='png'){
    size=[view.getUint32(16),view.getUint32(20)];
    for(let i=8;i+12<=bytes.length;i+=12+view.getUint32(i)){
     const typ=view.getUint32(i+4);if(typ===0x6163544c||typ===0x6663544c||typ===0x66644154){size=null;break}
    }
   }else size=mime==='jpeg'?treeRasterJPEG(bytes,view):treeRasterWebP(bytes,view);
   if(size&&size.every(n=>n>0&&n<=8192)&&size[0]*size[1]<=32000000)
    asset={ext:treeRasterExtensions[mime],mime:'image/'+mime,bytes,size,key:'data:image/'+mime+';base64,'+m[2]}
  }
 }catch{}
 treeRasterCache.set(o,{source,asset});return asset
}
const treePortfolioLabel=o=>'「'+itemName(o).slice(0,28)+'」';
// Only the existing single native text-link component may participate in ordinary
// reading. Its definition contributes text and href, never its original geometry.
function treeOrdinaryLinkPart(project,o){
 if(o.kind!=='text'||o.style||o.own||!treeLinkedId(o.part)||!project.parts||!Object.hasOwn(project.parts,o.part))return null;
 const k=o.part,def=project.parts[k];
 if(!def||def.root!==k||Object.keys(def).sort().join(',')!=='name,root,source,tree'||!Array.isArray(def.tree)||def.tree.length!==1)return null;
 const [source]=def.tree,fields=new Set(['text','link']);
 const nativeData=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>fields.has(k));
 if(source?.kind!=='text'||source.part!==k||source.parent||source.locked||!treeLinkedId(source.id)||source.opacity!==100||source.r||source.bg&&source.bg!=='transparent'||
   !treeNative({...source,part:undefined})||Object.keys(source).some(k=>k!=='part'&&!treeLinkedTitleKeys.has(k))||
   !nativeData(def.source)||Object.keys(def.source).length!==2||o.local!=null&&!nativeData(o.local))return null;
 const linked=componentValues(o,project),live={...o,...linked};delete live.part;delete live.local;
 const validLink=v=>typeof v.text==='string'&&v.text.trim()&&v.text.length<=400&&Number.isInteger(v.link)&&!!project.pages[v.link];
 return validLink(def.source)&&validLink(linked)&&treeNative(live)?live:null
}
// Validate the effective shared typography without changing the layer or style.
// This adapter belongs to ordinary responsive text, not frames or components.
function treeOrdinaryReadingText(project,o){
 if(o?.part)return treeOrdinaryLinkPart(project,o);
 if(!o?.style)return o;
 if(o.kind!=='text'||!project.styles||!v1PlainTextStyle(project,o))return null;
 const values=project.styles[o.style].values,own=o.own;
 const accepts=(k,v)=>{
  if(k==='r')return v===0;
  if(k==='opacity')return v===100;
  if(k==='size')return treeNumber(v,12,96);
  if(k==='lh')return treeNumber(v,12,160);
  if(k==='weight')return treeNumber(v,100,900);
  if(k==='spacing')return treeNumber(v,-4,4);
  if(k==='color')return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
  if(k==='font')return typeof v==='string'&&/^arial$/i.test(v);
  if(k==='align')return ['left','center','right'].includes(v);
  return (k==='italic'||k==='underline')&&typeof v==='boolean';
 };
 const valid=n=>n&&typeof n==='object'&&!Array.isArray(n)&&Object.entries(n).every(([k,v])=>accepts(k,v));
 if(!valid(values)||own!=null&&!valid(own))return null;
 const plain={...o,...values,...own};delete plain.style;delete plain.own;
 return treeNumber(plain.lh??plain.size*1.2,plain.size,160)?plain:null
}
function treePortfolioTargetCheck(project,p,root,key=treeTitleStoredDecision(root,p),ordinary=false,returnTo=0){
 const texts=p.layers.filter(o=>o.kind==='text').sort((a,b)=>a.y-b.y),photo=p.layers.find(o=>o.kind==='image'),
  expanded=ordinary&&p.layers.length===5&&texts.length===4,
  effective=new Map(texts.map(o=>[o,ordinary?treeOrdinaryReadingText(project,o):o])),
  unlinked=expanded?texts.filter(o=>effective.get(o)?.link==null):texts,
  [title,body,oldBack]=unlinked,
  back=expanded?texts.find(o=>effective.get(o)?.link===returnTo):oldBack,
  secondary=expanded?texts.find(o=>o!==back&&effective.get(o)?.link!=null):null;
 const result={root,title,key,photo,active:false,items:[],reason:'',ordinary,returnTo,...(expanded?{secondary}:null)};
 const fail=reason=>({...result,reason});
 if(!expanded&&(p.layers.length!==4||texts.length!==3)||!photo||!treeLinkedId(p.id)||p.art||expanded&&p.custom||p.groups?.length||
   p.sizes&&Object.keys(p.sizes).length||new Set(p.layers.map(o=>o.id)).size!==p.layers.length)
  return fail(ordinary?'图文详情只支持原生标题、正文、返回索引链接、一张独立本地图片，以及可选的一条不同目标站内链接。':'图文阅读只支持这个目标页的原生标题、正文、返回链接及一张独立本地图片（PNG、JPEG 或 WebP）。');
 const unavailable=texts.find(o=>!effective.get(o));
 if(unavailable)return fail(treePortfolioLabel(unavailable)+(unavailable.part?'只支持原生单文字站内链接部件；请检查真实目标、原版结构或额外效果。':'的共享样式超出可保留的普通文字设置。原文字未改。'));
 if(expanded&&(unlinked.length!==2||!back))return fail('请保留顶部标题、无链接正文，以及实际返回作品索引的文字链接。');
 if(expanded&&(!secondary||!Number.isInteger(effective.get(secondary).link)||
   !project.pages[effective.get(secondary).link]||[p,project.pages[returnTo]].includes(project.pages[effective.get(secondary).link])))
  return fail((secondary?treePortfolioLabel(secondary):'追加链接')+'须链接到不同的真实站内页面，不能重复返回索引或链接到本页。');
 if(effective.get(title).link!=null||effective.get(body).link!=null||effective.get(back).link!==returnTo)return fail(ordinary?'请保留顶部标题、无链接正文，以及实际返回作品索引的文字链接。':'请保留顶部标题、无链接正文，以及真正返回首页的文字链接。');
 const geo=o=>treeNumber(o.x,0,2400)&&treeNumber(o.y,0,1200)&&treeNumber(o.w,1,2400)&&treeNumber(o.h,1,1200)&&
  (o.placement==null)&&treeLinkedId(o.id);
 const print=o=>treeNumber(o.size,12,96)&&treeNumber(o.lh??o.size*1.2,o.size,160)&&treeNumber(o.spacing??0,-4,4)&&
  treeNumber(o.weight??400,100,900)&&/^#[\da-f]{6}$/i.test(o.color)&&/^arial$/i.test(o.font||'Arial')&&
  [undefined,'left','center','right'].includes(o.align);
 const variants=(o,allow,check)=>Object.entries(o.variants||{}).every(([d,q])=>(['1','2'].includes(d)||ordinary&&d==='0')&&q&&
  Object.keys(q).every(k=>allow.has(k))&&geo({...o,...q})&&check({...o,...q}));
 for(const raw of texts){
  const o=effective.get(raw);
  if(o.parent||o.locked||!treeNativeLeaf(p,o)||!geo(o)||o.opacity!==100||o.r||o.bg&&o.bg!=='transparent'||
   !Object.keys(o).every(k=>treeLinkedTitleKeys.has(k))||!print(o)||o.text.length>180||
   !variants(o,treePortfolioTextVariantKeys,print))
   return fail(treePortfolioLabel(o)+'不是可安全保留的原生文字；现有本端尺寸或样式未替换。');
 }
 const visual=o=>['contain','cover'].includes(o.fit)&&treeNumber(o.focus??50,0,100)&&treeNumber(o.focusY??50,0,100)&&treeTargetPhotoRadius(o,ordinary);
 if(photo.parent||photo.link!=null||photo.locked||!treeNativeLeafShape(p,photo)||photoLinkOf(photo,p,project)||
  !geo(photo)||photo.opacity!==100||!Object.keys(photo).every(k=>treePortfolioImageKeys.has(k))||
  !visual(photo)||!variants(photo,treeTargetPhotoVariants(ordinary),visual)||!treeTargetRaster(photo))
  return fail(ordinary?treeOrdinaryPhotoIssue(photo):treePortfolioLabel(photo)+'须为完整、未分组的本地静态图片（PNG、JPEG 或 WebP）；关联图、蒙版和外部资源不支持。');
 const boxes=p.layers.map(o=>{
  const authored=ordinary?{...(effective.get(o)||o),...o.variants?.[0]}:o;
  const w=pointGeometry(authored),h=o.kind==='text'?Math.max(w.h,authored.paragraph?paragraphHeight(w):w.lh):w.h;
  return {o,x:w.x,y:w.y,w:w.w,h}
 });
 for(const v of boxes){
  if(v.x+v.w>project.width+.05)return fail(treePortfolioLabel(v.o)+'超出桌面纸宽，未修改。');
  const hit=boxes.find(b=>b!==v&&v.x+v.w>b.x+.05&&b.x+b.w>v.x+.05&&v.y+v.h>b.y+.05&&b.y+b.h>v.y+.05);
  if(hit)return fail(treePortfolioLabel(v.o)+'在桌面与'+treePortfolioLabel(hit.o)+'重叠，不能把重叠改作阅读流。');
 }
 const left=o=>ordinary?o.variants?.[0]?.x??o.x:o.x;
 if(Math.abs(left(body)-left(title))>6||Math.abs(left(back)-left(title))>6)return fail('标题、正文和返回链接须在同一原生文字列；桌面排版未改。');
 const variantsOrder={title:[title,photo,body,back],body:[title,body,photo,back]};
 if(expanded){
  // The original four rows keep their existing layout contract. Do not resolve
  // a newly ambiguous phone placement by ignoring authors' local positioning.
  const manual=[title,body,photo,back].find(o=>Object.hasOwn(o.variants?.[2]||{},'x')||
   o!==title&&Object.hasOwn(o.variants?.[2]||{},'y'));
  if(manual)return fail(treePortfolioLabel(manual)+'已有独立手机位置，这次不会替换。');
  const local=secondary.variants?.[2]||{};
  if(local.x!=null&&local.x>320-Math.min(72,local.w??secondary.w))
   return fail(treePortfolioLabel(secondary)+'的手机 X 留不下可读链接，未改位置。');
  const extra=galleryMeasured(secondary,1,project,true);
  const hit=[title,body,photo,back].map(o=>galleryMeasured(o,1,project,true)).find(n=>
   n.x+n.w>extra.x+.05&&extra.x+extra.w>n.x+.05&&n.y+n.h>extra.y+.05&&extra.y+extra.h>n.y+.05);
  if(hit||extra.x+extra.w>width(1)+.05)return fail(treePortfolioLabel(secondary)+'在平板与其他内容重叠或超出纸宽，未改位置。');
  for(const [slot,rows] of Object.entries(variantsOrder)){
   variantsOrder[slot+':before']=[...rows.slice(0,-1),secondary,back];
   variantsOrder[slot+':after']=[...rows,secondary];
   delete variantsOrder[slot];
  }
 }
 const accepted=Object.entries(variantsOrder).find(([,nodes])=>key?.page===p.id&&key.photo===photo.id&&
  (expanded?key.id===title.id&&key.secondary===secondary.id:!Object.hasOwn(key,'secondary'))&&sameField(key.rows,nodes.map(n=>n.id)));
 const [slot,returnSlot]=(accepted?.[0]||'').split(':');
 return {...result,active:!!accepted,items:accepted?.[1]||variantsOrder.body||[],options:variantsOrder,slot,returnSlot};
}
const galleryBoxKeys=new Set('x y w h placement'.split(' '));
function galleryGeo(o){
 return treeLinkedId(o.id)&&treeNumber(o.x,0,1440)&&treeNumber(o.y,0,3000)&&treeNumber(o.w,1,1440)&&treeNumber(o.h,1,2000)&&o.placement==null
}
function galleryVariants(o,keys,test,ordinary=false){
 return Object.entries(o.variants||{}).every(([d,q])=>(['1','2'].includes(d)||ordinary&&d==='0')&&q&&Object.keys(q).every(k=>keys.has(k))&&test({...o,...q}))
}
function galleryText(p,raw,ordinary=false,project=doc){
 const o=ordinary?treeOrdinaryReadingText(project,raw):raw;if(!o)return false;
 const print=v=>galleryGeo(v)&&treeNumber(v.size,12,96)&&treeNumber(v.lh??v.size*1.2,v.size,160);
 return o.kind==='text'&&!o.locked&&treeNativeLeaf(p,o)&&o.opacity===100&&!o.r&&(!o.bg||o.bg==='transparent')&&
  Object.keys(o).every(k=>treeLinkedTitleKeys.has(k))&&o.text.length<=180&&/^arial$/i.test(o.font||'Arial')&&
  /^#[\da-f]{6}$/i.test(o.color)&&[undefined,'left','center','right'].includes(o.align)&&treeNumber(o.spacing??0,-4,4)&&
  treeNumber(o.weight??400,100,900)&&print(o)&&galleryVariants(o,treePortfolioTextVariantKeys,print,ordinary);
}
function galleryPhoto(project,p,o,ordinary=false){
 const image=v=>galleryGeo(v)&&['cover','contain'].includes(v.fit)&&treeNumber(v.focus??50,0,100)&&treeNumber(v.focusY??50,0,100)&&treeTargetPhotoRadius(v,ordinary);
 return o.kind==='image'&&!o.locked&&o.link==null&&treeNativeLeafShape(p,o)&&!photoLinkOf(o,p,project)&&o.opacity===100&&
  Object.keys(o).every(k=>treePortfolioImageKeys.has(k))&&image(o)&&galleryVariants(o,treeTargetPhotoVariants(ordinary),image,ordinary)&&!!treeTargetRaster(o)
}
function galleryMeasured(o,d,project,ordinary=false){
 const raw={...(ordinary&&o.kind==='text'?treeOrdinaryReadingText(project,o):o)};
 if(d){const k=width(d)/project.width;for(const f of geo)if(typeof raw[f]==='number')raw[f]=round(raw[f]*k)}
 Object.assign(raw,o.variants?.[d]||{});
 const v=o.kind==='text'?pointGeometry(raw):raw;
 return {...v,h:o.kind==='text'?Math.max(v.h,v.paragraph?paragraphHeight(v):v.lh):v.h}
}
function treeLooseGalleryPairs(project,p){
 const top=p.layers.filter(o=>!o.parent),loose=top.filter(o=>o.kind==='image'),frames=top.filter(o=>o.kind==='frame'),
  text=top.filter(o=>o.kind==='text'),titles=text.filter(o=>o.link==null);
 if(!loose.length||loose.length+frames.length<2||loose.length+frames.length>4||titles.length!==1||
   !text.some(o=>o.link===0)||text.length!==2+loose.length||top.length!==loose.length+frames.length+text.length||
   p.layers.length!==top.length+2*frames.length||p.art||p.custom||p.groups?.length||p.sizes&&Object.keys(p.sizes).length||
   !text.every(o=>galleryText(p,o)&&(o.link==null||Number.isInteger(o.link)&&project.pages[o.link]&&project.pages[o.link]!==p)))return null;
 return {loose,title:titles[0]}
}
function ordinaryGalleryCompatible(project){
 const marked=hasOrdinaryGallery(project),base=marked?project.ordinaryGalleryBase:project.schema;
 return project.width===1440&&!project.custom&&!separateBoards(project)&&!desktopPresence(project)&&
  (project.pages?.length===3||marked&&project.pages?.length>3)&&
  (base==='webcraft-study-1'||base===frameAxisSchema&&project.frameAxisBase==='webcraft-study-1')
}
function validateOrdinaryGallery(project){
 const marked=hasOrdinaryGallery(project),hasDetail=project?.schema===ordinaryGalleryDetailSchema,detail=project.ordinaryDetailReading;
 if(Object.hasOwn(project,'ordinaryGalleryBase')!==marked||Object.hasOwn(project,'ordinaryGalleryReading')!==marked||
  Object.hasOwn(project,'ordinaryDetailReading')!==hasDetail||
  marked&&(!ordinaryGalleryCompatible(project)||!treeGalleryDecisionOK(project.ordinaryGalleryReading))||
  hasDetail&&(!treeOrdinaryDetailDecisionOK(detail)||detail.gallery||detail.page===project.ordinaryGalleryReading?.page))
  throw Error('作品卡需要支持页级阅读顺序的新版工程。未覆盖原稿。');
 // Appending ordinary pages must not promote a new page to an existing plan.
 // The old reader still refuses larger projects and can open their originals.
 if(marked&&project.pages.length>3){
  const core=project.pages.slice(1,3),plans=[project.ordinaryGalleryReading,...(hasDetail?[detail]:[])];
  if(!plans.every(plan=>core.some(page=>page.id===plan.page))||
    new Set(project.pages.map(p=>p.id)).size!==project.pages.length||!project.pages.every(p=>treeLinkedId(p.id)))
   throw Error('新增页面不能替换已确认的作品索引或详情；未覆盖原稿。')
 }
}
function ordinaryGalleryPageCheck(project,p){
 if(!p||!ordinaryGalleryCompatible(project)||p===project.pages[0]||!project.pages.includes(p))return null;
 const storageKey=project.ordinaryGalleryReading;
 if(storageKey&&storageKey.page!==p.id)return ordinaryDetailPageCheck(project,p);
 const top=p.layers.filter(o=>!o.parent),shells=top.filter(o=>o.kind==='frame'&&o.contentFrame);
 if(!storageKey&&(!top.some(o=>o.kind==='text'&&o.link==null)||!top.some(o=>o.kind==='text'&&o.link===0)||
  shells.length<2||!shells.some(f=>treeChildren(p,f).some(o=>o.kind==='image'))))return null;
 const i=project.pages.indexOf(p),j=treeGalleryTargetCheck(project,p,null,storageKey,true),paper=treeSideProjectPaper(project,p);
 if(paper?.kind!=='solid'||!paperHex(paper.color))return {...j,active:false,reason:'当前作品索引只支持原纯色背景；未改背景或构图。' };
 if(!project.pages[0].layers.some(o=>o.kind==='text'&&!o.hidden&&(o.part?treeOrdinaryLinkPart(project,o)?.link:o.link)===i))
  return {...j,active:false,reason:'请保留首页实际指向此页的原生文字链接，不会自动改变导航。'};
 return j
}
function ordinaryDetailPageCheck(project,p){
 const key=project.ordinaryDetailReading,source=project.ordinaryGalleryReading,
  index=project.pages.findIndex(n=>n.id===source?.page),dest=project.pages.indexOf(p);
 if(index<1||dest<1||dest>=3||dest===index||key&&key.page!==p.id)return null;
 const gallery=treeGalleryTargetCheck(project,project.pages[index],null,source,true);
 const link=gallery.active&&gallery.gallery.some(c=>c.link.link===dest);
 if(!key&&!link)return null;
 const j=treePortfolioTargetCheck(project,p,null,key,true,index),paper=treeSideProjectPaper(project,p);
 if(!link)return {...j,active:false,reason:'作品索引需要一张实际指向此详情的原生卡片。不会改写任何链接。'};
 if(paper?.kind!=='solid'||!paperHex(paper.color))return {...j,active:false,reason:'当前图文详情只支持原纯色背景；未改背景或构图。'};
 return j
}
function treeGalleryTargetCheck(project,p,root,key=treeTitleStoredDecision(root,p),ordinary=false){
 const link=o=>ordinary&&o.part?(treeOrdinaryLinkPart(project,o)?.link??o.link):o.link;
 const top=p.layers.filter(o=>!o.parent),title=top.find(o=>o.kind==='text'&&link(o)==null),
  back=top.find(o=>o.kind==='text'&&link(o)===0),frames=top.filter(o=>o.kind==='frame'),
  result={root,title,key,back,gallery:[],items:[],active:false,reason:'',ordinary};
 const fail=reason=>({...result,reason});
 if(!title||!back||frames.length<2||frames.length>4||top.length!==frames.length+2||p.layers.length!==frames.length*3+2||
  new Set(p.layers.map(o=>o.id)).size!==p.layers.length||p.custom||p.art||p.groups?.length||p.sizes&&Object.keys(p.sizes).length)
  return fail('作品索引只接受独立标题、返回首页文字与真实原生卡框；每框保留一张图片和一条站内链接。');
 const unusableText=[title,back].find(o=>!galleryText(p,o,ordinary,project));
 const badText=o=>{
  const base=ordinary?treeOrdinaryReadingText(project,o):o;
  if(!base)return treePortfolioLabel(o)+(o.part?'只支持原生单文字站内链接部件；请检查真实目标、原版结构或额外效果。':'的共享样式超出可保留的普通文字设置。原文字未改。');
  for(const [d,q] of Object.entries(o.variants||{})){
   const {size,lh}=({...base,...q});
   if(!treeNumber(size,12,96)||!treeNumber(lh??size*1.2,size,160))
    return treePortfolioLabel(o)+'在'+deviceNames[d]+'的字号或行高超出可保留范围。原文字未改。';
   if(Object.keys(q).some(k=>!treePortfolioTextVariantKeys.has(k)))
    return treePortfolioLabel(o)+'有不支持的'+deviceNames[d]+'文字样式。原文字未改。';
  }
  return treePortfolioLabel(o)+'有无法安全保留的原生文字设置。原稿未改。'
 };
 if(unusableText)return fail(ordinary?badText(unusableText):'索引标题或返回文字有无法保留的样式。');
 const cards=[];
 for(const frame of frames){
  const members=treeChildren(p,frame),picture=members.find(o=>o.kind==='image'),link=members.find(o=>o.kind==='text');
  if(!frame.contentFrame||frame.color!=='transparent'||frame.opacity!==100||frame.locked||frame.r||!treeNative(frame,true)||
   Object.keys(frame).some(k=>!sideFrameKeys.has(k))||!galleryGeo(frame)||!galleryVariants(frame,galleryBoxKeys,galleryGeo,ordinary)||
   members.length!==2||!picture||!link)
   return fail(treePortfolioLabel(frame)+'须是透明普通画框，且只包含缩略图与它的链接文字。');
  if(!galleryPhoto(project,p,picture,ordinary))return fail(ordinary?treeOrdinaryPhotoIssue(picture):treePortfolioLabel(picture)+'不是受支持的普通本地静态图片（PNG、JPEG 或 WebP）。保留原图，未生成。');
  if(ordinary&&link.part)return fail(treePortfolioLabel(link)+'是作品卡内的链接说明；暂不支持将它变为关联部件。原关联未改。');
  if(ordinary&&!galleryText(p,link,true,project))return fail(badText(link));
  if(!galleryText(p,link,ordinary,project)||!Number.isInteger(link.link)||!project.pages[link.link]||project.pages[link.link]===p)
   return fail(treePortfolioLabel(link)+'需要可编辑的原生文字与指向其他真实页的站内链接。请选择目的页，不会自动连接。');
  cards.push({frame,photo:picture,link});
 }
 const hit=(a,b)=>a.x+a.w>b.x+.05&&b.x+b.w>a.x+.05&&a.y+a.h>b.y+.05&&b.y+b.h>a.y+.05;
 // Other art cannot be absorbed into or covered by a card. The renderer may
 // change narrow presentation, but never resolves wide collisions by guessing.
 for(const d of treeDevice){
  const bounds=top.map(o=>[o,galleryMeasured(o,d,project,ordinary)]);
  const name=o=>treePortfolioLabel(cards.find(c=>c.frame===o)?.link??o);
  const direction=d===2?'在「仅手机」调整相碰文字的行宽或位置。':d===1?'在「仅平板」检查这两个对象的位置。':'在桌面检查这两个对象的位置。';
  for(const [i,[n,v]] of bounds.entries()){
   const peer=bounds.slice(i+1).find(([,b])=>hit(v,b));
   if(v.x+v.w>width(d)+.1)return fail(deviceNames[d]+'上'+name(n)+'超出纸面。'+direction+'原稿未修改。');
   if(peer)return fail(deviceNames[d]+'上'+name(n)+'与'+name(peer[0])+'重叠。'+direction+'不会代移图层。');
  }
  for(const {frame,photo,link} of cards){
   const f=galleryMeasured(frame,d,project),a=galleryMeasured(photo,d,project),b=galleryMeasured(link,d,project,ordinary);
   const inside=v=>v.x>=f.x-.1&&v.y>=f.y-.1&&v.x+v.w<=f.x+f.w+.16&&v.y+v.h<=f.y+f.h+.16;
   if(!inside(a)||!inside(b)||hit(a,b))
    return fail(deviceNames[d]+'上'+treePortfolioLabel(link)+'超出自己的卡框或与缩略图重叠。请保留独立的图片和说明。');
  }
 }
 const lookup=new Map(cards.map(c=>[c.frame.id,c])),describe=c=>({card:c.frame.id,photo:c.photo.id,linkLayer:c.link.id});
 const ordered=key?.gallery?.map(o=>lookup.get(o.card));
 const active=treeGalleryDecisionOK(key)&&key.page===p.id&&key.id===title.id&&key.rows.at(-1)===back.id&&
  ordered.length===cards.length&&ordered.every((card,i)=>card&&sameField(describe(card),key.gallery[i]));
 const selected=active?ordered:cards;
 return {...result,gallery:selected,active,items:[title,...selected.map(c=>c.frame),back]};
}
function treeSideTargetCheck(project,p,root){
 if(treeThreeLinkSource(project,root)&&p.layers.some(n=>n.kind==='image')){
  const draft=treeLooseGalleryPairs(project,p);
  if(draft){
   const bad=draft.loose.find(o=>!galleryPhoto(project,p,o));
   return {root,title:draft.title,active:false,items:[],reason:bad?
    treePortfolioLabel(bad)+'不是受支持的普通本地静态图片（PNG、JPEG 或 WebP）。原图未改。':
    '制作作品卡：逐对选中一张图片和它的站内链接文字，使用「用选区建立画框 · 保留位置」。完成后选标题再试排；不会自动配对。'};
  }
  if(p.layers.some(n=>n.kind==='frame'))return treeGalleryTargetCheck(project,p,root);
  return treePortfolioTargetCheck(project,p,root)
 }
 const items=p.layers.slice().sort((a,b)=>a.y-b.y),title=items[0],key=treeTitleStoredDecision(root,p);
 const here=key?.page===p.id&&key.id===title?.id,pick={root,title,key,items,active:here&&sameField(key.rows,items.map(o=>o.id)),reason:''};
 const home=project.pages.find(n=>n.layers.includes(root)),t=home&&treeDescribe(home,root,true,project.pages.length),
  label=o=>'「'+itemName(o).slice(0,28)+'」';
 if(!t||!treePlainNativeSite(home,t,project.pages.length)||items.length<2||items.length>4||p.groups?.length||
    p.art||p.sizes&&Object.keys(p.sizes).length){
  pick.reason='多个窄宽内容只支持纯文字网站中的 2–4 条独立原生文字或站内链接。';return pick;
 }
 const bad=items.find(o=>o.kind!=='text'||o.parent||o.locked||!treeNativeLeaf(p,o)||
  !treeLinkedId(o.id)||!Object.keys(o).every(k=>treeLinkedTitleKeys.has(k))||
  !treeNumber(o.size,12,96)||!treeNumber(o.lh??o.size*1.2,12,160)||!treeNumber(o.spacing??0,-4,4)||
  !treeNumber(o.weight??400,100,900)||!treeNumber(o.x,0,2400)||!treeNumber(o.y,0,1200)||!treeNumber(o.w,1,2400)||
  !treeNumber(o.h,1,1200)||o.opacity!==100||o.r||o.bg&&o.bg!=='transparent'||
  !/^#[\da-f]{6}$/i.test(o.color)||!/^arial$/i.test(o.font||'Arial')||![undefined,'left','center','right'].includes(o.align)||
  o.text.length>180||/[^\P{C}\n\t]/u.test(o.text)||o.link!=null&&(!Number.isInteger(o.link)||!project.pages[o.link]||project.pages[o.link]===p));
 if(bad){pick.reason=label(bad)+'不是合格的原生文字或有效站内链接。';return pick}
 const modified=items.find(o=>Object.values(o.variants||{}).some(v=>Object.keys(v||{}).length));
 if(modified){pick.reason=label(modified)+'已有本端位置、字号或外观，未替换作者排版。';return pick}
 if(title.link!=null||!items.slice(1).some(o=>project.pages.length===3?o.link===0:o.link!=null)){pick.reason='请保留顶部的无链接标题，以及下方实际指向另一页的原生链接。';return pick}
 if(!treeLinkedId(p.id)||new Set(items.map(o=>o.id)).size!==items.length){pick.reason='页面或原生文字标识不一致。';return pick}
 let bottom=0;
 for(const o of items){
  const v=pointGeometry(o),flow=o.paragraph?Math.max(v.h,paragraphHeight(v)):v.h;
  if(o.y+.05<bottom||o.x+v.w>project.width+.05||Math.abs(o.x-title.x)>6){
   pick.reason=label(o)+'与前面的文字重叠、超宽，或不在同一列。原位置未改。';return pick;
  }
  bottom=o.y+flow;
 }
 if(key&&!here)pick.reason='已为另一个标题设置过窄宽阅读。';
 return pick;
}
function treeSideTargetActive(p,project=doc){
 const j=treeSideTitleCheck(project,p);return j?.active&&!j.reason&&j.items?j:null;
}
function treeSideTitleActive(p,project=doc){
 const j=treeSideTitleCheck(project,p);return j?.active&&!j.reason?j.title:null;
}
function treeSideTitleControl(o){
 if(bench||master||partEdit||preview)return '';
 const p=pg(),j=treeSideTitleCheck(doc,p);
 if(!j||o.kind!=='text'||(!j.reason&&j.title!==o))return '';
 if(j.gallery&&!j.reason&&(!j.active||j.ordinary))return treeGalleryOrderControl(j);
 if(j.ordinary&&j.reason)return '<p class="hint" role="status">'+esc(j.reason)+'</p>';
 if(j.photo&&!j.reason&&(!j.active||j.ordinary))return treePortfolioTargetControl(j);
 const locked=scope!=='all'||!!j.reason,active=j.active&&j.title===o;
 return '<label class="inline"><input type="checkbox" aria-label="窄宽时保原字号并换行" data-side-title-reading'+(active?' checked':'')+
  (locked?' disabled':'')+'><small>窄宽时保原字号并换行</small></label><small class="hint">'+
    esc(j.reason||(scope==='all'?(j.items?(treeThreeLinkSource(doc,j.root)?'仅启用此目标页的窄宽阅读；其他页面须分别确认。':'窄屏按顺序保留本列标题和真回链，桌面不改。首次启用会另存副本。'):'只改本页的窄宽访客显示，保留桌面与文字本身。'):'各屏共用。请切到「所有屏幕」。'))+'</small>';
}
let treeGalleryDraft=null;
function treeGalleryOrderControl(j){
 const old=treeGalleryDraft;
 const draft=old?.page===pg()&&old.owner===doc&&old.title===j.title&&old.rev===rev?old.ids:j.ordinary&&j.active?j.gallery.map(c=>c.frame.id):null,locked=scope!=='all';
 const choices=j.gallery.map(({link,frame,photo})=>'<option value="'+esc(frame.id)+'">'+esc(itemName(link)+' · '+itemName(photo))+'</option>').join('');
 const pick=j.gallery.map((_,i)=>'<label class="field"><span>第 '+(i+1)+' 张</span><select aria-label="第 '+(i+1)+' 张作品卡" data-gallery-slot'+(locked?' disabled':'')+'>'+
  '<option value="">选择作品卡</option>'+choices.replace('value="'+draft?.[i]+'"','value="'+draft?.[i]+'" selected')+'</select></label>').join('');
 return '<div data-gallery-order><strong>作品卡阅读顺序</strong><p class="hint">'+(locked?'各屏共用，请切到「所有屏幕」。':'宽屏不移动卡框。手机按你选的顺序排列，保留此处取景。')+'</p>'+pick+
  B('previewGalleryOrder','layout-template','试排作品卡','subaction','',''+(!locked&&draft?.length?'':'disabled'))+'</div>';
}
function treeGallerySetup(el){
 if(!el?.closest('#right [data-gallery-order]')||!el.isConnected||scope!=='all'||preview||bench||master||partEdit||editing||drafts.size||currentColumnTrial())return;
 const page=pg(),j=treeSideTitleCheck(doc,page);
 if(!j?.gallery?.length||j.reason||j.active&&!j.ordinary||one()!==j.title)return;
 const ids=$$('#right [data-gallery-slot]').map(n=>n.value),cards=ids.map(k=>j.gallery.find(c=>c.frame.id===k));
 if(ids.length!==j.gallery.length||new Set(ids).size!==ids.length||cards.some(c=>!c))return;
 treeGalleryDraft=null;
 const ordered={...j,gallery:cards,items:[j.title,...cards.map(c=>c.frame),j.back]};
 const view={device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()};
 columnPreparation={gallery:true,owner:doc,page,frame:j.title,rev,device:dev,review:ordered,plan:{previewPage:page},view};
 render();$('#right [data-a="galleryApply"]')?.focus({preventScroll:true});
}
function treeGalleryTrialPanel(j){
 const detail=!!j.review.photo,labels=detail?j.review.items:j.review.gallery.map(c=>c.link);
 return group('内容排列',div('columnReview','<strong>'+(detail?'详情图文阅读':'作品卡')+' · 只试排</strong><p class="hint">宽屏保留原位置，窄屏按以下顺序。工程尚未修改。'+(detail?treePortfolioReturnHint(j.review):'')+'</p><ol>'+
  labels.map(o=>'<li>'+esc(itemName(o))+'</li>').join('')+'</ol>'+div('taskLine',B('galleryBack','arrow-left','返回调整顺序','subaction')))+
  div('taskLine',B('columnCancel','','取消','quiet')+B('galleryApply','file-plus','在副本中启用','primary')));
}
function treeGalleryReviewBack(el){
 const j=currentColumnTrial();if(!j?.gallery||!el?.closest('#right .columnReview')||columnPending)return;
 treeGalleryDraft={page:pg(),owner:doc,title:j.frame,rev,...(j.review.photo?{slot:j.review.slot,returnSlot:j.review.returnSlot}:{ids:j.review.gallery.map(c=>c.frame.id)})};
 columnPreparation=null;render();$('#right [data-gallery-slot],#right [data-tree-portfolio-order]')?.focus({preventScroll:true})
}
async function treeGalleryApply(el){
 const j=currentColumnTrial();if(!j?.gallery||!el?.closest('#right')||columnPending)return;
 const a=j.review,record={page:pg().id,id:a.title.id,rows:a.items.map(o=>o.id),
  ...(a.photo?{photo:a.photo.id,...(a.secondary?{secondary:a.secondary.id}:null)}:{gallery:a.gallery.map(c=>({card:c.frame.id,photo:c.photo.id,linkLayer:c.link.id}))})};
 let next=record;
 if(!(a.photo&&a.ordinary?treeOrdinaryDetailDecisionOK(record):treeGalleryDecisionOK(record)))return;
 if(!a.ordinary){
  const rr=a.root[treeSideField];next=typeof rr==='string'?{gutters:rr,shrink:false}:{...rr};
  const reads=Array.isArray(next.titleReading)?next.titleReading.filter(v=>v.page!==pg().id):[];reads.push(record);
  next.titleReading=reads;if(!treeSidePolicyOK(next))return
 }
 const page=pg();columnPending=true;
 try{await protectTreeTargetReading(a,page,next,el)}finally{columnPending=false;if(columnPreparation===j)columnPreparation=null;if(doc===j.owner)render()}
}
function treePortfolioTargetControl(j){
 const locked=scope!=='all',draft=treeGalleryDraft,
  pending=draft?.owner===doc&&draft?.page===pg()&&draft.title===j.title&&draft.rev===rev,
  slot=j.ordinary?(pending?draft.slot:j.slot):null,returns=j.secondary?(pending?draft.returnSlot:j.returnSlot):null;
 const extra=j.secondary?'<label class="pick"><span>「'+esc(itemName(j.secondary))+'」的阅读位置</span>'+
  '<select aria-label="追加链接的阅读位置" data-tree-portfolio-return-order'+(locked?' disabled':'')+'>'+
  '<option value="">明确选择</option><option value="before"'+(returns==='before'?' selected':'')+'>返回索引前</option>'+
  '<option value="after"'+(returns==='after'?' selected':'')+'>返回索引后</option></select></label>':'';
 return '<label class="pick"><span>图片阅读位置</span><select aria-label="图片阅读位置" data-tree-portfolio-order'+(locked?' disabled':'')+'>'+
  '<option value="">明确选择</option><option value="title"'+(slot==='title'?' selected':'')+'>标题后、正文前</option><option value="body"'+(slot==='body'?' selected':'')+'>正文后、返回链接前</option></select></label>'+extra+
  '<p class="hint">'+(locked?'各屏共用，请切到「所有屏幕」。':'桌面原位置不动。手机按所选顺序阅读，图片保留本端取景与框比例。'+treePortfolioReturnHint(j))+'</p>'+
  B('applyTreePortfolio',j.ordinary?'layout-template':'file-plus',j.ordinary?'试排详情图文':'在副本中启用图文','subaction','',locked||!slot||j.secondary&&!returns?'disabled':'');
}
function treePortfolioReturnHint(j){
 return j.secondary?.variants?.[2]?.y!=null?' 追加链接保留手机横向位置和原纵向起点；为保留阅读顺序，前方内容放不下时才继续向下。原稿位置不改。':'';
}
function applyTreePortfolio(el){
 if(!el?.isConnected||el.disabled||!el.closest('#right')||scope!=='all'||!doc||preview||bench||master||partEdit||editing||drafts.size||currentColumnTrial())return;
 const p=pg(),j=treeSideTitleCheck(doc,p),slot=$('#right [data-tree-portfolio-order]')?.value,
  returnSlot=$('#right [data-tree-portfolio-return-order]')?.value;
 const option=j?.secondary?slot+':'+returnSlot:slot;
 if(!j?.photo||j.reason||j.active&&!j.ordinary||one()!==j.title||!j.options?.[option])return;
 if(j.ordinary){
  treeGalleryDraft=null;
  columnPreparation={gallery:true,owner:doc,page:p,frame:j.title,rev,device:dev,review:{...j,slot,returnSlot,items:j.options[option]},plan:{previewPage:p},
   view:{device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
  render();$('#right [data-a="galleryApply"]')?.focus({preventScroll:true});return
 }
 const prev=j.root[treeSideField],next=typeof prev==='string'?{gutters:prev,shrink:false}:{...prev};
 const records=Array.isArray(next.titleReading)?next.titleReading.filter(x=>x.page!==p.id):[];
 records.push({page:p.id,id:j.title.id,photo:j.photo.id,rows:j.options[slot].map(o=>o.id)});
 next.titleReading=records;if(!treeSidePolicyOK(next))return;
 protectTreeTargetReading(j,p,next,el);
}
function commitTreeSideTitle(el){
 if(!el?.isConnected||el.disabled||!el.closest('#right')||scope!=='all'||!doc||preview||bench||master||partEdit||editing||drafts.size||currentColumnTrial())return;
 const p=pg(),j=treeSideTitleCheck(doc,p);
 if(!j||j.reason||j.title!==one()||sel.length!==1||j.active===el.checked)return;
 const v=j.root[treeSideField],next=typeof v==='string'?{gutters:v,shrink:false}:{...v};
 const entry={page:p.id,id:j.title.id,...(j.items?{rows:j.items.map(o=>o.id)}:{})};
 const three=treeThreeLinkSource(doc,j.root);
 if(three){
  const plans=Array.isArray(v?.titleReading)?v.titleReading.filter(k=>k.page!==p.id):[];
  if(el.checked)plans.push(entry);
  if(plans.length)next.titleReading=plans;else delete next.titleReading;
 }else if(el.checked)next.titleReading=entry;else delete next.titleReading;
 const k=!next.shrink&&!next.pin&&!next.titleReading&&!next.textReading&&!next.textStack?next.gutters:next;if(!treeSidePolicyOK(k))return;
 if(j.items&&!three&&el.checked&&!v?.titleReading?.rows)return protectTreeTargetReading(j,p,k,el);
 change(()=>j.root[treeSideField]=k);
 $('#right [data-side-title-reading]')?.focus({preventScroll:true});
}
function treeSideTitleNarrowStyle(title){
 return 'left:min(12px,8%)!important;width:min('+title.w+'px,calc(100% - min(24px,16%)))!important;'+
  'height:auto!important;white-space:pre-wrap!important;overflow-wrap:anywhere!important;font-size:'+title.size+
  'px!important;line-height:'+(title.lh??title.size*1.2)+'px!important;letter-spacing:'+(title.spacing??0)+'px!important';
}
let treeTargetTitlePending=false;
async function protectTreeTargetReading(j,p,next,el){
 if(treeTargetTitlePending){el.checked=j.active;return}
 const owner=doc,revision=rev,pid=p.id,oid=j.title.id,rootID=j.root?.id;
 const stay=()=>owner===doc&&revision===rev&&pg()===p&&one()===j.title&&scope==='all';
 let before,copy;
 treeTargetTitlePending=true;el.disabled=true;
 try{
  before=snapshot();before.doc.id=id();before.doc.name=owner.name.slice(0,38)+' · 窄宽阅读副本';before.doc.time=Date.now();delete before.doc.template;
  copy=clone(before.doc);const target=copy.pages.find(n=>n.id===pid);
  if(!target?.layers.some(n=>n.id===oid))throw Error('页面已变');
  if(j.ordinary){
   copy.ordinaryGalleryBase=hasOrdinaryGallery(copy)?copy.ordinaryGalleryBase:copy.schema;
   if(j.photo){copy.schema=ordinaryGalleryDetailSchema;copy.ordinaryDetailReading=next}
   else{copy.schema=copy.ordinaryDetailReading?ordinaryGalleryDetailSchema:ordinaryGallerySchema;copy.ordinaryGalleryReading=next}
   if(!ordinaryGalleryPageCheck(copy,target)?.active)throw Error('作品卡成员已修改');
  }else{
   const root=copy.pages.flatMap(n=>n.layers).find(n=>n.id===rootID);if(!root)throw Error('页面已变');root[treeSideField]=next
  }
  validate(copy);if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('WCP size');
  await storage('add',copy);
 }catch{treeTargetTitlePending=false;if(stay()){render();notice('没有建立副本，原稿未改。')}return}
 treeTargetTitlePending=false;if(!stay())return notice('新的窄宽阅读副本已保存，原稿未改。');
 recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;clearPointTypeRun();
 rememberSavedEditorPage(copy.id,pid);render();$('#right [data-side-title-reading]')?.focus({preventScroll:true});
 notice('已在新版副本中保留窄宽文字和回链。');
}
function treeSideTargetRows(j){
 let bottom=j.title.y;
 return j.items.map(o=>{const v=pointGeometry(o),gap=Math.max(0,o.y-bottom);
  bottom=o.y+(o.paragraph?Math.max(v.h,paragraphHeight(v)):v.h);
  return {node:o,gap};
 });
}
function treePortfolioPhone(o,ordinary=false){
 const base=ordinary&&o.kind==='text'?treeOrdinaryReadingText(doc,o):o,q=o.variants?.[2]||{},v={...base,...q};
 if(o.kind==='image'&&Object.hasOwn(q,'w')!==Object.hasOwn(q,'h')){
  const actual=rawResolved(o,2);v.w=actual.w;v.h=actual.h;
 }
 if(o.kind==='text'&&!Object.hasOwn(q,'lh')&&Object.hasOwn(q,'size'))
  v.lh=(base.lh??base.size*1.2)*v.size/base.size;
 return v
}
function treePortfolioTop(j,w=null){
 const local=j.title.variants?.[2]?.y;
 return Number.isFinite(local)?local+'px':w==null?j.title.y*100/doc.width+'vw':j.title.y*w/doc.width+'px';
}
function treeGalleryRowMarkup(p,j,entry,d,w,pageName,srcFor,interactive){
 const card=j.gallery.find(c=>c.frame===entry);
 if(!card){
  const row=treeSideTargetRowMarkup(p,entry,d,w,pageName,j.ordinary);
  return interactive?row:row.replace(/data-jump="\d+" role="link" tabindex="0"/,'').replace(/ data-visit-(?:object|text)="[^"]*"/g,'')
 }
 const {frame,photo,link}=card,f=resolved(frame,d,w),m=resolved(photo,d,w),v=resolved(link,d,w);
 const relative=r=>({...r,x:round(r.x-f.x),y:round(r.y-f.y)});
 const tag=pageName?'a':'div',
  destination=pageName?' href="'+esc(pageName(v.link))+'"':interactive?' role="link" tabindex="0" data-jump="'+esc(v.link)+'"':'';
 return '<'+tag+' class="object frame wcGalleryCard" data-reading-row="'+esc(frame.id)+'"'+destination+
  ' style="'+esc(styleOf(f)+'text-decoration:none')+'"><div class="object image wcGalleryCrop" data-gallery-photo="'+esc(photo.id)+'" style="'+
  esc(styleOf(relative(m))+'overflow:hidden')+'"><img alt="" draggable="false" src="'+esc(srcFor?srcFor(photo):asset(m.source))+
  '" style="display:block;width:100%;height:100%;object-fit:'+esc(m.fit)+';object-position:'+(m.focus??50)+'% '+(m.focusY??50)+'%"></div>'+
  '<div class="object text wcGalleryLabel" data-gallery-link="'+esc(link.id)+'" style="'+esc(styleOf(relative(v))+(v.paragraph?wrapStyle:''))+'">'+esc(v.text)+'</div></'+tag+'>';
}
function treeSideTargetRowsMarkup(p,j,d,w,interactive=true,pageName=null,srcFor=null){
 if(j.gallery?.length)return j.items.map(o=>treeGalleryRowMarkup(p,j,o,d,w,pageName,srcFor,interactive)).join('');
 const html=treePortfolioPositionRows(j,j.items.map(o=>treeSideTargetRowMarkup(p,o,d,w,pageName,j.ordinary))); 
 return interactive?html:html.replace(/data-jump="\d+" role="link" tabindex="0"/g,'').replace(/ data-visit-(?:object|text)="[^"]*"/g,'');
}
// Wrap only the rows preceding an explicitly placed secondary link.
 // At wide sizes this does not create a layout box or duplicate an anchor.
function treePortfolioPositionRows(j,rows){
 if(j.secondary?.variants?.[2]?.y==null)return rows.join('');
 const at=j.items.indexOf(j.secondary);
 return '<div class="wcDetailBefore" style="display:contents">'+rows.slice(0,at).join('')+'</div>'+rows.slice(at).join('');
}
function treePortfolioExtraInset(j){
 const x=j.secondary?.variants?.[2]?.x;
 return x==null?'0px':'calc(min('+x+'px,50%) - min(12px,8%))';
}
function treeGalleryTargetFlowCSS(root,j,w){
 const base=root+'{display:flow-root!important;box-sizing:border-box;padding-inline:min(12px,8%);padding-top:'+treePortfolioTop(j,w)+'}';
 const topRow=(o,i)=>root+' > [data-reading-row="'+o.id+'"]{position:static!important;display:block!important;margin-top:'+(i?12:0)+'px;';
 const styleCopy=v=>'min-height:'+(v.lh??v.size*1.2)+'px!important;white-space:pre-wrap!important;overflow-wrap:anywhere!important;font-size:'+v.size+
  'px!important;line-height:'+(v.lh??v.size*1.2)+'px!important;letter-spacing:'+(v.spacing??0)+'px!important';
 return base+j.items.map((o,i)=>{
  const card=j.gallery.find(c=>c.frame===o),row=root+' > [data-reading-row="'+o.id+'"]';
  if(!card){
   const v=treePortfolioPhone(o,j.ordinary);return topRow(o,i)+'width:min('+v.w+'px,100%)!important;height:auto!important;'+styleCopy(v)+'}';
  }
  const a=treePortfolioPhone(card.photo),b=treePortfolioPhone(card.link,j.ordinary);
  return topRow(o,i)+'width:min('+Math.max(a.w,b.w)+'px,100%)!important;height:auto!important;}'+
   row+' > .wcGalleryCrop{position:relative!important;left:auto!important;top:auto!important;width:min('+a.w+'px,100%)!important;height:auto!important;aspect-ratio:'+a.w+'/'+a.h+'}'+
   row+' > .wcGalleryCrop > img{position:absolute;inset:0;width:100%;height:100%;object-fit:'+a.fit+';object-position:'+(a.focus??50)+'% '+(a.focusY??50)+'%}'+
   row+' > .wcGalleryLabel{position:static!important;width:min('+b.w+'px,100%)!important;height:auto!important;margin-top:8px;'+styleCopy(b)+'}';
 }).join('');
}
function treePaintGalleryTrial(el,j,d,w){
 const p=j.page,q=j.review,hook='#'+CSS.escape(el.id)+' > .wcGalleryTrialPaper';
 const narrow=d===2?treeSideTargetFlowCSS(hook,q,w):'';
 el.innerHTML='<style>'+narrow+'</style><div class="wcGalleryTrialPaper" inert aria-hidden="true" style="position:absolute;inset:0">'+
  treeSideTargetRowsMarkup(p,q,d,w,false)+'</div>';
}
function treeGalleryHeight(j,w){
 const room=w-2*Math.min(12,w*.08),measure=o=>{const v=treePortfolioPhone(o,j.ordinary);return Math.max(v.lh??v.size*1.2,paragraphHeight({...v,w:Math.min(room,v.w),lh:v.lh??v.size*1.2}))};
 return parseFloat(treePortfolioTop(j,w))+24+j.items.reduce((h,o,i)=>{
  const c=j.gallery.find(c=>c.frame===o);
  if(!c)return h+(i?12:0)+measure(o);
  const a=treePortfolioPhone(c.photo);return h+(i?12:0)+Math.min(a.w,room)*a.h/a.w+8+measure(c.link)
 },0)
}
function treePortfolioTargetFlowCSS(root,j,w){
 const top=treePortfolioTop(j,w),y=j.secondary?.variants?.[2]?.y,inset=treePortfolioExtraInset(j);
 return root+'{display:flow-root!important;box-sizing:border-box;padding-inline:min(12px,8%);padding-top:'+top+'}'+
  (y==null?'':root+' > .wcDetailBefore{display:flow-root!important;min-height:max(0px,calc('+y+'px - '+top+' - 12px))}')+
  j.items.map((o,i)=>{
   const v=treePortfolioPhone(o,j.ordinary),row=root+(j.secondary?' ':' > ')+'[data-reading-row="'+o.id+'"]',
    local=o===j.secondary&&o.variants?.[2]?.x!=null;
   const standard=row+'{position:static!important;display:block!important;width:min('+v.w+'px,'+(local?'calc(100% - '+inset+')':'100%')+
    ')!important;height:auto!important;margin-top:'+(i?12:0)+'px;'+(local?'margin-left:'+inset+';':'');
   if(o.kind==='image')return standard+'aspect-ratio:'+v.w+'/'+v.h+';position:relative!important;left:auto!important;top:auto!important}'+
    row+' > img{position:absolute;inset:0;width:100%;height:100%;object-fit:'+v.fit+';object-position:'+(v.focus??50)+'% '+(v.focusY??50)+'%}';
   return standard+'min-height:'+(v.lh??v.size*1.2)+'px!important;white-space:pre-wrap!important;overflow-wrap:anywhere!important;font-size:'+
    v.size+'px!important;line-height:'+(v.lh??v.size*1.2)+'px!important;letter-spacing:'+(v.spacing??0)+'px!important}';
  }).join('');
}
function treeSideTargetHeight(j,w){
 if(j.gallery?.length)return treeGalleryHeight(j,w);
 if(j.photo){
  const room=w-2*Math.min(12,w*.08);
  return parseFloat(treePortfolioTop(j,w))+24+j.items.reduce((total,o,i)=>{
   const v=treePortfolioPhone(o,j.ordinary),local=o===j.secondary?o.variants?.[2]:null,
    inset=local?.x==null?0:Math.min(local.x,room/2)-Math.min(12,w*.08),
    used=Math.min(room-inset,v.w);
   const ink=o.kind==='image'?used*v.h/v.w:Math.max(v.lh??v.size*1.2,paragraphHeight({...v,w:used,lh:v.lh??v.size*1.2}));
   return Math.max(total+(i?12:0),(local?.y??0)-parseFloat(treePortfolioTop(j,w)))+ink;
  },0)
 }
 const room=w-2*Math.min(12,w*.08),measure=(o)=>paragraphHeight({...o,w:Math.min(room,o.w),lh:o.lh??o.size*1.2});
 return j.title.y*w/doc.width+treeSideTargetRows(j).reduce((h,{node:o,gap})=>h+Math.min(24,gap*w/doc.width)+Math.max(o.lh??o.size*1.2,measure(o)),0)+24;
}
function treeSideTargetFlowCSS(root,j,w=null){
 if(j.gallery?.length)return treeGalleryTargetFlowCSS(root,j,w);
 if(j.photo)return treePortfolioTargetFlowCSS(root,j,w);
 const px=n=>w==null?n*100/doc.width+'vw':n*w/doc.width+'px';
 return root+'{display:flow-root!important;box-sizing:border-box;padding-inline:min(12px,8%);padding-top:'+px(j.title.y)+'}'+
  treeSideTargetRows(j).map(({node:o,gap})=>root+' > [data-reading-row="'+o.id+'"]{position:static!important;display:block!important;'+
   'width:min('+o.w+'px,100%)!important;height:auto!important;min-height:'+(o.lh??o.size*1.2)+'px!important;margin-top:min(24px,'+px(gap)+');'+
   'white-space:pre-wrap!important;overflow-wrap:anywhere!important;font-size:'+o.size+'px!important;'+
   'line-height:'+(o.lh??o.size*1.2)+'px!important;letter-spacing:'+(o.spacing??0)+'px!important}').join('');
}
function treeSideTargetRowMarkup(p,o,d,w,pageName=null,ordinary=false){
 const link=ordinary&&o.part?treeOrdinaryLinkPart(doc,o)?.link:o.link;
 let html=object(o,d,false,'',!pageName,null,null,w,d,false,false,!!pageName);
 if(pageName&&link!=null)html=html.replace(/data-jump="[0-9]+" role="link" tabindex="0"/,'').replace(/^<div /,'<a href="'+esc(pageName(link))+'" ').replace(/<\/div>$/,'</a>');
 return html.replace(/^(<(?:div|a) )/,'$1data-reading-row="'+esc(o.id)+'" ');
}
function treeGalleryStaticMarkup(p,j,views,pageName,srcFor){
 const root='main.web.wcLinkedReading',style='data-gallery-render';let stable,css=root+'{display:block;overflow:visible}';
 for(const {d,w,max} of views){
  composePage(p,d,undefined,w);
  const x=document.createElement('template');
  x.innerHTML=responsiveUnits(treeSideTargetRowsMarkup(p,j,d,w,true,pageName,srcFor),d,'vw');
  const rules=[...x.content.querySelectorAll('[style]')].map((n,i)=>{
   const key='r'+i,s=n.getAttribute('style');n.setAttribute(style,key);n.removeAttribute('style');return root+' ['+style+'="'+key+'"]{'+s+'}'
  });
  if(d===0)stable=x.innerHTML;
  else if(stable!==x.innerHTML)throw Error(p.name+' · 卡片或站内链接在设备间不一致，未生成。');
  const bg=pageBackground(p,()=>{throw Error(p.name+' · 画板背景依赖不受支持。')},d,width(d),'vw');
  const h=heightFor(p,d,w)*100/width(d)+'vw';
  const one=root+'{'+(d===2?'height:auto;min-height:':'height:')+h+';background:'+bg+'}'+rules.join('')+(d===2?treeGalleryTargetFlowCSS(root,j,null):'');
  css+=Number.isFinite(max)?'@media(max-width:'+max+'px){'+one+'}':one;
 }
 return {html:stable,css}
}
function treeSideTargetStaticMarkup(p,j,views,pageName,srcFor){
 if(j.gallery?.length)return treeGalleryStaticMarkup(p,j,views,pageName,srcFor);
 const root='main.web.wcLinkedReading';let stable,css=root+'{display:block;overflow:visible}';
 for(const {d,w,max} of views){
  composePage(p,d,undefined,w);const snap=document.createElement('template');
  snap.innerHTML=j.items.map(o=>responsiveUnits(treeSideTargetRowMarkup(p,o,d,w,pageName,j.ordinary),d,'vw')).join('');
  const nodes=[...snap.content.children];
  if(nodes.length!==j.items.length||nodes.some((n,i)=>{const raw=j.items[i],o=j.ordinary&&raw.part?treeOrdinaryLinkPart(doc,raw):raw;return !o||n.dataset.readingRow!==o.id||n.textContent!==(o.kind==='image'?'':o.text)||
    n.tagName!==(o.link==null?'DIV':'A')||o.link!=null&&n.getAttribute('href')!==pageName(o.link)}))
   throw Error(p.name+' · 未保留真实文字或站内链接。');
  const rules=nodes.map(n=>{const style=n.getAttribute('style'),row=root+(j.secondary?' ':' > ')+'[data-reading-row="'+n.dataset.readingRow+'"]';
   n.removeAttribute('style');
   if(j.photo?.id!==n.dataset.readingRow)return row+'{'+style+'}';
   const img=n.firstElementChild;
   if(!img?.matches('img')||n.children.length!==1||img.getAttribute('src')!==j.photo.source||!treeTargetRaster(j.photo)||!srcFor)throw Error(p.name+' · 图片依赖无效。');
   const print=img.getAttribute('style');img.removeAttribute('style');img.setAttribute('src',srcFor(j.photo));
   return row+'{'+style+'}'+row+' > img{'+print+'}';
  });
  const html=j.secondary?treePortfolioPositionRows(j,nodes.map(n=>n.outerHTML)):snap.innerHTML;
  if(d===0)stable=html;else if(stable!==html)throw Error(p.name+' · 各屏内容或链接不一致。');
  const paper=pageBackground(p,()=>{throw Error(p.name+' · 该页不支持背景素材。')},d,width(d),'vw');
  const h=heightFor(p,d,w)*100/width(d)+'vw';
  const rule=root+'{'+(d===2?'height:auto;min-height:':'height:')+h+';background:'+paper+'}'+rules.join('')+(d===2?treeSideTargetFlowCSS(root,j):'');
  css+=Number.isFinite(max)?'@media(max-width:'+max+'px){'+rule+'}':rule;
 }
 return {html:stable,css};
}
function treeSideTitleStaticMarkup(p,plan,pageName,srcFor){
 if(plan.reading)return treeSideTargetStaticMarkup(p,plan.reading,plan.views,pageName,srcFor);
 const {title,views}=plan,root='main.web.wcLinkedReading',obj=root+'>.object';
 let stable,css=root+'{display:block;overflow:visible}';
 for(const {d,w,max} of views){
  composePage(p,d,undefined,w);
  const snap=document.createElement('template');
  snap.innerHTML=responsiveUnits(object(title,d,false,'',false,null,null,w,d,false,false,true),d,'vw');
  const n=snap.content.firstElementChild;
  if(!n?.matches('.object.text')||snap.content.childElementCount!==1||n.textContent!==title.text)
   throw Error(p.name+' · 未保留单一原生标题。');
  const sty=n.getAttribute('style');n.removeAttribute('style');
  if(d===0)stable=snap.innerHTML;else if(stable!==snap.innerHTML)throw Error(p.name+' · 设备间标题内容不一致。');
  const paper=pageBackground(p,()=>{throw Error(p.name+' · 索引页背景素材不在验证范围。')},d,width(d),'vw');
  const rules=root+'{height:'+heightFor(p,d,w)*100/width(d)+'vw;background:'+paper+'}'+obj+'{'+sty+'}'+
   (d===2?obj+'{'+treeSideTitleNarrowStyle(title)+'}':'');
  css+=Number.isFinite(max)?'@media(max-width:'+max+'px){'+rules+'}':rules;
 }
 return {html:stable,css};
}
const sideImageKeys=new Set([...sideFrameKeys,'source','fit','focus','focusY','shadow','blur','dy','dx','ink']);
const sideVariantKeys=new Set('x y w h r opacity color bg size weight lh spacing font align pointFit paragraph underline italic fit focus focusY shadow blur dy dx ink'.split(' '));
// These are the authored member lists in original array order. A non-adjacent
// arrangement may shift only logical, entirely inert window shells; the
// ordinary source array and all of its painting and hit-testing stay intact.
function treeSideWindowInert(box){return box.contentFrame===true&&box.color==='transparent'&&box.opacity===100&&!box.r&&
 !box.rotation&&!box.stroke&&!box.shadow&&!box.maskArea&&!box.clipPathRef&&(!box.mask||box.mask==='none')&&
 box.link==null&&!box.style&&!box.part&&!box.own&&!box.local&&!box.flow&&!box.frameAxis&&!box.placement&&
 Object.values(box.variants||{}).every(v=>v&&(!Object.hasOwn(v,'color')||v.color==='transparent')&&
  (!Object.hasOwn(v,'opacity')||v.opacity===100)&&!v.r&&!v.rotation&&!v.shadow)}
function treeSideWindowRows(page,boxes,rows,interleave=false){
 const positions=new Map(page.layers.map((n,i)=>[n,i])),shells=new Set(boxes);
 const name=(box,list)=>itemName(list.find(n=>n.kind==='text')||box).slice(0,24);
 const reject=(i,s)=>({error:'侧栏窗「'+name(boxes[i],rows[i])+'」'+s+'。原图层顺序未改。'});
 const adjacent=boxes.every((box,i)=>rows[i].every((n,k)=>positions.get(n)===positions.get(box)+1+k));
 if(!adjacent){
  for(const [i,box] of boxes.entries()){
   // Membership and nonstandard features are checked before this call.
   // Even a visually transparent shell can change child opacity or be an
   // interaction/isolation boundary. Only the inert native form is movable.
   if(!treeSideWindowInert(box))return reject(i,'有外观或不透明的端别设置，不能跨过其它图层');
  }
  const owner=new Map(rows.flatMap((list,i)=>list.map(node=>[node,i])));
  let last=-1;
  for(const [i,list] of rows.entries()){
   const start=positions.get(list[0]),end=positions.get(list.at(-1)),members=new Set(list);
   if(!Number.isInteger(start)||!Number.isInteger(end)||!interleave&&start<=last)
    return reject(i,'的内容与其它窗的原叠放顺序交错，不能自动收齐');
   for(let pos=start+1;pos<end;pos++){
    const layer=page.layers[pos];
    if(!shells.has(layer)&&!members.has(layer)&&!(interleave&&owner.has(layer)))return reject(i,'内的图文夹着「'+itemName(layer).slice(0,24)+'」，不能改变原遮挡或点击顺序');
   }
   last=end;
  }
 }
 return {rows:rows.map((nodes,i)=>({box:boxes[i],anchor:nodes[0],nodes})),adjacent};
}
function treeSideShape(p,outer,aside,pageCount=doc?.pages?.length??0,onOrderIssue=null,stack=false){
 const boxes=treeChildren(p,aside);
 if(boxes.length!==3||boxes.some(o=>o.kind!=='frame'))return null;
 const lists=boxes.map(box=>treeChildren(p,box));
 const isTextWindow=ls=>ls.length>=2&&ls.length<=4&&ls.every(n=>n.kind==='text');
 const textWindows=new Set(boxes.filter((_,i)=>(stack||i===2)&&isTextWindow(lists[i])));
 if(lists.some((list,i)=>!textWindows.has(boxes[i])&&(!list.length||list.length>2||list.filter(o=>o.kind==='text').length!==1)))return null;
 if(textWindows.size&&(!boxes.every(treeSideWindowInert)||lists.some((ls,i)=>
    ls.some(o=>o.kind!=='text'||o.link!=null||textWindows.has(boxes[i])&&(o.paragraph!==true||
    Object.values(o.variants||{}).some(v=>!v||Object.hasOwn(v,'link')||v.paragraph===false)))))){
   const i=boxes.findIndex(box=>textWindows.has(box));
   onOrderIssue?.('侧栏窗「'+itemName(lists[i][0]).slice(0,24)+'」需要透明窗，并使用无链接、可换行的原生文字。原布局未改。');
   return null;
 }
 const leaves=lists.flat();
 if(leaves.filter(o=>o.kind==='image').length>1||leaves.filter(o=>o.link!=null).length>1)return null;
 const plain=(o,keys,pageCount)=>{
  if(!Object.keys(o).every(k=>keys.has(k))||o.locked||o.placement!=null||
     ![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0)return false;
  if(o.variants&&(Array.isArray(o.variants)||Object.entries(o.variants).some(([d,v])=>
   !/^[012]$/.test(d)||!v||Array.isArray(v)||Object.keys(v).some(k=>!keys.has(k)||!sideVariantKeys.has(k)))))return false;
  // A native image may keep its one existing basic box shadow; no paint
  // stack, masks, custom SVG, components or foreign effects become eligible.
  const nativeShadow=o.kind==='image'&&[o,...Object.values(o.variants||{})].some(v=>v.shadow!=null);
  if(nativeShadow){
   const without=v=>{const {shadow,...rest}=v;return rest};
   if([o,...Object.values(o.variants||{})].some(v=>v.shadow!=null&&typeof v.shadow!=='boolean')||
      !treeNative({...without(o),variants:o.variants&&Object.fromEntries(Object.entries(o.variants).map(([d,v])=>[d,without(v)]))}))return false;
  }else if(!treeNative(o,o.kind==='frame'))return false;
  if(o.kind==='frame')return o.contentFrame===true&&o.link==null;
  if(o.kind==='text')return typeof o.text==='string'&&o.text.trim()&&
    (o.link==null||Number.isInteger(o.link)&&o.link>=0&&o.link<pageCount);
  return o.kind==='image'&&o.link==null&&/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(o.source||'')&&
   [o,...Object.values(o.variants||{})].every(v=>v.fit==null||['cover','contain'].includes(v.fit));
 };
 // Page links are validated by validate(project), and foreign-project
 // references never enter the role shape. Geometry-only dry runs can use
 // the owning document's explicit page count (no fabricated extra targets).

 for(const [i,box] of boxes.entries()){
  if(!plain(box,sideFrameKeys,pageCount))return null;
  const list=lists[i];
  if(list.some(o=>!plain(o,o.kind==='text'?sideTextKeys:sideImageKeys,pageCount)||treeChildren(p,o).length))return null;
 }
 // A new native text stack may gather only the other inert cards’ text for DOM order.
 // The author’s physical tape never changes; preview must first verify original ink
 // and both window boxes are disjoint on every supported device. External layers
 // are still refused by the same order fence even when their geometric box is empty.
 const interleave=stack&&textWindows.size>0;
 const logical=treeSideWindowRows(p,boxes,lists,interleave);
 if(logical.error){onOrderIssue?.(logical.error);return null}
 const family=[...outer.family,...leaves],idset=new Set(family.map(o=>o.id));
 if(idset.size!==family.length||p.layers.filter(o=>idset.has(o.id)).length!==family.length||
    p.groups?.some(g=>g.members?.some(k=>idset.has(k)))||
    p.layers.some(o=>!idset.has(o.id)&&[o,...Object.values(o.variants||{})].some(v=>v&&(
     idset.has(v.placement?.id)||idset.has(v.clipPathRef?.id)||idset.has(v.tapMotion?.target)||
     v.visitorToggle?.targets?.some(k=>idset.has(k))))))return null;
 return {aside,boxes,lists:logical.rows.map(r=>r.nodes),windowRows:logical.rows,leaves,family,idset,textWindows};
}
function treeSideValues(o,d){
 const v=rawResolved({...o,variants:undefined},0);
 return pointGeometry({...v,...o.variants?.[d]});
}
function treeSideLocal(o,box,d){
 const v=treeSideValues(o,d),authored=rawResolved({...box,variants:undefined},0),local=rawResolved(box,d),q=o.variants?.[d];
 const bx=Object.hasOwn(q||{},'x')?local.x:authored.x,by=Object.hasOwn(q||{},'y')?local.y:authored.y;
 return {...v,x:round(v.x-bx),y:round(v.y-by)};
}
const treeSideAir=24;
function treeSidePinInfo(info){
 if(!info||info.lists.length!==3||info.lists.slice(0,2).some(ls=>ls.length!==1||ls[0].kind!=='text')||info.lists[2].length!==2)return null;
 const box=info.boxes[2],image=info.lists[2].find(n=>n.kind==='image'),text=info.lists[2].find(n=>n.kind==='text');
 if(!image||!text)return null;
 // This shape is checked from the homepage with no authoring document open.
 // A raw explicit x is authored intent; never replace it with the shared pin.
 const right=round(box.w-(image.x-box.x)-image.w);
 const conflict=Object.values(image.variants||{}).some(v=>Object.hasOwn(v,'x'));
 const belowConflict=Object.values(image.variants||{}).some(v=>Object.hasOwn(v,'y'));
 return {image,box,text,right,conflict,belowConflict};
}
function treeSidePinValid(info,policy,plain=false){
 if(typeof policy==='string')return true;
 if(policy.textStack===true)return info.textWindows.size>0&&(!policy.textReading||plain);
 if(policy.textReading||plain&&!policy.shrink&&!policy.pin&&!policy.reading)return plain&&!policy.shrink&&!policy.pin&&!policy.reading;
 const a=treeSidePinInfo(info);if(!a)return false;
 if(!policy.pin)return true;
 return !a.conflict&&a.image.id===policy.pin.id&&(!policy.pin.below||!a.belowConflict);
}
const treeSideCeil=n=>Math.ceil((n-1e-7)*10)/10;
function treeSideRowWidths(text,image,pin){
 const ink=text.x+text.w,side=treeSideCeil(ink+treeSideAir+image.w+pin.right),
  below=treeSideCeil(Math.max(ink,image.w+pin.right));
 return {side,below};
}
function treeSideRequired(info,d,policy){
 return info.boxes.map((box,i)=>{
  const v=treeSideValues(box,d);
  if(info.textWindows.has(box))return treeSideCeil(Math.max(...info.lists[i].map(n=>{
   const r=treeSideLocal(n,box,d);return r.x+(policy?.textStack&&(Number.isFinite(box.variants?.[d]?.w)||Number.isFinite(n.variants?.[d]?.w))?
     (Number.isFinite(box.variants?.[d]?.w)?Math.max(0,v.w-r.x):r.w):Math.min(r.w,Math.max(48,4*(r.size+Math.max(0,r.spacing||0)))));
  })));
  if(!policy?.shrink)return v.w;
  const ls=info.lists[i].map(n=>[n,treeSideLocal(n,box,d)]),t=ls.find(([,leaf])=>leaf.kind==='text')?.[1],image=ls.find(([,leaf])=>leaf.kind==='image');
  if(!t)return v.w;
  const textRight=t.x+t.w;
  if(image&&policy.pin?.id===image[0].id){
   const w=treeSideRowWidths(t,image[1],policy.pin);
   return policy.pin.below?w.below:w.side;
  }
  return treeSideCeil(image?Math.max(textRight+treeSideAir,image[1].x+image[1].w):textRight+treeSideAir);
 });
}
function treeSideWindowWidth(box,d,policy,available,textWindow=false){
 const w=treeSideValues(box,d).w;
 return (textWindow||policy?.shrink)&&Number.isFinite(available)&&available<w-.005?available:w;
}
function treeSideRenderLocal(n,box,d,w,policy){
 const v=treeSideLocal(n,box,d);
 if(policy?.shrink&&policy.pin?.id===n.id&&w<treeSideValues(box,d).w-.005)
  v.x=Math.min(v.x,round(w-policy.pin.right-v.w));
 return v;
}
function treeSideTextRows(box,leaves,d){
 let bottom=0;
 return leaves.map(node=>{
  const v=treeSideLocal(node,box,d),gap=Math.max(0,round(v.y-bottom));
  bottom=v.y+v.h;
  return {node,v,gap};
 });
}
function treeSideWindowLayout(box,leaves,d,w,policy,draft){
 const h=treeSideValues(box,d).h;
 if(leaves.length>=2&&leaves.every(n=>n.kind==='text')){
  let paintedBottom=0;
  const rows=treeSideTextRows(box,leaves,d).map(({node,v,gap})=>{
   const text=draft?.o===node?draft.value:v.text,y=round(Math.max(v.y,paintedBottom+gap)),mw=Math.max(1,Math.min(v.w,w-v.x));
   const height=Math.max(v.h,paragraphHeight({...v,w:mw,text}));
   paintedBottom=y+height;
   return {node,v:{...v,w:mw,y,h:height,paragraph:true}};
  });
  return {h:round(Math.max(h,paintedBottom)),rows};
 }
 const rows=leaves.map(n=>{
  const v=treeSideRenderLocal(n,box,d,w,policy),paragraph=v.kind==='text'&&v.paragraph===true;
  const height=paragraph?Math.max(v.h,paragraphHeight({...v,text:draft?.o===n?draft.value:v.text})):v.h;
  return {node:n,v:{...v,h:height,paragraph}};
 });
 const pin=policy?.pin;
 if(!policy?.shrink||pin?.below!=='after-text')return {h,rows};
 const photo=rows.find(a=>a.node.id===pin.id),text=rows.find(a=>a.v.kind==='text');
 if(!photo||!text)return {h,rows};
 const original=treeSideLocal(photo.node,box,d),fit=treeSideRowWidths(text.v,original,pin);
 // At the transition only the new narrow rule changes. Both native rows and
 // their authored positions stay exact at widths that can keep them abreast.
 if(w+.005>=fit.side||w+.005<fit.below)return {h,rows};
 const y=round(Math.max(original.y,text.v.y+text.v.h+treeSideAir)),x=Math.min(original.x,round(w-pin.right-original.w));
 const priorBottom=Math.max(0,h-original.y-original.h);
 const bottom=Math.max(priorBottom,original.shadow?treeSideAir+Math.max(0,original.dy||0):0);
 photo.v={...photo.v,x,y};
 return {h:round(Math.max(h,y+photo.v.h+bottom)),rows};
}
function treeSideNeed(info,d){
 const values=info.boxes.map(o=>treeSideValues(o,d).w);
 return Math.max(...values);
}
function treeSideTitle(info,d){
 const widths=info.boxes.map(o=>treeSideValues(o,d).w),i=widths.indexOf(Math.max(...widths));
 return i<0?'原生窗口':itemName(info.lists[i][0]).slice(0,32);
}
// Same 0.1 CSS-pixel rounding as wcFlowOuter/wcFlowInset. Keeping it local to
// this protected mode avoids reinterpreting old responsive projects.
const treeSidePadding=w=>Math.min(24,Math.max(6,Math.round(w*.375)/10),w/4);
function treeSideGeometry(root,rule,track,d,w,policy,need){
 const x=rawResolved(root,d).x,standard=Math.min(rule.maxWidth,w-x-16);
 const room=(outer,pad)=>{
  const inside=outer-2*pad,aside=inside+.00001>=rule.switchAt?track:inside;
  return aside-2*treeSidePadding(aside)
 };
 const standardRoom=room(standard,treeSidePadding(standard));
 const compact=treeSideGutters(policy)==='compact'&&d===2&&w<=480&&standardRoom+.01<need;
 const width0=compact?Math.min(rule.maxWidth,w):standard,padX=compact?6:treeSidePadding(width0);
 return {compact,x:compact?0:x,width:width0,padX,available:room(width0,padX)};
}
function treeSideWidthIssue(outer,cfg,info,policy,d,w=width(d)){
 const authored=treeSideNeed(info,d),requirements=treeSideRequired(info,d,policy),need=Math.max(...requirements);
 const a=treeSideGeometry(outer,cfg[0],cfg[3].track,d,w,policy,authored);
 const p=policy?.shrink&&policy.pin&&treeSidePinInfo(info);
 if(p&&a.available<authored-.005){
  const v=treeSideLocal(p.image,p.box,d),box=treeSideValues(p.box,d);
  if(v.x+v.w+policy.pin.right>box.w+.05||v.shadow&&(Math.abs(v.dx||0)>1||!treeNumber(v.blur??0,0,24)))
   return deviceNames[d]+' '+w+' px：原图位置或阴影无法安全保留右距，保持原位或加宽。';
 }
 const canFit=policy?.shrink||info.textWindows.size;
 const i=requirements.indexOf(need),name=canFit&&i>=0?itemName(info.lists[i][0]).slice(0,32):treeSideTitle(info,d);
 return !Number.isFinite(need)||need<=0||a.available+(canFit ? .005 : .05)<need?
  deviceNames[d]+' '+w+' px：侧栏窗口「'+name+'」'+(canFit?'至少需要 ':'原宽 ')+round(need)+' px，框内只有 '+round(a.available)+' px。不缩放窗内图文。':'';
}
function treeSideOnPage(p){
 const root=p?.layers?.find(n=>Object.hasOwn(n,treeSideField));
 const info=root&&treeDescribe(p,root,true);
 return info?.sideWindows?info:null;
}
const treeSideFixedDimensions=new Set(['w','h','size','lh','spacing','r','blur','dx','dy']);
function treeSideEditFixedPixels(o,k){
 if(!hasResponsiveSideWindows(doc)||!treeSideFixedDimensions.has(k))return false;
 const window=treeSideOnPage(pg())?.sideWindows;
 return !!window&&(window.boxes.includes(o)||window.leaves.includes(o));
}
function treeSideReadingInfo(p,t){
 const policy=t?.root[treeSideField],a=treeSidePinInfo(t?.sideWindows);
 if(!policy?.shrink||policy.pin?.below!=='after-text'||treeSideGutters(policy)!=='compact'||!a||
    p.layers.length!==t.idset.size||p.layers.some(n=>!t.idset.has(n.id))||!/^[a-z0-9-]{1,90}$/i.test(t.root.id))return null;
 const info=t.sideWindows,pic=treeSideLocal(a.image,a.box,2),cfg=t.root[treeRule],track=t.aside[treeRule].track;
 const authored=treeSideNeed(info,2),need=Math.max(...treeSideRequired(info,2,policy));
 const room=w=>treeSideGeometry(t.root,cfg,track,2,w,policy,authored);
 if(!room(270).compact||room(270).available+.005<need||!treeNumber(pic.w,1,1000)||!treeNumber(pic.h,1,1000))return null;
 // This strict family is in its compact outer mode across the low range.
 // Derive the first viable window layout from its real content, not a device label.
 let lo=1,hi=270;while(lo<hi){const m=Math.floor((lo+hi)/2);if(room(m).available+.005>=need)hi=m;else lo=m+1}
 return {floor:lo,need,pic,right:policy.pin.right,key:'read-'+t.root.id};
}
function treePlainReadingInfo(t,views){
 const phone=views[2],root=t.root,cfg=root[treeRule],policy=root[treeSideField],d=2;
 if(phone?.d!==2||!treeNumber(phone.max,150,600))return null;
 const authored=treeSideNeed(t.sideWindows,d),track=t.aside[treeRule].track;
 const required=policy?.textStack?Math.max(...treeSideRequired(t.sideWindows,d,policy)):authored;
 let floor=0,transition=0;
 for(let w=150;w<=phone.max;w++){
  const g=treeSideGeometry(root,cfg,track,d,w,policy,authored),fits=g.available+(policy?.textStack ? .005 : .05)>=required;
  if(fits&&!floor)floor=w;
  if(!fits&&floor)return null;
  if(!g.compact&&!transition)transition=w;
  if(g.compact&&transition)return null;
 }
 return floor&&floor<=phone.w&&transition>phone.w?{floor,transition,phone:phone.w}:null
}
function treePlainReadingCSS(t,reading,focused=false){
 const s=(focused?'.previewSite ':'')+'.wcFlowTree.wcflow-'+t.root.id;
 const body=s+'{margin-inline:0!important;width:100%!important}'+
  s+' :is(.wcFlowOuter,.wcFlowInset){padding-inline:min(6px,4vw)!important}'+
  s+' :is(.wcFlowBranches,.wcFlowNavItems){grid-template-columns:minmax(0,1fr)!important}'+
  s+' .wcFlowWindow{width:100%!important;min-width:0!important;height:auto!important}'+
  s+' .wcFlowWindowLeaf{position:static!important;max-width:100%!important;width:auto!important;min-width:0!important;height:auto!important;min-height:0!important;white-space:pre-wrap!important;overflow-wrap:anywhere!important}'+
  s+' .wcFlowRow{min-width:0!important;overflow-wrap:anywhere!important;white-space:pre-wrap!important}'+
   (t.root[treeSideField]?.textStack?s+' .wcFlowWindow[data-side-text-stack]{min-height:0!important}'+s+' .wcFlowWindowLeaf[data-side-text-row]{margin-top:0!important}':'');
 return focused?body:'@media(width < '+reading.floor+'px){'+body+'}'
}
function treeSideNarrowInspection(p){
 const t=p&&treeSideOnPage(p),policy=t?.root[treeSideField];
 return (p&&treeSideTitleActive(p)||policy?.reading==='vertical'&&treeSideReadingInfo(p,t)||
  policy?.textReading==='vertical'&&treePlainNativeSite(p,t,doc.pages.length)&&treePlainReadingInfo(t,websiteScenes(p)))?150:policy?.shrink&&policy.pin?.below==='after-text'?270:320;
}
function treeSideReadingCSS(t,j){
 if(!j)return '';
 const s='.wcflow-'+t.root.id,leaf=s+' .wcFlowWindowLeaf',photo=leaf+':has(img)',frames=s+' .wcFlowBranches,'+s+' .wcFlowNavItems';
 return '@container '+j.key+' (width < '+j.floor+'px){'+
  frames+'{grid-template-columns:minmax(0,1fr)!important}'+s+' .wcFlowWindow{height:auto!important;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:8px 0 10px}'+
  leaf+'{position:static!important;left:auto!important;top:auto!important;overflow-wrap:anywhere;white-space:normal}'+
  leaf+':not(:has(img)){width:auto!important;height:auto!important;max-width:100%}'+
  photo+'{position:relative!important;width:min('+j.pic.w+'px,100%)!important;height:auto!important;aspect-ratio:'+j.pic.w+'/'+j.pic.h+
  ';justify-self:end;margin-inline-end:min('+j.right+'px,max(0px,calc(100% - '+j.pic.w+'px)));margin-bottom:24px}'+
  photo+' img{position:absolute;inset:0;width:100%;height:100%}}'+
  '@container '+j.key+' (width < '+Math.min(j.floor,j.pic.w+24)+'px){'+s+' .wcFlowOuter,'+s+' .wcFlowInset{padding-inline:2px!important}}'
}
function treeSideProtectedOutput(p=doc){
 return hasResponsiveSideWindows(p)&&p.pages.some(page=>page.layers.some(n=>Object.hasOwn(n,treeSideField)));
}

// Retain the previous linked-body contract verbatim for ordinary responsive trees
// and for formal local ZIP. A plain authored body has its own narrow editor path.
function treeLinkedMainShape(b){
 return b.length>=2&&b.length<=4&&b.filter(n=>n.kind==='image').length<=1&&
  b.filter(n=>Number.isInteger(n.link)).length===1&&b.at(-1)?.kind==='text'&&
  Number.isInteger(b.at(-1).link)&&b.some(n=>n.kind==='text'&&n.link==null)
}
function treePlainMainShape(b,nav,side,pageCount){
 if(!side||!side.boxes.every(treeSideWindowInert)||b.length<2||b.length>4)return false;
 if(!nav.every(o=>Number.isInteger(o.link)&&o.link>=0&&o.link<pageCount&&
   Object.values(o.variants||{}).every(v=>v&&!Object.hasOwn(v,'link'))))return false;
 return b.every(o=>o.kind==='text'&&!o.locked&&o.link==null&&Object.keys(o).every(k=>sideTextKeys.has(k))&&
  Object.values(o.variants||{}).every(v=>v&&!Array.isArray(v)&&v.link==null&&
   Object.keys(v).every(k=>sideVariantKeys.has(k)||k==='link')))
}
// Keep the existing exact legacy pure-text gate. A new stack may carry only
// already-supported native typeface/ink overrides on its paragraph rows;
// the emitted tree has identical text, IDs, navigation and nesting at every width.
const treeStackPrintVariantKeys=new Set('color size weight lh spacing font align underline italic'.split(' '));
function treePlainExportText(o,flow=false){
 const variants=Object.values(o.variants||{});
 const print=v=>/^#[0-9a-f]{6}$/i.test(v.color)&&/^arial$/i.test(v.font||'Arial')&&treeNumber(v.size,12,56)&&
  treeNumber(v.lh??v.size*1.2,v.size,112)&&treeNumber(v.spacing??0,-4,4)&&treeNumber(v.weight??400,100,900)&&
  [undefined,'left','center','right'].includes(v.align);
 return o.kind==='text'&&!o.locked&&o.opacity===100&&!o.r&&(!o.bg||o.bg==='transparent')&&
   Object.keys(o).every(k=>sideTextKeys.has(k))&&
   Object.keys(o.variants||{}).length===(flow?variants.length:0)&&
   variants.every(v=>Object.keys(v).every(k=>treeStackPrintVariantKeys.has(k))&&print({...o,...v}))&&
   /^[ -~\u3400-\u4dbf\u4e00-\u9fff、。，：；！？「」『』《》·（）—…]+$/u.test(o.text)&&o.text.trim()&&o.text.length<=(flow?256:64)&&print(o)
}
const treeThreeNavFamily=(nav,side,pageCount)=>!!side&&pageCount===3&&nav.length===3&&side.boxes.every(treeSideWindowInert)&&
 side.lists.every(ls=>ls.every(o=>o.kind==='text'&&o.link==null))&&nav.every(o=>o.kind==='text'&&Number.isInteger(o.link)&&o.link>=0&&o.link<3&&
   Object.values(o.variants||{}).every(v=>v&&!Object.hasOwn(v,'link')))&&new Set(nav.map(o=>o.link)).size===3;
function treeNavNativeText(o,raw,available,d){
 const q=o.variants?.[d]||{};return {...raw,w:Math.min(available,q.w??available),paragraph:true,h:q.h??raw.lh};
}
function treePlainNativeSite(p,t,pageCount){
 const side=t?.sideWindows,b=t?.lists?.[1],nav=t?.lists?.[0],stack=t?.root[treeSideField]?.textStack===true,
  paragraphs=new Set(stack&&side?side.windowRows.filter(r=>side.textWindows.has(r.box)).flatMap(r=>r.nodes):[]);
  return !!(side&&b&&nav&&treeSideGutters(t.root[treeSideField])==='compact'&&
   (pageCount===2&&nav.length===2&&nav.some(o=>o.link===0)&&nav.some(o=>o.link===1)||treeThreeNavFamily(nav,side,pageCount))&&treePlainMainShape(b,nav,side,pageCount)&&
  p.layers.length===side.idset.size&&side.family.every(n=>treeLinkedId(n.id)&&p.layers.includes(n)&&
    (n.kind==='frame'?treeSideWindowInert(n)&&!Object.keys(n.variants||{}).length:treePlainExportText(n,paragraphs.has(n))))&&
   side.windowRows.every(({box,nodes})=>(stack&&side.textWindows.has(box)||nodes.length===1)&&nodes.every(n=>n.kind==='text'&&n.link==null)))
}
function treeDescribe(p,root,rules=false,pageCount=doc?.pages?.length??0){
 const shape=treeFrameShape(p,root);if(!shape)return null;
 const {direct:physical}=shape;
 // V1 still binds roles to its original physical positions. A protected,
 // explicit content order can bind the same three roles to real frame IDs.
 const explicit=rules&&outerOrderShape(root,physical);
 const direct=explicit?treeRoles.slice(1).map(role=>physical.find(o=>o[treeRule]?.role===role)):physical;
 if(direct.includes(undefined)||new Set(direct).size!==3)return null;
 const [nav,main,aside]=direct,lists=direct.map(o=>treeChildren(p,o)),[a,b,c]=lists;
 const special=Object.hasOwn(root,treeSideField),sideWindows=special&&treeSidePolicyOK(root[treeSideField])&&treeSideShape(p,shape,aside,pageCount,null,root[treeSideField]?.textStack===true);
 if(special&&!sideWindows)return null;
  const nav3=treeThreeNavFamily(a,sideWindows,pageCount);
  if(![a,b,...(sideWindows?[]:[c])].flat().every(o=>treeNativeLeaf(p,o))||a.length!==2&&!nav3||a.some(n=>n.kind!=='text'||!Number.isInteger(n.link))||
   (a.length!==3&&Object.hasOwn(nav,outerOrderField))||nav3&&(!treePlainMainShape(b,a,sideWindows,pageCount)||rules&&!outerOrderShape(nav,a))||
   !treeLinkedMainShape(b)&&!treePlainMainShape(b,a,sideWindows,pageCount)||
  !sideWindows&&(c.length!==3||c.some(n=>n.kind!=='text'||n.link!=null)))return null;
 if(rules){
  const frames=[root,...direct];if(frames.some((f,i)=>!treeRuleValid(f[treeRule])||f[treeRule].role!==treeRoles[i]))return null;
  const [k,n,,s]=frames.map(f=>f[treeRule]);if(k.switchAt<n.track+s.track+2*k.gap+160)return null;
 }else if(shape.family.some(o=>Object.hasOwn(o,treeRule)))return null;
 const result={...shape,...(sideWindows?{sideWindows,family:sideWindows.family,idset:sideWindows.idset}:{}),physical,direct,lists,nav,main,aside,ordered:outerOrderNodes(root,physical),
   orderedLists:[nav3&&rules?outerOrderNodes(nav,a):a,b,rules?outerOrderNodes(aside,c):c]};
  // A pre-stack last-window project keeps its existing order and meaning.
  if(sideWindows?.textWindows.size&&!root[treeSideField]?.textStack&&!sideWindows.textWindows.has(result.orderedLists[2].at(-1)))return null;
  if(special&&(root[treeSideField]?.titleReading!=null&&Array.isArray(root[treeSideField].titleReading)!==nav3||
    !treeSidePinValid(sideWindows,root[treeSideField],treePlainNativeSite(p,result,pageCount))))return null;
 return result;
}
function validateResponsiveTree(p){
 const marked=hasResponsiveTree(p),ordered=hasResponsiveTreeOrder(p),windows=hasResponsiveSideWindows(p);
 if(Object.hasOwn(p,'responsiveSideWindowsBase')!==windows||windows&&(p.responsiveSideWindowsBase!==responsiveTreeOrderSchema||p.responsiveTreeBase!=='webcraft-study-1'))throw Error(treeBad);
 if(Object.hasOwn(p,'responsiveTreeOrderBase')!==ordered||ordered&&p.responsiveTreeOrderBase!==responsiveTreeSchema)throw Error(treeBad);
 if(Object.hasOwn(p,'responsiveTreeBase')!==marked||marked&&typeof p.responsiveTreeBase!=='string')throw Error(treeBad);
 const incompatible=o=>!!(o&&(Object.hasOwn(o,outerOrderField)||Object.hasOwn(o,treeRule)||Object.hasOwn(o,treeSideField)||Object.values(o.variants||{}).some(v=>v&&(Object.hasOwn(v,treeRule)||Object.hasOwn(v,outerOrderField)||Object.hasOwn(v,treeSideField)))));
 if(p.bench?.layers?.some(incompatible))throw Error(treeBad);
 if(Object.values(p.parts||{}).some(q=>q?.tree?.some(incompatible)))throw Error(treeBad);
 let roots=0;for(const page of p.pages){
  if(!Array.isArray(page.layers))continue;
  const markedLayers=page.layers.filter(o=>o&&Object.hasOwn(o,treeRule)),r=markedLayers.find(n=>n[treeRule]?.role==='root');
  if(page.layers.some(o=>Object.hasOwn(o||{},treeSideField)&&(!windows||o!==r||!treeSidePolicyOK(o[treeSideField]))||Object.values(o?.variants||{}).some(n=>n&&(Object.hasOwn(n,treeRule)||Object.hasOwn(n,outerOrderField)||Object.hasOwn(n,treeSideField)))))throw Error(treeBad);
  if(page.layers.some(o=>o&&Object.hasOwn(o,outerOrderField)&&(!ordered||!r||
    !(o===r||o.parent===r.id&&['aside','nav'].includes(o[treeRule]?.role))||!outerOrderShape(o,treeChildren(page,o)))))throw Error(treeBad);
  if(!markedLayers.length)continue;
  if(!marked||markedLayers.length!==4||!r||++roots>1||p.custom||windows&&!Object.hasOwn(r,treeSideField)||!treeDescribe(page,r,true,p.pages.length))throw Error(treeBad)
 }
}
function responsiveTreeRoot(p,o){
 if(!o||!p?.layers)return null;
 const layer=o;
 for(let i=0;o&&i<3;i++,o=p.layers.find(f=>f.id===o.parent))if(o[treeRule]?.role==='root'||o[pairField])return o;
 // An ordinary tree keeps its previous depth. An exact sidebar card leaf
 // retains the same reparent/copy protection as its confirmed native family.
 if(o?.[treeSideField]){const t=treeDescribe(p,o,true);if(t?.sideWindows?.leaves.includes(layer))return o}
 return null
}
function treeActiveTarget(o){return !!(doc&&o&&(v1StructureRoot(doc,pg(),o)||responsiveTreeRoot(pg(),o)))}
function treePositionOwned(o){return !!(o?.parent&&treeActiveTarget(o))}
function projectTreeFrame(p,o,v,d,w,offer){
 const cfg=o[treeRule];
 if(!cfg||!treeRuleValid(cfg)||d>2)return null;
 const t=cfg.role==='root'&&o[treeSideField]&&treeDescribe(p,o,true);
 const side=t?.sideWindows&&treeSideGeometry(o,cfg,t.aside[treeRule].track,d,w,o[treeSideField],treeSideNeed(t.sideWindows,d));
 const outer=side?.width??(cfg.role==='root'?Math.min(cfg.maxWidth,w-v.x-16):offer??v.w);
 if(!treeNumber(outer,64,2400))return null;
 const padding=p.layers.some(n=>n[treeSideField])?treeSidePadding(outer):null;
 const room=outer-2*(side?.padX??padding??frameFlowPadding(outer));
 const axis=cfg.role==='root'&&room+.00001>=cfg.switchAt||cfg.role==='nav'&&room+.00001>=cfg.switchAt?'row':'column';
 return {...v,...(side?{x:side.x,treeInlinePadding:side.padX}:{}),...(padding==null?{}:{treeBlockPadding:padding}),w:outer,flow:true,frameAxis:axis,stackGap:cfg.gap,responsiveLayout:cfg,treeLayout:true,
  ...(cfg.role==='nav'&&outerOrderShape(o,treeChildren(p,o))?{treeThreeNav:true,[outerOrderField]:o[outerOrderField]}:{})};
}
function treeOfferedWidths(box,rows,pad){
 if(!box?.treeLayout)return [];
 const room=box.w-2*pad;
 if(box.frameAxis!=='row')return rows.map(o=>o[treeRule]?room:undefined);
 const gap=box.responsiveLayout.gap;
 if(box.responsiveLayout.role==='nav')return rows.map(()=>Math.max(1,(room-gap*(rows.length-1))/rows.length));
 const left=room-gap*(rows.length-1)-rows.reduce((s,o)=>s+(o[treeRule]?.track||0),0);
 return rows.map(o=>o[treeRule]?.track??Math.max(1,left));
}
function treeDefaults(info){
 const l=Math.round(info.nav.w),r=Math.round(info.aside.w),gap=24;
 return [
  {role:'root',maxWidth:Math.round(info.root.w),switchAt:Math.max(740,l+r+2*gap+160),gap},
  {role:'nav',track:l,switchAt:244,gap:10},{role:'main',gap:14},{role:'aside',track:r,gap:8}
 ]
}
function installTreeRules(page,id,cfg,assembly=null){
 const root=page.layers.find(o=>o.id===id),physical=treeChildren(page,root);
 const byRole=assembly?assembly.roles.map(k=>physical.find(o=>o.id===k)):
   outerOrderShape(root,physical)?treeRoles.slice(1).map(role=>physical.find(n=>n[treeRule]?.role===role)):physical;
 if(byRole.length!==3||byRole.includes(undefined)||new Set(byRole).size!==3)throw Error(treeBad);
 for(const [i,o] of [root,...byRole].entries())o[treeRule]=clone(cfg[i]);
 if(assembly?.outer)root[outerOrderField]=assembly.outer.slice();
 if(assembly?.nav)byRole[0][outerOrderField]=assembly.nav.slice();
 if(assembly?.aside)byRole[2][outerOrderField]=assembly.aside.slice();
 if(treeSidePolicyOK(assembly?.sideWindows))root[treeSideField]=clone(assembly.sideWindows);
}
function treeSequenceLooksAuthored(boxes,axis){
 return boxes.every((a,i)=>!i||(axis==='row'?a.x>=boxes[i-1].x+boxes[i-1].w-.1:a.y>=boxes[i-1].y+boxes[i-1].h-.1))
}
function treeDisjointInk(boxes){
 return boxes.every((a,i)=>a&&[a.x,a.y,a.w,a.h].every(Number.isFinite)&&boxes.slice(0,i).every(b=>!columnIntersects(a,b)));
}
function responsiveTreePlan(p,root,cfg,initial=false,assembly=null){
 const original=clone(p),trial=clone(p),nr=trial.layers.find(o=>o.id===root.id);
 installTreeRules(trial,nr.id,cfg,assembly);
 const info=treeDescribe(trial,nr,true);if(!info)return {reason:treeBad};
 const snapshots=[],names=info.direct.map(itemName);
 for(const d of treeDevice){
  if(info.sideWindows){const issue=treeSideWidthIssue(nr,cfg,info.sideWindows,nr[treeSideField],d);if(issue)return {reason:issue}}
  const prior=columnSnapshot(original,d),next=columnSnapshot(trial,d),rootBox=next.get(nr.id);
   if(initial&&info.sideWindows?.textWindows.size){
    const t=info.sideWindows,stack=nr[treeSideField]?.textStack===true;
    for(const box of t.textWindows){
     const i=t.boxes.indexOf(box),ls=t.lists[i],a=prior.get(box.id),kids=ls.map(n=>prior.get(n.id));
     const authored=ls.map(n=>treeSideLocal(n,box,d));
     const peers=stack?t.boxes.filter(n=>n!==box):t.boxes.slice(0,i);
     const siblings=stack?t.lists.filter((_,j)=>i!==j).flat():t.lists.slice(0,i).flat();
     if(!a||!treeDisjointInk(kids)||!treeSequenceLooksAuthored(kids,'column')||!treeSequenceLooksAuthored(authored,'column')||
        authored.some(r=>r.x<-.05||r.y<-.05||r.x+r.w>treeSideValues(box,d).w+.05)||
        peers.some(peer=>{const b=prior.get(peer.id);return !b||stack&&columnIntersects(a,b)||kids.some(k=>columnIntersects(k,b))})||
        siblings.some(n=>{const b=prior.get(n.id);return !b||kids.some(k=>columnIntersects(k,b))}))
      return {reason:deviceNames[d]+'的侧栏窗「'+itemName(ls[0])+'」有真实重叠、越宽或文字顺序冲突。保持自由布局。'};
    }
   }
  if(info.sideWindows)for(const [i,box] of info.sideWindows.boxes.entries()){
   const a=next.get(box.id),ls=info.sideWindows.lists[i],child=ls.map(n=>next.get(n.id));
   if(!a||child.some(q=>!q||q.x<a.x-.05||q.y<a.y-.05||q.x+q.w>a.x+a.w+.05||q.y+q.h>a.y+a.h+.05))
    return {reason:deviceNames[d]+'的侧栏窗口「'+itemName(ls[0])+'」原有内容超出窗内。保持自由布局。'};
  }
  if(initial){
   // Drawn leaf ink establishes the sequence. A free frame's unused tail does
   // not manufacture interference or authorize reordering a real child.
   const bounds=info.lists.map(ls=>{
    const a=ls.map(n=>prior.get(n.id)),x=Math.min(...a.map(k=>k.x)),y=Math.min(...a.map(k=>k.y));return {x,y,w:Math.max(...a.map(k=>k.x+k.w))-x,h:Math.max(...a.map(k=>k.y+k.h))-y}
   });
   const outerSafe=assembly?.outer?treeDisjointInk(bounds):treeSequenceLooksAuthored(bounds,d===0?'row':'column');
   const childrenSafe=info.lists.every((ls,i)=>{
    const before=ls.map(n=>prior.get(n.id));
    if(i===2&&assembly?.aside)return treeDisjointInk(before);
     if(i===0&&assembly?.nav)return info.orderedLists[0].length===3&&before.every(x=>x&&!x.hidden);
     if(i===0&&assembly?.outer)return ['row','column'].some(axis=>treeSequenceLooksAuthored(before,axis));
    return treeSequenceLooksAuthored(before,i===0&&d!==0?'row':'column');
   });
   if(!outerSafe||!childrenSafe)return {reason:deviceNames[d]+'有重叠内容或未确认的框内顺序，未改自由布局。'};
  }
   if(!rootBox||rootBox.x<0||rootBox.y<0||rootBox.x+rootBox.w>width(d)+.05)return {reason:deviceNames[d]+'画板宽 '+width(d)+' px，外框不能保留在画板上。自由布局未改。'};
   for(const [i,container] of info.direct.entries()){
    const a=next.get(container.id),ls=info.orderedLists[i],b=ls.map(n=>next.get(n.id)),label=deviceNames[d]+'的'+['导航','正文','侧栏'][i]+'「'+itemName(container)+'」';
    const right=Math.max(...b.map(x=>x.x+x.w));
    if(right>a.x+a.w+.1)return {reason:label+'宽 '+round(a.w)+' px，现有内容至少需 '+Math.ceil(right-a.x)+' px。自由布局未改。'};
    if(!b.every(x=>x.x>=a.x-.1&&x.y>=a.y-.1&&x.y+x.h<=a.y+a.h+.1)||
       !treeSequenceLooksAuthored(b,projectTreeFrame(trial,container,a,d,width(d),a.w)?.frameAxis))
     return {reason:label+'的尺寸或间距放不下现有内容。自由布局未改。'};
   }
  if(trial.layers.some(n=>!info.idset.has(n.id)&&(()=>{
   const a=prior.get(n.id),b=next.get(n.id);return ['x','y','w','h','link'].some(k=>a[k]!==b[k])||columnIntersects(rootBox,b)
  })()))return {reason:'会碰到框外图层，原布局未改。'};
  snapshots.push({d,names});
 }
 return {items:names,moves:snapshots,previewPage:trial};
}
function canReviewResponsiveTree(o){
 return !!(o&&doc&&sel.length===1&&!bench&&!partEdit&&!preview&&!master&&!editing&&!drafts.size&&!doc.custom&&
  doc.schema==='webcraft-study-1'&&dev<=2&&treeFrameShape(pg(),o));
}
let treeArrangementDraft=null,treeLinkFix=null;
const arrangementRoleNames={nav:'导航 · 可横可竖',main:'正文 · 填满可用宽',aside:'侧栏 · 保持竖排'};
function sameTreeArrangementOwner(j,o){
 return !!(doc&&o&&j?.owner===doc&&j.page===pg()&&j.frame===o&&one()===o&&j.rev===rev&&canReviewResponsiveTree(o));
}
function currentTreeArrangement(o){
 const j=treeArrangementDraft;
 return j?.device===dev&&!j.paperHold&&scope==='all'&&sameTreeArrangementOwner(j,o)?j:null
}
// Only an explicit handoff between the existing desktop and phone papers may
// suspend setup. The new paper still opens in its normal local edit scope.
function heldTreeArrangement(o){
 const j=treeArrangementDraft,h=j?.paperHold;
 return h&&compare&&dev===h.device&&scope==='device'&&tool==='select'&&
  h.pair.every((d,i)=>d===duo[i])&&sameTreeArrangementOwner(j,o)?j:null
}
function treeArrangementHandoffProjection(j){
 const s=treeFrameShape(j.page,j.frame),same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
 if(!s||!same(s.family,j.shape.family)||!s.lists.every((ls,i)=>same(ls,j.shape.lists[i])))return null;
 // Backing objects and their order are unchanged; also seal all authored
 // properties and effective paper widths at the handoff. Large image source
 // strings are compared directly instead of serializing an extra copy.
 const windowFamily=j.windowInfo&&treeSideShape(j.page,s,j.windowInfo.aside,j.owner.pages.length,null,true);
 if(j.windowInfo&&!windowFamily)return null;
 return {widths:treeDevice.map(d=>width(d)),members:(windowFamily?.family??s.family).map(o=>{
  const {source,...fields}=o;return [source,JSON.stringify(fields)]
 })};
}
function sameTreeArrangementProjection(a,b){
 return a&&b&&a.widths.every((w,i)=>w===b.widths[i])&&
  a.members.length===b.members.length&&a.members.every(([source,fields],i)=>source===b.members[i]?.[0]&&fields===b.members[i]?.[1]);
}
function suspendTreeArrangementForPaper(d,hit=null){
 if(!compare||duo.length!==2||!duo.includes(0)||!duo.includes(2)||!duo.includes(d)||
    !duo.includes(dev)||d===dev||tool!=='select'||treeLinkFix)return;
 const o=one(),j=currentTreeArrangement(o)||heldTreeArrangement(o);
 if(!j||hit&&o.id!==hit)return;
 const next=treeArrangementHandoffProjection(j);
 if(!next||j.paperHold&&!sameTreeArrangementProjection(next,j.paperHold.projection)){treeArrangementDraft=null;return}
 j.paperHold={device:d,pair:duo.slice(),projection:next};
}
function resumeTreeArrangementInAllScreens(){
 const j=heldTreeArrangement(one());if(!j)return;
 if(!sameTreeArrangementProjection(treeArrangementHandoffProjection(j),j.paperHold.projection)){treeArrangementDraft=null;return}
 j.device=dev;j.paperHold=null;j.reason=treeSetupIssue(j);
}
function abandonTreeArrangementAfterReferenceChange(){
 if(!treeArrangementDraft?.paperHold)return false;
 treeArrangementDraft=null;return true
}
function treeSetupLabel(info,i){
 const raw=itemName(info.direct[i]);
 if(!info.direct.some((n,j)=>i!==j&&itemName(n)===raw))return raw;
 const first=info.lists[i].find(n=>n.kind==='text'&&n.text?.trim());
 return raw+(first?' · '+itemName(first).slice(0,29):' · 第 '+(i+1)+' 个');
}
function treeAsideDraft(j){
 const indices=j.choices.flatMap((role,i)=>role==='aside'?[i]:[]);
 const frame=indices.length===1?j.shape.direct[indices[0]]:null;
 if(!frame){j.asideDraft=null;return null}
 if(j.asideDraft?.id!==frame.id)j.asideDraft={id:frame.id,raw:String(Math.round(frame.w))};
 return j.asideDraft;
}
function navigationMissingLinks(j){
 if(!j.choices.every(Boolean)||new Set(j.choices).size!==3)return [];
 const i=j.choices.indexOf('nav'),list=j.shape.lists[i];
 return (list.length===2||list.length===3&&j.windowInfo&&j.owner.pages.length===3)&&list.every(o=>o.kind==='text'&&treeNativeLeaf(j.page,o))?
  list.filter(o=>!o.locked&&(!Number.isInteger(o.link)||!j.owner.pages[o.link])):[];
}
function treeRepairMarkup(j){
 return navigationMissingLinks(j).map(o=>{
  const name=itemName(o),short=name.length>22?name.slice(0,21)+'…':name;
  return B('treeFixLink:'+o.id,'link-2','为「'+esc(short)+'」设链接','outline','为「'+name+'」设链接');
 }).join('');
}
function treeLinkFixContext(job=treeLinkFix){
 if(!job||job!==treeLinkFix)return null;
 const {draft:j,member,pending}=job;
 if(treeArrangementDraft!==j||doc!==j.owner||pg()!==j.page||dev!==j.device||scope!=='all'||one()!==member||
    !canReviewResponsiveTree(j.frame)||member.locked||editing||tool!=='select')return null;
 if(j.rev!==rev&&!(pending&&pending.rev===rev&&member.link===pending.value&&(!pending.target||doc.pages[pending.value]===pending.target)))return null;
 const shape=treeFrameShape(j.page,j.frame),lists=shape&&shape.lists[j.choices.indexOf('nav')];
 if(!shape||shape.direct.some((o,i)=>o.id!==j.frames[i])||!lists?.includes(member)||!treeNativeLeaf(j.page,member))return null;
 return job;
}
function beginTreeLinkFix(key,el){
 const j=currentTreeArrangement(one()),member=j&&navigationMissingLinks(j).find(o=>o.id===key);
 if(!member||!el?.closest('#right .treeSetupRepairs'))return;
 const job=treeLinkFix={draft:j,member,detail:openDetail,pending:null};
 openDetail='motion';
 selected(member.id);
 if(treeLinkFixContext(job)){
  const anchor=$('#right [data-a="link"]');
  if(anchor){
   anchor.scrollIntoView({block:'nearest'});
   openNativePageLink(anchor,true);
  }else returnTreeLinkFix();
 }
}
function returnTreeLinkFix(el){
 const job=treeLinkFixContext();if(!job||el&&!el.closest('#right .treeLinkReturn'))return;
 const {draft:j}=job;
 treeLinkFix=null;
 if(openDetail==='motion')openDetail=job.detail;
 j.reason=treeSetupIssue(j);
 selected(j.frame.id);
 const node=$('#right .treeSetupRepairs button')||$('#right [data-a=treeRunPreview]:not(:disabled)')||
  $('#right .treeSetupOrders button:not(:disabled)')||$('#right [data-tree-behavior]');
 node?.focus();
}
function treeLinkReturnMarkup(o){
 const job=treeLinkFixContext();return job&&job.member===o?
  div('taskLine treeLinkReturn',B('treeReturnSetup','arrow-up-left','返回内容排列','subaction')):'';
}
function withTreeLinkFixWrite(k,native,perform){
 const job=native&&treeLinkFixContext();
 if(!job)return perform();
 const value=k==='none'?null:Number(k),target=value==null?null:doc.pages[value];
 if(value!=null&&(!Number.isInteger(value)||!target))return;
 if((job.member.link??null)===value){
  $('#right .treeLinkReturn button')?.focus();
  return;
 }
 // Only the actual menu transaction may carry the draft across one revision.
 job.pending={value,target,rev:savedRev+1};
 try{return perform()}
 finally{
  if(treeLinkFixContext(job)){
   job.draft.rev=rev;
   $('#right .treeLinkReturn button')?.focus();
  }
  job.pending=null;
 }
}
function setupOrderPanels(j){
 const active=j.showOrdering?(j.orders??[]):[];
 const same=active.some(o=>o.type==='outer')&&j.sameOrderReview?.devices;
 const msg=active.length&&!same?'排好下列内容顺序，再试排。图层叠放不变。':'';
  return (msg?'<small>'+msg+'</small>':'')+(active.some(r=>r.type==='nav')?'<small>三条导航的顺序各屏共用；桌面也会按此重排，不改图层叠放。</small>':'')+active.map(row=>{
  const region=row.type==='outer'?'外框':row.type==='nav'?'导航内':'侧栏内';
  const item=(id,i)=>{const label=row.labels.get(id),btn=(verb,step,off)=>B('setupOrder',step<0?'arrow-up':'arrow-down','','icon treeOrderButton',label+' · '+verb,
    'data-setup-branch="'+row.type+'" data-setup-item="'+esc(id)+'" data-setup-step="'+step+'"'+(off?' disabled':''));
   return '<div class="outerOrderRow" data-order-row="'+esc(id)+'"><span title="'+esc(label)+'">'+esc(label)+'</span><small></small>'+
    btn('提前',-1,i===0)+btn('延后',1,i===row.order.length-1)+'</div>';
  };
  return '<div class="outerOrderEditor"><strong>'+region+'内容顺序</strong>'+row.order.map(item).join('')+'</div>';
 }).join('');
 }
 function setupOrderConfirmations(j){
  const active=j.showOrdering?(j.orders??[]):[];
  const same=active.some(o=>o.type==='outer')&&j.sameOrderReview?.devices;
  return (same?'<small>'+same.map(d=>deviceNames[d]).join('、')+'会按这个顺序重排。图层叠放不变。</small>':'')+active.map(row=>{
   const region=row.type==='outer'?'外框':row.type==='nav'?'导航内':'侧栏内',label=same&&row.type==='outer'?'确认当前顺序':active.length>1?'采用'+region+'顺序':'采用此顺序';
   return '<label class="inline"><input type="checkbox" data-setup-order-confirm="'+row.type+'" aria-label="采用'+region+'内容顺序"'+(row.confirmed?' checked':'')+'><small>'+label+'</small></label>';
  }).join('');
 }
 function refreshSetupOrderPanels(j){
  for(const [name,prop,markup] of [['.treeSetupOrders','orderMarkup',setupOrderPanels(j)],['.treeSetupConfirmations','orderConfirmMarkup',setupOrderConfirmations(j)]]){
   const zone=$('#right '+name);if(zone&&markup!==j[prop]){zone.innerHTML=markup;j[prop]=markup;}
  }
 }
// When the author already put the three roles in the right reading order,
// the older orientation check can still reject a harmless row/column change.
// Offer the existing confirmation only after measuring the same native ink
// on all three papers and validating the whole unchanged order as a real plan.
function treeSetupSameOrderReview(j,outer,navOrder=null){
 const side=j.windowInfo;if(!side||side.family.some(o=>[o,...Object.values(o.variants||{})].some(v=>v?.shadow||v?.stroke||v?.maskArea||v?.clipPathRef)))return null;
 const policy=treeSideDraftPolicy(j);
 if(treeDevice.some(d=>treeSideWidthIssue(j.frame,j.cfg,side,policy,d)))return null;
 const key=JSON.stringify([j.cfg,policy,outer.map(o=>o.id),navOrder]);
 if(j.sameOrderMemo?.key===key)return j.sameOrderMemo.value;
 const lists=outer.map(o=>treeChildren(j.page,o)),mismatched=[],conflicts=[];
 const intersects=(list,labels)=>{
  for(const [i,x] of list.entries()){
   if(!x||![x.x,x.y,x.w,x.h].every(Number.isFinite))return '无法核对现有图层';
   const k=list.findIndex((y,n)=>n<i&&columnIntersects(x,y));
   if(k>=0)return '「'+labels[k]+'」和「'+labels[i]+'」真实重叠';
  }
  return ''
 };
 for(const d of treeDevice){
  const now=columnSnapshot(j.page,d),parts=lists.map(ls=>ls.map(n=>now.get(n.id)));
  if(parts.some(ls=>!ls.length||ls.some(x=>!x||![x.x,x.y,x.w,x.h].every(Number.isFinite))))return null;
  const hulls=parts.map(ls=>{
   const x=Math.min(...ls.map(o=>o.x)),y=Math.min(...ls.map(o=>o.y));
   return {x,y,w:Math.max(...ls.map(o=>o.x+o.w))-x,h:Math.max(...ls.map(o=>o.y+o.h))-y};
  });
  const match=treeSequenceLooksAuthored(hulls,d===0?'row':'column')&&
   parts.every((ls,i)=>i===2?treeDisjointInk(ls):treeSequenceLooksAuthored(ls,i===0&&d!==0?'row':'column'));
  if(!match)mismatched.push(d);
  const a=intersects(hulls,['导航','正文','侧栏'])||parts.map((ls,i)=>i===0&&navOrder?'':intersects(ls,lists[i].map(n=>itemName(n).slice(0,24)))).find(Boolean);
  // Check actual content inside each of the three windows as well.
  const b=side.lists.map(ls=>intersects(ls.map(o=>now.get(o.id)),ls.map(n=>itemName(n).slice(0,24)))).find(Boolean);
  if(a||b)conflicts.push(deviceNames[d]+'：'+(a||b)+'，原位置不变。');
 }
 let value=null;
 if(mismatched.length){
  if(conflicts.length)value={blocked:conflicts[0]};
  else{
   const ids=outer.map(n=>n.id);
   const plan=responsiveTreePlan(j.page,j.frame,clone(j.cfg),true,{roles:ids,outer:ids,nav:navOrder,sideWindows:policy});
   value=plan.reason?{blocked:plan.reason}:{devices:mismatched}
  }
 }
 j.sameOrderMemo={key,value};
 return value;
}
function reconcileSetupOrders(j){
 const [nav,main,aside]=['nav','main','aside'].map(role=>j.shape.direct[j.choices.indexOf(role)]);
 const outer=[nav,main,aside],side=treeChildren(j.page,aside);
 if(j.sideReading?.id!==aside.id){
  const needed=treeDevice.some(d=>{const current=columnSnapshot(j.page,d);return !treeSequenceLooksAuthored(side.map(o=>current.get(o.id)),'column')});
  j.sideReading={id:aside.id,needed};
 }
 const next=[],old=j.orders??[];
 function need(type,list,labels){
  const key=list.map(o=>o.id).join(','),state=old.find(o=>o.type===type&&o.key===key);
  next.push(state??{type,key,labels,order:list.map(o=>o.id),confirmed:false});
 }
 const differs=outer.some((n,i)=>n!==j.shape.direct[i]);
  const navItems=treeChildren(j.page,nav),three=treeThreeNavFamily(navItems,j.windowInfo,j.owner.pages.length);
  if(three)need('nav',navItems,new Map(navItems.map(n=>[n.id,itemName(n)])));
  j.sameOrderReview=!differs&&!j.sideReading.needed?treeSetupSameOrderReview(j,outer,three?next.find(x=>x.type==='nav').order:null):null;
 if(differs||j.sameOrderReview?.devices)need('outer',j.shape.direct,new Map(j.shape.direct.map((x,i)=>[x.id,j.labels[i]])));
 if(j.sideReading.needed)need('aside',side,new Map(side.map(o=>[o.id,itemName(o)])));
 j.orders=next;return next;
}
function treeSideDraftPolicy(j){
 const anchor=treeSidePinInfo(j.windowInfo);
 if(j.windowInfo?.textWindows.size)return {gutters:j.windowGutters?'compact':'standard',shrink:false,textStack:true};
 return treeSideMake(j.windowGutters?'compact':'standard',j.windowShrink===true,
  j.windowPin&&anchor?{id:anchor.image.id,right:anchor.right}:null);
}
const treeSidePinLabel=a=>a.conflict?'图片有独立端别位置，保留原图位置。':
 itemName(a.image)+' · 窄时至少留右距 '+a.right+' px，需要让位时才移动。';
function treeSideSetupOptions(j){
 const a=treeSidePinInfo(j.windowInfo);
 const shrink='<label class="inline treeSetupWindowChoice"'+(a?'':' hidden')+'><input type="checkbox" aria-label="窄时收窗口留白" data-tree-window-shrink'+(j.windowShrink?' checked':'')+(a?'':' disabled')+'><small>窄时收窗口留白，保留窗内图文大小。</small></label>';
 const pin='<label class="inline treeSetupWindowChoice"'+(a?'':' hidden')+'><input type="checkbox" aria-label="窄时保留图片右距" data-tree-window-pin'+(j.windowPin?' checked':'')+(a&&!a.conflict&&treeNumber(a.right,0,96)?'':' disabled')+'><small>'+(a?esc(treeSidePinLabel(a)):'')+'</small></label>';
 return shrink+pin;
}
function syncTreeSideSetupOptions(j){
 const a=treeSidePinInfo(j.windowInfo);
 for(const name of ['shrink','pin']){
  const n=$('#right [data-tree-window-'+name+']');if(!n)continue;
  const label=n.closest('label');label.hidden=!a;n.disabled=!a||name==='pin'&&(a.conflict||!treeNumber(a.right,0,96));
  n.checked=(name==='pin'?j.windowPin:j.windowShrink)===true;
  if(name==='pin'&&a)label.querySelector('small').textContent=treeSidePinLabel(a);
 }
}
function updateSetupStatus(j){
 j.reason=treeSetupIssue(j);refreshSetupOrderPanels(j);
 const status=$('#right .treeSetupStatus'),b=$('#right [data-a=treeRunPreview]');if(!status||!b)return;
 const zone=$('#right .treeSetupRepairs'),h=treeRepairMarkup(j);
 if(zone&&j.repairMarkup!==h){zone.innerHTML=h;j.repairMarkup=h;}
 const windowInput=$('#right [data-tree-window-gutters]');
 if(windowInput){windowInput.closest('label').hidden=!j.windowInfo;windowInput.disabled=!j.windowInfo;windowInput.checked=j.windowGutters===true;}
 syncTreeSideSetupOptions(j);
 if(!j.rootTyped)$('#right [data-tree-switch=root]').value=j.cfg[0].switchAt;
 status.textContent=j.reason;b.disabled=!!j.reason||!j.choices.every(Boolean);
}
// The browser reveals the focused input, not its complete label or the
// repaint above it. Keep the decision visible in this one inspector only.
// Measuring after focus/layout also preserves the author's actual focus.
function keepTreeSetupDecisionVisible(anchor,j){
 const decision=anchor?.closest('#right .treeSetupDecision'),pane=decision?.closest('.insBody');
 if(!pane)return;
 requestAnimationFrame(()=>{
  if(!anchor.isConnected||document.activeElement!==anchor||currentTreeArrangement(one())!==j)return;
  const edge=pane.getBoundingClientRect(),top=edge.top+pane.clientTop+6,bottom=top+pane.clientHeight-12;
  if(bottom<=top)return;
  const active=anchor.closest('label')||anchor,cell=active.getBoundingClientRect(),whole=decision.getBoundingClientRect();
  const visible=whole.height<=bottom-top?whole:cell;
  const delta=visible.bottom>bottom?Math.ceil(visible.bottom-bottom):visible.top<top?Math.floor(visible.top-top):0;
  if(delta)pane.scrollTop+=delta;
 })
}
document.addEventListener('focusin',e=>{
 const anchor=e.target;
 if(!anchor.matches?.('#right .treeSetupDecision [data-setup-order-confirm],#right .treeSetupDecision [data-a=treeRunPreview]')||
    !anchor.matches(':focus-visible'))return;
 const j=currentTreeArrangement(one());if(j)keepTreeSetupDecisionVisible(anchor,j);
});
function editTreeSetupOrder(el){
 const j=currentTreeArrangement(one());if(!j?.showOrdering||!el?.closest('#right .treeSetupOrders,#right .treeSetupConfirmations'))return;
 const branch=el.dataset.setupBranch??el.dataset.setupOrderConfirm,entry=j.orders.find(o=>o.type===branch);if(!entry)return;
 const key=el.dataset.setupItem,step=+el.dataset.setupStep;
 if(key){
  const i=entry.order.indexOf(key),to=i+step;if(i<0||Math.abs(step)!==1||to<0||to>=entry.order.length)return;
  [entry.order[i],entry.order[to]]=[entry.order[to],entry.order[i]];entry.confirmed=true;
 }else if(el.type==='checkbox')entry.confirmed=el.checked;else return;
 updateSetupStatus(j);
 if(key){const row=$$('#right .treeSetupOrders [data-order-row]').find(n=>n.dataset.orderRow===key);
  (row?.querySelector('[data-setup-step="'+step+'"]:not(:disabled)')||row?.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
 }else $('#right [data-setup-order-confirm="'+branch+'"]')?.focus({preventScroll:true});
}
function treeSetupIssue(j){
 j.showOrdering=false;
 if(!j.choices.every(Boolean)||new Set(j.choices).size!==3){j.windowInfo=null;j.windowGutters=j.windowShrink=j.windowPin=false;return j.choices.every(Boolean)?'导航、正文、侧栏各选一个。':''}
 const info=j.shape,[ni,mi,si]=['nav','main','aside'].map(k=>j.choices.indexOf(k)),nav=info.direct[ni],
  [a,b,c]=[ni,mi,si].map(i=>info.lists[i]);
 const previous=j.windowInfo?.aside.id;
 let orderIssue='';j.windowInfo=treeSideShape(j.page,info,info.direct[si],j.owner.pages.length,msg=>orderIssue=msg,true);
 if(j.windowInfo?.aside.id!==previous)j.windowGutters=j.windowShrink=j.windowPin=false;
 if(orderIssue)return orderIssue;
 const h=['导航','正文','侧栏'],indices=[ni,mi,si],lists=[a,b,c];
 const bad=lists.findIndex((ls,i)=>!(i===2&&j.windowInfo)&&ls.some(o=>!treeNativeLeaf(j.page,o)));
 if(bad!==-1)return h[bad]+'「'+j.labels[indices[bad]]+'」含试用范围以外的内容。';
  if(a.length!==2&&!(a.length===3&&j.windowInfo&&j.owner.pages.length===3)||a.some(o=>o.kind!=='text'))return '导航「'+j.labels[ni]+'」支持两条普通文字链接；符合纯文字三页结构时可使用三条。';
 const needsLink=a.filter(o=>!Number.isInteger(o.link)||!j.owner.pages[o.link]);
 if(needsLink.length)return '导航里的「'+needsLink.map(o=>itemName(o).slice(0,22)).join('」「')+'」还没设站内链接。';
  if(a.length===3&&(!treeThreeNavFamily(a,j.windowInfo,j.owner.pages.length)||!treePlainMainShape(b,a,j.windowInfo,j.owner.pages.length)))
   return '三条导航需分别指向首页和两个真实页面，且正文、侧栏为原生纯文字。原位置未改。';
  if(!treeLinkedMainShape(b)&&!treePlainMainShape(b,a,j.windowInfo,j.owner.pages.length))
  return '正文「'+j.labels[mi]+'」需要 2–4 项内容，最后一项是站内文字链接；三个透明原生窗口也可搭配无链接的普通文字正文。';
 if(!j.windowInfo&&(c.length!==3||c.some(o=>o.kind!=='text'||o.link!=null)))return '侧栏「'+j.labels[si]+'」需要三条不带链接的文字，或三个符合条件的原生窗口。';
 const entered=treeAsideDraft(j)?.raw.trim(),track=entered?Number(entered):NaN;
 j.cfg[1].track=Math.round(nav.w);
 if(!treeNumber(j.cfg[1].track,96,420))return '桌面导航「'+j.labels[ni]+'」宽 '+j.cfg[1].track+' px；此试用接受 96–420 px。';
 if(!treeNumber(track,96,420))return '桌面侧栏「'+j.labels[si]+'」'+(Number.isFinite(track)?'试排宽 '+track+' px；':'的试排宽度未填写；')+'请在这里设为 96–420 px。';
 j.cfg[3].track=track;
 if(!j.rootTyped)j.cfg[0].switchAt=Math.max(740,j.cfg[1].track+track+2*j.cfg[0].gap+160);
 if(j.cfg.some(c=>!treeRuleValid(c))||j.cfg[0].switchAt<j.cfg[1].track+j.cfg[3].track+2*j.cfg[0].gap+160)
  return '这个切换宽度会挤掉正文。请加宽或保留自由布局。';
 const orders=reconcileSetupOrders(j);j.showOrdering=orders.length>0;
 if(j.windowInfo)for(const d of treeDevice){
  const issue=treeSideWidthIssue(j.frame,j.cfg,j.windowInfo,treeSideDraftPolicy(j),d);
  if(issue)return issue+(d===2&&!j.windowGutters?' 可以先试收外框留白。':'');
 }
 return j.sameOrderReview?.blocked||(orders.some(o=>!o.confirmed)?'请先确认这里的内容顺序。':'');
}
function prepareResponsiveTree(){
 const o=one();if(scope!=='all'||!canReviewResponsiveTree(o))return;
 const shape=treeFrameShape(pg(),o),known=treeDescribe(pg(),o);
 const cfg=treeDefaults(known??{root:o,nav:{w:0},aside:{w:0}});
 treeArrangementDraft={owner:doc,page:pg(),frame:o,rev,device:dev,shape,cfg,frames:shape.direct.map(n=>n.id),
  labels:shape.direct.map((n,i)=>treeSetupLabel(shape,i)),choices:['','',''],rootTyped:false,reason:''};
 render();$('#right [data-tree-behavior]')?.focus({preventScroll:true});
}
function syncTreeArrangement(){
 if(treeLinkFix&&!treeLinkFixContext()){
  if(openDetail==='motion')openDetail=treeLinkFix.detail;
  treeLinkFix=null;
 }
 if(treeArrangementDraft&&!currentTreeArrangement(one())&&!heldTreeArrangement(one())&&!treeLinkFix)treeArrangementDraft=null;
}
function cancelTreeArrangement(){
 if(!currentTreeArrangement(one())&&!heldTreeArrangement(one()))return;
 treeArrangementDraft=null;render();
 $(scope==='all'?'#right [data-a=treePrepare]':'.top [data-a=scope]')?.focus({preventScroll:true});
}
function syncTreeArrangementControl(el){
 const j=currentTreeArrangement(one());if(!j||!el?.isConnected||!el.closest('#right .treeArrangementSetup'))return;
 if(el.hasAttribute('data-tree-behavior')){
  const index=+el.dataset.treeBehavior;if(index<0||index>2||!Number.isInteger(index)||el.value&&!Object.hasOwn(arrangementRoleNames,el.value))return;
  if(j.choices[index]!==el.value){
   // Applying the old order belongs to the earlier role assignment only.
   for(const order of j.orders??[])order.confirmed=false;
   j.choices[index]=el.value
  }
 }else if(el.hasAttribute('data-tree-window-gutters')){
  if(!j.windowInfo||el.disabled)return;j.windowGutters=el.checked;
 }else if(el.hasAttribute('data-tree-window-shrink')||el.hasAttribute('data-tree-window-pin')){
  const a=treeSidePinInfo(j.windowInfo);if(!a||el.disabled)return;
  if(el.hasAttribute('data-tree-window-shrink'))j.windowShrink=el.checked;
  else{if(a.conflict||!treeNumber(a.right,0,96))return;j.windowPin=el.checked}
 }else if(el.dataset.treeSwitch==='aside'){
  const value=treeAsideDraft(j);if(!value)return;value.raw=el.value;
 }else{
  const index={root:0,nav:1}[el.dataset.treeSwitch];if(index===undefined)return;
  if(index===0)j.rootTyped=true;
  j.cfg[index].switchAt=el.value.trim()?+el.value:NaN
 }
 const aside=treeAsideDraft(j),asideInput=$('#right [data-tree-switch=aside]');
 if(asideInput){asideInput.disabled=!aside;asideInput.closest('label').hidden=!aside;if(el!==asideInput)asideInput.value=aside?.raw??''}
 updateSetupStatus(j);
 if(el.hasAttribute('data-tree-window-gutters')&&el.checked&&j.showOrdering&&j.orders?.some(o=>!o.confirmed))
  keepTreeSetupDecisionVisible(el,j);
}
function beginTreeArrangementPreview(){
 const o=one(),j=currentTreeArrangement(o);if(!j||!j.choices.every(Boolean)||treeSetupIssue(j))return;
 const cfg=clone(j.cfg),orders=j.showOrdering?j.orders:[],get=t=>orders.find(n=>n.type===t)?.order.slice();
 const assembly=orders.length||j.windowInfo?{roles:['nav','main','aside'].map(role=>j.frames[j.choices.indexOf(role)]),outer:get('outer'),nav:get('nav'),aside:get('aside'),...(j.windowInfo?{sideWindows:treeSideDraftPolicy(j)}:{})}:null;
 const plan=responsiveTreePlan(j.page,o,cfg,true,assembly);
 if(plan.reason){j.reason=plan.reason;render('treeSetupCancel');return}
 treeArrangementDraft=null;
 columnPreparation={owner:doc,page:pg(),frame:o,rev,device:dev,cfg,plan,tree:true,assembly,setup:j,view:{device:dev,pair:compare?duo.slice():null,cameras:new Map(),singles:new Map()}};
 render();$('#right [data-a=columnCancel]')?.focus({preventScroll:true});
}
function returnTreePreviewToSetup(el){
 const job=currentColumnTrial(),j=job?.setup;
 if(columnPending||!job?.tree||!j||!el?.closest('#right .columnReview')||j.owner!==doc||j.page!==pg()||
    j.frame!==one()||j.rev!==rev||j.device!==dev||scope!=='all'||!canReviewResponsiveTree(j.frame))return;
 columnPreparation=null;
 const focus=$('#right [data-three-nav-readability]:not([hidden])')?'nav':'root';
 treeArrangementDraft=j;
 j.reason=treeSetupIssue(j);
 render();
 $('#right [data-tree-switch='+focus+']')?.focus();
}
function treeSetupRoleCaption(j,i){
 const frame=j.shape.direct[i];
 if(!frame||itemName(frame)!==names.frame)return '';
 const find=nodes=>nodes.find(n=>n.kind==='text'&&n.text?.trim()&&[n,n.parent&&j.page.layers.find(p=>p.id===n.parent)].filter(Boolean).every(o=>{
  const v=resolved(o,dev);return !v.hidden&&(v.opacity??100)>0;
 }));
 const direct=j.shape.lists[i],text=find(direct)||find(direct.filter(n=>n.kind==='frame').flatMap(n=>treeChildren(j.page,n)));
 const value=text?.text.trim().split(/\s*[\r\n]+\s*/)[0]||'';
 if(!value||j.labels[i].includes(value))return '';
 const chars=Array.from(value);return '含：'+chars.slice(0,22).join('')+(chars.length>22?'…':'');
}
// Hover and keyboard look at the existing role candidate only. This is
// intentionally separate from the selection, comparison and arrangement draft.
let treeRoleHover=null,treeRoleOverlay=null,treeRoleTreeRow=null;
const treeRoleRow=e=>e instanceof Element?e.closest('#right .treeArrangementSetup [data-tree-role-frame]'):null;
function clearTreeRoleCue(){
 treeRoleOverlay?.remove();treeRoleOverlay=null;
 treeRoleTreeRow?.removeAttribute('data-tree-role-highlight');treeRoleTreeRow=null;
}
function syncTreeRoleCue(){
 if(treeRoleHover&&!treeRoleHover.isConnected)treeRoleHover=null;
 const f=document.activeElement,k=f?.matches?.('[data-tree-behavior]:focus-visible')?treeRoleRow(f):null;
 const row=treeRoleHover||k;
 if(!row||editing||preview){clearTreeRoleCue();return}
 const j=currentTreeArrangement(one()),id=row.dataset.treeRoleFrame,member=j?.shape.direct.find(o=>o.id===id),board=$('#board');
 const target=member&&board?.querySelector(':scope > [data-obj="'+id+'"]');
 if(!target||!target.getClientRects().length){clearTreeRoleCue();return}
 // Trace the already drawn border box, not a new projection. This also
 // preserves small presentation offsets that don't belong to the model.
 const b=board.getBoundingClientRect(),r=target.getBoundingClientRect(),zx=b.width/board.offsetWidth,zy=b.height/board.offsetHeight;
 if(![zx,zy,r.width,r.height].every(x=>Number.isFinite(x)&&x>0)){clearTreeRoleCue();return}
 const v={x:(r.left-b.left)/zx-board.clientLeft,y:(r.top-b.top)/zy-board.clientTop,w:r.width/zx,h:r.height/zy};
 if(!treeRoleOverlay||treeRoleOverlay.parentElement!==board||treeRoleOverlay.dataset.treeRoleOutline!==id){
  clearTreeRoleCue();const cue=document.createElement('div');cue.className='treeRoleOutline';cue.setAttribute('aria-hidden','true');cue.dataset.treeRoleOutline=id;
  board.append(cue);treeRoleOverlay=cue;
 }
 Object.assign(treeRoleOverlay.style,{left:v.x+'px',top:v.y+'px',width:v.w+'px',height:v.h+'px'});
 const tree=$('#left [data-layer="'+id+'"]');
 if(tree!==treeRoleTreeRow){
  treeRoleTreeRow?.removeAttribute('data-tree-role-highlight');treeRoleTreeRow=tree;
  tree?.setAttribute('data-tree-role-highlight','');
 }
}
document.addEventListener('pointerover',e=>{
 const row=treeRoleRow(e.target);if(!row||e.buttons||row===treeRoleHover)return;
 treeRoleHover=row;syncTreeRoleCue()
});
document.addEventListener('pointerout',e=>{
 if(!treeRoleHover||treeRoleRow(e.target)!==treeRoleHover||treeRoleRow(e.relatedTarget)===treeRoleHover)return;
 treeRoleHover=null;syncTreeRoleCue()
});
document.addEventListener('focusin',e=>{if(treeRoleRow(e.target))syncTreeRoleCue()});
document.addEventListener('focusout',e=>{if(treeRoleRow(e.target))queueMicrotask(syncTreeRoleCue)});
function treeSetupPanel(j){
 const rows=j.frames.map((key,i)=>{
  const name=j.labels[i],caption=treeSetupRoleCaption(j,i),accessible=(i+1)+'. '+name+'的排法'+(caption?' · '+caption:'');
  return '<label class="treeSetupRole" data-tree-role-frame="'+esc(key)+'"><strong title="'+esc(name)+'">'+(i+1)+'. '+esc(name)+'</strong>'+
   (caption?'<small class="treeRoleCaption" title="'+esc(caption)+'">'+esc(caption)+'</small>':'')+'<select aria-label="'+esc(accessible)+'" data-tree-behavior="'+i+'"><option value="">选择排法</option>'+
   Object.entries(arrangementRoleNames).map(([k,t])=>'<option value="'+k+'"'+(j.choices[i]===k?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
 }).join('');
 const switching=(role,i,title)=>'<label class="treeSetupSwitch"><span>'+title+'</span><input inputmode="numeric" aria-label="'+title+'" data-tree-switch="'+role+'" value="'+(Number.isFinite(j.cfg[i].switchAt)?j.cfg[i].switchAt:'')+'"><span>px</span></label>';
 const ready=j.choices.every(Boolean)&&!j.reason,aside=treeAsideDraft(j);j.orderMarkup=setupOrderPanels(j);j.orderConfirmMarkup=setupOrderConfirmations(j);j.repairMarkup=treeRepairMarkup(j);
 const windowField='<label class="inline treeSetupWindowChoice"'+(j.windowInfo?'':' hidden')+'><input type="checkbox" aria-label="窄时收外框留白与内侧间距" data-tree-window-gutters'+(j.windowGutters?' checked':'')+(j.windowInfo?'':' disabled')+'><small>窄时收外框留白与内侧间距，窗内图文不缩。</small></label>';
 const asideField='<label class="treeSetupSwitch"'+(aside?'':' hidden')+'><span>侧栏试排宽度</span><input inputmode="decimal" aria-label="侧栏试排宽度" data-tree-switch="aside" value="'+esc(aside?.raw??'')+'"'+(aside?'':' disabled')+'><span>px</span></label>';
 return group('内容排列',div('treeArrangementSetup','<strong>选择每个画框的排法</strong>'+rows+switching('root',0,'外框多宽改三列')+switching('nav',1,'导航框多宽改横排')+asideField+treeSideSetupOptions(j)+div('treeSetupOrders',j.orderMarkup)+
    '<small>这里看框内可用宽，不按设备名称。侧栏试排宽度只用于三列。</small>'+div('taskLine treeSetupRepairs',j.repairMarkup)+
    div('treeSetupDecision','<p class="treeSetupStatus" role="status">'+esc(j.reason)+'</p>'+windowField+div('treeSetupConfirmations',j.orderConfirmMarkup)+
   div('taskLine',B('treeSetupCancel','','取消','quiet')+B('treeRunPreview','layout-template','试排','primary','',''+(ready?'':'disabled'))))));
}
const treeInputLabel={maxWidth:'共用最大宽',gap:'共用间距'};
function treeField(k,value,available,role){
 const title=k==='switchAt'?(role==='root'?'框内宽达到此值时三列':'框内宽达到此值时横排'):treeInputLabel[k];
 const lead=k==='switchAt'?'框内宽达到':title;
 const tail=k==='switchAt'?(role==='root'?'px 三列':'px 横排'):'px';
 return '<label class="field"><span>'+lead+'</span><input aria-label="'+title+'" data-responsive-tree="'+k+'" inputmode="decimal" value="'+value+'"'+(available?'':' disabled')+'><em>'+tail+'</em></label>'
}
function responsiveTreePanel(o){
 const rule=o?.[treeRule],existing=!!rule,fresh=canReviewResponsiveTree(o);
 if(!existing&&!fresh)return '';
 if(existing){
  const locked=scope!=='all',title={root:'外框 · 宽横窄纵',nav:'导航 · 窄纵宽横',main:'正文 · 填满可用空间',aside:'侧栏 · 保持原顺序'}[rule.role];
  const fields=['maxWidth','switchAt','gap'].filter(k=>Object.hasOwn(rule,k)).map(k=>treeField(k,rule[k],!locked,rule.role));
  const info=rule.role==='root'?treeDescribe(pg(),o,true):null,policy=o[treeSideField];
  const sideChoice=treeSidePinInfo(info?.sideWindows)?'<label class="inline"><input aria-label="窄时收窗口留白" type="checkbox" data-side-window-shrink'+(policy?.shrink?' checked':'')+(locked?' disabled':'')+'><small>窄时收窗口留白 · 不缩图文</small></label>':'';
   const plain=info&&treePlainNativeSite(pg(),info,doc.pages.length)&&treePlainReadingInfo(info,websiteScenes(pg()));
   const reading=plain||info&&treeSideReadingInfo(pg(),info);
  const readingChoice=reading?'<label class="inline"><input type="checkbox" aria-label="极窄时使用纵向阅读" data-side-reading'+((plain?policy?.textReading:policy?.reading)==='vertical'?' checked':'')+
    (locked?' disabled':'')+'><small>极窄时使用纵向阅读</small></label><small class="hint">这页不足 '+reading.floor+
    ' px 才启用。'+(plain?'保留字级和原有内容，只让过窄的页面自然换行。':'只在单图放不下时等比缩小访客显示，原图不改。')+'</small>':'';
  return group('内容排列',label(title)+(info?outerOrderPanel(info):'')+sideChoice+readingChoice+fields.join('')+'<p class="hint">'+(locked?'切到「所有屏幕」改排列。本端字级和取景照常编辑。':'只看本框扣除内边距后的宽度。未达到时竖排。')+'</p>')
 }
 const j=currentColumnPreparation(o),arrangement=currentTreeArrangement(o);
 if(arrangement)return treeSetupPanel(arrangement);
 if(heldTreeArrangement(o))return group('内容排列','<p class="hint" role="status">共用排版未应用；切到「所有屏幕」继续</p>'+B('treeSetupCancel','','取消','quiet'));
 if(!j?.tree)return group('内容排列',label('自由 · 保留原位置')+B('treePrepare','layout-template','设置随排版','subaction','',''+(scope!=='all'?'disabled':''))+
  (scope!=='all'?'<p class="hint">先切到「所有屏幕」。</p>':''));
 if(j.plan.reason)return group('内容排列',label('自由 · 保留原位置')+'<p class="hint" role="status">'+esc(j.plan.reason)+'</p>'+B('columnCancel','','关闭','quiet'));
 const roleText={nav:'导航',main:'正文',aside:'侧栏'},content=j.assembly?.outer?.map(id=>roleText[j.cfg[j.assembly.roles.indexOf(id)+1].role]).join(' → ')||'导航 → 正文 → 侧栏';
 return group('内容排列',div('columnReview','<strong>内容顺序：'+esc(content)+'</strong><small>外框内达到 '+j.cfg[0].switchAt+' px 三列；导航框内达到 '+j.cfg[1].switchAt+' px 横排。</small>'+
  (j.setup&&j.assembly?.nav?.length===3?'<p class="hint" data-three-nav-readability role="status" hidden></p>':'')+
  '<p class="hint">'+(j.assembly?.sideWindows?'整窗排列，保留窗内字号和顺序。会另存为新版副本；网站 ZIP 还会检查真实页面和链接。':'保留各屏文字尺寸、原链接和取景。旧工程不覆盖。')+'</p>'+div('taskLine',B('treePreviewEdit','arrow-left','返回修改','subaction','',''+(columnPending?'disabled':''))))+
  div('taskLine',B('columnCancel','','取消','quiet','',''+(columnPending?'disabled':''))+B('columnEnable','file-plus','在副本中启用','primary','',''+(columnPending?'disabled':''))));
}
// Check actual lines on the preview paper, not nominal glyph/column widths.
function treeNavSingleGlyphLines(row,segment){
 const text=row.firstChild;
 if(text?.nodeType!==3||text!==row.lastChild||/[\r\n]/.test(text.data)||text.length>256)return false;
 const range=document.createRange(),tops=[];
 for(const part of segment.segment(text.data)){
  if(!/\S/.test(part.segment))continue;
  range.setStart(text,part.index);range.setEnd(text,part.index+part.segment.length);
  const rect=[...range.getClientRects()].find(r=>r.width>.01&&r.height>.01);
  if(!rect)continue;
  if(tops.some(y=>Math.abs(y-rect.top)<.2))return false;
  tops.push(rect.top);
 }
 return tops.length>1;
}
function treeTrialNavReadability(j){
 const note=$('#right [data-three-nav-readability]');
 if(!note||currentColumnTrial()!==j||typeof Intl.Segmenter!=='function')return;
 const device=j.view.device,board=$('#board'),other=$('#other'),segment=new Intl.Segmenter(undefined,{granularity:'grapheme'});
 const devices=(j.view.pair||[device]).slice().sort((a,b)=>columnTrialWidth(j,a)-columnTrialWidth(j,b));
 let message='';
 for(const d of devices){
  const host=d===device?board:other,grid=host?.querySelector('.wcFlowNavItems');
  if(!grid||host.hidden||grid.children.length!==3)continue;
  const info=getComputedStyle(grid);
  if(info.gridTemplateColumns.trim().split(/\s+/).length!==3)continue;
  const narrow=[...grid.children].filter(n=>n.matches('a.wcFlowRow')&&treeNavSingleGlyphLines(n,segment));
  if(!narrow.length)continue;
  const labels=narrow.map(n=>{
   const chars=[...segment.segment(n.textContent)].map(x=>x.segment);
   return '「'+chars.slice(0,22).join('')+(chars.length>22?'…':'')+'」'
  }).join('、');
  const room=parseFloat(info.width),threshold=Math.ceil(room+.01);
  message=columnTrialWidth(j,d)+' px 试排中，'+labels+'横排每行只有一个字。'+
   (Number.isFinite(threshold)&&threshold<=1440?'当前阈值 '+j.cfg[1].switchAt+' px。想在这个宽度改竖排，点「返回修改」，把「导航框多宽改横排」调到 '+threshold+' px 或更高，再试排。':'可返回修改导航横排阈值，再试排。');
  break
 }
 if(note.textContent!==message)note.textContent=message;
 note.hidden=!message
}
function treeSideTransform(o){
 if(o?.kind!=='image'||!hasResponsiveSideWindows(doc))return '';
 const root=responsiveTreeRoot(pg(),o),a=treeSidePinInfo(root&&treeSideOnPage(pg())?.sideWindows);
 if(a?.image!==o)return '';
 const policy=root[treeSideField],right=policy?.pin?.right??a.right,locked=scope!=='all'||a.conflict||!treeNumber(right,0,96);
 return '<label class="field"><span>随窗</span><select aria-label="图片随窗的位置" data-side-window-pin'+(locked?' disabled':'')+
  '><option value="keep"'+(!policy?.pin?' selected':'')+'>保持原位</option><option value="right"'+(policy?.pin?' selected':'')+
  '>窄时至少留右距 '+right+' px</option></select></label>'+
  (policy?.pin?'<label class="inline"><input type="checkbox" aria-label="并不下时移到文字下" data-side-window-below'+(policy.pin.below?' checked':'')+
   (locked||a.belowConflict||!policy.shrink?' disabled':'')+'><small>并不下时移到文字下'+(a.belowConflict?' · 保留已有本端高度位置':!policy.shrink?' · 先允许窄时收窗口留白':'')+'</small></label>':'')+
  '<p class="hint">'+(a.conflict?'图片的本端位置或外观需保留。':
  scope!=='all'?'各屏共用；手机取景仍可单独改。':'只在收窗口且需要让位时移动。')+'</p>';
}
function commitTreeSideSetting(el){
 if(!el?.isConnected||el.disabled||!el.closest('#right')||scope!=='all'||!doc||preview||bench||master||partEdit||editing||drafts.size||currentColumnTrial()||!hasResponsiveSideWindows(doc))return;
 const o=one(),page=pg(),t=treeSideOnPage(page),a=treeSidePinInfo(t?.sideWindows);if(!a)return;
 const root=t.root,policy=root[treeSideField],shrink=el.hasAttribute('data-side-window-shrink'),below=el.hasAttribute('data-side-window-below');
 if(shrink?o!==root:o!==a.image||a.conflict||(below?!policy?.shrink||!policy.pin||a.belowConflict:!['right','keep'].includes(el.value)))return;
 const pinned=policy?.pin;
 const pin=shrink?pinned:below?{id:pinned.id,right:pinned.right,...(el.checked?{below:'after-text'}:{})}:
  el.value==='right'?pinned||{id:a.image.id,right:a.right}:null;
 const next=treeSideMake(treeSideGutters(policy),shrink?el.checked:policy?.shrink===true,pin,policy?.reading,policy?.titleReading);
 if(JSON.stringify(next)===JSON.stringify(policy))return;
 if(!treeSidePolicyOK(next)||!treeSidePinValid(t.sideWindows,next)){render();return notice('原有本端位置或图文无法安全保留，排版未改。')}
 const trial=clone(page),nextRoot=trial.layers.find(n=>n.id===root.id);nextRoot[treeSideField]=next;
 const plan=responsiveTreePlan(trial,nextRoot,[root,t.nav,t.main,t.aside].map(n=>n[treeRule]));
 if(plan.reason){render();return notice(plan.reason)}
 change(()=>root[treeSideField]=next);
 $(shrink?'#right [data-side-window-shrink]':below?'#right [data-side-window-below]':'#right [data-side-window-pin]')?.focus({preventScroll:true});
}
function commitTreeSideReading(el){
 if(!el?.isConnected||el.disabled||!el.closest('#right')||scope!=='all'||!doc||preview||bench||master||partEdit||editing||drafts.size||currentColumnTrial()||!hasResponsiveSideWindows(doc))return;
 const p=pg(),t=treeSideOnPage(p),o=one();
 if(t?.root!==o)return;
 const plain=treePlainNativeSite(p,t,doc.pages.length)&&treePlainReadingInfo(t,websiteScenes(p));
 if(!plain&&!treeSideReadingInfo(p,t))return;
 const k=o[treeSideField],key=plain?'textReading':'reading';
 if((k[key]==='vertical')===el.checked)return;
 const next=typeof k==='string'?{gutters:k,shrink:false}:{...k};
 if(el.checked)next[key]='vertical';else delete next[key];
 const policy=plain&&!next.textReading&&!next.titleReading&&!next.textStack?next.gutters:next;
 change(()=>o[treeSideField]=policy);
 $('#right [data-side-reading]')?.focus({preventScroll:true});
}
function commitResponsiveTree(input){
 const o=one(),root=responsiveTreeRoot(pg(),o),cfg=o?.[treeRule],key=input.dataset.responsiveTree;
 if(!root||!cfg||!Object.hasOwn(cfg,key)||key==='role'||scope!=='all'||!input.isConnected||input.disabled)return;
 const raw=input.value.trim(),value=+raw;if(value===cfg[key]&&raw)return;
 const info=treeDescribe(pg(),root,true),frames=info&&[root,...info.direct];if(!frames)return;
 const rules=frames.map(x=>x===o?{...cfg,[key]:value}:x[treeRule]);
 const plan=raw&&treeRuleValid(rules[frames.indexOf(o)])?responsiveTreePlan(pg(),root,rules):null;
 if(!plan||plan.reason){input.value=input.defaultValue;return notice(plan?.reason||'请输入适合这个框的尺寸。')}
 change(()=>o[treeRule]={...cfg,[key]:value})
}

// This CSS applies only to genuinely protected new trees. Everything else
// uses the pre-existing layers, absolute geometry and stylesheet.
const treeWebsiteCSS=
 '.wcFlowTree{position:relative;container-type:inline-size;min-width:0;box-sizing:border-box;--wc-pad:clamp(6px,3.75cqw,24px)}'+
 '.wcFlowOuter,.wcFlowInset{padding:12px;padding:clamp(6px,3.75cqw,24px);padding:round(nearest,clamp(6px,3.75cqw,24px),.1px);min-height:80px;min-width:0}'+
 '.wcFlowOuter,.wcFlowNavSpace{container-type:inline-size}'+
 '.wcFlowRegion{container-type:inline-size;min-width:0}'+
 '.wcFlowBranches,.wcFlowItems,.wcFlowNavItems{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;align-content:start;gap:var(--wc-flow-gap);min-width:0}'+
 '.wcFlowRow{box-sizing:border-box;min-width:0;overflow-wrap:anywhere;white-space:pre-wrap}'+
 '.wcFlowRow img,.wcFlowWindowLeaf img{display:block;width:100%;height:100%;border-radius:inherit}'+
 '.wcFlowWindows{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;justify-items:start;gap:var(--wc-flow-gap)}'+
 '.wcFlowWindow{position:relative;isolation:isolate;overflow:visible}'+
 '.wcFlowWindowIssue{padding:14px;font:16px/1.5 system-ui,sans-serif;color:#222;background:#f3eee3;margin:12px}'+
 '#right .treeSetupWindowChoice[hidden]{display:none}'+
 '.wcFlowTree a:focus-visible{outline:2px solid #172e2a;outline-offset:3px}'+
 '@media(forced-colors:active){.wcFlowTree a:focus-visible{outline-color:Highlight}}';
document.head.insertAdjacentHTML('beforeend','<style>'+treeWebsiteCSS+'</style>');
function responsiveTreeOnPage(p){
 const root=p.layers.find(n=>n[treeRule]?.role==='root');
 return root?treeDescribe(p,root,true):pairOnPage(p)
}
function treeWebsiteCssRules(t){
 const prefix='wcflow-'+t.root.id,outer=prefix+'-outer',nav=prefix+'-nav',k=t.root[treeRule],n=t.nav[treeRule],tracks=t.ordered.map(o=>o[treeRule].track?o[treeRule].track+'px':'minmax(0,1fr)').join(' ');
 // Scope query names to this actual frame. No order/DOM mutation occurs at a threshold.
 return '@container '+outer+' (width >= '+k.switchAt+'px){.'+prefix+' > .wcFlowOuter > .wcFlowBranches{grid-template-columns:'+tracks+'}}'+
  '@container '+nav+' (width >= '+n.switchAt+'px){.'+prefix+' .wcFlowNavItems{grid-template-columns:repeat('+t.orderedLists[0].length+',minmax(0,1fr))}}'
}
function permitResponsiveTreeWebsite(){
 if(treeSideProtectedOutput())throw Error(treeSideBlock);
 if(!hasResponsiveTree(doc))return;
 validateResponsiveTree(doc);
 for(const p of doc.pages){
  const t=responsiveTreeOnPage(p);if(!t)continue;
  const cfg=[t.root,...t.direct].map(o=>o[treeRule]),reason=responsiveTreePlan(p,t.root,cfg).reason;
  if(reason)throw Error(p.name+' · '+reason);
  // The CSS tree is flow; unrelated art is still the established absolute
  // renderer. Accept only independent left/above pieces whose whole ranges
  // cannot reach that flow, even at the top of their visitor breakpoint.
  for(const d of treeDevice){
   composePage(p,d);const a=resolved(t.root,d),max=[3840,991,480][d]/width(d);
   if(p.layers.some(o=>!t.idset.has(o.id)&&(()=>{
    const v=resolved(o,d);return !v.hidden&&(v.x+v.w)*max>a.x-.1&&(v.y+v.h)*max>a.y-.1
   })()))throw Error(p.name+' · 有其它图层可能挡住随排版。在这个试用范围内不能导出。')
  }
 }
}
function treeWebsiteLeaf(p,o,d,w,srcFor,pageName,record){
 const v=resolved(o,d,w),base=rawResolved({...o,variants:undefined},0),q=o.variants?.[d]||{},li=v.link!=null,tag=li?'a':'div';
 const subject=srcFor&&v.kind==='image'?srcFor(v):v.kind==='image'?asset(v.source):null;
 const nativeMin=q.h??(v.paragraph?v.lh:pointGeometry({...rawResolved(o,d),size:v.size,lh:v.lh,pointFit:true,paragraph:false}).h);
 const css=styleOf(v)+'position:relative;left:auto;top:auto;display:block;'+
  (v.kind==='image'?'width:'+(q.w??base.w)+'px;max-width:100%;height:'+(q.h!=null?q.h+'px':'auto')+';aspect-ratio:'+base.w+'/'+base.h+';':
   'width:'+(q.w!=null?q.w+'px':v.paragraph?'100%':'max-content')+';max-width:100%;height:auto;min-height:'+nativeMin+'px;');
 const attrs=li?(pageName?' href="'+esc(pageName(v.link))+'"':' href="#" data-jump="'+v.link+'"'+(record?' data-visit-object="'+esc(o.id)+'"':'')):
  (record&&v.kind==='text'?' data-visit-text="'+esc(o.id)+'"':'');
 const html=subject?'<img alt="'+esc(itemName(o))+'" src="'+esc(subject)+'" draggable="false" style="object-fit:'+esc(v.fit)+';object-position:'+(v.focus??50)+'% '+(v.focusY??50)+'%">':esc(v.text);
 return '<'+tag+' class="wcFlowRow" data-flow-id="'+esc(o.id)+'"'+attrs+' style="'+esc(css)+'">'+html+'</'+tag+'>';
}
function treeWebsiteWindow(p,t,window,d,w,srcFor,pageName,record){
 const f=resolved(window,d,w),list=t.sideWindows.windowRows.find(r=>r.box===window).nodes;
 if(t.root[treeSideField]?.textStack&&t.sideWindows.textWindows.has(window)){
  const raw=treeSideValues(window,d);
  const css=styleOf(f)+'display:flow-root;position:relative;left:0;top:0;overflow:visible;width:min('+raw.w+'px,100%);height:auto;min-height:'+raw.h+'px';
  return '<div class="wcFlowWindow" data-side-text-stack data-flow-id="'+esc(window.id)+'" style="'+esc(css)+'">'+
   treeSideTextRows(window,list,d).map(({node,v,gap})=>{
    const row=styleOf(v)+wrapStyle+'position:relative;top:auto;display:block;width:min('+v.w+'px,calc(100% - '+v.x+'px));height:auto;min-height:'+v.h+'px;margin-top:'+gap+'px';
    return '<div class="wcFlowWindowLeaf" data-side-text-row data-flow-id="'+esc(node.id)+'" style="'+esc(row)+'">'+esc(v.text)+'</div>';
   }).join('')+'</div>';
 }
 return '<div class="wcFlowWindow" data-flow-id="'+esc(window.id)+'" style="'+esc(styleOf(f)+'position:relative;left:0;top:0;overflow:visible;')+'">'+list.map(n=>{
  const v=resolved(n,d,w),local={...v,x:round(v.x-f.x),y:round(v.y-f.y)},linked=v.link!=null,tag=linked?'a':'div';
  const art=v.kind==='image'?'<img alt="'+esc(itemName(v))+'" src="'+esc(srcFor?srcFor(v):asset(v.source))+'" draggable="false" style="object-fit:'+esc(v.fit||'contain')+';object-position:'+(v.focus??50)+'% '+(v.focusY??50)+'%">':esc(v.text);
  const look=renderLooks(local,art),attrs=linked?' href="'+esc(pageName?pageName(v.link):'#')+'"'+(pageName?'':' data-jump="'+v.link+'"')+(record?' data-visit-object="'+esc(n.id)+'"':''):'';
  return '<'+tag+' class="wcFlowWindowLeaf" data-flow-id="'+esc(n.id)+'"'+attrs+' style="'+esc(styleOf(local)+look.style+(v.paragraph?wrapStyle:''))+'">'+look.body+'</'+tag+'>';
 }).join('')+'</div>';
}
function treeWebsiteMarkup(p,t,d,w,srcFor,pageName,record=false){
 const plain=t.root[treeSideField]?.textReading==='vertical'&&treePlainNativeSite(p,t,doc.pages.length)&&treePlainReadingInfo(t,websiteScenes(p));
 // Preserve the actual phone projection as the starting point only below its
 // viable inner width; the same native DOM and CSS render the static file.
 const readingFocus=!!plain&&d===2&&w<plain.floor;
 if(readingFocus){w=plain.phone;composePage(p,d,undefined,w)}
 const v=resolved(t.root,d,w),k=t.root[treeRule],prefix='wcflow-'+t.root.id,tags=['nav','section','aside'];
 const special=t.sideWindows,sideFit=special&&treeSideGeometry(t.root,k,t.aside[treeRule].track,d,w,t.root[treeSideField],treeSideNeed(special,d));
 const reading=special&&t.root[treeSideField]?.reading==='vertical'?treeSideReadingInfo(p,t):null;
 if(special){const issue=treeSideWidthIssue(t.root,[t.root,t.nav,t.main,t.aside].map(n=>n[treeRule]),special,t.root[treeSideField],d,w);
  if(issue&&!(reading&&d===2&&w<reading.floor))return '<p class="wcFlowWindowIssue" role="status">'+esc(issue)+' 请选择可以容纳窗子的宽度。网站导出仍保护。</p>'}
 const max=sideFit?.compact?'100%':'calc(100% - '+(v.x+16)+'px)';
 const picture=(o,node)=>styleOf(o)+'position:static;width:auto;height:auto;min-height:80px;--wc-flow-gap:'+node[treeRule].gap+'px;';
 return '<style>'+treeWebsiteCssRules(t)+treeSideReadingCSS(t,reading)+(plain?treePlainReadingCSS(t,plain,readingFocus):'')+'</style><div class="wcFlowTree '+esc(prefix)+'" data-flow-id="'+esc(t.root.id)+'" style="'+
  (reading?'container-name:'+reading.key+';':'')+'margin-left:'+v.x+
  'px;margin-top:'+v.y+'px;width:min('+k.maxWidth+'px,'+max+');opacity:'+v.opacity/100+';--wc-flow-gap:'+k.gap+'px"><div class="wcFlowOuter" style="background:'+esc(v.color)+';container-name:'+esc(prefix)+'-outer'+(sideFit?.compact?';padding-inline:'+sideFit.padX+'px':'')+'"><div class="wcFlowBranches">'+
  t.ordered.map(o=>{
   const i=t.direct.indexOf(o),tag=tags[i],r=resolved(o,d,w);
   return '<'+tag+' class="wcFlowRegion" data-flow-id="'+esc(o.id)+'" aria-label="'+esc(itemName(o))+'" style="'+esc(picture(r,o))+'"><div class="wcFlowInset">'+
    (i===2&&special?'<div class="wcFlowWindows">'+t.orderedLists[i].map(n=>treeWebsiteWindow(p,t,n,d,w,srcFor,pageName,record)).join('')+'</div>':
    (i===0?'<div class="wcFlowNavSpace" style="container-name:'+esc(prefix)+'-nav"><div class="wcFlowNavItems">':'<div class="wcFlowItems">')+
    t.orderedLists[i].map(a=>treeWebsiteLeaf(p,a,d,w,srcFor,pageName,record)).join('')+(i===0?'</div></div>':'</div>'))+
    '</div></'+tag+'>'
  }).join('')+'</div></div></div>'
}
// Resolve inherited paper from the export's explicit project, never sitePaper()'s global document.
function treeSideProjectPaper(project,p){
 return (p.useSiteColor&&(activePaper(project.sitePaper)||project.siteSurface||(project.siteColor?solidPaper(project.siteColor):null)))||
  activePaper(p.paper)||p.surface||solidPaper(p.bg);
}
// The local ZIP's content gate has no current-page, device or editor-state inputs.
function treeSideReadingReview(project,rows){
 const pending=rows.filter(Boolean);
 return pending.length?{owner:project,pages:null,error:pending[0].message,fix:pending[0],review:pending}:null
}
function treeSideReadingRow(page,item,kind){
 return {page:page.id,id:item.id,kind,message:page.name+' · 请选择'+(kind==='home'?'「极窄时使用纵向阅读」。':'「窄宽时保原字号并换行」。')}
}
function treeThreeNavLocalGate(project,fail){
 if(project.custom||separateBoards(project)||desktopPresence(project)||project.width!==1440)return fail(null,'三页文字网站须使用标准画板。');
 const [home,...destinations]=project.pages,root=home.layers?.find(o=>Object.hasOwn(o,treeSideField)),t=root&&treeDescribe(home,root,true,3);
 if(!t||!treeThreeNavFamily(t.lists[0],t.sideWindows,3)||!treePlainNativeSite(home,t,3))
  return fail(home,'三页 ZIP 只接受已确认原生顺序的纯文字三栏，导航分别连到首页和另两个页面。');
 if(!project.pages.every(p=>treeLinkedId(p.id))||new Set(project.pages.map(p=>p.id)).size!==3)return fail(home,'页面标识不完整。');
 for(const p of project.pages){const paper=treeSideProjectPaper(project,p);
  if(paper?.kind!=='solid'||!paperHex(paper.color)||p.art||p.sizes&&Object.keys(p.sizes).length)return fail(p,'三页 ZIP 须使用纯色和标准画板。');
 }
 const plans=destinations.map(p=>[p,treeSideTitleCheck(project,p)]),policy=root[treeSideField];
 for(const [p,j] of plans)if(!j?.items||j.reason)return fail(p,j?.reason||'请放置原生标题和实际返回首页的文字。');
 if(plans.filter(([,j])=>j.photo).length>1||plans.filter(([,j])=>j.gallery?.length).length>1)
  return fail(null,'三页网站当前支持一个普通图文目标页与一个原生作品卡索引。');
 const review=treeSideReadingReview(project,[
  policy.textReading!=='vertical'&&treeSideReadingRow(home,root,'home'),
  ...plans.map(([p,j])=>!j.active&&((j.photo||j.gallery?.length)?
   {page:p.id,id:j.title.id,kind:'title',message:p.name+(j.gallery?.length?' · 请先选择并试排作品卡阅读顺序。':' · 请先确认图片的阅读位置。')}:treeSideReadingRow(p,j.title,'title')))
 ]);
 if(review)return review;
 if(!Array.isArray(policy.titleReading)||policy.titleReading.length!==plans.length)return fail(home,'两个目标页都需要真实、明确的窄宽阅读规则。');
 return {owner:project,pages:{home,t,plans,policy,plain:true,multi:true,cfg:[root,...t.direct].map(o=>o[treeRule])},error:'',fix:null};
}
function treeThreeNavStaticPreflight(project,data){
 const {home,t,plans,policy,cfg}=data,views=websiteScenes(home),reading=treePlainReadingInfo(t,views);
 if(views.length!==3||views.some((v,i)=>v.d!==i||v.w!==width(i))||!reading)throw Error(home.name+' · 三页网站尚不能验证极窄版式。');
 const checked=responsiveTreePlan(home,t.root,cfg);if(checked.reason)throw Error(home.name+' · '+checked.reason);
 for(const d of treeDevice.filter(d=>d!==2)){
  const v=views[d],floor=Math.floor(views[d+1].max)+1;
  for(const w of [floor,v.w,Number.isFinite(v.max)?v.max:3840]){
   const issue=treeSideWidthIssue(t.root,cfg,t.sideWindows,policy,d,w);if(issue)throw Error(home.name+' · '+issue);
  }
 }
 const files=new Map([[home,{tree:t,views,transition:reading.transition,plain:true,multi:true,paper:treeSideProjectPaper(project,home).color}]]);
 for(const [p,j] of plans){
  const native=websiteScenes(p);if(native.length!==3||native.some((v,i)=>v.d!==views[i].d||v.w!==views[i].w||v.max!==views[i].max))
   throw Error(p.name+' · 页面宽度不在三页试用范围。');
  files.set(p,{title:j.title,reading:j,views:native,paper:treeSideProjectPaper(project,p).color});
 }
 return files;
}
function treeSideLocalContentGate(project){
 const fail=(p,message,fix=null)=>({owner:project,pages:null,error:(p?p.name+' · ':'')+message,fix});
 if(hasResponsiveSideWindows(project)&&Array.isArray(project.pages)&&project.pages.length===3)return treeThreeNavLocalGate(project,fail);
 if(!hasResponsiveSideWindows(project)||!Array.isArray(project.pages)||project.pages.length!==2||project.custom||
    separateBoards(project)||desktopPresence(project)||project.width!==1440)
  return fail(null,'本地 ZIP 目前只支持标准两页的侧栏三窗口工程。');
 const [home,target]=project.pages,r=home.layers?.find(o=>Object.hasOwn(o,treeSideField));
 const t=r&&treeDescribe(home,r,true,project.pages.length);
 if(!t?.sideWindows||target.layers?.some(o=>Object.hasOwn(o,treeSideField)))
  return fail(home,'须从原生三窗口首页链接到另一页。');
 if(t.sideWindows.textWindows.size&&(!r[treeSideField]?.textStack||treeLinkedMainShape(t.lists[1])))return fail(home,
  '当前结构可保留为可编辑工程。多段侧栏窗的网站 ZIP 只支持两个原生文字页与有效站内导航。');
 const plain=!treeLinkedMainShape(t.lists[1]);
 if(plain&&!treePlainNativeSite(home,t,project.pages.length))
  return fail(home,'本地 ZIP 只接受三个透明原生文字窗、两条站内导航链接和没有额外层的普通文字正文。');
 if(!project.pages.every(p=>treeLinkedId(p.id))||home.id===target.id)
  return fail(home,'两个页面的位置或标识无效。');
 for(const p of project.pages){
  const surface=treeSideProjectPaper(project,p);
  if(surface?.kind!=='solid'||!paperHex(surface.color)||p.art||p.sizes&&Object.keys(p.sizes).length)
   return fail(p,'本页须使用纯色背景和标准画板；渐变、图片背景或自定义尺寸暂不支持。');
 }
 const policy=r[treeSideField],cfg=[r,...t.direct].map(o=>o[treeRule]);
 if(plain){
  const j=treeSideTitleCheck(project,target);
  if(!j||j.reason)return fail(target,j?.reason||'需要一条可读的原生标题。');
  const review=treeSideReadingReview(project,[
   policy.textReading!=='vertical'&&treeSideReadingRow(home,r,'home'),
   !j.active&&treeSideReadingRow(target,j.title,'title')
  ]);
  if(review)return review;
  return {owner:project,pages:{home,target,t,j,cfg,policy,plain:true},error:'',fix:null}
 }
 if(!policy?.shrink||policy.pin?.below!=='after-text'||treeSideGutters(policy)!=='compact'||home.layers.length!==t.idset.size||
    home.layers.some(o=>!treeLinkedId(o.id)||!t.idset.has(o.id)||(o.kind==='image'&&(!/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(o.source||'')||
     Object.values(o.variants||{}).some(v=>Object.hasOwn(v,'source'))))))
  return fail(home,'三窗口、图片或框外图层不在已验证范围，未省略原内容。');
 const sideLinks=t.sideWindows.leaves.filter(o=>o.link!=null);
 const links=t.family.filter(o=>o.link!=null);
 if(sideLinks.length!==1||sideLinks[0].kind!=='text'||sideLinks[0].link!==1||
    links.some(o=>o.kind!=='text'||!Number.isInteger(o.link)||!project.pages[o.link])||
    !links.some(o=>o.link===0)||home.layers.some(o=>Object.values(o.variants||{}).some(v=>Object.hasOwn(v,'link'))))
  return fail(home,'须保留侧栏文字到第二页的原生站内链接，以及指向首页的原生链接；请检查链接目标。');
 const j=treeSideTitleCheck(project,target);
 if(!j||j.reason)return fail(target,j?.reason||'不是已验证的三窗口链接目标。');
 const review=treeSideReadingReview(project,[
  policy.reading!=='vertical'&&treeSideReadingRow(home,r,'home'),
  !j.active&&treeSideReadingRow(target,j.title,'title')
 ]);
 if(review)return review;
 return {owner:project,pages:{home,target,t,j,cfg,policy,sideLink:sideLinks[0]},error:'',fix:null}
}
// Geometry and serialization share the existing native compositor. The
// legacy resolver may read doc for widths/style tables, so use it only on
// this exact confirmed project, with explicit page, device and width each
// time. No application selection, camera, preview or device is consulted.
function treeSideStaticPreflight(project){
 const gate=treeSideLocalContentGate(project);
 if(gate.error)throw Error(gate.error);
 if(project!==doc)throw Error('当前工程已切换，请重新检查再导出。');
 const {home,target,t,j,cfg,policy,plain}=gate.pages;
 assertResponsiveColumnOutput();pairWebsiteGuard();groupMaskLabCheckWebsite();validate(project);
 if(gate.pages.multi)return treeThreeNavStaticPreflight(project,gate.pages);
 if(!plain&&!treeSideReadingInfo(home,t))throw Error(home.name+' · 这页无法保留完整纵向阅读，未生成静态内容。');
 const views=websiteScenes(home),targetViews=websiteScenes(target);
 if(views.length!==3||targetViews.length!==3||views.some((v,i)=>v.d!==i||v.w!==width(i)||targetViews[i].d!==v.d||targetViews[i].w!==v.w||targetViews[i].max!==v.max))
  throw Error(home.name+' · 自定义断点暂不支持导出。');
 const source=responsiveTreePlan(home,t.root,cfg);
 if(source.reason)throw Error(home.name+' · '+source.reason);
 if(plain){
  const reading=treePlainReadingInfo(t,views);
  if(!reading)throw Error(home.name+' · 尚不能安全保留完整的窄宽纯文字阅读，未生成网站。');
  for(const d of treeDevice.filter(d=>d!==2)){
   const v=views[d],top=Number.isFinite(v.max)?v.max:3840,floor=Math.floor(views[d+1].max)+1;
   for(const w of [floor,v.w,top]){
    const issue=treeSideWidthIssue(t.root,cfg,t.sideWindows,policy,d,w);
    if(issue)throw Error(home.name+' · '+issue);
   }
  }
  return new Map([[home,{tree:t,views,transition:reading.transition,plain:true,paper:treeSideProjectPaper(project,home).color}],
   [target,{title:j.title,views:targetViews,paper:treeSideProjectPaper(project,target).color,...(j.items?{reading:j}:{})}]])
 }
 for(const d of treeDevice){
  const top=Number.isFinite(views[d].max)?views[d].max:3840;
  const floor=d===2?270:Math.floor(views[d+1].max)+1;
  for(const w of [floor,views[d].w,top]){
   const issue=treeSideWidthIssue(t.root,cfg,t.sideWindows,policy,d,w);
   if(issue)throw Error(home.name+' · '+issue);
  }
 }
 const authored=treeSideNeed(t.sideWindows,2),phone=[];
 for(let w=270;w<=views[2].max;w++){
  const issue=treeSideWidthIssue(t.root,cfg,t.sideWindows,policy,2,w);
  if(issue)throw Error(home.name+' · '+issue);
  phone.push({w,compact:treeSideGeometry(t.root,cfg[0],cfg[3].track,2,w,policy,authored).compact});
 }
 const transition=phone.find(v=>!v.compact)?.w;
 if(!phone[0]?.compact||!transition||transition<=views[2].w||phone.some(v=>v.compact!==(v.w<transition)))
  throw Error(home.name+' · 手机留白不是可验证的一次切换，未生成静态内容。');
 return new Map([[home,{tree:t,views,transition,sideLink:gate.pages.sideLink,paper:treeSideProjectPaper(project,home).color}],[target,{title:j.title,views:targetViews,paper:treeSideProjectPaper(project,target).color}]]);
}
function ordinaryExtraPageReport(project,p){
 const fail=reason=>({reason}),paper=treeSideProjectPaper(project,p),views=websiteScenes(p),
  frames=p.layers.filter(o=>o.kind==='frame'),frame=frames[0]||null,rule=nativePhoneRule(frame);
 if(p.art||p.custom||p.groups?.length||p.sizes&&Object.keys(p.sizes).length||paper?.kind!=='solid'||!paperHex(paper.color)||
  views.length!==3||views.some((v,i)=>v.d!==i||v.w!==width(i)))
  return fail('新增页面只支持标准画板、纯色背景和原生文字。仍可保存编辑工程。');
 const rows=frame&&rule?.axis==='column'?nativePhoneRows(project,p,frame,rule):frame?null:p.layers;
 if(frame&&(frames.length!==1||!rows||rows.length!==p.layers.length-1))
  return fail('新增页面仅支持独立原生文字，或同一个已启用「仅手机保字号」的普通文字画框；不能漏掉框外内容。仍可保存编辑工程。');
 if(!rows.some(o=>o.kind==='text'&&o.link==null))return fail('请放置可读的原生标题和返回原网站的站内链接。');
 for(const o of rows){
  const effects=[o,...Object.values(o.variants||{})];
  if(effects.some(v=>v?.motion||v?.tapMotion||v?.visitorToggle))
   return fail(treePortfolioLabel(o)+'带有动效或显示切换，暂不能随新增页面导出；工程仍可保存。');
  if(o.kind!=='text'||(o.parent||null)!==(frame?.id??null)||o.part||o.style||!v1SiteFlatLeaf(project,p,o)||!galleryText(p,o,true,project))
   return fail(treePortfolioLabel(o)+'暂不能随新增页面导出。当前只支持独立原生文字和真正的站内链接；工程仍可保存。');
  if(o.link!=null&&(!Number.isInteger(o.link)||!project.pages[o.link]||project.pages[o.link]===p))
   return fail(treePortfolioLabel(o)+'需要指向另一真实站内页面。');
 }
 const measured=[];
 for(const {d,w} of views){
  composePage(p,d,undefined,w);
  const scene=boardScene(p,d,w),h=heightFor(p,d,w),boxes=[];
  if(scene.length!==p.layers.length||new Set(scene.map(o=>o.id)).size!==p.layers.length||scene.some(o=>!p.layers.includes(o)))
   return fail('新增页面有图层未进入实际画板，未生成网页。');
  if(frame&&d===2){
   const problem=nativePhoneSpace(p,frame,rows,rule);if(problem)return fail(treePortfolioLabel(frame)+' · '+problem);
   const ordered=localPhoneColumnMembers(rows,rule.order);
   if(!ordered.some(o=>o.link!=null&&o.link<3))return fail('请保留一条返回原网站页面的真实站内链接。');
   measured.push({d,frame:frame.id,rows:ordered.map(o=>({id:o.id,text:o.text,link:o.link??null}))});
   continue
  }
  for(const o of scene){
   if(o===frame)continue;
   const v=resolved(o,d,w),ink=pointGeometry({...v,pointFit:true}),box={...v,
    w:v.paragraph?v.w:Math.max(ink.w,v.w),h:v.paragraph?Math.max(v.h,paragraphHeight(v)):Math.max(ink.h,v.h)};
   if([box.x,box.y,box.w,box.h].some(n=>!Number.isFinite(n))||box.x<0||box.y<0||box.w<=0||box.h<=0||
      box.x+box.w>w+.05||box.y+box.h>h+.05)
    return fail(treePortfolioLabel(o)+'超出'+deviceNames[d]+'画板；未改动原稿。');
   if(boxes.some(q=>columnIntersects(q,box)))return fail(treePortfolioLabel(o)+'在'+deviceNames[d]+'与其它新增页文字重叠；未改动原稿。');
   boxes.push(box)
  }
  if(!boxes.some(v=>v.link!=null&&v.link<3))return fail('请保留一条返回原网站页面的真实站内链接。');
  measured.push({d,rows:frame?scene.map(o=>o===frame?{shell:true}:({text:o.text,link:o.link??null})):boxes.map(v=>({text:v.text,link:v.link??null}))})
 }
 return {views:measured}
}
function ordinaryExtraReachability(project,pages){
 for(const d of [0,1,2]){
  const w=width(d),links=new Map();
  for(const p of project.pages){
   composePage(p,d,undefined,w);
   const destinations=new Set();
   for(const o of boardScene(p,d,w)){
    const v=resolved(o,d,w);
    if(v.kind==='text'&&!v.hidden&&!v.hitOwner&&v.opacity>0&&v.x<w&&v.x+v.w>0&&v.y+v.h>0&&v.y<heightFor(p,d,w)&&v.link!=null&&project.pages[v.link]?.id)
     destinations.add(project.pages[v.link].id);
   }
   links.set(p.id,destinations)
  }
  const reached=new Set([project.pages[0].id]);
  for(const id of reached)for(const dep of links.get(id)||[])reached.add(dep);
  const missing=pages.find(p=>!reached.has(p.id));
  if(missing)return {page:missing,reason:deviceNames[d]+'找不到从首页通往新增页面的真实站内文字链。'}
 }
 return null
}
function ordinaryGalleryZipReport(project){
 const fail=(p,s,fix=null)=>({owner:project,error:(p?p.name+' · ':'')+s,fix,review:fix?[fix]:[]});
 if(!hasOrdinaryGallery(project)||project!==doc||!ordinaryGalleryCompatible(project))return fail(null,'此工程的作品卡范围无法验证。');
 try{validateOrdinaryGallery(project)}catch(e){return fail(null,e.message)}
 const p=project.pages.find(n=>n.id===project.ordinaryGalleryReading.page),j=p&&ordinaryGalleryPageCheck(project,p);
 if(!j?.active||j.reason){
  const message=j?.reason||'作品卡成员或站内链接已变，请从原标题重新试排确认。';
  return fail(p,message,j?.title?{page:p.id,id:j.title.id,kind:'title',message:p.name+' · '+message}:null)
 }
 // Keep the website button consistent with the existing static-only phone frame check.
 for(const page of project.pages)for(const frame of page.layers){
  const rule=nativePhoneRule(frame);if(rule?.axis!=='column')continue;
  const member=page.layers.find(o=>o.parent===frame.id&&(o.style||o.part));
  const disclosure=page.layers.some(o=>[o,...Object.values(o.variants||{})].some(v=>v?.visitorToggle));
  if(!member&&!disclosure&&!page.layers.some(o=>o.part&&treeOrdinaryLinkPart(project,o)))continue;
  const options=nativePhoneRows(project,page,frame,rule);
  if(!options){const bad=page.layers.find(o=>o.parent===frame.id&&(o.style||o.part)&&!treeOrdinaryReadingText(project,o));
   return fail(page,bad?treePortfolioLabel(bad)+(bad.part?'只支持原生单文字站内链接部件；请检查真实目标、原版结构或额外效果。':'的共享样式超出可保留的普通文字设置。原文字未改。'):treePortfolioLabel(frame)+'的成员不再满足手机保字号排布。原稿未改。')}
  const problem=nativePhoneSpace(page,frame,options,rule);if(problem)return fail(page,treePortfolioLabel(frame)+' · '+problem);
 }
 const paper=treeSideProjectPaper(project,p),views=websiteScenes(p);
 if(paper?.kind!=='solid'||!paperHex(paper.color)||views.length!==3||views.some((v,i)=>v.d!==i||v.w!==width(i)))
  return fail(p,'此作品索引需要纯色背景及原来的标准画板，不会移除或改写背景。');
 const ids=new Set(project.pages.map(n=>n.id)),links=new Map(),extra=new Map(),appended=project.pages.slice(3);
 if(ids.size!==project.pages.length||project.pages.some(n=>!treeLinkedId(n.id)))return fail(null,'站内页面标识不完整。');
 for(const page of appended){
  const report=ordinaryExtraPageReport(project,page);
  if(report.reason)return fail(page,report.reason);
  extra.set(page,report)
 }
 if(appended.length){const missing=ordinaryExtraReachability(project,appended);if(missing)return fail(missing.page,missing.reason)}
 for(const page of project.pages){
  const destinations=new Set();
  for(const o of page.layers)for(const v of clipboardStates(o.part?treeOrdinaryLinkPart(project,o)||o:o))if(v.link!=null){
   if(!Number.isInteger(v.link)||!project.pages[v.link])return fail(page,treePortfolioLabel(o)+'的站内目标不存在。');
   if(o.kind==='text'&&!v.hidden)destinations.add(project.pages[v.link].id)
  }
  links.set(page.id,destinations)
 }
 const reached=new Set([project.pages[0].id]);
 for(const id of reached)for(const target of links.get(id)||[])reached.add(target);
 const missing=project.pages.find(n=>!reached.has(n.id));
 if(missing)return fail(missing,'从首页找不到真实站内文字链接。');
 const plan=new Map([[p,{title:j.title,reading:j,views,paper:paper.color}]]);
 const detail=project.ordinaryDetailReading;
 if(detail){
  const page=project.pages.find(n=>n.id===detail.page),q=page&&ordinaryDetailPageCheck(project,page);
  if(!q?.active||q.reason){
   const message=q?.reason||'详情的图文成员或返回索引链接已改，请重新试排。';
   return fail(page,message,q?.title?{page:page.id,id:q.title.id,kind:'title',message:page.name+' · '+message}:null)
  }
  const surface=treeSideProjectPaper(project,page),screens=websiteScenes(page);
  if(screens.length!==3||screens.some((s,i)=>s.d!==i||s.w!==width(i)))return fail(page,'详情需要保持标准画板，不会改画板。');
  plan.set(page,{title:q.title,reading:q,views:screens,paper:surface.color})
 }
 return {owner:project,error:'',fix:null,review:[],plan,extra}
}
function treeSideLocalZipReport(project){
 if(hasOrdinaryGallery(project))return ordinaryGalleryZipReport(project);
 const gate=treeSideLocalContentGate(project);
 if(gate.error)return gate;
 try{return {...gate,plan:treeSideStaticPreflight(project)}}catch(e){return {...gate,error:e.message}}
}
const treeRasterEqual=(asset,bytes)=>!!(asset&&bytes?.length===asset.bytes.length&&asset.bytes.every((b,i)=>bytes[i]===b));
function treeGalleryAudit(plan,files){
 const paths=['index.html','page-2.html','page-3.html'],[home,...targets]=[...plan.values()],used=new Map();
 const fail=()=>{throw Error('作品卡、站内链接或本地图片资源不完整，不下载。')};
 if(paths.some(n=>!Object.hasOwn(files,n)))fail();
 const parser=new DOMParser(),pages=paths.map(n=>parser.parseFromString(new TextDecoder().decode(files[n]),'text/html'));
 if(pages.some(d=>d.querySelectorAll('main').length!==1||d.querySelector('script,iframe,object,embed,form,link')))fail();
 const homeLayers=[...pages[0].querySelectorAll('main [data-flow-id]')],byId=new Map(homeLayers.map(n=>[n.dataset.flowId,n])),nav=[...pages[0].querySelectorAll('a')];
 if(pages[0].querySelector('img')||byId.size!==home.tree.idset.size||homeLayers.length!==byId.size||
  home.tree.family.some(o=>!byId.has(o.id)||o.kind==='text'&&byId.get(o.id).textContent!==o.text)||
  nav.length!==home.tree.orderedLists[0].length||nav.some((a,i)=>{const o=home.tree.orderedLists[0][i];return a.dataset.flowId!==o.id||a.getAttribute('href')!==paths[o.link]}))fail();
 const handleImg=treeGalleryAssetCheck(files,used,fail);
 for(const [i,plan] of targets.entries())treeGalleryTargetAudit(plan.reading,pages[i+1],paths,handleImg,fail);
 const planned=[...new Set([...paths,...used.values()])].sort();
 if(Object.keys(files).sort().join('|')!==planned.join('|'))fail();
}
function treeGalleryAssetCheck(files,used,fail){
 return (node,o)=>{
  const asset=treeTargetRaster(o),path=node?.getAttribute('src'),m=/^assets\/image-([1-9]\d*)\.(?:png|jpeg|webp)$/.exec(path||''),bytes=path&&files[path];
  if(!asset||!m||path!==treeRasterName(m[1],asset)||!treeRasterEqual(asset,bytes)||node.hasAttribute('srcset')||node.hasAttribute('tabindex'))fail();
  const other=used.get(asset.key);
  if(other&&other!==path||[...used].some(([s,k])=>k===path&&s!==asset.key))fail();
  used.set(asset.key,path);
 }
}
function treeGalleryTargetAudit(q,d,paths,handleImg,fail){
 if(d.querySelectorAll('main').length!==1||d.querySelector('script,iframe,object,embed,form,link'))fail();
  const out=[...d.querySelectorAll(q.secondary?'main > .object,main > .wcDetailBefore > .object':'main > .object')],links=[...d.querySelectorAll('a')],imgs=[...d.querySelectorAll('img')],picCount=q.gallery?.length??(q.photo?1:0);
  if(out.length!==q.items.length||imgs.length!==picCount||!links.some(a=>a.getAttribute('href')===paths[q.returnTo??0]))fail();
  let count=0;
  for(const [j,o] of q.items.entries()){
   const n=out[j],card=q.gallery?.find(c=>c.frame===o);
   if(n.dataset.readingRow!==o.id)fail();
   if(card){
    const m=n.querySelector(':scope > [data-gallery-photo]'),t=n.querySelector(':scope > [data-gallery-link]');
    if(n.tagName!=='A'||n.getAttribute('href')!==paths[card.link.link]||n.children.length!==2||
     m?.dataset.galleryPhoto!==card.photo.id||t?.dataset.galleryLink!==card.link.id||t.textContent!==card.link.text||
     n.querySelectorAll('a, button, [tabindex]').length)fail();
    handleImg(m.firstElementChild,card.photo);count++;
   }else if(o.kind==='image'){
    if(n.tagName!=='DIV'||n.children.length!==1)fail();handleImg(n.firstElementChild,o);
   }else{
    const v=q.ordinary&&o.part?treeOrdinaryLinkPart(doc,o):o;
    if(!v||n.textContent!==v.text||(v.link==null?n.tagName!=='DIV'||n.hasAttribute('href'):n.tagName!=='A'||n.getAttribute('href')!==paths[v.link]))fail();
    if(v.link!=null)count++;
   }
  }
  if(count!==links.length)fail();
}
function treeOrdinaryGalleryAudit(project,plan,files,extra=new Map()){
 const fail=()=>{throw Error('作品卡、有效站内路径或本地图片资源不完整，不下载。')},used=new Map();
 const paths=project.pages.map((_,i)=>i?'page-'+(i+1)+'.html':'index.html');
 if(paths.some(p=>!Object.hasOwn(files,p)))fail();
 const decoder=new TextDecoder(),parser=new DOMParser();
 for(const [page,{reading}] of plan){
  const full=files[paths[project.pages.indexOf(page)]];
  if(!full)fail();
  treeGalleryTargetAudit(reading,parser.parseFromString(decoder.decode(full),'text/html'),paths,treeGalleryAssetCheck(files,used,fail),fail)
 }
 for(const [page,{views}] of extra){
  const expected=files[paths[project.pages.indexOf(page)]],d=expected&&parser.parseFromString(decoder.decode(expected),'text/html');
  if(!d||d.querySelectorAll('main').length!==views.length||d.querySelector('script,iframe,object,embed,form,link,img'))
   throw Error(page.name+' · 新增页面的原生静态内容不完整，未生成 ZIP。');
  for(const {d:device,rows,frame} of views){
   const root=d.querySelector('main.web.view'+device),outer=root&&[...root.children],
    wrap=frame&&outer?.length===1?outer[0]:null,
    nodes=frame?(wrap?.tagName==='DIV'&&wrap.dataset.nativePhoneColumn===frame?[...wrap.children]:null):outer;
   if(!nodes||nodes.length!==rows.length||root.querySelectorAll('a').length!==rows.filter(v=>v.link!=null).length||nodes.some((n,i)=>{
    const v=rows[i];
    if(v.shell)return !n.matches('div.object.frame')||n.hasAttribute('href')||n.textContent!=='';
    return frame&&n.dataset.nativePhoneText!==v.id||n.textContent!==v.text||
     (v.link==null?n.tagName!=='DIV'||n.hasAttribute('href'):n.tagName!=='A'||n.getAttribute('href')!==paths[v.link])
   }))throw Error(page.name+' · 新增页面的实际阅读顺序、文字或站内链接未保留，未生成 ZIP。');
  }
 }
}
function treeThreeNavAudit(plan,files){
 if([...plan.values()].some(p=>p.reading?.gallery?.length))return treeGalleryAudit(plan,files);
 const paths=['index.html','page-2.html','page-3.html'],[home,...targets]=[...plan.values()],photo=targets.find(t=>t.reading.photo)?.reading.photo;
 const asset=photo&&treeTargetRaster(photo),assetPath=asset?treeRasterName(1,asset):null,expected=asset?[assetPath,...paths]:paths;
 const fail=()=>{throw Error('三页原生图文、图片资源或站内链接不完整，不下载。')};
 if(Object.keys(files).sort().join('|')!==expected.join('|'))fail();
 if(photo){
  if(!treeRasterEqual(asset,files[assetPath]))fail()
 }
 const parser=new DOMParser(),nodes=paths.map(n=>parser.parseFromString(new TextDecoder().decode(files[n]),'text/html'));
 if(nodes.some((d,i)=>d.querySelectorAll('main').length!==1||d.querySelector('script,iframe,object,embed,form,link')||
   d.querySelectorAll('img').length!==(i&&targets[i-1].reading.photo?1:0)))fail();
 const list=home.tree.orderedLists[0],roots=[...nodes[0].querySelectorAll('main [data-flow-id]')],
  ids=new Map(roots.map(n=>[n.dataset.flowId,n])),links=[...nodes[0].querySelectorAll('a')];
 if(roots.length!==home.tree.idset.size||ids.size!==roots.length||home.tree.family.some(o=>!ids.has(o.id)||o.kind==='text'&&ids.get(o.id).textContent!==o.text)||
  links.length!==list.length||links.some((a,i)=>a.dataset.flowId!==list[i].id||a.getAttribute('href')!==paths[list[i].link]))fail();
 for(const [i,target] of targets.entries()){
  const d=nodes[i+1],out=[...d.querySelectorAll('main > .object')],want=target.reading.items,returned=[...d.querySelectorAll('a')];
  if(out.length!==want.length||out.some((n,j)=>{const o=want[j];
   if(n.dataset.readingRow!==o.id)return true;
   if(o.kind==='image'){
    const img=n.firstElementChild;
    return n.tagName!=='DIV'||n.hasAttribute('href')||!img?.matches('img')||n.children.length!==1||
     img.getAttribute('src')!==assetPath||img.hasAttribute('srcset')||img.hasAttribute('tabindex')||!img.getAttribute('alt');
   }
   return n.textContent!==o.text||(o.link==null?n.tagName!=='DIV'||n.hasAttribute('href'):n.tagName!=='A'||n.getAttribute('href')!==paths[o.link]);
  })||
   returned.length!==want.filter(o=>o.link!=null).length||!returned.some(a=>a.getAttribute('href')==='index.html'))fail();
 }
}
function treeSideAuditEmittedSite(plan,files){
 if([...plan.values()][0]?.multi)return treeThreeNavAudit(plan,files);
 const paths=Object.keys(files).sort();
 const plain=[...plan.values()][0]?.plain;
 if(plain){
  if(paths.join('|')!=='index.html|page-2.html')throw Error('应只生成两张纯文字页面，不下载。');
  const parser=new DOMParser(),make=file=>parser.parseFromString(new TextDecoder().decode(files[file]),'text/html');
  const home=make(paths[0]),target=make(paths[1]),[start,end]=plan.values(),t=start.tree,mains=[home,target];
  const fail=()=>{throw Error('纯文字页面、真实链接或标题未完整保留，不下载。')};
  if(mains.some(d=>d.querySelectorAll('main').length!==1||d.querySelector('script,iframe,object,embed,form,link,img')))fail();
  const nodes=[...home.querySelectorAll('main [data-flow-id]')],links=[...home.querySelectorAll('a')];
  const byId=new Map(nodes.map(n=>[n.dataset.flowId,n])),names=['index.html','page-2.html'];
  const title=target.querySelector('main .object.text');
  const actual=[...target.querySelectorAll('main > .object')];
  const targetOK=end.reading?actual.length===end.reading.items.length&&actual.every((n,i)=>{const o=end.reading.items[i];return n.dataset.readingRow===o.id&&
   n.textContent===o.text&&(o.link==null?n.tagName==='DIV'&&n.getAttribute('href')==null:n.tagName==='A'&&n.getAttribute('href')===names[o.link]);}):
   title&&actual.length===1&&!target.querySelector('a')&&title.textContent===end.title.text;
  if(!targetOK||
   nodes.length!==t.idset.size||byId.size!==nodes.length||t.family.some(o=>!byId.has(o.id)||
    o.kind==='text'&&byId.get(o.id).textContent!==o.text)||
   links.length!==2||links.some((n,i)=>n.dataset.flowId!==t.lists[0][i].id||
    n.getAttribute('href')!==names[t.lists[0][i].link]))fail();
  return;
 }
 if(paths.join('|')!=='assets/image-1.png|index.html|page-2.html')throw Error('未生成完整的两页与原生 PNG，不下载。');
 const signature=[137,80,78,71,13,10,26,10];
 if(!signature.every((x,i)=>files[paths[0]][i]===x))throw Error('原生 PNG 无法确认，不下载。');
 const [home,target]=[...plan],parse=name=>new DOMParser().parseFromString(new TextDecoder().decode(files[name]),'text/html');
 const docs=[parse('index.html'),parse('page-2.html')];
 for(const [i,html] of docs.entries()){
  const p=i?target[0]:home[0];
  if(html.querySelectorAll('main').length!==1||html.querySelector('script,iframe,object,embed,form,link')||
      [...html.querySelectorAll('a')].some(n=>!['index.html','page-2.html'].includes(n.getAttribute('href'))))
   throw Error(p.name+' · 静态内容或站内路径与已验证结构不符，不下载。');
 }
 const side=docs[0].querySelectorAll('a[data-flow-id="'+home[1].sideLink.id+'"][href="page-2.html"]');
 const photo=docs[0].querySelectorAll('main img[src="assets/image-1.png"]'),title=docs[1].querySelectorAll('main .object.text');
 if(side.length!==1||photo.length!==1||docs[0].querySelectorAll('img').length!==1||title.length!==1||docs[1].querySelector('img,a')||
    title[0].textContent!==target[1].title.text)
  throw Error('原生站内链接、图片或目标标题未完整保留，不下载。');
}
function treeSideStaticMarkup(p,plan,srcFor,pageName){
 const {tree:t,views,transition}=plan,policy=t.root[treeSideField],anchor=plan.plain?null:treeSidePinInfo(t.sideWindows);
 const styleKey='data-native-web-style',host='.wcSingleNativeTree',query=id=>host+' [data-flow-id="'+id+'"]';
 const cssText=n=>n?.getAttribute('style')||'';
 // Normalize only this app's own just-emitted markup, never imported HTML.
 // Each snapshot must match in actual element/attribute/text identity after
 // pulling out presentation. The first is the sole native subtree in the verification artifact.
 function snapshot(d,w){
  composePage(p,d,undefined,w);
  const x=document.createElement('template');
  x.innerHTML=treeWebsiteMarkup(p,t,d,w,srcFor,pageName);
  if(x.content.querySelector('.wcFlowWindowIssue')||x.content.querySelectorAll('.wcFlowWindow').length!==3)
   throw Error(p.name+' · 静态结构没有完整三窗。');
  const rules=[...x.content.querySelectorAll('[style]')].map((n,i)=>{
   const key='w'+i,style=cssText(n);n.setAttribute(styleKey,key);n.removeAttribute('style');
   return host+' ['+styleKey+'="'+key+'"]{'+style+'}'
  });
  return {html:x.innerHTML,css:rules.join('')}
 }
 const variants=views.map(({d,w,max})=>({...snapshot(d,d===2?max:w),d,w,max}));
 variants.push({...snapshot(2,views[2].w),d:2,below:transition});
 if(variants.some(v=>v.html!==variants[0].html))throw Error(p.name+' · 设备内容、目标链接或原生节点不一致，未合并。');
 const container='side-'+t.root.id;
 const adaptive=(d)=>{
  if(plan.plain)return '';
  const info=t.sideWindows,box=anchor.box,owned=treeSideLocal(anchor.image,box,d),localText=treeSideLocal(anchor.text,box,d);
  const mins=treeSideRowWidths(localText,owned,policy.pin),probe=(mins.side+mins.below)/2;
  const fold=treeSideWindowLayout(box,info.windowRows.find(r=>r.box===box).nodes,d,probe,policy);
  const dropped=fold.rows.find(r=>r.node===anchor.image).v;
  // These declarations are emitted after the regular device sheet, against
  // the exact same CSS grid content box that determines the live layout.
  return host+' .wcFlowWindows{container:'+container+' / inline-size}'+
   info.boxes.map(n=>query(n.id)+'{width:min('+treeSideValues(n,d).w+'px,100%)}').join('')+
   query(anchor.image.id)+'{left:min('+owned.x+'px,calc(100% - '+(owned.w+policy.pin.right)+'px))}'+
   '@container '+container+' ('+mins.below+'px <= width < '+mins.side+'px){'+query(box.id)+'{height:'+fold.h+'px}'+query(anchor.image.id)+'{top:'+dropped.y+'px}}'
 };
 const css=variants.map(v=>{
  const s=v.css+adaptive(v.d);
  if(v.below)return '@media(width < '+v.below+'px){'+s+'}';
  return Number.isFinite(v.max)?'@media(max-width:'+v.max+'px){'+s+'}':s
 }).join('');
 return {html:variants[0].html,css};
}
function responsiveTreeVisitorArt(p,t,d,w,scaled){
 const masks=pagePathModels(p,d,w),taps=tapPlan(p,d,w);
 return boardScene(p,d,w).map(o=>o===t.root?(t.picture?pairWebsiteMarkup(p,t,d,w,null,null,true):treeWebsiteMarkup(p,t,d,w,null,null,true)):
  t.idset.has(o.id)?'':(scaled?responsiveUnits(object(o,d,false,'',true,masks,taps,w),d,'cqw'):object(o,d,false,'',true,masks,taps,w))).join('')
}


// These two author commands are deliberately not Z-order commands. They only
// swap adjacent members under one existing responsive nav/sidebar/main parent.
function responsiveOrderOne(o){
 const root=doc&&o&&responsiveTreeRoot(pg(),o),parent=root&&pg().layers.find(n=>n.id===o.parent);
 if(!root||!parent||o.kind==='frame'||!['nav','main','aside'].includes(parent[treeRule]?.role))return null;
 const physical=treeChildren(pg(),parent),explicit=['aside','nav'].includes(parent[treeRule].role)&&outerOrderShape(parent,physical);
 return {root,parent,list:explicit?outerOrderNodes(parent,physical):physical,explicit};
}
function responsiveOrderPeer(o,info,step){
 const i=info.list.indexOf(o),target=info.list[i+step];
 if(!target||o.locked||target.locked||info.parent[treeRule].role==='main'&&
   (info.list.at(-1)===o||info.list.at(-1)===target))return null;
 return target
}
function responsiveOrderMenu(o){
 const info=responsiveOrderOne(o);if(!info)return '';
 if(scope!=='all')return B('treeOrder:prev','arrow-up','内容顺序 · 先切到所有屏幕','menuAction','内容顺序 · 先切到所有屏幕','disabled');
 const item=(key,label,icon,step)=>responsiveOrderPeer(o,info,step)?menu('treeOrder:'+key,icon,label):B('treeOrder:'+key,icon,label,'menuAction',label,'disabled');
 return item('prev','内容顺序提前','arrow-up',-1)+item('next','内容顺序延后','arrow-down',1)
}
function responsiveTreeOrderHint(o){
 if(o?.[treeRule])return scope==='all'?'拖动不改内容顺序。选外框，在「内容排列 → 内容顺序」调整。':'内容顺序各屏共用。切到「所有屏幕」，再选外框调整。';
 if(responsiveOrderOne(o))return scope==='all'?'拖动不能改阅读顺序。请用图层右键的「内容顺序提前／延后」。':'内容顺序各屏共用。切到「所有屏幕」后，可用图层右键调整。';
 return treeReadonly;
}
function commitResponsiveOrder(which){
 if(scope!=='all')return notice('内容顺序各屏共用，请切到所有屏幕。');
 const o=one(),info=sel.length===1&&responsiveOrderOne(o);
 if(!info||!['prev','next'].includes(which))return;
 const step=which==='prev'?-1:1,peer=responsiveOrderPeer(o,info,step);
 if(!peer)return;
 const page=pg(),i=page.layers.indexOf(o),j=page.layers.indexOf(peer),trial=clone(page);
 const sideOrder=info.explicit?info.list.map(n=>n===o?peer.id:n===peer?o.id:n.id):null;
 if(sideOrder)trial.layers.find(n=>n.id===info.parent.id)[outerOrderField]=sideOrder;
 else [trial.layers[i],trial.layers[j]]=[trial.layers[j],trial.layers[i]];
 const r=trial.layers.find(n=>n.id===info.root.id),bounds=treeDescribe(trial,r,true),rules=bounds&&[r,...bounds.direct].map(n=>n[treeRule]);
 if(!bounds)return notice(treeBad);
 const plan=responsiveTreePlan(trial,r,rules);if(plan.reason)return notice(plan.reason);
 change(()=>{if(sideOrder)info.parent[outerOrderField]=sideOrder;else [page.layers[i],page.layers[j]]=[page.layers[j],page.layers[i]]});
}

document.addEventListener('input',e=>{const el=e.target;if(el.matches?.('[data-tree-behavior],[data-tree-switch],[data-tree-window-gutters],[data-tree-window-shrink],[data-tree-window-pin]'))syncTreeArrangementControl(el);
 else if(el.matches?.('#right [data-gallery-slot]')){
  const ids=$$('#right [data-gallery-slot]').map(n=>n.value),b=$('#right [data-a="previewGalleryOrder"]');
  if(b)b.disabled=scope!=='all'||ids.some(k=>!k)||new Set(ids).size!==ids.length;
 }
 else if(el.matches?.('#right [data-tree-portfolio-order],#right [data-tree-portfolio-return-order]')){
  const b=$('#right [data-a="applyTreePortfolio"]'),photo=$('#right [data-tree-portfolio-order]'),extra=$('#right [data-tree-portfolio-return-order]');
  if(b)b.disabled=scope!=='all'||!['title','body'].includes(photo?.value)||!!extra&&!['before','after'].includes(extra.value)
 }
 else if(el.matches?.('[data-setup-order-confirm]'))editTreeSetupOrder(el);else if(el.matches?.('[data-side-window-pin],[data-side-window-shrink],[data-side-window-below]'))commitTreeSideSetting(el);else if(el.matches?.('[data-side-reading]'))commitTreeSideReading(el);else if(el.matches?.('[data-side-title-reading]'))commitTreeSideTitle(el)});

// The existing physical layer list is still the Z order and membership
// authority. Only this protected, explicit permutation changes reading flow.
const outerOrderField='responsiveContentOrder';
function outerOrderShape(root,direct){
 const a=root?.[outerOrderField];return Array.isArray(a)&&a.length===3&&
  new Set(a).size===3&&a.every(k=>typeof k==='string'&&direct.some(n=>n.id===k))
}
function outerOrderNodes(root,direct){
 return outerOrderShape(root,direct)?root[outerOrderField].map(k=>direct.find(n=>n.id===k)):direct
}
let outerOrderDraft=null,outerOrderPending=false;
function activeOuterOrderDraft(){
 const j=outerOrderDraft;
 return !!(j&&doc===j.owner&&pg()===j.page&&one()===j.root&&rev===j.rev&&dev===j.device&&scope==='all'&&!preview&&!bench)?j:null
}
function syncOuterOrderDraft(){if(outerOrderDraft&&!outerOrderPending&&!activeOuterOrderDraft())outerOrderDraft=null}
function outerOrderFocus(key,step){
 const row=$$('#right [data-order-row]').find(n=>n.dataset.orderRow===key),
  b=row?.querySelector('[data-order-step="'+step+'"]:not(:disabled)')||row?.querySelector('button:not(:disabled)');
 b?.focus({preventScroll:true})
}
function clearOuterOrderDraft(){
 const j=activeOuterOrderDraft();if(!j||outerOrderPending)return;
 outerOrderDraft=null;render();outerOrderFocus(j.key,j.step)
}
function outerOrderPanel(info){
 const j=activeOuterOrderDraft(),entries=outerOrderNodes(info.root,info.direct),locked=scope!=='all';
 const row=(o,i)=>{
  const text=itemName(o),hint={nav:'导航',main:'正文',aside:'侧栏'}[o[treeRule].role];
  const btn=(step,icon,verb,blocked)=>B('outerTreeOrder:'+o.id+':'+step,icon,'','icon treeOrderButton',text+' · '+verb,
   'aria-label="'+esc(text+' · '+verb)+'" data-order-step="'+step+'"'+(locked||j||blocked?' disabled':''));
  return '<div class="outerOrderRow" data-order-row="'+esc(o.id)+'"><span title="'+esc(text)+'">'+esc(text)+'</span><small>'+hint+'</small>'+
   btn('prev','arrow-up','提前',i===0)+btn('next','arrow-down','延后',i===entries.length-1)+'</div>'
 };
 const status=j?'<p class="hint">新顺序：'+esc(j.order.map(k=>itemName(info.direct.find(o=>o.id===k))).join(' → '))+
  '。会启用新版副本，原稿保留。</p>'+div('taskLine',B('outerOrderCancel','','取消','quiet','',''+(outerOrderPending?'disabled':''))+B('outerOrderApply','file-plus','在副本中启用','primary','',''+(outerOrderPending?'disabled':''))):
  '<small class="hint">'+(locked?'仅当前屏幕不能改共用顺序。':'宽时从左到右，窄时从上到下。')+'</small>';
 return div('outerOrderEditor','<strong>内容顺序</strong>'+entries.map(row).join('')+status)
}
function putOuterOrder(root,direct,order){
 if(direct.every((n,i)=>n.id===order[i]&&n[treeRule]?.role===treeRoles[i+1]))delete root[outerOrderField];
 else root[outerOrderField]=order.slice();
}
function outerOrderPlan(page,root,order){
 const trial=clone(page),r=trial.layers.find(o=>o.id===root.id),info=treeDescribe(trial,r,true);
 if(!info||order.length!==3||new Set(order).size!==3||order.some(k=>!info.direct.some(n=>n.id===k)))return {reason:treeBad};
 putOuterOrder(r,info.physical,order);
 const cfg=[r,...info.direct].map(n=>n[treeRule]),plan=responsiveTreePlan(trial,r,cfg);
 if(plan.reason)return plan;
 for(const d of treeDevice){
  const before=columnSnapshot(page,d),after=columnSnapshot(trial,d);
  for(const n of page.layers){if(info.idset.has(n.id))continue;
   const a=before.get(n.id),b=after.get(n.id);
   if(['x','y','w','h','link','source'].some(k=>a[k]!==b[k]))return {reason:'会改变框外图层，原顺序未改。'};
  }
 }
 return plan
}
function beginOuterOrderChange(k,step){
 if(scope!=='all')return notice('内容顺序各屏共用，请先切到所有屏幕。');
 if(outerOrderPending||activeOuterOrderDraft()||!['prev','next'].includes(step)||sel.length!==1||editing||drafts.size)return;
 const root=one(),page=pg(),info=root?.[treeRule]?.role==='root'&&treeDescribe(page,root,true);
 if(!info)return;
 const order=outerOrderNodes(root,info.direct).map(o=>o.id),index=order.indexOf(k),to=index+(step==='prev'?-1:1);
 if(index<0||to<0||to>=order.length)return;
 [order[index],order[to]]=[order[to],order[index]];
 const plan=outerOrderPlan(page,root,order);if(plan.reason)return notice(plan.reason);
 if(hasResponsiveTreeOrder(doc)){
  change(()=>putOuterOrder(root,info.physical,order));outerOrderFocus(k,step);return;
 }
 if(doc.schema!==responsiveTreeSchema)return notice('这个工程暂不能建立新版内容顺序副本。');
 outerOrderDraft={owner:doc,page,root,rev,device:dev,key:k,step,order};render();
 $('#right [data-a=outerOrderApply]')?.focus({preventScroll:true})
}
async function acceptOuterOrderChange(){
 const j=activeOuterOrderDraft();if(!j||outerOrderPending||doc.schema!==responsiveTreeSchema)return;
 const plan=outerOrderPlan(j.page,j.root,j.order);if(plan.reason)return notice(plan.reason);
 outerOrderPending=true;render();let before,copy;
 try{
  before=snapshot();before.doc.id=id();before.doc.name=doc.name.slice(0,36)+' · 内容顺序副本';before.doc.time=Date.now();delete before.doc.template;
  before.doc.responsiveTreeOrderBase=before.doc.schema;before.doc.schema=responsiveTreeOrderSchema;
  copy=clone(before.doc);const page=copy.pages[pi],root=page.layers.find(n=>n.id===j.root.id),info=treeDescribe(page,root,true);
  putOuterOrder(root,info.physical,j.order);validate(copy);
  if(new Blob([JSON.stringify(copy)]).size>80000000)throw Error('WCP size');
  await storage('add',copy)
 }catch{
  outerOrderPending=false;if(activeOuterOrderDraft()===j){render();$('#right [data-a=outerOrderApply]')?.focus({preventScroll:true})}
  notice('未能建立内容顺序副本，原工程没改。');return
 }
 const keep=activeOuterOrderDraft()===j;outerOrderPending=false;outerOrderDraft=null;
 if(!keep)return notice('内容顺序副本已独立保存，原工程没改。');
 recoverySession=null;doc=copy;beginRecovery(copy);past=[before];future=[];rev=++savedRev;dirty=false;
 clearPointTypeRun();section='layers';render();outerOrderFocus(j.key,j.step)
}
