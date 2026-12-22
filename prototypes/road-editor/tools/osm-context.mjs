/*
 * Окружение сцены из OpenStreetMap: дома, улицы, реки, парки, деревья,
 * трамвайные пути и крепостные стены вокруг основного района.
 *
 *   node osm-context.mjs <папка с *.osm> ../scenes/dorcol.scene.json ../scenes/dorcol.context.json
 *
 * *.osm — ответы https://www.openstreetmap.org/api/0.6/map?bbox=… (данные ©
 * участники OpenStreetMap, ODbL). Проекция та же, что у сцены: x вправо, y вниз,
 * начало 20.4600 / 44.8210. В файле — целые дециметры; точки контуров разностями.
 */
import fs from 'fs';import path from 'path';
import {RoadField,area2,pip,rdp,centroid,clean,simple,segDist,polyDist} from '../../shared/city-hd/geom.mjs';
import {hash2,len2,sub2} from '../../shared/city-hd/core.mjs';
const [dir,sceneF,outF]=process.argv.slice(2),LON=20.46,LAT=44.821,KX=Math.cos(LAT*Math.PI/180)*111320,KY=110540;
const N=new Map(),W=new Map(),R=new Map(),tags=(s)=>{const t={};for(const m of s.matchAll(/<tag k="([^"]*)" v="([^"]*)"/g))t[m[1]]=m[2];return t};
for(const f of fs.readdirSync(dir).filter((f)=>f.endsWith('.osm'))){const s=fs.readFileSync(path.join(dir,f),'utf8');
  for(const m of s.matchAll(/<node id="(\d+)"[^>]*? lat="([-\d.]+)" lon="([-\d.]+)"[^>]*?(\/>|>([\s\S]*?)<\/node>)/g))if(!N.has(m[1]))N.set(m[1],{p:[(+m[3]-LON)*KX,-(+m[2]-LAT)*KY],t:m[5]?tags(m[5]):{}});
  for(const m of s.matchAll(/<way id="(\d+)"[^>]*?>([\s\S]*?)<\/way>/g))if(!W.has(m[1]))W.set(m[1],{n:[...m[2].matchAll(/<nd ref="(\d+)"/g)].map((x)=>x[1]),t:tags(m[2])});
  for(const m of s.matchAll(/<relation id="(\d+)"[^>]*?>([\s\S]*?)<\/relation>/g))if(!R.has(m[1]))R.set(m[1],{m:[...m[2].matchAll(/<member type="(\w+)" ref="(\d+)" role="(\w*)"/g)].map((x)=>[x[1],x[2],x[3]]),t:tags(m[2])})}
const pts=(w)=>w.n.map((i)=>N.get(i)).filter(Boolean).map((n)=>n.p),closed=(w)=>w.n.length>3&&w.n[0]===w.n[w.n.length-1];
const B=[-1540,-1840,1960,1400];// область, покрытая выгрузкой (м)
const inB=(p,m)=>p[0]>B[0]-(m||0)&&p[0]<B[2]+(m||0)&&p[1]>B[1]-(m||0)&&p[1]<B[3]+(m||0);
// основная сцена
const sc=JSON.parse(fs.readFileSync(sceneF,'utf8')),K=sc.metersPerCell/16,HW=sc.roadHalfWidth*K,main=sc.segs.map(([a,b])=>({a:sc.nodes[a].map((v)=>v*K),b:sc.nodes[b].map((v)=>v*K),w:HW}));
const MB=sc.buildings.map(([f])=>{const o=[];for(let i=0;i<f.length;i+=2)o.push([f[i]*K,f[i+1]*K]);return o}),MC=MB.map(centroid);
const loops=new RoadField(main,24).contours(2).filter((P)=>area2(P)<0).map((P)=>P.slice().reverse()),inMain=(p)=>loops.some((L)=>pip(p,L));
const mf=new RoadField(main,24);
// дома
const out={attribution:'© участники OpenStreetMap, ODbL',unit:0.1,b:[],s:[],w:[],p:[],t:[],r:[],f:[]},q=(v)=>Math.round(v*10),flat=(P)=>{const o=[];let x=0,y=0;P.forEach((p,i)=>{const a=q(p[0]),b=q(p[1]);o.push(a-x,b-y);x=a;y=b});return o};
const bl=[];const addB=(P,t)=>{P=P.slice();if(len2(sub2(P[0],P[P.length-1]))<0.01)P.pop();P=rdp(P,0.22);if(P.length<3)return;P=clean(P,0.3);const a=area2(P);if(a<14||!simple(P))return;const c=centroid(P);if(!inB(c))return;for(let i=0;i<MB.length;i++)if(Math.abs(MC[i][0]-c[0])<60&&Math.abs(MC[i][1]-c[1])<60&&(pip(c,MB[i])||pip(MC[i],P)))return;if(mf.at(c[0],c[1])<-1)return;for(let i=0;i<P.length;i++){const n=P[(i+1)%P.length],L=len2(sub2(n,P[i]));for(let u=0;u<L;u+=2)if(mf.at(P[i][0]+(n[0]-P[i][0])*u/L,P[i][1]+(n[1]-P[i][1])*u/L)<-1.6)return}// дом стоит на улице основной сцены
bl.push({P,a,c,l:parseFloat(t['building:levels'])||(parseFloat(t.height)?Math.max(1,Math.round(parseFloat(t.height)/3.3)):0),k:t.building})};
for(const w of W.values())if(w.t.building&&w.t.building!=='no'&&w.t.building!=='roof'&&closed(w)){const P=pts(w);if(P.length>=w.n.length-1)addB(P,w.t)}
for(const r of R.values())if(r.t.building&&r.t.type==='multipolygon'){// внешние кольца из кусков
  const parts=r.m.filter((m)=>m[0]==='way'&&m[2]!=='inner').map((m)=>W.get(m[1])).filter(Boolean).map((w)=>w.n.slice());while(parts.length){let c=parts.shift(),g=0;while(c[0]!==c[c.length-1]&&g++<50){const e=c[c.length-1],i=parts.findIndex((p)=>p[0]===e||p[p.length-1]===e);if(i<0)break;const p=parts.splice(i,1)[0];if(p[0]!==e)p.reverse();c=c.concat(p.slice(1))}if(c[0]===c[c.length-1])addB(c.map((i)=>N.get(i)).filter(Boolean).map((n)=>n.p),r.t)}}
// этажность неизвестных — по соседям
for(const b of bl){if(b.l)continue;const nb=bl.filter((o)=>o.l&&Math.abs(o.c[0]-b.c[0])<70&&Math.abs(o.c[1]-b.c[1])<70).map((o)=>o.l).sort((x,y)=>x-y);b.g=b.a<60||/garage|shed|kiosk|hut/.test(b.k)?1:Math.max(1,Math.min(5,nb.length?nb[nb.length>>1]:3))}
for(const b of bl)out.b.push([Math.min(30,Math.round(b.l||b.g)),...flat(b.P)]);
// улицы
const H={motorway:[10,8],trunk:[10,8],primary:[10,7.2],secondary:[9,6],tertiary:[8,5],residential:[6.8,4.3],unclassified:[6.5,4],living_street:[6,3.4],pedestrian:[5.5,0],service:[3.4,2.6]},near=(p,q2)=>{let m=12;for(const b of bl){if(Math.abs(b.c[0]-p[0])>90||Math.abs(b.c[1]-p[1])>90)continue;if(pip(p,b.P))return 0;m=Math.min(m,polyDist(p,b.P))}return m};
const seen=new Set();let ns=0;for(const w of W.values()){let k=(w.t.highway||'').replace('_link','');if(!H[k]||w.t.area==='yes'||w.t.tunnel==='yes'||closed(w)&&k==='pedestrian')continue;if(k==='service'&&(w.t.service==='parking_aisle'||w.t.service==='driveway'))continue;const br=w.t.bridge&&w.t.bridge!=='no'?1:0;let P=pts(w);if(P.length<2)continue;P=[P[0],...rdpOpen(P,0.7),P[P.length-1]];
  for(let i=0;i+1<P.length;i++){let a=P[i],b=P[i+1];const L=len2(sub2(b,a));if(L<0.5)continue;const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(!inB(m,40))continue;if(inMain(m)||mf.at(m[0],m[1])<1.5)continue;if(k==='service'&&Math.max(mf.at(a[0],a[1]),mf.at(b[0],b[1]))<6)continue;const key=[a,b].map((p)=>p.map(q).join()).sort().join('|');if(seen.has(key))continue;seen.add(key);
    let d=12;for(const t of [0.08,0.3,0.5,0.7,0.92])d=Math.min(d,near([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]));let[wd,cw]=H[k];const oneway=w.t.oneway==='yes';if(oneway&&wd>7){wd-=1.5;cw-=1.5}const w2=Math.max(k==='service'?2.4:3.4,Math.min(wd,d-0.1));cw=k==='pedestrian'?0:Math.min(cw,w2-(w2>5?1.4:0.7));out.s.push([Object.keys(H).indexOf(k)+(br?20:0),q(w2),q(cw),q(a[0]),q(a[1]),q(b[0])-q(a[0]),q(b[1])-q(a[1])]);ns++}}
function rdpOpen(P,e){const keep=[];const rec=(i,j)=>{let m=0,k=-1;for(let x=i+1;x<j;x++){const d=segDist(P[x],P[i],P[j]);if(d>m){m=d;k=x}}if(m>e){rec(i,k);keep.push(k);rec(k,j)}};rec(0,P.length-1);return keep.map((k)=>P[k])}
// вода: берега на сетке 4 м, заливка от осевых линий рек, контур обратно в многоугольники
{const c=4,x0=B[0]-60,y0=B[1]-60,nx=Math.ceil((B[2]-B[0]+120)/c),ny=Math.ceil((B[3]-B[1]+120)/c),G=new Uint8Array(nx*ny),line=(a,b,v)=>{const n=Math.ceil(len2(sub2(b,a))/(c*0.45))+1;for(let i=0;i<=n;i++){const x=Math.floor((a[0]+(b[0]-a[0])*i/n-x0)/c),y=Math.floor((a[1]+(b[1]-a[1])*i/n-y0)/c);if(x>=0&&y>=0&&x<nx&&y<ny)G[y*nx+x]=v}};
  const bank=new Set();for(const r of R.values())if(r.t.natural==='water'&&r.t.water==='river')for(const m of r.m)if(m[0]==='way'&&W.has(m[1]))bank.add(m[1]);for(const id of bank){const P=pts(W.get(id));for(let i=0;i+1<P.length;i++)line(P[i],P[i+1],1)}
  const st=[];for(const w of W.values())if(w.t.waterway==='river'){for(const p of pts(w)){const x=Math.floor((p[0]-x0)/c),y=Math.floor((p[1]-y0)/c);if(x>=0&&y>=0&&x<nx&&y<ny&&!G[y*nx+x]){G[y*nx+x]=2;st.push(y*nx+x)}}}
  while(st.length){const k=st.pop(),x=k%nx,y=(k/nx)|0;for(const[dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=nx||Y>=ny)continue;const j=Y*nx+X;if(!G[j]){G[j]=2;st.push(j)}}}
  // граница клеток: рёбра между водой и сушей
  const E=new Map(),wat=(x,y)=>x>=0&&y>=0&&x<nx&&y<ny&&G[y*nx+x]>=1&&(G[y*nx+x]===2||[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>{const X=x+a,Y=y+b;return X>=0&&Y>=0&&X<nx&&Y<ny&&G[Y*nx+X]===2}).length>1);
  const add=(a,b)=>{const k=a.join();if(!E.has(k))E.set(k,[]);E.get(k).push(b)};for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(wat(x,y)){if(!wat(x,y-1))add([x,y],[x+1,y]);if(!wat(x+1,y))add([x+1,y],[x+1,y+1]);if(!wat(x,y+1))add([x+1,y+1],[x,y+1]);if(!wat(x-1,y))add([x,y+1],[x,y])}
  const L=[];while(E.size){const k0=E.keys().next().value;let k=k0,P=[];while(E.has(k)){const l=E.get(k),n=l.pop();if(!l.length)E.delete(k);const[a,b]=k.split(',').map(Number);P.push([x0+a*c,y0+b*c]);k=n.join();if(k===k0)break}if(P.length>12)L.push(rdp(P,3.2))}
  const outs=L.filter((P)=>area2(P)>400),holes=L.filter((P)=>area2(P)<-400);for(const o of outs)out.w.push([flat(o),...holes.filter((h)=>pip(h[0],o)).map(flat)]);
  for(const w of W.values())if(w.t.natural==='water'&&closed(w)){const P=clean(rdp(pts(w).slice(0,-1),0.4));if(P.length>2&&area2(P)>60&&inB(P[0])&&simple(P))out.w.push([flat(P)])}}
// парки, деревья, рельсы, крепостные стены
const park=(t)=>/^(park|garden|pitch|playground)$/.test(t.leisure||'')||/^(grass|forest|cemetery|meadow|village_green|recreation_ground)$/.test(t.landuse||'')||/^(wood|scrub|grassland)$/.test(t.natural||'')||t.historic==='castle';
for(const w of W.values())if(park(w.t)&&closed(w)){const P=clean(rdp(pts(w).slice(0,-1),0.8));if(P.length>2&&area2(P)>220&&inB(P[0])&&simple(P)&&!inMain(centroid(P)))out.p.push([/forest|wood|scrub/.test((w.t.landuse||'')+(w.t.natural||''))?1:0,...flat(P)])}
let tr=[];for(const n of N.values())if(n.t.natural==='tree'&&inB(n.p))tr.push(n.p);for(const w of W.values())if(w.t.natural==='tree_row'){const P=pts(w);for(let i=0;i+1<P.length;i++){const L=len2(sub2(P[i+1],P[i]));for(let s=4;s<L;s+=8)tr.push([P[i][0]+(P[i+1][0]-P[i][0])*s/L,P[i][1]+(P[i+1][1]-P[i][1])*s/L])}}out.t=flat(tr);
for(const w of W.values())if(w.t.railway==='tram'){let P=pts(w).filter((p)=>inB(p,20));if(P.length>1)out.r.push(flat([P[0],...rdpOpen(P,0.12),P[P.length-1]]))}
for(const w of W.values())if(w.t.barrier==='city_wall'||w.t.historic==='citywalls'){const P=pts(w).filter((p)=>inB(p));if(P.length>1)out.f.push(flat([P[0],...rdpOpen(P,0.4),P[P.length-1]]))}
fs.writeFileSync(outF,JSON.stringify(out));console.log({дома:out.b.length,улицы:out.s.length,вода:out.w.map((w)=>w.length),парки:out.p.length,деревья:out.t.length/2,рельсы:out.r.length,стены:out.f.length,байт:fs.statSync(outF).size});
