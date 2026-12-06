import { createRoot } from "react-dom/client";
// Browser/Node stand-ins for @decky/api; never bundled into the plugin.
const previewLocation = () => typeof location === "undefined" ? { search: "", origin: "" } : location;
const R = (): any => (window as any).__real;
const realSkin = (kind: string, n: string, fallback: any) => (R() ? R().skins?.[kind]?.[n] ?? null : fallback);
const explorerRow = (repo: string, name: string, author: string, more: Record<string, any> = {}) => ({
  repo, key: repo.toLowerCase(), url: `https://github.com/${repo}`, name, author, description: "", tags: [], image: "", stars: 0, downloads: 0,
  archived: false, root: false, readme: "", readmeUrl: `https://github.com/${repo}/blob/main/README.md`, release: "", released: "", ...more });
const PLUGIN_CATALOG_FIXTURE = {
  source: { name: "Plugin data: Decky Plugins Explorer by safetzahirovic", url: "https://safetzahirovic.github.io/decky-plugins-explorer/" },
  fetchedAt: 1760000000, stale: false, error: "", installed: ["sound tuner", "usb ethernet gadget"],
  entries: [
    explorerRow("aurora-dev/sound-tuner", "Sound Tuner", "aurora-dev", { description: "A ten-band equalizer for game audio.", tags: ["audio", "equalizer"], stars: 85, downloads: 4200, root: true, release: "v2.1.0", zipUrl: "https://github.com/aurora-dev/sound-tuner/releases/download/v2.1.0/SoundTuner.zip",
      readme: "# Sound Tuner\n\nShape your **game audio** with presets.\n\n## Features\n- Ten bands\n- Per-game `presets`\n\n<script>window.__xss = 1</script><img src=x onerror=\"window.__xss=2\">\n\n```\nsudo systemctl restart pipewire\n```" }),
    // the same plugin name and author in another repository: a fork (the backend marks it)
    explorerRow("someone/sound-tuner", "Sound Tuner", "aurora-dev", { description: "Fork with extra presets.", tags: ["audio"], stars: 1, forkOf: "aurora-dev/sound-tuner" }),
    explorerRow("oldtimer/tuner-classic", "Tuner Classic", "oldtimer", { description: "The original audio tuner.", tags: ["audio"], stars: 3, archived: true }),
    explorerRow("vizlab/music-visualizer", "Music Visualizer", "vizlab", { description: "Bars that dance to your music.", tags: ["music"], stars: 20, readme: "Works next to any tuner plugin." }),
    explorerRow("cellwise/battery-doctor", "Battery Doctor", "cellwise", { description: "Battery health and charge limits.", tags: ["battery", "power"], stars: 44, release: "v1.4", zipUrl: "https://github.com/cellwise/battery-doctor/releases/download/v1.4/BatteryDoctor.zip" }),
    // our picks again, spelled differently: they must appear once (as the Spotlight entry, enriched with these facts)
    explorerRow("PhiloSiraptor/EtherDeck", "USB Ethernet Gadget", "philosiraptor", { url: "https://www.github.com/PhiloSiraptor/EtherDeck.git/", description: "USB gadget networking.", tags: ["network", "usb"], stars: 12, readme: "# EtherDeck\n\nUSB networking for your Deck." }),
    explorerRow("marios8543/deckcord", "Deckcord", "marios8543", { url: "http://github.com/marios8543/deckcord/tree/main", tags: ["discord"], stars: 300 }),
    explorerRow("brenticusmaximus/themedeck", "ThemeDeck", "Your Name", { url: "https://github.com/brenticusmaximus/themedeck/", tags: ["music"], stars: 9 }),
    // same name + author as our Deckcord pick in another repository: a fork, listed separately and labelled
    explorerRow("deckcord-fork/Deckcord", "Deckcord", "marios8543", { description: "Deckcord with a compact layout.", tags: ["discord"], stars: 2 }),
  ],
};
const THEME_SOURCE_INFO: Record<string, any> = {
  all: {name:"All sources",url:"",credit:"Choose a download source in the details."},
  ps3themes: {name:"PS3-Themes.com",url:"http://www.ps3-themes.com/",credit:"Themes by their credited creators."},
  wiithemer:{name:"WiiThemer",url:"https://www.wiithemer.org/",credit:"Wii themes by their original creators."},
  gbatemp:{name:"GBAtemp",url:"https://gbatemp.net/threads/wiiflow-themes.180497/",credit:"WiiFlow themes by their original creators."},
  themezer: { name: "Themezer", url: "https://themezer.net", credit: "Themes and previews from Themezer (themezer.net) by their creators." },
  pspunk: { name: "PSPunk", url: "https://www.pspunk.com/psp-themes/", credit: "Themes and screenshots from PSPunk (pspunk.com), collected from their creators." },
  ps3pro: { name: "PS3-Pro Themes (GitHub)", url: "https://github.com/PS3-Pro/Themes", credit: "Themes from the PS3-Pro/Themes repository on GitHub, made by their creators." },
  shenron0: { name: "Shenron0 PSP-Themes (GitHub)", url: "https://github.com/Shenron0/PSP-Themes", credit: "PSP and CFW themes from the Shenron0/PSP-Themes repository on GitHub, made by their creators." },
  psvt: {name:"PSVita Custom Themes",url:"https://psvt.ovh/",credit:"Themes by their credited creators; hosted by Red Squirrel."},
  superpsx: {name:"SuperPSX",url:"https://www.superpsx.com/ps4-themes/",credit:"Themes and previews from SuperPSX and their original creators. External PKG downloads require extraction."},
  auroracollection: {name:"Aurora collection (GitHub)",url:"https://github.com/StonedModder/Aurora-Coverflow-Layouts",credit:"Aurora skins and layouts by their creators; collection by StonedModder."},
  archive: { name: "Internet Archive", url: "https://archive.org", credit: "Uploads on the Internet Archive (archive.org) by its users. Not checked by Deck Home Themes." },
};
const THEME_SOURCES_KINDS: any = {
  kinds: [["ps4","PS4","ps4",[".zip",".rar"],["superpsx"]],["x360","Xbox 360","x360",[".xzp",".cfljson"],["auroracollection"]],["wiiflow","WiiFlow","wiiflow",[".zip",".rar",".7z"],["gbatemp"]],["psp", "PSP", "psp", [".ptf", ".ctf"], ["all", "pspunk", "shenron0", "archive"]], ["p3t", "PS3", "p3t", [".p3t"], ["all", "themezer", "ps3themes", "ps3pro", "archive"]], ["vita", "PS Vita", "vita", [".zip"], ["all", "psvt", "archive"]],
    ["splashes", "Startup screens", "splashes", [".bmp"], ["themezer"]], ["switch", "Switch", "switch", [".nxtheme"], ["themezer"]], ["wiiu", "Wii U", "wiiu", [".utheme"], ["themezer"]], ["3ds", "3DS", "3ds", [".zip"], ["themezer"]],
    ["wii", "Wii", "wii", [".mym", ".csm", ".zip"], ["all", "wiithemer", "archive"]], ["xbox", "Xbox", "xbox", [".zip"], ["archive"]],
    ["static-backgrounds","Static backgrounds","wallpapers",[".jpg",".png"],["wallhaven"]]].map(([id, label, dir, exts, sources]) => ({ id, label, dir: id==="static-backgrounds"?dir:`skins/${dir}`, exts, sources })),
  sources: {...THEME_SOURCE_INFO,wallhaven:{name:"Wallhaven",url:"https://wallhaven.cc/",credit:"Wallpapers from Wallhaven. Open the source page for artwork credits."}},
  notBuilt: [{ name: "ThemePlaza", url: "https://themeplaza.art", kinds: ["3ds"], why: "Cloudflare browser check." }],
};
// invented entries (no third-party data): names and authors are made up, pictures are empty
const themeSourcePage = (kind: string, source: string) => {
  if(source==="superpsx")return (window as any).__superpsxCatalog ?? {items:[],total:0,pages:1};
  if(source==="wallhaven")return {items:[],total:0,pages:1};
  const items = Array.from({ length: 14 }, (_, i) => ({ id: source === "themezer" ? `1A${i}` : source === "pspunk" ? `ctf/sample_${i}.ctf` : source === "shenron0" ? `Sample ${i}.${i % 2 ? "ptf" : "ctf"}` : source === "ps3pro" ? `files/Sample_${i}.p3t` : `sample-item-${i}`,
    name: ["Aurora Night", "Paper Planes", "Retro Grid", "Ocean Glass", "Neon Garden", "Quiet Snow", "Copper Sky", "Midnight Rail", "Pixel Meadow", "Soft Static", "Lantern Walk", "Blue Hour", "Ember", "Long Name Theme With Many Words To Check Ellipsis"][i],
    author: ["pspunk", "ps3pro", "shenron0"].includes(source) ? "" : `maker${i}`, image: "", page: `https://example.invalid/${kind}/${i}`, downloads: 1000 - i * 37,
    ...(source === "pspunk" || source === "shenron0" ? { tag: i % 2 ? "PTF" : "CTF (custom firmware)" } : {}),
    ...(source === "archive" ? { files: i % 5 === 4 ? null : [{ name: `Folder/Sample ${i}.${kind === "wii" ? "mym" : kind === "psp" ? "ptf" : "zip"}`, size: 300000 + i * 1000 }, { name: `Sample ${i} alt.${kind === "wii" ? "csm" : kind === "psp" ? "ctf" : "zip"}`, size: 4000000 }] } : { file: { name: "", size: 0 } }) }));
  return { items, total: 40, pages: 2 };
};
const backend: Record<string, (...a: any[]) => any> = {
  x360_local_files: (path:string) => ({path:path||"/home/deck",parent:"/home/deck",entries:path&&path!=="/home/deck"?[]:[{name:"Documents",path:"/home/deck/Documents",directory:true},{name:"Downloads",path:"/home/deck/Downloads",directory:true},{name:"Pictures",path:"/home/deck/Pictures",directory:true}]}),
  list_startup_splashes: () => Object.keys((window as any).__startupSplashes ?? {}),
  read_steam_shortcut_cover: (account: number, appid: number, kind: string) =>
    (window as any).__shortcutGrid?.[account]?.[appid]?.[kind] ?? "",
  read_startup_splash: (name: string) => (window as any).__startupSplashes?.[name] ?? null,
  cover_wrap_get: (appid:string) => (window as any).__coverWraps?.[appid] ?? {mode:'auto'},
  cover_wrap_search: () => (window as any).__coverWrapSearch ?? {candidates:[],errors:[]},
  cover_wrap_select: (appid:string,provider:string,platform:string,id:string,name:string) => {
    const w=window as any;w.__coverWraps??={};return w.__coverWraps[appid]=w.__coverWrapSelection??{mode:'selected',source:provider,platform,id,name};
  },
  cover_wrap_mode: (appid:string,mode:string) => {
    const w=window as any;w.__coverWraps??={};return w.__coverWraps[appid]={mode};
  },
  square_artwork_list: (theme:string) => (window as any).__squareArt?.[theme]??{},
  square_artwork_provider: (key?:string) => {if(key!==undefined)(window as any).__squareKeyConfigured=!!key;return {configured:!!(window as any).__squareKeyConfigured}},
  square_artwork_search: () => (window as any).__squareSearch??{images:[],games:[],error:'Preview: supply your own image or configure SteamGridDB on the Deck.'},
  square_artwork_download: () => (window as any).__squareDownload??{error:'No preview image supplied'},
  x360_runtime_info: () => (window as any).__xuiRuntimeInfo ?? {},
  // Community UI fixtures: no real GitHub requests/downloads in the browser preview.
  community_update_status: (force: boolean) => {
    const w = window as any;
    for (const source of w.__communitySources ?? []) {
      if (force && w.__communityOffline) { source.error = 'GitHub unavailable; showing saved catalog.'; continue; }
      if (force) { source.error = ''; source.checkedAt = Date.now() / 1000; }
      for (const theme of source.themes) {
        if (force && theme.availableVersion) theme.version = theme.availableVersion;
        if (force && theme.availableAssets) { theme.assetUpdate = true; theme.availableAssets = false; }
        theme.updateAvailable = !!theme.installedVersion && (theme.version !== theme.installedVersion || !!theme.assetUpdate);
      }
    }
    const updates = (w.__communitySources ?? []).flatMap((s: any) => s.themes.filter((t: any) => t.updateAvailable).map((t: any) => ({ ...t, repo: s.repo })));
    return { updateCount: updates.length, updates, errors: (w.__communitySources ?? []).filter((s: any) => s.error).map((s: any) => ({repo:s.repo,error:s.error})) };
  },
  community_themes: () => ({ sources: (window as any).__communitySources ?? [] }),
  community_source: (value: string, action: string) => {
    const w = window as any;
    const repo = value.replace(/^https:\/\/github.com\//, "").replace(/\/$/, "").toLowerCase();
    if (!/^[a-z0-9-]+\/[a-z0-9_.-]+$/.test(repo)) return { ok: false, error: "Enter owner/repository" };
    w.__communitySources ??= [];
    if (action === "remove") w.__communitySources = w.__communitySources.filter((s: any) => s.repo !== repo);
    else if (!w.__communitySources.some((s: any) => s.repo === repo)) w.__communitySources.push({ repo, mode: "single", themes: [{ id: "theme", name: "Community preview", author: repo.split("/")[0], description: "Sample theme for testing the repository interface.", version: "1.0.0", size: 1024, compatible: true, updateAvailable: false, canRollback: false, uiOverhaul: repo.includes("native") }] });
    return { ok: true, sources: w.__communitySources };
  },
  community_package: (repo: string, id: string, action: string) => {
    const w = window as any;
    const theme = w.__communitySources?.find((s: any) => s.repo === repo)?.themes.find((t: any) => t.id === id);
    if (!theme) return { ok: false, error: "Theme not found" };
    if (action === "remove") { delete theme.installedVersion; delete theme.themeId; theme.canRollback = false; }
    else if (action === "rollback") { const before = theme.installedVersion; theme.installedVersion = theme.previousVersion; theme.previousVersion = before; theme.updateAvailable = theme.installedVersion !== theme.version; }
    else { theme.previousVersion = theme.installedVersion; theme.canRollback = !!theme.previousVersion; theme.installedVersion = theme.version; theme.themeId = "community-preview"; theme.updateAvailable = false; theme.assetUpdate = false; }
    w.__dataThemes ??= { base: previewLocation().origin + "/themes", themes: [] };
    w.__dataThemes.themes = w.__dataThemes.themes.filter((t: any) => t.id !== "community-preview");
    if (action !== "remove") w.__dataThemes.themes.push({ schema: 1, id: "community-preview", name: theme.name, layout: "ps4", source: "user", packs: {} });
    return { ok: true, themeId: theme.themeId };
  },
  community_progress: () => (window as any).__communityProgress || ({ busy: false, percent: 100, message: "" }),
  // window.__inventoryFromInstalled = true: only packs with an installedVersion count (tests of the first-open / reopen styling)
  theme_inventory: () => (window as any).__inventoryFromInstalled ? { ...Object.fromEntries(((window as any).__themeCatalog?.themes || []).filter((p: any) => p.installedVersion).map((p: any) => [p.id, p.installedVersion])), ...((window as any).__testInventory ?? {}) } : ({ ...Object.fromEntries(((window as any).__themeCatalog?.themes || []).map((p: any) => [p.id, p.version])), ...((window as any).__testInventory ?? {}) }),
  theme_catalog: () => ({ ...((window as any).__themeCatalog || { themes: [] }), progress: (window as any).__downloadProgress || { busy: false, percent: 0, id: "", message: "" } }),
  theme_download_progress: () => (window as any).__downloadProgress || { busy: false, percent: 0, id: "", message: "" },
  theme_install: async (id: string) => {
    ((window as any).__themeInstallCalls ??= []).push(id);
    if((window as any).__themeInstallGate)await (window as any).__themeInstallGate;
    if((window as any).__themeInstallFailure)return {success:false,error:"Preview install failure"};
    for (let percent = 0; percent <= 100; percent += 20) {
      (window as any).__downloadProgress = { busy: percent < 100, percent, id, message: "Preview download…" };
      await new Promise(resolve => setTimeout(resolve, 180));
    }
    const pack = (window as any).__themeCatalog?.themes.find((p: any) => p.id === id);
    if (pack) pack.installedVersion = pack.version;
    return { success: true };
  },
  theme_remove: (id: string) => { const pack = (window as any).__themeCatalog?.themes.find((p: any) => p.id === id); if (pack) delete pack.installedVersion; return { success: true }; },
  // Plugin Spotlight search (py_modules/plugin_catalog.py). A small invented fixture, not the real 4 MB list;
  // window.__pluginCatalog replaces it (e.g. { entries: [], installed: [], error: "…" } for the offline note).
  achievement_popup_status: () => ({verified:true,finallyInstalled:!!(window as any).__finallyInstalled,customizerInstalled:!!(window as any).__customizerInstalled}),
  spotlight_update_policy: () => ({deckyUpInstalled:!!(window as any).__spotlightUpdates?.deckyUpInstalled}),
  spotlight_update_status: () => (window as any).__spotlightUpdates ?? { plugins: [], updateAvailable: false },
  spotlight_remember_source: () => ({ success: true }),
  spotlight_prepare_update: (id: string) => ({success: true, name: (window as any).__spotlightUpdates?.plugins.find((p: any) => p.id === id)?.name}),
  plugin_catalog: () => (window as any).__pluginCatalog ?? PLUGIN_CATALOG_FIXTURE,
  // Hub > Theme files (py_modules/theme_sources.py). Invented entries; window.__themeSources = { "<kind>:<source>": page }
  // replaces a page (tests inject real backend output with local pictures). Downloads are recorded in __themeSourceDownloads.
  theme_sources: async () => {if((window as any).__themeSourceKindsDelay)await new Promise(r=>setTimeout(r,(window as any).__themeSourceKindsDelay));if((window as any).__themeSourceKindsError)throw Error("Source catalog fixture unavailable");return THEME_SOURCES_KINDS;},
  theme_sources_browse: (kind: string, source: string, query: string, page: number) => {
    if ((window as any).__themeSourceBrowse) return (window as any).__themeSourceBrowse(kind, source, query, page);
    const real = (window as any).__themeSources?.[`${kind}:${source}`];
    const base = real ?? themeSourcePage(kind, source);
    const words = (query || "").toLowerCase().split(/\s+/).filter(Boolean);
    const items = base.items.filter((i: any) => words.every(w => i.name.toLowerCase().includes(w)));
    return { ...base, kind, page: page || 1, total: words.length ? items.length : base.total, items, source: { ...THEME_SOURCES_KINDS.sources[source], id: source } };
  },
  wiiflow_scan_downloads: () => {const w=window as any;w.__wiiflowScanCalls=(w.__wiiflowScanCalls??0)+1;return w.__wiiflowScanResult??{busy:false,imported:[],pending:0,errors:[]};},
  theme_sources_files: (_kind: string, id: string) => ({ files: [{ name: `${id}/Theme One.mym`, size: 420000 }, { name: "Theme Two.csm", size: 7300000 }] }),
  theme_sources_saved: (kind:string) => Object.fromEntries(Object.entries((window as any).__savedThemeSources??{}).filter(([key])=>key.startsWith(kind+":"))),
  theme_sources_download: async (kind: string, source: string, id: string, file: string, name: string) => {
    ((window as any).__themeSourceDownloads ??= []).push({ kind, source, id, file, name });
    await new Promise(r => setTimeout(r, 300));
    if ((window as any).__themeSourceDownloadError) return {success:false,error:(window as any).__themeSourceDownloadError};
    const savedName=source==="wallhaven" ? `wallhaven-${id}.jpg` : source==="wiithemer" ? id : file ? file.split("/").pop() : `${name} (${source} ${id})`;
    ((window as any).__savedThemeSources??={})[`${kind}:${source}:${id}:${source==="archive"?file:""}`]=savedName;
    return { success: true, name: savedName };
  },
  theme_sources_progress: () => ({ busy: true, percent: 40, message: "1 MB" }),
  plugin_update_status: () => (window as any).__pluginUpdateStatus ?? ({ success: true, currentVersion: "1.10.0", releases: [], latest: null, updateAvailable: false, stale: false }),
  castle_weather: async()=>{
    const mock=(window as any).__testWeather;if(mock)return mock;
    try{
      const geo=await fetch("https://ipwho.is/?fields=success,city,country_code,latitude,longitude",{signal:AbortSignal.timeout(9000)}).then(r=>r.json());if(!geo.success)throw Error();
      const q=new URLSearchParams({latitude:String(geo.latitude),longitude:String(geo.longitude),current:"temperature_2m,weather_code,is_day",temperature_unit:"celsius",timezone:"auto"});
      const data=await fetch("https://api.open-meteo.com/v1/forecast?"+q,{signal:AbortSignal.timeout(9000)}).then(r=>r.json());const c=data.current;if(typeof c?.temperature_2m!=="number")throw Error();
      return {temperature:c.temperature_2m,code:c.weather_code,day:!!c.is_day,city:geo.city||geo.country_code,updated:c.time};
    }catch{return {error:"Weather unavailable"};}
  },
  log_frontend: (l: string, m: string) => console.log("[backend log]", l, m),
  supported_plugins_installed: () => (window as any).__installedPluginNames??[],
  continue_background: (appid:number) => (window as any).__continueBackgrounds?.[appid]??null,
  get_settings: () => (window as any).__previewSettings ?? null,
  set_settings: (s: any) => ((window as any).__previewSettings = s, true),
  local_music_folders: () => ({ downloads: "/home/deck/Downloads", music: "/home/deck/Music" }),
  import_local_music: (path: string) => {
    const w = window as any;
    (w.__localMusicImports ??= []).push(path);
    if (w.__localMusicFailure) return { ok: false, error: "Invalid audio" };
    const folder = "ThemeHub-Local-Music-fixture";
    w.__testPacks = [...(w.__testPacks ?? []).filter((p:any) => p.folder !== folder), { name: "Local music Â· song.mp3", folder, files: ["menu_music.mp3"], mappings: {}, ignore: [], music: true }];
    return { ok: true, folder };
  },
  list_sound_packs: () => (window as any).__testPacks ?? [],
  deckthemes_audio_catalog: () => (window as any).__deckthemesAudio ?? [],
  install_deckthemes_audio: async (id:string) => {
    const w=window as any;
    (w.__audioDownloadCalls??=[]).push(id);
    if(w.__audioDownloadGate)await w.__audioDownloadGate;
    if(w.__audioDownloadFailure)return {ok:false,error:"Preview download failure"};
    const entry=w.__deckthemesAudio?.find((p:any)=>p.id===id);
    if(!entry)return {ok:false,error:"Unknown preview audio"};
    const folder=`DeckThemes-${id}`;
    w.__testPacks=[...(w.__testPacks??[]),{id,folder,name:entry.name,music:entry.kind==="music",author:"Preview fixture",mappings:{},ignore:[],files:[entry.kind==="music"?"menu_music.mp3":"deck_ui_navigation.wav"]}];
    return {ok:true,folder};
  },
  media_server: () => (window as any).__testServer ?? null,
  list_data_themes: () => (window as any).__dataThemes ?? { base: null, themes: [] },
  ensure_frame_media: async (id:string) => {const w=window as any;(w.__frameMediaCalls??=[]).push(id);if(w.__frameMediaGate)await w.__frameMediaGate;return w.__frameMediaFailure?{success:false,error:"Preview media download failure"}:{success:true};},
  get_dial_asset: (n: string) => (window as any).__dialAssets?.[n] ?? null,
  cinematic_assets: (n: string) => (window as any).__cinematicAssets?.[n] ?? {video:`../bundle/cinematic/${n}.mp4`,poster:`../bundle/cinematic/${n}.jpg`},
  console_artwork_status: () => ({packs:[],busy:false,percent:0}),
  console_artwork_install: async (theme:string) => {const w=window as any;(w.__consoleArtInstallCalls??=[]).push(theme);await w.__consoleArtInstallGate;if(w.__consoleArtFailure)return {success:false,error:"Preview stock artwork unavailable"};w.__consoleArtInstalled=true;return {success:true};},
  get_assets: (n: string) => new Set(['x360-convection-font','x360-blades-original','x360-kinect-dash','x360-metro-dash','x360-nxe-dash','xbox-original','xmb-ps3','xmb-ps3-native','xmb-psp-native','wiiu-native-ui']).has(n)&&!(window as any).__consoleArtInstalled&&!new URLSearchParams(previewLocation().search).has('consoleArt')?{}:(window as any).__testAssets?.[n] ?? (n==='console-intros'?Object.fromEntries(['iisu','n3ds','ps2','ps3','ps4','ps5','psp','switch','vita','wii','x360','xbox'].flatMap(id=>[[id,`/defaults/assets/console-intros/${id}.webm`],[id+'.webm',`/defaults/assets/console-intros/${id}.webm`],[id+'.mp4',`/defaults/assets/console-intros/${id}.mp4`]])):{}),
  list_intro_videos: () => (window as any).__introVideos??[],
  default_intro_video: (theme:string) => (window as any).__defaultIntros?.[theme]??{ok:true,url:null},
  read_intro_video: (file:string) => (window as any).__introVideoUrls?.[file]??'',
  import_intro_video: () => ({ok:false,error:'Intro file importing requires Decky. Preview existing videos using the browser fixture.'}),
  feisar_ship_models: (folder: string) => (window as any).__testFeisarShipFolders?.[folder] ?? [],
  feisar_install_ships: () => {
    const w=window as any;w.__feisarInstallCalls=(w.__feisarInstallCalls??0)+1;
    if(w.__feisarInstallError)return {success:false,error:w.__feisarInstallError};
    w.__testFeisarShipFolders??={};w.__testFeisarShipFolders['@downloaded']=w.__testFeisarDownloadedShips??[];
    return {success:true,count:w.__testFeisarShipFolders['@downloaded'].length};
  },
  list_wallpapers: () => ({ dir: "~/homebrew/data/DeckHomeThemes/wallpapers", files: Object.keys((window as any).__testWalls??{}) }),
  get_wallpaper: (name:string) => (window as any).__testWalls?.[name]??null,
  get_x360_cabinet_wallpaper: (id:string) => /^[a-z0-9_]+$/i.test(id)?{background:`../out/import-fixtures/x360-cabinet/${id}.jpg`}:{error:"Unknown wallpaper"},
  // window.__testSwitchList = [{id,name,author,screens}] lists several .nxtheme files
  list_switch_themes: () => R() ? { themes: R().lists.switch ?? [], dir: "" } : ({ themes: (window as any).__testSwitchList ?? ((window as any).__testSwitch ? [{ id: "Test.nxtheme", name: (window as any).__testSwitch.name || "Test", author: (window as any).__testSwitch.author || "", screens: Object.keys((window as any).__testSwitch.screens || {}) }] : []), dir: "" }),
  get_switch_skin: (n: string) => realSkin("switch", n, (window as any).__testSwitch ?? null),
  list_skins: () => {
    if (R()) return { x360: [], x360pics: [], p3t: [], vita: [], xbox: [], wii: [], n3ds: [], psp: [], ...R().lists, dir: "" };
    const lab = Object.keys((window as any).__skins || {});
    const L = (window as any).__testSkinLists ?? {}; // {xbox:[…], wii:[…], n3ds:[…], x360:[…]} several theme files per console
    return { x360: L.x360 ?? Object.entries((window as any).__testX360 ?? {}).filter(([, v]: any) => v.kind === "theme").map(([k]) => k), x360pics: Object.entries((window as any).__testX360 ?? {}).filter(([, v]: any) => v.kind === "gamerpic").map(([k]) => k), p3t: [...((window as any).__testP3t ? ["ZenGarden.p3t"] : []), ...lab.filter((n) => /\.p3t$/i.test(n))], vita: [...((window as any).__testVita ? ["P4.zip"] : []), ...lab.filter((n) => /\.zip$/i.test(n))], xbox: L.xbox ?? ((window as any).__testXbox ? ["Test skin"] : []), wii: L.wii ?? ((window as any).__testWii ? ["Test.mym"] : []), n3ds: L.n3ds ?? ((window as any).__test3ds ? ["Test theme"] : []), psp: lab.filter((n) => /\.(ptf|ctf)$/i.test(n)), dir: "~/homebrew/data/DeckHomeThemes/skins" };
  },
  // Wii U themes: window.__testWiiu = a skin ({name, author, art:{slot: url}, …}) or {"File.utheme": skin}; window.__testWiiuFound = scan results
  list_wiiu_themes: () => { if (R()) return { themes: R().lists.wiiu ?? [], stock: {}, dir: "" }; const t = (window as any).__testWiiu; return { themes: !t ? [] : t.art || t.needsStock !== undefined || t.name ? ["Test.utheme"] : Object.keys(t), stock: {}, dir: "~/homebrew/data/DeckHomeThemes/skins/wiiu" }; },
  get_wiiu_skin: (n: string) => { if (R()) return R().skins?.wiiu?.[n] ?? null; const t = (window as any).__testWiiu; return !t ? null : t.name || t.art ? t : t[n] ?? null; },
  wiiu_import_file: () => ({success:true}),
  wiiu_scan: () => (window as any).__testWiiuFound ?? [],
  // your own avatar (a 360sona export): window.__testAvatarFound = scan results, window.__testAvatarGlb = a data URL the import "copies"
  x360_avatar_scan: () => (window as any).__testAvatarFound ?? [],
  x360_avatar_import: (path: string) => { const w = window as any; if (!w.__testAvatarGlb || !/\.glb$/i.test(path)) return { success: false, error: "Not a glTF 2.0 binary (.glb) with a model in it" }; w.__testAssets = { ...(w.__testAssets ?? {}), "my-avatar": { ...(w.__testAssets?.["my-avatar"] ?? {}), avatar: w.__testAvatarGlb } }; return { success: true, kind: "model" }; },
  x360_avatar_remove: () => { const w = window as any; if (w.__testAssets?.["my-avatar"]) w.__testAssets["my-avatar"] = {}; return { success: true }; },
  wiiu_decide: () => ({ success: true, theme: "Test.utheme" }),
  get_native_mii: () => new URLSearchParams(previewLocation().search).has("nativeMii")?{url:"../out/native-mii-preview/models.json"}:{},
  get_wii_standard: (original:boolean) => original&&new URLSearchParams(previewLocation().search).has("consoleArt")?fetch("../out/console-native-preview/wii-menu.json").then(r=>r.ok?r.json():null):null,
  get_wii_skin: (n: string) => realSkin("wii", n, (window as any).__testWii ?? null),
  get_3ds_skin: (n: string) => realSkin("n3ds", n, (window as any).__test3ds ?? null),
  // 3DS home badges: window.__test3dsBadges = {sets:[{name, badges:[{id,name,w,h,url}]}]} (py_modules/n3ds_themes.py list_badges)
  list_3ds_badges: () => (window as any).__test3dsBadges ?? { sets: [], dir: "~/homebrew/data/DeckHomeThemes/skins/3ds-badges" },
  // Xbox 360 packages: window.__testX360 = {"File name": read_x360 result (see tools/x360_corpus.py / py_modules/x360_themes.py)}
  get_x360_skin: (n: string) => /^archive-[0-9a-f]{12}$/.test(n) && !R() ? fetch(`/out/import-fixtures/x360-archive/${n}.json`).then(r => r.ok ? r.json() : null) : realSkin("x360", n, (window as any).__testX360?.[n] ?? null),
  get_xbox_skin: (n: string) => realSkin("xbox", n, (window as any).__testXbox ?? null),
  get_ps4_skin: (n: string) => realSkin("ps4", n, (window as any).__testPs4 ?? null),
  import_ps4_downloads: () => (window as any).__testPs4Import ?? { success: true, imported: [], existing: [], errors: [] },
  get_psp_skin: (n: string) => R()?.skins?.psp?.[n] ?? null,
  get_p3t: (n: string) => realSkin("p3t", n, (window as any).__testP3t ?? null),
  get_vita_skin: () => (window as any).__testVita ?? null,
  list_videos: () => (window as any).__testVideos ?? { ok: true, videos: [] },
  list_music: () => (window as any).__testMusic ?? { ok: true, albums: [] },
};
async function avatarPreviewCall(name:string,args:any[]) {
  if((window as any).__avatarEngineCall)return (window as any).__avatarEngineCall(name,args);
  const address=new URLSearchParams(previewLocation().search).get('avatarBridge');
  if(!address||!/^http:\/\/127\.0\.0\.1:\d+$/.test(address))return backend[name]?.(...args);
  const response=await fetch(`${address}/${name}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)});
  const value=await response.json();if(!response.ok)throw Error(value.error||'Avatar preview request failed');return value;
}
export const callable =
  (name: string) =>
  async (...args: any[]) => {
    const animatedBridge = new URLSearchParams(previewLocation().search).get('animatedBridge');
    if((name.startsWith('animated_wallpapers_')||name==='list_data_themes')&&animatedBridge&&/^http:\/\/127\.0\.0\.1:\d+$/.test(animatedBridge)){
      const response=await fetch(`${animatedBridge}/${name}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)});
      const result=await response.json();if(!response.ok)throw Error(result.error||'Wallpaper request failed');return result;
    }
    if(name.startsWith('animated_wallpapers_')){
      const fixture=(window as any).__animatedWallpapers;
      if(fixture?.[name])return fixture[name](...args);
      if(name==='animated_wallpapers_list')return {items:[]};
      if(name==='animated_wallpapers_browse')return {items:[],hasMore:false,errors:[]};
      if(name==='animated_wallpapers_progress')return {};
      if(name==='animated_wallpapers_workshop')return {items:[]};
      return {ok:false,error:'Choose a fixture or connect the local wallpaper preview bridge.'};
    }
    const coverBridge = new URLSearchParams(previewLocation().search).get('coverBridge');
    if(name.startsWith('cover_wrap_')&&coverBridge&&/^http:\/\/127\.0\.0\.1:\d+$/.test(coverBridge)){
      const response=await fetch(`${coverBridge}/${name}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)});
      const result=await response.json();if(!response.ok)throw Error(result.error||'Cover provider request failed');return result;
    }
    return (
    (name.startsWith('x360_engine_')||name==='x360_runtime_info')
      ? avatarPreviewCall(name,args)
      : backend[name]?.(...args));
  };
export const definePlugin = (f: any) => f;
export const routerHook = { addRoute() {}, removeRoute() {}, addPatch() { return {}; }, removePatch() {} };
export const fetchNoCors = (u: string, init?: any) => fetch(u, init);
export const toaster = { toast(data: any) {
  (window as any).__capturedPreviewToasts?.push(data?.title);
  if (data?.className !== "dht-achievement-toast") return {data,dismiss() {}};
  const node = document.createElement("div"); node.dataset.achievementPreview = "true";
  Object.assign(node.style, {position:"fixed",right:"38px",bottom:"32px",zIndex:"999999"});
  document.body.appendChild(node); const root = createRoot(node); root.render(data.body);
  let closed=false;
  const dismiss=()=>{if(closed)return;closed=true;root.unmount();node.remove();};
  const timer=setTimeout(dismiss,data.duration??5500);
  return {data,dismiss:()=>{clearTimeout(timer);dismiss();}};
} };
export const openFilePicker = async (...args: any[]) => {
  ((window as any).__filePickerCalls ??= []).push(args);
  return (window as any).__filePickerResult ?? { path: "", realpath: "" };
};
