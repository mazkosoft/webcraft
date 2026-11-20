import {esc,pageBody,runtimeCSS,landscape,extension} from './render.js';
import {validateProject} from './model.js';
import {zipBytes} from './zip.js';
export const siteJS=`function tick(){document.querySelectorAll('[data-clock]').forEach(e=>e.textContent=new Date().toLocaleTimeString('en-GB'));}tick();setInterval(tick,1000);`;
export function siteFiles(input){
 const p=validateProject(input);const files={'style.css':runtimeCSS+(p.mobileStrategy==='stack'?'@media(max-width:600px){.web-page{width:100%!important;min-height:100vh!important;padding:20px}.web-node{position:relative!important;left:auto!important;top:auto!important;width:100%!important;max-width:100%;margin:0 0 16px!important;transform:none!important}.web-children{position:static!important;width:auto!important;height:auto!important}.web-parent{height:auto!important}}':''),'site.js':siteJS,'assets/landscape.svg':landscape};
 for(const page of p.pages)files[page.path]=`<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(page.description)}"><title>${esc(page.title)}</title><link rel="stylesheet" href="style.css"><script src="site.js" defer></script></head><body style="background:${esc(page.background)}">\n${pageBody(page,p)}\n</body></html>`;
 for(const a of p.assets){const binary=atob(a.data.split(',')[1]);files[`assets/${a.id}.${extension(a.type)}`]=Uint8Array.from(binary,c=>c.charCodeAt(0));}
 files['README.txt']='打开 index.html 即可浏览。自由定位使用固定宽度；横向滚动属于所选展示策略。项目备份请在编辑器单独下载 JSON。';return files;
}
export function exportZip(p){return new Blob([zipBytes(siteFiles(p))],{type:'application/zip'});}
export function download(blob,name){
 // Edge may discard clicks on a detached download anchor during a busy
 // editing session. Keep the link connected until the browser has accepted
 // the transfer; revoke the object URL only after downloads can start.
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;a.style.display='none';
 (document.body||document.documentElement).append(a);
 try{a.click();}
 finally{
  setTimeout(()=>a.remove(),5000);
  setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
}
export function previewHTML(project,page){
 const files=siteFiles(project);let html=files[page.path].replace('<link rel="stylesheet" href="style.css">',`<style>${files['style.css']}</style>`).replace('<script src="site.js" defer></script>','');
 html=html.replaceAll('assets/landscape.svg','data:image/svg+xml;charset=utf-8,'+encodeURIComponent(landscape));
 for(const a of project.assets)html=html.replaceAll(`assets/${a.id}.${extension(a.type)}`,a.data);
 return html;
}
