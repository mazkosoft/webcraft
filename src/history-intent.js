/**
 * Coalesce rapid, repeated micro-adjustments of ONE primitive design property.
 * Never coalesce source-file edits, structural edits, multi-object changes,
 * undo/redo branches, or separate user gestures.
 */
const own=(a,k)=>Object.prototype.hasOwnProperty.call(a,k);
function changedLeaf(before,after,trail=[],depth=0){
 if(Object.is(before,after))return [];
 if(depth>9||Array.isArray(before)||Array.isArray(after)||!before||!after||typeof before!=='object'||typeof after!=='object')return [trail];
 const result=[];for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
  if(!own(before,key)||!own(after,key))result.push([...trail,key]);
  else result.push(...changedLeaf(before[key],after[key],[...trail,key],depth+1));
  if(result.length>1)return result.slice(0,2);
 }
 return result;
}
export function adjustmentIntent(change){
 if(change?.kind!=='patch'||!change.before||!change.after)return null;
 const paths=changedLeaf(change.before,change.after);
 if(paths.length!==1)return null;
 const path=paths[0];
 if(path.length<3||!['css','design','variants'].includes(path[1]))return null;
 // A variant adjustment must resolve to a single CSS or design primitive.
 if(path[1]==='variants'&&!['css','design'].includes(path[3]))return null;
 const a=path.reduce((o,k)=>o?.[k],change.before),b=path.reduce((o,k)=>o?.[k],change.after);
 if(!['string','number'].includes(typeof b)||a!==undefined&&!['string','number'].includes(typeof a))return null;
 return `${change.path}\u001f${path.join('\u001f')}`;
}
export function coalesceAdjustment(previous,next,{at=Date.now(),maxGap=650,redoCount=0}={}){
 const key=adjustmentIntent(next);
 if(!key||redoCount||!previous||adjustmentIntent(previous)!==key||!Number.isFinite(previous.at)||at-previous.at<0||at-previous.at>maxGap)return null;
 if(JSON.stringify(previous.after)!==JSON.stringify(next.before))return null;
 return {...previous,after:next.after,at,label:next.label||previous.label};
}

const livePaintCSS=new Set([
 'color','background-color','opacity','border-radius','border-top-left-radius',
 'border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius'
]);

/** A bounded batch of CSS-only paint changes can replay in the current
 * document. Layout, assets, variants, structural and mixed changes still
 * rebuild from the authoritative source. Normal first-use bindings are OK. */
export function canReplayPaintHistory(change){
 if(change?.kind!=='patch'||!change.before||!change.after)return false;
 const before=change.before,after=change.after;
 const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
 const targets=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>!same(before[key],after[key]));
 if(!targets.length||targets.length>32)return false;
 return targets.every(key=>{
  if(key.startsWith('@'))return false;
  const {...old}=before[key]||{}, {...next}=after[key]||{};
  const oldCSS=old.css||{},nextCSS=next.css||{};
  if(old.binding&&next.binding&&!same(old.binding,next.binding))return false;
  delete old.binding;delete next.binding;delete old.css;delete next.css;
  if(!same(old,next))return false;
  const changed=[...new Set([...Object.keys(oldCSS),...Object.keys(nextCSS)])].filter(name=>oldCSS[name]!==nextCSS[name]);
  return changed.length>0&&changed.every(name=>livePaintCSS.has(name));
 });
}
