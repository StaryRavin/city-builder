/*
 * Дома по произвольному контуру участка. Каждая сторона контура получает
 * роль — улица, двор или глухая стена к соседу, — а дом целиком — «рецепт»:
 * вид застройки, окна, первый этаж, карниз, крышу, балконы, эркеры, трубы.
 * Окна и лепнину рисует шейдер стены по строке таблицы фасадов; отдельной
 * геометрией идёт всё, что заметно выступает.
 */
import {add2,sub2,mul2,dot2,cr2,len2,nrm2,mix2,clamp,lerp,rng,rgb,mix3,mul3,hash2} from './core.mjs';
import {area2,perim,centroid,offset,outN,clean,simple,roof,triangulate,pip,polyDist,bbox2} from './geom.mjs';
import {M} from './materials.mjs';
import {LOD,wallQuad,wallPoly,face,quad,tris,inst} from './out.mjs';
// признаки фасада (биты)
export const B={win:1,street:2,rust:4,quoin:8,pilaster:16,blind:32,belt:64,curtain:128,back:256,frieze:512,hoodAlt:1024,shutterBox:2048,peel:4096,plainTop:8192,small:16384};
export const PAL=[// палитра стилей редактора: стена, отделка, цоколь, крыша
{wall:'#CDB37E',trim:'#E9E1D0',plinth:'#9A8769',roof:'#8A5442',kind:'classic',mat:M.plaster,roofMat:M.tiles},
{wall:'#DCCBB2',trim:'#F5EFE4',plinth:'#8F7A6A',roof:'#454A50',kind:'grand',mat:M.plaster,roofMat:M.metal},
{wall:'#BFC29A',trim:'#ECEADB',plinth:'#8A8E70',roof:'#7F4E3F',kind:'interwar',mat:M.stucco,roofMat:M.tiles},
{wall:'#A7AAC2',trim:'#CDCFDD',plinth:'#73768C',roof:'#6C6F78',kind:'office',mat:M.plaster,roofMat:M.membrane},
{wall:'#8C4A3B',trim:'#E2D8C8',plinth:'#BEB3A2',roof:'#4A5F55',kind:'brick',mat:M.brick,roofMat:M.metal},
{wall:'#C29A8A',trim:'#E8DED2',plinth:'#9C8878',roof:'#83503F',kind:'classic',mat:M.plaster,roofMat:M.tiles},
{wall:'#C6C0B6',trim:'#E8E3DA',plinth:'#807A72',roof:'#77797C',kind:'interwar',mat:M.plaster,roofMat:M.membrane},
{wall:'#BF9468',trim:'#EADDC9',plinth:'#7E6452',roof:'#875546',kind:'brick',mat:M.brick,roofMat:M.tiles}];
// краски старого города для окружающей застройки
const TOWN=['#D9CDB6','#CDBFA5','#C9B48C','#D8C39A','#BFB3A2','#CFC8BC','#B9A98F','#D4B9A0','#C7A58C','#B8B4A6','#DAD4C8','#A99C8A','#C4B7A0','#D2C6AE','#B7A48A','#C8BBAE','#D9D0BE','#AFA79A'];
const TILE=['#8D5644','#7E4C3E','#96624D','#774538','#9A6A54','#6B4338','#875848','#70503F','#8F6B58'];
const FRAMES=['#F2EFE8','#F2EFE8','#EDE6D6','#6B4A34','#5A3F2E','#E9E9E6','#3C4A44','#8A6A50'];
const SHUT=['#E9E4D8','#D8D2C4','#C9C4B8','#B9A98C','#8C9A86','#A8A49C','#F0EEE8'];
const pk=(h)=>parseInt(h.slice(1),16);
function recipe(b){const r=rng(b.seed),N=b.floors,ctx=!b.main;let p,kind;
  if(b.style!=null&&PAL[b.style]){p=PAL[b.style];kind=p.kind}
  else{const t=r();kind=N<=2?'small':N<=5?(t<0.42?'classic':t<0.72?'interwar':t<0.86?'brick':'grand'):(t<0.5?'interwar':t<0.72?'classic':t<0.92?'panel':'office');p={wall:r.pick(TOWN),trim:'#E9E2D4',plinth:'#8A8074',roof:r.pick(TILE),mat:kind==='brick'?M.brick:r.chance(0.3)?M.stucco:M.plaster,roofMat:M.tiles};if(kind==='brick')p.wall=r.pick(['#8E4634','#9C5440','#A8735A','#B58A62','#7C3F32'])}
  if(b.type==='com'&&N>=2&&kind!=='office')kind=r.chance(0.5)?'interwar':kind;if(b.type==='work')kind=N<=2?'hall':'office';
  if(N<=2&&kind!=='hall'&&kind!=='office')kind='small';
  const R={r,kind,N,mat:p.mat,wall:mix3(mul3(rgb(p.wall),r.range(0.84,1.04)),[0.46,0.42,0.37],r.range(0.05,0.32)),trim:mul3(rgb(p.trim),r.range(0.84,1)),plinth:mul3(rgb(p.plinth),r.range(0.8,1)),roof:mix3(mul3(rgb(r.chance(0.6)&&p.roofMat===M.tiles?r.pick(TILE):p.roof),r.range(0.8,1.12)),[0.16,0.14,0.12],r.range(0,0.28)),roofMat:p.roofMat,frame:r.pick(FRAMES),shut:r.pick(SHUT)};
  if(b.bad)R.wall=mix3(R.wall,[0.62,0.07,0.04],0.72);
  const FH=b.fh||4;R.H=N*FH;
  // bw — шаг окон, w — ширина, h — высота, sill — подоконник, dep — глубина ниши, arch — подъём арки
  const W={classic:{bw:3.0,w:1.24,h:2.3,sill:0.82,dep:0.24,mull:1,tr:0.72,sur:0.17,hood:2,bits:B.belt|B.frieze|B.rust},
    grand:{bw:3.1,w:1.32,h:2.45,sill:0.78,dep:0.28,mull:1,tr:0.70,sur:0.2,hood:2,bits:B.belt|B.frieze|B.rust|B.quoin},
    brick:{bw:2.9,w:1.2,h:2.25,sill:0.85,dep:0.22,arch:0.16,mull:1,tr:0.72,sur:0.13,hood:0,bits:B.belt|B.frieze|B.quoin},
    interwar:{bw:3.5,w:2.0,h:1.85,sill:0.98,dep:0.16,mull:2,tr:0,sur:0.07,hood:0,bits:B.shutterBox},
    panel:{bw:3.4,w:1.9,h:1.6,sill:0.98,dep:0.12,mull:1,tr:0,sur:0,hood:0,bits:B.shutterBox},
    office:{bw:3.2,w:2.75,h:2.75,sill:0.5,dep:0.14,mull:1,tr:0.78,sur:0,hood:0,bits:0},
    hall:{bw:4.2,w:3.0,h:2.4,sill:1.1,dep:0.2,mull:4,tr:0.5,sur:0,hood:0,bits:0},
    small:{bw:2.7,w:1.06,h:1.62,sill:0.95,dep:0.18,mull:1,tr:0.66,sur:0.12,hood:0,bits:B.small}}[kind];
  R.w=Object.assign({arch:0},W);R.w.bw*=r.range(0.92,1.1);
  if(kind==='classic'){if(r.chance(0.3)){R.w.arch=r.range(0.1,0.3);R.w.hood=0}if(r.chance(0.25))R.w.bits|=B.pilaster;else if(r.chance(0.35))R.w.bits|=B.quoin;if(r.chance(0.3))R.w.bits|=B.hoodAlt;if(r.chance(0.3))R.w.bits&=~B.rust}
  if(kind==='grand')R.w.bits|=B.hoodAlt;if(kind==='interwar'&&r.chance(0.35)){R.w.w=2.5;R.w.bw=Math.max(R.w.bw,3.8)}
  if((kind==='classic'||kind==='small')&&r.chance(ctx?0.2:0.28))R.w.bits|=B.peel;
  R.gh=N===1?R.H:Math.min(FH*1.14,R.H-2.9*(N-1));R.fh=N>1?(R.H-R.gh)/(N-1):FH;
  if(R.w.sill+R.w.h>R.fh-0.42){const k=(R.fh-0.42)/(R.w.sill+R.w.h);R.w.sill*=k;R.w.h*=k}
  // крыша
  const t=r();R.rt=kind==='office'||kind==='panel'?'flat':kind==='hall'?'low':kind==='interwar'?(R.roofMat===M.membrane||t<0.55?'flat':'pitch'):kind==='grand'?(t<0.5?'mansard':'pitch'):kind==='small'?'pitch':t<0.78?'pitch':t<0.9?'mansard':'flat';
  if(R.rt!=='flat'&&R.roofMat===M.membrane){R.roofMat=M.tiles;R.roof=rgb(r.pick(TILE))}
  R.slope=R.rt==='low'?0.28:kind==='small'?r.range(0.62,0.8):r.range(0.55,0.78);
  R.par=R.rt==='flat'?(kind==='classic'||kind==='brick'||kind==='grand'?r.range(0.7,1.1):r.range(0.45,0.95)):0;
  R.shopP=b.type==='com'?1:kind==='panel'?0.2:kind==='small'?0.18:kind==='office'?0.3:0.42;if(b.shop!=null)R.shopP=b.shop;
  return R}
const PROF={classic:[[0,-0.95],[0.05,-0.95],[0.05,-0.80],[0.10,-0.74],[0.10,-0.48],[0.18,-0.44],[0.22,-0.34],[0.46,-0.27],[0.48,-0.12],[0.58,-0.02],[0.60,0.04]],grand:[[0,-1.2],[0.07,-1.2],[0.07,-1.0],[0.14,-0.92],[0.14,-0.58],[0.26,-0.52],[0.30,-0.40],[0.60,-0.32],[0.62,-0.16],[0.74,-0.03],[0.76,0.04]],
  brick:[[0,-0.7],[0.07,-0.7],[0.07,-0.52],[0.14,-0.48],[0.14,-0.34],[0.24,-0.28],[0.36,-0.18],[0.38,0],[0.42,0.04]],interwar:[[0,-0.22],[0.30,-0.2],[0.34,-0.02],[0.34,0.04]],small:[[0,-0.3],[0.06,-0.3],[0.10,-0.2],[0.30,-0.1],[0.34,0.0],[0.36,0.04]],flat:[[0,-0.1],[0.10,-0.08],[0.10,0.04]]};
const BELT=[[0,-0.16],[0.07,-0.14],[0.10,-0.02],[0.14,0.02],[0.14,0.08],[0,0.13]];

/* Соседство: рёбра всех домов в сетке — чтобы найти глухие стены. */
export class Neigh{constructor(list){this.c=12;this.h=new Map();list.forEach((b,bi)=>{const P=b.P;for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],L=len2(sub2(c,a));const n=Math.max(1,Math.ceil(L/6));const seen=new Set();for(let k=0;k<=n;k++){const p=mix2(a,c,k/n),key=Math.floor(p[0]/this.c)*65536+Math.floor(p[1]/this.c);if(seen.has(key))continue;seen.add(key);let l=this.h.get(key);if(!l)this.h.set(key,l=[]);l.push([bi,a,c])}}});this.list=list}
  // доля ребра a–b дома me, закрытая соседями, и высота самого низкого из них
  cover(me,a,b){const d0=sub2(b,a),L=len2(d0),d=mul2(d0,1/L);const seg=[];let h=1e9;const seen=new Set();const n=Math.max(1,Math.ceil(L/6));
    for(let k=0;k<=n;k++){const p=mix2(a,b,k/n),gx=Math.floor(p[0]/this.c),gy=Math.floor(p[1]/this.c);for(let x=gx-1;x<=gx+1;x++)for(let y=gy-1;y<=gy+1;y++){const l=this.h.get(x*65536+y);if(!l)continue;for(const e of l){if(e[0]===me||seen.has(e))continue;seen.add(e);const f=sub2(e[2],e[1]),lf=len2(f);if(lf<0.4||Math.abs(cr2(d,f)/lf)>0.09)continue;const m=mix2(e[1],e[2],0.5);if(Math.abs(cr2(d,sub2(m,a)))>0.75)continue;const t0=dot2(sub2(e[1],a),d),t1=dot2(sub2(e[2],a),d),lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(L,Math.max(t0,t1));if(hi-lo>0.3){seg.push([lo,hi]);h=Math.min(h,this.list[e[0]].h)}}}}
    seg.sort((p,q)=>p[0]-q[0]);let s=0,e=0;for(const[p,q]of seg){if(q<=e)continue;s+=q-Math.max(p,e);e=q}return {f:s/L,h}}
}

export function buildHouse(out,b,env){
  const P=b.P,n=P.length,R=recipe(b),r=R.r,C=out.at(b.c[0],b.c[1],b.lv||0),H=R.H,fine=b.main||b.near,N=R.N,W=R.w,top=H+R.par;
  // роли сторон
  const E=P.map((a,i)=>{const c=P[(i+1)%n],L=len2(sub2(c,a)),d=nrm2(sub2(c,a)),o=outN(d),m=mix2(a,c,0.5);const cv=env.neigh.cover(b.i,a,c);let role=cv.f>0.55?'party':'back';
    if(role==='back'){for(const k of [0.8,3,6])if(env.field.at(m[0]+o[0]*k,m[1]+o[1]*k)<0.05){role='street';break}}return {a,b:c,L,d,o,m,role,cv}});
  if(b.main&&!E.some((e)=>e.role==='street')){let k=0;E.forEach((e,i)=>{if(e.role!=='party'&&e.L>E[k].L)k=i});}
  const isSt=(i)=>E[i].role==='street',ls=(c)=>lerp(1,c,1);
  const seedN=Math.floor(hash2(b.seed,17)*900000)+1;
  const dirt=mix3(R.wall,[0.40,0.36,0.31],r.range(0.12,0.4));
  // стены
  const doorE=E.map((e,i)=>i).filter(isSt).sort((x,y)=>E[y].L-E[x].L)[0];
  const signs=[];
  E.forEach((e,i)=>{const st=e.role==='street',blind=e.role==='party'||e.L<1.5;const bwT=st?W.bw:W.bw*1.15,mg=e.L<4?0.2:clamp(e.L*0.04,0.3,0.7);let nb=blind?0:Math.max(1,Math.round((e.L-2*mg)/bwT));if((e.L-2*mg)/nb<W.w+0.35)nb=Math.max(0,Math.floor((e.L-2*mg)/(W.w+0.35)));if(!st&&!blind&&e.cv.f>0.25)nb=0;
    let g=0,bal=0;const shop=[];
    if(st&&nb>0){const dl=r()<R.shopP;const di=i===doorE?(R.kind==='small'&&N===1?r.int(0,nb-1):Math.min(nb-1,Math.floor(nb*(r.chance(0.6)?0.5:r()*0.9)))):-1;for(let k=0;k<Math.min(nb,12);k++){let v=0;if(k===di)v=nb>=6&&r.chance(0.35)?3:2;else if(dl&&(R.kind!=='small'||N>1))v=1;else if(R.kind==='small'&&dl&&k<2)v=1;g+=v*Math.pow(4,k);if(v===1)shop.push(k)}
      // балконы: ось симметрии фасада или через один
      if(N>=3&&R.kind!=='office'&&R.kind!=='hall'){const t=r();if(t<0.62){const c=Math.floor(nb/2);if(nb<=2)bal=1<<(r()<0.5?0:nb-1);else if(t<0.34){bal|=1<<c;if(nb%2===0&&r.chance(0.7))bal|=1<<(c-1)}else for(let k=r.int(0,1);k<nb&&k<20;k+=2)bal|=1<<k}}}
    const bits=(nb>0?B.win:0)|(st?B.street|(W.bits&~(e.L<3?B.pilaster|B.quoin:0)):B.back|(W.bits&(B.shutterBox|B.small)))|(blind?B.blind:0)|(W.bits&B.peel);
    const wc=st?R.wall:(blind&&r.chance(0.35)&&R.mat!==M.brick?mul3(rgb('#A06A52'),r.range(0.8,1.05)):dirt),wm=st?R.mat:(blind&&wc!==dirt?M.brick:R.mat===M.brick?M.brick:M.plaster);
    e.nb=nb;e.mg=mg;e.bw=nb?(e.L-2*mg)/nb:0;e.bal=bal;e.g=g;e.shop=shop;
    // магазины: соседние окна под одной вывеской; от рода торговли зависит, что видно за стеклом
    let sm=0;e.runs=[];for(const k of shop){const l=e.runs[e.runs.length-1];if(l&&l[1]===k-1&&l[1]-l[0]<2)l[1]=k;else e.runs.push([k,k,0,0])}
    for(const q of e.runs){const u0=mg+q[0]*e.bw+0.12,u1=mg+(q[1]+1)*e.bw-0.12,s=rng(seedN+i*7+q[0]*131+5),cafe=u1-u0>=2.6&&rng(b.seed*11+Math.round((u0+u1)/2*10)).chance(0.34);q[2]=cafe?1:s.pick([0,0,0,2,2,3,3,1]);q[3]=s.pick(SHOPS[q[2]]);for(let k=q[0];k<=q[1];k++)sm+=q[2]*Math.pow(4,k)}
    const row=[e.L,0,H,seedN+i*7, st?R.gh:(N>1?R.gh:H),R.fh,nb,mg, wc[0],wc[1],wc[2],wm, R.trim[0],R.trim[1],R.trim[2],bits, g,bal,st?(R.kind==='small'?0.45:0.7):0.3,(W.bits&B.rust)?M.plaster:R.kind==='brick'?M.ashlar:wm, W.w,W.h,W.sill,W.dep, W.arch,W.mull,W.tr,st?W.sur:0, pk(R.frame),pk(R.shut),(sm+1)*(st&&W.hood?1:-1),pkc(R.plinth)];
    e.id=out.wallRow(row);
    // верх закрытой соседом части не нужен, но сосед может быть ниже
    if(!(e.role==='party'&&e.cv.f>0.98&&e.cv.h>=top+0.5))wallQuad(C,e.a,e.b,0,top,0,e.L,e.o,e.id);
    e.tight=st&&env.field.at(e.m[0]+e.o[0]*0.7,e.m[1]+e.o[1]*0.7)<-(env.SW-0.05);// дом у самой проезжей части: крыльцу нет места
    if(st&&fine)details(out,C,b,R,e,seedN+i*7);
    else if(!blind&&fine)backDetails(C,b,R,e);
  });
  // карниз и пояс над первым этажом
  const pr=PROF[R.rt==='flat'&&R.kind!=='classic'&&R.kind!=='grand'&&R.kind!=='brick'?'flat':R.kind]||PROF.interwar,scale=(i)=>isSt(i)?1:E[i].role==='party'?0:(R.rt==='flat'?0:0.62);
  sweep(C.S,P,pr,H,scale,R.trim,R.kind==='brick'?M.plaster:M.plaster,E);
  if((W.bits&B.belt)&&N>1&&fine)sweep(C.S,P,BELT,R.gh,(i)=>isSt(i)?1:0,R.trim,M.plaster,E);
  const ov=pr[pr.length-1][0];
  if(R.rt==='flat')flatRoof(out,C,b,R,E,top,fine);else pitched(out,C,b,R,E,H+0.04,(i)=>ov*scale(i),fine);
  b.top=top;return R}
const pkc=(c)=>{const q=(v)=>Math.round(Math.sqrt(clamp(v,0,1))*255);return q(c[0])*65536+q(c[1])*256+q(c[2])};

// профиль, протянутый вдоль сторон контура, со скосом на углах
function sweep(S,P,prof,y,scale,col,mat,E){const n=P.length,R=prof.map(([d])=>offset(P,(i)=>d*scale(i)));let vs=[0];for(let k=1;k<prof.length;k++)vs.push(vs[k-1]+Math.hypot(prof[k][0]-prof[k-1][0],prof[k][1]-prof[k-1][1]));
  for(let i=0;i<n;i++){const s=scale(i);if(s<=0)continue;const j=(i+1)%n,L=E[i].L,o=E[i].o;for(let k=0;k+1<prof.length;k++){const y0=y+prof[k][1],y1=y+prof[k+1][1],a=R[k][i],b=R[k][j],c=R[k+1][j],d=R[k+1][i],dx=(prof[k+1][0]-prof[k][0])*s,dy=y1-y0,l=Math.hypot(dx,dy)||1;quad(S,[a[0],y0,a[1]],[b[0],y0,b[1]],[c[0],y1,c[1]],[d[0],y1,d[1]],[0,vs[k]],[L,vs[k]],[L,vs[k+1]],[0,vs[k+1]],mat,col,0,0,[o[0]*dy/l,-dx/l,o[1]*dy/l])}
    // верхняя полка
    const K=prof.length-1,yt=y+prof[K][1],a=R[K][i],b=R[K][j];if(prof[K][0]>0.01)quad(S,[a[0],yt,a[1]],[b[0],yt,b[1]],[P[j][0],yt,P[j][1]],[P[i][0],yt,P[i][1]],[0,0],[L,0],[L,0.5],[0,0.5],mat,col,0,0,[0,1,0]);
    // торцы там, где соседняя сторона без карниза
    for(const[v,q,sg]of [[i,(i+n-1)%n,-1],[j,j,1]]){if(scale(q)>0)continue;const pts=prof.map(([,h],k)=>[R[k][v][0],y+h,R[k][v][1]]);pts.push([P[v][0],yt,P[v][1]]);if(sg<0)pts.reverse();face(S,pts,(p)=>[p[0]+p[2],p[1]],mat,col)}}}

function pitched(out,C,b,R,E,y0,ov,fine){const P=b.P,n=P.length,r=R.r,S=C.S,wv=E.map((e)=>e.role==='party'?0:(R.kind==='small'&&n===4&&e.L<9&&e.role==='back'&&hash2(b.seed,3)<0.5?0:1));if(!wv.some((w)=>w))wv.fill(1);
  if(n===4&&wv.filter((w)=>w).length===1)wv.fill(1);
  let Q=offset(P,(i)=>wv[i]?ov(i):0.0);if(!simple(Q))Q=P.slice();
  let tan=R.slope,man=R.rt==='mansard',K=null,inr=2*Math.abs(area2(P))/perim(P);
  if(man){const st=E.map((e,i)=>wv[i]);K=roof(Q,st,Math.min(1.35,inr*0.45));tan=2.35}
  else{K=roof(Q,wv);if(!K&&wv.some((w)=>!w))K=roof(Q,wv.map(()=>1));if(K&&K.t*tan>5.4)tan=5.4/K.t}
  if(!K){R.par=0.35;flatRoof(out,C,b,R,E,y0+0.35,fine);E.forEach((e)=>wallQuad(C,e.a,e.b,R.H,y0+0.35,0,e.L,e.o,e.id));return}
  b.roofH=K.t*tan;const col=R.roof,mat=man?M.metal:R.roofMat,Y=(t)=>y0+t*tan,cs=Math.sqrt(1+1/(tan*tan));
  for(const f of K.faces){const e=E[f.e],q=f.poly.map((p)=>[p[0],Y(p[2]),p[1]]);if(!wv[f.e]){// щипец — продолжение глухой стены
      let a=0;for(let i=0;i<f.poly.length;i++)a=Math.max(a,f.poly[i][2]);if(a>0.05){wallPoly(C,q,e.o,e.id,e.a,e.d)}continue}
    const o=Q[f.e],d=e.d;face(S,q,(p)=>[(p[0]-o[0])*d[0]+(p[2]-o[1])*d[1],(p[1]-y0)*cs],mat,col,1,man?0:1)}
  for(const t of K.tops){const T=triangulate(t.map((p)=>[p[0],p[1]]));tris(S,T.pts,T.idx,Y(t[0][2]),man?M.metal:M.membrane,man?mul3(col,0.95):[0.4,0.4,0.4],0,0)}
  // коньки и рёбра
  if(fine)for(const[p,q]of K.ridges){const a=[p[0],Y(p[2]),p[1]],c=[q[0],Y(q[2]),q[1]],L=Math.hypot(c[0]-a[0],c[1]-a[1],c[2]-a[2]);if(L<0.5)continue;const reflex=false,yaw=-Math.atan2(c[2]-a[2],c[0]-a[0]),pt=Math.asin((c[1]-a[1])/L);inst(C,'ridge',fine?LOD.mid:LOD.far,(a[0]+c[0])/2,(a[1]+c[1])/2+0.02,(a[2]+c[2])/2,yaw,L,0.12,0.15,pt,mul3(col,0.9),mat===M.metal?M.metal:M.concrete)}
  // водосток
  if(fine)E.forEach((e,i)=>{if(!wv[i]||ov(i)<=0)return;const a=Q[i],c=Q[(i+1)%n],L=len2(sub2(c,a)),m=mix2(a,c,0.5);inst(C,'gutter',LOD.mid,m[0]+e.o[0]*0.05,y0-0.03,m[1]+e.o[1]*0.05,-Math.atan2(e.d[1],e.d[0]),L,0.13,0.14,0,[0.33,0.34,0.35],M.metal)});
  // трубы — у глухих стен и по коньку
  const hAt=(x,z)=>{for(const f of K.faces){if(!wv[f.e])continue;const pp=f.poly;if(pip([x,z],pp)){const e=E[f.e],o=Q[f.e];const nn=[-e.d[1],e.d[0]];return Y(dot2(sub2([x,z],o),nn))}}for(const t of K.tops)if(pip([x,z],t))return Y(t[0][2]);return null};
  const nc=fine?clamp(Math.round(Math.abs(area2(P))/85),1,5):1;const bri=rgb('#8F5A46'),pl=mul3(R.wall,0.9);let made=0;const cand=[];E.forEach((e)=>{if(e.role==='party')for(let k=0;k<2;k++)cand.push([add2(mix2(e.a,e.b,r.range(0.3,0.7)),mul2(e.o,-0.45)),Math.atan2(e.d[1],e.d[0])])});K.ridges.forEach(([p,q])=>{if(Math.abs(p[2]-q[2])<0.3&&p[2]>1)cand.push([mix2([p[0],p[1]],[q[0],q[1]],r()),Math.atan2(q[1]-p[1],q[0]-p[0])])});
  while(made<nc&&cand.length){const[c,an]=cand.splice(Math.floor(r()*cand.length),1)[0];const h=hAt(c[0],c[1]);if(h==null)continue;made++;const w=r.range(0.7,1.5),d=r.range(0.45,0.6),tp=Math.max(h+0.9,Math.min(Y(K.t)+0.7,h+1.9)),cc=r.chance(0.55)?bri:pl,mm=cc===bri?M.brick:M.plaster;inst(C,'box',LOD.far,c[0],(h-0.8+tp)/2,c[1],-an,w,tp-h+0.8,d,0,cc,mm);inst(C,'box',LOD.mid,c[0],tp+0.05,c[1],-an,w+0.14,0.1,d+0.14,0,[0.45,0.43,0.40],M.concrete);if(fine){const k=w>1?3:2;for(let j=0;j<k;j++){const o=(j-(k-1)/2)*0.36;inst(C,'cyl',LOD.mid,c[0]+Math.cos(an)*o,tp+0.3,c[1]+Math.sin(an)*o,0,0.2,0.42,0.2,0,rgb(r.pick(TILE)),M.concrete)}}}
  // слуховые окна и мансардные люки на уличных скатах
  if(fine)for(const f of K.faces){const e=E[f.e];if(!wv[f.e]||e.L<5)continue;const st=e.role==='street';if(man){const k=Math.max(1,Math.round((e.L-1)/3.1));for(let j=0;j<k;j++){const u=(j+0.5)/k*e.L;const p=add2(add2(e.a,mul2(e.d,u)),mul2(e.o,-0.12));if(st)dormer(out,C,b,R,e,p,y0+0.35,1.35,1.75,0.9,mat,col)}continue}
    if(R.kind==='hall')continue;const dep=K.t;if(st&&dep>4.2&&r.chance(0.32)){const k=Math.max(1,Math.floor(e.L/r.range(4.5,7)));for(let j=0;j<k;j++){const u=(j+0.5)/k*e.L,ins=1.4,p=add2(add2(e.a,mul2(e.d,u)),mul2(e.o,-ins+0.4));const h=hAt(p[0]-e.o[0]*0.4,p[1]-e.o[1]*0.4);if(h==null)continue;const dp=(1.45+0.42)/tan,hb=hAt(p[0]-e.o[0]*(dp+0.3),p[1]-e.o[1]*(dp+0.3));if(hb==null||hb<h-0.15+1.86)continue;dormer(out,C,b,R,e,p,h-0.15,1.3,1.45,dp-0.35,mat,col)}}
    else if(dep>3.4&&r.chance(0.5)){const k=r.int(1,Math.max(1,Math.floor(e.L/4)));for(let j=0;j<k;j++){const u=r.range(0.12,0.88)*e.L,ins=r.range(1.6,Math.max(1.7,dep*0.7)),p=add2(add2(e.a,mul2(e.d,u)),mul2(e.o,-ins));const h=hAt(p[0],p[1]);if(h==null)continue;const nn=[-e.d[1],e.d[0]];if(Math.abs(h-Y(dot2(sub2(p,Q[f.e]),nn)))>0.05)continue;const yaw=-Math.atan2(e.d[1],e.d[0]);inst(C,'velux',LOD.mid,p[0],h+0.03,p[1],yaw,0.8,0.1,1.2,Math.atan(tan),[0.25,0.26,0.27],M.metal)}}}
  if(fine&&r.chance(0.55)){const c=b.c,h=hAt(c[0],c[1]);if(h!=null)inst(C,'antenna',LOD.mid,c[0]+r.range(-1,1),h,c[1]+r.range(-1,1),r()*6,1,r.range(1.8,3),1,0,[0.4,0.4,0.4],M.metal)}
}
// слуховое окно: коробка с окном на фасаде и своей кровлей
function dormer(out,C,b,R,e,p,y,w,h,dep,mat,col){const o=e.o,d=e.d,a=add2(p,mul2(d,-w/2)),c=add2(p,mul2(d,w/2)),back=(q)=>add2(q,mul2(o,-dep)),A=back(a),B2=back(c);
  if(b.dorm==null){const row=[w,0,h,hash2(b.seed,9)*90000|0,h,h,1,0.02,R.wall[0],R.wall[1],R.wall[2],M.plaster,R.trim[0],R.trim[1],R.trim[2],B.win|B.back,0,0,0,M.plaster,w*0.62,h*0.66,h*0.17,0.08,0,1,0,0.09,pk(R.frame),pk(R.shut),0,pkc(R.wall)];b.dorm=out.wallRow(row)}
  const W=C.W,k=W.n;const nn=[o[0],o[1]];// uv считаются от низа окна
  wallQuad(C,a,c,y,y+h,0,w,nn,b.dorm);const F=W.F.a,b0=(k)*5;for(let i=0;i<4;i++)F[b0+i*5+4]-=y;
  const S=C.S,rh=w*0.32,y1=y+h,ri=add2(p,mul2(o,0.12)),rb=add2(p,mul2(o,-dep-0.5)),ea=add2(add2(a,mul2(d,-0.1)),mul2(o,0.12)),ec=add2(add2(c,mul2(d,0.1)),mul2(o,0.12)),ba=add2(ea,mul2(o,-dep-0.6)),bc=add2(ec,mul2(o,-dep-0.6)),v=(q,yy)=>[q[0],yy,q[1]],uv=(z)=>[z[0]*d[0]+z[2]*d[1],z[1]+z[0]*o[0]+z[2]*o[1]];
  face(S,[v(c,y),v(B2,y),v(B2,y1),v(c,y1)],(z)=>[z[0]*o[0]+z[2]*o[1],z[1]],M.metal,mul3(col,0.9));face(S,[v(A,y),v(a,y),v(a,y1),v(A,y1)],(z)=>[z[0]*o[0]+z[2]*o[1],z[1]],M.metal,mul3(col,0.9));
  face(S,[v(a,y1),v(c,y1),v(ri,y1+rh)].map((z,i)=>i<2?z:v(p,y1+rh*0.92)),uv,M.plaster,R.trim);
  face(S,[v(ec,y1-0.06),v(bc,y1-0.06),v(rb,y1+rh),v(ri,y1+rh)],(z)=>[z[0]*o[0]+z[2]*o[1],z[0]*d[0]+z[2]*d[1]],mat===M.tiles?M.tiles:M.metal,col);face(S,[v(ba,y1-0.06),v(ea,y1-0.06),v(ri,y1+rh),v(rb,y1+rh)],(z)=>[z[0]*o[0]+z[2]*o[1],-(z[0]*d[0]+z[2]*d[1])],mat===M.tiles?M.tiles:M.metal,col)}

function flatRoof(out,C,b,R,E,top,fine){const P=b.P,S=C.S,r=R.r,n=P.length,th=0.26,In=offset(P,-th),Ot=offset(P,0.05),yr=top-Math.max(R.par,0.3),cop=mul3(R.trim,0.86),light=r.chance(0.55),rc=light?mul3([0.52,0.51,0.49],r.range(0.8,1.15)):mul3([0.17,0.165,0.16],r.range(0.8,1.4)),rm=r.chance(0.25)?M.gravel:M.membrane;
  if(!simple(In)){const T=triangulate(P);tris(S,T.pts,T.idx,top,rm,rc);return}
  const T=triangulate(In);tris(S,T.pts,T.idx,yr,rm,rc,0,0);
  for(let i=0;i<n;i++){const j=(i+1)%n,L=E[i].L,o=E[i].o;quad(S,[Ot[i][0],top,Ot[i][1]],[Ot[j][0],top,Ot[j][1]],[In[j][0],top,In[j][1]],[In[i][0],top,In[i][1]],[0,0],[L,0],[L,0.3],[0,0.3],M.concrete,cop,0,0,[0,1,0]);
    quad(S,[Ot[i][0],top-0.09,Ot[i][1]],[Ot[j][0],top-0.09,Ot[j][1]],[Ot[j][0],top,Ot[j][1]],[Ot[i][0],top,Ot[i][1]],[0,0],[L,0],[L,0.09],[0,0.09],M.concrete,cop,0,0,[o[0],0,o[1]]);
    quad(S,[In[j][0],yr,In[j][1]],[In[i][0],yr,In[i][1]],[In[i][0],top,In[i][1]],[In[j][0],top,In[j][1]],[0,0],[L,0],[L,R.par],[0,R.par],M.plaster,mul3(R.wall,0.8),0,0,[-o[0],0,-o[1]])}
  b.roofH=0;
  // надстройки: ставим, пока есть место
  const bb=bbox2(P),ar=Math.abs(area2(P)),used=[];const ax=E.reduce((m,e)=>e.L>m.L?e:m,E[0]),yaw=-Math.atan2(ax.d[1],ax.d[0]);
  const place=(rad,tr)=>{for(let k=0;k<(tr||14);k++){const p=[r.range(bb[0],bb[2]),r.range(bb[1],bb[3])];if(!pip(p,P)||polyDist(p,P)<rad+0.35)continue;if(used.some((u)=>len2(sub2(u[0],p))<u[1]+rad))continue;used.push([p,rad]);return p}return null};
  const LM=fine?LOD.mid:LOD.far,wl=mul3(R.wall,0.92);
  if(ar>70){const p=place(2.2);if(p){const h=2.7,w=r.range(2.8,4),d=r.range(2.6,3.4);inst(C,'box',LOD.far,p[0],yr+h/2,p[1],yaw,w,h,d,0,wl,M.plaster);inst(C,'box',LOD.far,p[0],yr+h+0.07,p[1],yaw,w+0.3,0.14,d+0.3,0,cop,M.concrete);if(fine){const f=[Math.cos(yaw),-Math.sin(yaw)],g=[Math.sin(yaw),Math.cos(yaw)];inst(C,'box',LOD.mid,p[0]+g[0]*d/2,yr+1.05,p[1]+g[1]*d/2,yaw,0.95,2.1,0.08,0,rgb('#6E7378'),M.metal);if(r.chance(0.6))inst(C,'antenna',LOD.mid,p[0]+f[0]*w*0.3,yr+h,p[1]+f[1]*w*0.3,r()*6,1,r.range(2,4),1,0,[0.42,0.42,0.42],M.metal);if(r.chance(0.5))inst(C,'dish',LOD.mid,p[0]-f[0]*w*0.35,yr+h+0.1,p[1]-f[1]*w*0.35,r()*6,0.9,0.9,0.9,0,[0.75,0.75,0.74],M.metal)}}}
  if(!fine)return;
  const k=clamp(Math.round(ar/60),1,9);for(let i=0;i<k;i++){const t=r();if(t<0.34){const p=place(0.8,8);if(p){const m=r.int(1,3);for(let j=0;j<m;j++)inst(C,'acbig',LOD.mid,p[0]+Math.cos(yaw)*j*1.15,yr,p[1]-Math.sin(yaw)*j*1.15,yaw+(r.chance(0.5)?0:Math.PI),1,1,1,0,[0.72,0.72,0.70],M.metal)}}
    else if(t<0.62){const p=place(0.3,8);if(p)inst(C,'vent',LOD.mid,p[0],yr,p[1],r()*6,1,r.range(0.8,1.3),1,0,[0.5,0.5,0.5],M.metal)}
    else if(t<0.76){const p=place(0.9,8);if(p){inst(C,'box',LOD.mid,p[0],yr+0.2,p[1],yaw,1.6,0.4,1.2,0,[0.55,0.55,0.54],M.metal);inst(C,'box',LOD.mid,p[0],yr+0.42,p[1],yaw,1.4,0.06,1.0,0,[0.05,0.07,0.09],200)}}
    else if(t<0.9){const p=place(0.7,8);if(p){const h=r.range(1.2,2);inst(C,'box',LOD.far,p[0],yr+h/2,p[1],yaw,r.range(0.7,1.3),h,0.55,0,rgb('#8F5A46'),M.brick);inst(C,'box',LOD.mid,p[0],yr+h+0.05,p[1],yaw,1.2,0.1,0.7,0,cop,M.concrete)}}
    else{const p=place(0.5,8);if(p)inst(C,'dish',LOD.mid,p[0],yr+0.3,p[1],r()*6,1,1,1,0,[0.75,0.75,0.74],M.metal)}}}

// вывески по роду торговли: 0 — полки с товаром, 1 — кафе, 2 — одежда, 3 — пекарня и съестное
const SHOPS=[[1,2,5,10,11,17,18,19,22,23,26,30,31,32,34,39,40,41,42,43,47],[3,6,7,8,15,20,21,24,25,36,37],[12,13,16,27,28,33,44],[0,4,9,14,29,35,38,45,46]];
export const FLOWER=['#E3B23C','#D9A02C','#C9483A','#D77A93','#E8E1CF','#B0476E','#E08A3A'];
// выступающие детали уличного фасада
function details(out,C,b,R,e,seed){const r=rng(seed),W=R.w,N=R.N,yaw=-Math.atan2(e.d[1],e.d[0]),at=(u,o)=>add2(add2(e.a,mul2(e.d,u)),mul2(e.o,o)),bx=(l,u,y,o,w,h,d,c,m,x)=>{const p=at(u,o);inst(C,'box',l,p[0],y,p[1],yaw,w,h,d,0,c,m==null?M.plaster:m,x)};
  const T=R.trim,bay=(k)=>e.mg+(k+0.5)*e.bw,cl=R.kind==='classic'||R.kind==='grand';
  // эркеры
  const erk=new Set();if(N>=4&&(R.kind==='interwar'||R.kind==='classic')&&e.nb>=3&&r.chance(R.kind==='interwar'?0.42:0.22)){const c=e.nb>=5&&r.chance(0.5)?[0,e.nb-1]:[Math.floor(e.nb/2)];const pj=0.95,y0=R.gh,y1=r.chance(0.5)?R.H:R.H-R.fh;for(const k of c){erk.add(k);const u=bay(k),w=e.bw*0.94,p0=at(u-w/2,0),p1=at(u-w/2,pj),p2=at(u+w/2,pj),p3=at(u+w/2,0);
      const row=(L,nb)=>out.wallRow([L,0,y1,seed+k*31+nb,R.gh,R.fh,nb,0.05,R.wall[0],R.wall[1],R.wall[2],R.mat,T[0],T[1],T[2],B.win|(W.bits&(B.shutterBox)),0,0,0,R.mat,Math.min(W.w*1.05,L*0.72),W.h,W.sill,W.dep,W.arch,L<1.5?0:W.mull,W.tr,W.sur,pk(R.frame),pk(R.shut),0,pkc(R.plinth)]);
      wallQuad(C,p1,p2,y0,y1,0,w,e.o,row(w,1));wallQuad(C,p0,p1,y0,y1,0,pj,[-e.d[0],-e.d[1]],row(pj,0));wallQuad(C,p2,p3,y0,y1,0,pj,e.d,row(pj,0));
      const mm=at(u,pj/2);inst(C,'box',LOD.far,mm[0],y0-0.1,mm[1],yaw,w+0.1,0.24,pj+0.08,0,T,M.plaster);inst(C,'box',LOD.far,mm[0],y1+0.06,mm[1],yaw,w+0.16,0.16,pj+0.12,0,T,M.plaster);if(y1<R.H-1&&true){const q=at(u,pj);inst(C,'rail',LOD.mid,q[0],y1+0.14,q[1],yaw,w,0.95,1,0,[0.06,0.06,0.065],0,r.int(0,2));}}}
  const own=(k)=>erk.has(k);
  // окна: подоконники, наличники, сандрики
  if(W.sur>0||W.sill>0.6)for(let f=1;f<N;f++)for(let k=0;k<e.nb;k++){if(own(k))continue;const u=bay(k),yb=R.gh+(f-1)*R.fh,bal=(e.bal>>k)&1,sl=yb+W.sill,tp=sl+W.h,hw=W.w/2;if(!bal)bx(LOD.fine,u,sl-0.05,0.08,W.w+W.sur*2+0.12,0.10,0.24,T);
      if(cl||R.kind==='brick'){const s=W.sur;if(!W.arch){bx(LOD.fine,u-hw-s/2,(sl+tp)/2,0.025,s,W.h,0.05,T);bx(LOD.fine,u+hw+s/2,(sl+tp)/2,0.025,s,W.h,0.05,T);bx(LOD.fine,u,tp+s/2,0.03,W.w+2*s,s,0.06,T)}
        const hood=W.hood&&f<N-1||W.hood&&N<=3;if(hood){const y=tp+s+0.16;bx(LOD.fine,u,y-0.06,0.07,W.w+s*2+0.1,0.10,0.14,T);bx(LOD.fine,u,y+0.03,0.12,W.w+s*2+0.34,0.09,0.24,T);const ped=(f===1)&&(!(W.bits&B.hoodAlt)||k%2===0);if(ped){const p=at(u,0.10);inst(C,'prism',LOD.fine,p[0],y+0.075,p[1],yaw,W.w+s*2+0.34,0.42,0.2,0,T,M.plaster)}for(const g of [-1,1])bx(LOD.fine,u+g*(hw+s*0.6),y-0.24,0.07,0.12,0.32,0.13,T)}
        else if(W.arch||R.kind==='brick')bx(LOD.fine,u,tp+0.11,0.05,0.2,0.36,0.1,T)}}
  // ящики с цветами на подоконниках
  if(R.kind!=='panel'&&R.kind!=='office'&&R.kind!=='hall'){const q=rng(seed*3+1);if(q.chance(0.30)){const col=rgb(q.pick(FLOWER));for(let f=1;f<Math.min(N,4);f++)for(let k=0;k<e.nb;k++){if(own(k)||((e.bal>>k)&1)||!q.chance(0.55))continue;const u=bay(k),y=R.gh+(f-1)*R.fh+W.sill,w=W.w*0.86,p=at(u,0.17);bx(LOD.fine,u,y+0.09,0.17,w,0.17,0.19,[0.10,0.062,0.036],M.wood);inst(C,'flower',LOD.fine,p[0],y+0.17,p[1],yaw,w*0.46,0.17,0.15,0,col,3)}}}
  // сухарики под карнизом
  if(cl){const st=R.kind==='grand'?0.62:0.46,k=Math.floor((e.L-0.3)/st),y=R.H-(R.kind==='grand'?0.44:0.38);for(let i=0;i<k;i++)bx(LOD.fine,(i+0.5)*(e.L-0.3)/k+0.15,y,R.kind==='grand'?0.34:0.27,st*0.42,0.17,R.kind==='grand'?0.36:0.28,T)}
  // пилястры
  if(W.bits&B.pilaster)for(let k=0;k<=e.nb;k++){const u=clamp(e.mg+k*e.bw,0.3,e.L-0.3),y0=R.gh+0.14,y1=R.H-0.95;bx(LOD.mid,u,(y0+y1)/2,0.04,0.42,y1-y0,0.1,T);bx(LOD.mid,u,y1-0.16,0.07,0.56,0.32,0.16,T);bx(LOD.mid,u,y0+0.14,0.06,0.54,0.28,0.14,T)}
  // балконы
  const iron=r.chance(0.8)?[0.035,0.036,0.038]:mul3(rgb('#3E5548'),0.8),rk=cl?r.int(0,1):R.kind==='panel'?3:2;
  for(let k=0;k<e.nb&&k<20;k++){if(!((e.bal>>k)&1)||own(k))continue;for(let f=1;f<N;f++){if(f===N-1&&N>4&&cl&&r.chance(0.5))continue;const y=R.gh+(f-1)*R.fh+0.02,u=bay(k),w=Math.min(e.bw*0.92,cl?2.3:3.3),d=cl?0.95:1.15,m=at(u,d/2);inst(C,'box',LOD.far,m[0],y-0.07,m[1],yaw,w,0.15,d,0,mul3(T,0.92),M.concrete);if(cl)for(const g of [-1,1])bx(LOD.fine,u+g*w*0.36,y-0.34,0.28,0.18,0.42,0.56,T);
      const solid=rk===3;const q=at(u,d-0.03);inst(C,solid?'box':'rail',LOD.mid,q[0],solid?y+0.5:y,q[1],yaw,w,solid?0.95:1.02,solid?0.08:1,0,solid?mix3(R.wall,T,0.5):iron,solid?M.plaster:0,rk);for(const g of [-1,1]){const s=at(u+g*(w/2-0.02),d/2);inst(C,solid?'box':'rail',LOD.mid,s[0],solid?y+0.5:y,s[1],yaw+Math.PI/2,d,solid?0.95:1.02,solid?0.08:1,0,solid?mix3(R.wall,T,0.5):iron,solid?M.plaster:0,rk)}
      if(r.chance(0.3)){for(let j=0;j<3;j++)if(r.chance(0.7)){const s=at(u+r.range(-0.4,0.4)*w,d-0.2);inst(C,'plant',LOD.fine,s[0],y+0.02,s[1],r()*6,0.36,r.range(0.4,0.8),0.36,0,mix3([0.05,0.12,0.03],[0.12,0.16,0.04],r()),0,r.int(0,3))}}}}
  // кондиционеры
  for(let f=1;f<N;f++)for(let k=0;k<e.nb;k++)if(!own(k)&&!((e.bal>>k)&1)&&r.chance(cl?0.05:0.13)){const p=at(bay(k)+(r.chance(0.5)?-1:1)*(W.w/2+0.55),0.22);inst(C,'ac',LOD.fine,p[0],R.gh+(f-1)*R.fh+W.sill-0.75,p[1],yaw,1,1,1,0,[0.74,0.73,0.70],M.metal)}
  // первый этаж: вывески, маркизы, крыльцо
  const yS=Math.min(R.gh-0.62,3.72);for(const[a,z,ty,lb]of e.runs){const u0=e.mg+a*e.bw+0.12,u1=e.mg+(z+1)*e.bw-0.12,u=(u0+u1)/2,w=u1-u0,hu=r.pick(['#24303A','#5B2A2A','#2E4638','#E8E2D4','#3A2E26','#1F3550','#7A5A2E','#C9B79A','#46302E','#2B2B2D']),bg=rgb(hu),dark=(bg[0]+bg[1]+bg[2])/3<0.25,lab=(r.int(0,47),lb);
    bx(LOD.mid,u,yS,0.07,w,0.62,0.14,bg,M.wood);bx(LOD.mid,u,yS+0.35,0.12,w+0.1,0.08,0.26,mul3(bg,0.85),M.wood);const p=at(u,0.155);const tw=Math.min(w*0.86,3.4);inst(C,'label',LOD.mid,p[0],yS-0.21,p[1],yaw,tw,tw/8*1.0,1,0,dark?rgb('#F0E3C2'):rgb('#2A2622'),201,lab);b.shops=(b.shops||0)+1;
    const t=r();if(t<0.42){const c=rgb(r.pick(['#965046','#3C6152','#D9CBA8','#46607F','#7E434A','#B99259','#E6E0D2'])),d=r.range(1.1,1.7),q=at(u,0.14+d/2*0.92);inst(C,'awning',LOD.mid,at(u,0.14)[0],yS-0.36,at(u,0.14)[1],yaw,w,0.55,d,0,c,M.fabric,r.chance(0.45)?1:0)}
    else if(t<0.6){const s=at(u1-0.1,0.55);inst(C,'box',LOD.mid,s[0],yS+0.1,s[1],yaw+Math.PI/2,0.9,0.6,0.07,0,bg,M.metal);inst(C,'label',LOD.fine,s[0]-e.d[0]*0.04,yS-0.02,s[1]-e.d[1]*0.04,yaw+Math.PI/2,0.8,0.18,1,0,dark?rgb('#F0E3C2'):rgb('#2A2622'),201,lab);inst(C,'label',LOD.fine,s[0]+e.d[0]*0.04,yS-0.02,s[1]+e.d[1]*0.04,yaw-Math.PI/2,0.8,0.18,1,0,dark?rgb('#F0E3C2'):rgb('#2A2622'),201,lab)}
    b.fronts=b.fronts||[];b.fronts.push({u,w,e,ty,lab,awn:t<0.42});
    if(t>=0.42&&w>2.2&&r.chance(0.5)){const n=w>4?3:2;for(let j=0;j<n;j++){const q=at(u+((j+0.5)/n-0.5)*w*0.9,0.14);inst(C,'signlamp',LOD.fine,q[0],yS+0.40,q[1],yaw,1,1,1,0,dark?[0.045,0.046,0.05]:[0.09,0.085,0.075],205)}}}
  for(let k=0;k<e.nb&&k<12;k++){const g=Math.floor(e.g/Math.pow(4,k))%4;if(g<2)continue;const u=bay(k),p=at(u,0.3);if(g===2){(b.doors=b.doors||[]).push({u,e});if(!e.tight)inst(C,'box',LOD.mid,p[0],0.2,p[1],yaw,2.2,0.12,0.6,0,[0.42,0.41,0.39],M.concrete);bx(LOD.mid,u-1.22,1.62,0.05,0.24,3.1,0.1,T);bx(LOD.mid,u+1.22,1.62,0.05,0.24,3.1,0.1,T);bx(LOD.mid,u,3.3,0.08,2.95,0.26,0.18,T);bx(LOD.mid,u,3.48,0.14,3.15,0.1,0.32,T);const l=at(u+1.55,0.16);inst(C,'walllamp',LOD.fine,l[0],2.5,l[1],yaw,1,1,1,0,[0.05,0.05,0.05],M.metal)}
    const hn=at(u-1.55,0.03);inst(C,'plate',LOD.fine,hn[0],2.35,hn[1],yaw,0.34,0.24,1,0,[0.03,0.06,0.18],202,1+(seed%89))}
  // водосточная труба и табличка улицы
  const du=0.14,dp=at(du,0.1);inst(C,'pipe',LOD.mid,dp[0],R.H/2-0.3,dp[1],0,0.11,R.H-0.7,0.11,0,r.chance(0.5)?[0.36,0.37,0.38]:mul3(R.wall,0.8),M.metal);
  if(b.street!=null&&e.L>4&&r.chance(0.5)){const s=at(0.95,0.03);inst(C,'plate',LOD.fine,s[0],2.9,s[1],yaw,0.95,0.24,1,0,[0.03,0.05,0.16],203,b.street)}
}
function backDetails(C,b,R,e){const r=rng(b.seed*3+Math.round(e.L*100)),W=R.w,yaw=-Math.atan2(e.d[1],e.d[0]),at=(u,o)=>add2(add2(e.a,mul2(e.d,u)),mul2(e.o,o));for(let f=1;f<R.N;f++)for(let k=0;k<e.nb;k++){const u=e.mg+(k+0.5)*e.bw,y=R.gh+(f-1)*R.fh+W.sill;if(r.chance(0.12)){const p=at(u+W.w/2+0.5,0.22);inst(C,'ac',LOD.fine,p[0],y-0.6,p[1],yaw,1,1,1,0,[0.72,0.71,0.68],M.metal)}else if(r.chance(0.05)){const p=at(u-W.w/2-0.4,0.35);inst(C,'dish',LOD.fine,p[0],y+0.6,p[1],yaw,0.8,0.8,0.8,0,[0.75,0.75,0.74],M.metal)}const p=at(u,0.07);inst(C,'box',LOD.fine,p[0],y-0.05,p[1],yaw,W.w+0.2,0.08,0.2,0,mul3(R.trim,0.8),M.concrete)}
  const dp=at(0.2,0.1);inst(C,'pipe',LOD.fine,dp[0],R.H/2-0.2,dp[1],0,0.11,R.H-0.5,0.11,0,[0.34,0.35,0.36],M.metal)}
