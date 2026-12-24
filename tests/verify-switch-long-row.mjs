import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
try{
 for(const grid of [false,true]){
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/,route=>route.request().resourceType()==='image'
   ?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="384"><rect width="256" height="384" fill="#174b73"/></svg>'})
   :route.abort());
  await page.addInitScript(grid=>{
   // The gallery page assigns its own titles before mounting. Keep this
   // stress-test library intact so the test actually navigates thirty games.
   Object.defineProperty(window,'__referenceTitles',{value:Array.from({length:30},(_,i)=>'Long library game '+i),configurable:true});
   const panes=grid?Object.fromEntries(Array.from({length:12},(_,i)=>['N_Icon_'+String(i).padStart(2,'0'),i<4?{Position:{X:i%2?100:-250,Y:i<2?100:-200}}:{Visible:false}])):{};
   window.__testSwitch={name:'Long row regression',file:'long-row.nxtheme',author:'Fixture',icons:{},screens:{home:{background:'',conversion:{version:1,converted:1,warnings:[],effects:{},panes,animations:[]}}}};
  },grid);
  await page.goto(url.replace('preview.html',process.env.SWITCH_PREVIEW??'preview.html')+'?theme=switch&embed=1&still=1');
  await page.waitForFunction(()=>!!window.__updateTheme);await page.evaluate(()=>window.__updateTheme({switchTheme:'long-row.nxtheme',bootIntro:false,animations:false}));
  await page.locator('.dht-switch-game-root').first().waitFor();console.log('Loaded '+(grid?'grid':'row')+' with '+await page.locator('.dht-switch-tile').count()+' rendered tiles');
  if(!grid){
   const track=page.locator('.dht-switch-imported-track');
   const retained=page.locator('.dht-switch-tile[data-name="Long library game 5"]');
   const tile=await retained.elementHandle();
   const initialLeft=await tile.evaluate(el=>el.style.left);
   for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');
   assert.match(await track.evaluate(el=>el.style.transform),/^translate3d\(-[1-9]/);
   assert.equal(await tile.evaluate((el,left)=>el.isConnected&&el.style.left===left,initialLeft),true);
   for(let i=0;i<4;i++)await page.keyboard.press('ArrowLeft');
  }
  for(const animations of [false,true]){
   await page.evaluate(animations=>window.__updateTheme({animations}),animations);
   const last=grid?29:30;
   for(const direction of [1,-1])for(let index=direction===1?0:last;direction===1?index<=last:index>=0;index+=direction){
    if(!(direction===1&&index===0))await page.keyboard.press(direction===1?'ArrowRight':'ArrowLeft');
    // First reverse iteration is already on the final card.
    const expected=direction===-1?index-1:index;
    if(expected<0)break;
    const name=expected===30?'All Software':'Long library game '+expected;
    await page.waitForFunction(name=>document.querySelector('.dht-switch-tile[data-selected=true]')?.getAttribute('data-name')===name,name).catch(async error=>{throw Error(JSON.stringify({grid,animations,index,expected:name,actual:await page.locator('.dht-switch-tile[data-selected=true]').getAttribute('data-name'),focus:await page.evaluate(()=>document.activeElement?.outerHTML.slice(0,200))})+' '+error.message);});
    if(![0,1,10,11,12,13,23,24,29,30].includes(expected))continue;
    await page.waitForTimeout(175);
    const box=await page.locator('.dht-switch-tile[data-selected=true]').boundingBox();
    assert.ok(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=1281&&box.y+box.height<=801,JSON.stringify({grid,animations,index:expected,box}));
   }
  }
  assert.deepEqual(errors,[]);await page.close();
  console.log('PASS 30-game '+(grid?'fixed grid':'imported row and All Software')+' forward/backward, animations on/off');
 }
}finally{await browser.close();server.closeAllConnections();server.close();}
