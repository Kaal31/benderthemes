import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const out='out/nxe-channel-reversal';
mkdirSync(out,{recursive:true});
const {server,url}=await startPreviewServer(),b=await launch();
try{
 const p=await b.newPage({viewport:{width:1280,height:800},recordVideo:{dir:out,size:{width:960,height:600}}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const target=new URL(process.env.HUB_PREVIEW||'preview.html',url);
 target.search='?theme=x360&xs=nxe&embed=1&consoleArt=1';
 await p.goto(target.href);
 await p.locator('[data-nxe-channel]').waitFor();
 await p.getByText('Press any button to skip',{exact:true}).waitFor({state:'hidden'});
 const press=button=>p.keyboard.press(button===9?'ArrowUp':'ArrowDown');
 const channel=()=>p.locator('[data-nxe-channel]').getAttribute('data-nxe-channel');
 const card=p.locator('[data-nxe-channel] .dht-x360n-card').nth(1);
 const transform=()=>card.evaluate(e=>getComputedStyle(e).transform);
 await p.waitForTimeout(5800);
 const before=await transform();
 await p.screenshot({path:out+'/initial.png'});
 const middle=await card.evaluate(async el=>{
   el.click();
   await new Promise(requestAnimationFrame);
   const transition=el.getAnimations().find(a=>a.transitionProperty==='transform');
   if(!transition)throw Error('Missing horizontal transform transition');
   transition.pause();
   transition.currentTime=90;
   const midpoint=getComputedStyle(el).transform;
   transition.finish();
   return midpoint;
 });
 assert.notEqual(before,middle);assert.notEqual(middle,await transform());
 for(let i=0;i<8&&await channel()!=='games';i++){await press(9);await p.waitForTimeout(100);}
 assert.equal(await channel(),'games');
 await p.waitForTimeout(320);
 // Sample the first frame when the next category rises from below the list.
 // The old 128px viewport cut through the selected heading at this point.
 await press(10);
 const sampleLabels=()=>p.evaluate(()=>{
   const active=document.querySelector('.dht-x360n-channel[data-selected=true]');
   const box=active.parentElement.getBoundingClientRect();
   const bounds=active.getBoundingClientRect();
   return {name:active.textContent,inside:bounds.top>=box.top&&bounds.bottom<=box.bottom,
     visible:Number(getComputedStyle(active).opacity)>.9,
     clipped:[...active.parentElement.children].some(el=>{
       const r=el.getBoundingClientRect();
       return Number(getComputedStyle(el).opacity)>.01&&(r.top<box.top-.1||r.bottom>box.bottom+.1);
     })};
 });
 await p.evaluate(()=>{for(const a of document.querySelector('.dht-x360n-channel[data-selected=true]').parentElement.getAnimations({subtree:true})){
    a.pause();a.currentTime=0;
 }});
 const start=await sampleLabels();
 assert.equal(start.name,'Game Marketplace');
 assert.ok(start.visible&&start.inside&&!start.clipped,JSON.stringify(start));
 await p.screenshot({path:out+'/category-entry.png'});
 await p.evaluate(()=>{for(const a of document.querySelector('.dht-x360n-channel[data-selected=true]').parentElement.getAnimations({subtree:true}))a.play()});
 await press(9);
 for(const [i,button] of [10,9,10,9,10,9].entries()){
   await press(button);
   await p.waitForTimeout(55);
   const id=await channel();
   const label=await sampleLabels();
   assert.ok(label.visible&&label.inside&&!label.clipped,JSON.stringify(label));
   assert.equal(id,button===10?'market':'games');
   assert.equal(await p.locator('.dht-nxe-channel-row').count(),1);
   assert.equal(await p.locator('[data-nxe-outgoing]').count(),0);
   if(i<2)await p.screenshot({path:out+'/'+id+'.png'});
 }
 await p.emulateMedia({reducedMotion:'reduce'});await press(10);
 assert.equal(await p.locator('[data-nxe-channel]').evaluate(e=>getComputedStyle(e).animationName),'none');
 await p.emulateMedia({reducedMotion:'no-preference'});
 await p.evaluate(()=>window.__seedSettings({theme:'x360',x360:{style:'nxe'},animations:false,onboardingDone:true}));
 await press(9);await p.waitForTimeout(100);
 assert.equal(await p.locator('[data-nxe-channel]').evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.deepEqual(errors,[]);
 console.log('PASS NXE card interpolation, single stack on reversals, reduced motion and disabled animations');
}finally{await b.close();server.closeAllConnections();server.close();}
