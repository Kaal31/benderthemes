
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const bundle=await build({stdin:{contents:`
import {createRoot} from 'react-dom/client';
import {HomeSwitch} from './src/Home';
import {seedSettings,updateSettings} from './src/settings';
import {setWallpaperOverride} from './src/steam';
import {useState} from 'react';
seedSettings({enabled:false,steamHomeWallpaper:'wall.webm'});
setWallpaperOverride(name=>name==='wall.webm'?'/tests/fixtures/media/animated-wallpaper.webm':'/preview/missing.png');
window.__wallFile=file=>updateSettings({steamHomeWallpaper:file});
function TestHome(){
 const [game,setGame]=useState(1);
 return <HomeSwitch original={<main style={{position:'absolute',inset:0}}>
  <div key={game} className="hero" style={{position:'absolute',inset:0}}>
   <img src={'/preview/game'+game+'_hero.jpg'} style={{width:'100%',height:'100%'}}/>
  </div>
  <button style={{position:'relative'}} onClick={()=>setGame(game+1)}>Next game</button>
 </main>}/>;
}
createRoot(document.getElementById('root')).render(<TestHome/>);
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',jsx:'automatic',alias:{'@decky/ui':'./preview/stubs/ui.tsx','@decky/api':'./preview/stubs/api.ts'}});
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/preview/preview.html',route=>route.fulfill({contentType:'text/html',body:'<div id="root"></div><script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>'}));
 await p.goto(url);
 const video=p.locator('.dht-steam-home-wallpaper');
 const hero=p.locator('img[data-dht-steam-wall-hero]');
 await hero.waitFor({state:'attached'});
 await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.currentTime>0});
 const checkpoint=await video.evaluate(async v=>{
  v.dataset.persisted='yes';
  v.currentTime=v.duration*.55;
  await new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
  v.dispatchEvent(new Event('timeupdate'));
  // Emulate CEF resetting the playhead when Steam replaces the hero parent.
  const insert=Element.prototype.insertBefore;
  Element.prototype.insertBefore=function(node,before){
   const result=insert.call(this,node,before);
   if(node instanceof HTMLElement&&node.hasAttribute('data-dht-steam-wallpaper-layer')&&node.contains(v)){
    v.currentTime=0;
    Element.prototype.insertBefore=insert;
   }
   return result;
  };
  return v.currentTime;
 });
 await p.getByRole('button',{name:'Next game'}).click();
 await p.waitForFunction(()=>document.querySelector('img[data-dht-steam-wall-hero]')?.src.includes('game2_hero'));
 assert.equal(await video.getAttribute('data-persisted'),'yes','The player survives a Steam hero remount');
 assert(await video.evaluate((v,time)=>v.currentTime>=time-.12,checkpoint),'The playhead resumes near its pre-swap position');
 await p.waitForFunction(()=>{const v=document.querySelector('video');return v&&!v.paused&&v.currentTime>0});
 await p.evaluate(()=>window.__wallFile('bad.png'));
 await hero.waitFor({state:'detached'});
 await p.evaluate(()=>window.__wallFile('wall.webm'));
 await hero.waitFor({state:'attached'});
 await p.evaluate(()=>window.__wallFile(''));
 await video.waitFor({state:'detached'});
 assert.equal(await p.locator('.hero img').evaluate(img=>getComputedStyle(img).visibility),'visible');
 assert.deepEqual(errors,[]);
 console.log('PASS original Steam Home route, video playback, remount, broken media fallback and restore');
}finally{await browser.close();server.closeAllConnections();server.close();}
