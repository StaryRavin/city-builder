/*
 * Прочие поверхности: общий шейдер неподвижных граней (крыши, карнизы,
 * земля) и копий деталей (трубы, балконы, фонари, машины…), листва, тени.
 * Материал — номер слоя; номера от 200 — особые: стекло, вывеска, табличка.
 */
import {M} from './materials.mjs';import {CAR_FS} from './cars.mjs';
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
`+CAR_FS+`uint uh(ivec2 p){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
vec4 parcel(vec2 p,out vec2 r){r=vec2(p.x*.956+p.y*.292,-p.x*.292+p.y*.956);float j=floor(r.y/96.);uint a=uh(ivec2(int(j),7));float w=110.+float(a&63u)*1.6,x=r.x+float((a>>8)&255u),i=floor(x/w);uint b=uh(ivec2(int(i),int(j)));vec2 l=vec2(x-i*w,r.y-j*96.);return vec4(float(b&255u)/255.,float((b>>8)&255u)/255.,min(min(l.x,w-l.x),min(l.y,96.-l.y)),float((b>>16)&255u)/255.);}
// опавшие листья: в клетке не больше одного, поэтому соседей проверять не нужно
void litter(vec2 q,float k,float k0,inout vec3 al,inout vec3 N){vec2 qx=dFdx(q),qy=dFdy(q);float f=sqrt(abs(qx.x*qy.y-qx.y*qy.x))*1.3+1e-5;if(f>.075)return;vec4 z=texture(uNoise,q*.043);float far=smoothstep(.022,.06,f);
 for(int i=0;i<2;i++){vec2 c=floor(q/.17+float(i)*vec2(.5,.31)),o=(c+.5-float(i)*vec2(.5,.31))*.17;float h=hf3(c.x,c.y,float(3+i*20));float den=k0+k*(.03+.55*smoothstep(.46,.78,z.r));if(h>den)continue;float a=hf3(c.x,c.y,float(5+i))*6.283,b=hf3(c.x,c.y,float(8+i)),e=hf3(c.x,c.y,float(9+i));
  vec2 d=q-o-(vec2(b,e)-.5)*.06;d=vec2(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a));float L=.030+.022*b,y=d.y/L,w=.60*L*(1.-y*y)*(1.-.35*y);float m=smoothstep(f*.6,-f*.6,abs(d.x)-w)*step(abs(y),1.);if(m<=0.)continue;
  vec3 c0=e<.38?vec3(.46,.29,.055):e<.62?vec3(.36,.17,.035):e<.82?vec3(.24,.105,.032):vec3(.27,.26,.06);c0*=.75+.5*b;c0*=1.-.35*smoothstep(f,.0,abs(d.x)-.0008);al=mix(al,c0,m*(1.-far));N=normalize(mix(N,N+vec3(d.x,0.,d.y)*9.,m*(1.-far)));}
 al=mix(al,vec3(.30,.17,.045),far*(k0*.45+k*.10*smoothstep(.46,.78,z.r))*(1.-smoothstep(.05,.075,f)));}
void main(){int m=int(vM.x),fl=int(vM.y),ex=int(vM.z);vec3 N=normalize(vN);vec3 V=normalize(uCam.xyz-vP);if(dot(N,V)<0.)N=-N;Surf s=surf(vP,N);float a=1.;vec2 uv=vT;if(m==15)uv*=2.4;float fm=max(length(fwidth(uv)),1e-4);
 vec4 mn=texture(uNoise,vP.xz*.017+vP.y*.011),md=texture(uNoise,vP.xz*.13+vec2(vP.y*.05));
 if(m<200){vec4 t=matA(uv,m),n=matN(uv,m);vec3 alb=mix(t.rgb,t.rgb*vC.rgb,t.a);s.rough=n.w;s.ao=n.z;s.N=nmap(N,uv,n.xy*smoothstep(.16,.015,fm));alb*=.82+.36*mn.r;
  if(m==${M.tiles}){alb*=mix(1.,.62,smoothstep(.55,.8,md.r)*.8);alb=mix(alb,alb*vec3(.80,.92,.70),smoothstep(.62,.8,mn.g)*.5);s.f0=.03;}
  if(m==${M.metal}){s.metal=fl==9?0.:.25;s.rough=mix(s.rough,.9,.25);s.f0=.06;}
  if(m==${M.membrane}){alb*=mix(1.,.70,smoothstep(.52,.72,md.g));}
  if(m==${M.asphalt}){alb*=mix(1.,.80,smoothstep(.45,.7,md.r)*.7)*(.9+.2*mn.b);}
  if(m==${M.grass}){alb=mix(alb,alb*vec3(1.35,1.12,.72),smoothstep(.45,.75,mn.g)*.6);s.trans=.15;}
  if(m==${M.fabric}){s.trans=.45;if(fl==1){float x=fract(vT.x*1.6);alb=mix(alb,vec3(.78,.76,.70)*t.rgb,step(.5,x));}}
  if(m==${M.brick}||m==${M.plaster}){alb*=1.-.30*smoothstep(.5,.8,md.b);}
  if((m==${M.pavers}||m==${M.dirt}||m==${M.cobble})&&N.y>.9)litter(vP.xz,.75,m==${M.dirt}?.42:0.,alb,s.N);
  s.alb=alb;}
 else if(m==200){// стекло
  s.alb=vec3(.03,.04,.045);s.rough=.05;s.f0=.08;s.trace=0;}
 else if(m==201||m==202||m==203){// надпись из атласа: 201 — вывеска, 202 — номер дома, 203 — улица
  int id=fl+(m==202?96:m==203?192:0);vec2 c=vec2(float(id%8),float(id/8));vec2 t=(c+clamp(vT,vec2(.004,.02),vec2(.996,.98)))/vec2(8.,48.);float k=texture(uText,vec2(t.x,t.y)).r;k=smoothstep(.28,.72,k);if(m==201){a=k;s.alb=vC.rgb;s.rough=.6;
#ifndef LOWQ
   // буквы толщиной 3 см: боковые грани и тень на щите
   vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vT),uy=dFdy(vT);float dt=ux.x*uy.y-uy.x*ux.y;if(abs(dt)>1e-12&&length(dx)<.03){vec3 pu=(dx*uy.y-dy*ux.y)/dt,pv=(dy*ux.x-dx*uy.x)/dt;vec2 iu=1./vec2(dot(pu,pu),dot(pv,pv));vec3 o1=N*.03-V*(.03/max(dot(V,N),.12));vec2 q=vec2(dot(o1,pu),dot(o1,pv))*iu;float sd=0.;
    for(int i=1;i<=5;i++){vec2 tq=vT+q*float(i)*.2;tq=(c+clamp(tq,vec2(.004,.02),vec2(.996,.98)))/vec2(8.,48.);sd=max(sd,smoothstep(.28,.72,textureLod(uText,tq,0.).r));}
    float nl=dot(uSun.xyz,N),dk=0.;if(nl>.05){vec3 o2=uSun.xyz*(.03/nl)-N*.03;vec2 tq=vT+q+vec2(dot(o2,pu),dot(o2,pv))*iu;if(tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.)dk=smoothstep(.28,.72,textureLod(uText,(c+tq)/vec2(8.,48.),0.).r)*.6;}
    float b1=max(k,sd);s.alb=mix(vec3(.004),mix(vC.rgb*.38,vC.rgb,k),b1);a=max(b1,dk);}
#endif
   if(a<.04)discard;}else{vec2 b=min(vT,1.-vT);float brd=step(min(b.x*(m==203?4.:1.4),b.y),.07);s.alb=mix(vC.rgb,vec3(.80,.81,.80),max(k,brd));s.rough=.35;}}
 else if(m==204){carPaint(s,vL,int(vM.w),ex,vC.rgb,float(fl)/255.);}
 else if(m==205){s.alb=vC.rgb;s.rough=.55;}
 else if(m==207){// одежда и кожа: fl — часть (1 верх, 2 низ, 3 кожа, 4 волосы, 5 обувь, 6 сумка), ex — кость, w — внешность
  vec3 q=vL;s.alb=vC.rgb;s.rough=.92;s.f0=.025;float fq=length(fwidth(q))+1e-5,nr=smoothstep(.016,.002,fq),az=abs(q.z);int h=int(vM.w);
  if(fl==3){s.rough=.52;s.f0=.035;vec3 k=vC.rgb;if(ex==9&&q.x>.03&&nr>0.){
    k=mix(k,k*vec3(1.15,.78,.74),smoothstep(.030,.004,length(vec2(az-.043,q.y-1.640)))*.6);k*=1.-.30*smoothstep(.012,.0,length(vec2(q.z*.8,q.y-1.612)));
    float lp=1.-smoothstep(.75,1.05,length(vec2(q.z/.0215,(q.y-1.5985)/.0078)));k=mix(k,vC.rgb*vec3(.78,.42,.40),lp);k*=1.-.6*(1.-smoothstep(.0006,.0016,abs(q.y-1.5990)))*step(az,.020);
    vec2 e=vec2(az-.0315,q.y-1.6730);float rr=length(e/vec2(.0140,.0066));k*=mix(.72,1.,smoothstep(1.0,2.1,rr));float ey=1.-smoothstep(.88,1.08,rr);vec3 ec=mix(vec3(.60,.58,.55),mix(vec3(.045,.028,.018),vec3(.07,.10,.13),step(4.,float(h%5))),1.-smoothstep(.0046,.0058,length(e)));ec=mix(ec,vec3(.004),1.-smoothstep(.0018,.0026,length(e)));k=mix(k,ec,ey);
    k=mix(k,vC.rgb*.12,(1.-smoothstep(.0010,.0024,abs(e.y-.0058+e.x*e.x*16.)))*step(abs(e.x),.0150)*.85);float br=(1.-smoothstep(.0020,.0040,abs(e.y-.0195+e.x*e.x*14.)))*(1.-smoothstep(.016,.020,abs(e.x-.001)));k=mix(k,vec3(.03,.018,.012),br*.8);k=mix(vC.rgb,k,nr);}
   s.alb=k;s.emi+=vec3(0.);}
  else if(fl==4){vec4 t=texture(uNoise,vec2(atan(q.z,q.x)*1.9,q.y*.55));s.alb*=.70+.70*t.r;s.N=normalize(N+vec3(t.g-.5,0.,t.b-.5)*.6*nr);s.rough=.55;s.f0=.045;}
  else if(fl==5){float so=smoothstep(.030,.024,q.y);s.alb=mix(s.alb,h/24%4==2?vec3(.62):vec3(.02),so*.8);s.rough=.6;}
  else{vec2 w=vec2(atan(q.z,q.x+.0001)*.30,q.y)+float(ex)*.173+float(h)*.07;vec4 f1=texture(uNoise,w*vec2(.95,.42)),f2=texture(uNoise,w*vec2(2.9,1.25)+.37);
   s.N=normalize(N+((f1.rgb-.5)*vec3(1.,.55,1.)*.62+(f2.gbr-.5)*.26)*nr);s.alb*=.80+.28*f1.a+.16*f2.r;s.ao=.72+.28*smoothstep(.35,.62,f1.r);
   if(fl==1){int g=h%7;if(ex==0||ex==10){if(g==0&&ex==0)s.alb*=mix(1.,.42,step(.5,fract(q.y*19.))*nr);
      if(q.x>0.){float zl=1.-smoothstep(.0014,.0014+fq,az);if(g>1)s.alb*=1.-.7*zl;if(g==2||g==4){float bt=1.-smoothstep(.006,.006+fq,length(vec2(q.z-.012,fract(q.y*9.)/9.-.055)));s.alb=mix(s.alb,vec3(.02),bt*.9);}
       float pk=(1.-smoothstep(.0018,.0018+fq,abs(q.y-1.02+(az-.09)*.35)))*step(abs(az-.095),.045);if(g>1)s.alb*=1.-.65*pk;}
      s.alb*=1.-.5*(1.-smoothstep(.0015,.0015+fq,abs(q.y-.835)))*nr;}}
   else if(fl==2){s.alb*=1.-.35*(1.-smoothstep(.0012,.0012+fq,abs(q.x+.004)))*nr;s.alb*=mix(1.,.72,smoothstep(.16,.09,q.y));}
   else {s.rough=.6;s.alb*=1.-.6*(1.-smoothstep(.0014,.0014+fq,abs(fract(q.y*7.)-.5)/7.))*nr;}}}
 else if(m==206){s.alb=vC.rgb*.4;s.emi=vC.rgb*mix(float(ex)/255.*.6,9.*float(ex)/255.,uSun.w);}
 else if(m==210){// решётка балкона: рисунок прутьев по vT в метрах
  vec2 q=vL.xy;float al=0.;float f=max(length(fwidth(q)),1e-4);float y=q.y;int k=fl;
  if(k==0||k==1){float x=(fract(q.x/.115+.5)-.5)*.115;al=max(bc(x,.007,f),max(bc(y-1.0,.022,f),max(bc(y-.08,.012,f),bc(y-.86,.007,f))));if(k==1){vec2 c=vec2((fract(q.x/.46+.5)-.5)*.46,y-.47);float d=abs(length(c)-.15);al=max(al,bc(d,.009,f));d=abs(length(c-vec2(.0,.0))-.07);al=max(al,bc(d,.008,f));}}
  else if(k==2){al=max(bc(y-1.0,.022,f),max(bc((fract(y/.16)-.5)*.16,.011,f)*step(.1,y),bc((fract(q.x/1.1+.5)-.5)*1.1,.018,f)));}
  else al=max(.9*step(.08,y)*step(y,.92),bc(y-1.0,.022,f));
  a=al;if(a<.03)discard;s.alb=vC.rgb;s.rough=.5;s.f0=.05;}
 else if(m==220){// двор: бетон, земля и трава пятнами
  vec4 n1=texture(uNoise,vP.xz*.0105+vec2(float(fl)*.13,.2)),n2=texture(uNoise,vP.xz*.063);float k=n1.r*.72+n2.g*.28,gr=float(ex)/255.;float gk=smoothstep(.0,.05,k-(1.-gr*.75)+.12),dk=smoothstep(.0,.07,n1.b*.7+n2.r*.3-.52)*(1.-gk);
  vec4 c=matA(vP.xz,14),d=matA(vP.xz,12),g=matA(vP.xz,11);vec4 cn=matN(vP.xz,14),gn=matN(vP.xz,11);vec3 al=mix(c.rgb*vC.rgb*.80,d.rgb*vec3(.23,.17,.115),dk);al=mix(al,g.rgb*mix(vec3(.105,.135,.038),vec3(.17,.155,.055),n2.b),gk);s.alb=al*(.75+.5*n2.r);s.N=nmap(N,vP.xz,mix(cn.xy,gn.xy,gk)*smoothstep(.16,.015,fm));s.ao=mix(cn.z,gn.z,gk);s.rough=.95;}
 else if(m==221){// мостовая: колеи, заплаты, пятна масла на стоянках; uv: вдоль, поперёк
  float hw=float(fl)/20.;vec4 t=matA(uv,8),n=matN(uv,8);float x=abs(uv.y);float lane=(hw>4.2?hw-2.05:hw)*.5;float tr=exp(-pow((abs(x-lane)-.78)/.30,2.));vec4 w=texture(uNoise,vec2(uv.x*.018+float(ex)*.07,uv.y*.11)),w2=texture(uNoise,uv*.09);
  vec3 al=t.rgb*vC.rgb*(.90+.22*mn.r);al*=1.-.13*tr*(.6+.8*w.r);float pt=step(.80,texture(uNoise,floor(vec2(uv.x*.11+float(ex),uv.y*.42))*.173).r)*.0;float oil=smoothstep(.62,.85,w2.g)*step(hw-2.1,x);al*=1.-.35*oil;al*=mix(1.,.80,smoothstep(.55,.72,w.g));al*=mix(1.,.78,smoothstep(hw-.35,hw,x));
  s.N=nmap(N,uv,n.xy*smoothstep(.12,.012,fm));litter(vP.xz,.30+1.5*smoothstep(hw-1.0,hw-.05,x),0.,al,s.N);s.alb=al;s.ao=n.z;s.rough=mix(n.w,.62,tr*.35);s.f0=.035;}
 else if(m==222){// краска: протёрта колёсами
  vec4 w=texture(uNoise,uv*.33),w2=texture(uNoise,uv*1.7);float k=w.r*.6+w2.g*.4;a=.92*smoothstep(.22,.42,k+.12-float(ex)/400.);s.alb=vC.rgb*(.8+.25*w2.r)*matA(uv,8).rgb*.95;s.rough=.7;if(a<.02)discard;}
 else if(m==223){s.alb=vC.rgb;a=fl==1?.85:.34;}
 else if(m==224){// вода
  vec2 q=vP.xz;float t=uCam.w;vec2 n=(texture(uNoise,q*.021+t*.006).rg-.5)+(texture(uNoise,q*.083-t*.011).gb-.5)*.6;n*=.10*smoothstep(3000.,100.,length(uCam.xyz-vP))+.012;s.N=normalize(vec3(n.x,1.,n.y));s.alb=vec3(.030,.045,.034);s.rough=.09;s.f0=.025;s.trace=0;}
 else if(m==227){// поля вокруг деревни: наделы с межами, пашня, стерня, посевы, луга, рощи
  vec2 q;vec4 L=parcel(vP.xz,q);vec4 n1=texture(uNoise,vP.xz*.0062),n2=texture(uNoise,vP.xz*.047),g=matA(vP.xz,11),gn=matN(vP.xz,11);float e=L.z+(n2.r-.5)*3.;
  vec3 mead=mix(vec3(.080,.112,.040),vec3(.158,.156,.066),n1.r*.6+n2.g*.4),c=mead;float t=L.x,per=0.,amp=0.;
  if(t<.15)c=mix(vec3(.046,.060,.026),vec3(.085,.078,.034),n2.g);
  else if(t<.42)c=mead*(.86+.3*L.y);
  else if(t<.60){c=mix(vec3(.300,.232,.104),vec3(.235,.196,.092),L.y);per=2.4;amp=.22;}
  else if(t<.74){c=mix(vec3(.118,.082,.052),vec3(.090,.066,.045),L.y);per=1.1;amp=.42;}
  else if(t<.90){c=mix(vec3(.058,.108,.026),vec3(.092,.132,.036),L.y);per=1.5;amp=.45;}
  else{c=mix(vec3(.215,.180,.070),vec3(.150,.150,.052),L.y);per=1.0;amp=.40;}
  if(per>0.){float v=L.w>.5?q.x:q.y,w=fwidth(v)/per,s1=.5+.5*sin(v*6.2832/per+(n2.b-.5)*1.2);c*=1.-amp*(s1-.5)*smoothstep(.55,.12,w);float tr=abs(fract(v/18.)-.5)*18.;c*=1.-.28*smoothstep(.9,.5,abs(tr-8.1))*smoothstep(.8,.2,fwidth(v));}
  c=mix(mead*.82,c,smoothstep(1.2,2.8,e));c*=.80+.40*n2.r;
  s.alb=c*mix(vec3(1.),g.rgb,smoothstep(.5,.05,fm));s.N=nmap(N,vP.xz,gn.xy*smoothstep(.16,.015,fm));s.ao=mix(1.,gn.z,smoothstep(.3,.03,fm));s.rough=.95;s.trans=.1;}
 else if(m==225||m==226){// трава парка и полей
  vec4 n1=texture(uNoise,vP.xz*.0062),n2=texture(uNoise,vP.xz*.047),n3=texture(uNoise,vP.xz*.0011);vec4 g=matA(vP.xz,11),gn=matN(vP.xz,11);vec3 c=mix(vec3(.080,.104,.040),vec3(.150,.142,.064),n1.r*.6+n2.g*.4);if(m==226){float f=n3.r*.7+n1.g*.3;c=mix(c,vec3(.21,.170,.088),smoothstep(.52,.60,f)*.8);c=mix(c,vec3(.050,.072,.030),smoothstep(.40,.30,f)*.8);float far=smoothstep(900.,2600.,length(vP-uCam.xyz));vec4 n4=texture(uNoise,vP.xz*.00041);float wd=smoothstep(.50,.56,n4.g)*far,tw=smoothstep(.53,.58,n4.b)*far*(1.-wd);c=mix(c,mix(vec3(.050,.066,.026),vec3(.135,.090,.028),n2.g),wd*.9);c=mix(c,mix(vec3(.16,.155,.145),vec3(.25,.12,.075),step(.52,n2.b)),tw*.75);}
  s.alb=c*mix(vec3(1.),g.rgb,smoothstep(.5,.05,fm))*(.78+.44*n2.r);s.N=nmap(N,vP.xz,gn.xy*smoothstep(.16,.015,fm));s.ao=mix(1.,gn.z,smoothstep(.3,.03,fm));s.rough=.95;s.trans=.1;}
 float nl=dot(s.Ng,uSun.xyz);s.sh=nl>-.05||s.trans>0.?sunShadow(vP,s.Ng*sign(nl+.0001)):0.;
 oC=vec4(fogged(shade(s),vP),a);}`;
// тени: только глубина
export const DEPTH_FS='void main(){}';
export const DEPTH_S=`layout(location=0) in vec3 aP;uniform mat4 uM;void main(){gl_Position=uM*vec4(aP,1.);}`;
export const DEPTH_I=`layout(location=0) in vec3 aP;uniform mat4 uM;uniform float PITCHX;`+INST_XF+`void main(){gl_Position=uM*vec4(iA.xyz+rotI(aP*iB.xyz),1.);}`;
// карта высот сверху
export const HEIGHT_S=`layout(location=0) in vec3 aP;uniform mat4 uM;out float vY;void main(){vY=aP.y;gl_Position=uM*vec4(aP,1.);}`;
export const HEIGHT_FS=`in float vY;out vec4 o;void main(){o=vec4(vY,0.,0.,1.);}`;
