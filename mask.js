// 劍獅面具的裡面：從獅嘴往外看。竹骨、紅唇、上排牙和虎牙、橫在嘴前的劍（握柄在右手邊，由左而右是祈福）；進孤城時換成斗篷的帽兜
window.MASK=THREE=>{
  const V=THREE.Vector3, PI=Math.PI, scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(50,1,.05,20), hemi=new THREE.HemisphereLight('#ffffff','#a8917c',1), sun=new THREE.DirectionalLight('#fff3e2',1), rig=new THREE.Group(); sun.position.set(.5,1,1.1); scene.add(hemi,sun,rig);
  const mat=(c,o)=>new THREE.MeshStandardMaterial({color:c,roughness:.9,...o}), M={wall:mat('#2b201b',{side:THREE.DoubleSide}),cane:mat('#8a6a3c'),lip:mat('#b3262b',{roughness:.6}),gum:mat('#7d1a1f'),tooth:mat('#f0e6cb',{roughness:.5}),gold:mat('#d8a63f',{roughness:.45}),steel:mat('#cfd6d8',{roughness:.35}),wood:mat('#6d4630'),hood:mat('#46603f',{side:THREE.DoubleSide,flatShading:true}),seam:mat('#5c7a52')};
  let shape=0, open=0, up, low, sword, tassel, lion, hood; const lag={x:0,y:0,r:0,t:0,tv:0};
  const add=(g,geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); g.add(o); return o}, tube=(P,r,n=48)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P),n,r,8);
  function build(k){                                           // k：螢幕寬高比；直放時嘴巴跟著變窄
    shape=k; rig.clear(); const H=Math.tan(25*PI/180), Wd=H*k, tall=k<1, a=Wd*(tall?.86:.87), b=H*(tall?.66:.76), X=Wd+.5, Y=H+.5;
    const edge=(s,n=40)=>Array.from({length:n+1},(_,i)=>{const t=PI-i/n*PI, c=Math.cos(t), q=Math.sin(t); return new V(a*Math.sign(c)*Math.abs(c)**.34,s*(b*q**.42*(s>0?.9:.86)+(s>0?.1:.14)*b*(1-(Math.abs(c)**.68))),-1)});
    lion=new THREE.Group(); up=new THREE.Group(); low=new THREE.Group(); lion.add(up,low); rig.add(lion);
    for(const [g,s] of [[up,1],[low,-1]]){const P=edge(s), sh=new THREE.Shape(); sh.moveTo(-X,0); for(const p of P) sh.lineTo(p.x,p.y); sh.lineTo(X,0); sh.lineTo(X,s*(Y+b)); sh.lineTo(-X,s*(Y+b)); add(g,new THREE.ShapeGeometry(sh),M.wall,0,0,-1);
      add(g,tube(P.map(p=>p.clone().multiplyScalar(1.012).setZ(-.985)),.026),M.lip); add(g,tube(P.map(p=>new V(p.x*1.06,p.y*1.075,-.99)),.02),M.gum);
      for(let i=-6;i<=6;i++){const x=i*.17; add(g,tube([new V(x,s*(Math.abs(x)<a*.98?b*1.02:0),-.975),new V(x*.98,s*(Y*.8),-.93),new V(x*.9,s*(Y+b),-.8)],.0055,10),M.cane)} for(let j=0;j<6;j++){const y=s*(b*.12+j*.17); if(Math.abs(y)<b*.96) for(const q of [-1,1]) add(g,tube([new V(q*(a+.05),y,-.97),new V(q*X,y*.96,-.85)],.0055,8),M.cane); else add(g,tube([new V(-X,y*.97,-.86),new V(0,y,-.955),new V(X,y*.97,-.86)],.0055,24),M.cane)}}
    // 牙：貼著上唇排一排，左右各一顆虎牙；下排只露兩顆
    const T=edge(1,240), w=tall?.034:.052, n=Math.round(a*1.62/(w*1.14)), at=x=>T.reduce((p,q)=>Math.abs(q.x-x)<Math.abs(p.x-x)?q:p), round=new THREE.CapsuleGeometry(.5,.5,3,8).scale(1,.62,.55);
    for(let i=0;i<n;i++){const x=(i-(n-1)/2)*w*1.14, fang=Math.abs(Math.abs(i-(n-1)/2)-((n-1)/2-1))<.1, p=at(x); if(fang) add(up,new THREE.ConeGeometry(w*.62,w*2.7,10),M.tooth,x,p.y-w*1.15,-1.005).rotation.x=PI; else{const o=add(up,round,M.tooth,x,p.y-w*.42,-1.005); o.scale.set(w,w*1.02,w)}}
    for(const q of [-1,1]) add(low,new THREE.ConeGeometry(w*.5,w*1.9,10),M.tooth,q*a*.6,-b*.86,-1.005);
    // 劍
    sword=new THREE.Group(); sword.position.set(0,-b*.8,-1.06); sword.rotation.z=.012; rig.add(sword); const h=tall?.022:.03, L=a*1.02, blade=new THREE.BufferGeometry(), q=[[-L,0,0],[-L+.12,h,0],[-L+.12,0,.012],[-L+.12,-h,0],[L*.8,h,0],[L*.8,0,.012],[L*.8,-h,0]], f=[[0,2,1],[0,3,2],[1,2,5],[1,5,4],[2,3,6],[2,6,5]]; blade.setAttribute('position',new THREE.Float32BufferAttribute(f.flatMap(t=>t.flatMap(i=>q[i])),3)); blade.computeVertexNormals(); add(sword,blade,M.steel);
    add(sword,new THREE.BoxGeometry(.026,h*4.6,.05),M.gold,L*.81); add(sword,new THREE.CylinderGeometry(h*.55,h*.62,.22,10).rotateZ(PI/2),M.wood,L*.81+.12); add(sword,new THREE.SphereGeometry(h*.85,10,8),M.gold,L*.81+.24);
    tassel=new THREE.Group(); tassel.position.set(L*.81+.02,-h*1.6,.02); sword.add(tassel); for(let i=0;i<7;i++) add(tassel,new THREE.CylinderGeometry(.0035,.0045,.17,5).translate(0,-.1,0),M.lip,(i-3)*.0065,0,(i%2)*.006); add(tassel,new THREE.SphereGeometry(.015,8,6),M.gold,0,-.016,0);
    // 帽兜：尖頂的布邊，兩側往下垂
    hood=new THREE.Group(); rig.add(hood); const E=Array.from({length:25},(_,i)=>{const t=i/24*2-1, x=Wd*.93*Math.sin(t*PI/2)*(1-.12*Math.max(0,Math.abs(t)-.75)); return new V(x,-H*1.25+(H*2.1)*Math.max(0,1-Math.abs(t)**2.6),-1)}), sh=[], push=(p,u)=>new V(p.x*u+Math.sin(p.y*23+u*9)*.012,(p.y+H*.2)*u-H*.2,-1+(u-1)*.55);
    for(let r=0;r<4;r++) for(let i=0;i<24;i++){const u=1+r*.2, v=u+.2, A=push(E[i],u), B=push(E[i+1],u), C=push(E[i+1],v), D=push(E[i],v); sh.push(A,B,C,A,C,D)} const cloth=new THREE.BufferGeometry().setFromPoints(sh); cloth.computeVertexNormals(); add(hood,cloth,M.hood); add(hood,tube(E.map(p=>p.clone().multiplyScalar(1.004)),.014,60),M.seam);
  }
  return {scene,cam,blink(){open=.15}, shut(){open=0}, step(dt,bob,k,night,calm){
    if(Math.abs(k-shape)>.01){build(k); cam.aspect=k; cam.updateProjectionMatrix()} open+=(1-open)*(1-Math.exp(-dt*(calm?60:5.5))); const e=1-Math.exp(-dt*11), b=Math.tan(25*PI/180);
    lag.x+=(-bob.x*.9+bob.w*.018-lag.x)*e; lag.y+=(-bob.y*.62-lag.y)*e; lag.r+=(bob.x*.7+bob.w*.012-lag.r)*e; lag.tv+=(-lag.t*46-lag.tv*3.2-(bob.x*2.2+bob.w*.05)*60*Math.min(1,bob.sp))*dt; lag.t+=lag.tv*dt;
    lion.visible=sword.visible=!bob.m; hood.visible=bob.m; rig.position.set(lag.x,lag.y,0); rig.rotation.z=lag.r; up.position.y=-b*(1-open); low.position.y=b*(1-open); sword.position.x=(1-open)*1.4; tassel.rotation.z=lag.t*.5; hood.scale.setScalar(1.25-.25*open);
    hemi.intensity=1.7-1.4*night; sun.intensity=1.5-1.3*night}};
};
