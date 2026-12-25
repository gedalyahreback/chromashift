// The built extension in real Chromium. Run with: npm run test:extension
import {after,before,test as nodeTest} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const test=(name,fn)=>nodeTest(name,{timeout:60000},fn),dir=fileURLToPath(new URL('../../dist/extension',import.meta.url)),profile=mkdtempSync(join(tmpdir(),'cs-'));
const doc=(css,body,head='')=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>T</title><style>${css}</style>${head}</head><body>${body}</body></html>`;
const base='body{margin:0;font:16px sans-serif;background:#fff;color:#222}header{background:#0b5fff;color:#fff;padding:12px}.card{background:#f6f8fa;border:1px solid #d0d7de;padding:12px}.btn{background:#0b5fff;color:#fff;border:0;padding:8px}a{color:#0b5fff}.note{color:#777}';
const shop='<header><b>Shop</b></header><main><div class="card" id="card"><h2>Title</h2><p class="note" id="note">Small print</p><a href="#" id="link">A link</a> <button class="btn" id="btn">Buy</button> <button id="iconbtn"><svg id="svg" width="20" height="20"><path id="path" fill="#24292f" d="M0 0h20v20z"/></svg></button><input id="input" value="typed" style="background:#fff;color:#222;border:1px solid #ccc"></div></main>';
const pages={
 '/shop':doc(base,shop),
 '/night':doc('body{background:#0d1117;color:#e6edf3}a{color:#58a6ff}','<p id="p">Night site</p><a href="#">x</a>'),
 '/late-night':doc('body{background:#fff}body.on{background:#101418;color:#eee}','<div id="app"></div>','<script>addEventListener("load",()=>setTimeout(()=>{document.body.className="on";app.innerHTML="<p>Ready</p>"},400))</script>'),
 '/spa':doc(base,'<div id="root"></div>',`<script>setTimeout(()=>{root.innerHTML=${JSON.stringify(shop)}},500)</script>`),
 '/shadow':doc(base,'<x-box></x-box>','<script>customElements.define("x-box",class extends HTMLElement{connectedCallback(){const r=this.attachShadow({mode:"open"});r.innerHTML="<style>div{background:#fff;color:#111;padding:9px}</style><div id=in>Inside</div>"}})</script>'),
 '/own':doc(base,shop+'<details data-cs-auto-control></details>'),
 '/frame':doc(base,'<p>Outer</p><iframe src="/inner" width="300" height="100"></iframe>'),
 '/inner':doc(base,'<p id="inner">Framed</p>'),
 '/slow':null,
 '/toggle':doc(base+'.hot{background:#fff3cd;color:#222}.box{background:#fff;padding:9px}.box.sel{background:#e9ecef}',"<div class='box' id='box'><span id='t'>Row</span></div>"),
 '/big':doc(base,'<main>'+Array.from({length:4000},(_,i)=>`<div class="card"><p class="note">Row ${i}</p></div>`).join('')+'</main>')
};
let server,origin,ctx,sw,id;
before(async()=>{
 server=createServer(async(q,r)=>{const u=new URL(q.url,'http://x');const h={'content-type':'text/html; charset=utf-8'};
  if(u.searchParams.has('csp'))h['content-security-policy']="default-src 'none'; style-src 'sha256-none' 'unsafe-inline'; script-src 'none'; require-trusted-types-for 'script'".replace(" 'unsafe-inline'",u.searchParams.get('csp')==='hard'?'':" 'unsafe-inline'");
  if(u.pathname==='/slow'){r.writeHead(200,h);r.write(doc(base,shop).replace('</main></body></html>',''));setTimeout(()=>r.end('</main></body></html>'),1500);return}
  r.writeHead(pages[u.pathname]?200:404,h).end(pages[u.pathname]||'')});
 await new Promise(d=>server.listen(0,'127.0.0.1',d));origin='http://127.0.0.1:'+server.address().port;
 ctx=await chromium.launchPersistentContext(profile,{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chromium'}),headless:true,colorScheme:'light',viewport:{width:900,height:700},args:['--headless=new',...(process.env.CI||process.getuid?.()===0?['--no-sandbox']:[]),`--disable-extensions-except=${dir}`,`--load-extension=${dir}`]});
 sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');id=sw.url().split('/')[2];
});
after(async()=>{await ctx?.close();server?.close();rmSync(profile,{recursive:true,force:true})});
const settings=s=>sw.evaluate(async s=>{await chrome.storage.local.clear();await chrome.storage.local.set({settings:s})},s);
const HOST='127.0.0.1',only=m=>settings({sites:{[HOST]:m}});
async function open(t,path,wait){const p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));t.after(()=>p.close());await p.goto(origin+path);if(wait!==undefined)await mode(p,wait);return p}
const mode=(p,m)=>p.waitForFunction(m=>document.documentElement.getAttribute('data-cs-palette')===(m?'brand-'+m:null),m);
/* Text against the first solid background behind it, shadow roots included. */
const worst=p=>p.evaluate(()=>{
 const num=s=>s.match(/[\d.]+/g).map(Number),lum=c=>c.slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const up=e=>e.parentElement||e.getRootNode().host;let low={r:99};
 const visit=r=>{for(const e of r.querySelectorAll('*')){if(e.shadowRoot)visit(e.shadowRoot);
  if(![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())||/^(STYLE|SCRIPT|TITLE)$/.test(e.tagName)||!e.getClientRects().length)continue;
  let b=e,bg;for(;b;b=up(b)){const c=num(getComputedStyle(b).backgroundColor);if(c.length<4||c[3]===1){bg=c;break}}bg||=[255,255,255];
  const a=lum(num(getComputedStyle(e).color)),z=lum(bg),v=(Math.max(a,z)+.05)/(Math.min(a,z)+.05);if(v<low.r)low={r:v,el:e.id||e.tagName,color:getComputedStyle(e).color,bg:bg.join()}}};
 visit(document);return low});
const css=(p,sel,k)=>p.evaluate(([s,k])=>getComputedStyle(document.querySelector(s))[k],[sel,k]);
const isDark=c=>c.match(/\d+/g).slice(0,3).every(v=>v<90);

test('a site stays untouched until a mode is chosen',async t=>{await settings({});const p=await open(t,'/shop');await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>document.querySelectorAll('*').length&&[...document.querySelectorAll('*')].some(e=>[...e.attributes].some(a=>a.name.startsWith('data-cs')))),false);assert.equal(await css(p,'body','backgroundColor'),'rgb(255, 255, 255)')});
for(const m of ['light','sepia','dim','dark','oled','contrast'])test(m+': text, links, buttons and icons are readable',async t=>{await only(m);const p=await open(t,'/shop',m),low=await worst(p);
 assert.ok(low.r>=(m==='contrast'?6.9:4.4),JSON.stringify(low));if(['dim','dark','oled'].includes(m)){assert.ok(isDark(await css(p,'#card','backgroundColor')));assert.ok(!isDark(await css(p,'#path','fill')));assert.notEqual(await css(p,'#card','borderTopColor'),'rgb(208, 215, 222)')}assert.deepEqual(p.errors,[])});
test('switching back to Original restores every color',async t=>{
 const snap=p=>p.evaluate(()=>[...document.querySelectorAll('html,body,body *')].map(e=>{const s=getComputedStyle(e);return [s.color,s.backgroundColor,s.borderTopColor,s.fill,s.stroke,s.colorScheme].join()}));
 await settings({});const p=await open(t,'/shop');const was=await snap(p);
 await sw.evaluate(h=>CS.setSite(h,'dark'),HOST);await mode(p,'dark');assert.notDeepEqual(await snap(p),was);await sw.evaluate(h=>CS.setSite(h,'original'),HOST);await mode(p,null);await p.waitForTimeout(100);assert.deepEqual(await snap(p),was)});
test('nothing is written to the site’s own storage',async t=>{await only('dark');const p=await open(t,'/shop','dark');assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0)});
test('the default follows the computer, and a site choice does not',async t=>{await settings({fallback:'dark',whenDark:true});const p=await open(t,'/shop');await p.waitForTimeout(250);await mode(p,null);
 await p.emulateMedia({colorScheme:'dark'});await mode(p,'dark');await p.emulateMedia({colorScheme:'light'});await mode(p,null);await sw.evaluate(h=>CS.setSite(h,'sepia'),HOST);await mode(p,'sepia')});
test('a default dark mode leaves a dark site alone, unless chosen there',async t=>{await settings({fallback:'dark'});const p=await open(t,'/night');await p.waitForTimeout(400);await mode(p,null);assert.equal(await css(p,'body','backgroundColor'),'rgb(13, 17, 23)');await sw.evaluate(h=>CS.setSite(h,'dark'),HOST);await mode(p,'dark');assert.ok((await worst(p)).r>4.4)});
test('a site that turns dark after loading is left alone too',async t=>{await settings({fallback:'dark'});const p=await open(t,'/late-night');await p.waitForFunction(()=>document.body.className==='on');await mode(p,null);assert.equal(await css(p,'body','backgroundColor'),'rgb(16, 20, 24)')});
test('an app that fills in later is styled, in its own color',async t=>{await only('dark');const p=await open(t,'/spa','dark');await p.waitForSelector('#btn');await p.waitForTimeout(400);assert.ok((await worst(p)).r>=4.4);assert.ok(isDark(await css(p,'#card','backgroundColor')));
 const b=(await css(p,'#btn','backgroundColor')).match(/\d+/g).map(Number);assert.ok(b[2]>b[0]+40,b.join())});
test('color changes after loading are followed',async t=>{await only('dark');const p=await open(t,'/toggle','dark');
 await p.evaluate(()=>{box.className='box sel'});await p.waitForTimeout(300);assert.ok(isDark(await css(p,'#box','backgroundColor')));
 await p.evaluate(()=>{box.style.background='#ffffff';box.style.color='#000'});await p.waitForTimeout(300);const low=await worst(p);assert.ok(low.r>=4.4,JSON.stringify(low));assert.ok(isDark(await css(p,'#box','backgroundColor')))});
test('open shadow roots are styled and restored',async t=>{await only('dark');const p=await open(t,'/shadow','dark');const bg=()=>p.evaluate(()=>getComputedStyle(document.querySelector('x-box').shadowRoot.getElementById('in')).backgroundColor);assert.ok(isDark(await bg()),await bg());assert.ok((await worst(p)).r>=4.4);await sw.evaluate(h=>CS.setSite(h,'original'),HOST);await mode(p,null);await p.waitForTimeout(100);assert.equal(await bg(),'rgb(255, 255, 255)')});
for(const level of ['soft','hard'])test('a strict security policy does not stop it ('+level+')',async t=>{await only('dark');const p=await open(t,'/shop?csp='+level,'dark');assert.ok(isDark(await css(p,'body','backgroundColor')));assert.ok((await worst(p)).r>=4.4)});
test('frames follow the page around them',async t=>{await only('dark');const p=await open(t,'/frame','dark');const f=p.frames().find(f=>f.url().endsWith('/inner'));await f.waitForFunction(()=>document.documentElement.dataset.csPalette==='brand-dark');assert.ok(isDark(await f.evaluate(()=>getComputedStyle(document.body).backgroundColor)))});
test('a slow page is dark from the start',async t=>{await only('dark');const p=await ctx.newPage();t.after(()=>p.close());const go=p.goto(origin+'/slow');await p.waitForSelector('#card',{state:'attached'});await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>document.readyState),'loading');assert.ok(isDark(await css(p,'body','backgroundColor')));assert.ok(isDark(await css(p,'#card','backgroundColor')));await go;await mode(p,'dark');assert.ok((await worst(p)).r>=4.4)});
test('a site with its own ChromaShift is left to it',async t=>{await only('dark');const p=await open(t,'/own');await p.waitForTimeout(400);await mode(p,null);assert.equal(await css(p,'body','backgroundColor'),'rgb(255, 255, 255)')});
test('a page of 8,000 elements is quick, and stays responsive while it changes',async t=>{await only('dark');const p=await open(t,'/big','dark');
 const took=await p.evaluate(async()=>{const rows=[...document.querySelectorAll('.card')];let long=0;const o=new PerformanceObserver(l=>{for(const e of l.getEntries())long+=e.duration});o.observe({entryTypes:['longtask']});const end=performance.now()+3000;let i=0;while(performance.now()<end){rows[i++%rows.length].classList.toggle('x');await new Promise(r=>setTimeout(r,16))}await new Promise(r=>setTimeout(r,200));o.disconnect();return long});
 t.diagnostic('blocked for '+Math.round(took)+' ms of 3000');assert.ok(took<1000,String(took))});
test('the menu shows the site, changes the mode and records problems',async t=>{await settings({});const p=await open(t,'/shop?private=1'),tab=await sw.evaluate(async()=>(await chrome.tabs.query({})).at(-1).id);const m=await ctx.newPage();t.after(()=>m.close());m.errors=[];m.on('pageerror',e=>m.errors.push(e.message));await m.setViewportSize({width:330,height:560});await m.goto(`chrome-extension://${id}/popup.html?tab=${tab}`);
 await m.waitForSelector('[data-mode=dark]');assert.equal(await m.textContent('#host'),HOST);assert.equal(await m.getAttribute('[data-mode=original]','aria-checked'),'true');
 await m.click('[data-mode=dark]');await mode(p,'dark');await m.waitForSelector('[data-mode=dark][aria-checked=true]');if(process.env.SHOT)await m.screenshot({path:process.env.SHOT});
 await m.focus('[data-mode=dark]');await m.keyboard.press('ArrowRight');await mode(p,'oled');await m.waitForTimeout(300);
 await m.click('#wrong');await mode(p,null);await m.waitForSelector('#problems:not([hidden])');const saved=await sw.evaluate(()=>CS.load());assert.equal(saved.problems[0].page,HOST+'/shop');assert.equal(saved.problems[0].mode,'oled');
 await m.click('#forget');await m.waitForSelector('#forget',{state:'hidden'});assert.deepEqual((await sw.evaluate(()=>CS.load())).sites,{});
 await m.click('#updateNow');await m.waitForFunction(()=>/set up/.test(update.textContent));assert.deepEqual(m.errors,[])});
