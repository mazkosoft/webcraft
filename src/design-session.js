/**
 * Engine-neutral target state. One selection contract for the legacy freeform
 * surface and the real-HTML workspace. This intentionally does NOT merge their
 * document formats or let one editor silently mutate the other's project.
 */
const engines=new Set(['freeform','html','none']);
const clean=value=>String(value??'').slice(0,300);
export function normalizeDesignTarget(input={}){
 const engine=engines.has(input.engine)?input.engine:'none';
 const keys=[...new Set((Array.isArray(input.keys)?input.keys:[]).filter(key=>typeof key==='string'&&key.length>0&&key.length<=3000))];
 const path=(Array.isArray(input.path)?input.path:[]).slice(-12).map(clean).filter(Boolean);
 const scope=['instance','multiple','appearance','shared','empty'].includes(input.scope)?input.scope:keys.length>1?'multiple':keys.length?'instance':'empty';
 const name=clean(input.name|| (keys.length>1?`${keys.length} 个对象`:keys.length?'当前对象':'未选择对象'));
 const editable=!!(input.editable??keys.length>0) && engine!=='none';
 const selection=Object.freeze({engine,documentId:clean(input.documentId),page:clean(input.page),keys:Object.freeze(keys),activeKey:keys.at(-1)||null,name,path:Object.freeze(path),scope,editable,reason:clean(input.reason),width:Number.isFinite(input.width)?input.width:null});
 return selection;
}
export function createDesignSession(){
 let state=normalizeDesignTarget(),version=0;const subscribers=new Set();
 return {get:()=>state,version:()=>version,publish(input){
  const next=normalizeDesignTarget(input);if(JSON.stringify(state)===JSON.stringify(next))return state;
  state=next;version++;
  for(const listener of [...subscribers])listener(state,version);
  return state;
 },subscribe(listener,{immediate=false}={}){if(typeof listener!=='function')throw Error('监听器必须是函数');subscribers.add(listener);if(immediate)listener(state,version);return()=>subscribers.delete(listener);},
  clear(engine){if(!engine||state.engine===engine)return this.publish({});return state;}
 };
}
export const designSession=createDesignSession();
