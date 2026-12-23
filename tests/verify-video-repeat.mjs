import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const bundle=await build({stdin:{contents:`
import {createRoot} from 'react-dom/client';
import {VideoPlayer} from './src/overlays';
import {seedSettings} from './src/settings';
seedSettings({theme:'wiiu'});
const video={kind:'file',id:'demo',url:'/tests/fixtures/media/animated-wallpaper.webm',name:'Video sample',created:1700000000};
createRoot(document.getElementById('root')).render(<VideoPlayer video={video} lib={new Map()} onClose={()=>{}}/>);
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',jsx:'automatic',alias:{'@decky/ui':'./preview/stubs/qam-ui.tsx','@decky/api':'./preview/stubs/api.ts'}});
const {server,url}=await startPreviewServer(),browser=await launch(['--autoplay-policy=no-user-gesture-required']);
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}});
 p.on('pageerror',e=>console.log(e.message));
 await p.route(url,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<div id="root"></div><script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>'}));
 await p.goto(url);
 const toggle=p.locator('.dht-media-info button');
 assert.equal(await toggle.getAttribute('aria-pressed'),'false');
 await toggle.click();
 await p.waitForFunction(()=>document.querySelector('video')?.loop);
 const video=p.locator('video');
 await video.evaluate(async el=>{el.currentTime=el.duration-.1; await el.play()});
 await p.waitForFunction(()=>{const el=document.querySelector('video');return el.currentTime<el.duration/2&&!el.paused});
 await p.screenshot({path:'out/media-routes/video-repeat.jpg'});
 await toggle.click();
 assert.equal(await video.evaluate(el=>el.loop),false);
 await video.evaluate(el=>{el.currentTime=el.duration-.08});
 await p.waitForFunction(()=>document.querySelector('video').ended);
 console.log('PASS video restarts only with repeat enabled');
}finally{await browser.close();server.closeAllConnections();server.close()}
