/*
 * Прочие поверхности: общий шейдер неподвижных граней (крыши, карнизы,
 * земля) и копий деталей (трубы, балконы, фонари, машины…), листва, тени.
 * Материал — номер слоя; номера от 200 — особые: стекло, вывеска, табличка.
 */
import {M} from './materials.mjs';
export const SOLID_VS=(F)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in vec4 aC;layout(location=4) in uvec4 aM;
out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out uvec4 vM;out vec3 vL;
void main(){vP=aP;vT=aT;vN=aN.xyz;vC=vec4(aC.rgb*aC.rgb,aC.a);vM=aM;vL=vec3(0.);gl_Position=uVP*vec4(aP,1.);}`;
// копия: iA — место и поворот, iB — размер и наклон, iC — цвет, iD — материал, доп., -, -
export const INST_XF=`
layout(location=5) in vec4 iA;layout(location=6) in vec4 iB;layout(location=7) in vec4 iC;layout(location=8) in uvec4 iD;
vec3 rotI(vec3 p){float cp=cos(iB.w),sp=sin(iB.w);if(PITCHX>.5)p=vec3(p.x,p.y*cp+p.z*sp,p.z*cp-p.y*sp);else p=vec3(p.x*cp-p.y*sp,p.x*sp+p.y*cp,p.z);float c=cos(iA.w),s=sin(iA.w);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
`;
export const INST_VS=(F)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in vec4 aC;layout(location=4) in uvec4 aM;
uniform float PITCHX;`+INST_XF+`
out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out uvec4 vM;out vec3 vL;
void main(){vec3 l=aP*iB.xyz;vP=iA.xyz+rotI(l);vN=rotI(normalize(aN.xyz/max(iB.xyz,vec3(1e-3))));
 // aC.a: 1 — цвет копии, 0 — свой; aM.x=255 — материал копии
 vec3 ic=iC.rgb*iC.rgb,mc=aC.rgb*aC.rgb;vC=vec4(mix(mc,mc*ic,aC.a),1.);vM=uvec4(aM.x==255u?iD.x:aM.x,iD.y,aM.z,aM.w);
 vL=l;vec3 an=abs(aN.xyz);vT=aM.x==255u&&iD.x<200u?(an.x>.6?l.zy:an.y>.6?l.xz:l.xy)+iA.xz*.37:aT;gl_Position=uVP*vec4(vP,1.);}`;
export const SOLID_FS=(H)=>H+`
in vec3 vP;in vec2 vT;in vec3 vN;in vec4 vC;flat in uvec4 vM;in vec3 vL;
uniform sampler2D uNoise;uniform sampler2D uText;layout(location=0) out vec4 oC;
vec3 nmap(vec3 N,vec2 uv,vec2 n){vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(uv),uy=dFdy(uv);vec3 px=cross(dy,N),py=cross(N,dx);vec3 T=px*ux.x+py*uy.x,B=px*ux.y+py*uy.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14));return normalize(T*m*n.x+B*m*n.y+N*sqrt(max(.05,1.-dot(n,n))));}
float bc(float d,float w,float f){return clamp((min(d+.5*f,w)-max(d-.5*f,-w))/f,0.,1.);}
void main(){int m=int(vM.x),fl=int(vM.y),ex=int(vM.z);vec3 N=normalize(vN);vec3 V=normalize(uCam.xyz-vP);if(dot(N,V)<0.)N=-N;Surf s=surf(vP,N);float a=1.;vec2 uv=vT;float fm=max(length(fwidth(uv)),1e-4);
 vec4 mn=texture(uNoise,vP.xz*.017+vP.y*.011),md=texture(uNoise,vP.xz*.13+vec2(vP.y*.05));
 if(m<200){vec4 t=matA(uv,m),n=matN(uv,m);vec3 alb=mix(t.rgb,t.rgb*vC.rgb,t.a);s.rough=n.w;s.ao=n.z;s.N=nmap(N,uv,n.xy*smoothstep(.16,.015,fm));alb*=.82+.36*mn.r;
  if(m==${M.tiles}){alb*=mix(1.,.62,smoothstep(.55,.8,md.r)*.8);alb=mix(alb,alb*vec3(.80,.92,.70),smoothstep(.62,.8,mn.g)*.5);s.f0=.03;}
  if(m==${M.metal}){s.metal=fl==9?0.:.25;s.rough=mix(s.rough,.9,.25);s.f0=.06;}
  if(m==${M.membrane}){alb*=mix(1.,.70,smoothstep(.52,.72,md.g));}
  if(m==${M.asphalt}){alb*=mix(1.,.80,smoothstep(.45,.7,md.r)*.7)*(.9+.2*mn.b);}
  if(m==${M.grass}){alb=mix(alb,alb*vec3(1.35,1.12,.72),smoothstep(.45,.75,mn.g)*.6);s.trans=.15;}
  if(m==${M.fabric}){s.trans=.45;if(fl==1){float x=fract(vT.x*1.6);alb=mix(alb,vec3(.78,.76,.70)*t.rgb,step(.5,x));}}
  if(m==${M.brick}||m==${M.plaster}){alb*=1.-.30*smoothstep(.5,.8,md.b);}
  s.alb=alb;}
 else if(m==200){// стекло
  s.alb=vec3(.03,.04,.045);s.rough=.05;s.f0=.08;s.trace=0;}
 else if(m==201||m==202||m==203){// надпись из атласа: 201 — вывеска, 202 — номер дома, 203 — улица
  int id=fl+(m==202?96:m==203?192:0);vec2 c=vec2(float(id%8),float(id/8));vec2 t=(c+clamp(vT,vec2(.004,.02),vec2(.996,.98)))/vec2(8.,48.);float k=texture(uText,vec2(t.x,t.y)).r;k=smoothstep(.28,.72,k);if(m==201){a=k;if(a<.04)discard;s.alb=vC.rgb;s.rough=.6;}else{vec2 b=min(vT,1.-vT);float brd=step(min(b.x*(m==203?4.:1.4),b.y),.07);s.alb=mix(vC.rgb,vec3(.80,.81,.80),max(k,brd));s.rough=.35;}}
 else if(m==204){// кузов: краска, стёкла и пластик различает цвет вершины
  s.alb=vC.rgb;s.rough=float(ex)/255.;s.f0=.05;s.metal=0.;if(ex<30){s.f0=.06;s.rough=.04;s.trace=0;}else if(ex<90){s.f0=.07;}}
 else if(m==205){s.alb=vC.rgb;s.rough=.55;}
 else if(m==206){s.alb=vC.rgb*.4;s.emi=vC.rgb*mix(float(ex)/255.*.6,9.*float(ex)/255.,uSun.w);}
 else if(m==210){// решётка балкона: рисунок прутьев по vT в метрах
  vec2 q=vL.xy;float al=0.;float f=max(length(fwidth(q)),1e-4);float y=q.y;int k=fl;
  if(k==0||k==1){float x=(fract(q.x/.115+.5)-.5)*.115;al=max(bc(x,.007,f),max(bc(y-1.0,.022,f),max(bc(y-.08,.012,f),bc(y-.86,.007,f))));if(k==1){vec2 c=vec2((fract(q.x/.46+.5)-.5)*.46,y-.47);float d=abs(length(c)-.15);al=max(al,bc(d,.009,f));d=abs(length(c-vec2(.0,.0))-.07);al=max(al,bc(d,.008,f));}}
  else if(k==2){al=max(bc(y-1.0,.022,f),max(bc((fract(y/.16)-.5)*.16,.011,f)*step(.1,y),bc((fract(q.x/1.1+.5)-.5)*1.1,.018,f)));}
  else al=max(.9*step(.08,y)*step(y,.92),bc(y-1.0,.022,f));
  a=al;if(a<.03)discard;s.alb=vC.rgb;s.rough=.5;s.f0=.05;}
 float nl=dot(s.Ng,uSun.xyz);s.sh=nl>-.05||s.trans>0.?sunShadow(vP,s.Ng*sign(nl+.0001)):0.;
 oC=vec4(fogged(shade(s),vP),a);}`;
// тени: только глубина
export const DEPTH_FS='void main(){}';
export const DEPTH_S=`layout(location=0) in vec3 aP;uniform mat4 uM;void main(){gl_Position=uM*vec4(aP,1.);}`;
export const DEPTH_I=`layout(location=0) in vec3 aP;uniform mat4 uM;uniform float PITCHX;`+INST_XF+`void main(){gl_Position=uM*vec4(iA.xyz+rotI(aP*iB.xyz),1.);}`;
// карта высот сверху
export const HEIGHT_S=`layout(location=0) in vec3 aP;uniform mat4 uM;out float vY;void main(){vY=aP.y;gl_Position=uM*vec4(aP,1.);}`;
export const HEIGHT_FS=`in float vY;out vec4 o;void main(){o=vec4(vY,0.,0.,1.);}`;
