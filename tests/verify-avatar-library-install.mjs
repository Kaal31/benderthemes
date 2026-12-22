import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const out='out/avatar-library-install';
mkdirSync(out,{recursive:true});
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}});
 const bridge=process.env.AVATAR_TEST_BRIDGE;
 const target=new URL(process.env.HUB_PREVIEW||'preview.html',url);
 target.search='?theme=x360&xs=nxe&embed=1&still=1&consoleArt=1';
 await p.addInitScript(bridge=>{
   window.installs=0;
   window.__avatarEngineCall=async(name,args)=>{
     if(name==='x360_engine_install'){
       window.installs++;
       return {ready:false,mode:'auto',installing:true,completed:1,total:73};
     }
     if(window.available&&bridge){
       if(name==="x360_engine_status")window.polledWhileAway=true;
       const response=await fetch(bridge+'/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)});
       return response.json();
     }
     return {ready:false,mode:'auto',canInstall:true,installing:!!window.installs,completed:1,total:73};
   };
 },bridge);
 await p.goto(target.href);
 await p.locator('.dht-x360-avatar').first().waitFor();
 await p.evaluate(()=>window.__openThemeSettings());
 const menu=p.locator('.dht-menu[data-settings-menu="true"]');
 await menu.getByRole('button',{name:/^Screen and layout/}).click();
 await menu.getByRole('button',{name:/^Avatar renderer/}).click();
 const install=menu.getByRole('button',{name:/^Download and use stock avatars/});
 await install.waitFor();
 await p.screenshot({path:out+'/offer.png'});
 assert.equal(await p.evaluate(()=>window.installs),0);
 await install.click();
 await menu.getByText(/Downloading avatars/).first().waitFor({timeout:5000});
 assert.equal(await p.evaluate(()=>window.installs),1);
 await p.screenshot({path:out+'/progress.png'});
 if(bridge){
   for(let n=0;n<3;n++)await p.keyboard.press('Escape');
   await p.keyboard.press('ArrowRight');
   await p.locator('.dht-x360-avatar').waitFor({state:'detached'});
   await p.evaluate(()=>window.available=true);
   await p.waitForFunction(()=>window.polledWhileAway,{},{timeout:8500});
   await p.keyboard.press('ArrowLeft');
   await p.locator('[data-avatar-engine="ready"] canvas').first().waitFor({timeout:45000});
   assert.equal(await p.locator('.dht-x360-avatar').count(),0);
   await p.waitForTimeout(900);
   await p.screenshot({path:out+'/installed.png'});
 }
 console.log('PASS explicit avatar download, progress'+(bridge?' and automatic handoff to stock renderer':''));
}finally{await browser.close();server.closeAllConnections();server.close();}
