import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const browser=await launch(['--mute-audio']);
const {url,server}=await startPreviewServer();
try {
  const p=await browser.newPage({viewport:{width:854,height:534}});
  const logs=[],errors=[];
  p.on('console',m=>{if(m.text().includes('[retrovision]')) logs.push(m.text());});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(url+'?theme=retrovision&embed=1&skipStartup=1',{waitUntil:'domcontentloaded'});
  await p.locator('[data-retrovision-ready=true]').waitFor({timeout:60000});
  const title=p.locator('[data-retrovision-footer] span').first();
  const press=async key=>{await p.keyboard.press(key);await p.waitForTimeout(400);};
  await press('ArrowDown');
  await press('ArrowLeft');
  for(let i=0;i<9&&await title.textContent()!=='LIBRARY';i++) await press('ArrowUp');
  assert.equal(await title.textContent(),'LIBRARY');
  await press('Enter');
  await p.locator('[data-retrovision-state=inspect]').waitFor();
  await p.waitForTimeout(2400);
  await press('Enter');
  const page=p.locator('[data-rw-tape-page=library]');
  await page.waitFor({timeout:45000});
  await p.waitForTimeout(1900);
  const box=await page.boundingBox();
  assert.ok(box.width>300&&box.width<580&&box.height<435&&box.y>0,JSON.stringify(box));
  assert.ok(Math.abs(box.x+box.width/2-427)<12);
  const selected=()=>page.locator('.rw-tp-tile.on').evaluate(el=>[...el.parentElement.children].indexOf(el));
  const initial=await selected();
  await press('ArrowRight');
  assert.equal(await selected(),initial+1);
  await p.screenshot({path:'out/retrovision-library.jpg'});
  await press('Escape');
  await page.waitFor({state:'detached'});
  for(const event of ['event=insert','glass=visible','event=eject']) {
    assert.ok(logs.some(m=>m.includes('cassette=library '+event)),logs.join('\n'));
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Retrovision inserts Library, projects on the TV, changes selection and ejects');
} finally {await browser.close();server.closeAllConnections();server.close();}
