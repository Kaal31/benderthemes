import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const out='out/settings-connection-audit';mkdirSync(out,{recursive:true});
const {server,url}=await startPreviewServer(),browser=await launch();
try {
 const context=await browser.newContext({viewport:{width:480,height:800},recordVideo:{dir:out+'/recordings',size:{width:480,height:800}}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const release={channel:'experimental',version:'1.10.11',build:128,tag:'experimental-128',assetUrl:'https://example.test/plugin.zip'};window.__pluginUpdateStatus={success:true,currentChannel:'experimental',currentVersion:'1.10.11',currentBuild:126,releases:[{...release,channel:'stable',build:100,tag:'old-stable'},{...release,channel:'stable',build:150,tag:'new-stable'},release],latest:release,updateAvailable:true,stale:false};});
 await page.addInitScript(()=>{window.__dataThemes={base:location.origin+'/themes',themes:[{schema:1,id:'audit-frame',name:'Audit frame',layout:'frame',source:'bundled',frame:{entry:'index.html'}},{schema:1,id:'audit-native',name:'Audit native',layout:'native',source:'bundled',nativeInstalled:true,nativeSha256:'a'.repeat(64),native:{api:1,entry:'index.js'}}]};});
 await page.addInitScript(()=>{let stored=JSON.parse(localStorage.getItem('settings-audit-backend')||'null'),first=true;Object.defineProperty(window,'__previewSettings',{configurable:true,get:()=>stored,set:value=>{if(first&&stored){first=false;return}first=false;stored=value;localStorage.setItem('settings-audit-backend',JSON.stringify(value))}})});
 await page.goto(new URL('/preview/qam.html?theme=ps3',url).href);await page.waitForFunction(()=>window.__qamAudit?.allThemes().some(t=>t.id==='audit-frame')&&window.__qamAudit.allThemes().some(t=>t.id==='audit-native'));
 const panel=page.locator('.dht-qam-panel'),btn=name=>panel.getByRole('button',{name,exact:true}),toggle=name=>panel.getByRole('checkbox',{name,exact:true});
 const home=async()=>{for(let i=0;i<12&&await btn('← Back').count();i++)await btn('← Back').click()};
 const open=async()=>{await page.evaluate(()=>new Promise(requestAnimationFrame));await home();await btn('Screen and layout ›').waitFor()};
 // Reading menu definitions must not launch filesystem/network rescans on every render.
 assert.equal(await page.evaluate(()=>{
   let scans=0;Object.defineProperty(window,'__startupSplashes',{configurable:true,get(){scans++;return {}}});
   for(let i=0;i<5;i++)for(const item of window.__qamThemeItems())item.sub?.();
   delete window.__startupSplashes;return scans;
 }),0,'menu reads do not rescan installed resources');
 await open();await btn('Startup ›').click();await btn('Startup controls apply only to this theme').waitFor();
 assert.equal(await page.evaluate(()=>!!document.activeElement?.closest('[data-qam-setting]')&&!document.activeElement.matches(':disabled')),true,'category focus skips the disabled scope note');
 assert.equal(await btn('Shared controls apply to all themes').count(),0,'startup scope does not claim to be global');
 await page.screenshot({path:out+'/startup-scope.png'});
 // A theme change must discard submenu callbacks bound to the previous theme.
 await page.evaluate(()=>window.__qamSeed({theme:'wiiu',activeTheme:'wiiu',sfxVolume:80,themeSharedSettings:{wiiu:{enabled:true,values:{sfxVolume:25}},ps5:{enabled:true,values:{sfxVolume:45}}}}));
 await open();await btn('Sound and music ›').click();
 await page.evaluate(()=>window.__qamUpdate({theme:'ps5',activeTheme:'ps5'}));
 await btn('Sound and music ›').waitFor();await btn('Sound and music ›').click();
 await panel.getByRole('slider',{name:'Sound volume',exact:true}).fill('50');
 assert.deepEqual(await page.evaluate(()=>[window.__qamRawSettings().themeSharedSettings.wiiu.values.sfxVolume,window.__qamRawSettings().themeSharedSettings.ps5.values.sfxVolume]),[25,50],'theme switch does not retain callbacks for the old customization target');
 await page.screenshot({path:out+'/switched-theme-audio.png'});
 await page.evaluate(()=>window.__qamSeed({theme:'wiiu',activeTheme:'wiiu',wiiuTheme:'Forest.utheme'}));
 await open();await btn('Startup ›').click();await btn('Startup video for this skin ›').click();
 await page.evaluate(()=>window.__qamUpdate({wiiuTheme:'Ocean.utheme'}));
 await btn('Startup ›').waitFor();assert.equal(await btn('Use theme / packaged intro').count(),0,'switching imported files leaves the old assignment submenu');
 await page.evaluate(()=>window.__qamSeed({theme:'wiiu',activeTheme:'wiiu',themeScreensavers:{wiiu:{mode:'custom',media:['a'.repeat(64)+'.webm'],duration:60,shuffle:true,fit:'cover',transition:'none'}}}));
 await open();await btn('Screen and layout ›').click();await btn('Screensaver ›').click();await btn('Mode · This theme’s media ›').waitFor();await page.screenshot({path:out+'/screensaver-before-restore.png'});
 await open();await btn('Restore this theme’s settings ›').click();await btn('Confirm: Restore this theme’s settings').click();await btn('Screen and layout ›').click();await btn('Screensaver ›').click();await btn('Mode · Steam default ›').waitFor();await page.screenshot({path:out+'/screensaver-after-restore.png'});
 for(const theme of ['ps3','psp']){await home();await page.evaluate(theme=>window.__qamUpdate({theme,activeTheme:theme}),theme);await open();await btn('Games and covers ›').click();await btn('Folders and trailers ›').click();await toggle('Animated game icons').check();await toggle('Trailer sound').check();assert.deepEqual(await page.evaluate(()=>[window.__qamSettings().trailers.preview,window.__qamSettings().trailers.sound]),[true,true]);await page.screenshot({path:out+'/trailers-'+theme+'.png'});if(theme==='psp'){await open();await btn('Startup ›').click();await btn('Source themes ›').waitFor();await page.screenshot({path:out+'/psp-startup.png'});}}
 await home();await toggle('Advanced settings').check();await btn('Downloads ›').click();await page.getByText('No active downloads',{exact:true}).waitFor();await btn('Original console artwork ›').click();assert.equal(await page.getByText('No active downloads',{exact:true}).count(),0);await page.screenshot({path:out+'/resource-submenu.png'});await home();await panel.getByRole('combobox',{name:'Release channel',exact:true}).click();await panel.locator('.qam-options').getByText('Stable',{exact:true}).click();await btn('Switch to stable 1.10.11 · build 150').waitFor();assert.equal(await btn('Switch to stable 1.10.11 · build 100').count(),0);await page.screenshot({path:out+'/release-channel.png'});
 const report=await page.evaluate(()=>{
  const a=window.__qamAudit,baseline=JSON.parse(JSON.stringify(window.__qamRawSettings())),checks=[];
  const cases={clockShown:false,clock24:true,clockSeconds:true,dateFormat:'YMD',bgBrightness:60,animations:false,bgQuality:'half',tint:'month',gameArt:true,downloadStatus:false,sounds:false,sfxVolume:35,musicVolume:25,backgroundMusic:false,musicShuffle:true,musicRepeat:'one',musicCrossfade:4,aAction:'launch',sort:'alpha'};
  window.__qamSeed({theme:'wiiu',activeTheme:'wiiu'});a.setThemeCustomization(true);
  for(const key of a.STANDARD_KEYS){const raw=window.__qamRawSettings()[key];a.setSharedOption('wiiu',key,cases[key]);if(window.__qamSettings()[key]!==cases[key]||window.__qamRawSettings()[key]!==raw)throw Error('Scope isolation: '+key)}
  a.setThemeCustomization(false);for(const key of a.STANDARD_KEYS)a.setSharedOption('wiiu',key,cases[key]);
  for(const key of a.STANDARD_KEYS)if(window.__qamRawSettings()[key]!==cases[key])throw Error('Shared edit: '+key);
  checks.push('All '+a.STANDARD_KEYS.length+' shared controls write to the correct scope');
  window.__qamSeed({theme:'wiiu',sort:'alpha',sfxVolume:70,themeOptions:{wiiu:{sort:'invalid',sfxVolume:999,musicRepeat:'invalid',clockShown:false}}});
  if(window.__qamSettings().sort!=='alpha'||window.__qamSettings().sfxVolume!==70||window.__qamSettings().musicRepeat!=='off'||window.__qamSettings().clockShown!==false)throw Error('Invalid legacy overrides reached the renderer or valid legacy values were lost');
  checks.push('Legacy theme overrides validate values without discarding valid customization');
  const media='a'.repeat(64)+'.webm',saver={mode:'custom',media:[media],labels:{[media]:'Saved clip'},duration:60,shuffle:true,fit:'cover',transition:'none'};
  window.__qamSeed({theme:'wiiu',activeTheme:'wiiu',themeScreensavers:{wiiu:saver,ps5:saver},screensaversDisabled:true});
  window.__qamResetTheme('wiiu');const restored=window.__qamRawSettings();
  if(restored.themeScreensavers.wiiu.mode!=='steam'||restored.themeScreensavers.wiiu.duration!==15||restored.themeScreensavers.wiiu.shuffle||restored.themeScreensavers.wiiu.fit!=='contain'||restored.themeScreensavers.wiiu.transition!=='fade'||restored.themeScreensavers.wiiu.media[0]!==media||restored.themeScreensavers.wiiu.labels[media]!=='Saved clip'||restored.themeScreensavers.ps5.mode!=='custom'||!restored.screensaversDisabled)throw Error('Screensaver reset lost media, affected another theme/global settings, or left custom controls active');
  checks.push('Restore resets screensaver controls while retaining imported media and other themes');
  // An assigned library page must use its theme’s controls, not the home’s active copy.
  window.__qamSeed({theme:'ps5',activeTheme:'ps5',sfxVolume:80,themeSharedSettings:{ps5:{enabled:true,values:{sfxVolume:20}},wiiu:{enabled:true,values:{sfxVolume:45}}},pages:{library:'wiiu'}});
  if(a.pageSettings(window.__qamSettings(),'library').sfxVolume!==45)throw Error('Assigned page ignored its own overrides');
  window.__qamUpdate({themeSharedSettings:{...window.__qamRawSettings().themeSharedSettings,wiiu:{enabled:false,values:{sfxVolume:45}}}});
  if(a.pageSettings(window.__qamSettings(),'library').sfxVolume!==80)throw Error('Assigned page inherited home-only overrides');checks.push('Assigned pages use target overrides or shared defaults');
  window.__qamSeed({theme:'x360',activeTheme:'x360:nxe',x360:{style:'nxe',skin:'Pack.pkg',gamerpic:'Pic.pkg'},themeStartupIntros:{'x360:nxe':false,ps5:false},skinIntroVideos:{'["x360:nxe","Pack.pkg"]':'aaaaaaaaaaaaaaaaaaaaaaaa.webm','["ps5",""]':'bbbbbbbbbbbbbbbbbbbbbbbb.webm'}});window.__qamResetTheme('x360');let s=window.__qamRawSettings();if(s.x360.style!=='nxe'||s.x360.skin!=='Pack.pkg'||s.x360.gamerpic!=='Pic.pkg'||s.themeStartupIntros['x360:nxe']!==undefined||s.themeStartupIntros.ps5!==false||s.skinIntroVideos['["x360:nxe","Pack.pkg"]']||!s.skinIntroVideos['["ps5",""]'])throw Error('Xbox reset changed identity/resources or missed intro controls');
  window.__qamSeed({theme:'vita',activeTheme:'vita-look:sakura',vita:{look:'sakura'}});window.__qamResetTheme('vita');if(window.__qamRawSettings().vita.look!=='sakura')throw Error('Reset switched Vita look');
  window.__qamSeed({theme:'feisar-home',activeTheme:'feisar-home',frameData:{'feisar-home':{cards:24,shipFolder:'/kept/ships'},retrovision:{hideFooter:true}}});window.__qamResetTheme('feisar-home');s=window.__qamRawSettings();if(s.frameData['feisar-home'].cards||s.frameData['feisar-home'].shipFolder!=='/kept/ships'||s.frameData.retrovision.hideFooter!==true)throw Error('Theme-specific reset lost resources or missed controls');checks.push('Reset preserves look, files, other themes and resets startup/theme controls');
  const layouts=window.__qamThemes.filter(t=>!['native','frame'].includes(t.id)).map(t=>({id:t.id,layout:t.id}));
  const registered=a.allThemes().filter(t=>['native','frame'].includes(t.layout));
  const targets=[...layouts,...registered,...['blades','nxe','kinect','metro'].map(style=>({id:'x360:'+style,layout:'x360',style}))];const menus=[];
  for(const target of targets){window.__qamSeed({...baseline,theme:target.layout,activeTheme:target.id,x360:{...baseline.x360,style:target.style||'metro'}});const rows=window.__qamThemeItems(),paths=[];function walk(items,path,depth=0){if(depth>7)return;for(const item of items){const label=item.label;if(typeof label!=='string')throw Error('Invalid label');paths.push([...path,label].join(' / '));if(item.sub&&item.value===undefined)walk(item.sub(),[...path,label],depth+1)}}walk(rows,[]);if(rows.some(x=>['Unique settings','Global settings','Manage this theme','Presets'].includes(x.label)))throw Error('Obsolete hierarchy: '+target.id);for(const name of ['Screen and layout','Games and covers','Sound and music','Startup','Plugin behavior','Restore this theme’s settings','Uninstall this theme'])if(!rows.some(x=>x.label===name))throw Error(target.id+' missing '+name);menus.push({theme:target.id,paths});}
  return {checks,menus};
 });
 writeFileSync(out+'/report.json',JSON.stringify(report,null,2));
 // Uninstall the selected registered theme, never the entire frame/native layout.
 for(const [layout,id] of [['frame','audit-frame'],['native','audit-native']]){await home();await page.evaluate(([theme,activeTheme])=>window.__qamSeed({theme,activeTheme}),[layout,id]);await open();await btn('Uninstall this theme ›').click();await btn('Confirm: Uninstall this theme').click();await page.waitForFunction(id=>window.__qamRawSettings().hiddenThemeIds?.includes(id),id);assert.equal(await page.evaluate(layout=>!!window.__qamRawSettings().hiddenThemes?.includes(layout),layout),false);}
 // Exercise the backend callable/save boundary using a persistent browser fixture, not only an in-memory render.
 await home();await page.evaluate(()=>window.__qamSeed({theme:'wiiu',activeTheme:'wiiu'}));await open();await toggle('Customize shared settings for this theme').check();await btn('Sound and music ›').click();await panel.getByRole('slider',{name:'Sound volume',exact:true}).fill('40');await page.waitForFunction(()=>window.__previewSettings?.themeSharedSettings?.wiiu?.values.sfxVolume===40);await page.reload();await page.waitForFunction(()=>window.__qamSettings?.().sfxVolume===40);await open();assert.equal(await toggle('Customize shared settings for this theme').isChecked(),true);await page.screenshot({path:out+'/saved-after-reload.png'});
 assert.deepEqual(errors,[]);await page.close();await context.close();console.log('PASS '+report.menus.length+' theme trees; '+report.checks.join('; ')+'; backend save/reload, XMB controls, latest channel release and nested resources');
} finally {await browser.close();server.closeAllConnections();server.close()}
