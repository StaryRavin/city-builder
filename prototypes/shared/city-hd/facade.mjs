/*
 * Шейдер стены. По строке таблицы фасадов для каждой точки находит этаж и
 * окно и считает: рельеф лепнины с тенями от солнца, нишу с откосами, раму,
 * стекло с отражением домов напротив, занавески, роллеты и комнату за окном,
 * витрины, двери и ворота. Всё — формулами, поэтому резко на любом
 * расстоянии и почти ничего не стоит по памяти.
 */
export const FACADE_VS=(F)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in uint aW;
uniform sampler2D uWalls;out vec3 vP;out vec2 vT;flat out vec3 vN;flat out vec4 w0;flat out vec4 w1;flat out vec4 w2;flat out vec4 w3;flat out vec4 w4;flat out vec4 w5;flat out vec4 w6;flat out vec4 w7;
void main(){int i=int(aW);ivec2 b=ivec2((i%256)*8,i/256);w0=texelFetch(uWalls,b,0);w1=texelFetch(uWalls,b+ivec2(1,0),0);w2=texelFetch(uWalls,b+ivec2(2,0),0);w3=texelFetch(uWalls,b+ivec2(3,0),0);w4=texelFetch(uWalls,b+ivec2(4,0),0);w5=texelFetch(uWalls,b+ivec2(5,0),0);w6=texelFetch(uWalls,b+ivec2(6,0),0);w7=texelFetch(uWalls,b+ivec2(7,0),0);
 vP=aP;vT=aT;vN=aN.xyz;gl_Position=uVP*vec4(aP,1.);}`;
export const FACADE_FS=(H)=>H+`
in vec3 vP;in vec2 vT;flat in vec3 vN;flat in vec4 w0;flat in vec4 w1;flat in vec4 w2;flat in vec4 w3;flat in vec4 w4;flat in vec4 w5;flat in vec4 w6;flat in vec4 w7;
uniform sampler2D uNoise;layout(location=0) out vec4 oC;
int kb;float bw;
bool bit(int b){return (kb&b)!=0;}
vec3 unp(float f){float r=floor(f/65536.),g=floor((f-r*65536.)/256.);vec3 c=vec3(r,g,f-r*65536.-g*256.)/255.;return c*c;}
// доля полосы |d|<w в пикселе ширины f
float bc(float d,float w,float f){return clamp((min(d+.5*f,w)-max(d-.5*f,-w))/f,0.,1.);}
float cv(float d,float f){return clamp(d/f+.5,0.,1.);}
struct Op{int t;float hw,y0,y1,dep,arch,r,r2;};
Op opAt(vec2 p,out vec2 l,out float fh,out vec2 id){Op o;o.t=0;o.hw=1.;o.y0=0.;o.y1=1.;o.dep=.2;o.arch=0.;bool g=p.y<w1.x;float fl=g?0.:1.+floor((p.y-w1.x)/w1.y);fh=g?w1.x:w1.y;l.y=g?p.y:p.y-w1.x-(fl-1.)*w1.y;
 float bf=(p.x-w1.w)/bw,b=floor(bf);l.x=(bf-b-.5)*bw;id=vec2(b,fl);o.r=hf3(b,fl,w0.w);o.r2=hf3(b+31.,fl,w0.w);
 if(w1.z<.5||b<0.||b>=w1.z||p.y>w0.z-.15||p.y<0.)return o;
 if(g&&bit(2)){int m=b<12.?(int(w4.x+.5)>>(2*int(b)))&3:0;
  if(m==1){o.t=2;o.hw=bw*.5-.16;o.y0=.46;o.y1=min(w1.x-1.02,3.32);o.dep=.16;return o;}
  if(m==2){o.t=3;o.hw=.92;o.y0=.26;o.y1=3.08;o.dep=.34;return o;}
  if(m==3){o.t=4;o.hw=min(1.45,bw*.5-.12);o.y0=.0;o.y1=3.55;o.dep=.5;o.arch=.55;return o;}}
 o.t=1;o.hw=w5.x*.5;o.y0=w5.z+(g?(w1.x-w1.y)*.55+.06:0.);o.y1=o.y0+w5.y;o.dep=w5.w;o.arch=w6.x;
 if(!g&&b<20.&&((int(w4.y+.5)>>int(b))&1)==1){o.t=5;o.y0=.05;}return o;}
float topOf(Op o,float x,float s){if(o.arch<=0.)return o.y1;float k=min(abs(x)/(o.hw+s),1.);return o.y1-o.arch*(1.-sqrt(1.-k*k));}
// рельеф: x — выступ в метрах, y — материал: 0 стена, 1 отделка, 2 цоколь
vec2 relief(vec2 p){vec2 l,id;float f;Op o=opAt(p,l,f,id);float h=0.,t=0.;float gh=w1.x,H=w0.z;
 if(bit(2)){if(p.y<w4.z){h=.05;t=2.;}
  else if(p.y<gh&&bit(4)&&o.t!=2){float q=(p.y-w4.z)/.44,row=floor(q),rx=fract((p.x+mod(row,2.)*.45)/.9)*.9;float j=min(min(fract(q),1.-fract(q))*.44,min(rx,.9-rx));h=.03*smoothstep(.004,.024,j);}
  if(p.y>gh){if(bit(512)&&p.y>H-1.&&p.y<H){h=.04;t=1.;}
   if(bit(8)){float e=min(p.x,w0.x-p.x),q=(p.y-gh)/.5;if(e<(mod(floor(q),2.)<.5?.60:.42)&&p.y<H-1.){h=max(h,.05*smoothstep(.004,.024,min(fract(q),1.-fract(q))*.5));t=1.;}}
   if(bit(16)&&p.y<H-.95){float d=abs(fract((p.x-w1.w)/bw+.5)-.5)*bw;if(d<.21){h=max(h,.08);t=1.;}}}
  if(bit(64)&&abs(p.y-gh)<.13){h=max(h,.10);t=1.;}}
 if(o.t==1||o.t==5){float s=w6.w,tp=topOf(o,l.x,s);float d=max(abs(l.x)-o.hw,max(o.y0-l.y,l.y-tp));
  if(s>0.&&d>0.&&d<s&&l.y>o.y0-.01){h=max(h,.045+.022*step(s-.045,d));t=1.;}
  if(o.t==1&&l.y<=o.y0&&l.y>o.y0-.11&&abs(l.x)<o.hw+s+.06){h=max(h,.12);t=1.;}
  if(w7.z>0.&&id.y>.5){float y=l.y-tp-s-.10;if(y>0.&&y<.17&&abs(l.x)<o.hw+s+.14){h=max(h,.17);t=1.;}}}
 if(o.t==3||o.t==4){float d=max(abs(l.x)-o.hw,l.y-topOf(o,l.x,.28));if(d>0.&&d<.27){h=max(h,.07+.03*step(.2,d));t=1.;}}
 return vec2(h,t);}
void main(){kb=int(w3.w+.5);bw=(w0.x-2.*w1.w)/max(w1.z,1.);
 vec3 N=normalize(vN),U=vec3(0.,1.,0.),T=cross(N,U);vec2 p=vT;vec2 fw=max(fwidth(p),vec2(2e-4));float fm=max(fw.x,fw.y);
 vec3 V=normalize(uCam.xyz-vP);vec3 vt=vec3(dot(-V,T),-V.y,min(dot(-V,N),-.05));vec2 sl=vt.xy/(-vt.z);
 vec3 L=uSun.xyz;vec3 lt=vec3(dot(L,T),L.y,dot(L,N));vec2 ls=lt.xy/max(lt.z,.04);
 vec2 l,id;float fh;Op op=opAt(p,l,fh,id);float sh=lt.z>0.?sunShadow(vP,N):0.;float night=uSun.w;
 float tp=topOf(op,l.x,0.),cI=0.;
 bool sdoor=op.t==2&&op.r<.62;if(sdoor&&l.x>op.hw-1.02)op.y0=.10;
 if(op.t>0){cI=bc(l.x,op.hw,fw.x)*bc(l.y-(op.y0+tp)*.5,(tp-op.y0)*.5,fw.y);}
 float sdf=mod(w0.w*.6180339,1.);vec3 c1=vec3(0.),c2=vec3(0.);
 vec3 amb;float occ;
 // ---------- стена ----------
 if(cI<.999){vec2 rl=relief(p);int lay=int(w2.w+.5);vec3 col=w2.rgb;if(rl.y>1.5){col=unp(w7.w);lay=int(w4.w+.5);}else if(rl.y>.5){col=w3.rgb;lay=0;}else if(p.y<w1.x&&bit(6)&&bit(4)){lay=0;}
  vec2 uv=p+vec2(sdf*37.,sdf*11.);vec4 a=matA(uv,lay),n=matN(uv,lay);vec3 alb=mix(a.rgb,a.rgb*col,a.a);
  vec4 m1=texture(uNoise,vP.xz*.021+vP.y*.013+sdf),m2=texture(uNoise,vec2(p.x*.31+sdf*3.,p.y*.021)),m3=texture(uNoise,p*.09+sdf*7.);
  float rough=n.w,cav=n.z;vec2 gn=n.xy;
  // осыпавшаяся штукатурка до кирпича
  if(bit(4096)&&rl.y<.5&&lay!=2){float k=m3.r*.62+m3.b*.38+.10*smoothstep(3.5,0.,p.y)-.05*step(.5,float(bit(2)));float q=smoothstep(.655,.668,k);if(q>0.){vec4 b=matA(uv,2),bn=matN(uv,2);vec3 bc_=mix(b.rgb,b.rgb*vec3(.33,.13,.085),b.a);alb=mix(alb,bc_,q);gn=mix(gn,bn.xy,q);cav*=mix(1.,.8,q);}
   float e=smoothstep(.640,.655,k)*(1.-q);alb*=1.-.35*e;}
  // разводы, потёки под подоконниками и карнизом, грязь у земли
  vec4 m4=texture(uNoise,vec2(p.x*.83+sdf*5.,p.y*.017+sdf));float dirt=(.16*smoothstep(.55,.95,m2.g)+.20*smoothstep(.60,.95,m4.r))*smoothstep(-.3,1.,p.y/w0.z)+.30*smoothstep(.45,.85,m4.g)*exp(-max(w0.z-p.y,0.)*.42)+.22*smoothstep(.55,.85,m3.g);
  if(op.t==1&&l.y<op.y0&&abs(l.x)<op.hw+.25)dirt+=.42*exp(-(op.y0-l.y)*1.1)*smoothstep(.35,.7,texture(uNoise,vec2(p.x*1.7,p.y*.05)).b);
  dirt+=smoothstep(1.3,0.,p.y+m1.g*.8-.4)*.42;if(bit(256)||bit(32))dirt*=1.35;alb*=mix(vec3(1.),vec3(.52,.49,.45),clamp(dirt,0.,.85));alb*=.84+.34*m1.r;
  float rs=1.,ao=1.;
  if(fm<.09){float w=smoothstep(.09,.035,fm);float e=max(.007,fm*.8);vec2 g=vec2(relief(p+vec2(e,0.)).x-relief(p-vec2(e,0.)).x,relief(p+vec2(0.,e)).x-relief(p-vec2(0.,e)).x)/(2.*e);gn-=clamp(g,-1.6,1.6)*w;
   if(lt.z>0.&&sh>0.){float s=0.;s+=step(rl.x+.022,relief(p+ls*.022).x);s+=step(rl.x+.05,relief(p+ls*.05).x);
#ifndef LOWQ
    s+=step(rl.x+.085,relief(p+ls*.085).x);s+=step(rl.x+.13,relief(p+ls*.13).x);
#endif
    rs=mix(1.,step(s,.5),w);}
   ao=1.-.35*w*smoothstep(.0,.1,relief(p+vec2(0.,.10)).x-rl.x);}
  gn*=smoothstep(.12,.01,fm)*.85+.15;vec3 Nn=normalize(T*gn.x+U*gn.y+N*sqrt(max(1.-dot(n.xy,n.xy),.1)));
  Surf s=surf(vP,N);s.N=Nn;s.alb=alb;s.rough=rough;s.ao=cav*ao;s.sh=sh*rs;c1=shade(s);}
 // ---------- проём ----------
 if(cI>.001){ambientAt(vP+N*.7,N,amb,occ);vec3 sunN=uSunC.rgb*max(lt.z,0.)*sh;float dep=op.dep;vec2 q=l+sl*dep;float tq=topOf(op,q.x,0.);
  float ex=op.hw-abs(q.x),e0=q.y-op.y0,e1=tq-q.y,ed=min(ex,min(e0,e1));float kP=fm>.12?1.:cv(ed,fm*1.2);
  // солнце внутри ниши
  vec2 sq=q+ls*dep;float sf=.012+dep*.05+fm;float lit=lt.z>0.?cv(op.hw-abs(sq.x),sf)*cv(topOf(op,sq.x,0.)-sq.y,sf)*cv(sq.y-op.y0,sf):0.;if(fm>.12)lit=mix(lit,.55,smoothstep(.12,.4,fm));
  vec3 cp=vec3(0.),cr=vec3(0.);
  if(kP<1.){// откосы
   float tx=sl.x>0.?(op.hw-l.x)/sl.x:sl.x<0.?(-op.hw-l.x)/sl.x:1e3,ty=sl.y>0.?(tp-l.y)/sl.y:sl.y<0.?(op.y0-l.y)/sl.y:1e3;bool sd=tx<ty;float z=clamp(min(tx,ty),0.,dep);vec3 rn=sd?-sign(sl.x)*T:vec3(0.,-sign(sl.y),0.);vec2 r=l+sl*z,er=r+ls*z;float rl_=lt.z>0.?max(dot(rn,L),0.)*sh*(sd?cv(topOf(op,er.x,0.)-er.y,.03)*cv(er.y-op.y0,.03):cv(op.hw-abs(er.x),.03)):0.;
   vec3 ra=(op.t==2?w3.rgb*.5:mix(w2.rgb,w3.rgb,.6))*.9;vec3 a2;float o2;a2=shIrr(normalize(rn+N))*occ;cr=ra*(uSunC.rgb*rl_+(a2+amb*.35)*mix(.85,.40,z/dep));}
  if(kP>0.){float ao=mix(.62,1.,smoothstep(0.,.22,ed));vec3 frameC=unp(w7.x);float fr=0.,shut=0.;vec3 shC=vec3(0.);float glz=1.;float fmx=fw.x+abs(sl.x)*0.,fy=fw.y;vec3 pl=vec3(0.);float hh=op.y1-op.y0;
   float spill=1.;vec3 roomC=vec3(0.);
   if(op.t==3||op.t==4){// дверь: филёнки, фрамуга
    float dr=hf3(w0.w,3.,9.);vec3 wd=dr<.35?vec3(.16,.075,.035):dr<.5?vec3(.035,.085,.055):dr<.62?vec3(.20,.03,.025):dr<.74?vec3(.03,.05,.11):dr<.88?vec3(.26,.16,.08):vec3(.16,.16,.16);vec4 wa=matA(q*vec2(1.,1.)+w0.w*.1,13),wn=matN(q+w0.w*.1,13);float lw=op.hw-.06;float x=abs(q.x)-.012;float tr=op.y1-.72;vec2 n2=wn.xy*.5;float bev=0.;
    float px=min(x-.11,lw-.11-x);vec4 ys=vec4(op.y0+.16,op.y0+.82,op.y0+.94,tr-.14);float py=max(min(q.y-ys.x,ys.y-q.y),min(q.y-ys.z,ys.w-q.y));float pd=min(px,py);float ins=smoothstep(0.,.018,pd)-smoothstep(.05,.075,pd);bev=(smoothstep(-.01,.0,pd)-smoothstep(.02,.03,pd));n2+=(px<py?vec2(sign(q.x)*(x-.11<lw-.11-x?-1.:1.),0.):vec2(0.,(q.y<ys.y?(q.y-ys.x<ys.y-q.y):(q.y-ys.z<ys.w-q.y))?-1.:1.))*bev*.55*smoothstep(.04,.01,fm);
    vec3 da=wd*wa.rgb*1.15*(1.-.45*bc(q.x,.008,fw.x))*(1.-.25*ins*0.);if(q.y>tr+.05&&op.t==3){fr=max(max(bc(ex-.03,.03,fw.x),bc(e1-.03,.03,fy)),max(bc(q.x,.02,fw.x),bc(fract(q.x*2.5)*.4-.2,.015,fw.x)));}
    else{fr=1.;frameC=da;glz=0.;}
    vec3 dn=normalize(T*n2.x+U*n2.y+N);Surf s=surf(vP,N);s.N=dn;s.alb=frameC;s.rough=.42;s.ao=ao;s.sh=sh*lit;pl=shade(s);
    float hd=length(vec2(x-.09,q.y-op.y0-1.02));pl=mix(pl,vec3(.75,.55,.22)*(amb*1.6+sunN*lit),cv(.035-hd,fm));}
   else{// рама
    float fo=op.t==2?.055:.06;fr=1.-(1.-(1.-cv(ex-fo,fw.x)))*(1.-(1.-cv(e0-fo,fy)))*(1.-(1.-cv(e1-fo,fy)));float nm=op.t==2?max(1.,floor(op.hw*2./1.35+.5)):w6.y+1.;float cell=2.*op.hw/nm,mx=(fract((q.x+op.hw)/cell+.5)-.5)*cell;fr=max(fr,bc(mx,op.t==2?.028:.052,fw.x));
    float trn=op.t==2?0.:w6.z;if(trn>0.){float ty=op.y0+hh*trn;fr=max(fr,bc(q.y-ty,.045,fy));}if(op.t==5)fr=max(fr,bc(q.y-op.y0-.45,.05,fy));
    if(op.t==2){frameC=sdf<.3?vec3(.045):sdf<.5?vec3(.13,.07,.04):sdf<.7?vec3(.05,.09,.07):sdf<.85?vec3(.35,.34,.32):vec3(.20,.05,.045);fr=max(fr,bc(q.y-2.55,.03,fy)*step(3.,op.y1));}
    if(bit(2048)&&op.t!=2){float bx=1.-cv(e1-.20,fy);fr=max(fr,bx);frameC=mix(frameC,unp(w7.y),bx);}
    // роллета
    float sr=op.t==1||op.t==5?(bit(2048)?(op.r2<.62?0.:pow(op.r,1.4)):(op.r2>.93?op.r:0.)):0.;if(night>.5&&op.t!=2)sr=max(sr,op.r2>.55?.75:0.);
    if(sr>0.){vec2 qs=l+sl*(dep-.05);float yy=op.y1-hh*sr;shut=cv(qs.y-yy,fy);float s1=fract(qs.y/.052);vec3 sc=unp(w7.y);float sg=mix(1.,.72+.42*s1,smoothstep(.03,.008,fm));shC=sc*sg*(amb*.9*ao+sunN*lit);}
    // деревянные ставни у маленьких домов — открыты, рисуются на стене ниже
    Surf s=surf(vP,N);s.alb=frameC*(.86+.2*hf3(id.x,id.y,w0.w+5.));s.rough=.5;s.ao=ao;s.sh=sh*lit;pl=s.alb*(uSunC.rgb*max(lt.z,0.)*s.sh+amb*ao);
    // тень рамы на стекле — тонкая тёмная линия
    ao*=1.-.35*smoothstep(.10,.0,min(ex,e1))*(1.-fr);}
   // стекло и то, что за ним
   if(glz>0.&&fr<.999&&shut<.999){float rr=op.r,r3=hf3(id.x+7.,id.y+3.,w0.w);vec2 qg=l+sl*(dep+.03);vec3 room=vec3(0.);float curt=0.;
    if(op.t==2){// магазин: 0 — полки, 1 — кафе, 2 — одежда, 3 — пекарня
     int ks=w7.z==0.?0:((int(abs(w7.z)+.5)-1)>>(2*int(id.x)))&3;
     float W=bw*.5+.9+1.1*hf3(id.x,w0.w,4.),H=w1.x-.75,D=3.4+sdf*1.8;vec3 rd=vec3(sl,1.);float tx=max(sl.x>0.?W-qg.x:W+qg.x,0.)/max(abs(sl.x),1e-4),tz=min(D,tx),ty=max(sl.y>0.?H-qg.y:qg.y-.06,0.)/max(abs(sl.y),1e-4),tt=min(tz,ty);vec3 h=vec3(qg,0.)+rd*tt;float x0=p.x-l.x,gx=x0+h.x,rv=hf3(w0.w,float(ks),6.),lamp=.55+.45*sdf;vec3 em=vec3(0.),warm=ks==1?vec3(1.,.70,.42):ks==3?vec3(1.,.83,.60):mix(vec3(1.,.80,.56),vec3(.95,.97,1.),step(.6,sdf));bool back=tx>=D;
     if(tz<ty){float cx=back?gx:h.z*1.3+w0.w;
      if(ks==0){vec3 sv=matA(vec2(cx,h.y-.1),16).rgb;sv=mix(vec3(dot(sv,vec3(.3,.59,.11))),sv,.42)*vec3(1.08,1.,.88);room=mix(sv,vec3(.62,.58,.52),step(H-.55,h.y))*(.65+.5*texture(uNoise,vec2(gx*.2,.3)).r);}
      else if(ks==1){vec3 wl=rv<.35?vec3(.36,.23,.13):rv<.65?vec3(.11,.19,.155):vec3(.50,.39,.26);room=mix(wl,wl*.5*(.75+.25*step(.05,fract(cx/.7))),step(h.y,1.05));float i1=floor(cx/1.5+.3);vec2 f=vec2((fract(cx/1.5+.3)-.5)*1.5,h.y-1.8);float w=.20+.22*hf3(i1,w0.w,3.),v=.20+.12*hf3(i1,w0.w,5.);room=mix(room,vec3(.03),step(abs(f.x),w+.03)*step(abs(f.y),v+.03));room=mix(room,mix(vec3(.55,.48,.38),vec3(.24,.32,.35),hf3(i1,w0.w,8.))*(.6+.7*texture(uNoise,f*.7+i1*.3).r),step(abs(f.x),w)*step(abs(f.y),v));}
      else if(ks==2)room=mix(vec3(.68,.66,.62),vec3(.50,.44,.38),step(.5,rv))*mix(.6,1.,step(.12,h.y));
      else{vec2 g=abs(fract(vec2(cx,h.y)/vec2(.30,.15))-.5);room=mix(vec3(.72,.71,.66),vec3(.50,.49,.46),step(.465,max(g.x,g.y))*smoothstep(.03,.008,fm));
       if(back&&h.y>1.22&&h.y<2.20){float r1=(h.y-1.22)/.327,ry=fract(r1),i1=floor(cx/.27);float kk=hf3(i1,floor(r1),w0.w);vec2 e=vec2((fract(cx/.27)-.5)*1.1,(ry-.30)*(1.1+.5*kk));float lo=smoothstep(.42,.36,length(e))*step(kk,.9);room=mix(vec3(.26,.165,.09)*(.6+.4*ry),mix(vec3(.46,.23,.08),vec3(.66,.43,.19),kk)*(1.15-1.1*abs(e.y)),lo);room=mix(room,vec3(.40,.27,.16),step(ry,.09));}
       else if(back&&h.y>2.34&&h.y<2.92){float bx=fract(cx/1.15),i1=floor(cx/1.15);if(bx>.05&&bx<.95){room=vec3(.028,.030,.030);float ln=fract((h.y-2.40)/.085);room+=vec3(.45,.44,.40)*step(.35,ln)*step(ln,.60)*step(.12,bx)*step(bx,.35+.45*hf3(floor((h.y-2.40)/.085),i1,3.));}}}}
     else if(sl.y>0.){vec2 g=abs(fract(vec2(gx*.55,h.z*.55))-.5);room=ks==1?vec3(.16,.12,.09):vec3(.55);if(ks==1)em+=warm*2.4*step(length(g),.045);else room+=3.6*step(max(g.x,g.y*.4),.09);}
     else{room=vec3(.26,.19,.13)*(.8+.4*step(.5,fract((gx+h.z)*1.2)));if(ks==3)room=mix(vec3(.50,.48,.44),vec3(.13,.12,.11),mod(floor(gx/.3)+floor(h.z/.3),2.));}
     // слои обстановки, от дальних к ближним
     if(ks==1){float zc=D-.95;vec2 c=qg+sl*zc;if(zc<tt&&c.y<1.62){float u=x0+c.x;if(c.y<1.10)room=c.y>1.04?vec3(.44,.36,.26):vec3(.17,.095,.05)*(.7+.3*step(.07,fract(u/.16)));else if(abs(fract(u/2.9)-.5)*2.9<.34&&c.y<1.55)room=vec3(.30,.29,.28)*(.6+.6*step(1.32,c.y));else if(abs(fract(u/2.9+.4)-.5)*2.9<.5&&c.y<1.10+.20*hf3(floor(u/.09),w0.w,2.)&&fract(u/.09)>.25)room=mix(vec3(.10,.16,.07),vec3(.34,.20,.08),hf3(floor(u/.09),w0.w,7.));}
      float cu=1.55;if(sl.y<0.){float t1=(qg.y-.75)/-sl.y;if(t1<tt){vec2 a1=vec2(x0+qg.x+sl.x*t1,t1);vec2 e=vec2((fract(a1.x/cu)-.5)*cu,a1.y-1.15);if(dot(e,e)<.115)room=vec3(.36,.24,.14)*(1.1-dot(e,e)*3.);}}
      c=qg+sl*1.15;if(1.15<tt){float u=(fract((x0+c.x)/cu)-.5)*cu;if(c.y<.74&&abs(u)<.028)room=vec3(.03);
       // стулья
       float su=abs(abs(u)-.52);if(su<.19&&c.y<.86&&(c.y>.80||abs(c.y-.45)<.022||su>.165))room=vec3(.09,.05,.028);
       if(c.y>2.12&&abs(u)<.006)room=vec3(.02);float bl=length(vec2(u,(c.y-2.06)*1.15));if(bl<.15&&c.y>1.99){room=vec3(.05,.06,.055);if(c.y<2.03)em+=warm*3.;}else em+=warm*.30*exp(-bl*bl*9.);}}
     else if(ks==2){vec2 c=qg+sl*2.2;if(2.2<tt){float u=x0+c.x,g1=floor(u/1.75),gu=fract(u/1.75);if(gu>.13){float i1=floor(u/.07),k1=hf3(i1,w0.w,8.),g2=hf3(g1,w0.w,2.);float hem=.52+.38*g2+.10*k1;if(c.y>hem&&c.y<1.50-.05*abs(fract(u/.07)-.5)){vec3 cl=.5+.5*cos(6.283*(g2*2.+k1*.18+vec3(0.,.30,.62)));cl=mix(vec3(dot(cl,vec3(.33))),cl,.35)*(.25+.75*hf3(i1,g1,4.));room=cl*(.55+.9*(.5-abs(fract(u/.07)-.5)));}else if(abs(c.y-1.56)<.014)room=vec3(.35);}else if(abs(gu-.065)*1.75<.014&&c.y<1.56)room=vec3(.30);}
      // манекены у стекла
      c=qg+sl*.62;float mu=1.18,u=x0+c.x,i1=floor(u/mu);u=(fract(u/mu)-.5)*mu;float y=c.y-op.y0;if(.62<tt&&hf3(i1,w0.w,12.)<.82){vec3 cl=.5+.5*cos(6.283*(hf3(i1,w0.w,13.)*2.+vec3(0.,.33,.67)));cl=mix(vec3(dot(cl,vec3(.33))),cl,.45)*(.18+.5*hf3(i1,w0.w,14.));float bh=hf3(i1,w0.w,15.),lg=.30+.25*bh;float ww=y<lg?0.:y<.78?mix(.20+.05*bh,.135,smoothstep(lg,.78,y)):y<1.12?mix(.135,.215,smoothstep(.78,1.08,y)):y<1.20?mix(.20,.05,(y-1.12)/.08):y<1.27?.042:0.;if(abs(u)<ww)room=cl*(1.15-1.5*abs(u)/.3)*(y>1.19?0.:1.)+(y>1.19?vec3(.62,.55,.48):vec3(0.));if(length(vec2(u,(y-1.38)*.78))<.085)room=vec3(.66,.60,.53)*(1.05-2.*abs(u));if(y<lg&&abs(u)<.012)room=vec3(.45);if(y<.03&&abs(u)<.17)room=vec3(.35);}}
     else if(ks==3){float zc=1.30;vec2 c=qg+sl*zc;if(zc<tt&&c.y<1.28){float u=x0+c.x;if(c.y<.52)room=vec3(.42,.31,.20)*(.8+.2*step(.06,fract(u/.45)));else if(c.y>1.24)room=vec3(.55,.54,.50);else{float r1=(c.y-.54)/.235,ry=fract(r1),i1=floor(u/.125),kk=hf3(i1,floor(r1)+7.,w0.w);vec2 e=vec2(fract(u/.125)-.5,(ry-.27)*1.5);float lo=smoothstep(.45,.36,length(e))*step(kk,.93);vec3 gd=kk<.35?vec3(.62,.36,.12):kk<.55?vec3(.24,.115,.055):kk<.75?vec3(.72,.50,.44):vec3(.78,.70,.55);room=mix(vec3(.50,.47,.42)*(.6+.35*ry),gd*(1.15-.9*abs(e.y)),lo);room=mix(room,vec3(.62),step(ry,.06));room*=1.45;}}}
     else{// горка с мелочами: две ступени, коробки и вазы
      for(int k=1;k>=0;k--){float zd=k==1?.78:.42,tp=op.y0+(k==1?.44:.17);vec2 c=qg+sl*zd;if(zd>=tt||c.y<op.y0-.1)continue;float bx=x0+c.x,cl=k==1?.27:.33,i1=floor(bx/cl),u=(fract(bx/cl)-.5)*cl,hc=hf3(i1,w0.w,float(2+k)),kd=hf3(i1,w0.w,float(21+k)),y=c.y-tp;
       if(y<0.){room=mix(vec3(.60,.56,.48),vec3(.13,.09,.07),step(.5,rv))*(y>-.02?1.1:.72);continue;}
       float hg=.09+.20*hc,wd=kd<.45?.10:kd<.8?.045+.035*sin(clamp(y/hg,0.,1.)*3.1)*(1.4-y/hg):.075;if(hc>.12&&y<hg&&abs(u)<wd){vec3 ic=.5+.5*cos(6.283*(hc*3.+vec3(0.,.30,.62)));ic=mix(vec3(.72,.66,.56),ic,.30)*(.30+.60*kd);if(kd<.45&&abs(y-hg*.55)<hg*.16)ic=mix(ic,vec3(.80,.77,.70),.75);room=ic*(1.12-abs(u)/wd*.45);}}}
     room*=warm*lamp*mix(.20,.9,night)*exp(-tt*.10);room+=em*mix(.30,.75,night)+vec3(1.,.95,.85)*sunN*lit*.018;}
    else if(op.t==3){room=vec3(.02,.018,.015)+vec3(1.,.7,.4)*night*.5;}
    else{float W=bw*.5,H=fh-.32,D=4.2;vec3 rd=vec3(sl,1.);float tx=(sl.x>0.?W-qg.x:W+qg.x)/max(abs(sl.x),1e-4),ty=(sl.y>0.?H-qg.y:qg.y-.02)/max(abs(sl.y),1e-4);float t=clamp(min(tx,ty),0.,D);vec3 h=vec3(qg,0.)+rd*t;vec3 wc=mix(vec3(.62,.56,.46),mix(vec3(.45,.52,.56),vec3(.66,.60,.62),r3),rr);
     if(t==D){room=wc;vec2 f=vec2(h.x+rr*2.-1.,h.y);room=mix(room,vec3(.18,.11,.07),step(abs(f.x),.48)*step(f.y,2.05));room=mix(room,vec3(.30,.26,.2),step(abs(h.x-W*.5),.35)*step(abs(h.y-1.7),.28));}else if(t==ty)room=sl.y>0.?vec3(.74):vec3(.24,.15,.09);else room=wc*.85;
     float day=(.030+.06*occ)*exp(-t*.38);vec3 li=(amb*2.2+sunN*.35)*day*2.2;float on=step(hf3(id.x+3.,id.y,w0.w+1.),.52)*night;vec3 lm=mix(vec3(1.,.62,.30),vec3(1.,.82,.60),r3);room=room*(li+lm*on*(.55+.6*step(.0,sl.y)*.2)*(1.2-.12*t));
     // занавески: тюль и шторы
     vec2 cq=l+sl*(dep+.14);float open=mix(.38,1.15,rr),fo=.70+.30*sin(cq.x*46.+sin(cq.y*2.3+rr*9.)*1.3);fo=mix(fo,.85,smoothstep(.02,.07,fm));vec3 cc=mix(vec3(.80,.77,.70),mix(vec3(.62,.50,.36),vec3(.52,.58,.60),r3),step(.62,op.r2));float drape=step(open*op.hw,abs(cq.x));float net=step(r3,.42)*.62;curt=max(net,drape*.96);vec3 cl=cc*fo*((amb*.62+sunN*lit*.62)*.72+lm*on*.55);room=mix(room,cl,curt);}
    float fr0=.055;vec2 wob=(vec2(hf3(id.x,id.y,31.+floor((q.x+op.hw)/max(op.hw,.1))),hf3(id.x,id.y,47.))-.5)*.022;wob+=vec2(sin(q.y*5.+rr*20.),sin(q.x*6.+rr*9.))*.0035*step(op.t==2?1.:0.,.5);vec3 gn=normalize(N+T*wob.x+U*wob.y);vec3 R=reflect(-V,gn);float F=fr0+(1.-fr0)*pow(1.-max(dot(gn,V),0.),5.);
    vec3 re=envRefl(vP,R,.03+min(fm*.6,.35),occ,fm<.25?QTRACE:0);vec3 hv=normalize(L+V);float gli=ggx(max(dot(gn,hv),0.),.0014+fm*.004);re+=uSunC.rgb*min(gli,2500.)*.35*sh*step(0.,lt.z);
    vec3 g=room*(1.-F)*.86+re*F*mix(.75,1.,ao);pl=mix(g,pl,fr);}
   pl=mix(pl,shC,shut);cp=pl;}
  c2=mix(cr,cp,kP);}
 oC=vec4(fogged(mix(c1,c2,cI),vP),1.);}`;
