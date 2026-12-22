/*
 * Проверка построения города без видеокарты: Дорчол, случайные сети с
 * участками и пустое поле.
 *   node prototypes/shared/tests/town.mjs [число случайных сетей, по умолчанию 12]
 * Проверяет: в сетке нет NaN и ссылок на несуществующие вершины, материалы и
 * копии деталей на месте, дома не потерялись, машины не застревают и не
 * наезжают друг на друга. Код выхода 1, если что-то не так.
 */
import fs from 'node:fs';
import {buildTown} from '../city-hd/town.mjs';
import {Life} from '../city-hd/life.mjs';
import {rng} from '../city-hd/core.mjs';
const bad=[],ok=(c,m)=>{if(!c)bad.push(m)},run=(d,o)=>{const g=buildTown(d,o||{});let r;while(!(r=g.next()).done);return r.value};
function mesh(T,name){let v=0,t=0,n=0;for(const m of T.out.g)for(const c of m.values()){for(const k of ['W','S','D','F']){const q=c[k];if(!q||!q.n)continue;const F=q.F.a,X=q.X.a;for(let i=0;i<q.n*5;i++)if(!Number.isFinite(F[i])){bad.push(name+': не число в сетке '+k);break}for(let i=0;i<q.X.n;i++)if(X[i]>=q.n){bad.push(name+': битый индекс '+k);break}v+=q.n;t+=q.X.n/3}for(const k in c.I){const I=c.I[k],F=I.F.a;for(let i=0;i<I.n*8;i++)if(!Number.isFinite(F[i])){bad.push(name+': не число в копии '+I.mesh);break}n+=I.n}}return {вершин:v,треугольников:Math.round(t),копий:n}}
function traffic(T,name,sec){const L=new Life(T,{seed:3}),cars=L.cars;let hit=0;const s0=cars.map((c)=>c.dist);for(let t=0;t<sec;t+=0.05){L.step(0.05);if(Math.round(t*20)%20===0)for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)if(Math.hypot(cars[i].x-cars[j].x,cars[i].z-cars[j].z)<1.2)hit++}
  const go=cars.map((c,i)=>c.dist-s0[i]).sort((a,b)=>a-b);ok(hit<=cars.length*0.1,name+': наездов '+hit);if(cars.length>4)ok(go[Math.floor(go.length/2)]>sec*0.8,name+': машины стоят, медиана пути '+go[Math.floor(go.length/2)].toFixed(0)+' м');return {машин:cars.length,медиана_пути:go.length?Math.round(go[Math.floor(go.length/2)]):0,наездов:hit}}
const t0=Date.now(),B=new URL('../../road-editor/scenes/',import.meta.url),j=JSON.parse(fs.readFileSync(new URL('dorcol.scene.json',B))),N=j.nodes;
{const d={cell:16,roadHalfWidth:j.roadHalfWidth,segments:j.segs.map(([a,b],i)=>({a:N[a],b:N[b],name:j.segNames[i]})),nodes:N,buildings:j.buildings.map(([f,n],i)=>{const o=[];for(let k=0;k<f.length;k+=2)o.push([f[k],f[k+1]]);return {outline:o,floors:n,style:i%8,type:'res'}})};const T=run(d,{trees:1});ok(T.houses.length>=j.buildings.length-3,'Дорчол: домов '+T.houses.length+' из '+j.buildings.length);console.log('Дорчол: домов',T.houses.length,mesh(T,'Дорчол'),traffic(T,'Дорчол',60))}
{const T=run({cell:16,roadHalfWidth:16,segments:[],buildings:[]});console.log('пустое поле',mesh(T,'поле'))}
const nets=+process.argv[2]||12;let sum=0;
for(let q=1;q<=nets;q++){// случайная решётка с наклоном, дырами и тупиками; дома вдоль улиц, часть невалидные
  const r=rng(q*131+7),n=3+Math.floor(r()*3),st=r.range(300,520),sk=r.range(-0.5,0.5),P=[],segs=[];for(let a=0;a<n;a++)for(let b=0;b<n;b++)P.push([a*st+b*st*sk+r.range(-40,40),b*st+r.range(-40,40)]);for(let a=0;a<n;a++)for(let b=0;b<n;b++){if(a+1<n&&r()<0.85)segs.push([a*n+b,a*n+n+b]);if(b+1<n&&r()<0.85)segs.push([a*n+b,a*n+b+1])}
  const W=16,bl=[];for(const[a,b]of segs){const A=P[a],D=P[b],L=Math.hypot(D[0]-A[0],D[1]-A[1]),d=[(D[0]-A[0])/L,(D[1]-A[1])/L];for(const g of [-1,1]){const o=[-d[1]*g,d[0]*g];for(let u=70;u<L-120;){const w=32+16*Math.floor(r()*4),h=32+16*Math.floor(r()*3),at=(x,y)=>[A[0]+d[0]*x+o[0]*(W+y),A[1]+d[1]*x+o[1]*(W+y)];if(r()<0.8)bl.push({outline:[at(u,0),at(u+w,0),at(u+w,h),at(u,h)],floors:1+Math.floor(r()*9),style:Math.floor(r()*8),type:r.pick(['res','com','work']),bad:r()<0.05});u+=w+(r()<0.5?0:16)}}}
  const T=run({cell:16,roadHalfWidth:W,segments:segs.map(([a,b])=>({a:P[a],b:P[b]})),nodes:P,buildings:bl});ok(T.houses.length===bl.length,'сеть '+q+': домов '+T.houses.length+' из '+bl.length);const m=mesh(T,'сеть '+q);sum+=m.треугольников;traffic(T,'сеть '+q,30)}
console.log('случайных сетей',nets,'— треугольников',sum);console.log(bad.length?'ПЛОХО:\n'+bad.slice(0,20).join('\n'):'ошибок нет',((Date.now()-t0)/1000).toFixed(1)+' с');process.exit(bad.length?1:0);
