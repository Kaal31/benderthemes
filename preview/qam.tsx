import {setPreviewLoadedPlugins} from "../src/pluginPresence";
// The plugin's Quick Access panel in a browser page (preview/qam.html?theme=wiiu), for screenshots of its rows.
// Built by preview/build-qam.mjs with the visible control stand-ins of preview/stubs/qam-ui.tsx.
import {buildQuickAccessCss,quickAccessSkin} from "../src/quickAccessSkins";
import { createRoot } from "react-dom/client";
import {THEMES,STANDARD_KEYS,getSettings,getRawSettings,updateSettings,seedSettings,resetThemeSettings,setThemeCustomization,setSharedOption,themeCustomizationEnabled,sharedSettingsKey} from "../src/settings";
import {themeSettingsItems,globalSettingsItems} from "../src/themeSettingsMenu";
import plugin from "../src/index";
import {applyPreset,getPresets} from "../src/presets";
import {pageSettings} from "../src/engine/pages";
import {allThemes} from "../src/engine/registry";
import { setLibrarySource } from "../src/library";
const params = new URLSearchParams(location.search);
(window as any).__isThemePreview=true;
if(params.has("plugins"))(window as any).__installedPluginNames=params.get("plugins")!.split(",");
(window as any).__previewSettings = {
  theme: params.get("theme") || "ps4",
  ...(params.get("look") ? { activeTheme: params.get("look") } : {}),
  ...(params.get("p3t") ? { xmb: { p3t: params.get("p3t") } } : {}),
  ...(params.get("x360") ? { x360: { style: params.get("x360") } } : {}),
};
setLibrarySource({ allApps: () => [], collections: () => [] });
const p = (plugin as any)();
Object.assign(window,{__qamAudit:{STANDARD_KEYS,setThemeCustomization,setSharedOption,themeCustomizationEnabled,sharedSettingsKey,pageSettings,allThemes},__qamPlugins:setPreviewLoadedPlugins,__qamThemes:THEMES,__qamDispose:p.onDismount,__qamSkinCss:buildQuickAccessCss,__qamSkin:quickAccessSkin,__qamSettings:getSettings,__qamRawSettings:getRawSettings,__qamResetTheme:resetThemeSettings,__qamApplyPreset:(id:string)=>{const preset=getPresets().find(p=>p.id===id);if(!preset)throw new Error("Unknown preset");applyPreset(preset);},__qamUpdate:updateSettings,__qamSeed:seedSettings,__qamThemeItems:themeSettingsItems,__qamGlobalItems:globalSettingsItems});
function HeaderIcon({label,path}:{label:string;path:string}) {
  return <button className="DialogButton" aria-label={label} style={{height:28,width:40,minWidth:0,padding:'10px 12px'}}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" style={{marginTop:-4,display:'block'}}><path d={path}/></svg>
  </button>;
}
createRoot(document.getElementById("root")!).render(
  <div className="preview-qam" style={{ width: 416, display:"flex", background: "#0e141b", color: "#dcdedf", font: "14px 'Motiva Sans', Arial, sans-serif", height: "100dvh" }}>
    <nav className="preview-qam-tabs" aria-label="Quick Access tabs" style={{width:52,flexShrink:0,paddingTop:12,background:'#171d25'}}>
      {['System','ThemeHub','Audio','Performance'].map((tab,i)=><button key={tab} aria-label={tab+' tab'} className={'preview-qam-tab'+(i===1?' preview-qam-active':'')} style={{display:'block',width:44,height:44,margin:'0 4px 10px',border:0,background:'transparent',color:'#b8c2d0'}}>{<span className="preview-qam-icon-wrap" style={{position:'relative',display:'inline-block'}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={['M4 6h16 M4 12h16 M4 18h16','M12 3l9 9-9 9-9-9z M8 12h8 M12 8v8','M9 18V5l11-2v13 M9 8l11-2 M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0 M20 16a3 2 0 1 1-6 0 3 2 0 0 1 6 0','M4 20V4h16v16z M8 16v-4 M12 16V8 M16 16v-6'][i]}/></svg></span>}</button>)}
    </nav><main style={{width:364,minWidth:0,display:"flex",flexDirection:"column"}}>
    <div className={"preview-qam-header "+(params.has("nativeStructure")?"preview-qam-native-title":"preview-qam-title")} style={{ flexShrink:0, padding: "12px 14px", fontWeight: 700, fontSize: 16, borderBottom: "1px solid #ffffff20", background:"#000", display:"flex", alignItems:'center', gap:8 }}>
      {params.get('nativeStructure')==='plugins'?<>
        <div style={{flex:1}}>Decky</div>
        <HeaderIcon label="Decky Store" path="M3 9h18l-2-5H5z M5 9v11h14V9"/>
        <HeaderIcon label="Decky Settings" path="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3 M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12"/>
      </>:params.has('nativeStructure')?<><HeaderIcon label="Back to Decky plugins" path="M10 5l-7 7 7 7 M3 12h18"/>{p.titleView}</>:"ThemeHub \u00b7 Quick Access"}
    </div>
    <div className="preview-qam-scroll" style={{flex:1,minHeight:0,overflowY:"auto"}}>{p.content}</div>
    </main></div>,
);
