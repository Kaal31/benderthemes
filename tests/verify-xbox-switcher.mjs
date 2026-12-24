import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
const out='out/xbox-switcher';mkdirSync(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__testInventory={xbox:'test',x360:'test',vita:'test'};window.__previewSettings={bootIntro:false,themeStartupIntros:{xbox:false,x360:false}};window.__testSkinLists={xbox:['Neon'],x360:['Orange Pack']};});
 await page.goto(process.env.SWITCHER_PREVIEW||url+'?theme=xbox&still=1');
 await page.waitForFunction(()=>window.__refreshPresets);await page.evaluate(()=>window.__refreshPresets());
 const rows=await page.evaluate(()=>window.__consoleRows()),row=rows.find(r=>r.key==='xbox');
 assert(!rows.some(r=>r.key==='x360'),'Xbox 360 must not have a separate vertical row');
 assert.deepEqual(row.presets.map(p=>p.id),['xbox','xbox:Neon','x360:blades','x360:nxe','x360:kinect','x360:metro','x360skin:Orange Pack']);
 assert.equal(row.presets[0].name,'Original Xbox');
 await page.evaluate(()=>window.__applyPreset('xbox'));await page.waitForTimeout(1600);
 await page.keyboard.down('z');await page.keyboard.press('ArrowLeft');
 await page.waitForFunction(()=>document.querySelector('.dht-switcher')?.textContent.includes('Orange Pack'));
 await page.screenshot({path:out+'/horizontal-wrap.png'});
 await page.keyboard.up('z');await page.waitForTimeout(700);
 assert.equal(await page.evaluate(()=>window.__currentPreset()),'x360skin:Orange Pack');
 await page.keyboard.down('z');await page.keyboard.press('ArrowRight');
 await page.waitForFunction(()=>document.querySelector('.dht-switcher')?.textContent.includes('Original Xbox'));
 await page.screenshot({path:out+'/original-xbox.png'});
 await page.keyboard.up('z');await page.waitForTimeout(500);
 assert.equal(await page.evaluate(()=>window.__currentPreset()),'xbox');
 assert.deepEqual(errors,[]);console.log('PASS combined Xbox row, imported skins, horizontal wrap, original/360 renderer switching');
}finally{await browser.close();server.closeAllConnections();server.close();}
