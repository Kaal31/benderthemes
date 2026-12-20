import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
import{WiiuImportedCursor}from'./src/themes/WiiuImportedCursor';import{Ps3Pointers}from'./src/themes/Ps3Pointers';
import{WIIU_IMPORTED_CSS}from'./src/themes/wiiuImportedStyles';
const root=createRoot(document.getElementById('root')),controllerHide={current:null};window.controllerInput=()=>controllerHide.current?.();
window.draw=enabled=>flushSync(()=>root.render(<><style>{WIIU_IMPORTED_CSS}</style><div className="nt-wiiu" style={{position:'absolute',left:20,top:20,width:1280,height:800,transform:'scale(.5)',transformOrigin:'top left'}}><button>Software</button><WiiuImportedCursor controllerHide={controllerHide} image={enabled?'/cursor.png':undefined} heldImage="/held.png" glowImage="/glow.png" heldGlowImage="/held-glow.png" color="#ffb2fc"/></div><div data-dht-root="" data-dht-theme="ps3"><Ps3Pointers pointers={enabled?{pointer_arrow:{image:'/arrow.png',x:20,y:2},pointer_finger:{image:'/finger.png',x:16,y:10},pointer_click:{image:'/click.png',x:16,y:10}}:undefined}/><button id="ps3button" style={{position:'absolute',left:700,top:20}}><span>PS3</span></button></div></>));window.draw(true);`},bundle:true,write:false,format:'iife',jsx:'automatic'});
const browser=await launch();
try{
 const p=await browser.newPage();
 await p.route('http://pointer.test/**',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><div id="root"></div>'}));
 await p.goto('http://pointer.test');await p.addScriptTag({content:bundle.outputFiles[0].text});
 await p.mouse.move(220,120);
 const image=p.locator('[data-wiiu-imported-cursor]');
 const glow=p.locator('[data-wiiu-imported-cursor-glow]');
 assert.deepEqual(await image.evaluate(n=>({visible:getComputedStyle(n).visibility,transform:n.style.transform})),{visible:'visible',transform:'translate(372px, 188px)'});
 assert.equal(await p.locator('.nt-wiiu button').evaluate(n=>getComputedStyle(n).cursor),'none','Hide the system cursor while displaying the imported one');
 await p.evaluate(()=>window.controllerInput());assert.equal(await image.evaluate(n=>getComputedStyle(n).visibility),'hidden','Steam controller input hides the imported pointer');await p.mouse.move(221,120);
 assert.equal(await glow.evaluate(n=>n.style.transform),await image.evaluate(n=>n.style.transform));
 await p.mouse.down();assert.ok((await image.getAttribute('src')).endsWith('/held.png'));assert.ok((await glow.getAttribute('src')).endsWith('/held-glow.png'));await p.mouse.up();
 assert.ok((await image.getAttribute('src')).endsWith('/cursor.png'));
 await p.keyboard.press('ArrowRight');assert.equal(await image.evaluate(n=>getComputedStyle(n).visibility),'hidden','D-pad input hides the mouse pointer');
 assert.ok(await p.locator('#ps3button').evaluate(n=>getComputedStyle(n).cursor.includes('finger.png')&&getComputedStyle(n).cursor.includes('16 10')),'PS3 imported finger cursor keeps its hotspot');
 await p.locator('#ps3button span').hover();await p.mouse.down();
 assert.ok(await p.locator('#ps3button span').evaluate(n=>getComputedStyle(n).cursor.includes('click.png')),'Pressed descendants use the imported click cursor');await p.mouse.up();
 await p.evaluate(()=>window.draw(false));assert.equal(await image.count(),0);
 assert.equal(await p.locator('.nt-wiiu').getAttribute('data-wiiu-pointer-active'),null,'Removing the skin restores the system cursor');
 assert.equal(await p.locator('[data-ps3-imported-pointers]').count(),0);
 console.log('PASS Wii U pointer scaling, held art, keyboard hiding and cleanup; PS3 cursor artwork and hotspots');
}finally{await browser.close();}
