(function(){
"use strict";
function init(){const api=window.ChromaShift;if(!api)return;
document.querySelectorAll("[data-cs-selector]").forEach(el=>{if(el.dataset.csReady)return;el.dataset.csReady="true";
const label=document.createElement("label");label.textContent="Appearance ";
const select=document.createElement("select");
for(const [v,t] of [["original","Original website"],["system","System light/dark"],...api.ids.map(id=>[id,id.split("-").map(s=>s==='teal'?'Dark Teal':s==='oled'?'OLED Black':s==='contrast'?'High Contrast':s[0].toUpperCase()+s.slice(1)).join(" · ")])]){if(v==='system'&&!api.system)continue;const opt=document.createElement("option");opt.value=v;opt.textContent=t;select.append(opt)}label.append(select);
const cycle=document.createElement("button");cycle.type="button";cycle.textContent="Cycle palette";
const reset=document.createElement("button");reset.type="button";reset.textContent="Restore original";
const live=document.createElement("span");live.className="cs-sr-only";live.setAttribute("role","status");
function sync(){select.value=api.get()}
select.addEventListener("change",()=>api.set(select.value));cycle.addEventListener("click",()=>api.cycle());reset.addEventListener("click",()=>api.reset());
document.addEventListener("chromashift:change",e=>{sync();live.textContent="Appearance: "+e.detail.active.replace("-"," ")});
el.append(label,cycle,reset,live);sync();
})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
