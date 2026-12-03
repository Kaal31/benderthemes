import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {launch} from './browser.mjs';
const built=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';import{Ps5Logo}from'./src/themes/Ps5Logo';const root=createRoot(document.getElementById('root'));let n=0;window.draw=srcs=>flushSync(()=>root.render(<Ps5Logo key={++n} srcs={srcs} onAllFailed={()=>window.failed=true}/>));`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic'});
const browser=await launch();
try{
 const p=await browser.newPage(),requests=[];
 await p.route('https://logo.test/**',route=>{
  const path=new URL(route.request().url()).pathname;requests.push(path);
  return path==='/missing'
   ?route.fulfill({status:404,body:''})
   :route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><rect width="100" height="40" fill="red"/></svg>'});
 });
 await p.setContent('<div id="root"></div>');await p.addScriptTag({content:built.outputFiles[0].text});
 const srcs=['https://logo.test/missing','https://logo.test/good','https://logo.test/alternate'];
 await p.evaluate(srcs=>window.draw(srcs),srcs);
 await p.waitForFunction(()=>document.querySelector('img')?.src.endsWith('/good')&&document.querySelector('img').naturalWidth>0);
 await p.evaluate(srcs=>window.draw(srcs),srcs);
 await p.waitForFunction(()=>document.querySelector('img')?.complete&&document.querySelector('img').naturalWidth>0);
 assert.equal(requests.filter(x=>x==='/missing').length,1,'Revisiting skips the previously broken primary URL');
 await p.evaluate(srcs=>window.draw(srcs),srcs);
 await p.evaluate(()=>document.querySelector('img').dispatchEvent(new Event('error')));
 await p.waitForFunction(()=>document.querySelector('img')?.src.endsWith('/alternate')&&document.querySelector('img').naturalWidth>0);
 await p.evaluate(()=>window.draw(['https://logo.test/replacement']));
 await p.waitForFunction(()=>document.querySelector('img')?.src.endsWith('/replacement')&&document.querySelector('img').naturalWidth>0);
 assert.equal(await p.evaluate(()=>window.failed===true),false);
 console.log('PASS PS5 logo revisits reuse the working candidate, recover from stale URLs and respect changed artwork');
}finally{await browser.close();}
