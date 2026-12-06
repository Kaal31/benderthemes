import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 for(const theme of ['psp','x360','vita','wiiu']){
  const p=await browser.newPage();
  await p.addInitScript(theme=>{
   window.introCalls=0;
   window.__defaultIntros={};
   Object.defineProperty(window.__defaultIntros,theme,{get(){
    window.introCalls++;
    return {ok:true,url:'/defaults/assets/console-intros/'+(theme==='wiiu'?'wii':theme)+'.webm?fixture=curated'};
   }});
  },theme);
  await p.goto(url+'?theme='+theme);
  await p.waitForFunction(()=>document.querySelector('.dht-console-video video')?.currentTime>.1);
  const src=await p.locator('.dht-console-video video').getAttribute('src');
  if(theme==='psp'){
   assert.match(src,/\/defaults\/assets\/console-intros\/psp\.(mp4|webm)$/);
   assert.equal(await p.evaluate(()=>window.introCalls),0,'Unmatched PSP uses the bundled clip directly');
  }else{
   assert.match(src,/fixture=curated$/);
   assert.ok(await p.evaluate(()=>window.introCalls)>0,'Matched theme requests its catalog clip');
  }
  assert.equal(await p.locator('[data-theme-availability=error]').count(),0);
  await p.close();console.log('PASS '+theme+' selects its verified startup');
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
