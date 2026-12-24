import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
const out='out/wiiflow-222';
mkdirSync(out,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:854,height:534},deviceScaleFactor:1.5,recordVideo:{dir:out,size:{width:854,height:534}}});
 const errors=[],secondary=new Set();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/theme-bridge.js',route=>route.fulfill({contentType:'application/javascript',body:`(()=>{const callbacks={};window.ThemeHub={state:null,on:(n,f)=>(callbacks[n]??=[]).push(f),sound(){},save(){},send(){},open(){},launch(){},connect(){},emit(n,v){if(n==='state')this.state=v;for(const f of callbacks[n]??[])f(v);}};})();`}));
 const baseline=process.env.WIIFLOW_BASELINE;
 if(baseline)await page.route('**/renderer.js',r=>r.fulfill({body:readFileSync(baseline),contentType:'application/javascript'}));
 await page.route('**/preview/case-*.svg',route=>{
   const [,type,id]=/case-(\w+)-(\d+)/.exec(route.request().url());
   if(type!=='portrait')secondary.add(type+id);
   return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="480"><rect width="320" height="480" fill="hsl(${id*43%360},65%,34%)"/><text x="160" y="240" text-anchor="middle" fill="white" font-size="65">${type==='back'?'Back ':''}${id}</text></svg>`});
 });
 await page.addInitScript(()=>{
   window.backAllocations=0;
   const d=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'height');
   Object.defineProperty(HTMLCanvasElement.prototype,'height',{...d,set(value){
     if(this.width===768&&value===1152)window.backAllocations++;
     d.set.call(this,value);
   }});
 });
 await page.goto(new URL('/themes/wiiflow-default/index.html',url).href);
 await page.evaluate(()=>window.ThemeHub.emit('state',{games:Array.from({length:222},(_,i)=>({appid:i+1,name:'Game '+(i+1),installed:true,art:Object.fromEntries(['portrait','landscape','hero','extra','back'].map(k=>[k,[location.origin+'/preview/case-'+k+'-'+(i+1)+'.svg']]))})),settings:{animations:true},saved:{continueCoverPattern:true}}));
 await page.waitForSelector('#stage[data-preview-render-ready]',{state:'attached'});
 const press=btn=>page.evaluate(btn=>window.ThemeHub.emit('input',{btn}),btn);
 for(let i=0;i<6;i++){await press('right');await page.waitForTimeout(90);}
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>document.body.classList.add('still'));
 await page.waitForTimeout(1300);
 const browsing=await page.evaluate(()=>({backs:window.backAllocations,visible:document.querySelector('#covers').children.length,title:document.querySelector('#title').textContent}));
 console.log({browsing,extraRequests:secondary.size});
 await page.screenshot({path:out+(baseline?'/before':'/after')+'.png'});
 if(!baseline){
   assert.equal(browsing.visible,19);
   assert.equal(browsing.backs,0);
   assert.equal(secondary.size,0);
   assert.match(browsing.title,/Game 7/);
   await press('a');
   await page.waitForFunction(()=>window.backAllocations>0);
   await page.locator('#rotate-case').evaluate(e=>e.click());
   await page.waitForTimeout(1700);
   await page.screenshot({path:out+'/back.png'});
   assert(secondary.has('back7'));
   assert.deepEqual(errors,[]);
   console.log('PASS default shelf defers case backs until inspection');
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
