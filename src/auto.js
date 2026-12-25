/* ChromaShift Auto — opt-in, local-only brand inference. */
(function(){
"use strict";
const modes=['light','sepia','dim','dark','oled','contrast'];
const tokens=['canvas','surface','hero','text','muted','border','action','action-text','accent'];
const encode=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
const decode=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const apply=(m,v)=>m.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]);
const fromLinear=v=>v.map(x=>encode(Math.max(0,Math.min(1,x)))*255);
const polar=([l,c,h])=>[l,c*Math.cos(h*Math.PI/180),c*Math.sin(h*Math.PI/180)];
const spaces={
 rgb:v=>v,
 hsl:([h,s,l])=>[0,8,4].map(n=>{const k=(((n+h/30)%12)+12)%12;return 255*(l/100-s/100*Math.min(l/100,1-l/100)*Math.max(-1,Math.min(k-3,9-k,1)))}),
 oklab:([l,a,b])=>fromLinear(apply([[4.0767416621,-3.3077115913,.2309699292],[-1.2684380046,2.6097574011,-.3413193965],[-.0041960863,-.7034186147,1.7076147010]],
  [l+.3963377774*a+.2158037573*b,l-.1055613458*a-.0638541728*b,l-.0894841775*a-1.2914855480*b].map(x=>x**3))),
 lab:([l,a,b])=>{
  const y=(l+16)/116,f=t=>t**3>216/24389?t**3:(116*t-16)*27/24389;
  return fromLinear(apply([[3.1341359570,-1.6173863322,-.4906619460],[-.9787955029,1.9162545673,.0334427312],[.0719553799,-.2289768264,1.4053860583]],[f(y+a/500)*.9642956764,f(y),f(y-b/200)*.8251046025]));
 },
 oklch:v=>spaces.oklab(polar(v)),lch:v=>spaces.lab(polar(v)),
 srgb:v=>v.map(x=>x*255),'srgb-linear':fromLinear,
 'display-p3':v=>fromLinear(apply([[1.2249401763,-.2249401763,0],[-.0420569547,1.0420569547,0],[-.0196375546,-.0786360456,1.0982736001]],v.map(decode)))
};
// What 100% means for each channel.
const full={rgb:[255,255,255],hsl:[1,100,100],oklab:[1,.4,.4],oklch:[1,.4,1],lab:[100,125,125],lch:[100,150,1]};
const units={deg:1,grad:.9,rad:180/Math.PI,turn:360};
/* Any CSS color a browser reports, as [r,g,b,alpha]; null when it is not one we understand. */
const parseAlpha=s=>{
 if(typeof s!=='string')return null;
 s=s.trim().toLowerCase();
 if(s==='transparent')return [0,0,0,0];
 if(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(s)){
  const h=s.length<6?s.slice(1).replace(/./g,'$&$&'):s.slice(1),v=h.match(/../g).map(x=>parseInt(x,16));
  return [...v.slice(0,3),v.length>3?v[3]/255:1];
 }
 const m=s.match(/^(rgb|hsl|oklab|oklch|lab|lch|color)a?\(([^()]*)\)$/);
 if(!m)return null;
 const parts=m[2].replace('/',' ').trim().split(/[\s,]+/);
 const space=m[1]==='color'?parts.shift():m[1];
 if(!Object.hasOwn(spaces,space)||parts.length<3||parts.length>4)return null;
 const v=parts.map((t,i)=>{
  if(t==='none')return 0;
  const n=t.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$/);
  if(!n)return NaN;
  return n[1]*(n[2]==='%'?(i===3?1:full[space]?.[i]??1)/100:n[2]?units[n[2]]:1);
 });
 if(v.some(Number.isNaN))return null;
 return [...spaces[space](v.slice(0,3)).map(x=>Math.max(0,Math.min(255,x))),v.length>3?Math.max(0,Math.min(1,v[3])):1];
};
const parse=s=>{const c=parseAlpha(s);return c&&c[3]===1?c.slice(0,3):null};
const hex=c=>'#'+c.map(n=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const lum=c=>c.map(v=>decode(v/255)).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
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
/* Gradients. Only the colors change; angles, positions and sizes stay as written. */
const colorToken=/(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*\)/g;
const rgba=c=>'rgb'+(c[3]<1?'a':'')+'('+c.slice(0,3).map(Math.round).join(', ')+(c[3]<1?', '+c[3]:'')+')';
// Dropping "in oklab" and the like keeps the blend between two stops predictable (plain sRGB).
const recolor=(image,fn)=>image.replace(/\(\s*in [^,()]+,/g,'(').replace(/ in [a-z][^,()]*(?=,)/g,'').replace(colorToken,t=>{const c=parseAlpha(t);return c[3]?rgba(fn(c)):rgba([...c.slice(0,3),0])});
/* What a background image is for: texture, glow, brand, text, or null when it should be left alone. */
function gradientKind(image,below,clipsText){
 if(!/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/.test(image)||/(?:url|image-set|cross-fade|element|paint)\(/.test(image))return null;
 const stops=(image.match(colorToken)||[]).map(parseAlpha);
 if(!stops.length||!stops.every(Boolean))return null;
 const seen=stops.filter(c=>c[3]);
 if(!seen.length)return null;
 if(clipsText)return {kind:'text',stops:seen};
 if(seen.every(c=>c[3]<=.2))return {kind:'texture',stops:seen};
 if(below&&seen.every(c=>distance(mix(below,c.slice(0,3),c[3]),below)<70))return {kind:'glow',stops:seen};
 const layers=(image.match(/-gradient\(/g)||[]).length;
 return layers===1&&stops.every(c=>c[3]===1)?{kind:'brand',stops:seen}:null;
}
/* Shift stops, keeping their hue, until one text color is readable at every point of the gradient. */
function fitGradient(stops,mode){
 const dark=['dim','dark','oled'].includes(mode),dim=mode==='oled'?.45:dark?.2:0;
 const start=stops.map(c=>mix(c.slice(0,3),black,dim));
 const attempt=text=>{
  const away=text===white?black:white;
  for(let goal=4.6;goal<9;goal+=.4){
   let cost=0;
   const out=start.map(c=>{for(let i=0;i<=100;i++){const x=mix(c,away,i/100).map(Math.round);if(ratio(x,text)>=goal){cost+=i;return x}}return away});
   if(out.every((c,i)=>!i||Array.from({length:9},(_,k)=>mix(out[i-1],c,k/8)).every(x=>ratio(x,text)>=4.5)))return {text,stops:out,cost};
  }
  return {text,stops:start.map(()=>away),cost:Infinity};
 };
 const light=attempt(white),deep=attempt(black);
 return dark||light.cost<=deep.cost?light:deep;
}
const moduleAPI={parse,infer,palette,ratio,modes,tokens,gradientKind,fitGradient,recolor};
if(typeof module==='object'&&module.exports){module.exports=moduleAPI;return;}
if(!window.ChromaShift)return;
const config=document.currentScript?.dataset||window.ChromaShiftConfig||{};
// For pages we do not control: follow later color changes, open shadow roots, borders and icons.
const live=String(config.live)==='true';
const scriptNonce=document.currentScript?.nonce;
function init(){
 const api=window.ChromaShift,root=document.documentElement;
 if(!live&&document.querySelector('style[data-cs-auto]'))return;
 const skip='script,style,link,meta,noscript,template,img,picture,svg,canvas,video,iframe,object,embed,[data-cs-selector],[data-cs-auto-control]';
 // Status regions and opted-out content: never recolored, only shielded from the colors around them.
 const keep='[data-cs-ignore],[role=alert],[role=status],[aria-live],[aria-invalid=true]';
 const interactive='button,[role=button],input[type=submit],input[type=button],a[class*="button"],a[class*="btn"]';
 const marks=['background','foreground','gradient','keep','border','fill','stroke'].map(k=>'data-cs-auto-'+k),marked=marks.map(a=>'['+a+']').join();
 // Per element: original backdrop color (null if unknown), text color, and the mapped surface its text sits on.
 const info=new WeakMap();
 const kept=new Map(),tints=new Map(),gradients=new Map();
 const sources=new WeakMap();
 const shadowSheet=live?new CSSStyleSheet():null,observers=new Map(),brandRules=new Map();
 let result,primary,sheet,paintRule,stopped=false;
 const near=c=>distance(c,primary)<80;
 // Rules also go to a sheet shared by the page's open shadow roots, where <html> is only reachable as a host context.
 const inShadow=css=>css.replaceAll('html[data-cs-palette] ',':host-context(html[data-cs-palette]) ').replaceAll('[data-cs-auto-measure] ',':host-context([data-cs-auto-measure]) ');
 const insert=(target,css)=>{target.insertRule(css,target.cssRules.length);return target.cssRules[target.cssRules.length-1]};
 const add=css=>shadowSheet?[insert(sheet,css),insert(shadowSheet,inShadow(css))]:[insert(sheet,css)];
 const adopt=target=>{const mine=target===document?sheet:shadowSheet;if(!target.adoptedStyleSheets.includes(mine))target.adoptedStyleSheets=[...target.adoptedStyleSheets,mine]};
 const above=el=>el.parentElement||(live&&el.getRootNode().host)||null;
 const clear=el=>marks.forEach(a=>el.removeAttribute(a));

 function measure(el,parent){
  const s=getComputedStyle(el),raw=parseAlpha(s.backgroundColor),alpha=raw?raw[3]:1,fg=parseAlpha(s.color);
  let below=parent?parent.back:null;
  if(el===root)below=/dark/.test(s.colorScheme)&&fg&&lum(fg.slice(0,3))>.5?[18,18,18]:white;
  const own=!raw||!alpha?null:alpha===1?raw.slice(0,3):below&&mix(below,raw.slice(0,3),alpha);
  const image=s.backgroundImage,clip=(s.webkitBackgroundClip||s.backgroundClip)==='text';
  const gradient=image!=='none'&&raw&&el!==root?gradientKind(image,own||below,clip):null;
  if(gradient)gradient.image=image;
  const side=live?['Top','Right','Bottom','Left'].filter(k=>parseFloat(s['border'+k+'Width'])>0&&!/none|hidden/.test(s['border'+k+'Style'])).map(k=>parseAlpha(s['border'+k+'Color'])):[];
  const decorated=!raw||(image!=='none'&&!gradient),brand=gradient&&gradient.kind==='brand';
  return {
   parent,decorated,gradient,alpha,own,fg,color:s.color,
   back:brand?gradient.stops.map(c=>c.slice(0,3)).reduce((a,c,i)=>mix(a,c,1/(i+1))):decorated||(alpha&&!own)?null:own||below,
   floating:/fixed|absolute/.test(s.position),
   hidden:s.display==='none'||s.visibility==='hidden'||s.opacity==='0',
   keep:el.matches(keep),control:el.matches(interactive),link:el.matches('a[href]'),
   semantic:el.matches('header,nav,main,section,article,aside,footer'),on:null,text:null,
   border:side.length>0&&side.every(c=>c&&c[3]>.04&&chroma(c.slice(0,3))<35),icons:null
  };
 }
 /* Read original colors for whole subtrees. Nothing is written here, so styles are computed once. */
 function read(tops){
  const list=[];
  const visit=el=>{
   const d=measure(el,info.get(above(el)));info.set(el,d);list.push([el,d]);
   if(live){
    for(const c of el.children)if(c.localName==='svg')(d.icons||=[]).push(...icon(c));
    if(el.shadowRoot&&!d.keep)enter(el.shadowRoot);
   }
   return d;
  };
  const enter=shadow=>{
   adopt(shadow);watch(shadow);
   for(const el of shadow.children)if(!el.matches(skip)&&!visit(el).keep)walk(el);
  };
  const walk=from=>{
   const tree=document.createTreeWalker(from,NodeFilter.SHOW_ELEMENT,{acceptNode:el=>el.matches(skip)||el.parentElement?.matches(keep)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
   while(tree.nextNode())visit(tree.currentNode);
  };
  for(const top of tops){
   if(top===root){visit(root);if(visit(document.body).keep)continue}
   else if(top.matches(skip)||visit(top).keep)continue;
   walk(top===root?document.body:top);
  }
  return list;
 }
 /* Small drawings in one neutral color are icons, and follow the text beside them. */
 function icon(svg){
  const box=getComputedStyle(svg),parts=[],seen=new Set();
  if(!(parseFloat(box.height)<=64&&parseFloat(box.width)<=240))return parts;
  for(const el of svg.querySelectorAll('path,circle,rect,ellipse,polygon,polyline,line,text,use')){
   if(el.closest('defs,clipPath,mask'))continue;
   if(parts.length>40)return [];
   const s=getComputedStyle(el);
   for(const k of ['fill','stroke']){
    if(s[k]==='none')continue;
    const c=parseAlpha(s[k]);
    if(!c||chroma(c.slice(0,3))>=35)return [];
    if(!c[3])continue;
    seen.add(hex(c));parts.push([el,k]);
   }
  }
  return seen.size===1?parts:[];
 }
 function sample(list){
  const samples=[];
  for(const [,d] of list.slice(0,1200)){
   if(d.hidden||d.keep)continue;
   const brand=d.gradient&&d.gradient.kind==='brand';
   if(brand&&d.control)for(const c of d.gradient.stops)samples.push({color:c.slice(0,3),weight:12/d.gradient.stops.length});
   if(!d.decorated&&!brand&&d.alpha===1)samples.push({color:d.own,weight:d.control?12:d.semantic?6:1});
   // Links in the browser's default blue say nothing about the brand.
   if(d.link&&d.fg&&d.fg[3]===1&&!['0,0,238','158,158,255'].includes(d.fg.slice(0,3).join()))samples.push({color:d.fg.slice(0,3),weight:4});
  }
  // Read conventional declared tokens fairly strongly; only accept actual color values.
  const rs=getComputedStyle(root),pen=document.createElement('canvas').getContext('2d');
  for(const key of ['--brand-primary','--brand-color','--primary-color','--color-primary','--wp--preset--color--primary']){
   const value=rs.getPropertyValue(key).trim();
   let color=parse(value);
   // Named colors and other notations: let the browser normalize them (invalid values stay black).
   if(!color&&value&&pen){pen.fillStyle='#000';pen.fillStyle=value;color=parse(pen.fillStyle)}
   if(color)samples.push({color,weight:18});
  }
  return samples;
 }
 /* Shield content we do not recolor: it keeps its own text color and, if see-through, its original backdrop. */
 function shield(el,d){
  const backdrop=(d.alpha===1&&d.own)||(d.gradient&&d.gradient.kind==='brand')?null:d.floating?null:d.own||(d.parent&&d.parent.back);
  const key=[d.color,backdrop,d.keep].join('|');
  if(!kept.has(key)){
   const id=kept.size,sel='html[data-cs-palette] [data-cs-auto-keep="'+id+'"]';
   kept.set(key,id);
   add(sel+'{color:'+d.color+' !important}');
   // An empty live region must not turn into a visible box.
   if(backdrop)add(sel+(d.keep?':not(:empty)':'')+'{background-color:'+hex(backdrop)+' !important}');
  }
  el.setAttribute('data-cs-auto-keep',kept.get(key));
 }
 function map(el,d){
  const {own,fg,control,link,semantic}=d,outer=d.parent?d.parent.on:null,page=el===root||el===document.body;
  let role=null;
  if(d.keep||d.decorated||(d.floating&&d.alpha&&d.alpha<.75));
  else if(d.gradient&&d.gradient.kind==='brand')role='gradient';
  else if(page)role='canvas';
  else if(own&&control&&near(own))role='action';
  else if(own&&chroma(own)<35)role=semantic&&el.matches('header,nav')?'hero':'surface';
  else if(own&&near(own)&&semantic)role='hero';
  if(role&&role!=='gradient')el.setAttribute('data-cs-auto-background',role);
  d.on=role||(d.keep||d.decorated||d.alpha?null:outer);
  if(live&&d.on&&d.border&&d.on!=='action')el.setAttribute('data-cs-auto-border',control||el.matches('input,select,textarea')?'field':'line');
  if(!d.on){if(outer)shield(el,d);return}
  if(d.gradient){
   const {kind,image,stops}=d.gradient,key=[kind,image,d.on].join('|');
   if(!gradients.has(key)){
    const name='gradient-'+gradients.size,rule=add('html[data-cs-palette] [data-cs-auto-gradient="'+name+'"]{}');
    gradients.set(key,{kind,image,stops,on:d.on,rule,below:d.own||d.back});
    if(kind==='brand')add('html[data-cs-palette] [data-cs-auto-foreground="'+name+'"]{color:var(--cs-auto-'+name+') !important}');
    gradients.get(key).name=name;
   }
   el.setAttribute('data-cs-auto-gradient',gradients.get(key).name);
   if(kind==='brand')d.on=gradients.get(key).name;
  }
  if(fg&&!fg[3]){for(const [part,k] of d.icons||[])part.setAttribute('data-cs-auto-'+k,'text');return}
  const c=fg&&fg.slice(0,3);
  if(d.on.startsWith('gradient-'))d.text=d.on;
  else if(d.on==='action')d.text='action-text';
  else if(link)d.text='accent';
  else if(!role&&d.parent.text&&d.color===d.parent.color)d.text=d.parent.text;
  else if(c&&chroma(c)>=35&&!near(c)){
   // Other colored text may carry meaning: keep the hue, and adjust it only as far as contrast needs.
   const key=hex(c);
   if(!tints.has(key)){
    tints.set(key,{name:'tint-'+tints.size,color:c});
    add('html[data-cs-palette] [data-cs-auto-foreground="'+tints.get(key).name+'"]{color:var(--cs-auto-'+tints.get(key).name+') !important}');
   }
   d.text=tints.get(key).name;
  }else d.text='text';
  el.setAttribute('data-cs-auto-foreground',d.text);
  for(const [part,k] of d.icons||[])part.setAttribute('data-cs-auto-'+k,'');
 }
 /* Fit gradients, colored text and logos to the palette in use, whichever family it comes from. */
 function paint(){
  const id=root.getAttribute('data-cs-palette');
  logos(id);
  if(!id||!(tints.size||gradients.size))return;
  const s=getComputedStyle(root),token=k=>parse(s.getPropertyValue('--cs-'+k).trim());
  const c=Object.fromEntries(['canvas','surface','hero','border','accent','action','action-text','text'].map(k=>[k,token(k)]));
  if(!Object.values(c).every(Boolean))return;
  const mode=id.split('-').pop(),goal=mode==='contrast'?7:4.5,flat=mode==='contrast'||mode==='oled';
  const bgs=[c.canvas,c.surface,c.hero],set=(rules,k,v)=>{for(const rule of rules)rule.style.setProperty(k,v,k.startsWith('--')?'':'important')};
  const tintOn=(rule,on,goal)=>{for(const {name,color} of tints.values())set(rule,'--cs-auto-'+name,hex(readable(color,on,goal)))};
  // Blending rounds differently per browser, so colors that only just pass get some room on a gradient.
  const onGradient=(rule,on)=>{set(rule,'--cs-accent',hex(readable(c.accent,on,goal+.15)));tintOn(rule,on,goal+.15)};
  tintOn(paintRule,bgs,goal);
  for(const {kind,image,stops,on,rule,below,name} of gradients.values()){
   for(const r of rule)r.style.cssText='';
   if(kind==='brand'){
    if(mode==='contrast'){
     set(rule,'background-image','none');set(rule,'background-color',hex(c.action));set(paintRule,'--cs-auto-'+name,hex(c['action-text']));
    }else{
     const fit=fitGradient(stops,mode);let i=0;
     set(rule,'background-image',recolor(image,()=>[...fit.stops[i++],1]));
     set(paintRule,'--cs-auto-'+name,hex(fit.text));
    }
   }else if(kind==='text'){
    set(rule,'background-image',mode==='contrast'?'none':recolor(image,x=>[...readable(x.slice(0,3),bgs,goal),1]));
    if(mode==='contrast')set(rule,'-webkit-text-fill-color',hex(c.text));
   }else if(flat)set(rule,'background-image','none');
   else if(kind==='texture'){
    set(rule,'background-image',recolor(image,x=>[...c.border,x[3]]));
    // Text can cross the lines, so links and colored text on a texture also have to clear those.
    const most=Math.max(...stops.map(x=>x[3])),crossed=bgs.map(bg=>mix(bg,c.border,1-(1-most)**2));
    onGradient(rule,[...bgs,...crossed]);
   }else{
    const base=c[on]||c.canvas,to=on==='hero'?c.surface:c.hero;
    set(rule,'background-image',recolor(image,x=>[...mix(base,to,below?Math.min(1,distance(x.slice(0,3),below)/20):1),x[3]]));
    onGradient(rule,bgs);
   }
  }
 }
 function logos(id){
  const dark=id&&/-(dim|dark|oled)$/.test(id);
  for(const img of document.querySelectorAll('img[data-cs-light-src],img[data-cs-dark-src]')){
   if(!sources.has(img))sources.set(img,img.getAttribute('src'));
   const want=(id&&img.getAttribute(dark?'data-cs-dark-src':'data-cs-light-src'))||sources.get(img);
   if(want!==img.getAttribute('src'))img.setAttribute('src',want);
  }
 }
 /* Run fn against the original page: palette off and transitions frozen, restored before the next paint. */
 function original(fn){
  const active=root.getAttribute('data-cs-palette');
  if(active===null)return fn();
  root.setAttribute('data-cs-auto-measure','');root.removeAttribute('data-cs-palette');
  try{return fn()}
  finally{
   root.setAttribute('data-cs-palette',active);
   getComputedStyle(root).color;
   root.removeAttribute('data-cs-auto-measure');
  }
 }
 function brand(found){
  result=found;primary=parse(result.primary);
  for(const m of modes){const p=palette(result.primary,m);for(const k of tokens)brandRules.get(m).style.setProperty('--cs-'+k,p[k])}
 }
 const style=document.createElement('style');
 try{
  if(!live){style.dataset.csAuto='true';if(scriptNonce)style.nonce=scriptNonce}
  const css=['[data-cs-auto-measure],[data-cs-auto-measure] *,[data-cs-auto-measure] ::before,[data-cs-auto-measure] ::after{transition:none !important}','html[data-cs-palette]{}'];
  for(const role of ['canvas','surface','hero','action']){
   const sel='html[data-cs-palette] [data-cs-auto-background="'+role+'"]';
   css.push(sel+',html[data-cs-palette][data-cs-auto-background="'+role+'"]{background-color:var(--cs-'+role+') !important}');
  }
  for(const role of ['text','accent','action-text']){
   const sel='html[data-cs-palette] [data-cs-auto-foreground="'+role+'"]';
   css.push(sel+',html[data-cs-palette][data-cs-auto-foreground="'+role+'"]{color:var(--cs-'+role+') !important}');
  }
  css.push('html[data-cs-palette] [data-cs-auto-foreground]::placeholder{color:var(--cs-muted) !important;opacity:1 !important}');
  if(live)css.push(
   'html[data-cs-palette] [data-cs-auto-border="line"]{border-color:color-mix(in srgb,var(--cs-border) var(--cs-auto-line,35%),var(--cs-surface)) !important}',
   'html[data-cs-palette] [data-cs-auto-border="field"]{border-color:var(--cs-border) !important}',
   'html[data-cs-palette] [data-cs-auto-fill=""]{fill:currentColor !important}','html[data-cs-palette] [data-cs-auto-stroke=""]{stroke:currentColor !important}',
   'html[data-cs-palette] [data-cs-auto-fill="text"]{fill:var(--cs-text) !important}','html[data-cs-palette] [data-cs-auto-stroke="text"]{stroke:var(--cs-text) !important}',
   'html[data-cs-palette$="-contrast"]{--cs-auto-line:100%}');
  css.push('details[data-cs-auto-control]{position:fixed;right:1rem;bottom:1rem;z-index:1000;max-width:min(23rem,calc(100vw - 2rem));background:var(--cs-surface,#fff);color:var(--cs-text,#17202a);border:1px solid currentColor;border-radius:.6rem;padding:.65rem;box-shadow:0 2px 12px #0002;font:inherit}');
  css.push('details[data-cs-auto-control] summary{cursor:pointer;min-height:24px}details[data-cs-auto-control] select{max-width:100%}');
  if(live){
   sheet=new CSSStyleSheet();
   sheet.replaceSync(css.join('\n'));shadowSheet.replaceSync(css.map(inShadow).join('\n'));
   adopt(document);
  }else{style.textContent=css.join('\n');document.head.append(style);sheet=style.sheet}
  if(!sheet||!sheet.cssRules.length)throw Error('Auto styling unavailable');
  paintRule=[sheet.cssRules[1]];
  original(()=>{
   const list=read([root]);
   for(const m of modes)brandRules.set(m,add(':root[data-cs-palette="brand-'+m+'"]{color-scheme:'+(['dim','dark','oled'].includes(m)?'dark':'light')+'}')[0]);
   brand(parse(config.brand)?{primary:config.brand,secondary:null,confidence:'saved'}:infer(sample(list)));
   for(const [el,d] of list)map(el,d);
  });
 }catch(err){
  style.remove();
  if(live&&sheet)document.adoptedStyleSheets=document.adoptedStyleSheets.filter(x=>x!==sheet);
  for(const el of [root,...document.querySelectorAll(marked)])clear(el);
  console.warn('ChromaShift Auto could not infer a theme',err);return;
 }
 document.addEventListener('chromashift:change',paint);
 api.registerBrand(modes.map(m=>'brand-'+m));
 paint();
 if(!live&&!document.querySelector('[data-cs-selector]')&&config.mount!=='false'){
  const panel=document.createElement('details');panel.dataset.csAutoControl='';
  const summary=document.createElement('summary');summary.textContent='Appearance';
  const control=document.createElement('div');control.dataset.csSelector='';control.setAttribute('aria-label','Appearance options');
  panel.append(summary,control);document.body.append(panel);
 }
 /* Map these subtrees again from their original colors. */
 function remap(nodes,again){
  const tops=[...nodes].filter(n=>{for(let p=above(n);p;p=above(p))if(nodes.has(p))return false;return true})
   .filter(n=>!n.closest(skip));
  if(!tops.length)return;
  // Copies carry the marks of the element they were cloned from.
  for(const top of tops)for(const el of [top,...top.querySelectorAll(marked)])clear(el);
  const fresh=tops.filter(n=>n===root||(above(n)&&!above(n).closest(keep)&&info.has(above(n))));
  if(!fresh.length)return;
  original(()=>{
   const list=read(fresh);
   // A page that was still empty at first says nothing about its brand, so look again.
   if(again&&result.confidence!=='saved'&&result.confidence!=='high'){const next=infer(sample(list));if(next.confidence!=='fallback')brand(next)}
   for(const [el,d] of list)map(el,d);
  });
  paint();
 }
 // Content added or moved later. Observer callbacks run before the next paint, so there is no flash.
 const added=records=>new Set(records.flatMap(r=>[...r.addedNodes]).filter(n=>n.nodeType===1&&n.isConnected));
 if(!live)new MutationObserver(records=>remap(added(records))).observe(document.body,{childList:true,subtree:true});
 /* Live pages can change constantly. Cheap updates run at once; the rest wait in proportion to what the last one cost. */
 const waiting=new Set();
 let timer=0,cost=0,whole=false;
 const colorsOf=text=>(String(text||'').match(/(?:background|color|border|fill|stroke)[^;]*/g)||[]).join();
 function flush(){
  clearTimeout(timer);timer=0;
  if(stopped||!document.body)return;
  const all=whole,nodes=all?new Set([root]):new Set([...waiting].filter(n=>n.isConnected));
  whole=false;waiting.clear();
  if(!nodes.size)return;
  const start=performance.now();
  adopt(document);
  try{remap(nodes,all||result.confidence==='fallback')}catch(err){console.debug('ChromaShift',err)}
  cost=performance.now()-start;
  document.dispatchEvent(new CustomEvent('chromashift:mapped'));
 }
 const later=()=>{timer||=setTimeout(flush,Math.min(1500,30+cost*8))};
 function changed(records){
  let soon=false;
  for(const n of added(records)){waiting.add(n);soon=true}
  for(const r of records){
   if(r.type!=='attributes')continue;
   if(r.attributeName==='style'&&colorsOf(r.oldValue)===colorsOf(r.target.getAttribute('style')))continue;
   if(r.attributeName!=='style'&&r.oldValue===r.target.getAttribute(r.attributeName))continue;
   if(r.target===root||r.target===document.body)whole=true;else waiting.add(r.target);
  }
  if(!waiting.size&&!whole)return;
  if(soon&&!timer&&cost<12&&waiting.size<200)flush();else later();
 }
 function watch(target){
  if(stopped||observers.has(target))return;
  const o=new MutationObserver(changed);
  o.observe(target,target===root?{attributes:true,attributeOldValue:true,attributeFilter:['class','style','data-theme','data-color-mode','data-bs-theme']}
   :{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class','style']});
  observers.set(target,o);
 }
 // A stylesheet that arrives late can recolor anything.
 const styled=e=>{if(e.target.localName==='link'){whole=true;later()}};
 function start(){stopped=false;watch(document.body);watch(root);addEventListener('load',styled,true)}
 if(live)start();
 const handle={palette:mode=>palette(result.primary,mode)};
 if(live)Object.defineProperties(handle,{
  brand:{enumerable:true,get:()=>({...result})},
  dark:{enumerable:true,get(){const b=info.get(document.body)?.back||info.get(root)?.back;return !!b&&lum(b)<.18}},
  refresh:{value(){whole=true;flush()}},
  stop:{value(){stopped=true;clearTimeout(timer);timer=0;for(const o of observers.values())o.disconnect();observers.clear();removeEventListener('load',styled,true)}},
  resume:{value(){if(stopped){start();whole=true;flush()}}}
 });
 else handle.brand=Object.freeze(result);
 window.ChromaShiftAuto=Object.freeze(handle);
 document.dispatchEvent(new CustomEvent('chromashift:inferred',{detail:result}));
}
if(config.start==='manual')window.ChromaShiftAuto=Object.freeze({start:init,palette});
else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();