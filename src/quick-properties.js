/** High-frequency fields only; detailed controls remain in the inspector. */
export function quickFieldsFor(s){
 if(!s.count||s.stateEditing)return [];
 if(s.imageEditing)return ['image-x','image-y','image-scale'];
 if(s.pathMode&&s.anchor)return ['x','y'];
 if(s.count>1)return ['x','y','w','h','opacity'];
 if(s.gradientMode&&s.gradient)return ['opacity',...(s.gradient.type==='linear'?['gradient-angle']:[])];
 if(s.part)return ['x','y','w','h','opacity','radius'];
 if(s.polygon)return ['w','h','sides','opacity'];
 if(s.vector||s.nativeSVG)return ['x','y','w','h','opacity'];
 if(s.text)return ['font-family','font-size','opacity',...(s.textBlock?['radius']:[])];
 if(s.container)return ['w','h',...(['flex','inline-flex','grid','inline-grid'].includes(s.layout?.css?.display)?['layout-x','layout-y']:['radius']),'opacity'];
 return ['x','y','w','h','opacity','radius'];
}
