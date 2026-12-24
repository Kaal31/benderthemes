import assert from 'node:assert/strict';
import {build} from 'esbuild';import {launch} from './browser.mjs';import {mkdirSync} from 'node:fs';
const source=`import React from 'react';import{createRoot}from'react-dom/client';import{SwitchGameMotion}from'./src/themes/SwitchGameMotion';import{SwitchMaterial}from'./src/themes/SwitchMaterial';import{Img}from'./src/common';
const root=createRoot(document.getElementById('root'));
window.renderCachedCover=(key)=>root.render(<SwitchGameMotion key={key} effects={{}} animations={[]} modern={false} active enabled={false} dark unitX={1} unitY={1} focus={null} touch={false} running={false}><Img rememberSource srcs={['https://cover.test/unavailable.png','https://cover.test/available.png']}/></SwitchGameMotion>);
window.renderTinted=()=>root.render(<div style={{position:'absolute',left:72,top:72,width:256,height:256}}><SwitchMaterial surfaceStyle={false} effect={{white:[255,255,255,255],black:[0,0,0,0],corners:Object.fromEntries(['ColorTL','ColorTR','ColorBL','ColorBR'].map(k=>[k,[120,80,200,128]]))}}><img src='https://cover.test/tinted.svg' style={{width:'100%',height:'100%'}}/></SwitchMaterial></div>);
window.renderCover=({modern=false,source,fallback=false,enabled=false,pulse=false})=>root.render(<div style={{position:'absolute',left:200,top:200}}><SwitchGameMotion effects={{}} animations={[]} nativePanes={{RdtBtnIconGame:{P_IconGame:{radius:20}}}} nativeMaterials={{}} nativeAnimations={{RdtBtnIconGame:pulse?[{pane:'P_IconGame',event:'active',source:'RdtBtnIconGame_Active.bflan',frames:200,loop:true,tracks:[{property:8,interpolation:'hermite',keys:[{frame:0,value:290,slope:0},{frame:100,value:275,slope:0},{frame:200,value:290,slope:0}]}]}]:[]}} modern={modern} dark active enabled={enabled} unitX={1} unitY={1} focus={<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20'%3E%3Crect width='20' height='20' fill='blue'/%3E%3C/svg%3E" style={{width:20,height:20}}/>} touch={false} running={false}>{fallback?<div data-game-art-fallback="" style={{width:'100%',height:'100%',background:'rgb(255,0,0)'}}>AB</div>:<img src={source} style={{width:'100%',height:'100%'}}/>}</SwitchGameMotion></div>);
`;
const built=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',alias:{'@decky/api':'./preview/stubs/api.ts','@decky/ui':'./preview/stubs/ui.tsx'}}),browser=await launch();
try{const page=await browser.newPage({viewport:{width:400,height:400}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent('<body style="margin:0;background:#202020"><div id="root"></div></body>');await page.addScriptTag({content:built.outputFiles[0].text});const red="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="red"/></svg>');
const decoder=await browser.newPage();const pixels=async(target=page)=>{const png=await target.screenshot();return decoder.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=c.height=400;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return [...ctx.getImageData(240,240,1,1).data];},png.toString('base64'));};
for(const modern of [false,true])for(const enabled of [false,true]){
 // An auxiliary cursor image is cached while the actual cover is still pending.
 let delayed;await page.route('https://cover.test/pending.png',route=>{delayed=route;});await page.evaluate(options=>window.renderCover(options),{modern,enabled,source:'https://cover.test/pending.png'});await page.getByRole('progressbar',{name:'Loading'}).waitFor({state:'attached'});assert.equal(await page.locator('[data-scene-pane="L_Loading"]').evaluate(e=>getComputedStyle(e).display),'block');
 await page.waitForFunction(()=>document.querySelector('[data-switch-game-art] img')?.complete===false);for(let i=0;i<50&&!delayed;i++)await page.waitForTimeout(10);assert(delayed);await delayed.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="red"/></svg>'});
 await page.waitForFunction(()=>document.querySelector('[data-scene-pane="L_Loading"]')?.style.display==='none');await page.waitForTimeout(240);assert((await pixels())[0]>245,'The final composite must paint the loaded cover');assert.equal(await page.locator('[data-scene-pane="P_Blank"]').evaluateAll(nodes=>nodes.every(node=>node.style.display==='none')),true,'Loaded covers must hide the entire empty-slot layer, including its border and shadow');
 // No new network event when the same cover is already cached.
 await page.evaluate(options=>window.renderCover(options),{modern,enabled,source:red});await page.locator('[data-switch-game-art] img').evaluate(e=>e.decode());await page.waitForTimeout(240);assert((await pixels())[0]>245);
 await page.evaluate(options=>window.renderCover(options),{modern,enabled,fallback:true});await page.waitForFunction(()=>document.querySelector('[data-scene-pane="L_Loading"]')?.style.display==='none');await page.waitForTimeout(240);assert((await pixels())[0]>245,'Missing images must reveal the named fallback');await page.unroute('https://cover.test/pending.png');
}
let failedRequests=0;
await page.route('https://cover.test/unavailable.png',route=>{failedRequests++;return route.abort();});
await page.route('https://cover.test/available.png',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="red"/></svg>'}));
for(const key of [1,2]){
 await page.evaluate(key=>window.renderCachedCover(key),key);
 await page.waitForFunction(()=>{const img=document.querySelector('[data-switch-game-art] img');return img?.src.endsWith('/available.png')&&img.complete&&img.naturalWidth;});
 assert.equal(await page.getByRole('progressbar',{name:'Loading'}).count(),0);
}
assert.equal(failedRequests,1,'A remounted cover starts at the previously successful candidate');
await page.unroute('https://cover.test/unavailable.png');
await page.unroute('https://cover.test/available.png');
await page.route('https://cover.test/available.png',route=>route.abort());
await page.route('https://cover.test/unavailable.png',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="blue"/></svg>'}));
await page.evaluate(()=>window.renderCachedCover(3));
await page.waitForFunction(()=>{const img=document.querySelector('[data-switch-game-art] img');return img?.src.endsWith('/unavailable.png')&&img.complete&&img.naturalWidth;});
// A native looping size effect must not replay the one-time cover reveal.
for(const modern of [false,true]){
 await page.evaluate(options=>window.renderCover(options),{modern,enabled:true,source:red,pulse:true});
 await page.locator('[data-switch-game-art] img').evaluate(e=>e.decode());
 await page.waitForFunction(()=>document.querySelector('[data-scene-pane="P_IconGame"]')?.getAnimations().length>=2);
 for(const time of [500,3335,3400,6670]){
  await page.locator('[data-scene-pane="P_IconGame"]').evaluate(async(el,time)=>{el.getAnimations().forEach(a=>{a.pause();a.currentTime=time;});await new Promise(requestAnimationFrame);},time);
  assert((await pixels())[0]>245,'Loaded cover remains painted across native pulse cycles at '+time+'ms');
 }
}
// Reproduce the failure where CEF accepts Steam's cover but blocks the generated
// SVG feImage gradient. Identity material records must not add that dependency.
const restricted=await browser.newPage({viewport:{width:400,height:400}});
restricted.on('pageerror',e=>errors.push(e.message));
await restricted.setContent('<meta http-equiv="Content-Security-Policy" content="img-src https:"><body style="margin:0;background:#202020"><div id="root"></div></body>');
await restricted.route('https://cover.test/restricted.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="red"/></svg>'}));
await restricted.addScriptTag({content:built.outputFiles[0].text});
await restricted.evaluate(()=>window.renderCover({modern:true,source:'https://cover.test/restricted.svg'}));await restricted.locator('[data-switch-game-art] img').evaluate(e=>e.decode());await restricted.waitForFunction(()=>document.querySelector('[data-scene-pane="L_Loading"]')?.style.display==='none');await restricted.waitForTimeout(240);
assert((await pixels(restricted))[0]>245,'An unchanged cover must remain visible when generated material images are blocked');
assert.equal(await restricted.locator('[data-switch-game-art] filter').count(),0,'Identity registers must not install an SVG material filter');
mkdirSync('out/switch-cover-audit',{recursive:true});await restricted.screenshot({path:'out/switch-cover-audit/restricted-cover-fixed.png'});await restricted.route('https://cover.test/tinted.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="white"/></svg>'}));
await restricted.evaluate(()=>window.renderTinted());await restricted.locator('img').evaluate(e=>e.decode());await restricted.waitForTimeout(100);
const tint=await pixels(restricted);assert(tint.slice(0,3).every((value,i)=>Math.abs(value-[76,56,116][i])<=2),'Uniform RGB and alpha tint must render without a gradient image: '+tint);assert.equal(await restricted.locator('feImage').count(),0);await restricted.close();
assert.deepEqual(errors,[]);mkdirSync('out/switch-cover-audit',{recursive:true});await page.screenshot({path:'out/switch-cover-audit/verified-cover-fallback.png'});console.log('PASS imported classic/modern Switch composite cover pixels, delayed/cached images, unrelated cursor images, fallback and animations on/off');
}finally{await browser.close();}
