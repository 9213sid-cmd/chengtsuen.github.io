// 帶路的角色：舞劍獅的人、狗、貓在湯德章圓環等著，點了就換你操控。地面高低和障礙是從場景的模型掃出來的，走到哪掃到哪
window.ROAM=(THREE,{W,KERB,WORKS,ISLES,env,life,scene,cam,ctl,coast,groups,shop,layout,draw})=>{
  const V=THREE.Vector3, PI=Math.PI, {clamp,lerp:mix,smoothstep:ease}=THREE.MathUtils, L0=layout(0), calm=matchMedia('(prefers-reduced-motion: reduce)'), G=9.8;

  // ---- 地形：30 公分一格，每格用 160 個位元記 -3.2 到 12.8 公尺哪些高度有東西（擋不擋路用這個；本島只掃到 6.4，東嶼坪嶼有山才掃到頂）；朝上的三角形另外記著，腳要踩在準確的高度 ----
  const CELL=.3, LOW=-3.2, X0=coast.ox-385, Z0=coast.oz-85, NX=Math.ceil(868/CELL), NZ=Math.ceil(570/CELL), TILE=2, WORDS=5, HIGH=12.8, roofY=x=>x<coast.ox-225?HIGH:6.4; let bits=null, tri=new Float32Array(9<<15), tris=0; const floors=new Map();
  const mark=(x,y,z)=>{const i=(x-X0)/CELL|0, j=(z-Z0)/CELL|0, l=Math.round((y-LOW)*10); if(l>=0&&l<WORDS*32&&i>=0&&j>=0&&i<NX&&j<NZ) bits[(j*NX+i)*WORDS+(l>>5)]|=1<<(l&31)};
  function* scan(g){                                           // 三角形順著最長邊一排排取點；一次只做一點，畫面才不會卡
    const p=[0,1,2].map(()=>new V()), list=[]; g.updateMatrixWorld(true); g.traverse(o=>{if(o.isMesh&&o.visible&&!o.isInstancedMesh&&!o.userData.wade&&!o.material.isShaderMaterial) list.push(o)});
    for(const o of list){const a=o.geometry.attributes.position, ix=o.geometry.index, n=ix?ix.count:a.count, m=o.matrixWorld, soft=o.userData.soft??[]; let s=0;
      for(let t=0;t<n;t+=3){if(t%600===0) yield; if(t===soft[s]?.[0]){t=soft[s++][1]-3; continue} for(let k=0;k<3;k++) p[k].fromBufferAttribute(a,ix?ix.getX(t+k):t+k).applyMatrix4(m); let [A,B,C]=p; if(Math.min(A.y,B.y,C.y)>roofY(A.x)||Math.max(A.y,B.y,C.y)<LOW) continue;
        const e=(B.z-A.z)*(C.x-A.x)-(B.x-A.x)*(C.z-A.z), f=(B.y-A.y)*(C.z-A.z)-(B.z-A.z)*(C.y-A.y), h0=(B.x-A.x)*(C.y-A.y)-(B.y-A.y)*(C.x-A.x); if(e*e>.25*(e*e+f*f+h0*h0)){if(tris*9+9>tri.length){const q=new Float32Array(tri.length*2); q.set(tri); tri=q} tri.set([A.x,A.y,A.z,B.x,B.y,B.z,C.x,C.y,C.z],tris*9);
          for(let i=Math.floor((Math.min(A.x,B.x,C.x)-X0)/TILE);i<=Math.floor((Math.max(A.x,B.x,C.x)-X0)/TILE);i++) for(let j=Math.floor((Math.min(A.z,B.z,C.z)-Z0)/TILE);j<=Math.floor((Math.max(A.z,B.z,C.z)-Z0)/TILE);j++){const k=i*1000+j; (floors.get(k)??floors.set(k,[]).get(k)).push(tris)} tris++}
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
  const cell=(x,z)=>{const i=(x-X0)/CELL|0, j=(z-Z0)/CELL|0; return i<0||j<0||i>=NX||j>=NZ?-1:(j*NX+i)*WORDS}, has=(n,l)=>l>=0&&l<WORDS*32&&bits[n+(l>>5)]>>>(l&31)&1, wet=(x,z)=>coast.water.some(w=>x>w[0]&&x<w[1]&&z>w[2]&&z<w[3]);
  function exact(x,z,y){                                       // 三角形裡面那一點的準確高度
    let best=null; for(const t of floors.get(Math.floor((x-X0)/TILE)*1000+Math.floor((z-Z0)/TILE))??[]){const o=t*9, ax=tri[o], ay=tri[o+1], az=tri[o+2], bx=tri[o+3]-ax, bz=tri[o+5]-az, cx=tri[o+6]-ax, cz=tri[o+8]-az, d=bx*cz-bz*cx, u=((x-ax)*cz-(z-az)*cx)/d, v=(bx*(z-az)-bz*(x-ax))/d; if(u<-.001||v<-.001||u+v>1.001) continue;
      const h=ay+u*(tri[o+4]-ay)+v*(tri[o+7]-ay); if(Math.abs(h-y)<=.1&&(best===null||h>best)) best=h} return best??y}
  // 車頂和引擎蓋也站得上去。decks 是附近的車：[x,z,朝向,[前後起迄,半寬,高]…]
  let decks=[]; const inside=(d,x,z,m=0)=>{const a=x-d.x, b=z-d.z, c=Math.cos(d.h), s=Math.sin(d.h), u=a*c-b*s, v=a*s+b*c; let top=null; for(const [p,q,w,h] of d.parts) if(u>p-m&&u<q+m&&Math.abs(v)<w+m&&(top===null||h>top)) top=h; return top===null?null:top+d.y};
  // (x,z) 這一點從 y 往上 up、往下 down 之內有沒有地方站，頭上要有 tall 的淨高；沒有是 null
  const HOP=[coast.ox+252.7,coast.ox+257.2,coast.oz+157.9,coast.oz+159.7];   // 壁上觀的坡道頂端比孔廟廣場低 1 公尺（原模型就這樣），誰都跳得過；坡道和廣場底下是空的，矮的動物也不能鑽進去
  function top(x,z,y,up,down,tall,cars=decks){
    for(const d of cars){const h=inside(d,x,z); if(h!==null) return h<=y+up&&h>=y-down?h:null}
    const n=cell(x,z); if(n<0||wet(x,z)) return null; const c=(y-LOW)*10, hi=Math.floor(c+up*10+.5), lo=Math.max(0,Math.ceil(c-down*10-.5)); let l=hi; for(;l>=lo;l--) if(has(n,l)) break; if(l<lo) return coast.SEA<=y+up&&coast.SEA>=y-down&&coast.sand(x,z)?coast.SEA:null; for(let k=l+2;k<=l+Math.ceil(tall*10);k++) if(has(n,k)) return null; return exact(x,z,l/10+LOW)}
  // 牆面每 20 公分才取一排點，所以至少要連看兩格高，矮的動物才不會穿牆
  const clear=(x,z,y,step,tall)=>{for(const d of decks){const h=inside(d,x,z); if(h!==null&&h>y+step) return false} const n=cell(x,z); if(n<0) return false; const c=Math.round((y-LOW)*10), lo=c+Math.ceil(step*10)+1; for(let k=lo;k<=Math.max(lo+1,c+Math.floor(tall*10));k++) if(has(n,k)) return false; return true};
  const RIM=[[1,0],[-1,0],[0,1],[0,-1]], free=(b,x,z,y,step)=>clear(x,z,y,step,b.tall)&&(!b.r||RIM.every(([u,v])=>clear(x+u*b.r,z+v*b.r,y,step,b.tall)));
  function stand(b,x,z,y,up=b.step,down=b.drop){if(b.dry&&coast.wade(x,z)) return null; const hop=x>HOP[0]&&x<HOP[1]&&z>HOP[2]&&z<HOP[3]; if(hop) up=Math.max(up,1.1); const g=top(x,z,y,up,down,b.tall); if(x>HOP[0]-.5&&x<HOP[1]+.6&&z>coast.oz+150.6&&z<HOP[3]+9&&g<(z<HOP[3]-.25?(z-coast.oz-150.8)*.2:2.9)||g<1.5&&x>coast.ox+147&&x<coast.ox+231&&z>coast.oz+165&&z<coast.oz+236.9) return null; return g===null||!hop&&b.r&&!RIM.every(([u,v])=>clear(x+u*b.r,z+v*b.r,g<y-b.step-.06?y:g,b.step,b.tall))?null:g}   // 往下跳時身體還在台階上方，從原來的高度量
  const walk=(b,x0,z0,h,x1,z1)=>{const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.25); for(let i=1;i<=n;i++){h=stand(b,x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,h,b.step,b.step+.1); if(h===null) return NaN} return h};

  // ---- 找路：60 公分一步的 A*，跳上跳下算比較遠；到不了的地方，就走到最近的一點 ----
  function route(b,p,x,z,y=null,car,no=[]){                      // no：跳過、沒跳成的落腳點，同一處兩次就不再走
    const D=.6, key=(i,j,h)=>(i*1024+j)*16+clamp(Math.round((h-LOW)/.7),0,15), seen=new Map(), heap=[], dist=(i,j,h)=>Math.hypot(p.x+i*D-x,p.z+j*D-z,y===null?0:(h-y)*1.5), push=n=>{let i=heap.push(n)-1; while(i){const q=i-1>>1; if(heap[q].f<=n.f) break; heap[i]=heap[q]; i=q} heap[i]=n}, pop=()=>{const t=heap[0], n=heap.pop(); if(heap.length){let i=0; for(;;){let c=2*i+1; if(c>=heap.length) break; if(c+1<heap.length&&heap[c+1].f<heap[c].f) c++; if(heap[c].f>=n.f) break; heap[i]=heap[c]; i=c} heap[i]=n} return t};
    let best={i:0,j:0,h:p.y,g:0,f:dist(0,0,p.y),e:dist(0,0,p.y)}; push(best); seen.set(key(512,512,p.y),0);
    for(let k=0;heap.length&&k<9000;k++){const n=pop(); if(n.g>seen.get(key(n.i+512,n.j+512,n.h))) continue; if(n.e<best.e) best=n; if(n.e<D*.8) break;
      for(let a=-1;a<2;a++) for(let c=-1;c<2;c++){if(!a&&!c) continue; const i=n.i+a, j=n.j+c; if(Math.abs(i)>500||Math.abs(j)>500) continue; if(stand(b,p.x+(n.i+i)/2*D,p.z+(n.j+j)/2*D,n.h,a&&c?b.step:b.J,b.drop)===null) continue; const h=stand(b,p.x+i*D,p.z+j*D,n.h,a&&c?b.step:b.J,a&&c?b.step+.1:b.drop); if(h===null||a&&c&&(stand(b,p.x+i*D,p.z+n.j*D,n.h)===null||stand(b,p.x+n.i*D,p.z+j*D,n.h)===null)) continue;
        const d=h-n.h; if(d>b.step&&no.filter(q=>Math.hypot(p.x+i*D-q[0],p.z+j*D-q[1])<.5&&Math.abs(h-q[2])<.4).length>1) continue; if(d>b.step&&[0,.5].some(f=>!clear(p.x+(n.i+a*f)*D,p.z+(n.j+c*f)*D,f?h-b.step:n.h,b.step,f?b.tall:d+b.tall))) continue;   // 往上跳時頭上要是空的，不能從雨遮底下穿上去
        const g=n.g+Math.hypot(a,c)*D+(d>b.step?1.5+d*2:d<-b.step-.1?.8-d*.5:0), q=key(i+512,j+512,h); if((seen.get(q)??1e9)<=g) continue; seen.set(q,g); const e=dist(i,j,h); push({i,j,h,g,e,f:g+e*1.05,from:n})}}
    const all=[]; for(let n=best;n;n=n.from) all.unshift([p.x+n.i*D,p.z+n.j*D,n.h]); const out=[]; for(let i=0;i<all.length-1;){let j=Math.min(all.length-1,i+40); while(j>i+1&&!(Math.abs(walk(b,all[i][0],all[i][1],all[i][2],all[j][0],all[j][1])-all[j][2])<=b.step+.1)) j--; out.push(all[j]); i=j} return Object.assign(out,{left:best.e,cut:heap.length>0&&best.e>D*.8});   // 拉直；cut：太遠，一次找不完
  }

  // ---- 身體：r 半徑、tall 淨高、step 抬腳就過、auto 會自己跳上去、J 按空白鍵跳多高、drop 敢往下跳多少；v／fast 走和按 Shift 跑（公尺/秒）、acc 起步、brake 煞車、turn 自己走路時轉多快、spin 按鍵時轉多快、lat 高速過彎的離心力上限、side 側滑多快停、cam 鏡頭看著離地多高的地方和離多遠 ----
  const BODY={
    lion:{r:.2,tall:1.8,step:.36,auto:.55,J:.6,drop:1.3,v:1.2,fast:3.4,acc:14,brake:20,turn:2.5,spin:8,lat:10,side:16,cam:[1.75,4.6]},
    dog:{r:.18,tall:.7,step:.3,auto:.75,J:.95,drop:1.6,v:1.4,fast:6.5,acc:15,brake:22,turn:3,spin:9,lat:16,side:9,cam:[.8,3.4]},   // 跑快時過彎會滑
    cat:{r:.14,tall:.4,step:.22,auto:.85,J:1.75,drop:3,v:1,fast:5,acc:18,brake:26,turn:4.8,spin:12,lat:25,side:18,cam:[.52,2.5],dry:true},  // 說停就停，跳得最高；怕水，淺池要繞過去
    horse:{r:.35,tall:2.3,step:.45,auto:.8,J:.8,drop:1.4,v:1.7,fast:5,acc:9,brake:14,turn:1.9,spin:4.5,lat:11,side:12,cam:[2.3,6.5]},
    bike:{r:.3,tall:1.9,step:.3,auto:.3,J:.3,drop:.8,v:5.6,fast:8.3,acc:4.5,brake:9,turn:1.9,spin:2.6,lat:8,side:14,cam:[1.8,5.4]}};   // 時速 20、Shift 30（使用者選的）；上不了樓梯
  const NAMES={lion:['安平劍獅','Sword Lion'],dog:['台灣黑狗','Formosan Dog'],cat:['橘貓','Ginger Cat']}, FLAT={lion:'#2f7f78',dog:'#2c2826',cat:'#d08a45'}, TALL={lion:2.2,dog:.7,cat:.34}, SEEN={lion:56,dog:36,cat:28}, COAT={lion:'#d9cdbb',dog:'#7d5a40',cat:'#4a3a31'};
  const HOME=new V(coast.ox+24,.18,coast.oz+114.8), SEAT=1.6, body=window.PETS(THREE), near=life.skin({}), bare=life.skin({},null), far=life.skin({},true), trot=life.skin({WALK:'1.'},true), stroll=life.skin({WALK:'1.'}), plain=life.skin({WALK:'1.'},null);
  const mesh=(g,m)=>{const o=new THREE.Mesh(g,m); o.frustumCulled=false; o.castShadow=o.receiveShadow=true; o.renderOrder=2; o.matrixAutoUpdate=false; scene.add(o); return o};
  const pets=Object.keys(NAMES).map((k,i)=>{
    const lion=k==='lion', A=lion?null:body.make(k), B=lion?null:body.make(k,true), a=mesh(lion?env.actor.dancer():A.geo,near), b=mesh(lion?env.actor.knight('#3a2c22'):B.geo,far), stepper=(g,m)=>{const o=new THREE.InstancedMesh(g,m,1); g.setAttribute('phase',o.phase=new THREE.InstancedBufferAttribute(new Float32Array(1),1)); o.gait=0; o.frustumCulled=false; o.castShadow=o.receiveShadow=true; scene.add(o); return o}, horse=stepper(env.actor.mount(COAT[k]),trot), walk=lion?stepper(env.actor.dancer(true),stroll):null; if(walk) walk.renderOrder=2;
    const ghost=new THREE.Mesh(walk?.geometry??A.geo,new THREE.MeshBasicMaterial({color:FLAT[k],depthFunc:THREE.GreaterDepth,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,opacity:.5,stencilWrite:true,stencilFunc:THREE.NotEqualStencilFunc,stencilRef:7,stencilZPass:THREE.ReplaceStencilOp})); ghost.renderOrder=1; ghost.frustumCulled=false; ghost.visible=false; ghost.matrixAutoUpdate=false; scene.add(ghost);   // 被房子或樹擋住時，看得到淡淡的影子
    return {k,zh:NAMES[k][0],en:NAMES[k][1],pet:true,i,A,B,a,b,horse,walk,ghost,p:new V(),yaw:0,v:0,s:0,w:0,vy:0,air:false,beat:i*1.7+2}});
  const M=new THREE.Matrix4(), N=new THREE.Matrix4(), Q=new THREE.Quaternion(), UP=new V(0,1,0), S=new V(), tmp=new V(), eye=new THREE.PerspectiveCamera(66,1,.06,1600), RAD=PI/360, pad={x:0,y:0};   // pad：手機搖桿，往右、往下是正
  let third=false, me=null, path=null, clock=0, here=null, tilt=0, step0=0, leap=0, was=false; const keys=new Set(), gate=p=>p.z<coast.oz+17&&p.x>coast.ox-80?life.gate():-1e6, mounted=()=>me.p.x<gate(me.p), cyc=()=>!!me?.bike&&!mounted(), now=()=>mounted()?BODY.horse:me.bike?BODY.bike:BODY[me.k], masked=(q=me)=>q?.k==='lion'&&!third&&!me?.watch;   // third：劍獅按 Tab 改成從背後看
  // ---- 鏡頭：shown 是跟著角色的畫面，view 是現在真的畫出來的（飛過去的途中和全景混在一起）；at 看著哪裡、dir 鏡頭在它的哪一邊、D 離多遠、fov 垂直視角 ----
  let shown=null, view=null, from=null, past=0; const high=p=>2*p.D*Math.tan(p.fov*RAD), px=()=>view?innerHeight/high(view):cam.zoom;   // 看著的地方，1 公尺是幾個像素
  const blend=(a,b,e)=>{const h0=high(a), h1=high(b), h=h0*(h1/h0)**e, fov=a.fov*(b.fov/a.fov)**e, w=Math.abs(h0/h1-1)<.1?e:(h0-h)/(h0-h1); return {at:a.at.clone().lerp(b.at,w), dir:a.dir.clone().lerp(b.dir,e).normalize(), D:h/2/Math.tan(fov*RAD), fov}};   // 邊飛邊拉近時，要去的地方才會一直在畫面裡
  function shoot(p){eye.position.copy(p.at).addScaledVector(p.dir,p.D); eye.lookAt(p.at); lens(p.fov,Math.max(.06,p.D*.4-2),1600+p.D*3)}
  function lens(fov,near,far){const aspect=innerWidth/innerHeight; if(eye.fov!==fov||eye.near!==near||eye.far!==far||eye.aspect!==aspect){Object.assign(eye,{fov,near,far,aspect}); eye.updateProjectionMatrix()} eye.updateMatrixWorld()}
  const seen=q=>Math.max(1,SEEN[q.k]*(innerWidth<760?.8:1)/(px()*TALL[q.k])), size=q=>masked()?1:q===me&&mounted()?Math.max(1,50/(px()*2.3)):seen(q);   // 拉遠時放大，才看得到、點得到；靠近時就是真實大小

  const pace=(q,m,k,dt)=>{m.gait+=q.v*dt*k; if(Math.abs(q.v)<.05) m.gait+=(Math.round(m.gait/PI)*PI-m.gait)*(1-Math.exp(-dt*9)); m.phase.setX(0,m.gait-life.time()); m.phase.needsUpdate=true; m.setMatrixAt(0,M); m.instanceMatrix.needsUpdate=true};   // 腳步照走過的距離擺，停下來就站直
  function put(q,dt,s,o){                                      // o：動作的狀態
    M.compose(tmp.copy(q.p).setY(q.p.y+(o.y??0)*s),Q.setFromAxisAngle(UP,q.yaw),S.setScalar(s)); const at=gate(q.p), out=q.p.x>at-3, over=q.p.x<at+3, first=q===me&&(masked()||!!me.watch), biking=q===me&&!!q.bike, afoot=q.walk&&q===me&&!first&&!biking;
    if(q.walk&&(q.walk.visible=out&&afoot)){q.walk.material=at<-1e5?plain:stroll; pace(q,q.walk,3.3,dt)} q.a.visible=out&&!first&&!afoot&&!biking; if(biking&&out) bikes.ride(M,dt,{v:q.v,w:q.w,push:q.push,ground:o.under,first,clip:at>-1e5}); q.a.material=at<-1e5?bare:near; q.a.matrix.copy(M); q.a.matrixWorldNeedsUpdate=true; if(q.A&&out) q.A.step(dt,o);
    q.horse.visible=over; q.b.visible=over&&!first; if(over){pace(q,q.horse,1.9,dt); const up=Math.abs(Math.cos(q.horse.gait))*.035, k=q.B?clamp(seen(q)/s,1,4):1; q.B?.step(dt,{...o,ride:true}); q.b.matrix.copy(M).multiply(N.makeTranslation(q.B?-.06:0,(q.B?SEAT:0)+up,0)).multiply(N.makeScale(k,k,k)); q.b.matrixWorldNeedsUpdate=true}
    q.ghost.visible=q===me&&!first&&!biking&&out&&q.p.x>at; q.ghost.matrix.copy(M); q.ghost.matrixWorldNeedsUpdate=true;
  }
  const face=Math.atan2(-.7,-1), tilted=innerWidth<innerHeight?.2:.7, front=new V(-1,0,tilted).normalize(), off=new V(tilted,0,1).normalize(), SPOT={lion:[-.55,-.3],dog:[.5,-.3],cat:[0,.42]}, home=(q,gap)=>{const [u,v]=SPOT[q.k]; q.p.copy(HOME).addScaledVector(off,u*gap).addScaledVector(front,v*gap); q.yaw=face+.2*(1-q.i)};   // 在圓環上站兩排：off 是畫面右邊、front 是鏡頭那一側（同 index.html 的 DIR）
  function wait(q,dt){                                         // 等著被點：輪流做自己的動作
    home(q,masked()?2.4:Math.max(2.4,42/px())); const t=(clock+q.i*1.6)%6.4, hop={lion:0,dog:.75,cat:.7}[q.k], H={lion:0,dog:.5,cat:.42}[q.k], f=t/hop, up=!calm.matches&&!me&&hop&&f<1; put(q,dt,size(q),{v:0,w:0,vy:up?(1-2*f)*3:0,air:up,y:up?4*H*f*(1-f):0,ground:null}); if(q.k==='lion'&&!calm.matches){const m=Math.sin(clock*2.6), n=Math.sin(clock*1.3); q.a.matrix.multiply(N.makeRotationY(n*.35)).multiply(N.makeTranslation(0,Math.abs(m)*.07,0)).multiply(N.makeRotationZ(m*.05))}
  }

  // ---- 走到哪件作品 ----
  const rect=L0.map(o=>{const c=Math.cos(o.h), s=Math.sin(o.h), P=[[-W*o.w.n/2,W/2-W*o.w.d],[W*o.w.n/2,W/2]].map(([a,b])=>[o.x+c*a-s*b,o.z+s*a+c*b]); return [o.w,Math.min(P[0][0],P[1][0]),Math.max(P[0][0],P[1][0]),Math.min(P[0][1],P[1][1]),Math.max(P[0][1],P[1][1])]}), door=shop.getWorldPosition(new V());
  const place=()=>Math.hypot(me.p.x-door.x,me.p.z-door.z)<9?shop.userData.w:ISLES.find(w=>w.room.distanceToPoint(tmp.copy(me.p).setY(1))<4)??rect.find(r=>me.p.x>r[1]&&me.p.x<r[2]&&me.p.z>r[3]&&me.p.z<r[4])?.[0]??null;

  // ---- 操控照槍戰遊戲：前後左右都是看畫面，me.look 是視角朝哪邊。第一人稱會側走和倒退；動物跟在鏡頭前面，按哪邊就轉過去往哪邊跑 ----
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const ledge=(b,p,q)=>q&&q[2]-p[2]>b.step&&Math.hypot(q[0]-p[0],q[1]-p[1])<.7;   // 下一點要用跳的：先走到定位
  function drive(dt,b,ready){
    const k=(...c)=>c.some(c=>keys.has(c))?1:0, shift=k('ShiftLeft','ShiftRight'); let x=k('ArrowRight','KeyD')-k('ArrowLeft','KeyA')+pad.x, y=k('ArrowUp','KeyW')-k('ArrowDown','KeyS')-pad.y, want=0, slip=0, spin=0; const on=Math.min(1,Math.hypot(x,y)), cy=cyc(); if(me.halt) path=null; me.push=false;
    if(on) path=null;
    life.guest.hail=path?.to?.[3]; if(life.guest.hail){const d=decks.find(d=>d.ref===path.to[3]); if(me.deck===d||!d) path=null; else if(Math.hypot(d.x-path.to[0],d.z-path.to[1])>.5) path=Object.assign([],{goal:[d.x,d.z,path.to[2],d.ref]})}   // 要跳上去的車會停下來等
    if(path&&ready&&!me.air){
      if(path.goal){const far=path.left; path=Object.assign(route(b,me.p,...path.goal,path.no),{to:path.goal,again:path.again,no:path.no}); if(far!==undefined&&path.left>far-3) path.cut=false}
      while(path.length&&Math.hypot(path[0][0]-me.p.x,path[0][1]-me.p.z)<(path.length>1&&!ledge(b,...path)?.3+.05*me.v:.18+.02*me.v)&&(path[0][2]-me.p.y<b.step+.1)) path.shift();
      if(!path.length) path=path.cut?Object.assign([],{goal:path.to,left:path.left,again:path.again,no:path.no}):null;   // 走到找得到的最近處，再接著找
    }
    if(path&&path.length){const [x,z]=path[0], d=Math.hypot(x-me.p.x,z-me.p.z), e=wrap(Math.atan2(-(z-me.p.z),x-me.p.x)-me.yaw), next=ledge(b,...path)?null:path[1], bend=next?Math.abs(wrap(Math.atan2(-(next[1]-z),next[0]-x)-Math.atan2(-(z-me.p.z),x-me.p.x))):0;
      spin=clamp(e*8,-b.turn*1.3,b.turn*1.3); const max=shift?b.fast:b.v; const aim=clamp(1.35-Math.abs(e)*1.1,0,1); want=next?Math.min(max*aim,max*Math.max(.3,1-bend*.55)+d*2.4):Math.min(max,Math.sqrt(b.brake*.9*d)+.12)*aim}   // 快到時沒對準就再慢一點，才不會繞著終點打轉
    else if(cy){                                               // 騎車：前後是踩和煞車，左右是轉龍頭（畫面一起轉），車子慢慢轉到看的方向
      const go=me.halt?0:y<-.3?y:Math.max(y,Math.abs(x)*.4), t=on||Math.abs(me.v)>.3?Math.min(b.spin,b.lat/Math.max(.01,Math.abs(me.v))):0; want=go<0?(me.v>.3?0:-1.3):go*(shift?b.fast:b.v); me.look-=x*t*dt; spin=clamp(wrap(me.look-me.yaw)*5,-t,t); if(on&&me.gaze) turnaway()}
    else if(on){const max=(shift?b.fast:b.v)*on, l=Math.hypot(x,y); if(masked()){want=y/l*max; slip=x/l*max} else{const e=wrap(Math.atan2(-x,y)+me.look-me.yaw), t=Math.min(b.spin,b.lat*1.6/Math.max(.01,Math.abs(me.v))); spin=clamp(e*9,-t,t); want=max*clamp(1.35-Math.abs(e)*1.1,0,1)}}
    if(cy){me.push=want>.2; const X=me.p.x+Math.cos(me.yaw)*.85, Z=me.p.z-Math.sin(me.yaw)*.85; if((want>0||me.v>0)&&!clear(X,Z,me.p.y,b.step,1.3)){want=Math.min(want,0); me.v*=Math.exp(-dt*16); me.jam=(me.jam??0)+dt; if(path&&me.jam>.8) path=null} else me.jam=0}   // 前輪快碰到牆就停，轉開才能再走
    if(!ready) want=slip=0; if(me.air) spin*=.45;
    me.w+=(spin-me.w)*(1-Math.exp(-dt*(path?18:25))); const a=me.w*dt; me.yaw+=a; {const v=me.v, s=me.s; me.v=v*Math.cos(a)-s*Math.sin(a); me.s=s*Math.cos(a)+v*Math.sin(a)}   // 身體轉了，衝勁還在原來的方向；s 是往右滑的速度
    if(!me.air||on){const g=me.air?.35:1, soft=cy&&!path&&!me.halt&&y>-.3?2.2:b.brake, to=(v,w)=>v+clamp(w-v,-(v>0?soft:b.acc)*g*dt,(v<0?b.brake:b.acc)*g*dt); me.v=to(me.v,want); if(masked()&&!cy) me.s=to(me.s,slip); else me.s*=Math.exp(-dt*b.side*g)}   // 跳起來還能稍微改方向
    return on>0||Math.abs(want)>0;
  }
  const jump=h=>{me.vy=Math.sqrt(2*G*h); me.air=true; me.from=me.p.y; me.deck=null};
  const miss=(...q)=>{const no=[...path.no??[],...q]; path=path.to&&no.length<14?Object.assign([],{goal:path.to,no}):null};   // 沒跳成：記下來，重新找路
  const stuck=()=>{const p=me.p, o=path.at; if(o&&Math.hypot(o[0]-p.x,o[1]-p.z)<.4&&Math.abs(o[2]-p.y)<.2) o[3]++; else path.at=[p.x,p.z,p.y,1]; if(path.at[3]<3) return false; miss(path[0],path[0]); return true};   // 在同一個地方跳到第三次
  function move(dt,b){
    const c=Math.cos(me.yaw), s=Math.sin(me.yaw), ux=c*me.v+s*me.s, uz=-s*me.v+c*me.s, sp=Math.hypot(ux,uz), n=Math.max(1,Math.ceil(sp*dt/.12)); let moved=0;
    if(me.air){
      if(path?.length){const [x,z,h]=path[0], d=Math.hypot(x-me.p.x,z-me.p.z), t=(me.vy+Math.sqrt(Math.max(.01,me.vy*me.vy+2*G*(me.p.y-h))))/G; if(d>.05){me.yaw=Math.atan2(-(z-me.p.z),x-me.p.x); me.v=Math.min(b.fast,d/Math.max(t,.08)); me.s=0}}   // 自己找路時，算好力道剛好落在要去的地方
      me.vy-=G*dt; let y=me.p.y+me.vy*dt; if(me.vy>0&&!clear(me.p.x,me.p.z,y,Math.max(.1,b.tall-.2),b.tall+.05)) me.vy=0;
      for(let i=0;i<n;i++) for(const [q,w] of [[1,1],[1,0],[0,1]]){const x=me.p.x+ux*dt/n*q, z=me.p.z+uz*dt/n*w; if(free(b,x,z,Math.max(y,me.p.y),.05)&&top(x,z,me.p.y+.1,.1,Math.max(0,me.p.y-me.from)+b.drop+.3,0)!==null){moved+=Math.hypot(x-me.p.x,z-me.p.z); me.p.x=x; me.p.z=z; break}}
      const land=[me.p.x,me.p.z,me.p.y,.12,Math.max(.12,me.p.y-y+.12),0], g=top(...land)??top(...land,[]); if(me.vy<=0&&g!==null&&y<=g+.01){me.p.y=g; me.air=false; me.vy=0; me.deck=decks.find(d=>inside(d,me.p.x,me.p.z)!==null)??null; if(me.deck) board()} else me.p.y=Math.max(y,LOW+.2);   // 落下時剛好有車開過頭上，就落在車底的路面，不能掉下去
      return moved;
    }
    if(sp>.02) for(let i=0,e=stand(b,me.p.x,me.p.z,me.p.y)===null?{...b,r:0}:b;i<n;i++){let ok=false; for(const [q,w] of [[1,1],[1,0],[0,1]]){const x=me.p.x+ux*dt/n*q, z=me.p.z+uz*dt/n*w, h=stand(e,x,z,me.p.y); if(h===null||q+w<2&&Math.hypot(ux*q,uz*w)<sp*.2) continue; if(h<me.p.y-b.step-.06){me.from=me.p.y; me.air=true; me.vy=0} else me.h=h; moved+=Math.hypot(x-me.p.x,z-me.p.z); me.p.x=x; me.p.z=z; ok=true; break}
      if(!ok) for(const q of [.05,-.05]){const x=me.p.x+ux*dt/n-uz/sp*q, z=me.p.z+uz*dt/n+ux/sp*q, h=stand(e,x,z,me.p.y); if(h===null||h<me.p.y-b.step-.06) continue; me.h=h; moved+=sp*dt/n; me.p.x=x; me.p.z=z; ok=true; break}   // 只擦到牆角：往旁邊讓一點就過得去
      if(!ok||me.air) break}   // e：剛落在牆腳邊、身體貼著牆時，先讓牠走得出來
    if(!me.air&&path?.length){const q=path[0], [x,z,h]=q; if(h>me.p.y+b.step&&Math.hypot(x-me.p.x,z-me.p.z)<.95&&!(Math.abs(walk(b,me.p.x,me.p.z,me.p.y,x,z)-h)<=b.step)){if(h>me.p.y+b.J+.1) miss(q); else if(!stuck()) jump(Math.max(h,...[.25,.5,.75].map(f=>stand(b,me.p.x+(x-me.p.x)*f,me.p.z+(z-me.p.z)*f,me.p.y,b.J)??h))-me.p.y+.12)}}   // 要去的地方在頭上（跳台、窗臺、屋頂）：直接跳上去；沒跳成掉下來就重新找路
    if(!me.air&&sp>.25){                                          // 前面擋住、但跳得上去：先起跳
      const reach=clamp(sp*.26,.24,1.3)+b.r, up=path?b.J:b.auto; let edge=0; for(let d=.15;d<=reach;d+=.15){const x=me.p.x+ux/sp*d, z=me.p.z+uz/sp*d; if(stand(b,x,z,me.p.y)!==null) continue; edge||=d; const g=stand(b,x,z,me.p.y,up+.05); if(g===null&&d-edge<b.r+.1) continue;   // 身體有寬度，先碰到的是側面
        if(g!==null&&g>me.p.y){if(path&&stuck()) break; jump(g-me.p.y+.12); {const f=Math.max(1,2/sp); me.v*=f; me.s*=f} if(path) while(path.length>1&&path[0][2]<me.p.y+b.step) path.shift()} break}}
    if(!me.air){const g=stand(b,me.p.x,me.p.z,me.p.y,b.step+.05,b.step+.15); if(g!==null) me.h=g; me.p.y+=(me.h-me.p.y)*(1-Math.exp(-dt*24)); const d=decks.find(d=>inside(d,me.p.x,me.p.z)!==null); if(d!==me.deck){me.deck=d??null; if(d) board()} else if(d) board()}
    return moved;
  }
  // 站在車頂上，車開走就跟著走；車要進結界前先跳下來
  const board=()=>{const d=me.deck, a=me.p.x-d.x, b=me.p.z-d.z, c=Math.cos(d.h), s=Math.sin(d.h); me.on=[a*c-b*s,a*s+b*c,me.yaw-d.h,d.ref]};
  function ride(){
    if(!me) return; decks=life.decks(me.p.x,me.p.z); if(!me.deck) return; const d=decks.find(d=>d.ref===me.on[3]); if(!d||d.x<gate(d.z)+3.5||d.k<.9){me.deck=null; if(me.p.x<gate(me.p)+6) me.p.x=gate(me.p)+6; me.air=true; me.vy=2; me.from=me.p.y; return}
    const [u,v,r]=me.on, c=Math.cos(d.h), s=Math.sin(d.h); me.p.x=d.x+u*c+v*s; me.p.z=d.z-u*s+v*c; me.look+=wrap(d.h+r-me.yaw); me.yaw=d.h+r; me.deck=d;
  }

  // ---- 渡船（ferry.js）：在碼頭盡頭按 F（或點船）跳上船，選了要去哪座島才開，靠岸自己跳下來。quay：腳邊有船可以上；ask：按了 F；hail：點了船、正走過去；sail.wait：坐在船上還沒選 ----
  const LINES=coast.ferries, spot=new V(), toGate=F=>{const q=F.dock; return Math.hypot(me.p.x-q.x,me.p.z-q.z)}, docked=F=>{const g=F.dock, [a,b]=g.land, l=Math.hypot(g.x-a,g.z-b), u=(g.x-a)/l, v=(g.z-b)/l, x=me.p.x-g.x, z=me.p.z-g.z, d=x*u+z*v; return d>-1&&d<2.5&&Math.abs(z*u-x*v)<2.4&&Math.abs(me.p.y-(g.y??.04))<=.6}; let F=LINES[0], sail=null, quay=false, ask=false, hail=null;     // docked：碼頭盡頭那一公尺，整個寬度都能上船；下船站的地方（land）在這範圍外，所以轉身走回來就能再搭
  const heed=(yaw,q)=>{me.yaw+=wrap(yaw-me.yaw)*q; me.look+=wrap(yaw-me.look)*q};   // 上船看船頭、下船看岸上，視角一起轉過去
  function aboard(dt){
    if(!sail){F=LINES.reduce((a,b)=>toGate(b)<toGate(a)?b:a); quay=docked(F)&&!me.air&&!F.busy&&!me.bike&&!mounted(); hail=path&&hail; const go=quay&&(ask||hail==='boat'); ask=false; if(!go) return false; sail={t:0,from:me.p.clone(),yaw:F.yaw}}
    path=null; quay=hail=false; leap=0; me.v=me.s=me.w=0; me.air=false; me.deck=null; const T=.6, hop=(a,b,f)=>me.p.lerpVectors(a,b,f).setY(mix(a.y,b.y,f)+4*f*(1-f)*.7); sail.t+=dt; F.seat(spot);
    if(sail.t<T){hop(sail.from,spot,sail.t/T); heed(F.yaw,1-Math.exp(-dt*6))}
    else if(!sail.gone){me.p.copy(spot); sail.wait=!F.busy; if(F.busy||ask) sail.gone=true, sail.wait=false}
    else if(F.busy){me.p.copy(spot); const d=wrap(F.yaw-sail.yaw); me.yaw+=d; me.look+=d}
    else{const g=F.dock, q=g.land, h=g.y??.04, yaw=Math.atan2(g.z-q[1],q[0]-g.x); sail.off??=sail.t; const f=Math.min(1,(sail.t-sail.off)/T); hop(spot,tmp.set(q[0],h,q[1]).clone(),f); heed(yaw,1-Math.exp(-dt*6)); if(f===1){sail=null; me.h=me.p.y=h; me.from=h; return true}}
    ask=false; sail.yaw=F.yaw; return true;
  }

  // ---- 租借腳踏車（bikes.js）：在租借點按 F（或點車）騎上去，哪裡都能按 F 下車，只有劍獅能騎。過了結界變成騎馬，出來還是腳踏車 ----
  // rent：腳邊的租借點；taken：車是從哪個租借點騎走的；left：停在路邊的車；swing：正在跨上車或跳下來
  const RENTS=coast.rents, bikes=window.BIKES({THREE,env,scene,near,bare,rents:RENTS}), local=(s,x,z)=>{const c=Math.cos(s.r), q=Math.sin(s.r), a=x-s.x, b=z-s.z; return [a*c-b*q,a*q+b*c]}, at=(s,u,v)=>new V(s.x+Math.cos(s.r)*u+Math.sin(s.r)*v,s.y,s.z-Math.sin(s.r)*u+Math.cos(s.r)*v);   // local：在那一排的哪裡，u 沿著整排、v 往車尾
  const stall=(x,z,y,deep)=>RENTS.find(s=>{const [u,v]=local(s,x,z); return u>s.lo-.9&&u<.9&&v>-1.4&&v<deep&&Math.abs(y-s.y)<.8})??null, giveback=()=>{rent=taken=left=swing=null; bikes.park()}; let rent=null, taken=null, left=null, swing=null; bikes.park();
  function cycle(dt){
    if(left&&!swing){const x=left.x-me.p.x, z=left.z-me.p.z, d=Math.hypot(x,z); if(d>70||d>25&&x*Math.cos(me.look)-z*Math.sin(me.look)<0){left=taken=null; bikes.park()}}   // 走遠了、沒在看，車就回到租借點
    if(!swing){
      if(cyc()){rent=null; if(ask) me.halt=true; if(!me.halt||me.air||Math.abs(me.v)>.8) return false;      // 先煞車再下來，站到車子旁邊空著的地方
        const c=Math.cos(me.yaw), s=Math.sin(me.yaw), to=[[0,-.75],[0,.75],[-1.3,0],[1.4,0]].map(([u,v])=>[me.p.x+u*c+v*s,me.p.z-u*s+v*c]).map(([x,z])=>[x,z,stand(BODY.lion,x,z,me.p.y)]).find(q=>q[2]!==null)??[me.p.x,me.p.z,me.p.y];
        left={x:me.p.x,y:me.p.y,z:me.p.z,yaw:me.yaw,s:me.bike}; me.bike=null; me.halt=false; if(masked()) me.yaw=me.look; bikes.park(taken,left); swing={t:0,from:me.p.clone(),to:new V(to[0],to[2],to[1]),T:.35}}
      else{
        rent=me.k==='lion'&&!me.bike&&!sail&&!me.air&&!mounted()?stall(me.p.x,me.p.z,me.p.y,2.9):null; if(!rent||!ask&&!(path&&hail==='bike')) return false;
        const own=left&&Math.hypot(left.x-me.p.x,left.z-me.p.z)<6, o=own?left:{...at(rent,0,0),yaw:rent.r+PI/2}; swing={t:0,from:me.p.clone(),to:new V(o.x,o.y,o.z),T:.45,yaw:o.yaw,bike:own?left.s:rent,out:!own}}   // 自己剛停在旁邊的就騎那台
      ask=false; hail=null; path=null; leap=0; me.v=me.s=me.w=0; me.deck=null}
    const w=swing, f=Math.min(1,(w.t+=dt)/w.T);
    if(!me.bike){me.p.lerpVectors(w.from,w.to,f).setY(mix(w.from.y,w.to.y,f)+4*f*(1-f)*(w.bike?.45:.2)); if(w.bike) heed(w.yaw,1-Math.exp(-dt*9)); if(f<1) return true;
      if(!w.bike) return land(w.to.y); me.bike=w.bike; taken=w.bike; left=null; bikes.park(taken); me.yaw=me.look=w.yaw; me.rode=clock; if(!w.out) return land(w.to.y);
      Object.assign(w,{t:0,T:1,from:w.to,to:at(w.bike,0,1.6),y0:w.yaw,out:w.bike.out??1}); return true}
    const e=ease(f,0,1), yaw=w.y0-PI/2*w.out*e; me.v=-1.6*6*f*(1-f)/w.T; me.p.lerpVectors(w.from,w.to,e); me.look+=wrap(yaw-me.yaw); me.yaw=yaw; if(f<1) return true; return land(stand(BODY.bike,me.p.x,me.p.z,me.p.y,.4,.4)??me.p.y);   // 倒車出來，車頭轉到前面空著的那一頭
  }
  const land=y=>{swing=null; me.h=me.from=me.p.y=y; me.v=me.s=me.w=0; return true};

  function step(dt,show,settled){
    clock+=dt; bikes.hide(); bikes.spare.visible=show; for(const q of pets) for(const m of [q.a,q.b,q.horse,q.walk,q.ghost]) if(m) m.visible=false;
    if(!show) return; for(const q of pets) if(q!==me) wait(q,dt);
    if(!me) return;
    const ready=settled&&survey(me.p.x,me.p.z,Math.abs(me.v)>.1?5:10), b=now(), afloat=ready&&(cycle(dt)||aboard(dt)); let live=afloat||drive(dt,b,ready), x=me.p.x, z=me.p.z;
    if(ready&&!afloat){if(leap>0&&!me.air){jump(b.J); leap=0} leap-=dt; const n=move(dt,b), want=Math.hypot(me.v,me.s)*dt; if(want>.002&&n<want*.2&&!me.air){me.v*=1-Math.min(1,dt*9); me.stuck+=dt; if(path&&me.stuck>.45){if(path.to&&!(path.again&&Math.hypot(path.again[0]-me.p.x,path.again[1]-me.p.z)<1)){path=Object.assign([],{goal:path.to,again:[me.p.x,me.p.z]})} else path=null; me.stuck=0}} else me.stuck=0}
    live||=me.air||Math.abs(me.v)>.02||Math.abs(me.w)>.02||!!me.deck; if(!me.air&&!live) me.v=me.s=0;
    const s=size(me), c=Math.cos(me.yaw), q=Math.sin(me.yaw); put(me,dt,s,{v:me.v,w:me.w,vy:me.vy,air:me.air,ground:s>1.01||me.air||sail?null:(u,v)=>{const X=me.p.x+u*c+v*q, Z=me.p.z-u*q+v*c, h=top(X,Z,me.p.y,.14,.14,0); return h===null?0:h-me.p.y},under:me.air||s>1.01?null:u=>(top(me.p.x+u*c,me.p.z-u*q,me.p.y,.32,.32,0)??me.p.y)-me.p.y});
    const g=life.guest; Object.assign(g,{on:me.p.y<KERB+.2&&!me.deck&&!sail,x:me.p.x,z:me.p.z}); const edge=Math.abs(me.p.x-gate(me.p))<.75; g.touch(me.p.x,me.p.z,edge); const m=mounted(); if(m!==was){was=m; roam.swap=true; if(me.bike&&masked()) me.yaw=me.look}
    if(masked()){if(!cyc()||path) me.look=me.yaw; look(dt,Math.hypot(me.v,me.s),m)} else me.watch?glide(me.watch(),dt):chase(dt,m);
    return true;
  }
  // 第三人稱：鏡頭跟在背後，轉視角不會帶著身體轉；被牆擋住就往前靠；細的東西（燈柱、樹幹）只是經過就不管，擋著不走才慢慢繞到前面。gaze 是剛抵達時看著整件作品的畫面，一走動或轉視角就回到背後
  const thick=(x,y,z)=>{if(y<coast.SEA+.15) return true; const n=cell(x,z), l=Math.round((y-LOW)*10); return n>=0&&(has(n,l)||has(n,l+1))};
  const cast=new THREE.Raycaster();
  function chase(dt,m){
    const [h0,D]=now().cam, h=h0+(sail&&me.k==='lion'?.2:0), q=1-Math.exp(-dt*6), c=Math.cos(tilt), fov=2*Math.atan(Math.tan(29*2*RAD)*Math.max(1,.65*innerHeight/innerWidth))/(2*RAD);
    if(path?.length&&clock-me.turned>1.2) me.look+=wrap(me.yaw-me.look)*(1-Math.exp(-dt*1.6));   // 自己走路時，鏡頭慢慢轉到背後
    me.up=mix(me.up??h,h,q); me.D=mix(me.D??D,D*me.far,q); me.y=Math.abs(me.y-me.p.y)<3?mix(me.y,me.p.y,1-Math.exp(-dt*14)):me.p.y;
    const at=new V(me.p.x,me.y+me.up,me.p.z), dir=new V(-Math.cos(me.look)*c,-Math.sin(tilt),Math.sin(me.look)*c), sx=Math.sin(me.look)*.4, sz=Math.cos(me.look)*.4; let d=0, thin=1e9;
    for(;d<me.D;d+=.1){const x=at.x+dir.x*(d+.2), y=at.y+dir.y*(d+.2), z=at.z+dir.z*(d+.2); if(!thick(x,y,z)) continue; if(thick(x+sx,y,z+sz)||thick(x-sx,y,z-sz)) break; thin=Math.min(thin,d)}
    if(sail){cast.far=me.D; const back=[0,.25,-.25].map(o=>{cast.set(tmp.set(at.x+sx*o*2.5,at.y,at.z+sz*o*2.5),dir); return cast.intersectObject(F.boat)[0]?.distance??1e9}), l=Math.max(...back)-.25; if(l<d) d=Math.max(.8,l)}   // 船上：駕駛艙擋在背後就靠近一點；三條線都碰到才算，纜繩不管
    me.hid=thin<d?me.hid+dt:0; const D1=me.hid>.35?thin:d; me.near=d<me.near?d:mix(me.near??d,D1,1-Math.exp(-dt*(D1<me.near?9:4))); if(me.gaze&&Math.hypot(me.p.x-me.gaze.x,me.p.z-me.gaze.z)>.3) turnaway();
    glide(me.gaze??{at,dir,D:Math.max(.05,me.near),fov},dt);
    tmp.copy(shown.at).addScaledVector(shown.dir,shown.D); for(const q of pets) if(q===me?shown.D<.75:Math.hypot(tmp.x-q.p.x,tmp.z-q.p.z)<1.1&&tmp.y<q.p.y+3) {for(const m of [q.a,q.horse,q.walk]) if(m) m.visible=false; if(q===me) bikes.hide()}   // 鏡頭貼到誰身上就先不畫，才不會塞滿畫面
  }
  function glide(goal,dt){if(from){past+=dt/1.1; shown=past<1&&!calm.matches?blend(from,goal,ease(past,0,1)):goal; if(shown===goal) from=null} else shown=goal}
  const turnaway=()=>{from=shown; past=0; me.gaze=null};
  // 面具裡的視角：眼睛高度、走路的起伏；低頭抬頭由滑鼠決定
  function look(dt,sp,m){
    const ride=cyc(); step0+=sp*dt*(ride?1.25:m?1.2:mix(4,2.5,clamp((sp-1.2)/2,0,1))); me.eyeY=mix(me.eyeY??0,m?2.42:ride?1.62:1.5,1-Math.exp(-dt*6)); me.sink=mix(me.sink??0,!me.air&&was2?-.16:0,1-Math.exp(-dt*(me.air?20:9))); was2=me.air; const on=calm.matches?0:Math.min(1,sp/2)*(ride?.3:1), fwd=m?-.28:ride?-.1:.12, bob=Math.abs(Math.sin(step0))*.045*on, sway=Math.sin(step0)*.022*on;
    eye.position.set(me.p.x-Math.sin(me.yaw)*-sway+Math.cos(me.yaw)*fwd,me.p.y+me.eyeY+bob+me.sink,me.p.z+Math.cos(me.yaw)*sway-Math.sin(me.yaw)*fwd); eye.rotation.set(tilt-.03+Math.cos(step0*2)*.004*on,me.look-PI/2,-sway*.35-clamp(me.w*sp*.006,-.05,.05),'YXZ');
    lens(wide,.06,1600); const dir=eye.getWorldDirection(new V()).multiplyScalar(-1); shown={at:eye.position.clone().addScaledVector(dir,-8),dir,D:8,fov:wide}; roam.bob={x:sway,y:bob+me.sink,w:me.w,m,sp,ride};
  }
  let was2=false, wide=66;

  // 點到哪裡就去哪裡：沿著視線一路往前找第一個碰到的東西，所以點牆頭、車頂會跳上去
  function hit(cx,cy,view){
    const r=new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(cx/innerWidth*2-1,1-cy/innerHeight*2),view); const {origin:o,direction:d}=r.ray, t0=o.y>HIGH?(HIGH-o.y)/d.y:0; if(d.y>=0&&o.y>HIGH) return null; const p=new V(); let dock=null, D=1e9; for(const f of LINES){const h=!f.busy&&r.intersectObject(f.boat)[0]; if(h&&h.distance<D){const g=f.dock; D=h.distance; dock=Object.assign([g.x,g.z,g.y??.04],{boat:true})}}   // 點到停著的船，就走去上船的地方
    for(let t=t0+(view.isPerspectiveCamera?.6:0), end=t0+(view.isPerspectiveCamera?70+(shown?.D??0):60);t<end;t+=.08){if(t>D) return dock; p.copy(o).addScaledVector(d,t); if(p.y<LOW) break; for(const q of decks){const h=inside(q,p.x,p.z); if(h!==null&&p.y<=h) return [q.x,q.z,h,q.ref]} const n=cell(p.x,p.z); if(n>=0&&has(n,Math.round((p.y-LOW)*10))) return [p.x-d.x*.1,p.z-d.z*.1,p.y]}
    if(dock) return dock; const t=(me.p.y-o.y)/d.y; return t>0&&t<4000?[o.x+d.x*t,o.z+d.z*t,me.p.y]:null}

  let held=null; const roam={pets,bikes,eye,pad,swap:false,bob:null,get on(){return !!me}, get at(){return here}, get first(){return masked()}, get px(){return px()}, get view(){return view},
    start(q,x,z,y=HOME.y,yaw,nod=0){bits??=new Uint32Array(NX*NZ*WORDS); if(typeof q==='string') q=pets.find(p=>p.k===q)??pets[0]; if(!me) ctl.stopListenToKeyEvents(); path=null; keys.clear(); pad.x=pad.y=0; leap=0; tilt=masked(q)?nod:-.22; from=null;
      if(x!==undefined){q.p.set(x,y,z); if(yaw!==undefined) q.yaw=yaw} else{home(q,2.4); tmp.subVectors(ctl.target,cam.position); q.yaw=Math.atan2(-tmp.z,tmp.x)}   // 背對鏡頭站好，按上就是往畫面上方走
      Object.assign(q,{h:q.p.y,v:0,s:0,w:0,vy:0,air:false,stuck:0,deck:null,from:q.p.y,look:q.yaw,y:q.p.y,far:1,up:undefined,D:undefined,near:undefined,hid:0,gaze:null,watch:null,turned:-9}); me=q; here=held=null; was=mounted(); decks=life.decks(q.p.x,q.p.z); sail=null; quay=ask=false; hail=null; q.bike=null; q.halt=q.push=false; giveback(); for(const l of LINES) l.moor(q.p.x,q.p.z); masked()?look(0,0,was):chase(0,was); ctl.enabled=false; draw()},
    stop(){if(!me) return; me.bike=null; giveback(); me=null; path=null; here=null; keys.clear(); pad.x=pad.y=0; Object.assign(life.guest,{on:false,hail:null}); ctl.enabled=true; ctl.listenToKeyEvents(window)},
    step, ride, where(){if(held&&Math.hypot(me.p.x-held.x,me.p.z-held.z)>2) held=null; const w=held?.w??(me?place():null); if(w===here) return false; here=w; return true},
    hold(w){held={w,x:me.p.x,z:me.p.z}; here=w},     // 從小地圖抵達：走開之前都算在看這件作品
    gaze(at,dir,D,fov){me.gaze={at,dir,D,fov,x:me.p.x,z:me.p.z}; from={...me.gaze,D:D*1.3}; past=0; shown=from; draw()},     // 鏡頭先看著整件作品
    watch(f){keys.clear(); path=null; pad.x=pad.y=0; me.v=me.s=0; const D=f?.().D; from=D?{...shown,at:shown.at.clone().addScaledVector(shown.dir,shown.D-D),D}:shown; past=0; me.watch=f; draw()},     // 玩電視遊戲：f 給鏡頭要停的地方，null 回到角色；角色先不畫
    film(all,e){view=e<=0||!shown?null:e>=1?shown:blend(all,shown,e); if(view&&!(e>=1&&masked())) shoot(view)},     // all 是全景的畫面，e 從 0 飛到 1
    go(x,z,y=null,car){path=Object.assign([],{goal:[x,z,y,car]}); me.stuck=0; draw()}, tap(cx,cy){const p=hit(cx,cy,eye); if(!p) return; const s=!p.boat&&me.k==='lion'&&!me.bike&&stall(p[0],p[1],p[2],1), q=s&&at(s,0,1.7); roam.go(...q?[q.x,q.z,q.y]:p); hail=p.boat?'boat':s?'bike':null},
    get ferry(){return !me?null:sail?.wait?F.trips:quay?[]:null}, get cycle(){return !me||sail?null:rent&&!swing?'上車':cyc()&&!swing&&!me.halt&&(Math.abs(me.v)<.3||clock-me.rode<4)?'下車':null}, hop(){ask=true; draw()}, sail(to){if(sail?.wait) F.go(to); draw()},     // ferry：null 沒有船、[] 可以上船、上船後是能去的碼頭；hop 上下船、上下車；cycle 是腳踏車的提示，騎起來就收掉
    turn(dx,dy){const k=66/Math.min(innerWidth,innerHeight)*PI/180*1.5, first=masked(); me.look-=dx*k; tilt=clamp(tilt-dy*k,-1.2,first?1.2:.5); me.turned=clock; if(first){path=null; if(!cyc()) me.yaw=me.look} else if(me.gaze) turnaway(); draw()},     // 滑鼠往哪邊就往哪邊看
    zoom(f){if(masked()) wide=clamp(wide/f**.4,40,84); else if(me.gaze) f>1&&turnaway(); else me.far=clamp(me.far/f,.5,4); draw()},
    flip(){if(me?.k!=='lion') return false; third=!third; from=me.gaze=null; tilt=clamp(tilt+(third?-.22:.22),-1.2,third?.5:1.2); if(third) Object.assign(me,{y:me.p.y,up:me.eyeY,D:undefined,near:0,hid:0}); else if(!cyc()) me.yaw=me.look; draw(); return true},     // 面具裡和背後兩種視角互換，鏡頭從頭的位置往後退
    pick(cx,cy,r){let best=null; for(const q of pets){if(q===me||!(q.a.visible||q.horse.visible)) continue; const h=TALL[q.k]*size(q), z=me?innerHeight/2/Math.tan(eye.fov*RAD)/eye.position.distanceTo(q.p):cam.zoom; tmp.copy(q.p).setY(q.p.y+h*.5).project(me?eye:cam); if(tmp.z>1) continue; const d=Math.hypot((tmp.x+1)/2*innerWidth-cx,(1-tmp.y)/2*innerHeight-cy); if(d<Math.max(r,h*.8*z)&&d<(best?.d??1e9)) best={q,d}} return best?.q??null},
    get pos(){return {k:me.k,third,x:me.p.x,z:me.p.z,y:me.p.y,yaw:me.yaw,look:me.look}}, survey:()=>survey(me.p.x,me.p.z,1e4), stand:(x,z,y,up,down)=>stand(x<gate({x,z})?BODY.horse:me.bike?BODY.bike:BODY[me.k],x,z,y,up,down), route:(x,z,y)=>route(now(),me.p,x,z,y), hit, jump(){leap=.15; draw()}, get me(){return me}, get path(){return path}};
  const KEY=/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Shift(Left|Right)|Space)$/;
  addEventListener('keydown',e=>{if(!me||!KEY.test(e.code)||e.metaKey||e.altKey||e.target.matches?.('input')||e.code==='Space'&&e.target.closest?.('button,a')||document.querySelector('dialog[open]')) return; if(!/Shift/.test(e.code)) e.preventDefault(); if(e.code==='Space'){if(!e.repeat) roam.jump(); return} keys.add(e.code); draw()});
  addEventListener('keyup',e=>keys.delete(e.code)); addEventListener('blur',()=>keys.clear());
  return roam;
};
