// Builds dist/extension: the files in extension/ plus the shared color engine.
import {cpSync,mkdirSync,rmSync,copyFileSync} from 'node:fs';
const at=p=>new URL('../'+p,import.meta.url);
rmSync(at('dist/extension/'),{recursive:true,force:true});mkdirSync(at('dist/'),{recursive:true});
cpSync(at('extension/'),at('dist/extension/'),{recursive:true,filter:f=>!f.includes('.DS_Store')});
copyFileSync(at('src/auto.js'),at('dist/extension/engine.js'));
console.log('Built dist/extension');
