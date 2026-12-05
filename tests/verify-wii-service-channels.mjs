import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const skin=JSON.parse(execFileSync(process.env.PYTHON||'python',['-c',
  'import sys,json;sys.path.insert(0,"py_modules");import wii_standard;print(json.dumps(wii_standard.standard_skin()))'],{encoding:'utf8'}));
const out='out/wii-service-channels';mkdirSync(out,{recursive:true});
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(skin=>{window.__testWii=skin;window.__previewSettings={originalConsoleArtwork:false,bootIntro:false,themeStartupIntros:{wii:false}};},skin);
 await page.goto(new URL('/preview/preview.html?theme=wii&embed=1&wiiskin=authored-fixture&still=1',url).href);
 await page.locator('.wii-imported-menu canvas').waitFor();
 for(const name of ['Friends','Shop','Internet Browser']){
  const tile=page.getByRole('button',{name,exact:true});
  await page.waitForFunction(name=>{
   const el=[...document.querySelectorAll('[data-wii-service]')].find(e=>e.getAttribute('aria-label')===name);
   return el&&getComputedStyle(el).opacity==='1'&&el.getBoundingClientRect().width>30;
  },name);
  assert.equal(await tile.locator('.wii-channel-art svg').count(),1,`${name} must have visible channel artwork`);
  const bounds=await tile.boundingBox(),art=await tile.locator('.wii-channel-art').boundingBox();
  assert(art.width>bounds.width*.7&&art.height>bounds.height*.7);
  assert(art.x>=bounds.x&&art.y>=bounds.y&&art.x+art.width<=bounds.x+bounds.width+1&&art.y+art.height<=bounds.y+bounds.height+1);
  await tile.hover();
 }
 await page.waitForTimeout(1000);
 await page.screenshot({path:out+'/authored-menu.png'});
 await page.setViewportSize({width:960,height:600});
 await page.screenshot({path:out+'/authored-compact.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS Wii layout services retain channel artwork and usable hit areas without original console resources');
}finally{await browser.close();server.closeAllConnections();server.close();}
