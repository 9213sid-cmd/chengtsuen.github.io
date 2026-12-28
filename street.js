// 街景：街屋、廟、山坡、公園和沿街小物。每塊合併成一個頂點上色的網格，全部同一比例，尺寸就是公尺
// 夜裡會亮的面記在 glow（顏色＋開燈早晚），燈和光暈的位置記在網格的 userData，由 life.js 使用
// 座標：x 向右、z 朝街道；馬路 z 11–17、人行道 z 9–11、可蓋房子 z -17–9。多塊拼成的作品往左右和後方（z 小於 -17）延伸
window.STREET=(THREE,{W,KERB,FEST,YUAN})=>{
  const H=W/2, PI=Math.PI, V=THREE.Vector3, UP=new V(0,1,0), TRAD=FEST==='cny';   // TRAD：天后宮旁有繞廟的小隊伍；媽祖誕辰（mazu）是大隊伍走大街，不用這個
  let seed=1; const R=(a,b)=>{seed=seed*16807%2147483647; return a+(b-a)*seed/2147483647}, pick=a=>a[Math.floor(R(0,a.length-1e-6))];
  const raw=g=>(g.index?g.toNonIndexed():g).attributes.position.array, solo=g=>{const o=g.toNonIndexed(); o.computeVertexNormals(); return o};   // solo：給會動的東西用，每面自己有法線
  const G={box:raw(new THREE.BoxGeometry(1,1,1)),cyl:raw(new THREE.CylinderGeometry(.5,.5,1,10)),cone:raw(new THREE.CylinderGeometry(.3,.5,1,9)),tip:raw(new THREE.ConeGeometry(.5,1,9)),
    ico:raw(new THREE.IcosahedronGeometry(1,1)),ring:raw(new THREE.TorusGeometry(.5,.045,4,14)),rock:raw(new THREE.IcosahedronGeometry(1,0)),
    wedge:[[-1,0,1],[-1,0,-1],[-1,1,-1], [1,0,-1],[1,0,1],[1,1,-1], [1,0,-1],[1,1,-1],[-1,1,-1], [1,0,-1],[-1,1,-1],[-1,0,-1], [-1,0,1],[-1,1,-1],[1,1,-1], [-1,0,1],[1,1,-1],[1,0,1]].flatMap(([x,y,z])=>[x/2,y,z/2]),
    gable:[[-1,0,-1],[-1,0,1],[-1,1,0], [1,0,1],[1,0,-1],[1,1,0], [-1,0,1],[1,0,1],[1,1,0], [-1,0,1],[1,1,0],[-1,1,0], [1,0,-1],[-1,0,-1],[-1,1,0], [1,0,-1],[-1,1,0],[1,1,0], [-1,0,-1],[1,0,-1],[1,0,1], [-1,0,-1],[1,0,1],[-1,0,1]].flatMap(([x,y,z])=>[x/2,y,z/2])};
  // 相鄰的面共用頂點（p 位置、i 面），資料量只剩五分之一；每面的法線在 life.js 的著色器裡算
  for(const n in G){const a=G[n], at=new Map(), p=[], i=[]; for(let q=0;q<a.length;q+=3){const k=[a[q],a[q+1],a[q+2]].map(v=>Math.round(v*1e5)).join(); if(!at.has(k)){at.set(k,p.length/3); p.push(a[q],a[q+1],a[q+2])} i.push(at.get(k))} G[n]={p,i}}
  const C={walk:'#c3bbad',joint:'#aea696',kerb:'#dcd6ca',mark:'#d8d3c6',yellow:'#d9b452',pave:'#cfc6b5',brick:'#b98d72',lawn:'#94a474',lawn2:'#a5b182',earth:'#b8a88c',rock:'#a59c8f',rock2:'#8f877b',
    water:'#5aa19d',water2:'#7dbab3',trunk:'#77614d',wood:'#80604a',tile:'#b0644a',temple:'#c8803f',ridge:'#547d67',red:'#a5443a',asphalt:'#5e5a53',steel:'#949b9a',glass:'#64767a',dark:'#56514c'};
  const BARE=new Set([C.walk,C.joint,C.kerb,C.mark,C.yellow,C.pave,C.brick,C.water,C.water2,C.trunk,C.temple,C.ridge,C.red,C.asphalt,C.glass,'#64767c','#c9c2b4','#c9a78c','#d9b092','#e2d6c0','#d3c7b4','#3b4654','#3c3f42']);   // 不積雪：路面、水面、皮膚、廟和深色屋頂
  const LEAF=['#6d8a58','#7f9860','#5f7d56','#8fa066'], WALL=['#e6dfd1','#dccfb8','#d3d6cc','#ccb79f','#bfcac4','#dabfa8','#c9c2b6','#e2d6c0'], TIN=['#8fa79b','#9db0b8','#b08772','#a9a59b'], SIGN=['#b8483c','#d2a13f','#4f7f86','#e3ddd0','#5c7d5a'];
  const hex={}, col=c=>hex[c]??=new THREE.Color(c);
  let seed2=5; const Q=()=>(seed2=seed2*16807%2147483647)/2147483647, WARM=['#ffcf8f','#ffdcae','#ffe9cc','#ffc37a','#dfe9ff'];   // 燈光用自己的亂數，才不會動到樹和房子的位置
  const PANE='#64767c';                                               // 不會亮的玻璃：車窗、停工的廠房

  const NIL=[0,0,0,0], v=new V(), tS=new V(), tQ=new THREE.Quaternion(), tE=new THREE.Euler(), tM=new THREE.Matrix4();   // put 要叫好幾萬次，共用同一組
  class Kit{                                                   // soft：這幾段三角形（在 i 裡的起迄）是草，角色走得過去，roam.js 不當成障礙
    constructor(){this.i=[]; this.soft=[]; this.s=[]; this.dry=FEST!=='xmas'; this.spots=[]; this.p=[]; this.c=[]; this.g=[]; this.n=[]; this.lights=[]; this.halos=[]; this.off=false; this.m=new THREE.Matrix4()}
    at(x,y,z,r,s,fn){const old=this.m; this.m=old.clone().multiply(new THREE.Matrix4().compose(new V(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,r),new V(s,s,s))); fn(); this.m=old}
    put(a,x,y,z,sx,sy,sz,c,{rx=0,ry=0,rz=0,rough=0,grad=0,glow=0}={}){
      const k=col(c), t=R(.95,1.05), n=R(0,9); if(this.off) return; const m=tM.compose(v.set(x,y,z),tQ.setFromEuler(tE.set(rx,ry,rz)),tS.set(sx,sy,sz)).premultiply(this.m);
      const white=this.dry||glow||sy<.05||BARE.has(c)?0:255;
      const e=this.shine(c,glow,sx,sy,sz);
      const P=a.p, b=this.p.length/3; for(const i of a.i) this.i.push(b+i);
      for(let i=0;i<P.length;i+=3){
        v.set(P[i],P[i+1],P[i+2]); const g=t*(1+grad*v.y);
        if(rough) v.multiplyScalar(1+rough*Math.sin(v.x*7+v.y*11+v.z*5+n));
        v.applyMatrix4(m); this.p.push(v.x,v.y,v.z); this.c.push(k.r*g,k.g*g,k.b*g); this.g.push(e[0],e[1],e[2],e[3]); this.s.push(white);
      }
    }
    // 第四個數：0–.78 是開燈的早晚，.8 以上是高樓的直條窗，逐層決定亮不亮
    shine(c,glow,sx,sy,sz){
      if(glow){const k=col(c); return [k.r*glow,k.g*glow,k.b*glow,0].map(v=>Math.min(255,v*255))}
      if(c!==C.glass||Math.max(sx,sz)>12) return [0,0,0,0];
      const tall=sy>12, k=col(WARM[Math.floor(Q()*WARM.length)]), on=tall||Q()<.46?.45+Q()*.55:0, w=tall?.81+Q()*.19:Q()*.78; return [k.r*on*255,k.g*on*255,k.b*on*255,w*255];
    }
    lamp(x,y,z,c,i,r,o={}){const p=new V(x,y,z).applyMatrix4(this.m), s=this.m.getMaxScaleOnAxis(), k=col(c); this.lights.push([p.x,p.y,p.z,0,-1,0,o.kind??0,o.cos??.3,r*s,k.r*i*s*s,k.g*i*s*s,k.b*i*s*s]); if(o.halo) this.halo(x,y,z,c,o.halo)}   // 光往外照
    halo(x,y,z,c,r){const p=new V(x,y,z).applyMatrix4(this.m); this.halos.push([p.x,p.y,p.z,r*this.m.getMaxScaleOnAxis(),c])}   // 看得見的光暈
    ghost(fn){this.off=true; fn(); this.off=false}                    // 改由 life.js 讓它動起來的東西：不畫，但亂數照用，其他東西才留在原位
    unless(q,fn){q?this.ghost(fn):fn()}
    box(x,y,z,w,h,d,c,o){this.put(G.box,x,y+h/2,z,w,h,d,c,o)}
    cyl(x,y,z,r,h,c,o){this.put(G.cyl,x,y+h/2,z,r*2,h,r*2,c,o)}
    gable(x,y,z,w,h,d,c,o){this.put(G.gable,x,y,z,w,h,d,c,o)}
    beam(a,b,t,c){const d=new V(...b).sub(new V(...a)), l=d.length(), e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(1,0,0),d.normalize())); this.put(G.box,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,l,t,t,c,{rx:e.x,ry:e.y,rz:e.z})}
    face([a,b,d],c){const k=col(c), up=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2])>=0; for(const q of up?[a,b,d]:[a,d,b])   // 面一律朝上，陰影才不會起雜點
      this.dot(v.set(...q).applyMatrix4(this.m),k,!this.dry&&(c===C.lawn||c===C.lawn2||c===C.earth)?110:0)}
    dot(v,k,snow=0,e=NIL,n){this.i.push(this.p.length/3); this.p.push(v.x,v.y,v.z); this.c.push(k.r,k.g,k.b); this.g.push(e[0],e[1],e[2],e[3]); this.s.push(snow); if(n) this.n.push(n.x,n.y,n.z)}   // 不共用的頂點；n 是平滑的法線，要在其他東西之前先放
    // 平面或台地：top 是上緣，bot 是下緣（可外擴成斜坡）
    area(top,y,c,h=0,side=c,bot=top,hole=[]){
      const two=P=>P.map(([x,z])=>new THREE.Vector2(x,z)), all=[...top,...hole]; for(const f of THREE.ShapeUtils.triangulateShape(two(top),hole.length?[two(hole)]:[])) this.face(f.map(i=>[all[i][0],y+h,all[i][1]]),c);
      if(h) top.forEach(([x,z],i)=>{const j=(i+1)%top.length, a=[x,y+h,z], b=[top[j][0],y+h,top[j][1]], e=[bot[i][0],y,bot[i][1]], f=[bot[j][0],y,bot[j][1]], s=side; this.face([a,e,f],s); this.face([a,f,b],s)});
    }
    mesh(mat){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3)); g.setAttribute('glow',new THREE.Uint8BufferAttribute(this.g,4,true)); if(FEST==='xmas') g.setAttribute('snow',new THREE.Uint8BufferAttribute(this.s,1,true)); g.setIndex(this.i); if(this.n.length){const n=new Float32Array(this.p.length); n.set(this.n); g.setAttribute('normal',new THREE.BufferAttribute(n,3))} const o=new THREE.Mesh(g,mat); o.castShadow=o.receiveShadow=true; Object.assign(o.userData,{lights:this.lights,halos:this.halos,soft:this.soft}); return o}
  }
  const clamp=v=>Math.max(-H,Math.min(H,v)), mix=(a,b,t)=>a+(b-a)*t;
  const smooth=P=>new THREE.CatmullRomCurve3(P.map(([x,z])=>new V(x,0,z)),true,'centripetal').getPoints(P.length*7).slice(0,-1).map(v=>[clamp(v.x),clamp(v.z)]);

  // ---- 零件（公尺） ----
  const blob=(k,x,y,z,r,c,f=.8)=>k.put(G.ico,x,y,z,r,r*f,r,c,{rough:.09,grad:.2,ry:R(0,6)});
  const tree=(k,x,z,s=1,y=0,big=false)=>k.at(x,y,z,R(0,6),s*R(.88,1.12),()=>{
    const spot={t:'tree',m:k.m,from:k.p.length,face:k.i.length}; k.spots.push(spot);
    const c=pick(LEAF), h=big?3.2:2.6; k.put(G.cone,0,h/2,0,big?1.1:.42,h,big?1.1:.42,C.trunk);
    if(big){for(let i=0;i<4;i++){const a=i*1.6; k.beam([0,h*.7,0],[Math.cos(a)*2.2,h+1,Math.sin(a)*2.2],.28,C.trunk)} for(let i=0;i<9;i++){const a=i*.75,q=i<8?R(1.8,3.1):0; blob(k,Math.cos(a)*q,h+R(1,2.1)+(i<8?0:.9),Math.sin(a)*q,R(1.4,2),c,.68)}}
    else{blob(k,0,h+1,0,1.55,c,.95); for(let i=0;i<4;i++){const a=i*1.57+R(0,1); blob(k,Math.cos(a)*.95,h+R(.3,1.3),Math.sin(a)*.95,R(.85,1.2),c)}}
    spot.to=k.p.length; spot.end=k.i.length;
  });
  const bush=(k,x,z,s=1,y=0)=>{for(let i=0;i<3;i++) blob(k,x+R(-.5,.5)*s,y+.3*s,z+R(-.5,.5)*s,R(.4,.62)*s,pick(LEAF))};
  const rock=(k,x,z,r,y=0)=>k.put(G.rock,x,y+r*.25,z,r*R(.9,1.3),r*R(.6,.95),r*R(.8,1.1),pick([C.rock,C.rock2,C.rock]),{rough:.12,ry:R(0,6)});
  const aside=(n,fn)=>{for(let i=0;i<n;i++) R(0,1); const s=seed; fn?.(); seed=s};   // 畫法換了，亂數照舊只用 n 次，後面的東西才不會移位
  const SKIN='#d9b092', arm=(k,q,c,...P)=>{for(let i=1;i<P.length;i++) k.beam(P[i-1],P[i],.095,c)};
  // 停著的人，朝 +z：站著、看手機、拍照、抱胸、背包包；read 翻書、pray 拿香
  const person=(k,x,z,s=1,y=0,face,pose)=>{const r=R(0,6); k.at(x,y,z,face??r,s,()=>{const c=pick(['#5d6a72','#8c6f5c','#d6cdbd','#74806a','#4c4a48']); aside(4,()=>{
    const leg=pick(['#3f4448','#4c5b68','#33363a','#6b5f50']), hair=pick(['#26221f','#3a2c22','#4b3a2e','#26221f','#8d8780']), p=pose??pick(['','phone','photo','fold','bag','','phone','bag']), long=R(0,1)<.4;
    for(const q of [-1,1]){k.box(q*.09,0,0,.15,.84,.15,leg); k.box(q*.09,0,.05,.14,.07,.25,'#3d3b39')} k.box(0,.78,0,.36,.6,.2,c); k.put(G.ico,0,1.56,.01,.12,.15,.12,SKIN); k.put(G.ico,0,1.62,-.03,.135,.13,.13,hair); if(long){k.box(0,1.34,-.09,.24,.3,.09,hair); k.put(G.cone,0,.64,0,.46,.56,.34,c)}
    for(const q of [-1,1]) p==='phone'||p==='read'||p==='pray'?arm(k,q,c,[q*.2,1.33,0],[q*.21,1.04,.08],[q*.06,1.13,.27]):p==='photo'?arm(k,q,c,[q*.2,1.33,0],[q*.2,1.2,.2],[q*.08,1.48,.32]):p==='fold'?arm(k,q,c,[q*.2,1.33,0],[q*.21,1.06,.05],[-q*.08,1.1+q*.03,.16]):p==='fan'?arm(k,q,c,[q*.2,1.33,0],q>0?[.24,1.06,.1]:[-.2,1.02,.1],q>0?[.12,.95,.36]:[-.12,.94,.36]):p==='hold'?arm(k,q,c,[q*.2,1.33,0],[q*.2,1.2,.24],[q*.14,1.36,.46]):k.box(q*.23,.8,.01,.09,.55,.1,c);
    if(p==='fan'){k.put(G.cyl,.12,.86,.46,.3,.02,.3,'#d8b46a',{rx:.7}); k.box(-.12,.8,.5,.02,.02,.34,'#a7abae')} if(p==='phone') k.box(0,1.1,.3,.08,.15,.02,'#2b2b2e'); if(p==='photo') k.box(0,1.46,.34,.17,.1,.02,'#2b2b2e'); if(p==='read'){for(const q of [-1,1]) k.put(G.box,q*.08,1.15,.31,.16,.02,.22,'#f6f1e4',{rz:q*.3,rx:.4})} if(p==='bag') k.box(0,.86,-.18,.3,.44,.17,pick(['#b8483c','#3f5f7d','#c9a468','#55524e']))})})};
  const lamp=(k,x,z,s=1,y=0)=>k.at(x,y,z,0,s,()=>{k.spots.push({t:'lamp',m:k.m}); k.cyl(0,0,0,.07,4.6,C.dark); k.box(0,4.55,.45,.08,.08,1,C.dark); k.box(0,4.42,.85,.22,.12,.5,'#f3e6c4',{glow:1}); k.lamp(0,4.3,.85,'#ffc98c',26,11,{kind:3,cos:.25,halo:1.5})});
  const bench=(k,x,z,r=0,s=1,y=0)=>k.at(x,y,z,r,s,()=>{k.box(0,.4,0,1.7,.09,.5,C.wood); k.box(-.6,0,0,.1,.4,.42,C.dark); k.box(.6,0,0,.1,.4,.42,C.dark)});
  const pots=(k,x,z,n=3)=>{for(let i=0;i<n;i++){const q=x+(i-(n-1)/2)*.55; k.put(G.cone,q,.17,z,.36,.34,.36,'#a8674e',{rx:PI}); blob(k,q,.55,z,R(.24,.36),pick(LEAF),1)}};
  const van=(k,gas,c)=>k.at(0,-KERB,0,0,1,()=>{                      // 小發財車：載瓦斯桶或菜籃
    k.box(0,.34,0,3.3,.16,1.3,'#4a4846'); k.box(1.02,.5,0,1.24,.64,1.42,c); k.box(.94,1.14,0,1,.54,1.34,PANE); k.box(.92,1.68,0,1.06,.08,1.4,c); k.box(.4,.5,0,.07,1.24,1.4,c); k.box(-.64,.5,0,2.06,.08,1.46,c); for(const q of [-1,1]) k.box(-.64,.58,q*.71,2.06,.32,.05,c); k.box(-1.65,.58,0,.05,.32,1.46,c);
    for(const q of [-.5,.5]){k.box(1.64,.68,q,.05,.16,.26,'#fff3d9',{glow:1}); k.box(-1.68,.44,q,.05,.12,.24,'#d8261c',{glow:1})} for(const a of [-1.05,1.05]) for(const b of [-.6,.6]) k.put(G.cyl,a,.27,b,.54,.2,.54,'#3a3836',{rx:PI/2});
    if(gas) for(let i=0;i<5;i++) for(let j=0;j<3;j++){if((i*3+j)%7===5) continue; const x=-1.42+i*.37, z=(j-1)*.42; k.cyl(x,.58,z,.15,.62,i%2?'#aeb6b9':'#9aa5aa'); k.cyl(x,1.2,z,.07,.12,'#c9574a')} else for(let i=0;i<4;i++) for(let j=0;j<2;j++){const x=-1.38+i*.48, z=(j-.5)*.64; k.box(x,.58,z,.44,.3+(i+j)%2*.28,.58,j?'#5f86a3':'#c9704a'); for(let n=0;n<4;n++) k.put(G.ico,x+(n%2-.5)*.18,.92+(i+j)%2*.28,z+((n>>1)-.5)*.24,.1,.09,.1,['#7f9a5c','#d2a13f','#b8483c','#8fa55a'][(i+j)%4])}});
  const scooter=(k,x,z,r,s=1)=>k.at(x,0,z,r,s,()=>{const c=pick(['#b8483c','#e3ddd0','#4f7f86','#5b5a58']); for(const q of [-.55,.55]) k.put(G.cyl,q,.26,0,.5,.12,.5,'#3d3b39',{rx:PI/2}); k.box(-.3,.35,0,.8,.38,.32,c); k.box(.42,.3,0,.16,.75,.3,c); k.box(.05,.28,0,.7,.1,.3,c); k.box(.4,1.02,0,.08,.06,.6,'#3d3b39')});
  const car=(k,x,z,r,s=1,c=pick(['#e8e3d8','#d6a93f','#7f9aa3','#a34a3e','#5e6466']),lit=false)=>k.at(x,-KERB,z,r,s,()=>{k.box(0,.32,0,4.2,.62,1.75,c); k.box(-.15,.94,0,2.3,.55,1.55,PANE); k.box(-.15,1.46,0,2,.08,1.5,c); if(lit) for(const q of [-.6,.6]){k.box(2.08,.62,q,.08,.16,.34,'#fff3d9',{glow:1}); k.box(-2.08,.66,q,.08,.14,.36,'#d8261c',{glow:1})} for(const a of [-1.3,1.3]) for(const b of [-.8,.8]) k.put(G.cyl,a,.33,b,.66,.22,.66,'#3a3836',{rx:PI/2})});
  // 馬桶、洗手台、飲水機：位置和尺寸照馬桶刷的平面圖（plan-f-01），高度圖上沒有，照一般尺寸
  const oval=(a,b,z)=>Array.from({length:18},(_,i)=>[Math.cos(i/9*PI)*a,z+Math.sin(i/9*PI)*b]);
  const bowl=(k,y,z,a,b,d,c)=>{const q=[[1,0],[.88,.5],[.6,.86],[.18,1]].map(([s,t])=>oval(a*s,b*s,z).map(([x,w])=>[x,y-d*t,w])); for(let i=0;i<18;i++){const j=(i+1)%18; for(let n=0;n<3;n++){k.face([q[n][i],q[n][j],q[n+1][i]],c); k.face([q[n][j],q[n+1][j],q[n+1][i]],c)} k.face([[0,y-d,z],q[3][i],q[3][j]],'#8d9695')}};
  const wc=(k,x,z)=>k.at(x,0,z,0,1,()=>{const w='#f4f3ee'; k.put(G.cone,0,.19,.12,.34,.38,.46,w,{rx:PI}); k.box(0,0,-.16,.2,.4,.26,w); k.area(oval(.185,.24,.15),.37,w,.045,w,undefined,oval(.125,.17,.165)); bowl(k,.414,.165,.125,.17,.17,'#e3e6e3');
    k.box(0,.4,-.24,.35,.36,.16,w); k.box(0,.76,-.24,.38,.035,.19,w); k.cyl(0,.795,-.24,.028,.012,C.steel); k.put(G.cyl,0,.64,-.13,.35,.022,.44,w,{rx:PI/2-.1})});
  const sink=(k,x,z)=>k.at(x,0,z,PI/4,1,()=>{const w='#eceae3'; k.area([[-.445,-.323],[.445,-.323],[.445,.323],[-.445,.323]],.9,w,.05,w,undefined,oval(.216,.144,-.128)); bowl(k,.949,-.128,.216,.144,.12,'#fbfaf6'); k.cyl(0,.95,.09,.018,.2,C.steel); k.beam([0,1.15,.105],[0,1.15,-.11],.03,C.steel); k.cyl(0,0,-.128,.028,.84,C.steel); k.beam([-.12,.92,.32],[-.12,.92,1.05],.04,C.steel)});   // 檯面架在伸進來的木條上，後面一根接到牆角
  const tap=(k,x,z)=>k.at(x,0,z,PI/4,1,()=>{const s='#b9c1c1'; k.box(0,0,0,.151,.82,.443,s); k.box(-.055,.82,0,.04,.38,.443,s); k.box(0,1.2,0,.151,.12,.443,s); k.box(.012,.82,0,.115,.012,.39,'#3f4648'); ['#c8402f','#d9a63f','#3f7fa6'].forEach((c,i)=>{k.box(.03,1.13,(i-1)*.13,.067,.07,.025,'#3f4648'); k.box(.077,1.235,(i-1)*.13,.008,.04,.04,c)})});
  // 騎車的人、公車和人行道上的設施
  const rider=(k,y,bike)=>{const c=pick(['#5d6a72','#8c6f5c','#d6cdbd','#74806a']); aside(4); const hat=pick(['#e3ddd0','#b8483c','#3d3b39']); aside(2,()=>{const L='#4c4a48';
    k.box(-.2,y-.04,0,.23,.6,.37,c); k.put(G.ico,-.1,y+.74,0,.12,.15,.12,SKIN); k.put(G.ico,-.13,y+.82,0,.17,.15,.17,hat);
    for(const q of [-1,1]){const K=[bike?.2:.26,bike?y-.18+q*.1:y,q*.13], F=[bike?.02+q*.1:.2,bike?y-.56+q*.1:y-.4,q*.13]; k.beam([-.18,y+.03,q*.1],K,.16,L); k.beam(K,F,.13,L); k.box(F[0]+.05,F[1]-.06,F[2],.25,.08,.12,'#2f2b28'); k.beam([-.16,y+.48,q*.2],[.02,y+.24,q*.26],.1,c); k.beam([.02,y+.24,q*.26],[.36,y+(bike?.05:.25),q*.22],.09,c)}})};
  const moto=(k,x,z,r)=>k.at(x,-KERB,z,r,1,()=>{scooter(k,0,0,0); rider(k,.8)});
  const bike=(k,x,z,r,c=pick(['#d9b452','#e3ddd0','#4f7f86']),ride=false)=>k.at(x,.04,z,r,1,()=>{for(const q of [-.52,.52]) k.put(G.ring,q,.34,0,.64,.64,.64,'#3d3b39'); for(const [a,b] of [[[-.52,.34,0],[-.05,.3,0]],[[-.05,.3,0],[.38,.8,0]],[[-.2,.82,0],[.38,.8,0]],[[-.2,.9,0],[-.05,.3,0]],[[.38,.95,0],[.52,.34,0]]]) k.beam(a,b,.06,c); k.box(-.22,.88,0,.26,.07,.15,'#3d3b39'); k.box(.36,.95,0,.06,.05,.5,'#3d3b39'); if(ride) rider(k,.95,true)});
  // 租借腳踏車：黃車前面有籃子、一台一根白柱；free 是空的那一格，能騎的車由 bikes.js 畫。k.at 到那一格再叫，車頭朝 -z
  const RENTAL='#d9b452', basket=k=>{const B='#4b4946'; k.box(.64,.8,0,.3,.02,.34,B); for(const q of [-1,1]){k.box(.64,.8,q*.17,.32,.21,.018,B); k.box(.64+q*.15,.8,0,.018,.21,.34,B)} k.beam([.5,.86,0],[.4,.88,0],.04,B)};
  const dock=(k,free)=>{k.unless(free,()=>bike(k,0,0,PI/2,RENTAL)); k.box(0,0,-.95,.3,.8,.2,'#ece8dd'); aside(0,()=>k.unless(free,()=>k.at(0,0,0,PI/2,1,()=>basket(k))))};
  const bus=(k,x,z,r,c='#5f8f7a')=>k.at(x,-KERB,z,r,1,()=>{k.box(0,.35,0,11,.95,2.45,c); k.box(0,1.3,0,10.9,1.25,2.35,'#3f4a50',{glow:3}); k.box(0,2.5,0,11,.45,2.45,'#ece8dd'); k.box(-1.5,2.95,0,5,.25,1.7,'#cfcbc1'); for(const q of [-.8,.8]){k.box(5.5,.6,q,.06,.2,.36,'#fff3d9',{glow:1}); k.box(-5.5,.8,q,.06,.2,.3,'#d8261c',{glow:1})} for(let i=0;i<7;i++) for(const q of [-1,1]) k.box(-4.9+i*1.55,1.3,q*1.19,.1,1.25,.05,'#ece8dd'); for(const x of [3.9,-.6]) k.box(x,.5,1.24,1.1,1.95,.04,'#59666b'); for(const a of [-3.2,3.6]) for(const b of [-1.12,1.12]) k.put(G.cyl,a,.48,b,.96,.28,.96,'#2f2e2d',{rx:PI/2})});
  const stop=(k,x,z)=>k.at(x,.05,z,0,1,()=>{for(const q of [-1.9,1.9]) k.box(q,0,-.42,.1,2.5,.1,C.dark); k.box(0,2.5,0,4.2,.1,1.15,'#ebe5d9'); k.box(0,.45,-.42,3.7,1.8,.04,'#a9bcbd'); k.box(-.3,.42,-.15,2.4,.08,.38,C.wood); for(const q of [-1.2,.6]) k.box(q,0,-.15,.08,.42,.3,C.dark); k.cyl(2.7,0,.2,.04,2.8,C.steel); k.box(2.7,2,.2,.6,.75,.06,'#4f7f86',{glow:.9}); k.lamp(0,2.35,0,'#eef3ff',4,4.5); person(k,-1.4,.35); person(k,1.2,.3)});   // 候車亭
  const signal=(k,x,z,r)=>k.at(x,.05,z,r,1,()=>{k.cyl(0,0,0,.1,5.6,C.steel); k.box(0,5.35,2,.12,.12,4,C.steel); k.box(0,5.05,3.4,.26,.42,1.3,'#4c5a50'); ['#c8412f','#d9b452','#5c9a6a'].forEach((c,i)=>{for(const q of [-1,1]) k.put(G.ico,q*.14,5.26,3+i*.4,.05,.13,.13,c,{glow:i===2?1.6:0})}); k.box(0,2.3,.2,.24,.6,.26,'#4c5a50'); k.box(.13,2.34,.2,.02,.2,.18,'#5c9a6a',{glow:1.4})});   // 紅綠燈：燈臂朝 +z
  const post=(k,x,z)=>{for(const [q,c] of [[-.3,'#5c8a63'],[.3,'#b8483c']]) k.at(x+q,.05,z,0,1,()=>{k.box(0,0,0,.4,.25,.34,C.dark); k.box(0,.25,0,.5,.85,.44,c); k.put(G.cyl,0,1.1,0,.5,.44,.3,c,{rx:PI/2}); k.box(0,.9,.23,.3,.04,.02,C.dark)})};   // 郵筒
  const ebox=(k,x,z,r=0)=>k.at(x,.04,z,r,1,()=>{k.box(0,0,0,1.5,.15,.8,'#bdb6a7'); k.box(0,.15,0,1.35,1.25,.66,'#7f9a8b'); k.box(0,1.4,0,1.45,.08,.76,'#6f8a7b'); k.box(0,.25,.34,.03,1.05,.02,'#5f7a6b')});   // 變電箱
  const board=(k,x,z,r=0,c='#80604a')=>k.at(x,.04,z,r,1,()=>{for(const q of [-.75,.75]) k.box(q,0,0,.1,1.8,.1,c); k.box(0,.8,0,1.6,.95,.08,'#e3ddd0'); k.box(0,1.8,0,1.9,.08,.5,c); k.box(-.3,1,.05,.7,.55,.02,'#8fa066')});   // 導覽牌
  const lanterns=(k,a,b,n,h=4.6,ball)=>{const P=t=>[a[0]+(b[0]-a[0])*t,h-3*t*(1-t)*.6,a[1]+(b[1]-a[1])*t]; for(let i=0;i<n;i++) k.beam(P(i/n),P((i+1)/n),.03,C.dark); for(let i=1;i<n;i++){const [x,y,z]=P(i/n); if(ball) ball(k,x,y-.36,z); else k.lamp(x,y-.3,z,'#ff7a48',1.6,4.5,{halo:.7}); k.off=!!ball; k.put(G.ico,x,y-.3,z,.22,.26,.22,'#c8412f',{glow:1.3}); k.box(x,y-.62,z,.1,.12,.1,'#d9b452'); k.off=false}};
  const dog=(k,x,z,r)=>k.at(x,.05,z,r,1,()=>{const c=pick(['#8c6f5c','#e2d6c0','#4c4a48']); k.box(0,.24,0,.55,.24,.22,c); k.box(.34,.4,0,.24,.22,.2,c); for(const a of [-.2,.2]) for(const b of [-.07,.07]) k.box(a,0,b,.07,.26,.07,c); k.beam([-.27,.44,0],[-.42,.62,0],.06,c)});
  const stall=(k,x,z,r,s=1)=>k.at(x,0,z,r,s,()=>{const c=pick(['#b8483c','#4f7f86','#d2a13f']); for(const a of [-1.1,1.1]) for(const b of [-.8,.8]) k.cyl(a,0,b,.04,2.1,C.steel); k.box(0,0,.2,2,.85,.9,C.wood); for(let i=0;i<5;i++) k.box(-1.04+i*.52,2.1-.12,0,.52,.09,2,i%2?'#ece6da':c,{rx:.13}); for(let i=0;i<5;i++) k.put(G.ico,-.75+i*.37,.93,.25,.15,.13,.15,pick(['#cf7d3a','#8fa55a','#c25546','#e0c063']))});
  const wall=(k,x0,z0,x1,z1,h=2.4,c=C.red,cap=C.tile)=>{const dry=k.dry; k.dry||=c===C.red; const l=Math.hypot(x1-x0,z1-z0), r=-Math.atan2(z1-z0,x1-x0); k.at((x0+x1)/2,0,(z0+z1)/2,r,1,()=>{k.box(0,0,0,l,h,.42,c); k.box(0,0,0,l+.05,.4,.52,'#c2b8a7'); k.gable(0,h,0,l+.2,.42,.95,cap)}); k.dry=dry};

  // 孤城的人馬（進擊的巨人的世界）：都朝 +x。limb(擺動, 關節高度, 畫, 關節前後) 是會擺的手腳，站著不動時直接畫
  const still=(s,y,fn)=>fn(), CLOAK='#4e6b47', JACKET='#a3774c', BOOT='#5a3f2c', LINEN='#e9e3d5', GEAR='#8b9190', SKINC='#d9b092';
  const face=(k,hair,y=1.56,x=0)=>{k.put(G.ico,x+.01,y,0,.12,.15,.12,SKINC); k.put(G.ico,x-.03,y+.06,0,.13,.13,.135,hair)};
  const trooper=(k,hair='#3a2c22',limb=still)=>{
    k.box(0,.78,0,.2,.6,.34,JACKET); k.box(.1,.92,0,.02,.44,.13,LINEN); k.box(0,.8,0,.22,.06,.36,BOOT); face(k,hair); k.put(G.cone,-.12,.99,0,.42,.96,.64,CLOAK); k.put(G.ico,-.1,1.43,0,.17,.08,.19,CLOAK);
    for(const q of [-1,1]){k.box(-.06,.62,q*.31,.66,.14,.09,GEAR); k.box(.27,.6,q*.31,.03,.18,.12,'#5f6564');   // 腰側的立體機動裝置
      limb(q,.82,()=>{k.box(0,.4,q*.09,.15,.44,.15,LINEN); k.box(0,0,q*.09,.16,.46,.16,BOOT); k.box(.06,0,q*.09,.24,.08,.14,BOOT)}); limb(-q*.7,1.34,()=>k.box(0,.8,q*.23,.1,.56,.09,CLOAK))}
  };
  const folk=(k,c,woman,limb=still)=>{
    if(woman){k.put(G.cone,0,.47,0,.6,.9,.6,c); k.box(0,.88,0,.19,.5,.32,LINEN); k.box(.02,.88,0,.19,.34,.26,'#6b4b38'); k.box(.2,.2,0,.04,.66,.26,LINEN); face(k,'#6d4a30'); k.put(G.ico,-.04,1.62,0,.16,.14,.16,LINEN)}
    else{k.box(0,.78,0,.2,.6,.34,c); k.box(.1,.85,0,.02,.5,.1,LINEN); face(k,'#4a3626'); k.cyl(-.01,1.64,0,.21,.03,'#8d7046'); k.cyl(-.01,1.66,0,.12,.12,'#8d7046')}
    for(const q of [-1,1]){limb(woman?q*.35:q,.82,()=>{if(!woman) k.box(0,.1,q*.09,.15,.74,.15,'#6a5a48'); k.box(.05,0,q*.09,.24,.12,.13,BOOT)}); limb(-q*.8,1.34,()=>k.box(0,.8,q*.22,.1,.56,.09,LINEN))}
  };
  const horse=(k,coat,limb=still)=>{
    const dark='#3a2d25'; k.put(G.ico,0,1.24,0,.82,.32,.29,coat); k.put(G.ico,.52,1.28,0,.36,.37,.28,coat); k.put(G.ico,-.55,1.3,0,.38,.36,.3,coat);
    k.beam([.62,1.38,0],[1.06,1.98,0],.27,coat); k.beam([1,1.98,0],[1.46,1.74,0],.2,coat); k.beam([.5,1.62,0],[.94,2.1,0],.1,dark); for(const q of [-1,1]) k.box(.98,2.04,q*.07,.07,.15,.05,coat); k.beam([-.84,1.42,0],[-1.14,.8,0],.13,dark);
    for(const [x,s] of [[.52,.85],[-.62,-.85]]) for(const q of [-1,1]) limb(s*(q>0?1:.55),1.12,()=>{k.box(x,.5,q*.15,.16,.66,.14,coat); k.box(x,.08,q*.15,.11,.46,.1,coat); k.box(x+.02,0,q*.15,.17,.1,.14,dark)},x);
  };
  const rides=(k,hair,x=0,y=0)=>k.at(x,y,0,0,1,()=>{                       // 騎在馬上的士兵，斗篷往後飄
    k.box(-.04,1.48,0,.22,.56,.34,JACKET); k.box(-.04,1.5,0,.5,.1,.46,BOOT); face(k,hair,2.22); k.put(G.cone,-.4,1.72,0,.34,.98,.66,CLOAK,{rz:-.75}); k.put(G.ico,-.12,2.08,0,.18,.09,.2,CLOAK);
    for(const q of [-1,1]){k.beam([0,1.52,q*.24],[.24,1.16,q*.34],.15,LINEN); k.beam([.24,1.16,q*.34],[.1,.72,q*.34],.14,BOOT); k.beam([0,1.96,q*.2],[.4,1.72,q*.12],.1,CLOAK); k.box(-.34,1.4,q*.33,.6,.13,.09,GEAR)}
    k.beam([.4,1.72,0],[1.3,1.8,0],.03,BOOT)});
  const wagon=(k,limb=still)=>{                                             // 兩匹馬拉的篷車
    for(const q of [-1,1]) k.at(2.5,0,q*.55,0,1,()=>horse(k,q>0?'#7d5a40':'#5c4333',(s,y,fn,x)=>limb(s*q,y,fn,x+2.5))); for(const q of [-1,1]) k.beam([.2,.85,q*.95],[3.1,1.1,q*.95],.08,C.wood);
    k.box(-2,.72,0,3.9,.55,1.7,C.wood); k.put(G.cyl,-2.2,1.35,0,1.9,3.3,1.75,'#e0d6bf',{rz:PI/2}); for(const x of [-3.8,-2.2,-.6]) k.put(G.cyl,x,1.35,0,1.95,.07,1.8,'#b9ab8d',{rz:PI/2});
    for(const x of [-3.2,-.8]) for(const q of [-1,1]){k.put(G.cyl,x,.5,q*.98,1,.1,1,'#4f3a2a',{rx:PI/2}); k.put(G.cyl,x,.5,q*1.02,.74,.08,.74,'#9a7a56',{rx:PI/2})}
    k.box(.05,1.1,0,.5,.1,1.4,C.wood); k.at(.05,-.36,0,0,1,()=>rides(k,'#c9a468')); k.box(-.35,1.72,.86,.16,.24,.16,'#ffcb82',{glow:1})};
  // 孤城的路邊：木柵欄、木箱、木桶、油燈、告示
  const fence=(k,x0,z0,x1,z1)=>{const l=Math.hypot(x1-x0,z1-z0), n=Math.max(1,Math.round(l/1.7)); for(let i=0;i<=n;i++) k.box(x0+(x1-x0)*i/n,0,z0+(z1-z0)*i/n,.13,1.15+R(-.08,.1),.13,C.wood); for(const y of [.42,.86]) k.beam([x0,y,z0],[x1,y+R(-.06,.06),z1],.09,'#8d6c50')};
  const crate=(k,x,z,s=.8,y=0,r=R(-.3,.3))=>k.at(x,y,z,r,1,()=>{k.box(0,0,0,s,s,s,'#a4825b'); for(const h of [0,s-.08]) k.box(0,h,0,s+.05,.09,s+.05,'#7d5f42'); for(const a of [-1,1]) for(const b of [-1,1]) k.box(a*(s/2-.03),0,b*(s/2-.03),.1,s,.1,'#7d5f42')});
  const barrel=(k,x,z)=>{k.cyl(x,0,z,.32,.95,'#8a6748'); k.cyl(x,.28,z,.37,.4,'#8a6748'); for(const y of [.2,.68]) k.cyl(x,y,z,.375,.06,'#514b45')};
  const oil=(k,x,z,r=0)=>k.at(x,0,z,r,1,()=>{k.box(0,0,0,.14,2.9,.14,C.wood); k.beam([0,2.75,0],[0,2.75,.62],.09,C.wood); k.beam([0,2.3,0],[0,2.72,.4],.07,C.wood); k.box(0,2.24,.55,.24,.34,.24,'#ffcb82',{glow:1}); k.box(0,2.58,.55,.32,.06,.32,'#3f3a35'); k.box(0,2.18,.55,.3,.06,.3,'#3f3a35'); k.lamp(0,2.3,.55,'#ffb25e',12,8,{halo:1.1})});
  const notice=(k,x,z)=>k.at(x,0,z,0,1,()=>{for(const q of [-.7,.7]) k.box(q,0,0,.12,2,.12,C.wood); k.box(0,.95,0,1.5,.85,.07,'#94714f'); k.gable(0,1.95,0,1.9,.3,.6,'#6b4f3a'); for(const [a,b,w,h] of [[-.4,1.1,.4,.55],[.1,1.2,.36,.45],[.48,1.05,.28,.4]]) k.box(a,b,.05,w,h,.02,LINEN)});
  // 土路：路緣是塌下去的土坡，路面有車轍、草和碎石
  const dirt=k=>{
    const n=34, up=Array.from({length:n+1},(_,i)=>[-H+i,11.05+R(-.05,.16)]), low=up.map(([x,z])=>[x,z+R(.2,.5)]), y=-KERB;
    k.area([[-H,8.4],[H,8.4],[H,10.9],[-H,10.9]],.05,C.earth); k.area([[H,10.8],...[...up].reverse(),[-H,10.8]],y,C.earth,KERB+.055,'#9b8763',[[H,10.8],...[...low].reverse(),[-H,10.8]]);
    for(const z of [12.95,15.1]) for(const q of [-.72,.72]) for(let i=0;i<n*2;i++){const x=-H+.25+i*.5; k.box(x,y,z+q+.1*Math.sin(x*.6+z),.52,.012,.2+R(0,.08),'#7f6b4b')}
    for(let i=0;i<90;i++) k.put(G.rock,R(-H+.2,H-.2),y+.02,R(11.5,16.8),R(.04,.12),R(.03,.07),R(.04,.11),pick(['#8a7a60','#b3a283','#77694f']));
    for(let i=0;i<46;i++){const x=R(-H+.4,H-.4), z=pick([14+R(-.25,.25),14+R(-.25,.25),16.75,R(10.75,11)]); for(let j=0;j<4;j++) k.put(G.cone,x+R(-.16,.16),(z<11?0:y)+.11,z+R(-.1,.1),.09,.24,.09,pick(LEAF),{rx:R(-.3,.3),rz:R(-.3,.3)})}
  };

  // 街屋：正面朝 +z，原點在正面地面中央
  const shop=(k,{w=4.6,d=8.5,n=3,top=pick(['tin','tank','tile','tank']),c=pick(WALL),lite=false}={})=>{
    const F=3.1, a=lite?.9:1.7, up=(n-1)*F, y1=n*F, s1=pick(SIGN), trim='#efe9dd'; if(!lite) k.spots.push({t:'eave',m:k.m,w,h:[F+.02,y1],z:.2,door:[0,w/2-.2,.02,-a+.08,2.42]});
    k.box(0,0,-(d+a)/2,w,F,d-a,'#a79d90'); k.box(0,0,-a+.03,w*.72,2.3,.06,pick(['#8d8a83','#6f7d7c','#7a5f4c'])); k.box(0,2.45,-a+.05,w*.86,.42,.08,s1,{glow:.75}); k.lamp(0,2.3,-a+.55,'#ffd9a6',3.4,5.5);
    for(const q of [-1,1]) k.box(q*(w/2-.2),0,-.24,.4,F,.46,c);
    if(n>1){k.box(0,F,-d/2,w,up,d,c); k.box(0,F-.32,-.02,w,.34,.14,trim)}
    for(let f=1;f<n;f++){
      const y=f*F, two=R(0,1)<.5; if(f>1) k.box(0,y-.08,.02,w+.02,.14,.12,trim);
      for(const q of two?[-.24,.24]:[0]){const ww=two?w*.33:w*.66; k.box(q*w,y+.85,.01,ww+.18,1.52,.08,trim); k.box(q*w,y+.94,.04,ww,1.34,.08,C.glass); if(!lite){k.box(q*w,y+.94,.075,.05,1.34,.06,trim); k.box(q*w,y+2.42,.28,ww+.2,.06,.62,pick(TIN),{rx:.25})}}
      if(!lite){
        const t=R(0,1); if(t<.35){k.box(0,y+.02,.42,w*.86,.1,.85,trim); k.box(0,y+.1,.82,w*.86,.7,.05,'#8b918e'); for(let i=0;i<4;i++) blob(k,(i-1.5)*w*.2,y+.82,.72,R(.18,.3),pick(LEAF),1)}
        else if(t<.7) k.box((two?0:.4)*w,y+.55,.22,.7,.5,.4,'#e4e1d8');
        for(const z of [-d*.3,-d*.7]) for(const q of [-1,1]){k.box(q*(w/2+.005),y+.95,z,.06,1.2,1.1,trim); k.box(q*(w/2+.02),y+1.03,z,.06,1.04,.94,C.glass)}
      }
    }
    if(!lite&&n>1&&R(0,1)<.7) k.box((w/2-.35)*pick([-1,1]),F+.35,.52,.16,Math.min(up-.5,3),.8,pick(SIGN),{glow:.7});
    if(top==='tile'||n===1){k.box(0,y1,-d/2,w,.12,d,trim); k.gable(0,y1+.1,-d/2,w+.1,1.5,d+.7,C.tile,{}); if(!lite) k.box(0,y1+1.5,-d/2,w+.16,.18,.3,'#94523c')}
    else{
      for(const [x,z,p,q] of [[0,-.08,w,.16],[0,-d+.08,w,.16],[-w/2+.08,-d/2,.16,d],[w/2-.08,-d/2,.16,d]]) k.box(x,y1,z,p,.75,q,c);
      k.box(0,y1,-d/2,w-.3,.06,d-.3,'#a89f92');
      if(top==='tin'){k.box(0,y1,-d*.6,w*.94,1.9,d*.68,'#c2beb3'); k.gable(0,y1+1.9,-d*.6,w+.1,.6,d*.74,pick(TIN))}
      else{k.box(-w*.18,y1,-d*.7,w*.5,2.2,d*.28,c); k.cyl(w*.24,y1+.5,-d*.45,.55,1.2,'#bfc5c5'); k.box(w*.24,y1,-d*.45,.9,.5,.9,C.steel); if(!lite){blob(k,-w*.2,y1+.5,-.9,.42,pick(LEAF)); blob(k,w*.1,y1+.45,-.8,.34,pick(LEAF))}}
    }
  };
  // 老房子：紅瓦斜屋頂
  const cottage=(k,{w=5,d=5,n=1,c=pick(['#d9cdb8','#c79a7e','#e2dacb','#b98a70']),lite=false,lantern=false}={})=>{
    const h=n*2.8; if(!lite) k.spots.push({t:'eave',m:k.m,w,h:[h-.05],z:.62,door:[-w*.16,.7,.06,.08,2.18]}); k.box(0,0,-d/2,w,h,d,c); k.box(0,0,-d/2,w+.1,.35,d+.1,'#aca291');
    k.box(-w*.16,0,.02,1.05,2.1,.08,C.wood); for(let f=0;f<n;f++){k.box(w*.25,f*2.8+.95,.02,1.2,1.1,.08,'#efe9dd'); k.box(w*.25,f*2.8+1.03,.05,1.02,.94,.08,C.glass); if(f) {k.box(-w*.2,f*2.8+.95,.02,1.2,1.1,.08,'#efe9dd'); k.box(-w*.2,f*2.8+1.03,.05,1.02,.94,.08,C.glass)}
      if(!lite){k.box(-w/2-.01,f*2.8+.95,-d/2,.08,1.1,1.1,'#efe9dd'); k.box(-w/2-.03,f*2.8+1.03,-d/2,.08,.94,.94,C.glass)}}
    k.gable(0,h,-d/2,w+.7,1.55,d+1.1,C.tile); k.box(0,h+1.46,-d/2,w+.76,.18,.3,'#94523c');
    if(n>1&&!lite) k.gable(0,2.55,.3,w*.96,.5,1.3,C.tile);
    if(lantern) for(let i=0;i<4;i++) k.put(G.ico,(i-1.5)*w*.24,2.25,.62,.2,.25,.2,'#c8412f');
  };
  // 廟：燕尾脊、曲線屋面
  const roof=(k,x,y,z,w,h,d,c=C.temple,c2='#bd7538')=>{
    const N=12, S=4, P=(u,t,s)=>[x+u*w/2,y+h*Math.pow(1-t,1.55)+h*.34*Math.pow(Math.abs(u),3),z+s*d/2*t];
    for(const s of [-1,1]) for(let i=0;i<N;i++) for(let j=0;j<S;j++){const a=-1+2*i/N,b=a+2/N,p=j/S,q=p+1/S, cc=i%2?c:c2; k.face([P(a,p,s),P(a,q,s),P(b,q,s)],cc); k.face([P(a,p,s),P(b,q,s),P(b,p,s)],cc)}
    for(const u of [-1,1]) for(let j=0;j<S;j++) k.face([P(u,j/S,1),P(u,(j+1)/S,1),P(u,(j+1)/S,-1)],'#b7683a'),k.face([P(u,j/S,1),P(u,(j+1)/S,-1),P(u,j/S,-1)],'#b7683a');
    for(let i=0;i<N;i++) k.beam(P(-1+2*i/N,0,1),P(-1+2*(i+1)/N,0,1),.3,C.ridge);
    for(const u of [-1,1]) k.beam(P(u,0,1),[x+u*(w/2+.55),y+h*1.34+.75,z],.2,C.ridge);
  };

  // 媽祖樓天后宮：前殿三開間、後殿較高，正面朝 +z，原點在正面臺階
  const mazu=k=>{
    const Y='#dba53c', Y2='#cd8f30', stone='#cbc5b9', gold='#b58b45', FIG=['#5f9a86','#d58f86','#e8e0cf','#6f93b0','#d9b452','#b8483c'];
    k.box(0,0,-5.3,9.6,.5,12.2,stone); k.box(0,0,1.1,4.4,.25,.8,'#bdb4a4');
    k.box(0,.5,-2.7,8.2,3.7,3.2,C.red); k.box(0,.5,-1.08,2,2.9,.08,'#3f2a27'); for(const q of [-1,1]){k.box(q*2.6,.5,-1.08,1.5,2.7,.08,'#6d2f29'); k.box(q*3.85,.5,.15,.75,3.7,.75,stone); k.cyl(q*1.55,.5,.15,.3,3.7,gold); k.put(G.ico,q*2.7,3.3,.2,.27,.32,.27,'#c8412f',{glow:1.3}); k.lamp(q*2.7,3.1,.7,'#ffb070',7,7,{halo:.8})} k.lamp(0,3.4,.5,'#ffd092',9,8); k.lamp(0,6.4,-4.6,'#ffb878',10,9);
    k.box(0,3.65,.15,8.4,.5,.5,C.ridge); k.box(0,3.35,.15,7,.3,.3,gold);
    k.box(0,.5,-8.6,8.6,5.2,5,C.red); k.box(0,.5,-5.2,8,3.2,2.2,'#93493d'); k.gable(0,3.7,-5.2,8.4,.7,2.2,Y2);
    for(const q of [-1,1]){k.box(q*4.31,.5,-8.6,.06,1.3,5,stone); k.box(q*4.11,.5,-2.7,.06,1.3,3.2,stone); k.put(G.cyl,q*4.32,3.6,-8.6,1.5,.08,1.5,C.ridge,{rz:PI/2})}
    k.box(0,.5,-11.12,8.6,1.3,.06,stone); for(const x of [-2.6,0,2.6]){k.box(x,2.5,-11.12,1.3,1.5,.06,stone); k.box(x,2.62,-11.15,1.06,1.26,.06,C.ridge)}
    for(const q of [-1,1]) roof(k,q*3.1,4.1,-1.5,3.6,1.1,5,Y,Y2); roof(k,0,4.5,-1.5,5,1.5,5.2,Y,Y2); roof(k,0,5.7,-8.6,10.2,2.2,7,Y,Y2);
    for(const [n,w,y,z] of [[11,4.4,6.2,-1.5],[19,8.6,8.1,-8.6]]) for(let i=0;i<n;i++){const u=i/(n-1)*2-1; k.put(G.rock,u*w/2,y+Math.abs(u)**3*.6+(1-Math.abs(u))*.35,z,R(.16,.26),R(.24,.48),R(.16,.24),pick(FIG),{ry:R(0,6)})}
    for(const q of [-1,1]) k.beam([q*.35,8.9,-8.6],[q*1.5,9.6,-8.6],.2,C.ridge); k.put(G.ico,0,9.1,-8.6,.3,.42,.3,'#d9b452');
    k.box(0,0,3.6,1.2,.7,.8,stone); k.cyl(0,.7,3.6,.42,.55,gold); for(const q of [-1,1]){k.box(q*2.9,0,1.9,.6,.7,.8,stone); k.put(G.rock,q*2.9,1.05,1.9,.3,.42,.36,'#b9b3a7')}
  };
  // 舊紡織廠：鋸齒屋頂、斑駁白牆，採光面朝 -z，原點在採光面牆腳中央
  const OLD='#d8d3c5', COPE='#918c81', STAIN=['#bdb6a7','#aaa394','#c9c3b4'];
  const stains=(k,x,z,l,h,n,side)=>{for(let i=0;i<n;i++){const a=R(-l/2,l/2)*.96, g=R(.5,h*.6), w=R(.12,.55); side?k.box(x,h-g,z+a,.03,g,w,pick(STAIN)):k.box(x+a,h-g,z,w,g,.03,pick(STAIN))}};
  const factory=(k,{w=20,n=4,p=5,h=4.6,t=2.3}={})=>{
    const d=n*p, L=Math.hypot(p,t), a=Math.atan2(t,p); k.box(0,0,d/2,w,h,d,OLD);
    for(let i=0;i<n;i++){
      const z=i*p; k.put(G.wedge,0,h,z+p/2,w,t,p,OLD); k.put(G.box,0,h+t/2+.1,z+p/2,w-.8,.14,L,pick(['#8f9691','#9b8a7b','#a3a39b']),{rx:a});
      k.box(0,h+.4,z-.03,w-1.4,t-.8,.08,PANE); for(let x=-w/2+1.6;x<w/2-1;x+=1.5) k.box(x,h+.4,z-.08,.1,t-.8,.06,COPE); k.box(0,h+t-.35,z-.05,w,.35,.4,COPE);
      for(const q of [-1,1]){const x=q*(w/2-.12); k.beam([x,h+t+.12,z],[x,h+.12,z+p],.36,COPE); k.box(x,h-.2,z+.1,.4,t+.3,.45,COPE)}
      k.box(w/2+.01,0,z+.1,.12,h,.5,'#c6c0b1'); k.box(w/2+.02,h-1.7,z+2.8,.06,.8,1.8,COPE); k.box(w/2+.04,h-1.6,z+2.8,.06,.6,1.6,C.dark);
    }
    for(let x=-w/2+2;x<w/2-1;x+=2.9){k.box(x,h-1.7,-.02,1.9,.85,.06,COPE); k.box(x,h-1.6,-.05,1.7,.65,.06,C.dark)}
    stains(k,w/2+.03,d/2,d,h,30,1); stains(k,0,-.03,w,h,26); k.box(w/2+.05,0,7.7,.08,3.1,3,'#8b7c69'); k.box(w/2-5,0,-.06,3.2,3,.08,'#7f8a83');
  };
  const tower=(k,x,z,s=1)=>k.at(x,0,z,.3,s,()=>{for(const a of [-1,1]) for(const b of [-1,1]) k.box(a,0,b,.4,4.4,.4,'#a19b8e'); k.box(0,2.1,0,2.3,.3,2.3,'#a19b8e'); k.box(0,4.4,0,3.2,.3,3.2,COPE); k.cyl(0,4.7,0,1.75,2.5,'#8a8478'); k.cyl(0,7.2,0,1.85,.18,COPE); for(let i=0;i<12;i++){const t=i*.52, g=R(.6,2); k.at(Math.cos(t)*1.7,7.2-g,Math.sin(t)*1.7,-t,1,()=>k.box(0,0,0,.1,g,R(.2,.5),pick(['#6f6a60','#9c9689'])))}});
  const vine=(k,x,z,y,n=4,s=1)=>{for(let i=0;i<n;i++) blob(k,x+R(-.7,.7)*s,y-R(0,1)*s,z+R(-.5,.5)*s,R(.3,.55)*s,pick(LEAF))};
  // 巷口的一層鐵皮老屋，正面朝 +z
  const shed=(k,x,z,r,w,c,s=1.05)=>k.at(x,0,z,r,s,()=>{k.box(0,0,-2.3,w,2.9,4.4,pick(WALL)); k.put(G.wedge,0,2.9,-2.3,w,.9,4.4,'#b7afa0'); k.put(G.box,0,3.22,-1.8,w+.3,.12,6.1,c,{rx:.2}); for(let q=-w/2+.4;q<w/2;q+=.7) k.put(G.box,q,3.3,-1.8,.08,.1,6.1,'#dfe3dc',{rx:.2}); k.box(-w*.2,0,.02,w*.42,2.2,.08,'#8d8a83'); k.box(w*.27,.9,.02,w*.3,1.2,.08,C.glass); for(const q of [-1,1]) k.cyl(q*(w/2-.1),0,1,.06,2.55,'#8a5f49'); pots(k,w*.27,.7,3)});

  // ---- 沿街 ----
  const street=(k,x0=-H,x1=H,m0=x0,m1=x1,e0=x0,e1=x1)=>{             // 人行道 x0–x1、標線 m0–m1、路緣石 e0–e1
    const n=Math.round((x1-x0)/1.6);
    k.box((x0+x1)/2,0,10,x1-x0,.05,2,C.walk); for(let i=1;i<n;i++) k.box(x0+(x1-x0)*i/n,.05,9.95,.05,.012,1.8,C.joint);
    k.box((e0+e1)/2,-KERB,10.96,e1-e0,KERB+.08,.2,C.kerb);
    for(let x=m0+1.125;x+2<=m1;x+=4.25) k.box(x+1,-KERB,14,2,.02,.13,C.mark);
    if(m1>m0) for(const z of [11.32,16.72]) k.box((m0+m1)/2,-KERB,z,m1-m0,.015,.1,C.mark);
    for(let x=m0+3;x<m1;x+=8.5){k.box(x,-KERB,11.12,.7,.02,.16,C.dark); if(R(0,1)<.6) k.cyl(x+R(1,5),-KERB,pick([13.1,15.1]),.36,.016,'#6d6963')}
  };
  const zebra=(k,x)=>{for(let i=0;i<8;i++) k.box(x,-KERB,11.6+i*.72,2.2,.022,.36,C.mark)};
  const PY=8.2, pole=(k,x,z,r=0)=>k.at(x,0,z,r,1,()=>{k.put(G.cone,0,PY/2+.2,0,.34,PY+.4,.34,'#a9a49b'); k.box(0,PY-.25,0,.12,.12,1.6,C.steel); k.box(0,PY-1.05,0,.1,.1,1.1,C.steel); k.cyl(.3,PY-2.3,0,.24,.8,'#a3aaa8')});
  // 電線：half＝只畫到跨距一半，另一半在隔壁方塊
  const wire=(k,[x0,z0],[x1,z1],half)=>{const n=12, L=Math.hypot(x1-x0,z1-z0), nx=-(z1-z0)/L, nz=(x1-x0)/L; for(const [o,h] of [[-.7,PY-.12],[.7,PY-.12],[0,PY-1]]){const P=t=>[x0+(x1-x0)*t+nx*o,h-5*t*(1-t),z0+(z1-z0)*t+nz*o]; for(let i=0;i<(half?n/2:n);i++) k.beam(P(i/n),P((i+1)/n),.045,'#4b4744')}};
  const lines=k=>{const a=[-8.5,10.55], b=[8.5,10.55]; pole(k,...a); pole(k,...b); wire(k,a,b); wire(k,a,[-25.5,10.55],1); wire(k,b,[25.5,10.55],1)};
  const slope=(cx,cz,r,a0,a1,q,ax=1)=>Array.from({length:23},(_,i)=>{const t=a0+(a1-a0)*i/22, f=r*(1+.05*Math.sin(3*t+q)+.035*Math.sin(8*t+2*q)); return [clamp(cx+Math.cos(t)*f*ax),clamp(cz+Math.sin(t)*f)]});
  const grid=(k,x0,x1,z0,z1,d)=>{for(let x=x0+d;x<x1;x+=d) k.box(x,.036,(z0+z1)/2,.05,.003,z1-z0,C.joint); for(let z=z0+d;z<z1;z+=d) k.box((x0+x1)/2,.036,z,x1-x0,.003,.05,C.joint)};
  const RISE=1.75, RING=[22.5,18,13.5,9];
  // 方塊上的支路（康樂街）：鋪在方塊頂面，沿三角基地的長邊走，過了尖端就是路口
  const pavers=(k,P,y,a,c,d=.42,l=2.6)=>{                              // 長條鋪面：沿 a 方向排，接縫錯開，只畫在多邊形 P 裡
    const u=[Math.cos(a),Math.sin(a)], T=P.map(([x,z])=>z*u[0]-x*u[1]), joint=(s0,s1,t0,t1)=>k.area([[s0,t0],[s1,t0],[s1,t1],[s0,t1]].map(([s,t])=>[s*u[0]-t*u[1],s*u[1]+t*u[0]]),y+.008,C.joint);
    k.area(P,y,c); let old=[];
    for(let t=Math.min(...T)+d;t<Math.max(...T);t+=d){
      const X=P.flatMap((p,i)=>{const j=(i+1)%P.length, q=P[j], w=(t-T[i])/(T[j]-T[i]); return (T[i]<t)===(T[j]<t)?[]:[mix(p[0],q[0],w)*u[0]+mix(p[1],q[1],w)*u[1]]}).sort((a,b)=>a-b);
      for(let i=0;i+1<X.length;i+=2){joint(X[i],X[i+1],t-.017,t+.017); for(let s=X[i]+R(.3,l);s<X[i+1];s+=l*R(.7,1.3)) if(old.some((o,j)=>j%2===0&&o<s&&s<old[j+1])) joint(s-.017,s+.017,t-d,t)}
      old=X;
    }
  };
  // 高層住宅塔樓：直條窗、樓板線、兩端陽台、屋突與水塔
  const highrise=(k,x,z,r,{w=22,d=17,n=22,c='#cdbca6',y=0})=>k.at(x,y,z,r,1,()=>{
    const F=3.2, h=n*F, trim='#ebe5d9'; k.box(0,0,0,w,h,d,c);
    for(const [q,a,b] of [[0,w,d],[PI,w,d],[PI/2,d,w],[-PI/2,d,w]]) k.at(0,0,0,q,1,()=>{
      const m=Math.round(a/4.6), e=a/m; for(let i=0;i<m;i++) k.box((i-(m-1)/2)*e,.6,b/2+.04,e*.6,h-1.6,.08,C.glass);
      for(let f=1;f<n;f++){k.box(0,f*F-.6,b/2+.06,a,1,.14,c); for(const s of [-1,1]) k.box(s*(m-1)/2*e,f*F-.15,b/2+.65,e*.9,1.1,1.2,trim)}
    });
    for(const p of [-1,1]) for(const q of [-1,1]) k.box(p*(w/2-.3),0,q*(d/2-.3),1.1,h+1.6,1.1,trim);
    k.box(0,h,0,w+.5,1,d+.5,trim); k.box(0,h+1,0,w*.52,4.4,d*.5,c); k.box(0,h+5.4,0,w*.57,.5,d*.56,trim); for(const q of [-1,1]) k.cyl(q*w*.13,h+5.9,0,1.3,2.2,C.steel);
  });
  const stripe=(k,[x0,z0],[x1,z1],c=C.yellow,w=.1)=>k.at((x0+x1)/2,.055,(z0+z1)/2,-Math.atan2(z1-z0,x1-x0),1,()=>k.box(0,0,0,Math.hypot(x1-x0,z1-z0),.012,w,c));
  const parked=(k,x,z,r,s)=>k.at(0,KERB+.05,0,0,1,()=>car(k,x,z,r,s));
  const TILT=.17;                                                     // 三角基地長邊的斜度

  // 孤城的地下：照剖面海報，地面是一片板，下面挖空，後面和右側是岩層；左側和臨街面敞開才看得到
  const cave=k=>{
    const F=-11.07, TOP=-.8, BOT=-14, N=26, S=W/N, at=i=>-H+i*S, flat=(x,z,x0,x1,z0,z1)=>Math.min(1,Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1))/3);
    const hs=Array.from({length:N+1},(_,i)=>Array.from({length:N+1},(_,j)=>{
      const x=at(i), z=at(j), a=x-12.6+.7*Math.sin(z*.55), b=-8.6-z+.8*Math.sin(x*.5+1), d=Math.max(a,b,(a+b)*.7+1)+R(-.35,.35);
      const bump=(.4*Math.sin(x*.7+z*.3)+.35*Math.sin(z*.9-x*.2)+R(-.15,.15))*flat(x,z,-2.6,11.6,-7,7.8);
      return i===N||j===0?TOP:Math.min(TOP,F+bump+(d>0?2.6*d+.5*Math.sin(d*3):0))}));
    const P=(i,j)=>[at(i),hs[i][j],at(j)], low=(i,j)=>[at(i),BOT,at(j)], ROCK=['#dedbd5','#cfccc5','#e6e3dd','#c2beb7'];
    for(let i=0;i<N;i++) for(let j=0;j<N;j++) for(const f of [[P(i,j),P(i,j+1),P(i+1,j+1)],[P(i,j),P(i+1,j+1),P(i+1,j)]]) k.face(f,pick(ROCK));
    for(let i=0;i<N;i++) for(const [a,b] of [[[0,i],[0,i+1]],[[i,N],[i+1,N]],[[N,i+1],[N,i]],[[i+1,0],[i,0]]]){k.face([P(...a),low(...a),low(...b)],'#d8d5cf'); k.face([P(...a),low(...b),P(...b)],'#d8d5cf')}
    for(let n=0;n<520;n++){                                          // 切面上的墨點
      const i=R(0,N), side=n%2, h=side?hs[Math.floor(i)][N]:hs[0][Math.floor(i)], h2=side?hs[Math.min(N,Math.floor(i)+1)][N]:hs[0][Math.min(N,Math.floor(i)+1)], y=R(BOT,Math.max(h,h2)), r=R(.03,.13)*(R(0,1)<.15?2:1);
      if(y>Math.min(h,h2)-.25) continue; k.put(G.rock,side?at(i):-H,y,side?H:at(i),side?r:.015,r,side?.015:r,pick(['#3b3a39','#6f6c68','#8f8c86']),{rough:.2});
    }
    for(const [x,z,r] of [[-13.5,13.4,1],[-11.4,8.6,.7],[-14.6,1.6,1.2],[-9,-5.6,.9],[-6.4,14.6,.6],[11.4,14.4,1],[8.8,15.6,.5],[-5.4,3.4,.5]]) k.put(G.rock,x,F+r*.25,z,r*1.2,r*.8,r,pick(ROCK),{rough:.12});
    // 鋼索把她拴在框架的四根立柱上；兩個看守的人用來看比例
    for(const [a,b] of [[[2.97,-7.98,1.6],[2.2,-6.9,2.6]],[[2.9,-8.65,-.3],[2.2,-7.4,-1.9]],[[5.63,-8.43,.07],[6.8,-7.2,2.6]],[[5.63,-8.43,.07],[6.8,-7.2,-1.9]]]) k.beam(a,b,.06,C.dark);
    k.at(-2.4,F,11.6,1.1,1,()=>trooper(k,'#2f2622')); k.at(-3.2,F,10.9,.7,1,()=>trooper(k,'#c9a468'));
  };
  // 通往地下樓梯的人孔，下面接到樓梯最上層的平台
  const hatch=(k,x,z)=>{const c='#e4e1da'; k.box(x,.02,z,1.2,.24,.8,'#2b2a28'); for(const s of [-1,1]){k.box(x+s*.66,0,z,.12,.4,1.04,c); k.box(x,0,z+s*.46,1.44,.4,.12,c); k.box(x+s*.24,-1.5,z,.06,2.7,.06,C.dark)} for(let y=-1.3;y<1.1;y+=.3) k.box(x,y,z,.48,.04,.04,C.dark)};

  // ---- 作品方塊的周邊（不碰到模型） ----
  const block={
    cube(k){                                                         // 荒地與岩壁，岩壁往右長進舊工廠旁的荒坡
      k.area(smooth([[-17,-17],[17,-17],[17,9],[6,8],[-4,9],[-17,8]]),.02,C.earth); k.area(smooth([[17,9],[17,-3],[9,-2],[3,3],[7,8]]),.04,C.lawn2); k.area(smooth([[-17,3],[-11,1],[-9,6],[-17,8]]),.04,C.lawn2);
      RING.forEach((r,i)=>{const top=[[17,-17],...slope(17,-17,r-.4,PI/2,PI,i+PI/2,1).map(([x,z])=>[17-(17-x)*[.13,.11,.09,.07][i],z])], bot=[[17,-17],...slope(17,-17,r+.3,PI/2,PI,i+PI/2,1).map(([x,z])=>[17-(17-x)*[.16,.13,.1,.08][i],z])]; k.area(top,i*RISE,i%2?C.rock:C.rock2,RISE,C.rock,bot)});
      for(const [x,z,r] of [[14,5,1.1],[12.8,5.6,.6],[15.6,7,.8],[-15,-5,1.2],[-15.8,-8,1.7],[-14.4,-14.6,1.4],[-9,-15,1.1],[9,-15,1.3],[-1,-15.2,.9],[-15.4,3.6,.7],[-12,-10.4,.8],[4.6,-10,1],[-4.6,-11.6,.6],[15.2,-13.4,1.9],[15.5,-10.6,1.5],[15.3,-7.8,1.8],[15.2,-4.6,1.4],[15.6,-1.8,1.5],[14.8,.8,1.2],[15.8,2.4,.9]]) rock(k,x,z,r); for(const [x,z,r,y] of [[16.2,-8.6,1.1,3.5],[16.3,-5,1,1.7],[16.4,-12.4,1.2,5.2],[16.3,0,.9,1.7]]) rock(k,x,z,r,y);
      for(const [x,z] of [[12.8,3.4],[15.5,3.4],[-15.6,1.6],[-6,7.8],[1.5,8.1],[-7.4,-9.6],[1.4,-12.6],[-13,-12.4]]) bush(k,x,z,.9); tree(k,15.4,6,1); tree(k,-15,7.9,.85); tree(k,13.2,8,.8); tree(k,-10.6,-13.4,1); tree(k,5.6,-13.6,.9);
      cave(k); hatch(k,10.3,7.2); hatch(k,-1.1,7.2);
      dirt(k); fence(k,-16.8,8.9,-12.2,8.9); fence(k,13.6,9,16.8,8.8); notice(k,4.6,8.5); oil(k,-10.6,8.7); oil(k,8.4,8.8); crate(k,12,8.6); crate(k,12.9,8.9,.7); crate(k,12.3,8.6,.6,.8); barrel(k,11.1,8.9); barrel(k,-4.9,8.8); barrel(k,-4.2,8.6);
      k.at(-13.9,0,9.7,.1,1,()=>horse(k,'#8a6546')); [[3.7,9.3,-1.4,'#3a2c22'],[5.3,9.4,-2,'#c9a468'],[-11.7,9.3,2.7,'#2f2622']].forEach(([x,z,r,c])=>k.at(x,.05,z,r,1,()=>trooper(k,c))); k.at(10.2,.05,9.2,-.4,1,()=>folk(k,'#7a4f45',true)); k.at(-5.6,.05,9.3,-.9,1,()=>folk(k,'#5f6b52',false));
    },
    crowd(k){                                                        // 三角基地夾在兩條路中間：後面是康樂街，過街是南紡舊工廠；前面是磚鋪的忠孝街
      k.area([[-17,-17],[17,-17],[17,9],[-17,9]],.02,C.pave); k.area([[-17,-17],[17,-17],[17,-15.6],[-17,-9.8]],.03,C.earth); k.area([[-17,-.9],[-15.6,-2.2],[17,1.6],[17,9],[-17,9]],.035,C.brick);
      k.area([[-16.5,-3.2],[16.8,1.2],[16.8,-9.7],[-16.2,-4.1]],.04,'#c3bba9');
      k.area([[-17,-1.4],[-16.8,-2.8],[-16.4,-4.4],[17,-10.1],[17,-14.7],[-17,-8.8]],.045,C.asphalt); stripe(k,[-17,-6.4],[17,-12.3]); stripe(k,[-17,-6.62],[17,-12.52]); stripe(k,[-16.2,-4.7],[17,-10.4],C.mark); stripe(k,[-17,-8.5],[17,-14.4],C.mark);
      k.at(-6.2,0,-13.8,-PI/2+TILT,1,()=>factory(k,{w:4.6,n:2,p:5.2})); wall(k,-5.4,-11.7,17,-15.5,3,OLD,COPE); tower(k,-2.2,-14.8,1); vine(k,-5.4,-11.8,4.6); for(const [x,z] of [[2,-12.9],[11.6,-14.6]]) vine(k,x,z,3.3); tree(k,4,-15.2,1); tree(k,9,-15.9,.8);
      parked(k,3,-9.2,TILT,1); parked(k,-8.6,-9.1,TILT+PI,1);
      for(let i=0;i<9;i++) k.box(-15+i*3.7,.035,5.2,.06,.012,7.4,'#a87e65');
      stall(k,-11.4,2.2,.1); stall(k,-7.4,2.5,-.06); stall(k,12.6,3.8,-.1);
      for(const x of [-15,-4,15.2]) tree(k,x,6.9,1.1); bench(k,3.4,6.4); bench(k,8,6.4); for(const [x,z] of [[-9.6,4.8],[-13,5],[1.5,3.4],[5,7.8],[14.6,2.6],[-14.6,-2.2],[-9.2,1],[4.4,2.2]]) person(k,x,z);
      scooter(k,9.6,9.7,.15); scooter(k,11,9.7,.1); post(k,-2,10.4); ebox(k,13.6,10.4); bike(k,-6.2,9.6,.1); lanterns(k,[-14.6,6.8],[-4.4,6.8],9,4.2); lamp(k,0,10.4); street(k); lines(k); k.ghost(()=>{car(k,-5,12.6,PI); moto(k,4.4,15.6,0);});
    },
    brush(k){                                                        // 公園
      k.area([[-17,-17],[17,-17],[17,9],[-17,9]],.02,C.lawn); k.area(smooth([[-17,2],[-9,3.4],[-3,3],[3,3.4],[8,1.6],[17,3.4],[17,6],[8,4.6],[4,6],[2.6,9],[-1.6,9],[-2,6],[-9,6],[-17,4.8]]),.04,C.pave); k.area(smooth([[-7.4,-12.4],[7.4,-12.4],[8,.4],[0,2.4],[-8,.2]]),.045,C.earth);
      for(const [x,z,s] of [[-13.8,-13.4,1.9],[-13.6,-5.6,1.5],[-14.4,-.6,1.2],[-7.4,-15.4,1.6],[-.6,-15.2,1.8],[6.4,-14.8,1.7],[13.6,-13.4,1.9],[12.4,-6.6,1.7],[14.4,-.6,1.5]]) tree(k,x,z,s);
      for(const [x,z] of [[-7,7.6],[-12,7.7],[6.4,7.6],[12,7.8],[15.4,7.6]]) bush(k,x,z,1.2); bench(k,-6,2.4,PI); bench(k,11,1.6,PI); lamp(k,-10,7.2); lamp(k,9.4,7.2); for(const [x,z] of [[-11,4.6],[12.6,4.4],[1,6.4],[-3.4,1.4],[5.8,-1],[-8,4.6]]) person(k,x,z); dog(k,-7.1,4.9,.4); bike(k,10.4,3.4,-.25,'#4f7f86',true); for(let i=0;i<3;i++) bike(k,4.4+i*.8,2.2,PI/2); board(k,3.6,8.2); ebox(k,14.6,10.4);
      const keep=seed; for(const r of [0,PI]) k.at(-.09,1.75,-6.3,r,1,()=>{wc(k,2.1,0); sink(k,1.702,1.519); tap(k,-1.44,2.114)}); seed=keep;   // 平面是點對稱，兩套設備對角各一；還原亂數，後面的東西才不會移位
      street(k); lines(k); k.ghost(()=>{car(k,6,15.4,0); moto(k,-4,12.5,PI);});
    },
    anemoi(k){                                                       // 地面照基地模：草地、灌木、臨路的弧形停車彎、右側斜的停車帶；人行道以外都是灰色鋪面
      pavers(k,[[-17,-17],[17,-17],[17,9],[-17,9]],.02,0,'#b9b6b0',.6,1.2); const curb=P=>P.slice(1).forEach(([x,z],i)=>k.beam([P[i][0],.07,P[i][1]],[x,.07,z],.12,'#4d4b48'));
      for(const P of [[[-17,-17],[-9.7,-17],[-10,-15.8],[-10.8,-13.9],[-12.2,-11.9],[-12.9,-10.8],[-13.9,-9.9],[-15.4,-9.4],[-16.5,-9.7],[-17,-10.3]],[[-2.4,-17],[-2.2,-16.3],[-2.6,-15.6],[-5.3,-14],[-6.4,-13],[-7.4,-11.9],[7.7,-11.9],[8.3,-13.6],[8.7,-15.3],[8.6,-17]],[[-17,-7.1],[-16.1,-6.3],[-16.4,-5.5],[-17,-5.3]],[[13.6,-16.7],[12.5,-14.5],[12,-12],[12.3,-10.2],[12.9,-8.6],[16.6,-10.4]],
        [[14.9,-4.4],[17,0],[17,9],[9.7,9],[9.7,6],[10,4],[11,2.5],[12.3,1.6],[13.9,.7],[14.8,-.5],[15.1,-2]],[[-12.2,3.6],[-6.9,3.6],[-8,4.4],[-9.5,4.9],[-12.2,5.1]],[[2.5,3.6],[7.8,3.6],[7.8,5.1],[5.3,4.9],[3.6,4.3]]]) k.area(P,.02,C.lawn,.07,'#8b8780');
      const bay=[[-10.9,9],[-10.9,6.8],[-7,5.6],[-5,4.3],[-2,3.9],[1.4,4.4],[3.3,5.9],[7,7.4],[7,9]]; k.area(bay,.045,'#a09c95'); curb(bay); k.area([[12.9,-8.6],[16.6,-10.4],[17,-9.6],[17,0],[14.9,-4.4]],.045,'#a09c95'); for(const x of [-8.1,3.2]) k.area([[x,8.9],[x+3.7,8.9],[x+3.7,11.06],[x,11.06]],.09,'#a09c95');
      k.at(-1.6,.05,6.7,.04,1,()=>{k.box(0,.38,0,5,.85,1.9,'#efeeea'); k.box(.25,1.23,0,4.1,.62,1.75,'#3f4a50'); k.box(.3,1.8,0,3.9,.1,1.7,'#efeeea'); for(const a of [-1.55,1.55]) for(const b of [-.85,.85]) k.put(G.cyl,a,.36,b,.72,.24,.72,'#2f2e2d',{rx:PI/2})}); parked(k,15.6,-6.4,-1.12,1);
      for(const [x,z,s] of [[-14.4,-14.6,1.8],[14.6,-13,1.5],[14.4,4.6,1.7],[-15,7,1.3],[3,-15,1.4]]) tree(k,x,z,s);
      for(const [x,z,s] of [[-11.4,4.3,1.1],[-10,4.2,.9],[-8.6,4,.7],[3.6,4,.7],[5,4.3,1],[6.6,4.3,1.1],[10.8,6.4,1],[12.4,3.4,.9],[16,1.6,1],[-16.6,-6.2,.7],[12.9,-10.4,1],[-4.6,-13.2,.9],[7.4,-13,.9]]) bush(k,x,z,s,.05); for(const [x,z] of [[-10.7,4.5],[-9.2,4.4],[4.4,4],[5.9,4.6],[11.6,5],[15,2.2]]) blob(k,x,.3,z,.34,'#d6b93c',.8);
      bench(k,8.4,7.2,0,1); for(let i=0;i<4;i++) bike(k,-15.6+i*.8,-1.6,PI/2); post(k,14,10.4); lamp(k,8.4,10.4); for(const [x,z] of [[-13.4,1.4],[-14.6,3.6],[8.9,1.4],[-12,8],[9.4,8.4]]) person(k,x,z); for(const [x,z] of [[-12.6,-4.4],[12.4,-3.8]]) person(k,x,z,1,3.74);
      street(k); lines(k); k.ghost(()=>{car(k,-12,12.6,PI); moto(k,9.5,15.5,0);});
    },
    bench(k){                                                        // 孔廟、泮池、作品、操場都照基地模的座標擺（公尺，X 向東、Y 向北），5 × 4 塊；北邊朝右，南門路在前
      k.area([[-85,-119],[85,-119],[85,9],[-85,9]],.1,C.lawn);
      k.at(0,0,-53,-PI/2,1,()=>{
        const p=([X,Y])=>[X-61,83.75-Y], A=(P,y,c,h,side)=>k.area(P.map(p),y,c,h,side), stone='#c9c2b4';
        const loop=(X,Y,w,h,n=12)=>{const q=h/2, l=w/2-q; return [1,-1].flatMap(m=>Array.from({length:n+1},(_,i)=>{const a=-PI/2+PI*i/n; return [X+m*(l+Math.cos(a)*q),Y+m*Math.sin(a)*q]}))};
        // 操場：外圈 79 × 42 公尺、內圈 69 × 32 公尺，北側是直線跑道
        A([[27,46],[104,46],[104,51],[27,51]],.2,C.brick); for(let i=0;i<5;i++){A(loop(65.7,30,78.6-i*2.3,41.8-i*2.3),.24+i*.08,i?C.mark:C.brick); if(i&&i<4) A(loop(65.7,30,78.2-i*2.3,41.4-i*2.3),.28+i*.08,C.brick)} A(loop(65.7,29.9,69.3,32.1),.68,C.lawn2);
        k.at(...((q)=>[q[0],.7,q[1]])(p([65.7,29.9])),0,1,()=>{for(const [x,z,w,d] of [[0,-12,48,.14],[0,12,48,.14],[-24,0,.14,24],[24,0,.14,24],[0,0,.14,24]]) k.box(x,0,z,w,.02,d,C.mark); k.put(G.ring,0,.01,0,6,6,.3,C.mark,{rx:PI/2}); for(const q of [-1,1]){for(const z of [-1.8,1.8]){k.cyl(q*24,0,z,.06,2,'#f1ede2'); k.beam([q*24,2,z],[q*25.2,0,z],.06,'#f1ede2')} k.box(q*24,1.94,0,.12,.12,3.7,'#f1ede2')}});
        // 泮池：半圓，直邊朝孔廟
        const half=(q,Y=70.04)=>Array.from({length:21},(_,i)=>{const a=PI+PI*i/20; return [67.67+Math.cos(a)*q,Y+Math.sin(a)*q]});
        A(half(13.3,70.6),.3,stone); A(half(12.25),.4,C.water); A(half(8.6,69),.46,'#67aca7'); half(12.8).forEach((q,i,a)=>{const [x,z]=p(q); k.box(x,.3,z,.35,1.2,.35,stone); if(i) k.beam([p(a[i-1])[0],1.2,p(a[i-1])[1]],[x,1.2,z],.22,stone)});
        const dry=k.dry; k.dry=true;                                  // 高 3 公尺的廟埕：廟裡不積雪
        A([[15,80],[55,80],[55,90],[80,90],[80,75],[121.9,75],[121.9,167.4],[37,167.4],[36,140],[20.4,115],[14,104.5],[10,96],[10,90],[15,90]],0,C.pave,3,'#b3aa9b');
        A([[40,90.5],[117.4,90.5],[117.4,95],[121.8,95],[121.8,167.3],[50,167.3],[50,109],[40,109]],3.1,'#c8ae95'); for(const [a,b,c,d] of [[47.4,61.9,103.2,108.8],[76,93,103.2,108.8],[88,106,118,126],[103,120.6,118,149],[88,106,146,166]]) A([[a,c],[b,c],[b,d],[a,d]],3.2,C.lawn);
        const at=(X,Y,ns,fn)=>{const [x,z]=p([X,Y]); k.at(x,3,z,ns?PI/2:0,1,fn)};
        const hl=(X0,X1,Y0,Y1,h,rise,ns)=>at((X0+X1)/2,(Y0+Y1)/2,ns,()=>{const w=ns?Y1-Y0:X1-X0, d=ns?X1-X0:Y1-Y0; k.box(0,0,0,w-1.4,h,d-1.8,C.red); k.box(0,0,0,w-.8,.5,d-1.2,stone); k.box(0,.5,d/2-.88,w*.3,h*.7,.12,'#6d2f29'); roof(k,0,h,0,w,rise,d)});
        for(const [a,b] of [[109.6,117.1],[157.1,167.4]]){hl(60.1,76.3,a,b,4.7,3); hl(50.1,60.1,a,b,4.2,2.7); hl(76.3,86.4,a,b,4.2,2.7)}
        hl(49.8,54.8,117.4,156.8,3.6,2.2,1); hl(81.6,86.5,117.4,156.8,3.6,2.2,1); hl(89.9,101.4,133.5,143.9,4.2,2.9); hl(92.6,98.7,127.5,133.5,3.6,2); hl(87.1,103.9,110.3,115.2,3.8,2.1);
        at(68.2,145,0,()=>{k.box(0,0,0,14.7,.9,14.6,stone); k.box(0,0,10.2,9.6,.65,5.8,stone); k.box(0,.9,0,11,4.8,11,C.red); k.box(0,.9,5.52,4,3.4,.12,'#6d2f29'); roof(k,0,5.4,0,15.1,1.9,15.1); k.box(0,6.4,0,9.4,1.6,9,C.red); roof(k,0,7.8,0,13,3.2,12.6)});
        at(112.4,156.3,0,()=>{k.box(0,0,0,9.4,.5,9.4,stone); [[3.4,.5,4],[2.7,5.4,2.8],[2,9.3,2.8]].forEach(([q,y,h])=>{k.cyl(0,y,0,q,h,'#e2d6c0'); k.put(G.cone,0,y+h+.6,0,q*3,1.3,q*3,C.temple)}); k.put(G.cone,0,13.6,0,2.6,1.6,2.6,C.temple); k.put(G.ico,0,14.7,0,.5,.7,.5,C.ridge)});
        for(const [X,Y,w] of [[118.7,84.7,5.4],[40.5,84.7,5.4],[53.2,98.4,4.6],[87.6,98.4,4.6]]) at(X,Y,1,()=>{for(const q of [-1,1]) k.box(q*w*.32,0,0,.5,3.6,.6,C.red); k.box(0,2.9,0,w*.8,.7,.4,C.ridge); roof(k,0,3.6,0,w,1.2,3.2)});
        k.at(0,3,0,0,1,()=>{const w=(a,b)=>wall(k,...p(a),...p(b),2.6); w([40,88.4],[40,109]); w([40,109],[50,109]); w([50,117],[50,157]); w([50,167.3],[121.7,167.3]); w([121.7,167.3],[121.7,95]); w([121.7,95],[117.6,95]); w([117.6,95],[117.6,88.4]); w([103.9,112.6],[121.7,112.6])});
        k.dry=dry;
        // 忠義國小旁的武德殿
        const [hx,hz]=p([10,142]); k.at(hx,0,hz,PI/2,1,()=>{k.box(0,0,0,25,1.3,17,stone); k.box(0,1.3,0,21,4.6,13,'#e4ddce'); for(let i=-3;i<4;i++) k.box(i*2.8,1.9,6.52,1.7,2.9,.1,C.glass); k.gable(0,5.9,0,24.5,5.2,17.5,'#7d8180'); k.box(0,10.9,0,24.8,.5,.7,'#666b6a')});
        for(const [X,Y,q] of [[29,155,2],[32,146,1.9],[31,133,2.1],[24,126,1.8],[41,124,1.8],[45,131,1.7],[33,101,1.9],[93,162,1.5],[107,140,1.6],[115,142,2],[104,123,1.9],[116,127,2],[112,120,1.7],[114,104,1.6]]) tree(k,...p([X,Y]),q,X<35&&Y>120?0:3);
        for(const [X,Y,q] of [[94,64,2],[103,68,1.9],[115,67,1.9],[112,46,2],[116,38,1.8],[113,30,2],[112,20,1.9],[116,12,1.8],[108,4.6,1.7],[98,3.4,1.6],[88,4,1.8],[79,3,1.6],[71,3.6,1.5],[44,3.4,1.6],[36,4,1.5],[29,4.4,1.5],[9.6,34,2],[10,25,2.1],[12,15.4,1.9],[7,8.6,2],[4,50,1.7],[3,64,1.8],[2,78,1.9],[4,92,1.8],[3,108,1.9]]) tree(k,...p([X,Y]),q);
        k.ghost(()=>{for(let i=0;i<10;i++){const a=i*.63+.2; person(k,...p([65.7+Math.cos(a)*36,30+Math.sin(a)*17.5]),1.1,.5)}}); let duo; for(let i=0;i<12;i++){const a=[R(56,112),R(91,108)], b=i%2, q=b?[duo[0]+.6,duo[1]-.6]:duo=a; person(k,...p(q),1,3.1,i%6>3?undefined:b?-2.36:.79,i%6>3?'photo':undefined)}   // 兩兩一起
        
      });
      street(k,-85,85); k.ghost(()=>{for(const [x,z,r] of [[-70,12.5,PI],[-31,12.5,PI],[10,12.5,PI],[58,12.5,PI],[-52,15.5,0],[-6,15.5,0],[35,15.5,0],[76,15.5,0]]) car(k,x,z,r);}); for(let x=-80;x<85;x+=10) if(x) tree(k,x,10.2,1.2); for(let x=-75;x<85;x+=30) lamp(k,x,10.4);
      stop(k,25,10.35); k.ghost(()=>{bus(k,27,12.65,PI);}); post(k,-37,10.5); ebox(k,-55,10.4); k.ghost(()=>{for(const [x,z,r] of [[-60,15.4,0],[-15,12.4,PI],[46,15.6,0]]) moto(k,x,z,r); bike(k,-24,9.7,PI,undefined,true); bike(k,66,9.7,0,undefined,true); for(let i=0;i<14;i++) person(k,R(-82,82),R(9.3,9.8));});
    },
    agkon(k){                                                        // 依 1F 平面圖（final/出圖印/plans-A3.pdf）：座標是圖上的點，北側巷道在後、龍山街和學校在右、南側兩棟既有建物在前；4 × 3 塊
      k.at(-8.5,0,-22.5,0,3.5,()=>{                                  // 1 單位＝3.5 公尺，畫完一起放大
      const s=1/3.5, m=.0303, q=(X,Y)=>[clamp((X-204.5)*m-H),(Y-166)*m-16.05], P=L=>L.flatMap((v,i)=>i%2?[]:[q(v,L[i+1])]), A=(L,y,c,h,side)=>k.area(P(L),y,c,h,side), light='#d9d1c2', warm='#c6baa6';
      k.area([[-17,-17.857],[21.857,-17.857],[21.857,9],[-17,9]],.01,C.pave); k.area([[-17,-17.857],[7.4,-17.857],[7.4,-16.05],[-17,-16.05]],.045,C.asphalt); stripe(k,[-16.8,-16.95],[7.2,-16.95],C.mark,.04);
      pavers(k,P([200,166,1007,166,1007,993,200,993]),.02,0,C.pave,.26,1.5);
      A([302.4,165,354.8,214.7,458.5,214.7,510.9,165],.045,C.asphalt); A([728,179,851,179,913,183,960,193,1007,212.5,1007,266,965,244,918,231,851,226,728,226],.045,C.asphalt); A([728,179,748,179,748,226,728,226],.05,'#35322f');
      for(const [a,b,c,d] of [[728,178,851,178],[728,227,851,227],[727,178,727,227]]) k.beam([q(a,b)[0],.16,q(a,b)[1]],[q(c,d)[0],.16,q(c,d)[1]],.14,light); stripe(k,q(760,202),q(851,202),C.mark,.05); stripe(k,q(851,202),q(940,214),C.mark,.05); stripe(k,q(940,214),q(1005,237),C.mark,.05);
      A([241,332,304,332,395.8,366.1,445.3,386.1,527,416,426.5,603.5,241,603.5],.04,C.lawn); A([841,227,851,226,918,231,965,244,972,247,972,603.5,764.4,603.5,669.4,446.6,686,372,741.8,357,836,330,906,330,906,295,841,295],.04,C.lawn); A([241,658,972,658,972,925,241,925],.04,C.lawn);
      pavers(k,P([764.4,603.5,669.4,446.6,664.2,427.9,660.6,428.9,647.7,382,632.6,386.1,589.3,314.8,570.6,314.9,522.3,411.8,527.4,416.2,509.7,463.6,498.6,459.4,426.5,603.5]),.05,-.07,light,.2,1.2);
      for(const [a,...L] of [[-21,240.7,442.8,280.8,489.8,240.9,503.3],[-21,366.2,420.9,346.5,459.1,302.4,442.1],[-26,286.6,490.9,290.2,435.8,254.7,452.6],[-66,863.8,394.7,839.6,452.6,883.6,454.7],[-88,1006.5,431,1006.5,386.9,965.9,406.2],[-30,342.1,462.5,294.3,442.5,291.2,492.1],[-5,374.1,415.3,383.3,457.8,350.2,460.9],[19,429.3,436.8,394.2,464.6,466.1,491.4,439,440.3],[-36,377.8,414.4,388.6,463,427.8,433],[74,870.9,398.6,886.9,448,924.3,444.2],[-88,945.1,396.4,944.3,454.8,996.6,428.7],[-66,832.9,458,813.6,417.2,859.2,395.9],[74,940.6,451.2,941.4,391.6,882.8,403.3],[-56,771.4,462.6,805.6,411.5,828.6,460],[-21,674.6,448.8,702.4,494,753.4,473.6,704.3,440.6],[19,442.8,438.6,494.2,457.8,474.6,496.5],[-14,701.4,427.7,704,437,757.1,472.7,757,412.4],[-56,762.1,466.4,762,422.9,798.7,411.6],[-14,757,412.4,701.4,427.7,686.2,372.3,741.8,357],[20,395.8,366.1,377.8,414.4,427.8,433,445.3,386.1]]) pavers(k,P(L),.055,a*PI/180,warm,.17,.9);
      A([648.3,551.1,598.2,468.5,577.1,470.5,537.9,549],.05,C.lawn,.13,light);
      for(const [X,Y,r] of [[265,359,40],[308,372,27],[352,384,42],[254,393,26],[356,482,26],[397,498,40],[323,520,42],[869,267,36],[907,275,23],[930,321,28],[915,362,42],[868,373,31],[827,385,28],[783,375,44],[771,491,39],[825,505,26],[739,516,28],[799,537,37],[847,545,42],[897,544,27],[588,501,38],[566,530,30],[613,531,24]]) if(['xmas','cny','mazu'].includes(FEST)&&Y>500&&X>560&&X<620) k.ghost(()=>tree(k,...q(X,Y),s*r/42,.18)); else tree(k,...q(X,Y),s*r/42,r===38||r===30&&X<600||r===24?.18:.04);
      for(const [X,Y,u] of [[298,690,1.35],[318,800,1.4],[300,890,1.3],[222,745,1.2],[222,850,1.2],[222,940,1.1],[530,700,1.4],[528,800,1.35],[530,890,1.3],[600,850,1.2],[940,700,1.4],[938,790,1.35],[940,880,1.3],[700,690,1.2],[800,688,1.1]]) tree(k,...q(X,Y),s*u*1.35);   // 現場老樹樹冠約 8 公尺
      for(let i=0;i<20;i++) person(k,...q(...pick([[R(500,690),R(560,650)],[R(250,960),R(612,650)],[R(210,236),R(340,640)],[R(560,620),R(400,455)],[R(520,920),R(935,985)]])),.3);
      for(const [X,Y,r] of [[388,200,0],[442,200,0],[812,190,PI]]) parked(k,...q(X,Y),r,s); parked(k,-9,-16.5,0,s);
      k.at(-17,0,-16.05,0,s,()=>{                                      // 既有建物：公尺，從基地西北角量起，尺寸照基地模
        const rows=(x,z,r,w,n,F,g,y0=1)=>k.at(x,0,z,r,1,()=>{const m=Math.round(w/3.6), e=w/m; for(let f=0;f<n;f++) for(let i=0;i<m;i++) k.box((i-(m-1)/2)*e,y0+f*F,0,e*.62,F*.5,.16,g)});
        // 銀座日式料理：臨崇善路的灰色立面、深色橫帶，後段是四層長棟
        const cream='#dcd3c2', dark='#3c3f42', teal='#6f9a98'; k.box(23.45,0,66.7,14.8,14.4,31,cream); k.box(23.45,14.4,66.7,15.1,.5,31.3,'#b9b79c'); k.box(23.45,14.9,60,8,2.6,9,cream); for(const z of [55,72,75.5]) k.cyl(27,14.9,z,1.1,2,C.steel);
        rows(16.02,66.7,PI/2,30,4,3.5,C.glass); rows(30.88,66.7,PI/2,30,4,3.5,C.glass); rows(23.45,51.2,0,13,4,3.5,C.glass);
        k.box(23.45,0,84.3,14.8,11.4,4.2,'#96958f'); for(const y of [3.6,7.3,11]) k.box(23.45,y,84.4,15.2,.8,4.8,dark); for(const x of [17.7,21.6,29]) for(const y of [4.7,8.4]) k.box(x,y,86.42,2,2.3,.12,teal); for(let i=0;i<5;i++) k.box(24.4+i*.55,0,86.5,.18,11,.3,dark); k.box(19,.3,86.42,4,2.4,.12,teal); k.box(28.4,.3,86.42,3.4,2.4,.12,teal); k.box(19,2.8,87,4.6,.15,1.3,dark);
        for(const x of [21.8,30.7]) k.box(x,11.8,84.3,.4,3.4,4.2,dark); k.box(26.2,14.9,84.3,9.4,.6,5,dark);
        // 東門派出所：前低後高，後棟屋頂鋪太陽能板
        const wall2='#e0d2b9'; k.box(59.95,0,70.3,25.6,7.2,21.8,wall2); k.box(59.95,7.2,70.3,26,.5,22.2,'#c9bca5'); k.box(59.95,7.7,68.2,16.7,6.7,14.4,wall2); k.box(59.95,14.4,68.2,17.2,.5,14.9,'#c9bca5'); for(let i=0;i<4;i++) k.box(59.95,15.6,62.6+i*3.7,15.6,.18,3.3,'#3b4654',{rx:.16}); for(const x of [53,67]) for(const z of [62.5,74]) k.cyl(x,14.9,z,.12,.9,C.steel);
        rows(59.95,81.24,0,24,2,3.4,C.glass); rows(47.12,70.3,PI/2,20,2,3.4,C.glass); rows(72.78,70.3,PI/2,20,2,3.4,C.glass); rows(59.95,59.36,0,24,2,3.4,C.glass); rows(59.95,75.44,0,15,2,3.2,C.glass,8.3); rows(51.56,68.2,PI/2,13,2,3.2,C.glass,8.3); rows(68.34,68.2,PI/2,13,2,3.2,C.glass,8.3); rows(59.95,60.96,0,15,2,3.2,C.glass,8.3);
        k.box(59.95,0,83,9,.3,3.6,'#c9bca5'); k.box(59.95,3.9,83.2,9.6,.6,4.2,'#c9bca5'); for(const x of [55.8,64.1]) k.box(x,.3,84.8,.6,3.6,.6,wall2); k.box(59.95,4.6,85.35,6.4,.9,.12,'#3d5f8c'); k.cyl(74.8,0,84.6,.09,9.5,C.steel); k.box(75.75,8,84.6,1.8,1.2,.06,C.red);
        for(const [x,z] of [[44.5,83.6],[69,84.4]]) car(k,x,z+0,PI/2,1,'#eceae4');
        // 龍山街、學校圍牆與兩棟教室（屋頂是太陽能板）
        k.area([[85.3,-6.3],[94.4,-6.3],[94.4,87.8],[85.3,87.8]],.16,C.asphalt); for(let i=0;i<11;i++) k.box(85.8+i*.8,.17,25.9,.4,.03,4,C.mark); for(let z=31;z<84;z+=5.4) k.box(93.2,.17,z,2.2,.03,.14,C.mark); for(let z=0;z<86;z+=6) if(Math.abs(z-26)>4) k.box(89.4,.17,z,.16,.03,3,C.mark);
        for(const [x,z] of [[93.2,33.7],[93.2,44.5],[93.2,49.9],[93.2,66.1],[87.4,14]]) k.at(x,.42,z,x>90?PI/2:-PI/2,1,()=>car(k,0,0,0,1));
        k.area([[99.6,-6.3],[136,-6.3],[136,87.6],[99.6,87.6]],.12,C.lawn); for(const z of [22,58]){k.box(127.5,.12,z,13,.06,24,C.brick); for(const [x,q,w,d] of [[127.5,z-11.4,12,.12],[127.5,z,12,.12],[127.5,z+11.4,12,.12],[121.5,z,.12,22.8],[133.5,z,.12,22.8]]) k.box(x,.19,q,w,.02,d,C.mark); for(const q of [-1,1]){k.cyl(127.5,.1,z+q*12.4,.1,3.4,C.steel); k.box(127.5,2.9,z+q*11.9,1.8,1.1,.08,'#e8e3d8')}} k.box(99.6,0,42,.35,1.5,90,'#cfc6b5');
        for(const [z0,z1,h] of [[-5.6,6.2,14.4],[7.8,75.8,18]]){const z=(z0+z1)/2, l=z1-z0, n=Math.round(h/3.6); k.box(111.2,0,z,13,h,l,'#d9cdb8'); for(let f=0;f<n;f++) for(const q of [-1,1]){k.box(111.2+q*6.52,f*3.6+1.1,z,.1,2.1,l-1.6,C.glass); k.box(111.2+q*6.9,f*3.6,z,.9,1,l,'#e8dfcf')} k.box(111.2,h,z,13.8,.5,l+.6,'#c9bca5'); for(let i=0,c=Math.max(1,Math.floor(l/8.4));i<c;i++) for(const q of [-1,1]) k.box(111.2+q*3.2,h+.9,z+(i-(c-1)/2)*8.4,6,.16,7.8,'#3b4654',{rz:q*-.1})}
        for(let i=0;i<14;i++) tree(k,102,1+i*6.3,R(.9,1.2)); for(const [x,z] of [[106,82],[113,82.6],[121,82],[130,81],[122,4],[130,2],[127,40],[133,41]]) tree(k,x,z,R(1.3,1.7));
      });
      });
      street(k,-68,68); k.area([[17.3,8.9],[26.4,8.9],[26.4,11.06],[17.3,11.06]],.17,C.asphalt); k.ghost(()=>{for(const [x,z,r] of [[-52,12.5,PI],[-14,12.5,PI],[40,12.5,PI],[-33,15.5,0],[5,15.5,0],[57,15.5,0]]) car(k,x,z,r);}); for(let x=-63;x<68;x+=10) if(x!==-23&&(x<14||x>29)) tree(k,x,10.2,1.2); for(const x of [-58,-18,12,42,62]) lamp(k,x,10.4);   // -23 是派出所車道
      stop(k,-28.6,10.35); k.ghost(()=>{bus(k,-31,12.65,PI,'#c98a3f');}); signal(k,27.2,10.6,0); zebra(k,28.8); zebra(k,15.2); post(k,-36.6,10.5); ebox(k,52,10.4); k.ghost(()=>{for(const [x,z,r] of [[-6,12.4,PI],[20,15.6,0],[-44,15.4,0]]) moto(k,x,z,r); bike(k,-10,9.7,PI,undefined,true);}); k.area([[48,6.8],[56,6.8],[56,9],[48,9]],.2,C.pave); for(let i=0;i<6;i++) k.at(49.2+i*1.1,.18,7.9,0,1,()=>dock(k,i===5)); k.ghost(()=>{for(let i=0;i<14;i++) person(k,R(-66,15),R(9.3,9.8));});
    }

  };
  // ---- 轉角方塊 ----
  const arc=(x,z,r,a,b,n=14)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n; return [x+Math.cos(t)*r,z+Math.sin(t)*r]}), band=(k,x,z,r,w,a,b,y,h,c)=>k.area([...arc(x,z,r-w/2,a,b),...arc(x,z,r+w/2,b,a)],y,c,h);   // 角度從 +x 轉向 +z
  const dashes=(k,x,z,r,a,b)=>{const n=Math.max(1,Math.round(r*Math.abs(b-a)/4.25)), s=(b-a)/n; for(let i=0;i<n;i++) band(k,x,z,r,.13,a+s*(i+.26),a+s*(i+.74),-KERB,.02,C.mark)};
  const inner=(k,id)=>{                                                // 內彎：馬路只有左前角，路緣是半徑 5 公尺的圓弧
    k.at(0,0,0,-PI/2,1,()=>street(k,9,H,H,H,H-1,H)); street(k,-H,-9,-H,-H,-H,1-H); k.box(-10,0,10,2,.05,2,C.walk);
    k.area([[-11,11],[-11,16],...arc(-16,16,5,0,-PI/2)],-KERB,C.walk,KERB+.05); band(k,-16,16,5,.2,0,-PI/2,-KERB,KERB+.08,C.kerb); band(k,-16,16,4.68,.1,0,-PI/2,-KERB,.015,C.mark);
    const q=BEND[id], r=Math.hypot(3+q,q), a=Math.asin(q/r); dashes(k,-H-q,H+q,r,-a,a-PI/2)};
  const outer=(k,x0=-H)=>{
    street(k,x0,8,x0,4.9); k.at(0,0,0,PI/2,1,()=>{street(k,-8,H,-4.9,H); k.box(-4.5,-KERB,12.7,.35,.02,2.4,C.mark)}); zebra(k,6.4); k.at(0,0,0,PI/2,1,()=>zebra(k,-6.4)); k.box(4.5,-KERB,15.3,.35,.02,2.4,C.mark); signal(k,8.7,10.3,0); signal(k,10.3,8.7,PI/2);
    k.area([[8,9],[9,9],[9,8],...arc(8,8,3,0,PI/2)],0,C.walk,.05); band(k,8,8,2.96,.2,0,PI/2,-KERB,KERB+.08,C.kerb); band(k,8,8,3.32,.1,0,PI/2,-KERB,.015,C.mark); band(k,8,8,8.72,.1,0,PI/2,-KERB,.015,C.mark); dashes(k,8,8,6,0,PI/2);
    const t=Math.acos(9/9.4); k.area([[H,H],...arc(8,8,9.4,PI/2-t,t)],-KERB,C.lawn2,KERB+.02); band(k,8,8,9.4,.2,t,PI/2-t,-KERB,KERB+.08,C.kerb); for(const [x,z,s] of [[15.9,15.9,.75],[14.8,16.4,.5],[16.4,14.7,.5],[13.4,16.6,.35],[16.6,13.4,.35]]) bush(k,x,z,s)};   // 外側剩下的角落是一小塊綠地
   // 外彎：街角在右前方，往左可以多接幾塊
  // 紅磚徒步巷：街屋門前到校園矮牆，x -9–17、z 9.3–17，巷口朝左
  const alley=k=>{
    const RED='#b9785f', STONE='#d3c7b4', y=.05; k.area([[-9,9.2],[17,9.2],[17,17],[-9,17]],y,RED); for(let i=0;i<=5;i++) k.box(-8.64+i*5.08,y,13.1,.34,.012,7.8,STONE); for(const z of [10.7,15.6]) k.box(4,y,z,26,.012,.22,STONE);
    for(let i=0;i<150;i++) k.box(R(-8.6,16.6),y,9.6+Math.floor(R(0,28))*.25,R(.4,.9),.008,.2,pick(['#ae6d55','#c4866c','#a9705a','#c08a72']));
    for(let i=0;i<5;i++) k.cyl(-8.55,y,10.2+i*1.35,.09,.85,C.dark);                                  // 巷口的車阻
    k.box(4.4,0,16.7,25.2,.55,.3,'#c9bda9'); for(let i=0;i<=8;i++){k.box(-8.2+i*3.15,0,16.7,.42,1.5,.42,'#b98d72'); k.box(-8.2+i*3.15,1.5,16.7,.54,.12,.54,STONE)} for(const h of [.8,1.25]) k.box(4.4,h,16.7,25.2,.06,.06,C.dark); for(let x=-7.8;x<17;x+=.45) k.box(x,.55,16.7,.04,.75,.04,C.dark);   // 校園矮牆
    for(const [x,s] of [[-5.6,1.05],[2,1.2],[9.6,1.1]]){k.box(x,y,14.6,2,.45,2,STONE); k.box(x,y+.4,14.6,1.6,.08,1.6,'#7d6b55'); tree(k,x,14.6,s,.4); for(const q of [-1,1]) k.box(x+q*1.25,y+.3,14.6,.5,.1,1.9,C.wood); }
    const table=(x,z,c)=>k.at(x,y,z,R(0,3),1,()=>{k.cyl(0,0,0,.04,2.3,C.dark); k.cyl(0,.7,0,.42,.05,'#efe9dd'); k.put(G.cone,0,2.4,0,2.3,.5,2.3,c); for(const q of [0,2.1,4.2]) k.at(Math.cos(q)*.8,0,Math.sin(q)*.8,-q,1,()=>{k.box(0,.42,0,.38,.05,.38,C.wood); k.box(.17,.45,0,.05,.42,.38,C.wood); k.box(0,0,0,.28,.42,.28,C.dark)})});
    table(-1.4,12,'#e8dfcb'); table(5.6,11.8,'#c8604a'); table(7.9,12.3,'#e8dfcb'); table(13.2,12,'#7fa08f');
    const P=[[-7.6,9.4],[-6.2,16.6],[-1,9.4],[1.2,16.6],[5.4,9.4],[7.6,16.6],[12,9.4],[14.6,16.6]]; for(const [x,z] of P) if(z>16) k.cyl(x,0,z,.05,4.4,C.dark);
    for(let i=1;i<P.length;i++){const [a,b]=[P[i-1],P[i]], at=t=>[a[0]+(b[0]-a[0])*t,4.3-3*t*(1-t),a[1]+(b[1]-a[1])*t], n=8; for(let j=0;j<n;j++) k.beam(at(j/n),at((j+1)/n),.03,C.dark); for(let j=1;j<n;j++){const [x,h,z]=at(j/n); if(PAINTED) PAINTED(k,x,h-.36,z); k.off=!!PAINTED; k.put(G.ico,x,h-.12,z,.11,.14,.11,'#ffe2ad',{glow:1.5}); k.off=false; if(!PAINTED&&j%2) k.lamp(x,h-.12,z,'#ffc67c',1.5,5,{halo:.45})}}   // 串燈
    for(const x of [-3.6,3.6,11.2]) pots(k,x,9.7,3); for(const x of [15,15.7]) bike(k,x,10.2,PI/2); k.at(15.3,y,14.4,0,1,()=>{k.box(0,0,0,2.2,.55,2.4,STONE); for(const [a,b] of [[-.5,-.6],[.5,.5],[-.3,.7],[.5,-.5]]) bush(k,a,b,.7,.5)});
    for(const [x,z] of [[-7,11.6],[-3.4,13],[-.6,12.8],[3.8,10.6],[4.8,12.4],[8.7,12.8],[11,12.2],[13.9,12.6]]) person(k,x,z,1,y); dog(k,-2.7,12.9,.8);
  };
  const BEND={crowd:1,bench:2};                                     // 內彎的車道弧線提早多少公尺開始轉，life.js 也用
  const corner={
    crowd(k){                                                        // 孤城 → 从眾：三角尖端正對的路口，康樂街一路開到方塊邊；工廠在過街那側，荒坡旁是一排老屋
      const O=-17, q=i=>i+PI/2, F=[.36,.31,.26,.21], sq=(P,f)=>P.map(([x,z])=>[O+(x-O)*f,z]);
      k.area([[-17,-17],[17,-17],[17,17],[-9,17],[-9,9],[-17,9]],.02,C.pave); k.area([[9.8,17],[17,17],[17,-17],[4,-17]],.03,C.earth); k.area([[-9,17],[1.2,17],[.2,9],[-1.4,7],[-9,7]],.035,C.brick);
      k.area(smooth([[-17,4],[-12,2],[-8.6,-6],[-8,-17],[-6.8,-17],[-7,2],[-9.6,5.6],[-17,8]]),.05,C.lawn2);
      k.area([[1.4,17],[8.8,17],[3,-17],[-2.8,-17]],.045,C.asphalt); stripe(k,[6.4,17],[.4,-17]); stripe(k,[6.62,17],[.62,-17]); stripe(k,[8.5,17],[2.7,-17],C.mark); stripe(k,[1,12.6],[-2.5,-17],C.mark); for(let i=0;i<7;i++) k.at(1.7+i*.86,.055,11.6+i*-.15,TILT,1,()=>k.box(0,0,0,.42,.012,2.4,C.mark));
      RING.forEach((r,i)=>k.area([[O,O],...sq(slope(O,O,r-.4,0,PI/2,q(i)),F[i])],i*RISE,[C.lawn2,C.lawn,C.lawn2,C.lawn][i],RISE,C.rock,[[O,O],...sq(slope(O,O,r+.3,0,PI/2,q(i)),F[i]+.04)]));
      for(const [x,z,u,y] of [[-15.4,-13.4,1.1,4],[-14.8,-8.6,.9,3],[-15.2,-4.2,.9,2],[-15,1.6,.9,1]]) tree(k,x,z,u,y*RISE);
      for(let i=0;i<18;i++){const j=i%4, t=R(.1,1.5), e=RING[j]-R(.8,1.6); (i%3?bush:rock)(k,O+Math.cos(t)*e*F[j],O+Math.sin(t)*e,R(.5,.9),(j+1)*RISE)}
      k.at(12.5,0,15,PI+TILT,1,()=>factory(k,{w:6.4,n:6,p:5.2})); wall(k,9.7,17,9.4,15.6,3,OLD,COPE); vine(k,9.2,14.8,4.7); vine(k,6.4,-1.6,4.8,5,1.1); tree(k,14.6,-6,1.3); tree(k,14.2,-13,1.4); tree(k,15.4,1.6,1);
      shed(k,-2.4,3.6,PI/2+TILT*.7,5,'#8fb3a4'); shed(k,-3.1,-2,PI/2+TILT*.7,4.8,'#a9a59b'); k.at(-3.8,0,-7.8,PI/2+TILT*.7,1.05,()=>cottage(k,{w:5,d:4})); shed(k,-4.3,-13.6,PI/2+TILT*.7,5,'#9db0b8');
      tree(k,-6.6,8.8,.9); for(const [x,z] of [[-8.4,3.4],[-8.8,-1],[-8.6,6.6]]) bush(k,x,z,.9); for(const [x,z] of [[-1.3,.8],[-1.9,-4.6],[-2.9,-10.6]]) k.at(x,0,z,PI/2+TILT*.7,1,()=>pots(k,0,0,2)); dog(k,-6.6,12.8,.5); k.ghost(()=>{moto(k,1.6,2,PI/2+TILT+PI);}); parked(k,7.4,6.4,PI/2+TILT,1); parked(k,5.2,-7,PI/2+TILT,1);
      scooter(k,-5.4,13.6,.3); scooter(k,-4,13.9,.36); for(const [x,z] of [[-9.6,8.6],[-9.2,3.6],[-2.6,11],[-1.4,14.6]]) person(k,x,z);
      inner(k,'crowd'); pole(k,-9.6,9.6,PI/4); wire(k,[-9.6,9.6],[-10.55,25.5],1);   // 電線只到這裡，結界另一邊沒有電
    },
    brush(k){                                                        // 从眾 → 馬桶刷：天后宮在忠孝街底，廟門沿三角基地的軸線對著尖端；康樂街從廟後面接回大路，另一邊是公園
      k.area([[-17,-17],[11,-17],...arc(8,8,3,0,PI/2),[-17,11]],.02,C.pave); k.area([[-17,1.6],[-13,.6],[-11.4,-1],[-6,-1],[-4,3],[-4,9],[-17,9]],.035,C.brick); k.area([[-17,-17],[9,-17],[9,-15.3],[-9,-15.3],[-17,-15]],.05,C.lawn);
      k.area([[-17,-10.1],[-9,-11],[11.05,-11],[11.05,-15],[-9,-15],[-17,-14.7]],.045,C.asphalt); stripe(k,[-17,-12.4],[-9,-13]); stripe(k,[-9,-13],[8.4,-13]);
      k.area([[-11.4,-9.6],[9,-9.6],[9,2.4],[-11.4,2.4]],.045,'#cfcbc1'); k.at(0,.012,0,0,1,()=>grid(k,-11.4,-6.6,-9.6,2.4,1.2)); {const dry=k.dry; k.dry=true; k.at(-6.4,.03,-3.52,-PI/2,1,()=>mazu(k)); k.dry=dry}
      for(const [x,z,s] of [[-15.4,-16.2,1],[-11,-16.4,.9],[-6.4,-16.3,1],[-1.6,-16.4,.85],[3.6,-16.3,.95],[6.4,6.9,1.15]]) tree(k,x,z,s); for(const [x,z] of [[8,3.8],[8.2,-10.2],[7.6,-16.2]]) bush(k,x,z,1);
      shed(k,-13.4,8.4,0,5,'#8fb3a4'); shed(k,-7.6,8.4,0,4.8,'#a9a59b'); k.at(-1.9,0,8.4,0,1,()=>cottage(k,{w:5,d:3.8}));
      for(const z of [-9,1.8]) k.cyl(-11,0,z,.06,4.7,C.dark); lanterns(k,[-11,-9],[-11,1.8],9,4.6,PAINTED); k.box(-9.4,.05,-6.6,.8,.8,1.8,C.red); for(let i=0;i<4;i++) k.put(G.ico,-9.4,.94,-7.2+i*.4,.14,.13,.14,pick(['#cf7d3a','#8fa55a','#e0c063'])); post(k,-5,10.4); pots(k,1.2,8.8,2); lamp(k,3.6,9.4); bench(k,3.6,5.6); scooter(k,-14.6,9.7,.2); scooter(k,-13.2,9.7,.12); for(const [x,z] of [[-13,-3.2],[-12.2,-6.4],[-9.8,-1.4],[-14.8,.6],[3,9.9],[9.8,-6]]) k.unless((TRAD||FEST==='eve'||FEST==='qixi')&&x<-12&&z<0||['duan','pudu'].includes(FEST)&&x<-9,()=>person(k,x,z)); k.unless(TRAD,()=>parked(k,-3.6,-11.9,0,1));
      outer(k); k.area([[8.8,-11],[11.06,-11],[11.06,-15],[8.8,-15]],.09,C.asphalt); pole(k,-8.5,10.55); pole(k,9.2,9.2,PI/4); pole(k,10.55,-8.5,PI/2); wire(k,[-8.5,10.55],[9.2,9.2]); wire(k,[9.2,9.2],[10.55,-8.5]); wire(k,[-8.5,10.55],[-25.5,10.55],1); wire(k,[10.55,-8.5],[10.55,-25.5],1); k.ghost(()=>{car(k,-2,12.6,PI);});
    },
    bench(k){                                                        // 有風的地方 → 壁上觀：公園樹林接到一排老街屋，門前是紅磚徒步巷，隔著校園矮牆就是操場
      k.area([[-17,-17],[17,-17],[17,17],[-9,17],[-9,9],[-17,9]],.02,C.pave); k.area(smooth([[-17,-17],[17,-17],[17,.6],[4,1],[-6,1.4],[-9.4,5],[-11,7],[-17,8]]),.035,C.lawn);
      k.area(smooth([[-17,6],[-13.6,1.6],[-8,-2.6],[0,-5.8],[6,-10.8],[8,-17],[10.8,-17],[8.6,-9.6],[1.6,-3.8],[-6.6,-.4],[-11.4,3.4],[-17,8.4]]),.05,C.pave);
      for(const [x,z,s] of [[-14,-13.6,1.9],[-7.6,-14.2,1.7],[-1,-13.4,1.8],[3.6,-14.8,1.5],[14,-13.6,1.9],[-14.2,-6.4,1.8],[-7.4,-7.4,1.7],[-14.6,.4,1.4],[13.6,-6.6,1.7],[8,-3.4,1.5]]) tree(k,x,z,s);
      for(const [x,z] of [[-10.6,-10.6],[-2.6,-9.4],[10.6,-10.4],[4.4,-1.4],[-10,.2],[15.4,-1.6]]) bush(k,x,z,1.1); bench(k,-10.6,1,.6); bench(k,1.4,-6.6,.5); lamp(k,-12.6,4.2); lamp(k,4.8,-6.4); for(const [x,z] of [[-14,5],[-6.8,-1.6],[2.4,-5.4],[7.6,-11.4],[-10,8]]) person(k,x,z);
      for(let i=0;i<5;i++) k.at(-6.1+i*5.08,0,9.3,0,1,()=>i===1?cottage(k,{w:5,d:6.6,n:2}):shop(k,{w:5.04,d:7.6,n:[3,2,2,4,3][i]}));
      alley(k);
      inner(k,'bench'); pole(k,-9.6,9.6,PI/4); wire(k,[-9.6,9.6],[-25.5,10.55],1);
    },
    agkon(k){                                                        // 壁上觀 → ΑΓΚΩΝ：基地西側的大空地，照設計前提蓋成高層密集住宅，沿街 3 塊；左邊是孔廟北側的路，後面是空地與基地之間的巷子。越靠近孔廟越低，才不會擋住作品
      const X=-85, lane=P=>k.area(P,.045,C.asphalt); k.area([[X,-17],[11,-17],...arc(8,8,3,0,PI/2),[X,11]],.02,C.pave);
      lane([[-83,-17],[-77,-17],[-77,9],[-83,9]]); lane([[X,-17],[9,-17],[9,-11.4],[X,-11.4]]); for(const x of [-80.1,-79.9]) stripe(k,[x,-11],[x,8.6]); for(let x=-74;x<6;x+=5) stripe(k,[x,-14.2],[x+2.4,-14.2],C.mark,.12);
      for(const [x,z,r] of [[-81.6,-3,-PI/2],[-78.4,4,PI/2],[-30,-12.6,0],[-3,-15.8,PI],[-58,-15.8,PI]]) parked(k,x,z,r,1);
      k.at(-67.6,0,-1,0,1,()=>{k.area(smooth([[-8.4,-9],[5,-9],[6,0],[5.4,8.6],[-8.4,8.6]]),.045,C.lawn); k.area(smooth([[-5,-4],[1.6,-4.6],[3.4,0],[0,3.4],[-4.6,2]]),.06,C.water); for(const [x,z,s] of [[-6,-7.4,1.6],[1,-7.6,1.5],[-6.6,5.6,1.7],[4,5.8,1.5]]) tree(k,x,z,s); bench(k,-1,6.2)});
      const mall=(x,z,w,d)=>k.at(x,0,z,0,1,()=>{k.box(0,0,0,w,8,d,'#c9c2b6'); for(const [q,a,b] of [[0,w,d],[PI,w,d],[PI/2,d,w],[-PI/2,d,w]]) k.at(0,0,0,q,1,()=>{const m=Math.round(a/5), e=a/m; k.box(0,3.5,b/2+.5,a+.6,.45,1.4,'#ebe5d9'); for(let i=0;i<m;i++){const u=(i-(m-1)/2)*e; k.box(u,.2,b/2+.05,e*.8,2.7,.1,C.glass); k.box(u,2.9,b/2+.12,e*.6,.55,.14,pick(SIGN),{glow:.8}); if(i%2) k.lamp(u,2.4,b/2+.7,'#ffd9a6',7,6.5); k.box(u,4.7,b/2+.05,e*.72,2.1,.1,C.glass)}}); k.box(0,8,0,w+.5,.9,d+.5,'#ebe5d9'); k.box(0,8.3,0,w-1,.65,d-1,C.lawn2)});   // 裙樓：沿街兩層店面
      mall(-47,-1.2,26,16.6); mall(-10.6,-1.2,36,16.6);
      highrise(k,-47,-1.4,0,{w:21,d:14,n:4,c:'#cbb69f',y:8}); highrise(k,-20.4,-1.4,0,{w:15,d:14,n:9,c:'#d6c8b2',y:8}); highrise(k,-1.2,-1.4,0,{w:15,d:14,n:19,c:'#c9bba6',y:8});
      for(const [x,z] of [[-31.3,5],[-31.3,-3]]) tree(k,x,z,1.1); for(let i=0;i<24;i++) person(k,...pick([[R(-76,8),R(9.3,9.8)],[R(9.3,9.8),R(-10,8)],[-31.3+R(-1.6,1.6),R(-9,8)]]));
      outer(k,X); k.area([[-83,8.8],[-77,8.8],[-77,11.06],[-83,11.06]],.09,C.asphalt); k.area([[8.8,-17],[11.06,-17],[11.06,-11.4],[8.8,-11.4]],.09,C.asphalt);
      for(let x=-73;x<8;x+=9) tree(k,x,10.2,1.2); for(const z of [-7,2]) tree(k,10.2,z,1.1); for(const x of [-68,-41,-14]) lamp(k,x,10.4); stop(k,-50.5,10.35); k.ghost(()=>{bus(k,-52,12.65,PI);}); post(k,-59.5,10.4); ebox(k,-24,10.4); for(let i=0;i<6;i++) k.at(-66+i*1.1,.02,8,0,1,()=>dock(k,i===5)); k.ghost(()=>{for(const [x,z,r] of [[-34,15.4,0],[-14,12.4,PI]]) moto(k,x,z,r); for(const [x,z,r] of [[-66,12.5,PI],[-22,12.5,PI],[-45,15.5,0],[-4,15.5,0],[12.5,-4,-PI/2]]) car(k,x,z,r);});
    }

  };
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide}); Object.assign(mat.userData,{snow:FEST==='xmas',flat:true});
  // 徽州魚燈：竹篾糊紙的大鯉魚，照歙縣瞻淇的實物——大圓眼、額頭寫「王」、紅鱗白邊、綠嘴、肚子下掛白布。長 L 公尺，頭朝 +x
  const tri=(k,P,c,glow=0)=>{const q=col(c), e=k.shine(c,glow,1,1,1); for(let i=2;i<P.length;i++) for(const w of [P[0],P[i-1],P[i]]){k.dot(v.set(...w).applyMatrix4(k.m),q,0,e)}};
  const redlamp=(k,x,y,z,r=.2,halo=true,c='#d8332a')=>{k.put(G.ico,x,y,z,r,r*.88,r,c,{glow:1.15}); for(const q of [-1,1]) k.box(x,y+q*r*.86-.02,z,r*.9,.05,r*.9,GOLD); k.box(x,y-r*1.75,z,.035,r*.85,.035,GOLD); if(halo) k.halo(x,y,z,'#ff6a3a',r*3.2)};
  // 普濟殿燈會的手繪圓燈籠：底色和花樣照順序輪流，每顆不同，下面掛一張紙籤
  const DYE=[['#f4ead2','#d8332a','#2f6fb5'],['#f2c33c','#d8332a','#f7f0df'],['#d8332a','#f2c33c','#f7f0df'],['#4f5fc4','#f7f0df','#f2c33c'],['#4fae5a','#f2e06a','#f7f0df'],['#8fd0e4','#f7f0df','#e2699a'],['#f7f0df','#e58a2c','#2a2622'],['#e27fa6','#f7f0df','#4fae5a'],['#f4ead2','#4fae5a','#e58a2c']];
  const DRAW=[(i,j)=>Math.abs(i-3)>1?0:j%4<2?1:2,i=>[0,1,0,2,0,1,0][i],(i,j)=>i<2||i>4?1:(i+j)%2?0:2,(i,j)=>(j+i)%6<2?1:(j+i)%6===3?2:0,(i,j)=>i>1&&i<5&&j%6<3?(i===3&&j%6===1?2:1):0];
  let nth=0; const PAINTED=FEST==='cny'?(k,x,y,z,r=.31)=>{const old=seed, n=nth++, D=DYE[n*4%9], f=DRAW[n*3%5], at=(i,j)=>{const a=i/7*PI, b=(j+n)/12*PI*2; return [x+Math.sin(a)*Math.cos(b)*r,y+Math.cos(a)*r*.86,z+Math.sin(a)*Math.sin(b)*r]};
    for(let i=0;i<7;i++) for(let j=0;j<12;j++) tri(k,[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)],D[f(i,j)],.92);
    k.box(x,y+r*.8,z,.02,.36-r*.8,.02,C.dark); k.box(x,y-r*.86-.3,z,.09,.28,.015,n%3?'#d8332a':'#e2b04a',{glow:.6}); if(n%2) k.halo(x,y,z,'#ffb469',r*2.2); if(n%2) k.lamp(x,y,z,'#ffcf9a',1.6,5); seed=old}:null;
  // 鹽水蜂炮的炮城：木架上一層層往外上仰的炮，頂上是小小的廟簷；長邊沿 z，兩面都射
  const fort=k=>{const w='#8a6a4a'; for(const z of [-1.8,0,1.8]){for(const q of [-.42,.42]) k.box(q,0,z,.09,2.75,.09,w); k.box(0,2.66,z,.95,.09,.09,w)} for(const q of [-.42,.42]) for(const y of [.12,2.66]) k.box(q,y,0,.09,.09,3.7,w);
    for(const q of [-1,1]) for(let i=0;i<7;i++) for(let j=0;j<6;j++){const z=(j-2.5)*.59+(j<3?-.03:.03), y=.48+i*.33, c=(i+j)%5===4?GOLD:j%2?'#d3245c':'#c4242a'; k.put(G.box,q*.4,y,z,.5,.2,.53,c,{rz:q*.42}); k.put(G.box,q*.635,y+.105,z,.012,.13,.46,'#f0b9a8',{rz:q*.42})}
    k.box(0,2.75,0,1.3,.1,4.1,GOLD); k.at(0,2.85,0,PI/2,1,()=>k.gable(0,0,0,4.3,.55,1.6,'#c4242a')); k.box(0,3.36,0,.1,.12,4.4,C.ridge); for(const z of [-2.2,2.2]) k.beam([0,3.42,z*.9],[0,3.7,z*1.12],.09,C.ridge);
    for(const q of [-1,1]){k.box(q*.68,2.4,0,.03,.34,1.5,'#7c1a1d'); for(let i=0;i<4;i++) k.box(q*.7,2.47,(i-1.5)*.34,.02,.2,.2,GOLD)}};
  const loft=(k,T,n,paint,out=1)=>{const at=(x,a)=>{let i=0; while(i<T.length-2&&x<T[i+1][0]) i++; const [p,q]=[T[i],T[i+1]], t=(p[0]-x)/(p[0]-q[0]), m=j=>p[j]+(q[j]-p[j])*t; return [x,m(3)+m(1)*out*Math.cos(a),m(2)*out*Math.sin(a)]};
    if(paint) for(let i=1;i<T.length;i++) for(let j=0;j<n;j++){const a=j/n*PI*2, b=(j+1)/n*PI*2, x=T[i-1][0], y=T[i][0]; tri(k,[at(x,a),at(x,b),at(y,b),at(y,a)],...paint(i,(a+b)/2))} return at};
  const fish=(k,L,rider=false)=>k.at(0,0,0,0,L/4,()=>{
    const RD='#e23c28', GR='#2f9457', WH='#fbeede', YE='#f6c545', B=[[1.05,.6,.46,0],[.6,.68,.5,0],[0,.64,.46,0],[-.6,.5,.36,.02],[-1.1,.32,.22,.06],[-1.5,.2,.1,.1]], F=[[2,.3,.3,-.04],[1.82,.54,.47,-.03],[1.55,.72,.6,0],[1.25,.75,.62,0],[1.08,.7,.56,0],[1,.64,.5,0]];
    loft(k,B,14,()=>[WH,.95]); const skin=loft(k,B,0,null,1.035);
    for(let i=0;i<13;i++) for(let j=0;j<13;j++){const a=(j+(i%2)*.5)/13*PI*2, x=1-i*.192, u=.182, d=.214; if(Math.abs(a-PI)<.52) continue; tri(k,[[0,-1],[0,1],[.6,.86],[1,0],[.6,-.86]].map(([p,q])=>skin(x-p*u,a+q*d)),(i+j)%5?RD:'#ee5a2c',1.1)}
    loft(k,F,16,(i,a)=>i===1?[GR,1]:i===5?[GR,.9]:i===2&&Math.cos(a)<-.1?['#46a866',1]:[RD,1.1]); tri(k,Array.from({length:12},(_,i)=>[2,-.04+Math.cos(i/6*PI)*.3,Math.sin(i/6*PI)*.3]),'#8e1f1c',1);
    k.put(G.ring,2,-.04,0,.6,.6,.8,YE,{ry:PI/2,glow:1}); for(const y of [.14,-.2]) for(let i=-2;i<3;i++) k.box(2.02,y,i*.09,.03,.08,.06,WH,{glow:1});
    for(const q of [-1,1]){[[.66,GR],[.54,WH],[.38,'#8cc75c'],[.25,'#141412']].forEach(([r,c],i)=>k.put(G.cyl,1.5,.17,q*(.57+i*.022),r,.09,r,c,{rx:PI/2,glow:i<3?1.05:0})); for(let i=0;i<5;i++){const a=i*PI*.4; k.put(G.ico,1.24+Math.cos(a)*.07,-.32+Math.sin(a)*.07,q*.56,.05,.05,.02,'#f59ab0',{glow:1})}   // 臉頰的荷花
      k.beam([1.92,.12,q*.2],[2.36,.36,q*.42],.025,C.wood); [YE,'#4a90c8',GR].forEach((c,i)=>k.box(2.36-i*.05,.1-i*.02,q*(.42+i*.03),.05,.24,.02,c));
      tri(k,[[.82,-.2,q*.46],[.3,-.42,q*.98],[.12,-.3,q*.86],[.3,-.26,q*.46]],RD,1); tri(k,[[.3,-.42,q*.98],[.02,-.42,q*1.06],[.12,-.3,q*.86]],GR,1);
      for(const [P,c] of [[[[-1.42,.1+q*.16,0],[-1.95,.1+q*.66,.06],[-1.78,.1+q*.12,0],[-1.5,.1,0]],RD],[[[-1.95,.1+q*.66,.06],[-2.12,.1+q*.72,.1],[-1.8,.1+q*.2,0]],GR]]) for(const z of [-.03,.03]) tri(k,P.map(([x,y,w])=>[x,y,w*q+z]),c,1)}
    k.box(1.4,.735,0,.44,.04,.46,YE,{glow:1}); for(const x of [1.55,1.4,1.25]) k.box(x,.77,0,.045,.02,.34,'#1d3a28'); k.box(1.4,.77,0,.32,.02,.045,'#1d3a28');                    // 王
    for(let i=0;i<5;i++){const x=.78-i*.42, y=skin(x,0)[1]; k.put(G.tip,x,y+.13,0,.2,.32,.12,i%2?GR:RD,{glow:.9}); [YE,'#4a90c8'].forEach((c,j)=>k.box(x-.1-j*.05,y+.16-j*.05,(j-.5)*.12,.2,.03,.05,c,{rz:.5}))}
    for(let i=0;i<11;i++) for(const q of [-1,1]){const x=.95-i*.2, [,y]=skin(x,PI); k.box(x,y-.3+(i%2)*.06,q*.2,.17,.36,.02,'#f4efe6',{glow:.5})}                                                // 垂下的白布
    if(rider) k.at(.1,.98,0,0,.36,()=>fish(k,4))});
  const porter=(k,add,x,z,pole,c='#2c2c32')=>{k.box(x,.78,z,.2,.6,.36,c); k.box(x,.84,z,.23,.1,.39,RED); k.put(G.ico,x+.01,1.56,z,.12,.15,.12,'#d9b092'); k.put(G.ico,x-.03,1.62,z,.13,.13,.135,'#26221f'); k.box(x,1.6,z,.27,.05,.28,RED);
    for(const q of [-1,1]){k.beam([x,1.32,z+q*.2],[x+.24,1.12+q*.12,z+q*.04],.1,c); add(q,.82,()=>{k.box(x,0,z+q*.09,.15,.84,.15,c); k.box(x+.05,0,z+q*.09,.25,.07,.14,'#3d3b39')},x)} if(pole) k.cyl(x+.25,.9,z,.028,pole-.9,'#a9824f')};
  // 舞獅：前後兩個人，獅被一節一節的毛邊
  const lion=(k,add,c,h=c)=>{
    const W2='#f6f0e4', T=[[.75,.4,.36,1.3],[.4,.42,.4,1.2],[0,.4,.38,1.12],[-.45,.4,.38,1.12],[-.9,.38,.36,1.1],[-1.25,.24,.24,1.05]]; loft(k,T,10,()=>[c,0]); const s=loft(k,T,0,null,1.06);
    for(let i=0;i<7;i++){const x=.62-i*.28; for(let j=0;j<9;j++){const a=(j-4)*.42, [,y,z]=s(x,a); k.put(G.rock,x,y,z,.12,.09,.12,i%2?GOLD:W2,{rough:.1})}} for(const q of [-1,1]) for(let i=0;i<8;i++) k.box(.6-i*.24,.62+(i%2)*.05,q*.37,.2,.5,.03,i%2?GOLD:c);
    k.put(G.ico,1.15,1.62,0,.46,.42,.48,h); k.put(G.ico,1.42,1.42,0,.3,.16,.4,GOLD); k.put(G.ico,1.38,1.2,0,.3,.1,.36,h); if(h!==c) for(let i=0;i<16;i++){const a=(i/15-.5)*4.2; k.beam([1,1.62+Math.cos(a)*.42,Math.sin(a)*.46],[.55-(i%3)*.12,1.5+Math.cos(a)*.62,Math.sin(a)*.78],.07,h)}   // 金獅陣：紅臉、紅鬃、金布身
    k.box(1.4,1.29,0,.42,.05,.56,W2); k.put(G.ico,1.2,1.02,0,.2,.2,.26,W2,{rough:.12}); k.put(G.tip,1.08,2.12,0,.16,.34,.16,GOLD); k.put(G.cyl,1.44,1.86,0,.2,.04,.2,'#dfe7ea',{rz:PI/2-.5});
    for(const q of [-1,1]){k.put(G.ico,1.45,1.7,q*.25,.14,.15,.14,W2); k.put(G.ico,1.55,1.71,q*.27,.07,.08,.08,'#141412'); k.put(G.ico,1.4,1.87,q*.26,.16,.06,.17,W2,{rough:.15}); k.put(G.ico,.98,1.86,q*.46,.15,.12,.1,GOLD);
      for(const x of [.55,-.8]) add(q*(x>0?1:-1),.78,()=>{k.box(x,.12,q*.14,.2,.66,.2,c); for(const y of [.2,.45]) k.box(x,y,q*.14,.25,.1,.25,W2); k.box(x+.05,0,q*.14,.32,.12,.2,GOLD)},x)}
    k.put(G.ico,-1.42,1.22,0,.2,.16,.14,W2,{rough:.15})};
  const rig=fn=>{const k=new Kit(), sw=[], hx=[], fill=(s,y,x)=>{while(hx.length<k.p.length/3){sw.push(s,y); hx.push(x)}}; k.at(0,-KERB,0,0,1,()=>fn(k,(s,y,draw,x=0)=>{fill(0,0,0); draw(); fill(s,y-KERB,x)})); fill(0,0,0);
    const g=k.mesh(mat).geometry; g.setAttribute('swing',new THREE.Float32BufferAttribute(sw,2)); g.setAttribute('hinge',new THREE.Float32BufferAttribute(hx,1)); return solo(g)};
  // 釋奠的人：清代服制，長袍、黑馬褂、黑帽（照臺南孔廟春祭的新聞照片）
  const robe=(k,c,coat='#24252b')=>{k.put(G.cone,0,.43,0,.5,.86,.44,c); k.box(0,.74,0,.25,.58,.4,coat); k.put(G.ico,.01,1.46,0,.12,.15,.12,'#d9b092'); k.put(G.cyl,-.01,1.58,0,.29,.13,.29,'#1c1c20'); k.put(G.ico,-.01,1.67,0,.05,.05,.05,'#d8332a')};
  // 做十六歲的孩子：狀元袍、狀元帽
  const crown=(k,x,y)=>{k.put(G.cyl,x,y,0,.29,.14,.29,'#1c1c20'); k.box(x-.07,y+.05,0,.13,.17,.22,'#1c1c20'); k.put(G.ico,x+.13,y+.05,0,.045,.045,.045,'#d8332a'); for(const q of [-1,1]){k.box(x-.07,y+.03,q*.27,.07,.03,.32,'#1c1c20'); k.box(x-.07,y+.025,q*.42,.075,.04,.06,GOLD)}};
  const scholar=(k,add,c)=>{k.put(G.cone,0,.43,0,.5,.86,.46,c); k.box(0,.76,0,.25,.6,.4,c); k.box(0,.86,0,.28,.09,.43,GOLD); k.put(G.ico,.14,1.14,0,.05,.1,.1,GOLD); k.put(G.ico,.01,1.47,0,.12,.15,.12,'#d9b092'); crown(k,-.01,1.6); for(const q of [-1,1]) add(q*.8,1.26,()=>k.box(0,.72,q*.25,.13,.58,.11,c))};
  // 會動的東西，都朝 +x、原點在地面；walker 的 swing 是手腳擺動的方向和關節高度
  const geo=fn=>{const k=new Kit(); fn(k); return solo(k.mesh(mat).geometry)};
  const join=(...L)=>{const g=new THREE.BufferGeometry(); for(const n in L[0].attributes){const p=L[0].attributes[n], r=new p.array.constructor(L.reduce((a,q)=>a+q.attributes[n].array.length,0)); let o=0; for(const q of L){r.set(q.attributes[n].array,o); o+=q.attributes[n].array.length} g.setAttribute(n,new THREE.BufferAttribute(r,p.itemSize,p.normalized))} return g};
  // 安平劍獅的面具，朝 +x、原點在頭的中心：咬劍由左而右是祈福，額頭寫王
  const swordlion=k=>{const c2='#f0d9a0'; k.put(G.ico,0,0,0,.29,.26,.29,'#2f7f78'); for(const q of [-1,1]) k.put(G.ico,.25,.06,q*.13,.045,.055,.045,'#1d1a18');
    for(let i=0;i<12;i++){const a=i/12*PI*2; k.put(G.ico,-.13,Math.cos(a)*.3,Math.sin(a)*.32,.11,.11,.11,i%2?'#c4242a':GOLD); if(i%2) k.put(G.ico,-.24,Math.cos(a)*.27,Math.sin(a)*.29,.12,.12,.12,'#a51f25')}
      k.put(G.ico,.25,-.07,0,.12,.09,.18,c2); k.put(G.ico,.36,-.02,0,.04,.035,.06,'#171412'); for(const q of [-1,1]) k.put(G.ico,.24,.13,q*.14,.05,.03,.09,GOLD); for(const y of [.17,.21,.25]) k.box(.225-(y-.17)*.9,y-.008,0,.03,.016,.09,GOLD); k.put(G.box,.19,.215,0,.03,.09,.016,GOLD,{rz:.75});
      k.box(.33,-.165,-.08,.03,.05,.8,'#d5dadc'); k.put(G.tip,.33,-.14,-.53,.05,.12,.03,'#d5dadc',{rx:-PI/2}); k.box(.33,-.2,.34,.06,.12,.05,GOLD); k.box(.33,-.17,.45,.045,.06,.18,'#80604a')};
  const actor={car:c=>geo(k=>car(k,0,0,0,1,c,true)), van:(gas,c)=>geo(k=>van(k,gas,c)), bus:c=>geo(k=>{bus(k,0,0,0,c); if(FEST==='xmas'){for(const q of [-1,1]) k.at(0,-KERB,0,q*PI/2,1,()=>wreath(k,0,1.02,5.56,.36)); for(let i=0;i<22;i++) for(const q of [-1,1]) bulb(k,-5.3+i*.505,2.62-KERB-.07*(i%2),q*1.26,i,.06)}}), moto:()=>geo(k=>{moto(k,0,0,0); k.box(.62,.5,0,.05,.12,.16,'#fff3d9',{glow:1}); k.box(-.72,.4,0,.05,.1,.2,'#d8261c',{glow:1})}), bike:c=>geo(k=>k.at(0,-KERB,0,0,1,()=>bike(k,0,0,0,c,true))),
    walker(top,leg,hair,run,fest){const k=new Kit(), sw=[], add=(s,y,fn)=>{fn(); while(sw.length<k.p.length/3*2) sw.push(s,y)};
      add(0,0,()=>{k.box(0,.78,0,.2,.6,.36,top); k.put(G.ico,.01,1.56,0,.12,.15,.12,'#d9b092'); k.put(G.ico,-.03,1.62,0,.13,.13,.135,hair);
        if(fest==='hat'){k.put(G.tip,-.05,1.86,0,.28,.36,.28,RED,{rz:.2}); k.put(G.cyl,-.02,1.7,0,.31,.08,.31,'#f1ede2'); k.put(G.ico,-.09,2,0,.055,.055,.055,'#f1ede2')} if(fest==='scarf'){k.put(G.cyl,0,1.4,0,.3,.11,.32,'#b3262b'); k.box(.12,1.02,.08,.05,.36,.1,'#b3262b'); k.box(.125,1.1,.08,.05,.07,.105,'#f1ede2')} if(fest?.long){k.box(-.09,1.32,0,.09,.32,.25,hair); k.put(G.cone,0,.6,0,.38,.6,.46,top)} if(fest?.[0]==='#'){k.beam([.08,1.05,.24],[-.12,2.35,.26],.014,'#d8d3c6'); k.put(G.ico,-.15,2.62,.26,.2,.25,.2,fest,{glow:.35})}});
      for(const q of [-1,1]){add(q,.82,()=>{k.box(0,0,q*.09,.15,.84,.15,leg); k.box(.05,0,q*.09,.25,.07,.14,'#3d3b39')}); if(fest?.side===q) add(0,0,()=>k.beam([0,1.32,q*.22],[.03,.87,q*.37],.09,top)); else if(fest?.bunch) add(0,0,()=>{k.beam([0,1.32,q*.23],[.05,1.05,q*.26],.09,top); k.beam([.05,1.05,q*.26],[.24,1.12,q*.2],.08,'#d9b092'); k.put(G.cone,.27,1.14,q*.2,.22,.3,.22,'#f3ead8',{rx:PI}); for(let i=0;i<6;i++) k.put(G.ico,.27+Math.cos(i*1.05)*.09*(i?1:0),1.34+(i?0:.05),q*.2+Math.sin(i*1.05)*.09*(i?1:0),.065,.065,.065,fest.bunch[i%fest.bunch.length])}); else if(fest?.lantern&&q>0) add(0,0,()=>{k.beam([0,1.32,.22],[.24,1.12,.24],.09,top); k.beam([.2,1.1,.24],[.72,1.42,.24],.025,'#c9a57c'); k.box(.72,1.18,.24,.012,.24,.012,'#4c4a48'); k.put(G.ico,.72,1.02,.24,.17,.19,.17,fest.lantern,{glow:1.35}); for(const y of [.84,1.18]) k.cyl(.72,y,.24,.07,.03,GOLD); k.box(.72,.66,.24,.05,.18,.05,'#d8332a')}); else if(fest?.stick&&q>0) add(1.1,1.34,()=>{k.beam([0,1.34,.23],[.13,1.76,.27],.1,top); k.put(G.box,.19,1.98,.28,.05,.46,.05,fest.stick,{rz:-.25,glow:1.6})}); else add(-q*.8,1.34,()=>k.box(0,.8,q*.23,.1,.56,.09,run?'#d9b092':top))}
      const g=k.mesh(mat).geometry; g.setAttribute('swing',new THREE.Float32BufferAttribute(sw,2)); return solo(g)},
    // 七夕：牽手的情侶（一個拿花）、鑽神桌和繞圈的孩子、旁邊的家人
    couple(i){const [a,b,f]=[[['#4f6f86','#3f4448','#2f2b28'],['#d9808c','#d9b092','#3a2c22'],['#d8332a','#e2699a','#c4242a']],[['#e6e1d6','#4c5b68','#26221f'],['#8c6f9c','#e6e1d6','#4b3a2e'],['#f2b92c','#f7f0df','#e2943a']],[['#74806a','#33363a','#3a2c22'],['#f1e6d2','#b8483c','#26221f'],['#f7f0df','#e2699a','#f7f0df']]][i], B=actor.walker(...b,false,{side:-1,long:true,bunch:f}).translate(0,0,.35); const w=B.attributes.swing.array; for(let j=0;j<w.length;j+=2) w[j]*=-1; return join(actor.walker(...a,false,{side:1}).translate(0,0,-.35),B)},
    // 中秋：大人帶兩個提燈籠的小孩
    lantern(i){const kid=(c,l,s,x,z)=>{const g=actor.walker(...c,false,{lantern:l}).scale(s,s,s).translate(x,0,z), w=g.attributes.swing.array; for(let j=1;j<w.length;j+=2) w[j]*=s; return g}; return i?join(actor.walker('#8c6f5c','#3f4448','#2f2b28').translate(-.2,0,-.42),kid(['#e6e1d6','#4f6f86','#26221f'],'#ff5a3c',.64,.15,.3),kid(['#d9a53a','#6b5f50','#3a2c22'],'#ffc24a',.72,-.75,.25)):join(actor.walker('#5f7f69','#4c5b68','#3a2c22',false,{long:true}).translate(-.2,0,.42),kid(['#d9808c','#f1e6d2','#26221f'],'#ffb23c',.7,.2,-.3),kid(['#4f7f86','#33363a','#2f2622'],'#ff6a48',.6,-.7,-.2))},
    scholar:c=>rig((k,add)=>scholar(k,add,c)),
    crawler:c=>rig((k,add)=>{k.box(-.02,.36,0,.6,.24,.34,c); k.box(-.34,.2,0,.3,.36,.38,c); k.box(-.1,.35,0,.1,.26,.37,GOLD); k.put(G.ico,.4,.54,0,.13,.13,.12,'#d9b092'); crown(k,.42,.68); for(const q of [-1,1]){add(q*.6,.5,()=>k.beam([.24,.5,q*.15],[.32,.04,q*.16],.1,c),.24); add(-q*.5,.34,()=>k.box(-.56,.03,q*.11,.42,.13,.14,'#3f4448'),-.36)}}),
    rite:()=>geo(k=>{for(const q of [-1,1]) person(k,q*.74,1.62,1,0,-q*PI/2,'hold'); pagoda(k,0,1.38,1.62,.4); const kid=(x,z,r,c)=>k.at(x,0,z,r,.94,()=>scholar(k,(s,y,f)=>f(),c));
      person(k,.35,4.5,1,0,PI,'photo'); person(k,-.6,4.7,1,0,2.9,'phone'); person(k,-3.1,1.2,1,0,1.7,'photo'); person(k,-3.05,-1,1,0,1.3,'fold'); kid(1.5,4.6,2.1,'#c4242a'); person(k,2.1,4.9,1,0,-2.6,''); kid(2.6,4.1,2.4,'#d9577f'); person(k,3.1,4.5,1,0,-2.4,'bag'); kid(3,2.7,2.9,'#c4242a')}),
    watcher:c=>geo(k=>k.at(0,-KERB,0,PI/2,1,()=>{k.box(0,0,.18,.4,.15,.56,'#4b5560'); k.put(G.cone,0,.4,-.06,.56,.62,.44,c); k.box(0,.42,.22,.12,.11,.1,'#f1ece0'); k.put(G.ico,0,.84,-.02,.12,.15,.12,SKIN); k.put(G.ico,0,.9,-.05,.14,.13,.14,'#2c2622')})), looker:()=>geo(k=>k.at(0,-KERB,0,PI/2,1,()=>person(k,0,0,1,0,0,'photo'))),
    log:()=>geo(k=>{k.put(G.cyl,0,0,1.15,.24,2.1,.24,'#8a6748',{rx:PI/2}); for(const z of [.13,2.15]) k.put(G.cyl,0,0,z,.27,.09,.27,'#b79a55',{rx:PI/2}); for(const [z,q] of [[.55,0],[1.75,0]]) k.beam([0,.1,z],[0,.8,z+q],.03,'#d8c9a8'); k.beam([0,0,2.1],[.5,-.35,2.6],.03,'#d8c9a8')}),
    // 農曆新年的隊伍：大小魚燈、燈籠竿、鑼鼓、舞獅
    fish:(L,men)=>rig((k,add)=>{const s=L/4; k.at(0,L>5?3.5:2.95,0,0,1,()=>fish(k,L)); for(let i=0;i<men;i++) for(const z of L>5?[-.5,.5]:[0]) porter(k,add,(men>1?.5-i/(men-1):0)*L*.62-.1,z,L>5?2.3:2.4)}),
    lamps:()=>rig((k,add)=>{for(const z of [-.7,.7]){porter(k,add,0,z,4.3); k.box(.45,4.25,z,.6,.04,.04,C.wood); for(let i=0;i<4;i++) redlamp(k,.68,3.9-i*.52,z,.2)} porter(k,add,1.6,0,3.9); k.box(1.35,2.5,0,.03,1.4,.72,'#f0c14a',{glow:.5}); for(let i=0;i<4;i++) for(const q of [-1,1]) k.box(1.35+q*.02,2.62+i*.31,0,.012,.2,.3,RED)}),
    drum:()=>rig((k,add)=>{for(const z of [-.6,.6]) porter(k,add,-.6,z,0); porter(k,add,.9,0,0); k.put(G.cyl,.15,1.05,0,1,.62,1,RED); for(const y of [.72,1.38]) k.put(G.cyl,.15,y,0,1.04,.06,1.04,y>1?'#efe4cc':GOLD); k.put(G.cyl,1.2,1.25,.1,.46,.05,.46,GOLD,{rx:PI/2})}),
    lion:c=>rig((k,add)=>lion(k,add,c)),
    goldlion:()=>rig((k,add)=>lion(k,add,'#c79a4e','#c4242a')),
    guards:n=>rig((k,add)=>{for(let i=0;i<6;i++){const x=1.2-Math.floor(i/2)*1.2+(i%2)*.3, z=i%2?.62:-.62, y=1.25; porter(k,add,x,z,0,'#f1eee6'); k.box(x,.9,z,.23,.46,.3,'#2f8a55'); k.box(x,1.6,z,.28,.06,.29,'#2f8a55');
      if((i+n)%3===0) k.beam([x-.35,.75,z+.1],[x+.75,2.35,z-.05],.045,'#a9824f'); else if((i+n)%3===1){k.beam([x+.2,1.1,z+.15],[x+.45,1.75,z+.2],.05,'#80604a'); k.beam([x+.45,1.75,z+.2],[x+.7,2.25,z+.25],.09,'#cfd6d8')} else {k.put(G.cyl,x+.32,y-.05,z,.62,.05,.62,'#c4242a',{rz:PI/2}); k.put(G.cyl,x+.35,y-.05,z,.3,.05,.3,GOLD,{rz:PI/2})}}}),
    // 蜈蚣陣：一節 2 公尺，平台上坐著扮神將的孩子，外側的人扛；part 是頭、身、尾
    centi:(part,i=0)=>rig((k,add)=>{const V2='#8e1f4f', TRIM=[GOLD,'#3f8a5c','#f1ece0','#d8332a'], ROBE=[['#2f6fb5','#f2c33c'],['#d8332a','#f1ece0'],['#3f8a5c','#e2699a'],['#e58a2c','#2f6fb5']][i];
      for(const q of [-1,1]) porter(k,add,q*.5,q*.72,0,V2); k.box(0,1.22,0,2.02,.1,.86,'#80604a');
      for(const q of [-1,1]){k.box(0,.74,q*.45,2.02,.52,.03,V2); k.box(0,1.2,q*.46,2.02,.07,.04,GOLD); for(const x of [-.6,0,.6]) k.put(G.cyl,x,1,q*.47,.24,.03,.24,GOLD,{rx:PI/2}); for(let j=0;j<8;j++) k.put(G.tip,-.88+j*.25,.67,q*.45,.24,.2,.04,TRIM[j%4],{rx:PI})}
      if(part==='head'){k.put(G.ico,.95,1.62,0,.62,.46,.5,'#d8332a'); k.put(G.ico,1.38,1.45,0,.36,.2,.4,GOLD); k.put(G.ico,1.3,1.22,0,.36,.1,.36,'#d8332a'); k.box(1.62,1.24,0,.5,.03,.16,'#e2699a'); for(let j=0;j<5;j++) k.put(G.ico,.7-j*.2,2.05-j*.05,0,.13,.15,.13,['#e2699a',GOLD,'#4fa0b8'][j%3]);
        for(const q of [-1,1]){k.put(G.ico,1.18,1.88,q*.3,.17,.19,.17,'#f6f0e4'); k.put(G.ico,1.3,1.9,q*.33,.08,.1,.09,'#141412'); k.beam([.8,1.95,q*.3],[.35,2.6,q*.5],.08,GOLD); k.beam([1.45,1.6,q*.3],[2.1,2.3,q*.75],.035,'#3f8a5c'); k.put(G.ico,2.1,2.32,q*.75,.09,.09,.09,'#d8332a'); for(let j=0;j<4;j++) k.put(G.tip,1.2+j*.13,1.3,q*.3,.08,.16,.08,'#f6f0e4')}}
      else if(part==='tail') for(let j=0;j<5;j++){const x=.4-j*.42, y=1.5+j*j*.07, r=.42-j*.06; k.put(G.ico,x,y,0,.32,r,r,j%2?GOLD:'#d8332a'); if(j===4) for(const q of [-1,0,1]) k.beam([x-.1,y,q*.05],[x-.75,y+.55,q*.4],.07,['#3f8a5c',GOLD,'#e2699a'][q+1])}
      else {k.put(G.cone,0,1.56,0,.56,.62,.5,ROBE[0]); k.put(G.cyl,0,1.62,0,.42,.08,.4,ROBE[1]); for(const q of [-1,1]) k.beam([0,1.75,q*.16],[.26,1.52,q*.12],.1,ROBE[0]); k.put(G.ico,.02,2,0,.14,.16,.14,'#e8c4a4'); k.put(G.cyl,0,2.14,0,.36,.09,.36,GOLD); for(let j=0;j<7;j++){const a=j*.9; k.put(G.ico,Math.cos(a)*.16,2.24,Math.sin(a)*.16,.07,.08,.07,[ROBE[1],'#e2699a','#4fa0b8'][j%3])}
        for(const q of [-1.5,-.5,.5,1.5]){k.beam([-.16,1.7,q*.05],[-.3,2.42,q*.2],.02,'#a9824f'); tri(k,[[-.3,2.42,q*.2],[-.24,2.12,q*.15],[-.56,2.24,q*.2]],TRIM[Math.floor(q+2)])}
        if(i%2===0){k.cyl(-.55,1.3,0,.02,1.55,'#a9824f'); k.put(G.tip,-.55,2.92,0,1.25,.26,1.25,'#e2559b'); k.put(G.cyl,-.55,2.78,0,1.27,.1,1.27,'#f2a9c8')}}}),
    yi:()=>rig((k,add)=>{const Z='#24252b'; robe(k,'#f5f1e8'); add(1.15,1.24,()=>{k.beam([0,1.24,.2],[.36,1.16,.14],.12,Z); k.beam([.36,1.02,.14],[.42,1.36,.15],.05,'#b3262b'); [['#8a4f26',1.36,1.74],['#d08a34',1.74,2.08],['#f0cf8a',2.08,2.36]].forEach(([c,a,b],i)=>k.beam([.42+(a-1.36)*.2,a,.15+(a-1.36)*.12],[.42+(b-1.36)*.2,b,.15+(b-1.36)*.12],.1-i*.022,c))}); add(-1.15,1.24,()=>{k.beam([0,1.24,-.2],[.36,1.16,-.14],.12,Z); k.beam([.36,.9,-.14],[.4,1.5,-.12],.045,'#c4242a')})}),
    jie:()=>rig(k=>{robe(k,'#f5f1e8','#8e2230'); k.beam([0,1.2,.18],[.3,1.12,.06],.12,'#8e2230'); k.beam([0,1.2,-.18],[.3,1.0,.02],.12,'#8e2230'); k.cyl(.32,.1,.04,.03,2.5,'#c4242a'); k.put(G.ico,.32,2.66,.04,.09,.12,.09,GOLD); for(let i=0;i<5;i++) k.put(G.cone,.32,2.42-i*.2,.04,.2,.15,.2,i%2?GOLD:'#d8332a')}),
    piper:()=>rig(k=>{robe(k,'#41598f'); for(const q of [-1,1]) k.beam([0,1.24,q*.19],[.28,1.14-q*.07,q*.03],.11,'#24252b'); k.beam([.13,1.4,0],[.42,.86,0],.05,'#b98a4a')}),
    zither:()=>rig((k,add)=>{k.box(-.05,0,0,.36,.42,.4,C.wood); k.box(.12,.38,0,.52,.16,.44,'#41598f'); k.box(.32,.02,0,.16,.42,.42,'#41598f'); k.box(-.05,.52,0,.24,.5,.4,'#24252b'); k.put(G.ico,-.03,1.2,0,.12,.15,.12,'#d9b092'); k.put(G.cyl,-.05,1.32,0,.29,.13,.29,'#1c1c20'); for(const q of [-1,1]) add(q*.35,.96,()=>k.beam([-.03,.96,q*.2],[.5,.76,q*.16],.11,'#24252b'),-.03)}),
    striker:()=>rig((k,add)=>{robe(k,'#41598f'); k.beam([0,1.24,-.19],[.2,.98,-.14],.11,'#24252b'); add(.7,1.24,()=>{k.beam([0,1.24,.19],[.32,1.3,.12],.11,'#24252b'); k.beam([.3,1.28,.12],[.66,1.5,.1],.035,'#c9a57c'); k.put(G.ico,.68,1.51,.1,.07,.07,.07,'#d8332a')})}),
    kneel:c=>rig(k=>{k.box(-.1,.16,0,.62,.24,.34,c); k.box(-.34,0,0,.3,.2,.3,'#3f4448'); k.put(G.ico,.3,.2,0,.14,.14,.13,'#26221f'); for(const q of [-1,1]) k.beam([.1,.24,q*.16],[.44,.05,q*.14],.09,c)}),
    diva:c=>rig((k,add)=>{const [a,b]=[['#e2699a','#f7f0df'],['#2f6fb5',GOLD],['#d8332a',GOLD]][c]; k.put(G.cone,0,.66,0,.72,1.3,.6,a); k.put(G.cyl,0,.98,0,.46,.1,.4,b); k.put(G.cyl,0,.16,0,.74,.12,.62,b); k.put(G.ico,.02,1.52,0,.14,.17,.14,'#f3d9c6'); k.put(G.ico,-.03,1.6,0,.17,.15,.17,'#1d1a1a'); for(let j=0;j<6;j++) k.put(G.ico,Math.cos(j)*.15,1.74,Math.sin(j)*.15,.06,.07,.06,[GOLD,'#4fa0b8','#e2699a'][j%3]); for(const q of [-1,1]) add(q,1.24,()=>{k.box(.02,.72,q*.3,.12,.56,.12,a); k.box(.05,.42,q*.32,.07,.4,.2,'#fbf7ee')},0)}),
    // 天后宮遶境：頭旗、七爺八爺、涼傘、八人抬的神轎、隨香的人
    flags:()=>rig((k,add)=>{for(const q of [-1,1]){const z=q*.6, [a,b]=q>0?['#c4242a',GOLD]:[GOLD,'#c4242a']; porter(k,add,0,z,3.25,'#c4242a'); tri(k,[[.24,3.25,z],[.24,2.05,z],[-1.15,2.65,z]],a); for(const s of [-1,1]) tri(k,[[.2,3.02,z+s*.012],[.2,2.28,z+s*.012],[-.66,2.65,z+s*.012]],b)}}),
    gods:()=>rig((k,add)=>{const W2='#f3eee2', K='#2b2a30';
      for(const [x,z,h,w,c,skin] of [[.25,-.62,2.2,.95,W2,'#f0dccb'],[-.25,.62,1.35,1.2,K,'#4a3b34']]){k.put(G.cone,x,.2+h/2,z,w,h,w*.8,c); k.put(G.cyl,x,h*.62,z,w*.86,.1,w*.7,h>2?'#c4242a':'#3f8a5c'); k.put(G.cyl,x,h+.12,z,w*.62,.1,w*.52,GOLD); k.beam([x+w*.42,h*.5,z-.02],[x+w*.3,h+.05,z+.2],.07,h>2?'#c4242a':GOLD);
        const y=h+.42; k.put(G.ico,x,y,z,.23,.27,.23,skin); for(const q of [-1,1]) k.put(G.ico,x+.2,y+.05,z+q*.09,.05,.055,.05,h>2?'#2a2622':W2);
        if(h>2){k.box(x+.23,y-.34,z,.03,.26,.08,'#d8332a'); k.put(G.cone,x,y+.42,z,.34,.55,.34,W2); k.put(G.cyl,x,y+.18,z,.4,.07,.4,GOLD)} else {k.put(G.cyl,x,y+.2,z,.74,.06,.74,K); k.put(G.cyl,x,y+.3,z,.4,.2,.4,K); k.put(G.cyl,x,y+.24,z,.44,.06,.44,GOLD)}
        for(const q of [-1,1]){add(q,h+.02,()=>{k.box(x,h-.85,z+q*w*.42,.2,.88,.18,c); k.box(x,h-.92,z+q*w*.42,.21,.09,.19,GOLD)},x); add(q,.45,()=>k.box(x+.06,0,z+q*.15,.3,.3,.16,'#3d3b39'),x)}}}),
    parasol:()=>rig((k,add)=>{porter(k,add,0,0,3.1,GOLD); ['#c4242a',GOLD,'#3f8a5c','#c4242a'].forEach((c,i)=>k.cyl(.25,2.32+i*.18,0,.55,.18,c)); k.cyl(.25,2.2,0,.57,.12,GOLD); k.put(G.tip,.25,3.12,0,1.2,.16,1.2,'#c4242a'); for(let i=0;i<10;i++){const a=i*.628; k.put(G.ico,.25+Math.cos(a)*.57,2.62,Math.sin(a)*.57,.07,.09,.07,i%2?'#f1e6c8':'#e2699a')}}),
    sedan:()=>rig((k,add)=>{const RD='#a81f25'; for(const q of [-1,1]){k.beam([-2.5,1.44,q*.42],[2.5,1.44,q*.42],.1,'#b08a55'); for(const x of [-2.15,-1.4,1.4,2.15]){porter(k,add,x,q*.64,0,'#c4242a'); k.put(G.ico,x-.01,1.68,q*.64,.155,.1,.165,GOLD); k.put(G.cyl,x+.12,1.66,q*.64,.2,.03,.24,GOLD)}}
      k.box(0,.92,0,1.24,.12,1.02,GOLD); k.box(0,1.04,0,1.1,.62,.9,RD); for(const q of [-1,1]){for(let i=0;i<4;i++) k.box((i-1.5)*.26,1.13,q*.46,.18,.42,.03,GOLD,{glow:.45}); for(let i=0;i<3;i++) k.box(q*.56,1.13,(i-1)*.28,.03,.42,.2,GOLD,{glow:.45}); for(const z of [-.4,.4]) k.cyl(q*.48,1.66,z,.05,.72,GOLD); k.box(0,1.66,q*.42,1,.16,.04,GOLD,{glow:.45}); k.box(0,2.2,q*.44,1.02,.18,.03,'#c4242a')}
      k.put(G.cone,0,1.86,0,.5,.44,.5,GOLD,{glow:.6}); k.put(G.ico,.03,2.14,0,.11,.13,.11,'#d58f86'); k.box(0,2.24,0,.24,.06,.24,GOLD); k.box(-.44,1.66,0,.04,.7,.8,RD); k.box(0,2.36,0,1.3,.1,1.1,GOLD); k.put(G.cone,0,2.56,0,1.62,.3,1.4,'#c4242a',{ry:.17}); k.put(G.cyl,0,2.44,0,1.62,.06,1.4,GOLD,{glow:.5}); k.put(G.cone,0,2.78,0,.95,.22,.8,'#a81f25'); for(const q of [-1,1]) for(const z of [-.5,.5]) k.beam([q*.6,2.46,z],[q*.86,2.66,z*1.4],.07,GOLD);
      const POM=['#e2699a','#c4242a',GOLD,'#4fa0b8','#3f8a5c']; for(let i=0;i<14;i++){const a=i*.449; k.put(G.ico,Math.cos(a)*.62,2.74+(i%2)*.13,Math.sin(a)*.5,.09,.09,.09,POM[i%5])} for(let i=0;i<5;i++) k.put(G.ico,(i-2)*.14,2.96+(i===2?.1:0),0,.09,.1,.09,POM[i%2]);
      for(let i=0;i<12;i++){const a=i*.5236; k.put(G.ico,Math.cos(a)*.68,2.4,Math.sin(a)*.58,.035,.035,.035,'#ffe0a0',{glow:1.2})} for(const q of [-1,1]) redlamp(k,.72,2.02,q*.5,.12);
      ['#2b2a30',GOLD,'#c4242a','#3f8a5c','#f1ece0'].forEach((c,i)=>{const z=(i-2)*.17; k.beam([-.6,1.7,z],[-.78,3.05,z*1.7],.025,'#a9824f'); tri(k,[[-.78,3.03,z*1.7],[-.7,2.45,z*1.5],[-1.18,2.72,z*1.7]],c)})}),
    faithful:()=>rig((k,add)=>{for(let i=0;i<6;i++){const x=1.3-Math.floor(i/2)*1.3+(i%2)*.25, z=i%2?.5:-.5, c=['#c4242a','#d6cdbd','#c4242a','#5d6a72',GOLD,'#c4242a'][i]; porter(k,add,x,z,0,c); k.put(G.ico,x-.01,1.68,z,.155,.1,.165,i%3?GOLD:'#c4242a'); for(const q of [-.02,0,.02]) k.box(x+.27,1.12,z+q,.01,.34,.01,'#8a4a3a'); k.box(x+.27,1.46,z,.05,.02,.05,'#ff8a4a',{glow:1})}}),
    bigfish:()=>geo(k=>{fish(k,10,true); for(const x of [2.6,-2.5]) k.beam([x,1.4,0],[x,2.35,0],.04,C.dark)}),
    crackers:n=>geo(k=>{for(let i=0;i<n;i++){const x=(i+.5)/n; for(let j=0;j<3;j++){const a=j*2.1+i; k.put(G.box,x,Math.cos(a)*.07,Math.sin(a)*.07,.6/n,.05,.13,i%9===8?GOLD:'#c4242a',{rx:-a})} k.put(G.box,x,0,0,1/n,.03,.03,'#7c1a1d')}}),
    // 騎機車的聖誕老人，後面一袋禮物
    santa:()=>geo(k=>k.at(0,-KERB,0,0,1,()=>{scooter(k,0,0,0); k.put(G.cone,-.16,1.15,0,.56,.78,.54,RED); k.put(G.cyl,-.16,1,0,.54,.08,.52,'#3a3431'); k.box(.12,.68,0,.5,.17,.32,RED); for(const q of [-1,1]) k.beam([-.1,1.4,q*.2],[.36,1.08,q*.24],.12,RED); k.put(G.ico,-.12,1.66,0,.16,.18,.16,'#d9b092'); k.put(G.ico,-.03,1.55,0,.15,.17,.15,'#f1ede2'); k.put(G.tip,-.19,1.95,0,.36,.42,.36,RED,{rz:.3}); k.put(G.cyl,-.13,1.77,0,.37,.09,.37,'#f1ede2'); k.put(G.ico,-.26,2.12,0,.07,.07,.07,'#f1ede2'); k.put(G.ico,-.72,1.12,0,.4,.44,.4,'#8a6748',{rough:.08}); k.box(-.7,1.42,.1,.26,.26,.26,GOLD); k.box(-.85,1.4,-.12,.22,.24,.22,'#4f7f86'); k.box(.62,.5,0,.05,.12,.16,'#fff3d9',{glow:1})})),
    // 孤城這一側的人馬，跟結界另一邊的車和行人一一對應
    ...Object.fromEntries(Object.entries({rider:(k,l,coat,hair)=>k.at(0,-KERB,0,0,1,()=>{horse(k,coat,l); rides(k,hair)}), wagon:(k,l)=>k.at(0,-KERB,0,0,1,()=>wagon(k,l)), trooper:(k,l,hair)=>trooper(k,hair,l), folk:(k,l,c,w)=>folk(k,c,w,l)}).map(([n,fn])=>[n,(...a)=>{
      const k=new Kit(), sw=[], hx=[], fill=(s,y,x)=>{while(hx.length<k.p.length/3){sw.push(s,y); hx.push(x)}}; fn(k,(s,y,draw,x=0)=>{fill(0,0,0); draw(); fill(s,y-(n==='rider'||n==='wagon'?KERB:0),x)},...a); fill(0,0,0);
      const g=k.mesh(mat).geometry; g.setAttribute('swing',new THREE.Float32BufferAttribute(sw,2)); g.setAttribute('hinge',new THREE.Float32BufferAttribute(hx,1)); return solo(g)}])),
    // 帶路的動物：pet 用四隻腳跑、背著圖筒；knight 是過了結界的樣子，披斗篷騎馬
    // 舞劍獅的人：弓步，雙手把真實大小的獅頭舉在臉前，布幔從獅頭披到腰後；另一個是孤城裡大家騎的馬
    dancer:walk=>(walk===true?rig:geo)((k,add)=>k.at(0,walk===true?KERB:0,0,0,1,()=>{const B='#2f7f78', R='#c4242a', L='#ece7dc'; if(walk===true) for(const q of [-1,1]) add(q*.8,.9+KERB,()=>{k.beam([.02,.92,q*.1],[.03,.5,q*.15],.2,R); k.beam([.03,.52,q*.15],[0,.1,q*.16],.14,L); for(const y of [.2,.32,.44]) k.put(G.cyl,.01,y,q*.16,.17,.03,.17,R); k.box(.05,0,q*.16,.28,.1,.12,'#1c1c20')});   // walk：從背後看他走路時用，兩隻腳會動；'ride' 是騎腳踏車，手扶龍頭，布幔短一點才看得到腿和車，腿在 cycle
      else if(!walk) for(const [q,x] of [[1,.3],[-1,-.3]]){k.beam([.02,.9,q*.1],[x*.72+.05,.5,q*.17],.2,R); k.beam([x*.72+.05,.52,q*.17],[x,.1,q*.18],.14,L); for(const y of [.2,.32,.44]) k.put(G.cyl,x+(y-.1)*(q>0?-.1:.24),y,q*.18,.17,.03,.17,R); k.box(x+.05,0,q*.18,.28,.1,.12,'#1c1c20')}
      k.beam([0,.84,0],[.13,1.42,0],.3,'#26262a'); k.put(G.cyl,.02,.92,0,.4,.1,.42,GOLD,{rz:-.22}); k.beam([-.1,.9,.12],[-.2,.5,.2],.07,GOLD); k.put(G.ico,.2,1.56,0,.12,.15,.12,'#d9b092');
      if(walk==='ride') for(const q of [-1,1]){k.beam([.13,1.36,q*.17],[.32,1.1,q*.31],.11,'#26262a'); k.beam([.32,1.1,q*.31],[.58,.95,q*.23],.09,'#d9b092'); k.put(G.ico,.59,.94,q*.22,.05,.045,.05,'#d9b092')}
      else for(const q of [-1,1]){k.beam([.13,1.36,q*.17],[.24,1.16,q*.36],.11,'#26262a'); k.beam([.24,1.16,q*.36],[.45,1.42,q*.38],.095,'#d9b092'); k.put(G.ico,.46,1.44,q*.38,.055,.055,.055,'#d9b092')}
      const S=[[.3,1.62,.36,.36],[.02,1.66,.37,.4],[-.24,1.5,.33,.46],[-.46,1.24,.3,.5],[-.62,.94,.27,.46],[-.72,.66,.24,.36]].slice(0,walk==='ride'?4:6), n=S.length-1, P=S.map(([x,y,w,h])=>Array.from({length:7},(_,i)=>{const t=(i-3)/3*1.75; return [x-(1-Math.cos(t))*.06,y+Math.cos(t)*h*.5-h*.28,Math.sin(t)*w]})); for(let i=0;i<n;i++) for(let j=0;j<6;j++) tri(k,[P[i][j],P[i][j+1],P[i+1][j+1],P[i+1][j]],j===0||j===5?GOLD:i%2?'#28716b':B);
      for(let i=1;i<=n;i++) k.put(G.ico,P[i][3][0],P[i][3][1]+.03,0,.09,.05,.05,i%2?R:GOLD); for(let j=0;j<7;j++) k.put(G.tip,P[n][j][0]-.05,P[n][j][1]-.12,P[n][j][2],.09,.26,.09,j%2?R:GOLD,{rx:PI,rz:.3}); k.at(.5,1.56,0,0,1.32,()=>swordlion(k))})),
    // 能騎的租借腳踏車，拆成會動的零件（../bikes.js 接起來）：fork 的原點在車頭的轉軸、hands 是從面具裡看到的手、wheel 和 crank 在軸心、大腿小腿在上面那個關節；shade 是被擋住時的影子
    cycle:()=>{let o; const B='#3d3b39', R='#c4242a', L='#ece7dc', Y=RENTAL; aside(0,()=>{o={whole:geo(k=>{bike(k,0,0,0,Y); basket(k)}),
      frame:geo(k=>k.at(0,.04,0,0,1,()=>{for(const [a,b] of [[[-.52,.34,0],[-.05,.3,0]],[[-.05,.3,0],[.38,.8,0]],[[-.2,.82,0],[.38,.8,0]],[[-.2,.9,0],[-.05,.3,0]],[[-.52,.34,0],[-.2,.8,0]]]) k.beam(a,b,.06,Y); k.box(-.22,.88,0,.26,.07,.15,B)})),
      fork:geo(k=>k.at(-.4,.04,0,0,1,()=>{k.beam([.38,.98,0],[.52,.34,0],.06,Y); k.box(.36,.95,0,.06,.05,.5,B); for(const q of [-1,1]) k.box(.33,.945,q*.23,.13,.055,.05,'#26241f'); k.at(0,-.04,0,0,1,()=>basket(k))})),
      wheel:geo(k=>{k.put(G.ring,0,0,0,.64,.64,.64,B); for(const a of [0,PI/3,-PI/3]) k.put(G.box,0,0,0,.6,.014,.014,'#a9a69f',{rz:a})}),
      crank:geo(k=>{for(const q of [-1,1]){k.beam([0,0,q*.06],[q*.17,0,q*.08],.03,'#8d9290'); k.box(q*.17,-.015,q*.14,.1,.03,.1,B)}}),
      thigh:geo(k=>k.beam([0,.03,0],[0,-.45,0],.18,R)), shin:geo(k=>{k.beam([0,.02,0],[0,-.42,0],.14,L); for(const y of [.1,.22,.34]) k.put(G.cyl,0,-y,0,.17,.03,.17,R); k.box(.05,-.5,0,.28,.1,.12,'#1c1c20')}),
      hands:geo(k=>{for(const q of [-1,1]){k.beam([-.42,.7,q*.36],[-.06,.99,q*.24],.085,'#d9b092'); k.put(G.ico,-.05,1,q*.23,.06,.05,.055,'#d9b092')}}), rider:actor.dancer('ride')}}); return o},
    knight:hair=>geo(k=>rides(k,hair)),
    mount:coat=>rig((k,add)=>k.at(0,KERB,0,0,1,()=>{horse(k,coat,(s,y,fn,x)=>add(s,y+KERB,fn,x)); k.box(-.04,1.5,0,.5,.1,.46,BOOT); for(const q of [-1,1]){k.beam([1.36,1.76,q*.08],[.3,1.62,q*.1],.025,BOOT); k.beam([-.02,1.5,q*.26],[.06,.86,q*.32],.03,BOOT)}})),
    // 立體機動的人，拆成關節（../scouts.js 接起來）：body 的原點在髖、head 在脖子、手腳各自在上面那個關節，往下垂
    scout:()=>({
      body:geo(k=>{k.box(0,-.08,0,.19,.18,.29,LINEN); k.box(0,.08,0,.21,.42,.35,JACKET); k.box(.1,.12,0,.02,.36,.13,LINEN); k.box(0,.05,0,.23,.06,.33,BOOT); for(const q of [-1,1]){k.box(.105,.1,q*.1,.015,.38,.03,BOOT); k.box(-.08,-.11,q*.26,.56,.13,.085,GEAR); k.put(G.cyl,-.12,.06,q*.26,.1,.46,.1,'#5f6564',{rz:PI/2}); k.box(.2,-.09,q*.26,.03,.17,.11,'#5f6564')} k.box(-.15,-.06,0,.1,.13,.17,'#5f6564'); k.put(G.cone,-.02,.45,0,.32,.16,.5,CLOAK); k.put(G.ico,-.1,.53,0,.16,.09,.19,CLOAK)}),
      head:geo(k=>{k.beam([-.01,-.04,0],[0,.08,0],.1,SKINC); k.put(G.ico,.01,.15,0,.12,.15,.12,SKINC)}), hair:geo(k=>k.put(G.ico,-.03,.21,0,.13,.13,.135,'#ffffff')),
      thigh:geo(k=>{k.beam([0,.03,0],[0,-.43,0],.145,LINEN); k.box(0,-.2,0,.155,.03,.155,BOOT)}), shin:geo(k=>{k.beam([0,.02,0],[0,-.42,0],.13,BOOT); k.box(.055,-.48,0,.25,.09,.125,BOOT)}),
      arm:geo(k=>k.beam([0,.02,0],[0,-.29,0],.1,JACKET)), hand:geo(k=>{k.beam([0,.01,0],[0,-.24,0],.085,JACKET); k.put(G.ico,0,-.28,0,.05,.055,.05,SKINC); k.beam([-.06,-.22,0],[.05,-.35,0],.035,BOOT); k.beam([.05,-.35,0],[.5,-.88,0],.03,'#dfe4e4')})}),
    // 端午點睛的道長；畢業帽；萬聖節遊行的一組人、討糖的小孩
    dotter:()=>rig((k,add)=>{const R1='#c4242a'; k.put(G.cone,0,.43,0,.54,.86,.48,R1); k.box(0,.74,0,.27,.6,.43,R1); k.box(.14,.5,0,.02,.8,.1,GOLD); k.put(G.cyl,0,.14,0,.55,.07,.5,GOLD); k.put(G.ico,.01,1.47,0,.12,.15,.12,SKIN); k.put(G.cyl,-.01,1.62,0,.27,.15,.27,'#1c1c20'); k.put(G.ico,-.01,1.73,0,.05,.06,.05,GOLD); k.beam([0,1.26,-.2],[.3,1.08,-.12],.12,R1); k.put(G.cyl,.36,1.1,-.12,.16,.07,.16,'#f1ece0');
      add(.32,1.26,()=>{k.beam([0,1.26,.2],[.36,1.42,.14],.12,R1); k.put(G.ico,.39,1.44,.14,.05,.05,.05,SKIN); k.beam([.36,1.4,.14],[.86,1.66,.1],.03,'#8a5a3c'); k.put(G.ico,.88,1.67,.1,.06,.045,.045,'#d8332a')})}),
    cap:c=>geo(k=>{k.put(G.cyl,0,0,0,.26,.1,.26,'#1d1d23'); k.put(G.box,0,.065,0,.38,.03,.38,'#1d1d23',{ry:PI/4}); k.beam([0,.09,0],[.05,.085,.25],.02,c); k.box(.05,-.08,.25,.035,.17,.035,c)}),
    dress:(t,up)=>rig((k,add)=>guise(k,add,t,0,0,1,{up})),
    parade:n=>rig((k,add)=>{const row=(L,s=1)=>L.forEach((t,i)=>guise(k,add,t,1.3-Math.floor(i/2)*1.25+(i%2)*.3,i%2?.6:-.6,s*(1-.03*(i%3)),{up:i%3===1?1:0}));
      if(n===0){guise(k,add,'ox',0,-.8,1.34); guise(k,add,'horse',0,.8,1.34)}
      if(n===1){for(const q of [-1,1]){guise(k,add,'bone',1.9,q*.5); k.beam([1.75,1,q*.5],[.5,.62,q*.5],.04,'#8a6748'); for(const x of [-1.2,.1]) k.put(G.cyl,x,.3,q*.78,.6,.1,.6,'#4a3a2e',{rx:PI/2})} k.box(-.55,.48,0,2.3,.14,1.6,'#8a6748'); for(const q of [-1,1]) k.box(-.55,.62,q*.76,2.3,.2,.06,'#6b4c36'); jack(k,-.55,.6,0,.92,PI/2); jack(k,.36,.62,.5,.24,PI/2+.4); jack(k,.36,.62,-.5,.22,PI/2-.4); jack(k,-1.5,.62,.5,.26,.4)}
      if(n===2) row(['bone','bone','bone','bone','bone','bone']); if(n===3) guise(k,add,'jiang'); if(n===4) row(['witch','witch','witch','witch']); if(n===5) row(['sheet','sheet','sheet','sheet','sheet']); if(n===6) row(['pump','vamp','vamp','pump','witch','bone'])}),
    treat:i=>lift(rig((k,add)=>{if(i){guise(k,add,'plain',-.2,-.45,1,{top:'#8c6f5c',leg:'#3f4448'}); guise(k,add,'sheet',.2,.25,.66,{pail:1}); guise(k,add,'pump',-.75,.3,.72,{pail:1})} else{guise(k,add,'plain',-.2,.45,1,{top:'#5f7f69',leg:'#4c5b68',long:1,hair:'#3a2c22'}); guise(k,add,'witch',.2,-.3,.7,{pail:1}); guise(k,add,'bone',-.7,-.25,.62,{pail:1}); guise(k,add,'vamp',.75,.2,.68,{pail:1})}})),
    umbrella:c=>geo(k=>{k.put(G.cone,.12,2.02,0,1.15,.26,1.15,c); k.box(.12,1.1,0,.03,.9,.03,'#4c4a48')}),
    bird:()=>geo(k=>{const W='#5b6671'; k.put(G.ico,0,0,0,.42,.1,.11,W); k.put(G.ico,.42,.04,0,.13,.07,.07,'#3f4952'); k.box(.6,.02,0,.2,.03,.03,'#c9b8a0'); k.box(-.5,-.02,0,.3,.03,.03,'#39424a'); for(const q of [-1,1]) for(const [a,b,x,y] of [[.06,.4,.17,-.17],[.4,.78,.08,-.14]]) {k.face([[x+.05,.03,q*a],[y,.03,q*a],[.06-(b-.4)*.2,.03,q*b]],W); k.face([[y,.03,q*a],[-.16-(b-.4)*.1,.03,q*b],[.06-(b-.4)*.2,.03,q*b]],W)}})};
  // ---- 節日：平常的街景畫完才加，亂數接在後面，其他東西不會移位。孤城、作品和廟都不動 ----
  const RED='#b3262b', GOLD='#e2b04a', PINE='#3f6b4c', BULB=FEST==='hallow'?['#ff9a3c','#ff8526','#b06cff','#ff9a3c','#ffb35c']:['kong','moon','grad'].includes(FEST)?Array(5).fill('#ffd58a'):FEST==='eve'?Array(5).fill('#fff0d2'):['#ffd58a','#ffd58a','#ff6a55','#ffd58a','#8fd08a'];
  const bulb=(k,x,y,z,i,r=.065)=>{const c=BULB[i%5]; k.put(G.rock,x,y,z,r,r,r,c,{glow:1.5}); if(i%4===0) k.halo(x,y,z,c,.32)};
  const wreath=(k,x,y,z,r)=>{for(let i=0;i<11;i++){const t=i/11*PI*2; k.put(G.rock,x+Math.cos(t)*r,y+Math.sin(t)*r,z,r*.36,r*.36,r*.3,i%2?PINE:'#527d57'); if(i%3===0) k.put(G.rock,x+Math.cos(t)*r,y+Math.sin(t)*r,z+r*.28,r*.12,r*.12,r*.12,RED)} for(const q of [-1,1]) k.put(G.box,x+q*r*.3,y-r*.95,z+r*.3,r*.5,r*.32,r*.14,RED,{rz:q*.35}); k.box(x,y-r*1.05,z+r*.32,r*.2,r*.24,r*.18,GOLD)};
  const xtree=(k,x,z,h,y=0)=>k.at(x,y,z,.3,h/7,()=>{                      // 高 7 公尺的樅樹，按比例縮放
    k.cyl(0,0,0,1.15,.5,'#8a6748'); k.cyl(0,.4,0,.22,1,C.trunk); const T=[[1,2,2.9],[2.2,1.65,2.6],[3.4,1.3,2.2],[4.5,.95,1.8],[5.5,.6,1.45]]; T.forEach(([b,r,q],i)=>k.put(G.tip,0,b+q/2,0,r*2,q,r*2,i%2?'#47765a':PINE,{ry:i}));
    for(let i=0;i<95;i++){const t=i/95, a=i*.62, H=1.15+t*4.9, e=Math.max(...T.map(([b,r,q])=>H<b?0:r*(1-(H-b)/q)))+.03; bulb(k,Math.cos(a)*e,H,Math.sin(a)*e,i,.075); if(i%3===0){const u=a+2.1; k.put(G.ico,Math.cos(u)*e,H-.12,Math.sin(u)*e,.13,.13,.13,i%2?RED:GOLD)}}
    for(const q of [0,PI/2]) k.at(0,7.2,0,q,1.7,()=>{for(let i=0;i<5;i++){const a=PI/2+i*PI*.4; k.put(G.box,Math.cos(a)*.18,Math.sin(a)*.18,0,.42,.15,.12,'#ffdf8c',{rz:a,glow:1.6})}}); k.halo(0,7.1,0,'#ffd58a',1.5); for(const [H,i] of [[1.4,16],[3.4,12],[5.4,8]]) k.lamp(0,H,1.9-H*.2,'#ffc27a',i,8);
    [[1.7,.5,.6,RED],[1.3,1.35,.5,'#e9e2d2'],[.4,1.75,.65,'#4f7f86'],[-.7,1.6,.5,GOLD],[-1.6,.8,.6,PINE],[-1.7,-.4,.45,RED]].forEach(([a,b,s,c])=>k.at(a*1.12,0,b*1.12,a*2,1,()=>{k.box(0,0,0,s,s*.8,s,c); k.box(0,0,0,s*.16,s*.82,s+.02,c===RED?GOLD:RED); k.box(0,0,0,s+.02,s*.82,s*.16,c===RED?GOLD:RED)}))});
  const hut=(k,x,z,r,c,goods)=>k.at(x,.05,z,r,1,()=>{                    // 市集木屋，櫃台朝 +z
    const WOOD='#94704f'; k.box(0,0,-.85,2.4,2.2,.1,WOOD); for(const q of [-1,1]){k.box(q*1.15,0,-.35,.1,2.2,1.1,WOOD); k.box(q*1.12,0,.72,.13,2.3,.13,C.wood)} k.box(0,0,.5,2.4,.95,.5,WOOD); k.box(0,.95,.55,2.55,.08,.75,'#c9a57c'); k.box(0,.3,.76,1.9,.4,.03,c); k.gable(0,2.2,-.05,2.8,.85,2.3,'#7a5a43');
    for(let i=0;i<9;i++) bulb(k,-1.25+i*.31,2.12-.08*(i%2),1.14,i); for(let i=0;i<7;i++) k.put(i%2?G.ico:G.box,-.95+i*.32,1.13,.55,.17,.17,.17,goods[i%goods.length]); wreath(k,0,2.62,1.12,.2); k.lamp(0,1.95,.2,'#ffc27a',7,5.5,{halo:.5});
    aside(4,()=>person(k,.2,-.3,1.08,0,0,'fold')); k.put(G.tip,.2,1.92,-.33,.32,.36,.32,RED)});
  const string=(k,a,b,sag=.9)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.55), P=i=>{const t=i/n; return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t]}; for(let i=0;i<n;i++){k.beam(P(i),P(i+1),.025,C.dark); if(i){const [x,y,z]=P(i); bulb(k,x,y-.1,z,i,.09)}}};
  const scraps=(k,x,z,r,n,y)=>{for(let i=0;i<n;i++){const a=R(0,6.28), q=r*Math.sqrt(R(0,1)); k.put(G.box,x+Math.cos(a)*q,y,z+Math.sin(a)*q,R(.05,.12),.012,R(.03,.07),pick(['#c4242a','#a81f25','#d8473a']),{ry:R(0,3)})}};
  const court=(k,ball,rows)=>{for(const z of [-8.8,1.4]) k.cyl(-16.4,0,z,.07,4.9,'#b08a55'); k.beam([-16.4,4.8,-8.8],[-16.4,4.8,1.4],.05,'#b08a55'); for(const z of rows) lanterns(k,[-16.4,z],[-7.9,z],11,4.75,ball)};   // 天后宮屋簷拉到廟埕外的竹竿
  // 香案：紅桌裙、香爐、水果、鮮花、紅燭，面向 +z；後面站著拿香的人
  const altar=(k,x,z,y=0)=>k.at(x,y,z,0,1,()=>{k.box(0,.72,0,1.5,.06,.7,'#8a4a3a'); k.box(0,.06,.34,1.5,.66,.03,'#c4242a'); k.box(0,.5,.36,1.5,.16,.02,GOLD); k.put(G.cyl,0,.34,.36,.3,.03,.3,GOLD,{rx:PI/2}); for(const q of [-1,1]){k.box(q*.74,.06,0,.03,.66,.68,'#a81f25'); k.cyl(q*.55,.78,-.1,.03,.26,'#d8332a'); k.put(G.tip,q*.55,1.08,-.1,.05,.09,.05,'#ffd58a',{glow:1.3}); k.cyl(q*.36,.78,-.18,.05,.16,'#dfe7ea'); for(let i=0;i<3;i++) k.put(G.ico,q*.36+(i-1)*.07,1+(i%2)*.05,-.18,.06,.06,.06,i%2?'#e2699a':GOLD); for(let i=0;i<4;i++) k.put(G.ico,q*.42+(i%2)*.12-.06,.84+(i>2?.09:0),.14+(i>>1)*.09-.04,.065,.065,.065,q<0?'#cf7d3a':'#a9443a')}
    k.cyl(0,.78,.02,.13,.12,GOLD); for(const q of [-.04,0,.04]) k.box(q,.9,.02,.01,.26,.01,'#8a4a3a'); k.lamp(0,1.3,.2,'#ffb070',1.4,3.4); for(const q of [-1,1]) if(q<0||R(0,1)<.6) k.at(q*1.05,0,-.05,0,1,()=>{person(k,0,0,1,0,0,'pray'); k.box(.02,1.12,.27,.01,.3,.01,'#8a4a3a')})});
  // 人行道靠房子那側，找前後沒東西擋的位置放香案；左右各留 1.2 公尺
  const tables=(k,gap=13)=>{const X=[]; let lo=1e9, hi=-1e9; for(let i=0;i<k.i.length;i+=3){const [a,b,c]=[0,1,2].map(q=>[0,1,2].map(j=>k.p[k.i[i+j]*3+q])), z0=Math.min(...c), z1=Math.max(...c), x0=Math.min(...a), x1=Math.max(...a); if(z0>12&&z0<17.1){lo=Math.min(lo,x0); hi=Math.max(hi,x1)} if(z1>8.8&&z0<10.2&&Math.max(...b)>.2&&Math.min(...b)<2.2) X.push([x0,x1])}
    for(let g=lo+4;g<hi-4;g+=gap) for(let i=0;i<14;i++){const x=g+(i%2?-1:1)*Math.ceil(i/2)*.7; if(x>lo+2&&x<hi-2&&!X.some(([a,b])=>b>x-1.2&&a<x+1.2)){altar(k,x,9.35); break}}};
  // 野台戲：彩繪的框、布景和台裙，正面朝 +z，原點在台前緣下方的地面
  const theatre=k=>{const P=['#d8332a',GOLD,'#3f8a5c','#2f6fb5','#e2699a','#f1ece0'], Z=-4.6;
    for(const x of [-4,-1.4,1.4,4]) for(const z of [-.1,Z]) k.cyl(x,0,z,.07,1.2,C.steel); k.box(0,1.2,Z/2,8.6,.12,5,'#9a7350'); for(let i=0;i<9;i++) k.box((i-4)*.93,.3,.24,.93,.9,.04,i<2||i>6?P[(i*2+1)%5]:i%2?'#4fa0b8':'#f1ece0'); k.box(0,1.14,.27,8.5,.1,.04,GOLD); for(const x of [-3.7,3.7]) for(let j=0;j<5;j++) k.put(G.cyl,x+Math.cos(j*1.257)*.24,.75+Math.sin(j*1.257)*.24,.28,.24,.03,.24,'#f1ece0',{rx:PI/2});
    k.box(0,1.32,Z-.2,8.4,3.5,.06,'#7fb7cf'); k.put(G.cone,-2.2,2.4,Z-.1,3.4,2,.06,'#5f8f7f'); k.put(G.cone,2.6,2.2,Z-.1,3,1.7,.06,'#7aa58a'); k.box(0,1.32,Z-.02,3.6,1.7,.08,'#c4242a'); for(let i=0;i<5;i++) k.box((i-2)*.82,1.32,Z+.04,.14,1.7,.08,GOLD); k.box(0,1.34,Z+.05,.62,1.3,.06,'#5a2a22'); k.gable(0,3,Z,4.4,.7,.5,'#3f8a5c'); k.box(0,3,Z+.1,4.5,.1,.4,GOLD); k.gable(0,3.6,Z,2.4,.5,.4,'#e2b04a');
    for(const q of [-1,1]){k.box(q*4.2,1.32,Z/2,.06,3.5,4.6,'#a81f25'); for(let i=0;i<4;i++) for(let j=0;j<3;j++) k.box(q*4.24,1.5+j*1.1,-.7-i*1.1,.03,.86,.86,P[(i+j*2+(q>0?1:3))%6]); k.box(q*3.9,1.32,.12,.6,3.5,.12,'#3f8a5c'); for(let j=0;j<5;j++) k.put(G.cyl,q*3.9,1.7+j*.7,.2,.42,.04,.42,P[j],{rx:PI/2}); for(const z of [-1.4,-2.9]) k.box(q*3.5,1.32,z,.9,2.9,.05,'#8e1f4f')
      k.box(q*4.75,0,.1,.8,1.1,.7,'#26262a'); k.box(q*4.75,1.1,.1,.7,.8,.6,'#2f2f34'); k.put(G.cyl,q*4.75,1.5,.41,.44,.03,.44,'#56514c',{rx:PI/2})}
    k.box(0,4.15,.14,8.6,.85,.12,'#2f6fb5'); for(let i=0;i<11;i++){k.box((i-5)*.78,4.2,.21,.6,.32,.03,P[i%5]); k.put(G.tip,(i-5)*.78,4.06,.2,.72,.3,.04,P[(i+2)%5],{rx:PI})} k.box(0,5.1,.44,5,.95,.08,'#c4242a'); for(const y of [5.06,6.02]) k.box(0,y,.46,5.1,.08,.1,GOLD); for(const q of [-1,1]){k.box(q*2.52,5.06,.46,.08,1.02,.1,GOLD); k.put(G.tip,q*3,5.5,.44,.7,.9,.08,'#3f8a5c')}
    for(let i=0;i<5;i++){const x=(i-2)*.94; for(const [y,w] of [[5.26,.6],[5.5,.46],[5.74,.6]]) k.box(x,y,.49,w,.08,.02,'#ffe08a',{glow:1}); k.box(x+(i%2?.12:-.12),5.26,.49,.08,.56,.02,'#ffe08a',{glow:1})}
    for(let i=0;i<7;i++) k.put(G.box,(i-3)*1.27,5.12-.02,Z/2+.1,1.27,.05,5.4,i%2?'#f1ece0':'#4f86b8',{rx:.06}); for(let i=0;i<=20;i++) bulb(k,(i-10)*.42,4.1,.3,i,.07); for(const x of [-2.6,0,2.6]) k.lamp(x,4.4,-.9,'#ffe2b8',13,7); k.lamp(0,3.2,1.8,'#ffd6a0',10,8);
    k.box(2.6,1.32,-3.2,.9,.72,.5,'#c4242a'); k.box(2.6,2.04,-3.2,1,.05,.6,GOLD); for(const x of [2.2,3]) k.box(x,1.32,-2.6,.4,.45,.4,'#8a4a3a'); k.box(-3,1.32,-3.4,.5,.6,.5,'#5a2a22')};
  const stool=(k,x,z,y,who)=>k.at(x,y,z,R(-.15,.15),1,()=>{k.box(0,0,0,.3,.4,.3,'#d8332a'); if(!who) return; const c=pick(['#5d6a72','#8c6f5c','#d6cdbd','#74806a','#4c4a48','#b8483c','#4f6f86']); k.box(0,.38,-.12,.34,.16,.46,'#3f4448'); k.box(0,0,-.3,.3,.42,.13,'#3f4448'); aside(4,()=>{k.box(0,.5,0,.36,.58,.21,c); for(const q of [-1,1]) arm(k,q,c,[q*.21,1.02,0],[q*.22,.76,.06],[q*.1,.62,.24]); k.put(G.ico,0,1.22,0,.12,.15,.12,SKIN)}); k.put(G.ico,0,1.24,.03,.14,.13,.13,'#26221f')});
  // 釋奠的樂器，人在 life.js：編鐘或編磬（stone）、建鼓、琴桌
  const rack=(k,x,z,stone)=>k.at(x,3.1,z,0,1,()=>{for(const q of [-1,1]){k.cyl(q*1.62,0,0,.065,2.4,RED); k.box(q*1.62,0,0,.18,.22,.95,RED); k.put(G.ico,q*1.76,2.46,0,.22,.15,.11,GOLD); k.box(q*1.92,1.62,0,.07,.78,.07,'#d8332a')}
    for(const y of [1.2,2.26]){k.box(0,y,0,3.4,.12,.13,RED); k.box(0,y+.12,0,3.4,.035,.15,GOLD); for(let i=0;i<8;i++){const u=(i-3.5)*.38; if(stone){k.put(G.box,u-.05,y-.2,0,.1,.3,.06,'#4d5a57',{rz:-.5}); k.put(G.box,u+.09,y-.17,0,.1,.24,.06,'#4d5a57',{rz:.75})} else {k.put(G.cone,u,y-.23,0,.23,.32,.18,'#8f7f48'); k.box(u,y-.09,0,.05,.1,.05,'#8f7f48')}}} for(let i=0;i<5;i++) k.put(G.ico,(i-2)*.6,2.5,0,.09,.12,.07,GOLD)});
  const drum2=(k,x,z)=>k.at(x,3.1,z,0,1,()=>{k.cyl(0,0,0,.08,3,RED); for(const r of [0,PI/2]) k.put(G.box,0,.09,0,1.7,.16,.18,RED,{ry:r}); k.put(G.cyl,0,1.55,0,1.5,1.2,1.5,'#c4242a',{rx:PI/2}); for(const q of [-1,1]){k.put(G.cyl,0,1.55,q*.61,1.36,.04,1.36,'#efe6d2',{rx:PI/2}); k.put(G.ring,0,1.55,q*.58,1.52,1.52,1.4,GOLD)} k.box(0,2.7,0,1.7,.1,1.7,'#d9a53a'); k.box(0,2.5,0,1.72,.2,1.72,'#c4242a'); k.put(G.cone,0,2.95,0,1,.3,1,'#d9a53a'); k.put(G.ico,0,3.2,0,.13,.17,.13,GOLD); for(const a of [-1,1]) for(const b of [-1,1]) k.box(a*.84,2.05,b*.84,.05,.5,.05,GOLD)});
  const zither=(k,x,z,r)=>k.at(x,3.1,z,r,1,()=>{for(const q of [-1,1]) k.box(q*.6,0,0,.08,.6,.4,RED); k.box(0,.6,0,1.5,.05,.46,RED); k.box(0,.67,0,1.24,.07,.22,'#33251d'); k.box(0,.74,0,1.1,.01,.12,'#cdb98f')});
  const palace=(k,x,y,z,lit)=>{k.put(G.cyl,x,y,z,.4,.44,.4,'#d8332a',{glow:.95}); k.put(G.cone,x,y+.28,z,.56,.14,.56,GOLD); k.put(G.cyl,x,y-.25,z,.46,.07,.46,GOLD); k.box(x,y-.62,z,.07,.36,.07,'#c4242a'); k.box(x,y+.34,z,.02,.4,.02,C.dark); k.halo(x,y,z,'#ff7a48',.6); if(lit) k.lamp(x,y-.2,z,'#ffb070',lit,6)};
  // 書市：BOOK 是書背的顏色；攤位正面朝 +z，雨棚只遮後半，書才看得到
  const BOOK=['#b8483c','#e9dfc8','#3f5f7d','#d9a53a','#5f7f69','#2f3338','#c98f6a','#8a9aa5'];
  const spines=(k,x,y,z,n,w=.13,h=.3,d=.24)=>{for(let i=0;i<n;i++) k.box(x+(i-(n-1)/2)*w,y,z,w*.86,h*R(.78,1),d,pick(BOOK))};
  const books=(k,x,z,r,c)=>k.at(x,.2,z,r,1,()=>{k.box(0,0,.1,2.7,.72,.9,'#e4dac6'); k.box(0,.72,.1,2.8,.05,1,'#b58b5f'); spines(k,0,.77,-.16,19); for(let i=0;i<7;i++) k.box((i-3)*.38,.77,.34,.28,R(.05,.24),.36,pick(BOOK)); for(const q of [-.7,.62]){k.box(q,0,1,.95,.3,.42,'#a9825a'); spines(k,q,.12,1,6,.14,.32,.3)}
    for(const q of [-1,1]){k.cyl(q*1.42,0,-1.15,.04,2.25,C.wood); k.cyl(q*1.42,0,.1,.04,2.62,C.wood)} k.put(G.box,0,2.48,-.52,3.1,.05,1.6,c,{rx:-.28}); k.box(0,2.42,.26,3.1,.26,.03,c); for(let i=0;i<9;i++) bulb(k,(i-4)*.35,2.36,.32,i,.07); k.lamp(0,2.1,.75,'#ffd6a0',7,5.5); person(k,R(-.6,.6),-.75,1,0,0,'fold'); for(const q of [-.8,.75]) if(R(0,1)<.75) person(k,q+R(-.2,.2),1.75+R(0,.25),1,0,PI+q*.4,q<0?'read':undefined)});
  const shelf=(k,x,z,r)=>k.at(x,.2,z,r,1,()=>{k.box(0,0,0,2,.12,.62,'#8a6748'); k.box(0,.12,0,2,1.1,.06,'#8a6748'); for(const q of [-1,1]) k.box(q*.98,.12,0,.05,1.1,.62,'#8a6748'); for(const y of [.14,.7]) for(const q of [-1,1]){k.box(0,y-.03,q*.17,1.96,.03,.28,'#a9825a'); spines(k,0,y,q*.17,13,.142,.4)} k.box(0,1.22,0,2.06,.05,.66,'#a9825a'); for(let i=0;i<4;i++) k.box((i-1.5)*.46,1.27,0,.3,R(.04,.2),.4,pick(BOOK))});
  const reader=(k,x,z,y,r,seat,hold='book')=>k.at(x,y,z,r,1,()=>{const c=pick(['#5d6a72','#8c6f5c','#d6cdbd','#74806a','#b8483c','#4f6f86']); if(seat) k.box(0,0,-.05,.42,seat,.42,'#a9825a'); k.at(0,seat,0,0,1,()=>{k.box(0,0,.18,.4,.15,.56,'#4b5560'); if(seat) for(const q of [-1,1]) k.box(q*.11,-seat,.4,.14,seat,.15,'#4b5560'); aside(4,()=>{k.box(0,.12,-.08,.35,.56,.2,c); for(const q of [-1,1]) arm(k,q,c,[q*.2,.62,-.08],[q*.23,.38,.02],[q*.13,.4,.2]); k.put(G.ico,0,.84,-.04,.12,.15,.12,SKIN)}); k.put(G.ico,0,.91,-.05,.14,.13,.14,'#2c2622'); for(const q of [-1,1]) if(hold==='book') k.put(G.box,q*.1,.4,.26,.2,.025,.28,'#f6f1e4',{rz:q*.3}); else k.box(q*.04,.38,.24,.05,.11,.09,hold)})});
  const wrap=(k,s,X,Z,c='#ffc27a')=>{                                  // 路樹纏燈串
      for(let i=0;i<13;i++) bulb(k,Math.cos(i*.95)*.23,.35+i*.17,Math.sin(i*.95)*.23,i*5); k.lamp(0,2.6,0,c,7,4.5);
      const g=s.m.getMaxScaleOnAxis(), y=s.m.elements[13]+3.5*g; k.m=new THREE.Matrix4();              // 樹冠的燈：往每個方向找最外面的頂點，才會貼在葉子上
      for(let i=0;i<34;i++){const u=.9-i/34*1.4, a=i*2.4, e=Math.sqrt(1-u*u), d=[Math.cos(a)*e,u,Math.sin(a)*e]; let m=-1e9,q=0; for(let j=s.from;j<s.to;j+=3){const l=(k.p[j]-X)*d[0]+(k.p[j+1]-y)*d[1]+(k.p[j+2]-Z)*d[2]; if(l>m){m=l; q=j}} bulb(k,k.p[q],k.p[q+1],k.p[q+2],i,.08)}};
  // 廣場四角的燈柱和燈串
  const canopy=k=>{const P=[[538,436],[652,440],[697,551],[490,551]].map(([X,Y])=>plaza(X,Y)); for(const [x,z] of P) k.cyl(x,.2,z,.06,4.6,C.wood); P.forEach(([x,z],i)=>{const b=P[(i+1)%4]; string(k,[x,4.75,z],[b[0],4.75,b[1]],.7)})};
  // 跨年：天后宮前的鐘架，撞木在 life.js；鐘的正面朝 +z
  const BELL=[-13.9,-3.4], bell=(k,x,z)=>k.at(x,.045,z,0,1,()=>{const B='#8f2b27'; k.box(0,0,.2,4,.16,3.4,'#bdb4a4'); for(const q of [-1,1]){k.cyl(q*1.5,.16,0,.13,3.5,B); k.box(q*1.5,.16,0,.4,.25,.4,'#9d968a'); k.cyl(q*.95,.16,2,.07,2.5,B); k.beam([q*1.5,2.5,0],[q*.95,2.5,2],.12,B)} k.box(0,3.35,0,3.7,.22,.26,B); k.box(0,2.95,0,3,.14,.16,B); k.beam([-.95,2.6,2],[.95,2.6,2],.12,B); k.gable(0,3.6,0,4.3,.55,1.15,'#dba53c'); k.box(0,4.08,0,4.4,.12,.16,C.ridge);
    k.cyl(0,2.82,0,.09,.3,'#5b4c2c'); k.put(G.ico,0,2.62,0,.52,.3,.52,'#8a7440'); k.put(G.cyl,0,2,0,1.06,1.2,1.06,'#8a7440'); k.put(G.cone,0,1.28,0,1.3,.4,1.3,'#7d6838'); for(const y of [1.42,1.95,2.45]) k.put(G.cyl,0,y,0,1.12,.05,1.12,'#b79a55'); k.put(G.cyl,0,1.7,.53,.3,.06,.3,'#c9ad62',{rx:PI/2}); k.lamp(0,3.2,.9,'#ffb868',16,7); for(const q of [-1,1]) palace(k,q*1.95,2.75,.1,3)});
  // 野餐夜：毯子和坐成一圈的人、帳篷、火盆、暖爐、氣球
  const CUP=['#f1ece0','#d8332a','#e2b04a','#4f7f86'], picnic=(k,x,z,y,n,c)=>{k.at(x,y,z,R(0,3),1,()=>{k.box(0,0,0,2.5,.03,1.9,c); for(const q of [-.75,0,.75]) k.box(0,.03,q,2.5,.006,.12,'#f1ece0'); k.box(.35,.03,.1,.42,.26,.3,'#a9825a'); k.cyl(-.25,.03,-.1,.05,.28,'#3f6b4c'); for(let i=0;i<3;i++) k.put(G.cyl,-.1+i*.17,.07,.42-i*.2,.2,.05,.2,pick(['#f1ece0','#d9a53a','#c25546'])); k.cyl(-.55,.03,.3,.07,.17,'#ffd9a0',{glow:1.3})}); k.lamp(x,y+.6,z,'#ffbe78',3.4,3.6); const a=R(0,6); for(let i=0;i<n;i++){const t=a+i*PI*2/n+R(-.2,.2); reader(k,x+Math.sin(t)*1.05,z+Math.cos(t)*1.05,y+.03,t+PI,0,pick(CUP))}};
  const tent=(k,x,z,y,r,c)=>k.at(x,y,z,r,1,()=>{k.put(G.cone,0,.4,0,3,.8,3,c,{glow:.28}); k.put(G.tip,0,1.55,0,2.05,1.55,2.05,c,{glow:.34}); k.cyl(0,2.2,0,.03,.35,C.wood); k.put(G.box,0,.62,1.27,.86,1.24,.05,'#ffcf94',{rx:-.3,glow:.8}); for(const q of [-1,1]) k.put(G.box,q*.5,.62,1.3,.24,1.3,.05,c,{rx:-.3,ry:q*.3}); k.lamp(0,1,1.9,'#ffc487',5,4.5); for(let i=0;i<6;i++){const a=i*1.047+.5; k.beam([Math.cos(a)*.9,1,Math.sin(a)*.9],[Math.cos(a)*2.1,0,Math.sin(a)*2.1],.02,'#e9e2d2')}});
  const fire=(k,x,z,y)=>k.at(x,y,z,R(0,1),1,()=>{for(const q of [-1,1]) for(const w of [-1,1]) k.beam([q*.3,0,w*.3],[q*.2,.3,w*.2],.05,'#2f2f32'); k.box(0,.26,0,.72,.18,.72,'#3a3a3d'); for(let i=0;i<4;i++) k.put(G.cyl,0,.47,0,.09,.6,.09,'#6b4c36',{rz:PI/2-.2,ry:i*.8}); for(const [a,b,h,c] of [[0,0,.62,'#ffb347'],[.13,.08,.42,'#ff7a2e'],[-.12,.1,.46,'#ff8f3a'],[.02,-.14,.4,'#ff6a24']]) k.put(G.tip,a,.5+h/2,b,.24,h,.24,c,{glow:1.5}); k.halo(0,.8,0,'#ff9a4a',1); k.lamp(0,1,0,'#ff9a4a',9,6)});
  const heater=(k,x,z)=>k.at(x,.2,z,0,1,()=>{k.cyl(0,0,0,.24,.75,'#c9cdd0'); k.cyl(0,.75,0,.045,1.3,'#c9cdd0'); k.cyl(0,1.95,0,.14,.28,'#ff8a3c',{glow:1.3}); k.put(G.tip,0,2.36,0,1.05,.26,1.05,'#b4b9bd'); k.lamp(0,2,0,'#ff9a50',7,5)});
  const balloons=(k,x,z,n)=>{for(let i=0;i<n;i++){const a=i*2.4, q=.16+.11*Math.sqrt(i)*1.6, y=2.7+R(0,.75), X=x+Math.cos(a)*q, Z=z+Math.sin(a)*q; k.beam([x,1.1,z],[X,y-.26,Z],.012,'#d8d3c6'); k.put(G.ico,X,y,Z,.2,.25,.2,pick(['#f6f1e4','#e2b04a','#f6f1e4','#b9c6cf']),{glow:.35})}};
  // 七夕：七娘媽亭（竹篾紙糊的六角樓閣）和讓孩子鑽過去的神桌，照開隆宮的樣子；神桌前後朝 ±z
  const RITE=[-13.6,-4.8], HUES=['#e2699a','#3f9fb5','#f2b92c','#d8332a','#6fae5a','#f7f0df'], pagoda=(k,x,y,z,s)=>k.at(x,y,z,0,s,()=>{for(let i=0;i<4;i++){const v=i*.52, r=.6-i*.075, P=(a,q)=>[Math.cos(a*PI/3)*r*q,Math.sin(a*PI/3)*r*q]; k.put(G.cyl,0,v+.04,0,r*2.1,.08,r*2.1,'#d5ddd3'); k.put(G.cyl,0,v+.1,0,r*2.16,.04,r*2.16,i%2?'#3f9fb5':'#e2699a'); k.cyl(0,v+.1,0,r*.5,.36,'#e9d9a8',{glow:.25});
      for(let a=0;a<6;a++){const [px,pz]=P(a,.98), [dx,dz]=P(a+.5,.74), [tx,tz]=P(a,1.27); k.box(px,v+.08,pz,.035,.4,.035,'#c4242a'); k.put(G.tip,dx,v+.24,dz,.15,.26,.15,HUES[(a+i)%6]); k.put(G.ico,dx,v+.4,dz,.045,.05,.045,'#f3d9c6'); k.box(tx,v+.12,tz,.045,.4,.045,HUES[(a*2+i)%6]); k.put(G.ico,tx,v+.53,tz,.075,.075,.075,HUES[(a+i+3)%6])}
      k.put(G.cone,0,v+.5,0,r*2.5,.09,r*2.5,['#c4242a','#d9a53a','#3f8f6a','#c4242a'][i])} k.put(G.tip,0,2.28,0,.74,.42,.74,'#b98a45'); k.put(G.ico,0,2.53,0,.08,.1,.08,'#d8332a')});
  const shrine=(k,x,z)=>k.at(x,.05,z,0,1,()=>{const W1='#5a2422', W2='#74302b'; k.box(0,-.02,.7,1.05,.035,6.6,'#c4242a'); for(let a=0;a<6;a++){const c=Math.cos(a*PI/3), s=Math.sin(a*PI/3); k.beam([c*.82,.95,s*.82],[c*.98,.4,s*.98],.17,W1); k.beam([c*.98,.45,s*.98],[c*.9,0,s*.9],.15,W1); k.put(G.ico,c*.92,.07,s*.92,.13,.09,.13,W1)} k.put(G.cyl,0,.93,0,1.94,.2,1.94,W2); k.put(G.cyl,0,.9,0,1.98,.05,1.98,GOLD); k.put(G.cyl,0,1.07,0,2.16,.08,2.16,W1); pagoda(k,0,1.11,-.12,1.12);
    for(const q of [-1,1]){k.cyl(q*.74,1.11,.52,.06,.26,GOLD); for(let i=0;i<7;i++) k.put(G.ico,q*.74+Math.cos(i*2.4)*.05*Math.sqrt(i),1.44+.05*(i%3),.52+Math.sin(i*2.4)*.05*Math.sqrt(i),.075,.075,.075,['#f7f0df','#6d8a58','#e2699a'][i%3]); for(let i=0;i<3;i++) k.put(G.ico,q*(.3+i*.1),1.16+(i===1?.07:0),.78,.06,.06,.06,q<0?'#cf7d3a':'#b8332b')} k.cyl(0,1.11,.84,.1,.12,GOLD); for(const q of [-.03,.03]) k.box(q,1.2,.84,.01,.24,.01,'#8a4a3a'); k.lamp(0,2.2,1.6,'#ffc07a',15,7); k.lamp(0,3.9,-.4,'#ffb468',8,6)});
  // 中秋：烤肉架和圍著坐的人（n 張椅子），旁邊一箱飲料和文旦；煙在 life.js，從 SMOKE 的位置冒出來
  const SMOKE=[], pomelo=(k,x,y,z)=>{k.put(G.ico,x,y+.09,z,.095,.1,.095,pick(['#b9c25e','#a9b955','#c6c96a'])); k.put(G.tip,x,y+.21,z,.09,.08,.09,'#a9b955')};
  const griddle=(k,l,d=.42)=>{for(const q of [-1,1]) for(const w of [-1,1]) k.box(q*(l/2-.05),0,w*(d/2-.04),.03,.36,.03,'#55585b'); k.box(0,.34,0,l,.15,d,'#3a3a3d'); k.box(0,.46,0,l-.08,.035,d-.08,'#ff6a24',{glow:1.15}); const m=Math.round(l/.07); for(let i=0;i<=m;i++) k.box((i/m-.5)*(l-.04),.51,0,.012,.012,d,'#a7abae');
    for(let i=0;i<Math.round(l*9);i++){const x=R(-.5,.5)*(l-.16), z=R(-.5,.5)*(d-.14); k.put(...pick([[G.box,x,.535,z,.13,.03,.09,'#94452f'],[G.box,x,.535,z,.11,.03,.1,'#b8603c'],[G.cyl,x,.545,z,.05,.16,.05,'#e8b93a',{rz:PI/2}],[G.cyl,x,.545,z,.04,.14,.04,'#a83a2c',{rx:PI/2}],[G.ico,x,.54,z,.05,.03,.05,'#6d8a58'],[G.box,x,.535,z,.11,.025,.11,'#e6cfa0']]))} k.halo(0,.6,0,'#ff8a40',.5)};
  const seats=(k,n,r,a0=0)=>{for(let i=0;i<n;i++){const a=a0+i*PI*2/n; k.at(Math.sin(a)*r,0,Math.cos(a)*r,a,1,()=>stool(k,0,0,0,R(0,1)<.88))}};
  const grill=(k,set,id,x,z,n=4,y=.05)=>k.at(x,y,z,R(0,1.5),1,()=>{griddle(k,.75); seats(k,n,.98,.5); k.lamp(0,.95,0,'#ff8a40',6,4.5); SMOKE.push({id,c:set===corner,p:new V(0,.6,0).applyMatrix4(k.m).toArray()});
    k.at(1.2,0,-.9,.4,1,()=>{k.box(0,0,0,.55,.34,.36,pick(['#3f7fa6','#c4242a'])); k.box(0,.34,0,.58,.06,.39,'#f1ece0')}); k.at(-1.25,0,-.75,0,1,()=>{k.box(0,.3,0,.6,.04,.45,'#a9825a'); for(const q of [-1,1]) k.box(q*.26,0,0,.04,.3,.4,'#8a6748'); pomelo(k,-.15,.34,.05); pomelo(k,.08,.34,-.08); k.cyl(.2,.34,.12,.035,.24,'#6d8a58')}); person(k,-.95,.95,1,0,2.36,'fan')});
  // 廣場的長桌：烤好的肉、文旦、月餅
  const feast=(k,X,Y,r)=>{const [x,z]=plaza(X,Y); k.at(x,.2,z,r,1,()=>{k.box(0,.68,0,3.8,.05,.85,'#f1ece0'); k.box(0,.735,0,3.8,.006,.3,'#c4242a'); for(const q of [-1,1]) k.box(q*1.6,0,0,.08,.68,.6,'#8a6748'); for(let i=0;i<4;i++) for(const w of [-1,1]) k.at((i-1.5)*.92,0,w*.78,w>0?0:PI,1,()=>stool(k,0,0,0,R(0,1)<.85));
    for(let i=0;i<9;i++){const u=-1.7+i*.425; if(i%3===1){pomelo(k,u-.07,.74,.05); pomelo(k,u+.1,.74,-.06)} else if(i%3===0){k.put(G.cyl,u,.75,0,.36,.025,.36,'#e8e4da'); for(let j=0;j<4;j++) k.put(G.cyl,u+(j%2-.5)*.13,.785,((j>>1)-.5)*.13,.11,.05,.11,'#b0712f')} else{k.put(G.cyl,u,.75,.05,.34,.025,.34,'#e8e4da'); for(let j=0;j<4;j++) k.box(u+(j-1.5)*.07,.76,.05+(j%2)*.05,.06,.04,.12,'#94452f'); k.cyl(u+.12,.74,-.24,.035,.2,'#e2943a')}} k.lamp(0,2.2,0,'#ffd9a6',4,4.5)})};
  // 只在某段時間出現的人（h＝幾點到幾點，下雨不出來）：cast 是停著的一群，troupe 是同一個人擺好幾個、手腳會動；life.js 負責出現和收起
  const CAST=[], cast=(k,set,id,h,fn)=>{const q=new Kit(); q.m=k.m.clone(); fn(q); CAST.push({id,c:set===corner,h,g:solo(q.mesh(mat).geometry),at:[new THREE.Matrix4()]})}, spin=(k,x,y,z,r,s=1)=>k.m.clone().multiply(new THREE.Matrix4().compose(new V(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,r),new V(s,s,s)));
  const troupe=(k,set,id,h,walk,g,L)=>CAST.push({id,c:set===corner,h,walk,g,at:L.map(([x,y,z,f=0,s=1])=>spin(k,x,y+KERB*s,z,f-PI/2,s))}), puff=(k,set,id,x,y,z)=>SMOKE.push({id,c:set===corner,p:new V(x,y,z).applyMatrix4(k.m).toArray()});
  const lift=g=>{g.translate(0,KERB,0); const w=g.attributes.swing.array; for(let j=1;j<w.length;j+=2) w[j]+=KERB; return g};   // 走人行道的隊伍，不走馬路
  // 南瓜燈，臉朝 +z
  const jack=(k,x,y,z,r,f=0,lit=true)=>k.at(x,y,z,f,r,()=>{for(let i=0;i<7;i++){const a=PI/2+i*PI*2/7; k.put(G.ico,Math.cos(a)*.42,.76,Math.sin(a)*.42,.6,.76,.6,i%2?'#e5791f':'#d4650f')} k.put(G.cone,.04,1.55,0,.26,.4,.26,'#5f7a3c',{rz:-.25}); const Y='#ffc53a', e=(...P)=>tri(k,P.map(([a,b])=>[a,b,.98-Math.abs(a)*.16]),Y,1.5);
    for(const q of [-1,1]) e([q*.14,.86],[q*.5,.9],[q*.3,1.18]); e([-.07,.7],[.07,.7],[0,.84]); e([-.5,.62],[-.3,.36],[-.24,.54]); e([-.3,.36],[.3,.36],[.12,.52],[-.12,.52]); e([.5,.62],[.3,.36],[.24,.54]); e([-.24,.54],[-.3,.36],[-.12,.52]); e([.24,.54],[.3,.36],[.12,.52]); if(lit){k.halo(0,.8,.5,'#ff9a3c',2.1); k.lamp(0,1,1.3,'#ff9440',5,5)}});
  // 變裝的人，朝 +x；add 同 rig。plain 平常人、grad 學士服、bone 骷髏、sheet 白布鬼、witch 女巫、pump 南瓜頭、vamp 吸血鬼、jiang 殭屍、ox 牛頭、horse 馬面。up 舉一隻或兩隻手，pail 提南瓜桶
  const guise=(k,add,t,x=0,z=0,s=1,o={})=>k.at(x,0,z,0,s,()=>{const W2='#f1ece0', K='#1d1d23', on=(a,y,fn)=>add(a,y*s,fn,x), dots=(a,y,q,r,c,g=0)=>{for(const w of [-1,1]) k.put(G.ico,a,y,w*q,r,r*1.2,r,c,{glow:g})};
    const head=(c=SKIN,h='#26221f')=>{k.put(G.ico,.01,1.56,0,.12,.15,.12,c); k.put(G.ico,-.03,1.62,0,.13,.13,.135,h)}, legs=(c,b='#3d3b39',fn)=>{for(const q of [-1,1]) on(q,.82,()=>{k.box(0,0,q*.09,.15,.84,.15,c); k.box(.05,0,q*.09,.25,.07,.14,b); fn?.(q)})};
    const pail=()=>{k.put(G.ico,.06,.62,.3,.13,.12,.13,'#e5791f',{glow:.55}); k.box(.06,.72,.3,.02,.14,.02,K); for(const q of [-1,1]) k.put(G.ico,.18,.65,.3+q*.05,.025,.03,.025,'#ffd24a',{glow:1.4})}, arms=(c,h=SKIN,w=.1,fn)=>{for(const q of [-1,1]) if(o.up>1||o.up&&q>0) on(q*.35,1.34,()=>{k.beam([0,1.34,q*.21],[.06,1.66,q*.36],w,c); k.beam([.06,1.66,q*.36],[.1,1.9,q*.3],w*.9,c); k.put(G.ico,.1,1.97,q*.3,.055,.065,.055,h)}); else on(-q*.8,1.34,()=>{k.box(0,.86,q*.23,w,.5,w*.9,c); k.put(G.ico,.01,.82,q*.23,.05,.06,.05,h); fn?.(q); if(o.pail&&q>0) pail()})};
    ({plain(){const c=o.top??'#5d6a72'; k.box(0,.78,0,.2,.6,.36,c); legs(o.leg??'#3f4448'); head(SKIN,o.hair); if(o.long){k.box(-.09,1.32,0,.09,.32,.25,o.hair); k.put(G.cone,0,.6,0,.38,.6,.46,c)} arms(c)},
    grad(){const h=o.hood??'#e8a13a'; legs('#3f4448'); k.put(G.cone,0,.7,0,.5,.94,.56,K); k.box(0,.86,0,.24,.52,.4,K); for(const q of [-1,1]){k.beam([-.02,1.4,q*.15],[.13,1.3,q*.11],.06,h); k.beam([.13,1.3,q*.11],[.14,1.02,q*.02],.06,h)} head(SKIN,o.hair??pick(['#26221f','#3a2c22','#26221f'])); if(o.long) k.box(-.1,1.28,0,.09,.36,.25,o.hair??'#26221f'); arms(K,SKIN,.15); if(o.bunch){k.put(G.cone,.27,1.1,0,.24,.34,.24,'#f3ead8',{rx:PI}); for(let i=0;i<7;i++) k.put(G.ico,.27+Math.cos(i*1.05)*.11*(i?1:0),1.32+(i?0:.05),Math.sin(i*1.05)*.11*(i?1:0),.075,.075,.075,o.bunch[i%o.bunch.length])}},
    bone(){const b=(...a)=>k.box(...a,W2,{glow:.55}); k.box(0,.78,0,.19,.6,.32,K); for(let i=0;i<4;i++) b(0,.98+i*.095,0,.21,.045,.3-Math.abs(i-2)*.03); b(0,.84,0,.2,.52,.05); b(0,.8,0,.21,.08,.26); legs(K,W2,q=>{b(0,.46,q*.09,.165,.28,.055); b(0,.1,q*.09,.165,.28,.055)}); arms(K,W2,.09,q=>{b(0,1.12,q*.23,.105,.2,.045); b(0,.88,q*.23,.105,.18,.045)}); k.put(G.ico,.01,1.6,0,.15,.16,.14,W2,{glow:.6}); b(.07,1.4,0,.13,.09,.14); dots(.135,1.6,.055,.038,K); k.put(G.ico,.16,1.53,0,.02,.03,.018,K)},
    sheet(){const w='#f5f2ea', g={glow:.42}; legs(K); k.put(G.cone,0,.92,0,.74,1.1,.74,w,g); for(let j=0;j<8;j++) k.put(G.tip,Math.cos(j*.785)*.27,.33,Math.sin(j*.785)*.27,.24,.22,.24,w,{rx:PI,...g}); k.put(G.ico,0,1.54,0,.21,.26,.21,w,g); for(const q of [-1,1]) on(q*.35,1.28,()=>{k.beam([0,1.28,q*.16],[.42,1.36,q*.32],.15,w); tri(k,[[.04,1.26,q*.2],[.44,1.32,q*.33],[.38,.98,q*.32],[.1,.8,q*.26]],w,.4); if(o.pail&&q>0) k.at(.36,.4,-.02,0,1,pail)}); dots(.18,1.6,.075,.045,K); k.put(G.ico,.2,1.48,0,.03,.05,.035,K)},
    witch(){const D='#5a3f7d', E='#2b2138', h='#d06a2a'; legs('#2b2138'); k.put(G.cone,0,.62,0,.56,.96,.52,D); k.box(0,.84,0,.21,.54,.36,D); k.box(0,.84,0,.24,.08,.39,GOLD); head(SKIN,h); k.box(-.1,1.24,0,.1,.4,.28,h); k.put(G.cyl,-.02,1.71,0,.64,.035,.64,E); k.put(G.cyl,-.02,1.75,0,.33,.07,.33,'#e5791f'); k.put(G.tip,-.03,1.94,0,.31,.42,.31,E,{rz:.12}); k.put(G.tip,-.14,2.15,0,.14,.3,.14,E,{rz:.8}); arms(D,SKIN,.11,q=>{if(q>0&&!o.pail){k.beam([.02,.42,.3],[.1,1.6,.3],.035,'#a9824f'); k.put(G.cone,0,.27,.3,.24,.42,.24,'#c9a057')}})},
    pump(){const c='#54452f'; k.box(0,.78,0,.21,.6,.37,c); k.put(G.cone,0,.72,0,.36,.44,.46,c); k.box(0,1.28,0,.27,.1,.42,'#5f7a3c'); legs('#33363a'); arms(c); jack(k,0,1.34,0,.26,PI/2,false)},
    vamp(){const c='#26262d'; legs('#1d1d23'); k.put(G.cone,-.1,.76,0,.44,1.16,.72,c); k.box(.03,.3,0,.04,1,.42,'#a81f25'); k.box(.02,.78,0,.2,.6,.32,c); k.box(.12,.9,0,.02,.44,.13,W2); k.box(.13,1.28,0,.03,.07,.14,'#d8332a'); for(const q of [-1,1]) tri(k,[[-.12,1.3,q*.1],[.1,1.28,q*.22],[-.04,1.66,q*.27],[-.16,1.62,q*.14]],'#a81f25'); head('#ece6df','#141418'); dots(.115,1.57,.045,.02,'#b3262b',1); arms(c,'#ece6df')},
    jiang(){const c='#2b4478'; for(const q of [-1,1]) k.box(.06,0,q*.1,.27,.1,.14,K); k.put(G.cone,0,.52,0,.54,.94,.52,c); k.box(0,.78,0,.26,.6,.42,c); k.box(.135,.94,0,.02,.27,.27,GOLD); k.put(G.cyl,0,.13,0,.56,.08,.54,GOLD); k.put(G.ico,.01,1.52,0,.13,.16,.13,'#b4c6b6'); k.put(G.cyl,-.01,1.62,0,.42,.05,.42,K); k.put(G.cone,-.01,1.72,0,.34,.18,.34,'#c4242a'); k.put(G.ico,-.01,1.84,0,.05,.06,.05,GOLD); k.box(.15,1.34,0,.015,.32,.11,'#f2cf4a',{glow:.7}); k.box(.16,1.4,0,.012,.2,.03,'#c4242a'); for(const q of [-1,1]){k.beam([0,1.28,q*.2],[.56,1.32,q*.17],.14,c); k.beam([.54,1.32,q*.17],[.74,1.33,q*.16],.07,'#b4c6b6')}},
    ox(){beast('#8e2b24','#6b4630'); k.put(G.ico,.05,1.7,0,.21,.21,.2,'#6b4630'); k.put(G.ico,.24,1.62,0,.17,.12,.14,'#b98f72'); dots(.39,1.63,.055,.02,K); k.put(G.ring,.4,1.55,0,.14,.14,.14,GOLD,{ry:PI/2}); dots(.2,1.77,.11,.035,'#ffcf4a',1.4); for(const q of [-1,1]){k.beam([.03,1.84,q*.14],[.03,1.93,q*.34],.09,W2); k.beam([.03,1.93,q*.34],[.08,2.16,q*.4],.06,W2); k.put(G.ico,-.02,1.72,q*.24,.05,.06,.1,'#6b4630')} k.box(-.1,1.5,0,.14,.32,.26,'#33241c');
      k.beam([.32,.1,-.36],[.32,2.2,-.36],.045,'#80604a'); for(const q of [-1,0,1]) k.beam([.32,2.15,-.36+q*.13],[.32,q?2.42:2.55,-.36+q*.13],.04,'#dfe4e4'); k.beam([.32,2.17,-.5],[.32,2.17,-.22],.045,'#dfe4e4')},
    horse(){beast('#2b5a78','#d8cdb8'); k.put(G.ico,.03,1.74,0,.17,.2,.15,'#d8cdb8'); k.beam([.06,1.72,0],[.38,1.5,0],.2,'#d8cdb8'); k.put(G.ico,.4,1.49,0,.1,.09,.11,'#a58f7c'); dots(.17,1.78,.1,.035,'#ffcf4a',1.4); for(const q of [-1,1]) k.put(G.tip,0,1.98,q*.09,.09,.22,.07,'#d8cdb8'); for(let i=0;i<6;i++) k.put(G.ico,.06-i*.05,1.95-i*.09,0,.08,.09,.05,'#33241c'); k.beam([.1,1.64,.1],[.38,1.56,.1],.025,'#c4242a'); k.beam([.1,1.64,-.1],[.38,1.56,-.1],.025,'#c4242a');
      k.beam([.32,.1,.36],[.32,2,.36],.045,'#80604a'); k.put(G.cyl,.32,2.12,.36,.17,.5,.17,'#5b5e63'); for(let i=0;i<12;i++) k.put(G.tip,.32+Math.cos(i*2.1)*.1,1.94+i*.032,.36+Math.sin(i*2.1)*.1,.05,.08,.05,'#dfe4e4',{rz:-Math.cos(i*2.1)*1.4,rx:Math.sin(i*2.1)*1.4})}})[t]();
    function beast(c,f){legs('#33241c','#1d1d23'); k.put(G.cone,0,.62,0,.6,.62,.6,c); k.put(G.cyl,0,.36,0,.61,.06,.61,GOLD); k.box(0,.82,0,.28,.58,.46,c); k.put(G.ico,.1,1.12,0,.1,.18,.17,GOLD); k.box(0,.84,0,.32,.1,.5,GOLD); k.put(G.ico,.15,.9,0,.06,.08,.08,'#d8332a'); for(const q of [-1,1]){k.put(G.ico,0,1.36,q*.27,.15,.1,.14,GOLD); on(-q*.25,1.32,()=>{k.beam([0,1.32,q*.27],[.08,1.06,q*.36],.13,c); k.beam([.08,1.06,q*.36],[.3,1.12,q*.35],.11,f); k.put(G.ico,.33,1.13,q*.36,.06,.07,.06,f)})}}});
  const who=(k,t,x,y,z,f,s=1,o)=>k.at(x,y,z,f-PI/2,1,()=>guise(k,(a,b,fn)=>fn(),t,0,0,s,o));   // 停著的變裝人，朝 f（同 person）
  // 蹲著的人，朝 +z
  const squat=(k,x,z,y,f,c=pick(['#5d6a72','#8c6f5c','#d6cdbd','#74806a','#b8483c','#4f6f86','#d9a53a']),l='#3f4448',h=pick(['#26221f','#3a2c22','#8d8780']))=>k.at(x,y,z,f,1,()=>{for(const q of [-1,1]){k.box(q*.12,0,.06,.13,.07,.26,'#3d3b39'); k.beam([q*.12,.05,0],[q*.16,.46,.22],.13,l); k.beam([q*.16,.46,.22],[q*.1,.3,-.18],.15,l); arm(k,q,c,[q*.19,.82,.06],[q*.2,.5,.28],[q*.07,.3,.46])} k.put(G.box,0,.6,-.07,.35,.58,.22,c,{rx:.32}); k.put(G.ico,0,1.03,.1,.12,.15,.12,SKIN); k.put(G.ico,0,1.09,.06,.14,.13,.13,h)});

  // ---- 端午 ----
  // 龍舟：船頭朝 +x，長約 10 公尺，架在木架上；A、B 是鱗片的兩個顏色
  const boat=(k,x,z,r,s,A,B)=>k.at(x,.05,z,r,s,()=>{const N=30, P=(i,f,q)=>{const t=i/N*2-1, u=Math.abs(t), lo=.42+.5*u**4, hi=.95+.4*u**3, w=.54*(1-u**3)+.07; return [t*4.4,lo+(hi-lo)*f,q*w*(.45+.55*Math.sqrt(f))]}, W2='#f6f0e4';
    for(let i=0;i<N;i++){for(const q of [-1,1]){for(let j=0;j<4;j++) tri(k,[P(i,j/4,q),P(i+1,j/4,q),P(i+1,(j+1)/4,q),P(i,(j+1)/4,q)],j===3?W2:(i+j)%2?A:B); k.beam(P(i,1,q),P(i+1,1,q),.08,GOLD)} const m=(f,a)=>P(i+a,f,1); tri(k,[P(i,0,-1),P(i+1,0,-1),m(0,1),m(0,0)],'#6b4c36'); if(i>1&&i<N-2){const h=(a,q)=>{const v=P(i+a,.45,q); return [v[0],v[1],v[2]*.96]}; tri(k,[h(0,-1),h(1,-1),h(1,1),h(0,1)],'#a9825a')}}
    for(let i=0;i<9;i++) k.box((i-4.4)*.7,.84,0,.2,.05,.94,'#c9a57c'); for(const q of [-3,0,3]){k.box(q,0,0,.14,.1,1.5,'#80604a'); for(const w of [-1,1]) k.beam([q,.08,w*.6],[q,.52,w*.3],.1,'#80604a'); k.box(q,.38,0,.14,.08,.8,'#80604a')}
    k.put(G.cyl,3.05,1.1,0,.56,.42,.56,'#c4242a'); for(const y of [.92,1.3]) k.put(G.cyl,3.05,y,0,.59,.05,.59,y>1?'#efe4cc':GOLD); k.cyl(-3.8,.9,0,.025,2,'#a9824f'); tri(k,[[-3.8,2.9,0],[-3.8,2.1,0],[-5,2.5,.1]],A); tri(k,[[-3.8,2.75,.02],[-3.8,2.25,.02],[-4.6,2.5,.1]],GOLD); tri(k,[[-3.8,2.75,-.02],[-3.8,2.25,-.02],[-4.6,2.5,.06]],GOLD);
    for(let i=0;i<6;i++){const a=4.25+i*.13, y=1.2+i*.17; k.put(G.ico,a,y,0,.27-i*.008,.2,.25,i%2?A:B); k.put(G.tip,a-.26,y+.1,0,.16,.34,.1,i%2?GOLD:'#d8332a',{rz:1.1}); k.put(G.ico,a+.16,y-.06,0,.14,.1,.2,W2)}
    k.put(G.ico,5.08,2.26,0,.4,.29,.31,A); k.put(G.ico,5.5,2.22,0,.32,.16,.25,A); k.put(G.ico,5.77,2.32,0,.11,.1,.21,GOLD); k.put(G.box,5.45,2.04,0,.5,.12,.34,'#c4242a',{rz:-.1}); k.put(G.ico,5.42,1.9,0,.36,.08,.22,A,{rz:-.2}); k.put(G.box,5.62,2,0,.42,.025,.13,'#e2566a',{rz:-.15});
    for(const q of [-1,1]){k.put(G.ico,5.24,2.45,q*.21,.13,.14,.12,W2); k.put(G.ico,5.33,2.47,q*.25,.062,.075,.06,'#141412'); k.put(G.ico,5.22,2.59,q*.21,.17,.05,.12,GOLD); k.beam([4.98,2.48,q*.15],[4.68,2.86,q*.28],.08,GOLD); k.beam([4.68,2.86,q*.28],[4.42,3,q*.34],.06,GOLD); k.beam([4.76,2.76,q*.25],[4.86,3.06,q*.38],.055,GOLD); k.put(G.ico,4.92,2.28,q*.33,.14,.1,.05,B); k.beam([5.7,2.2,q*.2],[6.15,2.46,q*.42],.028,GOLD); for(let j=0;j<4;j++) k.put(G.tip,5.36+j*.13,2.09,q*.17,.06,.12,.06,W2,{rx:PI}); for(let j=0;j<3;j++) k.put(G.tip,5.2+j*.13,1.76,q*.1,.1,.34,.08,W2,{rx:PI}); for(let j=0;j<4;j++) k.put(G.tip,4.72-j*.05,2.42-j*.18,q*.24,.2,.34,.09,j%2?GOLD:'#d8332a',{rz:.9})}
    for(let i=0;i<7;i++){const a=i*.9; k.put(G.ico,5.02+Math.cos(a)*.1*(i?1:0),2.62,Math.sin(a)*.1*(i?1:0),.085,.075,.085,'#e0322c')} for(const q of [-1,1]) k.beam([5,2.6,q*.1],[4.9,1.7,q*.42],.05,'#e0322c');
    for(let i=0;i<7;i++){const a=-4.25-i*.17, y=1.22+i*.16+i*i*.02; k.put(G.ico,a,y,0,.22-i*.02,.17-i*.012,.17-i*.016,i%2?A:B); k.put(G.tip,a+.06,y+.2,0,.14,.26,.07,i%2?GOLD:'#d8332a')} for(const q of [-1,0,1]) k.beam([-5.35,2.9,0],[-5.75,3.25+(q?0:.2),q*.28],.09,[GOLD,'#d8332a',GOLD][q+1])});
  // 划手，拿著槳，朝 f
  const rower=(k,x,z,f,c,y=.05)=>{who(k,'plain',x,y,z,f,1,{top:c,leg:'#26262c',hair:pick(['#26221f','#3a2c22'])}); k.at(x,y,z,f,1,()=>{k.box(0,1.02,.105,.2,.18,.01,'#f1ece0'); k.cyl(.29,0,.08,.022,1.5,'#c9a57c'); k.box(.29,1.45,.08,.17,.42,.035,'#e2b04a')})};
  const zong=(k,x,y,z,s=1)=>{k.put(G.tip,x,y,z,.17*s,.17*s,.15*s,pick(['#7f8f4e','#8d9a5a','#6f8248']),{rx:PI,ry:R(0,3)}); k.box(x,y-.005,z,.13*s,.015,.12*s,'#e6d9b4')};
  // 包粽子的長桌：一頭是蒸籠，後面掛滿一串串粽子
  const wrapt=(k,set,id,X,Y,r)=>{const [x,z]=plaza(X,Y); k.at(x,.2,z,r,1,()=>{k.box(0,.68,0,3.6,.05,.9,'#c9a57c'); for(const q of [-1,1]) k.box(q*1.5,0,0,.08,.68,.7,'#8a6748');
    for(let i=0;i<7;i++){const u=-1.5+i*.5; if(i%3===0){k.put(G.cyl,u,.79,0,.44,.16,.44,'#c8cdd0'); k.put(G.cyl,u,.875,0,.38,.02,.38,'#f3ecd9')} else if(i%3===1){for(let j=0;j<4;j++) k.put(G.box,u,.73+j*.012,.02,.4,.012,.13,j%2?'#5f7d3f':'#7a9350',{ry:R(-.2,.2)})} else for(let j=0;j<6;j++) zong(k,u+(j%3-1)*.14,.8,(j>2?.1:-.08))}
    k.at(0,0,-1.75,0,1,()=>{for(const q of [-1,1]) k.cyl(q*1.5,0,0,.04,2.05,'#a9824f'); k.beam([-1.6,2,0],[1.6,2,0],.05,'#a9824f'); for(let i=0;i<7;i++){const u=(i-3)*.42; k.box(u,1.55,0,.02,.45,.02,'#e6d9b4'); for(let j=0;j<9;j++){const a=j*2.4, h=1.58-j*.075; zong(k,u+Math.cos(a)*(.05+j*.008),h,Math.sin(a)*(.05+j*.008),.92)}}});
    k.at(2.45,0,-.1,0,1,()=>{k.put(G.cyl,0,.26,0,.74,.52,.74,'#5b5e63'); k.put(G.cyl,0,.5,0,.6,.04,.6,'#ff8a3c',{glow:1}); k.put(G.cyl,0,.72,0,.8,.4,.8,'#c8cdd0'); for(let i=0;i<2;i++) k.put(G.cyl,0,1.02+i*.2,0,.76,.18,.76,i?'#c9a16a':'#b98f58'); k.put(G.cone,0,1.28,0,.78,.12,.78,'#c9a16a'); puff(k,set,id,0,1.3,0)}); k.lamp(0,2.3,.3,'#ffd9a6',5,5)});
    cast(k,set,id,[8,20.5],k=>k.at(x,.2,z,r,1,()=>{for(let i=0;i<4;i++) for(const w of [-1,1]) if(w>0||i%2) k.at((i-1.5)*.85,0,w*.82,w>0?0:PI,1,()=>stool(k,0,0,0,true)); person(k,2.5,.95,1,0,PI,'fan')}))};
  // 立蛋：紅布上一顆顆站好的蛋，正午才有人圍著蹲下
  const eggs=(k,set,id,X,Y,n)=>{const [x,z]=plaza(X,Y); k.at(x,.2,z,R(0,1),1,()=>{k.box(0,0,0,1.5,.03,1.5,'#c4242a'); for(let i=0;i<n*2-1;i++){const a=i*2.4, q=.62*Math.sqrt(i/(n*2-1)); k.put(G.ico,Math.cos(a)*q,.14,Math.sin(a)*q,.085,.115,.085,pick(['#f3e3cc','#f7f1e4','#e8c9a6']))}}); cast(k,set,id,[10.7,13.6],k=>{for(let i=0;i<n;i++){const a=i*PI*2/n+.2; squat(k,x+Math.sin(a)*1.22,z+Math.cos(a)*1.22,.2,a+PI)} person(k,x+1.9,z+1.2,1,.2,-2.2,'photo')})};

  // ---- 畢業季 ----
  // 鳳凰木：把街邊的樹冠壓扁撐開，換成橘紅色；PETAL 是花瓣掉落的位置，life.js 用
  const PETAL=[], FLAME=['#e2491c','#ee6426','#d63a1a','#f58436','#e2491c'], kerbside=(s,set,id)=>s.t==='tree'&&(s.m.elements[14]>=6.5||id==='agkon'&&set===corner&&s.m.elements[12]>9.8);
  const bloom=(k,s,set,id)=>{const e=s.m.elements, X=e[12], Z=e[14], a=s.from+G.cone.p.length, g=s.m.getMaxScaleOnAxis(); let top=-1e9; for(let i=a+1;i<s.to;i+=3) top=Math.max(top,k.p[i]); for(let i=s.face+G.cone.i.length;i<s.end;i+=3){const t=[0,1,2].map(q=>k.i[i+q]*3), c=col(R(0,1)<.5-.48*Math.min(1,(1-(top-(k.p[t[0]+1]+k.p[t[1]+1]+k.p[t[2]+1])/3)/(3.2*g))*1.6)?pick(LEAF):pick(FLAME)); t.forEach((j,q)=>{const f=.8+.28*(1-(top-k.p[j+1])/(3.2*g)); k.dot(v.set(X+(k.p[j]-X)*1.28,top-(top-k.p[j+1])*.6,Z+(k.p[j+2]-Z)*1.28),{r:c.r*f,g:c.g*f,b:c.b*f}); k.i[i+q]=k.i.pop()})}   // 每一面自己一個顏色，所以頂點不共用
   
    at(k,s.m,()=>{for(let i=0;i<5;i++){const b=i*1.257; k.beam([0,2.3,0],[Math.cos(b)*1.3,3.5,Math.sin(b)*1.3],.14,C.trunk)}}); PETAL.push({id,c:set===corner,p:[X,top-1.5*g,Z],r:3*g});
    for(let i=0;i<60;i++){const b=R(0,6.28), q=3.6*g*Math.sqrt(R(0,1)), x=X+Math.cos(b)*q, z=Z+Math.sin(b)*q, u=R(0,6), w=R(.09,.15); if(z<11&&!(set===corner&&x>11)) tri(k,[[x+Math.cos(u)*w,e[13]+.065,z+Math.sin(u)*w],[x+Math.cos(u+2.3)*w,e[13]+.065,z+Math.sin(u+2.3)*w],[x+Math.cos(u+3.9)*w,e[13]+.065,z+Math.sin(u+3.9)*w]],pick(FLAME))}};
  // 展台上的模型：扭轉的塔、合院、連排斜屋頂、構架、台地、弧牆
  const plinth=(k,x,z,y,r,n)=>k.at(x,y,z,r,1,()=>{const M='#f6f3ec', B='#c9a57c', Y=.94; k.box(0,0,0,1,.88,1,'#efeae0'); k.box(0,.88,0,.94,.06,.94,B); k.lamp(0,2.3,.5,'#ffe2b8',7,3.8);
    [()=>{for(let i=0;i<13;i++) k.put(G.box,0,Y+.03+i*.062,0,.36-i*.008,.035,.36-i*.008,M,{ry:i*.13}); k.cyl(0,Y,0,.08,.8,B); k.box(.32,Y,.28,.18,.14,.18,M); k.box(-.32,Y,-.26,.2,.2,.2,M)},
     ()=>{for(const q of [-1,1]){k.box(q*.3,Y,0,.17,.24,.78,M); k.box(0,Y,q*.31,.44,.17,.16,M); k.gable(q*.3,Y+.24,0,.19,.07,.8,'#b8483c')} for(const [a,b] of [[-.08,.06],[.1,-.07]]) k.put(G.ico,a,Y+.12,b,.08,.1,.08,'#8a9a5b')},
     ()=>{for(let i=0;i<4;i++){const h=.16+((i*7)%4)*.06; k.box((i-1.5)*.21,Y,0,.19,h,.5,i%2?M:B); k.at((i-1.5)*.21,Y+h,0,PI/2,1,()=>k.gable(0,0,0,.52,.13,.2,M))}},
     ()=>{for(let i=0;i<4;i++) for(let j=0;j<3;j++) k.box((i-1.5)*.24,Y,(j-1)*.28,.022,.56,.022,B); for(const y of [.18,.36,.54]) for(let i=0;i<4;i++) k.box((i-1.5)*.24,Y+y,0,.022,.022,.58,B); for(const y of [.18,.36,.54]) for(let j=0;j<3;j++) k.box(0,Y+y,(j-1)*.28,.74,.022,.022,B); k.box(.12,Y+.2,.14,.46,.015,.26,M); k.box(-.12,Y+.38,-.14,.46,.015,.26,M)},
     ()=>{for(let i=0;i<6;i++) k.box(-.05-i*.03,Y+i*.05,-.03*i,.84-i*.12,.05,.84-i*.1,i%2?'#d8b98f':B); k.box(.12,Y+.3,-.05,.62,.13,.17,M); k.box(.36,Y,-.05,.03,.3,.03,M)},
     ()=>{for(let i=0;i<13;i++){const a=i*.24-.3; k.put(G.box,Math.cos(a)*.33,Y+.12+i*.018,Math.sin(a)*.33,.03,.24+i*.036,.1,M,{ry:-a})} k.put(G.cyl,0,Y+.02,0,.36,.04,.36,B); k.box(-.2,Y,-.3,.24,.12,.16,M)}][n%6]()});
  // 圖板：兩面都有圖，一張透視、一張平面、下面一排剖面和文字
  const easel=(k,x,z,y,r,n)=>k.at(x,y,z,r,1,()=>{for(const q of [-1,1]){k.box(q*1.32,0,0,.07,2.35,.07,'#33363a'); k.box(q*1.32,0,0,.09,.05,.8,'#33363a')} k.box(0,.42,0,2.56,1.86,.05,'#f8f6f1'); const T=['#dfa06a','#8fa9b8','#cfc3ad','#5f6f7d'][n%4], D='#3b4046';
    for(const q of [0,PI]) k.at(0,0,0,q,1,()=>{const b=(x,y,w,h,c,e=.03)=>k.box(x,y,e,w,h,.012,c); b(-.55,1.18,1.2,.94,T); b(-.55,1.18,1.2,.26,'#b9ad98',.034); [[-.95,.42,.2],[-.68,.62,.26],[-.38,.36,.24],[-.14,.52,.16]].forEach(([u,h,w],i)=>b(u,1.38,w,h*(.8+((n+i)%3)*.18),i%2?'#f4efe4':D,.038)); for(const [u,v,w,h] of [[.62,1.22,.94,.02],[.62,2.06,.94,.02],[.16,1.22,.02,.86],[1.08,1.22,.02,.86],[.5,1.22,.02,.5],[.5,1.7,.4,.02],[.84,1.46,.24,.02],[.78,1.46,.02,.6]]) b(u,v,w,h,D); b(0,.66,2.3,.02,D); for(let i=0;i<7;i++) b(-.95+i*.2,.68,.13,.1+((i*5+n)%4)*.07,i%2?'#9aa3a8':D,.034); for(let i=0;i<5;i++) b(.78,.7+i*.075,.6-(i%3)*.1,.022,'#a8a49b')});
    k.lamp(0,2.5,.9,'#ffe2b8',10,4.6); k.lamp(0,2.5,-.9,'#ffe2b8',6,4)});
  // ---- 中元 ----
  // 供品：疊起來的飲料、餅乾、泡麵、水果、插香的白飯，每樣插一支普渡旗
  const FLAG=['#e2699a','#f2c33c','#6fae5a','#f1ece0','#d8332a'], snack=(k,x,y,z,n)=>{const c=()=>pick(['#d8332a','#2f6fb5','#f2b92c','#3f8a5c','#e58a2c','#8e1f4f','#f1ece0']);
    [()=>{const a=c(); for(let i=0;i<3;i++) for(let j=0;j<3-i;j++) for(const w of [-1,1]) k.cyl(x+(j-(2-i)/2)*.1,y+i*.13,z+w*.06,.045,.125,a)}, ()=>{const a=c(); k.box(x,y,z,.3,.2,.24,a); k.box(x,y+.06,z+.122,.2,.09,.004,'#f6f1e4'); k.box(x,y+.2,z,.26,.17,.2,c())}, ()=>{for(let i=0;i<5;i++) k.put(G.ico,x+(i%3-1)*.1+(i>2?.05:0),y+.06+(i>2?.09:0),z+(i%2-.5)*.08,.065,.065,.065,n%2?'#cf7d3a':'#b8332b')},
     ()=>{k.put(G.ico,x,y+.13,z,.095,.14,.095,'#d9a53a',{rough:.1}); for(let i=0;i<5;i++) k.beam([x,y+.25,z],[x+Math.cos(i*1.26)*.1,y+.42,z+Math.sin(i*1.26)*.1],.03,'#5f7d3f')}, ()=>{k.put(G.cyl,x,y+.06,z,.2,.12,.2,'#f1ece0'); k.put(G.ico,x,y+.12,z,.09,.05,.09,'#fbf7ee')}, ()=>{for(let i=0;i<4;i++) k.put(G.box,x+(i-1.5)*.08,y+.13,z,.07,.26,.2,c(),{rz:.12})}][n%6](); if(n%2===0){const h=y+.62; k.beam([x,y,z-.06],[x,h,z-.06],.012,'#a9824f'); tri(k,[[x,h,z-.06],[x,h-.17,z-.06],[x+.2,h-.085,z-.05]],pick(FLAG))} else{k.beam([x+.05,y,z],[x+.05,y+.36,z],.012,'#8a4a3a'); k.put(G.ico,x+.05,y+.37,z,.018,.018,.018,'#ff8a4a',{glow:1.5})}};
  const offer=(k,x,z,r,l)=>k.at(x,.05,z,r,1,()=>{k.box(0,.7,0,l,.05,.8,'#8a4a3a'); for(const q of [-1,1]) k.box(0,.12,q*.39,l,.58,.02,'#c4242a'); for(const q of [-1,1]) k.box(0,.6,q*.4,l,.08,.02,GOLD); const n=Math.floor(l/.4); for(let i=0;i<n;i++) for(const w of [-1,1]) snack(k,(i-(n-1)/2)*.4,.75,w*.2,Math.floor(R(0,6)));
    for(let i=0;i<=l/2;i++){const u=(i-l/4)*1.9; k.cyl(u,.75,0,.035,.24,'#d8332a'); k.put(G.tip,u,1.05,0,.055,.1,.055,'#ffd58a',{glow:1.5}); k.lamp(u,1.35,0,'#ffb870',2.4,3.6)}});
  // 紙糊的大士爺：青面獠牙，頭上有觀音，背後是紙糊的神龕；正面朝 +z
  const dashi=(k,x,z,r,s)=>k.at(x,.05,z,r,s,()=>{const T='#3f8fa0', Rd='#d8332a', W2='#f6f0e4'; k.box(0,0,-.2,3.2,.55,1.9,'#b98f58'); k.box(0,.12,.76,3,.34,.03,Rd); for(let i=0;i<7;i++) k.put(G.cyl,(i-3)*.42,.29,.78,.26,.03,.26,HUES[i%6],{rx:PI/2});
    k.box(0,.55,-1.05,3.3,4,.06,'#2f5f9f'); for(let i=0;i<11;i++){const a=PI*i/10; k.put(G.tip,Math.cos(a)*1.25,2.75+Math.sin(a)*1.35,-.98,.42,.6,.04,i%2?'#f2b92c':'#e2699a',{rz:a-PI/2})} for(const q of [-1,1]){k.cyl(q*1.6,.55,.55,.07,3.9,Rd); k.box(q*1.62,.55,-.3,.05,3.9,1.5,'#3f8a5c'); for(let i=0;i<4;i++) k.put(G.cyl,q*1.6,1+i*.9,.62,.22,.05,.22,GOLD,{rx:PI/2})} k.gable(0,4.5,-.2,4.1,.9,2.6,'#f2b92c'); k.box(0,4.38,.75,3.7,.26,.08,Rd); for(let i=0;i<8;i++) k.put(G.tip,(i-3.5)*.44,4.3,.8,.4,.3,.04,HUES[i%6],{rx:PI}); for(const q of [-1,1]) k.put(G.tip,q*2,5,-.2,.3,.8,.2,'#3f8f6a',{rz:q*-.7});
    for(const q of [-1,1]){k.beam([q*.24,1.6,0],[q*.42,.62,.12],.34,'#3f8a5c'); k.box(q*.44,.55,.2,.32,.2,.6,'#1d1d23'); k.put(G.cyl,q*.42,.86,.13,.42,.1,.42,GOLD)} k.put(G.cone,0,1.62,0,1.2,.8,.86,Rd); k.put(G.cyl,0,1.28,0,1.24,.08,.9,GOLD); k.put(G.ico,0,2.22,0,.52,.56,.38,GOLD); k.put(G.ico,0,1.98,.26,.24,.22,.18,'#3f8a5c'); k.put(G.ico,0,1.98,.4,.1,.1,.08,W2); k.put(G.cyl,0,1.78,0,.98,.12,.72,'#2f6fb5');
    for(const q of [-1,1]){k.put(G.ico,q*.54,2.52,0,.26,.2,.26,Rd); k.put(G.ico,q*.36,2.3,.3,.13,.13,.07,'#3f8a5c')} k.beam([.56,2.46,0],[.98,2.2,.25],.24,'#2f6fb5'); k.beam([.98,2.2,.25],[1.02,2.8,.42],.19,T); k.put(G.ico,1.02,2.88,.44,.12,.12,.12,T); k.beam([-.56,2.46,0],[-.92,2.05,.2],.24,'#2f6fb5'); k.beam([-.92,2.05,.2],[-.52,1.86,.5],.19,T); k.beam([1.02,2.3,.5],[1.02,3.9,.44],.05,'#a9824f'); tri(k,[[1.02,3.9,.45],[1.02,3.2,.47],[.3,3.5,.5]],'#f2c33c');
    k.put(G.ico,0,3.06,.05,.33,.36,.31,T); for(const q of [-1,1]){k.put(G.ico,q*.14,3.14,.32,.1,.1,.06,W2); k.put(G.ico,q*.14,3.14,.38,.045,.05,.03,'#141412'); k.put(G.box,q*.14,3.27,.33,.2,.05,.06,Rd,{rz:q*.35}); k.put(G.tip,q*.12,2.98,.34,.05,.14,.05,W2); k.put(G.ico,q*.34,3.04,.02,.07,.13,.07,T); k.beam([q*.2,3.34,0],[q*.34,3.72,-.02],.09,GOLD); k.beam([q*.4,2.5,-.3],[q*.95,3.8,-.6],.035,'#a9824f'); tri(k,[[q*.95,3.8,-.6],[q*.8,3.4,-.55],[q*1.35,3.45,-.6]],q>0?Rd:'#3f8a5c')} k.put(G.ico,0,3.05,.36,.08,.07,.07,'#357f8f'); k.box(0,2.86,.3,.26,.09,.08,Rd); k.box(0,2.64,.33,.1,.24,.03,'#e2566a'); for(let i=0;i<9;i++) k.put(G.tip,(i-4)*.075,3.44+.05*(4-Math.abs(i-4)),.1,.1,.26,.1,i%2?GOLD:Rd);
    k.put(G.cyl,0,3.68,.02,.34,.07,.34,'#e2699a'); k.put(G.cone,0,3.84,.02,.24,.3,.2,W2); k.put(G.ico,0,4.05,.03,.075,.09,.075,'#f3d9c6'); k.put(G.cyl,0,4.06,-.06,.34,.02,.34,'#ffe08a',{rx:PI/2,glow:.8}); k.lamp(0,3.3,1.7,'#ffd09a',15,6.5); k.lamp(0,1.2,1.7,'#ffb870',5,4)});
  // 燈篙：留著竹葉的長竹竿，掛一串燈和招魂的旛
  const bamboo=(k,x,z,h=9.4)=>k.at(x,.03,z,0,1,()=>{for(let i=0;i<12;i++){k.cyl(0,i*h/12,0,.075-i*.0035,h/12,'#8f9f52'); k.cyl(0,i*h/12,0,.09-i*.0035,.04,'#6f7f3c')} for(let i=0;i<16;i++){const a=i*2.4, y=h-1.4+i*.11, l=.95-i*.03, X=Math.cos(a)*l, Z=Math.sin(a)*l; k.beam([0,y,0],[X,y+.35,Z],.025,'#7f8f4e'); for(let j=0;j<4;j++) tri(k,[[X*(.45+j*.18),y+.16+j*.06,Z*(.45+j*.18)],[X*(.5+j*.18)+Math.cos(a+1.4)*.34,y+.02+j*.05,Z*(.5+j*.18)+Math.sin(a+1.4)*.34],[X*(.62+j*.18),y+.2+j*.06,Z*(.62+j*.18)]],j%2?'#6f8248':'#8a9a5b')}
    k.beam([-.75,h-2.1,0],[.75,h-2.1,0],.05,'#a9824f'); for(let i=0;i<6;i++){const y=h-2.55-i*.62; k.box(.68,y+.2,0,.015,.62,.015,C.dark); k.put(G.cyl,.68,y,0,.32,.36,.32,'#ffd77a',{glow:1.25}); for(const q of [-1,1]) k.put(G.cyl,.68,y+q*.19,0,.26,.04,.26,'#c4242a'); k.box(.68,y-.1,.165,.09,.2,.01,'#c4242a'); k.halo(.68,y,0,'#ffb45a',.75); if(i%2) k.lamp(.68,y,0,'#ffc070',5,5.5)} k.put(G.tip,.68,h-2.24,0,.62,.2,.62,'#c9a057');
    k.box(-.68,h-6.2,0,.52,3.9,.02,'#f2c33c'); k.box(-.68,h-6.2,0,.4,3.5,.03,'#f6e3a0'); for(let i=0;i<7;i++) k.box(-.68,h-5.9+i*.46,0,.2,.26,.035,'#a81f25'); for(const q of [-1,0,1]) k.box(-.68+q*.18,h-6.9,0,.1,.75,.02,q?'#d8332a':'#3f8a5c')});
  // 燒金紙的鐵桶，旁邊一疊疊金紙
  const burner=(k,set,id,x,z)=>k.at(x,.05,z,0,1,()=>{for(const q of [0,1,2]) k.cyl(Math.cos(q*2.1)*.34,0,Math.sin(q*2.1)*.34,.03,.2,'#3a3a3d'); k.put(G.cyl,0,.65,0,.98,.92,.98,'#6b6a66'); for(const y of [.3,.66,1.08]) k.put(G.cyl,0,y,0,1.02,.05,1.02,'#55534f'); for(let i=0;i<10;i++) k.put(G.cyl,Math.cos(i*.63)*.49,.45,Math.sin(i*.63)*.49,.1,.03,.1,'#ff7a2e',{rx:PI/2,ry:PI/2-i*.63,glow:1.4}); for(const [a,b,h,c] of [[0,0,.75,'#ffb347'],[.18,.1,.5,'#ff7a2e'],[-.17,.12,.56,'#ff8f3a'],[.02,-.2,.46,'#ff6a24']]) k.put(G.tip,a,1.02+h/2,b,.32,h,.32,c,{glow:1.5}); k.halo(0,1.3,0,'#ff9a4a',1.3); k.lamp(0,1.6,0,'#ff8a40',15,7); puff(k,set,id,0,1.4,0); puff(k,set,id,.1,1.5,.1);
    for(let i=0;i<5;i++) k.box(.95+(i%3)*.3-.1,i>2?.24:0,.1+(i>2?.02:0),.26,.24,.2,i%2?'#e9c86a':'#d9b04a')});
  // ---- 萬聖節 ----
  // DJ 台：鋼架掛燈和大南瓜，正面朝 +z
  const booth=k=>{k.box(0,0,0,6.4,.5,3,'#26262a'); for(let i=0;i<8;i++) k.box((i-3.5)*.8,.05,1.51,.76,.4,.03,i%2?'#e5791f':'#4a3563'); for(const q of [-1,1]){for(const w of [-1.2,1.2]) for(const e of [-.12,.12]) k.cyl(q*2.9+e,.5,w,.03,3.6,'#949b9a'); k.box(q*2.9,4,0,.34,.1,2.8,'#949b9a'); for(let i=0;i<6;i++) for(const w of [-1.2,1.2]) k.beam([q*2.9-.12,.6+i*.58,w],[q*2.9+.12,1.18+i*.58,w],.025,'#949b9a'); k.box(q*2.35,.5,.7,.72,1,.6,'#1d1d23'); k.box(q*2.35,1.5,.7,.72,.8,.56,'#26262a'); for(const [y,r] of [[.95,.5],[1.72,.36],[2.08,.2]]) k.put(G.cyl,q*2.35,y,1.02,r,.04,r,'#56514c',{rx:PI/2})}
    for(const w of [-1.2,1.2]) for(const y of [3.86,4.1]) k.box(0,y,w,6,.05,.05,'#949b9a'); for(let i=0;i<11;i++) k.beam([-2.8+i*.51,3.88+(i%2)*.24,1.2],[-2.29+i*.51,4.12-(i%2)*.24,1.2],.025,'#949b9a'); [['#ff8526',-2],['#b06cff',-1],['#ff8526',0],['#b06cff',1],['#ff8526',2]].forEach(([c,x])=>{k.put(G.cyl,x,3.72,1.2,.26,.26,.26,'#1d1d23',{rx:.5}); k.put(G.cyl,x,3.6,1.27,.22,.03,.22,c,{rx:.5,glow:1.5}); k.halo(x,3.58,1.3,c,.9); k.lamp(x,2.6,1.9,c,9,5.5)});
    k.box(0,.5,.55,2.1,1,.7,'#2b2138'); k.box(0,.75,.91,1.8,.5,.02,'#e5791f',{glow:.6}); for(const q of [-1,1]){k.put(G.cyl,q*.62,1.54,.55,.5,.05,.5,'#1d1d23'); k.put(G.cyl,q*.62,1.57,.55,.16,.03,.16,'#e5791f')} k.box(0,1.5,.55,.42,.09,.5,'#3a3a40'); jack(k,-1.7,.5,-.6,.75,.25); jack(k,1.75,.5,-.6,.62,-.25); jack(k,0,4.15,0,.55,0);
    k.box(0,.5,-1.32,5.6,3.3,.04,'#3b2a55')};
  const plaza=(X,Y)=>[((X-204.5)*.0303-H)*3.5-8.5,((Y-166)*.0303-16.05)*3.5-22.5];   // ΑΓΚΩΝ 廣場，座標同 agkon() 的 1F 平面圖
  const STAGE=[plaza(598,502)[0],1.52,plaza(598,502)[1],-.7];       // 野台的位置和朝向，life.js 的演員也用
  const FIRE=[YUAN?{id:'brush',c:1,fort:1,a:[-14.4,.3,-6.9],b:[-14.4,.3,-3.5]}:{id:'brush',c:1,a:[-10.5,.14,-5.6],b:[-10.5,.14,-2]},{id:'bench',c:1,a:[7.9,.4,10.1],b:[7.9,3.1,10.1]},{id:'agkon',c:0,a:[plaza(526,506)[0],.3,plaza(526,506)[1]],b:[plaza(506,554)[0],.3,plaza(506,554)[1]]}];   // 鞭炮：從 a 燒到 b
  const at=(k,m,fn)=>{const o=k.m; k.m=m; fn(); k.m=o};
  const FESTIVAL={cny(k,set,id){
    const street=s=>s.t==='tree'&&(s.m.elements[14]>6.5||id==='agkon'&&set===corner&&s.m.elements[12]>9.8);
    for(const s of k.spots.splice(0)) at(k,s.m,()=>{
      if(s.t==='lamp'){k.box(0,3.85,-.25,.05,.05,.5,C.dark); redlamp(k,0,3.5,-.45,.2); redlamp(k,0,2.95,-.45,.2,false); k.lamp(0,3.2,-.45,'#ff7a48',3,4.5)}
      if(s.t==='eave'){const [x,w,z,b,top]=s.door; for(const q of [-1,1]){(id==='bench'?PAINTED:redlamp)(k,q*s.w*.36,s.h[0]-.42,s.z+.35,.19); k.box(q*s.w*.36,s.h[0]-.2,s.z+.35,.02,.24,.02,C.dark);   // 門口的燈籠、春聯、門神
          k.box(x+q*w,.72,z,.25,1.6,.03,'#c4242a'); for(let i=0;i<5;i++) k.box(x+q*w,.86+i*.28,z+.017,.12,.15,.012,'#241a16'); k.box(x+q*.27,.95,b,.4,.62,.02,'#d9472f'); k.box(x+q*.27,1.05,b+.012,.22,.36,.012,GOLD)}
        k.box(x,top,z+.02,1.15,.26,.03,'#c4242a'); for(let i=0;i<4;i++) k.box(x+(i-1.5)*.25,top+.06,z+.037,.13,.14,.012,'#241a16'); k.lamp(0,s.h[0]-.45,s.z+.4,'#ff7a48',3,4.5)}
      if(street(s)){for(let i=0;i<5;i++){const a=i*1.257, x=Math.cos(a)*1.5, z=Math.sin(a)*1.5; k.box(x,2.35,z,.02,.9,.02,C.dark); redlamp(k,x,2.2+(i%2)*.18,z,.19,i%2>0)} k.lamp(0,2.2,0,'#ff7a48',5,4.5)}});
    for(const f of FIRE) if(f.id===id&&!!f.c===(set===corner)) scraps(k,(f.a[0]+f.b[0])/2,(f.a[2]+f.b[2])/2,2.6,170,id==='agkon'?.2:.07);
    if(set===corner&&id==='brush'){
      court(k,PAINTED,YUAN?[-8.6,1.3]:[-8.6,-6.05,-3.5,-.95,1.3]); for(const z of [-9.6,2.6]) k.cyl(8.5,0,z,.07,5.4,'#b08a55'); lanterns(k,[8.5,-9.6],[8.5,2.6],12,5.3,PAINTED);
      if(YUAN){k.at(-14.4,.02,-5.2,0,1,()=>fort(k)); for(const [x,z,c] of [[-16.2,.3,'#e9e6de'],[-15.1,1.2,'#c4242a'],[-14.4,2,'#e9e6de'],[-9.9,2.3,GOLD],[-15.9,-9.4,'#4f7f86'],[-14.6,-9.9,'#e9e6de']]){person(k,x,z,1,0,Math.atan2(-14.4-x,-5.2-z),''); k.put(G.ico,x,1.6,z,.2,.2,.2,c)}}}   // 圍觀的人戴安全帽
    if(set===corner&&id==='bench'){for(const [a,b] of [[-6.2,1.2],[1.2,7.6],[7.6,14.6]]) lanterns(k,[a,16.6],[b,16.6],9,4.3,PAINTED); k.beam([7.9,3.2,9.2],[7.9,3.2,10.15],.05,'#a9824f')}
    if(set===block&&id==='crowd'){k.at(-9.4,.05,5.5,0,1,()=>{k.put(G.cyl,0,.5,0,.95,.7,.95,RED); k.cyl(0,.84,0,.49,.04,'#efe4cc'); k.cyl(0,.1,0,.5,.06,GOLD)}); for(const [x,z] of [[-12.6,6.6],[-12.2,7.4],[-6.6,6.8],[-6.2,5.8],[-10.4,8.6],[-8.8,8.7]]) person(k,x,z)}
    if(set===block&&id==='agkon'){                                    // 兩側量體和兩根竹竿之間拉繩，吊著最大的魚燈（魚由 life.js 擺動）
      for(const X of [534,646]) k.cyl(...(([x,z])=>[x,.05,z])(plaza(X,556)),.09,8.9,'#b08a55');
      const rope=(a,b,h,mid)=>{const p=plaza(...a), q=plaza(...b), P=t=>[p[0]+(q[0]-p[0])*t,8.9-4*t*(1-t)*h,p[1]+(q[1]-p[1])*t]; for(let i=0;i<14;i++){k.beam(P(i/14),P((i+1)/14),.04,C.dark); if(i&&(mid||i<5||i>9)){const [x,y,z]=P(i/14); redlamp(k,x,y-.4,z,.24,i%2>0)}}};
      rope([509,463],[670,446],.35); rope([534,556],[646,556],.35); rope([509,463],[534,556],.7,1); rope([670,446],[646,556],.7,1);
      const [x,z]=plaza(589,503); k.lamp(x,5.4,z+2,'#ffa25c',22,10); k.lamp(x,5.4,z-2.6,'#ffa25c',16,9); for(const [X,Y] of [[545,470],[552,478],[634,478],[626,486],[540,590],[560,596],[600,598],[622,590]]) person(k,...plaza(X,Y),1,.2)}
  },mazu(k,set,id){                                                   // 媽祖誕辰：黃、粉紅的燈籠，沿街香案，天后宮廟埕，ΑΓΚΩΝ 廣場的野台戲
    const HUE=['#f2b92c','#e2699a']; let n=0; const ball=(k,x,y,z,r=.22)=>{n++; redlamp(k,x,y+.02,z,r,n%2>0,HUE[n%2]); k.box(x,y+.2,z,.02,.16,.02,C.dark); if(n%2) k.lamp(x,y,z,'#ffc07a',1.4,4.5)};
    for(const s of k.spots.splice(0)) at(k,s.m,()=>{
      if(s.t==='lamp'){k.box(0,3.85,-.25,.05,.05,.5,C.dark); redlamp(k,0,3.5,-.45,.2,true,HUE[0]); redlamp(k,0,2.95,-.45,.2,false,HUE[1]); k.lamp(0,3.2,-.45,'#ffb468',3,4.5)}
      if(s.t==='eave'){for(const q of [-1,1]){redlamp(k,q*s.w*.36,s.h[0]-.42,s.z+.35,.19,true,HUE[0]); k.box(q*s.w*.36,s.h[0]-.2,s.z+.35,.02,.24,.02,C.dark)} k.lamp(0,s.h[0]-.45,s.z+.4,'#ffb468',3,4.5)}});
    for(const f of FIRE) if(f.id===id&&!!f.c===(set===corner)) scraps(k,(f.a[0]+f.b[0])/2,(f.a[2]+f.b[2])/2,2.6,170,.07);
    if(set===block||id==='brush'||id==='agkon') tables(k);
    if(set===corner&&id==='brush') court(k,ball,[-8.6,-6.05,-3.5,-.95,1.3]);
    if(set===block&&id==='agkon'){const [x,,z,r]=STAGE, [lx,lz]=plaza(577.1,470.5), [rx,rz]=plaza(598.2,468.5), lawn=(a,b)=>b<plaza(0,550)[1]&&a>lx-(b-lz)*.5&&a<rx+(b-rz)*.607;   // 草坪比鋪面高
      k.at(x,.2,z,r,1,()=>theatre(k)); for(let i=0;i<5;i++) for(let j=0;j<9;j++) if(j!==4){const u=(j-4)*.95, v=2.6+i*1.15, a=x+u*Math.cos(r)+v*Math.sin(r), b=z-u*Math.sin(r)+v*Math.cos(r); k.at(a,lawn(a,b)?.63:.2,b,r,1,()=>stool(k,0,0,0,R(0,1)<.72))} for(const [X,Y] of [[522,520],[528,548],[655,530],[648,560],[552,604],[628,606]]) person(k,...plaza(X,Y),1,.2)}
  },kong(k,set,id){                                                   // 孔子誕辰：孔廟大成殿前的六佾舞和雅樂，ΑΓΚΩΝ 廣場的書市；街道不動
    if(set===block&&id==='bench') k.at(0,0,-53,-PI/2,1,()=>{const p=(X,Y)=>[X-61,83.75-Y];
      for(const q of [-1,1]){rack(k,...p(68.2+q*7.9,131.2),q<0); drum2(k,...p(68.2+q*11.2,128.8)); for(let i=0;i<3;i++) zither(k,...p(68.2+q*6,120.6+i*2.5),PI/2)
        for(let i=0;i<4;i++){palace(k,...((v)=>[v[0],7.75,v[1]])(p(65.2-1.5+i*3,145+q*6.75)),i%3?0:7); palace(k,...((v)=>[v[0],7.75,v[1]])(p(68.2+q*6.75,140.5+i*3)),i%3?0:7)}}
      for(const X of [54.35,82.05]) for(let i=0;i<6;i++) palace(k,p(X,0)[0],6.05,p(0,120.4+i*4)[1],i%2?4:0); for(const X of [62.6,66.3,70.1,73.8]) palace(k,p(X,0)[0],7.05,p(0,116.75)[1],4)});
    if(set===block&&id==='agkon'){const at=(X,Y,fn)=>fn(...plaza(X,Y));
      [[533,459,1.11,'#efe7d6'],[517,491,1.11,'#c4714f'],[501,523,1.11,'#efe7d6'],[566,427,.12,'#7f9b8c'],[600,427,0,'#efe7d6'],[634,429,-.12,'#d9b45a']].forEach(([X,Y,r,c])=>at(X,Y,(x,z)=>books(k,x,z,r,c))); for(const [X,Y] of [[659,488],[672,510],[685,532]]) at(X,Y,(x,z)=>shelf(k,x,z,-1.03));
      for(const [X,Y,r] of [[583,484,.2],[600,512,-.5],[574,512,.9],[590,538,.1],[553,541,.6],[628,541,-.7]]) at(X,Y,(x,z)=>reader(k,x,z,.66,r,0)); for(const [X,Y,r] of [[641,466,-.5],[648,477,.4],[526,561,.8],[614,453,.3]]) at(X,Y,(x,z)=>reader(k,x,z,.2,r,.4)); for(const [X,Y] of [[668,493],[678,514],[649,497]]) person(k,...plaza(X,Y),1,.2);
      canopy(k)}
  },moon(k,set,id){                                                   // 中秋：紅磚徒步巷和店家門口的烤肉，ΑΓΚΩΝ 中庭大烤肉；月亮、煙和提燈籠的小孩在 life.js
    const S={bench:[[-4.7,11.5,4],[2.1,11.4,4],[10,10.9,3]],crowd:[[-4.7,11.3,4]],brush:[[2.5,7.3,3]]}, B={crowd:[[6,4.3,4],[-6.9,5.2,3]]}; for(const [x,z,n] of (set===corner?S:B)[id]??[]) grill(k,set,id,x,z,n);
    if(set===block&&id==='agkon'){feast(k,531,498,1.11); feast(k,657,505,-1.03); feast(k,585,452,0); feast(k,640,455,0);
      for(const [X,Y,l,r] of [[553,470,1.6,1.11],[634,487,1.6,-1.03],[509,543,1.6,1.11],[610,434,1.6,0]]){const [x,z]=plaza(X,Y); k.at(x,.2,z,r,1,()=>{k.at(0,.32,0,0,1,()=>griddle(k,l,.5)); for(const q of [-1,1]) k.box(q*(l/2-.05),0,0,.05,.4,.4,'#55585b'); SMOKE.push({id,c:false,p:new V(0,.95,0).applyMatrix4(k.m).toArray()}); k.lamp(0,1.3,0,'#ff8a40',8,5.5); person(k,-.4,-.62,1,0,0,'fan'); person(k,.45,.66,1,0,PI,'')})}
      for(const [X,Y] of [[573,468],[600,470],[520,560],[672,548],[626,470],[552,560]]) person(k,...plaza(X,Y),1,.2); for(const [X,Y] of [[584,498],[600,520]]){const [x,z]=plaza(X,Y); reader(k,x,z,.66,R(-1,1),0,'#d8332a')} canopy(k)}
  },grad(k,set,id){                                                   // 畢業季：街邊的鳳凰木開花，操場拍畢業照，ΑΓΚΩΝ 廣場的畢業設計展
    for(const s of k.spots.splice(0)) if(kerbside(s,set,id)) bloom(k,s,set,id);
    if(set===block&&id==='bench') k.at(0,0,-53,-PI/2,1,()=>{const F=2.18, H1='#e8a13a', day=[7.6,18.2], go=(X,Y,fn)=>k.at(X-61,.7,83.75-Y,F,1,fn), at2=[];   // 朝鏡頭那一側
      [[59,31.5,10,H1],[75,27,9,H1]].forEach(([X,Y,n],g)=>go(X,Y,()=>{k.box(0,0,-1,n*.74+.4,.42,.4,'#8a6748'); const L=[]; for(let i=0;i<n;i++) L.push([(i-(n-1)/2)*.74,.42,-1,2],[(i-(n-1)/2)*.74+.3,0,0,2]); for(let i=0;i<n-2;i++) L.push([(i-(n-3)/2)*.84,0,1.1,0]);
        cast(k,set,id,day,k=>{L.forEach(([x,y,z,up],i)=>up?who(k,'grad',x,y,z,R(-.12,.12),R(.95,1.04),{up,long:R(0,1)<.45}):squat(k,x,z,y,R(-.1,.1),'#1d1d23','#1d1d23',pick(['#26221f','#3a2c22']))); person(k,.2,6.6,1,0,PI,'photo'); for(const q of [-1,0,1]) k.beam([-.9,1.3,6.4],[-.9+Math.cos(q*2.1)*.4,0,6.4+Math.sin(q*2.1)*.4],.03,'#2b2b2e'); k.box(-.9,1.3,6.4,.2,.16,.22,'#2b2b2e'); person(k,-.9,7,1,0,PI,'phone'); for(const [x,z] of [[2.2,6.9],[3,6.2],[-2.6,7.2]]) person(k,x,z,1,0,PI+x*.1,'photo')});
        CAST.push({id,c:false,h:day,toss:1,g:actor.cap(H1),at:L.map(([x,y,z,up])=>spin(k,x,y+(up?1.75:1.23),z+(up?-.03:.06),0))});
        for(let i=0;i<=44;i++){const a=PI*i/44, c=['#8e1f2f','#f3ead8','#e2b04a','#8e1f2f','#f6f1e4'][i%5]; k.put(G.ico,Math.cos(a)*(n*.37+1.6)+R(-.1,.1),.2+Math.sin(a)*3.3+R(-.08,.08),-1.7+R(-.12,.12),.27,.27,.27,c); if(i%2) k.put(G.ico,Math.cos(a)*(n*.37+1.35),.15+Math.sin(a)*3.08,-1.55,.17,.17,.17,c)}}));
      [[66.5,38.5,0],[49.5,24.5,1],[86,33.5,0],[66,20,1]].forEach(([X,Y,g])=>go(X,Y,()=>cast(k,set,id,day,k=>{const B=[['#d8332a','#f2b92c','#f7f0df'],['#e2699a','#f7f0df','#8c6f9c']][g]; who(k,'grad',0,0,0,.1,1,{bunch:B,long:g}); if(g){who(k,'plain',-.7,0,-.05,.2,1.02,{top:'#74806a',leg:'#3f4448'}); who(k,'plain',.68,0,-.1,-.15,.95,{top:'#d6cdbd',leg:'#8c6f5c',long:1,hair:'#4b3a2e'})} else{who(k,'grad',.62,0,.02,-.1,.96,{up:1,long:1}); who(k,'grad',-.62,0,.02,.2,1.02,{up:1})} person(k,.2,3.2,1,0,PI,'photo')}))); });
    if(set===block&&id==='agkon'){const q=(X,Y,fn)=>fn(...plaza(X,Y)); [[528,461,1.11],[512,494,1.11],[496,527,1.11],[566,428,.1],[600,427,0],[634,429,-.1],[668,474,-1.03],[682,498,-1.03]].forEach(([X,Y,r],n)=>q(X,Y,(x,z)=>easel(k,x,z,.2,r,n)));
      [[545,470,1.11],[529,506,1.11],[618,446,0],[584,447,0],[655,500,-1.03],[669,524,-1.03],[682,547,-1.03],[552,590,.1],[574,592,0],[596,594,0],[618,592,-.1]].forEach(([X,Y,r],n)=>q(X,Y,(x,z)=>plinth(k,x,z,.2,r,n)));
      cast(k,set,id,[8.5,21.5],k=>{for(const [X,Y,f,p] of [[540,461,-1.9,'fold'],[546,480,-1.6,'photo'],[523,494,-2,'phone'],[509,531,-2,'read'],[571,441,PI,'fold'],[606,441,PI,'photo'],[626,443,2.8,'read'],[658,478,2.1,'phone'],[666,490,2.1,'fold'],[659,524,1.6,''],[584,602,PI,'photo'],[606,603,-2.9,'fold'],[562,600,2.6,'']]) q(X,Y,(x,z)=>person(k,x,z,1,.2,f,p)); for(const [X,Y,f] of [[592,441,.5],[540,508,.8],[672,536,-1.2]]) q(X,Y,(x,z)=>who(k,'grad',x,.2,z,f,1,{long:X>600}));
        for(const [X,Y,r] of [[584,484,.2],[600,512,-.5],[574,512,.9]]) q(X,Y,(x,z)=>reader(k,x,z,.66,r,0))}); canopy(k)}
  },pudu(k,set,id){                                                   // 中元：天后宮前的普渡，長供桌、紙糊大士爺、燈篙、燒金紙
    if(set!==corner||id!=='brush') return; dashi(k,-14,-8.6,0,.92); for(const [x,z,l] of [[-15.5,-3.4,6.4],[-13.7,-3,5.6],[-11.9,-3.4,6.4]]) offer(k,x,z,PI/2,l); bamboo(k,-16.5,-6.9); bamboo(k,-10.5,-10); burner(k,set,id,-13.4,1.2);
    cast(k,set,id,[8.5,20.8],k=>{for(let i=0;i<7;i++) for(const x of [-14.6,-12.8]) if(R(0,1)<.72){person(k,x+R(-.08,.08),-6+i*.86,1,.05,PI+R(-.25,.25),'pray')} for(const [x,z,f,p] of [[-16.4,-3,PI/2,'pray'],[-16.4,-1.7,1.4,'pray'],[-16.3,-4.6,1.7,'fold'],[-12.7,.7,-.9,'hold'],[-14.3,.8,1.3,'hold'],[-11,-5.6,-PI/2,'pray'],[-11,-2.2,-1.4,'pray']]) person(k,x,z,1,.05,f,p)})
  },hallow(k,set,id){                                                 // 萬聖節：店家門口的南瓜燈、ΑΓΚΩΝ 廣場變裝派對；遊行和討糖的小孩在 life.js
    for(const s of k.spots.splice(0)) if(s.t==='eave') at(k,s.m,()=>{const [x,w,z]=s.door; const f=id==='lane'?.6:1; for(const q of [-1,1]){jack(k,x+q*(w+.3),.05,z+.42*f,(.24+R(0,.05))*f,q*-.2); if(R(0,1)<.6) jack(k,x+q*(w+.72),.05,z+.4*f,.17*f,q*.3,false)} const y=s.h[0], n=Math.round(s.w/.4); for(let i=0;i<=n;i++) bulb(k,(i/n-.5)*(s.w-.15),y-.1*Math.abs(Math.sin(i/n*PI*3)),s.z,i)});
    if(set===block&&id==='agkon'){const q=(X,Y,fn)=>fn(...plaza(X,Y)); q(600,424,(x,z)=>k.at(x,.2,z,0,1,()=>booth(k))); for(const [X,Y,y,r] of [[573,476,.66,.42],[603,481,.66,.36],[584,474,.66,.27],[541,551,.66,.4],[643,549,.66,.44],[632,533,.66,.26],[556,520,.66,.3],[520,486,.2,.34],[664,486,.2,.38],[516,494,.2,.24],[670,493,.2,.26]]) q(X,Y,(x,z)=>jack(k,x,y,z,r,R(-.5,.3)));
      for(const [X,Y,r] of [[513,520,1.11],[676,518,-1.03]]) q(X,Y,(x,z)=>k.at(x,.2,z,r,1,()=>{k.box(0,0,0,2.4,.85,.8,'#2b2138'); k.box(0,.85,0,2.5,.05,.9,'#e5791f'); jack(k,-.8,.9,0,.2,0); for(let i=0;i<7;i++) k.put(G.cyl,-.3+i*.2,.98,.1-(i%2)*.2,.09,.15,.09,pick(['#e5791f','#b06cff','#8fbf4a']),{glow:.4}); k.put(G.cyl,.95,1,.1,.44,.2,.44,'#1d1d23'); k.lamp(0,1.9,.5,'#ff9a50',4,4)}));
      const K=['bone','sheet','witch','pump','vamp','jiang'], S=[[563,446],[577,450],[591,452],[605,449],[619,452],[633,448],[556,459],[570,462],[584,462],[599,463],[614,462],[629,463],[643,460],[546,472],[560,474],[640,474],[653,474],[536,488],[549,489],[650,490]]; K.forEach((t,i)=>{const L=S.filter((_,j)=>j%6===i).map(([X,Y])=>{const [x,z]=plaza(X,Y); return [x+R(-.3,.3),.2,z+R(-.3,.3),PI+R(-.7,.7),R(.94,1.05)]}); troupe(k,set,id,[17,23.6],['8.','6.6','7.4','8.4','7.','6.2'][i],actor.dress(t,i%3===1?1:2),L)});
      cast(k,set,id,[17,23.6],k=>{q(600,424,(x,z)=>who(k,'pump',x,.7,z,0,1,{up:1})); [[527,524,-2,'witch'],[523,512,-1.8,'vamp'],[665,522,2,'bone'],[662,510,2.2,'plain'],[531,556,1.6,'sheet'],[655,555,-1.4,'witch'],[543,563,.6,'plain'],[640,566,-.4,'pump']].forEach(([X,Y,f,t])=>q(X,Y,(x,z)=>who(k,t,x,.2,z,f,1,{top:'#74806a'}))); q(664,570,(x,z)=>who(k,'ox',x,.2,z,-.3,1.3)); q(675,566,(x,z)=>who(k,'horse',x,.2,z,-.2,1.3)); q(656,585,(x,z)=>person(k,x,z,1,.2,2.6,'photo'))}); canopy(k)}
  },duan(k,set,id){                                                   // 端午：天后宮前的龍舟點睛，ΑΓΚΩΝ 廣場包粽子和正午立蛋
    if(set===corner&&id==='brush'){boat(k,-14.3,-5,-PI/2,.82,'#d8332a','#b3262b'); boat(k,-11.8,-5,-PI/2,.82,'#2f8a5c','#24704a'); k.box(-15.1,.05,-.75,.7,.28,.7,'#8a6748'); k.box(-13,.05,-.75,.7,.28,.7,'#8a6748'); k.at(-16.2,.05,-3.4,PI/2,1,()=>altar(k,0,0));
      troupe(k,set,id,[8,18.3],'1.9',actor.dotter(),[[-15.1,.33,-.75,PI/2],[-13,.33,-.75,PI/2]]); cast(k,set,id,[8,18.3],k=>{person(k,-15.9,-.1,1,.05,2.4,'photo'); person(k,-13.1,-3,1,.05,.4,'phone'); person(k,-10.4,-1.6,1,.05,-.9,'photo')})}
    if(set===block&&id==='crowd') cast(k,set,id,[8,18.3],k=>{for(let i=0;i<20;i++) rower(k,15.6-(i%2)*1.05,-9.2+(i>>1)*.86+(i>9?.7:0),PI/2,i>9?'#2f8a5c':'#d8332a'); for(const [x,z,f,p] of [[16.3,.9,1.9,'photo'],[13.2,.4,1.7,'phone'],[14.6,1.2,2,'photo'],[12.6,-2.4,1.5,'fold']]) person(k,x,z,1,.05,f,p)});
    if(set===block&&id==='agkon'){wrapt(k,set,id,533,498,1.11); wrapt(k,set,id,657,505,-1.03); for(const [X,Y,n] of [[575,446,6],[610,448,7],[643,462,6],[560,478,5]]) eggs(k,set,id,X,Y,n)}
  },qixi(k,set,id){                                                   // 七夕：天后宮前做十六歲，路樹之間牽紅線；情侶和孩子在 life.js
    const L=[]; for(const s of k.spots.splice(0)){const X=s.m.elements[12], Z=s.m.elements[14]; if(s.t==='tree'&&Z>=6.5) L.push([X,Z,X]); else if(s.t==='tree'&&id==='agkon'&&set===corner&&X>9.8) L.push([X,Z,99-Z])} L.sort((a,b)=>a[2]-b[2]);
    L.forEach(([x,z],i)=>{for(const y of [2.42,2.5]) k.cyl(x,y,z,.24,.05,'#d1262d'); const b=L[i+1]; if(!b) return; const l=Math.hypot(b[0]-x,b[1]-z); if(l<2||l>15) return; const n=Math.ceil(l/.6), P=t=>[x+(b[0]-x)*t,2.5-l*.055*4*t*(1-t),z+(b[1]-z)*t], r=Math.atan2(x-b[0],z-b[1])+PI/2;
      for(let j=0;j<n;j++){k.beam(P(j/n),P((j+1)/n),.05,'#d1262d',{glow:.35}); if(j&&j%2===0){const [u,v,w]=P(j/n); k.box(u,v-.16,w,.012,.16,.012,'#d1262d'); k.put(G.box,u,v-.3,w,.21,.29,.02,j%4?'#f6ead6':'#e2566a',{ry:r,glow:.3})}}});
    if(set===corner&&id==='brush'){shrine(k,...RITE); for(const x of [-15.9,-13.5]){altar(k,x,-9.1,.05); pagoda(k,x,.83,-9.3,.42)}}
  },eve(k,set,id){                                                    // 跨年：路樹掛白燈串，天后宮前敲鐘，ΑΓΚΩΝ 廣場野餐；煙火、空拍機和人潮在 life.js
    for(const s of k.spots.splice(0)) at(k,s.m,()=>{const X=s.m.elements[12], Z=s.m.elements[14]; if(s.t==='tree'&&(Z>=6.5||id==='agkon'&&set===corner&&X>9.8)) wrap(k,s,X,Z,'#ffe9c8')});
    if(set===corner&&id==='brush'){const [x,z]=BELL; bell(k,x,z); person(k,x+.55,z+3.3,1,.2,PI,'photo'); for(const [a,b,f] of [[-1,3.9,2.6],[1.6,4.3,-2.7],[2.7,3.1,-2.1],[2.9,1.9,-1.8],[3.1,.4,-1.5],[-1.3,-3,.4],[.2,-3.3,0],[1.5,-3.1,-.4]]) person(k,x+a,z+b,1,.05,f)}
    if(set===block&&id==='agkon'){const q=(X,Y,fn)=>fn(...plaza(X,Y)), CLOTH=['#b8483c','#3f5f7d','#5f7f69','#d9a53a','#8c6f5c'];
      [[584,484,.66,3],[606,513,.66,4],[571,521,.66,2],[600,541,.66,3],[534,497,.2,3],[514,536,.2,4],[653,495,.2,3],[672,534,.2,2],[566,452,.2,3],[626,458,.2,2],[722,512,.15,3],[748,476,.15,2],[770,532,.15,4],[806,470,.15,3]].forEach(([X,Y,y,n],i)=>q(X,Y,(x,z)=>picnic(k,x,z,y,n,CLOTH[i%5])));
      for(const [X,Y,r,c] of [[708,470,.5,'#efe6d2'],[757,563,.3,'#e8dcc0'],[790,498,.7,'#efe6d2'],[838,474,.4,'#e3cfae']]) q(X,Y,(x,z)=>tent(k,x,z,.15,r,c)); q(588,432,(x,z)=>k.at(0,.2,0,0,1,()=>stall(k,x,z,0))); q(622,434,(x,z)=>k.at(0,.2,0,0,1,()=>stall(k,x,z,-.1))); q(548,462,(x,z)=>k.at(0,.2,0,0,1,()=>stall(k,x,z,1.1)));
      for(const [X,Y,f] of [[584,446,PI],[592,447,2.8],[618,448,PI],[560,468,-2],[640,476,.4],[546,520,1.8],[690,560,-.6],[632,562,.2]]) q(X,Y,(x,z)=>person(k,x,z,1,.2,f)); for(const [X,Y] of [[588,432],[622,434],[548,462]]) q(X,Y,(x,z)=>k.lamp(x,2.3,z+.9,'#ffd6a0',7,5)); for(const [X,Y,y] of [[640,517,.2],[545,556,.2],[738,545,.15],[776,476,.15]]) q(X,Y,(x,z)=>fire(k,x,z,y)); for(const [X,Y] of [[600,452],[528,474]]) q(X,Y,(x,z)=>heater(k,x,z)); for(const [X,Y] of [[574,440],[665,462]]) q(X,Y,(x,z)=>balloons(k,x,z,9)); canopy(k)}
  },xmas(k,set,id){
    for(const s of k.spots.splice(0)) at(k,s.m,()=>{
      if(s.t==='lamp') wreath(k,0,3.5,.12,.32);
      if(s.t==='eave') for(const y of s.h){const n=Math.round(s.w/.36); for(let i=0;i<=n;i++) bulb(k,(i/n-.5)*(s.w-.15),y-.1*Math.abs(Math.sin(i/n*PI*3)),s.z,i)}
      const X=s.m.elements[12], Z=s.m.elements[14]; if(s.t!=='tree'||Z<6.5&&!(id==='agkon'&&set===corner&&X>9.8)) return;   // 只有街邊的樹，公園裡的不纏
      wrap(k,s,X,Z)});
    if(set===block&&id==='crowd') xtree(k,-9.6,5,7);
    if(set===block&&id==='agkon'){                                    // 廣場草坪上的大樹，燈串拉到兩側的樓梯量體
      const p=plaza, [x,z]=p(588,518); xtree(k,x,z,9,.63);
      for(const [X,Y] of [[526,417],[509,463],[633,387],[670,446]]){const [a,b]=p(X,Y); string(k,[x,9.4,z],[a,7,b])}
      for(const [X,Y] of [[545,480],[552,474],[640,500],[634,492],[560,566],[612,570],[619,566]]) person(k,...p(X,Y),1,.2)}
    if(set===corner&&id==='bench'){xtree(k,15.3,14.4,4.4,.6); hut(k,-1.8,14.7,-PI/2,'#b3262b',['#cf7d3a','#e9e2d2','#8a5a3c']); hut(k,5.8,14.7,-PI/2,'#3f6b4c',['#b3262b','#e2b04a','#4f7f86']); hut(k,12.4,14.8,-PI/2,'#d2a13f',['#e9e2d2','#b3262b','#6d8a58'])}
  }};
  const calm=fn=>{const n=SMOKE.length; fn(); SMOKE.length=n};         // 巷弄不在 life.js 的方塊清單裡，煙畫不出來就不登記
  const make=(set,id,n)=>{seed=n; const k=new Kit(), skip=id==='cube'; if(skip) k.dry=true; set[id](k); if(!skip) FESTIVAL[FEST]?.(k,set,id); const m=k.mesh(mat); return m};
  return {FEST,TRAD,FIRE:FEST==='cny'?FIRE:FEST==='mazu'?FIRE.slice(0,1):[],STAGE,BELL,RITE,SMOKE,CAST,PETAL,plaza,STROLL:[[598,450],[627,478],[652,520],[667,560],[640,574],[590,571],[528,569],[519,551],[541,503],[561,464],[578,451]].map(q=>plaza(...q)),hang:[plaza(589,503)[0],6.45,plaza(589,503)[1]],BEND,block:id=>make(block,id,101),corner:(id,turn,a)=>{const m=make(corner,id,202); m.position.set(a*W-H,0,-turn*H); return m},actor,
    kit:{Kit,G,C,LEAF,tree,bush,rock,blob,person,lamp,bench,stall,crate,barrel,tri,R,pick,scooter,dock,pots,vine,post,ebox,roof,stool,seats,redlamp,
      fx:{dress:k=>FESTIVAL[FEST]?.(k,null,'lane'),wrap,bloom,string,scraps,altar,books,reader,offer,who,xtree,grill:(k,x,z,n)=>calm(()=>grill(k,null,'lane',x,z,n)),burner:(k,x,z)=>calm(()=>burner(k,null,'lane',x,z)),wrapt:(k,x,z,r)=>{const n=CAST.length; calm(()=>k.at(0,-.13,0,0,1,()=>wrapt(k,null,'lane',((x+8.5)/3.5+H)/.0303+204.5,((z+22.5)/3.5+16.05)/.0303+166,r))); CAST.length=n}},make:(fn,n)=>{const a=seed, b=seed2; seed=n; const k=new Kit(); fn(k); seed=a; seed2=b; return k.mesh(mat)}}};   // coast.js 畫海岸用；亂數借用後還原，街上的東西才不會變
};
