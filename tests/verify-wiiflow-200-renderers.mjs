import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const read=file=>JSON.parse(readFileSync('tests/fixtures/wiiflow/'+file));
const all=['real-layout-modes.json','extended-layout-modes.json','continued-layout-modes.json','additional-layout-modes.json'].flatMap(read);
const references=read('unique-coverflows.json'),only=new Set((process.env.WIIFLOW_200_IDS||'').split(',').filter(Boolean));
const modes=references.filter(ref=>!only.size||only.has(ref.id)).map(ref=>{const mode=all.find(m=>m.id===ref.id);assert(mode,'Missing source '+ref.id);return {...mode,poseSignature:ref.poseSignature};});assert(modes.length);
const output=resolve(process.env.WIIFLOW_200_OUT||'out/wiiflow-200');mkdirSync(output,{recursive:true});
const source=readFileSync('themes/wiiflow-default/renderer-source.js','utf8').replace('entries=new Map()','entries=window.__cases=new Map()').replace('renderer.render(scene,camera);','window.__camera=camera;renderer.render(scene,camera);');
const bundle=await build({stdin:{contents:source,resolveDir:resolve('themes/wiiflow-default'),loader:'js'},bundle:true,write:false,format:'iife'});
const {server,url}=await startPreviewServer(),browser=await launch(),report=process.env.WIIFLOW_200_RESUME&&existsSync(resolve(output,'report.json'))?JSON.parse(readFileSync(resolve(output,'report.json'))):[];
try{
 for(const aspect of [{name:'wide',width:960,height:600},{name:'4-3',width:800,height:600}]){
  const page=await browser.newPage({viewport:aspect}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/theme-bridge.js',route=>route.fulfill({contentType:'text/javascript',body:`(()=>{const callbacks={};window.WiiFlowImport=${JSON.stringify({modes:modes.map(m=>m.mode),ui:{},defaults:{},transitionClearance:false})};window.ThemeHub={state:null,on:(n,f)=>(callbacks[n]??=[]).push(f),sound(){},save(){},send(){},open(){},launch(){window.__launches=(window.__launches||0)+1;},connect(){},emit(n,v){if(n==='state')this.state=v;for(const f of callbacks[n]??[])f(v);}};})();`}));
  await page.route('**/renderer.js',route=>route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.route('**/preview/batch-art-*.svg',async route=>{const id=Number(/batch-art-(\d+)/.exec(route.request().url())[1]);await new Promise(r=>setTimeout(r,15));await route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="144"><rect width="96" height="144" fill="hsl(${id*43%360},60%,35%)"/><text x="48" y="82" text-anchor="middle" fill="white" font-size="38">${id}</text></svg>`});});
  await page.goto(new URL('/themes/wiiflow-default/index.html',url).href);
  await page.evaluate(()=>window.ThemeHub.emit('state',{games:Array.from({length:27},(_,i)=>({appid:i+1,name:'Game '+(i+1),installed:true,art:{portrait:[location.origin+'/preview/batch-art-'+(i+1)+'.svg']}})),settings:{animations:false},saved:{lastAppid:1}}));
  const check=async expected=>{
   await page.waitForFunction(()=>window.__cases?.size&&[...window.__cases.values()].every(e=>e.frontSettled&&e.coverImage));
   const state=await page.evaluate(()=>({cases:[...window.__cases.values()].map(e=>({id:e.button.dataset.appid,selected:e.button.classList.contains('selected'),row:Number(e.button.dataset.row),offset:Number(e.button.dataset.offset),target:[...e.target.toArray(),e.angle,e.tilt,e.roll,...e.flowScale.toArray()]})),step:window.WiiFlowImport.browseStep(),camera:window.__camera?.position.toArray()}));
   assert.equal(new Set(state.cases.map(e=>e.id)).size,state.cases.length,'Duplicate cover allocation');assert(state.cases.length<=27);assert(state.cases.every(e=>e.target.every(Number.isFinite)));assert(state.camera.every(Number.isFinite));
   const selected=state.cases.filter(e=>e.selected);assert.equal(selected.length,1);if(expected)assert.equal(selected[0].id,String(expected));return state;
  };
  const authoredPose=(state,data,id)=>{
   const read=(key,fallback)=>(aspect.name==='4-3'?data[key+'_4_3']:undefined)??data[key]??(aspect.name==='wide'?data[key+'_4_3']:undefined)??fallback;
   const centre=state.cases.find(e=>e.selected),position=read('center_pos',[0,0,1]),angle=read('center_angle',[0,0,0]),scale=read('center_scale',[1,1,1]);
   const expected=[position[0],position[1]+.915,position[2],angle[1],angle[0]*Math.PI/180,angle[2]*Math.PI/180,scale[0]*1.286,scale[1]*1.253,scale[2]];
   expected.forEach((v,i)=>assert(Math.abs(centre.target[i]-v)<1e-7,id+' authored centre component '+i));
  };
  for(let i=0;i<modes.length;i++){
   const item=modes[i];if(i)await page.evaluate(()=>document.getElementById('import-layout').click());
   if(process.env.WIIFLOW_200_RESUME&&report.some(r=>r.id===item.id&&r.aspect===aspect.name&&r.passed))continue;
   await page.waitForFunction(()=>!window.WiiFlowImport.slottingBusy);
   let state=await check(1);const row={id:item.id,aspect:aspect.name,source:item.source,origin:item.origin,signature:item.poseSignature,rows:[...new Set(state.cases.map(e=>e.row))],slots:state.cases.length,failures:[]};
   authoredPose(state,item.mode.browse,item.id);const sourceRows=(aspect.name==='4-3'?item.mode.browse.rows_4_3:undefined)??item.mode.browse.rows??1;assert.equal(state.step,Math.min(9,Math.max(1,Math.round(sourceRows)|1)));
   await page.waitForTimeout(70);row.capture=item.id+'-'+aspect.name+'.png';await page.screenshot({path:resolve(output,row.capture)});
   if(state.step>1){const above=state.cases.find(e=>e.row===1&&e.offset===0);assert(above);await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'up'}));await check(above.id);await page.waitForFunction(()=>!window.WiiFlowImport.slottingBusy);await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'down'}));await check(1);}
   await page.waitForFunction(()=>!window.WiiFlowImport.slottingBusy);await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'right'}));await check(state.step+1);
   await page.waitForFunction(()=>!window.WiiFlowImport.slottingBusy);await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'left'}));await check(1);
   await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'a'}));assert(await page.locator('body').evaluate(e=>e.classList.contains('game-open')));state=await check(1);
   const d={...item.mode.browse,...item.mode.selected},angle=(aspect.name==='4-3'?d.center_angle_4_3:undefined)??d.center_angle??[0,0,0];assert.equal(state.cases.find(e=>e.selected).target[3],angle[1]);
   authoredPose(state,d,item.id+' preview');
   await page.waitForTimeout(70);row.preview=item.id+'-'+aspect.name+'-preview.png';await page.screenshot({path:resolve(output,row.preview)});
   await page.evaluate(()=>window.ThemeHub.emit('input',{btn:'b'}));assert(!await page.locator('body').evaluate(e=>e.classList.contains('game-open')));await check(1);assert.equal(await page.evaluate(()=>window.__launches||0),0);assert.deepEqual(errors,[]);
   row.passed=true;report.push(row);writeFileSync(resolve(output,'report.json'),JSON.stringify(report,null,2));console.log('PASS',i+1,'/',modes.length,item.id,aspect.name);
  }
  await page.evaluate(()=>window.ThemeHub.emit('dispose'));await page.close();
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
assert.equal(report.length,modes.length*2);console.log('PASS',modes.length,'distinct coverflows,',report.length,'full-renderer cases, navigation, delayed artwork, preview/cancel; settled captures use animations off');
