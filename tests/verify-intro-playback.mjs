import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const stubs={
 '@decky/api':`export const callable=()=>async()=>window.defaultIntro??{ok:true,url:null};`,
 './settings':`export const getSettings=()=>({sfxVolume:80});`,
 '../settings':`export const getSettings=()=>({sfxVolume:80});`,
 './assets':`export const loadAssets=()=>window.assets();`,
 './engine/registry':`export const bundledThemeFileUrl=()=>window.clip;`,
 '../diag':`export const logInfo=msg=>window.logs.push(msg);`,
 './diag':`export const logInfo=msg=>window.logs.push(msg);`,
 './lookState':`export const lookIdOf=s=>s.activeTheme||s.theme;export const fileOf=(s,t)=>s[t+'Skin']||s.switchTheme||'';`,
};
const result=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{RecordedConsoleStartup}from'./src/recordedConsoleStartup';import{introSkinKey,selectedIntroFile}from'./src/introIdentity';const root=createRoot(document.getElementById('root'));window.logs=[];window.done=0;window.mount=(theme='switch')=>root.render(<RecordedConsoleStartup key={++window.n} theme={theme} leaving={false} finish={()=>window.done++}/>);window.stop=()=>root.render(null);window.n=0;window.skinKey=introSkinKey;window.selected=selectedIntroFile;`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',plugins:[{name:'fixture',setup(b){b.onResolve({filter:/.*/},a=>a.path in stubs?{path:a.path,namespace:'fixture'}:null);b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:stubs[a.path],loader:'tsx',resolveDir:process.cwd()}));}}]});
mkdirSync('out/intro-playback',{recursive:true});
writeFileSync('out/intro-playback/index.html','<div id="root"></div><script>'+result.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script>');
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url.replace('/preview/preview.html','/out/intro-playback/index.html'));
 // Every shipped portable clip must produce actual decoded, advancing frames.
 for(const theme of ['iisu','n3ds','ps2','ps3','ps4','ps5','psp','switch','vita','wii','x360','xbox']){
  await p.evaluate(theme=>{window.assets=async()=>({[theme+'.webm']:'/defaults/assets/console-intros/'+theme+'.webm'});window.mount(theme);},theme);
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.videoWidth>0&&v.currentTime>.1;});
  assert.equal(await p.locator('.dht-console-startup').count(),0,theme+' uses a real video');
 }
 console.log('PASS all 12 portable console clips decode and play');
 for(const theme of ['psp','ps5']){
  await p.evaluate(theme=>{window.assets=async()=>({[theme+'.webm']:'/defaults/assets/console-intros/'+theme+'.webm',[theme+'.mp4']:'/defaults/assets/console-intros/'+theme+'.mp4'});window.mount(theme);},theme);
  await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
  assert.equal(await p.locator('.dht-console-startup').count(),0);
  console.log('PASS bundled '+theme+' video starts without a downloaded intro');
 }
 await p.evaluate(()=>{window.defaultIntro={ok:true,url:'/defaults/assets/console-intros/ps3.webm'};window.assets=async()=>({'switch.webm':'/defaults/assets/console-intros/switch.webm'});window.mount();});
 await p.waitForFunction(()=>document.querySelector('video')?.getAttribute('src')==='/defaults/assets/console-intros/switch.webm');
 await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
 await p.evaluate(()=>delete window.defaultIntro);
 console.log('PASS removed Switch catalog entry falls back to the bundled clip');
 await p.evaluate(()=>{window.defaultIntro={ok:true,url:'/defaults/assets/console-intros/vita.mp4'};window.assets=async()=>({'vita.webm':'/defaults/assets/console-intros/vita.webm'});window.mount('vita');});
 await p.waitForFunction(()=>document.querySelector('video')?.getAttribute('src')==='/defaults/assets/console-intros/vita.mp4'&&document.querySelector('video')?.currentTime>.1);
 await p.evaluate(()=>delete window.defaultIntro);
 console.log('PASS verified catalog assignment has priority for Vita');
 await p.evaluate(()=>{window.assets=async()=>({'switch.webm':'/defaults/assets/console-intros/switch.webm'});const play=HTMLMediaElement.prototype.play;window.restore=()=>HTMLMediaElement.prototype.play=play;let first=true;HTMLMediaElement.prototype.play=function(){if(first){first=false;return Promise.reject(new DOMException('Autoplay blocked','NotAllowedError'));}return play.call(this);};window.mount('switch');});
 await p.waitForFunction(()=>{const v=document.querySelector('video');return v?.muted&&!v.paused&&v.currentTime>.1;});await p.evaluate(()=>window.restore());
 console.log('PASS blocked autoplay retries muted');
 await p.route('**/broken-intro.webm',r=>r.fulfill({contentType:'video/webm',body:'bad video'}));
 await p.evaluate(()=>{window.assets=async()=>({'switch.webm':'/broken-intro.webm','switch.mp4':'/defaults/assets/console-intros/switch.mp4'});window.mount();});
 await p.waitForFunction(()=>document.querySelector('video')?.getAttribute('src')?.endsWith('switch.mp4'));
 assert.ok(await p.evaluate(()=>window.logs.some(s=>s.includes('media error')||s.includes('play rejected'))));
 console.log('PASS decode failure tries alternate encoding and logs the failure');
 await p.clock.install();
 await p.evaluate(()=>{window.assets=()=>new Promise(resolve=>window.resolveAssets=resolve);window.mount();});
 await p.waitForTimeout(50);await p.clock.runFor(10100);await p.locator('.dht-console-startup').waitFor();
 await p.evaluate(()=>window.resolveAssets({'switch.webm':'/defaults/assets/console-intros/switch.webm'}));await p.waitForTimeout(50);
 assert.equal(await p.locator('video').count(),0,'A late lookup never replaces an already-started fallback');
 await p.route('**/never-loads.webm',()=>{});
 await p.evaluate(()=>{const play=HTMLMediaElement.prototype.play;window.restore=()=>HTMLMediaElement.prototype.play=play;HTMLMediaElement.prototype.play=()=>Promise.resolve();window.assets=async()=>({'switch.webm':'/never-loads.webm'});window.mount();});
 await p.waitForTimeout(50);await p.clock.runFor(13100);await p.locator('.dht-console-startup').waitFor();
 await p.evaluate(()=>{window.stop();window.restore();});await p.waitForTimeout(50);const logs=await p.evaluate(()=>window.logs.length);await p.clock.runFor(130000);assert.equal(await p.evaluate(()=>window.logs.length),logs,'No callbacks after unmount');
 console.log('PASS lookup timeout, no-frame watchdog and cleanup');
 assert.equal(await p.evaluate(()=>{const a={theme:'switch',switchTheme:'forest'},b={theme:'switch',switchTheme:'neon'},c={theme:'wiiu',wiiuSkin:'forest'};const file='a'.repeat(24)+'.webm';const saved={[window.skinKey(a)]:file};return window.selected({...a,skinIntroVideos:saved})===file&&!window.selected({...b,skinIntroVideos:saved})&&!window.selected({...c,skinIntroVideos:saved});}),true);
 assert.deepEqual(errors,[]);console.log('PASS intro assignments remain isolated to their imported skin');
}finally{await browser.close();server.closeAllConnections();server.close();}
