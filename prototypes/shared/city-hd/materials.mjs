/*
 * Материалы: каждый слой — плитка s метров, считается шейдером один раз при
 * запуске (файлов с картинками нет). Два массива текстур:
 *   A — цвет (множитель к цвету детали) и маска, где этот цвет действует;
 *   N — нормаль (rg), впадины (b), шероховатость (a).
 * Высота рельефа h — в метрах, поэтому нормали получаются правдоподобными.
 */
import {FSQ} from './core.mjs';import {NOISE} from './glsl.mjs';
// номер слоя и размер плитки в метрах
export const M={plaster:0,stucco:1,brick:2,ashlar:3,tiles:4,metal:5,membrane:6,gravel:7,asphalt:8,pavers:9,cobble:10,grass:11,dirt:12,wood:13,concrete:14,bark:15,shelf:16,fabric:17};
export const SIZE=[4,2,2,4,3.2,3,8,2,4,4,2,3,4,1.6,4,1,2.4,1];
const SRC=[
// 0 штукатурка: пятна и мелкое зерно
`float a=fbm(uv,ivec2(5),5,1),b=fbm(uv,ivec2(48),3,9),c=fbm(uv,ivec2(2,3),4,31);h=a*.004+b*.0016;alb=vec3(.90+.10*(a-.5)*1.4+(b-.5)*.10+(c-.5)*.10);r=.9;`,
// 1 грубая штукатурка «шуба»
`vec4 v=voro(uv,ivec2(110),3,1.);float a=fbm(uv,ivec2(6),4,1),n=fbm(uv,ivec2(90),2,5);h=(1.-smoothstep(0.,.75,v.x))*.0035+n*.002+a*.003;alb=vec3(.86+(n-.5)*.2+(a-.5)*.10-(v.x-.4)*.10);r=.95;`,
// 2 кирпич: 8×26, перевязка
`vec2 g=vec2(8.,26.);vec2 p=uv*g;float row=floor(p.y);p.x+=mod(row,2.)*.5;ivec2 id=wrp(ivec2(floor(p)),ivec2(8,26));vec2 f=fract(p);
 float n=fbm(uv,ivec2(40),3,3),e=fbm(uv,ivec2(24),2,8);vec2 m=vec2(.022,.075);vec2 d=min(f,1.-f)/vec2(1.,1.);float ed=min((d.x-m.x)*.25,(d.y-m.y)*.077);ed+=(e-.5)*.004;
 float k=smoothstep(-.0012,.0022,ed);float t=h21(id,5),t2=h21(id,6);h=mix(-.009+n*.002,(t-.5)*.0025+n*.0016+min(ed,.006)*.25,k);
 vec3 v=mix(vec3(.80,.80,.82),vec3(1.13,1.08,1.0),t);v*=t2>.93?.62:1.;v*=.90+.24*n;alb=mix(vec3(.50,.47,.43)*(.85+.3*n),v,k);mask=k;r=mix(.95,.86,k);`,
// 3 тёсаный камень
`vec2 g=vec2(5.,10.);vec2 p=uv*g;float row=floor(p.y);p.x+=mod(row,2.)*.5;ivec2 id=wrp(ivec2(floor(p)),ivec2(5,10));vec2 f=fract(p);vec2 d=min(f,1.-f)*vec2(.8,.4);float ed=min(d.x,d.y);
 float n=fbm(uv,ivec2(30),4,3),a=fbm(uv,ivec2(6),4,2);float k=smoothstep(.003,.009,ed);h=mix(-.008,smoothstep(.0,.02,ed)*.003+n*.0018,k);alb=vec3(.86+.12*(h21(id,2)-.5)+(n-.5)*.16+(a-.5)*.14)*mix(.62,1.,k);r=.85;`,
// 4 черепица: 16×10, фальцевая
`vec2 g=vec2(16.,10.);vec2 p=uv*g;ivec2 id=wrp(ivec2(floor(p)),ivec2(16,10));vec2 f=fract(p);float t=h21(id,1),t2=h21(id,2),t3=h21(id,3);float n=fbm(uv,ivec2(36),3,4),a=fbm(uv,ivec2(5,4),4,6);
 float up=f.y;float lip=smoothstep(0.,.05,up);float prof=.5-.5*cos(f.x*6.2831*2.);float seam=smoothstep(.0,.05,f.x)*smoothstep(1.,.93,f.x);
 h=(1.-up)*.024*lip+prof*.011*seam-(1.-seam)*.006+n*.0015+(t-.5)*.006;
 vec3 v=mix(vec3(.74,.72,.74),vec3(1.16,1.08,.98),t);v*=t2>.9?.70:1.;v=mix(v,vec3(.62,.60,.52),smoothstep(.60,.80,a)*.55);v=mix(v,vec3(1.05,1.12,.92),smoothstep(.72,.8,n)*t3*.35);alb=v*(.88+.22*n)*mix(.52,1.,lip)*mix(.72,1.,seam);r=.84;`,
// 5 фальцевая кровля
`float x=uv.x*6.;float f=fract(x);float d=min(f,1.-f)*.5;float s=1.-smoothstep(.005,.010,d);float a=fbm(uv,ivec2(4,2),4,2),n=fbm(uv,ivec2(30,6),3,5),st=fbm(uv,ivec2(50,2),3,8);
 h=s*.024+a*.006;float sheet=h21(wrp(ivec2(floor(x),floor(uv.y*2.)),ivec2(6,2)),3);float jy=min(fract(uv.y*2.),1.-fract(uv.y*2.))*1.5;h+=(1.-smoothstep(.004,.009,jy))*.004;alb=vec3(.88+(sheet-.5)*.10+(a-.5)*.18+(st-.5)*.14);r=.46+.24*n;`,
// 6 мягкая кровля: полотна внахлёст, заплаты, разводы
`float x=uv.x*8.;float id=h21(ivec2(int(mod(floor(x),8.)),0),4),f=fract(x);float a=fbm(uv,ivec2(5),5,2),n=fbm(uv,ivec2(70),3,5),w=fbm(uv,ivec2(3,4),5,9);h=f*.003+n*.0016+a*.004;
 vec2 q=uv*vec2(5.,4.);ivec2 pi=wrp(ivec2(floor(q)),ivec2(5,4));vec2 pf=fract(q);float on=step(.80,h21(pi,11));vec2 pc=abs(pf-.5)-vec2(.18+.2*h21(pi,12),.16+.18*h21(pi,13));float pd=max(pc.x,pc.y);float pk=on*(1.-smoothstep(0.,.01,pd));h+=pk*.004;
 float tar=(1.-smoothstep(.0,.030,min(f,1.-f)))*.5;alb=vec3(.84+(id-.5)*.10+(a-.5)*.24+(n-.5)*.16);alb*=mix(1.,.76,smoothstep(.52,.68,w));alb*=1.-tar*.35;alb=mix(alb,alb*vec3(.80,.82,.85),pk);r=.9-.12*smoothstep(.55,.7,w);`,
// 7 гравий
`vec4 v=voro(uv,ivec2(70),3,.9),w=voro(uv,ivec2(34),8,.9);float k=1.-smoothstep(.0,.62,v.x);h=k*.012+(1.-smoothstep(0.,.6,w.x))*.010;alb=vec3(.62+.42*(v.z-.5)+.2*(w.z-.5))*mix(.55,1.06,k)*mix(vec3(1.04,1.,.95),vec3(.95,.98,1.03),v.w);r=.92;`,
// 8 асфальт: щебень, трещины, заплаты
`vec4 v=voro(uv,ivec2(300),3,1.);float n=fbm(uv,ivec2(120),2,4),a=fbm(uv,ivec2(5),5,2);vec2 q=uv+(vec2(fbm(uv,ivec2(8),4,21),fbm(uv,ivec2(8),4,22))-.5)*.10;vec4 c=voro(q,ivec2(3),30,1.);float cr=1.-smoothstep(.0,.006+.007*fbm(uv,ivec2(7),2,41),c.y-c.x);cr*=smoothstep(.50,.66,fbm(uv,ivec2(3),3,43));
 h=(1.-smoothstep(.1,.7,v.x))*.0030+n*.0012+a*.004-cr*.010;alb=vec3(.86+.55*(v.z-.5)*step(.3,v.w)+(a-.5)*.26+(n-.5)*.16)*mix(1.,.58,cr);r=.88;`,
// 9 тротуарные плиты 50×50
`vec2 p=uv*8.;ivec2 id=wrp(ivec2(floor(p)),ivec2(8));vec2 f=fract(p);float ed=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*.5;float n=fbm(uv,ivec2(100),3,3),a=fbm(uv,ivec2(6),5,2),t=h21(id,3);float k=smoothstep(.003,.008,ed);
 vec2 tl=vec2(h21(id,7),h21(id,8))-.5;h=mix(-.008,n*.0012+dot(f-.5,tl)*.006+(t-.5)*.003,k);float st=smoothstep(.62,.72,fbm(uv,ivec2(18),3,12));alb=vec3(.88+.18*(t-.5)+(n-.5)*.18+(a-.5)*.26)*mix(.52,1.,k)*mix(1.,.86,st);r=.88;`,
// 10 брусчатка
`vec2 p=uv*16.;float row=floor(p.y);p.x+=mod(row,2.)*.5+(h21(ivec2(int(mod(row,16.)),3),2)-.5)*.3;ivec2 id=wrp(ivec2(floor(p)),ivec2(16));vec2 f=fract(p);vec2 j=vec2(h21(id,4),h21(id,5))*.10;vec2 d=min(f,1.-f)-.05-j*.5;float ed=min(d.x,d.y);float n=fbm(uv,ivec2(70),3,3);float k=smoothstep(-.02,.06,ed+(n-.5)*.08);
 h=k*.014+smoothstep(0.,.35,ed)*.006+n*.0018;float t=h21(id,3);alb=mix(vec3(.34,.32,.29),vec3(.80+.42*(t-.5)+(n-.5)*.2)*mix(vec3(1.05,1.,.94),vec3(.94,.98,1.05),h21(id,9)),k);r=mix(.95,.72,k);`,
// 11 трава
`vec2 q=uv+vec2(fbm(uv,ivec2(20),2,3),0.)*.03;float a=vn(q*vec2(230.,60.),ivec2(230,60),5),b=vn(q.yx*vec2(210.,56.),ivec2(210,56),6),c=fbm(uv,ivec2(6),5,2),n=fbm(uv,ivec2(90),2,8);float t=max(a,b);h=t*.030+c*.02;vec3 g=mix(vec3(.62,.80,.45),vec3(1.05,1.10,.80),c);g=mix(g,vec3(1.25,1.10,.70),smoothstep(.62,.8,n)*.35);alb=g*mix(.45,1.15,t);r=.95;`,
// 12 утоптанная земля
`float a=fbm(uv,ivec2(6),6,2),n=fbm(uv,ivec2(90),3,5);vec4 v=voro(uv,ivec2(60),4,1.);float p=(1.-smoothstep(.05,.35,v.x))*step(.6,v.z);h=a*.02+n*.004+p*.008;alb=mix(vec3(.82,.76,.66),vec3(1.06,1.,.90),a)*(.82+.3*n);alb=mix(alb,vec3(1.05,1.03,1.),p*.6);r=.96;`,
// 13 дерево: вертикальные доски
`float x=uv.x*8.;float id=h21(ivec2(int(mod(floor(x),8.)),1),2),f=fract(x);float d=min(f,1.-f)*.2;vec2 q=vec2(uv.x*40.+id*7.,uv.y*3.+id*5.);float g=vn(vec2(q.x,q.y*1.)*vec2(1.,1.),ivec2(400,3),3),gg=fbm(uv,ivec2(120,5),3,6);float k=smoothstep(.002,.005,d);h=mix(-.006,gg*.0015,k);alb=vec3(.84+(id-.5)*.22+(gg-.5)*.42)*mix(.42,1.,k);r=.72;`,
// 14 бетон
`float a=fbm(uv,ivec2(4),6,2),n=fbm(uv,ivec2(110),3,5);vec4 v=voro(uv,ivec2(80),4,1.);float hole=(1.-smoothstep(.04,.14,v.x))*step(.82,v.z);float ln=min(fract(uv.y*3.),1.-fract(uv.y*3.))*1.33;float k=1.-smoothstep(.004,.010,ln);h=a*.004+n*.0012-hole*.006-k*.003;float s=fbm(uv,ivec2(24,2),3,12);alb=vec3(.86+(a-.5)*.26+(n-.5)*.10+(s-.5)*.14)*(1.-hole*.4)*(1.-k*.18);r=.88;`,
// 15 кора
`vec2 q=uv+vec2((fbm(uv,ivec2(4,3),3,2)-.5)*.10,0.);vec4 v=voro(q,ivec2(12,3),4,.9);float e=smoothstep(.0,.35,v.y-v.x),n=fbm(uv,ivec2(40,12),4,5);h=e*.030+n*.008;alb=vec3(.55+.5*e*n+.2*(v.z-.5))*vec3(1.04,1.,.94);r=.95;`,
// 16 полки магазина: ряды товаров
`vec2 p=uv*vec2(1.,6.);float row=floor(p.y),fy=fract(p.y);float w=14.+floor(h21(ivec2(int(row),1),2)*22.);float x=uv.x*w;ivec2 id=ivec2(int(floor(x)),int(row));float t=h21(id,3),hh=.45+.42*h21(id,4);float fx=fract(x);float it=step(fy,hh+.08)*step(.08,fy)*step(.05,fx)*step(fx,.95);
 vec3 c=.5+.5*cos(6.283*(t+vec3(0.,.33,.67)));c=mix(c,vec3(.9,.86,.78),h21(id,6)*.7);c=mix(c,vec3(dot(c,vec3(.33))),.25);float sh=step(fy,.08);alb=mix(vec3(.30,.24,.18)*(.45+.55*fy),c*(.55+.45*h21(id,8)),it);alb=mix(alb,vec3(.52,.40,.27),sh);h=0.;r=.8;`,
// 17 ткань
`float a=fbm(uv,ivec2(4),4,2);float t=.5+.5*sin(uv.x*6.2831*120.)*sin(uv.y*6.2831*120.);h=t*.0004+a*.008;alb=vec3(.90+(a-.5)*.16);r=.94;`];
const FS1=(i)=>NOISE+`in vec2 vq;layout(location=0) out vec4 oA;layout(location=1) out vec4 oH;void main(){vec2 uv=vq;vec3 alb=vec3(1.);float mask=1.,h=0.,r=.9;{${SRC[i]}}oA=vec4(clamp(alb*.75,0.,1.),mask);oH=vec4(h,r,0.,1.);}`;
const FS2=`uniform sampler2D uH;uniform vec2 uP;in vec2 vq;out vec4 o;void main(){ivec2 s=textureSize(uH,0),p=ivec2(gl_FragCoord.xy);
#define H(x,y) texelFetch(uH,(p+ivec2(x,y)+s)%s,0).r
 float px=uP.x/float(s.x);float dx=(H(1,0)-H(-1,0))*.5/px,dy=(H(0,1)-H(0,-1))*.5/px;vec3 n=normalize(vec3(-dx,-dy,1.));
 float m=0.,w=0.,c=H(0,0);for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){m+=H(x*2,y*2);w+=1.;}m/=w;float cav=clamp(1.-max(m-c,0.)/px*.55,.25,1.);
 o=vec4(n.xy*.5+.5,cav,texelFetch(uH,p,0).g);}`;
export function bakeMaterials(g,res){const gl=g.gl,n=SRC.length,lv=Math.floor(Math.log2(res))+1;
  const A=g.tex({target:gl.TEXTURE_2D_ARRAY,w:res,h:res,d:n,levels:lv,ifmt:gl.SRGB8_ALPHA8,wrap:gl.REPEAT,aniso:8}),N=g.tex({target:gl.TEXTURE_2D_ARRAY,w:res,h:res,d:n,levels:lv,ifmt:gl.RGBA8,wrap:gl.REPEAT,aniso:8});
  const H=g.tex({w:res,h:res,ifmt:gl.RGBA16F,min:gl.NEAREST,mag:gl.NEAREST,wrap:gl.REPEAT}),fb=g.fbo(),fb2=g.fbo(),P=SRC.map((_,i)=>g.program('мат'+i,FSQ,FS1(i))),P2=g.program('нормали',FSQ,FS2);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  return {A,N,n,progs:[...P,P2],
    step(i){gl.viewport(0,0,res,res);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,A.t,0,i);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,H.t,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);g.use(P[i]);g.tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb2);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,N.t,0,i);g.use(P2,{uH:H});g.f('uP',SIZE[i],0);g.tri()},
    end(){g.mips(A);g.mips(N);g.del(H);gl.deleteFramebuffer(fb);gl.deleteFramebuffer(fb2);for(const p of [...P,P2])gl.deleteProgram(p.p)}}}
// выборка материала в шейдерах: albedo хранится с запасом ×0.75
export const MATS=`uniform sampler2DArray uMatA;uniform sampler2DArray uMatN;const float MSZ[${SIZE.length}]=float[](${SIZE.map((v)=>v.toFixed(2)).join(',')});
vec4 matA(vec2 m,int l){vec4 t=texture(uMatA,vec3(m/MSZ[l],float(l)));t.rgb*=1.3333;return t;}
vec4 matN(vec2 m,int l){vec4 t=texture(uMatN,vec3(m/MSZ[l],float(l)));t.xy=t.xy*2.-1.;return t;}
`;
