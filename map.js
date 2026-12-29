// 小地圖：走路時在右下角，只有島的輪廓、每件作品的菱形標記（參考 bruno-simon.com 的地圖）、碼頭的圓點、腳踏車租借點的小圓點和自己的位置；上方就是全景時畫面的上方。點標記就到那件作品門口或碼頭上
window.MAP=function({W,isles,coast,layout,dir,visit,land,rent,peek}){
  const box=document.querySelector('#map'), H=Math.min(330,Math.max(260,innerHeight*.4)), L=layout(0), a=Math.atan2(-dir.x,-dir.z), c=Math.cos(a), s=Math.sin(a), turn=(x,z)=>[-x*c+z*s,-x*s-z*c];   // 轉到鏡頭朝的方向
  // ---- 島的輪廓：從「離岸多遠」的格子描出 0 的等高線，孤城那塊補上去 ----
  const {N,S,d}=coast.rim, C=L[0], at=(i,j)=>{const x=((i+.5)/N*2-1)*S, z=((j+.5)/N*2-1)*S, p=Math.abs(x-C.x)-W/2, q=Math.abs(z-C.z)-W/2; return Math.min(d[j*N+i],Math.hypot(Math.max(p,0),Math.max(q,0))+Math.min(Math.max(p,q),0)-3)};
  const E=new Map(), P=new Map(), K=3, key=(i,j,v)=>(j*N+i)*2+v, put=(k,i,j,u,v,f,g)=>{if(!P.has(k)){const t=f/(f-g); P.set(k,turn(((i+u*t*K+.5)/N*2-1)*S,((j+v*t*K+.5)/N*2-1)*S))} return k};
  for(let j=0;j+K<N;j+=K) for(let i=0;i+K<N;i+=K){const v=[at(i,j),at(i+K,j),at(i+K,j+K),at(i,j+K)], b=v.map(e=>e<0), e=[];
    if(b[0]!==b[1]) e.push([b[0],put(key(i,j,0),i,j,1,0,v[0],v[1])]); if(b[1]!==b[2]) e.push([b[1],put(key(i+K,j,1),i+K,j,0,1,v[1],v[2])]); if(b[2]!==b[3]) e.push([b[2],put(key(i,j+K,0),i,j+K,1,0,v[3],v[2])]); if(b[3]!==b[0]) e.push([b[3],put(key(i,j,1),i,j,0,1,v[0],v[3])]);
    for(let n=0;n<e.length;n++) if(e[n][0]){const o=e[(n+1)%e.length]; E.set(e[n][1],o[1])}}   // 每段都沿同一個方向繞，頭尾才接得起來
  const rings=[]; while(E.size){const r=[]; let k=E.keys().next().value; while(E.has(k)){const n=E.get(k); E.delete(k); r.push(P.get(k)); k=n} if(r.length>9) rings.push(r)}   // 太小的沙洲不畫
  const all=rings.flat(), lo=[0,1].map(i=>Math.min(...all.map(p=>p[i]))), hi=[0,1].map(i=>Math.max(...all.map(p=>p[i]))), k=H/(hi[1]-lo[1]), xy=(x,z)=>turn(x,z).map((v,i)=>(v-lo[i])*k), w=(hi[0]-lo[0])*k;
  const line=rings.map(r=>{const q=r.map(p=>p.map((v,i)=>(v-lo[i])*k)), m=(a,b)=>a.map((v,i)=>((v+b[i])/2).toFixed(1)).join(' '); return 'M'+m(q.at(-1),q[0])+q.map((p,i)=>'Q'+p.map(v=>v.toFixed(1)).join(' ')+' '+m(p,q[(i+1)%q.length])).join('')+'Z'}).join('');
  Object.assign(box.style,{width:w+'px',height:H+'px'}); box.innerHTML=`<svg viewBox="0 0 ${w} ${H}" aria-hidden="true"><path d="${line}"/></svg>`;
  const spots=[...L.map(o=>{const e=W*(1-o.w.d)/2; return [o,o.x-Math.sin(o.h)*e,o.z+Math.cos(o.h)*e]}),...isles.map(w=>{const c=w.room.getCenter(w.room.min.clone()); return [{w},c.x,c.z]})];
  const dot=(name,[x,y])=>{const b=document.createElement('button'); b.className=name; b.style.translate=`calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 50%)`; box.append(b); return b};
  const spread=m=>{for(let n=0;n<9;n++) for(const [i,[a,p]] of m.entries()) for(const [b,q] of m.slice(i+1)){const u=q[0]-p[0], v=q[1]-p[1], l=Math.hypot(u,v), e=Math.max(0,(a.w||b.w?18:a.lo||b.lo?15:24)-l)/2/l; p[0]-=u*e; p[1]-=v*e; q[0]+=u*e; q[1]+=v*e} return m};   // 靠得很近的標記推開到各自點得到
  const marks=spread([...coast.rents.map(s=>[s,xy(s.x,s.z)]),...coast.ferries.flatMap(f=>f.gates).map(g=>[g,xy(g.x,g.z)]),...spots.map(([o,X,Z])=>[o,xy(X,Z)])]);
  for(const [s,p] of marks) if(s.lo){const b=dot('rent',p); say(b,'腳踏車租借點'); b.onclick=()=>rent(s)}
  for(const [g,p] of marks) if(!g.w&&!g.lo){const b=dot('pier',p); say(b,g.name); b.onclick=()=>land(g)}
  for(const [o,p] of marks) if(o.w){const b=dot(o.w.id??'club',p); b.setAttribute('aria-label',o.w.zh); b.onclick=()=>visit(o); b.onpointerenter=b.onfocus=()=>peek(o.w); b.onpointerleave=b.onblur=()=>peek(null)}
  box.insertAdjacentHTML('beforeend','<svg id="here" viewBox="-8 -8 16 16" aria-hidden="true"><path d="M0-6L4.5 5L0 2.5L-4.5 5Z"/></svg>'); const me=box.lastChild; let was='';
  return {step(x,z,yaw){const [u,v]=xy(x,z), [p,q]=turn(Math.cos(yaw),-Math.sin(yaw)), t=`translate(${u.toFixed(1)}px,${v.toFixed(1)}px) rotate(${Math.round(Math.atan2(p,-q)*180/Math.PI)}deg)`; if(t!==was) me.style.transform=was=t}};
};
