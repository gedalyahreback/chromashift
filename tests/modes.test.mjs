import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../src/engine.js',import.meta.url),'utf8');
function load(modes,priority){
 const window={addEventListener(){}};
 const document={documentElement:{removeAttribute(){},setAttribute(){}},currentScript:{dataset:{modes,priority}},dispatchEvent(){}};
 runInNewContext(src,{window,document,CustomEvent:class{},matchMedia:()=>({addEventListener(){}}),localStorage:{getItem:()=> 'blue-dark'}});
 return window.ChromaShift;
}
test('Sepia only limits saved preferences, manual choices and cycling',()=>{
 const api=load('sepia');
 assert.equal(api.get(),'original');
 assert.equal(api.ids.length,5);
 assert.throws(()=>api.set('system'));
 assert.throws(()=>api.set('blue-dark'));
 for(let i=0;i<7;i++){api.cycle();assert.match(api.get(),/-sepia$/)}
});
test('Light and Dark support system preferences',()=>{
 const api=load('light dark');
 assert.equal(api.ids.length,10);
 api.set('system');
 assert.equal(api.get(),'system');
 assert.equal(load().ids.length,30);
});
test('OLED and High Contrast work as the only enabled modes',()=>{
 const api=load('oled contrast');
 assert.equal(api.ids.length,10);
 for(const id of api.ids){api.cycle();assert.equal(api.get(),id)}
});
test('custom priorities preserve the active mode and skip unselected families',()=>{
 const api=load('contrast sepia','blue purple teal');
 api.set('teal-contrast');
 for(const f of ['blue','purple','teal']){
  api.cycle();assert.equal(api.get(),f+'-contrast');
 }
});
