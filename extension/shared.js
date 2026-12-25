/* ChromaShift for Chrome. Settings and the rules for choosing a mode. */
const CS={
 modes:[['light','Light'],['sepia','Sepia'],['dim','Dim'],['dark','Dark'],['oled','OLED Black'],['contrast','High Contrast']],
 darkModes:['dim','dark','oled'],
 valid:m=>m==='original'||CS.modes.some(([id])=>id===m),
 site:host=>String(host||'').toLowerCase().replace(/^www\./,'').replace(/\.$/,''),
 /* settings: {fallback, whenDark, sites:{host:mode}, problems:[]} */
 clean(s={}){
  const sites=Object.fromEntries(Object.entries(s.sites||{}).filter(([h,m])=>h&&CS.valid(m)));
  return {fallback:CS.valid(s.fallback)?s.fallback:'original',whenDark:s.whenDark===true,sites,problems:Array.isArray(s.problems)?s.problems.slice(0,200):[]};
 },
 /* A site's own choice wins. The default can wait for the computer's dark mode, and leaves dark sites alone. */
 choose(s,host,{systemDark=false,siteDark=false}={}){
  const own=s.sites[host];
  if(own)return own;
  if(s.whenDark&&!systemDark)return 'original';
  if(siteDark&&CS.darkModes.includes(s.fallback))return 'original';
  return s.fallback;
 },
 async load(){return CS.clean((await chrome.storage.local.get('settings')).settings)},
 // One change at a time, so two quick clicks cannot overwrite each other.
 change(fn){return CS.queue=(CS.queue||Promise.resolve()).catch(()=>{}).then(async()=>{const s=await CS.load();fn(s);await chrome.storage.local.set({settings:CS.clean(s)});return s})},
 /* undefined removes the site's own choice */
 setSite:(host,mode)=>CS.change(s=>{if(mode===undefined)delete s.sites[host];else s.sites[host]=mode})
};
if(typeof module==='object'&&module.exports)module.exports=CS;
