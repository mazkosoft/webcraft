import {siteFiles} from './export.js';
import {validateProject} from './model.js';
import {validateSource} from './source-project.js';
/** Non-destructive bridge from the legacy freeform scene to real HTML/CSS.
 * The original freeform document remains in its own store. The resulting
 * project can use the same HTML object inspector, export and history as other
 * imported websites. There is deliberately no false promise of round-tripping
 * legacy parametric controls through exported CSS.
 */
export function freeformToSource(input,{id=crypto.randomUUID()}={}){
 const project=validateProject(input),files=siteFiles(project);
 const encoder=new TextEncoder();
 const base64=data=>{
  const bytes=data instanceof Uint8Array?data:encoder.encode(String(data));
  let value='';for(let i=0;i<bytes.length;i+=32768)value+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(value);
 };
 return validateSource({
  id,name:project.name+' · 网页工作区',entry:'index.html',
  files:Object.entries(files).map(([path,data])=>({path,data:base64(data)})),
  patches:{},runScripts:false,
 });
}
