// The page tapes, playing. Put STORE, LIBRARY, FRIENDS, DOWNLOADS, SCREENSHOTS, SETTINGS or POWER in the VCR and the
// screen fills with that page, as if it were recorded on the tape: the VCR's own PLAY readout and counter in the
// corners, scanlines, a tracking band that drifts down now and then, static as it starts. The colours are the TV's own
// (deep violet, electric blue, yellow, lavender, phosphor green); the pages are real: your library, the store's lists,
// who's online, the download queue, your screenshots, this room's settings, and the power options.
// Controls: the D-pad moves, A picks, B ejects the tape (or steps back out of a view inside a page); each page shows
// its own extra buttons along the bottom. A mouse or a finger works too.
import { forwardRef, ReactNode, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import {
  useSettings, Details, Download, searchStore, fetchDetails, fetchShop, fetchTrailer, fetchWishlistShelf, openWishlist, Friend, Game, Offer, Trailer, TrailerPick, trailerPool, openDownloads, openFriends, openScreenshots, openStorePage,
  changeDownload, power, PowerAct, readScreenshots, Shot, ShopSection, steamNav, uiSound, useBattery, useClock, useDownloads,
} from "./pageServices";
import { useHome } from "../../../common";
import { TrailerVideo } from "../../../media";
import { Internet } from "./Internet";
import { Settings, updateSettings, CASSETTE_TOGGLES, MIX_ROWS } from "../settings";

export type PageId = "store" | "library" | "friends" | "downloads" | "screenshots" | "settings" | "power" | "trailers" | "internet";
export interface PageHandle {
  /** a button; false means the page has nothing left to step back from (B: eject) */
  fire(b: string): boolean;
}
interface Props {
  page: PageId;
  games: Game[];
  friends: Friend[];
  user: { name: string; avatar?: string };
  /** on the TV's glass (not full screen): the CRT's curve and glow at the edges */
  onTv?: boolean;
  /** type something on the room's keyboard (it flies up); resolves the text, or null if cancelled */
  ask?: (title: string, initial: string, live?: (text: string) => void) => Promise<string | null>;
}

// ───────────── the look ─────────────
const C = { ink: "#0b0630", deep: "#1c0a57", panel: "#251a5c", violet: "#3a1a8a", blue: "#2b6cff", sky: "#8fb0ff", lav: "#c9cdf5", pale: "#dfe6ff", yellow: "#f6c544", green: "#7dff8c", red: "#ff6a6a" };
const OSD = '"VCR OSD Mono", "Courier New", monospace';
const BIG = '"Arial Black", "Arial Bold", Arial, sans-serif';
const NOISE = (() => {
  // a tile of static for the noise layer
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c.toDataURL();
  } catch {
    return "";
  }
})();

const CSS = `
.rw-tp{position:absolute;inset:0;z-index:50;overflow:hidden;background:radial-gradient(ellipse at 50% 30%, ${C.violet} 0%, ${C.deep} 45%, ${C.ink} 100%);
  color:${C.pale};font:700 15px/1.25 ${OSD};user-select:none}
.rw-tp *{box-sizing:border-box}
.rw-lb-hero{position:relative;height:170px;flex:none;border:2px solid ${C.blue};overflow:hidden;background:${C.deep}}
.rw-lb-hero .bg{position:absolute;inset:0}
.rw-lb-hero .bg img{width:100%;height:100%;object-fit:cover;object-position:50% 30%;display:block}
.rw-lb-hero .bg .noart{display:none}
.rw-lb-hero .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,6,48,.92) 0%,rgba(11,6,48,.55) 45%,rgba(11,6,48,0) 75%),linear-gradient(0deg,rgba(11,6,48,.7),transparent 50%)}
.rw-lb-hero .txt{position:absolute;left:20px;right:20px;bottom:14px;top:14px;display:flex;flex-direction:column;justify-content:flex-end;gap:10px}
.rw-lb-hero .logo{max-width:42%;max-height:86px;object-fit:contain;object-position:left bottom;filter:drop-shadow(2px 3px 0 rgba(0,0,0,.7))}
.rw-lb-hero .nm{font:900 32px ${BIG};color:${C.yellow};text-shadow:3px 3px 0 ${C.violet}}
.rw-lb-hero .chips{display:flex;gap:16px;flex-wrap:wrap;font-size:14px;color:${C.pale}}
.rw-lb-hero .chips b{color:${C.sky};font-weight:700;margin-right:4px}
.rw-st-hero{position:relative;display:flex;gap:18px;align-items:stretch;height:210px;padding:14px;border:2px solid ${C.blue};background:${C.panel};overflow:hidden;flex:none}
.rw-st-hero .bg{position:absolute;inset:-20px;opacity:.28;filter:blur(14px) saturate(1.2)}
.rw-st-hero .bg img{width:100%;height:100%;object-fit:cover}
.rw-st-hero .art{position:relative;flex:none;width:318px;border:3px solid ${C.pale};box-shadow:0 6px 18px rgba(0,0,0,.6);background:${C.deep}}
.rw-st-hero .art img{width:100%;height:100%;object-fit:cover;display:block}
.rw-st-hero .art .noart{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 18px ${BIG};color:${C.lav}}
.rw-st-hero .sale{position:absolute;left:-30px;top:14px;transform:rotate(-35deg);background:${C.red};color:#fff;font:900 16px ${BIG};padding:4px 40px;box-shadow:0 2px 6px rgba(0,0,0,.5)}
.rw-st-hero .info{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.rw-st-hero .nm{font:900 28px/1.05 ${BIG};color:${C.yellow};text-shadow:3px 3px 0 ${C.violet};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-st-hero .meta{display:flex;gap:14px;color:${C.sky};font-size:13px;letter-spacing:.1em}
.rw-st-hero .meta .wl{color:#ff8fb0}
.rw-st-hero .bl{color:${C.pale};font-size:14px;line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical}
.rw-st-hero .gn{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}
.rw-st-hero .gn span{border:1px solid ${C.lav};color:${C.lav};padding:2px 8px;font-size:11px;letter-spacing:.1em}
.rw-st-hero .pr{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;width:150px}
.rw-st-hero .pr .p{background:${C.yellow};color:${C.ink};font:900 26px ${BIG};padding:10px 16px;border-radius:50%/42%;transform:rotate(-7deg);box-shadow:3px 3px 0 rgba(0,0,0,.5)}
.rw-st-hero .pr .d{background:${C.red};color:#fff;font:900 20px ${BIG};padding:4px 12px;transform:rotate(5deg)}
.rw-st-hero .pr .w{color:${C.lav};text-decoration:line-through;font-size:15px}
.rw-st-aisle{margin-bottom:12px}
.rw-st-aisle .sign{display:inline-flex;align-items:center;gap:12px;padding:5px 14px 5px 6px;background:${C.violet};border:2px solid ${C.lav};color:${C.pale};font:900 15px ${BIG};letter-spacing:.06em;margin-bottom:8px;box-shadow:0 3px 0 rgba(0,0,0,.4)}
.rw-st-aisle.on .sign{background:${C.yellow};color:${C.ink};border-color:#fff}
.rw-st-aisle .sign .no{background:${C.ink};color:${C.yellow};font:700 11px ${OSD};padding:3px 7px;letter-spacing:.12em}
.rw-st-aisle .sign .ct{font:700 12px ${OSD};opacity:.7}
.rw-st-aisle .shelf{position:relative;overflow:hidden;padding:6px 6px 14px;background:linear-gradient(transparent 82%,rgba(140,90,40,.45) 82%,rgba(90,56,26,.6) 100%)}
.rw-st-aisle .strip{display:flex;gap:12px;transition:transform .18s}
.rw-st-box{position:relative;flex:none;aspect-ratio:2/3;background:${C.deep};border:3px solid ${C.violet};cursor:pointer;box-shadow:2px 4px 0 rgba(0,0,0,.45);transition:transform .12s}
.rw-st-box img{width:100%;height:100%;object-fit:cover;display:block}
.rw-st-box .noart{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:6px;text-align:center;font:900 12px ${BIG};color:${C.lav};background:repeating-linear-gradient(135deg,${C.panel} 0 10px,${C.violet} 10px 20px)}
.rw-st-box.on{border-color:${C.yellow};transform:translateY(-6px) scale(1.06);box-shadow:0 0 0 3px ${C.ink},0 0 22px rgba(246,197,68,.45);z-index:2}
.rw-st-box .stk{position:absolute;right:-4px;bottom:8px;background:${C.yellow};color:${C.ink};font:900 12px ${BIG};padding:3px 7px;border-radius:50%/40%;transform:rotate(-8deg);box-shadow:1px 2px 0 rgba(0,0,0,.5)}
.rw-st-box .rib{position:absolute;left:-2px;top:8px;background:${C.red};color:#fff;font:900 12px ${BIG};padding:2px 7px}
.rw-st-box .new{position:absolute;left:-2px;top:8px;background:${C.green};color:${C.ink};font:900 11px ${BIG};padding:2px 7px}
.rw-st-box .heart{position:absolute;right:5px;top:4px;color:#ff8fb0;font-size:18px;text-shadow:0 1px 2px #000}
.rw-tv-tr{position:absolute;inset:0;background:#000;overflow:hidden}
.rw-tv-tr video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.92) contrast(1.05)}
.rw-tv-static{position:absolute;inset:-50%;background:url(${NOISE});animation:rwtp-noise .12s steps(3) infinite;opacity:.9}
.rw-tv-ch{position:absolute;top:58px;right:46px;font:700 34px ${OSD};color:${C.green};text-shadow:2px 2px 0 #000;transition:opacity .6s;letter-spacing:.06em}
.rw-tv-info{position:absolute;left:46px;right:46px;bottom:56px;padding:12px 16px;background:linear-gradient(90deg,rgba(11,6,48,.88),rgba(11,6,48,.55));border-left:4px solid ${C.yellow};transition:opacity .8s}
.rw-tv-info .why{color:${C.sky};font-size:13px;letter-spacing:.14em}
.rw-tv-info .nm{font:900 30px ${BIG};color:${C.yellow};text-shadow:2px 2px 0 ${C.violet};margin:4px 0}
.rw-tv-info .bl{color:${C.pale};font-size:14px;line-height:1.35;max-height:2.7em;overflow:hidden}
.rw-tp.tv .rw-tp-vig{box-shadow:inset 0 0 120px rgba(0,0,0,.85),inset 0 0 22px rgba(143,176,255,.25);border-radius:22px}
.rw-tp.tv{border-radius:22px}
.rw-tp-in.net{padding:40px 40px 50px}
.rw-tp-in{position:absolute;inset:0;padding:58px 46px 64px;display:flex;flex-direction:column;gap:14px;animation:rwtp-jit 4s steps(1) infinite}
@keyframes rwtp-jit{0%,97%{transform:none}97.5%{transform:translateX(3px)}98.5%{transform:translateX(-2px)}}
.rw-tp-scan{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px);mix-blend-mode:multiply}
.rw-tp-noise{position:absolute;inset:-50%;pointer-events:none;background:url(${NOISE});opacity:.05;animation:rwtp-noise .25s steps(4) infinite}
@keyframes rwtp-noise{0%{transform:translate(0,0)}25%{transform:translate(-7%,3%)}50%{transform:translate(4%,-6%)}75%{transform:translate(-3%,-2%)}}
.rw-tp-track{position:absolute;left:0;right:0;height:46px;pointer-events:none;top:-60px;background:linear-gradient(transparent,rgba(223,230,255,.07) 40%,rgba(255,255,255,.14) 50%,rgba(223,230,255,.07) 60%,transparent);
  animation:rwtp-track 11s linear infinite}
@keyframes rwtp-track{0%,70%{top:-60px}100%{top:110%}}
.rw-tp-vig{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 160px rgba(0,0,0,.75);border-radius:26px}
.rw-tp-static{position:absolute;inset:-50%;pointer-events:none;background:url(${NOISE});opacity:0;animation:rwtp-static .7s ease-out 1}
@keyframes rwtp-static{0%{opacity:1}55%{opacity:.85}100%{opacity:0}}
.rw-tp-osd{position:absolute;top:18px;font:700 22px ${OSD};color:#fff;text-shadow:2px 2px 0 #000,-1px 0 0 rgba(255,60,60,.5),1px 0 0 rgba(60,200,255,.5);letter-spacing:.08em;pointer-events:none}
.rw-tp-osd.l{left:46px}.rw-tp-osd.r{right:46px;text-align:right}
.rw-tp-osd .pl{color:${C.green}}
.rw-srch{position:absolute;top:62px;right:46px;width:330px;height:36px;display:flex;align-items:center;gap:8px;padding:0 12px;background:${C.ink};border:2px solid ${C.blue};
  color:${C.lav};font:700 16px ${OSD};letter-spacing:.06em;z-index:2;cursor:text;box-shadow:inset 0 0 0 2px rgba(0,0,0,.5)}
.rw-srch .v{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:rtl;text-align:left}
.rw-srch .v span{direction:ltr;unicode-bidi:plaintext}
.rw-srch .ph{color:${C.sky};opacity:.7}
.rw-srch.on{border-color:${C.yellow};color:${C.pale};box-shadow:0 0 14px rgba(246,197,68,.35),inset 0 0 0 2px rgba(0,0,0,.5)}
.rw-srch .cur{color:${C.yellow};animation:rwblink90 1s steps(1) infinite}
@keyframes rwblink90{50%{opacity:0}}
.rw-tp-head{display:flex;align-items:flex-end;gap:18px;border-bottom:3px solid ${C.blue};padding-bottom:10px}
.rw-tp-title{font:900 40px/1 ${BIG};color:${C.yellow};letter-spacing:.04em;text-shadow:3px 3px 0 ${C.violet},-1px 0 0 rgba(255,60,60,.45),1px 0 0 rgba(80,200,255,.45)}
.rw-tp-sub{color:${C.sky};font-size:14px;letter-spacing:.14em;padding-bottom:5px}
.rw-tp-side{margin-left:auto;display:flex;gap:10px;align-items:center;padding-bottom:4px;color:${C.lav}}
.rw-tp-body{flex:1;min-height:0;position:relative}
.rw-tp-scroll{position:absolute;inset:0;overflow:hidden auto;scrollbar-width:none;padding:6px 4px 30px}
.rw-tp-scroll::-webkit-scrollbar{display:none}
.rw-tp-hints{position:absolute;left:46px;right:46px;bottom:18px;display:flex;gap:22px;justify-content:flex-end;color:${C.lav};font-size:14px;letter-spacing:.06em}
.rw-tp-hints b{display:inline-block;min-width:24px;padding:2px 7px;margin-right:8px;background:${C.lav};color:${C.ink};border-radius:3px;text-align:center}
.rw-tp-hints .t{margin-right:auto;color:${C.sky}}
.rw-tp-tabs{display:flex;gap:6px;flex-wrap:wrap}
.rw-tp-tab{padding:5px 12px;border:2px solid ${C.violet};background:${C.panel};color:${C.lav};cursor:pointer;letter-spacing:.08em;font-size:13px}
.rw-tp-tab.on{background:${C.yellow};color:${C.ink};border-color:${C.yellow}}
.rw-tp-grid{display:grid;gap:14px}
.rw-tp-tile{position:relative;background:${C.panel};border:3px solid ${C.violet};cursor:pointer;overflow:hidden;transition:transform .12s}
.rw-tp-tile img{display:block;width:100%;height:100%;object-fit:cover;filter:saturate(.9) contrast(1.05)}
.rw-tp-tile.on{border-color:${C.yellow};transform:scale(1.04);box-shadow:0 0 0 3px ${C.ink},0 0 22px rgba(246,197,68,.45);z-index:2}
.rw-tp-tile .cap{position:absolute;left:0;right:0;bottom:0;padding:4px 7px;background:linear-gradient(transparent,rgba(11,6,48,.92) 40%);font-size:12px;color:${C.pale};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-tp-tile .noart{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:10px;text-align:center;font:900 15px ${BIG};color:${C.lav};background:repeating-linear-gradient(135deg,${C.panel} 0 10px,${C.violet} 10px 20px)}
.rw-tp-info{display:flex;gap:22px;align-items:center;min-height:54px;padding:8px 14px;background:${C.panel};border:2px solid ${C.blue};font-size:14px}
.rw-tp-info .n{font:900 20px ${BIG};color:${C.yellow};flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-tp-info .k{color:${C.sky};margin-right:6px}
.rw-tp-row{margin-bottom:20px}
.rw-tp-row h4{margin:0 0 8px;font:900 18px ${BIG};color:${C.sky};letter-spacing:.06em}
.rw-tp-row h4.on{color:${C.yellow}}
.rw-tp-strip{display:flex;gap:14px}
.rw-tp-price{position:absolute;right:6px;top:6px;display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.rw-tp-price .p{background:${C.yellow};color:${C.ink};font:900 15px ${BIG};padding:3px 8px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;transform:rotate(-6deg);box-shadow:2px 2px 0 rgba(0,0,0,.5)}
.rw-tp-price .d{background:${C.red};color:#fff;font:900 13px ${BIG};padding:2px 7px;transform:rotate(4deg)}
.rw-tp-price .w{color:${C.lav};font-size:11px;text-decoration:line-through;background:rgba(11,6,48,.8);padding:0 4px}
.rw-tp-list{display:flex;flex-direction:column;gap:6px}
.rw-tp-item{display:flex;align-items:center;gap:14px;padding:8px 12px;background:${C.panel};border:2px solid transparent;cursor:pointer}
.rw-tp-item.on{border-color:${C.yellow};background:${C.violet}}
.rw-tp-item .av{width:44px;height:44px;flex:none;background:${C.deep};border:2px solid ${C.blue};object-fit:cover}
.rw-tp-item .nm{font:900 17px ${BIG};color:${C.pale};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-tp-item .st{font-size:13px;letter-spacing:.06em}
.rw-tp-group{margin:12px 0 4px;color:${C.sky};letter-spacing:.16em;font-size:13px}
.rw-tp-bar{height:14px;background:${C.ink};border:2px solid ${C.blue};position:relative;overflow:hidden}
.rw-tp-bar i{position:absolute;inset:0 auto 0 0;background:repeating-linear-gradient(90deg,${C.green} 0 10px,#4fd068 10px 12px)}
.rw-tp-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;color:${C.lav};font-size:18px;letter-spacing:.1em}
.rw-tp-empty .big{font:900 34px ${BIG};color:${C.yellow}}
.rw-tp-menu{max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:4px}
.rw-tp-set{display:flex;align-items:center;padding:9px 16px;font-size:19px;letter-spacing:.08em;cursor:pointer;border:2px solid transparent}
.rw-tp-set.on{background:${C.blue};border-color:${C.pale};color:#fff}
.rw-tp-set .v{margin-left:auto;color:${C.yellow};display:flex;gap:10px;align-items:center}
.rw-tp-set .ar{color:${C.lav};opacity:.4}
.rw-tp-set.on .ar{opacity:1}
.rw-tp-vol{display:inline-flex;gap:3px}
.rw-tp-vol i{width:8px;height:16px;background:${C.violet}}
.rw-tp-vol i.f{background:${C.green}}
.rw-tp-view{position:absolute;inset:0;background:rgba(11,6,48,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:5}
.rw-tp-view img{max-width:92%;max-height:84%;border:4px solid ${C.pale};box-shadow:0 0 40px rgba(0,0,0,.8)}
.rw-tp-pw{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px}
.rw-tp-pw .clock{display:flex;gap:26px;align-items:baseline;color:${C.lav};letter-spacing:.12em}
.rw-tp-pw .clock .t{font:900 44px ${BIG};color:${C.yellow};text-shadow:3px 3px 0 ${C.violet}}
.rw-tp-pw .sq{display:flex;gap:26px;justify-content:center;flex-wrap:wrap}
.rw-tp-sq{width:176px;height:176px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;cursor:pointer;
  background:${C.panel};border:3px solid ${C.violet};color:${C.lav};transition:transform .12s,background .12s}
.rw-tp-sq .ic{width:76px;height:76px}
.rw-tp-sq .k{font:900 18px ${BIG};letter-spacing:.06em;text-align:center}
.rw-tp-sq.on{background:${C.blue};border-color:${C.yellow};color:#fff;transform:scale(1.07);box-shadow:0 0 0 3px ${C.ink},0 0 26px rgba(246,197,68,.4)}
.rw-tp-sq.arm{background:${C.red};border-color:#fff}
.rw-tp-sq.arm .k{font-size:14px;animation:rwtp-blink 1s steps(1) infinite}
@keyframes rwtp-blink{50%{opacity:0}}
`;

/** an image that tries its sources in turn, and shows the name if none load */
function Art({ srcs, name }: { srcs: string[]; name: string }) {
  const [i, setI] = useState(0);
  if (i >= srcs.length) return <div className="noart">{name}</div>;
  return <img src={srcs[i]} loading="lazy" onError={() => setI(i + 1)} draggable={false} />;
}

/** move a selection through a grid of `n` items, `cols` wide */
function gridMove(i: number, n: number, cols: number, b: string) {
  if (!n) return 0;
  if (b === "left") return Math.max(0, i - 1);
  if (b === "right") return Math.min(n - 1, i + 1);
  if (b === "up") return i - cols >= 0 ? i - cols : i;
  if (b === "down") return i + cols < n ? i + cols : Math.floor(i / cols) < Math.floor((n - 1) / cols) ? n - 1 : i;
  return i;
}
const isDir = (b: string) => b === "up" || b === "down" || b === "left" || b === "right";

/** keep the selected element in view */
function useKeepInView(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector(".on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [dep]);
  return ref;
}

const hours = (m: number) => (m ? (m < 60 ? `${m} MIN` : `${(m / 60).toFixed(m < 600 ? 1 : 0)} HRS`) : "NEVER PLAYED");
const when = (t: number) => {
  if (!t) return "—";
  const d = Math.floor((Date.now() / 1000 - t) / 86400);
  return d <= 0 ? "TODAY" : d === 1 ? "YESTERDAY" : d < 30 ? `${d} DAYS AGO` : new Date(t * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
};
const money = (cents: number, cur: string) => {
  if (cents === 0) return "FREE";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: cur }).format(cents / 100);
  } catch {
    return (cents / 100).toFixed(2);
  }
};
const bytes = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.round(b / 1e6)} MB`);

// ───────────── the pages ─────────────
type Inner = { fire(b: string): boolean; hints: string[][] };

/** the page's search box, top right: the last search, or what's being typed on the keyboard right now (with its cursor) */
function SearchBox({ value, live, onClick }: { value: string; live: string | null; onClick: () => void }) {
  return (
    <div className={"rw-srch" + (live !== null ? " on" : "")} onClick={onClick}>
      <span>⌕</span>
      <span className="v">
        {live !== null ? <span>{live.toUpperCase()}</span> : value ? <span>{value.toUpperCase()}</span> : <span className="ph">≡ SEARCH</span>}
      </span>
      {live !== null && <span className="cur">█</span>}
    </div>
  );
}

/** the LIBRARY tape: the game you're on up top, big (its hero art, its logo, how long you've played it), and your
 *  shelves below — recent, A–Z, installed, most played, and your own collections */
const Library = forwardRef<Inner, { games: Game[]; ask?: Props["ask"] }>(({ games, ask }, ref) => {
  const api = useHome();
  const colls = useMemo(() => api.library.collections.slice(0, 6).map(c => ({
    name:c.name, ids:c.games.map(g=>g.appid)
  })), [api.library.collections]);
  const launch = (g:Game) => {const item=api.library.byId.get(g.appid); if(item)api.launch(item);};
  const openNativeDetails = (g:Game) => {const item=api.library.byId.get(g.appid); if(item)api.details(item);};
  const [term, setTerm] = useState("");
  const tabs = ["RECENT", "A–Z", "INSTALLED", "MOST PLAYED", ...colls.map((c) => c.name.toUpperCase()), ...(term ? [`SEARCH: ${term.toUpperCase()}`] : [])];
  const [tab, setTab] = useState(0);
  const [sel, setSel] = useState(0);
  const list = useMemo(() => {
    const g = [...games];
    if (tab === 1) g.sort((a, b) => a.name.localeCompare(b.name));
    if (tab === 2) return g.filter((x) => x.installed);
    if (tab === 3) g.sort((a, b) => b.mins - a.mins);
    if (term && tab === tabs.length - 1) {
      const t = term.toLowerCase();
      return g.filter((x) => x.name.toLowerCase().includes(t)).sort((a, b) => Number(!a.name.toLowerCase().startsWith(t)) - Number(!b.name.toLowerCase().startsWith(t)));
    }
    if (tab >= 4) {
      const ids = new Set(colls[tab - 4]?.ids ?? []);
      return g.filter((x) => ids.has(x.appid));
    }
    return g;
  }, [games, tab, term, colls]);
  /** type a search on the keyboard: the matches become their own shelf */
  const [live, setLive] = useState<string | null>(null);
  const search = async () => {
    if (!ask) return uiSound("end");
    setLive(term);
    const t = (await ask("SEARCH YOUR TAPES", term, setLive))?.trim();
    setLive(null);
    if (!t) return;
    setTerm(t);
    setTab(4 + colls.length);
    setSel(0);
    uiSound("select");
  };
  const cols = 7;
  const box = useKeepInView(sel + ":" + tab);
  const cur = list[Math.min(sel, list.length - 1)];
  const go = (t: number) => {
    setTab((t + tabs.length) % tabs.length);
    setSel(0);
    uiSound("tab");
  };
  useImperativeHandle(ref, () => ({
    hints: [["X", "SHELF"], ["≡", "SEARCH"], ["A", cur && !cur.installed ? "INSTALL" : "PLAY"], ["Y", "DETAILS"], ["B", "EJECT"]],
    fire(b) {
      if (b === "x") return go(tab + 1), true;
      if (b === "menu") return search(), true;
      if (isDir(b)) {
        const n = gridMove(sel, list.length, cols, b);
        if (n === sel) uiSound("end");
        else (setSel(n), uiSound("move"));
        return true;
      }
      if (b === "a" && cur) return launch(cur), true;
      if (b === "y" && cur) return openNativeDetails(cur), true;
      return b !== "b";
    },
  }));
  const [logoOk, setLogoOk] = useState(0);
  useEffect(() => setLogoOk(0), [cur?.appid]);
  return (
    <>
      <SearchBox value={term} live={live} onClick={search} />
      {cur && (
        <div className="rw-lb-hero">
          <div className="bg">
            <Art key={cur.appid} srcs={[...cur.hero, ...cur.landscape]} name="" />
          </div>
          <div className="shade" />
          <div className="txt">
            {logoOk < cur.logo.length ? (
              <img className="logo" src={cur.logo[logoOk]} onError={() => setLogoOk((x) => x + 1)} />
            ) : (
              <div className="nm">{cur.name}</div>
            )}
            <div className="chips">
              <span>
                <b>PLAYED</b> {hours(cur.mins)}
              </span>
              <span>
                <b>LAST</b> {when(cur.last)}
              </span>
              <span style={{ color: cur.installed ? C.green : C.lav }}>{cur.installed ? "● INSTALLED" : "○ NOT INSTALLED"}</span>
              {cur.deck >= 2 && <span style={{ color: cur.deck === 3 ? C.green : C.yellow }}>{cur.deck === 3 ? "✔ DECK VERIFIED" : "◐ DECK PLAYABLE"}</span>}
            </div>
          </div>
        </div>
      )}
      <div className="rw-tp-tabs">
        {tabs.map((t, i) => (
          <div key={t + i} className={"rw-tp-tab" + (i === tab ? " on" : "")} onClick={() => go(i)}>
            {term && i === tabs.length - 1 ? "⌕ " : i >= 4 ? "★ " : ""}
            {t}
          </div>
        ))}
        <div className="rw-tp-sub" style={{ marginLeft: "auto" }}>
          {list.length} TAPES
        </div>
      </div>
      <div className="rw-tp-body">
        <div className="rw-tp-scroll" ref={box}>
          <div className="rw-tp-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 10 }}>
            {list.map((g, i) => (
              <div key={g.appid} className={"rw-tp-tile" + (i === sel ? " on" : "")} style={{ aspectRatio: "2 / 3", opacity: g.installed ? 1 : 0.7 }} onMouseEnter={() => setSel(i)} onClick={() => (i === sel ? launch(g) : setSel(i))}>
                <Art srcs={g.portrait} name={g.name} />
              </div>
            ))}
          </div>
          {!list.length && (
            <div className="rw-tp-empty">
              <div className="big">BLANK TAPE</div>NOTHING ON THIS SHELF
            </div>
          )}
        </div>
      </div>
    </>
  );
});

/**
 * The STORE tape: a 90s video rental shop. Up top, the box in your hand: its art large, its name, what it costs (a
 * rental sticker, the old price struck through, a red SALE flash), what it's about, its genres and release date. Below,
 * the aisles — your wishlist first, then the store's daily deals, top sellers, new releases and what's coming soon —
 * each a shelf of video boxes with price stickers.
 */
const Store = forwardRef<Inner, { ask?: Props["ask"] }>(({ ask }, ref) => {
  const [rows, setRows] = useState<ShopSection[] | null>(null);
  const [err, setErr] = useState(false);
  const [r, setR] = useState(0);
  const [c, setC] = useState(0);
  const [det, setDet] = useState<Details | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([fetchShop(), fetchWishlistShelf()])
      .then(([s, wish]) => live && setRows(wish ? [wish, ...s] : s))
      .catch(() => {
        if (!live) return;
        setErr(true);
      });
    return () => {
      live = false;
    };
  }, []);
  const row = rows?.[r];
  const cur = row?.offers[Math.min(c, (row?.offers.length ?? 1) - 1)];
  const [lastTerm, setLastTerm] = useState("");
  const [live, setLive] = useState<string | null>(null);
  /** type a search on the keyboard: the results become the first aisle */
  const search = async () => {
    if (!ask) return uiSound("end");
    setLive(lastTerm);
    const term = (await ask("SEARCH THE STORE", lastTerm, setLive))?.trim();
    setLive(null);
    if (!term) return;
    setLastTerm(term);
    let sec: ShopSection;
    try {
      sec = await searchStore(term);
    } catch {
      setErr(true);
      return;
    }
    setRows((rs) => [sec, ...(rs ?? []).filter((x) => x.id !== "search")]);
    setR(0);
    setC(0);
    uiSound(sec.offers.length ? "select" : "end");
  };
  // the details of the box in hand (after a moment's rest on it)
  useEffect(() => {
    setDet(null);
    if (!cur) return;
    let live = true;
    const t = setTimeout(() => fetchDetails(cur.appid).then((d) => live && setDet(d)), 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [cur?.appid]);
  const box = useKeepInView(r);
  useImperativeHandle(ref, () => ({
    hints: [["◀ ▶", "BROWSE"], ["▲ ▼", "AISLE"], ["A", "STORE PAGE"], ["≡", "SEARCH"], ["Y", "WISHLIST"], ["X", "WHOLE STORE"], ["B", "EJECT"]],
    fire(b) {
      if (!rows) return b !== "b";
      if (b === "left" || b === "right") {
        const n = Math.max(0, Math.min((row?.offers.length ?? 1) - 1, c + (b === "right" ? 1 : -1)));
        if (n === c) uiSound("end");
        else (setC(n), uiSound("move"));
        return true;
      }
      if (b === "up" || b === "down") {
        const n = Math.max(0, Math.min(rows.length - 1, r + (b === "down" ? 1 : -1)));
        if (n === r) uiSound("end");
        else (setR(n), setC((x) => Math.min(x, rows[n].offers.length - 1)), uiSound("move"));
        return true;
      }
      if (b === "a" && cur) return openStorePage(cur.appid), true;
      if (b === "y") return openWishlist(), true;
      if (b === "menu") return search(), true;
      if (b === "x") return steamNav("store"), true;
      return b !== "b";
    },
  }));
  const tag = (o: Offer) => (o.price === null ? "SOON" : money(o.price, o.currency));
  const TILE = 118;
  return (
    <>
      <SearchBox value={lastTerm} live={live} onClick={search} />
      {cur && (
        <div className="rw-st-hero">
          <div className="bg">
            <Art srcs={cur.art} name="" />
          </div>
          <div className="art">
            <Art srcs={cur.art} name={cur.name} />
            {cur.discount > 0 && <div className="sale">SALE!</div>}
          </div>
          <div className="info">
            <div className="nm">{cur.name}</div>
            <div className="meta">
              {det?.dev && <span>{det.dev}</span>}
              {det?.date && <span>{det.date}</span>}
              {row?.id === "wishlist" && <span className="wl">♥ WISHLISTED</span>}
            </div>
            <div className="bl">{det ? det.blurb || "—" : "…"}</div>
            {!!det?.genres.length && (
              <div className="gn">
                {det.genres.map((g) => (
                  <span key={g}>{g}</span>
                ))}
              </div>
            )}
          </div>
          <div className="pr">
            {cur.discount > 0 && <div className="d">-{cur.discount}%</div>}
            <div className="p">{tag(cur)}</div>
            {cur.was && <div className="w">{money(cur.was, cur.currency)}</div>}
          </div>
        </div>
      )}
      <div className="rw-tp-body">
        <div className="rw-tp-scroll" ref={box}>
          {rows?.map((s, ri) => (
            <div key={s.id} className={"rw-st-aisle" + (ri === r ? " on" : "")}>
              {s.id === "search" && !s.offers.length && <div className="rw-tp-sub">NOTHING ON THE SHELVES BY THAT NAME</div>}
              <div className="sign">
                <span className="no">AISLE {ri + 1}</span>
                {s.name}
                <span className="ct">{s.offers.length}</span>
              </div>
              <div className="shelf">
                <div className="strip" style={{ transform: ri === r ? `translateX(${-Math.max(0, c - 3) * (TILE + 12)}px)` : undefined }}>
                  {s.offers.map((o: Offer, ci) => (
                    <div
                      key={o.appid}
                      className={"rw-st-box" + (ri === r && ci === c ? " on" : "")}
                      style={{ width: TILE }}
                      onMouseEnter={() => (setR(ri), setC(ci))}
                      onClick={() => (ri === r && ci === c ? openStorePage(o.appid) : (setR(ri), setC(ci)))}
                    >
                      <Art srcs={o.box} name={o.name} />
                      {o.discount > 0 && <div className="rib">-{o.discount}%</div>}
                      {s.id === "new_releases" && <div className="new">NEW</div>}
                      {s.id === "wishlist" && <div className="heart">♥</div>}
                      <div className="stk">{tag(o)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
          {!rows && !err && (
            <div className="rw-tp-empty">
              <div className="big">REWINDING…</div>FETCHING THIS WEEK'S STOCK
            </div>
          )}
          {!rows && err && (
            <div className="rw-tp-empty">
              <div className="big">NO SIGNAL</div>CAN'T REACH THE STORE RIGHT NOW · X OPENS STEAM'S STORE
            </div>
          )}
        </div>
      </div>
    </>
  );
});

// ───────────── 90s bits: pixel icons, pixelated pictures ─────────────
const ICONS: Record<string, string[]> = {
  sleep: [
    "................", ".....#####......", "...####.....+...", "..###.......+...", ".###.....+++++..", ".###........+...", "###.........+...", "###.............",
    "###.............", "###.............", ".###............", ".###.........#..", "..####......##..", "...#########....", ".....#####......", "................",
  ],
  restart: [
    "................", ".....######.....", "...###....###...", "..##........#...", ".##.............", ".##.........#...", "##.........###..", "##........#####.",
    "##..............", "##..............", ".##.........##..", ".##........##...", "..###....###....", "...########.....", ".....####.......", "................",
  ],
  shutdown: [
    "................", ".......##.......", ".......##.......", "...##..##..##...", "..##...##...##..", ".##....##....##.", ".##....##....##.", "##.....##.....##",
    "##............##", "##............##", ".##..........##.", ".##..........##.", "..###......###..", "...##########...", ".....######.....", "................",
  ],
  desktop: [
    "................", ".##############.", ".#............#.", ".#.++++++++++.#.", ".#.++++++++++.#.", ".#.++++##+++.#.", ".#.+++####++.#.", ".#.++++++++++.#.",
    ".#............#.", ".##############.", ".......##.......", "......####......", "....########....", "................", "................", "................",
  ],
  rec: [
    "................", "................", ".....######.....", "...##########...", "..############..", "..############..", ".##############.", ".##############.",
    ".##############.", ".##############.", "..############..", "..############..", "...##########...", ".....######.....", "................", "................",
  ],
  phone: [
    "................", "..####....####..", ".######..######.", ".##..########.#.", ".##...........#.", "..#..++++++...#.", "....++++++++....", "...++++##++++...",
    "...+++####+++...", "...++++##++++...", "...++++++++++...", "...++++++++++...", "...++++++++++...", "....++++++++....", "................", "................",
  ],
};
const iconCache = new Map<string, string>();
/** a little pixel-art icon, blown up blocky */
function PixelIcon({ name, px = 5, a = "#e8e6ff", b = "#f6c544" }: { name: keyof typeof ICONS; px?: number; a?: string; b?: string }) {
  const key = name + a + b;
  let url = iconCache.get(key);
  if (!url) {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d")!;
    ICONS[name].forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === ".") return;
        g.fillStyle = ch === "+" ? b : a;
        g.fillRect(x, y, 1, 1);
      }),
    );
    url = c.toDataURL();
    iconCache.set(key, url);
  }
  return <img src={url} style={{ width: 16 * px, height: 16 * px, imageRendering: "pixelated" }} draggable={false} />;
}

/** a picture shrunk to a few dozen pixels and blown back up, blocky, the way a 90s screen would show it */
function PixelImg({ src, w, h, res = 24 }: { src?: string; w: number; h: number; res?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rw = res, rh = Math.max(1, Math.round((res * h) / w));
  useEffect(() => {
    const c = ref.current;
    if (!c || !src) return;
    const img = new Image();
    img.onload = () => {
      const g = c.getContext("2d")!;
      // cover: crop the picture to the box's shape
      const sa = img.width / img.height, da = rw / rh;
      const sw = sa > da ? img.height * da : img.width, sh = sa > da ? img.height : img.width / da;
      g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, rw, rh);
    };
    img.src = src;
  }, [src]);
  return <canvas ref={ref} width={rw} height={rh} style={{ width: w, height: h, imageRendering: "pixelated", background: C.deep, display: "block" }} />;
}

/** the 90s on-screen look: chiselled panels, chunky blocks, a little CRT softness */
const CSS90 = `
.rw-tp-in{filter:blur(.35px) saturate(1.12) contrast(1.04)}
.rw-tp.tv .rw-tp-in{filter:blur(.55px) saturate(1.15) contrast(1.05)}
.rw-tp::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.05;
  background-image:linear-gradient(45deg,#000 25%,transparent 25%,transparent 75%,#000 75%),linear-gradient(45deg,#000 25%,transparent 25%,transparent 75%,#000 75%);
  background-size:4px 4px;background-position:0 0,2px 2px}
.bev{border:3px solid;border-color:#a89cf0 #0c0630 #0c0630 #a89cf0;background:linear-gradient(180deg,#3d2c9e 0%,#2a1d78 100%);box-shadow:inset 0 0 0 1px rgba(0,0,0,.35)}
.bev.on{border-color:#fff3b0 #7a5a10 #7a5a10 #fff3b0;background:linear-gradient(180deg,#f8cf55 0%,#d99d22 100%);color:${C.ink}}
.bev.dim{background:linear-gradient(180deg,#2a2060 0%,#1c1448 100%)}
.bev.red{border-color:#ffb0a8 #5a0a08 #5a0a08 #ffb0a8;background:linear-gradient(180deg,#e0453a 0%,#a8231c 100%);color:#fff}
.osd{font:700 18px ${OSD};letter-spacing:.12em;color:#fff;text-shadow:2px 2px 0 #000}
.blink{animation:rwtp-blink 1s steps(1) infinite}
.grp{display:inline-block;margin:14px 0 6px;padding:3px 12px;font:700 13px ${OSD};letter-spacing:.2em;color:${C.ink};background:${C.sky};border:2px solid;border-color:#dfe6ff #3a4a8a #3a4a8a #dfe6ff}
/* power */
.pw90{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px}
.pw90 .top{display:flex;gap:30px;align-items:baseline}
.pw90 .clk{font:700 48px ${OSD};color:${C.yellow};text-shadow:3px 3px 0 ${C.violet}}
.pw90 .row{display:flex;gap:22px}
.pw90 .blk{width:168px;height:178px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;cursor:pointer;color:${C.pale}}
.pw90 .blk .k{font:700 17px ${OSD};letter-spacing:.1em}
.pw90 .blk.on{color:${C.ink}}
.pw90 .blk.on .k::before{content:"▶ ";animation:rwtp-blink 1s steps(1) infinite}
.pw90 .ask{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:20px 34px;text-align:center;z-index:3}
.pw90 .ask .q{font:900 30px ${BIG};margin-bottom:10px}
/* phone book */
.pb90 .row{display:flex;align-items:center;gap:12px;padding:6px 10px;cursor:pointer;color:${C.pale}}
.pb90 .row .nm{font:900 16px ${BIG};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pb90 .row .st{font:700 12px ${OSD};letter-spacing:.08em}
.pb90 .row .led{width:10px;height:10px;margin-left:auto;flex:none;border:2px solid #000}
.pb90 .row.on .st{color:${C.ink}!important}
.pb90 .row.on{color:${C.ink}}
.su90 .row.on{color:${C.ink}}
/* timer recording */
.vt90 .rec{display:flex;gap:18px;align-items:center;padding:12px 16px}
.vt90 .rec .t{font:900 22px ${BIG};color:${C.yellow};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vt90 .blocks{display:flex;gap:3px;margin:8px 0 4px}
.vt90 .blocks i{width:14px;height:16px;background:#160e44;border:1px solid #0a0628}
.vt90 .blocks i.f{background:${C.green};border-color:#2a8a3a}
.vt90 table{width:100%;border-collapse:separate;border-spacing:0 4px;font:700 14px ${OSD};letter-spacing:.06em}
.vt90 th{text-align:left;color:${C.sky};font-size:12px;padding:0 10px}
.vt90 td{padding:7px 10px;background:#22186a;color:${C.pale};border-top:2px solid #5a4ab0;border-bottom:2px solid #0c0630}
.vt90 tr.on td{background:${C.yellow};color:${C.ink};border-top-color:#fff3b0;border-bottom-color:#7a5a10}
/* album */
.al90 .pol{background:#efe8d6;padding:7px 7px 26px;box-shadow:3px 4px 0 rgba(0,0,0,.5);cursor:pointer;position:relative;transform:rotate(var(--r))}
.al90 .pol.on{outline:4px solid ${C.yellow};outline-offset:3px;transform:rotate(0) scale(1.05);z-index:2}
.al90 .pol .cap{position:absolute;left:8px;right:8px;bottom:5px;font:700 11px ${OSD};color:#3a2a4a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* setup */
.su90 .row{display:flex;align-items:center;padding:7px 14px;font:700 17px ${OSD};letter-spacing:.1em;cursor:pointer;color:${C.pale};margin-bottom:3px}
.su90 .row .v{margin-left:auto;display:flex;gap:10px;align-items:center}
.su90 .row .val{padding:2px 10px;background:#160e44;color:${C.yellow};border:2px solid;border-color:#0c0630 #6a5ac0 #6a5ac0 #0c0630}
.su90 .row.on .val{background:${C.ink}}
`;

const Friends = forwardRef<Inner, { friends: Friend[]; user: Props["user"] }>(({ friends, user }, ref) => {
  const groups = useMemo(() => {
    const ing = friends.filter((f) => f.online && f.game), on = friends.filter((f) => f.online && !f.game), off = friends.filter((f) => !f.online);
    return [["IN A GAME", ing], ["ON THE LINE", on], ["NO ANSWER", off]] as [string, Friend[]][];
  }, [friends]);
  const flat = groups.flatMap(([, l]) => l);
  const [sel, setSel] = useState(0);
  const box = useKeepInView(sel);
  useImperativeHandle(ref, () => ({
    hints: [["A", "FRIENDS & CHAT"], ["B", "EJECT"]],
    fire(b) {
      if (isDir(b)) {
        const n = gridMove(sel, flat.length, b === "left" || b === "right" ? 1 : 2, b === "left" ? "up" : b === "right" ? "down" : b);
        if (n === sel) uiSound("end");
        else (setSel(n), uiSound("move"));
        return true;
      }
      if (b === "a") return openFriends(), true;
      return b !== "b";
    },
  }));
  let idx = 0;
  return (
    <>
      <div className="bev" style={{ display: "flex", gap: 18, alignItems: "center", padding: "8px 14px" }}>
        <PixelIcon name="phone" px={3} a="#dfe6ff" b="#f6c544" />
        <div className="osd" style={{ fontSize: 20 }}>PHONE BOOK</div>
        <div className="osd" style={{ fontSize: 14, color: C.sky, marginLeft: "auto" }}>
          {user.name.toUpperCase()} · {groups[0][1].length + groups[1][1].length} ON · {friends.length} LISTED
        </div>
      </div>
      <div className="rw-tp-body pb90">
        <div className="rw-tp-scroll" ref={box}>
          {groups.map(([name, l]) =>
            l.length ? (
              <div key={name}>
                <div className="grp">{name} · {l.length}</div>
                <div className="rw-tp-grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {l.map((f) => {
                    const i = idx++;
                    const col = f.game ? C.green : f.online ? C.sky : "#7a74a0";
                    return (
                      <div key={name + f.name + i} className={"row bev" + (i === sel ? " on" : f.online ? "" : " dim")} onMouseEnter={() => setSel(i)} onClick={openFriends}>
                        <PixelImg src={f.avatar} w={40} h={40} res={12} />
                        <div style={{ minWidth: 0 }}>
                          <div className="nm">{f.name}</div>
                          <div className="st" style={{ color: col }}>{f.game ? `▶ ${f.game.toUpperCase()}` : f.online ? "ON THE LINE" : "NO ANSWER"}</div>
                        </div>
                        <div className={"led" + (f.online ? " blink" : "")} style={{ background: f.game ? C.green : f.online ? C.sky : "#2a2440" }} />
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null,
          )}
          {!friends.length && (
            <div className="rw-tp-empty">
              <div className="big">NO ONE ON THE LINE</div>YOUR PHONE BOOK IS EMPTY · A OPENS FRIENDS
            </div>
          )}
        </div>
      </div>
    </>
  );
});

const Downloads = forwardRef<Inner, {}>((_p, ref) => {
  const list: Download[] = useDownloads();
  const [sel, setSel] = useState(0);
  const paused = !!list[sel] && list[sel].state==="paused";
  const box = useKeepInView(sel);
  useImperativeHandle(ref, () => ({
    hints: [["A", "STEAM DOWNLOADS"], ["X", paused ? "RESUME" : "PAUSE"], ["B", "EJECT"]],
    fire(b) {
      if (b === "up" || b === "down") {
        const n = gridMove(sel, list.length, 1, b);
        if (n !== sel) (setSel(n), uiSound("move"));
        return true;
      }
      if (b === "a") return openDownloads(), true;
      if (b === "x") {
        if(list[sel] && list[sel].state!=="done") changeDownload(list[sel].appid,paused);
        uiSound("select");
        return true;
      }
      return b !== "b";
    },
  }));
  const cur = list[sel] ?? list[0];
  const pct = cur ? (cur.total ? Math.min(100, (cur.done / cur.total) * 100) : cur.state === "done" ? 100 : 0) : 0;
  const left = cur && cur.rate > 0 && cur.total > cur.done ? Math.round((cur.total - cur.done) / cur.rate) : 0;
  const hms = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return (
    <div className="rw-tp-body vt90" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="bev rec">
        <PixelIcon name="rec" px={4} a={cur?.state === "downloading" && !paused ? "#ff4a3a" : "#5a3a4a"} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="osd" style={{ fontSize: 13, color: C.sky }}>{cur ? (cur.state === "downloading" && !paused ? "● REC · RECORDING NOW" : cur.state === "paused" || paused ? "❚❚ PAUSED" : cur.state === "done" ? "■ FINISHED" : "… WAITING") : "STANDBY"}</div>
          <div className="t">{cur ? cur.name : "NO TAPE RECORDING"}</div>
          <div className="blocks">
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} className={i < Math.round((pct / 100) * 24) ? "f" : ""} />
            ))}
          </div>
          <div className="osd" style={{ fontSize: 13 }}>
            {cur ? `${Math.round(pct)}%   ${cur.total ? `${bytes(cur.done)} / ${bytes(cur.total)}` : ""}   ${cur.rate > 0 ? `${bytes(cur.rate)}/S` : ""}   ${left ? `REMAIN ${hms(left)}` : ""}` : "—"}
          </div>
        </div>
      </div>
      <div className="osd" style={{ fontSize: 14, color: C.sky }}>TIMER PROGRAMS</div>
      <div className="rw-tp-body">
        <div className="rw-tp-scroll" ref={box}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 50 }}>PR</th>
                <th>TITLE</th>
                <th style={{ width: 170 }}>SIZE</th>
                <th style={{ width: 120 }}>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {list.map((d, i) => (
                <tr key={d.appid} className={i === sel ? "on" : ""} onMouseEnter={() => setSel(i)} onClick={openDownloads}>
                  <td>{String(i + 1).padStart(2, "0")}</td>
                  <td style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 0 }}>{d.name.toUpperCase()}</td>
                  <td>{d.total ? bytes(d.total) : "—"}</td>
                  <td>{d.state === "downloading" ? "REC" : d.state === "paused" ? "PAUSE" : d.state === "done" ? "DONE" : "WAIT"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && (
            <div className="rw-tp-empty" style={{ position: "relative", marginTop: 40 }}>
              <div className="big">NO TIMER PROGRAMS SET</div>NOTHING DOWNLOADING OR WAITING TO UPDATE
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

const Screenshots = forwardRef<Inner, { games: Game[] }>(({ games }, ref) => {
  const [shots, setShots] = useState<Shot[] | null>(null);
  const [sel, setSel] = useState(0);
  const [big, setBig] = useState(false);
  useEffect(() => {
    readScreenshots().then(setShots);
  }, []);
  const name = (id: number) => games.find((g) => g.appid === id)?.name ?? "";
  const list = shots ?? [];
  const cols = 4;
  const box = useKeepInView(sel);
  const cur = list[sel];
  useImperativeHandle(ref, () => ({
    hints: big ? [["◀ ▶", "PREV / NEXT"], ["B", "BACK"]] : [["A", "VIEW"], ["Y", "STEAM MEDIA"], ["B", "EJECT"]],
    fire(b) {
      if (big) {
        if (b === "b" || b === "a") return setBig(false), uiSound("back"), true;
        if (b === "left" || b === "right") {
          const n = Math.max(0, Math.min(list.length - 1, sel + (b === "right" ? 1 : -1)));
          if (n !== sel) (setSel(n), uiSound("move"));
          return true;
        }
        return true;
      }
      if (isDir(b)) {
        const n = gridMove(sel, list.length, cols, b);
        if (n === sel) uiSound("end");
        else (setSel(n), uiSound("move"));
        return true;
      }
      if (b === "a" && cur) return setBig(true), uiSound("open"), true;
      if (b === "y") return openScreenshots(), true;
      return b !== "b";
    },
  }));
  return (
    <div className="rw-tp-body al90">
      <div className="rw-tp-scroll" ref={box}>
        <div className="rw-tp-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 22, padding: "10px 6px" }}>
          {list.map((s, i) => (
            <div key={s.url} className={"pol" + (i === sel ? " on" : "")} style={{ ["--r" as any]: `${((i * 37) % 7) - 3}deg` }} onMouseEnter={() => setSel(i)} onClick={() => (i === sel ? setBig(true) : setSel(i))}>
              <PixelImg src={s.url} w={180} h={110} res={120} />
              <div className="cap">{(name(s.appid) || "SNAPSHOT").toUpperCase()} · {when(s.at)}</div>
            </div>
          ))}
        </div>
        {shots && !list.length && (
          <div className="rw-tp-empty">
            <div className="big">THE ALBUM'S EMPTY</div>TAKE SOME IN A GAME (STEAM + R1) AND THEY'LL BE HERE
          </div>
        )}
      </div>
      {big && cur && (
        <div className="rw-tp-view" onClick={() => setBig(false)}>
          <div className="bev" style={{ padding: 8 }}>
            <img src={cur.url} style={{ display: "block", maxWidth: "80vw", maxHeight: "60vh", border: "none", boxShadow: "none" }} />
          </div>
          <div className="osd">◀ {sel + 1} / {list.length} ▶   {name(cur.appid).toUpperCase()} · {when(cur.at)}</div>
        </div>
      )}
    </div>
  );
});

/** the room's settings as a VCR setup menu */
type SetRow = { k: string; grp: string; v: (s: Settings) => ReactNode; step: (s: Settings, d: number) => Partial<Settings> | null; act?: () => void };
const onOff = (on: boolean) => (on ? "ON" : "OFF");
const ROWS: SetRow[] = [
  ...MIX_ROWS.map(({key,label,max}):SetRow => ({
    grp:"SOUND", k:label,
    v:s=><span className="rw-tp-vol">{Array.from({length:10},(_,i)=><i key={i} className={i<Math.round(s[key]*10/max)?"f":""}/>)}</span>,
    step:(s,d)=>({[key]:Math.max(0,Math.min(max,s[key]+d*max/10))})
  })),
  ...CASSETTE_TOGGLES.map(({key,label}):SetRow => ({
    grp:"ROOM", k:label, v:s=>onOff(!!s[key]), step:s=>({[key]:!s[key]})
  })),
  { grp: "STEAM", k: "STEAM SETTINGS ▸", v: () => "", step: () => null, act: () => steamNav("settings") },
];

const SettingsPage = forwardRef<Inner, {}>((_p, ref) => {
  const s = useSettings();
  const [sel, setSel] = useState(0);
  const box = useKeepInView(sel);
  const change = (i: number, d: number) => {
    const row = ROWS[i];
    if (row.act) return row.act();
    const p = row.step(s, d);
    if (p) (updateSettings(p), uiSound("slider"));
  };
  useImperativeHandle(ref, () => ({
    hints: [["▲ ▼", "ITEM"], ["◀ ▶", "CHANGE"], ["B", "EJECT"]],
    fire(b) {
      if (b === "up" || b === "down") {
        const n = Math.max(0, Math.min(ROWS.length - 1, sel + (b === "down" ? 1 : -1)));
        if (n === sel) uiSound("end");
        else (setSel(n), uiSound("move"));
        return true;
      }
      if (b === "left" || b === "right") return change(sel, b === "right" ? 1 : -1), true;
      if (b === "a") return change(sel, 1), true;
      return b !== "b";
    },
  }));
  return (
    <div className="rw-tp-body su90">
      <div className="rw-tp-scroll" ref={box}>
        <div style={{ maxWidth: 820, margin: "0 auto" }}>
          {ROWS.map((r, i) => (
            <div key={r.k}>
              {(i === 0 || ROWS[i - 1].grp !== r.grp) && <div className="grp">{r.grp}</div>}
              <div className={"row bev" + (i === sel ? " on" : " dim")} onMouseEnter={() => setSel(i)} onClick={() => change(i, 1)}>
                <span>
                  {i === sel ? <span className="blink">▶ </span> : "  "}
                  {r.k}
                </span>
                <span className="v">
                  {!r.act && <span>◀</span>}
                  <span className="val">{r.v(s) || "OPEN"}</span>
                  {!r.act && <span>▶</span>}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

/** Steam's own power options, as big chunky blocks with pixel icons */
const POWER: { k: string; a: PowerAct; sure: boolean; icon: keyof typeof ICONS }[] = [
  { k: "SLEEP", a: "sleep", sure: false, icon: "sleep" },
  { k: "RESTART", a: "restart", sure: true, icon: "restart" },
  { k: "SHUT DOWN", a: "shutdown", sure: true, icon: "shutdown" },
  { k: "DESKTOP", a: "desktop", sure: true, icon: "desktop" },
];
const Power = forwardRef<Inner, {}>((_p, ref) => {
  const [sel, setSel] = useState(0);
  const [arm, setArm] = useState(-1);
  const bat = useBattery();
  const now = useClock();
  useEffect(() => {
    if (arm < 0) return;
    const t = setTimeout(() => setArm(-1), 6000);
    return () => clearTimeout(t);
  }, [arm]);
  const go = (i: number) => {
    const p = POWER[i];
    // the ones you can't take back ask once more
    if (p.sure && arm !== i) return setArm(i), uiSound("menu");
    uiSound("select");
    power(p.a);
  };
  useImperativeHandle(ref, () => ({
    hints: arm >= 0 ? [["A", "YES"], ["B", "NO"]] : [["◀ ▶", "CHOOSE"], ["A", "SELECT"], ["B", "EJECT"]],
    fire(b) {
      if (arm >= 0 && b === "b") return setArm(-1), uiSound("back"), true;
      if (b === "left" || b === "right") {
        const n = Math.max(0, Math.min(POWER.length - 1, sel + (b === "right" ? 1 : -1)));
        if (n === sel) uiSound("end");
        else (setSel(n), setArm(-1), uiSound("move"));
        return true;
      }
      if (b === "a") return go(sel), true;
      return b !== "b";
    },
  }));
  return (
    <div className="rw-tp-body">
      <div className="pw90">
        <div className="top">
          <div className="osd blink" style={{ color: C.green }}>SELECT FUNCTION</div>
          <div className="clk">{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
          {bat && <div className="osd" style={{ fontSize: 15, color: C.sky }}>BATT {Math.round(bat.level * 100)}%{bat.charging ? " +" : ""}</div>}
        </div>
        <div className="row">
          {POWER.map((p, i) => (
            <div key={p.k} className={"blk bev" + (i === sel ? " on" : "")} onMouseEnter={() => (setSel(i), i !== arm && setArm(-1))} onClick={() => go(i)}>
              <PixelIcon name={p.icon} px={5} a={i === sel ? "#14102c" : "#e8e6ff"} b={i === sel ? "#7a2a10" : "#f6c544"} />
              <div className="k">{p.k}</div>
            </div>
          ))}
        </div>
        {arm >= 0 && (
          <div className="ask bev red">
            <div className="q">{POWER[arm].k}?</div>
            <div className="osd">A = YES    B = NO</div>
          </div>
        )}
      </div>
    </div>
  );
});

/** the TRAILERS tape: a channel of trailers for games you'd like — ◀ ▶ flips to another, with a burst of static */
const Trailers = forwardRef<Inner, { games: Game[] }>(({ games }, ref) => {
  const s = useSettings();
  const [cur, setCur] = useState<Trailer | null>(null);
  const [ch, setCh] = useState(1 + Math.floor(Math.random() * 60));
  const [state, setState] = useState<"tuning" | "on" | "nosignal">("tuning");
  const [paused, setPaused] = useState(false);
  const [card, setCard] = useState(0); // when the channel card (number, name) was last shown
  const player = useRef<HTMLDivElement>(null);
  const pool = useRef<TrailerPick[] | null>(null);
  const ticket = useRef(0);
  const recent = useRef<number[]>([]);

  /** tune to a random trailer (not one just seen) */
  const tune = async () => {
    const my = ++ticket.current;
    setState("tuning");
    setCur(null);
    setPaused(false);
    setCard(Date.now());
    try {
      if (!pool.current) pool.current = await trailerPool(games);
    } catch {
      pool.current = [];
    }
    const picks = pool.current ?? [];
    for (let tries = 0; tries < 8 && picks.length; tries++) {
      const p = picks[Math.floor(Math.random() * picks.length)];
      if (recent.current.includes(p.appid) && picks.length > 12) continue;
      const t = await fetchTrailer(p);
      if (my !== ticket.current) return;
      if (t) {
        recent.current = [t.appid, ...recent.current].slice(0, 12);
        setCur(t);
        setState("on");
        setCard(Date.now());
        return;
      }
    }
    if (my === ticket.current) setState("nosignal");
  };
  useEffect(() => {
    tune();
    return ()=>{ticket.current++;};
  }, []);
  // the channel card fades a few seconds after it's shown
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(iv);
  }, []);
  const surf = (d: number) => {
    setCh((c) => ((c - 1 + d + 99) % 99) + 1);
    uiSound("tab");
    tune();
  };
  const surfRef = useRef(surf);
  surfRef.current = surf;
  useImperativeHandle(ref, () => ({
    hints: [["◀ ▶", "CHANNEL"], ["X", paused ? "PLAY" : "PAUSE"], ["A", "STORE PAGE"], ["B", "EJECT"]],
    fire(b) {
      if (b === "left" || b === "right" || b === "up" || b === "down") return surf(b === "right" || b === "up" ? 1 : -1), true;
      if (b === "x") {
        const v = player.current?.querySelector("video");
        if (v) {
          if (v.paused) v.play().catch(() => {});
          else v.pause();
          setPaused(v.paused);
        }
        uiSound("select");
        return true;
      }
      if (b === "a" && cur) return openStorePage(cur.appid), true;
      return b !== "b";
    },
  }));
  const showCard = Date.now() - card < 3500 || state !== "on" || paused;
  return (
    <div ref={player} className="rw-tv-tr">
      {cur && <TrailerVideo key={cur.appid} appid={cur.appid} sound={!!s.sounds && s.tvVolume>0} loop={false} onEnded={()=>surfRef.current(1)} onNone={()=>{setCur(null);setState("nosignal");}} style={{width:"100%",height:"100%",objectFit:"contain"}}/>}
      {state === "tuning" && <div className="rw-tv-static" />}
      {state === "nosignal" && (
        <div className="rw-tp-empty">
          <div className="big">NO SIGNAL</div>CAN'T REACH STEAM'S TRAILERS RIGHT NOW · ◀ ▶ TO TRY AGAIN
        </div>
      )}
      <div className="rw-tv-ch" style={{ opacity: showCard ? 1 : 0 }}>
        CH {String(ch).padStart(2, "0")}
        {paused && <span style={{ marginLeft: 18 }}>❚❚ PAUSE</span>}
      </div>
      {cur && state === "on" && (
        <div className="rw-tv-info" style={{ opacity: showCard ? 1 : 0 }}>
          <div className="why">{cur.why}</div>
          <div className="nm">{cur.name}</div>
          {cur.blurb && <div className="bl">{cur.blurb}</div>}
        </div>
      )}
    </div>
  );
});

/**
 * The pages wear the same set as the card the TV shows while a page tape loads (osd.ts): the purple gradient with its
 * drifting bands, a blue title bar underlined in yellow with the clock in it, a yellow line under it, the page itself
 * in a bordered navy panel, and the controls in a row beneath.
 */
const CSS_CARD = `
.rw-tp.card{background:linear-gradient(180deg,${C.deep} 0%,${C.violet} 100%)}
.rw-tp.card .rw-tp-bands{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(180deg,rgba(255,255,255,.04) 0 14px,transparent 14px 40px);animation:rwtp-bands 2s linear infinite}
@keyframes rwtp-bands{from{background-position:0 0}to{background-position:0 40px}}
.rw-tp.card .rw-tp-in{padding:54px 30px 64px;gap:10px}
.rw-tp.card .rw-tp-head{display:block;border:0;padding:0;margin:0 0 2px}
.rw-tp.card .rw-tp-band{display:flex;align-items:center;gap:16px;height:58px;padding:0 18px;background:${C.blue};border-bottom:5px solid ${C.yellow}}
.rw-tp.card .rw-tp-title{font:700 36px/1 ${OSD};color:#fff;text-shadow:2px 2px 0 rgba(0,0,0,.35);letter-spacing:.04em}
.rw-tp.card .rw-tp-clock{margin-left:auto;font:700 22px ${OSD};color:#fff}
.rw-tp.card .rw-tp-sub{padding:8px 4px 0;color:${C.yellow};font:700 18px ${OSD};letter-spacing:.06em}
.rw-tp.card .rw-tp-body{background:rgba(10,10,60,.75);border:3px solid ${C.sky};padding:10px 12px}
.rw-tp.card .rw-tp-hints{bottom:20px;left:30px;right:30px;gap:16px;color:#fff;font:700 15px ${OSD};white-space:nowrap}
.rw-tp.card .rw-tp-hints b{background:none;color:${C.lav};padding:0;min-width:0;margin-right:10px}
.rw-tp.card .rw-tp-hints .t{color:#fff}
`;

const TITLES: Record<PageId, [string, string]> = {
  library: ["LIBRARY", "YOUR TAPE COLLECTION"],
  store: ["STORE", "NEW IN THIS WEEK"],
  friends: ["FRIENDS", "WHO'S ON THE LINE"],
  downloads: ["DOWNLOADS", "RECORDING IN PROGRESS"],
  screenshots: ["SCREENSHOTS", "SNAPSHOTS FROM YOUR GAMES"],
  settings: ["SETTINGS", "VCR SETUP"],
  power: ["POWER", "BEFORE YOU GO"],
  trailers: ["TRAILERS", "COMING SOON TO A TV NEAR YOU"],
  internet: ["INTERNET", "THE WORLD WIDE WEB"],
};

/** a page tape playing: the VHS dressing round whichever page it is */
export const TapePage = forwardRef<PageHandle, Props>(({ page, games, friends, user, onTv, ask }, ref) => {
  const inner = useRef<Inner>(null);
  const [, force] = useState(0);
  const [t0] = useState(() => Date.now());
  // the burst of static as the tape starts: gone after a moment (on a timer, not only the animation, which a browser
  // may hold while the page isn't being drawn)
  const [snow, setSnow] = useState(true);
  useEffect(() => {
    setSnow(true);
    const t = setTimeout(() => setSnow(false), 800);
    return () => clearTimeout(t);
  }, [page]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);
  useImperativeHandle(ref, () => ({
    fire(b) {
      const r = inner.current?.fire(b) ?? b !== "b";
      force((x) => x + 1); // its hints may have changed
      return r;
    },
  }));
  // the hints come from the page once it's mounted
  useEffect(() => force((x) => x + 1), [page]);
  const s = Math.floor((now - t0) / 1000);
  const counter = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const [title, sub] = TITLES[page];
  // the 90s browser and the trailers channel keep their own looks; every other page wears the loading card's set
  const card = page !== "internet" && page !== "trailers";
  return (
    <div className={"rw-tp" + (onTv ? " tv" : "") + (card ? " card" : "")} data-rw-tape-page={page}>
      <style>{CSS + CSS90 + CSS_CARD}</style>
      {card && <div className="rw-tp-bands" />}
      <div className={"rw-tp-in" + (page === "internet" ? " net" : "")}>
        {card && (
          <div className="rw-tp-head">
            <div className="rw-tp-band">
              <div className="rw-tp-title">{title}</div>
              <div className="rw-tp-clock">{new Date(now).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</div>
            </div>
            <div className="rw-tp-sub">{sub}</div>
          </div>
        )}
        {page === "library" && <Library ref={inner} games={games} ask={ask} />}
        {page === "store" && <Store ref={inner} ask={ask} />}
        {page === "friends" && <Friends ref={inner} friends={friends} user={user} />}
        {page === "downloads" && <Downloads ref={inner} />}
        {page === "screenshots" && <Screenshots ref={inner} games={games} />}
        {page === "settings" && <SettingsPage ref={inner} />}
        {page === "power" && <Power ref={inner} />}
        {page === "trailers" && <Trailers ref={inner} games={games} />}
        {page === "internet" && (
          <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
            <Internet ref={inner} ask={ask} />
          </div>
        )}
      </div>
      <div className="rw-tp-osd l">
        <span className="pl">PLAY ▶</span>
      </div>
      <div className="rw-tp-osd r">
        SP {counter}
      </div>
      <div className="rw-tp-hints">
        <span className="t">{card ? "▶" : "◼"} {title} TAPE</span>
        {[...(inner.current?.hints ?? [["B", "EJECT"]])].map(([k, v]) => (
          <span key={k + v}>
            <b>{k}</b>
            {v}
          </span>
        ))}
      </div>
      <div className="rw-tp-scan" />
      <div className="rw-tp-noise" />
      <div className="rw-tp-track" />
      <div className="rw-tp-vig" />
      {snow && <div className="rw-tp-static" />}
    </div>
  );
});
