/* ChromaShift 0.5.0; load synchronously in head. */
(function(){
"use strict";
const root=document.documentElement;
const families=['purple','blue','teal','indigo','neutral'];
const priority=[...new Set((document.currentScript?.dataset.priority||'').split(/\s+/).filter(f=>families.includes(f)))];
const ordered=[...new Set([...priority,...families])];
const all=ordered.flatMap(f=>['contrast','light','sepia','dim','dark','oled'].map(m=>f+'-'+m));
const modes=document.currentScript?.dataset.modes?.split(/\s+/);
const subset=all.filter(id=>modes?.includes(id.split('-')[1]));
const config=document.currentScript?.dataset||{};
const allowed=config.palettes?.split(/\s+/);
const ids=(subset.length?subset:all).filter(id=>!allowed||allowed.includes(id));
const system=ids.includes('neutral-light')&&ids.includes('neutral-dark');
function cycle(){
 if(!ids.length)return;
 const [family,current]=apply().split('-');
 const mode=current||(ids.some(id=>id.endsWith('-dark'))?'dark':ids[0].split('-')[1]);
 const preferred=priority.map(f=>f+'-'+mode).filter(id=>ids.includes(id));
 const list=preferred.length?preferred:ids;
 const index=preferred.length?list.indexOf(family+'-'+mode):list.indexOf(choice);
 set(list[(index+1)%list.length]);
}
const key="chromashift.preference.v1", media=matchMedia("(prefers-color-scheme: dark)");
const valid=v=>v==="original"||(system&&v==="system")||ids.includes(v);
function read(){try{return localStorage.getItem(key)}catch{return null}}
const initial=read();let choice=initial;if(!valid(choice))choice="original";
function apply(){
 const active=choice==="system"?(media.matches?"neutral-dark":"neutral-light"):choice;
 if(active==="original")root.removeAttribute("data-cs-palette");
 else root.setAttribute("data-cs-palette",active);
 return active;
}
function notify(){document.dispatchEvent(new CustomEvent("chromashift:change",{detail:{choice,active:apply()}}))}
const experiment=config.experiment;
const variants=(config.variants||'').split(' ');
const weights=(config.weights||'').split(' ').map(Number);
const nameOK=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(s);
let assigned=null,exposed=false;
function emit(type,goal){
 if(!assigned)return;
 const detail={experiment,variant:assigned,active:apply(),type};
 if(goal)detail.goal=goal;
 document.dispatchEvent(new CustomEvent('chromashift:experiment',{detail}));
}
function start(){
 if(assigned)return assigned;
 if(read()!==null||!nameOK(experiment)||variants.length<2||variants.length>30||
    new Set(variants).size!==variants.length||!variants.every(v=>ids.includes(v))||
    weights.length!==variants.length||!weights.every(w=>Number.isInteger(w)&&w>0)||
    weights.reduce((a,b)=>a+b,0)!==100)return null;
 try{
  const storageKey='chromashift.test.'+experiment+'.'+variants.join('.')+'.'+weights.join('.');
  let variant=localStorage.getItem(storageKey);
  if(!variants.includes(variant)){
   let draw=crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*100;
   variant=variants[weights.findIndex(w=>(draw-=w)<0)];
   localStorage.setItem(storageKey,variant);
  }
  assigned=variant;
 }catch{return null}
 choice=assigned;notify();emit('assignment');
 return assigned;
}
function exposure(){
 if(!assigned||exposed||choice!==assigned||document.visibilityState!=='visible')return false;
 exposed=true;emit('exposure');return true;
}
function convert(goal){
 if(!exposed||!nameOK(goal))return false;
 emit('conversion',goal);return true;
}
function set(v){
 if(!valid(v))throw new RangeError("Unknown palette");
 choice=v;try{localStorage.setItem(key,v)}catch{}
 notify();emit('preference');
}
apply();
function registerBrand(palettes){
 const added=palettes.filter(id=>/^brand-(light|sepia|dim|dark|oled|contrast)$/.test(id)&&(!modes||modes.includes(id.split('-')[1]))&&(!allowed||allowed.includes(id))&&!ids.includes(id));
 ids.unshift(...new Set(added));
 if(choice==="original"&&added.includes(initial)&&read()===initial){choice=initial;notify()}
 return added;
}
window.ChromaShift=Object.freeze({system,get ids(){return Object.freeze([...ids])},get:()=>choice,set,cycle,reset:()=>set("original"),start,exposure,convert,registerBrand});
media.addEventListener("change",()=>{if(choice==="system")notify()});
window.addEventListener("storage",e=>{if(e.key===key||e.key===null){const next=read();choice=valid(next)?next:"original";notify()}});
})();
