// 街區外圍的護岸：草地邊緣長出去一段，再順著堆石斜坡下到沙灘。沿著 1.1 公尺的格子，依「離方塊邊多遠」算高度，方塊本身不動
// 廣場、木棧道有欄杆的岸邊留著牆：廣場和沙洲的水岸步道前面堆斜斜的沙，長堤步道和孤城旁的步道是牆腳拋石；停船的碼頭、燈塔、橋頭、原本就是斜坡的沙灘、孤城的瀑布都不堆
// 座標是平面圖（同 coast.js）。rects：所有地塊 [x0,x1,z0,z1]；sand(x,z)：從水邊往岸上走了幾公尺（負的在水裡）；fall(x,z)：離瀑布斷崖多遠；cut(x,z)：這裡的護岸不能比這個高（碼頭、滑道底下），也不放石頭；soft：沙洲，沒有護岸，草地邊緣慢慢變成沙灘（WALK 還是堆石）
window.SHORE=({THREE,env,part,SEA,rects,sand,fall,noise,cut=()=>9,soft=0})=>{
  rects=rects.filter(r=>r[0]!==-113||r[2]!==132);   // 沙灘的斜坡不是方塊，鹽田的側牆要露出來才算得到邊
  // 這裡和 coast.js 的 far、yu.js 的 seg 都要算幾十萬次，所以不用比較慢的 Math.hypot 和解構
  const {C,G,R,pick}=env.kit, CELL=1.1, FAR=13, ease=THREE.MathUtils.smoothstep, mix=THREE.MathUtils.lerp, col=c=>new THREE.Color(c);
  const out=(r,x,z)=>{const u=Math.max(r[0]-x,0,x-r[1]), v=Math.max(r[2]-z,0,z-r[3]); return Math.sqrt(u*u+v*v)}, near=(Q,x,z,w,d=0)=>Q.reduce((m,q)=>Math.max(m,1-ease(out(q,x,z)-d,0,w)),0);   // 給了 d 就是「離這區比離別的地塊近」
  const BARE=[[-162,-120,176,290],[-124,-98,134,180],[-64,-20,184.5,199.5]], PLAZA=[[306,344,302,356],[34,72,-60,-34],[346,350,58,250]], WALK=[[74,304,340,354],[20,34,36,68]], STAIR=[112,-34,1.6], CANAL=[-64,-20,120,300];   // STAIR：草坡小徑下沙灘的台階
  const dist=(x,z)=>{let m=1e4; for(const r of rects) m=Math.min(m,out(r,x,z)); return m};
  // 這一點的地面：高度、草到哪裡（crest）、石坡到哪裡（toe）、是不是廣場前的沙（w）
  function at(x,z,d=dist(x,z)){
    const bare=near(BARE,x,z,2.5), f=fall(x,z); if(d>FAR||bare>.6||f<4) return null;
    const w=near(PLAZA,x,z,4,d), walk=near(WALK,x,z,3,d), n=noise(x*.16+40,z*.16), m=noise(x*.4,z*.4+70), s=ease(Math.abs(x-STAIR[0])-STAIR[2],.4,4.5)*(z<STAIR[1]+1?1:0)+(z<STAIR[1]+1?0:1);
    const crest=(.3+4.2*ease(noise(x*.075+9,z*.075),.2,.85)+.9*m)*(1-walk)*s*(1-bare)*(out(CANAL,x,z)?1:.35), dune=soft*(1-walk), run=mix(3.5+m*.9,Math.max(5,10.5-crest),dune), top=mix(.02,-1.05,walk), t=(d-crest)/run;
    const rock=t<0?top-.07*d/Math.max(crest,.1):mix(top-.07*(crest>.1),SEA-.12,Math.min(1,t)), pile=SEA+1.25*(.65+.6*n)*(1-ease(d,0,6.5)), dry=sand(x,z), beach=dry>0?SEA-.06+.075*Math.max(0,dry-3.4)*(1-ease(d,8.5,FAR-1)):SEA-.4;   // 前 3.4 公尺還是海面畫的濕沙，不蓋住浪
    let y=t>1?-9:mix(rock,pile,w); if(z<STAIR[1]&&Math.abs(x-STAIR[0])<STAIR[2]+.5) y=Math.min(y,-.62*d-.3); y=Math.min(y,cut(x,z)); return {y:Math.max(y,beach),d,t,w,crest,toe:crest+run,dune,sandy:Math.max(w,ease(beach-y,-.25,.15),dune*ease(d-crest,-.8,.5))};
  }

  // ---- 地面 ----
  const lines=(a,b)=>{const v=[...new Set(rects.flatMap(r=>[r[a],r[b]]).map(q=>Math.round(q*100)/100))].sort((p,q)=>p-q).filter((q,i,l)=>!i||q-l[i-1]>.05), o=[]; v.unshift(v[0]-FAR); v.push(v.at(-1)+FAR); for(let i=1;i<v.length;i++){const n=Math.max(1,Math.round((v[i]-v[i-1])/CELL)); for(let j=0;j<n;j++) o.push(v[i-1]+(v[i]-v[i-1])*j/n)} o.push(v.at(-1)); return o};   // 格線都落在方塊邊上，接起來才沒有縫
  const X=lines(0,1), Z=lines(2,3), BIG=96, zone=(x,z)=>Math.floor((x+140)/BIG)*100+Math.floor((z+80)/BIG), pts=new Map(), P=(i,j)=>{const k=j*X.length+i; if(!pts.has(k)) pts.set(k,at(X[i],Z[j])); return pts.get(k)}, cells=new Map();
  for(let j=0;j+1<Z.length;j++) for(let i=0;i+1<X.length;i++){const x=(X[i]+X[i+1])/2, z=(Z[j]+Z[j+1])/2, d=dist(x,z); if(d===0||d>FAR) continue; const q=[P(i,j),P(i,j+1),P(i+1,j+1),P(i+1,j)]; if(q.some(p=>!p)||q.every(p=>p.y<SEA+.005)) continue; const k=zone(x,z); (cells.get(k)??cells.set(k,[]).get(k)).push([i,j])}
  const LAWN=[col(C.lawn),col(C.lawn2)], SOIL=[[[-122,-57,108,296],col('#b7a78c')],[[-40,-10,140,353],col('#a9ab7c')],[[-6,33,-46,0],col(C.earth)]], SCREE=col('#968c7c'), DRY=new THREE.Color(.8,.7,.52), WET=new THREE.Color(.66,.58,.44), tone=new THREE.Color();   // DRY、WET 和海面著色器裡的沙同一組
  const paint=(p,x,z)=>{const soil=SOIL.find(s=>out(s[0],x,z)<=0)?.[1]; tone.copy(soil??LAWN[0]); if(!soil) tone.lerp(LAWN[1],ease(Math.sin(x*.13+2)+Math.cos(z*.11+x*.05),.4,.6)); tone.lerp(SCREE,ease(p.d-p.crest,-.35,.25)); const wet=ease(sand(x,z),0,2.5); return tone.lerp(p.sandy?DRY.clone().lerp(WET,1-wet):DRY,p.sandy)};
  for(const [key,list] of cells){
    const xs=list.map(c=>X[c[0]]), zs=list.map(c=>Z[c[1]]), box=[Math.min(...xs),Math.max(...xs)+CELL,Math.min(...zs),Math.max(...zs)+CELL]; let count=0; const normals=[];
    const g=part(...box,300+key%997,k=>{
      for(const [i,j] of list){const c=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]], q=c.map(([a,b])=>[X[a],P(a,b),Z[b]]), T=Math.abs(q[0][1].y-q[2][1].y)<Math.abs(q[1][1].y-q[3][1].y)?[0,1,2,0,2,3]:[0,1,3,1,2,3];
        for(const n of T){const [x,p,z]=q[n], v=new THREE.Vector3(x,p.y,z).applyMatrix4(k.m), h=paint(p,x,z), [a,b]=c[n], L=P(Math.max(0,a-1),b), M=P(Math.min(X.length-1,a+1),b), U=P(a,Math.max(0,b-1)), D=P(a,Math.min(Z.length-1,b+1)), g=(A,B,l)=>A&&B&&A.d&&B.d?(B.y-A.y)/l:A&&A.d?(p.y-A.y)/CELL:B&&B.d?(B.y-p.y)/CELL:0; k.p.push(v.x,v.y,v.z); k.c.push(h.r,h.g,h.b); k.g.push(0,0,0,0); k.s.push(k.dry||p.sandy>.5?0:110); const N=new THREE.Vector3(-g(L,M,2*CELL),1,-g(U,D,2*CELL)).normalize(); normals.push(N.x,N.y,N.z); count++}}
      // ---- 石頭：先鋪大的，縫裡塞小的；越靠近水越大 ----
      for(const [step,lo,hi] of [[1.75,.85,1.25],[1.35,.38,.68]]) for(let x=box[0];x<box[1];x+=step) for(let z=box[2];z<box[3];z+=step){const a=x+R(-.4,.4)*step, b=z+R(-.4,.4)*step, r=R(lo,hi), ry=R(0,6), sx=R(.9,1.25), sy=R(.55,.8), c=pick([C.rock,C.rock2,'#b4ab9c','#bdb5a7']), lone=R(0,1), d=dist(a,b), p=d>0&&zone(a,b)===key&&at(a,b,d); if(!p||p.w>.45||p.dune>.5||d<r*.55||Math.abs(a-STAIR[0])<STAIR[2]+r+.2&&b<STAIR[1]||[-r,0,r].some(e=>[-r,0,r].some(f=>cut(a+e,b+f)<9))) continue;
        const u=(d-p.crest)/(p.toe-p.crest); if(u<-.06||u>1.12&&(lone>.05||u>1.7)) continue; k.put(G.rock,a,p.y+r*.12,b,r*sx,r*sy,r,c,{rough:.14,ry,rx:(lone-.5)*.5})}
    },6); g.children[0].geometry.attributes.normal.array.set(normals); g.children[0].geometry.attributes.normal.needsUpdate=true; console.assert(count*3===normals.length,'護岸的法線數量不對');
  }
  return (x,z)=>{const p=at(x,z); return p?p.y:null};
};
