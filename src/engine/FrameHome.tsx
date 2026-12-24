import { t as localText } from "../i18n";
import {gameChoiceLabel} from "../gameFilters";
import {startupIntroEnabled} from '../startupPreferences';
import {selectedIntroFile} from '../introIdentity';
import {reportError,logInfo} from "../diag";
import {GameAmpHome} from "../themes/GameAmp";
import {GlassHome} from "../themes/Glass";
import { BundledThemeSurface, hasBundledRenderer, NativeThemePort } from "./BundledThemeSurface";
import { frameRoute, FrameRoute } from "./frameNavigation";
import {prepareThemeResources,themeResourcesReady,ResourceProgress} from "../themeResources";
import {ThemeResourceProgress} from "../ThemeResourceProgress";
// HTML theme host: compiled native surfaces for trusted bundled themes, isolated frames for imported HTML.
//
// The interface is an HTML page from the theme's folder. It runs in an iframe
// with sandbox="allow-scripts" and no allow-same-origin, so it gets an opaque
// origin: it can't read this page, Steam's page or SteamClient, and has no
// cookies or storage. The plugin's server adds a Content-Security-Policy to the
// page (see py_modules/data_themes.py: frame_csp) that blocks every network
// request. connect-src doesn't cover navigation, so the iframe here opens the
// plugin's wrapper page (data_themes.py: frame_wrapper), which holds the theme
// page in a second sandboxed frame whose frame-src allows only the theme's own
// folder: the interface can't carry the library away by navigating itself.
// The wrapper only passes messages through in both directions.
//
// It talks to the engine only through postMessage, with the short list of
// messages below (docs/THEME-FORMAT.md describes them for theme authors).
// Every request is checked here; the worst a theme can do is look bad or
// launch one of the user's own games.
import { useEffect, useMemo, useRef, useState } from "react";
import { useHome } from "../common";
import { Btn, Hints, Press, ThemeRoot } from "../input";
import { Game, gameIconUrls, openSteam, SteamPlace } from "../library";
import {artworkCandidates} from '../artworkCandidates';
import {artworkMode,artworkThemeKey,useSquareArtworkMap} from '../squareArtwork';
import { getSettings, updateSettings } from "../settings";
import { fmtTime, playSound, SOUND_FILES, SoundKind, useSteamStatus } from "../steam";
import { activeTheme, iconMap, slotAccent, slotUrl, frameUrl, themeFileUrl } from "./registry";
import { themeAudioBands } from "../themeAudio";
import { useDownloads } from "../downloads";
import { framePageRequest } from "./framePages";
import { useReportFocus } from "../focus";

export const FRAME_PROTOCOL = 1;
const BUTTONS: Btn[] = ["up", "down", "left", "right", "a", "b", "x", "y", "menu", "l1", "r1"];
const PLACES: SteamPlace[] = ["library", "store", "friends", "settings", "downloads", "search", "power", "mainmenu"];
const MAX_SAVE = 64 * 1024;

/** What an interface may know about a game: no Steam objects, only plain data. */
function publicGame(g: Game, abs: (u: string) => string, mode:ReturnType<typeof artworkMode>, squares:Record<string,string>) {
  const art = (list: string[]) => [...new Set(list)].map(abs);
  const icons=gameIconUrls(g),tile=artworkCandidates(g,mode,squares[String(g.appid)],icons);
  const override=mode!=='covers'&&(mode!=='auto'||!!squares[String(g.appid)]);
  return {
    appid: g.appid,
    gameid: g.gameid,
    shortcut: g.shortcut,
    name: g.name,
    installed: g.installed,
    lastPlayed: g.lastPlayed,
    playtime: g.playtime,
    kind: g.kind,
    art: { portrait: art(override?tile:g.art.portrait), landscape: art(override?tile:g.art.landscape), hero: art(g.art.hero), logo: art(g.art.logo), icon:art(icons), tile:art(tile), mode, override },
  };
}

export function FrameHome({previewAppid,onPreviewClose}:{previewAppid?:number;onPreviewClose?:()=>void}={}) {
 const api=useHome(),theme=activeTheme(api.settings);
 return theme?.source==="bundled"&&["blue-glass","ios6","gameamp"].includes(theme.id)?<NativeMediaGate id={theme.id}>{theme.id==="gameamp"?<GameAmpHome/>:<GlassHome ios={theme.id==="ios6"}/>}</NativeMediaGate>:<LegacyFrameHome previewAppid={previewAppid} onPreviewClose={onPreviewClose}/>;
}
export function NativeMediaGate({id,children}:{id:string;children:import("react").ReactNode}){
 const api=useHome();
 const [state,setState]=useState<{id:string;ready:boolean;error?:string;progress?:ResourceProgress}>({id,ready:themeResourcesReady(id)}),[attempt,retry]=useState(0);
 useEffect(()=>{let alive=true;setState({id,ready:themeResourcesReady(id)});void prepareThemeResources(id,progress=>{if(alive)setState({id,ready:false,progress});}).then(()=>{if(alive)setState({id,ready:true});}).catch(e=>{if(alive)setState({id,ready:false,error:String(e)});});return()=>{alive=false;};},[id,attempt]);
 return themeResourcesReady(id)||(state.id===id&&state.ready)?<>{children}</>:<ThemeRoot hints={{a:state.error?"Retry download":undefined,y:"Options"}} onInput={({btn})=>{if(btn==="a"&&state.error){retry(n=>n+1);return true;}if(btn==="y"||btn==="menu"){api.openSettings();return true;}return false;}}><ThemeResourceProgress id={id} progress={state.progress} error={state.error} retry={()=>retry(n=>n+1)}/></ThemeRoot>;
}
function LegacyFrameHome({previewAppid,onPreviewClose}:{previewAppid?:number;onPreviewClose?:()=>void}) {
  const api = useHome();
  const squares=useSquareArtworkMap(artworkThemeKey(api.settings));
  const mode=artworkMode(api.settings);
  const downloads = useDownloads();
  const status = useSteamStatus();
  const requests = useRef({ at: 0, count: 0, pending: 0 });
  const lastFrameTiming = useRef(0);
  const theme = activeTheme(api.settings);
  const wiiflowTiming = theme?.id.startsWith("wiiflow-") === true;
  const [media,setMedia]=useState<{id?:string;ready:boolean;error?:string;progress?:ResourceProgress}>({ready:false});
  const [mediaAttempt,setMediaAttempt]=useState(0);
  useEffect(()=>{
    let alive=true;
    setMedia({id:theme?.id,ready:theme?.source!=="bundled"||themeResourcesReady(theme.id)});
    if(theme?.source==="bundled")void prepareThemeResources(theme.id,progress=>{if(alive)setMedia({id:theme.id,ready:false,progress});}).then(()=>{if(alive)setMedia({id:theme.id,ready:true});}).catch(error=>{if(alive)setMedia({id:theme.id,ready:false,error:String(error)});});
    return()=>{alive=false;};
  },[theme?.id,theme?.source,mediaAttempt]);
  const frameAvailable=theme?.source!=="bundled"||themeResourcesReady(theme.id)||(media.id===theme.id&&media.ready);
  const frame = useRef<HTMLIFrameElement>(null);
  const nativePort=useRef<NativeThemePort|null>(null);
  const nativeReceive=useRef<((message:Record<string,unknown>)=>void)|null>(null);
  const isNative=theme?.source==="bundled"&&["gamecube","wiiflow-default"].includes(theme.id)&&hasBundledRenderer(theme.id);
  const [ready, setReady] = useState<{ handles: Set<Btn>; textInput: boolean } | null>(null);
  const [hints, setHints] = useState<Hints>({});
  const [focusedAppid, setFocusedAppid] = useState<number | null>(null);
  useReportFocus(focusedAppid === null ? undefined : api.lib.byId.get(focusedAppid));
  const lastLaunch = useRef(0);
  const entry = theme?.frame?.entry ?? "index.html";
  const [routes, setRoutes] = useState<FrameRoute[]>([]);
  const route = routes[routes.length - 1] ?? { path: entry, fragment: "", params: {} };
  const generation = useRef(0), client = useRef<string | null>(null);
  const replyPort=useRef<MessagePort|null>(null);
  const [pageError, setPageError] = useState(false);
  const [connectionError,setConnectionError] = useState("");
  const connectionFailed=useRef(false);
  const [reload, setReload] = useState(0);
  const changeRoute = (next: FrameRoute | null, replace = false) => {
    if (!next) return;
    generation.current++; setPageError(false);
    if (next.path !== route.path) { setReady(null); setHints({}); setFocusedAppid(null); client.current = null; }
    setRoutes(prev => replace ? [...prev.slice(0, -1), next] : [...(prev.length ? prev : [{ path: entry, fragment: "", params: {} }]), next].slice(-32));
  };
  const back = () => {
    if (routes.length <= 1) return false;
    generation.current++; setPageError(false);
    if (routes[routes.length - 2]?.path !== route.path) { setReady(null); setHints({}); setFocusedAppid(null); client.current = null; }
    setRoutes(prev => prev.slice(0, -1)); return true;
  };
  const recoverConnection=()=>{
    replyPort.current?.close();replyPort.current=null;
    connectionFailed.current=false;setConnectionError("");
    if(!back()){setPageError(false);setReady(null);client.current=null;generation.current++;setReload(n=>n+1);}
  };
  const url = theme?.frame ? frameUrl(theme, route.path) : null; // the wrapper page, never the theme page directly

  const post = (msg: Record<string, unknown>) => {
    try {
      const message={ dht: FRAME_PROTOCOL, ...msg, ...(msg.type === "state" ? { active: !((nativePort.current?.ownerDocument??frame.current?.ownerDocument)?.hidden ?? false) && !api.busy } : {}), clientId: client.current };
      if(!isNative&&replyPort.current)replyPort.current.postMessage(message);
      else (isNative?nativePort.current:frame.current?.contentWindow)?.postMessage(message, "*");
    } catch (error) {
      connectionFailed.current=true;reportError(`Theme ${theme?.id??"frame"} message delivery`,error);
      setConnectionError(error instanceof Error?error.message:String(error));
      setPageError(true);
    }
  };

  // What the interface receives: games, a few settings, and its own saved data.
  const state = useMemo(() => {
    const doc = nativePort.current?.ownerDocument ?? frame.current?.ownerDocument ?? document;
    const abs = (u: string) => {
      try {
        return new URL(u, doc.baseURI).href;
      } catch {
        return "";
      }
    };
    const s = api.settings;
    return {
      theme: theme ? { id: theme.id, name: theme.name } : null,
      user: api.user,
      avatar: status.avatar ?? null,
      settings: { clock24: s.clock24, animations: s.animations, sounds: s.sounds, tvMode: s.tvMode, accent: slotAccent(s) ?? null, startupIntro: startupIntroEnabled(s)&&!s.startupSplash&&!selectedIntroFile(s)&&!slotUrl('bootVideo',s) },
      // the theme's slots after mix and match: files from data themes only
      slots: { wallpaper: slotUrl("wallpaper", s) ?? null, bootVideo: slotUrl("bootVideo", s) ?? null, launchVideo: slotUrl("launchVideo", s) ?? null, font: slotUrl("font", s) ?? null, icons: iconMap(s) },
      games: api.lib.games.map((g) => publicGame(g, abs, mode, squares)),
      // Separate full catalog for in-theme Library views; Home keeps its selection.
      libraryLabel: gameChoiceLabel(s,"library"),
      libraryAllGames: api.library.all.map((g) => publicGame(g, abs, mode, squares)),
      libraryGames: api.library.games.map((g) => publicGame(g, abs, mode, squares)),
      libraryCollections: api.library.collections.map((c) => ({ id: c.id, name: c.name, appids: c.games.map((g) => g.appid) })),
      apps: api.lib.apps.map((g) => publicGame(g, abs, mode, squares)),
      collections: api.lib.collections.map((c) => ({ id: c.id, name: c.name, appids: c.games.map((g) => g.appid) })),
      saved: theme ? s.frameData[theme.id] ?? null : null,
      previewAppid,
      busy: api.busy,
      route: { ...route, canGoBack: routes.length > 1 },
      active: !((nativePort.current?.ownerDocument??frame.current?.ownerDocument)?.hidden ?? false) && !api.busy,
      capabilities: { pages: 1, audio: 1, focus: 1, navigation: 1, lifecycle: 1, savePatch: 1, frameTiming: wiiflowTiming ? 1 : 0 },
    };
  }, [squares, mode, previewAppid, api.lib, api.library, api.settings, api.user, api.busy, status.avatar, theme?.id, ready, routes]);

  useEffect(() => {
    if (ready) post({ type: "state", ...state });
  }, [state]);

  // The same bounded spectrum is available to every frame theme.
  useEffect(() => {
    if (!ready) return;
    const doc = nativePort.current?.ownerDocument ?? frame.current?.ownerDocument ?? document;
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer); timer = undefined;
      const active = !doc.hidden && !api.busy;
      post({ type: "lifecycle", active });
      if (active) timer = setInterval(() => post({ type: "audio", bands: themeAudioBands() }), 50);
    };
    sync(); doc.addEventListener("visibilitychange", sync);
    return () => { clearInterval(timer); doc.removeEventListener("visibilitychange", sync); };
  }, [ready, theme?.id, url, api.busy]);

  // Messages from the interface. Only our own iframe is listened to.
  useEffect(() => {
    if (!frameAvailable) return;
    const view = frame.current?.ownerDocument.defaultView ?? window;
    const find = (appid: unknown) => (typeof appid === "number" ? api.lib.byId.get(appid) : undefined);
    const onMessage = (e: MessageEvent) => {
      if (!isNative&&(!frame.current || e.source !== frame.current.contentWindow)) return;
      const m = e.data;
      if (!m || typeof m !== "object" || m.dht !== FRAME_PROTOCOL || typeof m.type !== "string") return;
      if (m.type !== "ready" && client.current && m.clientId !== client.current) return;
      switch (m.type) {
        case "wiiflowFrameTiming": {
          if (!wiiflowTiming || !client.current || Date.now() - lastFrameTiming.current < 1000) return;
          const data = m.data;
          if (!data || typeof data !== "object") return;
          // Accept only bounded numeric counters and timing summaries from a frame.
          const number = (value: unknown, limit: number) =>
            typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= limit ? value : null;
          const summary: Record<string, unknown> = {};
          for (const key of ["frameMs", "drawCpuMs", "renderSubmitMs", "syncCpuMs"]) {
            const item = data[key];
            if (!item || typeof item !== "object") return;
            const count = number(item.count, 100000), avg = number(item.avg, 3600000);
            const p95 = number(item.p95, 3600000), max = number(item.max, 3600000);
            if (count === null || avg === null || p95 === null || max === null) return;
            summary[key] = { count, avg, p95, max };
          }
          for (const key of ["over25ms", "over50ms", "visibleCases", "cachedCovers", "width", "height", "libraryGames"]) {
            const value = number(data[key], 1000000);
            if (value === null) return;
            summary[key] = value;
          }
          lastFrameTiming.current = Date.now();
          logInfo(`[wiiflow-frame-timing] ${theme?.id} ${JSON.stringify(summary)}`);
          return;
        }
        case "runtimeError": {
          if(typeof m.message!=="string")return;
          const message=m.message.slice(0,600);
          connectionFailed.current=true;setConnectionError(message);setPageError(true);
          reportError(`Theme ${theme?.id??"frame"} startup`,new Error(message));
          return;
        }
        case "navigate": {
          const next = frameRoute(m.path, route.path, m.params ?? {});
          if (!next) { post({ type: "navigationError", error: "Choose an HTML page inside this theme." }); return; }
          changeRoute(next, m.replace === true); return;
        }
        case "back": { back(); return; }
        case "savePatch": {
          if (!theme || !m.data || typeof m.data !== "object" || Array.isArray(m.data)) return;
          updateSettings(p => {
            const data = { ...(p.frameData[theme.id] ?? {}), ...m.data };
            try { if (JSON.stringify(data).length > MAX_SAVE) return {}; } catch { return {}; }
            return { frameData: { ...p.frameData, [theme.id]: data } };
          }); return;
        }
        case "focus": {
          if (m.appid === null) setFocusedAppid(null);
          else if (find(m.appid)) setFocusedAppid(m.appid);
          return;
        }
        case "pageRequest": {
          if (!Number.isSafeInteger(m.requestId) || typeof m.op !== "string") return;
          const budget = requests.current;
          if (Date.now() - budget.at > 1000) { budget.at = Date.now(); budget.count = 0; }
          if (++budget.count > 12 || budget.pending >= 4) {
            post({ type: "pageResult", requestId: m.requestId, error: "Too many page requests. Try again." }); return;
          }
          budget.pending++;
          const target = frame.current?.contentWindow, requestGeneration = generation.current;
          void framePageRequest(m.op, m.args, api, downloads).then(
            data => { if (target === frame.current?.contentWindow && requestGeneration === generation.current) post({ type: "pageResult", requestId: m.requestId, data }); },
            () => { if (target === frame.current?.contentWindow && requestGeneration === generation.current) post({ type: "pageResult", requestId: m.requestId, error: "Could not load this data. Please try again." }); }
          ).finally(() => { budget.pending--; });
          return;
        }
        case "ready": {
          if(connectionFailed.current)return;
          const id = typeof m.clientId === "string" ? m.clientId.slice(0, 100) : null;
          if(client.current!==id){replyPort.current?.close();replyPort.current=null;}
          // Only a ready message from this frame (checked above) can establish
          // the return channel. The wrapper forwards the transferred port.
          if(!isNative&&e.ports?.[0]){replyPort.current?.close();replyPort.current=e.ports[0];}
          if (client.current !== id) {generation.current++;logInfo(`Theme ${theme?.id??"frame"} connected (${isNative?"native":replyPort.current?"imported port":"imported window"}; ${state.games.length} Home games, ${state.libraryGames.length} Library games)`);}
          client.current = id;
          setPageError(false);setConnectionError("");
          const handles = new Set<Btn>((Array.isArray(m.handles) ? m.handles : []).filter((b: unknown): b is Btn => BUTTONS.includes(b as Btn)));
          setReady({ handles, textInput: m.textInput === true });
          post({ type: "state", ...state });
          return;
        }
        case "hints": {
          const h: Hints = {};
          for (const k of ["a", "x", "y", "menu"] as const) if (typeof m[k] === "string") h[k] = m[k].slice(0, 24);
          setHints(h);
          return;
        }
        case "sound":
          if (typeof m.name === "string" && m.name in SOUND_FILES) playSound(m.name as SoundKind);
          return;
        case "launch": {
          const g = find(m.appid);
          if (!g || Date.now() - lastLaunch.current < 1500) return;
          lastLaunch.current = Date.now();
          api.activate(g, () => api.launch(g));
          return;
        }
        case "details": {
          const g = find(m.appid);
          if (g) api.details(g);
          return;
        }
        case "open":
          if (m.place === "options") api.openSettings();
          else if (m.place === "steamHome") api.showSteamHome();
          else if (PLACES.includes(m.place)) openSteam(m.place);
          return;
        case "save": {
          if (!theme) return;
          let size = Infinity;
          try {
            size = JSON.stringify(m.data ?? null).length;
          } catch {
            /* not plain data */
          }
          if (size <= MAX_SAVE) {
            if (find(m.data?.lastAppid)) setFocusedAppid(m.data.lastAppid);
            updateSettings((p) => ({ frameData: { ...p.frameData, [theme.id]: m.data ?? null } }));
          }
          return;
        }
      }
    };
    if(isNative){nativeReceive.current=message=>onMessage({data:message} as MessageEvent);return()=>{nativeReceive.current=null;};}
    view.addEventListener("message", onMessage);
    return () => view.removeEventListener("message", onMessage);
  }, [api, state, theme?.id, downloads, routes, frameAvailable, isNative]);

  // Legacy interfaces return focus to the host. Interfaces with their own DOM
  // keyboard handler opt in to textInput so search/editor fields keep focus.
  useEffect(() => {
    const el = frame.current;
    const view = el?.ownerDocument?.defaultView;
    if (!el || !view || ready?.textInput) return;
    const onBlur = () => setTimeout(() => {
      if (el.ownerDocument.activeElement === el) el.blur();
    }, 0);
    view.addEventListener("blur", onBlur);
    return () => view.removeEventListener("blur", onBlur);
  }, [url, ready?.textInput]);

  useEffect(() => { setReady(null); setFocusedAppid(null); }, [url]);
  useEffect(()=>{connectionFailed.current=false;setConnectionError("");},[url,theme?.id,theme?.revision,reload]);
  useEffect(()=>()=>{replyPort.current?.close();replyPort.current=null;},[url,theme?.id,theme?.revision,reload]);
  useEffect(() => { setRoutes([]); setReady(null); setHints({}); setPageError(false);setConnectionError(""); client.current = null; generation.current++; }, [theme?.id, theme?.revision]);
  useEffect(() => {
    if (ready || !url || !frameAvailable || isNative) return;
    const timer = setTimeout(() => {setPageError(true);reportError(`Theme ${theme?.id??"frame"} startup`,new Error("No response to the theme connection handshake"));}, 8000);
    return () => clearTimeout(timer);
  }, [url, ready, reload, frameAvailable, isNative]);

  const onInput = (p: Press) => {
    if(pageError){
      if(p.btn==="a"){recoverConnection();return true;}
      if(p.btn==="y"||p.btn==="menu"){api.openSettings();return true;}
      if(p.btn==="b"){if(!back())api.showSteamHome();return true;}
      return false;
    }
    if(p.btn==="b"&&onPreviewClose){onPreviewClose();return true;}
    if (!frameAvailable && media.error && p.btn === "a") { setMediaAttempt(n=>n+1); return true; }
    if (p.btn === "b" && (!ready || pageError) && back()) return true;
    if (ready?.handles.has(p.btn)) {
      post({ type: "input", btn: p.btn, repeat: p.repeat });
      return true;
    }
    if (p.btn === "y" || p.btn === "menu") {
      api.openSettings();
      return true;
    }
    return false; // Ⓑ and anything else go back to Steam
  };

  return (
    <ThemeRoot nativeControlFocus={isNative&&theme?.id==="wiiflow-default"} onInput={onInput} hints={{ y: "Options", ...hints, ...(pageError?{a:"Retry",b:"Back",y:"Options"}:{}), ...(!frameAvailable&&media.error?{a:"Retry download"}:{}) }}>
      {pageError && <div role="alert" style={{position:"absolute",inset:0,zIndex:5,background:"#16202bf2",padding:48,color:"white"}}>{localText("frameNotConnected")}{connectionError&&<p>{connectionError}</p>}<button onClick={recoverConnection}>{localText("backToWorkingPage")}</button></div>}
      {!frameAvailable?<ThemeResourceProgress id={theme?.id??""} progress={media.progress} error={media.error} retry={()=>setMediaAttempt(n=>n+1)}/>:isNative&&theme ? (
        <BundledThemeSurface key={`${theme.id}:${reload}`} id={theme.id} base={themeFileUrl(theme, "")!} port={nativePort} onMessage={message=>nativeReceive.current?.(message)}/>
      ):url ? (
        <iframe
          ref={frame}
          key={`${url}:${reload}:${theme?.revision ?? ""}`}
          src={url}
          title={theme?.name ?? "Community theme"}
          // allow-scripts only: an opaque origin, no forms, popups, navigation of the top page, or storage
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          allow=""
          tabIndex={-1}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "#000" }}
        />
      ) : (
        <FrameMissing name={theme?.name} />
      )}
    </ThemeRoot>
  );
}

function FrameMissing({ name }: { name?: string }) {
  const s = getSettings();
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "#101216", color: "#d6d9de", font: '20px "Motiva Sans", Arial, sans-serif', textAlign: "center", padding: 40 }}>
      <div>
        <div style={{ fontSize: 28, marginBottom: 12 }}>{name ?? "Community interface"}</div>
        <div style={{ opacity: 0.75 }}>{localText("frameCouldNotOpen")}</div>
        <div style={{ opacity: 0.5, marginTop: 24, fontSize: 16 }}>{fmtTime(new Date(), s.clock24)}</div>
      </div>
    </div>
  );
}
