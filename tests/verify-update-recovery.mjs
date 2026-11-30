import assert from 'node:assert/strict';import {build} from 'esbuild';import {launch} from './browser.mjs';
const stubs={
 '@decky/api':`export const callable=name=>(...args)=>window.rpc(name,...args);`,
 '@decky/ui':`import React from 'react';export const Navigation={};export const ButtonItem=({children,...p})=><button {...p}>{children}</button>;export const PanelSection=({children})=><section>{children}</section>;export const PanelSectionRow=PanelSection;export const DropdownItem=()=>null;export const ProgressBarWithInfo=()=>null;`,
 './settings':`const settings={theme:'ps4',activeTheme:'',x360:{style:'metro'},vita:{look:''},firmwareNotifications:true,dismissedFirmware:'',animations:false};export const useSettings=()=>settings;export const getSettings=()=>settings;export const updateSettings=p=>Object.assign(settings,typeof p==='function'?p(settings):p);`,
 './assets':`export const useAssets=()=>({});`,
 './input':`export const pushModalInput=()=>()=>{};`,
 './engine/registry':`export const activeTheme=()=>null;`,
 './diag':`export const logInfo=()=>{};`
};
const built=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{FirmwareNotice}from'./src/FirmwareNotice';import{checkFirmware}from'./src/Updates';import{watchUpdateChecks}from'./src/updatePolling';const root=createRoot(document.getElementById('root'));window.start=()=>root.render(<FirmwareNotice/>);window.stop=()=>root.unmount();window.checkFirmware=checkFirmware;window.watch=watchUpdateChecks;`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',plugins:[{name:'fixture',setup(b){b.onResolve({filter:/.*/},a=>a.path in stubs?{path:a.path,namespace:'fixture'}:null);b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:stubs[a.path],loader:'tsx',resolveDir:process.cwd()}));}}]});
const browser=await launch();
try{
 const setup=async mode=>{
  const page=await browser.newPage();page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));await page.clock.install({time:new Date('2026-11-30T10:00:00Z')});await page.setContent('<div id="root"></div>');
  await page.evaluate(mode=>{
   window.mode=mode;window.counts={};window.resumes=new Set();window.loader=new Set();window.available=!['retry','wake','focus','visibility','spotlight'].includes(mode);window.online=mode!=='offline';Object.defineProperty(navigator,'onLine',{get:()=>window.online});
   window.SteamClient={System:{RegisterForOnResumeFromSuspend:fn=>(window.resumes.add(fn),{unregister:()=>window.resumes.delete(fn)})}};
   window.DeckyBackend={addEventListener:(name,fn)=>window.loader.add(fn),removeEventListener:(name,fn)=>window.loader.delete(fn)};
   window.result=()=>({success:true,currentVersion:'1.0.0',releases:[],latest:window.available?{tag:'v1.0.1',version:'1.0.1',assetUrl:'https://github.com/example/release.zip',notes:''}:null,updateAvailable:window.available,stale:false});
   window.rpc=async name=>{
    const n=window.counts[name]=(window.counts[name]||0)+1;
    if(name==='spotlight_update_policy'){if(mode==='policy-retry'&&n===1)throw Error('backend starting');return {deckyUpInstalled:mode==='deckyup'};}
    if(name==='plugin_update_status'){
     if(mode==='pending')return new Promise(resolve=>window.finishCheck=()=>resolve(window.result()));
     if(mode==='retry'&&n===1)return {...window.result(),success:false,stale:true};
     return window.result();
    }
    if(name==='spotlight_update_status'){
     if(mode==='spotlight')return n===1?{plugins:[{error:'Offline'}],updateAvailable:false}:{plugins:[{id:'fixture',repo:'owner/fixture',name:'Fixture',currentVersion:'1.0.0',version:'1.0.1',zipUrl:'https://github.com/owner/fixture/update.zip',updateAvailable:true}],updateAvailable:true};
     return new Promise(()=>{}); // A hung scan must never block ThemeHub's release notice.
    }
    if(name==='community_update_status')return {updateCount:0,updates:[],errors:[]};return true;
   };
  },mode);
  await page.addScriptTag({content:built.outputFiles[0].text});await page.evaluate(()=>window.start());await page.waitForFunction(()=>window.counts.spotlight_update_policy>0);return page;
 };
 for(const mode of ['slow-spotlight','retry','wake','focus','visibility','offline','deckyup','policy-retry','pending','spotlight']){
  const page=await setup(mode);
  if(mode==='retry'){assert.equal(await page.locator('.dht-firmware').count(),0);await page.evaluate(()=>window.available=true);await page.clock.runFor(5001);}
  if(mode==='wake'){assert.equal(await page.locator('.dht-firmware').count(),0);await page.evaluate(()=>window.available=true);await page.clock.runFor(60001);await page.evaluate(()=>{for(const fn of window.resumes)fn();});}
  if(mode==='focus'||mode==='visibility'){assert.equal(await page.locator('.dht-firmware').count(),0);await page.evaluate(()=>window.available=true);await page.clock.runFor(60001);await page.evaluate(mode=>{if(mode==='focus')window.dispatchEvent(new Event('focus'));else document.dispatchEvent(new Event('visibilitychange'));},mode);}
  if(mode==='offline'){assert.equal(await page.evaluate(()=>window.counts.plugin_update_status||0),0);await page.evaluate(()=>{window.online=true;window.dispatchEvent(new Event('online'));});}
  if(mode==='policy-retry'){assert.equal(await page.locator('.dht-firmware').count(),0);await page.clock.runFor(5001);}
  if(mode==='pending'){
   await page.waitForFunction(()=>window.finishCheck);await page.evaluate(()=>{void window.checkFirmware(true);void window.checkFirmware(true);});assert.equal(await page.evaluate(()=>window.counts.plugin_update_status),1,'Forced and automatic checks share the pending request');await page.evaluate(()=>window.finishCheck());
  }
  if(mode==='spotlight')await page.clock.runFor(5001);
  if(mode==='deckyup'){await page.clock.runFor(6000);assert.equal(await page.locator('.dht-firmware').count(),0,'DeckyUp must suppress prompts even while Spotlight hangs');}
  else await page.locator('.dht-firmware').waitFor();
  const before=await page.evaluate(()=>{window.stop();return JSON.stringify(window.counts);});await page.clock.runFor(3600000);await page.evaluate(()=>window.dispatchEvent(new Event('online')));assert.equal(await page.evaluate(()=>JSON.stringify(window.counts)),before,'Unmount must cancel all retries and intervals');assert.equal(await page.evaluate(()=>window.resumes.size+window.loader.size),0,'All Steam and Decky subscriptions must be removed');assert.deepEqual(page.errors,[]);await page.close();console.log('PASS updater recovery:',mode);
 }
}finally{await browser.close();}
