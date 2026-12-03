import{build}from'esbuild';import assert from'node:assert/strict';
let settings,presets,inventory,failure,refreshes=0;globalThis.__deleteFixture={get:()=>settings,update:p=>Object.assign(settings,typeof p==='function'?p(settings):p),presets:()=>presets,available:p=>!!inventory[p.theme],apply:p=>Object.assign(settings,{theme:p.theme,activeTheme:p.dataTheme??'',enabled:true,userPreset:p.id}),remove:()=>({success:!failure,error:failure?'Fixture delete failed':undefined}),refresh:()=>{refreshes++;}};
const stubs={
 '@decky/api':`export const callable=()=>async()=>globalThis.__deleteFixture.remove();export const toaster={toast(){}};`,
 './settings':`export const getSettings=()=>globalThis.__deleteFixture.get();export const updateSettings=p=>globalThis.__deleteFixture.update(p);`,
 './presets':`export const refreshInventory=async()=>{};export const refreshPresets=async()=>{};export const getPresets=()=>globalThis.__deleteFixture.presets();export const presetAvailable=p=>globalThis.__deleteFixture.available(p);export const applyPreset=p=>globalThis.__deleteFixture.apply(p);`,
 './marketplaceState':`export const resourcesChanged=()=>globalThis.__deleteFixture.refresh();export const resourcesChangedOnClose=()=>globalThis.__deleteFixture.refresh();`,
 './themeResources':`export const invalidateThemeResources=()=>{};`
};
const result=await build({entryPoints:['src/themeActions.ts'],bundle:true,write:false,format:'esm',platform:'node',plugins:[{name:'deletion-fixture',setup(b){b.onResolve({filter:/.*/},a=>a.path in stubs?{path:a.path,namespace:'fixture'}:null);b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:stubs[a.path],loader:'ts'}));}}]});
const api=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const reset=()=>{settings={theme:'switch',activeTheme:'switch',enabled:true};presets=[{id:'switch',theme:'switch',dataTheme:'switch'},{id:'not-local',theme:'ps4',dataTheme:'ps4'},{id:'first-local',theme:'psp',dataTheme:'psp'},{id:'second-local',theme:'ps3',dataTheme:'ps3'}];inventory={switch:'v1',psp:'v1',ps3:'v1'};failure=false;};
reset();await api.deleteTheme('switch');assert.equal(settings.theme,'psp');assert.equal(settings.userPreset,'first-local');assert.equal(settings.enabled,true);assert(settings.hiddenThemes.includes('switch'));
reset();failure=true;await assert.rejects(api.deleteTheme('switch'),/Fixture delete failed/);assert.equal(settings.theme,'switch');assert.equal(settings.hiddenThemes,undefined);assert(settings.enabled);
reset();inventory={switch:'v1'};await api.deleteTheme('switch');assert.equal(settings.enabled,false,'Steam Home when no other local theme exists');
reset();await api.deleteTheme('ps3');assert.equal(settings.theme,'switch');assert(settings.enabled);
reset();settings.activeTheme='custom-switch';presets.unshift({id:'custom-switch',theme:'switch',dataTheme:'custom-switch'});await api.deleteTheme('switch','local:custom-switch','custom-switch');assert.equal(settings.userPreset,'switch','Removing a data theme may fall back to another installed look of the same console');assert(settings.hiddenThemeIds.includes('custom-switch'));
reset();settings.activeTheme='custom-switch';presets.unshift({id:'custom-switch',theme:'switch',dataTheme:'custom-switch'});const apply=await api.prepareThemeRemoval('switch','custom-switch');assert.equal(settings.activeTheme,'custom-switch');apply();assert.equal(settings.activeTheme,'switch');
assert(refreshes>0);console.log('PASS active-theme deletion selects first local replacement, skips uninstalled looks, preserves home on failure, handles empty inventory, inactive removal and data-theme fallback');
