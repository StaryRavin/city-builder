/*
 * Общие куски шейдеров: шум, блок кадра, тени, рассеянный свет, отражения,
 * дымка. Все поверхности города освещаются одной функцией shade().
 * Свет: солнце (освещённость/π в uSunC), небо (сферические гармоники uSH),
 * объём видимости неба uVolA и отражённого солнца uVolB вокруг домов.
 */
export const NOISE=`
uint hu(uint x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}
float h1(uint a){return float(hu(a)>>8)/16777215.;}
float h21(ivec2 p,int s){return h1(uint(p.x)+hu(uint(p.y)+hu(uint(s))));}
float hf(vec2 p){return h21(ivec2(floor(p)),7);}
float hf3(float a,float b,float c){return h1(uint(int(a))+hu(uint(int(b))+hu(uint(int(c)))));}
ivec2 wrp(ivec2 p,ivec2 n){return ((p%n)+n)%n;}
float vn(vec2 p,ivec2 per,int s){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h21(wrp(i,per),s),h21(wrp(i+ivec2(1,0),per),s),f.x),mix(h21(wrp(i+ivec2(0,1),per),s),h21(wrp(i+ivec2(1,1),per),s),f.x),f.y);}
float fbm(vec2 uv,ivec2 per,int oct,int s){float a=.5,r=0.,w=0.;for(int i=0;i<oct;i++){r+=a*vn(uv*vec2(per),per,s+i*17);w+=a;per*=2;a*=.5;}return r/w;}
// Вороной: x — F1, y — F2, z — случайное число клетки, w — её второе число
vec4 voro(vec2 uv,ivec2 per,int s,float jit){vec2 p=uv*vec2(per);ivec2 i=ivec2(floor(p));vec2 f=fract(p);vec4 r=vec4(9.,9.,0.,0.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=wrp(i+ivec2(x,y),per);vec2 o=vec2(h21(c,s),h21(c,s+1));o=.5+(o-.5)*jit;vec2 d=vec2(x,y)+o-f;float l=dot(d,d);if(l<r.x){r.y=r.x;r.x=l;r.z=h21(c,s+2);r.w=h21(c,s+3);}else if(l<r.y)r.y=l;}
 r.xy=sqrt(r.xy);return r;}
`;
export const FRAME=`
layout(std140) uniform Frame{mat4 uVP;mat4 uInvVP;mat4 uSM[3];vec4 uCam;vec4 uSun;vec4 uSunC;vec4 uFog;vec4 uSH[9];vec4 uSMP[3];vec4 uVol0;vec4 uVol1;vec4 uScr;vec4 uMisc;vec4 uHz[4];};
vec3 hazeAt(vec3 d){float c=dot(d.xz,uSun.xz)/max(length(d.xz)*length(uSun.xz),1e-4),q=max(c,0.);q*=q;q*=q;return max(uHz[0].rgb+uHz[1].rgb*c+uHz[2].rgb*c*c+uHz[3].rgb*q*q,0.)*mix(vec3(1.),vec3(1.09,.91,1.05),smoothstep(.32,.06,uSun.y));}
`;
export const LIGHT=`
uniform sampler2DArrayShadow uShadow;uniform samplerCube uEnv;uniform sampler3D uVolA;uniform sampler3D uVolB;uniform sampler2D uHeight;uniform sampler2D uLamp;
const float PI=3.14159265;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// 5×5 PCF девятью билинейными выборками
float pcf(vec3 c,float l,float sz){vec2 uv=c.xy*sz,b=floor(uv+.5),st=uv+.5-b;b=(b-.5)/sz;vec3 u=vec3(4.-3.*st.x,7.,1.+3.*st.x),v=vec3(4.-3.*st.y,7.,1.+3.*st.y);
 vec3 ox=vec3((3.-2.*st.x)/u.x-2.,(3.+st.x)/u.y,st.x/u.z+2.)/sz,oy=vec3((3.-2.*st.y)/v.x-2.,(3.+st.y)/v.y,st.y/v.z+2.)/sz;float s=0.;
 for(int j=0;j<3;j++)for(int i=0;i<3;i++)s+=u[i]*v[j]*texture(uShadow,vec4(b+vec2(ox[i],oy[j]),l,c.z));return s/144.;}
float casc(int i,vec3 P,vec3 N,out float edge){vec3 q=(uSM[i]*vec4(P+N*uSMP[i].x*1.6,1.)).xyz;vec2 e=min(q.xy,1.-q.xy);edge=min(e.x,e.y);if(edge<=0.||q.z>=1.||q.z<=0.)return 1.;q.z-=uSMP[i].y;
#ifdef LOWQ
 return texture(uShadow,vec4(q.xy,float(i),q.z));
#else
 return pcf(q,float(i),uSMP[i].z);
#endif
}
float sunShadow(vec3 P,vec3 N){float e;float s=1.;for(int i=0;i<3;i++){if(uSMP[i].x<=0.)continue;float v=casc(i,P,N,e);if(e<=0.)continue;float k=smoothstep(0.,.06,e);if(k>=1.||i==2)return v;float e2;float w=i<2?casc(i+1,P,N,e2):1.;return mix(e2>0.||i==2?w:1.,v,k);}return s;}
vec3 shIrr(vec3 n){return max(vec3(0.),uSH[0].rgb+uSH[1].rgb*n.y+uSH[2].rgb*n.z+uSH[3].rgb*n.x+uSH[4].rgb*n.x*n.y+uSH[5].rgb*n.y*n.z+uSH[6].rgb*(3.*n.z*n.z-1.)+uSH[7].rgb*n.x*n.z+uSH[8].rgb*(n.x*n.x-n.y*n.y));}
vec3 volC(vec3 P){return vec3((P.x-uVol0.x)*uVol1.x,(P.z-uVol0.z)*uVol1.z,pow(clamp(P.y*uVol1.y,0.,1.),.6));}
// доля открытого неба для поверхности с нормалью N и отражённый свет
void ambientAt(vec3 P,vec3 N,out vec3 amb,out float occ){vec3 c=volC(P);vec2 e=min(c.xy,1.-c.xy);float k=smoothstep(0.,.03,min(e.x,e.y));
 vec4 a=texture(uVolA,c);vec3 b=texture(uVolB,c).rgb;float hy=smoothstep(0.,20.,P.y);a=mix(vec4(0.,.35,0.,mix(.42,.95,hy)),a,k);b=mix(vec3(.105,.090,.072)*uSunC.rgb*(1.-.35*hy),b,k);
 occ=clamp(a.w*(.92+.8*dot(N,a.xyz)),.03,1.);amb=(shIrr(N)*occ+b*(1.05-.5*occ))/(1.-.46*(1.-occ));
 // вечером — пятна света от фонарей и витрин
 if(uSun.w>0.&&k>0.){vec2 m=texture(uLamp,c.xy).rg*k*uSun.w;float hl=max(P.y-3.4,0.)/2.3,hs=max(P.y-1.6,0.)/1.7;amb+=vec3(1.,.63,.32)*m.r*m.r*(1./(1.+hl*hl))*1.05*(.75+.35*N.y)+vec3(1.,.74,.46)*m.g*(1./(1.+hs*hs))*.34*(.7+.3*N.y);}}
vec3 skyEnv(vec3 d,float lod){return textureLod(uEnv,d,lod).rgb;}
// отражение: небо или дома напротив (по карте высот)
vec3 envRefl(vec3 P,vec3 R,float rough,float occ,int steps){float lod=rough*6.;vec3 s=skyEnv(vec3(R.x,abs(R.y)+.02,R.z),lod);
 vec3 fl=(uSunC.rgb*.42+shIrr(vec3(0.,1.,0.))*.5)*mix(.62,1.15,step(0.,dot(R.xz,-uSun.xz))),far=vec3(.235,.215,.19)*fl;
 float hit=0.;
 if(steps>0){vec2 st=vec2(uVol1.x,uVol1.z);float t=1.2,t0=.2,hz=max(length(R.xz),1e-3);bool f=false,over=false;
  for(int i=0;i<steps;i++){vec3 q=P+R*t;vec2 uv=(q.xz-uVol0.xz)*st;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)break;if(q.y>70.){over=true;break;}if(q.y<textureLod(uHeight,uv,0.).r){f=true;break;}t0=t;t*=1.35;}
  if(f){for(int k=0;k<5;k++){float m=(t0+t)*.5;vec3 q=P+R*m;if(q.y<textureLod(uHeight,(q.xz-uVol0.xz)*st,0.).r)t=m;else t0=m;}
   // чуть глубже поверхности: стена, если дом намного выше точки попадания, иначе крыша
   vec3 q=P+R*t;float h=textureLod(uHeight,(q.xz+R.xz/hz*.7-uVol0.xz)*st,0.).r,wl=smoothstep(.3,1.1,h-q.y),b=hf3(floor(q.x/12.),floor(q.z/12.),3.),fd=smoothstep(55.,18.,t);
   vec3 wc=mix(vec3(.19,.165,.14),vec3(.36,.32,.26),b)*mix(vec3(1.),vec3(1.12,.90,.78),step(.7,fract(b*7.)));wc*=1.-.5*fd*step(.42,fract(q.y*.31))*step(.5,fract((q.x+q.z)*.36));far=mix(mix(vec3(.20,.105,.075),vec3(.16,.16,.16),step(.55,fract(b*5.))),wc,wl)*fl;hit=1.;}
  else if(!over)hit=smoothstep(.42,.12,R.y/hz);
  if(R.y<0.)hit=max(hit,smoothstep(0.,.05,-R.y));}
 else hit=smoothstep(.12,-.12,R.y-(1.-occ)*.55);
 return mix(s,far,hit);}
vec3 fogged(vec3 c,vec3 P){vec3 d=P-uCam.xyz;float L=length(d);d/=L;float k=uFog.y,x=k*d.y*L;float od=uFog.x*exp(-k*max(uCam.y,0.))*(abs(x)>1e-3?(1.-exp(-x))/x*L:L);float fr=L*uFog.z;fr*=fr;float f=1.-exp(-od-fr*fr*1.8);
 return mix(c,hazeAt(d),f);}
float ggx(float nh,float a){a*=a;float d=nh*nh*(a-1.)+1.;return a/(PI*d*d);}
struct Surf{vec3 P,Ng,N,V,alb;float rough,metal,f0,ao,sh;vec3 emi;float trans;int trace;};
Surf surf(vec3 P,vec3 Ng){Surf s;s.P=P;s.Ng=Ng;s.N=Ng;s.V=normalize(uCam.xyz-P);s.alb=vec3(.5);s.rough=.9;s.metal=0.;s.f0=.04;s.ao=1.;s.sh=1.;s.emi=vec3(0.);s.trans=0.;s.trace=0;return s;}
vec3 shade(Surf s){vec3 L=uSun.xyz;float nl=dot(s.N,L),ndl=max(nl,0.)*smoothstep(-.02,.06,dot(s.Ng,L));vec3 amb;float occ;ambientAt(s.P+s.Ng*.7,s.N,amb,occ);
 vec3 c=s.alb*(1.-s.metal)*(uSunC.rgb*(ndl*s.sh+s.trans*max(-nl,0.)*s.sh)+amb*s.ao);
 vec3 F0=mix(vec3(s.f0),s.alb,s.metal);float nv=max(dot(s.N,s.V),.02);
#ifndef LOWQ
 vec3 H=normalize(L+s.V);float nh=max(dot(s.N,H),0.),vh=max(dot(s.V,H),0.),a=max(s.rough*s.rough,.012);
 vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float g=.25/max(mix(nv*ndl*2.,nv+ndl,.5),.05);c+=uSunC.rgb*PI*min(ggx(nh,a),900.)*g*F*ndl*s.sh;
#endif
 vec3 R=reflect(-s.V,s.N);vec3 Fe=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
 if(s.rough<.75||s.metal>.0)c+=envRefl(s.P,R,s.rough,occ,s.trace)*Fe*s.ao*mix(1.,occ,.35);
 return c+s.emi;}
`;
