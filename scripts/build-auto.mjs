import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
const base=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,base),'utf8');
const css=read('src/palettes.css')+'\n'+read('src/components.css');
const inject='(function(){const s=document.createElement("style");s.dataset.csBundle="";const n=document.currentScript?.nonce;if(n)s.nonce=n;s.textContent='+JSON.stringify(css)+';document.head.append(s);})();';
const code=[inject,read('src/engine.js'),read('src/auto.js'),read('src/selector.js')].join('\n;\n');
mkdirSync(new URL('dist/',base),{recursive:true});
writeFileSync(new URL('dist/chromashift-auto.js',base),code);
console.log('Built dist/chromashift-auto.js');
