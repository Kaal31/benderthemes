import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 for(const theme of ['psp','x360']){
  const p=await browser.newPage();
  await p.addInitScript(theme=>{
   let cached=null;
   const download=new Promise(resolve=>window.completeIntro=()=>{
    cached={ok:true,url:'/defaults/assets/console-intros/'+theme+'.webm'};resolve(cached);
   });
   window.introCalls=0;
   window.__defaultIntros={};
   Object.defineProperty(window.__defaultIntros,theme,{get(){window.introCalls++;return cached??download;}});
  },theme);
  await p.goto(url+'?theme='+theme);
  await p.locator('[data-theme-loading="'+theme+'"]').waitFor();
  await p.waitForTimeout(10500);
  assert.equal(await p.locator('.dht-console-startup, .dht-console-video').count(),0,'No premature playback/fallback while downloading');
  assert.equal(await p.locator('[data-theme-loading="'+theme+'"]').count(),1);
  await p.evaluate(()=>window.completeIntro());
  await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.1);
  assert.equal(await p.locator('[data-theme-loading]').count(),0);
  assert.equal(await p.locator('.dht-console-startup').count(),0);
  await p.close();console.log('PASS '+theme+' upgrade waits for a slow external intro before playback');
 }
 const p=await browser.newPage();
 await p.addInitScript(()=>{window.__defaultIntros={psp:Promise.reject(new Error('offline'))};});
 await p.goto(url+'?theme=psp');
 await p.waitForFunction(()=>!!document.querySelector('.dht-console-video video, .dht-console-startup'));
 assert.equal(await p.locator('[data-theme-availability=error]').count(),0,'Optional intro failure does not mark an installed theme broken');
 console.log('PASS unavailable external intro still opens the installed theme');
}finally{await browser.close();server.closeAllConnections();server.close();}
