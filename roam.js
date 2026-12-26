// 帶路的動物：四隻在海邊公園等著，點了就跟著牠逛。地面高低和障礙是從場景的模型掃出來的，走到哪掃到哪
window.ROAM=(THREE,{W,KERB,WORKS,env,life,scene,cam,ctl,coast,groups,shop,layout,draw})=>{
  const V=THREE.Vector3, PI=Math.PI, clamp=THREE.MathUtils.clamp, RUN=6, FAST=11, L0=layout(0), calm=matchMedia('(prefers-reduced-motion: reduce)');

  // ---- 走得到的地方：30 公分一格，每格用 96 個位元記 -3.2 到 6.4 公尺哪些高度有東西 ----
  const CELL=.3, LOW=-3.2, X0=coast.ox-8, Z0=coast.oz-W-8, NX=Math.ceil(330/CELL), NZ=Math.ceil(392/CELL); let bits=null;
  const mark=(x,y,z)=>{const i=(x-X0)/CELL|0, j=(z-Z0)/CELL|0, l=Math.round((y-LOW)*10); if(l>=0&&l<96&&i>=0&&j>=0&&i<NX&&j<NZ) bits[(j*NX+i)*3+(l>>5)]|=1<<(l&31)};
  function* scan(g){                                           // 三角形順著最長邊一排排取點；一次只做一點，畫面才不會卡
    const p=[0,1,2].map(()=>new V()), list=[]; g.updateMatrixWorld(true); g.traverse(o=>{if(o.isMesh&&o.visible&&!o.isInstancedMesh&&!o.material.isShaderMaterial) list.push(o)});
    for(const o of list){const a=o.geometry.attributes.position, ix=o.geometry.index, n=ix?ix.count:a.count, m=o.matrixWorld;
      for(let t=0;t<n;t+=3){if(t%600===0) yield; for(let k=0;k<3;k++) p[k].fromBufferAttribute(a,ix?ix.getX(t+k):t+k).applyMatrix4(m); let [A,B,C]=p; if(Math.min(A.y,B.y,C.y)>6.4||Math.max(A.y,B.y,C.y)<LOW) continue;
        let ab=A.distanceToSquared(B), bc=B.distanceToSquared(C), ca=C.distanceToSquared(A); if(bc>ab&&bc>=ca){[A,B,C]=[B,C,A]; ab=bc} else if(ca>ab){[A,B,C]=[C,A,B]; ab=ca}
        const l=Math.sqrt(ab); if(l<.24){mark(A.x,A.y,A.z); mark((A.x+B.x+C.x)/3,(A.y+B.y+C.y)/3,(A.z+B.z+C.z)/3); continue}
        const ux=(B.x-A.x)/l, uy=(B.y-A.y)/l, uz=(B.z-A.z)/l, d=(C.x-A.x)*ux+(C.y-A.y)*uy+(C.z-A.z)*uz, h=Math.sqrt(Math.max(0,C.distanceToSquared(A)-d*d)), rows=Math.ceil(h/.2);
        for(let r=0;r<=rows;r++){const f=rows?r/rows:0, w=l*(1-f), c=Math.ceil(w/.2), sx=A.x+(C.x-A.x)*f, sy=A.y+(C.y-A.y)*f, sz=A.z+(C.z-A.z)*f; for(let s=0;s<=c;s++){const q=c?w*s/c:0; mark(sx+ux*q,sy+uy*q,sz+uz*q)} if(r%40===39) yield}}}
  }
  const zones=groups.map(g=>{const b=g.userData.T.box.clone().translate(g.position); if(g.rotation.y){b.copy(g.userData.T.box).applyMatrix4(new THREE.Matrix4().makeRotationY(g.rotation.y).setPosition(g.position))} return {g,b,job:null,done:false}});
  const away=(b,x,z)=>Math.hypot(Math.max(b.min.x-x,0,x-b.max.x),Math.max(b.min.z-z,0,z-b.max.z));
  function survey(x,z,ms){                                     // 先掃離得近的
    const t=performance.now(); for(;;){const q=zones.filter(q=>!q.done&&away(q.b,x,z)<60).sort((a,b)=>away(a.b,x,z)-away(b.b,x,z))[0]; if(!q) return true; q.job??=scan(q.g); while(performance.now()-t<ms) if(q.job.next().done){q.done=true; q.job=null; break} if(!q.done) return away(q.b,x,z)>4}
  }
  // 站在高度 h，走到 (x,z) 時腳會踩在哪；走不過去是 null。跨得上 40 公分，下得了 70 公分，身體要 1 公尺淨高
  const has=(n,l)=>l>=0&&l<96&&bits[n+(l>>5)]>>>(l&31)&1;
  const HOP=[coast.ox+252.7,coast.ox+257.2,coast.oz+157.9,coast.oz+159.7];   // 壁上觀的坡道頂端比孔廟廣場低 1 公尺（原模型就這樣），讓牠跳一下
  function foot(x,z,h){if(coast.water.some(w=>x>w[0]&&x<w[1]&&z>w[2]&&z<w[3])) return null; const i=(x-X0)/CELL|0, j=(z-Z0)/CELL|0; if(i<0||j<0||i>=NX||j>=NZ) return null; const n=(j*NX+i)*3, c=Math.round((h-LOW)*10), hop=x>HOP[0]&&x<HOP[1]&&z>HOP[2]&&z<HOP[3], low=c-(hop?11:7); let l=c+(hop?11:4); for(;l>=low;l--) if(has(n,l)) break; if(l<low) return null; for(let k=l+2;k<=l+10;k++) if(has(n,k)) return null; return l/10+LOW}
  const room=(x,z,h)=>{const g=foot(x,z,h); if(g===null) return null; for(const [a,b] of [[.32,0],[-.32,0],[0,.32],[0,-.32]]) if(foot(x+a,z+b,g)===null) return null; return g};
  const walk=(x0,z0,h,x1,z1)=>{const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.25); for(let i=1;i<=n;i++){h=room(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,h); if(h===null) return null} return h};
  // 找路：60 公分一步的 A*；到不了的地方，就走到最近的一點
  function route(p,x,z){
    const D=.6, key=(i,j)=>i*4096+j, seen=new Map(), heap=[], dist=(i,j)=>Math.hypot(p.x+i*D-x,p.z+j*D-z), push=n=>{let i=heap.push(n)-1; while(i){const q=i-1>>1; if(heap[q].f<=n.f) break; heap[i]=heap[q]; i=q} heap[i]=n}, pop=()=>{const t=heap[0], n=heap.pop(); if(heap.length){let i=0; for(;;){let c=2*i+1; if(c>=heap.length) break; if(c+1<heap.length&&heap[c+1].f<heap[c].f) c++; if(heap[c].f>=n.f) break; heap[i]=heap[c]; i=c} heap[i]=n} return t};
    let best={i:0,j:0,h:p.y,g:0,f:dist(0,0),e:dist(0,0)}; push(best); seen.set(key(2048,2048),0);
    for(let k=0;heap.length&&k<9000;k++){const n=pop(); if(n.g>seen.get(key(n.i+2048,n.j+2048))) continue; if(n.e<best.e) best=n; if(n.e<D*.8) break;
      for(let a=-1;a<2;a++) for(let b=-1;b<2;b++){if(!a&&!b) continue; const i=n.i+a, j=n.j+b, g=n.g+Math.hypot(a,b)*D, q=key(i+2048,j+2048); if(Math.abs(i)>200||Math.abs(j)>200||(seen.get(q)??1e9)<=g) continue; const h=room(p.x+i*D,p.z+j*D,n.h); if(h===null||a&&b&&(room(p.x+i*D,p.z+n.j*D,n.h)===null||room(p.x+n.i*D,p.z+j*D,n.h)===null)) continue; seen.set(q,g); const e=dist(i,j); push({i,j,h,g,e,f:g+e*1.05,from:n})}}
    const all=[]; for(let n=best;n;n=n.from) all.unshift([p.x+n.i*D,p.z+n.j*D,n.h]); const out=[]; for(let i=0;i<all.length-1;){let j=Math.min(all.length-1,i+40); while(j>i+1&&walk(all[i][0],all[i][1],all[i][2],all[j][0],all[j][1])===null) j--; out.push(all[j]); i=j} return out;   // 拉直
  }

  // ---- 動物 ----
  const SPIN=2.7, HOME=new V(coast.ox+118.5,.1,coast.oz+88.5), NAMES={lion:['安平劍獅','Sword Lion'],dog:['台灣黑狗','Formosan Dog'],cat:['橘貓','Ginger Cat'],mouse:['老鼠','Mouse']}, FLAT={lion:'#2f7f78',dog:'#2c2826',cat:'#d08a45',mouse:'#a09d98'};
  const make=(g,mat)=>{const m=new THREE.InstancedMesh(g,mat,1), f=new THREE.InstancedBufferAttribute(new Float32Array(1),1); g.setAttribute('phase',f); m.frustumCulled=false; m.castShadow=m.receiveShadow=true; m.renderOrder=2; m.phase=f; scene.add(m); return m};
  const near=life.skin({WALK:SPIN.toFixed(1)}), far=life.skin({WALK:SPIN.toFixed(1)},true), pets=Object.keys(NAMES).map((k,i)=>{
    const g=env.actor.pet(k), ghost=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:FLAT[k],depthFunc:THREE.GreaterDepth,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,opacity:.5,stencilWrite:true,stencilFunc:THREE.NotEqualStencilFunc,stencilRef:7,stencilZPass:THREE.ReplaceStencilOp}));   // 被房子或樹擋住時，看得到淡淡的影子
    ghost.renderOrder=1; ghost.frustumCulled=false; ghost.visible=false; ghost.matrixAutoUpdate=false; scene.add(ghost);
    return {k,zh:NAMES[k][0],en:NAMES[k][1],pet:true,a:make(g,near),b:make(env.actor.knight(k),far),ghost,p:new V(),yaw:0,gait:0,v:0,i,off:new V((i-1.5)*.573,0,(i-1.5)*.819)}});
  const gone=new THREE.Matrix4().makeScale(0,0,0), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), UP=new V(0,1,0), S=new V(), tmp=new V();
  let me=null, path=null, clock=0, here=null; const keys=new Set();
  const size=()=>Math.max(1,(innerWidth<760?25:30)/(cam.zoom*1.15));   // 拉遠時放大，才看得到、點得到
  function put(q,s,hop=0){
    const f=q.gait-life.time()*SPIN; for(const m of [q.a,q.b]){m.phase.setX(0,f); m.phase.needsUpdate=true; m.setMatrixAt(0,M.compose(tmp.copy(q.p).setY(q.p.y+hop*s),Q.setFromAxisAngle(UP,q.yaw),S.setScalar(s))); m.instanceMatrix.needsUpdate=true}
    const inside=q.p.x<life.gate(); q.b.visible=q.p.x<life.gate()+2; q.ghost.visible=q===me&&!inside; q.ghost.matrix.copy(M).setPosition(tmp.x,tmp.y+.12,tmp.z); q.ghost.matrixWorldNeedsUpdate=true;
  }
  const face=Math.atan2(-.55,-1), home=(q,s)=>{q.p.copy(HOME).addScaledVector(q.off,1.75*s); q.yaw=face+PI*.06*(q.i-1.5)};

  // ---- 走到哪件作品 ----
  const rect=L0.map(o=>{const c=Math.cos(o.h), s=Math.sin(o.h), P=[[-W*o.w.n/2,W/2-W*o.w.d],[W*o.w.n/2,W/2]].map(([a,b])=>[o.x+c*a-s*b,o.z+s*a+c*b]); return [o.w,Math.min(P[0][0],P[1][0]),Math.max(P[0][0],P[1][0]),Math.min(P[0][1],P[1][1]),Math.max(P[0][1],P[1][1])]}), door=shop.getWorldPosition(new V());
  const place=()=>Math.hypot(me.p.x-door.x,me.p.z-door.z)<9?shop.userData.w:rect.find(r=>me.p.x>r[1]&&me.p.x<r[2]&&me.p.z>r[3]&&me.p.z<r[4])?.[0]??null;

  function step(dt,show,settled){
    clock+=dt; const s=size(); for(const q of pets) for(const m of [q.a,q.b,q.ghost]) m.visible=show;
    if(!show) return; let live=false;
    for(const q of pets) if(q!==me){home(q,s); const t=(clock+q.i*1.3)%5.2; put(q,s,me||t>.9||calm.matches?0:Math.abs(Math.sin(t/.9*PI*2))*.32)}   // 輪流跳一下，看得出來可以點
    if(!me) return;
    const ready=settled&&survey(me.p.x,me.p.z,me.v?5:10); let dx=0, dz=0, want=0;
    if(keys.size){const k=c=>c.some(c=>keys.has(c))?1:0, f=k(['ArrowUp','KeyW'])-k(['ArrowDown','KeyS']), r=k(['ArrowRight','KeyD'])-k(['ArrowLeft','KeyA']); tmp.subVectors(ctl.target,cam.position).setY(0).normalize(); dx=tmp.x*f-tmp.z*r; dz=tmp.z*f+tmp.x*r; if(f||r) path=null}
    else if(path&&ready){if(path.goal){path=route(me.p,...path.goal)} while(path.length&&Math.hypot(path[0][0]-me.p.x,path[0][1]-me.p.z)<.25) path.shift(); if(path.length){dx=path[0][0]-me.p.x; dz=path[0][1]-me.p.z} else path=null}
    const l=Math.hypot(dx,dz); if(l&&ready) want=keys.has('ShiftLeft')||keys.has('ShiftRight')||path&&path.reduce((n,p,i)=>n+Math.hypot(p[0]-(path[i-1]??[me.p.x])[0],p[1]-(path[i-1]?.[1]??me.p.z)),0)>26?FAST:RUN;
    me.v+=(want-me.v)*(1-Math.exp(-dt*(want?9:14))); if(me.v<.05) me.v=0;
    if(l){me.dx=dx/l; me.dz=dz/l; const to=Math.atan2(-dz,dx); me.yaw+=Math.atan2(Math.sin(to-me.yaw),Math.cos(to-me.yaw))*(1-Math.exp(-dt*13))}
    if(me.v&&me.dx!==undefined){let go=me.v*dt; if(path?.length) go=Math.min(go,l); const n=Math.ceil(go/.2); let moved=0; for(let i=0;i<n;i++){const a=me.dx*go/n, b=me.dz*go/n; let ok=false; for(const [u,w] of [[a,b],[a,0],[0,b]]){if(!u&&!w) continue; const h=room(me.p.x+u,me.p.z+w,me.h); if(h!==null){me.p.x+=u; me.p.z+=w; me.h=h; moved+=Math.hypot(u,w); ok=true; break}} if(!ok) break}
      if(moved<go*.2){me.v*=.5; me.stuck=(me.stuck??0)+dt; if(me.stuck>.4) path=null} else me.stuck=0; me.gait+=moved*SPIN; live=true}
    if(!me.v){const r=Math.round(me.gait/PI)*PI, d=r-me.gait; me.gait+=d*(1-Math.exp(-dt*12)); if(Math.abs(d)>.02) live=true}
    me.p.y+=(me.h-me.p.y)*(1-Math.exp(-dt*16)); if(Math.abs(me.h-me.p.y)>.01) live=true;
    put(me,s); const g=life.guest; Object.assign(g,{on:true,x:me.p.x,z:me.p.z}); g.touch(me.p.x,me.p.z,Math.abs(me.p.x-life.gate())<.75);
    return live||!!l||!ready||keys.size>0||path;
  }

  const roam={pets,get on(){return !!me}, get at(){return here},
    get focus(){return tmp.set(me.p.x,me.p.y+.9,me.p.z).clone()},
    start(q,x,z,y=0){bits??=new Uint32Array(NX*NZ*3); if(typeof q==='string') q=pets.find(p=>p.k===q); if(!me) ctl.stopListenToKeyEvents(); path=null; keys.clear();
      if(x!==undefined) q.p.set(x,y,z); else if(!me||q!==me) home(q,1); q.h=q.p.y=x===undefined?HOME.y:y; q.v=0; q.stuck=0; me=q; here=null; Object.assign(ctl,{enablePan:false,zoomToCursor:false}); ctl.mouseButtons.LEFT=THREE.MOUSE.ROTATE; ctl.touches.ONE=THREE.TOUCH.ROTATE; draw()},
    stop(){if(!me) return; me=null; path=null; here=null; keys.clear(); life.guest.on=false; Object.assign(ctl,{enablePan:true,zoomToCursor:true}); ctl.mouseButtons.LEFT=THREE.MOUSE.PAN; ctl.touches.ONE=THREE.TOUCH.PAN; ctl.listenToKeyEvents(window)},
    step, where(){const w=me?place():null; if(w===here) return false; here=w; return true},
    go(x,z){path=Object.assign([],{goal:[x,z]}); me.stuck=0; draw()},
    pick(cx,cy,r){let best=null, m=r; for(const q of pets){if(q===me||!q.a.visible) continue; tmp.copy(q.p).setY(q.p.y+.7*size()).project(cam); const d=Math.hypot((tmp.x+1)/2*innerWidth-cx,(1-tmp.y)/2*innerHeight-cy); if(d<Math.max(m,.75*size()*cam.zoom)&&d<(best?.d??1e9)) best={q,d}} return best?.q??null},
    get pos(){return {k:me.k,x:me.p.x,z:me.p.z,y:me.h}}, survey:()=>survey(me.p.x,me.p.z,1e4), room, foot, route, get me(){return me}};
  const KEY=/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Shift(Left|Right))$/;
  addEventListener('keydown',e=>{if(!me||!KEY.test(e.code)||e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('input')||document.querySelector('dialog[open]')) return; if(!/Shift/.test(e.code)) e.preventDefault(); keys.add(e.code); draw()});
  addEventListener('keyup',e=>keys.delete(e.code)); addEventListener('blur',()=>keys.clear());
  return roam;
};
