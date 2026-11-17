/** Numeric inspector nudging, preserving the unit authored in an imported site. */
const RE=/^\s*(-?(?:\d+\.?\d*|\.\d+))\s*(px|rem|em|vw|vh|%)\s*$/i;
export function nudgeCSSLength(source,{direction=1,shift=false,alt=false,nonnegative=true}={}) {
 const match=String(source??'').match(RE);
 if(!match||![1,-1].includes(direction))return null;
 const unit=match[2].toLowerCase(),value=Number(match[1]);
 if(!Number.isFinite(value))return null;
 const base=['rem','em'].includes(unit)?0.1:1;
 const step=base*(shift?10:1)*(alt?.1:1);
 const next=Math.round((value+direction*step)*10000)/10000;
 if(nonnegative&&next<0)return null;
 const result=Object.is(next,-0)?0:next;
 return `${result}${unit}`;
}
