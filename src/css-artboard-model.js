/** Graphic handles retain source units; constraint replacement is always explicit. */
export function dragLength(value,used,delta,{override=false,min=0}={}){
 if(!Number.isFinite(used)||!Number.isFinite(delta))throw Error('无法取得有效样本尺寸');
 const match=/^(-?(?:\d*\.)?\d+)(px|%|em|rem|vw|vh|vmin|vmax)?$/i.exec(String(value??'').trim());
 if(!match){
  if(!override&&/^(?:var|calc|min|max|clamp)\(/.test(String(value).trim())&&!/\b(?:auto|none|normal|inherit|initial|unset)\b/.test(value)){
   const change=Math.max(min,used+delta)-used;if(Math.abs(change)<.0001)return value;const existing=/^calc\((.*) ([+-]) ([\d.]+)px\)$/.exec(value),base=existing?existing[1]:value,offset=Math.round((change+(existing?Number(existing[3])*(existing[2]==='-'?-1:1):0))*1000)/1000;return 'calc('+base+' '+(offset<0?'-':'+')+' '+Math.abs(offset)+'px)';
  }
  if(!override)throw Error('此参数使用自动或复合约束；勾选覆盖约束后才能改为固定像素');return Math.max(min,Math.round((used+delta)*100)/100)+'px';
 }
 const n=Number(match[1]),unit=match[2]||'px';if(unit!=='px'&&(!n||!used))throw Error('零值比例约束无法可靠换算，请明确改为像素');
 const next=Math.max(min,used+delta),result=unit==='px'?next:n*next/used;
 return Math.round(result*1000)/1000+unit;
}
export function normalizeBoardState(input={}){
 const number=(v,f=0)=>Number.isFinite(v)?Math.max(-20000,Math.min(20000,v)):f;
 const items=Object.create(null);for(const [key,value]of Object.entries(input?.items||{}).slice(0,1000)){if(key.length>600||!value||typeof value!=='object')continue;items[key]={x:number(value.x),y:number(value.y),name:String(value.name||'').slice(0,80),folder:String(value.folder||'').slice(0,80),selector:String(value.selector||'').slice(0,2000),favorite:!!value.favorite,reveal:!!value.reveal};if(['button','div','span','svg'].includes(value.sample?.type))items[key].sample={type:value.sample.type,text:String(value.sample.text||'').slice(0,500)};}
 return {zoom:Math.max(.25,Math.min(2,number(input?.zoom,1))),grid:!!input?.grid,snap:input?.snap!==false,items};
}
const metadataName=/^homepage-studio-style-board(?:-\d+)?\.json$/;
const metadataFormat='homepage-studio-style-board';
export function readBoardMetadata(files){
 for(const f of files){if(!metadataName.test(f.path)||f.data.length>20e6)continue;try{const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))));if(data.format===metadataFormat&&data.version===1)return normalizeBoardState(data.state);}catch{}}
 return undefined;
}
export function writeBoardMetadata(files,state){
 if(!state)return;let name='homepage-studio-style-board.json',index=0;
 while(files[name]!==undefined){try{const text=typeof files[name]==='string'?files[name]:new TextDecoder().decode(files[name]),data=JSON.parse(text);if(data.format===metadataFormat&&data.version===1)break;}catch{}name='homepage-studio-style-board-'+(++index)+'.json';}
 files[name]=JSON.stringify({format:metadataFormat,version:1,state:normalizeBoardState(state)},null,2);
}
