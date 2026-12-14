// Run after building the browser preview. SETTINGS_PREVIEW can point to a dedicated QA bundle.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
const {server,url}=await startPreviewServer(),browser=await launch();
const out='out/settings-navigation';mkdirSync(out,{recursive:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:800},recordVideo:{dir:out+'/recordings',size:{width:1280,height:800}}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const menu=()=>page.locator('.dht-menu-backdrop[aria-hidden=false] .dht-menu').last();
  const row=name=>menu().locator('.dht-menu-item').filter({has:page.getByText(name,{exact:true})}).first();
  const open=async path=>{await page.evaluate(()=>window.__openThemeSettings());await row('Screen and layout').waitFor();for(const name of path)await row(name).click();};
  for(const theme of ['wiiu','vita','ps5','switch','x360']) {
    await page.goto(new URL((process.env.SETTINGS_PREVIEW??'/preview/preview.html')+'?theme='+theme+'&embed=1&still=1',url).href);
    await page.waitForFunction(()=>window.__openThemeSettings);
    await page.locator("[data-dht-root]").waitFor();
    await page.waitForTimeout(200);
    await page.evaluate(theme=>window.__updateTheme({theme,activeTheme:theme,enabled:true,animations:false,themeStartupIntros:{[theme]:false},bootIntro:''}),theme);
    await page.waitForTimeout(300);
    await open(['Screen and layout']);
    assert.equal(await row('Global settings').count(),0,theme+' uses one settings tree');
    assert.match(await menu().locator('.dht-settings-heading').innerText(),/Settings.*Screen and layout/s);
    assert.notEqual(await menu().locator('[data-selected=true]').getAttribute('aria-disabled'),'true',theme+' submenu entry skips disabled scope notes');
    await page.screenshot({path:out+'/entry-'+theme+'.png'});
    const box=await menu().boundingBox();assert.ok(box.y>=0&&box.y+box.height<=801,theme+' settings fit Deck');
    const stage=await menu().locator('..').boundingBox();
    assert.ok(Math.abs((box.x+box.width/2)-(stage.x+stage.width/2))<2,theme+' settings stay centered horizontally');
    assert.ok(Math.abs((box.y+box.height/2)-(stage.y+stage.height/2))<2,theme+' settings stay centered vertically');
    await open(['Games and covers']);
    await menu().locator('.dht-menu-item').filter({hasText:/^Icon size/}).click();
    await row('75%').click();
    assert.match(await menu().locator('.dht-settings-heading').innerText(),/Games and covers/);
    assert.equal(await page.evaluate(theme=>window.__getThemeSettings().iconSizes[theme],theme),75);
    assert.match(await menu().locator('[data-selected=true]').innerText(),/^Icon size/);
    await open(['Plugin behavior']);
    const heading=await menu().locator('.dht-settings-heading').boundingBox();
    for(let i=0;i<8;i++)await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(150);
    const after=await menu().locator('.dht-settings-heading').boundingBox();assert.equal(after.y,heading.y);
    const selected=await menu().locator('[data-selected=true]').boundingBox(),scroll=await menu().locator('.dht-settings-scroll').boundingBox();
    assert.ok(selected.y>=scroll.y-1&&selected.y+selected.height<=scroll.y+scroll.height+1,theme+' selected row must remain below fixed heading');
    await menu().getByRole('button',{name:'← Back',exact:true}).click();
    assert.match(await menu().locator('.dht-settings-heading').innerText(),/Settings/);
    if(theme==='switch') {
      await page.evaluate(()=>window.__openThemeSettings());await row('Screen and layout').waitFor();await page.keyboard.press('Escape');await menu().waitFor({state:'hidden'});await page.waitForTimeout(100);
      await page.keyboard.press('y');await row('Information').click();
      await row('Close').waitFor();
      await row('Close').click();assert.equal(await menu().count(),0,'Switch Information dialog must open and close from a nested action');
    }
    await open(['Screen and layout']);
    await page.evaluate(()=>window.__updateTheme({theme:'wiiu',activeTheme:'wiiu',wiiuTheme:'Changed.utheme'}));
    await menu().waitFor({state:'hidden'});
    console.log('PASS',theme,'grouping, value return, selection, fixed heading, Back, target-change dismissal and Deck bounds');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();server.closeAllConnections();server.close();}
