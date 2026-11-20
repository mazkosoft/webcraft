import {gradientCSS,safePaint,validateGradient} from './drawing.js';
import {validateCSSMap} from './structural-model.js';
import {applyLayerStyle} from './style-clipboard.js';

const textEffectKeys=['filter','box-shadow','mix-blend-mode'];
const finiteAlpha=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1;
const unitColor=s=>typeof s==='string'&&/^#[0-9a-f]{3,8}$/i.test(s);
const normalizedColor=(value,sourceCss)=>{
 const result=safePaint(value);
 if(result==='currentColor'){
  const c=sourceCss?.color;
  if(!c||!safePaint(c)||c==='currentColor')throw Error('源图形使用 currentColor，请先设置确定的填充颜色');
  return c;
 }
 return result;
};

/** Convert only a 1-path editor-owned SVG appearance to editable HTML text.
 * Unknown effects are rejected instead of silently disappearing. The caller
 * may apply the resulting clipboard as one normal, undoable source patch.
 */
export function vectorStyleForText(clipboard,{width=200,height=100}={}){
 if(!clipboard||typeof clipboard!=='object'||Array.isArray(clipboard)||
  !Array.isArray(clipboard.vectorPaint)||clipboard.vectorPaint.length!==1)
  throw Error('文字外观转换仅支持单路径可编辑 SVG 的样式');
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||width>100000||height>100000)
  throw Error('文字尺寸无效，无法转换 SVG 渐变');
 const p=clipboard.vectorPaint[0],stroke=safePaint(p.stroke),fill=safePaint(p.fill);
 if(p.fillLayers?.length||p.strokeLayers?.length)throw Error('SVG 多层填充和描边不能直接映射到 HTML 文字，请先合并为单层');
 if(p.strokeGradient||clipboard.strokeGradient)throw Error('SVG 描边渐变无法等效转为文字描边；请先改成实色描边');
 if(p.dash?.length||p.dashOffset)throw Error('SVG 虚线描边无法等效转为文字描边，请先改为实线');
 if(clipboard.appearance&&Object.keys(clipboard.appearance).length)
  throw Error('SVG 的 ::before/::after 附加外观不能自动映射为文字，请先去除');
 const opacity=clipboard.opacity??Number(clipboard.css?.opacity??1);
 if(!finiteAlpha(opacity)||!finiteAlpha(p.opacity)||!finiteAlpha(p.fillOpacity??1)||!finiteAlpha(p.strokeOpacity??1))
  throw Error('来源透明度无效');
 const visibleStroke=stroke!=='none'&&p.strokeWidth>0;
 const fillOpacity=p.fillOpacity??1,strokeOpacity=p.strokeOpacity??1;
 if(visibleStroke&&fillOpacity!==strokeOpacity)
  throw Error('文字渐变与描边暂不支持不同的透明度，避免意外改变外观');
 const resultCss=Object.fromEntries(Object.entries(clipboard.css||{}).filter(([key])=>textEffectKeys.includes(key)));
 let fillGradient=p.gradient??clipboard.gradient;
 if(fillGradient)fillGradient=validateGradient(fillGradient);
 if(fillGradient){
  if(fill==='none')throw Error('SVG 的无填充与渐变定义相冲突');
  resultCss['background-image']=gradientCSS(fillGradient,width,height);
  resultCss['background-clip']='text';
  resultCss['-webkit-background-clip']='text';
  resultCss.color='transparent';
  resultCss['-webkit-text-fill-color']='transparent';
 }else{
  resultCss.color=fill==='none'?'transparent':normalizedColor(fill,clipboard.css);
  resultCss['-webkit-text-fill-color']=resultCss.color;
  resultCss['background-image']='none';
  resultCss['background-clip']='border-box';
  resultCss['-webkit-background-clip']='border-box';
 }
 if(visibleStroke){
  if(!Number.isFinite(p.strokeWidth)||p.strokeWidth<0||p.strokeWidth>1000)
   throw Error('SVG 文字描边线宽无效');
  resultCss['-webkit-text-stroke']=p.strokeWidth+'px '+normalizedColor(stroke,clipboard.css);
 }else resultCss['-webkit-text-stroke']='0px transparent';
 validateCSSMap(resultCss);
 // One global opacity, not two independent fill/stroke transparency channels.
 const totalAlpha=opacity*p.opacity*(visibleStroke?strokeOpacity:fillOpacity);
 if(!finiteAlpha(totalAlpha))throw Error('文字透明度计算无效');
 return {css:resultCss,opacity:totalAlpha};
}

export function applyVectorStyleToText(patch,clipboard,options={}){
 if(patch?.element?.kind!=='text'&&!options.nativeText)
  throw Error('当前目标不是可编辑文字图层');
 if(patch?.element?.kind&&patch.element.kind!=='text')
  throw Error('不能将文字兼容样式应用到非文字图层');
 return applyLayerStyle(patch,vectorStyleForText(clipboard,options));
}
