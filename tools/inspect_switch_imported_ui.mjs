import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {launch} from '../tests/browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const arg=name=>process.argv.find(x=>x.startsWith('--'+name+'='))?.slice(name.length+3);
const gallery=arg('gallery')??'preview/themezer-author-retry',out=arg('out')??'out/switch-imported-ui-review';mkdirSync(out,{recursive:true});
const manifest=JSON.parse(readFileSync(arg('manifest')??'work/switch-author-retry/manifest.json','utf8')),ids=arg('ids')?.split(','),cases=manifest.filter(x=>!ids||ids.includes(x.id));
const {server,url}=await startPreviewServer(0),browser=await launch(['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']),results=[];
let next=0;
try{
 async function run(item){
  const context=await browser.newContext({viewport:{width:1280,height:800},...(arg('record')==='true'?{recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}}:{})}),page=await context.newPage(),errors=[],capture=await context.newCDPSession(page);
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(60000);
  const result={id:item.id,title:item.title,frames:[],actions:[],errors,visualReview:'pending'};
  const input=async button=>page.evaluate(button=>window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:button})),button);
  const snap=async label=>{console.log('FRAME',item.id,label);const file=item.id+'-'+label+'.png',image=await capture.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});writeFileSync(out+'/'+file,Buffer.from(image.data,'base64'));const selected=page.locator('.dht-switch-tile[data-selected="true"]').first();result.frames.push({label,file,capturedAt:Date.now(),selected:await selected.count()?await selected.getAttribute('data-name'):null});};
  const close=async()=>{for(let i=0;i<3;i++){if(!await page.locator('.dht-menu-backdrop[aria-hidden="false"]').count())break;await input(2);await page.waitForTimeout(180);}};
  try{
   await page.goto(new URL(`/${gallery}/home.html?theme=switch&case=${item.id}&embed=1&h=720&demoGames=42`,url).href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(id=>document.documentElement.dataset.fixtureReady===id,item.id);await page.locator('.dht-switch-root').waitFor();await page.waitForTimeout(1100);await snap('home');
   await input(12);await page.waitForTimeout(40);await snap('focus-moving');await page.waitForTimeout(550);await snap('focus-settled');await input(11);await page.waitForTimeout(400);
   const candidates=await page.locator('.dht-switch-tile[data-selected="false"]').evaluateAll(nodes=>nodes.map((e,index)=>{const r=e.getBoundingClientRect();return {index,x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};}).filter(p=>p.x>20&&p.x<1260&&p.y>30&&p.y<730&&p.w>20&&p.h>20));
   if(candidates.length){const p=candidates[0];await page.mouse.move(p.x,p.y);await page.mouse.down();await page.waitForTimeout(70);await snap('pointer-held');await page.mouse.up();await page.waitForTimeout(350);await snap('pointer-selected');result.actions.push('pointer press/release on visible cover');}
   await input(4);await page.waitForTimeout(450);await snap('options');
   const menu=page.locator('.dht-menu-backdrop[aria-hidden="false"]');
   if(await menu.count()){
    result.actions.push('opened game options');await input(10);await page.waitForTimeout(150);await snap('options-focus');await input(1);await page.waitForTimeout(450);await snap('information');await close();
   }else result.actions.push('FAIL: options did not open');
   const settings=page.locator('.dht-switch-root button[aria-label="Settings"]').first();
   if(await settings.count()){
    const b=await settings.boundingBox();if(b&&b.x+b.width/2>0&&b.x+b.width/2<1280&&b.y+b.height/2>0&&b.y+b.height/2<800){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(500);await snap('settings');if(!await menu.count())throw new Error('Visible Settings button did not open its menu after a real pointer click');await input(10);await page.waitForTimeout(150);await snap('settings-focus');await close();result.actions.push('clicked Settings, moved focus, closed');}else result.actions.push('Settings hit region outside viewport; not clicked');
   }
   if(arg('scope')==='surface'){result.pass=!errors.length&&!result.actions.some(x=>x.startsWith('FAIL:'));return;}
   await input(2);await page.waitForTimeout(180);
   await page.evaluate(async()=>{for(let i=0;i<46;i++){window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:12}));await new Promise(resolve=>setTimeout(resolve,20));}});await page.waitForTimeout(550);await snap('row-end');
   const selected=page.locator('.dht-switch-tile[data-selected="true"]').first(),name=await selected.getAttribute('data-name');
   if(name==='All Software'){
    await input(1);await page.waitForTimeout(100);await snap('library-opening');await page.waitForTimeout(550);await snap('library');await input(10);await input(12);await page.waitForTimeout(350);await snap('library-focus');await input(2);await page.waitForTimeout(450);await snap('library-return');result.actions.push('opened library, moved grid focus, returned Home');
   }else result.actions.push('No reachable All Software selection; last selection '+name);
   result.pass=!errors.length&&!result.actions.some(x=>x.startsWith('FAIL:'));
  }catch(e){result.pass=false;result.error=String(e);await snap('failure').catch(()=>{});}
  finally{await page.close();await context.close();results.push(result);writeFileSync(out+'/checks.json',JSON.stringify(results,null,2));console.log(result.pass?'CHECKED':'FAIL',item.id,result.error??result.actions.join('; '));}
 }
 await Promise.all(Array.from({length:Math.max(1,Math.min(3,Number(arg('workers')??2)))},async()=>{while(next<cases.length)await run(cases[next++]);}));
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 writeFileSync(out+'/index.html','<!doctype html><meta charset="utf-8"><title>Imported Switch UI interaction review</title><style>body{background:#10141c;color:#eef;font:16px system-ui;padding:24px}a{color:#9cf}.frames{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}img{width:100%}section{border-top:1px solid #567;margin-top:30px}figure{margin:0}figcaption{padding:6px}</style><h1>Imported UI interaction captures</h1><p>Actual pointer/controller interactions, menus, library and intermediate animation frames. Automated action completion is separate from visual inspection. These preview actions do not verify Steam host behavior on a Deck.</p>'+results.map(r=>'<section id="'+r.id+'"><h2>'+esc(r.title)+' · '+r.id+'</h2><p>'+esc(r.actions.join('; '))+'</p><p>'+esc(r.error??'')+'</p><div class="frames">'+r.frames.map(f=>'<figure><img loading="lazy" src="'+f.file+'"><figcaption>'+esc(f.label)+' · '+esc(f.selected??'')+'</figcaption></figure>').join('')+'</div></section>').join(''));
}finally{await browser.close();server.closeAllConnections();server.close();}
if(results.some(r=>!r.pass))process.exitCode=1;
