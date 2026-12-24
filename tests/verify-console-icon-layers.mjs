import { strict as assert } from 'node:assert';
import { mkdirSync } from 'node:fs';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const dir='out/console-icons';
mkdirSync(dir,{recursive:true});
const {server,url}=await startPreviewServer(), browser=await launch();
const variants=['nxe','metro','kinect','blades','xbox','wii','wiiu','switch','n3ds','ps1','ps2','ps3','psp','ps4','ps5','vita'];
const failures=[];
try{
 for(const item of process.argv.length>2?process.argv.slice(2):variants){
  const theme=variants.slice(0,4).includes(item)?'x360':item;
  const p=await browser.newPage({viewport:{width:1280,height:800}});
  p.setDefaultTimeout(15000);
  const target=new URL(process.env.HUB_PREVIEW||'preview.html',url);
  target.search=new URLSearchParams({theme,xs:item,embed:1,still:1,skipStartup:1,consoleArt:1});
  try{
   await p.goto(target.href,{waitUntil:'domcontentloaded'});
   await p.waitForSelector('[data-dht-root]');
   if(['nxe','kinect','metro'].includes(item)){
    const metro=item==='metro';
    await p.locator(metro?'.dht-x360-pivot':'.dht-x360n-channel').filter({hasText:metro?/^social$/i:/^(friends|social)$/i}).first().evaluate(el=>el.click());
   }
   await p.waitForTimeout(1500);
   await p.screenshot({path:dir+'/'+item+'.jpg',quality:88});
   if(item==='nxe'){
    const card=p.locator('[data-nxe-channel="friends"] [data-name="Friends"]');
    const bg=await card.locator(':scope > div').first().evaluate(el=>getComputedStyle(el).backgroundImage);
    assert.doesNotMatch(bg,/slot-friends/);
    assert.match(bg,/slot-green/);
    assert.equal(await card.locator('[data-nxe-card-icon]').count(),1);
    assert.ok(await card.locator('[data-nxe-card-icon]').evaluate(el=>el.naturalWidth>0));
   }
   console.log('captured',item);
  }catch(e){failures.push(item);console.log(item,String(e).slice(0,300))}
  finally{await p.close()}
 }
 assert.deepEqual(failures,[]);
}finally{await browser.close();server.closeAllConnections();server.close()}
