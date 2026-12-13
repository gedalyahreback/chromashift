/* ChromaShift 0.4.1; load synchronously in head. */
(function(){
"use strict";
const root=document.documentElement;
const families=['purple','blue','teal','indigo','neutral'];
const priority=[...new Set((document.currentScript?.dataset.priority||'').split(/\s+/).filter(f=>families.includes(f)))];
const ordered=[...new Set([...priority,...families])];
const all=ordered.flatMap(f=>['contrast','light','sepia','dim','dark','oled'].map(m=>f+'-'+m));
const modes=document.currentScript?.dataset.modes?.split(/\s+/);
const subset=all.filter(id=>modes?.includes(id.split('-')[1]));
const ids=subset.length?subset:all;
const system=ids.includes('neutral-light')&&ids.includes('neutral-dark');
function cycle(){
 if(priority.length){
  const [family,current]=apply().split('-');
  const mode=ids.includes('purple-'+current)?current:ids.includes('purple-dark')?'dark':ids[0].split('-')[1];
  const next=priority[(priority.indexOf(family)+1)%priority.length];
  set(next+'-'+mode);
  return;
 }
 const list=order.length>1?order:ids;
 set(list[(list.indexOf(choice)+1)%list.length]);
}
const order=["neutral-light","neutral-dark","blue-dark","teal-dark","purple-dark","indigo-dark"].filter(id=>ids.includes(id)), key="chromashift.preference.v1", media=matchMedia("(prefers-color-scheme: dark)");
const valid=v=>v==="original"||(system&&v==="system")||ids.includes(v);
function read(){try{return localStorage.getItem(key)}catch{return null}}
let choice=read();if(!valid(choice))choice="original";
function apply(){const active=choice==="system"?(media.matches?"neutral-dark":"neutral-light"):choice;if(active==="original")root.removeAttribute("data-cs-palette");else root.setAttribute("data-cs-palette",active);return active}
function notify(){document.dispatchEvent(new CustomEvent("chromashift:change",{detail:{choice,active:apply()}}))}
function set(v){if(!valid(v))throw new RangeError("Unknown palette");choice=v;try{localStorage.setItem(key,v)}catch{}notify()}
apply();
window.ChromaShift=Object.freeze({system,ids:Object.freeze(ids),get:()=>choice,set,cycle,reset:()=>set("original")});
media.addEventListener("change",()=>{if(choice==="system")notify()});
window.addEventListener("storage",e=>{if(e.key===key||e.key===null){const next=read();choice=valid(next)?next:"original";notify()}});
})();
