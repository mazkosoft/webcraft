import {validateCSSMap} from './structural-model.js';
import {validateAppearance} from './appearance-model.js';
import {validateGradient} from './drawing.js';

// Only visual paint/type/effects travel. Never copy geometry, DOM ownership,
// asset paths, scripts, responsive constraints, interaction or layer identity.
export const transferableStyleKeys=new Set([
 'opacity','color','background-color','background-image','font-family',
 'font-size','font-weight','font-style','line-height','letter-spacing',
 'text-align','text-decoration','border-width','border-style','border-color',
 'border-radius','box-shadow','filter','mix-blend-mode','fill','stroke','stroke-width'
]);
export function captureLayerStyle(patch={}){
 const css={};
 for(const [key,value] of Object.entries(patch.css||{}))
  if(transferableStyleKeys.has(key))css[key]=value;
 validateCSSMap(css);
 const appearance=patch.appearance===undefined?undefined:structuredClone(patch.appearance);
 if(appearance!==undefined)validateAppearance(appearance);
 const gradient=patch.design?.gradient===undefined?undefined:structuredClone(patch.design.gradient);
 if(gradient!==undefined&&gradient!==null)validateGradient(gradient);
 const strokeGradient=patch.design?.strokeGradient===undefined?undefined:structuredClone(patch.design.strokeGradient);
 if(strokeGradient!==undefined&&strokeGradient!==null)validateGradient(strokeGradient);
 return structuredClone({css,appearance,gradient,strokeGradient});
}
export function applyLayerStyle(patch={},clipboard){
 if(!clipboard||typeof clipboard!=='object'||Array.isArray(clipboard))throw Error('样式剪贴板无效');
 if(!clipboard.css||typeof clipboard.css!=='object'||Array.isArray(clipboard.css)||
  Object.keys(clipboard.css).some(key=>!transferableStyleKeys.has(key)))
  throw Error('样式剪贴板包含不支持的属性');
 validateCSSMap(clipboard.css);
 if(clipboard.appearance!==undefined)validateAppearance(clipboard.appearance);
 if(clipboard.gradient!==undefined&&clipboard.gradient!==null)validateGradient(clipboard.gradient);
 if(clipboard.strokeGradient!==undefined&&clipboard.strokeGradient!==null)validateGradient(clipboard.strokeGradient);
 const next=structuredClone(patch);
 next.css={...next.css,...structuredClone(clipboard.css)};
 if(clipboard.appearance!==undefined)next.appearance=structuredClone(clipboard.appearance);
 if(clipboard.gradient!==undefined)(next.design??={}).gradient=structuredClone(clipboard.gradient);
 if(clipboard.strokeGradient!==undefined)(next.design??={}).strokeGradient=structuredClone(clipboard.strokeGradient);
 return next;
}
