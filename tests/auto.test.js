const {test}=require('node:test');
const assert=require('node:assert/strict');
const {infer,parse,palette,ratio,modes,gradientKind,fitGradient,recolor}=require('../src/auto.js');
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

test('parser understands every color form browsers report, and only opaque ones',()=>{
 const near=(input,expected)=>{const got=parse(input);assert.ok(got&&got.every((v,i)=>Math.abs(v-expected[i])<=1.5),input+' -> '+got)};
 for(const [input,expected] of [
  ['rgb(124 20 62)',[124,20,62]],['rgb(124 20 62 / 1)',[124,20,62]],['rgb(124 20 62 / 100%)',[124,20,62]],['rgb(50%, 0%, 100%)',[127.5,0,255]],
  ['#7c143eff',[124,20,62]],['#f00f',[255,0,0]],
  ['hsl(336, 72%, 28%)',[123,20,61]],['hsl(336 72% 28%)',[123,20,61]],['hsl(336deg 72% 28% / 1)',[123,20,61]],['hsla(120, 100%, 25%, 1)',[0,128,0]],['hsl(0.5turn 100% 50%)',[0,255,255]],['hsl(-120 100% 50%)',[0,0,255]],
  ['oklch(0.627955 0.257683 29.2339)',[255,0,0]],['oklch(62.7955% 0.257683 29.2339deg)',[255,0,0]],['oklab(0.519752 -0.140302 0.107676)',[0,128,0]],['oklch(1 0 none)',[255,255,255]],
  ['lab(54.29 80.81 69.89)',[255,0,0]],['lch(54.29 106.84 40.85)',[255,0,0]],
  ['color(srgb 1 0.5 0)',[255,127.5,0]],['color(srgb-linear 1 0.2140 0)',[255,127.5,0]],['color(display-p3 0.5 0.5 0.5)',[127.5,127.5,127.5]],['color(display-p3 0.9175 0.2003 0.1386)',[255,0,0]]
 ])near(input,expected);
 for(const input of ['transparent','#7c143e80','rgb(1 2 3 / 50%)','hsl(1 2% 3% / 0.5)','oklch(0.5 0.1 20 / 0)','color(rec2020 1 0 0)','222 47% 11%','var(--x)','rgb(1 2)','',null])assert.equal(parse(input),null,String(input));
});

test('brand gradients end up readable at every point, whatever the colors',()=>{
 const seeds=['#ff0000','#00ff00','#0000ff','#ffff00','#ffffff','#000000','#7f7f7f','#f97316'].map(parse);
 for(const a of seeds)for(const b of seeds)for(const mode of modes){
  const {text,stops}=fitGradient([[...a,1],[...b,1]],mode);
  for(let i=0;i<=40;i++){const at=stops[0].map((v,k)=>v+(stops[1][k]-v)*i/40);assert.ok(ratio(at,text)>=4.45,[a,b,mode,i].join(' '))}
 }
});
test('gradient kinds are told apart, and anything mixed with an image is left alone',()=>{
 const white=[255,255,255],kind=(image,below=white,clip)=>gradientKind(image,below,clip)?.kind;
 assert.equal(kind('linear-gradient(90deg, rgba(87, 137, 181, 0.1) 1px, rgba(0, 0, 0, 0) 1px), linear-gradient(rgba(87, 137, 181, 0.1) 1px, rgba(0, 0, 0, 0) 1px)'),'texture');
 assert.equal(kind('radial-gradient(at 20% 0%, rgb(20, 43, 68) 0px, rgba(0, 0, 0, 0) 720px)',[7,20,33]),'glow');
 assert.equal(kind('linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))'),'brand');
 assert.equal(kind('linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))',white,true),'text');
 for(const image of ['none','url("a.png")','linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.6)), url("a.png")','linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.8))','linear-gradient(color(rec2020 1 0 0), rgb(0, 0, 255))'])assert.equal(kind(image),undefined,image);
});
test('recoloring keeps angles, positions and transparency',()=>{
 const to=c=>[1,2,3,c[3]];
 assert.equal(recolor('linear-gradient(90deg, rgb(9, 9, 9) 10%, rgba(0, 0, 0, 0) 40px)',to),'linear-gradient(90deg, rgb(1, 2, 3) 10%, rgba(0, 0, 0, 0) 40px)');
 assert.equal(recolor('linear-gradient(to right in oklab, oklch(0.5 0.1 20) 0%, rgb(9, 9, 9) 100%)',to),'linear-gradient(to right, rgb(1, 2, 3) 0%, rgb(1, 2, 3) 100%)');
 assert.equal(recolor('linear-gradient(in oklch longer hue, rgb(9, 9, 9), rgb(8, 8, 8))',to),'linear-gradient( rgb(1, 2, 3), rgb(1, 2, 3))');
});
