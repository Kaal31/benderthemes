// Run with METRO_PREVIEW_URL pointing at a local preview connected to avatar_preview_backend.py.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
const url=process.env.METRO_PREVIEW_URL;
if(!url){console.log('SKIP: set METRO_PREVIEW_URL to a preview with installed avatar assets');process.exit(0);}
const bridge=new URL(url).searchParams.get('avatarBridge');assert(bridge);
const browser=await launch();
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    let assets;window.__legacyAvatarReads=0;
    Object.defineProperty(window,'__testAssets',{configurable:true,get:()=>assets,set:value=>{
      assets=new Proxy(value,{get(target,key){if(key==='my-avatar')window.__legacyAvatarReads++;return Reflect.get(target,key);}});
    }});
  });
  let releaseStatus;
  const statusPending=new Promise(resolve=>{releaseStatus=resolve;});
  await page.route(bridge+'/x360_engine_status',async route=>{await statusPending;await route.continue();});
  await page.goto(url);
  const statusRequest=page.waitForRequest(bridge+'/x360_engine_status');
  await page.getByRole('button',{name:'social',exact:true}).click();
  await statusRequest;
  const tile=page.locator('[data-social-avatar-stage]');
  assert.equal(await tile.locator('canvas').count(),0,'Legacy renderer must not mount while the new engine is loading');
  assert.equal(await page.evaluate(()=>window.__legacyAvatarReads),0,'Legacy model files must not preload');
  releaseStatus();
  await tile.locator('[data-avatar-engine="ready"]').waitFor({timeout:45000});
  assert.equal(await page.evaluate(()=>window.__legacyAvatarReads),0,'Successful engine startup must never load fallback models');
  const canvas=tile.locator('canvas');assert.equal(await canvas.count(),1);
  const before=await canvas.boundingBox();
  await page.setViewportSize({width:1000,height:800});await page.waitForTimeout(300);
  const after=await canvas.boundingBox();assert(before.width>after.width&&before.height>after.height);
  assert(Math.abs(before.width/before.height-after.width/after.height)<.02,'Tile resizing must preserve the canvas aspect ratio');
  assert.deepEqual(errors,[]);

  const nxe=await browser.newPage({viewport:{width:1280,height:800}});
  const nxeUrl=new URL(url);
  for(const [key,value] of Object.entries({theme:'x360',xs:'nxe',embed:'1',still:'1'}))nxeUrl.searchParams.set(key,value);
  await nxe.route(/\/avatar\/data\/(?:animations\/index\.json|catalogue\.json|ssao-poisson-512x32-rg8snorm\.bin)$/,route=>route.abort());
  await nxe.goto(nxeUrl.href);
  const nxeCanvas=nxe.locator('[data-avatar-engine="ready"] canvas').first();
  await nxeCanvas.waitFor({timeout:45000});
  assert(await nxeCanvas.evaluate(canvas=>canvas.onpointermove===null),'Dashboard portrait must not accept pointer rotation');
  assert.equal(await nxe.locator('.dht-x360-avatar').count(),0,'Optional assets must not trigger the legacy avatar');
  await nxe.getByText('Press any button to skip',{exact:true}).waitFor({state:'hidden'});
  await nxe.evaluate(()=>window.__openThemeSettings());
  const settings=nxe.locator('.dht-menu[data-settings-menu="true"]');
  await settings.getByRole('button',{name:/^Theme settings/}).click();
  await settings.getByRole('button',{name:/^Unique settings/}).click();
  await settings.getByRole('button',{name:/^Avatar renderer/}).click();
  await settings.getByRole('button',{name:/^Legacy avatars/}).click();
  await nxe.locator('.dht-x360-avatar').waitFor();
  await settings.getByRole('button',{name:/^Avatar renderer Legacy avatars/}).click();
  await settings.getByRole('button',{name:/^Stock avatars/}).click();
  await nxeCanvas.waitFor({timeout:45000});
  assert.equal(await nxe.locator('.dht-x360-avatar').count(),0);
  console.log('PASS stock engine loads first, Social canvas stays responsive, and NXE switches between stock and legacy from theme settings');
} finally {await browser.close();}
