import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';
import assert from'node:assert/strict';
const {server,url}=await startPreviewServer();const b=await launch();const p=await b.newPage({viewport:{width:1304,height:820}});await p.goto(url+'?theme=ps4&h=720&still=1');await p.locator('.dht-ps4-game-background').waitFor();
const openGameBackgrounds = async () => {
  await p.keyboard.press('y');
  const menu = p.locator('.dht-menu--ps4');
  for (const label of ['Theme settings','Customize','Screen','Game backgrounds']) {
    await menu.getByText(label,{exact:true}).click();
  }
};
await openGameBackgrounds();await p.getByText('Off · Library background',{exact:true}).click();await p.waitForTimeout(450);assert.equal(await p.locator('.dht-ps4-game-background').count(),0);await p.keyboard.press('ArrowRight');await p.waitForTimeout(500);assert.equal(await p.locator('.dht-ps4-game-background').count(),0);assert.ok(await p.locator('.dht-ps4-bg').isVisible());
await openGameBackgrounds();await p.getByText('On',{exact:true}).click();await p.locator('.dht-ps4-game-background').waitFor();await b.close();server.close();console.log('PASS: option disables game art, library background remains across selection changes, On restores game art.');
