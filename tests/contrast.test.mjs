import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';import {test} from 'node:test';
const palettes=JSON.parse(readFileSync(new URL('../src/palettes.json',import.meta.url),'utf8'));
const pairs=[["text","canvas"],["text","surface"],["text","hero"],["muted","canvas"],["muted","surface"],["muted","hero"],["action-text","action"],["accent","canvas"],["accent","surface"],["accent","hero"]];
function lum(h){const c=h.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
test('30 palettes and 300 text-contrast pairs',()=>{assert.equal(Object.keys(palettes).length,30);for(const [id,p] of Object.entries(palettes))for(const [a,b] of pairs)assert.ok(ratio(p.tokens[a],p.tokens[b])>=(id.endsWith('-contrast')?7:4.5),id+' '+a+'/'+b)});
test('CSS matches JSON',()=>{const css=readFileSync(new URL('../src/palettes.css',import.meta.url),'utf8');for(const [id,p] of Object.entries(palettes)){const block=css.split(':root[data-cs-palette="'+id+'"] {')[1]?.split('}')[0];assert.ok(block,id);for(const [k,v] of Object.entries(p.tokens))assert.ok(block.includes('--cs-'+k+': '+v+';'),id+' '+k)}});
