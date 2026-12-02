import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
mkdirSync('out/feisar-details-test',{recursive:true});
const entry=`import React from 'react';import{createRoot}from'react-dom/client';import{GameDetails,DETAILS_CSS}from'./src/themes/feisar/ui/GameDetails';import{setPreviewStore}from'./src/store';
setPreviewStore({lists:{},search:()=>[],details:id=>{if(window.failDetails)throw Error('Fixture offline');if(window.hiddenDetails)return null;return {id,name:'Test game',short:'A game description',description:Array(30).fill('Long Steam description.').join('\\n'),header:'',screenshots:[],genres:['Adventure'],developers:['Developer'],publishers:['Publisher'],platforms:['linux'],release:'2026',free:false,priceText:'$19.99',originalText:'$29.99',discount:33,hasTrailer:true};}});
const game={appid:101,gameid:'101',name:'Test game',lastPlayed:0,playtime:90,installed:true,shortcut:new URLSearchParams(location.search).has('shortcut'),kind:'game',overview:{},art:{portrait:[],hero:[],landscape:[],logo:[]},portrait:[],hero:[],wide:[],logo:[]};
let handle;window.pressDetails=b=>handle?.fire(b);createRoot(document.getElementById('root')).render(<><style>{DETAILS_CSS}</style><div style={{position:'relative',width:1672,height:941,background:'#bac3d8'}}><GameDetails ref={r=>handle=r} game={game} store={!new URLSearchParams(location.search).has('library')} onBack={()=>window.backCalled=true} onStore={()=>window.storeCalled=true} onTrailer={()=>window.trailerCalled=true}/></div></>);`;
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',alias:{'@decky/ui':'./preview/stubs/ui.tsx','@decky/api':'./preview/stubs/api.ts'},define:{'process.env.NODE_ENV':'"production"'}});
writeFileSync('out/feisar-details-test/details.html','<!doctype html><html><body><div id="root"></div><script>'+bundle.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script></body></html>');
const {server,url}=await startPreviewServer(),browser=await launch();try{
 const p=await browser.newPage({viewport:{width:1672,height:941}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const target=url.replace('/preview/preview.html','/out/feisar-details-test/details.html');
 await p.goto(target);await p.getByText('About this game',{exact:true}).waitFor();assert.match(await p.locator('.fh-details-price').innerText(),/19.99/);
 await p.evaluate(()=>window.pressDetails('down'));await p.waitForTimeout(400);assert(await p.locator('.fh-details-body').evaluate(el=>el.scrollTop)>0);
 await p.evaluate(()=>window.pressDetails('right'));await p.waitForTimeout(50);await p.evaluate(()=>window.pressDetails('a'));assert(await p.evaluate(()=>window.storeCalled));
 await p.evaluate(()=>window.pressDetails('down'));await p.waitForTimeout(50);await p.evaluate(()=>window.pressDetails('a'));assert(await p.evaluate(()=>window.trailerCalled));
 await p.evaluate(()=>window.pressDetails('b'));assert(await p.evaluate(()=>window.backCalled));
 const fail=await browser.newPage();await fail.addInitScript(()=>window.failDetails=true);await fail.goto(target);await fail.getByRole('alert').filter({hasText:'Fixture offline'}).waitFor();
 await fail.evaluate(()=>window.failDetails=false);await fail.getByRole('button',{name:'Retry',exact:true}).click();await fail.getByText('About this game',{exact:true}).waitFor();
 const hidden=await browser.newPage();await hidden.addInitScript(()=>window.hiddenDetails=true);await hidden.goto(target);await hidden.getByRole('alert').filter({hasText:'excluded by your Steam content preferences'}).waitFor();assert.equal(await hidden.getByText('A game description',{exact:true}).count(),0);
 const shortcut=await browser.newPage();await shortcut.goto(target+'?shortcut=1');await shortcut.getByText(/not available for this non-Steam shortcut/).waitFor();assert.equal(await shortcut.getByRole('button',{name:'View in Steam Store',exact:true}).count(),0);assert.match(await shortcut.locator('.fh-details-body').innerText(),/1h 30m/);
 const library=await browser.newPage();await library.goto(target+'?library=1');await library.getByText('Developer',{exact:true}).first().waitFor();assert.equal(await library.getByText('About this game',{exact:true}).count(),0);assert.equal(await library.locator('.fh-details-price').count(),0);assert.equal(await library.getByRole('button',{name:'Watch trailer',exact:true}).count(),0);
 assert.deepEqual(errors,[]);console.log('PASS Feisar details: metadata, price, controller scrolling/actions, Back, offline retry, excluded content and non-Steam fallback');
}finally{await browser.close();server.closeAllConnections();server.close();}
