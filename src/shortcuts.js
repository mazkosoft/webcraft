// Photoshop desktop conventions. Callers retain native shortcuts inside text fields.
export function shortcutAction(e){
 const key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(mod){
  if(key==='z')return e.shiftKey?'redo':'undo';
  if(key==='j')return 'duplicate';if(key==='d')return 'deselect';
  if(key==='g')return e.shiftKey?'ungroup':'group';if(key==='t')return 'transform';
  if(key==='s')return 'save';if(key==='0')return 'fit';if(key==='1')return 'actual';
  if(key==='='||key==='+')return 'zoom-in';if(key==='-')return 'zoom-out';
  if(key==='a')return 'select-all';if(key==='c')return 'copy';if(key==='x')return 'cut';if(key==='v')return e.shiftKey?'paste-in-place':'paste';if(key==='['||e.code==='BracketLeft')return e.shiftKey?'send-back':'backward';if(key===']'||e.code==='BracketRight')return e.shiftKey?'bring-front':'forward';if(key==='y')return 'redo';
  return null;
 }
 if(e.key==='F2')return 'rename';
 if(e.code==='Space'||key===' ')return 'space';
 return {v:'cursor',h:'hand',z:'zoom',t:'text',f:e.shiftKey?'frame-nested':'frame',u:e.shiftKey?'cycle-shape':'rect',p:'pen',a:'path',g:'gradient',escape:'cancel',enter:'confirm',delete:'delete',backspace:'delete',arrowleft:'left',arrowright:'right',arrowup:'up',arrowdown:'down'}[key]||null;
}
