import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const gallery=process.env.SWITCH_WALLPAPER_GALLERY??'preview/themezer-current-corpus-2026-12-21';
const fixture=gallery+'/skins/103A2.json';
if(!existsSync(fixture)){console.log('SKIP scaled wallpaper fixture not prepared');process.exit(0);}
const out='out/switch-scaled-wallpaper';mkdirSync(out,{recursive:true});
const skin=JSON.parse(readFileSync(fixture,'utf8'));
writeFileSync(out+'/source.jpg',Buffer.from(skin.screens.home.background.split(',')[1],'base64'));
const {server,url}=await startPreviewServer(0),browser=await launch();
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(new URL('/'+gallery+'/home.html?theme=switch&case=103A2&embed=1',url).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.dataset.fixtureReady==='103A2');
 const background=page.locator('.dht-switch-bg[data-raster-mode="viewport"]');await background.waitFor();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.dht-switch-bg')).backgroundImage.startsWith('url("data:image/png'));
 await page.evaluate(()=>window.__updateTheme({animations:false}));await page.waitForTimeout(400);
 assert.equal(await background.evaluate(e=>getComputedStyle(e).backgroundSize),'1280px 1440px');
 await page.locator('.dht-switch-root').screenshot({path:out+'/fixed.png'});
 // The original upper-right logo must survive the mirrored UV/pane scale.
 execFileSync(process.env.PYTHON||'python',['-c',`from PIL import Image,ImageChops,ImageStat
a=Image.open('${out}/source.jpg').convert('RGB').crop((800,30,1180,220))
b=Image.open('${out}/fixed.png').convert('RGB').crop((800,30,1180,220))
error=sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
assert error<5, ('Wallpaper logo region differs from the source',error)
print('PASS source wallpaper logo preserved; mean RGB error',round(error,3))`],{stdio:'inherit'});
 assert.deepEqual(errors,[]);await page.close();await context.close();
}finally{await browser.close();server.closeAllConnections();server.close();}
