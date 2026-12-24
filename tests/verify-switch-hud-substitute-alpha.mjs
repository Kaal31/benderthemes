import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const entry=`import React from 'react';import{createRoot}from'react-dom/client';import{SwitchHudTree}from'./src/themes/SwitchHudTree';
const effect={black:[0,255,0,255],white:[0,255,0,255],palette:{black:[0,0,0,0],white:[0,0,0,0]}};
createRoot(document.getElementById('root')).render(<div style={{position:'absolute',left:700,top:200}}><SwitchHudTree effects={{wifi:effect}} animations={[]} modern={false} dark enabled={false} open={false} now={new Date('2026-12-20T12:34:00')} level={.72} charging={false} hour12={false} scale={1}/></div>);`;
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}}),browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1000,height:500}});await page.setContent('<body style="background:black"><div id="root"></div></body>');await page.addScriptTag({content:built.outputFiles[0].text});
 const wifi=page.locator('[data-hud-file="HudSignal"][data-hud-pane="P_Wifi"]');await wifi.waitFor();
 assert(await wifi.locator('feComposite[in2="SourceAlpha"]').count()>0,'Substitute HUD glyph tint must preserve its source silhouette');
 const shot=await wifi.screenshot();
 const pixels=await page.evaluate(async data=>{const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob());const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const context=canvas.getContext('2d');context.drawImage(image,0,0);const d=context.getImageData(0,0,canvas.width,canvas.height).data;let green=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>100&&d[i]<60&&d[i+2]<60)green++;return {green,total:d.length/4};},shot.toString('base64'));
 assert(pixels.green>pixels.total*.02,'Opaque green registers must still tint the signal strokes');assert(pixels.green<pixels.total*.65,'Transparent space must not become an opaque colored quad');
 console.log('PASS substitute HUD opaque-register tint retains Wi-Fi silhouette');
}finally{await browser.close();}
