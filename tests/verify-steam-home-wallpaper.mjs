
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const bundle=await build({stdin:{contents:`
import {createRoot} from 'react-dom/client';
import {HomeSwitch} from './src/Home';
import {QuickAccessPanel} from './src/QuickAccessPanel';
import {getSettings,seedSettings,updateSettings} from './src/settings';
import {setWallpaperOverride} from './src/steam';
import {useState} from 'react';
seedSettings({enabled:false,steamHomeWallpaper:'wall.webm'});
setWallpaperOverride(name=>name==='wall.webm'?'/tests/fixtures/media/animated-wallpaper.webm':'/preview/missing.png');
window.__wallSettings=getSettings;
window.__wallFile=file=>updateSettings({steamHomeWallpaper:file});
function TestHome(){
 const [game,setGame]=useState(Number(new URLSearchParams(location.search).get('game') ?? 1));
 window.__switchHero=setGame;
 return <><HomeSwitch original={<main style={{position:'absolute',inset:0}}>
  {game===-1 && <div className="gamepadhomerecentgames_RecentGamesBackgroundContainer_fixture" style={{position:'absolute',inset:0,background:'#111'}}>
   <div className="gamepadhomerecentgames_RecentGamesBackground_fixture" style={{position:'absolute',inset:0,background:'#222'}}/>
  </div>}
  {(game<=0?[]:game===2?[1,2]:[game]).map(id=><div key={id} className="hero" style={{position:'absolute',inset:0}}>
   <img src={'/preview/game'+id+'_hero.jpg'} style={{width:'100%',height:'100%',opacity:id===2?.15:1}}/>
  </div>)}
  <button style={{position:'relative'}} onClick={()=>setGame(game+1)}>Next game</button>
 </main>}/>
 <aside style={{position:'absolute',right:0,top:0,overflow:'auto',height:180,width:300}}>
  <QuickAccessPanel diagnostics={null} importTheme={null} updates={()=>null}/>
 </aside></>;
}
createRoot(document.getElementById('root')).render(<TestHome/>);
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',jsx:'automatic',alias:{'@decky/ui':'./preview/stubs/qam-ui.tsx','@decky/api':'./preview/stubs/api.ts'}});
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/preview\/preview\.html(?:\?|$)/,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<div id="root"></div><script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>'}));
 await p.goto(url);
 const video=p.locator('.dht-steam-home-wallpaper');
 const hero=p.locator('img[data-dht-steam-wall-hero]');
 await hero.waitFor({state:'attached'});
 await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.currentTime>0});
 const checkpoint=await video.evaluate(async v=>{
  const layer=v.parentElement;
  v.playbackRate=.25;
  v.currentTime=v.duration*.45;
  await new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
  v.dataset.persisted='yes';
  window.__wallParent=layer.parentElement;
  window.__wallReconnected=false;
  new MutationObserver(records=>{
   if (records.some(r=>[...r.removedNodes].includes(layer))) window.__wallReconnected=true;
  }).observe(layer.parentElement,{childList:true});
  return v.currentTime;
 });
 const layer=video.locator('..');
 const before=await layer.boundingBox();
 assert.deepEqual(before,{x:0,y:0,width:1280,height:800});
 await p.getByRole('button',{name:'Next game'}).click();
 await p.waitForFunction(()=>document.querySelectorAll('img[data-dht-steam-wall-hero]').length===2);
 assert.equal(await p.locator('.hero img').evaluateAll(images=>images.every(img=>getComputedStyle(img).visibility==='hidden')),true,'Neither Steam hero can flash during its crossfade');
 await p.evaluate(()=>window.__switchHero(0));
 await p.locator('.hero').waitFor({state:'detached'});
 assert.equal(await layer.evaluate(el=>getComputedStyle(el).visibility),'visible','Wallpaper stays visible between heroes');
 assert.deepEqual(await layer.boundingBox(),before);
 await p.evaluate(()=>window.__switchHero(-1));
 const shortcutBackground=p.locator('[class*="RecentGamesBackground_fixture"]');
 await shortcutBackground.waitFor({state:'attached'});
 assert.equal(await shortcutBackground.evaluate(el=>getComputedStyle(el).visibility),'hidden');
 assert.equal(await shortcutBackground.evaluate(el=>getComputedStyle(el.parentElement).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await layer.evaluate(el=>getComputedStyle(el).visibility),'visible');
 // Non-Steam and Steam artwork change geometry, including during hero zoom.
 await shortcutBackground.evaluate(el=>{el.parentElement.style.height='72%';el.style.transform='scale(1.12)'});
 await p.waitForTimeout(100);
 assert.deepEqual(await layer.boundingBox(),before,'Shortcut must not resize or shift the wallpaper');
 await p.evaluate(()=>window.__switchHero(3));
 await hero.first().waitFor({state:'attached'});
 await hero.first().evaluate(el=>{el.style.height='78%';el.style.transform='translateX(-40px) scale(1.1)'});
 await p.waitForTimeout(100);
 assert.deepEqual(await layer.boundingBox(),before,'Hero zoom must not affect the wallpaper crop');
 await p.setViewportSize({width:1440,height:900});
 await p.waitForFunction(()=>document.querySelector('[data-dht-steam-wallpaper-layer]').offsetWidth===1440);
 assert.deepEqual(await layer.boundingBox(),{x:0,y:0,width:1440,height:900});
 await p.setViewportSize({width:1280,height:800});
 await hero.waitFor({state:'attached'});
 assert.equal(await video.getAttribute('data-persisted'),'yes','The same video survives a Steam hero remount');
 assert.equal(await layer.evaluate(el=>el.parentElement===window.__wallParent&&!window.__wallReconnected),true,'The media layer remains attached to its original parent');
 assert(await video.evaluate((v,time)=>!v.paused&&v.currentTime>=time-.1,checkpoint),'Playback continues through the swaps');
 await p.evaluate(()=>window.__wallFile('bad.png'));
 await hero.waitFor({state:'detached'});
 await p.evaluate(()=>window.__wallFile('wall.webm'));
 await hero.waitFor({state:'attached'});
 await p.evaluate(()=>window.__wallFile(''));
 await video.waitFor({state:'detached'});
 assert.equal(await p.locator('.hero img').evaluate(img=>getComputedStyle(img).visibility),'visible');
 for (const game of [-1,0]) {
  await p.goto(url+'?game='+game);
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.currentTime>0});
  assert.equal(await layer.evaluate(el=>getComputedStyle(el).visibility),'visible','Wallpaper plays on first load with a non-Steam shortcut focused');
  const toggle=p.getByRole('checkbox',{name:'Steam Home background',exact:true});
  assert.equal(await toggle.isChecked(),true);
  await toggle.uncheck();
  await video.waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>window.__wallSettings().steamHomeWallpaper),'wall.webm');
  if (game===-1) await shortcutBackground.waitFor({state:'visible'});
  await toggle.check();
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.currentTime>0});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS original Steam Home route, uninterrupted Steam and non-Steam playback, Quick Access toggle, and broken media fallback');
}finally{await browser.close();server.closeAllConnections();server.close();}
