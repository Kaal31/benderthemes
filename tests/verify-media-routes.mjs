// Open the shared Settings page in each theme, then follow its visible Media entry.
import { strict as assert } from 'node:assert';
import { mkdirSync,readFileSync } from 'node:fs';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const dir='out/media-routes';
mkdirSync(dir,{recursive:true});
const {server,url}=await startPreviewServer();
const browser=await launch(['--autoplay-policy=no-user-gesture-required']);
const names=readFileSync('src/settings.ts','utf8').split('export const THEMES:')[1].split('];')[0];
const themes=Array.from(names.matchAll(/\{\s*id:\s*"([^"]+)"/g),m=>m[1]).filter(t=>t!=='native');
const variants=themes.flatMap(t=>t==='x360'?['metro','blades','nxe','kinect'].map(style=>'x360:'+style):[t]);
// Three seconds of silent 8-bit mono PCM at 8 kHz.
const audio=Buffer.alloc(44+24000,128);
audio.write('RIFF');audio.writeUInt32LE(audio.length-8,4);audio.write('WAVEfmt ',8);
audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22);
audio.writeUInt32LE(8000,24);audio.writeUInt32LE(8000,28);audio.writeUInt16LE(1,32);
audio.writeUInt16LE(8,34);audio.write('data',36);audio.writeUInt32LE(audio.length-44,40);
const failures=[];
try {
 for(const item of process.argv.length>2?process.argv.slice(2):variants){
  const [theme,style]=item.split(':');
  const p=await browser.newPage({viewport:{width:1280,height:800}});
  const target=new URL(process.env.HUB_PREVIEW||'preview.html',url);
  target.search=new URLSearchParams({theme,...(theme==='frame'?{active:'wiiflow-default'}:{}),xs:style||'metro',embed:1,still:1,skipStartup:1,consoleArt:1});
  const name=item.replace(':','-');
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(24000);
  try {
   // Provide playable demo audio even in a checkout without preview/test-music.
   await p.route('**/test-music/*.wav',route=>route.fulfill({contentType:'audio/wav',body:audio}));
   await p.goto(target.href,{waitUntil:'domcontentloaded',timeout:25000});
   await p.waitForFunction(()=>window.__openThemeSettings&&document.querySelector('[data-dht-root]'));
   if(theme==='frame'){
    await p.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'wiiflow-default',themeStartupIntros:{'wiiflow-default':false}}));
    await p.locator('[data-native-theme="wiiflow-default"] #covers .selected').first().waitFor({state:'attached'});
   }
   await p.waitForTimeout(320);
   await p.evaluate(()=>window.__openThemeSettings());
   const menu=p.locator('.dht-menu');
   await menu.locator('.dht-menu-item').filter({hasText:/^Media/}).first().click();
   await menu.locator('.dht-menu-item').filter({hasText:/^Music player/i}).first().click();
   if(theme==='reading'){
    await p.getByText('Evening Glow',{exact:false}).first().click();
    await p.locator('.rr-audio-player[data-playing=true]').waitFor();
    await p.getByRole('button',{name:'‹ Back',exact:true}).click();
    await p.screenshot({path:dir+'/reading-compact.jpg'});
    await p.getByLabel('Open larger music player').click();
    const repeat=p.locator('.rr-audio-controls button[aria-label^=Repeat]');
    await repeat.click();
    assert.equal(await repeat.getAttribute('aria-pressed'),'true');
   }else{
    await p.locator('.dht-music .music-list').first().waitFor();
    await p.locator('.dht-media-ctl button[aria-label="Repeat off"]').click();
    await p.locator('.dht-media-ctl button[aria-label="Repeat all"]').waitFor();
    await p.locator('.dht-music .music-list').nth(1).locator('button').first().click();
    await p.waitForFunction(()=>window.__musicPlayer.state().playing && window.__musicPlayer.state().time>0);
    const metrics=await p.evaluate(()=>{
     const box=s=>document.querySelector(s).getBoundingClientRect();
     return [box('.music-transport').bottom,box('.dht-media-hints').top,box('.dht-media-ctl').right,box('.music-transport').right,box('.dht-media-hints').bottom];
    });
    assert(metrics[0]<=metrics[1]+1&&metrics[2]<=metrics[3]&&metrics[4]<=800,JSON.stringify(metrics));
   }
   await p.screenshot({path:dir+'/'+name+'.jpg',quality:84});
   assert.deepEqual(errors,[]);
   console.log('PASS',item);
  }catch(e){
    failures.push(item);
    console.log('FAIL',item,String(e).slice(0,155),errors.join().slice(0,120));
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:75,timeout:4000}).catch(()=>{});
  }finally{await p.close()}
 }
 assert.deepEqual(failures,[]);
}finally{await browser.close();server.closeAllConnections();server.close()}
