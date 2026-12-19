import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const out='out/unified-settings';mkdirSync(out,{recursive:true});
const {server,url}=await startPreviewServer(),browser=await launch();
try {
 const context=await browser.newContext({viewport:{width:480,height:800},recordVideo:{dir:out+'/recordings',size:{width:480,height:800}}});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const latest={channel:'experimental',version:'1.10.11',build:128,tag:'experimental-128',assetUrl:'https://example.test/plugin.zip'};window.__pluginUpdateStatus={success:true,currentChannel:'experimental',channelKnown:true,currentVersion:'1.10.11',currentBuild:126,releases:[latest,{...latest,channel:'stable',tag:'stable'}],latest,updateAvailable:true,stale:false};});
 await p.goto(new URL('/preview/qam.html?theme=wiiu&plugins=Continue,DeckScapes',url).href);await p.waitForFunction(()=>window.__qamRawSettings);
 const panel=p.locator('.dht-qam-panel'),btn=name=>panel.getByRole('button',{name,exact:true}),toggle=name=>panel.getByRole('checkbox',{name,exact:true}),back=async()=>btn('← Back').click();
 const main=async()=>{for(let i=0;i<8&&await btn('← Back').count();i++)await back()};
 const open=async()=>{await p.evaluate(()=>new Promise(requestAnimationFrame));await main();await btn('Screen and layout ›').waitFor()};
 await panel.getByText('Update available: 1.10.11 · build 128',{exact:true}).waitFor();
 assert.equal(await btn('Settings ›').count(),0,'Settings is an inline section, not an entry button');
 await panel.locator('.qam-section-title').getByText('Settings',{exact:true}).waitFor();
 const labels=await panel.getByRole('checkbox').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')));
 assert.equal(labels.length,7);
 assert.deepEqual(labels.slice(0,5),['Themed home screen','Steam Home background','Themed Quick Access','Themed store','Disable screensavers for all themes']);
 const wallpaper=toggle('Steam Home background');
 await wallpaper.uncheck();
 assert.equal(await p.evaluate(()=>window.__qamRawSettings().steamHomeWallpaperEnabled),false);
 await wallpaper.check();
 assert.equal(await p.evaluate(()=>window.__qamRawSettings().steamHomeWallpaperEnabled),true);
 assert.equal(await btn('Downloads ›').count(),0);assert.equal(await panel.getByRole('combobox',{name:'Release channel',exact:true}).count(),0);
 assert.equal(await panel.getByRole('combobox',{name:/Install.*version/i}).count(),0);
 assert.equal(await btn('Global settings ›').count(),0);assert.equal(await btn('Theme settings ›').count(),0);
 await p.screenshot({path:out+'/quick-access.png'});
 await toggle('Advanced settings').check();await btn('Downloads ›').waitFor();await panel.getByRole('combobox',{name:'Release channel',exact:true}).waitFor();
 await p.screenshot({path:out+'/advanced.png'});await toggle('Advanced settings').uncheck();assert.equal(await btn('Downloads ›').count(),0);
 await open();assert.equal(await toggle('Customize shared settings for this theme').isChecked(),false);await toggle('Customize shared settings for this theme').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/settings-shared.png'});
 const audio=async()=>btn('Sound and music ›').click();const volume=()=>panel.getByRole('slider',{name:'Sound volume',exact:true});
 await audio();await volume().fill('65');assert.equal(await p.evaluate(()=>window.__qamRawSettings().sfxVolume),65);await back();
 assert.equal(await panel.getAttribute('data-qam-page-active'),'home','Back returns directly to the main Quick Access page');
 assert.equal(await btn('Check for updates').count(),1,'main-page update controls remain present after returning');
 assert.equal(await btn('Sound and music ›').evaluate(e=>e===document.activeElement),true,'Back restores focus to the inline subcategory');
 await toggle('Customize shared settings for this theme').check();await audio();await volume().fill('30');assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),30);assert.equal(await p.evaluate(()=>window.__qamRawSettings().sfxVolume),65);
 await btn('Music playback ›').click();await toggle('Shuffle').check();assert.equal(await p.evaluate(()=>window.__qamSettings().musicShuffle),true);assert.equal(await p.evaluate(()=>window.__qamRawSettings().musicShuffle),false);await back();
 await p.screenshot({path:out+'/theme-only-audio.png'});await main();
 await p.evaluate(()=>window.__qamUpdate({theme:'ps5',activeTheme:'ps5'}));await open();assert.equal(await toggle('Customize shared settings for this theme').isChecked(),false);await audio();assert.equal(await volume().inputValue(),'65');await back();await toggle('Customize shared settings for this theme').check();await audio();await volume().fill('25');await main();
 await p.evaluate(()=>window.__qamUpdate({theme:'wiiu',activeTheme:'wiiu'}));await open();await audio();assert.equal(await volume().inputValue(),'30');await back();await toggle('Customize shared settings for this theme').uncheck();await audio();assert.equal(await volume().inputValue(),'65');await volume().fill('55');await back();await toggle('Customize shared settings for this theme').check();await audio();assert.equal(await volume().inputValue(),'30');
 await p.evaluate(()=>window.__qamSeed(JSON.parse(JSON.stringify(window.__qamRawSettings()))));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),30);
 await main();await open();assert.equal(await btn('Manage this theme ›').count(),0);await btn('Imported files ›').waitFor();await btn('Restore this theme’s settings ›').waitFor();await btn('Uninstall this theme ›').waitFor();assert.equal(await panel.getByRole('button',{name:/^Save as|^Rename|^Delete.*preset|^Saved setups/i}).count(),0);await p.screenshot({path:out+'/settings-management.png'});await btn('Uninstall this theme ›').click();await btn('Confirm: Uninstall this theme').waitFor();await btn('Cancel').click();await btn('Restore this theme’s settings ›').click();await btn('Confirm: Restore this theme’s settings').waitFor();await btn('Cancel').click();
 await p.evaluate(()=>window.__qamResetTheme('wiiu'));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),55);await main();await p.evaluate(()=>window.__qamUpdate({theme:'ps5',activeTheme:'ps5'}));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),25);
 // Upgrades retain legacy overrides until the user explicitly returns to shared values.
 await p.evaluate(()=>window.__qamSeed({theme:'wiiu',sfxVolume:70,themeOptions:{wiiu:{sfxVolume:20}}}));await open();assert.equal(await toggle('Customize shared settings for this theme').isChecked(),true);assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),20);await toggle('Customize shared settings for this theme').uncheck();assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),70);await toggle('Customize shared settings for this theme').check();assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),20);
 // Dashboard eras are distinct customization targets, despite sharing one layout.
 await main();await p.evaluate(()=>window.__qamSeed({theme:'x360',activeTheme:'x360:nxe',x360:{style:'nxe'},sfxVolume:80}));await open();await toggle('Customize shared settings for this theme').check();await audio();await volume().fill('35');await main();await p.evaluate(()=>window.__qamUpdate({activeTheme:'x360:kinect',x360:{...window.__qamRawSettings().x360,style:'kinect'}}));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),80);
 // Imported files sharing a console layout must not share customization copies.
 await main();await p.evaluate(()=>window.__qamSeed({theme:'wiiu',activeTheme:'wiiu',wiiuTheme:'Forest.utheme',sfxVolume:80}));await open();await toggle('Customize shared settings for this theme').check();await audio();await volume().fill('40');await main();await p.evaluate(()=>window.__qamUpdate({wiiuTheme:'Ocean.utheme'}));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),80);await p.evaluate(()=>window.__qamUpdate({wiiuTheme:'Forest.utheme'}));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),40);await p.evaluate(()=>window.__qamSeed(JSON.parse(JSON.stringify(window.__qamRawSettings()))));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),40);
 // Advanced tools remain functional without duplicating the main settings routes.
 await main();await toggle('Advanced settings').check();await btn('Downloads ›').click();await btn('Original console artwork ›').waitFor();await p.getByText('No active downloads',{exact:true}).waitFor();await main();await btn('Troubleshooting ›').click();await btn('Rescan packs and theme files').click();await p.getByText('Packs and theme files refreshed.',{exact:true}).waitFor();await main();
 await open();await btn('Plugin behavior ›').click();await btn('Steam integration ›').click();await btn('Keyboard ›').click();await toggle('Themed keyboard').check();await panel.getByRole('slider',{name:'Keyboard spacing (px)',exact:true}).fill('2.5');assert.equal(await p.evaluate(()=>window.__qamRawSettings().keyboardSpacing),2.5);await main();
 // A preset must not change the plugin-wide Hub style, even if an old saved setup contains it.
 await main();await p.evaluate(()=>window.__qamSeed({theme:'ps5',hubStyle:'neutral',userPresets:[{id:'my:9',name:'Legacy Hub style',base:'wiiu',theme:'wiiu',diff:{hubStyle:'ps3'}}]}));await p.evaluate(()=>window.__qamApplyPreset('my:9'));assert.equal(await p.evaluate(()=>window.__qamRawSettings().hubStyle),'neutral');
 // Invalid stored override values cannot reach theme renderers.
 await p.evaluate(()=>window.__qamSeed({theme:'wiiu',themeSharedSettings:{wiiu:{enabled:true,values:{sort:'invalid',sfxVolume:999,musicRepeat:'bad',enabled:false}}}}));assert.equal(await p.evaluate(()=>window.__qamSettings().sfxVolume),80);assert.equal(await p.evaluate(()=>window.__qamSettings().sort),'recent');
 // All registered theme roots render with the same single settings hierarchy.
 for(const theme of ['wii','wiiu','ps5','ps3','psp','x360','retrovision','feisar-home','switch','gameamp']){await main();await p.evaluate(theme=>window.__qamUpdate({theme,activeTheme:theme}),theme);await open();if(['ps5','feisar-home'].includes(theme)){await toggle('Customize shared settings for this theme').focus();await p.screenshot({path:out+'/focused-toggle-'+theme+'.png'});const color=await toggle('Customize shared settings for this theme').evaluate(e=>getComputedStyle(e.closest('.qam-field').querySelector('.qam-field-label')).color);assert.equal(color,theme==='ps5'?'rgb(23, 26, 34)':'rgb(42, 44, 72)');}await btn('Screen and layout ›').waitFor();assert.equal(await btn('Unique settings ›').count(),0);await btn('Screen and layout ›').click();await p.screenshot({path:out+'/screen-'+theme+'.png'});}
 // Artwork controls must be directly reachable, without repeating Games and covers.
 await main();
 const audited=await p.evaluate(()=>{
  const checked=[];
  for(const theme of window.__qamThemes){
   window.__qamSeed({theme:theme.id,activeTheme:theme.id,x360:{style:'nxe'}});
   const root=window.__qamThemeItems(),games=root.find(row=>row.label==='Games and covers').sub(),screen=root.find(row=>row.label==='Screen and layout').sub();
   if(games.some(row=>row.label==='Game artwork')||!games.some(row=>row.label.startsWith('Artwork source:')))throw Error(theme.id+' retains artwork wrapper or loses artwork source');
   if(screen.some(row=>row.label==='Pages and shortcuts'))throw Error(theme.id+' retains pages wrapper');
   if(theme.id!=='frame'&&!screen.some(row=>row.label==='Pages'))throw Error(theme.id+' loses Pages');
   if(!screen.some(row=>row.label==='Store sections'))throw Error(theme.id+' loses Store sections');
   checked.push(theme.id);
  }
  return checked;
 });
 for(const [theme,section,control,wrapper] of [
  ['x360','Games and covers','NXE game artwork','Game artwork'],
  ['gameamp','Sound and music','Visualizer','Audio'],
  ['silver','Games and covers','Surface beneath covers','Visuals'],
  ['wiiu','Screen and layout','Profile picture','Profile'],
  ['switch','Screen and layout','Time format','Clock and date'],
 ]){
  await main();await p.evaluate(theme=>window.__qamSeed({theme,activeTheme:theme==='x360'?'x360:nxe':theme,x360:{style:'nxe'}}),theme);
  await btn(section+' ›').click();assert.equal(await btn(wrapper+' ›').count(),0,theme+' redundant wrapper removed');
  const choice=panel.getByRole('button',{name:new RegExp('^'+control+'[ :·]')});await choice.waitFor();await choice.scrollIntoViewIfNeeded();await p.screenshot({path:out+'/direct-control-'+theme+'.png'});
  if(theme==='x360'){
   await choice.click();await btn('Capsule (portrait)').click();assert.equal(await p.evaluate(()=>window.__qamRawSettings().x360.nxeGameArtwork),'capsule');
   await choice.click();await btn('Wide (default)').click();assert.equal(await p.evaluate(()=>window.__qamRawSettings().x360.nxeGameArtwork),'wide');
  }
 }
 console.log('PASS direct artwork and page controls for '+audited.length+' themes, NXE artwork persistence and single-setting groups');
 assert.deepEqual(errors,[]);await p.close();await context.close();console.log('PASS unified menu, advanced visibility, updates, shared edits, retained overrides, reload, reset, legacy migration and Xbox era isolation');
} finally {await browser.close();server.closeAllConnections();server.close();}
