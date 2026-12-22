/*
 * Машины. Кузов — оболочка по поперечным сечениям с настоящими колёсными
 * арками; окна, швы дверей, фары, решётку, номера и диски рисует шейдер по
 * местным координатам, поэтому они резкие на любом расстоянии, а образец
 * остаётся лёгким. x — вперёд, y — вверх, начало — на земле в центре.
 */
import {cross3,sub3,nrm3,clamp,lerp,smooth} from './core.mjs';import {MB} from './meshes.mjs';
// t — линия крыши (x сзади вперёд, высота); a — низ и верх лобового стекла, c — низ и верх заднего, b — пояс, p — стойки, w — колёса
const SP={
  hatch:{W:1.78,H:1.485,b:.935,t:[[-2.08,.58],[-2.07,.84],[-2.01,.97],[-1.72,1.35],[-1.52,1.445],[-.9,1.485],[-.2,1.48],[.22,1.43],[1.02,.975],[1.75,.875],[1.99,.745],[2.08,.54]],a:[1.02,.22],c:[-1.99,-1.62],p:[-.28,-1.22],w:[-1.30,1.32],r:.315,hl:.70,tl:.86},
  sedan:{W:1.82,H:1.455,b:.93,t:[[-2.33,.60],[-2.32,.88],[-2.25,1.0],[-1.62,1.045],[-.98,1.375],[-.66,1.435],[-.1,1.455],[.26,1.415],[1.10,.975],[1.92,.855],[2.22,.72],[2.33,.52]],a:[1.10,.26],c:[-1.66,-.93],p:[-.22,-1.02],w:[-1.38,1.43],r:.325,hl:.68,tl:.84},
  suv:{W:1.90,H:1.70,b:1.085,t:[[-2.26,.68],[-2.25,1.02],[-2.19,1.13],[-1.99,1.56],[-1.80,1.66],[-1.0,1.70],[-.1,1.69],[.28,1.62],[1.02,1.13],[1.78,1.035],[2.12,.90],[2.26,.64]],a:[1.02,.28],c:[-2.17,-1.93],p:[-.26,-1.22],w:[-1.37,1.40],r:.375,hl:.84,tl:1.02},
  van:{W:1.98,H:2.05,b:1.20,t:[[-2.53,.98],[-2.51,1.82],[-2.44,1.98],[-1.5,2.05],[.3,2.05],[1.02,1.98],[1.32,1.83],[1.94,1.215],[2.32,1.05],[2.48,.80],[2.53,.58]],a:[1.94,1.32],c:[-2.9,-2.9],p:[.62,.55],w:[-1.58,1.66],r:.345,hl:.86,tl:1.02,box:1},
  zastava:{W:1.55,H:1.375,b:.86,t:[[-1.80,.54],[-1.79,.80],[-1.74,.90],[-1.42,1.29],[-1.26,1.355],[-.6,1.375],[-.05,1.37],[.30,1.32],[.84,.92],[1.45,.83],[1.72,.74],[1.80,.52]],a:[.84,.30],c:[-1.72,-1.36],p:[-.36,-.36],w:[-1.10,1.14],r:.285,hl:.64,tl:.76}};
export const CAR_TYPES=Object.keys(SP);
export const CAR_W=Object.fromEntries(CAR_TYPES.map((k)=>[k,SP[k].W])),CAR_R=Object.fromEntries(CAR_TYPES.map((k)=>[k,SP[k].r]));
export const CAR_LEN=Object.fromEntries(CAR_TYPES.map((k)=>[k,SP[k].t[SP[k].t.length-1][0]*2]));
class CB extends MB{cls(c,ty){this.mat=204;this.ex=ty;this.w=c;this.fl=0;return this}}
function body(sp,ty,lod){const m=new CB(),T=sp.t,x0=T[0][0],x1=T[T.length-1][0],hw=sp.W/2,sill=sp.box?.24:.21;
  const raw=(x)=>{for(let i=0;i+1<T.length;i++)if(x<=T[i+1][0]){const k=(x-T[i][0])/(T[i+1][0]-T[i][0]);return lerp(T[i][1],T[i+1][1],clamp(k,0,1))}return T[T.length-1][1]};
  const top=(x)=>{const e=Math.min(x-x0,x1-x),h=Math.min(.10,e);if(h<.01)return raw(x);let s=0;for(let i=-3;i<=3;i++)s+=raw(x+h*i/3)*(4-Math.abs(i));return s/16};
  const plan=(x)=>{const e=Math.min(x-x0,x1-x),k=clamp(1-e/.75,0,1);return hw*(1-.05*k*k-.13*Math.pow(clamp(1-e/.22,0,1),2.2))};
  const AR=sp.r+.065,arch=(x)=>{const e=Math.min(x-x0,x1-x),lo=sill+(sp.box?.05:.10)*Math.pow(clamp(1-e/.42,0,1),2);if(lod)return lo;for(const w of sp.w){const d=Math.abs(x-w);if(d<AR)return Math.max(lo,sp.r+Math.sqrt(AR*AR-d*d)*.98)}return lo};
  let X;if(lod===0){X=[];for(const w of sp.w)for(const k of [-1.001,-.999,-.93,-.78,-.55,-.28,0,.28,.55,.78,.93,.999,1.001])X.push(w+AR*k);for(const[x]of T)X.push(x);X.push(x0+.02,x1-.02,x0+.10,x1-.05,x1-.16,x1-.32);for(let x=x0+.2;x<x1;x+=.24)if(!X.some((y)=>Math.abs(y-x)<.09))X.push(x)}
  else X=lod===1?[...T.map((t)=>t[0]),0]:[0,2,Math.max(3,T.findIndex((t)=>t[1]>sp.H*.93)),T.length-1-[...T].reverse().findIndex((t)=>t[1]>sp.H*.93),T.findIndex((t)=>t[0]===sp.a[0]),T.length-2,T.length-1].map((i)=>T[i][0]);
  X=[...new Set(X.filter((x)=>x>=x0&&x<=x1).map((x)=>+x.toFixed(4)))].sort((a,b)=>a-b);
  const rows=lod===0?[0,1,2,3,4,5,6,7,8,9]:lod===1?[0,2,3,4,6,8,9]:[0,3,4,8],sec=(x)=>{const t=top(x),w=plan(x),lo=arch(x),k=smooth(0,.10,t-sp.b),yb=Math.min(sp.b,t-.045),wr=lerp(w*.93,w*.965-(t-sp.b)*(sp.box?.10:.33),k),ye=lerp(t-.03,t-.055,k),L=(a)=>lerp(yb,lo,a);
    return [[0,t],[wr*.55,t-.006],[wr*.86,t-.02],[wr,ye],[w*.965,yb-.01*(1-k)],[w*.992,Math.max(L(.16),yb-.09)],[w,L(.45)],[w*.985,L(.80)],[w*.945,lo],[w*.60,lo+.01]].map(([z,y])=>[x,y,z])};
  const G=X.map(sec),n=X.length,cre=[0,0,0,.55,.8,0,0,0,1,1],nr=(i,a,b)=>{const p=G[Math.max(0,i-1)][a],q=G[Math.min(n-1,i+1)][a],u=G[i][a],v=G[i][b];return nrm3(cross3(sub3(q,p),sub3(u,v)))};
  for(let j=0;j+1<rows.length;j++){const k=rows[j],k2=rows[j+1];m.cls(k>=8?2:k>=3?1:0,ty);m.tint=k>=8?0:1;m.col=k>=8?[.018,.018,.019]:[1,1,1];
    const N=G.map((_,i)=>{const f=nr(i,k,k2),mixn=(a,b,c)=>nrm3([lerp(a[0],b[0],c),lerp(a[1],b[1],c),lerp(a[2],b[2],c)]);const up=j>0?nr(i,rows[j-1],k):[f[0],Math.abs(f[1])+.6,0],dn=j+2<rows.length?nr(i,k2,rows[j+2]):f;const s0=k===0?nrm3([f[0],f[1],0]):nrm3([f[0]+up[0],f[1]+up[1],f[2]+up[2]]),s1=nrm3([f[0]+dn[0],f[1]+dn[1],f[2]+dn[2]]);return [mixn(s0,f,cre[k]),mixn(s1,f,cre[k2])]});
    for(const s of [1,-1]){const st=m.n;for(let i=0;i<n;i++){const a=G[i][k],b=G[i][k2],[na,nb]=N[i];m.v([a[0],a[1],a[2]*s],[na[0],na[1],na[2]*s]);m.v([b[0],b[1],b[2]*s],[nb[0],nb[1],nb[2]*s])}for(let i=0;i+1<n;i++){const a=st+i*2;m.X.push(a,a+2,a+3,a,a+3,a+1)}}}
  // торцы
  for(const[i,s]of [[0,-1],[n-1,1]]){m.cls(0,ty);m.tint=1;m.col=[1,1,1];const P=rows.filter((k)=>k<9).map((k)=>G[i][k]),ring=[...P,...P.slice(1).reverse().map((p)=>[p[0],p[1],-p[2]])],y=(P[0][1]+sill)/2,o=m.v([X[i],y,0],[s,0,0]),st=m.n;for(const p of ring)m.v(p,nrm3([s,(p[1]-y)*.8,p[2]*.35]));for(let q=0;q<ring.length;q++)m.X.push(o,st+q,st+(q+1)%ring.length)}
  // колёса
  for(const wx of sp.w)for(const s of [1,-1]){const z=hw*(lod?1.0:.975),r=sp.r;m.tint=0;m.col=[.018,.018,.019];
    if(lod===2){m.cls(3,ty);m.quad([wx+r*s,0,z*s+.012*s],[wx-r*s,0,z*s+.012*s],[wx-r*s,r*1.9,z*s+.012*s],[wx+r*s,r*1.9,z*s+.012*s],[0,0,s]);continue}
    const k=lod?10:26,prof=lod?[[r*.99,-.17],[r,0]]:[[r*.90,-.215],[r*.985,-.19],[r,-.15],[r,-.05],[r*.985,-.015],[r*.90,.004],[r*.70,-.002],[r*.67,-.018]];m.cls(3,ty);
    for(let j=0;j+1<prof.length;j++){const[a,u]=prof[j],[b,v]=prof[j+1],dl=Math.hypot(b-a,v-u)||1,nrr=(v-u)/dl,nzz=-(b-a)/dl,st=m.n;for(let i=0;i<=k;i++){const t=i/k*6.28319,c=Math.cos(t),q=Math.sin(t);m.v([wx+c*a,r+q*a,(z+u)*s],[c*nrr,q*nrr,nzz*s]);m.v([wx+c*b,r+q*b,(z+v)*s],[c*nrr,q*nrr,nzz*s])}for(let i=0;i<k;i++){const g=st+i*2;m.X.push(g,g+2,g+3,g,g+3,g+1)}}
    const last=prof[prof.length-1],o=m.v([wx,r,(z+last[1]-(lod?0:.02))*s],[0,0,s]),st=m.n;for(let i=0;i<=k;i++){const t=i/k*6.28319;m.v([wx+Math.cos(t)*last[0],r+Math.sin(t)*last[0],(z+last[1])*s],[Math.cos(t)*.12,Math.sin(t)*.12,s])}for(let i=0;i<k;i++)m.X.push(o,st+i,st+i+1);
    if(!lod){m.cls(2,ty);for(let i=0;i<14;i++){const a=i/14*Math.PI*1.1-.05*Math.PI,b=(i+1)/14*Math.PI*1.1-.05*Math.PI,R=AR*1.0;m.quad([wx+Math.cos(a)*R,r+Math.sin(a)*R,(hw-.03)*s],[wx+Math.cos(b)*R,r+Math.sin(b)*R,(hw-.03)*s],[wx+Math.cos(b)*R,r+Math.sin(b)*R,(hw-.40)*s],[wx+Math.cos(a)*R,r+Math.sin(a)*R,(hw-.40)*s],[-Math.cos(a),-Math.sin(a),0])}m.quad([wx-AR,sill-.02,(hw-.36)*s],[wx+AR,sill-.02,(hw-.36)*s],[wx+AR,r+AR,(hw-.36)*s],[wx-AR,r+AR,(hw-.36)*s],[0,0,s])}}
  // зеркала, ручки, дворники
  if(lod===0){const mx=sp.a[0]-.30,my=sp.b+.085;for(const s of [1,-1]){m.cls(4,ty);m.tint=1;m.col=[1,1,1];{const st=m.n,c=[mx+.012,my,s*(hw+.085)],K=12,Q=7;for(let j=0;j<=Q;j++)for(let i=0;i<=K;i++){const A=i/K*6.28319,B=j/Q*Math.PI,n=[Math.sin(B)*Math.cos(A),Math.cos(B),Math.sin(B)*Math.sin(A)],fx=n[0]<0?.25:1;m.v([c[0]+n[0]*.070*fx,c[1]+n[1]*.068,c[2]+n[2]*.100],nrm3([n[0]*fx+(fx<1?-.6:0),n[1],n[2]*.7]))}for(let j=0;j<Q;j++)for(let i=0;i<K;i++){const a=st+j*(K+1)+i;m.X.push(a,a+1,a+K+2,a,a+K+2,a+K+1)}}m.tint=0;m.col=[.02,.02,.021];m.cls(5,ty);m.box(mx-.004,my,s*(hw+.085),.006,.100,.160);m.cls(2,ty);m.tube([mx+.02,my-.06,s*(hw-.06)],[mx+.01,my-.03,s*(hw+.05)],.022,.026,5);}
    m.tint=0;m.col=[.02,.02,.021];m.cls(2,ty);const a0=sp.a[0],yb=top(a0)+.028;for(const z of [-.42,.22])m.tube([a0-.02,yb,z],[a0-.20,top(a0-.20)+.018,z+.42],.007,.005,4);if(!sp.box){m.tube([sp.t[4][0]+.25,sp.H-.03,0],[sp.t[4][0]+.10,sp.H+.10,0],.008,.004,4)}}
  return Object.assign(m.done(),{R:1,L:x1-x0})}
export function carMeshes(){const R={};CAR_TYPES.forEach((k,i)=>{R['car_'+k]=body(SP[k],i,0);R['car_'+k+'_lo']=body(SP[k],i,1);R['car_'+k+'_far']=body(SP[k],i,2)});return R}
const f=(v)=>Number(v).toFixed(3),V4=(fn)=>CAR_TYPES.map((k)=>{const s=SP[k];return 'vec4('+fn(s).map(f).join(',')+')'}).join(','),nT=CAR_TYPES.length;
// раскраска кузова: p — местные координаты, c — какая часть (0 верх и торцы, 1 бок, 2 пластик, 3 колесо, 4 зеркало)
export const CAR_FS=`
const vec4 CA[${nT}]=vec4[](${V4((s)=>[s.b,s.H,s.a[0],s.a[1]])}),CC[${nT}]=vec4[](${V4((s)=>[s.c[0],s.c[1],s.p[0],s.p[1]])}),CD[${nT}]=vec4[](${V4((s)=>[s.t[s.t.length-1][0],s.t[0][0],s.W/2,s.r])}),CE[${nT}]=vec4[](${V4((s)=>[s.w[0],s.w[1],s.hl,s.tl])});
float aa(float d){return clamp(.5-d/max(fwidth(d),1e-5),0.,1.);}
void carPaint(inout Surf s,vec3 p,int c,int ty,vec3 col,float ph){vec4 A=CA[ty],C=CC[ty],D=CD[ty],E=CE[ty];float az=abs(p.z),e=max(max(fwidth(p.x),fwidth(p.y)),max(fwidth(p.z),1e-4));
 s.alb=col;s.rough=.16;s.f0=.05;
 if(c==2){s.alb=vC.rgb;s.rough=.75;return;}if(c==4){return;}if(c==5){s.alb=vec3(.02);s.rough=.03;s.f0=.80;return;}
 if(c==3){vec2 q=p.xy-vec2(p.x>0.?E.y:E.x,D.w);float r=length(q)/D.w,er=e/D.w;s.alb=vec3(.017);s.rough=.85;s.f0=.03;float rim=smoothstep(.70+er,.70-er,r);if(rim>0.){float a=atan(q.y,q.x)+ph*6.2831853,n=ty==4||ty==3?8.:5.,k=abs(fract(a/6.2831853*n)-.5)/n*6.2831853*r;float sp=smoothstep(.075+er*2.,.075,k)*step(.12,r);sp=max(sp,smoothstep(.17+er,.17,r));sp=max(sp,smoothstep(.045+er,.045,abs(r-.64)));vec3 al=mix(vec3(.018),vec3(.46,.47,.49),sp);s.alb=mix(s.alb,al,rim);s.rough=mix(.85,mix(.8,.28,sp),rim);s.f0=mix(.03,.25*sp+.03,rim);}return;}
 float ht=(p.y-A.x)/(A.y-A.x),gl=0.,bk=0.,lamp=0.,red=0.,sm=0.;float van=ty==3?1.:0.;
 if(c==1){float xf=mix(A.z-.13,A.w-.05,ht),xr=van>.5?.62:mix(C.x+.16,C.y+.10,ht);float d=min(min(xf-p.x,p.x-xr)*.82,min(p.y-A.x-.018,A.y-.092-p.y));if(ht>-.2){gl=aa(-d);bk=aa(-d-.020)-gl;if(van<.5){float pl=smoothstep(.032+e,.032,abs(p.x-C.z));float pl2=ty==4?0.:smoothstep(.022+e,.022,abs(p.x-C.w));bk=max(bk,gl*max(pl,pl2));gl*=1.-max(pl,pl2);}}
  float yb=p.y-A.x;if(yb<.0&&p.y>.27){float w=.0035,x1=A.z-.20;float sx=min(abs(p.x-x1),abs(p.x-C.z));if(ty!=4)sx=min(sx,abs(p.x-(van>.5?-.42:C.w-.02)+max(0.,.30-abs(yb+.30))*.0));if(ty==0||ty==2||ty==1){vec2 q=p.xy-vec2(E.x,D.w);sx=min(sx,abs(p.x-(C.w-.03)));if(length(q)<D.w+.10)sx=9.;}sm=smoothstep(w+e,w,sx)*min(1.,.012/e);sm=max(sm,smoothstep(w+e,w,abs(p.y-.30))*step(E.x+.45,p.x)*step(p.x,E.y-.45)*.8*min(1.,.012/e));
   for(int i=0;i<2;i++){if(i==1&&(ty==4||van>.5))break;vec2 q=p.xy-vec2((i==0?C.z:C.w)+.13,A.x-.115);float h=max(abs(q.x)-.075,abs(q.y)-.010);bk=max(bk,aa(h)*.85);}
   float mol=smoothstep(.018+e,.018,abs(p.y-.52))*step(E.x+.42,p.x)*step(p.x,E.y-.42);if(ty==4||ty==3)bk=max(bk,mol*.9);}
  if(p.y<.30&&(ty==2||ty==3))bk=1.;if(ty==2){float r=min(length(p.xy-vec2(E.x,D.w)),length(p.xy-vec2(E.y,D.w)));bk=max(bk,aa(r-D.w-.12));}
  {float r=min(length(p.xy-vec2(E.x,D.w)),length(p.xy-vec2(E.y,D.w)));bk=max(bk,aa(r-D.w-.05));}}
 else{float wz=mix(D.z*.955,D.z*.73,ht);if(ht>.02){float d=min(min(ht*(A.y-A.x)-.035,A.y-.070-p.y),wz-.085-az);bool fr=p.x>0.;if(fr||van<.5){gl=aa(-d);bk=aa(-d-.028)*(1.-gl)*step(abs(p.x-(fr?A.w:C.y)),fr?A.z-A.w+.1:abs(C.x-C.y)+.1);}else{vec2 q=vec2(az-.46,p.y-1.52);d=min(.34-abs(q.x),.24-abs(q.y));gl=step(p.x,D.y+.12)*aa(-d);}}
  if(p.x>A.z-.05){sm=smoothstep(.004+e,.004,abs(az-D.z*.80))*step(p.x,D.x-.30)*min(1.,.012/e);}}
 // перед и зад: фары, решётка, бампер, номер
 float fx=D.x-p.x,rx=p.x-D.y;if(fx<.52){float k=fx-(D.z-az)*.12;vec2 q=vec2(az-D.z*.70,p.y-E.z);float r=ty==4?length(q*vec2(1.,1.))-.085:max(abs(q.x+q.y*.5)-.20,abs(q.y+q.x*.18)-.058);if(c==1)r=max(abs(p.y-E.z-.035)-.05,fx-.40);lamp=aa(r)*step(k,.42);
   if(c==0){float g=max(az-D.z*.42,abs(p.y-E.z+.005)-.045);bk=max(bk,aa(g)*(.55+.45*step(.4,fract(p.y*42.))));g=max(az-D.z*.66,abs(p.y-.33)-.055);bk=max(bk,aa(g)*step(p.y,.55));vec2 n=vec2(az,p.y-.475);float pl=aa(max(n.x-.26,abs(n.y)-.056));if(pl>0.&&fx<.12){s.alb=mix(s.alb,vec3(.62),pl);float gx=(p.z+.20)/.058;bk*=1.-pl;s.rough=.4;s.alb=mix(s.alb,vec3(.02,.05,.25),pl*step(gx,-.35)*.0);float ch=step(.0,gx)*step(gx,7.)*step(abs(fract(gx)-.5),.32)*step(abs(n.y),.034)*step(.35,fract(sin(floor(gx)*17.3+floor((n.y+.034)/.023)*7.1+float(ty))*43.7));s.alb=mix(s.alb,vec3(.03),pl*ch*step(e,.02));sm=0.;}}
   else bk=max(bk,smoothstep(.004+e,.004,abs(p.y-(E.z-.085)))*.7*min(1.,.012/e));}
 if(rx<.36){vec2 q=vec2(az-D.z*.79,p.y-E.w);float r=ty==3?max(abs(az-D.z*.93)-.07,abs(p.y-1.02)-.20):max(abs(q.x)-.17,abs(q.y)-.085);if(c==1)r=max(abs(p.y-E.w)-(van>.5?.20:.085),rx-(van>.5?.10:.24));red=aa(r);if(c==0){vec2 n=vec2(az,p.y-(ty==3?.86:.66));float pl=aa(max(n.x-.26,abs(n.y)-.056))*step(rx,.14);s.alb=mix(s.alb,vec3(.60),pl);float gx=(p.z+.20)/.058;float ny=p.y-(ty==3?.86:.66);s.alb=mix(s.alb,vec3(.03),pl*step(0.,gx)*step(gx,7.)*step(abs(fract(gx)-.5),.32)*step(abs(ny),.034)*step(.35,fract(sin(floor(gx)*17.3+floor((ny+.034)/.023)*7.1+float(ty))*43.7))*step(e,.02));bk=max(bk,aa(max(n.x-.275,abs(n.y)-.070))*(1.-pl)*step(rx,.16)*.85);bk=max(bk,aa(max(az-D.z*.74,abs(p.y-.33)-.07)));sm=max(sm,smoothstep(.004+e,.004,abs(p.y-.55))*step(.28,az)*min(1.,.012/e));}}
 s.alb=mix(s.alb,vec3(.012),max(bk,sm*.9));s.rough=mix(s.rough,.5,max(bk,sm));
 if(lamp>0.){float t=fract(p.z*9.);s.alb=mix(s.alb,vec3(.55,.57,.60)*(.55+.45*smoothstep(.1,.5,abs(t-.5))),lamp);s.rough=mix(s.rough,.08,lamp);s.f0=mix(s.f0,.12,lamp);s.emi+=vec3(1.,.93,.80)*lamp*(.10+7.*uSun.w);}
 if(red>0.){s.alb=mix(s.alb,vec3(.30,.008,.006),red);s.rough=mix(s.rough,.10,red);s.emi+=vec3(.55,.012,.006)*red*(.10+2.5*uSun.w);}
 if(gl>0.){s.alb=mix(s.alb,vec3(.010,.012,.013),gl);s.rough=mix(s.rough,.03,gl);s.f0=mix(s.f0,.075,gl);
  // силуэты сидений за стеклом
  if(c==1&&e<.02){float sx=min(abs(p.x-C.z+.10),abs(p.x-C.z-.62));s.alb+=vec3(.022,.021,.020)*gl*step(sx,.12)*step(ht,.62);}}
#ifndef LOWQ
 s.trace=0;
#endif
}
`;
