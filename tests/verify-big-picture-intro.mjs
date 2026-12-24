import assert from 'node:assert/strict';
import {launch} from './browser.mjs';import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
const open=async page=>{
 await page.route('https://**',r=>r.abort());
 await page.goto(url+'?theme=vita&still=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-dht-root]').waitFor();
};
try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await open(p);
 await p.evaluate(()=>{window.__frameMediaGate=new Promise(r=>window.finishIntroMedia=r);window.__updateTheme({theme:'old-big-picture',activeTheme:'old-big-picture',animations:true});});
 await p.locator('[data-theme-resource-progress=old-big-picture]').waitFor();assert.equal(await p.locator('.dht-console-video').count(),0,'Intro waits for verified media');await p.evaluate(()=>finishIntroMedia());
 const intro=p.locator('.dht-console-video[data-console="old-big-picture"]');await intro.waitFor();const video=intro.locator('video');await video.waitFor();assert.match(await video.getAttribute('src'),/\/old-big-picture\/intro\.mp4$/);
 await p.waitForFunction(()=>{const v=document.querySelector('.dht-console-video video');return v&&!v.paused&&v.currentTime>.1;});assert.ok(Math.abs(await video.evaluate(v=>v.duration)-5.09)<.2);await p.keyboard.press('Enter');await intro.waitFor({state:'detached'});await p.locator('[data-react-theme=old-big-picture] .home-tile.library:focus').waitFor();
 await p.evaluate(()=>window.__updateTheme({theme:'old-beta-big-picture',activeTheme:'old-beta-big-picture'}));const beta=p.locator('.dht-console-video[data-console="old-beta-big-picture"]');await beta.waitFor();assert.match(await beta.locator('video').getAttribute('src'),/\/old-big-picture\/intro\.mp4$/,'Beta reuses the same downloaded original');await beta.click();await beta.waitFor({state:'detached'});
 await p.close();
 // Each dashboard should prefer its own cached catalog clip over the shared MP4.
 for(const [theme,asset] of [['old-big-picture','psp'],['old-beta-big-picture','ps5']]){
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  const src='/defaults/assets/console-intros/'+asset+'.webm';
  await page.addInitScript(({theme,src})=>{window.__defaultIntros={[theme]:{ok:true,url:src}};},{theme,src});
  await open(page);
  await page.evaluate(theme=>window.__updateTheme({theme,activeTheme:theme,animations:true}),theme);
  await page.waitForFunction(src=>{const v=document.querySelector('.dht-console-video video');return v?.getAttribute('src')===src&&v.currentTime>.1;},src);
  await page.close();
 }
 // A stalled lookup or decoder must not expose a black skip screen.
 for(const failure of ['lookup','decoder']){
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await open(page);
  if(failure==='decoder')await page.route('**/stalled-intro.webm',()=>{ /* no media response */ });
  await page.evaluate(failure=>{
   const theme='old-beta-big-picture';
   const pending=new Promise(resolve=>{window.resolveIntro=resolve;});
   window.__defaultIntros={[theme]:failure==='lookup'?pending:{ok:true,url:'/stalled-intro.webm'}};
   if(failure==='decoder'){
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
     if(this.src.endsWith('/stalled-intro.webm'))return pending;
     return play.call(this);
    };
   }
   window.__updateTheme({theme,activeTheme:theme,animations:true});
  },failure);
  const overlay=page.locator('.dht-console-video[data-console="old-beta-big-picture"]');
  await overlay.waitFor({state:'attached'});
  await page.waitForFunction(()=>{
   const v=document.querySelector('.dht-console-video video');
   return v?.src.endsWith('/old-big-picture/intro.mp4')&&v.currentTime>.1&&getComputedStyle(v.parentElement).opacity==='1';
  },undefined,{timeout:5500});
  await page.evaluate(()=>window.resolveIntro({ok:true,url:'/late-intro.webm'}));
  await page.waitForTimeout(100);
  assert.match(await overlay.locator('video').getAttribute('src'),/intro\.mp4$/);
  await page.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS original Big Picture intro: verified media, real playback and skip for both classic and Beta dashboards');
}finally{await browser.close();server.closeAllConnections();server.close();}
