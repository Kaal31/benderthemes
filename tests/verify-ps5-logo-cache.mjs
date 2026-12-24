import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
import {mkdirSync} from 'node:fs';
mkdirSync('out/ps5-logo-review',{recursive:true});
const built=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';import{Ps5Logo,preloadPs5Logo}from'./src/themes/Ps5Logo';const root=createRoot(document.getElementById('root'));let n=0;window.warm=preloadPs5Logo;window.draw=srcs=>flushSync(()=>root.render(<Ps5Logo key={++n} srcs={srcs} onAllFailed={()=>window.failed=true}/>));`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic'});
const browser=await launch();
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:'out/ps5-logo-review/recordings',size:{width:1280,height:800}}});
 const p=await context.newPage(),requests=[];
 await p.route('https://logo.test/**',route=>{
  const path=new URL(route.request().url()).pathname;requests.push(path);
  return path==='/missing'
   ?route.fulfill({status:404,body:''})
   :route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="520" height="180"><text x="5" y="130" fill="white" font-family="sans-serif" font-weight="bold" font-size="64">GAME LOGO</text></svg>'});
 });
 await p.setContent('<style>body{margin:0;background:radial-gradient(ellipse at 70% 30%,#263040,#07090d 70%);color:white;font:24px sans-serif;height:100vh}#root{position:absolute;left:80px;top:310px;width:520px;height:180px}</style><div style="padding:40px 80px">Games　　Media</div><div id="root"></div>');await p.addScriptTag({content:built.outputFiles[0].text});
 const ready=()=>p.waitForFunction(()=>{const image=document.querySelector('img');return image?.naturalWidth>0&&getComputedStyle(image).visibility==='visible';});
 const srcs=['https://logo.test/missing','https://logo.test/good','https://logo.test/alternate'];
 await p.evaluate(srcs=>window.draw(srcs),srcs);
 await p.waitForFunction(()=>document.querySelector('img')?.src.endsWith('/good')&&document.querySelector('img').naturalWidth>0);
 await ready();
 await p.evaluate(srcs=>window.draw(srcs),srcs);
 await ready();
 assert.equal(requests.filter(x=>x==='/missing').length,1,'Revisiting skips the previously broken primary URL');
 await p.evaluate(srcs=>window.draw(srcs),srcs);
 await p.evaluate(()=>document.querySelector('img').dispatchEvent(new Event('error')));
 await p.waitForFunction(()=>document.querySelector('img')?.src.endsWith('/alternate')&&document.querySelector('img').naturalWidth>0);
 await ready();
 await p.evaluate(()=>window.draw(['https://logo.test/replacement']));
 await p.waitForFunction(()=>document.querySelector('img')?.src.endsWith('/replacement')&&document.querySelector('img').naturalWidth>0);
 await ready();
 // Hold decoding after the network request completes: no fragments should paint.
 await p.evaluate(()=>{
  const decode=HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode=function(){
   if(this.src.endsWith('/partial'))return new Promise(resolve=>{window.decodeWaiting=true;window.releaseLogo=()=>decode.call(this).then(resolve);});
   return decode.call(this);
  };
  window.draw(['https://logo.test/partial']);
 });
 await p.waitForFunction(()=>window.decodeWaiting);
 assert.equal(await p.locator('img').evaluate(image=>getComputedStyle(image).visibility),'hidden','Network completion must not expose a partially decoded logo');
 await p.screenshot({path:'out/ps5-logo-review/decoding-hidden.png'});
 await p.evaluate(()=>window.releaseLogo());await ready();
 await p.screenshot({path:'out/ps5-logo-review/decoded-visible.png'});
 // A late decode from the previous selection must not replace the current logo.
 await p.evaluate(()=>{window.decodeWaiting=false;window.draw(['https://logo.test/partial']);});
 await p.waitForFunction(()=>window.decodeWaiting);
 await p.evaluate(()=>window.draw(['https://logo.test/replacement']));await ready();
 await p.evaluate(()=>window.releaseLogo());
 assert.match(await p.locator('img').getAttribute('src'),/replacement$/);
 await p.evaluate(()=>window.warm(['https://logo.test/missing','https://logo.test/warmed']));
 const misses=requests.filter(x=>x==='/missing').length;
 await p.evaluate(()=>window.draw(['https://logo.test/missing','https://logo.test/warmed']));await ready();
 assert.equal(requests.filter(x=>x==='/missing').length,misses,'Adjacent preloading remembers the working candidate before selection');
 assert.equal(await p.evaluate(()=>window.failed===true),false);
 await context.close();
 console.log('PASS PS5 logos: decode before display, stale decode isolation, adjacent preloading, cached fallback and changed artwork');
}finally{await browser.close();}
