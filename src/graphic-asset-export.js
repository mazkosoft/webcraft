import {compilePatches} from './source-project.js';
import {validateVector} from './drawing.js';

// Export only an editor-owned, self-contained vector. Placement and page CSS
// are not included: this is the artwork, not a screenshot of the website.
export function standaloneVectorAsset(patch,viewportWidth=1440){
 const element=patch?.element;
 if(element?.kind!=='vector'||!element.vector)throw Error('请选择一个可编辑的 SVG 矢量图层');
 if(element.imageFill||Object.values(patch.variants||{}).some(v=>v?.imageFill))
  throw Error('该图形包含外部图片蒙版；请导出完整网站以保留图片资源');
 validateVector(element.vector);
 const effective=compilePatches({artwork:structuredClone(patch)},[],viewportWidth).artwork;
 if(effective.element?.imageFill)throw Error('当前断点包含图片蒙版，不能单独导出');
 const w=Number(effective.design?.width??element.w);
 const h=Number(effective.design?.height??element.h);
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w>4096||h>4096||w*h>16777216)
  throw Error('图形导出尺寸必须在 1–4096 像素，且总像素不超过 1600 万');
 const width=Math.max(1,Math.round(w)),height=Math.max(1,Math.round(h));
 let svg=effective.element?.svg;
 if(typeof svg!=='string'||!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')||
  svg.length>500000||!svg.includes('style="width:100%;height:100%;display:block;overflow:visible"'))
  throw Error('生成的矢量数据不是受支持的独立 SVG');
 svg=svg.replace('style="width:100%;height:100%;display:block;overflow:visible"',`width="${width}" height="${height}"`);
 const label=String(patch.design?.name||'webcraft-vector').trim().slice(0,80)
  .replace(/\.(svg|png)$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/[. ]+$/,'')||'webcraft-vector';
 return {svg,width,height,filename:label};
}
