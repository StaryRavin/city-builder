/*
 * Ядро: векторы и матрицы, псевдослучайные числа, обёртка над WebGL2.
 * Мир — в метрах: x вправо, y вверх, z «на юг» (ось y плана редактора).
 */
export const add2=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub2=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul2=(a,k)=>[a[0]*k,a[1]*k];
export const dot2=(a,b)=>a[0]*b[0]+a[1]*b[1],cr2=(a,b)=>a[0]*b[1]-a[1]*b[0],len2=(a)=>Math.hypot(a[0],a[1]);
export const nrm2=(a)=>{const l=Math.hypot(a[0],a[1])||1;return [a[0]/l,a[1]/l]},mix2=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const sub3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const nrm3=(a)=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]};

// генератор: одно зерно — одна последовательность
export function rng(seed){let s=(seed*2654435761)>>>0||1;const f=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
  f.range=(a,b)=>a+(b-a)*f();f.int=(a,b)=>Math.floor(f.range(a,b+1));f.pick=(arr)=>arr[Math.min(arr.length-1,Math.floor(f()*arr.length))];f.chance=(p)=>f()<p;return f}
export function hash2(a,b){let h=Math.imul((a|0)^0x9E3779B9,0x85EBCA6B)^Math.imul((b|0)+0x7F4A7C15,0xC2B2AE35);h^=h>>>13;h=Math.imul(h,0x27D4EB2F);h^=h>>>15;return (h>>>0)/4294967296}

// цвет #RRGGBB → линейные компоненты 0..1
export const lin=(c)=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
export function rgb(hex){const n=parseInt(hex.slice(1),16);return [lin((n>>16)/255),lin(((n>>8)&255)/255),lin((n&255)/255)]}
export const mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],mul3=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];

// матрицы 4×4 по столбцам
export function perspective(fovy,asp,n,f){const t=1/Math.tan(fovy/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
export function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
export function lookAt(e,c,up){const z=nrm3(sub3(e,c)),x=nrm3(cross3(up,z)),y=cross3(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot3(x,e),-dot3(y,e),-dot3(z,e),1])}
export function mulM(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
export function invM(m){const a=m,o=new Float32Array(16),b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],
  b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];
  let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;d=1/d;
  o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d;o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d;o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d;o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
  o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d;o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d;o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d;o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
  o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d;o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d;o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d;o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
  o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d;o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d;o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d;o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d;return o}
export function xform(m,p){const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return [(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w,(m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])/w,w]}
// шесть плоскостей пирамиды видимости и проверка коробки [x0,y0,z0,x1,y1,z1]
export function frustum(m){const p=[];for(let i=0;i<3;i++)for(const s of [1,-1]){const a=[m[3]+s*m[i],m[7]+s*m[4+i],m[11]+s*m[8+i],m[15]+s*m[12+i]],l=Math.hypot(a[0],a[1],a[2]);p.push(a.map((v)=>v/l))}return p}
export function boxIn(pl,b){for(let i=0;i<pl.length;i++){const p=pl[i];if(p[0]*(p[0]>0?b[3]:b[0])+p[1]*(p[1]>0?b[4]:b[1])+p[2]*(p[2]>0?b[5]:b[2])+p[3]<0)return false}return true}

// растущий типизированный массив
export class Buf{constructor(T,n){this.T=T;this.a=new T(n||4096);this.n=0}
  need(k){if(this.n+k>this.a.length){const b=new this.T(Math.max(this.a.length*2,this.n+k));b.set(this.a);this.a=b}}
  push(...v){this.need(v.length);for(let i=0;i<v.length;i++)this.a[this.n++]=v[i]}
  done(){return this.a.subarray(0,this.n)}}

export class GLX{
  constructor(gl){this.gl=gl;this.par=gl.getExtension('KHR_parallel_shader_compile');gl.getExtension('EXT_color_buffer_float');gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');
    this.aniso=gl.getExtension('EXT_texture_filter_anisotropic');this.maxAniso=this.aniso?gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1;this.bytes=0;this.units={};this.progs=[]}
  // программа: сборка запускается сразу, проверка — при первом use (сборки идут параллельно)
  program(name,vs,fs,defs){const gl=this.gl,head='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler3D;precision highp sampler2DArrayShadow;precision highp samplerCube;\n'+(defs||[]).map((d)=>'#define '+d+'\n').join('');
    const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,head+s);gl.compileShader(o);return o};
    const v=mk(gl.VERTEX_SHADER,vs),f=mk(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
    const P={name,p,v,f,u:null,ready:false,src:[head+vs,head+fs]};this.progs.push(P);return P}
  // собрана ли программа (без ожидания, если браузер умеет собирать параллельно)
  done(P){return P.ready||!this.par||this.gl.getProgramParameter(P.p,this.par.COMPLETION_STATUS_KHR)}
  *wait(list,label,a,b){const n=list.length;for(;;){const k=list.filter((P)=>this.done(P)).length;if(k===n)return;yield [label,a+(b-a)*k/n]}}
  check(P){if(P.ready)return;const gl=this.gl;
    if(!gl.getProgramParameter(P.p,gl.LINK_STATUS)){const log=[gl.getShaderInfoLog(P.v),gl.getShaderInfoLog(P.f),gl.getProgramInfoLog(P.p)].join('\n'),m=/ERROR: \d+:(\d+)/.exec(gl.getShaderInfoLog(P.v)||gl.getShaderInfoLog(P.f)||'');
      let ctx='';if(m){const s=(gl.getShaderInfoLog(P.v)?P.src[0]:P.src[1]).split('\n'),n=+m[1];ctx=s.slice(Math.max(0,n-4),n+2).map((l,i)=>(Math.max(0,n-4)+i+1)+': '+l).join('\n')}
      throw new Error('шейдер '+P.name+': '+log.slice(0,900)+'\n'+ctx)}
    P.u={};const n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS);gl.useProgram(P.p);let unit=0;
    for(let i=0;i<n;i++){const a=gl.getActiveUniform(P.p,i),nm=a.name.replace(/\[0\]$/,''),loc=gl.getUniformLocation(P.p,a.name);if(!loc)continue;P.u[nm]=loc;
      if([gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY_SHADOW,gl.SAMPLER_2D_SHADOW].includes(a.type)){gl.uniform1i(loc,unit);(P.tex=P.tex||{})[nm]=[unit,a.type];unit++}}
    const bi=gl.getUniformBlockIndex(P.p,'Frame');if(bi!==gl.INVALID_INDEX)gl.uniformBlockBinding(P.p,bi,0);
    P.ready=true;P.src=null}
  use(P,tex){this.check(P);const gl=this.gl;gl.useProgram(P.p);this.cur=P;if(P.tex)for(const k in P.tex){const t=(tex&&tex[k])||this.units[k];if(!t)continue;const[un,ty]=P.tex[k];gl.activeTexture(gl.TEXTURE0+un);
      gl.bindTexture(ty===gl.SAMPLER_2D||ty===gl.SAMPLER_2D_SHADOW?gl.TEXTURE_2D:ty===gl.SAMPLER_3D?gl.TEXTURE_3D:ty===gl.SAMPLER_CUBE?gl.TEXTURE_CUBE_MAP:gl.TEXTURE_2D_ARRAY,t.t)}return P.u}
  f(n,...v){const l=this.cur.u[n];if(l)this.gl['uniform'+v.length+'f'](l,...v)}
  i(n,v){const l=this.cur.u[n];if(l)this.gl.uniform1i(l,v)}
  m(n,v){const l=this.cur.u[n];if(l)this.gl.uniformMatrix4fv(l,false,v)}
  // текстура: o={target,w,h,d,ifmt,fmt,type,min,mag,wrap,levels,data,aniso,compare}
  tex(o){const gl=this.gl,tg=o.target||gl.TEXTURE_2D,t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+15);gl.bindTexture(tg,t);const lv=o.levels||1;
    if(tg===gl.TEXTURE_2D||tg===gl.TEXTURE_CUBE_MAP)gl.texStorage2D(tg,lv,o.ifmt,o.w,o.h);else gl.texStorage3D(tg,lv,o.ifmt,o.w,o.h,o.d);
    const P=(k,v)=>gl.texParameteri(tg,k,v);P(gl.TEXTURE_MIN_FILTER,o.min||(lv>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR));P(gl.TEXTURE_MAG_FILTER,o.mag||gl.LINEAR);
    const w=o.wrap||gl.CLAMP_TO_EDGE;P(gl.TEXTURE_WRAP_S,w);P(gl.TEXTURE_WRAP_T,o.wrapT||w);if(tg===gl.TEXTURE_3D)P(gl.TEXTURE_WRAP_R,o.wrapR||w);
    if(o.compare){P(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);P(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)}
    if(o.aniso&&this.aniso)gl.texParameterf(tg,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(o.aniso,this.maxAniso));
    if(o.data){gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);if(tg===gl.TEXTURE_2D)gl.texSubImage2D(tg,0,0,0,o.w,o.h,o.fmt,o.type,o.data);else gl.texSubImage3D(tg,0,0,0,0,o.w,o.h,o.d,o.fmt,o.type,o.data);if(lv>1)gl.generateMipmap(tg)}
    return {t,tg,w:o.w,h:o.h,d:o.d||1,lv}}
  mips(x){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+15);gl.bindTexture(x.tg,x.t);gl.generateMipmap(x.tg)}
  del(x){if(x&&x.t)this.gl.deleteTexture(x.t)}
  fbo(){return this.gl.createFramebuffer()}
  // полноэкранный треугольник без буферов
  tri(){const gl=this.gl;if(!this.vaoE)this.vaoE=gl.createVertexArray();gl.bindVertexArray(this.vaoE);gl.drawArrays(gl.TRIANGLES,0,3)}
  buffer(data,target){const gl=this.gl,b=gl.createBuffer(),t=target||gl.ARRAY_BUFFER;gl.bindVertexArray(null);gl.bindBuffer(t,b);gl.bufferData(t,data,gl.STATIC_DRAW);this.bytes+=data.byteLength;return b}
  // attrs: [[location, size, type, normalized, stride, offset, divisor, integer]]
  vao(sets,index){const gl=this.gl,v=gl.createVertexArray();gl.bindVertexArray(v);for(const s of sets){gl.bindBuffer(gl.ARRAY_BUFFER,s.buf);for(const[l,n,t,nz,st,of,dv,it]of s.attrs){gl.enableVertexAttribArray(l);if(it)gl.vertexAttribIPointer(l,n,t,st,of+(s.base||0));else gl.vertexAttribPointer(l,n,t,!!nz,st,of+(s.base||0));gl.vertexAttribDivisor(l,dv||0)}}
    if(index)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bindVertexArray(null);return v}
}
export const FSQ='out vec2 vq;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vq=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
