// Paper Home: Steam's home laid out as on the Deck (top bar, Recent Games, title, What's New / Friends / Recommended
// tabs and their rows, button legend), rebuilt in paper. The Recent Games covers are cardboard cut-outs hanging on
// thin threads (mobile.ts). Proportions follow War at Home's fake Steam home (1280×800, Deck UI scale).
import { Navigation, Router } from "@decky/ui";
import {useThemeActive} from '../../../performance';
import {usePaperSteamButton} from '../steamMenuButton';
import { Img, useHome } from "../../../common";
import { ThemeRoot } from "../../../input";
import { openSteam } from "../../../library";
import { fmtTime, useBattery, useClock } from "../../../steam";
import { CSSProperties, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePaperLibrary, usePaperGameAction, type LiveGame } from "../library";
import { cue,warmSound } from "../paper/sound";
import { paperVars, torn } from "../paper/textures";
import { makeSketch } from "../paper/sketch";
import { DrawnArt, DRAWN_CSS } from "./drawn";
import { useSettings } from "../settings";
import { Battery, Books, Download, Gear, Help, House, People, Power, Search, Snapshot, Store, Tick, Wifi } from "./icons";
import { Backdrop, SHEET_H, SHEET_Y } from "./backdrop";
import { CARD_H, CARD_W, Mobile } from "./mobile";
import { CSS } from "./style";
import { PaperSteamMenu } from "./SteamMenu";
import { PageApi, PageId, PAGES_CSS, PaperPage } from "./Pages";


type Zone = "top" | "recent" | "tabs" | "sec";
const TABS = ["What's New", "Friends", "Recommended"] as const;
const RECENT_MAX = 12;
const TABS_Y = 533;
const SEC_Y = 594;
const DOCK = TABS_Y - 84; // how far the page slides up when focus leaves the covers

function steamNav(to: string) {
  try {
    switch (to) {
      case "library": return Navigation.NavigateToLibraryTab();
      case "store": return Navigation.NavigateToSteamWeb("https://store.steampowered.com/");
      case "friends": return Navigation.NavigateToChat();
      case "settings": return Navigation.Navigate("/settings");
      case "internet": return Navigation.Navigate("/settings/internet");
      case "search": return Navigation.Navigate("/search");
      default: if (to.startsWith("/")) Navigation.Navigate(to);
    }
  } catch (e) {
    console.error("[Paper Home] navigation failed", to, e);
  }
}
/** a picture tried from each of its addresses in turn (Steam's cache first, the CDN last); a name card if none load */
function Art({ srcs, name, className }: { srcs: string[]; name?: string; className?: string }) {
  return <Img srcs={srcs} rememberSource className={className} fallback={name ? <div className={`ph-noart ${className ?? ""}`}>{name}</div> : null} />;
}

// a hand-cut outline (percentages, so it holds when the card widens): straight-ish knife strokes, each corner
// nicked off at its own angle, one stroke that wandered a little
function knifeCut(seed: number, inset = 0): string {
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const j = (a: number) => a + (rnd() - 0.5) * a * 0.9;
  const i = inset;
  const n = () => (0.6 + rnd() * 1.6).toFixed(2);
  const pts = [
    [i + +n(), i], [50 + (rnd() - 0.5) * 20, i + rnd() * 0.5], [100 - i - +n(), i + rnd() * 0.4],
    [100 - i, i + +n()], [100 - i - rnd() * 0.6, 50 + (rnd() - 0.5) * 20], [100 - i, 100 - i - +n()],
    [100 - i - +n(), 100 - i], [50 + (rnd() - 0.5) * 20, 100 - i - rnd() * 0.7], [i + +n(), 100 - i],
    [i, 100 - i - +n()], [i + rnd() * 0.5, 50 + (rnd() - 0.5) * 20], [i, i + +n()],
  ];
  void j;
  return `polygon(${pts.map(([x, y]) => `${(+x).toFixed(2)}% ${(+y).toFixed(2)}%`).join(",")})`;
}

function ago(t: number): string {
  if (!t) return "Never played";
  const d = Date.now() / 1000 - t;
  if (d < 3600) return "Played just now";
  if (d < 86400) return `Played ${Math.round(d / 3600)} hours ago`;
  if (d < 86400 * 2) return "Played yesterday";
  if (d < 86400 * 30) return `Played ${Math.round(d / 86400)} days ago`;
  return `Played on ${new Date(t * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}
const hours = (m: number) => (m >= 60 ? `${(m / 60).toFixed(m < 600 ? 1 : 0)} hours played` : m > 0 ? `${m} minutes played` : "");

interface SecItem { key: string; node: (focused: boolean) => ReactNode; act: () => void; w: number }
interface Sec { title: string; items: SecItem[]; h: number }

export function PaperHome() {
  const api = useHome();
  const s = useSettings();
  const lib = usePaperLibrary();
  const openGame = usePaperGameAction();
  const reduceMotion = !api.settings.animations || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [zone, setZone] = useState<Zone>("recent");
  const [ri, setRi] = useState(0);
  const [ti, setTi] = useState(0);
  const [topI, setTopI] = useState(3);
  const [row, setRow] = useState(0);
  const [col, setCol] = useState<number[]>([]);
  const [fit, setFit] = useState({ s: 1, w: 1280, h: 800 });
  const batt = useBattery();
  const clock = fmtTime(useClock(), api.settings.clock24);
  const rowRef = useRef<HTMLDivElement>(null);
  const stageWrap = useRef<HTMLDivElement>(null);
  const mob = useRef<Mobile | null>(null);
  // a paper page (Library, Friends) laid over the home
  const [page, setPage] = useState<PageId | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [menuIndex, setMenuIndex] = useState<number | null>(null);
  const active=useThemeActive();
  const pageRef = useRef<PageApi>(null);
  const pageTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pageTimer.current), []);
  const openPage = (p: PageId) => {
    if (!s.pages) return steamNav({ library: "library", friends: "friends", downloads: "/downloads", settings: "settings", store: "store" }[p]);
    clearTimeout(pageTimer.current);
    setLeaving(false);
    setPage(p);
    cue("drop");
  };
  const closePage = () => {
    cue("back");
    if (reduceMotion) { setPage(null); return; }
    setLeaving(true);
    clearTimeout(pageTimer.current);
    pageTimer.current = setTimeout(() => {
      setPage(null);
      setLeaving(false);
    }, 380);
  };
  const vars = useMemo(() => paperVars(), []);
  // 1280×800 scaled to the window
  useLayoutEffect(() => {
    const el = stageWrap.current;
    if (!el) return;
    const win = el.ownerDocument.defaultView ?? window;
    const f = () => {
      const r = el.getBoundingClientRect();
      // fit 1280×800 inside the window, then let the table (and the strips) run on to every edge
      const W = r.width || win.innerWidth;
      const H = r.height || win.innerHeight;
      const k = Math.min(W / 1280, H / 800);
      setFit({ s: k, w: Math.max(1280, W / k), h: Math.max(800, H / k) });
    };
    f();
    const observer = new ResizeObserver(f);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const recent = useMemo(() => lib.recent.slice(0, RECENT_MAX), [lib.recent]);
  const shown = recent;
  const nCards = shown.length + 1; // + the Library card
  const sel = Math.min(ri, nCards - 1);
  const selGame: LiveGame | undefined = shown[sel];

  // the mobile: made once, re-bound when the cards change
  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    if (!mob.current) {
      mob.current = new Mobile(el, { swing: reduceMotion ? 0 : s.swing / 100, breeze: !reduceMotion && s.breeze, intro: !reduceMotion, onLanded: () => cue("drop") });
    } else mob.current.bind();
    mob.current.setSelected(sel);
  }, [shown.map((g) => g.appid).join(",")]);
  useEffect(() => () => { mob.current?.dispose(); mob.current = null; }, []);
  useEffect(() => mob.current?.setSelected(sel), [sel]);
  useEffect(() => mob.current?.setOpts({ swing: reduceMotion ? 0 : s.swing / 100, breeze: !reduceMotion && s.breeze }), [s.swing, s.breeze, reduceMotion]);

  // ── the tabs' rows
  const sections: Sec[] = useMemo(() => {
    const out: Sec[] = [];
    const ev = (g: LiveGame, kind: string): SecItem => ({
      key: `ev-${kind}-${g.appid}`,
      w: 300,
      act: () => openGame(g),
      node: (f) => (
        <div className={`ph-pc ph-ev${f ? " f" : ""}`}>
          <div className="pr"><Art srcs={[...g.l, ...g.h, ...g.p]} name={g.name} /><div className="grain" /></div>
          <div className="k">{kind}</div>
          <div className="h">{g.name}</div>
          <div className="n">{g.last ? ago(g.last) : hours(g.mins) || "In your library"}</div>
        </div>
      ),
    });
    const cv = (g: LiveGame, kind: string): SecItem => ({
      key: `cv-${kind}-${g.appid}`,
      w: 150,
      act: () => openGame(g),
      node: (f) => (
        <div className={`ph-pc ph-cv${f ? " f" : ""}`}>
          <div className="pr"><Art srcs={g.p} name={g.name} /><div className="grain" /></div>
          {g.deck === 3 && <div className="badge"><Tick /></div>}
        </div>
      ),
    });
    const libItem: SecItem = {
      key: "go-lib",
      w: 150,
      act: () => openPage("library"),
      node: (f) => (
        <div className={`ph-pc ph-cv${f ? " f" : ""}`}>
          <div className="pr" style={{ display: "grid", placeItems: "center", background: "none", boxShadow: "none" }}>
            <div style={{ textAlign: "center", fontWeight: 600, letterSpacing: ".14em", textTransform: "uppercase", fontSize: 14 }}>
              <Books />
              <div style={{ marginTop: 8 }}>Go to Library</div>
            </div>
          </div>
        </div>
      ),
    };
    if (TABS[ti] === "What's New") {
      const played = lib.games.filter((g) => g.last > 0).slice(0, 8);
      out.push({ title: "Recently Played", items: played.map((g) => ev(g, "Recently played")), h: 360 });
      const next = lib.games.filter((g) => g.installed && !g.last).slice(0, 10);
      if (next.length) out.push({ title: "Play Next", items: [...next.map((g) => cv(g, "next")), libItem], h: 290 });
    } else if (TABS[ti] === "Friends") {
      const fr = lib.friends.slice(0, 18);
      const cards: SecItem[] = fr.map((f, i) => ({
        key: `fr-${i}-${f.name}`,
        w: 290,
        act: () => steamNav("friends"),
        node: (fo) => (
          <div className={`ph-pc ph-fr${fo ? " f" : ""}`}>
            <div className="ph-pfp">{f.avatar ? <img src={f.avatar} /> : f.name.slice(0, 1).toUpperCase()}</div>
            <div style={{ minWidth: 0 }}>
              <b>{f.name}</b>
              <i>{f.game ? `Playing ${f.game}` : "Online"}</i>
            </div>
          </div>
        ),
      }));
      const playing = cards.filter((_, i) => fr[i].game);
      const online = cards.filter((_, i) => !fr[i].game);
      const all: SecItem = {
        key: "fr-all",
        w: 200,
        act: () => openPage("friends"),
        node: (f) => <div className={`ph-pc ph-note${f ? " f" : ""}`} style={{ width: 200, justifyContent: "center", fontStyle: "normal", fontWeight: 600, letterSpacing: ".12em", textTransform: "uppercase", fontSize: 15 }}>All Friends ›</div>,
      };
      if (playing.length) out.push({ title: "Playing Now", items: online.length ? playing : [...playing, all], h: 170 });
      if (online.length) out.push({ title: "Online", items: [...online, all], h: 170 });
      if (!out.length)
        out.push({
          title: "Friends",
          h: 170,
          items: [{ key: "fr-none", w: 560, act: () => openPage("friends"), node: (f) => <div className={`ph-pc ph-note${f ? " f" : ""}`}>No friends online right now. Open Friends &amp; Chat.</div> }],
        });
    } else {
      // from your own shelf: installed but resting, then the ones you've played most
      const rest = lib.games.filter((g) => g.installed && g.last > 0).slice(RECENT_MAX, RECENT_MAX + 10);
      const most = [...lib.games].sort((a, b) => b.mins - a.mins).slice(0, 10);
      if (rest.length) out.push({ title: "Waiting on Your Shelf", items: rest.map((g) => cv(g, "rest")), h: 290 });
      out.push({ title: "Your Most Played", items: [...most.map((g) => cv(g, "most")), libItem], h: 290 });
    }
    return out;
  }, [lib, ti]);

  const secTop = (r: number) => SEC_Y + sections.slice(0, r).reduce((a, x) => a + x.h, 0);
  const dock = zone === "recent" || zone === "top" ? 0 : zone === "tabs" ? DOCK : Math.max(DOCK, secTop(row) + sections[row].h - 724);

  // ── input
  const zoneRef = useRef({ zone, ri: sel, ti, topI, row, col, sections, nCards, shown });
  zoneRef.current = { zone, ri: sel, ti, topI, row, col, sections, nCards, shown };

  const TOPS = ["search", "internet", "settings", "clock", "help"];
  const activateTop = (i: number) => {
    const k = TOPS[i];
    cue("select");
    if (k === "search") steamNav("search");
    else if (k === "internet") steamNav("internet");
    else if (k === "settings") openPage("settings");
    else if (k === "clock") steamNav("settings");
    else steamNav("/steamos-manual");
  };

  const activateRecent = (i: number) => {
    const z = zoneRef.current;
    mob.current?.pluck(i, 1);
    cue("select");
    const g = z.shown[i];
    if (g) openGame(g);
    else openPage("library");
  };

  const running=(Router as any)?.MainRunningApp;
  const runningGame=running?.appid?{appid:Number(running.appid),name:String(running.display_name??running.strDisplayName??'Game'),art:api.library.byId.get(Number(running.appid))?.art.landscape}:undefined;
  const menuItems:{label:string;icon:ReactNode;action:()=>void}[] = [
    ...(runningGame?[
      {label:'Resume Game',icon:<House/>,action:()=>{const nav=Navigation as any;if(typeof nav.NavigateToRunningApp==='function')nav.NavigateToRunningApp(true);else (Router as any)?.NavigateToRunningApp?.(true);}},
      {label:'Exit Game',icon:<Power/>,action:()=>{(globalThis as any).SteamClient?.Apps?.TerminateApp?.(String(runningGame.appid),false);}},
    ]:[]),
    { label: "Home", icon: <House />, action: () => { if (page && !leaving) closePage(); } },
    { label: "Library", icon: <Books />, action: () => openPage("library") },
    { label: "Store", icon: <Store />, action: () => openPage("store") },
    { label: "Media", icon: <Snapshot />, action: () => openSteam("media") },
    { label: "Downloads", icon: <Download />, action: () => openPage("downloads") },
    { label: "Friends & Chat", icon: <People />, action: () => openPage("friends") },
    { label: "Settings", icon: <Gear />, action: () => openPage("settings") },
    { label: "Power", icon: <Power />, action: () => Navigation.OpenPowerMenu() },
    { label: "Native Steam menu", icon: <House />, action: () => showNativeMenu() },
  ];
  const toggleMenu = () => {
    cue(menuIndex === null ? "drop" : "back");
    setMenuIndex(menuIndex === null ? 0 : null);
  };
  const showNativeMenu=usePaperSteamButton(toggleMenu,active&&!api.busy);
  useEffect(()=>{if(!active||!s.paperMenu)setMenuIndex(null);},[active,s.paperMenu]);
  const selectMenuItem = (index: number) => {
    const item=menuItems[index];
    setMenuIndex(null);
    cue("select");
    item.action();
  };

  const pageNow = useRef<{ page: PageId | null; leaving: boolean }>({ page: null, leaving: false });
  pageNow.current = { page, leaving };
  const press = (btn: string) => {
    warmSound();
    // a page lying over the home takes every button; B on its first level lifts it off
    if (pageNow.current.page) {
      if (pageNow.current.leaving) return;
      if (pageRef.current?.press(btn) === "close") closePage();
      return;
    }
    const z = zoneRef.current;
    const secRow = z.sections[z.row];
    const ci = z.col[z.row] ?? 0;
    const setColAt = (r: number, v: number) => setCol((c) => { const n = [...c]; n[r] = v; return n; });
    mob.current?.wake();
    switch (btn) {
      case "l1":
      case "r1": {
        const n = (z.ti + (btn === "r1" ? 1 : TABS.length - 1)) % TABS.length;
        setTi(n);
        setRow(0);
        setCol([]);
        if (z.zone === "sec") setZone("tabs");
        cue("tab");
        return;
      }
      case "b":
        if (z.zone !== "recent") {
          setZone("recent");
          cue("back");
        } else if (z.ri > 0) {
          setRi(0);
          cue("back");
        }
        return;
      case "a":
        if (z.zone === "recent") return activateRecent(z.ri);
        if (z.zone === "top") return activateTop(z.topI);
        if (z.zone === "tabs") {
          setZone("sec");
          setRow(0);
          cue("tab");
          return;
        }
        if (z.zone === "sec" && secRow?.items[ci]) {
          cue("select");
          secRow.items[ci].act();
        }
        return;
    }
    if (z.zone === "recent") {
      if (btn === "left" && z.ri > 0) { setRi(z.ri - 1); cue("move", -0.3); }
      else if (btn === "right" && z.ri < z.nCards - 1) { setRi(z.ri + 1); cue("move", 0.3); }
      else if (btn === "up") { setZone("top"); cue("move"); }
      else if (btn === "down") { setZone("tabs"); cue("move"); }
    } else if (z.zone === "top") {
      if (btn === "left" && z.topI > 0) setTopI(z.topI - 1);
      else if (btn === "right" && z.topI < TOPS.length - 1) setTopI(z.topI + 1);
      else if (btn === "down") setZone("recent");
      else return;
      cue("move");
    } else if (z.zone === "tabs") {
      if (btn === "left" || btn === "right") {
        const n = (z.ti + (btn === "right" ? 1 : TABS.length - 1)) % TABS.length;
        setTi(n);
        setRow(0);
        setCol([]);
        cue("tab");
      } else if (btn === "up") { setZone("recent"); cue("move"); }
      else if (btn === "down" && z.sections.length) { setZone("sec"); setRow(0); cue("move"); }
    } else if (z.zone === "sec") {
      if (btn === "left" && ci > 0) { setColAt(z.row, ci - 1); cue("move", -0.2); }
      else if (btn === "right" && secRow && ci < secRow.items.length - 1) { setColAt(z.row, ci + 1); cue("move", 0.2); }
      else if (btn === "up") {
        if (z.row > 0) setRow(z.row - 1);
        else setZone("tabs");
        cue("move");
      } else if (btn === "down" && z.row < z.sections.length - 1) { setRow(z.row + 1); cue("move"); }
    }
  };

  // torn outlines, fixed per element; the strips and the hero sheet run past both screen edges, whatever the width
  const stripW = Math.ceil(fit.w) + 12;
  const sheetW = Math.ceil(fit.w) + 24;
  const clips = useMemo(
    () => ({
      top: torn(stripW, 80, 3, { bottom: 11 }),
      foot: torn(stripW, 76, 9, { top: 9 }),
      hero: torn(sheetW, SHEET_H, 5, { bottom: 14 }),
      rgl: torn(220, 38, 12, { right: 6, left: 3 }),
      title: torn(260, 34, 17, { right: 6 }),
    }),
    [stripW, sheetW],
  );

  // the hero sheets: once the pick has rested a moment (and its picture has loaded), a new sheet is lowered in
  const sheetRef = useRef<HTMLDivElement>(null);
  const back = useRef<Backdrop | null>(null);
  const [sheets, setSheets] = useState<{ k: string; g?: LiveGame; url: string; sk?: string | null; ar?: number }[]>([]);
  // how a new background arrives: drawn in over the old one (default), or the old sheet peeled off
  const drawMode = s.heroDraw && !reduceMotion;
  const drawRef = useRef(drawMode);
  drawRef.current = drawMode;
  useEffect(() => {
    const g = selGame;
    const url = s.heroPrint && g ? g.h[0] ?? g.l[0] ?? "" : "";
    let done = false;
    const add = (sk?: string | null, ar?: number) => {
      if (done) return;
      done = true;
      const k = `${g?.appid ?? "lib"}-${Date.now()}`;
      setSheets((list) => {
        const top = list[list.length - 1];
        if (top && top.g?.appid === g?.appid && top.url === url) return list;
        // drawing over: the covered sheets below the last three can go at once
        const keep = reduceMotion ? [] : drawRef.current ? list.slice(-3) : list;
        return [...keep, { k, g, url, sk, ar }];
      });
      // once it's drawn, the sheets under it are gone
      if (drawRef.current)
        prune = setTimeout(() => setSheets((list) => {
          const i = list.findIndex((x) => x.k === k);
          return i > 0 ? list.slice(i) : list;
        }), 1700);
    };
    let image: HTMLImageElement | undefined;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    let prune: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(() => {
      if (!url || reduceMotion) return add();
      const im = image = new Image();
      if (drawRef.current) im.crossOrigin = "anonymous";
      im.onload = () => add(drawRef.current ? makeSketch(url, im) : undefined, im.naturalHeight / Math.max(1, im.naturalWidth));
      im.onerror = () => add();
      im.src = url;
      fallback = setTimeout(() => add(), 900);
    }, sheets.length ? 260 : 0);
    return () => {
      done = true;
      clearTimeout(t);
      clearTimeout(fallback);
      clearTimeout(prune);
      if (image) image.onload = image.onerror = null;
    };
  }, [selGame, s.heroPrint, drawMode, reduceMotion]);
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    if (!back.current) {
      back.current = new Backdrop(el, {
        gone: (k) => setSheets((list) => list.filter((x) => x.k !== k)),
        peel: () => cue("back"),
      });
    } else back.current.bind();
  }, [sheets.map((x) => x.k).join(",")]);
  useLayoutEffect(() => back.current?.setWidth(sheetW), [sheetW, sheets.length > 0]);
  useEffect(() => () => { back.current?.dispose(); back.current = null; }, []);

  const stageStyle: CSSProperties = { ...(vars as any), width: fit.w, height: fit.h, transform: `scale(${fit.s})` };
  const ox = (fit.w - 1280) / 2;
  const tilesFor = (r: number) => {
    const sec = sections[r];
    const ci = Math.min(col[r] ?? 0, sec.items.length - 1);
    // keep the focused card on screen: slide the strip once it would leave the right edge
    let x = 0;
    for (let i = 0; i < ci; i++) x += sec.items[i].w + 20;
    const w = sec.items[ci]?.w ?? 0;
    const shift = Math.max(0, x + w + 36 + 40 - 1280 + (ci < sec.items.length - 1 ? 120 : 0));
    return { ci, shift };
  };

  return (
    <ThemeRoot onInput={({btn}) => {
      if (api.busy) return false;
      if (btn === "menu") { toggleMenu(); return true; }
      if (menuIndex !== null) {
        if (btn === "b") toggleMenu();
        if (btn === "a") selectMenuItem(menuIndex);
        if (btn === "up" || btn === "down") {
                setMenuIndex(Math.max(0, Math.min(menuIndex + (btn === "up" ? -1 : 1), menuItems.length - 1)));
        }
        return true;
      }
      if (btn === "y") { api.openSettings(); return true; }
      if (!["up", "down", "left", "right", "l1", "r1", "a", "b"].includes(btn)) return false;
      press(btn);
      return true;
    }}>
    <div data-ph-root="" data-paper-motion={!reduceMotion} style={{ position: "absolute", inset: 0, background: "#7d5b38", overflow: "hidden" }}>
      <style>{CSS + PAGES_CSS + DRAWN_CSS + '[data-paper-motion="false"] *{animation:none!important;transition:none!important}'}</style>
      <div ref={stageWrap} style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: fit.w * fit.s, height: fit.h * fit.s, position: "relative", overflow: "hidden" }}>
          <div className="ph-stage" style={stageStyle}>
            <div className="ph-page" style={{ left: ox, transform: `translate3d(0,${-dock}px,0)` }}>
              {/* the hero sheets: a pile on the table, newest at the bottom; the ones above it peel away */}
              <div ref={sheetRef} className="ph-sheets" style={{ ["--sw" as any]: `${sheetW}px`, ["--pad" as any]: `${ox + 12 + 22}px` }}>
                {drawMode && sheets.map((sh) => (
                  <div key={sh.k} className="ph-sheet ph-dsheet" style={{ left: -ox - 12, top: SHEET_Y }}>
                    <div className="ph-sc ph-hero">
                      <div className="sheet draw" style={{ clipPath: clips.hero }}>
                        <div className="pbase" />
                        {sh.url && <DrawnArt id={sh.k} W={sheetW} H={SHEET_H} sketch={sh.sk} art={sh.url} ar={sh.ar ?? 0.34} seed={(sh.g?.appid ?? 7) % 997} />}
                        <div className="veil" />
                        <div className="ph-title">{sh.g ? sh.g.name : "Your Library"}</div>
                        <div className="ph-sub">
                          {sh.g ? (
                            <>
                              <span>{sh.g.last ? "Last played" : "Not played yet"}</span>
                              {sh.g.last > 0 && <i>{ago(sh.g.last).replace(/^Played /, "")}</i>}
                              {sh.g.mins > 0 && <i>· {hours(sh.g.mins)}</i>}
                              {!sh.g.installed && <span className="ph-stamp">Not installed</span>}
                            </>
                          ) : (
                            <span>{lib.games.length} games</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                {!drawMode && [...sheets].reverse().map((sh) => {
                  const face = (
                    <div className="sheet" style={{ clipPath: clips.hero }}>
                      {sh.url && <div className="print" style={{ backgroundImage: `url("${sh.url}")` }} />}
                          <div className="veil" />
                          <div className="ph-title">{sh.g ? sh.g.name : "Your Library"}</div>
                          <div className="ph-sub">
                            {sh.g ? (
                              <>
                                <span>{sh.g.last ? "Last played" : "Not played yet"}</span>
                                {sh.g.last > 0 && <i>{ago(sh.g.last).replace(/^Played /, "")}</i>}
                                {sh.g.mins > 0 && <i>· {hours(sh.g.mins)}</i>}
                                {!sh.g.installed && <span className="ph-stamp">Not installed</span>}
                              </>
                            ) : (
                              <span>{lib.games.length} games</span>
                            )}
                          </div>
                    </div>
                  );
                  return (
                    <div key={sh.k} className="ph-sheet" data-sheet={sh.k} style={{ left: -ox - 12, top: SHEET_Y }}>
                      {/* the peel stays inside the sheet's own bounds (room right and below for its shadow) */}
                      <div className="ph-sclip">
                      <div className="ph-sframe" data-s-frame="">
                        <div className="ph-shalf flat">
                          <div className="ph-sc ph-hero" data-s-flat="">{face}</div>
                        </div>
                        <div className="ph-shalf flap fsh" data-s-fsh="">
                          <div className="ph-sc" data-s-fshc="">
                            <div className="ph-ssilw"><div className="ph-ssil" style={{ clipPath: clips.hero }} /></div>
                          </div>
                        </div>
                        <div className="ph-sshade" data-s-shade="" />
                        <div className="ph-shalf flap" data-s-flap="">
                          <div className="ph-sc" data-s-flapc="">
                            <div className="ph-sback" style={{ clipPath: clips.hero }}>
                              <div className="curl" data-s-curl="" />
                              <div className="dim" data-s-dim="" />
                            </div>
                            <div className="ph-sfront" data-s-front="">{face}</div>
                          </div>
                        </div>
                      </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="ph-label" style={{ left: 30, top: 84, clipPath: clips.rgl, transform: "rotate(-1.2deg)", zIndex: 3 }}>Recent Games</div>

  {/* the top strip stays put while the page docks; the covers' threads run up under it */}
            <div className="ph-top" style={{ left: -ox - 6, width: fit.w + 12, transform: `translate3d(0,${dock}px,0)` }}>
              <div className="s" style={{ clipPath: clips.top }} />
              <div className="ph-who" style={{ left: 30 + ox }}>
                <div className="ph-pfp">{lib.user.avatar ? <img src={lib.user.avatar} /> : lib.user.name.slice(0, 1).toUpperCase()}</div>
                {lib.user.name}
              </div>
              <div className="ph-tb" style={{ right: 22 + ox }}>
                <span className={`ph-ti${zone === "top" && topI === 0 ? " f" : ""}`} onClick={() => activateTop(0)}><Search /></span>
                <span className={`ph-ti${zone === "top" && topI === 1 ? " f" : ""}`} onClick={() => activateTop(1)}><Wifi /></span>
                <span className={`ph-ti${zone === "top" && topI === 2 ? " f" : ""}`} onClick={() => activateTop(2)}>
                  {batt ? <>{Math.round(batt.level * 100)}%<Battery level={batt.level} charging={batt.charging} /></> : <Battery level={1} charging={true} />}
                </span>
                <span className={`ph-ti${zone === "top" && topI === 3 ? " f" : ""}`} onClick={() => activateTop(3)} style={{ fontVariantNumeric: "tabular-nums" }}>{clock}</span>
                <span className={`ph-ti${zone === "top" && topI === 4 ? " f" : ""}`} onClick={() => activateTop(4)}><Help /></span>
              </div>
            </div>

              {/* the covers on their threads */}
              <div ref={rowRef} className={`ph-row${zone === "recent" ? " focus" : ""}`} style={{ zIndex: 4 }}>
                {shown.map((g, i) => (
                  <div key={g.appid} data-hang="" data-widen="" className={`ph-hang${i === sel ? " sel" : ""}`}>
                    <div className="ph-thread" data-thread="" />
                    <div
                      className="ph-card"
                      data-card=""
                      role="button"
                      aria-label={g.name}
                      onClick={() => {
                        setZone("recent");
                        if (i === sel) activateRecent(i);
                        else {
                          setRi(i);
                          cue("move");
                        }
                      }}
                    >
                      <div className="edge" style={{ clipPath: knifeCut(g.appid % 997) }} />
                      <div className="board" style={{ clipPath: knifeCut(g.appid % 997) }}>
                        <div className="face" style={{ clipPath: knifeCut((g.appid % 997) + 7, 0.4) }}>
                          <Art className="tall" srcs={g.p} name={g.name} />
                          <Art className="wide" srcs={[...g.l, ...g.h]} name={g.name} />
                          <div className="grain" />
                        </div>
                        <div className="sheen" />
                        <div className="shade" data-shade="" />
                      </div>
                      <div className="ph-eyelet" />
                    </div>
                  </div>
                ))}
                <div key="lib" data-hang="" className={`ph-hang${sel === shown.length ? " sel" : ""}`}>
                  <div className="ph-thread" data-thread="" />
                  <div
                    className="ph-card"
                    data-card=""
                    role="button"
                    aria-label="Library"
                    onClick={() => {
                      setZone("recent");
                      if (sel === shown.length) activateRecent(sel);
                      else setRi(shown.length);
                    }}
                  >
                    <div className="edge" style={{ clipPath: knifeCut(11) }} />
                    <div className="board" style={{ clipPath: knifeCut(11) }}>
                      <div className="face" style={{ clipPath: knifeCut(18, 0.4) }}>
                        <div className="ph-libtile" style={{ width: CARD_W - 12, height: CARD_H - 12 }}>
                          <Books />
                          <span>Library</span>
                        </div>
                        <div className="grain" />
                      </div>
                      <div className="sheen" />
                      <div className="shade" data-shade="" />
                    </div>
                    <div className="ph-eyelet" />
                  </div>
                </div>
              </div>

              <div className="ph-tabs" style={{ top: TABS_Y }}>
                <span className="ph-bump">L1</span>
                {TABS.map((t, i) => (
                  <div
                    key={t}
                    className={`ph-tab${i === ti ? " on" : ""}${zone === "tabs" && i === ti ? " f" : ""}`}
                    onClick={() => {
                      setTi(i);
                      setRow(0);
                      setCol([]);
                      setZone("tabs");
                      cue("tab");
                    }}
                  >
                    {t}
                  </div>
                ))}
                <span className="ph-bump">R1</span>
              </div>

              {sections.map((sec, r) => {
                const { ci, shift } = tilesFor(r);
                return (
                  <div key={`${ti}-${sec.title}`} className="ph-sec" style={{ top: secTop(r) }}>
                    <div className="ph-label" style={{ clipPath: clips.title }}>{sec.title}</div>
                    <div className="ph-strip">
                      <div className="in" style={{ transform: `translate3d(${-shift}px,0,0)` }}>
                        {sec.items.map((it, i) => (
                          <div
                            key={it.key}
                            style={{ flex: "none" }}
                            onClick={() => {
                              setZone("sec");
                              setRow(r);
                              setCol((c) => { const n = [...c]; n[r] = i; return n; });
                              if (zone === "sec" && row === r && ci === i) it.act();
                            }}
                          >
                            {it.node(zone === "sec" && row === r && ci === i)}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {page && (
              <div data-paper-page={page} className={leaving ? "ph-pgout" : undefined}>
                <PaperPage key={page} ref={pageRef} id={page} lib={lib} w={fit.w} h={fit.h} ox={ox} />
              </div>
            )}

            <div className="ph-foot">
              <div className="s" style={{ clipPath: clips.foot }} />
              <div className="ph-fl" style={{ left: 42 + ox, right: 42 + ox }}>
                <button type="button" aria-label="Steam menu" aria-expanded={menuIndex !== null} onClick={toggleMenu}><b className="ph-g st">STEAM</b>Menu</button>
                <button type="button" aria-label="Quick Access" onClick={() => Navigation.OpenQuickAccessMenu()}><b className="ph-g st">···</b>Quick Access</button>
                <span className="sp" />
                <button type="button" onClick={api.openSettings}><b className="ph-g st">Y</b>Options</button>
                <span><b className="ph-g st">L1 R1</b>Tabs</span>
                <span><b className="ph-g a">A</b>{page ? "Open" : "Select"}</span>
                <button type="button" aria-label={page ? "Back to Paper Home" : "Back"} onClick={() => press("b")}><b className="ph-g b">B</b>{page ? "Home" : "Back"}</button>
              </div>
            </div>
            {menuIndex !== null && (
              <PaperSteamMenu height={fit.h} game={runningGame} items={menuItems} selected={menuIndex} onSelect={selectMenuItem} onClose={toggleMenu} />
            )}
          </div>
        </div>
      </div>
    </div>
    </ThemeRoot>
  );
}
