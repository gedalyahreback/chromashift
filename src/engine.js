/* ChromaShift 0.4.0; load synchronously in head. */
(function(){
"use strict";
const root=document.documentElement, all=["neutral-light", "neutral-sepia", "neutral-dim", "neutral-dark", "neutral-oled", "neutral-contrast", "blue-light", "blue-sepia", "blue-dim", "blue-dark", "blue-oled", "blue-contrast", "teal-light", "teal-sepia", "teal-dim", "teal-dark", "teal-oled", "teal-contrast", "purple-light", "purple-sepia", "purple-dim", "purple-dark", "purple-oled", "purple-contrast", "indigo-light", "indigo-sepia", "indigo-dim", "indigo-dark", "indigo-oled", "indigo-contrast"];
const modes=document.currentScript?.dataset.modes?.split(/\s+/);
const subset=all.filter(id=>modes?.includes(id.split('-')[1]));
const ids=subset.length?subset:all;
const system=ids.includes('neutral-light')&&ids.includes('neutral-dark');
const order=["neutral-light","neutral-dark","blue-dark","teal-dark","purple-dark","indigo-dark"].filter(id=>ids.includes(id)), key="chromashift.preference.v1", media=matchMedia("(prefers-color-scheme: dark)");
const valid=v=>v==="original"||(system&&v==="system")||ids.includes(v);
function read(){try{return localStorage.getItem(key)}catch{return null}}
let choice=read();if(!valid(choice))choice="original";
function apply(){const active=choice==="system"?(media.matches?"neutral-dark":"neutral-light"):choice;if(active==="original")root.removeAttribute("data-cs-palette");else root.setAttribute("data-cs-palette",active);return active}
function notify(){document.dispatchEvent(new CustomEvent("chromashift:change",{detail:{choice,active:apply()}}))}
function set(v){if(!valid(v))throw new RangeError("Unknown palette");choice=v;try{localStorage.setItem(key,v)}catch{}notify()}
apply();
window.ChromaShift=Object.freeze({system,ids:Object.freeze(ids),get:()=>choice,set,cycle:()=>{const list=order.length>1?order:ids;set(list[(list.indexOf(choice)+1)%list.length])},reset:()=>set("original")});
media.addEventListener("change",()=>{if(choice==="system")notify()});
window.addEventListener("storage",e=>{if(e.key===key||e.key===null){const next=read();choice=valid(next)?next:"original";notify()}});
})();
