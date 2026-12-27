// 開頭的光：把捲動進度交給 CSS
const sky=document.querySelector('.sky');let p=0;
if(sky){
  const f=()=>{sky.style.setProperty('--p',p=Math.min(1,Math.max(0,scrollY/(sky.offsetHeight-innerHeight)))); sky.classList.toggle('moved',p>.03)};
  sky.querySelector('.down').onclick=()=>scrollTo(0,sky.offsetHeight-innerHeight);   // 帶到整張亮起來、看得到大標的地方
  addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();
}
// 零碳單元的雨：座標是算圖的 1439×810；雨絲的長短、疏密照原圖，捲得越下面越大，屋簷的水從一滴一滴變成一道
const rain=document.querySelector('.drip canvas');
if(rain&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const g=rain.getContext('2d'),R=Math.random,air=new Path2D('M0 0H1439V44L626 178 588 256 632 306 694 398 1040 810H0Z'),
    fall=Array.from({length:900},()=>({x:R()*1439,y:R()*1100,l:50+R()*150,v:1100+R()*900,a:R()<.25?.5:.2,s:R()<.05?-.12:-.005})),drops=[];
  let on=false,last=0,wait=.4;
  const tick=now=>{
    if(!on)return;
    const dt=Math.min(.05,(now-last)/1000),k=Math.min(devicePixelRatio,1.5)*rain.clientWidth/1439,w=Math.round(1439*k);last=now;
    if(rain.width!==w){rain.width=w;rain.height=Math.round(810*k)}
    g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,1439,810);g.save();g.clip(air);g.lineWidth=1;
    const n=40+860*p**1.4;
    for(const a of[.2,.5]){
      g.beginPath();
      for(let i=0;i<n;i++){const d=fall[i];if(d.a!==a)continue;d.y+=d.v*dt;if(d.y>810+d.l){d.y=0;d.x=R()*1439}g.moveTo(d.x+d.s*(d.y-d.l),d.y-d.l);g.lineTo(d.x+d.s*d.y,d.y)}
      g.strokeStyle=`rgb(236 243 252/${a})`;g.stroke();
    }
    g.restore();g.lineCap='round';
    if((wait-=dt)<0){drops.push({x:632+R()*2-1,t:0});wait=(.09+.8*(1-p)**2)*(.6+R()*.8)}
    g.beginPath();
    for(const d of drops){d.t+=dt;const y=310+650*d.t*d.t;g.moveTo(d.x,y);g.lineTo(d.x,y+4+d.t*34)}
    if(drops[0]?.t>.95)drops.shift();
    g.strokeStyle='rgb(240 246 253/.85)';g.lineWidth=2.2;g.stroke();
    const s=Math.min(1,Math.max(0,p-.5)*2.5);   // 雨夠大，水滴連成一道
    if(s){g.beginPath();g.moveTo(632,308);for(let y=330;y<830;y+=20)g.lineTo(632+Math.sin(y*.05-now*.02)*.9+Math.sin(y*.021-now*.011)*1.1,y);g.strokeStyle=`rgb(226 236 248/${.62*s})`;g.lineWidth=2.6;g.stroke()}
    requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e])=>{if(on!==e.isIntersecting){on=!on;if(on)requestAnimationFrame(t=>{last=t;tick(t)})}}).observe(sky);
}
// 回主頁的房子：選過節日就帶著回去；後面是白底的段落（不是圖）時用黑線
const house=document.querySelector('.house');
for(const e of [house,document.querySelector('footer nav')])say(e,e.getAttribute('aria-label'));   // lang.js 先跑，那時這兩個還沒出現
try{house.href+=sessionStorage.view??''}catch{}
const ink=()=>{const r=house.getBoundingClientRect(),L=document.elementsFromPoint(r.x+22,r.y+22).filter(e=>!house.contains(e));house.classList.toggle('ink',!!L[0]?.closest('.paper')&&!L.some(e=>e.matches('img,video')))};
addEventListener('scroll',ink,{passive:true});addEventListener('resize',ink);ink();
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
