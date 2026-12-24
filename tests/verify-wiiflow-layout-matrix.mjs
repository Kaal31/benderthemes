import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

// Geometry from cached converter outputs: BOB, Metallic, Royal and VioletGrey.
// No native artwork, fonts, downloaded packages or external service is required.
const allModes=JSON.parse(readFileSync(process.env.WIIFLOW_AUDIT_FIXTURE||'tests/fixtures/wiiflow/real-layout-modes.json'));
const only=new Set((process.env.WIIFLOW_AUDIT_IDS||'').split(',').filter(Boolean));
const modes=allModes.filter(m=>!only.size||only.has(m.id));
const output=resolve(process.env.WIIFLOW_AUDIT_OUT||'out/wiiflow-layout-matrix');mkdirSync(output,{recursive:true});
const source=readFileSync('themes/wiiflow-default/renderer-source.js','utf8').replace('entries=new Map()','entries=window.__cases=new Map()').replace('renderer.render(scene,camera);','window.__camera=camera;renderer.render(scene,camera);');
assert(source.includes('window.__cases'),'Renderer instrumentation anchor changed');
const bundle=await build({stdin:{contents:source,resolveDir:resolve('themes/wiiflow-default'),loader:'js'},bundle:true,write:false,format:'iife'});
const {server,url}=await startPreviewServer(),browser=await launch(),report=process.env.WIIFLOW_AUDIT_RESUME&&existsSync(resolve(output,'report.json'))?JSON.parse(readFileSync(resolve(output,'report.json'))):[];
try{
for(const aspect of [{name:'wide',width:960,height:600},{name:'4-3',width:800,height:600}]){
 for(const item of modes){
  if(process.env.WIIFLOW_AUDIT_RESUME&&report.some(r=>r.id===item.id&&r.aspect===aspect.name&&r.passed))continue;
  const page=await browser.newPage({viewport:aspect}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const row={id:item.id,source:item.source,mode:item.mode.name,aspect:aspect.name,signature:item.signature,failures:[]};
  try{
   await page.route('**/theme-bridge.js',route=>route.fulfill({contentType:'text/javascript',body:`(()=>{const callbacks={};window.WiiFlowImport=${JSON.stringify({modes:[item.mode],ui:{},defaults:{},transitionClearance:false})};window.ThemeHub={state:null,on:(n,f)=>(callbacks[n]??=[]).push(f),sound(){},save(){},send(){},open(){},launch(){window.__launches=(window.__launches||0)+1;},connect(){},emit(n,v){if(n==='state')this.state=v;for(const fn of callbacks[n]??[])fn(v);}};})();`}));
   await page.route('**/renderer.js',route=>route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
   await page.route('**/preview/matrix-art-*.svg',async route=>{const id=Number(/matrix-art-(\d+)/.exec(route.request().url())[1]);await new Promise(r=>setTimeout(r,25));await route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="144"><rect width="96" height="144" fill="hsl(${id*43%360},60%,35%)"/><rect x="4" y="4" width="88" height="136" rx="8" fill="none" stroke="white"/><text x="48" y="80" text-anchor="middle" fill="white" font-size="30">${id}</text></svg>`});});
   await page.goto(new URL('/themes/wiiflow-default/index.html',url).href);
   await page.evaluate(()=>window.ThemeHub.emit('state',{games:Array.from({length:27},(_,i)=>({appid:i+1,name:'Game '+(i+1),installed:true,art:{portrait:[location.origin+'/preview/matrix-art-'+(i+1)+'.svg']}})),settings:{animations:true},saved:{lastAppid:1}}));
   await page.waitForFunction(()=>window.__cases?.size&&[...window.__cases.values()].every(e=>e.frontSettled&&e.coverImage));
   const check=async(expected)=>{
    const state=await page.evaluate(()=>({cases:[...window.__cases.values()].map(e=>({id:e.button.dataset.appid,selected:e.button.classList.contains('selected'),row:Number(e.button.dataset.row),offset:Number(e.button.dataset.offset),target:[...e.target.toArray(),e.angle,e.tilt,e.roll,...e.flowScale.toArray()],painted:e.group.visible})),camera:window.__camera?.position.toArray(),step:window.WiiFlowImport.browseStep()}));
    assert(state.cases.length<=27);assert.equal(new Set(state.cases.map(e=>e.id)).size,state.cases.length,'Duplicate game in allocated rows');
    assert(state.cases.every(e=>e.target.every(Number.isFinite)),'Nonfinite target pose');assert(state.camera?.every(Number.isFinite),'Nonfinite camera');
    const selected=state.cases.filter(e=>e.selected);assert.equal(selected.length,1);if(expected)assert.equal(selected[0].id,String(expected),'One directional press must select the expected game');
    return state;
   };
   let state=await check(1);row.rows=[...new Set(state.cases.map(e=>e.row))];row.slots=state.cases.length;
   const sourceRows=Number((aspect.name==='4-3'?item.mode.browse.rows_4_3:undefined)??item.mode.browse.rows??1);
   assert.equal(state.step,Math.min(9,Math.max(1,Math.round(sourceRows)|1)),'Authored row count must be preserved');
   if(state.step>1){const above=state.cases.find(e=>e.row===1&&e.offset===0);assert(above,'Multi-row layout has an upper neighbour');await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'up'}));await check(above.id);await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'down'}));await check(1);}
   await page.waitForTimeout(450);row.capture=item.id+'-'+aspect.name+'.png';await page.screenshot({path:resolve(output,row.capture)});
   await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'right'}));await check(state.step+1);
   await page.waitForFunction(()=>!window.WiiFlowImport.slottingBusy);
   await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'left'}));await check(1);
   // Cross several layout columns in one burst, including wraparound.
   for(let i=0;i<4;i++)await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'left'}));
   await check();
   const chosen=await page.locator('#covers .selected').getAttribute('data-appid');
   await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'a'}));assert(await page.locator('body').evaluate(e=>e.classList.contains('game-open')),'Selection opens preview');
   await page.waitForTimeout(300);const previewState=await check(chosen);
   const selectedData={...item.mode.browse,...item.mode.selected};
   const selectedAngle=(aspect.name==='4-3'?selectedData.center_angle_4_3:undefined)??selectedData.center_angle??[0,0,0];
   assert.equal(previewState.cases.find(e=>e.selected).target[3],selectedAngle[1],'Preview keeps the authored selected rotation, including full turns');
   row.preview=item.id+'-'+aspect.name+'-preview.png';await page.screenshot({path:resolve(output,row.preview)});
   await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'b'}));assert(!await page.locator('body').evaluate(e=>e.classList.contains('game-open')));await check(chosen);
   assert.equal(await page.evaluate(()=>window.__launches||0),0,'Browsing and preview must never launch');
   // Short libraries must leave excess slots empty rather than repeat games.
   await page.evaluate(()=>window.ThemeHub.emit('state',{...window.ThemeHub.state,games:window.ThemeHub.state.games.slice(0,5)}));
   await page.waitForFunction(()=>window.__cases.size<=5);state=await check();assert.equal(state.cases.length,Math.min(5,row.slots));
   await page.evaluate(()=>window.ThemeHub.emit('state',{...window.ThemeHub.state,games:[]}));await page.waitForFunction(()=>window.__cases.size===0);assert(await page.locator('#empty').isVisible());
   assert.deepEqual(errors,[]);row.passed=true;
  }catch(error){row.failures.push(String(error));row.errors=errors;console.error('FAIL',item.id,aspect.name,String(error));}
  finally{const previous=report.findIndex(r=>r.id===row.id&&r.aspect===row.aspect);if(previous>=0)report.splice(previous,1);report.push(row);writeFileSync(resolve(output,'report.json'),JSON.stringify(report,null,2));await page.evaluate(()=>window.ThemeHub?.emit('dispose')).catch(()=>{});await page.close();}
  if(row.passed)console.log('PASS',item.id,aspect.name,'rows',row.rows,'slots',row.slots);
 }
}
}finally{await browser.close();server.closeAllConnections();server.close();}
assert(report.every(r=>r.passed),report.filter(r=>!r.passed).map(r=>r.id+' '+r.aspect+': '+r.failures.join(';')).join('\n'));
console.log(`PASS ${report.length} real-mode/aspect combinations (${new Set(report.map(m=>m.signature)).size} source geometry signatures), navigation, previews, delayed art, short and empty libraries`);
