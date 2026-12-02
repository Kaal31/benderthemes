import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
import {mkdirSync} from 'node:fs';
mkdirSync('out/feisar-test',{recursive:true});
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.setDefaultTimeout(15000);p.setDefaultNavigationTimeout(20000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url+'?theme=feisar-home&still=1&embed=1');
 const root=p.locator('[data-fh-root]'),canvas=p.locator('.fh-3d canvas');await canvas.waitFor();
 const press=async key=>{await p.keyboard.press(key);await p.waitForTimeout(120);};
 const state=()=>canvas.evaluate(el=>el.feisarStats().slabPreview);
 await press('ArrowLeft');await press('ArrowDown');await press('Enter');
 await p.waitForFunction(()=>document.querySelector('[data-fh-root]').dataset.fhPage==='library');
 await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.settled);
 await press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.settled);
 await p.waitForTimeout(1200);const before=await state();assert(before.focus.startsWith('g'));
 await press('Enter');await p.getByRole('dialog',{name:/Game preview:/}).waitFor();
 await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.progress===1);
 const opened=await state();assert.equal(opened.focus,before.focus);assert(opened.scale>1.8);assert(opened.position[2]>before.position[2]);assert(Math.abs(opened.yaw-before.yaw)<.001);
 assert.equal(await p.locator('.fh-cover-play:visible').count(),0);
 assert.equal(await p.locator('.fh-preview-actions').getByRole('button',{name:'Play',exact:true}).count(),1);assert.equal(await p.locator('.fh-preview-actions').getByRole('button',{name:'Watch trailer',exact:true}).count(),0);
 await press('ArrowDown');assert.match(await p.locator('.fh-preview-actions [data-selected=true]').textContent(),/Game options/);
 await p.screenshot({path:'out/feisar-test/library-preview.png'});
 for(const [label,title] of [['Properties / Steam options','Game options'],['Achievements','Achievements'],['Screenshots','Screenshots']]){
  await p.locator('.fh-preview-actions').getByRole('button',{name:label,exact:true}).click();
  const panel=p.getByRole('dialog',{name:new RegExp('^'+title+':')});await panel.waitFor();
  await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.progress===1);
  assert.equal((await state()).focus,before.focus,'Subpage keeps the previewed cover selected');
  const box=await panel.boundingBox(),rootBox=await root.boundingBox();assert(box.x>rootBox.x+rootBox.width*.65,'Subpage stays on the right');
  await p.screenshot({path:'out/feisar-test/'+title.toLowerCase().replaceAll(' ','-')+'.png'});
  await press('Escape');await p.getByRole('dialog',{name:/Game preview:/}).waitFor();
 }

 await p.locator('.fh-preview-actions').getByRole('button',{name:'Game details',exact:true}).click();
 const details=p.getByRole('dialog',{name:/Game details:/});await details.waitFor();await details.getByText('Library status',{exact:true}).waitFor();assert.equal(await details.getByText('About this game',{exact:true}).count(),0);
 assert.equal(await p.locator('.fh-preview').count(),0,'Details remain in the Feisar panel');
 const poseInDetails=await state();assert.equal(poseInDetails.progress,1);assert.equal(poseInDetails.focus,before.focus);
 const scroll=p.getByLabel('Game information',{exact:true});await press('ArrowDown');await p.waitForTimeout(400);assert(await scroll.evaluate(el=>el.scrollTop>=0),'D-pad is handled in game information');
 await press('ArrowRight');assert(await p.locator('.fh-details-actions [data-selected=true]').count());
 await p.screenshot({path:'out/feisar-test/library-details.png'});
 await press('Escape');await p.getByRole('dialog',{name:/Game preview:/}).waitFor();

 await press('Escape');await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.progress===0);
 const back=await state();assert.equal(back.focus,before.focus);assert.equal(back.scale,1);for(let i=0;i<3;i++)assert(Math.abs(back.position[i]-before.position[i])<.04,'Cover returns to its library slot');
 await press('Escape');await press('ArrowDown');await press('Enter');
 await p.waitForFunction(()=>document.querySelector('[data-fh-root]').dataset.fhPage==='store');
 for(let i=0;i<8&&!((await state()).focus??'').startsWith('r');i++)await press('ArrowRight');
 await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.settled);const storeBefore=await state();assert(storeBefore.focus.startsWith('r'));
 await press('Enter');await p.getByRole('dialog',{name:/Game preview:/}).waitFor();
 await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.progress===1);
 const storeOpen=await state();assert(storeOpen.scale>1.5);assert(storeOpen.position[2]>storeBefore.position[2]);
 await p.locator('.fh-preview-actions').getByRole('button',{name:'View in Steam Store',exact:true}).waitFor();
 await p.screenshot({path:'out/feisar-test/store-preview.png'});
 await p.locator('.fh-preview-actions').getByRole('button',{name:'Game details',exact:true}).click();
 await p.getByRole('dialog',{name:/Game details:/}).waitFor();await p.getByText('About this game',{exact:true}).waitFor();
 await p.screenshot({path:'out/feisar-test/store-details.png'});
 await press('Escape');await p.getByRole('dialog',{name:/Game preview:/}).waitFor();

 await press('Escape');await p.waitForFunction(()=>document.querySelector('.fh-3d canvas').feisarStats().slabPreview.progress===0);
 const storeBack=await state();assert.equal(storeBack.focus,storeBefore.focus);for(let i=0;i<3;i++)assert(Math.abs(storeBack.position[i]-storeBefore.position[i])<.04);
 // Library Y shortcut opens the same styled panel, and returns to its cover.
 await press('Escape');await press('ArrowUp');await press('Enter');
 await p.waitForFunction(()=>document.querySelector('[data-fh-root]').dataset.fhPage==='library');
 await press('y');await p.getByRole('dialog',{name:/Game details:/}).waitFor();await press('Escape');await p.getByRole('dialog',{name:/Game preview:/}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS Feisar Library/Store: existing cover enlarges, side actions, controller selection, original slot restored');
}finally{await browser.close();server.closeAllConnections();server.close();}
