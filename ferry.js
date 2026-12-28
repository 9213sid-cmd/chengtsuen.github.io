// 渡船：三艘，每艘有自己在本島的碼頭（gates[0]），平常停在那裡，哪座離島都能去；船頭永遠朝前。在碼頭盡頭上船、選要去哪（roam.js 的 aboard）
// P：到自己那座離島（gates[1]）來回一圈的航線 [x,z]，第一點是本島的泊位；berth：離島的泊位。gate：x,z 是上船的地方、land 是下船站的地方、y 是碼頭面的高度、to 是目的地的名字
// 去別座島：各取一圈裡進出港的那幾點，中間接 ways（'p0>1' 是第 0 座棧橋到第 1 座離島、'0>1' 是離島到離島）。cut：一圈裡 出本島、進離島、出離島、進本島 各切在第幾點
window.FERRY=({THREE,life,ship,SEA,sea,ways})=>{
  const V=THREE.Vector3, TOP=14, SEAT=new V(2.55,.62,.32), all=[], legs=new Map();
  function leg(from,to){                                       // 一趟航線：多放起點前、終點後各一點，停靠時船頭的方向才和一整圈時一樣
    const [i,j]=[from,to].map(g=>all.findIndex(l=>l.gates.includes(g))), A=all[i], B=all[j], out=from===A.gates[0], back=to===B.gates[0], key=(out?'p':'')+i+'>'+(back?'p':'')+j; if(legs.has(key)) return legs.get(key);
    const own=i===j, Q=[...out?[A.P.at(-1),...A.P.slice(0,own?A.n:A.cut[0])]:A.P.slice(A.n-1,own?undefined:A.cut[2]),...own?[]:ways[key],...back?[...own?[]:B.P.slice(B.cut[3]),B.P[0],B.P[1]]:B.P.slice(own?B.n:B.cut[1],B.n+2)];
    const path=new THREE.CatmullRomCurve3(Q.map(([x,z])=>new V(x,0,z)),false,'centripetal'), N=30, D=path.arcLengthDivisions=(Q.length-1)*N, L=path.getLengths(), l={key,a:L[N],b:L[D-N],at(s){const u=Math.min(1,s/L[D]), d=path.getTangentAt(u); return {p:path.getPointAt(u),yaw:Math.atan2(-d.z,d.x)}}}; legs.set(key,l); return l;
  }
  return (P,gates,berth,color,cut)=>{
  const boat=ship(color); all.push({P,gates,cut,n:P.reduce((m,p,i)=>{const d=q=>Math.hypot(q[0]-berth[0],q[1]-berth[1]); return d(p)<d(P[m])?i:m},0)}); boat.material=life.dress(boat.material,life.tile(boat,new THREE.Box3(new V(-6,-1,-6),new V(6,8,6)))); boat.rotation.order='YXZ'; sea.add(boat);
  const wake=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#ffffff',vertexColors:true,transparent:true,depthWrite:false,opacity:0})); {const p=[], c=[]; for(const q of [-1,1]) for(let i=0;i<8;i++){const x=i=>2.6-i*1.9, f=[0,1].map(d=>[x(i+d),q*(.9+(i+d)*.42),.5*(1-(i+d)/8)]), w=[0,1].map(d=>.12+(i+d)*.1); for(const [d,e] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){p.push(f[d][0],0,f[d][1]+(e?q*w[d]:0)); c.push(1,1,1,e?0:f[d][2])}} wake.geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); wake.geometry.setAttribute('color',new THREE.Float32BufferAttribute(c,4))} wake.renderOrder=-450; sea.add(wake);
  let clock=0, s=0, v=0, way=null;
  function pose(){const {p,yaw}=way.at(s); F.yaw=yaw; boat.position.set(p.x,SEA+Math.sin(clock*1.1)*.07,p.z); boat.rotation.set(Math.sin(clock*.9)*.03,F.yaw,v/TOP*.045+Math.sin(clock*.7)*.014); boat.updateMatrix(); wake.position.set(p.x,SEA+.03,p.z); wake.rotation.y=F.yaw; wake.material.opacity=v/TOP*.85}
  const F={gates,boat,dock:gates[0],busy:false,yaw:0,moor(x,z){const [a,b,c,d]=gates[1].zone, i=+(x>a&&x<b&&z>c&&z<d); F.dock=gates[i]; F.busy=false; way=leg(gates[i],gates[1-i]); s=way.a; v=0; pose()},   // 人在自己那座離島就停在離島，不然都在本島等
    get trips(){return [gates[0],...all.map(l=>l.gates[1])].filter(g=>g!==F.dock)},go(to){if(F.busy||to===F.dock) return; F.busy=true; F.to=to; way=leg(F.dock,to); s=way.a},seat:p=>p.copy(SEAT).applyMatrix4(boat.matrix),
    step(calm,dt){clock+=calm; if(F.busy){const left=way.b-s; v=Math.min(v+5*dt,TOP,Math.sqrt(2*3.2*Math.max(0,left))+.15); s+=v*dt; if(way.b-s<.05){s=way.b; v=0; F.busy=false; F.dock=F.to}} pose()},leg};   // leg：tools/hull.js 檢查航線會不會撞到東西用
  way=leg(...gates); s=way.a; pose(); return F}
};
