/*
 * Отрисовка: загрузка геометрии в видеопамять, отбор видимых клеток, три
 * каскада теней, объём рассеянного света вокруг домов, основной проход со
 * сглаживанием ×4, затенение в углах (SSAO), свечение, тон-кривая.
 */
import {GLX,FSQ,clamp,ortho,lookAt,mulM,invM,frustum,boxIn,nrm3,cross3,rng} from './core.mjs';
import {NOISE,FRAME,LIGHT} from './glsl.mjs';import {bakeMaterials,MATS} from './materials.mjs';
import {createSky,SKYBG} from './sky.mjs';import {FACADE_VS,FACADE_FS} from './facade.mjs';
import {SOLID_VS,SOLID_FS,INST_VS,DEPTH_S,DEPTH_I,DEPTH_FS,HEIGHT_S,HEIGHT_FS} from './surfaces.mjs';import {INST_XF} from './surfaces.mjs';
import {carMeshes} from './cars.mjs';
import {baseMeshes,treeMesh,flowerMesh,leafTextures,textAtlas,FOLIAGE_VS,FOLIAGE_FS,LEAF_DEPTH_FS} from './meshes.mjs';
import {MAN_VS,MAN_D,manMeshes} from './people.mjs';import {TREES} from './town.mjs';
const VOLFS=(b)=>NOISE+`uniform sampler2D uH;uniform vec4 uO,uS;uniform vec3 uL;uniform float uY,uCell;uniform vec3 uSunK;in vec2 vq;${b?'layout(location=0) out vec4 oA;layout(location=1) out vec4 oB;':'layout(location=0) out vec4 oA;'}
float H(vec2 p){return textureLod(uH,(p-uO.xz)*uS.xz,0.).r;}
float lit(vec3 p){float s=1.,t=1.2;vec2 l=uL.xz;for(int i=0;i<LS;i++){vec3 q=p+uL*t;if(q.y>60.)break;s=min(s,smoothstep(1.,-1.,H(q.xz)-q.y));if(s<.02)return 0.;t*=1.45;}return s;}
void main(){vec2 p=uO.xz+vq/uS.xz;float y=uY;if(H(p)>y-.05){bool ok=false;for(int r=1;r<=4&&!ok;r++)for(int a=0;a<8;a++){float an=float(a)*.7854;vec2 q=p+vec2(cos(an),sin(an))*uCell*.6*float(r);if(H(q)<=y-.05){p=q;ok=true;break;}}
  if(!ok){oA=vec4(0.,.02,0.,.03);oB=vec4(0.);return;}}
 vec3 bn=vec3(0.);float op=0.;vec3 bo=vec3(0.);float r0=h21(ivec2(gl_FragCoord.xy),3)*.0;
 for(int a=0;a<ND;a++){float an=(float(a)+.5+r0)*6.2831853/float(ND);vec2 d=vec2(cos(an),sin(an));float tn=0.,t=1.1;float ht=-1.,hh=0.;
  for(int i=0;i<NS;i++){float h=H(p+d*t)-y;float k=h/t;if(h>0.&&ht<0.){ht=t;hh=h;}tn=max(tn,k);t*=1.42;}
  float sa=tn/sqrt(1.+tn*tn),al=atan(tn);op+=1.-sa;bn+=vec3(d.x,0.,d.y)*(.7854-.5*al-.5*sa*cos(al))+vec3(0.,.5*(1.-sa*sa),0.);
  // солнце, отражённое от стены напротив
  if(ht>0.){vec2 w=p+d*max(ht-1.4,.2);float fc=max(dot(vec3(-d.x,0.,-d.y),uL),0.);if(fc>.02){float l=0.;l+=lit(vec3(w.x,min(y,y+hh-.5),w.y));l+=lit(vec3(w.x,y+hh*.6,w.y));bo+=uSunK*vec3(1.,.90,.76)*l*.5*fc*.34*min(1.,(hh+y)/max(ht,1.)*.5+.25);}}
  // и от земли
  for(int g=0;g<2;g++){float gt=(y+1.5)*(g==0?.5:1.6)+1.;if(ht>0.&&gt>ht)continue;vec2 q=p+d*gt;float gh=H(q);if(gh<y+.5)bo+=uSunK*lit(vec3(q.x,gh+.3,q.y))*uL.y*.13*(g==0?1.:.7);}}
 float n=float(ND);op/=n;bn/=n;oA=vec4(bn/max(op,.05)*.55,op);oB=vec4(bo/n*2.,1.);}`;
const SSAO=`uniform sampler2D uD;uniform vec4 uP;uniform vec2 uR;in vec2 vq;out vec4 o;
float ld(vec2 q){float z=textureLod(uD,q,0.).r*2.-1.;return uP.x/(z+uP.y);}
void main(){float d=ld(vq);if(d>420.){o=vec4(1.);return;}vec2 px=1./vec2(textureSize(uD,0));vec3 P=vec3((vq*2.-1.)*uP.zw,1.)*d;float dl=ld(vq-vec2(px.x,0.)),dr=ld(vq+vec2(px.x,0.)),dt=ld(vq+vec2(0.,px.y)),db=ld(vq-vec2(0.,px.y));
 vec3 A=abs(dl-d)<abs(dr-d)?P-vec3(((vq-vec2(px.x,0.))*2.-1.)*uP.zw,1.)*dl:vec3(((vq+vec2(px.x,0.))*2.-1.)*uP.zw,1.)*dr-P,B=abs(db-d)<abs(dt-d)?P-vec3(((vq-vec2(0.,px.y))*2.-1.)*uP.zw,1.)*db:vec3(((vq+vec2(0.,px.y))*2.-1.)*uP.zw,1.)*dt-P;vec3 N=normalize(cross(B,A));if(dot(N,P)>0.)N=-N;
 float rad=clamp(1.1,d*.006,d*.10),ao=0.;float rr=rad/d;float ph=6.2831*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
 for(int i=0;i<NA;i++){float a=ph+float(i)*2.39996,r=(float(i)+.5)/float(NA);vec2 q=vq+vec2(cos(a),sin(a))*r*rr*.5/uP.zw;float e=ld(q);vec3 S=vec3((q*2.-1.)*uP.zw,1.)*e;vec3 v=S-P;float l=dot(v,v);ao+=max(dot(v,N)-.02*rad-.0015*d,0.)/(l+.08*rad*rad)*smoothstep(4.*rad*rad,0.,l)*rad;}
 ao=clamp(1.-ao*1.9/float(NA),0.,1.);o=vec4(mix(ao,1.,smoothstep(250.,420.,d)),min(d/500.,1.),0.,1.);}`;
const BLUR=`uniform sampler2D uT;uniform vec2 uR;in vec2 vq;out vec4 o;void main(){vec2 c=texture(uT,vq).rg;float s=c.r*2.,w=2.;for(int i=-2;i<=2;i++){if(i==0)continue;vec2 t=texture(uT,vq+uR*float(i)).rg;float k=max(0.,1.-abs(t.g-c.g)*60./max(c.g,.02));s+=t.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`;
const DOWN=`uniform sampler2D uT;uniform vec2 uR;uniform float uK;in vec2 vq;out vec4 o;vec3 t(float x,float y){vec3 c=texture(uT,vq+vec2(x,y)*uR).rgb;if(uK>0.){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=max(l-uK,0.)/max(l,1e-3);c/=1.+l*.04;}return c;}
void main(){o=vec4(t(0.,0.)*.25+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.1875,1.);}`;
const UP=`uniform sampler2D uT;uniform vec2 uR;uniform float uK;in vec2 vq;out vec4 o;vec3 t(float x,float y){return texture(uT,vq+vec2(x,y)*uR).rgb;}void main(){o=vec4((t(0.,0.)*4.+(t(-1.,0.)+t(1.,0.)+t(0.,1.)+t(0.,-1.))*2.+t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))/16.*uK,1.);}`;
// автоэкспозиция: среднее логарифмическое яркости, частичная подстройка
const EXPS=`uniform sampler2D uT;uniform vec4 uK;in vec2 vq;out vec4 o;void main(){float s=0.,w=0.;for(int y=0;y<14;y++)for(int x=0;x<24;x++){vec2 q=(vec2(x,y)+.5)/vec2(24.,14.);vec3 c=textureLod(uT,q,0.).rgb;float l=min(dot(c,vec3(.3,.59,.11)),4.);float k=1.-.55*smoothstep(.55,1.,q.y);s+=log(l+.004)*k;w+=k;}float a=exp(s/w);float e=clamp(pow(uK.x/a,uK.y),.80,uK.z);o=vec4(e,a,0.,uK.w);}`;
// местная яркость: крупное размытое поле — тени чуть светлее, небо чуть гуще
const LOCAL=`uniform sampler2D uT;uniform vec2 uR;in vec2 vq;out vec4 o;void main(){float s=0.;for(int j=0;j<5;j++)for(int i=0;i<5;i++){vec3 c=min(textureLod(uT,vq+(vec2(i,j)*.2-.4)*uR,0.).rgb,vec3(6.));s+=log(dot(c,vec3(.3,.59,.11))+.006);}o=vec4(s/25.,0.,0.,1.);}`;
// тон-кривая AgX: света не выгорают, цвета к светам мягко бледнеют
const AGX=`vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
 return mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;}
`;
const FINAL=AGX+`uniform sampler2D uT,uB,uA;uniform vec4 uE;in vec2 vq;out vec4 o;float g(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
uniform sampler2D uX,uL;void main(){vec2 X=texelFetch(uX,ivec2(0),0).rg;vec3 c=texture(uT,vq).rgb*X.r*clamp(pow(X.g/exp(texture(uL,vq).r),uE.w),.72,2.1);vec3 b=texture(uB,vq).rgb;float a=mix(1.,texture(uA,vq).r,uE.z);float l=max(c.r,max(c.g,c.b));c*=mix(a,1.,smoothstep(1.5,5.,l));c+=b*uE.y;vec2 v=vq-.5;c*=1.-dot(v,v)*.28;c*=uE.x;
 c=agx(c*1.50);float y=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(y),c,1.38),0.);c=mix(c,c*c*(3.-2.*c),.72);c*=mix(vec3(.985,.995,1.02),vec3(1.015,1.,.985),smoothstep(.2,.8,y));o=vec4(c+(g(gl_FragCoord.xy)-.5)/255.,1.);}`;

export class Renderer{
  constructor(cv,o){this.o=o=Object.assign({low:false,shadow:2048,mat:512,msaa:4,ssao:true,sky:[2048,512],vol:2.4},o);
    const gl=cv.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:!!o.keep});if(!gl)throw new Error('нет WebGL2');
    this.cv=cv;this.gl=gl;const g=this.g=new GLX(gl);if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw new Error('нет дробных буферов');
    this.multi=gl.getExtension('WEBGL_multi_draw');this.u=new Float32Array(180);this.ub=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,this.ub);gl.bufferData(gl.UNIFORM_BUFFER,this.u,gl.DYNAMIC_DRAW);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,this.ub);
    const D=[...(o.low?['LOWQ']:[]),'QTRACE '+(o.low?0:13)],H=NOISE+FRAME+LIGHT+MATS;const p=this.p={};
    p.wall=g.program('стены',FACADE_VS(FRAME),FACADE_FS(H),D);p.solid=g.program('поверхности',SOLID_VS(FRAME),SOLID_FS(H),D);p.inst=g.program('детали',INST_VS(FRAME),SOLID_FS(H),D);
    p.leaf=g.program('листва',FOLIAGE_VS(FRAME,INST_XF),FOLIAGE_FS(H),D);p.dS=g.program('тень',DEPTH_S,DEPTH_FS);p.dI=g.program('тень деталей',DEPTH_I,DEPTH_FS);p.man=g.program('люди',MAN_VS(FRAME),SOLID_FS(H),D);p.dM=g.program('тень людей',MAN_D(FRAME),DEPTH_FS);p.dL=g.program('тень листвы',FOLIAGE_VS(FRAME,INST_XF),LEAF_DEPTH_FS);
    p.h=g.program('высоты',HEIGHT_S,HEIGHT_FS);p.vol=g.program('объём',FSQ,VOLFS(true),o.low?['ND 6','NS 9','LS 7']:['ND 10','NS 12','LS 10']);p.sky=g.program('фон',SKYBG.vs,SKYBG.fs(FRAME));
    p.ssao=g.program('ssao',FSQ,SSAO,['NA 12']);p.blur=g.program('размытие',FSQ,BLUR);p.down=g.program('вниз',FSQ,DOWN);p.up=g.program('вверх',FSQ,UP);p.fin=g.program('итог',FSQ,FINAL);p.exp=g.program('экспозиция',FSQ,EXPS);p.loc=g.program('местная яркость',FSQ,LOCAL);
    p.noise=g.program('шум',FSQ,NOISE+`in vec2 vq;out vec4 o;void main(){vec4 v=vec4(fbm(vq,ivec2(6),5,3),fbm(vq,ivec2(6),5,31),fbm(vq,ivec2(8),6,57),fbm(vq,ivec2(5),6,83));o=clamp((v-.5)*2.1+.5,0.,1.);}`);
    this.mesh={};this.vis={};this.sunDir=nrm3([-0.6,0.6,0.5]);this.cas=[0,1,2].map(()=>({key:'',skey:'',m:new Float32Array(16)}));this.scene=null;this.sets={main:{b:new Map(),pos:null},live:{b:new Map(),n:0}};for(let i=0;i<3;i++)this.sets['s'+i]={b:new Map()};this.lodK=1;this.stat={}}
  // подготовка, не зависящая от города
  *prepare(){const g=this.g,gl=this.gl,o=this.o,m=bakeMaterials(g,o.mat);yield* g.wait(m.progs,'Материалы',0.01,0.02);for(let i=0;i<m.n;i++){m.step(i);yield ['Материалы',0.02+0.5*i/m.n]}m.end();this.mat=m;
    this.noise=g.tex({w:256,h:256,ifmt:gl.RGBA8,levels:9,wrap:gl.REPEAT,aniso:4});const fb=g.fbo();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.noise.t,0);gl.viewport(0,0,256,256);g.use(this.p.noise);g.tri();g.mips(this.noise);
    this.leaf=leafTextures(g);yield ['Детали',0.56];const B=baseMeshes();for(const k in B)this.addMesh(k,B[k]);for(const Q of [carMeshes(),manMeshes()])for(const k in Q)this.addMesh(k,Q[k]);yield ['Деревья',0.6];
    for(let i=0;i<TREES.length;i++){const t=TREES[i],mk=(q,x)=>{const a=treeMesh(t.seed,Object.assign({},t,x));this.addMesh('tree'+i+q,a.trunk);this.addLeaf('tree'+i+q,a.leaf)};mk('',{cards:Math.round(t.cards*(o.low?0.6:1))});mk('_1',{cards:Math.round(t.cards*0.34),cs:t.cs*1.5,low:1});mk('_2',{cards:Math.round(t.cards*0.075),cs:t.cs*2.7,low:2});yield ['Деревья',0.6+0.02*i]}
    [['',58,0.27],['_1',22,0.42],['_2',9,0.62]].forEach(([q,n,c],i)=>{const a=flowerMesh(n,c,41+i);this.addMesh('flower'+q,a.trunk);this.addLeaf('flower'+q,a.leaf)});
    this.sky=createSky(g,{w:o.sky[0],h:o.sky[1],low:o.low});this.sky.noise();yield ['Небо',0.72];yield* this.paintSky(0.72,0.94);
    const S=o.shadow;this.shT=g.tex({target:gl.TEXTURE_2D_ARRAY,w:S,h:S,d:3,ifmt:gl.DEPTH_COMPONENT24,compare:true,min:gl.LINEAR,mag:gl.LINEAR});this.shF=[0,1,2].map((i)=>{const f=g.fbo();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,this.shT.t,0,i);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.clear(gl.DEPTH_BUFFER_BIT);return f});
    Object.assign(g.units,{uMatA:m.A,uMatN:m.N,uNoise:this.noise,uLeaf:this.leaf,uShadow:this.shT,uEnv:this.sky.env,uSky:this.sky.sky});yield* g.wait(Object.values(this.p),'Шейдеры',0.95,1);for(const P of Object.values(this.p)){g.check(P);yield ['Шейдеры',1]}yield ['Готово',1]}
  *paintSky(a,b){const o=this.o,N=o.low?16:12;for(let k=0;k<N;k++){this.sky.band(this.sunDir,o.cov==null?0.5:o.cov,o.seed==null?0.3:o.seed,k,N);yield ['Небо',a+(b-a)*k/N]}this.sky.finish(this.sunDir,[0.16,0.15,0.13].map((v)=>v*1.6))}
  // смена положения солнца: небо, отражения и свет вокруг домов заново
  *resky(){yield* this.paintSky(0,0.7);const S=this.scene;for(const k of ['hm','vA','vB','lm'])this.g.del(S[k]);yield* this.volume(S.T);this.cas.forEach((c)=>c.key=c.skey='')}
  addMesh(k,m){const g=this.g,gl=this.gl;this.mesh[k]={man:m.man||false,R:m.R||0,F:g.buffer(m.F),U:g.buffer(m.U),X:g.buffer(m.X,gl.ELEMENT_ARRAY_BUFFER),n:m.X.length,px:m.px||0,L:m.L}}
  addLeaf(k,m){const g=this.g,gl=this.gl;this.mesh[k].leaf={F:g.buffer(m.F),X:g.buffer(m.X,gl.ELEMENT_ARRAY_BUFFER),n:m.X.length}}
  instVao(m,F,U,leaf){const g=this.g,gl=this.gl,f=gl.FLOAT,b=gl.BYTE,ub=gl.UNSIGNED_BYTE,I=[{buf:F,attrs:[[5,4,f,0,32,0,1],[6,4,f,0,32,16,1]]},{buf:U,attrs:[[7,4,ub,1,8,0,1],[8,4,ub,0,8,4,1,true]]}];
    return leaf?g.vao([{buf:m.leaf.F,attrs:[[0,3,f,0,40,0],[1,2,f,0,40,12],[2,3,f,0,40,20],[3,2,f,0,40,32]]},...I],m.leaf.X):g.vao([{buf:m.F,attrs:[[0,3,f,0,20,0],[1,2,f,0,20,12]]},{buf:m.U,attrs:[[2,4,b,1,12,0],[3,4,ub,1,12,4],[4,4,ub,0,12,8,0,true]]},...I],m.X)}
  // город → видеопамять. Стены, поверхности и наклейки лежат в общих буферах, клетка — диапазон индексов
  *upload(T){this.drop();const g=this.g,gl=this.gl,out=T.out,cells=[];for(const m of out.g)for(const c of m.values())cells.push(c);const Sc={T,cells:[],I:[],buf:[],vao:{}};const R=(b)=>{Sc.buf.push(b);return b};
    const f=gl.FLOAT,b=gl.BYTE,ub=gl.UNSIGNED_BYTE;
    for(const k of ['W','S','D','F']){let nv=0,ni=0;for(const c of cells){nv+=c[k].n;ni+=c[k].X.n}const F=new Float32Array(nv*5),us=k==='W'?2:3,U=new Uint32Array(nv*us),X=new Uint32Array(ni);let v=0,x=0;
      for(const c of cells){const q=c[k];if(!q.n)continue;F.set(q.F.done(),v*5);U.set(q.U.done(),v*us);const s=q.X.done();for(let i=0;i<s.length;i++)X[x+i]=s[i]+v;c['r'+k]=[x,s.length];const P=q.F.a;let B=c.bb||(c.bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9]);for(let i=0;i<q.n;i++){const o=i*5;for(let d=0;d<3;d++){const w=P[o+d];if(w<B[d])B[d]=w;if(w>B[d+3])B[d+3]=w}}v+=q.n;x+=s.length;q.F=q.U=q.X=null}
      if(ni){const bF=R(g.buffer(F)),bU=R(g.buffer(U)),bX=R(g.buffer(X,gl.ELEMENT_ARRAY_BUFFER));Sc.vao[k]=k==='W'?g.vao([{buf:bF,attrs:[[0,3,f,0,20,0],[1,2,f,0,20,12]]},{buf:bU,attrs:[[2,4,b,1,8,0],[3,1,gl.UNSIGNED_INT,0,8,4,0,true]]}],bX):g.vao([{buf:bF,attrs:[[0,3,f,0,20,0],[1,2,f,0,20,12]]},{buf:bU,attrs:[[2,4,b,1,12,0],[3,4,ub,1,12,4],[4,4,ub,0,12,8,0,true]]}],bX)}Sc['n'+k]=ni/3;yield ['Загрузка',0.92]}
    let nt=0;for(const c of cells){for(const key in c.I){const I=c.I[key],F=I.F.done(),U=I.U.done(),m=this.mesh[I.mesh];if(!m)throw new Error('нет образца '+I.mesh);const fl=I.mesh==='flower',tree=fl||I.mesh.startsWith('tree'),car=I.mesh.startsWith('car'),big=car||I.mesh.startsWith('lamp')||m.R||0,B=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
        for(let i=0;i<I.n;i++){const o=i*8,r=tree?7*F[o+4]:Math.max(Math.abs(F[o+4]),Math.abs(F[o+5]),Math.abs(F[o+6]))*(big?4.5:1),h=tree?15*F[o+5]:r;if(F[o]-r<B[0])B[0]=F[o]-r;if(F[o+1]-(tree?0:r)<B[1])B[1]=F[o+1]-(tree?0:r);if(F[o+2]-r<B[2])B[2]=F[o+2]-r;if(F[o]+r>B[3])B[3]=F[o]+r;if(F[o+1]+h>B[4])B[4]=F[o+1]+h;if(F[o+2]+r>B[5])B[5]=F[o+2]+r}
        Sc.I.push({mesh:I.mesh,lod:I.lod,F:F.slice(),U:U.slice(),n:I.n,bb:B,tree,car,fl,in:false});nt+=I.n*m.n/3}
      if(c.rW||c.rS||c.rD||c.rF)Sc.cells.push({bb:c.bb,W:c.rW,S:c.rS,D:c.rD,F:c.rF,l:c.l});c.I=null}
    yield ['Загрузка',0.95];
    const nw=out.nw,h=Math.max(1,Math.ceil(nw/256)),D=new Float32Array(2048*h*4);D.set(out.walls.done());Sc.walls=g.tex({w:2048,h,ifmt:gl.RGBA32F,fmt:gl.RGBA,type:gl.FLOAT,min:gl.NEAREST,mag:gl.NEAREST,data:D});if(Sc.text)g.del(Sc.text);Sc.text=textAtlas(g,T.names);g.units.uWalls=Sc.walls;g.units.uText=Sc.text;Sc.nI=nt;
    this.scene=Sc;this.sets.main.pos=null;this.cas.forEach((c)=>c.key=c.skey='');yield ['Свет',0.97];yield* this.volume(T);yield ['Готово',1]}
  drop(){const S=this.scene;if(!S)return;const gl=this.gl;for(const b of S.buf)gl.deleteBuffer(b);for(const k in S.vao)gl.deleteVertexArray(S.vao[k]);for(const k of ['walls','text','hm','vA','vB','lm'])this.g.del(S[k]);this.scene=null}
  // вечерний свет: где на земле светят фонари (r) и витрины (g)
  lampMap(T,x0,z0,sx,sz){const g=this.g,gl=this.gl,n=clamp(Math.ceil(Math.max(sx,sz)/0.9),128,1024),A=new Float32Array(n*n*2),kx=n/sx,kz=n/sz;
    const spot=(x,z,ch,R,f)=>{const i0=Math.max(0,Math.floor((x-R-x0)*kx)),i1=Math.min(n-1,Math.ceil((x+R-x0)*kx)),j0=Math.max(0,Math.floor((z-R-z0)*kz)),j1=Math.min(n-1,Math.ceil((z+R-z0)*kz));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=(i+0.5)/kx+x0-x,dz=(j+0.5)/kz+z0-z,d=dx*dx+dz*dz;if(d<R*R)A[(j*n+i)*2+ch]+=f(d)*(1-d/(R*R))}};
    for(const p of T.lamps||[])spot(p[0],p[1],0,17,(d)=>9/(d+9));
    for(const h of T.houses)if(h.fronts)for(const f of h.fronts){const e=f.e;for(let u=f.u-f.w/2+0.6;u<f.u+f.w/2;u+=1.2)spot(e.a[0]+e.d[0]*u+e.o[0]*1.0,e.a[1]+e.d[1]*u+e.o[1]*1.0,1,6,(d)=>0.42*2.2/(d+2.2))}
    const D=new Uint8Array(n*n*2);for(let i=0;i<D.length;i++)D[i]=Math.min(255,A[i]*160);return g.tex({w:n,h:n,ifmt:gl.RG8,fmt:gl.RG,type:gl.UNSIGNED_BYTE,data:D})}
  // карта высот сверху и объём видимости неба + отражённого солнца
  *volume(T){const g=this.g,gl=this.gl,S=this.scene,b=this.o.volBox||T.bounds,mg=this.o.volBox?0:70,x0=b[0]-mg,z0=b[1]-mg,sx=b[2]-b[0]+2*mg,sz=b[3]-b[1]+2*mg,YM=52;let mx=20;for(const h of T.houses)if(h.main||h.near)mx=Math.max(mx,(h.top||h.h)+2);const ym=Math.min(YM,mx+6);
    const hs=clamp(Math.ceil(Math.max(sx,sz)/(this.o.low?1.2:0.6)),256,2048);S.hm=g.tex({w:hs,h:hs,ifmt:gl.R16F});const fb=g.fbo(),dr=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,dr);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,hs,hs);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,S.hm.t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dr);
    gl.viewport(0,0,hs,hs);gl.clearColor(0,0,0,1);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    // вид сверху: x → u, z → v
    const M=new Float32Array([2/sx,0,0,0, 0,0,-2/220,0, 0,2/sz,0,0, -2*x0/sx-1,-2*z0/sz-1,1-2*10/220,1]);g.use(this.p.h);g.m('uM',M);const box=[x0,-5,z0,x0+sx,200,z0+sz],hit=(c)=>c.bb[3]>box[0]&&c.bb[0]<box[3]&&c.bb[5]>box[2]&&c.bb[2]<box[5];
    for(const k of ['W','S']){if(!S.vao[k])continue;gl.bindVertexArray(S.vao[k]);for(const c of S.cells)if(c[k]&&hit(c))gl.drawElements(gl.TRIANGLES,c[k][1],gl.UNSIGNED_INT,c[k][0]*4)}
    gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(dr);
    const cs=Math.max(this.o.vol*(this.o.low?1.5:1),Math.max(sx,sz)/440),nx=Math.ceil(sx/cs),nz=Math.ceil(sz/cs),ny=this.o.low?9:13;S.vA=g.tex({target:gl.TEXTURE_3D,w:nx,h:nz,d:ny,ifmt:gl.RGBA16F});S.vB=g.tex({target:gl.TEXTURE_3D,w:nx,h:nz,d:ny,ifmt:gl.RGBA16F});
    S.v0=[x0,0,z0];S.v1=[1/sx,1/ym,1/sz];S.lm=this.lampMap(T,x0,z0,sx,sz);Object.assign(g.units,{uHeight:S.hm,uVolA:S.vA,uVolB:S.vB,uLamp:S.lm});const f2=g.fbo(),sc=this.sky.sun.map((v)=>v*SUNK);gl.disable(gl.DEPTH_TEST);
    for(let k=0;k<ny;k++){gl.bindFramebuffer(gl.FRAMEBUFFER,f2);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,S.vA.t,0,k);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,S.vB.t,0,k);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.viewport(0,0,nx,nz);g.use(this.p.vol,{uH:S.hm});g.f('uO',x0,0,z0,0);g.f('uS',1/sx,0,1/sz,0);g.f('uL',...this.sunDir);g.f('uSunK',...sc);g.f('uCell',cs);g.f('uY',Math.pow((k+0.5)/ny,1/0.6)*ym+0.1);g.tri();yield ['Свет',0.97+0.03*k/ny]}
    gl.deleteFramebuffer(f2);S.on=true}
  size(w,h){w=Math.max(8,Math.round(w));h=Math.max(8,Math.round(h));if(this.w===w&&this.h===h)return;this.w=w;this.h=h;const g=this.g,gl=this.gl;if(this.rt)for(const k of ['c','d','ao','ao2'])g.del(this.rt[k]);const R=this.rt||(this.rt={fm:g.fbo(),fr:g.fbo(),fx:g.fbo(),rc:gl.createRenderbuffer(),rd:gl.createRenderbuffer()});
    const s=Math.min(this.o.msaa,gl.getParameter(gl.MAX_SAMPLES)),F=this.o.low?gl.R11F_G11F_B10F:gl.RGBA16F;gl.bindRenderbuffer(gl.RENDERBUFFER,R.rc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,F,w,h);gl.bindRenderbuffer(gl.RENDERBUFFER,R.rd);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.fm);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,R.rc);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,R.rd);const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(st!==gl.FRAMEBUFFER_COMPLETE)throw new Error('буфер кадра '+st);
    R.c=g.tex({w,h,ifmt:F});R.d=g.tex({w,h,ifmt:gl.DEPTH_COMPONENT24,min:gl.NEAREST,mag:gl.NEAREST});gl.bindFramebuffer(gl.FRAMEBUFFER,R.fr);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,R.c.t,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,R.d.t,0);
    const hw=Math.ceil(w/2),hh=Math.ceil(h/2);R.ao=g.tex({w:hw,h:hh,ifmt:gl.RG8});R.ao2=g.tex({w:hw,h:hh,ifmt:gl.RG8});if(R.bl)R.bl.forEach((t)=>g.del(t));R.bl=[];let a=hw,b=hh;for(let i=0;i<5&&a>8&&b>8;i++){R.bl.push(g.tex({w:a,h:b,ifmt:F}));a=Math.ceil(a/2);b=Math.ceil(b/2)}
    if(!this.white){const f=new Uint8Array([255,255,255,255]);this.white=g.tex({w:1,h:1,ifmt:gl.RGBA8,fmt:gl.RGBA,type:gl.UNSIGNED_BYTE,data:f})}}
  draw(prog,vao,list,k){const gl=this.gl;gl.bindVertexArray(vao);if(this.multi&&list.length>1){const c=new Int32Array(list.length),o=new Int32Array(list.length);list.forEach((q,i)=>{c[i]=q[k][1];o[i]=q[k][0]*4});this.multi.multiDrawElementsWEBGL(gl.TRIANGLES,c,0,gl.UNSIGNED_INT,o,0,list.length);this.stat.calls++}else for(const q of list){gl.drawElements(gl.TRIANGLES,q[k][1],gl.UNSIGNED_INT,q[k][0]*4);this.stat.calls++}for(const q of list)this.stat.tri+=q[k][1]/3}
  // пачка — все видимые копии одного образца: один буфер, один вызов
  batch(set,mesh){let q=set.b.get(mesh);if(!q){q={mesh,n:0,cap:0,F:null,U:null,v:{},bF:null,bU:null};set.b.set(mesh,q)}return q}
  room(q,k){if(q.n+k<=q.cap)return;const c=Math.max(64,q.cap*2,q.n+k),F=new Float32Array(c*8),U=new Uint32Array(c*2);if(q.F){F.set(q.F.subarray(0,q.n*8));U.set(q.U.subarray(0,q.n*2))}q.F=F;q.U=U;q.cap=c}
  putAll(set,mesh,I){const q=this.batch(set,mesh);this.room(q,I.n);q.F.set(I.F,q.n*8);q.U.set(I.U,q.n*2);q.n+=I.n}
  putOne(set,mesh,I,i){const q=this.batch(set,mesh);if(q.n===q.cap)this.room(q,1);const a=q.F,b=I.F;let o=q.n*8,k=i*8;for(let j=0;j<8;j++)a[o++]=b[k++];q.U[q.n*2]=I.U[i*2];q.U[q.n*2+1]=I.U[i*2+1];q.n++}
  clear(set){for(const q of set.b.values())q.n=0}
  flush(set){const gl=this.gl;gl.bindVertexArray(null);for(const q of set.b.values()){if(!q.n)continue;if(!q.bF){q.bF=gl.createBuffer();q.bU=gl.createBuffer()}gl.bindBuffer(gl.ARRAY_BUFFER,q.bF);gl.bufferData(gl.ARRAY_BUFFER,q.F.subarray(0,q.n*8),gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,q.bU);gl.bufferData(gl.ARRAY_BUFFER,q.U.subarray(0,q.n*2),gl.DYNAMIC_DRAW)}}
  drawB(q,leaf){const gl=this.gl,m=this.mesh[q.mesh],e=leaf?m.leaf:m;if(!e||!e.n||!q.n)return;this.g.f('PITCHX',m.px);const k=leaf?'~':'-';gl.bindVertexArray(q.v[k]||(q.v[k]=this.instVao(m,q.bF,q.bU,leaf)));gl.drawElementsInstanced(gl.TRIANGLES,e.n,gl.UNSIGNED_INT,0,q.n);this.stat.calls++;const t=e.n/3*q.n;this.stat.tri+=t;if(this.prof){const n=q.mesh+(leaf?'~':'');this.prof[n]=(this.prof[n]||0)+t}}
  // подвижное (люди, машины): заполняется заново каждый кадр
  live(mesh,x,y,z,yaw,sx,sy,sz,pitch,u0,u1){const S=this.sets.live,q=this.batch(S,mesh);if(q.n===q.cap)this.room(q,1);const a=q.F,o=q.n*8;a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=yaw;a[o+4]=sx;a[o+5]=sy;a[o+6]=sz;a[o+7]=pitch;q.U[q.n*2]=u0;q.U[q.n*2+1]=u1;q.n++;S.n++}
  liveBegin(){this.clear(this.sets.live);this.sets.live.n=0}
  liveEnd(){this.flush(this.sets.live)}
  // отбор копий для камеры: с запасом по краям, чтобы не пересобирать буферы каждый кадр
  collect(cam,pl,kq){const S=this.scene,M=this.sets.main,e=cam.eye,LD=[80*kq,330*kq,1e9],far=620*kq,bd=(b)=>Math.hypot(Math.max(b[0]-e[0],0,e[0]-b[3]),Math.max(b[1]-e[1],0,e[1]-b[4]),Math.max(b[2]-e[2],0,e[2]-b[5]));
    let need=!M.pos||M.kq!==kq;if(!need){const mv=Math.hypot(e[0]-M.pos[0],e[1]-M.pos[1],e[2]-M.pos[2]);need=mv>Math.max(1.2,cam.focus*0.04)}
    if(!need)for(const I of S.I){if(I.in||!boxIn(pl,I.bb))continue;const d=bd(I.bb);if(I.tree&&!I.fl||(I.car?d<far:d<LD[I.lod])){need=true;break}}
    if(!need&&M.dir&&M.dir[0]*cam.dir[0]+M.dir[1]*cam.dir[1]+M.dir[2]*cam.dir[2]<0.94)need=true;
    if(!need)return M;
    M.pos=e.slice();M.dir=cam.dir.slice();M.kq=kq;this.clear(M);const mg=8+cam.focus*0.07,px=pl.map((p)=>[p[0],p[1],p[2],p[3]+mg]),n1=(42*kq)**2,n2=(125*kq)**2,c1=(38*kq)**2,c2=(105*kq)**2,c3=far*far;
    for(const I of S.I){I.in=false;if(!boxIn(px,I.bb))continue;const d=bd(I.bb);if((I.fl||!I.tree)&&d>(I.car?far:LD[I.lod]*1.06))continue;I.in=true;
      if(!I.tree&&!I.car){const l=d>SWAP*kq&&this.mesh[I.mesh+'_lo'];this.putAll(M,l?I.mesh+'_lo':I.mesh,I);continue}
      const F=I.F,near=I.mesh,mid=near+(I.tree?'_1':'_lo'),lo=near+(I.tree?'_2':'_far');
      for(let i=0,o=0;i<I.n;i++,o+=8){const x=F[o],y=F[o+1]+(I.tree?5:1),z=F[o+2];let ok=true;for(let k=0;k<6;k++){const p=px[k];if(p[0]*x+p[1]*y+p[2]*z+p[3]<-8){ok=false;break}}if(!ok)continue;const dx=x-e[0],dy=y-e[1],dz=z-e[2],q=dx*dx+dy*dy+dz*dz;if(I.tree)this.putOne(M,q<n1?near:q<n2?mid:lo,I,i);else if(q<c3)this.putOne(M,q<c1?near:q<c2?mid:lo,I,i)}}
    this.flush(M);this.stat.gather=(this.stat.gather||0)+1;return M}
  // каскады теней: радиусы растут вместе с расстоянием до точки взгляда
  shadows(cam){const gl=this.gl,g=this.g,S=this.scene,L=this.sunDir,R=this.o.shadow,z=L,x=nrm3(cross3([0,1,0],z)),y=cross3(z,x),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    let upd=0;this.late=false;const d0=cam.focus,q=(v)=>Math.pow(1.3,Math.round(Math.log(v)/Math.log(1.3)));const r0=q(clamp(d0*0.66,26,440)),r1=q(clamp(d0*2.3,95,1000)),r2=q(clamp(d0*7,420,2400)),rad=[r0,r1,r2];
    for(let i=0;i<3;i++){const c=this.cas[i],r=rad[i],fwd=[0,1,2].map((k)=>cam.at[k]);const ct=i===0?fwd:fwd.map((v,k)=>v+cam.dir[k]*r*(cam.walk?0.55:0.25)*(k===1?0:1));if(i===0&&cam.walk)for(let k=0;k<3;k++)ct[k]=cam.eye[k]+cam.dir[k]*r*(k===1?0:0.75);const tx=2*r/R,snap=i===0?(cam.walk?32:72):64;const u=Math.round(dot(ct,x)/tx/snap)*tx*snap,v=Math.round(dot(ct,y)/tx/snap)*tx*snap;const key=[r.toFixed(2),u.toFixed(2),v.toFixed(2),L.join()].join('|');
      const lv=this.sets.live,dyn=i===0&&lv.n>0;if(c.key===key&&!dyn){this.setCas(i,c.m,c.tx,c.bias);continue}
      // не больше одного каскада за кадр: старый снимок теней остаётся верным, просто чуть сдвинут
      const stale=dyn?c.skey!==key:true;if(stale&&c.ready&&c.r===r&&c.sun===L.join()&&upd>0){this.late=true;if(!dyn){this.setCas(i,c.m,c.tx,c.bias);continue}}else if(stale){upd++;c.ready=true;c.r=r;c.sun=L.join()}
      const dz=900,wz=dot(ct,z);const M=new Float32Array(16);for(let k=0;k<3;k++){M[k*4]=x[k]/r;M[k*4+1]=y[k]/r;M[k*4+2]=-z[k]/dz}M[12]=-u/r;M[13]=-v/r;M[14]=wz/dz;M[15]=1;
      if(dyn&&!this.shS){this.shS=g.tex({w:R,h:R,ifmt:gl.DEPTH_COMPONENT24,min:gl.NEAREST,mag:gl.NEAREST});this.shSF=g.fbo();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shSF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shS.t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
      gl.viewport(0,0,R,R);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
      if(!dyn||c.skey!==key){gl.bindFramebuffer(gl.FRAMEBUFFER,dyn?this.shSF:this.shF[i]);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
        const pl=frustum(M),vis=S.cells.filter((k)=>k.bb&&boxIn(pl,k.bb)),T=this.sets['s'+i],near=i===0&&r<60;g.use(this.p.dS);g.m('uM',M);for(const k of ['W','S'])if(S.vao[k])this.draw(this.p.dS,S.vao[k],vis.filter((c)=>c[k]),k);
        const ls=i===0?(r<70?0:1):i===1?(r<260?1:2):2;this.clear(T);for(const I of S.I){if(FLATM.has(I.mesh)||!(I.lod>=ls||I.tree&&!I.fl&&r<1200)||!boxIn(pl,I.bb))continue;if(!I.tree&&!I.car){this.putAll(T,this.mesh[I.mesh+'_lo']?I.mesh+'_lo':I.mesh,I);continue}if(I.car&&r>420)continue;const nm=I.mesh+(I.tree?(near?'':r<230?'_1':'_2'):near?'':i===0?'_lo':'_far');for(let q=0,o=0;q<I.n;q++,o+=8){const X=I.F[o],Y=I.F[o+1]+4,Z=I.F[o+2];let ok=true;for(let k=0;k<4;k++){const p=pl[k];if(p[0]*X+p[1]*Y+p[2]*Z+p[3]<-9){ok=false;break}}if(ok)this.putOne(T,nm,I,q)}}
        this.flush(T);g.use(this.p.dI);g.m('uM',M);for(const q of T.b.values())this.drawB(q);gl.disable(gl.POLYGON_OFFSET_FILL);g.use(this.p.dL);g.m('uM',M);g.f('uD',1);for(const q of T.b.values())if(this.mesh[q.mesh].leaf)this.drawB(q,true);c.skey=dyn?key:''}
      if(dyn){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.shSF);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.shF[0]);gl.blitFramebuffer(0,0,R,R,0,0,R,R,gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,this.shF[0]);gl.enable(gl.POLYGON_OFFSET_FILL);
        g.use(this.p.dI);g.m('uM',M);for(const q of lv.b.values())if(q.n&&!this.mesh[q.mesh].man)this.drawB(q);g.use(this.p.dM);g.m('uM',M);for(const q of lv.b.values())if(q.n&&this.mesh[q.mesh].man)this.drawB(q)}
      gl.disable(gl.POLYGON_OFFSET_FILL);
      const m2=mulM(new Float32Array([.5,0,0,0,0,.5,0,0,0,0,.5,0,.5,.5,.5,1]),M);c.key=dyn?'':key;c.m=m2;c.tx=tx;c.bias=(0.05+tx*0.9)/(2*dz);this.setCas(i,m2,tx,c.bias)}}
  setCas(i,m,tx,bias){this.u.set(m,32+i*16);this.u.set([tx,bias,this.o.shadow,0],132+i*4)}
  frame(cam,t){const gl=this.gl,g=this.g,S=this.scene,u=this.u,R=this.rt;if(!S||!S.on)return;this.stat.calls=this.stat.tri=0;
    const VP=mulM(cam.P,cam.V);u.set(VP,0);u.set(invM(VP),16);u.set([...cam.eye,t],80);u.set([...this.sunDir,this.o.night||0],84);const sc=this.sky.sun.map((v)=>v*SUNK);u.set([...sc,EXPO],88);u.set([1/(this.o.fog||10500),1/850,1/5600,0],92);u.set(this.sky.sh,96);u.set([...S.v0,0],144);u.set([...S.v1,0],148);u.set([this.w,this.h,1/this.w,1/this.h],152);u.set(this.sky.haze,160);
    gl.bindBuffer(gl.UNIFORM_BUFFER,this.ub);gl.bufferSubData(gl.UNIFORM_BUFFER,0,u);this.shadows(cam);this.stat.sh=this.stat.tri;this.stat.tri=0;gl.bindBuffer(gl.UNIFORM_BUFFER,this.ub);gl.bufferSubData(gl.UNIFORM_BUFFER,0,u);
    const pl=frustum(VP),e=cam.eye,dist=(b)=>Math.hypot(Math.max(b[0]-e[0],0,e[0]-b[3]),Math.max(b[1]-e[1],0,e[1]-b[4]),Math.max(b[2]-e[2],0,e[2]-b[5]));
    const px=2*Math.tan(cam.fov/2)/this.h,kq=Math.min(1.05,(this.o.low?0.72:1)*this.lodK*(0.00087/px));// дальности мелочи — от размера пикселя
    const vis=[];for(const c of S.cells)if(boxIn(pl,c.bb)){c.d=dist(c.bb);vis.push(c)}vis.sort((a,b)=>a.d-b.d);const B=this.collect(cam,pl,kq),lv=this.sets.live;
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.fm);gl.viewport(0,0,this.w,this.h);gl.depthMask(true);gl.clearDepth(1);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
    if(S.vao.W){g.use(this.p.wall);this.draw(0,S.vao.W,vis.filter((c)=>c.W),'W')}
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);g.use(this.p.inst);for(const q of B.b.values())this.drawB(q);for(const q of lv.b.values())if(q.n&&!this.mesh[q.mesh].man)this.drawB(q);
    if(lv.n){g.use(this.p.man);for(const q of lv.b.values())if(q.n&&this.mesh[q.mesh].man)this.drawB(q)}
    g.use(this.p.leaf);g.f('uD',0);for(const q of B.b.values())if(q.n&&this.mesh[q.mesh].leaf)this.drawB(q,true);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if(S.vao.S||S.vao.F){g.use(this.p.solid);if(S.vao.S)this.draw(0,S.vao.S,vis.filter((c)=>c.S),'S');if(S.vao.F){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,40);this.draw(0,S.vao.F,vis.filter((c)=>c.F),'F');gl.disable(gl.POLYGON_OFFSET_FILL)}}
    if(S.vao.D){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-3);g.use(this.p.solid);this.draw(0,S.vao.D,vis.filter((c)=>c.D),'D');gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND)}
    gl.depthMask(false);g.use(this.p.sky);g.tri();gl.depthMask(true);
    // свод и пост-обработка
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.fm);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.fr);gl.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,gl.COLOR_BUFFER_BIT|(this.o.ssao?gl.DEPTH_BUFFER_BIT:0),gl.NEAREST);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);gl.disable(gl.DEPTH_TEST);
    const to=(tx)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,R.fx);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx.t,0);gl.viewport(0,0,tx.w,tx.h)};
    if(this.o.ssao){const P=cam.P;to(R.ao);g.use(this.p.ssao,{uD:R.d});g.f('uP',-P[14],-P[10]*1,1/P[0],1/P[5]);this.g.f('uP',P[14]*-1,-P[10],1/P[0],1/P[5]);g.tri();to(R.ao2);g.use(this.p.blur,{uT:R.ao});g.f('uR',1/R.ao.w,0);g.tri();to(R.ao);g.use(this.p.blur,{uT:R.ao2});g.f('uR',0,1/R.ao.h);g.tri()}
    let src=R.c;R.bl.forEach((b,i)=>{to(b);g.use(this.p.down,{uT:src});g.f('uR',1/src.w,1/src.h);g.f('uK',i===0?1.6/EXPO*0.75:0);g.tri();src=b});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=R.bl.length-1;i>0;i--){to(R.bl[i-1]);g.use(this.p.up,{uT:R.bl[i]});g.f('uR',1/R.bl[i].w,1/R.bl[i].h);g.f('uK',0.8);g.tri()}gl.disable(gl.BLEND);
    if(!this.xT){this.xT=g.tex({w:1,h:1,ifmt:gl.RGBA16F,min:gl.NEAREST,mag:gl.NEAREST});this.xf=0}to(this.xT);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);g.use(this.p.exp,{uT:R.c});g.f('uK',0.55,0.50,2.5,this.xf++?clamp(1-Math.exp(-(cam.dt||0.016)*2.2),0,1):1);g.tri();gl.disable(gl.BLEND);
    if(!R.l0){R.l0=g.tex({w:48,h:28,ifmt:gl.RGBA16F});R.l1=g.tex({w:48,h:28,ifmt:gl.RGBA16F})}to(R.l0);g.use(this.p.loc,{uT:R.c});g.f('uR',1/48,1/28);g.tri();for(let i=0;i<2;i++){to(R.l1);g.use(this.p.blur,{uT:R.l0});g.f('uR',(i+1)/48,0);g.tri();to(R.l0);g.use(this.p.blur,{uT:R.l1});g.f('uR',0,(i+1)/28);g.tri()}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.cv.width,this.cv.height);g.use(this.p.fin,{uL:R.l0,uX:this.xT,uT:R.c,uB:R.bl[0]||this.white,uA:this.o.ssao?R.ao:this.white});g.f('uE',EXPO*(this.o.expo||1),0.22,this.o.ssao?0.85:0,this.o.local==null?(cam.walk?0.34:0.20):this.o.local);g.tri()}
}
const SWAP=26,SUNK=6.4,EXPO=0.27,FLATM=new Set(['label','plate','rail']);
