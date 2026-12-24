import {build} from 'esbuild';import assert from 'node:assert/strict';
const code=await build({stdin:{contents:'export {presetPickerState,getPresets,applyPreset,refreshInventory,switchPresets} from "./src/presets";export {seedSettings,getSettings,updateSettings} from "./src/settings";',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm',alias:{'@decky/api':'./preview/stubs/api.ts','@decky/ui':'./preview/stubs/ui.tsx'}});
globalThis.window=new EventTarget();const m=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].text).toString('base64'));
m.seedSettings({theme:'ps3'});
for(const company of ['Microsoft','Authored themes','Sony']){
 m.updateSettings({presetCompany:company});let state=m.presetPickerState(m.getSettings(),m.getPresets());assert.equal(state.company,company);assert.ok(state.options.some(o=>o.data===state.selected));assert.equal(m.getSettings().theme,'ps3');
 m.seedSettings(JSON.parse(JSON.stringify(m.getSettings())));assert.equal(m.presetPickerState(m.getSettings(),m.getPresets()).company,company);
}
m.seedSettings({...m.getSettings(),presetCompany:'Bonus'});
assert.equal(m.getSettings().presetCompany,'Authored themes','Older settings retain the authored theme group');const preset=m.getPresets().find(p=>p.theme==='pain');m.applyPreset(preset);assert.equal(m.presetPickerState(m.getSettings(),m.getPresets()).selected,preset.id);
console.log('PASS: company browsing preserves active theme, dropdown selection always valid, persisted choice survives reload, new preset activates.');
m.updateSettings({iconSizes:{minecraft:75,ps5:110},themeCollections:{minecraft:{source:'collections',ids:['favorite','rpg']},ps5:{source:'installed'}}});
m.seedSettings(JSON.parse(JSON.stringify(m.getSettings())));
assert.deepEqual(m.getSettings().iconSizes,{minecraft:75,ps5:110});
assert.deepEqual(m.getSettings().themeCollections.minecraft,{source:'collections',ids:['favorite','rpg']});
m.applyPreset(m.getPresets().find(p=>p.theme==='ps5'));
assert.equal(m.getSettings().iconSizes.minecraft,75);
assert.equal(m.getSettings().themeCollections.ps5.source,'installed');
console.log('PASS: per-theme icon sizes and collection choices survive reload and preset switches.');

window.__themeCatalog={themes:[]};await m.refreshInventory();for(const id of ["retrovision","reading"])assert(m.switchPresets().some(p=>p.theme===id),id+" must be available without a download");assert(!m.switchPresets().some(p=>p.theme==="ps5"),"Undownloaded console packs stay excluded");console.log("PASS self-contained Retrovision availability without downloaded media packs");
