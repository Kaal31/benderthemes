import assert from 'node:assert/strict';
import {existsSync,readFileSync,mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const gallery='preview/themezer-author-packs-2026-12-21',fixture=gallery+'/skins/CA9BFAE964.json';
if(!existsSync(fixture)){console.log('SKIP author system-row fixture not prepared');process.exit(0);}
const out='out/switch-system-row-motion';mkdirSync(out,{recursive:true});
const skin=JSON.parse(readFileSync(fixture,'utf8'));
const {server,url}=await startPreviewServer(0),browser=await launch();
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}}),page=await context.newPage();let shift=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/skins/CA9BFAE964.json',route=>{const copy=structuredClone(skin);for(const a of copy.screens.home.conversion.animations)if(a.pane==='N_System'&&a.event==='appletLayout')for(const t of a.tracks)if(t.property===0)for(const key of t.keys)key.value+=shift;return route.fulfill({json:copy});});
 const load=async()=>{await page.goto(new URL('/'+gallery+'/home.html?theme=switch&case=CA9BFAE964&embed=1',url).href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.dataset.fixtureReady==='CA9BFAE964');await page.locator('.dht-switch-dock-item').first().waitFor();await page.waitForTimeout(1500);};
 await load();const baseline=await page.locator('.dht-switch-dock-item').first().boundingBox(),cover=await page.locator('.dht-switch-tile').first().boundingBox();await page.screenshot({path:out+'/original.png'});
 shift=120;await load();const moved=await page.locator('.dht-switch-dock-item').first().boundingBox(),coverAfter=await page.locator('.dht-switch-tile').first().boundingBox();assert(baseline&&moved&&cover&&coverAfter);assert(Math.abs(moved.x-baseline.x-120)<2,'SystemAppletPos must move the mounted system row by 120 pixels');assert(Math.abs(cover.x-coverAfter.x)<2,'system-row motion must leave game geometry unchanged');assert.equal(await page.locator('.dht-switch-dock[data-nx-pane="N_System"]').count(),1);await page.screenshot({path:out+'/translated.png'});
 await page.evaluate(()=>window.__updateTheme({animations:false}));await page.waitForTimeout(100);assert.equal(await page.locator('.dht-switch-root').getAttribute('data-motion'),'false');assert.deepEqual(errors,[]);await page.close();await context.close();console.log('PASS actual author fixture system-row translation, unchanged game geometry and disabled motion');
}finally{await browser.close();server.closeAllConnections();server.close();}
