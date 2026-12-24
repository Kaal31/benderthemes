import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(),browser=await launch(['--mute-audio']);
try {
  const p=await browser.newPage({viewport:{width:854,height:534}});
  const errors=[],logs=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.text().includes('[backend log]'))logs.push(m.text());});
  await p.addInitScript(()=>{
    // Steam's popup stays visible but stops delivering callbacks once the room mounts.
    const request=window.requestAnimationFrame.bind(window);
    const pending=[];
    window.requestAnimationFrame=fn=>{
      if(!document.querySelector('[data-retrovision-room] canvas'))return request(fn);
      pending.push(fn);
      return -pending.length;
    };
    window.resumeFrames=()=>{
      window.requestAnimationFrame=request;
      pending.forEach(request);
      return pending.length;
    };
  });
  await p.goto(url+'?theme=retrovision&embed=1&skipStartup=1',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.querySelector('[data-retrovision-ready=true]')!==null,null,{polling:100,timeout:30000});
  assert.equal(logs.filter(m=>m.includes('animation frames stalled')).length,1);
  assert.ok(await p.evaluate(()=>window.resumeFrames())>0);
  await p.waitForTimeout(750);
  await p.screenshot({path:'out/retrovision-frame-recovery.jpg'});
  assert.equal(logs.filter(m=>m.includes('[retrovision]')&&m.includes('first frame in')).length,1);
  assert.equal(await p.locator('[data-retrovision-ready=true] canvas').count(),1);
  assert.deepEqual(errors,[]);
  console.log('PASS Retrovision renders without animation callbacks and resumes with one room');
} finally {await browser.close();server.closeAllConnections();server.close();}
