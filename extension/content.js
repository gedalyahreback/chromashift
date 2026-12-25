/* Runs in every page: picks the mode, starts the engine only when it is needed, and answers the menu. */
(()=>{
const root=document.documentElement;
if(!root||root.localName!=='html')return;
const top=()=>{const a=location.ancestorOrigins;try{return CS.site(new URL(a?.length?a[a.length-1]:location.href).hostname)}catch{return CS.site(location.hostname)}};
const host=top(),framed=window!==window.top,system=matchMedia('(prefers-color-scheme: dark)');
let settings=null,known={},engine=null,state='idle',early=null,active='original',ended=false;
const alive=()=>{try{return !!chrome.runtime?.id}catch{return false}};

/* Until the page can be measured, a dark mode gets a plain dark stand-in, so the page does not flash white. */
function cover(mode){
 if(early||!CS.darkModes.includes(mode))return;
 const p=ChromaShiftAuto.palette?.length===2?ChromaShiftAuto.palette(known.primary||'#586473',mode):null;
 if(!p)return;
 early=new CSSStyleSheet();
 early.replaceSync(`html{color-scheme:dark !important}html,body,body :not(img,picture,video,canvas,svg,svg *,iframe,object,embed){background-color:${p.canvas} !important;color:${p.text} !important;border-color:${p.border}55 !important;transition:none !important}`);
 document.adoptedStyleSheets=[...document.adoptedStyleSheets,early];
}
function uncover(){if(early){document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==early);early=null}}
const siteOwn=()=>!!document.querySelector('[data-cs-selector],[data-cs-auto-control],style[data-cs-auto],style[data-cs-bundle]');

function start(){
 if(state!=='idle')return state==='ready';
 if(!document.body)return false;
 if(siteOwn()){state='own';return false}
 if(document.contentType!=='text/html'&&document.contentType!=='application/xhtml+xml'){state='unsupported';return false}
 // The stand-in must be off while the engine reads the page's real colors.
 const covered=early;uncover();
 if(known.primary)ChromaShiftConfig.brand=known.primary;
 ChromaShiftAuto.start();
 engine=ChromaShiftAuto.refresh?ChromaShiftAuto:null;state=engine?'ready':'failed';
 if(covered&&!engine)early=null;
 return !!engine;
}
function remember(){
 if(framed||!engine||!alive())return;
 const {primary,confidence}=engine.brand,dark=engine.dark;
 if(confidence==='fallback'&&!dark||(known.primary===primary&&known.dark===dark))return;
 const keep=confidence==='high'||confidence==='saved';
 known={...(keep&&{primary}),dark,at:Date.now()};
 void chrome.storage.local.set({['site:'+host]:known});
}
const wanted=dark=>CS.choose(settings,host,{systemDark:system.matches,siteDark:dark});
function paint(mode){
 active=mode;
 if(mode==='original')root.removeAttribute('data-cs-palette');
 else root.setAttribute('data-cs-palette','brand-'+mode);
 document.dispatchEvent(new CustomEvent('chromashift:change'));
}
function apply(){
 if(!settings||ended)return;
 // A page that is dark only sometimes is measured again below, so an old note is just a first guess.
 let mode=wanted(engine?engine.dark:known.dark===true);
 if(document.readyState==='loading'||!document.body){if(mode!=='original')cover(mode);else uncover();return}
 if(mode==='original'&&!engine){
  // Not dark any more? Only worth measuring when a default would apply.
  if(!(known.dark&&wanted(false)!=='original')){uncover();return}
 }
 if(!start()){uncover();return}
 mode=wanted(engine.dark);
 if(mode==='original'){uncover();paint(mode);engine.stop()}
 else{paint(mode);engine.resume();uncover()}
 remember();
}
/* Pages built by script are often blank, then dark, a moment after loading. */
document.addEventListener('chromashift:mapped',()=>{if(engine&&settings&&wanted(engine.dark)!==active)apply();else remember()});

function read(){return chrome.storage.local.get(['settings','site:'+host]).then(r=>{settings=CS.clean(r.settings);known=r['site:'+host]||{};apply()})}
chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.settings){settings=CS.clean(c.settings.newValue);apply()}});
system.addEventListener('change',apply);
document.addEventListener('DOMContentLoaded',apply,{once:true});
addEventListener('pageshow',e=>{if(e.persisted&&alive())read().catch(()=>{})});
/* After an update this copy is cut off from the extension: put the page back rather than leave it half managed. */
const pulse=setInterval(()=>{if(!alive()){clearInterval(pulse);ended=true;uncover();engine?.stop();root.removeAttribute('data-cs-palette')}},5000);

if(!framed)chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(sender.id!==chrome.runtime.id)return;
 if(m?.type==='path'){reply(location.pathname);return}
 if(m?.type!=='state')return;
 if(document.body&&state==='idle'&&document.readyState!=='loading')start();
 const idle=engine&&active==='original';
 if(idle)engine.resume();
 const brand=engine?.brand;
 reply({host,state,active,dark:!!engine?.dark,brand:brand&&{primary:brand.primary,found:brand.confidence!=='fallback'},
  palettes:engine?Object.fromEntries(CS.modes.map(([id])=>[id,engine.palette(id)])):null});
 if(idle)engine.stop();
});
read().catch(()=>{});
})();
