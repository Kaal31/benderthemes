import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url} = await startPreviewServer();
const browser = await launch();
try {
  for (const theme of ['gameamp','reading','ps1','ps3','x360','ios6','feisar-home']) {
    const page = await browser.newPage({viewport:{width:1304,height:940}});
    await page.goto(new URL((process.env.SETTINGS_PREVIEW??"/preview/preview.html")+`?theme=${theme}&still=1`,url).href);
    await page.waitForFunction(() => !!window.__openThemeSettings);
    await page.locator('[data-dht-root]').waitFor();
    await page.evaluate(() => window.__openThemeSettings());
    const menu = page.locator('.dht-menu');
    await menu.waitFor();
    const item = name => name==="Startup video for this skin" ? menu.locator(".dht-menu-item").filter({has:page.getByText(name,{exact:false})}) : menu.getByText(name,{exact:true});
    await page.screenshot({path:'out/unified-settings/filter-'+theme+'.png'});
    await item('Screen and layout').waitFor();
    assert.equal(await item('Global settings').count(),0);
    if (theme === 'feisar-home') {
      await item('Screen and layout').click();
      await item('Optional ship models').waitFor();
      await page.keyboard.press('Escape');
    }
    await item('Startup').click();
    await item('Startup video for this skin').waitFor();
    await page.keyboard.press('Escape');
    await item('Screen and layout').click();
    assert.equal(await item('Background').count(),1);
    await page.keyboard.press('Escape');

    await item('Games and covers').click();

    await item('Collections').click();
    await item('Home games').waitFor();
    await item('Library games').click();
    await menu.getByText(/Same as Home/).waitFor();
    await page.close();
    console.log(`PASS ${theme} settings hierarchy, background, intro and collection controls`);
  }
} finally {
  await browser.close();
  server.close();
}
