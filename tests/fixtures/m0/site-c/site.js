// A deliberately external behavior, not a native Webcraft interaction.
let clicks=0;
document.getElementById('external-action')?.addEventListener('click',()=>{
  document.getElementById('counter').textContent='点击次数：'+(++clicks);
});
