/*
 * Геометрия на плоскости: многоугольники, триангуляция, поле расстояний до
 * улиц с точным контуром кромки, скатная крыша по произвольному контуру.
 * Точки — [x,y] в метрах, контуры без повторения первой точки.
 */
import {add2,sub2,mul2,dot2,cr2,len2,nrm2,mix2,clamp} from './core.mjs';
export function area2(P){let a=0;for(let i=0,n=P.length;i<n;i++){const q=P[(i+1)%n];a+=P[i][0]*q[1]-q[0]*P[i][1]}return a/2}
export function perim(P){let s=0;for(let i=0;i<P.length;i++)s+=len2(sub2(P[(i+1)%P.length],P[i]));return s}
export function centroid(P){let x=0,y=0,a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],c=cr2(p,q);a+=c;x+=(p[0]+q[0])*c;y+=(p[1]+q[1])*c}return Math.abs(a)<1e-9?P[0].slice():[x/(3*a),y/(3*a)]}
export function bbox2(P){const b=[Infinity,Infinity,-Infinity,-Infinity];for(const q of P){if(q[0]<b[0])b[0]=q[0];if(q[1]<b[1])b[1]=q[1];if(q[0]>b[2])b[2]=q[0];if(q[1]>b[3])b[3]=q[1]}return b}
export function pip(p,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
export function segDist(p,a,b){const d=sub2(b,a),l=dot2(d,d),t=l?clamp(dot2(sub2(p,a),d)/l,0,1):0;return len2(sub2(p,add2(a,mul2(d,t))))}
export function polyDist(p,P){let m=Infinity;for(let i=0;i<P.length;i++)m=Math.min(m,segDist(p,P[i],P[(i+1)%P.length]));return m}
// чистый контур против часовой стрелки в осях (x, y вниз) — «положительная» площадь; без повторов и точек на прямой
export function clean(P,eps){eps=eps||0.05;let Q=P.filter((p,i)=>len2(sub2(p,P[(i+P.length-1)%P.length]))>eps),ch=true;
  while(ch&&Q.length>3){ch=false;for(let i=0;i<Q.length;i++){const a=Q[(i+Q.length-1)%Q.length],b=Q[i],c=Q[(i+1)%Q.length],u=nrm2(sub2(b,a)),v=nrm2(sub2(c,b));if(Math.abs(cr2(u,v))<0.012&&dot2(u,v)>0||dot2(u,v)<-0.9999||len2(sub2(b,c))<eps){Q.splice(i,1);ch=true;break}}}
  if(area2(Q)<0)Q.reverse();return Q}
export function simple(P){const n=P.length;for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;const a=P[i],b=P[(i+1)%n],c=P[j],d=P[(j+1)%n],r=sub2(b,a),s=sub2(d,c),k=cr2(r,s);if(Math.abs(k)<1e-9)continue;const t=cr2(sub2(c,a),s)/k,u=cr2(sub2(c,a),r)/k;if(t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6)return false}return true}
// убрать мелкие самопересечения: у каждой пары пересёкшихся рёбер отрезается меньшая петля
export function unloop(P){for(let g=0;g<60;g++){const n=P.length;if(n<5)return P;const c=8,h=new Map();let hit=null;o:for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],x0=Math.floor(Math.min(a[0],b[0])/c),x1=Math.floor(Math.max(a[0],b[0])/c),y0=Math.floor(Math.min(a[1],b[1])/c),y1=Math.floor(Math.max(a[1],b[1])/c);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){if((x1-x0)*(y1-y0)>4&&segDist([(x+.5)*c,(y+.5)*c],a,b)>c*0.75)continue;const k=x*65536+y;let l=h.get(k);if(!l)h.set(k,l=[]);for(const j of l){if(j===i||Math.abs(i-j)<2||Math.abs(i-j)===n-1)continue;const u=P[j],v=P[(j+1)%n],r=sub2(b,a),s=sub2(v,u),kk=cr2(r,s);if(Math.abs(kk)<1e-9)continue;const t=cr2(sub2(u,a),s)/kk,w=cr2(sub2(u,a),r)/kk;if(t>-1e-7&&t<1+1e-7&&w>-1e-7&&w<1+1e-7){hit=[Math.min(i,j),Math.max(i,j),add2(a,mul2(r,t))];break o}}l.push(i)}}
    if(!hit)return P;const[i,j,x]=hit,A=[x,...P.slice(i+1,j+1)],B=[...P.slice(0,i+1),x,...P.slice(j+1)];P=Math.abs(area2(A))<Math.abs(area2(B))?B:A;P=P.filter((p,k)=>len2(sub2(p,P[(k+P.length-1)%P.length]))>1e-4)}return P}
// внешняя нормаль ребра положительного контура
export const outN=(d)=>[d[1],-d[0]];
// сдвиг наружу (d>0) или внутрь (d<0); d — число или функция от номера ребра
export function offset(P,d){const n=P.length,D=typeof d==='function'?d:()=>d,out=[];
  for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],u=nrm2(sub2(b,a)),v=nrm2(sub2(c,b)),n1=outN(u),n2=outN(v),d1=D((i+n-1)%n),d2=D(i),k=cr2(u,v);
    if(Math.abs(k)<0.05){const m=nrm2(add2(n1,n2));out.push(add2(b,mul2(m,(d1+d2)/2)));continue}
    // пересечение сдвинутых прямых; на острых углах — ограничение выноса
    const p1=add2(b,mul2(n1,d1)),p2=add2(b,mul2(n2,d2)),t=cr2(sub2(p2,p1),v)/k;let q=add2(p1,mul2(u,t));const e=sub2(q,b),l=len2(e),mx=3.2*Math.max(Math.abs(d1),Math.abs(d2));if(l>mx)q=add2(b,mul2(e,mx/l));out.push(q)}
  return out}

// триангуляция многоугольника с отверстиями (отсечение «ушей» с сеткой не нужно — контуры небольшие, крупные режем earcut-подобно)
export function triangulate(P,holes){
  let ring=P.map((p)=>p.slice());if(area2(ring)<0)ring.reverse();
  if(holes&&holes.length){const H=holes.map((h)=>{const q=h.map((p)=>p.slice());if(area2(q)>0)q.reverse();return q}).sort((a,b)=>Math.max(...b.map((p)=>p[0]))-Math.max(...a.map((p)=>p[0])));
    for(const h of H){let mi=0;for(let i=1;i<h.length;i++)if(h[i][0]>h[mi][0])mi=i;const M=h[mi];let best=-1,bx=Infinity,pt=null;
      for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if((a[1]>M[1])===(b[1]>M[1])&&a[1]!==M[1])continue;if(a[1]===b[1])continue;const x=a[0]+(M[1]-a[1])/(b[1]-a[1])*(b[0]-a[0]);if(x>=M[0]-1e-9&&x<bx&&Math.min(a[1],b[1])<=M[1]&&Math.max(a[1],b[1])>=M[1]){bx=x;best=a[0]>b[0]?i:(i+1)%ring.length;pt=[x,M[1]]}}
      if(best<0)continue;const V=ring[best];if(len2(sub2(V,pt))>1e-9){const T=[M,pt,V];let ba=Infinity;for(let i=0;i<ring.length;i++){if(i===best)continue;const r=ring[i];if(r[0]<M[0])continue;if(inTri(r,T[0],T[1],T[2])){const an=Math.abs(Math.atan2(r[1]-M[1],r[0]-M[0]));if(an<ba){ba=an;best=i}}}}
      const hh=h.slice(mi).concat(h.slice(0,mi));ring=ring.slice(0,best+1).concat(hh,[M.slice(),ring[best].slice()],ring.slice(best+1))}}
  return {pts:ring,idx:ear(ring)}}
function inTri(p,a,b,c){const d1=cr2(sub2(b,a),sub2(p,a)),d2=cr2(sub2(c,b),sub2(p,b)),d3=cr2(sub2(a,c),sub2(p,c));const e=1e-10;return (d1>=-e&&d2>=-e&&d3>=-e)||(d1<=e&&d2<=e&&d3<=e)}
function ear(P){const n=P.length,idx=[],nx=new Int32Array(n),pv=new Int32Array(n);for(let i=0;i<n;i++){nx[i]=(i+1)%n;pv[i]=(i+n-1)%n}
  // сетка вогнутых вершин: ухо проверяется только по ним
  const refl=new Uint8Array(n),conv=(i)=>cr2(sub2(P[i],P[pv[i]]),sub2(P[nx[i]],P[i]));let left=n,i=0,fail=0;for(let k=0;k<n;k++)refl[k]=conv(k)<=1e-12?1:0;
  const bb=bbox2(P),gs=Math.max(1,Math.min(64,Math.ceil(Math.sqrt(n)))),cw=(bb[2]-bb[0])/gs||1,ch=(bb[3]-bb[1])/gs||1,cells=Array.from({length:gs*gs},()=>[]),gc=(x,o,w)=>clamp(Math.floor((x-o)/w),0,gs-1);
  for(let k=0;k<n;k++)if(refl[k])cells[gc(P[k][1],bb[1],ch)*gs+gc(P[k][0],bb[0],cw)].push(k);
  while(left>3){const a=pv[i],c=nx[i],A=P[a],B=P[i],C=P[c],k=cr2(sub2(B,A),sub2(C,B));let ok=k>1e-12;
    if(ok){const x0=Math.min(A[0],B[0],C[0]),x1=Math.max(A[0],B[0],C[0]),y0=Math.min(A[1],B[1],C[1]),y1=Math.max(A[1],B[1],C[1]);
      o:for(let gy=gc(y0,bb[1],ch);gy<=gc(y1,bb[1],ch);gy++)for(let gx=gc(x0,bb[0],cw);gx<=gc(x1,bb[0],cw);gx++)for(const r of cells[gy*gs+gx]){if(!refl[r]||r===a||r===c||r===i)continue;const q=P[r];if((q[0]===A[0]&&q[1]===A[1])||(q[0]===B[0]&&q[1]===B[1])||(q[0]===C[0]&&q[1]===C[1]))continue;if(inTri(q,A,B,C)){ok=false;break o}}}
    if(ok||fail>left*2){if(k>1e-12)idx.push(a,i,c);nx[a]=c;pv[c]=a;refl[i]=0;if(refl[a]&&conv(a)>1e-12)refl[a]=0;if(refl[c]&&conv(c)>1e-12)refl[c]=0;left--;fail=0;i=c}else{fail++;i=c}}
  idx.push(pv[i],i,nx[i]);return idx}

/*
 * Кромка улиц. Поле F(p)=min(расстояние до оси − полуширина) считается точно
 * по отрезкам, контур F=0 строится двойственным методом (вершина в клетке —
 * решение по точкам пересечения и нормалям), поэтому углы кварталов острые и
 * точные при любой сети дорог. Контуры обходят квартал (F>0) положительно.
 */
export class RoadField{
  constructor(segs,cell){this.S=segs;this.c=cell||24;this.h=new Map();segs.forEach((s,i)=>{const m=s.w+this.c,x0=Math.floor((Math.min(s.a[0],s.b[0])-m)/this.c),x1=Math.floor((Math.max(s.a[0],s.b[0])+m)/this.c),y0=Math.floor((Math.min(s.a[1],s.b[1])-m)/this.c),y1=Math.floor((Math.max(s.a[1],s.b[1])+m)/this.c);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const cx=(x+0.5)*this.c,cy=(y+0.5)*this.c;if(segDist([cx,cy],s.a,s.b)>m+this.c*0.75)continue;const k=x*65536+y;let l=this.h.get(k);if(!l)this.h.set(k,l=[]);l.push(i)}})}
  // значение (до ~cell м от кромки; дальше — cell) и номер ближайшего звена
  at(x,y){const l=this.h.get(Math.floor(x/this.c)*65536+Math.floor(y/this.c));let m=this.c,b=-1;if(l)for(let k=0;k<l.length;k++){const s=this.S[l[k]],dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-s.a[0])*dx+(y-s.a[1])*dy)/L)):0,d=Math.hypot(x-s.a[0]-dx*t,y-s.a[1]-dy*t)-s.w;if(d<m){m=d;b=l[k]}}this.i=b;return m}
  grad(x,y){const m=this.at(x,y);if(this.i<0)return [0,1];const s=this.S[this.i],d=sub2(s.b,s.a),L=dot2(d,d),t=L?clamp(dot2(sub2([x,y],s.a),d)/L,0,1):0;return nrm2(sub2([x,y],add2(s.a,mul2(d,t))))}
  contours(step,b){const S=this.S;if(!S.length)return [];if(!b){b=[Infinity,Infinity,-Infinity,-Infinity];for(const s of S){b[0]=Math.min(b[0],s.a[0]-s.w,s.b[0]-s.w);b[1]=Math.min(b[1],s.a[1]-s.w,s.b[1]-s.w);b[2]=Math.max(b[2],s.a[0]+s.w,s.b[0]+s.w);b[3]=Math.max(b[3],s.a[1]+s.w,s.b[1]+s.w)}b=[b[0]-3*step+0.137*step,b[1]-3*step+0.271*step,b[2]+3*step,b[3]+3*step]}
    const nx=Math.ceil((b[2]-b[0])/step)+1,ny=Math.ceil((b[3]-b[1])/step)+1,F=new Float32Array(nx*ny);
    // поле — расстояние, быстрее 1 м на метр не меняется: крупные клетки вдали от кромки заполняются одним знаком
    const Q=6,qx=Math.ceil(nx/Q),qy=Math.ceil(ny/Q),mixed=new Uint8Array(qx*qy),rr=Q*step*0.7072;for(let J=0;J<qy;J++)for(let I=0;I<qx;I++){const i1=Math.min(nx,I*Q+Q),j1=Math.min(ny,J*Q+Q),v=this.at(b[0]+(I*Q+(Q-1)/2)*step,b[1]+(J*Q+(Q-1)/2)*step);if(Math.abs(v)>rr){const c=v>0?1:-1;for(let j=J*Q;j<j1;j++)F.fill(c,j*nx+I*Q,j*nx+i1)}else{mixed[J*qx+I]=1;for(let j=J*Q;j<j1;j++)for(let i=I*Q;i<i1;i++)F[j*nx+i]=this.at(b[0]+i*step,b[1]+j*step)}}
    // клетка крупной сетки нужна, если смешана она или соседи справа/снизу
    const need=(I,J)=>mixed[J*qx+I]||(I+1<qx&&mixed[J*qx+I+1])||(J+1<qy&&mixed[(J+1)*qx+I])||(I+1<qx&&J+1<qy&&mixed[(J+1)*qx+I+1]),each=(fn)=>{for(let J=0;J<qy;J++)for(let I=0;I<qx;I++)if(need(I,J))for(let j=J*Q;j<Math.min(ny,J*Q+Q);j++)for(let i=I*Q;i<Math.min(nx,I*Q+Q);i++)fn(i,j)};
    // точка пересечения на ребре сетки (уточнение делением) и нормаль
    const edge=(x0,y0,f0,x1,y1,f1)=>{let a=0,c=1,fa=f0;for(let k=0;k<12;k++){const t=a+(c-a)*(k<6?clamp(fa/(fa-this.at(x0+(x1-x0)*c,y0+(y1-y0)*c)),0.05,0.95):0.5),v=this.at(x0+(x1-x0)*t,y0+(y1-y0)*t);if((v>0)===(f0>0)){a=t;fa=v}else c=t;if(Math.abs(v)<1e-4){a=c=t;break}}const t=(a+c)/2,p=[x0+(x1-x0)*t,y0+(y1-y0)*t];return {p,n:this.grad(p[0],p[1])}};
    const HE=new Map(),VE=new Map();each((i,j)=>{const f=F[j*nx+i];if(i+1<nx&&(f>0)!==(F[j*nx+i+1]>0))HE.set(j*nx+i,edge(b[0]+i*step,b[1]+j*step,f,b[0]+(i+1)*step,b[1]+j*step,F[j*nx+i+1]));if(j+1<ny&&(f>0)!==(F[(j+1)*nx+i]>0))VE.set(j*nx+i,edge(b[0]+i*step,b[1]+j*step,f,b[0]+i*step,b[1]+(j+1)*step,F[(j+1)*nx+i]))});
    // звенья контура в клетке: пары рёбер; вершина — пересечение касательных
    const link=new Map(),key=(k,v)=>k*2+v;// ребро → следующий шаг {to, pt}
    each((i,j)=>{if(i+1>=nx||j+1>=ny)return;const k=j*nx+i,A=F[k]>0,B=F[k+1]>0,C=F[k+nx+1]>0,D=F[k+nx]>0;if(A===B&&B===C&&C===D)return;
      const eT=key(k,0),eB=key(k+nx,0),eL=key(k,1),eR=key(k+1,1),has=[];// стороны: верх, право, низ, лево — вход туда, где «квартал» справа по ходу
      const go=(from,to)=>{const g=(e)=>e%2?VE.get((e-1)/2):HE.get(e/2),u=g(from),v=g(to);let pt=null;const cc=cr2(u.n,v.n);if(Math.abs(cc)>0.17){const du=dot2(u.n,u.p),dv=dot2(v.n,v.p);pt=[(du*v.n[1]-dv*u.n[1])/cc,(u.n[0]*dv-v.n[0]*du)/cc];const mx=b[0]+(i+0.5)*step,my=b[1]+(j+0.5)*step;if(Math.abs(pt[0]-mx)>step*0.75||Math.abs(pt[1]-my)>step*0.75)pt=null}link.set(from,{to,pt,p:u.p})};
      // обход: квартал (F>0) слева в осях x вправо, y вниз с положительной площадью
      const s=(A?1:0)|(B?2:0)|(C?4:0)|(D?8:0);
      switch(s){case 1:go(eL,eT);break;case 2:go(eT,eR);break;case 3:go(eL,eR);break;case 4:go(eR,eB);break;case 6:go(eT,eB);break;case 7:go(eL,eB);break;case 8:go(eB,eL);break;case 9:go(eB,eT);break;case 11:go(eB,eR);break;case 12:go(eR,eL);break;case 13:go(eR,eT);break;case 14:go(eT,eL);break;case 5:go(eL,eT);go(eR,eB);break;case 10:go(eT,eR);go(eB,eL);break}});
    const out=[];for(const st of [...link.keys()]){if(!link.has(st))continue;const P=[];let k=st,g=0;while(link.has(k)&&g++<2e6){const e=link.get(k);link.delete(k);P.push(e.p);if(e.pt)P.push(e.pt);k=e.to}if(P.length>5)out.push(rdp(P,0.02))}
    // обход квартала — положительный, у внешней границы сети — отрицательный
    return out.filter((P)=>P.length>=3&&Math.abs(area2(P))>4).map((P)=>unloop(P.reverse())).filter((P)=>P.length>=3)}
}
// упрощение замкнутой ломаной
export function rdp(P,eps){const n=P.length;if(n<5)return P;let a=0,b=0,md=-1;for(let i=1;i<n;i++){const d=len2(sub2(P[i],P[0]));if(d>md){md=d;b=i}}const run=(i,j,out)=>{const st=[[i,j]];const keep=new Set([i,j]);while(st.length){const[u,v]=st.pop();let m=0,k=-1;for(let q=u+1;q<v;q++){const d=segDist(P[q%n],P[u%n],P[v%n]);if(d>m){m=d;k=q}}if(m>eps){keep.add(k);st.push([u,k],[k,v])}}[...keep].sort((x,y)=>x-y).slice(0,-1).forEach((q)=>out.push(P[q%n]))};const o=[];run(a,b,o);run(b,n,o);return o}

/*
 * Крыша по контуру: взвешенный прямолинейный скелет. Волна идёт от рёбер
 * внутрь; у ребра со скоростью 0 (стена вплотную к соседу) вырастает щипец.
 * P — положительный контур, w[i] — скорость ребра i, tmax — предел (мансарда).
 * Возвращает {faces:[{e,poly:[[x,y,t]…]}], tops:[[[x,y,t]…]], ridges:[[p,q]], t} или null.
 */
export function roof(P,w,tmax){const n=P.length;if(n<3)return null;tmax=tmax||1e9;
  const E=P.map((a,i)=>{const b=P[(i+1)%n],d=nrm2(sub2(b,a)),m=[-d[1],d[0]];return {a,b,d,m,c:dot2(m,a),w:w[i]}});// m — внутрь; прямая dot(m,p)=c+w·t
  const vert=(i,j,t)=>{const A=E[i],B=E[j],k=cr2(A.m,B.m);if(Math.abs(k)<1e-7)return null;const ca=A.c+A.w*t,cb=B.c+B.w*t;return [(ca*B.m[1]-cb*A.m[1])/k,(A.m[0]*cb-B.m[0]*ca)/k]};
  // время, когда прямые трёх рёбер сходятся в точке
  const meet=(i,j,k)=>{const A=E[i],B=E[j],C=E[k],D=cr2(A.m,B.m);if(Math.abs(D)<1e-7){const s=dot2(A.m,B.m);if(s>0)return null;const den=A.w+B.w;if(den<1e-9)return null;return (-(A.c+B.c))/den}
    const p0=[(A.c*B.m[1]-B.c*A.m[1])/D,(A.m[0]*B.c-B.m[0]*A.c)/D],v=[(A.w*B.m[1]-B.w*A.m[1])/D,(A.m[0]*B.w-B.m[0]*A.w)/D],den=dot2(C.m,v)-C.w;if(Math.abs(den)<1e-9)return null;return (C.c-dot2(C.m,p0))/den};
  const arcs=E.map(()=>[]),tops=[],ridges=[],arc=(i,j,p,q)=>{if(Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<1e-4)return;arcs[i].push([p,q]);if(j!==i&&j>=0)arcs[j].push([p,q]);if(j>=0)ridges.push([p,q,i,j])};
  // петля: список {e — ребро, s — точка рождения вершины между этим ребром и следующим}
  let loops=[E.map((_,i)=>({e:i,s:[P[(i+1)%n][0],P[(i+1)%n][1],0]}))],T=0,guard=0;
  while(loops.length&&guard++<n*8+20){const L=loops.pop(),m=L.length,t0=L.t||0;
    const pos=(t)=>L.map((v,i)=>{const p=vert(v.e,L[(i+1)%m].e,t);return p?[p[0],p[1],t]:null});
    // ближайшее событие
    let bt=tmax,ev=null;
    for(let i=0;i<m;i++){const a=L[(i+m-1)%m].e,b=L[i].e,c=L[(i+1)%m].e;if(m<3)break;const t=meet(a,c,b);if(t==null||t<t0-1e-6)continue;
      // ребро b сжимается: длина в t0 положительна и падает
      const l=(tt)=>{const p=vert(a,b,tt),q=vert(b,c,tt);return p&&q?dot2(sub2(q,p),E[b].d):null},l0=l(t0),l1=l(t0+0.01);if(l0==null||l1==null){}else if(l1>=l0-1e-9&&l0>1e-6)continue;
      if(t<bt-1e-9){bt=Math.max(t,t0);ev={k:0,i}}}
    for(let i=0;i<m;i++){const a=L[i].e,b=L[(i+1)%m].e;if(cr2(E[a].d,E[b].d)>-1e-6)continue;// вогнутая вершина
      for(let j=0;j<m;j++){const c=L[j].e;if(c===a||c===b)continue;const t=meet(a,b,c);if(t==null||t<t0+1e-7||t>=bt-1e-9)continue;const p=vert(a,b,t);if(!p)continue;const q0=vert(L[(j+m-1)%m].e,c,t),q1=vert(c,L[(j+1)%m].e,t);if(!q0||!q1)continue;const s=dot2(sub2(p,q0),E[c].d),l=dot2(sub2(q1,q0),E[c].d);if(s<-1e-5||s>l+1e-5)continue;bt=t;ev={k:1,i,j,p:[p[0],p[1],t]}}}
    T=Math.max(T,bt<1e8?bt:0);
    if(!ev&&bt>=1e8)return null;
    const Q=pos(bt);
    if(!ev){// предел по высоте: остаётся площадка
      if(Q.some((q)=>!q))return null;for(let i=0;i<m;i++){arc(L[i].e,L[(i+1)%m].e,L[i].s,Q[i])}for(let i=0;i<m;i++)arcs[L[i].e].push([Q[(i+m-1)%m],Q[i]]);tops.push(Q);continue}
    // площадь петли в момент события: вырожденная — конёк
    const known=Q.map((q,i)=>q),R=known.filter((q)=>q);let ar=0;for(let i=0;i<R.length;i++){const a=R[i],b=R[(i+1)%R.length];ar+=a[0]*b[1]-b[0]*a[1]}
    if(m<=3||Math.abs(ar/2)<1e-3||known.some((q)=>!q)){// закрываем петлю: дуги до своих точек, коньки — вдоль рёбер
      const G=known.map((q,i)=>q||(()=>{// параллельные соседи: точка — там, где сошлась соседняя вершина
        for(let k=1;k<m;k++){const z=known[(i+k)%m]||known[(i+m-k)%m];if(z)return z}return null})());if(G.some((g)=>!g))return null;
      for(let i=0;i<m;i++)arc(L[i].e,L[(i+1)%m].e,L[i].s,G[i]);
      const done=new Set();for(let i=0;i<m;i++){const p=G[(i+m-1)%m],q=G[i];if(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-4)continue;arcs[L[i].e].push([p,q]);const kk=[p,q].map((z)=>z.map((v)=>Math.round(v*100)).join()).sort().join('|');if(!done.has(kk)){done.add(kk);ridges.push([p,q,L[i].e,-1])}}
      continue}
    if(ev.k===0){const i=ev.i,ip=(i+m-1)%m,p=Q[ip],q=Q[i];if(!p||!q)return null;const c=[(p[0]+q[0])/2,(p[1]+q[1])/2,bt];arc(L[ip].e,L[i].e,L[ip].s,c);arc(L[i].e,L[(i+1)%m].e,L[i].s,c);const N=L.map((v)=>({e:v.e,s:v.s}));N[ip].s=c;N.splice(i,1);N.t=bt;loops.push(N)}
    else{const {i,j,p}=ev;arc(L[i].e,L[(i+1)%m].e,L[i].s,p);const A=[],B=[];// A: b … c, B: c … a
      for(let k=(i+1)%m;;k=(k+1)%m){A.push({e:L[k].e,s:L[k].s});if(k===j)break}A[A.length-1]={e:L[j].e,s:p};
      for(let k=j;;k=(k+1)%m){B.push({e:L[k].e,s:L[k].s});if(k===i)break}B[B.length-1]={e:L[i].e,s:p};A.t=B.t=bt;if(A.length>=2)loops.push(A);if(B.length>=2)loops.push(B)}
  }
  if(loops.length)return null;
  // грани: цепочка дуг от конца ребра к началу
  const faces=[];let sum=0;for(let i=0;i<n;i++){const A=[E[i].a[0],E[i].a[1],0],B=[E[i].b[0],E[i].b[1],0],S=arcs[i].map((s)=>s.slice()),poly=[A,B];let cur=B,ok=false;
    for(let g=0;g<S.length+1;g++){if(Math.hypot(cur[0]-A[0],cur[1]-A[1],cur[2]-A[2])<2e-3&&g>0){ok=true;break}let bi=-1,bd=4e-2,fl=false;for(let k=0;k<S.length;k++){if(!S[k])continue;const d0=Math.hypot(S[k][0][0]-cur[0],S[k][0][1]-cur[1],S[k][0][2]-cur[2]),d1=Math.hypot(S[k][1][0]-cur[0],S[k][1][1]-cur[1],S[k][1][2]-cur[2]);if(d0<bd){bd=d0;bi=k;fl=false}if(d1<bd){bd=d1;bi=k;fl=true}}if(bi<0)break;cur=fl?S[bi][0]:S[bi][1];S[bi]=null;poly.push(cur)}
    const e=poly[poly.length-1];if(Math.hypot(e[0]-A[0],e[1]-A[1],e[2]-A[2])<5e-2){poly.pop();ok=true}if(!ok)return null;
    let a=0;for(let k=0;k<poly.length;k++){const p=poly[k],q=poly[(k+1)%poly.length];a+=p[0]*q[1]-q[0]*p[1]}if(a/2<-0.05)return null;sum+=a/2;faces.push({e:i,poly})}
  for(const t of tops)sum+=area2(t);
  const ar=Math.abs(area2(P));if(Math.abs(sum-ar)>0.01*ar+0.2)return null;
  return {faces,tops,ridges,t:T}}
