// Run with METRO_PREVIEW_URL pointing at a local preview connected to avatar_preview_backend.py.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
const url=process.env.METRO_PREVIEW_URL;
if(!url){console.log('SKIP: set METRO_PREVIEW_URL to a preview with installed avatar assets');process.exit(0);}
const bridge=new URL(url).searchParams.get('avatarBridge');assert(bridge);
const browser=await launch();
try {
  // Decky can import the renderer in a hidden document while the portrait lives in Steam's visible UI.
  const split=await browser.newPage({viewport:{width:1280,height:800}});
  // Use an empty page served over loopback without mounting the preview UI.
  await split.goto(new URL('/preview/avatar-test-host.html',url).href);
  await split.evaluate(async bridge=>{
    const response=await fetch(bridge+'/x360_engine_status',{method:'POST',headers:{'Content-Type':'application/json'},body:'[]'});
    const {base}=await response.json();
    const engine=await import(base+'client/engine.js');
    const frame=document.createElement('iframe');
    frame.style.cssText='width:440px;height:560px;border:0';
    document.body.append(frame);
    const host=frame.contentDocument.body;
    Object.assign(host.style,{width:'100vw',height:'100vh',margin:'0'});
    Object.defineProperty(document,'hidden',{get:()=>true});
    window.avatarPixels=false;

    const glPrototype=frame.contentWindow.WebGL2RenderingContext.prototype;
    for(const method of ['drawArrays','drawElements']){
      const draw=glPrototype[method];
      glPrototype[method]=function(...args){
        draw.apply(this,args);
        if(window.avatarPixels||this.canvas.parentNode!==host||this.getParameter(this.DRAW_FRAMEBUFFER_BINDING))return;
        const width=this.drawingBufferWidth,height=this.drawingBufferHeight;
        const pixels=new Uint8Array(16*16*4);
        this.readPixels(Math.floor(width/2)-8,Math.floor(height/2)-8,16,16,this.RGBA,this.UNSIGNED_BYTE,pixels);
        window.avatarPixels=pixels.some((value,index)=>index%4===3&&value>20);
      };
    }

    const {reference,presets}=await engine.load(base,{dashboard:true});
    const description=presets[0].description;
    const assembly=await fetch(bridge+'/x360_engine_build',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify([description]),
    });
    const view=await engine.mount(host,base,{framing:'nxe',animate:false});
    window.disposeAvatarTest=()=>view.dispose();
    await view.show(await assembly.json(),description,reference.rig);
  },bridge);
  await split.waitForFunction(()=>window.avatarPixels,{},{timeout:8000});
  await split.evaluate(()=>window.disposeAvatarTest());
  await split.close();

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

  await settings.getByRole('button',{name:/^Screen and layout/}).click();
  await settings.getByRole('button',{name:/^Avatar renderer/}).click();
  await settings.getByRole('button',{name:/^Legacy avatars/}).click();
  await nxe.locator('.dht-x360-avatar').waitFor();
  await settings.getByRole('button',{name:/^Avatar renderer Legacy avatars/}).click();
  await settings.getByRole('button',{name:/^Stock avatars/}).click();
  await nxeCanvas.waitFor({timeout:45000});
  assert.equal(await nxe.locator('.dht-x360-avatar').count(),0);
  const kinect=await browser.newPage({viewport:{width:1280,height:800}});
  nxeUrl.searchParams.set('xs','kinect');
  await kinect.goto(nxeUrl.href);
  await kinect.locator('[data-avatar-engine="ready"] canvas').first().waitFor({timeout:45000});
  assert.equal(await kinect.locator('.dht-x360-avatar').count(),0);
  console.log('PASS stock avatar draws pixels across documents, stays responsive in Metro, switches renderers in NXE and loads in Kinect');
} finally {await browser.close();}
