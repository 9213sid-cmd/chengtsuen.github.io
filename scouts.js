// 調查兵團的立體機動。每個人各自隨機挑勾點，先把那一段的受力算完（重力、鋼索只能拉不能推、捲線、噴氣、空氣阻力），不會撞到東西才照著飛；偶爾落在屋頂或岩石上停一下。座標是孤城方塊的，公尺、秒
window.SCOUTS=(()=>{
  const G=9.8, DT=1/60, N=80, C=.5, HIP=.9, X0=-20, BOX=[-21,16.2,-19,18.5], PI=Math.PI, {hypot,min,max,floor,abs,sin,cos,atan2,sqrt,exp}=Math, clamp=(v,a,b)=>min(b,max(a,v)), ease=(v,a,b)=>{v=clamp((v-a)/(b-a),0,1); return v*v*(3-2*v)};

  // 場地：每半公尺記最高的地方；wide 是往外 75 公分內最高的（身體不能擦到），perch 是站得住、離邊緣兩公尺半內的平頂，tips 是釘得住鋼索的高處邊緣
  function field(home){
    const h=new Float32Array(N*N), tip=new Map(), put=(x,y,z,firm)=>{const i=floor((x-X0)/C), j=floor((z-X0)/C); if(i<0||j<0||i>=N||j>=N) return; if(y>h[j*N+i]) h[j*N+i]=y; if(firm&&y>5.6){const k=floor(x/1.2)+','+floor(z/1.2)+','+floor(y/2.4), t=tip.get(k); if(!t||t[1]<y) tip.set(k,[x,y,z])}};
    for(const o of home.children){const p=o.geometry?.attributes.position, ix=o.geometry?.index, w=o.position; if(!o.isMesh||o.isInstancedMesh||!o.visible||p.count<8) continue; o.geometry.computeBoundingBox(); if(o.geometry.boundingBox.max.y<1) continue; const firm=p.count>99;   // 玻璃盒會擋路，但釘不住
      const at=i=>{const q=ix?ix.getX(i):i; return [p.getX(q)+w.x,p.getY(q)+w.y,p.getZ(q)+w.z]}; for(let i=0,n=ix?ix.count:p.count;i<n;i+=3){const [a,b,c]=[at(i),at(i+1),at(i+2)]; if(max(a[1],b[1],c[1])<.6) continue; const m=Math.ceil(max(hypot(a[0]-b[0],a[2]-b[2]),hypot(a[0]-c[0],a[2]-c[2]),hypot(b[0]-c[0],b[2]-c[2]))/.4)||1; for(let u=0;u<=m;u++) for(let v=0;v<=m-u;v++){const r=u/m, s=v/m, t=1-r-s; put(a[0]*t+b[0]*r+c[0]*s,a[1]*t+b[1]*r+c[1]*s,a[2]*t+b[2]*r+c[2]*s,firm)}}}
    return land(h,[...tip.values()]);
  }
  function land(h,tips){
    const open=new Uint8Array(N*N), Q=[0]; for(let q;Q.length;){q=Q.pop(); if(open[q]||h[q]>4) continue; open[q]=1; const i=q%N, j=floor(q/N); if(i) Q.push(q-1); if(i<N-1) Q.push(q+1); if(j) Q.push(q-N); if(j<N-1) Q.push(q+N)}   // 模型外面的空地；屋頂上的洞不算
    const wide=new Float32Array(N*N), perch=[], out=(i,j,y,d)=>{const q=clamp(j,0,N-1)*N+clamp(i,0,N-1); return open[q]&&h[q]<y-d}; for(let j=0;j<N;j++) for(let i=0;i<N;i++){let a=0,b=1e9; for(let u=-2;u<=2;u++) for(let v=-2;v<=2;v++) if(u*u+v*v<5){const q=h[clamp(j+v,0,N-1)*N+clamp(i+u,0,N-1)]; a=max(a,q); b=min(b,q)} wide[j*N+i]=a; let n=0; for(let u=-5;u<=5;u++) for(let v=-5;v<=5;v++) if(out(i+u,j+v,b,2)) n++; if(b>4.5&&a-b<.4&&n>8&&i>8&&i<69&&j>6&&j<72) perch.push(j*N+i)}
    const edge=tips.filter(([x,y,z])=>{const i=floor((x-X0)/C), j=floor((z-X0)/C); let n=0; for(let u=-2;u<=2;u++) for(let v=-2;v<=2;v++) if(out(i+u,j+v,y,2.2)) n++; return n>3}); const flat=new Uint8Array(N*N); for(const q of perch) flat[q]=1; const id=(x,z)=>clamp(floor((z-X0)/C),0,N-1)*N+clamp(floor((x-X0)/C),0,N-1); return {h,wide,flat,perch,open,tips:edge,id,top:(x,z)=>h[id(x,z)]};
  }

  // 飛一段：先往下掉、鋼索射出去，拉緊後擺盪和捲線，往上時放開，再飛到下一次要出手。回傳每一步的位置、速度、受力；會撞到就回傳 null
  function fly(F,S,c){
    let [x,y,z]=S.p, [vx,vy,vz]=c.jump??S.v, clear=!c.jump, L=0, w=0, ta=0, tr=0, held=0, i=0, kicks=0, last=-99; const hits=[]; const [A,B]=c.hook, mx=(A[0]+B[0])/2, my=(A[1]+B[1])/2, mz=(A[2]+B[2])/2, out=[]; ta=c.wait+hypot(x-mx,y-my,z-mz)/65;
    for(;i<330;i++){
      const t=i*DT; let fx,fy,fz, sp=hypot(vx,vy,vz), vh=hypot(vx,vz)||1e-6, puff=0; fx=-vx*sp*.009; fy=-vy*sp*.009; fz=-vz*sp*.009;
      if(!held&&t>=ta){held=1; L=hypot(x-mx,y-my,z-mz); if(L<3.5||L>17||my<y-1.6||!sight(F,x,y,z,mx,my,mz)) return null}
      if(held===1){
        if(t<ta+c.burn){const u=vh>1?1/vh:0; fx+=vx*u*c.gas; fz+=vz*u*c.gas; fy+=c.gas*.35; puff=1} fx+=-vz/vh*c.side; fz+=vx/vh*c.side; if(vy<-1&&y+vy*.5<(z>8.6?4.4:3.4)){fy+=c.save; puff=1}
      }else if(!held&&!c.jump&&vy<-1){fy+=c.lift; puff=c.lift?1:0
      }else if(held===2&&t<tr+c.kick){fx+=vx/vh*4; fz+=vz/vh*4; fy+=11; puff=1}
      if(clear&&(held===1||vy>-2||y<7)){const u=x+vx*.4, v=z+vz*.4; if(F.wide[F.id(u,v)]>y+vy*.4-1.2){const n=away(F,x,y,z,4)??away(F,u,y,v,4); if(n){fx+=n[0]*c.dodge; fz+=n[1]*c.dodge; fy+=c.dodge*.5; puff=1}}}   // 快撞到了：往旁邊噴氣
      vx+=fx*DT; vy+=(fy-G)*DT; vz+=fz*DT;
      if(held===1){                                               // 鋼索：比繩長還遠時才往勾點拉；捲線慢慢加速，馬達最多出 3 個 G
        w=min(c.reel,w+13*DT); L=max(2,L-w*DT); const X=mx-x-vx*DT, Y=my-y-vy*DT, Z=mz-z-vz*DT, d=hypot(X,Y,Z), e=d-L; if(e>0){const a=min(e/DT,29*DT), k=a/d; vx+=X*k; vy+=Y*k; vz+=Z*k; fx+=X*k/DT; fy+=Y*k/DT; fz+=Z*k/DT; if(a<e/DT) L=d-a*DT}
        const d2=hypot(mx-x,my-y,mz-z), up=atan2(vy,hypot(vx,vz)); const cut=t>ta+2.6||i%6===0&&!sight(F,x,y,z,mx,my,mz); if(cut&&t<ta+.25) return null; if(cut||t>ta+.4&&(up>c.angle||d2<2.6)){if(vy<(y>7?-2:.5)) return null; held=2; tr=t}   // 盪上來、拉到勾點旁、或鋼索快碰到牆：放開
      }
      x+=vx*DT; y+=vy*DT; z+=vz*DT; out.push(x,y,z,vx,vy,vz,fx,fy,fz,puff); if(x<BOX[0]||x>BOX[1]||z<BOX[2]||z>BOX[3]||hypot(vx,vy,vz)>15.5) return null;
      const q=F.id(x,z), roof=F.wide[q]; if(!clear){if(y-HIP<F.h[q]-.05) return null; if(y-1.9>roof) clear=true}
      else if(y-1.1<roof){
        const n=y+.3<roof&&kicks<2&&i>last+12?away(F,x,y,z):null, vn=n?vx*n[0]+vz*n[1]:0;                    // 靠到牆：腳踩著牆蹬開，順勢往上
        if(n&&vn<.2&&vn>-7.5){const k=c.push-vn; vx+=n[0]*k; vz+=n[1]*k; vy+=max(0,min(2.2,2.6-vy)); kicks++; last=i; hits.push([i,...n]); L=hypot(x-mx,y-my,z-mz)+.4; continue}
        if(i<last+12&&kicks&&y-.2>F.h[q]) continue;
        if(held!==2||!F.flat[q]||vy>0||vy<-8||vh>6.5||t<tr+.3) return null; if(y-HIP<=F.h[q]+.02){out[out.length-9]=y=F.h[q]+HIP; return {out,n:i+1,ta,tr,hits,hook:c.hook,land:true,p:[x,y,z],v:[vx,vy,vz]}}}
      if(y<(z>10.5?3.5:z>8.6?2.9:2.1)) return null;                          // 路上有騎馬的人，要飛高一點
      if(held===2&&t>tr+.42&&vy<c.sink) return y+vy*.4>5&&vy>-7?{out,n:i+1,ta,tr,hits,hook:c.hook,p:[x,y,z],v:[vx,vy,vz]}:null;
    } return null;
  }
  // 牆在哪個方向：附近比腳高的格子，往反方向推
  const away=(F,x,y,z,R=3)=>{let a=0,b=0; for(let u=-R;u<=R;u++) for(let v=-R;v<=R;v++) if(F.top(x+u*C,z+v*C)>y-1.1){const d=u*u+v*v||1; a-=u/d; b-=v/d} const l=hypot(a,b); return l>.05?[a/l,b/l]:null};
  const brink=(F,x,z)=>{let a=0,b=0; for(let u=-6;u<=6;u++) for(let v=-6;v<=6;v++) if((u||v)&&F.open[F.id(x+u*C,z+v*C)]){const d=u*u+v*v; a+=u/d; b+=v/d} return [a,b]};   // 往屋簷外跳的方向
  const sight=(F,x,y,z,a,b,c)=>{for(let i=1;i<=9;i++){const t=i*.088; if(y+(b-y)*t<F.top(x+(a-x)*t,z+(c-z)*t)-.25) return false} return true};

  // 一個人：正在做的這一段 now、已經挑好的下一段 next。每一幀試幾種，挑最好的
  class Scout{
    constructor(F,mates,rnd,wait){Object.assign(this,{F,mates,rnd,t:0,air:0,yaw:rnd()*6.28,next:null,good:0,tries:0,last:[],lost:0}); let q, k=40; do q=F.perch[floor(rnd()*F.perch.length)]; while(--k&&mates.some(m=>hypot(X0+(q%N+.5)*C-m.now.p[0],X0+(floor(q/N)+.5)*C-m.now.p[2])<5)); const x=X0+(q%N+.5)*C, z=X0+(floor(q/N)+.5)*C; this.now=this.rest([x,F.h[q]+HIP,z],[0,0,0],wait)}
    rest([x,y,z],v,dur){const X=x+v[0]*.1, Z=z+v[2]*.1, p=[X,this.F.top(X,Z)+HIP,Z], a=this.yaw, b=a+(this.rnd()-.5)*2.6; return {rest:true,p,v:[0,0,0],hit:v,slip:[x-X,y-p[1],z-Z],n:dur/DT,from:a,to:b,turn:.5+this.rnd()*max(0,dur-1.6)}}
    guess(){
      const {F,rnd}=this, S=this.now, [x,y,z]=S.p, any=()=>F.tips[floor(rnd()*F.tips.length)], c={wait:rnd()*(S.rest?1.1:.7),reel:[0,0,2,4,6,8][floor(rnd()*6)],gas:[0,0,6,10,13][floor(rnd()*5)],burn:.2+rnd()*.35,side:(rnd()-.5)*9,push:2+rnd()*2.5,dodge:5+rnd()*10,angle:.12+rnd()*.75,kick:rnd()<.35?.12+rnd()*.2:0,sink:-.2-rnd()*3.6,lift:rnd()<.5?0:5+rnd()*6,save:6+rnd()*10};
      if(S.rest){const e=S.edge??=brink(F,x,z), h=atan2(e[1],e[0])+(rnd()-.5)*2, s=3.5+rnd()*3.5; c.jump=[cos(h)*s,2.4+rnd()*1.8,sin(h)*s]}
      const v=c.jump??S.v, t=c.wait+.12, X=x+v[0]*t, Y=y+v[1]*t-G/2*t*t, Z=z+v[2]*t; let a,b; for(let i=0;i<9;i++){a=any(); const d=hypot(a[0]-X,a[1]-Y,a[2]-Z); if(d>4&&d<16&&a[1]>Y-1&&sight(F,X,Y,Z,...a)&&((a[0]-X)*v[0]+(a[2]-Z)*v[2]>-d*hypot(v[0],v[2])*(S.rest?1:.3))) break; a=null} if(!a) return null;
      b=a; for(let i=0;i<9;i++){const q=any(), e=hypot(q[0]-a[0],q[1]-a[1],q[2]-a[2]); if(e>.7&&e<3.2){b=q; break}}   // 兩條鋼索釘在相鄰的兩處
      c.hook=(b[0]-X)*-(a[2]-Z)+(b[2]-Z)*(a[0]-X)>0?[a,b]:[b,a]; return c;
    }
    look(k){
      if(this.good>14) return; const S=this.now, start=this.air+(S.n-this.t/DT)*DT; let once=0; for(;k--;){this.tries++; const c=this.guess(), r=c&&fly(this.F,S,c); if(!r) continue; if(c.jump) r.face=atan2(-c.jump[2],c.jump[0]); if(this.mates.some(m=>m!==this&&this.near(m,r))) continue;
        const dead=!r.land&&!this.onward(r); if(dead&&(this.good||once++)) continue; if(!dead) this.good++; const len=hypot(r.p[0]-S.p[0],r.p[2]-S.p[2]), far=this.last.reduce((n,p)=>min(n,hypot(p[0]-r.p[0],p[1]-r.p[1],p[2]-r.p[2])),9); r.score=(dead?-20-this.save(r).bad*9:0)+this.rnd()*1.6+far*.16+len*.05+(r.land?this.air<9?-9:this.air>16?1.5:0:0); r.flip=r.n*DT-r.tr>.72&&this.rnd()<.3?(this.rnd()<.5?1:2)*(this.rnd()<.5?-1:1):0; if(!this.next||r.score>this.next.score) this.next=r}
    }
    // 飛完這一段，後面還接得下去嗎
    onward(r){const old=this.now; this.now=r; let ok=false; for(let i=0;i<60&&!ok;i++){const c=this.guess(); ok=!!c&&!!fly(this.F,r,c)} this.now=old; return ok}
    // 會不會和別人擠在一起：同一個時間離不到兩公尺半
    near(m,r){const t0=this.now.n-this.t/DT, s=m.spot(m.t/DT+t0), lim=min(2.5,hypot(s[0]-this.now.p[0],s[1]-this.now.p[1],s[2]-this.now.p[2])*.8); for(let i=0;i<r.n;i+=6){const p=m.spot(m.t/DT+t0+i); if(p&&hypot(p[0]-r.out[i*10],p[1]-r.out[i*10+1],p[2]-r.out[i*10+2])<lim) return true} return r.land&&m.now.rest&&hypot(m.now.p[0]-r.p[0],m.now.p[2]-r.p[2])<3}
    spot(i){let P=this.now; i=floor(i); if(i>=P.n){i-=floor(P.n); P=this.next; if(!P) return this.now.p} if(P.rest) return P.p; if(i>=P.n) return P.p; return P.out.slice(i*10,i*10+3)}
    step(dt){
      this.look(this.good>3?3:10); this.t+=dt; if(!this.now.rest) this.air+=dt; const P=this.now; if(this.t<P.n*DT) return;
      if(P.land){this.t-=P.n*DT; this.yaw=atan2(-P.v[2],P.v[0]); this.now=this.rest(P.p,P.v,2.2+this.rnd()*5); this.air=0; this.next=null; this.good=0; return}
      if(P.rest) this.yaw=P.to; if(!this.next){if(P.rest){this.t=P.n*DT; return} this.lost++; this.next=this.save(P)}
      this.t-=P.n*DT; this.last.push(this.next.p); if(this.last.length>4) this.last.shift(); this.next.start=P.p; this.now=this.next; this.next=null; this.good=0;
    }
    // 接不下去時就收工：鋼索釘在屋簷，捲上去翻過邊緣落在平頂。試幾個落點和快慢，挑不會擦到牆的
    save(P){
      const {F,rnd}=this, [x,y,z]=P.p, L=F.perch.map(q=>[X0+(q%N+.5)*C,F.h[q]+HIP,X0+(floor(q/N)+.5)*C]).filter(e=>!this.mates.some(m=>m!==this&&hypot(e[0]-m.now.p[0],e[2]-m.now.p[2])<3)).map(e=>[hypot(e[0]-x,e[1]-y,e[2]-z),e]).filter(e=>e[0]>2).sort((a,b)=>a[0]-b[0]), near=L.filter((_,i)=>i%4===0).slice(0,12), o=away(F,x,y-1,z,6)??[0,0]; let best;
      for(const [d,e] of near) for(const T of [1.1,1.6,2.2]) for(const down of [-4,-7.5]) for(const b of [[0,0,0],[0,2.6,0],[o[0]*3,1,o[1]*3],[o[0]*4,3.5,o[1]*4]]){   // b：中間往上、往外繞多少
        const D=e.map((q,k)=>q-P.p[k]), dl=hypot(D[0],D[2])||1, u=[D[0]/dl*1.6,down,D[2]/dl*1.6], k0=P.v.map(q=>q*T), q3=D.map((q,k)=>k0[k]+u[k]*T-2*q), q2=D.map((q,k)=>3*q-2*k0[k]-u[k]*T);
        const at=s=>D.map((_,k)=>P.p[k]+k0[k]*s+q2[k]*s*s+q3[k]*s*s*s+b[k]*16*(s*(1-s))**2), force=s=>D.map((_,k)=>(2*q2[k]+6*q3[k]*s+b[k]*32*(1-6*s+6*s*s))/T/T+(k===1?G:0)); let bad=d*.03+T*.1;
        for(let s=.04;s<.97;s+=.04){const [X,Y,Z]=at(s), id=F.id(X,Z); bad+=max(0,(s>.7?F.h[id]+HIP*.9:F.wide[id]+1)-Y)+max(0,2.2-Y)+8*(max(0,X-BOX[1])+max(0,BOX[0]-X)+max(0,Z-BOX[3])+max(0,BOX[2]-Z)); if(best&&bad>best.bad) break} for(const s of [0,.25,.5,.75,1]) bad+=max(0,hypot(...force(s))-30)*.25; if(!best||bad<best.bad) best={bad,e,T,u,at,force,speed:s=>D.map((_,k)=>(k0[k]+2*q2[k]*s+3*q3[k]*s*s+b[k]*32*s*(1-s)*(1-2*s))/T)}}
      const {e,T,u,at,force,speed}=best, n=floor(T/DT), out=[]; for(let i=1;i<=n;i++){const s=i/n; out.push(...at(s),...speed(s),...force(s),s<.5?1:0)}
      const tip=F.tips.map(a=>[hypot(a[0]-e[0],a[1]-e[1],a[2]-e[2])+hypot(a[0]-x,a[1]-y,a[2]-z)*.6,a]).sort((a,b)=>a[0]-b[0]); return {bad:best.bad,out,n,ta:.14,tr:T*.55,hits:[],hook:[tip[0][1],tip[1][1]],land:true,p:e,v:u,flip:0};
    }
  }

  // ---- 看得到的部分：關節、斗篷、鋼索、噴氣。身體順著受力的方向吊著，慢半拍才跟上；手腳是彈簧，不會一下就定住 ----
  function troop(THREE,{home,parts,skin,hair,dark}){
    const n=hair.length, V=THREE.Vector3, M4=THREE.Matrix4, F=field(home), men=[], lit=skin({},null), v=(...a)=>new V(...a), add=(g,m,k)=>{const o=new THREE.InstancedMesh(g,m,k); o.frustumCulled=false; o.castShadow=o.receiveShadow=true; home.add(o); return o};
    const part=Object.fromEntries(Object.entries(parts).map(([k,g])=>[k,add(g,lit,/thigh|shin|arm|hand/.test(k)?n*2:n)])); hair.forEach((c,i)=>part.hair.setColorAt(i,new THREE.Color(c)));
    const SEG=4, wire=add(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#4b4a48'}),n*2*SEG), smoke=[], PUFF=160; wire.receiveShadow=false;
    const fog=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uNight:dark},vertexShader:'varying vec3 vN,vP; void main(){mat3 m=mat3(instanceMatrix); vN=normalMatrix*(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p;}',
      fragmentShader:'uniform float uNight; varying vec3 vN,vP; void main(){float f=abs(dot(normalize(vN),isOrthographic?vec3(0.,0.,1.):normalize(vP))); gl_FragColor=vec4(vec3(mix(.98,.34,uNight)),f*f*.42);\n#include <colorspace_fragment>\n}'}), gas=add(new THREE.SphereGeometry(1,10,8),fog,PUFF); gas.castShadow=gas.receiveShadow=false;   // 邊緣淡掉，看起來才是氣
    for(let i=0;i<PUFF;i++) smoke.push({t:9,p:v(),v:v(),s:1}); let puffs=0;
    // 斗篷：5×7 的布，上緣縫在肩上
    const CX=5, CY=7, K=CX*CY, cloth=new THREE.BufferGeometry(), at=new THREE.BufferAttribute(new Float32Array(n*K*3),3), col=new Float32Array(n*K*3), ix=[], green=new THREE.Color('#4e6b47'); for(let m=0;m<n;m++) for(let j=0;j<CY;j++) for(let i=0;i<CX;i++){const q=m*K+j*CX+i, s=1.04-.05*j+(i%2)*.05; col.set([green.r*s,green.g*s,green.b*s],q*3); if(i<CX-1&&j<CY-1) ix.push(q,q+CX,q+1,q+1,q+CX,q+CX+1)}
    cloth.setAttribute('position',at); cloth.setAttribute('color',new THREE.BufferAttribute(col,3)); cloth.setAttribute('glow',new THREE.BufferAttribute(new Uint8Array(n*K*4),4,true)); cloth.setIndex(ix); at.setUsage(THREE.DynamicDrawUsage); const two=skin({},null); two.side=THREE.DoubleSide; const cape=new THREE.Mesh(cloth,two); cape.frustumCulled=false; cape.castShadow=cape.receiveShadow=true; home.add(cape);
    const link=[]; for(let j=0;j<CY;j++) for(let i=0;i<CX;i++){const w=j=>(.36+.07*j)/(CX-1); if(j&&i<CX-1) link.push([j*CX+i,j*CX+i+1,w(j)]); if(j<CY-1){link.push([j*CX+i,j*CX+i+CX,.135]); if(i<CX-1){link.push([j*CX+i,j*CX+i+CX+1,hypot(.135,w(j+.5))],[j*CX+i+1,j*CX+i+CX,hypot(.135,w(j+.5))])}} if(j<CY-2) link.push([j*CX+i,j*CX+i+CX*2,.25,1])}
    const UP=v(0,1,0), Zx=v(0,0,1), Yx=v(0,1,0), Xx=v(1,0,0), GONE=new M4().makeScale(0,0,0), B=new M4(), A=new M4(), D=new M4(), q0=new THREE.Quaternion(), q1=new THREE.Quaternion(), a1=v(), a2=v(), a3=v(), u=v(), f=v(), s=v(), vel=v(), frc=v(), p=v(), one=v(1,1,1);
    for(let i=0;i<n;i++){const m=new Scout(F,men,Math.random,[.2,.9,2.4,4.2,6.5][i%5]); men.push(m); m.q=new THREE.Quaternion().setFromAxisAngle(UP,m.yaw); m.w=v(); m.a=Array(11).fill(0); m.av=Array(11).fill(0); m.dip=m.dv=0; m.c=null; m.tick=0; m.side=1; m.clock=Math.random()*9; m.was=m.now}
    const joint=(o,i,x,y,z,pitch,splay)=>{D.makeTranslation(x,y,z).multiply(A.makeRotationX(splay)).multiply(A.makeRotationZ(pitch)).premultiply(B); o.setMatrixAt(i,D); return D};

    function pose(m,i,dt){
      m.step(dt); m.clock+=dt; const P=m.now, k=m.t/DT, j=min(P.n-1,floor(k)), w=k-floor(k), G1=(o,a)=>o.set(P.out[j*10+a],P.out[j*10+a+1],P.out[j*10+a+2]); let T, gasOn=false, trot=0;
      if(P!==m.was){if(P.rest) m.dv+=min(5.5,abs(P.hit[1]))*.8; m.was=P; m.lead=Math.random()<.5}
      if(P.rest){                                                // 站著：落地先蹲下去再站起來，四處看，要跳之前再蹲
        const left=P.n*DT-m.t, e=exp(-m.t/.1), go=m.next?.face??P.to; p.set(P.p[0]+P.slip[0]*e,P.p[1]+P.slip[1]*e,P.p[2]+P.slip[2]*e); const wrap=a=>atan2(sin(a),cos(a)), y1=ease(m.t,P.turn,P.turn+.7), y2=ease(-left,-.75,-.2), yaw=P.from+wrap(P.to-P.from)*y1+wrap(go-P.to)*y2; m.yawNow=yaw; trot=(y1>0&&y1<1&&abs(P.to-P.from)>.3||y2>0&&y2<1)?1:0;
        m.dv+=((left<.32?.3:.015+.008*sin(m.clock*1.9))-m.dip)*95*dt-m.dv*14*dt; m.dip=clamp(m.dip+m.dv*dt,0,.5); p.y-=m.dip; vel.set(0,0,0); f.set(cos(yaw),0,-sin(yaw)); u.copy(UP).addScaledVector(f,m.dip*1.1); frc.set(0,9.8,0);
        const a=Math.acos(clamp((.84-m.dip)/.84,.3,1)), st=trot*sin(m.clock*15)*.35; T=[a+max(0,st),a+max(0,-st)-.04,a*2+max(0,st)*1.6,a*2+max(0,-st)*1.6,.05,.12-m.dip*1.4,.05-m.dip*1.2,.14+m.dip*.9,.18+m.dip,-m.dip*.5,sin(m.clock*.7)*.5+sin(m.clock*.37+i)*.4];
      }else{
        const g=(a,b)=>j?P.out[(j-1)*10+a]:b[a]; p.set(g(0,P.start),g(1,P.start),g(2,P.start)); G1(a1,0); p.lerp(a1,w); G1(vel,3); G1(frc,6); gasOn=P.out[j*10+9]>0; m.dip*=exp(-dt*12); m.dv=0;
        const t=m.t, sp=vel.length(), vh=hypot(vel.x,vel.z), hit=P.hits.find(h=>k>h[0]-13&&k<h[0]+9), left=P.n*DT-t, L=m.lead?0:1, two=(a,b)=>L?[a,b]:[b,a]; f.set(vel.x,0,vel.z); if(vh<.8) f.set(1,0,0).applyQuaternion(m.q).setY(0); f.normalize(); s.copy(vel).multiplyScalar(1/max(sp,.1)); u.copy(UP);
        if(t<P.ta){u.addScaledVector(f,.3); if(P.hook){a2.set((P.hook[0][0]+P.hook[1][0])/2-p.x,0,(P.hook[0][2]+P.hook[1][2])/2-p.z).normalize(); f.lerp(a2,.55).normalize()} T=[...two(.75,.2),...two(1.1,.6),.12,1.25,1.05,.42,.35,.1,0]}
        else if(t<P.tr){u.multiplyScalar(.35).addScaledVector(a2.copy(frc).normalize(),.85).addScaledVector(f,min(.55,sp*.05)); const up=ease(vel.y,-2,4); T=[...two(-.1-.35*up,.3-.35*up),...two(.45,.95-.4*up),.1,-.75,-.45,.75,.35,0,0]}
        else if(P.land&&left<.45){u.addScaledVector(f,-.12); T=[.85,.5,.75,.5,.14,.5,.3,1.05,.4,.2,0]}
        else if(vel.y>0){u.multiplyScalar(.7).addScaledVector(s,.95); T=[...two(-.12,.22),...two(.25,.8),.06,-1.05,-.8,.5,.2,0,0]}
        else{u.addScaledVector(f,.2); T=[...two(.85,.25),...two(1.25,.7),.16,.1,-.2,1.15,.55,.1,0]}
        if(hit){const h=k-hit[0]; f.lerp(a2.set(-hit[1],0,-hit[2]),.7).normalize(); u.copy(UP).addScaledVector(a2,h<0?-.35:-.7); T=h<1?[1.45,1,1.5,1.05,.1,-.3,-.2,.9,.4,0,0]:[.55,.1,.15,.1,.1,-.5,-.3,.9,.3,0,0]}   // 腳先碰到牆，彎著吸力，再蹬直
        T[9]=clamp(Math.acos(clamp(u.y/u.length(),-1,1))*.55,0,.7);
      }
      // 身體的方向：帶阻尼的彈簧
      u.normalize(); s.crossVectors(f,u).normalize(); a1.crossVectors(u,s); D.makeBasis(a1,u,s); q1.setFromRotationMatrix(D).multiply(q0.copy(m.q).invert()); if(q1.w<0) q1.set(-q1.x,-q1.y,-q1.z,-q1.w); const an=2*Math.acos(min(1,q1.w)), sn=sqrt(max(1e-9,1-q1.w*q1.w)), kk=P.rest?150:75, dd=P.rest?22:13; a2.set(q1.x,q1.y,q1.z).multiplyScalar(an/sn); m.w.addScaledVector(a2,kk*dt).multiplyScalar(exp(-dd*dt)); const wl=m.w.length(); if(wl>1e-5) m.q.premultiply(q1.setFromAxisAngle(a2.copy(m.w).multiplyScalar(1/wl),wl*dt)).normalize();
      q0.copy(m.q); if(P.flip){const e=ease(m.t,P.tr+.08,P.n*DT-.06), z=abs(P.flip)===2; q0.multiply(q1.setFromAxisAngle(z?Yx:Zx,(P.flip>0?1:-1)*(z?2:-1)*PI*(z?1:2)*e))}   // 偶爾在空中翻一圈或轉一圈
      a2.copy(frc).applyQuaternion(q1.copy(m.q).invert()); const jerk=P.rest?0:clamp(-a2.x*.02,-.5,.5); for(let c=0;c<11;c++){const K1=c<4?110:80; m.av[c]+=((T[c]+(c<2?jerk:0)-m.a[c])*K1-m.av[c]*(c<4?13:12))*dt; m.a[c]+=m.av[c]*dt} const a=m.a;
      B.compose(p,q0,one); part.body.setMatrixAt(i,B); D.makeTranslation(.01,.5,0).multiply(A.makeRotationY(a[10])).multiply(A.makeRotationZ(a[9])).premultiply(B); part.head.setMatrixAt(i,D); part.hair.setMatrixAt(i,D);
      for(const q of [0,1]){const z=q*2-1, h=i*2+q; joint(part.thigh,h,0,-.02,z*.085,a[q],-z*a[4]); D.multiply(A.makeTranslation(0,-.42,0)).multiply(A.makeRotationZ(-max(0,a[2+q]))); part.shin.setMatrixAt(h,D); joint(part.arm,h,0,.44,z*.2,a[5+q],-z*a[7]); D.multiply(A.makeTranslation(0,-.28,0)).multiply(A.makeRotationZ(max(0,a[8]))); part.hand.setMatrixAt(h,D)}
      // 鋼索：射出去、拉緊、放開後垂一下收回腰側
      for(const q of [0,1]){const h0=(i*2+q)*SEG; a1.set(.02,-.03,(q*2-1)*.28).applyMatrix4(B); let r=0, sag=0; const H=P.hook?.[q]; if(H&&!P.rest){a2.set(...H); const d=a1.distanceTo(a2), e=max(.06,d/65); if(m.t<P.ta) r=clamp((m.t-P.ta+e)/e,0,1); else if(m.t<P.tr) r=1; else{const o=(m.t-P.tr)/.3; r=o<1?1-o*o:0; sag=o<1?d*.32*o*(1-o):0} if(m.t<P.ta) sag=d*.02*r}
        for(let c=0;c<SEG;c++){if(r<.02){wire.setMatrixAt(h0+c,GONE); continue} const y=e=>-4*sag*e*(1-e), o=(e,V)=>{V.lerpVectors(a1,a2,r*e); V.y+=y(e); return V}; o(c/SEG,u); o((c+1)/SEG,s); f.subVectors(s,u); const l=f.length(); wire.setMatrixAt(h0+c,D.compose(u.lerp(s,.5),q1.setFromUnitVectors(Xx,f.multiplyScalar(1/l)),a3.set(l,.028,.028)))}}
      if(gasOn) for(m.tick+=dt;m.tick>.011;m.tick-=.011){m.side=-m.side; const o=smoke[puffs++%PUFF]; o.t=m.tick; o.s=.7+Math.random()*.6; o.v.copy(vel).multiplyScalar(-.3).add(a3.set(Math.random()-.5,-1.5+Math.random()*.6,Math.random()-.5)); o.p.set(-.4,-.04,m.side*.27).applyMatrix4(B).addScaledVector(vel,-m.tick)}
      drape(m,i,dt,vel.length());
    }
    // 布：重力加空氣阻力，風從前面來就往後飄；不穿過背
    function drape(m,i,dt,sp){
      const P=at.array, o=i*K*3; if(!m.c){m.c=new Float32Array(K*3); for(let j=0;j<CY;j++) for(let c=0;c<CX;c++){a1.set(-.14-j*.02,.47-j*.13,(c/(CX-1)-.5)*(.36+.07*j)).applyMatrix4(B); P.set([a1.x,a1.y,a1.z],o+(j*CX+c)*3)} m.c.set(P.subarray(o,o+K*3))}
      const c=m.c, drag=exp(-dt*3.4), back=a2.set(-1,0,0).transformDirection(B), inv=D.copy(B).invert(); dt=min(dt,1/30);
      for(let j=1;j<CY;j++) for(let k=0;k<CX;k++){const q=(j*CX+k)*3, g=sin(m.clock*(9+sp*.7)-j*.95+k*.8)*(.5+sp*sp*.09)*j/CY, h=[back.x*g,back.y*g-G,back.z*g]; for(let e=0;e<3;e++){const x=P[o+q+e]; P[o+q+e]=x+(x-c[q+e])*drag+h[e]*dt*dt; c[q+e]=x}}
      for(let k=0;k<CX;k++){const z=k/(CX-1)*2-1; a1.set(-.13+.07*z*z,.48,z*.19).applyMatrix4(B); P[o+k*3]=a1.x; P[o+k*3+1]=a1.y; P[o+k*3+2]=a1.z; c.set([a1.x,a1.y,a1.z],k*3)}
      for(let it=0;it<7;it++){for(const [a,b,l,soft] of link){const x=o+a*3, y=o+b*3, X=P[y]-P[x], Y=P[y+1]-P[x+1], Z=P[y+2]-P[x+2], d=hypot(X,Y,Z)||1e-6; if(soft&&d>l) continue; const pin=a<CX, e=(d-l)/d*(soft?.3:1), wa=pin?0:.5, wb=pin?1:.5; P[x]+=X*e*wa; P[x+1]+=Y*e*wa; P[x+2]+=Z*e*wa; P[y]-=X*e*wb; P[y+1]-=Y*e*wb; P[y+2]-=Z*e*wb}
        for(let k=CX;k<K;k++){const q=o+k*3; a1.set(P[q],P[q+1],P[q+2]).applyMatrix4(inv); const lim=-.13; if(a1.x>lim&&a1.x<.3&&abs(a1.z)<.34&&a1.y>-.75){a1.x+=(lim-a1.x)*.7; a1.applyMatrix4(B); P[q]=a1.x; P[q+1]=a1.y; P[q+2]=a1.z}}}
    }
    function step(dt){
      if(dt<=0) return; for(let k=Math.ceil(dt/.034),e=dt/k;k--;) men.forEach((m,i)=>pose(m,i,e)); at.needsUpdate=true; cloth.computeVertexNormals();
      smoke.forEach((o,i)=>{o.t+=dt; if(o.t>.42){gas.setMatrixAt(i,GONE); return} o.v.multiplyScalar(exp(-dt*3)); o.p.addScaledVector(o.v,dt); const e=o.t/.42, r=o.s*(.03+.12*sqrt(e))*(1-ease(e,.35,1)), l=o.v.length(); gas.setMatrixAt(i,D.compose(o.p,q1.setFromUnitVectors(Xx,a1.copy(o.v).multiplyScalar(1/max(l,.01))),a2.set(r*(1.3+l*.35),r,r)))});
      for(const o of [...Object.values(part),wire,gas]) o.instanceMatrix.needsUpdate=true;
    }
    step(1/60); return {step,men,F};
  }
  return {field,land,fly,Scout,troop,DT,HIP,G};
})();
