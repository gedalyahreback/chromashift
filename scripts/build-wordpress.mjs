import {mkdirSync,copyFileSync} from 'node:fs';
const base=new URL('../integrations/wordpress/chromashift/assets/',import.meta.url);mkdirSync(base,{recursive:true});
for(const f of ['palettes.css','components.css','engine.js','selector.js'])copyFileSync(new URL('../src/'+f,import.meta.url),new URL(f,base));
copyFileSync(new URL('../integrations/wordpress/astra.css',import.meta.url),new URL('astra.css',base));
console.log('WordPress assets prepared. Zip integrations/wordpress/chromashift/ for staging.');
