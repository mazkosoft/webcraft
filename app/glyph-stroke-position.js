'use strict';
// Black is the private encoder's zero, not a cover painted over the artwork.
// The red fill and green doubled native stroke travel in independent channels.
const glyphStrokePositions=[['inner','内侧'],['center','居中'],['outer','外侧']];
const glyphStrokeCSS='.wcGlyphSignal::before{content:attr(data-wc-glyph-text)}';
document.head.insertAdjacentHTML('beforeend','<style>'+glyphStrokeCSS+'.glyphStrokePositionField{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:5px;min-width:0}.glyphStrokePositionField .pick{min-width:0}.glyphStrokePositionField .dim{white-space:nowrap}</style>');
const glyphStrokeMark=l=>l?.glyphStrokePosition==='inner'||l?.glyphStrokePosition==='outer';
function glyphStrokeSupported(v,l){
 return v?.kind==='text'&&l?.type==='stroke'&&l.target==='glyph'&&
  Number.isFinite(l.width)&&l.width>=.5&&l.width<=80&&Number.isFinite(l.alpha)&&l.alpha>=0&&l.alpha<=100&&
  /^(#[0-9a-f]{6}|transparent)$/i.test(l.color)&&blends.some(([k])=>k===l.mode)&&
  typeof v.text==='string'&&v.text.length>0&&v.text.length<=260&&/^[\x20-\x7e\t\n\r\p{Script=Han}\p{Script=Latin}\u00b7\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u3000-\u303f\uff00-\uff65]+$/u.test(v.text.normalize("NFC"))&&
  Number.isFinite(v.w)&&Number.isFinite(v.h)&&v.w>0&&v.h>0&&v.w<=1800&&v.h<=1400&&v.w*v.h<=1200000&&
  ['Arial','Microsoft YaHei','SimSun','Georgia','Courier New','Arial Black','system-ui'].includes(v.font||'Arial')&&
  !paintList(v).some(x=>x!==l&&x?.enabled&&x.target==='glyph'&&!['blur','tone'].includes(x.type))&&
  !v.motion&&!v.tapMotion&&!v.visitorToggle&&!v.underline
}
let glyphStrokeId=0;
function glyphStrokeMarkup(v,l,attrs){
 if(!glyphStrokeMark(l)||!glyphStrokeSupported(v,l))return '';
 const id='wc-glyph-position-'+(++glyphStrokeId),r=String(l.width),pad=String(l.width+3),ink=l.color==='transparent'?'#000000':l.color;
 const defs='<svg width="0" height="0" focusable="false" aria-hidden="true" style="position:absolute;pointer-events:none"><defs><filter id="'+id+
  '" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">'+
  '<feColorMatrix type="matrix" in="SourceGraphic" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="glyph"/>'+
  '<feColorMatrix type="matrix" in="SourceGraphic" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0" result="stroke"/>'+
  '<feComposite in="stroke" in2="glyph" operator="'+(l.glyphStrokePosition==='inner'?'in':'out')+'" result="oneSide"/>'+
  '<feFlood flood-color="'+ink+'" result="ink"/><feComposite in="ink" in2="oneSide" operator="in"/></filter></defs></svg>';
 const base=attrs+'inset:var(--wc-glyph-pad);display:block;user-select:none;text-shadow:none;text-decoration:none;-webkit-text-stroke:0 transparent;';
 const marker=(css)=>'<span class="wcGlyphSignal" data-wc-glyph-text="'+esc(v.text)+'" style="'+esc(base+css)+'"></span>';
 const stage=attrs+'--wc-glyph-edge:'+r+'px;--wc-glyph-pad:'+pad+'px;inset:calc(-1 * var(--wc-glyph-pad));isolation:isolate;background:#000;user-select:none;forced-color-adjust:none;'+
  'filter:url(#'+id+');opacity:'+(l.color==='transparent'?0:l.alpha/100)+';mix-blend-mode:'+l.mode+';';
 return defs+'<span aria-hidden="true" data-wc-glyph-position="'+l.glyphStrokePosition+'" style="'+esc(stage)+'">'+
  marker('color:#f00;-webkit-text-fill-color:#f00;')+marker('color:transparent;-webkit-text-fill-color:transparent;-webkit-text-stroke:calc(2 * var(--wc-glyph-edge)) #0f0;mix-blend-mode:screen;')+'</span>'
}
function glyphStrokeWritableContext(v){
 const o=one();if(!o||o.id!==v?.id||o.kind!=='text'||o.locked||v.hidden||sel.length!==1||
  partEdit||bench||master||preview||compare||editing||separateBoards()||dev>2||o.style||o.part||o.parent)return false;
 if(scope==='all'&&Object.values(o.variants||{}).some(x=>Object.hasOwn(x,'paints')))return false;
 return true
}
const glyphStrokeWritable=(v,l)=>glyphStrokeWritableContext(v)&&glyphStrokeSupported(v,l);
function glyphStrokeControl(v,l){
 const marked=glyphStrokeMark(l),eligible=glyphStrokeWritable(v,l);
 if(!eligible&&!marked)return label('沿字形居中','dim');
 const picker=opts('glyphStrokePosition',l.glyphStrokePosition||'center',glyphStrokePositions,'字形描边位置');
 const choice=glyphStrokeWritableContext(v)?picker:label(glyphStrokePositions.find(([k])=>k===(l.glyphStrokePosition||'center'))?.[1]||'居中','dim');
 return '<div class="glyphStrokePositionField">'+label('位置','dim')+choice+'</div>'+
  (!glyphStrokeSupported(v,l)?label('这段文字、字体或组合效果暂不能准确显示内外描边。预览为居中，请改回居中或关闭此层再导出。','dim'):'')
}
const glyphStrokeUnavailable=v=>paintList(v).some(l=>l?.enabled&&glyphStrokeMark(l)&&!glyphStrokeSupported(v,l));
function glyphStrokeNewTextFallback(p,o,text){
 if(!hasGlyphStrokeSchema(doc))return false;
 for(const {d,w} of websiteScenes(p)){
  if(!onStaticBoard(o,d))continue;
  const v=resolved(o,d,w);
  if(!glyphStrokeUnavailable(v)&&glyphStrokeUnavailable({...v,text}))return true
 }
 return false
}
function glyphStrokeCheckWebsite(v){
 if(glyphStrokeUnavailable(v))
  throw Error('未生成网站 ZIP：有文字的内外描边与当前内容或效果不相容。请将该描边设为居中或关闭。')
}
function glyphStrokeSlots(p){
 const marked=hasGlyphStrokeSchema(p),slots=new WeakSet();
 if(Object.hasOwn(p,'glyphStrokeBase')!==marked||marked&&(typeof p.glyphStrokeBase!=='string'||p.glyphStrokeBase===glyphStrokeSchema))
  throw Error('字形内外描边需要相容的新版工程。');
 if(!marked)return slots;
 const accept=v=>{if(!Array.isArray(v?.paints))return;for(const l of v.paints)if(l&&typeof l==='object'&&!Array.isArray(l)&&glyphStrokeMark(l)&&l.type==='stroke'&&l.target==='glyph'&&
  Number.isFinite(l.width)&&l.width>=.5&&l.width<=80&&Number.isFinite(l.alpha)&&l.alpha>=0&&l.alpha<=100&&
  /^(#[0-9a-f]{6}|transparent)$/i.test(l.color)&&blends.some(([k])=>k===l.mode)&&typeof l.enabled==='boolean')slots.add(l)};
 const layer=o=>{if(o?.kind!=='text')return;accept(o);accept(o.own);accept(o.local);for(const v of Object.values(o.variants||{}))accept(v)};
 for(const page of p.pages)for(const o of Array.isArray(page.layers)?page.layers:[])layer(o);
 for(const part of Object.values(p.parts||{})){if(!Array.isArray(part?.tree))continue;for(const o of part.tree)layer(o);if(part.tree.some(o=>o?.kind==='text'&&o.part===part.root))accept(part.source)}
 for(const o of Array.isArray(p.bench?.layers)?p.bench.layers:[])layer(o);
 for(const style of Object.values(p.styles))accept(style?.values);
 return slots
}
function glyphStrokePayload(o){return [o,o?.own,o?.local,...Object.values(o?.variants||{})].some(v=>Array.isArray(v?.paints)&&v.paints.some(glyphStrokeMark))}
let glyphStrokeFork=null;
function glyphStrokeWrite(o,d,scope,list){
 if(scope==='all')o.paints=list;
 else ((o.variants??={})[d]??={}).paints=list
}
function glyphStrokeFocus(){Array.from(document.querySelectorAll('select[data-layer-val=glyphStrokePosition]:not(:disabled)')).find(n=>n.getClientRects().length)?.focus({preventScroll:true})}
function glyphStrokeChoice(input,position){
 const o=one();if(!o||sel.length!==1)return;
 const p=pg(),v=inspected(o),before=paintList(v),i=fxIndex,l=before[i],d=dev,s=scope,owner=doc,n=rev;
 if(!l||l.type!=='stroke'||l.target!=='glyph')return;
 const current=l.glyphStrokePosition||'center',same=()=>doc===owner&&pg()===p&&dev===d&&scope===s&&rev===n&&one()===o&&fxIndex===i&&
   JSON.stringify(paintList(inspected(o)))===JSON.stringify(before);
 if(!glyphStrokePositions.some(([k])=>k===position)||current===position)return;
 input.value=current;
 const canCenter=position==='center'&&glyphStrokeMark(l)&&glyphStrokeWritableContext(v);
 if(!glyphStrokeWritable(v,l)&&!canCenter){notice('这一处暂不能修改字形描边位置。请选择受支持的独立文字或当前设备范围。');return}
 const next=clone(before);
 if(position==='center')delete next[i].glyphStrokePosition;else next[i].glyphStrokePosition=position;
 if(hasGlyphStrokeSchema(owner)||position==='center'){
  change(()=>glyphStrokeWrite(o,d,s,next));glyphStrokeFocus();return
 }
 const job=glyphStrokeFork={pending:false},name=owner.name.slice(0,40)+' · 字形描边副本';
 const valid=()=>glyphStrokeFork===job&&same()&&glyphStrokeWritable(inspected(o),paintList(inspected(o))[i]);
 dialog(dialogHead('启用字形内外描边')+'<form class="prompt glyphStrokeFork"><p>这项样式需要新版工程。旧稿保持原样。</p><strong>'+
  esc(name)+'</strong><p role="status" hidden></p><footer>'+B('cancel','','取消')+'<button type="submit" class="primary">在副本中启用</button></footer></form>');
 const form=$('form.glyphStrokeFork',modal),status=$('[role=status]',form),submit=$('[type=submit]',form);
 $('[data-a=cancel]',form)?.focus({preventScroll:true});
 modal.addEventListener('close',()=>{if(glyphStrokeFork===job&&!job.pending){glyphStrokeFork=null;if(same())glyphStrokeFocus()}},{once:true});
 form.onsubmit=async e=>{
  e.preventDefault();if(job.pending||!valid())return;
  const buttons=Array.from(form.querySelectorAll('button'));buttons.forEach(b=>b.disabled=true);job.pending=true;
  status.hidden=false;status.textContent='正在保存独立的字形描边副本…';let beforeSnap,nextDoc;
  try{
   validate(owner);beforeSnap=snapshot();beforeSnap.doc.id=id();beforeSnap.doc.name=name;beforeSnap.doc.time=Date.now();delete beforeSnap.doc.template;
   beforeSnap.doc.glyphStrokeBase=nestedClipBase(beforeSnap.doc);writeVisualRootSchema(beforeSnap.doc,glyphStrokeSchema);
   nextDoc=clone(beforeSnap.doc);const row=nextDoc.pages[beforeSnap.pi].layers.find(x=>x.id===o.id);
   if(!row)throw Error('Missing current text');
   glyphStrokeWrite(row,d,s,next);validate(nextDoc);
   if(new Blob([JSON.stringify(nextDoc)]).size>80000000)throw Error('Project exceeds WCP size');
   await storage('add',nextDoc)
  }catch{
   job.pending=false;buttons.forEach(b=>b.disabled=false);status.textContent='未能创建副本。原稿没有改动。';submit.focus({preventScroll:true});return
  }
  const restore=valid();glyphStrokeFork=null;if(modal.open)modal.close();
  if(!restore){notice('字形描边副本已保存，旧稿未改。');return}
  recoverySession=null;doc=nextDoc;beginRecovery(nextDoc);past=[beforeSnap];future=[];rev=++savedRev;dirty=false;render();glyphStrokeFocus();
  notice('已打开字形描边副本。旧稿保留。')
 }
}
modal.addEventListener('cancel',e=>{if(glyphStrokeFork?.pending)e.preventDefault()});
