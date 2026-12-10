(function(){
"use strict";
const families=["neutral","blue","teal","purple","indigo"], levels=["light","dim","dark"];
function button(label,fn){const b=document.createElement("button");b.type="button";b.textContent=label;b.addEventListener("click",fn);return b}
function init(){const api=window.ChromaShift;if(!api)return;
document.querySelectorAll("[data-cs-selector]").forEach(el=>{
if(el.dataset.csReady)return;el.dataset.csReady="true";
let family="neutral",level="light";
const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="Appearance";details.append(summary);
const panel=document.createElement("div");panel.className="cs-panel";
const familyGroup=document.createElement("div"),levelGroup=document.createElement("div");familyGroup.className=levelGroup.className="cs-options";familyGroup.setAttribute("role","group");familyGroup.setAttribute("aria-label","Color family");levelGroup.setAttribute("role","group");levelGroup.setAttribute("aria-label","Brightness");
const familyButtons=new Map(),levelButtons=new Map();
for(const f of families){const b=button(f[0].toUpperCase()+f.slice(1),()=>{family=f;api.set(family+"-"+level)});b.dataset.csFamily=f;familyGroup.append(b);familyButtons.set(f,b)}
for(const l of levels){const b=button(l[0].toUpperCase()+l.slice(1),()=>{level=l;api.set(family+"-"+level)});levelGroup.append(b);levelButtons.set(l,b)}
const reset=button("Restore original",()=>api.reset()),system=button("System light/dark",()=>api.set("system"));
const live=document.createElement("span");live.className="cs-sr-only";live.setAttribute("role","status");
function sync(){const choice=api.get();if(api.ids.includes(choice)){[family,level]=choice.split("-")}for(const [f,b] of familyButtons)b.setAttribute("aria-pressed",String(api.ids.includes(choice)&&f===family));for(const [l,b] of levelButtons)b.setAttribute("aria-pressed",String(api.ids.includes(choice)&&l===level));reset.setAttribute("aria-pressed",String(choice==="original"));system.setAttribute("aria-pressed",String(choice==="system"));summary.textContent=choice==="original"?"Appearance": "Appearance: "+choice.replace("-"," ")}
details.addEventListener("keydown",e=>{if(e.key==="Escape"&&details.open){details.open=false;summary.focus();e.preventDefault()}});
document.addEventListener("chromashift:change",e=>{sync();live.textContent="Appearance: "+e.detail.active.replace("-"," ")});
panel.append(familyGroup,levelGroup,system,reset,live);details.append(panel);el.append(details);sync();
})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
