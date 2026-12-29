// 街區的動態：行人、行車、飛鳥、時間、天氣、夜間燈光。座標單位是公尺
window.LIFE=(THREE,{W,ROAD,KERB,WORKS,LAYOUT,scene,env,sun,hemi,SUN,small})=>{
  const V=THREE.Vector3, M4=THREE.Matrix4, C=c=>new THREE.Color(c), clamp=THREE.MathUtils.clamp, mix=THREE.MathUtils.lerp, ease=THREE.MathUtils.smoothstep, PI=Math.PI;
  let seed=11; const rnd=()=>(seed=seed*16807%2147483647)/2147483647, R=(a,b)=>a+(b-a)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)];
  const U=Object.fromEntries(['Night','Late','Wet','Mist','Cloud','Time'].map(k=>['u'+k,{value:0}])); U.uMistC={value:C('#ccc')}; U.uSkyC={value:C('#ccc')}; U.uPop={value:[0,1,2].map(()=>new THREE.Vector4())}; U.uBell={value:new V()}; U.uRing2={value:new THREE.Vector4()}; Object.assign(U,{uHor:{value:new THREE.Vector4()},uGl:{value:new THREE.Vector4()},uGlW:{value:new V(1,0,1)},uGlC:{value:new V()},uTint:{value:new THREE.Vector4()}});   // 後五個給海面用：海平線、日月的倒影、黃昏的顏色

  // ---- 光場：每塊方塊的燈先算成一個立體網格（亮度＋方向），畫面上每個點查一次就好，燈再多也不會變慢 ----
  const vol=(d,n)=>{const t=new THREE.Data3DTexture(d,...n); t.format=THREE.RGBAFormat; t.minFilter=t.magFilter=THREE.LinearFilter; t.unpackAlignment=1; t.needsUpdate=true; if(d.length>4) t.onUpdate=()=>t.image.data=null; return t}, NONE=vol(new Uint8Array(4),[1,1,1]), PEAK=6;
  const tiles=[], tile=(obj,box)=>{const T={obj,box,lights:[],mats:new Map(),u:{uInv:{value:new M4()},uVol:{value:NONE},uDir:{value:NONE},uOrg:{value:new V()},uSize:{value:new V(1,1,1)}}}; tiles.push(T); return T};
  function bake(T){                                           // shortcut: 光不會被牆擋住，只靠距離、方向和面的朝向；要有真正的影子得先在 Blender 烘焙
    const L=T.lights, b=new THREE.Box3(), p=new V(); if(!L.length) return; for(const l of L){p.set(l[0],l[1],l[2]); b.expandByPoint(p.clone().subScalar(l[8])); b.expandByPoint(p.addScalar(l[8]))} b.intersect(T.box);
    const s=b.getSize(new V()), c=Math.max(small?.55:.4,Math.cbrt(s.x*s.y*s.z/(small?160000:420000))), n=s.toArray().map(v=>Math.ceil(v/c)+1), N=n[0]*n[1]*n[2], E=new Float32Array(N*6), o=b.min;
    for(const [lx,ly,lz,dx,dy,dz,kind,cos,rad,r,g,bl] of L){
      const a=[lx-o.x,ly-o.y,lz-o.z], lo=a.map(v=>Math.max(0,Math.ceil((v-rad)/c))), hi=a.map((v,i)=>Math.min(n[i]-1,Math.floor((v+rad)/c))), lum=(r+g+bl)/3;
      for(let k=lo[2];k<=hi[2];k++) for(let j=lo[1];j<=hi[1];j++) for(let i=lo[0];i<=hi[0];i++){
        const x=a[0]-i*c, y=a[1]-j*c, z=a[2]-k*c, q=x*x+y*y+z*z; if(q>rad*rad) continue; const d=Math.sqrt(q)+1e-4, w=-(x*dx+y*dy+z*dz)/d, f=1-q/rad/rad;
        const e=f*f/(q+c*c*.5+.08)*(kind===0?1:kind===3?ease(w,cos-.06,cos+.12):Math.max(0,kind===2?w*w*w:w)); if(!e) continue;
        const m=((k*n[1]+j)*n[0]+i)*6; E[m]+=r*e; E[m+1]+=g*e; E[m+2]+=bl*e; const h=lum*e/d; E[m+3]+=x*h; E[m+4]+=y*h; E[m+5]+=z*h;
      }
    }
    const A=new Uint8Array(N*4), D=new Uint8Array(N*4); for(let i=0;i<N;i++){const m=i*6, l=(E[m]+E[m+1]+E[m+2])/3, q=i*4; if(!l){D[q]=D[q+1]=D[q+2]=127; continue} for(let k=0;k<3;k++){A[i*4+k]=Math.sqrt(Math.min(1,E[m+k]/PEAK))*255; D[i*4+k]=(clamp(E[m+3+k]/l,-1,1)*.5+.5)*255}}
    T.u.uVol.value=vol(A,n); T.u.uDir.value=vol(D,n); T.u.uOrg.value.copy(o).subScalar(c/2); T.u.uSize.value.set(...n).multiplyScalar(c);
  }

  // ---- 材質：在 three.js 的標準材質上加燈光、開燈的窗、濕地面、雲影和霧 ----
  const HEAD=`uniform float uNight,uLate,uWet,uMist,uCloud,uTime; uniform vec3 uMistC,uSkyC,uOrg,uSize; uniform mat4 uInv; uniform vec2 uGate; uniform sampler3D uVol,uDir; varying vec4 vGlow; varying vec3 vL,vW;${env.FIRE.length?' uniform vec4 uPop[3];':''}${env.FEST==='eve'?' uniform vec3 uBell; uniform vec4 uRing2;':''}
float h2(vec2 p){p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`, BODY=`{ vec3 wn=inverseTransformDirection(normal,viewMatrix), ln=normalize(mat3(uInv)*wn); float up=smoothstep(.75,.97,wn.y);
  if(uNight>.002){
    #ifdef ACTOR
      outgoingLight+=diffuseColor.rgb*vec3(.34,.3,.25)*uNight;
    #endif
    vec3 q=(vL-uOrg)/uSize;
    if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))){
      vec3 e=textureLod(uVol,q,0.).rgb, d=textureLod(uDir,q,0.).xyz*2.-1.; e*=e*${PEAK}.; float c=length(d), w=max(dot(ln,d),0.)*1.1+(1.-c)*.3+.05;
      #ifdef SHEER
        w=1.; float a=1.-exp(-dot(e,vec3(.33))*.9); diffuseColor.a+=(1.-diffuseColor.a)*a*.6*uNight;
      #endif
      outgoingLight+=diffuseColor.rgb*(1.-exp(-e*w))*uNight;
      if(uWet>.01&&up>.01&&c>.05){ vec3 vd=normalize(mat3(uInv)*inverseTransformDirection(vec3(0,0,1),viewMatrix)), vw=inverseTransformDirection(vec3(0,0,1),viewMatrix); vec2 va=normalize(vw.xz+1e-4), g=vec2(dot(vW.xz,va)*1.1,dot(vW.xz,vec2(-va.y,va.x))*7.); vec3 wob=vec3(vn(g)-.5,0.,vn(g+9.)-.5)*.42; outgoingLight+=(1.-exp(-e*1.6))*pow(max(dot(normalize(ln+wob),normalize(vd+d/c)),0.),38.)*.62*uWet*up*uNight; }
    }
    if(vGlow.r+vGlow.g+vGlow.b>.002){ float k=vGlow.a, on;
      if(k>.8){ float f=h2(vec2(floor((vL.y-8.)/3.2),floor(k*199.))+3.); on=step(.5,f)*smoothstep(f*.6,f*.6+.1,uNight)*(1.-step(1.2-f*.7,uLate)); }
      else on=smoothstep(k*.8,k*.8+.12,uNight)*(k<.004?1.:1.-step(.85-k,uLate));
      outgoingLight=mix(outgoingLight,vGlow.rgb,on*.95); }
  }
  if(uWet>.01&&up>.01){ float pud=smoothstep(.45,.75,vn(vW.xz*.55))*(1.-smoothstep(0.,.03,diffuseColor.g-diffuseColor.r)); outgoingLight+=uSkyC*uWet*up*(.07+.16*pud);
    float px=fwidth(vW.x)+fwidth(vW.z); if(px<.12){ vec2 g=vW.xz*1.9, i=floor(g), f=fract(g)-.5; float t=fract(uTime*.9+h2(i)), r=length(f-(vec2(h2(i+7.),h2(i+3.))-.5)*.4); outgoingLight+=uSkyC*uWet*up*(1.-t)*.26*step(.55,h2(i+floor(uTime*.9+h2(i))))*smoothstep(.04,.0,abs(r-t*.3)); } }
${env.FIRE.length?'for(int i=0;i<3;i++){vec3 d=uPop[i].xyz-vW; outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.34)*uPop[i].w/(1.+dot(d,d)*.2);}':''}
${env.FEST==='eve'?'{float d=distance(vW.xz,uBell.xy); vec2 r=d-uRing2.xz; vec2 g=exp(-r*r*mix(vec2(.5),vec2(.02),lessThan(r,vec2(0.))))*uRing2.yw; outgoingLight+=diffuseColor.rgb*vec3(1.,.68,.34)*(g.x+g.y)*step(uBell.z,vW.x);}':''}
#ifdef GATE
  outgoingLight+=vec3(1.)*(exp(-abs(vW.x-uGate.x)*5.)+exp(-abs(vW.x-uGate.y)*5.))*.9;
#endif
  if(uMist>.002){ float m=uMist*exp(-max(vW.y,0.)/13.)*(.32+1.*vn(vW.xz*.035+vec2(uTime*.05,uTime*.02)))*smoothstep(-9.,-.2,vW.y); outgoingLight=mix(outgoingLight,uMistC,clamp(m,0.,.9)); }
}
#include <opaque_fragment>`;
  // 街景的面共用頂點，所以沒有自己的法線（只有護岸和東嶼坪嶼的地面有平滑的），在畫面上用位置的變化算出來；陰影的偏移也跟著改到這裡算
  const FLAT='#ifdef FLAT\nvarying vec3 vF;\n#endif', wired=(m,u)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,u);
    s.vertexShader=`attribute vec4 glow; varying vec4 vGlow; varying vec3 vL,vW; uniform mat4 uInv; uniform float uTime;
#ifdef WALK
attribute vec2 swing; attribute float phase,hinge; uniform float uWalk;
#endif
#ifdef FLAP
attribute float phase;
#endif
#ifdef SWIM
#ifndef WALK
attribute float phase;
#endif
attribute float bow;
#endif
#ifdef SNOW
attribute float snow; varying float vSnow;
#endif
${FLAT}
`+s.vertexShader.replace('#include <normal_vertex>',`#ifdef FLAT
  vNormal=transformedNormal;
#else
  #include <normal_vertex>
#endif`).replace('#include <shadowmap_vertex>',`#ifdef FLAT
  #define inverseTransformDirection(d,m) (dot(d,d)<.1?vec3(0.):normalize((vec4(d,0.)*m).xyz))
#endif
#include <shadowmap_vertex>
#undef inverseTransformDirection`).replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef SNOW
  vSnow=snow;
#endif
#ifdef WALK
  {float a=sin(phase+uTime*uWalk)*swing.x*.55, y=transformed.y-swing.y, x=transformed.x-hinge; if(swing.x!=0.) transformed.xy=vec2(hinge+x*cos(a)-y*sin(a),swing.y+x*sin(a)+y*cos(a)); transformed.y+=abs(cos(phase+uTime*uWalk))*.035;}
#endif
#ifdef SWIM
  {float x=transformed.x, z0=transformed.z, w=3.4/SWIM, q=uTime*1.9+phase-x*w*-1., m=SWIM*.05*(.3+.7*smoothstep(.5,-.5,x/SWIM)); transformed.z+=bow*x*x+sin(q)*m; transformed.x-=z0*(2.*bow*x+cos(q)*m*w); transformed.y+=smoothstep(1.3,2.1,transformed.y)*sin(uTime*1.4+phase*2.+x*.4)*.08;}   // 魚身左右擺，過彎時沿路線彎
#endif
#ifdef FLAP
  transformed.y+=abs(transformed.z)*(sin(phase+uTime*(8.+fract(phase)*2.))*.75+.15)*smoothstep(-.2,.5,sin(phase*3.+uTime*.7));
#endif`).replace('#include <project_vertex>',`#include <project_vertex>
  {vec4 w=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    w=instanceMatrix*w;
  #endif
  w=modelMatrix*w; vW=w.xyz; vL=(uInv*w).xyz; vGlow=glow;}
  #ifdef FLAT
    vF=transformed;
    #ifdef USE_INSTANCING
      vF=mat3(instanceMatrix)*vF;
    #endif
    vF=mat3(modelMatrix)*vF;
  #endif`);
    // 節日的薄雪：只落在朝上的面，邊緣用雜訊打散，草和瓦還看得到
    s.fragmentShader=HEAD+`#ifdef SNOW
varying float vSnow;
#endif
${FLAT}
`+s.fragmentShader.replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>
#if defined(FLAT)&&defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
  uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS]; vec4 vShade[NUM_DIR_LIGHT_SHADOWS];
#endif`).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
#ifdef FLAT
  {vec3 f=normalize(cross(dFdx(vF),dFdy(vF))); bool own=dot(vNormal,vNormal)<.1; if(own) normal=nonPerturbedNormal=normalize((viewMatrix*vec4(f,0.)).xyz);
  #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    for(int i=0;i<NUM_DIR_LIGHT_SHADOWS;i++) vShade[i]=vDirectionalShadowCoord[i]+(own?directionalShadowMatrix[i]*vec4(f*faceDirection*directionalLightShadows[i].shadowNormalBias,0.):vec4(0.));
    #define vDirectionalShadowCoord vShade
  #endif
  }
#endif`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
#ifdef SNOW
  {float f=inverseTransformDirection(normal,viewMatrix).y, n=vn(vW.xz*.9)*.6+vn(vW.xz*3.1+vW.y)*.4; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.92,.95),min(vSnow*4.,1.)*smoothstep(.42,1.05,f*(.25+n)-(1.-vSnow)*.2)*.7);}
#endif`).replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=1.-.3*uWet;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.directDiffuse*=1.-.72*uCloud*smoothstep(.42,.62,vn(vW.xz*.013+vec2(uTime*.045,uTime*.02))*.75+vn(vW.xz*.04+uTime*.06)*.25);').replace('#include <opaque_fragment>',BODY)}; return m};
  const own=[], dress=(m,T)=>{if(Array.isArray(m)) return m.map(q=>dress(q,T)); if(!m.isMeshStandardMaterial) return m; if(!T.mats.has(m)){const c=m.clone(); if(m.userData.snow) c.defines={...c.defines,SNOW:1}; if(m.userData.flat) c.defines={...c.defines,FLAT:1}; if(c.transparent&&c.opacity<1&&!c.userData.dense) c.defines={...c.defines,SHEER:1}; own.push([c,c.envMapIntensity]); T.mats.set(m,wired(c,T.u))} return T.mats.get(m)};

  // ---- 路線：沿整條街每半公尺取一點，記下在哪一塊方塊上；方塊拆開或縮小時跟著走 ----
  const L0=LAYOUT(0), STEP=.5, segs=[], frameOf=o=>new M4().makeRotationY(-o.h).setPosition(o.x,0,o.z);
  for(const o of L0){if(o.c) segs.push({obj:o.w.corner,inv:frameOf(o.c).invert(),at:frameOf(o.c),w:o.w,c:1}); segs.push({obj:o.w.g,inv:frameOf(o).invert(),at:frameOf(o),w:o.w})}
  for(const s of segs) s.d=new M4();
  // d＝離街道外緣多遠；out、inn＝到外彎、內彎時靠到哪裡。彎道是正圓弧，前後 10 公尺慢慢靠過去
  function lane(d,out=d,inn=d){
    const P=[], ease=t=>{t=clamp(t,0,1); return t*t*(3-2*t)}, put=(at,s,x,z,nx,nz,arc,e)=>P.push({at,s,x,z,nx,nz,arc,e}), bend=w=>inn>=ROAD?-1:Math.min(env.BEND[w.id],inn<1.5?1.7:9);
    const line=(at,s,x0,z0,x1,z1,nx,nz)=>{const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,z1-z0))); for(let i=0;i<=n;i++) put(at,s,mix(x0,x1,i/n),mix(z0,z1,i/n),nx,nz)};
    segs.forEach((g,s)=>{const {w,at,c}=g, L=W*w.n/2, cut=n=>n?.c&&n.w.turn>0?Math.max(0,bend(n.w)):0;
      if(!c) line(at,s,-L+cut(segs[s-1]),W/2,L-cut(segs[s+1]),W/2,0,-1);
      else if(w.turn>0){const q=bend(w), slow=w.id==='crowd'?.65:.5; if(q<0) line(at,s,0,0,-q,0,0,-1);
        for(let i=0;i<=24;i++){const t=-PI/2+i/24*PI/2, x=Math.cos(t), z=Math.sin(t); put(at,-q+x*(q+inn)<0?s-1:q+z*(q+inn)>0?s+1:s,-q+x*q,q+z*q,x,z,slow,inn)} if(q<0) line(at,s,0,q,0,0,1,0)}
      else{const x=w.a*W, r=3+ROAD, a=x-r, b=W-r; line(at,s,0,W,a,W,0,-1); for(let i=0;i<=24;i++){const t=PI/2-i/24*PI/2; put(at,s,a+Math.cos(t)*r,b+Math.sin(t)*r,-Math.cos(t),-Math.sin(t),.5,out)} line(at,s,x,b,x,0,-1,0)}});
    const pos=(p,e)=>new V(p.x+p.nx*e,0,p.z+p.nz*e).applyMatrix4(p.at), A=[0]; for(let i=1;i<P.length;i++) A.push(A[i-1]+pos(P[i-1],d).distanceTo(pos(P[i],d)));
    const Q=P.map((p,i)=>{let m=1e9,n; P.forEach((o,j)=>{const l=Math.abs(A[i]-A[j]); if(o.arc&&l<m){m=l; n=o}}); return [pos(p,mix(n.e,d,ease(m/10))),p.s,mix(n.arc,1,ease(m/9))]});
    const X=[],Z=[],S=[],K=[]; let left=0;
    for(let i=1;i<Q.length;i++){const [a,,ka]=Q[i-1],[b,s,kb]=Q[i], l=a.distanceTo(b); let t=left; for(;t<l;t+=STEP){X.push(mix(a.x,b.x,t/l)); Z.push(mix(a.z,b.z,t/l)); S.push(s); K.push(mix(ka,kb,t/l))} left=t-l}
    const span={}; S.forEach((s,i)=>{(span[s]??=[i*STEP,0])[1]=i*STEP}); return {X,Z,S,K,span,len:(X.length-1)*STEP};   // K＝車速倍率，進彎前減速
  }
  const loop=(P,seg)=>{const c=new THREE.CatmullRomCurve3(P,true,'centripetal'); c.arcLengthDivisions=Math.max(200,P.length*8); const n=Math.floor(c.getLength()/STEP), q=c.getSpacedPoints(n); return {X:q.map(v=>v.x),Y:q.map(v=>v.y),Z:q.map(v=>v.z),S:q.map(()=>seg),len:n*STEP,loop:true}};
  const spot=(P,s,o)=>{if(P.loop) s=(s%P.len+P.len)%P.len; const f=Math.min(s/STEP,P.X.length-1.001), i=Math.max(0,Math.floor(f)), t=f-i; return o.set(mix(P.X[i],P.X[i+1],t),P.Y?mix(P.Y[i],P.Y[i+1],t):0,mix(P.Z[i],P.Z[i+1],t)), P.S[i]};

  // 街道東端的圓環（coast.js 的 life.turn）：去程 B 的盡頭進圓環、過橋到沙洲的商業區繞一圈，接到回程 A，同一台車一直開下去；到孤城那頭出了結界再從去程回來。兩條路在接點各多留 8 公尺，換路時車身才不會跳
  const trace=L=>{const X=[],Z=[]; let left=0; for(let i=1;i<L.length;i++){const [a,b]=L[i-1], [c,d]=L[i], l=Math.hypot(c-a,d-b); let t=left; for(;t<l;t+=STEP){X.push(mix(a,c,t/l)); Z.push(mix(b,d,t/l))} left=t-l} return {X,Z}}, end=P=>[P.X.at(-1),P.Z.at(-1)];
  const grow=(P,L,n)=>{const q=trace([end(P),...L]), S=P.S.at(-1), N=q.X.length, far=i=>Math.max(0,Math.min(N-1,i)), K=q.X.map((x,i)=>{const a=far(i-6), b=far(i+6), u=x-q.X[a], v=q.Z[i]-q.Z[a], s=q.X[b]-x, t=q.Z[b]-q.Z[i]; return Math.min(i,N-i)*STEP<46||Math.abs(Math.atan2(u*t-v*s,u*s+v*t))>.12?.5:1}); for(let i=1;i<N;i++) K[i]=Math.min(K[i],K[i-1]+STEP/16); for(let i=N-1;i--;) K[i]=Math.min(K[i],K[i+1]+STEP/16);   // 圓環裡和轉彎時慢下來，直路照常開
    P.base=P.len; for(let i=1;i<(n??N);i++){P.X.push(q.X[i]); P.Z.push(q.Z[i]); P.S.push(S); P.K.push(Math.max(K[i],mix(1,.5,clamp(i*STEP/7,0,1))))} P.len=(P.X.length-1)*STEP; return P};
  const join=(A,B,T)=>{const back=[]; for(let i=0;i<=16;i++) back.push([B.X.at(-1-i),B.Z.at(-1-i)]); grow(B,T,17); grow(A,[...T].reverse().concat(back)); A.join=A.len-8; A.ring=B.ring={hold:1,paths:[A,B]}; A.next=B; B.next=A};
  const pass=(a,P,c,lead)=>{if(P.join){if(a.s<-lead){a.s=-2*lead-a.s; a.path=P.next; a.dir=1}} else if(a.s>P.base){a.s=P.next.join-(a.s-P.base); a.path=P.next; a.dir=-1}};

  // 人行道上避開電線桿、機車、路樹：把街景掃成佔用格，再逐步找最順的線
  function footpath(prefer,solid){
    const B=lane(7), N=B.X.length, K=15, off=k=>(k-7)*.12, X=[],Z=[], cost=[], from=[];
    const nx=[],nz=[]; for(let i=0;i<N;i++){const a=Math.max(0,i-1),b=Math.min(N-1,i+1), dx=B.X[b]-B.X[a], dz=B.Z[b]-B.Z[a], l=Math.hypot(dx,dz)||1; nx.push(-dz/l); nz.push(dx/l)}
    const hit=(i,k)=>{const x=(B.X[i]+nx[i]*off(k))/.15, z=(B.Z[i]+nz[i]*off(k))/.15; let n=0; for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++) n+=solid.has((Math.round(x)+a)*20000+Math.round(z)+b); return n};
    let c=Array(K).fill(0); for(let i=0;i<N;i++){const e=[],f=[]; for(let k=0;k<K;k++){let m=1e9,q=0; for(let j=Math.max(0,k-2);j<=Math.min(K-1,k+2);j++){const v=c[j]+Math.abs(k-j)*.5; if(v<m){m=v;q=j}} e.push(m+hit(i,k)*2+Math.abs(off(k)-prefer)*.4); f.push(q)} c=e; from.push(f)}
    let k=c.indexOf(Math.min(...c)); const o=[]; for(let i=N-1;i>=0;i--){o[i]=off(k); k=from[i][k]}
    for(let i=0;i<N;i++){let s=0,n=0; for(let j=Math.max(0,i-2);j<=Math.min(N-1,i+2);j++){s+=o[j];n++} X.push(B.X[i]+nx[i]*s/n); Z.push(B.Z[i]+nz[i]*s/n)}
    return {...B,X,Z};
  }
  const solid=new Set();
  function survey(mesh,at,box){                                // 高度 15 公分到 1.7 公尺之間的東西才算擋路
    const near=survey.near??=(()=>{const s=new Set(), B=lane(7); B.X.forEach((x,i)=>{for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++) s.add((Math.round(x)+a)*20000+Math.round(B.Z[i])+b)}); return s})();
    const p=mesh.geometry.attributes.position.array, ix=mesh.geometry.index.array, m=at.clone().multiply(mesh.matrix), v=new V();
    for(let i=0;i<ix.length;i+=3){const t=[ix[i]*3,ix[i+1]*3,ix[i+2]*3], a=p[t[0]+1], b=p[t[1]+1], c=p[t[2]+1], y0=Math.min(a,b,c), y1=Math.max(a,b,c); if(y0>1.7||y1<.15) continue;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const j of t){v.set(p[j],0,p[j+2]).applyMatrix4(m); x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);z0=Math.min(z0,v.z);z1=Math.max(z1,v.z)}
      if(x1-x0>4||z1-z0>4||!near.has(Math.round((x0+x1)/2)*20000+Math.round((z0+z1)/2))) continue;
      for(let a=Math.round(x0/.15);a<=Math.round(x1/.15);a++) for(let b=Math.round(z0/.15);b<=Math.round(z1/.15);b++) solid.add(a*20000+b)}
  }

  // ---- 會動的東西 ----
  const crews=[], base=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}), A={u:{uInv:{value:new M4()},uVol:{value:NONE},uDir:{value:NONE},uOrg:{value:new V()},uSize:{value:new V(1,1,1)}}};
  // 結界：孤城是另一個世界（進擊的巨人）。同一個位置同時放車和馬，各自只畫自己那一側，交界上才亮光。拆開方塊時兩側的光幕各跟著自己那一塊
  // shortcut: 孤城是第一塊、街道朝 +x，切面固定垂直 x 軸；作品換順序時要改
  const side=(...s)=>({planes:s.map(q=>new THREE.Plane(new V(q,0,0),0)),x:{value:new THREE.Vector2(1e6,1e6)}}), HERE=side(1), THERE=side(-1,1);   // THERE 有左右兩面：右邊是結界，左邊是孤城的盡頭
  const skin=(d,at=HERE)=>{const m=base.clone(); m.defines={...m.defines,ACTOR:1,...d,...d?.WALK&&{WALK:1}}; if(at){m.defines.GATE=1; m.clippingPlanes=at.planes; m.clipShadows=true} return wired(m,{...A.u,...at&&{uGate:at.x},...d?.WALK&&{uWalk:{value:+d.WALK}}})};   // 步伐快慢用變數傳，同一種著色器才只編譯一次
  const sheet=new THREE.PlaneGeometry(W,16); sheet.rotateY(PI/2); sheet.translate(0,8-KERB,0);
  const veils=[0,1].map(()=>{const hits=Array.from({length:10},()=>new THREE.Vector4()), glow=new Float32Array(10), rings=Array.from({length:8},()=>new THREE.Vector4(0,0,9,0));
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uHit:{value:hits},uGlow:{value:glow},uRing:{value:rings}},vertexShader:'varying vec2 p; void main(){p=vec2(position.z,position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform vec4 uHit[10],uRing[8]; uniform float uGlow[10]; varying vec2 p;
void main(){ float a=0.; for(int i=0;i<10;i++){ float g=uGlow[i]; if(g<.01) continue; vec2 h=uHit[i].zw*vec2(mix(.12,1.,g*g),1.); float r=min(.42,h.x*.9); vec2 q=abs(p-uHit[i].xy)-h+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r; a+=smoothstep(0.,.25,g)*smoothstep(.2,-.22,d)*2.6+g*exp(-max(d,0.)*2.2)*.32; }
  for(int i=0;i<8;i++){ vec4 r=uRing[i]; if(r.w<.01) continue; float l=length(p-r.xy); a+=r.w*exp(-r.z*2.2)*(exp(-abs(l-r.z*6.)*5.)*.55+exp(-l*.5)*.12); }
  a*=smoothstep(17.,15.5,abs(p.x))*smoothstep(15.5,9.,p.y); gl_FragColor=vec4(vec3(1.),1.-exp(-a)); }`});
    const mesh=new THREE.Mesh(sheet,mat); return {hits,glow,rings,mesh}});
  const [EAST,WEST]=veils, twin2=new THREE.Mesh(sheet,EAST.mesh.material); for(const m of [EAST.mesh,WEST.mesh,twin2]) Object.assign(m,{renderOrder:6,frustumCulled:false,visible:false}); let apart=false;
  function part(gap){                                          // 切面跟著方塊走
    const [a,b]=segs, at=(o,x)=>new V(x,0,0).applyMatrix4(o.matrixWorld).x; if(!twin2.parent){a.obj.add(EAST.mesh,WEST.mesh); b.obj.add(twin2); EAST.mesh.position.x=W/2; WEST.mesh.position.x=-W/2; twin2.position.z=-W/2}
    const r=at(a.obj,W/2), l=at(a.obj,-W/2), q=at(b.obj,0); THERE.x.value.set(r,l); THERE.planes[0].constant=r; THERE.planes[1].constant=-l; HERE.x.value.x=q; HERE.planes[0].constant=-q; apart=gap>.3;
  }
  // 使用者帶著走的動物（roam.js）：穿過結界一樣會亮；站在馬路上，那條車道的車會停下來等牠
  const guest={on:false,x:0,z:0,twin:true,size:[1.3,2.7,0],list:[{lit:0,veil:0,z:0,hot:false}],touch(x,z,at){const a=this.list[0]; a.z=pm.set(x,0,z).applyMatrix4(segs[0].inv).z; if(at&&!a.hot){const r=veils[0].rings.reduce((p,q)=>q.z>p.z?q:p); r.set(a.z,1.2,0,1)} if(at) a.lit=1; a.hot=at}};
  function yieldTo(dt){
    for(const ring of new Set(crews.filter(c=>c.kind==='car').map(c=>c.path.ring))){let stop=false; for(const P of ring.paths){const on=f=>crews.some(c=>c.path.ring===ring&&c.list.some(a=>(a.path??c.path)===P&&f(a,c))); stop||=!!guest.hail&&on(a=>a===guest.hail); if(!guest.on) continue; let m=2.6,n=-1; for(let i=0;i<P.X.length;i++){const d=(P.X[i]-guest.x)**2+(P.Z[i]-guest.z)**2; if(d<m){m=d; n=i}}
      if(n>=0) stop||=on((a,c)=>{let q=(n*STEP-a.s)*(a.dir??c.dir); if(P.loop) q-=Math.round(q/P.len)*P.len; q-=c.half; return q>-.6&&q<6.5})} ring.hold=mix(ring.hold,stop?0:1,1-Math.exp(-dt*(stop?9:2)))}   // 去程和回程首尾相接，要停一起停
  }
  function shimmer(dt){                                        // 有東西穿過才亮，過了收成一條線，往外盪出一圈
    const G=guest.list[0]; if(!G.hot) G.lit*=Math.exp(-dt*5);
    veils.forEach((v,n)=>{const list=[]; for(const c of [...crews,guest]) if(c.twin) for(const a of c.list) if(a.lit>.01&&a.veil===n) list.push([a,c.size]); list.sort((x,y)=>y[0].lit-x[0].lit);
      for(let i=0;i<10;i++){const e=list[i]; v.glow[i]=e?e[0].lit:0; if(e) v.hits[i].set(e[0].z,e[1][1]/2-(e[1][2]??0),e[1][0]/2,e[1][1]/2)}
      let on=list.length>0; for(const r of v.rings){r.z+=dt; if(r.z>2.2) r.w=0; if(r.w) on=true} v.mesh.visible=on}); twin2.visible=EAST.mesh.visible&&apart;
  }
  // 巷弄裡的車（路線是 lanes.js 的 life.turn.rides）：自己看路慢慢開，前面有人、有車、有你帶的動物就停；要回大街，得等車流有空檔。大街上的車是等速的車隊，離隊就空出一格
  const clear=(P,s,back,front,me)=>!crews.some(c=>c.kind==='car'&&c.list.some(a=>a!==me&&(a.path??c.path)===P&&a.s>s-back&&a.s<s+front)); let rides=[], feet=[];
  const closest=(P,[x,z])=>{let m=1e9, n=0; for(let s=0;s<=P.len;s+=.05){spot(P,s,p0); const d=(p0.x-x)**2+(p0.z-z)**2; if(d<m){m=d; n=s}} return n};
  function trip({from:F,P:M,a,b,v,slow,wide,pre=0,post=0,stops=[],one}){   // 從大街的 a 點離開、b 點回來；沒有大街就是繞圈
    const cut=(s0,s1)=>Array.from({length:Math.round((s1-s0)/2)+1},(_,i)=>{spot(F,s0+(s1-s0)*i/Math.round((s1-s0)/2),p0); return [p0.x,p0.z]}), A=F&&closest(F,a), B=F&&closest(F,b);
    const L=F?[...cut(A-pre-3,A),...M,...cut(B,B+post+5)]:M, c=new THREE.CatmullRomCurve3(L.map(([x,z])=>new V(x,0,z)),!F,'centripetal'); c.arcLengthDivisions=L.length*12; const n=Math.floor(c.getLength()/STEP), q=c.getSpacedPoints(n), P={X:q.map(p=>p.x),Y:q.map(p=>life.turn.rides.lift(p.x,p.z)),Z:q.map(p=>p.z),S:q.map(()=>-1),len:n*STEP,loop:!F,side:true,wide,from:F,at:A-pre,out:B+post,span:[[0,-1e6]],ring:{hold:1,paths:[]}};
    if(F){P.pre=closest(P,cut(A-pre,A)[0]); P.leave=closest(P,a); P.join=closest(P,b); P.back=closest(P,cut(B+post,B+post+2)[0])}
    P.V=q.map((p,i)=>{if(F&&(i*STEP<P.leave||i*STEP>P.join)) return v; const g=j=>q[F?clamp(j,0,n):(j+n)%n], e=g(i-2), f=g(i+2), t=Math.abs(Math.atan2((p.x-e.x)*(f.z-p.z)-(p.z-e.z)*(f.x-p.x),(p.x-e.x)*(f.x-p.x)+(p.z-e.z)*(f.z-p.z))); return Math.min(slow,Math.max(.9,Math.sqrt(1.1*2*STEP/(t+1e-4))))}); for(let i=n;i--;) P.V[i]=Math.min(P.V[i],Math.sqrt(P.V[i+1]**2+4.4*STEP)); P.stops=stops.map(s=>closest(P,s)); if(F){let u=0; P.v=v; P.lag=[]; for(let s=P.stops.at(-1);s<P.back;s+=u*.02){u=Math.min(P.V[clamp(Math.floor(s/STEP),0,P.V.length-1)],u+.044); P.lag.push(s)}}   // 從停止線到併回車道，每 .02 秒走到哪裡
    P.one=one?.map(s=>closest(P,s)); return P;
  }
  function drive(a,P,c,dt){
    let t=P.V[clamp(Math.floor(a.s/STEP),0,P.V.length-1)]; const [x,z,ux,uz]=a.now??[1e6,0,1,0], stop=(X,Z,r,gap)=>{const dx=X-x, dz=Z-z, f=dx*ux+dz*uz-(c.bulk??c.half); if(f<-.6||f>6||Math.abs(dx*uz-dz*ux)>P.wide+r) return false; t=Math.min(t,Math.sqrt(4*Math.max(0,f-gap))); return true};
    if(a.slot!==undefined){a.slot+=P.v*P.from.ring.hold*dt; if(a.s>P.join) t=clamp(P.v*P.from.ring.hold+(a.slot-P.out+P.back-a.s)*1.2,0,P.v*1.2)}   // 車流中的空位也在往前走，跟著它併進去
    if(P.from&&a.s<P.leave) t*=P.from.ring.hold; if(guest.on) stop(guest.x,guest.z,.35,.7); if(guest.hail===a) t=0; for(const f of feet) stop(f[0],f[1],.2,.5);
    a.wait=false; if((a.jam??0)<5){let held=false; for(const [b,q,h] of rides){if(b===a||!b.now) continue; if(q===P){const d=(b.s-a.s+P.len)%P.len-h-(c.bulk??c.half); if(d<6&&(b.s!==a.s||b.id<a.id)){t=Math.min(t,Math.sqrt(4*Math.max(0,d-.5))); a.wait=true} continue}
      const d=ux*b.now[2]+uz*b.now[3]; if(!(d>.3||d>-.3&&b.id<a.id)||!stop(b.now[0],b.now[1],q.wide,h+.5)) continue; held=true; a.wait||=b.wait} a.jam=held&&!a.wait&&a.u<.05?(a.jam??0)+dt:0} else if((a.jam+=dt)>7) a.jam=0;   // 互相卡住太久就先走；前面是在卸貨或等著回大街的就乖乖排隊
    const g=P.stops[a.gate]; if(g!==undefined){const d=g-a.s; if(d<.35&&a.u<.8&&P.open(a,a.gate,dt)) a.gate++; else{t=Math.min(t,Math.sqrt(3*Math.max(0,d-.1))); a.wait||=d<.5}}
    const w=P.merge; if(w){const d=w[0]-a.s; if(d>0&&d<5&&rides.some(([b,q])=>q!==P&&b.now&&Math.hypot(b.now[0]-w[1],b.now[1]-w[2])<3)){t=Math.min(t,Math.sqrt(3*Math.max(0,d-.1))); a.wait||=d<.5}}   // 從小巷出來：路口沒車才出去
    if(P.one&&P.foe){const d=P.one[0]-a.s; if(d>0&&d<6&&!clear(P.foe,P.foe.one[0],P.loop?3:0,P.foe.one[1]-P.foe.one[0])){t=Math.min(t,Math.sqrt(3*Math.max(0,d-.1))); a.wait||=d<.5}}   // 會不了車的窄巷：對向有車就等；同時到的話機車先走
    a.u=a.u<t?Math.min(t,a.u+2.2*dt):Math.max(t,a.u-7*dt); a.s+=a.u*dt; if(P.loop) a.s%=P.len; else if(a.s>=P.back){a.s+=P.out-P.back; a.path=P.from; a.dir=1; a.now=null; delete a.slot}
  }
  // list：每個 {s 起點, off 側移, rank 0–1（人少時先消失的排後面）}；dir＝方向，v＝公尺/秒，axle＝前後輪距的一半
  function crew(geo,mat,path,list,o){
    if(!list.length) return; const m=new THREE.InstancedMesh(geo,mat,list.length); m.frustumCulled=false; m.castShadow=m.receiveShadow=o.shadow!==false;
    if(o.phase) geo.setAttribute('phase',new THREE.InstancedBufferAttribute(Float32Array.from(list,()=>rnd()*6.28),1)); scene.add(m);
    if(o.bend) geo.setAttribute('bow',o.bow=new THREE.InstancedBufferAttribute(new Float32Array(list.length),1));
    if(o.twin){const [g,mt]=o.twin, t=o.twin=new THREE.InstancedMesh(g,mt,list.length); t.frustumCulled=false; t.castShadow=t.receiveShadow=true; g.setAttribute('phase',new THREE.InstancedBufferAttribute(Float32Array.from(list,(_,i)=>i*2.4),1)); scene.add(t)}   // 結界另一邊的樣子；相位不用共用亂數，街上的人車才不會移位
    crews.push({m,path,list,mates:[],...o}); return crews.at(-1);
  }
  const mate=(c,geo,mat,show)=>{const m=new THREE.InstancedMesh(geo,mat,c.list.length); m.frustumCulled=false; c.mates.push({m,show}); scene.add(m); return m};   // 跟著走的：車燈照在路上的光、雨傘
  const p0=new V(), p1=new V(), pm=new V(), mt=new M4(), ms=new M4(), gone=new M4().makeScale(0,0,0), few={car:1,walk:1,bird:1};
  // slow：孤城這側的馬比車慢。同一條車道要用同一個值，前後才不會追撞；結界前 2.5 公尺維持車速，白光才不會變久
  function walk(dt){
    yieldTo(dt); rides=[]; feet=[]; for(const c of crews) for(const a of c.list) if(a.now&&a.k>.3){if(c.feet) feet.push(a.now); else rides.push([a,a.path??c.path,c.bulk??c.half])}
    for(const c of crews){
      const n=few[c.kind];
      c.list.forEach((a,i)=>{
        let P=a.path??c.path; const lead=c.twin?6:0, was=a.s; if(P.side){drive(a,P,c,dt); P=a.path??c.path} else a.s+=dt*c.v*(a.dir??c.dir)*(P.ring?.hold??1)*(c.slow?P.K[clamp(Math.round(a.s/STEP),0,P.K.length-1)]*mix(c.slow,1,clamp((a.s-P.span[0][1]+8.5)/6,0,1)):1);
        if(P.side); else if(P.next){pass(a,P,c,lead); P=a.path??c.path; const q=c.side; if(q&&P===q.from&&was<q.at&&a.s>=q.at&&q.turn(a)){a.path=P=q; a.dir=1; a.s+=q.pre-q.at; a.u=c.v*P.from.ring.hold; a.gate=0; a.rest=0}} else if(P.loop){if(P.ring) a.s=(a.s%P.len+P.len)%P.len} else{const all=P.len+lead; a.s=((a.s+lead)%all+all)%all-lead}
        const D=a.dir??c.dir, Q=c.depot&&P===c.path?c.depot:P, len=Q.len;   // 公車走回程車道，去程那段不出現；從調度站開出來
        spot(Q,a.s-c.axle*D,p0); spot(Q,a.s+c.axle*D,p1); const seg=spot(Q,a.s,pm), g=segs[seg]; if(c.bend) c.bow.setX(i,-((pm.x-(p0.x+p1.x)/2)*(p0.z-p1.z)+(pm.z-(p0.z+p1.z)/2)*(p1.x-p0.x))/(p0.distanceTo(p1)||1)/c.axle**2); else if(c.axle>1) pm.addVectors(p0,p1).multiplyScalar(.5);
        const want=n>a.rank?1:0; a.k=dt?clamp((a.k??want)+(want?dt:-dt)*1.5,0,1):want; let k=a.k*(c.kind==='bird'?life.wings:1); if(P.side) k*=life.rise; else if(P.next&&!c.depot) k*=mix(clamp((P.base-a.s)/3,0,1),1,life.rise); else if(!P.loop) k*=clamp(Math.min(c.twin?3:a.s,len-a.s)/3,0,1); if(c.depot) k*=P===c.path?(a.s>P.base?life.rise:1)*clamp((len+3-a.s)/3,0,1):0; const e=c.twin?a.s-P.span[0][1]:0, near=c.twin&&Math.abs(e)<c.half, edge=near||c.twin&&Math.abs(a.s)<c.half; if(g?.k<.05&&!near) k=0; if(c.show&&!(c.twin&&e<=c.half)) k*=c.show(a);   // 人車隨時段增減時漸大漸小，不會停在半大不小
        if(g?.cut&&!P.loop){let [lo,hi]=P.span[seg]; if(c.twin){if(seg===0){lo=-1e9; hi=1e9} if(seg===1) lo=-1e9} k*=clamp((Math.min(a.s-lo,hi-a.s)-c.axle*.9)/1.2,0,1)}   // 方塊拆開時，到邊緣就收起來
        if(c.twin){a.lit=edge&&k>.5?1:(a.lit??0)*Math.exp(-dt*5); if(!edge) a.hot=false}
        if(k<=0){a.at=null; c.m.setMatrixAt(i,gone); c.twin?.setMatrixAt(i,gone); for(const q of c.mates) q.m.setMatrixAt(i,gone); return}
        const dx=p1.x-p0.x, dz=p1.z-p0.z, h=Math.atan2(-dz,dx), y=a.y??0, l=Math.hypot(dx,dz)||1; if(P.side) a.now=[pm.x,pm.z,dx/l,dz/l];
        if(c.feet){a.own??=a.off??0; let to=a.own; for(const [b,q,r] of rides){if(!b.now) continue; const X=b.now[0]-pm.x, Z=b.now[1]-pm.z, w=q.wide+.34, e=(Z*dx-X*dz)/l; if(Math.abs(X*dx+Z*dz)/l<r+2.6&&Math.abs(e)<w+.6&&Math.abs(e-to)<w) to=e+(to>=e?w:-w)} a.off=mix(to,a.off??0,Math.exp(-dt*4)); a.now=[pm.x-dz/l*a.off,pm.z+dx/l*a.off,dx/l,dz/l]}   // 走路的人靠邊讓車
        mt.makeRotationY(h); if(a.bank) mt.multiply(ms.makeRotationZ(Math.atan2(p1.y-p0.y,l))); if(c.rock) mt.multiply(ms.makeRotationX(Math.sin(U.uTime.value*2.6)*.05)); if(c.pose) mt.multiply(c.pose(a)); mt.scale(p0.set(k,k,k)); const big=c.kind==='bird'?life.wings:1, off=(a.off??0)*big, bk=(a.back??0)*big; mt.setPosition(pm.x-dz/l*off+dx/l*bk,pm.y+y*big,pm.z+dx/l*off+dz/l*bk);
        if(c.twin){
          if(edge){a.veil=near?0:1; a.z=ms.multiplyMatrices(segs[0].inv,mt).elements[14]; if(!a.hot&&k>.5&&segs[0].k>.05){a.hot=true; const r=veils[a.veil].rings.reduce((p,q)=>q.z>p.z?q:p); r.set(a.z,c.size[1]/2-(c.size[2]??0),0,Math.min(1,c.size[1]/2.4))}}
          const away=segs[0].k>.05&&(near||e<0); c.twin.setMatrixAt(i,away?ms.copy(mt).premultiply(segs[0].d):gone);
          if(e<0&&!near||near&&segs[1].k<.05){a.at=null; c.m.setMatrixAt(i,gone); for(const q of c.mates) q.m.setMatrixAt(i,gone); return}
        }
        if(g) mt.premultiply(near?segs[1].d:g.d); if(c.deck){const e=mt.elements; a.at={ref:a,x:e[12],y:e[13]-KERB,z:e[14],h:Math.atan2(-e[2],e[0]),k,parts:c.deck}} c.m.setMatrixAt(i,mt); for(const q of c.mates){const u=q.show(); q.m.setMatrixAt(i,u>.01?ms.copy(mt).scale(p0.set(u,u,u)):gone)}
      });
      c.m.instanceMatrix.needsUpdate=true; if(c.bow) c.bow.needsUpdate=true; if(c.twin) c.twin.instanceMatrix.needsUpdate=true; for(const q of c.mates) q.m.instanceMatrix.needsUpdate=true;
    }
    shimmer(dt); troop?.step(dt); life.kin?.(); act();
  }
  let troop=null;                                              // 立體機動的五個人在 scouts.js
  let near=()=>false;                                          // 遶境的神轎經過天后宮時，白天也放鞭炮
  function people(){
    const spread=(len,gap,min)=>{const out=[]; let s=R(0,gap); while(s<len-1){out.push({s,rank:rnd()*.97}); s+=min+rnd()**2*gap*2.4} return out}, deal=(list,n)=>Array.from({length:n},(_,i)=>list.filter((_,j)=>j%n===i));
    const beam=new THREE.PlaneGeometry(13,5.4,12,6); beam.rotateX(-PI/2); beam.translate(8.4,-KERB+.06,0); {const p=beam.attributes.position, c=[]; for(let i=0;i<p.count;i++){const x=(p.getX(i)-1.9)/13, z=Math.abs(p.getZ(i))/(.9+x*1.9); const a=Math.max(0,1-z)*Math.min(1,x*9+.05)*(1-x)**1.7*.34; c.push(a,a*.93,a*.76)} beam.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
    const beamM=life.beam=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0,stencilWrite:true,stencilRef:2,stencilFunc:THREE.EqualStencilFunc,clippingPlanes:HERE.planes});   // 只照在馬路上，才不會伸出方塊外
    const old=skin({WALK:'7.'},THERE), foot=skin({WALK:'6.6'},THERE), COAT=['#7d5a40','#5c4333','#a08468','#3f342d','#8a6546','#d6cdbd'], HAIR=['#3a2c22','#c9a468','#2f2622','#7a4b2f','#54402f','#1f1c1b'];
    let ids=0, RIDE, VAN; life.turn.rides.live=()=>[rides.filter(([a])=>a.now),feet,crews,VAN]; const car=skin(), A1=lane(4.05,3.65,4.6), B1=lane(1.9,1.5,2.4), A2=lane(5.32,5.05,5.7), B2=lane(.62,.3,1.1), full=P=>(P.join??P.base??P.len)-(P.base?8:0);   // 內彎往裡讓一點，車尾才不會掃出方塊邊
    const dq=trace([end(A1),...[...life.turn.bus].reverse()]), depot={X:A1.X.concat(dq.X.slice(1)),Z:A1.Z.concat(dq.Z.slice(1)),S:A1.S.concat(dq.X.slice(1).map(()=>A1.S.at(-1)))}; depot.len=(depot.X.length-1)*STEP; join(A1,B1,life.turn.car); join(A2,B2,life.turn.moto);
    const T=life.turn.rides, inside=P=>crews.reduce((n,c)=>n+c.list.filter(a=>a.path===P).length,0); VAN=trip({from:B1,P:T.van.P,a:T.van.from,b:T.van.to,stops:T.van.stops,v:8.2,slow:2.8,wide:.74,pre:13,post:32}); RIDE=trip({from:B2,P:T.scoot.P,a:T.scoot.from,b:T.scoot.to,stops:T.scoot.stops,one:T.scoot.one,v:5.6,slow:2.7,wide:.32,pre:4,post:18}); let calm=0;
    const cross=VAN.at+13, merge=(a,P,room)=>{const s=P.out-P.v*P.lag.length*.02; if(!gap(a,P.from,s,room,room)||crews.some(c=>c.list.some(b=>b!==a&&b.path===P&&Math.abs(b.slot-s)<room))) return false; a.slot=s; return true}, gap=(a,P,s,back,front)=>P.ring.hold>.95&&clear(P,s,back,front,a);   // 下面的數字是照車速算的：轉彎時後車追不上，並進去時加速來得及
    VAN.turn=a=>!T.shut&&life.rise>.99&&!inside(VAN)&&gap(a,B1,VAN.at,20,-.1)&&gap(a,B2,cross-18.5,7,7); VAN.open=(a,n,dt)=>n?gap(a,B2,VAN.over-5.6*VAN.lag.findIndex(s=>s>VAN.join-1.5)*.02,7,7)&&merge(a,VAN,12):(a.rest+=dt)>9;   // 先停下來卸貨，再到巷口等
    RIDE.turn=a=>!T.full&&life.rise>.99&&inside(RIDE)<4&&U.uTime.value-calm>11&&(calm=U.uTime.value,true); RIDE.open=a=>merge(a,RIDE,7); VAN.over=closest(B2,T.van.to);
    for(const [path,dir] of [[A1,-1],[B1,1]]){
      const all=spread(full(path),17,10.5); all.forEach((a,i)=>a.bus=dir<0&&i%8===5); for(let i=all.length-1;i>0;i--) if(all[i-1].bus&&all[i].s-all[i-1].s<17||all[i].bus&&all[i].s-all[i-1].s<17) all.splice(i,1); all.filter(a=>!a.bus).forEach((a,i)=>a.van=i%8===3); for(let i=all.length;i--;) if(!all[i].bus&&!all[i].van&&all.some(v=>v.van&&(v.s-all[i].s)*dir>0&&(v.s-all[i].s)*dir<23)) all.splice(i,1);   // 小貨車後面多留一點，轉進巷子時後車才不會追上。公車長 11 公尺，前後留空；只走靠人行道的車道，外側車道的內彎太小，轉不過去
      {const l=all.filter(a=>a.van).map(a=>({...a,bank:1,id:++ids})), c=crew(env.actor.van(dir>0,dir>0?'#e6e2d8':'#7f9aa3'),car,path,l,{kind:'car',deck:[[-1.68,.4,.72,.9],[.4,1.45,.7,1.76]],v:8.2,dir,axle:1.05,twin:[env.actor.wagon(),old],half:1.75,slow:.45,size:[1.7,2.4,KERB],side:VAN}); if(c) mate(c,beam,beamM,()=>U.uNight.value>.02?1:0); if(c&&dir>0&&!T.shut) Object.assign(l[0],{path:VAN,dir:1,s:VAN.stops[0]-1,u:.5,gate:0,rest:0})}
      deal(all.filter(a=>!a.bus&&!a.van),6).forEach((l,i)=>{const c=crew(env.actor.car(['#e8e3d8','#d6a93f','#7f9aa3','#a34a3e','#5e6466','#f1efe9'][i]),car,path,l,{kind:'car',deck:[[-1.3,1,.76,1.54],[1,2.1,.86,.94],[-2.1,-1.3,.86,.94]],v:8.2,dir,axle:1.35,twin:[env.actor.rider(COAT[i],HAIR[i]),old],half:2.3,slow:.45,size:[1.9,2.5,KERB]}); if(c) mate(c,beam,beamM,()=>U.uNight.value>.02?1:0)});
      const c=crew(env.actor.bus(dir>0?'#5f8f7a':'#c98a3f'),car,path,all.filter(a=>a.bus),{kind:'car',depot,deck:[[-5.5,5.5,1.2,2.95]],v:8.2,dir,axle:3.4,twin:[env.actor.wagon(),old],half:5.7,slow:.45,size:[2.6,3.1,KERB]}); if(c){const b=beam.clone(); b.translate(3.5,0,0); mate(c,b,beamM,()=>U.uNight.value>.02?1:0)}
    }
    for(const [path,dir] of [[A2,-1],[B2,1]]) deal(spread(full(path),16,6),4).forEach((l,i)=>{if(env.FEST==='xmas'&&dir>0&&i===0) crew(env.actor.santa(),car,path,l.splice(2,1),{kind:'car',v:5.6,dir,axle:.55,twin:[env.actor.rider(COAT[5],HAIR[1]),old],half:1.7,slow:.6,size:[1,2.4,KERB]}); const c=crew(i<3?env.actor.moto():env.actor.bike(),car,path,l,{kind:'car',v:5.6,dir,axle:.55,twin:[env.actor.rider(COAT[(i+3)%6],HAIR[(i+2)%6]),old],half:1.7,bulk:.95,slow:.6,size:[1,2.4,KERB],side:i<3&&RIDE}); if(c&&i<3) l.forEach((a,j)=>Object.assign(a,{bank:1,id:++ids},dir>0&&j===1&&!T.full?{path:RIDE,dir:1,s:RIDE.leave+12+i*34,u:1,gate:0}:{})); if(c&&i<3){const b=beam.clone(); b.scale(.55,1,.45); b.translate(-.4,0,0); mate(c,b,beamM,()=>U.uNight.value>.02?1:0)}});
    const cloth=skin({WALK:'6.6'}), OUT=[['#5d6a72','#3f4448','#2f2b28'],['#d8cfbf','#4c5b68','#3a322c'],['#8c6f5c','#33363a','#2a2624'],['#74806a','#6b5f50','#55483c'],['#e6e1d6','#2f3133','#262322'],['#4f6f86','#8a7d6a','#3b2f28']];
    const brolly=['#3d4a55','#b8483c','#5c7d5a','#d9b452','#e8e4da','#4f7f86'];
    const F=[.35,-.35].map(q=>footpath(q,solid)); join(F[1],F[0],life.turn.walk); for(const [dir,path] of [[1,F[0]],[-1,F[1]]]) {deal(spread(full(path),9,2.2),6).forEach((l,i)=>{const c=crew(env.actor.walker(...OUT[i],false,env.FEST==='xmas'?['hat','scarf',''][(i+(dir>0?1:0))%3]:''),cloth,path,l,{kind:'walk',v:1.25,dir,axle:.35,phase:true,twin:[i%2?env.actor.folk(['#7a4f45','#5f6b52','#6f6a86'][i>>1],i!==3):env.actor.trooper(HAIR[i]),foot],half:.5,size:[.9,1.8]}); if(c) mate(c,env.actor.umbrella(brolly[(i+(dir>0?3:0))%6]),car,()=>life.rain).castShadow=true})}
    if(env.FIRE.length||env.FEST==='hallow'){                                          // 節日的隊伍走靠人行道的車道；同車道的車靠近隊伍就淡出，過了再出現（孤城那側的馬照走）；隊伍走進結界就不見
      const route=lane(4.25,4.1,4.75), at=q=>[{s:route.len*.35+q,rank:0}], glow=new THREE.PlaneGeometry(1,1,10,6); glow.rotateX(-PI/2); glow.translate(0,-KERB+.06,0); {const p=glow.attributes.position, c=[]; for(let i=0;i<p.count;i++){const a=Math.max(0,1-Math.hypot(p.getX(i),p.getZ(i))*2)**1.5*.42; c.push(a,a*.42,a*.2)} glow.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
      const show=(g,L,q,o={})=>{const c=crew(g,skin({WALK:'4.6',SWIM:L.toFixed(1)}),route,at(q).concat(...(o.more??[]).map(at)),{kind:'walk',v:.85,dir:-1,axle:Math.max(.5,L*.36),phase:true,bend:true,half:L/2}), l=glow.clone(); l.scale(L*2+2,1,5); mate(c,l,beamM,()=>U.uNight.value>.02?1:0); return c}, give=(lead,mid,half,on=()=>1)=>{for(const c of crews) if(c.path.ring===A1.ring||c.path.ring===A2.ring) c.show=a=>[A1,A2].includes(a.path??c.path)?1-(1-clamp((Math.abs(a.s-lead.s-mid)-half)/9,0,1))*on():1};
      if(env.FEST==='hallow'){                                    // 變裝遊行：牛頭馬面帶頭，南瓜車、骷髏、一跳一跳的殭屍、女巫、白布鬼；下午四點到晚上十一點多
        const P=env.actor.parade, open=()=>clamp((life.hour-15.6)/.3,0,1)*clamp((23.4-life.hour)/.3,0,1)*(1-now.rain), hop=new M4(), go=(n,axle,lit,L,o={})=>{const c=crew(P(n),skin({WALK:'4.8'}),route,L.flatMap(at),{kind:'walk',v:.75,dir:-1,axle,phase:true,show:open,...o}); if(lit){const l=glow.clone(); l.scale(lit,1,5); mate(c,l,beamM,()=>U.uNight.value>.02?1:0)} return c.list[0]};
        const lead=go(0,.5,0,[0]); go(1,1.1,8,[5.4]); go(2,.5,0,[10.6]); go(3,.3,0,[14.6,16,17.4,18.8,20.2],{pose:a=>hop.makeTranslation(0,Math.abs(Math.sin(U.uTime.value*3.2))*.26,0)}); go(4,.5,0,[23.4,38.6]); go(5,.5,0,[27.4]); go(6,.5,5,[31,34.6]); give(lead,19,27,open);
      }else if(env.FEST==='cny'){
      show(env.actor.lamps(),1,0); const [lead]=show(env.actor.fish(7,4),7,8.5).list; give(lead,11.5,32); show(env.actor.fish(4,2),4,17,{more:[23,29,35]}); show(env.actor.drum(),1.2,40);
      const sq=segs.findIndex(s=>s.w.id==='crowd'&&!s.c), ring=loop(Array.from({length:24},(_,i)=>{const a=i/12*PI; return new V(-9.4+Math.cos(a)*2.3,KERB+.05,5.5+Math.sin(a)*2).applyMatrix4(segs[sq].at)}),sq); ['#c8332b','#d99a2b'].forEach((c,i)=>crew(env.actor.lion(c),skin({WALK:'7.5',SWIM:'2.6'},null),ring,[{s:ring.len*i/2,rank:0}],{kind:'walk',v:1,dir:1,axle:.8,phase:true,bend:true}));
      const big=new THREE.InstancedMesh(env.actor.bigfish(),skin({SWIM:'10.'},null),1); big.setMatrixAt(0,mt.makeRotationY(-PI/2).setPosition(...env.hang)); big.frustumCulled=false; big.castShadow=true; segs.find(s=>s.w.id==='agkon'&&!s.c).obj.add(big);
      }else{                                                      // 媽祖遶境：蜈蚣陣開路，陣頭，神轎前留一段空地給鑽轎腳的人
        const go=(g,axle,lit,...q)=>{const c=crew(g,skin({WALK:'4.2',...(lit<0?{SWIM:'2.6'}:{})}),route,q.flatMap(at),{kind:'walk',v:.7,dir:-1,axle,phase:true,rock:axle===1.4}); if(lit>0){const l=glow.clone(); l.scale(lit,1,5); mate(c,l,beamM,()=>U.uNight.value>.02?1:0)} return c.list[0]}, A=env.actor;
        const lead=go(A.flags(),.5,5,0); go(A.centi('head'),.9,0,4); [0,1,2,3].forEach(i=>go(A.centi('body',i),.9,i%2?0:7,6.05+i*2.05,...(i<3?[14.25+i*2.05]:[]))); go(A.centi('tail'),.9,0,20.4); go(A.drum(),.5,0,24.4); go(A.guards(0),.5,5,28.4); go(A.goldlion(),.8,-1,32); go(A.guards(1),.5,5,35.6); go(A.gods(),.5,5,39.6); const front=go(A.parasol(),.5,0,42.8), god=go(A.sedan(),1.4,8,53), n=segs.findIndex(s=>s.w.id==='brush'&&s.c); go(A.faithful(),.5,5,61,65); give(lead,33,46);
        near=()=>{const [lo,hi]=route.span[n]; return god.s>lo-6&&god.s<hi+34};
        const down=[]; for(let s=(route.span[0]?.[1]??34)+16;s<route.len-14;s+=26) for(let i=0;i<5;i++) down.push({s:s+i*1.02,rank:0});
        ['#f1ece0','#c9868f','#7fa3bb'].forEach((c,i)=>crew(A.kneel(c),skin(),route,down.filter((_,j)=>j%3===i),{kind:'walk',v:0,dir:1,axle:.4,show:a=>{const t=clamp((a.s-front.s-1.5)/1.6,0,1)*clamp((god.s-a.s+3)/.8,0,1); a.off=(1-t)*-2.2; return t}}));   // 涼傘過了才從人行道出來跪下，神轎過去就起身
        const m=segs.findIndex(s=>s.w.id==='agkon'&&!s.c), [x,y,z,r]=env.STAGE, boards=loop(Array.from({length:16},(_,i)=>{const a=i/8*PI; const u=Math.cos(a)*2.2, v=Math.sin(a)*.8-1.5; return new V(x+u*Math.cos(r)+v*Math.sin(r),y+KERB,z-u*Math.sin(r)+v*Math.cos(r)).applyMatrix4(segs[m].at)}),m); [0,1,2].forEach(i=>crew(A.diva(i),skin({WALK:'2.4'},null),boards,[{s:boards.len*i/3,rank:0}],{kind:'walk',v:.4,dir:1,axle:.3,phase:true}));
      }
    }
    if(env.TRAD){                                                 // 天后宮遶境：繞著廟走，出廟埕、經康樂街、從廟後面回來
      const n=segs.findIndex(s=>s.w.id==='brush'&&s.c), {w,at}=segs[n], round=loop([[-12.5,1],[-12.5,-4],[-12.5,-9],[-11,-12],[-8.5,-12.8],[-2,-12.8],[4,-12.8],[6.1,-11.6],[6.7,-9],[6.7,-4],[6.7,1],[5.4,3.4],[3,4.1],[-3,4.1],[-9,4.1],[-11.6,3.2]].map(([x,z])=>new V(x+w.a*W-W/2,KERB+.05,z-w.turn*W/2).applyMatrix4(at)),n);
      for(const [k,s] of [['flags',50],['drum',46.8],['gods',43.6],['parasol',40.8],['sedan',36.9],['faithful',31.8]]) crew(env.actor[k](),skin({WALK:'4.2'},null),round,[{s,rank:0}],{kind:'walk',v:.7,dir:1,axle:k==='sedan'?1.4:.5,phase:true,rock:k==='sedan'})}
    // 壁上觀操場的跑者：第二圈跑道
    const bw=segs.findIndex(s=>s.w.id==='bench'&&!s.c), t=new M4().makeRotationY(-PI/2).setPosition(0,0,-53).premultiply(segs[bw].at), oval=Array.from({length:40},(_,i)=>{const a=i/40*PI*2, q=19.6, l=37-q; return new V(65.7-61+Math.sign(Math.cos(a))*l+Math.cos(a)*q,.66,83.75-30-Math.sin(a)*q).applyMatrix4(t)});
    crew(env.actor.walker('#b8483c','#33363a','#2f2b28',true),skin({WALK:'9.5'},null),loop(oval,bw),Array.from({length:9},(_,i)=>({s:i*23+R(-6,6),off:R(-.7,.7),rank:.2+i*.06})),{kind:'walk',v:3.1,dir:1,axle:.6,phase:true});
    if(['kong','grad'].includes(env.FEST)){                       // ΑΓΚΩΝ 廣場繞著草坪逛的人
      const m=segs.findIndex(s=>s.w.id==='agkon'&&!s.c), way=loop(env.STROLL.map(([x,z])=>new V(x,.2+KERB,z).applyMatrix4(segs[m].at)),m); [['#5d6a72','#3f4448','#2f2b28'],['#d8cfbf','#4c5b68','#3a322c'],['#b8483c','#33363a','#2a2624'],['#74806a','#6b5f50','#55483c']].forEach((c,i)=>crew(env.actor.walker(...c),skin({WALK:'4.4'},null),way,[{s:way.len*(i/4+.04*i),off:i%2?.4:-.4,rank:i*.2}],{kind:'walk',v:.62,dir:i%2?1:-1,axle:.4,phase:true}));
    }
    if(env.FEST==='kong'){                                        // 孔廟的六佾舞和雅樂：白天才有，傍晚和下雨時散場；座標同 street.js 的 kong
      const A=env.actor, spot=(X,Y,dx,dy)=>{const n=16, P=Array.from({length:n+1},(_,i)=>new V(X-61+dx*(i-8)*STEP,3.1+KERB,83.75-Y-dy*(i-8)*STEP).applyMatrix4(t)); return {X:P.map(v=>v.x),Y:P.map(v=>v.y),Z:P.map(v=>v.z),S:P.map(()=>bw),len:n*STEP,loop:true}};
      const show=a=>clamp((.41-U.uNight.value-a.rank*.1)/.04,0,1), put=(g,d,path,L,o={})=>{if(o.unison) g.setAttribute('phase',new THREE.InstancedBufferAttribute(new Float32Array(L.length),1)); return crew(g,skin(d,null),path,L.map(([off,back],i)=>({s:8*STEP,off,back,rank:i*.37%1})),{kind:'walk',v:0,dir:1,axle:STEP,phase:!o.unison,show,...o})};
      const YAW=[0,.75,0,-.75,0,0,1.5,0], BOW=[0,0,0,0,.34,0,0,0], turn=new M4(), bow=new M4(), grid=Array.from({length:36},(_,i)=>[(i%6-2.5)*1.3,(Math.floor(i/6)-2.5)*1.3]);
      put(A.yi(),{WALK:'1.35'},spot(68.2,124.2,0,1),grid,{unison:true,pose:a=>{const q=U.uTime.value/2.33, n=Math.floor(q), f=clamp((q-n)*2.4,0,1), e=f*f*(3-2*f), at=T=>mix(T[(n+7)%8],T[n%8],e); return turn.makeRotationY(at(YAW)*Math.sign(a.off)).multiply(bow.makeRotationZ(-at(BOW)))}});   // 東西兩半對稱轉身，最後一起行禮
      put(A.jie(),{},spot(68.2,128.6,0,1),[[-2.6,0],[2.6,0]]); put(A.striker(),{WALK:'2.7'},spot(68.2,129.9,0,1),[[-8.6,0],[-7.1,0],[7.1,0],[8.6,0],[-11.2,-2.4],[11.2,-2.4]]);
      for(const q of [-1,1]){put(A.zither(),{WALK:'3.1'},spot(68.2+q*7,123.1,-q,0),[[-2.5,0],[0,0],[2.5,0]]); put(A.piper(),{WALK:'1.35'},spot(68.2+q*8.9,123.1,-q,0),[-3.2,-1.6,0,1.6,3.2].map(o=>[o,0]))}
    }
    if(env.FEST==='hallow') for(const [dir,pref] of [[1,.2],[-1,-.5]]){const path=footpath(pref,solid); for(const i of [0,1]) crew(env.actor.treat(i),skin({WALK:'5.6'}),path,spread(path.len,26,20).map(a=>({...a,rank:a.rank*.5})),{kind:'walk',v:.72+i*.06,dir,axle:.4,phase:true,show:a=>clamp((life.hour-15.6-a.rank)/.15,0,1)*clamp((22-a.rank-life.hour)/.15,0,1)*(1-now.rain)*(a.s>path.span[0][1]+1?1:0)})}   // 討糖的小孩和大人
    if(env.FEST==='moon'){                                        // 中秋：傍晚到十點，大人帶著提燈籠的小孩；燈籠在地上照出一小圈光
      const pool=new THREE.PlaneGeometry(3.4,3.4,8,8); pool.rotateX(-PI/2); pool.translate(.2,.06,0); {const p=pool.attributes.position, c=[]; for(let i=0;i<p.count;i++){const a=Math.max(0,1-Math.hypot(p.getX(i)-.2,p.getZ(i))/1.6)**1.5*.4; c.push(a,a*.5,a*.2)} pool.setAttribute('color',new THREE.Float32BufferAttribute(c,3))}
      for(const [dir,pref] of [[1,.2],[-1,-.5]]){const path=footpath(pref,solid); for(const i of [0,1]) mate(crew(env.actor.lantern(i),skin({WALK:'5.6'}),path,spread(path.len,26,20).map(a=>({...a,rank:a.rank*.5})),{kind:'walk',v:.72+i*.06,dir,axle:.4,phase:true,show:a=>clamp((life.hour-17.9-a.rank)/.15,0,1)*clamp((22-a.rank-life.hour)/.15,0,1)*(1-now.rain)*(a.s>path.span[0][1]+1?1:0)}),pool,beamM,()=>U.uNight.value>.02?1:0)}
    }
    if(env.FEST==='qixi'){                                        // 七夕：人行道上牽手的情侶，下雨時共撐一把傘；天后宮前的孩子鑽過神桌再繞回來，男左女右
      const A=env.actor; [[1,.3],[-1,-.4]].forEach(([dir,pref],d)=>{const path=footpath(pref,solid); [0,1,2].forEach(i=>mate(crew(A.couple(i),skin({WALK:'5.2'}),path,spread(path.len,34,18).map(a=>({...a,rank:a.rank*.55})),{kind:'walk',v:.78+i*.05,dir,axle:.4,phase:true,show:a=>a.s>path.span[0][1]+1?1:0}),A.umbrella(brolly[(i*2+d)%6]).scale(1.35,1,1.35),car,()=>life.rain).castShadow=true)});
      const n=segs.findIndex(s=>s.w.id==='brush'&&s.c), {w,at,obj}=segs[n], [x,z]=env.RITE, o=new V(x+w.a*W-W/2,.05,z-w.turn*W/2), open=()=>clamp((life.hour-7.5)/.3,0,1)*clamp((21.5-life.hour)/.3,0,1)*(1-now.rain), kin=new THREE.Mesh(A.rite(),skin({},null)); kin.castShadow=kin.receiveShadow=true; kin.position.copy(o); obj.add(kin); life.kin=()=>{const s=open(); kin.visible=s>.01; kin.scale.y=Math.max(s,.01)};
      for(const [q,c] of [[1,'#c4242a'],[-1,'#d9577f']]){const ring=loop([[0,-2.3],[0,-1.2],[0,0],[0,1.2],[0,2.3],[.8,3],[1.7,2.6],[2,1.3],[2.1,0],[2,-1.3],[1.6,-2.5],[.8,-2.9]].map(([a,b])=>new V(o.x+q*a,KERB+.05,o.z+b).applyMatrix4(at)),n), u=a=>a.s%ring.len, down=a=>clamp((u(a)-.7)/.12,0,1)*clamp((4.2-u(a))/.12,0,1), bow=new M4(), list=()=>[0,1,2].map(i=>({s:ring.len*(i/3+(q<0?1/6:0)),rank:0})), way={kind:'walk',v:.5,dir:1,axle:.25,phase:true};
        crew(A.scholar(c),skin({WALK:'5.'},null),ring,list(),{...way,pose:a=>bow.makeRotationZ(-.7*Math.max(ease(u(a),.1,.75)*(u(a)<2?1:0),(1-ease(u(a),4.15,4.8))*(u(a)>2?1:0))),show:a=>(1-down(a))*open()*.94}); crew(A.crawler(c),skin({WALK:'5.'},null),ring,list(),{...way,show:a=>down(a)*open()*.94})}
    }
    if(env.FEST==='eve'){                                         // 跨年：晚上人行道多出來的人拿螢光棒和氣球；天亮前後坐在路邊和廣場等日出，面向太陽升起的方向
      const A=env.actor, late=a=>{const h=life.hour, H=h>12?h-24:h; return clamp((H+5.6-a.rank)/.2,0,1)*clamp((1.7+a.rank-H)/.3,0,1)*(a.s>path.span[0][1]+1?1:0)}; let path;
      for(const [dir,pref] of [[1,.2],[-1,-.5]]){path=footpath(pref,solid); const mine=path; [{stick:'#8fe3ff'},'#f6f1e4',{stick:'#ffd36a'},'#e2b04a',{stick:'#ff8fb8'},''].forEach((f,i)=>crew(A.walker(...OUT[(i*5+(dir>0?1:3))%6],false,f),skin({WALK:'5.4'}),mine,spread(mine.len,30,16),{kind:'walk',v:.8+i*.05,dir,axle:.35,phase:true,show:late}))}
      const E=new V(-.14,0,-.99).normalize(), side=new V(-E.z,0,E.x), dawn=a=>{const h=life.hour; return clamp((h-4.7-a.rank*.4)/.12,0,1)*clamp((7.6+a.rank*.5-h)/.15,0,1)*(1-now.rain)}, group=(id,x,y,z,n,g)=>{const q=segs.findIndex(s=>s.w.id===id&&!s.c), o=new V(x,y+KERB,z).applyMatrix4(segs[q].at), P=Array.from({length:9},(_,i)=>o.clone().addScaledVector(E,(i-4)*STEP)), line={X:P.map(v=>v.x),Y:P.map(v=>v.y),Z:P.map(v=>v.z),S:P.map(()=>q),len:8*STEP,loop:true}; crew(g,skin({},null),line,Array.from({length:n},(_,i)=>({s:4*STEP,off:(i-(n-1)/2)*.78,back:(i%2)*.25,rank:rnd()*.6})),{kind:'walk',v:0,dir:1,axle:STEP,show:dawn})}, C2=['#b8483c','#5f7f86','#d2a13f','#8c6f5c'];
      [[-60,4.4,3],[-43,5.4,4],[-72,5,2],[-28,5,3]].forEach(([x,z,n],i)=>{group('bench',x,.1,z,n,A.watcher(C2[i])); if(i%2) group('bench',x+1.2,.1,z+1.8,1,A.looker())}); [[700,566,4],[722,540,3],[842,512,3],[870,486,2]].forEach(([X,Y,n],i)=>{const [x,z]=env.plaza(X,Y); group('agkon',x,i?.15:.2,z,n,A.watcher(C2[3-i])); if(i>1) group('agkon',x+1.4,.15,z+1.6,1,A.looker())});
    }
    // 鴿群：三群，沿著屋頂上方繞街區飛（深色，淺背景上才看得到）
    const roof=[...L0.map(o=>new V(o.x,(o.w.top??10)+22,o.z)),...L0.filter(o=>o.w.id==='agkon').map(o=>new V(o.x,70,o.z)),...[...L0].reverse().filter((_,i)=>i%2).map(o=>{const v=new V(0,0,W/2+34).applyMatrix4(frameOf(o)); v.y=26; return v})];
    const sky=loop(roof,-1), wing=skin({FLAP:1},null);
    const free=skin({},null); troop=life.troop=window.SCOUTS.troop(THREE,{home:segs[0].obj,parts:env.actor.scout(),skin,hair:HAIR.slice(0,5),dark:U.uNight});
    [[0,9],[.36,7],[.7,11]].forEach(([f,n],q)=>crew(env.actor.bird(),wing,sky,Array.from({length:n},(_,i)=>{const e=Math.ceil(i/2)*(i%2?1:-1); return {s:sky.len*f,off:e*1.5+R(-.5,.5),back:-Math.abs(e)*1.3+R(-.5,.5),y:R(-.8,.8)+q,rank:0,bank:1}}),{kind:'bird',v:8.5+q*.6,dir:1,axle:3,phase:true}));
    // 去海邊的路（coast.js 的 life.turn.port）：車從圓環過四草大橋到港口，繞一圈回來。shortcut: 自己繞圈，不和大街的車流匯流；要匯流得先做路口的讓車
    const port=loop(life.turn.port,-1), lit=beamM.clone(), night=()=>(lit.opacity=beamM.opacity,U.uNight.value>.02?1:0), there=()=>life.rise, along=(n,q)=>Array.from({length:n},(_,i)=>({s:port.len*((i+q)/n+R(-.03,.03)),off:q?1.5:-.25,bank:1,rank:i/n*.9})); lit.clippingPlanes=null; port.ring={hold:1,paths:[port]};
    deal(along(9,0),4).forEach((l,i)=>mate(crew(env.actor.car(['#f1efe9','#d6a93f','#4f7f86','#a34a3e'][i]),free,port,l,{kind:'car',deck:[[-1.3,1,.76,1.54],[1,2.1,.86,.94],[-2.1,-1.3,.86,.94]],v:7.6,dir:1,axle:1.35,half:2.3,show:there}),beam,lit,night));
    deal(along(6,.5),2).forEach((l,i)=>{const c=crew(i?env.actor.bike():env.actor.moto(),free,port,l,{kind:'car',v:4.8,dir:1,axle:.55,half:1.7,show:there}); if(!i){const b=beam.clone(); b.scale(.55,1,.45); b.translate(-.4,0,0); mate(c,b,lit,night)}});
    for(const [q,P] of life.turn.quay.entries()){const path=loop(P,-1); deal(spread(path.len,26,9),3).forEach((l,i)=>crew(env.actor.walker(...OUT[(i*2+q)%6]),skin({WALK:'6.6'},null),path,l.map(a=>({...a,bank:0})),{kind:'walk',v:1.2,dir:1,axle:.3,phase:true,show:there}))}
    {const path=loop(life.turn.lanes,-1); deal(spread(path.len,14,3.4),6).forEach((l,i)=>crew(env.actor.walker(...OUT[i]),skin({WALK:'6.2'},null),path,l.map(a=>({...a,bank:0})),{kind:'walk',v:1.05,dir:1,axle:.3,phase:true,show:there,feet:true}))}   // 巷弄裡逛街的人
    T.bikes.forEach((M,n)=>{const P=trip({P:M,slow:1.9,wide:.26,one:n?undefined:T.one}), N=5+n; if(!n){P.foe=RIDE; RIDE.foe=P} P.merge=T.merge[n]&&[closest(P,T.merge[n][0]),...T.merge[n][1]]; deal(Array.from({length:N},(_,i)=>({s:P.len*(i+R(-.2,.2))/N,rank:i/N*.9,bank:1,u:1,id:++ids})),2).forEach((l,i)=>crew(env.actor.bike(['#4f7f86','#d9b452','#b8483c','#e3ddd0'][n*2+i]),free,P,l,{kind:'car',v:1.9,dir:1,axle:.52,half:.85,show:there}))});   // 巷弄裡的腳踏車
  }

  // ---- 光暈與雨 ----
  const view={value:1}, glare=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{...U,uZoom:view},vertexShader:'attribute vec3 tint; attribute float size; varying vec3 c; uniform float uZoom,uMist,uWet; void main(){c=tint; vec4 p=modelViewMatrix*vec4(position,1.); p.z+=.6; gl_Position=projectionMatrix*p; gl_PointSize=min(size*2.*uZoom/gl_Position.w*(1.+uMist*1.1+uWet*.4),420.);}',
    fragmentShader:'varying vec3 c; uniform float uNight; void main(){float d=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(c*(d*d*.55+pow(d,7.)*.8)*uNight,1.); }'});
  const halos=(T,list)=>{if(!list.length) return; const g=new THREE.BufferGeometry(), f=(n,k,fn)=>g.setAttribute(n,new THREE.Float32BufferAttribute(list.flatMap(fn),k)); f('position',3,h=>h.slice(0,3)); f('size',1,h=>[h[3]]); f('tint',3,h=>C(h[4]).toArray()); const o=new THREE.Points(g,glare); o.frustumCulled=false; T.obj.add(o)};
  const drops=new THREE.BufferGeometry(), N=2200; {const p=new Float32Array(N*6), e=new Float32Array(N*2); for(let i=0;i<N;i++){const a=[rnd(),rnd(),rnd()]; p.set(a,i*6); p.set(a,i*6+3); e[i*2+1]=1} drops.setAttribute('position',new THREE.BufferAttribute(p,3)); drops.setAttribute('end',new THREE.BufferAttribute(e,1))}
  const rainM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:U.uTime,uC:{value:new V()},uB:{value:100},uA:{value:0},uSkyC:U.uSkyC},   // 雨絲的疏密和長短跟著畫面範圍走，遠看近看都像雨
    vertexShader:'attribute float end; uniform float uTime,uB; uniform vec3 uC; varying float a; void main(){vec3 s=position; float v=1.25+s.x*.35; s.y=fract(s.y-uTime*v); vec3 p=(s-.5)*uB*vec3(2.,1.3,2.); p.y+=uB*.45; p+=vec3(.13,1.,.05)*end*uB*(.03+.025*s.z)-vec3(.13,0.,.05)*(1.-s.y)*uB*-1.; a=(1.-end)*.75+.1; p+=uC; if(p.y<0.) a=0.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:'uniform float uA; uniform vec3 uSkyC; varying float a; void main(){gl_FragColor=vec4(mix(uSkyC,vec3(1.),.55),a*uA); }'});
  const flakes=env.FEST==='xmas'?(()=>{                          // 飄雪：只下到結界，孤城那邊沒有
    const g=new THREE.BufferGeometry(), n=2400, p=new Float32Array(n*3), f=x=>x-Math.floor(x); for(let i=0;i<n;i++) p.set([f(i*.7548777),f(i*.5698403),f(i*.3819660+i*i*.0137)],i*3); g.setAttribute('position',new THREE.BufferAttribute(p,3));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:U.uTime,uC:rainM.uniforms.uC,uB:rainM.uniforms.uB,uA:{value:0},uGate:HERE.x,uPx:{value:1}},
      vertexShader:'uniform float uTime,uB,uPx,uA; uniform vec3 uC; uniform vec2 uGate; varying float a; void main(){vec3 s=position; s.y=fract(s.y-uTime*(.035+s.x*.02)); vec3 p=(s-.5)*uB*vec3(2.,1.3,2.); p.y+=uB*.45; p.xz+=vec2(sin(uTime*.7+s.z*40.),cos(uTime*.5+s.x*40.))*uB*.012; p+=uC; a=uA*smoothstep(0.,.08,s.y)*max(step(uGate.x,p.x),step(p.x,uGate.x-60.))*step(0.,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize=(2.6+4.6*fract(s.x*7.3+s.z*3.1))*uPx;}',
      fragmentShader:'varying float a; void main(){float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,1.,1.,a*smoothstep(1.,.25,d)); if(gl_FragColor.a<.01) discard;}'});
    const o=new THREE.Points(g,m); o.frustumCulled=false; o.renderOrder=5; scene.add(o); return o})():null;
  // 鞭炮和煙火。農曆新年的晚上三處輪流放，媽祖誕辰只有廟埕、沒有煙火；鞭炮一串燒 8 秒、一輪 30 秒，火光、紙屑和煙都由著色器從時間算出來
  const EVE=env.FEST==='eve', SLOW=.03, past=()=>life.hour>12?life.hour-24:life.hour;   // 跨年：零點前後鐘走得慢，SLOW＝每秒幾小時；past()＝離零點幾小時
  const party=env.FIRE.length||EVE?(()=>{
    const mul={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}, rand=n=>new THREE.Float32BufferAttribute(Float32Array.from({length:n*4},()=>rnd()),4), N=46, LAP=30, BURN=8;
    const points=(n,o,m)=>{const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(n*3),3)); g.setAttribute('r',rand(n)); const p=new THREE.Points(g,m); p.frustumCulled=false; p.renderOrder=5; o.add(p); return m.uniforms};
    // 蜂炮：每 24 個點是一支沖天炮和它的尾巴，從炮城兩面斜射出去，最後炸一下；其餘的點是煙
    const ROCKETS=`uniform float uB,uZoom; uniform vec3 uA,uD; attribute vec4 r; varying vec4 c; float h1(float n){return fract(sin(n*12.989+4.1)*43758.5);} void main(){
        float id=floor(float(gl_VertexID)/24.), j=float(gl_VertexID)-id*24., q=h1(id+.3)<.5?-1.:1., s=0.; vec3 o=uA+uD*h1(id+.7)+vec3(q*.55,h1(id+.9)*2.1,0.), p=o; c=vec4(0.);
        if(id<1000.){float life=.55+h1(id+.2)*.75, t0=uB-h1(id)*${BURN}., t=t0-j*.006, k=t0/life, e=.12+h1(id+.4)*1.05, sp=17.+h1(id+.5)*13.;
          if(t>0.&&k<1.12){t=min(t,life); p=o+vec3(q*cos(e),sin(e),(h1(id+.6)-.5)*1.1)*sp*(1.-exp(-1.7*t))/1.7-vec3(0.,2.2*t*t,0.)+.22*sin(vec3(t*31.,t*27.,t*23.)+id)*t;
            float f=1.-j/24.; if(k<1.){s=.07+.13*f; c=vec4(mix(vec3(1.,.36,.06),vec3(1.,.86,.5),f*f)*f,0.);} else if(j<1.){s=.9; c=vec4(vec3(1.,.85,.6),0.);}}}
        else{float t=uB-r.x*${BURN}., k=t/5., a=r.y*6.283; if(t>0.&&k<1.){p=uA+uD*r.z+vec3(cos(a)*(.6+t*.9),.6+r.w*1.6+t*(.35+r.w*.5),sin(a)*(.6+t*.9)); s=1.5+t*1.1; float d=.2*smoothstep(0.,.1,k)*smoothstep(1.,.3,k); c=vec4(mix(vec3(.62,.56,.52),vec3(1.,.58,.28),exp(-t*1.1))*d*.7,d);}}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=s>0.?max(s*uZoom/gl_Position.w,1.6):0.;}`;
    const pops=env.FIRE.map((f,i)=>{const g=segs.find(s=>s.w.id===f.id&&!!s.c===!!f.c), obj=g.obj, o=f.c?new V(g.w.a*W-W/2,0,-g.w.turn*W/2):new V(), a=new V(...f.a).add(o), b=new V(...f.b).add(o), d=b.clone().sub(a), m=new THREE.Mesh(env.actor.crackers(N),skin({},null)); m.castShadow=true; if(f.fort) m.scale.setScalar(0); else{ m.position.copy(a); m.quaternion.setFromUnitVectors(new V(1,0,0),d.clone().normalize()); m.scale.set(d.length(),1,1); obj.add(m)}
      const u=points(f.fort?24400:1100,obj,new THREE.ShaderMaterial({...mul,uniforms:{uB:{value:99},uZoom:view,uA:{value:a},uD:{value:d}},vertexShader:f.fort?ROCKETS:`attribute vec4 r; uniform float uB,uZoom; uniform vec3 uA,uD; varying vec4 c; void main(){
        float kind=r.w<.52?0.:r.w<.82?1.:2., b=floor(r.x*${N}.)/${N}., t=uB-b*${BURN}.-r.y*.12, life=kind<1.?.42:kind<2.?1.5:4.6, k=t/life, a=fract(r.y*61.)*6.283, e=fract(r.z*37.); vec3 v=vec3(cos(a)*(.4+e),.5+fract(r.x*91.)*1.4,sin(a)*(.4+e)), p=uA+uD*b; float s;
        if(kind<1.){p+=v*2.6*k*vec3(1.,.8,1.); s=.26*(1.-k)+1.7*step(.8,e)*step(k,.35); c=vec4(mix(vec3(1.,.96,.8),vec3(1.,.55,.16),k)*(1.-k*k),0.);}
        else if(kind<2.){p+=v*vec3(1.5,2.4,1.5)*t-vec3(0.,2.6*t*t,0.); p.y=max(p.y,uA.y-.1); s=.09; c=vec4(vec3(.62,.07,.07)*(.45+.55*exp(-t)),1.)*smoothstep(1.,.7,k);}
        else{p+=vec3(v.x*.5*t+.35*t,.3+t*(.45+e*.4),v.z*.5*t); s=1.+t*.75; float o=.26*smoothstep(0.,.12,k)*smoothstep(1.,.3,k); c=vec4(mix(vec3(.62,.58,.56),vec3(1.,.6,.32),exp(-t*2.))*o*.62,o);}
        if(t<0.||k>1.){s=0.; c=vec4(0.);} gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=s>0.?max(s*uZoom/gl_Position.w,1.5):0.;}`,
        fragmentShader:'varying vec4 c; void main(){float d=1.-length(gl_PointCoord-.5)*2.; if(d<0.) discard; gl_FragColor=c*smoothstep(0.,.7,d);}'})); return {obj,m,u,mid:a.clone().add(b).multiplyScalar(.5),hot:f.fort?1.5:1,t:LAP-3-i*LAP/3,on:false}});
    // 煙火：每塊作品上空各一發，輪流升空；孤城沒有
    const boom={value:0}, sky2=segs.filter(s=>(env.FEST==='cny'||EVE&&s.w.id!=='anemoi')&&!s.c&&s.w.id!=='cube').flatMap((s,i)=>EVE?[0,1,2,3,4].map(j=>[s,j*14+14-(j*2.6+i*(j?.65:.15))]):[[s,i*4.3+1]]).map(([s,off])=>points(900,s.obj,new THREE.ShaderMaterial({...mul,uniforms:{uTime:EVE?boom:U.uTime,uZoom:view,uOn:{value:0},uOff:{value:off},uH:{value:(s.w.top??10)+(EVE?33:21)},uR:{value:s.w.n>2?20:14},uPx:{value:Math.min(devicePixelRatio,2)}},vertexShader:`attribute vec4 r; uniform float uTime,uZoom,uOn,uOff,uH,uR,uPx; varying vec4 c; float h1(float n){return fract(sin(n*12.989)*43758.5);} void main(){
        float q=(uTime+uOff)/14., n=floor(q)+uOff*7., t=fract(q)*14., a=h1(n), lag=floor(r.w*5.)/5.; vec3 o=vec3((a-.5)*22.,uH+h1(n+3.)*5.,(h1(n+5.)-.5)*16.), p; float z=r.x*2.-1., f=r.y*6.283, l=sqrt(1.-z*z), al, s=.6; vec3 d=vec3(cos(f)*l,z,sin(f)*l)*(.86+.14*r.z);
        vec3 k=${EVE?'a<.35?vec3(1.,.8,.42):a<.6?vec3(.55,.8,1.):a<.8?vec3(1.,.5,.62):vec3(1.,.95,.86)':'a<.3?vec3(1.,.74,.34):a<.55?vec3(1.,.3,.2):a<.9?vec3(1.,.86,.72):vec3(.5,.95,.72)'};
        if(t<1.3){float u=t-r.w*.35; p=o-vec3(0.,(1.3-u)*(1.3-u)*17.,0.); al=step(r.z,.05)*step(0.,u)*(1.-r.w)*.9; k=vec3(1.,.72,.4); s=.4;}
        else{float u=t-1.3-lag*.3; p=o+d*uR*(1.-exp(-2.4*u))-vec3(0.,1.1*u*u,0.); al=step(0.,u)*smoothstep(2.9,1.1,u)*(1.-lag*.8)*(.72+.28*sin(uTime*22.+r.z*90.)); k=mix(vec3(1.),k,smoothstep(0.,.35,u)); if(r.z>.72) k=mix(k,vec3(1.,.82,.5),.8);}
        al*=uOn*step(${EVE?'-1.':'.25'},h1(n+9.))*step(fract(r.x*97.),max(.1,uR*uR*uZoom*uZoom/(2400.*uPx*uPx)));   // 畫面小的時候少放幾點，才不會糊成一團白
        c=vec4(k*al,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=al>.004?max(s*uZoom/gl_Position.w,3.4*uPx):0.;}`,
        fragmentShader:'varying vec4 c; void main(){float d=1.-length(gl_PointCoord-.5)*2.; if(d<0.) discard; gl_FragColor=c*smoothstep(0.,.6,d);}'})));
    const show=EVE?eve():null;
    return dt=>{const dark=clamp((U.uNight.value-.6)/.3,0,1)*(1-now.rain), H=past(); boom.value=H/SLOW; for(const u of sky2) u.uOn.value=EVE?dark*(H>=0?1-ease(H,.72,.8):0):dark; show?.(dark,H);
      pops.forEach((p,i)=>{p.t+=dt; if(p.t>=LAP){p.t%=LAP; p.on=dark>.5||near()&&now.rain<.5} const t=p.on?p.t:99, left=t<LAP?Math.floor(clamp(t/BURN,0,1)*N)*144:0; p.u.uB.value=t; p.m.geometry.setDrawRange(left,1e9); p.m.visible=left<N*144;
        const w=U.uPop.value[i].set(p.mid.x,p.mid.y,p.mid.z,1).applyMatrix4(p.obj.matrixWorld); w.w=t<BURN?(1.2+rnd()*2.6)*p.hot:0})};
  })():null;
  // 跨年的空拍機和鐘：空拍機升空排出舊年份，零點變成新的一年，煙火放完變成標誌的 A；鐘從 23:15 開始，每 4.2 秒敲一次，光從廟埕往外散
  function eve(){
    const DIGIT=['M5 0C8 0 10 3 10 8s-2 8-5 8-5-3-5-8 2-8 5-8z','M2 3L6 0V16','M0 4C0 1.5 2 0 5 0s5 1.6 5 4.3C10 8.5 3 11 0 16H10','M.5 2.5C1.5 .8 3 0 5 0c3 0 4.6 1.6 4.6 3.8S7.8 7.6 4.4 7.6c3.6 0 5.6 1.5 5.6 4.2S8 16 5 16c-2.4 0-4-.9-5-2.8','M7.5 16V0L0 11H10','M9 0H1.5L1 7C2 6.2 3.4 5.8 5 5.8c3 0 5 1.9 5 5S8 16 4.8 16C2.6 16 1 15.2 0 13.6','M8.6 1.2C4 .2 0 4 0 10.6 0 14 2 16 5 16s5-2 5-5-2-4.8-5-4.8S.4 8 .1 10','M0 0H10L3.6 16','M5 7.5C2.4 7.5 .8 6 .8 3.8S2.4 0 5 0s4.2 1.6 4.2 3.8S7.6 7.5 5 7.5zC2 7.5 0 9.2 0 11.8S2 16 5 16s5-1.6 5-4.2S8 7.5 5 7.5z','M1.4 14.8C6 15.8 10 12 10 5.4 10 2 8 0 5 0S0 2 0 5s2 4.8 5 4.8S9.6 8 9.9 6'];
    const N=240, path=d=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path'); p.setAttribute('d',d); return p}, dots=(P,put)=>{const L=P.map(p=>p.getTotalLength()), all=L.reduce((a,b)=>a+b); let left=N; const out=P.flatMap((p,i)=>{const n=i<P.length-1?Math.round(N*L[i]/all):left; left-=n; return Array.from({length:n},(_,j)=>{const q=p.getPointAtLength((j+.5)/n*L[i]); return put(q.x,q.y,i)})}); return out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).flat()};
    const d=new Date(), Y=d.getFullYear()+(d.getMonth()>5?1:0), year=y=>dots([...String(y)].map(c=>path(DIGIT[c])),(x,y,i)=>[(x+i*15-27.5)*1.2,(8-y)*1.2]), mark=[...document.querySelectorAll('#home path')].map(p=>path(p.getAttribute('d')));
    const g=new THREE.BufferGeometry(), put=(n,a,k)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,k)); put('position',Array.from({length:N},(_,i)=>[(i%24-11.5)*.9,-72+Math.floor(i/24)*.7,0]).flat(),3); put('a',year(Y-1),2); put('b',year(Y),2); put('c',dots(mark,(x,y)=>[x*.13,(140-y)*.13]),2); put('r',Array.from({length:N},()=>rnd()),1);
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:U.uTime,uZoom:view,uF:{value:0},uO:{value:0},uPx:{value:Math.min(devicePixelRatio,2)}},vertexShader:`attribute vec2 a,b,c; attribute float r; uniform float uTime,uZoom,uF,uO,uPx; varying vec3 k; float at(float i){return smoothstep(0.,1.,clamp((uF-i)*1.5-r*.5,0.,1.));}
      void main(){float t=at(0.), u=at(1.), v=at(2.); vec2 p=mix(mix(mix(position.xy,a,t),b,u),c,v)+vec2(sin(uTime*1.1+r*40.),cos(uTime*.9+r*60.))*.13; vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.); q.xy+=p; gl_Position=projectionMatrix*q; gl_PointSize=max(1.5*uZoom/gl_Position.w,3.6*uPx); k=mix(mix(vec3(.72,.88,1.),vec3(1.,.82,.5),u),vec3(1.,.98,.94),v)*uO*(.86+.14*sin(uTime*3.+r*50.));}`,
      fragmentShader:'varying vec3 k; void main(){float d=1.-length(gl_PointCoord-.5)*2.; if(d<0.) discard; gl_FragColor=vec4(k*(smoothstep(.45,.8,d)+d*d*.5),1.);}'}), fleet=new THREE.Points(g,m); fleet.frustumCulled=false; fleet.renderOrder=6; fleet.position.set(0,74,0); segs.find(s=>s.w.id==='anemoi'&&!s.c).obj.add(fleet);
    const yard=segs.find(s=>s.w.id==='brush'&&s.c), log=new THREE.Mesh(env.actor.log(),skin({},null)), [x,z]=env.BELL, o=new V(x+yard.w.a*W-W/2,1.75,z-yard.w.turn*W/2), GAP=4.2; log.castShadow=true; yard.obj.add(log);
    return (dark,H)=>{
      m.uniforms.uF.value=ease(H,-.8,-.6)+ease(H,0,.07)+ease(H,.84,1); m.uniforms.uO.value=dark*ease(H,-.8,-.76)*(1-ease(H,1.42,1.6)); fleet.visible=m.uniforms.uO.value>.01;
      const T=(H+.75)/SLOW, n=clamp(Math.floor(T/GAP),-1,6), on=T>-GAP&&T<GAP*8?1-now.rain:0, u=T<GAP*6?(T/GAP%1+1)%1:clamp(T/GAP-6,0,1), swing=on?(u<.55||n===6?.28*Math.exp(-u*7)*Math.abs(Math.cos(u*18)):.95*ease(u,.55,.9)*(1-ease(u,.92,1))):.25; log.position.copy(o); log.position.z+=.55+swing;
      yard.obj.localToWorld(p0.copy(o)); U.uBell.value.set(p0.x,p0.z,HERE.x.value.x); const ring=i=>{const t=T-i*GAP; return i<0||t<0||t>9?[0,0]:[t*15,1.7*dark*on*Math.max(0,1-t/8)**1.6]}; U.uRing2.value.set(...ring(n),...ring(n-1)); if(T<0) U.uRing2.value.set(0,0,0,0);
    };
  }
  const rain=new THREE.LineSegments(drops,rainM); rain.frustumCulled=false; rain.visible=false; rain.renderOrder=5; scene.add(rain);

  // ---- 天空：時刻表，中間線性內插 ----
  const KEY=[ // 時刻, 上方背景, 下方背景, 日月光色, 強度, 天光, 地面反光, 天光強度
    [0,'#0b101a','#1a2231','#a9bdf0',.5,'#5a78b4','#14161c',.5],[4.6,'#0e1522','#222c3f','#a9bdf0',.5,'#5a78b4','#14161c',.5],[5.5,'#46587a','#a48f92','#ffb48a',0,'#8799bd','#2c2b30',.7],[6.5,'#b9c0c9','#efcfb0','#ffbf8c',1.5,'#d5dbe6','#6c625a',.95],
    [8.2,'#dedddb','#dedddb','#fff3e2',2.1,'#ffffff','#8f8a83',1.25],[15.6,'#dedddb','#dedddb','#fff3e2',2.1,'#ffffff','#8f8a83',1.25],[17.1,'#d9cbbd','#f0cfa2','#ffc07a',2.1,'#efe2d6','#85705c',1],[18,'#8f7f9a','#e2a07e','#ff9a63',1.6,'#c0adc2','#5d4b4c',.9],[18.6,'#4a4c70','#8f6f86','#ff8f5c',0,'#7f83ad','#2c2832',.6],[19.5,'#141b2b','#2a3247','#a9bdf0',.45,'#5a78b4','#16181f',.5],[24,'#0b101a','#1a2231','#a9bdf0',.5,'#5a78b4','#14161c',.5]
  ].map(k=>k.map(v=>typeof v==='string'?C(v):v));
  const WEATHER={clear:{},cloud:{cloud:.8,over:.42},rain:{over:1,wet:1,mist:.13,rain:1},fog:{over:.6,mist:1.02}}, now={cloud:0,over:0,wet:0,mist:0,rain:0}, S=KEY[0].map(v=>v.isColor?v.clone():v), grey=C(), tmp=C();
  const back=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:C()},b:{value:C()}},vertexShader:'varying float y; void main(){y=uv.y; gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:'uniform vec3 a,b; varying float y; void main(){gl_FragColor=vec4(mix(b,a,smoothstep(0.,1.,y)),1.);\n#include <colorspace_fragment>\n}'})); back.frustumCulled=false; back.renderOrder=-1000; scene.add(back);
  // ---- 太陽和月亮：畫在所有東西後面。看全景時掛在島後面的海平線上，舞劍獅的視角裡就在真正的方向；MOONS 是月海的位置和大小（正面朝上） ----
  const MOONS=[[-.27,.45,.3],[.2,.42,.2],[.36,.12,.25],[.66,.3,.12],[.58,-.1,.16],[.42,-.24,.11],[-.62,.14,.28],[-.45,-.08,.24],[-.52,-.36,.13],[-.2,-.32,.21]];
  const disc=(size,R,frag,o)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uA:{value:new V()},uAt:{value:new THREE.Vector2()},uSize:{value:new THREE.Vector2(...size)},uR:{value:R},uFar:{value:0},uClip:{value:-99},uO:{value:0},uLow:{value:0},...o},vertexShader:'uniform vec3 uA; uniform vec2 uAt,uSize; uniform float uR,uFar; varying vec2 v; void main(){v=position.xy*uSize; vec4 c=viewMatrix*vec4(uA,1.); gl_Position=projectionMatrix*vec4(c.xy+uAt+v*uR,mix(-1700.,c.z,uFar),1.);}',
    fragmentShader:'uniform float uO,uLow,uClip; varying vec2 v;\n'+frag})); m.frustumCulled=false; m.renderOrder=-400; m.visible=false; scene.add(m); return m};
  const moonOf=R=>disc([3,3],R,`uniform vec3 uLit; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main(){float r=length(v), d=smoothstep(1.,1.-fwidth(r)*1.6,r), s=0., l=smoothstep(-.14,.03,dot(vec3(v,sqrt(max(0.,1.-r*r))),uLit)), up=smoothstep(uClip-.03,uClip+.05,v.y), full=.5+.5*uLit.z; vec2 q=v+(vec2(n(v*5.),n(v*5.+9.))-.5)*.22; ${MOONS.map(([x,y,a])=>`s=max(s,smoothstep(${(a*1.15).toFixed(3)},${(a*.6).toFixed(3)},distance(q,vec2(${x.toFixed(2)},${y.toFixed(2)}))));`).join(' ')}
        vec3 k=mix(vec3(1.,.95,.84),vec3(.56,.5,.42),s*.66+.1*n(v*9.)); k+=.1*smoothstep(.16,.02,distance(v,vec2(-.1,-.7))); k*=mix(vec3(1.),vec3(1.,.74,.46),uLow); float g=(r>1.?1.:0.)*pow(max(0.,1.-(r-1.)/2.),3.2)*.3*mix(.35,1.,full);
        gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n gl_FragColor=vec4((gl_FragColor.rgb*d*mix(.13,1.,l)+mix(vec3(.62,.7,.86),vec3(.9,.62,.36),uLow)*g*(1.-d))*uO,d*uO*mix(.3,1.,l))*up;}`,{uLit:{value:new V(0,0,1)}});
  const orb={sun:disc([34,7],13,`uniform vec3 uC; void main(){float r=length(v), d=smoothstep(1.,1.-fwidth(r)*1.6,r), y=v.y-uClip, up=smoothstep(-.03,.05,y); vec3 k=mix(vec3(1.,.95,.8),mix(vec3(1.,.8,.5),vec3(1.,.47,.24),smoothstep(.9,-1.,v.y)),uLow);
        float g=pow(max(0.,1.-max(0.,r-1.)/5.),3.)*.36, band=exp(-max(y,0.)/1.7)*exp(-v.x*v.x/260.)*.4*uLow; gl_FragColor=vec4((k*d+uC*(g+band)*(1.-d))*uO,d*uO)*up;}`,{uC:{value:C()}}),moon:moonOf(10),s:{alt:0,up:0,sun:false},m:{f:0,up:0}};
  const PHASE=clamp((((Date.now()/864e5-10962.76)/29.530588)%1+1)%1,.05,.95)*2*PI, LUNE=(1-Math.cos(PHASE))/2; orb.moon.material.uniforms.uLit.value.set(Math.sin(PHASE)*.94,Math.sin(PHASE)*.34,-Math.cos(PHASE)); if(env.FEST==='moon') orb.moon.material.uniforms.uLit.value.set(0,0,1);   // 當天真正的月相（2000/1/6 是新月）。shortcut: 每晚都升起來，不照月相算月出月落；要天文準確時再改
  let isle=null, islets=[];   // 本島的外接圓 [x,z,半徑]：海平線切著這個圓，轉的時候才不會跟島忽近忽遠
  const skyline=(bx,bz,t)=>isle?Math.max(isle[0]*bx+isle[1]*bz+isle[2],...islets.map(p=>p[0]*bx+p[1]*bz+15))+110*clamp(t,0,9)**5:0;   // 海平線在鏡頭前方多遠；越往下俯視退得越遠，最後整個畫面都是海
  function heaven(cam,eye){                                    // 依鏡頭把日月擺好，順便告訴海面：海平線在哪、倒影往哪邊
    cam.updateMatrixWorld(); const e=cam.matrixWorld.elements, l=Math.hypot(e[8],e[10])||1, bx=-e[8]/l, bz=-e[10]/l, rx=-bz, rz=bx, {s,m}=orb, on=eye?1:life.sea, D=1200;
    const [cx,cz,wide]=isle??[0,0,1], mid=cx*rx+cz*rz, horizon=skyline(bx,bz,e[9]/l)+(eye?0:60*(1-life.rise));   // 海平線只看鏡頭的角度，不看時間：白天也看得到天，黃昏才不會突然冒出一片天空（使用者 2026-12-27 指正）；拆開方塊時島比較大，退遠一點，畫面上緣才不會只露出一條細邊
    const put=(o,R,x,y,deg,size)=>{const u=o.material.uniforms; u.uFar.value=eye?1:0; if(eye){const a=Math.atan2(SUN.z,SUN.x), q=THREE.MathUtils.degToRad(deg); u.uA.value.set(Math.cos(a)*Math.cos(q),Math.sin(q),Math.sin(a)*Math.cos(q)).multiplyScalar(D).add(eye.position); u.uAt.value.set(0,0); u.uR.value=D*Math.tan(THREE.MathUtils.degToRad(size)); u.uClip.value=-deg/size} else{u.uA.value.set(rx*x+bx*horizon,-2.6,rz*x+bz*horizon); u.uAt.value.set(0,y); u.uR.value=R; u.uClip.value=-y/R}
      o.visible=u.uO.value>.01; if(eye) U.uGl.value.set(eye.position.x,eye.position.z,Math.cos(Math.atan2(SUN.z,SUN.x)),Math.sin(Math.atan2(SUN.z,SUN.x))); else U.uGl.value.set(u.uA.value.x,u.uA.value.z,-bx,-bz); return ease(y,-1.2*R,-.2*R)*u.uO.value};
    U.uGlC.value.setScalar(0); if(eye) U.uGlW.value.set(1.5,.06,320); else U.uGlW.value.set(11,.2,75); orb.sun.visible=orb.moon.visible=false;
    if(s.sun){const u=orb.sun.material.uniforms; u.uO.value=s.up*on; u.uLow.value=s.low; u.uC.value.copy(S[3]).convertLinearToSRGB(); const g=put(orb.sun,13,mid+wide*mix(-.5,.5,ease((life.hour-5.5)/13.1,.25,.75)),-16+s.alt*145,-3+55*s.alt,2.2); U.uGlC.value.set(S[3].r,S[3].g,S[3].b).multiplyScalar(1.5*g*s.low)}
    else if(m.up>.01){const u=orb.moon.material.uniforms, big=!!full, a=Math.sin(PI*m.f); u.uO.value=m.up*on; u.uLow.value=1-ease(a,.05,.5); const g=put(orb.moon,big?22:10,mid+wide*mix(-.45,.45,m.f),big?-26+42*a**.6:-12+36*a**.6,5+20*a,big?3:1.9); U.uGlC.value.set(.42,.5,.66).multiplyScalar(.75*g*(big?1:.35+.65*LUNE))}
    if(full) full.visible=!eye&&full.material.uniforms.uO.value>.01; U.uHor.value.set(bx,bz,horizon,eye?0:1);
  }
  // 中秋的滿月大一號。看全景時從海平線升起；選了作品、沒有海平線時，從壁上觀後方升起、落到 ΑΓΚΩΝ 後方
  const full=env.FEST==='moon'?moonOf(22):null, night5=h=>{const H=h>12?h-24:h, f=clamp((H+5.9)/11.5,0,1); return {f,up:ease(H,-5.9,-5.4)*(1-ease(H,5,5.6))*(1-now.over)*(1-now.mist*.5)}};
  const rise=({f,up})=>{const u=full.material.uniforms; segs.find(s=>s.w.id==='bench'&&!s.c).obj.getWorldPosition(u.uA.value); u.uAt.value.set(mix(-30,80,f),mix(-20,55,life.sea)+Math.sin(PI*f)**.7*mix(125,78,life.sea)); u.uO.value=up*(1-life.sea); u.uLow.value=1-ease(Math.sin(PI*f),.05,.6)};
  // 烤肉的煙；SMOKE 要等街景建好才有，所以在 start 才做
  const smoke=()=>env.SMOKE.forEach(s=>{const g=segs.find(q=>q.w.id===s.id&&!!q.c===s.c), N=16, b=new THREE.BufferGeometry(), o=s.c?[g.w.a*W-W/2,0,-g.w.turn*W/2]:[0,0,0]; b.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:N},()=>s.p.map((v,i)=>v+o[i])).flat(),3)); b.setAttribute('r',new THREE.Float32BufferAttribute(Array.from({length:N*2},(_,i)=>i%2?rnd():(i/2+rnd())/N),2));
    const m=new THREE.Points(b,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uTime:U.uTime,uNight:U.uNight,uWet:U.uWet,uZoom:view},vertexShader:`attribute vec2 r; uniform float uTime,uNight,uWet,uZoom; varying vec4 c; void main(){float t=fract(uTime*.2+r.x), a=r.y*6.283; vec3 p=position+vec3(cos(a+t*2.)*.3*t+.7*t*t,3.4*t,sin(a+t*2.)*.3*t-.3*t*t); float o=.55*smoothstep(0.,.1,t)*pow(1.-t,1.3)*(1.-uWet); vec3 k=mix(vec3(.93,.92,.9),mix(vec3(.46,.48,.56),vec3(.86,.55,.36),exp(-t*3.)),uNight); c=vec4(k*o,o); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=max((.3+1.5*t)*uZoom/gl_Position.w,1.);}`,
      fragmentShader:'varying vec4 c; void main(){float d=1.-length(gl_PointCoord-.5)*2.; if(d<0.) discard; gl_FragColor=c*smoothstep(0.,.7,d);}'})); m.frustumCulled=false; m.renderOrder=5; g.obj.add(m)});
  // 節日裡只在某段時間出現的人；toss 是往上丟的學士帽
  const stage=[], extras=()=>env.CAST.forEach(q=>{const g=segs.find(s=>s.w.id===q.id&&!!s.c===q.c), m=new THREE.InstancedMesh(q.g,skin(q.walk?{WALK:q.walk}:{},null),q.at.length); if(q.walk) q.g.setAttribute('phase',new THREE.InstancedBufferAttribute(Float32Array.from(q.at,()=>rnd()*6.28),1)); q.at.forEach((a,i)=>m.setMatrixAt(i,a)); if(q.c) m.position.set(g.w.a*W-W/2,0,-g.w.turn*W/2); m.castShadow=m.receiveShadow=true; m.frustumCulled=false; g.obj.add(m); stage.push({...q,m,r:q.at.map(()=>[rnd(),rnd(),rnd()])})});
  function act(){for(const q of stage){const s=clamp((life.hour-q.h[0])/.2,0,1)*clamp((q.h[1]-life.hour)/.2,0,1)*(1-now.rain); q.m.visible=s>.01; q.m.scale.y=Math.max(s,.01);
    if(q.toss&&q.m.visible){const T=U.uTime.value%8; q.at.forEach((a,i)=>{const [u,v,w]=q.r[i], up=7.6+u*2.4, t=T-v*.4, f=t/(up/4.9); ms.copy(a); if(f>0&&f<1){const y=up*t-4.9*t*t, d=Math.sin(PI*f)*.7; ms.multiply(mt.makeTranslation((w-.5)*d,y,(u-.5)*d)).multiply(mt.makeRotationX(Math.sin(PI*f)*(v-.5)*5)).multiply(mt.makeRotationY(f*PI*2*(w>.5?1:-1)))} q.m.setMatrixAt(i,ms)}); q.m.instanceMatrix.needsUpdate=true}}}
  // 鳳凰花瓣：每棵樹 26 片，搖搖晃晃掉到人行道上；同一塊的樹合成一批
  const petals=()=>{for(const g of segs){const L=env.PETAL.filter(q=>q.id===g.w.id&&q.c===!!g.c); if(!L.length) continue; const N=26, o=g.c?[g.w.a*W-W/2,0,-g.w.turn*W/2]:[0,0,0], b=new THREE.BufferGeometry(); b.setAttribute('position',new THREE.Float32BufferAttribute(L.flatMap(q=>Array.from({length:N},()=>{const a=rnd()*6.28, d=q.r*Math.sqrt(rnd()); return [q.p[0]+o[0]+Math.cos(a)*d,q.p[1],q.p[2]+o[2]+Math.sin(a)*d]})).flat(),3)); b.setAttribute('r',new THREE.Float32BufferAttribute(Array.from({length:L.length*N*2},()=>rnd()),2));
    const m=new THREE.Points(b,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:U.uTime,uNight:U.uNight,uWet:U.uWet,uZoom:view},vertexShader:`attribute vec2 r; uniform float uTime,uNight,uWet,uZoom; varying vec4 c; void main(){float t=fract(uTime*(.09+.04*r.y)+r.x), q=uTime*1.7+r.x*40.; vec3 p=vec3(position.x+sin(q)*.35+t*.6,mix(position.y,.1,t),position.z+cos(q*.8)*.3); c=vec4(mix(vec3(.72,.07,.02),vec3(.92,.24,.05),r.y)*mix(1.,.22,uNight),smoothstep(0.,.05,t)*smoothstep(1.,.96,t)*(1.-uWet*.6)*min(1.,uZoom*.09)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=max(.17*uZoom/gl_Position.w*(.65+.35*abs(sin(q*1.6))),1.5);}`,
      fragmentShader:'varying vec4 c; void main(){vec2 q=gl_PointCoord-.5; if(length(q*vec2(1.,1.5))>.5) discard; gl_FragColor=c;\n#include <colorspace_fragment>\n}'})); m.frustumCulled=false; m.renderOrder=5; g.obj.add(m)}};
  const tmpV=new V(), AIR=[C('#a3c5d6'),C('#e6eeee')];
  function sky(dt,snap){
    const h=life.hour, w=WEATHER[life.weather]; for(const k in now){const to=w[k]??0; now[k]=snap?to:mix(now[k],to,1-Math.exp(-dt*(k==='wet'&&to<now[k]?.35:1.4)))}   // 地面乾得比較慢
    let i=0; while(KEY[i+1][0]<h&&i<KEY.length-2) i++; const a=KEY[i], b=KEY[i+1], t=clamp((h-a[0])/(b[0]-a[0]),0,1); a.forEach((v,j)=>{if(v.isColor) S[j].lerpColors(v,b[j],t); else S[j]=mix(v,b[j],t)});
    const night=h>12?ease(h,17.7,18.9):1-ease(h,5.1,6.2), o=now.over, lum=.35+.65*(1-night);
    grey.set('#a3adb6').multiplyScalar(mix(.62,.05,night)); S[1].lerp(grey,o*.8); S[2].lerp(tmp.copy(grey).multiplyScalar(1.12),o*.72); S[5].lerp(tmp.set('#c4d0da').multiplyScalar(lum),o*.7);
    sun.color.copy(S[3]); sun.intensity=S[4]*(1-.86*o); hemi.color.copy(S[5]); hemi.groundColor.copy(S[6]); hemi.intensity=S[7]*(1-.12*o);
    // 太陽從左後方的海面升起、繞過正面、落到右後方的海面，中間幾小時照著作品的正面；日落後換成月光，從島後面照過來
    const f=(h-5.5)/13.1, day=f>0&&f<1, M=orb.m=night5(h), alt=day?Math.sin(PI*f):0; orb.s={sun:day,alt,low:day?1-ease(alt,.3,.62):0,up:day?(1-now.over*.96)*(1-now.mist*.6):0}; const edge=ease(f,0,.07)*(1-ease(f,.93,1)); if(full) rise(M);   // edge：日出日落那一刻，海面的霞光慢慢亮、慢慢暗，不要跳
    if(day){const q=THREE.MathUtils.degToRad(mix(196,36,f)+66*(1-ease(f,0,.25))-41*ease(f,.75,1)), e=THREE.MathUtils.degToRad(5+47*alt**.85); SUN.set(Math.cos(q)*Math.cos(e),Math.sin(e),Math.sin(q)*Math.cos(e)); hemi.intensity*=1+.3*orb.s.low*edge}
    else{SUN.set(.82*.5,.8,-.57*.5).add(tmpV.set(.57,0,.82).multiplyScalar(mix(-.45,.5,M.f))).normalize(); const k=full?1:.35*LUNE; sun.intensity*=1+1.1*k*M.up; hemi.intensity*=1+.35*Math.max(k,.5)*M.up} SUN.multiplyScalar(420);
    U.uTint.value.set(S[2].r,S[2].g,S[2].b,orb.s.low*(1-night*.6)*(1-o*.8)*edge);
    U.uNight.value=Math.max(night,now.wet*.42,o*.2); U.uLate.value=EVE&&h<4?.85*ease(h,1.2,2.8):h>12?(EVE?0:ease(h,22.6,24)*.5):h<4?.5+.35*ease(h,0,2.5):.85*(1-ease(h,4,5.4)); U.uWet.value=now.wet; U.uMist.value=now.mist*(1-.25*night); U.uCloud.value=now.cloud*(1-night*.6);
    U.uMistC.value.copy(S[1]).lerp(S[2],.55).lerp(tmp.set('#dfe5ea').multiplyScalar(mix(.9,.12,night)),.55); U.uSkyC.value.copy(S[1]).lerp(tmp.set('#dfe5ea').multiplyScalar(mix(.7,.16,night)),.5);
    const u=back.material.uniforms, blue=life.sea*ease(h,6.2,8.6)*(1-ease(h,15,17.1))*(1-o*.9)*(1-now.mist); u.a.value.copy(S[1]).lerp(AIR[0],blue); u.b.value.copy(S[2]).lerp(AIR[1],blue); for(const c of [u.a.value,u.b.value]) c.lerp(U.uMistC.value,life.sea*Math.min(now.mist,1));   // 看全景和走在島上時，白天的天是淡藍色；起霧時跟霧同色；選了作品是展示用的素色背景
    rainM.uniforms.uA.value=now.rain*mix(.62,.34,night); rain.visible=now.rain>.01&&!life.under; life.rain=now.rain; if(flakes){flakes.material.uniforms.uA.value=(1-now.rain)*.95; flakes.visible=now.rain<.98&&!life.under} life.beam.opacity=clamp(U.uNight.value*1.15-.1,0,1);
    const late=EVE&&(h>22||h<3)?(h>22?1:1-ease(h,1.4,3)*.7):h>22?1-ease(h,22,24)*.7:h<6.5?.3+.7*ease(h,5,6.5):1; few.car=late*(1-.2*now.wet); few.walk=late*(1-.45*now.rain)*(1-night*.25); few.bird=(1-ease(night,.1,.5))*(1-ease(now.rain,.1,.5));
    for(const [m,e] of own) m.envMapIntensity=e*mix(1,.16,night)*(1-.3*o);
    // 網頁文字跟著背景換深淺：上半部和下半部各自挑，黃昏時上下深淺差很多；紅線看不清楚時改用文字色
    const css=document.documentElement.style; [[S[1],S[2],.1,''],[S[2],S[1],.06,'2']].forEach(([a,b,t,n])=>{
      tmp.copy(a).lerp(b,t); const l=tmp.r*.2126+tmp.g*.7152+tmp.b*.0722, dark=l<.18, bg='#'+tmp.getHexString(); if(bg===life.bg[n]) return; life.bg[n]=bg;
      const ink=dark?(l>.08?'#ffffff':'#f6f4ef'):l<.28?'#000000':'#1d1c1b';
      for(const [k,v] of Object.entries({bg,ink,soft:dark?(l>.045?ink:'#c5c4c6'):l<.6?ink:'#55524e',cs:dark?'dark':'light'})) css.setProperty('--'+k+n,v)})
  }

  const life={
    decks(x,z){const out=[]; for(const c of crews) if(c.deck) for(const a of c.list) if(a.at&&a.at.k>.6&&(a.at.x-x)**2+(a.at.z-z)**2<196) out.push(a.at); return out},   // 附近的車在哪：貓可以跳上車頂
    rise:0,sea:0,rim:null,guest,time:()=>U.uTime.value,dark:()=>U.uNight.value,gate:()=>HERE.x.value.x,skin:(d,away)=>skin(d,away===null?null:away?THERE:HERE),   // rise：島在的時候月亮要升到樹林後面更高的地方，才不會被擋住；sea：看得到海和天的程度，選了作品是 0；rim：島的外圍，算海平線用
    hour:15.4,weather:'clear',live:true,rain:0,wings:1.2,bg:{},tile,dress,survey:(m,s)=>survey(m,segs.find(q=>q.obj===s).at),
    start(){people(); smoke(); extras(); petals(); life.moved(); sky(0,true); walk(0)},
    light(T,list,halo=[]){T.lights.push(...list); halos(T,halo)},
    relight(){for(const T of tiles) T.done=false},   // 顯示卡的資料掉了，網格要重算（算完只留在顯示卡上）
    bake(){const T=tiles.find(t=>!t.done); if(!T) return false; T.done=true; bake(T); return true},   // 一次算一塊，畫面才不會卡住
    moved(gap=0){for(const T of tiles){T.obj.updateMatrixWorld(); T.u.uInv.value.copy(T.obj.matrixWorld).invert()} for(const s of segs){s.d.multiplyMatrices(s.obj.matrixWorld,s.inv); s.k=s.obj.scale.x} const cut=gap>.3||segs.some(s=>s.k<.95); for(const s of segs) s.cut=cut; part(gap)},
    set(o){Object.assign(life,o); sky(0,o.snap)},
    step(dt){if(life.live){U.uTime.value+=dt; const h=life.hour; life.hour=(h+dt*(EVE&&(h>23.15||h<1.65)?SLOW:h>6&&h<18.8?.105:h>18.8&&h<23?.07:.16))%24; walk(dt)} sky(dt); party?.(life.live?dt:0)},   // 一天約 4 分鐘：白天 2 分鐘、入夜 1 分鐘，深夜快轉
    refresh:()=>walk(0), settled:()=>{const w=WEATHER[life.weather]; return Object.keys(now).every(k=>Math.abs(now[k]-(w[k]??0))<.01)},
    shore(rim,far){islets=far; const m=[0,1].map(i=>{const v=rim.map(p=>p[i]); return (Math.min(...v)+Math.max(...v))/2}); isle=[...m,Math.max(...rim.map(p=>Math.hypot(p[0]-m[0],p[1]-m[1])))]}, skyline,
    frame(zoom,target,r,dpr,eye,cam){heaven(cam,eye); view.value=zoom*dpr; life.wings=eye?1:clamp(13/zoom,1.2,3.2);   // 鳥太小，拉遠時放大才看得到
      rainM.uniforms.uC.value.copy(target).setY(0); rainM.uniforms.uB.value=r; if(flakes) flakes.material.uniforms.uPx.value=dpr}
  };
  return life;
};
