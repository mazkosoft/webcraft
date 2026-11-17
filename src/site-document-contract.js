/**
 * M1-01a: non-authoritative, read-only cross-engine document projection.
 *
 * A project is validated using its existing engine before indexing. None of
 * the current editors, history journals or exporters consume this projection.
 * In particular, a source HTML file is not silently converted to a DOM tree:
 * only the already recorded patches are projected; the original files stay
 * intact in legacySnapshot.
 *
 * ADR-01 (authoritative source) and ADR-02 (permanent DOM IDs) remain open.
 */
import {validateProject} from './model.js';
import {sourcePages,validateSource} from './source-project.js';
import {validateSourceIdentityLedger} from './source-identity-migration.js';

export const SITE_DOCUMENT_FORMAT='webcraft-site-document';
export const SITE_DOCUMENT_VERSION=1;
const tuple=(...parts)=>JSON.stringify(parts);
const copy=value=>structuredClone(value);
const mimeFromPath=path=>{
 const ext=path.split('.').at(-1)?.toLowerCase();
 return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',svg:'image/svg+xml',css:'text/css',js:'text/javascript',json:'application/json'})[ext]||'application/octet-stream';
};
const nodeKind=type=>type==='container'?'frame':type==='group'?'group':'element';
const appearance=(id,value)=>({id,properties:copy(value)});
const pageId=(engine,id,identifier)=>tuple('page',engine,id,identifier);
const nodeId=(engine,id,page,identifier)=>tuple('node',engine,id,page,identifier);
const appearanceId=(engine,id,page,identifier)=>tuple('appearance',engine,id,page,identifier);

function freeformIndex(project){
 const appearances=[];
 const pages=project.pages.map(page=>{
  const nodes=page.nodes.map(n=>{
   const identity=nodeId('freeform',project.id,page.id,n.id);
   const aid=appearanceId('freeform',project.id,page.id,n.id);
   appearances.push(appearance(aid,{style:n.style,gradient:n.gradient,opacity:n.opacity}));
   return {id:identity,kind:nodeKind(n.type),legacyType:n.type,
    name:n.name,parentId:n.parentId?nodeId('freeform',project.id,page.id,n.parentId):null,
    legacyRef:n.id,appearanceId:aid};
  });
  return {id:pageId('freeform',project.id,page.id),name:page.name,path:page.path,
   coverage:'complete-freeform-nodes',nodes};
 });
 const assets=project.assets.map(a=>({id:tuple('asset','freeform',project.id,a.id),
  legacyRef:a.id,path:null,name:a.name,mime:a.type||'application/octet-stream'}));
 return {site:{id:tuple('site','freeform',project.id),name:project.name,entry:project.pages.find(p=>p.id===project.activePageId)?.path||project.pages[0].path},
  pages,assets,appearances,components:[],
  origin:{engine:'freeform',projectId:project.id,legacyVersion:project.version,
   identity:'legacy-page-and-node-ids',componentCoverage:'not-migrated'}};
}

function sourceIndex(project,identities=null){
 const appearances=[];
 const stableNode=(path,selector)=>identities?.pages[path]?.nodes[selector]??nodeId('source',project.id,path,selector);
 const pages=sourcePages(project).map(path=>{
  const patches=project.patches[path]||{};
  const nodes=Object.entries(patches).map(([selector,patch])=>{
   const aid=identities?tuple('appearance','source',project.id,stableNode(path,selector)):appearanceId('source',project.id,path,selector);
   const properties={};
   for(const field of ['css','appearance','design','variants','color','background-color']){
    if(patch[field]!==undefined)properties[field]=patch[field];
   }
   if(Object.keys(properties).length)appearances.push(appearance(aid,properties));
   const parent=patch.element?.parent;
   const linkedParent=typeof parent==='string'&&Object.hasOwn(patches,parent);
   return {id:stableNode(path,selector),
    kind:patch.element?.kind==='group'?'group':'element',
    legacyType:patch.element?.kind||'dom-patch',name:patch.design?.name||selector,
    parentId:linkedParent?stableNode(path,parent):null,
    legacyRef:selector,externalParentRef:parent&&!linkedParent?parent:null,
    appearanceId:Object.keys(properties).length?aid:null};
  });
  return {id:identities?.pages[path]?.id??pageId('source',project.id,path),name:path.split('/').at(-1),
   path,coverage:'patched-elements-only',nodes};
 });
 const assets=project.files.filter(file=>!/\.html?$/i.test(file.path))
  .map(file=>({id:tuple('asset','source',project.id,file.path),legacyRef:file.path,
   path:file.path,name:file.path.split('/').at(-1),mime:mimeFromPath(file.path)}));
 return {site:{id:tuple('site','source',project.id),name:project.name,entry:project.entry},
  pages,assets,appearances,components:[],
  origin:{engine:'source',projectId:project.id,legacyVersion:null,
   identity:identities?'explicit-sidecar-ledger;source-changes-require-review':'derived-from-file-path-and-selector;not-stable-across-renames',
   componentCoverage:'not-migrated'}};
}

/**
 * Validates and indexes an existing project without changing the authoritative
 * data source, assigning new IDs, running foreign scripts or writing storage.
 */
export function projectLegacySite(input,engine,{identityLedger=null}={}){
 if(engine!=='freeform'&&engine!=='source')throw new Error('未知的旧工程类型');
 let original;
 try{original=copy(input);}catch{throw new Error('旧工程无法复制为独立快照');}
 const valid=engine==='freeform'?validateProject(copy(original)):validateSource(copy(original));
 if(identityLedger&&engine!=='source')throw new Error('自由画布工程不支持 HTML 身份登记');
 const ledger=identityLedger?validateSourceIdentityLedger(valid,identityLedger):null;
 const view=engine==='freeform'?freeformIndex(valid):sourceIndex(valid,ledger);
 return {format:SITE_DOCUMENT_FORMAT,version:SITE_DOCUMENT_VERSION,
  mode:'read-only-projection',...view,...(ledger?{identityLedger:ledger}:{}),legacySnapshot:original};
}

/**
 * A projection is NOT a write model. Reject edits to it instead of silently
 * exporting the untouched snapshot while discarding a caller's changes.
 */
export function validateProjectedSite(document){
 if(!document||document.format!==SITE_DOCUMENT_FORMAT||document.version!==SITE_DOCUMENT_VERSION||
  document.mode!=='read-only-projection'||!['freeform','source'].includes(document.origin?.engine))
  throw new Error('统一文档投影格式或版本不受支持');
 const expected=projectLegacySite(document.legacySnapshot,document.origin.engine,{identityLedger:document.identityLedger??null});
 if(JSON.stringify(document)!==JSON.stringify(expected))
  throw new Error('只读投影已被修改；当前阶段不能直接保存为旧工程');
 return document;
}

export function restoreUnchangedLegacyProject(document){
 validateProjectedSite(document);
 return copy(document.legacySnapshot);
}
