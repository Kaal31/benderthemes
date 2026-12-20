import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {startPreviewServer} from '../preview/server.mjs';
if(!existsSync('preview/themezer-custom-200/skins/1191D.json')||!existsSync('preview/themezer-custom-200/skins/11C54.json')){console.log('SKIP local custom-survey fixtures are not prepared');process.exit(0);}
const {server,url}=await startPreviewServer(0),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1304,height:960}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const load=async id=>{await page.goto(new URL('/preview/themezer-custom-200/home.html?theme=switch&case='+id+'&h=720&demoGames=42',url).href);await page.waitForFunction(id=>document.documentElement.dataset.fixtureReady===id,id);await page.locator('.dht-switch-root').waitFor();await page.waitForTimeout(700);await page.evaluate(()=>window.__updateTheme({animations:false}));};
 await load('1191D');
 const cover=await page.locator('.dht-switch-tile[data-selected="true"] [data-switch-game-art]').boundingBox();
 assert(cover&&cover.width>100&&cover.height>100,'Reciprocal native scales must preserve a visible selected cover');
 const book=page.locator('.dht-switch-launcher [data-widget-slot$="RdtBtnFullLauncher:P_Pict_00"] svg[viewBox]');
 assert.equal(await book.getAttribute('viewBox'),'0 0 16 68','Launcher outlines must use the authored tall rectangle, not the stock square aspect');
 assert(await page.locator('.dht-switch-launcher [data-widget-slot$="RdtBtnFullLauncher:P_PictBase"] feImage').count()>0,'The launcher backing must retain its nonuniform vertex-color gradient');
 await load('11C54');
 await page.waitForFunction(()=>[...document.querySelectorAll('.dht-switch-tile[data-selected="false"] [data-nx-picture-uv]')].some(e=>Math.abs(Number(e.dataset.nxPictureUv.split(',')[2])-15)<.01));
 assert.deepEqual(errors,[]);console.log('PASS visible reciprocal-scale covers, authored launcher outline/gradient and inactive game texture rotation');
}finally{await browser.close();server.closeAllConnections();server.close();}
