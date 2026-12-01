import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
// These are converted, real Themezer packages kept locally for importer QA.
// Supply SWITCH_REPORT_FIXTURES when running against another fixture directory.
const fixtures=process.env.SWITCH_REPORT_FIXTURES??'work/themezer-validation';
const output='out/switch-reported-bugs';mkdirSync(output,{recursive:true});
const ids=(process.env.SWITCH_REPORT_CASES??'F068,F5C1,1F098,13782,1EFD1,1F012').split(',');
const skins=Object.fromEntries(ids.map(id=>[id,JSON.parse(readFileSync(`${fixtures}/${id}.json`,'utf8'))]));
const built=await build({entryPoints:['preview/main.tsx'],bundle:true,write:false,format:'iife',jsx:'automatic',minify:true,alias:{'@decky/ui':'./preview/stubs/ui.tsx','@decky/api':'./preview/stubs/api.ts'},define:{'process.env.NODE_ENV':'"production"'}});
let template=readFileSync('preview/preview.html','utf8');
const scripts=[...template.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
const bundle=scripts.reduce((a,b)=>a[1].length>b[1].length?a:b);
template=template.slice(0,bundle.index)+'<script>'+built.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>'+template.slice(bundle.index+bundle[0].length);
writeFileSync(`${output}/current.html`,template);
const {server,url}=await startPreviewServer(),browser=await launch(),report=[];
const address=new URL('/'+output+'/current.html',url).href;
try{
 for(const id of ids){
  const layouts=[];
  for(const height of [720,800]){
   const page=await browser.newPage({viewport:{width:1280,height}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,route=>route.request().resourceType()==='image'?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#f0b020"/></svg>'}):route.abort());
   await page.addInitScript(skin=>{window.__testSwitch=skin;const D=Date;window.Date=class extends D{constructor(...args){super(...(args.length?args:[1796122800000]));}static now(){return 1796122800000;}};},skins[id]);
   await page.goto(address+`?theme=switch&embed=1&h=${height}&still=1`);
   await page.waitForFunction(()=>!!window.__updateTheme);
   await page.evaluate(()=>window.__updateTheme({bootIntro:false,hubStartupAnimation:false,animations:false,styles:{switch:{systemGraphics:'builtin'}}}));
   await page.locator('.dht-switch-game-root').first().waitFor();await page.waitForTimeout(1200);await page.evaluate(()=>Promise.allSettled([...document.images].map(img=>img.decode())));await page.waitForTimeout(200);
   const geometry=await page.evaluate(()=>{
    const root=document.querySelector('.dht-switch-root'),r=root.getBoundingClientRect();
    const nodes=[...root.querySelectorAll('.dht-switch-tile,.dht-switch-dock,[data-scene-pane],.dht-switch-hud')];
    return {root:{x:r.x,y:r.y,width:r.width,height:r.height},nodes:nodes.filter(el=>el.getClientRects().length).map(el=>{const b=el.getBoundingClientRect();return [el.getAttribute('data-scene-pane')??el.className,b.x-r.x,b.y-r.y,b.width,b.height];})};
   });
   assert.equal(geometry.root.width,1280);assert.equal(geometry.root.height,720);assert.equal(geometry.root.y,(height-720)/2);
   layouts.push(geometry.nodes);
   await page.screenshot({path:`${output}/${id}-${height}.png`});
   assert.deepEqual(errors,[],id+' browser errors');
   // Real-time focus moves must retain the clocks of all unaffected game roots.
   if(height===800&&['13782','1EFD1'].includes(id)){
    await page.evaluate(()=>window.__updateTheme({animations:true}));await page.waitForTimeout(700);
    for(let move=0;move<4;move++){
     await page.evaluate(()=>{
      window.__rowWatch=[...document.querySelectorAll('.dht-switch-game-root')].slice(6,10).map(el=>el.closest('[data-scene-pane=RootPane]')??el).map(el=>({el,players:el.getAnimations({subtree:true}),opacity:getComputedStyle(el).opacity,paint:[...el.querySelectorAll('[data-scene-paint]')].filter(p=>!p.getAnimations().some(a=>a.effect?.getKeyframes().some(k=>'opacity' in k))).map(p=>[p,getComputedStyle(p).opacity])}));
     });
     await page.keyboard.press('ArrowRight');
     for(const delay of [20,40,60,130,80]){
      await page.waitForTimeout(delay);
      const state=await page.evaluate(()=>window.__rowWatch.map(({el,players,opacity,paint})=>({playerCount:players.length,paintStable:paint.every(([p,alpha])=>getComputedStyle(p).opacity===alpha),retained:players.every(p=>el.getAnimations({subtree:true}).includes(p)),opacity:getComputedStyle(el).opacity,before:opacity})));
      for(const s of state){assert(s.playerCount>0,`${id}: watcher must include native root animations`);assert(s.paintStable,`${id}: unaffected paint alpha changed`);assert(s.retained,`${id}: unaffected row animation restarted on move ${move}`);assert.equal(s.opacity,s.before,`${id}: unaffected root faded`);}
     }
     await page.screenshot({path:`${output}/${id}-move-${move}.png`});
    }
    console.log('PASS',id,'real-time navigation: unaffected animations/opacity retained');
   }
   await page.close();
  }
  assert.equal(layouts[0].length,layouts[1].length,id+' node count');
  let delta=0;for(let i=0;i<layouts[0].length;i++){assert.equal(layouts[0][i][0],layouts[1][i][0]);for(let j=1;j<5;j++)delta=Math.max(delta,Math.abs(layouts[0][i][j]-layouts[1][i][j]));}
  writeFileSync(`${output}/${id}-geometry.json`,JSON.stringify(layouts));
  assert(delta<.1,`${id} changed relative geometry by ${delta}px`);
  report.push({id,nodes:layouts[0].length,maxRelativeDelta:delta,viewports:[720,800]});
  console.log('PASS',id,'720/800 geometry matched',layouts[0].length,'panes');
 }
 writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));
}finally{await browser.close();server.closeAllConnections();server.close();}
