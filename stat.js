// 瀏覽統計（Google Analytics 4），街區和作品內頁共用。ID 空白就什麼都不做，也只在正式網址上計算。歐洲時區的訪客先問過，同意才載入；名片最下面隨時可以關掉
{
  const ID='G-MSXDR4XB7X', HOST='9213sid-cmd.github.io', EU=/^(Europe|Atlantic)\/|^(Asia\/(Nicosia|Famagusta)|Arctic\/Longyearbyen)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const card=document.querySelector('#me dl+p'), line=document.createElement('p'), ask=document.createElement('div'); let said; try{said=localStorage.stat}catch{}
  const on=()=>said==='yes'||!EU&&said!=='no', key=(k,tag='span')=>`<${tag} data-k="${k}">${k}</${tag}>`;
  const face=()=>{ask.hidden=!EU||!!said; line.innerHTML=key('Visits are counted with Google Analytics.')+' <a href="https://policies.google.com/technologies/partner-sites">'+key('How Google uses this data')+'</a> '+key(on()?'Turn off':'Turn on','button'); line.querySelector('button').onclick=()=>set(on()?'no':'yes'); speak()};
  const load=()=>{window['ga-disable-'+ID]=!on(); if(!on()||window.gtag) return;
    window.dataLayer=[]; window.gtag=function(){dataLayer.push(arguments)}; gtag('js',new Date()); gtag('config',ID,{allow_google_signals:false,allow_ad_personalization_signals:false});   // 只算人次，不做廣告用途
    document.head.append(Object.assign(document.createElement('script'),{async:true,fetchPriority:'low',src:'https://www.googletagmanager.com/gtag/js?id='+ID}))};
  const set=v=>{said=v; try{localStorage.stat=v}catch{} load(); face(); if(!on()) for(const c of document.cookie.split('; ')) if(c.startsWith('_ga')) for(const d of ['',`;domain=${HOST}`]) document.cookie=c.split('=')[0]+'=;max-age=0;path=/'+d};
  window.seen=(id,name)=>window.gtag?.('event','page_view',{page_title:name+' | Aaron Portfolio',page_location:new URL('works/'+id,location.href.split(/[?#]/)[0]).href});   // 沒有內頁的作品，打開大圖也算看了一頁
  if(ID&&location.hostname===HOST){
    if(card) card.after(line);
    ask.id='ask'; ask.setAttribute('role','region'); ask.setAttribute('aria-label','Cookies'); ask.innerHTML=key('May this site use Google cookies to count visits?')+key('Yes','button')+key('No','button');
    ask.style.cssText='position:fixed;z-index:3;left:50%;bottom:max(16px,env(safe-area-inset-bottom));translate:-50%;width:max-content;max-width:calc(100vw - 32px);box-sizing:border-box;padding:6px 8px 6px 18px;display:flex;align-items:center;gap:4px;background:#f7f5f1;color:#1d1c1b;font-size:13px;line-height:1.5'; document.head.append(Object.assign(document.createElement('style'),{textContent:'#ask[hidden]{display:none!important}#ask button{flex:none;min-width:44px;min-height:44px;padding:0 10px;border:0;background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer}#ask button:active{background:#1d1c1b;color:#fff}#me p button{padding:0;margin-left:.8em;border:0;min-height:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:5px;cursor:pointer}'}));
    document.body.append(ask); [...ask.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>set(i?'no':'yes'));
    load(); face();
  }
}
