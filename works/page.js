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
// 點圖片就在原頁放大，底色跟著章節；點任何地方、按 Esc 或叉叉關掉，左右箭頭或手指左右滑依頁面順序換張
const view=document.createElement('dialog');
view.innerHTML=['tune','tune prev','tune next'].map((c,i)=>`<button class="${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${['M5 5l14 14M19 5L5 19','M15 5l-7 7 7 7','M9 5l7 7-7 7'][i]}"/></svg></button>`).join('')+'<img>';
const [shut,prev,next]=view.children;
say(shut,'關閉');say(prev,'上一張');say(next,'下一張');
const pics=[...document.querySelectorAll('figure a')],pic=i=>pics.at(i%pics.length);let at=0;
const show=i=>{
  at=pics.indexOf(pic(i));const a=pics[at];
  view.className=a.closest('.paper')?'paper':'dark';
  view.lastChild.replaceWith(a.firstChild.cloneNode());
  pic(at-1).firstChild.loading=pic(at+1).firstChild.loading='eager';   // 前後兩張先載好，換張才不會空一下
};
view.onclick=e=>{const b=e.target.closest('button');if(b===prev)show(at-1);else if(b===next)show(at+1);else view.close()};
view.onkeydown=e=>{if(e.key==='ArrowLeft')show(at-1);if(e.key==='ArrowRight')show(at+1)};
// 圖跟著手指走，放開時超過 50px 就換張；兩指放大或已經放大時不算滑動
let from=null;
const drag=x=>view.lastChild.style.translate=x+'px';
view.ontouchstart=e=>{from=e.touches.length===1&&visualViewport.scale<1.01?e.touches[0].clientX:null;drag(0)};
view.ontouchmove=e=>{if(from!==null)drag(e.touches[0].clientX-from)};
view.ontouchcancel=()=>{from=null;drag(0)};
view.ontouchend=e=>{
  if(from===null)return;
  const x=e.changedTouches[0].clientX-from,d=-Math.sign(x);from=null;drag(0);
  if(Math.abs(x)<50)return;
  show(at+d);
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)view.lastChild.animate({translate:[d*120+'px','0px'],opacity:[0,1]},{duration:220,easing:'ease-out'});
};
document.body.append(view);
pics.forEach((a,i)=>a.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey)return;   // 想另開分頁的照樣可以
  e.preventDefault();show(i);view.showModal();
}));
