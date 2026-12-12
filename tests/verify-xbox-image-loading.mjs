import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(0),browser=await launch(),results=[];
const preview=process.env.ARTWORK_PREVIEW??'artwork-loading-fix.html';
try{
 for(const theme of ['xbox','blades','nxe','kinect','metro']){
  const p=await browser.newPage({viewport:{width:1304,height:1000}}),errors=[];let rejected=0,rejectedCovers=0;p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{if(route.request().resourceType()==='image'){rejected++;if(route.request().url().includes('/missing-cover/'))rejectedCovers++;await new Promise(r=>setTimeout(r,35));await route.fulfill({status:404,body:''});}else await route.continue();});
  await p.addInitScript(()=>{window.__referenceTitles=Array.from({length:30},(_,i)=>'Missing Xbox Game '+i);window.__referenceArt=Object.fromEntries(window.__referenceTitles.map((name,i)=>[name,Object.fromEntries(['portrait','landscape','hero','logo'].map(kind=>[kind,['https://art.test/missing-cover/'+i+'/'+kind+'.png']]))]));window.badArtworkFrames=[];window.sampleArtwork=()=>{for(const image of document.querySelectorAll('img')){const s=getComputedStyle(image);if(s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0&&image.getClientRects().length&&(!image.complete||!image.naturalWidth))window.badArtworkFrames.push(image.getAttribute('src')?.slice(0,100));}window.artworkFrame=requestAnimationFrame(window.sampleArtwork);};window.sampleArtwork();});
  await p.goto(url.replace('preview.html',preview)+`?theme=${theme==='xbox'?'xbox':'x360'}&xs=${theme}&demoGames=30&still=1&embed=1`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.__updateTheme);await p.evaluate(()=>window.__updateTheme({bootIntro:false,hubStartupAnimation:false,themeStartupIntros:{xbox:false,x360:false},originalConsoleArtwork:false}));await p.locator('[data-dht-root]').waitFor();await p.waitForTimeout(1400);
  for(const button of [12,12,11,6,5]){await p.evaluate(button=>window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:button})),button);await p.waitForTimeout(140);}
  await p.evaluate(()=>window.__openPlace('library'));await p.waitForTimeout(1200);const bad=await p.evaluate(()=>[...new Set(window.badArtworkFrames)]);assert.deepEqual(bad,[],`${theme}: pending or broken image became paintable`);assert(rejectedCovers>0,`${theme}: test must actually reject game-cover requests`);assert.deepEqual(errors,[],`${theme}: browser errors`);
  mkdirSync('out/artwork-loading',{recursive:true});await p.locator('[data-dht-root]').screenshot({path:`out/artwork-loading/${theme}.png`});results.push({theme,rejected,rejectedCovers,brokenImageFrames:0,pass:true});console.log('PASS Xbox missing-image guard',theme,rejectedCovers,'rejected game-cover requests');await p.close();
 }
 writeFileSync('out/artwork-loading/checks.json',JSON.stringify(results,null,2));
}finally{await browser.close();server.closeAllConnections();server.close();}
