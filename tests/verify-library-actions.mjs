import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(),browser=await launch();
try {
  const p=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  const open=theme=>p.goto(url+'?theme='+theme+'&embed=1&skipStartup=1&demoGames=72');
  await open('onyx');
  await p.locator('.onyx-tabs').waitFor();
  await p.keyboard.press('m');
  const grid=p.locator('.onyx-library');
  await grid.waitFor();
  for(let i=0;i<6;i++)await p.keyboard.press('ArrowDown');
  const position=()=>grid.evaluate(el=>[el.scrollTop,[...el.children].indexOf(el.querySelector('[data-wheel-focus]'))]);
  const [scroll,idx]=await position();
  assert.ok(scroll>0);
  assert.equal(idx,36);
  await p.keyboard.press('ArrowUp');
  assert.equal((await position())[1],30);
  await open('minecraft');
  await p.locator('.mc-play[aria-label^="Play"]').first().waitFor();
  const install=p.locator('.mc-play[aria-label^="Install"]').first();
  await install.waitFor();
  assert.match(await install.innerText(),/Install/);
  assert.ok(await install.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight));
  await install.click();
  assert.equal(await p.evaluate(()=>window.__launchState()),null);
  await open('old-beta-big-picture');
  const tiles=p.locator('.beta-cover-board .beta-cover:visible');
  await tiles.first().waitFor();
  await p.evaluate(()=>window.__updateTheme({source:'installed'}));
  await p.waitForFunction(()=>[...document.querySelectorAll('.beta-cover-board .beta-cover')].some(el=>el.style.visibility!=='hidden' && window.__libraryGame(Number(el.dataset.appid))?.installed===false));
  assert.deepEqual(errors,[]);
  console.log('PASS vertical library movement, Minecraft install action and mixed floating library sheets');
} finally {await browser.close();server.closeAllConnections();server.close();}
