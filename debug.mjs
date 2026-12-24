import pw from 'playwright';import {readFileSync} from 'node:fs';
const b=await pw[process.argv[2]].launch();
const bundle=readFileSync('dist/chromashift-auto.js','utf8');
const fixture=readFileSync('tests/browser/fixtures/light.html','utf8').replace(/<script.*<\/script>/,'');
const control='<style>body{color:#222}button,.btn{background:#7c143e;color:#fff;transition:background-color .2s,color .2s}html[data-p] .b{background:#fff!important;color:#000!important}</style><button class=b>x</button><a class="btn b" href="#q">y</a>';
const watch=async(page,label,go)=>console.log('DBG',label,JSON.stringify(await page.evaluate(async go=>{
 const out=[];let ev={};for(const t of ['transitionrun','transitionstart','transitionend','transitioncancel'])document.addEventListener(t,e=>{const k=t+' '+e.target.tagName+' '+e.propertyName;ev[k]=(ev[k]||0)+1});
 let muts=0;new MutationObserver(r=>muts+=r.length).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});
 let frames=0;const f=()=>{frames++;requestAnimationFrame(f)};requestAnimationFrame(f);
 (0,eval)(go);
 for(const wait of [50,150,300,1500]){await new Promise(r=>setTimeout(r,wait));out.push({t:Math.round(document.timeline.currentTime),frames,a:document.getAnimations().map(a=>[a.effect.target.tagName+'.'+a.effect.target.className,a.transitionProperty,a.playState,a.pending,Math.round(a.currentTime),Math.round(a.startTime)]),c:getComputedStyle(document.querySelector('button')).backgroundColor})}
 return {out,ev,muts};
},go),null,0));
for(const [label,html,js,go] of [
 ['control',control,'',"document.documentElement.setAttribute('data-p','')"],
 ['fixture-nochroma',fixture,'',"document.querySelectorAll('button,.btn').forEach(e=>e.style.cssText='background:#fff;color:#000')"],
 ['chroma',fixture,bundle,"ChromaShift.set('brand-dark')"],
 ['chroma-preset',fixture,bundle,"ChromaShift.set('neutral-dark')"],
 ['attr-only',fixture,bundle,"document.documentElement.setAttribute('data-cs-palette','brand-dark')"],
 ['no-panel',fixture,bundle,"document.querySelector('[data-cs-auto-control]').remove();ChromaShift.set('brand-dark')"]]){
 const p=await b.newPage();await p.setContent(html);if(js)await p.evaluate(js);await p.waitForTimeout(300);await watch(p,label,go);await p.close();
}
await b.close();
