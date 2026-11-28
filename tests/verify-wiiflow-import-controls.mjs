import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {basename,join,resolve} from 'node:path';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

// Exercise real converter output, including the CSS appended after stock rules.
mkdirSync('out',{recursive:true});
const fixture=mkdtempSync(resolve('out','wiiflow-import-controls-'));
execFileSync('python',['-c',`
from pathlib import Path
import sys,struct,zlib,zipfile
sys.path.insert(0,'py_modules')
from wiiflow_convert import convert
root=Path(sys.argv[1])
def png(rgb):
 def chunk(kind,data):return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
 return b'\\x89PNG\\r\\n\\x1a\\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',1,1,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(bytes([0,*rgb])))+chunk(b'IEND',b'')
for count in (0,1,2):
 source=root/f'source-{count}';source.mkdir(exist_ok=True)
 ini='[GENERAL]\\nhover_sound=move.wav\\n[MAIN/BG]\\n[MAIN/CONFIG_BTN]\\ntexture_normal=normal.png\\ntexture_selected=selected.png\\nx=540\\ny=400\\nwidth=55\\nheight=60\\n[MAIN/DVD_BTN]\\ntexture_normal=normal.png\\nx=30\\ny=400\\nwidth=55\\nheight=60\\n[MAIN/FAVORITES_OFF]\\ntexture_normal=normal.png\\nx=460\\ny=400\\nwidth=55\\nheight=60\\n'
 for i in range(count):ini+=f'[_COVERFLOW_{i+1}]\\ncolumns=5\\ncenter_angle=0,{i*20},0\\n'
 (source/'Test.ini').write_text(ini)
 (source/'move.wav').write_bytes(b'RIFFfixture')
 (source/'normal.png').write_bytes(png((80,120,160)))
 (source/'selected.png').write_bytes(png((150,210,250)))
 archive=root/f'{count}.zip';archive.unlink(missing_ok=True);convert(source,archive)
 with zipfile.ZipFile(archive) as z:z.extractall(root/f'theme-{count}')
`,fixture],{stdio:'pipe'});

const {server,url}=await startPreviewServer(0),browser=await launch();
try {
 for(const count of [0,1,2]){
  const assets=JSON.parse(readFileSync(join(fixture,`theme-${count}`,'import-report.json'),'utf8')).assets;
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/theme-bridge.js',route=>route.fulfill({contentType:'application/javascript',body:`(()=>{const callbacks={};window.ThemeHub={state:{games:[],settings:{animations:false},saved:{}},on:(name,fn)=>(callbacks[name]??=[]).push(fn),sound(){},save(data){this.state.saved={...this.state.saved,...data}},send(){},open(){},launch(){},connect(){},emit(name,value){if(name==='state')this.state=value;for(const fn of callbacks[name]??[])fn(value)}};})();`}));
  const response=await page.goto(new URL(`/out/${basename(fixture)}/theme-${count}/index.html`,url).href);
  assert(response?.ok(),'The converted theme must load');
  await page.evaluate(()=>window.ThemeHub.emit('state',{games:[{appid:1,name:'Installed game',installed:true},{appid:2,name:'Uninstalled game',installed:false}],settings:{animations:false},saved:{}}));
  const press=btn=>page.evaluate(btn=>window.ThemeHub.emit('input',{btn}),btn);
  await page.evaluate(()=>document.querySelector('header').style.fontFamily='monospace');
  const overlaps=await page.evaluate(()=>{const controls=[...document.querySelectorAll('header button')].filter(e=>getComputedStyle(e).display!=='none');return controls.flatMap((a,i)=>controls.slice(i+1).filter(b=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1;}).map(b=>[a.id,b.id]));});assert.deepEqual(overlaps,[],'Imported audio, layout and motion must have separate hit areas');
  const positions=()=>page.evaluate(()=>Object.fromEntries(['options','home'].map(id=>{const node=document.getElementById(id),r=node.getBoundingClientRect();return [id,{x:r.left,y:r.top,w:r.width,h:r.height}]})));
  const filled=await positions();
  await page.evaluate(()=>window.ThemeHub.emit('state',{...window.ThemeHub.state,saved:{extendInterface:false}}));
  const original=await positions();assert(filled.home.x<original.home.x,'Imported left controls follow the expanded left edge');assert(filled.options.x>original.options.x,'Imported right controls follow the expanded right edge');assert(Math.abs(filled.home.w-original.home.w)<.01,'Edge anchoring must not stretch icons');
  await page.evaluate(()=>window.ThemeHub.emit('state',{...window.ThemeHub.state,saved:{}}));

  const opacity=async value=>{
   try {
    await page.waitForFunction(value=>['header','footer'].every(selector=>getComputedStyle(document.querySelector(selector)).opacity===value),value,{timeout:5000});
   } catch(error) {
    const state=await page.evaluate(()=>({
     body:document.body.className,focus:document.activeElement?.id,
     header:getComputedStyle(document.querySelector('header')).opacity,
     footer:getComputedStyle(document.querySelector('footer')).opacity,
    }));
    throw new Error(`Expected controls opacity ${value} for ${count} layouts, got ${JSON.stringify(state)}. Browser errors: ${errors.join('; ')}`,{cause:error});
   }
  };
  // Chromium can start with the pointer over a reveal strip. Establish the
  // initial cover-browsing position explicitly before testing visibility.
  await page.mouse.move(640,400);
  await opacity('0');
  assert.equal(await page.locator('#layout').isVisible(),false,'Imported themes have no redundant bottom layout control');
  assert.equal(await page.locator('#import-layout').count(),count>1?1:0,'Only multiple imported layouts need a selector');
  await press('down');await opacity('1');
  assert.equal(await page.locator('#options').getAttribute('data-wiiflow-focused'),'true');
  const selectedImage=await page.locator('#options').evaluate(e=>getComputedStyle(e).backgroundImage);
  assert(selectedImage.includes(assets['MAIN/CONFIG_BTN/texture_selected'].target),'Imported selected artwork is preserved');
  await press('right');assert.equal(await page.locator('#home').getAttribute('data-wiiflow-focused'),'true');
  const fallback=await page.locator('#home').evaluate(e=>({image:getComputedStyle(e).backgroundImage,outline:getComputedStyle(e).outlineStyle,filter:getComputedStyle(e).filter}));
  assert(fallback.image.includes(assets['MAIN/DVD_BTN/texture_normal'].target));assert.equal(fallback.outline,'none');assert.match(fallback.filter,/drop-shadow/);
  await press('right');assert.equal(await page.locator('#options').getAttribute('data-wiiflow-focused'),'true','Bottom navigation wraps within its row and skips the hidden star');
  await press('up');await opacity('0');
  await press('up');await opacity('1');
  assert.equal(await page.locator('#filter').getAttribute('data-wiiflow-focused'),'true','Up from covers selects the top row');
  await press('up');assert.equal(await page.locator('#filter').getAttribute('data-wiiflow-focused'),'true','Up on the top row keeps selection');
  assert.equal(await page.locator('#animation-speed').isVisible(),true);
  assert.equal(await page.locator('#count').innerText(),'Total Games: 2');
  // Controller navigation reaches both independent controls.
  await press('right'); // logos
  if(count>1){
   await press('right');assert.equal(await page.locator('#import-layout').getAttribute('data-wiiflow-focused'),'true');
   await press('a');assert.equal(await page.locator('#animation-speed').innerText(),'Smooth');
  }
  const layoutName=await page.locator('#import-layout').count()?await page.locator('#import-layout').innerText():null;
  await press('right');assert.equal(await page.locator('#animation-speed').getAttribute('data-wiiflow-focused'),'true');
  await press('a');assert.equal(await page.locator('#animation-speed').innerText(),'Fast');
  if(layoutName)assert.equal(await page.locator('#import-layout').innerText(),layoutName,'Speed must not cycle layouts');
  await press('down');await press('right');await opacity('0');
  await page.mouse.move(300,10);await opacity('1');
  await page.mouse.move(300,400);await opacity('0');
  await page.mouse.move(300,790);await opacity('1');
  await press('right');await opacity('0');
  await press('up');await press('a');assert.equal(await page.locator('#count').innerText(),'Total Games: 1');
  assert.equal(await page.locator('#filter').getAttribute('data-wiiflow-focused'),'true','Activating a top control retains its row');
  await press('right');assert.equal(await page.locator('#logo-style').getAttribute('data-wiiflow-focused'),'true');
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS imported WiiFlow synchronized visibility, pointer/controller reveal, independent speed/layout controls, layout-count gating, imported artwork and fallback focus');
}finally{await browser.close();server.closeAllConnections();server.close();rmSync(fixture,{recursive:true,force:true});}
