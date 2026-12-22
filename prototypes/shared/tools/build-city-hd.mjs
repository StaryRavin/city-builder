/*
 * Сборка движка city-hd в один обычный скрипт (без зависимостей).
 *   node build-city-hd.mjs            → ../city-hd.js, глобальное имя CityHD
 * Каждый модуль становится функцией; порядок — по импортам. Имена экспорта
 * берутся из самих модулей, поэтому список нигде не нужно вести руками.
 */
import fs from 'fs';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)),src=path.join(here,'../city-hd'),dst=path.join(here,'../city-hd.js');
const IMP=/import \{([^}]*)\} from '\.\/([\w-]+)\.mjs';?/g,REX=/export \{([^}]*)\} from '\.\/([\w-]+)\.mjs';?/g;
const done=new Map(),order=[],id=(n)=>'$'+n.replace(/-/g,'_');
async function visit(name,stack){if(done.has(name))return;if(stack.includes(name))throw new Error('круговой импорт: '+[...stack,name].join(' → '));
  let s=fs.readFileSync(path.join(src,name+'.mjs'),'utf8');const deps=[...s.matchAll(IMP),...s.matchAll(REX)].map((m)=>m[2]);for(const d of deps)await visit(d,[...stack,name]);if(done.has(name))return;
  const names=Object.keys(await import(pathToFileURL(path.join(src,name+'.mjs')))),pick=(l)=>l.replace(/\bas\b/g,':');
  s=s.replace(IMP,(_,l,m)=>`const {${pick(l)}}=${id(m)};`).replace(REX,(_,l,m)=>`const {${pick(l)}}=${id(m)};`).replace(/^export (?=(const|let|class|function|async)\b)/gm,'');
  if(/^\s*(import|export)\b/m.test(s))throw new Error('не разобран импорт или экспорт в '+name);done.set(name,1);order.push(`// ---------- ${name}.mjs ----------\nconst ${id(name)}=(function(){\n${s.trim()}\nreturn {${names.join(',')}};})();`)}
await visit('index',[]);
const out=`/* Собрано из prototypes/shared/city-hd/*.mjs — не править руками: node prototypes/shared/tools/build-city-hd.mjs */\n(function(){'use strict';\n${order.join('\n')}\nwindow.CityHD=$index;})();\n`;
if(/<\/script/i.test(out))throw new Error('в тексте есть закрывающий тег script');
fs.writeFileSync(dst,out);console.log('city-hd.js',(out.length/1024).toFixed(0)+' КБ,','модулей',order.length);
