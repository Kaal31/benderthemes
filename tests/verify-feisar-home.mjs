import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

// A self-contained GLB avoids an external asset dependency in CI.
mkdirSync('out/feisar-test',{recursive:true});
const binary=Buffer.alloc(36);[-1,0,0,1,0,0,0,.5,3].forEach((v,i)=>binary.writeFloatLE(v,i*4));
const doc=Buffer.from(JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-1,0,0],max:[1,.5,3]}]}));
const json=Buffer.concat([doc,Buffer.alloc((4-doc.length%4)%4,32)]),glb=Buffer.alloc(28+json.length+binary.length);
glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(json.length,12);glb.write('JSON',16);json.copy(glb,20);glb.writeUInt32LE(binary.length,20+json.length);glb.write('BIN\0',24+json.length);binary.copy(glb,28+json.length);
writeFileSync('out/feisar-test/ship.glb',glb);
const {server,url}=await startPreviewServer(),browser=await launch();
const previewUrl=process.env.PREVIEW_DOCUMENT?new URL(process.env.PREVIEW_DOCUMENT,url).href:url;
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},...(process.env.FEISAR_RECORD?{recordVideo:{dir:'out/feisar-test/recordings',size:{width:1280,height:800}}}:{})}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__testFeisarDownloadedShips=[location.origin+'/out/feisar-test/ship.glb'];});
 await page.goto(previewUrl+'?theme=feisar-home&still=1',{waitUntil:'domcontentloaded'});
 const canvas=page.locator('.fh-3d canvas');await canvas.waitFor();
 const stats=()=>canvas.evaluate(el=>el.feisarStats());
 const nextFrame=async()=>{
  const before=await stats();
  await page.waitForFunction(time=>document.querySelector('.fh-3d canvas').feisarStats().frameTime>time,before.frameTime);
  return stats();
 };
 const checkArtwork=async()=>{for(const face of await canvas.evaluate(el=>el.feisarArtwork()))for(const [x,y,u,v] of face.points){
  assert(Math.abs(u-(x/(face.size[0]-.13)+.5))<1e-5,'Artwork U must follow the current morphed face');
  assert(Math.abs(v-(y/(face.size[1]-.13)+.5))<1e-5,'Artwork V must follow the current morphed face');
 }};
 await page.waitForFunction(()=>window.__feisarInstallCalls===1);
 await page.waitForFunction(()=>!document.querySelector('.fh-model-status'));
 assert.equal(await page.evaluate(()=>window.__getThemeSettings().frameData['feisar-home']?.shipFolder),undefined,'Default ship pack needs no manually assigned folder');
 await page.waitForTimeout(700);
 // Dismiss a preview and immediately navigate, as in the Deck recording. The
 // returning preview belongs to the old card, not the newly selected card.
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().rowPosition===0);
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().preview===1);
 const first=await stats();
 await page.keyboard.press('Escape');await page.keyboard.press('ArrowRight');
 const navigating=await stats();
 assert(navigating.preview>0,'Exercise navigation before the preview return finishes');
 const moving=await nextFrame();
 await page.screenshot({path:`out/feisar-test/rapid-return-${process.env.FEISAR_REVIEW_LABEL??'fixed'}.png`});
 assert.notEqual(moving.selected,first.selected);
 assert(moving.rowPosition<.95,'New selection must move immediately while the previous preview returns');
 if(moving.preview>0)assert(moving.visibleLeft.includes(first.selected),'Returning cover must not disappear when selection advances');
 await page.keyboard.press('ArrowLeft');
 const reverseStart=await stats(),reverseEnd=await nextFrame();
 assert.equal(reverseEnd.selected,first.selected);
 assert(Math.abs(reverseEnd.rowPosition)<Math.abs(reverseStart.rowPosition)||reverseEnd.rowPosition===0,'Reversing during the return must not freeze the original cover again');
 await page.waitForFunction(()=>{const s=document.querySelector('.fh-3d canvas').feisarStats();return s.preview===0&&s.rowPosition===0;});
 // Holding Left at the first cover may enter the menu once, never fold/unfold it repeatedly.
 await page.keyboard.down('ArrowLeft');for(let i=0;i<5;i++)await page.keyboard.down('ArrowLeft');await page.keyboard.up('ArrowLeft');
 assert.equal(await page.evaluate(()=>window.__getThemeSettings().frameData['feisar-home']?.menuFolded??false),false,'Held Left must not fold the menu after entering it');
 await page.keyboard.press('ArrowRight');
 for(let i=0;i<11;i++){await page.keyboard.press('ArrowRight');await page.waitForTimeout(70);}
 await page.waitForTimeout(700);const end=await stats();
 for(let i=0;i<3;i++){await page.keyboard.press('ArrowLeft');await page.waitForTimeout(150);}
 await page.waitForTimeout(700);const reversed=await stats();
 assert.equal(reversed.created,end.created,'Reversing at the end reuses warm cards and artwork');
 assert.equal(reversed.cardGeometries,reversed.cards+1,'Shared frame geometry and one reusable UV face per cached card');
 assert(reversed.cards<=20,'Card cache remains bounded');await checkArtwork();
 await page.evaluate(()=>{window.__updateTheme({animations:true});window.__fhFlybyNow=true;window.__fhFlybyHold=1;});
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().ships>0);
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().rowPosition===0);
 const before=await stats();await page.keyboard.press('Enter');
 await page.getByRole('dialog',{name:/Game preview:/}).waitFor();
 for(let sample=0;sample<12;sample++){
   const pose=await stats(),a=pose.coverBounds,b=pose.menuBounds;
   if(pose.preview>0)assert.deepEqual(pose.visibleLeft,[],'Previous cover must not appear while the selected cover slides forward');
   assert(a.max.x<b.min.x||a.min.x>b.max.x||a.max.y<b.min.y||a.min.y>b.max.y||a.max.z<b.min.z||a.min.z>b.max.z,'Forward path must not intersect the menu');
   await page.waitForTimeout(25);
 }
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().preview===1);
 const opened=await stats();assert(opened.position[2]>before.position[2]+1,'Selected cover comes toward the viewer');assert.equal(opened.ships,0,'All active fly-bys pause during preview');
 assert.equal(opened.selected,before.selected);assert.equal(opened.menuVisible,before.menuVisible,'Menu stays visible while the cover moves forward');
 assert(opened.coverBounds.min.z>opened.menuBounds.max.z,'Entire cover is in front of the visible menu');
 for(const axis of [0,1])assert(Math.abs(opened.position[axis]-before.position[axis])<.001,'Preview preserves the existing horizontal and vertical placement');
 assert(Math.abs(opened.yaw-before.yaw)<.001,'Preview preserves the existing angle');
 assert.equal(await page.locator('.fh-preview-actions button').count(),4);
 assert.equal(await page.locator('.fh-preview-actions').getByRole('button',{name:'Play',exact:true}).count(),0);
 await page.getByRole('button',{name:'Play',exact:true}).waitFor();
 await page.keyboard.press('ArrowDown');assert.match(await page.locator('.fh-preview-actions [data-selected=true]').textContent(),/Game options/);
 await page.screenshot({path:'out/feisar-test/preview.png',clip:await page.locator('[data-fh-root]').boundingBox()});
 await page.keyboard.press('Escape');await page.locator('.fh-preview').waitFor({state:'detached'});
 for(let sample=0;sample<8;sample++){const pose=await stats();if(pose.preview>0)assert.deepEqual(pose.visibleLeft,[],'Previous cover remains hidden while returning');await page.waitForTimeout(25);}
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().preview===0);
 const returned=await stats();assert.equal(returned.selected,before.selected);for(let i=0;i<3;i++)assert(Math.abs(returned.position[i]-before.position[i])<.04,'Same card returns to the original slot');assert(returned.ships>0,'Paused fly-by resumes after dismissal');assert.equal(returned.menuVisible,before.menuVisible,'Menu returns to its prior state');
 await page.screenshot({path:'out/feisar-test/home.png',clip:await page.locator('[data-fh-root]').boundingBox()});
 // Selecting during a scroll must preserve the current pose, rather than recentering it first.
 await page.evaluate(()=>window.__fhScrub=.35);
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().rowPosition===-.35);
 const midScroll=await stats();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().preview===1);
 await checkArtwork();const midPreview=await stats();for(const axis of [0,1])assert(Math.abs(midPreview.position[axis]-midScroll.position[axis])<.001);assert(Math.abs(midPreview.yaw-midScroll.yaw)<.001);
 await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().preview===0);await page.evaluate(()=>delete window.__fhScrub);
 await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().rowPosition===0);
 await page.evaluate(()=>{window.__feisarLaunches=[];window.__previewToast=msg=>window.__feisarLaunches.push(msg);});
 await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().preview===1);
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await page.waitForFunction(()=>window.__feisarLaunches.some(msg=>msg.includes('Launching')));
 assert.deepEqual(errors,[]);
 await page.close();
 const failed=await browser.newPage({viewport:{width:1280,height:720}});
 await failed.addInitScript(()=>{
   window.__feisarInstallError='Test network failure';
   window.__capturedPreviewToasts=[];
 });
 await failed.goto(previewUrl+'?theme=feisar-home&still=1&embed=1',{waitUntil:'domcontentloaded'});
 await failed.locator('.fh-3d canvas').waitFor();
 await failed.waitForFunction(()=>window.__capturedPreviewToasts.includes('Feisar ship models unavailable'));
 assert.equal(await failed.evaluate(()=>window.__feisarInstallCalls),1);
 await failed.locator('.fh-model-status').waitFor({state:'detached'});
 await failed.keyboard.press('m');
 const menu=failed.locator('.dht-menu-backdrop[aria-hidden=false] .dht-menu').last();
 const row=label=>menu.getByText(label,{exact:true});
 await row('Screen and layout').click();
 await row('Optional ship models').click();
 const retry=row('Download ship pack from GitFlic');
 await retry.click();
 await failed.waitForFunction(()=>window.__capturedPreviewToasts.includes('Could not install the ship pack'));
 assert.equal(await failed.evaluate(()=>window.__feisarInstallCalls),2);
 assert.equal(await failed.evaluate(()=>window.__capturedPreviewToasts.filter(title=>title==='Feisar ship models unavailable').length),1);
 await failed.evaluate(()=>{window.__feisarInstallError='';window.__testFeisarDownloadedShips=[location.origin+'/out/feisar-test/ship.glb'];});
 await retry.click();
 await failed.waitForFunction(()=>window.__capturedPreviewToasts.includes('Feisar ship pack enabled'));
 assert.equal(await failed.evaluate(()=>window.__feisarInstallCalls),3);
 assert.equal(await failed.evaluate(()=>window.__getThemeSettings().frameData['feisar-home']?.shipFolder),'@downloaded');
 console.log('PASS Feisar: rapid preview dismissal/navigation/reversal, automatic ship download/retry, reverse-scroll resource reuse, forward preview, gamepad actions, exact return slot and paused/resumed fly-bys');
}finally{await browser.close();server.closeAllConnections();server.close();}
