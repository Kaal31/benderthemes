import {t} from "./i18n";
import {switchPageVars} from "./themes/switchStandardSkin";
// The music player and the capture viewer every theme shares. There is one player (musicPlayer.ts)
// and one viewer (overlays.tsx); each theme only gives them its look, taken from the theme drawing
// the "media" page (its store skin plus a few console touches below). Because the state lives in
// one place, what is playing, the queue, shuffle / repeat and the viewer's place stay the same when
// you switch themes, open the player from another menu, or play a video (the music pauses for it
// and comes back afterwards).
import { CSSProperties, ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "./common";
import { pageSettings } from "./engine/pages";
import { pushModalInput, Press, Stage } from "./input";
import { crossfadeName, CROSSFADE_MAX, fmtClock, MusicAlbum, musicPlayer, REPEAT_NAMES, useMusic, usePlayer, useFullMusicPlayer, fullMusicPlayerVisible } from "./musicPlayer";
import { Settings, useSettings } from "./settings";
import { playSound } from "./steam";
import { storeSkin } from "./storeView";
import { NINTENDO_MEDIA_CSS } from "./themes/nintendoPageLooks";
import { IISU_MEDIA_CSS, iisuPageVars, iisuSchemeAttr } from "./themes/iisuStyles";

/** The settings the player and viewer are drawn with (the "media" page can take another theme). */
export function useMediaSettings(): Settings {
  return pageSettings(useSettings(), "media");
}

const mediaPalettes:Partial<Record<Settings["theme"],CSSProperties>>={
  "castle": {"--m-bg": "linear-gradient(130deg,#fbf8ed,#dceaf4)", "--m-panel": "#fffcf5", "--m-text": "#21374f", "--m-sub": "#505e70", "--m-accent": "#efcc70", "--m-accent-text": "#34250c", "--m-radius": "2px"} as CSSProperties,
  "feisar-home": {"--m-bg": "linear-gradient(112deg,#fafbfd,#d5dae5)", "--m-panel": "#f5f6fb", "--m-text": "#1a2b4a", "--m-sub": "#445571", "--m-accent": "#bb0e32", "--m-accent-text": "#fff", "--m-radius": "1px"} as CSSProperties,
  "retrovision": {"--m-bg": "repeating-linear-gradient(0deg,#17043c55 0 1px,transparent 1px 3px),linear-gradient(#320e65,#11162e)", "--m-panel": "#151433", "--m-text": "#fffaeb", "--m-sub": "#73ece6", "--m-accent": "#ffe638", "--m-accent-text": "#1c1336", "--m-radius": "2px"} as CSSProperties,
  "paper-home": {"--m-bg": "linear-gradient(110deg,#f2e6c9,#ddc2a1)", "--m-panel": "#fff7df", "--m-text": "#402e24", "--m-sub": "#6f5540", "--m-accent": "#455f4d", "--m-accent-text": "#fff", "--m-radius": "4px"} as CSSProperties,
  "reading": {"--m-bg": "linear-gradient(110deg,#f2e6c9,#ddc2a1)", "--m-panel": "#fff7df", "--m-text": "#402e24", "--m-sub": "#6f5540", "--m-accent": "#455f4d", "--m-accent-text": "#fff", "--m-radius": "4px"} as CSSProperties,
  "ios6": {"--m-bg": "repeating-linear-gradient(90deg,#c1cbd8 0 2px,#cbd4e0 2px 4px)", "--m-panel": "linear-gradient(#fff,#e9eef5)", "--m-text": "#20354e", "--m-sub": "#435976", "--m-accent": "linear-gradient(#4187df,#1957ae)", "--m-accent-text": "#fff", "--m-radius": "12px"} as CSSProperties,
  "gameamp": {"--m-bg": "linear-gradient(110deg,#c5d0dd,#a0b3c7 26%,#eef2f6 49%,#b4bdc8)", "--m-panel": "linear-gradient(#f4f7fc,#bac9d9)", "--m-text": "#132c40", "--m-sub": "#34516e", "--m-accent": "linear-gradient(#245783,#143454)", "--m-accent-text": "#fff", "--m-radius": "2px"} as CSSProperties,
  "old-beta-big-picture": {"--m-bg": "radial-gradient(ellipse at top,#164761,#07182c)", "--m-panel": "#123b54", "--m-text": "#edf7fa", "--m-sub": "#b6d8ec", "--m-accent": "#79cef9", "--m-accent-text": "#102b41"} as CSSProperties,
  "old-big-picture": {"--m-bg": "radial-gradient(ellipse at top,#164761,#07182c)", "--m-panel": "#123b54", "--m-text": "#edf7fa", "--m-sub": "#b6d8ec", "--m-accent": "#79cef9", "--m-accent-text": "#102b41"} as CSSProperties,
  "onyx": {"--m-bg": "linear-gradient(125deg,#4e5560,#181b23 65%)", "--m-panel": "#1c2027", "--m-text": "#fafafa", "--m-sub": "#bac7d4", "--m-accent": "linear-gradient(#3490db,#135cac)", "--m-accent-text": "#fff", "--m-radius": "9px"} as CSSProperties,
  "silver": {"--m-bg": "linear-gradient(125deg,#ecedef,#aeb4bf)", "--m-panel": "#f6f7f9", "--m-text": "#1d2431", "--m-sub": "#405166", "--m-accent": "linear-gradient(#3490db,#135cac)", "--m-accent-text": "#fff", "--m-radius": "9px"} as CSSProperties,
};

/** CSS variables for the shared media screens, from the theme's skin. */
export function mediaVars(s: Settings): CSSProperties {
  const k = storeSkin(s);
  const see = k.bg === "transparent" ? "radial-gradient(ellipse at 50% 20%, #1d1a26, #050408 80%)" : k.bg;
  return {
    "--m-bg": see,
    "--m-panel": k.panel,
    "--m-text": k.text,
    "--m-sub": k.sub,
    "--m-accent": k.accent,
    "--m-accent-text": k.accentText,
    "--m-radius": `${k.radius}px`,
    "--m-font": k.font ?? '"Segoe UI", "Motiva Sans", Arial, sans-serif',
    ...iisuPageVars(s),...switchPageVars(s),...mediaPalettes[s.theme],
  } as CSSProperties;
}

export const MEDIA_CSS = `
.dht-media{position:absolute;inset:0;z-index:80;background:var(--m-bg);color:var(--m-text);font-family:var(--m-font);overflow:hidden}
.dht-media *{box-sizing:border-box}
.dht-media-head{position:absolute;left:56px;right:56px;top:30px;display:flex;align-items:center;gap:18px;height:52px}
.dht-media-title{font-size:30px;font-weight:300;margin:0;white-space:nowrap}
.dht-media-tabs{display:flex;gap:10px;margin-left:18px}
.dht-media-tabs button{font:inherit;font-size:18px;padding:7px 18px;border-radius:var(--m-radius);border:1px solid transparent;background:var(--m-panel);color:var(--m-text);cursor:pointer}
.dht-media-tabs button[aria-current=true]{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media-hints{position:absolute;left:56px;right:56px;bottom:22px;font-size:15px;color:var(--m-sub);display:flex;gap:22px;flex-wrap:wrap}
.dht-media-panel{background:var(--m-panel);border-radius:var(--m-radius)}
.dht-media-row{display:flex;align-items:center;gap:14px;width:100%;min-height:54px;padding:8px 16px;border:0;border-radius:var(--m-radius);background:transparent;color:var(--m-text);font:inherit;font-size:19px;text-align:left;cursor:pointer}
.dht-media-row small{display:block;font-size:14px;color:var(--m-sub);margin-top:2px}
.dht-media-row[data-on=true]{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media-row[data-on=true] small{color:inherit;opacity:.8}
.dht-media-row[data-playing=true]>.dht-media-eq{opacity:1}
.dht-media-eq{opacity:0;margin-left:auto;display:flex;gap:2px;align-items:flex-end;height:16px}
.dht-media-eq i{width:3px;height:10px;background:currentColor;animation:dhtEq .9s ease-in-out infinite alternate}
.dht-media-eq i:nth-child(2){animation-delay:-.3s}.dht-media-eq i:nth-child(3){animation-delay:-.6s}
.dht-media-eq[data-paused=true] i{animation:none;height:4px}
@keyframes dhtEq{from{height:3px}to{height:16px}}
.dht-media-bar{position:relative;height:6px;border-radius:3px;background:color-mix(in srgb,var(--m-text) 22%,transparent);overflow:hidden;cursor:pointer}
.dht-media-bar>div{position:absolute;left:0;top:0;bottom:0;background:var(--m-text);border-radius:3px}
.dht-media-cover{background:color-mix(in srgb,var(--m-text) 12%,transparent);border-radius:var(--m-radius);display:grid;place-items:center;overflow:hidden;flex-shrink:0}
.dht-media-cover img{width:100%;height:100%;object-fit:cover}
.dht-media-ctl{display:flex;gap:10px;align-items:center}
.dht-media-ctl button{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;border:1px solid color-mix(in srgb,var(--m-text) 30%,transparent);background:transparent;color:var(--m-text);cursor:pointer;font:inherit;font-size:13px}
.dht-media-ctl button[data-on=true]{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media-ctl button.dht-media-big{width:58px;height:58px}
.dht-media-ctl button.dht-media-xf{width:auto;min-width:46px;padding:0 12px;border-radius:23px;font-size:12px;line-height:1.1;white-space:nowrap}
.dht-media-ctl button.dht-media-xf small{display:block;font-size:10px;opacity:.75}
.dht-media-status{display:flex;gap:10px;font-size:13px;color:var(--m-sub);margin-top:4px;min-height:17px}
.dht-media-status b{font-weight:600;color:var(--m-text)}
.dht-media-status[data-error=true]{color:#ff8a80}
.dht-media-tile{position:absolute;overflow:hidden;border-radius:var(--m-radius);background:var(--m-panel);transition:transform 140ms}
.dht-media-tile img{width:100%;height:100%;object-fit:cover}
.dht-media-tile span{position:absolute;right:8px;bottom:6px;padding:2px 7px;font-size:13px;border-radius:4px;background:#000a;color:#fff}
.dht-media-info{--m-text:#fff;--m-sub:#dce3ee;position:absolute;left:0;right:0;bottom:0;padding:44px 48px 24px;color:var(--m-text);background:linear-gradient(180deg,transparent,rgba(0,0,0,.84) 60%);transition:opacity 600ms}
.dht-media-mini{position:absolute;right:26px;bottom:26px;z-index:60;display:flex;align-items:center;gap:12px;padding:8px 14px 8px 8px;min-width:300px;max-width:440px;border-radius:var(--m-radius);background:var(--m-panel);color:var(--m-text);font-family:var(--m-font);box-shadow:0 8px 26px #0007;cursor:pointer;backdrop-filter:blur(12px)}
.dht-media-mini b{display:block;font-size:16px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dht-media-mini small{display:block;font-size:13px;color:var(--m-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dht-media-mini .dht-media-bar{height:3px;margin-top:6px}
.dht-media-mini-controls{display:flex;align-items:center;gap:2px;flex-shrink:0}
.dht-media-mini-controls button{display:grid;place-items:center;min-width:36px;min-height:40px;padding:4px;border:0;border-radius:6px;background:none;color:inherit;font-size:18px;cursor:pointer}
.dht-media-mini-controls button:hover,.dht-media-mini-controls button:focus-visible{background:color-mix(in srgb,currentColor 15%,transparent);outline:1px solid currentColor}
/* console touches */
.dht-media-mini[data-theme=minecraft]{bottom:72px}
.dht-media[data-theme=ps3],.dht-media[data-theme=psp]{background:radial-gradient(ellipse at 30% 10%,#2a5ea8,#0e2a5c 45%,#050f24)}
.dht-media[data-theme=ps3] .dht-media-row[data-on=true],.dht-media[data-theme=psp] .dht-media-row[data-on=true]{background:linear-gradient(90deg,#ffffff38,#ffffff05);text-shadow:0 0 10px #9cc6ff}
.dht-media[data-theme=ps3] .dht-media-panel,.dht-media[data-theme=psp] .dht-media-panel{background:none}
.dht-media[data-theme=ps2] .dht-media-title{letter-spacing:4px;text-transform:uppercase;text-shadow:0 0 12px #6f8cff}
.dht-media[data-theme=vita] .dht-media-head{color:#fff}.dht-media[data-theme=vita] .dht-media-hints{color:#dcecff}
.dht-media[data-theme=vita] .dht-media-ctl button{background:#fff;color:#0b4fb0;border-color:#fff}
.dht-media[data-theme=ps4] .dht-media-title,.dht-media[data-theme=ps5] .dht-media-title{font-weight:200}
.dht-media[data-theme=xbox]{text-transform:uppercase}
.dht-media[data-theme=xbox] .dht-media-title{color:#c6ff6a;text-shadow:0 0 14px #7dff2a;font-weight:700}
.dht-media[data-theme=xbox] .dht-media-ctl button{border-color:#8fd34a;box-shadow:0 0 12px #6dc02a66}
.dht-media[data-theme=x360] .dht-media-title{font-weight:400}
.dht-media[data-theme=wii] .dht-media-row,.dht-media[data-theme=wiiu] .dht-media-row{border-radius:999px}
.dht-media[data-theme=wii] .dht-media-ctl button,.dht-media[data-theme=wiiu] .dht-media-ctl button{background:linear-gradient(#fff,#e6eef3);border:2px solid #9bd8f0;color:#5d7584}
.dht-media[data-theme=wii] .dht-media-panel,.dht-media[data-theme=wiiu] .dht-media-panel{box-shadow:0 2px 8px #879dab33}
.dht-media[data-theme=minecraft] .dht-media-panel,.dht-media[data-theme=minecraft] .dht-media-row,.dht-media[data-theme=minecraft] .dht-media-ctl button,.dht-media[data-theme=minecraft] .dht-media-tabs button{border-radius:0;border:2px solid #171717;box-shadow:inset 2px 2px #ffffff38,inset -3px -4px #1112168c}
.dht-media[data-theme=minecraft] .dht-media-row[data-on=true]{background:#326f18;color:#fff}
.dht-media[data-theme=minecraft] *{text-shadow:2px 2px #14151a}
.dht-media[data-theme=nazarick] .dht-media-panel{border:1px solid #b9a48066;box-shadow:inset 0 0 30px #000}
.dht-media[data-theme=nazarick] .dht-media-title{letter-spacing:3px;color:#cba765}
.dht-media[data-theme=pain] .dht-media-panel{box-shadow:0 0 24px #a64eeb33}
.dht-media[data-theme=aero] .dht-media-panel,.dht-media[data-theme=aero2] .dht-media-panel,.dht-media[data-theme=aero] .dht-media-mini,.dht-media-mini[data-theme=aero],.dht-media-mini[data-theme=aero2]{backdrop-filter:blur(14px) saturate(1.4);border:1px solid #ffffff88;box-shadow:inset 0 1px #fffc,0 8px 22px #0004}
.dht-media[data-theme=dial] .dht-media-title{font-family:monospace;letter-spacing:2px}
.dht-media[data-theme=republic] .dht-media-panel{border:1px solid #d9bb6955}
${NINTENDO_MEDIA_CSS}
${IISU_MEDIA_CSS}
`;

/** The shared frame: background, title, optional tabs and the button hints, in the theme's look. */
export function MediaFrame({ s, title, tabs, children, hints, onTab, onClose }: { s: Settings; title: ReactNode; onClose?:()=>void; tabs?: { id: string; label: string; on: boolean }[]; onTab?: (id: string) => void; hints?: string[]; children: ReactNode }) {
  return (
    <div className="dht-media" data-theme={s.theme} data-variant={s.theme === "x360" ? s.x360?.style : undefined} data-scheme={iisuSchemeAttr(s)} style={mediaVars(s)}>
      <style>{MEDIA_CSS}</style>
      <Stage background="transparent">
        <header className="dht-media-head">
          <h1 className="dht-media-title">{title}</h1>
          {tabs && <nav className="dht-media-tabs">{tabs.map((t) => <button key={t.id} aria-current={t.on} onClick={() => onTab?.(t.id)}>{t.label}</button>)}</nav>}
        {onClose && <button className="music-close" onClick={onClose}>{t("closePrompt")}</button>}
        </header>
        {children}
        {hints && <div className="dht-media-hints">{hints.map((h) => <span key={h}>{h}</span>)}</div>}
      </Stage>
    </div>
  );
}

function Eq({ paused }: { paused: boolean }) {
  return <span className="dht-media-eq" data-paused={paused} aria-hidden><i /><i /><i /></span>;
}

function Cover({ src, size }: { src?: string; size: number }) {
  const [failed, setFailed] = useState<string>();
  return <div className="dht-media-cover" style={{ width: size, height: size }}>{src && src!==failed ? <img src={src} alt="" onError={() => setFailed(src)} /> : <Icon name="music" size={size * 0.45} />}</div>;
}

const controlPaths = {
  play:"M7 4L21 12 7 20Z", pause:"M6 4H10V20H6ZM14 4H18V20H14Z",
  next:"M4 5L15 12 4 19ZM17 5H20V19H17Z", previous:"M20 5L9 12 20 19ZM4 5H7V19H4Z",
  shuffle:"M3 6H5Q8 6 12 12T19 18H21M18 15L21 18 18 21M3 18H5Q7 18 9 15M15 9Q17 6 19 6H21M18 3L21 6 18 9",
  repeat:"M3 11V9Q3 6 6 6H20M17 3L20 6 17 9M21 13V15Q21 18 18 18H4M7 15L4 18 7 21"
};
function TransportIcon({name,one}:{name:keyof typeof controlPaths;one?:boolean}) {
  const line=name==="shuffle"||name==="repeat";
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={name==="play"||name==="pause"?28:22} height="26">
    <path d={controlPaths[name]} fill={line?"none":"currentColor"} stroke={line?"currentColor":"none"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
    {one&&<path d="M10 11L12 9V15" fill="none" stroke="currentColor" strokeWidth={1.8}/>}
  </svg>;
}

/** The crossfade steps a button / L2 R2 go through (every second from 1 to 12 is in the Y menu's "Music playback"). */
const XF_STEPS = [0, 2, 4, 6, 8, 10, CROSSFADE_MAX];
function nextCrossfade(cur: number, d: 1 | -1): number {
  const i = XF_STEPS.findIndex((v) => v >= cur);
  const at = i < 0 ? XF_STEPS.length - 1 : XF_STEPS[i] === cur ? i : d > 0 ? i - 1 : i;
  return XF_STEPS[(at + d + XF_STEPS.length) % XF_STEPS.length];
}

/** Where the player screen was left, so it reopens there (in any theme). */
const where = { album: 0, track: 0, zone: "albums" as "albums" | "tracks" };

// ───────────── the music player screen ─────────────
const PLAYER_CSS = `
/* Music layout keeps each theme's control shapes, type and focus styles. */
.dht-music{position:absolute;inset:108px 56px 76px;display:grid;grid-template-columns:34% minmax(0,1fr);grid-template-rows:minmax(0,1fr) 148px;gap:18px}
.dht-music .dht-media-panel{min-height:0;min-width:0;display:flex;flex-direction:column;overflow:hidden}
.dht-music .music-list{min-height:0;overflow-y:auto;padding:9px;scrollbar-width:thin}
.dht-music .dht-media-row{scroll-margin-block:9px;gap:13px;min-height:49px;padding:9px 15px;line-height:1.2}
.dht-music .dht-media-row:not([data-on=true]):hover{background:color-mix(in srgb,currentColor 10%,transparent)}
.dht-music .dht-media-row[data-album=true]:not([data-on=true]){box-shadow:inset 0 0 0 2px color-mix(in srgb,currentColor 38%,transparent)}
.dht-music .dht-media-row small,.dht-music .music-line{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dht-music .music-info{min-width:0;flex:1}
.dht-music .music-top{min-height:68px;padding:12px 24px;display:flex;gap:16px;align-items:center;border-bottom:1px solid color-mix(in srgb,currentColor 16%,transparent)}
.dht-music .music-top strong{font-size:21px;font-weight:600}
.dht-music .music-top small,.dht-music .music-artist{font-size:15px;color:var(--m-sub);margin-top:3px}
.dht-music .music-count,.dht-music .music-index,.dht-music .music-time{font-variant-numeric:tabular-nums;font-size:15px}
.dht-music .music-count{margin-left:auto;opacity:.85}
.dht-music .music-index{text-align:center;min-width:34px;opacity:.8}
.dht-music .dht-media-cover{border-radius:min(12px,var(--m-radius));background:linear-gradient(135deg,transparent,#0002),color-mix(in srgb,currentColor 12%,transparent)}
.dht-music .music-transport{grid-column:1/-1;flex-direction:row;align-items:center;gap:22px;padding:14px 24px}
.dht-music .music-track{font-size:23px;font-weight:600}
.dht-music .music-time{display:flex;align-items:center;gap:12px;margin-top:6px}
.dht-music .music-time input{appearance:none;flex:1;min-width:0;height:24px;background:transparent;cursor:pointer;margin:0;color:inherit}
.dht-music .music-time input::-webkit-slider-runnable-track{height:6px;border-radius:4px;background:linear-gradient(to right,currentColor var(--progress),color-mix(in srgb,currentColor 20%,transparent) var(--progress))}
.dht-music .music-time input::-webkit-slider-thumb{appearance:none;height:14px;width:14px;margin-top:-4px;border-radius:50%;background:currentColor}
.dht-music .dht-media-status{font-size:15px;gap:16px;white-space:nowrap;overflow:hidden;margin-top:6px}
.dht-music .dht-media-status span{overflow:hidden;text-overflow:ellipsis}
.dht-music .dht-media-ctl button{font-size:15px;transition:transform .12s}
.dht-music .dht-media-ctl button:hover:not(:disabled){transform:scale(1.06)}
.dht-music .dht-media-ctl button:active:not(:disabled){transform:scale(.93)}
.dht-music .dht-media-ctl button:disabled{opacity:.48;cursor:default}
.dht-music .dht-media-ctl button.dht-media-big{width:64px;height:64px;background:var(--m-accent);color:var(--m-accent-text);border:0}
.dht-music .dht-media-ctl button.dht-media-xf{line-height:1.1;gap:0;min-width:88px;max-width:158px}
.dht-music .dht-media-xf small{font-size:12px;text-overflow:ellipsis;max-width:100%;overflow:hidden}
.dht-music .music-empty{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:14px;padding:20px;font-size:20px}
.music-empty span{max-width:570px;line-height:1.5}
.dht-media .music-close{margin-left:auto;display:flex;align-items:center;gap:10px;background:var(--m-panel);color:var(--m-text);border:1px solid color-mix(in srgb,currentColor 30%,transparent);border-radius:var(--m-radius);font:inherit;font-size:17px;padding:9px 18px;cursor:pointer}
.dht-media .music-close:hover{background:var(--m-accent);color:var(--m-accent-text)}
.dht-media .dht-music~.dht-media-hints{max-height:66px;gap:4px 18px;align-content:center;font-size:15px}
.dht-media[data-theme=switch] .dht-music{bottom:94px}
.dht-media[data-theme=n3ds] .dht-music{top:80px}
.dht-media[data-theme=x360][data-variant=metro] .dht-music .dht-media-ctl button{border-radius:0}
.dht-media[data-theme=x360][data-variant=kinect] .dht-music{--m-sub:#555;--m-accent:#4d9d18;--m-accent-text:#101d06}
.dht-media[data-theme=x360][data-variant=blades] .dht-music{--m-accent-text:#963e04}
.dht-media[data-theme=x360][data-variant=nxe] .dht-music .music-transport{box-shadow:inset 0 2px #ffffff26,0 10px 20px #0004}
.dht-media[data-theme=xbox] .dht-music .dht-media-cover{border-radius:50%;box-shadow:0 0 10px #98ff444d}
.dht-media:is([data-theme=psp],[data-theme=ps3]) .music-transport{border-top:1px solid #ffffff59}
.dht-media:is([data-theme=wii],[data-theme=wiiu]) .dht-music{--m-sub:#425e71;--m-text:#27485d}
.dht-media:is([data-theme=wii],[data-theme=wiiu]) .dht-music .dht-media-ctl button[data-on=true]{background:linear-gradient(#117ba4,#075783);color:white;border-color:#52c2ed}
.dht-media[data-theme=retrovision] .dht-music{font-family:Consolas,monospace}
.dht-media[data-theme=feisar-home] .music-top{border-color:#b90830}
.dht-media[data-theme=paper-home] .dht-music .dht-media-panel{box-shadow:3px 4px 0 #392c2440}
@media(prefers-reduced-motion:reduce){.dht-music *{transition:none!important;animation:none!important}.dht-media-eq i{height:8px}}

`;

export function MusicPlayerView({ onClose }: { onClose: () => void }) {
  useFullMusicPlayer(true);
  const s = useMediaSettings();
  const albums = useMusic();
  const p = usePlayer();
  const list: MusicAlbum[] = albums ?? [];
  const playingAlbum = p.album ? list.findIndex((a) => a.id === p.album!.id) : -1;
  const [album, setAlbum] = useState(() => (playingAlbum >= 0 && where.zone === "albums" ? playingAlbum : where.album));
  const [track, setTrack] = useState(where.track);
  const [zone, setZone] = useState(where.zone);
  useEffect(()=>{
    if (!albums) return;
    const index=Math.min(album, Math.max(0, albums.length-1));
    setAlbum(index);
    setTrack(i=>Math.min(i,Math.max(0,(albums[index]?.tracks.length??0)-1)));
  },[albums,album]);
  const al = list[Math.min(album, Math.max(0, list.length - 1))];
  const multidisc = al?.tracks.some(item=>item.disc && item.disc!==al.tracks[0]?.disc);
  useEffect(() => { where.album = album; where.track = track; where.zone = zone; }, [album, track, zone]);
  const albumsRef = useRef<HTMLDivElement>(null), tracksRef = useRef<HTMLDivElement>(null);
  useEffect(() => { albumsRef.current?.querySelector("[data-on=true]")?.scrollIntoView({ block: "nearest" }); }, [album,albums,zone]);
  useEffect(() => { tracksRef.current?.querySelector("[data-on=true]")?.scrollIntoView({ block: "nearest" }); }, [track, album, zone, albums]);
  const isPlaying = (a: MusicAlbum | undefined, i: number) => !!a && p.album?.id === a.id && p.index === i;
  const start = (a: MusicAlbum, i: number) => {
    if (isPlaying(a, i)) musicPlayer.toggle();
    else { musicPlayer.play(a, i); musicPlayer.show(false); }
  };
  const live = useRef({ album, track, zone, al, n: list.length });
  live.current = { album, track, zone, al, n: list.length };
  useEffect(() => pushModalInput((e: Press) => {
    const c = live.current;
    const move = (d: number) => {
      if (c.zone === "albums") { const nx = Math.max(0, Math.min(c.n - 1, c.album + d)); if (nx !== c.album) { setAlbum(nx); setTrack(0); playSound("move"); } }
      else { const nx = Math.max(0, Math.min((c.al?.tracks.length ?? 1) - 1, c.track + d)); if (nx !== c.track) { setTrack(nx); playSound("move"); } }
    };
    switch (e.btn) {
      case "up": move(-1); break;
      case "down": move(1); break;
      case "right": if (c.zone === "albums" && c.al) { setZone("tracks"); playSound("move"); } else musicPlayer.seek(10); break;
      case "left": if (c.zone === "tracks") { setZone("albums"); playSound("move"); } break;
      case "a":
        if (c.zone === "albums" && c.al) { setZone("tracks"); playSound("select"); }
        else if (c.al?.tracks[c.track]) { start(c.al, c.track); playSound("select"); }
        break;
      case "x": musicPlayer.setShuffle(!musicPlayer.state().shuffle); playSound("select"); break;
      case "y": musicPlayer.cycleRepeat(); playSound("select"); break;
      case "l2": case "r2": musicPlayer.setCrossfade(nextCrossfade(musicPlayer.state().crossfade, e.btn === "r2" ? 1 : -1)); playSound("select"); break;
      case "l1": musicPlayer.prev(); break;
      case "r1": musicPlayer.next(); break;
      case "menu": musicPlayer.stop(); break;
      case "b": playSound("back"); onClose(); break;
      default: break; // everything else is swallowed while open
    }
    return true;
  }), []);
  const cur = p.album?.tracks[p.index];
  const pct = p.duration ? Math.min(100, (p.time / p.duration) * 100) : 0;
  return (
    <MediaFrame s={s} title={t("musicPlayer")} onClose={onClose} hints={[t("mediaHintPlayPause"), t("mediaHintTrack"), t("mediaHintShuffle"), t("mediaHintRepeat"), t("mediaHintCrossfade"), t("mediaHintStop"), t("mediaHintClose")]}>
      <style>{PLAYER_CSS}</style>
      <div className="dht-music">
      {!list.length ? <div className="music-empty dht-media-panel">
        <Icon name="music" size={64} />
        <span>{albums === null ? t("lookingForMusic") : t("noMusicYet")}</span>
      </div> : <>
        <section className="dht-media-panel">
          <header className="music-top"><strong>{t("album")}</strong><span className="music-count">{album+1} / {list.length}</span></header>
          <div ref={albumsRef} className="music-list">
            {list.map((a, i) => (
              <button key={a.id} className="dht-media-row" data-on={i === album && zone === "albums"} data-album={i === album} data-playing={p.album?.id === a.id} onClick={() => { setAlbum(i); setTrack(0); setZone("tracks"); }}>
                <Cover src={a.cover} size={48} />
                <span className="music-info"><span className="music-line">{a.name}</span><small>{a.artist || t("tracksCount",{count:a.tracks.length})}</small></span>
                <Eq paused={!p.playing} />
              </button>
            ))}
          </div>
        </section>
        <section className="dht-media-panel">
          <header className="music-top">
            <Cover src={al?.cover} size={54} />
            <div className="music-info"><strong className="music-line">{al?.name}</strong>{al?.artist && <small className="music-line">{al.artist}</small>}</div>
            <span className="music-count">{t("tracksCount",{count:al?.tracks.length??0})}</span>
          </header>
          <div ref={tracksRef} className="music-list">
            {al?.tracks.map((item, i) => (
              <button key={item.id} className="dht-media-row" data-on={zone === "tracks" && i === track} data-playing={isPlaying(al, i)} onClick={() => { setZone("tracks"); setTrack(i); start(al, i); }}>
                <span className="music-index">{String(i+1).padStart(2,"0")}</span>
                <span className="music-line music-info">{item.title}</span>
                {multidisc && item.disc && <small className="music-line">◉ {item.disc}</small>}
                <Eq paused={!p.playing} />
              </button>
            ))}
          </div>
        </section>
      </>}
      <section className="dht-media-panel music-transport" aria-label={t("nowPlaying")}>
        <Cover src={p.album?.cover ?? al?.cover} size={108} />
        <div className="music-info">
          <div className="music-track music-line">{cur?.title ?? t("nothingPlaying")}</div>
          <div className="music-artist music-line">{p.album ? [p.album.name, p.album.artist].filter(Boolean).join(" · ") : t("pickAlbumAndTrack")}</div>
          <div className="music-time">
            <span>{fmtClock(p.time)}</span>
            <input type="range" aria-label="Playback position" disabled={!p.duration} min={0} max={p.duration||1} step={0.1} value={p.time}
              style={{"--progress":pct+"%"} as CSSProperties} onChange={e=>musicPlayer.seekTo(Number(e.currentTarget.value))} />
            <span>{fmtClock(p.duration)}</span>
          </div>
          <div className="dht-media-status" data-error={!!p.error}>
            {p.error ? <span>{p.error}</span> : <>
              <span>{t("repeat")} {p.repeat==="off"?t("off"):REPEAT_NAMES[p.repeat].toLowerCase()}</span>
              {p.shuffle && <span>{t("shuffle")}</span>}
              {p.crossfade > 0 && <span>{p.fading ? t("crossfading") : t("crossfadeSeconds", { sec: p.crossfade })}</span>}
            </>}
          </div>
        </div>
        <div className="dht-media-ctl">
          <button aria-label="Shuffle" aria-pressed={p.shuffle} data-on={p.shuffle} onClick={() => musicPlayer.setShuffle(!p.shuffle)}><TransportIcon name="shuffle" /></button>
          <button aria-label="Previous" disabled={!p.album} onClick={() => musicPlayer.prev()}><TransportIcon name="previous" /></button>
          <button className="dht-media-big" aria-label={p.playing ? "Pause" : "Play"} disabled={!p.album&&!al?.tracks.length} onClick={() => (p.album ? musicPlayer.toggle() : al && start(al, track))}><TransportIcon name={p.playing?"pause":"play"} /></button>
          <button aria-label="Next" disabled={!p.album} onClick={() => musicPlayer.next()}><TransportIcon name="next" /></button>
          <button aria-label={`Repeat ${p.repeat}`} title={REPEAT_NAMES[p.repeat]} data-on={p.repeat !== "off"} onClick={() => musicPlayer.cycleRepeat()}><TransportIcon name="repeat" one={p.repeat==="one"} /></button>
          <button className="dht-media-xf" aria-label={`Crossfade ${crossfadeName(p.crossfade)}`} data-on={p.crossfade > 0} onClick={() => musicPlayer.setCrossfade(nextCrossfade(p.crossfade, 1))}>{p.crossfade ? `${p.crossfade} s` : t("off")}<small>{t("crossfade")}</small></button>
        </div>
      </section>
    </div>
    </MediaFrame>
  );
}

/** The small "now playing" card on the home of every theme while the shared player has music. */
export function NowPlayingMini({ onOpen }: { onOpen: () => void }) {
  const s = useMediaSettings();
  const p = usePlayer();
  if (!p.album || fullMusicPlayerVisible()) return null;
  const track = p.album.tracks[p.index];
  return (
    <div className="dht-media-mini" data-theme={s.theme} data-scheme={iisuSchemeAttr(s)} style={mediaVars(s)} onClick={onOpen} role="button" aria-label={t("openMusicPlayer")}>
      <style>{MEDIA_CSS}</style>
      <Cover src={p.album.cover} size={52} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{track?.title ?? p.album.name}</b>
        <small>{p.playing ? t("nowPlaying") : t("paused")} · {p.album.name}</small>
        <div className="dht-media-bar"><div style={{ width: `${p.duration ? Math.min(100, (p.time / p.duration) * 100) : 0}%` }} /></div>
      </div>
      <div className="dht-media-mini-controls">
        <button type="button" aria-label="Previous" onClick={(e) => { e.stopPropagation(); musicPlayer.prev(); }}>⏮</button>
        <button type="button" aria-label={p.playing ? "Pause" : "Play"} onClick={(e) => { e.stopPropagation(); musicPlayer.toggle(); }}>{p.playing ? "❚❚" : "▶"}</button>
        <button type="button" aria-label="Next" onClick={(e) => { e.stopPropagation(); musicPlayer.next(); }}>⏭</button>
      </div>
    </div>
  );
}
