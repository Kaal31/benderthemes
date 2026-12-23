import { t } from "./i18n";
import {useSyncExternalStore} from "react";
// Reads the Steam library from Steam's internal stores (collectionStore /
// appStore). These are not a public API, so every access is defensive: if a
// Steam update changes them, the themes show an empty library instead of
// crashing. The browser preview swaps this source for fake data.
import { beginLaunch } from "./launch";
import { openDestination } from "./destinations";
import { Navigation } from "@decky/ui";
import { getSettings, updateSettings, SortMode } from "./settings";
import { findMediaRoute } from "./steam";
import { readLastPlayed, readPlaytime, isHiddenApp } from "./steamData";

declare const collectionStore: any;
declare const appStore: any;
declare const SteamClient: any;

export interface Game {
  appid: number;
  gameid: string; // what RunGame wants (differs from appid for non-Steam shortcuts)
  name: string;
  lastPlayed: number; // unix seconds
  playtime: number; // minutes
  installed: boolean;
  shortcut: boolean;
  hidden?: boolean; // in Steam's Hidden collection (kept out of every list unless the Hidden collection is opened)
  kind: "game" | "app";
  art: {
    portrait: string[]; // 600×900 cover
    landscape: string[]; // 460×215 header
    hero: string[]; // wide background
    logo: string[]; // transparent title logo
  };
  overview: any; // Steam's app overview (needed for the native ≡ menu)
}

export interface Collection {
  id: string;
  name: string;
  games: Game[];
}

const APP_TYPE_GAME = 1;
const APP_TYPE_DEMO = 8;
const APP_TYPE_APPLICATION = 2;
const APP_TYPE_SHORTCUT = 1073741824;
const CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps";

function tryList(names: string[], app: any): string[] {
  const urls: string[] = [];
  for (const n of names) {
    try {
      const fn = appStore?.[n];
      if (typeof fn !== "function") continue;
      const r = fn.call(appStore, app);
      if (Array.isArray(r)) urls.push(...r.filter((u): u is string => typeof u === "string" && !!u));
      else if (typeof r === "string" && r) urls.push(r);
    } catch {
      /* ignore */
    }
  }
  // Keep every compatible accessor: an earlier one may return a stale URL
  // while another exposes the locally added shortcut artwork.
  return [...new Set(urls)];
}

function artFor(a: any): Game["art"] {
  const shortcut = a.app_type === APP_TYPE_SHORTCUT;
  const cdn = (f: string) => (shortcut ? [] : [`${CDN}/${a.appid}/${f}`]);
  const art: Game["art"] = {
    portrait: [
      ...tryList(["GetCustomVerticalCapsuleURLs"], a),
      ...tryList(["GetVerticalCapsuleURLForApp", "GetCachedVerticalImageURLForApp", "GetPregeneratedVerticalCapsuleForApp"], a),
      ...cdn("library_600x900.jpg"),
    ],
    landscape: [
      ...tryList(["GetCustomLandcapeImageURLs", "GetCustomLandscapeImageURLs"], a),
      ...tryList(["GetLandscapeImageURLForApp", "GetCachedLandscapeImageURLForApp"], a),
      ...cdn("header.jpg"),
    ],
    hero: [...tryList(["GetCustomHeroImageURLs"], a), ...cdn("library_hero.jpg")],
    logo: [...tryList(["GetCustomLogoImageURLs"], a), ...cdn("logo.png")],
  };
  for (const key of Object.keys(art) as (keyof Game["art"])[]) art[key] = [...new Set(art[key])];
  return art;
}

/** Square Steam/shortcut icons, when the running client exposes them. */
export function gameIconUrls(game:Game):string[]{
 const app=game.overview,urls=tryList(["GetCustomIconURLs","GetIconURLForApp","GetCachedIconURLForApp"],app);
 for(const value of [app?.icon_data,app?.icon_hash,app?.img_icon_url,app?.icon]){
  if(typeof value!=="string"||!value)continue;
  if(/^(https?:|data:image\/|steam:)/i.test(value))urls.push(value);
  else if(!game.shortcut&&/^[a-f0-9]{40}$/i.test(value))urls.push(`https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${game.appid}/${value}.jpg`);
 }
 return [...new Set(urls)];
}

function toGame(a: any): Game | null {
  if (!a) return null;
  const t = a.app_type;
  const isGame = t === APP_TYPE_GAME || t === APP_TYPE_DEMO || t === APP_TYPE_SHORTCUT;
  const isApp = t === APP_TYPE_APPLICATION;
  if (!isGame && !isApp) return null;
  const shortcut = t === APP_TYPE_SHORTCUT;
  return {
    appid: a.appid,
    gameid: String(a.m_gameid ?? a.gameid ?? a.appid),
    name: a.display_name ?? a.sort_as ?? String(a.appid),
    lastPlayed: readLastPlayed(a),
    playtime: readPlaytime(a),
    installed: shortcut ? true : !!(a.installed ?? a.local_per_client_data?.installed),
    shortcut,
    kind: isGame ? "game" : "app",
    art: artFor(a),
    overview: a,
  };
}

export function sortGames(list: Game[], sort: SortMode): Game[] {
  return [...list].sort((x, y) =>
    sort === "alpha"
      ? x.name.localeCompare(y.name)
      : sort === "playtime"
        ? y.playtime - x.playtime || y.lastPlayed - x.lastPlayed
        : y.lastPlayed - x.lastPlayed || x.name.localeCompare(y.name),
  );
}

export interface LibrarySource {
  allApps(): any[];
  /** App ids in Steam's Hidden collection. */
  hiddenIds?(): Set<number>;
  collections(): { id: string; name: string; apps: any[] }[];
}

// Steam can expose a collection before its backing list is populated on first login.
function collectionApps(collection: any): any[] | undefined {
  let found = false;
  for (const key of ["allApps", "visibleApps", "apps"]) {
    try {
      const list = collection?.[key];
      const items = Array.isArray(list) ? list : list?.values ? Array.from(list.values()) : undefined;
      if (!items) continue;
      found = true;
      if (items.length && items[0]?.appid != null) return items;
    } catch { /* a collection may still be initializing */ }
  }
  return found ? [] : undefined;
}

const steamSource: LibrarySource = {
  allApps() {
    // Only read library collections. appStore also caches unowned store pages.
    const apps = new Map<number, any>();
    let available = false;
    for (const read of [
      () => collectionStore?.GetCollection?.("type-games"),
      () => collectionStore?.allGamesCollection,
      () => collectionStore?.allAppsCollection,
    ]) {
      let list;
      try { list = collectionApps(read()); } catch { continue; }
      if (!list) continue;
      available = true;
      for (const app of list) {
        if (app?.appid != null && !apps.has(app.appid) &&
          [APP_TYPE_GAME, APP_TYPE_DEMO, APP_TYPE_SHORTCUT, APP_TYPE_APPLICATION].includes(app.app_type))
          apps.set(app.appid, app);
      }
    }
    if (!available) throw new Error("Steam's library interface is unavailable. Steam Home has been restored.");
    return [...apps.values()];
  },
  hiddenIds() {
    const out = new Set<number>();
    try {
      const h = collectionStore?.GetCollection?.("hidden");
      const list: any[] = collectionApps(h) ?? [];
      for (const a of list) if (a?.appid != null) out.add(Number(a.appid));
    } catch {
      /* ignore */
    }
    return out;
  },
  collections() {
    const out: { id: string; name: string; apps: any[] }[] = [];
    let fav;
    try { fav = collectionStore?.GetCollection?.("favorite"); } catch { /* still syncing */ }
    if (fav) out.push({ id: "favorite", name: fav.displayName || "Favorites", apps: collectionApps(fav) ?? [] });
    for (const c of collectionStore?.userCollections ?? []) {
      if (!c?.id || c.id === "favorite" || c.id === "hidden" || out.some((o) => o.id === c.id)) continue;
      out.push({ id: String(c.id), name: c.displayName || String(c.id), apps: collectionApps(c) ?? [] });
    }
    return out;
  },
};

let source: LibrarySource = steamSource;
/** Preview harness hook. */
export function setLibrarySource(s: LibrarySource) {
  source = s;
  libraryCache.clear(); normalized = null;
}

export interface Library {
  error?: string;
  games: Game[]; // the selected source, sorted (games only)
  apps: Game[]; // non-game applications
  all: Game[]; // every game, sorted
  byId: Map<number, Game>;
  collections: Collection[];
}

let normalized: { at: number; everyAll: Game[]; collections: ReturnType<LibrarySource["collections"]>; hidden: Set<number> } | null = null;
const libraryCache = new Map<string, { at: number; lib: Library }>();

const pendingVisibility = new Map<number, boolean>();
const visibilityListeners = new Set<() => void>();
let visibilityRevision=0;

function invalidateVisibility() {
  normalized=null;
  libraryCache.clear();
  visibilityRevision++;
  visibilityListeners.forEach(listener=>listener());
}

export function useGameVisibilityRevision() {
  return useSyncExternalStore(listener=>{
    visibilityListeners.add(listener);
    return ()=>{visibilityListeners.delete(listener);};
  },()=>visibilityRevision);
}

function nativeVisibility() {
  return typeof SteamClient==="undefined"?undefined:SteamClient.Apps;
}

export function gameVisibilityAction(game: Game) {
  const local=getSettings().hiddenGames.includes(game.appid);
  const native= pendingVisibility.get(game.appid) ?? game.hidden ?? false;
  if(native&&typeof nativeVisibility()?.SetAppHidden!=="function"&&!local)return undefined;
  return {label:native||local?"Unhide game":"Hide game",run:()=>void setGameHidden(game,!(native||local))};
}

async function setGameHidden(game: Game, hidden: boolean) {
  const {appid}=game;
  if (!Number.isSafeInteger(appid) || appid <= 0 || pendingVisibility.has(appid)) return;
  const apps=nativeVisibility();
  let native=false;
  if(typeof apps?.SetAppHidden==="function"){
    pendingVisibility.set(appid,hidden);
    invalidateVisibility();
    try {native=await apps.SetAppHidden(appid,hidden)!==false;} catch { /* Use ThemeHub visibility on unsupported builds. */ }
  }
  const local=hidden&&!native;
  updateSettings(s=>s.hiddenGames.includes(appid)===local?{}:{
    hiddenGames:local?[...s.hiddenGames,appid]:s.hiddenGames.filter(id=>id!==appid),
  });
  if(!pendingVisibility.has(appid))return;
  if(!native){pendingVisibility.delete(appid);invalidateVisibility();return;}
  // Steam updates its Hidden collection asynchronously. Keep the requested
  // state while the store refreshes, then defer to Steam for external changes.
  setTimeout(()=>{pendingVisibility.delete(appid);invalidateVisibility();},2500);
}

export function loadLibrary(src: string, sort: SortMode, max: number, collectionIds: string[] = []): Library {
  const localHidden = new Set(getSettings().hiddenGames);
  const key = JSON.stringify([src, sort, max, collectionIds, [...localHidden]]);
  const cache = libraryCache.get(key);
  if (cache && Date.now() - cache.at < 4000) return cache.lib;
  let lib: Library;
  try {
    // Hidden games stay out of every list unless the Hidden collection itself is the source ("col:hidden").
    const showHidden = src === "col:hidden";
    let hiddenSet = new Set<number>();
    try {
      hiddenSet = normalized && Date.now() - normalized.at < 4000 ? normalized.hidden : source.hiddenIds?.() ?? new Set<number>();
    } catch {
      /* ignore */
    }
    const isHidden = (a: any) => pendingVisibility.get(Number(a?.appid)) ?? isHiddenApp(a, hiddenSet);
    const everyAll = normalized && Date.now() - normalized.at < 4000 ? normalized.everyAll : (source.allApps() ?? []).map((a: any) => { const g = toGame(a); if (g && isHidden(a)) g.hidden = true; return g; }).filter(Boolean) as Game[];
    const rawCollections = normalized && Date.now() - normalized.at < 4000 ? normalized.collections : source.collections() ?? [];
    normalized = { at: normalized?.everyAll === everyAll ? normalized.at : Date.now(), everyAll, collections: rawCollections, hidden: hiddenSet };
    const gameIsHidden = (g: Game) => g.hidden || localHidden.has(g.appid);
    const every = showHidden ? everyAll : everyAll.filter((g) => !gameIsHidden(g));
    const games = every.filter((g) => g.kind === "game");
    const apps = sortGames(
      every.filter((g) => g.kind === "app"),
      "alpha",
    );
    const byId = new Map<number, Game>();
    every.forEach((g) => byId.set(g.appid, g));
    const collections: Collection[] = rawCollections.map((c) => ({
      id: c.id,
      name: c.name,
      games: sortGames((c.apps.filter((a) => showHidden || (!isHidden(a) && !localHidden.has(Number(a?.appid ?? a?.nAppID)))).map((a) => byId.get(a?.appid) ?? toGame(a)).filter(Boolean) as Game[]), sort),
    }));
    if (showHidden) collections.push({ id: "hidden", name: "Hidden", games: sortGames(everyAll.filter((g) => gameIsHidden(g) && g.kind === "game"), sort) });
    let chosen: Game[];
    const visibleCollections = src === "collections" ? collections.filter(c => collectionIds.includes(c.id)) : src.startsWith("col:") ? collections.filter(c => c.id === src.slice(4)) : collections;
    if (src === "collections") chosen = [...new Map(visibleCollections.flatMap(c => c.games).map(g => [g.appid, g])).values()];
    else if (src.startsWith("col:")) chosen = collections.find((c) => c.id === src.slice(4))?.games ?? [];
    else if (src === "all") chosen = games;
    else if (src === "steam") chosen = games.filter((g) => !g.shortcut);
    else if (src === "non-steam") chosen = games.filter((g) => g.shortcut);
    else if (src === "uninstalled") chosen = games.filter((g) => !g.installed);
    else chosen = games.filter((g) => g.installed);
    lib = {
      games: sortGames(chosen, sort).slice(0, max),
      apps,
      all: sortGames(games, sort),
      byId,
      collections: visibleCollections.filter((c) => c.games.length > 0),
    };
  } catch (e) {
    console.error("[DeckHomeThemes] library read failed", e);
    lib = { games: [], apps: [], all: [], byId: new Map(), collections: [], error: String(e) };
  }
  libraryCache.delete(key);
  libraryCache.set(key, { at: Date.now(), lib });
  while (libraryCache.size > 8) libraryCache.delete(libraryCache.keys().next().value!);
  return lib;
}

export function listCollectionsForSettings(): { id: string; name: string; count: number }[] {
  try {
    return (source.collections() ?? []).map((c) => ({ id: c.id, name: c.name, count: c.apps.length }));
  } catch {
    return [];
  }
}

// ───────────── actions ─────────────
let previewActions: { launch?: (g: Game) => void; nav?: (what: string) => void } = {};
export function setPreviewActions(a: typeof previewActions) {
  previewActions = a;
}

export function launchGame(g: Game) { beginLaunch(g,previewActions.launch); }

export function openGamePage(g: Game) {
  if (openDestination({place:"game",game:g})) return;
  if (previewActions.nav) return previewActions.nav(`game:${g.appid}`);
  try {
    Navigation.Navigate(`/library/app/${g.appid}`);
  } catch {
    /* ignore */
  }
}

/** Bypass themed destinations so plugins patched into Steam's game page can render. */
export function openNativeGamePage(g: Game) {
  if (previewActions.nav) return previewActions.nav(`native-game:${g.appid}`);
  Navigation.Navigate(`/library/app/${g.appid}`);
}

/** Open Steam's native overlay without passing through themed destinations. */
export function openNativeSteamMenu(){
  if(previewActions.nav)return previewActions.nav("native-mainmenu");
  try{Navigation.OpenMainMenu();}catch{/* Steam may be shutting down */}
}

export type SteamPlace =
  | "library"
  | "store"
  | "friends"
  | "settings"
  | "downloads"
  | "media"
  | "search"
  | "power"
  | "mainmenu"
  | "qam"
  | "browser"
  | "community"
  | "cloud"
  | "notifications";

/** The home sets this so "store" opens the themed store instead of Steam's. */
let storeOpener: (() => void) | null = null;
export function setStoreOpener(f: (() => void) | null) {
  storeOpener = f;
}
export function openSteam(place: SteamPlace | "steamstore") {
  if (place === "store" && storeOpener && getSettings().themedStore !== false) return storeOpener();
  if (place !== "steamstore" && place !== "store" && openDestination({place})) return;
  if (place === "steamstore") place = "store";
  if (previewActions.nav) return previewActions.nav(place);
  try {
    switch (place) {
      case "library":
        return Navigation.NavigateToLibraryTab();
      case "store":
        return Navigation.NavigateToSteamWeb("https://store.steampowered.com/");
      case "friends":
        return Navigation.NavigateToChat();
      case "settings":
        return Navigation.Navigate("/settings");
      case "downloads":
        return Navigation.Navigate("/downloads");
      case "media": {
        const route = findMediaRoute();
        if (route) return Navigation.Navigate(route);
        try {
          return SteamClient.URL.ExecuteSteamURL("steam://open/screenshots");
        } catch {
          return Navigation.Navigate("/media");
        }
      }
      case "search":
        return Navigation.Navigate("/search");
      case "power":
        return Navigation.OpenPowerMenu();
      case "mainmenu":
        return Navigation.OpenMainMenu();
      case "qam":
        return Navigation.OpenQuickAccessMenu();
      case "browser":
        return Navigation.NavigateToExternalWeb("https://www.google.com/");
      case "community":
        return Navigation.NavigateToSteamWeb("https://steamcommunity.com/");
      case "cloud":
        return Navigation.Navigate("/settings/cloud");
      case "notifications":
        return (Navigation as any).OpenQuickAccessMenu(0); // QuickAccessTab.Notifications
    }
  } catch (e) {
    console.error("[DeckHomeThemes] navigation failed", place, e);
  }
}

/** Achievement progress Steam already has cached for the library (no network). */
let previewAch: ((appid: number) => { unlocked: number; total: number } | null) | null = null;
export function setPreviewAchievements(f: typeof previewAch) {
  previewAch = f;
}
export function achievements(g: Game | undefined): { unlocked: number; total: number } | null {
  if (!g) return null;
  if (previewAch) return previewAch(g.appid);
  try {
    const c: any = (globalThis as any).appAchievementProgressCache;
    const e = c?.m_achievementProgress?.mapCache?.get?.(g.appid) ?? c?.GetAchievementProgress?.(g.appid);
    if (e && typeof e === "object" && Number(e.total) > 0) return { unlocked: Number(e.unlocked) || 0, total: Number(e.total) };
  } catch {
    /* ignore */
  }
  return null;
}

export function openAchievements(g: Game) {
  if (openDestination({place:"achievements",game:g})) return;
  if (previewActions.nav) return previewActions.nav(`achievements:${g.appid}`);
  try {
    Navigation.Navigate(`/library/app/${g.appid}/achievements/my/individual`);
  } catch {
    openGamePage(g);
  }
}

// ───────────── formatting helpers ─────────────
/** "Never played" only when there is neither playtime nor a last-played time; a game with a last-played time
 *  but no readable playtime (non-Steam shortcuts) shows when it was last played instead. */
export function fmtPlaytime(min: number, lastPlayed = 0, lastShownElsewhere = false): string {
  if (!min) return !lastPlayed ? t("neverPlayed") : lastShownElsewhere ? t("playtimeNotRecorded") : `${t("lastPlayedPrefix")} ${fmtLastPlayed(lastPlayed)}`;
  if (min < 60) return `${min} ${t("minPlayed")}`;
  const h = min / 60;
  return `${h < 10 ? h.toFixed(1) : Math.round(h)} ${t("hrsPlayed")}`;
}

export function fmtLastPlayed(ts: number): string {
  if (!ts) return "—";
  const d = new Date(ts * 1000);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return t("today");
  if (days === 1) return t("yesterday");
  if (days < 30) return `${days} ${t("daysAgo")}`;
  return d.toLocaleDateString();
}
