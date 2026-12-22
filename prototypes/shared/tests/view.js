/*
 * Управление видом CityHD настоящими мышью, колесом, клавишами и пальцами.
 *   node prototypes/shared/tests/view.js        (нужен Playwright с Chromium)
 * Сцена — маленький перекрёсток с домами. Рисование программное, поэтому
 * проверяется, что действие сработало, а не скорость. Код выхода 1, если нет.
 */
const path=require('path'),{chromium}=require('playwright');
const page=async(b,touch)=>{const ctx=await b.newContext(touch?{viewport:{width:360,height:560},hasTouch:true,isMobile:true}:{viewport:{width:640,height:400}}),p=await ctx.newPage();p.setDefaultTimeout(55000);p.on('pageerror',(e)=>{console.log('ошибка на странице:',e.message.slice(0,500));process.exitCode=1});
  await p.setContent('<meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%}#v{position:absolute;inset:0}</style><div id=v></div>');await p.addScriptTag({path:path.resolve(__dirname,'../city-hd.js')});
  await p.evaluate(async()=>{const seg=(x0,y0,x1,y1)=>({a:[x0,y0],b:[x1,y1]}),B=[];for(let i=0;i<14;i++)for(const g of [-1,1]){const x=-760+i*112+(i>6?60:0),y=g>0?16:-64;B.push({outline:[[x,y],[x+80,y],[x+80,y+48],[x,y+48]],floors:1+(i*3+(g>0?2:0))%6,style:i%8,type:['res','com','work'][i%3]})}
    window.V=CityHD.createView(document.getElementById('v'),{low:true,sun:[31,-128],gl:{mat:128,sky:[512,128],shadow:1024,vol:4}});await V.setScene({cell:16,roadHalfWidth:16,segments:[seg(-900,0,0,0),seg(0,0,900,0),seg(0,-600,0,0),seg(0,0,0,600)],buildings:B});V.look({mode:'map',x:0,z:0,d:220,b:0.75,e:30})});return [p,ctx]};
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log((c?'да   ':'НЕТ  ')+n,x||'')},gap=(u,v)=>Math.hypot(u.x-v.x,u.z-v.z),step=(u,v)=>Math.hypot(u.w[0]-v.w[0],u.w[1]-v.w[1]),r2=(v)=>+v.toFixed(2);
const tools=(p)=>({st:()=>p.evaluate(()=>{const s=V.state;return {mode:V.mode,x:s.x,z:s.z,d:s.d,b:s.b,e:s.e,w:[s.w.x,s.w.z,s.w.yaw,s.w.pitch],joy:!!s.joy}}),frame:()=>p.evaluate(()=>new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r)))),wait:(ms)=>p.waitForTimeout(ms)});
async function mouse(b){const [p]=await page(b,false),{st,frame,wait}=tools(p),M=p.mouse,K=p.keyboard;let a=await st(),c;
  await M.move(300,250);await M.down();for(let i=1;i<=6;i++)await M.move(300+i*15,250+i*8);await M.up();c=await st();ok('мышь: тянуть — сдвиг',gap(a,c)>5&&c.b===a.b);a=c;
  await M.wheel(0,-300);await frame();c=await st();ok('колесо — ближе',c.d<a.d,r2(a.d)+' → '+r2(c.d));a=c;
  await M.move(300,200);await M.down({button:'right'});for(let i=1;i<=5;i++)await M.move(300+i*20,200+i*6);await M.up({button:'right'});c=await st();ok('правая кнопка — поворот и наклон',Math.abs(c.b-a.b)>.2&&Math.abs(c.e-a.e)>2);a=c;
  await K.down('KeyW');await wait(1200);await K.up('KeyW');await frame();c=await st();ok('W — вперёд по карте',gap(a,c)>.5);
  await M.dblclick(320,240);await frame();ok('двойной щелчок — на улицу',(await st()).mode==='walk');await wait(3200);a=await st();
  await K.down('KeyW');await wait(2500);await K.up('KeyW');c=await st();ok('W — идти',step(a,c)>.3,r2(step(a,c))+' м');a=c;
  await M.move(300,200);await M.down();for(let i=1;i<=5;i++)await M.move(300+i*16,200+i*5);await M.up();c=await st();ok('тянуть — осмотреться',c.w[2]!==a.w[2]&&c.w[3]!==a.w[3]);await wait(700);a=await st();
  await M.click(320,300);await wait(2500);c=await st();ok('щелчок по земле — подойти',step(a,c)>.3,r2(step(a,c))+' м');await K.press('Escape');await frame();ok('Esc — наверх',(await st()).mode==='map')}
async function touch(b){const [p,ctx]=await page(b,true),{st,frame,wait}=tools(p),cdp=await ctx.newCDPSession(p),T=(type,q,t)=>cdp.send('Input.dispatchTouchEvent',Object.assign({type,touchPoints:q.map((v,i)=>({x:v[0],y:v[1],id:i}))},t?{timestamp:t}:{})),tap=async(q)=>{let t=Date.now()/1000;for(const v of q){await T('touchStart',[v],t);await T('touchEnd',[],t+=.06);t+=.12}},go=async(f,to)=>{await T('touchStart',f);for(let i=1;i<=8;i++)await T('touchMove',f.map((q,k)=>[q[0]+(to[k][0]-q[0])*i/8,q[1]+(to[k][1]-q[1])*i/8]));await T('touchEnd',[]);await frame()};let a=await st(),c;
  await go([[180,300]],[[240,360]]);c=await st();ok('палец — сдвиг',gap(a,c)>5&&c.b===a.b);a=c;
  await go([[150,300],[210,300]],[[80,300],[280,300]]);c=await st();ok('щипок — ближе',c.d<a.d*.8,r2(a.d)+' → '+r2(c.d));a=c;
  await go([[80,300],[280,300]],[[110,230],[250,370]]);c=await st();ok('два пальца по кругу — поворот',Math.abs(c.b-a.b)>.3);a=c;
  await go([[130,280],[230,280]],[[130,360],[230,360]]);c=await st();ok('два пальца вниз — наклон',Math.abs(c.e-a.e)>5&&Math.abs(c.b-a.b)<.05,r2(a.e)+' → '+r2(c.e));
  await wait(500);await tap([[180,330],[181,331]]);await frame();ok('двойное касание — на улицу',(await st()).mode==='walk');await wait(3200);a=await st();
  const j=await p.evaluate(()=>{const e=document.querySelector('.chd-joy'),r=e.getBoundingClientRect();return getComputedStyle(e).display==='none'?null:[r.x+r.width/2,r.y+r.height/2]});ok('круг для ходьбы виден',j);
  await T('touchStart',[j]);await T('touchMove',[[j[0],j[1]-35]]);await wait(2500);await T('touchEnd',[]);c=await st();ok('круг — идти',step(a,c)>.3&&!c.joy,r2(step(a,c))+' м');a=c;
  await go([[250,250]],[[300,270]]);c=await st();ok('палец — осмотреться',c.w[2]!==a.w[2]);await wait(600);a=c;await tap([[180,380]]);await wait(2500);c=await st();ok('касание земли — подойти',step(a,c)>.2,r2(step(a,c))+' м')}
// мышь и пальцы — в двух браузерах одновременно
(async()=>{const go=async(f)=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});try{await f(b)}finally{await b.close()}};
  await Promise.all([go(mouse),go(touch)]);console.log(bad?'не сработало: '+bad:'всё работает');if(bad)process.exitCode=1})();
