import assert from "node:assert/strict";
import {launch} from "./browser.mjs";
import {startPreviewServer} from "../preview/server.mjs";
import {transform} from "esbuild";
import {readFile} from "node:fs/promises";

// Steam can publish an empty type-games collection ahead of all-apps.
const library = await readFile(new URL("../src/library.ts", import.meta.url), "utf8");
const {code} = await transform([
  library.slice(library.indexOf("const APP_TYPE_GAME"), library.indexOf("function tryList")),
  library.slice(library.indexOf("function collectionApps"), library.indexOf("let source: LibrarySource")),
  "export {steamSource}"
].join("\n"), {loader:"ts"});
const {steamSource} = await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
const owned = {appid:101, app_type:1, installed:false};
globalThis.collectionStore = {
  GetCollection: () => ({allApps:[]}),
  allGamesCollection: {apps:new Map([[101,owned]])},
  allAppsCollection: {allApps:[owned,{...owned,appid:102},{appid:103,app_type:4}]},
};
assert.deepEqual(steamSource.allApps().map(a=>a.appid), [101,102]);
delete globalThis.collectionStore;

const {server,url} = await startPreviewServer(0);
const browser = await launch();
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const preview=url.replace("preview.html",process.env.LIBRARY_PREVIEW??"preview.html");
  await page.goto(preview+"?theme=onyx&embed=1&skipStartup=1&freshDeck=1&empty=1&demoGames=72");
  await page.locator(".silver-empty").waitFor();
  // Simulate Steam completing the first sync without remounting the home.
  await page.evaluate(()=>history.replaceState(null,"",location.href.replace("&empty=1","")));
  await page.waitForFunction(()=>window.__getThemeLibrary().all.length===72);
  assert.equal(await page.evaluate(()=>window.__getThemeLibrary().games.length),0);
  await page.locator(".silver-empty button").click();
  const buttons=page.locator(".onyx-library button");
  await buttons.last().waitFor({state:"attached"});
  assert.equal(await buttons.count(),72);
  await buttons.last().scrollIntoViewIfNeeded();
  await buttons.last().locator("img").first().waitFor();
  await page.screenshot({path:"out/fresh-library.png"});
  for(const source of ["installed","home","all"]) {
    await page.evaluate(source=>window.__updateTheme({libraryCollections:{onyx:{source}}}),source);
    await page.waitForFunction(n=>document.querySelectorAll(".onyx-library button").length===n,source==="all"?72:0);
  }
  assert.deepEqual(errors,[]);
  console.log("PASS cold sync, 72 owned / 0 installed, scroll, explicit filters and Home mirroring");
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
