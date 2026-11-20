import {layoutProperties} from './layout-model.js';
import {mediaFor} from './document-model.js';

const layoutCSS=new Set(layoutProperties);
const safe=(key,value)=>layoutCSS.has(key)&&typeof value==='string'&&value.length>0&&value.length<=1500&&
 !/[<>{};\x00-\x1f]/.test(value)&&
 (typeof CSS==='undefined'||typeof CSS.supports!=='function'||CSS.supports(key,value));

/**
 * Admit only CSS-layout-only breakpoint variants. Advanced/unknown variants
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

const snapshotTags=new Set('section article main header footer nav aside div p span h1 h2 h3 h4 h5 h6 ul ol li strong em b i small a'.split(' '));
const snapshotStyles=new Set([...layoutProperties,
 'position','left','right','top','bottom','margin','margin-top','margin-right','margin-bottom','margin-left',
 'background-color','color','border','border-radius','font-size','font-family','font-weight','line-height','text-align','overflow','min-height','box-sizing','white-space','text-decoration']);
/** Deliberately narrow: plain passive content containers, not imported DOM. */
export function safeLayoutSnapshot(node,depth=0,count={value:0}){
 if(++count.value>40||depth>6||!node||typeof node!=='object'||Array.isArray(node))return false;
 if(Object.hasOwn(node,'text'))return Object.keys(node).length===1&&typeof node.text==='string'&&node.text.length<=10000;
 if(!snapshotTags.has(node.tag)||Object.keys(node).some(key=>!['tag','attrs','styles','children'].includes(key))||
 !node.attrs||Object.keys(node.attrs).some(key=>node.tag!=='a'||key!=='href')||
 (node.tag==='a'&&(!node.attrs.href||!(/^(?:#[A-Za-z0-9_-]{1,80}|\/?(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.html?(?:#[A-Za-z0-9_-]{1,80})?|https:\/\/[a-z0-9.-]+(?:\/[^\s<>\"'\\]*)?)$/i.test(node.attrs.href))))||
 !node.styles||!Array.isArray(node.children)||node.children.length>30)return false;
 for(const [key,value]of Object.entries(node.styles)){
  if(!snapshotStyles.has(key)||typeof value!=='string'||value.length>1000||
   /[<>{};\x00-\x1f]/.test(value)||(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(key,value)))return false;
 }
 return node.children.every(child=>safeLayoutSnapshot(child,depth+1,count));
}
