const SEARCH_ICON='<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="7" cy="7" r="4.2"></circle><path d="m10.2 10.2 3 3"></path></svg>';

function escapeHTML(value){return String(value).replace(/[&<>"]/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[character]));}
function normalize(value){return String(value).toLowerCase().replace(/\s+/g,'');}

export function createCommandPalette({root,commands=[],label='命令'}){
  const element=document.createElement('div');
  element.className='studio-palette';
  element.hidden=true;
  element.innerHTML=`<div class="studio-palette-dialog" role="dialog" aria-modal="true" aria-label="${escapeHTML(label)}面板">
    <div class="studio-palette-search">${SEARCH_ICON}<input id="studio-palette-input" type="text" autocomplete="off" spellcheck="false" placeholder="搜索命令、工具或面板…" aria-label="搜索命令" aria-controls="studio-palette-list"><kbd>Esc</kbd></div>
    <div class="studio-palette-list" id="studio-palette-list" role="listbox" aria-label="命令列表"></div>
    <div class="studio-palette-footer"><span>↑↓ 选择</span><span>Enter 执行</span><span>Esc 关闭</span><span class="palette-count"></span></div>
  </div>`;
  root.append(element);
  const input=element.querySelector('input'),list=element.querySelector('#studio-palette-list'),count=element.querySelector('.palette-count');
  let items=[],active=0,opened=false,previousFocus=null;

  function setActive(index){
    if(!items.length)return;
    active=(index+items.length)%items.length;
    for(const node of list.querySelectorAll('[data-palette-index]'))node.setAttribute('aria-selected',String(Number(node.dataset.paletteIndex)===active));
    list.querySelector(`[data-palette-index="${active}"]`)?.scrollIntoView({block:'nearest'});
  }

  function render(query=''){
    const needle=normalize(query);
    const available=commands.filter(command=>command.enabled?.()!==false);
    const matched=needle?available.filter(command=>normalize(`${command.label} ${command.group||''} ${command.keywords||''}`).includes(needle)):available;
    if(needle)matched.sort((a,b)=>(normalize(b.label).startsWith(needle)?1:0)-(normalize(a.label).startsWith(needle)?1:0));
    items=matched;
    list.replaceChildren();
    count.textContent=items.length?`${items.length} 项`:'';
    if(!items.length){
      const empty=document.createElement('p');empty.className='studio-palette-empty';empty.textContent='没有匹配的命令';list.append(empty);return;
    }
    let group=null;
    items.forEach((command,index)=>{
      if(command.group!==group){
        group=command.group;
        const heading=document.createElement('div');heading.className='studio-palette-group';heading.textContent=group||'命令';list.append(heading);
      }
      const button=document.createElement('button');
      button.type='button';button.className='studio-palette-item';button.dataset.paletteIndex=String(index);
      button.setAttribute('role','option');button.setAttribute('aria-selected','false');
      button.innerHTML=`<span>${escapeHTML(command.label)}</span>${command.hint?`<span class="palette-keys">${escapeHTML(command.hint)}</span>`:''}`;
      list.append(button);
    });
    active=0;
    setActive(0);
  }

  async function run(command){
    close();
    try{await command.run?.();}catch(error){console.error('命令执行失败',command.id,error);}
  }

  function open(){
    if(opened)return;
    previousFocus=document.activeElement;opened=true;element.hidden=false;input.value='';render('');
    requestAnimationFrame(()=>input.focus());
  }
  function close(){
    if(!opened)return;
    opened=false;element.hidden=true;input.value='';if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus({preventScroll:true});previousFocus=null;
  }

  input.addEventListener('input',()=>render(input.value));
  element.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'){event.preventDefault();setActive(active+1);}
    else if(event.key==='ArrowUp'){event.preventDefault();setActive(active-1);}
    else if(event.key==='Enter'){event.preventDefault();const command=items[active];if(command)void run(command);}
    else if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}
    else if(event.key==='Tab'){const focusable=[input,...list.querySelectorAll('button')];const at=focusable.indexOf(document.activeElement);if(event.shiftKey&&at<=0){event.preventDefault();focusable.at(-1).focus();}else if(!event.shiftKey&&at===focusable.length-1){event.preventDefault();input.focus();}}
  });
  element.addEventListener('click',event=>{
    if(event.target===element){close();return;}
    const node=event.target.closest('[data-palette-index]');
    if(!node)return;
    const command=items[Number(node.dataset.paletteIndex)];
    if(command)void run(command);
  });
  list.addEventListener('mousemove',event=>{
    const node=event.target.closest('[data-palette-index]');
    if(node)setActive(Number(node.dataset.paletteIndex));
  });

  return {
    element,
    open,
    close,
    get isOpen(){return opened;},
    destroy(){close();element.remove();}
  };
}
