// 背景音樂，街區和作品內頁共用。一進來就播（街區頁等畫面準備好，才不會和模型搶網路）；瀏覽器擋下來的話，第一次點擊或按鍵就開始。換頁時從同一個位置接下去
{
  const tune=document.querySelector('#tune'), song=new Audio(), SRC=new URL('water-lily.mp3',document.currentScript.src), LOUD=.35, GO=['pointerdown','pointerup','click','keydown'];
  const keep=(k,v)=>{try{return v===undefined?sessionStorage[k]:sessionStorage[k]=v}catch{}};
  const face=v=>{const name=v?'關掉音樂':'播放音樂'; tune.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5H7L11.5 5.5v13L7 14.5H3.5z${v?'M15 9.2a4.2 4.2 0 010 5.6M17.8 6.5a8 8 0 010 11':'M15.5 9.5l5 5M20.5 9.5l-5 5'}"/></svg>`; say(tune,name)};
  let on=false, level=0, fade;
  const set=v=>{on=v; if(v) song.play().then(()=>face(on),e=>{if(e.name!=='AbortError') set(false)}); else face(false);
    clearInterval(fade); fade=setInterval(()=>{level=Math.min(1,Math.max(0,level+(on?.02:-.1))); song.volume=level*LOUD; if(level===(on?1:0)){clearInterval(fade); if(!on) song.pause()}},50)};
  const start=again=>{if(!song.src) song.src=SRC; const t=+keep('song')||0; if(t){song.currentTime=t; if(again) level=1} song.volume=level*LOUD; set(true)}, save=()=>keep('song',song.currentTime);
  const first=e=>{if(!on&&!tune.contains(e.target)) start()}, done=()=>{for(const k of GO) removeEventListener(k,first,true)};
  song.loop=true; face(false); song.addEventListener('playing',done,{once:true});
  tune.onclick=()=>{done(); if(on){save(); set(false)} else start(); keep('quiet',on?'':'1')};
  const enter=()=>{if(keep('quiet')==='1') set(false); else start(true)};
  const go=()=>{if(keep('quiet')!=='1') for(const k of GO) addEventListener(k,first,true); enter()};
  addEventListener('pagehide',()=>{if(on) save(); song.pause()}); addEventListener('pageshow',e=>{if(e.persisted) enter()});
  if(document.querySelector('#msg')) addEventListener('ready',go,{once:true}); else go();
}
