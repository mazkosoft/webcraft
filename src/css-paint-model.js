export function splitCSSList(value) {
  if (typeof value !== 'string') throw new TypeError('CSS list must be a string');
  const source = value.trim();
  if (!source || /^none$/i.test(source)) return [];
  const items = [];
  let start = 0, depth = 0, quote = '', escaped = false, comment = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (comment) { if (ch === '*' && next === '/') { comment = false; i++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '/' && next === '*') { comment = true; i++; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '\\') { i++; if (i >= source.length) throw new SyntaxError('Trailing escape'); continue; }
    if (ch === '(') depth++;
    else if (ch === ')') { if (!depth) throw new SyntaxError('Unbalanced parenthesis'); depth--; }
    else if (ch === ',' && depth === 0) {
      const item = source.slice(start, i).trim(); if (!item) throw new SyntaxError('Empty CSS list item');
      items.push(item); start = i + 1;
    }
  }
  if (quote || escaped || comment || depth) throw new SyntaxError('Unbalanced CSS list');
  const tail = source.slice(start).trim(); if (!tail) throw new SyntaxError('Empty CSS list item');
  items.push(tail); return items;
}
export function editCSSList(value, index, replacement) {
  const items = splitCSSList(value);
  if (!Number.isInteger(index) || index < 0 || index > items.length || (index === items.length && replacement === null)) throw new RangeError('Invalid CSS list index');
  if (replacement !== null) {
    if (typeof replacement !== 'string') throw new TypeError('Replacement must be a string or null');
    const parsed = replacement.trim().toLowerCase()==='none'?['none']:splitCSSList(replacement);
    if (parsed.length !== 1) throw new SyntaxError('Replacement must be one CSS list item');
    if (index === items.length) items.push(parsed[0]); else items[index] = parsed[0];
  } else items.splice(index, 1);
  return items.length ? items.join(', ') : 'none';
}

/** Read images from a background shorthand without resolving or discarding var() links. */
export function backgroundImageValue(css={}){
 if(css['background-image']!==undefined)return css['background-image'];
 if(!css.background)return 'none';
 return splitCSSList(css.background).map(layer=>{
  const match=/(?:^|\s)((?:repeating-)?(?:linear|radial|conic)-gradient|url|image-set|cross-fade|var)\(/i.exec(layer);if(!match)return 'none';
  const start=match.index+match[0].indexOf(match[1]);let depth=0,quote='',escaped=false;
  for(let i=start;i<layer.length;i++){const ch=layer[i];if(quote){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch===quote)quote='';continue;}if(ch==='"'||ch==="'"){quote=ch;continue;}if(ch==='(')depth++;if(ch===')'&&!--depth)return layer.slice(start,i+1);}
  return 'none';
 }).join(', ')||'none';
}

/** Only expose numeric controls for explicitly colored, pixel-based shadows. */
export function parsePixelBoxShadow(entry){
 if(typeof entry!=='string')return null;
 const color=entry.match(/rgba?\([^)]*\)|#[a-f0-9]{3,8}\b|\b(?:black|white|transparent)\b/i)?.[0];
 if(!color)return null;
 const rest=entry.replace(color,'').trim(),inset=/\binset\b/i.test(rest);
 const tokens=rest.replace(/\binset\b/i,'').trim().split(/\s+/);
 if(tokens.length<2||tokens.length>4||tokens.some(t=>!/^[-+]?(?:\d*\.)?\d+px$/i.test(t)&&!/^[-+]?0(?:\.0+)?$/.test(t)))return null;
 const values=tokens.map(parseFloat);while(values.length<4)values.push(0);
 if(values.some(v=>!Number.isFinite(v))||values[2]<0)return null;
 return {values,color,inset};
}

/** Patch one numeric shadow field, preserving all unrelated declarations. */
export function editPixelBoxShadow(entry,field,value){
 const shadow=parsePixelBoxShadow(entry);
 if(!shadow)throw Error('原始阴影不能安全转换为数值');
 if(field==='inset'){
  if(typeof value!=='boolean')throw Error('内阴影状态无效');
  shadow.inset=value;
 }else if(field==='color'){
  if(typeof value!=='string'||!parsePixelBoxShadow('0px 0px '+value))throw Error('阴影颜色无效');
  shadow.color=value;
 }else{
  const index=['x','y','blur','spread'].indexOf(field);
  if(index<0||typeof value!=='number'||!Number.isFinite(value)||index===2&&value<0)throw Error('阴影数值无效');
  shadow.values[index]=value;
 }
 return (shadow.inset?'inset ':'')+shadow.values.map(n=>n+'px').join(' ')+' '+shadow.color;
}
