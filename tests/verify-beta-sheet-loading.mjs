import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(),browser=await launch(['--mute-audio']);
try {
  const p=await browser.newPage({viewport:{width:1280,height:800}});
  const source=readFileSync('preview/realGameArt.ts','utf8');
  const art=JSON.parse(source.slice(source.indexOf('=')+1,source.lastIndexOf('}')+1))['Hollow Knight'];
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  let release;
  const delayed=new Promise(resolve=>{release=resolve;});
  await p.route('**/slow-header.jpg',async r=>{
    await delayed;
    await r.fulfill({contentType:'image/jpeg',body:Buffer.from(art.landscape[0].split(',')[1],'base64')});
  });
  await p.addInitScript(portrait=>{
    window.__referenceArt={'Hollow Knight':{landscape:['/slow-header.jpg'],portrait}};
  },art.portrait);
  await p.goto(url+'?theme=old-beta-big-picture&embed=1&skipStartup=1&demoGames=72',{waitUntil:'domcontentloaded'});
  const tile=p.locator('.beta-cover[data-appid="1003"]');
  await tile.waitFor();
  await tile.locator('img[src^="data:"]:visible').waitFor({timeout:3000});
  assert.equal(await tile.locator('[data-game-art-fallback]').count(),0);
  await p.screenshot({path:'out/beta-sheet-loading.jpg'});
  release();
  await tile.locator('img[src="/slow-header.jpg"]:visible').waitFor({timeout:5000});
  assert.equal(await tile.locator('img').count(),1);
  await p.screenshot({path:'out/beta-sheet-ready.jpg'});
  assert.deepEqual(errors,[]);
  console.log('PASS Beta sheet shows same-game art during a stalled header and restores the preferred cover');
} finally {await browser.close();server.closeAllConnections();server.close();}
