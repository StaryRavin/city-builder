/*
 * Раскладка города. Из дорог и участков редактора (и, если есть, окружения)
 * получаются: мостовая, кварталы с тротуаром и бордюром по точной кромке
 * улицы, разметка и переходы, дворы, дома, деревья, фонари, стоянки, столики
 * кафе, дорожки для пешеходов и полосы для машин.
 */
import {add2,sub2,mul2,dot2,cr2,len2,nrm2,mix2,clamp,lerp,rng,rgb,mix3,mul3,hash2} from './core.mjs';
import {area2,centroid,offset,outN,clean,simple,triangulate,RoadField,pip,polyDist,bbox2,segDist,perim} from './geom.mjs';
import {M} from './materials.mjs';import {Out,LOD,quad,tris,inst} from './out.mjs';
import {Neigh,buildHouse,FLOWER} from './houses.mjs';import {CAR_W,CAR_LEN} from './cars.mjs';
export const KERB=0.14;
// особые материалы земли (см. surfaces.mjs)
export const G={yard:220,road:221,paint:222,zone:223,water:224,park:225,field:226,land:227};
const V=(p,y)=>[p[0],y,p[1]];

export class Grid2{// сетка многоугольников: «внутри ли точка», расстояние до ближайшего
  constructor(c){this.c=c||16;this.h=new Map()}
  add(P,id){const b=bbox2(P),c=this.c;for(let x=Math.floor(b[0]/c);x<=Math.floor(b[2]/c);x++)for(let y=Math.floor(b[1]/c);y<=Math.floor(b[3]/c);y++){const k=x*65536+y;let l=this.h.get(k);if(!l)this.h.set(k,l=[]);l.push(P)}}
  free(p,r){const c=this.c;for(let x=Math.floor((p[0]-r)/c);x<=Math.floor((p[0]+r)/c);x++)for(let y=Math.floor((p[1]-r)/c);y<=Math.floor((p[1]+r)/c);y++){const l=this.h.get(x*65536+y);if(l)for(const P of l)if(pip(p,P)||polyDist(p,P)<r)return false}return true}}

// препятствия на улице: прямоугольники машин, столиков, скамеек, столбы и стволы — чтобы не ходить сквозь них
const OB={lamp:[.12,.12],sign:[.05,.05],signpark:[.05,.05],signal:[.1,.1],bin:[.22,.2],bollard:[.08,.08],table:[.38,.38],bench:[.85,.3],planter:[.7,.3],potsq:[.24,.24],potrd:[.26,.26],container:[.75,.5],bike:[.8,.15],tree0:[.16,.16],tree1:[.22,.22],tree2:[.13,.13],tree3:[.2,.2],tree4:[.13,.13]};
for(const k in CAR_LEN)OB['car_'+k]=[CAR_LEN[k]/2,CAR_W[k]/2];
class Obs{constructor(){this.h=new Map()}
  add(x,z,yaw,hx,hz){const o=[x,z,Math.cos(yaw),Math.sin(yaw),hx,hz],r=Math.hypot(hx,hz);for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)for(let j=Math.floor((z-r)/4);j<=Math.floor((z+r)/4);j++){const k=i*65536+j,l=this.h.get(k);if(l)l.push(o);else this.h.set(k,[o])}}
  free(x,z,r){for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)for(let j=Math.floor((z-r)/4);j<=Math.floor((z+r)/4);j++){const l=this.h.get(i*65536+j);if(l)for(const o of l){const dx=x-o[0],dz=z-o[1],u=Math.max(Math.abs(dx*o[2]-dz*o[3])-o[4],0),v=Math.max(Math.abs(dx*o[3]+dz*o[2])-o[5],0);if(u*u+v*v<r*r)return false}}return true}}
export function* buildTown(desc,opt){
  opt=opt||{};const k=4/(desc.cell||16),S=(p)=>[p[0]*k,p[1]*k],W=(desc.roadHalfWidth||32)*k,SW=clamp(W*0.375,1,3.2),out=new Out(),T={out,names:[],paths:[],stand:[],stats:{}};
  // улицы: сначала из редактора, затем из окружения
  const segs=[],nameId=new Map(),nid=(n)=>{if(!n)return null;if(!nameId.has(n)){nameId.set(n,T.names.length);T.names.push(n)}return nameId.get(n)};
  for(const s of desc.segments||[]){const a=S(s.a),b=S(s.b);if(len2(sub2(a,b))>0.3)segs.push({a,b,w:W,cw:W-SW,main:true,name:nid(s.name)})}
  const nMain=segs.length,ctx=desc.ctx;const bridges=[];if(ctx)for(const s of ctx.s){if(s.bridge)bridges.push(s);else segs.push({a:s.a,b:s.b,w:s.w,cw:s.cw,main:false,kind:s.k,name:null})}
  const bb=[Infinity,Infinity,-Infinity,-Infinity];const grow=(p)=>{bb[0]=Math.min(bb[0],p[0]);bb[1]=Math.min(bb[1],p[1]);bb[2]=Math.max(bb[2],p[0]);bb[3]=Math.max(bb[3],p[1])};
  for(let i=0;i<nMain;i++){grow(segs[i].a);grow(segs[i].b)}
  // дома
  const B=[],push=(P,o)=>{P=clean(P);if(P.length<3||Math.abs(area2(P))<4)return;if(!simple(P))return;B.push(Object.assign({P,c:centroid(P),i:B.length},o))};
  (desc.buildings||[]).forEach((b,i)=>{const o={floors:Math.max(1,b.floors||1),style:b.style,type:b.type||'res',main:true,fh:4,seed:b.seed!=null?b.seed:i*7+3,bad:b.bad};if(b.outline&&b.outline.length>=3)push(b.outline.map(S),o);else(b.parts||[]).forEach((q)=>push(q.map(S),Object.assign({},o)))});
  for(const b of B)for(const p of b.P)grow(p);
  if(!isFinite(bb[0])){bb[0]=bb[1]=-60;bb[2]=bb[3]=60}T.bounds=bb.slice();
  if(ctx)for(const b of ctx.b){const c=b.P[0];if(!c)continue;const d=Math.max(bb[0]-c[0],c[0]-bb[2],bb[1]-c[1],c[1]-bb[3]);if(opt.ctxR&&d>opt.ctxR)continue;push(b.P,{floors:b.f,type:'res',main:false,near:d<(opt.nearR==null?140:opt.nearR),fh:3.35,seed:B.length*5+11,style:null})}
  // даль за краем карты: спальные районы и рощи — чтобы город не обрывался полем (выдуманы, не из OSM)
  T.woods=[];if(ctx&&opt.far!==0){const r=rng(4242),m=[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2],wet=(p)=>ctx.w.some((Q)=>pip(p,Q.o)&&!(Q.h||[]).some((h)=>pip(p,h)));
    for(let g=0;g<64;g++){const a=g/64*6.2832+r.range(-.05,.05),R=2250+3300*Math.pow(r(),1.4),c=[m[0]+Math.cos(a)*R,m[1]+Math.sin(a)*R];if(r()<0.30){T.woods.push([c,r.range(120,330)]);continue}
      const yaw=r()*3.1416,cs=Math.cos(yaw),sn=Math.sin(yaw),fl=r.pick([4,5,6,8,8,10,12,16]),st=r.range(48,72),n=r.int(8,22);for(let k=0;k<n;k++){if(r()<0.12)continue;const x=(k%5-2)*st+r.range(-9,9),z=(Math.floor(k/5)-1.5)*st*0.85+r.range(-7,7),p=[c[0]+x*cs-z*sn,c[1]+x*sn+z*cs];if(wet(p))continue;const w=r.range(9,24),d=r.range(6,8.5),q=r()<0.7?[w,d]:[d,w],P=[[-q[0],-q[1]],[q[0],-q[1]],[q[0],q[1]],[-q[0],q[1]]].map(([u,v])=>[p[0]+u*cs-v*sn,p[1]+u*sn+v*cs]);push(P,{floors:Math.max(2,Math.round(fl*r.range(0.6,1.25))),type:'res',main:false,near:false,far:true,fh:3.1,seed:B.length*5+11,style:null})}}}
  for(const b of B)b.h=b.floors*b.fh;
  const occ=new Grid2(16);for(const b of B)occ.add(b.P);T.houses=B;T.occ=occ;
  yield ['Улицы',0.04];
  // ---------- кромки улиц ----------
  const field=new RoadField(segs,24),step=ctx?2.6:Math.min(2.2,W*0.4),cont=field.contours(step),blocks=[],outer=[];for(const P of cont)(area2(P)>0?blocks:outer).push(P);T.field=field;
  yield ['Кварталы',0.12];
  const far=opt.far||16000,mid=[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2],R0=[[mid[0]-far,mid[1]-far],[mid[0]+far,mid[1]-far],[mid[0]+far,mid[1]+far],[mid[0]-far,mid[1]+far]];
  const ground=out.at(mid[0],mid[1],2);T.mid=mid;
  // внешние земли — плоскость с вырезом по городу
  // отдельная сеть улиц внутри квартала — вырез в нём, а не во внешней земле
  const holes=new Map(),outside=[];for(const O of outer){let best=null,ba=Infinity;for(const Q of blocks){const a=area2(Q);if(a<ba&&a>-area2(O)&&pip(O[0],Q)){best=Q;ba=a}}if(best){if(!holes.has(best))holes.set(best,[]);holes.get(best).push(O)}else outside.push(O)}
  const LAND=ctx?G.field:G.land;
  // внешняя земля — сплошной слой чуть ниже города, от края тротуара к ней — пологая кромка
  {const near=ctx?[Math.min(bb[0]-60,-1700),Math.min(bb[1]-60,-2000),Math.max(bb[2]+60,2100),Math.max(bb[3]+60,1600)]:[bb[0]-260,bb[1]-260,bb[2]+260,bb[3]+260],st=ctx?190:90,nx=Math.ceil((near[2]-near[0])/st),nz=Math.ceil((near[3]-near[1])/st),X=(i)=>near[0]+(near[2]-near[0])*i/nx,Z=(i)=>near[1]+(near[3]-near[1])*i/nz,box=(S,x0,z0,x1,z1)=>tris(S,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],[0,1,2,0,2,3],-0.05,LAND,rgb('#6E7A48'),0,0);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)box(out.at((X(i)+X(i+1))/2,(Z(j)+Z(j+1))/2,2).F,X(i),Z(j),X(i+1),Z(j+1));
    const g=out.at(mid[0],mid[1],2).F,x0=mid[0]-far,z0=mid[1]-far,x1=mid[0]+far,z1=mid[1]+far;box(g,x0,z0,x1,near[1]);box(g,x0,near[3],x1,z1);box(g,x0,near[1],near[0],near[3]);box(g,near[2],near[1],x1,near[3])}
  for(const P of outside){const q=offset(P,-1.6);P.forEach((a,i)=>{const j=(i+1)%P.length,b=P[j],m=mix2(a,b,0.5);quad(out.at(m[0],m[1],1).S,V(q[j],-0.06),V(q[i],-0.06),V(a,KERB),V(b,KERB),q[j],q[i],a,b,LAND,rgb('#6E7A48'),0,0,[0,1,0])})}
  // мостовая — полоса на каждый отрезок и круг в каждом узле: перекрытия в одной плоскости и одного цвета не видны
  {const seen=new Map(),disc=(p,w)=>{const k=Math.round(p[0]*4)+':'+Math.round(p[1]*4);if((seen.get(k)||0)>=w-0.05)return;seen.set(k,w);const n=w>5?16:10,q=[],ix=[];for(let i=0;i<n;i++){const a=i/n*6.28319;q.push([p[0]+Math.cos(a)*(w+0.35),p[1]+Math.sin(a)*(w+0.35)])}for(let i=1;i+1<n;i++)ix.push(0,i,i+1);tris(out.at(p[0],p[1],1).S,q,ix,0,M.asphalt,ASPH,0,0)};
    for(const g of segs){const d=nrm2(sub2(g.b,g.a)),n=mul2(outN(d),g.w+0.25),L=len2(sub2(g.b,g.a)),k=Math.max(1,Math.ceil(L/90));for(let i=0;i<k;i++){const a=mix2(g.a,g.b,i/k),b=mix2(g.a,g.b,(i+1)/k),m=mix2(a,b,0.5);tris(out.at(m[0],m[1],1).S,[sub2(a,n),sub2(b,n),add2(b,n),add2(a,n)],[0,1,2,0,2,3],0,M.asphalt,ASPH,0,0)}disc(g.a,g.w);disc(g.b,g.w)}}
  const swAt=(p)=>{field.at(p[0],p[1]);const s=segs[field.i];return s?s.w-s.cw:SW};
  const parks=(ctx&&ctx.p)||[];
  const built2=(P)=>P.built||0;
  blocks.concat(outer).forEach((P,bi)=>{const inner=bi<blocks.length,main=(()=>{for(const p of P){field.at(p[0],p[1]);const s=segs[field.i];if(s&&s.main)return true}return false})();const info=sidewalk(out,P,swAt,main,field,segs);
    if(inner){const c=centroid(P),ch=out.at(c[0],c[1],main?0:1),ar=area2(P),pk=false,hl=holes.get(P),t=triangulate(P,hl),r=rng(bi*31+7),ok=!hl||Math.abs(triArea(t)-ar-hl.reduce((q,h)=>q+area2(h),0))<0.01*ar+2;const built=B.length?blockBuilt(P,B):0;P.built=built;P.park=pk;
      // пустой квартал — трава, застроенный — двор
      tris(ok?ch.S:ch.F,t.pts,t.idx,ok?KERB-0.012:-0.02,pk||built<0.02?G.park:G.yard,pk||built<0.02?rgb('#6C7A44'):mul3(rgb('#8E877B'),r.range(0.85,1.1)),Math.floor(r()*255),Math.floor(255*(built<0.12?0.85:r.range(0.25,0.7))),(p)=>p)}
    // мощение от тротуара до стен домов
    if(inner&&main&&built2(P)>0.08){const q=offset(P,-Math.min(3.2,area2(P)/perim(P)*0.8));if(simple(q)&&area2(q)>0){const n=P.length;for(let i=0;i<n;i++){const j=(i+1)%n,a=P[i],b=P[j],d=nrm2(sub2(b,a)),o=outN(d),uv=(p)=>[dot2(sub2(p,a),d),dot2(sub2(p,a),o)],m=mix2(a,b,0.5);quad(out.at(m[0],m[1]).S,V(q[j],KERB),V(q[i],KERB),V(a,KERB),V(b,KERB),uv(q[j]),uv(q[i]),uv(a),uv(b),M.pavers,mul3(PAVE,0.94),1,0,[0,1,0])}}}
    if(info.path.length>2)T.paths.push({P:info.path,main,len:perim(info.path)})});
  T.blocks=blocks;yield ['Разметка',0.2];
  roads(out,T,segs,nMain,field,desc,W,SW);
  if(desc.zoneCells&&opt.cells!==false)for(const q of desc.zoneCells){const P=q.map(S),c=centroid(P);if(P.length<3)continue;const I=offset(area2(P)<0?P.slice().reverse():P,-0.12);if(!simple(I))continue;const t=triangulate(I);if(occ.free(c,0.05))tris(out.at(c[0],c[1]).D,t.pts,t.idx,KERB+0.012,G.zone,[0.42,0.62,0.22],0,0)}
  for(const a of desc.areas||[]){const P=a.poly.map(S),I=area2(P)<0?P.reverse():P,c=centroid(I),t=triangulate(I);tris(out.at(c[0],c[1]).D,t.pts,t.idx,KERB+0.014,G.zone,rgb(a.color||'#8FB3C9'),1,0)}
  for(const g of desc.gates||[]){const p=S(g.at),d=nrm2(g.dir),n=[-d[1],d[0]],q=add2(p,mul2(d,W*0.6)),yaw=-Math.atan2(n[1],n[0]),C=out.at(q[0],q[1]);for(const s of [-1,1])inst(C,'box',LOD.mid,q[0]+n[0]*s*(W+0.6),3.6,q[1]+n[1]*s*(W+0.6),yaw,0.5,7.2,0.5,0,[0.78,0.78,0.76],M.concrete);inst(C,'box',LOD.mid,q[0],6.6,q[1],yaw,2*W+1.7,1.3,0.3,0,rgb(g.ok===false?'#B8402E':'#2F6DA3'),205)}
  // ---------- дома ----------
  const neigh=new Neigh(B),env={neigh,field,SW};let done=0;
  for(const b of B){if(b.main){field.at(b.c[0],b.c[1]);const s=segs[nearSeg(segs,field,b.c)];b.street=s?s.name:null}
    b.lv=b.main||b.near?0:1;buildHouse(out,b,env);if(++done%60===0)yield ['Дома',0.24+0.5*done/B.length]}
  yield ['Деревья и фонари',0.76];
  if(ctx)surround(out,ctx,ground,bridges,segs,field);
  props(out,T,segs,nMain,field,occ,blocks,B,SW,ctx,opt,W);
  T.obs=new Obs();for(const m of out.g)for(const c of m.values())for(const k in c.I){const I=c.I[k],b=OB[I.mesh];if(!b)continue;const F=I.F.a;for(let i=0;i<I.n;i++){const o=i*8;T.obs.add(F[o],F[o+2],F[o+3],b[0]*F[o+4],b[1]*F[o+6])}}
  for(const q of T.stand)T.obs.add(q[0],q[1],0,.16,.16);
  yield ['Готово',0.9];return T}
const ASPH=rgb('#66676A');
// вода, парки, мосты, крепостные стены и трамвайные пути из окружения
function surround(out,ctx,ground,bridges,segs,field){for(const P of ctx.w){const t=triangulate(P.o,P.h);tris(ground.S,t.pts,t.idx,KERB+0.22,G.water,[0.05,0.07,0.06],0,0)}
  for(const P of ctx.p){const c=centroid(P),t=triangulate(P);tris(out.at(c[0],c[1],2).D,t.pts,t.idx,KERB+0.006,G.park,rgb('#6C7A44'),0,0)}
  const strip=(S,a,b,o,h0,h1,mat,col,uv0)=>{const L=len2(sub2(b,a));quad(S,V(b,h0),V(a,h0),V(a,h1),V(b,h1),[uv0+L,h0],[uv0,h0],[uv0,h1],[uv0+L,h1],mat,col,0,0,[o[0],0,o[1]])};
  for(const s of bridges){const d=nrm2(sub2(s.b,s.a)),n=outN(d),w=s.w,h=1.3,at=(p,t)=>add2(p,mul2(n,t)),S=out.at(s.a[0],s.a[1],1).S,L=len2(sub2(s.b,s.a));quad(S,V(at(s.b,-w),h),V(at(s.a,-w),h),V(at(s.a,w),h),V(at(s.b,w),h),[L,0],[0,0],[0,2*w],[L,2*w],M.asphalt,ASPH,0,0,[0,1,0]);for(const g of [-1,1]){const a=at(s.a,g*w),b=at(s.b,g*w),o=mul2(n,g);strip(S,a,b,o,-0.2,h+0.95,M.concrete,rgb('#A8A49B'),0);strip(S,at(s.a,g*(w-0.3)),at(s.b,g*(w-0.3)),mul2(o,-1),h,h+0.95,M.concrete,rgb('#A8A49B'),0);quad(S,V(b,h+0.95),V(a,h+0.95),V(at(s.a,g*(w-0.3)),h+0.95),V(at(s.b,g*(w-0.3)),h+0.95),[L,0],[0,0],[0,.3],[L,.3],M.concrete,rgb('#B4B0A7'),0,0,[0,1,0])}}
  const WL=rgb('#A08A72');for(const P of ctx.f){let u=0;for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1],L=len2(sub2(b,a));if(L<0.4)continue;const d=nrm2(sub2(b,a)),n=outN(d),S=out.at(a[0],a[1],1).S,h=6.2,w=0.9,a1=add2(a,mul2(d,-w*0.6)),b1=add2(b,mul2(d,w*0.6)),at=(p,t)=>add2(p,mul2(n,t));for(const g of [-1,1])strip(S,at(a1,g*w),at(b1,g*w),mul2(n,g),0,h,M.brick,WL,u);strip(S,at(a1,-w),at(a1,w),mul2(d,-1),0,h,M.brick,WL,0);strip(S,at(b1,-w),at(b1,w),d,0,h,M.brick,WL,0);quad(S,V(at(b1,-w),h),V(at(a1,-w),h),V(at(a1,w),h),V(at(b1,w),h),[L,0],[0,0],[0,2*w],[L,2*w],M.ashlar,rgb('#B3A792'),0,0,[0,1,0]);u+=L}}
  for(const P of ctx.r)for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1],L=len2(sub2(b,a));if(L<0.3)continue;const n=outN(nrm2(sub2(b,a))),D=out.at(a[0],a[1],1).D;for(const g of [-0.5,0.5]){const q=(p,t)=>V(add2(p,mul2(n,t)),0.013);quad(D,q(b,g-0.045),q(a,g-0.045),q(a,g+0.045),q(b,g+0.045),[L,0],[0,0],[0,.09],[L,.09],205,[0.16,0.155,0.15],0,0,[0,1,0])}}}
const triArea=(t)=>{let s=0;for(let i=0;i<t.idx.length;i+=3){const a=t.pts[t.idx[i]],b=t.pts[t.idx[i+1]],c=t.pts[t.idx[i+2]];s+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2}return s};
function nearSeg(segs,field,c){let r=6;for(;r<40;r+=6)for(let a=0;a<8;a++){const p=[c[0]+Math.cos(a*0.785)*r,c[1]+Math.sin(a*0.785)*r];if(field.at(p[0],p[1])<0.3&&field.i>=0)return field.i}return -1}
function blockBuilt(P,B){const b=bbox2(P);let s=0;for(const h of B){const c=h.c;if(c[0]<b[0]||c[0]>b[2]||c[1]<b[1]||c[1]>b[3]||!pip(c,P))continue;s+=area2(h.P)}return s/Math.max(1,area2(P))}

/*
 * Тротуар: полоса постоянной ширины снаружи от кромки квартала; на выпуклых
 * углах — веер (закругление бордюра), на вогнутых — пересечение полос.
 */
const PAVE=rgb('#A9A398'),GRAN=rgb('#A9A6A1');
function sidewalk(out,P,swAt,main,field,segs){const n=P.length,E=P.map((a,i)=>{const b=P[(i+1)%n],d=nrm2(sub2(b,a)),o=outN(d),m=mix2(a,b,0.5);return {a,b,d,o,L:len2(sub2(b,a)),sw:Math.max(0.02,swAt(add2(m,mul2(o,0.6))))}});
  const kt=0.16,ring=(k)=>{// k — какая доля: 0 — внутренняя кромка бордюра, 1 — внешняя
    return P.map((v,i)=>{const e0=E[(i+n-1)%n],e1=E[i],c=cr2(e0.d,e1.d),r0=Math.max(0.01,e0.sw-(k?0:kt)),r1=Math.max(0.01,e1.sw-(k?0:kt)),q=[];
      if(c>0.02){const a0=Math.atan2(e0.o[1],e0.o[0]);let da=Math.atan2(cr2(e0.o,e1.o),dot2(e0.o,e1.o));const m=Math.max(1,Math.ceil(Math.abs(da)/0.22));for(let j=0;j<=m;j++){const t=j/m,a=a0+da*t,r=lerp(r0,r1,t);q.push([v[0]+Math.cos(a)*r,v[1]+Math.sin(a)*r])}}
      else if(c<-0.02){const p1=add2(v,mul2(e0.o,r0)),p2=add2(v,mul2(e1.o,r1)),kk=cr2(e0.d,e1.d),t=cr2(sub2(p2,p1),e1.d)/kk;let x=add2(p1,mul2(e0.d,t));const l=len2(sub2(x,v)),mx=2.6*Math.max(r0,r1);if(l>mx)x=add2(v,mul2(sub2(x,v),mx/l));q.push(x)}
      else q.push(add2(v,mul2(nrm2(add2(e0.o,e1.o)),(r0+r1)/2)));return q})};
  const I=ring(0),O=ring(1),lv=main?0:1,path=[];
  for(let i=0;i<n;i++){const j=(i+1)%n,e=E[i],mid=mix2(e.a,e.b,0.5),S=out.at(mid[0],mid[1],lv).S,uv=(p)=>[dot2(sub2(p,e.a),e.d),dot2(sub2(p,e.a),e.o)],q0=I[i][I[i].length-1],q1=I[j][0];
    // ось пешеходной дорожки
    const off=Math.min(e.sw*0.58,1.75);path.push([...I[i].map((q)=>add2(P[i],mul2(sub2(q,P[i]),off/Math.max(0.3,len2(sub2(q,P[i]))))))]);
    if(e.sw>0.3)quad(S,V(e.b,KERB),V(e.a,KERB),V(q0,KERB),V(q1,KERB),uv(e.b),uv(e.a),uv(q0),uv(q1),M.pavers,PAVE,1,0,[0,1,0]);
    const o0=O[i][O[i].length-1],o1=O[j][0];kerb(S,q0,q1,o0,o1,e.d,e.o);
    // веер на углу
    if(I[i].length>1)for(let m=0;m+1<I[i].length;m++){const a=I[i][m],b=I[i][m+1],c=O[i][m],d=O[i][m+1];if(e.sw>0.3)quad(S,V(b,KERB),V(P[i],KERB),V(P[i],KERB),V(a,KERB),uv(b),uv(P[i]),uv(P[i]),uv(a),M.pavers,PAVE,1,0,[0,1,0]);const dd=nrm2(sub2(d,c));kerb(S,a,b,c,d,dd,outN(dd))}}
  return {path:path.flat()}}
function kerb(S,a,b,c,d,dir,o){const L=len2(sub2(d,c));if(L<0.01)return;const s0=c[0]*dir[0]+c[1]*dir[1];// верх и лицо бордюра
  quad(S,V(b,KERB+0.004),V(a,KERB+0.004),V(c,KERB+0.004),V(d,KERB+0.004),[s0+L,0],[s0,0],[s0,0.16],[s0+L,0.16],M.concrete,GRAN,2,0,[0,1,0]);
  quad(S,V(d,-0.02),V(c,-0.02),V(c,KERB+0.004),V(d,KERB+0.004),[s0+L,0],[s0,0],[s0,0.16],[s0+L,0.16],M.concrete,GRAN,2,0,[o[0],0,o[1]])}

/* Улицы: полотно с колеями, осевая, переходы, стоп-линии; полосы движения. */
function roads(out,T,segs,nMain,field,desc,W,SW){const key=(p)=>Math.round(p[0]*20)+':'+Math.round(p[1]*20),N=new Map(),node=(p)=>{const k=key(p);let n=N.get(k);if(!n)N.set(k,n={p,e:[],i:N.size});return n};
  segs.forEach((s,i)=>{const d=nrm2(sub2(s.b,s.a));s.d=d;s.L=len2(sub2(s.b,s.a));s.n0=node(s.a);s.n1=node(s.b);s.n0.e.push({i,d,an:Math.atan2(d[1],d[0]),end:0});s.n1.e.push({i,d:mul2(d,-1),an:Math.atan2(-d[1],-d[0]),end:1})});
  // отступ от узла до угла домов: s.t0, s.t1
  for(const n of N.values()){n.e.sort((a,b)=>a.an-b.an);const m=n.e.length;n.e.forEach((e,q)=>{const s=segs[e.i];let t=0,kt=0;if(m>1)for(const st of [1,m-1]){const f=n.e[(q+st)%m],g=segs[f.i];const c=dot2(e.d,f.d),sn=Math.abs(cr2(e.d,f.d));const left=cr2(e.d,f.d)*(st===1?1:-1)>0||m===2;if(sn<0.09){if(c>0)t=Math.max(t,30);continue}if(!left&&m>2)continue;t=Math.max(t,(g.w+s.w*c)/sn);kt=Math.max(kt,(g.cw+s.cw*c)/sn)}e.t=clamp(t,0,s.L);e.kt=clamp(kt,0,s.L);if(e.end)s.t1=e.t;else s.t0=e.t;if(e.end)s.k1=e.kt;else s.k0=e.kt})}
  T.nodes=[...N.values()];T.segs=segs;
  const WH=[0.62,0.61,0.58];
  segs.forEach((s,i)=>{if(s.cw<1.5)return;const L=s.L,a=s.a,d=s.d,r=[-d[1],d[0]],at=(u,t)=>add2(add2(a,mul2(d,u)),mul2(r,t)),deg0=s.n0.e.length,deg1=s.n1.e.length,rr=rng(i*13+5),D=(u)=>out.at(...at(u,0),s.main?0:1).D;
    const j0=Math.min(L*0.5,deg0>1?s.k0+0.3:0),j1=Math.max(L*0.5,L-(deg1>1?s.k1+0.3:0));s.j0=j0;s.j1=j1;
    if(j1-j0>1)quad(D(L/2),V(at(j1,s.cw),0.006),V(at(j0,s.cw),0.006),V(at(j0,-s.cw),0.006),V(at(j1,-s.cw),0.006),[j1,s.cw],[j0,s.cw],[j0,-s.cw],[j1,-s.cw],G.road,ASPH,Math.floor(s.cw*20),Math.floor(rr()*255),[0,1,0]);
    // пешеходные переходы и стоп-линии
    const cross=(u0,dir,deg,t)=>{if(deg<3||L<t+14||s.cw<2.4)return null;const z0=t+0.5;if(z0+3.4>L*0.5)return null;const c0=u0+dir*z0,c1=u0+dir*(z0+3.0),k=Math.floor((s.cw*2-0.6)/1.0),st=-k*0.5+0.25;for(let q=0;q<k;q++){const t0=st+q,t1=t0+0.5;const A=at(Math.min(c0,c1),t0),B=at(Math.max(c0,c1),t0),C=at(Math.max(c0,c1),t1),E=at(Math.min(c0,c1),t1);quad(D(c0),V(C,0.012),V(E,0.012),V(A,0.012),V(B,0.012),[C[0],C[1]],[E[0],E[1]],[A[0],A[1]],[B[0],B[1]],G.paint,WH,0,0,[0,1,0])}
      const sl=u0+dir*(z0+4.1),lane=dir>0?-1:1;const q0=0.12*lane,q1=(s.cw-0.25)*lane,x0=Math.min(sl,sl+dir*0.4),x1=Math.max(sl,sl+dir*0.4),y0=Math.min(q0,q1),y1=Math.max(q0,q1);if(s.main)quad(D(sl),V(at(x1,y1),0.012),V(at(x0,y1),0.012),V(at(x0,y0),0.012),V(at(x1,y0),0.012),at(x1,y1),at(x0,y1),at(x0,y0),at(x1,y0),G.paint,WH,0,0,[0,1,0]);return z0+3.0};
    const c0=cross(0,1,deg0,s.t0),c1=cross(L,-1,deg1,s.t1);s.z0=c0;s.z1=c1;
    // осевая
    const a0=c0!=null?c0+1.6:j0+1,a1=L-(c1!=null?c1+1.6:(L-j1)+1);if(s.cw>=2.8)for(let u=a0;u+1.5<a1;u+=4.5){const x=Math.min(u+2,a1);quad(D(u),V(at(x,0.06),0.012),V(at(u,0.06),0.012),V(at(u,-0.06),0.012),V(at(x,-0.06),0.012),at(x,0.06),at(u,0.06),at(u,-0.06),at(x,-0.06),G.paint,WH,0,0,[0,1,0])}
    // границы парковочных карманов
    s.p0=a0+2.5;s.p1=a1-2.5;s.park=s.cw>=4.2&&s.p1-s.p0>7;
    if(s.park&&s.main)for(const sd of [-1,1]){s['pk'+(sd>0?1:0)]=[];const t=sd*(s.cw-2.05),n=Math.floor((s.p1-s.p0)/5.7);const st=s.p0+((s.p1-s.p0)-n*5.7)/2;if(n<1||rr()<0.10)continue;for(let q=0;q<=n;q++){const u=st+q*5.7;const y0=Math.min(t,sd*(s.cw-0.06)),y1=Math.max(t,sd*(s.cw-0.06));if(q<=n)quad(D(u),V(at(u+0.05,y1),0.012),V(at(u-0.05,y1),0.012),V(at(u-0.05,y0),0.012),V(at(u+0.05,y0),0.012),at(u+0.05,y1),at(u-0.05,y1),at(u-0.05,y0),at(u+0.05,y0),G.paint,WH,0,60,[0,1,0]);if(q<n)s['pk'+(sd>0?1:0)].push(u+2.85)}}
  })}

const CARCOL=['#B4B7BA','#8B9094','#2B2D31','#1A1B1D','#DEDEDA','#D6D5CF','#5E2422','#33465F','#26303F','#5A6455','#A39D90','#787C80','#C4C2BB','#7A342C','#434E58','#E2E2DE','#3A3C40'];
const LEAF=['#5A6632','#686C36','#78763A','#8A7C3C','#505E2E','#9C8640','#5D6836','#70723A','#A87C3A','#9A6632'];
export const TREES=[{h:9,r:0.17,lv:3,k0:4,spread:0.72,cl:0.75,cs:0.62,cards:420,leaf:0,seed:3},{h:11.5,r:0.24,lv:3,k0:5,spread:0.86,cl:0.95,cs:0.72,cards:560,leaf:1,seed:11},{h:7,r:0.12,lv:3,k0:4,spread:0.62,cl:0.6,cs:0.5,cards:320,leaf:1,seed:23},{h:14.5,r:0.33,lv:3,k0:5,spread:0.95,cl:1.15,cs:0.88,cards:680,leaf:0,seed:37},{h:12,r:0.2,lv:3,k0:4,spread:0.45,cl:0.6,cs:0.55,cards:420,leaf:2,seed:51},{h:1.25,r:0.02,lv:2,k0:6,spread:1.3,cl:0.16,cs:0.125,cards:190,leaf:1,seed:77}];
function props(out,T,segs,nMain,field,occ,blocks,B,SW,ctx,opt,W){const tree=(p,v,s,seed,col)=>{const r=rng(seed*7+1),c=mul3(rgb(col||r.pick(LEAF)),r.range(0.8,1.15)),k=s*r.range(0.85,1.15);inst(out.at(p[0],p[1],1),'tree'+v,LOD.mid,p[0],KERB,p[1],r()*6.283,k,k*r.range(0.92,1.1),k,0,c,TREES[v].leaf);T.stats.trees=(T.stats.trees||0)+1};const bush=(p,y,s,seed)=>{const r=rng(seed*3+5),k=s*r.range(0.85,1.15);inst(out.at(p[0],p[1],1),'tree5',LOD.mid,p[0],y,p[1],r()*6.28,k,k*r.range(0.8,1.05),k,0,mul3(rgb(r.pick(['#4C5F2E','#5A6A32','#667036','#40522C'])),r.range(0.8,1.05)),1)};
  const spots=new Map(),take=(p,r)=>{const x=Math.floor(p[0]/6),y=Math.floor(p[1]/6);for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){const l=spots.get(i*65536+j);if(l)for(const q of l)if(len2(sub2(q,p))<r+q[2])return false}const k=x*65536+y;if(!spots.has(k))spots.set(k,[]);spots.get(k).push([p[0],p[1],r]);return true};
  segs.forEach((s,i)=>{if(i>=nMain&&!s.cw)return;const main=i<nMain,r=rng(i*101+9),d=s.d,nr=[-d[1],d[0]],at=(u,t)=>add2(add2(s.a,mul2(d,u)),mul2(nr,t)),sw=s.w-s.cw,yaw=-Math.atan2(d[1],d[0]),L=s.L,e0=Math.max(s.t0,s.z0||0)+1.2,e1=L-Math.max(s.t1,s.z1||0)-1.2;
    // машины у бордюра
    if(main){for(const sd of [0,1]){const l=s['pk'+sd];if(!l)continue;const dens=r.range(0.55,0.95);for(const u of l){if(!r.chance(dens))continue;const ty=r.pick(['hatch','hatch','hatch','sedan','sedan','suv','suv','van','zastava']),w=CAR_W[ty],p=at(u+r.range(-0.3,0.3),(sd?1:-1)*(s.cw-0.22-w/2+r.range(-0.06,0.08)));inst(out.at(p[0],p[1]),'car_'+ty,LOD.mid,p[0],0,p[1],yaw+(sd?0:Math.PI)+r.range(-0.02,0.02),1,1,1,0,mul3(rgb(r.pick(CARCOL)),r.range(0.8,1.05)),205);T.stats.cars=(T.stats.cars||0)+1}}}
    else if(s.cw>=3.4&&opt.ctxCars!==false){for(const sd of [0,1]){for(let u=e0+3;u<e1-3;u+=5.8){if(!r.chance(0.5))continue;const ty=r.pick(['hatch','sedan','suv','van']),p=at(u,(sd?1:-1)*(s.cw-1.1));inst(out.at(p[0],p[1],1),'car_'+ty,LOD.mid,p[0],0,p[1],yaw+(sd?0:Math.PI),1,1,1,0,mul3(rgb(r.pick(CARCOL)),r.range(0.8,1.05)),205)}}}
    if(e1-e0<6||sw<1.4)return;
    // ряды деревьев и фонари
    for(const sd of [-1,1]){const rows=main?r.chance(0.5):r.chance(0.35),v=r.pick([0,2,2,4,0]),col=r.pick(LEAF),t=sd*(s.cw+0.78);if(sw>=2.2&&rows)for(let u=e0+r.range(1,4);u<e1-1;u+=r.range(7.5,10.5)){const p=at(u,t);if(!occ.free(p,1.5)||!take(p,1.2))continue;tree(p,v,main?0.9:0.8,i*50+Math.round(u),r.chance(0.8)?col:null);if(main){const c=out.at(p[0],p[1]);quad(c.D,V(at(u+0.55,t+0.55),KERB+0.006),V(at(u-0.55,t+0.55),KERB+0.006),V(at(u-0.55,t-0.55),KERB+0.006),V(at(u+0.55,t-0.55),KERB+0.006),[1.1,1.1],[0,1.1],[0,0],[1.1,0],M.dirt,rgb('#5F4D3B'),0,0,[0,1,0])}}
      if(main)for(let u=e0+(sd>0?2:13);u<e1;u+=26){const p=at(u,sd*(s.cw+0.42));if(take(p,0.6)){inst(out.at(p[0],p[1]),'lamp',LOD.mid,p[0],KERB,p[1],yaw,1,1,1,0,[1,1,1],205);T.lamps=T.lamps||[];T.lamps.push(p)}}
      if(main){// мелочь на тротуаре
        for(let u=e0+r.range(2,8);u<e1;u+=r.range(9,24)){const q=r(),face=sd>0?0:Math.PI;if(q<0.28){const p=at(u,sd*(s.cw+0.45));if(take(p,0.5))inst(out.at(...p),'bin',LOD.fine,p[0],KERB,p[1],yaw,1,1,1,0,[1,1,1],205)}else if(q<0.45&&sw>2.6){const p=at(u,sd*(s.cw+0.85));if(take(p,1.1))inst(out.at(...p),'bench',LOD.fine,p[0],KERB,p[1],yaw+face+Math.PI,1,1,1,0,[1,1,1],205)}else if(q<0.58){const p=at(u,sd*(s.cw+0.4));if(take(p,0.4))inst(out.at(...p),r.chance(0.5)?'signpark':'sign',LOD.fine,p[0],KERB,p[1],yaw+(sd>0?Math.PI/2:-Math.PI/2),1,1,1,0,[1,1,1],205)}else if(q<0.70&&sw>2.6){const p=at(u,sd*(s.cw+0.7));if(take(p,1.0)){inst(out.at(...p),'planter',LOD.fine,p[0],KERB,p[1],yaw,1,1,1,0,[1,1,1],205);for(const o of [-0.38,0.36])bush(at(u+o,sd*(s.cw+0.7)),KERB+0.42,0.72,i*9+Math.round(u*7+o*9))}}else if(q<0.75&&sw>2.4){const p=at(u,sd*(s.cw+0.95));if(take(p,1.5))for(let b=0;b<4;b++){if(b&&r.chance(0.25))continue;const w=at(u+b*0.62-0.9,sd*(s.cw+0.95));inst(out.at(...w),'bike',LOD.fine,w[0],KERB,w[1],yaw+face+Math.PI/2+r.range(-0.08,0.08),1,1,1,0,mul3(rgb(r.pick(['#8B2F2A','#2F4D66','#D7D6D0','#2B2D31','#3E6B57','#B98A2E'])),1),205)}}else if(q<0.82){const p=at(u,sd*(s.cw-0.75));const near=(s['pk'+(sd>0?1:0)]||[]).some((x)=>Math.abs(x-u)<4);if(!near&&take(p,1))inst(out.at(...p),'container',LOD.mid,p[0],0,p[1],yaw+face,1,1,1,0,rgb(r.pick(['#3E5A3C','#5B5F62','#2F4F6B'])),205)}}
        // столбики у переходов
        for(const[z,g]of [[s.z0,1],[s.z1,-1]])if(z!=null){const u=g>0?z:L-z;for(let q=0;q<5;q++){const p=at(u+g*(0.7+q*1.35),sd*(s.cw+0.3));if(take(p,0.25))inst(out.at(...p),'bollard',LOD.fine,p[0],KERB,p[1],0,1,1,1,0,[1,1,1],205)}}}}
    if(main)for(const[z,g,nd]of [[s.z0,1,s.n0],[s.z1,-1,s.n1]])if(z!=null&&nd.e.length>=4&&hash2(nd.i,5)<0.55){const u=g>0?z+0.9:L-z-0.9,sd=g>0?-1:1,p=at(u,sd*(s.cw+0.35));inst(out.at(...p),'signal',LOD.mid,p[0],KERB,p[1],yaw+(g>0?Math.PI/2:-Math.PI/2)+Math.PI,1,1,1,0,[1,1,1],205)}});
  // столики кафе у витрин
  for(const b of B)if(b.main&&b.fronts)for(const f of b.fronts){const r=rng(b.seed*11+Math.round(f.u*10)),e=f.e;if(!r.chance(0.34)||f.w<2.6)continue;const um=r.chance(0.55),col=rgb(r.pick(['#D8CDB4','#9C7266','#5E7568','#D9D2C2','#66788C']));for(let u=f.u-f.w/2+0.9;u<f.u+f.w/2-0.5;u+=2.1){const p=add2(add2(e.a,mul2(e.d,u)),mul2(e.o,0.95));if(!take(p,0.9)||!occ.free(p,0.4)||field.at(p[0],p[1])<-(SW-0.9))continue;const ty=r()*6;inst(out.at(...p),'table',LOD.fine,p[0],KERB,p[1],ty,1,1,1,0,[1,1,1],205);for(const a of [0.4,2.4,4.6])if(r.chance(0.5)){const g=a-ty;T.stand.push([p[0]+Math.cos(g)*0.70,p[1]+Math.sin(g)*0.70,Math.PI-g,2,r()])}if(um&&!f.awn)inst(out.at(...p),'umbrella',LOD.mid,p[0],KERB,p[1],r()*6,1,1,1,0,col,205)}}
  // горшки с цветами и круглые кусты у витрин и подъездов
  const pot=(p,r,big)=>{const o=out.at(...p),col=r.pick([[0.055,0.057,0.06],[0.30,0.29,0.27],[0.26,0.10,0.055],[0.48,0.46,0.42]]),k=big?r.range(1,1.25):r.range(0.62,0.95),q=r.chance(0.5);inst(o,q?'potsq':'potrd',LOD.fine,p[0],KERB,p[1],r()*0.2-0.1,k,k,k,0,col,205);if(big)bush(p,KERB+0.36*k,0.62*k,Math.round(p[0]*31+p[1]*17));else{const s=0.29*k*r.range(0.9,1.25);inst(o,'flower',LOD.fine,p[0],KERB+0.38*k,p[1],r()*6.28,s,s*r.range(0.75,1),s,0,rgb(r.pick(FLOWER)),3)}};
  for(const b of B)if(b.main){for(const f of b.fronts||[]){const r=rng(b.seed*13+Math.round(f.u*10)+3),e=f.e,P=(u,o)=>add2(add2(e.a,mul2(e.d,u)),mul2(e.o,o)),put=(u,o,big)=>{const p=P(u,o);if(field.at(p[0],p[1])<-(SW-0.5)||!take(p,0.3))return;pot(p,r,big)};
      if(f.lab===4){for(let u=f.u-f.w/2+0.3;u<f.u+f.w/2-0.2;u+=0.42)for(const o of [0.34,0.74])if(r.chance(0.85))put(u+r.range(-0.05,0.05),o,false);continue}
      if(!r.chance(0.62))continue;const big=r.chance(0.45);for(const g of [-1,1]){put(f.u+g*(f.w/2-0.18),0.36,big);if(!big&&r.chance(0.6))put(f.u+g*(f.w/2-0.66),0.34,false)}}
    for(const f of b.doors||[]){const r=rng(b.seed*17+Math.round(f.u*10)+7),e=f.e;if(!r.chance(0.45))continue;const big=r.chance(0.55);for(const g of [-1,1]){const p=add2(add2(e.a,mul2(e.d,f.u+g*1.72)),mul2(e.o,0.36));if(f.u+g*1.72<0.3||f.u+g*1.72>e.L-0.3||field.at(p[0],p[1])<-(SW-0.5)||!take(p,0.3))continue;pot(p,r,big)}}}
  // те, кто стоит: пары за разговором, люди с телефоном, у витрин
  for(const Q of T.paths){if(!Q.main)continue;const P=Q.P,r=rng(Math.round(Q.len*3)+7);for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],L=len2(sub2(b,a));if(L<6)continue;const d=nrm2(sub2(b,a)),o=outN(d);for(let u=r.range(1,22);u<L-1;u+=r.range(14,42)){const t=r(),p=add2(add2(a,mul2(d,u)),mul2(o,r.chance(0.6)?-1.15:0.55));if(!occ.free(p,0.3)||!take(p,0.65))continue;const y=Math.atan2(-d[1],d[0])+r.range(-0.4,0.4);if(t<0.45){T.stand.push([p[0],p[1],y,1,r()*0.5]);const q=add2(p,mul2(d,0.85));T.stand.push([q[0],q[1],y+Math.PI,1,r()*0.5]);if(r.chance(0.3)){const w=add2(add2(p,mul2(d,0.42)),mul2(o,0.6));T.stand.push([w[0],w[1],Math.atan2(o[1],-o[0]),1,r()*0.5])}}else T.stand.push([p[0],p[1],t<0.8?Math.atan2(-o[1],o[0])+r.range(-0.5,0.5):Math.atan2(o[1],-o[0]),1,t<0.8?0.56+r()*0.4:0.4])}}}
  // дворы, парки и пустые кварталы
  blocks.forEach((P,bi)=>{const r=rng(bi*77+3),bx=bbox2(P),ar=area2(P),c=centroid(P),main=c[0]>T.bounds[0]-60&&c[0]<T.bounds[2]+60&&c[1]>T.bounds[1]-60&&c[1]<T.bounds[3]+60,n=Math.min(P.park||P.built<0.02?400:70,Math.floor(ar*(P.park?0.012:P.built<0.02?0.005:main?0.010:0.006)));if(opt.trees===0)return;
    for(let q=0;q<n;q++){const p=[r.range(bx[0],bx[2]),r.range(bx[1],bx[3])];if(!pip(p,P)||polyDist(p,P)<(P.park?1.5:3))continue;const v=P.park?r.pick([1,3,3,1,0]):r.pick([0,1,2,2]);if(!occ.free(p,P.park?3:2.4)||!take(p,P.park?2.2:1.8))continue;tree(p,v,r.range(0.8,1.15),bi*1000+q)}
    // сараи и машины во дворе
    if(main&&P.built>0.1){const m=Math.floor(ar/900);for(let q=0;q<m;q++){const p=[r.range(bx[0],bx[2]),r.range(bx[1],bx[3])];if(!pip(p,P)||polyDist(p,P)<4||!occ.free(p,2.6)||!take(p,2.4))continue;inst(out.at(...p),'car_'+r.pick(['hatch','sedan','suv']),LOD.mid,p[0],KERB,p[1],r()*6.283,1,1,1,0,rgb(r.pick(CARCOL)),205)}}});
  if(ctx){ctx.t.forEach((p,i)=>{if(field.at(p[0],p[1])<-4||!occ.free(p,1)||!take(p,1.4))return;tree(p,[0,1,1,3,2][Math.floor(hash2(i,2)*5)],1,i+90000)});const lim=opt.parkTrees==null?5200:opt.parkTrees;let made=0;
    T.woods.forEach(([c,R],i)=>{const r=rng(i*77+5),n=Math.round(R*0.22);for(let q=0;q<n;q++){const a=r()*6.283,d=R*Math.sqrt(r())*r.range(0.7,1.1);tree([c[0]+Math.cos(a)*d*1.6,c[1]+Math.sin(a)*d*0.8],r.pick([1,3,3]),r.range(0.95,1.4),i*300+q+70000)}});
    ctx.p.map((P,i)=>[P,i,area2(P)]).sort((a,b)=>b[2]-a[2]).forEach(([P,i,ar])=>{const r=rng(i*57+1),bx=bbox2(P),n=Math.floor(ar*(P.wood?0.022:0.0062)*((bx[2]-bx[0])*(bx[3]-bx[1])/ar));for(let q=0;q<n&&made<lim;q++){const p=[r.range(bx[0],bx[2]),r.range(bx[1],bx[3])];if(!P.wood&&hash2(Math.floor(p[0]/34)+i,Math.floor(p[1]/34))<0.42)continue;if(!pip(p,P)||field.at(p[0],p[1])<1.2||!occ.free(p,3)||!take(p,P.wood?1.9:2.3))continue;made++;tree(p,r.pick([1,3,3,1,0,4]),r.range(0.85,1.25),i*400+q)}})}
  // деревья на внешних землях, если окружения нет
  if(!ctx&&opt.trees!==0)country(T,blocks,field,occ,take,tree,opt)
}
// наделы полей: те же межи, что рисует материал 227 (см. parcel в surfaces.mjs)
const uh=(x,y)=>{let h=(Math.imul(x,374761393)+Math.imul(y,668265263))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return (h^(h>>>16))>>>0};
function country(T,blocks,field,occ,take,tree,opt){const R=opt.outR||720,m=T.mid,b=T.bounds,H=Math.max(b[2]-b[0],b[3]-b[1])/2,W=H+R,C=.956,S=.292,world=(u,v)=>[u*C-v*S,u*S+v*C],um=m[0]*C+m[1]*S,vm=-m[0]*S+m[1]*C,lim=opt.outTrees==null?5200:opt.outTrees;let n=0,id=5000;
  const put=(u,v,r,near)=>{if(n>=lim)return;const p=world(u,v),d=Math.hypot(p[0]-m[0],p[1]-m[1]);if(d>W||(!T.segs.length?d<130:field.at(p[0],p[1])<near)||!occ.free(p,3)||blocks.some((P)=>pip(p,P))||!take(p,1.9))return;n++;tree(p,r.pick([0,1,1,3,3]),r.range(0.8,1.3),id++)};
  const J=[];for(let j=Math.floor((vm-W)/96);j<=(vm+W)/96;j++)J.push(j);J.sort((p,q)=>Math.abs(p*96+48-vm)-Math.abs(q*96+48-vm));
  for(const j of J){const a=uh(j,7),w=110+(a&63)*1.6,o=(a>>>8)&255;for(let i=Math.floor((um-W+o)/w);i<=(um+W+o)/w;i++){const h=uh(i,j),t=(h&255)/255,u0=i*w-o,v0=j*96,r=rng(h%100003+3);if(Math.hypot(u0+w/2-um,v0+48-vm)>W+90)continue;
      // роща: плотно, с рваным краем
      if(t<.15)for(let u=4;u<w-3;u+=7.2)for(let v=4;v<93;v+=7.2){const e=Math.min(u,w-u,v,96-v);if(r()<(e<12?0.35:0.12))continue;put(u0+u+r.range(-2.6,2.6),v0+v+r.range(-2.6,2.6),r,14)}
      // живые изгороди вдоль межей, с просветами
      else{const row=r()<0.75,col=r()<0.6;if(row)for(let u=2;u<w;u+=r.range(6,13))if(r()<0.72)put(u0+u,v0+r.range(-.8,.8),r,9);if(col)for(let v=2;v<96;v+=r.range(6,13))if(r()<0.72)put(u0+r.range(-.8,.8),v0+v,r,9);if(t<.42)for(let k=0;k<5;k++)if(r()<.45)put(u0+r.range(8,w-8),v0+r.range(8,88),r,10)}}}
  T.stats.country=n}
