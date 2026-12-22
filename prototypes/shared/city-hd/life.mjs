/*
 * Жизнь на улицах. Прохожие идут по кольцевым дорожкам вокруг кварталов —
 * место каждого вычисляется из времени, поэтому вдали они ничего не стоят.
 * Машины и велосипеды едут по графу улиц: держат дистанцию, уступают на
 * перекрёстке (по одному), поворачивают по плавной дуге.
 */
import {add2,sub2,mul2,cr2,len2,nrm2,clamp,rng,rgb,mul3,hash2} from './core.mjs';
import {packC,packB} from './out.mjs';import {KERB} from './town.mjs';import {CAR_LEN,CAR_R} from './cars.mjs';import {MEN} from './people.mjs';
const CLOTH=['#2C3646','#4A4F57','#8C8577','#B7AE9C','#5B2F30','#3E4A38','#23262B','#6E7680','#7A5A40','#C9C3B6','#394D63','#5C5168','#7D3B2E','#A8A49C','#2F4A46','#96764F'].map((c)=>packC(rgb(c)));
const PAINT=['#B4B7BA','#8B9094','#2B2D31','#1A1B1D','#DEDEDA','#5E2422','#33465F','#26303F','#A39D90','#7A342C','#E2E2DE'].map((c)=>packC(rgb(c)));
export class Life{
  constructor(T,o){o=o||{};this.T=T;this.t=0;const r=this.r=rng(o.seed||5);this.walk=[];
    for(const q of T.paths){const P=q.P,n=P.length;if(n<3||q.len<30)continue;const c=new Float64Array(n+1),b=[1e9,1e9,-1e9,-1e9];for(let i=0;i<n;i++){c[i+1]=c[i]+len2(sub2(P[(i+1)%n],P[i]));b[0]=Math.min(b[0],P[i][0]);b[1]=Math.min(b[1],P[i][1]);b[2]=Math.max(b[2],P[i][0]);b[3]=Math.max(b[3],P[i][1])}
      const k=Math.round(q.len/(q.main?(o.men||13):34)*(0.6+0.8*r()));const M=[];for(let i=0;i<k;i++){const v=r.range(0.95,1.65);M.push({s:r()*c[n],d:r.chance(0.5)?1:-1,v,lat:r.range(-0.22,0.26),m:r.int(0,MEN.length-1),u:r.pick(CLOTH),w:packB(r.int(0,7),r.int(0,3)*(r.chance(0.9)?1:1)%3+(r.chance(0.08)?1:0)+r.int(0,5)*4+r.int(0,3)*24,0,r.int(0,255)),sc:r.range(0.92,1.06)})}this.walk.push({P,c,n,len:c[n],b,M})}
    this.stand=T.stand.map((s,i)=>{const q=rng(i*31+3);return {p:s,m:q.int(0,MEN.length-1),u:q.pick(CLOTH),w:packB(q.int(0,7),q.int(0,2)+q.int(0,5)*4+q.int(0,3)*24,s[3],Math.floor(s[4]*255)),sc:q.range(0.93,1.05)}});
    this.roads(o)}
  // точка дорожки на расстоянии s
  at(Q,s,o){s=((s%Q.len)+Q.len)%Q.len;let a=0,b=Q.n;while(b-a>1){const m=(a+b)>>1;if(Q.c[m]<=s)a=m;else b=m}const p=Q.P[a],q=Q.P[(a+1)%Q.n],l=Q.c[a+1]-Q.c[a]||1,k=(s-Q.c[a])/l;o[0]=p[0]+(q[0]-p[0])*k;o[1]=p[1]+(q[1]-p[1])*k;return o}
  // ---------- машины ----------
  roads(o){const T=this.T,r=this.r;this.cars=[];this.L=new Map();const S=this.S=T.segs?T.segs.filter((s)=>s.main&&s.cw>=2.2&&s.L>8):[];let sum=0;for(const s of S){sum+=s.L;const deg0=s.n0.e.filter((e)=>T.segs[e.i].main).length,deg1=s.n1.e.filter((e)=>T.segs[e.i].main).length;
      s.lo=s.park?clamp((s.cw-2.05)/2,1.0,2.2):Math.max(1.0,s.cw*0.46);s.q0=Math.min(s.L*0.42,deg0>1?s.k0+1.0:2.5);s.q1=Math.min(s.L*0.42,deg1>1?s.k1+1.0:2.5);s.st0=Math.min(s.L*0.6,s.z0!=null?s.z0+1.6:s.q0+0.6);s.st1=Math.min(s.L*0.6,s.z1!=null?s.z1+1.6:s.q1+0.6);this.L.set(s,[[],[]])}
    const N=Math.min(o.cars==null?120:o.cars,Math.floor(sum/85)),types=['hatch','hatch','sedan','sedan','suv','suv','van','zastava','hatch'];for(let i=0,g=0;i<N&&g<N*20&&S.length;g++){const s=r.pick(S);if(!r.chance(Math.min(1,s.L/90)))continue;const dir=r.int(0,1),bike=r.chance(o.bikes==null?0.16:o.bikes),ty=bike?'bike':r.pick(types),len=bike?1.8:CAR_LEN[ty],lane=this.L.get(s)[dir],Ln=s.L-s.q0-s.q1,u=r()*Math.max(1,Ln-6);if(lane.some((c)=>Math.abs(c.u-u)<9))continue;
      const c={s,dir,u,v:3,ty,len,r:bike?0.34:CAR_R[ty],bike,v0:bike?r.range(3.8,5.2):r.range(6.5,9),u0:bike?packC(mul3(rgb(r.pick(['#8B2F2A','#2F4D66','#D7D6D0','#2B2D31','#3E6B57'])),1)):r.pick(PAINT),dist:r()*9,cur:null,k:0,next:null,lock:null,m:r.int(0,MEN.length-1),mu:r.pick(CLOTH),mw:packB(r.int(0,7),r.int(0,2)+r.int(0,5)*4+48,3,99),x:0,z:0,h:0};lane.push(c);this.cars.push(c);this.place(c);i++}
    for(const l of this.L.values())for(const q of l)q.sort((a,b)=>b.u-a.u)}
  lanePos(s,dir,u,bike){// точка полосы: u — от начала полосы по ходу движения
    const d=dir?s.d:mul2(s.d,-1),rt=[-d[1],d[0]],a=dir?s.a:s.b,q=dir?s.q0:s.q1,lo=s.lo+(bike?0.55:0);return [a[0]+d[0]*(q+u)+rt[0]*lo,a[1]+d[1]*(q+u)+rt[1]*lo,d]}
  place(c){if(c.cur){const P=c.cur,k=clamp(c.k/P.len,0,1)*(P.n),i=Math.min(P.n-1,Math.floor(k)),f=k-i,a=P.p[i],b=P.p[i+1];c.x=a[0]+(b[0]-a[0])*f;c.z=a[1]+(b[1]-a[1])*f;const g=P.t[i],e=P.t[i+1];c.h=Math.atan2(g[1]+(e[1]-g[1])*f,g[0]+(e[0]-g[0])*f)}else{const[x,z,d]=this.lanePos(c.s,c.dir,c.u,c.bike);c.x=x;c.z=z;c.h=Math.atan2(d[1],d[0])}}
  pickNext(c){const s=c.s,n=c.dir?s.n1:s.n0,op=[];for(const e of n.e){const t=this.T.segs[e.i];if(t===s||!this.L.has(t))continue;op.push([t,e.end===0?1:0])}if(!op.length)return [s,c.dir?0:1];// разворот в тупике
    const d=c.dir?s.d:mul2(s.d,-1);const w=op.map(([t,dr])=>{const e=dr?t.d:mul2(t.d,-1),k=e[0]*d[0]+e[1]*d[1];return 0.35+Math.max(0,k)*1.3});let q=this.r()*w.reduce((a,b)=>a+b,0);for(let i=0;i<op.length;i++){q-=w[i];if(q<=0)return op[i]}return op[0]}
  curve(c,t,dr){const s=c.s,Ln=s.L-s.q0-s.q1,[ax,az,d0]=this.lanePos(s,c.dir,Ln,c.bike),[bx,bz,d1]=this.lanePos(t,dr,0,c.bike),D=Math.hypot(bx-ax,bz-az),k=D*(t===s?0.9:0.42)+(t===s?1.5:0),n=14,p=[],tg=[];for(let i=0;i<=n;i++){const f=i/n,g=1-f,A=g*g*g,B=3*g*g*f,C=3*g*f*f,E=f*f*f;p.push([ax*A+(ax+d0[0]*k)*B+(bx-d1[0]*k)*C+bx*E,az*A+(az+d0[1]*k)*B+(bz-d1[1]*k)*C+bz*E]);const X=g*g*d0[0]*k+2*g*f*(bx-d1[0]*k-ax-d0[0]*k)+f*f*d1[0]*k,Z=g*g*d0[1]*k+2*g*f*(bz-d1[1]*k-az-d0[1]*k)+f*f*d1[1]*k;tg.push(nrm2([X,Z]))}let len=0;for(let i=0;i<n;i++)len+=len2(sub2(p[i+1],p[i]));return {p,t:tg,n,len}}
  step(dt){for(const c of this.cars){const s=c.s,lane=this.L.get(s)[c.dir];let gap=1e3,dv=0,v0=c.v0;
      if(c.cur){v0=Math.min(v0,c.next[0]===s?2.2:4.6);const nl=this.L.get(c.next[0])[c.next[1]],q=nl[nl.length-1];if(q){gap=c.cur.len-c.k+q.u-(q.len+c.len)/2;dv=c.v-q.v}}
      else{const Ln=s.L-s.q0-s.q1,i=lane.indexOf(c);if(i>0){const q=lane[i-1];gap=q.u-c.u-(q.len+c.len)/2;dv=c.v-q.v}
        const st=Ln-((c.dir?s.st1:s.st0)-(c.dir?s.q1:s.q0))-c.len/2,rem=st-c.u,node=c.dir?s.n1:s.n0;if(!c.next)c.next=this.pickNext(c);
        if(i===0&&c.lock!==node&&rem<c.v*c.v/3.6+4.5){const nl=this.L.get(c.next[0])[c.next[1]],q=nl[nl.length-1],free=!q||q.u>(q.len+c.len)/2+c.len/2+3.4||q===c;if((!node.lock||node.lock===c)&&free){node.lock=c;c.lock=node}}
        if(c.lock!==node&&rem>-1.5&&rem<gap){gap=Math.max(0.05,rem+1.2);dv=c.v}
        if(Ln-c.u<16)v0=Math.min(v0,4.8)}
      const ss=1.6+Math.max(0,c.v*1.1+c.v*dv/4.2),a=clamp(1.9*(1-Math.pow(c.v/v0,4)-(gap<900?(ss/Math.max(gap,0.3))**2:0)),-6,1.9);c.v=Math.max(0,c.v+a*dt);const ds=c.v*dt;c.dist+=ds;
      if(c.cur){c.k+=ds;if(c.k>=c.cur.len){const u=c.k-c.cur.len;const l=this.L.get(c.s)[c.dir];c.s=c.next[0];c.dir=c.next[1];c.u=u;c.cur=null;c.next=null;c.leave=c.lock;this.L.get(c.s)[c.dir].push(c)}}
      else{c.u+=ds;if(c.leave&&(c.u>c.len/2+1.5||c.v<0.3&&c.u>0.5&&c.u+c.len/2+5>s.L-s.q0-s.q1)){if(c.leave.lock===c)c.leave.lock=null;if(c.lock===c.leave)c.lock=null;c.leave=null}const Ln=s.L-s.q0-s.q1;if(c.u>=Ln&&c.lock===(c.dir?s.n1:s.n0)){if(c.leave){if(c.leave!==c.lock&&c.leave.lock===c)c.leave.lock=null;c.leave=null}c.cur=this.curve(c,c.next[0],c.next[1]);c.k=c.u-Ln;const i=lane.indexOf(c);if(i>=0)lane.splice(i,1)}else if(c.u>Ln)c.u=Ln}
      this.place(c)}}
  // выложить всё, что рядом с камерой
  draw(R,cam,dt){this.t+=dt;let left=Math.min(dt,0.25);while(left>1e-4){const h=Math.min(left,0.05);this.step(h);left-=h}
    const e=cam.eye,at=cam.at,q=clamp(R.lodK||1,0.4,1.3),far=cam.walk?150*q:240*q,cx=cam.walk?e[0]:at[0],cz=cam.walk?e[2]:at[2],hgt=e[1];const near=(15*q)**2,mid=(48*q)**2,hide=cam.walk?0.55:0,o=[0,0],o2=[0,0];
    if(hgt<420*q){for(const Q of this.walk){if(cx<Q.b[0]-far||cx>Q.b[2]+far||cz<Q.b[1]-far||cz>Q.b[3]+far)continue;for(const m of Q.M){const s=m.s+m.d*m.v*this.t;this.at(Q,s,o);const dx=o[0]-cx,dz=o[1]-cz,d=dx*dx+dz*dz;if(d>far*far)continue;this.at(Q,s+m.d*0.55,o2);const hx=o2[0]-o[0],hz=o2[1]-o[1],l=Math.hypot(hx,hz)||1,yaw=-Math.atan2(hz,hx),ex=o[0]-e[0],ez=o[1]-e[2],dd=ex*ex+ez*ez+(e[1]-1)**2;let lat=m.lat;
        // расходиться с тем, кто смотрит: шаг в сторону, плавно
        if(cam.walk&&ex*ex+ez*ez<14){const ux=hx/l,uz=hz/l,rx=ex-uz*lat,rz=ez+ux*lat,al=(rx*ux+rz*uz)/3.4,pe=-rx*uz+rz*ux,w=1-al*al;if(w>0&&Math.abs(pe)<0.95)lat+=(pe<0?-1:1)*(0.95-Math.abs(pe))*w*w*(3-2*w);const fx=ex-uz*lat,fz=ez+ux*lat;if(fx*fx+fz*fz<hide)continue}
        R.live('man'+m.m+(dd<near?'':dd<mid?'_lo':'_far'),o[0]-hz/l*lat,KERB,o[1]+hx/l*lat,yaw,m.sc,m.sc,m.sc,(this.t*m.v+m.s)/m.sc*4.45%6.28319,m.u,m.w)}}
      for(const m of this.stand){const p=m.p,dx=p[0]-cx,dz=p[1]-cz;if(dx*dx+dz*dz>far*far)continue;const ex=p[0]-e[0],ez=p[1]-e[2];if(ex*ex+ez*ez<hide)continue;R.live('man'+m.m+((ez*ez+ex*ex+(e[1]-1)**2)<near?'':ez*ez+ex*ex+(e[1]-1)**2<mid?'_lo':'_far'),p[0],KERB,p[1],p[2],m.sc,m.sc,m.sc,0,m.u,m.w)}}
    const c1=(38*q)**2,c2=(105*q)**2,c3=(620*q)**2;for(const c of this.cars){const dx=c.x-e[0],dz=c.z-e[2],d=dx*dx+dz*dz+e[1]*e[1];if(d>c3)continue;const w=Math.floor((c.dist/(6.2832*c.r)%1)*255);if(c.bike){if(d>c2*2)continue;R.live(d<near*4?'bike':'bike_lo',c.x,0,c.z,-c.h,1,1,1,0,c.u0,packB(205,0,0,0));R.live('man'+(c.m===1||c.m===5?3:c.m)+(d<near?'':'_lo'),c.x,0,c.z,-c.h,1,1,1,c.dist*1.35%6.28319,c.mu,c.mw)}
      else R.live('car_'+c.ty+(d<c1?'':d<c2?'_lo':'_far'),c.x,0,c.z,-c.h,1,1,1,0,c.u0,packB(0,255-w,0,0))}
  }
}
