import assert from "node:assert/strict";
import { build } from "esbuild";
import { launch } from "./browser.mjs";
import { startPreviewServer } from "../preview/server.mjs";

const { outputFiles } = await build({
  stdin: {
    contents: 'export { Osd } from "./src/themes/retrovision/scene/osd"; export { readCassetteSettings } from "./src/themes/retrovision/settings";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "iife",
  globalName: "retrovisionSetup",
});

const browser = await launch();
const { server, url } = await startPreviewServer();
try {
  for (const [locale, labels] of [
    ["en", { settings: "Theme settings", unique: "Unique settings", room: "Room interface", library: "Library", home: "Home", tape: "CASSETTE AND CASE SOUNDS", off: "OFF" }],
    ["pt-BR", { settings: "Configurações do tema", unique: "Configurações exclusivas", room: "Interface do quarto", library: "Biblioteca", home: "Início", tape: "SONS DE FITAS E CAIXAS", off: "DESLIGADO" }],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(language => {
      window.LocalizationManager = { m_rgLocalesToUse: [language] };
    }, locale);

    await page.goto(new URL("/preview/qam.html?theme=retrovision&nativeStructure=1", url).href);
    const qam = page.locator(".dht-qam-panel");
    await qam.getByRole("button", { name: labels.settings + " ›", exact: true }).click();
    await qam.getByRole("button", { name: labels.unique + " ›", exact: true }).click();
    await qam.getByRole("button", { name: labels.room + " ›", exact: true }).click();
    assert.equal(await qam.getByRole("checkbox", { name: labels.tape, exact: true }).count(), 0);

    await page.addScriptTag({ content: outputFiles[0].text });
    const drawn = await page.evaluate(() => {
      const osd = new retrovisionSetup.Osd();
      const text = [];
      const fillText = osd.g.fillText.bind(osd.g);
      osd.g.fillText = (label, ...args) => {
        text.push(label);
        fillText(label, ...args);
      };
      osd.draw({
        screen: "system",
        cassetteSettings: retrovisionSetup.readCassetteSettings({ tapeSounds: false }),
        inputs: null,
        item: 6,
      });
      return text;
    });
    assert.ok(drawn.includes(labels.tape) && drawn.includes(labels.off), JSON.stringify(drawn));

    await page.goto(url + "?theme=castle&still=1");
    const quick = page.locator(".castle-quick");
    const library = quick.locator('[data-category="library"]');
    assert.equal(await library.textContent(), labels.library);
    await library.click();
    await library.and(quick.locator('[aria-current="page"][data-selected="true"]')).waitFor();
    await page.locator(".cinema-nav button").getByText(labels.home, { exact: true }).click();
    await quick.locator('[aria-current="page"]').waitFor({ state: "detached" });
    await page.locator("#bar").getByRole("button", { name: "Hub", exact: true }).click();
    const discover = locale === "en" ? "Discover" : "Descobrir";
    const yourThemes = locale === "en" ? "Your themes" : "Seus Temas";
    const hub = page.locator(".dht-hub");
    await hub.getByRole("tab", { name: discover, exact: true }).waitFor();
    await hub.getByRole("tab", { name: yourThemes, exact: false }).click();
    await page.locator('.dht-hub[data-hub-tab="yours"]').waitFor();

    await page.goto(url + "?theme=xbox&still=1");
    const xboxButtons = page.locator(".dht-xbox-button");
    await xboxButtons.getByText(locale === "en" ? "MEMORY" : "MEMÓRIA", { exact: true }).waitFor();
    await page.evaluate(() => {
      const current = window.__getThemeSettings();
      window.__updateTheme({ styles: { ...current.styles, xbox: { ...current.styles.xbox, lang: "en" } } });
    });
    await xboxButtons.getByText("MEMORY", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS ${locale}: current Quick Access hierarchy, Retrovision CRT settings, Castle route IDs, Theme Hub, and Xbox language override`);
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
