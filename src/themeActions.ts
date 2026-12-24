import { callable, toaster } from "@decky/api";
import { getSettings, ThemeId, updateSettings } from "./settings";
import { resourcesChanged,resourcesChangedOnClose } from "./marketplaceState";
import { refreshPresets,refreshInventory,getPresets,presetAvailable,applyPreset } from "./presets";
import {invalidateThemeResources} from "./themeResources";
import {themeCatalog} from "./themePacks";
const remove = callable<[ident: string], { success: boolean; error?: string }>("theme_remove");
/** Choose before removal; apply only after it succeeds, so a failed delete never changes the home. */
export async function prepareThemeRemoval(theme:ThemeId,dataTheme?:string):Promise<()=>void>{
  const settings=getSettings();
  const active=dataTheme?.startsWith('x360:')?settings.theme==='x360'&&settings.x360.style===dataTheme.slice(5):dataTheme?settings.activeTheme===dataTheme:(!settings.activeTheme||settings.activeTheme===theme)&&settings.theme===theme;
  if(!active)return()=>{};
  let inventoryReady=true;
  try{await refreshInventory();}catch{inventoryReady=false;}
  const next=inventoryReady?getPresets().find(p=>presetAvailable(p)&&(dataTheme?p.dataTheme!==dataTheme:p.theme!==theme)):undefined;
  return ()=>{if(next)applyPreset(next);else updateSettings({enabled:false});};
}
export async function deleteTheme(theme: ThemeId, packId: string = theme, dataTheme?: string, deferResources=false) {
  if(theme==='x360'&&packId==='x360'){
    const style=getSettings().x360.style;packId='x360-'+style;dataTheme='x360:'+style;
  }
  const activateNext=await prepareThemeRemoval(theme,dataTheme);
  // removes the downloaded pack (a built-in theme's extras too); a theme with nothing downloaded removes nothing and succeeds
  const result = dataTheme&&packId.startsWith('local:')?{success:true}:await remove(packId);
  if (!result.success) throw new Error(result.error || "Could not delete theme");
  invalidateThemeResources(dataTheme?.startsWith('x360:')?packId:dataTheme??theme);
  const settings = getSettings();
  updateSettings({ hiddenThemeIds:dataTheme?[...new Set([...(settings.hiddenThemeIds??[]),dataTheme])]:settings.hiddenThemeIds,hiddenThemes: dataTheme ? settings.hiddenThemes : [...new Set([...(settings.hiddenThemes || []), theme])] });
  activateNext();
  await refreshPresets();
  if(deferResources)resourcesChangedOnClose();else resourcesChanged();
}
export function deleteCurrentTheme() {
  const s=getSettings();
  void (async()=>{
    if((s.theme==="frame"||s.theme==="native")&&s.activeTheme){
      const catalog=await themeCatalog(false);
      const pack=catalog.themes.find(p=>p.frameTheme===s.activeTheme);
      await deleteTheme(s.theme,pack?.id??"local:"+s.activeTheme,s.activeTheme);
    }else await deleteTheme(s.theme);
  })().catch(error => toaster.toast({ title: "Could not delete theme", body: String(error) }));
}
