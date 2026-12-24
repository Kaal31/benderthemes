import {callable} from "@decky/api";
import { useSyncExternalStore } from "react";

export const isProtonDbPluginName = (name: string) => /^(ProtonDB Badges|protondb-decky)$/i.test(name);
let installedNames:string[]=[];
const installed=callable<[],string[]>("supported_plugins_installed");
let scanning=false,lastScan=0;
function scanInstalled(){if(previewNames!==null||scanning||Date.now()-lastScan<5000)return;scanning=true;lastScan=Date.now();void installed().then(names=>{installedNames=Array.isArray(names)?names.filter(n=>typeof n==="string"):[];refresh();}).catch(()=>{}).finally(()=>{scanning=false});}
let previewNames: readonly string[] | null = null;
export function loadedPluginNames(): string[] {
  if (previewNames !== null) return [...previewNames];
  const names = new Set<string>(installedNames);
  const g = globalThis as any;
  const windows = [g];
  try {
    const ui = g.SteamUIStore?.GetFocusedWindowInstance?.()?.BrowserWindow;
    if (ui && ui !== g) windows.push(ui);
  } catch { /* A closing Steam window. */ }
  for (const w of windows) {
    try {
      const plugins = w.DeckyPluginLoader?.plugins;
      if (Array.isArray(plugins)) for (const p of plugins) if (typeof p?.name === "string") names.add(p.name);
    } catch { /* Unavailable loader means not detected. */ }
  }
  return [...names];
}
export const protonDbPresent = () => loadedPluginNames().some(isProtonDbPluginName);
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let last = "";
function refresh() {
  scanInstalled();
  const next = JSON.stringify(loadedPluginNames().sort());
  if (next === last) return;
  last = next;
  listeners.forEach(f => f());
}
function subscribe(f: () => void) {
  listeners.add(f);
  if (!timer) { scanInstalled(); last = JSON.stringify(loadedPluginNames().sort()); timer = setInterval(refresh, 1000); }
  return () => { listeners.delete(f); if (!listeners.size) { clearInterval(timer); timer = undefined; } };
}
export const useProtonDbPresent = () => useSyncExternalStore(subscribe, protonDbPresent, () => false);
const namesSnapshot = () => JSON.stringify(loadedPluginNames().sort());
export const useLoadedPluginNames = (): string[] => JSON.parse(useSyncExternalStore(subscribe,namesSnapshot,()=>"[]"));
/** Browser fixtures only; production always reads the loaded Decky plugins. */
export function setPreviewLoadedPlugins(names: readonly string[] | null) {
  if (!(globalThis as any).__isThemePreview) throw new Error("Preview plugin detection is unavailable outside preview mode");
  previewNames = names === null ? null : [...names];
  refresh();
}
