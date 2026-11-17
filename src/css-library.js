/** Classification uses CSS syntax and explicit user metadata, never appearance guesses. */
export function filterStyleRules(rules,{query='',kind='all',source='',related=[],items={}}={}){
 const needle=query.toLowerCase();
 return rules.filter(r=>{
  const meta=items[r.id]||{};
  if(source&&r.key!==source)return false;
  if(kind==='variables'&&!Object.keys(r.css).some(n=>n.startsWith('--')))return false;
  if(kind==='related'&&!related.includes(r.id))return false;
  if(kind==='favorites'&&!meta.favorite)return false;
  if(kind==='pseudo'&&!/::(?:before|after|marker|first-letter|first-line)\b/.test(r.effectiveSelector))return false;
  if(kind==='state'&&!/:(?:hover|focus|active|checked|disabled|visited|focus-visible|focus-within)\b/.test(r.effectiveSelector))return false;
  if(kind==='conditional'&&!r.conditions.some(c=>/^@(?:media|supports|container|layer|scope)\b/.test(c)))return false;
  if(kind==='animation'&&r.kind!=='keyframe'&&!Object.keys(r.css).some(n=>/^(?:animation|transition)/.test(n)))return false;
  if(kind==='ordinary'&&(r.kind!=='style'||r.conditions.length||/::|:(?:hover|focus|active|checked|disabled|visited)\b/.test(r.effectiveSelector)))return false;
  return !needle||[r.selector,r.path,...r.conditions,...Object.entries(r.css).flat(),meta.name,meta.folder].join(' ').toLowerCase().includes(needle);
 });
}
