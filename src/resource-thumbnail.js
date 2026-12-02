import {safeLayoutSnapshot,portableSnapshotStyle} from './native-responsive-layout.js';
import {rasterAssetURL} from './ux-control-model.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/** Safe, inert preview of actual saved snapshot markup; no scripts, external URLs or editor DOM injection. */
export function snapshotThumbnail(element,css={},files=[],classStyles={}){
 if(element?.kind!=='snapshot'||!safeLayoutSnapshot(element.snapshot))return null;
 const w=Math.min(2000,Math.max(1,Number(element.w)||300)),h=Math.min(2000,Math.max(1,Number(element.h)||100));
 const styleText=(styles,root)=>Object.entries(styles||{}).filter(([key,value])=>portableSnapshotStyle(key,value)&&!/url\s*\(|image-set\s*\(|var\s*\(/i.test(value)&&!(root&&['position','left','right','top','bottom','margin','margin-top','margin-left','margin-right','margin-bottom'].includes(key))).map(([key,value])=>key+':'+value).join(';');
 const render=(node,root=false)=>{
  if(Object.hasOwn(node,'text'))return esc(node.text);
  // Use only the project's portable managed rules, in CSS source order.
  // Inline authored settings and a root override still win as on canvas.
  const names=new Set(node.attrs.class?.split(/\s+/).filter(Boolean));
  const shared=Object.assign({},...Object.entries(classStyles).filter(([name])=>names.has(name)).map(([,values])=>values));
  const styles={...(root?{width:w+'px',height:h+'px'}:{}),...shared,...node.styles,...(root?css:{})};
  const style=styleText(styles,root);
  if(node.tag==='img'){
   const path=(node.attrs.src||'').replace(/^\/+/,''),file=files.find(f=>f.path===path);
   const data=file?.data?.length<=180000?rasterAssetURL(file):null;
   return data?'<img xmlns="http://www.w3.org/1999/xhtml" src="'+esc(data)+'" style="'+esc(style)+'" />':'<span style="'+esc(style)+'">图片</span>';
  }
  const tag=node.tag==='a'?'span':node.tag;
  return '<'+tag+' style="'+esc(style)+'">'+node.children.map(child=>render(child)).join('')+'</'+tag+'>';
 };
 const html='<div xmlns="http://www.w3.org/1999/xhtml" style="width:'+w+'px;height:'+h+'px;overflow:hidden;box-sizing:border-box;background:#f3f3f3;font:14px sans-serif;color:#222">'+render(element.snapshot,true)+'</div>';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><foreignObject x="0" y="0" width="'+w+'" height="'+h+'">'+html+'</foreignObject></svg>';
 return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
export function resourceContentSignature(item){
 return JSON.stringify([item.id,item.name,item.rule?.css,item.template,item.regionIds,item.contentZones,item.contentCSS,item.pack?.components,item.pack?.styles,item.asset?.data?.length,item.asset?.data?.slice(-48)]);
}
