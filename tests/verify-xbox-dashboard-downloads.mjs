import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},recordVideo:{dir:'out/xbox-dashboard-downloads/recordings',size:{width:1280,height:800}}});
 await page.addInitScript(()=>{
  const themes=['blades','nxe','kinect','metro'].map(dashboard=>({id:'x360-'+dashboard,name:'Xbox 360 · '+dashboard.toUpperCase(),theme:'x360',dashboard,description:dashboard+' dashboard',size:1000,version:'1.0.0',compatible:true}));
  themes.unshift({id:'xbox',name:'Original Xbox',theme:'xbox',description:'Original dashboard',size:1000,version:'1.0.0',compatible:true});
  const catalog={themes};Object.defineProperty(window,'__themeCatalog',{get:()=>catalog,set(){}});
  window.__inventoryFromInstalled=true;window.__testInventory={reading:'built-in'};
  window.__previewSettings={onboardingDone:true,theme:'reading',hubStyle:'neutral',bootIntro:false,themeStartupIntros:{x360:false}};
 });
 await page.goto(process.env.XBOX_PACK_PREVIEW||url+'?theme=reading&still=1');
 const hub=()=>page.getByRole('button',{name:'Hub',exact:true}).first().click();
 await hub();await page.getByRole('button',{name:/Xbox 360 · NXE/}).first().waitFor();
 assert.equal(await page.locator('.dht-hub-card').filter({hasText:'Xbox 360 ·'}).count(),4);
 assert.equal(await page.locator('.dht-hub-card').filter({hasText:'Original Xbox'}).count(),1);
 await page.locator('.dht-hub-card').filter({hasText:'Xbox 360 · NXE'}).click();
 await page.locator('.dht-hub-primary').click();
 await page.waitForFunction(()=>window.__getThemeSettings().theme==='x360'&&window.__getThemeSettings().x360.style==='nxe');
 assert.deepEqual(await page.evaluate(()=>window.__themeInstallCalls),['x360-nxe']);
 assert.deepEqual(await page.evaluate(()=>window.__consoleArtInstallCalls),['x360-nxe']);
 assert.deepEqual(await page.evaluate(()=>window.__consoleRows().find(r=>r.key==='xbox').presets.map(p=>p.id)),['x360:nxe']);
 await hub();await page.locator('.dht-hub-card').filter({hasText:'Xbox 360 · BLADES'}).click();
 await page.locator('.dht-hub-primary').click();
 await page.waitForFunction(()=>window.__getThemeSettings().x360.style==='blades');
 assert.deepEqual(await page.evaluate(()=>window.__themeInstallCalls),['x360-nxe','x360-blades']);
 assert.deepEqual(await page.evaluate(()=>window.__consoleArtInstallCalls),['x360-nxe','x360-blades']);
 await hub();mkdirSync('out/xbox-dashboard-downloads',{recursive:true});await page.screenshot({path:'out/xbox-dashboard-downloads/catalogue.png'});
 await page.locator('.dht-hub-card').filter({hasText:'Xbox 360 · BLADES'}).click();
 await page.locator('.dht-hub-remove').click();
 await page.waitForFunction(()=>window.__getThemeSettings().hiddenThemeIds?.includes('x360:blades'),{},{timeout:10000});
 assert(await page.evaluate(()=>{const s=window.__getThemeSettings();return s.enabled&&!(s.theme==='x360'&&s.x360.style==='blades');}),'Deleting the active dashboard selects another installed theme');
 await page.evaluate(()=>window.__refreshPresets());
 assert.deepEqual(await page.evaluate(()=>window.__consoleRows().find(r=>r.key==='xbox').presets.map(p=>p.id)),['x360:nxe'],'Deleting Blades keeps NXE installed and selects it');
 console.log('PASS separate dashboard catalogue cards, isolated downloads/artwork, correct activation and installed-only switching');
}finally{await browser.close();server.closeAllConnections();server.close();}
