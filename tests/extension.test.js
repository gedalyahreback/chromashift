const test=require('node:test'),assert=require('node:assert/strict'),CS=require('../extension/shared.js');
const s=o=>CS.clean(o);
test('a new user sees every site as it is',()=>assert.equal(CS.choose(s(),'a.com',{systemDark:true}),'original'));
test('a site choice beats the default, the computer and a dark site',()=>{const x=s({fallback:'dark',whenDark:true,sites:{'a.com':'sepia','b.com':'original','c.com':'oled'}});
 assert.equal(CS.choose(x,'a.com',{systemDark:false}),'sepia');assert.equal(CS.choose(x,'b.com',{systemDark:true}),'original');assert.equal(CS.choose(x,'c.com',{siteDark:true}),'oled')});
test('the default can wait for dark mode',()=>{const x=s({fallback:'dim',whenDark:true});assert.equal(CS.choose(x,'z.com'),'original');assert.equal(CS.choose(x,'z.com',{systemDark:true}),'dim')});
test('a default dark mode leaves dark sites alone, a light one does not',()=>{assert.equal(CS.choose(s({fallback:'dark'}),'z.com',{siteDark:true}),'original');assert.equal(CS.choose(s({fallback:'sepia'}),'z.com',{siteDark:true}),'sepia')});
test('damaged settings are repaired',()=>{const x=s({fallback:'evil',whenDark:'yes',sites:{'a.com':'x','b.com':'dim'},problems:'no'});assert.deepEqual(x,{fallback:'original',whenDark:false,sites:{'b.com':'dim'},problems:[]})});
test('www and letter case do not make a different site',()=>assert.equal(CS.site('WWW.Example.com.'),'example.com'));
