// 開頭的光：把捲動進度交給 CSS
const sky=document.querySelector('.sky');
if(sky){
  const f=()=>sky.style.setProperty('--p',Math.min(1,Math.max(0,scrollY/(sky.offsetHeight-innerHeight))));
  addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();
}
// 推桿：拖曳或方向鍵改變分界；有多個視角時用上方按鈕切換
for(const box of document.querySelectorAll('.cmp')){
  box.querySelector('input').oninput=e=>box.style.setProperty('--x',e.target.value+'%');
  const tabs=[...document.querySelectorAll('.tabs button')];
  for(const t of tabs)t.onclick=()=>{
    for(const o of tabs)o.setAttribute('aria-pressed',o===t);
    for(const i of box.querySelectorAll('img'))i.hidden=i.dataset.v!==t.dataset.v;
  };
}
