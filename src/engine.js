/* ChromaShift 0.1.0; load synchronously in head. */
(function(){
"use strict";
const root=document.documentElement, ids=["neutral-light","neutral-dim","neutral-dark","blue-light","blue-dim","blue-dark","teal-light","teal-dim","teal-dark","purple-light","purple-dim","purple-dark","indigo-light","indigo-dim","indigo-dark"], order=["neutral-light","neutral-dark","blue-dark","teal-dark","purple-dark","indigo-dark"], key="chromashift.preference.v1", media=matchMedia("(prefers-color-scheme: dark)");
const valid=v=>v==="original"||v==="system"||ids.includes(v);
function read(){try{return localStorage.getItem(key)}catch{return null}}
let choice=read();if(!valid(choice))choice="original";
function apply(){const active=choice==="system"?(media.matches?"neutral-dark":"neutral-light"):choice;if(active==="original")root.removeAttribute("data-cs-palette");else root.setAttribute("data-cs-palette",active);return active}
function notify(){document.dispatchEvent(new CustomEvent("chromashift:change",{detail:{choice,active:apply()}}))}
function set(v){if(!valid(v))throw new RangeError("Unknown palette");choice=v;try{localStorage.setItem(key,v)}catch{}notify()}
apply();
window.ChromaShift=Object.freeze({ids:Object.freeze(ids),get:()=>choice,set,cycle:()=>set(order[(order.indexOf(choice)+1)%order.length]),reset:()=>set("original")});
media.addEventListener("change",()=>{if(choice==="system")notify()});
window.addEventListener("storage",e=>{if(e.key===key||e.key===null){const next=read();choice=valid(next)?next:"original";notify()}});
})();
