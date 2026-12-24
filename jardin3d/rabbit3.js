// Conejo de Haad. Esculpido por código (campo de distancias -> malla -> pelo por capas) y articulado con huesos.
// Está hecho por piezas, como un peluche: tronco con cabeza y cola, orejas, y cada pata con su muslo, su canilla y su pie.
// Las piezas se cruzan en las coyunturas, así nada se abre al doblarse. Todo se arma en el navegador; no hay modelo externo.
(function(){
const T=THREE;
const lin=h=>new T.Color(h).convertSRGBToLinear();
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,k)=>a+(b-a)*k, sst=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrapPi=a=>{a%=6.283185307;return a>3.14159265?a-6.283185307:a<-3.14159265?a+6.283185307:a;};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*0.25;};
const smax=(a,b,k)=>-smin(-a,-b,k);
function ell(x,y,z,cx,cy,cz,rx,ry,rz){x-=cx;y-=cy;z-=cz;const a=x/rx,b=y/ry,c=z/rz,k0=Math.sqrt(a*a+b*b+c*c);
  const d=x/(rx*rx),e=y/(ry*ry),f=z/(rz*rz),k1=Math.sqrt(d*d+e*e+f*f);return k1<1e-9?-Math.min(rx,ry,rz):k0*(k0-1)/k1;}
let capT=0;
function cap(x,y,z,a,b,r0,r1){const px=x-a[0],py=y-a[1],pz=z-a[2],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  let t=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz);t=t<0?0:t>1?1:t;capT=t;const qx=px-dx*t,qy=py-dy*t,qz=pz-dz*t;return Math.sqrt(qx*qx+qy*qy+qz*qz)-(r0+(r1-r0)*t);}

// ------------------------------------------------------------ esqueleto en reposo (sentado). El suelo está en y=0 y mira hacia +z.
const PEL=[0,0.42,-0.22], CHE=[0,0.64,-0.04], NECK=[0,1.08,0.07], TAILP=[0,0.30,-0.56];
const PC=[0,0.40,-0.20], SPN=[0,0.832,0.555], SPL=0.505;      // centro de la cadera, dirección y largo del lomo: por ahí se estira al saltar
const HIP=[0.29,0.46,-0.30], KNEE=[0.40,0.28,0.02], HOCK=[0.37,0.11,-0.22];
const SHO=[0.135,0.80,0.17], ELB=[0.135,0.46,0.12], WRI=[0.13,0.12,0.27];
const EA=0.34, EBK=0.12, ET=-0.42, EB=[0.165,1.63,-0.03], sa=Math.sin(EA), ca=Math.cos(EA), st=Math.sin(ET), ct=Math.cos(ET);
const ELEN=0.98, EAR2=[EB[0]+0.46*sa, EB[1]+0.46*ca, EB[2]-0.46*EBK*ca];
const B_PEL=0,B_CHE=1,B_HEAD=2,B_EAR1=3,B_EAR2=4,B_TAIL=7,B_THIGH=8,B_SHIN=9,B_FOOT=10,B_ARM=14,B_FORE=15,B_HAND=16, NB=20;
const MIRROR={3:5,4:6,8:11,9:12,10:13,14:17,15:18,16:19};
const L1=Math.hypot(KNEE[1]-HIP[1],KNEE[2]-HIP[2]), L2=Math.hypot(HOCK[1]-KNEE[1],HOCK[2]-KNEE[2]);
const A1=Math.hypot(ELB[1]-SHO[1],ELB[2]-SHO[2]), A2=Math.hypot(WRI[1]-ELB[1],WRI[2]-ELB[2]);
const aThigh0=Math.atan2(KNEE[2]-HIP[2],KNEE[1]-HIP[1]), aShin0=Math.atan2(HOCK[2]-KNEE[2],HOCK[1]-KNEE[1]);
const aArm0=Math.atan2(ELB[2]-SHO[2],ELB[1]-SHO[1]), aFore0=Math.atan2(WRI[2]-ELB[2],WRI[1]-ELB[1]);
const FOOT_L=0.57, HAND_L=0.2;

// ------------------------------------------------------------ escultura
const fPelvis=(x,y,z)=>ell(x,y,z,0,0.41,-0.20,0.43,0.41,0.41), fChest=(x,y,z)=>ell(x,y,z,0,0.80,0.05,0.33,0.36,0.30);
const fTorso=(x,y,z)=>smin(smin(fPelvis(x,y,z),fChest(x,y,z),0.27),ell(x,y,z,0,1.02,0.11,0.23,0.17,0.21),0.12);   // con la pechera que sube al cuello
const fTail=(x,y,z)=>ell(x,y,z,0,0.28,-0.66,0.17,0.17,0.17);
function fHead0(x,y,z){let h=ell(x,y,z,0,1.405,0.13,0.37,0.325,0.35);         // cráneo
  h=smin(h,ell(x,y,z,0.25,1.22,0.20,0.235,0.19,0.215),0.17);                 // mejillas: bajas y anchas
  return smin(h,ell(x,y,z,0,1.185,0.445,0.155,0.105,0.125),0.10);}           // hocico
// el ojo va sobre la cara, mirando hacia afuera: aquí se calcula su sitio exacto y hacia dónde apunta
const ER=0.116, NY=1.214;                         // radio del ojo y altura de la nariz
const seg2=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay;let t=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);t=t<0?0:t>1?1:t;return Math.hypot(x-ax-dx*t,y-ay-dy*t);};
const MOUTH=[[0,NY-0.026],[0,NY-0.066],[0.034,NY-0.09],[0.072,NY-0.076]];   // surco y sonrisa (lado +x; el otro es su espejo)
const EYE=(()=>{const x=0.238,y=1.352;let a=0.2,b=0.8;for(let i=0;i<30;i++){const m=(a+b)/2;if(fHead0(x,y,m)<0)a=m;else b=m;}
  const z=a,e=0.004;let gx=fHead0(x+e,y,z)-fHead0(x-e,y,z),gy=fHead0(x,y+e,z)-fHead0(x,y-e,z),gz=fHead0(x,y,z+e)-fHead0(x,y,z-e);const l=Math.hypot(gx,gy,gz);gx/=l;gy/=l;gz/=l;
  const yaw=Math.atan2(gx,gz)*0.92;return {p:[x-gx*0.036,y-gy*0.036,z-gz*0.036],yaw,sy:Math.sin(yaw),cy:Math.cos(yaw)};})();
function eyeLocal(x,y,z){const dx=x-EYE.p[0],dy=y-EYE.p[1],dz=z-EYE.p[2];return [dx*EYE.cy-dz*EYE.sy,dy,dx*EYE.sy+dz*EYE.cy];}
function fHead(x,y,z){const l=eyeLocal(x,y,z);return smax(fHead0(x,y,z),-ell(l[0],l[1],l[2],0,0,0.075,ER*0.9,ER*0.96,0.075),0.03);}   // cuenca
function sdfBody(X,y,z){const x=Math.abs(X);return smin(smin(fTorso(x,y,z),fTail(x,y,z),0.04),fHead(x,y,z),0.07);}
// orejas: largas, anchas y con hondo por delante
function earLocal(x,y,z){const qx=x-EB[0],qy=y-EB[1],qz=z-EB[2]+qy*EBK;
  const ly=qx*sa+qy*ca, lx0=qx*ca-qy*sa; return [lx0*ct+qz*st, ly, -lx0*st+qz*ct];}
function earD(x,y,z){const l=earLocal(x,y,z), u=l[1]/ELEN, w=0.84+0.20*sst(0,0.4,u)+0.16*sst(0.58,0.96,u);
  const o=ell(l[0]/w,l[1],l[2],0,0.46,0,0.16,0.54,0.085)*Math.min(w,1);
  const c=ell(l[0]/w,l[1],l[2],0,0.50,0.115,0.092,0.40,0.08);
  return [smax(o,-c,0.03),c,l];}
const sdfEar=(x,y,z)=>earD(x,y,z)[0];
// pata trasera, lado +x (la otra es su espejo): muslo gordo (es el anca que se ve al sentarse), canilla y pie largo
const TX=0.34, fThigh=(x,y,z)=>cap(TX+(x-TX)/0.88,y,z,HIP,KNEE,0.255,0.20)*0.9;
const fShin=(x,y,z)=>cap(x,y,z,KNEE,HOCK,0.155,0.125), fFoot=(x,y,z)=>ell(x,y,z,0.37,0.105,0.07,0.14,0.11,0.29);
// brazo: dos tramos y la mano
const fUpper=(x,y,z)=>cap(x,y,z,SHO,ELB,0.13,0.115), fFore=(x,y,z)=>cap(x,y,z,ELB,WRI,0.12,0.11), fHand=(x,y,z)=>ell(x,y,z,0.13,0.085,0.335,0.125,0.095,0.14);
const sdfArm=(x,y,z)=>smin(smin(fUpper(x,y,z),fFore(x,y,z),0.04),fHand(x,y,z),0.04);
const sdfAll=(X,y,z)=>{const x=Math.abs(X);return Math.min(sdfBody(x,y,z),sdfEar(x,y,z),fThigh(x,y,z),fFoot(x,y,z),sdfArm(x,y,z));};

// malla por "surface nets"
function nets(f,mn,mx,h){
  const nx=Math.ceil((mx[0]-mn[0])/h)+1, ny=Math.ceil((mx[1]-mn[1])/h)+1, nz=Math.ceil((mx[2]-mn[2])/h)+1;
  const V=new Float32Array(nx*ny*nz), I=(x,y,z)=>x+nx*(y+ny*z);
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)V[I(x,y,z)]=f(mn[0]+x*h,mn[1]+y*h,mn[2]+z*h);
  const idx=new Int32Array(nx*ny*nz).fill(-1), P=[];
  const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
    const c=[];let neg=0;for(let i=0;i<8;i++){const v=V[I(x+(i&1),y+((i>>1)&1),z+((i>>2)&1))];c.push(v);if(v<0)neg++;}
    if(neg===0||neg===8)continue;let sx=0,sy=0,sz=0,n=0;
    for(const [a,b] of E){if((c[a]<0)===(c[b]<0))continue;const t=c[a]/(c[a]-c[b]);
      sx+=(a&1)+((b&1)-(a&1))*t;sy+=((a>>1)&1)+(((b>>1)&1)-((a>>1)&1))*t;sz+=((a>>2)&1)+(((b>>2)&1)-((a>>2)&1))*t;n++;}
    idx[I(x,y,z)]=P.length/3;P.push(mn[0]+(x+sx/n)*h,mn[1]+(y+sy/n)*h,mn[2]+(z+sz/n)*h);}
  const tri=[];
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const v0=V[I(x,y,z)]<0;
    for(let a=0;a<3;a++){const o=[0,0,0];o[a]=1;if((V[I(x+o[0],y+o[1],z+o[2])]<0)===v0)continue;
      const b=(a+1)%3,c=(a+2)%3,q=[];for(const [db,dc] of [[0,0],[1,0],[1,1],[0,1]]){const p=[x,y,z];p[b]-=db;p[c]-=dc;q.push(idx[I(p[0],p[1],p[2])]);}
      if(q.indexOf(-1)>=0)continue; if(v0)tri.push(q[0],q[1],q[2],q[0],q[2],q[3]);else tri.push(q[0],q[2],q[1],q[0],q[3],q[2]);}}
  return {P,tri};}
const aoOf=(f,x,y,z,gx,gy,gz)=>{let ao=0;for(const r of[0.05,0.12,0.24])ao+=clamp(f(x+gx*r,y+gy*r,z+gz*r)/r,0,1);return 0.52+0.48*ao/3;};
// luz de arriba que alcanza a cada punto: la cabeza le da sombra al pecho y el cuerpo a las patas. Es lo que da volumen.
const VD=(()=>{const d=[[0,1,0,1.4]];for(let i=0;i<6;i++){const a=i/6*6.2832+0.4,t=0.62;d.push([Math.sin(a)*t,Math.sqrt(1-t*t),Math.cos(a)*t,1]);}return d;})();
function visOf(f,x,y,z,gx,gy,gz){let s=0,ws=0;const ox=x+gx*0.03,oy=y+gy*0.03,oz=z+gz*0.03;
  for(const d of VD){let v=1;for(const r of[0.06,0.13,0.22,0.34,0.5]){const k=0.5+2.4*f(ox+d[0]*r,oy+d[1]*r,oz+d[2]*r)/r;if(k<v)v=k;if(v<=0){v=0;break;}}s+=v*d[3];ws+=d[3];}
  return s/ws;}
function top4(pairs){pairs.sort((a,b)=>b[1]-a[1]);const b=[0,0,0,0],w=[0,0,0,0];let s=0;for(let i=0;i<4&&i<pairs.length;i++){b[i]=pairs[i][0];w[i]=pairs[i][1];s+=w[i];}for(let i=0;i<4;i++)w[i]/=s;return [b,w];}

// (generador: se puede esculpir de un tirón o por partes)
function* build(cell){
  const h=cell||0.026, G={P:[],N:[],C:[],A:[],SI:[],SW:[],tri:[]}, e=0.004;
  const fur=lin(0x8c62d6), furL=lin(0xa685ea), furD=lin(0x6f48b8), pink=lin(0xb086a8), pad=lin(0xc898bc);
  function* island(f,mn,mx,hh,attr,mirror){
    const m=nets(f,mn,mx,hh), n=m.P.length/3, base=G.P.length/3, tmp=[];
    for(let i=0;i<n;i++){if((i&127)===127)yield;const x=m.P[i*3],y=m.P[i*3+1],z=m.P[i*3+2];
      let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;
      const a=attr(x,y,z,gx,gy,gz);a.vis=visOf(sdfAll,x,y,z,gx,gy,gz);tmp.push(a);
      G.P.push(x,y,z);G.N.push(gx,gy,gz);G.C.push(a.c.r,a.c.g,a.c.b);G.A.push(a.ao,a.fs,a.vis);G.SI.push(a.b[0],a.b[1],a.b[2],a.b[3]);G.SW.push(a.w[0],a.w[1],a.w[2],a.w[3]);}
    for(const t of m.tri)G.tri.push(base+t);
    if(!mirror)return;
    const b2=G.P.length/3;
    for(let i=0;i<n;i++){const a=tmp[i];G.P.push(-m.P[i*3],m.P[i*3+1],m.P[i*3+2]);G.N.push(-G.N[(base+i)*3],G.N[(base+i)*3+1],G.N[(base+i)*3+2]);
      G.C.push(a.c.r,a.c.g,a.c.b);G.A.push(a.ao,a.fs,a.vis);for(let k=0;k<4;k++){G.SI.push(MIRROR[a.b[k]]!==undefined?MIRROR[a.b[k]]:a.b[k]);G.SW.push(a.w[k]);}}
    for(let i=0;i<m.tri.length;i+=3)G.tri.push(b2+m.tri[i],b2+m.tri[i+2],b2+m.tri[i+1]);
  }
  const rigid=(b)=>[[b,0,0,0],[1,0,0,0]];
  // tronco, cola y cabeza en una sola pieza; los pesos salen de qué parte generó cada punto y de su sitio a lo largo del lomo
  yield; yield* island(sdfBody,[-0.56,-0.05,-0.88],[0.56,1.78,0.60],h,(X,y,z,gx,gy,gz)=>{
    const x=Math.abs(X), dT=fTorso(x,y,z), dTl=fTail(x,y,z), dHd=fHead(x,y,z), m=Math.min(dT,dTl,dHd);
    const uT=Math.exp(-(dT-m)/0.06), uTl=Math.exp(-(dTl-m)/0.035), uHd=Math.exp(-(dHd-m)/0.06);
    const s=((y-PC[1])*SPN[1]+(z-PC[2])*SPN[2])/SPL, sc=sst(0.12,0.92,s);
    const [bi,bw]=top4([[B_PEL,uT*(1-sc)],[B_CHE,uT*sc],[B_TAIL,uTl],[B_HEAD,uHd]]);
    let ao=lerp(aoOf(sdfBody,X,y,z,gx,gy,gz),aoOf(sdfAll,X,y,z,gx,gy,gz),0.22); if(y<0.1)ao*=0.86+0.14*y/0.1;
    const head=bw[bi.indexOf(B_HEAD)]||0, tail=bw[bi.indexOf(B_TAIL)]||0;
    const belly=Math.max(0,1-Math.hypot(x/0.21,(y-0.74)/0.36,(z-0.27)/0.15)), muz=Math.max(0,1-Math.hypot(x/0.19,(y-1.15)/0.12,(z-0.47)/0.15));
    const l=eyeLocal(x,y,z), er=Math.hypot(l[0],l[1]*0.96), brow=l[1]>0.03&&l[2]>-0.08?Math.max(0,1-Math.abs(er-ER*1.5)/0.022)*sst(0.03,0.09,l[1]):0;
    let mo=1;if(z>0.36&&y<NY)for(let i=0;i<3;i++)mo=Math.min(mo,seg2(x,y,MOUTH[i][0],MOUTH[i][1],MOUTH[i+1][0],MOUTH[i+1][1]));
    const c=fur.clone().lerp(furL,Math.min(1,belly*0.45+muz*0.6)).lerp(furD,Math.max(brow*0.5,0.55*Math.max(0,1-mo/0.028)));
    const eyeD=Math.hypot(l[0],l[1],l[2]), noseD=Math.hypot(x,y-NY,z-0.565);
    let fs=lerp(1,0.72,head); fs*=clamp((eyeD-ER*0.92)/0.11,0.05,1); fs*=clamp(noseD/0.12,0.2,1)*clamp(mo/0.05,0.1,1);
    fs*=1+0.3*belly+0.25*Math.max(0,1-Math.hypot((x-0.3)/0.16,(y-1.2)/0.14))*head; if(tail>0.5)fs=1.7; if(y<0.08)fs*=0.7;
    return {c,ao,fs,b:bi,w:bw};},false);
  // orejas
  yield; yield* island(sdfEar,[-0.10,1.46,-0.44],[0.78,2.70,0.26],h*0.9,(x,y,z,gx,gy,gz)=>{
    const ed=earD(x,y,z), ly=ed[2][1], a=sst(-0.05,0.10,ly), b=sst(0.30,0.62,ly);
    const [bi,bw]=top4([[B_HEAD,1-a],[B_EAR1,a*(1-b)],[B_EAR2,a*b]]);
    const inEar=clamp((0.032-ed[1])/0.03,0,1)*sst(0.0,0.14,ly);
    const ao=aoOf(sdfEar,x,y,z,gx,gy,gz)*(1-0.3*inEar*(1-0.6*ly/ELEN));
    return {c:fur.clone().lerp(pink,inEar),ao,fs:lerp(0.66,0.1,inEar),b:bi,w:bw};},true);
  // pata trasera: tres piezas cerradas que giran una dentro de otra
  const legAO=(f,x,y,z,gx,gy,gz)=>lerp(aoOf(f,x,y,z,gx,gy,gz),aoOf(sdfAll,x,y,z,gx,gy,gz),0.12);
  yield; yield* island(fThigh,[0.0,0.0,-0.66],[0.68,0.82,0.30],h*1.15,(x,y,z,gx,gy,gz)=>{const [b,w]=rigid(B_THIGH);return {c:fur.clone(),ao:legAO(fThigh,x,y,z,gx,gy,gz),fs:1.05,b,w};},true);
  yield; yield* island(fShin,[0.14,-0.06,-0.42],[0.62,0.50,0.22],h*1.2,(x,y,z,gx,gy,gz)=>{const [b,w]=rigid(B_SHIN);return {c:fur.clone(),ao:aoOf(fShin,x,y,z,gx,gy,gz),fs:0.9,b,w};},true);
  yield; yield* island(fFoot,[0.20,-0.04,-0.28],[0.54,0.26,0.42],h*1.0,(x,y,z,gx,gy,gz)=>{const [b,w]=rigid(B_FOOT), sole=sst(-0.62,-0.93,gy);
    return {c:fur.clone().lerp(pad,sole*0.9),ao:aoOf(fFoot,x,y,z,gx,gy,gz)*(1-0.2*sole),fs:lerp(0.85,0.3,sole),b,w};},true);
  // brazo: de una pieza que se dobla en el codo y la muñeca
  yield; yield* island(sdfArm,[-0.04,-0.05,-0.06],[0.31,0.97,0.53],h*1.0,(x,y,z,gx,gy,gz)=>{
    const dA=fUpper(x,y,z), dB=fFore(x,y,z), dC=fHand(x,y,z), m=Math.min(dA,dB,dC);
    const [bi,bw]=top4([[B_ARM,Math.exp(-(dA-m)/0.04)],[B_FORE,Math.exp(-(dB-m)/0.04)],[B_HAND,Math.exp(-(dC-m)/0.035)]]);
    const hand=bw[bi.indexOf(B_HAND)]||0, sole=hand*sst(-0.35,-0.85,gy);
    let ao=lerp(aoOf(sdfArm,x,y,z,gx,gy,gz),aoOf(sdfAll,x,y,z,gx,gy,gz),0.3); ao*=1-0.22*sole;
    return {c:fur.clone().lerp(furL,0.12).lerp(pad,sole*0.9),ao,fs:lerp(0.95,0.75,hand)*(1-0.6*sole),b:bi,w:bw};},true);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(G.P,3));g.setAttribute('normal',new T.Float32BufferAttribute(G.N,3));
  g.setAttribute('color',new T.Float32BufferAttribute(G.C,3));g.setAttribute('aux',new T.Float32BufferAttribute(G.A,3));
  g.setAttribute('skinI',new T.Float32BufferAttribute(G.SI,4));g.setAttribute('skinW',new T.Float32BufferAttribute(G.SW,4));
  g.setIndex(G.tri);return g;}

// ------------------------------------------------------------ pelo por capas, con huesos
const SKIN=`attribute vec4 skinI,skinW;uniform mat4 B[${NB}];
mat4 skinM(){return B[int(skinI.x)]*skinW.x+B[int(skinI.y)]*skinW.y+B[int(skinI.z)]*skinW.z+B[int(skinI.w)]*skinW.w;}`;
const VS=`attribute vec3 color,aux;uniform float t,len;uniform vec3 furV;varying vec3 vB,vNb,vN,vW,vC,vA;
#ifdef SKINNED
${SKIN}
#endif
void main(){vB=position;vNb=normal;vC=color;vA=aux;float L=len*aux.y;
#ifdef SKINNED
 mat4 S=skinM();vec3 P0=(S*vec4(position,1.)).xyz;vec3 n=normalize((S*vec4(normal,0.)).xyz);
#else
 vec3 P0=position;vec3 n=normal;
#endif
 vec3 p=P0+n*L*t+(vec3(0.,-.3,0.)+furV)*L*t*t;
 vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize((modelMatrix*vec4(n,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
// cada pelo es un conito que se va afinando capa a capa y se peina hacia atrás; el borde se suaviza según lo que mide un píxel
const FS=`precision highp float;uniform float t,dens;uniform vec3 sky,gnd,sun,sunDir,rim,rimDir,ptC,ptP;varying vec3 vB,vNb,vN,vW,vC,vA;
float h1(vec3 p){p=fract(p*0.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 Nb=normalize(vNb),fl=vB-vec3(0.,1.2,.62);fl-=Nb*dot(fl,Nb);fl/=length(fl)+1e-4;
 vec3 q=vB*dens-fl*(t*1.5)+sin(vB.yzx*11.)*2.3+sin(vB.zxy*23.)*1.1,c=floor(q),f=fract(q)-.5;float r1=h1(c),r2=h1(c+7.3),r3=h1(c+3.1),al=1.;
 if(t>0.){float hg=.5+.5*r1;f.xy+=(vec2(r2,r3)-.5)*.5;f.z+=(r1-.5)*.5;
  float rad=.62*(1.-.78*t/hg),px=max(length(fwidth(q))*.55,.02);
  al=t>hg?0.:clamp((rad-length(f))/px+.5,0.,1.);if(al<.3)discard;}
 vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
 float ao=mix(vA.x,1.,t*.4),root=mix(.72,1.,t),sh=mix(vA.z,1.,t*.18);
 vec3 shT=mix(vec3(.40,.33,.64),vec3(1.),sh);                               // la sombra es violeta, nunca gris
 vec3 g2=mix(gnd,vec3(dot(gnd,vec3(.3333)))*vec3(.95,.8,1.3),.6);
 float hh=smoothstep(-1.,1.,N.y);vec3 skyF=mix(sky,vec3(dot(sky,vec3(.3333))),.35);
 vec3 lit=(skyF*(.5+.5*hh)+g2*(1.-hh))*mix(.7,1.,ao)*shT;
 float nl=dot(N,normalize(sunDir)),d=clamp((nl+.3)/1.3,0.,1.);d=d*d*(3.-2.*d);
 lit+=sun*d*mix(ao,1.,.55)*mix(.5,1.,sh);
 float rl=clamp((dot(N,normalize(rimDir))+.2)/1.2,0.,1.),fr=pow(1.-abs(dot(N,V)),2.5);
 lit+=rim*rl*(.25+2.4*fr);
 vec3 pv=ptP-vW;float pd=length(pv);lit+=ptC*clamp(dot(N,pv/pd)*.6+.4,0.,1.)/(1.+pd*pd);
 vec3 col=vC*(.95+.1*r2)*root*lit;col+=(sky*.5+sun*.12)*fr*.25*ao*t;       // brillo aterciopelado en el contorno
 col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.16);col=max(col,0.);col=col/(1.+col*.25);gl_FragColor=vec4(pow(col,vec3(1./2.2)),al);}`;
const VS_DEPTH=`${SKIN}
void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*(skinM()*vec4(position,1.));}`;
const FS_DEPTH=`#include <packing>
void main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`;

// tubo que se va afinando de una punta a la otra (pestañas, delineado)
function taperTube(curve,segs,r0,r1,rad){const g=new T.TubeGeometry(curve,segs,1,rad,false),p=g.attributes.position,c=new T.Vector3();
  for(let i=0;i<=segs;i++){curve.getPointAt(i/segs,c);const r=r0+(r1-r0)*Math.pow(i/segs,0.8);
    for(let j=0;j<=rad;j++){const k=i*(rad+1)+j;p.setXYZ(k,c.x+(p.getX(k)-c.x)*r,c.y+(p.getY(k)-c.y)*r,c.z+(p.getZ(k)-c.z)*r);}}
  return g;}
// ojo: blanco, iris ciruela con anillo claro, pupila grande y un brillo
function eyeTex(){const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),cx=W/2,cy=H/2,R=128;
  g.fillStyle='#fbf7fd';g.fillRect(0,0,W,H);
  let gr=g.createRadialGradient(cx,cy,R*1.1,cx,cy,R*2.6);gr.addColorStop(0,'rgba(150,120,190,0)');gr.addColorStop(1,'rgba(150,120,190,.5)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  gr=g.createLinearGradient(0,cy-R*2.2,0,cy-R*0.2);gr.addColorStop(0,'rgba(70,40,110,.6)');gr.addColorStop(1,'rgba(70,40,110,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);   // sombra del párpado
  gr=g.createRadialGradient(cx,cy+R*0.18,R*0.3,cx,cy,R);gr.addColorStop(0,'#d896e6');gr.addColorStop(.5,'#a85cc0');gr.addColorStop(.82,'#6c2f86');gr.addColorStop(1,'#2d0f3e');
  g.fillStyle=gr;g.beginPath();g.arc(cx,cy,R,0,7);g.fill();
  g.lineWidth=1.6;for(let i=0;i<90;i++){const a=i/90*6.283+Math.sin(i*7.1)*0.02,r0=R*(0.56+0.08*Math.sin(i*3.3)),r1=R*(0.9+0.05*Math.sin(i*5.7));
    g.strokeStyle=i%3?'rgba(255,215,255,.2)':'rgba(60,10,80,.22)';g.beginPath();g.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);g.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);g.stroke();}
  g.save();g.beginPath();g.arc(cx,cy,R*0.96,0,7);g.clip();
  gr=g.createRadialGradient(cx,cy+R*0.7,2,cx,cy+R*0.55,R*0.75);gr.addColorStop(0,'rgba(255,190,250,.75)');gr.addColorStop(1,'rgba(255,190,250,0)');g.fillStyle=gr;g.fillRect(cx-R,cy-R,2*R,2*R);
  gr=g.createLinearGradient(0,cy-R,0,cy+R*0.1);gr.addColorStop(0,'rgba(20,2,32,.7)');gr.addColorStop(1,'rgba(20,2,32,0)');g.fillStyle=gr;g.fillRect(cx-R,cy-R,2*R,2*R);g.restore();
  g.fillStyle='#0a0210';g.beginPath();g.arc(cx,cy,R*0.6,0,7);g.fill();
  g.fillStyle='#fff';g.beginPath();g.ellipse(cx-R*0.34,cy-R*0.36,R*0.26,R*0.21,-0.5,0,7);g.fill();g.beginPath();g.arc(cx+R*0.36,cy+R*0.36,R*0.09,0,7);g.fill();
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;}

// ------------------------------------------------------------ ciclo del salto: poses clave
// columnas: u, py, pp, cp, hp, FY, FZ, fp, WY, WZ, wp, ea, tl, sy, ext
// u: 0-0.16 en el piso (cae, se encoge, empuja) · 0.16-1 en el aire (sube estirado, flota, baja buscando el suelo)
// py: altura de la cadera · pp: inclinación del cuerpo · cp: curva del lomo · hp: cabeza · FY,FZ,fp: talón y giro del pie · WY,WZ,wp: muñeca y mano
// ea: orejas · tl: cola · sy: aplastado · ext: cuánto se estira el lomo
const HOP=[
 [0.00, 0.10,0.50, 0.36,-0.66, 0.11, 0.02,-0.05, 0.12,0.62,0.00,-0.30,0.20,0.97,0.02],
 [0.08, 0.07,0.36, 0.52,-0.66, 0.11,-0.08, 0.00, 0.14,0.52,0.05,-0.15,0.05,0.94,0.00],
 [0.16, 0.12,0.66, 0.00,-0.50, 0.46,-0.80, 0.75, 0.40,0.86,0.45,-0.45,0.30,1.02,0.14],
 [0.36, 0.14,0.80,-0.15,-0.55, 0.41,-0.75, 2.15, 0.36,1.10,0.45,-0.62,0.50,1.00,0.24],
 [0.58, 0.14,0.98,-0.12,-0.74, 0.38,-0.65, 1.85, 0.16,1.04,0.55,-0.58,0.45,1.00,0.22],
 [0.80, 0.12,1.12,-0.02,-0.94, 0.26,-0.16, 0.60,-0.14,0.84,0.30,-0.45,0.30,1.00,0.14],
 [0.94, 0.10,0.86, 0.14,-0.80, 0.14, 0.08, 0.05, 0.10,0.74,0.05,-0.38,0.20,1.00,0.06]];
const JUMP=[
 [0.00, 0.08,0.48, 0.36,-0.62, 0.11, 0.02,-0.05, 0.12,0.62,0.00,-0.25,0.20,0.95,0.02],
 [0.08,-0.02,0.30, 0.58,-0.54, 0.11,-0.10, 0.00, 0.15,0.50,0.08,-0.05,0.00,0.88,0.00],
 [0.16, 0.16,0.46, 0.00,-0.36, 0.50,-0.82, 0.95, 0.62,0.78,0.60,-0.55,0.40,1.04,0.18],
 [0.34, 0.22,0.52,-0.12,-0.36, 0.34,-0.70, 2.50, 0.83,1.05,0.20,-0.85,0.60,1.02,0.30],
 [0.58, 0.16,0.98,-0.05,-0.80, 0.44,-0.42, 1.20, 0.22,0.96,0.60,-0.45,0.50,1.00,0.12],
 [0.80, 0.12,1.16,-0.02,-0.98, 0.20,-0.30, 0.90,-0.20,0.84,0.25,-0.15,0.30,1.00,0.20],
 [0.94, 0.08,0.88, 0.14,-0.82, 0.14, 0.08, 0.05, 0.10,0.76,0.05,-0.25,0.20,1.00,0.06]];
const NC=15, SITK=[0,0,0,0,0,HOCK[1],HOCK[2],0,WRI[1],WRI[2],0,0,0,1,0];
function sample(tab,u,out){u-=Math.floor(u);const n=tab.length;let i=n-1;for(let k=0;k<n;k++)if(tab[k][0]<=u)i=k;
  const k0=tab[(i+n-1)%n],k1=tab[i],k2=tab[(i+1)%n],k3=tab[(i+2)%n];
  const u1=k1[0],u2=k2[0]+(i+1>=n?1:0),u0=k0[0]-(i===0?1:0),u3=k3[0]+(i+2>=n?1:0),h=u2-u1,s=(u-u1)/h,s2=s*s,s3=s2*s;
  const h00=2*s3-3*s2+1,h10=s3-2*s2+s,h01=-2*s3+3*s2,h11=s3-s2;
  for(let c=1;c<NC;c++){const m1=(k2[c]-k0[c])/(u2-u0),m2=(k3[c]-k1[c])/(u3-u1);out[c]=h00*k1[c]+h10*h*m1+h01*k2[c]+h11*h*m2;}
  return out;}

let GEO=null,ET_=null;
const deUna=(g)=>{let r;while(!(r=g.next()).done);return r.value;};
window.rabbit3=function(R,cell){
  R=R||{};GEO=GEO||deUna(build(cell));ET_=ET_||eyeTex();
  const root=new T.Group(), d3=a=>new T.Vector3(a[0],a[1],a[2]);
  const Bm=[];for(let i=0;i<NB;i++)Bm.push(new T.Matrix4());
  const U={B:{value:Bm},furV:{value:new T.Vector3()},len:{value:R.len||0.024},dens:{value:R.dens||Math.max(45,Math.min(150,(R.h||600)*0.2))},
    sky:{value:lin(R.sky||0xbfe0ff).multiplyScalar(R.hemi||0.55)},gnd:{value:lin(R.gnd||0x4a6a34).multiplyScalar(R.hemi||0.55)},
    sun:{value:lin(R.sun||0xffe8c0).multiplyScalar(R.sunI||2)},sunDir:{value:d3(R.sunDir||[-3,6,2.5])},rim:{value:lin(R.rim||R.sun||0xd8c8ff).multiplyScalar(R.rimI||1.2)},rimDir:{value:d3(R.rimDir||[0,2,-4])},
    ptC:{value:R.pt?lin(R.pt.c).multiplyScalar(R.pt.i):new T.Color(0)},ptP:{value:R.pt?d3(R.pt.p):new T.Vector3(0,9,0)}};
  const NS=R.shells||24, shells=[];
  for(let i=0;i<=NS;i++){const m=new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,defines:{SKINNED:1},uniforms:Object.assign({t:{value:i/NS}},U),extensions:{derivatives:true}});
    if(i)m.alphaToCoverage=true;
    const o=new T.Mesh(GEO,m);o.renderOrder=i;o.frustumCulled=false;root.add(o);shells.push(o);}
  shells[0].customDepthMaterial=new T.ShaderMaterial({vertexShader:VS_DEPTH,fragmentShader:FS_DEPTH,uniforms:{B:U.B}});
  shells[0].castShadow=true;

  // ---- cara: va pegada al hueso de la cabeza
  const face=new T.Group();face.matrixAutoUpdate=false;root.add(face);
  const skinMat=new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:Object.assign({t:{value:0}},U),side:T.DoubleSide,extensions:{derivatives:true}});
  const LR=ER*1.05;
  const lidGeo=(up)=>{const g=new T.SphereGeometry(LR,32,12,0,Math.PI*2,up?0:Math.PI/2,Math.PI/2),n=g.attributes.position.count,c=new Float32Array(n*3),a=new Float32Array(n*3),f=lin(0x8c62d6);
    for(let i=0;i<n;i++){c[i*3]=f.r*1.12;c[i*3+1]=f.g*1.12;c[i*3+2]=f.b*1.12;a[i*3]=0.95;a[i*3+1]=0;a[i*3+2]=0.86;}g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('aux',new T.BufferAttribute(a,3));return g;};
  const eyeMat=new T.MeshBasicMaterial({map:ET_}), lashMat=new T.MeshBasicMaterial({color:0x160820}), noseMat=new T.MeshBasicMaterial({vertexColors:true}), lowMat=new T.MeshBasicMaterial({color:0x4a2c78}), eyes=[];
  const arc=(r,a0,a1,n)=>{const p=[];for(let i=0;i<=n;i++){const a=Math.PI*(a0+(a1-a0)*i/n);p.push(new T.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));}return new T.CatmullRomCurve3(p);};
  for(const s of[1,-1]){
    const eye=new T.Group();eye.position.set(s*EYE.p[0],EYE.p[1],EYE.p[2]);eye.rotation.set(-0.04,s*EYE.yaw,0,'YXZ');face.add(eye);
    const sc=new T.Group();sc.scale.set(1,1.03,0.56);eye.add(sc);
    const ball=new T.Mesh(new T.SphereGeometry(ER,48,32),eyeMat);sc.add(ball);
    const up=new T.Mesh(lidGeo(true),skinMat),lo=new T.Mesh(lidGeo(false),skinMat);sc.add(up);sc.add(lo);
    up.add(new T.Mesh(taperTube(s>0?arc(LR+0.002,0.02,0.9,20):arc(LR+0.002,0.98,0.1,20),30,0.0135,0.004,6),lashMat));   // delineado: grueso afuera, fino hacia la nariz
    lo.add(new T.Mesh(new T.TubeGeometry(arc(LR+0.001,0.05,0.95,16),24,0.004,5),lowMat));
    // pestañas en la esquina de afuera
    for(let i=0;i<3;i++){const a=Math.PI*(s>0?0.045+i*0.075:0.955-i*0.075),cx=Math.cos(a),sz=Math.sin(a),r0=LR+0.002,k=0.03-i*0.004;
      const c=new T.CatmullRomCurve3([new T.Vector3(cx*r0,0,sz*r0),new T.Vector3(cx*(r0+k*0.55)+s*0.004,0.014+i*0.003,sz*(r0+k*0.45)),new T.Vector3(cx*(r0+k)+s*0.008,0.036+i*0.006,sz*(r0+k*0.7))]);
      up.add(new T.Mesh(taperTube(c,8,0.0066-i*0.0007,0.0012,5),lashMat));}
    eyes.push({s,eye,ball,up,lo});
  }
  // nariz y boca, puestas sobre la superficie del hocico
  const sz=(x,y)=>{let a=0.25,b=0.8;for(let i=0;i<26;i++){const m=(a+b)/2;if(fHead0(x,y,m)<0)a=m;else b=m;}return a;};
  const ng=new T.SphereGeometry(1,20,14),np=ng.attributes.position;for(let i=0;i<np.count;i++){const y=np.getY(i);np.setX(i,np.getX(i)*(1-0.5*Math.max(0,-y))*(1+0.15*Math.max(0,y)));}
  {const nc=new Float32Array(np.count*3),a=new T.Color(0xf4b0c8),b=new T.Color(0xcd7e9e);for(let i=0;i<np.count;i++){const k=clamp(np.getY(i)*0.6+0.55+0.25*np.getZ(i),0,1);nc[i*3]=lerp(b.r,a.r,k);nc[i*3+1]=lerp(b.g,a.g,k);nc[i*3+2]=lerp(b.b,a.b,k);}ng.setAttribute('color',new T.BufferAttribute(nc,3));}
  const nose=new T.Mesh(ng,noseMat);nose.scale.set(0.056,0.034,0.03);nose.position.set(0,NY,sz(0,NY)+0.002);nose.rotation.x=-0.35;face.add(nose);
  const mm=new T.MeshBasicMaterial({color:0x4a2058});
  const tube=(pts,r,mat)=>{const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],sz(Math.abs(p[0]),p[1])+0.005))),14,r,5),mat);face.add(m);return m;};
  tube([MOUTH[0],MOUTH[1]],0.005,mm);for(const s of[-1,1])tube([MOUTH[1],[s*MOUTH[2][0],MOUTH[2][1]],[s*MOUTH[3][0],MOUTH[3][1]]],0.005,mm);
  const whisk=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.34,depthWrite:false}), whiskers=[];
  for(const s of[-1,1])for(let i=0;i<3;i++){const wy=NY-0.045-i*0.02,wx=0.105,g=new T.Group();g.position.set(s*wx,wy,sz(wx,wy)-0.006);face.add(g);
    const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(s*0.13,0.014-i*0.02,-0.01),new T.Vector3(s*0.24,-0.006-i*0.045,-0.05)]),8,0.002,4),whisk);m.renderOrder=NS+2;g.add(m);whiskers.push({g,s,i});}

  // ---- huesos
  const mA=new T.Matrix4(),mB=new T.Matrix4(),Wp=new T.Matrix4(),Wc=new T.Matrix4(),Wh=new T.Matrix4(),W1=new T.Matrix4(),W2=new T.Matrix4();
  const eu=new T.Euler(),qt=new T.Quaternion(),qp=new T.Quaternion(),qc=new T.Quaternion(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3();
  function TRS(out,par,p,q,rx,ry,rz,sx,sy,sz){eu.set(rx,ry,rz,'YXZ');qt.setFromEuler(eu);mA.compose(v1.set(p[0]-q[0],p[1]-q[1],p[2]-q[2]),qt,v2.set(sx,sy,sz));return par?out.multiplyMatrices(par,mA):out.copy(mA);}
  const skin=(i,W,p)=>Bm[i].copy(W).multiply(mB.makeTranslation(-p[0],-p[1],-p[2]));
  // hueso de pata: gira sobre el eje lateral alrededor de un punto ya resuelto
  function limb(i,px,py,pz,th,bx,by,bz){const c=Math.cos(th),s=Math.sin(th);Bm[i].set(1,0,0,px-bx, 0,c,-s,py-(c*by-s*bz), 0,s,c,pz-(s*by+c*bz), 0,0,0,1);}
  // dos huesos en el plano del cuerpo: dónde queda la rodilla (o el codo) para alcanzar el punto
  const ikOut=[0,0,0,0,0];
  function ik(hy,hz,ty,tz,l1,l2,sign){let dy=ty-hy,dz=tz-hz,d=Math.hypot(dy,dz);const mx=l1+l2-0.004,mn=Math.abs(l1-l2)+0.03;
    if(d>mx){dy*=mx/d;dz*=mx/d;d=mx;}else if(d<mn){const k=mn/(d||1e-6);dy*=k;dz*=k;d=mn;}
    const b=Math.atan2(dz,dy),a=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1)),ka=b+sign*a;
    ikOut[0]=hy+Math.cos(ka)*l1;ikOut[1]=hz+Math.sin(ka)*l1;ikOut[2]=hy+dy;ikOut[3]=hz+dz;ikOut[4]=(d-mn)/(mx-mn);return ikOut;}

  // pose: todo lo que el esqueleto necesita para un cuadro
  const q={py:0,pz:0,pp:0,roll:0,twist:0,sy:1,ext:0,cp:0,cyaw:0,br:1,hp:0,hyaw:0,hroll:0,nk:0,e1:[0,0],e2:[0,0],spl:[0,0],eroll:0,tp:0,twag:0,
    FY:[HOCK[1],HOCK[1]],FZ:[HOCK[2],HOCK[2]],fp:[0,0],WY:[WRI[1],WRI[1]],WZ:[WRI[2],WRI[2]],wp:[0,0],wx:0,floor:0};
  const P3=(a,s)=>[a[0]*s,a[1],a[2]], cE=[0,0,0], nE=[0,0,0], J={};
  function solve(){
    const wide=1+(1-q.sy)*0.5;
    TRS(Wp,null,[PEL[0],PEL[1]+q.py,PEL[2]+q.pz],[0,0,0],q.pp,q.twist,q.roll,wide,q.sy,wide);skin(B_PEL,Wp,PEL);
    cE[1]=CHE[1]+SPN[1]*q.ext;cE[2]=CHE[2]+SPN[2]*q.ext;
    TRS(Wc,Wp,cE,PEL,q.cp,q.cyaw,0,q.br/wide,q.br/q.sy,q.br/wide);skin(B_CHE,Wc,CHE);
    nE[1]=NECK[1]+q.nk;nE[2]=NECK[2];
    // la cabeza se orienta respecto al suelo, no respecto al lomo: así, al mirar a un lado con el cuerpo inclinado, gira sin ladearse
    eu.set(q.pp,q.twist,q.roll,'YXZ');qp.setFromEuler(eu);eu.set(q.cp,q.cyaw,0,'YXZ');qc.setFromEuler(eu).premultiply(qp).invert();
    eu.set(q.pp+q.cp+q.hp,q.hyaw,q.hroll,'YXZ');qt.setFromEuler(eu).premultiply(qc);
    mA.compose(v1.set(nE[0]-CHE[0],nE[1]-CHE[1],nE[2]-CHE[2]),qt,v2.set(1/q.br,1/q.br,1/q.br));Wh.multiplyMatrices(Wc,mA);skin(B_HEAD,Wh,NECK);face.matrix.copy(Bm[B_HEAD]);
    for(let k=0;k<2;k++){const s=k?-1:1,e1=P3(EB,s),e2=P3(EAR2,s);
      TRS(W1,Wh,e1,NECK,q.e1[k],0,s*q.spl[k]+q.eroll,1,1,1);skin(k?MIRROR[B_EAR1]:B_EAR1,W1,e1);
      TRS(W2,W1,e2,e1,q.e2[k],0,q.eroll*0.6,1,1,1);skin(k?MIRROR[B_EAR2]:B_EAR2,W2,e2);}
    TRS(W1,Wp,TAILP,PEL,q.tp,q.twag,0,1,1,1);skin(B_TAIL,W1,TAILP);
    for(let k=0;k<2;k++){const s=k?-1:1,o=k?3:0;
      // pata trasera
      v3.set(HIP[0]*s,HIP[1],HIP[2]).applyMatrix4(Bm[B_PEL]);const hx=v3.x,hy=v3.y,hz=v3.z;
      const lift=HOCK[1]+Math.max(0,Math.sin(q.fp[k]))*FOOT_L;let ty=Math.max(q.FY[k],q.floor+lift);
      const r=ik(hy,hz,ty,q.FZ[k],L1,L2,-1),ky=r[0],kz=r[1],ay=r[2],az=r[3];
      limb(B_THIGH+o,hx,hy,hz,wrapPi(Math.atan2(kz-hz,ky-hy)-aThigh0),HIP[0]*s,HIP[1],HIP[2]);
      limb(B_SHIN+o,hx+(KNEE[0]-HIP[0])*s,ky,kz,wrapPi(Math.atan2(az-kz,ay-ky)-aShin0),KNEE[0]*s,KNEE[1],KNEE[2]);
      limb(B_FOOT+o,hx+(HOCK[0]-HIP[0])*s,ay,az,q.fp[k],HOCK[0]*s,HOCK[1],HOCK[2]);
      if(!k){J.hip=[hy,hz];J.knee=[ky,kz];J.hock=[ay,az];}
      // brazo
      v3.set(SHO[0]*s,SHO[1],SHO[2]).applyMatrix4(Bm[B_CHE]);const sx=v3.x+q.wx*s,shy=v3.y,shz=v3.z;
      const wl=WRI[1]+Math.max(0,Math.sin(q.wp[k]))*HAND_L;ty=Math.max(q.WY[k],q.floor+wl);
      const a=ik(shy,shz,ty,q.WZ[k],A1,A2,1),ey=a[0],ez=a[1],wy=a[2],wz=a[3];
      limb(B_ARM+o,sx,shy,shz,wrapPi(Math.atan2(ez-shz,ey-shy)-aArm0),SHO[0]*s,SHO[1],SHO[2]);
      limb(B_FORE+o,sx+(ELB[0]-SHO[0])*s,ey,ez,wrapPi(Math.atan2(wz-ez,wy-ey)-aFore0),ELB[0]*s,ELB[1],ELB[2]);
      limb(B_HAND+o,sx+(WRI[0]-SHO[0])*s,wy,wz,q.wp[k],WRI[0]*s,WRI[1],WRI[2]);
      if(!k){J.sho=[shy,shz];J.elb=[ey,ez];J.wri=[wy,wz];}
    }
  }

  // ---- animación
  const A={loco:0,big:0,u:0.08,crouch:0,peri:0,periT:0,idle:0,breath:0,pant:0,blink:rnd(2,4),lid:0,happy:0,happyT:0,twitch:rnd(2,5),tw:[0,0],
    lookT:1,ly:0,lp:0,tly:0,tlp:0,ey:0,ep:0,sniff:0,sniffT:rnd(1,3),roll:0,gl:0,glRest:3,lk:1e9,
    ear:[{e:0,v:0,e2:0,v2:0},{e:0,v:0,e2:0,v2:0}],er:0,erv:0,tail:0,tailv:0,
    px:0,py:0,pz:0,vx:0,vy:0,vz:0,ax:0,ay:0,az:0,has:false,wasGround:true,lastVy:0};
  function rnd(a,b){return a+(b-a)*Math.random();}
  const k1=new Array(NC),k2=new Array(NC),kc=new Array(NC),kl=new Array(NC),kr=new Array(NC);
  function gait(u,big,out){sample(HOP,u,k1);if(big>0.001){sample(JUMP,u,k2);for(let c=1;c<NC;c++)out[c]=lerp(k1[c],k2[c],big);}else for(let c=1;c<NC;c++)out[c]=k1[c];return out;}
  const EAR0=[-0.10,0.03], SPL0=[0.0,0.05];      // en reposo cada oreja cae un poco distinto: así se ven las dos también de lado
  const TOE=0.22;                                 // los ojos miran un poco hacia adelante, no hacia los lados
  const LID0=R.lid0!==undefined?R.lid0:-1.0;      // párpado de arriba en reposo: bien abierto, que desde la cámara del juego (arriba) no parezca dormido
  const api={group:root,U,eyes,q,solve,on:{land:null,push:null}};
  api.setShells=(st)=>{for(let i=0;i<shells.length;i++)shells[i].visible=i%st===0||i===shells.length-1;};
  api.castShadow=(on)=>{shells[0].castShadow=!!on;};
  // cuánta luz reciben los ojos y la nariz (no tienen sombreado propio)
  api.light=(k)=>{eyeMat.color.setScalar(k);noseMat.color.setScalar(k);};
  api.light(R.eyeB||1);
  function lids(lid,happy,bl,ey,ep){for(const E of eyes){E.up.rotation.x=lerp(LID0,1.5,lid);E.lo.rotation.x=lerp(1.0,-0.42,Math.max(happy,bl*0.3));
    E.ball.rotation.set(ep,-Math.PI/2-E.s*TOE+ey,0);}}

  // estado del juego -> pose.  g: {x,y,z,yaw, vy,v0, ground, moving, tg, tc, h, speed, run, yawRate, look, attention, scale}
  api.update=function(dt,g){
    const sc=g.scale||1, air=!g.ground;
    A.loco=lerp(A.loco,(air||g.moving)?1:0,1-Math.exp(-((air||g.moving)?16:6.5)*dt));
    if(air)A.big=lerp(A.big,sst(4.8,8,g.v0||0),1-Math.exp(-20*dt));else if(!g.moving)A.big=lerp(A.big,0,1-Math.exp(-4*dt));
    let u;
    if(air){const v0=Math.max(g.v0||0,2.5);u=0.16+0.84*clamp((1-g.vy/v0)*0.5,g.v0>0.5?0:0.5,1);}
    else if(g.moving)u=0.16*clamp(g.tg/(g.tc||0.07),0,1);
    else u=lerp(A.u>0.16?0:A.u,0.08,1-Math.exp(-10*dt));
    A.u=u;
    // aterrizaje: cuánto se encoge
    if(g.ground&&!A.wasGround){const hit=clamp(-A.lastVy/11,0,1);A.crouch=Math.max(A.crouch,hit);if(api.on.land)api.on.land(hit);}
    if(!g.ground&&A.wasGround&&api.on.push)api.on.push();
    A.wasGround=g.ground;A.lastVy=g.vy;A.crouch*=Math.exp(-7*dt);
    // quieto: respira, mira, se para a otear
    const idle=g.ground&&!g.moving;A.idle=idle?A.idle+dt:0;
    A.pant=lerp(A.pant,g.moving?1:0,1-Math.exp(-(g.moving?0.5:0.25)*dt));
    A.breath+=dt*(2.2+5.5*A.pant);
    if(idle&&A.idle>4&&A.periT<=0&&Math.random()<dt*0.22)A.periT=rnd(2.4,4);
    if(!idle)A.periT=0;A.periT-=dt;A.peri=lerp(A.peri,A.periT>0?1:0,1-Math.exp(-(A.periT>0?5:7)*dt));
    // ciclo
    const run=g.run||0,du=0.012;
    gait(u,A.big,kc);gait(u-du,A.big,kl);gait(u+du,A.big,kr);
    const L=A.loco,S=SITK,pe=A.peri*(1-L),cr=A.crouch;
    q.py=lerp(S[1],kc[1],L)+pe*0.16-cr*0.12;q.pp=lerp(S[2],kc[2]+run*0.06,L)-pe*0.16+cr*0.2*(1-L*0.6);q.cp=lerp(S[3],kc[3],L)-pe*0.06-cr*0.2;
    const hpBase=lerp(S[4],kc[4]-run*0.05,L)+pe*0.16-cr*0.1;
    q.sy=lerp(1,kc[13],L)*(1-cr*0.12);q.ext=lerp(S[14],kc[14]+run*0.04,L)+pe*0.14;q.nk=pe*0.03;
    const sides=[kl,kr];
    for(let k=0;k<2;k++){const K=sides[k],st=1+run*0.1;
      q.FY[k]=lerp(S[5],K[5],L);q.FZ[k]=lerp(S[6],K[6]*st,L);q.fp[k]=lerp(S[7],K[7],L);
      q.WY[k]=lerp(lerp(S[8],0.70,pe),sides[1-k][8],L);q.WZ[k]=lerp(lerp(S[9],0.26,pe),sides[1-k][9]*st,L);q.wp[k]=lerp(lerp(S[10],1.0,pe),sides[1-k][10],L);}
    q.wx=-0.015*pe;q.floor=-(g.h||0)/sc;
    q.br=1+0.016*Math.sin(A.breath)*(1-L*0.6);
    // giro: se inclina hacia adentro
    A.roll=lerp(A.roll,clamp(-(g.yawRate||0)*0.055*L,-0.3,0.3),1-Math.exp(-9*dt));q.roll=A.roll;q.twist=A.roll*0.5;
    // cabeza: mira algo
    A.lookT-=dt;
    let ty=0,tp=0;
    // lo que tiene cerca le llama la atención un momento (un vistazo) y vuelve a mirar al frente; lo que queda atrás no lo mira
    let see=false,la=0,lpt=0;
    if(g.look){const dx=g.look.x-g.x,dy=g.look.y-(g.y+1.2*sc),dz=g.look.z-g.z,cs=Math.cos(g.yaw),sn=Math.sin(g.yaw),lx=dx*cs-dz*sn,lz=dx*sn+dz*cs;
      la=Math.atan2(lx,lz);lpt=-Math.atan2(dy,Math.hypot(lx,lz));see=Math.abs(la)<1.35;
      const id=g.look.x*7.13+g.look.z*3.31;if(Math.abs(id-A.lk)>0.4){A.lk=id;if(see){A.gl=rnd(1.3,2.4);A.glRest=rnd(3.5,7);}}}
    if(see&&g.attention)A.gl=Math.max(A.gl,0.3);                      // frente a una puerta: la mira mientras esté ahí
    else{A.gl-=dt;if(see&&A.gl<-A.glRest){A.gl=rnd(1.2,2.2);A.glRest=rnd(4,8);}}
    if(see&&A.gl>0){const kk=idle?1:0.4;ty=clamp(la,-0.7,0.7)*kk;tp=clamp(lpt,-0.4,0.32)*kk;A.lookT=rnd(0.8,2);A.tly=0;}
    else if(idle){if(A.lookT<0){A.lookT=rnd(1.6,4.2);A.tly=Math.random()<0.45?0:rnd(-0.55,0.55);A.tlp=rnd(-0.1,0.12);}ty=A.tly*(A.peri>0.5?1.3:1);tp=A.tlp;}
    else ty=clamp(-(g.yawRate||0)*0.1,-0.35,0.35);
    A.ly=lerp(A.ly,ty,1-Math.exp(-(idle?4.5:8)*dt));A.lp=lerp(A.lp,tp,1-Math.exp(-6*dt));
    A.ey=lerp(A.ey,clamp(ty-A.ly,-0.3,0.3),1-Math.exp(-16*dt));A.ep=lerp(A.ep,clamp(tp-A.lp,-0.2,0.2),1-Math.exp(-16*dt));
    q.hyaw=A.ly+q.twist*0.6;q.cyaw=A.ly*0.14;q.hp=hpBase+A.lp;q.hroll=q.roll*0.45-A.ly*0.05;
    solve();
    // aceleración de la cabeza en el mundo: mueve orejas, cola y pelo
    v3.set(0,1.62,-0.03).applyMatrix4(Bm[B_HEAD]);const cs=Math.cos(g.yaw),sn=Math.sin(g.yaw);
    const wx=g.x+(v3.x*cs+v3.z*sn)*sc,wy=g.y+v3.y*sc,wz=g.z+(-v3.x*sn+v3.z*cs)*sc;
    if(!A.has||Math.hypot(wx-A.px,wy-A.py,wz-A.pz)>3){A.has=true;A.px=wx;A.py=wy;A.pz=wz;A.vx=A.vy=A.vz=0;A.ax=A.ay=A.az=0;}
    const nvx=(wx-A.px)/dt,nvy=(wy-A.py)/dt,nvz=(wz-A.pz)/dt;let ax=(nvx-A.vx)/dt,ay=(nvy-A.vy)/dt,az=(nvz-A.vz)/dt;
    const al=Math.hypot(ax,ay,az),am=Math.min(90,1.5/dt);if(al>am){ax*=am/al;ay*=am/al;az*=am/al;}      // tope al empujón por cuadro: igual a 20 que a 60 cuadros por segundo
    const ka=1-Math.exp(-28*dt);A.ax=lerp(A.ax,ax,ka);A.ay=lerp(A.ay,ay,ka);A.az=lerp(A.az,az,ka);A.px=wx;A.py=wy;A.pz=wz;A.vx=nvx;A.vy=nvy;A.vz=nvz;
    const af=(A.ax*sn+A.az*cs)/sc,alat=(A.ax*cs-A.az*sn)/sc,au=A.ay/sc,vf=(nvx*sn+nvz*cs)/sc,vl=(nvx*cs-nvz*sn)/sc;
    // orejas: resorte de dos tramos; el viento de la carrera las acuesta
    const headW=q.pp+q.cp+q.hp, e0=lerp(0,kc[11]-run*0.2,L)+pe*0.1+(g.attention&&idle?0.08:0)-headW*0.18;
    A.twitch-=dt;if(A.twitch<0){A.twitch=rnd(1.6,5);const k=Math.random()<0.5?0:1;A.tw[k]=1;if(Math.random()<0.3)A.tw[1-k]=0.7;}
    const n=Math.max(1,Math.ceil(dt/0.012)),h=dt/n;
    for(let it=0;it<n;it++){
      for(let k=0;k<2;k++){const E=A.ear[k],ek=e0+EAR0[k]*(1-L*0.6),ew=E.e+headW,tq=-af*Math.cos(ew)+(3+au)*Math.sin(ew);
        E.v+=(-120*(E.e-ek)-11*E.v+1.15*tq)*h;E.e+=E.v*h;
        const ew2=ew+E.e2,tq2=-af*Math.cos(ew2)+(3+au)*Math.sin(ew2);
        E.v2+=(-90*(E.e2-0.35*(E.e-ek))-8*E.v2+1.6*tq2)*h;E.e2+=E.v2*h;
        E.e=clamp(E.e,-1.5,0.6);E.e2=clamp(E.e2,-0.9,0.7);}
      A.erv+=(-150*A.er-14*A.erv-0.32*alat)*h;A.er=clamp(A.er+A.erv*h,-0.2,0.2);
      A.tailv+=(-160*(A.tail-lerp(0,kc[12],L))-9*A.tailv-0.6*au)*h;A.tail=clamp(A.tail+A.tailv*h,-0.8,1.2);
    }
    for(let k=0;k<2;k++){A.tw[k]*=Math.exp(-9*dt);const E=A.ear[k];q.e1[k]=E.e;q.e2[k]=E.e2;q.spl[k]=SPL0[k]+Math.sin(A.tw[k]*9)*A.tw[k]*0.22-0.06*L+(g.attention&&idle?-0.05:0);}
    q.eroll=A.er;q.tp=-A.tail;q.twag=idle?Math.sin(A.breath*0.5)*0.04:0;
    U.furV.value.set(clamp(-vl*0.05,-0.5,0.5),clamp(-nvy/sc*0.04,-0.4,0.4),clamp(-vf*0.07,-0.7,0.3));
    solve();
    face.matrix.copy(Bm[B_HEAD]);
    // párpados, nariz, bigotes
    A.blink-=dt;if(A.blink<-0.2){A.blink=Math.random()<0.18?0.12:rnd(1.8,5);}
    const bl=A.blink<0?(A.blink>-0.07?(-A.blink/0.07):(A.blink>-0.11?1:1-(-A.blink-0.11)/0.09)):0;
    A.happyT-=dt;A.happy=lerp(A.happy,A.happyT>0?1:0,1-Math.exp(-10*dt));
    const squint=clamp(cr*0.08+A.happy*0.4,0,0.6);      // al saltar casi no entrecierra los ojos: con más, corriendo se veía adormilado
    A.lid=Math.max(bl,squint);
    A.sniffT-=dt;if(A.sniffT<0){A.sniffT=rnd(1.5,4);A.sniff=1;}A.sniff*=Math.exp(-(g.attention?1.2:2.6)*dt);
    const sn2=Math.sin(A.breath*7.5)*A.sniff;
    lids(A.lid,A.happy,bl,A.ey,A.ep);
    nose.position.y=NY+sn2*0.005;nose.scale.set(0.056*(1+sn2*0.1),0.034*(1-sn2*0.08),0.03);
    for(const w of whiskers)w.g.rotation.set(0,0,w.s*(sn2*0.12+0.05*Math.sin(A.breath*0.9+w.i)));
  };
  api.emote=function(n){if(n==='happy')A.happyT=1.2;if(n==='alert'){A.twitch=0;A.sniff=1;}};
  // pose fija, sin resortes (para revisar el ciclo cuadro a cuadro). Con fila, usa esa pose en vez de la tabla.
  api.still=function(u,loco,big,h,ears,fila){
    if(fila)for(let c=1;c<NC;c++)kc[c]=fila[c];else gait(u,big||0,kc);const L=loco,S=SITK;
    q.py=lerp(S[1],kc[1],L);q.pp=lerp(S[2],kc[2],L);q.cp=lerp(S[3],kc[3],L);q.hp=lerp(S[4],kc[4],L);q.sy=lerp(1,kc[13],L);q.ext=lerp(S[14],kc[14],L);q.nk=0;q.roll=q.twist=q.hyaw=q.cyaw=q.hroll=0;q.br=1;
    for(let k=0;k<2;k++){q.FY[k]=lerp(S[5],kc[5],L);q.FZ[k]=lerp(S[6],kc[6],L);q.fp[k]=lerp(S[7],kc[7],L);q.WY[k]=lerp(S[8],kc[8],L);q.WZ[k]=lerp(S[9],kc[9],L);q.wp[k]=lerp(S[10],kc[10],L);
      q.e1[k]=(ears!==undefined&&ears!==null?ears:lerp(0,kc[11],L)-(q.pp+q.cp+q.hp)*0.18)+EAR0[k]*(1-L*0.6);q.e2[k]=q.e1[k]*0.35;q.spl[k]=SPL0[k]-0.06*L;}
    q.eroll=0;q.tp=-lerp(0,kc[12],L);q.twag=0;q.floor=-(h||0);q.wx=0;solve();
    lids(0,0,0,0,0);
  };
  api.tables={HOP,JUMP};api.bones=Bm;api.J=J;api.at=(b,p)=>{v3.set(p[0],p[1],p[2]).applyMatrix4(Bm[b]);return [v3.y,v3.z];};api.info={PEL,CHE,NECK,HIP,KNEE,HOCK,SHO,ELB,WRI,EYE,tris:GEO.index.count/3};
  api.still(0,0,0,0);
  root.userData.U=U;root.userData.api=api;
  return api;};
// esculpe la malla por partes, antes de pedir el conejo: `pausa()` devuelve una promesa cuando conviene dejar respirar a la página, o null para seguir de largo
window.rabbit3.preparar=async(cell,pausa)=>{if(GEO)return;const g=build(cell);let r;while(!(r=g.next()).done){const p=pausa();if(p)await p;}GEO=r.value;};
})();
