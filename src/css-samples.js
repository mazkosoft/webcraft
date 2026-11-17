/** Serialized into the source page. Samples carry real DOM context, never guessed components. */
export function createCSSSamples({send,selector,selectorInfo,getSources,getAppearanceBounds}){
 let requests=[],timer=null,needDOM=false,generation=0;
 const absolute=(value,base)=>{try{return /^(?:#|data:)/i.test(value)?value:new URL(value,base).href;}catch{return value;}};
 const urls=(css,base)=>css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi,(all,a,b,c)=>'url('+JSON.stringify(absolute(a??b??c,base))+')');
 function sheetText(sheet,seen=new Set()){
  if(seen.has(sheet))return '';seen.add(sheet);let rules;try{rules=sheet.cssRules;}catch{return '';}
  return [...rules].map(rule=>{
   if(rule.styleSheet){let text=sheetText(rule.styleSheet,new Set(seen));if(rule.media?.mediaText)text='@media '+rule.media.mediaText+'{'+text+'}';if(rule.supportsText)text='@supports '+rule.supportsText+'{'+text+'}';if(rule.layerName!==null&&rule.layerName!==undefined)text='@layer '+rule.layerName+'{'+text+'}';return text;}
   return urls(rule.cssText,sheet.href||document.baseURI);
  }).join('\n');
 }
 function captureDOM(){
  const clone=document.documentElement.cloneNode(true),originals=[document.documentElement,...document.documentElement.querySelectorAll('*')],copies=[clone,...clone.querySelectorAll('*')];
  for(let i=0;i<copies.length;i++){
   const node=copies[i],original=originals[i];
   for(const a of [...node.attributes]){
    if(/^on/i.test(a.name)||['srcdoc','action','formaction','autofocus'].includes(a.name))node.removeAttribute(a.name);
    else if(['src','href','poster','xlink:href'].includes(a.name)){const value=absolute(a.value,document.baseURI);if(/^(?:javascript|vbscript):/i.test(value))node.removeAttribute(a.name);else node.setAttribute(a.name,value);}
    else if(a.name==='style')node.setAttribute('style',urls(a.value,document.baseURI));
   }
   if(node.localName==='img'){if(original.currentSrc)node.setAttribute('src',original.currentSrc);node.removeAttribute('srcset');node.removeAttribute('sizes');}
  }
  clone.querySelectorAll('script,noscript,iframe,object,embed,base,link,style,meta[http-equiv],[data-studio-ui]').forEach(el=>el.remove());
  let head=clone.querySelector('head');if(!head){head=document.createElement('head');clone.prepend(head);}const base=document.createElement('base');base.href=document.baseURI;head.prepend(base);
  const html='<!doctype html>'+clone.outerHTML;
  return html.length<=3e6?html:null;
 }
 function snapshot(){
  timer=null;const sources=getSources(),records=[...sources.values()].flatMap(s=>s.rules),samples=[];
  for(const request of requests){const record=records.find(r=>r.id===request.id);if(!record)continue;let hits=[];
   const branches=selectorInfo(record.effectiveSelector,true).branches;
   if(record.kind==='style')try{hits=[...document.querySelectorAll(branches.map(b=>b.query).join(','))].filter(el=>!el.closest('[data-studio-ui]'));}catch{}
   const animationName=record.kind==='keyframe'?record.conditions.find(c=>/^@(?:-webkit-)?keyframes\s/.test(c))?.replace(/^@(?:-webkit-)?keyframes\s+/, '').replace(/^["']|["']$/g,''):null;
   if(animationName)hits=[...new Set(document.getAnimations().filter(a=>a.animationName===animationName).map(a=>a.effect?.target).filter(Boolean))];
   let reference=request.reference?hits.find(el=>selector(el)===request.reference):null;reference??=hits.find(el=>{const r=el.getBoundingClientRect();return r.width&&r.height;})||hits[0];
   const part=reference?branches.find(b=>{try{return reference.matches(b.query);}catch{return false;}})?.part||null:null;
   const style=reference?getComputedStyle(reference,part?'::'+part:null):null,owner=reference?.getBoundingClientRect();let box=owner?{x:owner.x,y:owner.y,w:owner.width,h:owner.height}:null;
   if(part&&reference)try{box=getAppearanceBounds(reference,part)||box;}catch{}
   const names=new Set(['position','left','right','top','bottom','display','width','height','min-width','max-width','min-height','max-height','box-shadow','filter','border-radius','border-width','border-style','border-color','padding-left','padding-top','padding-right','padding-bottom','gap','column-gap','background-color','background-image','opacity','font-size','color','fill','stroke','stroke-width','transform','rotate','box-sizing',...Object.keys(record.css)]);
   const animations=reference?reference.getAnimations({subtree:true}).slice(0,100).map(a=>{const frames=a.effect.getKeyframes();return {target:selector(a.effect.target),name:a.animationName||a.transitionProperty||'',kind:a.animationName!==undefined?'animation':a.transitionProperty!==undefined?'transition':'script',time:Number(a.currentTime)||0,duration:Number(a.effect.getTiming().duration)||0,delay:Number(a.effect.getTiming().delay)||0,timing:a.effect.getTiming(),frames:frames.length<=60?frames:null,state:a.playState};}):[];
   samples.push({animations,animationName,keyframe:record.kind==='keyframe'?(record.selector==='from'?0:record.selector==='to'?1:parseFloat(record.selector)/100):null,active:record.conditions.every(condition=>{try{if(/^@media\b/.test(condition))return matchMedia(condition.replace(/^@media\s*/,'')).matches;if(/^@supports\b/.test(condition))return CSS.supports(condition.replace(/^@supports\s*/,''));return true;}catch{return false;}}),id:record.id,reference:reference?selector(reference):null,count:hits.length,part,rect:box,owner:owner?{x:owner.x,y:owner.y,w:owner.width,h:owner.height}:null,namespace:reference?.namespaceURI,computed:style?Object.fromEntries([...names].map(n=>[n,style.getPropertyValue(n)])):{},variables:style?Object.fromEntries(Object.keys(record.css).filter(n=>n.startsWith('--')).map(n=>[n,style.getPropertyValue(n)])): {},references:hits.slice(0,20).map(el=>({key:selector(el),name:el.id||el.textContent.trim().slice(0,25)||el.localName}))});
  }
  const css=[...document.styleSheets].filter(s=>!s.ownerNode?.closest('[data-studio-ui]')).map(s=>{const text=sheetText(s);return s.media?.mediaText?'@media '+s.media.mediaText+'{'+text+'}':text;}).join('\n');
  const data={baseURL:location.href,classes:[...new Set([...document.querySelectorAll('[class]')].flatMap(el=>[...el.classList]))].slice(0,10000),generation,css:css.length<=3e6?css:'',width:innerWidth,height:innerHeight,scroll:{x:scrollX,y:scrollY},samples};
  if(needDOM){data.html=captureDOM();needDOM=false;}send('source-style-samples',data);
 }
 function refresh(full=false,delay=32){if(!requests.length)return;needDOM||=full;if(!timer)timer=setTimeout(snapshot,delay);}
 addEventListener('resize',()=>{if(requests.length)refresh();});
 return {receive(d){if(d.type==='style-samples'){requests=(d.requests||[]).slice(0,12);generation=d.generation||0;if(requests.length)refresh(!!d.full);else{clearTimeout(timer);timer=null;}}if(d.type==='style-sample-playback'){let el;try{el=document.querySelector(d.reference);}catch{}for(const a of el?.getAnimations({subtree:true})||[]){if(d.action==='play')a.play();else{a.pause();if(d.action==='seek'){const t=a.effect.getTiming(),duration=Number(t.duration);if(Number.isFinite(duration))a.currentTime=(Number(t.delay)||0)+duration*Math.min(.999999,Math.max(0,Number(d.progress)||0));}}}refresh();}},refresh};
}
