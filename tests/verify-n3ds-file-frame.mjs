import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';

const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
import{N3dsFileFrame}from'./src/themes/N3dsFileFrame';
const root=createRoot(document.getElementById('root'));
window.paint=small=>{const w=small?25:36,h=small?50:72;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="yellow"/><rect x="1" y="1" width="'+(w-2)+'" height="'+(h-3)+'" fill="blue"/><rect x="1" y="1" width="8" height="'+(h-3)+'" fill="red"/></svg>';
 flushSync(()=>root.render(<div style={{position:'relative',width:200,height:200}}><N3dsFileFrame small={small} src={'data:image/svg+xml,'+encodeURIComponent(svg)}/></div>));};`},bundle:true,write:false,format:'iife',jsx:'automatic'});
const browser=await launch();
try{
 const page=await browser.newPage();await page.setContent('<div id="root"></div>');await page.addScriptTag({content:bundle.outputFiles[0].text});
 for(const small of [false,true]){
  await page.evaluate(s=>window.paint(s),small);
  if(process.env.N3DS_FRAME_CAPTURE)await page.screenshot({path:process.env.N3DS_FRAME_CAPTURE.replace('.png',small?'-small.png':'-large.png')});
  const colors=await page.locator('[data-n3ds-imported-file-frame]').evaluate(async svg=>{
   const image=new Image();image.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await image.decode();
   const c=document.createElement('canvas');c.width=c.height=200;const g=c.getContext('2d');g.drawImage(image,0,0,200,200);
   return [10,90,110,190].map(x=>Array.from(g.getImageData(x,100,1,1).data));
  });
  assert.deepEqual(colors,[[0,0,255,255],[255,0,0,255],[255,0,0,255],[0,0,255,255]],'Frame halves mirror at the centre and exclude sampling gutters');
 }
 console.log('PASS imported 3DS large and small frame pixels: mirrored edges, centre and cropped gutters');
}finally{await browser.close();}
