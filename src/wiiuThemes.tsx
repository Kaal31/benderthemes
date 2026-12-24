import { t } from "./i18n";
// Wii U Menu custom themes (.utheme), read on the Deck by the backend (py_modules/wiiu_themes.py).
// A .utheme only holds patches, so the user's own Wii U menu files are needed once; both are
// picked up from Downloads / SD cards with a one-time prompt.
import { callable,toaster,openFilePicker } from "@decky/api";
import { useEffect, useRef, useState } from "react";
import { pushModalInput } from "./input";
import { updateSettings, useSettings } from "./settings";
import {useSkinPack} from "./skins";
import {themeFx} from "./settings";
import { onResourcesChanged } from "./marketplaceState";

export interface WiiuSkin {
  name: string;
  author: string;
  id: string;
  art: Record<string, string>; // slot (tile-glass, empty-slot, downloads, icon-browser …) → data URL
  cursorColor?: string; // authored CursorBaseAlpha material color
  colors?: {page?:string;pageActive?:string;titleShadow?:string};
  launcherStyle?: {rim?:string;hiddenRim?:boolean;glassOpacity?:number;gradientOpacity?:number;empty?:string;shadow?:string};
  version?: string;
  region?: string;
  preview?: string; // the theme's own launcher screenshot (needs no menu files)
  previewPlaza?: string;
  previewCollage?: string;
  splash?: string; // the theme's boot splash picture, when it has one
  soundPack?: string;
  musicPack?: string;
  audioErrors?: string[];
  audioUnsupported?: string[];
  animationErrors?: string[];
  audioInventory?: {name:string;mapping:string|null}[];
  changed: string[];
  errors?: string[]; // parts that could not be read (the rest still shows)
  ignored?: string[]; // patches we do not use (sound, text)
  needsStock?: boolean; // no Wii U menu files yet
  stockMismatch?: string[]; // the theme was made for other menu files (another region or version)
  stockVersion?: string;
}
export interface WiiuFound { path: string; kind: "theme" | "stock"; name: string }

export const listWiiuThemes = callable<[], { themes: string[]; stock: Record<string, { crc: string; version: string }>; dir: string }>("list_wiiu_themes");
const getWiiu = callable<[name: string], WiiuSkin | null>("get_wiiu_skin");
const scanWiiu = callable<[], WiiuFound[]>("wiiu_scan");
const importWiiu=callable<[path:string],{success:boolean;error?:string;theme?:string}>("wiiu_import_file");
export async function importWiiuFiles(){
 try{
  const file=await openFilePicker(0 as any,"/home/deck/Downloads",true,true,undefined,["utheme","zip","pack"]);
  if(!file?.realpath)return;
  const result=await importWiiu(file.realpath);
  if(!result.success){toaster.toast({title:"Wii U import needs attention",body:result.error??"Import failed"});return;}
  changed();if(result.theme)updateSettings({wiiuTheme:result.theme});
  await (await import("./presets")).refreshPresets();
  (await import("./themeSettingsMenu")).refreshThemeLists();
  toaster.toast({title:"Wii U files imported",body:result.theme??"Your menu files are ready. The selected theme will be reloaded."});
 }catch(error){toaster.toast({title:"Wii U import failed",body:String(error)});}
}
const decideWiiu = callable<[path: string, accept: boolean], { success: boolean; error?: string; theme?: string }>("wiiu_decide");

const cache = new Map<string, WiiuSkin | null>();
const listeners = new Set<() => void>();
let generation = 0; // bumped when the cache is cleared: an answer to a request made before that is not stored (it may say "needs menu files")
const changed = () => { generation++; cache.clear(); listeners.forEach((fn) => fn()); };
onResourcesChanged(changed);

/** The selected .utheme for the Wii U home (null when none, or while it loads). */
export function useWiiuSkin(): WiiuSkin | null {
  const settings=useSettings();
  const name = settings.wiiuTheme ?? "";
  const [skin, setSkin] = useState<WiiuSkin | null>(name ? cache.get(name) ?? null : null);
  const [rev, setRev] = useState(0);
  useEffect(() => { const fn = () => setRev((r) => r + 1); listeners.add(fn); return () => { listeners.delete(fn); }; }, []);
  useEffect(() => {
    if (!name) return setSkin(null);
    if (cache.has(name)) return setSkin(cache.get(name)!);
    let alive = true;
    const gen = generation;
    setSkin(null);
    getWiiu(name).then((r) => { if (gen === generation) cache.set(name, r ?? null); if (alive && gen === generation) setSkin(r ?? null); }).catch(() => alive && setSkin(null));
    return () => { alive = false; };
  }, [name, rev]);
  const fx=themeFx(settings,wiiuFxKey(name));
  const active=settings.theme==="wiiu"?skin:null;
  useSkinPack("wiiu",fx.sounds?active:null);
  useSkinPack("wiiu",active?.musicPack?{soundPack:active.musicPack}:null,"music");
  return skin;
}

/** Pictures a theme file gives the home background (the file's "Theme wallpaper" switch, ThemeFx.background). Every other slot is an icon / button picture (ThemeFx.icons). */
export const WIIU_BACKGROUND_SLOTS = ["grid-background", "plaza-background", "plaza-floor"];
/** ThemeFx key of a Wii U theme file's switches. */
export const wiiuFxKey = (file: string | undefined) => `wiiu:${file ?? ""}`;

/** Art from the theme when it applies cleanly, else nothing (the built-in look stays). `fx` drops the groups the user switched off. */
export function wiiuArt(skin: WiiuSkin | null, fx: { icons: boolean; background: boolean } = { icons: true, background: true }): Record<string, string> {
  if (!skin || skin.needsStock || skin.stockMismatch?.length) return {};
  return Object.fromEntries(Object.entries(skin.art).filter(([slot]) => (WIIU_BACKGROUND_SLOTS.includes(slot) ? fx.background : fx.icons)));
}

/** Why a theme can't show yet, in plain words ("" when it can). */
export function wiiuProblem(skin: WiiuSkin | null): string {
  if (!skin) return "";
  if (skin.needsStock) return "This theme needs your Wii U menu files. Put a Wii U menu dump (zip or folder) in Downloads.";
  if (skin.stockMismatch?.length) return `This theme was made for different Wii U menu files${skin.stockVersion ? ` than yours (${skin.stockVersion})` : ""}.`;
  if (skin.errors?.length && !Object.keys(skin.art).length) return "Parts of this theme could not be read.";
  if(skin.audioErrors?.length)return "Theme audio: "+skin.audioErrors[0];
  if(skin.animationErrors?.length)return "Theme animation: "+skin.animationErrors[0]+". The still background remains available.";
  return "";
}

/** One-time prompt for Wii U themes and menu dumps found in Downloads or on an SD card. */
export function WiiuImportPrompt({ paused = false }: { paused?: boolean }) {
  const s = useSettings();
  const [queue, setQueue] = useState<WiiuFound[]>([]);
  const [selection, setSelection] = useState(0), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const active = s.theme === "wiiu";
  useEffect(() => {
    if (!active) return;
    let alive=true,running=false;
    const scan=async()=>{if(running)return;running=true;try{const found=await scanWiiu();if(alive)setQueue(previous=>{const paths=new Set(previous.map(f=>f.path));return [...previous,...(found??[]).filter(f=>!paths.has(f.path))];});}catch{}finally{running=false;}};
    void scan();const timer=setInterval(scan,3000);
    return()=>{alive=false;clearInterval(timer);};
  }, [active]);
  const skin=useWiiuSkin();
  const problem=wiiuProblem(skin);
  const item = queue[0];
  const visible = active && !paused && !!item;
  const next = () => { setQueue((q) => q.slice(1)); setSelection(0); setMessage(""); };
  const answer = async (accept: boolean) => {
    if (!item || busy) return;
    if (message) return next();
    setBusy(true);
    try {
      const r = await decideWiiu(item.path, accept);
      if (!r.success) { setMessage(r.error || "That file could not be used."); return; }
      if (accept) {
        changed();
        void import("./presets").then(m=>m.refreshPresets());
        void import("./themeSettingsMenu").then(m=>m.refreshThemeLists());
        if (item.kind === "stock") setQueue((q) => [q[0], ...q.slice(1).filter((f) => f.kind !== "stock")]); // other copies of the same dump
        if (r.theme && !s.wiiuTheme) updateSettings({ wiiuTheme: r.theme });
        setMessage(item.kind === "stock" ? "Wii U menu files saved. Custom themes can now be shown." : `"${item.name || r.theme}" was added to your Wii U themes.`);
        return;
      }
      next();
    } catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  };
  const latest = useRef({ answer, selection, busy }); latest.current = { answer, selection, busy };
  useEffect(() => {
    if (!visible) return;
    return pushModalInput((p) => {
      const l = latest.current;
      if (["left", "right", "up", "down"].includes(p.btn)) setSelection(l.selection ? 0 : 1);
      if (p.btn === "b" && !l.busy) void l.answer(false);
      if (p.btn === "a" && !p.repeat && !l.busy) void l.answer(l.selection === 0);
      return true;
    });
  }, [visible]);
  if (!visible) return active&&!paused&&s.wiiuTheme&&problem?<aside role="status" data-wiiu-import-problem="" style={{position:"absolute",left:24,right:24,bottom:80,zIndex:110,background:"#122936ee",color:"white",padding:"18px 24px",borderRadius:14,fontFamily:"system-ui",fontSize:16}}><strong>{skin?.name||s.wiiuTheme}</strong><p style={{margin:"8px 0 0"}}>{problem} The default look stays visible until this is resolved.</p><button onClick={()=>void importWiiuFiles()} style={{marginTop:12,padding:"8px 16px",font:"inherit"}}>Import Wii U menu files</button></aside>:null;
  const file = item.path.split("/").pop();
  const title = item.kind === "stock" ? "Wii U menu files found" : `Wii U theme found: ${item.name || file}`;
  const body = item.kind === "stock"
    ? `"${file}" contains Wii U menu files. Custom Wii U themes are patches for these files, so they need them once. Use them? They stay on this Deck.`
    : `"${file}" is a Wii U custom theme. Add it to your Wii U themes?`;
  return <div style={{ position: "absolute", inset: 0, zIndex: 500 }}>
    <style>{CSS}</style>
    <div className="wiiu-import" role="dialog" aria-modal="true" aria-label={title}>
      <h2>{title}</h2>
      <p>{message || body}</p>
      <div className="wi-actions">{message
        ? <button data-selected onClick={next}>OK</button>
        : <><button data-selected={selection === 0} disabled={busy} onMouseEnter={() => setSelection(0)} onClick={() => void answer(true)}>{busy ? "Working…" : item.kind === "stock" ? "Use them" : "Add theme"}</button>
          <button data-selected={selection === 1} disabled={busy} onMouseEnter={() => setSelection(1)} onClick={() => void answer(false)}>{t("dismiss")}</button></>}</div>
    </div>
  </div>;
}

const CSS = `.wiiu-import{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,88%);box-sizing:border-box;padding:30px 34px;border-radius:28px;background:linear-gradient(#fff,#e9edf0);border:2px solid #b8c4cb;box-shadow:inset 0 2px #fff,0 15px 50px #0006;color:#41474b;font-family:system-ui,sans-serif;text-align:center}
.wiiu-import h2{margin:0 0 12px;font-size:25px;font-weight:500;color:#2a6f8c}.wiiu-import p{margin:0 0 24px;font-size:16px;line-height:1.55}
.wi-actions{display:flex;gap:16px;justify-content:center}.wi-actions button{min-width:170px;padding:13px 22px;border-radius:30px;border:2px solid #b9c7cf;background:#fff;color:#4a5961;font-size:17px}
.wi-actions button[data-selected=true],.wi-actions button[data-selected=""]{border-color:#16b7e0;box-shadow:0 0 0 3px #16b7e055;color:#0e7ea3}`;

/** One-off read of a Wii U theme (presets v2: its grid background can fill another look's background slot). */
export async function loadWiiuSkin(name: string): Promise<WiiuSkin | null> {
  if (!name) return null;
  if (cache.has(name)) return cache.get(name)!;
  const gen = generation;
  const r = (await getWiiu(name).catch(() => null)) ?? null;
  if (gen === generation) cache.set(name, r);
  return r;
}
