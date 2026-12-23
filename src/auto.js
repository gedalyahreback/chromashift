/* ChromaShift Auto — opt-in, local-only brand inference. */
(function(){
"use strict";
const modes=['light','sepia','dim','dark','oled','contrast'];
const tokens=['canvas','surface','hero','text','muted','border','action','action-text','accent'];
const parse=s=>{
 if(typeof s!=='string')return null;
 if(/^#[\da-f]{3}$/i.test(s))s='#'+s.slice(1).split('').map(c=>c+c).join('');
 if(/^#[\da-f]{6}$/i.test(s))return s.slice(1).match(/../g).map(x=>parseInt(x,16));
 const m=s.match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)$/i);
 return m&&(!m[4]||Number(m[4])===1)?m.slice(1,4).map(Number):null;
};
const hex=c=>'#'+c.map(n=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const lum=c=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const black=[0,0,0],white=[255,255,255];
const chroma=c=>Math.max(...c)-Math.min(...c);
const distance=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0));
function readable(seed,bgs,goal=4.5){
 const target=lum(bgs[0])<.18?white:black;
 for(let i=0;i<=100;i++){
  const c=mix(seed,target,i/100).map(Math.round);
  if(bgs.every(bg=>ratio(c,bg)>=goal))return c;
 }
 return target;
}
function infer(samples){
 const clusters=[];
 for(const {color,weight} of samples){
  if(!color||chroma(color)<35)continue;
  const existing=clusters.find(x=>distance(x.color,color)<55);
  if(existing){existing.color=mix(existing.color,color,weight/(existing.weight+weight));existing.weight+=weight;}
  else clusters.push({color:[...color],weight});
 }
 clusters.sort((a,b)=>b.weight-a.weight);
 const brand=clusters[0];
 const neutral=[88,100,115];
 return {primary:hex(brand?brand.color:neutral),secondary:clusters[1]?hex(clusters[1].color):null,confidence:brand&&brand.weight>=12?'high':brand?'low':'fallback'};
}
function palette(primary,mode){
 const seed=parse(primary)||[88,100,115];
 const dark=['dim','dark','oled'].includes(mode);
 const high=mode==='contrast',goal=high?7:4.5;
 const canvas=mode==='oled'?black:mode==='sepia'?[245,233,211]:dark?mix(seed,black,mode==='dim'?.82:.94):high?white:mix(seed,white,.94);
 const surface=mode==='oled'?black:mode==='sepia'?[255,246,227]:dark?mix(seed,black,.86):white;
 const hero=mode==='oled'?[12,12,12]:mode==='sepia'?[237,221,192]:dark?mix(seed,black,.78):high?[245,245,245]:mix(seed,white,.88);
 const bgs=[canvas,surface,hero].map(c=>c.map(Math.round));
 const text=readable(dark?white:black,bgs,goal);
 const muted=readable(mix(seed,dark?white:black,.55),bgs,goal);
 const accent=readable(seed,bgs,goal);
 const action=accent,actionText=ratio(action,white)>ratio(action,black)?white:black;
 const border=readable(mix(seed,dark?white:black,.3),bgs,3);
 return Object.fromEntries(tokens.map((k,i)=>[k,hex([...bgs,text,muted,border,action,actionText,accent][i])]));
}
const moduleAPI={parse,infer,palette,ratio,modes,tokens};
if(typeof module==='object'&&module.exports){module.exports=moduleAPI;return;}
if(!window.ChromaShift)return;
const config=document.currentScript?.dataset||{};
const scriptNonce=document.currentScript?.nonce;
function init(){
 const api=window.ChromaShift,root=document.documentElement;
 if(document.querySelector('style[data-cs-auto]'))return;
 // Avoid inferring our own existing palette from a saved visitor preference.
 const prior=root.getAttribute('data-cs-palette');
 root.removeAttribute('data-cs-palette');
 const styles=new Map(),samples=[],elements=[];
 const excluded='script,style,link,meta,noscript,template,img,picture,svg,canvas,video,iframe,object,embed,[data-cs-selector],[data-cs-ignore],[role=alert],[role=status],[aria-live],[aria-invalid=true]';
 const interactive='button,[role=button],input[type=submit],input[type=button],a[class*="button"],a[class*="btn"]';
 const tree=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT,{acceptNode(el){return el.matches(excluded)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}});
 function record(el){
  const s=getComputedStyle(el),bg=parse(s.backgroundColor),fg=parse(s.color);
  if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return false;
  const decorated=s.backgroundImage!=='none';
  const control=el.matches(interactive),link=el.matches('a[href]');
  const semantic=el.matches('header,nav,main,section,article,aside,footer');
  styles.set(el,{bg,fg,decorated,control,link,semantic,s});
  if(!decorated&&bg)samples.push({color:bg,weight:control?12:semantic?6:1});
  if(fg&&link)samples.push({color:fg,weight:4});
  return true;
 }
 let result,style;
 try{
  record(root);record(document.body);elements.push(root,document.body);
  let el,visited=0;
  while(visited++<1200&&(el=tree.nextNode()))if(record(el))elements.push(el);
  // Read conventional declared tokens fairly strongly; only accept actual color values.
  const rs=getComputedStyle(root);
  for(const key of ['--brand-primary','--brand-color','--primary-color','--color-primary','--wp--preset--color--primary']){
   const color=parse(rs.getPropertyValue(key).trim());
   if(color)samples.push({color,weight:18});
  }
  result=infer(samples);
  const primary=parse(result.primary);
  const near=c=>c&&distance(c,primary)<80;
  const mapped=new Map();
  function ancestor(el){
   for(let p=el.parentElement;p;p=p.parentElement){
    if(mapped.has(p))return mapped.get(p);
    const s=styles.get(p);if(!s||s.bg||s.decorated)return null;
   }
   return null;
  }
  for(const el of elements){
   const d=styles.get(el);if(!d||d.decorated)continue;
   const {bg,fg,control,link,semantic}=d;
   let role=null;
   if(el===root||el===document.body)role='canvas';
   else if(bg&&control&&near(bg))role='action';
   else if(bg&&chroma(bg)<35)role=semantic&&el.matches('header,nav')?'hero':'surface';
   else if(bg&&near(bg)&&semantic)role='hero';
   if(role){mapped.set(el,role);el.setAttribute('data-cs-auto-background',role)}
   const effective=role||(!bg?ancestor(el):null);
   if(!effective||!fg)continue;
   // Unknown colored text may be a semantic status or custom brand asset: leave it alone.
   if(chroma(fg)>=35&&!near(fg)&&!link&&effective!=='action')continue;
   el.setAttribute('data-cs-auto-foreground',effective==='action'?'action-text':link?'accent':'text');
  }
  style=document.createElement('style');style.dataset.csAuto='true';if(scriptNonce)style.nonce=scriptNonce;
  const css=modes.map(m=>{
   const p=palette(result.primary,m);
   return ':root[data-cs-palette="brand-'+m+'"]{color-scheme:'+(['dim','dark','oled'].includes(m)?'dark':'light')+';'+tokens.map(k=>'--cs-'+k+':'+p[k]+';').join('')+'}';
  });
  for(const role of ['canvas','surface','hero','action']){
   const sel='html[data-cs-palette] [data-cs-auto-background="'+role+'"]';
   css.push(sel+',html[data-cs-palette][data-cs-auto-background="'+role+'"]{background-color:var(--cs-'+role+') !important}');
  }
  for(const role of ['text','accent','action-text']){
   const sel='html[data-cs-palette] [data-cs-auto-foreground="'+role+'"]';
   css.push(sel+',html[data-cs-palette][data-cs-auto-foreground="'+role+'"]{color:var(--cs-'+role+') !important}');
  }
  css.push('details[data-cs-auto-control]{position:fixed;right:1rem;bottom:1rem;z-index:1000;max-width:min(23rem,calc(100vw - 2rem));background:var(--cs-surface,#fff);color:var(--cs-text,#17202a);border:1px solid currentColor;border-radius:.6rem;padding:.65rem;box-shadow:0 2px 12px #0002;font:inherit}');
  css.push('details[data-cs-auto-control] summary{cursor:pointer;min-height:24px}details[data-cs-auto-control] select{max-width:100%}');
  style.textContent=css.join('\n');document.head.append(style);
  if(!style.sheet||!style.sheet.cssRules.length)throw Error('Auto styling unavailable');
 }catch(err){
  style?.remove();
  for(const el of elements){el.removeAttribute('data-cs-auto-background');el.removeAttribute('data-cs-auto-foreground')}
  console.warn('ChromaShift Auto could not infer a theme',err);return;
 }finally{if(prior===null)root.removeAttribute('data-cs-palette');else root.setAttribute('data-cs-palette',prior)}
 api.registerBrand(modes.map(m=>'brand-'+m));
 if(!document.querySelector('[data-cs-selector]')&&config.mount!=='false'){
  const panel=document.createElement('details');panel.dataset.csAutoControl='';
  const summary=document.createElement('summary');summary.textContent='Appearance';
  const control=document.createElement('div');control.dataset.csSelector='';control.setAttribute('aria-label','Appearance options');
  panel.append(summary,control);document.body.append(panel);
 }
 window.ChromaShiftAuto=Object.freeze({brand:Object.freeze(result),palette:mode=>palette(result.primary,mode)});
 document.dispatchEvent(new CustomEvent('chromashift:inferred',{detail:result}));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();