/** Safe, reversible resizing of adjacent CSS Grid tracks (columns or rows).
 * Keep supported author units intact. Unsupported expressions stay read-only.
 * A factory is used because the same logic runs in the host and injected canvas.
 */
export function createGridTrackEditor(){
 const tokens=value=>{
  const out=[];let token='',round=0,square=0,quote='';
  for(const c of String(value||'').trim()){
   if(quote){token+=c;if(c===quote)quote='';continue;}
   if(c==='"'||c==="'"){quote=c;token+=c;continue;}
   if(c==='(')round++;else if(c===')')round--;else if(c==='[')square++;else if(c===']')square--;
   if(/\s/.test(c)&&round===0&&square===0){if(token){out.push(token);token='';}}
   else token+=c;
  }
  if(token)out.push(token);return out;
 };
 function expand(source){
  const list=[];
  for(const item of tokens(source)){
   const repeat=/^repeat\(\s*(\d+)\s*,\s*(.+)\)$/i.exec(item);
   if(repeat){
    const n=Number(repeat[1]);if(n<1||n>12)return null;
    const inside=expand(repeat[2]);if(!inside||list.length+n*inside.length>12)return null;
    for(let i=0;i<n;i++)list.push(...inside);
   }else{if(/^repeat\(/i.test(item)||item.startsWith('[')||item.endsWith(']')||list.length>=12)return null;list.push(item);}
  }
  return list.length?list:null;
 }
 function parse(token){
  const source=String(token||'').trim();
  const m=/^(\d+(?:\.\d+)?|\.\d+)(fr|px)$/i.exec(source);
  if(m)return {unit:m[2].toLowerCase(),n:Number(m[1]),wrapper:false};
  const minmax=/^minmax\(\s*0(?:px)?\s*,\s*(\d+(?:\.\d+)?|\.\d+)(fr|px)\s*\)$/i.exec(source);
  if(minmax)return {unit:minmax[2].toLowerCase(),n:Number(minmax[1]),wrapper:true};
  return null;
 }
 function describe(author,computed){
  const measured=expand(computed),sizes=measured?.map(x=>/^\d+(?:\.\d+)?px$/i.test(x)?Number.parseFloat(x):NaN)||[];
  const authored=expand(author),matching=authored?.length===sizes.length&&authored.every(s=>parse(s));
  const source=(matching?authored:measured)||[];
  const parsed=source.map(parse),usable=source.length>=2&&source.length<=12&&parsed.every(Boolean)&&sizes.length===source.length&&sizes.every(x=>Number.isFinite(x)&&x>0);
  const safePairs=usable?parsed.slice(0,-1).map((p,i)=>p.unit===parsed[i+1].unit&&p.wrapper===parsed[i+1].wrapper):[];
  return {tracks:source,widths:sizes,parsed,safePairs,editable:usable&&safePairs.some(Boolean),inherited:!matching,
   reason:!usable?'浏览器无法可靠识别当前轨道；请在 CSS 属性中调整。':!safePairs.some(Boolean)?'相邻轨道的单位或约束不同，请使用 CSS 属性调整。':'',
   source:source.join(' ')};
 }
 const formatted=n=>String(Number(n.toFixed(4)));
 function resize(author,computed,boundary,delta,{minPx=20}={}){
  const d=describe(author,computed),i=Number(boundary);
  if(!Number.isInteger(i)||i<0||i>=d.safePairs.length||!d.safePairs[i])throw Error(d.reason||'相邻轨道的约束不同，不能安全拖动。');
  if(!Number.isFinite(delta))throw Error('轨道尺寸变化无效');
  const left=d.widths[i],right=d.widths[i+1];
  const change=Math.max(minPx-left,Math.min(right-minPx,delta));
  if(left+change<=0||right-change<=0)throw Error('轨道尺寸不能缩小到零');
  const a=d.parsed[i],b=d.parsed[i+1];
  let x,y;
  if(a.unit==='fr'){
   const weight=a.n+b.n,ratio=(left+change)/(left+right);
   x=Math.max(.001,weight*ratio);y=weight-x;
  }else{x=a.n+change;y=b.n-change;}
  const format=(v,t)=>t.wrapper?`minmax(0, ${formatted(v)}${t.unit})`:`${formatted(v)}${t.unit}`;
  const updated=[...d.tracks];updated[i]=format(x,a);updated[i+1]=format(y,b);
  return {value:updated.join(' '),inherited:d.inherited,change};
 }
 return {tokens,expand,describe,resize};
}
