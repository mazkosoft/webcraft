import {styleKeys,cleanStyle,safeHref} from './model.js';
import {childrenOf} from './scene.js';
import {gradientCSS,vectorSVG} from './drawing.js';
export const pageBackground=page=>page.gradient?gradientCSS(page.gradient,page.width,page.height):page.background;
export const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const landscape=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#b7c9b2"/><stop offset="1" stop-color="#e3e7c8"/></linearGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".1"/></feComponentTransfer><feBlend in="SourceGraphic" mode="multiply"/></filter></defs><g filter="url(#grain)"><path fill="url(#sky)" d="M0 0h800v450H0z"/><circle cx="620" cy="98" r="42" fill="#e9eccd"/><path d="M0 283 140 119 260 266 390 113 620 325 800 176v274H0" fill="#839a80"/><path d="m0 332 185-164 189 193 141-151 285 134v106H0" fill="#536e57"/><path d="m0 416 214-103 139 83 190-89 257 87v56H0" fill="#334f3c"/><path d="m470 450 81-59-42-18 97-49-41 51 39 20-61 55" fill="#bbc4a0"/></g></svg>`;
export const landscapeUrl='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(landscape);
const kebab=s=>s.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
const unitKeys=['fontSize','letterSpacing','padding','paddingTop','paddingRight','paddingBottom','paddingLeft','borderWidth','borderRadius'];
export function nodeStyle(n){
 const s={position:'absolute',left:n.x+'px',top:n.y+'px',width:n.w+'px',height:n.h+'px',transform:`rotate(${n.rotation}deg)`,opacity:n.opacity,display:n.hidden?'none':'block','border-style':'solid','box-sizing':'border-box','white-space':'pre-wrap','overflow':'hidden'};
 for(const k of styleKeys)if(n.style[k]!==undefined){const v=cleanStyle(n.style[k]);s[k==='shadow'?'box-shadow':kebab(k)]=unitKeys.includes(k)?Number(v)+'px':v;}
 if(n.gradient&&n.type!=='vector'){s.background=gradientCSS(n.gradient,n.w,n.h);if(['text','heading','sticker'].includes(n.type)){s['background-clip']='text';s['-webkit-background-clip']='text';s.color='transparent';}}
 if(n.type==='vector')s.overflow='visible';
 return Object.entries(s).map(([k,v])=>`${k}:${v}`).join(';');
}
export function nodeContent(n,project,exported=false){
 if(n.type==='vector')return vectorSVG(n);
 if(n.type==='image'){
  const a=project.assets.find(a=>a.id===n.assetId);const src=a?(exported?`assets/${a.id}.${extension(a.type)}`:a.data):(exported?'assets/landscape.svg':landscapeUrl);
  return `<img src="${esc(src)}" alt="${esc(n.text)}" draggable="false" style="width:100%;height:100%;object-fit:${esc(n.style.objectFit||'cover')};display:block;border-radius:inherit">`;
 }
 if(n.type==='button')return `<a href="${esc(safeHref(n.href)?n.href:'#')}" style="color:inherit;text-decoration:inherit;display:block;height:100%">${esc(n.text)}</a>`;
 if(n.type==='marquee')return `<span class="marquee-text">${esc(n.text)}</span>`;
 if(n.type==='clock')return `<time data-clock>${new Date().toLocaleTimeString('en-GB')}</time>`;
 return esc(n.text);
}
export const extension=type=>({'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'}[type]||'png');
export const runtimeCSS=`*{box-sizing:border-box}html,body{margin:0}body{font-family:Georgia,serif}.web-page{position:relative;margin:0 auto;overflow:hidden}.web-node a:hover{filter:brightness(.88)}.marquee-text{display:inline-block;white-space:nowrap;animation:marquee 16s linear infinite}@keyframes marquee{from{transform:translateX(80%)}to{transform:translateX(-100%)}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
export function pageBody(page,project){
 const render=n=>{const children=childrenOf(page,n.id),tag=n.type==='heading'?'h2':'div';const content=nodeContent(n,project,true);const border=Number(n.style.borderWidth)||0;const nested=children.length?`<div class="web-children" style="position:absolute;left:${-border}px;top:${-border}px;width:${n.w}px;height:${n.h}px">${children.map(render).join('\n')}</div>`:'';return `<${tag} id="${esc(n.id)}" class="web-node${children.length?' web-parent':''}" style="margin:0;${esc(nodeStyle(n))}${children.length||n.type==='group'?';overflow:visible':''}">${content}${nested}</${tag}>`;};
 return `<main class="web-page" style="width:${page.width}px;min-height:${page.height}px;background:${esc(pageBackground(page))}">${childrenOf(page).map(render).join('\n')}</main>`;
}
