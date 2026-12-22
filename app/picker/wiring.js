import {createColorPicker} from './color-picker.js';
const picker=createColorPicker(document);
// Resolve after preview paints, since rendering can replace the object DOM.
function selectionArea(){
 const nodes=document.querySelectorAll('#board [data-obj].selected');
 if(nodes.length!==1)return null;
 const target=nodes[0].getBoundingClientRect();
 return target.width||target.height?{target,art:nodes[0].closest('#board').getBoundingClientRect()}:null
}
const open=config=>picker.open({paintArea:selectionArea,...config});
open.manualPosition=()=>picker.manualPosition();
globalThis.openBackgroundColor=config=>picker.open(config);
globalThis.openEffectPaint=open;globalThis.openBasePaint=open;
