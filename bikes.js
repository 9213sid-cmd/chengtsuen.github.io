// 租借腳踏車裡會動的部分：每個租借點空的那一格停著能騎的車、騎車時轉動的輪子和踩踏板的腿、下車後立在路邊的車。租借點的位置在 coast.js 的 rents，上下車在 roam.js 的 cycle
window.BIKES=({THREE,env,scene,near,bare,rents})=>{
  const PI=Math.PI, {clamp}=THREE.MathUtils, A=env.actor.cycle(), SINK=-.035, HIP=[-.2,.98], CRANK=[-.05,.34], ARM=.17, LEG=.45, R=.33;   // SINK：原本的車輪離地 3 公分多
  const mesh=g=>{const o=new THREE.Mesh(g,near); o.frustumCulled=false; o.castShadow=o.receiveShadow=true; o.renderOrder=2; o.matrixAutoUpdate=false; o.visible=false; scene.add(o); return o};
  const frame=mesh(A.frame), fork=mesh(A.fork), wheels=[mesh(A.wheel),mesh(A.wheel)], crank=mesh(A.crank), rider=mesh(A.rider), hands=mesh(A.hands), legs=[1,-1].map(q=>({q,thigh:mesh(A.thigh),shin:mesh(A.shin)})), all=[frame,fork,...wheels,crank], man=[rider,...legs.flatMap(l=>[l.thigh,l.shin])];
  const spare=new THREE.InstancedMesh(A.whole,bare,rents.length+1); spare.frustumCulled=false; spare.castShadow=spare.receiveShadow=true; spare.visible=false; scene.add(spare);   // 最後一台是停在路邊的
  const B=new THREE.Matrix4(), M=new THREE.Matrix4(), N=new THREE.Matrix4(), E=new THREE.Euler(), none=new THREE.Matrix4().makeScale(0,0,0); let spin=0, turn=0, roll=0, pitch=0, lift=0, steer=0;
  const set=(o,x,y,z,ry,rz)=>{o.matrix.multiplyMatrices(B,M.makeRotationFromEuler(E.set(0,ry,rz)).setPosition(x,y,z)); o.matrixWorldNeedsUpdate=true};
  return {spare,rider:A.rider,whole:A.whole,
    park(taken,left){rents.forEach((s,i)=>spare.setMatrixAt(i,s===taken?none:M.makeRotationY(s.r+PI/2).setPosition(s.x,s.y+SINK,s.z))); spare.setMatrixAt(rents.length,left?M.makeRotationY(left.yaw).multiply(N.makeRotationX(.1)).setPosition(left.x,left.y+SINK,left.z):none); spare.instanceMatrix.needsUpdate=true},
    hide(){for(const o of [...all,...man,hands]) o.visible=false},
    // at：車子中心的位置和朝向；v 車速、w 轉得多快、push 有沒有在踩、ground 車底前後的地面高度、first 從面具裡看出去（不畫身體）
    ride(at,dt,{v,w,push,ground,first,clip}){
      const e=1-Math.exp(-dt*9), to=(a,b)=>a+(b-a)*e, f=ground?.(.52)??0, b=ground?.(-.52)??0; spin-=v*dt/R; if(push) turn-=v*dt*1.25; roll=to(roll,-clamp(Math.atan(w*v/9.8)*.8,-.45,.45)*(first?.15:1)); pitch=to(pitch,Math.atan2(f-b,1.04)); lift=to(lift,(f+b)/2); steer=to(steer,clamp(w*1.04/Math.max(1,Math.abs(v)),-.55,.55));
      B.copy(at).multiply(M.makeTranslation(0,lift+SINK,0)).multiply(M.makeRotationFromEuler(E.set(roll,0,pitch)));
      set(frame,0,0,0,0,0); const [X0,Y0]=first?[.78,.36]:[.4,0]; set(fork,X0,Y0,0,steer,0); set(hands,X0,Y0,0,steer,0); set(wheels[0],-.52,.38,0,0,spin); set(wheels[1],.4+.12*Math.cos(steer),.38,-.12*Math.sin(steer),steer,spin); set(crank,...CRANK,0,0,turn); set(rider,-.24,.1,0,0,0);
      for(const {q,thigh,shin} of legs){const X=CRANK[0]+q*ARM*Math.cos(turn)-.04, Y=CRANK[1]+q*ARM*Math.sin(turn)+.11, x=X-HIP[0], y=Y-HIP[1], d=Math.min(Math.hypot(x,y),LEG*1.999), a=Math.atan2(x,-y), k=Math.acos(d/2/LEG); set(thigh,...HIP,q*.1,0,a+k); set(shin,HIP[0]+Math.sin(a+k)*LEG,HIP[1]-Math.cos(a+k)*LEG,q*.13,0,a-k)}   // 髖和踏板固定，膝蓋往前彎
      for(const o of [...all,...man,hands]){o.material=clip?near:bare; o.visible=first?o===hands||all.includes(o)&&o!==wheels[1]:o!==hands}   // 第一人稱時龍頭往上往前挪一點，不然被下唇擋住
    }};
};
