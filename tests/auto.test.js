const {test}=require('node:test');
const assert=require('node:assert/strict');
const {infer,parse,palette,ratio,modes}=require('../src/auto.js');
test('brand inference favors weighted recurring UI colors over neutrals and incidental decoration',()=>{
 const result=infer([{color:[255,255,255],weight:100},{color:[122,20,62],weight:12},{color:[126,24,60],weight:6},{color:[70,190,150],weight:1}]);
 assert.equal(result.primary,'#7b153d');assert.equal(result.confidence,'high');
});
test('empty or grayscale site has safe fallback',()=>{
 assert.equal(infer([{color:[22,22,22],weight:99}]).confidence,'fallback');
 assert.equal(parse('rgba(10, 20, 30, 0.5)'),null);
});
test('generated palettes meet contrast across all three surfaces and action labels',()=>{
 for(const seed of ['#ff0000','#00ff00','#0000ff','#ffff00','#7c143e','#011c2a','#ffffff','#000000','#586473']){
  for(const mode of modes){
   const p=palette(seed,mode),goal=mode==='contrast'?7:4.5;
   for(const bg of ['canvas','surface','hero'])for(const fg of ['text','muted','accent'])
    assert.ok(ratio(parse(p[bg]),parse(p[fg]))>=goal,seed+' '+mode+' '+bg+' '+fg);
   assert.ok(ratio(parse(p.action),parse(p['action-text']))>=goal,seed+' '+mode+' action');
   if(mode==='oled')assert.equal(p.canvas,'#000000');
  }
 }
});

test('engine registers inferred modes without changing existing initial appearance or restrictions',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const source=fs.readFileSync(require.resolve('../src/engine.js'),'utf8');
 function make(saved,dataset={}){
  const attrs=new Map(),storage=new Map(saved?[['chromashift.preference.v1',saved]]:[]);
  const context={document:{documentElement:{setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)},currentScript:{dataset},dispatchEvent(){}},window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},matchMedia:()=>({matches:false,addEventListener(){}}),CustomEvent:class{}};
  vm.runInNewContext(source,context);return {api:context.window.ChromaShift,attrs};
 }
 const {api,attrs}=make(null);
 assert.equal(api.ids.length,30);
 api.registerBrand(['brand-dark','invalid']);
 assert.equal(api.ids.length,31);assert.equal(api.get(),'original');
 api.set('brand-dark');assert.equal(attrs.get('data-cs-palette'),'brand-dark');
 api.reset();assert.equal(attrs.has('data-cs-palette'),false);
 const later=make('brand-dark');later.api.registerBrand(['brand-dark']);
 assert.equal(later.api.get(),'brand-dark');
 const restricted=make(null,{palettes:'blue-dark'});restricted.api.registerBrand(['brand-dark']);
 assert.equal(restricted.api.ids.includes('brand-dark'),false);
});
