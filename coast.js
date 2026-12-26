// 街區外圍的海和台南海岸。靠街道的一側是親水廣場、漁港、溪流公園和海堤步道，隔著防風林才是魚塭和鹽田；街區本身不動。每條路的盡頭都有收尾：東端圓環、北端迴車廣場
// 座標用「平面圖」：X 向右、Z 朝鏡頭，孤城的左後角是 (0,-34)，一格 34 公尺；街道外緣在 X=136 和 Z=68
window.COAST=(THREE,{W,T,KERB,scene,env,life,layout,GAP_OPEN})=>{
  const {G,C,LEAF,tree,bush,rock,blob,person,lamp,bench,stall,crate,barrel,tri,R,pick,make}=env.kit, PI=Math.PI, SEA=-2.6, V=THREE.Vector3;
  const L0=layout(0), ox=L0[0].x-W/2, oz=L0[0].z+W/2, SAND='#e7dabf', BODY='#c9c6c1', SEAM='#98938b', PAVE='#d3cabb', EARTH='#b9ad8f', TIN=['#8fa79b','#9db0b8','#b08772','#a9a59b'];
  const ease=(x,a=0,b=1)=>THREE.MathUtils.smoothstep(x,a,b);

  // ---- 地塊 ----
  const parts=[], land=[], water=[];                                      // land：海面要繞開的矩形 [x0,x1,z0,z1]
  const slab=(k,x0,x1,z0,z1,c)=>{k.box((x0+x1)/2,-T,(z0+z1)/2,x1-x0,T-.02,z1-z0,BODY); if(c) k.area([[x0,z0],[x1,z0],[x1,z1],[x0,z1]],-.01,c); land.push([x0,x1,z0,z1]);
    for(let x=x0+W;x<x1-1;x+=W) k.box(x,-T,z1+.01,.3,T-.1,.06,SEAM); for(let z=z0+W;z<z1-1;z+=W) k.box(x0-.01,-T,z,.06,T-.1,.3,SEAM)};
  const way=(k,x0,x1,z0,z1,c=C.walk)=>k.box((x0+x1)/2,.01,(z0+z1)/2,x1-x0,.06,z1-z0,c);
  const relief=(k,x0,x1,z0,z1,n,h,c)=>{const dx=(x1-x0)/Math.round((x1-x0)/n), dz=(z1-z0)/Math.round((z1-z0)/n), P=(x,z)=>[x,h(x,z),z]; for(let x=x0;x<x1-.01;x+=dx) for(let z=z0;z<z1-.01;z+=dz){const k1=c(x+dx/2,z+dz/2), a=P(x,z), b=P(x+dx,z), d=P(x+dx,z+dz), e=P(x,z+dz); k.face([a,e,d],k1); k.face([a,d,b],k1)}};
  const part=(x0,x1,z0,z1,seed,fn,top=30)=>{                     // 一區一個群組，選作品或拆開方塊時整區收起來
    const cx=(x0+x1)/2, cz=(z0+z1)/2, g=new THREE.Group(), T1=g.userData.T=life.tile(g,new THREE.Box3(new V(x0-cx,-T,z0-cz),new V(x1-cx,top,z1-cz))), o=make(k=>k.at(-cx,0,-cz,0,1,()=>fn(k)),seed);
    g.position.set(ox+cx,0,oz+cz); o.material=life.dress(o.material,T1); g.add(o); life.light(T1,o.userData.lights,o.userData.halos); scene.add(g); parts.push(g); return g};

  const curve=(P,closed,n)=>new THREE.CatmullRomCurve3(P.map(([x,z])=>new V(x,0,z)),closed,'centripetal').getSpacedPoints(n).map(v=>[v.x,v.z]), ring=(P,n=56)=>curve(P,true,n).slice(0,-1);
  const inset=(L,d)=>{const c=L.reduce((a,[x,z],i)=>{const [u,w]=L[(i+1)%L.length]; return a+x*w-u*z},0)>0?1:-1; return L.map(([x,z],i)=>{const a=L.at(i-1), b=L[(i+1)%L.length], u=b[0]-a[0], w=b[1]-a[1], l=Math.hypot(u,w); return [x-w/l*d*c,z+u/l*d*c]})};   // 正的往內、負的往外
  const inside=(L,x,z)=>{let on=false; for(let i=0,j=L.length-1;i<L.length;j=i++){const [a,b]=L[i], [c,d]=L[j]; if(b>z!==d>z&&x<(c-a)*(z-b)/(d-b)+a) on=!on} return on};
  const box=(x0,x1,z0,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]], sunk=(k,x0,x1,z0,z1,y,L)=>{k.box((x0+x1)/2,-T,(z0+z1)/2,x1-x0,T+y,z1-z0,BODY); const [a,b]=[0,1].map(i=>Math.min(...L.map(p=>p[i]))-.2), [c,d]=[0,1].map(i=>Math.max(...L.map(p=>p[i]))+.2); for(const [p,q,u,v] of [[x0,x1,z0,b],[x0,x1,d,z1],[x0,a,b,d],[c,x1,b,d]]) k.box((p+q)/2,y,(u+v)/2,q-p,-y-.04,v-u,BODY); land.push([x0,x1,z0,z1])};   // 中間要往下挖的地塊
  const basin=(k,L,n,w,h,c)=>{let y=0, a=L; for(let i=0;i<n;i++){const q=c[i], b=inset(L,w*(i+1)); y-=h; a.forEach((p,j)=>{const e=a[(j+1)%a.length]; tri(k,[[p[0],y+h,p[1]],[e[0],y+h,e[1]],[e[0],y,e[1]],[p[0],y,p[1]]],q)}); k.area(a,y,q,0,q,undefined,b); a=b} k.area(a,y-h*.8,c[n]); a.forEach((p,j)=>{const e=a[(j+1)%a.length]; tri(k,[[p[0],y,p[1]],[e[0],y,e[1]],[e[0],y-h*.8,e[1]],[p[0],y-h*.8,p[1]]],c[n])}); return a};   // 一階一階往下的水池
  const ribbon=(k,P,w,c,y=()=>.03)=>{const L=curve(P,false,Math.ceil(P.reduce((n,p,i)=>i?n+Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]):0,0)/1.3)), E=L.map(([x,z],i)=>{const a=L[Math.max(0,i-1)], b=L[Math.min(L.length-1,i+1)], u=b[0]-a[0], v=b[1]-a[1], l=Math.hypot(u,v); return [-1,1].map(q=>{const X=x-v/l*q*w/2, Z=z+u/l*q*w/2; return [X,y(X,Z),Z]})}); for(let i=1;i<E.length;i++){k.face([E[i-1][0],E[i][0],E[i][1]],c); k.face([E[i-1][0],E[i][1],E[i-1][1]],c)}};
  const steps=(k,x,z,w)=>{for(let i=0;i<14;i++) k.box(x,-2.9,z-.15-i*.3,w,2.9-.18*(i+1),.3,i%2?'#b9ad98':'#c3b7a2')};   // 往北走下沙灘的台階；一階 18 公分，貓也走得上來
  const rail=(k,P,h=1)=>{for(let i=1;i<P.length;i++){const [a,b]=P[i-1], [c,d]=P[i], l=Math.hypot(c-a,d-b), n=Math.max(1,Math.round(l/2)); for(let j=0;j<=n;j++) k.box(a+(c-a)*j/n,0,b+(d-b)*j/n,.07,h,.07,'#6f756f'); for(const y of [h*.5,h]) k.beam([a,y,b],[c,y,d],.06,'#8b918e')}};
  const pools=[], pool=(g,L,y,c='#58b3ab')=>{pools.push([L.map(([x,z])=>[ox+x,oz+z]),Math.min(...L.map(p=>p[0]))+ox,Math.max(...L.map(p=>p[0]))+ox,Math.min(...L.map(p=>p[1]))+oz,Math.max(...L.map(p=>p[1]))+oz]); const s=new THREE.Shape(L.map(([x,z])=>new THREE.Vector2(x-(g.position.x-ox),-(z-(g.position.z-oz))))), m=new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-PI/2),life.dress(new THREE.MeshStandardMaterial({color:c,transparent:true,opacity:.66,roughness:.18,depthWrite:false}),g.userData.T)); m.position.y=y; m.receiveShadow=true; m.userData.wade=true; g.add(m)};   // 淺水：走得進去
  const tar=new THREE.MeshStandardMaterial({color:'#5e5d5b',roughness:.95,stencilWrite:true,stencilRef:2,stencilZPass:THREE.ReplaceStencilOp,stencilZFail:THREE.ReplaceStencilOp}), road=(g,...L)=>{const G2=L.map(P=>new THREE.ShapeGeometry(new THREE.Shape(P.map(([x,z])=>new THREE.Vector2(x-(g.position.x-ox),-(z-(g.position.z-oz)))))).rotateX(-PI/2)); G2.forEach((q,i)=>{const m=new THREE.Mesh(q,life.dress(tar,g.userData.T)); m.position.y=-KERB+i*.004; m.receiveShadow=true; g.add(m)})};   // 和街道同一種柏油，車燈才照得到

  // ---- 植物 ----
  const pine=(k,x,z,s=1,y=0)=>k.at(x,y,z,R(0,6),s*R(.85,1.15),()=>{const c=pick(['#5f7359','#6a7d5c','#56694f']); k.put(G.cone,0,2,0,.34,4,.34,'#7a6552'); for(let i=0;i<5;i++) k.put(G.ico,R(-.2,.2),2.5+i*1.35,R(-.2,.2),1.5-i*.25,1.15-i*.1,1.5-i*.25,c,{rough:.13,grad:.2,ry:R(0,6)})});   // 木麻黃
  const palm=(k,x,z,s=1,y=0)=>k.at(x,y,z,R(0,6),s*R(.9,1.15),()=>{const h=6.4; let p=[0,0,0]; for(let i=1;i<=6;i++){const q=[(i/6)**2*.9,h*i/6,0]; k.beam(p,q,.34-i*.025,i%2?'#a08b72':'#93806a'); p=q} for(let i=0;i<9;i++){const a=i*.7+R(-.1,.1), u=Math.cos(a), v=Math.sin(a), l=R(2.3,2.8), c=pick(['#6f8f55','#7d9a5c','#5f7f50']), m=[p[0]+u*l*.55,h+.55,v*l*.55], e=[p[0]+u*l,h-R(.5,1.1),v*l], w=.42; tri(k,[[p[0],h,0],[m[0]-v*w,m[1]-.18,m[2]+u*w],m],c); tri(k,[[p[0],h,0],m,[m[0]+v*w,m[1]-.18,m[2]-u*w]],c); tri(k,[m,[m[0]-v*w,m[1]-.18,m[2]+u*w],e],c); tri(k,[m,e,[m[0]+v*w,m[1]-.18,m[2]-u*w]],c)} for(let i=0;i<3;i++) k.put(G.ico,p[0]+Math.cos(i*2.1)*.22,h-.22,Math.sin(i*2.1)*.22,.15,.17,.15,'#8a7448')});

  // ---- 沙灘和海邊公園 ----
  const shore=(x,z)=>-2.72*Math.max(ease(z,72,92),ease(-x,-57,-42));
  part(34,136,68,102,31,k=>{
    k.dry=true; relief(k,34,68,68,102,2,shore,()=>SAND); land.push([45,68,68,90]);
    for(const [x,z,c] of [[60,80,'#b8483c'],[53,77,'#e3ddd0'],[64,86,'#4f7f86'],[56,86,'#d2a13f']]) k.at(x,shore(x,z),z,R(-.4,.4),1,()=>{k.cyl(0,0,0,.04,2.3,'#e8e4da'); k.put(G.tip,0,2.35,0,3,.7,3,c); k.box(.7,.1,.3,.62,.12,1.7,'#efe9dc'); k.box(-.7,.02,.4,.8,.03,1.8,pick(['#7f9aa3','#d9b452','#c9868f']))});
    for(const [x,z] of [[62,73],[57,81.6],[51,80],[61,88],[66,79]]) person(k,x,z,1,shore(x,z)); k.dry=false;
    for(const [x,z,s] of [[66.4,71.2,1.1],[60.6,70.6,.95],[49,70.4,.9],[55,71.4,1.05]]) palm(k,x,z,s,shore(x,z)-.05);
    slab(k,68,136,68,102,C.lawn); way(k,68,136,87,90); way(k,117,120,68,87); k.put(G.cyl,118.5,.03,88.5,17,.1,17,PAVE); k.put(G.cyl,118.5,.1,88.5,13.4,.14,13.4,'#c9bfae');
    way(k,102.5,105.5,90,102); way(k,70,73,87,101);
    for(let i=0;i<12;i++){const a=i/12*PI*2+.26, x=118.5+Math.cos(a)*11, z=88.5+Math.sin(a)*11; if(Math.abs(z-88.5)>3&&!(z<80&&Math.abs(x-118.5)<3.4)) z>90?bush(k,x,z,1.1):tree(k,x,z,.95)}
    for(const [x,z,r] of [[111.4,85,PI*.65],[125.6,85,-PI*.65],[84,91.2,PI],[94,91.2,PI],[78,85.8,0]]) bench(k,x,z,r); for(const [x,z] of [[109.6,91.4],[127.6,91.4],[72,91.2],[89,85.6],[121.2,73],[101.6,96]]) lamp(k,x,z,.95);
    for(const [x,z,s] of [[75,73,1.1],[81,77,1],[88,72,1.15],[95,76,1],[101,72.6,1.1],[108,75,.95],[130,73,1.1],[132,81,1],[131,97,1],[84,98,.95],[92,96.6,1],[110,99,.9]]) tree(k,x,z,s); for(let i=0;i<9;i++) bush(k,R(75,134),pick([R(70,84),R(94,100)]),R(.8,1.2));
    for(const [x,z] of [[80,88],[91,89.2],[99,87.8],[72,96]]) person(k,x,z,1,.07);
  });

  // ---- 魚塭：四口池子、增氧水車、工寮 ----
  const wheel=(k,x,z,r)=>k.at(x,.05,z,r,1,()=>{for(const q of [-.55,.55]) k.box(0,.05,q,1.9,.16,.24,'#3f7fae'); k.box(0,.2,0,.5,.34,.4,'#e9e4d8'); for(const s of [-1,1]) for(const q of [-.95,.95]){k.put(G.cyl,s*.35,.34,q,.72,.12,.72,'#f1eee6',{rx:PI/2}); k.put(G.ico,s*.55,.1,q*1.25,.75,.09,.6,'#eef3f1',{rough:.12})}});
  part(20,78,104,136,32,k=>{
    k.dry=true; slab(k,20,78,104,136,EARTH);
    for(const [x0,x1] of [[21.6,47.4],[50.4,76]]) for(const [z0,z1] of [[105.6,118.4],[121.6,134.4]]){water.push([ox+x0,ox+x1,oz+z0,oz+z1]); k.area(box(x0,x1,z0,z1),.02,pick(['#5f8f89','#6a9890','#587f7e'])); for(const [a,b,c,d] of [[x0,x1,z0,z0],[x0,x1,z1,z1],[x0,x0,z0,z1],[x1,x1,z0,z1]]) k.box((a+b)/2,0,(c+d)/2,b-a+.7,.26,d-c+.7,'#a99c80');
      const w=x1-x0; wheel(k,x0+w*.26,(z0+z1)/2-2.2,.3); wheel(k,x0+w*.7,(z0+z1)/2+1.8,-.5)}
    k.dry=false; k.at(25,0,120,0,1,()=>{k.box(0,0,0,4.4,2.5,1.9,'#d3d6cc'); k.gable(0,2.5,0,5,.7,2.5,TIN[1]); k.box(-.9,0,.97,.9,1.9,.06,'#6f7d7c'); k.box(1,1,.97,1.1,.9,.06,C.glass)});
    for(const [x,z,p] of [[40,120.2,'fold'],[62,119.8,'hold']]) person(k,x,z,1,.0,undefined,p);
  });

  // ---- 防風林 ----
  const belt=(k,x0,x1,z0,z1,gap,soil='#b3ad80')=>{const y=(x,z)=>.02+.75*Math.max(0,Math.sin((x-x0)/(x1-x0)*PI))*ease(Math.min(z-z0,z1-z,Math.abs(z-gap)-1.6),0,3); relief(k,x0,x1,z0,z1,2,y,(x,z)=>(x*3+z*5|0)%3?soil:'#a9ab7c');
    for(let j=0,z=z0+2;z<z1-1;z+=3.9,j++) for(let i=0;i*4+x0+2<x1-1;i++){const a=x0+2.2+i*4+(j%2)*1.7+R(-.5,.5), b=z+R(-.7,.7); if(Math.abs(b-gap)>2.6&&a<x1-.8) pine(k,a,b,R(.82,1.1),y(a,b)-.08)} for(let i=0;i<(z1-z0)/6;i++){const a=R(x0+1,x1-1), b=R(z0+1,z1-1); if(Math.abs(b-gap)>2) bush(k,a,b,R(.6,.9),y(a,b)-.05)}};   // 木麻黃種在矮沙丘上，留一個缺口給小路

  // ---- 親水廣場：下沉的淺水池，台階一路走進水裡；靠街道的一側是只剩梁柱的舊市場 ----
  const LAGOON=ring([[98.4,110.5],[107,106.8],[116,108],[122.6,113.5],[122.4,122.5],[115.5,129.4],[105,130.2],[98.2,125.6],[96.4,118]]), STEP=['#d9cfbd','#d3c8b4','#cbbfaa','#b9c4b4','#9fc9c0'];
  pool(part(78,136,102,136,45,k=>{
    sunk(k,78,136,102,136,-1.1,LAGOON); const out=inset(LAGOON,-3); k.area(box(92,136,102,136),-.01,C.lawn,0,C.lawn,undefined,out); k.area(out,.03,'#ddd3c1',0,PAVE,undefined,LAGOON); k.dry=true; basin(k,LAGOON,4,1.15,.15,STEP); belt(k,78,92,102,136,120); k.dry=false;
    k.area([[126.4,102.4],[135.6,102.4],[135.6,135.6],[126.4,135.6]],.045,'#d5cab7'); way(k,102.4,105.6,102,104.6,PAVE); way(k,102.4,105.6,133,136,PAVE); ribbon(k,[[78,120],[86,120],[92.6,119.4]],2.6,'#c9bd9f',()=>.06);
    // 舊市場留下來的梁柱
    const X=[128.4,133.6], Z=[104.4,110.2,116,121.8,127.6,133.4], c='#cbc6bb'; for(const x of X) for(const z of Z){k.box(x,0,z,.55,4.1,.55,c); k.box(x,0,z,.75,.18,.75,'#b9b3a6')} for(let i=0;i<5;i++) for(const x of X) if(i!==2||x<130) k.box(x,3.7,(Z[i]+Z[i+1])/2,.42,.5,5.25,c); for(const [i,z] of Z.entries()) if(i!==3) k.box(131,3.7,z,4.65,.5,.42,c);
    for(const i of [0,4]){k.box(131,4.2,(Z[i]+Z[i+1])/2,6.4,.16,6.6,'#d9d4c9'); for(let j=0;j<9;j++) blob(k,131+R(-2.8,2.8),4.5,(Z[i]+Z[i+1])/2+R(-2.9,2.9),R(.35,.7),pick(LEAF),.6)} for(const [x,z] of [[128.4,116],[133.6,127.6],[128.4,121.8]]) for(let j=0;j<4;j++) blob(k,x+R(-.25,.25),.5+j*1,z+R(-.25,.25),R(.32,.48),pick(LEAF),1.1);
    for(const [x,z,h] of [[103,113.6,1.1],[103,119.4,2.6],[109,113.6,3.9],[109,125.2,.7],[115,119.4,1.7],[115,125.2,3.2]]){k.box(x,-.75,z,.55,h+.75,.55,'#c3beb2'); if(h>2) for(const q of [-.14,.14]) k.box(x+q,h,z,.035,.3,.035,'#7a5d48')} k.box(109,3.55,110.7,.42,.45,5.3,'#c3beb2');
    // 樹穴、椅子、玩水的人
    for(const [x,z,s] of [[95.2,105.4,1.05],[99.6,103.6,.9],[121.6,104.6,1],[125,107.6,.95],[94,131.6,1.1],[98.6,134,1],[112,134,.95],[121,132.6,1.1],[125,127.4,.9],[93.6,112.6,.9]]) tree(k,x,z,s); for(const [x,z] of [[96.4,107.6],[92.8,124.4],[94.6,128.6],[107,134.4],[116.4,133.6],[124.6,124],[124.4,111.2],[110.4,104.4],[118.8,106]]) bush(k,x,z,R(.7,1));
    for(const [x,z,q] of [[131,107.2,0],[131,118.8,PI/2],[131,130.6,0],[92.9,116,PI/2]]) bench(k,x,z,q); for(const [x,z] of [[126.2,109.6],[126.2,121.4],[100.6,132.8],[93.4,122]]) lamp(k,x,z,.95);
    for(const [x,z,s,y,p] of [[107,117,.62,-.72,'photo'],[108.4,118,.58,-.72,'hold'],[111.8,121.4,.64,-.72,''],[112.6,120.2,.6,-.72,'hold'],[105.6,123,.62,-.72,''],[101.4,116.8,1,-.6,'fold'],[113.4,110.6,1,-.3,'phone'],[119.6,119.6,1,-.3,'fold'],[106,132.6,1,.03,''],[122.2,125.4,1,-.0,'photo'],[130.6,113.4,1,.05,'bag'],[131.8,125,1,.05,'phone']]) person(k,x,z,s,y,undefined,p);
  }),inset(LAGOON,2.05),-.36);

  // ---- 漁港：碼頭、倉庫、魚市、防波堤、安平燈塔（白色的方形鐵架，四周是椰子樹）、蚵架 ----
  const TOWER=[46,220], LENS=25.2, pier=(k,z)=>{k.box(89.5,-.42,z,25,.36,2.8,'#a98a64'); for(let i=0;i<11;i++) k.box(78.2+i*2.3,-.06,z,.08,.03,2.8,'#8d7050'); for(let i=0;i<6;i++) for(const q of [-1.2,1.2]) k.box(78.4+i*4.6,-4.4,z+q,.32,i%2?4.7:4.2,.32,'#80604a')};
  const dock=part(40,136,136,238,33,k=>{
    slab(k,102,136,136,238,PAVE); way(k,102.5,105.5,136,238,'#c9bfae'); k.box(102.3,0,187,.6,.22,102,C.kerb); for(let i=0;i<13;i++) k.put(G.cyl,102.3,.42,141+i*6.6,.36,.44,.36,'#56514c'); pier(k,150); pier(k,172); pier(k,194);
    for(const [x,z,c,n] of [[118,146,0,3],[118,160,2,3],[118,186,1,4]]){const w=n*3.6; k.box(x,0,z,9,4,w,'#dcd5c6'); k.at(x,4,z,PI/2,1,()=>k.gable(0,0,0,w+.8,1.7,10.2,TIN[c])); for(let i=0;i<n;i++){const q=z+(i-(n-1)/2)*3.5; k.box(x-4.52,0,q,.08,2.9,2.5,i%2?'#7f9aa3':'#8b918e'); k.box(x-4.56,3.1,q,.08,.42,2.2,pick(['#b8483c','#4f7f86','#d2a13f']),{glow:.5}); k.lamp(x-5.4,2.9,q,'#ffd9a6',4,6)}}
    for(const [z,r] of [[168.6,-PI/2],[172,-PI/2],[175.4,-PI/2]]) stall(k,113.4,z,r); for(let i=0;i<16;i++){const a=pick([[108.6,152],[109,166],[109.4,182],[108.8,196]]); (i%4===3?barrel:crate)(k,a[0]+R(-1.6,1.6),a[1]+R(-2,2),i%4===3?undefined:R(.55,.85))}
    for(const [x,z] of [[107.4,157],[107.6,189]]) for(let i=0;i<5;i++) blob(k,x+R(-.9,.9),.16,z+R(-1.2,1.2),R(.5,.8),pick(['#4f7f86','#5c8a7c','#7a6a58']),.34);   // 漁網堆
    for(let i=0;i<9;i++) tree(k,132.5,141+i*7.4,R(.9,1.1)); for(const z of [140,156,172,188,203]) lamp(k,107,z); for(const [x,z] of [[110.6,170],[111,174],[110.4,177],[106,163],[107,148],[104,199],[95,150],[86,172.4]]) person(k,x,z,1,x<102?-.05:.02);
    k.area([[102,206],[136,206],[136,238],[102,238]],.02,C.lawn2); way(k,102.5,105.5,206,238); for(const [x,z] of [[112,211],[121,214],[130,210],[114,222],[126,224],[132,232],[118,232],[110,231]]) tree(k,x,z,R(.95,1.2)); for(let i=0;i<5;i++) bush(k,R(109,134),R(208,236)); for(const [z,q] of [[212,0],[228,0]]) bench(k,107,z,-PI/2);
    // 防波堤和消波塊
    const [tx,tz]=TOWER; k.box(77,-T,tz,52,T,4.4,BODY); k.box(77,0,tz+1.9,52,.75,.5,'#d8d3c6'); land.push([53,102,tz-2.2,tz+2.2]); slab(k,tx-8,tx+8,tz-8,tz+8,'#cfc6b5'); k.box(tx,.01,tz,14.6,.05,14.6,C.lawn2); way(k,tx,tx+8,tz-1.5,tz+1.5);
    for(let i=0;i<44;i++) k.at(...(i<30?[54+i*1.62,-2.7+R(0,.8),tz+3.5+R(0,1.9)]:[tx-9.2-R(0,1.4),-2.7+R(0,.7),tz-7+(i-30)*1.08]),R(0,6),R(.8,1),()=>{const c=pick(['#a8a59d','#b5b2a9','#9b988f']); for(let j=0;j<4;j++){const a=j*2.094; j<3?k.beam([0,.55,0],[Math.cos(a)*1,.12,Math.sin(a)*1],.5,c):k.beam([0,.5,0],[0,1.6,0],.5,c)}});
    for(const [x,z] of [[96,tz-1.2],[82,tz-1.2],[68,tz-1.2]]) lamp(k,x,z,.9); for(const [x,z,p] of [[88,tz+.8,'photo'],[73,tz+.9,'fold'],[60,tz+.6,'']]) person(k,x,z,1,.02,PI/2*0,p);
    // 燈塔
    const w=y=>2.9-1.55*Math.min(1,y/17), c='#f3f1ea', leg=(y,a,b)=>[tx+a*w(y),y,tz+b*w(y)]; for(const a of [-1,1]) for(const b of [-1,1]){k.beam(leg(0,a,b),leg(17,a,b),.3,c); k.box(tx+a*2.9,0,tz+b*2.9,.9,.4,.9,C.kerb)}
    for(let i=0;i<7;i++){const y0=i*2.43, y1=y0+2.43; for(const [a,b,d,e] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){k.beam(leg(y1,a,b),leg(y1,d,e),.16,c); k.beam(leg(y0,a,b),leg(y1,d,e),.11,c); k.beam(leg(y0,d,e),leg(y1,a,b),.11,c)}} k.box(tx,0,tz,.5,17,.5,'#dedad0');
    k.box(tx,17,tz,3.1,4.2,3.1,c); k.box(tx+1.56,18.6,tz,.06,1,.7,C.glass); k.box(tx,18.6,tz+1.56,.7,1,.06,C.glass); k.put(G.cyl,tx,21.35,tz,5,.3,5,'#dedad0'); for(let i=0;i<14;i++){const a=i/14*PI*2; k.box(tx+Math.cos(a)*2.36,21.5,tz+Math.sin(a)*2.36,.07,1.05,.07,'#56514c')} for(const y of [.55,1.05]) for(let i=0;i<14;i++){const a=i/14*PI*2, b=(i+1)/14*PI*2; k.beam([tx+Math.cos(a)*2.36,21.5+y,tz+Math.sin(a)*2.36],[tx+Math.cos(b)*2.36,21.5+y,tz+Math.sin(b)*2.36],.07,'#56514c')}
    k.put(G.cyl,tx,22.6,tz,2.7,2.2,2.7,c); k.put(G.cyl,tx,LENS,tz,2.1,3,2.1,C.glass); k.put(G.cyl,tx,LENS,tz,1.1,1.6,1.1,'#fff1c9',{glow:1}); for(let i=0;i<8;i++){const a=i/8*PI*2; k.box(tx+Math.cos(a)*1.08,LENS-1.5,tz+Math.sin(a)*1.08,.09,3,.09,'#56514c')} k.put(G.tip,tx,27.4,tz,2.9,1.5,2.9,'#3f4346'); k.put(G.ico,tx,28.2,tz,.2,.25,.2,'#3f4346'); k.halo(tx,LENS,tz,'#ffe9b8',9);
    for(const [x,z,s] of [[-6,-5,1.15],[-5.6,5.4,1],[5.6,-5.6,1.05],[5.8,5.2,.9],[-6.4,.4,.9]]) palm(k,tx+x,tz+z,s); for(const [x,z] of [[-3.8,-6],[5,-3.4]]) bush(k,tx+x,tz+z,.9);
  });
  part(-6,62,142,206,34,k=>{for(const [x,z,r] of [[12,150,.1],[29,147,.05],[47,152,.12],[4,163,.08],[21,162,.1],[39,166,.06],[56,169,.12],[10,177,.08],[29,180,.1],[47,184,.07]]) k.at(x,SEA-.1,z,r,1,()=>{for(let a=0;a<6;a++) for(const q of [-2.8,0,2.8]) k.box(a*2-5,0,q,.13,.75+(q?0:.1),.13,'#6e5743'); for(let b=0;b<6;b++) k.box(0,.68,-2.8+b*1.12,11,.1,.12,'#9a7f5e'); for(let a=0;a<11;a++) for(let b=0;b<5;b++) if((a*7+b*3)%5) k.box(a*1-5,.42,-2.25+b*1.12,.2,.28,.2,'#7f7a70')})},4);

  // ---- 鹽田：碎瓦鋪底的深色結晶池，鹽堆成一座座小尖 ----
  part(28,94,246,340,35,k=>{
    k.dry=true; slab(k,28,94,246,340,'#b7a78c'); way(k,59.6,63.4,246,340,'#c4b498'); way(k,28,94,289,292,'#c4b498');
    const pans=(x0,x1,z0,z1)=>{const n=Math.round((x1-x0)/7), m=Math.round((z1-z0)/7), u=(x1-x0)/n, v=(z1-z0)/m; for(let i=0;i<n;i++) for(let j=0;j<m;j++){const x=x0+u*(i+.5), z=z0+v*(j+.5); k.box(x,0,z,u-.7,.03,v-.7,pick(['#87796c','#7d7a77','#918071','#75797b','#8b8580'])); for(let q=0;q<6;q++) k.box(x+R(-.42,.42)*(u-1.5),.03,z+R(-.42,.42)*(v-1.5),R(.4,1.3),.012,R(.3,.9),pick(['#9c8a79','#a3aeb0','#6c625a','#93a1a4'])); if((i*2+j*3)%4<2) for(const a of (i+j)%3?[0]:[-1.3,1.3]) k.put(G.tip,x+a,.72,z+R(-.8,.8),2.1,1.4,2.1,'#f7f6f2',{rough:.05})}};
    for(const [a,b] of [[29,59],[64,93.4]]) for(const [c,d] of [[247,288.4],[292.6,339]]) pans(a,b,c,d);
    k.dry=false; k.at(67,0,290.5,0,1,()=>{k.box(0,0,0,4.6,2.4,2.4,'#cfc6b4'); k.gable(0,2.4,0,5.4,1.1,3.2,TIN[3]); k.box(1.1,0,1.22,1,1.9,.06,'#6d5745')});
    for(const [x,z,p] of [[44,270,'hold'],[78,262,'fold'],[52,312,'hold'],[61.4,290.4,'photo'],[82,318,'hold']]) person(k,x,z,1,.06,undefined,p);
  });
  // ---- 溪流公園：從草地慢慢變成木麻黃，再過去才是鹽田 ----
  const CREEK=ring([[111,249],[119,246],[126,252],[124.6,264],[117.6,274],[119.4,286],[126.4,297],[124,310],[116,319],[108.8,313],[110.4,301],[112.4,290],[108.6,279],[109.4,264]],84);
  pool(part(94,136,238,340,46,k=>{
    sunk(k,94,136,238,340,-1.1,CREEK); k.area(box(105,136,238,340),-.01,C.lawn,0,C.lawn,undefined,CREEK); k.dry=true; basin(k,CREEK,3,.95,.2,[C.lawn2,'#c6b996','#b5ad8f','#8fb7ab']); belt(k,94,105,238,340,290.5); k.dry=false; ribbon(k,[[94,290.5],[100,290.5],[106,290]],2.6,'#c9bd9f',()=>.06);
    ribbon(k,[[104,238],[106.4,246],[106.6,262],[106.2,278],[107.6,292],[106.4,306],[107,320],[112,330],[122,334],[136,335]],2.4,PAVE,()=>.035); ribbon(k,[[129.4,238],[130.6,256],[127.4,274],[130.4,292],[129.6,314],[126,328],[122,334]],2,PAVE,()=>.032);
    for(const [z,x0,x1] of [[269.6,106.4,127.6],[304.6,107,129.6]]){k.box((x0+x1)/2,.03,z,x1-x0,.1,2,'#a98a64'); for(let x=x0+.5;x<x1;x+=1.1) k.box(x,.13,z,.06,.012,2,'#8d7050'); for(const q of [-.95,.95]) rail(k,[[x0+1,z+q],[x1-1,z+q]],.95)}   // 木棧橋
    for(const [x,z] of [[114.6,281.4],[116,281.8],[117.4,281.5]]) k.put(G.cyl,x,-.42,z,.9,.8,.9,'#b0a898'); for(let i=0;i<18;i++){const [x,z]=CREEK[i*4%84]; (i%3?bush:rock)(k,x+R(-.4,.4),z+R(-.4,.4),i%3?R(.45,.75):.5,-.1)}
    const P=[]; for(let i=0;i<400&&P.length<30;i++){const x=R(107,134.5), z=R(240,338), wide=inset(CREEK,-1.4); if(!inside(wide,x,z)&&Math.abs(x-129.6)>1.7&&Math.abs(x-106.6)>1.6&&Math.abs(z-269.6)>1.8&&Math.abs(z-304.6)>1.8&&!(z>326&&z<337)&&P.every(p=>Math.hypot(p[0]-x,p[1]-z)>5)){P.push([x,z]); tree(k,x,z,R(.85,1.15))}}
    for(const [x,z,q] of [[108.3,256,PI/2],[108.4,296,PI/2],[128,284,-PI/2],[119,335.9,PI]]) bench(k,x,z,q); for(const [x,z] of [[105.2,250],[105.4,284],[105.6,314],[131.6,262],[132,300],[128,331]]) lamp(k,x,z,.95);
    for(const [x,z,s,y,p] of [[116,268.8,1,.13,'photo'],[118,270.4,1,.13,''],[122,304.6,1,.13,'phone'],[106.6,272,1,.03,''],[107.2,300,1,.03,'bag'],[130,280,1,.03,'phone'],[114.6,309,.62,-.7,'hold'],[115.8,308,.6,-.7,''],[113,306.8,1,-.3,'fold'],[121,256,.62,-.7,'']]) person(k,x,z,s,y,undefined,p);
  }),inset(CREEK,1.7),-.42);

  // ---- 海堤步道：街道外側和海之間 ----
  part(20,34,34,68,47,k=>{slab(k,20,34,34,68,C.lawn); k.box(33.8,-.2,51,.4,.26,34,C.kerb); way(k,28.6,33.6,34,68,PAVE); way(k,20.6,23.6,35,68,'#a98a64'); for(let z=35.6;z<68;z+=1.2) k.box(22.1,.07,z,3,.012,.06,'#8d7050'); rail(k,[[33.4,34.4],[20.5,34.4],[20.5,67.6]]); way(k,23.6,28.6,47,49.4,PAVE);
    for(const z of [38,43.4,53,58.6,64.4]) palm(k,26,z,R(.85,1)); for(let i=0;i<7;i++) bush(k,R(24.6,27.8),pick([R(36,45),R(51,66)]),R(.55,.8)); for(const z of [40.6,55.8]) bench(k,24.4,z,-PI/2); for(const z of [37,51,65]) lamp(k,28.4,z,.95); for(const [x,z,p] of [[22,44,'photo'],[31,56,''],[30.4,41,'bag'],[22.2,60,'fold']]) person(k,x,z,1,.07,undefined,p)});
  part(102,306,340,354,48,k=>{slab(k,102,306,340,354,C.lawn); k.box(221,-.2,340.2,170,.26,.4,C.kerb); way(k,136,306,340.4,344.6,PAVE); ribbon(k,[[104,340],[112,344],[124,345],[136,342.6]],2.4,PAVE,()=>.04); way(k,102.6,306,350,353.4,'#a98a64'); for(let x=103.4;x<306;x+=1.4) k.box(x,.07,351.7,.06,.012,3.4,'#8d7050'); rail(k,[[102.5,340.6],[102.5,353.6],[306,353.6]]);
    for(const x of [150,184,218,252,286]) way(k,x-1.2,x+1.2,344.6,350,PAVE); for(let x=108;x<304;x+=8.6) if([150,184,218,252,286].every(q=>Math.abs(q-x)>3)) palm(k,x,347.4+R(-.5,.5),R(.72,.92)); for(let i=0;i<34;i++){const x=R(106,303); if([150,184,218,252,286].every(q=>Math.abs(q-x)>2.4)) bush(k,x,R(346,349),R(.5,.75))}
    for(const x of [147,181,215,249,283]) bench(k,x,349.2,PI); for(let x=142;x<304;x+=20) lamp(k,x,345.2,.95); for(const [x,z,p] of [[154,351.4,'photo'],[171,342.6,''],[190,351.8,'fold'],[207,343,'bag'],[226,351.2,'phone'],[244,342.4,''],[262,351.6,'photo'],[290,343,'phone'],[126,352,'fold']]) person(k,x,z,1,.07,undefined,p)});

  // ---- 街道東端：圓環。車子繞一圈往回開，公車從調度站出來；外圈是看海的平台 ----
  const [RX,RZ]=[324,337], arc=(r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n; return [RX+Math.cos(t)*r,RZ+Math.sin(t)*r]}), wheelhouse=part(306,344,302,356,49,k=>{
    const D=PI/180, L=[[306,334],[310,333.6],...arc(11,-139*D,139*D,36).map(p=>p),[310,340.2],[306,340]], lane=[[311.6,318],[320.4,318],[320.4,324.4],[317,327.6]];
    k.box(325,-T,329,38,T-KERB-.03,54,BODY); land.push([306,344,302,356]); const isle=ring(arc(4.2,0,2*PI,20).slice(0,-1),30);
    // 人行道：外框挖掉車道
    const outer=[[306,302.02],[344,302.02],[344,356],[306,356],[306,340],[310,340.2],...arc(11,139*D,-104*D,30),[320.4,325.2],[320.4,318],[311.6,318],[311.6,329],[310,333.6],[306,334]]; k.area(outer,-KERB-.03,PAVE,KERB+.07,C.kerb); k.area(isle,-KERB,C.lawn,KERB+.12,C.kerb);
    k.at(RX,.12,RZ,0,1,()=>{tree(k,0,0,1.25,0,true); for(let i=0;i<11;i++){const a=i/11*PI*2; blob(k,Math.cos(a)*3.1,.18,Math.sin(a)*3.1,R(.34,.5),pick(['#c9868f','#e3b04b','#8fa066','#d8d3c6']),.7)}});
    for(let i=0;i<20;i++){const a=i/20*PI*2; k.box(RX+Math.cos(a)*10.4,-KERB,RZ+Math.sin(a)*10.4,.5,.012,.14,C.mark)} for(let i=0;i<6;i++) k.box(307.4,-KERB,334.7+i*.98,2.2,.014,.5,C.mark);
    for(let i=0;i<6;i++) k.box(312.6+i*1.36,-KERB,322.6,.6,.014,2.6,C.mark);
    k.area([[322,303],[343,303],[343,322],[334,326.4],[322,322.6]],.05,C.lawn); k.area([[307,303],[311,303],[311,326],[307,328]],.05,C.lawn);
    // 公車調度站
    k.box(311.7,0,311,.4,4.6,14,'#d9d2c2'); k.box(320.3,0,311,.4,4.6,14,'#d9d2c2'); k.box(316,0,304,9,4.6,.4,'#d9d2c2'); k.box(316,4.4,311,9.6,.5,14.8,'#7f8a86'); k.box(316,4.9,318.2,9.6,.5,.3,'#c98a3f'); k.box(316,3.9,318,8.4,.5,.2,'#5f8f7a',{glow:.5}); k.box(316,.02-KERB,311,8.4,.02,14,'#4a4947'); for(const z of [307,312]) k.lamp(316,4.1,z,'#fff0d0',9,8); for(let i=0;i<3;i++) k.box(320.55,1.2,306.4+i*4,.06,1.5,2.4,C.glass);
    // 看海的平台
    way(k,337.4,343.4,322,355.4,'#a98a64'); way(k,307,337.4,350,355.4,'#a98a64'); for(let z=322.8;z<355;z+=1.3) k.box(340.4,.07,z,6,.012,.06,'#8d7050'); for(let x=308;x<337;x+=1.3) k.box(x,.07,352.7,.06,.012,5.4,'#8d7050'); rail(k,[[306.4,355.7],[343.7,355.7],[343.7,302.4],[322,302.4]]);
    for(const [x,z,s] of [[326,306,1.1],[333,309,1],[340,306.6,1.05],[327.4,314.4,.95],[336.6,316.4,1.1],[309,306,.9],[309,322.4,.9]]) tree(k,x,z,s); for(const [x,z] of [[310.4,347.6],[318,350.6-1.6],[331,349],[336.4,342.6],[336.4,330.6]]) palm(k,x,z,.9); for(let i=0;i<9;i++) bush(k,R(323,342),R(304,320),R(.6,.9));
    for(const [x,z,q] of [[314,351,0],[326,351,0],[338.4,334,PI/2],[338.4,344,PI/2],[331,321,0]]) bench(k,x,z,q); for(const [x,z] of [[309.4,344.8],[323,349.6],[336.4,336.6],[330,323.6],[310.2,330.4]]) lamp(k,x,z,.95);
    k.at(334.6,.05,350.4,.5,1,()=>{k.box(0,.5,0,3.4,1.9,1.7,'#e8e3d8'); k.box(1.95,.5,0,.7,1.1,1.6,'#4f7f86'); k.box(-.2,1.3,.87,2,.8,.05,'#4a4640',{glow:.4}); k.box(-.2,2.15,1.3,2.4,.07,1,'#c8412f',{rx:.2}); for(const a of [-1.1,1.4]) for(const q of [-.75,.75]) k.put(G.cyl,a,.36,q,.72,.2,.72,'#2f2e2d',{rx:PI/2}); k.lamp(-.2,2,1.4,'#ffd9a0',5,5)});   // 行動咖啡車
    for(const [x,z] of [[342.6,328],[342.6,340]]){k.cyl(x,.06,z,.06,1.1,C.dark); k.put(G.cyl,x+.1,1.3,z,.26,.6,.26,'#4f7f86',{rz:PI/2-.12})}   // 望遠鏡
    for(const [x,z,p] of [[341.6,328.4,'hold'],[341,337,'photo'],[340,348,'fold'],[333.6,352.6,'phone'],[332.4,352.2,''],[320,353.4,'photo'],[312,346,'bag'],[329,319,'phone']]) person(k,x,z,1,.07,undefined,p);
  }); road(wheelhouse,[[306,334],[310,333.6],...arc(11,-139*PI/180,139*PI/180,40),[310,340.2],[306,340]],[[311.6,304.2],[320.4,304.2],[320.4,330],[311.6,334]]);
  // 車和人在圓環怎麼走，給 life.js 接在車道後面：從去程的盡頭，繞到回程的盡頭（世界座標）
  const D2=PI/180, back=(zi,zo,r)=>curve([[306,zi],[310.4,zi+.7],[314.4,RZ+r*.78],...arc(r,112*D2,-112*D2,16),[314.6,RZ-r*.74],[310.6,zo-.9],[306,zo]],false,90), depot=back(338.1,335.95,7.2), outw=P=>P.map(([x,z])=>[ox+x,oz+z]);
  life.turn={car:outw(depot),moto:outw(back(339.38,334.68,8.9)),bus:outw(curve([[316,308],[316,314],[316,321],[314.9,328],[311.6,333.2],[309,334.9],[306,335.95]],false,60)),walk:outw(curve([[306,332.8],[310,331.6],[313,325],[321.6,323.2],[331,324],[338,330],[340,338],[338.4,347],[339.6,347.4],[341.2,338],[339,329],[331.6,322.8],[321.4,321.8],[310.4,323.4],[309,330.6],[306,332.2]],false,140))};

  // ---- 街道北端（康樂街）：迴車廣場，再過去是下到沙灘的木平台 ----
  const north=part(34,72,-66,-34,50,k=>{const c=[50,-47], ringN=(r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*PI/180; return [c[0]+Math.cos(t)*r,c[1]+Math.sin(t)*r]});
    k.box(53,-T,-47,38,T-KERB-.03,26,BODY); land.push([34,72,-60,-34]); k.area([[34,-34],[34,-60],[72,-60],[72,-34],[54.4,-34],[54,-38.4],...ringN(9.2,68,-248,30).filter((_,i,a)=>i>0&&i<a.length-1),[48,-38.4],[48.3,-34]],-KERB-.03,PAVE,KERB+.07,C.kerb); const isle=ringN(2.6,0,342,19); k.area(isle,-KERB,C.lawn,KERB+.1,C.kerb); tree(k,...c,1.05,.1);
    k.area([[35,-35],[45.6,-35],[45,-38.6],[39.6,-42],[38.6,-52],[35,-52]],.05,C.lawn); k.area([[57,-35],[71,-35],[71,-52],[61.4,-52],[60.6,-42]],.05,C.lawn);
    way(k,35,71,-59.6,-55.8,'#a98a64'); for(let x=35.6;x<71;x+=1.3) k.box(x,.07,-57.7,.06,.012,3.8,'#8d7050'); rail(k,[[34.3,-52],[34.3,-59.7],[44,-59.7]]); rail(k,[[54,-59.7],[71.7,-59.7],[71.7,-35]]); steps(k,49,-60,9.6);
    for(const [x,z,s] of [[37,-38,1],[41.6,-37,.9],[36.6,-46,1.05],[60,-37,1],[66,-39,1.1],[69.4,-46,.95],[64,-47.4,1]]) tree(k,x,z,s); for(const [x,z] of [[37,-54.6],[42.4,-55],[58,-54.8],[66,-54.6]]) palm(k,x,z,.85); for(let i=0;i<8;i++) bush(k,pick([R(35.6,42),R(60,70)]),R(-50,-36),R(.6,.9)); for(const [x,z] of [[41,-52.6],[60.6,-53],[46.6,-36.4]]) lamp(k,x,z,.95); for(const [x,z] of [[45,-55.2],[62,-55.2]]) bench(k,x,z,PI);
    for(const [x,z,p] of [[47,-57.6,'photo'],[56,-57,'fold'],[63.6,-57.8,'phone'],[57.6,-41,'bag']]) person(k,x,z,1,.07,undefined,p); for(let i=0;i<4;i++) k.cyl(43+i*1.6,.05,-55.6,.09,.7,C.dark)});
  road(north,[[48.3,-34],[48,-38.4],...Array.from({length:31},(_,i)=>{const t=(-248+(68+248)*i/30)*PI/180; return [50+Math.cos(t)*9.2,-47+Math.sin(t)*9.2]}),[54,-38.4],[54.4,-34]]);

  // ---- 背後的草坡和防風林 ----
  const hill=(x,z)=>.04+5.2*Math.max(0,1-Math.hypot((x-134)/36,(z+5)/27))**1.4+3*Math.max(0,1-Math.hypot((x-88)/19,(z-14)/16))**1.4+3.2*Math.max(0,1-Math.hypot((x-226)/40,(z-47)/18))**1.3;
  const edge=(x0,x1,z0,z1)=>(x,z)=>{const e=Math.min(x-x0,x1-x,z-z0,z1-z); return .02+(hill(x,z)-.02)*ease(e,0,7)};
  const wood=(k,x0,x1,z0,z1,h,n,far,ok=()=>true)=>{relief(k,x0,x1,z0,z1,3.4,h,(x,z)=>h(x,z)>1.6?C.lawn2:(Math.sin(x*.13+2)+Math.cos(z*.11+x*.05))>.5?C.lawn2:C.lawn); const P=[]; for(let i=0;i<n*8&&P.length<n;i++){const x=R(x0+2,x1-2), z=R(z0+2,z1-2); if(ok(x,z)&&P.every(p=>Math.hypot(p[0]-x,p[1]-z)>4.6)){P.push([x,z]); (far(x,z)?pine:tree)(k,x,z,R(.9,1.25),h(x,z)-.1)}} for(let i=0;i<n/3;i++){const x=R(x0+2,x1-2), z=R(z0+2,z1-2); if(ok(x,z)) (i%4?bush:rock)(k,x,z,i%4?1.1:.6,h(x,z)-.05)}};
  part(68,204,-34,34,36,k=>{slab(k,68,204,0,34); slab(k,102,170,-34,0); const h=(x,z)=>{const e=z>0?Math.min(x-68,204-x,34-z,x>102&&x<170?99:z):Math.min(x-102,170-x,z+34); return .02+(hill(x,z)-.02)*ease(e,0,8)}; const trail=[[161.4,34],[159,27],[151,19],[143,9],[134,-1.6],[124,-10],[116,-20],[112,-34]], T2=curve(trail,false,60), off=(x,z)=>T2.every(p=>Math.hypot(p[0]-x,p[1]-z)>2.6); wood(k,68,204,0,34,h,26,(x,z)=>z<12&&(x<104||x>168),off); wood(k,102,170,-34,0,h,17,(x,z)=>z<-16,off); const flat=(x,z)=>{const at=(x0,x1,z0,z1)=>{const dx=(x1-x0)/Math.round((x1-x0)/3.4), dz=(z1-z0)/Math.round((z1-z0)/3.4), i=Math.floor((x-x0)/dx), j=Math.floor((z-z0)/dz), u=(x-x0)/dx-i, v=(z-z0)/dz-j, H=(a,b)=>h(x0+(i+a)*dx,z0+(j+b)*dz), A=H(0,0), D=H(1,1); return v>u?A+(H(0,1)-A)*(v-u)+(D-A)*u:A+(H(1,0)-A)*(u-v)+(D-A)*v}; return (z>=0?at(68,204,0,34):at(102,170,-34,0))+.07}; steps(k,112,-34,3.2); ribbon(k,trail,2,'#c4b795',(x,z)=>flat(x,Math.min(33.99,z))); bench(k,131,-1.4,-.5,1,h(131,-1.4)); bench(k,136,.2,-.2,1,h(136,.2))},20);
  part(170,306,34,238,37,k=>{slab(k,170,272,34,68); slab(k,272,306,68,238); wood(k,170,272,34,68,edge(170,272,34,68),20,(x,z)=>z<46); wood(k,272,306,68,238,()=>.02,30,x=>x>290)},20);

  // ---- 停在碼頭的船：漁船和膠筏，跟著浪晃 ----
  const HULL=[[-4.2,.95,1.15],[-3.2,1.2,1.05],[0,1.3,1],[2,1.12,1.12],[3.4,.68,1.42],[4.6,.06,1.8]], ship=c=>make(k=>{                                    // [離中心, 半寬, 舷高]
    HULL.slice(1).forEach(([x,w,h],i)=>{const [p,a,g]=HULL[i]; for(const q of [-1,1]){tri(k,[[p,-.5,q*a*.6],[x,-.5,q*w*.6],[x,.35,q*w*.94],[p,.35,q*a*.94]],c); tri(k,[[p,.35,q*a*.94],[x,.35,q*w*.94],[x,h,q*w],[p,g,q*a]],'#f3f0e7'); k.beam([p,g,q*a],[x,h,q*w],.12,c)} tri(k,[[p,.62,-a],[x,.62,-w],[x,.62,w],[p,.62,a]],'#c9b394')}); tri(k,[[-4.2,-.5,-.57],[-4.2,1.15,-.95],[-4.2,1.15,.95],[-4.2,-.5,.57]],'#f3f0e7');
    k.box(-1.5,.6,0,2.3,1.9,1.6,'#f3f0e7'); k.box(-1.5,1.55,0,2.36,.6,1.66,C.glass); k.box(-1.6,2.5,0,2.9,.14,2,c); k.cyl(-1.9,2.6,0,.05,2.2,'#d8d3c6'); k.beam([-1.9,4.4,0],[4.2,1.9,0],.03,'#4c4a48'); k.beam([-1.9,4.4,0],[-4.1,1.2,0],.03,'#4c4a48'); k.box(1.4,.6,0,1.2,.5,1,'#4f7f86'); k.box(-1.9,4.75,0,.16,.16,.16,'#fff1c9',{glow:1}); k.halo(-1.9,4.83,0,'#ffe2ae',1.5); for(let i=0;i<4;i++) for(const q of [-1,1]) k.put(G.ico,-3+i*1.7,.55,q*(1.32-(i===3?.22:0)),.2,.26,.1,'#3d3b39')},41+c.length);
  const raft=make(k=>{for(let i=0;i<8;i++) k.put(G.cyl,0,.12,(i-3.5)*.3,.28,7,.28,'#4d8ab5',{rz:PI/2}); for(const q of [-1,1]) k.put(G.cyl,3.7,.3,q*.62,.28,1,.28,'#4d8ab5',{rz:PI/2-.5}); for(const x of [-2.6,0,2.6]) k.box(x,.26,0,.16,.1,2.4,'#a98a64'); k.box(-.4,.3,0,3,.06,1.8,'#c9b394'); for(const x of [-1.9,.5]) for(const q of [-.8,.8]) k.cyl(x,.3,q,.04,1.8,'#949b9a'); k.box(-.7,2.1,0,2.8,.08,2,'#5f8fb0'); k.box(-3.1,.3,0,.5,.8,.4,'#3d3b39'); k.box(1.6,.3,.3,.7,.4,.5,'#b8483c')},43);
  const fleet=[], red=ship('#a5443a'), blue=ship('#2f6f94'); [[red,84,153.2,0],[blue,95,146.6,PI],[raft,80.6,146.9,0],[blue,85,169,PI],[red,95.6,175.4,0],[raft,82,175.2,PI],[red,84,197.2,0],[blue,95,190.8,PI],[raft,60,186,.5]].forEach(([o,x,z,r],i)=>{const m=o.clone(); m.material=life.dress(m.material,dock.userData.T); m.position.set(ox+x-dock.position.x,SEA,oz+z-dock.position.z); m.rotation.y=r; m.rotation.order='YXZ'; dock.add(m); fleet.push([m,i*1.7])});

  // ---- 燈塔的光束 ----
  const beam=new THREE.Group(), ray=new THREE.CylinderGeometry(.5,6.5,90,20,1,true); ray.rotateZ(PI/2); ray.translate(45,0,0); {const p=ray.attributes.position, c=[]; for(let i=0;i<p.count;i++){const a=(1-p.getX(i)/90)**2*.13; c.push(a,a*.93,a*.72)} ray.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
  const glow=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,opacity:0}); glow.onBeforeCompile=s=>{s.vertexShader='varying float vF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vF=abs(normalize(normalMatrix*normal).z);'); s.fragmentShader='varying float vF;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vF*vF*vF;')};   // 光錐邊緣要化開
  for(const r of [0,PI]){const m=new THREE.Mesh(ray,glow); m.rotation.y=r; m.renderOrder=4; beam.add(m)} beam.position.set(ox+TOWER[0]-dock.position.x,LENS,oz+TOWER[1]-dock.position.z); dock.add(beam);

  // ---- 海：一張平面。離陸地多遠先算成一張圖（R 街區、G 拆開的街區、B 加上海岸、A 海岸線的起伏），畫面上每點只查一次 ----
  const N=384, S=560, half=THREE.DataUtils.toHalfFloat, data=new Uint16Array(N*N*4), dune=new Float32Array(N*N); {
    const rects=gap=>layout(gap).flatMap(o=>{const w=o.w, q=(p,x0,x1,z0,z1)=>{const c=Math.cos(p.h), s=Math.sin(p.h), P=[[x0,z0],[x1,z1]].map(([a,b])=>[p.x+c*a-s*b,p.z+s*a+c*b]); return [...[0,1].flatMap(i=>[(P[0][i]+P[1][i])/2]),...[0,1].map(i=>Math.abs(P[0][i]-P[1][i])/2)]}; return [...(w.id==='cube'?[]:[q(o,-W*w.n/2,W*w.n/2,W/2-W*w.d,W/2)]),...(o.c?[w.turn>0?q(o.c,0,W,-W,0):q(o.c,0,W*w.a,0,W)]:[])]});
    const A=rects(0), B=rects(GAP_OPEN), D=[...A,...land.map(([a,b,c,d])=>[ox+(a+b)/2,oz+(c+d)/2,(b-a)/2,(d-c)/2])], far=(Q,x,z)=>{let d=1e4; for(const [cx,cz,hx,hz] of Q){const a=Math.abs(x-cx)-hx, b=Math.abs(z-cz)-hz, e=Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0), h=Math.min(1,Math.max(0,.5+.5*(e-d)/14)); d=e+(d-e)*h-14*h*(1-h)} return d};
    const v=(x,z)=>{const h=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453; return s-Math.floor(s)}, i=Math.floor(x), j=Math.floor(z), f=x-i, g=z-j, u=f*f*(3-2*f), w=g*g*(3-2*g); return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-w)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*w};
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){const x=((i+.5)/N-.5)*2*S, z=((j+.5)/N-.5)*2*S, n=(j*N+i)*4; const e=far(D,x,z)+14*(1-ease(Math.max(66-x+ox,x-ox-103,z-oz-206),0,12))*ease(z-oz,134,136), q=v(x*.03,z*.03)*15+v(x*.09+7,z*.09)*5-10; data[n]=half(far(A,x,z)); data[n+1]=half(far(B,x,z)); data[n+2]=half(e); data[n+3]=half(q); dune[n/4]=e<.3?9:e-q-4}}
  const field=new THREE.DataTexture(data,N,N,THREE.RGBAFormat,THREE.HalfFloatType); field.minFilter=field.magFilter=THREE.LinearFilter; field.needsUpdate=true;
  const U={uField:{value:field},uMix:{value:new THREE.Vector3(1,0,1)},uCube:{value:new THREE.Vector2()}};   // uMix：海岸在不在、拆開多少、海在不在
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(6*S,6*S)), TS=life.tile(sea,new THREE.Box3()); sea.rotation.x=-PI/2; sea.position.y=SEA; sea.receiveShadow=true; sea.renderOrder=-500; scene.add(sea);
  sea.material=life.dress(new THREE.MeshStandardMaterial({roughness:.95,transparent:true,depthWrite:false}),TS); {const base=sea.material.onBeforeCompile; sea.material.onBeforeCompile=s=>{base(s); Object.assign(s.uniforms,U); s.fragmentShader='uniform sampler2D uField; uniform vec3 uMix,uGlW,uGlC; uniform vec2 uCube; uniform vec4 uHor,uGl,uTint; vec3 shine;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  { vec4 f=texture2D(uField,vW.xz/${(2*S).toFixed(1)}+.5); float d=mix(mix(f.r,f.g,uMix.y),f.b,uMix.x), s=d-f.a-4.+.9*sin(uTime*.55+f.a*.8);
    vec3 c=mix(vec3(.8,.7,.52),vec3(.66,.58,.44),smoothstep(-2.5,0.,s)); c=mix(c,vec3(.44,.69,.67),smoothstep(0.,.8,s)); c=mix(c,vec3(.3,.55,.58),smoothstep(5.,24.,s)); c=mix(c,vec3(.22,.43,.49),smoothstep(24.,80.,s));
    float r=vn(vW.xz*.22+3.)*2.2, foam=smoothstep(.5,0.,abs(s-1.2-r*.4))+.5*smoothstep(.45,0.,abs(s-6.-r+sin(uTime*.35)*1.6))*step(.42,vn(vW.xz*.11));
    foam+=.1*smoothstep(.74,.84,vn(vec2(vW.x*.1+vW.z*.05+uTime*.05,vW.z*.32-vW.x*.12-uTime*.12)))*smoothstep(12.,30.,s);
    vec2 q=abs(vW.xz-uCube)-17.; float e=length(max(q,0.))+max(0.,vW.x-uCube.x-17.)*.8;   // 孤城是另一個世界，海到它旁邊就淡掉
    diffuseColor=vec4(mix(c,vec3(.93),clamp(foam,0.,.85)),mix(1.-smoothstep(70.,230.,d),1.,uHor.w*.85)*smoothstep(4.,58.,e)*uMix.z*(1.-uHor.w*smoothstep(uHor.z-7.,uHor.z,dot(vW.xz,uHor.xy))));
    // 日月的倒影是一條往眼前散開的碎光；黃昏時海面映著天色，越靠近海平線越亮
    vec2 g=vW.xz-uGl.xy; float b=dot(g,uGl.zw), a=dot(g,vec2(-uGl.w,uGl.z)), w=uGlW.x+uGlW.y*max(b,0.), wet=smoothstep(0.,.8,s), rip=vn(vec2(a*.16+uTime*.1,b*.55-uTime*.35))*.65+vn(vec2(a*.45-uTime*.2,b*1.3+uTime*.3))*.35;
    diffuseColor.rgb*=1.-.3*uTint.a*wet; shine=wet*(uGlC*exp(-a*a/(w*w))*smoothstep(0.,3.,b)*exp(-b/uGlW.z)*(.12+1.3*smoothstep(.5,.72,rip))+uTint.rgb*vec3(.86,.96,1.12)*uTint.a*(.045+.5*exp(-max(0.,uHor.z-dot(vW.xz,uHor.xy))/75.))); }`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=shine;')}; sea.material.customProgramCacheKey=()=>'sea'}

  const clamp=v=>Math.min(N-1,Math.max(0,Math.floor((v/2/S+.5)*N)));   // sand：海面上畫成沙灘的地方，走得上去
  let clock=0; const corners=life.rim=land.flatMap(([a,b,c,d])=>[a,b].flatMap(x=>[c,d].map(z=>[ox+x,oz+z])));
  return {parts,ox,oz,land,water,TOWER,sea,corners,SEA,sand:(x,z)=>dune[clamp(z)*N+clamp(x)]<-1.4,wade:(x,z)=>pools.some(([L,a,b,c,d])=>x>a&&x<b&&z>c&&z<d&&inside(L,x,z)),
    // k＝其他方塊縮到多少（選了作品時是 0），gap＝拆開的距離
    place(L,gap,k){const on=Math.max(0,1-gap/GAP_OPEN*1.6)*k; life.rise=on; for(const g of parts){g.scale.setScalar(Math.max(on,.01)); g.visible=on>.02} U.uMix.value.set(on,gap/GAP_OPEN,ease(k,0,.9)); sea.visible=k>.02; U.uCube.value.set(L[0].x,L[0].z)},
    step(dt,zoom){clock+=dt; for(const [m,p] of fleet){m.position.y=SEA+Math.sin(clock*1.1+p)*.09; m.rotation.x=Math.sin(clock*.9+p)*.035; m.rotation.z=Math.sin(clock*.7+p*2)*.018} beam.rotation.y=-clock*.55; glow.opacity=(life.beam?.opacity??0)*Math.min(1,(8/zoom)**.7)}};
};
