import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(), browser=await launch();
try {
  const page=await browser.newPage({viewport:{width:1000,height:680}});
  page.setDefaultTimeout(15000);
  await page.addInitScript(()=>{
    // Decky can execute in a different document from the rendered dashboard.
    const query=Document.prototype.querySelector;
    Document.prototype.querySelector=function(selector){
      if(selector.startsWith('[data-nxe-page] '))return null;
      return query.call(this,selector);
    };
  });
  const dismissIntro=async()=>{
    await page.waitForFunction(()=>!!window.__updateTheme);
    await page.evaluate(()=>window.__updateTheme({bootIntro:false,hubStartupAnimation:false,themeStartupIntros:{x360:false}}));
    await page.getByText('Press any button to skip',{exact:true}).waitFor({state:'hidden'});
  };
  await page.goto(url+'?theme=x360&xs=nxe&demoGames=42&embed=1&still=1');
  await dismissIntro();
  const press=button=>page.evaluate(button=>window.dispatchEvent(new CustomEvent('preview-controller-input',{detail:button})),button);
  const libraryCard=page.locator('[data-nxe-channel="myxbox"]').getByRole('button',{name:'Game Library card',exact:true});
  await libraryCard.click();
  await libraryCard.click();
  const list=page.getByRole('listbox',{name:'Game Library options',exact:true});
  await list.waitFor();
  await page.getByRole('button',{name:'Steam Games',exact:true}).click();
  const rows=list.getByRole('option');
  assert((await rows.count())>12);
  const verifyRow=async index=>{
    assert.equal(await rows.nth(index).getAttribute('aria-selected'),'true');
    return list.evaluate(list=>{
      const row=list.querySelector('[aria-selected="true"]').getBoundingClientRect();
      const visible=list.getBoundingClientRect();
      return {top:list.scrollTop,visible:row.top>=visible.top-1&&row.bottom<=visible.bottom+1};
    });
  };
  const waitForRow=index=>rows.nth(index).and(list.locator('[aria-selected="true"]')).waitFor();
  for(let i=1;i<=12;i++) {await press(10);await waitForRow(i);}
  const down=await verifyRow(12);
  assert(down.top>0&&down.visible,'D-pad down scrolls the selected game into view');
  for(let i=11;i>=0;i--) {await page.keyboard.press('ArrowUp');await waitForRow(i);}
  assert.deepEqual(await verifyRow(0),{top:0,visible:true});
  for(let i=1;i<=10;i++) {await press(10);await waitForRow(i);}
  assert((await verifyRow(10)).top>0);
  await press(4);
  await page.getByRole('dialog',{name:/^Game Details:/}).waitFor();
  await press(2);
  await list.waitFor();
  assert((await verifyRow(10)).visible,'Back from game details restores the selected row and its scroll position');
  await press(12);
  await page.getByRole('button',{name:'Non-Steam Games',exact:true,pressed:true}).waitFor();
  await press(11);
  assert.deepEqual(await verifyRow(0),{top:0,visible:true});

  await page.goto(url+'?theme=x360&xs=kinect&embed=1');
  await dismissIntro();
  const popup=page.locator('.dht-menu-backdrop[aria-hidden="false"] .dht-menu');
  const checkCenter=async label=>{
    const result=await popup.evaluate(panel=>{
      const motions=panel.getAnimations();
      for(const motion of motions)motion.pause();
      const frame=panel.closest('.dht-menu-backdrop').getBoundingClientRect();
      return {animated:motions.length>0,positions:[0,.5,1].map(fraction=>{
        for(const motion of motions)motion.currentTime=motion.effect.getComputedTiming().duration*fraction;
        const box=panel.getBoundingClientRect();
        return [box.left+box.width/2-frame.left-frame.width/2,box.top+box.height/2-frame.top-frame.height/2];
      })};
    });
    for(const [x,y] of result.positions)assert(Math.abs(x)<1.5&&Math.abs(y)<1.5,label+' center drift '+JSON.stringify(result.positions));
    return result.animated;
  };
  await page.keyboard.press('y');
  await popup.waitFor();
  assert(await checkCenter('Kinect options'));
  await page.keyboard.press('Escape');
  for(const theme of ['psp','old-big-picture','old-beta-big-picture','castle','pain','switch','ps4','retrovision']){
    await page.evaluate(theme=>window.__updateTheme({theme}),theme);
    await page.locator(`[data-dht-root][data-dht-theme="${theme}"]`).waitFor();
    await page.evaluate(()=>window.__openThemeSettings());
    await popup.waitFor();
    await checkCenter(theme+' settings');
    await page.keyboard.press('Escape');
    await popup.waitFor({state:'hidden'});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>window.__openThemeSettings());
  await popup.waitFor();
  assert.equal(await checkCenter('Reduced motion settings'),false);
  console.log('PASS NXE Library scrolling, tab reset, centered Options and Settings animations, and reduced motion');
} finally {await browser.close();server.closeAllConnections();server.close();}
