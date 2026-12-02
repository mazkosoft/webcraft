import {cssTokens} from './layout-model.js';

// Editor X/Y are offsets in the element's local CSS coordinate system,
// not new absolute positions. CSS translate keeps the parent's flow and the
// child's authored widths/height/percentages intact at every breakpoint.
export function nativeNestedTranslation(design,base='none'){
 const {x,y}=design||{};
 if(x===undefined&&y===undefined)return null;
 if([x,y].some(n=>n!==undefined&&(!Number.isFinite(n)||Math.abs(n)>100000)))return null;
 const parts=!base||base==='none'?[]:cssTokens(base);
 if(parts.length>2||parts.some(part=>
  !/^(?:[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?(?:px|%|em|rem|vw|vh)?|(?:calc|min|max|clamp)\([\d\w.%+*/(),\s-]+\))$/i.test(part)||
  /(?:url|var|env)\s*\(/i.test(part)))return null;
 const axis=(prior,change=0)=>{
  if(!prior||/^[-+]?0(?:px)?$/.test(prior))return (change||0)+'px';
  if(!change)return prior;
  return 'calc('+prior+(change<0?' - ':' + ')+Math.abs(change)+'px)';
 };
 const css=axis(parts[0],x)+' '+axis(parts[1],y);
 return typeof CSS==='undefined'||CSS.supports('translate',css)?css:null;
}
