import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../src/engine.js',import.meta.url),'utf8');
function load(store,draw,extra={}){
 const events=[];
 const window={addEventListener(){}};
 const dataset={experiment:'test01',palettes:'purple-dark blue-dark',variants:'purple-dark blue-dark',weights:'40 60',...extra};
 const document={currentScript:{dataset},visibilityState:'visible',documentElement:{removeAttribute(){},setAttribute(){}},dispatchEvent(e){if(e.name==='chromashift:experiment')events.push(e.detail.type)}};
 runInNewContext(src,{window,document,CustomEvent:class{constructor(name,{detail}){Object.assign(this,{name,detail})}},crypto:{getRandomValues:()=>[draw*4294967296]},matchMedia:()=>({addEventListener(){}}),localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
 return {api:window.ChromaShift,events,document};
}
test('assign only after opt-in, reuse assignment and respect explicit preferences',()=>{
 const store=new Map();
 const {api,events,document}=load(store,.39);
 assert.equal(store.size,0);
 assert.equal(api.start(),'purple-dark');
 assert.equal(api.convert('signup'),false);
 document.visibilityState='hidden';assert.equal(api.exposure(),false);
 document.visibilityState='visible';assert.equal(api.exposure(),true);
 assert.equal(api.exposure(),false);
 assert.equal(load(store,.99).api.start(),'purple-dark');
 assert.equal(api.convert('signup'),true);
 api.reset();
 assert.equal(load(store,.1).api.start(),null);
 assert.deepEqual(events,['assignment','exposure','conversion','preference']);
});
test('validate weights, variants and allowlist',()=>{
 const {api}=load(new Map(),.4);
 assert.equal(api.start(),'blue-dark');
 assert.throws(()=>api.set('teal-dark'));
 assert.equal(load(new Map(),.2,{weights:'30 60'}).api.start(),null);
 assert.equal(load(new Map(),.2,{variants:'blue-dark blue-dark'}).api.start(),null);
 assert.equal(load(new Map(),.2,{palettes:'unknown'}).api.ids.length,0);
});
