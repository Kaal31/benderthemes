import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
const out='out/switch-capture-mask';mkdirSync(out,{recursive:true});
const source=`import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';import{SwitchNativeContext}from'./src/themes/SwitchWidgetTree';import{SwitchAppletCapture}from'./src/themes/SwitchAppletCapture';import{startSwitchCapture}from'./src/themes/switchCaptureTransition';
const root=createRoot(document.getElementById('overlay'));window.ready=false;
window.go=()=>{window.addEventListener('dht:switch-capture-ready',()=>queueMicrotask(()=>{document.getAnimations().forEach(a=>{a.pause();a.currentTime=0;});window.ready=true;}),{once:true});return startSwitchCapture(document.getElementById('source'),()=>flushSync(()=>root.render(<SwitchNativeContext.Provider value={{nativeMaterials:{SystemAppletFader:{W_MaskLT:{white:[0,0,0,255]}}}}}><SwitchAppletCapture frame={{gpu:true,url:'',kind:'game',serial:1}} effects={{}} animations={[]} modern dark enabled/></SwitchNativeContext.Provider>)),()=>root.render(null));};`;
const bundle=await build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}}),browser=await launch();
try{
 const context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out+'/recordings',size:{width:1280,height:720}}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<body style="margin:0"><div id="source" style="position:absolute;inset:0;background:rgb(240,40,20)"></div><div id="overlay" style="position:absolute;inset:0"></div>');await page.addScriptTag({content:bundle.outputFiles[0].text});
 assert(await page.evaluate(()=>window.go()));await page.waitForFunction(()=>window.ready);await page.waitForTimeout(150);
 assert.equal(await page.locator('[data-native-capture-mask]').getAttribute('data-frame-width'),'4');
 const outline=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement,'::view-transition-old(dht-switch-capture)');return {style:s.outlineStyle,color:s.outlineColor,width:s.outlineWidth}});
 assert.deepEqual(outline,{style:'solid',color:'rgb(0, 0, 0)',width:'4px'});
 const screenshot=await page.screenshot({path:out+'/native-frame.png'});
 const pixels=await page.evaluate(async data=>{const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob()),c=document.createElement('canvas');c.width=1280;c.height=720;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);return [96,640].map(x=>[...ctx.getImageData(x,360,1,1).data]);},screenshot.toString('base64'));
 assert.deepEqual(pixels[0],[0,0,0,255],'authored black window frame must paint above frozen capture pixels');assert.deepEqual(pixels[1],[240,40,20,255],'window content remains the captured host image');assert.deepEqual(errors,[]);
 await page.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));await page.close();await context.close();console.log('PASS measured native capture frame, material color, GPU outline pixels and unmodified capture center');
}finally{await browser.close();}
