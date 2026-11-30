const inheritedProperties=new Set('color cursor direction font-family font-size font-style font-weight font-stretch letter-spacing line-height list-style-type text-align text-indent text-transform visibility white-space word-spacing fill fill-opacity stroke stroke-width'.split(' '));
const important=value=>/\s*!important\s*$/i.test(value);
const strip=value=>value.replace(/\s*!important\s*$/i,'').trim();

// Rank only uncomplicated selectors. Attribute selectors, functional pseudos,
// nesting and escaping retain their candidates and show uncertainty in the UI.
function specificity(selectors){
 if(!selectors?.length)return null;
 const ranks=[];
 for(const selector of selectors){
  if(!/^(?:[a-z][\w-]*|[.#][\w-]+|\*|[\s>+~])+$/i.test(selector))return null;
  const tokens=selector.match(/[#.]?[\w-]+/g)||[];
  ranks.push([tokens.filter(t=>t[0]==='#').length,tokens.filter(t=>t[0]==='.').length,tokens.filter(t=>!['#','.'].includes(t[0])).length]);
 }
 return ranks.sort(compareRank).at(-1);
}
function compareRank(a,b){return a[0]-b[0]||a[1]-b[1]||a[2]-b[2];}

export function explainStyleProperty(report,property){
 const computed=report.computed?.[property]??'';
 const rules=report.rules||[];
 const inherits=property.startsWith('--')||inheritedProperties.has(property);
 const candidates=rules.flatMap((rule,index)=>{
  const value=rule.properties[property]||(!property.startsWith('--')&&!['direction','unicode-bidi'].includes(property)?rule.properties.all:'');
  return value?[{...rule,value,index,depth:rule.depth??(rule.inherited?1:0),fromAll:!rule.properties[property]}]:[];
 });
 const depth=candidates.some(item=>item.depth===0)?0:inherits?Math.min(...candidates.map(item=>item.depth)):Infinity;
 const nearest=candidates.filter(item=>item.depth===depth);
 const result={computed,candidates,variables:[]};
 if(report.unreadable?.length||report.truncated||report.externalCascade||report.animated?.includes(property)||nearest.some(rule=>rule.uncertain))return {...result,kind:'uncertain'};
 if(!nearest.length)return {...result,kind:'browser'};
 const priority=nearest.some(item=>important(item.value));
 const leading=nearest.filter(item=>important(item.value)===priority);
 const inline=leading.find(item=>item.kind==='inline'||item.kind==='override'&&item.inline!==false);
 let winner=inline||leading[0];
 if(!inline&&leading.length>1){
  const ranked=leading.map(item=>({item,rank:specificity(item.matchedSelectors||[item.selector])}));
  if(ranked.some(entry=>!entry.rank||entry.item.layered))return {...result,kind:'uncertain'};
  winner=ranked.sort((a,b)=>compareRank(a.rank,b.rank)||a.item.index-b.item.index).at(-1).item;
 }
 const value=strip(winner.value);
 if(winner.fromAll||/^(?:inherit|unset|revert|revert-layer)$/i.test(value))return {...result,kind:'uncertain'};
 result.variables=[...new Set([...value.matchAll(/\bvar\(\s*(--[-\w\p{L}]+)/gu)].map(match=>match[1]))].map(name=>({name,value:report.computed?.[name]??''}));
 return {...result,kind:depth>0?'inherited':winner.kind||'rule',source:winner};
}

export function readScopedCSSOverride(patch,property,{band=null,part=null}={}){
 const scope=band?patch?.variants?.[band]:patch;
 return (part?scope?.appearance?.[part]:scope)?.css?.[property];
}

export function removeScopedCSSOverride(patch,property,{band=null,part=null}={}){
 const next=structuredClone(patch||{});
 const scope=band?next.variants?.[band]:next;
 const target=part?scope?.appearance?.[part]:scope;
 if(!target?.css||!Object.hasOwn(target.css,property))return null;
 delete target.css[property];
 if(!Object.keys(target.css).length)delete target.css;
 if(part&&!Object.keys(target).length)delete scope.appearance[part];
 if(scope.appearance&&!Object.keys(scope.appearance).length)delete scope.appearance;
 if(band&&!Object.keys(scope).length)delete next.variants[band];
 if(next.variants&&!Object.keys(next.variants).length)delete next.variants;
 return next;
}
