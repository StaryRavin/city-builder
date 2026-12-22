/* Распаковка окружения (см. road-editor/tools/osm-context.mjs): дециметры → метры. */
import {area2} from './geom.mjs';
const un=(f,i0,k)=>{const P=[];let x=0,y=0;for(let i=i0;i+1<f.length;i+=2){x+=f[i];y+=f[i+1];P.push([x*k,y*k])}return P};
export function decode(j){const k=j.unit||0.1;return {attribution:j.attribution,
  b:j.b.map((f)=>({f:f[0],P:un(f,1,k)})),
  s:j.s.map((s)=>({k:s[0]%20,bridge:s[0]>=20,w:s[1]*k,cw:s[2]*k,a:[s[3]*k,s[4]*k],b:[(s[3]+s[5])*k,(s[4]+s[6])*k]})),
  w:j.w.map((l)=>({o:un(l[0],0,k),h:l.slice(1).map((f)=>un(f,0,k))})),p:j.p.map((f)=>{const P=un(f,1,k);P.wood=f[0]===1;return area2(P)<0?Object.assign(P.reverse(),{wood:f[0]===1}):P}),
  t:un(j.t,0,k),r:j.r.map((f)=>un(f,0,k)),f:j.f.map((f)=>un(f,0,k))}}
