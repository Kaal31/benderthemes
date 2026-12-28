import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const browser=await launch(['--mute-audio']);
const {url,server}=await startPreviewServer();
try {
  const p=await browser.newPage({viewport:{width:854,height:534}});
  const logs=[],errors=[];
  p.on('console',m=>{if(m.text().includes('[retrovision]')) logs.push(m.text());});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.addInitScript(()=>{
    window.SteamClient={System:{Audio:{
      GetDevices:async()=>({activeOutputDeviceId:7,vecDevices:[{id:7,flOutputVolume:.65}]}),
      RegisterForVolumeButtonPressed(fn){window.pressVolume=fn;return {unregister(){delete window.pressVolume;}};},
      RegisterForDeviceVolumeChanged(fn){window.volumeChanged=fn;return {unregister(){delete window.volumeChanged;}};}
    }}};
  });
  await p.goto(url+'?theme=retrovision&embed=1&skipStartup=1',{waitUntil:'domcontentloaded'});
  await p.locator('[data-retrovision-ready=true]').waitFor({timeout:60000});
  const title=p.locator('[data-retrovision-footer] span').first();
  const press=async key=>{await p.keyboard.press(key);await p.waitForTimeout(400);};
  await press('ArrowDown');
  await press('ArrowLeft');
  for(let i=0;i<9&&await title.textContent()!=='LIBRARY';i++) await press('ArrowUp');
  assert.equal(await title.textContent(),'LIBRARY');
  await press('Enter');
  await p.locator('[data-retrovision-state=inspect]').waitFor();
  await p.waitForTimeout(2400);
  await press('Enter');
  const page=p.locator('[data-rw-tape-page=library]');
  await page.waitFor({timeout:45000});
  await p.waitForTimeout(1900);
  const box=await page.boundingBox();
  assert.ok(box.width>300&&box.width<580&&box.height<435&&box.y>0,JSON.stringify(box));
  assert.ok(Math.abs(box.x+box.width/2-427)<12);
  const selected=()=>page.locator('.rw-tp-tile.on').evaluate(el=>[...el.parentElement.children].indexOf(el));
  const initial=await selected();
  await press('ArrowRight');
  assert.equal(await selected(),initial+1);
  await p.screenshot({path:'out/retrovision-library.jpg'});
  // A page is in front of the 3D canvas. Its own meter must be projected
  // inside the same quad and it must leave page focus alone.
  const meter=p.locator('[data-retrovision-meter]');
  await meter.waitFor({state:'attached'});
  await p.evaluate(()=>{
    window.volumeChanged(7,0,.3); // microphone only
    const popin=document.createElement('div');
    popin.className="WcupY86KdX0-";
    document.body.append(popin);
  });
  assert.equal(await meter.isVisible(),false);
  await p.evaluate(()=>{
    // Device-only reports are normal on Deck. No button callback here.
    window.volumeChanged(7,1,.65);
    window.volumeChanged(7,0,.05); // mic
    window.volumeChanged(8,1,.10); // another output
    window.hold=setInterval(()=>window.volumeChanged(7,1,.65),150);
  });
  await meter.waitFor({state:"visible"});
  // Wait for the projected page to composite before checking its placement.
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  // Even a high-z-index meter must stay under the same moving glass as the tiles.
  assert.deepEqual(await meter.evaluate(el=>{
    const signal=el.parentElement;
    const glass=signal.nextElementSibling;
    return [signal.contains(document.querySelector("[data-rw-tape-page]")),
      glass?.matches("[data-retrovision-glass]"),
      Number(getComputedStyle(signal).zIndex)<Number(getComputedStyle(glass).zIndex),
      getComputedStyle(glass).pointerEvents,glass.querySelector(".rw-glass-bands")?.getAnimations()[0]?.playState];
  }),[true,true,true,"none","running"]);
  const m=await meter.evaluate(el=>el.getBoundingClientRect().toJSON());
  assert.ok(Math.abs(m.x-box.x)<8 && Math.abs(m.width-box.width)<10,JSON.stringify({m,box}));
  assert.equal(await p.locator('.WcupY86KdX0-').evaluate(el=>getComputedStyle(el).visibility),'hidden');
  assert.deepEqual(await meter.evaluate(c=>{
    const lit=i=>c.getContext("2d").getImageData(166+15*i,390,1,1).data[0]>200;
    return [lit(12),lit(13)];
  }),[true,false]);
  await p.screenshot({path:'out/retrovision-volume.jpg'});
  await p.evaluate(()=>clearInterval(window.hold));
  // Poll the DOM independently of the software renderer's animation frames.
  await p.waitForFunction(()=>document.querySelector("[data-retrovision-meter]")?.hidden &&
    getComputedStyle(document.querySelector(".WcupY86KdX0-")).visibility==="visible",null,{polling:100,timeout:30000});
  assert.equal(await selected(),initial+1);
  await press('Escape');
  await page.waitFor({state:'detached'});
  for(const event of ['event=insert','glass=visible','event=eject']) {
    assert.ok(logs.some(m=>m.includes('cassette=library '+event)),logs.join('\n'));
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Retrovision inserts Library, projects on the TV, changes selection and ejects');
} finally {await browser.close();server.closeAllConnections();server.close();}
