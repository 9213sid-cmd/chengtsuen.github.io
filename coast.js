// 街區外圍的海和台南海岸：沙灘、公園、魚塭、漁港、燈塔、鹽田、防風林。街區本身不動，只補轉折空出來的位置
// 座標用「平面圖」：X 向右、Z 朝鏡頭，孤城的左後角是 (0,-34)，一格 34 公尺；街道外緣在 X=136 和 Z=68
window.COAST=(THREE,{W,T,scene,env,life,layout,GAP_OPEN})=>{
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
  part(68,136,102,136,32,k=>{
    k.dry=true; slab(k,68,136,102,136,EARTH); way(k,102.5,105.5,102,136);
    for(const [x0,x1] of [[70,101],[107,134]]) for(const [z0,z1] of [[104,118.4],[120.6,134]]){water.push([ox+x0,ox+x1,oz+z0,oz+z1]); k.area([[x0,z0],[x1,z0],[x1,z1],[x0,z1]],.02,pick(['#5f8f89','#6a9890','#587f7e'])); for(const [a,b,c,d] of [[x0,x1,z0,z0],[x0,x1,z1,z1],[x0,x0,z0,z1],[x1,x1,z0,z1]]) k.box((a+b)/2,0,(c+d)/2,b-a+.7,.26,d-c+.7,'#a99c80');
      const w=x1-x0; wheel(k,x0+w*.26,(z0+z1)/2-2.4,.3); wheel(k,x0+w*.7,(z0+z1)/2+2,-.5)}
    k.dry=false; k.at(74.4,0,119.5,0,1,()=>{k.box(0,0,0,4.4,2.5,1.9,'#d3d6cc'); k.gable(0,2.5,0,5,.7,2.5,TIN[1]); k.box(-.9,0,.97,.9,1.9,.06,'#6f7d7c'); k.box(1,1,.97,1.1,.9,.06,C.glass)}); for(const [x,z] of [[109,119.5],[120,119.5]]) bush(k,x,z,.7);
    for(const [x,z] of [[101.7,111],[101.7,128]]) lamp(k,x,z,.95); for(const [x,z,p] of [[104,114,'phone'],[79.6,119.5,'fold'],[115,119.5,'']]) person(k,x,z,1,.06,undefined,p);
  });

  // ---- 漁港：碼頭、倉庫、魚市、防波堤、安平燈塔（白色的方形鐵架，四周是椰子樹）、蚵架 ----
  const TOWER=[46,220], LENS=25.2, pier=(k,z)=>{k.box(89.5,-.42,z,25,.36,2.8,'#a98a64'); for(let i=0;i<11;i++) k.box(78.2+i*2.3,-.06,z,.08,.03,2.8,'#8d7050'); for(let i=0;i<6;i++) for(const q of [-1.2,1.2]) k.box(78.4+i*4.6,-4.4,z+q,.32,i%2?4.7:4.2,.32,'#80604a')};
  part(40,136,136,238,33,k=>{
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
  part(2,60,112,204,34,k=>{for(const [x,z,r] of [[18,122,.1],[34,130,.05],[12,140,.12],[30,148,.08],[46,156,.1],[20,164,.06],[36,174,.12],[14,184,.08],[31,194,.1]]) k.at(x,SEA-.1,z,r,1,()=>{for(let a=0;a<6;a++) for(const q of [-2.8,0,2.8]) k.box(a*2-5,0,q,.13,.75+(q?0:.1),.13,'#6e5743'); for(let b=0;b<6;b++) k.box(0,.68,-2.8+b*1.12,11,.1,.12,'#9a7f5e'); for(let a=0;a<11;a++) for(let b=0;b<5;b++) if((a*7+b*3)%5) k.box(a*1-5,.42,-2.25+b*1.12,.2,.28,.2,'#7f7a70')})},4);

  // ---- 鹽田：碎瓦鋪底的深色結晶池，鹽堆成一座座小尖 ----
  part(68,136,238,340,35,k=>{
    k.dry=true; slab(k,102,136,238,306,'#b7a78c'); slab(k,68,102,272,340,'#b7a78c'); way(k,102.5,105.5,238,306,'#c4b498');
    const pans=(x0,x1,z0,z1)=>{const n=Math.round((x1-x0)/7), m=Math.round((z1-z0)/7), u=(x1-x0)/n, v=(z1-z0)/m; for(let i=0;i<n;i++) for(let j=0;j<m;j++){const x=x0+u*(i+.5), z=z0+v*(j+.5); k.box(x,0,z,u-.7,.03,v-.7,pick(['#87796c','#7d7a77','#918071','#75797b','#8b8580'])); for(let q=0;q<7;q++) k.box(x+R(-.42,.42)*(u-1.5),.03,z+R(-.42,.42)*(v-1.5),R(.4,1.3),.012,R(.3,.9),pick(['#9c8a79','#a3aeb0','#6c625a','#93a1a4'])); if((i*2+j*3)%4<2) for(const a of (i+j)%3?[0]:[-1.3,1.3]) k.put(G.tip,x+a,.72,z+R(-.8,.8),2.1,1.4,2.1,'#f7f6f2',{rough:.05})}};
    pans(107,135,239,305); pans(69,101.4,273,339); k.box(119,0,272,34,.24,.5,'#a3957b');
    k.at(110,0,300.5,0,1,()=>{}); for(const [x,z] of [[101.6,254],[101.6,290]]) lamp(k,x+.2,z,.95); for(const [x,z,p] of [[113.6,257.6,'hold'],[127,279.6,'fold'],[83,300,'hold'],[104,266,'photo'],[104.6,268,'']]) person(k,x,z,1,.06,undefined,p);
    k.dry=false; slab(k,102,136,306,340,C.lawn); way(k,102.5,105.5,306,340); way(k,105.5,136,336.6,339.6); for(const [x,z] of [[112,312],[121,311],[130,314],[113,322],[124,323],[132,326],[118,331]]) tree(k,x,z,R(.95,1.2)); for(let i=0;i<5;i++) bush(k,R(109,133),R(309,333)); for(const [x,z] of [[106.6,318],[120,335.6]]) lamp(k,x,z,.95); bench(k,107,326,-PI/2);
  });

  // ---- 背後的草坡和防風林 ----
  const hill=(x,z)=>.04+5.2*Math.max(0,1-Math.hypot((x-134)/36,(z+5)/27))**1.4+3*Math.max(0,1-Math.hypot((x-88)/19,(z-14)/16))**1.4+3.2*Math.max(0,1-Math.hypot((x-226)/40,(z-47)/18))**1.3;
  const edge=(x0,x1,z0,z1)=>(x,z)=>{const e=Math.min(x-x0,x1-x,z-z0,z1-z); return .02+(hill(x,z)-.02)*ease(e,0,7)};
  const wood=(k,x0,x1,z0,z1,h,n,far)=>{relief(k,x0,x1,z0,z1,3.4,h,(x,z)=>h(x,z)>1.6?C.lawn2:(Math.sin(x*.13+2)+Math.cos(z*.11+x*.05))>.5?C.lawn2:C.lawn); const P=[]; for(let i=0;i<n*8&&P.length<n;i++){const x=R(x0+2,x1-2), z=R(z0+2,z1-2); if(P.every(p=>Math.hypot(p[0]-x,p[1]-z)>4.6)){P.push([x,z]); (far(x,z)?pine:tree)(k,x,z,R(.9,1.25),h(x,z)-.1)}} for(let i=0;i<n/3;i++){const x=R(x0+2,x1-2), z=R(z0+2,z1-2); (i%4?bush:rock)(k,x,z,i%4?1.1:.6,h(x,z)-.05)}};
  part(68,204,-34,34,36,k=>{slab(k,68,204,0,34); slab(k,102,170,-34,0); const h=(x,z)=>{const e=z>0?Math.min(x-68,204-x,34-z,x>102&&x<170?99:z):Math.min(x-102,170-x,z+34); return .02+(hill(x,z)-.02)*ease(e,0,8)}; wood(k,68,204,0,34,h,26,(x,z)=>z<12&&(x<104||x>168)); wood(k,102,170,-34,0,h,17,(x,z)=>z<-16); bench(k,131,-1.4,-.5,1,h(131,-1.4)); bench(k,136,.2,-.2,1,h(136,.2))},20);
  part(170,306,34,238,37,k=>{slab(k,170,272,34,68); slab(k,272,306,68,238); wood(k,170,272,34,68,edge(170,272,34,68),20,(x,z)=>z<46); wood(k,272,306,68,238,()=>.02,30,x=>x>290)},20);

  // ---- 停在碼頭的船：漁船和膠筏，跟著浪晃 ----
  const HULL=[[-4.2,.95,1.15],[-3.2,1.2,1.05],[0,1.3,1],[2,1.12,1.12],[3.4,.68,1.42],[4.6,.06,1.8]], ship=c=>make(k=>{                                    // [離中心, 半寬, 舷高]
    HULL.slice(1).forEach(([x,w,h],i)=>{const [p,a,g]=HULL[i]; for(const q of [-1,1]){tri(k,[[p,-.5,q*a*.6],[x,-.5,q*w*.6],[x,.35,q*w*.94],[p,.35,q*a*.94]],c); tri(k,[[p,.35,q*a*.94],[x,.35,q*w*.94],[x,h,q*w],[p,g,q*a]],'#f3f0e7'); k.beam([p,g,q*a],[x,h,q*w],.12,c)} tri(k,[[p,.62,-a],[x,.62,-w],[x,.62,w],[p,.62,a]],'#c9b394')}); tri(k,[[-4.2,-.5,-.57],[-4.2,1.15,-.95],[-4.2,1.15,.95],[-4.2,-.5,.57]],'#f3f0e7');
    k.box(-1.5,.6,0,2.3,1.9,1.6,'#f3f0e7'); k.box(-1.5,1.55,0,2.36,.6,1.66,C.glass); k.box(-1.6,2.5,0,2.9,.14,2,c); k.cyl(-1.9,2.6,0,.05,2.2,'#d8d3c6'); k.beam([-1.9,4.4,0],[4.2,1.9,0],.03,'#4c4a48'); k.beam([-1.9,4.4,0],[-4.1,1.2,0],.03,'#4c4a48'); k.box(1.4,.6,0,1.2,.5,1,'#4f7f86'); k.box(-1.9,4.75,0,.16,.16,.16,'#fff1c9',{glow:1}); k.halo(-1.9,4.83,0,'#ffe2ae',1.5); for(let i=0;i<4;i++) for(const q of [-1,1]) k.put(G.ico,-3+i*1.7,.55,q*(1.32-(i===3?.22:0)),.2,.26,.1,'#3d3b39')},41+c.length);
  const raft=make(k=>{for(let i=0;i<8;i++) k.put(G.cyl,0,.12,(i-3.5)*.3,.28,7,.28,'#4d8ab5',{rz:PI/2}); for(const q of [-1,1]) k.put(G.cyl,3.7,.3,q*.62,.28,1,.28,'#4d8ab5',{rz:PI/2-.5}); for(const x of [-2.6,0,2.6]) k.box(x,.26,0,.16,.1,2.4,'#a98a64'); k.box(-.4,.3,0,3,.06,1.8,'#c9b394'); for(const x of [-1.9,.5]) for(const q of [-.8,.8]) k.cyl(x,.3,q,.04,1.8,'#949b9a'); k.box(-.7,2.1,0,2.8,.08,2,'#5f8fb0'); k.box(-3.1,.3,0,.5,.8,.4,'#3d3b39'); k.box(1.6,.3,.3,.7,.4,.5,'#b8483c')},43);
  const fleet=[], dock=parts[2], red=ship('#a5443a'), blue=ship('#2f6f94'); [[red,84,153.2,0],[blue,95,146.6,PI],[raft,80.6,146.9,0],[blue,85,169,PI],[red,95.6,175.4,0],[raft,82,175.2,PI],[red,84,197.2,0],[blue,95,190.8,PI],[raft,60,186,.5]].forEach(([o,x,z,r],i)=>{const m=o.clone(); m.material=life.dress(m.material,dock.userData.T); m.position.set(ox+x-dock.position.x,SEA,oz+z-dock.position.z); m.rotation.y=r; m.rotation.order='YXZ'; dock.add(m); fleet.push([m,i*1.7])});

  // ---- 燈塔的光束 ----
  const beam=new THREE.Group(), ray=new THREE.CylinderGeometry(.5,6.5,90,20,1,true); ray.rotateZ(PI/2); ray.translate(45,0,0); {const p=ray.attributes.position, c=[]; for(let i=0;i<p.count;i++){const a=(1-p.getX(i)/90)**2*.13; c.push(a,a*.93,a*.72)} ray.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
  const glow=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,opacity:0}); glow.onBeforeCompile=s=>{s.vertexShader='varying float vF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vF=abs(normalize(normalMatrix*normal).z);'); s.fragmentShader='varying float vF;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vF*vF*vF;')};   // 光錐邊緣要化開
  for(const r of [0,PI]){const m=new THREE.Mesh(ray,glow); m.rotation.y=r; m.renderOrder=4; beam.add(m)} beam.position.set(ox+TOWER[0]-dock.position.x,LENS,oz+TOWER[1]-dock.position.z); dock.add(beam);

  // ---- 海：一張平面。離陸地多遠先算成一張圖（R 街區、G 拆開的街區、B 加上海岸、A 海岸線的起伏），畫面上每點只查一次 ----
  const N=384, S=560, half=THREE.DataUtils.toHalfFloat, data=new Uint16Array(N*N*4); {
    const rects=gap=>layout(gap).flatMap(o=>{const w=o.w, q=(p,x0,x1,z0,z1)=>{const c=Math.cos(p.h), s=Math.sin(p.h), P=[[x0,z0],[x1,z1]].map(([a,b])=>[p.x+c*a-s*b,p.z+s*a+c*b]); return [...[0,1].flatMap(i=>[(P[0][i]+P[1][i])/2]),...[0,1].map(i=>Math.abs(P[0][i]-P[1][i])/2)]}; return [...(w.id==='cube'?[]:[q(o,-W*w.n/2,W*w.n/2,W/2-W*w.d,W/2)]),...(o.c?[w.turn>0?q(o.c,0,W,-W,0):q(o.c,0,W*w.a,0,W)]:[])]});
    const A=rects(0), B=rects(GAP_OPEN), D=[...A,...land.map(([a,b,c,d])=>[ox+(a+b)/2,oz+(c+d)/2,(b-a)/2,(d-c)/2])], far=(Q,x,z)=>{let d=1e4; for(const [cx,cz,hx,hz] of Q){const a=Math.abs(x-cx)-hx, b=Math.abs(z-cz)-hz, e=Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0), h=Math.min(1,Math.max(0,.5+.5*(e-d)/14)); d=e+(d-e)*h-14*h*(1-h)} return d};
    const v=(x,z)=>{const h=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453; return s-Math.floor(s)}, i=Math.floor(x), j=Math.floor(z), f=x-i, g=z-j, u=f*f*(3-2*f), w=g*g*(3-2*g); return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-w)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*w};
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){const x=((i+.5)/N-.5)*2*S, z=((j+.5)/N-.5)*2*S, n=(j*N+i)*4; data[n]=half(far(A,x,z)); data[n+1]=half(far(B,x,z)); data[n+2]=half(far(D,x,z)); data[n+3]=half(v(x*.03,z*.03)*15+v(x*.09+7,z*.09)*5-10)}}
  const field=new THREE.DataTexture(data,N,N,THREE.RGBAFormat,THREE.HalfFloatType); field.minFilter=field.magFilter=THREE.LinearFilter; field.needsUpdate=true;
  const U={uField:{value:field},uMix:{value:new THREE.Vector3(1,0,1)},uCube:{value:new THREE.Vector2()}};   // uMix：海岸在不在、拆開多少、海在不在
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(2*S,2*S)), TS=life.tile(sea,new THREE.Box3()); sea.rotation.x=-PI/2; sea.position.y=SEA; sea.receiveShadow=true; sea.renderOrder=-500; scene.add(sea);
  sea.material=life.dress(new THREE.MeshStandardMaterial({roughness:.95,transparent:true,depthWrite:false}),TS); {const base=sea.material.onBeforeCompile; sea.material.onBeforeCompile=s=>{base(s); Object.assign(s.uniforms,U); s.fragmentShader='uniform sampler2D uField; uniform vec3 uMix; uniform vec2 uCube;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  { vec4 f=texture2D(uField,vW.xz/${(2*S).toFixed(1)}+.5); float d=mix(mix(f.r,f.g,uMix.y),f.b,uMix.x), s=d-f.a-4.+.9*sin(uTime*.55+f.a*.8);
    vec3 c=mix(vec3(.8,.7,.52),vec3(.66,.58,.44),smoothstep(-2.5,0.,s)); c=mix(c,vec3(.44,.69,.67),smoothstep(0.,.8,s)); c=mix(c,vec3(.3,.55,.58),smoothstep(5.,24.,s)); c=mix(c,vec3(.22,.43,.49),smoothstep(24.,80.,s));
    float r=vn(vW.xz*.22+3.)*2.2, foam=smoothstep(.5,0.,abs(s-1.2-r*.4))+.5*smoothstep(.45,0.,abs(s-6.-r+sin(uTime*.35)*1.6))*step(.42,vn(vW.xz*.11));
    foam+=.1*smoothstep(.74,.84,vn(vec2(vW.x*.1+vW.z*.05+uTime*.05,vW.z*.32-vW.x*.12-uTime*.12)))*smoothstep(12.,30.,s);
    vec2 q=abs(vW.xz-uCube)-17.; float e=length(max(q,0.))+max(0.,vW.x-uCube.x-17.)*.8;   // 孤城是另一個世界，海到它旁邊就淡掉
    diffuseColor=vec4(mix(c,vec3(.93),clamp(foam,0.,.85)),(1.-smoothstep(70.,230.,d))*smoothstep(4.,58.,e)*uMix.z); }`)}; sea.material.customProgramCacheKey=()=>'sea'}

  let clock=0;
  return {parts,ox,oz,land,water,TOWER,sea,
    corners:land.flatMap(([a,b,c,d])=>[a,b].flatMap(x=>[c,d].map(z=>[ox+x,oz+z]))),
    // k＝其他方塊縮到多少（選了作品時是 0），gap＝拆開的距離
    place(L,gap,k){const on=Math.max(0,1-gap/GAP_OPEN*1.6)*k; life.rise=on; for(const g of parts){g.scale.setScalar(Math.max(on,.01)); g.visible=on>.02} U.uMix.value.set(on,gap/GAP_OPEN,ease(k,0,.9)); sea.visible=k>.02; U.uCube.value.set(L[0].x,L[0].z)},
    step(dt,zoom){clock+=dt; for(const [m,p] of fleet){m.position.y=SEA+Math.sin(clock*1.1+p)*.09; m.rotation.x=Math.sin(clock*.9+p)*.035; m.rotation.z=Math.sin(clock*.7+p*2)*.018} beam.rotation.y=-clock*.55; glow.opacity=(life.beam?.opacity??0)*Math.min(1,(8/zoom)**.7)}};
};
