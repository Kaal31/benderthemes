import assert from 'node:assert/strict';
import {launch} from './browser.mjs';import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
try{const p=await browser.newPage({viewport:{width:1304,height:930}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url+'?theme=onyx&still=1');await p.locator('[data-dht-root]').waitFor();
 if(process.env.DRAG_CPU_RATE){const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.DRAG_CPU_RATE)});}
 await p.evaluate(()=>window.__updateTheme({theme:'ios6',activeTheme:'ios6',animations:false}));const home=p.locator('[data-react-theme=ios6],[data-native-theme=ios6]');await home.waitFor();
 async function swap(from,to,releaseOutside){
  await from.waitFor({state:'visible'});await to.waitFor({state:'visible'});
  await from.hover(); // Wait for layout and verify that the pointer actually hits this icon.
  const item=await from.elementHandle(),parent=await to.evaluateHandle(el=>el.parentElement);
  await p.mouse.down();
  try{
   // A library/settings refresh must not replace the icon during its long press.
   await p.evaluate(()=>{window.__getThemeLibrary().games[0].name+=' ';window.__updateTheme(s=>({clock24:!s.clock24}));});
   await p.waitForFunction(element=>element.isConnected&&element.classList.contains('repositioning'),item);
   const b=await to.boundingBox();assert.ok(b,'Drop target must remain visible after the long press');
   // Intermediate samples can reorder the Home grid before reaching the dock.
   // Move directly to the drop target and observe the swap before releasing.
   await p.mouse.move(b.x+b.width/2,b.y+b.height/2);
   await p.waitForFunction(({item,parent})=>item.parentElement===parent,{item,parent});
   if(releaseOutside)await p.mouse.move(5,5);
  }catch(error){
   console.error('Native drag failure',await item.evaluate(el=>({key:el.dataset.layoutKey,connected:el.isConnected,classes:el.className,parent:el.parentElement?.tagName,rect:el.getBoundingClientRect().toJSON(),hit:(()=>{const r=el.getBoundingClientRect(),root=el.getRootNode();return root.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML?.slice(0,700);})()})));
   throw error;
  }finally{await p.mouse.up();}
 }
 for(const releaseOutside of [false,true]){
 const first=home.locator('#apps .game-app').first(),dock=home.locator('footer [data-layout-key="nav:library"]');const key=await first.getAttribute('data-layout-key');
 await swap(first,dock,releaseOutside);await home.locator(`footer [data-layout-key="${key}"]`).waitFor();
 await p.waitForFunction(key=>window.__getThemeSettings().frameData.ios6?.dockOrder?.includes(key),key);
 await swap(home.locator(`footer [data-layout-key="${key}"]`),home.locator('#apps [data-layout-key="nav:library"]'),releaseOutside);await home.locator('footer [data-layout-key="nav:library"]').waitFor();assert.equal(await home.locator(`#apps [data-layout-key="${key}"]`).count(),1);
 await p.waitForFunction(key=>{const order=window.__getThemeSettings().frameData.ios6?.dockOrder;return order?.includes('nav:library')&&!order.includes(key);},key);
 await p.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'blue-glass'}));await p.locator('[data-react-theme=blue-glass],[data-native-theme=blue-glass]').waitFor();await p.evaluate(()=>window.__updateTheme({theme:'ios6',activeTheme:'ios6'}));await home.waitFor();assert.equal(await home.locator('footer [data-layout-key="nav:library"]').count(),1);
 }
 await p.goto(url+'?theme=onyx&still=1&demoGames=74');
 await p.waitForFunction(()=>!!window.__updateTheme);
 await p.evaluate(()=>window.__updateTheme({theme:'frame',activeTheme:'blue-glass',source:'all',maxGames:100}));
 const glass=p.locator('[data-react-theme=blue-glass]');
 await glass.locator('.native-app-page').nth(1).waitFor({state:'attached'});
 assert.equal(await glass.locator('#shelf .cover').count(),16);
 const grid=glass.locator('#apps'),shelf=glass.locator('#shelf'),dock=glass.locator('footer');
 const pageTransform=()=>grid.locator('.native-app-page').first().evaluate(node=>getComputedStyle(node).transform);
 const initialGrid=await pageTransform();
 await p.keyboard.press('ArrowDown');
 await p.keyboard.press('ArrowDown');
 await shelf.locator('.cover.selected').first().waitFor();
 for(let i=0;i<35;i++)await p.keyboard.press('ArrowRight');
 assert.equal(await shelf.locator('.cover.selected').getAttribute('data-appid'),await shelf.locator('.cover').last().getAttribute('data-appid'));
 assert.equal(await pageTransform(),initialGrid,'Recently Played cannot page the main game grid');
 assert.equal(await grid.evaluate(node=>node.scrollLeft),0);
 await p.keyboard.press('ArrowDown');
 await dock.locator('button.selected').waitFor();
 const shelfOffset=await shelf.evaluate(node=>node.scrollLeft);
 await p.keyboard.press('ArrowRight');
 const selectedDock=await dock.locator('button.selected').getAttribute('data-layout-key');
 for(const key of ['e','q','ArrowDown']) await p.keyboard.press(key);
 assert.equal(await dock.locator('button.selected').getAttribute('data-layout-key'),selectedDock);
 assert.equal(await shelf.evaluate(node=>node.scrollLeft),shelfOffset);
 assert.equal(await pageTransform(),initialGrid);
 await p.keyboard.press('ArrowUp');
 assert.equal(await shelf.locator('.cover.selected').getAttribute('data-appid'),await shelf.locator('.cover').last().getAttribute('data-appid'));
 await p.keyboard.press('ArrowUp');
 await p.keyboard.press('e');
 await p.waitForFunction(()=>!document.querySelector('[data-react-theme=blue-glass] .native-app-page:nth-child(2)').inert);
 console.log('PASS Blue Glass shelf and dock navigation stay in their own rows; shoulders page the game grid only');
 assert.deepEqual(errors,[]);console.log('PASS native app/dock long-press swap, saved order and remount');
}finally{await browser.close();server.closeAllConnections();server.close();}
