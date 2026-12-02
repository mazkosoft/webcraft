import {layoutProperties} from './layout-model.js';
import {mediaFor} from './document-model.js';
import {validateVisualStates} from './interaction-model.js';

const responsiveCSS=new Set([...layoutProperties,'grid-row','grid-column',
 'background-color','background-image','border-color','border-style','border-width','border-radius',
 'color','font-family','font-size','font-weight','line-height','letter-spacing','text-align','opacity','box-shadow',
 'left','top','right','bottom','translate']);
const safe=(key,value)=>responsiveCSS.has(key)&&typeof value==='string'&&value.length>0&&value.length<=1500&&
 !/[<>{};\\\x00-\x1f]/.test(value)&&!/url\s*\(/i.test(value)&&
 (typeof CSS==='undefined'||typeof CSS.supports!=='function'||CSS.supports(key,value));

/**
 * Admit passive CSS layout and appearance variants. Advanced/unknown variants
 * stay in the explicit runtime fallback rather than being silently omitted.
 */
export function planResponsiveLayout(variants){
 if(!variants||typeof variants!=='object'||Array.isArray(variants))return null;
 const entries=Object.entries(variants);
 if(!entries.length||entries.length>3)return null;
 const rules=[];
 for(const [breakpoint,variant] of entries){
  if(!Object.hasOwn(mediaFor,breakpoint)||!variant||typeof variant!=='object'||Array.isArray(variant)||
   Object.keys(variant).some(key=>key!=='css')||!variant.css||typeof variant.css!=='object'||Array.isArray(variant.css))return null;
  const declarations=Object.entries(variant.css);
  if(!declarations.length||declarations.length>24||declarations.some(([key,value])=>!safe(key,value)))return null;
  rules.push({breakpoint,media:mediaFor[breakpoint],declarations});
 }
 return rules;
}

const snapshotTags=new Set('section article main header footer nav aside div p span h1 h2 h3 h4 h5 h6 ul ol li strong em b i small a img button'.split(' '));
const snapshotStyles=new Set([...layoutProperties,
 'position','left','right','top','bottom','translate','margin','margin-top','margin-right','margin-bottom','margin-left',
 'background-color','color','border','border-radius','border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius','font-size','font-family','font-weight','line-height','text-align','overflow','min-height','box-sizing','white-space','text-decoration','object-fit','object-position','aspect-ratio','font-style','letter-spacing','opacity','box-shadow','background-image','background-size','background-position','background-repeat','grid-column','grid-row','flex-grow','flex-shrink','flex-basis','align-self',...['top','right','bottom','left'].flatMap(side=>['width','style','color'].map(part=>'border-'+side+'-'+part))]);
export function portableSnapshotStyle(key,value){
 return snapshotStyles.has(key)&&typeof value==='string'&&value.length>0&&value.length<=1000&&
  !/[<>{};\\\x00-\x1f]/.test(value)&&!/url\s*\(/i.test(value)&&
  (typeof CSS==='undefined'||typeof CSS.supports!=='function'||CSS.supports(key,value));
}
export function snapshotRasterPath(path){
 return typeof path==='string'&&path.length<500&&/\.(?:png|jpe?g|gif|webp|avif)$/i.test(path)&&
  !/[\\?#:\x00-\x1f]/.test(path)&&path.split('/').every(part=>part&&!part.startsWith('.')&&part!=='node_modules'&&part!=='__MACOSX');
}
export function snapshotImageSources(snapshot){
 const result=[];
 function visit(node){
  if(node?.tag==='img'&&node.attrs?.src)result.push(node.attrs);
  node?.children?.forEach(visit);
 }
 visit(snapshot);return result;
}
export const siteSnapshotClasses=value=>typeof value==='string'&&value.length<=512&&value.split(' ').every(name=>/^hs-style-[\p{L}\p{N}_-]+$/u.test(name));
// State metadata on portable snapshots is restricted to the editor's
// appearance controls. No selector, script, URL or behavior is transferred.
const portableStateProperties=new Set(['background-color','color','opacity','transform','box-shadow','border-color','border-radius']);
export function portableSnapshotStates(states){
 try{validateVisualStates(states);}catch{return false;}
 return Object.entries(states).every(([name,entries])=>name==='transitionMs'||
  Object.entries(entries).every(([key,value])=>portableStateProperties.has(key)&&value.length>0&&
   value.length<=1000&&!/url\s*\(/i.test(value)&&(typeof CSS==='undefined'||typeof CSS.supports!=='function'||CSS.supports(key,value))));
}
/** Deliberately narrow: content blocks and explicit non-submitting buttons. */
export function safeLayoutSnapshot(node,depth=0,count={value:0}){
 if(++count.value>40||depth>6||!node||typeof node!=='object'||Array.isArray(node))return false;
 if(Object.hasOwn(node,'text'))return Object.keys(node).length===1&&typeof node.text==='string'&&node.text.length<=10000;
 if(!snapshotTags.has(node.tag)||Object.keys(node).some(key=>!['tag','attrs','styles','children','states'].includes(key))||
 !node.attrs||Array.isArray(node.attrs)||Object.keys(node.attrs).some(key=>!(key==='class'&&siteSnapshotClasses(node.attrs.class)||node.tag==='a'&&key==='href'||node.tag==='img'&&['src','alt'].includes(key)||node.tag==='button'&&key==='type'))||
 (node.tag==='button'&&node.attrs.type!=='button')||
 (node.states!==undefined&&(node.tag!=='button'||!portableSnapshotStates(node.states)))||
 (node.tag==='img'&&(!snapshotRasterPath(typeof node.attrs.src==='string'?node.attrs.src.replace(/^(?:\.\.\/)+/,''):null)||
   node.attrs.alt!==undefined&&(typeof node.attrs.alt!=='string'||node.attrs.alt.length>500)||node.children?.length))||
 (node.tag==='a'&&(!node.attrs.href||!(/^(?:#[A-Za-z0-9_-]{1,80}|\/?(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.html?(?:#[A-Za-z0-9_-]{1,80})?|https:\/\/[a-z0-9.-]+(?:\/[^\s<>\"'\\]*)?)$/i.test(node.attrs.href))))||
 !node.styles||!Array.isArray(node.children)||node.children.length>30)return false;
 for(const [key,value]of Object.entries(node.styles)){
  if(!portableSnapshotStyle(key,value))return false;
 }
 return node.children.every(child=>safeLayoutSnapshot(child,depth+1,count));
}
