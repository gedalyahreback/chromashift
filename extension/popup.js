const $=id=>document.getElementById(id);
let tab=null,page=null,settings=null;
const NAMES=Object.fromEntries([['original','Original'],...CS.modes]);
const darkMedia=matchMedia('(prefers-color-scheme: dark)');
const ask=()=>chrome.tabs.sendMessage(tab.id,{type:'state'},{frameId:0});

function render(){
 const ready=page?.state==='ready',own=ready?settings.sites[page.host]:undefined,box=$('modes');
 $('host').textContent=page?.host||'This page';
 $('brand').hidden=!ready;
 if(ready){$('brand').firstElementChild.style.background=page.brand.primary;$('brand').lastElementChild.textContent=page.brand.found?'Site color':'No clear site color'}
 $('message').hidden=ready&&!(!own&&page.dark&&CS.darkModes.includes(settings.fallback));
 $('message').textContent=ready?'This site is already dark, so your default leaves it alone.':page?.state==='own'?'This site has its own ChromaShift menu. Use the Appearance control on the page.':page?'ChromaShift can’t read this kind of page.':'ChromaShift can’t run here. If this is a normal website, refresh it and try again.';
 box.hidden=!ready;
 if(ready){
  const had=box.contains(document.activeElement);
  box.replaceChildren(...Object.entries(NAMES).map(([id,name])=>{
   const b=document.createElement('button'),on=page.active===id;
   b.type='button';b.dataset.mode=id;b.setAttribute('role','radio');b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1;b.textContent=name;
   const p=page.palettes?.[id];
   if(p){b.style.cssText=`background:${p.canvas};color:${p.text};border-color:${p.border}`;const dot=document.createElement('i');dot.style.background=p.action;b.append(dot)}
   b.onclick=()=>pick(id);return b;
  }));
  if(had)box.querySelector('[aria-checked=true]')?.focus();
 }
 $('forget').hidden=!own;$('wrong').hidden=!ready||page.active==='original';
 $('fallback').value=settings.fallback;$('whenDark').checked=settings.whenDark;$('whenDarkRow').hidden=settings.fallback==='original';
 const list=settings.problems;$('problems').hidden=!list.length;
 $('problems').querySelector('summary').textContent=list.length===1?'1 page that looked wrong':`${list.length} pages that looked wrong`;
 $('problems').querySelector('ul').replaceChildren(...list.map(p=>{const li=document.createElement('li');li.textContent=`${p.page} (${NAMES[p.mode]||p.mode})`;return li}));
}
async function refresh(){settings=await CS.load();if(tab?.id!==undefined)page=await ask().catch(()=>null);render()}
/* The page reacts to the stored choice, so give it a moment before reading it back. */
const settle=async()=>{await new Promise(r=>setTimeout(r,120));await refresh()};
async function pick(mode){page.active=mode;settings.sites[page.host]=mode;render();await CS.setSite(page.host,mode);await settle()}
$('modes').onkeydown=e=>{
 const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!step)return;e.preventDefault();
 const all=[...$('modes').children],next=all[(all.indexOf(document.activeElement)+step+all.length)%all.length];next.focus();next.click();
};
$('forget').onclick=async()=>{await CS.setSite(page.host,undefined);await settle()};
$('wrong').onclick=async()=>{
 const mode=page.active;let where=page.host;
 try{where=page.host+(await chrome.tabs.sendMessage(tab.id,{type:'path'},{frameId:0}))}catch{/* the host is enough */}
 await CS.change(s=>{s.sites[page.host]='original';if(!s.problems.some(p=>p.page===where&&p.mode===mode))s.problems.unshift({page:where,mode,version:chrome.runtime.getManifest().version,at:new Date().toISOString().slice(0,10)})});
 await settle();
};
$('fallback').append(...Object.entries(NAMES).map(([id,name])=>new Option(name,id)));
$('fallback').onchange=async()=>{await CS.change(s=>{s.fallback=$('fallback').value});await settle()};
$('whenDark').onchange=async()=>{await CS.change(s=>{s.whenDark=$('whenDark').checked});await settle()};
$('copyProblems').onclick=async()=>{await navigator.clipboard.writeText(settings.problems.map(p=>`${p.page}\t${p.mode}\t${p.version}\t${p.at}`).join('\n'));$('copyProblems').textContent='Copied'};
$('clearProblems').onclick=async()=>{await CS.change(s=>{s.problems=[]});await refresh()};
const showUpdate=async()=>{const s=(await chrome.storage.local.get(Updater.KEY))[Updater.KEY];$('update').textContent='v'+chrome.runtime.getManifest().version+(s?' · '+Updater.describe(s):'')};
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&c[Updater.KEY])void showUpdate()});
$('updateNow').onclick=async()=>{$('updateNow').disabled=true;$('update').textContent='Checking…';try{await chrome.runtime.sendMessage({type:'update-now'})}finally{$('updateNow').disabled=false;await showUpdate()}};
darkMedia.addEventListener('change',settle);
(async()=>{
 const forced=new URLSearchParams(location.search).get('tab'); // used by the tests, which open this page in a tab
 [tab]=forced?[{id:Number(forced)}]:await chrome.tabs.query({active:true,currentWindow:true});
 await refresh();await showUpdate();
})();
