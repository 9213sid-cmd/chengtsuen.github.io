// 平實營區外海的沙洲：國泰厝客松〈棟如森與商〉。像曼哈頓一樣隔一條水道，從長堤走橋過去；旁邊只留轉運站和公園一角，都簡化成量體，設計才最明顯
// 模型在 solids.js（tools/solids.py 從使用者的 全區.3dm 產生）。座標：B 是基地西南角在本島平面圖的位置，x 往北、z 往東，1 單位＝1 公尺
window.BAR=({THREE,env,life,part,parts,slab,ribbon,palm,pine,SEA,ox,oz,CROSS})=>{
  const {G,C,tree,bush,blob,person,lamp,bench,tri,R,pick}=env.kit, V=THREE.Vector3, PI=Math.PI, S=window.SOLIDS, D=S.green, B=[-18,405], X0=-14, X1=172, Z0=-13, Z1=152, EAST=122;   // EAST：東側公園的北端，再過去是沙灘；CROSS：橋在本島平面圖的 x
  const PAVE='#cdc7ba', WHITE='#f1f3f4', ROAD=C.asphalt, here=(k,fn)=>k.at(B[0],0,B[1],0,1,fn), at=(x,z)=>[B[0]+x,B[1]+z], zone=(x0,x1,z0,z1)=>[B[0]+x0,B[0]+x1,B[1]+z0,B[1]+z1], solid=(k,q,c,glow,dy=0)=>k.at(0,dy,0,0,1,()=>S.put(tri,k,q,c,glow));
  const flat=(k,x0,x1,z0,z1,c,y=.01)=>k.box((x0+x1)/2,y-.03,(z0+z1)/2,x1-x0,.03,z1-z0,c), dash=(k,x0,x1,z,c=C.mark)=>{for(let x=x0;x<x1;x+=7) k.box(x+1.5,.01,z,3,.012,.13,c)}, walk=(k,x0,x1,z0,z1)=>k.box((x0+x1)/2,0,(z0+z1)/2,x1-x0,.12,z1-z0,C.walk);
  const car=(k,x,z,r)=>k.at(x,.01,z,r,1,()=>{const c=pick(['#dcdcd8','#3f4448','#8f9698','#7d3a34','#4a6076','#c9c2b4']); k.box(0,.3,0,4.3,.55,1.76,c); k.put(G.box,-.2,1.12,0,2.3,.58,1.56,'#4a5a60'); k.box(-.2,1.4,0,2,.07,1.5,c); for(const a of [-1.35,1.35]) for(const q of [-.8,.8]) k.put(G.cyl,a,.32,q,.64,.2,.64,'#2f2e2d',{rx:PI/2}); for(const q of [-.6,.6]) k.box(2.14,.52,q,.05,.14,.3,'#efe9dc')});
  const bus=(k,x,z,r,c)=>k.at(x,.01,z,r,1,()=>{k.box(0,.4,0,11.4,2.6,2.5,'#e9e6dd'); k.box(0,.4,0,11.44,.7,2.54,c); k.box(.2,1.5,0,10.4,1.05,2.54,'#4a5a60'); k.box(5.7,1.35,0,.06,1.3,2.2,'#4a5a60'); k.box(-.5,3,0,7,.22,1.7,'#cfcbc0'); for(const a of [-3.6,3.7]) for(const q of [-1.12,1.12]) k.put(G.cyl,a,.5,q,1,.3,1,'#2f2e2d',{rx:PI/2})});
  const round=(x0,x1,z0,z1,r)=>[[x1-r,z1-r,0],[x0+r,z1-r,1],[x0+r,z0+r,2],[x1-r,z0+r,3]].flatMap(([x,z,q])=>Array.from({length:7},(_,i)=>{const a=(q+i/6)*PI/2; return [x+Math.cos(a)*r,z+Math.sin(a)*r]}));

  // ---- 基地、建築、空橋、轉運站：一個群組，選作品時留著 ----
  const inside=(L,x,z)=>{for(const [a,b,c] of L){const d=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]); if(Math.abs(d)<1e-6) continue; const u=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/d, v=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/d; if(u>=0&&v>=0&&u+v<=1) return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])} return null};
  const g=part(...zone(X0,X1,0,127),81,k=>{slab(k,...zone(X0,X1,0,127),PAVE); here(k,()=>{
    solid(k,D.pave,PAVE,0,-.008); solid(k,D.step,t=>t[0][1]>.95?'#bdb8ad':'#c6beaf',0,.015); solid(k,D.lawn,t=>t[0][1]>20?'#7f9a63':t[0][1]>.95?C.lawn2:C.lawn,0,.03);
    // 樓板、每層的白線、白色桁架。夜裡樓板透出燈光，一層一層亮度不同
    const floor=t=>.34+.42*(Math.sin(Math.round(t[0][1]*2)*7.3+(t[0][0]>60?2:0))*.5+.5); for(const t of S.read(D.slab)) tri(k,t,'#cfd6dd',0), k.g.splice(-12,12,...[0,1,2].flatMap(()=>{const e=floor(t)*255; return [e,e*.74,e*.42,0]}));
    solid(k,D.band,WHITE); for(const [a,b,c,d,e,f] of D.truss) k.beam([a,b,c],[d,e,f],.24,WHITE);
    solid(k,D.link,'#d9dde0'); for(const y of [12.4,18.5]) for(const z of [85.1,97.3]) k.beam([102.6,y,z],[126.8,y,z],.3,WHITE); for(let i=0;i<=5;i++) for(const z of [85.1,97.3]) k.beam([102.8+i*4.8,12.4,z],[102.8+i*4.8,18.5,z],.24,WHITE); for(let i=0;i<5;i++) for(const z of [85.1,97.3]) k.beam([102.8+i*4.8+(i%2?4.8:0),12.4,z],[107.6+i*4.8-(i%2?4.8:0),18.5,z],.2,WHITE);
    for(const [x,z] of [[24,30],[24,60],[46,30],[92,92],[82,100]]) for(const y of [5,10.6,16.2,22]) k.lamp(x,y,z,'#ffe2b8',30,19); for(const [x,z,w] of [[24,36,20],[38,28,17],[92,96,18]]) for(let y=26.5;y<72;y+=8.5) k.lamp(x,y,z,'#ffe2b8',30,w);
    for(const [x,z] of [[34,92],[52,82],[66,72],[78,58],[84,44]]) k.lamp(x,2.6,z,'#ffd9a6',26,13);   // 拱底下的廣場
    // 草地上的樹：照配置圖沿基地四周種
    const L=S.read(D.lawn).filter(t=>t[0][1]<.95), P=[]; for(let i=0;i<5000&&P.length<64;i++){const x=R(1,112), z=R(1,126), y=inside(L,x,z); if(y===null||P.some(p=>Math.hypot(p[0]-x,p[1]-z)<5.4)||[[2,0],[-2,0],[0,2],[0,-2]].some(([a,b])=>inside(L,x+a,z+b)===null)) continue; P.push([x,z]); tree(k,x,z,R(.95,1.3),y)} for(let i=0,n=0;i<400&&n<70;i++){const x=R(1,112), z=R(1,126), y=inside(L,x,z); if(y!==null){bush(k,x,z,R(.5,.9),y); n++}}
    const T=S.read(D.lawn).filter(t=>t[0][1]>20); for(let i=0;i<26;i++){const [a,b,c]=T[Math.floor(R(0,T.length))], u=R(.1,.5), v=R(.1,.5); blob(k,...[0,1,2].map(q=>a[q]+(b[q]-a[q])*u+(c[q]-a[q])*v+(q===1?.3:0)),R(.4,.9),pick(['#6d8a58','#7f9860','#8fa066']),.8)}   // 屋頂花園
    for(const [x,z] of [[8,96],[28,108],[44,116],[88,50],[96,30],[104,56]]) lamp(k,x,z,1,.9); for(const [x,z,p] of [[40,96,'photo'],[36,104,'fold'],[58,92,'phone'],[56,84,''],[70,66,'bag'],[74,54,''],[84,38,'fold'],[30,112,'phone'],[48,108,'hold'],[86,28,'bag'],[92,44,'photo'],[20,102,''],[64,104,'bag'],[52,98,'']]) person(k,x,z,1,.92,undefined,p);
    // 南側的巷子
    flat(k,-9.4,-2.4,0,127,ROAD); for(let z=3;z<124;z+=7) k.box(-5.9,.01,z+1.5,.13,.012,3,C.yellow); walk(k,-2.4,-.4,0,127); k.box(-12,0,63.5,4.6,.12,127,C.lawn); for(let z=5;z<124;z+=8.4) tree(k,-12,z+R(-1,1),R(.8,1.05),.1); for(const z of [14,20.4,33,58,64,96]) car(k,-8.2,z,PI/2);
    // 北側：空橋底下的通道和轉運站
    flat(k,113,126.6,0,127,'#bfb8aa'); for(const z of [22,48,74,108]) lamp(k,119.6,z,1); for(let z=8;z<44;z+=9) tree(k,124,z,1); const hub='#dbd7ce', H=[127,168,47,117.5]; k.area(round(...H,5),0,'#cfcac0',23.9,hub); k.area(round(127,168,47,95,5),23.9,'#cfcac0',33.2,hub);
    k.area(round(H[0]-.12,H[1]+.12,H[2]-.12,H[3]+.12,5),.4,'#53626a',4.2,'#53626a'); for(let i=0;i<9;i++) for(let y=.6;y<22;y+=5.6) k.box(133+i*3.6,y,117.62,2.7,y<1?3.4:2.2,.1,C.glass); for(let i=0;i<9;i++) for(let y=26;y<54;y+=6.4) k.box(133+i*3.6,y,95.12,2.7,2.4,.1,C.glass); for(let i=0;i<9;i++) for(let y=6.2;y<54;y+=6.1) k.box(126.8,y,55+i*4.4,.1,2.2,3,C.glass); for(let i=0;i<16;i++) k.box(126.8,.5,54+i*4,.1,3.6,3.2,C.glass); for(const y of [11,18.4]) k.area(round(H[0]-.1,H[1]+.1,H[2]-.1,H[3]+.1,5),y,'#c4beb2',.5); for(let y=30;y<56;y+=6.4) k.area(round(126.9,168.1,46.9,95.1,5),y,'#c4beb2',.5);
    flat(k,127,168,20,45,ROAD); k.box(147.5,3.9,32,38,.35,9,'#e6e2d8'); for(let i=0;i<5;i++) k.cyl(131+i*8.2,0,32,.2,3.9,C.steel); k.box(147.5,0,32,38,.16,3.4,C.walk); for(const [x,z,c] of [[136,26.6,'#4f7f86'],[153,26.6,'#b8483c'],[143,37.6,'#d2a13f']]) bus(k,x,z,0,c); for(const x of [134,144,154,164]) k.lamp(x,3.7,32,'#fff0d0',12,9); for(const [x,z,p] of [[132,32.6,'phone'],[140,31.4,'bag'],[148,32.6,'fold'],[158,31.6,'']]) person(k,x,z,1,.17,undefined,p);
    for(let x=130;x<168;x+=8) tree(k,x,14,R(.9,1.1)); k.box(147,.0,8,40,.1,8,C.lawn); for(const [x,z] of [[133,8],[147,9],[160,7.4]]) bush(k,x,z,1,.08); for(let z=52;z<122;z+=9) tree(k,170.4,z,.9)
  })},80); parts.pop(); g.userData.T.box.max.y=80;
  const glass=new THREE.BufferGeometry(); glass.setAttribute('position',new THREE.Float32BufferAttribute(S.read(D.glass).flat(2),3)); glass.computeVertexNormals(); {const [x,z]=at(0,0); glass.translate(ox+x-g.position.x,0,oz+z-g.position.z)}
  const pane=new THREE.Mesh(glass,life.dress(new THREE.MeshStandardMaterial({color:'#6d93c6',roughness:.12,metalness:.35,transparent:true,opacity:.62,depthWrite:false,side:THREE.DoubleSide}),g.userData.T)); pane.castShadow=true; pane.receiveShadow=true; pane.renderOrder=1; g.add(pane);

  // ---- 西側：中華東路和看得到本島的長堤 ----
  part(...zone(X0,X1,Z0,0),82,k=>{slab(k,...zone(X0,X1,Z0,0),PAVE); here(k,()=>{
    k.box(79,0,-12,186,.1,2,'#a98a64'); for(let x=X0+.7;x<X1;x+=1.4) k.box(x,.1,-12,.06,.012,2,'#8d7050'); flat(k,X0,X1,-10.8,-3.2,ROAD); dash(k,X0+2,X1-3,-7,C.yellow); walk(k,X0,X1,-3.2,0); for(const z of [-10.6,-3.4]) k.box(79,.01,z,186,.012,.1,C.mark);
    for(let x=X0;x<X1-1;x+=2) if(Math.abs(B[0]+x+1-CROSS)>3) k.box(x+1,.1,Z0+.12,.07,1,.07,'#6f756f'); for(const [a,b] of [[X0,CROSS-B[0]-2.4],[CROSS-B[0]+2.4,X1]]) for(const y of [.6,1.1]) k.beam([a,y,Z0+.12],[b,y,Z0+.12],.06,'#8b918e');
    for(const x of [2,34,66,98,130,162]) lamp(k,x,-1.2,1,.1); for(const x of [18,50,82,114]) bench(k,x,-11.6,0,1,.1); for(const [x,z,r] of [[12,-4.6,0],[24,-4.6,0],[60,-4.6,0],[88,-9.4,PI],[120,-9.4,PI]]) car(k,x,z,r); bus(k,146,-5,0,'#4f7f86'); k.at(CROSS-B[0],0,-7,0,1,()=>{for(let i=0;i<6;i++) k.box((i-2.5)*.9,.01,0,.48,.014,6.6,C.mark)});
    for(const [x,p] of [[8,'photo'],[40,''],[72,'phone'],[104,'bag'],[140,'photo'],[158,'']]) person(k,x,-12.2+R(0,.8),1,.12,undefined,p); for(let x=8;x<X1;x+=16) tree(k,x,-1.4,.8,.1)
  })});
  // ---- 東側：公園一角，照空拍圖有一圈繞著樹的石椅和步道 ----
  part(...zone(X0,EAST,127,Z1),83,k=>{slab(k,...zone(X0,EAST,127,Z1),C.lawn); here(k,()=>{
    flat(k,X0,EAST,127.4,134.6,ROAD); dash(k,X0+2,EAST-3,131,C.yellow); walk(k,X0,EAST,134.6,137); for(const x of [6,38,70,102]) lamp(k,x,136,1,.1); for(const [x,z,r] of [[4,133.4,0],[16,133.4,0],[52,128.6,PI],[84,133.4,0]]) car(k,x,z,r);
    k.put(G.cyl,40,.05,145,11,.1,11,'#cfc6b5'); for(let i=0;i<18;i++){const a=i/18*PI*2; if(i%9) k.at(40+Math.cos(a)*3.4,.1,145+Math.sin(a)*3.4,-a,1,()=>k.box(0,0,0,.6,.45,1.1,'#d9d4c9'))} k.put(G.cyl,40,.12,145,5.6,.2,5.6,C.lawn2); tree(k,40,145,1.3,.2,true); ribbon(k,[[-12,146],[8,148],[24,143],[34.6,144.4]],2.2,'#cfc6b5',()=>.04); ribbon(k,[[45.4,145.4],[62,142],[84,147],[104,143],[120,146]],2.2,'#cfc6b5',()=>.04); ribbon(k,[[62,142],[62,137]],2.2,'#cfc6b5',()=>.045);
    const on=(x,z)=>Math.hypot(x-40,z-145)<7.6||Math.abs(z-145)<3.6; for(let i=0,P=[];i<900&&P.length<30;i++){const x=R(X0+2,EAST-2), z=R(138.6,150.6); if(!on(x,z)&&P.every(p=>Math.hypot(p[0]-x,p[1]-z)>5)){P.push([x,z]); tree(k,x,z,R(.95,1.3))}} for(const [x,z,p] of [[36.2,148,'phone'],[44,142,'bag'],[72,143.6,''],[14,146.6,'fold'],[96,145,'photo']]) person(k,x,z,1,.08,undefined,p); for(const [x,z] of [[24,139.6],[90,141]]) lamp(k,x,z,1)
  })},14);

  // ---- 過水道的橋：兩道白色的拱吊著橋面 ----
  const Q0=353.3, Q1=B[1]+Z0+.3, L=Q1-Q0, rise=t=>1.15*Math.sin(PI*t), HALF=2.2, deck=(x,z)=>z>Q0-3&&z<Q1+3&&Math.abs(x-CROSS)<HALF+1.2?-.75:9;   // deck：橋底下的護岸要讓開
  part(CROSS-4,CROSS+4,Q0,Q1,84,k=>{const n=24, y=i=>rise(i/n)+.02, z=i=>Q0+L*i/n; for(let i=0;i<n;i++){const a=y(i), b=y(i+1), P=(x,q,h)=>[CROSS+x,h,z(i+q)]; tri(k,[P(-HALF,0,a),P(HALF,0,a),P(HALF,1,b),P(-HALF,1,b)],i%2?'#b7936a':'#ad8960'); for(const q of [-HALF-.2,HALF+.2]){tri(k,[P(q,0,a+.12),P(q,1,b+.12),P(q,1,b-.5),P(q,0,a-.5)],WHITE)} tri(k,[P(-HALF-.2,0,a-.5),P(HALF+.2,0,a-.5),P(HALF+.2,1,b-.5),P(-HALF-.2,1,b-.5)],'#d3d1ca')}
    for(const q of [-HALF-.2,HALF+.2]){const arch=t=>[CROSS+q*(1-.16*Math.sin(PI*t)),-.4+7.4*Math.sin(PI*t),Q0+L*t]; for(let i=0;i<20;i++) k.beam(arch(i/20),arch((i+1)/20),.34,WHITE); for(let i=2;i<=n-2;i+=1.25) k.beam(arch(i/n),[CROSS+q,rise(i/n),z(i)],.045,'#c9ccca'); for(let i=0;i<=n;i++) k.box(CROSS+q*.96,y(i),z(i),.05,1,.05,'#6f756f'); for(const h of [.55,1]) for(let i=0;i<n;i++) k.beam([CROSS+q*.96,y(i)+h,z(i)],[CROSS+q*.96,y(i+1)+h,z(i+1)],.045,'#8b918e')}
    for(const t of [.3,.5,.7]) k.beam([CROSS-HALF*.86,-.4+7.4*Math.sin(PI*t),Q0+L*t],[CROSS+HALF*.86,-.4+7.4*Math.sin(PI*t),Q0+L*t],.2,WHITE); for(const t of [.12,.88]) for(const q of [-1.5,1.5]) k.box(CROSS+q,-4.6,Q0+L*t,.6,4.4+rise(t),.8,'#b9b4a9'); for(let i=2;i<n;i+=4) for(const q of [-1,1]) k.lamp(CROSS+q*HALF,y(i)+.4,z(i),'#ffe0b0',4,4.5,{halo:.5}); for(const [x,t,p] of [[.8,.3,'photo'],[-.9,.62,'']]) person(k,CROSS+x,Q0+L*t,1,rise(t)+.03,undefined,p)},9);

  const box=new THREE.Box3(new V(ox+at(8,8)[0],0,oz+at(8,8)[1]),new V(ox+at(104,116)[0],76,oz+at(104,116)[1])), door=at(20,122), look=at(-5,124), hit=glass.clone();
  // flats：退潮才露出來的沙，只影響海岸線的形狀；seat 在東南角的廣場，看得到整個拱
  return {deck,flats:[[-46,-36,46,76],[-30,-24,20,112],[176,182,60,118],[128,160,134,144]].map(q=>zone(...q)),work:{g,room:box,view:[-1,.42,.86],box,az:0,hit,sight:box,door:[ox+door[0],oz+door[1],.1],look:[ox+look[0],oz+look[1],.1]}};
};
