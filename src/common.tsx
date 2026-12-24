import { localizeLabel, t } from "./i18n";
import {SafeImage} from './SafeImage';
import {useContinueBackground,ContinueBackgroundLayer} from "./continueBackgrounds";
import {artworkMode,artworkThemeKey,useSquareArtwork} from './squareArtwork';
import {WiiuGameIcon} from './themes/WiiuGameIcon';
import { gameChoice, gameChoiceLabel, gameFilterKey } from "./gameFilters";
// Shared building blocks for the themes: images with fallbacks, a small
// original icon set, an in-theme options menu, and the shared home context.
import { DownloadBar } from "./downloadUi";
import { PS1_MENU } from "./themes/ps1Styles";
import { IISU_MENU } from "./themes/iisuStyles";
import { createContext, CSSProperties, ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Btn, Press } from "./input";
import { Game, Library, listCollectionsForSettings } from "./library";
import type { LocalVideo } from "./media";
import { playSound } from "./steam";
import { CaseArt, CASE_THEMES } from "./CaseArt";
import { getSettings, onSettingsChange, sharedSettingsKey, updateSettings, Settings, ThemeId } from "./settings";
import { mediaMenuItem, presetItems, retrovisionCassetteItems, themeSettingsItems } from "./themeSettingsMenu";
import { style as themeStyle } from "./engine/themeStyles";
import { iconUrl } from "./engine/registry";
import {useAvatarRendererMode} from './x360AvatarSettings';

// ───────────── home context ─────────────
export interface HomeApi {
  /** Home selection, including its source and size limit. */
  lib: Library;
  /** Complete visible Steam game library, independent of Home selection. */
  library: Library;
  settings: Settings;
  /** Ⓐ on a game, honouring the user's "Ⓐ does" setting. `themeDefault` is the theme's own behaviour. */
  activate: (g: Game, themeDefault: () => void) => void;
  launch: (g: Game) => void;
  details: (g: Game) => void;
  nativeMenu: (g: Game, anchor?: EventTarget) => void;
  switchTheme: (id: ThemeId) => void;
  showSteamHome: () => void;
  openSettings: () => void;
  openGameFilter: (page: "home" | "library") => void;
  openMedia: (appid?: number, index?: number) => void; // screenshot gallery
  playTrailer: (g: Game) => void; // full-screen store trailer
  playVideo: (v: LocalVideo) => void; // a video stored on the Deck
  user: string;
  busy: boolean; // a full-screen overlay (gallery, player) is open
}
export const HomeCtx = createContext<HomeApi | null>(null);
export function useHome(): HomeApi {
  const h = useContext(HomeCtx);
  if (!h) throw new Error("useHome outside HomeCtx");
  return h;
}

/** A theme can place this beside its existing shelf heading without adding a toolbar. */
export function GameFilterButton({page="home"}:{page?:"home"|"library"}) {
  const api=useHome();
  const choice=gameChoice(api.settings,page);
  const name=choice.source.startsWith("col:") ? api.library.collections.find(c=>c.id===choice.source.slice(4))?.name : undefined;
  return <button data-game-filter={page} aria-label={`${page === "home" ? "Home" : "Library"} game filter`} onClick={()=>api.openGameFilter(page)} style={{font:"inherit",fontSize:13,padding:"4px 10px",border:"1px solid currentColor",borderRadius:4,color:"inherit",background:"transparent",cursor:"pointer",whiteSpace:"nowrap"}}>{name??gameChoiceLabel(api.settings,page)} ▾</button>;
}

// ───────────── images ─────────────
const loadedArtSources = new Map<string, number>();
export function preferredArtSource(srcs: string[]): string | undefined {
  const candidates=srcs.filter(src=>!!src.trim());
  return candidates[loadedArtSources.get(JSON.stringify(candidates)) ?? 0];
}

/** A stalled first URL should not leave the front sheet showing initials. Give the
 * preferred image a head start, then try one other image of this same game
 * while it decodes. The preferred image still wins when it arrives. */
function PendingCover({src,style,fallback}:{src:string;style?:CSSProperties;fallback:ReactNode}){
  const [show,setShow]=useState(false);
  useEffect(()=>{
    const timer=setTimeout(()=>setShow(true),150);
    return ()=>clearTimeout(timer);
  },[]);
  return show ? <SafeImage src={src} draggable={false} style={{objectFit:"cover",display:"block",...style}} fallback={fallback}/> : <>{fallback}</>;
}

/** <img> that walks through candidate URLs until one loads; shows `fallback` when none do. */
export function Img({
  srcs: suppliedSrcs,
  style,
  className,
  fallback,
  fit = "cover",
  position,
  rememberSource = false,
  quickCover = false,
}: {
  quickCover?: boolean;
  srcs: string[];
  style?: CSSProperties;
  className?: string;
  fallback?: ReactNode;
  fit?: "cover" | "contain";
  position?: string;
  rememberSource?: boolean;
}) {
  const srcs=suppliedSrcs.filter(src=>!!src.trim());
  const key = rememberSource ? JSON.stringify(srcs) : srcs.join("|");
  const preferred = rememberSource ? loadedArtSources.get(key) ?? 0 : 0;
  const [attempt, setAttempt] = useState({ key, i: preferred, retry: false });
  if (attempt.key !== key) setAttempt({key, i:preferred, retry:false});
  const {i, retry} = attempt.key === key ? attempt : {i: preferred, retry: false};
  if (i >= srcs.length) return <>{fallback !== undefined ? fallback : <div className={className} style={{ ...style, background: "linear-gradient(135deg,#2a3346,#151b26)" }} />}</>;
  const alternate = quickCover && i === 0 && !retry ? srcs.find(url=>url!==srcs[0] && !/^https?:/i.test(url)) ?? srcs.find(url=>url!==srcs[0]) : undefined;
  return (
    <SafeImage
      {...(quickCover ? {fetchpriority:"high"} : {})}
      className={className}
      src={srcs[i]}
      fallback={alternate ? <PendingCover key={alternate} src={alternate} style={style} fallback={fallback}/> : fallback !== undefined ? fallback : <div className={className} style={{...style,background:"linear-gradient(135deg,#2a3346,#151b26)"}}/>}
      draggable={false}
      onLoad={rememberSource ? () => {
        loadedArtSources.delete(key);
        loadedArtSources.set(key, i);
        if (loadedArtSources.size > 256) loadedArtSources.delete(loadedArtSources.keys().next().value!);
      } : undefined}
      onError={() => {
        if (preferred === i && i > 0 && !retry) {
          loadedArtSources.delete(key);
          setAttempt({key, i:0, retry:true});
        } else setAttempt({key, i:i+1, retry});
      }}
      style={{ objectFit: fit, objectPosition: position, display: "block", ...style }}
    />
  );
}

/** Placeholder art: the game's initials on a colour derived from its name. */
export function NameArt({ name, style }: { name: string; style?: CSSProperties }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div data-game-art-fallback=""
      style={{
        background: `linear-gradient(135deg, hsl(${h},55%,42%), hsl(${(h + 40) % 360},60%,22%))`,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: "2em",
        letterSpacing: 1,
        ...style,
      }}
    >
      {initials || "?"}
    </div>
  );
}

/** Game art of a kind, with a name placeholder when Steam has none. */
function BaseGameArt({
  g,
  kind,
  style,
  position,
  fit,
  flat = false,
  logoFallback = null,
  rememberSource = false,
  quickCover = false,
}: {
  quickCover?: boolean;
  logoFallback?: ReactNode;
  raw?: boolean; // internal artwork composition: avoid applying a tile mode recursively
  flat?: boolean;
  g: Game;
  kind: keyof Game["art"];
  style?: CSSProperties;
  position?: string;
  fit?: "cover" | "contain";
  rememberSource?: boolean;
}) {
  const home = useContext(HomeCtx);
  const srcs = gameArtSources(g,kind);
  const casing = !flat && kind === "portrait" && home && CASE_THEMES.includes(home.settings.theme) && home.settings.coverStyles?.[home.settings.theme] === "case3d";
  const image = <Img srcs={srcs} rememberSource={rememberSource} quickCover={quickCover} style={casing ? {width:"100%",height:"100%"} : style} position={position} fit={fit} fallback={kind === "logo" ? logoFallback : <NameArt name={g.name} style={casing ? {width:"100%",height:"100%"} : style} />} />;
  const bar = kind === "portrait" || kind === "landscape" ? <DownloadBar appid={g.appid} /> : null;
  return casing ? <CaseArt name={g.name} theme={home.settings.theme} style={style} motion={home.settings.animations}>{image}{bar}</CaseArt> : <>{image}{bar}</>;
}

export function gameArtSources(game: Game, kind: keyof Game["art"]): string[] {
  if (kind === "landscape") return [...game.art.landscape, ...game.art.portrait];
  if (kind === "portrait") return [...game.art.portrait, ...game.art.landscape];
  return game.art[kind];
}

/** Per-theme square artwork affects game tiles, never hero/logo requests. */
export function GameArt(props:Parameters<typeof BaseGameArt>[0]){
 const home=useContext(HomeCtx);
 return !props.raw&&home&&(props.kind==='portrait'||props.kind==='landscape')?<ConfiguredGameArt {...props} settings={home.settings}/>:<BaseGameArt {...props}/>;
}
function ConfiguredGameArt({settings,...props}:Parameters<typeof BaseGameArt>[0]&{settings:Settings}){
 const mode=artworkMode(settings),custom=useSquareArtwork(artworkThemeKey(settings),props.g.appid);
 if(mode==='auto'&&!custom||mode==='covers')return <BaseGameArt {...props}/>;
 return <div data-theme-game-artwork={mode} style={{position:'relative',width:'100%',height:'100%',...props.style}}><WiiuGameIcon game={props.g}/><DownloadBar appid={props.g.appid}/></div>;
}

// ───────────── icons (original, monochrome, 24×24 grid) ─────────────
/** Game backgrounds can show the whole artwork without changing tile sizing. */
export function GameHero({ g, theme, blurred = false }: { g: Game; theme: ThemeId; blurred?: boolean }) {
  const { settings,busy } = useHome();
  const continueMedia=useContinueBackground(settings,g.appid,!["ps3","psp","ps5"].includes(theme)&&!settings.gameBackgrounds?.[theme]?.[String(g.appid)]);
  const mode = themeStyle<string>(settings, theme, "heroScaling") ?? "cover";
  const fit = mode === "cover" ? "cover" : "contain";
  return <div className="dht-game-hero" data-scaling={mode} data-artwork-blurred={blurred} style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#080a0e" }}>
    {mode === "blur" && <GameArt g={g} kind="hero" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(28px) brightness(0.65)", transform: "scale(1.12)" }} />}
    <GameArt g={g} kind="hero" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: `var(--dht-hero-fit, ${fit})` as CSSProperties["objectFit"], objectPosition: "var(--dht-hero-position, center)", ...(blurred ? { filter: "blur(28px) saturate(1.2)", ...(mode === "cover" ? { transform: "scale(1.12)" } : {}) } : {}) }} />
    <ContinueBackgroundLayer media={continueMedia} paused={busy}/>
  </div>;
}

export type IconName =
  | "gear"
  | "photo"
  | "music"
  | "video"
  | "game"
  | "globe"
  | "friends"
  | "user"
  | "power"
  | "folder"
  | "store"
  | "download"
  | "library"
  | "search"
  | "bell"
  | "trophy"
  | "palette"
  | "steam"
  | "home"
  | "apps"
  | "info"
  | "play"
  | "dots"
  | "card"
  | "disc"
  | "clock"
  | "sound"
  | "back"
  | "cloud"
  | "wifi"
  | "network"
  | "tv"
  | "psn"
  | "plus";

const P: Record<IconName, ReactNode> = {
  plus: <path d="M11 3h2v8h8v2h-8v8h-2v-8H3v-2h8z" />,
  psn:<><circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.8"/><path d="M7 5l3 5H4zM14 5h5v5h-5zM5 14l5 5M5 19l5-5" fill="none" strokeWidth="1.4"/><circle cx="16.5" cy="16.5" r="2.5" fill="none" strokeWidth="1.4"/></>,
  network:<><circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.5"/><path d="M12 3v18M3 12h18M5 6l14 12M5 18L19 6" fill="none" strokeWidth="1.2"/></>,
  tv:<><rect x="2" y="5" width="20" height="14" rx="2" fill="none" strokeWidth="1.8"/><path d="M8 22h8M9 1l3 4 3-4" fill="none" strokeWidth="1.5"/></>,
  cloud: <path d="M7 18.5h10.6a4.1 4.1 0 0 0 .5-8.15A6.1 6.1 0 0 0 6.4 9.1 4.7 4.7 0 0 0 7 18.5z" />,
  wifi: (
    <>
      <path d="M2.6 9.2a13.6 13.6 0 0 1 18.8 0M5.6 12.4a9.3 9.3 0 0 1 12.8 0M8.7 15.5a4.9 4.9 0 0 1 6.6 0" fill="none" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="18.8" r="1.7" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5l1.6 2.7 3.1-.7.7 3.1 2.7 1.6-1.6 2.8 1.6 2.8-2.7 1.6-.7 3.1-3.1-.7L12 21.5l-1.6-2.7-3.1.7-.7-3.1-2.7-1.6L5.5 12 3.9 9.2l2.7-1.6.7-3.1 3.1.7z" fill="none" strokeWidth="1.6" />
    </>
  ),
  photo: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" fill="none" strokeWidth="1.8" />
      <path d="M5 17l5-6 4 4 2-2 3 4z" />
      <circle cx="16.5" cy="9" r="1.6" />
    </>
  ),
  music: <path d="M9 17.5a2.5 2.5 0 11-2-2.45V5l11-2v12.5a2.5 2.5 0 11-2-2.45V7.3L9 8.6z" />,
  video: (
    <>
      <rect x="2.5" y="6" width="13" height="12" rx="2" />
      <path d="M16.5 10l5-3v10l-5-3z" />
    </>
  ),
  game: (
    <path d="M7 8h10a5 5 0 014.9 6l-.6 2.6a2.3 2.3 0 01-4 .9L15.5 15h-7l-1.8 2.5a2.3 2.3 0 01-4-.9L2.1 14A5 5 0 017 8zm0 2.2v1.6H5.4v1.4H7v1.6h1.4v-1.6H10v-1.4H8.4v-1.6zm9.6.4a1 1 0 100 2 1 1 0 000-2zm-2 2a1 1 0 100 2 1 1 0 000-2z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.7" />
      <path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" strokeWidth="1.5" />
    </>
  ),
  friends: (
    <>
      <circle cx="8.5" cy="8" r="3.3" />
      <circle cx="16.5" cy="9" r="2.7" />
      <path d="M2.5 19c.5-3.6 3-5.6 6-5.6s5.5 2 6 5.6zM14.6 13.7c3.3-.6 6.2 1.2 6.9 5.3h-5.3c-.2-2-.8-3.8-1.6-5.3z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c.7-4.2 4-6.5 8-6.5s7.3 2.3 8 6.5z" />
    </>
  ),
  power: <path d="M11 3h2v9h-2zM7.1 5.6l1.4 1.5A6 6 0 1015.5 7l1.4-1.4A8 8 0 117.1 5.6z" />,
  folder: <path d="M3 6.5A1.5 1.5 0 014.5 5h5l2 2h8A1.5 1.5 0 0121 8.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z" />,
  store: <path d="M5 8h14l-1.2 11.2a1 1 0 01-1 .8H7.2a1 1 0 01-1-.8zm3.5 0a3.5 3.5 0 017 0h-1.8a1.7 1.7 0 00-3.4 0z" />,
  download: <path d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3zM4 18h16v2H4z" />,
  library: <path d="M4 4h3v16H4zm5 0h3v16H9zm5.2.6l2.9-.8 4.2 15.4-2.9.8z" />,
  search: <path d="M10 3a7 7 0 015.6 11.2l5 5-1.4 1.4-5-5A7 7 0 1110 3zm0 2a5 5 0 100 10 5 5 0 000-10z" />,
  bell: <path d="M12 3a6 6 0 016 6v4l2 3H4l2-3V9a6 6 0 016-6zm-2.5 15h5a2.5 2.5 0 01-5 0z" />,
  trophy: <path d="M7 3h10v2h3v2.5A4.5 4.5 0 0116.3 12 5 5 0 0113 14.9V17h3v3H8v-3h3v-2.1A5 5 0 017.7 12 4.5 4.5 0 014 7.5V5h3zm-1 4v.5A2.5 2.5 0 007.2 9.6 9 9 0 017 7zm12 0h-1a9 9 0 01-.2 2.6A2.5 2.5 0 0018 7.5z" />,
  palette: (
    <path d="M12 3a9 9 0 100 18c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.5-1-2.6 0-1 .8-1.7 1.8-1.7H17a4 4 0 004-4C21 6.4 17 3 12 3zM7 13a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm2.5-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
  ),
  steam: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="1.8" />
      <circle cx="15" cy="9.5" r="2.6" fill="none" strokeWidth="1.6" />
      <circle cx="9" cy="15" r="2" />
      <path d="M9 15l6-5.5" strokeWidth="1.6" fill="none" />
    </>
  ),
  home: <path d="M12 3l9 8h-2.5v9h-5v-6h-3v6h-5v-9H3z" />,
  apps: <path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" />,
  info: <path d="M12 2.5a9.5 9.5 0 110 19 9.5 9.5 0 010-19zM11 10.5v7h2v-7zm1-4a1.3 1.3 0 100 2.6 1.3 1.3 0 000-2.6z" />,
  play: <path d="M7 4l13 8-13 8z" />,
  dots: (
    <>
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </>
  ),
  card: (
    <>
      <path d="M5 2h11l3 3v17H5z" />
      <path d="M8 16h2v4H8zm3 0h2v4h-2zm3 0h2v4h-2z" fill="#000" fillOpacity=".35" />
    </>
  ),
  disc: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="2.4" fill="#000" fillOpacity=".5" />
    </>
  ),
  clock: <path d="M12 2.5a9.5 9.5 0 110 19 9.5 9.5 0 010-19zm-1 4.5v6l4.6 2.8 1-1.6-3.6-2.2V7z" />,
  sound: <path d="M3 9h4l5-4v14l-5-4H3zm12.5-1.5a6 6 0 010 9l-1.4-1.4a4 4 0 000-6.2zM18 5a9.5 9.5 0 010 14l-1.4-1.4a7.5 7.5 0 000-11.2z" />,
  back: <path d="M10 5l-7 7 7 7 1.4-1.4L6.8 13H21v-2H6.8l4.6-4.6z" />,
};

export function Icon({ name, size = 24, color = "currentColor", style }: { name: IconName; size?: number; color?: string; style?: CSSProperties }) {
  // a theme's own picture for this spot (icon set or picked by hand, see src/engine/registry.ts)
  const url = iconUrl(name);
  const fallback = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth={0} style={{ display: "block", ...style }}>
      {P[name]}
    </svg>
  );
  return url ? <SafeImage src={url} fallback={fallback} width={size} height={size} alt="" draggable={false} data-dht-icon={name} style={{display:"block",objectFit:"contain",...style}}/> : fallback;
}

/** Battery glyph used by several status bars. */
export function BatteryGlyph({ level, charging, color = "#fff", w = 30 }: { level: number; charging?: boolean; color?: string; w?: number }) {
  const h = w * 0.5;
  const fill = Math.max(0.06, Math.min(1, level));
  return (
    <svg width={w + 3} height={h} viewBox={`0 0 ${w + 3} ${h}`} style={{ display: "block" }}>
      <rect x="1" y="1" width={w - 2} height={h - 2} rx="2.5" fill="none" stroke={color} strokeWidth="1.6" />
      <rect x={w - 0.5} y={h * 0.3} width="3" height={h * 0.4} rx="1" fill={color} />
      <rect x="3.5" y="3.5" width={(w - 7) * fill} height={h - 7} rx="1.2" fill={fill < 0.2 && !charging ? "#ff5a4a" : color} />
      {charging && <path d={`M${w * 0.52} ${h * 0.15}l-${w * 0.14} ${h * 0.4}h${w * 0.1}l-${w * 0.04} ${h * 0.32}l${w * 0.16}-${h * 0.44}h-${w * 0.1}z`} fill="#000" fillOpacity=".7" />}
    </svg>
  );
}

// ───────────── in-theme options menu ─────────────
export interface MenuItem {
  settingsSection?: "theme" | "screen";
  settingsMenu?: boolean;
  sectionBreak?: boolean;
  settingsCategory?: "screen" | "games" | "audio" | "startup" | "files";
  value?: string;
  control?: {kind:"slider";min:number;max:number;step:number;get:()=>number;set:(value:number)=>void}
    | {kind:"text";get:()=>string;set:(value:string)=>void};
  scope?: string;
  description?: string;
  afterAction?: "back" | "close";
  label: string;
  action?: () => void; // runs and closes the menu
  sub?: () => MenuItem[]; // opens a nested menu
  checked?: boolean;
  disabled?: boolean;
  keepOpen?: boolean; // run action without closing
}
export interface MenuLevel {
  body?:ReactNode;
  title?: string;
  items: MenuItem[];
  sel: number;
  settingsMenu?: boolean;
  optionsPopup?: boolean;
  scrollTop?: number;
  refresh?: () => MenuItem[];
}

export function collectionMenu(theme: ThemeId, page: "home" | "library" = "home"): MenuItem {
    const key = () => gameFilterKey(getSettings(),theme);
    const choice = () => gameChoice(getSettings(),page,theme);
    const choose = (source: string, ids?: string[]) => updateSettings(s => page === "library"
      ? { libraryCollections: { ...s.libraryCollections, [key()]: { source, ids } } }
      : { themeCollections: { ...s.themeCollections, [key()]: { source, ids } } });
    return { label: "Collections", sub: () => {
      const collections = listCollectionsForSettings();
      return [
        ...(page === "library" ? [{label:"Same as Home",checked:getSettings().libraryCollections?.[key()]?.source==="home",action:()=>choose("home")}] : []),
        ...[{source:"steam",label:"Steam games"},{source:"non-steam",label:"Non-Steam games"},{source:"uninstalled",label:"Not installed"}].map(o=>({label:o.label,checked:choice().source===o.source,action:()=>choose(o.source)})),
        { label: "Installed games", checked: choice().source === "installed", action: () => choose("installed") },
        { label: "All games", checked: choice().source === "all", action: () => choose("all") },
        { label: "Hidden games", checked: choice().source === "col:hidden", action: () => choose("col:hidden") },
        ...collections.map(c => ({ label: `${c.name} (${c.count})`, checked: choice().source === `col:${c.id}`, action: () => choose(`col:${c.id}`) })),
        { label: "Choose multiple collections", disabled: !collections.length, sub: () => [
          ...collections.map(c => ({ label: c.name, get checked() { return choice().source === "collections" && !!choice().ids?.includes(c.id); }, keepOpen: true, action: () => {
            const current = choice();
            const ids = current.source === "collections" ? current.ids ?? [] : current.source.startsWith("col:") ? [current.source.slice(4)] : [];
            choose("collections", ids.includes(c.id) ? ids.filter(id => id !== c.id) : [...ids, c.id]);
          } })),
          { label: "Done", action: () => {} },
        ] },
        ...(!collections.length ? [{ label: "Create collections in your Steam Library", disabled: true }] : []),
      ];
    } };
}

// Keep contextual actions and a single entry into the shared settings tree.
const SETTINGS_ALIAS = /^(settings|presets|home screen settings|home settings|theme options|theme settings|global settings|reset theme settings|delete theme)$/i;
export function optionsMenu(items: MenuItem[]): MenuItem[] {
  const own = items.filter(item => !SETTINGS_ALIAS.test(item.label) && !item.settingsSection);
  const context=own.filter(item=>!/^(Show notifications|Show game details|Custom theme:|Plaza advice$|Reset Plaza layout$)/i.test(item.label)).map(item=>
    /^Reset /i.test(item.label)&&item.action&&!item.sub?{label:item.label,sub:()=>[
      {label:"Confirm: "+item.label,afterAction:"back" as const,action:item.action},
      {label:"Cancel",afterAction:"back" as const,action:()=>{}},
    ]}:item);
  return [...context,mediaMenuItem(),
    ...(getSettings().theme==="retrovision"?[{label:"Settings cassette",settingsMenu:true,sub:retrovisionCassetteItems}]:[]),
    {label:"Settings",settingsMenu:true,sub:themeSettingsItems},
  ];
}

/** State machine for the theme's own options menu (△ / Y). Each theme draws it in its own style. */
export function useMenu() {
  useAvatarRendererMode();
  const [stack, setStack] = useState<MenuLevel[]>([]);
  const ref = useRef(stack);
  ref.current = stack;
  const target=useRef(sharedSettingsKey());
  useEffect(()=>onSettingsChange(()=>{
    const next=sharedSettingsKey();
    if(next!==target.current){target.current=next;setStack([]);}
  }),[]);
  /** page: a settings picker inside the theme's own interface (Presets, Clock, Audio…) — it shows only
   *  its own entries, not the context menu's shared extras (icon size, Hub, Delete theme…). */
  const open = (items: MenuItem[], title?: string, opts?: { page?: boolean;body?:ReactNode;refresh?:()=>MenuItem[] }) => {
    if (opts?.page) {
      const first = Math.max(0, items.findIndex((i) => !i.disabled));
      setStack([{ items, title, sel: first,body:opts?.body,settingsMenu:items.some(item=>item.settingsMenu),refresh:opts?.refresh }]);
      playSound("menu");
      return;
    }
    items = optionsMenu(items);
    const first = Math.max(0, items.findIndex((i) => !i.disabled));
    setStack([{ items, title, sel: first,body:opts?.body,settingsMenu:false,optionsPopup:true }]);
    playSound("menu");
  };
  const close = () => {
    setStack([]);
  };
  const handle = (p: Press): boolean => {
    const st = ref.current;
    if (!st.length) return false;
    const top = st[st.length - 1];
    const n = top.items.length;
    const move = (d: number) => {
      let i = top.sel;
      for (let k = 0; k < n; k++) {
        i = (i + d + n) % n;
        if (!top.items[i].disabled) break;
      }
      if (i !== top.sel) playSound("move");
      setStack([...st.slice(0, -1), { ...top, sel: i }]);
    };
    const b: Btn = p.btn;
    if (b === "up") move(-1);
    else if (b === "down") move(1);
    else if (b === "a" || (b === "right" && top.items[top.sel]?.sub)) {
      const it = top.items[top.sel];
      if (!it || it.disabled) return true;
      if (it.sub) {
        const items = it.sub();
        const checked=items.findIndex(x=>x.checked&&!x.disabled);
        setStack([...st, { title: it.label.split(":")[0], items, settingsMenu:top.settingsMenu || it.settingsMenu, optionsPopup:top.optionsPopup, refresh:it.sub, sel: checked>=0?checked:Math.max(0,items.findIndex(x=>!x.disabled)) }]);
        playSound("select");
      } else {
        playSound("select");
        const back=it.afterAction==="back" || (top.settingsMenu && it.checked!==undefined && !it.keepOpen);
        const next=it.afterAction==="close"?[]:back?st.slice(0,-1):it.keepOpen||top.settingsMenu?st:[];
        // Update before the action: an action may open its own dialog and must take precedence.
        setStack(next);
        it.action?.();
        if(next.length)setStack(current=>current===next?next.map(level=>({...level,items:level.refresh?.()??level.items})):current);
      }
    } else if (b === "b" || b === "y" || b === "left") {
      if (b === "left" && st.length === 1) return true;
      setStack(st.slice(0, -1));
      playSound("close");
    }
    return true; // an open menu swallows everything
  };
  /** Touch: tap an item = select + activate it. */
  const clickItem = (i: number) => {
    const st = ref.current;
    if (!st.length) return;
    const top = st[st.length - 1];
    setStack([...st.slice(0, -1), { ...top, sel: i }]);
    ref.current = [...st.slice(0, -1), { ...top, sel: i }];
    handle({ btn: "a", repeat: false });
  };
  return { stack, isOpen: stack.length > 0, open, close, handle, clickItem };
}
export type MenuState = ReturnType<typeof useMenu>;

/** Themes supply their own styling and non-Options dialog placement. */
/** Options menus currently open on screen (any look's own MenuView). The hold-L1 theme switcher stands down while one is open. */
const openMenus = new Set<object>();
export const anyMenuOpen = () => openMenus.size > 0;
export function MenuView({
  menu,
  variant,
  art,
  appearance,
  renderItem,
  renderTitle,
  wrapPanel,
  renderBody,
  exitDuration=0,
}: {
  exitDuration?:number;
  renderItem?:(item:MenuItem,selected:boolean,touched:boolean)=>ReactNode;
  renderTitle?:(title:string)=>ReactNode;
  wrapPanel?:(panel:ReactNode)=>ReactNode;
  renderBody?:(parts:{header:ReactNode;title:ReactNode;items:ReactNode})=>ReactNode;
  appearance?:{backdrop?:CSSProperties;panel?:CSSProperties;item?:CSSProperties;selectedItem?:CSSProperties;touchItem?:CSSProperties;text?:CSSProperties;optionBase?:CSSProperties;header?:ReactNode;bottomShadow?:CSSProperties;capture?:CSSProperties;mask?:CSSProperties;bottom?:CSSProperties;bottomMask?:CSSProperties;decoration?:ReactNode};
  menu: MenuState;
  variant: "xmb" | ThemeId;
  /** PSP: the theme's options-menu panel (a 480 × 1 strip: its opacity across the panel) and item highlight */
  art?: { panel?: string; focus?: string };
}) {
  const [touchIndex,setTouchIndex]=useState<number|null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const selected = menu.stack[menu.stack.length - 1]?.sel;
  const openKey = useRef({});
  useEffect(() => { const k = openKey.current; if (menu.isOpen) openMenus.add(k); else openMenus.delete(k); return () => { openMenus.delete(k); }; }, [menu.isOpen]);
  useEffect(() => {
    const node=scroller.current;
    if (!node) {panel.current?.querySelector("[data-selected=true]")?.scrollIntoView({block:"nearest"});return;}
    node.scrollTop=menu.stack[menu.stack.length-1]?.scrollTop ?? 0;
    const row=node.querySelector<HTMLElement>("[data-selected=true]");
    if(row){const r=row.getBoundingClientRect(), bounds=node.getBoundingClientRect();
      if(r.top<bounds.top)node.scrollTop-=bounds.top-r.top;
      else if(r.bottom>bounds.bottom)node.scrollTop+=r.bottom-bounds.bottom;}
  }, [selected, menu.stack.length]);
  const [retained,setRetained]=useState<MenuLevel|undefined>();
  const liveTop=menu.stack[menu.stack.length-1];
  const centered=!!((liveTop??retained)?.settingsMenu||(liveTop??retained)?.optionsPopup);
  useEffect(()=>{
    if((variant==="castle"||variant==="old-big-picture"||variant==="old-beta-big-picture")&&liveTop)setRetained(liveTop);
  },[variant,liveTop]);
  useEffect(()=>{
    if(variant!=="old-big-picture"&&variant!=="old-beta-big-picture")return;
    const node=panel.current;if(!node)return;
    const disabled=!getSettings().animations||window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(disabled){if(!menu.isOpen)setRetained(undefined);return;}
    const opened=centered?{opacity:1,transform:"translate(-50%,-50%) scale(1)"}:{opacity:1,translate:"0px"};
    const closed=centered?{opacity:0,transform:"translate(-50%,-50%) scale(.98)"}:{opacity:0,translate:"-45px"};
    const motion=node.animate(menu.isOpen?[closed,opened]:[opened,closed],{duration:menu.isOpen?220:170,easing:"cubic-bezier(.2,.7,.2,1)",fill:"both"});
    motion.onfinish=()=>{if(!menu.isOpen)setRetained(undefined);};
    return()=>motion.cancel();
  },[menu.isOpen,variant,centered]);
  useEffect(()=>{
    if(variant!=="castle")return;
    const node=panel.current;if(!node)return;
    const disabled=!getSettings().animations||window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(disabled&&!menu.isOpen){setRetained(undefined);return;}
    const closed={opacity:0,transform:"translate(-50%,-50%) rotateX(-90deg)"};
    const opened={opacity:1,transform:"translate(-50%,-50%) rotateX(0deg)"};
    const motion=node.animate(menu.isOpen?[closed,opened]:[opened,closed],{duration:disabled?0:250,easing:"ease",fill:"forwards"});
    motion.onfinish=()=>{if(!menu.isOpen)setRetained(undefined);};
    return()=>motion.cancel();
  },[menu.isOpen,variant]);
  useEffect(()=>{
    if(!exitDuration)return;
    if(liveTop){setRetained(liveTop);return;}
    const timer=setTimeout(()=>setRetained(undefined),exitDuration);
    return()=>clearTimeout(timer);
  },[liveTop,exitDuration]);
  if (!menu.isOpen && !((variant==="castle"||(variant==="old-big-picture"||variant==="old-beta-big-picture")||exitDuration>0)&&retained)) return null;
  const top = liveTop ?? retained!;
  const settingsMenu=!!top.settingsMenu;
  const styles: Record<string, { panel: CSSProperties; item: (sel: boolean, dis?: boolean) => CSSProperties; title?: CSSProperties }> = {
    "paper-home": {
      panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:520,padding:18,background:"#f1e3c9",color:"#321f14",border:"2px solid #98734b",boxShadow:"5px 8px 0 #49331b70",fontFamily:"Georgia,serif"},
      item:(on,disabled)=>({padding:"10px 16px",fontSize:20,background:on?"#245e57":"transparent",color:on?"#fff8e7":disabled?"#785f4b":"#321f14",borderBottom:"1px dashed #98734b7d"}),
      title:{padding:"4px 12px 14px",fontSize:23,color:"#245e57"},
    },
    reading: {
      panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",minWidth:480,padding:22,background:"#e8d1ac",color:"#423628",border:"1px solid #f9e6c5",borderRadius:6,boxShadow:"0 16px 65px #21120799",fontFamily:'"Segoe Print",cursive'},
      item:(on,disabled)=>({fontSize:22,padding:"13px 20px",borderRadius:4,color:disabled?"#998b74":on?"#fff0d4":"#423628",background:on?"#4b5940":"transparent"}),
      title:{fontSize:26,padding:"8px 20px 18px",borderBottom:"1px solid #a38b6955",marginBottom:10}
    },

    wii: {
      panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:510,padding:22,background:"linear-gradient(#fff,#e8eff4)",border:"3px solid #b7cbd7",borderRadius:32,boxShadow:"0 15px 50px #44647755"},
      item:(on,disabled)=>({fontSize:23,padding:"14px 24px",margin:"5px 0",borderRadius:20,color:disabled?"#adb6bc":"#5b7584",background:on?"#e5f7ff":"transparent",boxShadow:on?"inset 0 0 0 3px #42bde7":"none"}),
      title:{fontSize:28,color:"#6892a7",padding:"10px 24px 18px"},
    },
    n3ds: {
      panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:480,padding:16,background:"linear-gradient(#fbfbfc,#eceef2)",border:"3px solid #c4c8d2",borderRadius:18,boxShadow:"0 14px 44px #2b304455",fontFamily:'"Nunito","Varela Round",system-ui,sans-serif'},
      item:(on,disabled)=>({fontSize:22,padding:"12px 22px",margin:"4px 0",borderRadius:14,color:disabled?"#aab0bb":"#4b515e",background:on?"#e3fbf3":"transparent",boxShadow:on?"inset 0 0 0 3px #3fdcb0":"none"}),
      title:{fontSize:24,color:"#7b8494",padding:"6px 22px 14px"},
    },
    minecraft: {
      panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:490,padding:14,background:"#2b2d30",border:"4px solid #121316",boxShadow:"inset 2px 2px #777,0 0 0 2px #606266",fontFamily:"BlockWorlds,monospace"},
      item:(s,d)=>({fontSize:22,color:d?"#888":"#eee",padding:"16px 20px",marginBottom:6,border:"2px solid #141619",background:s?"#356f1b":"#35373b",boxShadow:s?"inset 0 0 0 2px #b6f597":"inset 1px 1px #777",textShadow:"2px 2px #171917"}),
      title:{fontSize:25,padding:"10px 20px 20px",color:"#eee"}
    },
    xmb: {
      panel: { position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 480, background: "linear-gradient(90deg, rgba(24,24,24,0.96), rgba(8,8,8,0.97))", padding: "22px 12px", display: "flex", flexDirection: "column", gap: 6, border: "1px solid rgba(255,255,255,0.24)", boxShadow:"0 18px 70px #0008" },
      item: (s, d) => ({ color: d ? "#777" : "#fff", fontSize: 22, padding: "8px 16px", textShadow: s ? "0 0 12px rgba(255,255,255,0.9)" : "none", opacity: s ? 1 : 0.75, background: s ? "linear-gradient(90deg, rgba(255,255,255,0.18), rgba(255,255,255,0))" : "none" }),
      title: { color: "#bbb", fontSize: 16, padding: "0 16px 8px" },
    },
    vita: {
      panel: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", minWidth: 420, background: "rgba(245,248,252,0.96)", borderRadius: 18, padding: "14px 0", boxShadow: "0 18px 60px rgba(0,0,0,0.55)" },
      item: (s, d) => ({ color: d ? "#aab" : "#1c2433", fontSize: 22, padding: "12px 28px", background: s ? "linear-gradient(90deg,#3fa9f5,#1f7fe0)" : "none", ...(s ? { color: "#fff" } : {}) }),
      title: { color: "#5a6475", fontSize: 16, padding: "4px 28px 10px", borderBottom: "1px solid #dde3ea", marginBottom: 6 },
    },
    ps4: {
      panel: { position: "absolute", top: 0, right: 0, bottom: 0, width: 420, background: "rgba(10,20,40,0.92)", padding: "90px 0 0", boxShadow: "-10px 0 40px rgba(0,0,0,0.5)" },
      item: (s, d) => ({ color: d ? "#6a7488" : "#fff", fontSize: 21, padding: "14px 36px", background: s ? "rgba(255,255,255,0.14)" : "none", borderLeft: s ? "4px solid #2d9cff" : "4px solid transparent" }),
      title: { color: "#9fb0cc", fontSize: 16, padding: "0 36px 14px" },
    },
    ps5: {
      panel: { position: "absolute", right: 60, bottom: 90, minWidth: 380, background: "rgba(30,32,38,0.96)", borderRadius: 16, padding: "10px 0", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" },
      item: (s, d) => ({ color: d ? "#666" : s ? "#000" : "#eee", fontSize: 21, padding: "13px 26px", margin: "0 8px", borderRadius: 10, background: s ? "#fff" : "none" }),
      title: { color: "#999", fontSize: 15, padding: "6px 26px 8px" },
    },
    x360: {
      panel: { position: "absolute", left: 0, right: 0, top: "50%", transform: "translateY(-50%)", background: "rgba(20,20,20,0.95)", padding: "26px 0 26px 25%" },
      item: (s, d) => ({ color: d ? "#666" : "#fff", fontSize: 24, padding: "8px 20px", width: 520, background: s ? "#107c10" : "none" }),
      title: { color: "#9bd49b", fontSize: 30, fontWeight: 300, padding: "0 20px 12px" },
    },
    aero: {
      panel: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", minWidth: 440, background: "linear-gradient(180deg, #63bbff 0%, #1f76e8 40%, #0d4cbd 100%)", border: "3px solid #a3e22c", borderRadius: 30, padding: "14px 10px", boxShadow: "0 20px 60px rgba(0,30,90,0.6), inset 0 2px 0 rgba(255,255,255,0.6)" },
      item: (s, d) => ({ color: d ? "rgba(255,255,255,0.45)" : s ? "#123d06" : "#fff", fontSize: 21, fontWeight: 700, padding: "11px 26px", borderRadius: 22, background: s ? "linear-gradient(180deg, #f6ffb0 0%, #a3e22c 50%, #57a60f 100%)" : "none", textShadow: s ? "none" : "0 1px 2px rgba(0,30,90,0.55)" }),
      title: { color: "#e6f4ff", fontSize: 18, fontWeight: 800, fontStyle: "italic", padding: "2px 26px 10px" },
    },
    xbox: {
      panel: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", minWidth: 440, background: "linear-gradient(180deg, rgba(20,48,8,0.96), rgba(6,20,3,0.97))", border: "2px solid rgba(170,255,80,0.75)", borderRadius: 14, padding: "12px 10px", boxShadow: "0 0 40px rgba(120,255,40,0.35), inset 0 0 30px rgba(120,255,40,0.12)" },
      item: (s, d) => ({ color: d ? "rgba(180,240,120,0.4)" : s ? "#102e05" : "#c6ff6a", fontSize: 21, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", padding: "10px 24px", borderRadius: 8, background: s ? "linear-gradient(180deg, #e2ff8a, #8fe024 55%, #4f9e10)" : "none", textShadow: s ? "none" : "0 0 8px rgba(150,255,60,0.6)" }),
      title: { color: "#9fe050", fontSize: 15, letterSpacing: 2, textTransform: "uppercase", padding: "2px 24px 10px" },
    },
    nazarick: {
      panel:{position:"absolute",right:70,bottom:80,minWidth:410,padding:16,background:"#090610f5",border:"1px solid #b3975f",boxShadow:"0 0 0 4px #09061088,0 0 32px #7338aa55"},
      item:(on,disabled)=>({fontFamily:"Georgia,serif",fontSize:22,padding:"13px 24px",color:disabled?"#736778":"#e0d3e8",background:on?"linear-gradient(90deg,#72339499,#1a0d28)":"transparent",boxShadow:on?"inset 0 0 0 1px #b18b56":"none"}),
      title:{fontFamily:"Georgia,serif",color:"#c6a96d",fontSize:20,letterSpacing:2,padding:"8px 24px 16px"},
    },
    pain: {
      panel:{position:"absolute",right:75,bottom:95,minWidth:380,padding:"14px 10px",background:"#100a1bec",border:"1px solid #9b64c9",borderRadius:22,boxShadow:"0 0 30px #8c42c944"},
      item:(on,disabled)=>({color:disabled?"#74617e":"#e2c3fa",fontSize:21,padding:"13px 22px",borderRadius:14,background:on?"linear-gradient(90deg,#7136a477,#29183d44)":"transparent",boxShadow:on?"inset 0 0 0 1px #a36dde":"none"}),
      title:{color:"#b68ad9",fontSize:16,letterSpacing:2,padding:"8px 22px 14px"},
    },
    dial: {
      panel: { position: "absolute", right: 60, bottom: 90, minWidth: 380, background: "rgba(10,12,12,0.95)", border: "1px solid rgba(120,255,60,0.55)", borderRadius: 16, padding: "10px 8px", boxShadow: "0 0 30px rgba(80,255,40,0.25), 0 20px 50px rgba(0,0,0,0.7)" },
      item: (s, d) => ({ color: d ? "#555" : s ? "#061402" : "#e8f5e0", fontSize: 20, fontWeight: 600, padding: "12px 22px", borderRadius: 10, background: s ? "linear-gradient(180deg, #b8ff5a, #4fd60f)" : "none" }),
      title: { color: "#7fe040", fontSize: 14, padding: "6px 22px 8px" },
    },
    ps2: {
      panel: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", minWidth: 420, background: "rgba(4,10,40,0.92)", border: "1px solid #3d5bd8", padding: "16px 0", boxShadow: "0 0 40px rgba(60,100,255,0.4)" },
      item: (s, d) => ({ color: d ? "#555b80" : s ? "#fff" : "#9fb2ff", fontSize: 22, padding: "10px 30px", textShadow: s ? "0 0 10px #6f8cff" : "none", background: s ? "linear-gradient(90deg, rgba(80,110,255,0.35), rgba(80,110,255,0))" : "none" }),
      title: { color: "#c8d2ff", fontSize: 18, padding: "0 30px 10px" },
    },
  };
  styles["santa-express"] = {
    panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:650,maxHeight:"86%",padding:"24px 26px",background:"radial-gradient(ellipse at 20% 0%,#b7482d66,transparent 65%),linear-gradient(#711b13,#300806)",border:"5px ridge #dac2a3",borderRadius:28,boxShadow:"0 20px 60px #170000aa,inset 0 1px 2px #ffe4b566",color:"#fff0d7"},
    item:(on,disabled)=>({fontSize:21,padding:"13px 18px",margin:"5px 0",borderRadius:16,color:disabled?"#927369":"#fff0d7",background:on?"linear-gradient(#b1462b,#6b170e)":"linear-gradient(#83261966,#37090755)",border:on?"2px solid #ffe0af":"2px solid #b77c5544",boxShadow:on?"0 0 0 2px #a32914,0 0 15px #e65e2533":"inset 0 1px #ffe3b51a"}),
    title:{fontFamily:"Georgia,serif",fontSize:29,padding:"5px 4px 18px",marginBottom:14,color:"#ffe6bd",borderBottom:"1px solid #dbac7866"},
  };
  styles["old-big-picture"] = {
    panel:{position:"absolute",left:"8%",top:"9%",width:"70%",maxWidth:900,padding:"24px 28px",background:"linear-gradient(135deg,#1c5068f5,#09263ff8)",border:"1px solid #68b3cc",boxShadow:"0 0 30px #42bfe62b,0 20px 60px #0008",fontFamily:'"Segoe UI",Arial,sans-serif'},
    item:(on,disabled)=>({fontSize:21,padding:"11px 18px",margin:"2px 0",color:disabled?"#53798b":on?"#15374b":"#99c8db",background:on?"linear-gradient(90deg,#b6e6f0,#6cb8d1)":"#1c4c6570",boxShadow:on?"0 0 9px #76d5ef55":"none",borderRadius:0}),
    title:{fontSize:26,fontWeight:300,padding:"5px 0 20px",color:"#c4e4ef",borderBottom:"1px solid #609bb052",marginBottom:14},
  };
  styles["old-beta-big-picture"] = {...styles["old-big-picture"],panel:{...styles["old-big-picture"].panel,"--beta-focus-duration":getSettings().animations?"160ms":"0ms"} as CSSProperties};
  styles.wiiu = styles.wii;
  styles.ps1 = PS1_MENU;
  styles.iisu = IISU_MENU;
  styles.switch = {
    panel: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", minWidth: 460, background: "#f2f2f2", borderRadius: 6, padding: "18px 0 10px", boxShadow: "0 12px 50px #0006", fontFamily: '"Nintendo Switch UI","Segoe UI",Roboto,Arial,sans-serif' },
    item: (s, d) => ({ color: d ? "#aaa" : s ? "#3b4ee0" : "#2d2d2d", fontSize: 22, padding: "14px 30px", margin: "0 12px", background: s ? "#e0e0e0" : "none", boxShadow: s ? "0 0 0 4px var(--dht-switch-accent,#00c3e3),inset 0 0 0 2px #fff" : "none", borderBottom: s ? "none" : "1px solid #d6d6d6" }),
    title: { color: "#6c6c6c", fontSize: 18, padding: "0 30px 12px" },
  };
  styles.aero2 = styles.aero;
  // PSP: the options menu slides in from the right edge as a tall translucent panel with a bright
  // left edge; entries are left-aligned, the selected one sits on the theme's highlight picture
  styles.psp = {
    panel: { position: "absolute", top: 0, right: 0, bottom: 0, width: "34%", minWidth: 300, padding: "0 18px 0 26px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 2, isolation: "isolate", animation: "dhtPspMenuIn 180ms ease-out both", fontFamily: "var(--dht-xmb-font, inherit)" },
    item: (s, d) => ({ color: d ? "#ffffff66" : "#fff", fontSize: 19, padding: "7px 14px", textShadow: "0 1px 2px #0009", background: s ? (art?.focus ? `url("${art.focus}") center / 100% 100% no-repeat` : "linear-gradient(90deg,#ffffff38,#ffffff14)") : "none", borderRadius: art?.focus ? 0 : 4, boxShadow: s && !art?.focus ? "0 0 10px #ffffff40" : "none" }),
    title: { color: "#ffffffb0", fontSize: 15, padding: "0 14px 10px" },
  };
  styles.gameamp = {
    panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",minWidth:420,padding:14,border:"3px solid #c5d3e2",borderRadius:10,background:"linear-gradient(110deg,#d8e3ee,#879cb5)",boxShadow:"inset 0 0 0 2px #516882,0 15px 55px #000b",fontFamily:"Tahoma,Arial,sans-serif"},
    item:(selected,disabled)=>({fontSize:18,padding:"11px 18px",marginBottom:5,border:"1px solid #7089a5",borderRadius:3,color:disabled?"#7990a9":"#e4f0ff",background:selected?"linear-gradient(#28639a,#163d6c)":"#112d51",boxShadow:selected?"inset 0 0 0 1px #8cd9ff":"none"}),
    title:{fontSize:18,fontWeight:700,letterSpacing:1,color:"#173655",padding:"5px 12px 14px"},
  };
  // Spelunkr palette, rendered as an interface surface rather than a physical TV.
  styles.retrovision = {
    panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",width:560,padding:22,
      background:"repeating-linear-gradient(0deg,#000a301a 0px,#000a301a 1px,transparent 1px,transparent 3px),linear-gradient(145deg,#200057,#21285a 65%,#000a30)",
      border:0,borderRadius:0,boxShadow:"none",color:"#e6e8ff",fontFamily:"Consolas,monospace"},
    item:(on,disabled)=>({padding:"13px 20px",margin:"4px 0",fontSize:21,borderRadius:0,color:disabled?"#a8a8ff":on?"#ffff00":"#e6e8ff",background:on?"linear-gradient(180deg,#5a55c8 0%,#2a26c8 60%,#0202c8 100%)":"transparent",border:0,textShadow:on?"0 0 5px #ffff0033":"none",boxShadow:"none"}),
    title:{padding:"8px 18px 14px",color:"#ffff00",fontSize:22,letterSpacing:2,borderBottom:"1px solid #8ffdfa55"},
  };
  const cinematic = variant === "castle" || variant === "republic";
  const st = cinematic ? {panel:{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-50%)",minWidth:420,padding:18,background:variant==="castle"?"#eff8ffff":"#071019f5",border:"1px solid #e5c470",boxShadow:"0 15px 70px #0009"} as CSSProperties,item:(on:boolean)=>({fontSize:22,padding:"12px 22px",color:on?"#302400":variant==="castle"?"#30455c":"#e8d7af",background:on?"linear-gradient(100deg,#ffe579,#d4b157)":"transparent"}),title:{padding:12,fontSize:20,color:variant==="castle"?"#30455c":"#e8d7af"}} : (styles[variant] ?? styles.ps5);
  const centeredOptions = !!top.optionsPopup && !settingsMenu;
  const sharedCenterMotion=centered&&(settingsMenu||!wrapPanel)&&variant!=="castle"&&variant!=="old-big-picture"&&variant!=="old-beta-big-picture";
  const panelMinWidth = appearance?.panel?.minWidth ?? st.panel.minWidth;
  const optionsPlacement: CSSProperties = centeredOptions ? {
    position:"absolute",left:"50%",top:"50%",right:"auto",bottom:"auto",transform:"translate(-50%,-50%)",
    maxWidth:"92%",minWidth:typeof panelMinWidth === "number" ? 'min(' + panelMinWidth + 'px, 92%)' : panelMinWidth,
    ...(variant==="ps4" ? {paddingTop:18} : {}),
    ...(variant==="x360" && !appearance?.panel ? {width:"min(620px, 92%)",padding:26} : {}),
  } : {};
  const settingsParents = menu.stack.slice(0,-1).filter(level=>level.settingsMenu);
  const settingsBody = ({items}: {items:ReactNode}) => (
    <>
      <style>{'.dht-menu[data-settings-menu="true"],.dht-menu[data-settings-menu="true"] *{font-family:var(--dht-settings-font,"Segoe UI"),Arial,sans-serif!important;text-transform:none!important;letter-spacing:normal!important}'}</style>
      <div className="dht-settings-heading" style={{color:appearance?.text?.color??st.title?.color??st.item(false).color,flexShrink:0,padding:"10px 14px 14px",borderBottom:"1px solid currentColor"}}>
        {settingsParents.length>0&&<div style={{fontSize:14,opacity:.75,marginBottom:8}}>
          {settingsParents.map(level=>localizeLabel(level.title??"Theme settings")).join(" › ")}
        </div>}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,fontSize:24}}>
          <span role="heading" aria-level={2}>{localizeLabel(top.title??"Theme settings")}</span>
          <button onClick={()=>menu.handle({btn:"b",repeat:false})} style={{font:"inherit",fontSize:16,color:"inherit",background:"transparent",border:"1px solid currentColor",borderRadius:6,padding:"5px 12px"}}>← {t("back")}</button>
        </div>
      </div>
      <div className="dht-settings-scroll" ref={scroller} onScroll={e=>{top.scrollTop=e.currentTarget.scrollTop;}} style={{overflowY:"auto",minHeight:0,overscrollBehavior:"contain",padding:"8px 4px",scrollbarWidth:"none"}}>
        {items}
      </div>
    </>
  );
  return (
    <div className="dht-menu-backdrop" aria-hidden={!menu.isOpen} onClick={(e) => e.target === e.currentTarget && menu.handle({ btn: "b", repeat: false })} style={{ position: "absolute", inset: 0, zIndex: 50, pointerEvents:menu.isOpen?"auto":"none", background: variant === "xmb" ? "transparent" : "rgba(0,0,0,0.25)",...appearance?.backdrop, ...(settingsMenu?{zIndex:6000}:{}) }}>
      {sharedCenterMotion&&<style>{`@keyframes dhtCenteredMenuIn{from{opacity:0;transform:translate(-50%,-50%) scale(.98)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}.dht-menu[data-center-motion]{animation:none!important}@media(prefers-reduced-motion:no-preference){.dht-menu[data-center-motion="on"]{animation:dhtCenteredMenuIn 180ms ease-out both!important}}`}</style>}
      {appearance?.capture&&<div className="dht-menu-capture" style={{position:"absolute",inset:0,pointerEvents:"none",...appearance.capture}}/>}
      {appearance?.mask&&<div className="dht-menu-mask" style={{position:"absolute",inset:0,pointerEvents:"none",...appearance.mask}}/>}
      {appearance?.bottomShadow&&<div className="dht-menu-bottom-shadow" style={{position:"absolute",left:0,right:0,bottom:0,height:80,pointerEvents:"none",...appearance.bottomShadow}}/>}
      {appearance?.bottomMask&&<div className="dht-menu-bottom-mask" style={{position:"absolute",left:0,right:0,bottom:0,height:80,pointerEvents:"none",...appearance.bottomMask}}/>}
      {appearance?.bottom&&<div className="dht-menu-bottom" style={{position:"absolute",left:0,right:0,bottom:0,height:80,pointerEvents:"none",...appearance.bottom}}/>}
      {((settingsMenu?undefined:wrapPanel)??((content:ReactNode)=>content))(<div className={`dht-menu dht-menu--${variant}`} data-settings-menu={settingsMenu || undefined} data-options-popup={top.optionsPopup || undefined} data-center-motion={sharedCenterMotion?(getSettings().animations?'on':'off'):undefined} ref={panel} style={{...st.panel,...appearance?.panel, ...(variant==="retrovision"?{"--dht-settings-font":"Consolas,monospace"} as CSSProperties:{}), maxHeight:settingsMenu?"82%":variant==="ps4"||variant==="psp"||variant==="switch"?"100%":"82%", overflowY:settingsMenu?"hidden":appearance?.panel?.overflowY??"auto", ...(settingsMenu?{position:"absolute" as const,left:"50%",top:"50%",right:"auto",bottom:"auto",transform:"translate(-50%,-50%)",display:"flex",flexDirection:"column" as const,padding:16,minHeight:0,width:"min(680px, 88%)",maxWidth:"88%",fontFamily:variant==="retrovision"?"Consolas,monospace":"Segoe UI, Arial, sans-serif"}:{}), ...optionsPlacement, boxSizing:"border-box", justifyContent:variant==="psp"?"center":"flex-start"}}>
        {variant === "psp" && <>
          <style>{"@keyframes dhtPspMenuIn{from{transform:translateX(100%)}}"}</style>
          {/* the panel: dark glass, its opacity profile from the theme's picture; the bright left edge */}
          <div style={{ position: "absolute", inset: 0, zIndex: -1, background: "#000", opacity: art?.panel ? 0.95 : 0.6, ...(art?.panel ? { WebkitMaskImage: `url("${art.panel}")`, maskImage: `url("${art.panel}")`, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" } : {}) }} />
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 2, zIndex: -1, background: "linear-gradient(#fff0,#ffffffd0 15%,#ffffffd0 85%,#fff0)", boxShadow: "0 0 6px #fff8" }} />
        </>}
        {((settingsMenu ? settingsBody : renderBody)??(({header,title,items}:{header:ReactNode;title:ReactNode;items:ReactNode})=><>{header}{title}{items}</>))({header:<>{appearance?.header}{appearance?.decoration}</>,title:top.title && (renderTitle?renderTitle(localizeLabel(top.title)):<div style={st.title}>{localizeLabel(top.title)}</div>),items:top.items.map((it, i) => (
          <div key={i} className="dht-menu-item" role="button" aria-disabled={it.disabled || undefined} data-selected={i === top.sel} onPointerDown={()=>setTouchIndex(i)} onPointerUp={()=>setTouchIndex(null)} onPointerCancel={()=>setTouchIndex(null)} onPointerLeave={()=>setTouchIndex(null)} onClick={() => menu.clickItem(i)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, ...st.item(i === top.sel, it.disabled),...(it.sectionBreak?{marginTop:18,borderTop:"1px solid currentColor"}:{}),...appearance?.optionBase,...appearance?.item,...(i===top.sel?appearance?.selectedItem:{}),...(i===touchIndex?appearance?.touchItem:{}),...(settingsMenu?{width:"100%",maxWidth:"100%",fontSize:20,lineHeight:1.35,padding:"12px 16px",minHeight:46,boxSizing:"border-box" as const,flexShrink:0}:{}) }}>
            {renderItem && !settingsMenu?renderItem(it,i===top.sel,i===touchIndex):<><span style={{...appearance?.text,minWidth:0,overflowWrap:"anywhere"}}>{localizeLabel(it.value!==undefined?it.label.split(":")[0]:it.label)}{it.scope&&<small style={{display:"block",fontSize:13,opacity:.75}}>{localizeLabel(it.scope)}</small>}{it.description&&<small style={{display:"block",fontSize:13,opacity:.75}}>{localizeLabel(it.description)}</small>}</span>{it.value!==undefined&&it.control?.kind!=="text"&&<span style={{marginLeft:"auto",textAlign:"right",fontSize:16,maxWidth:"48%"}}>{localizeLabel(String(it.value))}</span>}
            {settingsMenu&&it.control?.kind==="text"&&<input aria-label={it.label} key={it.label} defaultValue={it.control.get()} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onBlur={e=>{if(it.control?.kind==="text")it.control.set(e.currentTarget.value);}} style={{width:"45%",minWidth:0,padding:8,font:"inherit",fontSize:17}}/>}
            <span style={{ opacity: 0.8 }}>{it.checked !== undefined ? it.checked ? "✓" : "○" : it.sub ? "›" : ""}</span></>}
          </div>
        ))})}
      </div>)}
    </div>
  );
}

/** Interval-driven animation clock (seconds), paused when `on` is false. */
export function useTicker(on: boolean, fps = 30): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!on) return;
    const start = Date.now() - t * 1000;
    const iv = setInterval(() => setT((Date.now() - start) / 1000), 1000 / fps);
    return () => clearInterval(iv);
  }, [on, fps]);
  return t;
}

/** Remember the last value of a selection across remounts (e.g. coming back from a game page). */
const memory = new Map<string, any>();
export function useRemembered<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => (memory.has(key) ? memory.get(key) : initial));
  const set = (x: T | ((p: T) => T)) =>
    setV((prev) => {
      const nv = typeof x === "function" ? (x as (p: T) => T)(prev) : x;
      memory.set(key, nv);
      return nv;
    });
  return [v, set];
}

/** Preset switch sub-menu (console + skin), shared by every theme's △ menu. */
/** Presets v2: the same Presets list everywhere (this look's presets, other looks, save / rename / delete). */
export function themeMenu(_current?: ThemeId, _switch?: (id: ThemeId) => void, _list?: unknown): MenuItem[] {
  return presetItems();
}
