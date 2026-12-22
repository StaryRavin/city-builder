/*
 * Небо: рассеяние света в атмосфере и объёмные кучевые облака. Считается
 * лучами один раз (по полосам, чтобы не подвесить телефон) в карту верхней
 * полусферы, из неё — карта отражений и рассеянный свет. Перерасчёт нужен
 * только при смене времени суток.
 */
import {FSQ,nrm3} from './core.mjs';import {NOISE} from './glsl.mjs';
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
const SKYFS=HEAD+ATM+DIR+`uniform sampler3D uN3;uniform float uSeed;in vec2 vq;out vec4 o;
const float C0=1300.,C1=4300.;
float cloud(vec3 p,bool hi){float h=length(p)-RE;float f=(h-C0)/(C1-C0);if(f<0.||f>1.)return 0.;vec3 q=vec3(p.x,h*1.15,p.z)/15000.+vec3(uSeed,0.,uSeed*1.7);
 vec4 n=textureLod(uN3,q,0.);float big=textureLod(uN3,vec3(q.x*.37+.31,.4,q.z*.37),0.).b;float cov=uS.w+(big-.5)*1.5;float top=mix(.30,1.,smoothstep(.42,.68,big+(n.b-.5)*.25));float g=smoothstep(0.,.05,f)*smoothstep(top,top*.25,f);
 float d=clamp((n.r*g-(1.-cov))/max(cov,.05),0.,1.);if(d<=0.||!hi)return d;vec4 e=textureLod(uN3,q*5.7+vec3(0.,uSeed,0.),0.),e2=textureLod(uN3,q*19.+.37,0.);float er=1.-(e.g*.62+e2.g*.38);er=mix(1.-er,er,smoothstep(.02,.14,f));return clamp((d-er*.52)/(1.-er*.52),0.,1.)*mix(.55,1.25,f);}
void main(){vec3 d=dirOf(vq),T;vec3 s=atmo(d,T);vec3 org=vec3(0.,RE+120.,0.);float tr=1.;vec3 cl=vec3(0.);
 if(d.y>.012){float a=sph(org,d,RE+C0),b=sph(org,d,RE+C1);b=min(b,a+16000.);float m=dot(d,uS.xyz);
  float ph=mix(.75*(1.-.64)/pow(1.64-1.6*m,1.5),(1.-.04)/pow(1.04+.4*m,1.5),.55)/(4.*PI)*1.0;
  vec3 dummy,sunL=sunT(org+uS.xyz*2500.)*uI*1.0,sky=atmo(vec3(0.,1.,0.),dummy)*1.6+atmo(normalize(vec3(-uS.x,.35,-uS.z)),dummy)*.8;
  float st=(b-a)/float(STEPS),t=a+st*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float dist=0.;
  for(int i=0;i<STEPS;i++){vec3 p=org+d*t;float c=cloud(p,true);if(c>.003){float od=0.;float ls=70.;vec3 q=p;for(int k=0;k<6;k++){q+=uS.xyz*ls;od+=cloud(q,k<2)*ls;ls*=1.75;}
    float sg=.026;float be=exp(-od*sg)*.72+exp(-od*sg*.22)*.28;float pw=1.-exp(-c*st*sg*1.2);float hh=clamp((length(p)-RE-C0)/(C1-C0),0.,1.);vec3 L=sunL*be*mix(ph,ph*2.*pw,.45)*7.4+sky*(.26+.74*hh)*1.15;float a1=exp(-c*sg*st);cl+=tr*L*(1.-a1);if(dist==0.)dist=t;tr*=a1;if(tr<.01)break;}t+=st;}
  float hz=exp(-dist/60000.);vec3 mixc=s*(1.-tr)*1.02;cl=mix(mixc,cl,hz);}
 o=vec4(s*tr+cl,tr);}`;
export const SKYMAP=DIR+`uniform sampler2D uSky;
vec4 skyAt(vec3 d){float e=max(d.y,0.);float v=sqrt(asin(min(e,1.))/1.5707963);float a=atan(d.x,d.z)/6.2831853;return textureLod(uSky,vec2(a,clamp(v,.004,.996)),0.);}
`;
const ENVFS=SKYMAP+`uniform mat3 uF;uniform vec3 uGr;in vec2 vq;out vec4 o;void main(){vec3 d=normalize(uF*vec3(vq*2.-1.,1.));vec3 s=skyAt(vec3(d.x,max(d.y,.01),d.z)).rgb;s=min(s,vec3(6.));o=vec4(mix(s,uGr,smoothstep(.02,-.06,d.y)),1.);}`;
export function createSky(g,o){const gl=g.gl,lo=o.low;const W=o.w,H=o.h,sky=g.tex({w:W,h:H,ifmt:gl.RGBA16F,wrap:gl.REPEAT,wrapT:gl.CLAMP_TO_EDGE});const ns=lo?48:64;
  const n3=g.tex({target:gl.TEXTURE_3D,w:ns,h:ns,d:ns,ifmt:gl.RGBA8,wrap:gl.REPEAT,levels:1});const E=128,env=g.tex({target:gl.TEXTURE_CUBE_MAP,w:E,h:E,ifmt:gl.RGBA16F,levels:8});
  const pN=g.program('шум3D',FSQ,N3),pS=g.program('небо',FSQ,SKYFS,['STEPS '+(lo?44:84)]),pE=g.program('отражения',FSQ,ENVFS),fb=g.fbo();
  const pA=g.program('воздух',FSQ,HEAD+ATM+`in vec2 vq;out vec4 o;void main(){o=vec4(sunT(vec3(0.,RE+120.,0.)),1.);}`);
  const S={sky,env,sh:new Float32Array(36),sun:[1,1,1]};
  S.noise=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,ns,ns);gl.disable(gl.DEPTH_TEST);g.use(pN);for(let z=0;z<ns;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,n3.t,0,z);g.f('uZ',(z+0.5)/ns);g.tri()}};
  // полоса карты неба: k из n
  S.band=(sun,cov,seed,k,n)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sky.t,0);gl.viewport(0,0,W,H);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);const x0=Math.floor(W*k/n),x1=Math.floor(W*(k+1)/n);gl.scissor(x0,0,x1-x0,H);g.use(pS,{uN3:n3});g.f('uS',sun[0],sun[1],sun[2],cov);g.f('uSeed',seed);g.tri();gl.disable(gl.SCISSOR_TEST)};
  // карта отражений, цвет солнца, сферические гармоники
  S.finish=(sun,ground)=>{gl.disable(gl.DEPTH_TEST);const t1=g.tex({w:1,h:1,ifmt:gl.RGBA16F});gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t1.t,0);gl.viewport(0,0,1,1);g.use(pA);g.f('uS',sun[0],sun[1],sun[2],0);g.tri();const px=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,px);g.del(t1);S.sun=[px[0],px[1],px[2]];
    const F=[[0,0,-1,0,-1,0,1,0,0],[0,0,1,0,-1,0,-1,0,0],[1,0,0,0,0,1,0,1,0],[1,0,0,0,0,-1,0,-1,0],[1,0,0,0,-1,0,0,0,1],[-1,0,0,0,-1,0,0,0,-1]];
    gl.viewport(0,0,E,E);g.use(pE,{uSky:sky});g.f('uGr',ground[0],ground[1],ground[2]);for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,env.t,0);gl.uniformMatrix3fv(g.cur.u.uF,false,new Float32Array(F[f]));g.tri()}g.mips(env);
    const sh=Array.from({length:9},()=>[0,0,0]);let ws=0;const L=3,n=E>>L,buf=new Float32Array(n*n*4);for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,env.t,L);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,buf);const m=F[f];
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(x+0.5)/n*2-1,b=(y+0.5)/n*2-1,w=1/Math.pow(1+a*a+b*b,1.5),d=nrm3([m[0]*a+m[3]*b+m[6],m[1]*a+m[4]*b+m[7],m[2]*a+m[5]*b+m[8]]),k=(y*n+x)*4;ws+=w;
        const B=[0.282095,0.488603*d[1],0.488603*d[2],0.488603*d[0],1.092548*d[0]*d[1],1.092548*d[1]*d[2],0.315392*(3*d[2]*d[2]-1),1.092548*d[0]*d[2],0.546274*(d[0]*d[0]-d[1]*d[1])];for(let i=0;i<9;i++)for(let c=0;c<3;c++)sh[i][c]+=buf[k+c]*B[i]*w}}
    // свёртка с косинусом и нормировка: сразу «освещённость/π»
    const A=[1,2/3,2/3,2/3,0.25,0.25,0.25,0.25,0.25],Y=[0.282095,0.488603,0.488603,0.488603,1.092548,1.092548,0.315392,1.092548,0.546274];for(let i=0;i<9;i++)for(let c=0;c<3;c++)S.sh[i*4+c]=sh[i][c]*4*Math.PI/ws*A[i]*Y[i]};
  return S}
// фон: карта неба, солнечный диск; карта медленно поворачивается — облака плывут
export const SKYBG={vs:`out vec2 vq;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vq=p;gl_Position=vec4(p,1.,1.);}`,
 fs:(F)=>F+SKYMAP+`in vec2 vq;out vec4 o;void main(){vec4 a=uInvVP*vec4(vq,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam.xyz);vec4 s=skyAt(vec3(d.x,max(d.y,.0),d.z));vec3 c=s.rgb;float m=dot(d,uSun.xyz);c+=uSunC.rgb*(smoothstep(.99994,.99997,m)*220.*s.a*s.a+pow(max(m,0.),900.)*.8*s.a+pow(max(m,0.),60.)*.05);o=vec4(c,1.);}`};
