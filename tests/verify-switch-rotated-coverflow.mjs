import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {startPreviewServer} from '../preview/server.mjs';
if(!existsSync('preview/themezer-toward-100-arrangements/skins/FFF4.json')){console.log('SKIP cached PSP candidate is unavailable');process.exit(0);}
const {server,url}=await startPreviewServer(0),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1304,height:960}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('/preview/themezer-toward-100-arrangements/home.html?theme=switch&case=FFF4&h=720&demoGames=42',url).href);
 await page.waitForFunction(()=>document.documentElement.dataset.fixtureReady==='FFF4');
 await page.locator('.dht-switch-tile[data-selected="true"] [data-switch-game-art] img').first().waitFor();
 await page.waitForTimeout(800);await page.evaluate(()=>window.__updateTheme({animations:false}));await page.waitForTimeout(200);
 const stage=await page.locator('.dht-switch-root').boundingBox(),art=await page.locator('.dht-switch-tile[data-selected="true"] [data-switch-game-art]').boundingBox();
 assert(stage&&art);const center={x:art.x+art.width/2-stage.x,y:art.y+art.height/2-stage.y};
 assert(center.x>100&&center.x<280&&center.y>200&&center.y<420,'Selected cover must remain in the authored left column, rather than being displaced above the viewport');
 assert.deepEqual(errors,[]);console.log('PASS rotated PSP coverflow selected artwork stays in the authored left column');
}finally{await browser.close();server.closeAllConnections();server.close();}
