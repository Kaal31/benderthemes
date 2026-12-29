import { t as localText } from "../i18n";
import {artworkMode,artworkThemeKey,useSquareArtwork} from '../squareArtwork';
import {WiiuGameIcon} from './WiiuGameIcon';
import {useSettings as useArtworkSettings} from '../settings';
import {DownloadBar} from "../downloadUi";
import {BackgroundMedia} from "../WallpaperMedia";
import { GameHero } from "../common";
// PS Vita home: pages of bubbles scrolled vertically, user folders (and Steam
// collections as folders), rearranging, and a LiveArea gate for each game.
import { useAssets } from "../assets";
import { useNotices } from "../activity";
import { achievements, openAchievements } from "../library";
import { LiveButton, liveRows, VitaGamePage, VitaInfoBar, VITA_PANELS, VitaUI } from "./VitaPanels";
import { Navigation, ConfirmModal, showModal, TextField } from "@decky/ui";
import { CSSProperties, ReactElement, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { AnimCanvas } from "../canvas";
import { BatteryGlyph, GameArt, Img, NameArt, Icon, IconName, MenuItem, MenuView, themeMenu, useHome, useMenu, useRemembered } from "../common";
import { clamp, Press, spatial, Stage, ThemeRoot, useStage } from "../input";
import { fmtLastPlayed, fmtPlaytime, gameIconUrls, Game, openSteam, SteamPlace } from "../library";
import { showTitle, themeFx, THEMES, updateVita, VitaFolder, VitaLook } from "../settings";
import { fmtTime, playSound, useBattery, useClock, useWallpaper } from "../steam";
import { useVitaSkin, VitaSkin } from "../skins";
import { Badges } from "../badges";
import { useVitaGlass } from "./vitaGlass";
import { useBubbleMotion } from "../motion";
import { ArtEdge, BubbleDefs, BubbleStyle, EdgeArt, VitaBubble } from "./vitaBubble";
import { pressLock, useVitaLock, VitaLockScreen } from "./vitaLock";
import { useSmoothIcon } from "../iconSmooth";
import { useStockBubble } from "./vitaStockBubble";

import { useReportFocus } from "../focus";
const PER_PAGE = 10;
const D = 184; // bubble diameter (~138 px on the 960×544 Vita screen)
const BAR = 43; // information bar height
const FOLDER_COLORS = ["#3fa9f5", "#f5a623", "#7ed321", "#e94b8a", "#9b59d0", "#50e3c2", "#f8e71c", "#d0021b"];

interface SysBubble {
  id: string;
  label: string;
  icon: IconName;
  color: string;
  place?: SteamPlace;
  skinKey: string; // Vita custom-theme icon this bubble takes
  altKey?: string; // fallback icon key
}
const TROPHIES: SysBubble = { id:"trophies",label:"Trophies",icon:"trophy",color:"#936a0a",skinKey:"trophy" };
const APP_ICONS: Record<string,string> = {library:"content-manager", media:"photos"};
const SYSTEM: SysBubble[] = [
  { id: "library", label: "Library", icon: "library", color: "#2b6fd6", place: "library", skinKey: "hostCollabo" },
  { id: "store", label: "Store", icon: "store", color: "#1b4fa8", place: "store", skinKey: "store", altKey: "near" },
  { id: "friends", label: "Friends", icon: "friends", color: "#3aa35a", place: "friends", skinKey: "friend" },
  { id: "media", label: "Screenshots", icon: "photo", color: "#e0902a", place: "media", skinKey: "camera" },
  { id: "browser", label: "Browser", icon: "globe", color: "#2a9fd6", place: "browser", skinKey: "browser" },
  { id: "downloads", label: "Downloads", icon: "download", color: "#7a5bd0", place: "downloads", skinKey: "message" },
  { id: "settings", label: "Settings", icon: "gear", color: "#6d7a8c", skinKey: "settings" },
  { id: "power", label: "Power", icon: "power", color: "#3b4252", place: "power", skinKey: "power" },
];

type VItem =
  | { key: string; kind: "game"; label: string; game: Game }
  | { key: string; kind: "folder"; label: string; games: Game[]; folder: VitaFolder }
  | { key: string; kind: "col"; label: string; games: Game[] }
  | { key: string; kind: "sys"; label: string; sys: SysBubble };

// Page layout, measured from a real Vita home page (960×544): rows of 3 · 4 · 3,
// row 2 offset half a step, everything centred on the screen.
const VITA_SLOTS: [number, number][] = [
  [261, 130], [480, 130], [712, 130],
  [163, 285], [371, 285], [590, 285], [828, 285],
  [258, 437], [480, 437], [712, 437],
];
const ORB_SLOTS = [[249,130],[479,130],[709,130],[142,284],[366,284],[590,284],[814,284],[249,438],[479,438],[709,438]];
function slotPos(i: number, W: number, H: number, folder = false, orb = false) {
  const [vx, vy] = (orb ? ORB_SLOTS : VITA_SLOTS)[i];
  if (folder) return {x:vx*W/960,y:H*(i<3?.32:i<7?.57:.82)};
  const sx = W / 960;
  const sy = Math.min(1.42, (H - BAR) / 512);
  const off = (H - BAR - 512 * sy) / 2;
  return { x: vx * sx, y: BAR + off + (vy - 32) * sy - (orb ? 0 : 8) };
}

// ───────────── background ─────────────
// Default Vita-style backdrop: deep blue to cyan with slow bands of light.
function drawVitaWave(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < 5; k++) {
    const base = h * (0.52 + k * 0.07);
    const grad = ctx.createLinearGradient(0, base - 80, 0, base + 120);
    grad.addColorStop(0, "rgba(160,230,255,0)");
    grad.addColorStop(0.45, `rgba(160,230,255,${0.05 + k * 0.012})`);
    grad.addColorStop(1, "rgba(160,230,255,0)");
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const u = x / w;
      ctx.lineTo(x, base + Math.sin(u * 3.1 + t * (0.18 + k * 0.04) + k * 1.3) * h * 0.05 - u * h * 0.12);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function VitaBackground({ page, skin, animate }: { page: number; skin: VitaSkin | null; animate: boolean }) {
  const { W, H } = useStage();
  const wall = useWallpaper("vita");
  const skinBg = skin?.pages.length ? skin.pages[Math.min(page, skin.pages.length - 1)] : null;
  const img = skinBg ?? wall;
  return (
    <div className="dht-vita-bg" style={{ position: "absolute", inset: 0 }}>
      <div
        className="dht-vita-bg-gradient"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "var(--dht-vita-bg, radial-gradient(ellipse 75% 22% at 35% 64%, rgba(190,245,255,0.55), transparent 70%), radial-gradient(ellipse 90% 45% at 20% 100%, rgba(110,225,255,0.65), transparent 70%), linear-gradient(176deg, #031d42 0%, #08427e 26%, #1477bd 48%, #33b2e6 66%, #49c9ef 78%, #2696d6 100%))",
        }}
      />
      {img && <BackgroundMedia key={img.slice(-40)} src={img} data-dht-from-skin={skinBg ? "" : undefined} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
      {!img && <AnimCanvas width={W} height={H} animate={animate} fps={24} draw={drawVitaWave} />}
    </div>
  );
}

// ───────────── bubbles ─────────────
// Rendering lives in vitaBubble.tsx (several selectable styles).
interface MotionProps {
  motion: boolean;
  phase: number;
  sway: "off" | "gentle" | "lively";
  edge: ArtEdge;
}
function Sphere({ children, bg, art = true, style, mp }: { children: ReactNode; bg?: string; art?: boolean; style: BubbleStyle; mp: MotionProps }) {
  return (
    <VitaBubble d={D} style={style} bg={bg} zoomArt={art} motion={mp.motion} phase={mp.phase} sway={mp.sway} edge={mp.edge}>
      {children}
    </VitaBubble>
  );
}

/** A finished bubble picture (theme or stock), drawn flat as on the console; floats and sways like the others. */
function ImageBubble({ url, mp, kind, shadow = 100 }: { url: string; mp: MotionProps; kind: string; shadow?: number }) {
  const k = shadow / 100;
  const swayK = 0.75 + ((mp.phase * 7.3) % 1) * 0.5;
  return (
    <div
      className="dht-bubble-float"
      style={{ width: D, height: D, animation: mp.sway === "off" ? "none" : `dhtBubbleFloat ${mp.sway === "gentle" ? 7.5 : 5.5}s ease-in-out ${-mp.phase}s infinite`, ["--dht-float-distance" as any]: mp.sway === "lively" ? "5px" : "2px", ["--dht-float-angle" as any]: mp.sway === "lively" ? "1.3deg" : ".55deg" }}
    >
      <div className={`dht-bubble-icon--${kind}${mp.motion ? " dht-bubble-sway" : ""}`} style={{ width: D, height: D, position: "relative", ["--dht-sway-k" as any]: swayK }}>
        <img src={url} alt="" draggable={false} data-dht-from-skin={kind === "theme" ? "" : undefined} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", borderRadius: "50%", clipPath: "circle(50% at 50% 50%)", filter: k > 0 ? `drop-shadow(0 ${(5 * Math.min(k, 1.5)).toFixed(1)}px ${(6 * k).toFixed(1)}px rgba(0,20,50,${Math.min(0.85, 0.4 * k).toFixed(2)}))` : undefined }} />
      </div>
    </div>
  );
}
function ThemeBubbleIcon({ src, mp, smooth, shadow, orb }: { src: string; mp: MotionProps; smooth: number; shadow: number; orb: boolean }) {
  const url = useSmoothIcon(src, smooth) ?? src;
  return <div className="dht-vita-imported-bubble" style={{width:D,height:D,["--dht-bubble-shadow" as any]:shadow>0?`drop-shadow(0 ${5*shadow/100}px ${6*shadow/100}px rgba(0,20,50,.4))`:"none"}}>
    <Sphere style={orb ? "orb" : "rounded"} art={false} mp={mp}>
      <img src={url} alt="" draggable={false} data-dht-from-skin="" style={{width:"100%",height:"100%",objectFit:"contain",display:"block",borderRadius:"50%"}}/>
      {!orb && <div className="dht-vita-theme-highlight" style={{position:"absolute",left:"17%",top:"5%",width:"66%",height:"27%",borderRadius:"50%",pointerEvents:"none",background:"linear-gradient(180deg,rgba(255,255,255,.83),rgba(255,255,255,.32) 48%,rgba(255,255,255,0) 100%)",transform:"rotate(-8deg)"}}/>}
    </Sphere>
  </div>;
}
function StockBubbleIcon({ item, bs, mp }: { item: { icon: IconName; color: string }; bs: BubbleStyle; mp: MotionProps }) {
  const { url, probe } = useStockBubble(item.icon, item.color);
  if (url) return <ImageBubble url={url} mp={mp} kind="stock" />;
  return (
    <>
      {probe}
      <LiveStock item={item} bs={bs} mp={mp} />
    </>
  );
}
function LiveStock({ item, bs, mp, solid }: { item: { icon: IconName; color: string }; bs: BubbleStyle; mp: MotionProps; solid?: boolean }) {
  return (
    <Sphere style={bs} mp={mp} art={false} bg={solid ? item.color : "radial-gradient(circle at 50% 35%, #ffffff 0%, #eef3f8 55%, #c9d6e3 100%)"}>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon name={item.icon} size={bs === "orb" ? 94 : 86} color={solid ? "#fff" : item.color} />
      </div>
    </Sphere>
  );
}

type VitaArt = "portrait" | "landscape" | "icon";
/** Vita icon0 is a square illustration. Prefer client/custom icons when requested,
 * and keep the existing portrait/header fallback for games without one. */
function VitaGameArt({game,art,style,position}:{game:Game;art:VitaArt;style:CSSProperties;position?:string}) {
  const settings=useArtworkSettings(),mode=artworkMode(settings),custom=useSquareArtwork(artworkThemeKey(settings),game.appid);
  const icons=useMemo(()=>art==="icon"?gameIconUrls(game):[],[game,art]);
  const fallback=<GameArt flat g={game} kind={art==="icon"?"portrait":art} style={style} position={position}/>;
  if(mode!=='auto'&&mode!=='covers'||custom&&mode==='auto')return <div style={{position:'relative',...style}}><WiiuGameIcon game={game}/></div>;
  return art==="icon"?<><Img key={[...icons,...game.art.portrait,...game.art.landscape].join("|")} className="dht-vita-game-icon" srcs={[...icons,...game.art.portrait,...game.art.landscape]} fit="cover" style={style} position="center" fallback={<NameArt name={game.name} style={style}/>}/><DownloadBar appid={game.appid}/></>:fallback;
}

function Bubble({ item, ui, art, skin, bs, mp, stock, smooth, shadow }: { item: VItem; ui: VitaUI; art: VitaArt; skin: VitaSkin | null; bs: BubbleStyle; mp: MotionProps; stock: "image" | "live"; smooth: number; shadow: number }) {
  if (item.kind === "game")
    return (
      <Sphere style={bs} mp={mp}>
        <VitaGameArt game={item.game} art={art} style={{width:"100%",height:"100%"}} position={art === "portrait" ? "50% 36%" : "50% 50%"} />
      </Sphere>
    );
  if (item.kind === "sys") {
    const custom = skin?.icons[item.sys.skinKey] ?? (item.sys.altKey ? skin?.icons[item.sys.altKey] : undefined);
    // Theme textures provide the artwork; the Vita supplies the rounded glass
    // surface, reflection and rim, as it does for its system bubbles.
    if (custom)
      return (
        <ThemeBubbleIcon src={custom} mp={mp} smooth={smooth} shadow={shadow} orb={bs === "orb"} />
      );
    const image=ui["app-"+(APP_ICONS[item.sys.id]??item.sys.id)+"-icon"];
    if (image && (stock==="image" || item.sys.id==="trophies"))
      return <Sphere style={bs} art={bs==="orb"} mp={mp}><img src={image} draggable={false} alt="" style={{display:"block",width:"100%",height:"100%",objectFit:"cover"}}/></Sphere>;
    // Stock system bubble: by default a finished picture (coloured glossy sphere + white glyph) like the
    // console's own icons; "live" keeps the selectable glass style with a coloured glyph.
    // A baked glossy shell would double the reflection under the sphere.
    if (bs === "orb") return <LiveStock item={item.sys} bs={bs} mp={mp} solid={stock === "image"} />;
    return stock === "image" ? <StockBubbleIcon item={item.sys} bs={bs} mp={mp} /> : <LiveStock item={item.sys} bs={bs} mp={mp} />;
  }
  // Clear folder shell: the wallpaper remains visible between its miniature bubbles.
  const minis = item.games.slice(0, 10);
  // Centre short folders; larger folders form balanced rows within the sphere.
  const rowsByCount: number[][] = [[], [1], [2], [3], [2,2], [2,3], [3,3], [2,3,2], [3,2,3], [3,3,3], [3,4,3]];
  const rows = rowsByCount[minis.length];
  const miniSlots = rows.flatMap((count, row) => {
    const y = 50 + (row - (rows.length - 1) / 2) * 29;
    return Array.from({length:count}, (_, col) => [50 + (col - (count - 1) / 2) * 28, y]);
  });
  return (
    <div className="dht-vita-folder-icon" style={{position:"relative",width:D,height:D,borderRadius:"50%",overflow:"hidden",border:"1px solid rgba(187,223,255,.3)",background:"radial-gradient(ellipse at 48% 7%,rgba(231,246,255,.17),transparent 30%),radial-gradient(circle at 48% 38%,rgba(15,31,75,.03) 40%,rgba(15,28,81,.12) 76%,rgba(42,70,135,.3) 94%,rgba(163,206,255,.35) 99%)",boxShadow:"inset 2px 1px 4px rgba(231,247,255,.28),inset -3px -5px 8px rgba(13,30,90,.3)"}}>
        {minis.map((g,i) => (
          <div key={g.appid} style={{ position: "absolute",left:`${miniSlots[i][0]}%`,top:`${miniSlots[i][1]}%`,width:"25%",height:"25%",transform:"translate(-50%,-50%)", borderRadius: "50%", overflow: "hidden", boxShadow: "inset 0 0 3px #ffffff77" }}>
            <EdgeArt edge={mp.edge} zoom={1.035}>
              <VitaGameArt game={g} art={art} style={{ width: "100%", height: "100%" }} />
            </EdgeArt>
            <div style={{position:"absolute",inset:0,borderRadius:"50%",pointerEvents:"none",background:"radial-gradient(ellipse at 38% 8%,#ffffff66,transparent 48%,#00112844 90%)",boxShadow:"inset 0 0 2px #e4f5ff99"}} />
          </div>
        ))}
    </div>
  );
}

// ───────────── information bar & page indicator ─────────────
function VitaStatus({ h24, color, title, count }: { h24: boolean; color?: string; title?: string; count?: number }) {
  const now = useClock(15000);
  const bat = useBattery();
  const t = fmtTime(now, h24);
  const m = /^(.*) (AM|PM)$/.exec(t);
  return (
    <div className="dht-vita-bar dht-statusbar" style={{ position: "absolute", left: 0, right: 0, top: 0, height: BAR, background: `var(--dht-vita-bar, ${color ?? "#000"})`, display: "flex", alignItems: "center", padding: "0 18px", color: "#fff", zIndex: 20 }}>
      <svg width="26" height="22" viewBox="0 0 26 22" style={{ opacity: 0.95 }}>
        <circle cx="4" cy="18" r="2.6" fill="#fff" />
        <path d="M2 10a10 10 0 0110 10M2 3a17 17 0 0117 17" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </svg>
      <div style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 10 }}>
        <Icon name="home" size={26} color="#fff" />
        {/* Folder titles are drawn inside the expanded folder, below this bar. */}
        {title != null && (
          <span className="dht-folder-title" style={{ minWidth: 0, maxWidth: "45%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 21, fontWeight: 500, textShadow: "0 1px 2px rgba(0,0,0,0.6)" }}>
            {title} {count != null && <span style={{ opacity: 0.7, fontSize: 16 }}>({count})</span>}
          </span>
        )}
      </div>
      <span style={{ fontSize: 30, fontWeight: 400, letterSpacing: 0.5 }}>
        {m ? m[1] : t}
        {m && <span style={{ fontSize: 17, marginLeft: 5 }}>{m[2]}</span>}
      </span>
      {bat && (
        <div style={{ marginLeft: 14, marginRight: 52 }}>
          <BatteryGlyph level={bat.level} charging={bat.charging} color="#9be15d" w={38} />
        </div>
      )}
      {/* notification sphere peeking from the corner */}
      <div style={{ position: "absolute", right: -22, top: -26, width: 82, height: 82, borderRadius: "50%", background: "radial-gradient(circle at 40% 35%, #c9ecff, #3e8fe0 55%, #164a9a 100%)", boxShadow: "0 2px 8px rgba(0,0,0,0.5)" }} />
    </div>
  );
}

/** Page dots on the left. Tap a dot to jump there; the page a swipe is heading to lights up. */
export const DOT_STEP = 28;
export const dotsTop = (H: number) => H * 0.39;
function PageDots({ page, pages, target, ui }: { ui: VitaUI; page: number; pages: number; target?: number | null }) {
  const { H } = useStage();
  if (pages <= 1) return null;
  return (
    <div className="dht-pagedots" style={{ position: "absolute", left: 13, top: dotsTop(H) - 8, width: 28, padding: "8px 0", display: "flex", flexDirection: "column", alignItems: "center", zIndex: 10, borderRadius: 14, background: target != null ? "rgba(255,255,255,0.12)" : "transparent", transition: "background 200ms" }}>
      {Array.from({ length: pages }).map((_, i) => {
        const on = i === page;
        const aim = i === target;
        const d = on ? 13 : aim ? 12 : 9;
        return (
          <div key={i} className="dht-pagedot" data-selected={on} style={{ height: DOT_STEP, display: "flex", alignItems: "center" }}>
            {ui["home-dot"] && ui["home-dot-current"] && !aim ?
              <img width={28} alt="" src={ui[on?"home-dot-current":"home-dot"]}/> :
              <div style={{ width: d, height: d, borderRadius: "50%", background: on ? "#fff" : aim ? "rgba(200,240,255,0.95)" : "rgba(220,240,255,0.55)", boxShadow: on ? "0 0 8px rgba(255,255,255,0.9)" : aim ? "0 0 12px 3px rgba(120,210,255,0.9)" : "none", transition: "all 160ms" }} />}
          </div>
        );
      })}
    </div>
  );
}

// ───────────── LiveArea ─────────────
type LiveBtn = "start" | "page" | "menu";
function LiveArea({ game, focus, closing, art, peel = 0, onTap }: { game: Game; focus: LiveBtn; closing: boolean; art: VitaArt; peel?: number; onTap?: (b: LiveBtn) => void }) {
  const { W, H } = useStage();
  const ring = (on: boolean): CSSProperties => (on ? { boxShadow: "0 0 0 4px #fff, 0 0 24px 6px rgba(80,190,255,0.9)" } : { boxShadow: "0 6px 18px rgba(0,0,0,0.4)" });
  return (
    <div
      className="dht-livearea"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 30,
        animation: closing ? "dhtPeel 420ms ease-in forwards" : "dhtLiveIn 280ms ease-out",
        // finger-driven peel from the top-right corner
        clipPath: !closing && peel > 0 ? `polygon(0 0, ${(1 - 2 * peel) * 100}% 0, 100% ${2 * peel * 100}%, 100% 100%, 0 100%)` : undefined,
      }}
    >
      <GameHero g={game} theme="vita" />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.45), rgba(0,0,0,0.05) 35%, rgba(0,0,0,0.55))" }} />
      {/* header: bubble + title */}
      <div style={{ position: "absolute", left: 40, top: 62, display: "flex", alignItems: "center", gap: 18 }}>
        <div style={{ width: 84, height: 84, borderRadius: "50%", overflow: "hidden", boxShadow: "0 0 0 3px #fff, 0 4px 12px rgba(0,0,0,0.5)" }}>
          <VitaGameArt game={game} art={art} style={{ width: "100%", height: "100%" }} />
        </div>
        <div style={{ color: "#fff", fontSize: 30, fontWeight: 600, textShadow: "0 2px 8px rgba(0,0,0,0.7)", maxWidth: 640 }}>{game.name}</div>
      </div>
      {/* gate */}
      <div style={{ position: "absolute", left: W * 0.47, top: H * 0.25, width: 560, transition: "transform 150ms", transform: focus === "start" ? "scale(1.03)" : "none" }}>
        <div className="dht-livearea-gate" data-selected={focus === "start"} onClick={() => onTap?.("start")} style={{ width: 560, height: 262, borderRadius: 16, overflow: "hidden", position: "relative", ...ring(focus === "start") }}>
          <GameArt g={game} kind="landscape" style={{ width: "100%", height: "100%" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 64, background: "linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,0.75))", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ color: "#fff", fontSize: 30, fontWeight: 700, letterSpacing: 1, textShadow: "0 2px 6px #000" }}>{game.installed?localText("start"):"Install"}</span>
          </div>
        </div>
      </div>
      {/* info card */}
      <div className="dht-livearea-info" style={{ position: "absolute", left: 40, top: H * 0.3, width: 380, padding: "18px 22px", borderRadius: 14, background: "rgba(255,255,255,0.88)", color: "#1c2433", fontSize: 19, lineHeight: 1.7, boxShadow: "0 8px 22px rgba(0,0,0,0.35)" }}>
        <div>
          <b>{localText("playTimeLabel")}</b> {fmtPlaytime(game.playtime, game.lastPlayed, true)}
        </div>
        <div>
          <b>{localText("lastPlayedLabel")}</b> {fmtLastPlayed(game.lastPlayed)}
        </div>
        <div>
          <b>{localText("statusLabel")}</b> {game.shortcut ? "Non-Steam game" : game.installed ? "Installed" : "Not installed"}
        </div>
        <Badges g={game} size={15} light style={{ marginTop: 8 }} />
      </div>
      {/* bottom tiles */}
      <div style={{ position: "absolute", left: 40, top: H * 0.66, display: "flex", gap: 22 }}>
        {(
          [
            ["page", "Game Page", "info"],
            ["menu", "Options", "dots"],
          ] as [LiveBtn, string, IconName][]
        ).map(([k, label, icon]) => (
          <div key={k} onClick={() => onTap?.(k)} style={{ width: 170, height: 118, borderRadius: 14, background: "rgba(20,30,50,0.78)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, fontSize: 18, transition: "transform 150ms", transform: focus === k ? "scale(1.05)" : "none", ...ring(focus === k) }}>
            <Icon name={icon} size={36} color="#fff" />
            {label}
          </div>
        ))}
      </div>
      {/* page-curl corner */}
      <div style={{ position: "absolute", right: 0, top: 0, width: 0, height: 0, borderStyle: "solid", borderWidth: "0 86px 86px 0", borderColor: "transparent rgba(235,240,248,0.95) transparent transparent", filter: "drop-shadow(-4px 4px 6px rgba(0,0,0,0.4))" }} />
      <div style={{ position: "absolute", right: 10, top: 92, color: "#fff", fontSize: 14, opacity: 0.85, textShadow: "0 1px 3px #000" }}>{localText("dragToPeel")}</div>
    </div>
  );
}

// Built-in "Sakura" look. Same values as the optional CSS Loader example theme
// (DHT Vita Sakura), but applied from the plugin's own settings. The variables
// are set inline on the Vita layer, so they beat anything a CSS Loader theme
// puts on :root, and every var(--dht-…, default) in this file picks them up.
const SAKURA_VARS = {
  "--dht-vita-bg": "radial-gradient(ellipse 80% 30% at 30% 70%, rgba(255, 230, 240, 0.7), transparent 70%), linear-gradient(170deg, #4a0f2e 0%, #a3315f 40%, #e77fa8 70%, #ffd0e2 100%)",
  "--dht-vita-bar": "rgba(60, 0, 25, 0.85)",
  "--dht-vita-halo-ring": "rgba(255, 220, 235, 0.95)",
} as CSSProperties;
const LOOK_VARS: Record<VitaLook, CSSProperties | undefined> = { "": undefined, sakura: SAKURA_VARS };
// Petals drift over the page; the label/folder-title rules need !important
// because those elements set their style inline. Only emitted for this look.
const SAKURA_CSS = `
@keyframes dhtPetalFall { from { transform: translate3d(0, -40px, 0) } to { transform: translate3d(var(--drift), calc(var(--fall) + 40px), 0) } }
@keyframes dhtPetalSway { 0%, 100% { transform: translateX(calc(var(--sway) * -1)) rotate(-18deg) rotateY(0deg) } 50% { transform: translateX(var(--sway)) rotate(28deg) rotateY(62deg) } }
.dht-sakura { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.dht-petal { position: absolute; top: 0; will-change: transform; animation: dhtPetalFall var(--dur) linear var(--delay) infinite; }
.dht-petal > i { display: block; width: var(--size); height: calc(var(--size) * 0.72); border-radius: 80% 0 80% 0 / 90% 0 90% 0;
  background: radial-gradient(ellipse at 30% 30%, #fff5f9 0%, #ffc6dc 45%, #f48fb6 100%); opacity: var(--alpha);
  box-shadow: 0 1px 2px rgba(120, 20, 60, 0.18); animation: dhtPetalSway var(--swayDur) ease-in-out var(--delay) infinite; }
.dht-root[data-motion=false] .dht-petal, .dht-root[data-motion=false] .dht-petal > i { animation-play-state: paused !important; }
@media (prefers-reduced-motion: reduce) { .dht-petal, .dht-petal > i { animation-play-state: paused !important; } }
.dht-look-sakura .dht-bubble-label { text-shadow: 0 1px 3px rgba(90, 0, 40, 0.9) !important; }
.dht-look-sakura .dht-folder-title { text-shadow: 0 1px 3px rgba(90, 0, 40, 0.9) !important; }
`;

/** Falling cherry petals: each petal has its own size, speed, drift and sway, seeded so the field is stable. */
function SakuraPetals({ H }: { H: number }) {
  const petals = useMemo(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 30 }, () => {
      const dur = 11 + rnd() * 10;
      const near = rnd() < 0.3;
      return {
        left: `${rnd() * 104 - 2}%`,
        style: {
          "--dur": `${dur}s`, "--delay": `${-rnd() * dur}s`, "--drift": `${(rnd() - 0.35) * 220}px`, "--fall": `${H}px`,
          "--sway": `${10 + rnd() * 22}px`, "--swayDur": `${2.4 + rnd() * 2.6}s`, "--size": `${near ? 22 + rnd() * 8 : 12 + rnd() * 7}px`,
          "--alpha": `${near ? 0.95 : 0.55 + rnd() * 0.3}`,
        } as CSSProperties,
      };
    });
  }, [H]);
  return (
    <div className="dht-sakura" aria-hidden="true">
      {petals.map((q, i) => (
        <div key={i} className="dht-petal" style={{ left: q.left, ...q.style }}><i /></div>
      ))}
    </div>
  );
}

// Milliseconds until each slot comes into view. Captions stop at the first
// crossing, while the discs spring past their resting point and rebound.
const LANDING_DELAY = [140, 10, 180, 120, 0, 60, 190, 80, 140, 200];
const VITA_CSS = `
@keyframes vitaLanding {
  0%   { translate:calc(var(--entry-x)*1.5) calc(var(--entry-y)*1.5); scale:1.42; visibility:hidden }
  .01% { visibility:visible }
  7.69% { translate:calc(var(--entry-x)*.48) calc(var(--entry-y)*.48); scale:1.14 }
  15.38% { translate:calc(var(--entry-x)*.17) calc(var(--entry-y)*.17); scale:1.03 }
  23.08% { translate:0 0; scale:.98 }
  30.77% { translate:calc(var(--entry-x)*-.06) calc(var(--entry-y)*-.06); scale:.95 }
  38.46% { translate:calc(var(--entry-x)*-.095) calc(var(--entry-y)*-.095); scale:.93 }
  46.15%,53.85% { translate:calc(var(--entry-x)*-.11) calc(var(--entry-y)*-.11); scale:.92 }
  61.54% { translate:calc(var(--entry-x)*-.09) calc(var(--entry-y)*-.09); scale:.93 }
  76.92% { translate:calc(var(--entry-x)*-.04) calc(var(--entry-y)*-.04); scale:.97 }
  92.31% { translate:calc(var(--entry-x)*-.005) calc(var(--entry-y)*-.005); scale:.99 }
  100% { translate:0 0; scale:1 }
}
@keyframes vitaCaptionLanding {
  0% { transform:translateX(-50%) translate(calc(var(--entry-x)*.9),calc(var(--caption-y)*.9)) scale(1.9); visibility:hidden }
  .01% { visibility:visible }
  33.33% { transform:translateX(-50%) translate(calc(var(--entry-x)*.27),calc(var(--caption-y)*.27)) scale(1.27) }
  66.67% { transform:translateX(-50%) translate(calc(var(--entry-x)*.05),calc(var(--caption-y)*.05)) scale(1.05) }
  100% { transform:translateX(-50%) translate(0,0) scale(1) }
}
.dht-vita-opening:has(.dht-vita-mesh[data-drawn]) { --vita-flight-turn:0 }
.vita-launch-face:has(.dht-vita-mesh[data-drawn]) .vita-launch-art { visibility:hidden }
@keyframes vitaFlight {
  0%,4% { transform:translate(var(--vita-open-x),var(--vita-open-y)) rotateY(0) }
  23% { transform:translate(calc(var(--vita-open-x)*.52),calc(var(--vita-open-y)*.52)) rotateY(calc(208deg * var(--vita-flight-turn,1))) scale(1.45) }
  48% { transform:translate(0,0) rotateY(calc(443deg * var(--vita-flight-turn,1))) scale(2.4);opacity:1 }
  74% { transform:rotateY(calc(380deg * var(--vita-flight-turn,1))) scale(2.2); opacity:.2 }
  100% { transform:rotateY(calc(360deg * var(--vita-flight-turn,1))) scale(2);opacity:0 }
}
@media(prefers-reduced-motion:no-preference){
  .dht-safe-area:has(> .dht-console-video, > .dht-console-startup, > .dht-intro, > [data-startup-splash], > [data-video-intro]) .vita-land :is(.dht-vita-orbit,.dht-bubble-label,.dht-bubble-spin,.dht-bubble-spec > i) { animation:none }
  .vita-land > .dht-vita-orbit { animation:dhtVitaOrbit var(--orb-loop), vitaLanding 433.33ms linear var(--entry-delay) backwards }
  .vita-land > .dht-bubble-label { animation:vitaCaptionLanding 100ms linear var(--entry-delay) backwards }
}

@keyframes dhtLiveIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes dhtBubbleOpen {
  0% {transform:translate3d(var(--vita-open-x),var(--vita-open-y),0) rotateY(calc(0deg * var(--vita-flight-turn,1))) scale(1);opacity:1}
  32% {transform:translate3d(0,0,100px) rotateY(calc(78deg * var(--vita-flight-turn,1))) scale(1.4);opacity:1}
  62% {transform:translate3d(0,0,150px) rotateY(calc(360deg * var(--vita-flight-turn,1))) scale(1.6);opacity:1}
  100% {transform:translate3d(0,0,220px) rotateY(calc(360deg * var(--vita-flight-turn,1))) scale(2.15);opacity:0}
}
@keyframes dhtFolderIn {from {opacity:0;transform:scale(.22)} 35% {opacity:1} to {opacity:1;transform:scale(1)}}
@keyframes dhtFolderOut {from {opacity:1;transform:scale(1)} to {opacity:0;transform:scale(.22)}}
@keyframes dhtHomeToLive {to {transform:translateX(-38%);opacity:0}}
@media(prefers-reduced-motion:reduce){.dht-vita-folder{animation:none!important}}
@keyframes dhtPeel {
  0%   { clip-path: polygon(0 0, 100% 0, 100% 0, 100% 100%, 0 100%); }
  50%  { clip-path: polygon(0 0, 0 0, 100% 100%, 100% 100%, 0 100%); }
  100% { clip-path: polygon(0 100%, 0 100%, 0 100%, 0 100%, 0 100%); }
}
@keyframes dhtGlow { 0%,100% { opacity: 0.48; transform: scale(0.98); } 50% { opacity: 0.68; transform: scale(1.02); } }
.dht-vita-surface[data-motion=false] .dht-bubble-icon,.dht-vita-surface[data-motion=false] .dht-bubble-focus{animation:none!important;transition:none!important}
@media(prefers-reduced-motion:reduce){.dht-vita-surface .dht-bubble-icon,.dht-vita-surface .dht-bubble-focus{animation:none!important;transition:none!important}}
@keyframes dhtWobble { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
@keyframes dhtHalo { 0%,100% { box-shadow: 0 0 0 3px var(--dht-vita-halo-ring, rgba(190,240,255,0.85)), 0 0 18px 6px var(--dht-vita-halo, rgba(80,200,255,0.55)); } 50% { box-shadow: 0 0 0 4px var(--dht-vita-halo-ring, rgba(220,248,255,1)), 0 0 30px 12px var(--dht-vita-halo, rgba(80,200,255,0.8)); } }
@keyframes dhtLaunch { from { transform: scale(1); opacity: 1; } to { transform: scale(2.6); opacity: 0; } }
`;

// ───────────── folder name dialog ─────────────
function askName(title: string, initial: string, done: (name: string) => void) {
  let value = initial;
  try {
    showModal(
      <ConfirmModal strTitle={title} strOKButtonText="OK" onOK={() => done(value.trim() || initial)}>
        <TextField label={localText("folderNameLabel")} defaultValue={initial} onChange={(e: any) => (value = e?.target?.value ?? value)} />
      </ConfirmModal>,
    );
  } catch {
    done(initial);
  }
}

// ───────────── main ─────────────
export function VitaHome() {
  const api = useHome();
  const s = api.settings;
  const v = s.vita;
  const { W, H } = useStage();
  const menu = useMenu();
  const rawSkin = useVitaSkin();
  const fx = themeFx(s, v.skin ? `vita:${v.skin}` : "");
  const ui = useAssets("vita-ui");
  const enhanced = !!(ui["page-gate"] && ui["page-start"] && ui["status-home"]);
  const hasTrophy = !!(ui["app-trophies-icon"] || (fx.icons && rawSkin?.icons.trophy));
  const notices = useNotices(enhanced);
  const [noticeIndex, setNoticeIndex] = useState<number|null>(null);
  const trayOpen = enhanced && noticeIndex != null && !api.busy;
  const toggleTray = () => { playSound(trayOpen ? "back" : "open"); setNoticeIndex(trayOpen ? null : 0); };
  useEffect(()=>{ if(!enhanced || api.busy) setNoticeIndex(null); },[enhanced,api.busy]);
  // the parts of the theme the user switched off are left out
  const skin = useMemo<VitaSkin | null>(
    () =>
      rawSkin && {
        ...rawSkin,
        icons: fx.icons ? rawSkin.icons : {},
        pages: fx.background ? rawSkin.pages : [],
        fontColors: fx.labels ? rawSkin.fontColors : undefined,
      },
    [rawSkin, fx.icons, fx.background, fx.labels],
  );
  const lock = useVitaLock();

  // Build the item list in the user's order.
  const items: VItem[] = useMemo(() => {
    const inFolders = new Set<number>();
    v.folders.forEach((f) => f.apps.forEach((a) => inFolders.add(a)));
    const out: VItem[] = [];
    if (v.systemBubbles) (hasTrophy ? [...SYSTEM,TROPHIES] : SYSTEM).forEach((sys) => out.push({ key: `sys:${sys.id}`, kind: "sys", label: sys.label, sys }));
    v.folders.forEach((f) =>
      out.push({ key: `folder:${f.id}`, kind: "folder", label: f.name, folder: f, games: f.apps.map((a) => api.lib.byId.get(a)).filter(Boolean) as Game[] }),
    );
    if (v.collectionFolders) api.lib.collections.forEach((c) => out.push({ key: `col:${c.id}`, kind: "col", label: c.name, games: c.games }));
    api.lib.games.filter((g) => !inFolders.has(g.appid)).forEach((g) => out.push({ key: `app:${g.appid}`, kind: "game", label: g.name, game: g }));
    const pos = new Map(v.order.map((k, i) => [k, i]));
    const ordered = out.filter((i) => pos.has(i.key)).sort((a, b) => pos.get(a.key)! - pos.get(b.key)!);
    const rest = out.filter((i) => !pos.has(i.key));
    return [...ordered, ...rest];
  }, [api.lib, v, hasTrophy]);

  const [sel, setSel] = useRemembered("vita-sel", 0);
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [fsel, setFsel] = useState(0);
  const [arrangingFolder, setArrangingFolder] = useState(false);
  const [folderDraft, setFolderDraft] = useState<Record<string,{x:number;y:number}> | null>(null);
  const folderDrag = useRef<{appid:number; dx:number;dy:number} | null>(null);
  const folderPosition = (i:number) => {
    const base=slotPos(i%PER_PAGE,W,H,true);
    const g=folderList[i];
    const saved=g?.kind==="game" ? (folderDraft??v.folderPositions?.[openFolder??""])?.[g.game.appid] : undefined;
    return saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)
      ? {x:clamp(saved.x*W,D/2,W-D/2),y:clamp(saved.y*H,BAR+D/2+50,H-D/2-45)} : base;
  };
  const saveFolderPosition = (positions:Record<string,{x:number;y:number}>) => {
    if(openFolder) updateVita(p=>({folderPositions:{...p.folderPositions,[openFolder]:positions}}));
  };
  const [live, setLive] = useState<{ game: Game; focus: LiveButton } | null>(null);
  const [closing, setClosing] = useState(false);
  const [openingBubble, setOpeningBubble] = useState<{game: Game; x: number; y: number} | null>(null);
  const [folderClosing, setFolderClosing] = useState(false);
  const [folderOrigin, setFolderOrigin] = useState({x:W/2,y:H/2});
  const folderMotion = s.animations && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (!openingBubble) return;
    const timer = setTimeout(() => setOpeningBubble(null), enhanced ? 1100 : 720);
    return () => clearTimeout(timer);
  }, [openingBubble,enhanced]);
  useEffect(() => {
    if (!folderClosing) return;
    const timer = setTimeout(() => { setOpenFolder(null); setFolderClosing(false); }, folderMotion ? 320 : 0);
    return () => clearTimeout(timer);
  }, [folderClosing, folderMotion]);
  const closeFolder = () => { setArrangingFolder(false);setFolderDraft(null);setFolderClosing(true); playSound("back"); };
  const [moving, setMoving] = useState<VItem[] | null>(null); // working order while rearranging
  const [launching, setLaunching] = useState(false);

  const list = moving ?? items;
  const folderItem = openFolder ? items.find((i) => i.key === openFolder) : undefined;
  const folderGames: Game[] = folderItem && (folderItem.kind === "folder" || folderItem.kind === "col") ? folderItem.games : [];
  const folderList: VItem[] = folderGames.map((g) => ({ key: `app:${g.appid}`, kind: "game", label: g.name, game: g }));

  const view = openFolder ? folderList : list;
  const cur = openFolder ? clamp(fsel, 0, Math.max(0, view.length - 1)) : clamp(sel, 0, Math.max(0, view.length - 1));
  { const it = view[cur]; useReportFocus(it && "game" in it ? it.game : undefined); }
  const setCurRaw = (i: number) => (openFolder ? setFsel(i) : setSel(i));
  // The idle orbit has no sensor dependency. Tilt and page impulses add to it.
  const [tiltEl, setTiltEl] = useState<HTMLDivElement | null>(null);
  const orbit = v.bubbleStyle === "orb" && s.animations && v.motion && v.sway !== "off";
  useVitaGlass(tiltEl, v.bubbleStyle==="orb", !lock.locked && (!live || !!openingBubble), !!openingBubble || orbit || (s.animations && v.motion && v.gyro));
  const bubbleMotion = useBubbleMotion(tiltEl, { enabled: s.animations && v.motion && (v.gyro || orbit), gyro: v.gyro });
  const setCur = (i: number) => setCurRaw(i);
  const pages = Math.max(1, Math.ceil(view.length / PER_PAGE));
  const page = Math.floor(cur / PER_PAGE);
  // Continue the same orbit across page turns, folder changes and LiveArea.
  const orbitPhase = useMemo(() => orbit && !live ? -performance.now() : 0, [orbit, page, openFolder, live]);
  const [arriving,setArriving]=useState(true);
  const finalLanding = arriving ? Math.max(...LANDING_DELAY.slice(0,view.length-page*PER_PAGE)) : -1;
  useEffect(()=>{
    if(lock.locked)setArriving(true);
  },[lock.locked]);
  const lastPage = useRef({page, openFolder});
  useEffect(() => {
    const prev = lastPage.current;
    lastPage.current = {page, openFolder};
    if (prev.page!==page || prev.openFolder!==openFolder) setArriving(false);
    if (orbit && prev.openFolder === openFolder && page !== prev.page)
      bubbleMotion.kick(0, Math.sign(page - prev.page) * 1.6);
  }, [page, openFolder, orbit, bubbleMotion]);
  const curItem = view[cur];

  useEffect(() => {
    if (sel >= items.length && items.length) setSel(items.length - 1);
  }, [items.length]);

  // Global positions for spatial navigation: each page is one screen lower.
  const points = useMemo(() => view.map((_, i) => {
    const p = openFolder ? folderPosition(i) : slotPos(i % PER_PAGE, W, H, false, v.bubbleStyle==="orb");
    return { x: p.x, y: p.y + Math.floor(i / PER_PAGE) * H };
  }), [view.length, W, H, openFolder, v.folderPositions, folderDraft, v.bubbleStyle]);

  const saveOrder = (arr: VItem[]) => updateVita({ order: arr.map((i) => i.key) });

  // ───── folder management ─────
  const newFolder = (withApp?: number) => {
    const id = Math.random().toString(36).slice(2, 9);
    const name = `Folder ${v.folders.length + 1}`;
    const color = FOLDER_COLORS[v.folders.length % FOLDER_COLORS.length];
    updateVita((p) => ({ folders: [...p.folders, { id, name, apps: withApp != null ? [withApp] : [], color }] }));
    askName("New Folder", name, (n) => updateVita((p) => ({ folders: p.folders.map((f) => (f.id === id ? { ...f, name: n } : f)) })));
  };
  const addToFolder = (fid: string, appid: number) =>
    updateVita((p) => ({ folders: p.folders.map((f) => (f.id === fid ? { ...f, apps: f.apps.includes(appid) ? f.apps : [...f.apps, appid] } : { ...f, apps: f.apps.filter((a) => a !== appid) })) }));
  const removeFromFolder = (appid: number) => updateVita((p) => ({ folders: p.folders.map((f) => ({ ...f, apps: f.apps.filter((a) => a !== appid) })) }));
  const deleteFolder = (fid: string) => updateVita((p) => ({ folders: p.folders.filter((f) => f.id !== fid) }));
  const renameFolder = (f: VitaFolder) => askName("Rename Folder", f.name, (n) => updateVita((p) => ({ folders: p.folders.map((x) => (x.id === f.id ? { ...x, name: n } : x)) })));
  const recolorFolder = (fid: string, color: string) => updateVita((p) => ({ folders: p.folders.map((x) => (x.id === fid ? { ...x, color } : x)) }));

  const commonMenu = (): MenuItem[] => [
    ...(enhanced ? [{label:"Notifications",action:toggleTray}] : []),
    { label: "Create Folder", action: () => newFolder() },
    { label: "Presets", sub: () => themeMenu(s.theme, api.switchTheme, THEMES) },
    { label: "Home Screen Settings", action: api.openSettings },
    { label: "Home", action: api.showSteamHome },
  ];

  const openOptions = () => {
    const it = curItem;
    const items: MenuItem[] = [];
    if(openFolder){
      items.push({label:"Rearrange",action:()=>setArrangingFolder(true)});
      items.push({label:"Reset folder positions",action:()=>{saveFolderPosition({});setFolderDraft(null);}});
    }
    if (it?.kind === "game") {
      const g = it.game;
      items.push({ label: "Open LiveArea", action: () => openLive(g) });
      items.push({ label: g.installed?"Start":"Install", action: () => startGame(g) });
      if (!g.shortcut) items.push({ label: "Watch Trailer", action: () => api.playTrailer(g) });
      items.push({
        label: "Add to Folder",
        sub: () => [...v.folders.map((f) => ({ label: f.name, checked: f.apps.includes(g.appid), action: () => addToFolder(f.id, g.appid) })), { label: "New Folder…", action: () => newFolder(g.appid) }],
      });
      if (v.folders.some((f) => f.apps.includes(g.appid))) items.push({ label: "Remove from Folder", action: () => removeFromFolder(g.appid) });
      items.push({ label: "Game Options", action: () => api.nativeMenu(g) });
    }
    if (it?.kind === "folder") {
      const f = it.folder;
      items.push({ label: "Open", action: () => enter(it) });
      items.push({ label: "Rename", action: () => renameFolder(f) });
      items.push({ label: "Colour", sub: () => FOLDER_COLORS.map((c, i) => ({ label: ["Blue", "Orange", "Green", "Pink", "Purple", "Mint", "Yellow", "Red"][i], checked: f.color === c, action: () => recolorFolder(f.id, c) })) });
      items.push({ label: "Delete Folder", action: () => deleteFolder(f.id) });
    }
    if (!openFolder && it) items.push({ label: "Rearrange", action: () => setMoving(list) });
    menu.open([...items, ...commonMenu()], it?.label);
  };

  const openLive = (g: Game) => {
    const index = view.findIndex(it => it.kind === "game" && it.game.appid === g.appid);
    const origin = openFolder ? folderPosition(Math.max(0,index)) : slotPos(Math.max(0, index) % PER_PAGE, W, H, false, v.bubbleStyle==="orb");
    if (s.animations && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setOpeningBubble({game: g, x: origin.x, y: origin.y});
    setLive({ game: g, focus: "start" });
    setClosing(false);
    playSound("open");
  };
  const closeLive = () => {
    if (closing) return;
    setClosing(true);
    playSound("back");
    setTimeout(() => {
      setLive(null);
      setClosing(false);
    }, 420);
  };
  const startGame = (g: Game) => {
    if (!g.installed) return api.launch(g);
    setLaunching(true);
    setTimeout(() => setLaunching(false), 700);
    api.launch(g);
  };
  const enter = (it: VItem) => {
    if (it.kind !== "folder" && it.kind !== "col") return;
    const index=list.findIndex(item=>item.key===it.key);
    setFolderOrigin(slotPos(Math.max(0,index)%PER_PAGE, W, H, false, v.bubbleStyle==="orb"));
    setOpenFolder(it.key);
    setFolderClosing(false);
    setFsel(0);
    playSound("open");
  };
  const pickNotice = (i:number) => {
    const n = notices.items[i];
    setNoticeIndex(null);
    if(!n && !notices.count)return;
    const g = n?.appid ? api.library.byId.get(n.appid) : undefined;
    if(g && n.kind==="achievement") openAchievements(g);
    else if(g) openLive(g);
    else openSteam(n?.kind==="download"?"downloads":n?.kind==="friend"||n?.kind==="message"?"friends":"notifications");
  };
  const liveAction = (button:LiveButton) => {
    if(!live || closing || openingBubble)return;
    const g=live.game;
    setLive({...live,focus:button});
    switch(button){
      case "start": startGame(g); break;
      case "page": api.details(g); break;
      case "menu": api.nativeMenu(g); break;
      case "photos": api.openMedia(g.appid); break;
      case "trophies": openAchievements(g); break;
      case "store": try { Navigation.NavigateToSteamWeb("https://store.steampowered.com/app/"+g.appid+"/"); } catch { api.details(g); } break;
    }
  };
  const activate = (it: VItem | undefined) => {
    if (!it) return;
    if (it.kind === "game") api.activate(it.game, () => openLive(it.game));
    else if (it.kind === "sys") {
      playSound("select");
      if(it.sys.id==="trophies"){
        const games=api.library.games.filter(g=>!g.shortcut && g.kind==="game");
        menu.open(games.length ? games.map(g=>{
          const stats=achievements(g);
          return {label:stats ? g.name+" - "+stats.unlocked+"/"+stats.total : g.name,action:()=>openAchievements(g)};
        }) : [{label:"No Steam games",action:()=>openSteam("library")}],"Trophies");
      }
      else if (it.sys.place === "media") api.openMedia();
      else if (it.sys.place) openSteam(it.sys.place);
      else api.openSettings();
    } else enter(it);
  };

  const onInput = (p: Press): boolean => {
    if (openingBubble || folderClosing) return true;
    if (lock.locked) return pressLock(), true;
    if (closing) return true;
    if (menu.handle(p)) return true;
    if(trayOpen){
      const i=clamp(noticeIndex,0,Math.max(0,notices.items.length-1));
      if(p.btn==="b"||p.btn==="y") toggleTray();
      if(p.btn==="a") pickNotice(i);
      if(p.btn==="up" || p.btn==="down")setNoticeIndex(clamp(i+(p.btn==="up"?-1:1),0,Math.max(0,notices.items.length-1)));
      return true;
    }
    if(enhanced && live && p.btn==="y"){toggleTray();return true;}
    if(arrangingFolder && openFolder){
      if(p.btn==="a"||p.btn==="b"){setArrangingFolder(false);return true;}
      if(p.btn==="l1"||p.btn==="r1"){setFsel(clamp(cur+(p.btn==="l1"?-1:1),0,folderList.length-1));return true;}
      if(["left","right","up","down"].includes(p.btn)){
        const it=folderList[cur];
        if(it?.kind==="game"){
          const pos=folderPosition(cur),x=clamp(pos.x+(p.btn==="left"?-12:p.btn==="right"?12:0),D/2,W-D/2),y=clamp(pos.y+(p.btn==="up"?-12:p.btn==="down"?12:0),BAR+D/2+50,H-D/2-45);
          saveFolderPosition({...v.folderPositions?.[openFolder],[it.game.appid]:{x:x/W,y:y/H}});
        }
      }
      return true;
    }
    // LiveArea
    if (live) {
      const f = live.focus;
      if (p.btn === "b") return closeLive(), true;
      if (p.btn === "a") return liveAction(f),true;
      if (enhanced && ["up","down","left","right"].includes(p.btn)) {
        const rows=liveRows(live.game.shortcut);
        const row=Math.max(0,rows.findIndex(r=>r.includes(f)));
        const col=rows[row].indexOf(f);
        const next=clamp(row+(p.btn==="up"?-1:p.btn==="down"?1:0),0,2);
        const target=rows[next][next===row ? clamp(col+(p.btn==="left"?-1:p.btn==="right"?1:0),0,rows[row].length-1) : Math.floor((rows[next].length-1)/2)];
        if(target!==f){setLive({...live,focus:target});playSound("move");}
        return true;
      }
      if (p.btn === "menu") return api.nativeMenu(live.game), true;
      // Layout: [page][menu] on the left/bottom, [start] gate on the right.
      const NAV: Record<LiveBtn, Partial<Record<string, LiveBtn>>> = {
        start: { left: "page", down: "page" },
        page: { right: "menu", up: "start" },
        menu: { left: "page", right: "start", up: "start" },
      };
      const fixed = NAV[f as LiveBtn]?.[p.btn] ?? f;
      if (fixed !== f) {
        setLive({ ...live, focus: fixed });
        playSound("move");
      }
      return true;
    }
    // Rearranging
    if (moving) {
      if (p.btn === "a" || p.btn === "b") {
        saveOrder(moving);
        setMoving(null);
        playSound("select");
        return true;
      }
      if (p.btn === "up" || p.btn === "down" || p.btn === "left" || p.btn === "right") {
        let to = spatial(points, cur, p.btn);
        if (to < 0 && p.btn === "down" && cur < moving.length - 1) to = Math.min(moving.length - 1, (page + 1) * PER_PAGE);
        if (to < 0) return true;
        const arr = [...moving];
        const [it] = arr.splice(cur, 1);
        arr.splice(to, 0, it);
        setMoving(arr);
        setSel(to);
        playSound("move");
      }
      return true;
    }
    switch (p.btn) {
      case "up":
      case "down":
      case "left":
      case "right": {
        const to = spatial(points, cur, p.btn);
        if (to >= 0) {
          setCur(to);
          playSound(Math.floor(to / PER_PAGE) !== page ? "tab" : "move");
        }
        return true;
      }
      case "l1":
      case "r1": {
        const np = clamp(page + (p.btn === "l1" ? -1 : 1), 0, pages - 1);
        if (np !== page) {
          setCur(Math.min(view.length - 1, np * PER_PAGE));
          playSound("tab");
        }
        return true;
      }
      case "l2":
      case "r2":
        return false; // presets (handled globally)
      case "a":
        activate(curItem);
        return true;
      case "b":
        if (openFolder) {
          closeFolder();
          return true;
        }
        return false;
      case "y":
        openOptions();
        return true;
      case "menu":
        if (curItem?.kind === "game") api.nativeMenu(curItem.game);
        return true;
      case "x":
        if (curItem?.kind === "game") startGame(curItem.game);
        return true;
    }
    return false;
  };

  // ───── touch: tap a bubble to open it, swipe up/down for pages, hold to rearrange,
  // drag the LiveArea's top-right corner to peel it away ─────
  const [drag, setDrag] = useState(0);
  const [peel, setPeel] = useState(0);
  const touch = useRef<{ x: number; y: number; moved: boolean; corner: boolean; lp: any; long: boolean } | null>(null);
  const toLocal = (e: { clientX: number; clientY: number }) => {
    const r = tiltEl?.getBoundingClientRect();
    if (!r || !r.width) return { x: 0, y: 0 };
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  const hitBubble = (x: number, y: number) => {
    const base = page * PER_PAGE;
    for (let k = 0; k < PER_PAGE && base + k < view.length; k++) {
      const p = openFolder ? folderPosition(base+k) : slotPos(k, W, H, false, v.bubbleStyle==="orb");
      if (Math.hypot(x - p.x, y - p.y) < D * 0.56) return base + k;
    }
    return -1;
  };
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const goPage = (np: number) => {
    np = clamp(np, 0, pages - 1);
    if (np !== page) {
      setCur(Math.min(view.length - 1, np * PER_PAGE));
      playSound("tab");
    }
  };
  /** Tap on the page dots column: a dot → its page, above/below → previous/next. */
  const dotTap = (p: { x: number; y: number }) => {
    if (pages <= 1 || p.x > 64 || live || moving) return false;
    const top = dotsTop(H);
    const i = Math.floor((p.y - top) / DOT_STEP);
    if (p.y < top - 4) goPage(page - 1);
    else if (i >= pages) goPage(page + 1);
    else goPage(i);
    return true;
  };
  const onPointerDown = (e: any) => {
    if (arrangingFolder || trayOpen || e.target?.closest?.("[data-vita-control]")) return;
    if (openingBubble || folderClosing || closing) return;
    if (!v.touch || menu.isOpen) return;
    const p = toLocal(e);
    lastPos.current = p;
    const t = { ...p, moved: false, corner: !!live && p.x > W - 180 && p.y < 180 && (!enhanced || (p.x < W-72 && p.y > 52)), lp: null as any, long: false };
    touch.current = t;
    if (!live && !moving) {
      const hit = hitBubble(p.x, p.y);
      if (hit >= 0)
        t.lp = setTimeout(() => {
          t.long = true;
          setCurRaw(hit);
          if (openFolder) setArrangingFolder(true);
          else setMoving(list);
          playSound("select");
        }, 600);
    }
  };
  const onPointerMove = (e: any) => {
    const t = touch.current;
    if (!t) return;
    const p = toLocal(e);
    lastPos.current = p;
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    if (Math.hypot(dx, dy) > 14) {
      t.moved = true;
      clearTimeout(t.lp);
    }
    if (live) {
      if (t.corner) setPeel(clamp((-dx + dy) / 700, 0, 0.5));
      return;
    }
    if (!moving && Math.abs(dy) > Math.abs(dx)) setDrag(dy);
  };
  const onPointerUp = (e: any) => {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    clearTimeout(t.lp);
    const p = e ? toLocal(e) : lastPos.current ?? t;
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    setDrag(0);
    if (live) {
      if (t.corner && (!t.moved || -dx + dy > 160)) closeLive();
      setPeel(0);
      return;
    }
    if (menu.isOpen || t.long) return;
    if (t.moved) {
      if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) goPage(page + (dy < 0 ? 1 : -1));
      return;
    }
    if (dotTap(p)) return;
    const hit = hitBubble(p.x, p.y);
    if (moving) {
      if (hit >= 0 && hit !== cur) {
        const arr = [...moving];
        const [it] = arr.splice(cur, 1);
        arr.splice(hit, 0, it);
        setMoving(arr);
        setSel(hit);
        playSound("move");
      } else {
        saveOrder(moving);
        setMoving(null);
        playSound("select");
      }
      return;
    }
    if (hit >= 0) {
      setCurRaw(hit);
      activate(view[hit]);
    } else if (openFolder) {
      closeFolder();
    }
  };

  // Labels as on the console: one small line just under the bubble, cut with an ellipsis. The line must fit the gap above the next
  // row (rows 152-155 Vita px apart, bubbles 138: a ~15 px band) and stay within one bubble step, so it never runs onto other bubbles.
  const labelGap = 152 * Math.min(1.42, (H - BAR) / 512) - D;
  const labelFont = v.bubbleStyle==="orb" && !openFolder ? Math.min(27,Math.floor(labelGap+5)) : Math.max(14, Math.min(22, Math.floor((labelGap - 2) / 1.15)));
  const labelW = Math.round((208 * W) / 960 - 14);
  const renderPages = (arr: VItem[], selIdx: number, wobble: boolean) => {
    const pg = Math.floor(selIdx / PER_PAGE);
    const out: ReactElement[] = [];
    for (let i = Math.max(0, (pg - 1) * PER_PAGE); i < Math.min(arr.length, (pg + 2) * PER_PAGE); i++) {
      const it = arr[i];
      const pos = openFolder ? folderPosition(i) : slotPos(i % PER_PAGE, W, H, false, v.bubbleStyle==="orb");
      const y = pos.y + (Math.floor(i / PER_PAGE) - pg) * H;
      const selected = i === selIdx;
      const editing = wobble || (!!openFolder && arrangingFolder);
      const orbiting = orbit && !editing && !live && arr === view && Math.floor(i / PER_PAGE) === pg;
      out.push(
        <div
          key={it.key}
          className={`dht-bubble dht-bubble--${it.kind}${orbiting && arriving && !lock.locked ? " vita-land" : ""}`}
          data-selected={selected}
          onAnimationEnd={arriving ? e=>{
            if(e.animationName==="vitaLanding" && LANDING_DELAY[i%PER_PAGE]===finalLanding)setArriving(false);
          }:undefined}
          data-name={it.label}
          onPointerDown={e=>{
            if(!arrangingFolder||!openFolder||it.kind!=="game")return;
            e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
            const p=toLocal(e);folderDrag.current={appid:it.game.appid,dx:p.x-pos.x,dy:p.y-y};setFsel(i);
          }}
          onPointerMove={e=>{
            if(!arrangingFolder||!folderDrag.current)return;
            e.stopPropagation();const p=toLocal(e),d=folderDrag.current;
            const x=clamp(p.x-d.dx,D/2,W-D/2),py=clamp(p.y-d.dy,BAR+D/2+50,H-D/2-45);
            setFolderDraft(prev=>({...prev??v.folderPositions?.[openFolder??""],[d.appid]:{x:x/W,y:py/H}}));
          }}
          onPointerUp={e=>{
            if(!arrangingFolder||!folderDrag.current)return;
            e.stopPropagation();if(folderDraft)saveFolderPosition(folderDraft);setFolderDraft(null);folderDrag.current=null;
          }}
          onPointerCancel={()=>{setFolderDraft(null);folderDrag.current=null;}}
          style={{ ["--entry-x" as string]: (pos.x-W/2)+"px", ["--entry-y" as string]: (pos.y-H/2)+"px",
            ["--caption-y" as string]: (pos.y + D / 2 + labelFont / 2 - H / 2) + "px",
            ["--entry-delay" as string]: LANDING_DELAY[i%PER_PAGE]+"ms",
            position: "absolute", left: pos.x - D / 2, top: y - D / 2, width: D, height: D, touchAction:arrangingFolder?"none":undefined,cursor:arrangingFolder?"grab":undefined, transition: arrangingFolder?"none":"top 320ms cubic-bezier(.2,.8,.2,1), left 200ms", zIndex: selected ? 5 : 1 }}
        >
          <div className={orbiting ? "dht-vita-orbit" : undefined} data-sway={v.sway} style={{
            animation: editing ? `dhtWobble ${0.35 + (i % 3) * 0.05}s ease-in-out infinite` : undefined,
            "--orb-x": (pos.x - W / 2) * 960 / W,
            "--orb-y": (pos.y - (H + BAR) / 2) * 960 / W,
            "--orb-unit": W / 960 + "px",
            "--orb-phase": orbitPhase + "ms",
          } as CSSProperties}>
            {/* Vita-style focus: a soft light behind the selected bubble (no hard ring) */}
            {selected && v.focus === "vita" && !launching && (
              <div className="dht-bubble-focus" style={{ position: "absolute", left: -D * 0.15, top: -D * 0.15, width: D * 1.3, height: D * 1.3, borderRadius: "50%", background: "radial-gradient(circle, var(--dht-vita-halo, rgba(150,225,255,0.58)) 0%, rgba(120,210,255,0.22) 48%, rgba(120,210,255,0) 70%)", animation: "dhtGlow 3.2s ease-in-out infinite", pointerEvents: "none" }} />
            )}
            <div
              className="dht-bubble-icon"
              style={{
                // Each shell reflects the same central light from its own viewing angle.
                ["--vita-light-x" as string]: v.bubbleStyle === "orb" ? `${50 + (0.5 - pos.x / W) * 56}%` : undefined,
                transform: v.bubbleStyle === "orb"
                  ? `scale(${(136 * W / 960 / D) * (selected ? 1.025 : 1)})`
                  : selected ? (v.focus === "none" ? "scale(1.05)" : "scale(1.065)") : "scale(1)",
                transition: "transform 200ms cubic-bezier(.2,.8,.2,1)",
                borderRadius: "50%",
                animation: selected && launching ? "dhtLaunch 600ms ease-in forwards" : selected && v.focus === "ring" ? "dhtHalo 1.8s ease-in-out infinite" : "none",
              }}
            >
              <Bubble item={it} ui={ui} art={v.art} skin={skin} bs={v.bubbleStyle} stock={v.stockIcons} smooth={fx.smooth} shadow={fx.shadow} mp={{ motion: v.motion && s.animations, sway: s.animations ? v.sway : "off", phase: (i * 2.3) % 9, edge: v.artEdge }} />
              {v.bubbleStyle==="orb" && arr===view && Math.floor(i/PER_PAGE)===pg &&
                <canvas aria-hidden className="dht-vita-mesh" />}

            </div>
          </div>
          <div
            className="dht-bubble-label"
            style={{
              position: "absolute",
              top: D + (v.bubbleStyle==="orb" && !openFolder ? -2 : 1),
              left: D / 2,
              transform: "translateX(-50%)",
              width: "max-content",
              maxWidth: labelW,
              textAlign: "center",
              color: `var(--dht-vita-label, ${skin?.fontColors?.[Math.min(page, Math.max(0, (skin?.fontColors?.length ?? 1) - 1))] ?? "#fff"})`,
              fontSize: labelFont,
              fontWeight: 500,
              lineHeight: 1.15,
              textShadow: "0 1px 2px rgba(0,0,0,0.85), 0 0 6px rgba(0,30,70,0.6)",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
              overflow: "hidden",
            }}
          >
            {it.kind === "col" ? "★ " : ""}
            {it.kind !== "game" || showTitle(s, "vita", selected) ? it.label : ""}
          </div>
        </div>,
      );
    }
    return out;
  };

  // Steam's UI can cancel a pointer stream to scroll the page under us, so raw
  // touch events drive the same gesture (and block that scrolling), and a
  // cancelled stroke still counts from the last finger position.
  const gesture = useRef<{ down: (e: any) => void; move: (e: any) => void; up: (e: any) => void; wheel?: (d: number) => void }>({ down: onPointerDown, move: onPointerMove, up: onPointerUp });
  gesture.current = { down: onPointerDown, move: onPointerMove, up: onPointerUp };
  const usingTouch = useRef(false);
  useEffect(() => {
    const el = tiltEl;
    if (!el) return;
    const pt = (ev: any) => ev.changedTouches?.[0] ?? ev.touches?.[0];
    const onControl = (ev:Event) => (ev.target as Element)?.closest?.("[data-vita-control]");
    const ts = (ev: any) => {
      if(onControl(ev))return;
      usingTouch.current = true;
      const t = pt(ev);
      if (t) gesture.current.down(t);
    };
    const tm = (ev: any) => {
      if(onControl(ev))return;
      if (ev.cancelable) ev.preventDefault();
      const t = pt(ev);
      if (t) gesture.current.move(t);
    };
    const te = (ev: any) => {
      if(onControl(ev))return;
      const t = pt(ev);
      gesture.current.up(t ?? null);
      setTimeout(() => (usingTouch.current = false), 400);
    };
    let wheelAt = 0;
    const wh = (ev: any) => {
      if(onControl(ev))return;
      const now = Date.now();
      if (Math.abs(ev.deltaY) < 8 || now - wheelAt < 350) return;
      wheelAt = now;
      gesture.current.wheel?.(ev.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    el.addEventListener("touchcancel", te);
    el.addEventListener("wheel", wh, { passive: true });
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("touchcancel", te);
      el.removeEventListener("wheel", wh);
    };
  }, [tiltEl]);
  gesture.current.wheel = (d: number) => {
    if (!trayOpen && !live && !moving && !menu.isOpen && !arrangingFolder) goPage(page + d);
  };
  const swipeTarget = drag && Math.abs(drag) > 60 ? clamp(page + (drag < 0 ? 1 : -1), 0, pages - 1) : null;

  const hints = trayOpen ? {a:"View",b:"Close"} : live ? { a: "Select", b: "Close", y:enhanced?"Notifications":undefined } : moving ? { a: "Done" } : { a: "Open", x: curItem?.kind==="game"&&!curItem.game.installed?"Install":"Start", y: "Options", menu: "Options" };

  return (
    <ThemeRoot onInput={onInput} hints={hints}>
      <Stage>
       <div
        ref={setTiltEl}
        className={`dht-vita-surface${v.look ? ` dht-look-${v.look}` : ""}`}
        data-motion={s.animations}
        style={{ position: "absolute", inset: 0, touchAction: "none", userSelect: "none", WebkitUserSelect: "none", ...LOOK_VARS[v.look] }}
        onPointerDown={(e) => e.pointerType === "touch" ? undefined : onPointerDown(e)}
        onPointerMove={(e) => e.pointerType === "touch" ? undefined : onPointerMove(e)}
        onPointerUp={(e) => e.pointerType === "touch" ? undefined : onPointerUp(e)}
        onPointerCancel={() => {
          // finish the stroke from where the finger last was (a cancelled swipe still turns the page)
          if (usingTouch.current) return; // the touch listeners finish touch strokes
          if (touch.current?.moved) onPointerUp(null);
          else {
            clearTimeout(touch.current?.lp);
            touch.current = null;
            setDrag(0);
            setPeel(0);
          }
        }}
       >
        <style>{VITA_CSS}{enhanced && VITA_PANELS}{v.look === "sakura" ? SAKURA_CSS : ""}</style>
        <BubbleDefs d={D} style={v.bubbleStyle} />
        <VitaBackground page={openFolder ? 0 : page} skin={skin} animate={s.animations} />
        {v.look === "sakura" && <SakuraPetals H={H} />}
        <div className="dht-vita-home-bubbles" style={{ position: "absolute", inset: 0, pointerEvents:openFolder?"none":undefined, transformOrigin:`${folderOrigin.x}px ${folderOrigin.y}px`, opacity: openFolder && !folderClosing ? 0 : 1, animation:openingBubble ? "dhtHomeToLive 280ms ease-in both" : undefined, visibility:live&&!openingBubble?"hidden":undefined, transition: folderMotion ? "opacity 280ms ease, transform 360ms cubic-bezier(.2,.7,.2,1)" : "none", transform:openFolder && !folderClosing ? "scale(1.5)" : !openFolder && drag ? `translateY(${drag * 0.55}px)` : "scale(1)" }}>
          {renderPages(list, openFolder ? clamp(sel, 0, list.length - 1) : cur, !!moving)}
        </div>
        {!openFolder && !live && <PageDots ui={ui} page={page} pages={pages} target={swipeTarget} />}
        {openFolder && folderItem && (
          <div className="dht-vita-folder" data-closing={folderClosing} style={{ visibility:live&&!openingBubble?"hidden":undefined, position: "absolute", inset: 0, transformOrigin:`${folderOrigin.x}px ${folderOrigin.y}px`, animation: folderMotion ? `${folderClosing ? 'dhtFolderOut' : 'dhtFolderIn'} ${folderClosing ? 320 : 360}ms cubic-bezier(.2,.7,.2,1) both` : "none" }}>
            <div className="dht-vita-folder-shell" style={{position:"absolute",width:W*.88,height:W*.88,left:W*.06,top:(H-W*.88)/2+30,borderRadius:"50%",border:"2px solid rgba(190,239,255,.22)",background:"radial-gradient(circle at 48% 40%,rgba(116,214,248,.06) 42%,rgba(146,232,255,.16) 76%,rgba(209,250,255,.3) 100%)",boxShadow:"inset 0 0 44px rgba(160,232,255,.16)",pointerEvents:"none"}} />
            <div className="dht-folder-title" style={{position:"absolute",top:BAR+20,left:80,right:80,textAlign:"center",fontSize:30,color:"white",textShadow:"0 1px 3px #234"}}>{folderItem.label}</div>
            {arrangingFolder&&<div style={{position:"absolute",left:120,right:120,bottom:12,textAlign:"center",color:"white",zIndex:12,pointerEvents:"none"}}>Drag bubbles freely · D-pad moves · L/R selects · A/B finishes</div>}
            <div style={{ position: "absolute", inset: 0, transition: "transform 260ms ease-out", transform: drag ? `translateY(${drag * 0.55}px)` : undefined }}>{renderPages(folderList, cur, false)}</div>
            <button className="dht-vita-folder-back" aria-label="Close folder" onPointerDown={e=>{e.preventDefault();e.stopPropagation();}} onPointerUp={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();closeFolder();}} style={{position:"absolute",left:-46,bottom:-44,width:138,height:138,borderRadius:"50%",border:"2px solid rgba(184,231,255,.55)",background:"linear-gradient(150deg,rgba(133,192,223,.9),rgba(18,66,103,.95))",boxShadow:"inset 0 2px 5px #d6f5ff66",color:"white",padding:"0 0 26px 28px",cursor:"pointer",zIndex:10}}><svg width="45" height="40" viewBox="0 0 45 40"><path d="M18 7 5 19l13 11v-8h10c10 0 12 8 4 13 17-5 14-22-3-22H18Z" fill="currentColor" stroke="#d5eafa" strokeWidth="1"/></svg></button>
            <PageDots ui={ui} page={page} pages={pages} target={swipeTarget} />
            {folderList.length === 0 && <div style={{ position: "absolute", left: 0, right: 0, top: H / 2, textAlign: "center", color: "#fff", opacity: 0.8, fontSize: 20 }}>{localText("folderEmptyHint")}</div>}
          </div>
        )}
        {moving && <div style={{ position: "absolute", left: 0, right: 0, bottom: 60, textAlign: "center", color: "#fff", fontSize: 18, textShadow: "0 1px 4px #000" }}>{localText("moveBubbleHint")}</div>}
        {live && enhanced && <VitaGamePage key={live.game.appid} ui={ui} game={live.game} focus={live.focus} closing={closing} peel={peel} onTap={liveAction} onBack={closeLive}/>}
        {live && !enhanced && (
          <div style={{position:"absolute",inset:0,zIndex:30,opacity:openingBubble ? 0 : 1,transition:"opacity 180ms ease-out"}}>
          <LiveArea
            game={live.game}
            focus={live.focus as LiveBtn}
            closing={closing}
            art={v.art}
            peel={peel}
            onTap={(b) => {
              setLive({ ...live, focus: b });
              if (b === "start") startGame(live.game);
              else if (b === "page") api.details(live.game);
              else api.nativeMenu(live.game);
            }}
          />
          </div>
        )}
        {openingBubble && <div className="dht-vita-opening" style={{position:"absolute",inset:0,zIndex:35,perspective:1100,pointerEvents:"none",background:enhanced?"none":"radial-gradient(ellipse at center,rgba(219,244,255,.78),rgba(172,216,241,.45))"}}><div style={{position:"absolute",left:W/2-D/2,top:H/2-D/2,width:D,height:D,"--vita-open-x":`${openingBubble.x-W/2}px`,"--vita-open-y":`${openingBubble.y-H/2}px`,animation:enhanced?"vitaFlight 1100ms linear both":"dhtBubbleOpen 720ms cubic-bezier(.22,.65,.3,1) both"} as CSSProperties}>
          <div className="dht-bubble-icon vita-launch-face" style={{position:"relative",width:D,height:D}}>
            <div className="vita-launch-art" style={{width:"100%",height:"100%",borderRadius:"50%",overflow:"hidden",boxShadow:"inset -12px 0 20px #16365088,0 0 22px #e9fbff99"}}>
              <VitaGameArt game={openingBubble.game} art={v.art} position={v.art==="portrait"?"50% 36%":"center"} style={{width:"100%",height:"100%"}} />
            </div>
            {v.bubbleStyle==="orb" && <canvas aria-hidden className="dht-vita-mesh"/>}
          </div></div></div>}
        {enhanced ? <VitaInfoBar ui={ui} color={skin?.barColor} game={live?.game} notices={notices}
          selected={trayOpen?clamp(noticeIndex,0,Math.max(0,notices.items.length-1)):null}
          onToggle={toggleTray} onClose={()=>setNoticeIndex(null)} onPick={pickNotice}/> :
          <VitaStatus h24={s.clock24} color={skin?.barColor} />}
        <MenuView menu={menu} variant="vita" />
        {lock.locked && <VitaLockScreen skin={skin} h24={s.clock24} W={W} H={H} animate={s.animations} onUnlock={lock.unlock} />}
       </div>
      </Stage>
    </ThemeRoot>
  );
}
