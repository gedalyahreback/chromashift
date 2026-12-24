// Real-browser checks for dist/chromashift-auto.js. Run with: npm run test:browser
// Set BROWSER=firefox or BROWSER=webkit to use another engine.
import {after,before,test as nodeTest} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const playwright=createRequire(import.meta.url)('playwright');
const engine=process.env.BROWSER||'chromium';
// Page scripts have no timeout of their own, so a stuck one must fail its test instead of the whole run.
const test=(name,fn)=>nodeTest(name,{timeout:60000},fn);

const modes=['light','sepia','dim','dark','oled','contrast'];
const dir=new URL('./',import.meta.url),dist=new URL('../../dist/',import.meta.url);
const types={html:'text/html',css:'text/css',js:'text/javascript'};
const pages=new Map();
let server,origin,browser,lab;
before(async()=>{
 server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),name=url.pathname.split('/').pop();
  try{
   let body=pages.get(name)??await readFile(new URL(name,url.pathname.startsWith('/dist/')?dist:new URL('fixtures/',dir)),'utf8');
   const headers={'content-type':types[name.split('.').pop()]+'; charset=utf-8'},csp=url.searchParams.get('csp');
   if(csp){
    const nonce=csp==='nonce'?" 'nonce-test123'":'';
    headers['content-security-policy']="default-src 'none'; script-src 'self'"+nonce+"; style-src 'self'"+nonce+"; base-uri 'none'; require-trusted-types-for 'script'";
   }
   res.writeHead(200,headers).end(body.replace('__NONCE__',csp==='nonce'?' nonce="test123"':''));
  }catch{res.writeHead(404).end()}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 origin='http://127.0.0.1:'+server.address().port;
 browser=await playwright[engine].launch();
 // Measures screenshots. Opened first, in its own context, so it never pushes a tested page to the background.
 lab=await (await browser.newContext()).newPage();
});
after(async()=>{await browser?.close();server?.close()});

/** Open a fixture in a clean context; `script:false` gives the page as it is without ChromaShift. */
async function open(t,name,{script=true,saved,wait=true}={}){
 const context=await browser.newContext({viewport:{width:900,height:900}});
 t.after(()=>context.close());
 const page=await context.newPage();
 page.problems=[];
 page.on('pageerror',e=>page.problems.push(String(e)));
 page.on('console',m=>{if(['error','warning'].includes(m.type())&&!m.text().includes('favicon.ico'))page.problems.push(m.text())});
 if(!script)await page.route('**/dist/**',r=>r.abort());
 if(saved)await page.addInitScript(v=>localStorage.setItem('chromashift.preference.v1',v),saved);
 await page.goto(origin+'/fixtures/'+name);
 if(script&&wait)await page.waitForFunction(()=>window.ChromaShiftAuto);
 return page;
}
/** A page built from raw CSS and HTML, for one-off cases. */
const custom=(t,css,html,options)=>{
 const name='custom-'+pages.size+'.html';
 pages.set(name,'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Custom</title><style>'+css+'</style><script defer src="/dist/chromashift-auto.js"></script></head><body>'+html+'</body></html>');
 return open(t,name,options);
};
/** Switch palette and let host-page transitions finish. */
async function mode(page,id){
 await page.evaluate(async id=>{
  ChromaShift.set(id);
  // Firefox and WebKit leave transitions pending on elements they do not draw, such as our closed panel's buttons.
  const end=Date.now()+5000,busy=()=>document.getAnimations().some(a=>!a.effect.target.closest('details:not([open])'));
  do await new Promise(r=>setTimeout(r,30));while(busy()&&Date.now()<end);
  if(busy())throw Error('Transitions did not finish after switching to '+id);
 },id);
}
/** Every computed property of every page element (and its pseudo-elements), minus our own control. */
const snapshot=page=>page.evaluate(()=>[...document.querySelectorAll('html,body,body *')].filter(el=>!el.closest('[data-cs-auto-control]')).map(el=>
 [null,'::before','::after'].map(p=>{const s=getComputedStyle(el,p);return el.tagName+(el.id&&'#'+el.id)+(p||'')+' '+[...s].map(k=>k+':'+s.getPropertyValue(k)).join(';')})));
const colors=(page,sel)=>page.evaluate(sel=>[...document.querySelectorAll(sel)].flatMap(e=>[e,...e.querySelectorAll('*')]).map(e=>{
 const s=getComputedStyle(e);return [e.id||e.className||e.tagName,s.color,s.borderTopColor,s.backgroundImage,s.filter,s.opacity].join('|')}),sel);

/**
 * Contrast measured from pixels: the text color against every sampled background pixel painted
 * behind it. Text is made transparent for the screenshot, so gradients and images count too.
 */
async function contrast(page){
 const boxes=await page.evaluate(()=>{
  const out=[],walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(walk.nextNode()){
   const node=walk.currentNode,el=node.parentElement;
   if(!node.data.trim()||el.closest('script,style,select,.cs-sr-only,.headline')||!el.checkVisibility())continue;
   const range=document.createRange();range.selectNodeContents(node);
   for(const r of range.getClientRects())if(r.width>8&&r.height>6)out.push({text:node.data.trim().slice(0,40),color:getComputedStyle(el).color,kept:!!el.closest('[data-original]')&&!el.closest('.card'),x:r.x+scrollX+2,y:r.y+scrollY+2,w:r.width-6,h:r.height-4});
  }
  for(const el of document.querySelectorAll('input')){const r=el.getBoundingClientRect();out.push({text:el.value?'input':'placeholder',color:getComputedStyle(el,el.value?null:'::placeholder').color,kept:!!el.closest('[data-original]'),x:r.x+scrollX+4,y:r.y+scrollY+4,w:r.width-8,h:r.height-8})}
  return out;
 });
 // Constructed sheets are not subject to style-src, so this measurement also works on the CSP fixture.
 await page.evaluate(()=>{const s=new CSSStyleSheet();s.replaceSync('*,*::before,*::after,*::placeholder{-webkit-text-fill-color:transparent!important;-webkit-text-stroke-color:transparent!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}');document.adoptedStyleSheets=[s]});
 const png=(await page.screenshot({fullPage:true})).toString('base64');
 await page.evaluate(()=>{document.adoptedStyleSheets=[]});
 return lab.evaluate(async([png,boxes])=>{
  const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
  const one=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const lum=p=>[.2126,.7152,.0722].reduce((s,w,i)=>{const v=p[i]/255;return s+w*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0);
  return boxes.map(b=>{
   one.fillStyle=b.color;one.fillRect(0,0,1,1);const fg=lum(one.getImageData(0,0,1,1).data);let min=21;
   for(let i=0;i<=8;i++)for(let j=0;j<=4;j++){
    const p=g.getImageData(Math.min(c.width-1,b.x+b.w*i/8),Math.min(c.height-1,b.y+b.h*j/4),1,1).data,bg=lum(p);
    min=Math.min(min,(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05));
   }
   return {...b,min};
  });
 },[png,boxes]);
}
async function assertReadable(page,id){
 const low=(await contrast(page)).filter(b=>b.min<(id.endsWith('contrast')&&!b.kept?7:4.5)-.02);
 assert.deepEqual(low.map(b=>b.text+' '+b.color+' '+b.min.toFixed(2)),[],id);
}

const fixtures={
 light:{primary:[124,20,62],confidence:'high'},
 dark:{primary:[56,189,248],confidence:'high'},
 nobrand:{primary:[88,100,115],confidence:'fallback'},
 media:{primary:[15,118,110],confidence:'high'},
 status:{primary:[29,78,216],confidence:'high'},
 gradients:{primary:[15,118,110],confidence:'high'}
};
for(const [name,expected] of Object.entries(fixtures)){
 test(name+': infers the expected color and registers six modes without problems',async t=>{
  const page=await open(t,name+'.html');
  const brand=await page.evaluate(()=>({...ChromaShiftAuto.brand,ids:ChromaShift.ids.filter(i=>i.startsWith('brand-')),choice:ChromaShift.get()}));
  const got=brand.primary.slice(1).match(/../g).map(x=>parseInt(x,16));
  assert.ok(Math.hypot(...got.map((v,i)=>v-expected.primary[i]))<20,'inferred '+brand.primary);
  assert.equal(brand.confidence,expected.confidence);
  assert.deepEqual(brand.ids,modes.map(m=>'brand-'+m));
  assert.equal(brand.choice,'original');
  assert.deepEqual(page.problems,[]);
 });
 test(name+': loading the script, and returning from every mode, leaves the original styling exact',async t=>{
  const plain=await snapshot(await open(t,name+'.html',{script:false}));
  const page=await open(t,name+'.html');
  assert.deepEqual(await snapshot(page),plain,'after load');
  for(const m of modes){await mode(page,'brand-'+m);assert.notDeepEqual(await snapshot(page),plain,m+' changes the page')}
  await mode(page,'original');
  assert.deepEqual(await snapshot(page),plain,'after reset');
 });
 for(const m of modes)test(name+': rendered text is readable in '+m,async t=>{
  const page=await open(t,name+'.html');
  await mode(page,'brand-'+m);
  await assertReadable(page,'brand-'+m);
 });
}

test('the six modes paint the canvas they promise',async t=>{
 const page=await open(t,'light.html');
 for(const m of modes){
  await mode(page,'brand-'+m);
  const [got,want]=await page.evaluate(m=>{const p=document.createElement('i');p.style.color=ChromaShiftAuto.palette(m).canvas;document.head.append(p);const c=getComputedStyle(p).color;p.remove();return [getComputedStyle(document.body).backgroundColor,c]},m);
  assert.equal(got,want,m);
 }
});

test('alerts, status colors and images look the same in every mode',async t=>{
 for(const [name,sel] of [['status.html','[data-original]'],['media.html','[data-original]>:not(.card)'],['gradients.html','[data-original]']]){
  const page=await open(t,name),shots=()=>page.locator('[data-original],#img,#svg').evaluateAll(els=>els.filter(e=>!e.querySelector('.card')).map((e,i)=>e.setAttribute('data-shot',i))).then(async()=>{
   const out=[];for(const l of await page.locator('[data-shot]').all()){
     // Inset: antialiased or transparent edges blend with the recolored page around them.
     const b=await l.boundingBox(),inset=await l.evaluate(e=>e.matches('img,svg')?8:2);
     out.push((await page.screenshot({clip:{x:b.x+inset,y:b.y+inset,width:b.width-2*inset,height:b.height-2*inset}})).toString('base64'));
    }return out});
  const before=await colors(page,sel),pixels=await shots();
  assert.ok(pixels.length>=(name==='gradients.html'?2:4));
  for(const m of modes){
   await mode(page,'brand-'+m);
   assert.deepEqual(await colors(page,sel),before,name+' '+m);
   const now=await shots();
   assert.deepEqual(now.map((p,i)=>p===pixels[i]),pixels.map(()=>true),name+' pixels '+m);
  }
 }
});

test('an empty floating live region never becomes a visible box',async t=>{
 const page=await open(t,'status.html');
 await mode(page,'brand-dark');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#toasts')).backgroundColor),'rgba(0, 0, 0, 0)');
});

test('the appearance control works by keyboard alone',async t=>{
 const page=await open(t,'light.html');
 const focus=()=>page.evaluate(()=>document.activeElement.textContent.trim().slice(0,16)+'/'+document.activeElement.tagName);
 for(let i=0;i<30&&!(await focus()).endsWith('/SUMMARY');i++)await page.keyboard.press('Tab');
 assert.equal(await focus(),'Appearance/SUMMARY');
 const ring=()=>page.evaluate(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0});
 assert.ok(await ring(),'summary focus is visible');
 await page.keyboard.press('Enter');await page.keyboard.press('Tab');
 assert.match(await focus(),/SELECT$/);assert.ok(await ring(),'select focus is visible');
 assert.equal(await page.getByRole('combobox',{name:/^Appearance/}).count(),1);
 for(let i=0;i<5;i++)await page.keyboard.press('ArrowDown');
 await page.waitForFunction(()=>document.documentElement.dataset.csPalette==='brand-dark');
 assert.equal(await page.locator('[data-cs-selector] [role=status]').textContent(),'Appearance: brand dark');
 await page.keyboard.press('Tab');assert.equal(await focus(),'Cycle palette/BUTTON');assert.ok(await ring());
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>ChromaShift.get()),'brand-oled');
 await page.keyboard.press('Tab');assert.equal(await focus(),'Restore original/BUTTON');
 await page.keyboard.press('Space');
 assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-cs-palette')),false);
});

test('a saved brand mode is restored on the next visit',async t=>{
 const page=await open(t,'light.html',{saved:'brand-dark'});
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.csPalette),'brand-dark');
 await mode(page,'brand-dark');
 await assertReadable(page,'brand-dark');
});

test('modern color syntax is understood on the rendered page',async t=>{
 const css=":root{--brand-primary:oklch(0.45 0.16 150)}body{background:oklch(0.98 0.005 150);color:color(srgb 0.1 0.1 0.1)}section{background:lab(100 0 0);padding:20px}button{background:oklch(0.45 0.16 150);color:hsl(0 0% 100%);border:0;padding:12px}a{color:oklab(0.45 -0.139 0.08)}";
 const page=await custom(t,css,'<section><p>Modern <a href="#a">link</a> text</p><button>Go</button></section>');
 const {primary,confidence}=await page.evaluate(()=>ChromaShiftAuto.brand);
 const [r,g,b]=primary.slice(1).match(/../g).map(x=>parseInt(x,16));
 assert.ok(g>r+50&&g>b+30,primary);assert.equal(confidence,'high');
 for(const m of modes){
  await mode(page,'brand-'+m);
  await assertReadable(page,'brand-'+m);
  assert.equal(await page.evaluate(()=>document.querySelector('section').dataset.csAutoBackground),'surface');
 }
});

test('a brand variable holding a named color is used',async t=>{
 const page=await custom(t,':root{--primary-color:rebeccapurple}','<p>Text</p>');
 assert.equal(await page.evaluate(()=>ChromaShiftAuto.brand.primary),'#663399');
});

test('a menu hidden at load is readable once it opens',async t=>{
 const page=await open(t,'light.html');
 for(const m of modes){
  await mode(page,'brand-'+m);
  await page.evaluate(()=>document.querySelector('#menu').classList.add('open'));
  await assertReadable(page,'brand-'+m);
 }
});

const added='<div style="background:#fff;padding:8px"><p>Added card <a href="#n">link</a></p><p class="muted">note</p></div><p role="alert" data-original style="color:#b91c1c;margin:0">Added alert</p>';
test('content added after load is styled in every mode and restored exactly',async t=>{
 const add=html=>{const d=document.createElement('div');d.id='late';d.innerHTML=html;document.querySelector('main').append(d)};
 const plain=await open(t,'light.html',{script:false});
 await plain.evaluate(add,added);
 const want=await snapshot(plain);
 for(const first of ['original','brand-dark']){
  const page=await open(t,'light.html');
  await mode(page,first);
  await page.evaluate(add,added);
  const alert=()=>page.evaluate(()=>getComputedStyle(document.querySelector('#late [role=alert]')).color);
  for(const m of modes){await mode(page,'brand-'+m);await assertReadable(page,'brand-'+m);assert.equal(await alert(),'rgb(185, 28, 28)')}
  assert.equal(await page.evaluate(()=>document.querySelector('#late>div').dataset.csAutoBackground),'surface');
  await mode(page,'original');
  assert.deepEqual(await snapshot(page),want,'added while '+first);
 }
});

test('a message inserted into an existing live region keeps its original look',async t=>{
 const page=await open(t,'status.html');
 await mode(page,'brand-dark');
 await page.evaluate(()=>{document.querySelector('#live').textContent='Saved just now'});
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#live')).color),'rgb(31, 41, 55)');
 await assertReadable(page,'brand-dark');
});

test('copies and moves of styled elements are mapped from their original colors',async t=>{
 const page=await open(t,'light.html');
 await mode(page,'brand-dark');
 await page.evaluate(()=>{
  document.querySelector('main').append(document.querySelector('#card').cloneNode(true));
  document.querySelector('header').append(document.querySelector('form'));
 });
 await assertReadable(page,'brand-dark');
 await mode(page,'original');
 const plain=await open(t,'light.html',{script:false});
 await plain.evaluate(()=>{
  document.querySelector('main').append(document.querySelector('#card').cloneNode(true));
  document.querySelector('header').append(document.querySelector('form'));
 });
 assert.deepEqual(await snapshot(page),await snapshot(plain));
});

test('pages far above 1,200 elements are mapped completely',async t=>{
 const page=await custom(t,'','<div class="row" style="background:#fff"><span>Row</span></div>'.repeat(3000));
 await mode(page,'brand-dark');
 const missed=await page.evaluate(()=>{const c=getComputedStyle(document.body).color;return [...document.querySelectorAll('.row')].filter(e=>getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)'||getComputedStyle(e.firstChild).color!==c).length});
 assert.equal(missed,0);
});

test('strict CSP without a nonce: the page stays original and nothing breaks',async t=>{
 const plain=await snapshot(await open(t,'csp.html?csp=strict',{script:false}));
 const page=await open(t,'csp.html?csp=strict',{wait:false});
 await page.waitForFunction(()=>window.ChromaShift);
 assert.equal(await page.evaluate(()=>typeof window.ChromaShiftAuto),'undefined');
 assert.equal(await page.locator('[data-cs-auto-control]').count(),0);
 assert.deepEqual(await snapshot(page),plain);
 assert.ok(page.problems.some(p=>/style-src/.test(p)),'the browser reports the blocked style');
 assert.ok(page.problems.some(p=>/ChromaShift Auto could not infer a theme/.test(p)));
});

test('strict CSP with a nonce shared by script and style: everything works',async t=>{
 const page=await open(t,'csp.html?csp=nonce');
 assert.deepEqual(page.problems,[]);
 for(const m of modes)await mode(page,'brand-'+m);
 await page.evaluate(()=>{const p=document.createElement('p');p.textContent='Added later';document.querySelector('main').append(p)});
 // Checked before measuring: taking a screenshot makes WebKit inject a style of its own, which this policy blocks.
 assert.deepEqual(page.problems,[]);
 for(const m of modes){await mode(page,'brand-'+m);await assertReadable(page,'brand-'+m)}
});

const base=':root{--brand-primary:#7c143e}body{background:#fff;color:#222;font:16px sans-serif}';

test('translucent text stays readable',async t=>{
 const page=await custom(t,base+'p{color:rgba(0,0,0,.65)}','<main><p>Secondary copy</p></main>');
 for(const m of modes){await mode(page,'brand-'+m);await assertReadable(page,'brand-'+m)}
});

test('inline markup inside a link keeps the link color',async t=>{
 const page=await open(t,'light.html');
 await mode(page,'brand-dark');
 const [link,span]=await page.evaluate(()=>['#card a','#card a span'].map(q=>getComputedStyle(document.querySelector(q)).color));
 assert.equal(span,link);
});

test('an alert on a page that is dark only through color-scheme stays readable',async t=>{
 const page=await custom(t,':root{color-scheme:dark;--brand-primary:#38bdf8}','<main><p>Text</p><p role="alert" data-original style="color:#fca5a5">Alert</p></main>');
 for(const m of modes){await mode(page,'brand-'+m);await assertReadable(page,'brand-'+m)}
});

test('a colored badge added while a dark mode is active keeps its own text color',async t=>{
 const page=await custom(t,base,'<main><p>Text</p></main>');
 await mode(page,'brand-dark');
 await page.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<p><span id="badge" style="background:#15803d;color:#fff">New</span></p>'));
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#badge')).color),'rgb(255, 255, 255)');
 await assertReadable(page,'brand-dark');
});

test('a modal backdrop stays translucent',async t=>{
 const page=await custom(t,base+'.backdrop{position:fixed;inset:0;background:rgba(0,0,0,.5)}.dialog{background:#fff;margin:40px;padding:20px}','<main><p>Page</p></main>');
 await mode(page,'brand-dark');
 await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<div class="backdrop"><div class="dialog">Dialog text</div></div>'));
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.backdrop')).backgroundColor),'rgba(0, 0, 0, 0.5)');
 assert.equal(await page.evaluate(()=>document.querySelector('.dialog').dataset.csAutoBackground),'surface');
});

test('status text without a role stays readable when a preset palette is chosen instead',async t=>{
 const page=await open(t,'status.html');
 for(const id of ['neutral-dark','purple-sepia','teal-contrast']){await mode(page,id);await assertReadable(page,id)}
});

const background=(page,sel)=>page.evaluate(q=>{const s=getComputedStyle(document.querySelector(q));return {image:s.backgroundImage,color:s.backgroundColor}},sel);
const parts=image=>image.replace(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g,'C');

test('gradients keep their shape and take the palette colors',async t=>{
 const page=await open(t,'gradients.html'),before={};
 for(const q of ['body','#grid','#soft','#brand','#warm','#cta'])before[q]=(await background(page,q)).image;
 for(const m of ['light','sepia','dim','dark']){
  await mode(page,'brand-'+m);
  for(const q of ['body','#grid','#soft'])assert.equal(parts((await background(page,q)).image),parts(before[q]),q+' '+m);
  for(const q of ['body','#grid'])assert.notEqual((await background(page,q)).image,before[q],q+' '+m);
 }
 for(const q of ['#brand','#warm','#cta'])assert.equal(parts((await background(page,q)).image),parts(before[q]),q);
});

test('OLED Black and High Contrast drop glows and textures; High Contrast also flattens brand gradients',async t=>{
 const page=await open(t,'gradients.html');
 await mode(page,'brand-oled');
 for(const q of ['body','#grid','#soft'])assert.equal((await background(page,q)).image,'none',q);
 assert.equal((await background(page,'body')).color,'rgb(0, 0, 0)');
 assert.notEqual((await background(page,'#brand')).image,'none');
 await mode(page,'brand-contrast');
 for(const q of ['body','#grid','#soft','#brand','#warm','#modern','#cta','#headline'])assert.equal((await background(page,q)).image,'none',q);
});

test('gradient text is readable along its whole length',async t=>{
 const page=await open(t,'gradients.html');
 for(const id of [...modes.map(m=>'brand-'+m),'purple-dark','neutral-light']){
  await mode(page,id);
  // Paint the headline's own gradient as a box, then compare its pixels with the backdrop.
  const min=await page.evaluate(async()=>{
   const el=document.querySelector('#headline'),s=getComputedStyle(el),lum=p=>[.2126,.7152,.0722].reduce((a,w,i)=>{const v=p[i]/255;return a+w*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0);
   const g=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),px=c=>{g.fillStyle=c;g.fillRect(0,0,1,1);return g.getImageData(0,0,1,1).data};
   const bg=lum(px(getComputedStyle(document.body).backgroundColor));
   const stops=s.backgroundImage==='none'?[s.webkitTextFillColor]:s.backgroundImage.match(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g);
   return Math.min(...stops.map(c=>lum(px(c))).map(l=>(Math.max(l,bg)+.05)/(Math.min(l,bg)+.05)));
  });
  assert.ok(min>=(id.endsWith('contrast')?7:4.48),id+' '+min);
 }
});

test('gradients stay readable when a preset palette is chosen instead',async t=>{
 const page=await open(t,'gradients.html');
 for(const id of ['neutral-dark','purple-sepia','teal-contrast','indigo-oled','blue-light']){await mode(page,id);await assertReadable(page,id)}
});

test('a gradient added after load is recolored too',async t=>{
 const page=await open(t,'light.html');
 await mode(page,'brand-dark');
 await page.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<div id="late" style="background:linear-gradient(#fde68a,#fcd34d);padding:20px">Late gradient</div>'));
 await assertReadable(page,'brand-dark');
 assert.match((await background(page,'#late')).image,/^linear-gradient/);
});

test('a logo with light and dark versions follows the palette and returns to the original',async t=>{
 const svg=c=>"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'%3E%3Crect width='9' height='9' fill='"+c+"'/%3E%3C/svg%3E";
 const page=await custom(t,base,`<main><img id="logo" alt="Logo" src="${svg('red')}" data-cs-light-src="${svg('black')}" data-cs-dark-src="${svg('white')}"></main>`);
 const src=()=>page.evaluate(()=>document.querySelector('#logo').getAttribute('src'));
 for(const [id,want] of [['brand-dark','white'],['brand-oled','white'],['brand-light','black'],['neutral-contrast','black'],['original','red']]){await mode(page,id);assert.equal(await src(),svg(want),id)}
});

test('manual gradient variables are readable in all 30 preset palettes',async t=>{
 const page=await open(t,'light.html');
 const low=await page.evaluate(()=>{
  const lum=p=>[.2126,.7152,.0722].reduce((a,w,i)=>{const v=p[i]/255;return a+w*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0);
  const box=document.createElement('p');document.querySelector('main').append(box);
  const g=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),px=v=>{box.style.setProperty('border-left-color','var('+v+')');g.clearRect(0,0,1,1);g.fillStyle=getComputedStyle(box).borderLeftColor;g.fillRect(0,0,1,1);return lum(g.getImageData(0,0,1,1).data)};
  const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05),out=[];
  for(const id of ChromaShift.ids){
   ChromaShift.set(id);const goal=id.endsWith('contrast')?7:4.5,text=px('--cs-gradient-text');
   for(const v of ['--cs-gradient-from','--cs-gradient-to'])if(ratio(text,px(v))<goal-.05)out.push(id+' '+v);
   if(ratio(px('--cs-text'),px('--cs-glow'))<goal-.05)out.push(id+' glow');
   if(px('--cs-gradient-from')===px('--cs-gradient-to')&&!id.endsWith('contrast'))out.push(id+' flat');
  }
  return out;
 });
 assert.deepEqual(low,[]);
});
