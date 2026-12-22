/*
 * Люди и велосипеды. Человек — один образец с костями: шейдер сам сгибает
 * бёдра, колени, плечи и локти по фазе шага. Позы: 0 идёт, 1 стоит, 2 сидит,
 * 3 едет на велосипеде. Одежда красится палитрой, поэтому прохожие разные.
 * Человек смотрит на +x, рост 1.76 м; кость — в aM.z, часть одежды — в aM.y.
 */
import {rng,nrm3,cross3,sub3,rgb} from './core.mjs';import {MB} from './meshes.mjs';
const T=0,LT=1,LS=2,RT=3,RS=4,LA=5,LF=6,RA=7,RF=8,HD=9,SK=10;// кости
const OWN=0,TOP=1,BOT=2,SKIN=3,HAIR=4,SHOE=5,BAG=6;           // части
class Man extends MB{
  at(bone,part,col){this.mat=207;this.fl=part;this.ex=bone;this.col=col||[1,1,1];this.tint=1;return this}
  // тело из овальных сечений [x,y,rx,rz,z]
  loft(R,k,cap){const st=this.n,m=R.length,P=(j,i)=>{const[x,y,a,b,z]=R[j],t=i/k*Math.PI*2;return [x+Math.cos(t)*a,y,(z||0)+Math.sin(t)*b]};
    for(let j=0;j<m;j++)for(let i=0;i<=k;i++){const p=P(j,i),u=sub3(P(j,i+0.5),P(j,i-0.5)),v=sub3(P(Math.min(m-1,j+1),i),P(Math.max(0,j-1),i));let n=cross3(v,u);if(Math.hypot(...n)<1e-7)n=[0,j?1:-1,0];n=nrm3(n);const t=i/k*Math.PI*2;if(n[0]*Math.cos(t)+n[2]*Math.sin(t)<-0.2)n=n.map((c)=>-c);this.v(p,n)}
    for(let j=0;j+1<m;j++)for(let i=0;i<k;i++){const a=st+j*(k+1)+i,b=a+k+1;this.X.push(a,b,b+1,a,b+1,a+1)}
    if(cap){const o=this.v([R[m-1][0],R[m-1][1],R[m-1][4]||0],[0,1,0]),a=st+(m-1)*(k+1);for(let i=0;i<k;i++)this.X.push(o,a+i+1,a+i)}return this}}
function man(o,lo){const m=new Man(),k=lo?6:12,kl=lo?4:8,w=o.w||1,wm=o.woman;
  // туловище, при пальто — юбка пальто отдельной «костью»
  const J=wm?[[0,.88,.112,.165],[0,.96,.112,.160],[0,1.06,.098,.135],[.012,1.20,.118,.150],[.014,1.30,.118,.160],[0,1.375,.096,.172],[-.004,1.425,.080,.146],[-.005,1.465,.062,.096],[-.005,1.495,.045,.050]]
    :[[0,.80,.122,.180],[0,.92,.128,.182],[0,1.03,.118,.168],[.006,1.16,.124,.176],[.01,1.29,.132,.196],[0,1.375,.114,.206],[-.004,1.425,.096,.178],[-.005,1.465,.074,.118],[-.005,1.50,.055,.060]];
  const R=(lo?J.filter((_,i)=>[0,2,4,5,6,8].includes(i)):J).map((r)=>[r[0],r[1],r[2]*w,r[3]*w]);m.at(T,TOP).loft(R,k,true);
  if(o.coat)m.at(SK,TOP).loft([[0,o.coat,.205,.225],[0,.72,.165,.200],[0,.90,.118,.170]],k);else m.at(T,BOT).loft([[0,.76,.09,.15],[0,.84,.118,.176],[0,.90,.112,.165]].map((r)=>[r[0],r[1],r[2]*w,r[3]*w]),k);
  if(!lo&&!wm){m.at(T,OWN,[.04,.04,.042]);m.box(.128*w,1.12,0,.004,.56,.012)}// молния
  if(!lo)m.at(T,TOP).loft([[-.012,1.45,.075,.085],[-.018,1.505,.070,.072],[-.02,1.53,.066,.066]],k);// ворот
  // голова
  m.at(HD,SKIN);m.tube([-.005,1.45,0],[.004,1.57,0],.050,.047,lo?4:8);const H=[[.030,1.548,.050,.040],[.022,1.575,.076,.058],[.012,1.625,.092,.071],[.002,1.68,.099,.076],[-.008,1.735,.090,.069],[-.012,1.772,.055,.046]];m.loft(lo?H.filter((_,i)=>i%2===0||i===5):H,lo?6:10,true);
  if(!lo){m.loft([[.092,1.612,.014,.008],[.099,1.619,.0215,.0135],[.099,1.630,.0190,.0110],[.098,1.650,.0115,.0075],[.096,1.672,.0060,.0065]],8,true);m.box(-.004,1.645,.074,.028,.040,.012);m.box(-.004,1.645,-.074,.028,.040,.012);}
  m.at(HD,HAIR);const G=o.long?[[-.060,1.43,.045,.078],[-.055,1.53,.062,.090],[-.036,1.62,.082,.090],[-.018,1.69,.100,.087],[-.010,1.745,.099,.080],[-.012,1.785,.062,.052],[-.012,1.800,.02,.02]]:[[-.042,1.585,.050,.062],[-.034,1.625,.076,.077],[-.018,1.69,.099,.083],[-.008,1.745,.099,.078],[-.010,1.782,.062,.052],[-.010,1.797,.02,.02]];m.loft(lo?G.filter((_,i)=>i%2===0):G,lo?6:10,true);
  // руки и ноги
  for(const[s,A,F,L,S]of [[1,LA,LF,LT,LS],[-1,RA,RF,RT,RS]]){const sh=(wm?.158:.188)*w,e=sh+.020;m.at(A,TOP);if(!lo)m.ball([0,1.385,s*(sh-.010)],.053,10);m.tube([0,1.388,s*(sh-.006)],[-.008,1.145,s*e],.051,.042,kl);m.at(F,o.tee?SKIN:TOP);if(!lo&&!o.tee)m.ball([-.008,1.145,s*e],.046,6);m.tube([-.008,1.145,s*e],[.012,.905,s*(e+.006)],o.tee?.040:.046,o.tee?.030:.037,kl);m.at(F,SKIN).loft([[.014,.80,.012,.010,s*(e+.006)],[.018,.835,.036,.016,s*(e+.006)],[.012,.88,.034,.020,s*(e+.006)],[.010,.915,.026,.024,s*(e+.006)]],lo?4:6,true);
    const hz=.088*w;m.at(L,BOT);m.tube([0,.90,s*hz],[.006,.49,s*hz],.088*w,.060,kl);m.at(S,o.bare?SKIN:BOT);if(!lo)m.ball([.006,.49,s*hz],.060,6);m.tube([.006,.49,s*hz],[-.012,.085,s*hz],.058,o.bare?.036:.046,kl);m.at(S,SHOE);if(lo)m.box(.040,.045,s*hz,.26,.09,.09);else{m.box(.030,.018,s*hz,.285,.036,.100);m.loft([[.020,.030,.140,.048,s*hz],[.010,.070,.120,.044,s*hz],[-.018,.100,.070,.042,s*hz],[-.022,.125,.050,.044,s*hz]],8)}}
  if(o.pack){m.at(T,BAG);if(lo)m.box(-.20,1.20,0,.16,.42,.30);else{m.loft([[-.205,.98,.075,.140],[-.215,1.06,.100,.155],[-.215,1.28,.095,.150],[-.195,1.42,.060,.110]],10,true);for(const s of [1,-1])m.tube([.118,1.12,s*.10],[.02,1.47,s*.105],.018,.018,5)}}
  if(o.bag){m.at(T,BAG);m.box(-.02,.86,-.235*w,.27,.23,.085);if(!lo)m.tube([-.02,.95,-.235*w],[0,1.46,.10],.012,.012,4)}
  return Object.assign(m.done(),{man:true,R:2})}
// фигурка для дали: туловище, голова, ноги и руки — 60 треугольников
function dot(o){const m=new Man(),wm=o.woman,h=wm?.155:.185,J=(p,q,a,b,c,d)=>{const f=(P,x,z)=>[[P[0]+x,P[1],P[2]+z],[P[0]+x,P[1],P[2]-z],[P[0]-x,P[1],P[2]-z],[P[0]-x,P[1],P[2]+z]],A=f(p,a,b),B=f(q,c,d),N=[[1,0,0],[0,0,-1],[-1,0,0],[0,0,1]];for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(A[i],A[j],B[j],B[i],N[i])}};
  m.at(T,TOP);J([0,o.coat||.84,0],[0,1.18,0],o.coat?.17:.12,o.coat?.20:.17,.12,h);J([0,1.18,0],[0,1.47,0],.12,h,.07,h*.72);m.at(HD,SKIN);J([.01,1.49,0],[.01,1.70,0],.075,.06,.09,.07);m.at(HD,HAIR);J([-.02,o.long?1.46:1.66,0],[-.01,1.79,0],.085,.082,.055,.05);m.quad([.045,1.79,.05],[.045,1.79,-.05],[-.065,1.79,-.05],[-.065,1.79,.05],[0,1,0]);
  for(const[s,A,L,S]of [[1,LA,LT,LS],[-1,RA,RT,RS]]){m.at(A,TOP);J([0,.86,s*(h+.03)],[0,1.42,s*h],.035,.035,.05,.045);m.at(L,BOT);J([0,.47,s*.09],[0,.90,s*.09],.06,.06,.085,.085);m.at(S,BOT);J([-.01,.03,s*.09],[0,.50,s*.09],.05,.05,.058,.058)}
  return Object.assign(m.done(),{man:true,R:2})}
const rot=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)];
export function bikeMesh(lo){const m=new MB(),wr=.335,W=[-.52,.53];const blk=[.02,.02,.021],met=[.45,.46,.47];
  for(const x of W){const k=lo?10:26;m.paint(blk);for(let i=0;i<k;i++){const a=i/k*6.2832,b=(i+1)/k*6.2832;m.tube([x+Math.cos(a)*wr,wr+Math.sin(a)*wr,0],[x+Math.cos(b)*wr,wr+Math.sin(b)*wr,0],.019,.019,lo?3:5)}if(!lo){m.paint(met);for(let i=0;i<14;i++){const a=i/14*6.2832;m.tube([x,wr,i%2?.02:-.02],[x+Math.cos(a)*wr*.96,wr+Math.sin(a)*wr*.96,0],.0022,.0022,3)}m.tube([x,wr,-.045],[x,wr,.045],.022,.022,7,true)}}
  const k=lo?4:7,bb=[-.06,.29,0],st=[-.20,.80,0],hd=[.36,.86,0],hb=[.40,.70,0];m.paint([1,1,1],1,205);m.tube(bb,st,.019,.017,k);m.tube(bb,hb,.021,.021,k);m.tube([-.185,.74,0],hd,.018,.018,k);m.tube([.34,.94,0],hb,.021,.021,k);for(const s of [1,-1]){m.tube([bb[0],bb[1],s*.03],[W[0],wr,s*.06],.010,.010,k);m.tube([-.185,.74,s*.02],[W[0],wr,s*.06],.009,.009,k);m.tube([.40,.70,s*.045],[W[1],wr,s*.055],.013,.010,k)}
  m.paint(blk);m.tube([-.21,.80,0],[-.225,.93,0],.013,.013,k);m.box(-.23,.945,0,.26,.05,lo?.12:.13);m.tube([.33,.97,0],[.36,1.04,0],.014,.014,k);m.tube([.34,1.04,-.30],[.34,1.04,.30],.012,.012,k);if(!lo){for(const s of [1,-1])m.tube([.34,1.04,s*.20],[.26,1.035,s*.30],.017,.017,6,true);m.paint(met);m.tube([bb[0],bb[1],.055],[bb[0],bb[1],.062],.095,.095,16,true);m.tube([bb[0],bb[1],.06],[bb[0]+.17,bb[1],.075],.009,.009,5);m.tube([bb[0],bb[1],-.06],[bb[0]-.17,bb[1],-.075],.009,.009,5);m.paint([1,1,1],1,205);for(const x of W)for(let i=2;i<11;i++){const a=i/12*3.1416,b=(i+1)/12*3.1416,r=wr+.045;m.quad([x+Math.cos(a)*r,wr+Math.sin(a)*r,-.028],[x+Math.cos(a)*r,wr+Math.sin(a)*r,.028],[x+Math.cos(b)*r,wr+Math.sin(b)*r,.028],[x+Math.cos(b)*r,wr+Math.sin(b)*r,-.028])}m.paint(blk);m.box(.56,.80,0,.24,.17,.30,'Y');m.paint([.5,.02,.02],0,206,60);m.box(-.60,.80,0,.02,.05,.06)}
  return Object.assign(m.done(),{R:1})}
export const MEN=[{},{woman:1,long:1,coat:.56,bag:1},{pack:1,w:1.02},{woman:1,long:1,bag:1},{tee:1,w:1.05},{coat:.66,w:1.04}];
export function manMeshes(){const R={bike:bikeMesh(false),bike_lo:bikeMesh(true)};MEN.forEach((o,i)=>{R['man'+i]=man(o,false);R['man'+i+'_lo']=man(o,true);R['man'+i+'_far']=dot(o)});return R}
const POSE=`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in vec4 aC;layout(location=4) in uvec4 aM;
layout(location=5) in vec4 iA;layout(location=6) in vec4 iB;layout(location=7) in vec4 iC;layout(location=8) in uvec4 iD;
void rt(inout vec3 p,inout vec3 n,vec2 o,float a){float c=cos(a),s=sin(a);vec2 q=p.xy-o;p.xy=o+vec2(q.x*c-q.y*s,q.x*s+q.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
void pose(inout vec3 p,inout vec3 n){int b=int(aM.z),md=int(iD.z);float ph=iB.w,pr=float(iD.w)/255.;bool lf=b==1||b==2||b==5||b==6;float q=ph+(lf?0.:3.14159);float th=0.,kn=0.,ua=0.,el=.12,lean=0.,dy=0.,nod=0.;const vec2 HIP=vec2(0.,.90),KNEE=vec2(.006,.49),SHO=vec2(0.,1.388),ELB=vec2(-.008,1.145);
 if(md==0){float s=sin(q);th=.42*s+.03;kn=-(.10+.95*pow(max(cos(q),0.),1.5));ua=-(.30+.25*pr)*s;el=.25+.22*max(-s,0.);lean=-.045;dy=-.055*(1.-cos(2.*ph))*.5;if(!lf&&pr>.86){ua=.45;el=1.75;nod=-.35;}}
 else if(md==1){float w=sin(uCam.w*.7+pr*40.);lean=.012*w;ua=.04*w*(lf?1.:-1.);el=.18+.1*pr;if(pr>.55&&!lf){ua=.50+.03*w;el=1.70;}if(pr>.55)nod=-.38;else{nod=.05*sin(uCam.w*.9+pr*70.);if(pr<.2&&lf){float g=sin(uCam.w*2.3+pr*90.);ua=.45+.18*g;el=1.15+.35*g;}}}
 else if(md==2){th=1.46;kn=-1.42;dy=-.43;lean=.06;ua=.55;el=.95;nod=.04*sin(uCam.w*.8+pr*60.);}
 else{float a=-ph+(lf?0.:3.14159);vec2 h=vec2(-.225,.98),f=vec2(-.06,.29)+.17*vec2(cos(a),sin(a))+vec2(-.05,.09);vec2 d=f-h;float l=clamp(length(d),.2,.835),L1=.41,L2=.43;th=atan(d.x,-d.y)+acos(clamp((L1*L1+l*l-L2*L2)/(2.*L1*l),-1.,1.));kn=-(3.14159-acos(clamp((L1*L1+L2*L2-l*l)/(2.*L1*L2),-1.,1.)));lean=-.34;ua=1.12;el=.42;nod=.30;}
 if(b==2||b==4)rt(p,n,KNEE,kn);if(b>=1&&b<=4)rt(p,n,HIP,th);if(b==6||b==8)rt(p,n,ELB,el);if(b>=5&&b<=8)rt(p,n,SHO,ua);if(b==9)rt(p,n,vec2(0.,1.52),nod);
 if(b==10){float t=clamp((.90-p.y)/.35,0.,1.);if(md==0)p.x+=sign(p.x)*t*.10*abs(sin(ph));else if(md>=2){rt(p,n,HIP,md==2?1.3:.75);}}
 if(b==0||b>=5&&b<=9)rt(p,n,HIP,lean);p.y+=dy;if(md==3)p.xy+=vec2(-.225,.08);
 p*=iB.xyz;float c=cos(iA.w),s=sin(iA.w);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);}
`;
export const MAN_VS=(F)=>F+POSE+`out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out uvec4 vM;out vec3 vL;
const vec3 BO[8]=vec3[](vec3(.018,.024,.045),vec3(.020,.020,.022),vec3(.055,.075,.115),vec3(.16,.13,.095),vec3(.060,.058,.055),vec3(.035,.045,.030),vec3(.25,.24,.22),vec3(.075,.035,.030));
const vec3 SN[4]=vec3[](vec3(.56,.34,.24),vec3(.62,.40,.29),vec3(.45,.26,.17),vec3(.22,.12,.075));const vec3 HA[6]=vec3[](vec3(.012,.010,.009),vec3(.040,.022,.013),vec3(.085,.045,.022),vec3(.24,.15,.065),vec3(.30,.29,.28),vec3(.13,.045,.018));
const vec3 SO[4]=vec3[](vec3(.020),vec3(.060,.032,.018),vec3(.55,.55,.53),vec3(.10,.10,.105));
void main(){vec3 p=aP,n=normalize(aN.xyz);pose(p,n);vP=p;vN=n;vL=aP;vT=aT;int k=int(aM.y),h=int(iD.y);vec3 c=aC.rgb*aC.rgb;if(k==1)c=iC.rgb*iC.rgb;else if(k==2)c=BO[int(iD.x)%8];else if(k==3)c=SN[h%4];else if(k==4)c=HA[(h/4)%6];else if(k==5)c=SO[(h/24)%4];else if(k==6)c=mix(BO[(int(iD.x)+3)%8],vec3(.12,.05,.03),.4);
 vC=vec4(c,1.);vM=uvec4(207u,uint(k),aM.z,iD.y);gl_Position=uVP*vec4(p,1.);}`;
export const MAN_D=(F)=>F+`uniform mat4 uM;`+POSE+`void main(){vec3 p=aP,n=vec3(0.,1.,0.);pose(p,n);gl_Position=uM*vec4(p,1.);}`;
