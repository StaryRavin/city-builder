/*
 * Сборка геометрии по квадратам местности: видимое рисуется, остальное —
 * нет. Три потока: стены (W, с номером строки в таблице фасадов), прочие
 * поверхности (S) и повторяющиеся детали (I: один образец — много копий).
 */
import {Buf} from './core.mjs';
export const packN=(x,y,z)=>((Math.round(x*127)&255)|((Math.round(y*127)&255)<<8)|((Math.round(z*127)&255)<<16))>>>0;
export const packC=(c,a)=>((Math.round(Math.sqrt(Math.min(1,Math.max(0,c[0])))*255))|(Math.round(Math.sqrt(Math.min(1,Math.max(0,c[1])))*255)<<8)|(Math.round(Math.sqrt(Math.min(1,Math.max(0,c[2])))*255)<<16)|((a==null?255:a)<<24))>>>0;// корень вместо sRGB: в шейдере — квадрат
export const packB=(a,b,c,d)=>((a&255)|((b&255)<<8)|((c&255)<<16)|((d&255)<<24))>>>0;
export const LOD={fine:0,mid:1,far:2};
// клетки трёх уровней вложены друг в друга: мелочь хранится в мелких, крупное — в крупных
export const CELL=[80,160,320];
export class Out{
  constructor(){this.g=[new Map(),new Map(),new Map()];this.walls=new Buf(Float32Array,1<<16);this.nw=0}
  cell(l,x,z){const s=CELL[l],i=Math.floor(x/s),j=Math.floor(z/s),k=i*65536+j;let c=this.g[l].get(k);if(!c){this.g[l].set(k,c={l,i,j,y:0,W:mk(),S:mk(),D:mk(),F:mk(),I:{},up:null});const cx=(i+0.5)*s,cz=(j+0.5)*s;c.up=[0,1,2].map((q)=>q<=l?c:this.cell(q,cx,cz))}return c}
  at(x,z,l){return this.cell(l||0,x,z)}
  // строка таблицы фасадов: 32 числа
  wallRow(a){if(a.length!==32)throw new Error('строка фасада: '+a.length);this.walls.push(...a);return this.nw++}
}
function mk(){return {F:new Buf(Float32Array,256),U:new Buf(Uint32Array,128),X:new Buf(Uint32Array,128),n:0}}
const Y=(c,y)=>{if(y>c.y)c.y=y};
// четырёхугольник стены: a,b — низ слева направо, если смотреть снаружи
export function wallQuad(c,a,b,y0,y1,u0,u1,n,id){const w=c.W,k=w.n,nn=packN(n[0],0,n[1]);w.F.push(a[0],y0,a[1],u0,y0,b[0],y0,b[1],u1,y0,b[0],y1,b[1],u1,y1,a[0],y1,a[1],u0,y1);for(let i=0;i<4;i++)w.U.push(nn,id);w.X.push(k,k+1,k+2,k,k+2,k+3);w.n+=4;Y(c,y1)}
export function wallPoly(c,P,n,id,a,d){const w=c.W,k=w.n,nn=packN(n[0],0,n[1]);for(const p of P){w.F.push(p[0],p[1],p[2],(p[0]-a[0])*d[0]+(p[2]-a[1])*d[1],p[1]);w.U.push(nn,id);Y(c,p[1])}for(let i=1;i<P.length-1;i++)w.X.push(k,k+i,k+i+1);w.n+=P.length}
// плоская грань из точек [x,y,z] с развёрткой uv(p) в метрах
export function face(S,P,uv,mat,col,flags,extra){if(P.length<3)return;let nx=0,ny=0,nz=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nz+=(a[0]-b[0])*(a[1]+b[1])}const l=Math.hypot(nx,ny,nz);if(l<1e-9)return;
  const k=S.n,N=packN(nx/l,ny/l,nz/l),C=packC(col),M=packB(mat,flags||0,extra||0,0);for(const p of P){const t=uv(p);S.F.push(p[0],p[1],p[2],t[0],t[1]);S.U.push(N,C,M)}for(let i=1;i<P.length-1;i++)S.X.push(k,k+i,k+i+1);S.n+=P.length}
export function tris(S,pts,idx,y,mat,col,flags,extra,uv){const k=S.n,N=packN(0,1,0),C=packC(col),M=packB(mat,flags||0,extra||0,0);for(const p of pts){const t=uv?uv(p):p;S.F.push(p[0],typeof y==='function'?y(p):y,p[1],t[0],t[1]);S.U.push(N,C,M)}for(let i=0;i<idx.length;i+=3)S.X.push(k+idx[i],k+idx[i+2],k+idx[i+1]);S.n+=pts.length}
export function quad(S,a,b,c,d,ua,ub,uc,ud,mat,col,flags,extra,n){let nx,ny,nz;if(n)[nx,ny,nz]=n;else{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];nx=uy*vz-uz*vy;ny=uz*vx-ux*vz;nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l}
  const k=S.n,N=packN(nx,ny,nz),C=packC(col),M=packB(mat,flags||0,extra||0,0),B=S.F,U=S.U,X=S.X;B.need(20);const f=B.a,o=B.n;f[o]=a[0];f[o+1]=a[1];f[o+2]=a[2];f[o+3]=ua[0];f[o+4]=ua[1];f[o+5]=b[0];f[o+6]=b[1];f[o+7]=b[2];f[o+8]=ub[0];f[o+9]=ub[1];f[o+10]=c[0];f[o+11]=c[1];f[o+12]=c[2];f[o+13]=uc[0];f[o+14]=uc[1];f[o+15]=d[0];f[o+16]=d[1];f[o+17]=d[2];f[o+18]=ud[0];f[o+19]=ud[1];B.n+=20;
  U.need(12);const u=U.a;let q=U.n;for(let i=0;i<4;i++){u[q++]=N;u[q++]=C;u[q++]=M}U.n=q;X.need(6);const x=X.a;q=X.n;x[q]=k;x[q+1]=k+1;x[q+2]=k+2;x[q+3]=k;x[q+4]=k+2;x[q+5]=k+3;X.n+=6;S.n+=4}
// копия детали: центр основания/центр, поворот, размер, наклон, цвет, материал
export function inst(ch,mesh,lod,x,y,z,yaw,sx,sy,sz,pitch,col,mat,extra,a3){const c=ch.up[lod],key=mesh+'/'+lod;let I=c.I[key];if(!I)I=c.I[key]={mesh,lod,F:new Buf(Float32Array,64),U:new Buf(Uint32Array,16),n:0};const B=I.F;B.need(8);const f=B.a,o=B.n;f[o]=x;f[o+1]=y;f[o+2]=z;f[o+3]=yaw;f[o+4]=sx;f[o+5]=sy;f[o+6]=sz;f[o+7]=pitch||0;B.n+=8;I.U.push(packC(col),packB(mat||0,extra||0,a3||0,0));I.n++;Y(c,y+sy)}
