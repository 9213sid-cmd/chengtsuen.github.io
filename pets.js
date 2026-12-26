// 狗、貓、老鼠的身體，真實大小（公尺，朝 +x，腳底在 y=0）。皮肉是沿著骨頭掃出來的管子，每一幀照關節重算：背會彎、腳踩得到地
window.PETS=THREE=>{
  const V=THREE.Vector3, PI=Math.PI, {clamp,lerp:mix,smoothstep:ease}=THREE.MathUtils, hex={}, C=c=>hex[c]??=new THREE.Color(c), v3=()=>new V();
  const curve=(P,x)=>{let i=1; while(i<P.length-1&&P[i][0]<x) i++; const [a,b]=[P[i-1],P[i]]; return mix(a[1],b[1],clamp((x-a[0])/(b[0]-a[0]),0,1))};

  class Flesh{
    constructor(){Object.assign(this,{p:[],c:[],i:[],parts:{}})}
    dot(c){this.p.push(0,0,0); this.c.push(C(c).r,C(c).g,C(c).b)}
    tube(id,n,m,tone){const at=this.p.length/3, q=(r,a)=>at+r*m+a%m; for(let r=0;r<n;r++) for(let a=0;a<m;a++) this.dot(tone(r/(n-1),Math.cos(a/m*2*PI),r)); this.dot(tone(0,0,0)); this.dot(tone(1,0,n-1));
      for(let a=0;a<m;a++){for(let r=0;r<n-1;r++) this.i.push(q(r,a),q(r+1,a),q(r+1,a+1),q(r,a),q(r+1,a+1),q(r,a+1)); this.i.push(at+n*m,q(0,a),q(0,a+1),at+n*m+1,q(n-1,a+1),q(n-1,a))} this.parts[id]={at,n,m}}
    solid(id,geo,tone){const a=geo.attributes.position, at=this.p.length/3, L=[]; for(let i=0;i<a.count;i++){L.push(a.getX(i),a.getY(i),a.getZ(i)); this.dot(typeof tone==='string'?tone:tone(a.getX(i),a.getY(i),a.getZ(i)))} for(let i=0;i<(geo.index?.count??a.count);i++) this.i.push(at+(geo.index?geo.index.getX(i):i)); this.parts[id]={at,L}}
    build(){const g=this.geo=new THREE.BufferGeometry(); g.setAttribute('position',this.a=new THREE.BufferAttribute(new Float32Array(this.p),3)); g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(this.c),3)); g.setAttribute('glow',new THREE.BufferAttribute(new Uint8Array(this.p.length/3*4),4,true)); g.setIndex(this.i); this.a.setUsage(THREE.DynamicDrawUsage); return g}
    // P：骨頭上的點；R：[上（腿是前）, 下（後）, 側] 的半徑；side：身體的右側
    sweep(id,P,R,side){
      const {at,n,m}=this.parts[id], A=this.a.array, k=P.length-1; let o=at*3;
      for(let r=0;r<n;r++){const u=r/(n-1)*k, i=Math.min(k-1,Math.floor(u)), t=u-i, a=P[i-1]??c0.copy(P[i]).multiplyScalar(2).sub(P[i+1]), b=P[i], c=P[i+1], d=P[i+2]??c1.copy(c).multiplyScalar(2).sub(b), f=t*t*(3-2*t);
        for(const q of 'xyz'){const p1=(c[q]-a[q])/2, p2=(d[q]-b[q])/2, e=b[q]-c[q]; mid[q]=((2*e+p1+p2)*t-3*e-2*p1-p2)*t*t+p1*t+b[q]; dir[q]=(3*(2*e+p1+p2)*t+2*(-3*e-2*p1-p2))*t+p1}
        dir.normalize(); nor.crossVectors(side,dir).normalize(); sid.crossVectors(dir,nor); const up=mix(R[i][0],R[i+1][0],f), dn=mix(R[i][1],R[i+1][1],f), wd=mix(R[i][2],R[i+1][2],f);
        for(let q=0;q<m;q++){const w=q/m*2*PI, x=Math.cos(w)*(Math.cos(w)>0?up:dn), z=Math.sin(w)*wd; A[o++]=mid.x+nor.x*x+sid.x*z; A[o++]=mid.y+nor.y*x+sid.y*z; A[o++]=mid.z+nor.z*x+sid.z*z}
        if(!r||r===n-1){const e=(at+n*m+(r?1:0))*3, h=(r?.55:-.55)*(up+dn)/2; A[e]=mid.x+dir.x*h; A[e+1]=mid.y+dir.y*h; A[e+2]=mid.z+dir.z*h}}
    }
    put(id,M){const {at,L}=this.parts[id], A=this.a.array; for(let i=0,o=at*3;i<L.length;i+=3){mid.set(L[i],L[i+1],L[i+2]).applyMatrix4(M); A[o++]=mid.x; A[o++]=mid.y; A[o++]=mid.z}}
    done(){this.a.needsUpdate=true; this.geo.computeVertexNormals()}
  }
  const mid=v3(), dir=v3(), nor=v3(), sid=v3(), c0=v3(), c1=v3(), M=new THREE.Matrix4(), N=new THREE.Matrix4(), t1=v3(), t2=v3(), t3=v3();

  // body：[前後, 高, 跟著胸口多少（2＝脖子）, 半徑…]，從尾根到頭；leg：關節、兩截長度、腳掌長、站立時腳掌斜度、站的位置
  const RIG={
    dog:{body:[[-.285,.44,0,.026,.03,.028],[-.235,.428,0,.06,.072,.058],[-.15,.42,.1,.066,.074,.062],[-.04,.418,.45,.07,.078,.06],[.07,.41,.8,.08,.106,.07],[.17,.405,1,.09,.12,.076],[.245,.445,1.2,.08,.1,.067],[.29,.51,2,.064,.072,.056],[.325,.565,2,.054,.058,.049]],
      neck:[.24,.44], head:[.336,.587], tail:[-.29,.455,.3], fore:{j:[.185,.365,.062],l:[.16,.17],p:.075,a:.05,x:.2}, hind:{j:[-.2,.4,.058],l:[.172,.178],p:.128,a:.3,x:-.235}, paw:.05, leg:1, sit:[.135,.08],
      f:[[0,.9],[1.2,1.6],[4,2.5],[5.5,2.9],[10.5,3.7]], duty:[[0,.72],[1.2,.62],[2.5,.45],[4.2,.38],[5.5,.28],[10.5,.2]], trot:1.3, gallop:4.5, lift:.085, flex:.2, squeeze:.035, bob:.035, pitch:.09, off:[0,.1,.45,.55]},
    cat:{body:[[-.185,.203,0,.017,.02,.018],[-.155,.202,0,.042,.05,.04],[-.1,.198,.1,.047,.06,.045],[-.02,.194,.5,.046,.064,.045],[.05,.19,.85,.045,.064,.043],[.11,.198,1.05,.045,.054,.039],[.148,.22,2,.038,.042,.035],[.168,.24,2,.034,.036,.032]],
      neck:[.12,.2], head:[.186,.262], tail:[-.188,.21,.27], fore:{j:[.104,.165,.032],l:[.078,.08],p:.034,a:.05,x:.11}, hind:{j:[-.13,.19,.035],l:[.094,.1],p:.068,a:.35,x:-.138}, paw:.026, leg:.5, sit:[.062,.05],
      f:[[0,1],[.8,1.6],[2.5,2.8],[4.5,3.4],[8,4.2]], duty:[[0,.74],[.8,.66],[2,.48],[3.2,.36],[4.5,.27],[8,.2]], trot:1.2, gallop:3, lift:.045, flex:.42, squeeze:.034, bob:.024, pitch:.1, off:[0,.05,.46,.53]},
    mouse:{body:[[-.043,.013,0,.004,.004,.005],[-.033,.0175,0,.0125,.0115,.0125],[-.016,.0205,.2,.016,.015,.0145],[.002,.0195,.6,.0145,.014,.0135],[.016,.018,1,.0112,.0108,.0108],[.026,.0188,2,.009,.009,.0092]],
      neck:[.016,.018], head:[.03,.0202], tail:[-.044,.0125,.088], fore:{j:[.015,.0135,.0075],l:[.0088,.0088],p:.0034,a:.1,x:.02}, hind:{j:[-.02,.0165,.0105],l:[.014,.016],p:.013,a:1.05,x:-.011}, paw:.006, leg:.065, sit:[.016,.0],
      f:[[0,2.4],[.5,3.1],[1.8,3.6],[3.2,4.3]], duty:[[0,.5],[.4,.34],[3.2,.26]], trot:.05, gallop:.1, lift:.012, flex:.5, squeeze:.005, bob:0, pitch:.42, off:[.92,.92,.7,.72]}};
  const DARK='#332e2b', TONE={
    dog:{body:(u,s)=>s<-.55&&u>.25?'#4a413a':DARK, leg:u=>u>.86?'#463d36':DARK, tail:()=>DARK, head:(u,s)=>u>.9?'#1d1a18':u>.55&&s<.1?'#4a413a':DARK, ear:'#2a2523', eye:'#c98f3c', nose:'#171412'},
    cat:{body:(u,s,r)=>s<-.6?'#f2e2c8':s>-.35&&r%4<2?'#b9682c':'#d98d45', leg:(u,s,r)=>u>.8?'#f4e8d4':u<.62&&r%4<2?'#bd6d30':'#d98d45', tail:(u,s,r)=>u>.9?'#b9682c':r%4<2?'#b9682c':'#d98d45', head:(u,s,r)=>u>.72?'#f4e8d4':s<-.4?'#f2e2c8':s>.55&&r%2?'#b9682c':'#d98d45', ear:'#cf8240', eye:'#a9b84a', nose:'#d98f86'},
    mouse:{body:(u,s)=>s<-.5?'#ece3d8':'#b3a698', leg:u=>u>.6?'#e6aea0':'#b3a698', tail:()=>'#d9a598', head:(u,s)=>u>.9?'#d9a89c':s<-.4?'#ece3d8':'#b3a698', ear:'#dba99c', eye:'#0f0d0c', nose:'#e39a90'}};
  // 頭：沿著後腦到鼻尖的剖面 [前後, 高, 上, 下, 側]，和耳、眼、鼻的位置
  const HEAD={
    dog:{u:[[-.045,-.012,.03,.035,.032],[-.01,.006,.05,.05,.05],[.035,.006,.044,.042,.044],[.07,-.008,.027,.026,.027],[.115,-.016,.021,.019,.021],[.145,-.018,.016,.014,.016]], ear:[-.012,.036,.034,.08,.036,.25], eye:[.047,.024,.033,.0085], nose:[.156,-.009,.0125]},
    cat:{u:[[-.034,-.004,.024,.028,.026],[-.004,.005,.038,.036,.042],[.026,.002,.033,.032,.038],[.046,-.008,.019,.019,.024],[.057,-.012,.012,.012,.014]], ear:[-.002,.028,.025,.044,.024,.3], eye:[.042,.01,.02,.0085], nose:[.064,-.007,.005]},
    mouse:{u:[[-.008,-.001,.0075,.0075,.008],[.001,.0008,.0088,.008,.0085],[.009,-.0005,.0066,.006,.0066],[.0165,-.0026,.0034,.0032,.0036],[.0205,-.0034,.0016,.0016,.0018]], ear:[-.0015,.0052,.0066,.0135,.0062,.5], eye:[.0092,.0034,.0055,.00185], nose:[.0222,-.0033,.0015]}};

  function make(kind,cape){
    const D=RIG[kind], T=TONE[kind], K=HEAD[kind], F=new Flesh(), small=kind==='mouse', legs=['lh','rh','lf','rf'], s=D.leg;
    F.tube('body',kind==='cat'?34:20,14,T.body); F.tube('head',12,12,T.head); F.tube('tail',kind==='cat'?26:12,7,T.tail); for(const l of legs) F.tube(l,kind==='cat'?19:15,8,T.leg);
    const ball=new THREE.SphereGeometry(1,8,6); {const [,,,h,w]=K.ear, e=small?new THREE.SphereGeometry(1,10,7).scale(w*.28,h*.52,w).translate(0,h*.5,0):new THREE.ConeGeometry(w,h,5).scale(.5,1,1).translate(0,h*.42,0); for(const q of ['el','er']) F.solid(q,e,T.ear)} for(const q of ['yl','yr']) F.solid(q,ball,T.eye); if(kind!=='mouse') for(const q of ['pl','pr']) F.solid(q,ball,'#14110f'); F.solid('nose',ball,T.nose);
    if(kind==='dog'){F.solid('collar',new THREE.TorusGeometry(1,.17,5,14).rotateY(PI/2),'#c4242a'); F.tube('jaw',5,7,()=>'#332c28'); F.tube('tongue',5,6,()=>'#d9757a')}
    if(kind==='cat'||small) F.solid('hair',new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,1].flatMap(q=>[-.35,0,.3].flatMap(a=>{const [x,y]=K.nose, l=small?.02:.045, w=small?.00018:.0004, e=[x-l*.35,y+l*a,q*l]; return [x-.006*(small?.4:1),y-.001,q*(small?.0022:.006), ...e, e[0],e[1]+w*2,e[2]]})),3)),'#f3eee4');
    if(cape) F.tube('cape',8,9,(u,q)=>q<-.2?'#3f5839':'#4e6b47');
    F.build();
    const R={hind:[[.04,.04,.024],[.056,.062,.038],[.036,.038,.026],[.018,.021,.015],[.014,.015,.013],[.015,.013,.019],[.009,.009,.013]], fore:[[.03,.035,.022],[.038,.044,.03],[.025,.028,.021],[.015,.017,.0145],[.014,.013,.014],[.015,.012,.019],[.009,.009,.013]]}, fat=small?.115:kind==='cat'?.5:1, RL=Object.fromEntries(['hind','fore'].map(q=>[q,R[q].map((r,i)=>r.map(v=>v*fat*(small&&i>2?.55:1)))]));
    const S={ph:0,v:0,w:0,air:0,rise:0,sit:0,dip:0,dv:0,look:0,lookTo:0,next:2,idle:0,wag:0,up:0,t:Math.random()*9,sway:0,swayV:0}, body=D.body.map(v3), hipR=[D.hind.j[0],D.hind.j[1]], cheR=[D.fore.j[0],D.fore.j[1]], xm=(hipR[0]+cheR[0])/2, ym=(hipR[1]+cheR[1])/2;
    const hip=v3(), che=v3(), side=new V(0,0,1); let ha=0, ca=0, bend=0, lean=0, na=0;
    const turn=(p,w)=>{const a=bend*(w-.5), x=p.x-xm, z=p.z; p.set(xm+x*Math.cos(a)+z*Math.sin(a),p.y,-x*Math.sin(a)+z*Math.cos(a)-p.y*lean); return p};
    const flesh=(o,x,y,z,w)=>{const u=x-hipR[0], v=y-hipR[1], a=x-cheR[0], b=y-cheR[1], k=Math.min(w,1), ch=Math.cos(ha), sh=Math.sin(ha), cc=Math.cos(ca), sc=Math.sin(ca); return o.set(mix(hip.x+u*ch-v*sh,che.x+a*cc-b*sc,k),mix(hip.y+u*sh+v*ch,che.y+a*sc+b*cc,k),z)};   // 骨盆和胸口各自轉，中間照比例混
    const nape=v3(), P5=Array.from({length:7},v3), TL=Array.from({length:8},v3), HB=Array.from({length:6},v3), toe=v3(), ank=v3(), knee=v3(), jnt=v3(), f3=v3();

    // o：v 前進速度、w 轉向速度、vy 垂直速度、air 在空中、ground(前後,左右) 腳下比身體高多少、ride 騎在馬上
    function step(dt,o){
      const still=1-Math.exp(-dt*12); S.t+=dt; S.v+=(o.v-S.v)*still; S.w+=(o.w-S.w)*(1-Math.exp(-dt*9)); const go=Math.abs(S.v)+Math.abs(S.w)*.22*s, on=ease(go,.02,.16*s+.08);
      if(S.air>.5&&!o.air) S.dv-=Math.min(3.2,Math.abs(S.fall??0))*s*.62; S.fall=o.vy; S.air+=((o.air?1:0)-S.air)*(1-Math.exp(-dt*(o.air?16:20))); S.rise+=(clamp((o.vy??0)/(small?1.6:3),-1,1)-S.rise)*(1-Math.exp(-dt*14));
      S.dv+=(-S.dip*240-S.dv*22)*dt; S.dip=clamp(S.dip+S.dv*dt,-.5*D.hind.j[1],.1*s);                       // 落地時身體往下沉再彈回來
      S.idle=go<.05*s+.02&&!o.air?S.idle+dt:0; const sitting=o.ride?1:S.idle>(small?.7:kind==='cat'?2.6:4.5)?1:0; S.sit+=(sitting-S.sit)*(1-Math.exp(-dt*(sitting?5:14)));
      const f=curve(D.f,go), G=ease(go,D.gallop*.88,D.gallop*1.12), Tr=ease(go,D.trot*.85,D.trot*1.2), duty=curve(D.duty,go), ph=S.ph=((S.ph+dt*f*on*(S.v<-.02?-1:1))%1+1)%1, tau=2*PI, live=1-S.air, sit=S.sit;
      const off=[0,mix(.5,D.off[1]-D.off[0],G),mix(mix(.25,.5,Tr),D.off[2]-D.off[0],G),mix(mix(.75,1,Tr),D.off[3]-D.off[0],G)];
      // 老鼠是彈跳：後腳一起蹬、騰空、前腳先落地。其他是走、小跑、奔跑
      let y=0, pitch, flex; if(small){const q=(ph-.24)/.5, h=Math.min(.062,.02+go*.024)*on*live; S.up=h&&q>0&&q<1?4*h*q*(1-q):0; y=S.up; pitch=D.pitch*on*live*(q>0&&q<1?(1-2*q)*.9:0); flex=on*live*(q>0&&q<1?1-3.1*q*(1-q)*2:.95)+(1-on)*.12}
      else{y=live*on*mix(.008*s*Math.cos(tau*2*(ph-.1)),D.bob*Math.cos(tau*(ph-.38)),G); pitch=live*G*D.pitch*Math.sin(tau*(ph-.06)); flex=-live*G*Math.cos(tau*(ph-.4))+live*(1-G)*on*.06*Math.sin(tau*ph)}
      pitch+=S.air*S.rise*.42; flex+=S.air*(S.rise>0?-.8*S.rise:.35); y+=S.dip; flex+=clamp(-S.dip/s*3,0,1)*.5; const kf=D.flex, sq=flex*D.squeeze;
      bend=clamp(S.w*(small?.1:.13)*(1-sit*.7),-.7,.7); lean=clamp(S.w*S.v/9.8*(small?.4:.6),-.38,.38)*(1-S.air*.6);
      const c=Math.cos(pitch), d=Math.sin(pitch), hx=hipR[0]-xm, hy=hipR[1]-ym, cx=cheR[0]-xm, cy=cheR[1]-ym, breath=Math.sin(S.t*(small?19:kind==='dog'?9:3.4))*.0035*s;
      hip.set(xm+hx*c-hy*d+sq,ym+hx*d+hy*c+y,0); che.set(xm+cx*c-cy*d-sq,ym+cx*d+cy*c+y,0); ha=pitch+flex*kf; ca=pitch-flex*kf;
      if(sit>.001){const [h,dx]=D.sit, slope=small?1.05:Math.atan2(cheR[1]-h,cheR[0]-hipR[0]-dx-.05*s); hip.x=mix(hip.x,hipR[0]+dx,sit); hip.y=mix(hip.y,h,sit); if(small){che.x=mix(che.x,hip.x+.019,sit); che.y=mix(che.y,hip.y+.03,sit)} else{che.x=mix(che.x,cheR[0]-.045*s,sit); che.y=mix(che.y,cheR[1]+.012*s,sit)} ha=mix(ha,slope*(small?.95:1.05),sit); ca=mix(ca,slope*(small?1.05:.62),sit)}
      che.y+=breath*(1-on);
      // 頭：身體起伏時盯著前方；停下來會四處看，轉彎時先往裡看
      if((S.next-=dt)<0){S.next=small?.5+Math.random()*1.2:1.4+Math.random()*2.6; S.lookTo=S.idle>.6?(Math.random()-.5)*(small?1.5:1.9):0} S.look+=((S.idle?S.lookTo:0)-S.look)*(1-Math.exp(-dt*(small?14:6)));
      const nod=(1-G)*on*live*.05*Math.sin(tau*2*ph+1), reach=ease(go,D.gallop*.7,D.gallop*1.3)*(small?0:1), sniff=small?S.idle?Math.sin(S.t*31)*.05*ease(Math.sin(S.t*1.7),-.2,.5):0:0; na=(small?-.2*sit:-ca*.55-reach*.34+nod-sit*(kind==='cat'?.1:.02)-(kind==='cat'&&go>.06&&go<1?.32*on:0)); const hp=(small?-.12+sit*.1+sniff-S.up*3:-.1-reach*.02+nod*.6+S.air*S.rise*.15), yaw=bend*.75+S.look;
      D.body.forEach(([x,yy,w],i)=>{flesh(body[i],x,yy,0,w); if(w>=2) crane(body[i],.75)}); flesh(nape,...D.head,0,2); crane(nape,1); body.forEach((p,i)=>turn(p,Math.min(D.body[i][2],1.35))); turn(nape,1.35);
      function crane(p,k){flesh(f3,...D.neck,0,1); const x=p.x-f3.x, z=p.y-f3.y, a=na, n=yaw*.45*k; const X=x*Math.cos(a)-z*Math.sin(a), Y=x*Math.sin(a)+z*Math.cos(a); p.set(f3.x+X*Math.cos(n),f3.y+Y,-X*Math.sin(n))}
      F.sweep('body',body,D.body.map(r=>[r[3],r[4],r[5]]),side);
      t1.set(Math.cos(hp)*Math.cos(yaw),Math.sin(hp),-Math.cos(hp)*Math.sin(yaw)); t2.set(Math.sin(yaw),0,Math.cos(yaw)); t3.crossVectors(t2,t1); M.makeBasis(t1,t3,t2).setPosition(nape); K.u.forEach(([x,yy],i)=>HB[i].set(x,yy,0).applyMatrix4(M)); F.sweep('head',HB.slice(0,K.u.length),K.u.map(r=>r.slice(2)),t2);
      const flat=small?0:G*.5+S.air*.4; for(const [q,e] of [[-1,'l'],[1,'r']]){const [ex,ey,ez,,,tilt]=K.ear, [ix,iy,iz,ir]=K.eye; N.makeRotationX(q*tilt).premultiply(new THREE.Matrix4().makeRotationZ(flat+(S.idle&&Math.sin(S.t*1.3+q)>.96?.35*Math.sin(S.t*40):0))).setPosition(ex,ey,q*ez).premultiply(M); F.put('e'+e,N);
        N.makeScale(ir*.8,ir,ir*.7).setPosition(ix,iy,q*iz).premultiply(M); F.put('y'+e,N); if(!small){N.makeScale(ir*.4,ir*(kind==='cat'?.85:.62),ir*(kind==='cat'?.3:.55)).setPosition(ix+ir*.52,iy,q*(iz+ir*.32)).premultiply(M); F.put('p'+e,N)}}
      N.makeScale(K.nose[2],K.nose[2]*.75,K.nose[2]*1.1).setPosition(K.nose[0],K.nose[1],0).premultiply(M); F.put('nose',N); if(kind!=='dog') F.put('hair',M);
      if(kind==='dog'){const open=.12+.26*ease(go+S.sit*3,.5,5)+.05*Math.sin(S.t*13); [[.03,-.03],[.07,-.036],[.12,-.036]].forEach(([x,yy],i)=>HB[i].set(x,yy-open*x*.62,0).applyMatrix4(M)); F.sweep('jaw',HB.slice(0,3),[[.012,.014,.026],[.008,.01,.018],[.006,.007,.012]],t2); [[.05,-.03],[.1,-.03],[.135,-.034-open*.12]].forEach(([x,yy],i)=>HB[i].set(x,yy-open*x*.3,0).applyMatrix4(M)); F.sweep('tongue',HB.slice(0,3),[[.004,.004,.012],[.004,.004,.012],[.003,.003,.009]],t2);
        const a=body[body.length-2], b=body[body.length-3]; t1.subVectors(a,b).normalize(); t3.crossVectors(side,t1).normalize(); t2.crossVectors(t1,t3); N.makeBasis(t1,t3,t2).scale(t2.set(.06,.075,.064)).setPosition(mid.lerpVectors(b,a,.75)); F.put('collar',N)}
      // 尾巴：狗會搖，貓拿來平衡，老鼠拖在後面
      S.swayV+=((-S.w*.32-S.sway)*60-S.swayV*9)*dt; S.sway+=S.swayV*dt; const [tx,ty,tl]=D.tail, n=TL.length, seg=tl/(n-1), idle=1-on, wag=kind==='dog'?(.5*idle+.16*(1-G)*on)*Math.sin(S.t*(idle>.5?17:11)):kind==='cat'?(.16*idle+.1)*Math.sin(S.t*1.9):.1*Math.sin(S.t*2.3);
      flesh(TL[0],tx,ty,0,0); let a=kind==='dog'?mix(mix(1.05,.55,Tr*on),-.05,G)+ha*.4:kind==='cat'?mix(mix(.35,1.25,on*(1-Tr)),-.1,Math.max(G,Tr*.5)*on)+ha*.3:.06+S.up*7, b=PI+wag*.4+S.sway*.4; if(sit>.01) a=mix(a,kind==='dog'?.25:-.25,sit); a-=S.air*S.rise*(kind==='mouse'?.8:.5);
      for(let i=1;i<n;i++){const u=i/(n-1); TL[i].set(TL[i-1].x+Math.cos(a)*Math.cos(b)*seg,TL[i-1].y+Math.sin(a)*seg,TL[i-1].z-Math.cos(a)*Math.sin(b)*seg); a+=kind==='dog'?mix(.26,.05,G)*(1-sit*.5):kind==='cat'?mix(mix(.1,-.22,on*(1-Tr)),.1*Math.sin(S.t*5+i),G)*(1-sit)+.09*sit:-.02+.05*Math.sin(S.t*3-i*.8)*idle; b+=wag*(kind==='dog'?.12:.22*u)+S.sway*.16+(kind==='cat'?G*.12*Math.sin(tau*ph-i*.6)+sit*.42:small?.09*Math.sin(S.t*(on?9:2.2)-i*.9):0); const r=(small?.0015:.009*s)+.002*s; if(!o.air&&!o.ride&&TL[i].y<r) TL[i].y=mix(TL[i].y,r,.9)}
      TL.forEach(p=>turn(p,0)); const tr=small?[.0023,.0006]:kind==='cat'?[.0125,.0085]:[.024,.007]; F.sweep('tail',TL,TL.map((_,i)=>{const r=mix(...tr,(i/(n-1))**(kind==='cat'?2:.8)); return [r,r,r]}),side);
      // 腳：著地時跟著地面往後退，離地時往前擺；兩段骨頭用餘弦定理接起來
      legs.forEach((l,i)=>{const back=i<2, L=back?D.hind:D.fore, q=i%2?1:-1, z0=q*L.j[2]*(1+sit*(back?.35:0)), p=((ph-off[i]-(small?D.off[0]:0)+2)%1), stand=duty*(small&&!back?.8:1), x0=L.x, T=stand/f; let lx, lz, up=0, tip=0, k;
        const vx=S.v+S.w*z0, vz=-S.w*x0; if(p<stand){k=.5-p/stand; tip=ease(p/stand,.62,1)*.7*on} else{const e=(p-stand)/(1-stand); k=-.5+ease(e,0,1); up=Math.sin(PI*Math.min(1,e*1.08))**1.2*D.lift*mix(.55,1.15,Math.max(Tr*.6,G))*on; tip=(1-ease(e,.1,.85))*1.15*on}
        const max=(L.l[0]+L.l[1])*.78; lx=x0+clamp(vx*T*k,-max,max)*on; lz=z0+clamp(vz*T*k,-max*.5,max*.5)*on; let ly=(o.ground&&!o.ride?clamp(o.ground(lx,lz),-.16*s,.16*s):0)+up; if(small) ly+=S.up*(back?ease(ph,.24,.4)*(1-ease(ph,.62,.74)):1)*1;
        flesh(jnt,L.j[0],L.j[1],0,back?0:1); jnt.z=q*L.j[2]; turn(jnt,back?0:1); lz-=0;
        if(S.air>.01){const r=S.rise, A=S.air, len=L.l[0]+L.l[1]; const ax=back?mix(jnt.x+.12*s,jnt.x-len*.72,(r+1)/2):mix(jnt.x+len*.42,jnt.x+len*.6,(r+1)/2), ay=back?mix(jnt.y-len*.92,jnt.y-len*.86,(r+1)/2):mix(jnt.y-len*1.05,jnt.y-len*.42,(r+1)/2); lx=mix(lx,ax,A); ly=mix(ly,ay,A); tip=mix(tip,back?.6+r*.5:.35+r*.4,A)}
        if(sit>.01){if(back){lx=mix(lx,hipR[0]+D.sit[1]+(small?.012:.115*s),sit); ly=mix(ly,0,sit); tip*=1-sit} else if(small){const g=Math.sin(S.t*22)*.0016*(Math.sin(S.t*.9)>.2?1:.1); flesh(f3,.026,.007,0,1); lx=mix(lx,f3.x+.006+g,sit); ly=mix(ly,f3.y-.002+g,sit); lz=mix(lz,q*.0035,sit); tip=mix(tip,.8,sit)} else lx=mix(lx,x0-.03*s,sit)}
        if(o.ride) ly=mix(ly,back?.02*s:.0,sit);
        const r=(small?.0012:.012*s), ang=mix(L.a,back&&!small?1.32:L.a,sit)-tip; toe.set(lx,ly+r,lz); ank.set(lx-Math.sin(ang)*L.p,ly+r+Math.cos(ang)*L.p,mix(lz,jnt.z,.15));
        const [u,w]=L.l; t1.subVectors(ank,jnt); let g=t1.length(); const full=(u+w)*.992; if(g>full){t1.multiplyScalar(full/g); const pull=t2.copy(jnt).add(t1).sub(ank); ank.add(pull); toe.add(pull); g=full} t1.divideScalar(g||1); g=Math.max(g,Math.abs(u-w)+1e-4); const e=(u*u-w*w+g*g)/(2*g), h=Math.sqrt(Math.max(0,u*u-e*e)); t2.set(back?1:-1,0,0).addScaledVector(t1,-(back?1:-1)*t1.x).normalize(); knee.copy(jnt).addScaledVector(t1,e).addScaledVector(t2,h);
        const [A,B,E,H,I,J,Q]=P5; B.copy(jnt); A.copy(jnt).addScaledVector(t2,-.2*u).setY(jnt.y+u*.28); E.copy(knee); H.copy(ank); J.copy(toe); I.lerpVectors(ank,toe,.62); Q.set(toe.x+Math.cos(tip*.8)*D.paw,toe.y-Math.sin(tip*.8)*D.paw*.6,toe.z); if(tip<.1) Q.y=Math.max(Q.y,ly+r*.8); F.sweep(l,P5,RL[back?'hind':'fore'],side)});
      if(cape){const a=body[body.length-1], w=o.v*.02; [[.01,.05],[-.1,.06],[-.22-w,-.02],[-.33-w*2.2,-.14+Math.min(.12,w*.8)+Math.sin(S.t*7)*.015]].forEach(([x,yy],i)=>HB[i].set(a.x+x*s*(small?1.4:1),a.y+yy*s*(small?1.4:1),a.z)); F.sweep('cape',HB.slice(0,4),[[.03,.05,.07],[.03,.03,.11],[.015,.015,.14],[.01,.01,.17]].map(r=>r.map(v=>v*s*1.15)),side)}
      F.done();
    }
    step(1/60,{v:0,w:0,vy:0,air:false});
    return {kind,geo:F.geo,step,S,tall:{dog:.7,cat:.34,mouse:.045}[kind]};
  }
  return {make};
};
