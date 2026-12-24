import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(), browser=await launch(['--mute-audio']);
try {
 const p=await browser.newPage({viewport:{width:854,height:534}});
 const logs=[],errors=[];
 p.on('console',m=>{if(m.text().includes('[backend log]'))logs.push(m.text());});
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  const original=WebGL2RenderingContext.prototype.drawElements;
  WebGL2RenderingContext.prototype.drawElements=function(...args){
   if(this.canvas.closest('[data-retrovision-room]')){
    WebGL2RenderingContext.prototype.drawElements=original;
    throw Error('Simulated first-frame failure');
   }
   return original.apply(this,args);
  };
 });
 await p.goto(url+'?theme=retrovision&embed=1&skipStartup=1');
 const alert=p.getByRole('alert').filter({hasText:'Simulated first-frame failure'});
 await alert.waitFor({timeout:45000});
 assert.match(await alert.innerText(),/first frame render/);
 await p.screenshot({path:'out/retrovision-diagnostic.jpg'});
 assert.equal(logs.filter(m=>m.includes('[retrovision]')&&m.includes('Simulated first-frame failure')&&m.includes('stage=first frame render')).length,1);
 await p.keyboard.press('x');
 await p.locator('[data-retrovision-ready=true]').waitFor({timeout:45000});
 await p.screenshot({path:'out/retrovision-retry.jpg'});
 assert.ok(logs.some(m=>m.includes('[retrovision]')&&m.includes('attempt=2 first frame')));
 assert.deepEqual(errors,[]);
 console.log('PASS Retrovision reports rendering stage, logs one error and recovers on retry');
} finally {await browser.close();server.closeAllConnections();server.close();}
