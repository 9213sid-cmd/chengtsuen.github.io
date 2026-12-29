// 視聽教室：離島工坊對面那間咾咕石屋，屋頂換成玻璃，裡面兩台並排的大電視。平常輪播每件作品的內頁（長圖在 works/tv/，由 tools/tv.py 拍），走進來可以在電視上玩遊戲（index.html 的 play）
// 座標以屋子中間為準，門口朝 +z（小路）；電視掛在 -z 那面牆
window.AV=({THREE,env,life,g,x,z,turn,ox,oz})=>{
  const {G,C,R,pick,make}=env.kit, V=THREE.Vector3, PI=Math.PI, {clamp}=THREE.MathUtils;
  const W=7.4, D=5, H=2.7, RIDGE=4.2, WALL=.32, DOOR=[.75,1.95,0,2.15], PANE=[-2.95,-.55,.85,2.15], SW=2.14, SH=SW*9/16, SX=[-1.13,1.13], SY=1.62, SZ=-D/2+WALL+.13;   // DOOR、PANE：前面那道牆的開口 [左,右,下,上]；SW、SH 是電視的畫面，約 97 吋
  const STONE=['#c9c2b4','#b9b1a3','#d6cfc0','#aaa294'], WALLC='#c3bbad', TRIM='#e6dfd1', IRON='#43474a', OAK='#b98a58', DARK='#2b2927', CLOTH=['#5d7f76','#c08d58','#6a7f92'];
  const hut=new THREE.Group(); hut.position.set(x+ox-g.position.x,0,z+oz-g.position.z); hut.rotation.y=turn; g.add(hut); const T=g.userData.T, add=(o,m)=>{o.material=m; hut.add(o); return o};

  // ---- 咾咕石牆：外面照原本的石塊，開口讓出來 ----
  const stones=(k,l,n,holes=[])=>{for(let i=0;i<n;i++){const w=R(.25,.6), h=R(.16,.34), u=R(-.46,.46)*l, y=R(.05,.86)*H, c=pick(STONE); if(!holes.some(([a,b,p,q])=>u+w/2>a-.1&&u-w/2<b+.1&&y+h>p-.12&&y<q+.12)) k.box(u,y,.02,w,h,.06,c)}};
  const house=make(k=>{k.dry=true;                             // 屋裡不積雪
    k.box(0,0,-D/2+WALL/2,W,H,WALL,WALLC); for(const q of [-1,1]) k.box(q*(W/2-WALL/2),0,0,WALL,H,D,WALLC); const f=D/2-WALL/2, post=(a,b,y0=0,y1=H)=>k.box((a+b)/2,y0,f,b-a,y1-y0,WALL,WALLC);
    post(-W/2,PANE[0]); post(PANE[1],DOOR[0]); post(DOOR[1],W/2); post(PANE[0],PANE[1],0,PANE[2]); for(const [a,b,,q] of [PANE,DOOR]) post(a,b,q);
    k.at(0,0,D/2,0,1,()=>stones(k,W,52,[DOOR,PANE])); k.at(0,0,-D/2,PI,1,()=>stones(k,W,37)); for(const q of [-1,1]) k.at(q*W/2,0,0,q*PI/2,1,()=>stones(k,D,30)); for(const a of [-1,1]) for(const b of [-1,1]) k.box(a*(W/2-.08),0,b*(D/2-.08),.24,H,.24,TRIM);
    // 門窗的框、往外開貼著牆的門
    for(const [a,b,p,q] of [DOOR,PANE]){for(const u of [a+.04,b-.04]) k.box(u,p,f,.08,q-p,WALL+.1,TRIM); k.box((a+b)/2,q-.02,f,b-a+.2,.14,WALL+.14,TRIM)} k.box((PANE[0]+PANE[1])/2,PANE[2]-.08,f,PANE[1]-PANE[0]+.2,.1,WALL+.2,TRIM); k.box((PANE[0]+PANE[1])/2,PANE[2],f,.05,PANE[3]-PANE[2],.06,IRON); k.box(DOOR[1]+.62,.04,D/2+.1,1.1,2.04,.05,'#4f7f86'); k.box(DOOR[1]+1.04,.98,D/2+.15,.04,.2,.05,IRON);
    // 玻璃屋頂的骨架
    const rise=RIDGE-H, eave=D/2+.3, low=H-rise*.3/(D/2)+.02; k.box(0,RIDGE-.06,0,W+.4,.12,.1,IRON); for(const q of [-1,1]){k.box(0,H-.02,q*(D/2-.1),W,.09,.16,IRON); k.box(0,low-.03,q*eave,W+.4,.06,.05,IRON)} for(let i=0;i<=6;i++){const u=(i/6-.5)*(W+.34); for(const q of [-1,1]) k.beam([u,RIDGE,0],[u,low,q*eave],.055,IRON)} for(const q of [-1,1]) k.beam([q*(W/2-.1),H,0],[q*(W/2-.1),RIDGE,0],.055,IRON);
    // 木地板、電視牆、矮櫃、椅子；中間偏右留走道
    const n=22; for(let i=0;i<n;i++) k.box(0,0,(i+.5-n/2)*(D-.1)/n,W-.1,.05,(D-.1)/n-.012,pick([OAK,'#b28350','#c2945f','#ad8152'])); k.box(0,.05,-D/2+WALL+.03,W-2*WALL,H-.05,.06,DARK); for(let i=0;i<34;i++) for(const q of [-1,1]) if(i*.12<D-2*WALL-.2) k.box(q*(W/2-WALL-.02),.05,-D/2+WALL+.2+i*.12,.05,H-.25,.06,OAK);
    for(const u of SX) k.box(u,SY-SH/2-.03,SZ-.05,SW+.06,SH+.06,.07,'#121212'); k.box(0,.05,SZ+.16,3.4,.4,.42,'#8d6f52'); for(const u of [-1.13,0,1.13]) k.box(u,.09,SZ+.375,1.08,.32,.02,OAK); k.box(.1,.45,SZ+.2,.34,.06,.26,'#1b1b1b'); for(const [u,c] of [[-.5,'#e7e8e6'],[-.86,'#2b2927']]) for(const q of [-1,1]) k.box(u+q*.045,.45,SZ+.24,.075,.035,.1,c);
    for(const [i,b] of [.45,1.4].entries()) for(const [j,u] of [-2.75,-2,-1.25,-.5,2.72].entries()) k.at(u,.05,b,R(-.08,.08),1,()=>{const c=CLOTH[(i+j)%3]; k.box(0,.42,0,.44,.05,.42,c); k.box(0,.52,.2,.42,.36,.035,c); for(const p of [-.18,.18]){k.box(p,0,-.17,.03,.43,.03,IRON); k.box(p,0,.2,.03,.84,.03,IRON)}});
    for(const u of [-1.7,1.7]){k.box(u,2.42,.6,.015,RIDGE-2.42-.42,.015,IRON); k.put(G.cone,u,2.4,.6,.42,.18,.42,IRON); k.put(G.ico,u,2.3,.6,.1,.09,.1,'#ffe0ae',{glow:1})}
  },921); add(house,life.dress(house.material,T));

  // ---- 玻璃：屋頂兩片、兩端的山牆、前面的窗。不擋太陽，才照得進去 ----
  {const p=[], quad=(a,b,c,d)=>p.push(...a,...b,...c,...a,...c,...d), rise=RIDGE-H, e=D/2+.3, low=H-rise*.3/(D/2), w=W/2+.18, f=D/2-WALL/2; for(const q of [-1,1]) quad([-w,RIDGE,0],[w,RIDGE,0],[w,low,q*e],[-w,low,q*e]); for(const q of [-1,1]) p.push(q*(W/2-.1),RIDGE,0,q*(W/2-.1),H,D/2,q*(W/2-.1),H,-D/2); quad([PANE[0],PANE[2],f],[PANE[1],PANE[2],f],[PANE[1],PANE[3],f],[PANE[0],PANE[3],f]);
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); geo.computeVertexNormals(); add(new THREE.Mesh(geo),life.dress(new THREE.MeshStandardMaterial({color:'#b9cdd2',roughness:.08,metalness:.2,transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide}),T)).renderOrder=1}

  // ---- 電視：開場停一下，慢慢往下捲到底，淡出換下一件；兩台輪流往下接，不會播到同一件。看得到才載入和播放 ----
  const SHOW=['cube','crowd','brush','anemoi','bench','agkon','jelly','dongyu','green','clt','corner'], HOLD=3, PACE=6, FADE=.6; let turnTo=0, playing=null;
  const load=tv=>{const id=SHOW[turnTo++%SHOW.length], im=new Image(); tv.want=id; im.crossOrigin='anonymous'; im.onload=()=>{const t=new THREE.Texture(im); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; tv.n=im.height/im.width*16/9; t.repeat.y=1/tv.n; t.needsUpdate=true; tv.map?.dispose(); tv.map=tv.o.material.map=t; tv.o.material.needsUpdate=true; Object.assign(tv,{id,t:0,want:null})}; im.onerror=()=>{tv.want=null; tv.rest=5}; im.src=`works/tv/${id}.webp`};
  const tvs=SX.map((u,i)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(SW,SH),new THREE.MeshBasicMaterial({color:'#000'})); o.position.set(u,SY,SZ-.01); hut.add(o); const tv={o,i,id:null,want:null,t:0,n:1,rest:0,near:false}, p=new V();
    o.onBeforeRender=(r,s,c)=>{tv.near=SW*(c.isPerspectiveCamera?innerHeight/2/Math.tan(c.fov*PI/360)/c.position.distanceTo(o.getWorldPosition(p)):c.zoom)>26}; return tv});   // 畫面上寬不到 26 像素就看不出在播什麼
  function step(dt){for(const tv of tvs){const on=tv.near; tv.near=false; tv.rest-=dt; if(on&&!tv.id&&!tv.want&&tv.rest<=0) load(tv); if(!tv.id) continue; const end=HOLD*2+(tv.n-1)*PACE; if(playing===tv.i) tv.t=Math.min(tv.t,FADE); else if(on) tv.t=dt?tv.t+dt:Math.max(tv.t,FADE); if(tv.t>=end&&!tv.want) load(tv);   // 暫停或減少動態效果時停在開場
    tv.map.offset.y=1-(1+clamp((tv.t-HOLD)/PACE,0,tv.n-1))/tv.n; tv.o.material.color.setScalar(playing===tv.i?0:clamp(Math.min(tv.t,end-tv.t)/FADE,0,1))}}

  // ---- 給 index.html 和小地圖用：門口、站在教室裡看的是哪一台、玩遊戲時鏡頭要在哪 ----
  const c=Math.cos(turn), s=Math.sin(turn), out=(a,y,b)=>new V(x+ox+a*c+b*s,y,z+oz-a*s+b*c), door=out((DOOR[0]+DOOR[1])/2,.02,D/2+1.5), room=new THREE.Box3().setFromPoints([-1,1].flatMap(a=>[-1,1].flatMap(b=>[0,RIDGE].map(y=>out(a*W/2,y,b*D/2))))); let side=0;
  const local=p=>{const dx=p.x-x-ox, dz=p.z-z-oz, a=dx*c-dz*s, b=dx*s+dz*c; return Math.abs(a)<W/2-.2&&Math.abs(b)<D/2-.2&&[a,b]}, holds=p=>!!local(p)&&p.y<RIDGE-Math.abs(local(p)[1])*(RIDGE-H)/(D/2);   // holds：這一點在屋裡（不下雨不下雪）
  function at(p){                                              // 站在教室裡的話，正看著哪一台電視；p 是角色的位置和看的方向
    const l=p.y<1.5&&local(p); if(!l) return null; const [a,b]=l, q=p.look-turn, f=-Math.sin(q), u=f<-.2?a+Math.cos(q)*(SZ-b)/f:a; if(Math.abs(u)>.15) side=u<0?0:1; return tvs[side]}
  const FOV=50, view=i=>({at:tvs[i].o.getWorldPosition(new V()),dir:new V(s,0,c),D:Math.max(SH/.8,SW/.92*innerHeight/innerWidth)/2/Math.tan(FOV*PI/360),fov:FOV});   // 電視佔畫面八成高（窄的畫面是九成二寬），index.html 的 #tv iframe 也是這個大小
  return {step,at,holds,view,play:i=>{playing=i},door:[door.x,door.z,door.y],look:[door.x,door.z,door.y],yaw:PI/2+turn,room,g:hut,tip:new V(0,RIDGE,0)};
};
