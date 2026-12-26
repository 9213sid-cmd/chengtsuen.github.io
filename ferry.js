// 渡船：每條航線一艘，繞著圈開，船頭永遠朝前。gates[0] 是本島的碼頭、gates[1] 是離島的；走到碼頭盡頭就上船（roam.js 的 aboard）
// P：航線 [x,z]，第一點是本島的泊位；berth：離島的泊位。gate：x,z 是上船的地方、land 是下船站的地方、y 是碼頭面的高度
window.FERRY=({THREE,life,ship,SEA,sea})=>(P,gates,berth,color)=>{
  const V=THREE.Vector3, TOP=14, SEAT=new V(2.55,.62,0), loop=new THREE.CatmullRomCurve3(P.map(([x,z])=>new V(x,0,z)),true,'centripetal'); loop.arcLengthDivisions=600;
  const S=loop.getLength(), stop=(()=>{let best=0, m=1e9; for(let i=0;i<=1200;i++){const p=loop.getPointAt(i/1200), d=Math.hypot(p.x-berth[0],p.z-berth[1]); if(d<m){m=d; best=i/1200}} return best*S})(), boat=ship(color); boat.material=life.dress(boat.material,life.tile(boat,new THREE.Box3(new V(-6,-1,-6),new V(6,8,6)))); boat.rotation.order='YXZ'; sea.add(boat);
  const wake=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:'#ffffff',vertexColors:true,transparent:true,depthWrite:false,opacity:0})); {const p=[], c=[]; for(const q of [-1,1]) for(let i=0;i<8;i++){const x=i=>2.6-i*1.9, f=[0,1].map(d=>[x(i+d),q*(.9+(i+d)*.42),.5*(1-(i+d)/8)]), w=[0,1].map(d=>.12+(i+d)*.1); for(const [d,e] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){p.push(f[d][0],0,f[d][1]+(e?q*w[d]:0)); c.push(1,1,1,e?0:f[d][2])}} wake.geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); wake.geometry.setAttribute('color',new THREE.Float32BufferAttribute(c,4))} wake.renderOrder=-450; sea.add(wake);
  let clock=0, s=0, v=0, goal=0; const far=(g,x,z)=>Math.hypot(x-g.x,z-g.z);
  function pose(){const u=(s/S)%1, p=loop.getPointAt(u), d=loop.getTangentAt(u); F.yaw=Math.atan2(-d.z,d.x); boat.position.set(p.x,SEA+Math.sin(clock*1.1)*.07,p.z); boat.rotation.set(Math.sin(clock*.9)*.03,F.yaw,v/TOP*.045+Math.sin(clock*.7)*.014); boat.updateMatrix(); wake.position.set(p.x,SEA+.03,p.z); wake.rotation.y=F.yaw; wake.material.opacity=v/TOP*.85}
  const F={gates,boat,side:0,busy:false,yaw:0,moor(i){F.side=i; F.busy=false; s=goal=i?stop:0; v=0; pose()},near:(x,z)=>+(far(gates[1],x,z)<far(gates[0],x,z)),go(){if(F.busy) return; F.busy=true; goal=F.side?S:stop},seat:p=>p.copy(SEAT).applyMatrix4(boat.matrix),
    step(calm,dt){clock+=calm; if(F.busy){const left=goal-s; v=Math.min(v+5*dt,TOP,Math.sqrt(2*3.2*Math.max(0,left))+.15); s+=v*dt; if(goal-s<.05){s=goal; v=0; F.busy=false; F.side^=1; if(!F.side) s=goal=0}} pose()}};
  pose(); return F;
};
