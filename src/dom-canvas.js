// Runs only inside the isolated imported document; serialized with its dependencies.
export function installDOMCanvas(patches,parentOrigin,applyEffects,page,shortcutAction,precisionGeometry,createNativeCanvasTools,parseNativePath,createCSSCanvas,normalizeCSSSelector,styleSelectorInfo,createCSSSampleTools,createPathEditor,imageFillGeometry,layoutGapHandles,createGridTrackEditor,planLayoutDrop,structureImpact,guideLayoutDefaults,isFreeFramePatch,referencePoint,signedScale){
 const imageAssets=new Map();addEventListener('unload',()=>{for(const item of imageAssets.values())URL.revokeObjectURL(item.url);});
 const pathEditor=createPathEditor();let selectedAnchor=null,imageContentKey=null,maskEditKey=null;
 const native=createNativeCanvasTools(parseNativePath),rawSVG=el=>el?.namespaceURI==='http://www.w3.org/2000/svg'&&el.localName!=='svg'&&typeof el.getScreenCTM==='function'&&typeof el.getBBox==='function'&&!patches[selector(el)]?.element;
 document.documentElement.dataset.studioEditing='true';
 const sampleCursorStyle=document.createElement('style');sampleCursorStyle.dataset.studioUi='true';
 sampleCursorStyle.textContent='html[data-studio-editing=true]:not([data-studio-site-cursor]):not([data-studio-sampling]),html[data-studio-editing=true]:not([data-studio-site-cursor]):not([data-studio-sampling]) body,html[data-studio-editing=true]:not([data-studio-site-cursor]):not([data-studio-sampling]) body *{cursor:auto!important} html[data-studio-sampling] body,html[data-studio-sampling] body *{cursor:crosshair!important}';
 document.head.append(sampleCursorStyle);
 const apply=applyEffects(patches,true),send=(type,data={})=>parent.postMessage({type:type==='source-scope'&&styleDesignSession?'source-style-scope':type,page,...data},parentOrigin),copy=v=>structuredClone(v);
 let layoutOverlay=false,canvasViewMode="design";let layoutKeyboardFocus=null;let polygonSides=5;const gridTracks=createGridTrackEditor();
 let styleRuleEditing=false,styleDesignSession=false,styleDesignIsolated=true,styleDesignKeys=[],styleDesignBase=null,styleOriginalScroll=null,styleOriginalScope=null,styleOriginalSelection=[];let activeAppearance=null;let editContext=null;let selected=[],tool='cursor',editing=true,liveSelecting=false,hostContextMenu=false,space=false,gesture=null,transformStart=null,textEdit=null,treeTimer,pen=[],clipboard=[],scope=null,rawStructure=false,adjustStart=null,gradientView=null,gradientTarget='fill',gradientPath=0,lastTree=[],resizeMode='bounds';let sampleColorRequest=null,sampleMode='color';let precision={snap:true,objects:true,canvas:true,guideSnap:true,gridSnap:false,grid:false,gridSize:8,subdivisions:4,guides:[]},viewScale=1,snapLines=[],distanceHint=null,guideClick=null;
 const host=document.createElement('studio-overlay');host.dataset.studioUi='true';host.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;display:block!important;';document.documentElement.append(host);
 const shadow=host.attachShadow({mode:'open'});shadow.innerHTML=`<style>:host{all:initial}.box,.marquee{position:fixed;border:1px solid #a4b4d1;box-sizing:border-box;pointer-events:none}.marquee{background:#9cb9ff22}.handle{position:absolute;width:8px;height:8px;border:1px solid #91a3c0;background:#222a35;box-sizing:border-box;pointer-events:auto;padding:0}.rotate{position:absolute;left:calc(50% - 5px);top:-28px;width:10px;height:10px;border:1px solid #91a3c0;border-radius:50%;background:#222a35;pointer-events:auto;cursor:grab}.hint{position:absolute;left:0;top:-19px;font:10px system-ui;background:#25282e;color:#eee;padding:1px 4px;white-space:nowrap}</style><div id="frames"></div>`;const frames=shadow.querySelector('#frames');
 let localLayout=false,structureGripFocus=null,creationHandle=null,creationRegionTool=false,creationQuick=false,creationRegionParent,creationRegionSnapshot=null,creationRegionPreset=null,creationRegionRole='页面区域';
 const dropLayer=document.createElement('div');shadow.append(dropLayer);
 const layoutContainerTags=new Set(['body','section','article','main','div','header','footer','nav','aside']);
 const layoutSourceTags=new Set([...layoutContainerTags,'p','h1','h2','h3','h4','h5','h6','img','figure','figcaption','span','ul','ol','li','a','button']);
 const stableLayoutKey=key=>/^#[a-zA-Z_][a-zA-Z0-9_-]*$|^\[data-studio-(?:node|added)="[a-zA-Z0-9-]{1,90}"\]$/.test(key);
 const fixedGrid=css=>[css.gridRowStart,css.gridRowEnd,css.gridColumnStart,css.gridColumnEnd].some(value=>value!=='auto');
 const layoutName=el=>patches[selector(el)]?.design?.name||el.id||el.localName;
 const isStudioFrame=el=>layoutContainerTags.has(el.localName)&&patches[selector(el)]?.element?.kind==='snapshot';
 const isAutoLayout=display=>['flex','inline-flex','grid','inline-grid'].includes(display);
 const hasTransform=css=>[css.transform,css.translate,css.rotate,css.scale].some(value=>value&&value!=='none');
 function structureSource(key){
  const el=locate(key),patch=patches[key];
  if(!el||!stableLayoutKey(key)||!layoutSourceTags.has(el.localName)||el===document.body||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||groupParent(key)||smart(el)||locked(key)||patch?.motion||patch?.behavior)return null;
  if(patch?.element&&(patch.element.kind!=='snapshot'||patch.element.anchor))return null;
  const css=getComputedStyle(el),parent=el.parentElement,free=css.position==='absolute'&&isFreeFramePatch(patch);
  if(!parent)return null;
  if(!free&&(!['static','relative'].includes(css.position)||hasTransform(css)||['x','y','width','height','rotation','scaleX','scaleY'].some(name=>patch?.design?.[name]!==undefined)))return null;
  if(free&&[css.transform,css.rotate,css.scale].some(value=>value&&value!=='none'))return null;
  return {key,el,parent,free,automatic:!free&&(isStudioFrame(el)||isStudioFrame(parent)||isAutoLayout(getComputedStyle(parent).display))};
 }
 function layoutDestination(el){
  const css=getComputedStyle(el),key=el===document.body?'body':selector(el),display=css.display;
  const auto=isAutoLayout(display),flow=css.gridAutoFlow;
  let problem='';
  if(key!=='body'&&(!stableLayoutKey(key)||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||groupParent(key)||smart(el)&&key!==scope))problem='目标容器没有可安全保存的 HTML 地址，或属于封装范围';
  else if(!['static','relative'].includes(css.position)||!['flex','inline-flex','grid','inline-grid','block','flow-root','list-item'].includes(display)||hasTransform(css)||elementMatrix(el).b!==0||elementMatrix(el).c!==0)problem='此容器的定位、排版或变换不能可靠预览插入';
  else if(auto&&[...el.childNodes].some(node=>node.nodeType===3&&node.nodeValue.trim()))problem='容器包含匿名文本排版项，请先为文字建立独立图层';
  else if(auto&&['before','after'].some(part=>{const c=getComputedStyle(el,'::'+part);return !['none','normal'].includes(c.content)&&!['absolute','fixed'].includes(c.position)&&c.display!=='none';}))problem='容器的生成内容参与自动排列，不能保证插入位置';
  const items=[];
  if(!problem)for(const node of el.children){
   if(!node.matches(tags)||node.closest('[data-studio-ui],[data-studio-paint]'))continue;
   const c=getComputedStyle(node),childKey=selector(node);
   if(c.display==='none'||patches[childKey]?.design?.deleted)continue;
   if(['absolute','fixed'].includes(c.position))continue;
   if(c.display==='contents'||c.visibility!=='visible'||c.float!=='none'||hasTransform(c)||groupParent(childKey)||locate(childKey)!==node){problem='存在无法可靠定位或测量的流式子项';break;}
   items.push({key:stableLayoutKey(childKey)?childKey:null,name:layoutName(node),rect:rect(node),order:c.order,placed:fixedGrid(c),locked:locked(childKey)});
   if(items.length>1000){problem='直接流式子项超过 1000 个';break;}
  }
  return {key,name:el===document.body?'网页根层':layoutName(el),rect:rect(el),display,direction:css.flexDirection,flow,rtl:css.direction==='rtl',writingMode:css.writingMode,dense:flow.includes('dense'),children:items,locked:locked(key),problem};
 }
 function findDropTarget(source,x,y){
  const hits=document.elementsFromPoint(x,y).filter(el=>!el.closest('[data-studio-ui]')&&!source.el.contains(el));
  const hit=hits[0];if(!hit)return null;
  const candidates=[];
  for(let el=hit;el&&el!==document.documentElement;el=el.parentElement){
   if(!inScope(el)||source.el.contains(el))continue;
   if(layoutContainerTags.has(el.localName))candidates.push(el);
  }
  const current=candidates.indexOf(source.parent);
  const center=el=>{const r=rect(el);return r.w>32&&r.h>32&&x>r.x+r.w*.22&&x<r.x+r.w*.78&&y>r.y+r.h*.22&&y<r.y+r.h*.78;};
  // Frames expose a nesting zone inside and insertion zones at their edges.
  const inside=el=>center(el)&&(isStudioFrame(el)||isAutoLayout(getComputedStyle(el).display));
  if(current>=0)return candidates.slice(0,current).find(inside)||source.parent;
  return candidates.find(el=>isStudioFrame(el)&&center(el))||
   candidates.find(el=>isAutoLayout(getComputedStyle(el).display))||
   candidates.find(el=>el!==document.body&&(el!==hit||center(el)))||candidates[0]||null;
 }
 function layoutDropAt(source,x,y){
  const destination=findDropTarget(source,x,y),target=destination&&layoutDestination(destination),css=getComputedStyle(source.el);
  let sourceProblem='';
  if(!source.el.isConnected||source.el.parentElement!==source.parent)sourceProblem='源容器已经改变，请重新拖动';
  else if(!structureSource(source.key))sourceProblem='源对象已锁定或不再参与正常排版';
  else if((target?.display.includes('grid')||getComputedStyle(source.parent).display.includes('grid'))&&fixedGrid(css))sourceProblem='拖动对象绑定了固定网格线';
  else if(destination&&source.parent!==destination&&['li','figcaption'].includes(source.el.localName))sourceProblem='此对象依赖列表或图注语义，请移动其外层容器';
  else if(destination&&source.el.closest('form')!==destination.closest('form'))sourceProblem='跨表单移动会改变表单语义，请在源结构中处理';
  const plan=planLayoutDrop({source:source.key,sourceParent:source.parent===document.body?'body':selector(source.parent),target,point:{x,y},local:localLayout,sourceProblem,sourceOrder:css.order});
  return plan.ok&&source.free?{...plan,joinsFlow:true}:plan;
 }
 function submitLayoutDrop(plan){
  if(!plan.ok){send('source-notice',{message:plan.reason});return;}
  if(plan.noop)return;
  // Parent-side validation must see current live structure, even if the normal
  // debounced tree report for the previous edit has not been sent yet.
  tree();
  send('source-layout-drop',{plan});
 }
 function drawLayoutDrop(plan,x,y){
  dropLayer.replaceChildren();if(!plan)return;
  const color=plan.ok?'#7498da':'#efad83',width=2/viewScale;
  if(plan.rect){const {x,y,w,h}=plan.rect,outline=document.createElement('div');outline.dataset.layoutDropTarget=plan.key;outline.dataset.valid=String(plan.ok);outline.style.cssText=`position:fixed;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:${width}px solid ${color};box-sizing:border-box;pointer-events:none;`;dropLayer.append(outline);}
  if(plan.ok&&plan.line&&!plan.noop){const {axis,edge,start,size}=plan.line,line=document.createElement('div');line.dataset.layoutDropInsertion=plan.side;line.style.cssText=`position:fixed;background:${color};${axis==='x'?`left:${edge-width/2}px;top:${start}px;width:${width}px;height:${size}px`:`left:${start}px;top:${edge-width/2}px;width:${size}px;height:${width}px`};pointer-events:none;`;dropLayer.append(line);}
  const hint=document.createElement('div');hint.dataset.layoutDropStatus=plan.ok?(plan.noop?'noop':'ready'):'blocked';hint.setAttribute('role','status');
  hint.textContent=plan.ok?(plan.noop?'当前位置':(plan.side==='inside'?'插入 '+plan.name:'在 '+(plan.referenceName||plan.reference)+(plan.side==='before'?' 之前':' 之后')+'插入')+' · '+plan.layout+' · '+structureImpact+(plan.joinsFlow?' · 加入正常排列':plan.sourceParent!==plan.target?' · 按目标规则重排':'')):plan.reason;
  hint.style.cssText=`position:fixed;left:${Math.max(4,Math.min(x+14,innerWidth-140))}px;top:${Math.max(4,Math.min(y+16,innerHeight-34))}px;max-width:${Math.max(100,innerWidth-16)}px;padding:5px 8px;border:1px solid ${color};border-radius:4px;background:#242628;color:#f2f2f2;font:12px/1.4 system-ui;pointer-events:none;`;
  dropLayer.append(hint);const right=hint.getBoundingClientRect().right;if(right>innerWidth-4)hint.style.left=Math.max(4,hint.offsetLeft-(right-innerWidth+4))+'px';
 }
 const tags='*:not(script):not(style):not(link):not(meta):not(template):not(noscript):not(br)' ;
 const thumbnailCache=new WeakMap();
 const textAddress=key=>{try{if(!key.startsWith('@text/'))return null;const i=key.lastIndexOf('/');const [slot,seed]=key.slice(i+1).split('~');return {owner:decodeURIComponent(key.slice(6,i)),index:Number(slot),seed};}catch{return null;}};
 const locate=key=>{try{const t=textAddress(key),nodes=document.querySelectorAll(t?t.owner:key);return nodes.length===1?nodes[0]:null;}catch{return null;}};
 const textTargets=new Map(),textKeys=new WeakMap();let runtimeTextSequence=0;
 const textNode=key=>{const t=textAddress(key);if(!t||t.seed&&t.seed!==document.documentElement.dataset.studioSource)return null;const owner=locate(key),node=textTargets.has(key)?textTargets.get(key):owner?.childNodes[t.index];return node?.nodeType===3&&node.isConnected&&node.parentElement===owner?node:null;};
 const textKey=(el,index)=>{const node=el.childNodes[index];if(textKeys.has(node))return textKeys.get(node);let key='@text/'+encodeURIComponent(selector(el))+'/'+index+'~'+(document.documentElement.dataset.studioSource||'');if(textTargets.has(key)&&textTargets.get(key)!==node)key='@text/'+encodeURIComponent(selector(el))+'/r'+(++runtimeTextSequence)+'~'+(document.documentElement.dataset.studioSource||'');textTargets.set(key,node);textKeys.set(node,key);return key;};
 const targetRect=(key,el)=>{const node=textNode(key);if(!node)return rect(el);const range=document.createRange();range.selectNodeContents(node);const r=range.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
 const scopeParents=new Map(),scopeScroll=new Map();const selectedGradient=key=>activeAppearance?patches[key]?.appearance?.[activeAppearance]?.gradient||gradientView:gradientTarget==='stroke'?patches[key]?.design?.strokeGradient||patches[key]?.element?.vector?.paths[gradientPath]?.strokeGradient||gradientView:patches[key]?.design?.gradient||patches[key]?.element?.vector?.paths[gradientPath]?.gradient||gradientView;
 function selector(el){if(el===document.documentElement)return 'html';if(el===document.body)return 'body';if(el.dataset.studioAdded)return `[data-studio-added="${el.dataset.studioAdded}"]`;if(el.id&&document.querySelectorAll('#'+CSS.escape(el.id)).length===1)return '#'+CSS.escape(el.id);if(el.dataset.studioNode&&document.querySelectorAll('[data-studio-node="'+CSS.escape(el.dataset.studioNode)+'"]').length===1)return '[data-studio-node="'+el.dataset.studioNode+'"]';const parts=[];while(el&&el!==document.documentElement){if(el.dataset.studioAdded)return `[data-studio-added="${el.dataset.studioAdded}"] > `+parts.join(' > ');const tag=el.localName;parts.unshift(tag+':nth-of-type('+([...el.parentElement.children].filter(n=>n.localName===tag).indexOf(el)+1)+')');el=el.parentElement;}return 'html > '+parts.join(' > ');}
 const styleCanvas=createCSSCanvas({send,selector,createSamples:createCSSSampleTools,getAppearanceBounds:(el,part)=>appearanceBounds(el,part),normalizeSelector:normalizeCSSSelector,selectorInfo:styleSelectorInfo,getPatch:key=>patches[key]||{},onPreview:()=>draw(),onUpdated:()=>{apply();if(editing&&!manualPlayback)freezeAnimations(true);announce();scheduleTree();}});
 const groupParent=key=>Object.keys(patches).find(k=>patches[k].element?.kind==='group'&&patches[k].element.members.includes(key));
 function members(key,seen=new Set()){if(seen.has(key))return [];seen.add(key);return patches[key]?.element?.kind==='group'?patches[key].element.members.flatMap(k=>members(k,new Set(seen))):[key];}
 function roots(keys=selected){const els=[...new Set(keys.flatMap(k=>members(k)))].map(k=>({key:k,el:locate(k)})).filter(x=>x.el);return els.filter(x=>!els.some(y=>x!==y&&(x.el!==y.el||!textAddress(y.key)&&!!textAddress(x.key))&&y.el.contains(x.el)));}
 function locked(key){const visited=new Set();let k=key;while(k&&!visited.has(k)){visited.add(k);if(patches[k]?.design?.locked)return true;k=groupParent(k);}const el=locate(key);if(textAddress(key)&&patches[selector(el)]?.design?.locked)return true;for(let p=el?.parentElement;p&&p!==document.body;p=p.parentElement)if(patches[selector(p)]?.design?.locked)return true;return false;}
 const smart=el=>{const d=patches[selector(el)]?.design;if(d?.smart!==undefined)return d.smart;return false;};
 const scopeElements=()=>scope?members(scope).map(locate).filter(Boolean):[];
 const inScope=el=>!scope||scopeElements().some(root=>root===el||root.contains(el));
 const outerSmart=el=>{if(rawStructure)return null;let found=null;const roots=scopeElements();for(let p=el;p&&p!==document.body&&!roots.includes(p);p=p.parentElement)if(smart(p))found=p;return found;};
 const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
 function elementMatrix(el){if(el.namespaceURI==='http://www.w3.org/2000/svg'&&el.localName==='svg'){const raw=el.getScreenCTM(),m=raw?new DOMMatrix([raw.a,raw.b,raw.c,raw.d,raw.e,raw.f]):null,v=el.viewBox?.baseVal;if(m&&v?.width&&v?.height){const css=getComputedStyle(el),w=parseFloat(css.width)||el.clientWidth,h=parseFloat(css.height)||el.clientHeight,p=el.preserveAspectRatio.baseVal;let sx=w/v.width,sy=h/v.height,tx=-v.x*sx,ty=-v.y*sy;if(p.align!==1){sx=sy=p.meetOrSlice===2?Math.max(sx,sy):Math.min(sx,sy);const align=Math.max(0,p.align-2);tx=(w-v.width*sx)*(align%3)/2-v.x*sx;ty=(h-v.height*sy)*Math.floor(align/3)/2-v.y*sy;}return m.multiply(new DOMMatrix([sx,0,0,sy,tx,ty]).inverse());}if(m)return m;}let matrix=new DOMMatrix();for(let p=el;p&&p!==document.documentElement;p=p.parentElement){const css=getComputedStyle(p),m=new DOMMatrix(css.transform==='none'?undefined:css.transform),s=css.scale==='none'?[1,1]:css.scale.split(' ').map(Number),r=css.rotate==='none'?0:parseFloat(css.rotate);matrix=new DOMMatrix().rotate(r).scale(s[0]||1,s[1]||s[0]||1).multiply(m).multiply(matrix);}const r=rect(el),linear=new DOMMatrix([matrix.a,matrix.b,matrix.c,matrix.d,0,0]),points=[[0,0],[el.offsetWidth||el.clientWidth||0,0],[0,el.offsetHeight||el.clientHeight||0],[el.offsetWidth||el.clientWidth||0,el.offsetHeight||el.clientHeight||0]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(linear));return new DOMMatrix([matrix.a,matrix.b,matrix.c,matrix.d,r.x-Math.min(...points.map(p=>p.x)),r.y-Math.min(...points.map(p=>p.y))]);}
 function bounds(keys=selected){const boxes=roots(keys).map(x=>targetRect(x.key,x.el)).filter(r=>r.w&&r.h);if(!boxes.length)return null;const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));return {x,y,w:Math.max(...boxes.map(r=>r.x+r.w))-x,h:Math.max(...boxes.map(r=>r.y+r.h))-y};}
 function gradientBox(el){const info=appearanceInfo();if(info)return {matrix:info.matrix,w:info.w,h:info.h};if(rawSVG(el)){const b=el.getBBox(),m=el.getScreenCTM();return {matrix:new DOMMatrix([m.a,m.b,m.c,m.d,m.e,m.f]).translate(b.x,b.y),w:b.width||1,h:b.height||1};}return {matrix:elementMatrix(el),w:el.offsetWidth||1,h:el.offsetHeight||1};}
 function appearanceInfo(){const el=activeAppearance&&selected.length===1?locate(selected[0]):null;return el?native.appearance(el,activeAppearance,elementMatrix):null;}
 function appearanceBounds(el,part){return el?native.appearance(el,part,elementMatrix).rect:null;}
 function appearanceCSS(){return (((patches[selected[0]]??={}).appearance??={})[activeAppearance]??={}).css??={};}
 function appearanceTranslate(info,dx,dy){const m=info.parent.inverse(),css=appearanceCSS();css.translate=(info.translate.x+m.a*dx+m.c*dy)+'px '+(info.translate.y+m.b*dx+m.d*dy)+'px';}
 function beginAppearance(kind,point,before,handle){const info=appearanceInfo();if(!info?.editable||selected.some(locked)){send('source-notice',{message:'此外观没有独立定位框；请先通过属性设置绝对定位再变形'});return false;}gesture={kind:'appearance-'+kind,point,before,handle,info,bounds:info.rect,angle:Math.atan2(point.y-info.rect.y-info.rect.h/2,point.x-info.rect.x-info.rect.w/2)};return true;}

 function scopeBounds(){const boxes=scopeElements().flatMap(root=>[root,...root.querySelectorAll(tags)]).filter(el=>!el.closest('[data-studio-ui]')&&getComputedStyle(el).visibility!=='hidden').map(rect).filter(r=>r.w>0&&r.h>0);if(!boxes.length)return bounds([scope]);const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));return {x,y,w:Math.max(...boxes.map(r=>r.x+r.w))-x,h:Math.max(...boxes.map(r=>r.y+r.h))-y};}
 function snapBox(box,axes=['x','y'],disabled=false){
  snapLines=[];if(!precision.snap||disabled)return box;
  const selectedRoots=roots(),targets=[];
  if(precision.objects)for(const row of lastTree){const el=locate(row.key);if(!el||row.hidden||selectedRoots.some(item=>item.el===el||item.el.contains(el)||el.contains(item.el)))continue;const r=rect(el);if(r.w&&r.h&&r.x+r.w>=0&&r.y+r.h>=0&&r.x<=innerWidth&&r.y<=innerHeight)targets.push(r);}
  if(precision.canvas){targets.push({x:-scrollX,y:-scrollY,w:innerWidth,h:innerHeight});const parent=selectedRoots[0]?.el.parentElement;if(parent&&parent!==document.body&&selectedRoots.every(item=>item.el.parentElement===parent))targets.push(rect(parent));}
  const guides=precision.guideSnap?(precision.guides||[]).map(g=>({...g,position:g.position-(g.axis==='x'?scrollX:scrollY)})):[];
  const offset=precisionGeometry('snap',{box:{...box,x:box.x+scrollX,y:box.y+scrollY},targets:targets.map(t=>({...t,x:t.x+scrollX,y:t.y+scrollY})),guides:guides.map(g=>({...g,position:g.position+(g.axis==='x'?scrollX:scrollY)})),tolerance:6/viewScale,grid:precision.gridSize,gridEnabled:precision.gridSnap,axes});
  snapLines=offset.lines.map(g=>({...g,position:g.position-(g.axis==='x'?scrollX:scrollY)}));return {...box,x:offset.x-scrollX,y:offset.y-scrollY};
 }
 function currentPath(){const el=locate(selected[0]),element=patches[selected[0]]?.element;if(element?.kind==='vector'&&!element.shape)return {commands:element.vector.paths[selectedAnchor?.path||0]?.commands,native:false};if(rawSVG(el))return {commands:native.path(el),native:true};return null;}
 function anchorInfo(){if(!selectedAnchor||selectedAnchor.key!==selected[0]||selected.length!==1)return null;const commands=currentPath()?.commands,c=commands?.[selectedAnchor.index];if(!c||c.type==='Z')return null;const p=c.values.slice(-2);const node=locate(selected[0]);return {...selectedAnchor,x:p[0],y:p[1],curves:!currentPath()?.native||node?.localName==='path',canInsert:node?.localName!=='line',canRemove:node?.localName!=='line'};}
 function writePath(commands,nativePath,path=0){const key=selected[0];if(nativePath){const p=patches[key]??={},delta=native.pathPatch(locate(key),commands);p.svgAttrs={...p.svgAttrs,...delta.svgAttrs};p.css={...p.css,...delta.css};apply();}else patches[key].element.vector.paths[path].commands=commands;}
 function controlLines(commands,m){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';for(let i=0;i<commands.length;i++){const c=commands[i];if(!['C','Q'].includes(c.type))continue;const start=commands[i-1]?.values.slice(-2),end=c.values.slice(-2);if(!start)continue;for(const [anchor,control]of c.type==='C'?[[start,c.values.slice(0,2)],[end,c.values.slice(2,4)]]:[[start,c.values.slice(0,2)],[end,c.values.slice(0,2)]]){const a=new DOMPoint(...anchor).matrixTransform(m),b=new DOMPoint(...control).matrixTransform(m),line=document.createElementNS(svg.namespaceURI,'line');for(const [k,v]of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:'#94a9c5','stroke-width':1/viewScale}))line.setAttribute(k,v);svg.append(line);}}frames.append(svg);}
 function imageContent(){const element=patches[selected[0]]?.element,el=locate(selected[0]),svg=el?.querySelector('svg');if(!element?.imageFill||!svg||selected.length!==1)return null;const b=svg.viewBox.baseVal,viewBox=[b.x,b.y,b.width,b.height];return {element,svg,viewBox,matrix:svg.getScreenCTM(),box:imageFillGeometry(element.imageFill,viewBox,[parseFloat(getComputedStyle(svg).width)||svg.clientWidth||b.width,parseFloat(getComputedStyle(svg).height)||svg.clientHeight||b.height])};}
 // Direct-layout handles are real controls, not decorative SVGs. Keyboard nudges
 // use the existing atomic patch/history path, while pointer drags preview locally.
 function layoutHandleKeydown(e){
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const button=e.currentTarget,property=button.dataset.layoutProperty,kind=button.dataset.handle;
  if(!['layout-gap','layout-padding','layout-grid-track'].includes(kind)||!selected[0]||locked(selected[0])||!(canvasViewMode==='layout'||layoutOverlay||frameToolsVisible()))return;
  const horizontal=['column-gap','padding-left','padding-right','grid-template-columns'].includes(property);
  if(horizontal&&!['ArrowLeft','ArrowRight'].includes(e.key)||!horizontal&&!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();e.stopImmediatePropagation();
  const el=locate(selected[0]);if(!el)return;
  const before=copy(patches),computed=getComputedStyle(el).getPropertyValue(property);
  const positive=kind==='layout-grid-track'?e.key==='ArrowRight'||e.key==='ArrowDown':e.key==='ArrowRight'||e.key==='ArrowUp';
  const amount=(positive?1:-1)*(e.altKey?.1:e.shiftKey?10:1);
  let value;
  if(kind==='layout-grid-track')value=gridTracks.resize(patches[selected[0]]?.css?.[property]||computed,computed,Number(button.dataset.gridBoundary),amount)?.value;
  else {const previous=parseFloat(computed)||0;const next=Math.max(0,Math.round((previous+amount)*100)/100);if(next===previous)return;value=next+'px';}
  if(!value)return;
  const patch=patches[selected[0]]??={};(patch.css??={})[property]=value;
  layoutKeyboardFocus={kind,property,index:button.dataset.layoutIndex,until:performance.now()+2000};
  emit(before);draw();
  const index=button.dataset.layoutIndex;
  const replacement=[...frames.querySelectorAll('button[data-handle]')].find(b=>b.dataset.handle===kind&&b.dataset.layoutProperty===property&&b.dataset.layoutIndex===index);
  replacement?.focus({preventScroll:true});
 }
 function frameToolsVisible(){
  const key=selected.length===1&&selected[0],el=key&&locate(key);
  return editing&&tool==='cursor'&&!activeAppearance&&!styleRuleEditing&&!styleDesignSession&&el&&isStudioFrame(el)&&!locked(key);
 }
 function drawOutline(){
  if(!editing||canvasViewMode!=='outline')return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');svg.dataset.studioOutline='true';svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
  svg.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;background:#f4f4f4;';
  const nodes=document.body.querySelectorAll(tags);let count=0,scanned=0;
  for(const el of nodes){
   if(count>=1800||++scanned>12000)break;
   if(el.closest('[data-studio-ui],[data-studio-paint]')||!inScope(el)||el.namespaceURI==='http://www.w3.org/2000/svg'&&el.localName!=='svg')continue;
   const r=el.getBoundingClientRect();if(!r.width||!r.height||r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight)continue;
   const css=getComputedStyle(el);if(css.visibility!=='visible'||css.display==='none')continue;
   const line=document.createElementNS(svg.namespaceURI,'rect');
   for(const [k,v]of Object.entries({x:r.x,y:r.y,width:r.width,height:r.height,fill:'none',stroke:'#777','stroke-width':1,'vector-effect':'non-scaling-stroke'}))line.setAttribute(k,v);
   svg.append(line);count++;
  }
  frames.append(svg);
 }
 function draw(extra=null){
  const layoutControlCenters=[];
  const focusedMask=shadow.activeElement?.dataset.handle==='visual-mask-move'?maskEditKey:null;
  if(creationRegionTool&&!editing)creationRegionTool=false;
  if(shadow.activeElement?.dataset.handle==='layout-structure')structureGripFocus=selected[0];
  if(imageContentKey&&imageContentKey===selected[0]&&editing){const image=imageContent();if(image?.matrix){frames.replaceChildren();const {box,matrix,svg}=image,source=svg.querySelector('[data-vector-image]');if(source){const ghost=document.createElementNS('http://www.w3.org/2000/svg','svg');ghost.style.cssText='position:fixed;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none';const bitmap=document.createElementNS(ghost.namespaceURI,'image');for(const [key,value]of Object.entries({href:source.getAttribute('href'),x:box.x,y:box.y,width:box.w,height:box.h,opacity:.22,preserveAspectRatio:'none',transform:'matrix('+[matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f].join(' ')+')'}))bitmap.setAttribute(key,value);ghost.append(bitmap);frames.append(ghost);}const a=new DOMPoint(box.x,box.y).matrixTransform(matrix),b=new DOMPoint(box.x+box.w,box.y+box.h).matrixTransform(matrix),outline=document.createElement('div');outline.className='box';outline.dataset.imageContent='true';outline.style.cssText='left:'+Math.min(a.x,b.x)+'px;top:'+Math.min(a.y,b.y)+'px;width:'+Math.abs(b.x-a.x)+'px;height:'+Math.abs(b.y-a.y)+'px;pointer-events:auto;cursor:move';outline.dataset.handle='image-fill-move';const scale=document.createElement('button');scale.className='handle';scale.dataset.handle='image-fill-scale';scale.title='等比缩放内部原图';scale.style.cssText='right:-4px;bottom:-4px;cursor:nwse-resize';outline.append(scale);const hint=document.createElement('span');hint.className='hint';hint.textContent='图片内容 · 拖动构图 · Esc返回轮廓';outline.append(hint);frames.append(outline);return;}}

  frames.replaceChildren();drawOutline();if(scope){const r=scopeBounds();if(r)for(const box of [{x:0,y:0,w:innerWidth,h:Math.max(0,r.y)},{x:0,y:Math.max(0,r.y),w:Math.max(0,r.x),h:r.h},{x:r.x+r.w,y:Math.max(0,r.y),w:Math.max(0,innerWidth-r.x-r.w),h:r.h},{x:0,y:r.y+r.h,w:innerWidth,h:Math.max(0,innerHeight-r.y-r.h)}]){const mask=document.createElement('div');mask.style.cssText=`position:fixed;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;background:#1b1b1bf2;pointer-events:none`;frames.append(mask);}}const b=activeAppearance&&selected.length===1?(appearanceInfo()?.editable?appearanceBounds(locate(selected[0]),activeAppearance):null):bounds();if(editing&&b&&selected.length){const box=document.createElement('div');box.className='box';box.style.cssText=`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;if((!activeAppearance||appearanceInfo()?.editable)&&!selected.some(k=>locked(k)||textAddress(k))){for(const [name,x,y]of [['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]]){if(styleRuleEditing&&!['e','s','se'].includes(name))continue;const h=document.createElement('button');h.className='handle';h.dataset.handle=name;h.style.cssText=`left:calc(${x*100}% - 4px);top:calc(${y*100}% - 4px);cursor:${name==='n'||name==='s'?'ns':name==='e'||name==='w'?'ew':name==='ne'||name==='sw'?'nesw':'nwse'}-resize`;box.append(h);}const rot=document.createElement('button');rot.className='rotate';rot.dataset.handle='rotate';if(!styleRuleEditing)box.append(rot);}if(transformStart){const hint=document.createElement('span');hint.className='hint';hint.textContent='自由变换 · Enter 确认 / Esc 取消';box.append(hint);}if(styleDesignSession&&!activeAppearance&&locate(selected[0])?.namespaceURI!=='http://www.w3.org/2000/svg'){const radius=document.createElement('button');radius.className='handle';radius.dataset.handle='css-radius';radius.title='拖动调整CSS圆角';radius.style.cssText='left:calc(100% - 20px);top:12px;border-radius:50%;cursor:nwse-resize';box.append(radius);}frames.append(box);}
  if(maskEditKey&&(!editing||selected.length!==1||selected[0]!==maskEditKey||locked(maskEditKey)||!patches[maskEditKey]?.visualMask?.enabled||activeAppearance||styleRuleEditing||styleDesignSession))maskEditKey=null;
  if(maskEditKey&&tool==='cursor'&&b){
   const el=locate(maskEditKey),mask=patches[maskEditKey].visualMask,position=mask.position||[0,0];
   if(el){const m=elementMatrix(el),w=el.offsetWidth||b.w,h=el.offsetHeight||b.h;
    const corners=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>new DOMPoint(x+position[0],y+position[1]).matrixTransform(m));
    const outline=document.createElementNS('http://www.w3.org/2000/svg','svg');outline.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible';
    const shape=document.createElementNS(outline.namespaceURI,'polygon');shape.setAttribute('points',corners.map(q=>q.x+','+q.y).join(' '));shape.setAttribute('fill','none');shape.setAttribute('stroke','#eee');shape.setAttribute('stroke-dasharray','5 4');shape.setAttribute('stroke-width','1.5');outline.append(shape);frames.append(outline);
    const center=new DOMPoint(w/2+position[0],h/2+position[1]).matrixTransform(m),button=document.createElement('button');button.type='button';button.dataset.handle='visual-mask-move';button.className='handle';button.textContent='蒙版';button.setAttribute('aria-label','移动蒙版位置');button.title='拖动蒙版而非对象；方向键微调，Esc 退出';button.style.cssText=`position:fixed;left:${Math.max(0,Math.min(innerWidth-50/viewScale,center.x-25/viewScale))}px;top:${Math.max(0,Math.min(innerHeight-26/viewScale,center.y-13/viewScale))}px;width:${50/viewScale}px;height:${26/viewScale}px;color:#fff;background:#444;border:1px solid #eee;border-radius:3px;font:${11/viewScale}px system-ui;cursor:move;`;frames.append(button);if(focusedMask===maskEditKey)button.focus({preventScroll:true});
   }
  }
  const movingFrame=editing&&b&&tool==='cursor' &&!activeAppearance&&!styleRuleEditing&&!styleDesignSession&&!transformStart&&selected.length===1?structureSource(selected[0]):null;
  if(movingFrame){
   const grip=document.createElement('button');grip.className='handle';grip.dataset.handle='layout-structure';grip.textContent='≡';grip.title=movingFrame.free?'拖动此手柄加入正常排列（所有屏幕）':'拖入容器，或按方向键调整 HTML 顺序（所有宽度）';grip.setAttribute('aria-label',movingFrame.free?'加入正常排列':'移入区域或调整顺序');if(!movingFrame.free)grip.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowLeft ArrowRight');grip.style.cssText=`position:fixed;left:${Math.max(0,Math.min(innerWidth-24/viewScale,b.x+b.w+6/viewScale))}px;top:${Math.max(0,b.y+8/viewScale)}px;width:${22/viewScale}px;height:${22/viewScale}px;border-radius:${4/viewScale}px;color:#eee;font:${14/viewScale}px system-ui;cursor:grab;`;frames.append(grip);if(structureGripFocus===selected[0]){structureGripFocus=null;grip.focus({preventScroll:true});}
  }
  if(!styleRuleEditing&&tool==='path'&&selected.length===1&&!locked(selected[0])){
   const e=patches[selected[0]]?.element,el=locate(selected[0]);if(e?.kind==='vector'&&!e.shape)e.vector.paths.forEach((path,pi)=>{const m=el?.querySelector(`[data-vector-path="${pi}"]`)?.getScreenCTM();if(!m)return;controlLines(path.commands,m);path.commands.forEach((c,ci)=>{const pairs=c.type==='C'?[0,2,4]:c.type==='Q'?[0,2]:c.type==='A'?[5]:c.type==='Z'?[]:[0];for(const pair of pairs){const p=new DOMPoint(c.values[pair],c.values[pair+1]).matrixTransform(m),point=document.createElement('button');point.className='handle';point.dataset.handle='point';point.dataset.path=pi;point.dataset.command=ci;point.dataset.pair=pair;point.style.cssText=`position:fixed;left:${p.x-4}px;top:${p.y-4}px;border-radius:${pair===pairs.at(-1)?0:50}%;cursor:crosshair`;frames.append(point);}});});
  }
  if(!styleRuleEditing&&editing&&!activeAppearance&&selected.length===1&&!locked(selected[0])){const el=locate(selected[0]);if(rawSVG(el)){const m=el.getScreenCTM();if(m&&tool==='path'){const commands=native.path(el);controlLines(commands||[],m);for(const [ci,c]of (commands||[]).entries()){const pairs=c.type==='C'?[0,2,4]:c.type==='Q'?[0,2]:c.type==='A'?[5]:c.type==='Z'?[]:[0];for(const pair of pairs){const p=new DOMPoint(c.values[pair],c.values[pair+1]).matrixTransform(m),button=document.createElement('button');button.className='handle';button.dataset.handle='native-point';button.dataset.command=ci;button.dataset.pair=pair;button.style.cssText='position:fixed;left:'+(p.x-4)+'px;top:'+(p.y-4)+'px;border-radius:'+(pair===pairs.at(-1)?0:50)+'%;cursor:crosshair';frames.append(button);}}}if(m&&el.localName==='rect'){const b=el.getBBox(),r=parseFloat(getComputedStyle(el).rx)||0,p=new DOMPoint(b.x+Math.min(b.width/2,r+10),b.y+Math.min(b.height/2,r+10)).matrixTransform(m),button=document.createElement('button');button.className='handle';button.dataset.handle='native-corner';button.title='拖动调整圆角';button.style.cssText='position:fixed;left:'+(p.x-4)+'px;top:'+(p.y-4)+'px;border-radius:50%;cursor:ew-resize';frames.append(button);}}}
  if(!styleRuleEditing&&editing&&selected.length===1&&!locked(selected[0])){const el=locate(selected[0]),e=patches[selected[0]]?.element;if(el&&e?.shape&&['rect','rounded','polygon'].includes(e.shape.kind)){const svg=el.querySelector('svg'),m=svg?.getScreenCTM(),w=svg?.viewBox.baseVal.width,h=svg?.viewBox.baseVal.height;if(m&&e.shape.kind==='polygon'){const p=new DOMPoint(w+16,h/2).matrixTransform(m),button=document.createElement('button');button.className='handle';button.dataset.handle='polygon-sides';button.title='上下拖动增减边数';button.style.cssText='position:fixed;left:'+p.x+'px;top:'+p.y+'px;width:12px;height:12px;transform:rotate(45deg);cursor:ns-resize';frames.append(button);}if(m)for(let i=0;i<(e.shape.kind==='polygon'?1:4);i++){const r=Math.min(e.shape.radii[i]||0,w/2,h/2)/2+12,p=new DOMPoint(i===0||i===3?r:w-r,i<2?r:h-r).matrixTransform(m),button=document.createElement('button');button.className='handle';button.dataset.handle='corner';button.dataset.corner=i;button.style.cssText=`position:fixed;left:${p.x-4}px;top:${p.y-4}px;border-radius:50%;background:#c4cfdf;cursor:ew-resize`;button.title='拖动调整角半径；Shift 单独调整；Alt 点击切换角型';frames.append(button);}}}
  if(editing&&tool==='gradient'&&selected.length===1){const el=locate(selected[0]),g=selectedGradient(selected[0]);if(el&&g){const info=gradientBox(el),m=info.matrix,w=info.w,h=info.h;const a=g.type==='linear'?g.start:{x:g.cx,y:g.cy},b=g.type==='linear'?g.end:{x:g.cx+g.radius,y:g.cy};const points=[a,b].map(q=>new DOMPoint(q.x*w,q.y*h).matrixTransform(m));const [p1,p2]=points,dx=p2.x-p1.x,dy=p2.y-p1.y;const line=document.createElement('div');line.dataset.gradientGuide='';line.style.cssText='position:fixed;left:'+p1.x+'px;top:'+p1.y+'px;width:'+Math.hypot(dx,dy)+'px;height:'+2/viewScale+'px;background:white;box-shadow:0 0 0 '+1/viewScale+'px #242424;transform-origin:0 50%;transform:translateY(-50%) rotate('+Math.atan2(dy,dx)+'rad);pointer-events:none';frames.append(line);for(const [index,handle]of ['gradient-start','gradient-end'].entries()){const p=points[index],button=document.createElement('button');button.className='handle';button.dataset.handle=handle;button.title=index?'\u62d6\u52a8\u6e10\u53d8\u7ec8\u70b9':'\u62d6\u52a8\u6e10\u53d8\u8d77\u70b9';button.setAttribute('aria-label',button.title);const hit=24/viewScale;button.style.cssText='position:fixed;left:'+(p.x-hit/2)+'px;top:'+(p.y-hit/2)+'px;width:'+hit+'px;height:'+hit+'px;border:0;border-radius:50%;padding:0;background:transparent;box-shadow:none;cursor:move;display:grid;place-items:center';const marker=document.createElement('span');marker.style.cssText='pointer-events:none;width:'+12/viewScale+'px;height:'+12/viewScale+'px;border:'+2/viewScale+'px solid white;box-sizing:border-box;border-radius:50%;background:'+(index?'#292929':'#e8e8e8')+';box-shadow:0 0 0 '+1/viewScale+'px #292929';button.append(marker);frames.append(button);}}}
  const directFrame=frameToolsVisible();
  if((canvasViewMode==='layout'||layoutOverlay||directFrame)&&editing&&!styleRuleEditing&&!activeAppearance&&selected.length===1&&!locked(selected[0])){
   const el=locate(selected[0]),css=el&&getComputedStyle(el);if(el&&['flex','inline-flex','grid','inline-grid'].includes(css.display)&&css.transform==='none'&&css.scale==='none'&&css.rotate==='none'){
    const children=[...el.children].filter(child=>!child.closest('[data-studio-ui]')&&!['absolute','fixed'].includes(getComputedStyle(child).position)&&child.getBoundingClientRect().width>0).slice(0,80).map(rect);
    // Actual, individual card/track gaps (up to 12 handles) rather than one arbitrary pair.
    for(const [index,pair] of layoutGapHandles(children,{max:canvasViewMode==='layout'||layoutOverlay===true?12:2,tolerance:9/viewScale,expectedGaps:{x:parseFloat(css.columnGap)||0,y:parseFloat(css.rowGap)||0},gapTolerance:Math.max(2,3/viewScale)}).entries()){layoutControlCenters.push({x:pair.x,y:pair.y});const button=document.createElement('button'),property=pair.axis==='x'?'column-gap':'row-gap';button.dataset.handle='layout-gap';button.dataset.layoutProperty=property;button.dataset.layoutIndex=String(index);button.addEventListener('keydown',layoutHandleKeydown);button.title='拖动调整'+(pair.axis==='x'?'横向':'纵向')+'间距；方向键微调 1px、Shift 10px、Alt 0.1px；Esc 取消拖动；以 px 覆盖当前对象 CSS';button.setAttribute('aria-label',button.title);button.textContent=(Math.round((parseFloat(css.getPropertyValue(property))||0)*100)/100)+' px';button.style.cssText='position:fixed;left:'+pair.x+'px;top:'+pair.y+'px;transform:translate(-50%,-50%);pointer-events:auto;background:#363636;color:#f1f1f1;border:1px solid #b3b3b3;border-radius:3px;padding:'+3/viewScale+'px '+5/viewScale+'px;font:'+11/viewScale+'px system-ui;white-space:nowrap;cursor:'+(pair.axis==='x'?'ew':'ns')+'-resize';frames.append(button);}
   }
  }

  if(directFrame&&b&&!localLayout&&!gesture&&!creationRegionTool&&!creationHandle){
   const key=selected[0],el=locate(key);
   if(!patches[key]?.componentRef&&creationContainer(key)&&!Array.from(el.children).some(child=>patches[selector(child)]?.design?.framePartition)){
    // On-canvas choices share the guarded structural edit: undo, project save and CSS remain unchanged.
    const choices=document.createElement('div');
    choices.dataset.frameSplitOptions='';
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label','\u5bb9\u5668\u5206\u533a\u65b9\u5f0f');
    const x=Math.max(100/viewScale,Math.min(innerWidth-100/viewScale,b.x+b.w/2));
    const y=b.y>35/viewScale?b.y-16/viewScale:b.y+18/viewScale;
    choices.style.cssText='position:fixed;left:'+x+'px;top:'+y+'px;transform:translate(-50%,-50%);display:flex;align-items:center;gap:'+4/viewScale+'px;pointer-events:none;white-space:nowrap';
    for(const [axis,label,title] of [
     ['columns','\u5de6\u53f3\u5206\u680f','\u5206\u6210\u5de6\u53f3\u4e24\u680f\uff0c\u4fdd\u7559\u73b0\u6709\u5185\u5bb9'],
     ['stack','\u4e0a\u4e0b\u5206\u533a','\u5206\u6210\u4e0a\u4e0b\u4e24\u533a\uff0c\u4fdd\u7559\u73b0\u6709\u5185\u5bb9']
    ]){
     const button=document.createElement('button');
     button.type='button';
     button.dataset.frameSplitCanvas='';
     button.dataset.frameSplitAxis=axis;
     button.textContent=label;
     button.title=title;
     button.style.cssText='pointer-events:auto;border:1px solid #777;border-radius:'+4/viewScale+'px;padding:'+4/viewScale+'px '+7/viewScale+'px;background:#303030;color:#f0f0f0;font:'+12/viewScale+'px system-ui;cursor:pointer';
     button.addEventListener('pointerenter',()=>guidedStructure('guided-split',{key,axis,preview:true}));
     button.addEventListener('pointerleave',()=>{if(dropLayer.querySelector('[data-frame-preview]'))drawLayoutDrop(null);});
     button.addEventListener('focus',()=>guidedStructure('guided-split',{key,axis,preview:true}));
     button.addEventListener('blur',()=>{if(dropLayer.querySelector('[data-frame-preview]'))drawLayoutDrop(null);});
     button.addEventListener('click',()=>{drawLayoutDrop(null);guidedStructure('guided-split',{key,axis});});
     choices.append(button);
    }
    frames.append(choices);
   }
  }
  // Direct grid track editing uses the same safe CSS parser for both axes.
  if((canvasViewMode==='layout'||layoutOverlay||directFrame)&&editing&&!styleRuleEditing&&!activeAppearance&&selected.length===1&&!locked(selected[0])){
   const key=selected[0],el=locate(key),css=el&&getComputedStyle(el);
   if(el&&['grid','inline-grid'].includes(css.display)&&css.transform==='none'&&css.scale==='none'&&css.rotate==='none'){
    const r=rect(el),x=r.x+(parseFloat(css.borderLeftWidth)||0)+(parseFloat(css.paddingLeft)||0),
     y=r.y+(parseFloat(css.borderTopWidth)||0)+(parseFloat(css.paddingTop)||0),
     w=Math.max(0,r.w-(parseFloat(css.borderLeftWidth)||0)-(parseFloat(css.borderRightWidth)||0)-(parseFloat(css.paddingLeft)||0)-(parseFloat(css.paddingRight)||0)),
     h=Math.max(0,r.h-(parseFloat(css.borderTopWidth)||0)-(parseFloat(css.borderBottomWidth)||0)-(parseFloat(css.paddingTop)||0)-(parseFloat(css.paddingBottom)||0));
    for(const axis of ['column','row']){
     const property=axis==='column'?'grid-template-columns':'grid-template-rows',computed=axis==='column'?css.gridTemplateColumns:css.gridTemplateRows;
     const source=patches[key]?.css?.[property]||computed,info=gridTracks.describe(source,computed);
     const gap=parseFloat(axis==='column'?css.columnGap:css.rowGap)||0;
     if(!info.editable||w<50||h<40)continue;
     let previous=0;
     for(let i=0;i<info.widths.length-1;i++){
      previous+=info.widths[i];if(!info.safePairs[i])continue;
      const position=previous+(i+.5)*gap;
      const horizontal=axis==='row',at=horizontal?y+position:x+position;
      const line=document.createElement('div');line.dataset.gridTrackGuide=axis;
      line.style.cssText=horizontal?
       `position:fixed;left:${x}px;top:${at}px;width:${w}px;border-top:${1/viewScale}px dashed #758993;pointer-events:none`:
       `position:fixed;left:${at}px;top:${y}px;height:${h}px;border-left:${1/viewScale}px dashed #758993;pointer-events:none`;
      frames.append(line);
      const handle=document.createElement('button');handle.dataset.handle='layout-grid-track';handle.dataset.gridAxis=axis;handle.dataset.gridBoundary=String(i);handle.dataset.layoutIndex=String(i);handle.dataset.layoutProperty=property;handle.addEventListener('keydown',layoutHandleKeydown);
      handle.textContent=horizontal?'↕':'↔';handle.title=`拖动调整第 ${i+1} / ${i+2} ${horizontal?'行':'列'} · 保留可兼容的 fr/px 单位 · 仅当前对象覆盖 · Esc 取消`;
      handle.setAttribute('aria-label',handle.title);
      // Keep the track-resize grip on the container edge, away from the gap handle.
      const start=horizontal?x:y,end=start+(horizontal?w:h),limit=horizontal?innerWidth:innerHeight;
      const candidates=[start-38/viewScale,start+26/viewScale,end+38/viewScale,end-26/viewScale,start+58/viewScale,end-58/viewScale];
      const points=candidates.map(edge=>({edge,x:horizontal?edge:at,y:horizontal?at:edge}));
      const visible=points.filter(point=>point.edge>=14/viewScale&&point.edge<=limit-14/viewScale);
      const separated=point=>layoutControlCenters.every(center=>Math.abs(center.x-point.x)>=49/viewScale||Math.abs(center.y-point.y)>=25/viewScale);
      const gripPosition=visible.find(separated)||visible[0]||points[1];
      const {edge}=gripPosition;layoutControlCenters.push(gripPosition);
      handle.style.cssText=`position:fixed;left:${horizontal?edge:at}px;top:${horizontal?at:edge}px;transform:translate(-50%,-50%);pointer-events:auto;background:#343434;color:#eeeeee;border:1px solid #aaaaaa;border-radius:${3/viewScale}px;padding:${2/viewScale}px ${6/viewScale}px;font:${12/viewScale}px system-ui;cursor:${horizontal?'ns':'ew'}-resize;box-shadow:0 1px 3px #0008`;
      frames.append(handle);
     }
    }
   }
  }
  // Overlay the actual computed padding box (rather than an invented preview).
  // Each side is draggable and commits as part of the canvas gesture undo step.
  if((canvasViewMode==='layout'||layoutOverlay===true)&&editing&&!styleRuleEditing&&!activeAppearance&&selected.length===1&&!locked(selected[0])){
   const el=locate(selected[0]);
   if(el&&el.namespaceURI!=='http://www.w3.org/2000/svg'&&getComputedStyle(el).transform==='none'&&getComputedStyle(el).scale==='none'&&getComputedStyle(el).rotate==='none'){
    const css=getComputedStyle(el),r=rect(el),padding={top:parseFloat(css.paddingTop)||0,right:parseFloat(css.paddingRight)||0,bottom:parseFloat(css.paddingBottom)||0,left:parseFloat(css.paddingLeft)||0};
    if(r.w>44&&r.h>36){
     const border={top:parseFloat(css.borderTopWidth)||0,right:parseFloat(css.borderRightWidth)||0,bottom:parseFloat(css.borderBottomWidth)||0,left:parseFloat(css.borderLeftWidth)||0};
     const box={x:r.x+border.left+padding.left,y:r.y+border.top+padding.top,w:Math.max(0,r.w-border.left-border.right-padding.left-padding.right),h:Math.max(0,r.h-border.top-border.bottom-padding.top-padding.bottom)};
     const outline=document.createElement('div');outline.dataset.layoutPaddingOutline='true';outline.title='内边距内容边界';outline.style.cssText=`position:fixed;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;box-sizing:border-box;border:1px dashed #bcbcbc;box-shadow:0 0 0 1px #10101066;pointer-events:none`;frames.append(outline);
     if(r.w>144&&r.h>88)for(const side of ['top','right','bottom','left']){
      const b=document.createElement('button'),vertical=side==='left'||side==='right',property='padding-'+side;
      const x=side==='left'?box.x:side==='right'?box.x+box.w:box.x+box.w/2,y=side==='top'?box.y:side==='bottom'?box.y+box.h:box.y+box.h/2;
      b.dataset.handle='layout-padding';b.dataset.layoutProperty=property;b.dataset.layoutIndex=side;b.addEventListener('keydown',layoutHandleKeydown);b.title='拖动调整'+({top:'上',right:'右',bottom:'下',left:'左'}[side])+'内边距 · 方向键微调 1px、Shift 10px、Alt 0.1px · Esc 取消拖动 · 生成 px 局部覆盖';b.setAttribute('aria-label',b.title);
      b.textContent=Math.round(padding[side])+' px';b.style.cssText=`position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,-50%);pointer-events:auto;background:#343434;color:#f2f2f2;border:1px solid #bcbcbc;border-radius:3px;padding:${2/viewScale}px ${4/viewScale}px;font:${10/viewScale}px system-ui;white-space:nowrap;cursor:${vertical?'ew':'ns'}-resize;opacity:.94`;frames.append(b);
     }
    }
   }
  }
  if(precision.grid&&editing){const grid=document.createElement('div'),step=precision.gridSize,major=step*precision.subdivisions;grid.dataset.precisionGrid='true';grid.style.cssText=`position:fixed;inset:0;pointer-events:none;background-image:linear-gradient(#8293ad32 1px,transparent 1px),linear-gradient(90deg,#8293ad32 1px,transparent 1px),linear-gradient(#8293ad16 1px,transparent 1px),linear-gradient(90deg,#8293ad16 1px,transparent 1px);background-size:${major}px ${major}px,${major}px ${major}px,${step}px ${step}px,${step}px ${step}px;background-position:${-scrollX}px ${-scrollY}px`;frames.prepend(grid);}
  if(creationRegionTool){const hint=document.createElement('div');hint.dataset.creationCanvasHint='';hint.textContent=creationQuick?'拖动画框 · Alt 自由摆放':'拖动画出'+creationRegionRole;hint.style.cssText='position:fixed;left:12px;top:12px;padding:6px 9px;border:1px solid #9d9d9d;background:#292929;color:#fff;font:12px system-ui;pointer-events:none';frames.append(hint);}
  const guideTracks=creationHandle==='layout-grid-track'?[...frames.querySelectorAll('[data-handle="layout-grid-track"]')]:[];
  const guidedAxis=guideTracks.some(handle=>handle.dataset.gridAxis==='column')?'column':'row';
  if(creationHandle)for(const handle of frames.querySelectorAll('[data-handle="'+creationHandle+'"]')){
   if(creationHandle==='layout-grid-track'&&handle.dataset.gridAxis!==guidedAxis)continue;
   handle.dataset.creationHandle='true';handle.style.outline='2px solid #fafafa';handle.style.outlineOffset='3px';frames.append(handle);
  }
  if(editing)for(const guide of [...(precision.guides||[]).map(g=>({...g,kind:'manual',position:g.position-(g.axis==='x'?scrollX:scrollY)})),...snapLines]){const line=document.createElement(guide.kind==='manual'?'button':'div');line.dataset.precisionGuide=guide.kind;const vertical=guide.axis==='x',stroke=1/viewScale;line.style.cssText=`position:fixed;${vertical?'left:'+guide.position+'px;top:0;width:'+stroke+'px;height:100%':'top:'+guide.position+'px;left:0;height:'+stroke+'px;width:100%'};padding:0;border:0;background:${guide.kind==='manual'?'#54cddd':'#ee8cda'};pointer-events:${guide.kind==='manual'?'auto':'none'};cursor:${vertical?'ew':'ns'}-resize;box-shadow:0 0 0 ${guide.kind==='manual'?2/viewScale:0}px #54cddd24`;if(guide.id){const hit=8/viewScale;line.style.background='transparent';line.style.boxShadow='none';if(vertical){line.style.left=(guide.position-hit/2)+'px';line.style.width=hit+'px';}else{line.style.top=(guide.position-hit/2)+'px';line.style.height=hit+'px';}const strokeLine=document.createElement('span');strokeLine.style.cssText=vertical?'position:absolute;left:50%;top:0;height:100%;width:'+stroke+'px;background:#54cddd':'position:absolute;top:50%;left:0;width:100%;height:'+stroke+'px;background:#54cddd';strokeLine.style.pointerEvents='none';line.append(strokeLine);line.dataset.guideId=guide.id;line.title='拖动参考线；双击删除';line.ondblclick=e=>{e.stopImmediatePropagation();send('source-guide',{id:guide.id,remove:true});};}frames.append(line);}
  if(distanceHint){const label=document.createElement('div');label.dataset.moveDistance='true';label.textContent=distanceHint.text;label.style.cssText=`position:fixed;left:${distanceHint.x+12/viewScale}px;top:${distanceHint.y-24/viewScale}px;font:${11/viewScale}px 'Segoe UI';background:#252525;color:#eee;padding:${3/viewScale}px;pointer-events:none;white-space:nowrap`;frames.append(label);}
  if(extra&&gesture?.kind==='draw'&&gesture.tool==='polygon'){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';const polygon=document.createElementNS(svg.namespaceURI,'polygon');polygon.setAttribute('points',Array.from({length:polygonSides},(_,i)=>{const a=-Math.PI/2+i*Math.PI*2/polygonSides;return (extra.x+extra.w/2+Math.cos(a)*extra.w/2)+','+(extra.y+extra.h/2+Math.sin(a)*extra.h/2);}).join(' '));polygon.setAttribute('fill','#9cb9ff22');polygon.setAttribute('stroke','#a4b4d1');svg.append(polygon);frames.append(svg);}
  if(extra&&gesture?.tool==='layout-region'&&creationQuick&&gesture.placement){
   const {x,y,w,h}=gesture.placement,box=document.createElement('div');
   box.className='marquee';box.dataset.framePlacement=gesture.free?'free':'flow';
   box.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;background:#a4b9d530;border:${1.5/viewScale}px solid #648cb4;`;
   frames.append(box);
   const label=document.createElement('span');
   label.textContent=gesture.free?'自由摆放':'跟随排版 · 松手放在这里';
   label.style.cssText=`position:absolute;left:0;top:0;max-width:100%;padding:${3/viewScale}px ${5/viewScale}px;background:#323232;color:#fff;font:${11/viewScale}px system-ui;white-space:nowrap;pointer-events:none;`;
   box.append(label);
  }else if(extra){const box=document.createElement('div');box.className='marquee';box.style.cssText=`left:${extra.x}px;top:${extra.y}px;width:${extra.w}px;height:${extra.h}px`;frames.append(box);}
  if(pen.length){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.style.cssText='position:fixed;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none';const path=document.createElementNS(svg.namespaceURI,'path');let d=`M${pen[0].x-scrollX} ${pen[0].y-scrollY}`;for(let i=1;i<pen.length;i++){const a=pen[i-1],b=pen[i];d+=` C${a.out.x-scrollX} ${a.out.y-scrollY} ${b.in.x-scrollX} ${b.in.y-scrollY} ${b.x-scrollX} ${b.y-scrollY}`;}path.setAttribute('d',d);path.setAttribute('fill','none');path.setAttribute('stroke','#b5c5e0');svg.append(path);for(const p of pen){const dot=document.createElementNS(svg.namespaceURI,'circle');dot.setAttribute('cx',p.x-scrollX);dot.setAttribute('cy',p.y-scrollY);dot.setAttribute('r','3');dot.setAttribute('fill','#b5c5e0');svg.append(dot);}frames.append(svg);}
 }
 const hasTextStructure=el=>el.childNodes.length>1&&[...el.childNodes].some(node=>node.nodeType===3&&node.nodeValue.trim());
 function elementLayerName(el,key){
  const named=patches[key]?.design?.name||el.dataset.studioOriginalId||el.id;
  if(named)return named;
  if(el.dataset.studioPseudo==='before')return '前置外观';
  if(el.dataset.studioPseudo==='after')return '后置外观';
  const description=el.getAttribute('aria-label')||el.getAttribute('alt');
  if(description?.trim())return description.trim().slice(0,70);
  if(!el.childElementCount&&/^(?:span|p|a|label|button|h[1-6])$/.test(el.localName)){
   const text=(el.textContent||'').trim().replace(/\s+/g,' ');
   if(text)return text.slice(0,70);
  }
  const classes=[...el.classList].slice(0,2);
  return classes.length?classes.map(item=>'.'+item).join(' '):({div:'容器',section:'分区',p:'段落',span:'文字',img:'图片',svg:'矢量'}[el.localName]||el.localName);
 }
 function selectionPath(el){const path=[],scopeRoots=scopeElements();for(let node=el;node&&node!==document.body&&path.length<12;node=node.parentElement){if(!node.matches(tags))continue;const key=selector(node);path.unshift({key,name:elementLayerName(node,key),smart:smart(node)});if(scopeRoots.includes(node))break;}return path;}
 function readAppearance(el){return ['before','after'].flatMap(part=>{const css=getComputedStyle(el,'::'+part);if(css.content==='none'||css.content==='normal')return [];return [{part,geometry:(()=>{const g=native.appearance(el,part,elementMatrix);return {position:g.position,translate:g.translate,rotation:g.rotation,editable:g.editable};})(),name:patches[selector(el)]?.appearance?.[part]?.name||'::'+part,content:css.content,css:Object.fromEntries('opacity left top right bottom width height border-radius border-width border-style border-color border-top-left-radius border-top-right-radius border-bottom-right-radius border-bottom-left-radius filter box-shadow background-color background-image background-size background-position background-repeat background-origin background-clip background-attachment background-blend-mode color font-family font-size font-weight line-height letter-spacing text-align text-decoration display position padding margin gap flex-direction justify-content align-items grid-template-columns overflow min-width max-width min-height max-height aspect-ratio transform-origin transform translate rotate scale mix-blend-mode'.split(' ').map(k=>[k,css.getPropertyValue(k)])),hidden:css.display==='none'}];});}
 let bindingSignature='';
 function bindingReport(force=false){const issues=[];for(const [key,p]of Object.entries(patches)){if(p.element?.kind==='group')continue;const t=textAddress(key);try{const count=document.querySelectorAll(t?t.owner:key).length;const element=locate(key);if(element&&p.binding&&(p.binding.tag!==(t?'#text':element.localName)||p.binding.namespace!==element.namespaceURI))issues.push({key,reason:'目标结构已改变'});if(p.element?.parent&&!locate(p.element.parent))issues.push({key,reason:'父容器不存在'});if(count!==1||t&&!textNode(key))issues.push({key,reason:count>1?'匹配多个对象':'目标不存在'});}catch{issues.push({key,reason:'地址无效'});}}const signature=JSON.stringify(issues);if(force||signature!==bindingSignature){bindingSignature=signature;send('source-bindings',{issues});}return issues;}
 function inspectStyles(key,part=null,requested=null){
  part=['before','after'].includes(part)?part:null;
  const el=locate(key),rules=[],unreadable=[];
  if(!el){send('source-styles',{selector:key,part,rules,unreadable});return;}
  const ancestors=[];
  for(let node=el;node&&ancestors.length<16;node=node.parentElement)ancestors.push(node);
  let truncated=!!ancestors.at(-1)?.parentElement;
  const properties=style=>Object.fromEntries([...style].map(name=>[name,style.getPropertyValue(name)+(style.getPropertyPriority(name)?' !important':'')]));
  function collect(selectorText,style,source,context,id){
   if(!style?.length)return;
   const branches=styleSelectorInfo(selectorText).branches;
   for(const [index,node] of ancestors.entries()){
    const matching=branches.filter(branch=>{
     if(branch.part!==(index===0?part:null)&&!(index===0&&part&&!branch.part))return false;
     try{return node.matches(branch.query);}catch{return false;}
    });
    for(const pseudo of index===0&&part?[part,null]:[null]){
     const matchedSelectors=matching.filter(branch=>branch.part===pseudo).map(branch=>branch.query);
     if(!matchedSelectors.length)continue;
     if(rules.length>=150){truncated=true;return;}
     const depth=index+(part&&!pseudo?1:0);
     rules.push({selector:selectorText,source,depth,inherited:depth>0,matchedSelectors,properties:properties(style),id,...context});
    }
   }
  }
  function visit(sheet,source,context={conditions:[],layered:false,uncertain:false},parentSelector=null){
   if(sheet.disabled)return;
   const media=sheet.media?.mediaText;
   if(media&&!matchMedia(media).matches)return;
   const inherited=media?{...context,conditions:[...new Set([...context.conditions,media])]}:context;
   let children;try{children=sheet.cssRules;}catch{unreadable.push(source);return;}
   for(const rule of children||[]){
    if(rules.length>=150){truncated=true;return;}
    const type=rule.constructor.name;
    if(type==='CSSMediaRule'&&!matchMedia(rule.conditionText).matches)continue;
    if(type==='CSSSupportsRule'&&!CSS.supports(rule.conditionText))continue;
    const condition=rule.conditionText||rule.media?.mediaText;
    const next={conditions:condition?[...inherited.conditions,condition]:inherited.conditions,
     layered:inherited.layered||type==='CSSLayerBlockRule'||typeof rule.layerName==='string',
     uncertain:inherited.uncertain||['CSSContainerRule','CSSScopeRule','CSSStartingStyleRule','CSSNestedDeclarations'].includes(type)};
    if(rule.styleSheet){
     if(rule.media?.mediaText&&!matchMedia(rule.media.mediaText).matches||rule.supportsText&&!CSS.supports(rule.supportsText))continue;
     visit(rule.styleSheet,rule.styleSheet.href||rule.href||source,next,parentSelector);continue;
    }
    if(!rule.selectorText){if(rule.cssRules)visit(rule,source,next,parentSelector);continue;}
    const effective=parentSelector?(rule.selectorText.includes('&')?rule.selectorText.replace(/&/g,':is('+parentSelector+')'):':is('+parentSelector+') '+rule.selectorText):rule.selectorText;
    collect(effective,rule.style,source,next,styleCanvas.ruleId(rule));
    if(rule.cssRules?.length)visit(rule,source,next,effective);
   }
  }
  for(const sheet of [...document.styleSheets,...document.adoptedStyleSheets]){
   const marker=sheet.ownerNode;
   if(marker?.closest('[data-studio-ui]'))continue;
   // Generated pseudo rules are real instance overrides, not source CSS.
   if(marker?.dataset.studioAppearance!==undefined){
    visit(sheet,'Webcraft 局部外观',{conditions:[],layered:false,uncertain:false,kind:'override',inline:false});
    continue;
   }
   visit(sheet,sheet.href||'内联样式');
  }
  for(const [index,node] of ancestors.entries()){
   if(!node.style?.length)continue;
   const depth=index+(part?1:0),values=properties(node.style),patch=patches[selector(node)]||{};
   const local={},authored={},probe=document.createElement('i').style;
   for(const [property,value] of Object.entries(patch.css||{}))probe.setProperty(property,value);
   for(const [property,value] of Object.entries(values)){
    const target=probe.getPropertyValue(property)?local:authored;
    target[property]=value;
   }
   if(Object.keys(authored).length)rules.push({selector:'style 属性',source:'元素内联样式',depth,inherited:depth>0,kind:'inline',conditions:[],properties:authored});
   if(Object.keys(local).length)rules.push({selector:'当前对象覆盖',source:'Webcraft 局部覆盖',depth,inherited:depth>0,kind:'override',conditions:[],properties:local});
  }
  const names=[...new Set([...rules.flatMap(rule=>Object.keys(rule.properties)),'display','position','width','height','color','background-color','background-image','opacity','fill','stroke'])].slice(0,300);
  if(typeof requested==='string'&&requested.length<200&&/^(?:--[-_\p{L}\p{N}]+|-?[a-z][a-z-]*)$/u.test(requested))names.push(requested);
  const variables=rules.flatMap(rule=>Object.values(rule.properties)).flatMap(value=>[...value.matchAll(/\bvar\(\s*(--[-\w\p{L}]+)/gu)].map(match=>match[1]));
  const css=getComputedStyle(el,part?'::'+part:null);
  const animated=[...new Set(el.getAnimations().flatMap(animation=>animation.effect?.getKeyframes?.().flatMap(frame=>Object.keys(frame))||[]))]
   .map(name=>name.replace(/[A-Z]/g,value=>'-'+value.toLowerCase()));
  send('source-styles',{selector:key,part,documentURL:location.href,rules,computed:Object.fromEntries([...new Set([...names,...variables.slice(0,150)])].map(name=>[name,css.getPropertyValue(name)])),unreadable:[...new Set(unreadable)],truncated,animated});
 }
 function announce(reveal=false,selectionTicket){if(imageContentKey&&!patches[imageContentKey]?.element?.imageFill)imageContentKey=null;
  draw();styleCanvas.selection(selected);bindingReport();send('source-selection',{selected,pathAnchor:anchorInfo(),imageEditing:!!imageContentKey&&imageContentKey===selected[0],selectionOpacity:selected.length>1?(()=>{const values=roots().map(item=>getComputedStyle(item.el).opacity);return values.length&&values.every(value=>value===values[0])?values[0]:null;})():null,appearanceTarget:activeAppearance,appearanceRotation:appearanceInfo()?.rotation||0,scope,scopeSmart:!!patches[scope]?.design?.smart,bounds:activeAppearance?appearanceInfo()?.rect:bounds(),tool,resizeMode:transformStart?'content':resizeMode,transforming:!!transformStart,locked:selected.some(locked),scroll:{x:scrollX,y:scrollY}});
  if(selected.length===1){const key=selected[0],el=locate(key);if(el){const css=getComputedStyle(el),node=textNode(key),b=targetRect(key,el);send('source-select',{selector:key,reveal,selectionTicket,embeddedVisualStates:node?null:apply.getEmbeddedVisualStates(el)||null,nodeType:node?3:1,nativeId:node?null:el.dataset.studioNode||null,runtimeOnly:node?Number.isNaN(textAddress(key)?.index):false,owner:textAddress(key)?.owner,namespace:el.namespaceURI,svgGradient:el.namespaceURI==='http://www.w3.org/2000/svg'?native.svgGradient(el):null,svgStrokeGradient:el.namespaceURI==='http://www.w3.org/2000/svg'?native.svgGradient(el,'stroke'):null,svgComputed:el.namespaceURI==='http://www.w3.org/2000/svg'?Object.fromEntries('x y cx cy r rx ry width height fill fill-opacity stroke stroke-width stroke-opacity stop-color stop-opacity opacity d'.split(' ').map(k=>[k,css.getPropertyValue(k)])):null,attributes:Object.fromEntries([...el.attributes].filter(a=>!a.name.startsWith('data-studio-')).map(a=>[a.name,a.value])),appearance:node?[]:readAppearance(el),flexItemAxis:!node&&el.parentElement&&['static','relative'].includes(css.position)&&isAutoLayout(getComputedStyle(el.parentElement).display)&&getComputedStyle(el.parentElement).display.includes('flex')?(getComputedStyle(el.parentElement).flexDirection.startsWith('row')?'width':'height'):null,layoutChildren:node?[]:[...el.children].filter(child=>!child.matches('script,style,link,meta,[data-studio-ui]')).slice(0,80).map(child=>{const childCSS=getComputedStyle(child),childKey=selector(child);return {key:childKey,framePartition:patches[childKey]?.design?.framePartition===true,name:elementLayerName(child,childKey),order:Number(childCSS.order)||0,locked:locked(childKey),outOfFlow:['absolute','fixed'].includes(childCSS.position),explicitGridPlacement:[childCSS.gridColumnStart,childCSS.gridRowStart,childCSS.gridColumnEnd,childCSS.gridRowEnd].some(v=>v&&!['auto','auto / auto'].includes(v))};}),layoutChildCount:node?0:[...el.children].filter(child=>!child.matches('script,style,link,meta,[data-studio-ui]')).length,canEnter:!node&&(!!patches[key]?.design?.smart||!!el.querySelector(tags)||hasTextStructure(el)),ancestors:selectionPath(el),name:node?(patches[key]?.design?.name||'#text ['+textAddress(key).index+']'):elementLayerName(el,key),tag:node?'#text':el.localName,text:node?node.nodeValue:['img','image','input','video','canvas','iframe'].includes(el.localName)||el.children.length||hasTextStructure(el)?null:el.textContent,src:el.getAttribute('src')||el.getAttribute('href')||'',color:css.color,background:css.backgroundColor,fontFamily:css.fontFamily,fontSize:parseFloat(css.fontSize),opacity:Number(css.opacity),css:Object.fromEntries(['opacity','background-color',"background-size","background-position","background-repeat","background-origin","background-clip","background-attachment","background-blend-mode",'color','font-family','font-size','font-weight','line-height','letter-spacing','text-align','text-decoration','display','position','padding','margin','gap','column-gap','row-gap','box-sizing','flex-wrap','flex-direction','justify-content','justify-items','align-items','align-content','grid-template-columns','grid-template-rows','min-height','max-height','padding-top','padding-right','padding-bottom','padding-left','overflow','width','height','min-width','max-width','flex-grow','flex-basis','border-width','border-style','border-color','border-radius','border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius','box-shadow','filter','mix-blend-mode','transform-origin'].map(k=>[k,css.getPropertyValue(k)])),backgroundImage:css.backgroundImage,locked:locked(key),rect:b,design:patches[key]?.design||{}});}}
 }
 function styleBase(){const el=selected.length===1?locate(selected[0]):null;if(!el)return {};const css=getComputedStyle(el,activeAppearance?'::'+activeAppearance:null);return Object.fromEntries('width height translate rotate scale border-radius'.split(' ').map(k=>[k,css.getPropertyValue(k)]));}
 function stylePreview(){if(styleDesignSession&&gesture)send('source-style-preview',{patches:copy(patches),styleBefore:copy(gesture.before),styleBase:styleDesignBase});}
 function emit(before,creation=null){apply();announce();tree();if(!transformStart&&!adjustStart&&JSON.stringify(before)!==JSON.stringify(patches))send('source-change',{patches:copy(patches),...(creation?{creation}:{}),...(styleDesignSession?{styleBefore:copy(before),styleBase:styleDesignBase}:{}),editContext:editContext||{width:innerWidth}});}
 function restore(value){snapLines=[];distanceHint=null;for(const k of Object.keys(patches))delete patches[k];Object.assign(patches,copy(value));apply();if(styleDesignSession)apply.resetGeometryBase?.(selected);announce();scheduleTree();}
 const design=key=>(patches[key]??={}).design??={};
 function localDelta(el,dx,dy){if(el.namespaceURI==='http://www.w3.org/2000/svg'&&el.ownerSVGElement&&el.parentElement.getScreenCTM){try{const m=el.parentElement.getScreenCTM().inverse();return {x:m.a*dx+m.c*dy,y:m.b*dx+m.d*dy};}catch{}}let matrix=new DOMMatrix();for(let p=el.parentElement;p&&p!==document.documentElement;p=p.parentElement){const css=getComputedStyle(p),m=new DOMMatrix(css.transform==='none'?undefined:css.transform),s=css.scale==='none'?[1,1]:css.scale.split(' ').map(Number),r=css.rotate==='none'?0:parseFloat(css.rotate);matrix=new DOMMatrix().rotate(r).scale(s[0]||1,s[1]||s[0]||1).multiply(m).multiply(matrix);}try{const i=matrix.inverse();return {x:i.a*dx+i.c*dy,y:i.b*dx+i.d*dy};}catch{return {x:dx,y:dy};}}
 function translate(el,key,dx,dy,start){const d=localDelta(el,dx,dy),p=design(key);p.x=(start?.x||0)+d.x;p.y=(start?.y||0)+d.y;}
 function thumbnail(el){const css=getComputedStyle(el),signature=patches[selector(el)]?.element?.svg||el.currentSrc||css.backgroundColor+css.color+(el.textContent||el.localName).trim().slice(0,5),cached=thumbnailCache.get(el);if(cached?.signature===signature)return cached.value;const value=baseThumbnail(el);thumbnailCache.set(el,{signature,value});return value;}
 function baseThumbnail(el){const css=getComputedStyle(el),e=patches[selector(el)]?.element;if(el.localName==='img')return el.currentSrc||el.src;if(e?.svg&&e.svg.length<50000)return 'data:image/svg+xml,'+encodeURIComponent(e.svg);const escape=t=>t.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" rx="2" fill="'+escape(css.backgroundColor==='rgba(0, 0, 0, 0)'?'#3a3a3a':css.backgroundColor)+'"/><text x="3" y="20" font-size="10" fill="'+escape(css.color)+'">'+escape((el.textContent||el.localName).trim().slice(0,5))+'</text></svg>');}
 function tree(){
  const nodes=[],map=new Map();for(const el of document.body.querySelectorAll(tags)){
   if(nodes.length>=10000)break;const added=el.closest('[data-studio-added]'),atomic=added&&(smart(added)||!['snapshot','clone'].includes(patches[selector(added)]?.element?.kind));if(el.closest('[data-studio-ui],[data-studio-paint]')||!rawStructure&&atomic&&added!==el&&(!scope||!inScope(el)))continue;
   if(['script','style'].includes(el.localName))continue;const key=selector(el),css=getComputedStyle(el),d=patches[key]?.design||{};if(d.deleted||!inScope(el))continue;if(!rawStructure&&outerSmart(el)&&outerSmart(el)!==el)continue;let parent=el.parentElement,deleted=false;for(let p=parent;p&&p!==document.body;p=p.parentElement)if(patches[selector(p)]?.design?.deleted){deleted=true;break;}if(deleted)continue;while(parent&&parent!==document.body&&!map.has(parent))parent=parent.parentElement;
   const row={key,domParentKey:el.parentElement===document.body?'body':selector(el.parentElement),parent:groupParent(key)||map.get(parent)||null,cssOrder:Number(css.order)||0,explicitGridPlacement:[css.gridColumnStart,css.gridRowStart,css.gridColumnEnd,css.gridRowEnd].some(v=>v&&v!=='auto'),name:elementLayerName(el,key),textContentLayer:!el.childElementCount&&el.localName==='span'&&!!el.textContent?.trim(),tag:el.localName,smart:scope!==key&&smart(el),position:css.position,transform:css.transform,translate:css.translate,rotate:css.rotate,scale:css.scale,container:el.children.length>0||hasTextStructure(el)||!!d.smart,hidden:d.hidden||css.display==='none',locked:locked(key),added:!!patches[key]?.element,label:d.label||null,thumbnail:thumbnail(el),rect:rect(el)};nodes.push(row);map.set(el,key);
  }
  for(const el of [document.body,...document.body.querySelectorAll(tags)]){if(nodes.length>=10000)break;if(el!==document.body&&!map.has(el)||!inScope(el)||!rawStructure&&smart(el)&&scope!==selector(el))continue;if(el!==document.body&&!el.children.length&&!hasTextStructure(el)&&scope!==selector(el))continue;[...el.childNodes].forEach((node,index)=>{if(node.nodeType!==3||!node.nodeValue.trim()||nodes.length>=10000)return;const key=textKey(el,index),d=patches[key]?.design||{};if(d.deleted)return;nodes.push({key,parent:map.get(el)||null,name:d.name||'#text ['+index+']',tag:'#text',nodeType:3,container:false,smart:false,hidden:!!d.hidden,locked:locked(key),rect:targetRect(key,el)});});}
  for(const [key,p]of Object.entries(patches))if(p.element?.kind==='group'&&(!scope||members(key).some(k=>inScope(locate(k)))))nodes.push({key,parent:groupParent(key)||null,name:p.design?.name||'组',smart:!!p.design?.smart,tag:'group',hidden:!!p.design?.hidden,locked:locked(key),rect:bounds([key])});
  const order=new Map(nodes.map((n,i)=>{if(n.domParentKey)n.domIndex=i;return [n.key,i];}));nodes.sort((a,b)=>a.parent===b.parent?((patches[b.key]?.design?.z??0)-(patches[a.key]?.design?.z??0)||order.get(b.key)-order.get(a.key)):String(a.parent||'').localeCompare(String(b.parent||'')));lastTree=nodes;send('source-tree',{nodes,width:innerWidth,height:document.documentElement.scrollHeight});
 }
 let structureTicket=null;
 function scheduleTree(){clearTimeout(treeTimer);treeTimer=setTimeout(()=>{
  tree();announce();
  if(structureTicket!==null){send('source-structure-ready',{ticket:structureTicket});structureTicket=null;}
 },120);}
 function pick(el,direct=false){if(!(el instanceof Element)||el.closest('[data-studio-ui]'))return null;if(!inScope(el))return null;const added=el.closest('[data-studio-added]');el=added&&!direct&&(smart(added)||!['snapshot','clone'].includes(patches[selector(added)]?.element?.kind))&&(!scope||!scopeElements().some(root=>root===added||added.contains(root)))?added:(el.closest('svg')&&!(rawStructure||scope&&scopeElements().some(root=>root.namespaceURI==='http://www.w3.org/2000/svg'&&root.contains(el)))?el.closest('svg'):el.closest(tags));if(!el||!inScope(el))return null;if(!direct&&outerSmart(el))el=outerSmart(el);if(!el||['body','html'].includes(el.localName))return null;let key=selector(el);if(!direct){const ancestor=selected.find(k=>k!==scope&&(patches[k]?.element?.kind==='group'?members(k).some(member=>locate(member)?.contains(el)):locate(k)?.contains(el)&&smart(locate(k))));if(ancestor)key=ancestor;const seen=new Set();while(groupParent(key)&&groupParent(key)!==scope&&!seen.has(key)){seen.add(key);key=groupParent(key);}}return key;}
 function snapshots(){return roots().filter(x=>!textAddress(x.key)&&!locked(x.key)).map(x=>{const css=getComputedStyle(x.el),extra=axis=>css.boxSizing==='border-box'?0:(parseFloat(css['padding'+axis[0]])||0)+(parseFloat(css['padding'+axis[1]])||0)+(parseFloat(css['border'+axis[0]+'Width'])||0)+(parseFloat(css['border'+axis[1]+'Width'])||0);return {...x,rect:rect(x.el),box:{w:x.el.offsetWidth||x.el.clientWidth||x.el.getBBox?.().width,h:x.el.offsetHeight||x.el.clientHeight||x.el.getBBox?.().height,extraX:extra(['Left','Right']),extraY:extra(['Top','Bottom'])},design:copy(patches[x.key]?.design||{})};});}
 const contentResize=()=>resizeMode==='content'||!!transformStart;
 function resizeItem(item,rx,ry,width=true,height=true){const d=design(item.key),shape=patches[item.key]?.element?.shape;if((contentResize()||rawSVG(item.el))&&!shape){if(width)d.scaleX=signedScale((item.design.scaleX??1)*rx);if(height)d.scaleY=signedScale((item.design.scaleY??1)*ry);}else{if(width){d.width=Math.max(1,item.box.w*Math.abs(item.design.scaleX??1)*rx-item.box.extraX);d.scaleX=Math.sign(item.design.scaleX??1)||1;}if(height){d.height=Math.max(1,item.box.h*Math.abs(item.design.scaleY??1)*ry-item.box.extraY);d.scaleY=Math.sign(item.design.scaleY??1)||1;}}}
 function editText(el){
  if(el===textEdit?.el)return;
  if(el&&(hasTextStructure(el)||el.namespaceURI==='http://www.w3.org/2000/svg')){send('source-edit-content');return;}
  if(!el||el.children.length||['img','input','video','canvas','svg'].includes(el.localName)||locked(selector(el)))return;
  finishText();
  textEdit={el,key:selector(el),children:[...el.childNodes].map(node=>[node,node.nodeValue]),before:el.textContent,attr:el.getAttribute('contenteditable'),composing:false};
  apply.setTextEditTarget(el);
  el.contentEditable='true';el.focus();
  const range=document.createRange();range.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(range);
 }
 function finishText(cancel=false){
  if(!textEdit)return;
  const {el,key,children,before,attr}=textEdit;
  const after=el.children.length?el.innerText:el.textContent;
  textEdit=null;apply.setTextEditTarget(null);
  // Restore the original live DOM first so the patch engine captures the
  // authored text, rather than recording the draft as its undo baseline.
  if(children.length!==el.childNodes.length||children.some(([node],i)=>el.childNodes[i]!==node))el.replaceChildren(...children.map(([node])=>node));
  for(const [node,value] of children)if(node.nodeValue!==value)node.nodeValue=value;
  attr===null?el.removeAttribute('contenteditable'):el.setAttribute('contenteditable',attr);
  if(!cancel&&el.isConnected&&before!==after){
   const old=copy(patches);(patches[key]??={}).text=after;emit(old);
  }
 }
 const pausedAnimations=new Map();let manualPlayback=false;
 function freezeAnimations(enabled){for(const animation of document.getAnimations()){if(enabled&&!manualPlayback){if(!pausedAnimations.has(animation))pausedAnimations.set(animation,animation.playState);animation.pause();}else if(!enabled&&pausedAnimations.get(animation)==='running')animation.play();}if(!enabled){pausedAnimations.clear();for(const [key,p]of Object.entries(patches))if(p.motion?.trigger==='load')locate(key)?.getAnimations().forEach(a=>a.play());}}
 function animationTick(){const el=roots()[0]?.el,animations=el?.getAnimations()||[],a=animations[0];if(a){const timing=a.effect.getTiming(),duration=Number(timing.duration)||1000;send('source-animation-time',{progress:Math.max(0,Math.min(1,((Number(a.currentTime)||0)-(Number(timing.delay)||0))/duration))});draw();}if(animations.some(a=>a.playState==='running'))requestAnimationFrame(animationTick);}


 const snapshotAttrs='id src alt href title width height viewBox d fill stroke stroke-width stroke-dasharray stroke-linecap stroke-linejoin points x y x1 y1 x2 y2 cx cy r rx ry offset stop-color stop-opacity gradientUnits gradientTransform transform preserveAspectRatio clip-path clipPathUnits mask maskUnits filter filterUnits stdDeviation in in2 result type values operator flood-color flood-opacity dx dy mode slope intercept amplitude exponent offset value placeholder checked disabled readonly selected rows cols'.toLowerCase().split(' ');
 const snapshotStyles='display position left top right bottom width height min-width min-height max-width max-height box-sizing padding-top padding-right padding-bottom padding-left margin-top margin-right margin-bottom margin-left color background-color background-image background-size background-position background-repeat border-top-width border-right-width border-bottom-width border-left-width border-top-style border-right-style border-bottom-style border-left-style border-top-color border-right-color border-bottom-color border-left-color border-radius border-image-source border-image-slice border-image-repeat border-image-width box-shadow opacity filter backdrop-filter transform transform-origin translate rotate scale font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration white-space word-break overflow overflow-x overflow-y z-index flex flex-direction flex-wrap flex-grow flex-shrink flex-basis justify-content align-items align-self gap row-gap column-gap grid-template-columns grid-template-rows grid-column grid-row object-fit object-position vertical-align visibility pointer-events mix-blend-mode isolation'.split(' ');
 function resourcePath(value){if(value.startsWith('#'))return value;if(/^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml);base64,/i.test(value)&&value.length<14e6)return value;const url=new URL(value,location.href);if(url.origin===location.origin)return url.pathname+url.search+url.hash;if(['http:','https:','mailto:','tel:'].includes(url.protocol)||value.startsWith('#'))return value;throw new Error('此对象含不支持的内嵌资源，请先置入图片或 SVG');}
 function captureStyles(css){const styles={};for(const key of snapshotStyles){const value=css.getPropertyValue(key);if(value.length<8192&&!/[<>;{}\\]|url\s*\(|expression\s*\(|@import/i.test(value))styles[key]=value;}return styles;}
 function captureBackground(css){const match=css.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/);return match?resourcePath(match[1]):null;}
 function captureNode(node,depth=0,counter={n:0},siteRules=null,withStates=false){
  if(++counter.n>500||depth>30)throw new Error('复制对象过大，请分组复制');if(node.nodeType===3)return {text:node.textContent.slice(0,20000)};
  if(node.nodeType!==1||node.matches('script,style,iframe,object,embed,video,canvas'))return null;
  const attrs={},css=getComputedStyle(node);
  // Placed raster preview URLs are ephemeral. Capture the owning project
  // asset instead so a reusable component keeps its portable image slot.
  const placed=node.dataset.studioAdded&&patches['[data-studio-added="'+node.dataset.studioAdded+'"]'];
  const ownedImage=node.localName==='img'&&placed?.element?.kind==='image'?(placed.src||placed.element.src):null;
  if(node.namespaceURI==='http://www.w3.org/2000/svg'&&!node.hasAttribute('href')&&node.hasAttribute('xlink:href'))attrs.href=resourcePath(node.getAttribute('xlink:href'));
  for(const attribute of node.attributes)if(snapshotAttrs.includes(attribute.name.toLowerCase())){
   let value=attribute.name==='src'?ownedImage?'/'+ownedImage.replace(/^\//,''):node.dataset.studioResource||attribute.value:attribute.value;
   if(['src','href'].includes(attribute.name))value=resourcePath(value);
   attrs[attribute.name]=value;
  }
  if(node.localName==='input'){attrs.value=['password','file'].includes(node.type)?'':node.value;if(!node.checked)delete attrs.checked;}
  const result={tag:node.localName,attrs,styles:captureStyles(css),children:[...node.childNodes].map(n=>captureNode(n,depth+1,counter,siteRules,withStates)).filter(Boolean)};if(node.namespaceURI==='http://www.w3.org/2000/svg'){result.ns='svg';for(const key of 'fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit vector-effect paint-order clip-path mask marker-start marker-mid marker-end stop-color stop-opacity'.split(' ')){let value=css.getPropertyValue(key);if(!value||/[<>;{}\\]|expression\s*\(|@import/i.test(value))continue;value=value.replace(/url\(["']?([^"')]+)["']?\)/g,(all,raw)=>{try{const url=new URL(raw,location.href);return url.origin===location.origin&&url.pathname===location.pathname&&url.hash?'url('+url.hash+')':all;}catch{return all;}});result.styles[key]=value;}}
  const authoredStates=withStates&&node.localName==='button'&&apply.getVisualStates(node);
  if(authoredStates)result.states=copy(authoredStates);
  if(siteRules){
   // Preserve explicit layout values and let ordinary document-flow children size naturally.
   if(['static','relative'].includes(css.position))for(const property of ['width','height','min-width','min-height','max-width','max-height']){
    const authored=node.style.getPropertyValue(property);
    if(authored)result.styles[property]=authored;
    else if(['width','height'].includes(property))delete result.styles[property];
   }
   const classes=[...node.classList].filter(name=>Object.hasOwn(siteRules,name));
   if(classes.length){
    result.attrs.class=classes.join(' ');
    for(const name of classes)for(const property of Object.keys(siteRules[name])){
     if(node.style.getPropertyValue(property))continue;
     delete result.styles[property];
     const border=/^border-(width|style|color)$/.exec(property);
     if(border)for(const side of ['top','right','bottom','left'])if(!node.style.getPropertyValue(`border-${side}-${border[1]}`))delete result.styles[`border-${side}-${border[1]}`];
    }
   }
  }
  const background=!result.attrs.class||result.styles['background-image']?node.dataset.studioBackground||captureBackground(css):null;if(background)result.backgroundSrc=background;
  for(const part of ['before','after']){const pseudo=getComputedStyle(node,'::'+part);if(pseudo.content==='none'||pseudo.content==='normal'||pseudo.display==='none')continue;if(++counter.n>500)throw new Error('复制对象过大，请分组复制');let text=pseudo.content.replace(/^["']|["']$/g,'');const element={tag:'span',pseudo:part,attrs:{},styles:captureStyles(pseudo),children:text?[{text}]:[]};element.styles['pointer-events']='none';const image=captureBackground(pseudo);if(image)element.backgroundSrc=image;if(part==='before')result.children.unshift(element);else result.children.push(element);}
  return result;
 }
 function copyLayers(publish=true){const captured={},keys=selected.filter(key=>!selected.some(other=>other!==key&&(members(other).includes(key)||locate(other)?.contains(locate(key))))),seen=new Set();function visit(key){if(seen.has(key))return;seen.add(key);let p=copy(patches[key]||{});if(p.element?.kind==='group'){captured[key]=p;p.element.members.forEach(visit);return;}const el=locate(key);if(!el)return;if(p.element?.kind==='vector'&&p.element.parent){const probe=document.createElement('i');probe.dataset.studioUi='true';probe.style.cssText='position:absolute!important;left:0!important;top:0!important;width:1px!important;height:1px!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;translate:none!important;rotate:none!important;scale:none!important;visibility:hidden!important';document.body.append(probe);const body=elementMatrix(probe);probe.remove();const m=body.inverse().multiply(el.namespaceURI==='http://www.w3.org/2000/svg'?el.getScreenCTM():elementMatrix(el)),css=getComputedStyle(el);p.element.x=m.e;p.element.y=m.f;p.element.w=el.offsetWidth||parseFloat(css.width)||p.element.w;p.element.h=el.offsetHeight||parseFloat(css.height)||p.element.h;delete p.element.parent;delete p.element.anchor;for(const f of ['x','y','rotation','scaleX','scaleY'])delete p.design?.[f];p.css={...p.css,translate:'none',rotate:'none',scale:'none',transform:'matrix('+[m.a,m.b,m.c,m.d,0,0].join(',')+')','transform-origin':'0px 0px'};captured[key]=p;return;}if(textNode(key)){const r=targetRect(key,el),css=getComputedStyle(el);captured[key]={element:{kind:'text',id:crypto.randomUUID(),text:textNode(key).nodeValue,x:r.x+scrollX,y:r.y+scrollY,w:Math.max(1,r.w),h:Math.max(1,r.h)},design:{name:'#text',fontSize:parseFloat(css.fontSize)},css:{color:css.color,'font-family':css.fontFamily,'font-weight':css.fontWeight,'line-height':css.lineHeight,'letter-spacing':css.letterSpacing}};return;}if(el.namespaceURI==='http://www.w3.org/2000/svg'&&el.localName!=='svg'){const r=rect(el),m=el.getScreenCTM();if(!r.w||!r.h)throw Error('此SVG节点没有可复制的可见范围');const child=captureNode(el);for(const key of ['translate','rotate','scale'])child.styles[key]='none';child.styles.transform='matrix('+[m.a,m.b,m.c,m.d,m.e-r.x,m.f-r.y].join(',')+')';child.styles['transform-origin']='0px 0px';const defs=el.ownerSVGElement.querySelector('defs'),snapshot={tag:'svg',ns:'svg',attrs:{viewBox:'0 0 '+r.w+' '+r.h},styles:{overflow:'visible'},children:[...(defs?[captureNode(defs)]:[]),child]};captured[key]={element:{kind:'snapshot',id:crypto.randomUUID(),snapshot,x:r.x+scrollX,y:r.y+scrollY,w:r.w,h:r.h},design:{name:el.id||el.localName,smart:false}};return;}if(!p.element||p.element.parent||['clone','snapshot'].includes(p.element.kind)){const r=rect(el),probe=document.createElement('i');probe.dataset.studioUi='true';probe.style.cssText='position:absolute!important;left:0!important;top:0!important;width:1px!important;height:1px!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;translate:none!important;rotate:none!important;scale:none!important;visibility:hidden!important';document.body.append(probe);const context=elementMatrix(probe);probe.remove();const m=context.inverse().multiply(elementMatrix(el)),w=el.offsetWidth||r.w,h=el.offsetHeight||r.h,points=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>({x:m.a*x+m.c*y,y:m.b*x+m.d*y})),snapshot=captureNode(el);for(const k of ['translate','rotate','scale'])snapshot.styles[k]='none';snapshot.styles.transform='matrix('+[m.a,m.b,m.c,m.d,0,0].join(',')+')';snapshot.styles['transform-origin']='0px 0px';p={element:{kind:'snapshot',id:crypto.randomUUID(),snapshot,x:m.e,y:m.f,w,h},design:{name:p.design?.name||el.id||el.localName,smart:p.design?.smart??false,locked:!!p.design?.locked},...(p.motion?{motion:p.motion}:{})};}captured[key]=p;}keys.forEach(visit);const payload={keys,patches:captured};if(publish)send('source-clipboard',{payload});return payload;}
 function placeInScope(patch){const e=patch.element;if(!scope||patches[scope]?.element?.kind==='group')return true;const parent=locate(scope);if(!parent||['img','input','video','canvas','iframe','object','embed','hr'].includes(parent.localName)||getComputedStyle(parent).display==='contents'){send('source-notice',{message:'此节点没有可放置对象的内容盒，请选择其父级或具体内容节点'});return false;}const matrix=parent.namespaceURI==='http://www.w3.org/2000/svg'?parent.getScreenCTM():elementMatrix(parent);if(!matrix){send('source-notice',{message:'当前节点未参与布局，请先显示该对象'});return false;}const inverse=matrix.inverse();if(![inverse.a,inverse.b,inverse.c,inverse.d].every(Number.isFinite)){send('source-notice',{message:'当前变换不可逆，请先恢复对象变换'});return false;}const point=new DOMPoint(e.x-scrollX,e.y-scrollY).matrixTransform(inverse);e.parent=scope;e.anchor={x:point.x,y:point.y};e.x=point.x;e.y=point.y;const svg=parent.namespaceURI==='http://www.w3.org/2000/svg';(patch.css??={}).transform='matrix('+[inverse.a,inverse.b,inverse.c,inverse.d,svg?point.x:0,svg?point.y:0].join(',')+')';patch.css['transform-origin']='0px 0px';return true;}
 function pasteLayers(payload,inPlace){if(!payload?.keys?.length)return;if(scope&&patches[scope]?.element?.kind!=='group'){const first=Object.values(payload.patches).find(p=>p.element?.kind!=='group');if(first&&!placeInScope(copy(first)))return;}const map=new Map(Object.keys(payload.patches).map(key=>{const id=crypto.randomUUID();return [key,{id,key:payload.patches[key].element.kind==='group'?'@group:'+id:'[data-studio-added="'+id+'"]'}];}));for(const [old,p]of Object.entries(payload.patches)){const next=copy(p),m=map.get(old);delete next.binding;delete next.componentRef;next.element.id=m.id;if(next.element.kind==='group')next.element.members=next.element.members.map(k=>map.get(k)?.key).filter(Boolean);else if(!inPlace){next.element.x+=20;next.element.y+=20;}next.design={...next.design,z:Math.max(10000,...Object.values(patches).map(p=>p.design?.z||0))+1,name:(next.design?.name||next.element.kind)+' 副本'};if(next.domOrder){next.domOrder=next.domOrder.map(key=>map.get(key)?.key).filter(Boolean);if(!next.domOrder.length)delete next.domOrder;}if(next.element.parent&&map.has(next.element.parent))next.element.parent=map.get(next.element.parent).key;else if(next.element.kind!=='group'){delete next.element.parent;delete next.element.anchor;if(!placeInScope(next))return;}patches[m.key]=next;}selected=payload.keys.map(k=>map.get(k)?.key).filter(Boolean);if(patches[scope]?.element?.kind==='group')patches[scope].element.members.push(...selected.filter(k=>!patches[scope].element.members.includes(k)));}

 const flowBlockCSS=css=>({position:'relative',left:'auto',top:'auto',width:'100%',height:'auto','box-sizing':'border-box',...css});
 function appendFlowBlock({parent,tag,name,css={},children=[],attrs={},w=600,h=160}){
  const id=crypto.randomUUID(),key='[data-studio-added="'+id+'"]';
  patches[key]={element:{kind:'snapshot',id,...(parent===undefined?{}:{parent}),x:0,y:0,w,h,snapshot:{tag,attrs,styles:{},children}},
   design:{name,smart:false},css:flowBlockCSS(css)};
  return key;
 }
 function creationContainer(key){
  const el=key&&locate(key);
  return el&&layoutContainerTags.has(el.localName)&&el!==document.body&&inScope(el)&&!locked(key)&&!layoutDestination(el).problem ? el : null;
 }
 function frameFreeOrigin(parent){
  const safe=el=>{const css=getComputedStyle(el);return !hasTransform(css)&&css.filter==='none'&&css.perspective==='none'&&css.contain==='none'&&css.willChange==='auto'&&(!css.zoom||css.zoom==='1'||css.zoom==='normal');};
  if(!parent)return [document.body,document.documentElement].every(el=>getComputedStyle(el).position==='static'&&safe(el))?{x:-scrollX,y:-scrollY}:null;
  const el=creationContainer(parent);if(!el||getComputedStyle(el).position!=='relative')return null;
  for(let node=el;node;node=node.parentElement)if(!safe(node))return null;
  const r=el.getBoundingClientRect();return {x:r.x+el.clientLeft-el.scrollLeft,y:r.y+el.clientTop-el.scrollTop};
 }
 let draftInsertion=null;
 const framePlacementProbes=new WeakSet();
 function creationInsertion(parent,point,key){
  const el=parent?creationContainer(parent):document.body;
  return planLayoutDrop({source:key,sourceParent:null,target:el&&layoutDestination(el),point,local:localLayout});
 }
 function regionFlowCSS(width,height,widthMode){
  const measured=Math.min(Math.round(width),3840)+'px';
  const sizing={max:{'max-width':measured,'margin-inline':'auto'},fill:{},fit:{width:'fit-content','max-width':'100%'},fixed:{width:measured}};
  return {...(sizing[widthMode]||sizing.max),'min-height':Math.min(Math.round(height),1800)+'px',padding:'24px',display:'block'};
 }
 const regionFreeCSS=(width,box,origin)=>({position:'absolute',left:Math.round(box.x-origin.x)+'px',top:Math.round(box.y-origin.y)+'px',width:Math.min(Math.round(width),3840)+'px'});
 function regionPlacement(gesture,box){
  const {free,parent,plan}=gesture;
  if(box.w<60||box.h<36)return null;
  const origin=free?frameFreeOrigin(parent):null;
  const container=free?origin&&(parent?creationContainer(parent):document.body):plan.ok&&locate(plan.target);
  if(!container)return null;
  // Read real CSS geometry of an empty, invisible frame; never alter project
  // patches or existing DOM children and never publish the probe to the layer list.
  const sample=document.createElement('section');
  framePlacementProbes.add(sample);
  sample.dataset.studioAdded='placement-probe';
  const css=flowBlockCSS({...regionFlowCSS(box.w,box.h,free||parent?'fill':'max'),...(free?regionFreeCSS(box.w,box,origin):{})});
  sample.style.setProperty('margin','0','important');
  for(const [key,value]of Object.entries(css))sample.style.setProperty(key,value,'important');
  sample.style.setProperty('visibility','hidden','important');
  const nextKey=!free&&plan.order[plan.order.indexOf('draft')+1],next=nextKey?locate(nextKey):null;
  try{container.insertBefore(sample,next?.parentElement===container?next:null);const bounds=rect(sample);return bounds.w&&bounds.h?bounds:null;}
  finally{sample.remove();}
 }
 function guidedStructure(action,data){
  const preview=data.preview===true;
  const fail=message=>{if(preview)return;send('source-creation-feedback',{message});};
  if(!editing||styleRuleEditing||styleDesignSession||activeAppearance)return fail('请先回到网页的设计模式。');
  if(localLayout)return fail('页面结构影响所有设备，请先取消「仅当前宽度档」。');
  const before=preview?null:copy(patches);
  if(action==='guided-template'){
   const templates=guideLayoutDefaults.templates,template=typeof data.template==='string'&&Object.hasOwn(templates,data.template)?templates[data.template]:null;
   if(!template?.sections||scope||Object.values(patches).some(p=>p.element)||Array.from(document.body.children).some(el=>!el.matches('script,style,studio-overlay,[data-studio-ui]')))return fail('请从新的空白网页使用模板。');
   const [header,hero,feature,footer]=template.sections;
   const palettes=guideLayoutDefaults.palettes,look=typeof data.palette==='string'&&Object.hasOwn(palettes,data.palette)?palettes[data.palette]:template;
   const sectionStyle={padding:'clamp(20px, 5vw, 64px)','font-family':look.font,color:look.ink};
   const panel=(tag,name,text,background)=>appendFlowBlock({tag,name,css:{...sectionStyle,'background-color':background},children:[{text}]});
   panel('header',header,template.brand,look.surface);
   const key=appendFlowBlock({tag:'section',name:hero,css:{padding:sectionStyle.padding,'min-height':'320px',display:'grid','grid-template-columns':guideLayoutDefaults.columns,gap:guideLayoutDefaults.gap}});
   const column=name=>appendFlowBlock({parent:key,tag:'section',name,css:{'min-width':'0','min-height':'100px'}});
   const left=column('标题与介绍'),right=column('图片与操作');
   appendFlowBlock({parent:right,tag:'button',name:'查看详情',attrs:{type:'button'},children:[{text:'查看详情'}],css:{width:'auto',padding:'12px 20px',border:'1px solid '+look.ink,'background-color':look.accent,color:look.ink,cursor:'pointer'}});
   const features=appendFlowBlock({tag:'section',name:feature,css:{...sectionStyle,'min-height':'140px','background-color':look.surface},children:[{tag:'h2',attrs:{},styles:{},children:[{text:feature}]}]});
   const collection=appendFlowBlock({parent:features,tag:'div',name:'可编辑内容',css:{display:'grid','grid-template-columns':'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',gap:'16px'}});
   for(const title of guideLayoutDefaults.templateContent[data.template]||[])appendFlowBlock({parent:collection,tag:'article',name:title,children:[{tag:'h3',attrs:{},styles:{margin:'0'},children:[{text:title}]}],css:{padding:'16px','background-color':look.accent,color:look.ink}});
   panel('footer',footer,footer,look.accent);
   creationRegionTool=false;selected=[key];tool='cursor';layoutOverlay=true;
   emit(before,{action:'template',key,left,right,mobileStack:true});return;
  }
  if(action==='guided-create-region'){
   const width=Math.round(data.width),height=Math.round(data.height),tag=data.tag;
   if(!['section','header','footer','nav'].includes(tag)||!Number.isFinite(width)||!Number.isFinite(height)||width<60||height<36)return fail('请画出至少 60 × 36 px 的区域。');
   const pending=draftInsertion;draftInsertion=null;
   if(!pending||pending.token!==data.token)return fail('请重新绘制区域以确认插入位置。');
   const {parent,point,plan,box}=pending,free=data.layout==='free',fresh=creationInsertion(parent,point,'draft');
   if(!free&&(!fresh.ok||JSON.stringify(fresh.order)!==JSON.stringify(plan.order)))return fail('插入位置已变化，请重新绘制区域。');
   let freeCSS;
   if(free){
    const origin=frameFreeOrigin(parent);
    if(!origin||!pending.freeOrigin||Math.abs(origin.x-pending.freeOrigin.x)>1||Math.abs(origin.y-pending.freeOrigin.y)>1)
     return fail('当前父级的自由定位条件或位置已变化，请重新绘制。');
    freeCSS=regionFreeCSS(width,box,origin);
   }
   const flowCSS=regionFlowCSS(width,height,data.widthMode);
   const direction=data.layout,grid=direction==='grid',flex=direction==='row'||direction==='column';
   const key=appendFlowBlock({parent,tag,name:({section:'内容区',header:'页头',footer:'页脚',nav:'导航区'})[tag],w:width,h:height,css:{
    ...(free?{...regionFlowCSS(width,height,'fill'),...freeCSS}:flowCSS),display:grid?'grid':flex?'flex':'block',
    ...(grid?{'grid-template-columns':'repeat(3, minmax(0, 1fr))',gap:'24px'}:flex?{'flex-direction':direction,gap:'24px',...(direction==='row'?{'flex-wrap':'wrap'}:{})}:{})}});
   if(!grid&&creationRegionSnapshot)patches[key].element.snapshot=creationRegionSnapshot;
   creationRegionSnapshot=null;
   if(grid)for(let column=1;column<=3;column++)appendFlowBlock({parent:key,tag:'section',name:'第 '+column+' 栏',css:{'min-width':'0','min-height':'100px'}});
   if(!free&&fresh.order.length>1)(patches[fresh.target]??={}).domOrder=fresh.order.map(item=>item==='draft'?key:item);
   creationRegionTool=false;selected=[key];tool='cursor';emit(before,{action:'region',key,mobileStack:grid,preset:creationRegionPreset});return;
  }
  const splitting=action==='guided-split',merging=action==='guided-merge';
  const parent=splitting||merging?data.key:data.parent;
  const block=patches[parent],container=locate(parent);
  if(!container||locked(parent))return fail('请先选择可编辑的容器。');
  if(splitting||merging){
   if(!creationContainer(parent)||block?.componentRef)return fail('当前容器无法安全改变结构。');
   const direct=el=>[...el.children].filter(child=>!child.matches('script,style,link,meta,[data-studio-ui]'));
   const rawText=el=>[...el.childNodes].some(node=>node.nodeType===3&&node.nodeValue.trim());
   const keys=nodes=>nodes.map(selector);
   const valid=nodes=>nodes.every(el=>{
    const key=selector(el),p=patches[key],css=getComputedStyle(el);
    return stableLayoutKey(key)&&locate(key)===el&&layoutSourceTags.has(el.localName)&&
     !['li','figcaption'].includes(el.localName)&&!groupParent(key)&&!locked(key)&&!p?.motion&&!p?.behavior&&
     (!p?.element||p.element.kind==='snapshot'&&!p.element.anchor)&&
     ['static','relative'].includes(css.position)&&!hasTransform(css)&&!fixedGrid(css)&&Number(css.order)===0&&
     el.closest('form')===container.closest('form');
   });
   const current=direct(container);
   const marked=el=>patches[selector(el)]?.design?.framePartition===true;
   const put=(key,destination)=>{
    const item=patches[key]??={};
    if(item.element)item.element.parent=destination;
    else item.domParent={parent:destination};
   };
   function setOrder(key,order){
    const patch=patches[key]??={};
    if(order.length>1)patch.domOrder=order;
    else delete patch.domOrder;
   }
   if(rawText(container))return fail('请先把直接文字整理成独立文字对象。');
   if(merging){
    if(![2,3].includes(current.length)||!current.every(marked)||current.some(rawText)||current.some(el=>locked(selector(el))))return fail('请选择之前拆分的区域。');
    const contents=current.flatMap(direct);
    if(!valid(contents))return fail('有锁定或独立定位的内容，暂不能安全合并。');
    const order=keys(contents);
    for(const key of order)put(key,parent);
    for(const key of keys(current))delete patches[key];
    setOrder(parent,order);
    const css=patches[parent].css??={};
    css.display='block';
    for(const property of ['grid-template-columns','grid-template-rows','gap'])delete css[property];
    selected=[parent];tool='cursor';emit(before,{action:'frame-merge',key:parent});return;
   }
   if(current.some(marked))return fail('此容器已经拆分。请选择内部一栏，或先合并。');
   if(!valid(current))return fail('有锁定、固定定位或依赖原结构的内容，暂不能安全拆分。');
   const stack=data.axis==='stack',three=data.axis==='three';
   if(preview){
    const {x,y,w,h}=rect(container);
    const edge=stack?y+h/2:x+w/(three?3:2);
    drawLayoutDrop({ok:true,rect:{x,y,w,h},key:parent,side:'inside',name:stack?'上下两区':three?'三栏':'左右两栏',layout:'分割预览',line:{axis:stack?'y':'x',edge,start:stack?x:y,size:stack?w:h},noop:false},x,y);
    const status=dropLayer.querySelector('[data-layout-drop-status]');
    if(three){
     const line=dropLayer.querySelector('[data-layout-drop-insertion]'),second=line?.cloneNode(false);
     if(second){second.style.left=x+2*w/3-1/viewScale+'px';dropLayer.insertBefore(second,status);}
    }
    if(status){status.dataset.framePreview='true';status.textContent=(stack?'上下两区':three?'三栏':'左右两栏')+' · 点击确认';}
    return;
   }
   const css=(patches[parent]??={}).css??={};
   css.display='grid';css['grid-template-columns']=stack?'minmax(0, 1fr)':three?'repeat(3, minmax(0, 1fr))':guideLayoutDefaults.columns;css.gap=guideLayoutDefaults.gap;
   if(stack)css['grid-template-rows']=guideLayoutDefaults.columns;
   else delete css['grid-template-rows'];
   const column=name=>{
    const key=appendFlowBlock({parent,tag:'section',name,css:{'min-width':'0','min-height':'100px'}});
    patches[key].design.framePartition=true;
    return key;
   };
   if(three){
    const partitions=['左栏','中栏','右栏'].map(column);
    for(const [i,partition] of partitions.entries()){
     const order=keys(current.slice(Math.ceil(i*current.length/3),Math.ceil((i+1)*current.length/3)));
     for(const key of order)put(key,partition);
     setOrder(partition,order);
    }
    setOrder(parent,partitions);
    selected=[parent];tool='cursor';emit(before,{action:'frame-split-three',key:parent,mobileStack:true});return;
   }
   const left=column(stack?'上区':'左栏'),right=column(stack?'下区':'右栏');
   const bounds=container.getBoundingClientRect(),midpoint=stack?bounds.y+bounds.height/2:bounds.x+bounds.width/2;
   let pivot=current.findIndex(el=>{const r=el.getBoundingClientRect();return (stack?r.y+r.height/2:r.x+r.width/2)>midpoint;});
   if(current.length>1&&(pivot<=0||pivot===current.length))pivot=Math.ceil(current.length/2);
   else if(pivot<0)pivot=current.length;
   const first=keys(current.slice(0,pivot)),second=keys(current.slice(pivot));
   for(const key of first)put(key,left);
   for(const key of second)put(key,right);
   setOrder(left,first);setOrder(right,second);setOrder(parent,[left,right]);
   selected=[parent];tool='cursor';emit(before,{action:stack?'frame-split':'split',key:parent,left,right});return;
  }
  if(block?.element?.kind!=='snapshot')return fail('请选择可以添加内容的区域。');
  const title=typeof data.title==='string'?data.title.trim().slice(0,100):'';
  if(!title)return fail('请先输入要放进左栏的标题。');
  const key=appendFlowBlock({parent,tag:data.template?'h1':'h2',name:'首屏标题',children:[{text:title}],css:{margin:'0 0 12px'}});
  const description=typeof data.description==='string'?data.description.trim().slice(0,500):'';
  appendFlowBlock({parent,tag:'p',name:'首屏正文',children:[{text:description||'在这里介绍你正在展示的作品、想法或个人网站。'}],css:{margin:'0','line-height':'1.6'}});
  selected=[key];tool='cursor';emit(before,{action:'content',key,parent});
 }
 function inspectResponsive(request){
  if(typeof request!=='string'||request.length>64)return;
  let measured=false;
  const measure=()=>{
   if(measured)return;measured=true;
   const root=document.documentElement,width=root.clientWidth||innerWidth,overflow=Math.max(0,root.scrollWidth-width);
   const nodes=document.body.querySelectorAll(tags),hits=[],cropped=[],limit=3500;
   for(let i=0;i<Math.min(nodes.length,limit);i++){
    const el=nodes[i];if(el.closest('[data-studio-ui],[data-studio-paint]'))continue;
    const r=el.getBoundingClientRect(),left=r.left+scrollX,right=r.right+scrollX;
    if(!r.width||!r.height)continue;
    const horizontal=left< -1||right>width+1;
    const textCrop=cropped.length<12&&!el.childElementCount&&el.clientHeight>0&&el.scrollHeight>el.clientHeight+1&&!!el.textContent?.trim();
    if(!horizontal&&!textCrop)continue;
    const css=getComputedStyle(el);if(css.visibility!=='visible')continue;
    if(textCrop&&['hidden','clip'].includes(css.overflowY)){
     const key=selector(el);if(key&&locate(key)===el)cropped.push({key,name:layoutName(el).slice(0,80),kind:'text-crop',distance:el.scrollHeight-el.clientHeight});
    }
    if(!horizontal)continue;
    let lo=left,hi=right;
    for(let parent=el.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
     if(getComputedStyle(parent).overflowX==='visible')continue;
     const clip=parent.getBoundingClientRect(),x=clip.left+scrollX+parent.clientLeft;
     lo=Math.max(lo,x);hi=Math.min(hi,x+parent.clientWidth);
    }
    const distance=Math.max(-lo,hi-width);if(hi<=lo||distance<=1)continue;
    const key=selector(el);if(!key||locate(key)!==el)continue;
    hits.push({key,name:layoutName(el).slice(0,80),side:-lo>hi-width?'left':'right',distance});
   }
   hits.sort((left,right)=>right.distance-left.distance);
   send('source-responsive-audit',{request,width,overflow,hits:[...hits.slice(0,20),...cropped],limited:nodes.length>limit||hits.length>20});
  };
  requestAnimationFrame(()=>requestAnimationFrame(measure));
  setTimeout(measure,80);
 }
 function setMaskPosition(key,position){
  const patch=patches[key];if(!patch?.visualMask?.enabled||locked(key))return false;
  const safe=position.map(v=>Math.max(-10000,Math.min(10000,Math.round(v*100)/100)));
  if(safe.some(v=>!Number.isFinite(v)))return false;
  patch.visualMask.position=safe;patch.visualMaskCSS={...patch.visualMaskCSS,'mask-position':safe.map(v=>v+'px').join(' ')};return true;
 }
 function command(action,data={}){
  if(action==='host-context-menu'){hostContextMenu=data.open===true;return;}
  if(action==='resource-drop-clear'){drawLayoutDrop(null);return;}
  if(action==='style-drop-target'){
   const active=editing&&!styleRuleEditing&&!activeAppearance&&!localLayout;
   const hits=active?document.elementsFromPoint(data.x,data.y).filter(element=>!element.closest('[data-studio-ui],[data-studio-paint]')):[];
   const hit=hits.map(element=>pick(element)).find(Boolean),node=hit&&locate(hit);
   const key=node&&!locked(hit)&&node.namespaceURI==='http://www.w3.org/1999/xhtml'?hit:null;
   let plan=null,placement=null,mode='blocked';
   if(active&&data.flow){
    const point={x:data.x,y:data.y},nearest=hits[0]?.closest('main,section,article,aside,div,header,footer,nav');
    const nested=nearest&&nearest!==document.body&&inScope(nearest)&&!smart(nearest)&&!locked(selector(nearest))&&!layoutDestination(nearest).problem;
    const target=nested?nearest:document.body;
    plan=planLayoutDrop({source:'@resource-new',sourceParent:null,target:layoutDestination(target),point,local:localLayout});
    if(plan.ok){mode='flow';placement={x:0,y:0,flow:{target:plan.target,order:plan.order}};}
   }else if(active&&key){
    mode='apply';plan={ok:true,key,rect:rect(node),name:layoutName(node),side:'inside',layout:'只应用外观，不改变内容与位置'};
   }else if(active&&!hit&&!scope){
    const origin=frameFreeOrigin(null);
    if(origin){mode='free';placement={x:Math.round(data.x-origin.x),y:Math.round(data.y-origin.y)};
     plan={ok:true,key:'body',rect:{x:data.x,y:data.y,w:230,h:125},side:'inside',name:'自由内容框',layout:'以指针为左上角'};}
   }
   if(data.preview){drawLayoutDrop(plan,data.x,data.y);}
   else{
    drawLayoutDrop(null);if(mode==='apply')command('select',{key});
    send('source-style-drop-target',{request:data.request,key:mode==='apply'?key:null,placement,mode});
   }
   return;
  }
  if(action==='visual-mask-edit'){
   if(!editing||localLayout||styleRuleEditing||styleDesignSession||activeAppearance||selected.length!==1||locked(selected[0])||!patches[selected[0]]?.visualMask?.enabled||!locate(selected[0]))return;
   maskEditKey=selected[0];tool='cursor';draw();frames.querySelector('[data-handle="visual-mask-move"]')?.focus({preventScroll:true});return;
  }
  if(action==='canvas-view-mode'){canvasViewMode=['design','outline','layout'].includes(data.mode)?data.mode:'design';draw();return;}
  if(action==='site-cursor'){document.documentElement.toggleAttribute('data-studio-site-cursor',data.active===true);return;}
  if(action==='frame'||action==='frame-nested'){send('source-command',{action});return;}
  if(action==='inspect-responsive'){inspectResponsive(data.request);return;}
  if(action==='guided-demo-target'){
   const handle=frames.querySelector(data.split?'[data-frame-split-canvas]':'[data-creation-handle=true]'),r=handle?.getBoundingClientRect();
   const axis=handle?.dataset.gridAxis==='row'||handle?.dataset.layoutProperty==='row-gap'?'y':'x';
   send('source-creation-demo',{request:data.request,axis:data.split?null:axis,rect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null});return;
  }
  if(action==='guided-arm-region'){
   if(!editing||styleRuleEditing||styleDesignSession||activeAppearance)return;
   if(localLayout){send('source-creation-feedback',{message:'页面结构影响所有设备，请先取消「仅当前宽度档」。'});return;}
   const key=data.inside&&selected.length===1?selected[0]:undefined;
   if(data.inside&&!creationContainer(key)){creationRegionTool=false;draw();send('source-creation-feedback',{message:'请选择一个可编辑的流式容器，再在其内部绘制。'});return;}
   draftInsertion=null;drawLayoutDrop(null);creationQuick=data.quick===true;creationRegionSnapshot=data.snapshot||null;creationRegionPreset=data.preset||null;creationRegionParent=key;creationRegionRole=({section:'首页开场',header:'页头',nav:'导航区',footer:'页脚'})[data.role]||'页面区域';creationRegionTool=true;creationHandle=null;tool='cursor';draw();return;
  }
  if(action==='guided-focus'||action==='guided-leave'){
   draftInsertion=null;drawLayoutDrop(null);creationRegionTool=false;creationHandle=action==='guided-focus'?data.handle:null;
   if(gesture?.kind==='draw'&&gesture.tool==='layout-region')gesture=null;
   if(action==='guided-focus'&&locate(data.key)){selected=[data.key];tool='cursor';layoutOverlay='guide';announce();}else draw();
   return;
  }
  if(action==='frame-split-preview'){if(dropLayer.querySelector('[data-frame-preview]'))drawLayoutDrop(null);if(['columns','three','stack'].includes(data.axis)&&!gesture)guidedStructure('guided-split',{key:selected[0],axis:data.axis,preview:true});return;}
  if(['guided-template','guided-create-region','guided-split','guided-merge','guided-content'].includes(action)){guidedStructure(action,data);return;}
  if(action==='sample-color'){
   sampleColorRequest=data.enabled&&editing&&!textEdit&&typeof data.request==='string'&&data.request.length<=80?data.request:null;
   if(sampleColorRequest){sampleMode=data.mode==='style'?'style':'color';document.documentElement.dataset.studioSampling='true';}
   else delete document.documentElement.dataset.studioSampling;
   return;
  }
  if(action==='style-scope'){const previousAppearance=activeAppearance;const entering=!!data.active&&!styleRuleEditing&&!styleDesignSession;const nextDesign=!!data.active&&!!data.design;if(nextDesign&&!styleDesignSession){styleOriginalScroll={x:scrollX,y:scrollY};styleOriginalScope=scope;styleOriginalSelection=[...selected];if(data.isolate!==false)scope=null;}if(!nextDesign&&styleDesignSession&&styleOriginalScroll){scrollTo(styleOriginalScroll.x,styleOriginalScroll.y);styleOriginalScroll=null;scope=styleOriginalScope;if(data.restoreSelection!==false)selected=styleOriginalSelection.filter(key=>!!locate(key));}const leavingDesign=styleDesignSession&&!nextDesign;styleDesignSession=nextDesign;styleDesignIsolated=data.isolate!==false;styleDesignKeys=data.keys||[];styleRuleEditing=!!data.active&&!styleDesignSession;activeAppearance=(styleRuleEditing||styleDesignSession)?data.part||null:data.keepAppearance?previousAppearance:null;if(entering)tool='cursor';styleCanvas.focusView({active:styleDesignSession&&styleDesignIsolated,key:data.reference,part:activeAppearance});draw();if(leavingDesign)tree();if(leavingDesign||styleDesignSession&&previousAppearance!==activeAppearance)announce();return;}
  if(action==='style-focus'){styleCanvas.focusView({active:styleDesignSession,key:selected[0],part:activeAppearance,force:true});return;}
  if(styleDesignSession&&['group','ungroup','delete','paste','paste-in-place','cut','duplicate','reorder','reparent','forward','backward','bring-front','send-back','hidden','locked','label','layout-mode','replace-svg','convert-svg','add','rename'].includes(action)){send('source-notice',{message:'当前编辑CSS外观；内容和结构请切换到网页标签'});return;}
  if(styleDesignSession&&(['geometry','left','right','up','down','transform'].includes(action)||action.startsWith('align-'))){if(selected.length!==1||!styleDesignKeys.includes(selected[0])){send('source-notice',{message:'先在对象样式中选择此对象的源规则'});return;}styleDesignBase=styleBase();}
  if(styleDesignSession&&action==='tool'&&data.tool==='text'){send('source-command',{action:'style-text'});return;}if(styleDesignSession&&action==='tool'&&data.tool==='gradient'&&rawSVG(locate(selected[0]))){send('source-notice',{message:'SVG渐变定义属于SVG内容，请在网页标签用同一渐变工具编辑；CSS模式支持填充和描边颜色'});return;}if(styleDesignSession&&action==='tool'&&['rect','rounded','ellipse','line','polygon','pen','text'].includes(data.tool)){send('source-notice',{message:'新增图形或修改文字内容请切换网页标签；现有SVG用A工具编辑路径，文字样式使用属性面板'});return;}
  if(styleRuleEditing&&(action.startsWith('align-')||['scope','smart','group','ungroup','delete','paste','paste-in-place','cut','duplicate','reorder','reparent','forward','backward','bring-front','send-back','left','right','up','down','transform','geometry','distribute','reset-size','hidden','locked','label','layout-mode','replace-svg','convert-svg','add','rename'].includes(action))){send('source-notice',{message:'当前正在编辑共享CSS规则，请先返回实例再修改内容、结构或位置'});return;}

  if(selected.some(textAddress)&&/^(?:geometry|align-|distribute|reorder|forward|backward|bring-front|send-back|smart|group|ungroup|nudge|move-)/.test(action)){send('source-notice',{message:'文本节点共用父元素的排版与样式，请选择父元素'});return;}

  if(activeAppearance&&action==='tool'&&!['cursor','gradient','hand','zoom'].includes(data.tool)){send('source-notice',{message:'先选择对象整体，再新增内容；当前外观可使用移动、渐变、平移和缩放工具'});return;}
  if(activeAppearance&&action.startsWith('align-')){const info=appearanceInfo();if(!info?.editable||selected.some(locked))return;const before=copy(patches),b=info.rect,target=data.reference==='canvas'?{x:-scrollX,y:-scrollY,w:innerWidth,h:innerHeight}:rect(locate(selected[0]));const dx=action==='align-left'?target.x-b.x:action==='align-right'?target.x+target.w-b.x-b.w:action==='align-center'?target.x+target.w/2-b.x-b.w/2:0,dy=action==='align-top'?target.y-b.y:action==='align-bottom'?target.y+target.h-b.y-b.h:action==='align-middle'?target.y+target.h/2-b.y-b.h/2:0;appearanceTranslate(info,dx,dy);emit(before);return;}
  if(activeAppearance&&['left','right','up','down','geometry','transform','confirm'].includes(action)){if(selected.some(locked))return;const before=copy(patches),info=appearanceInfo();if(!info?.editable)return;if(action==='transform'){transformStart??=before;draw();return;}if(action==='confirm'){if(transformStart){const old=transformStart;transformStart=null;emit(old);}return;}if(action==='geometry'){const css=appearanceCSS();if(data.w!==undefined)css.width=Math.max(1,info.width*data.w/info.rect.w)+'px';if(data.h!==undefined)css.height=Math.max(1,info.height*data.h/info.rect.h)+'px';if(data.rotation!==undefined)css.rotate=data.rotation+'deg';apply();const after=appearanceInfo().rect;appearanceTranslate(info,(data.x===undefined?info.rect.x:data.x-scrollX)-after.x,(data.y===undefined?info.rect.y:data.y-scrollY)-after.y);}else{const n=data.shift?10:1;appearanceTranslate(info,action==='left'?-n:action==='right'?n:0,action==='up'?-n:action==='down'?n:0);}emit(before);return;}
  if(activeAppearance&&!['appearance-target','precision','select','select-keys','scope','tool','undo','redo','save','fit','actual','zoom-in','zoom-out','begin-adjust','end-adjust','cancel-adjust','flush','space','structure','layout-overlay','gradient-view','cancel','inspect-style','inspect-bindings'].includes(action)){if(action==='delete')send('source-command',{action:'delete'});else send('source-notice',{message:'请先选择对象整体，再执行图层操作'});return;}

  if(action==='inspect-style'){inspectStyles(data.key||selected[0],data.part===undefined?activeAppearance:data.part,data.property);return;}if(action==='inspect-bindings'){bindingReport(true);return;}if(action==='appearance-target'){const previous=activeAppearance;activeAppearance=['before','after'].includes(data.part)?data.part:null;if(previous!==activeAppearance)announce();else draw();return;}if(action==='precision'){precision=data.state;viewScale=data.zoom||viewScale;draw();return;}if(action==='select-keys'){selected=(data.keys||[]).filter(key=>locate(key)||patches[key]?.element?.kind==='group');announce();return;}
  if(action==='scope'){
   const restoring=Object.hasOwn(data,'restoreFrom');
   if(restoring&&data.restoreFrom!==scope)return;
   const next=data.key||null,targets=next?members(next).map(locate).filter(Boolean):[],group=patches[next]?.element?.kind==='group';
   if(next&&(textAddress(next)||!targets.length||locked(next)||!group&&!patches[next]?.design?.smart&&(!targets[0].querySelector(tags)&&!hasTextStructure(targets[0])))){
    if(!restoring)send('source-notice',{message:locked(next)?'此对象已锁定，请先解锁':'此对象没有可进入的元素子层'});
    return;
   }
   finishText();if(next){tool='cursor';editing=true;}scopeScroll.set(scope,{x:scrollX,y:scrollY});if(next&&next!==scope&&!scopeParents.has(next))scopeParents.set(next,scope);scope=next;activeAppearance=null;const el=targets[0];
   const child=group?el:el?.querySelector(tags)||el;selected=next&&child?[selector(child)]:[];
   if(scopeScroll.has(scope)){const saved=scopeScroll.get(scope);scrollTo(saved.x,saved.y);}else if(el){const r=rect(el);scrollTo(Math.max(0,scrollX+r.x+r.w/2-innerWidth/2),Math.max(0,scrollY+r.y+r.h/2-innerHeight/2));}
   tree();announce();send('source-scope',{key:scope,name:scope?(patches[scope]?.design?.name||el?.id||'对象内部'):'网页',bounds:scope?scopeBounds():null,restoring});return;
  }
  if(action==='image-content'){imageContentKey=data.active&&patches[selected[0]]?.element?.imageFill?selected[0]:null;if(imageContentKey){activeAppearance=null;tool='cursor';}announce();return;}
  if(action==='path-anchor'){if(styleRuleEditing||styleDesignSession||activeAppearance||selected.length!==1||locked(selected[0]))return;const info=anchorInfo(),path=currentPath();if(!info||!path?.commands){send('source-notice',{message:'先用A工具选择一个路径锚点；实时形状请先转换为路径'});return;}const before=copy(patches),beforeAnchor=copy(selectedAnchor);try{let commands;const operation=data.operation==='toggle'?(path.commands[info.index]?.type==='C'?'corner':'smooth'):data.operation;if(operation==='position')commands=pathEditor.moveAnchor(path.commands,info.index,data.x??info.x,data.y??info.y);else if(operation==='insert'){commands=pathEditor.insertAnchor(path.commands,info.index);selectedAnchor.index++;}else if(operation==='remove'){commands=pathEditor.removeAnchor(path.commands,info.index);selectedAnchor.index=Math.max(0,Math.min(info.index,commands.length-2));}else commands=pathEditor.setAnchorType(path.commands,info.index,operation);writePath(commands,path.native,info.path);if(!path.native)send('source-vector-preview',{patches:copy(patches)});emit(before);}catch(error){selectedAnchor=beforeAnchor;send('source-notice',{message:error.message});}return;}
  if(action==='preview-state'){for(const el of document.querySelectorAll('[data-studio-preview-state]'))el.removeAttribute('data-studio-preview-state');const el=locate(data.key);if(el&&['hover','pressed','focus','disabled'].includes(data.state))el.setAttribute('data-studio-preview-state',data.state);return;}
  if(action==='layout-overlay'){layoutOverlay=data.active==='compact'?'compact':!!data.active;draw();return;}
  if(action==='insert-quick'){
    if(!editing||styleRuleEditing||styleDesignSession||activeAppearance||selected.some(locked))return;
    const kind=data.kind;
    if(!['text','rect','rounded','ellipse'].includes(kind))return;
    // Use the actual source-draw patch/history pipeline.
    const w=kind==='text'?240:kind==='ellipse'?180:220;
    const h=kind==='text'?60:kind==='ellipse'?180:140;
    const area=scope?scopeBounds():{x:0,y:0,w:innerWidth,h:innerHeight};
    const count=Object.values(patches).filter(item=>item.element&&!item.design?.deleted).length;
    const offset=(count%5)*18;
    const x=area.x+Math.max(12,(area.w-w)/2)+offset;
    const y=area.y+Math.max(12,(area.h-h)/2)+offset;
    send('source-draw',{kind,rect:{x:x+scrollX,y:y+scrollY,w,h},direction:{x:w,y:h},autoEdit:kind==='text'});
    return;
   }
   if(action==='insert-layout'){
    if(styleRuleEditing||styleDesignSession||activeAppearance||selected.some(locked))return;
    const parent=selected.length===1?locate(selected[0]):document.body;
    if(!parent||parent.namespaceURI==='http://www.w3.org/2000/svg'||['img','input','video','canvas','iframe'].includes(parent.localName)){send('source-notice',{message:'请选择可容纳内容的HTML容器'});return;}
    if(data.kind==='link'){
     if(parent.closest('a,button')){send('source-notice',{message:'请先选中链接或按钮外的内容区，再插入站内链接'});return;}
     if(typeof data.href!=='string'||!/^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.html?$/i.test(data.href))return;
     const before=copy(patches),label=String(data.label||'站内链接').trim().slice(0,120)||'站内链接';
     const key=appendFlowBlock({parent:parent===document.body?undefined:selector(parent),tag:'a',name:label,attrs:{href:'/'+data.href},
      children:[{text:label}],css:{width:'fit-content',display:'inline-block'}});
     selected=[key];tool='cursor';emit(before,{action:'insert-layout',key,kind:'link'});return;
    }
    const before=copy(patches),kind=data.kind,grid=['columns','cards'].includes(kind),button=kind==='button'||kind==='secondary',tag=button?'button':kind==='paragraph'?'p':grid?'section':['header','footer','nav','section'].includes(kind)?kind:'section';
    const child=()=>({tag:'section',attrs:{},styles:{'min-width':'0','min-height':'100px',padding:'16px','background-color':'#eeeeee','border-radius':'8px'},children:[{tag:'p',attrs:{},styles:{margin:'0'},children:[{text:'双击编辑内容'}]}]});
    const key=appendFlowBlock({parent:parent===document.body?undefined:selector(parent),tag,name:({columns:'双栏',cards:'卡片网格',header:'页头',footer:'页脚',nav:'导航',section:'内容区',paragraph:'段落',button:'主按钮',secondary:'次按钮'})[kind]||'内容区',attrs:button?{type:'button'}:{},children:button?[{text:kind==='secondary'?'次按钮':'主按钮'}]:kind==='paragraph'?[{text:'双击编辑正文'}]:grid?Array.from({length:kind==='cards'?3:2},child):[],css:button?{width:'fit-content',padding:'8px 14px'}:kind==='paragraph'?{}:{
     'min-height':'120px',padding:'24px',display:grid?'grid':'block',...(grid?{'grid-template-columns':kind==='cards'?'repeat(auto-fit, minmax(min(100%, 220px), 1fr))':'repeat(2, minmax(0, 1fr))',gap:'24px'}:{})}});
    selected=[key];tool='cursor';emit(before,{action:'insert-layout',key,kind});return;
   }
  if(action==='resize-mode'){resizeMode=data.mode==='content'?'content':'bounds';announce();return;}
  if(action==='structure'){rawStructure=!!data.raw;tree();return;}
  if(action==='gradient-view'){gradientView=data.gradient;gradientTarget=data.target||'fill';gradientPath=data.path||0;draw();return;}
  if(action==='component-capture'){
   try{
    if(data.master){
     const root=locate(data.key),source=patches[data.key]?.element;
     if(!root||source?.kind!=='snapshot')throw Error('母版内容已不存在');
     const locators={};
     for(const key of Object.keys(patches)){
      if(key===data.key)continue;
      let node=textAddress(key)?textNode(key):locate(key);
      if(!node||node===root||!root.contains(node))continue;
      const path=[];
      while(node!==root){
       const parent=node.parentNode;
       path.unshift(Array.prototype.indexOf.call(parent.childNodes,node));
       node=parent;
      }
      locators[key]=path;
     }
     send('source-component-capture',{request:data.request,key:data.key,patch:locators});
     return;
    }
    const el=selected.length===1&&selected[0]===data.key?locate(data.key):null;
    if(!el||locked(data.key)||el.matches('html,body')||el.querySelector('script,style,iframe,object,embed,video,canvas,form,svg'))
     throw Error('请选择内容可独立复用的 HTML 容器');
    const model=captureNode(el,0,{n:0},data.siteRules,true);
    if(!model)throw Error('此对象不能保存为 HTML 组件');
    const box=rect(el);
    const patch={element:{kind:'snapshot',snapshot:model,w:el.offsetWidth||box.w,h:el.offsetHeight||box.h}};
    send('source-component-capture',{request:data.request,key:data.key,patch});
   }catch(error){send('source-component-capture',{request:data.request,key:data.key,error:error.message});}
   return;
  }
  if(action==='guided-measure-gap'){
   const el=locate(data.key);if(!el)return;
   const css=getComputedStyle(el);
   send('source-creation-gap',{key:data.key,column:css.columnGap,row:css.rowGap,request:data.request});
   return;
  }
  if(action==='begin-adjust'){adjustStart=copy(patches);return;}
  if(action==='end-adjust'){if(adjustStart){const before=adjustStart;adjustStart=null;emit(before);}return;}
  if(action==='cancel-adjust'){if(adjustStart){const before=adjustStart;adjustStart=null;restore(before);}return;}
  // A fresh iframe reports ready before its restored structure and selection.
  if(action==='native-move-tree'){structureTicket=data.ticket;scheduleTree();return;}
  if(action==='flush'){finishText();if(transformStart)command('confirm');bindingReport(true);send('source-flushed',{request:data.request});return;}
  if(action==='inspect-animation'){const el=roots()[0]?.el,animations=[];for(const a of [...new Set(roots().flatMap(x=>x.el.getAnimations({subtree:true})))]){const timing=a.effect.getTiming(),duration=Number(timing.duration);if(!Number.isFinite(duration))continue;const frames=a.effect.getKeyframes().map(f=>{const q={offset:f.computedOffset??f.offset};for(const key of ['transform','opacity','color','backgroundColor','translate','rotate','scale'])if(f[key]!==undefined)q[key]=key==='opacity'?Number(f[key]):f[key];return q;});if(frames.length>=2&&frames.length<=60)animations.push({target:selector(a.effect.target),targetName:a.effect.target.id||a.effect.target.localName,name:a.animationName||'关键帧动画',trigger:'load',duration,delay:Math.max(0,Number(timing.delay)||0),easing:['linear','ease','ease-in','ease-out','ease-in-out'].includes(timing.easing)?timing.easing:'ease',iterations:timing.iterations===Infinity?'infinite':Math.max(1,timing.iterations),direction:timing.direction==='alternate'?'alternate':'normal',frames});}if(!animations.length&&el){const css=getComputedStyle(el),props=css.transitionProperty.split(',').map(p=>p.trim()),durations=css.transitionDuration.split(',').map(v=>parseFloat(v)*(v.trim().endsWith('ms')?1:1000));props.forEach((property,i)=>{const duration=durations[i%durations.length];if(!duration||!['all','opacity','transform','color','background-color'].includes(property))return;const names=property==='all'?['opacity','transform']:[property],f={};for(const name of names)f[name==='background-color'?'backgroundColor':name]=name==='opacity'?Number(css.getPropertyValue(name)):css.getPropertyValue(name);animations.push({target:selector(el),targetName:el.id||el.localName,name:'CSS 过渡 · 设置结束值',trigger:'hover',duration,delay:0,easing:'ease',iterations:1,direction:'normal',frames:[{offset:0,...f},{offset:1,...f}]});});}send('source-animations',{animations});return;}
  if(action==='animation-control'){const list=[...new Set(roots().flatMap(x=>x.el.getAnimations({subtree:true})))];manualPlayback=true;for(const a of list){if(data.control==='play'){a.currentTime=0;a.play();}else{a.pause();if(data.control==='seek')a.currentTime=(Number(a.effect.getTiming().delay)||0)+(Number(a.effect.getTiming().duration)||1000)*Math.min(1-1e-9,Math.max(0,data.progress));}}animationTick();return;}
  if(action==='convert-svg'){const el=locate(selected[0]);if(el?.localName==='svg'){const clone=el.cloneNode(true),originals=[el,...el.querySelectorAll('*')],copies=[clone,...clone.querySelectorAll('*')];copies.forEach((node,i)=>{const css=getComputedStyle(originals[i]);for(const prop of ['fill','stroke','stroke-width','fill-opacity','stroke-opacity','stroke-linecap','stroke-linejoin'])node.setAttribute(prop,css.getPropertyValue(prop).replace(/url\(["']?[^)]*#([^"')]+)["']?\)/g,'url(#$1)'));});const r=rect(el);send('source-svg-convert',{selector:selected[0],svg:clone.outerHTML,rect:{x:r.x+scrollX,y:r.y+scrollY,w:r.w,h:r.h}});}return;}
  if(action==='space'){space=!!data.active;return;}
  if(action==='cycle-shape'){const tools=['rect','rounded','ellipse','line','polygon'];tool=tools[(tools.indexOf(tool)+1)%tools.length];announce();return;}
  if(action==='duplicate'){try{copyLayers();send('source-command',{action:'paste-in-place'});}catch(error){send('source-notice',{message:error.message});}return;}
  if(action==='copy'||action==='cut'){if(!selected.length){send('source-notice',{message:'先选择要复制的图层'});return;}try{clipboard=copyLayers();if(action==='cut')command('delete');}catch(error){send('source-notice',{message:error.message});}return;}
  if(['paste','paste-in-place'].includes(action)&&!data.payload){send('source-command',{action});return;}
  if(action==='rename'&&!data.name){send('source-command',{action});return;}
  if(action==='restore-scroll'){
   if(Number.isFinite(data.x)&&Number.isFinite(data.y))scrollTo({left:Math.max(0,data.x),top:Math.max(0,data.y),behavior:'instant'});
   return;
  }
  if(action==='tool'){maskEditKey=null;creationRegionTool=false;if(data.tool!=='cursor')imageContentKey=null;if(transformStart)command('confirm');tool=data.tool;pen=[];announce();return;}
  if(action==='select'&&data.nativeId){
   const token=data.nativeId,el=typeof token==='string'&&/^[-a-z0-9]{1,90}$/i.test(token)?locate('[data-studio-node="'+token+'"]'):null;
   if(!el){selected=[];announce();send('source-notice',{message:'原节点绑定已变化，请在图层中重新选择'});return;}
   data={...data,key:selector(el)};
  }
  if(action==='select'){if(data.key!==selected[0]){activeAppearance=null;imageContentKey=null;}if(!locate(data.key)&&patches[data.key]?.element?.kind!=='group'||textAddress(data.key)&&!textNode(data.key)){selected=[];announce();send('source-notice',{message:'目标已不存在，请在结构中重新选择'});return;}if(styleDesignSession){const el=locate(data.key),r=el?.getBoundingClientRect();if(r&&(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth))el.scrollIntoView({block:'center',inline:'nearest'});}selected=data.add?(selected.includes(data.key)?selected.filter(k=>k!==data.key):[...selected,data.key]):[data.key];if(Object.hasOwn(data,'part')){const el=selected.length===1&&locate(selected[0]);activeAppearance=el&&['before','after'].includes(data.part)&&!textAddress(selected[0])&&readAppearance(el).some(item=>item.part===data.part)?data.part:null;}if(data.editPath===true&&selected.length===1&&!locked(selected[0])&&!styleRuleEditing&&!activeAppearance){
   const element=patches[selected[0]]?.element, node=locate(selected[0]);
   if((element?.kind==='vector'&&!element.shape)||(rawSVG(node)&&native.path(node)?.length)){tool='path';pen=[];}
  }
  if(styleDesignSession&&tool==='gradient'&&rawSVG(locate(selected[0])))tool='cursor';announce(true,data.selectionTicket);return;}
  if(action==='deselect'){selected=[];announce();return;}
  if(action==='select-all'){selected=[...document.body.children].filter(el=>!el.closest('[data-studio-ui]')&&el.matches(tags)).map(selector);announce();return;}
  if(action==='transform'){if(!selected.length||selected.some(locked))return;transformStart??=copy(patches);tool='cursor';announce();return;}
  if(action==='cancel'){if(maskEditKey&&!gesture){maskEditKey=null;draw();return;}if(creationRegionTool&&!gesture){creationRegionTool=false;drawLayoutDrop(null);draw();send('source-creation-feedback',{message:'已取消绘制，可按 F 重新开始。'});return;}if(imageContentKey&&!gesture){imageContentKey=null;announce();return;}if((styleRuleEditing||styleDesignSession)&&(gesture||transformStart))send('source-style-cancel');snapLines=[];distanceHint=null;if(gesture?.kind==='guide'){send('source-guide',{cancel:true});gesture=null;draw();return;}if(textEdit){finishText(true);return;}if(gesture?.kind==='layout-structure'||gesture?.tool==='layout-region'){gesture=null;drawLayoutDrop(null);draw();}else if(gesture){restore(gesture.before);gesture=null;}else if(transformStart){const old=transformStart;transformStart=null;restore(old);}
   else if(pen.length){pen=[];announce();}
   else if(activeAppearance){activeAppearance=null;announce();}
   else if(scope){command('scope',{key:scopeParents.get(scope)||null});}
   else{selected=[];announce();}return;}
  if(action==='confirm'){if(pen.length>1){send('source-draw',{kind:'pen',points:pen});pen=[];draw();}if(transformStart){const before=transformStart;transformStart=null;emit(before);}return;}
  if(['undo','redo','save','fit','actual','zoom-in','zoom-out'].includes(action)){finishText();if(action==='save'&&transformStart)command('confirm');if(action==='undo'&&transformStart){command('cancel');return;}send('source-command',{action});return;}
  const before=copy(patches),items=snapshots();if(!items.length&&!['add','group','locked','hidden','rename','ungroup','delete','smart','paste','paste-in-place','reorder','replace-svg','label'].includes(action))return;
  if(action==='geometry'&&selected.some(k=>textAddress(k))){send('source-notice',{message:'请通过文本内容或SVG原始属性编辑此节点'});return;}if(action==='geometry'){
   const b=bounds();if(!b)return;
   if(['w','h','x','y','rotation','scaleX','scaleY'].some(k=>data[k]!==undefined&&!Number.isFinite(data[k]))||['w','h'].some(k=>data[k]!==undefined&&data[k]<=0)||['scaleX','scaleY'].some(k=>data[k]===0))return;
   if(selected.some(locked))return;
   const nativeFrame=selected.length===1&&frameToolsVisible()?locate(selected[0]):null;
   if(nativeFrame&&!contentResize()&&(data.w!==undefined||data.h!==undefined)&&['x','y','rotation','scaleX','scaleY'].every(k=>data[k]===undefined)){
    const css=getComputedStyle(nativeFrame),key=selected[0],patch=patches[key]??={};
    if(['static','relative'].includes(css.position)&&!hasTransform(css)&&!['x','y','width','height','rotation','scaleX','scaleY'].some(k=>patch.design?.[k]!==undefined)){
     const own=patch.css??={},number=(value,extra)=>Math.max(1,Math.round((value-extra)*100)/100)+'px',extra=axis=>css.boxSizing==='border-box'?0:(parseFloat(css['padding'+axis[0]])||0)+(parseFloat(css['padding'+axis[1]])||0)+(parseFloat(css['border'+axis[0]+'Width'])||0)+(parseFloat(css['border'+axis[1]+'Width'])||0);
     if(data.w!==undefined){const field=own.width==='100%'&&/^[\d.]+px$/.test(own['max-width']||'')?'max-width':'width';own[field]=number(data.w,extra(['Left','Right']));}
     if(data.h!==undefined)own.height=number(data.h,extra(['Top','Bottom']));
     emit(before);return;
    }
   }
   const anchor=styleDesignSession?[0,0]:data.anchor,reference=referencePoint(b,anchor),rx=data.w===undefined?1:Math.max(.02,data.w/b.w),ry=data.h===undefined?1:Math.max(.02,data.h/b.h);
   const targetReference={x:data.x===undefined?reference.x:data.x-scrollX,y:data.y===undefined?reference.y:data.y-scrollY};
   const targetX=b.x,targetY=b.y;
   for(const item of items){if(data.w!==undefined||data.h!==undefined)resizeItem(item,rx,ry,data.w!==undefined,data.h!==undefined);if(data.rotation!==undefined)design(item.key).rotation=styleDesignSession?data.rotation-(parseFloat(styleDesignBase?.rotate)||0)+(item.design.rotation||0):data.rotation;if(data.scaleX!==undefined)design(item.key).scaleX=signedScale(data.scaleX);if(data.scaleY!==undefined)design(item.key).scaleY=signedScale(data.scaleY);}
   apply();for(const item of items){const r=rect(item.el);let dx,dy;if(!contentResize()){dx=targetX+(item.rect.x-b.x)*rx-r.x;dy=targetY+(item.rect.y-b.y)*ry-r.y;}else{const cx=targetX+(item.rect.x+item.rect.w/2-b.x)*rx,cy=targetY+(item.rect.y+item.rect.h/2-b.y)*ry;dx=cx-r.x-r.w/2;dy=cy-r.y-r.h/2;}if(Math.abs(dx)>.005||Math.abs(dy)>.005)translate(item.el,item.key,dx,dy,item.design);}
   apply();const after=bounds();if(after){const point=referencePoint(after,anchor),dx=targetReference.x-point.x,dy=targetReference.y-point.y;if(Math.abs(dx)>.005||Math.abs(dy)>.005)for(const item of items)translate(item.el,item.key,dx,dy,copy(design(item.key)));}
  }
  if(action==='layout-mode'){for(const item of items){const p=patches[item.key]??={};(p.css??={}).position=data.mode==='free'?'absolute':'static';if(data.mode==='free'){design(item.key).width=item.box.w-item.box.extraX;design(item.key).height=item.box.h-item.box.extraY;}else{delete p.design?.x;delete p.design?.y;}}apply();if(data.mode==='free')for(const item of items){const r=rect(item.el);translate(item.el,item.key,item.rect.x-r.x,item.rect.y-r.y,item.design);}emit(before);return;}
  if(action==='reset-size'){for(const item of items){const d=design(item.key);for(const key of ['width','height','scaleX','scaleY'])delete d[key];for(const key of ['width','height','min-width','max-width','min-height','max-height'])if(patches[item.key].css)delete patches[item.key].css[key];}apply();for(const item of items){const r=rect(item.el);translate(item.el,item.key,item.rect.x-r.x,item.rect.y-r.y,item.design);}}
  if(action==='smart'){const targets=data.value===false?selected.filter(key=>patches[key]?.design?.smart):selected.filter(key=>!locked(key));if(!targets.length&&data.value===false&&patches[scope]?.design?.smart)targets.push(scope);for(const key of targets)if(!locked(key))design(key).smart=data.value??true;if(data.value===false&&targets.includes(scope)){command('scope',{key:scopeParents.get(scope)||null});selected=targets;}if(!targets.length){send('source-notice',{message:data.value===false?'当前对象没有智能对象封装':'请选择可封装的对象'});return;}}
  if(action==='delete'){
   const remove=(key,seen=new Set())=>{if(seen.has(key)||locked(key))return;seen.add(key);const e=patches[key]?.element;if(e?.kind==='group')for(const k of e.members)remove(k,seen);if(e)delete patches[key];else design(key).deleted=true;for(const p of Object.values(patches))if(p.element?.kind==='group')p.element.members=p.element.members.filter(k=>k!==key);};
   for(const key of selected)remove(key);selected=[];
  }
  if(action==='paste'||action==='paste-in-place')pasteLayers(data.payload,action==='paste-in-place');
  if(action==='duplicate'){
   try{pasteLayers(copyLayers(),true);}catch(error){send('source-notice',{message:error.message});}
  }
  if(action==='group'){selected=selected.filter(key=>!selected.some(other=>other!==key&&(members(other).includes(key)||locate(other)?.contains(locate(key)))));
   const id=crypto.randomUUID(),key='@group:'+id;
   for(const p of Object.values(patches))if(p.element?.kind==='group')p.element.members=p.element.members.filter(k=>!selected.includes(k));
   patches[key]={element:{kind:'group',id,members:[...selected]},design:{name:'组'}};selected=[key];
  }
  if(action==='ungroup'){const next=[];for(const key of selected){const e=patches[key]?.element;if(e?.kind==='group'){next.push(...e.members);for(const p of Object.values(patches))if(p.element?.kind==='group'&&p.element.members.includes(key))p.element.members=p.element.members.flatMap(k=>k===key?e.members:[k]);delete patches[key];}else next.push(key);}selected=next;}
  if(action==='label'){for(const key of selected){if(data.color)design(key).label=data.color;else delete design(key).label;}emit(before);return;}
  if(action==='hidden'||action==='locked'||action==='rename')for(const key of (data.key?[data.key].filter(key=>lastTree.some(node=>node.key===key)):selected)){const d=design(key);if(action==='rename')d.name=data.name;else{d[action]=data.value??!d[action];if(action==='hidden'&&d.hidden===false&&patches[key]?.css?.display==='none')delete patches[key].css.display;}}
  if(action==='replace-svg'){design(data.source).deleted=true;const e=data.element,key='[data-studio-added="'+e.id+'"]';patches[key]={element:e,design:{name:data.name,z:Math.max(10000,...Object.values(patches).map(p=>p.design?.z||0))+1}};selected=[key];tool='path';}
  if(action==='add'){const e=data.element;if(data.placement==='center'&&scope){const b=scopeBounds();if(b){const factor=Math.min(1,Math.max(1,b.w-24)/e.w,Math.max(1,b.h-24)/e.h);e.w*=factor;e.h*=factor;e.x=b.x+scrollX+(b.w-e.w)/2;e.y=b.y+scrollY+(b.h-e.h)/2;}}const key=`[data-studio-added="${e.id}"]`,parent=patches[selected[0]]?.element?.kind==='group'?selected[0]:groupParent(selected[0]);const patch={element:e,design:{z:Math.max(10000,...Object.values(patches).map(p=>p.design?.z||0))+1,name:data.name||e.kind}};if(!placeInScope(patch))return;patches[key]=patch;if(parent)patches[parent].element.members.push(key);else if(patches[scope]?.element?.kind==='group')patches[scope].element.members.push(key);selected=[key];tool='cursor';}
  if(action==='reparent'){
   const {key,target}=data;
   // A group move must never silently mutate a locked destination or create a cycle.
   // Reject unknown/ambiguous sources before touching any member array.
   const sourceExists=typeof key==='string'&&(!!patches[key]||!!locate(key));
   const destination=typeof target==='string'?patches[target]:null;
   const destinationMembers=destination?.element?.kind==='group'?destination.element.members:null;
   if(!sourceExists||!Array.isArray(destinationMembers)||key===target){send('source-notice',{message:'请选择存在的图层和目标文件夹'});return;}
   if(locked(key)||locked(target)){send('source-notice',{message:'源图层或目标文件夹已锁定，无法移动'});return;}
   let ancestor=target;const visited=new Set();
   while(ancestor&&!visited.has(ancestor)){if(ancestor===key){send('source-notice',{message:'不能将文件夹移动到自身或子文件夹'});return;}visited.add(ancestor);ancestor=groupParent(ancestor);}
   if(ancestor||members(key).includes(target)||locate(key)?.contains(locate(target))){send('source-notice',{message:'无法安全确定目标层级，已取消移动'});return;}
   if(groupParent(key)===target)return; // No-op: avoid a spurious history entry.
   for(const p of Object.values(patches))if(p.element?.kind==='group')p.element.members=p.element.members.filter(k=>k!==key);
   patches[target].element.members.push(key);
  }
  if(['left','right','up','down'].includes(action)){const amount=data.shift?10:1;for(const item of items)translate(item.el,item.key,action==='left'?-amount:action==='right'?amount:0,action==='up'?-amount:action==='down'?amount:0,item.design);}
  if(['forward','backward','bring-front','send-back','reorder'].includes(action)){
   tree();const incoming=action==='reorder'?(data.keys||[data.key]):selected,keys=incoming.filter(key=>!incoming.some(other=>other!==key&&(members(other).includes(key)||locate(other)?.contains(locate(key))))),moving=lastTree.filter(n=>keys.includes(n.key)).map(n=>n.key);if(!moving.length||moving.some(locked))return;
   let target=data.target,mode=data.mode;const first=lastTree.find(n=>n.key===moving[0]);
   if(action!=='reorder'){const siblings=lastTree.filter(n=>n.parent===first.parent),indexes=siblings.map((n,i)=>moving.includes(n.key)?i:-1).filter(i=>i>=0);if(lastTree.some(n=>moving.includes(n.key)&&n.parent!==first.parent)){send('source-notice',{message:'跨容器图层请拖入同一文件夹后整体排序'});return;}const index=action==='bring-front'?0:action==='send-back'?siblings.length-1:action==='forward'?Math.min(...indexes)-1:Math.max(...indexes)+1;target=siblings[index]?.key;mode=['forward','bring-front'].includes(action)?'before':'after';}
   if(!target||moving.includes(target))return;const targetRow=lastTree.find(n=>n.key===target);if(!targetRow)return;const parent=mode==='inside'?target:groupParent(target)||null;
   if(mode==='inside'&&patches[target]?.element?.kind!=='group')return;
   // Dropping into a locked folder must not bypass the normal edit lock via the layer tree.
   if((parent&&locked(parent))||(mode==='inside'&&locked(target))){send('source-notice',{message:'目标文件夹已锁定，无法移动图层'});return;}
   for(const key of moving){if(members(key).includes(target)||locate(key)?.contains(locate(target))){send('source-notice',{message:'不能把图层移入自己的子层'});return;}for(let p=target,seen=new Set();p&&!seen.has(p);p=groupParent(p)){if(p===key)return;seen.add(p);}}
   let siblings=lastTree.filter(n=>!moving.includes(n.key)&&(parent?n.parent===parent:n.parent===targetRow.parent)).map(n=>n.key),index=mode==='inside'?0:siblings.indexOf(target)+(mode==='after'?1:0);if(index<0)index=0;siblings.splice(index,0,...moving);
   for(const p of Object.values(patches))if(p.element?.kind==='group')p.element.members=p.element.members.filter(k=>!moving.includes(k));if(parent)patches[parent].element.members=siblings;
   const top=Math.max(10000,...Object.values(patches).map(p=>p.design?.z||0))+siblings.length+1;siblings.forEach((key,i)=>{design(key).z=top-i;for(const child of members(key))if(child!==key)design(child).z=top-i;});selected=moving;
  }
  if(action==='distribute'||action.startsWith('align-')){
   const keys=selected.filter(key=>!selected.some(other=>other!==key&&(members(other).includes(key)||locate(other)?.contains(locate(key))))),entities=keys.map(key=>({key,...bounds([key])})).filter(item=>item.w&&item.h&&!locked(item.key));
   if(action==='distribute'){if(entities.length<2)return;for(const item of precisionGeometry('distribute',{items:entities,axis:data.axis,gap:data.gap})){const start=entities.find(e=>e.key===item.key);for(const root of roots([item.key]))translate(root.el,root.key,item.x-start.x,item.y-start.y,copy(patches[root.key]?.design||{}));}}
   else{const b=data.reference==='canvas'?{x:-scrollX,y:-scrollY,w:innerWidth,h:innerHeight}:data.reference==='key'?bounds([data.key||selected.at(-1)]):bounds();if(!b)return;for(const item of entities){const dx=action==='align-left'?b.x-item.x:action==='align-right'?b.x+b.w-item.x-item.w:action==='align-center'?b.x+b.w/2-item.x-item.w/2:0,dy=action==='align-top'?b.y-item.y:action==='align-bottom'?b.y+b.h-item.y-item.h:action==='align-middle'?b.y+b.h/2-item.y-item.h/2:0;for(const root of roots([item.key]))translate(root.el,root.key,dx,dy,copy(patches[root.key]?.design||{}));}}
  }
  if(data.silent){apply();announce();scheduleTree();}else emit(before);
  if(action==='add'&&data.autoEdit&&editing&&data.element.kind==='text')editText(locate(selected[0]));
 }
 document.addEventListener('pointerdown',e=>{
  if(creationRegionTool||creationHandle)send('source-creation-engaged');
  if(sampleColorRequest&&e.button===0){
   e.preventDefault();e.stopImmediatePropagation();
   const request=sampleColorRequest,mode=sampleMode;sampleColorRequest=null;sampleMode='color';
   delete document.documentElement.dataset.studioSampling;
   const source=e.target instanceof Element?e.target:null;
   const eventType=mode==='style'?'source-style-sample':'source-color-sample';
   const fail=error=>send(eventType,{request,error});
   if(!source||source.closest('[data-studio-ui]')){fail('请选择网页中的可见对象');return;}
   if(mode==='style'){
    const original=source.closest('[data-studio-added]');
    if(!original){fail('完整样式吸取仅支持 Webcraft 可编辑的矢量图层；网页对象可使用实色吸管');return;}
    send('source-style-sample',{request,key:selector(original)});
    return;
   }
   if(source.closest('img,video,canvas,iframe,svg image')){fail('图片与视频像素请使用颜色面板的系统屏幕取色；画布吸管只读取实色样式');return;}
   const svg=source.closest('path,rect,circle,ellipse,line,polygon,polyline');
   const isShape=svg?.namespaceURI==='http://www.w3.org/2000/svg';
   if(isShape){
    const css=getComputedStyle(svg),color=css.fill!=='none'?css.fill:css.stroke;
    if(!color||color==='none'||/url\s*\(/i.test(color)){fail('该图形使用渐变或不可读取的填充，请吸取纯色区域');return;}
    const factor=(css.fill!=='none'?Number(css.fillOpacity):Number(css.strokeOpacity))*Number(css.opacity);
    send('source-color-sample',{request,color,opacity:Number.isFinite(factor)?Math.min(1,Math.max(0,factor)):1,source:'svg'});
    return;
   }
   const textLike=source.matches('p,span,a,label,button,h1,h2,h3,h4,h5,h6,strong,em,small,li');
   if(textLike){
    send('source-color-sample',{request,color:getComputedStyle(source).color,opacity:1,source:'text'});return;
   }
   let color=null,element=source;
   while(element&&element!==document.documentElement){
    const style=getComputedStyle(element),background=style.backgroundColor;
    const alpha=/rgba\([^)]*,\s*(0(?:\.0+)?)\s*\)$/.test(background)?0:1;
    if(style.backgroundImage!=='none'&&alpha===0){fail('这个区域是渐变或图像背景，不能当作纯色吸取');return;}
    if(background!=='transparent'&&alpha!==0){color=background;break;}
    element=element.parentElement;
   }
   if(!color){fail('此区域没有可确定的实色背景，请选择文字或有填充的形状');return;}
   send('source-color-sample',{request,color,opacity:1,source:'background'});
   return;
  }
  if(e.button!==0||textEdit)return;
  if(!editing&&liveSelecting&&e.altKey&&!space){
   const key=pick(e.target,true);if(!key)return;
   e.preventDefault();e.stopImmediatePropagation();selected=[key];activeAppearance=null;imageContentKey=null;announce(true);return;
  }
  if(!editing&&!space)return;const target=e.composedPath()[0],drawingTool=['text','rect','rounded','ellipse','line','polygon'].includes(tool),handle=drawingTool?null:target?.dataset?.handle;if(target?.dataset?.guideId){const guide=precision.guides.find(g=>g.id===target.dataset.guideId);if(guideClick?.id===guide.id&&performance.now()-guideClick.time<450&&Math.hypot(e.clientX-guideClick.x,e.clientY-guideClick.y)<4/viewScale){guideClick=null;send('source-guide',{id:guide.id,remove:true});e.preventDefault();e.stopImmediatePropagation();return;}gesture={kind:'guide',id:guide.id,axis:guide.axis,point:{x:e.clientX,y:e.clientY},before:copy(patches)};document.documentElement.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();return;}
  if(target?.hasAttribute?.('data-frame-split-canvas')||!handle&&!drawingTool&&e.target.closest?.('[data-studio-ui]'))return;e.preventDefault();e.stopImmediatePropagation();
  // Focus inside the iframe without scrolling the host's transformed artboard.
  // Window.focus() can scroll the outer overflow viewport to the unscaled frame.
  if(!document.hasFocus()){const body=document.body,had=body.hasAttribute('tabindex');if(!had)body.setAttribute('tabindex','-1');try{body.focus({preventScroll:true});}finally{if(!had)body.removeAttribute('tabindex');}}
  const before=copy(patches),point={x:e.clientX,y:e.clientY};if(styleDesignSession)styleDesignBase=styleBase();
  if(space||tool==='hand'){gesture={kind:'pan',point,before};return;}
  if(tool==='zoom'){send('source-zoom',{direction:e.altKey?-1:1,x:e.clientX,y:e.clientY});return;}
  if(creationRegionTool){
   const parent=creationRegionParent,free=creationQuick&&e.altKey;
   if(free&&!frameFreeOrigin(parent)){send('source-notice',{message:'此处无法自由定位。请在空白网页或有定位基准的区域内绘制。'});return;}
   const plan=creationInsertion(parent,point,'draft');
   gesture={kind:'draw',tool:'layout-region',point,before,parent,plan,free};
   if(!free)drawLayoutDrop(plan,point.x,point.y);
   draw();return;
  }
  if(imageContentKey===selected[0]&&imageContentKey&&!space&&tool==='cursor'&&(handle?.startsWith('image-fill')||locate(imageContentKey)?.contains(e.target))){const image=imageContent();if(!image||locked(selected[0]))return;gesture={kind:handle==='image-fill-scale'?'image-fill-scale':'image-fill-move',before,point,key:selected[0],matrix:image.matrix.inverse(),box:image.box,viewBox:image.viewBox,fill:copy(image.element.imageFill)};return;}
  if(handle==='point'||handle==='native-point'){const commands=handle==='native-point'?native.path(locate(selected[0])):patches[selected[0]]?.element?.vector?.paths[Number(target.dataset.path)]?.commands,c=commands?.[Number(target.dataset.command)],pair=Number(target.dataset.pair);selectedAnchor={key:selected[0],path:Number(target.dataset.path)||0,index:c?.type==='C'&&pair===0?Math.max(0,Number(target.dataset.command)-1):Number(target.dataset.command)};send('source-path-anchor',{anchor:anchorInfo()});}
  if(handle){if(styleDesignSession&&!styleDesignKeys.includes(selected[0]))return;if(selected.some(locked))return;if(styleRuleEditing&&(handle==='rotate'||handle==='point'||handle.startsWith('native-')||handle==='corner'||rawSVG(locate(selected[0])))){send('source-notice',{message:'此操作修改实例几何，请先返回实例；共享规则可使用CSS参数调整'});return;}if(['e','s','se'].includes(handle)&&frameToolsVisible()&&!contentResize()){
   const key=selected[0],el=locate(key),css=getComputedStyle(el),own=patches[key]?.css||{};
   if(['static','relative'].includes(css.position)&&!hasTransform(css)){
    const widthProperty=own.width==='100%'&&/^[\d.]+px$/.test(own['max-width']||'')?'max-width':'width';
    gesture={kind:'frame-resize',handle,before,point,key,bounds:rect(el),widthProperty,width:parseFloat(css.width),height:parseFloat(css.height)};return;
   }
  }
  if(handle==='visual-mask-move'){
   const key=maskEditKey,el=key&&locate(key);if(!el||!patches[key]?.visualMask?.enabled||localLayout)return;
   gesture={kind:'visual-mask-move',before,point,key,position:[...(patches[key].visualMask.position||[0,0])],matrix:elementMatrix(el).inverse(),captured:true};document.documentElement.setPointerCapture(e.pointerId);return;
  }
  if(handle==='layout-structure'){const source=structureSource(selected[0]);if(source){gesture={kind:'layout-structure',source,point,before,captured:true};document.documentElement.setPointerCapture(e.pointerId);}else send('source-notice',{message:'对象当前不能安全调整结构，请重新选择'});return;}if(handle==='layout-grid-track'){
   const key=selected[0],el=locate(key),css=el&&getComputedStyle(el);
   if(!el||!css)return;const axis=target.dataset.gridAxis==='row'?'row':'column',property=axis==='row'?'grid-template-rows':'grid-template-columns';const measured=axis==='row'?css.gridTemplateRows:css.gridTemplateColumns,source=patches[key]?.css?.[property]||measured;
   const boundary=Number(target.dataset.gridBoundary),info=gridTracks.describe(source,measured);
   if(!info.safePairs[boundary])return;
   if(creationHandle!=='layout-grid-track'&&(!patches[key]?.css?.[property]||info.inherited)&&!confirm('此操作会覆盖当前对象的原有网格轨道规则（生成局部 CSS 修改），可能影响其他屏幕宽度。可以撤销。继续吗？'))return;
   gesture={kind:'layout-grid-track',before,point,key,boundary,axis,property,source,measured,matrix:elementMatrix(el).inverse(),captured:true};document.documentElement.setPointerCapture(e.pointerId);return;
  }if(handle==='layout-gap'||handle==='layout-padding'){
   const el=locate(selected[0]),property=target.dataset.layoutProperty;
   if(!el||!property)return;gesture={kind:handle,before,point,key:selected[0],property,value:parseFloat(getComputedStyle(el).getPropertyValue(property))||0,matrix:elementMatrix(el).inverse(),captured:true};document.documentElement.setPointerCapture(e.pointerId);return;
  }if(handle==='css-radius'){gesture={kind:'css-radius',before,point,key:selected[0],radius:parseFloat(getComputedStyle(locate(selected[0])).borderTopLeftRadius)||0,matrix:elementMatrix(locate(selected[0])).inverse()};return;}if(activeAppearance&&!handle.startsWith('gradient-')){beginAppearance(handle==='rotate'?'rotate':'resize',point,before,handle);return;}if(handle==='native-point'||handle==='native-corner'){const el=locate(selected[0]);gesture={kind:handle,point,before,key:selected[0],matrix:el.getScreenCTM().inverse(),commands:native.path(el),command:Number(target.dataset.command),pair:Number(target.dataset.pair),rx:parseFloat(getComputedStyle(el).rx)||0,box:el.getBBox()};return;}if(handle==='polygon-sides'){gesture={kind:'polygon-sides',before,point,key:selected[0],sides:patches[selected[0]].element.shape.sides};return;}if(handle==='corner'){const key=selected[0],el=locate(key);gesture={kind:'corner',before,point,key,corner:Number(target.dataset.corner),matrix:el.querySelector('svg').getScreenCTM().inverse()};return;}if(handle.startsWith('gradient-')){const key=selected[0],el=locate(key),g=selectedGradient(key);gesture={kind:'gradient-handle',before,point,key,handle,gradient:copy(g),matrix:gradientBox(el).matrix.inverse(),w:gradientBox(el).w,h:gradientBox(el).h};return;}if(handle==='point'){const el=locate(selected[0]),pi=Number(target.dataset.path);gesture={kind:'point',before,point,key:selected[0],path:pi,command:Number(target.dataset.command),pair:Number(target.dataset.pair),matrix:el.querySelector(`[data-vector-path="${pi}"]`).getScreenCTM().inverse()};return;}const b=bounds();gesture={kind:handle==='rotate'?'rotate':'resize',handle,before,point,bounds:b,items:snapshots(),angle:Math.atan2(point.y-b.y-b.h/2,point.x-b.x-b.w/2)};return;}
  if(styleRuleEditing&&!['cursor','gradient','hand','zoom'].includes(tool)){send('source-notice',{message:'请先返回实例，再绘制或编辑结构'});return;}if(['rect','rounded','ellipse','line','polygon','text'].includes(tool)){gesture={kind:'draw',tool,point,before};return;}
  if(tool==='pen'){const p={x:e.clientX+scrollX,y:e.clientY+scrollY};if(pen.length>2&&Math.hypot(p.x-pen[0].x,p.y-pen[0].y)<8){send('source-draw',{kind:'pen',points:pen,closed:true});pen=[];draw();return;}pen.push({...p,in:{...p},out:{...p}});gesture={kind:'pen',point,before};draw();send('source-command',{action:'pen-point',count:pen.length});return;}
  if(maskEditKey)maskEditKey=null;
  const pseudoHit=activeAppearance&&appearanceInfo()?.rect;const key=pseudoHit&&point.x>=pseudoHit.x&&point.x<=pseudoHit.x+pseudoHit.w&&point.y>=pseudoHit.y&&point.y<=pseudoHit.y+pseudoHit.h?selected[0]:pick(e.target,e.ctrlKey||e.metaKey);if(activeAppearance&&key===selected[0]){if(tool==='gradient')gesture={kind:'gradient',point,before,bounds:appearanceInfo().rect,geometry:gradientBox(locate(selected[0]))};else beginAppearance('move',point,before);announce();return;}if(activeAppearance)activeAppearance=null;
  if(tool==='gradient'){if(key&&!selected.includes(key))selected=[key];if(selected.length&&!selected.some(locked))gesture={kind:'gradient',point,before,bounds:bounds(),geometry:gradientBox(locate(selected[0]))};announce();return;}
  if(key&&tool==='cursor'&&!activeAppearance&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!styleRuleEditing&&selected.length>0&&!selected.includes(key)&&selected.some(k=>k!==scope&&!locked(k)&&members(k).some(member=>locate(member)?.contains(locate(key))))){const source=selected.length===1&&structureSource(selected[0]);gesture={kind:'select-or-move',key,before,point,source:source?.automatic?source:null,items:snapshots(),bounds:bounds()};return;}
  if(key){if(styleDesignSession&&!styleDesignKeys.includes(key)){selected=[key];announce(true);return;}if(styleRuleEditing){selected=[key];announce(true);return;}if(e.shiftKey&&!selected.includes(key)){selected=[...selected,key];announce();return;}if(!selected.includes(key))selected=[key];announce(true);if(selected.some(k=>locked(k)||textAddress(k)))return;const source=tool==='cursor'&&selected.length===1&&!styleDesignSession&&!activeAppearance&&!transformStart&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&structureSource(key);if(source?.automatic){gesture={kind:'layout-structure',source,point,before};return;}gesture={kind:'move',before,point,items:snapshots(),bounds:bounds(),shiftToggle:e.shiftKey?key:null};if(e.altKey&&!styleDesignSession){try{pasteLayers(copyLayers(false),true);apply();announce();tree();gesture={kind:'move',before,point,items:snapshots(),bounds:bounds()};}catch(error){send('source-notice',{message:error.message});}}return;}
  if(!e.shiftKey)selected=[];gesture={kind:'marquee',point,before,initial:[...selected]};draw();
 },true);
 document.addEventListener('pointermove',e=>{
  if(!gesture)return;e.preventDefault();e.stopImmediatePropagation();const g=gesture;if(g.kind==='guide'){if(Math.hypot(e.clientX-g.point.x,e.clientY-g.point.y)<2/viewScale&&!g.moved)return;g.moved=true;guideClick=null;const position=(g.axis==='x'?e.clientX+scrollX:e.clientY+scrollY);send('source-guide',{id:g.id,axis:g.axis,position,preview:true});return;}const dx=e.clientX-g.point.x,dy=e.clientY-g.point.y;
  if(g.kind==='pan'){send('source-pan',{dx:dx,dy:dy});g.point={x:e.clientX,y:e.clientY};return;}
  if(Math.hypot(dx,dy)<2&&!g.changed)return;g.changed=true;if(g.kind==='select-or-move')g.kind=g.source?'layout-structure':'move';if(!g.captured){document.documentElement.setPointerCapture(e.pointerId);g.captured=true;}
  if(g.kind==='visual-mask-move'){
   const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix);
   if(setMaskPosition(g.key,[g.position[0]+b.x-a.x,g.position[1]+b.y-a.y])){apply();draw();}return;
  }
  if(g.kind==='layout-structure'){g.drop=layoutDropAt(g.source,e.clientX,e.clientY);drawLayoutDrop(g.drop,e.clientX,e.clientY);return;}
  if(g.kind.startsWith('appearance-')){const old=g.before[selected[0]]?.appearance?.[activeAppearance];((patches[selected[0]]??={}).appearance??={})[activeAppearance]=copy(old||{});const b=g.bounds,info=g.info;let mx=dx,my=dy;
   if(g.kind==='appearance-move'){if(e.shiftKey){if(Math.abs(dx)>=Math.abs(dy))my=0;else mx=0;}const result=snapBox({...b,x:b.x+mx,y:b.y+my},e.shiftKey?[Math.abs(dx)>=Math.abs(dy)?'x':'y']:['x','y'],e.ctrlKey||e.metaKey);appearanceTranslate(info,result.x-b.x,result.y-b.y);}
   else if(g.kind==='appearance-resize'){const sx=g.handle.includes('e')?1:g.handle.includes('w')?-1:0,sy=g.handle.includes('s')?1:g.handle.includes('n')?-1:0,edge={x:b.x+(sx===1?b.w:0)+dx,y:b.y+(sy===1?b.h:0)+dy,w:0,h:0},snap=snapBox(edge,[...(sx?['x']:[]),...(sy?['y']:[])],e.ctrlKey||e.metaKey);let rx=Math.max(.02,(b.w+sx*(dx+snap.x-edge.x))/b.w),ry=Math.max(.02,(b.h+sy*(dy+snap.y-edge.y))/b.h);if(e.shiftKey)rx=ry=Math.abs(rx-1)>Math.abs(ry-1)?rx:ry;const css=appearanceCSS();css.width=Math.max(1,info.width*rx)+'px';css.height=Math.max(1,info.height*ry)+'px';css['min-width']='0px';css['max-width']='none';css['min-height']='0px';css['max-height']='none';apply();const after=appearanceInfo(),ax=b.x+(sx===1?0:sx===-1?b.w:b.w/2),ay=b.y+(sy===1?0:sy===-1?b.h:b.h/2);appearanceTranslate(info,ax+(b.x-ax)*rx-after.rect.x,ay+(b.y-ay)*ry-after.rect.y);}
   else{let angle=(Math.atan2(e.clientY-b.y-b.h/2,e.clientX-b.x-b.w/2)-g.angle)*180/Math.PI;if(e.shiftKey)angle=Math.round(angle/15)*15;appearanceCSS().rotate=(info.rotation+angle)+'deg';apply();const after=appearanceInfo().rect;appearanceTranslate(info,b.x+b.w/2-after.x-after.w/2,b.y+b.h/2-after.y-after.h/2);}
   apply();draw();if(styleDesignSession)stylePreview();if(styleRuleEditing)send('source-style-preview',{patches:copy(patches)});return;}
  if(g.kind==='image-fill-move'||g.kind==='image-fill-scale'){const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix),fill=copy(g.fill);if(g.kind==='image-fill-move'){fill.x=Math.max(-100,Math.min(100,fill.x+(b.x-a.x)/g.viewBox[2]));fill.y=Math.max(-100,Math.min(100,fill.y+(b.y-a.y)/g.viewBox[3]));}else{const center={x:g.viewBox[0]+fill.x*g.viewBox[2],y:g.viewBox[1]+fill.y*g.viewBox[3]},start=Math.hypot(a.x-center.x,a.y-center.y)||1,end=Math.hypot(b.x-center.x,b.y-center.y);fill.scale=Math.max(.01,Math.min(100,fill.scale*end/start));}patches[g.key].element.imageFill=fill;send('source-vector-preview',{patches:copy(patches)});return;}
  if(g.kind==='layout-grid-track'){
   const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix);
   try{const next=gridTracks.resize(g.source,g.measured,g.boundary,g.axis==='row'?b.y-a.y:b.x-a.x),p=patches[g.key]??={};(p.css??={})[g.property]=next.value;apply();draw();stylePreview();}
   catch(error){send('source-notice',{message:error.message});}return;
  }
  if(g.kind==='frame-resize'){
   const width=g.handle.includes('e'),height=g.handle.includes('s'),b=g.bounds;
   const edge={x:b.x+b.w+dx,y:b.y+b.h+dy,w:0,h:0},point=snapBox(edge,[...(width?['x']:[]),...(height?['y']:[])],e.ctrlKey||e.metaKey);
   const current=(patches[g.key]??={}).css??={};
   if(width)current[g.widthProperty]=Math.max(1,Math.round((g.width+point.x-b.x-b.w)*100)/100)+'px';
   if(height)current.height=Math.max(1,Math.round((g.height+point.y-b.y-b.h)*100)/100)+'px';
   apply();const result=rect(locate(g.key));
   distanceHint={x:result.x+result.w,y:result.y+result.h,text:Math.round(result.w)+' × '+Math.round(result.h)};
   draw();return;
  }
  if(g.kind==='layout-gap'||g.kind==='layout-padding'){
   const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix);
   const sign=g.property==='padding-right'||g.property==='padding-bottom'?-1:1;
   const axis=g.property==='column-gap'||g.property==='padding-left'||g.property==='padding-right'?'x':'y';
   const movement=(axis==='x'?b.x-a.x:b.y-a.y)*(g.kind==='layout-padding'?sign:1);
   const value=Math.max(0,Math.round((g.value+movement)*100)/100),p=patches[g.key]??={};
   // Returning to the initial value must preserve the authored declaration,
   // rather than introducing a redundant px override or an undo entry.
   if(Math.abs(value-g.value)<.005){const old=g.before[g.key];if(old)patches[g.key]=copy(old);else delete patches[g.key];}else (p.css??={})[g.property]=value+'px';
   distanceHint={x:e.clientX,y:e.clientY,text:(g.kind==='layout-gap'?'布局间距':'容器内边距')+' · '+value+' px · 预览中，松开应用 / Esc 取消'};
   apply();draw();stylePreview();return;
  }
  if(g.kind==='css-radius'){const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix),p=patches[g.key]??={};p.css={...p.css,[e.altKey?'border-top-right-radius':'border-radius']:Math.max(0,g.radius+(b.x-a.x+b.y-a.y)/2)+'px'};apply();draw();stylePreview();return;}if(g.kind==='native-corner'){const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix),r=Math.max(0,Math.min(g.box.width/2,g.box.height/2,g.rx+(b.x-a.x+b.y-a.y)/2)),p=patches[g.key]??={};p.svgAttrs={...p.svgAttrs,rx:String(r),ry:String(r)};p.css={...p.css,rx:r+'px',ry:r+'px'};apply();draw();stylePreview();return;}
  if(g.kind==='native-point'||g.kind==='point'){const path=g.kind==='native-point'?g.commands:g.before[g.key].element.vector.paths[g.path].commands,q=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix),c=path[g.command],isAnchor=g.pair===c.values.length-2;try{const commands=isAnchor?pathEditor.moveAnchor(path,g.command,q.x,q.y):pathEditor.moveControl(path,g.command,g.pair,q.x,q.y,{independent:e.altKey,snap:e.shiftKey});writePath(commands,g.kind==='native-point',g.path);if(g.kind==='point')send('source-vector-preview',{patches:copy(patches)});else draw();send('source-path-anchor',{anchor:anchorInfo()});}catch(error){send('source-notice',{message:error.message});}return;}
  if(g.kind==='pen'){const p=pen.at(-1);p.out={x:e.clientX+scrollX,y:e.clientY+scrollY};p.in={x:2*p.x-p.out.x,y:2*p.y-p.out.y};draw();return;}
  if(g.kind==='polygon-sides'){patches[g.key].element.shape.sides=Math.max(3,Math.min(100,g.sides+Math.round(-dy*viewScale/10)));send('source-vector-preview',{patches:copy(patches)});return;}
  if(g.kind==='corner'){const a=new DOMPoint(g.point.x,g.point.y).matrixTransform(g.matrix),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix),s=copy(g.before[g.key].element.shape),svg=locate(g.key).querySelector('svg'),r=Math.max(0,Math.min(svg.viewBox.baseVal.width/2,svg.viewBox.baseVal.height/2,s.radii[g.corner]+(g.corner===0||g.corner===3?1:-1)*(b.x-a.x)+(g.corner<2?1:-1)*(b.y-a.y)));s.radii=!e.shiftKey&&s.linked!==false?[r,r,r,r]:s.radii.map((v,i)=>i===g.corner?r:v);if(r>0&&s.kind==='rect')s.kind='rounded';patches[g.key].element.shape=s;send('source-vector-preview',{patches:copy(patches)});return;}
  if(g.kind==='gradient-handle'){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.matrix),q={x:p.x/g.w,y:p.y/g.h},gradient=copy(g.gradient);if(gradient.type==='linear')gradient[g.handle==='gradient-start'?'start':'end']=q;else if(g.handle==='gradient-start'){gradient.cx=q.x;gradient.cy=q.y;}else gradient.radius=Math.max(.001,Math.min(4,Math.hypot(q.x-gradient.cx,q.y-gradient.cy)));if(activeAppearance){(((patches[g.key]??={}).appearance??={})[activeAppearance]??={}).gradient=gradient;}else if(patches[g.key]?.element?.vector){patches[g.key].element.vector.paths[gradientPath][gradientTarget==='stroke'?'strokeGradient':'gradient']=gradient;if(gradientTarget==='fill')delete design(g.key).gradient;}else design(g.key)[gradientTarget==='stroke'?'strokeGradient':'gradient']=gradient;apply();send('source-vector-preview',{patches:copy(patches)});draw();return;}
  if(g.kind==='draw'){let x=e.clientX,y=e.clientY;if(e.shiftKey){const size=Math.max(Math.abs(dx),Math.abs(dy));if(g.tool==='line'){const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4,length=Math.hypot(dx,dy);x=g.point.x+Math.cos(angle)*length;y=g.point.y+Math.sin(angle)*length;}else{x=g.point.x+Math.sign(dx||1)*size;y=g.point.y+Math.sign(dy||1)*size;}}const start=snapBox({x:g.point.x,y:g.point.y,w:0,h:0},['x','y'],e.ctrlKey||e.metaKey),end=snapBox({x,y,w:0,h:0},['x','y'],e.ctrlKey||e.metaKey);g.preview={x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),w:Math.abs(end.x-start.x),h:Math.abs(end.y-start.y)};if(g.tool==='layout-region'&&creationQuick)g.placement=regionPlacement(g,g.preview);draw(g.preview);return;}if(g.kind==='marquee'||g.kind==='gradient'){g.preview={x:Math.min(g.point.x,e.clientX),y:Math.min(g.point.y,e.clientY),w:Math.abs(dx),h:Math.abs(dy)};draw(g.preview);return;}

  if(g.kind==='move'){let mx=dx,my=dy;const axes=e.shiftKey?[Math.abs(dx)>=Math.abs(dy)?'x':'y']:['x','y'];if(e.shiftKey){if(axes[0]==='x')my=0;else mx=0;}const b=g.bounds||{x:Math.min(...g.items.map(i=>i.rect.x)),y:Math.min(...g.items.map(i=>i.rect.y)),w:0,h:0},result=snapBox({...b,x:b.x+mx,y:b.y+my},axes,e.ctrlKey||e.metaKey);mx=result.x-b.x;my=result.y-b.y;for(const item of g.items)translate(item.el,item.key,mx,my,item.design);distanceHint={x:result.x,y:result.y,text:`X ${Math.round(result.x+scrollX)}  Y ${Math.round(result.y+scrollY)} · Δ ${Math.round(mx)}, ${Math.round(my)}`};}
  if(g.kind==='resize'){
   const b=g.bounds,sx=g.handle.includes('e')?1:g.handle.includes('w')?-1:0,sy=g.handle.includes('s')?1:g.handle.includes('n')?-1:0;const edge={x:b.x+(sx===1?b.w:0)+dx,y:b.y+(sy===1?b.h:0)+dy,w:0,h:0},snapped=snapBox(edge,[...(sx?['x']:[]),...(sy?['y']:[])],e.ctrlKey||e.metaKey),ddx=dx+snapped.x-edge.x,ddy=dy+snapped.y-edge.y;let rx=Math.max(.02,(b.w+sx*ddx)/b.w),ry=Math.max(.02,(b.h+sy*ddy)/b.h);
   if(e.shiftKey||g.items.length>1||selected.some(k=>patches[k]?.element?.kind==='group')){const r=Math.abs(rx-1)>=Math.abs(ry-1)?rx:ry;rx=ry=r;}
   const anchor={x:b.x+(sx===1?0:sx===-1?b.w:b.w/2),y:b.y+(sy===1?0:sy===-1?b.h:b.h/2)};
   for(const item of g.items){resizeItem(item,rx,ry,Math.abs(rx-1)>.00001,Math.abs(ry-1)>.00001);const d=design(item.key);d.x=item.design.x||0;d.y=item.design.y||0;}
   apply();for(const item of g.items){const r=rect(item.el);if(resizeMode==='bounds')translate(item.el,item.key,anchor.x+(item.rect.x-anchor.x)*rx-r.x,anchor.y+(item.rect.y-anchor.y)*ry-r.y,item.design);else{const cx=anchor.x+(item.rect.x+item.rect.w/2-anchor.x)*rx,cy=anchor.y+(item.rect.y+item.rect.h/2-anchor.y)*ry;translate(item.el,item.key,cx-r.x-r.w/2,cy-r.y-r.h/2,item.design);}}
  }
  if(g.kind==='rotate'){const b=g.bounds,c={x:b.x+b.w/2,y:b.y+b.h/2};let angle=(Math.atan2(e.clientY-c.y,e.clientX-c.x)-g.angle)*180/Math.PI;if(e.shiftKey)angle=Math.round(angle/15)*15;for(const item of g.items){const d=design(item.key);d.rotation=(item.design.rotation||0)+angle;d.x=item.design.x||0;d.y=item.design.y||0;}apply();const a=angle*Math.PI/180;for(const item of g.items){const x=item.rect.x+item.rect.w/2-c.x,y=item.rect.y+item.rect.h/2-c.y,r=rect(item.el);translate(item.el,item.key,c.x+x*Math.cos(a)-y*Math.sin(a)-r.x-r.w/2,c.y+x*Math.sin(a)+y*Math.cos(a)-r.y-r.h/2,item.design);}}
  apply();draw();stylePreview();if(styleRuleEditing&&g.kind==='resize')send('source-style-preview',{patches:copy(patches)});if(g.items?.some(item=>patches[item.key]?.element?.shape))send('source-vector-preview',{patches:copy(patches)});
 },true);
 document.addEventListener('pointerup',e=>{
  if(!gesture)return;const g=gesture;gesture=null;snapLines=[];distanceHint=null;if(g.kind==='select-or-move'){selected=[g.key];announce(true);return;}
  if(g.kind==='draw'&&g.tool==='layout-region'){
   drawLayoutDrop(null);draw();if(!g.preview||g.preview.w<60||g.preview.h<36){send('source-creation-feedback',{message:'请拖出一个至少 60 × 36 px 的区域；单击不会创建区域。'});return;}
   const plan=creationInsertion(g.parent,g.point,'draft');
   if(!g.free&&!plan.ok){send('source-creation-feedback',{message:plan.reason});return;}
   const token=crypto.randomUUID(),freeOrigin=frameFreeOrigin(g.parent);draftInsertion={token,parent:g.parent,point:g.point,plan,box:g.preview,freeOrigin};
   const location=g.free?'自由摆放':plan.reference?'放在「'+plan.referenceName+'」'+(plan.side==='before'?'之前':'之后'):'放入「'+plan.name+'」';
   const draft={width:g.preview.w,height:g.preview.h,token};
   if(creationQuick){guidedStructure('guided-create-region',{...draft,tag:'section',layout:g.free?'free':'flow',widthMode:g.parent?'fill':'max'});return;}
   send('source-creation-draft',{...draft,location,freeAvailable:!!freeOrigin});return;
  }
  if(g.kind==='layout-structure'){
   drawLayoutDrop(null);if(!g.changed)return;
   // Re-evaluate against live layout on release; a scroll, resize or external
   // DOM change may have invalidated the last rendered pointer position.
   const plan=layoutDropAt(g.source,e.clientX,e.clientY);
   submitLayoutDrop(plan);
   return;
  }
  if(['point','native-point'].includes(g.kind)&&!g.changed){if(e.altKey)command('path-anchor',{operation:'toggle'});else announce();return;}
  if(g.kind==='corner'&&!g.changed&&e.altKey){const shape=patches[g.key].element.shape,styles=['round','inverted','bevel'];shape.cornerStyle=styles[(styles.indexOf(shape.cornerStyle||'round')+1)%styles.length];send('source-vector-preview',{patches:copy(patches)});emit(g.before);return;}
  if(g.kind==='guide'){if(g.moved){send('source-guide',{id:g.id,axis:g.axis,position:g.axis==='x'?e.clientX+scrollX:e.clientY+scrollY,remove:e.clientX<0||e.clientY<0||e.clientX>innerWidth||e.clientY>innerHeight});draw();}else guideClick={id:g.id,time:performance.now(),x:e.clientX,y:e.clientY};return;}if(g.kind==='draw'&&g.tool==='text'&&!g.preview)send('source-draw',{kind:'text',rect:{x:g.point.x+scrollX,y:g.point.y+scrollY,w:220,h:50},autoEdit:true});
  else if(g.kind==='draw'&&!g.preview&&['rect','rounded','ellipse','line','polygon'].includes(g.tool)){
   // New users often click the canvas after picking a shape tool. A single click
   // inserts a usable default size; dragging still defines the exact bounds.
   const line=g.tool==='line',width=line?180:160,height=line?2:100;
   send('source-draw',{kind:g.tool,rect:{x:g.point.x+scrollX,y:g.point.y+scrollY,w:width,h:height},direction:{x:width,y:height},shift:e.shiftKey,sides:polygonSides});
  }
  else if(g.kind==='draw'&&g.preview&&(g.tool==='line'?Math.max(g.preview.w,g.preview.h)>3:g.preview.w>3&&g.preview.h>3))send('source-draw',{kind:g.tool,rect:{...g.preview,x:g.preview.x+scrollX,y:g.preview.y+scrollY,w:Math.max(2,g.preview.w),h:Math.max(2,g.preview.h)},direction:{x:e.clientX-g.point.x,y:e.clientY-g.point.y},shift:e.shiftKey,sides:polygonSides});
  else if(g.kind==='gradient'&&g.preview){const inverse=g.geometry.matrix.inverse(),a=new DOMPoint(g.point.x,g.point.y).matrixTransform(inverse),b=new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse);send('source-gradient',{selected,start:{x:a.x/g.geometry.w,y:a.y/g.geometry.h},end:{x:b.x/g.geometry.w,y:b.y/g.geometry.h}});}
  else if(g.kind==='marquee'&&g.preview){const b=g.preview,candidates=[...document.body.querySelectorAll(tags)].filter(el=>!el.closest('[data-studio-ui]'));const hits=candidates.filter(el=>{const r=rect(el);return r.w&&r.h&&r.x>=b.x&&r.y>=b.y&&r.x+r.w<=b.x+b.w&&r.y+r.h<=b.y+b.h;}).map(el=>pick(el)).filter(Boolean);selected=[...new Set([...g.initial,...hits])];selected=selected.filter(k=>!selected.some(other=>other!==k&&locate(other)?.contains(locate(k))));announce();}
  else if(g.changed)emit(g.before);else if(g.shiftToggle){selected=selected.filter(k=>k!==g.shiftToggle);announce();}draw();
 },true);
 document.addEventListener('pointercancel',()=>{if(styleRuleEditing||styleDesignSession)send('source-style-cancel');if(gesture?.kind==='layout-structure'||gesture?.tool==='layout-region'){gesture=null;drawLayoutDrop(null);draw();return;}if(gesture?.kind==='guide'){gesture=null;send('source-guide',{cancel:true});draw();return;}if(gesture){const old=gesture.before;gesture=null;restore(old);}},true);
 let testedInteraction=null;
 function recordTestedInteraction(event,kind){
  if(editing||!event.isTrusted||!(event.target instanceof Element)||event.target.closest('[data-studio-ui]'))return;
  for(let el=event.target;el&&el!==document.body;el=el.parentElement){
   const key=selector(el),patch=patches[key];
   const state=kind==='click'?'pressed':kind;
   if(!apply.getVisualStates(el)?.[state]&&patch?.motion?.trigger!==kind&&patch?.behavior?.event!==kind)continue;
   if(testedInteraction===key)return;
   testedInteraction=key;send('source-interaction-checked',{key});return;
  }
 }
 document.addEventListener('click',e=>{if(e.composedPath()[0]?.hasAttribute?.('data-frame-split-canvas'))return;if(editing&&!textEdit){e.preventDefault();e.stopImmediatePropagation();}else recordTestedInteraction(e,'click');},true);
 document.addEventListener('pointerover',event=>recordTestedInteraction(event,'hover'),true);
 document.addEventListener('focusin',event=>recordTestedInteraction(event,'focus'),true);
 document.addEventListener('click',e=>{
  if(liveSelecting&&e.altKey&&e.button===0){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 document.addEventListener('contextmenu',event=>{
  if(!editing||textEdit||event.target.closest?.('input,textarea,[contenteditable=true]'))return;
  event.preventDefault();event.stopImmediatePropagation();
  const key=pick(event.target,true);
  if(key)command('select',{key});
  send('source-context-menu',{key,x:event.clientX,y:event.clientY});
 },true);
 document.addEventListener('dblclick',e=>{if(!editing)return;if(styleDesignSession&&tool==='text'){send('source-notice',{message:'文字内容请在网页标签修改'});return;}const guideId=e.composedPath()[0]?.dataset?.guideId;if(guideId){e.preventDefault();e.stopImmediatePropagation();send('source-guide',{id:guideId,remove:true});return;}e.preventDefault();e.stopImmediatePropagation();if(styleDesignSession){const key=pick(e.target,true),el=key&&locate(key);if(el?.children.length)command('scope',{key});else if(key){selected=[key];announce(true);}return;}if(tool==='pen'){command('confirm');return;}if(!['cursor','path','text'].includes(tool))return;let key=pick(e.target,rawStructure);const caret=document.caretPositionFromPoint?.(e.clientX,e.clientY),range=!caret&&document.caretRangeFromPoint?.(e.clientX,e.clientY),node=caret?.offsetNode||range?.startContainer;if(node?.nodeType===3&&node.parentElement?.children.length&&!outerSmart(node.parentElement)){key=textKey(node.parentElement,[...node.parentElement.childNodes].indexOf(node));selected=[key];announce(true);send('source-edit-content');return;}if(key){const el=locate(key);if(key!==scope&&(patches[key]?.element?.kind==='group'||el&&(el.querySelector(tags)||hasTextStructure(el)))){command('scope',{key});return;}selected=[key];announce();editText(el);}},true);
 document.addEventListener('compositionstart',e=>{if(textEdit?.el===e.target)textEdit.composing=true;},true);
 document.addEventListener('compositionend',e=>{if(textEdit?.el===e.target)textEdit.composing=false;},true);
 document.addEventListener('focusout',e=>{
  const session=textEdit;if(session?.el!==e.target)return;
  // Let the browser dispatch its final composition/input before taking text.
  setTimeout(()=>{if(textEdit===session&&document.activeElement!==session.el)finishText();},0);
 },true);
 document.addEventListener('keydown',e=>{
  if(hostContextMenu&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();hostContextMenu=false;send('source-dismiss-context-menu');return;}
  if(e.composedPath()[0]?.hasAttribute?.('data-frame-split-canvas')&&['Enter',' '].includes(e.key))return;
  if(sampleColorRequest){if(e.key==='Escape'){const request=sampleColorRequest,mode=sampleMode;sampleColorRequest=null;sampleMode='color';delete document.documentElement.dataset.studioSampling;send(mode==='style'?'source-style-sample':'source-color-sample',{request,canceled:true});}if(e.key!=='Control'&&e.key!=='Shift'&&e.key!=='Alt'&&e.key!=='Meta'){e.preventDefault();e.stopImmediatePropagation();}return;}
  if(textEdit&&(e.isComposing||e.keyCode===229||textEdit.composing))return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopImmediatePropagation();send('source-command',{action:'command-palette'});return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.stopImmediatePropagation();command('save');return;}
  if(!editing)return;if(textEdit){if(e.key==='Escape'){e.preventDefault();finishText(true);}else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();finishText();}return;}
  if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!gesture&&!transformStart&&[document.body,document.documentElement].includes(e.composedPath()[0])){e.preventDefault();e.stopImmediatePropagation();send('source-command',{action:'toggle-canvas-focus'});return;}
  if(tool==='path'&&anchorInfo()&&['Delete','Backspace'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();command('path-anchor',{operation:'remove'});return;}
  if(gesture?.kind==='draw'&&gesture.tool==='polygon'&&['ArrowUp','ArrowDown'].includes(e.key)){polygonSides=Math.max(3,Math.min(100,polygonSides+(e.key==='ArrowUp'?1:-1)));e.preventDefault();e.stopImmediatePropagation();send('source-notice',{message:'多边形 '+polygonSides+' 边'});draw(gesture.preview);return;}
  if(maskEditKey&&e.composedPath()[0]?.dataset?.handle==='visual-mask-move'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();const old=copy(patches),position=patches[maskEditKey].visualMask.position||[0,0],step=e.shiftKey?10:e.altKey?.1:1;
   if(setMaskPosition(maskEditKey,[position[0]+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0),position[1]+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)])){layoutKeyboardFocus={kind:'visual-mask-move',property:undefined,index:undefined,until:performance.now()+2000};emit(old);frames.querySelector('[data-handle="visual-mask-move"]')?.focus({preventScroll:true});}return;
  }
  const structureGrip=e.composedPath()[0]?.dataset?.handle==='layout-structure';
  if(structureGrip&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();
   const source=structureSource(selected[0]);if(!source||source.free)return;
   const target=layoutDestination(source.parent),sourceIndex=target.children.findIndex(child=>child.key===source.key);
   const after=['ArrowDown','ArrowRight'].includes(e.key),sibling=target.children[sourceIndex+(after?1:-1)];
   const css=getComputedStyle(source.el),r=sibling?.rect;
   if(!r)return;
   const horizontal=target.display.includes('flex')?!target.direction.startsWith('column'):target.display.includes('grid')&&!target.flow.startsWith('column');
   const sign=(target.display.includes('flex')&&target.direction.endsWith('-reverse')?-1:1)*(horizontal&&target.rtl?-1:1);
   const plan=planLayoutDrop({source:source.key,sourceParent:target.key,target,local:localLayout,sourceOrder:css.order,
    point:{x:r.x+r.w/2+(horizontal?(after?1:-1)*sign:0),y:r.y+r.h/2+(horizontal?0:(after?1:-1)*sign)}});
   if(plan.ok&&!plan.noop)structureGripFocus=source.key;
   submitLayoutDrop(plan);
   return;
  }
  // Focused layout handles own their arrow keys. Do not let canvas-wide nudge
  // shortcuts swallow the key event before it reaches a shadow-root button.
  if((canvasViewMode==='layout'||layoutOverlay||frameToolsVisible())&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&e.composedPath().some(n=>['layout-gap','layout-padding','layout-grid-track'].includes(n?.dataset?.handle)))return;
  const action=shortcutAction(e);if(!action)return;e.preventDefault();e.stopImmediatePropagation();if(action==='space'){space=true;return;}
  if(['cursor','hand','zoom','text','rect','pen','path','gradient','cycle-shape'].includes(action)){if(styleDesignSession||activeAppearance){command('tool',{tool:action==='cycle-shape'?'rect':action});return;}if(transformStart)command('confirm');if(action==='cycle-shape'){const tools=['rect','rounded','ellipse','line','polygon'];tool=tools[(tools.indexOf(tool)+1)%tools.length];}else tool=action;announce();return;}command(action,{shift:e.shiftKey});
 },true);
 addEventListener('keyup',e=>{if(e.code==='Space')space=false;});addEventListener('blur',()=>space=false);
 addEventListener('wheel',e=>{if(editing&&(e.ctrlKey||e.metaKey)){e.preventDefault();send('source-zoom',{direction:e.deltaY<0?1:-1,x:e.clientX,y:e.clientY});}},{passive:false});
 document.addEventListener('dragover',e=>{if(editing&&e.dataTransfer?.types.includes('Files'))e.preventDefault();},true);
 document.addEventListener('drop',e=>{if(editing&&e.dataTransfer?.files.length){e.preventDefault();e.stopImmediatePropagation();if(styleDesignSession){send('source-notice',{message:'置入新资源请使用网页标签；样式模式修改现有对象的CSS'});return;}send('source-image-files',{files:Array.from(e.dataTransfer.files),position:{x:e.clientX+scrollX,y:e.clientY+scrollY}});}},true);
 addEventListener('scroll',()=>{if(dropLayer.querySelector('[data-frame-preview]'))drawLayoutDrop(null);draw();send('source-view',{scroll:{x:scrollX,y:scrollY}});},true);addEventListener('resize',()=>draw());
 addEventListener('message',e=>{if(e.source!==parent||e.origin!==parentOrigin)return;const d=e.data;
  if(['style-declarations','style-sheets','style-target','style-references','style-samples','style-sample-playback'].includes(d?.type)){styleCanvas.receive(d);return;}
  if(d?.type==='source-assets'){for(const asset of (d.assets||[]).slice(0,100)){if(typeof asset.path!=='string'||typeof asset.data!=='string'||asset.data.length>14e6||!/^image\/(png|jpeg|gif|webp|avif)$/.test(asset.mime))continue;try{const old=imageAssets.get(asset.path);if(old?.data===asset.data)continue;if(old)URL.revokeObjectURL(old.url);const bytes=Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0));imageAssets.set(asset.path,{data:asset.data,url:URL.createObjectURL(new Blob([bytes],{type:asset.mime}))});}catch{}}return;}
  if(d?.type==='source-mode'){if(!d.selecting)finishText();if(!d.selecting&&gesture?.kind==='layout-structure'){gesture=null;drawLayoutDrop(null);}if(!d.selecting){sampleColorRequest=null;sampleMode='color';delete document.documentElement.dataset.studioSampling;}if(!d.selecting&&transformStart)command('confirm');editing=d.selecting;liveSelecting=!editing&&d.live===true;testedInteraction=null;if(editing)document.documentElement.dataset.studioEditing='true';else delete document.documentElement.dataset.studioEditing;manualPlayback=false;freezeAnimations(editing);draw();}
  if(d?.type==='source-patches'){const previousLocal=localLayout;if(typeof d.localLayout==='boolean')localLayout=d.localLayout;for(const patch of Object.values(d.patches||{})){if(patch.element?.svg)patch.element.svg=patch.element.svg.replace(/studio-asset:([^"\s]+)/g,(all,path)=>{try{return imageAssets.get(decodeURIComponent(path))?.url||all;}catch{return all;}});}if(gesture?.kind==='layout-structure'){
   // The host echoes the committed canvas state asynchronously. An identical
   // echo must not interrupt a subsequent structure gesture. A real external
   // edit or scope change invalidates the geometry and must cancel visibly.
   const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
   if(previousLocal===localLayout&&canonical(d.patches)===canonical(patches))return;
   gesture=null;drawLayoutDrop(null);send('source-notice',{message:'页面结构或编辑范围已更新，请重新拖动'});
  }if(gesture&&!['guide','pan','marquee'].includes(gesture.kind)){const identity=p=>JSON.stringify([p?.element?.vector,p?.element?.shape,p?.element?.imageFill,p?.design?.width,p?.design?.height,p?.design?.gradient]);let updated=false;for(const [key,next]of Object.entries(d.patches||{})){const current=patches[key];if(current?.element?.kind==='vector'&&next.element?.svg&&identity(current)===identity(next)){current.element.svg=next.element.svg;updated=true;}}if(updated){apply();draw();}return;}restore(d.patches);if(editing&&!manualPlayback)freezeAnimations(true);
   if(editing&&typeof d.historyReplay==='string')send('source-paint-replayed',{request:d.historyReplay});
   // Applying a committed patch redraws all canvas controls; retain the
   // focused layout grip across that asynchronous parent/iframe round-trip.
   if(layoutKeyboardFocus){const wanted=layoutKeyboardFocus;layoutKeyboardFocus=null;if(performance.now()<wanted.until){draw();const next=[...frames.querySelectorAll('button[data-handle]')].find(b=>b.dataset.handle===wanted.kind&&b.dataset.layoutProperty===wanted.property&&b.dataset.layoutIndex===wanted.index);next?.focus({preventScroll:true});}}
  }
  if(d?.type==='canvas-command'){const previous=editContext;editContext=d.editContext;try{command(d.action,d);}finally{editContext=previous;}}
 });
 new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.('[data-studio-ui]')&&(r.type!=='childList'||[...r.addedNodes,...r.removedNodes].some(node=>!framePlacementProbes.has(node)))))scheduleTree();}).observe(document.body,{subtree:true,childList:true,characterData:true});
 const missing=new Set();const failed=el=>{const url=el?.currentSrc||el?.src||el?.href;if(!url||missing.size>=50)return;try{const p=new URL(url,location.href);missing.add(p.origin===location.origin?decodeURIComponent(p.pathname):p.origin+p.pathname);}catch{return;}send('source-resources',{missing:[...missing]});};document.addEventListener('error',e=>failed(e.target),true);setTimeout(()=>document.images&&[...document.images].filter(el=>el.complete&&!el.naturalWidth).forEach(failed),1500);
 for(const el of [document.body,...document.body.querySelectorAll(tags)])if(!el.closest('[data-studio-ui]'))[...el.childNodes].forEach((n,i)=>{if(n.nodeType===3)textKey(el,i);});freezeAnimations(true);send('source-ready');tree();
}
