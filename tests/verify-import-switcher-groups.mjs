import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const page=await browser.newPage();
 await page.addInitScript(()=>{window.__testInventory={'wiiflow-default':'test',psp:'test'};const info={base:location.origin+'/themes',themes:[{schema:1,id:'wiiflow-default',name:'WiiFlow Default',layout:'frame',frame:{entry:'index.html'},source:'bundled'},{schema:1,id:'wiiflow-royal-test',name:'Royal',layout:'frame',frame:{entry:'index.html'},source:'user',importedBase:'wiiflow-default'},{schema:1,id:'psp-import-test',name:'Custom PSP',layout:'psp',source:'user'},{schema:1,id:'unrelated-frame',name:'Independent HTML',layout:'frame',frame:{entry:'index.html'},source:'user'}]};Object.defineProperty(window,'__dataThemes',{get:()=>info,set(){}});});
 await page.goto(url+'?theme=vita&still=1');await page.waitForFunction(()=>window.__refreshPresets);await page.evaluate(()=>window.__refreshPresets());
 const rows=await page.evaluate(()=>window.__consoleRows());
 const flow=rows.find(r=>r.key==='wiiflow');assert(flow);assert.equal(flow.presets[0].id,'wiiflow-default');assert(flow.presets.some(p=>p.id==='wiiflow-royal-test'&&p.name==='Royal'));
 assert(rows.find(r=>r.key==='psp')?.presets.some(p=>p.id==='psp-import-test'));
 assert(!rows.some(r=>r.key==='theme:wiiflow-royal-test'||r.key==='theme:psp-import-test'));
 assert(rows.some(r=>r.key==='theme:unrelated-frame'),'Independent HTML themes must stay independent');
 await page.evaluate(()=>window.__applyPreset('wiiflow-royal-test'));assert.equal(await page.evaluate(()=>window.__getThemeSettings().activeTheme),'wiiflow-royal-test','Grouping must preserve the actual imported renderer and saved theme identity');
 await page.evaluate(()=>window.__applyPreset('wiiflow-default'));assert.equal(await page.evaluate(()=>window.__getThemeSettings().activeTheme),'wiiflow-default');
 console.log('PASS standard/imported WiiFlow in one horizontal switcher row, console data skins grouped correctly, independent HTML themes preserved');
}finally{await browser.close();server.closeAllConnections();server.close();}
