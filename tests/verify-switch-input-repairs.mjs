import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const read=id=>JSON.parse(readFileSync('work/themezer-validation/'+id+'.json','utf8')).screens.home.conversion;
if(!['2CCD','15D30'].every(id=>existsSync('work/themezer-validation/'+id+'.json'))){console.log('SKIP local repaired-input fixtures have not been prepared');process.exit(0);}
const cart=read('2CCD'),oem=read('15D30');
assert.equal(cart.warnings.length,0);assert.equal(oem.warnings.length,0);assert.equal(cart.inputRepairs.length,2);assert.equal(oem.inputRepairs.length,1);
const entry=`import React from 'react';import{createRoot}from'react-dom/client';import{SwitchAppletTree}from'./src/themes/SwitchAppletTree';import{SwitchNativeContext}from'./src/themes/SwitchWidgetTree';
const cart=${JSON.stringify(cart)},oem=${JSON.stringify(oem)},root=createRoot(document.getElementById('root'));
window.paint=active=>root.render(<><div id="shop" style={{position:'absolute',left:220,top:180}}><SwitchNativeContext.Provider value={cart}><SwitchAppletTree id="shop" label="Shop" effects={cart.effects} animations={cart.animations} modern={false} dark enabled={false} active={active} pressed={false} scale={1} onActivate={()=>{}}/></SwitchNativeContext.Provider></div><div id="news" style={{position:'absolute',left:600,top:180}}><SwitchNativeContext.Provider value={oem}><SwitchAppletTree id="news" label="News" effects={oem.effects} animations={oem.animations} modern dark enabled={false} active pressed={false} scale={1} onActivate={()=>{}}/></SwitchNativeContext.Provider></div></>);window.paint(false);`;
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}}),browser=await chromium.launch();
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent('<div id="root"></div>');await page.addScriptTag({content:built.outputFiles[0].text});
 const icon=page.locator('#shop [data-widget-pane="P_Pict"]');await icon.waitFor({state:'attached'});
 assert.equal(await icon.evaluate(e=>getComputedStyle(e).visibility),'hidden','Repaired Inactive must actually hide the shop picture');
 await page.evaluate(()=>window.paint(true));await page.waitForFunction(()=>getComputedStyle(document.querySelector('#shop [data-widget-pane="P_Pict"]')).visibility==='visible');
 assert.equal(await page.locator('#news [data-widget-pane="N_Tip"]').isVisible(),false,'Recovered news-resource patch must hide the tooltip even while selected');
 assert.deepEqual(errors,[]);console.log('PASS Cartopeia shop visibility changes and OEM news tooltip patch reaches the renderer; repair records preserved');
}finally{await browser.close();}
