/** A journal is stored alongside its document in the same IndexedDB transaction. */
export const JOURNAL_LIMIT=60;
export const JOURNAL_BUDGET=8*1024*1024;
export function packJournal(undo=[],redo=[]){
 const left=structuredClone(undo).slice(-JOURNAL_LIMIT),right=structuredClone(redo).slice(-JOURNAL_LIMIT);
 // Avoid saving gigantic whole-document snapshots repeatedly into IndexedDB.
 while((left.length||right.length)&&JSON.stringify({undo:left,redo:right}).length>JOURNAL_BUDGET){
  if(left.length)left.shift();else right.shift();
 }
 return {format:'homepage-studio-history',version:1,undo:left,redo:right};
}
export function unpackJournal(data){
 if(data?.format!=='homepage-studio-history'||data.version!==1||!Array.isArray(data.undo)||!Array.isArray(data.redo))return {undo:[],redo:[]};
 const safe=items=>items.filter(item=>item&&typeof item==='object'&&['file','patch','precision','styles','rename','rebind','m5'].includes(item.kind)&&typeof item.path==='string'&&Object.hasOwn(item,'before')&&Object.hasOwn(item,'after'));
 return {undo:safe(data.undo).slice(-JOURNAL_LIMIT),redo:safe(data.redo).slice(-JOURNAL_LIMIT)};
}
