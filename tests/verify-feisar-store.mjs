import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
mkdirSync('out/feisar-store-test',{recursive:true});
const bundle=await build({stdin:{contents:"import './preview/main.tsx';import {setPreviewStore} from './src/store';setPreviewStore(null);",resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',minify:true,alias:{'@decky/ui':'./preview/stubs/ui.tsx','@decky/api':'./preview/stubs/api.ts'},define:{'process.env.NODE_ENV':'\"production\"'}});
writeFileSync('out/feisar-store-test/ui.html','<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><div id="root"></div><script>window.__isThemePreview=true;window.__testAssets={};window.__testWalls={};</script><script>'+bundle.outputFiles[0].text.replace(/<\/script/g,'<\\/script')+'</script></body></html>');
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],requested=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.settingsStore={excludedStoreContentDescriptors:[3]};window.SteamClient={User:{GetIPCountry:async()=> 'US'}};window.App={m_CurrentUser:{strSteamID:'76561198000000001'}};});
 const games=[{id:101,name:'General game',final_price:999},{id:102,name:'Restricted game',final_price:999}],fresh={id:103,name:'Fresh game'};
 await p.route('https://store.steampowered.com/**',async route=>{
  const u=route.request().url();requested.push(u);let body;
  if(u.includes('featuredcategories'))body={specials:{items:games},top_sellers:{items:games},new_releases:{items:[games[1]]},coming_soon:{items:games}};
  else if(u.includes('/featured?'))body={large_capsules:games};
  else if(u.includes('storesearch'))body={items:[fresh,games[1]]};
  else throw Error('Unexpected store request '+u);
  await route.fulfill({json:body,headers:{'access-control-allow-origin':'*'}});
 });
 await p.route('https://api.steampowered.com/**',async route=>{
  const u=route.request().url();requested.push(u);let body;
  if(u.includes('GetWishlist'))body={response:{items:games.map(g=>({appid:g.id}))}};
  else{const input=JSON.parse(new URL(u).searchParams.get('input_json'));body={response:{store_items:input.ids.map(({appid})=>({appid,success:1,name:[...games,fresh].find(g=>g.id===appid)?.name,content_descriptorids:appid===102?[3]:appid===103?[2]:[]}))}};}
  await route.fulfill({json:body,headers:{'access-control-allow-origin':'*'}});
 });
 await p.route('https://**/*.jpg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="460" height="215" fill="#354c7a"/></svg>'}));
 await p.goto(url.replace('/preview/preview.html','/out/feisar-store-test/ui.html')+'?theme=feisar-home&embed=1&still=1');
 const canvas=p.locator('.fh-3d canvas');await canvas.waitFor();
 const press=async key=>{await p.keyboard.press(key);await p.waitForTimeout(180);};
 const waitCategory=async(name,count)=>{await p.waitForFunction(({name,count})=>{const e=document.querySelector('[data-fh-store-category]');return e?.dataset.fhStoreCategory===name&&e.dataset.fhStoreLoading==='false'&&Number(e.dataset.fhStoreCount)===count;},{name,count});};
 await press('ArrowLeft');await press('ArrowDown');await press('ArrowDown');await press('Enter');await waitCategory('landing',1);
 await press('Enter');await waitCategory('featured',1);
 await press('ArrowRight');await press('Enter');await p.getByRole('dialog',{name:'Game preview: General game'}).waitFor();
 assert.equal(await p.locator('.fh-preview-actions').getByRole('button',{name:'Install / Play'}).count(),0,'Unowned store games must not offer launch');
 await press('Escape');await press('Escape');await waitCategory('landing',1);
 await press('ArrowRight');if(await p.locator('[data-fh-store-category]').getAttribute('data-fh-store-focus')==='new')await press('ArrowUp');await press('Enter');await waitCategory('specials',1);
 await press('Escape');await press('ArrowDown');await press('Enter');await waitCategory('new',0);
 await press('Escape');await press('ArrowUp');await press('ArrowRight');await press('Enter');await waitCategory('wishlist',1);
 assert(requested.some(u=>u.includes('GetWishlist')&&u.includes('76561198000000001')));
 await press('Escape');await press('ArrowDown');await press('Enter');
 await p.getByRole('textbox',{name:'Search Steam Store'}).fill('fresh');await p.locator('.fh-store-search').getByRole('button',{name:'Search',exact:true}).click();await waitCategory('search',1);
 await press('ArrowRight');await press('Enter');await p.getByRole('dialog',{name:'Game preview: Fresh game'}).waitFor();
 await p.evaluate(()=>window.settingsStore.excludedStoreContentDescriptors=[2]);await waitCategory('search',1);
 await p.getByRole('dialog').waitFor({state:'detached'});
 // The restricted descriptor-3 result replaces descriptor-2 when preferences change.
 await p.evaluate(()=>delete window.settingsStore);await p.waitForFunction(()=>document.querySelector('[data-fh-store-category]').dataset.fhStoreError.includes('content preferences are unavailable'));
 assert.equal(await p.locator('[data-fh-store-category]').getAttribute('data-fh-store-count'),'0');
 await p.evaluate(()=>window.settingsStore={excludedStoreContentDescriptors:[3]});await waitCategory('search',1);
 await press('Escape');await waitCategory('landing',1);
 assert.deepEqual(errors,[]);console.log('PASS Feisar Store categories, account wishlist, in-theme search, cover previews, Back, live preference changes and fail-closed errors');
}finally{await browser.close();server.closeAllConnections();server.close();}
