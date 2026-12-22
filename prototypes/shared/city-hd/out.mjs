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
export class Out{
  constructor(size){this.size=size||80;this.m=new Map();this.walls=new Buf(Float32Array,1<<16);this.nw=0}
  at(x,z){const i=Math.floor(x/this.size),j=Math.floor(z/this.size),k=i*65536+j;let c=this.m.get(k);if(!c)this.m.set(k,c={i,j,y:0,W:mk(),S:mk(),D:mk(),I:{}});return c}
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
  const k=S.n,N=packN(nx,ny,nz),C=packC(col),M=packB(mat,flags||0,extra||0,0);S.F.push(...a,...ua,...b,...ub,...c,...uc,...d,...ud);for(let i=0;i<4;i++)S.U.push(N,C,M);S.X.push(k,k+1,k+2,k,k+2,k+3);S.n+=4}
// копия детали: центр основания/центр, поворот, размер, наклон, цвет, материал
export function inst(c,mesh,lod,x,y,z,yaw,sx,sy,sz,pitch,col,mat,extra,a3){const key=mesh+'/'+lod;let I=c.I[key];if(!I)I=c.I[key]={mesh,lod,F:new Buf(Float32Array,64),U:new Buf(Uint32Array,16),n:0};I.F.push(x,y,z,yaw,sx,sy,sz,pitch||0);I.U.push(packC(col),packB(mat||0,extra||0,a3||0,0));I.n++;Y(c,y+sy)}
