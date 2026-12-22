/*
 * Небо: рассеяние света в атмосфере и объёмные кучевые облака. Считается
 * лучами один раз (по полосам, чтобы не подвесить телефон) в карту верхней
 * полусферы, из неё — карта отражений и рассеянный свет. Перерасчёт нужен
 * только при смене времени суток.
 */
import {FSQ,nrm3,rng} from './core.mjs';import {NOISE} from './glsl.mjs';
const AMB=1.55;
const N3=NOISE+`uniform float uZ;in vec2 vq;out vec4 o;
float h31(ivec3 p,int s){return h1(uint(p.x)+hu(uint(p.y)+hu(uint(p.z)+hu(uint(s)))));}
ivec3 w3(ivec3 p,int n){return ((p%n)+n)%n;}
float vn3(vec3 p,int n,int s){ivec3 i=ivec3(floor(p));vec3 f=fract(p);f=f*f*(3.-2.*f);float r=0.;for(int k=0;k<8;k++){ivec3 c=ivec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-f,f,vec3(c));r+=w.x*w.y*w.z*h31(w3(i+c,n),s);}return r;}
float wo(vec3 p,int n,int s){ivec3 i=ivec3(floor(p));vec3 f=fract(p);float r=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 c=ivec3(x,y,z),q=w3(i+c,n);vec3 d=vec3(c)+vec3(h31(q,s),h31(q,s+1),h31(q,s+2))-f;r=min(r,dot(d,d));}return 1.-min(sqrt(r),1.);}
void main(){vec3 p=vec3(vq,uZ);float pf=0.,a=.5;int n=4;for(int i=0;i<4;i++){pf+=a*vn3(p*float(n),n,i*7);n*=2;a*=.5;}pf/=.9375;
 float w1=wo(p*4.,4,40),w2=wo(p*8.,8,50),w3a=wo(p*16.,16,60);float wf=w1*.625+w2*.25+w3a*.125;float pw=clamp((pf-(1.-wf)*.62)/(1.-(1.-wf)*.62),0.,1.);o=vec4(pw,w2*.625+w3a*.375,pf,w1);}`;
const ATM=`
uniform vec4 uS;// солнце xyz, облачность
const float PI=3.14159265,RE=6360e3,RA=6440e3;
const vec3 BR=vec3(5.6e-6,13.0e-6,31.0e-6);
float sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,D=b*b-c;return D<0.?-1.:-b+sqrt(D);}
vec2 dens(vec3 p){float h=max(length(p)-RE,0.);return vec2(exp(-h/8000.),exp(-h/1300.));}
vec3 ext(vec2 od){return exp(-(BR*od.x+vec3(uM)*1.1*od.y+vec3(1.0e-6,2.6e-6,.12e-6)*od.x*.55));}
vec3 sunT(vec3 p){float L=sph(p,uS.xyz,RA)/8.;vec2 od=vec2(0.);for(int i=0;i<8;i++)od+=dens(p+uS.xyz*L*(float(i)+.5))*L;float b=dot(p,uS.xyz);float g=smoothstep(-RE*.018,RE*.004,b+sqrt(max(dot(p,p)-RE*RE,0.)));return ext(od)*g;}
vec3 atmo(vec3 d,out vec3 T){vec3 o=vec3(0.,RE+120.,0.);float L=sph(o,d,RA);float g=-1.;{float b=dot(o,d),D=b*b-dot(o,o)+RE*RE;if(D>0.&&b<0.)g=-b-sqrt(D);}if(g>0.)L=min(L,g);
 vec3 R=vec3(0.),M=vec3(0.);vec2 od=vec2(0.);float t0=0.;for(int i=0;i<24;i++){float t1=L*pow(float(i+1)/24.,2.2),dt=t1-t0;vec3 p=o+d*(t0+dt*.5);vec2 q=dens(p)*dt;od+=q*.5;vec3 a=ext(od)*sunT(p);R+=a*q.x;M+=a*q.y;od+=q*.5;t0=t1;}
 T=ext(od);float m=dot(d,uS.xyz),gm=.78;float pr=3./(16.*PI)*(1.+m*m),pm=3./(8.*PI)*((1.-gm*gm)*(1.+m*m))/((2.+gm*gm)*pow(max(1.+gm*gm-2.*gm*m,1e-4),1.5));
 return uI*(R*BR*(pr+.028)+M*uM*(min(pm,3.)+.02));}
`;
const HEAD=`#define uM 5.0e-6
#define uI 21.
`;
// v — корень из высоты над горизонтом: больше точек у горизонта
const DIR=`vec3 dirOf(vec2 q){float a=q.x*6.2831853,e=q.y*q.y*1.5707963;return vec3(cos(e)*sin(a),sin(e),cos(e)*cos(a));}`;
const SKYFS=HEAD+ATM+DIR+`uniform sampler3D uN3;uniform sampler2D uMap;uniform float uSeed;in vec2 vq;out vec4 o;
const float C0=1250.,C1=3900.;
// купол облака из карты: m — высота столба 0..1; шум лепит «цветную капусту», низ плоский
float cloud(vec3 p,bool hi){float h=length(p)-RE;float f=(h-C0)/(C1-C0);if(f<0.||f>1.)return 0.;float m=textureLod(uMap,p.xz/64000.+.5,0.).r;if(m<.01)return 0.;vec3 q=vec3(p.x,h,p.z);
 vec4 n=textureLod(uN3,q/5600.+uSeed,0.);float d=m*1.08+(n.r-.52)*.70*smoothstep(0.,.25,m)-f-.11*(1.-smoothstep(.0,.22,m));if(d<=-.12)return 0.;d=min(d,(f-.035-(n.g-.5)*.10+m*.05)*5.);if(!hi)return clamp(d*4.2,0.,1.);vec4 e=textureLod(uN3,q/1750.+.31,0.),e2=textureLod(uN3,q/560.+.7,0.);
 d+=((e.g-.5)*.26+(e2.g-.5)*.10)*mix(.35,1.,smoothstep(0.,.12,f));return clamp(d*4.6,0.,1.)*mix(.7,1.2,f);}
void main(){vec3 d=dirOf(vq),T;vec3 s=atmo(d,T);vec3 org=vec3(0.,RE+120.,0.);float tr=1.;vec3 cl=vec3(0.);
 if(d.y>.012){float a=sph(org,d,RE+C0),b=sph(org,d,RE+C1);b=min(b,a+20000.);float m=dot(d,uS.xyz);
  float ph=mix(.75*(1.-.64)/pow(1.64-1.6*m,1.5),(1.-.04)/pow(1.04+.4*m,1.5),.55)/(4.*PI)*1.0;
  vec3 dummy,sunL=sunT(org+uS.xyz*2500.)*uI*1.0,sky=atmo(vec3(0.,1.,0.),dummy)*1.6+atmo(normalize(vec3(-uS.x,.35,-uS.z)),dummy)*.8,gnd=vec3(.23,.215,.19)*sunL*(max(uS.y,0.)+.04)*.42;
  // крупный шаг, пока пусто; у облака — шаг назад и мелкие: край гладкий, без шума
  float st=(b-a)/float(STEPS),fs=max(st*.2,20.),jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),t=a+st*.5,dist=0.;bool inn=false;int miss=0;
  for(int i=0;i<STEPS*2;i++){if(t>b||tr<.012)break;vec3 p=org+d*t;float c=cloud(p,inn);
   if(!inn){if(c>0.){inn=true;miss=0;t=max(a,t-st)+fs*jt*.6;}else t+=st;continue;}
   if(c>.003){miss=0;float od=0.,ls=60.;vec3 q=p;for(int k=0;k<6;k++){q+=uS.xyz*ls;od+=cloud(q,k<3)*ls;ls*=1.75;}
    float sg=.026,be=exp(-od*sg)*.72+exp(-od*sg*.22)*.28,pw=1.-exp(-c*fs*sg*2.4),hh=clamp((length(p)-RE-C0)/(C1-C0),0.,1.);vec3 L=sunL*be*mix(ph,ph*2.*pw,.45)*4.3+sky*(.42+.58*sqrt(hh))*1.05+gnd*(1.-hh)*(1.-hh);float a1=exp(-c*sg*fs);cl+=tr*L*(1.-a1);if(dist==0.)dist=t;tr*=a1;}
   else if(++miss>7)inn=false;t+=fs;}
  float hz=exp(-dist/42000.);vec3 mixc=s*(1.-tr)*1.02;cl=mix(mixc,cl,hz);}
 o=vec4(s*tr+cl,tr);}`;
export const SKYMAP=DIR+`uniform sampler2D uSky;
vec4 skyAt(vec3 d){float e=max(d.y,0.);float v=sqrt(asin(min(e,1.))/1.5707963);float a=atan(d.x,d.z)/6.2831853;return textureLod(uSky,vec2(a,clamp(v,.004,.996)),0.);}
`;
// для фона: кубическая выборка и мелкий шум по краям облаков — карта неба крупнее пикселя экрана
const SKYFINE=`uniform sampler2D uNoise;
vec4 skyFine(vec3 d){float v=sqrt(asin(clamp(d.y,0.,1.))/1.5707963),a=atan(d.x,d.z)/6.2831853;vec2 z=vec2(textureSize(uSky,0)),n=texture(uNoise,vec2(a*31.,v*7.)).rg-.5+(texture(uNoise,vec2(a*97.,v*21.)).ba-.5)*.6;vec2 p=vec2(a,clamp(v,.004,.99))*z+n*vec2(5.,3.6)*z.x/4096.-.5,f=fract(p);p-=f;
 vec2 e=1.-f,w0=e*e*e/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0)/z,h1=(p+1.5+w3/g1)/z;h0.y=max(h0.y,.5/z.y);
 return (textureLod(uSky,h0,0.)*g0.x+textureLod(uSky,vec2(h1.x,h0.y),0.)*g1.x)*g0.y+(textureLod(uSky,vec2(h0.x,h1.y),0.)*g0.x+textureLod(uSky,h1,0.)*g1.x)*g1.y;}
`;
const ENVFS=SKYMAP+`uniform mat3 uF;uniform vec3 uGr;in vec2 vq;out vec4 o;void main(){vec3 d=normalize(uF*vec3(vq*2.-1.,1.));vec3 s=skyAt(vec3(d.x,max(d.y,.01),d.z)).rgb;s=min(s,vec3(6.));o=vec4(mix(s,uGr,smoothstep(.02,-.06,d.y)),1.);}`;
export function createSky(g,o){const gl=g.gl,lo=o.low;const W=o.w,H=o.h,sky=g.tex({w:W,h:H,ifmt:gl.RGBA16F,wrap:gl.REPEAT,wrapT:gl.CLAMP_TO_EDGE});const ns=lo?48:64;
  const n3=g.tex({target:gl.TEXTURE_3D,w:ns,h:ns,d:ns,ifmt:gl.RGBA8,wrap:gl.REPEAT,levels:1});const E=128,env=g.tex({target:gl.TEXTURE_CUBE_MAP,w:E,h:E,ifmt:gl.RGBA16F,levels:8});
  // карта облаков: 64×64 км, купола из нескольких шаров
  const mapOf=(cov,seed)=>{const n=512,F=new Float32Array(n*n),r=rng(Math.round(seed*1000)+3),px=64000/n,K=Math.round(230*cov);for(let i=0;i<K;i++){const cx=r()*n,cy=r()*n,R=(520+1500*Math.pow(r(),2.2))/px,H=0.20+0.62*Math.min(1,R*px/1700)*r.range(0.7,1.15),m=3+Math.floor(r()*5);for(let j=0;j<m;j++){const a=r()*6.283,d=j?r()*0.85*R:0,x0=cx+Math.cos(a)*d*1.3,y0=cy+Math.sin(a)*d*0.8,R1=R*(j?r.range(0.4,0.8):1),H1=H*(j?r.range(0.45,1.05):1);for(let y=Math.floor(y0-R1);y<=y0+R1;y++)for(let x=Math.floor(x0-R1);x<=x0+R1;x++){const q=((x-x0)**2+(y-y0)**2)/(R1*R1);if(q>=1)continue;const k=((y+n)%n)*n+(x+n)%n,v=H1*Math.sqrt(1-q);if(v>F[k])F[k]=v}}}
    return g.tex({w:n,h:n,ifmt:gl.R16F,fmt:gl.RED,type:gl.FLOAT,wrap:gl.REPEAT,data:F})};let cmap=null,ck='';
  const pN=g.program('шум3D',FSQ,N3),pS=g.program('небо',FSQ,SKYFS,['STEPS '+(lo?44:84)]),pE=g.program('отражения',FSQ,ENVFS),fb=g.fbo();
  const pA=g.program('воздух',FSQ,HEAD+ATM+`in vec2 vq;out vec4 o;void main(){o=vec4(sunT(vec3(0.,RE+120.,0.)),1.);}`);
  const pH=g.program('дымка',FSQ,HEAD+ATM+`in vec2 vq;out vec4 o;void main(){int i=int(gl_FragCoord.x);vec2 h=normalize(uS.xz+vec2(1e-5,0.));float a=i==0?0.:i==1?.7853982:i==2?1.5707963:3.1415927;vec2 q=vec2(h.x*cos(a)-h.y*sin(a),h.x*sin(a)+h.y*cos(a));vec3 T,c=atmo(normalize(vec3(q.x,.045,q.y)),T)*.5+atmo(normalize(vec3(q.x,.17,q.y)),T)*.5;float y=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(y),.22)*1.28;o=vec4(c,1.);}`);
  const S={sky,env,sh:new Float32Array(36),sun:[1,1,1],haze:new Float32Array(16)};
  S.noise=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,ns,ns);gl.disable(gl.DEPTH_TEST);g.use(pN);for(let z=0;z<ns;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,n3.t,0,z);g.f('uZ',(z+0.5)/ns);g.tri()}};
  // полоса карты неба: k из n
  S.band=(sun,cov,seed,k,n)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sky.t,0);gl.viewport(0,0,W,H);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);const x0=Math.floor(W*k/n),x1=Math.floor(W*(k+1)/n);gl.scissor(x0,0,x1-x0,H);const key=cov+'|'+seed;if(key!==ck){ck=key;g.del(cmap);cmap=mapOf(cov,seed);gl.bindFramebuffer(gl.FRAMEBUFFER,fb)}g.use(pS,{uN3:n3,uMap:cmap});g.f('uS',sun[0],sun[1],sun[2],cov);g.f('uSeed',seed);g.tri();gl.disable(gl.SCISSOR_TEST)};
  // карта отражений, цвет солнца, сферические гармоники
  S.finish=(sun,ground)=>{gl.disable(gl.DEPTH_TEST);const t1=g.tex({w:1,h:1,ifmt:gl.RGBA16F});gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t1.t,0);gl.viewport(0,0,1,1);g.use(pA);g.f('uS',sun[0],sun[1],sun[2],0);g.tri();const px=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,px);g.del(t1);S.sun=[px[0],px[1],px[2]];
    // разложение дымки: 1, cos, cos², cos⁸ угла от солнца — по четырём замерам
    {const t4=g.tex({w:4,h:1,ifmt:gl.RGBA16F}),b=new Float32Array(16);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t4.t,0);gl.viewport(0,0,4,1);g.use(pH);g.f('uS',sun[0],sun[1],sun[2],0);g.tri();gl.readPixels(0,0,4,1,gl.RGBA,gl.FLOAT,b);g.del(t4);for(let k=0;k<3;k++){const c0=b[k],c45=b[4+k],c90=b[8+k],c180=b[12+k],r=Math.SQRT1_2,e=r**8;
      // c0=A+B+C+D, c90=A, c180=A−B+C, c45=A+rB+C/2+eD
      const A=c90,u=c180-A,w=c0-A,v=c45-A,B1=(v-0.5*u-e*(w-u))/(r+0.5-2*e),C=u+B1,D=w-B1-C;S.haze[k]=A;S.haze[4+k]=B1;S.haze[8+k]=C;S.haze[12+k]=D}}
    const F=[[0,0,-1,0,-1,0,1,0,0],[0,0,1,0,-1,0,-1,0,0],[1,0,0,0,0,1,0,1,0],[1,0,0,0,0,-1,0,-1,0],[1,0,0,0,-1,0,0,0,1],[-1,0,0,0,-1,0,0,0,-1]];
    gl.viewport(0,0,E,E);g.use(pE,{uSky:sky});g.f('uGr',ground[0],ground[1],ground[2]);for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,env.t,0);gl.uniformMatrix3fv(g.cur.u.uF,false,new Float32Array(F[f]));g.tri()}g.mips(env);
    const sh=Array.from({length:9},()=>[0,0,0]);let ws=0;const L=3,n=E>>L,buf=new Float32Array(n*n*4);for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,env.t,L);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,buf);const m=F[f];
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(x+0.5)/n*2-1,b=(y+0.5)/n*2-1,w=1/Math.pow(1+a*a+b*b,1.5),d=nrm3([m[0]*a+m[3]*b+m[6],m[1]*a+m[4]*b+m[7],m[2]*a+m[5]*b+m[8]]),k=(y*n+x)*4;ws+=w;
        const B=[0.282095,0.488603*d[1],0.488603*d[2],0.488603*d[0],1.092548*d[0]*d[1],1.092548*d[1]*d[2],0.315392*(3*d[2]*d[2]-1),1.092548*d[0]*d[2],0.546274*(d[0]*d[0]-d[1]*d[1])];for(let i=0;i<9;i++)for(let c=0;c<3;c++)sh[i][c]+=buf[k+c]*B[i]*w}}
    // свёртка с косинусом и нормировка: сразу «освещённость/π»
    const A=[1,2/3,2/3,2/3,0.25,0.25,0.25,0.25,0.25],Y=[0.282095,0.488603,0.488603,0.488603,1.092548,1.092548,0.315392,1.092548,0.546274];// рассеянный свет неба усилен до натурного отношения к солнцу (~1:6) и чуть менее синий — как после баланса белого
    for(let i=0;i<9;i++){const y=0.3*sh[i][0]+0.59*sh[i][1]+0.11*sh[i][2];for(let c=0;c<3;c++)S.sh[i*4+c]=(sh[i][c]*0.62+y*0.38)*AMB*4*Math.PI/ws*A[i]*Y[i]}};
  return S}
// фон: карта неба, солнечный диск; карта медленно поворачивается — облака плывут
export const SKYBG={vs:`out vec2 vq;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vq=p;gl_Position=vec4(p,1.,1.);}`,
 fs:(F)=>F+SKYMAP+SKYFINE+`in vec2 vq;out vec4 o;void main(){vec4 a=uInvVP*vec4(vq,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam.xyz);vec4 s=skyFine(vec3(d.x,max(d.y,.0),d.z));vec3 c=s.rgb*mix(vec3(1.),vec3(.98,1.12,1.42),s.a*smoothstep(0.,.35,d.y));c*=mix(vec3(1.),vec3(1.09,.91,1.05),smoothstep(.32,.06,uSun.y));c=mix(hazeAt(d),c,smoothstep(-.004,.075,d.y));float m=dot(d,uSun.xyz);c+=uSunC.rgb*(smoothstep(.99994,.99997,m)*220.*s.a*s.a+pow(max(m,0.),900.)*.8*s.a+pow(max(m,0.),60.)*.05);o=vec4(c,1.);}`};
