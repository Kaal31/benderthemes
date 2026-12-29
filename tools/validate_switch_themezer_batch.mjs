import {readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync} from 'node:fs';

import {chromium} from 'playwright';

import {startPreviewServer} from '../preview/server.mjs';

const arg=name=>process.argv.find(s=>s.startsWith(`--${name}=`))?.slice(name.length+3);

const batch=arg('batch')??'themezer-unorthodox-2026-12-17',out=arg('out')??'preview/themezer-fresh-layouts';mkdirSync(out+'/skins',{recursive:true});

const revision=Date.now().toString(36);
const dedupeFile=arg('dedupe-from');
const geometryInventory=dedupeFile?JSON.parse(readFileSync(dedupeFile,'utf8')).records.map(r=>({id:r.id,geometry:r.geometry})):[];
const geometryOf=covers=>{const c=covers.filter(p=>p.loaded&&p.visible&&p.width>2&&p.height>2);if(!c.length)return null;const b=c[0],round=v=>Math.round(v*100)/100;return {pose:c.map(p=>[round((p.x-b.x)/b.width),round((p.y-b.y)/b.height),round(p.width/b.width),round(p.height/b.height),p.opacity>.05]),aspect:round(b.width/b.height)};};
const sameGeometry=(a,b)=>a&&b&&Math.abs(a.aspect-b.aspect)<.015&&a.pose.length===b.pose.length&&a.pose.every((p,i)=>p.every((v,j)=>typeof v==='boolean'?v===b.pose[i][j]:Math.abs(v-b.pose[i][j])<.015));

const only=new Set((arg('ids')??'').split(',').filter(Boolean));
if(arg('ids')!==undefined&&!only.size)throw new Error('Empty --ids list; refusing to rerun the entire batch');
const completedIds=arg('resume')==='true'&&existsSync(out+'/checks.json')?new Set(JSON.parse(readFileSync(out+'/checks.json','utf8')).filter(r=>r.pass||r.skippedDuplicate).map(r=>r.id)):new Set();

const all=JSON.parse(readFileSync(arg('manifest')??'work/themezer-validation/manifest.json','utf8')).filter(x=>x.batch===batch);

const cases=arg('gallery-only')==='true'?[]:all.filter(x=>(!only.size||only.has(x.id))&&!completedIds.has(x.id)),template=readFileSync(arg('template')??'preview/switch-fresh-base.html','utf8');

// One shared runtime and small per-theme data files, rather than fifty bundles.

const init=`<script>window.addEventListener('DOMContentLoaded',async()=>{const id=new URLSearchParams(location.search).get('case');if(!/^[0-9A-F]+$/.test(id??''))return;try{const skin=await(await fetch('skins/'+id+'.json',{cache:'no-store'})).json();if(new URLSearchParams(location.search).get('pose')==='layout'){for(const screen of Object.values(skin.screens)){if(screen.conversion)screen.conversion.animations=screen.conversion.animations.filter(a=>!['background','backgroundContainer','backgroundSystem'].includes(a.pane));}}window.__testSwitch=skin;window.__updateTheme({theme:'switch',switchTheme:skin.file,animations:true,${arg('skip-startup')==='true'?'themeStartupIntros:{switch:false},':''}styles:{switch:{systemGraphics:'builtin',firmwareLayout:'auto',firmwareColors:new URLSearchParams(location.search).get('colors')??'dark'}}});document.documentElement.dataset.fixtureReady=id;}catch(e){document.documentElement.dataset.fixtureError=String(e);}});</script>`;

writeFileSync(out+'/home.html',template.replace('<head>','<head><base href="/preview/">').replace('</body>',init+'</body>'));

// Resolve data beside this page despite its /preview/ base for media URLs.

let home=readFileSync(out+'/home.html','utf8');home=home.replace("fetch('skins/'+id+'.json',{cache:'no-store'})",`fetch('${'/'+out+'/skins/'}'+id+'.json',{cache:'no-store'})`);writeFileSync(out+'/home.html',home);

if(arg('prepare-only')==='true')process.exit(0);

const review=existsSync(out+'/review.json')?JSON.parse(readFileSync(out+'/review.json','utf8')):{};

const old=existsSync(out+'/checks.json')?JSON.parse(readFileSync(out+'/checks.json','utf8')):[];const results=new Map(old.map(x=>[x.id,x]));
if(dedupeFile)for(const r of old)if(r.pass&&!r.duplicateOf&&r.coverflowGeometry)geometryInventory.push({id:r.id,geometry:r.coverflowGeometry});

const {server,url}=await startPreviewServer(0),browser=await chromium.launch();
let admissionGate=Promise.resolve();
const acquireAdmission=()=>{let release;const previous=admissionGate;admissionGate=new Promise(resolve=>{release=resolve;});return previous.then(()=>release);};

try{

 const runCase=async item=>{
  let releaseAdmission=()=>{};

  const result={id:item.id,title:item.title,category:item.category,page:item.page,reference:item.reference,warningCount:item.warningCount,warnings:item.warnings,visual:review[item.id]??old.find(r=>r.id===item.id)?.visual??'pending'};

  if(item.fetchError){result.error=item.fetchError;results.set(item.id,result);return;}

  const skin=JSON.parse(readFileSync(`work/themezer-validation/${item.id}.json`,'utf8'));
  result.inputRepairs=skin.screens?.home?.conversion?.inputRepairs??[];

  for(const screen of Object.values(skin.screens))if(screen.conversion){screen.conversion.nativePictures={};screen.conversion.nativeTextures={};screen.conversion.nativeFonts={};}

  writeFileSync(`${out}/skins/${item.id}.json`,JSON.stringify(skin));

  const page=await browser.newPage({viewport:{width:1304,height:960}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000);

  try{

   await page.goto(new URL('/'+out+`/home.html?theme=switch&case=${item.id}&h=720&demoGames=42&colors=${item.referenceColors??'dark'}`,url).href,{waitUntil:'domcontentloaded'});

   await page.waitForFunction(id=>document.documentElement.dataset.fixtureReady===id,item.id);const root=page.locator('.dht-switch-root[data-system-graphics="builtin"]');await root.waitFor();await page.waitForTimeout(2100);

   if(item.referenceSelection)for(let i=0;i<item.referenceSelection;i++)await page.keyboard.press('ArrowRight');

   await root.evaluate(e=>e.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=9000;}));await page.waitForTimeout(80);

   await page.locator('.dht-switch-tile [data-nx-pane="game"] img').evaluateAll(es=>Promise.all(es.map(e=>e.decode().catch(()=>{}))));

   await page.waitForFunction(()=>[...document.querySelectorAll('[data-nx-uv-texture] canvas')].every(e=>e.dataset.nxPictureStatus==='ready'));
   result.covers=await page.locator('.dht-switch-tile [data-switch-game-art]').evaluateAll(hosts=>hosts.map(host=>{const e=host.querySelector('[data-nx-uv-texture] canvas[data-nx-picture-status="ready"]')??host.querySelector('img')??host;let opacity=1;for(let n=e;n;n=n.parentElement)opacity*=Number(getComputedStyle(n).opacity);const r=e.getBoundingClientRect();const loaded=e instanceof HTMLCanvasElement?e.dataset.nxPictureStatus==='ready':e instanceof HTMLImageElement?e.complete&&e.naturalWidth>0:!!host.querySelector('[data-game-art-fallback]');return {x:r.x,y:r.y,width:r.width,height:r.height,opacity,visible:getComputedStyle(e).visibility!=='hidden',loaded};}));

   result.paintedCovers=result.covers.filter(c=>c.loaded&&c.opacity>.05&&c.visible&&c.width>2&&c.height>2).length;
   result.coverflowGeometry=geometryOf(result.covers);
   if(dedupeFile)releaseAdmission=await acquireAdmission();
   const duplicate=dedupeFile&&result.paintedCovers>0&&!errors.length&&geometryInventory.find(r=>r.id!==item.id&&sameGeometry(r.geometry,result.coverflowGeometry));
   if(duplicate){result.duplicateOf=duplicate.id;result.visual='Excluded: rendered cover arrangement matches '+duplicate.id;if(!item.warningCount){result.skippedDuplicate=true;console.log('SKIP duplicate',item.id,'matches',duplicate.id);return;}}

   await root.screenshot({path:`${out}/${item.id}.png`});

   const selected=page.locator('.dht-switch-tile[data-selected="true"]');const before=await selected.getAttribute('data-name');await page.keyboard.press('ArrowRight');await page.waitForTimeout(120);result.navigation=before!==await selected.getAttribute('data-name');result.errors=errors;

   await page.evaluate(async()=>{for(let i=0;i<20;i++){window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:12}));await new Promise(requestAnimationFrame);}});await page.waitForTimeout(400);

   result.selectedOnscreen=await selected.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.closest('.dht-switch-root').getBoundingClientRect();return [a.x,a.y,a.width,a.height].every(Number.isFinite)&&a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom;});

   result.nativeChecks=await root.evaluate(e=>{const stack=e.querySelector('.dht-switch-game-stack'),panel=e.querySelector('.dht-switch-child-lock');return {gameTransform:stack?getComputedStyle(stack).transform:null,panelInTitleLayer:!!panel?.closest('.dht-switch-balloon-root')};});

   await page.evaluate(()=>window.__updateTheme({animations:false}));await page.waitForTimeout(100);

   result.animationsDisabled=await root.getAttribute('data-motion')==='false';

   result.pass=result.navigation&&result.paintedCovers>0&&result.selectedOnscreen&&result.animationsDisabled&&!errors.length&&!result.nativeChecks.panelInTitleLayer;
   if(result.pass&&!result.duplicateOf&&result.coverflowGeometry)geometryInventory.push({id:item.id,geometry:result.coverflowGeometry});



   console.log(result.pass?'PASS':'FAIL',item.id,item.title,'warnings',item.warningCount,'painted covers',result.paintedCovers);

  }catch(error){result.error=String(error);result.errors=errors;result.pass=false;console.log('FAIL',item.id,String(error).slice(0,240));}

  finally{try{await page.close();results.set(item.id,result);writeFileSync(out+'/checks.json',JSON.stringify([...results.values()],null,2));if(result.skippedDuplicate&&arg('prune-duplicates')==='true')unlinkSync(`${out}/skins/${item.id}.json`);}finally{releaseAdmission();}}

 };
 let nextCase=0;
 const worker=async()=>{while(nextCase<cases.length)await runCase(cases[nextCase++]);};
 await Promise.all(Array.from({length:Math.min(cases.length,Math.max(1,Math.min(3,Number(arg('workers')??1)||1)))},worker));

 for(const r of results.values())if(review[r.id])r.visual=review[r.id];

 writeFileSync(out+'/checks.json',JSON.stringify([...results.values()],null,2));

 const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

 const distinct=all.filter(x=>!results.get(x.id)?.duplicateOf);
 writeFileSync(out+'/duplicates.json',JSON.stringify([...results.values()].filter(x=>x.duplicateOf).map(x=>({id:x.id,title:x.title,duplicateOf:x.duplicateOf,fullBehaviorChecked:!!x.pass})),null,2));
 const rows=distinct.map(x=>{const r=results.get(x.id);return `<tr id="theme-${x.id}"><th><a href="${escape(x.page)}">${escape(x.title)}</a><p>${x.id} · ${escape(x.category)}</p><p>Behavior: ${r?.pass?'passed':escape(r?.error??'not run')} · Unsupported: ${x.warningCount??'unknown'}</p><p>Visual review: ${escape(review[x.id]??r?.visual??'pending')}</p><a href="home.html?theme=switch&case=${x.id}&h=720&colors=${x.referenceColors??'dark'}&revision=${revision}">Interactive conversion</a>  -  <a href="home.html?theme=switch&case=${x.id}&h=720&colors=${x.referenceColors??'dark'}&pose=layout&revision=${revision}">Static wallpaper diagnostic</a>${x.warnings?.length?`<details><summary>Conversion diagnostics</summary><pre>${escape(x.warnings.join('\n'))}</pre></details>`:''}</th><td><img loading="lazy" src="${x.id}-reference.png" alt="Author screenshot"></td><td><img loading="lazy" src="${x.id}.png?revision=${revision}" alt="Actual imported render"></td></tr>`;}).join('');

 writeFileSync(out+'/index.html',`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>New Switch layout validation</title><style>body{margin:22px;background:#11151d;color:#eaf0ff;font:15px system-ui}a{color:#9dd3ff}p{line-height:1.5}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #3b4657;padding:10px;vertical-align:top;text-align:left}th{width:23%}img{width:100%;display:block}pre{white-space:pre-wrap;font-size:11px}@media(max-width:800px){tr{display:grid;grid-template-columns:1fr 1fr}th{grid-column:1/-1;width:auto}}</style><h1>${distinct.length} distinct candidates — unusual layouts</h1><p>Previously tested IDs were excluded. Rendered arrangements matching the inventory are logged in duplicates.json and excluded from this table. Left: the author's Themezer screenshot. Right: the actual conversion using local substitute graphics and demo game art. Property coverage, runtime behavior and visual review are separate checks; zero warnings does not imply pixel parity. Account count, game artwork, fonts and animation phase may differ. The static wallpaper diagnostic omits background motion only for comparison; the live conversion preserves the authored animation.</p><p><a href="checks.json">Machine-readable results</a>  -  <a href="review.json">Visual review notes</a></p><p>Behavior checks cover artwork loading, 21 rightward navigation inputs, selected-cover viewport intersection, animation disabling and independent backing-panel stacking. These checks do not validate every imported animation channel or every button action.</p><table><thead><tr><th>Theme and findings</th><th>Themezer reference</th><th>Imported result</th></tr></thead><tbody>${rows}</tbody></table></html>`);

 if(cases.some(x=>!results.get(x.id)?.pass&&!results.get(x.id)?.skippedDuplicate))process.exitCode=1;

}finally{await browser.close();server.closeAllConnections();server.close();}
