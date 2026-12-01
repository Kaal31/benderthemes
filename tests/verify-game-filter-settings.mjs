import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url} = await startPreviewServer();
const browser = await launch();
try {
  for (const theme of ['gameamp','reading','ps1','ps3','x360','ios6','feisar-home']) {
    const page = await browser.newPage({viewport:{width:1304,height:940}});
    await page.goto(url + `?theme=${theme}&still=1`);
    await page.waitForFunction(() => !!window.__openThemeSettings);
    await page.locator('[data-dht-root]').waitFor();
    await page.evaluate(() => window.__openThemeSettings());
    const menu = page.locator('.dht-menu');
    await menu.waitFor();
    const item = name => menu.getByText(name, {exact:true});
    assert.deepEqual(await menu.locator('.dht-menu-item > span:first-child').allTextContents(),
      ['Theme','Customize','Global settings']);

    if (theme === 'feisar-home') {
      await item('Theme').click();
      await item('Optional ship models').waitFor();
      await page.keyboard.press('Escape');
    }
    await item('Customize').click();
    assert.deepEqual(await menu.locator('.dht-menu-item > span:first-child').allTextContents(),
      ['Screen','Games','Audio']);
    await item('Screen').click();
    await item('Startup video for this skin').waitFor();
    assert.equal(await item('Background').count(), 1);
    await page.keyboard.press('Escape');

    await item('Games').click();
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
