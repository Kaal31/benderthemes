import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const gallery='preview/themezer-author-retry',id='F9234EB2E5';
if(!existsSync(`${gallery}/skins/${id}.json`)){console.log('SKIP author Wii U fixture is not prepared');process.exit(0);}
const {server,url}=await startPreviewServer(0),browser=await launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL(`/${gallery}/home.html?theme=switch&case=${id}&h=720&embed=1`,url).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(id=>document.documentElement.dataset.fixtureReady===id,id);await page.waitForTimeout(700);
 const other=await page.locator('.dht-switch-tile[data-selected="false"]').first().boundingBox();assert(other);
 await page.mouse.move(other.x+other.width/2,other.y+other.height/2);await page.mouse.down();await page.waitForTimeout(80);
 assert.equal(await page.locator('[data-native-footer] [data-scene-pane="P_TouchEff"]').evaluateAll(nodes=>nodes.filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length),0,'Pressing a cover must not paint unrelated footer touch rectangles');
 await page.mouse.up();await page.waitForTimeout(250);
 const settings=page.locator('button[aria-label="Settings"]').first(),box=await settings.boundingBox();assert(box);
 const target=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('button')?.getAttribute('aria-label'),{x:box.x+box.width/2,y:box.y+box.height/2});
 assert.equal(target,'Settings','Transparent profile/dock containers must not intercept another applet hit region');
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);await page.waitForFunction(()=>!!document.querySelector('.dht-menu-backdrop[aria-hidden="false"]'));
 await page.waitForTimeout(450);
 const surface=page.locator('.dht-menu[data-settings-menu="true"]');assert(await surface.count());
 assert.notEqual(await surface.evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)','Shared preferences must retain a readable opaque surface');
 for(let i=0;i<3;i++){await page.keyboard.press('Escape');await page.waitForTimeout(180);}
 const profile=page.locator('.dht-switch-profile button').first(),avatar=await profile.boundingBox();assert(avatar);
 await page.mouse.click(avatar.x+avatar.width/2,avatar.y+avatar.height/2);await page.waitForFunction(()=>!!document.querySelector('.dht-menu-backdrop[aria-hidden="false"]'));
 for(let i=0;i<3;i++){await page.keyboard.press('Escape');await page.waitForTimeout(150);}
 await page.evaluate(async()=>{for(let i=0;i<46;i++){window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:12}));await new Promise(resolve=>setTimeout(resolve,20));}});await page.waitForTimeout(300);await page.keyboard.press('Enter');
 const viewport=page.locator('.dht-switch-library-viewport');await viewport.waitFor();
 const root=await page.locator('.dht-switch-root').boundingBox(),bounds=await viewport.boundingBox();assert(root&&bounds);assert(bounds.y+bounds.height<=root.y+root.height-72,'Imported library viewport must stop above the footer divider');
 for(let i=0;i<5;i++)await page.keyboard.press('ArrowDown');await page.waitForTimeout(250);
 const focus=await viewport.locator('.dht-switch-library-focus').boundingBox();assert(focus&&focus.y+focus.height<=bounds.y+bounds.height+1,'Library focus must remain inside its clipped rows after scrolling');
 assert.deepEqual(errors,[]);console.log('PASS imported Settings receives a real pointer click and native profile button remains clickable');
}finally{await browser.close();server.closeAllConnections();server.close();}
