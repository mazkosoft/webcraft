import {validateCSSMap} from './structural-model.js';
import {cleanStyle} from './model.js';
import {validateGradient} from './drawing.js';
export const appearanceProperties=new Set('opacity left top right bottom width height border-radius filter background-color background-image transform mix-blend-mode'.split(' '));
export function validateAppearance(value){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('外观记录无效');for(const [part,item]of Object.entries(value)){if(!['before','after'].includes(part))throw Error('不支持的外观层');if(item===null)continue;if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).some(k=>!['css','gradient','hidden','name'].includes(k)))throw Error('外观参数无效');if(item.name!==undefined&&(typeof item.name!=='string'||item.name.length>100))throw Error('外观名称无效');if(item.hidden!==undefined&&typeof item.hidden!=='boolean')throw Error('外观显隐无效');if(item.gradient!==undefined)validateGradient(item.gradient);if(item.css)validateCSSMap(item.css);}return value;}

/** The selected appearance is an explicit DOM pseudo-element, never an inferred group. */
export function targetAppearance(patch={},part=null){return part?patch.appearance?.[part]||{}:patch;}
export function projectAppearance(info,part=null){
 if(!info||!part)return info;
 const appearance=info.appearance?.find(item=>item.part===part);if(!appearance)return null;
 return {...info,name:appearance.name,css:{...appearance.css},background:appearance.css['background-color'],backgroundImage:appearance.css['background-image']||'none',vector:false,svgCSS:false};
}

/** Create only in an available pseudo slot, without changing owner layout. */
export function availableDecorationSlots(info,items={}){
 if(!info||info.locked||info.nodeType===3||!['relative','absolute','fixed','sticky'].includes(info.css?.position)||!['div','section','article','main','aside','header','footer','nav','figure','a','button','span','label'].includes(info.tag)||info.namespace==='http://www.w3.org/2000/svg')return [];
 return ['before','after'].filter(part=>!Object.hasOwn(items,part)&&!info.appearance?.some(item=>item.part===part));
}
export function createNativeDecoration(info,items,part){
 if(!availableDecorationSlots(info,items).includes(part))throw Error('请选择已有定位的容器及空闲装饰位置');
 const next=structuredClone(items||{});
 next[part]={name:part==='before'?'前置装饰':'后置装饰',css:{content:'""',position:'absolute',left:'0px',top:'0px',width:'100%',height:'28%','background-color':'rgba(255, 255, 255, 0.25)','pointer-events':'none'}};
 return validateAppearance(next);
}
