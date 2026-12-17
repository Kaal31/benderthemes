import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {startPreviewServer} from '../preview/server.mjs';

const {server,url}=await startPreviewServer(), browser=await launch();
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const previewUrl=process.env.PREVIEW_DOCUMENT?new URL(process.env.PREVIEW_DOCUMENT,url).href:url;
  await page.goto(previewUrl+'?theme=paper-home&embed=1');
  const home=page.locator('[data-ph-root]');
  await home.waitFor();
  const selected=home.locator('.ph-hang.sel [data-card]');
  const first=await selected.getAttribute('aria-label');
  assert(first&&first!=='Library','Paper Home uses the host library');
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await selected.getAttribute('aria-label'),first);
  await page.keyboard.press('e');
  await home.locator('.ph-tabs .on').getByText('Friends',{exact:true}).waitFor();

  for(let i=0;i<15 && await selected.getAttribute('aria-label')!=='Library';i++)await page.keyboard.press('ArrowRight');
  assert.equal(await selected.getAttribute('aria-label'),'Library');
  await page.keyboard.press('Enter');
  await home.locator('[data-paper-page="library"]').getByText('All Games',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await home.locator('[data-paper-page="library"]').waitFor({state:'detached'});

  const menu = home.getByRole('navigation', {name:'Steam menu'});
  await home.getByRole('button',{name:'Steam menu',exact:true}).click();
  await menu.waitFor();
  for (let i=0;i<7;i++) await page.keyboard.press('ArrowDown');
  const power=menu.getByRole('button',{name:'Power',exact:true});
  await power.and(menu.locator('.ph-mitem.f')).waitFor();
  const menuScroll=await menu.locator('.ph-mlist').evaluate(list=>({
    scrollbar:getComputedStyle(list).scrollbarWidth,
    x:list.scrollLeft,
    y:list.scrollTop,
  }));
  assert.deepEqual(menuScroll,{scrollbar:'none',x:0,y:0});
  for (let i=0;i<6;i++) await page.keyboard.press('ArrowUp');

  await page.keyboard.press('Enter');
  await home.locator('[data-paper-page="library"]').getByText('All Games',{exact:true}).waitFor();
  await page.keyboard.press('m');
  await menu.waitFor();
  await menu.getByRole('button',{name:'Store',exact:true}).click();
  await home.locator('[data-paper-page="store"]').getByText('Top Sellers',{exact:true}).waitFor();
  for (const [label,id] of [['Downloads','downloads'],['Friends & Chat','friends'],['Settings','settings']]) {
    await home.getByRole('button',{name:'Steam menu',exact:true}).click();
    await menu.getByRole('button',{name:label,exact:true}).click();
    await home.locator('[data-paper-page="'+id+'"] .ph-pgtitle').waitFor();
  }
  await home.getByRole('button',{name:'Back to Paper Home',exact:true}).click();
  await home.locator('[data-paper-page]').waitFor({state:'detached'});
  await home.getByRole('button',{name:'Quick Access',exact:true}).click();
  const qam = page.frameLocator('iframe[title="Paper Home Quick Access"]');
  const qamTabs = qam.getByRole('navigation',{name:'Quick Access tabs'});
  await qamTabs.waitFor();
  assert.match(await qamTabs.evaluate(element=>getComputedStyle(element).backgroundImage),/^url/);
  await page.keyboard.press('Escape');
  await page.locator('iframe[title="Paper Home Quick Access"]').waitFor({state:'detached'});

  await page.keyboard.press('y');
  await page.getByText('Screen and layout',{exact:true}).click();
  await page.getByText('Paper Home',{exact:true}).click();
  await page.getByText('Draught',{exact:true}).click();
  assert.equal(await page.evaluate(()=>window.__getThemeSettings().frameData['paper-home'].breeze),false);

  await page.goto(previewUrl+'?theme=reading&still=1');
  await page.getByRole('button',{name:'Hub',exact:true}).first().click();
  await page.getByRole('tab',{name:'Authored themes',exact:true,selected:true}).waitFor();
  const card=page.locator('.market-card').filter({hasText:'Paper Home'});
  await card.locator('img[src$="paper-home.jpg"]').waitFor();
  await card.click();
  const preview=page.getByRole('img',{name:'Paper Home animated preview'});
  await preview.waitFor();
  await page.waitForFunction(()=>document.querySelector('.market-detail-art img[src$="paper-home.gif"]')?.naturalWidth===400);
  await page.getByRole('button',{name:/^Activate theme/}).click();
  await home.waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS Paper Home cover navigation, paper Steam menu and pages, Quick Access, persisted settings and Authored themes activation');
} finally { await browser.close();server.closeAllConnections();server.close(); }
