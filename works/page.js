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
// 點圖片就在原頁放大，底色跟著章節；點任何地方、按 Esc 或叉叉關掉
const view=document.createElement('dialog');
view.innerHTML='<button class="tune"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><img>';
say(view.firstChild,'關閉');
view.onclick=()=>view.close();
document.body.append(view);
document.querySelector('main').addEventListener('click',e=>{
  const a=e.target.closest('figure a');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;   // 想另開分頁的照樣可以
  e.preventDefault();
  view.className=a.closest('.paper')?'paper':'dark';
  view.lastChild.replaceWith(a.firstChild.cloneNode());
  view.showModal();
});
