import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const entry=`import React from 'react';import{createRoot}from'react-dom/client';import{SwitchNativeFocus}from'./src/themes/SwitchNativeFocus';import{SwitchNativeContext}from'./src/themes/SwitchWidgetTree';import{SwitchLimitContext}from'./src/themes/switchLimitContext';
const track=(property,start,end)=>({property,interpolation:'hermite',keys:[{frame:0,value:start,slope:(end-start)/60},{frame:60,value:end,slope:(end-start)/60}]});
const native={panes:{},effects:{},animations:[{pane:'cursor',event:'wait',frames:60,loop:true,tracks:[track(5,0,180),track(27,0,80)]},{pane:'cursorGlow',event:'wait',frames:60,loop:true,tracks:[track(27,0,80)]}]};
const root=createRoot(document.getElementById('root'));window.paint=enabled=>root.render(<SwitchNativeContext.Provider value={native}><SwitchLimitContext.Provider value={{event:'',serial:0,enabled}}><div style={{width:200,height:200,position:'relative'}}><SwitchNativeFocus effects={{cursor:{borderWidth:5}}} modern dark width={200} height={200}/></div></SwitchLimitContext.Provider></SwitchNativeContext.Provider>);window.paint(true);`;
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}}),browser=await chromium.launch();
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent('<div id="root"></div>');await page.addScriptTag({content:built.outputFiles[0].text});
 const cursor=page.locator('[data-native-cursor-radius]');await cursor.waitFor();
 await cursor.evaluate(e=>e.getAnimations().forEach(a=>{a.pause();a.currentTime=500;}));
 await page.waitForFunction(()=>Math.abs(Number(document.querySelector('[data-native-cursor-radius]').dataset.nativeCursorRadius)-40)<.1);
 assert(await cursor.evaluate(e=>getComputedStyle(e).transform.includes('-1')),'The idle transform must rotate the outline, not just update metadata');
 assert(await cursor.evaluate(e=>decodeURIComponent(getComputedStyle(e).maskImage).includes('rx="37.5"')),'The SVG mask must receive the animated corner radius');
 await page.evaluate(()=>window.paint(false));await page.waitForFunction(()=>Number(document.querySelector('[data-native-cursor-radius]').dataset.nativeCursorRadius)===80);
 assert.equal(await cursor.evaluate(e=>e.getAnimations().length),0,'Disabled motion must apply a terminal pose without a live cursor player');assert.deepEqual(errors,[]);
 console.log('PASS imported idle cursor rotation, animated radius mask and disabled terminal pose');
}finally{await browser.close();}
