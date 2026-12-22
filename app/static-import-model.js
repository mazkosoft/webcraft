// Thin compatibility layer for the audited Lab98 static HTML converter.
// This module's records are transient; only translated prototype fields are saved.
export const uid=()=>crypto.randomUUID();
export const newProject=name=>({name,pages:[],assets:[]});
export const newPage=(name,path)=>({name,path,nodes:[]});
export const createNode=(type,values)=>({id:uid(),type,...values});
export const validateProject=p=>p;
export function cleanStyle(value){
 const s=String(value);
 if(s.length>8192||/[<>;{}\\]|url\s*\(|expression\s*\(|@import/i.test(s))throw Error('不支持的样式值');
 return typeof value==='number'?value:s
}

