import assert from 'node:assert/strict';import {launch} from './browser.mjs';import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),b=await launch();try{
 const p=await b.newPage({viewport:{width:1280,height:900}});await p.goto(new URL(process.env.HUB_PREVIEW||'preview.html',url).href+'?theme=x360&xs=kinect&embed=1&consoleArt=1');await p.locator('[data-kinect-channel]').waitFor();
 await p.getByText('Press any button to skip',{exact:true}).waitFor({state:'hidden'});
 await p.waitForTimeout(6500);
 const press=async button=>{await p.keyboard.press(({9:'ArrowUp',10:'ArrowDown',12:'ArrowRight'})[button]);await p.waitForTimeout(100);assert.equal(await p.locator('[data-kinect-channel]').count(),1);assert.equal(await p.locator('[data-kinect-channel]').evaluate(el=>getComputedStyle(el).opacity),'1');await p.waitForTimeout(200);};
 const active=()=>p.locator('[data-kinect-channel]').getAttribute('data-kinect-channel');
 assert.equal(await active(),'myxbox');await press(9);await p.screenshot({path:'out/kinect-games.png'});assert.equal(await active(),'games');await press(10);assert.equal(await active(),'myxbox');
 await press(12);const selected=await p.locator('.dht-tile[data-selected=true]').getAttribute('data-name');await press(9);await press(10);assert.equal(await p.locator('.dht-tile[data-selected=true]').getAttribute('data-name'),selected,'Each category remembers its selected cover');
 for(let i=0;i<10;i++)await press(9);assert.equal(await active(),'settings');await press(9);assert.equal(await active(),'settings');
 for(let i=0;i<10;i++)await press(10);assert.equal(await active(),'welcome');await press(10);assert.equal(await active(),'welcome');
 await p.getByRole('button',{name:'My Xbox',exact:true}).click();assert.equal(await active(),'myxbox');
 const label=await p.locator('.dht-x360n-channel[data-selected=true]').boundingBox(),card=await p.locator('.dht-tile[data-selected=true]').boundingBox();assert(label.y+label.height<card.y,'Active category label remains above its covers');
 await p.screenshot({path:'preview/kinect-category-corrected.png'});console.log('PASS Kinect category direction, boundaries, cover memory, pointer selection and label placement');
}finally{await b.close();server.closeAllConnections();server.close();}
