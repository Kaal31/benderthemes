import {chromium} from 'playwright';import assert from 'node:assert/strict';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),b=await chromium.launch();
try{
const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url+'?theme=ios6&embed=1&skipStartup=1');await p.locator('[data-native-theme=ios6] .game-app').first().waitFor();assert.equal(await p.locator('iframe').count(),0);console.log('icons',await p.locator('[data-native-theme=ios6] .game-app').count());await p.screenshot({path:'../iOS6-native-preview.png'});await p.locator('footer [data-home-dock][data-place=library]').click();await p.locator('#library-grid').waitFor();await p.locator('.ios-back').click();await p.locator('footer [data-home-dock][data-place=store]').click();await p.waitForTimeout(600);console.log('errors',errors);assert.deepEqual(errors,[]);console.log('PASS native React Home and pages, no iframe, no runtime errors');
}finally{await b.close();server.closeAllConnections();server.close();}
