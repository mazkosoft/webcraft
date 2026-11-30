import {parseColor,colorRGB} from './color-model.js';
import {splitCSSList, editCSSList, parsePixelBoxShadow,editPixelBoxShadow,backgroundPeerProperties,reorderBackgroundPeers,backgroundPeerValues,editBackgroundPeer} from './css-paint-model.js';

const PARALLEL_BACKGROUND=backgroundPeerProperties;

export function createCSSPaintPanel(root, {get, set, getComputed = () => ({}), onGradient = null, onSelect = () => {}, properties = ['background-image','box-shadow'], getIdentity = () => '', onError = () => {}}) {
  if (!root || typeof get !== 'function' || typeof set !== 'function') throw new TypeError('root, get and set are required');
  const doc = root.ownerDocument || document;
  let destroyed = false,lastSignature=null,lastIdentity=null;
  const onBlur=()=>queueMicrotask(()=>render());
  root.addEventListener('focusout',onBlur);

  function read(property) {
    const value = get()?.[property];
    return typeof value === 'string' ? value : (getComputed()?.[property]||'none');
  }
  function commit(property, value, index, action) {
    const own=get()||{};
    const peers=property==='background-image'&&action==='remove'
      ?reorderBackgroundPeers(own,getComputed()||{},splitCSSList(read(property)).length,index)
      :own;
    set({...peers,[property]:value});
  }
  function mutate(property, index, replacement, mode) {
    try{mutateLayer(property,index,replacement,mode);}
    catch(error){onError(error.message);lastSignature=null;render();}
  }
  function mutateLayer(property, index, replacement, mode) {
    const source = read(property), list = splitCSSList(source);
    let value;
    if (mode === 'move') {
      const target = index + replacement;
      if (target < 0 || target >= list.length) return;
      [list[index], list[target]] = [list[target], list[index]];
      value = list.join(', ');
      const own=get()||{};
      const peers=property==='background-image'?reorderBackgroundPeers(own,getComputed()||{},list.length,index,target):own;
      const next={...peers,[property]:value};
      root.dataset.selectedPaint=property+':'+target;onSelect(property,target);set(next); return;
    }
    if(mode==='remove'){const target=Math.max(0,Math.min(index,list.length-2));root.dataset.selectedPaint=property+':'+target;onSelect(property,target);}value = editCSSList(source, index, replacement);
    commit(property, value, index, mode);
  }
  function render() {
    if (destroyed) return;
    const identity=getIdentity(),changed=identity!==lastIdentity;
    if(changed&&!String(identity).startsWith('rule|'))delete root.dataset.selectedPaint;
    const signature=JSON.stringify([identity,...properties.map(read),...(properties.includes('background-image')?PARALLEL_BACKGROUND.map(key=>get()?.[key]??getComputed()?.[key]):[]),root.dataset.selectedPaint]);
    if(signature===lastSignature||(!changed&&root.querySelector('input:focus')))return;
    const disclosures=new Map([...root.querySelectorAll('[data-css-paint-group]')].map(el=>[el.dataset.cssPaintGroup,el.open]));
    lastIdentity=identity;lastSignature=signature;root.replaceChildren();
    for (const [property, label, addition] of [
      ['background-image', '背景图层', 'linear-gradient(90deg,#336699,#99bbdd)'],
      ['box-shadow', '阴影图层', '0px 4px 12px rgba(0,0,0,.25)']
    ]) {
      if(!properties.includes(property))continue;
      const group = doc.createElement('details'); group.open = disclosures.get(property)??true; group.dataset.cssPaintGroup = property;
      const summary = doc.createElement('summary'); summary.textContent = label; group.append(summary);
      let entries; try { entries = splitCSSList(read(property)); } catch {
        const note=doc.createElement('small');note.textContent='原始 CSS 无法安全拆分，已保留。';group.append(note);root.append(group);continue;
      }
      entries.forEach((entry, index) => {
        const row = doc.createElement('div'); row.dataset.cssPaintRow = String(index); row.className = 'css-paint-row';
        const select = doc.createElement('button'); select.type = 'button'; const kind=property==='box-shadow'?(entry.includes('inset')?'内阴影':'阴影'):/linear-gradient\(/.test(entry)?'线性渐变':/radial-gradient\(/.test(entry)?'径向渐变':/conic-gradient\(/.test(entry)?'锥形渐变':/var\(/.test(entry)?'关联变量':/url\(/.test(entry)?'图像填充':entry==='none'?'无填充':'自定填充';select.textContent=kind+' '+(index+1);if(property==='background-image'&&/gradient\(/.test(entry)){const chip=doc.createElement('i');chip.className='css-paint-chip';chip.style.backgroundImage=entry;select.prepend(chip);}select.title = entry; select.dataset.cssPaintSelect = String(index);
        select.setAttribute('aria-pressed', String(root.dataset.selectedPaint === `${property}:${index}`));
        select.onclick = () => { root.dataset.selectedPaint = `${property}:${index}`; onSelect(property, index); render(); };
        row.append(select);
        if (onGradient && property === 'background-image' && /(?:^|[^\w-])(?:repeating-)?(?:linear|radial|conic)-gradient\s*\(/i.test(entry)) {
          const edit = doc.createElement('button'); edit.type = 'button'; edit.textContent = '编辑渐变'; edit.dataset.cssPaintGradient = String(index);
          edit.onclick = () => { root.dataset.selectedPaint=property+':'+index;onSelect(property, index);render();onGradient(index,read(property)); }; row.append(edit);
        }
        for (const [direction, offset, title] of [['up', -1, '上移'], ['down', 1, '下移']]) {
          const button = doc.createElement('button'); button.type = 'button'; button.textContent = direction==='up'?'↑':'↓';button.title=title;button.setAttribute('aria-label',title); button.dataset.cssPaintMove = direction; button.disabled = index + offset < 0 || index + offset >= entries.length;
          button.onclick = () => mutate(property, index, offset, 'move'); row.append(button);
        }
        const remove = doc.createElement('button'); remove.type = 'button'; remove.textContent = '×';remove.title='删除这层外观';remove.setAttribute('aria-label','删除这层外观'); remove.dataset.cssPaintRemove = String(index);
        remove.onclick = () => mutate(property, index, null, 'remove'); row.append(remove);
        if(property==='background-image'&&root.dataset.selectedPaint===property+':'+index){
          const fields=doc.createElement('div');fields.className='css-shadow-fields';
          const own=get()||{},expanded=getComputed()||{};
          for(const [key,label] of [['background-size','尺寸'],['background-position','位置'],['background-repeat','重复'],['background-blend-mode','混合']]){
            const wrapper=doc.createElement('label');wrapper.textContent=label;
            const input=doc.createElement('input');input.type='text';input.dataset.backgroundPeer=key;input.setAttribute('aria-label',label+' · 背景图层 '+(index+1));
            try{input.value=backgroundPeerValues(own,expanded,key,entries.length)[index];}catch(error){input.disabled=true;input.placeholder='保留原始 CSS';input.title=error.message;}
            input.onchange=()=>{
              if(getIdentity()!==identity)return;
              try{
                const current=read(property),layers=splitCSSList(current);
                if(current!==sourceAtRender||layers[index]!==entry)throw Error('图层已变化，请重新选择');
                set(editBackgroundPeer(get()||{},getComputed()||{},key,layers.length,index,input.value));
              }catch(error){onError(error.message);try{input.value=backgroundPeerValues(get()||{},getComputed()||{},key,splitCSSList(read(property)).length)[index]??'';}catch{}}
            };
            input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();input.blur();}});
            wrapper.append(input);fields.append(wrapper);
          }
          const sourceAtRender=read(property);row.append(fields);
        }
        if(property==='box-shadow'){
          const shadowColor=value=>parseColor(({black:'#000000',white:'#ffffff'})[value.toLowerCase()]||value);
          const parsed=parsePixelBoxShadow(entry),color=parsed&&shadowColor(parsed.color);
          if(parsed&&color){
            const fields=doc.createElement('div');fields.className='css-shadow-fields';const values=parsed.values;
            const update=event=>{
              const input=event.target;
              if(getIdentity()!==identity||!input.checkValidity()||input.value==='')return;
              try{
                const current=splitCSSList(read(property))[index],old=parsePixelBoxShadow(current);
                if(!old)throw Error('当前阴影已变化，请重新选择');
                let field,value;
                if(input.hasAttribute('data-shadow-number')){field=['x','y','blur','spread'][Number(input.dataset.shadowNumber)];value=Number(input.value);}
                else if(input.hasAttribute('data-shadow-inset')){field='inset';value=input.checked;}
                else if(input.hasAttribute('data-shadow-color')||input.hasAttribute('data-shadow-alpha')){
                  const previous=shadowColor(old.color);
                  if(!previous)throw Error('原阴影颜色不能安全转换');
                  const hex=input.hasAttribute('data-shadow-color')?input.value:previous.hex;
                  const alpha=input.hasAttribute('data-shadow-alpha')?Number(input.value)/100:previous.a;
                  const {r,g,b}=colorRGB(hex);
                  field='color';value=alpha===1?hex:'rgba('+r+', '+g+', '+b+', '+alpha+')';
                }else return;
                const replacement=editPixelBoxShadow(current,field,value);
                if(replacement!==current)mutate(property,index,replacement,'replace');
              }catch(error){onError(error.message);lastSignature=null;render();}
            };
            for(const [i,name]of ['X','Y','模糊','扩展'].entries()){const label=doc.createElement('label');label.textContent=name;const input=doc.createElement('input');input.type='number';input.step='any';input.value=values[i];input.dataset.shadowNumber=i;if(i===2)input.min=0;label.append(input);fields.append(label);}
            const colorLabel=doc.createElement('label');colorLabel.textContent='颜色';const input=doc.createElement('input');input.type='color';input.dataset.shadowColor='';input.value=color.hex;colorLabel.append(input);fields.append(colorLabel);
            const alphaLabel=doc.createElement('label');alphaLabel.textContent='透明度 %';const alpha=doc.createElement('input');alpha.type='number';alpha.min=0;alpha.max=100;alpha.step='any';alpha.value=String(Number((color.a*100).toFixed(8)));alpha.dataset.shadowAlpha='';alphaLabel.append(alpha);fields.append(alphaLabel);
            const insetLabel=doc.createElement('label');insetLabel.textContent='内阴影';const inset=doc.createElement('input');inset.type='checkbox';inset.dataset.shadowInset='';inset.checked=parsed.inset;insetLabel.append(inset);fields.append(insetLabel);
            fields.onchange=update;fields.oninput=event=>{if(root.closest('.is-scrubbing'))update(event);};row.append(fields);
          }else{
            const note=doc.createElement('small');note.className='css-shadow-note';note.textContent='保留原始表达式 · 可排序或删除';note.title=entry;row.append(note);
          }
        }
        group.append(row);
      });
      const add = doc.createElement('button'); add.type = 'button'; add.textContent = '添加'; add.dataset.cssPaintAdd = property;
      add.onclick = () => mutate(property, entries.length, addition, 'append'); group.append(add);
      root.append(group);
    }
  }
  return {render, destroy() { destroyed = true; root.removeEventListener('focusout',onBlur);root.replaceChildren(); }};
}
