import{launch}from'./browser.mjs';import{startPreviewServer}from'../preview/server.mjs';import assert from'node:assert/strict';import{mkdirSync}from'node:fs';
const out='out/qam-review';mkdirSync(out,{recursive:true});const{server,url}=await startPreviewServer(),b=await launch();
try{const p=await b.newPage({viewport:{width:480,height:800},recordVideo:{dir:out+'/recordings',size:{width:480,height:800}}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{const latest={channel:'experimental',version:'1.10.11',build:128,attempt:1,tag:'experimental-v1.10.11-128-1',assetUrl:'https://example.test/plugin.zip'};window.__pluginUpdateStatus={success:true,currentChannel:'experimental',channelKnown:true,currentVersion:'1.10.11',currentBuild:126,releases:[latest],latest,updateAvailable:true,stale:false};});await p.goto(new URL('/preview/qam.html?theme=wiiu',url).href);await p.waitForFunction(()=>window.__qamSettings);await p.waitForTimeout(350);
const panel=p.locator('.dht-qam-panel');const button=name=>panel.getByRole('button',{name,exact:true});
const open=async name=>{await button(name+' ›').click();await p.waitForTimeout(100)};const back=async()=>{await button('← Back').click();await p.waitForTimeout(80)};
assert.equal(await panel.getByText('Show advanced options',{exact:true}).count(),0);assert.equal(await panel.locator('[data-qam-page]').count(),5);assert.equal(await button('Updates ›').count(),0);await panel.locator('[data-qam-updates]').getByText('Update available: 1.10.11 · build 128',{exact:true}).waitFor();await p.screenshot({path:out+'/home.png'});
await open('Theme settings');await button('Unique settings ›').waitFor();assert.equal(await button('Global settings ›').count(),0);await p.screenshot({path:out+'/theme.png'});
await button('Games and artwork ›').click();await button('Library and layout ›').click();await button('Icon size · 100% · default ›').click();await button('75%').click();assert.equal(await p.evaluate(()=>window.__qamSettings().iconSizes.wiiu),75);await button('Icon size · 75% ›').waitFor();assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Icon size · 75% ›');
await back();await back();await back();assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Theme settings ›');
await p.evaluate(()=>window.__qamUpdate({sfxVolume:73,musicVolume:37}));await open('Audio · all themes');assert.deepEqual(await panel.locator('[data-qam-control=slider] output').allTextContents(),['73','37']);assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),73);await p.getByRole('slider',{name:'Sound volume',exact:true}).fill('65');assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),65);await p.getByRole('checkbox',{name:'Background music',exact:true}).uncheck();assert.equal(await p.evaluate(()=>window.__qamSettings().backgroundMusic),false);await p.screenshot({path:out+'/audio.png'});await back();assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Audio · all themes ›');
await open('Global settings');await button('Integration ›').click();await p.getByRole('checkbox',{name:'Themed Quick Access',exact:true}).uncheck();assert.equal(await p.locator('#dht-quick-access-skin').count(),0);await p.getByRole('checkbox',{name:'Themed Quick Access',exact:true}).check();await p.locator('#dht-quick-access-skin').waitFor({state:'attached'});await button('Keyboard ›').click();await p.getByRole('checkbox',{name:'Themed keyboard',exact:true}).check();await p.getByRole('slider',{name:'Keyboard spacing (px)',exact:true}).fill('2.5');assert.equal(await p.evaluate(()=>window.__qamSettings().keyboardSpacing),2.5);await p.screenshot({path:out+'/keyboard.png'});await back();await back();await button('Profile · all themes ›').click();await p.getByRole('textbox',{name:'Profile name',exact:true}).fill('Test profile');await button('Save profile name').click();assert.equal(await p.evaluate(()=>window.__qamSettings().profileName),'Test profile');await back();await back();
await p.evaluate(()=>{window.__downloadProgress={busy:true,id:'wiiu',percent:42,message:'Downloading Wii U resources'};window.__communityProgress={busy:false,id:'failed-theme',percent:0,message:'Download failed: sample network interruption'};});await open('Downloads');await p.getByText('Downloading Wii U resources',{exact:true}).waitFor();await p.getByText('Download failed: sample network interruption',{exact:true}).waitFor();await p.screenshot({path:out+'/downloads.png'});await back();
assert.equal(await panel.getAttribute('data-qam-page-active'),'home');await panel.getByText('Update available: 1.10.11 · build 128',{exact:true}).waitFor();
assert.equal(await panel.getByRole('button',{name:'Update to 1.10.11 · build 128',exact:true}).count(),1);
await panel.getByRole('button',{name:'Update to 1.10.11 · build 128',exact:true}).scrollIntoViewIfNeeded();await p.screenshot({path:out+'/updates.png'});
await open('Troubleshooting');await p.screenshot({path:out+'/troubleshooting.png'});assert.equal(await p.getByText('Diagnostics',{exact:true}).count(),1);await p.setViewportSize({width:480,height:420});
const last=panel.getByRole('button',{name:'Add a theme from a file',exact:true});
await last.scrollIntoViewIfNeeded();
const cutoff=await last.evaluate(e=>{const scroller=e.closest('.preview-qam-scroll');return {scroll:scroller.scrollTop,visible:e.getBoundingClientRect().bottom<=scroller.getBoundingClientRect().bottom+1&&e.getBoundingClientRect().top>=scroller.getBoundingClientRect().top-1};});
assert(cutoff.scroll>0&&cutoff.visible,'Native scroller exposes rows below the old Quick Access cutoff');
await p.screenshot({path:out+'/troubleshooting-scroll-end.png'});
await p.setViewportSize({width:480,height:800});
await button('Rescan packs and theme files').click();await p.getByText('Packs and theme files refreshed.',{exact:true}).waitFor();await p.keyboard.press('Escape');assert.equal(await panel.getAttribute('data-qam-page-active'),'home');assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Troubleshooting ›');
for(const theme of['retrovision','x360','ps5']){await p.evaluate(theme=>window.__qamUpdate({theme,activeTheme:theme}),theme);await open('Theme settings');await p.screenshot({path:out+'/theme-'+theme+'.png'});await button('Appearance ›').waitFor();await back();}
await p.evaluate(()=>{const frame=document.createElement('iframe');frame.id='qam-window-test';frame.style.display='none';document.body.append(frame);window.SteamUIStore={WindowStore:{SteamUIWindows:[{BrowserWindow:{document:frame.contentDocument}}]}};});
await p.waitForFunction(()=>document.querySelector('#qam-window-test')?.contentDocument?.getElementById('dht-quick-access-skin'));
await p.evaluate(()=>window.__qamUpdate({quickAccessSkin:false}));assert.equal(await p.evaluate(()=>!!document.querySelector('#qam-window-test')?.contentDocument?.getElementById('dht-quick-access-skin')),false);
await p.evaluate(()=>window.__qamUpdate({quickAccessSkin:true}));await p.waitForFunction(()=>document.querySelector('#qam-window-test')?.contentDocument?.getElementById('dht-quick-access-skin'));
await p.evaluate(()=>{
  window.__avatarMode='legacy';
  window.__avatarEngineCall=async (name,args)=>{
    if(name==='x360_engine_set_mode')window.__avatarMode=args[0];
    return {mode:window.__avatarMode,ready:false};
  };
  window.__qamUpdate({theme:'x360',activeTheme:'x360'});
});
await open('Theme settings');await open('Unique settings');
await button('Avatar renderer · Legacy avatars ›').click();
await button('Stock avatars (when installed)').click();
await button('Avatar renderer · Stock avatars (when installed) ›').click();
await button('Legacy avatars').click();
await button('Avatar renderer · Legacy avatars ›').waitFor();
assert.equal(await p.evaluate(()=>window.__avatarMode),'legacy');
assert.deepEqual(errors,[]);await p.close();await p.video().saveAs(out+'/quick-access.webm');console.log('PASS compact root, shared settings, values, scope, sliders, text, downloads, rescan, Back and keyboard focus');
}finally{await b.close();server.closeAllConnections();server.close();}
