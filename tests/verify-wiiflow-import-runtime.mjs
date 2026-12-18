import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const bridge=spawn(process.env.PYTHON||'python',['tests/wiiflow_runtime_bridge.py']);bridge.stderr.on('data',d=>process.stderr.write(d));
const info=await new Promise((resolve,reject)=>{createInterface({input:bridge.stdout}).once('line',line=>{try{resolve(JSON.parse(line));}catch(e){reject(e);}});bridge.once('exit',code=>reject(Error('Bridge exited '+code)));});
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const page=await browser.newPage(),errors=[],timings=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',message=>{const line=message.text(),prefix='[wiiflow-frame-timing] wiiflow-handshake-fixture ';if(line.includes(prefix))timings.push(JSON.parse(line.split(prefix)[1]));});
 await page.addInitScript(info=>Object.defineProperty(window,'__dataThemes',{get:()=>info,set(){}}),info);
 // Reproduce a Steam/CEF window-reply failure while upward messages still work.
 // A transferred MessagePort must deliver library state despite this blocker.
 await page.addInitScript(()=>{
  if(location.pathname.includes('/preview/')){let dropped=false;window.addEventListener('message',e=>{if(!dropped&&e.data?.type==='ready'&&e.ports.length){dropped=true;e.ports[0].close();e.stopImmediatePropagation();}},true);}
  if(location.pathname.includes('/t/wiiflow-handshake-fixture/')){
   window.addEventListener('message',e=>{if(e.data?.dht===1)e.stopImmediatePropagation();},true);
   window.__portableArtworkDecoded=0;
   window.__portableArtworkSources=[];
   const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
   Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(value){if(String(value).startsWith('data:image/png;base64,'))this.addEventListener('load',()=>{window.__portableArtworkDecoded++;window.__portableArtworkSources.push(value);},{once:true});src.set.call(this,value);}});

  }
 });

 await page.goto(url+'?theme=onyx&still=1&bugs=1');await page.waitForFunction(()=>!!window.__updateTheme);
 await page.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'wiiflow-handshake-fixture',animations:false}));
 const inner=page.frameLocator('[data-dht-root] iframe').frameLocator('iframe');await inner.locator('#covers .selected').waitFor({state:'attached'});
 assert.match(await inner.locator('#count').innerText(),/^Total Games: [1-9]/);assert.notEqual(await inner.locator('#title').innerText(),'WiiFlow');assert.equal(await inner.locator('#empty').isVisible(),false);
 await inner.locator('#case-renderer').waitFor();assert.deepEqual(errors,[]);
 const timingDeadline=Date.now()+10000;
 while(!timings.length&&Date.now()<timingDeadline)await page.waitForTimeout(250);
 assert(timings.some(t=>t.drawCpuMs.count>0&&t.renderSubmitMs.count>0&&t.syncCpuMs.count>0),'Sandboxed imported renderer reports timings to host');
 const rows=await page.evaluate(()=>window.__consoleRows());const flow=rows.find(row=>row.key==='wiiflow');assert(flow?.presets.some(p=>p.id==='wiiflow-handshake-fixture'),'Converted WiiFlow belongs to the standard WiiFlow row');assert(!rows.some(row=>row.key==='theme:wiiflow-handshake-fixture'));assert.notEqual(flow.presets.find(p=>p.id==='wiiflow-handshake-fixture').name,'Default');
 console.log('PASS real imported WiiFlow game-list handshake through production media server and sandbox with window replies blocked; obsolete private runtime replaced');
 // Manually added art outside the frame's allowed URL space must be read by
 // the host and transferred as bytes, never replaced by unrelated Steam art.
 let hostArtworkReads=0;
 await page.route('**/out/manual-shortcut.png',async route=>{
  assert.equal(route.request().frame(),page.mainFrame(),'Only the host reads the private artwork URL');hostArtworkReads++;
  await route.fulfill({contentType:'application/octet-stream',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')});
 });
 await page.evaluate(()=>{appStore.GetCustomVerticalCapsuleURLs=a=>a.appid===5001?[location.origin+'/out/manual-shortcut.png']:a.__art?.portrait;});
 await page.waitForFunction(()=>window.__libraryGame(5001)?.art.portrait[0]?.includes('/out/manual-shortcut.png'));
 await page.evaluate(()=>window.__updateTheme({sort:'alpha',maxGames:30}));
 await inner.locator('#covers button[aria-label="Dolphin Emulator"]').waitFor({state:'attached'});
 await new Promise((resolve,reject)=>{const until=Date.now()+15000;const check=()=>hostArtworkReads?resolve():Date.now()>until?reject(Error('Host did not read manual shortcut artwork')):setTimeout(check,50);check();});
 await inner.locator('body').evaluate(()=>new Promise((resolve,reject)=>{const end=Date.now()+10000;const check=()=>window.__portableArtworkDecoded>0?resolve():Date.now()>end?reject(Error('Transferred cover did not decode into a WebGL image')):setTimeout(check,50);check();}));
 assert.equal(hostArtworkReads,1,'One bounded read for the visible shortcut');
 console.log('PASS manually added non-Steam cover transferred by the host into an isolated imported WiiFlow theme');

 const localCover=await page.evaluate(()=>{
  window.currentUser={strSteamID:'76561197960265770'};
  const canvas=document.createElement('canvas');canvas.width=2;canvas.height=3;
  const context=canvas.getContext('2d');context.fillStyle='#04acef';context.fillRect(0,0,2,3);
  const image=canvas.toDataURL('image/png');
  window.__shortcutGrid={42:{5001:{portrait:image}}};
  for(const name of ['GetCustomVerticalCapsuleURLs','GetCustomLandcapeImageURLs','GetCustomHeroImageURLs']){
   const previous=appStore[name];
   appStore[name]=a=>a.appid===5001?[]:previous?.(a);
  }
  window.__updateTheme({maxGames:31});
  return image;
 });
 const importedFrame=await inner.locator('body').elementHandle().then(body=>body.ownerFrame());
 await importedFrame.waitForFunction(image=>window.__portableArtworkSources.includes(image),localCover);
 assert.equal(hostArtworkReads,1,'A grid-only shortcut cover does not reuse the old Steam URL');
 console.log('PASS Steam grid artwork reaches a shortcut with no capsule URL exposed by Steam');

 await page.getByRole('button',{name:'Preview firmware update',exact:true}).click();
 const firmware=page.locator('.dht-firmware[data-firmware-theme="wiiflow-default"]');
 await firmware.waitFor();
 await page.keyboard.press('Escape');
 await firmware.waitFor({state:'detached'});
 console.log('PASS an imported WiiFlow skin uses the WiiFlow update prompt');

 await page.route('**/t/wiiflow-handshake-fixture/app.js',route=>route.fulfill({contentType:'text/javascript',body:'ThemeHub.on("state",()=>{throw new Error("WiiFlow startup error fixture")});ThemeHub.connect();'}));
 await page.reload();await page.waitForFunction(()=>!!window.__updateTheme);await page.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'wiiflow-handshake-fixture'}));
 await page.getByRole('alert').filter({hasText:'WiiFlow startup error fixture'}).waitFor();
 assert.equal(await page.getByRole('alert').filter({hasText:'WiiFlow startup error fixture'}).count(),1);
 console.log('PASS imported startup failures surface their actual error instead of an indefinite Connecting screen');
 await page.unroute('**/t/wiiflow-handshake-fixture/app.js');
 await page.getByRole('button',{name:'Back to a working page',exact:true}).click();
 await inner.locator('#covers .selected').waitFor({state:'attached'});assert.match(await inner.locator('#count').innerText(),/^Total Games: [1-9]/);assert.equal(await page.getByRole('alert').count(),0);
 console.log('PASS retry clears startup failure and reconnects the imported library');
 // The bridge can connect successfully even when no application listener renders.
 await page.route('**/t/wiiflow-handshake-fixture/app.js',route=>route.fulfill({contentType:'text/javascript',body:'ThemeHub.connect();'}));
 await page.reload();await page.waitForFunction(()=>!!window.__updateTheme);await page.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'wiiflow-handshake-fixture'}));
 const connecting=inner.locator('#wiiflow-connecting');
 await connecting.waitFor();
 const geometry=await connecting.evaluate(el=>{
   const rect=el.getBoundingClientRect();
   return {x:rect.x,y:rect.y,width:rect.width,height:rect.height,viewportWidth:innerWidth,viewportHeight:innerHeight};
 });
 assert.deepEqual(geometry,{x:0,y:0,width:geometry.viewportWidth,height:geometry.viewportHeight,viewportWidth:geometry.viewportWidth,viewportHeight:geometry.viewportHeight},'The WiiFlow startup screen covers its entire viewport');
 await page.getByRole('alert').filter({hasText:'library screen did not initialize'}).waitFor({timeout:20000});
 assert.match(await page.getByRole('alert').innerText(),/games received/);
 console.log('PASS a connected SDK with stalled library rendering produces a visible startup error');
 const legacy=await browser.newPage();
 await legacy.addInitScript(info=>{Object.defineProperty(window,'__dataThemes',{get:()=>info,set(){}});window.MessageChannel=undefined;},info);
 await legacy.goto(url+'?theme=onyx&still=1');await legacy.waitForFunction(()=>!!window.__updateTheme);
 await legacy.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'wiiflow-handshake-fixture',animations:false}));
 const legacyInner=legacy.frameLocator('[data-dht-root] iframe').frameLocator('iframe');await legacyInner.locator('#covers .selected').waitFor({state:'attached'});
 assert.match(await legacyInner.locator('#count').innerText(),/^Total Games: [1-9]/);await legacy.close();
 console.log('PASS legacy window-reply fallback when MessageChannel is unavailable');


}finally{bridge.kill();await browser.close();server.closeAllConnections();server.close();}
