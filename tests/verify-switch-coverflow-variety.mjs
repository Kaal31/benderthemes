// Real imported layouts; prepare the local comparison gallery before running.
// SWITCH_FLOW_GALLERY and SWITCH_FLOW_IDS select another prepared batch.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const gallery=process.env.SWITCH_FLOW_GALLERY??'preview/themezer-toward-100-arrangements';
const ids=(process.env.SWITCH_FLOW_IDS??'FFF4,119FF,15114,E2B9').split(',').filter(Boolean);
const missing=ids.filter(id=>!existsSync(`${gallery}/skins/${id}.json`));
if(missing.length){console.log('SKIP real coverflow fixtures unavailable:',missing.join(', '));process.exit(0);}
const out=process.env.SWITCH_FLOW_OUT??'out/switch-coverflow-variety';mkdirSync(out,{recursive:true});
const results=process.env.SWITCH_FLOW_RESUME==='1'&&existsSync(out+'/checks.json')?JSON.parse(readFileSync(out+'/checks.json','utf8')).filter(row=>row.pass&&row.inputVersion===2):[];
const {server,url}=await startPreviewServer(0),browser=await launch();
try{
 for(const id of ids){
  if(results.some(row=>row.id===id))continue;
  const context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  const result={id,inputVersion:2,checks:[]};
  try{
   for(const count of [42,3,1]){
    await page.goto(new URL(`/${gallery}/home.html?theme=switch&case=${id}&h=720&embed=1&demoGames=${count}`,url).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(id=>document.documentElement.dataset.fixtureReady===id,id);
    const root=page.locator('.dht-switch-root'),selected=root.locator('.dht-switch-tile[data-selected="true"]');
    await selected.waitFor();await page.waitForTimeout(650);
    const first=await selected.getAttribute('data-name');assert(first);
    const verify=async phase=>{
     await assert.doesNotReject(()=>selected.waitFor());assert.equal(await selected.count(),1,id+' has one selection');
     const geometry=await selected.evaluate(tile=>{
      const root=tile.closest('.dht-switch-root').getBoundingClientRect(),art=tile.querySelector('[data-switch-game-art]'),box=(art??tile).getBoundingClientRect();
      return {finite:[box.x,box.y,box.width,box.height].every(Number.isFinite),visible:box.width>1&&box.height>1&&box.right>root.left&&box.left<root.right&&box.bottom>root.top&&box.top<root.bottom,loaded:!art||!!art.querySelector('[data-game-art-fallback]')||[...art.querySelectorAll('img')].some(img=>img.complete&&img.naturalWidth>0)||!!art.querySelector('canvas[data-nx-picture-status="ready"]')};
     });
     assert(geometry.finite&&geometry.visible,id+' selected artwork stays on screen: '+phase);
     assert(geometry.loaded,id+' selected artwork loaded: '+phase);
    };
    await verify('initial');
    if(id==='13AEB'){
     const art=await selected.locator('[data-switch-game-art]').boundingBox();
     assert(art&&art.width>150&&art.width<190&&art.height>150&&art.height<190,'Identity Vita-style slots must retain the shared 0.5 button-root scale');
    }
    if(['EA21','ECDB','E6FE'].includes(id)){
     const art=await selected.locator('[data-switch-game-art]').boundingBox();
     assert(art&&art.width>65&&art.width<220&&art.height>65&&art.height<220,'Custom button-instance scale must not multiply the shared root again: '+id);
    }
    // Allow authored one-cover-at-a-time layouts to complete a focus transition.
    await page.keyboard.press('ArrowRight');await page.waitForTimeout(450);if(count===1&&id==='CA9BFAE964')assert.equal(await selected.getAttribute('data-name'),first,'hidden launcher must not receive selection');else assert.notEqual(await selected.getAttribute('data-name'),first,id+' advances');await verify('right');
    await page.keyboard.press('ArrowLeft');await page.waitForTimeout(450);assert.equal(await selected.getAttribute('data-name'),first,id+' reverses to the same game');
    const rapid=async button=>page.evaluate(async({button,steps})=>{for(let i=0;i<steps;i++){window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:button}));await new Promise(requestAnimationFrame);}}, {button,steps:count+4});
    await rapid(12);await page.waitForTimeout(650);await verify('rapid right through library end');
    const settled=await selected.getAttribute('data-name');await page.waitForTimeout(500);assert.equal(await selected.getAttribute('data-name'),settled,id+' stops navigating when input stops');
    await rapid(11);await page.waitForTimeout(650);await verify('rapid left');
    assert.equal(await selected.getAttribute('data-name'),first,id+' returns to first cover');
    if(id==='FFF4'){
     const art=await selected.locator('[data-switch-game-art]').boundingBox(),focus=await selected.locator('[data-native-focus]').boundingBox();
     assert(art&&focus);assert(Math.abs((focus.width/focus.height)/(art.width/art.height)-1)<.15,'PSP focus must retain the cover aspect instead of applying the cursor scale twice');
    }
    await page.screenshot({path:`${out}/${id}-${count}-games.png`});
    if(count===42){
     await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(250);await verify('16:9');
     await page.screenshot({path:`${out}/${id}-16x9.png`});await page.setViewportSize({width:1280,height:800});
    }
    await page.evaluate(()=>window.__updateTheme({animations:false}));await page.waitForTimeout(200);
    assert.equal(await root.getAttribute('data-motion'),'false');await verify('motion disabled');
    result.checks.push(`${count} games: forward/reverse, rapid navigation, idle stability, loaded selected art, reduced motion`);
   }
   assert.deepEqual(errors,[]);result.pass=true;console.log('PASS variety',id);
  }catch(error){result.pass=false;result.error=String(error);await page.screenshot({path:`${out}/${id}-failure.png`}).catch(()=>{});console.log('FAIL variety',id,String(error));process.exitCode=1;}
  finally{result.errors=errors;const recording=page.video();await page.close();await context.close();result.recording=await recording?.path();results.push(result);writeFileSync(out+'/checks.json',JSON.stringify(results,null,2));}
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
