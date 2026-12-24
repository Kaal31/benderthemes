// Explicit, bounded services for community pages. Frames cannot choose fetch URLs
// or arbitrary Steam methods; all data comes from the plugin's existing services.
import { Navigation } from "@decky/ui";
import { callable, fetchNoCors } from "@decky/api";
import { readFriends, readNotices } from "../activity";
import { Downloads, pauseDownload, resumeDownload } from "../downloads";
import { loadScreenshots, loadVideos, recordingPlan } from "../media";
import { loadStoreLists, loadStoreDetails, searchStore, fmtPrice } from "../store";
import { getSettings, updateSettings } from "../settings";
import type { HomeApi } from "../common";
import { loadMusic, musicPlayer } from "../musicPlayer";
import { profileAccountKey } from "../profilePicture";
import { activeTheme } from "./registry";

const readShortcutCover = callable<[number, number, "portrait" | "landscape"], string>("read_steam_shortcut_cover");

async function localShortcutCover(appid: number, kind: "portrait" | "landscape"): Promise<string> {
  const key = profileAccountKey();
  if (!/^\d{1,17}$/.test(key)) return "";
  const steamId = BigInt(key);
  const account = steamId >= 76561197960265728n ? steamId - 76561197960265728n : steamId;
  if (account <= 0n || account > 0xffffffffn) return "";
  return readShortcutCover(Number(account), appid >>> 0, kind).catch(() => "");
}

function audioState() {
  const s = musicPlayer.state();
  return { albumId: s.album?.id ?? null, albumName: s.album?.name ?? "", artist: s.album?.artist ?? "", title: s.album?.tracks[s.index]?.title ?? "", index: s.index, playing: s.playing, time: s.time, duration: s.duration, shuffle: s.shuffle, repeat: s.repeat, error: s.error };
}

// Local media thumbnails live on the authenticated media server, outside the
// frame's CSP. Transfer bounded image bytes without widening the sandbox policy.
const imageCache = new Map<string, string>();
async function frameImage(url: string): Promise<string> {
  if (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(url) && url.length <= 12 * 1024 * 1024) return url;
  if (!url || !/^https?:/.test(url)) return "";
  if (imageCache.has(url)) return imageCache.get(url)!;
  try {
    // steamloopback.host is served by Steam/CEF, not by the Decky backend.
    // Read it in the host page before trying the backend HTTP transport.
    let r:Response|undefined;
    if(typeof window!=="undefined"&&typeof window.fetch==="function"){
      const source=new URL(url,window.location.href);
      if(source.hostname==='steamloopback.host'||source.origin===window.location.origin){
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000);
        try{const response=await window.fetch(source.href,{signal:controller.signal});if(response.ok)r=response;}catch{}finally{clearTimeout(timer);}
      }
    }
    r??=await fetchNoCors(url, { method: "GET" });
    if (!r.ok) return "";
    const type = r.headers.get("content-type")?.split(";")[0] ?? "";
    if(Number(r.headers.get("content-length"))>8*1024*1024)return "";
    const buffer = await r.arrayBuffer();
    if (buffer.byteLength > 8 * 1024 * 1024) return "";
    const bytes = new Uint8Array(buffer);
    const signature=String.fromCharCode(...bytes.subarray(0,12));
    const detected=bytes[0]===137&&signature.slice(1,4)==='PNG'?'image/png':bytes[0]===255&&bytes[1]===216?'image/jpeg':signature.startsWith('GIF8')?'image/gif':signature.startsWith('RIFF')&&signature.slice(8,12)==='WEBP'?'image/webp':'';
    const mime=detected||(["image/jpeg","image/png","image/webp","image/gif"].includes(type)?type:'');if(!mime)return "";
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const data = `data:${mime};base64,${btoa(binary)}`;
    if (imageCache.size >= 24) imageCache.delete(imageCache.keys().next().value!);
    imageCache.set(url, data); return data;
  } catch { return ""; }
}

function storeImage(url:string|undefined){if(!url)return "";try{return typeof document!=="undefined"?new URL(url,document.baseURI).href:url;}catch{return "";}}
export async function framePageRequest(op: string, args: any, api: HomeApi, downloads: Downloads) {
  switch (op) {
    case "gameArtwork": {
      if(!Number.isSafeInteger(args?.appid))throw Error("Invalid game");
      const game=api.lib.byId.get(args.appid)??api.library?.byId.get(args.appid);
      if(!game)throw Error("Game is not in the library");
      const kind=args?.kind??"portrait";
      if(!["portrait","landscape","hero","logo"].includes(kind))throw Error("Invalid artwork kind");
      const theme = activeTheme(api.settings);
      const useSteamGrid = game.shortcut && (theme?.id === "wiiflow-default" || theme?.importedBase === "wiiflow-default" || theme?.id === "gameamp");
      if (useSteamGrid && (kind === "portrait" || kind === "landscape")) {
        const url = await localShortcutCover(game.appid, kind);
        if (url) return { appid: game.appid, kind, url };
      }
      const candidates = game.art[kind as keyof typeof game.art];
      // Only the host's known artwork candidates may be read. Pages cannot
      // supply filesystem paths or arbitrary URLs through this service.
      for(const source of [...new Set(candidates)].slice(0,12)){
        const url=await frameImage(storeImage(source));
        if(url)return {appid:game.appid,kind,url};
      }
      if (kind === "portrait") {
        if (useSteamGrid) {
          const url = await localShortcutCover(game.appid, "landscape");
          if (url) return { appid: game.appid, kind, url };
        }
        for (const source of game.art.landscape.slice(0, 6)) {
          const url = await frameImage(storeImage(source));
          if (url) return { appid: game.appid, kind, url };
        }
      }
      return {appid:game.appid,kind,url:""};
    }
    case "notifications": return { items: readNotices().slice(0, 150) };
    case "weather": {
      const city = String(args?.city ?? "").trim().slice(0, 80);
      if (!city) throw Error("Enter a city");
      const result = await fetchNoCors(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
      const place = (await result.json())?.results?.[0];
      if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) throw Error("City not found");
      const response = await fetchNoCors(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`);
      const w = await response.json();
      return { city: place.name, temperature: w.current.temperature_2m, code: w.current.weather_code, high: w.daily.temperature_2m_max[0], low: w.daily.temperature_2m_min[0], forecast: w.daily.time.map((day: string, i: number) => ({ day, high: w.daily.temperature_2m_max[i], low: w.daily.temperature_2m_min[i] })) };
    }
    case "stocks": {
      const symbols = Array.isArray(args?.symbols) ? args.symbols.slice(0, 6) : ["AAPL", "MSFT", "SPY"];
      const items = await Promise.all(symbols.map(async (symbol: unknown) => {
        if (typeof symbol !== "string" || !/^[A-Z^][A-Z0-9.^-]{0,11}$/.test(symbol)) throw Error("Invalid symbol");
        try {
          const r = await fetchNoCors(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`);
          const meta = (await r.json())?.chart?.result?.[0]?.meta;
          if (!Number.isFinite(meta?.regularMarketPrice)) return { symbol, unavailable: true };
          const previous = meta.chartPreviousClose ?? meta.previousClose;
          return { symbol, price: meta.regularMarketPrice, change: previous ? (meta.regularMarketPrice - previous) / previous * 100 : 0, currency: meta.currency, asOf: meta.regularMarketTime };
        } catch { return { symbol, unavailable: true }; }
      }));
      return { items };
    }
    case "social": {
      const text = encodeURIComponent(String(args?.text ?? "").slice(0, 280));
      if (args?.network === "twitter") Navigation.NavigateToSteamWeb(`https://twitter.com/intent/tweet?text=${text}`);
      else if (args?.network === "facebook") Navigation.NavigateToSteamWeb("https://www.facebook.com/");
      else throw Error("Unsupported social network");
      return { ok: true };
    }
    case "videoSource": {
      const v = (await loadVideos()).find(v => v.id === args?.id);
      if (!v) throw Error("Video is no longer available");
      if (v.kind === "file") return { title: v.name, url: v.url };
      const plan = recordingPlan(v, true);
      if (!plan) throw Error("Recording is unavailable");
      return { title: v.name, sequence: plan.sequence, streams: plan.streams.map(s => ({ mime: s.mime, codecs: s.codecs, urls: s.urls, inits: [...(s.inits ?? [])] })) };
    }
    case "audioLibrary": {
      const albums = await loadMusic();
      return { albums: albums.slice(0, 200).map(a => ({ id: a.id, name: a.name, artist: a.artist, appid: a.appid, tracks: a.tracks.slice(0, 500).map(t => ({ id: t.id, title: t.title })) })), state: audioState() };
    }
    case "audio": {
      switch (args?.action) {
        case "state": break;
        case "play": {
          const album = (await loadMusic()).find(a => a.id === args.albumId);
          if (!album || !Number.isInteger(args.index) || args.index < 0 || args.index >= album.tracks.length) throw Error("Track is unavailable");
          musicPlayer.play(album, args.index); break;
        }
        case "toggle": musicPlayer.toggle(); break;
        case "next": musicPlayer.next(); break;
        case "prev": musicPlayer.prev(); break;
        case "shuffle": musicPlayer.setShuffle(!musicPlayer.state().shuffle); break;
        case "repeat": musicPlayer.cycleRepeat(); break;
        case "seek": {
          if (typeof args.time !== "number" || !Number.isFinite(args.time) || args.time < 0 || args.time > musicPlayer.state().duration) throw Error("Invalid seek position");
          musicPlayer.seekTo(args.time); break;
        }
        default: throw Error("Unsupported audio action");
      }
      return audioState();
    }
    case "friends": return { items: readFriends().slice(0, 250).map(f => ({ id: f.id, name: f.name, online: f.online, game: f.game, appid: f.appid })) };
    case "downloads": return { items: downloads.items.slice(0, 150) };
    case "download": {
      if (!downloads.byApp.has(args?.appid) || !["pause", "resume"].includes(args?.action)) throw Error("Download is no longer in the queue");
      if (args.action === "pause") pauseDownload(args.appid); else resumeDownload(args.appid);
      return { ok: true };
    }
    case "store": {
      const tab = args?.tab;
      if (!["featured", "specials", "top", "new", "soon", "search"].includes(tab)) throw Error("Unknown store section");
      const list = tab === "search" ? await searchStore(String(args?.query ?? "").slice(0, 120)) : (await loadStoreLists())[tab] ?? [];
      return { items: list.slice(0, 40).map(g => ({ ...g, header:storeImage(g.header), capsule:storeImage(g.capsule), priceText: g.free ? "Free to Play" : fmtPrice(g.price, g.currency) })) };
    }
    case "storeDetails": {
      if (!Number.isSafeInteger(args?.appid) || args.appid <= 0) throw Error("Invalid app");
      const detail=await loadStoreDetails(args.appid);
      return detail?{...detail,header:storeImage(detail.header),screenshots:detail.screenshots.map(storeImage)}:detail;
    }
    case "checkout": {
      if (!Number.isSafeInteger(args?.appid) || args.appid <= 0) throw Error("Invalid app");
      Navigation.NavigateToSteamWeb(`https://store.steampowered.com/app/${args.appid}/`);
      return { ok: true };
    }
    case "media": {
      const [shots, videos] = await Promise.all([loadScreenshots(), loadVideos()]);
      const offset = Number.isSafeInteger(args?.offset) ? Math.max(0, Math.min(100000, args.offset)) : 0;
      return {
        shots: await Promise.all(shots.slice(offset, offset + 12).map(async s => ({ ...s, url: await frameImage(s.url) }))),
        videos: await Promise.all(videos.slice(offset, offset + 12).map(async v => ({ id: v.id, name: v.name, appid: v.appid, duration: v.duration, thumb: await frameImage(v.thumb), kind: v.kind }))),
        totalShots: shots.length, totalVideos: videos.length,
      };
    }
    case "video": {
      const v = (await loadVideos()).find(v => v.id === args?.id);
      if (!v) throw Error("Video is no longer available");
      api.playVideo(v); return { ok: true };
    }
    case "settings": {
      const key = args?.key;
      if (key !== undefined) {
        if (["sfxVolume", "musicVolume"].includes(key)) {
          if (!Number.isInteger(args?.value) || args.value < 0 || args.value > 100) throw Error("Invalid volume");
          updateSettings({ [key]: args.value });
        } else if (["animations", "clock24", "sounds", "tvMode"].includes(key) && typeof args?.value === "boolean") {
          updateSettings({ [key]: args.value });
        } else throw Error("Unsupported setting");
      }
      const s = getSettings(); return { animations: s.animations, clock24: s.clock24, sounds: s.sounds, tvMode: s.tvMode, sfxVolume: s.sfxVolume, musicVolume: s.musicVolume };
    }
    default: throw Error("Page service is unavailable. Update ThemeHub to use live pages.");
  }
}
