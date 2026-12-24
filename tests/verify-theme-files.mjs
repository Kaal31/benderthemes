// Hub > Theme files: console switch (L2/R2), sources (X), grid and detail with the controller, a download only after
// a confirmation (B cancels it), archive.org items list their files, attribution shown. Screenshots in out/hub-layout/.
//   THEME_FILES_REAL=<dir with pages.json>: real backend pages (pictures saved locally) instead of the invented fixture.
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
mkdirSync('out/hub-layout', { recursive: true });
const real = process.env.THEME_FILES_REAL && existsSync(`${process.env.THEME_FILES_REAL}/pages.json`) ? JSON.parse(readFileSync(`${process.env.THEME_FILES_REAL}/pages.json`, 'utf8')) : null;
const { server, url } = await startPreviewServer();
const browser = await launch();
const errors = [];
const key = async (page, k, wait = 120) => { await page.keyboard.press(k); await page.waitForTimeout(wait); };
try {
  for (const size of [{ tag: 'deck', w: 1304, h: 870 }, { tag: 'small', w: 878, h: 604 }]) {
    const page = await browser.newPage({ viewport: { width: size.w, height: size.h } });
    page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(r => { if (r) window.__themeSources = r; }, real);
    await page.goto(`${url}?theme=psp`);
    await page.locator('[data-dht-root]').waitFor();
    await page.getByRole('button', { name: 'Hub', exact: true }).click();
    await page.locator('.dht-market').waitFor();
    await page.getByRole('tab',{name:'PSP',exact:true}).click();
    await page.locator('.dht-files-sources').getByRole('button',{name:'PSPunk',exact:true}).click();
    assert.equal(await page.locator('.dht-market').getAttribute('data-hub-tab'), 'discover');
    await page.locator('.dht-files-card').first().waitFor();
    assert.match(await page.locator('.dht-files-kinds [data-active=true]').textContent(), /PSP/);
    assert.match(await page.locator('.dht-files-attribution').textContent(), /PSPunk/);
    await page.waitForTimeout(800);
    await page.locator('.dht-market').screenshot({ path: `out/hub-layout/files-${size.tag}-psp.png` });
    // into the grid, open the first entry, A asks first, B cancels, A + A downloads
    await key(page, 'ArrowDown'); await key(page, 'ArrowRight');
    assert.equal(await page.locator('.dht-files-card[data-selected=true]').count(), 1);
    await key(page, 'Enter');
    assert.equal(await page.locator('.dht-files-detail').getAttribute('data-focused'), 'true');
    await key(page, 'Enter');
    await page.locator('.dht-files-confirm').waitFor();
    assert.equal(await page.evaluate(() => (window.__themeSourceDownloads || []).length), 0, 'nothing downloads before the confirmation');
    await page.locator('.dht-market').screenshot({ path: `out/hub-layout/files-${size.tag}-confirm.png` });
    await key(page, 'Escape');
    assert.equal(await page.locator('.dht-files-confirm').count(), 0, 'B cancels the confirmation');
    assert.equal(await page.locator('.dht-market').count(), 1, 'B did not close the Hub');
    await key(page, 'Enter'); await key(page, 'Enter', 900);
    const dl = await page.evaluate(() => window.__themeSourceDownloads);
    assert.equal(dl.length, 1); assert.equal(dl[0].kind, 'psp'); assert.equal(dl[0].source, 'pspunk');
    await page.locator('.dht-files-message[data-ok=true]').waitFor();
    assert.match(await page.locator('.dht-files-dl').first().textContent(),/Saved/);
    assert.equal(await page.locator('.dht-files-dl').first().isDisabled(),true);
    assert.match(await page.locator('.dht-files-message').textContent(), /skins\/psp\//);
    // X on the console row switches the source; R2 the console
    await key(page, 'Escape'); await key(page, 'ArrowUp'); await key(page, 'ArrowUp');
    await key(page, 'x', 700);
    assert.match(await page.locator('.dht-files-sources [data-active=true]').textContent(), /Shenron0/);
    assert.match(await page.locator('.dht-files-attribution').textContent(), /Shenron0/);
    await page.locator('.dht-files-card').first().waitFor();
    await page.locator('.dht-market').screenshot({ path: `out/hub-layout/files-${size.tag}-psp-github.png` });
    await key(page, 'x', 700);
    assert.match(await page.locator('.dht-files-sources [data-active=true]').textContent(), /Internet Archive/);
    await page.locator('.dht-files-card').first().waitFor();
    await key(page, 'ArrowDown'); await key(page, 'Enter', 400);
    assert.ok(await page.locator('.dht-files-dl').count() >= 1, 'archive.org items list their files');
    await page.locator('.dht-market').screenshot({ path: `out/hub-layout/files-${size.tag}-archive.png` });
    await key(page, 'Escape'); await key(page, 'ArrowUp'); await key(page, 'ArrowUp');
    for (const [kind, label] of [['p3t', 'PS3'], ['vita', 'PS Vita'], ['splashes', 'Startup screens'], ['switch', 'Switch'], ['wiiu', 'Wii U'], ['3ds', '3DS'], ['wii', 'Wii']]) {
      await key(page, 'c', 900);
      assert.equal((await page.locator('.dht-files-kinds [data-active=true]').textContent()).trim(), label);
      if (kind === 'splashes') {
        await page.locator('.dht-files-card').first().waitFor();
        assert.match(await page.locator('.dht-files-attribution').textContent(), /Themezer/);
      }
      if (size.tag === 'deck' && ['p3t', 'switch', 'wiiu', '3ds', 'wii'].includes(kind)) await page.locator('.dht-market').screenshot({ path: `out/hub-layout/files-${size.tag}-${kind}.png` });
    }
    // the search box narrows the list
    await key(page, 'm'); await page.keyboard.type('a'); await key(page, 'Enter', 700);
    assert.equal(await page.locator('.dht-files-search input').inputValue(), 'a');
    await key(page, 'Escape'); await key(page, 'Escape', 300);
    assert.equal(await page.locator('.dht-market').count(), 0, 'B from the grid/console row closes the Hub');

    if (size.tag === 'deck' && !real) {
      await page.evaluate(() => {
        window.__themeSources = {'wii:wiithemer':{items:[{id:'matrix.mym',name:'Matrix',file:{name:'matrix.mym',size:0}}],pages:1,total:1}};
        window.__themeSourceDownloadError = 'WiiThemer could not serve this MYM patch (HTTP 502).';
      });
      await page.getByRole('button',{name:'Hub',exact:true}).click();
      await page.getByRole('tab',{name:'Wii',exact:true}).click();
      await page.locator('.dht-files-sources').getByRole('button',{name:'WiiThemer',exact:true}).click();
      await page.locator('.dht-files-card').filter({hasText:'Matrix'}).click();
      const download = page.locator('.dht-files-dl').first();
      await download.click();
      await page.locator('.dht-files-confirm').waitFor();
      await download.click();
      const result = page.locator('.dht-files-message');
      await result.filter({hasText:'HTTP 502'}).waitFor();
      assert(await result.evaluate(e=>e.getBoundingClientRect().bottom<=e.closest('aside').getBoundingClientRect().bottom),'Download error is visible in theme details');
      await page.evaluate(()=>window.__themeSourceDownloadError='');
      await download.click();
      await page.locator('.dht-files-confirm').waitFor();
      await download.click();
      await result.filter({hasText:'matrix.mym'}).waitFor();
      await page.getByRole('button',{name:'Use theme',exact:true}).click();
      await page.waitForFunction(()=>window.__getThemeSettings().wiiSkin==='matrix.mym');
    }
    await page.close();
  }
  if (!real) {
    const page = await browser.newPage({ viewport: { width: 1304, height: 870 } });
    page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(() => {
      const item = (id, name) => ({id, name, author:'', image:'', page:'https://wallhaven.cc/w/'+id,
        tag:'1920 × 1080', file:{name:'wallhaven-'+id+'.jpg', size:1234}});
      window.__themeSourceBrowse = (kind, source, query, page) => ({
        kind, page, pages:query?1:2, total:query?1:2, source:{name:'Wallhaven'},
        items:query||page===2?[item('forest','Forest wallpaper')]:[item('land01','Landscape wallpaper')],
      });
    });
    await page.goto(`${url}?theme=psp`);
    await page.getByRole('button',{name:'Hub',exact:true}).click();
    await page.getByRole('tab',{name:'Static backgrounds',exact:true}).click();
    await page.getByRole('button',{name:/Show more/}).click();
    await page.getByRole('button',{name:/Forest wallpaper/}).waitFor();
    const search = page.getByRole('searchbox',{name:'Search wallpapers'});
    await search.fill('forest');
    await search.press('Enter');
    await page.getByRole('button',{name:/Landscape wallpaper/}).waitFor({state:'detached'});
    await page.getByRole('button',{name:/Forest wallpaper/}).click();
    assert.equal(await page.getByRole('button',{name:'Use on Steam Home'}).count(),0);
    await page.getByRole('button',{name:/↓ Download/}).click();
    await page.getByRole('button',{name:/Confirm download/}).click();
    await page.getByRole('button',{name:'Use as theme wallpaper'}).click();
    await page.waitForFunction(()=>window.__getThemeSettings().wallpapers.psp==='wallhaven-forest.jpg');
    await page.getByRole('button',{name:'Remove from the current theme'}).waitFor();
    await page.getByRole('button',{name:'Use on Steam Home'}).click();
    await page.waitForFunction(()=>window.__getThemeSettings().steamHomeWallpaper==='wallhaven-forest.jpg');
    await page.getByRole('tab',{name:/Your themes/}).click();
    await page.getByRole('tab',{name:'Static backgrounds',exact:true}).click();
    await page.getByRole('button',{name:/wallhaven-forest.jpg/}).click();
    await key(page,'ArrowDown');
    assert.equal(await page.getByRole('button',{name:'Restore Steam default'}).getAttribute('data-active'),'true');
    await key(page,'Enter');
    await page.waitForFunction(()=>window.__getThemeSettings().steamHomeWallpaper==='');
    assert.equal(await page.evaluate(()=>window.__getThemeSettings().wallpapers.psp),'wallhaven-forest.jpg');
    await page.getByRole('button',{name:'Use on Steam Home'}).click();
    await page.getByRole('button',{name:'Remove from the current theme'}).click();
    await page.getByRole('button',{name:'Use as theme wallpaper'}).waitFor();
    const settings = await page.evaluate(()=>window.__getThemeSettings());
    assert.equal(settings.wallpapers.psp,undefined);
    assert.equal(settings.mix.psp?.wallpaper,undefined);
    assert.equal(settings.steamHomeWallpaper,'wallhaven-forest.jpg');
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log(`PASS: Theme files tab (console/source switch, confirm before download, archive file lists, attribution)${real ? ' with real source pages' : ''}.`);
} finally { await browser.close(); server.close(); }
