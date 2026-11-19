/**
 * Candidate destinations for moving exactly one layer into a virtual group.
 * This helper is read-only. The iframe command remains the authoritative
 * protection against locks, ancestor cycles, and concurrent tree changes.
 */
export function validGroupDestinations(nodes,selected){
 if(!Array.isArray(nodes)||!Array.isArray(selected)||selected.length!==1)return [];
 const byKey=new Map(nodes.map(n=>[n.key,n]));
 const source=byKey.get(selected[0]);
 if(!source||source.locked)return [];
 // Do not offer moves from a malformed source hierarchy. Even if the target
 // is unrelated, recovering a preexisting cycle must be a separate action.
 const sourceAncestors=new Set();
 for(let cursor=source.key;cursor;){
  if(sourceAncestors.has(cursor)||!byKey.has(cursor))return [];
  sourceAncestors.add(cursor);
  cursor=byKey.get(cursor).parent;
 }
 const isDescendant=target=>{
  let cursor=target;
  const visited=new Set();
  while(cursor){
   if(cursor===source.key)return true;
   if(visited.has(cursor))return true; // unknown cyclic trees cannot be trusted
   visited.add(cursor);
   const node=byKey.get(cursor);
   if(!node)return true; // unresolved ancestor
   cursor=node.parent;
  }
  return false;
 };
 return nodes.filter(node=>node.tag==='group'&&!node.locked&&node.key!==source.key&&
  source.parent!==node.key&&!isDescendant(node.key)).map(node=>({key:node.key,name:node.name||'未命名组'}));
}
