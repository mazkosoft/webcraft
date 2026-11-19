/**
 * Preserve author-supplied Grid track expressions. Never derive px from
 * computed widths, guess units, or rewrite minmax()/repeat() expressions.
 *
 * Browser CSS.supports is deliberately required for UI edits; the structural
 * validation is shared with Node tests and prevents unsafe declarations.
 */
const allowedFunctions=new Set(['repeat','minmax','min','max','clamp','calc','var','fit-content']);
export function gridTrackExpression(value,{property='grid-template-columns'}={}){
 if(!['grid-template-columns','grid-template-rows'].includes(property))
  throw Error('仅支持 Grid 行列轨道编辑');
 if(typeof value!=='string')throw Error('请直接输入 CSS 轨道表达式');
 const source=value.trim();
 if(!source||source.length>480)throw Error('Grid 轨道表达式不能为空或超过 480 字符');
 if(/[^a-z0-9_\-.,()%+*\/\s]/i.test(source)||/[;\r\n{}\\]/.test(source))
  throw Error('Grid 轨道表达式包含不受支持的字符');
 if(/\b(?:url|expression|attr|env|image|paint)\s*\(/i.test(source))
  throw Error('不支持可加载外部资源或不受控的 Grid 表达式');
 let depth=0;
 for(let i=0;i<source.length;i++){
  const ch=source[i];
  if(ch==='('){
   depth++;
   if(depth>8)throw Error('Grid 轨道表达式嵌套过深');
   const prefix=source.slice(0,i),match=/([a-z][a-z-]*)\s*$/i.exec(prefix);
   if(!match||!allowedFunctions.has(match[1].toLowerCase()))
    throw Error('包含不受支持的 Grid 函数');
  }else if(ch===')'){
   depth--;
   if(depth<0)throw Error('Grid 轨道括号未配对');
  }
 }
 if(depth!==0)throw Error('Grid 轨道括号未配对');
 // A raw unitless positive number is not a Grid track length; only 0 is.
 if(/^\d+(?:\.\d+)?$/.test(source)&&Number(source)!==0)
  throw Error('请写明列宽单位，例如 12rem、30% 或 1fr');
 if(typeof CSS!=='undefined'&&typeof CSS.supports==='function'&&!CSS.supports(property,source))
  throw Error('浏览器不支持该 Grid 轨道表达式，请检查语法或单位');
 return source;
}
