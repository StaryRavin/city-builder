/* Собрано из prototypes/shared/city-hd/*.mjs — не править руками: node prototypes/shared/tools/build-city-hd.mjs */
(function(){'use strict';
// ---------- core.mjs ----------
const $core=(function(){
/*
 * Ядро: векторы и матрицы, псевдослучайные числа, обёртка над WebGL2.
 * Мир — в метрах: x вправо, y вверх, z «на юг» (ось y плана редактора).
 */
const add2=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub2=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul2=(a,k)=>[a[0]*k,a[1]*k];
const dot2=(a,b)=>a[0]*b[0]+a[1]*b[1],cr2=(a,b)=>a[0]*b[1]-a[1]*b[0],len2=(a)=>Math.hypot(a[0],a[1]);
const nrm2=(a)=>{const l=Math.hypot(a[0],a[1])||1;return [a[0]/l,a[1]/l]},mix2=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const sub3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const nrm3=(a)=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]};

// генератор: одно зерно — одна последовательность
function rng(seed){let s=(seed*2654435761)>>>0||1;const f=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
  f.range=(a,b)=>a+(b-a)*f();f.int=(a,b)=>Math.floor(f.range(a,b+1));f.pick=(arr)=>arr[Math.min(arr.length-1,Math.floor(f()*arr.length))];f.chance=(p)=>f()<p;return f}
function hash2(a,b){let h=Math.imul((a|0)^0x9E3779B9,0x85EBCA6B)^Math.imul((b|0)+0x7F4A7C15,0xC2B2AE35);h^=h>>>13;h=Math.imul(h,0x27D4EB2F);h^=h>>>15;return (h>>>0)/4294967296}

// цвет #RRGGBB → линейные компоненты 0..1
const lin=(c)=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
function rgb(hex){const n=parseInt(hex.slice(1),16);return [lin((n>>16)/255),lin(((n>>8)&255)/255),lin((n&255)/255)]}
const mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],mul3=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];

// матрицы 4×4 по столбцам
function perspective(fovy,asp,n,f){const t=1/Math.tan(fovy/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
function lookAt(e,c,up){const z=nrm3(sub3(e,c)),x=nrm3(cross3(up,z)),y=cross3(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot3(x,e),-dot3(y,e),-dot3(z,e),1])}
function mulM(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function invM(m){const a=m,o=new Float32Array(16),b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],
  b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];
  let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;d=1/d;
  o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d;o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d;o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d;o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
  o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d;o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d;o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d;o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
  o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d;o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d;o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d;o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
  o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d;o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d;o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d;o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d;return o}
function xform(m,p){const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return [(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w,(m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])/w,w]}
// шесть плоскостей пирамиды видимости и проверка коробки [x0,y0,z0,x1,y1,z1]
function frustum(m){const p=[];for(let i=0;i<3;i++)for(const s of [1,-1]){const a=[m[3]+s*m[i],m[7]+s*m[4+i],m[11]+s*m[8+i],m[15]+s*m[12+i]],l=Math.hypot(a[0],a[1],a[2]);p.push(a.map((v)=>v/l))}return p}
function boxIn(pl,b){for(let i=0;i<pl.length;i++){const p=pl[i];if(p[0]*(p[0]>0?b[3]:b[0])+p[1]*(p[1]>0?b[4]:b[1])+p[2]*(p[2]>0?b[5]:b[2])+p[3]<0)return false}return true}

// растущий типизированный массив
class Buf{constructor(T,n){this.T=T;this.a=new T(n||4096);this.n=0}
  need(k){if(this.n+k>this.a.length){const b=new this.T(Math.max(this.a.length*2,this.n+k));b.set(this.a);this.a=b}}
  push(...v){this.need(v.length);for(let i=0;i<v.length;i++)this.a[this.n++]=v[i]}
  done(){return this.a.subarray(0,this.n)}}

class GLX{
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
const FSQ='out vec2 vq;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vq=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
return {Buf,FSQ,GLX,add2,boxIn,clamp,cr2,cross3,dot2,dot3,frustum,hash2,invM,len2,lerp,lin,lookAt,mix2,mix3,mul2,mul3,mulM,nrm2,nrm3,ortho,perspective,rgb,rng,smooth,sub2,sub3,xform};})();
// ---------- glsl.mjs ----------
const $glsl=(function(){
/*
 * Общие куски шейдеров: шум, блок кадра, тени, рассеянный свет, отражения,
 * дымка. Все поверхности города освещаются одной функцией shade().
 * Свет: солнце (освещённость/π в uSunC), небо (сферические гармоники uSH),
 * объём видимости неба uVolA и отражённого солнца uVolB вокруг домов.
 */
const NOISE=`
uint hu(uint x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}
float h1(uint a){return float(hu(a)>>8)/16777215.;}
float h21(ivec2 p,int s){return h1(uint(p.x)+hu(uint(p.y)+hu(uint(s))));}
float hf(vec2 p){return h21(ivec2(floor(p)),7);}
float hf3(float a,float b,float c){return h1(uint(int(a))+hu(uint(int(b))+hu(uint(int(c)))));}
ivec2 wrp(ivec2 p,ivec2 n){return ((p%n)+n)%n;}
float vn(vec2 p,ivec2 per,int s){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h21(wrp(i,per),s),h21(wrp(i+ivec2(1,0),per),s),f.x),mix(h21(wrp(i+ivec2(0,1),per),s),h21(wrp(i+ivec2(1,1),per),s),f.x),f.y);}
float fbm(vec2 uv,ivec2 per,int oct,int s){float a=.5,r=0.,w=0.;for(int i=0;i<oct;i++){r+=a*vn(uv*vec2(per),per,s+i*17);w+=a;per*=2;a*=.5;}return r/w;}
// Вороной: x — F1, y — F2, z — случайное число клетки, w — её второе число
vec4 voro(vec2 uv,ivec2 per,int s,float jit){vec2 p=uv*vec2(per);ivec2 i=ivec2(floor(p));vec2 f=fract(p);vec4 r=vec4(9.,9.,0.,0.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=wrp(i+ivec2(x,y),per);vec2 o=vec2(h21(c,s),h21(c,s+1));o=.5+(o-.5)*jit;vec2 d=vec2(x,y)+o-f;float l=dot(d,d);if(l<r.x){r.y=r.x;r.x=l;r.z=h21(c,s+2);r.w=h21(c,s+3);}else if(l<r.y)r.y=l;}
 r.xy=sqrt(r.xy);return r;}
`;
const FRAME=`
layout(std140) uniform Frame{mat4 uVP;mat4 uInvVP;mat4 uSM[3];vec4 uCam;vec4 uSun;vec4 uSunC;vec4 uFog;vec4 uSH[9];vec4 uSMP[3];vec4 uVol0;vec4 uVol1;vec4 uScr;vec4 uMisc;vec4 uHz[4];};
vec3 hazeAt(vec3 d){float c=dot(d.xz,uSun.xz)/max(length(d.xz)*length(uSun.xz),1e-4),q=max(c,0.);q*=q;q*=q;return max(uHz[0].rgb+uHz[1].rgb*c+uHz[2].rgb*c*c+uHz[3].rgb*q*q,0.)*mix(vec3(1.),vec3(1.09,.91,1.05),smoothstep(.32,.06,uSun.y));}
`;
const LIGHT=`
uniform sampler2DArrayShadow uShadow;uniform samplerCube uEnv;uniform sampler3D uVolA;uniform sampler3D uVolB;uniform sampler2D uHeight;uniform sampler2D uLamp;
const float PI=3.14159265;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// 5×5 PCF девятью билинейными выборками
float pcf(vec3 c,float l,float sz){vec2 uv=c.xy*sz,b=floor(uv+.5),st=uv+.5-b;b=(b-.5)/sz;vec3 u=vec3(4.-3.*st.x,7.,1.+3.*st.x),v=vec3(4.-3.*st.y,7.,1.+3.*st.y);
 vec3 ox=vec3((3.-2.*st.x)/u.x-2.,(3.+st.x)/u.y,st.x/u.z+2.)/sz,oy=vec3((3.-2.*st.y)/v.x-2.,(3.+st.y)/v.y,st.y/v.z+2.)/sz;float s=0.;
 for(int j=0;j<3;j++)for(int i=0;i<3;i++)s+=u[i]*v[j]*texture(uShadow,vec4(b+vec2(ox[i],oy[j]),l,c.z));return s/144.;}
float casc(int i,vec3 P,vec3 N,out float edge){vec3 q=(uSM[i]*vec4(P+N*uSMP[i].x*1.6,1.)).xyz;vec2 e=min(q.xy,1.-q.xy);edge=min(e.x,e.y);if(edge<=0.||q.z>=1.||q.z<=0.)return 1.;q.z-=uSMP[i].y;
#ifdef LOWQ
 return texture(uShadow,vec4(q.xy,float(i),q.z));
#else
 return pcf(q,float(i),uSMP[i].z);
#endif
}
float sunShadow(vec3 P,vec3 N){float e;float s=1.;for(int i=0;i<3;i++){if(uSMP[i].x<=0.)continue;float v=casc(i,P,N,e);if(e<=0.)continue;float k=smoothstep(0.,.06,e);if(k>=1.||i==2)return v;float e2;float w=i<2?casc(i+1,P,N,e2):1.;return mix(e2>0.||i==2?w:1.,v,k);}return s;}
vec3 shIrr(vec3 n){return max(vec3(0.),uSH[0].rgb+uSH[1].rgb*n.y+uSH[2].rgb*n.z+uSH[3].rgb*n.x+uSH[4].rgb*n.x*n.y+uSH[5].rgb*n.y*n.z+uSH[6].rgb*(3.*n.z*n.z-1.)+uSH[7].rgb*n.x*n.z+uSH[8].rgb*(n.x*n.x-n.y*n.y));}
vec3 volC(vec3 P){return vec3((P.x-uVol0.x)*uVol1.x,(P.z-uVol0.z)*uVol1.z,pow(clamp(P.y*uVol1.y,0.,1.),.6));}
// доля открытого неба для поверхности с нормалью N и отражённый свет
void ambientAt(vec3 P,vec3 N,out vec3 amb,out float occ){vec3 c=volC(P);vec2 e=min(c.xy,1.-c.xy);float k=smoothstep(0.,.03,min(e.x,e.y));
 vec4 a=texture(uVolA,c);vec3 b=texture(uVolB,c).rgb;float hy=smoothstep(0.,20.,P.y);a=mix(vec4(0.,.35,0.,mix(.42,.95,hy)),a,k);b=mix(vec3(.105,.090,.072)*uSunC.rgb*(1.-.35*hy),b,k);
 occ=clamp(a.w*(.92+.8*dot(N,a.xyz)),.03,1.);amb=(shIrr(N)*occ+b*(1.05-.5*occ))/(1.-.46*(1.-occ));
 // вечером — пятна света от фонарей и витрин
 if(uSun.w>0.&&k>0.){vec2 m=texture(uLamp,c.xy).rg*k*uSun.w;float hl=max(P.y-3.4,0.)/2.3,hs=max(P.y-1.6,0.)/1.7;amb+=vec3(1.,.63,.32)*m.r*m.r*(1./(1.+hl*hl))*1.05*(.75+.35*N.y)+vec3(1.,.74,.46)*m.g*(1./(1.+hs*hs))*.34*(.7+.3*N.y);}}
vec3 skyEnv(vec3 d,float lod){return textureLod(uEnv,d,lod).rgb;}
// отражение: небо или дома напротив (по карте высот)
vec3 envRefl(vec3 P,vec3 R,float rough,float occ,int steps){float lod=rough*6.;vec3 s=skyEnv(vec3(R.x,abs(R.y)+.02,R.z),lod);
 vec3 fl=(uSunC.rgb*.42+shIrr(vec3(0.,1.,0.))*.5)*mix(.62,1.15,step(0.,dot(R.xz,-uSun.xz))),far=vec3(.235,.215,.19)*fl;
 float hit=0.;
 if(steps>0){vec2 st=vec2(uVol1.x,uVol1.z);float t=1.2,t0=.2,hz=max(length(R.xz),1e-3);bool f=false,over=false;
  for(int i=0;i<steps;i++){vec3 q=P+R*t;vec2 uv=(q.xz-uVol0.xz)*st;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)break;if(q.y>70.){over=true;break;}if(q.y<textureLod(uHeight,uv,0.).r){f=true;break;}t0=t;t*=1.35;}
  if(f){for(int k=0;k<5;k++){float m=(t0+t)*.5;vec3 q=P+R*m;if(q.y<textureLod(uHeight,(q.xz-uVol0.xz)*st,0.).r)t=m;else t0=m;}
   // чуть глубже поверхности: стена, если дом намного выше точки попадания, иначе крыша
   vec3 q=P+R*t;float h=textureLod(uHeight,(q.xz+R.xz/hz*.7-uVol0.xz)*st,0.).r,wl=smoothstep(.3,1.1,h-q.y),b=hf3(floor(q.x/12.),floor(q.z/12.),3.),fd=smoothstep(55.,18.,t);
   vec3 wc=mix(vec3(.19,.165,.14),vec3(.36,.32,.26),b)*mix(vec3(1.),vec3(1.12,.90,.78),step(.7,fract(b*7.)));wc*=1.-.5*fd*step(.42,fract(q.y*.31))*step(.5,fract((q.x+q.z)*.36));far=mix(mix(vec3(.20,.105,.075),vec3(.16,.16,.16),step(.55,fract(b*5.))),wc,wl)*fl;hit=1.;}
  else if(!over)hit=smoothstep(.42,.12,R.y/hz);
  if(R.y<0.)hit=max(hit,smoothstep(0.,.05,-R.y));}
 else hit=smoothstep(.12,-.12,R.y-(1.-occ)*.55);
 return mix(s,far,hit);}
vec3 fogged(vec3 c,vec3 P){vec3 d=P-uCam.xyz;float L=length(d);d/=L;float k=uFog.y,x=k*d.y*L;float od=uFog.x*exp(-k*max(uCam.y,0.))*(abs(x)>1e-3?(1.-exp(-x))/x*L:L);float fr=L*uFog.z;fr*=fr;float f=1.-exp(-od-fr*fr*1.8);
 return mix(c,hazeAt(d),f);}
float ggx(float nh,float a){a*=a;float d=nh*nh*(a-1.)+1.;return a/(PI*d*d);}
struct Surf{vec3 P,Ng,N,V,alb;float rough,metal,f0,ao,sh;vec3 emi;float trans;int trace;};
Surf surf(vec3 P,vec3 Ng){Surf s;s.P=P;s.Ng=Ng;s.N=Ng;s.V=normalize(uCam.xyz-P);s.alb=vec3(.5);s.rough=.9;s.metal=0.;s.f0=.04;s.ao=1.;s.sh=1.;s.emi=vec3(0.);s.trans=0.;s.trace=0;return s;}
vec3 shade(Surf s){vec3 L=uSun.xyz;float nl=dot(s.N,L),ndl=max(nl,0.)*smoothstep(-.02,.06,dot(s.Ng,L));vec3 amb;float occ;ambientAt(s.P+s.Ng*.7,s.N,amb,occ);
 vec3 c=s.alb*(1.-s.metal)*(uSunC.rgb*(ndl*s.sh+s.trans*max(-nl,0.)*s.sh)+amb*s.ao);
 vec3 F0=mix(vec3(s.f0),s.alb,s.metal);float nv=max(dot(s.N,s.V),.02);
#ifndef LOWQ
 vec3 H=normalize(L+s.V);float nh=max(dot(s.N,H),0.),vh=max(dot(s.V,H),0.),a=max(s.rough*s.rough,.012);
 vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float g=.25/max(mix(nv*ndl*2.,nv+ndl,.5),.05);c+=uSunC.rgb*PI*min(ggx(nh,a),900.)*g*F*ndl*s.sh;
#endif
 vec3 R=reflect(-s.V,s.N);vec3 Fe=F0+(max(vec3(1.-s.rough),F0)-F0)*pow(1.-nv,5.);
 if(s.rough<.75||s.metal>.0)c+=envRefl(s.P,R,s.rough,occ,s.trace)*Fe*s.ao*mix(1.,occ,.35);
 return c+s.emi;}
`;
return {FRAME,LIGHT,NOISE};})();
// ---------- materials.mjs ----------
const $materials=(function(){
/*
 * Материалы: каждый слой — плитка s метров, считается шейдером один раз при
 * запуске (файлов с картинками нет). Два массива текстур:
 *   A — цвет (множитель к цвету детали) и маска, где этот цвет действует;
 *   N — нормаль (rg), впадины (b), шероховатость (a).
 * Высота рельефа h — в метрах, поэтому нормали получаются правдоподобными.
 */
const {FSQ}=$core;const {NOISE}=$glsl;
// номер слоя и размер плитки в метрах
const M={plaster:0,stucco:1,brick:2,ashlar:3,tiles:4,metal:5,membrane:6,gravel:7,asphalt:8,pavers:9,cobble:10,grass:11,dirt:12,wood:13,concrete:14,bark:15,shelf:16,fabric:17};
const SIZE=[4,2,2,4,3.2,3,8,2,4,4,2,3,4,1.6,4,1,2.4,1];
const SRC=[
// 0 штукатурка: пятна и мелкое зерно
`float a=fbm(uv,ivec2(5),5,1),b=fbm(uv,ivec2(48),3,9),c=fbm(uv,ivec2(2,3),4,31);h=a*.004+b*.0016;alb=vec3(.90+.10*(a-.5)*1.4+(b-.5)*.10+(c-.5)*.10);r=.9;`,
// 1 грубая штукатурка «шуба»
`vec4 v=voro(uv,ivec2(110),3,1.);float a=fbm(uv,ivec2(6),4,1),n=fbm(uv,ivec2(90),2,5);h=(1.-smoothstep(0.,.75,v.x))*.0035+n*.002+a*.003;alb=vec3(.86+(n-.5)*.2+(a-.5)*.10-(v.x-.4)*.10);r=.95;`,
// 2 кирпич: 8×26, перевязка
`vec2 g=vec2(8.,26.);vec2 p=uv*g;float row=floor(p.y);p.x+=mod(row,2.)*.5;ivec2 id=wrp(ivec2(floor(p)),ivec2(8,26));vec2 f=fract(p);
 float n=fbm(uv,ivec2(40),3,3),e=fbm(uv,ivec2(24),2,8);vec2 m=vec2(.022,.075);vec2 d=min(f,1.-f)/vec2(1.,1.);float ed=min((d.x-m.x)*.25,(d.y-m.y)*.077);ed+=(e-.5)*.004;
 float k=smoothstep(-.0012,.0022,ed);float t=h21(id,5),t2=h21(id,6);h=mix(-.009+n*.002,(t-.5)*.0025+n*.0016+min(ed,.006)*.25,k);
 vec3 v=mix(vec3(.80,.80,.82),vec3(1.13,1.08,1.0),t);v*=t2>.93?.62:1.;v*=.90+.24*n;alb=mix(vec3(.50,.47,.43)*(.85+.3*n),v,k);mask=k;r=mix(.95,.86,k);`,
// 3 тёсаный камень
`vec2 g=vec2(5.,10.);vec2 p=uv*g;float row=floor(p.y);p.x+=mod(row,2.)*.5;ivec2 id=wrp(ivec2(floor(p)),ivec2(5,10));vec2 f=fract(p);vec2 d=min(f,1.-f)*vec2(.8,.4);float ed=min(d.x,d.y);
 float n=fbm(uv,ivec2(30),4,3),a=fbm(uv,ivec2(6),4,2);float k=smoothstep(.003,.009,ed);h=mix(-.008,smoothstep(.0,.02,ed)*.003+n*.0018,k);alb=vec3(.86+.12*(h21(id,2)-.5)+(n-.5)*.16+(a-.5)*.14)*mix(.62,1.,k);r=.85;`,
// 4 черепица: 16×10, фальцевая
`vec2 g=vec2(16.,10.);vec2 p=uv*g;ivec2 id=wrp(ivec2(floor(p)),ivec2(16,10));vec2 f=fract(p);float t=h21(id,1),t2=h21(id,2),t3=h21(id,3);float n=fbm(uv,ivec2(36),3,4),a=fbm(uv,ivec2(5,4),4,6);
 float up=f.y;float lip=smoothstep(0.,.05,up);float prof=.5-.5*cos(f.x*6.2831*2.);float seam=smoothstep(.0,.05,f.x)*smoothstep(1.,.93,f.x);
 h=(1.-up)*.024*lip+prof*.011*seam-(1.-seam)*.006+n*.0015+(t-.5)*.006;
 vec3 v=mix(vec3(.74,.72,.74),vec3(1.16,1.08,.98),t);v*=t2>.9?.70:1.;v=mix(v,vec3(.62,.60,.52),smoothstep(.60,.80,a)*.55);v=mix(v,vec3(1.05,1.12,.92),smoothstep(.72,.8,n)*t3*.35);alb=v*(.88+.22*n)*mix(.52,1.,lip)*mix(.72,1.,seam);r=.84;`,
// 5 фальцевая кровля
`float x=uv.x*6.;float f=fract(x);float d=min(f,1.-f)*.5;float s=1.-smoothstep(.005,.010,d);float a=fbm(uv,ivec2(4,2),4,2),n=fbm(uv,ivec2(30,6),3,5),st=fbm(uv,ivec2(50,2),3,8);
 h=s*.024+a*.006;float sheet=h21(wrp(ivec2(floor(x),floor(uv.y*2.)),ivec2(6,2)),3);float jy=min(fract(uv.y*2.),1.-fract(uv.y*2.))*1.5;h+=(1.-smoothstep(.004,.009,jy))*.004;alb=vec3(.88+(sheet-.5)*.10+(a-.5)*.18+(st-.5)*.14);r=.46+.24*n;`,
// 6 мягкая кровля: полотна внахлёст, заплаты, разводы
`float x=uv.x*8.;float id=h21(ivec2(int(mod(floor(x),8.)),0),4),f=fract(x);float a=fbm(uv,ivec2(5),5,2),n=fbm(uv,ivec2(70),3,5),w=fbm(uv,ivec2(3,4),5,9);h=f*.003+n*.0016+a*.004;
 vec2 q=uv*vec2(5.,4.);ivec2 pi=wrp(ivec2(floor(q)),ivec2(5,4));vec2 pf=fract(q);float on=step(.80,h21(pi,11));vec2 pc=abs(pf-.5)-vec2(.18+.2*h21(pi,12),.16+.18*h21(pi,13));float pd=max(pc.x,pc.y);float pk=on*(1.-smoothstep(0.,.01,pd));h+=pk*.004;
 float tar=(1.-smoothstep(.0,.030,min(f,1.-f)))*.5;alb=vec3(.84+(id-.5)*.10+(a-.5)*.24+(n-.5)*.16);alb*=mix(1.,.76,smoothstep(.52,.68,w));alb*=1.-tar*.35;alb=mix(alb,alb*vec3(.80,.82,.85),pk);r=.9-.12*smoothstep(.55,.7,w);`,
// 7 гравий
`vec4 v=voro(uv,ivec2(70),3,.9),w=voro(uv,ivec2(34),8,.9);float k=1.-smoothstep(.0,.62,v.x);h=k*.012+(1.-smoothstep(0.,.6,w.x))*.010;alb=vec3(.62+.42*(v.z-.5)+.2*(w.z-.5))*mix(.55,1.06,k)*mix(vec3(1.04,1.,.95),vec3(.95,.98,1.03),v.w);r=.92;`,
// 8 асфальт: щебень, трещины, заплаты
`vec4 v=voro(uv,ivec2(300),3,1.);float n=fbm(uv,ivec2(120),2,4),a=fbm(uv,ivec2(5),5,2);vec2 q=uv+(vec2(fbm(uv,ivec2(8),4,21),fbm(uv,ivec2(8),4,22))-.5)*.10;vec4 c=voro(q,ivec2(3),30,1.);float cr=1.-smoothstep(.0,.006+.007*fbm(uv,ivec2(7),2,41),c.y-c.x);cr*=smoothstep(.50,.66,fbm(uv,ivec2(3),3,43));
 h=(1.-smoothstep(.1,.7,v.x))*.0030+n*.0012+a*.004-cr*.010;alb=vec3(.86+.55*(v.z-.5)*step(.3,v.w)+(a-.5)*.26+(n-.5)*.16)*mix(1.,.58,cr);r=.88;`,
// 9 тротуарные плиты 50×50
`vec2 p=uv*8.;ivec2 id=wrp(ivec2(floor(p)),ivec2(8));vec2 f=fract(p);float ed=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*.5;float n=fbm(uv,ivec2(100),3,3),a=fbm(uv,ivec2(6),5,2),t=h21(id,3);float k=smoothstep(.003,.008,ed);
 vec2 tl=vec2(h21(id,7),h21(id,8))-.5;h=mix(-.008,n*.0012+dot(f-.5,tl)*.006+(t-.5)*.003,k);float st=smoothstep(.62,.72,fbm(uv,ivec2(18),3,12));alb=vec3(.88+.18*(t-.5)+(n-.5)*.18+(a-.5)*.26)*mix(.52,1.,k)*mix(1.,.86,st);r=.88;`,
// 10 брусчатка
`vec2 p=uv*16.;float row=floor(p.y);p.x+=mod(row,2.)*.5+(h21(ivec2(int(mod(row,16.)),3),2)-.5)*.3;ivec2 id=wrp(ivec2(floor(p)),ivec2(16));vec2 f=fract(p);vec2 j=vec2(h21(id,4),h21(id,5))*.10;vec2 d=min(f,1.-f)-.05-j*.5;float ed=min(d.x,d.y);float n=fbm(uv,ivec2(70),3,3);float k=smoothstep(-.02,.06,ed+(n-.5)*.08);
 h=k*.014+smoothstep(0.,.35,ed)*.006+n*.0018;float t=h21(id,3);alb=mix(vec3(.34,.32,.29),vec3(.80+.42*(t-.5)+(n-.5)*.2)*mix(vec3(1.05,1.,.94),vec3(.94,.98,1.05),h21(id,9)),k);r=mix(.95,.72,k);`,
// 11 трава
`vec2 q=uv+vec2(fbm(uv,ivec2(20),2,3),0.)*.03;float a=vn(q*vec2(230.,60.),ivec2(230,60),5),b=vn(q.yx*vec2(210.,56.),ivec2(210,56),6),c=fbm(uv,ivec2(6),5,2),n=fbm(uv,ivec2(90),2,8);float t=max(a,b);h=t*.030+c*.02;vec3 g=mix(vec3(.62,.80,.45),vec3(1.05,1.10,.80),c);g=mix(g,vec3(1.25,1.10,.70),smoothstep(.62,.8,n)*.35);alb=g*mix(.45,1.15,t);r=.95;`,
// 12 утоптанная земля
`float a=fbm(uv,ivec2(6),6,2),n=fbm(uv,ivec2(90),3,5);vec4 v=voro(uv,ivec2(60),4,1.);float p=(1.-smoothstep(.05,.35,v.x))*step(.6,v.z);h=a*.02+n*.004+p*.008;alb=mix(vec3(.82,.76,.66),vec3(1.06,1.,.90),a)*(.82+.3*n);alb=mix(alb,vec3(1.05,1.03,1.),p*.6);r=.96;`,
// 13 дерево: вертикальные доски
`float x=uv.x*8.;float id=h21(ivec2(int(mod(floor(x),8.)),1),2),f=fract(x);float d=min(f,1.-f)*.2;vec2 q=vec2(uv.x*40.+id*7.,uv.y*3.+id*5.);float g=vn(vec2(q.x,q.y*1.)*vec2(1.,1.),ivec2(400,3),3),gg=fbm(uv,ivec2(120,5),3,6);float k=smoothstep(.002,.005,d);h=mix(-.006,gg*.0015,k);alb=vec3(.84+(id-.5)*.22+(gg-.5)*.42)*mix(.42,1.,k);r=.72;`,
// 14 бетон
`float a=fbm(uv,ivec2(4),6,2),n=fbm(uv,ivec2(110),3,5);vec4 v=voro(uv,ivec2(80),4,1.);float hole=(1.-smoothstep(.04,.14,v.x))*step(.82,v.z);float ln=min(fract(uv.y*3.),1.-fract(uv.y*3.))*1.33;float k=1.-smoothstep(.004,.010,ln);h=a*.004+n*.0012-hole*.006-k*.003;float s=fbm(uv,ivec2(24,2),3,12);alb=vec3(.86+(a-.5)*.26+(n-.5)*.10+(s-.5)*.14)*(1.-hole*.4)*(1.-k*.18);r=.88;`,
// 15 кора
`vec2 q=uv+vec2((fbm(uv,ivec2(4,3),3,2)-.5)*.10,0.);vec4 v=voro(q,ivec2(12,3),4,.9);float e=smoothstep(.0,.35,v.y-v.x),n=fbm(uv,ivec2(40,12),4,5);h=e*.030+n*.008;alb=vec3(.55+.5*e*n+.2*(v.z-.5))*vec3(1.04,1.,.94);r=.95;`,
// 16 полки магазина: ряды товаров
`vec2 p=uv*vec2(1.,6.);float row=floor(p.y),fy=fract(p.y);float w=14.+floor(h21(ivec2(int(row),1),2)*22.);float x=uv.x*w;ivec2 id=ivec2(int(floor(x)),int(row));float t=h21(id,3),hh=.45+.42*h21(id,4);float fx=fract(x);float it=step(fy,hh+.08)*step(.08,fy)*step(.05,fx)*step(fx,.95);
 vec3 c=.5+.5*cos(6.283*(t+vec3(0.,.33,.67)));c=mix(c,vec3(.9,.86,.78),h21(id,6)*.7);c=mix(c,vec3(dot(c,vec3(.33))),.25);float sh=step(fy,.08);alb=mix(vec3(.30,.24,.18)*(.45+.55*fy),c*(.55+.45*h21(id,8)),it);alb=mix(alb,vec3(.52,.40,.27),sh);h=0.;r=.8;`,
// 17 ткань
`float a=fbm(uv,ivec2(4),4,2);float t=.5+.5*sin(uv.x*6.2831*120.)*sin(uv.y*6.2831*120.);h=t*.0004+a*.008;alb=vec3(.90+(a-.5)*.16);r=.94;`];
const FS1=(i)=>NOISE+`in vec2 vq;layout(location=0) out vec4 oA;layout(location=1) out vec4 oH;void main(){vec2 uv=vq;vec3 alb=vec3(1.);float mask=1.,h=0.,r=.9;{${SRC[i]}}oA=vec4(clamp(alb*.75,0.,1.),mask);oH=vec4(h,r,0.,1.);}`;
const FS2=`uniform sampler2D uH;uniform vec2 uP;in vec2 vq;out vec4 o;void main(){ivec2 s=textureSize(uH,0),p=ivec2(gl_FragCoord.xy);
#define H(x,y) texelFetch(uH,(p+ivec2(x,y)+s)%s,0).r
 float px=uP.x/float(s.x);float dx=(H(1,0)-H(-1,0))*.5/px,dy=(H(0,1)-H(0,-1))*.5/px;vec3 n=normalize(vec3(-dx,-dy,1.));
 float m=0.,w=0.,c=H(0,0);for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){m+=H(x*2,y*2);w+=1.;}m/=w;float cav=clamp(1.-max(m-c,0.)/px*.55,.25,1.);
 o=vec4(n.xy*.5+.5,cav,texelFetch(uH,p,0).g);}`;
function bakeMaterials(g,res){const gl=g.gl,n=SRC.length,lv=Math.floor(Math.log2(res))+1;
  const A=g.tex({target:gl.TEXTURE_2D_ARRAY,w:res,h:res,d:n,levels:lv,ifmt:gl.SRGB8_ALPHA8,wrap:gl.REPEAT,aniso:8}),N=g.tex({target:gl.TEXTURE_2D_ARRAY,w:res,h:res,d:n,levels:lv,ifmt:gl.RGBA8,wrap:gl.REPEAT,aniso:8});
  const H=g.tex({w:res,h:res,ifmt:gl.RGBA16F,min:gl.NEAREST,mag:gl.NEAREST,wrap:gl.REPEAT}),fb=g.fbo(),fb2=g.fbo(),P=SRC.map((_,i)=>g.program('мат'+i,FSQ,FS1(i))),P2=g.program('нормали',FSQ,FS2);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  return {A,N,n,progs:[...P,P2],
    step(i){gl.viewport(0,0,res,res);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,A.t,0,i);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,H.t,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);g.use(P[i]);g.tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb2);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,N.t,0,i);g.use(P2,{uH:H});g.f('uP',SIZE[i],0);g.tri()},
    end(){g.mips(A);g.mips(N);g.del(H);gl.deleteFramebuffer(fb);gl.deleteFramebuffer(fb2);for(const p of [...P,P2])gl.deleteProgram(p.p)}}}
// выборка материала в шейдерах: albedo хранится с запасом ×0.75
const MATS=`uniform sampler2DArray uMatA;uniform sampler2DArray uMatN;const float MSZ[${SIZE.length}]=float[](${SIZE.map((v)=>v.toFixed(2)).join(',')});
vec4 matA(vec2 m,int l){vec4 t=texture(uMatA,vec3(m/MSZ[l],float(l)));t.rgb*=1.3333;return t;}
vec4 matN(vec2 m,int l){vec4 t=texture(uMatN,vec3(m/MSZ[l],float(l)));t.xy=t.xy*2.-1.;return t;}
`;
return {M,MATS,SIZE,bakeMaterials};})();
// ---------- sky.mjs ----------
const $sky=(function(){
/*
 * Небо: рассеяние света в атмосфере и объёмные кучевые облака. Считается
 * лучами один раз (по полосам, чтобы не подвесить телефон) в карту верхней
 * полусферы, из неё — карта отражений и рассеянный свет. Перерасчёт нужен
 * только при смене времени суток.
 */
const {FSQ,nrm3,rng}=$core;const {NOISE}=$glsl;
const AMB=1.55;
const N3=NOISE+`uniform float uZ;in vec2 vq;out vec4 o;
float h31(ivec3 p,int s){return h1(uint(p.x)+hu(uint(p.y)+hu(uint(p.z)+hu(uint(s)))));}
ivec3 w3(ivec3 p,int n){return ((p%n)+n)%n;}
float vn3(vec3 p,int n,int s){ivec3 i=ivec3(floor(p));vec3 f=fract(p);f=f*f*(3.-2.*f);float r=0.;for(int k=0;k<8;k++){ivec3 c=ivec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-f,f,vec3(c));r+=w.x*w.y*w.z*h31(w3(i+c,n),s);}return r;}
float wo(vec3 p,int n,int s){ivec3 i=ivec3(floor(p));vec3 f=fract(p);float r=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 c=ivec3(x,y,z),q=w3(i+c,n);vec3 d=vec3(c)+vec3(h31(q,s),h31(q,s+1),h31(q,s+2))-f;r=min(r,dot(d,d));}return 1.-min(sqrt(r),1.);}
void main(){vec3 p=vec3(vq,uZ);float pf=0.,a=.5;int n=4;for(int i=0;i<4;i++){pf+=a*vn3(p*float(n),n,i*7);n*=2;a*=.5;}pf/=.9375;
 float w1=wo(p*4.,4,40),w2=wo(p*8.,8,50),w3a=wo(p*16.,16,60);float wf=w1*.625+w2*.25+w3a*.125;float pw=clamp((pf-(1.-wf)*.62)/(1.-(1.-wf)*.62),0.,1.);o=vec4(pw,w2*.625+w3a*.375,pf,w1);}`;
const ATM=`
uniform vec4 uS;// солнце xyz, облачность
const float PI=3.14159265,RE=6360e3,RA=6440e3;
const vec3 BR=vec3(5.6e-6,13.0e-6,31.0e-6);
float sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,D=b*b-c;return D<0.?-1.:-b+sqrt(D);}
vec2 dens(vec3 p){float h=max(length(p)-RE,0.);return vec2(exp(-h/8000.),exp(-h/1300.));}
vec3 ext(vec2 od){return exp(-(BR*od.x+vec3(uM)*1.1*od.y+vec3(1.0e-6,2.6e-6,.12e-6)*od.x*.55));}
vec3 sunT(vec3 p){float L=sph(p,uS.xyz,RA)/8.;vec2 od=vec2(0.);for(int i=0;i<8;i++)od+=dens(p+uS.xyz*L*(float(i)+.5))*L;float b=dot(p,uS.xyz);float g=smoothstep(-RE*.018,RE*.004,b+sqrt(max(dot(p,p)-RE*RE,0.)));return ext(od)*g;}
vec3 atmo(vec3 d,out vec3 T){vec3 o=vec3(0.,RE+120.,0.);float L=sph(o,d,RA);float g=-1.;{float b=dot(o,d),D=b*b-dot(o,o)+RE*RE;if(D>0.&&b<0.)g=-b-sqrt(D);}if(g>0.)L=min(L,g);
 vec3 R=vec3(0.),M=vec3(0.);vec2 od=vec2(0.);float t0=0.;for(int i=0;i<24;i++){float t1=L*pow(float(i+1)/24.,2.2),dt=t1-t0;vec3 p=o+d*(t0+dt*.5);vec2 q=dens(p)*dt;od+=q*.5;vec3 a=ext(od)*sunT(p);R+=a*q.x;M+=a*q.y;od+=q*.5;t0=t1;}
 T=ext(od);float m=dot(d,uS.xyz),gm=.78;float pr=3./(16.*PI)*(1.+m*m),pm=3./(8.*PI)*((1.-gm*gm)*(1.+m*m))/((2.+gm*gm)*pow(max(1.+gm*gm-2.*gm*m,1e-4),1.5));
 return uI*(R*BR*(pr+.028)+M*uM*(min(pm,3.)+.02));}
`;
const HEAD=`#define uM 5.0e-6
#define uI 21.
`;
// v — корень из высоты над горизонтом: больше точек у горизонта
const DIR=`vec3 dirOf(vec2 q){float a=q.x*6.2831853,e=q.y*q.y*1.5707963;return vec3(cos(e)*sin(a),sin(e),cos(e)*cos(a));}`;
const SKYFS=HEAD+ATM+DIR+`uniform sampler3D uN3;uniform sampler2D uMap;uniform float uSeed;in vec2 vq;out vec4 o;
const float C0=1250.,C1=3900.;
// купол облака из карты: m — высота столба 0..1; шум лепит «цветную капусту», низ плоский
float cloud(vec3 p,bool hi){float h=length(p)-RE;float f=(h-C0)/(C1-C0);if(f<0.||f>1.)return 0.;float m=textureLod(uMap,p.xz/64000.+.5,0.).r;if(m<.01)return 0.;vec3 q=vec3(p.x,h,p.z);
 vec4 n=textureLod(uN3,q/5600.+uSeed,0.);float d=m*1.08+(n.r-.52)*.70*smoothstep(0.,.25,m)-f-.11*(1.-smoothstep(.0,.22,m));if(d<=-.12)return 0.;d=min(d,(f-.035-(n.g-.5)*.10+m*.05)*5.);if(!hi)return clamp(d*4.2,0.,1.);vec4 e=textureLod(uN3,q/1750.+.31,0.),e2=textureLod(uN3,q/560.+.7,0.);
 d+=((e.g-.5)*.26+(e2.g-.5)*.10)*mix(.35,1.,smoothstep(0.,.12,f));return clamp(d*4.6,0.,1.)*mix(.7,1.2,f);}
void main(){vec3 d=dirOf(vq),T;vec3 s=atmo(d,T);vec3 org=vec3(0.,RE+120.,0.);float tr=1.;vec3 cl=vec3(0.);
 if(d.y>.012){float a=sph(org,d,RE+C0),b=sph(org,d,RE+C1);b=min(b,a+20000.);float m=dot(d,uS.xyz);
  float ph=mix(.75*(1.-.64)/pow(1.64-1.6*m,1.5),(1.-.04)/pow(1.04+.4*m,1.5),.55)/(4.*PI)*1.0;
  vec3 dummy,sunL=sunT(org+uS.xyz*2500.)*uI*1.0,sky=atmo(vec3(0.,1.,0.),dummy)*1.6+atmo(normalize(vec3(-uS.x,.35,-uS.z)),dummy)*.8,gnd=vec3(.23,.215,.19)*sunL*(max(uS.y,0.)+.04)*.42;
  // крупный шаг, пока пусто; у облака — шаг назад и мелкие: край гладкий, без шума
  float st=(b-a)/float(STEPS),fs=max(st*.2,20.),jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),t=a+st*.5,dist=0.;bool inn=false;int miss=0;
  for(int i=0;i<STEPS*2;i++){if(t>b||tr<.012)break;vec3 p=org+d*t;float c=cloud(p,inn);
   if(!inn){if(c>0.){inn=true;miss=0;t=max(a,t-st)+fs*jt*.6;}else t+=st;continue;}
   if(c>.003){miss=0;float od=0.,ls=60.;vec3 q=p;for(int k=0;k<6;k++){q+=uS.xyz*ls;od+=cloud(q,k<3)*ls;ls*=1.75;}
    float sg=.026,be=exp(-od*sg)*.72+exp(-od*sg*.22)*.28,pw=1.-exp(-c*fs*sg*2.4),hh=clamp((length(p)-RE-C0)/(C1-C0),0.,1.);vec3 L=sunL*be*mix(ph,ph*2.*pw,.45)*4.3+sky*(.42+.58*sqrt(hh))*1.05+gnd*(1.-hh)*(1.-hh);float a1=exp(-c*sg*fs);cl+=tr*L*(1.-a1);if(dist==0.)dist=t;tr*=a1;}
   else if(++miss>7)inn=false;t+=fs;}
  float hz=exp(-dist/42000.);vec3 mixc=s*(1.-tr)*1.02;cl=mix(mixc,cl,hz);}
 o=vec4(s*tr+cl,tr);}`;
const SKYMAP=DIR+`uniform sampler2D uSky;
vec4 skyAt(vec3 d){float e=max(d.y,0.);float v=sqrt(asin(min(e,1.))/1.5707963);float a=atan(d.x,d.z)/6.2831853;return textureLod(uSky,vec2(a,clamp(v,.004,.996)),0.);}
`;
// для фона: кубическая выборка и мелкий шум по краям облаков — карта неба крупнее пикселя экрана
const SKYFINE=`uniform sampler2D uNoise;
vec4 skyFine(vec3 d){float v=sqrt(asin(clamp(d.y,0.,1.))/1.5707963),a=atan(d.x,d.z)/6.2831853;vec2 z=vec2(textureSize(uSky,0)),n=texture(uNoise,vec2(a*31.,v*7.)).rg-.5+(texture(uNoise,vec2(a*97.,v*21.)).ba-.5)*.6;vec2 p=vec2(a,clamp(v,.004,.99))*z+n*vec2(5.,3.6)*z.x/4096.-.5,f=fract(p);p-=f;
 vec2 e=1.-f,w0=e*e*e/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0)/z,h1=(p+1.5+w3/g1)/z;h0.y=max(h0.y,.5/z.y);
 return (textureLod(uSky,h0,0.)*g0.x+textureLod(uSky,vec2(h1.x,h0.y),0.)*g1.x)*g0.y+(textureLod(uSky,vec2(h0.x,h1.y),0.)*g0.x+textureLod(uSky,h1,0.)*g1.x)*g1.y;}
`;
const ENVFS=SKYMAP+`uniform mat3 uF;uniform vec3 uGr;in vec2 vq;out vec4 o;void main(){vec3 d=normalize(uF*vec3(vq*2.-1.,1.));vec3 s=skyAt(vec3(d.x,max(d.y,.01),d.z)).rgb;s=min(s,vec3(6.));o=vec4(mix(s,uGr,smoothstep(.02,-.06,d.y)),1.);}`;
function createSky(g,o){const gl=g.gl,lo=o.low;const W=o.w,H=o.h,sky=g.tex({w:W,h:H,ifmt:gl.RGBA16F,wrap:gl.REPEAT,wrapT:gl.CLAMP_TO_EDGE});const ns=lo?48:64;
  const n3=g.tex({target:gl.TEXTURE_3D,w:ns,h:ns,d:ns,ifmt:gl.RGBA8,wrap:gl.REPEAT,levels:1});const E=128,env=g.tex({target:gl.TEXTURE_CUBE_MAP,w:E,h:E,ifmt:gl.RGBA16F,levels:8});
  // карта облаков: 64×64 км, купола из нескольких шаров
  const mapOf=(cov,seed)=>{const n=512,F=new Float32Array(n*n),r=rng(Math.round(seed*1000)+3),px=64000/n,K=Math.round(230*cov);for(let i=0;i<K;i++){const cx=r()*n,cy=r()*n,R=(520+1500*Math.pow(r(),2.2))/px,H=0.20+0.62*Math.min(1,R*px/1700)*r.range(0.7,1.15),m=3+Math.floor(r()*5);for(let j=0;j<m;j++){const a=r()*6.283,d=j?r()*0.85*R:0,x0=cx+Math.cos(a)*d*1.3,y0=cy+Math.sin(a)*d*0.8,R1=R*(j?r.range(0.4,0.8):1),H1=H*(j?r.range(0.45,1.05):1);for(let y=Math.floor(y0-R1);y<=y0+R1;y++)for(let x=Math.floor(x0-R1);x<=x0+R1;x++){const q=((x-x0)**2+(y-y0)**2)/(R1*R1);if(q>=1)continue;const k=((y+n)%n)*n+(x+n)%n,v=H1*Math.sqrt(1-q);if(v>F[k])F[k]=v}}}
    return g.tex({w:n,h:n,ifmt:gl.R16F,fmt:gl.RED,type:gl.FLOAT,wrap:gl.REPEAT,data:F})};let cmap=null,ck='';
  const pN=g.program('шум3D',FSQ,N3),pS=g.program('небо',FSQ,SKYFS,['STEPS '+(lo?44:84)]),pE=g.program('отражения',FSQ,ENVFS),fb=g.fbo();
  const pA=g.program('воздух',FSQ,HEAD+ATM+`in vec2 vq;out vec4 o;void main(){o=vec4(sunT(vec3(0.,RE+120.,0.)),1.);}`);
  const pH=g.program('дымка',FSQ,HEAD+ATM+`in vec2 vq;out vec4 o;void main(){int i=int(gl_FragCoord.x);vec2 h=normalize(uS.xz+vec2(1e-5,0.));float a=i==0?0.:i==1?.7853982:i==2?1.5707963:3.1415927;vec2 q=vec2(h.x*cos(a)-h.y*sin(a),h.x*sin(a)+h.y*cos(a));vec3 T,c=atmo(normalize(vec3(q.x,.045,q.y)),T)*.5+atmo(normalize(vec3(q.x,.17,q.y)),T)*.5;float y=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(y),.22)*1.28;o=vec4(c,1.);}`);
  const S={sky,env,sh:new Float32Array(36),sun:[1,1,1],haze:new Float32Array(16)};
  S.noise=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,ns,ns);gl.disable(gl.DEPTH_TEST);g.use(pN);for(let z=0;z<ns;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,n3.t,0,z);g.f('uZ',(z+0.5)/ns);g.tri()}};
  // полоса карты неба: k из n
  S.band=(sun,cov,seed,k,n)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sky.t,0);gl.viewport(0,0,W,H);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);const x0=Math.floor(W*k/n),x1=Math.floor(W*(k+1)/n);gl.scissor(x0,0,x1-x0,H);const key=cov+'|'+seed;if(key!==ck){ck=key;g.del(cmap);cmap=mapOf(cov,seed);gl.bindFramebuffer(gl.FRAMEBUFFER,fb)}g.use(pS,{uN3:n3,uMap:cmap});g.f('uS',sun[0],sun[1],sun[2],cov);g.f('uSeed',seed);g.tri();gl.disable(gl.SCISSOR_TEST)};
  // карта отражений, цвет солнца, сферические гармоники
  S.finish=(sun,ground)=>{gl.disable(gl.DEPTH_TEST);const t1=g.tex({w:1,h:1,ifmt:gl.RGBA16F});gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t1.t,0);gl.viewport(0,0,1,1);g.use(pA);g.f('uS',sun[0],sun[1],sun[2],0);g.tri();const px=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,px);g.del(t1);S.sun=[px[0],px[1],px[2]];
    // разложение дымки: 1, cos, cos², cos⁸ угла от солнца — по четырём замерам
    {const t4=g.tex({w:4,h:1,ifmt:gl.RGBA16F}),b=new Float32Array(16);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t4.t,0);gl.viewport(0,0,4,1);g.use(pH);g.f('uS',sun[0],sun[1],sun[2],0);g.tri();gl.readPixels(0,0,4,1,gl.RGBA,gl.FLOAT,b);g.del(t4);for(let k=0;k<3;k++){const c0=b[k],c45=b[4+k],c90=b[8+k],c180=b[12+k],r=Math.SQRT1_2,e=r**8;
      // c0=A+B+C+D, c90=A, c180=A−B+C, c45=A+rB+C/2+eD
      const A=c90,u=c180-A,w=c0-A,v=c45-A,B1=(v-0.5*u-e*(w-u))/(r+0.5-2*e),C=u+B1,D=w-B1-C;S.haze[k]=A;S.haze[4+k]=B1;S.haze[8+k]=C;S.haze[12+k]=D}}
    const F=[[0,0,-1,0,-1,0,1,0,0],[0,0,1,0,-1,0,-1,0,0],[1,0,0,0,0,1,0,1,0],[1,0,0,0,0,-1,0,-1,0],[1,0,0,0,-1,0,0,0,1],[-1,0,0,0,-1,0,0,0,-1]];
    gl.viewport(0,0,E,E);g.use(pE,{uSky:sky});g.f('uGr',ground[0],ground[1],ground[2]);for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,env.t,0);gl.uniformMatrix3fv(g.cur.u.uF,false,new Float32Array(F[f]));g.tri()}g.mips(env);
    const sh=Array.from({length:9},()=>[0,0,0]);let ws=0;const L=3,n=E>>L,buf=new Float32Array(n*n*4);for(let f=0;f<6;f++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,env.t,L);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,buf);const m=F[f];
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(x+0.5)/n*2-1,b=(y+0.5)/n*2-1,w=1/Math.pow(1+a*a+b*b,1.5),d=nrm3([m[0]*a+m[3]*b+m[6],m[1]*a+m[4]*b+m[7],m[2]*a+m[5]*b+m[8]]),k=(y*n+x)*4;ws+=w;
        const B=[0.282095,0.488603*d[1],0.488603*d[2],0.488603*d[0],1.092548*d[0]*d[1],1.092548*d[1]*d[2],0.315392*(3*d[2]*d[2]-1),1.092548*d[0]*d[2],0.546274*(d[0]*d[0]-d[1]*d[1])];for(let i=0;i<9;i++)for(let c=0;c<3;c++)sh[i][c]+=buf[k+c]*B[i]*w}}
    // свёртка с косинусом и нормировка: сразу «освещённость/π»
    const A=[1,2/3,2/3,2/3,0.25,0.25,0.25,0.25,0.25],Y=[0.282095,0.488603,0.488603,0.488603,1.092548,1.092548,0.315392,1.092548,0.546274];// рассеянный свет неба усилен до натурного отношения к солнцу (~1:6) и чуть менее синий — как после баланса белого
    for(let i=0;i<9;i++){const y=0.3*sh[i][0]+0.59*sh[i][1]+0.11*sh[i][2];for(let c=0;c<3;c++)S.sh[i*4+c]=(sh[i][c]*0.62+y*0.38)*AMB*4*Math.PI/ws*A[i]*Y[i]}};
  return S}
// фон: карта неба, солнечный диск; карта медленно поворачивается — облака плывут
const SKYBG={vs:`out vec2 vq;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vq=p;gl_Position=vec4(p,1.,1.);}`,
 fs:(F)=>F+SKYMAP+SKYFINE+`in vec2 vq;out vec4 o;void main(){vec4 a=uInvVP*vec4(vq,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam.xyz);vec4 s=skyFine(vec3(d.x,max(d.y,.0),d.z));vec3 c=s.rgb*mix(vec3(1.),vec3(.98,1.12,1.42),s.a*smoothstep(0.,.35,d.y));c*=mix(vec3(1.),vec3(1.09,.91,1.05),smoothstep(.32,.06,uSun.y));c=mix(hazeAt(d),c,smoothstep(-.004,.075,d.y));float m=dot(d,uSun.xyz);c+=uSunC.rgb*(smoothstep(.99994,.99997,m)*220.*s.a*s.a+pow(max(m,0.),900.)*.8*s.a+pow(max(m,0.),60.)*.05);o=vec4(c,1.);}`};
return {SKYBG,SKYMAP,createSky};})();
// ---------- facade.mjs ----------
const $facade=(function(){
/*
 * Шейдер стены. По строке таблицы фасадов для каждой точки находит этаж и
 * окно и считает: рельеф лепнины с тенями от солнца, нишу с откосами, раму,
 * стекло с отражением домов напротив, занавески, роллеты и комнату за окном,
 * витрины, двери и ворота. Всё — формулами, поэтому резко на любом
 * расстоянии и почти ничего не стоит по памяти.
 */
const FACADE_VS=(F)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in uint aW;
uniform sampler2D uWalls;out vec3 vP;out vec2 vT;flat out vec3 vN;flat out vec4 w0;flat out vec4 w1;flat out vec4 w2;flat out vec4 w3;flat out vec4 w4;flat out vec4 w5;flat out vec4 w6;flat out vec4 w7;
void main(){int i=int(aW);ivec2 b=ivec2((i%256)*8,i/256);w0=texelFetch(uWalls,b,0);w1=texelFetch(uWalls,b+ivec2(1,0),0);w2=texelFetch(uWalls,b+ivec2(2,0),0);w3=texelFetch(uWalls,b+ivec2(3,0),0);w4=texelFetch(uWalls,b+ivec2(4,0),0);w5=texelFetch(uWalls,b+ivec2(5,0),0);w6=texelFetch(uWalls,b+ivec2(6,0),0);w7=texelFetch(uWalls,b+ivec2(7,0),0);
 vP=aP;vT=aT;vN=aN.xyz;gl_Position=uVP*vec4(aP,1.);}`;
const FACADE_FS=(H)=>H+`
in vec3 vP;in vec2 vT;flat in vec3 vN;flat in vec4 w0;flat in vec4 w1;flat in vec4 w2;flat in vec4 w3;flat in vec4 w4;flat in vec4 w5;flat in vec4 w6;flat in vec4 w7;
uniform sampler2D uNoise;layout(location=0) out vec4 oC;
int kb;float bw;
bool bit(int b){return (kb&b)!=0;}
vec3 unp(float f){float r=floor(f/65536.),g=floor((f-r*65536.)/256.);vec3 c=vec3(r,g,f-r*65536.-g*256.)/255.;return c*c;}
// доля полосы |d|<w в пикселе ширины f
float bc(float d,float w,float f){return clamp((min(d+.5*f,w)-max(d-.5*f,-w))/f,0.,1.);}
float cv(float d,float f){return clamp(d/f+.5,0.,1.);}
struct Op{int t;float hw,y0,y1,dep,arch,r,r2;};
Op opAt(vec2 p,out vec2 l,out float fh,out vec2 id){Op o;o.t=0;o.hw=1.;o.y0=0.;o.y1=1.;o.dep=.2;o.arch=0.;bool g=p.y<w1.x;float fl=g?0.:1.+floor((p.y-w1.x)/w1.y);fh=g?w1.x:w1.y;l.y=g?p.y:p.y-w1.x-(fl-1.)*w1.y;
 float bf=(p.x-w1.w)/bw,b=floor(bf);l.x=(bf-b-.5)*bw;id=vec2(b,fl);o.r=hf3(b,fl,w0.w);o.r2=hf3(b+31.,fl,w0.w);
 if(w1.z<.5||b<0.||b>=w1.z||p.y>w0.z-.15||p.y<0.)return o;
 if(g&&bit(2)){int m=b<12.?(int(w4.x+.5)>>(2*int(b)))&3:0;
  if(m==1){o.t=2;o.hw=bw*.5-.16;o.y0=.46;o.y1=min(w1.x-1.02,3.32);o.dep=.16;return o;}
  if(m==2){o.t=3;o.hw=.92;o.y0=.26;o.y1=3.08;o.dep=.34;return o;}
  if(m==3){o.t=4;o.hw=min(1.45,bw*.5-.12);o.y0=.0;o.y1=3.55;o.dep=.5;o.arch=.55;return o;}}
 o.t=1;o.hw=w5.x*.5;o.y0=w5.z+(g?(w1.x-w1.y)*.55+.06:0.);o.y1=o.y0+w5.y;o.dep=w5.w;o.arch=w6.x;
 if(!g&&b<20.&&((int(w4.y+.5)>>int(b))&1)==1){o.t=5;o.y0=.05;}return o;}
float topOf(Op o,float x,float s){if(o.arch<=0.)return o.y1;float k=min(abs(x)/(o.hw+s),1.);return o.y1-o.arch*(1.-sqrt(1.-k*k));}
// рельеф: x — выступ в метрах, y — материал: 0 стена, 1 отделка, 2 цоколь
vec2 relief(vec2 p){vec2 l,id;float f;Op o=opAt(p,l,f,id);float h=0.,t=0.;float gh=w1.x,H=w0.z;
 if(bit(2)){if(p.y<w4.z){h=.05;t=2.;}
  else if(p.y<gh&&bit(4)&&o.t!=2){float q=(p.y-w4.z)/.44,row=floor(q),rx=fract((p.x+mod(row,2.)*.45)/.9)*.9;float j=min(min(fract(q),1.-fract(q))*.44,min(rx,.9-rx));h=.03*smoothstep(.004,.024,j);}
  if(p.y>gh){if(bit(512)&&p.y>H-1.&&p.y<H){h=.04;t=1.;}
   if(bit(8)){float e=min(p.x,w0.x-p.x),q=(p.y-gh)/.5;if(e<(mod(floor(q),2.)<.5?.60:.42)&&p.y<H-1.){h=max(h,.05*smoothstep(.004,.024,min(fract(q),1.-fract(q))*.5));t=1.;}}
   if(bit(16)&&p.y<H-.95){float d=abs(fract((p.x-w1.w)/bw+.5)-.5)*bw;if(d<.21){h=max(h,.08);t=1.;}}}
  if(bit(64)&&abs(p.y-gh)<.13){h=max(h,.10);t=1.;}}
 if(o.t==1||o.t==5){float s=w6.w,tp=topOf(o,l.x,s);float d=max(abs(l.x)-o.hw,max(o.y0-l.y,l.y-tp));
  if(s>0.&&d>0.&&d<s&&l.y>o.y0-.01){h=max(h,.045+.022*step(s-.045,d));t=1.;}
  if(o.t==1&&l.y<=o.y0&&l.y>o.y0-.11&&abs(l.x)<o.hw+s+.06){h=max(h,.12);t=1.;}
  if(w7.z>0.&&id.y>.5){float y=l.y-tp-s-.10;if(y>0.&&y<.17&&abs(l.x)<o.hw+s+.14){h=max(h,.17);t=1.;}}}
 if(o.t==3||o.t==4){float d=max(abs(l.x)-o.hw,l.y-topOf(o,l.x,.28));if(d>0.&&d<.27){h=max(h,.07+.03*step(.2,d));t=1.;}}
 return vec2(h,t);}
void main(){kb=int(w3.w+.5);bw=(w0.x-2.*w1.w)/max(w1.z,1.);
 vec3 N=normalize(vN),U=vec3(0.,1.,0.),T=cross(N,U);vec2 p=vT;vec2 fw=max(fwidth(p),vec2(2e-4));float fm=max(fw.x,fw.y);
 vec3 V=normalize(uCam.xyz-vP);vec3 vt=vec3(dot(-V,T),-V.y,min(dot(-V,N),-.05));vec2 sl=vt.xy/(-vt.z);
 vec3 L=uSun.xyz;vec3 lt=vec3(dot(L,T),L.y,dot(L,N));vec2 ls=lt.xy/max(lt.z,.04);
 vec2 l,id;float fh;Op op=opAt(p,l,fh,id);float sh=lt.z>0.?sunShadow(vP,N):0.;float night=uSun.w;
 float tp=topOf(op,l.x,0.),cI=0.;
 bool sdoor=op.t==2&&op.r<.62;if(sdoor&&l.x>op.hw-1.02)op.y0=.10;
 if(op.t>0){cI=bc(l.x,op.hw,fw.x)*bc(l.y-(op.y0+tp)*.5,(tp-op.y0)*.5,fw.y);}
 float sdf=mod(w0.w*.6180339,1.);vec3 c1=vec3(0.),c2=vec3(0.);
 vec3 amb;float occ;
 // ---------- стена ----------
 if(cI<.999){vec2 rl=relief(p);int lay=int(w2.w+.5);vec3 col=w2.rgb;if(rl.y>1.5){col=unp(w7.w);lay=int(w4.w+.5);}else if(rl.y>.5){col=w3.rgb;lay=0;}else if(p.y<w1.x&&bit(6)&&bit(4)){lay=0;}
  vec2 uv=p+vec2(sdf*37.,sdf*11.);vec4 a=matA(uv,lay),n=matN(uv,lay);vec3 alb=mix(a.rgb,a.rgb*col,a.a);
  vec4 m1=texture(uNoise,vP.xz*.021+vP.y*.013+sdf),m2=texture(uNoise,vec2(p.x*.31+sdf*3.,p.y*.021)),m3=texture(uNoise,p*.09+sdf*7.);
  float rough=n.w,cav=n.z;vec2 gn=n.xy;
  // осыпавшаяся штукатурка до кирпича
  if(bit(4096)&&rl.y<.5&&lay!=2){float k=m3.r*.62+m3.b*.38+.10*smoothstep(3.5,0.,p.y)-.05*step(.5,float(bit(2)));float q=smoothstep(.655,.668,k);if(q>0.){vec4 b=matA(uv,2),bn=matN(uv,2);vec3 bc_=mix(b.rgb,b.rgb*vec3(.33,.13,.085),b.a);alb=mix(alb,bc_,q);gn=mix(gn,bn.xy,q);cav*=mix(1.,.8,q);}
   float e=smoothstep(.640,.655,k)*(1.-q);alb*=1.-.35*e;}
  // разводы, потёки под подоконниками и карнизом, грязь у земли
  vec4 m4=texture(uNoise,vec2(p.x*.83+sdf*5.,p.y*.017+sdf));float dirt=(.16*smoothstep(.55,.95,m2.g)+.20*smoothstep(.60,.95,m4.r))*smoothstep(-.3,1.,p.y/w0.z)+.30*smoothstep(.45,.85,m4.g)*exp(-max(w0.z-p.y,0.)*.42)+.22*smoothstep(.55,.85,m3.g);
  if(op.t==1&&l.y<op.y0&&abs(l.x)<op.hw+.25)dirt+=.42*exp(-(op.y0-l.y)*1.1)*smoothstep(.35,.7,texture(uNoise,vec2(p.x*1.7,p.y*.05)).b);
  dirt+=smoothstep(1.3,0.,p.y+m1.g*.8-.4)*.42;if(bit(256)||bit(32))dirt*=1.35;alb*=mix(vec3(1.),vec3(.52,.49,.45),clamp(dirt,0.,.85));alb*=.84+.34*m1.r;
  float rs=1.,ao=1.;
  if(fm<.09){float w=smoothstep(.09,.035,fm);float e=max(.007,fm*.8);vec2 g=vec2(relief(p+vec2(e,0.)).x-relief(p-vec2(e,0.)).x,relief(p+vec2(0.,e)).x-relief(p-vec2(0.,e)).x)/(2.*e);gn-=clamp(g,-1.6,1.6)*w;
   if(lt.z>0.&&sh>0.){float s=0.;s+=step(rl.x+.022,relief(p+ls*.022).x);s+=step(rl.x+.05,relief(p+ls*.05).x);
#ifndef LOWQ
    s+=step(rl.x+.085,relief(p+ls*.085).x);s+=step(rl.x+.13,relief(p+ls*.13).x);
#endif
    rs=mix(1.,step(s,.5),w);}
   ao=1.-.35*w*smoothstep(.0,.1,relief(p+vec2(0.,.10)).x-rl.x);}
  gn*=smoothstep(.12,.01,fm)*.85+.15;vec3 Nn=normalize(T*gn.x+U*gn.y+N*sqrt(max(1.-dot(n.xy,n.xy),.1)));
  Surf s=surf(vP,N);s.N=Nn;s.alb=alb;s.rough=rough;s.ao=cav*ao;s.sh=sh*rs;c1=shade(s);}
 // ---------- проём ----------
 if(cI>.001){ambientAt(vP+N*.7,N,amb,occ);vec3 sunN=uSunC.rgb*max(lt.z,0.)*sh;float dep=op.dep;vec2 q=l+sl*dep;float tq=topOf(op,q.x,0.);
  float ex=op.hw-abs(q.x),e0=q.y-op.y0,e1=tq-q.y,ed=min(ex,min(e0,e1));float kP=fm>.12?1.:cv(ed,fm*1.2);
  // солнце внутри ниши
  vec2 sq=q+ls*dep;float sf=.012+dep*.05+fm;float lit=lt.z>0.?cv(op.hw-abs(sq.x),sf)*cv(topOf(op,sq.x,0.)-sq.y,sf)*cv(sq.y-op.y0,sf):0.;if(fm>.12)lit=mix(lit,.55,smoothstep(.12,.4,fm));
  vec3 cp=vec3(0.),cr=vec3(0.);
  if(kP<1.){// откосы
   float tx=sl.x>0.?(op.hw-l.x)/sl.x:sl.x<0.?(-op.hw-l.x)/sl.x:1e3,ty=sl.y>0.?(tp-l.y)/sl.y:sl.y<0.?(op.y0-l.y)/sl.y:1e3;bool sd=tx<ty;float z=clamp(min(tx,ty),0.,dep);vec3 rn=sd?-sign(sl.x)*T:vec3(0.,-sign(sl.y),0.);vec2 r=l+sl*z,er=r+ls*z;float rl_=lt.z>0.?max(dot(rn,L),0.)*sh*(sd?cv(topOf(op,er.x,0.)-er.y,.03)*cv(er.y-op.y0,.03):cv(op.hw-abs(er.x),.03)):0.;
   vec3 ra=(op.t==2?w3.rgb*.5:mix(w2.rgb,w3.rgb,.6))*.9;vec3 a2;float o2;a2=shIrr(normalize(rn+N))*occ;cr=ra*(uSunC.rgb*rl_+(a2+amb*.35)*mix(.85,.40,z/dep));}
  if(kP>0.){float ao=mix(.62,1.,smoothstep(0.,.22,ed));vec3 frameC=unp(w7.x);float fr=0.,shut=0.;vec3 shC=vec3(0.);float glz=1.;float fmx=fw.x+abs(sl.x)*0.,fy=fw.y;vec3 pl=vec3(0.);float hh=op.y1-op.y0;
   float spill=1.;vec3 roomC=vec3(0.);
   if(op.t==3||op.t==4){// дверь: филёнки, фрамуга
    float dr=hf3(w0.w,3.,9.);vec3 wd=dr<.35?vec3(.16,.075,.035):dr<.5?vec3(.035,.085,.055):dr<.62?vec3(.20,.03,.025):dr<.74?vec3(.03,.05,.11):dr<.88?vec3(.26,.16,.08):vec3(.16,.16,.16);vec4 wa=matA(q*vec2(1.,1.)+w0.w*.1,13),wn=matN(q+w0.w*.1,13);float lw=op.hw-.06;float x=abs(q.x)-.012;float tr=op.y1-.72;vec2 n2=wn.xy*.5;float bev=0.;
    float px=min(x-.11,lw-.11-x);vec4 ys=vec4(op.y0+.16,op.y0+.82,op.y0+.94,tr-.14);float py=max(min(q.y-ys.x,ys.y-q.y),min(q.y-ys.z,ys.w-q.y));float pd=min(px,py);float ins=smoothstep(0.,.018,pd)-smoothstep(.05,.075,pd);bev=(smoothstep(-.01,.0,pd)-smoothstep(.02,.03,pd));n2+=(px<py?vec2(sign(q.x)*(x-.11<lw-.11-x?-1.:1.),0.):vec2(0.,(q.y<ys.y?(q.y-ys.x<ys.y-q.y):(q.y-ys.z<ys.w-q.y))?-1.:1.))*bev*.55*smoothstep(.04,.01,fm);
    vec3 da=wd*wa.rgb*1.15*(1.-.45*bc(q.x,.008,fw.x))*(1.-.25*ins*0.);if(q.y>tr+.05&&op.t==3){fr=max(max(bc(ex-.03,.03,fw.x),bc(e1-.03,.03,fy)),max(bc(q.x,.02,fw.x),bc(fract(q.x*2.5)*.4-.2,.015,fw.x)));}
    else{fr=1.;frameC=da;glz=0.;}
    vec3 dn=normalize(T*n2.x+U*n2.y+N);Surf s=surf(vP,N);s.N=dn;s.alb=frameC;s.rough=.42;s.ao=ao;s.sh=sh*lit;pl=shade(s);
    float hd=length(vec2(x-.09,q.y-op.y0-1.02));pl=mix(pl,vec3(.75,.55,.22)*(amb*1.6+sunN*lit),cv(.035-hd,fm));}
   else{// рама
    float fo=op.t==2?.055:.06;fr=1.-(1.-(1.-cv(ex-fo,fw.x)))*(1.-(1.-cv(e0-fo,fy)))*(1.-(1.-cv(e1-fo,fy)));float nm=op.t==2?max(1.,floor(op.hw*2./1.35+.5)):w6.y+1.;float cell=2.*op.hw/nm,mx=(fract((q.x+op.hw)/cell+.5)-.5)*cell;fr=max(fr,bc(mx,op.t==2?.028:.052,fw.x));
    float trn=op.t==2?0.:w6.z;if(trn>0.){float ty=op.y0+hh*trn;fr=max(fr,bc(q.y-ty,.045,fy));}if(op.t==5)fr=max(fr,bc(q.y-op.y0-.45,.05,fy));
    if(op.t==2){frameC=sdf<.3?vec3(.045):sdf<.5?vec3(.13,.07,.04):sdf<.7?vec3(.05,.09,.07):sdf<.85?vec3(.35,.34,.32):vec3(.20,.05,.045);fr=max(fr,bc(q.y-2.55,.03,fy)*step(3.,op.y1));}
    if(bit(2048)&&op.t!=2){float bx=1.-cv(e1-.20,fy);fr=max(fr,bx);frameC=mix(frameC,unp(w7.y),bx);}
    // роллета
    float sr=op.t==1||op.t==5?(bit(2048)?(op.r2<.62?0.:pow(op.r,1.4)):(op.r2>.93?op.r:0.)):0.;if(night>.5&&op.t!=2)sr=max(sr,op.r2>.55?.75:0.);
    if(sr>0.){vec2 qs=l+sl*(dep-.05);float yy=op.y1-hh*sr;shut=cv(qs.y-yy,fy);float s1=fract(qs.y/.052);vec3 sc=unp(w7.y);float sg=mix(1.,.72+.42*s1,smoothstep(.03,.008,fm));shC=sc*sg*(amb*.9*ao+sunN*lit);}
    // деревянные ставни у маленьких домов — открыты, рисуются на стене ниже
    Surf s=surf(vP,N);s.alb=frameC*(.86+.2*hf3(id.x,id.y,w0.w+5.));s.rough=.5;s.ao=ao;s.sh=sh*lit;pl=s.alb*(uSunC.rgb*max(lt.z,0.)*s.sh+amb*ao);
    // тень рамы на стекле — тонкая тёмная линия
    ao*=1.-.35*smoothstep(.10,.0,min(ex,e1))*(1.-fr);}
   // стекло и то, что за ним
   if(glz>0.&&fr<.999&&shut<.999){float rr=op.r,r3=hf3(id.x+7.,id.y+3.,w0.w);vec2 qg=l+sl*(dep+.03);vec3 room=vec3(0.);float curt=0.;
    if(op.t==2){// магазин: 0 — полки, 1 — кафе, 2 — одежда, 3 — пекарня
     int ks=w7.z==0.?0:((int(abs(w7.z)+.5)-1)>>(2*int(id.x)))&3;
     float W=bw*.5+.9+1.1*hf3(id.x,w0.w,4.),H=w1.x-.75,D=3.4+sdf*1.8;vec3 rd=vec3(sl,1.);float tx=max(sl.x>0.?W-qg.x:W+qg.x,0.)/max(abs(sl.x),1e-4),tz=min(D,tx),ty=max(sl.y>0.?H-qg.y:qg.y-.06,0.)/max(abs(sl.y),1e-4),tt=min(tz,ty);vec3 h=vec3(qg,0.)+rd*tt;float x0=p.x-l.x,gx=x0+h.x,rv=hf3(w0.w,float(ks),6.),lamp=.55+.45*sdf;vec3 em=vec3(0.),warm=ks==1?vec3(1.,.70,.42):ks==3?vec3(1.,.83,.60):mix(vec3(1.,.80,.56),vec3(.95,.97,1.),step(.6,sdf));bool back=tx>=D;
     if(tz<ty){float cx=back?gx:h.z*1.3+w0.w;
      if(ks==0){vec3 sv=matA(vec2(cx,h.y-.1),16).rgb;sv=mix(vec3(dot(sv,vec3(.3,.59,.11))),sv,.42)*vec3(1.08,1.,.88);room=mix(sv,vec3(.62,.58,.52),step(H-.55,h.y))*(.65+.5*texture(uNoise,vec2(gx*.2,.3)).r);}
      else if(ks==1){vec3 wl=rv<.35?vec3(.36,.23,.13):rv<.65?vec3(.11,.19,.155):vec3(.50,.39,.26);room=mix(wl,wl*.5*(.75+.25*step(.05,fract(cx/.7))),step(h.y,1.05));float i1=floor(cx/1.5+.3);vec2 f=vec2((fract(cx/1.5+.3)-.5)*1.5,h.y-1.8);float w=.20+.22*hf3(i1,w0.w,3.),v=.20+.12*hf3(i1,w0.w,5.);room=mix(room,vec3(.03),step(abs(f.x),w+.03)*step(abs(f.y),v+.03));room=mix(room,mix(vec3(.55,.48,.38),vec3(.24,.32,.35),hf3(i1,w0.w,8.))*(.6+.7*texture(uNoise,f*.7+i1*.3).r),step(abs(f.x),w)*step(abs(f.y),v));}
      else if(ks==2)room=mix(vec3(.68,.66,.62),vec3(.50,.44,.38),step(.5,rv))*mix(.6,1.,step(.12,h.y));
      else{vec2 g=abs(fract(vec2(cx,h.y)/vec2(.30,.15))-.5);room=mix(vec3(.72,.71,.66),vec3(.50,.49,.46),step(.465,max(g.x,g.y))*smoothstep(.03,.008,fm));
       if(back&&h.y>1.22&&h.y<2.20){float r1=(h.y-1.22)/.327,ry=fract(r1),i1=floor(cx/.27);float kk=hf3(i1,floor(r1),w0.w);vec2 e=vec2((fract(cx/.27)-.5)*1.1,(ry-.30)*(1.1+.5*kk));float lo=smoothstep(.42,.36,length(e))*step(kk,.9);room=mix(vec3(.26,.165,.09)*(.6+.4*ry),mix(vec3(.46,.23,.08),vec3(.66,.43,.19),kk)*(1.15-1.1*abs(e.y)),lo);room=mix(room,vec3(.40,.27,.16),step(ry,.09));}
       else if(back&&h.y>2.34&&h.y<2.92){float bx=fract(cx/1.15),i1=floor(cx/1.15);if(bx>.05&&bx<.95){room=vec3(.028,.030,.030);float ln=fract((h.y-2.40)/.085);room+=vec3(.45,.44,.40)*step(.35,ln)*step(ln,.60)*step(.12,bx)*step(bx,.35+.45*hf3(floor((h.y-2.40)/.085),i1,3.));}}}}
     else if(sl.y>0.){vec2 g=abs(fract(vec2(gx*.55,h.z*.55))-.5);room=ks==1?vec3(.16,.12,.09):vec3(.55);if(ks==1)em+=warm*2.4*step(length(g),.045);else room+=3.6*step(max(g.x,g.y*.4),.09);}
     else{room=vec3(.26,.19,.13)*(.8+.4*step(.5,fract((gx+h.z)*1.2)));if(ks==3)room=mix(vec3(.50,.48,.44),vec3(.13,.12,.11),mod(floor(gx/.3)+floor(h.z/.3),2.));}
     // слои обстановки, от дальних к ближним
     if(ks==1){float zc=D-.95;vec2 c=qg+sl*zc;if(zc<tt&&c.y<1.62){float u=x0+c.x;if(c.y<1.10)room=c.y>1.04?vec3(.44,.36,.26):vec3(.17,.095,.05)*(.7+.3*step(.07,fract(u/.16)));else if(abs(fract(u/2.9)-.5)*2.9<.34&&c.y<1.55)room=vec3(.30,.29,.28)*(.6+.6*step(1.32,c.y));else if(abs(fract(u/2.9+.4)-.5)*2.9<.5&&c.y<1.10+.20*hf3(floor(u/.09),w0.w,2.)&&fract(u/.09)>.25)room=mix(vec3(.10,.16,.07),vec3(.34,.20,.08),hf3(floor(u/.09),w0.w,7.));}
      float cu=1.55;if(sl.y<0.){float t1=(qg.y-.75)/-sl.y;if(t1<tt){vec2 a1=vec2(x0+qg.x+sl.x*t1,t1);vec2 e=vec2((fract(a1.x/cu)-.5)*cu,a1.y-1.15);if(dot(e,e)<.115)room=vec3(.36,.24,.14)*(1.1-dot(e,e)*3.);}}
      c=qg+sl*1.15;if(1.15<tt){float u=(fract((x0+c.x)/cu)-.5)*cu;if(c.y<.74&&abs(u)<.028)room=vec3(.03);
       // стулья
       float su=abs(abs(u)-.52);if(su<.19&&c.y<.86&&(c.y>.80||abs(c.y-.45)<.022||su>.165))room=vec3(.09,.05,.028);
       if(c.y>2.12&&abs(u)<.006)room=vec3(.02);float bl=length(vec2(u,(c.y-2.06)*1.15));if(bl<.15&&c.y>1.99){room=vec3(.05,.06,.055);if(c.y<2.03)em+=warm*3.;}else em+=warm*.30*exp(-bl*bl*9.);}}
     else if(ks==2){vec2 c=qg+sl*2.2;if(2.2<tt){float u=x0+c.x,g1=floor(u/1.75),gu=fract(u/1.75);if(gu>.13){float i1=floor(u/.07),k1=hf3(i1,w0.w,8.),g2=hf3(g1,w0.w,2.);float hem=.52+.38*g2+.10*k1;if(c.y>hem&&c.y<1.50-.05*abs(fract(u/.07)-.5)){vec3 cl=.5+.5*cos(6.283*(g2*2.+k1*.18+vec3(0.,.30,.62)));cl=mix(vec3(dot(cl,vec3(.33))),cl,.35)*(.25+.75*hf3(i1,g1,4.));room=cl*(.55+.9*(.5-abs(fract(u/.07)-.5)));}else if(abs(c.y-1.56)<.014)room=vec3(.35);}else if(abs(gu-.065)*1.75<.014&&c.y<1.56)room=vec3(.30);}
      // манекены у стекла
      c=qg+sl*.62;float mu=1.18,u=x0+c.x,i1=floor(u/mu);u=(fract(u/mu)-.5)*mu;float y=c.y-op.y0;if(.62<tt&&hf3(i1,w0.w,12.)<.82){vec3 cl=.5+.5*cos(6.283*(hf3(i1,w0.w,13.)*2.+vec3(0.,.33,.67)));cl=mix(vec3(dot(cl,vec3(.33))),cl,.45)*(.18+.5*hf3(i1,w0.w,14.));float bh=hf3(i1,w0.w,15.),lg=.30+.25*bh;float ww=y<lg?0.:y<.78?mix(.20+.05*bh,.135,smoothstep(lg,.78,y)):y<1.12?mix(.135,.215,smoothstep(.78,1.08,y)):y<1.20?mix(.20,.05,(y-1.12)/.08):y<1.27?.042:0.;if(abs(u)<ww)room=cl*(1.15-1.5*abs(u)/.3)*(y>1.19?0.:1.)+(y>1.19?vec3(.62,.55,.48):vec3(0.));if(length(vec2(u,(y-1.38)*.78))<.085)room=vec3(.66,.60,.53)*(1.05-2.*abs(u));if(y<lg&&abs(u)<.012)room=vec3(.45);if(y<.03&&abs(u)<.17)room=vec3(.35);}}
     else if(ks==3){float zc=1.30;vec2 c=qg+sl*zc;if(zc<tt&&c.y<1.28){float u=x0+c.x;if(c.y<.52)room=vec3(.42,.31,.20)*(.8+.2*step(.06,fract(u/.45)));else if(c.y>1.24)room=vec3(.55,.54,.50);else{float r1=(c.y-.54)/.235,ry=fract(r1),i1=floor(u/.125),kk=hf3(i1,floor(r1)+7.,w0.w);vec2 e=vec2(fract(u/.125)-.5,(ry-.27)*1.5);float lo=smoothstep(.45,.36,length(e))*step(kk,.93);vec3 gd=kk<.35?vec3(.62,.36,.12):kk<.55?vec3(.24,.115,.055):kk<.75?vec3(.72,.50,.44):vec3(.78,.70,.55);room=mix(vec3(.50,.47,.42)*(.6+.35*ry),gd*(1.15-.9*abs(e.y)),lo);room=mix(room,vec3(.62),step(ry,.06));room*=1.45;}}}
     else{// горка с мелочами: две ступени, коробки и вазы
      for(int k=1;k>=0;k--){float zd=k==1?.78:.42,tp=op.y0+(k==1?.44:.17);vec2 c=qg+sl*zd;if(zd>=tt||c.y<op.y0-.1)continue;float bx=x0+c.x,cl=k==1?.27:.33,i1=floor(bx/cl),u=(fract(bx/cl)-.5)*cl,hc=hf3(i1,w0.w,float(2+k)),kd=hf3(i1,w0.w,float(21+k)),y=c.y-tp;
       if(y<0.){room=mix(vec3(.60,.56,.48),vec3(.13,.09,.07),step(.5,rv))*(y>-.02?1.1:.72);continue;}
       float hg=.09+.20*hc,wd=kd<.45?.10:kd<.8?.045+.035*sin(clamp(y/hg,0.,1.)*3.1)*(1.4-y/hg):.075;if(hc>.12&&y<hg&&abs(u)<wd){vec3 ic=.5+.5*cos(6.283*(hc*3.+vec3(0.,.30,.62)));ic=mix(vec3(.72,.66,.56),ic,.30)*(.30+.60*kd);if(kd<.45&&abs(y-hg*.55)<hg*.16)ic=mix(ic,vec3(.80,.77,.70),.75);room=ic*(1.12-abs(u)/wd*.45);}}}
     room*=warm*lamp*mix(.20,.9,night)*exp(-tt*.10);room+=em*mix(.30,.75,night)+vec3(1.,.95,.85)*sunN*lit*.018;}
    else if(op.t==3){room=vec3(.02,.018,.015)+vec3(1.,.7,.4)*night*.5;}
    else{float W=bw*.5,H=fh-.32,D=4.2;vec3 rd=vec3(sl,1.);float tx=(sl.x>0.?W-qg.x:W+qg.x)/max(abs(sl.x),1e-4),ty=(sl.y>0.?H-qg.y:qg.y-.02)/max(abs(sl.y),1e-4);float t=clamp(min(tx,ty),0.,D);vec3 h=vec3(qg,0.)+rd*t;vec3 wc=mix(vec3(.62,.56,.46),mix(vec3(.45,.52,.56),vec3(.66,.60,.62),r3),rr);
     if(t==D){room=wc;vec2 f=vec2(h.x+rr*2.-1.,h.y);room=mix(room,vec3(.18,.11,.07),step(abs(f.x),.48)*step(f.y,2.05));room=mix(room,vec3(.30,.26,.2),step(abs(h.x-W*.5),.35)*step(abs(h.y-1.7),.28));}else if(t==ty)room=sl.y>0.?vec3(.74):vec3(.24,.15,.09);else room=wc*.85;
     float day=(.030+.06*occ)*exp(-t*.38);vec3 li=(amb*2.2+sunN*.35)*day*2.2;float on=step(hf3(id.x+3.,id.y,w0.w+1.),.52)*night;vec3 lm=mix(vec3(1.,.62,.30),vec3(1.,.82,.60),r3);room=room*(li+lm*on*(.55+.6*step(.0,sl.y)*.2)*(1.2-.12*t));
     // занавески: тюль и шторы
     vec2 cq=l+sl*(dep+.14);float open=mix(.38,1.15,rr),fo=.70+.30*sin(cq.x*46.+sin(cq.y*2.3+rr*9.)*1.3);fo=mix(fo,.85,smoothstep(.02,.07,fm));vec3 cc=mix(vec3(.80,.77,.70),mix(vec3(.62,.50,.36),vec3(.52,.58,.60),r3),step(.62,op.r2));float drape=step(open*op.hw,abs(cq.x));float net=step(r3,.42)*.62;curt=max(net,drape*.96);vec3 cl=cc*fo*((amb*.62+sunN*lit*.62)*.72+lm*on*.55);room=mix(room,cl,curt);}
    float fr0=.055;vec2 wob=(vec2(hf3(id.x,id.y,31.+floor((q.x+op.hw)/max(op.hw,.1))),hf3(id.x,id.y,47.))-.5)*.022;wob+=vec2(sin(q.y*5.+rr*20.),sin(q.x*6.+rr*9.))*.0035*step(op.t==2?1.:0.,.5);vec3 gn=normalize(N+T*wob.x+U*wob.y);vec3 R=reflect(-V,gn);float F=fr0+(1.-fr0)*pow(1.-max(dot(gn,V),0.),5.);
    vec3 re=envRefl(vP,R,.03+min(fm*.6,.35),occ,fm<.25?QTRACE:0);vec3 hv=normalize(L+V);float gli=ggx(max(dot(gn,hv),0.),.0014+fm*.004);re+=uSunC.rgb*min(gli,2500.)*.35*sh*step(0.,lt.z);
    vec3 g=room*(1.-F)*.86+re*F*mix(.75,1.,ao);pl=mix(g,pl,fr);}
   pl=mix(pl,shC,shut);cp=pl;}
  c2=mix(cr,cp,kP);}
 oC=vec4(fogged(mix(c1,c2,cI),vP),1.);}`;
return {FACADE_FS,FACADE_VS};})();
// ---------- out.mjs ----------
const $out=(function(){
/*
 * Сборка геометрии по квадратам местности: видимое рисуется, остальное —
 * нет. Три потока: стены (W, с номером строки в таблице фасадов), прочие
 * поверхности (S) и повторяющиеся детали (I: один образец — много копий).
 */
const {Buf}=$core;
const packN=(x,y,z)=>((Math.round(x*127)&255)|((Math.round(y*127)&255)<<8)|((Math.round(z*127)&255)<<16))>>>0;
const packC=(c,a)=>((Math.round(Math.sqrt(Math.min(1,Math.max(0,c[0])))*255))|(Math.round(Math.sqrt(Math.min(1,Math.max(0,c[1])))*255)<<8)|(Math.round(Math.sqrt(Math.min(1,Math.max(0,c[2])))*255)<<16)|((a==null?255:a)<<24))>>>0;// корень вместо sRGB: в шейдере — квадрат
const packB=(a,b,c,d)=>((a&255)|((b&255)<<8)|((c&255)<<16)|((d&255)<<24))>>>0;
const LOD={fine:0,mid:1,far:2};
// клетки трёх уровней вложены друг в друга: мелочь хранится в мелких, крупное — в крупных
const CELL=[80,160,320];
class Out{
  constructor(){this.g=[new Map(),new Map(),new Map()];this.walls=new Buf(Float32Array,1<<16);this.nw=0}
  cell(l,x,z){const s=CELL[l],i=Math.floor(x/s),j=Math.floor(z/s),k=i*65536+j;let c=this.g[l].get(k);if(!c){this.g[l].set(k,c={l,i,j,y:0,W:mk(),S:mk(),D:mk(),F:mk(),I:{},up:null});const cx=(i+0.5)*s,cz=(j+0.5)*s;c.up=[0,1,2].map((q)=>q<=l?c:this.cell(q,cx,cz))}return c}
  at(x,z,l){return this.cell(l||0,x,z)}
  // строка таблицы фасадов: 32 числа
  wallRow(a){if(a.length!==32)throw new Error('строка фасада: '+a.length);this.walls.push(...a);return this.nw++}
}
function mk(){return {F:new Buf(Float32Array,256),U:new Buf(Uint32Array,128),X:new Buf(Uint32Array,128),n:0}}
const Y=(c,y)=>{if(y>c.y)c.y=y};
// четырёхугольник стены: a,b — низ слева направо, если смотреть снаружи
function wallQuad(c,a,b,y0,y1,u0,u1,n,id){const w=c.W,k=w.n,nn=packN(n[0],0,n[1]);w.F.push(a[0],y0,a[1],u0,y0,b[0],y0,b[1],u1,y0,b[0],y1,b[1],u1,y1,a[0],y1,a[1],u0,y1);for(let i=0;i<4;i++)w.U.push(nn,id);w.X.push(k,k+1,k+2,k,k+2,k+3);w.n+=4;Y(c,y1)}
function wallPoly(c,P,n,id,a,d){const w=c.W,k=w.n,nn=packN(n[0],0,n[1]);for(const p of P){w.F.push(p[0],p[1],p[2],(p[0]-a[0])*d[0]+(p[2]-a[1])*d[1],p[1]);w.U.push(nn,id);Y(c,p[1])}for(let i=1;i<P.length-1;i++)w.X.push(k,k+i,k+i+1);w.n+=P.length}
// плоская грань из точек [x,y,z] с развёрткой uv(p) в метрах
function face(S,P,uv,mat,col,flags,extra){if(P.length<3)return;let nx=0,ny=0,nz=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];nx+=(a[1]-b[1])*(a[2]+b[2]);ny+=(a[2]-b[2])*(a[0]+b[0]);nz+=(a[0]-b[0])*(a[1]+b[1])}const l=Math.hypot(nx,ny,nz);if(l<1e-9)return;
  const k=S.n,N=packN(nx/l,ny/l,nz/l),C=packC(col),M=packB(mat,flags||0,extra||0,0);for(const p of P){const t=uv(p);S.F.push(p[0],p[1],p[2],t[0],t[1]);S.U.push(N,C,M)}for(let i=1;i<P.length-1;i++)S.X.push(k,k+i,k+i+1);S.n+=P.length}
function tris(S,pts,idx,y,mat,col,flags,extra,uv){const k=S.n,N=packN(0,1,0),C=packC(col),M=packB(mat,flags||0,extra||0,0);for(const p of pts){const t=uv?uv(p):p;S.F.push(p[0],typeof y==='function'?y(p):y,p[1],t[0],t[1]);S.U.push(N,C,M)}for(let i=0;i<idx.length;i+=3)S.X.push(k+idx[i],k+idx[i+2],k+idx[i+1]);S.n+=pts.length}
function quad(S,a,b,c,d,ua,ub,uc,ud,mat,col,flags,extra,n){let nx,ny,nz;if(n)[nx,ny,nz]=n;else{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];nx=uy*vz-uz*vy;ny=uz*vx-ux*vz;nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l}
  const k=S.n,N=packN(nx,ny,nz),C=packC(col),M=packB(mat,flags||0,extra||0,0),B=S.F,U=S.U,X=S.X;B.need(20);const f=B.a,o=B.n;f[o]=a[0];f[o+1]=a[1];f[o+2]=a[2];f[o+3]=ua[0];f[o+4]=ua[1];f[o+5]=b[0];f[o+6]=b[1];f[o+7]=b[2];f[o+8]=ub[0];f[o+9]=ub[1];f[o+10]=c[0];f[o+11]=c[1];f[o+12]=c[2];f[o+13]=uc[0];f[o+14]=uc[1];f[o+15]=d[0];f[o+16]=d[1];f[o+17]=d[2];f[o+18]=ud[0];f[o+19]=ud[1];B.n+=20;
  U.need(12);const u=U.a;let q=U.n;for(let i=0;i<4;i++){u[q++]=N;u[q++]=C;u[q++]=M}U.n=q;X.need(6);const x=X.a;q=X.n;x[q]=k;x[q+1]=k+1;x[q+2]=k+2;x[q+3]=k;x[q+4]=k+2;x[q+5]=k+3;X.n+=6;S.n+=4}
// копия детали: центр основания/центр, поворот, размер, наклон, цвет, материал
function inst(ch,mesh,lod,x,y,z,yaw,sx,sy,sz,pitch,col,mat,extra,a3){const c=ch.up[lod],key=mesh+'/'+lod;let I=c.I[key];if(!I)I=c.I[key]={mesh,lod,F:new Buf(Float32Array,64),U:new Buf(Uint32Array,16),n:0};const B=I.F;B.need(8);const f=B.a,o=B.n;f[o]=x;f[o+1]=y;f[o+2]=z;f[o+3]=yaw;f[o+4]=sx;f[o+5]=sy;f[o+6]=sz;f[o+7]=pitch||0;B.n+=8;I.U.push(packC(col),packB(mat||0,extra||0,a3||0,0));I.n++;Y(c,y+sy)}
return {CELL,LOD,Out,face,inst,packB,packC,packN,quad,tris,wallPoly,wallQuad};})();
// ---------- meshes.mjs ----------
const $meshes=(function(){
/*
 * Образцы деталей: простые тела, кровельная и уличная мелочь, машины,
 * деревья, люди. Всё строится кодом. Для деталей на стене наружу смотрит −z.
 * Материал 255 — «как у копии»; альфа цвета 1 — красится цветом копии.
 */
const {Buf,rng,rgb,mul3,nrm3,cross3,sub3,clamp,lerp}=$core;
const {packN,packC,packB}=$out;const {M}=$materials;
class MB{constructor(){this.F=new Buf(Float32Array,512);this.U=new Buf(Uint32Array,256);this.X=new Buf(Uint32Array,512);this.n=0;this.col=[1,1,1];this.tint=1;this.mat=255;this.ex=0;this.fl=0;this.w=0}
  paint(col,tint,mat,ex){this.col=col;this.tint=tint==null?0:tint;this.mat=mat==null?205:mat;this.ex=ex||0;return this}
  v(p,n,t){this.F.push(p[0],p[1],p[2],t?t[0]:0,t?t[1]:0);this.U.push(packN(n[0],n[1],n[2]),packC(this.col,this.tint?255:0),packB(this.mat,this.fl,this.ex,this.w));return this.n++}
  quad(a,b,c,d,n,uv){n=n||nrm3(cross3(sub3(b,a),sub3(c,a)));uv=uv||[[0,0],[1,0],[1,1],[0,1]];const i=this.v(a,n,uv[0]);this.v(b,n,uv[1]);this.v(c,n,uv[2]);this.v(d,n,uv[3]);this.X.push(i,i+1,i+2,i,i+2,i+3);return this}
  box(x,y,z,sx,sy,sz,skip){const a=x-sx/2,b=x+sx/2,c=y-sy/2,d=y+sy/2,e=z-sz/2,f=z+sz/2,q=(p,n,w,h)=>this.quad(...p,n,[[0,0],[w,0],[w,h],[0,h]]);skip=skip||'';
    if(!skip.includes('z'))q([[b,c,e],[a,c,e],[a,d,e],[b,d,e]],[0,0,-1],sx,sy);if(!skip.includes('Z'))q([[a,c,f],[b,c,f],[b,d,f],[a,d,f]],[0,0,1],sx,sy);if(!skip.includes('x'))q([[a,c,e],[a,c,f],[a,d,f],[a,d,e]],[-1,0,0],sz,sy);if(!skip.includes('X'))q([[b,c,f],[b,c,e],[b,d,e],[b,d,f]],[1,0,0],sz,sy);if(!skip.includes('Y'))q([[a,d,f],[b,d,f],[b,d,e],[a,d,e]],[0,1,0],sx,sz);if(!skip.includes('y'))q([[a,c,e],[b,c,e],[b,c,f],[a,c,f]],[0,-1,0],sx,sz);return this}
  // коробка, повёрнутая вокруг оси y точки (cx,cz)
  boxR(cx,cz,a,x,y,z,sx,sy,sz){const st=this.F.n,un=this.U.n;this.box(x,y,z,sx,sy,sz);const c=Math.cos(a),s=Math.sin(a),f=this.F.a,u=this.U.a;for(let i=st;i<this.F.n;i+=5){const X=f[i],Z=f[i+2];f[i]=cx+X*c-Z*s;f[i+2]=cz+X*s+Z*c}for(let i=un;i<this.U.n;i+=3){const v=u[i],nx=(v<<24)>>24,ny=(v<<16)>>24,nz=(v<<8)>>24;u[i]=packN((nx*c-nz*s)/127,ny/127,(nx*s+nz*c)/127)}return this}
  // усечённый конус между точками
  tube(p,q,r0,r1,k,caps){const d=nrm3(sub3(q,p)),u=nrm3(cross3(Math.abs(d[1])>0.9?[1,0,0]:[0,1,0],d)),w=cross3(d,u),L=Math.hypot(...sub3(q,p)),st=this.n;for(let i=0;i<=k;i++){const a=i/k*Math.PI*2,c=Math.cos(a),s=Math.sin(a),n=[u[0]*c+w[0]*s,u[1]*c+w[1]*s,u[2]*c+w[2]*s];this.v([p[0]+n[0]*r0,p[1]+n[1]*r0,p[2]+n[2]*r0],n,[i/k*r0*6.28,0]);this.v([q[0]+n[0]*r1,q[1]+n[1]*r1,q[2]+n[2]*r1],n,[i/k*r0*6.28,L])}for(let i=0;i<k;i++){const a=st+i*2;this.X.push(a,a+2,a+3,a,a+3,a+1)}
    if(caps)for(const[c,r,n]of [[p,r0,[-d[0],-d[1],-d[2]]],[q,r1,d]]){if(r<1e-3)continue;const o=this.v(c,n);for(let i=0;i<=k;i++){const a=i/k*Math.PI*2,x=Math.cos(a),s=Math.sin(a);this.v([c[0]+(u[0]*x+w[0]*s)*r,c[1]+(u[1]*x+w[1]*s)*r,c[2]+(u[2]*x+w[2]*s)*r],n)}for(let i=0;i<k;i++)this.X.push(o,o+1+i,o+2+i)}return this}
  // тело вращения вокруг оси y: профиль [[r,y]…]
  lathe(P,k,cx,cz){cx=cx||0;cz=cz||0;for(let j=0;j+1<P.length;j++){const[r0,y0]=P[j],[r1,y1]=P[j+1],l=Math.hypot(r1-r0,y1-y0)||1,ny=-(r1-r0)/l,nr=(y1-y0)/l,st=this.n;for(let i=0;i<=k;i++){const a=i/k*Math.PI*2,c=Math.cos(a),s=Math.sin(a);this.v([cx+c*r0,y0,cz+s*r0],[c*nr,ny,s*nr],[i/k,0]);this.v([cx+c*r1,y1,cz+s*r1],[c*nr,ny,s*nr],[i/k,1])}for(let i=0;i<k;i++){const a=st+i*2;this.X.push(a,a+1,a+3,a,a+3,a+2)}}return this}
  ball(c,r,k,sy){const m=Math.max(3,k>>1);sy=sy||1;const st=this.n;for(let j=0;j<=m;j++)for(let i=0;i<=k;i++){const a=i/k*Math.PI*2,b=j/m*Math.PI,n=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];this.v([c[0]+n[0]*r,c[1]+n[1]*r*sy,c[2]+n[2]*r],n)}for(let j=0;j<m;j++)for(let i=0;i<k;i++){const a=st+j*(k+1)+i;this.X.push(a,a+1,a+k+2,a,a+k+2,a+k+1)}return this}
  done(){return {F:this.F.done(),U:this.U.done(),X:this.X.done(),n:this.n}}}
const dark=[0.03,0.032,0.035],iron=[0.045,0.046,0.05],white=[0.72,0.72,0.70];
function baseMeshes(){const R={},mk=(name,fn,o)=>{const m=new MB();fn(m);R[name]=Object.assign(m.done(),o||{})};
  mk('box',(m)=>m.box(0,0,0,1,1,1));
  mk('pipe',(m)=>m.tube([0,-0.5,0],[0,0.5,0],0.5,0.5,6));
  mk('cyl',(m)=>m.tube([0,-0.5,0],[0,0.5,0],0.5,0.5,10,true));
  mk('prism',(m)=>{m.quad([0.5,0,-0.5],[-0.5,0,-0.5],[0,1,-0.5],[0,1,-0.5],[0,0,-1]);m.quad([-0.5,0,-0.5],[-0.5,0,0.5],[0,1,0.5],[0,1,-0.5]);m.quad([0.5,0,0.5],[0.5,0,-0.5],[0,1,-0.5],[0,1,0.5])});
  mk('ridge',(m)=>{const k=5;for(let i=0;i<k;i++){const a=i/k*Math.PI,b=(i+1)/k*Math.PI,z=(t)=>Math.cos(t),y=(t)=>Math.sin(t)-0.25,c=(a+b)/2;m.quad([-0.5,y(a),z(a)],[0.5,y(a),z(a)],[0.5,y(b),z(b)],[-0.5,y(b),z(b)],[0,Math.sin(c),Math.cos(c)])}});
  mk('gutter',(m)=>{const k=5;for(let i=0;i<k;i++){const a=Math.PI+i/k*Math.PI,b=Math.PI+(i+1)/k*Math.PI,z=(t)=>Math.cos(t)*0.5,y=(t)=>Math.sin(t)*0.8,c=(a+b)/2;m.quad([-0.5,y(a),z(a)],[0.5,y(a),z(a)],[0.5,y(b),z(b)],[-0.5,y(b),z(b)],[0,Math.sin(c),Math.cos(c)])}});
  mk('rail',(m)=>{m.paint([1,1,1],1,210);m.quad([0.5,0,0],[-0.5,0,0],[-0.5,1,0],[0.5,1,0],[0,0,-1])});
  mk('label',(m)=>m.quad([0.5,0,0],[-0.5,0,0],[-0.5,1,0],[0.5,1,0],[0,0,-1],[[0,1],[1,1],[1,0],[0,0]]));
  mk('plate',(m)=>m.quad([0.5,0,0],[-0.5,0,0],[-0.5,1,0],[0.5,1,0],[0,0,-1],[[0,1],[1,1],[1,0],[0,0]]));
  mk('awning',(m)=>{m.quad([0.5,-0.72,-1],[-0.5,-0.72,-1],[-0.5,0,0],[0.5,0,0]);m.quad([0.5,-1.05,-1],[-0.5,-1.05,-1],[-0.5,-0.72,-1],[0.5,-0.72,-1],[0,0,-1]);for(const x of [-0.5,0.5])m.quad([x,-0.72,-1],[x,-0.72,0],[x,0,0],[x,0,0],[Math.sign(x),0,0])});
  mk('velux',(m)=>{m.box(0,0,0,1,1,1);m.paint([1,1,1],0,200);m.quad([-0.41,0.53,0.44],[0.41,0.53,0.44],[0.41,0.53,-0.44],[-0.41,0.53,-0.44],[0,1,0])},{px:1});
  mk('ac',(m)=>{m.paint([1,1,1],1,205);m.box(0,0.29,0,0.82,0.56,0.28);m.paint(dark);m.tube([0.12,0.29,-0.141],[0.12,0.29,-0.15],0.21,0.21,14,true);m.paint([0.35,0.35,0.34]);for(let i=-3;i<=3;i++)m.box(0.12,0.29+i*0.055,-0.155,0.40*Math.sqrt(Math.max(0.05,1-(i/3.7)**2)),0.008,0.006);m.paint(iron);m.box(-0.3,-0.02,0.05,0.04,0.05,0.36);m.box(0.3,-0.02,0.05,0.04,0.05,0.36)});
  mk('acbig',(m)=>{m.paint([1,1,1],1,205);m.box(0,0.55,0,0.95,0.9,0.95);m.paint(dark);m.tube([0,1.0,0],[0,1.04,0],0.36,0.36,16,true);m.box(0,0.55,-0.478,0.8,0.7,0.01);m.paint([0.4,0.4,0.4]);for(let i=0;i<8;i++)m.box(0,0.25+i*0.085,-0.486,0.8,0.012,0.01);m.box(-0.35,0.05,0,0.08,0.1,0.95);m.box(0.35,0.05,0,0.08,0.1,0.95)});
  mk('vent',(m)=>{m.paint([1,1,1],1,205);m.tube([0,0,0],[0,0.8,0],0.09,0.09,8);m.lathe([[0.17,0.78],[0.18,0.86],[0.10,0.97],[0,1]],10)});
  mk('dish',(m)=>{m.paint([1,1,1],1,205);const P=[];for(let i=0;i<=5;i++){const r=i/5*0.42;P.push([r,r*r*0.62])}const st=m.n;const k=14;for(let j=0;j<5;j++)for(let i=0;i<k;i++){const f=(r,a)=>{const x=Math.cos(a)*r,y=Math.sin(a)*r,z=r*r*0.62;const c=Math.cos(0.6),s=Math.sin(0.6);return [x,0.62+y*c-z*s,-0.12+(y*s+z*c)*-1+0.05]};const a0=i/k*6.2832,a1=(i+1)/k*6.2832;m.quad(f(P[j][0],a0),f(P[j][0],a1),f(P[j+1][0],a1),f(P[j+1][0],a0))}m.paint(iron);m.tube([0,0,0.1],[0,0.62,0.02],0.025,0.025,6);m.tube([0,0.35,-0.1],[0,0.55,-0.5],0.012,0.012,5);m.box(0,0.56,-0.5,0.07,0.07,0.09)});
  mk('antenna',(m)=>{m.paint([1,1,1],1,205);m.tube([0,0,0],[0,1,0],0.02,0.014,5);for(const[y,l]of [[0.98,0.9],[0.8,0.6]]){m.box(0,y,0,l,0.012,0.012);for(let i=-3;i<=3;i++)m.box(i*l/7,y,0,0.008,0.008,0.5-Math.abs(i)*0.04)}});
  mk('walllamp',(m)=>{m.paint([1,1,1],1,205);m.box(0,0.05,0.02,0.09,0.24,0.03);m.tube([0,0.1,0],[0,0.22,-0.2],0.012,0.012,5);m.tube([0,0.22,-0.2],[0,0.14,-0.22],0.012,0.012,5);m.lathe([[0.02,0.17],[0.10,0.11],[0.10,0.095]],6,0,-0.22);m.lathe([[0.05,-0.16],[0.055,-0.13]],6,0,-0.22);m.paint([1,0.72,0.42],0,206,150);m.lathe([[0.05,-0.13],[0.085,0.095]],6,0,-0.22)});
  mk('plant',(m)=>{m.paint(rgb('#9A5238'));m.lathe([[0.32,0],[0.42,0.38],[0.44,0.40],[0,0.36]],8);m.paint([1,1,1],1,205);const r=rng(4);for(let i=0;i<9;i++){const a=r()*6.28,d=r()*0.28;m.ball([Math.cos(a)*d,0.62+r()*0.26,Math.sin(a)*d],0.16+r()*0.12,5,0.9)}});
  // улица
  mk('lamp',(m)=>{m.paint([0.05,0.065,0.06]);m.lathe([[0.20,0],[0.20,0.14],[0.14,0.22],[0.13,0.62],[0.085,0.74],[0.07,0.95],[0.055,3.3],[0.085,3.36],[0.05,3.46],[0.05,3.62]],10);m.box(0,3.42,0,0.62,0.035,0.035);m.lathe([[0.03,3.60],[0.12,3.68],[0.13,3.72]],8);m.lathe([[0.27,4.22],[0.21,4.30],[0.07,4.42],[0.05,4.52],[0.0,4.60]],8);for(let i=0;i<8;i++){const a=i/8*6.2832;m.tube([Math.cos(a)*0.125,3.72,Math.sin(a)*0.125],[Math.cos(a)*0.255,4.23,Math.sin(a)*0.255],0.011,0.011,4)}m.paint([1,0.80,0.52],0,206,235);m.lathe([[0.115,3.72],[0.24,4.22]],8)});
  mk('lampbig',(m)=>{m.paint([0.30,0.31,0.32]);m.lathe([[0.16,0],[0.15,0.4],[0.10,0.5],[0.055,8.2]],10);m.tube([0,8.1,0],[0,8.6,-1.7],0.045,0.035,7);m.box(0,8.62,-2.0,0.26,0.09,0.75);m.paint([1,0.84,0.60],0,206,255);m.box(0,8.565,-2.05,0.20,0.02,0.55)});
  mk('signal',(m)=>{m.paint([0.10,0.10,0.10]);m.lathe([[0.11,0],[0.10,0.3],[0.055,0.36],[0.05,3.3]],8);m.box(0,2.95,-0.16,0.30,0.86,0.2);m.paint(dark);for(let i=0;i<3;i++){m.tube([0,3.22-i*0.27,-0.26],[0,3.22-i*0.27,-0.36],0.115,0.105,10)}[[1,0.05,0.03],[1,0.55,0.05],[0.05,0.9,0.35]].forEach((c,i)=>{m.paint(i===2?c:mul3(c,0.16),0,206,i===2?255:40);m.tube([0,3.22-i*0.27,-0.262],[0,3.22-i*0.27,-0.27],0.095,0.095,12,true)})});
  mk('bollard',(m)=>{m.paint([0.055,0.058,0.06]);m.lathe([[0.075,0],[0.07,0.1],[0.055,0.13],[0.05,0.78],[0.07,0.81],[0.06,0.88],[0,0.92]],9)});
  mk('bin',(m)=>{m.paint([0.05,0.09,0.07]);m.lathe([[0.05,0],[0.05,0.25],[0.2,0.27],[0.23,0.88],[0.25,0.9],[0.21,0.94],[0.20,0.8]],12)});
  mk('bench',(m)=>{m.paint([0.23,0.12,0.055]);for(let i=0;i<4;i++)m.box(0,0.45,-0.18+i*0.12,1.7,0.035,0.095);for(let i=0;i<3;i++)m.box(0,0.62+i*0.13,0.26+i*0.03,1.7,0.095,0.03);m.paint(iron);for(const x of [-0.7,0.7]){m.box(x,0.22,-0.15,0.05,0.44,0.05);m.box(x,0.45,0.27,0.05,0.9,0.05);m.box(x,0.42,0.05,0.05,0.04,0.46)}});
  mk('table',(m)=>{m.paint([0.55,0.52,0.47]);m.lathe([[0.36,0.72],[0.36,0.745],[0,0.75]],14);m.paint(iron);m.tube([0,0.02,0],[0,0.72,0],0.025,0.025,6);m.lathe([[0.22,0],[0.2,0.03],[0,0.04]],10);for(const a of [0.4,2.4,4.6]){m.paint([0.28,0.15,0.07]);m.boxR(0,0,a,0.68,0.455,0,0.40,0.028,0.40);for(let i=0;i<3;i++)m.boxR(0,0,a,0.885,0.62+i*0.095,0,0.018,0.062,0.38);m.paint(iron);for(const j of [1,-1]){m.boxR(0,0,a,0.51,0.22,j*0.175,0.022,0.44,0.022);m.boxR(0,0,a,0.88,0.43,j*0.18,0.022,0.86,0.022)}}});
  mk('potsq',(m)=>{m.paint([1,1,1],1,205);const a=0.17,b=0.225,h=0.40;for(let k=0;k<4;k++){const c=[1,0,-1,0][k],d=[0,1,0,-1][k],q=(u,r,y)=>[c*r-d*u*r,y,d*r+c*u*r];m.quad(q(1,a,0),q(-1,a,0),q(-1,b,h),q(1,b,h),nrm3([c,-0.12,d]))}m.box(0,h+0.02,0,0.50,0.05,0.50,'y');m.paint([0.035,0.025,0.018]);m.quad([-0.2,h+0.047,0.2],[0.2,h+0.047,0.2],[0.2,h+0.047,-0.2],[-0.2,h+0.047,-0.2],[0,1,0])});
  mk('potrd',(m)=>{m.paint([1,1,1],1,205);m.lathe([[0.15,0],[0.23,0.30],[0.265,0.31],[0.27,0.38],[0.235,0.38],[0.225,0.34]],12);m.paint([0.035,0.025,0.018]);m.lathe([[0.23,0.345],[0.001,0.36]],8)});
  mk('signlamp',(m)=>{m.paint([1,1,1],1,205);m.tube([0,0,0],[0,0.20,-0.12],0.012,0.012,5);m.tube([0,0.20,-0.12],[0,0.17,-0.34],0.012,0.012,5);m.tube([0,0.19,-0.33],[0,0.08,-0.36],0.03,0.085,8);m.paint([1,0.80,0.55],0,206,170);m.ball([0,0.085,-0.355],0.05,6)});
  mk('umbrella',(m)=>{m.paint([0.30,0.18,0.09]);m.tube([0,0,0],[0,2.65,0],0.03,0.025,6);m.box(0,0.05,0,0.6,0.1,0.6);m.paint([1,1,1],1,M.fabric);const k=8,r=1.55;for(let i=0;i<k;i++){const a=(i+0.5)/k*6.2832,b=(i+1.5)/k*6.2832,p=[Math.cos(a)*r,2.18,Math.sin(a)*r],q=[Math.cos(b)*r,2.18,Math.sin(b)*r];m.quad(q,p,[0,2.72,0],[0,2.72,0]);m.quad([q[0],1.98,q[2]],[p[0],1.98,p[2]],p,q)}});
  mk('container',(m)=>{m.paint([1,1,1],1,205);m.quad([0.62,0.18,-0.45],[-0.62,0.18,-0.45],[-0.68,1.1,-0.52],[0.68,1.1,-0.52]);m.quad([-0.62,0.18,0.45],[0.62,0.18,0.45],[0.68,1.1,0.52],[-0.68,1.1,0.52]);m.quad([-0.62,0.18,-0.45],[-0.62,0.18,0.45],[-0.68,1.1,0.52],[-0.68,1.1,-0.52]);m.quad([0.62,0.18,0.45],[0.62,0.18,-0.45],[0.68,1.1,-0.52],[0.68,1.1,0.52]);const k=6;for(let i=0;i<k;i++){const a=i/k*Math.PI,b=(i+1)/k*Math.PI,z=(t)=>Math.cos(t)*0.54,y=(t)=>1.1+Math.sin(t)*0.26;m.quad([-0.7,y(a),z(a)],[0.7,y(a),z(a)],[0.7,y(b),z(b)],[-0.7,y(b),z(b)])}m.paint(dark);for(const x of [-0.5,0.5])for(const z of [-0.36,0.36])m.tube([x-0.03,0.09,z],[x+0.03,0.09,z],0.09,0.09,8,true)});
  mk('planter',(m)=>{m.paint([0.32,0.31,0.29],0,M.concrete);for(const z of [-0.27,0.27])m.box(0,0.28,z,1.5,0.56,0.06);for(const x of [-0.72,0.72])m.box(x,0.28,0,0.06,0.56,0.48);m.paint([0.05,0.035,0.022]);m.box(0,0.24,0,1.4,0.5,0.5);const r=rng(9);for(let i=0;i<26;i++){m.paint(i%3?[0.78,0.52,0.05]:[0.62,0.10,0.16]);m.ball([(r()-0.5)*1.3,0.70+r()*0.20,(r()-0.5)*0.44],0.026+r()*0.018,5,0.7)}});
  mk('kiosk',(m)=>{m.paint([1,1,1],1,205);m.box(0,1.2,0,2.6,2.4,1.9);m.paint(dark);m.box(0,2.5,0,3.0,0.18,2.3);m.paint([0.9,0.85,0.7],0,206,60);m.box(0,1.62,-0.96,2.1,1.1,0.03);m.paint([0.3,0.3,0.3]);m.box(0,1.0,-1.08,2.2,0.06,0.3);const r=rng(3);for(let i=0;i<18;i++){m.paint([r(),r()*0.8,r()*0.7].map((v)=>v*0.6+0.1));m.box(-1.0+(i%9)*0.25,0.35+Math.floor(i/9)*0.36,-0.97,0.2,0.28,0.02)}});
  mk('sign',(m)=>{m.paint([0.42,0.43,0.44]);m.tube([0,0,0],[0,2.75,0],0.03,0.03,6);m.paint([0.55,0.02,0.02]);m.tube([0,2.45,-0.035],[0,2.45,-0.05],0.3,0.3,18,true);m.paint([0.8,0.8,0.8]);m.box(0,2.45,-0.056,0.42,0.1,0.008)});
  mk('signpark',(m)=>{m.paint([0.42,0.43,0.44]);m.tube([0,0,0],[0,2.65,0],0.03,0.03,6);m.paint([0.02,0.09,0.42]);m.box(0,2.35,-0.045,0.5,0.5,0.02);m.paint([0.82,0.82,0.82]);m.box(0.06,2.35,-0.058,0.06,0.34,0.008);m.box(-0.02,2.49,-0.058,0.14,0.05,0.008);m.box(-0.02,2.34,-0.058,0.14,0.05,0.008);m.box(-0.10,2.415,-0.058,0.05,0.15,0.008)});
  mk('mast',(m)=>{m.paint([0.18,0.2,0.2]);m.lathe([[0.14,0],[0.12,0.4],[0.085,8]],10)});
  // двойники для дали: тот же силуэт и цвет, в 5–15 раз меньше треугольников
  const lo=(name,fn)=>{mk(name+'_lo',fn,{R:R[name].R,px:R[name].px})};
  lo('ac',(m)=>{m.paint([1,1,1],1,205);m.box(0,0.29,0,0.82,0.56,0.28,'y');m.paint([0.08,0.08,0.082]);m.quad([0.31,0.10,-0.142],[-0.07,0.10,-0.142],[-0.07,0.48,-0.142],[0.31,0.48,-0.142],[0,0,-1])});
  lo('acbig',(m)=>{m.paint([1,1,1],1,205);m.box(0,0.5,0,0.95,1.0,0.95,'y');m.paint([0.06,0.06,0.062]);m.quad([-0.3,1.01,0.3],[0.3,1.01,0.3],[0.3,1.01,-0.3],[-0.3,1.01,-0.3],[0,1,0]);m.paint([0.16,0.16,0.16]);m.quad([0.4,0.2,-0.478],[-0.4,0.2,-0.478],[-0.4,0.9,-0.478],[0.4,0.9,-0.478],[0,0,-1])});
  lo('vent',(m)=>{m.paint([1,1,1],1,205);m.tube([0,0,0],[0,0.8,0],0.09,0.09,4);m.tube([0,0.78,0],[0,0.99,0],0.18,0.05,5)});
  lo('dish',(m)=>{m.paint([1,1,1],1,205);const c=Math.cos(0.6),s=Math.sin(0.6),f=(r,a)=>{const x=Math.cos(a)*r,y=Math.sin(a)*r,z=r*r*0.62;return [x,0.62+y*c-z*s,-0.07-(y*s+z*c)]};for(let i=0;i<7;i++){const a=i/7*6.2832,b=(i+1)/7*6.2832;m.quad(f(0,a),f(0,b),f(0.42,b),f(0.42,a),[0,s,-c])}});
  lo('antenna',(m)=>{m.paint([1,1,1],1,205);m.quad([-0.02,0,0],[0.02,0,0],[0.02,1,0],[-0.02,1,0],[0,0,1]);m.quad([0,0,-0.02],[0,0,0.02],[0,1,0.02],[0,1,-0.02],[1,0,0]);for(const[y,l]of [[0.98,0.9],[0.8,0.6]]){m.quad([-l/2,y,-0.01],[l/2,y,-0.01],[l/2,y,0.01],[-l/2,y,0.01],[0,1,0]);for(const i of [-2,0,2])m.quad([i*l/7-0.01,y,-0.24],[i*l/7+0.01,y,-0.24],[i*l/7+0.01,y,0.24],[i*l/7-0.01,y,0.24],[0,1,0])}});
  lo('walllamp',(m)=>{m.paint([1,1,1],1,205);m.box(0,0.1,-0.1,0.04,0.05,0.24);m.tube([0,0.08,-0.22],[0,0.17,-0.22],0.10,0.02,4);m.paint([1,0.72,0.42],0,206,150);m.tube([0,-0.13,-0.22],[0,0.095,-0.22],0.05,0.085,4)});
  lo('plant',(m)=>{m.paint(rgb('#9A5238'));m.tube([0,0,0],[0,0.4,0],0.32,0.43,5);m.paint([1,1,1],1,205);m.ball([0,0.66,0],0.36,6,0.8)});
  lo('lamp',(m)=>{m.paint([0.05,0.065,0.06]);m.tube([0,0,0],[0,0.8,0],0.17,0.10,5);m.tube([0,0.8,0],[0,3.66,0],0.065,0.055,4);m.box(0,3.42,0,0.62,0.035,0.035);m.tube([0,4.21,0],[0,4.55,0],0.27,0.02,6);m.paint([1,0.80,0.52],0,206,235);m.tube([0,3.68,0],[0,4.22,0],0.12,0.245,6)});
  lo('signal',(m)=>{m.paint([0.10,0.10,0.10]);m.tube([0,0,0],[0,3.3,0],0.07,0.05,4);m.box(0,2.95,-0.16,0.30,0.86,0.2);[[1,0.05,0.03],[1,0.55,0.05],[0.05,0.9,0.35]].forEach((c,i)=>{const y=3.22-i*0.27;m.paint(i===2?c:mul3(c,0.16),0,206,i===2?255:40);m.quad([0.09,y-0.09,-0.262],[-0.09,y-0.09,-0.262],[-0.09,y+0.09,-0.262],[0.09,y+0.09,-0.262],[0,0,-1])})});
  lo('bollard',(m)=>{m.paint([0.055,0.058,0.06]);m.tube([0,0,0],[0,0.9,0],0.06,0.055,4,true)});
  lo('bin',(m)=>{m.paint([0.05,0.09,0.07]);m.tube([0,0.2,0],[0,0.93,0],0.19,0.24,6,true)});
  lo('cyl',(m)=>m.tube([0,-0.5,0],[0,0.5,0],0.5,0.5,5,true));
  lo('table',(m)=>{m.paint([0.55,0.52,0.47]);m.quad([-0.32,0.74,0.32],[0.32,0.74,0.32],[0.32,0.74,-0.32],[-0.32,0.74,-0.32],[0,1,0]);m.paint(iron);m.box(0,0.36,0,0.06,0.72,0.06,'yY');for(const a of [0.4,2.4,4.6]){m.paint([0.28,0.15,0.07]);m.boxR(0,0,a,0.68,0.45,0,0.40,0.04,0.40);m.boxR(0,0,a,0.885,0.70,0,0.02,0.26,0.38)}});
  lo('bench',(m)=>{m.paint([0.23,0.12,0.055]);m.box(0,0.45,0,1.7,0.035,0.46);m.box(0,0.75,0.29,1.7,0.35,0.04);m.paint(iron);for(const x of [-0.7,0.7])m.box(x,0.22,0.05,0.05,0.44,0.4)});
  lo('velux',(m)=>{m.box(0,0,0,1,1,1,'y');m.paint([1,1,1],0,200);m.quad([-0.41,0.53,0.44],[0.41,0.53,0.44],[0.41,0.53,-0.44],[-0.41,0.53,-0.44],[0,1,0])});
  lo('planter',(m)=>{m.paint([0.32,0.31,0.29],0,M.concrete);m.box(0,0.28,0,1.5,0.56,0.60,'y')});
  return R}

/*
 * Дерево: ветви растут от ствола рекурсивно, на концах — карточки с пучками
 * листьев. Возвращает ствол (обычная деталь) и крону для шейдера листвы.
 */
function treeMesh(seed,o){const r=rng(seed),m=new MB();m.paint([0.30,0.25,0.20],0,M.bark);const tips=[],H=o.h,R0=o.r,low=o.low;
  const grow=(p,d,L,rad,lv)=>{let q=p,dir=d;const st=low?1:lv===0?3:2,sd=low?(low>1?3:4):lv===0?9:lv===1?6:4;for(let i=0;i<st;i++){const w=lv===0?0.05:0.22;dir=nrm3([dir[0]+(r()-0.5)*w,dir[1]+(r()-0.5)*w+(lv>0?0.06:0),dir[2]+(r()-0.5)*w]);const e=[q[0]+dir[0]*L/st,q[1]+dir[1]*L/st,q[2]+dir[2]*L/st],r1=rad*(1-0.32*(i+1)/st);if(!(low&&lv>(low>1?0:1)))m.tube(q,e,rad*(1-0.32*i/st),r1,sd);q=e;if(lv>0&&i>0||lv>1)tips.push([q[0],q[1],q[2],lv])}
    if(lv>=o.lv){tips.push([q[0],q[1],q[2],lv+1]);return}const n=lv===0?o.k0:r.int(2,3)+(lv===1?1:0);const a0=r()*6.28;for(let i=0;i<n;i++){const a=a0+i/n*6.2832+r.range(-0.4,0.4),up=lv===0?r.range(0.45,1.1):r.range(0.1,0.8);const u=nrm3(cross3(dir,Math.abs(dir[1])>0.9?[1,0,0]:[0,1,0])),v=cross3(dir,u),c=Math.cos(a),s=Math.sin(a);const nd=nrm3([dir[0]*up+u[0]*c+v[0]*s,dir[1]*up+(u[1]*c+v[1]*s)+0.25,dir[2]*up+u[2]*c+v[2]*s]);const t=lv===0?r.range(0.72,1):1,b=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];grow(b,nd,L*r.range(0.52,0.78)*(lv===0?o.spread:1),rad*0.52,lv+1)}if(lv===0)grow(q,nrm3([dir[0]+(r()-0.5)*0.3,1,dir[2]+(r()-0.5)*0.3]),L*0.8,rad*0.62,1)};
  grow([0,-0.1,0],[0,1,0],H*0.36,R0,0);
  // крона: центр и размеры по концам ветвей
  let c=[0,0,0],w=0;for(const t of tips){c[0]+=t[0];c[1]+=t[1];c[2]+=t[2];w++}c=c.map((v)=>v/w);const F=new Buf(Float32Array,4096),X=new Buf(Uint32Array,2048);let n=0;const nc=o.cards;
  for(let i=0;i<nc;i++){const t=tips[Math.floor(r()*tips.length)],j=o.cl*0.75,p=[t[0]+(r()-0.5)*j*2,t[1]+(r()-0.5)*j*1.5,t[2]+(r()-0.5)*j*2],s=o.cs*r.range(0.7,1.25),a=r()*6.28,b=(r()-0.5)*1.9;const ux=[Math.cos(a),0,Math.sin(a)],uy=[-Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)];const nn=nrm3([p[0]-c[0],(p[1]-c[1])*0.9+0.35*H*0.2,p[2]-c[2]]),dp=clamp(Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])/(H*0.42),0,1),ph=r(),k=r.int(0,3);
    for(const[x,y]of [[-1,-1],[1,-1],[1,1],[-1,1]]){const q=[p[0]+(ux[0]*x+uy[0]*y)*s,p[1]+(ux[1]*x+uy[1]*y)*s,p[2]+(ux[2]*x+uy[2]*y)*s];F.push(q[0],q[1],q[2],(x+1)/2*0.5+(k&1)*0.5,(y+1)/2*0.5+(k>>1)*0.5,nn[0],nn[1],nn[2],dp,ph)}X.push(n,n+1,n+2,n,n+2,n+3);n+=4}
  return {trunk:m.done(),leaf:{F:F.done(),X:X.done()},H}}
// цветы: купол карточек с цветами (рисунок 3), внутри — тёмная зелень
function flowerMesh(n,cs,seed){const r=rng(seed),m=new MB();m.paint([0.030,0.048,0.018]);m.ball([0,0.12,0],0.78,6,0.8);const F=new Buf(Float32Array,1024),X=new Buf(Uint32Array,512);let c=0;for(let i=0;i<n;i++){const y=1-(i+0.5)/n*0.98,q=Math.sqrt(1-y*y),a=i*2.39996+r()*0.4,N=[q*Math.cos(a),y,q*Math.sin(a)],e=0.80+r()*0.22,p=[N[0]*e,N[1]*e+0.06,N[2]*e],t=nrm3(cross3([0.02,1,0.03],N)),b=cross3(N,t),w=r()*6.283,cw=Math.cos(w),sw=Math.sin(w),tl=(r()-0.5)*0.9,u=[t[0]*cw+b[0]*sw+N[0]*tl,t[1]*cw+b[1]*sw+N[1]*tl,t[2]*cw+b[2]*sw+N[2]*tl],v=[b[0]*cw-t[0]*sw,b[1]*cw-t[1]*sw,b[2]*cw-t[2]*sw],k=r.int(0,3),s=cs*r.range(0.8,1.2),ph=r();
  for(const[x,z]of [[-1,-1],[1,-1],[1,1],[-1,1]]){F.push(p[0]+(u[0]*x+v[0]*z)*s,p[1]+(u[1]*x+v[1]*z)*s,p[2]+(u[2]*x+v[2]*z)*s,(x+1)/2*0.5+(k&1)*0.5,(z+1)/2*0.5+(k>>1)*0.5,N[0],N[1],N[2],0.55+0.45*y,ph)}X.push(c,c+1,c+2,c,c+2,c+3);c+=4}return {trunk:m.done(),leaf:{F:F.done(),X:X.done()}}}
const FOLIAGE_VS=(F,XF)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec3 aN;layout(location=3) in vec2 aQ;uniform float PITCHX;`+XF+`
out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out float vK;uniform mat4 uM;uniform float uD;
void main(){vec3 l=aP*iB.xyz;float t=uCam.w;l.xz+=vec2(sin(t*1.3+iA.x+aP.y*.6+aQ.y*4.),cos(t*1.1+iA.z+aP.x*.5+aQ.y*5.))*.018*aP.y*.35;l.y+=sin(t*2.7+aQ.y*30.)*.012;vP=iA.xyz+rotI(l);vN=rotI(aN);vT=aT;vec3 c=iC.rgb*iC.rgb;c*=mix(.62,1.12,aQ.x)*(.82+.36*aQ.y);vC=vec4(c,aQ.x);vK=float(iD.x);gl_Position=(uD>.5?uM:uVP)*vec4(vP,1.);}`;
const FOLIAGE_FS=(H)=>H+`
in vec3 vP;in vec2 vT;in vec3 vN;in vec4 vC;flat in float vK;uniform sampler2DArray uLeaf;layout(location=0) out vec4 oC;
void main(){vec4 t=texture(uLeaf,vec3(vT,vK));float lod=log2(max(length(dFdx(vT)),length(dFdy(vT)))*512.+1e-4);float a=t.a*(1.+max(lod,0.)*.32);a=clamp((a-.45)/max(fwidth(a),.06)+.5,0.,1.);if(a<.06)discard;vec3 N=normalize(vN);Surf s=surf(vP,N);vec3 V=s.V;s.N=N;s.alb=vK>2.5?vC.rgb*t.r*1.25+vec3(.075,.115,.036)*t.g:t.rgb*vC.rgb;s.rough=.9;s.trans=.75;s.ao=mix(.45,1.,vC.a);s.sh=sunShadow(vP,uSun.xyz*.6);s.Ng=normalize(N+uSun.xyz*1.2);
 vec3 L=uSun.xyz;float w=dot(N,L)*.5+.5;vec3 amb;float occ;ambientAt(vP+N*.5,N,amb,occ);float back=pow(max(dot(-V,L),0.),3.);vec3 c=s.alb*(uSunC.rgb*s.sh*(w*w*.95+back*.7*vec3(1.1,1.15,.5))+amb*s.ao*1.75);oC=vec4(fogged(c,vP),a);}`;
const LEAF_DEPTH_FS=`in vec3 vP;in vec2 vT;in vec3 vN;in vec4 vC;flat in float vK;uniform sampler2DArray uLeaf;void main(){if(texture(uLeaf,vec3(vT,vK)).a<.42)discard;}`;
// карточки листвы: 4 рисунка на лист, рисуются на холсте
function leafTextures(g){const gl=g.gl,S=512,n=4,H=S/2,T=g.tex({target:gl.TEXTURE_2D_ARRAY,w:S,h:S,d:n,levels:10,ifmt:gl.SRGB8_ALPHA8,aniso:4});
  // [число листьев, размер, вытянутость] — широкие, мелкие овальные, узкие; четвёртый слой — цветы (красный канал — лепестки, зелёный — листья)
  const K=[[112,14.5],[170,9.2],[150,9.6],[70,17]];
  for(let l=0;l<n;l++){const cv=document.createElement('canvas');cv.width=cv.height=S;const c=cv.getContext('2d',{willReadFrequently:true}),r=rng(71+l*13),fl=l===3;c.clearRect(0,0,S,S);
    for(let q=0;q<4;q++){c.save();c.beginPath();c.rect((q&1)*H+2,(q>>1)*H+2,H-4,H-4);c.clip();c.translate((q&1)*H+H/2,(q>>1)*H+H/2);
      if(!fl){c.strokeStyle='rgba(92,78,58,1)';for(let i=0;i<6;i++){const a=i*1.047+r()*0.8;c.lineWidth=2.6;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a)*44,Math.sin(a)*44,Math.cos(a+0.4)*98,Math.sin(a+0.4)*98);c.stroke()}}
      const[N,s0]=K[l];for(let i=0;i<N;i++){const a=r()*6.283,d=Math.sqrt(r())*(fl?98:106),s=s0*r.range(0.7,1.25),v=Math.floor(138+r()*117);c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d);c.rotate(r()*6.283);c.scale(1,r.range(0.55,1));c.fillStyle=fl?`rgb(0,${v},0)`:`rgb(${Math.floor(v*r.range(0.92,1.07))},${v},${Math.floor(v*r.range(0.78,0.98))})`;c.beginPath();
        if(l===0||fl){c.moveTo(0,-s);c.bezierCurveTo(s*0.95,-s*0.7,s*0.85,s*0.5,0,s*1.05);c.bezierCurveTo(-s*0.85,s*0.5,-s*0.95,-s*0.7,0,-s)}else if(l===1)c.ellipse(0,0,s*0.55,s,0,0,7);else{c.moveTo(0,-s*1.2);c.quadraticCurveTo(s*0.6,0,0,s*1.2);c.quadraticCurveTo(-s*0.6,0,0,-s*1.2)}
        c.fill();c.strokeStyle=fl?'rgba(0,70,0,.4)':'rgba(70,84,40,.35)';c.lineWidth=1.1;c.beginPath();c.moveTo(0,-s*0.8);c.lineTo(0,s*0.9);c.stroke();c.restore()}
      if(fl)for(let i=0;i<30;i++){const a=r()*6.283,d=Math.sqrt(r())*92,R=r.range(13,21),v=r.range(0.72,1);c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d);for(let k=0;k<3;k++){const m=k===0?15:k===1?11:7,Q=R*(1-k*0.27);for(let j=0;j<m;j++){const t=j/m*6.283+k*0.3;c.save();c.rotate(t);c.fillStyle=`rgb(${Math.floor(255*v*(0.70+0.15*k)*r.range(0.88,1.04))},0,0)`;c.beginPath();c.ellipse(Q*0.62,0,Q*0.42,Q*0.17,0,0,7);c.fill();c.restore()}}c.restore()}
      c.restore()}
    // цвет под прозрачными краями — средний, чтобы не было тёмной каймы
    const im=c.getImageData(0,0,S,S),d=im.data,E=fl?[60,150,0]:[190,200,170];for(let i=0;i<d.length;i+=4)if(d[i+3]<250){const k=d[i+3]/255;for(let j=0;j<3;j++)d[i+j]=d[i+j]*k+E[j]*(1-k)}
    gl.activeTexture(gl.TEXTURE0+15);gl.bindTexture(gl.TEXTURE_2D_ARRAY,T.t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,l,S,S,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(d.buffer))}
  g.mips(T);return T}
// атлас надписей 8×48: вывески, номера домов, улицы
const SIGNS=['ПЕКАРА','КЊИЖАРА','АПОТЕКА','КАФЕ','ЦВЕЋАРА','ФРИЗЕР','БИФЕ','ПИЦЕРИЈА','РЕСТОРАН','МЕСАРА','ВИНОТЕКА','АНТИКВАРНИЦА','ГАЛЕРИЈА','ОБУЋА','ПОСЛАСТИЧАРНИЦА','МЕНЗА','КРОЈАЧ','ЧАСОВНИЧАР','ОПТИКА','ИГРАЧКЕ','ПРЖИОНИЦА КАФЕ','ПИВНИЦА','ЗДРАВА ХРАНА','МИНИ МАРКЕТ','КАФАНА','ЧАЈЏИНИЦА','ПАПИРНИЦА','ФОТО СТУДИО','ШЕШИРИ','ВОЋЕ И ПОВРЋЕ','СЕРВИС БИЦИКАЛА','ПЛОЧЕ','ГВОЖЂАРА','ТЕКСТИЛ','ПАРФИМЕРИЈА','СЛАДОЛЕД','РОШТИЉ','ПАЛАЧИНКЕ','ХЛЕБ И КИФЛЕ','СТАКЛОРЕЗАЦ','МУЗИЧКИ ИНСТРУМЕНТИ','ЗЛАТАР','СУВЕНИРИ','КОПИРНИЦА','ВЕШЕРАЈ','СИР И ВИНО','ДЕЛИКАТЕСИ','ДРОГЕРИЈА'];
function textAtlas(g,streets){const gl=g.gl,W=2048,H=1536,cw=W/8,ch=H/48,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d',{willReadFrequently:true});c.fillStyle='#000';c.fillRect(0,0,W,H);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';
  const put=(i,t,font,stretch,mx)=>{c.save();c.translate((i%8+0.5)*cw,(Math.floor(i/8)+0.52)*ch);c.scale(stretch,1);c.font=font;const w=c.measureText(t).width,m=cw*mx/stretch;if(w>m)c.scale(m/w,1);c.fillText(t,0,0);c.restore()};
  const F=['700 24px Georgia,"Times New Roman",serif','800 23px "Arial Narrow",Arial,sans-serif','600 24px "Trebuchet MS",Verdana,sans-serif','italic 700 25px Georgia,serif'];
  SIGNS.forEach((t,i)=>put(i,t,F[i%4],1,0.94));for(let i=1;i<95;i++)put(96+i,String(i),'700 24px Arial,sans-serif',5.4,0.9);(streets||[]).slice(0,190).forEach((t,i)=>put(192+i,t,'600 17px Arial,sans-serif',1.9,0.9));
  const d=c.getImageData(0,0,W,H).data,o=new Uint8Array(W*H);for(let i=0;i<o.length;i++)o[i]=d[i*4];return g.tex({w:W,h:H,ifmt:gl.R8,fmt:gl.RED,type:gl.UNSIGNED_BYTE,data:o,levels:8,aniso:8})}
return {FOLIAGE_FS,FOLIAGE_VS,LEAF_DEPTH_FS,MB,SIGNS,baseMeshes,flowerMesh,leafTextures,textAtlas,treeMesh};})();
// ---------- cars.mjs ----------
const $cars=(function(){
/*
 * Машины. Кузов — оболочка по поперечным сечениям с настоящими колёсными
 * арками; окна, швы дверей, фары, решётку, номера и диски рисует шейдер по
 * местным координатам, поэтому они резкие на любом расстоянии, а образец
 * остаётся лёгким. x — вперёд, y — вверх, начало — на земле в центре.
 */
const {cross3,sub3,nrm3,clamp,lerp,smooth}=$core;const {MB}=$meshes;
// t — линия крыши (x сзади вперёд, высота); a — низ и верх лобового стекла, c — низ и верх заднего, b — пояс, p — стойки, w — колёса
const SP={
  hatch:{W:1.78,H:1.485,b:.935,t:[[-2.08,.58],[-2.07,.84],[-2.01,.97],[-1.72,1.35],[-1.52,1.445],[-.9,1.485],[-.2,1.48],[.22,1.43],[1.02,.975],[1.75,.875],[1.99,.745],[2.08,.54]],a:[1.02,.22],c:[-1.99,-1.62],p:[-.28,-1.22],w:[-1.30,1.32],r:.315,hl:.70,tl:.86},
  sedan:{W:1.82,H:1.455,b:.93,t:[[-2.33,.60],[-2.32,.88],[-2.25,1.0],[-1.62,1.045],[-.98,1.375],[-.66,1.435],[-.1,1.455],[.26,1.415],[1.10,.975],[1.92,.855],[2.22,.72],[2.33,.52]],a:[1.10,.26],c:[-1.66,-.93],p:[-.22,-1.02],w:[-1.38,1.43],r:.325,hl:.68,tl:.84},
  suv:{W:1.90,H:1.70,b:1.085,t:[[-2.26,.68],[-2.25,1.02],[-2.19,1.13],[-1.99,1.56],[-1.80,1.66],[-1.0,1.70],[-.1,1.69],[.28,1.62],[1.02,1.13],[1.78,1.035],[2.12,.90],[2.26,.64]],a:[1.02,.28],c:[-2.17,-1.93],p:[-.26,-1.22],w:[-1.37,1.40],r:.375,hl:.84,tl:1.02},
  van:{W:1.98,H:2.05,b:1.20,t:[[-2.53,.98],[-2.51,1.82],[-2.44,1.98],[-1.5,2.05],[.3,2.05],[1.02,1.98],[1.32,1.83],[1.94,1.215],[2.32,1.05],[2.48,.80],[2.53,.58]],a:[1.94,1.32],c:[-2.9,-2.9],p:[.62,.55],w:[-1.58,1.66],r:.345,hl:.86,tl:1.02,box:1},
  zastava:{W:1.55,H:1.375,b:.86,t:[[-1.80,.54],[-1.79,.80],[-1.74,.90],[-1.42,1.29],[-1.26,1.355],[-.6,1.375],[-.05,1.37],[.30,1.32],[.84,.92],[1.45,.83],[1.72,.74],[1.80,.52]],a:[.84,.30],c:[-1.72,-1.36],p:[-.36,-.36],w:[-1.10,1.14],r:.285,hl:.64,tl:.76}};
const CAR_TYPES=Object.keys(SP);
const CAR_W=Object.fromEntries(CAR_TYPES.map((k)=>[k,SP[k].W])),CAR_R=Object.fromEntries(CAR_TYPES.map((k)=>[k,SP[k].r]));
const CAR_LEN=Object.fromEntries(CAR_TYPES.map((k)=>[k,SP[k].t[SP[k].t.length-1][0]*2]));
class CB extends MB{cls(c,ty){this.mat=204;this.ex=ty;this.w=c;this.fl=0;return this}}
function body(sp,ty,lod){const m=new CB(),T=sp.t,x0=T[0][0],x1=T[T.length-1][0],hw=sp.W/2,sill=sp.box?.24:.21;
  const raw=(x)=>{for(let i=0;i+1<T.length;i++)if(x<=T[i+1][0]){const k=(x-T[i][0])/(T[i+1][0]-T[i][0]);return lerp(T[i][1],T[i+1][1],clamp(k,0,1))}return T[T.length-1][1]};
  const top=(x)=>{const e=Math.min(x-x0,x1-x),h=Math.min(.10,e);if(h<.01)return raw(x);let s=0;for(let i=-3;i<=3;i++)s+=raw(x+h*i/3)*(4-Math.abs(i));return s/16};
  const plan=(x)=>{const e=Math.min(x-x0,x1-x),k=clamp(1-e/.75,0,1);return hw*(1-.05*k*k-.13*Math.pow(clamp(1-e/.22,0,1),2.2))};
  const AR=sp.r+.065,arch=(x)=>{const e=Math.min(x-x0,x1-x),lo=sill+(sp.box?.05:.10)*Math.pow(clamp(1-e/.42,0,1),2);if(lod)return lo;for(const w of sp.w){const d=Math.abs(x-w);if(d<AR)return Math.max(lo,sp.r+Math.sqrt(AR*AR-d*d)*.98)}return lo};
  let X;if(lod===0){X=[];for(const w of sp.w)for(const k of [-1.001,-.999,-.93,-.78,-.55,-.28,0,.28,.55,.78,.93,.999,1.001])X.push(w+AR*k);for(const[x]of T)X.push(x);X.push(x0+.02,x1-.02,x0+.10,x1-.05,x1-.16,x1-.32);for(let x=x0+.2;x<x1;x+=.24)if(!X.some((y)=>Math.abs(y-x)<.09))X.push(x)}
  else X=lod===1?[...T.map((t)=>t[0]),0]:[0,2,Math.max(3,T.findIndex((t)=>t[1]>sp.H*.93)),T.length-1-[...T].reverse().findIndex((t)=>t[1]>sp.H*.93),T.findIndex((t)=>t[0]===sp.a[0]),T.length-2,T.length-1].map((i)=>T[i][0]);
  X=[...new Set(X.filter((x)=>x>=x0&&x<=x1).map((x)=>+x.toFixed(4)))].sort((a,b)=>a-b);
  const rows=lod===0?[0,1,2,3,4,5,6,7,8,9]:lod===1?[0,2,3,4,6,8,9]:[0,3,4,8],sec=(x)=>{const t=top(x),w=plan(x),lo=arch(x),k=smooth(0,.10,t-sp.b),yb=Math.min(sp.b,t-.045),wr=lerp(w*.93,w*.965-(t-sp.b)*(sp.box?.10:.33),k),ye=lerp(t-.03,t-.055,k),L=(a)=>lerp(yb,lo,a);
    return [[0,t],[wr*.55,t-.006],[wr*.86,t-.02],[wr,ye],[w*.965,yb-.01*(1-k)],[w*.992,Math.max(L(.16),yb-.09)],[w,L(.45)],[w*.985,L(.80)],[w*.945,lo],[w*.60,lo+.01]].map(([z,y])=>[x,y,z])};
  const G=X.map(sec),n=X.length,cre=[0,0,0,.55,.8,0,0,0,1,1],nr=(i,a,b)=>{const p=G[Math.max(0,i-1)][a],q=G[Math.min(n-1,i+1)][a],u=G[i][a],v=G[i][b];return nrm3(cross3(sub3(q,p),sub3(u,v)))};
  for(let j=0;j+1<rows.length;j++){const k=rows[j],k2=rows[j+1];m.cls(k>=8?2:k>=3?1:0,ty);m.tint=k>=8?0:1;m.col=k>=8?[.018,.018,.019]:[1,1,1];
    const N=G.map((_,i)=>{const f=nr(i,k,k2),mixn=(a,b,c)=>nrm3([lerp(a[0],b[0],c),lerp(a[1],b[1],c),lerp(a[2],b[2],c)]);const up=j>0?nr(i,rows[j-1],k):[f[0],Math.abs(f[1])+.6,0],dn=j+2<rows.length?nr(i,k2,rows[j+2]):f;const s0=k===0?nrm3([f[0],f[1],0]):nrm3([f[0]+up[0],f[1]+up[1],f[2]+up[2]]),s1=nrm3([f[0]+dn[0],f[1]+dn[1],f[2]+dn[2]]);return [mixn(s0,f,cre[k]),mixn(s1,f,cre[k2])]});
    for(const s of [1,-1]){const st=m.n;for(let i=0;i<n;i++){const a=G[i][k],b=G[i][k2],[na,nb]=N[i];m.v([a[0],a[1],a[2]*s],[na[0],na[1],na[2]*s]);m.v([b[0],b[1],b[2]*s],[nb[0],nb[1],nb[2]*s])}for(let i=0;i+1<n;i++){const a=st+i*2;m.X.push(a,a+2,a+3,a,a+3,a+1)}}}
  // торцы
  for(const[i,s]of [[0,-1],[n-1,1]]){m.cls(0,ty);m.tint=1;m.col=[1,1,1];const P=rows.filter((k)=>k<9).map((k)=>G[i][k]),ring=[...P,...P.slice(1).reverse().map((p)=>[p[0],p[1],-p[2]])],y=(P[0][1]+sill)/2,o=m.v([X[i],y,0],[s,0,0]),st=m.n;for(const p of ring)m.v(p,nrm3([s,(p[1]-y)*.8,p[2]*.35]));for(let q=0;q<ring.length;q++)m.X.push(o,st+q,st+(q+1)%ring.length)}
  // колёса
  for(const wx of sp.w)for(const s of [1,-1]){const z=hw*(lod?1.0:.975),r=sp.r;m.tint=0;m.col=[.018,.018,.019];
    if(lod===2){m.cls(3,ty);m.quad([wx+r*s,0,z*s+.012*s],[wx-r*s,0,z*s+.012*s],[wx-r*s,r*1.9,z*s+.012*s],[wx+r*s,r*1.9,z*s+.012*s],[0,0,s]);continue}
    const k=lod?10:26,prof=lod?[[r*.99,-.17],[r,0]]:[[r*.90,-.215],[r*.985,-.19],[r,-.15],[r,-.05],[r*.985,-.015],[r*.90,.004],[r*.70,-.002],[r*.67,-.018]];m.cls(3,ty);
    for(let j=0;j+1<prof.length;j++){const[a,u]=prof[j],[b,v]=prof[j+1],dl=Math.hypot(b-a,v-u)||1,nrr=(v-u)/dl,nzz=-(b-a)/dl,st=m.n;for(let i=0;i<=k;i++){const t=i/k*6.28319,c=Math.cos(t),q=Math.sin(t);m.v([wx+c*a,r+q*a,(z+u)*s],[c*nrr,q*nrr,nzz*s]);m.v([wx+c*b,r+q*b,(z+v)*s],[c*nrr,q*nrr,nzz*s])}for(let i=0;i<k;i++){const g=st+i*2;m.X.push(g,g+2,g+3,g,g+3,g+1)}}
    const last=prof[prof.length-1],o=m.v([wx,r,(z+last[1]-(lod?0:.02))*s],[0,0,s]),st=m.n;for(let i=0;i<=k;i++){const t=i/k*6.28319;m.v([wx+Math.cos(t)*last[0],r+Math.sin(t)*last[0],(z+last[1])*s],[Math.cos(t)*.12,Math.sin(t)*.12,s])}for(let i=0;i<k;i++)m.X.push(o,st+i,st+i+1);
    if(!lod){m.cls(2,ty);for(let i=0;i<14;i++){const a=i/14*Math.PI*1.1-.05*Math.PI,b=(i+1)/14*Math.PI*1.1-.05*Math.PI,R=AR*1.0;m.quad([wx+Math.cos(a)*R,r+Math.sin(a)*R,(hw-.03)*s],[wx+Math.cos(b)*R,r+Math.sin(b)*R,(hw-.03)*s],[wx+Math.cos(b)*R,r+Math.sin(b)*R,(hw-.40)*s],[wx+Math.cos(a)*R,r+Math.sin(a)*R,(hw-.40)*s],[-Math.cos(a),-Math.sin(a),0])}m.quad([wx-AR,sill-.02,(hw-.36)*s],[wx+AR,sill-.02,(hw-.36)*s],[wx+AR,r+AR,(hw-.36)*s],[wx-AR,r+AR,(hw-.36)*s],[0,0,s])}}
  // зеркала, ручки, дворники
  if(lod===0){const mx=sp.a[0]-.30,my=sp.b+.085;for(const s of [1,-1]){m.cls(4,ty);m.tint=1;m.col=[1,1,1];{const st=m.n,c=[mx+.012,my,s*(hw+.085)],K=12,Q=7;for(let j=0;j<=Q;j++)for(let i=0;i<=K;i++){const A=i/K*6.28319,B=j/Q*Math.PI,n=[Math.sin(B)*Math.cos(A),Math.cos(B),Math.sin(B)*Math.sin(A)],fx=n[0]<0?.25:1;m.v([c[0]+n[0]*.070*fx,c[1]+n[1]*.068,c[2]+n[2]*.100],nrm3([n[0]*fx+(fx<1?-.6:0),n[1],n[2]*.7]))}for(let j=0;j<Q;j++)for(let i=0;i<K;i++){const a=st+j*(K+1)+i;m.X.push(a,a+1,a+K+2,a,a+K+2,a+K+1)}}m.tint=0;m.col=[.02,.02,.021];m.cls(5,ty);m.box(mx-.004,my,s*(hw+.085),.006,.100,.160);m.cls(2,ty);m.tube([mx+.02,my-.06,s*(hw-.06)],[mx+.01,my-.03,s*(hw+.05)],.022,.026,5);}
    m.tint=0;m.col=[.02,.02,.021];m.cls(2,ty);const a0=sp.a[0],yb=top(a0)+.028;for(const z of [-.42,.22])m.tube([a0-.02,yb,z],[a0-.20,top(a0-.20)+.018,z+.42],.007,.005,4);if(!sp.box){m.tube([sp.t[4][0]+.25,sp.H-.03,0],[sp.t[4][0]+.10,sp.H+.10,0],.008,.004,4)}}
  return Object.assign(m.done(),{R:1,L:x1-x0})}
function carMeshes(){const R={};CAR_TYPES.forEach((k,i)=>{R['car_'+k]=body(SP[k],i,0);R['car_'+k+'_lo']=body(SP[k],i,1);R['car_'+k+'_far']=body(SP[k],i,2)});return R}
const f=(v)=>Number(v).toFixed(3),V4=(fn)=>CAR_TYPES.map((k)=>{const s=SP[k];return 'vec4('+fn(s).map(f).join(',')+')'}).join(','),nT=CAR_TYPES.length;
// раскраска кузова: p — местные координаты, c — какая часть (0 верх и торцы, 1 бок, 2 пластик, 3 колесо, 4 зеркало)
const CAR_FS=`
const vec4 CA[${nT}]=vec4[](${V4((s)=>[s.b,s.H,s.a[0],s.a[1]])}),CC[${nT}]=vec4[](${V4((s)=>[s.c[0],s.c[1],s.p[0],s.p[1]])}),CD[${nT}]=vec4[](${V4((s)=>[s.t[s.t.length-1][0],s.t[0][0],s.W/2,s.r])}),CE[${nT}]=vec4[](${V4((s)=>[s.w[0],s.w[1],s.hl,s.tl])});
float aa(float d){return clamp(.5-d/max(fwidth(d),1e-5),0.,1.);}
void carPaint(inout Surf s,vec3 p,int c,int ty,vec3 col,float ph){vec4 A=CA[ty],C=CC[ty],D=CD[ty],E=CE[ty];float az=abs(p.z),e=max(max(fwidth(p.x),fwidth(p.y)),max(fwidth(p.z),1e-4));
 s.alb=col;s.rough=.16;s.f0=.05;
 if(c==2){s.alb=vC.rgb;s.rough=.75;return;}if(c==4){return;}if(c==5){s.alb=vec3(.02);s.rough=.03;s.f0=.80;return;}
 if(c==3){vec2 q=p.xy-vec2(p.x>0.?E.y:E.x,D.w);float r=length(q)/D.w,er=e/D.w;s.alb=vec3(.017);s.rough=.85;s.f0=.03;float rim=smoothstep(.70+er,.70-er,r);if(rim>0.){float a=atan(q.y,q.x)+ph*6.2831853,n=ty==4||ty==3?8.:5.,k=abs(fract(a/6.2831853*n)-.5)/n*6.2831853*r;float sp=smoothstep(.075+er*2.,.075,k)*step(.12,r);sp=max(sp,smoothstep(.17+er,.17,r));sp=max(sp,smoothstep(.045+er,.045,abs(r-.64)));vec3 al=mix(vec3(.018),vec3(.46,.47,.49),sp);s.alb=mix(s.alb,al,rim);s.rough=mix(.85,mix(.8,.28,sp),rim);s.f0=mix(.03,.25*sp+.03,rim);}return;}
 float ht=(p.y-A.x)/(A.y-A.x),gl=0.,bk=0.,lamp=0.,red=0.,sm=0.;float van=ty==3?1.:0.;
 if(c==1){float xf=mix(A.z-.13,A.w-.05,ht),xr=van>.5?.62:mix(C.x+.16,C.y+.10,ht);float d=min(min(xf-p.x,p.x-xr)*.82,min(p.y-A.x-.018,A.y-.092-p.y));if(ht>-.2){gl=aa(-d);bk=aa(-d-.020)-gl;if(van<.5){float pl=smoothstep(.032+e,.032,abs(p.x-C.z));float pl2=ty==4?0.:smoothstep(.022+e,.022,abs(p.x-C.w));bk=max(bk,gl*max(pl,pl2));gl*=1.-max(pl,pl2);}}
  float yb=p.y-A.x;if(yb<.0&&p.y>.27){float w=.0035,x1=A.z-.20;float sx=min(abs(p.x-x1),abs(p.x-C.z));if(ty!=4)sx=min(sx,abs(p.x-(van>.5?-.42:C.w-.02)+max(0.,.30-abs(yb+.30))*.0));if(ty==0||ty==2||ty==1){vec2 q=p.xy-vec2(E.x,D.w);sx=min(sx,abs(p.x-(C.w-.03)));if(length(q)<D.w+.10)sx=9.;}sm=smoothstep(w+e,w,sx)*min(1.,.012/e);sm=max(sm,smoothstep(w+e,w,abs(p.y-.30))*step(E.x+.45,p.x)*step(p.x,E.y-.45)*.8*min(1.,.012/e));
   for(int i=0;i<2;i++){if(i==1&&(ty==4||van>.5))break;vec2 q=p.xy-vec2((i==0?C.z:C.w)+.13,A.x-.115);float h=max(abs(q.x)-.075,abs(q.y)-.010);bk=max(bk,aa(h)*.85);}
   float mol=smoothstep(.018+e,.018,abs(p.y-.52))*step(E.x+.42,p.x)*step(p.x,E.y-.42);if(ty==4||ty==3)bk=max(bk,mol*.9);}
  if(p.y<.30&&(ty==2||ty==3))bk=1.;if(ty==2){float r=min(length(p.xy-vec2(E.x,D.w)),length(p.xy-vec2(E.y,D.w)));bk=max(bk,aa(r-D.w-.12));}
  {float r=min(length(p.xy-vec2(E.x,D.w)),length(p.xy-vec2(E.y,D.w)));bk=max(bk,aa(r-D.w-.05));}}
 else{float wz=mix(D.z*.955,D.z*.73,ht);if(ht>.02){float d=min(min(ht*(A.y-A.x)-.035,A.y-.070-p.y),wz-.085-az);bool fr=p.x>0.;if(fr||van<.5){gl=aa(-d);bk=aa(-d-.028)*(1.-gl)*step(abs(p.x-(fr?A.w:C.y)),fr?A.z-A.w+.1:abs(C.x-C.y)+.1);}else{vec2 q=vec2(az-.46,p.y-1.52);d=min(.34-abs(q.x),.24-abs(q.y));gl=step(p.x,D.y+.12)*aa(-d);}}
  if(p.x>A.z-.05){sm=smoothstep(.004+e,.004,abs(az-D.z*.80))*step(p.x,D.x-.30)*min(1.,.012/e);}}
 // перед и зад: фары, решётка, бампер, номер
 float fx=D.x-p.x,rx=p.x-D.y;if(fx<.52){float k=fx-(D.z-az)*.12;vec2 q=vec2(az-D.z*.70,p.y-E.z);float r=ty==4?length(q*vec2(1.,1.))-.085:max(abs(q.x+q.y*.5)-.20,abs(q.y+q.x*.18)-.058);if(c==1)r=max(abs(p.y-E.z-.035)-.05,fx-.40);lamp=aa(r)*step(k,.42);
   if(c==0){float g=max(az-D.z*.42,abs(p.y-E.z+.005)-.045);bk=max(bk,aa(g)*(.55+.45*step(.4,fract(p.y*42.))));g=max(az-D.z*.66,abs(p.y-.33)-.055);bk=max(bk,aa(g)*step(p.y,.55));vec2 n=vec2(az,p.y-.475);float pl=aa(max(n.x-.26,abs(n.y)-.056));if(pl>0.&&fx<.12){s.alb=mix(s.alb,vec3(.62),pl);float gx=(p.z+.20)/.058;bk*=1.-pl;s.rough=.4;s.alb=mix(s.alb,vec3(.02,.05,.25),pl*step(gx,-.35)*.0);float ch=step(.0,gx)*step(gx,7.)*step(abs(fract(gx)-.5),.32)*step(abs(n.y),.034)*step(.35,fract(sin(floor(gx)*17.3+floor((n.y+.034)/.023)*7.1+float(ty))*43.7));s.alb=mix(s.alb,vec3(.03),pl*ch*step(e,.02));sm=0.;}}
   else bk=max(bk,smoothstep(.004+e,.004,abs(p.y-(E.z-.085)))*.7*min(1.,.012/e));}
 if(rx<.36){vec2 q=vec2(az-D.z*.79,p.y-E.w);float r=ty==3?max(abs(az-D.z*.93)-.07,abs(p.y-1.02)-.20):max(abs(q.x)-.17,abs(q.y)-.085);if(c==1)r=max(abs(p.y-E.w)-(van>.5?.20:.085),rx-(van>.5?.10:.24));red=aa(r);if(c==0){vec2 n=vec2(az,p.y-(ty==3?.86:.66));float pl=aa(max(n.x-.26,abs(n.y)-.056))*step(rx,.14);s.alb=mix(s.alb,vec3(.60),pl);float gx=(p.z+.20)/.058;float ny=p.y-(ty==3?.86:.66);s.alb=mix(s.alb,vec3(.03),pl*step(0.,gx)*step(gx,7.)*step(abs(fract(gx)-.5),.32)*step(abs(ny),.034)*step(.35,fract(sin(floor(gx)*17.3+floor((ny+.034)/.023)*7.1+float(ty))*43.7))*step(e,.02));bk=max(bk,aa(max(n.x-.275,abs(n.y)-.070))*(1.-pl)*step(rx,.16)*.85);bk=max(bk,aa(max(az-D.z*.74,abs(p.y-.33)-.07)));sm=max(sm,smoothstep(.004+e,.004,abs(p.y-.55))*step(.28,az)*min(1.,.012/e));}}
 s.alb=mix(s.alb,vec3(.012),max(bk,sm*.9));s.rough=mix(s.rough,.5,max(bk,sm));
 if(lamp>0.){float t=fract(p.z*9.);s.alb=mix(s.alb,vec3(.55,.57,.60)*(.55+.45*smoothstep(.1,.5,abs(t-.5))),lamp);s.rough=mix(s.rough,.08,lamp);s.f0=mix(s.f0,.12,lamp);s.emi+=vec3(1.,.93,.80)*lamp*(.10+7.*uSun.w);}
 if(red>0.){s.alb=mix(s.alb,vec3(.30,.008,.006),red);s.rough=mix(s.rough,.10,red);s.emi+=vec3(.55,.012,.006)*red*(.10+2.5*uSun.w);}
 if(gl>0.){s.alb=mix(s.alb,vec3(.010,.012,.013),gl);s.rough=mix(s.rough,.03,gl);s.f0=mix(s.f0,.075,gl);
  // силуэты сидений за стеклом
  if(c==1&&e<.02){float sx=min(abs(p.x-C.z+.10),abs(p.x-C.z-.62));s.alb+=vec3(.022,.021,.020)*gl*step(sx,.12)*step(ht,.62);}}
#ifndef LOWQ
 s.trace=0;
#endif
}
`;
return {CAR_FS,CAR_LEN,CAR_R,CAR_TYPES,CAR_W,carMeshes};})();
// ---------- surfaces.mjs ----------
const $surfaces=(function(){
/*
 * Прочие поверхности: общий шейдер неподвижных граней (крыши, карнизы,
 * земля) и копий деталей (трубы, балконы, фонари, машины…), листва, тени.
 * Материал — номер слоя; номера от 200 — особые: стекло, вывеска, табличка.
 */
const {M}=$materials;const {CAR_FS}=$cars;
const SOLID_VS=(F)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in vec4 aC;layout(location=4) in uvec4 aM;
out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out uvec4 vM;out vec3 vL;
void main(){vP=aP;vT=aT;vN=aN.xyz;vC=vec4(aC.rgb*aC.rgb,aC.a);vM=aM;vL=vec3(0.);gl_Position=uVP*vec4(aP,1.);}`;
// копия: iA — место и поворот, iB — размер и наклон, iC — цвет, iD — материал, доп., -, -
const INST_XF=`
layout(location=5) in vec4 iA;layout(location=6) in vec4 iB;layout(location=7) in vec4 iC;layout(location=8) in uvec4 iD;
vec3 rotI(vec3 p){float cp=cos(iB.w),sp=sin(iB.w);if(PITCHX>.5)p=vec3(p.x,p.y*cp+p.z*sp,p.z*cp-p.y*sp);else p=vec3(p.x*cp-p.y*sp,p.x*sp+p.y*cp,p.z);float c=cos(iA.w),s=sin(iA.w);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
`;
const INST_VS=(F)=>F+`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in vec4 aC;layout(location=4) in uvec4 aM;
uniform float PITCHX;`+INST_XF+`
out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out uvec4 vM;out vec3 vL;
void main(){vec3 l=aP*iB.xyz;vP=iA.xyz+rotI(l);vN=rotI(normalize(aN.xyz/max(iB.xyz,vec3(1e-3))));
 // aC.a: 1 — цвет копии, 0 — свой; aM.x=255 — материал копии
 vec3 ic=iC.rgb*iC.rgb,mc=aC.rgb*aC.rgb;vC=vec4(mix(mc,mc*ic,aC.a),1.);vM=uvec4(aM.x==255u?iD.x:aM.x,iD.y,aM.z,aM.w);
 vL=l;vec3 an=abs(aN.xyz);vT=aM.x==255u&&iD.x<200u?(an.x>.6?l.zy:an.y>.6?l.xz:l.xy)+iA.xz*.37:aT;gl_Position=uVP*vec4(vP,1.);}`;
const SOLID_FS=(H)=>H+`
in vec3 vP;in vec2 vT;in vec3 vN;in vec4 vC;flat in uvec4 vM;in vec3 vL;
uniform sampler2D uNoise;uniform sampler2D uText;layout(location=0) out vec4 oC;
vec3 nmap(vec3 N,vec2 uv,vec2 n){vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(uv),uy=dFdy(uv);vec3 px=cross(dy,N),py=cross(N,dx);vec3 T=px*ux.x+py*uy.x,B=px*ux.y+py*uy.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14));return normalize(T*m*n.x+B*m*n.y+N*sqrt(max(.05,1.-dot(n,n))));}
float bc(float d,float w,float f){return clamp((min(d+.5*f,w)-max(d-.5*f,-w))/f,0.,1.);}
`+CAR_FS+`uint uh(ivec2 p){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
vec4 parcel(vec2 p,out vec2 r){r=vec2(p.x*.956+p.y*.292,-p.x*.292+p.y*.956);float j=floor(r.y/96.);uint a=uh(ivec2(int(j),7));float w=110.+float(a&63u)*1.6,x=r.x+float((a>>8)&255u),i=floor(x/w);uint b=uh(ivec2(int(i),int(j)));vec2 l=vec2(x-i*w,r.y-j*96.);return vec4(float(b&255u)/255.,float((b>>8)&255u)/255.,min(min(l.x,w-l.x),min(l.y,96.-l.y)),float((b>>16)&255u)/255.);}
// опавшие листья: в клетке не больше одного, поэтому соседей проверять не нужно
void litter(vec2 q,float k,float k0,inout vec3 al,inout vec3 N){vec2 qx=dFdx(q),qy=dFdy(q);float f=sqrt(abs(qx.x*qy.y-qx.y*qy.x))*1.3+1e-5;if(f>.075)return;vec4 z=texture(uNoise,q*.043);float far=smoothstep(.022,.06,f);
 for(int i=0;i<2;i++){vec2 c=floor(q/.17+float(i)*vec2(.5,.31)),o=(c+.5-float(i)*vec2(.5,.31))*.17;float h=hf3(c.x,c.y,float(3+i*20));float den=k0+k*(.03+.55*smoothstep(.46,.78,z.r));if(h>den)continue;float a=hf3(c.x,c.y,float(5+i))*6.283,b=hf3(c.x,c.y,float(8+i)),e=hf3(c.x,c.y,float(9+i));
  vec2 d=q-o-(vec2(b,e)-.5)*.06;d=vec2(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a));float L=.030+.022*b,y=d.y/L,w=.60*L*(1.-y*y)*(1.-.35*y);float m=smoothstep(f*.6,-f*.6,abs(d.x)-w)*step(abs(y),1.);if(m<=0.)continue;
  vec3 c0=e<.38?vec3(.46,.29,.055):e<.62?vec3(.36,.17,.035):e<.82?vec3(.24,.105,.032):vec3(.27,.26,.06);c0*=.75+.5*b;c0*=1.-.35*smoothstep(f,.0,abs(d.x)-.0008);al=mix(al,c0,m*(1.-far));N=normalize(mix(N,N+vec3(d.x,0.,d.y)*9.,m*(1.-far)));}
 al=mix(al,vec3(.30,.17,.045),far*(k0*.45+k*.10*smoothstep(.46,.78,z.r))*(1.-smoothstep(.05,.075,f)));}
void main(){int m=int(vM.x),fl=int(vM.y),ex=int(vM.z);vec3 N=normalize(vN);vec3 V=normalize(uCam.xyz-vP);if(dot(N,V)<0.)N=-N;Surf s=surf(vP,N);float a=1.;vec2 uv=vT;if(m==15)uv*=2.4;float fm=max(length(fwidth(uv)),1e-4);
 vec4 mn=texture(uNoise,vP.xz*.017+vP.y*.011),md=texture(uNoise,vP.xz*.13+vec2(vP.y*.05));
 if(m<200){vec4 t=matA(uv,m),n=matN(uv,m);vec3 alb=mix(t.rgb,t.rgb*vC.rgb,t.a);s.rough=n.w;s.ao=n.z;s.N=nmap(N,uv,n.xy*smoothstep(.16,.015,fm));alb*=.82+.36*mn.r;
  if(m==${M.tiles}){alb*=mix(1.,.62,smoothstep(.55,.8,md.r)*.8);alb=mix(alb,alb*vec3(.80,.92,.70),smoothstep(.62,.8,mn.g)*.5);s.f0=.03;}
  if(m==${M.metal}){s.metal=fl==9?0.:.25;s.rough=mix(s.rough,.9,.25);s.f0=.06;}
  if(m==${M.membrane}){alb*=mix(1.,.70,smoothstep(.52,.72,md.g));}
  if(m==${M.asphalt}){alb*=mix(1.,.80,smoothstep(.45,.7,md.r)*.7)*(.9+.2*mn.b);}
  if(m==${M.grass}){alb=mix(alb,alb*vec3(1.35,1.12,.72),smoothstep(.45,.75,mn.g)*.6);s.trans=.15;}
  if(m==${M.fabric}){s.trans=.45;if(fl==1){float x=fract(vT.x*1.6);alb=mix(alb,vec3(.78,.76,.70)*t.rgb,step(.5,x));}}
  if(m==${M.brick}||m==${M.plaster}){alb*=1.-.30*smoothstep(.5,.8,md.b);}
  if((m==${M.pavers}||m==${M.dirt}||m==${M.cobble})&&N.y>.9)litter(vP.xz,.75,m==${M.dirt}?.42:0.,alb,s.N);
  s.alb=alb;}
 else if(m==200){// стекло
  s.alb=vec3(.03,.04,.045);s.rough=.05;s.f0=.08;s.trace=0;}
 else if(m==201||m==202||m==203){// надпись из атласа: 201 — вывеска, 202 — номер дома, 203 — улица
  int id=fl+(m==202?96:m==203?192:0);vec2 c=vec2(float(id%8),float(id/8));vec2 t=(c+clamp(vT,vec2(.004,.02),vec2(.996,.98)))/vec2(8.,48.);float k=texture(uText,vec2(t.x,t.y)).r;k=smoothstep(.28,.72,k);if(m==201){a=k;s.alb=vC.rgb;s.rough=.6;
#ifndef LOWQ
   // буквы толщиной 3 см: боковые грани и тень на щите
   vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vT),uy=dFdy(vT);float dt=ux.x*uy.y-uy.x*ux.y;if(abs(dt)>1e-12&&length(dx)<.03){vec3 pu=(dx*uy.y-dy*ux.y)/dt,pv=(dy*ux.x-dx*uy.x)/dt;vec2 iu=1./vec2(dot(pu,pu),dot(pv,pv));vec3 o1=N*.03-V*(.03/max(dot(V,N),.12));vec2 q=vec2(dot(o1,pu),dot(o1,pv))*iu;float sd=0.;
    for(int i=1;i<=5;i++){vec2 tq=vT+q*float(i)*.2;tq=(c+clamp(tq,vec2(.004,.02),vec2(.996,.98)))/vec2(8.,48.);sd=max(sd,smoothstep(.28,.72,textureLod(uText,tq,0.).r));}
    float nl=dot(uSun.xyz,N),dk=0.;if(nl>.05){vec3 o2=uSun.xyz*(.03/nl)-N*.03;vec2 tq=vT+q+vec2(dot(o2,pu),dot(o2,pv))*iu;if(tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.)dk=smoothstep(.28,.72,textureLod(uText,(c+tq)/vec2(8.,48.),0.).r)*.6;}
    float b1=max(k,sd);s.alb=mix(vec3(.004),mix(vC.rgb*.38,vC.rgb,k),b1);a=max(b1,dk);}
#endif
   if(a<.04)discard;}else{vec2 b=min(vT,1.-vT);float brd=step(min(b.x*(m==203?4.:1.4),b.y),.07);s.alb=mix(vC.rgb,vec3(.80,.81,.80),max(k,brd));s.rough=.35;}}
 else if(m==204){carPaint(s,vL,int(vM.w),ex,vC.rgb,float(fl)/255.);}
 else if(m==205){s.alb=vC.rgb;s.rough=.55;}
 else if(m==207){// одежда и кожа: fl — часть (1 верх, 2 низ, 3 кожа, 4 волосы, 5 обувь, 6 сумка), ex — кость, w — внешность
  vec3 q=vL;s.alb=vC.rgb;s.rough=.92;s.f0=.025;float fq=length(fwidth(q))+1e-5,nr=smoothstep(.016,.002,fq),az=abs(q.z);int h=int(vM.w);
  if(fl==3){s.rough=.52;s.f0=.035;vec3 k=vC.rgb;if(ex==9&&q.x>.03&&nr>0.){
    k=mix(k,k*vec3(1.15,.78,.74),smoothstep(.030,.004,length(vec2(az-.043,q.y-1.640)))*.6);k*=1.-.30*smoothstep(.012,.0,length(vec2(q.z*.8,q.y-1.612)));
    float lp=1.-smoothstep(.75,1.05,length(vec2(q.z/.0215,(q.y-1.5985)/.0078)));k=mix(k,vC.rgb*vec3(.78,.42,.40),lp);k*=1.-.6*(1.-smoothstep(.0006,.0016,abs(q.y-1.5990)))*step(az,.020);
    vec2 e=vec2(az-.0315,q.y-1.6730);float rr=length(e/vec2(.0140,.0066));k*=mix(.72,1.,smoothstep(1.0,2.1,rr));float ey=1.-smoothstep(.88,1.08,rr);vec3 ec=mix(vec3(.60,.58,.55),mix(vec3(.045,.028,.018),vec3(.07,.10,.13),step(4.,float(h%5))),1.-smoothstep(.0046,.0058,length(e)));ec=mix(ec,vec3(.004),1.-smoothstep(.0018,.0026,length(e)));k=mix(k,ec,ey);
    k=mix(k,vC.rgb*.12,(1.-smoothstep(.0010,.0024,abs(e.y-.0058+e.x*e.x*16.)))*step(abs(e.x),.0150)*.85);float br=(1.-smoothstep(.0020,.0040,abs(e.y-.0195+e.x*e.x*14.)))*(1.-smoothstep(.016,.020,abs(e.x-.001)));k=mix(k,vec3(.03,.018,.012),br*.8);k=mix(vC.rgb,k,nr);}
   s.alb=k;s.emi+=vec3(0.);}
  else if(fl==4){vec4 t=texture(uNoise,vec2(atan(q.z,q.x)*1.9,q.y*.55));s.alb*=.70+.70*t.r;s.N=normalize(N+vec3(t.g-.5,0.,t.b-.5)*.6*nr);s.rough=.55;s.f0=.045;}
  else if(fl==5){float so=smoothstep(.030,.024,q.y);s.alb=mix(s.alb,h/24%4==2?vec3(.62):vec3(.02),so*.8);s.rough=.6;}
  else{vec2 w=vec2(atan(q.z,q.x+.0001)*.30,q.y)+float(ex)*.173+float(h)*.07;vec4 f1=texture(uNoise,w*vec2(.95,.42)),f2=texture(uNoise,w*vec2(2.9,1.25)+.37);
   s.N=normalize(N+((f1.rgb-.5)*vec3(1.,.55,1.)*.62+(f2.gbr-.5)*.26)*nr);s.alb*=.80+.28*f1.a+.16*f2.r;s.ao=.72+.28*smoothstep(.35,.62,f1.r);
   if(fl==1){int g=h%7;if(ex==0||ex==10){if(g==0&&ex==0)s.alb*=mix(1.,.42,step(.5,fract(q.y*19.))*nr);
      if(q.x>0.){float zl=1.-smoothstep(.0014,.0014+fq,az);if(g>1)s.alb*=1.-.7*zl;if(g==2||g==4){float bt=1.-smoothstep(.006,.006+fq,length(vec2(q.z-.012,fract(q.y*9.)/9.-.055)));s.alb=mix(s.alb,vec3(.02),bt*.9);}
       float pk=(1.-smoothstep(.0018,.0018+fq,abs(q.y-1.02+(az-.09)*.35)))*step(abs(az-.095),.045);if(g>1)s.alb*=1.-.65*pk;}
      s.alb*=1.-.5*(1.-smoothstep(.0015,.0015+fq,abs(q.y-.835)))*nr;}}
   else if(fl==2){s.alb*=1.-.35*(1.-smoothstep(.0012,.0012+fq,abs(q.x+.004)))*nr;s.alb*=mix(1.,.72,smoothstep(.16,.09,q.y));}
   else {s.rough=.6;s.alb*=1.-.6*(1.-smoothstep(.0014,.0014+fq,abs(fract(q.y*7.)-.5)/7.))*nr;}}}
 else if(m==206){s.alb=vC.rgb*.4;s.emi=vC.rgb*mix(float(ex)/255.*.6,9.*float(ex)/255.,uSun.w);}
 else if(m==210){// решётка балкона: рисунок прутьев по vT в метрах
  vec2 q=vL.xy;float al=0.;float f=max(length(fwidth(q)),1e-4);float y=q.y;int k=fl;
  if(k==0||k==1){float x=(fract(q.x/.115+.5)-.5)*.115;al=max(bc(x,.007,f),max(bc(y-1.0,.022,f),max(bc(y-.08,.012,f),bc(y-.86,.007,f))));if(k==1){vec2 c=vec2((fract(q.x/.46+.5)-.5)*.46,y-.47);float d=abs(length(c)-.15);al=max(al,bc(d,.009,f));d=abs(length(c-vec2(.0,.0))-.07);al=max(al,bc(d,.008,f));}}
  else if(k==2){al=max(bc(y-1.0,.022,f),max(bc((fract(y/.16)-.5)*.16,.011,f)*step(.1,y),bc((fract(q.x/1.1+.5)-.5)*1.1,.018,f)));}
  else al=max(.9*step(.08,y)*step(y,.92),bc(y-1.0,.022,f));
  a=al;if(a<.03)discard;s.alb=vC.rgb;s.rough=.5;s.f0=.05;}
 else if(m==220){// двор: бетон, земля и трава пятнами
  vec4 n1=texture(uNoise,vP.xz*.0105+vec2(float(fl)*.13,.2)),n2=texture(uNoise,vP.xz*.063);float k=n1.r*.72+n2.g*.28,gr=float(ex)/255.;float gk=smoothstep(.0,.05,k-(1.-gr*.75)+.12),dk=smoothstep(.0,.07,n1.b*.7+n2.r*.3-.52)*(1.-gk);
  vec4 c=matA(vP.xz,14),d=matA(vP.xz,12),g=matA(vP.xz,11);vec4 cn=matN(vP.xz,14),gn=matN(vP.xz,11);vec3 al=mix(c.rgb*vC.rgb*.80,d.rgb*vec3(.23,.17,.115),dk);al=mix(al,g.rgb*mix(vec3(.105,.135,.038),vec3(.17,.155,.055),n2.b),gk);s.alb=al*(.75+.5*n2.r);s.N=nmap(N,vP.xz,mix(cn.xy,gn.xy,gk)*smoothstep(.16,.015,fm));s.ao=mix(cn.z,gn.z,gk);s.rough=.95;}
 else if(m==221){// мостовая: колеи, заплаты, пятна масла на стоянках; uv: вдоль, поперёк
  float hw=float(fl)/20.;vec4 t=matA(uv,8),n=matN(uv,8);float x=abs(uv.y);float lane=(hw>4.2?hw-2.05:hw)*.5;float tr=exp(-pow((abs(x-lane)-.78)/.30,2.));vec4 w=texture(uNoise,vec2(uv.x*.018+float(ex)*.07,uv.y*.11)),w2=texture(uNoise,uv*.09);
  vec3 al=t.rgb*vC.rgb*(.90+.22*mn.r);al*=1.-.13*tr*(.6+.8*w.r);float pt=step(.80,texture(uNoise,floor(vec2(uv.x*.11+float(ex),uv.y*.42))*.173).r)*.0;float oil=smoothstep(.62,.85,w2.g)*step(hw-2.1,x);al*=1.-.35*oil;al*=mix(1.,.80,smoothstep(.55,.72,w.g));al*=mix(1.,.78,smoothstep(hw-.35,hw,x));
  s.N=nmap(N,uv,n.xy*smoothstep(.12,.012,fm));litter(vP.xz,.30+1.5*smoothstep(hw-1.0,hw-.05,x),0.,al,s.N);s.alb=al;s.ao=n.z;s.rough=mix(n.w,.62,tr*.35);s.f0=.035;}
 else if(m==222){// краска: протёрта колёсами
  vec4 w=texture(uNoise,uv*.33),w2=texture(uNoise,uv*1.7);float k=w.r*.6+w2.g*.4;a=.92*smoothstep(.22,.42,k+.12-float(ex)/400.);s.alb=vC.rgb*(.8+.25*w2.r)*matA(uv,8).rgb*.95;s.rough=.7;if(a<.02)discard;}
 else if(m==223){s.alb=vC.rgb;a=fl==1?.85:.34;}
 else if(m==224){// вода
  vec2 q=vP.xz;float t=uCam.w;vec2 n=(texture(uNoise,q*.021+t*.006).rg-.5)+(texture(uNoise,q*.083-t*.011).gb-.5)*.6;n*=.10*smoothstep(3000.,100.,length(uCam.xyz-vP))+.012;s.N=normalize(vec3(n.x,1.,n.y));s.alb=vec3(.030,.045,.034);s.rough=.09;s.f0=.025;s.trace=0;}
 else if(m==227){// поля вокруг деревни: наделы с межами, пашня, стерня, посевы, луга, рощи
  vec2 q;vec4 L=parcel(vP.xz,q);vec4 n1=texture(uNoise,vP.xz*.0062),n2=texture(uNoise,vP.xz*.047),g=matA(vP.xz,11),gn=matN(vP.xz,11);float e=L.z+(n2.r-.5)*3.;
  vec3 mead=mix(vec3(.080,.112,.040),vec3(.158,.156,.066),n1.r*.6+n2.g*.4),c=mead;float t=L.x,per=0.,amp=0.;
  if(t<.15)c=mix(vec3(.046,.060,.026),vec3(.085,.078,.034),n2.g);
  else if(t<.42)c=mead*(.86+.3*L.y);
  else if(t<.60){c=mix(vec3(.300,.232,.104),vec3(.235,.196,.092),L.y);per=2.4;amp=.22;}
  else if(t<.74){c=mix(vec3(.118,.082,.052),vec3(.090,.066,.045),L.y);per=1.1;amp=.42;}
  else if(t<.90){c=mix(vec3(.058,.108,.026),vec3(.092,.132,.036),L.y);per=1.5;amp=.45;}
  else{c=mix(vec3(.215,.180,.070),vec3(.150,.150,.052),L.y);per=1.0;amp=.40;}
  if(per>0.){float v=L.w>.5?q.x:q.y,w=fwidth(v)/per,s1=.5+.5*sin(v*6.2832/per+(n2.b-.5)*1.2);c*=1.-amp*(s1-.5)*smoothstep(.55,.12,w);float tr=abs(fract(v/18.)-.5)*18.;c*=1.-.28*smoothstep(.9,.5,abs(tr-8.1))*smoothstep(.8,.2,fwidth(v));}
  c=mix(mead*.82,c,smoothstep(1.2,2.8,e));c*=.80+.40*n2.r;
  s.alb=c*mix(vec3(1.),g.rgb,smoothstep(.5,.05,fm));s.N=nmap(N,vP.xz,gn.xy*smoothstep(.16,.015,fm));s.ao=mix(1.,gn.z,smoothstep(.3,.03,fm));s.rough=.95;s.trans=.1;}
 else if(m==225||m==226){// трава парка и полей
  vec4 n1=texture(uNoise,vP.xz*.0062),n2=texture(uNoise,vP.xz*.047),n3=texture(uNoise,vP.xz*.0011);vec4 g=matA(vP.xz,11),gn=matN(vP.xz,11);vec3 c=mix(vec3(.080,.104,.040),vec3(.150,.142,.064),n1.r*.6+n2.g*.4);if(m==226){float f=n3.r*.7+n1.g*.3;c=mix(c,vec3(.21,.170,.088),smoothstep(.52,.60,f)*.8);c=mix(c,vec3(.050,.072,.030),smoothstep(.40,.30,f)*.8);float far=smoothstep(900.,2600.,length(vP-uCam.xyz));vec4 n4=texture(uNoise,vP.xz*.00041);float wd=smoothstep(.50,.56,n4.g)*far,tw=smoothstep(.53,.58,n4.b)*far*(1.-wd);c=mix(c,mix(vec3(.050,.066,.026),vec3(.135,.090,.028),n2.g),wd*.9);c=mix(c,mix(vec3(.16,.155,.145),vec3(.25,.12,.075),step(.52,n2.b)),tw*.75);}
  s.alb=c*mix(vec3(1.),g.rgb,smoothstep(.5,.05,fm))*(.78+.44*n2.r);s.N=nmap(N,vP.xz,gn.xy*smoothstep(.16,.015,fm));s.ao=mix(1.,gn.z,smoothstep(.3,.03,fm));s.rough=.95;s.trans=.1;}
 float nl=dot(s.Ng,uSun.xyz);s.sh=nl>-.05||s.trans>0.?sunShadow(vP,s.Ng*sign(nl+.0001)):0.;
 oC=vec4(fogged(shade(s),vP),a);}`;
// тени: только глубина
const DEPTH_FS='void main(){}';
const DEPTH_S=`layout(location=0) in vec3 aP;uniform mat4 uM;void main(){gl_Position=uM*vec4(aP,1.);}`;
const DEPTH_I=`layout(location=0) in vec3 aP;uniform mat4 uM;uniform float PITCHX;`+INST_XF+`void main(){gl_Position=uM*vec4(iA.xyz+rotI(aP*iB.xyz),1.);}`;
// карта высот сверху
const HEIGHT_S=`layout(location=0) in vec3 aP;uniform mat4 uM;out float vY;void main(){vY=aP.y;gl_Position=uM*vec4(aP,1.);}`;
const HEIGHT_FS=`in float vY;out vec4 o;void main(){o=vec4(vY,0.,0.,1.);}`;
return {DEPTH_FS,DEPTH_I,DEPTH_S,HEIGHT_FS,HEIGHT_S,INST_VS,INST_XF,SOLID_FS,SOLID_VS};})();
// ---------- people.mjs ----------
const $people=(function(){
/*
 * Люди и велосипеды. Человек — один образец с костями: шейдер сам сгибает
 * бёдра, колени, плечи и локти по фазе шага. Позы: 0 идёт, 1 стоит, 2 сидит,
 * 3 едет на велосипеде. Одежда красится палитрой, поэтому прохожие разные.
 * Человек смотрит на +x, рост 1.76 м; кость — в aM.z, часть одежды — в aM.y.
 */
const {rng,nrm3,cross3,sub3,rgb}=$core;const {MB}=$meshes;
const T=0,LT=1,LS=2,RT=3,RS=4,LA=5,LF=6,RA=7,RF=8,HD=9,SK=10;// кости
const OWN=0,TOP=1,BOT=2,SKIN=3,HAIR=4,SHOE=5,BAG=6;           // части
class Man extends MB{
  at(bone,part,col){this.mat=207;this.fl=part;this.ex=bone;this.col=col||[1,1,1];this.tint=1;return this}
  // тело из овальных сечений [x,y,rx,rz,z]
  loft(R,k,cap){const st=this.n,m=R.length,P=(j,i)=>{const[x,y,a,b,z]=R[j],t=i/k*Math.PI*2;return [x+Math.cos(t)*a,y,(z||0)+Math.sin(t)*b]};
    for(let j=0;j<m;j++)for(let i=0;i<=k;i++){const p=P(j,i),u=sub3(P(j,i+0.5),P(j,i-0.5)),v=sub3(P(Math.min(m-1,j+1),i),P(Math.max(0,j-1),i));let n=cross3(v,u);if(Math.hypot(...n)<1e-7)n=[0,j?1:-1,0];n=nrm3(n);const t=i/k*Math.PI*2;if(n[0]*Math.cos(t)+n[2]*Math.sin(t)<-0.2)n=n.map((c)=>-c);this.v(p,n)}
    for(let j=0;j+1<m;j++)for(let i=0;i<k;i++){const a=st+j*(k+1)+i,b=a+k+1;this.X.push(a,b,b+1,a,b+1,a+1)}
    if(cap){const o=this.v([R[m-1][0],R[m-1][1],R[m-1][4]||0],[0,1,0]),a=st+(m-1)*(k+1);for(let i=0;i<k;i++)this.X.push(o,a+i+1,a+i)}return this}}
function man(o,lo){const m=new Man(),k=lo?6:12,kl=lo?4:8,w=o.w||1,wm=o.woman;
  // туловище, при пальто — юбка пальто отдельной «костью»
  const J=wm?[[0,.88,.112,.165],[0,.96,.112,.160],[0,1.06,.098,.135],[.012,1.20,.118,.150],[.014,1.30,.118,.160],[0,1.375,.096,.172],[-.004,1.425,.080,.146],[-.005,1.465,.062,.096],[-.005,1.495,.045,.050]]
    :[[0,.80,.122,.180],[0,.92,.128,.182],[0,1.03,.118,.168],[.006,1.16,.124,.176],[.01,1.29,.132,.196],[0,1.375,.114,.206],[-.004,1.425,.096,.178],[-.005,1.465,.074,.118],[-.005,1.50,.055,.060]];
  const R=(lo?J.filter((_,i)=>[0,2,4,5,6,8].includes(i)):J).map((r)=>[r[0],r[1],r[2]*w,r[3]*w]);m.at(T,TOP).loft(R,k,true);
  if(o.coat)m.at(SK,TOP).loft([[0,o.coat,.205,.225],[0,.72,.165,.200],[0,.90,.118,.170]],k);else m.at(T,BOT).loft([[0,.76,.09,.15],[0,.84,.118,.176],[0,.90,.112,.165]].map((r)=>[r[0],r[1],r[2]*w,r[3]*w]),k);
  if(!lo&&!wm){m.at(T,OWN,[.04,.04,.042]);m.box(.128*w,1.12,0,.004,.56,.012)}// молния
  if(!lo)m.at(T,TOP).loft([[-.012,1.45,.075,.085],[-.018,1.505,.070,.072],[-.02,1.53,.066,.066]],k);// ворот
  // голова
  m.at(HD,SKIN);m.tube([-.005,1.45,0],[.004,1.57,0],.050,.047,lo?4:8);const H=[[.030,1.548,.050,.040],[.022,1.575,.076,.058],[.012,1.625,.092,.071],[.002,1.68,.099,.076],[-.008,1.735,.090,.069],[-.012,1.772,.055,.046]];m.loft(lo?H.filter((_,i)=>i%2===0||i===5):H,lo?6:10,true);
  if(!lo){m.loft([[.092,1.612,.014,.008],[.099,1.619,.0215,.0135],[.099,1.630,.0190,.0110],[.098,1.650,.0115,.0075],[.096,1.672,.0060,.0065]],8,true);m.box(-.004,1.645,.074,.028,.040,.012);m.box(-.004,1.645,-.074,.028,.040,.012);}
  m.at(HD,HAIR);const G=o.long?[[-.060,1.43,.045,.078],[-.055,1.53,.062,.090],[-.036,1.62,.082,.090],[-.018,1.69,.100,.087],[-.010,1.745,.099,.080],[-.012,1.785,.062,.052],[-.012,1.800,.02,.02]]:[[-.042,1.585,.050,.062],[-.034,1.625,.076,.077],[-.018,1.69,.099,.083],[-.008,1.745,.099,.078],[-.010,1.782,.062,.052],[-.010,1.797,.02,.02]];m.loft(lo?G.filter((_,i)=>i%2===0):G,lo?6:10,true);
  // руки и ноги
  for(const[s,A,F,L,S]of [[1,LA,LF,LT,LS],[-1,RA,RF,RT,RS]]){const sh=(wm?.158:.188)*w,e=sh+.020;m.at(A,TOP);if(!lo)m.ball([0,1.385,s*(sh-.010)],.053,10);m.tube([0,1.388,s*(sh-.006)],[-.008,1.145,s*e],.051,.042,kl);m.at(F,o.tee?SKIN:TOP);if(!lo&&!o.tee)m.ball([-.008,1.145,s*e],.046,6);m.tube([-.008,1.145,s*e],[.012,.905,s*(e+.006)],o.tee?.040:.046,o.tee?.030:.037,kl);m.at(F,SKIN).loft([[.014,.80,.012,.010,s*(e+.006)],[.018,.835,.036,.016,s*(e+.006)],[.012,.88,.034,.020,s*(e+.006)],[.010,.915,.026,.024,s*(e+.006)]],lo?4:6,true);
    const hz=.088*w;m.at(L,BOT);m.tube([0,.90,s*hz],[.006,.49,s*hz],.088*w,.060,kl);m.at(S,o.bare?SKIN:BOT);if(!lo)m.ball([.006,.49,s*hz],.060,6);m.tube([.006,.49,s*hz],[-.012,.085,s*hz],.058,o.bare?.036:.046,kl);m.at(S,SHOE);if(lo)m.box(.040,.045,s*hz,.26,.09,.09);else{m.box(.030,.018,s*hz,.285,.036,.100);m.loft([[.020,.030,.140,.048,s*hz],[.010,.070,.120,.044,s*hz],[-.018,.100,.070,.042,s*hz],[-.022,.125,.050,.044,s*hz]],8)}}
  if(o.pack){m.at(T,BAG);if(lo)m.box(-.20,1.20,0,.16,.42,.30);else{m.loft([[-.205,.98,.075,.140],[-.215,1.06,.100,.155],[-.215,1.28,.095,.150],[-.195,1.42,.060,.110]],10,true);for(const s of [1,-1])m.tube([.118,1.12,s*.10],[.02,1.47,s*.105],.018,.018,5)}}
  if(o.bag){m.at(T,BAG);m.box(-.02,.86,-.235*w,.27,.23,.085);if(!lo)m.tube([-.02,.95,-.235*w],[0,1.46,.10],.012,.012,4)}
  return Object.assign(m.done(),{man:true,R:2})}
// фигурка для дали: туловище, голова, ноги и руки — 60 треугольников
function dot(o){const m=new Man(),wm=o.woman,h=wm?.155:.185,J=(p,q,a,b,c,d)=>{const f=(P,x,z)=>[[P[0]+x,P[1],P[2]+z],[P[0]+x,P[1],P[2]-z],[P[0]-x,P[1],P[2]-z],[P[0]-x,P[1],P[2]+z]],A=f(p,a,b),B=f(q,c,d),N=[[1,0,0],[0,0,-1],[-1,0,0],[0,0,1]];for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(A[i],A[j],B[j],B[i],N[i])}};
  m.at(T,TOP);J([0,o.coat||.84,0],[0,1.18,0],o.coat?.17:.12,o.coat?.20:.17,.12,h);J([0,1.18,0],[0,1.47,0],.12,h,.07,h*.72);m.at(HD,SKIN);J([.01,1.49,0],[.01,1.70,0],.075,.06,.09,.07);m.at(HD,HAIR);J([-.02,o.long?1.46:1.66,0],[-.01,1.79,0],.085,.082,.055,.05);m.quad([.045,1.79,.05],[.045,1.79,-.05],[-.065,1.79,-.05],[-.065,1.79,.05],[0,1,0]);
  for(const[s,A,L,S]of [[1,LA,LT,LS],[-1,RA,RT,RS]]){m.at(A,TOP);J([0,.86,s*(h+.03)],[0,1.42,s*h],.035,.035,.05,.045);m.at(L,BOT);J([0,.47,s*.09],[0,.90,s*.09],.06,.06,.085,.085);m.at(S,BOT);J([-.01,.03,s*.09],[0,.50,s*.09],.05,.05,.058,.058)}
  return Object.assign(m.done(),{man:true,R:2})}
const rot=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)];
function bikeMesh(lo){const m=new MB(),wr=.335,W=[-.52,.53];const blk=[.02,.02,.021],met=[.45,.46,.47];
  for(const x of W){const k=lo?10:26;m.paint(blk);for(let i=0;i<k;i++){const a=i/k*6.2832,b=(i+1)/k*6.2832;m.tube([x+Math.cos(a)*wr,wr+Math.sin(a)*wr,0],[x+Math.cos(b)*wr,wr+Math.sin(b)*wr,0],.019,.019,lo?3:5)}if(!lo){m.paint(met);for(let i=0;i<14;i++){const a=i/14*6.2832;m.tube([x,wr,i%2?.02:-.02],[x+Math.cos(a)*wr*.96,wr+Math.sin(a)*wr*.96,0],.0022,.0022,3)}m.tube([x,wr,-.045],[x,wr,.045],.022,.022,7,true)}}
  const k=lo?4:7,bb=[-.06,.29,0],st=[-.20,.80,0],hd=[.36,.86,0],hb=[.40,.70,0];m.paint([1,1,1],1,205);m.tube(bb,st,.019,.017,k);m.tube(bb,hb,.021,.021,k);m.tube([-.185,.74,0],hd,.018,.018,k);m.tube([.34,.94,0],hb,.021,.021,k);for(const s of [1,-1]){m.tube([bb[0],bb[1],s*.03],[W[0],wr,s*.06],.010,.010,k);m.tube([-.185,.74,s*.02],[W[0],wr,s*.06],.009,.009,k);m.tube([.40,.70,s*.045],[W[1],wr,s*.055],.013,.010,k)}
  m.paint(blk);m.tube([-.21,.80,0],[-.225,.93,0],.013,.013,k);m.box(-.23,.945,0,.26,.05,lo?.12:.13);m.tube([.33,.97,0],[.36,1.04,0],.014,.014,k);m.tube([.34,1.04,-.30],[.34,1.04,.30],.012,.012,k);if(!lo){for(const s of [1,-1])m.tube([.34,1.04,s*.20],[.26,1.035,s*.30],.017,.017,6,true);m.paint(met);m.tube([bb[0],bb[1],.055],[bb[0],bb[1],.062],.095,.095,16,true);m.tube([bb[0],bb[1],.06],[bb[0]+.17,bb[1],.075],.009,.009,5);m.tube([bb[0],bb[1],-.06],[bb[0]-.17,bb[1],-.075],.009,.009,5);m.paint([1,1,1],1,205);for(const x of W)for(let i=2;i<11;i++){const a=i/12*3.1416,b=(i+1)/12*3.1416,r=wr+.045;m.quad([x+Math.cos(a)*r,wr+Math.sin(a)*r,-.028],[x+Math.cos(a)*r,wr+Math.sin(a)*r,.028],[x+Math.cos(b)*r,wr+Math.sin(b)*r,.028],[x+Math.cos(b)*r,wr+Math.sin(b)*r,-.028])}m.paint(blk);m.box(.56,.80,0,.24,.17,.30,'Y');m.paint([.5,.02,.02],0,206,60);m.box(-.60,.80,0,.02,.05,.06)}
  return Object.assign(m.done(),{R:1})}
const MEN=[{},{woman:1,long:1,coat:.56,bag:1},{pack:1,w:1.02},{woman:1,long:1,bag:1},{tee:1,w:1.05},{coat:.66,w:1.04}];
function manMeshes(){const R={bike:bikeMesh(false),bike_lo:bikeMesh(true)};MEN.forEach((o,i)=>{R['man'+i]=man(o,false);R['man'+i+'_lo']=man(o,true);R['man'+i+'_far']=dot(o)});return R}
const POSE=`
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aN;layout(location=3) in vec4 aC;layout(location=4) in uvec4 aM;
layout(location=5) in vec4 iA;layout(location=6) in vec4 iB;layout(location=7) in vec4 iC;layout(location=8) in uvec4 iD;
void rt(inout vec3 p,inout vec3 n,vec2 o,float a){float c=cos(a),s=sin(a);vec2 q=p.xy-o;p.xy=o+vec2(q.x*c-q.y*s,q.x*s+q.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
void pose(inout vec3 p,inout vec3 n){int b=int(aM.z),md=int(iD.z);float ph=iB.w,pr=float(iD.w)/255.;bool lf=b==1||b==2||b==5||b==6;float q=ph+(lf?0.:3.14159);float th=0.,kn=0.,ua=0.,el=.12,lean=0.,dy=0.,nod=0.;const vec2 HIP=vec2(0.,.90),KNEE=vec2(.006,.49),SHO=vec2(0.,1.388),ELB=vec2(-.008,1.145);
 if(md==0){float s=sin(q);th=.42*s+.03;kn=-(.10+.95*pow(max(cos(q),0.),1.5));ua=-(.30+.25*pr)*s;el=.25+.22*max(-s,0.);lean=-.045;dy=-.055*(1.-cos(2.*ph))*.5;if(!lf&&pr>.86){ua=.45;el=1.75;nod=-.35;}}
 else if(md==1){float w=sin(uCam.w*.7+pr*40.);lean=.012*w;ua=.04*w*(lf?1.:-1.);el=.18+.1*pr;if(pr>.55&&!lf){ua=.50+.03*w;el=1.70;}if(pr>.55)nod=-.38;else{nod=.05*sin(uCam.w*.9+pr*70.);if(pr<.2&&lf){float g=sin(uCam.w*2.3+pr*90.);ua=.45+.18*g;el=1.15+.35*g;}}}
 else if(md==2){th=1.46;kn=-1.42;dy=-.43;lean=.06;ua=.55;el=.95;nod=.04*sin(uCam.w*.8+pr*60.);}
 else{float a=-ph+(lf?0.:3.14159);vec2 h=vec2(-.225,.98),f=vec2(-.06,.29)+.17*vec2(cos(a),sin(a))+vec2(-.05,.09);vec2 d=f-h;float l=clamp(length(d),.2,.835),L1=.41,L2=.43;th=atan(d.x,-d.y)+acos(clamp((L1*L1+l*l-L2*L2)/(2.*L1*l),-1.,1.));kn=-(3.14159-acos(clamp((L1*L1+L2*L2-l*l)/(2.*L1*L2),-1.,1.)));lean=-.34;ua=1.12;el=.42;nod=.30;}
 if(b==2||b==4)rt(p,n,KNEE,kn);if(b>=1&&b<=4)rt(p,n,HIP,th);if(b==6||b==8)rt(p,n,ELB,el);if(b>=5&&b<=8)rt(p,n,SHO,ua);if(b==9)rt(p,n,vec2(0.,1.52),nod);
 if(b==10){float t=clamp((.90-p.y)/.35,0.,1.);if(md==0)p.x+=sign(p.x)*t*.10*abs(sin(ph));else if(md>=2){rt(p,n,HIP,md==2?1.3:.75);}}
 if(b==0||b>=5&&b<=9)rt(p,n,HIP,lean);p.y+=dy;if(md==3)p.xy+=vec2(-.225,.08);
 p*=iB.xyz;float c=cos(iA.w),s=sin(iA.w);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);}
`;
const MAN_VS=(F)=>F+POSE+`out vec3 vP;out vec2 vT;out vec3 vN;out vec4 vC;flat out uvec4 vM;out vec3 vL;
const vec3 BO[8]=vec3[](vec3(.018,.024,.045),vec3(.020,.020,.022),vec3(.055,.075,.115),vec3(.16,.13,.095),vec3(.060,.058,.055),vec3(.035,.045,.030),vec3(.25,.24,.22),vec3(.075,.035,.030));
const vec3 SN[4]=vec3[](vec3(.56,.34,.24),vec3(.62,.40,.29),vec3(.45,.26,.17),vec3(.22,.12,.075));const vec3 HA[6]=vec3[](vec3(.012,.010,.009),vec3(.040,.022,.013),vec3(.085,.045,.022),vec3(.24,.15,.065),vec3(.30,.29,.28),vec3(.13,.045,.018));
const vec3 SO[4]=vec3[](vec3(.020),vec3(.060,.032,.018),vec3(.55,.55,.53),vec3(.10,.10,.105));
void main(){vec3 p=aP,n=normalize(aN.xyz);pose(p,n);vP=p;vN=n;vL=aP;vT=aT;int k=int(aM.y),h=int(iD.y);vec3 c=aC.rgb*aC.rgb;if(k==1)c=iC.rgb*iC.rgb;else if(k==2)c=BO[int(iD.x)%8];else if(k==3)c=SN[h%4];else if(k==4)c=HA[(h/4)%6];else if(k==5)c=SO[(h/24)%4];else if(k==6)c=mix(BO[(int(iD.x)+3)%8],vec3(.12,.05,.03),.4);
 vC=vec4(c,1.);vM=uvec4(207u,uint(k),aM.z,iD.y);gl_Position=uVP*vec4(p,1.);}`;
const MAN_D=(F)=>F+`uniform mat4 uM;`+POSE+`void main(){vec3 p=aP,n=vec3(0.,1.,0.);pose(p,n);gl_Position=uM*vec4(p,1.);}`;
return {MAN_D,MAN_VS,MEN,bikeMesh,manMeshes};})();
// ---------- geom.mjs ----------
const $geom=(function(){
/*
 * Геометрия на плоскости: многоугольники, триангуляция, поле расстояний до
 * улиц с точным контуром кромки, скатная крыша по произвольному контуру.
 * Точки — [x,y] в метрах, контуры без повторения первой точки.
 */
const {add2,sub2,mul2,dot2,cr2,len2,nrm2,mix2,clamp}=$core;
function area2(P){let a=0;for(let i=0,n=P.length;i<n;i++){const q=P[(i+1)%n];a+=P[i][0]*q[1]-q[0]*P[i][1]}return a/2}
function perim(P){let s=0;for(let i=0;i<P.length;i++)s+=len2(sub2(P[(i+1)%P.length],P[i]));return s}
function centroid(P){let x=0,y=0,a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],c=cr2(p,q);a+=c;x+=(p[0]+q[0])*c;y+=(p[1]+q[1])*c}return Math.abs(a)<1e-9?P[0].slice():[x/(3*a),y/(3*a)]}
function bbox2(P){const b=[Infinity,Infinity,-Infinity,-Infinity];for(const q of P){if(q[0]<b[0])b[0]=q[0];if(q[1]<b[1])b[1]=q[1];if(q[0]>b[2])b[2]=q[0];if(q[1]>b[3])b[3]=q[1]}return b}
function pip(p,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function segDist(p,a,b){const d=sub2(b,a),l=dot2(d,d),t=l?clamp(dot2(sub2(p,a),d)/l,0,1):0;return len2(sub2(p,add2(a,mul2(d,t))))}
function polyDist(p,P){let m=Infinity;for(let i=0;i<P.length;i++)m=Math.min(m,segDist(p,P[i],P[(i+1)%P.length]));return m}
// чистый контур против часовой стрелки в осях (x, y вниз) — «положительная» площадь; без повторов и точек на прямой
function clean(P,eps){eps=eps||0.05;let Q=P.filter((p,i)=>len2(sub2(p,P[(i+P.length-1)%P.length]))>eps),ch=true;
  while(ch&&Q.length>3){ch=false;for(let i=0;i<Q.length;i++){const a=Q[(i+Q.length-1)%Q.length],b=Q[i],c=Q[(i+1)%Q.length],u=nrm2(sub2(b,a)),v=nrm2(sub2(c,b));if(Math.abs(cr2(u,v))<0.012&&dot2(u,v)>0||dot2(u,v)<-0.9999||len2(sub2(b,c))<eps){Q.splice(i,1);ch=true;break}}}
  if(area2(Q)<0)Q.reverse();return Q}
function simple(P){const n=P.length;for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;const a=P[i],b=P[(i+1)%n],c=P[j],d=P[(j+1)%n],r=sub2(b,a),s=sub2(d,c),k=cr2(r,s);if(Math.abs(k)<1e-9)continue;const t=cr2(sub2(c,a),s)/k,u=cr2(sub2(c,a),r)/k;if(t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6)return false}return true}
// убрать мелкие самопересечения: у каждой пары пересёкшихся рёбер отрезается меньшая петля
function unloop(P){for(let g=0;g<60;g++){const n=P.length;if(n<5)return P;const c=8,h=new Map();let hit=null;o:for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],x0=Math.floor(Math.min(a[0],b[0])/c),x1=Math.floor(Math.max(a[0],b[0])/c),y0=Math.floor(Math.min(a[1],b[1])/c),y1=Math.floor(Math.max(a[1],b[1])/c);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){if((x1-x0)*(y1-y0)>4&&segDist([(x+.5)*c,(y+.5)*c],a,b)>c*0.75)continue;const k=x*65536+y;let l=h.get(k);if(!l)h.set(k,l=[]);for(const j of l){if(j===i||Math.abs(i-j)<2||Math.abs(i-j)===n-1)continue;const u=P[j],v=P[(j+1)%n],r=sub2(b,a),s=sub2(v,u),kk=cr2(r,s);if(Math.abs(kk)<1e-9)continue;const t=cr2(sub2(u,a),s)/kk,w=cr2(sub2(u,a),r)/kk;if(t>-1e-7&&t<1+1e-7&&w>-1e-7&&w<1+1e-7){hit=[Math.min(i,j),Math.max(i,j),add2(a,mul2(r,t))];break o}}l.push(i)}}
    if(!hit)return P;const[i,j,x]=hit,A=[x,...P.slice(i+1,j+1)],B=[...P.slice(0,i+1),x,...P.slice(j+1)];P=Math.abs(area2(A))<Math.abs(area2(B))?B:A;P=P.filter((p,k)=>len2(sub2(p,P[(k+P.length-1)%P.length]))>1e-4)}return P}
// внешняя нормаль ребра положительного контура
const outN=(d)=>[d[1],-d[0]];
// сдвиг наружу (d>0) или внутрь (d<0); d — число или функция от номера ребра
function offset(P,d){const n=P.length,D=typeof d==='function'?d:()=>d,out=[];
  for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],u=nrm2(sub2(b,a)),v=nrm2(sub2(c,b)),n1=outN(u),n2=outN(v),d1=D((i+n-1)%n),d2=D(i),k=cr2(u,v);
    if(Math.abs(k)<0.05){const m=nrm2(add2(n1,n2));out.push(add2(b,mul2(m,(d1+d2)/2)));continue}
    // пересечение сдвинутых прямых; на острых углах — ограничение выноса
    const p1=add2(b,mul2(n1,d1)),p2=add2(b,mul2(n2,d2)),t=cr2(sub2(p2,p1),v)/k;let q=add2(p1,mul2(u,t));const e=sub2(q,b),l=len2(e),mx=3.2*Math.max(Math.abs(d1),Math.abs(d2));if(l>mx)q=add2(b,mul2(e,mx/l));out.push(q)}
  return out}

// триангуляция многоугольника с отверстиями (отсечение «ушей» с сеткой не нужно — контуры небольшие, крупные режем earcut-подобно)
function triangulate(P,holes){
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
class RoadField{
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
function rdp(P,eps){const n=P.length;if(n<5)return P;let a=0,b=0,md=-1;for(let i=1;i<n;i++){const d=len2(sub2(P[i],P[0]));if(d>md){md=d;b=i}}const run=(i,j,out)=>{const st=[[i,j]];const keep=new Set([i,j]);while(st.length){const[u,v]=st.pop();let m=0,k=-1;for(let q=u+1;q<v;q++){const d=segDist(P[q%n],P[u%n],P[v%n]);if(d>m){m=d;k=q}}if(m>eps){keep.add(k);st.push([u,k],[k,v])}}[...keep].sort((x,y)=>x-y).slice(0,-1).forEach((q)=>out.push(P[q%n]))};const o=[];run(a,b,o);run(b,n,o);return o}

/*
 * Крыша по контуру: взвешенный прямолинейный скелет. Волна идёт от рёбер
 * внутрь; у ребра со скоростью 0 (стена вплотную к соседу) вырастает щипец.
 * P — положительный контур, w[i] — скорость ребра i, tmax — предел (мансарда).
 * Возвращает {faces:[{e,poly:[[x,y,t]…]}], tops:[[[x,y,t]…]], ridges:[[p,q]], t} или null.
 */
function roof(P,w,tmax){const n=P.length;if(n<3)return null;tmax=tmax||1e9;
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
return {RoadField,area2,bbox2,centroid,clean,offset,outN,perim,pip,polyDist,rdp,roof,segDist,simple,triangulate,unloop};})();
// ---------- houses.mjs ----------
const $houses=(function(){
/*
 * Дома по произвольному контуру участка. Каждая сторона контура получает
 * роль — улица, двор или глухая стена к соседу, — а дом целиком — «рецепт»:
 * вид застройки, окна, первый этаж, карниз, крышу, балконы, эркеры, трубы.
 * Окна и лепнину рисует шейдер стены по строке таблицы фасадов; отдельной
 * геометрией идёт всё, что заметно выступает.
 */
const {add2,sub2,mul2,dot2,cr2,len2,nrm2,mix2,clamp,lerp,rng,rgb,mix3,mul3,hash2}=$core;
const {area2,perim,centroid,offset,outN,clean,simple,roof,triangulate,pip,polyDist,bbox2}=$geom;
const {M}=$materials;
const {LOD,wallQuad,wallPoly,face,quad,tris,inst}=$out;
// признаки фасада (биты)
const B={win:1,street:2,rust:4,quoin:8,pilaster:16,blind:32,belt:64,curtain:128,back:256,frieze:512,hoodAlt:1024,shutterBox:2048,peel:4096,plainTop:8192,small:16384};
const PAL=[// палитра стилей редактора: стена, отделка, цоколь, крыша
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
class Neigh{constructor(list){this.c=12;this.h=new Map();list.forEach((b,bi)=>{const P=b.P;for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],L=len2(sub2(c,a));const n=Math.max(1,Math.ceil(L/6));const seen=new Set();for(let k=0;k<=n;k++){const p=mix2(a,c,k/n),key=Math.floor(p[0]/this.c)*65536+Math.floor(p[1]/this.c);if(seen.has(key))continue;seen.add(key);let l=this.h.get(key);if(!l)this.h.set(key,l=[]);l.push([bi,a,c])}}});this.list=list}
  // доля ребра a–b дома me, закрытая соседями, и высота самого низкого из них
  cover(me,a,b){const d0=sub2(b,a),L=len2(d0),d=mul2(d0,1/L);const seg=[];let h=1e9;const seen=new Set();const n=Math.max(1,Math.ceil(L/6));
    for(let k=0;k<=n;k++){const p=mix2(a,b,k/n),gx=Math.floor(p[0]/this.c),gy=Math.floor(p[1]/this.c);for(let x=gx-1;x<=gx+1;x++)for(let y=gy-1;y<=gy+1;y++){const l=this.h.get(x*65536+y);if(!l)continue;for(const e of l){if(e[0]===me||seen.has(e))continue;seen.add(e);const f=sub2(e[2],e[1]),lf=len2(f);if(lf<0.4||Math.abs(cr2(d,f)/lf)>0.09)continue;const m=mix2(e[1],e[2],0.5);if(Math.abs(cr2(d,sub2(m,a)))>0.75)continue;const t0=dot2(sub2(e[1],a),d),t1=dot2(sub2(e[2],a),d),lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(L,Math.max(t0,t1));if(hi-lo>0.3){seg.push([lo,hi]);h=Math.min(h,this.list[e[0]].h)}}}}
    seg.sort((p,q)=>p[0]-q[0]);let s=0,e=0;for(const[p,q]of seg){if(q<=e)continue;s+=q-Math.max(p,e);e=q}return {f:s/L,h}}
}

function buildHouse(out,b,env){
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
const FLOWER=['#E3B23C','#D9A02C','#C9483A','#D77A93','#E8E1CF','#B0476E','#E08A3A'];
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
return {B,FLOWER,Neigh,PAL,buildHouse};})();
// ---------- town.mjs ----------
const $town=(function(){
/*
 * Раскладка города. Из дорог и участков редактора (и, если есть, окружения)
 * получаются: мостовая, кварталы с тротуаром и бордюром по точной кромке
 * улицы, разметка и переходы, дворы, дома, деревья, фонари, стоянки, столики
 * кафе, дорожки для пешеходов и полосы для машин.
 */
const {add2,sub2,mul2,dot2,cr2,len2,nrm2,mix2,clamp,lerp,rng,rgb,mix3,mul3,hash2}=$core;
const {area2,centroid,offset,outN,clean,simple,triangulate,RoadField,pip,polyDist,bbox2,segDist,perim}=$geom;
const {M}=$materials;const {Out,LOD,quad,tris,inst}=$out;
const {Neigh,buildHouse,FLOWER}=$houses;const {CAR_W,CAR_LEN}=$cars;
const KERB=0.14;
// особые материалы земли (см. surfaces.mjs)
const G={yard:220,road:221,paint:222,zone:223,water:224,park:225,field:226,land:227};
const V=(p,y)=>[p[0],y,p[1]];

class Grid2{// сетка многоугольников: «внутри ли точка», расстояние до ближайшего
  constructor(c){this.c=c||16;this.h=new Map()}
  add(P,id){const b=bbox2(P),c=this.c;for(let x=Math.floor(b[0]/c);x<=Math.floor(b[2]/c);x++)for(let y=Math.floor(b[1]/c);y<=Math.floor(b[3]/c);y++){const k=x*65536+y;let l=this.h.get(k);if(!l)this.h.set(k,l=[]);l.push(P)}}
  free(p,r){const c=this.c;for(let x=Math.floor((p[0]-r)/c);x<=Math.floor((p[0]+r)/c);x++)for(let y=Math.floor((p[1]-r)/c);y<=Math.floor((p[1]+r)/c);y++){const l=this.h.get(x*65536+y);if(l)for(const P of l)if(pip(p,P)||polyDist(p,P)<r)return false}return true}}

// препятствия на улице: прямоугольники машин, столиков, скамеек, столбы и стволы — чтобы не ходить сквозь них
const OB={lamp:[.12,.12],sign:[.05,.05],signpark:[.05,.05],signal:[.1,.1],bin:[.22,.2],bollard:[.08,.08],table:[.38,.38],bench:[.85,.3],planter:[.7,.3],potsq:[.24,.24],potrd:[.26,.26],container:[.75,.5],bike:[.8,.15],tree0:[.16,.16],tree1:[.22,.22],tree2:[.13,.13],tree3:[.2,.2],tree4:[.13,.13]};
for(const k in CAR_LEN)OB['car_'+k]=[CAR_LEN[k]/2,CAR_W[k]/2];
class Obs{constructor(){this.h=new Map()}
  add(x,z,yaw,hx,hz){const o=[x,z,Math.cos(yaw),Math.sin(yaw),hx,hz],r=Math.hypot(hx,hz);for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)for(let j=Math.floor((z-r)/4);j<=Math.floor((z+r)/4);j++){const k=i*65536+j,l=this.h.get(k);if(l)l.push(o);else this.h.set(k,[o])}}
  free(x,z,r){for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)for(let j=Math.floor((z-r)/4);j<=Math.floor((z+r)/4);j++){const l=this.h.get(i*65536+j);if(l)for(const o of l){const dx=x-o[0],dz=z-o[1],u=Math.max(Math.abs(dx*o[2]-dz*o[3])-o[4],0),v=Math.max(Math.abs(dx*o[3]+dz*o[2])-o[5],0);if(u*u+v*v<r*r)return false}}return true}}
function* buildTown(desc,opt){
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
const TREES=[{h:9,r:0.17,lv:3,k0:4,spread:0.72,cl:0.75,cs:0.62,cards:420,leaf:0,seed:3},{h:11.5,r:0.24,lv:3,k0:5,spread:0.86,cl:0.95,cs:0.72,cards:560,leaf:1,seed:11},{h:7,r:0.12,lv:3,k0:4,spread:0.62,cl:0.6,cs:0.5,cards:320,leaf:1,seed:23},{h:14.5,r:0.33,lv:3,k0:5,spread:0.95,cl:1.15,cs:0.88,cards:680,leaf:0,seed:37},{h:12,r:0.2,lv:3,k0:4,spread:0.45,cl:0.6,cs:0.55,cards:420,leaf:2,seed:51},{h:1.25,r:0.02,lv:2,k0:6,spread:1.3,cl:0.16,cs:0.125,cards:190,leaf:1,seed:77}];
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
return {G,Grid2,KERB,TREES,buildTown};})();
// ---------- render.mjs ----------
const $render=(function(){
/*
 * Отрисовка: загрузка геометрии в видеопамять, отбор видимых клеток, три
 * каскада теней, объём рассеянного света вокруг домов, основной проход со
 * сглаживанием ×4, затенение в углах (SSAO), свечение, тон-кривая.
 */
const {GLX,FSQ,clamp,ortho,lookAt,mulM,invM,frustum,boxIn,nrm3,cross3,rng}=$core;
const {NOISE,FRAME,LIGHT}=$glsl;const {bakeMaterials,MATS}=$materials;
const {createSky,SKYBG}=$sky;const {FACADE_VS,FACADE_FS}=$facade;
const {SOLID_VS,SOLID_FS,INST_VS,DEPTH_S,DEPTH_I,DEPTH_FS,HEIGHT_S,HEIGHT_FS}=$surfaces;const {INST_XF}=$surfaces;
const {carMeshes}=$cars;
const {baseMeshes,treeMesh,flowerMesh,leafTextures,textAtlas,FOLIAGE_VS,FOLIAGE_FS,LEAF_DEPTH_FS}=$meshes;
const {MAN_VS,MAN_D,manMeshes}=$people;const {TREES}=$town;
const VOLFS=(b)=>NOISE+`uniform sampler2D uH;uniform vec4 uO,uS;uniform vec3 uL;uniform float uY,uCell;uniform vec3 uSunK;in vec2 vq;${b?'layout(location=0) out vec4 oA;layout(location=1) out vec4 oB;':'layout(location=0) out vec4 oA;'}
float H(vec2 p){return textureLod(uH,(p-uO.xz)*uS.xz,0.).r;}
float lit(vec3 p){float s=1.,t=1.2;vec2 l=uL.xz;for(int i=0;i<LS;i++){vec3 q=p+uL*t;if(q.y>60.)break;s=min(s,smoothstep(1.,-1.,H(q.xz)-q.y));if(s<.02)return 0.;t*=1.45;}return s;}
void main(){vec2 p=uO.xz+vq/uS.xz;float y=uY;if(H(p)>y-.05){bool ok=false;for(int r=1;r<=4&&!ok;r++)for(int a=0;a<8;a++){float an=float(a)*.7854;vec2 q=p+vec2(cos(an),sin(an))*uCell*.6*float(r);if(H(q)<=y-.05){p=q;ok=true;break;}}
  if(!ok){oA=vec4(0.,.02,0.,.03);oB=vec4(0.);return;}}
 vec3 bn=vec3(0.);float op=0.;vec3 bo=vec3(0.);float r0=h21(ivec2(gl_FragCoord.xy),3)*.0;
 for(int a=0;a<ND;a++){float an=(float(a)+.5+r0)*6.2831853/float(ND);vec2 d=vec2(cos(an),sin(an));float tn=0.,t=1.1;float ht=-1.,hh=0.;
  for(int i=0;i<NS;i++){float h=H(p+d*t)-y;float k=h/t;if(h>0.&&ht<0.){ht=t;hh=h;}tn=max(tn,k);t*=1.42;}
  float sa=tn/sqrt(1.+tn*tn),al=atan(tn);op+=1.-sa;bn+=vec3(d.x,0.,d.y)*(.7854-.5*al-.5*sa*cos(al))+vec3(0.,.5*(1.-sa*sa),0.);
  // солнце, отражённое от стены напротив
  if(ht>0.){vec2 w=p+d*max(ht-1.4,.2);float fc=max(dot(vec3(-d.x,0.,-d.y),uL),0.);if(fc>.02){float l=0.;l+=lit(vec3(w.x,min(y,y+hh-.5),w.y));l+=lit(vec3(w.x,y+hh*.6,w.y));bo+=uSunK*vec3(1.,.90,.76)*l*.5*fc*.34*min(1.,(hh+y)/max(ht,1.)*.5+.25);}}
  // и от земли
  for(int g=0;g<2;g++){float gt=(y+1.5)*(g==0?.5:1.6)+1.;if(ht>0.&&gt>ht)continue;vec2 q=p+d*gt;float gh=H(q);if(gh<y+.5)bo+=uSunK*lit(vec3(q.x,gh+.3,q.y))*uL.y*.13*(g==0?1.:.7);}}
 float n=float(ND);op/=n;bn/=n;oA=vec4(bn/max(op,.05)*.55,op);oB=vec4(bo/n*2.,1.);}`;
const SSAO=`uniform sampler2D uD;uniform vec4 uP;uniform vec2 uR;in vec2 vq;out vec4 o;
float ld(vec2 q){float z=textureLod(uD,q,0.).r*2.-1.;return uP.x/(z+uP.y);}
void main(){float d=ld(vq);if(d>420.){o=vec4(1.);return;}vec2 px=1./vec2(textureSize(uD,0));vec3 P=vec3((vq*2.-1.)*uP.zw,1.)*d;float dl=ld(vq-vec2(px.x,0.)),dr=ld(vq+vec2(px.x,0.)),dt=ld(vq+vec2(0.,px.y)),db=ld(vq-vec2(0.,px.y));
 vec3 A=abs(dl-d)<abs(dr-d)?P-vec3(((vq-vec2(px.x,0.))*2.-1.)*uP.zw,1.)*dl:vec3(((vq+vec2(px.x,0.))*2.-1.)*uP.zw,1.)*dr-P,B=abs(db-d)<abs(dt-d)?P-vec3(((vq-vec2(0.,px.y))*2.-1.)*uP.zw,1.)*db:vec3(((vq+vec2(0.,px.y))*2.-1.)*uP.zw,1.)*dt-P;vec3 N=normalize(cross(B,A));if(dot(N,P)>0.)N=-N;
 float rad=clamp(1.1,d*.006,d*.10),ao=0.;float rr=rad/d;float ph=6.2831*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
 for(int i=0;i<NA;i++){float a=ph+float(i)*2.39996,r=(float(i)+.5)/float(NA);vec2 q=vq+vec2(cos(a),sin(a))*r*rr*.5/uP.zw;float e=ld(q);vec3 S=vec3((q*2.-1.)*uP.zw,1.)*e;vec3 v=S-P;float l=dot(v,v);ao+=max(dot(v,N)-.02*rad-.0015*d,0.)/(l+.08*rad*rad)*smoothstep(4.*rad*rad,0.,l)*rad;}
 ao=clamp(1.-ao*1.9/float(NA),0.,1.);o=vec4(mix(ao,1.,smoothstep(250.,420.,d)),min(d/500.,1.),0.,1.);}`;
const BLUR=`uniform sampler2D uT;uniform vec2 uR;in vec2 vq;out vec4 o;void main(){vec2 c=texture(uT,vq).rg;float s=c.r*2.,w=2.;for(int i=-2;i<=2;i++){if(i==0)continue;vec2 t=texture(uT,vq+uR*float(i)).rg;float k=max(0.,1.-abs(t.g-c.g)*60./max(c.g,.02));s+=t.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`;
const DOWN=`uniform sampler2D uT;uniform vec2 uR;uniform float uK;in vec2 vq;out vec4 o;vec3 t(float x,float y){vec3 c=texture(uT,vq+vec2(x,y)*uR).rgb;if(uK>0.){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=max(l-uK,0.)/max(l,1e-3);c/=1.+l*.04;}return c;}
void main(){o=vec4(t(0.,0.)*.25+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.1875,1.);}`;
const UP=`uniform sampler2D uT;uniform vec2 uR;uniform float uK;in vec2 vq;out vec4 o;vec3 t(float x,float y){return texture(uT,vq+vec2(x,y)*uR).rgb;}void main(){o=vec4((t(0.,0.)*4.+(t(-1.,0.)+t(1.,0.)+t(0.,1.)+t(0.,-1.))*2.+t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))/16.*uK,1.);}`;
// автоэкспозиция: среднее логарифмическое яркости, частичная подстройка
const EXPS=`uniform sampler2D uT;uniform vec4 uK;in vec2 vq;out vec4 o;void main(){float s=0.,w=0.;for(int y=0;y<14;y++)for(int x=0;x<24;x++){vec2 q=(vec2(x,y)+.5)/vec2(24.,14.);vec3 c=textureLod(uT,q,0.).rgb;float l=min(dot(c,vec3(.3,.59,.11)),4.);float k=1.-.55*smoothstep(.55,1.,q.y);s+=log(l+.004)*k;w+=k;}float a=exp(s/w);float e=clamp(pow(uK.x/a,uK.y),.80,uK.z);o=vec4(e,a,0.,uK.w);}`;
// местная яркость: крупное размытое поле — тени чуть светлее, небо чуть гуще
const LOCAL=`uniform sampler2D uT;uniform vec2 uR;in vec2 vq;out vec4 o;void main(){float s=0.;for(int j=0;j<5;j++)for(int i=0;i<5;i++){vec3 c=min(textureLod(uT,vq+(vec2(i,j)*.2-.4)*uR,0.).rgb,vec3(6.));s+=log(dot(c,vec3(.3,.59,.11))+.006);}o=vec4(s/25.,0.,0.,1.);}`;
// тон-кривая AgX: света не выгорают, цвета к светам мягко бледнеют
const AGX=`vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
 return mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;}
`;
const FINAL=AGX+`uniform sampler2D uT,uB,uA;uniform vec4 uE;in vec2 vq;out vec4 o;float g(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
uniform sampler2D uX,uL;void main(){vec2 X=texelFetch(uX,ivec2(0),0).rg;vec3 c=texture(uT,vq).rgb*X.r*clamp(pow(X.g/exp(texture(uL,vq).r),uE.w),.72,2.1);vec3 b=texture(uB,vq).rgb;float a=mix(1.,texture(uA,vq).r,uE.z);float l=max(c.r,max(c.g,c.b));c*=mix(a,1.,smoothstep(1.5,5.,l));c+=b*uE.y;vec2 v=vq-.5;c*=1.-dot(v,v)*.28;c*=uE.x;
 c=agx(c*1.50);float y=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(y),c,1.38),0.);c=mix(c,c*c*(3.-2.*c),.72);c*=mix(vec3(.985,.995,1.02),vec3(1.015,1.,.985),smoothstep(.2,.8,y));o=vec4(c+(g(gl_FragCoord.xy)-.5)/255.,1.);}`;

class Renderer{
  constructor(cv,o){this.o=o=Object.assign({low:false,shadow:2048,mat:512,msaa:4,ssao:true,sky:[2048,512],vol:2.4},o);
    const gl=cv.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:!!o.keep});if(!gl)throw new Error('нет WebGL2');
    this.cv=cv;this.gl=gl;const g=this.g=new GLX(gl);if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw new Error('нет дробных буферов');
    this.multi=gl.getExtension('WEBGL_multi_draw');this.u=new Float32Array(180);this.ub=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,this.ub);gl.bufferData(gl.UNIFORM_BUFFER,this.u,gl.DYNAMIC_DRAW);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,this.ub);
    const D=[...(o.low?['LOWQ']:[]),'QTRACE '+(o.low?0:13)],H=NOISE+FRAME+LIGHT+MATS;const p=this.p={};
    p.wall=g.program('стены',FACADE_VS(FRAME),FACADE_FS(H),D);p.solid=g.program('поверхности',SOLID_VS(FRAME),SOLID_FS(H),D);p.inst=g.program('детали',INST_VS(FRAME),SOLID_FS(H),D);
    p.leaf=g.program('листва',FOLIAGE_VS(FRAME,INST_XF),FOLIAGE_FS(H),D);p.dS=g.program('тень',DEPTH_S,DEPTH_FS);p.dI=g.program('тень деталей',DEPTH_I,DEPTH_FS);p.man=g.program('люди',MAN_VS(FRAME),SOLID_FS(H),D);p.dM=g.program('тень людей',MAN_D(FRAME),DEPTH_FS);p.dL=g.program('тень листвы',FOLIAGE_VS(FRAME,INST_XF),LEAF_DEPTH_FS);
    p.h=g.program('высоты',HEIGHT_S,HEIGHT_FS);p.vol=g.program('объём',FSQ,VOLFS(true),o.low?['ND 6','NS 9','LS 7']:['ND 10','NS 12','LS 10']);p.sky=g.program('фон',SKYBG.vs,SKYBG.fs(FRAME));
    p.ssao=g.program('ssao',FSQ,SSAO,['NA 12']);p.blur=g.program('размытие',FSQ,BLUR);p.down=g.program('вниз',FSQ,DOWN);p.up=g.program('вверх',FSQ,UP);p.fin=g.program('итог',FSQ,FINAL);p.exp=g.program('экспозиция',FSQ,EXPS);p.loc=g.program('местная яркость',FSQ,LOCAL);
    p.noise=g.program('шум',FSQ,NOISE+`in vec2 vq;out vec4 o;void main(){vec4 v=vec4(fbm(vq,ivec2(6),5,3),fbm(vq,ivec2(6),5,31),fbm(vq,ivec2(8),6,57),fbm(vq,ivec2(5),6,83));o=clamp((v-.5)*2.1+.5,0.,1.);}`);
    this.mesh={};this.vis={};this.sunDir=nrm3([-0.6,0.6,0.5]);this.cas=[0,1,2].map(()=>({key:'',skey:'',m:new Float32Array(16)}));this.scene=null;this.sets={main:{b:new Map(),pos:null},live:{b:new Map(),n:0}};for(let i=0;i<3;i++)this.sets['s'+i]={b:new Map()};this.lodK=1;this.stat={}}
  // подготовка, не зависящая от города
  *prepare(){const g=this.g,gl=this.gl,o=this.o,m=bakeMaterials(g,o.mat);yield* g.wait(m.progs,'Материалы',0.01,0.02);for(let i=0;i<m.n;i++){m.step(i);yield ['Материалы',0.02+0.5*i/m.n]}m.end();this.mat=m;
    this.noise=g.tex({w:256,h:256,ifmt:gl.RGBA8,levels:9,wrap:gl.REPEAT,aniso:4});const fb=g.fbo();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.noise.t,0);gl.viewport(0,0,256,256);g.use(this.p.noise);g.tri();g.mips(this.noise);
    this.leaf=leafTextures(g);yield ['Детали',0.56];const B=baseMeshes();for(const k in B)this.addMesh(k,B[k]);for(const Q of [carMeshes(),manMeshes()])for(const k in Q)this.addMesh(k,Q[k]);yield ['Деревья',0.6];
    for(let i=0;i<TREES.length;i++){const t=TREES[i],mk=(q,x)=>{const a=treeMesh(t.seed,Object.assign({},t,x));this.addMesh('tree'+i+q,a.trunk);this.addLeaf('tree'+i+q,a.leaf)};mk('',{cards:Math.round(t.cards*(o.low?0.6:1))});mk('_1',{cards:Math.round(t.cards*0.34),cs:t.cs*1.5,low:1});mk('_2',{cards:Math.round(t.cards*0.075),cs:t.cs*2.7,low:2});yield ['Деревья',0.6+0.02*i]}
    [['',58,0.27],['_1',22,0.42],['_2',9,0.62]].forEach(([q,n,c],i)=>{const a=flowerMesh(n,c,41+i);this.addMesh('flower'+q,a.trunk);this.addLeaf('flower'+q,a.leaf)});
    this.sky=createSky(g,{w:o.sky[0],h:o.sky[1],low:o.low});this.sky.noise();yield ['Небо',0.72];yield* this.paintSky(0.72,0.94);
    const S=o.shadow;this.shT=g.tex({target:gl.TEXTURE_2D_ARRAY,w:S,h:S,d:3,ifmt:gl.DEPTH_COMPONENT24,compare:true,min:gl.LINEAR,mag:gl.LINEAR});this.shF=[0,1,2].map((i)=>{const f=g.fbo();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,this.shT.t,0,i);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.clear(gl.DEPTH_BUFFER_BIT);return f});
    Object.assign(g.units,{uMatA:m.A,uMatN:m.N,uNoise:this.noise,uLeaf:this.leaf,uShadow:this.shT,uEnv:this.sky.env,uSky:this.sky.sky});yield* g.wait(Object.values(this.p),'Шейдеры',0.95,1);for(const P of Object.values(this.p)){g.check(P);yield ['Шейдеры',1]}yield ['Готово',1]}
  *paintSky(a,b){const o=this.o,N=o.low?16:12;for(let k=0;k<N;k++){this.sky.band(this.sunDir,o.cov==null?0.5:o.cov,o.seed==null?0.3:o.seed,k,N);yield ['Небо',a+(b-a)*k/N]}this.sky.finish(this.sunDir,[0.16,0.15,0.13].map((v)=>v*1.6))}
  // смена положения солнца: небо, отражения и свет вокруг домов заново
  *resky(){yield* this.paintSky(0,0.7);const S=this.scene;for(const k of ['hm','vA','vB','lm'])this.g.del(S[k]);yield* this.volume(S.T);this.cas.forEach((c)=>c.key=c.skey='')}
  addMesh(k,m){const g=this.g,gl=this.gl;this.mesh[k]={man:m.man||false,R:m.R||0,F:g.buffer(m.F),U:g.buffer(m.U),X:g.buffer(m.X,gl.ELEMENT_ARRAY_BUFFER),n:m.X.length,px:m.px||0,L:m.L}}
  addLeaf(k,m){const g=this.g,gl=this.gl;this.mesh[k].leaf={F:g.buffer(m.F),X:g.buffer(m.X,gl.ELEMENT_ARRAY_BUFFER),n:m.X.length}}
  instVao(m,F,U,leaf){const g=this.g,gl=this.gl,f=gl.FLOAT,b=gl.BYTE,ub=gl.UNSIGNED_BYTE,I=[{buf:F,attrs:[[5,4,f,0,32,0,1],[6,4,f,0,32,16,1]]},{buf:U,attrs:[[7,4,ub,1,8,0,1],[8,4,ub,0,8,4,1,true]]}];
    return leaf?g.vao([{buf:m.leaf.F,attrs:[[0,3,f,0,40,0],[1,2,f,0,40,12],[2,3,f,0,40,20],[3,2,f,0,40,32]]},...I],m.leaf.X):g.vao([{buf:m.F,attrs:[[0,3,f,0,20,0],[1,2,f,0,20,12]]},{buf:m.U,attrs:[[2,4,b,1,12,0],[3,4,ub,1,12,4],[4,4,ub,0,12,8,0,true]]},...I],m.X)}
  // город → видеопамять. Стены, поверхности и наклейки лежат в общих буферах, клетка — диапазон индексов
  *upload(T){this.drop();const g=this.g,gl=this.gl,out=T.out,cells=[];for(const m of out.g)for(const c of m.values())cells.push(c);const Sc={T,cells:[],I:[],buf:[],vao:{}};const R=(b)=>{Sc.buf.push(b);return b};
    const f=gl.FLOAT,b=gl.BYTE,ub=gl.UNSIGNED_BYTE;
    for(const k of ['W','S','D','F']){let nv=0,ni=0;for(const c of cells){nv+=c[k].n;ni+=c[k].X.n}const F=new Float32Array(nv*5),us=k==='W'?2:3,U=new Uint32Array(nv*us),X=new Uint32Array(ni);let v=0,x=0;
      for(const c of cells){const q=c[k];if(!q.n)continue;F.set(q.F.done(),v*5);U.set(q.U.done(),v*us);const s=q.X.done();for(let i=0;i<s.length;i++)X[x+i]=s[i]+v;c['r'+k]=[x,s.length];const P=q.F.a;let B=c.bb||(c.bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9]);for(let i=0;i<q.n;i++){const o=i*5;for(let d=0;d<3;d++){const w=P[o+d];if(w<B[d])B[d]=w;if(w>B[d+3])B[d+3]=w}}v+=q.n;x+=s.length;q.F=q.U=q.X=null}
      if(ni){const bF=R(g.buffer(F)),bU=R(g.buffer(U)),bX=R(g.buffer(X,gl.ELEMENT_ARRAY_BUFFER));Sc.vao[k]=k==='W'?g.vao([{buf:bF,attrs:[[0,3,f,0,20,0],[1,2,f,0,20,12]]},{buf:bU,attrs:[[2,4,b,1,8,0],[3,1,gl.UNSIGNED_INT,0,8,4,0,true]]}],bX):g.vao([{buf:bF,attrs:[[0,3,f,0,20,0],[1,2,f,0,20,12]]},{buf:bU,attrs:[[2,4,b,1,12,0],[3,4,ub,1,12,4],[4,4,ub,0,12,8,0,true]]}],bX)}Sc['n'+k]=ni/3;yield ['Загрузка',0.92]}
    let nt=0;for(const c of cells){for(const key in c.I){const I=c.I[key],F=I.F.done(),U=I.U.done(),m=this.mesh[I.mesh];if(!m)throw new Error('нет образца '+I.mesh);const fl=I.mesh==='flower',tree=fl||I.mesh.startsWith('tree'),car=I.mesh.startsWith('car'),big=car||I.mesh.startsWith('lamp')||m.R||0,B=[1e9,1e9,1e9,-1e9,-1e9,-1e9];
        for(let i=0;i<I.n;i++){const o=i*8,r=tree?7*F[o+4]:Math.max(Math.abs(F[o+4]),Math.abs(F[o+5]),Math.abs(F[o+6]))*(big?4.5:1),h=tree?15*F[o+5]:r;if(F[o]-r<B[0])B[0]=F[o]-r;if(F[o+1]-(tree?0:r)<B[1])B[1]=F[o+1]-(tree?0:r);if(F[o+2]-r<B[2])B[2]=F[o+2]-r;if(F[o]+r>B[3])B[3]=F[o]+r;if(F[o+1]+h>B[4])B[4]=F[o+1]+h;if(F[o+2]+r>B[5])B[5]=F[o+2]+r}
        Sc.I.push({mesh:I.mesh,lod:I.lod,F:F.slice(),U:U.slice(),n:I.n,bb:B,tree,car,fl,in:false});nt+=I.n*m.n/3}
      if(c.rW||c.rS||c.rD||c.rF)Sc.cells.push({bb:c.bb,W:c.rW,S:c.rS,D:c.rD,F:c.rF,l:c.l});c.I=null}
    yield ['Загрузка',0.95];
    const nw=out.nw,h=Math.max(1,Math.ceil(nw/256)),D=new Float32Array(2048*h*4);D.set(out.walls.done());Sc.walls=g.tex({w:2048,h,ifmt:gl.RGBA32F,fmt:gl.RGBA,type:gl.FLOAT,min:gl.NEAREST,mag:gl.NEAREST,data:D});if(Sc.text)g.del(Sc.text);Sc.text=textAtlas(g,T.names);g.units.uWalls=Sc.walls;g.units.uText=Sc.text;Sc.nI=nt;
    this.scene=Sc;this.sets.main.pos=null;this.cas.forEach((c)=>c.key=c.skey='');yield ['Свет',0.97];yield* this.volume(T);yield ['Готово',1]}
  drop(){const S=this.scene;if(!S)return;const gl=this.gl;for(const b of S.buf)gl.deleteBuffer(b);for(const k in S.vao)gl.deleteVertexArray(S.vao[k]);for(const k of ['walls','text','hm','vA','vB','lm'])this.g.del(S[k]);this.scene=null}
  // вечерний свет: где на земле светят фонари (r) и витрины (g)
  lampMap(T,x0,z0,sx,sz){const g=this.g,gl=this.gl,n=clamp(Math.ceil(Math.max(sx,sz)/0.9),128,1024),A=new Float32Array(n*n*2),kx=n/sx,kz=n/sz;
    const spot=(x,z,ch,R,f)=>{const i0=Math.max(0,Math.floor((x-R-x0)*kx)),i1=Math.min(n-1,Math.ceil((x+R-x0)*kx)),j0=Math.max(0,Math.floor((z-R-z0)*kz)),j1=Math.min(n-1,Math.ceil((z+R-z0)*kz));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=(i+0.5)/kx+x0-x,dz=(j+0.5)/kz+z0-z,d=dx*dx+dz*dz;if(d<R*R)A[(j*n+i)*2+ch]+=f(d)*(1-d/(R*R))}};
    for(const p of T.lamps||[])spot(p[0],p[1],0,17,(d)=>9/(d+9));
    for(const h of T.houses)if(h.fronts)for(const f of h.fronts){const e=f.e;for(let u=f.u-f.w/2+0.6;u<f.u+f.w/2;u+=1.2)spot(e.a[0]+e.d[0]*u+e.o[0]*1.0,e.a[1]+e.d[1]*u+e.o[1]*1.0,1,6,(d)=>0.42*2.2/(d+2.2))}
    const D=new Uint8Array(n*n*2);for(let i=0;i<D.length;i++)D[i]=Math.min(255,A[i]*160);return g.tex({w:n,h:n,ifmt:gl.RG8,fmt:gl.RG,type:gl.UNSIGNED_BYTE,data:D})}
  // карта высот сверху и объём видимости неба + отражённого солнца
  *volume(T){const g=this.g,gl=this.gl,S=this.scene,b=this.o.volBox||T.bounds,mg=this.o.volBox?0:70,x0=b[0]-mg,z0=b[1]-mg,sx=b[2]-b[0]+2*mg,sz=b[3]-b[1]+2*mg,YM=52;let mx=20;for(const h of T.houses)if(h.main||h.near)mx=Math.max(mx,(h.top||h.h)+2);const ym=Math.min(YM,mx+6);
    const hs=clamp(Math.ceil(Math.max(sx,sz)/(this.o.low?1.2:0.6)),256,2048);S.hm=g.tex({w:hs,h:hs,ifmt:gl.R16F});const fb=g.fbo(),dr=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,dr);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,hs,hs);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,S.hm.t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dr);
    gl.viewport(0,0,hs,hs);gl.clearColor(0,0,0,1);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    // вид сверху: x → u, z → v
    const M=new Float32Array([2/sx,0,0,0, 0,0,-2/220,0, 0,2/sz,0,0, -2*x0/sx-1,-2*z0/sz-1,1-2*10/220,1]);g.use(this.p.h);g.m('uM',M);const box=[x0,-5,z0,x0+sx,200,z0+sz],hit=(c)=>c.bb[3]>box[0]&&c.bb[0]<box[3]&&c.bb[5]>box[2]&&c.bb[2]<box[5];
    for(const k of ['W','S']){if(!S.vao[k])continue;gl.bindVertexArray(S.vao[k]);for(const c of S.cells)if(c[k]&&hit(c))gl.drawElements(gl.TRIANGLES,c[k][1],gl.UNSIGNED_INT,c[k][0]*4)}
    gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(dr);
    const cs=Math.max(this.o.vol*(this.o.low?1.5:1),Math.max(sx,sz)/440),nx=Math.ceil(sx/cs),nz=Math.ceil(sz/cs),ny=this.o.low?9:13;S.vA=g.tex({target:gl.TEXTURE_3D,w:nx,h:nz,d:ny,ifmt:gl.RGBA16F});S.vB=g.tex({target:gl.TEXTURE_3D,w:nx,h:nz,d:ny,ifmt:gl.RGBA16F});
    S.v0=[x0,0,z0];S.v1=[1/sx,1/ym,1/sz];S.lm=this.lampMap(T,x0,z0,sx,sz);Object.assign(g.units,{uHeight:S.hm,uVolA:S.vA,uVolB:S.vB,uLamp:S.lm});const f2=g.fbo(),sc=this.sky.sun.map((v)=>v*SUNK);gl.disable(gl.DEPTH_TEST);
    for(let k=0;k<ny;k++){gl.bindFramebuffer(gl.FRAMEBUFFER,f2);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,S.vA.t,0,k);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,S.vB.t,0,k);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.viewport(0,0,nx,nz);g.use(this.p.vol,{uH:S.hm});g.f('uO',x0,0,z0,0);g.f('uS',1/sx,0,1/sz,0);g.f('uL',...this.sunDir);g.f('uSunK',...sc);g.f('uCell',cs);g.f('uY',Math.pow((k+0.5)/ny,1/0.6)*ym+0.1);g.tri();yield ['Свет',0.97+0.03*k/ny]}
    gl.deleteFramebuffer(f2);S.on=true}
  size(w,h){w=Math.max(8,Math.round(w));h=Math.max(8,Math.round(h));if(this.w===w&&this.h===h)return;this.w=w;this.h=h;const g=this.g,gl=this.gl;if(this.rt)for(const k of ['c','d','ao','ao2'])g.del(this.rt[k]);const R=this.rt||(this.rt={fm:g.fbo(),fr:g.fbo(),fx:g.fbo(),rc:gl.createRenderbuffer(),rd:gl.createRenderbuffer()});
    const s=Math.min(this.o.msaa,gl.getParameter(gl.MAX_SAMPLES)),F=this.o.low?gl.R11F_G11F_B10F:gl.RGBA16F;gl.bindRenderbuffer(gl.RENDERBUFFER,R.rc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,F,w,h);gl.bindRenderbuffer(gl.RENDERBUFFER,R.rd);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.fm);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,R.rc);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,R.rd);const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(st!==gl.FRAMEBUFFER_COMPLETE)throw new Error('буфер кадра '+st);
    R.c=g.tex({w,h,ifmt:F});R.d=g.tex({w,h,ifmt:gl.DEPTH_COMPONENT24,min:gl.NEAREST,mag:gl.NEAREST});gl.bindFramebuffer(gl.FRAMEBUFFER,R.fr);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,R.c.t,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,R.d.t,0);
    const hw=Math.ceil(w/2),hh=Math.ceil(h/2);R.ao=g.tex({w:hw,h:hh,ifmt:gl.RG8});R.ao2=g.tex({w:hw,h:hh,ifmt:gl.RG8});if(R.bl)R.bl.forEach((t)=>g.del(t));R.bl=[];let a=hw,b=hh;for(let i=0;i<5&&a>8&&b>8;i++){R.bl.push(g.tex({w:a,h:b,ifmt:F}));a=Math.ceil(a/2);b=Math.ceil(b/2)}
    if(!this.white){const f=new Uint8Array([255,255,255,255]);this.white=g.tex({w:1,h:1,ifmt:gl.RGBA8,fmt:gl.RGBA,type:gl.UNSIGNED_BYTE,data:f})}}
  draw(prog,vao,list,k){const gl=this.gl;gl.bindVertexArray(vao);if(this.multi&&list.length>1){const c=new Int32Array(list.length),o=new Int32Array(list.length);list.forEach((q,i)=>{c[i]=q[k][1];o[i]=q[k][0]*4});this.multi.multiDrawElementsWEBGL(gl.TRIANGLES,c,0,gl.UNSIGNED_INT,o,0,list.length);this.stat.calls++}else for(const q of list){gl.drawElements(gl.TRIANGLES,q[k][1],gl.UNSIGNED_INT,q[k][0]*4);this.stat.calls++}for(const q of list)this.stat.tri+=q[k][1]/3}
  // пачка — все видимые копии одного образца: один буфер, один вызов
  batch(set,mesh){let q=set.b.get(mesh);if(!q){q={mesh,n:0,cap:0,F:null,U:null,v:{},bF:null,bU:null};set.b.set(mesh,q)}return q}
  room(q,k){if(q.n+k<=q.cap)return;const c=Math.max(64,q.cap*2,q.n+k),F=new Float32Array(c*8),U=new Uint32Array(c*2);if(q.F){F.set(q.F.subarray(0,q.n*8));U.set(q.U.subarray(0,q.n*2))}q.F=F;q.U=U;q.cap=c}
  putAll(set,mesh,I){const q=this.batch(set,mesh);this.room(q,I.n);q.F.set(I.F,q.n*8);q.U.set(I.U,q.n*2);q.n+=I.n}
  putOne(set,mesh,I,i){const q=this.batch(set,mesh);if(q.n===q.cap)this.room(q,1);const a=q.F,b=I.F;let o=q.n*8,k=i*8;for(let j=0;j<8;j++)a[o++]=b[k++];q.U[q.n*2]=I.U[i*2];q.U[q.n*2+1]=I.U[i*2+1];q.n++}
  clear(set){for(const q of set.b.values())q.n=0}
  flush(set){const gl=this.gl;gl.bindVertexArray(null);for(const q of set.b.values()){if(!q.n)continue;if(!q.bF){q.bF=gl.createBuffer();q.bU=gl.createBuffer()}gl.bindBuffer(gl.ARRAY_BUFFER,q.bF);gl.bufferData(gl.ARRAY_BUFFER,q.F.subarray(0,q.n*8),gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,q.bU);gl.bufferData(gl.ARRAY_BUFFER,q.U.subarray(0,q.n*2),gl.DYNAMIC_DRAW)}}
  drawB(q,leaf){const gl=this.gl,m=this.mesh[q.mesh],e=leaf?m.leaf:m;if(!e||!e.n||!q.n)return;this.g.f('PITCHX',m.px);const k=leaf?'~':'-';gl.bindVertexArray(q.v[k]||(q.v[k]=this.instVao(m,q.bF,q.bU,leaf)));gl.drawElementsInstanced(gl.TRIANGLES,e.n,gl.UNSIGNED_INT,0,q.n);this.stat.calls++;const t=e.n/3*q.n;this.stat.tri+=t;if(this.prof){const n=q.mesh+(leaf?'~':'');this.prof[n]=(this.prof[n]||0)+t}}
  // подвижное (люди, машины): заполняется заново каждый кадр
  live(mesh,x,y,z,yaw,sx,sy,sz,pitch,u0,u1){const S=this.sets.live,q=this.batch(S,mesh);if(q.n===q.cap)this.room(q,1);const a=q.F,o=q.n*8;a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=yaw;a[o+4]=sx;a[o+5]=sy;a[o+6]=sz;a[o+7]=pitch;q.U[q.n*2]=u0;q.U[q.n*2+1]=u1;q.n++;S.n++}
  liveBegin(){this.clear(this.sets.live);this.sets.live.n=0}
  liveEnd(){this.flush(this.sets.live)}
  // отбор копий для камеры: с запасом по краям, чтобы не пересобирать буферы каждый кадр
  collect(cam,pl,kq){const S=this.scene,M=this.sets.main,e=cam.eye,LD=[80*kq,330*kq,1e9],far=620*kq,bd=(b)=>Math.hypot(Math.max(b[0]-e[0],0,e[0]-b[3]),Math.max(b[1]-e[1],0,e[1]-b[4]),Math.max(b[2]-e[2],0,e[2]-b[5]));
    let need=!M.pos||M.kq!==kq;if(!need){const mv=Math.hypot(e[0]-M.pos[0],e[1]-M.pos[1],e[2]-M.pos[2]);need=mv>Math.max(1.2,cam.focus*0.04)}
    if(!need)for(const I of S.I){if(I.in||!boxIn(pl,I.bb))continue;const d=bd(I.bb);if(I.tree&&!I.fl||(I.car?d<far:d<LD[I.lod])){need=true;break}}
    if(!need&&M.dir&&M.dir[0]*cam.dir[0]+M.dir[1]*cam.dir[1]+M.dir[2]*cam.dir[2]<0.94)need=true;
    if(!need)return M;
    M.pos=e.slice();M.dir=cam.dir.slice();M.kq=kq;this.clear(M);const mg=8+cam.focus*0.07,px=pl.map((p)=>[p[0],p[1],p[2],p[3]+mg]),n1=(42*kq)**2,n2=(125*kq)**2,c1=(38*kq)**2,c2=(105*kq)**2,c3=far*far;
    for(const I of S.I){I.in=false;if(!boxIn(px,I.bb))continue;const d=bd(I.bb);if((I.fl||!I.tree)&&d>(I.car?far:LD[I.lod]*1.06))continue;I.in=true;
      if(!I.tree&&!I.car){const l=d>SWAP*kq&&this.mesh[I.mesh+'_lo'];this.putAll(M,l?I.mesh+'_lo':I.mesh,I);continue}
      const F=I.F,near=I.mesh,mid=near+(I.tree?'_1':'_lo'),lo=near+(I.tree?'_2':'_far');
      for(let i=0,o=0;i<I.n;i++,o+=8){const x=F[o],y=F[o+1]+(I.tree?5:1),z=F[o+2];let ok=true;for(let k=0;k<6;k++){const p=px[k];if(p[0]*x+p[1]*y+p[2]*z+p[3]<-8){ok=false;break}}if(!ok)continue;const dx=x-e[0],dy=y-e[1],dz=z-e[2],q=dx*dx+dy*dy+dz*dz;if(I.tree)this.putOne(M,q<n1?near:q<n2?mid:lo,I,i);else if(q<c3)this.putOne(M,q<c1?near:q<c2?mid:lo,I,i)}}
    this.flush(M);this.stat.gather=(this.stat.gather||0)+1;return M}
  // каскады теней: радиусы растут вместе с расстоянием до точки взгляда
  shadows(cam){const gl=this.gl,g=this.g,S=this.scene,L=this.sunDir,R=this.o.shadow,z=L,x=nrm3(cross3([0,1,0],z)),y=cross3(z,x),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    let upd=0;this.late=false;const d0=cam.focus,q=(v)=>Math.pow(1.3,Math.round(Math.log(v)/Math.log(1.3)));const r0=q(clamp(d0*0.66,26,440)),r1=q(clamp(d0*2.3,95,1000)),r2=q(clamp(d0*7,420,2400)),rad=[r0,r1,r2];
    for(let i=0;i<3;i++){const c=this.cas[i],r=rad[i],fwd=[0,1,2].map((k)=>cam.at[k]);const ct=i===0?fwd:fwd.map((v,k)=>v+cam.dir[k]*r*(cam.walk?0.55:0.25)*(k===1?0:1));if(i===0&&cam.walk)for(let k=0;k<3;k++)ct[k]=cam.eye[k]+cam.dir[k]*r*(k===1?0:0.75);const tx=2*r/R,snap=i===0?(cam.walk?32:72):64;const u=Math.round(dot(ct,x)/tx/snap)*tx*snap,v=Math.round(dot(ct,y)/tx/snap)*tx*snap;const key=[r.toFixed(2),u.toFixed(2),v.toFixed(2),L.join()].join('|');
      const lv=this.sets.live,dyn=i===0&&lv.n>0;if(c.key===key&&!dyn){this.setCas(i,c.m,c.tx,c.bias);continue}
      // не больше одного каскада за кадр: старый снимок теней остаётся верным, просто чуть сдвинут
      const stale=dyn?c.skey!==key:true;if(stale&&c.ready&&c.r===r&&c.sun===L.join()&&upd>0){this.late=true;if(!dyn){this.setCas(i,c.m,c.tx,c.bias);continue}}else if(stale){upd++;c.ready=true;c.r=r;c.sun=L.join()}
      const dz=900,wz=dot(ct,z);const M=new Float32Array(16);for(let k=0;k<3;k++){M[k*4]=x[k]/r;M[k*4+1]=y[k]/r;M[k*4+2]=-z[k]/dz}M[12]=-u/r;M[13]=-v/r;M[14]=wz/dz;M[15]=1;
      if(dyn&&!this.shS){this.shS=g.tex({w:R,h:R,ifmt:gl.DEPTH_COMPONENT24,min:gl.NEAREST,mag:gl.NEAREST});this.shSF=g.fbo();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shSF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shS.t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
      gl.viewport(0,0,R,R);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
      if(!dyn||c.skey!==key){gl.bindFramebuffer(gl.FRAMEBUFFER,dyn?this.shSF:this.shF[i]);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
        const pl=frustum(M),vis=S.cells.filter((k)=>k.bb&&boxIn(pl,k.bb)),T=this.sets['s'+i],near=i===0&&r<60;g.use(this.p.dS);g.m('uM',M);for(const k of ['W','S'])if(S.vao[k])this.draw(this.p.dS,S.vao[k],vis.filter((c)=>c[k]),k);
        const ls=i===0?(r<70?0:1):i===1?(r<260?1:2):2;this.clear(T);for(const I of S.I){if(FLATM.has(I.mesh)||!(I.lod>=ls||I.tree&&!I.fl&&r<1200)||!boxIn(pl,I.bb))continue;if(!I.tree&&!I.car){this.putAll(T,this.mesh[I.mesh+'_lo']?I.mesh+'_lo':I.mesh,I);continue}if(I.car&&r>420)continue;const nm=I.mesh+(I.tree?(near?'':r<230?'_1':'_2'):near?'':i===0?'_lo':'_far');for(let q=0,o=0;q<I.n;q++,o+=8){const X=I.F[o],Y=I.F[o+1]+4,Z=I.F[o+2];let ok=true;for(let k=0;k<4;k++){const p=pl[k];if(p[0]*X+p[1]*Y+p[2]*Z+p[3]<-9){ok=false;break}}if(ok)this.putOne(T,nm,I,q)}}
        this.flush(T);g.use(this.p.dI);g.m('uM',M);for(const q of T.b.values())this.drawB(q);gl.disable(gl.POLYGON_OFFSET_FILL);g.use(this.p.dL);g.m('uM',M);g.f('uD',1);for(const q of T.b.values())if(this.mesh[q.mesh].leaf)this.drawB(q,true);c.skey=dyn?key:''}
      if(dyn){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.shSF);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.shF[0]);gl.blitFramebuffer(0,0,R,R,0,0,R,R,gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,this.shF[0]);gl.enable(gl.POLYGON_OFFSET_FILL);
        g.use(this.p.dI);g.m('uM',M);for(const q of lv.b.values())if(q.n&&!this.mesh[q.mesh].man)this.drawB(q);g.use(this.p.dM);g.m('uM',M);for(const q of lv.b.values())if(q.n&&this.mesh[q.mesh].man)this.drawB(q)}
      gl.disable(gl.POLYGON_OFFSET_FILL);
      const m2=mulM(new Float32Array([.5,0,0,0,0,.5,0,0,0,0,.5,0,.5,.5,.5,1]),M);c.key=dyn?'':key;c.m=m2;c.tx=tx;c.bias=(0.05+tx*0.9)/(2*dz);this.setCas(i,m2,tx,c.bias)}}
  setCas(i,m,tx,bias){this.u.set(m,32+i*16);this.u.set([tx,bias,this.o.shadow,0],132+i*4)}
  frame(cam,t){const gl=this.gl,g=this.g,S=this.scene,u=this.u,R=this.rt;if(!S||!S.on)return;this.stat.calls=this.stat.tri=0;
    const VP=mulM(cam.P,cam.V);u.set(VP,0);u.set(invM(VP),16);u.set([...cam.eye,t],80);u.set([...this.sunDir,this.o.night||0],84);const sc=this.sky.sun.map((v)=>v*SUNK);u.set([...sc,EXPO],88);u.set([1/(this.o.fog||10500),1/850,1/5600,0],92);u.set(this.sky.sh,96);u.set([...S.v0,0],144);u.set([...S.v1,0],148);u.set([this.w,this.h,1/this.w,1/this.h],152);u.set(this.sky.haze,160);
    gl.bindBuffer(gl.UNIFORM_BUFFER,this.ub);gl.bufferSubData(gl.UNIFORM_BUFFER,0,u);this.shadows(cam);this.stat.sh=this.stat.tri;this.stat.tri=0;gl.bindBuffer(gl.UNIFORM_BUFFER,this.ub);gl.bufferSubData(gl.UNIFORM_BUFFER,0,u);
    const pl=frustum(VP),e=cam.eye,dist=(b)=>Math.hypot(Math.max(b[0]-e[0],0,e[0]-b[3]),Math.max(b[1]-e[1],0,e[1]-b[4]),Math.max(b[2]-e[2],0,e[2]-b[5]));
    const px=2*Math.tan(cam.fov/2)/this.h,kq=Math.min(1.05,(this.o.low?0.72:1)*this.lodK*(0.00087/px));// дальности мелочи — от размера пикселя
    const vis=[];for(const c of S.cells)if(boxIn(pl,c.bb)){c.d=dist(c.bb);vis.push(c)}vis.sort((a,b)=>a.d-b.d);const B=this.collect(cam,pl,kq),lv=this.sets.live;
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.fm);gl.viewport(0,0,this.w,this.h);gl.depthMask(true);gl.clearDepth(1);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
    if(S.vao.W){g.use(this.p.wall);this.draw(0,S.vao.W,vis.filter((c)=>c.W),'W')}
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);g.use(this.p.inst);for(const q of B.b.values())this.drawB(q);for(const q of lv.b.values())if(q.n&&!this.mesh[q.mesh].man)this.drawB(q);
    if(lv.n){g.use(this.p.man);for(const q of lv.b.values())if(q.n&&this.mesh[q.mesh].man)this.drawB(q)}
    g.use(this.p.leaf);g.f('uD',0);for(const q of B.b.values())if(q.n&&this.mesh[q.mesh].leaf)this.drawB(q,true);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if(S.vao.S||S.vao.F){g.use(this.p.solid);if(S.vao.S)this.draw(0,S.vao.S,vis.filter((c)=>c.S),'S');if(S.vao.F){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,40);this.draw(0,S.vao.F,vis.filter((c)=>c.F),'F');gl.disable(gl.POLYGON_OFFSET_FILL)}}
    if(S.vao.D){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-3);g.use(this.p.solid);this.draw(0,S.vao.D,vis.filter((c)=>c.D),'D');gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND)}
    gl.depthMask(false);g.use(this.p.sky);g.tri();gl.depthMask(true);
    // свод и пост-обработка
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.fm);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.fr);gl.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,gl.COLOR_BUFFER_BIT|(this.o.ssao?gl.DEPTH_BUFFER_BIT:0),gl.NEAREST);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);gl.disable(gl.DEPTH_TEST);
    const to=(tx)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,R.fx);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx.t,0);gl.viewport(0,0,tx.w,tx.h)};
    if(this.o.ssao){const P=cam.P;to(R.ao);g.use(this.p.ssao,{uD:R.d});g.f('uP',-P[14],-P[10]*1,1/P[0],1/P[5]);this.g.f('uP',P[14]*-1,-P[10],1/P[0],1/P[5]);g.tri();to(R.ao2);g.use(this.p.blur,{uT:R.ao});g.f('uR',1/R.ao.w,0);g.tri();to(R.ao);g.use(this.p.blur,{uT:R.ao2});g.f('uR',0,1/R.ao.h);g.tri()}
    let src=R.c;R.bl.forEach((b,i)=>{to(b);g.use(this.p.down,{uT:src});g.f('uR',1/src.w,1/src.h);g.f('uK',i===0?1.6/EXPO*0.75:0);g.tri();src=b});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=R.bl.length-1;i>0;i--){to(R.bl[i-1]);g.use(this.p.up,{uT:R.bl[i]});g.f('uR',1/R.bl[i].w,1/R.bl[i].h);g.f('uK',0.8);g.tri()}gl.disable(gl.BLEND);
    if(!this.xT){this.xT=g.tex({w:1,h:1,ifmt:gl.RGBA16F,min:gl.NEAREST,mag:gl.NEAREST});this.xf=0}to(this.xT);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);g.use(this.p.exp,{uT:R.c});g.f('uK',0.55,0.50,2.5,this.xf++?clamp(1-Math.exp(-(cam.dt||0.016)*2.2),0,1):1);g.tri();gl.disable(gl.BLEND);
    if(!R.l0){R.l0=g.tex({w:48,h:28,ifmt:gl.RGBA16F});R.l1=g.tex({w:48,h:28,ifmt:gl.RGBA16F})}to(R.l0);g.use(this.p.loc,{uT:R.c});g.f('uR',1/48,1/28);g.tri();for(let i=0;i<2;i++){to(R.l1);g.use(this.p.blur,{uT:R.l0});g.f('uR',(i+1)/48,0);g.tri();to(R.l0);g.use(this.p.blur,{uT:R.l1});g.f('uR',0,(i+1)/28);g.tri()}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.cv.width,this.cv.height);g.use(this.p.fin,{uL:R.l0,uX:this.xT,uT:R.c,uB:R.bl[0]||this.white,uA:this.o.ssao?R.ao:this.white});g.f('uE',EXPO*(this.o.expo||1),0.22,this.o.ssao?0.85:0,this.o.local==null?(cam.walk?0.34:0.20):this.o.local);g.tri()}
}
const SWAP=26,SUNK=6.4,EXPO=0.27,FLATM=new Set(['label','plate','rail']);
return {Renderer};})();
// ---------- life.mjs ----------
const $life=(function(){
/*
 * Жизнь на улицах. Прохожие идут по кольцевым дорожкам вокруг кварталов —
 * место каждого вычисляется из времени, поэтому вдали они ничего не стоят.
 * Машины и велосипеды едут по графу улиц: держат дистанцию, уступают на
 * перекрёстке (по одному), поворачивают по плавной дуге.
 */
const {add2,sub2,mul2,cr2,len2,nrm2,clamp,rng,rgb,mul3,hash2}=$core;
const {packC,packB}=$out;const {KERB}=$town;const {CAR_LEN,CAR_R}=$cars;const {MEN}=$people;
const CLOTH=['#2C3646','#4A4F57','#8C8577','#B7AE9C','#5B2F30','#3E4A38','#23262B','#6E7680','#7A5A40','#C9C3B6','#394D63','#5C5168','#7D3B2E','#A8A49C','#2F4A46','#96764F'].map((c)=>packC(rgb(c)));
const PAINT=['#B4B7BA','#8B9094','#2B2D31','#1A1B1D','#DEDEDA','#5E2422','#33465F','#26303F','#A39D90','#7A342C','#E2E2DE'].map((c)=>packC(rgb(c)));
class Life{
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
return {Life};})();
// ---------- view.mjs ----------
const $view=(function(){
/*
 * Вид: камера карты (двигать, вращать, наклонять, приближать) и прогулка по
 * улице, постепенная сборка города без подвисаний, подстройка качества под
 * устройство. Снаружи — тот же набор функций, что у City3D.createView.
 */
const {clamp,lerp,smooth,perspective,lookAt,mulM,xform,nrm3,sub3,rgb}=$core;
const {Renderer}=$render;const {buildTown,KERB}=$town;const {Life}=$life;const {packC,packB}=$out;
const now=()=>performance.now(),tick=()=>new Promise((r)=>setTimeout(r,0)),rad=Math.PI/180;
function isWeak(){const w=Math.min(screen.width,screen.height),c=matchMedia('(pointer:coarse)').matches;return c&&w<600||(navigator.deviceMemory||8)<4}
const CSS=`.chd{position:absolute;inset:0;overflow:hidden;background:#b9cfe0;touch-action:none;user-select:none;-webkit-user-select:none}.chd canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;outline:none}
.chd-load{position:absolute;left:50%;bottom:calc(var(--chd-b,26px) + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(320px,76%);padding:12px 16px 13px;border-radius:14px;background:rgba(18,24,30,.72);color:#fff;font:500 14px/1.3 system-ui,sans-serif;transition:opacity .5s;pointer-events:none}.chd-load i{display:block;height:4px;margin-top:9px;border-radius:2px;background:rgba(255,255,255,.22);overflow:hidden}.chd-load i:after{content:"";display:block;height:100%;width:var(--p,0%);background:#fff;transition:width .2s}
.chd-joy{position:absolute;left:calc(22px + env(safe-area-inset-left,0px));bottom:calc(var(--chd-b,26px) + env(safe-area-inset-bottom,0px));width:112px;height:112px;border-radius:50%;background:rgba(18,24,30,.28);border:1.5px solid rgba(255,255,255,.55);display:none;touch-action:none}.chd-joy b{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:rgba(255,255,255,.85);pointer-events:none}
.chd-mk{position:absolute;left:0;top:0;pointer-events:none;will-change:transform;font:600 11px/1 system-ui,sans-serif;color:#fff;text-align:center;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.4)}`;
function createView(el,opts){
  opts=Object.assign({ui:true,life:true,keys:true},opts||{});if(!document.getElementById('chd-css')){const s=document.createElement('style');s.id='chd-css';s.textContent=CSS;document.head.appendChild(s)}
  if(getComputedStyle(el).position==='static')el.style.position='relative';
  const root=document.createElement('div');root.className='chd';const cv=document.createElement('canvas');cv.tabIndex=0;root.appendChild(cv);el.appendChild(root);
  const bar=document.createElement('div');bar.className='chd-load';bar.innerHTML='<span></span><i></i>';bar.hidden=true;root.appendChild(bar);const joy=document.createElement('div');joy.className='chd-joy';joy.innerHTML='<b></b>';root.appendChild(joy);const marks=document.createElement('div');root.appendChild(marks);
  const weak=opts.low!=null?opts.low:isWeak(),dpr=Math.min(window.devicePixelRatio||1,2),ON=[];
  const V={mode:'map',x:0,z:0,d:300,b:-0.5,e:42,w:{x:0,z:0,y:KERB,yaw:0,pitch:0,vx:0,vz:0,go:null},k:0.25,T:null,life:null,fly:null,keys:{},ptr:new Map(),g:null,vel:[0,0],busy:0,token:0,paused:!!opts.paused,dirty:true,t0:now(),marks:[],sun:opts.sun||[36,-125]};
  const S={scale:weak?0.75:1,ema:0,n:0,fail:0,last:0,hold:0};
  let R=null,ready=null,dead=false;
  const say=(t,p)=>{if(!opts.ui)return;bar.hidden=false;bar.style.opacity=1;bar.firstChild.textContent=t+'…';bar.style.setProperty('--p',Math.round(p*100)+'%');if(opts.onProgress)opts.onProgress(t,p)},hush=()=>{bar.style.opacity=0;setTimeout(()=>{if(bar.style.opacity==='0')bar.hidden=true},500)};
  const make=()=>{R=new Renderer(cv,Object.assign({low:weak,shadow:weak?1536:2048,mat:weak?256:512,msaa:weak?2:4,ssao:!weak,sky:weak?[2048,512]:[4096,1024],vol:2.4},opts.gl||{}));api.R=R;R.sunDir=dirOf(V.sun)};
  const dirOf=([e,a])=>nrm3([Math.cos(e*rad)*Math.sin(a*rad),Math.sin(e*rad),-Math.cos(e*rad)*Math.cos(a*rad)]);
  // выполнять по кусочкам, не занимая поток дольше ~14 мс
  async function run(gen,from,to,tok){for(;;){const t=now();let r;do{r=gen.next();if(r.done)return r.value;}while(now()-t<14);if(r.value)say(r.value[0],lerp(from,to,r.value[1]||0));await tick();if(dead||tok!=null&&tok!==V.token)return null}}
  // ---------- камера ----------
  const size=()=>[Math.max(1,root.clientWidth),Math.max(1,root.clientHeight)];
  const mapEye=()=>{const e=V.e*rad;return [V.x+V.d*Math.cos(e)*Math.sin(V.b),V.d*Math.sin(e)+1,V.z+V.d*Math.cos(e)*Math.cos(V.b)]};
  function pose(mode){const[w,h]=size(),ar=w/h;if(mode==='map'){const eye=mapEye();return {eye,at:[V.x,1,V.z],fov:(ar<0.8?54:40)*rad}}const q=V.w,c=Math.cos(q.pitch),d=[Math.sin(q.yaw)*c,Math.sin(q.pitch),-Math.cos(q.yaw)*c],eye=[q.x,q.y+1.68+(q.bob||0),q.z];return {eye,at:[eye[0]+d[0]*12,eye[1]+d[1]*12,eye[2]+d[2]*12],fov:(ar<0.8?74:60)*rad}}
  function camera(){const[w,h]=size();let p=pose(V.mode);if(V.fly){const f=V.fly,q=clamp((now()-f.t)/f.ms,0,1),k=smooth(0,1,q),dn=V.mode==='walk',kh=dn?smooth(0,0.76,q):smooth(0.24,1,q),kv=dn?smooth(0.12,1,q):smooth(0,0.86,q),a=f.from,m=(u,v)=>u.map((x,i)=>x+(v[i]-x)*k),da=sub3(a.at,a.eye),dp=sub3(p.at,p.eye),la=Math.hypot(...da),lp=Math.hypot(...dp),dir=nrm3(m(nrm3(da),nrm3(dp))),eye=[lerp(a.eye[0],p.eye[0],kh),lerp(a.eye[1],p.eye[1],kv),lerp(a.eye[2],p.eye[2],kh)],L=lerp(la,lp,k);p={eye,at:eye.map((x,i)=>x+dir[i]*L),fov:lerp(a.fov,p.fov,k)};if(now()-f.t>=f.ms)V.fly=null;V.dirty=true}
    const d=sub3(p.at,p.eye),L=Math.hypot(...d),dir=nrm3(d),low=p.eye[1]<6,near=clamp((p.eye[1]-2)*0.05,0.12,8);return {eye:p.eye,at:p.at,dir,focus:L,fov:p.fov,P:perspective(p.fov,w/h,near,18000),V:lookAt(p.eye,p.at,[0,1,0]),walk:low,near}}
  // луч из точки экрана на землю
  function ground(px,py,c,mx){c=c||camera();const[w,h]=size(),t=Math.tan(c.fov/2),x=(px/w*2-1)*t*w/h,y=(1-py/h*2)*t,M=c.V,d=nrm3([M[0]*x+M[1]*y-M[2],M[4]*x+M[5]*y-M[6],M[8]*x+M[9]*y-M[10]]);const m=mx||Math.max(400,V.d*6);let k=d[1]<-0.002?(c.eye[1]-KERB)/-d[1]:m;if(k>m)k=m;return [c.eye[0]+d[0]*k,c.eye[2]+d[2]*k,k<m]}
  const touchMap=()=>{V.d=clamp(V.d,22,6000);V.e=clamp(V.e,7,88);if(V.T){const b=V.T.bounds,m=opts.roam||2400;V.x=clamp(V.x,b[0]-m,b[2]+m);V.z=clamp(V.z,b[1]-m,b[3]+m)}V.dirty=true};
  // ---------- прогулка ----------
  const house=(x,z)=>!V.T||!V.T.occ||V.T.occ.free([x,z],0.38),free=(x,z)=>house(x,z)&&(!V.T||!V.T.obs||V.T.obs.free(x,z,0.26)),ground_y=(x,z)=>{const T=V.T;if(!T||!T.segs||!T.segs.length)return KERB;const d=T.field.at(x,z),s=T.segs[T.field.i];return s&&d<-(s.w-s.cw)?0:KERB};
  function walkTo(x,z){V.w.go=[x,z];V.w.stuck=0}
  function stepWalk(dt){const q=V.w,K=V.keys;let f=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0),r=(K.KeyD?1:0)-(K.KeyA?1:0),turn=(K.ArrowRight||K.KeyE?1:0)-(K.ArrowLeft||K.KeyQ?1:0),v=K.ShiftLeft||K.ShiftRight?9:3.4;if(V.joy){r+=V.joy[0];f-=V.joy[1];v=6}
    q.yaw+=turn*1.7*dt;let wx=0,wz=0;const l=Math.hypot(f,r);if(l>0.01){q.go=null;const k=Math.min(1,l)/l*v;wx=(Math.sin(q.yaw)*f+Math.cos(q.yaw)*r)*k;wz=(-Math.cos(q.yaw)*f+Math.sin(q.yaw)*r)*k}
    else if(q.go){const dx=q.go[0]-q.x,dz=q.go[1]-q.z,D=Math.hypot(dx,dz);if(D<0.25||q.stuck>0.5)q.go=null;else{const k=Math.min(11,2+D*1.6)/D;wx=dx*k;wz=dz*k}}
    const s=1-Math.exp(-dt*9);q.vx+=(wx-q.vx)*s;q.vz+=(wz-q.vz)*s;const sp=Math.hypot(q.vx,q.vz);if(sp>0.02){const can=free(q.x,q.z)?free:house;let mx=q.vx*dt,mz=q.vz*dt,ok=false;for(const a of [0,.5,-.5,1,-1,1.45,-1.45]){const c=Math.cos(a),n=Math.sin(a),X=(mx*c-mz*n)*c,Z=(mx*n+mz*c)*c;if(can(q.x+X,q.z+Z)){q.x+=X;q.z+=Z;ok=true;break}}if(!ok||q.go&&sp<0.3)q.stuck=(q.stuck||0)+dt;q.step=(q.step||0)+sp*dt;V.dirty=true}else if(turn)V.dirty=true;else q.vx=q.vz=0;
    q.bob=Math.sin((q.step||0)*4.4)*0.018*Math.min(1,sp/2)*(sp<5?1:0.4);const gy=ground_y(q.x,q.z);if(Math.abs(gy-q.y)>1e-3){q.y+=(gy-q.y)*Math.min(1,dt*12);V.dirty=true}}
  function enterWalk(p){const T=V.T;if(!T)return;let x=p?p[0]:V.x,z=p?p[1]:V.z,yaw=V.b?-V.b:0,best=1e9;for(const Q of T.paths){if(!Q.main&&best<60)continue;const P=Q.P;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;if(L<1)continue;const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/L,0.02,0.98),qx=a[0]+dx*t,qz=a[1]+dz*t,D=Math.hypot(qx-x,qz-z);if(D<best&&free(qx,qz)){best=D;V.w.x=qx;V.w.z=qz;const h=Math.atan2(dx,-dz),w=Math.abs(((h-yaw)%6.2832+9.4248)%6.2832-3.1416);V.w.yaw=w>1.5708?h+Math.PI:h}}}
    // не вставать вплотную к людям и столикам: сдвинуться вдоль дорожки туда, где свободнее
    if(best<1e8){const d=[Math.sin(V.w.yaw),-Math.cos(V.w.yaw)],room=(px,pz)=>{let m=9;for(const s of T.stand)m=Math.min(m,Math.hypot(s[0]-px,s[1]-pz));return m};let bx=V.w.x,bz=V.w.z,bs=-1;for(let k=0;k<25;k++){const o=(k%2?1:-1)*Math.ceil(k/2)*0.8,px=V.w.x+d[0]*o,pz=V.w.z+d[1]*o;if(!free(px,pz)||T.field.at(px,pz)>-0.6)continue;let a=0;while(a<8&&T.occ.free([px+d[0]*a,pz+d[1]*a],a<4?0.7:0.45)&&T.obs.free(px+d[0]*a,pz+d[1]*a,a<4?0.55:0.3))a+=0.7;const s=Math.min(room(px,pz),3.2)+Math.min(a,8)*0.45-k*0.05;if(s>bs){bs=s;bx=px;bz=pz}}V.w.x=bx;V.w.z=bz}
    if(best>1e8){V.w.x=x;V.w.z=z;V.w.yaw=yaw}V.w.pitch=0.03;V.w.y=ground_y(V.w.x,V.w.z);V.w.go=null;go('walk',2300)}
  function leaveWalk(){V.x=V.w.x+Math.sin(V.w.yaw)*30;V.z=V.w.z-Math.cos(V.w.yaw)*30;V.b=-V.w.yaw;V.d=230;V.e=38;touchMap();go('map',1700)}
  function go(mode,ms){V.spin=0;const c=camera();V.fly=ms?{t:now(),ms,from:{eye:c.eye,at:c.at,fov:c.fov}}:null;V.mode=mode;V.vel=[0,0];V.joy=null;joy.style.display=mode==='walk'&&matchMedia('(pointer:coarse)').matches?'block':'none';V.dirty=true;ON.forEach((f)=>f(mode));wake()}
  // ---------- мышь и пальцы ----------
  const xy=(e)=>{const r=root.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('contextmenu',(e)=>e.preventDefault());
  cv.addEventListener('pointerdown',(e)=>{cv.focus({preventScroll:true});try{cv.setPointerCapture(e.pointerId)}catch(_){}const p=xy(e);V.spin=0;V.ptr.set(e.pointerId,{p,s:p,t:e.timeStamp});V.vel=[0,0];V.g=null;V.fly=null;V.moved=0;V.rot=e.button===2||e.button===1||e.shiftKey||e.ctrlKey;if(V.ptr.size===1&&V.mode==='map'&&!V.rot)V.grab=ground(p[0],p[1]);if(V.ptr.size===2){V.multi=true;for(const q of V.ptr.values())q.s=q.p}else V.multi=false;wake()});
  cv.addEventListener('pointermove',(e)=>{const q=V.ptr.get(e.pointerId);if(!q)return;const p=xy(e),dx=p[0]-q.p[0],dy=p[1]-q.p[1];q.p=p;V.moved+=Math.abs(dx)+Math.abs(dy);S.hold=now();
    if(V.mode==='walk'){if(V.ptr.size===1){const[,h]=size(),k=camera().fov/h*(e.pointerType==='touch'?1.5:1.15);V.w.yaw-=dx*k;V.w.pitch=clamp(V.w.pitch+dy*k,-1.2,1.2)}V.dirty=true;wake();return}
    if(V.ptr.size===1){if(V.rot){V.b-=dx*0.005;V.e+=dy*0.25;touchMap()}else if(V.grab&&!V.multi){const g=ground(p[0],p[1]),mx=V.d*0.5;const ax=clamp(V.grab[0]-g[0],-mx,mx),az=clamp(V.grab[1]-g[1],-mx,mx);V.x+=ax;V.z+=az;const t=now(),dt=Math.max(8,t-(V.tm||0));V.tm=t;const f=Math.min(1,dt/40);V.vel=[lerp(V.vel[0],ax/dt*1000,f),lerp(V.vel[1],az/dt*1000,f)];touchMap()}}
    else if(V.ptr.size===2){const[A,B]=[...V.ptr.values()],a=A.p,b=B.p,an=Math.atan2(b[1]-a[1],b[0]-a[0]),D=Math.hypot(b[0]-a[0],b[1]-a[1]),cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;if(!V.g){V.g={an,D,an0:an,D0:D,cx,cy,y0:cy,kind:null};return}const g=V.g;
      // чего хотят два пальца: идут вместе вверх-вниз — наклон, иначе — масштаб, поворот и сдвиг сразу
      if(!g.kind){const va=[A.p[0]-A.s[0],A.p[1]-A.s[1]],vb=[B.p[0]-B.s[0],B.p[1]-B.s[1]],la=Math.hypot(...va),lb=Math.hypot(...vb),mx=Math.max(la,lb),mn=Math.min(la,lb);if(mx<10||mn<5&&mx<24)return;const sx=(va[0]+vb[0])/2,sy=(va[1]+vb[1])/2;g.kind=Math.abs(sy)>Math.abs(sx)*1.2&&Math.hypot(vb[0]-va[0],vb[1]-va[1])/2<Math.hypot(sx,sy)*0.6?'tilt':'free';g.an=an;g.D=D;g.cx=cx;g.cy=cy;return}
      if(g.kind==='tilt'){V.e+=(cy-g.cy)*0.28;g.cy=cy;touchMap()}else if(g.kind==='free'){const p0=ground(g.cx,g.cy);let da=an-g.an;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;V.b+=da;V.d*=clamp(g.D/Math.max(D,1),0.7,1.4);touchMap();const p1=ground(cx,cy),mx=V.d;V.x+=clamp(p0[0]-p1[0],-mx,mx);V.z+=clamp(p0[1]-p1[1],-mx,mx);g.an=an;g.D=D;g.cx=cx;g.cy=cy;touchMap()}}
    wake()});
  let lastTap=0,lastP=[0,0];const up=(e)=>{const q=V.ptr.get(e.pointerId);V.ptr.delete(e.pointerId);if(!q)return;if(V.ptr.size===1){const p=[...V.ptr.values()][0].p;V.grab=V.mode==='map'?ground(p[0],p[1]):null;V.vel=[0,0]}V.g=null;
    if(e.type==='pointerup'&&V.moved<7&&e.timeStamp-q.t<400&&!V.ptr.size&&!V.rot){const t=e.timeStamp,dbl=t-lastTap<360&&Math.hypot(q.p[0]-lastP[0],q.p[1]-lastP[1])<30;lastTap=dbl?0:t;lastP=q.p;V.vel=[0,0];if(V.mode==='walk'){const g=ground(q.p[0],q.p[1],null,70);if(g[2])walkTo(g[0],g[1])}else if(dbl){const g=ground(q.p[0],q.p[1]);if(g[2])enterWalk(g)}else if(opts.onTap)opts.onTap(ground(q.p[0],q.p[1]).slice(0,2).map((v)=>v/V.k))}
    if(now()-(V.tm||0)>60)V.vel=[0,0];wake()};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',(e)=>{e.preventDefault();V.spin=0;S.hold=now();const dy=e.deltaY*(e.deltaMode===1?16:1);if(V.mode==='walk'){const c=Math.sign(dy);if(dy>0&&(V.wh=(V.wh||0)+dy)>500){V.wh=0;leaveWalk()}else if(c<0)V.wh=0;return}const p=xy(e),a=ground(p[0],p[1]);V.d*=Math.exp(clamp(dy,-240,240)*(e.ctrlKey?0.010:0.0016));V.d=clamp(V.d,22,6000);const b=ground(p[0],p[1]),mx=V.d*1.5;V.x+=clamp(a[0]-b[0],-mx,mx);V.z+=clamp(a[1]-b[1],-mx,mx);touchMap();wake()},{passive:false});
  const joyMove=(e)=>{const r=joy.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2),l=Math.max(1,Math.hypot(x,y));V.joy=[x/l,y/l];joy.firstChild.style.transform=`translate(${x/l*34}px,${y/l*34}px)`;wake()},joyEnd=()=>{V.joy=null;joy.firstChild.style.transform='';wake()};
  joy.addEventListener('pointerdown',(e)=>{e.preventDefault();try{joy.setPointerCapture(e.pointerId)}catch(_){}joyMove(e)});joy.addEventListener('pointermove',(e)=>{if(V.joy)joyMove(e)});joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
  const typing=(e)=>/^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||''),key=(e)=>{if(!opts.keys||!shown()||typing(e)||e.metaKey||e.altKey||e.ctrlKey||opts.keys==='focus'&&V.mode!=='walk'&&document.activeElement!==cv&&e.type==='keydown')return;const dn=e.type==='keydown',c=e.code;if(!/^(Key[WASDQERF]|Arrow\w+|Shift\w+|Equal|Minus|Escape)$/.test(c))return;if(c==='Escape'){if(dn&&V.mode==='walk')leaveWalk();return}V.keys[c]=dn;if(c.startsWith('Arrow'))e.preventDefault();wake()};
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',()=>{V.keys={}});
  function stepMap(dt){const K=V.keys,f=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0),r=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0),t=(K.KeyE?1:0)-(K.KeyQ?1:0),z=(K.Minus?1:0)-(K.Equal?1:0),l=(K.KeyR?1:0)-(K.KeyF?1:0),v=V.d*0.9*dt*(K.ShiftLeft?2.2:1);if(f||r||t||z||l){V.x+=(-Math.sin(V.b)*f+Math.cos(V.b)*r)*v;V.z+=(-Math.cos(V.b)*f-Math.sin(V.b)*r)*v;V.b+=t*1.4*dt;V.d*=Math.exp(z*1.4*dt);V.e+=l*40*dt;touchMap()}
    if(!V.ptr.size&&Math.hypot(...V.vel)>V.d*0.01){V.x+=V.vel[0]*dt;V.z+=V.vel[1]*dt;const k=Math.exp(-dt*5.5);V.vel=[V.vel[0]*k,V.vel[1]*k];touchMap()}else if(!V.ptr.size)V.vel=[0,0];
    if(V.spin){V.b+=V.spin*dt;V.dirty=true}}
  // ---------- кадры ----------
  const shown=()=>!V.paused&&!document.hidden&&root.isConnected&&root.clientWidth>0;let raf=0,prev=0;
  function wake(){if(!raf&&!dead)raf=requestAnimationFrame(loop)}
  function loop(t){raf=0;if(dead||!R||!R.scene||!shown()){return}const dt=clamp((t-prev)/1000||0.016,0.001,0.1),gap=t-prev,cont=S.run&&gap<2500;if(cont)S.fps=S.fps?S.fps*0.93+70/Math.max(4,gap):1000/Math.max(4,gap);S.run=false;V.mode==='walk'?stepWalk(dt):stepMap(dt);const active=V.dirty||V.ptr.size||V.fly||Object.values(V.keys).some(Boolean)||V.joy,live=opts.life&&V.life;
    // без движения камеры хватает 30 кадров в секунду
    if(!active&&live&&weak&&gap<30){S.run=true;raf=requestAnimationFrame(loop);return}
    prev=t;if(active||live){try{draw(dt,t)}catch(e){V.paused=true;if(opts.onError){opts.onError(e);return}throw e}if(cont&&active)tune(t,gap)}V.dirty=R.late;if(active||live||V.dirty||V.spin||Math.hypot(...V.vel)>0){S.run=true;raf=requestAnimationFrame(loop)}}
  // чёткость, мелочи и затенение подстраиваются под скорость устройства: цель — от 45 кадров в секунду
  function tune(t,ms){S.ema=S.ema?S.ema*0.85+ms*0.15:ms;const slow=S.ema>80;if(++S.n<(slow?5:24))return;S.n=0;
    if(S.ema>25){S.fail=t;if(S.scale>0.62)S.scale=Math.max(0.6,S.scale*(slow?0.72:0.87));else if(R.o.ssao)R.o.ssao=false;else if(R.lodK>0.55)R.lodK*=0.8;else if(S.scale>0.45)S.scale=0.45;else return}
    else if(S.ema<18&&t-S.fail>9000&&(S.scale<1||R.lodK<1)){if(R.lodK<1)R.lodK=Math.min(1,R.lodK*1.2);else S.scale=Math.min(1,S.scale*1.12)}else return;S.ema=0}
  function draw(dt,t){const[w,h]=size(),mx=weak?1.5e6:3.9e6;let k=dpr*S.scale;k=Math.min(k,Math.sqrt(mx/(w*h)));const W=Math.round(w*k),H=Math.round(h*k);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}R.size(W,H);const c=camera();c.dt=dt;c.still=!V.life;
    if(V.life||V.cars){R.liveBegin();if(V.life&&opts.life)V.life.draw(R,c,dt);if(V.cars)for(const m of V.cars)R.live('car_hatch',m.x,0,m.z,-m.h,1,1,1,0,m.c,packB(0,0,0,0));R.liveEnd()}
    R.frame(c,((t||now())-V.t0)/1000);marksDraw(c,w,h);if(opts.onRender)opts.onRender()}
  // ---------- метки ----------
  function marksDraw(c,w,h){if(!V.marks.length)return;const M=mulM(c.P,c.V);V.marks.forEach((m)=>{const p=xform(M,[m.x,m.y,m.z]),ok=p[3]>0.1&&Math.abs(p[0])<1.1&&Math.abs(p[1])<1.1;m.el.style.display=ok?'':'none';if(ok)m.el.style.transform=`translate(${((p[0]+1)/2*w).toFixed(1)}px,${((1-p[1])/2*h).toFixed(1)}px) translate(-50%,-100%)`})}
  // ---------- город ----------
  async function setScene(desc){const tok=++V.token;V.k=4/(desc.cell||16);V.desc=desc;try{if(!R){say('Запуск',0.01);await tick();make()}if(!ready)ready=run(R.prepare(),0.01,0.55);await ready;if(tok!==V.token||dead)return false;
      const T=await run(buildTown(desc,Object.assign({trees:1},opts.town||{})),0.55,0.86,tok);if(!T||tok!==V.token)return false;await run(R.upload(T),0.86,1,tok);if(tok!==V.token)return false;V.T=T;api.town=T;V.life=opts.life&&(T.paths.length||T.segs.length)?new Life(T,opts.life===true?{}:opts.life):null;
      labels(desc);if(V.pend){const p=V.pend;V.pend=null;api.fit(...p)}hush();prev=now();V.dirty=true;S.ema=0;S.n=-20;wake();if(opts.onReady)opts.onReady(T);return true}
    catch(e){bar.hidden=true;if(opts.onError)opts.onError(e);else throw e;return false}}
  function labels(desc){marks.textContent='';V.marks=[];const add=(t,x,y,z,css)=>{const e=document.createElement('div');e.className='chd-mk';e.style.cssText=css||'';e.textContent=t;marks.appendChild(e);const m={el:e,x,y,z};V.marks.push(m);return m};V.addMark=add;for(const a of desc.areas||[])if(a.label){let x=0,y=0;for(const p of a.poly){x+=p[0]/a.poly.length;y+=p[1]/a.poly.length}add(a.label,x*V.k,5,y*V.k,'padding:4px 8px;border-radius:8px;background:rgba(20,26,32,.72)')}for(const g of desc.gates||[])if(g.label)add(g.label,g.at[0]*V.k,11,g.at[1]*V.k,'padding:4px 8px;border-radius:8px;background:rgba(20,26,32,.72)');V.mk=[]}
  const api={dom:cv,el:root,
    setScene:(d)=>setScene(d),
    setMarkers(list){if(!V.addMark)return;while(V.mk.length<list.length)V.mk.push(V.addMark('',0,0,0,''));V.cars=[];V.mk.forEach((m,i)=>{const q=list[i];if(!q){m.y=-1e5;m.el.style.visibility='hidden';return}m.el.style.visibility='';m.x=q.x*V.k;m.z=q.y*V.k;m.y=(q.z||0)*V.k+1.2;const key=q.color+q.label+q.selected;if(m.key!==key){m.key=key;m.el.textContent=q.label==null?'':q.label;const s=q.selected?26:20;m.el.style.cssText+=`;min-width:${s}px;height:${s}px;line-height:${s}px;border-radius:${s}px;background:${q.color};box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.35)`}if(q.car)V.cars.push({x:q.car.x*V.k,z:q.car.y*V.k,h:q.car.heading||0,c:packC(rgb(q.car.color||'#8B9094'))})});V.dirty=true;wake()},
    // показать всё целиком: точки (или рамка) плюс запас на участки и высоту домов
    fit(b,o){o=o||{};if(!b)b=V.T?V.T.bounds.map((v)=>v/V.k):[0,0,0,0];if(o.bearing!=null)V.b=o.bearing;if(o.elev!=null)V.e=o.elev;const K=V.k,P=(o.pts&&o.pts.length?o.pts:[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]).map((p)=>[p[0]*K,p[1]*K]),pad=o.pad==null?20:o.pad;
      const[w,h]=size(),ar=w/h,ty=Math.tan((ar<0.8?54:40)*rad/2),tx=ty*ar,e=V.e*rad,ce=Math.cos(e),se=Math.sin(e),cb=Math.cos(V.b),sb=Math.sin(V.b);let x=(b[0]+b[2])/2*K,z=(b[1]+b[3])/2*K,d=o.dist||200;
      if(!o.dist)for(let i=0;i<24;i++){let l=9,r=-9,t=-9,q=9;for(const p of P)for(const[gx,gy]of [[-pad,-pad],[pad,-pad],[-pad,pad],[pad,pad]]){const R0=(p[0]-x)*cb-(p[1]-z)*sb+gx,F=-(p[0]-x)*sb-(p[1]-z)*cb+gy,D=Math.max(d*0.12,d+F*ce),X=R0/D/tx,Y=F*se/D/ty,Y2=(F*se+9*ce)/Math.max(d*0.12,D-9*se)/ty;l=Math.min(l,X);r=Math.max(r,X);q=Math.min(q,Y);t=Math.max(t,Y2)}
        const s=Math.max((r-l)/2,(t-q)/2)/(o.fill||0.93),mx=(l+r)/2*tx*d,my=(t+q)/2*ty*d/Math.max(0.3,se);x+=(cb*mx-sb*my)*0.9;z+=(-sb*mx-cb*my)*0.9;d=clamp(d*(1+(s-1)*0.8),20,6000)}
      V.x=x;V.z=z;V.d=o.dist||Math.min(o.max||6000,Math.max(o.min||60,d));if(o.max&&d>o.max){V.x=(b[0]+b[2])/2*K;V.z=(b[1]+b[3])/2*K}if(V.mode!=='map')go('map',0);touchMap();wake()},
    look(o){if(o.mode==='walk'){Object.assign(V.w,{x:o.x,z:o.z,yaw:o.yaw||0,pitch:o.pitch||0,go:null});V.w.y=ground_y(o.x,o.z);go('walk',o.ms||0)}else{const c=o.ms?camera():null;for(const k of ['x','z','d','b','e'])if(o[k]!=null)V[k]=o[k];touchMap();if(V.mode!=='map'||c){V.mode='map';if(c)V.fly={t:now(),ms:o.ms,from:{eye:c.eye,at:c.at,fov:c.fov}};joy.style.display='none';ON.forEach((f)=>f('map'))}}wake()},
    walk(on,p){on?enterWalk(p&&[p[0]*V.k,p[1]*V.k]):leaveWalk()},get mode(){return V.mode},get bearing(){return V.b},get stats(){return {fps:S.fps||0,scale:S.scale,tri:R?R.stat.tri:0,calls:R?R.stat.calls:0,lod:R?R.lodK:1}},streetAt(){const T=V.T;if(!T||!T.field||V.mode!=='walk')return null;const d=T.field.at(V.w.x,V.w.z),s=T.segs[T.field.i];return d<3&&s&&s.name!=null?T.names[s.name]:null},spin(v){V.spin=v;wake()},onMode(f){ON.push(f)},state:V,quality:S,
    pause(v){V.paused=!!v;if(!v){prev=now();V.dirty=true;wake()}},render(){V.dirty=true;if(R&&R.scene&&shown()&&!raf)wake()},now(t){draw(0.016,t)},
    rotate(d){V.b+=d;touchMap();wake()},zoom(f){V.d/=f;touchMap();wake()},toggleTilt(){V.e=V.e>45?28:60;touchMap();wake();return Math.round(V.e)},get elev(){return Math.round(V.e)},
    async setSun(e,a,night){V.sun=[e,a];if(!R||!R.scene)return;const tok=++V.sunTok||(V.sunTok=1);R.sunDir=dirOf(V.sun);R.o.night=night||0;await run((function*(){yield* R.resky()})(),0,1);hush();V.dirty=true;wake()},
    dispose(){dead=true;cancelAnimationFrame(raf);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);if(R){const x=R.gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}root.remove()}};
  cv.addEventListener('webglcontextlost',(e)=>{e.preventDefault();if(dead)return;dead=true;cancelAnimationFrame(raf);root.remove();if(opts.onLost)opts.onLost()});
  if(window.ResizeObserver)new ResizeObserver(()=>{V.dirty=true;wake()}).observe(root);document.addEventListener('visibilitychange',()=>{if(!document.hidden){prev=now();V.dirty=true;wake()}});
  return api}
return {createView,isWeak};})();
// ---------- context.mjs ----------
const $context=(function(){
/* Распаковка окружения (см. road-editor/tools/osm-context.mjs): дециметры → метры. */
const {area2}=$geom;
const un=(f,i0,k)=>{const P=[];let x=0,y=0;for(let i=i0;i+1<f.length;i+=2){x+=f[i];y+=f[i+1];P.push([x*k,y*k])}return P};
function decode(j){const k=j.unit||0.1;return {attribution:j.attribution,
  b:j.b.map((f)=>({f:f[0],P:un(f,1,k)})),
  s:j.s.map((s)=>({k:s[0]%20,bridge:s[0]>=20,w:s[1]*k,cw:s[2]*k,a:[s[3]*k,s[4]*k],b:[(s[3]+s[5])*k,(s[4]+s[6])*k]})),
  w:j.w.map((l)=>({o:un(l[0],0,k),h:l.slice(1).map((f)=>un(f,0,k))})),p:j.p.map((f)=>{const P=un(f,1,k);P.wood=f[0]===1;return area2(P)<0?Object.assign(P.reverse(),{wood:f[0]===1}):P}),
  t:un(j.t,0,k),r:j.r.map((f)=>un(f,0,k)),f:j.f.map((f)=>un(f,0,k))}}
return {decode};})();
// ---------- index.mjs ----------
const $index=(function(){
/* Точка входа: то, что видят страницы. Имена те же, что у City3D. */
const {createView,isWeak}=$view;const {decode}=$context;
const loadThree=(ok)=>ok();// three.js больше не нужен
return {createView,decode,isWeak,loadThree};})();
window.CityHD=$index;})();
