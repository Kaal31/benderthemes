import {detectedPluginIntegrations,pluginIntegrationEnabled,setPluginIntegration} from "./pluginIntegrationSettings";
import {ARTWORK_MODES,artworkMode,setArtworkMode,openSquareArtwork} from './squareArtwork';
import {introVideoItems,refreshIntroVideos} from './introVideoLibrary';
import {loadLibrary} from './library';
import {switchPresets} from './presets';
import {Navigation} from "@decky/ui";
import {CASSETTE_TOGGLES,MIX_ROWS,readCassetteSettings,type CassetteSettings} from "./themes/retrovision/settings";
import {runRoomAction} from "./themes/retrovision/roomControls";
import {downloadShipPack,selectShipFolder} from "./themes/feisar/assets";
import {getSettings as getFeisarSettings, updateSettings as updateFeisarSettings} from "./themes/feisar/settings";
import {callable, toaster} from '@decky/api';
import {getSettings as getPaperSettings,updateSettings as updatePaperSettings} from "./themes/paper/settings";
import {cabinetWallpapers} from "./x360Cabinet";
import {avatarLibraryStatus,installAvatarLibrary,avatarRendererMode,refreshAvatarRendererMode,setAvatarRendererMode} from './x360AvatarSettings';
import {consoleArtworkItems} from './consoleArtwork';
import { saverOptions, updateSaver, addSaverMedia, previewSaver } from "./themeScreensavers";
import { achievementPopupStatus, achievementPopupsBlocked, previewAchievementPopup } from "./achievementPopups";
import {customProfilePicture,setProfilePicture,uploadProfilePicture} from "./profilePicture";
import { importPs4Downloads } from "./ps4Imports";
// Shared settings tree for themed Home and contextual menus.
import { openDestination } from "./destinations";
import { musicPlaybackItems } from "./musicPlayer";
import { protonDbEnabled, protonDbThemeKey } from "./badges";
import { setStyle, style, StyleOption, THEME_STYLES } from "./engine/themeStyles";
import type { MenuItem } from "./common";
import { collectionMenu } from "./common";
import { openMarketplace } from "./marketplaceState";
import { consoleThemeIds, hubThemeName } from "./hubStyles";
import { deleteCurrentTheme } from "./themeActions";
import { openSteam } from "./library";
import { CASE_THEMES } from "./CaseArt";
import { MONTH_NAMES, PS3_MONTHS } from "./color";
import { cleanN3dsLayout, N3DS_LAYOUT, N3DS_SLOTS, storeSectionOn } from "./settings";
import { themeCustomizationEnabled, setThemeCustomization, setSharedOption, FOOTER_MODES, FX_DEFAULT, getRawSettings, StandardKey, getSettings, pspFile, resetAllSettings, resetThemeSettings, Settings, SMOOTH_LEVELS, updateDial, DialMotion, themeFx, ThemeFx, ThemeId, THEMES, TITLE_MODES, updateSettings, updateThemeFx, updateVita, VITA_LOOKS, X360_STYLES } from "./settings";
import { listWallpapers, refreshPacks } from "./steam";
import { cachedP3tSkin, cachedPspSkin, installMusicDecoder, listSkins, loadPspSkin, loadVitaSkin, musicDecoderStatus } from "./skins";
import { ART_EDGES, BUBBLE_STYLES } from "./themes/vitaBubble";
import { xmbFxKey } from "./themes/Xmb";
import { resourcesChanged } from "./marketplaceState";
import { playBootIntro } from "./bootIntro";
import { activeTheme, allIcons, allThemes } from "./engine/registry";
import { ICON_SPOTS } from "./engine/manifest";
import { customizeControls, nameOf, refreshCustomizeLists, SlotControl } from "./customize";
import { layoutCaps } from "./engine/assets";
import { PAGES } from "./engine/pages";
import { importSwitchResources, importSwitchThemeFile, listSwitchThemes, switchFxKey } from "./switchThemes";
import { listWiiuThemes, importWiiuFiles } from "./wiiuThemes";
import { applyPreset, currentLook, currentPresetId, getPresets, presetGroups } from "./presets";
import { playSound } from "./steam";

// the themed home registers how it opens this menu (over the current theme)
let opener: (() => void) | null = null;
export const setThemeSettingsOpener = (f: (() => void) | null) => { opener = f; };
export const openThemeSettings = () => opener?.();

// lists read from the Deck (theme files, wallpapers): refreshed in the background, used by the menu
const listStartupSplashes = callable<[], string[]>("list_startup_splashes");
const lists = { steamWalls: [] as string[], splashes: [] as string[], p3t: [] as string[], psp: [] as string[], vita: [] as string[], x360: [] as string[], x360pics: [] as string[], x360names: {} as Record<string, string>, xbox: [] as string[], wii: [] as string[], n3ds: [] as string[], walls: [] as string[], wiiu: [] as string[], decoderNeeded: false, switch: [] as { id: string; name: string; author: string; screens: string[] }[] };
export function refreshThemeLists() {
  void refreshIntroVideos().catch(()=>{});
  listStartupSplashes().then(files => { lists.splashes = files ?? []; }).catch(() => {});
  listSkins().then((r) => { if (r) Object.assign(lists, { p3t: r.p3t ?? [], psp: r.psp ?? [], vita: r.vita ?? [], x360: r.x360 ?? [], x360pics: r.x360pics ?? [], x360names: r.x360names ?? {}, xbox: r.xbox ?? [], wii: r.wii ?? [], n3ds: r.n3ds ?? [] }); }).catch(() => {});
  listSwitchThemes().then((r) => { lists.switch = r?.themes ?? []; }).catch(() => {});
  listWiiuThemes().then((r) => { lists.wiiu = r?.themes ?? []; }).catch(() => {});
  listWallpapers().then((r) => { lists.walls = r?.files ?? []; lists.steamWalls = r?.files ?? []; }).catch(() => {});
  refreshPacks().catch(() => {});
  refreshCustomizeLists();
  const v = getSettings().vita.skin;
  if(getSettings().theme==='x360'&&!avatarRendererMode())void refreshAvatarRendererMode().catch(()=>{});
  lists.decoderNeeded = false;
  if (v)
    Promise.all([loadVitaSkin(v), musicDecoderStatus().catch(() => ({ installed: false, version: "" }))])
      .then(([skin, dec]) => { lists.decoderNeeded = !!skin?.musicNeedsDecoder && !dec.installed; })
      .catch(() => {});
  if (pspFile(getSettings())) loadPspSkin(pspFile(getSettings())).catch(() => {});
}

// ── item helpers: labels and ticks are getters, so an open menu shows changes at once ──
const S = () => getSettings();
function toggle(label: string, get: () => boolean, set: (v: boolean) => void, disabled?: () => boolean): MenuItem {
  return { label, get checked() { return get(); }, get disabled() { return disabled?.() ?? false; }, keepOpen: true, action: () => set(!get()) } as MenuItem;
}
function choice<T>(label: string, options: { id: T; name: string }[], get: () => T, set: (v: T) => void, disabled?: () => boolean, note?: string): MenuItem {
  return {
    get label() { return `${label}: ${options.find((o) => o.id === get())?.name ?? "—"}`; },
    get value() { return options.find(o=>o.id===get())?.name ?? String(get()??'—'); },
    get disabled() { return disabled?.() ?? false; },
    sub: () => [...options.map((o) => ({ label: o.name, get checked() { return get() === o.id; }, afterAction:"back", action: () => set(o.id) }) as MenuItem), ...(note ? [{ label: note, disabled: true } as MenuItem] : [])],
  } as MenuItem;
}
function avatarRendererSetting():MenuItem {
  const row=choice('Avatar renderer', [{id:'auto',name:'Stock avatars (when installed)'},{id:'legacy',name:'Legacy avatars'}] as const,
      avatarRendererMode, next=>{
        if(!next)return;
        void setAvatarRendererMode(next).then(status=>{
          if(status&&next==='auto'&&!status.ready)toaster.toast({title:'Stock avatars selected',body:'Choose Download and use stock avatars in Avatar renderer.'});
        }).catch(error=>toaster.toast({title:'Could not change the Xbox avatar renderer',body:String(error)}));
      },undefined,'Applies to Xbox 360 dashboards with avatars. Changing the renderer keeps your saved avatar.');
  const choices=row.sub!;
  row.sub=()=>{
    const status=avatarLibraryStatus();
    const items=choices();
    if(!status||status.ready)return items;
    items.splice(2,0,{
      get label(){
        const current=avatarLibraryStatus()??status;
        if(current.ready)return 'Stock avatar library installed';
        if(current.installing)return `Downloading avatars · ${current.completed??0} / ${current.total??73}`;
        return current.canInstall===false?'Legacy avatars in use · 7 GiB free required':'Download and use stock avatars (3.05 GiB · 7 GiB free required)';
      },
      get disabled(){
        const current=avatarLibraryStatus()??status;
        return !!(current.ready||current.installing||current.canInstall===false);
      },
      keepOpen:true,action:()=>{
        void installAvatarLibrary().then(result=>toaster.toast({title:'Stock avatars',body:result.ready?'Avatar library installed.':'Downloading in the background.'}))
          .catch(error=>toaster.toast({title:'Avatar download failed',body:String(error)}));
      }
    });
    if(status.error)items.splice(3,0,{label:status.error,disabled:true});
    return items;
  };
  return row;
}

function numericSetting(label:string,min:number,max:number,step:number,get:()=>number,set:(value:number)=>void,unit=""):MenuItem {
  const row=choice(label,Array.from({length:Math.round((max-min)/step)+1},(_,i)=>({id:min+i*step,name:String(min+i*step)+unit})),get,set);
  Object.defineProperty(row,"value",{get:()=>String(get())+unit});
  row.control={kind:"slider",min,max,step,get,set};return row;
}
function textSetting(label:string,get:()=>string,set:(value:string)=>void):MenuItem {
  return {label,control:{kind:"text",get,set},get value(){return get()||"Steam default";}};
}
/** Quick Access and themed global Audio share these definitions and exact saved values. */
export function globalAudioItems():MenuItem[] {
  const sound=numericSetting("Sound volume",0,100,5,()=>getRawSettings().sfxVolume,v=>updateSettings({sfxVolume:v}),"%");
  const music=numericSetting("Music volume",0,100,5,()=>getRawSettings().musicVolume,v=>updateSettings({musicVolume:v}),"%");
  return [
    toggle("Background music",()=>S().backgroundMusic!==false,v=>updateSettings({backgroundMusic:v})),
    toggle("Navigation sounds",()=>getRawSettings().sounds,v=>updateSettings({sounds:v})),sound,music,
  ].map(item=>{item.scope="All themes";return item;});
}
const onOff = (label: string, get: () => boolean, set: (v: boolean) => void) => choice(label, [{ id: true, name: "On" }, { id: false, name: "Off" }], get, set);
const pct = (values: number[], console?: number) => values.map((v) => ({ id: v, name: `${v}%${v === console ? " · console" : v === 100 && console === undefined ? " · as drawn" : ""}` }));
const group = (label: string, items: () => MenuItem[]): MenuItem => ({ label, sub: items });
const confirmSetting = (label:string, run:()=>void):MenuItem => group(label,()=>[
  {label:"Confirm: "+label,afterAction:"back",action:run},
  {label:"Cancel",afterAction:"back",action:()=>{}},
]);
function categorized(item:MenuItem, settingsCategory:MenuItem["settingsCategory"]):MenuItem {
  return Object.defineProperty(item,"settingsCategory",{value:settingsCategory,configurable:true});
}

const fileName = (n: string) => n.replace(/\.(p3t|ptf|ctf|zip)$/i, "");

/** Tunings of an imported theme file (icons, wallpapers, glow, …), saved for that file only. */
function fxItems(key: string, kind: "vita" | "psp" | "ps3", hasFile: boolean): MenuItem[] {
  const fx = () => themeFx(S(), key);
  const set = (p: Partial<ThemeFx>) => updateThemeFx(key, p);
  const tg = (label: string, k: keyof ThemeFx, dis?: () => boolean) => toggle(label, () => !!fx()[k], (v) => set({ [k]: v } as any), dis);
  const ch = (label: string, k: keyof ThemeFx, opts: { id: number; name: string }[], dis?: () => boolean) => choice(label, opts, () => fx()[k] as number, (v) => set({ [k]: v } as any), dis);
  const out: MenuItem[] = [];
  if (kind === "psp" || kind === "ps3") {
    out.push(group("Brightness", () => [
      ch("Background", "bgLevel", pct([50, 75, 100, 125, 150])),
      ...(kind === "psp" ? [
        ch("Unselected text", "textLevel", pct([20, 30, 42, 60, 80, 100], 42)),
        ch("Unselected list icons", "iconLevel", pct([40, 60, 80, 100], 100)),
        ch("Unselected category icons", "catLevel", pct([40, 55, 70, 85, 100], 70)),
      ] : [
        ch("Unselected rows", "textLevel", pct([40, 55, 66, 78, 90, 100], 78)),
        ch("Unselected row icons (extra)", "iconLevel", pct([40, 60, 80, 100], 100)),
        ch("Unselected category icons", "catLevel", pct([40, 58, 70, 85, 100], 58)),
      ]),
    ]));
  }
  if (!hasFile) return out;
  out.push(tg("Theme icons", "icons"));
  if (kind === "vita") {
    out.push(
      ch("Theme icon edges", "smooth", SMOOTH_LEVELS, () => !fx().icons),
      ch("Theme icon shadow", "shadow", pct([0, 50, 100, 150, 200]), () => !fx().icons),
      tg("Theme wallpapers", "background"),
      tg("Theme label colours", "labels"),
    );
    return out;
  }
  out.push(
    tg(kind === "ps3" ? "Theme backgrounds / slideshow" : "Theme wallpaper", "background"),
    tg(kind === "ps3" ? "Theme pictures (notification box)" : "Theme pictures (folder, loading, battery…)", "visuals"),
  );
  if (kind === "psp")
    out.push(
      tg("Theme wave", "wave", () => !fx().background),
      ch("Wave brightness", "waveLevel", pct([0, 50, 100, 150, 200]), () => !fx().background || !fx().wave),
      tg("Background animation", "sceneAnim", () => !fx().background),
      tg("Theme font", "font"),
      tg("Theme text (colours, clock place)", "labels"),
      ch("Category words size", "wordLevel", [50, 75, 100, 125, 150, 175, 200, 250].map((v) => ({ id: v, name: `${v}%${v === 100 ? " · fit" : ""}` }))),
    );
  if (kind === "ps3")
    out.push(
      tg("Theme colour (the .p3t's XMB colour)", "labels"),
      tg("Theme font style (the .p3t's choice of the PS3's 4 styles)", "font"),
      tg("Dynamic theme scene (3D + animation; off = slideshow)", "sceneAnim", () => !fx().background),
      tg("Theme sounds (used while Sound effects is Automatic)", "sounds"),
    );
  out.push(group("Focus glow", () => [
    ch("Categories", "glowCat", pct([0, 50, 100, 150, 200])),
    ch("Items", "glowItem", pct([0, 50, 100, 150, 200])),
    tg("Glow pulse", "glowPulse", () => !fx().glowCat && !fx().glowItem),
  ]));
  if (kind === "ps3")
    out.push(group("Slideshow", () => [
      ch("Seconds per picture", "slideSec", [4, 6, 9, 12, 20, 30, 60].map((v) => ({ id: v, name: `${v} s${v === FX_DEFAULT.slideSec ? " · default" : ""}` })), () => !fx().background),
      ch("Crossfade", "fadeMs", [300, 800, 1200, 1800, 2500, 4000].map((v) => ({ id: v, name: `${v / 1000} s` })), () => !fx().background),
      toggle("Slideshow pan and zoom", () => fx().kenBurns ?? !cachedP3tSkin(S().xmb.p3t)?.staticSlides, (v) => set({ kenBurns: v }), () => !fx().background),
    ]));
  return out;
}

/** Boot intro and game-start clip of a PSP theme file: one of each in use, kept while other themes are active. */
export function pspClipItems(file: string): MenuItem[] {
  const skin = cachedPspSkin(file);
  const which = (k: "bootIntro" | "gameBoot", has: boolean | undefined, name: string, desc: string): MenuItem => ({
    get label() {
      const cur = S()[k];
      return `${name}: ${!cur ? "Off" : cur === file ? "This theme" : fileName(cur)}`;
    },
    sub: () => [
      { label: `Use this theme's ${desc}${has === false ? " (it has none)" : ""}`, get checked() { return S()[k] === file; }, disabled: !file || has === false, action: () => updateSettings({ [k]: file } as Partial<Settings>) },
      ...(S()[k] && S()[k] !== file ? [{ label: `Keep ${fileName(S()[k])}'s ${desc}`, checked: true, action: () => {} }] : []),
      { label: "Off", get checked() { return !S()[k]; }, action: () => updateSettings({ [k]: "" } as Partial<Settings>) },
      ...(k === "bootIntro" && S().bootIntro ? [{ label: "Play the intro now", afterAction:"close" as const, action: () => playBootIntro() }] : []),
    ] as MenuItem[],
  }) as MenuItem;
  const snd = skin?.bootSound ?? {};
  const soundNote: MenuItem = {
    label: `Boot sounds: ${[snd.coldboot && "intro", snd.gameboot && "game start"].filter(Boolean).join(" + ") || "none"}`,
    sub: () => [
      { label: `Put ${fileName(file) || "<theme>"}.coldboot.ogg / .gameboot.ogg next to the theme file`, disabled: true },
      { label: "(or coldboot.ogg / gameboot.ogg for every theme; mp3, wav, at3 work too)", disabled: true },
      ...(skin?.bootSoundNeedsDecoder ? [{ label: "Download the music decoder (for .at3 sounds)", action: () => { installMusicDecoder().then(() => resourcesChanged()).catch(() => {}); } }] : []),
      { label: "Rescan", action: () => resourcesChanged() },
    ] as MenuItem[],
  };
  return [
    which("bootIntro", skin ? !!skin.intro : undefined, "Boot intro", "intro"),
    which("gameBoot", skin ? !!(skin.gameboot || snd.gameboot) : undefined, "Game start video", "game start video"),
    ...(file ? [soundNote] : []),
  ];
}

function vitaItems(part: "file" | "look"): MenuItem[] {
  const v = () => S().vita;
  const key = () => `vita:${v().skin}`;
  if (part === "file") return [
    choice("Custom Vita theme", [{ id: "", name: "Built-in appearance" }, ...lists.vita.map((n) => ({ id: n, name: fileName(n) }))], () => v().skin, (x) => updateVita({ skin: x })),
    ...(v().skin ? [group("Theme file effects", () => fxItems(key(), "vita", true))] : []),
    ...(lists.decoderNeeded ? [{
      label: "Download music decoder (vgmstream, 3.4 MB)",
      action: () => { installMusicDecoder().then((r) => { if (r.installed) { lists.decoderNeeded = false; resourcesChanged(); refreshPacks(); } }).catch(() => {}); },
    }] : []),
  ];
  const bubbles = () => [
      toggle("System bubbles", () => v().systemBubbles, (x) => updateVita({ systemBubbles: x })),
      toggle("Collections as folders", () => v().collectionFolders, (x) => updateVita({ collectionFolders: x })),
      choice("Bubble art", [{ id: "portrait", name: "Cover art" }, { id: "landscape", name: "Header art" }, { id: "icon", name: "Square game icons · cover fallback" }], () => v().art, (x) => updateVita({ art: x as any })),
      choice("Bubble style", BUBBLE_STYLES, () => v().bubbleStyle, (x) => updateVita({ bubbleStyle: x as any })),
      choice("Cover edge", ART_EDGES, () => v().artEdge, (x) => updateVita({ artEdge: x as any })),
      choice("System icons", [{ id: "image", name: "Vita bubble images" }, { id: "live", name: "Live glass" }], () => v().stockIcons, (x) => updateVita({ stockIcons: x as any })),
      choice("Focus highlight", [{ id: "vita", name: "Vita glow (soft)" }, { id: "ring", name: "Ring" }, { id: "none", name: "None (grow only)" }], () => v().focus, (x) => updateVita({ focus: x as any })),
      toggle("3D bubbles", () => v().motion, (x) => updateVita({ motion: x })),
      choice("Bubble sway", [{ id: "off", name: "Off" }, { id: "gentle", name: "Gentle" }, { id: "lively", name: "Lively" }], () => v().sway, (x) => updateVita({ sway: x as any })),
      toggle("Gyro", () => v().gyro, (x) => updateVita({ gyro: x }), () => !v().motion),
      toggle("Touch controls", () => v().touch, (x) => updateVita({ touch: x })),
      { label: "Reset bubble arrangement", sub: () => [{ label: `Put every bubble back in order (${v().folders.length} folder(s) stay)`, action: () => updateVita({ order: [] }) }, { label: "Keep arrangement", action: () => {} }] },
    ] as MenuItem[];
  return [
    categorized(group("Folders and arrangement",()=>bubbles().filter(item=>["System bubbles","Collections as folders","Reset bubble arrangement"].includes(item.label))),"games"),
    categorized(group("Bubble artwork and focus",()=>bubbles().filter(item=>["Bubble art","Bubble style","Cover edge","System icons","Focus highlight"].includes(item.label.split(":")[0]))),"games"),
    group("Motion and input",()=>bubbles().filter(item=>["3D bubbles","Bubble sway","Gyro","Touch controls"].includes(item.label.split(":")[0]))),
    // the colour look is a look of its own (PS Vita · Default / Sakura): picking it shows that look's preset
    choice("Colour look", VITA_LOOKS, () => v().look, (x) => showLook(x === "sakura" ? "vita-look:sakura" : "vita")),
    choice("Lock screen", [{ id: "off", name: "Off" }, { id: "wake", name: "After sleep" }, { id: "always", name: "After sleep and at start" }], () => v().lock, (x) => updateVita({ lock: x as any })),
  ];
}
/** Show a look (its preset in use is kept): the default preset of `look`. */
function showLook(look: string) {
  const p = getPresets().find((x) => x.id === look);
  if (p && currentLook() !== look) applyPreset(p);
}

function xmbItems(variant: "ps3" | "psp", part: "file" | "look"): MenuItem[] {
  const x = () => S().xmb;
  const setX = (p: Partial<Settings["xmb"]>) => updateSettings((s) => ({ xmb: { ...s.xmb, ...p } }));
  const file = () => (variant === "psp" ? pspFile(S()) : x().p3t);
  const files = variant === "psp" ? lists.psp : lists.p3t;
  const noneChoices = [{ id: "", name: "Built-in wave" }];
  const months = [{ id: -1, name: "By month (original)" }, ...MONTH_NAMES.map((m, i) => ({ id: i, name: m }))];
  if (part === "file") return [
    choice(variant === "psp" ? "PSP theme (.ptf / .ctf)" : "PS3 theme (.p3t)", [...noneChoices, ...files.map((n) => ({ id: n, name: fileName(n) }))], () => (variant === "psp" ? x().psp : x().p3t), (v) => {
      setX(variant === "psp" ? { psp: v } : { p3t: v });
      if (variant === "psp" && pspFile(S())) loadPspSkin(pspFile(S())).catch(() => {});
    }),
    ...(file() ? [group("Theme file effects", () => fxItems(xmbFxKey(S(), variant), variant, true).slice(1))] : []),

  ];
  return [
    group("Brightness", () => (fxItems(xmbFxKey(S(), variant), variant, false)[0] as any).sub()),
    choice("Background colour", months, () => (variant === "ps3" ? x().ps3Color : x().pspColor), (v) => setX(variant === "ps3" ? { ps3Color: v } : { pspColor: v })),
    ...(variant === "psp" ? [choice("PSP size", [{ id: "auto" as const, name: "Auto (console size with a theme file)" }, { id: "console" as const, name: "Console proportions" }, { id: "compact" as const, name: "Compact" }], () => x().pspSize, (v) => setX({ pspSize: v, pspAccurate: v === "console" }))] : []),
  ];
}

const X360_NOTE = "Put theme / gamer picture packages or FSD/Aurora .xzp skins, ZIP collections, extracted skin folders and Aurora .cfljson layouts in skins/x360, then reopen this menu. XZP imports artwork; .cfljson imports coverflow transforms. Original console scene menus are not yet reproduced.";
const x360Title = (n: string) => (lists.x360names[n] && lists.x360names[n] !== n ? `${lists.x360names[n]} (${n.length > 16 ? n.slice(0, 8) + "…" : n})` : n);
/** Xbox 360 theme files (STFS packages in skins/x360) and gamer pictures. */
function x360FileItems(): MenuItem[] {
  const x = () => S().x360;
  const setX = (p: Partial<Settings["x360"]>) => updateSettings((s) => ({ x360: { ...s.x360, ...p } }));
  const key = () => `x360:${x().skin ?? ""}`;
  const fx = () => themeFx(S(), key());
  const tg = (label: string, k: keyof ThemeFx) => toggle(label, () => !!fx()[k], (v) => updateThemeFx(key(), { [k]: v } as any));
  const none = (n: string) => [{ id: "", name: n }];
  return [
    choice("Cabinet wallpaper (Kinect)", [{id:"",name:"None"},...cabinetWallpapers.map(item=>({id:item.id,name:item.name}))],()=>x().cabinetWallpaper??"",v=>setX({cabinetWallpaper:v}),undefined,"Emphatic’s cabinet wallpapers. Downloaded on selection and fitted to the Kinect dashboard’s 16:9 canvas; cached locally for offline use."),
    choice("Imported cover case", [{id:'XboxCase',name:'Xbox'},{id:'DVDCase',name:'DVD'},{id:'KinectCase',name:'Kinect'},{id:'ArcadeCase',name:'Arcade'},{id:'IndieCase',name:'Indie'},{id:'FavoriteCase',name:'Favorite'},{id:'GreenCase',name:'FSD green'},{id:'BlankGreenCase',name:'FSD blank green'},{id:'FullCase',name:'FSD full case'},{id:'OrangeCase',name:'FSD orange'},{id:'PurpleCase',name:'FSD purple'},{id:'SilverCase',name:'FSD silver'}],()=>x().caseTexture??'XboxCase',v=>setX({caseTexture:v}),undefined,"Uses the case texture supplied by the imported skin when available."),
    {label:"Download / retry Xbox audio decoder (vgmstream)",action:()=>{void installMusicDecoder().then(result=>{if(!result.installed)throw new Error(result.error??'Decoder unavailable');resourcesChanged();toaster.toast({title:'Xbox audio decoder ready',body:'Imported skin audio will be decoded on the next load.'})}).catch(error=>toaster.toast({title:'Xbox audio decoder failed',body:String(error)}))}},
    toggle("Imported Xbox theme music",()=>getSettings().music.x360!==false,v=>updateSettings(s=>({music:{...s.music,x360:v}}))),
    choice("Aurora game view",[{id:'cases',name:'Cases'},{id:'discs',name:'Discs'}],()=>x().auroraGameView??'cases',v=>setX({auroraGameView:v as 'cases'|'discs'})),
    choice("Aurora cover frame",[{id:'xbox360',name:'Xbox 360 (external artwork)'},{id:'steam',name:'Steam'}],()=>x().auroraCoverFrame??'xbox360',v=>setX({auroraCoverFrame:v as 'xbox360'|'steam'}),undefined,"The Xbox frame uses the separate template asset. Steam is also used while that artwork is unavailable."),
    choice("Aurora coverflow layout", [...none("Built-in / skin default"), ...lists.x360.filter(n=>n.toLowerCase().endsWith('.cfljson')).map(n=>({id:n,name:x360Title(n)}))],()=>x().coverflow??"",v=>setX({coverflow:v}),undefined,"A .cfljson layout controls the cover positions, camera and layout modes independently of the skin."),
    choice("Xbox 360 theme file", [...none("None"), ...lists.x360.map((n) => ({ id: n, name: x360Title(n) }))], () => x().skin ?? "", (v) => setX({ skin: v }), undefined, X360_NOTE),
    ...(x().skin ? [toggle("Imported skin layout (experimental)",()=>x().importedLayout!==false,v=>setX({importedLayout:v})),toggle("Show avatar in Aurora",()=>x().auroraAvatar===true,v=>setX({auroraAvatar:v})),toggle("Imported skin weather (approximate IP location)",()=>x().weather===true,v=>setX({weather:v})),group("Theme file effects", () => [
      tg("Theme wallpaper (Metro, NXE, Kinect)", "background"),
      tg("Theme colour (Metro tiles)", "labels"),
    ])] : []),
    choice("Gamer picture file", [...none("None"), ...lists.x360pics.map((n) => ({ id: n, name: x360Title(n) }))], () => x().gamerpic ?? "", (v) => setX({ gamerpic: v }), undefined, X360_NOTE),
  ];
}

/** Original Xbox skins (UnleashX / XBMC folders or .zip files in skins/xbox). */
function xboxFileItems(): MenuItem[] {
  const file = () => S().xboxSkin ?? "";
  const key = () => `xbox:${file()}`;
  const fx = () => themeFx(S(), key());
  const tg = (label: string, k: keyof ThemeFx) => toggle(label, () => !!fx()[k], (v) => updateThemeFx(key(), { [k]: v } as any));
  return [
    choice("Xbox skin file", [{ id: "", name: "Built-in appearance" }, ...lists.xbox.map((n) => ({ id: n, name: n }))], file, (v) => updateSettings(() => ({ xboxSkin: v })), undefined, "Put UnleashX / XBMC skin folders or .zip files in the skins/xbox folder, then reopen this menu"),
    ...(file() ? [group("Skin file effects", () => [
      tg("Skin wallpaper", "background"),
      tg("Imported skin layout", "icons"),
      tg("Skin text colour", "labels"),
    ])] : []),
  ];
}

/** Wii System Menu themes (.mym / .csm files in skins/wii). */
function wiiFileItems(): MenuItem[] {
  const file = () => S().wiiSkin ?? "";
  const key = () => `wii:${file()}`;
  const fx = () => themeFx(S(), key());
  const tg = (label: string, k: keyof ThemeFx) => toggle(label, () => !!fx()[k], (v) => updateThemeFx(key(), { [k]: v } as any));
  return [
    choice("Wii theme file (.mym / .csm)", [{ id: "", name: "Built-in appearance" }, ...lists.wii.map((n) => ({ id: n, name: n }))], file, (v) => updateSettings(() => ({ wiiSkin: v })), undefined, "Put your own .mym / .csm theme files in the skins/wii folder, then reopen this menu"),
    ...(file() ? [group("Theme file effects", () => [
      tg("Theme wallpaper", "background"),
      tg("Theme pointer hand", "icons"),
    ])] : []),
  ];
}

/** Nintendo 3DS HOME: the theme file (a .zip, folder or body_LZ.bin in skins/3ds), which of its parts to show, and the cursor. */
function n3dsItems(part: "file" | "look"): MenuItem[] {
  const n3l = () => cleanN3dsLayout(S().n3dsLayout);
  const file = () => S().n3dsSkin ?? "";
  const key = () => `n3ds:${file()}`;
  const fx = () => themeFx(S(), key());
  const tg = (label: string, k: keyof ThemeFx) => toggle(label, () => (k === "scroll" ? fx().scroll !== false : !!fx()[k]), (v) => updateThemeFx(key(), { [k]: v } as Partial<ThemeFx>), () => !file());
  if (part === "file") return [
    choice("3DS theme file", [{ id: "", name: "Built-in HOME appearance" }, ...lists.n3ds.map((n) => ({ id: n, name: n }))], file, (v) => updateSettings({ n3dsSkin: v }), undefined, "Put 3DS themes (.zip, folder or body_LZ.bin) in the skins/3ds folder, then reopen this menu"),
    group("Theme file parts", () => [
      tg("Theme wallpapers (top and bottom screen)", "background"),
      tg("Scrolling wallpapers move with the page", "scroll"),
      tg("Theme cursor, folder and text colours", "labels"),
      tg("Theme folder and icon-frame pictures", "icons"),
      tg("Theme sound effects", "sounds"),
    ]),
  ];
  return [
    choice("Top screen", [{ id: "show", name: "Show (both screens)" }, { id: "hide", name: "Hide (bottom screen fills the display)" }, { id: "split", name: "Split full screen" }], () => S().n3dsTop ?? "show", (v) => updateSettings({ n3dsTop: v as "show" | "hide" | "split" })),
    choice("Cursor", [{ id: "3ds", name: "3DS cursor (bobbing corners)" }, { id: "simple", name: "Simple focus frame" }], () => S().n3dsCursor ?? "3ds", (v) => updateSettings({ n3dsCursor: v as "3ds" | "simple" })),
    choice("Side arrows", [{ id: "show", name: "Show" }, { id: "hide", name: "Hide (L1 / R1 and swipes still turn pages)" }], () => S().n3dsArrows ?? "show", (v) => updateSettings({ n3dsArrows: v as "show" | "hide" })),
    choice("Scroll bar", [{ id: "show", name: "Show" }, { id: "hide", name: "Hide" }], () => S().n3dsHandle ?? "show", (v) => updateSettings({ n3dsHandle: v as "show" | "hide" })),
    choice("Grid size", [1, 2, 3, 4, 5, 6].map((r) => ({ id: r, name: `${r} row${r > 1 ? "s" : ""} (${Math.ceil(N3DS_SLOTS / r)} columns)` })), () => n3l().rows, (v) => updateSettings({ n3dsLayout: { ...n3l(), rows: v } })),
    toggle("Steam collections as folders", () => n3l().collections, (v) => updateSettings({ n3dsLayout: { ...n3l(), collections: v } })),
    confirmSetting("Reset home layout (folders, badges, icon places)", () => updateSettings({ n3dsLayout: { ...N3DS_LAYOUT, rows: n3l().rows, slots: {}, folders: [] } })),
  ];
}

/** Switch: which .nxtheme set to use, and which of its parts to show. */
function switchItems(): MenuItem[] {
  const file = () => S().switchTheme ?? "";
  const key = () => switchFxKey(file());
  const fx = () => themeFx(S(), key());
  const part = (label: string, k: "background" | "icons" | "visuals"): MenuItem =>
    toggle(label, () => !!fx()[k], (v) => updateThemeFx(key(), { [k]: v } as Partial<ThemeFx>), () => !file());
  return [
    { label: "Import console theme (.nxtheme / pack ZIP)", action: () => void importSwitchThemeFile() },
    { label: "Import menu resources / fonts", action: () => void importSwitchResources() },
    choice("Switch theme", [{ id: "", name: "Built-in appearance" }, ...lists.switch.map((t) => ({ id: t.id, name: t.name + (t.author ? ` · ${t.author}` : "") }))], file, (v) => updateSettings({ switchTheme: v }), undefined, "Put .nxtheme files in skins/switch (Switch theme folder)"),
    group("Theme parts", () => [
      part("Theme wallpaper", "background"),
      part("Theme round-button pictures", "icons"),
      part("All Software, Settings and Lock screen visuals", "visuals"),
    ]),
  ];
}

/** The console theme file of the look and its effects (Customize → Theme file). */
function themeFileItems(th: ThemeId): MenuItem[] {
  if (th === "ps4") {
    const file = () => S().ps4Skin ?? "";
    const part = (label: string, key: "background" | "icons" | "labels" | "sounds" | "sceneAnim") => toggle(label, () => themeFx(S(), `ps4:${file()}`)[key], (value) => updateThemeFx(`ps4:${file()}`, { [key]: value }), () => !file());
    return [
      { label: "Import PS4 themes from Downloads", action: importPs4Downloads },
      ...customizeControls().filter((control) => control.id === "file").map((control) => choice(control.label, [...(control.special ?? []), ...control.groups.flatMap((group) => group.items.map((item) => ({ id: item.ref, name: item.name })))], control.get, control.set, undefined, "Put extracted PS4 theme folders, ZIPs or RARs in skins/ps4, then rescan theme files")),
      part("Theme backgrounds", "background"), part("Theme animation", "sceneAnim"), part("Theme icons", "icons"), part("Theme colours", "labels"), part("Theme sound effects", "sounds"),
    ];
  }
  if (th === "vita") return vitaItems("file");
  if (th === "ps3" || th === "psp") return xmbItems(th, "file");
  if (th === "xbox") return xboxFileItems();
  if (th === "wii") return wiiFileItems();
  if (th === "x360") return x360FileItems();
  if (th === "switch") return switchItems();
  if (th === "n3ds") return n3dsItems("file");
  if (th === "wiiu") return [
    {label:"Import Wii U theme/menu files",action:()=>void importWiiuFiles()},
    choice("Wii U theme file", [{ id: "", name: "Built-in appearance" }, ...lists.wiiu.map((n) => ({ id: n, name: n.replace(/\.utheme$/i, "") }))], () => S().wiiuTheme ?? "", (v) => updateSettings({ wiiuTheme: v }), undefined, "Put .utheme files (Themezer / Theme Café) in the skins/wiiu folder, or in Downloads, then reopen this menu"),
    ...(S().wiiuTheme ? [group("Theme file effects", () => {
      const key = `wiiu:${S().wiiuTheme ?? ""}`;
      const tg = (label: string, k: "background" | "icons" | "sounds") => toggle(label, () => !!themeFx(S(), key)[k], (v) => updateThemeFx(key, { [k]: v }));
      return [tg("Theme backgrounds and boot picture", "background"), tg("Theme icons and buttons", "icons"), tg("Theme sound effects", "sounds")];
    })] : []),
  ];
  return [];
}

/** The look's own options (Customize → Look options): what only this look has. */
function lookOptionItems(th: ThemeId): MenuItem[] {
  const items: MenuItem[] = consoleArtworkItems(th).filter(item=>item.label==="Fallback icon style");
  if(th==="santa-express")items.push(toggle("Show game title",()=> (S().frameData["santa-express"] as {showGameTitle?:boolean}|undefined)?.showGameTitle===true,
    visible=>updateSettings(p=>({frameData:{...p.frameData,"santa-express":{...(p.frameData["santa-express"] as Record<string,unknown>??{}),showGameTitle:visible}}}))));
  if (th === "vita") items.push(...vitaItems("look"));
  if (th === "ps3" || th === "psp") items.push(...xmbItems(th, "look"));
  if (th === "x360") items.push(
    // each dashboard era is a look of its own: picking one shows that look's preset
    choice("Dashboard", X360_STYLES, () => S().x360.style, (v) => showLook(`x360:${v}`)),
    avatarRendererSetting(),
    ...(S().x360.style==='nxe'?[toggle("Theme Hub corner logo", () => S().x360.showThemeHubLogo!==false, (v) => updateSettings(p => ({x360:{...p.x360,showThemeHubLogo:v}})))]:[]),
  );
  if (th === "castle" || th === "republic") items.push(onOff("Video background", () => S().videoBackgrounds[th] !== false, (v) => updateSettings((p) => ({ videoBackgrounds: { ...p.videoBackgrounds, [th]: v } }))));
  if (th === "castle") items.push(
    choice("Top-right display", [{ id: false, name: "Deck status" }, { id: true, name: "Weather · auto location · °C" }], () => S().castleWeather, (v) => updateSettings({ castleWeather: v })),
    choice("Window presentation", [{ id: "replace", name: "Replace home panels" }, { id: "layered", name: "Layered glass windows" }], () => S().castleWindows, (v) => updateSettings({ castleWindows: v as "replace" | "layered" })),
  );

  if(th==="wiiu")items.push(group("Plaza layout and advice",()=>[
    toggle("Plaza advice",()=>S().wiiuPlazaTips!==false,v=>updateSettings({wiiuPlazaTips:v})),
    confirmSetting("Reset Plaza layout",()=>updateSettings({wiiuPlazaPositions:{}})),
  ]));
  if (th === "wiiu") items.push(choice("Start view", [{ id: "grid", name: "Menu grid" }, { id: "plaza", name: "Wara Wara Plaza" }], () => S().wiiuView ?? "grid", (v) => updateSettings({ wiiuView: v as "grid" | "plaza" })));
  if (th === "n3ds") items.push(...n3dsItems("look"));
  if (th === "minecraft") items.push(
    onOff("Player follows focus", () => !!S().minecraftFollowFocus, (v) => updateSettings({ minecraftFollowFocus: v })),
    onOff("Wait for hand swipe", () => !!S().minecraftWaitForSwipe, (v) => updateSettings({ minecraftWaitForSwipe: v })),
  );
  if (th === "dial") {
    const d = () => S().dial;
    items.push(
      { label: "Switch animation", sub: () => ([
        ["rhombus","Hourglass → Rhombus (video)"],["rhombus-slow","Slower morph (650 ms hold)"],["rotate","Rotate"],["pulse","Pulse"],["hologram","Hologram lift"],["none","None"],
      ] as [DialMotion,string][]).map(([motion,label]) => ({label,checked:motion === "none" ? (d().motions ?? [d().motion]).filter(m=>m!=="none").length === 0 : (d().motions ?? [d().motion]).includes(motion),action:()=>{const d=getSettings().dial;const selected=d.motions ?? (d.motion === "none" ? [] : [d.motion]);updateDial({motions:motion === "none" ? [] : selected.includes(motion) ? selected.filter(m=>m!==motion) : [...selected.filter(m => motion === "rhombus" ? m !== "rhombus-slow" : motion === "rhombus-slow" ? m !== "rhombus" : true),motion]});}})) },
      choice("Dial skin", [{ id: "classic", name: "Original" }, { id: "chrome", name: "Classic chrome" }, { id: "crimson", name: "Crimson reactor" }, { id: "arctic", name: "Arctic ceramic" }], () => d().look, (v) => updateDial({ look: v as any })),
      choice("Dial activation", [{ id: "on-browse", name: "Activate when browsing" }, { id: "always", name: "Always activated" }, { id: "off", name: "Keep idle appearance" }], () => d().activation, (v) => updateDial({ activation: v as any })),
      onOff("Floating cover", () => d().floatingCover, (v) => updateDial({ floatingCover: v })),
      onOff("Hologram light", () => d().projectionLight, (v) => updateDial({ projectionLight: v })),
      onOff("Reflections", () => d().reflections, (v) => updateDial({ reflections: v })),
      choice("Dial sound effects", [{ id: "reference", name: "Sounds from your video" }, { id: "pack", name: "AudioLoader / Steam sounds" }, { id: "off", name: "Off" }], () => d().sound, (v) => updateDial({ sound: v as any })),
    );
  }
  const own = THEME_STYLES[th];
  if (own?.length) items.push(...styleItems(th, own));
  return items;
}

/** One slot of the preset in use as a menu entry: the look's own / special choices, then a sub-menu per source. */
function slotItem(c: SlotControl): MenuItem {
  const pick = (id: string, name: string): MenuItem => ({ label: name, get checked() { return c.get() === id; }, action: () => c.set(id) }) as MenuItem;
  const th = S().theme;
  const caps = layoutCaps(S());
  return {
    get label() { return `${c.label}: ${nameOf(c)}`; },
    scope:"This theme",
    sub: () => [
      ...c.special.map((o) => pick(o.id, o.name)),
      // the asset browser: every installed source that has something for this slot
      ...c.groups.map((g) => ({ label: g.source, get checked() { return g.items.some((i) => i.ref === c.get()); }, sub: () => g.items.map((i) => pick(i.ref, i.name)) }) as MenuItem),
      ...(c.more === "background" && caps?.videoBackground ? [onOff("Video playback", () => S().videoBackgrounds[th] !== false, v => updateSettings(p => ({videoBackgrounds:{...p.videoBackgrounds,[th]:v}})))] : []),
      ...(c.more === "background" && caps?.brightness ? [themeOpt("Brightness", "bgBrightness", [100, 90, 80, 70, 60, 50].map((v, i) => ({ id: v, name: i ? `−${i} (${v}%)` : "Normal" })))] : []),
      ...(c.more === "background" && caps?.tint ? [themeOpt("Colour", "tint", TINTS)] : []),
      ...(c.more === "icons" ? [group("Pick icons one by one", iconItems)] : []),
    ],
  } as MenuItem;
}
/** A standard option with this look's own value (shown in its slot, e.g. Background → Brightness). */
function themeOpt<K extends StandardKey>(label: string, key: K, options: { id: Settings[K]; name: string }[]): MenuItem {
  const row=choice(label,options,()=>S()[key],v=>setSharedOption(S().theme,key,v));
  Object.defineProperty(row,"scope",{get:()=>themeCustomizationEnabled()?"This theme only":"All themes"});
  return row;
}

/** Customize: the slots of the preset in use that its look draws (capability table), then the look's theme file,
 *  its own options, the library view and pages. */
function gameCubeSaved(settings: Settings): Record<string, unknown> {
  const data = settings.frameData.gamecube;
  return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
}
function startupItems():MenuItem[] {
  const th=S().theme;
  const items:MenuItem[]=[];
  items.push(categorized(toggle("Startup intro",()=>S().themeStartupIntros?.[S().activeTheme||th]!==false,v=>updateSettings(p=>({themeStartupIntros:{...p.themeStartupIntros,[S().activeTheme||th]:v}}))),"startup"));
  items.push(categorized(group('Startup video for this skin',introVideoItems),'startup'));
  return items.map(item=>Object.assign(item,{scope:"This theme"}));
}
export function retrovisionCassetteItems(): MenuItem[] {
  const get = () => readCassetteSettings(getRawSettings().frameData.retrovision);
  const set = <K extends keyof CassetteSettings>(key: K, value: CassetteSettings[K]) => {
    updateSettings(s=>({frameData:{...s.frameData,retrovision:{
      ...(s.frameData.retrovision as Record<string,unknown> | undefined),
      [key]:value,
    }}}));
  };
  const volumeLabels={volume:"Room volume",weatherVolume:"Weather volume",tvVolume:"TV / VCR volume",boomVol:"Boombox volume"};
  const toggleLabels={advancedWeather:"Advanced weather effects",hideFooter:"Hide footer",tapeSounds:"Cassette and case sounds"};
  return [
    ...MIX_ROWS.map(({key,max})=>numericSetting(volumeLabels[key],0,max,max===10?1:5,()=>get()[key],value=>set(key,value),max===100?"%":"")),
    ...CASSETTE_TOGGLES.map(({key})=>toggle(toggleLabels[key],()=>get()[key],value=>set(key,value))),
  ];
}
function uniqueSettingItems(): MenuItem[] {
  const th = S().theme;
  const own = lookOptionItems(th);
  if(th === "retrovision") {
    own.push(group("Settings cassette",retrovisionCassetteItems));
    own.push(group("Room interface", () => [
      { label: "Toggle desk lamp", afterAction: "close", action: () => runRoomAction("lamp") },
      { label: "Watch TV", afterAction: "close", action: () => runRoomAction("tv") },
      { label: "L2 / R2 switch themes; L1 / R1 change room angle", disabled: true },
    ]));
  }
  if(th==="paper-home"){
    own.push(group("Paper Home",()=>[
      numericSetting("Cover swing",0,200,10,()=>getPaperSettings().swing,swing=>updatePaperSettings({swing}),"%"),
      toggle("Draught",()=>getPaperSettings().breeze,breeze=>updatePaperSettings({breeze})),
      toggle("Hero print",()=>getPaperSettings().heroPrint,heroPrint=>updatePaperSettings({heroPrint})),
      toggle("Draw backgrounds in",()=>getPaperSettings().heroDraw,heroDraw=>updatePaperSettings({heroDraw})),
      toggle("Paper pages",()=>getPaperSettings().pages,pages=>updatePaperSettings({pages})),
      toggle("Paper Steam menu",()=>getPaperSettings().paperMenu,paperMenu=>updatePaperSettings({paperMenu})),
      toggle("Paper sounds",()=>getPaperSettings().sounds,sounds=>updatePaperSettings({sounds})),
      numericSetting("Paper sound volume",0,100,5,()=>getPaperSettings().volume,volume=>updatePaperSettings({volume}),"%"),
    ]));
  }
  if(th==="feisar-home"){
    const f=getFeisarSettings;
    own.push(categorized(group("Cards",()=>[
      choice("Games in row",Array.from({length:27},(_,i)=>({id:i+4,name:String(i+4)})),()=>f().cards,v=>updateFeisarSettings({cards:v})),
      choice("Cover morph",["same","swap","flip","blend"].map(id=>({id,name:id})),()=>f().cardMorph,v=>updateFeisarSettings({cardMorph:v as any})),
      choice("Card position",[{id:"ground",name:"On floor"},{id:"hover",name:"Hover"}],()=>f().cardStand,v=>updateFeisarSettings({cardStand:v as any})),
    ]),"games"),group("Hangar",()=>[
      toggle("Fold side menu",()=>f().menuFolded,v=>updateFeisarSettings({menuFolded:v})),
      toggle("Reflections",()=>f().reflections,v=>updateFeisarSettings({reflections:v})),
      toggle("Fly-by ships",()=>f().flyby,v=>updateFeisarSettings({flyby:v})),
      toggle("Airship",()=>f().airship,v=>updateFeisarSettings({airship:v})),
      toggle("60 FPS",()=>f().smooth,v=>updateFeisarSettings({smooth:v})),
    ]),categorized(group("Interface sounds",()=>[
      toggle("Enabled",()=>f().sounds,v=>updateFeisarSettings({sounds:v})),
      choice("Volume",Array.from({length:11},(_,i)=>({id:i*10,name:i*10+"%"})),()=>f().volume,v=>updateFeisarSettings({volume:v})),
    ]),"audio"));
  }
  return [...own.filter(item=>item.settingsCategory!=="files"),
    ...(nativeSettings.get(th)??[]).filter(item=>item.settingsSection==="screen"),
    ...additionalThemeItems(),
  ];
}
function customizeSections(): Record<"screen" | "games" | "audio", MenuItem[]> {
  const th=S().theme;
  const controls=customizeControls().filter(c=>c.id!=="file");
  const backgrounds = controls.filter(c=>c.id==="wallpaper" || c.id.startsWith("wallpaper:"));
  const other = controls.filter(c=>!backgrounds.includes(c));
  const caps = layoutCaps(S());
  const [clock, background, sound, games] = standardItems(th);
  const screen: MenuItem[] = [
    clock,

    group("Background",()=>[
      ...backgrounds.flatMap(c=>{const item=slotItem(c);return [{...item,get label(){return "Background source";},sub:()=>item.sub!().filter(row=>!/^Video playback:|^Brightness:|^Colour:/.test(row.label))},...item.sub!().filter(row=>/^Video playback:|^Brightness:|^Colour:/.test(row.label))];}),
      ...background.sub!().filter(item => !backgrounds.length ||
        !(caps.brightness && item.label.startsWith("Brightness:")) &&
        !(caps.tint && item.label.startsWith("Colour:")) &&
        !(caps.gameArt && item.label.startsWith("Game art behind the menu:"))),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [choice("Fit", [{id:"original",name:"Original"},{id:"extend",name:"Blurred fill"},{id:"fill",name:"Fill"}],
        () => (S().frameData[activeTheme(S())!.id] as {backgroundFit?:string}|undefined)?.backgroundFit ?? (activeTheme(S())?.id.startsWith("wiiflow-")?"fill":"original"),
        (value) => {const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown> ?? {}),backgroundFit:value}}}));}),
        choice("Artwork extension",[{id:"automatic",name:"Automatic (verified mappings)"},{id:"frame",name:"Manual: preserve frame and extend edges"},{id:"off",name:"Off"}],
          ()=>(S().frameData[activeTheme(S())!.id] as {artworkMapping?:string}|undefined)?.artworkMapping??"automatic",
          value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown>??{}),artworkMapping:value}}}));}),
        toggle("Extend interface with Fill",()=> (S().frameData[activeTheme(S())!.id] as {extendInterface?:boolean}|undefined)?.extendInterface!==false,
          value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown> ?? {}),extendInterface:value}}}));})] : []),
    ]),
    ...other.filter(c=>!["sounds","music"].includes(c.id)).map(slotItem),
    group("Startup",()=>[...startupItems(),...(th==="psp"?pspClipItems(pspFile(S())||S().bootIntro||S().gameBoot||""):[])]),
    ...(th !== "frame" ? [group("Pages", pageItems)] : []),
    group("Store sections", () => (["themes", "plugins"] as const).map(k => toggle(k === "themes" ? "Themes (packs and theme files)" : "Plugins (Spotlight)", () => storeSectionOn(S(), th, k), v => updateSettings(p => ({storeSections:{...p.storeSections,[th]:{...p.storeSections?.[th],[k]:v}}}))))),
    group("Screensaver", screensaverItems),
    ...(layoutCaps(S()).icons && !other.some(c=>c.id==="icons") ? [group("Icons one by one", iconItems)] : []),

  ];
  const gameOptions: MenuItem[] = [
      group("Collections", () => [
        { ...collectionMenu(th), label: "Home games" },
        { ...collectionMenu(th, "library"), label: "Library games" },
      ]),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [toggle("Extend coverflow with Fill",()=> (S().frameData[activeTheme(S())!.id] as {extendCoverflow?:boolean}|undefined)?.extendCoverflow!==false,
        value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown> ?? {}),extendCoverflow:value}}}));})] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [toggle("Continue cover pattern with Fill",()=> (S().frameData[activeTheme(S())!.id] as {continueCoverPattern?:boolean}|undefined)?.continueCoverPattern===true,
        value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown> ?? {}),continueCoverPattern:value}}}));})] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [toggle("Show navigation arrows", () => {
        const id = activeTheme(S())!.id;
        return (S().frameData[id] as { hideNavigationArrows?: boolean } | undefined)?.hideNavigationArrows !== true;
      }, (visible) => {
        const id = activeTheme(S())!.id;
        updateSettings((p) => ({ frameData: { ...p.frameData, [id]: { ...(p.frameData[id] as Record<string, unknown> ?? {}), hideNavigationArrows: !visible } } }));
      })] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [toggle("Realistic case edges",()=> (S().frameData[activeTheme(S())!.id] as {realisticCaseEdges?:boolean}|undefined)?.realisticCaseEdges!==false,
        value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown>??{}),realisticCaseEdges:value}}}));})] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [toggle("Swap case left/right",()=> (S().frameData[activeTheme(S())!.id] as {swapCaseSides?:boolean}|undefined)?.swapCaseSides===true,
        value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown>??{}),swapCaseSides:value}}}));},
        ()=>(S().frameData[activeTheme(S())!.id] as {realisticCaseEdges?:boolean}|undefined)?.realisticCaseEdges===false)] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [choice("Automatic spine appearance",[{id:"enhanced",name:"Enhanced"},{id:"classic",name:"Previous look"}],
        ()=>(S().frameData[activeTheme(S())!.id] as {automaticSpineStyle?:string}|undefined)?.automaticSpineStyle??"enhanced",
        value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown>??{}),automaticSpineStyle:value}}}));})] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [choice("Case edge",[{id:"dark",name:"Thin dark edge"},{id:"gray",name:"Original gray frame"},{id:"frameless",name:"Frameless artwork"},{id:"paper",name:"Thin white paper line"}],
        ()=>(S().frameData[activeTheme(S())!.id] as {caseEdge?:string}|undefined)?.caseEdge??"dark",
        value=>{const id=activeTheme(S())!.id;updateSettings(p=>({frameData:{...p.frameData,[id]:{...(p.frameData[id] as Record<string,unknown>??{}),caseEdge:value}}}));})] : []),
      ...(activeTheme(S())?.id.startsWith("wiiflow-") ? [toggle("Cover title", () => {
        const id = activeTheme(S())!.id;
        return (S().frameData[id] as { hideCoverTitle?: boolean } | undefined)?.hideCoverTitle !== true;
      }, (visible) => {
        const id = activeTheme(S())!.id;
        updateSettings((p) => ({ frameData: { ...p.frameData, [id]: { ...(p.frameData[id] as Record<string, unknown> ?? {}), hideCoverTitle: !visible } } }));
      })] : []),
      group("Game artwork", () => [
        choice("Artwork source",ARTWORK_MODES,()=>artworkMode(),setArtworkMode),
      ...(th === "x360" && S().x360.style === "nxe" ? [choice("NXE game artwork", [{id:"wide",name:"Wide (default)"},{id:"capsule",name:"Capsule (portrait)"}], () => S().x360.nxeGameArtwork ?? "wide", nxeGameArtwork => updateSettings(p => ({x360:{...p.x360,nxeGameArtwork:nxeGameArtwork as "wide"|"capsule"}})), undefined, "Choose wide cards or full portrait capsules on the NXE dashboard. Game titles are controlled separately.")] : []),
      group("Per-game square artwork",()=>loadLibrary('all','alpha',9999).games.map(game=>({label:game.name,afterAction:"close" as const,action:()=>openSquareArtwork(game)}))),
      ...(CASE_THEMES.includes(th) ? [choice("Cover style", [{ id: "flat", name: "Flat" }, { id: "case3d", name: "3D case" }], () => S().coverStyles?.[th] ?? "flat", (v) => updateSettings((p) => ({ coverStyles: { ...p.coverStyles, [th]: v as "flat" | "case3d" } })))] : []),
      ]),
      choice("Icon size", [75, 85, 100, 110].map((v) => ({ id: v, name: `${v}%${v === 100 ? " · default" : ""}` })), () => S().iconSizes?.[th] ?? 100, (v) => updateSettings((p) => ({ iconSizes: { ...p.iconSizes, [th]: v } }))),
      ...(USES.titles.includes(th) ? [choice("Game titles", TITLE_MODES, () => S().titles[th] ?? "show", (v) => updateSettings((p) => ({ titles: { ...p.titles, [th]: v } })))] : []),
      ...(th === "frame" && activeTheme(S())?.id === "gamecube" ? [choice("Game titles", [{ id: "show", name: "Show" }, { id: "hide", name: "Hide" }], () => gameCubeSaved(S()).showGameTitle === false ? "hide" : "show", (value) => updateSettings((p) => ({ frameData: { ...p.frameData, gamecube: { ...gameCubeSaved(p), showGameTitle: value !== "hide" } } })))] : []),

      ...games.sub!(),
  ];
  const appearanceItems=screen.filter(item=>item!==clock&&!['Background','Startup','Pages','Store sections','Screensaver'].includes(item.label));
  return {
    screen: [clock,
      ...(appearanceItems.length?[group("Appearance",()=>appearanceItems)]:[]),
      ...screen.filter(item=>['Background','Startup'].includes(item.label)),
      group("Pages and shortcuts",()=>screen.filter(item=>['Pages','Store sections'].includes(item.label))),
      ...screen.filter(item=>item.label==='Screensaver'),
    ],
    games: [group("Library and layout",()=>gameOptions.filter(item=>!['Game artwork','Game titles'].includes(item.label.split(':')[0])&&!['Software grid','WaraWara Plaza','Bubble artwork and focus','Tiles','Memory card','Game hub'].includes(item.label))),
      group("Covers and focus",()=>gameOptions.filter(item=>['Game artwork','Game titles','Software grid','WaraWara Plaza','Bubble artwork and focus','Tiles','Memory card','Game hub'].includes(item.label.split(':')[0]))),
    ],
    audio: [...other.filter(c=>["sounds","music"].includes(c.id)).map(slotItem),
      ...sound.sub!()],
  };
}

export function customizeItems(): MenuItem[] {
  return [
    group("Screen", () => customizeSections().screen),
    group("Games", () => customizeSections().games),
    group("Audio", () => customizeSections().audio),
  ];
}

const nativeSettings = new Map<ThemeId, MenuItem[]>();
export function registerThemeSettingsExtras(theme: ThemeId, items: MenuItem[]) {
  nativeSettings.set(theme, items);
  return () => { if (nativeSettings.get(theme) === items) nativeSettings.delete(theme); };
}

function additionalThemeItems(): MenuItem[] {
  const betaOptions=S().theme==='old-beta-big-picture'?[
    choice("Community page",[{id:"ribbon",name:"Beta friends ribbon (default)"},{id:"classic",name:"Classic friends grid"}],()=>(S().frameData['old-beta-big-picture'] as {communityPage?:string}|undefined)?.communityPage??'ribbon',communityPage=>updateSettings(p=>({frameData:{...p.frameData,'old-beta-big-picture':{...(p.frameData['old-beta-big-picture'] as Record<string,unknown>??{}),communityPage}}}))),
    choice("Sheet size and amount",[{id:"reference",name:"Compact reference stack (default)"},{id:"large",name:"Larger stack (previous size)"}],()=>(S().frameData['old-beta-big-picture'] as {sheetLayout?:string}|undefined)?.sheetLayout??'reference',sheetLayout=>updateSettings(p=>({frameData:{...p.frameData,'old-beta-big-picture':{...(p.frameData['old-beta-big-picture'] as Record<string,unknown>??{}),sheetLayout}}}))),
  ]:[];
  const feisarOptions = S().theme === "feisar-home" ? [group("Optional ship models", () => [
    {label:"Download ship pack from GitFlic", action:() => void downloadShipPack()},
    {label:"Open ship model source", action:() => Navigation.NavigateToSteamWeb("https://drive.google.com/drive/folders/1ExYSuVcPshMF8fjB12IUl_n35T2fmFx7")},
    {label:"Choose converted GLB folder", action:() => void selectShipFolder()},
    {label:"Disconnect ship models", action:() => updateFeisarSettings({shipFolder:""})},
  ])] : [];
  return [...betaOptions,...feisarOptions];
}
function manageThemeItems(): MenuItem[] {
  const th=S().theme;
  const imported=th==="frame"?[]:[...themeFileItems(th),...lookOptionItems(th).filter(item=>item.settingsCategory==="files")];
  return [
    ...(imported.length?[group("Imported files",()=>imported)]:[]),
    ...(nativeSettings.get(th)??[]).filter(item=>item.settingsSection==="theme"),
    confirmSetting("Restore this theme’s settings",()=>resetThemeSettings(th)),
    confirmSetting("Uninstall this theme",deleteCurrentTheme),
  ];
}

/** One settings tree shared by Quick Access and every themed Options menu. */
export function themeSettingsItems(): MenuItem[] {
  const category=(kind:"screen"|"games"|"audio"|"startup")=>{
    const unique=uniqueSettingItems().filter(item=>(item.settingsCategory??"screen")===kind);
    const sections=customizeSections();
    let items=kind==="startup"?[...startupItems(),...(S().theme==="psp"?legacyGlobalSettingsItems().find(item=>item.label==="PSP intro and game start clips")!.sub!():[])]:sections[kind];
    if(kind==="games"&&["ps3","psp"].includes(S().theme))items.push(group("Folders and trailers",()=>legacyGlobalSettingsItems().find(item=>item.label==="XMB folders and trailers · PS3 / PSP")!.sub!()));
    // These wrappers only add a step inside the shared settings categories.
    // Keep actual pickers and groups with conditional controls (such as Screensaver).
    const unwrap=(rows:MenuItem[]):MenuItem[]=>rows.flatMap(item=>["Appearance","Library and layout","Covers and focus","Game artwork","Pages and shortcuts"].includes(item.label)||
      (S().theme==="switch"&&item.label==="Clock and date")?unwrap(item.sub?.()??[]):[item]);
    items=unwrap(items);
    if(kind==="screen")items=items.filter(item=>item.label!=="Startup");
    const scope={get label(){return kind==="startup"?"Startup controls apply only to this theme":themeCustomizationEnabled()?"Shared controls apply only to this theme":"Shared controls apply to all themes";},disabled:true};
    const remaining:MenuItem[]=[];
    for(const item of unique){
      const existing=items.find(row=>row.label===item.label&&row.sub&&item.sub);
      if(existing){const shared=existing.sub!,own=item.sub!;existing.sub=()=>[...shared(),{label:"Specific to this theme",disabled:true},...own()];}
      else remaining.push(item);
    }
    return [scope,...items,...(remaining.length?[{label:"Specific to this theme · always saved separately",disabled:true},...remaining]:[])];
  };
  const customization=toggle("Customize shared settings for this theme",()=>themeCustomizationEnabled(),setThemeCustomization);
  customization.description="Off: shared controls apply to all themes. On: keep a separate copy for this theme. Turning off keeps your custom values for later. Changes are saved automatically.";
  return [customization,
    group("Screen and layout",()=>category("screen")),
    group("Games and covers",()=>category("games")),
    group("Sound and music",()=>[...category("audio"),themeOpt("Background music","backgroundMusic",[{id:true,name:"On"},{id:false,name:"Off"}]),group("Music playback",()=>musicPlaybackItems().map(item=>Object.defineProperty(item,"scope",{get:()=>themeCustomizationEnabled()?"This theme only":"All themes"})))]),
    group("Startup",()=>category("startup")),
    group("Plugin behavior",pluginBehaviorItems),
    ...manageThemeItems().map((item,index)=>Object.assign(item,{sectionBreak:index===0})),
  ].map(item=>Object.assign(item,{settingsMenu:true}));
}
// Standalone settings pages (including frame themes) bypass optionsMenu.
// Give them the same Media entry without duplicating it in Options > Settings or QAM.
export function settingsMenuItems():MenuItem[] {
  const items=themeSettingsItems();
  const manage=items.findIndex(item=>item.sectionBreak);
  items.splice(manage<0?items.length:manage,0,mediaMenuItem());
  return items;
}
/** Compatibility entry point; every host now opens the same settings tree. */
export function globalSettingsItems():MenuItem[] { return themeSettingsItems(); }
export function resourceSettingsItems():MenuItem[] { return legacyGlobalSettingsItems().filter(item=>item.label==="Original console artwork"); }

function pluginBehaviorItems():MenuItem[] {
  const defaults=globalDefaults();
  const look=defaults.find(item=>item.label==="Look · all themes")!.sub!().filter(item=>!['Clock and date','Background','Themed store'].includes(item.label));
  const legacy=legacyGlobalSettingsItems();
  return [
    {label:"Always applies to the plugin. Theme customization does not change this scope.",disabled:true},
    ...look,
    ...defaults.filter(item=>item.label==="Game launch and theme rotation"),
    ...legacy.filter(item=>['Profile · all themes','Notifications'].includes(item.label)),
    group("Steam integration",()=>legacy.find(item=>item.label==="Integration")!.sub!().filter(item=>!['Themed Quick Access','Themed home screen'].includes(item.label))),
    ...legacy.filter(item=>item.label==="Recovery").map(item=>group("Recovery",()=>item.sub!().filter(row=>row.label!=="Hub"))),
  ];
}

function screensaverItems(): MenuItem[] {
  return [
    choice("Mode", [{id:"steam" as const,name:"Steam default"},{id:"custom" as const,name:"This theme’s media"},{id:"disabled" as const,name:"Disabled for this theme"}],()=>saverOptions().mode,mode=>updateSaver({mode})),
    ...(saverOptions().mode === "custom" ? [
    {label:"Add photo, GIF or video",action:()=>void addSaverMedia()},
    {get label(){return "Media ("+saverOptions().media.length+")";},sub:()=>saverOptions().media.map((file,i)=>({label:"Remove "+(i+1)+": "+(saverOptions().labels?.[file]??file.slice(-8)),action:()=>updateSaver({media:saverOptions().media.filter(x=>x!==file)})}))},
    choice("Slide duration", [5,10,15,30,60].map(id=>({id,name:id+" seconds"})),()=>saverOptions().duration,duration=>updateSaver({duration})),
    toggle("Shuffle",()=>saverOptions().shuffle,shuffle=>updateSaver({shuffle})),
    choice("Framing",[{id:"contain" as const,name:"Fit whole image"},{id:"cover" as const,name:"Fill screen"}],()=>saverOptions().fit,fit=>updateSaver({fit})),
    choice("Transition",[{id:"fade" as const,name:"Fade"},{id:"none" as const,name:"None"}],()=>saverOptions().transition,transition=>updateSaver({transition})),
    {label:"Preview",afterAction:"close" as const,action:()=>void previewSaver(),get disabled(){return S().screensaversDisabled===true||saverOptions().mode==="disabled"||!saverOptions().media.length;}},
    ] : []),
    ...(S().screensaversDisabled ? [{label:"Screensavers are disabled for all themes",disabled:true}] : []),
  ];
}

/**
 * Which themes' homes read a shared option (checked in src/themes): the option is left out elsewhere, where it would
 * do nothing. titles: calls showTitle(). wallpaper: useWallpaper() (a user wallpaper; also what "Game art behind the
 * menu" replaces, except on PS4 / PS5, which have their own game backgrounds). canvas: AnimCanvas backgrounds
 * (Animated background quality). A data theme's layout is its ThemeId, so the same lists hold for it.
 */
const USES: Record<"titles" | "wallpaper" | "gameArt" | "canvas", ThemeId[]> = {
  titles: ["aero", "aero2", "dial", "iisu", "n3ds", "ps1", "ps2", "ps3", "psp", "ps4", "ps5", "switch", "vita", "x360", "xbox"],
  wallpaper: ["aero", "aero2", "dial", "iisu", "ps3", "psp", "ps4", "ps5", "vita", "x360", "xbox"],
  gameArt: ["aero", "aero2", "dial", "iisu", "ps3", "psp", "vita", "x360", "xbox"],
  canvas: ["ps2", "ps3", "psp", "ps4", "vita"],
};

/** Shortcut buttons a console's menu never had (Wii U dock: Library, Settings; Wii: Library Channel). */



/** Pages: draw the store, browser, library… with another theme than the home. */
function pageItems(): MenuItem[] {
  const home = activeTheme(S())?.name ?? THEMES.find((t) => t.id === S().theme)?.name ?? "the home";
  const themes = allThemes().filter((t) => t.layout !== "frame");
  return PAGES.map((page) =>
    choice(page.name, [{ id: "", name: `Like the home (${home})` }, ...themes.map((t) => ({ id: t.id, name: t.name }))], () => S().pages[page.id] ?? "", (v) =>
      updateSettings((p) => {
        const pages = { ...p.pages };
        if (v) pages[page.id] = v;
        else delete pages[page.id];
        return { pages };
      }),
    ),
  );
}

/**
 * Standard options: the same list on every theme (as detailed as DeckyXMB's), each
 * with a value for this theme only. "All themes" uses Global settings' value.
 */
function standardItems(th: ThemeId): MenuItem[] {
  const opt = <K extends StandardKey>(label: string, key: K, options: { id: Settings[K]; name: string }[]): MenuItem => {
    return themeOpt(label,key,options);
  };
  return [
    group("Clock and date", () => [
      ...(th==="switch"?[]:th==="ps1"?[choice("Clock",[{id:true,name:"Show"},{id:false,name:"Hide"}],()=>style<boolean>(S(),"ps1","clock"),v=>setStyle("ps1","clock",v))]:[opt("Clock", "clockShown", [{ id: true, name: "Show" }, { id: false, name: "Hide" }])]),
      ...(th==="switch"?[choice("Time format",[{id:"12",name:"12-hour"},{id:"24",name:"24-hour"}],()=>style<string>(S(),"switch","clockFormat"),v=>setStyle("switch","clockFormat",v))]:[opt("Time format", "clock24", [{ id: false, name: "12-hour" }, { id: true, name: "24-hour" }])]),
      ...(!["switch","ps1"].includes(th)?[
        opt("Seconds", "clockSeconds", [{ id: false, name: "Off" }, { id: true, name: "On" }]),
        opt("Date format", "dateFormat", [{ id: "MDY", name: "Month / day / year" }, { id: "DMY", name: "Day / month / year" }, { id: "YMD", name: "Year / month / day" }]),
      ]:[]),
    ]),
    group("Background", () => [
      ...(USES.canvas.includes(th) || USES.wallpaper.includes(th) ? [opt("Brightness", "bgBrightness", [100, 90, 80, 70, 60, 50].map((v, i) => ({ id: v, name: i ? `−${i} (${v}%)` : "Normal" })))] : []),
      opt("Animations", "animations", [{ id: true, name: "On" }, { id: false, name: "Off (still picture)" }]),
      opt("Colour", "tint", TINTS),
      ...(USES.gameArt.includes(th) ? [opt("Game art behind the menu", "gameArt", [{ id: false, name: "Off" }, { id: true, name: "On · follows the focused game" }])] : []),
      ...(USES.canvas.includes(th) ? [opt("Animated background quality", "bgQuality", [{ id: "full", name: "Full resolution" }, { id: "half", name: "Half resolution · saves battery" }])] : []),
    ]),
    group("Sound", () => [
      opt("Navigation sounds", "sounds", [{ id: true, name: "On" }, { id: false, name: "Off" }]),
      numericSetting("Sound volume",0,100,5,()=>S().sfxVolume,v=>setSharedOption(th,"sfxVolume",v),"%"),
      numericSetting("Music volume",0,100,5,()=>S().musicVolume,v=>setSharedOption(th,"musicVolume",v),"%"),
    ]),
    group("Games", () => [
      opt("Download status", "downloadStatus", [{ id: true, name: "Show while downloading" }, { id: false, name: "Hide" }]),
      opt("Ⓐ on a game", "aAction", [{ id: "theme", name: "Like the console" }, { id: "launch", name: "Launch right away" }, { id: "details", name: "Steam's game page" }]),
      opt("Sort", "sort", [{ id: "recent", name: "Recently played" }, { id: "alpha", name: "A–Z" }, { id: "playtime", name: "Most played" }]),
    ]),
    { label: "Use all-theme values for everything here", action: () => updateSettings((p) => ({ themeOptions: { ...p.themeOptions, [th]: {} } })) },
  ];
}

const TINT_NAMES = ["Silver", "Gold", "Green", "Pink", "Dark green", "Purple", "Teal", "Blue", "Lilac", "Orange", "Brown", "Red"];
/** Standard options → Colour: the PS3's twelve month colours (as DeckyXMB offers them), or by month. */
const TINTS = [{ id: "", name: "Theme's own" }, { id: "month", name: "By month" }, ...PS3_MONTHS.map((c, i) => ({ id: c, name: `${TINT_NAMES[i]} (${MONTH_NAMES[i]})` }))];

/** Icons: pick any theme's icon, including its one-of-a-kind ones, for any icon spot of this layout. */
function iconItems(): MenuItem[] {
  const th = S().theme;
  const icons = allIcons();
  if (!icons.length) return [{ label: "No installed theme has icons yet", disabled: true }];
  const options = [{ id: "", name: "Theme's own" }, ...icons.map((i) => ({ id: i.key, name: `${i.theme.name} · ${i.name}` }))];
  const set = (spot: string, key: string) =>
    updateSettings((p) => {
      const mine = { ...(p.iconPicks[th] ?? {}) };
      if (key) mine[spot] = key;
      else delete mine[spot];
      return { iconPicks: { ...p.iconPicks, [th]: mine } };
    });
  return [
    ...(activeTheme(S()) ? [{ label: "Whole icon set: Customize → Icons", disabled: true } as MenuItem] : []),
    ...ICON_SPOTS.map((spot) => choice(spot.name, options, () => S().iconPicks[th]?.[spot.id] ?? "", (v) => set(spot.id, v))),
    { label: "Put back every icon", action: () => updateSettings((p) => ({ iconPicks: { ...p.iconPicks, [th]: {} } })) },
  ];
}

/** Theme switching retains existing saved looks; preset-management actions are no longer exposed. */
export function presetItems(): MenuItem[] {
  const current=currentPresetId(S());
  return presetGroups().map(company=>group(company.name,()=>company.presets.map(p=>({
    label:p.label,get checked(){return p.id===current;},afterAction:"close" as const,
    action:()=>{playSound("tab");applyPreset(p);},
  }))));
}

// ── options shared by every theme (the same as in Steam's Quick Access) ──
export function mediaMenuItem(): MenuItem {
  return group("Media", () => [
    {label:"Music player", afterAction:"close" as const, action:() => void openDestination({place:"music"})},
    {label:"Captures", afterAction:"close" as const, action:() => void openDestination({place:"media"})},
  ]);
}

/** Reset and Delete, together in one entry near the end of every theme's options menu. */
export function resetGroup(): MenuItem {
  const th = S().theme;
  const name = THEMES.find((t) => t.id === th)?.name ?? th;
  const confirm = (label: string, yes: string, run: () => void): MenuItem => ({ label, sub: () => [{ label: yes, afterAction:"back", action: run }, { label: "Cancel", afterAction:"back", action: () => {} }] });
  return group("Reset or delete", () => [
    ...(THEME_STYLES[th]?.length ? [confirmSetting(`Reset ${name} appearance options`, () => updateSettings((p) => ({ styles: { ...p.styles, [th]: {} } })))] : []),
    confirm(`Reset ${name} settings`, "Reset this theme's settings to defaults", () => resetThemeSettings(th)),
    confirm(`Delete ${name}`, "Delete its resources and switch to another installed theme", deleteCurrentTheme),
  ]);
}

/** Settings that are not the theme's own: behind "Global settings" in every theme's options. */
function globalDefaults(): MenuItem[] {
  return [
    group("Game launch and theme rotation",()=>[
      toggle("Return to themed Home after games",()=>S().returnToThemeAfterGame!==false,value=>updateSettings({returnToThemeAfterGame:value})),
      toggle("Random theme at Big Picture startup",()=>S().randomThemeOnStartup===true,value=>updateSettings({randomThemeOnStartup:value})),
      toggle("Random theme after leaving a game",()=>S().randomThemeAfterGame===true,value=>updateSettings({randomThemeAfterGame:value})),
      group("Random theme pool",()=>[
        {label:"All installed themes",checked:!S().randomThemePool?.length,action:()=>updateSettings({randomThemePool:[]})},
        ...switchPresets().map(p=>({label:p.label,checked:S().randomThemePool?.includes(p.id)??false,action:()=>updateSettings(s=>({randomThemePool:s.randomThemePool?.includes(p.id)?s.randomThemePool.filter(id=>id!==p.id):[...(s.randomThemePool??[]),p.id]}))}))
      ])
    ]),
    group("Library · all themes", () => [
      choice("Sort", [{ id: "recent", name: "Recently played" }, { id: "alpha", name: "A–Z" }, { id: "playtime", name: "Most played" }], () => getRawSettings().sort, (v) => updateSettings({ sort: v as any })),
      choice("Ⓐ on a game", [{ id: "theme", name: "Like the console" }, { id: "launch", name: "Launch right away" }, { id: "details", name: "Steam's game page" }], () => getRawSettings().aAction, (v) => updateSettings({ aAction: v as any })),
    ]),
    group("Look · all themes", () => [
      toggle("TV mode", () => S().tvMode, (v) => updateSettings({ tvMode: v })),
      toggle("Shortcut buttons the console never had", () => !!S().shortcutButtons, (v) => updateSettings({ shortcutButtons: v })),
      group("Clock and date", () => [
        toggle("Show the clock", () => getRawSettings().clockShown, (v) => updateSettings({ clockShown: v })),
        toggle("24-hour clock", () => getRawSettings().clock24, (v) => updateSettings({ clock24: v })),
        toggle("Clock seconds", () => getRawSettings().clockSeconds, (v) => updateSettings({ clockSeconds: v })),
        choice("Date format", [{ id: "MDY", name: "Month / day / year" }, { id: "DMY", name: "Day / month / year" }, { id: "YMD", name: "Year / month / day" }], () => getRawSettings().dateFormat, (v) => updateSettings({ dateFormat: v as any })),
      ]),
      group("Background", () => [
        toggle("Background animations", () => getRawSettings().animations, (v) => updateSettings({ animations: v })),
        choice("Background brightness", [100, 90, 80, 70, 60, 50].map((v, i) => ({ id: v, name: i ? `−${i} (${v}%)` : "Normal" })), () => getRawSettings().bgBrightness, (v) => updateSettings({ bgBrightness: v })),
        choice("Animated background quality", [{ id: "full", name: "Full resolution" }, { id: "half", name: "Half resolution · saves battery" }], () => getRawSettings().bgQuality, (v) => updateSettings({ bgQuality: v as any })),
      ]),
      choice("Hub style", [{ id: "auto", name: "Auto (theme it was opened on)" }, { id: "neutral", name: "Neutral" }, { id: "preview", name: "Preview (the theme focused in Discover)" }, ...consoleThemeIds().map((id) => ({ id, name: hubThemeName(id) }))], () => S().hubStyle, (v) => updateSettings({ hubStyle: v })),
      toggle("ThemeHub startup animation",()=>S().hubStartupAnimation===true,v=>updateSettings({hubStartupAnimation:v})),
      toggle("Themed store", () => S().themedStore !== false, (v) => updateSettings({ themedStore: v })),
      toggle("Steam Deck compatibility badges", () => S().badges.deck, (v) => updateSettings((p) => ({ badges: { ...p.badges, deck: v } }))),
      toggle("Hide Steam's top bar", () => S().hideSteamHeader, (v) => updateSettings({ hideSteamHeader: v })),
      choice("Steam's bottom bar", FOOTER_MODES, () => S().footer, (v) => updateSettings({ footer: v })),
    ]),
    group("Sound · all themes", () => [
      ...globalAudioItems(),
      group("Music playback",musicPlaybackItems),
    ]),
  ];
}

export function supportedPluginItems(): MenuItem[] {
 return detectedPluginIntegrations().map(plugin=>{
  const get=()=>plugin.id==="guided"?S().guidedSync!=="off":plugin.id==="themedeck"?S().themeDeckFocusMusic!==false:plugin.id==="protondb"?protonDbEnabled(S()):pluginIntegrationEnabled(plugin.id);
  const set=(value:boolean)=>{if(plugin.id==="guided")updateSettings({guidedSync:value?"appearance":"off"});
   else if(plugin.id==="themedeck")updateSettings({themeDeckFocusMusic:value});
   else if(plugin.id==="protondb")updateSettings(p=>({protondbThemes:{...p.protondbThemes,[protonDbThemeKey(S())]:value}}));
   else setPluginIntegration(plugin.id,value);};
  const item=toggle(plugin.name,get,set);item.description=plugin.description;item.scope=plugin.id==="protondb"?"This theme":"All themes";return item;
 });
}

function legacyGlobalSettingsItems(): MenuItem[] {
  return [
    ...(supportedPluginItems().length?[group("Supported plugins",supportedPluginItems)]:[]),
    group("XMB folders and trailers · PS3 / PSP",()=>[
      toggle("Collections as folders",()=>S().xmb.collectionFolders,v=>updateSettings(p=>({xmb:{...p.xmb,collectionFolders:v}}))),
      toggle("Animated game icons",()=>S().trailers.preview,v=>updateSettings(p=>({trailers:{...p.trailers,preview:v}}))),
      toggle("Trailer sound",()=>S().trailers.sound,v=>updateSettings(p=>({trailers:{...p.trailers,sound:v}}))),
      toggle("Game trailers in Video",()=>S().trailers.video,v=>updateSettings(p=>({trailers:{...p.trailers,video:v}}))),
    ]),
    group("PSP intro and game start clips",()=>[
      ...pspClipItems(pspFile(S())||S().bootIntro||S().gameBoot||""),
      group("Source themes",()=>lists.psp.map(file=>group(fileName(file),()=>pspClipItems(file)))),
    ]),
    group("Original console artwork",()=>[
      toggle("Use installed original artwork and native avatars",()=>S().originalConsoleArtwork!==false,v=>updateSettings({originalConsoleArtwork:v})),
      ...(["wii","wiiu","xbox","x360","ps3","psp"] as ThemeId[]).map(theme=>group(THEMES.find(t=>t.id===theme)!.name,()=>consoleArtworkItems(theme).filter(item=>item.label.startsWith("Download")))),
    ]),
    group("Profile · all themes",()=>[
      textSetting("Profile name",()=>S().profileName,v=>updateSettings({profileName:v})),
      {label:"Upload custom picture…",action:uploadProfilePicture},
      {get label(){return customProfilePicture()?"Use Steam / theme default picture":"Steam / theme default picture (active)";},action:()=>setProfilePicture(undefined)},
    ]),
    group("Defaults",globalDefaults),
    group("Integration",()=>[
      toggle("Themed Quick Access",()=>S().quickAccessSkin!==false,v=>updateSettings({quickAccessSkin:v})),
      toggle("Themed home screen",()=>S().enabled,v=>updateSettings({enabled:v})),
      choice("Steam Home wallpaper",[{id:"",name:"Steam default"},...[...new Set([...lists.steamWalls,S().steamHomeWallpaper].filter(Boolean))].map(id=>({id,name:id}))],()=>S().steamHomeWallpaper,v=>updateSettings(v?{steamHomeWallpaper:v,steamHomeWallpaperEnabled:true}:{steamHomeWallpaper:""})),
      group("Keyboard",()=>[
        toggle("Themed keyboard",()=>S().keyboardSkin===true,v=>updateSettings({keyboardSkin:v})),
        ...(S().keyboardSkin?[numericSetting("Keyboard spacing (px)",0,5,.5,()=>S().keyboardSpacing??1,v=>updateSettings({keyboardSpacing:v}))]:[]),
      ]),
      choice("Startup screen (all themes)", [
        { id: "", name: "Theme default" },
        ...lists.splashes.map(id => ({ id, name: id.replace(/\.bmp$/i, "") })),
      ], () => S().startupSplash, startupSplash => updateSettings({ startupSplash }),
      undefined, "Find more in Theme Hub → Discover → Startup screens."),
    ]),
    group("Notifications",()=>[
      toggle("ThemeHub achievement popups", () => S().achievementPopups !== false, achievementPopups => updateSettings({achievementPopups})),
      {label:achievementPopupStatus(),disabled:true},
      {label:"Preview achievement popup",afterAction:"close" as const,disabled:achievementPopupsBlocked() || S().achievementPopups === false,action:previewAchievementPopup},
      toggle("Firmware update notifications",()=>S().firmwareNotifications!==false,firmwareNotifications=>updateSettings({firmwareNotifications})),
    ]),
    group("Screensavers",()=>[
      toggle("Disable screensavers for all themes",()=>S().screensaversDisabled===true,screensaversDisabled=>updateSettings({screensaversDisabled})),
    ]),
    group("Recovery",()=>[
      {label:"Hub",afterAction:"close" as const,action:()=>openMarketplace(undefined,{from:S().theme})},
      {label:"Steam Quick Access", afterAction:"close" as const, action:() => openSteam("qam")},
      group("Reset all settings",()=>[{label:"Every setting of every theme back to defaults",action:resetAllSettings},{label:"Cancel",action:()=>{}}]),
    ]),
  ];
}

/** A theme's own options from src/themes/options/<theme>.ts, grouped by their sub-menu. */
function styleItems(th: ThemeId, own: StyleOption[]): MenuItem[] {
  const visible=own.filter(o=>!(th==="ps1"&&o.key==="clock")&&!(th==="switch"&&o.key==="clockFormat"));
  const item = (o: StyleOption) => {const row=choice(o.label,o.choices,()=>style(S(),th,o.key),v=>setStyle(th,o.key,v));row.scope="This theme";return categorized(row,o.section??"screen");};
  const out: MenuItem[] = [];
  const groups = new Map<string, StyleOption[]>();
  for (const o of visible) {
    if (!o.group) out.push(item(o));
    else groups.set(o.group,[...(groups.get(o.group)??[]),o]);
  }
  // A heading around a single choice is redundant; retain groups of related controls.
  for (const [key, list] of groups) out.push(list.length===1?item(list[0]):categorized(group(key, () => list.map(item)),list[0].section??"screen"));
  return out;
}
