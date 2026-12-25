importScripts('shared.js','updater.js');
Updater.start();
/* The shortcut switches between Original and the mode last used on the site, or Dark. */
chrome.commands.onCommand.addListener(async(command,tab)=>{
 if(command!=='toggle-site'||!tab?.id)return;
 try{
  const s=await chrome.tabs.sendMessage(tab.id,{type:'state'},{frameId:0});
  if(s.state!=='ready')return;
  const key='last:'+s.host,last=(await chrome.storage.local.get(key))[key];
  if(s.active==='original')await CS.setSite(s.host,CS.valid(last)&&last!=='original'?last:'dark');
  else{await chrome.storage.local.set({[key]:s.active});await CS.setSite(s.host,'original')}
 }catch{/* a page Chrome does not allow */}
});
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(sender.id!==chrome.runtime.id||m?.type!=='update-now'||!sender.url?.startsWith(chrome.runtime.getURL('popup.html')))return;
 Updater.check().then(reply,e=>reply({error:e.message}));return true;
});
