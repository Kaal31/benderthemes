// The other pages: Library and Friends, made of the same paper as the home. A page is a big sheet of board laid down
// over the home (it drops in from above and settles); B lifts it off again. The home stays underneath, untouched.
//
// Library: tabs (All Games, Installed, Great on Deck, Recent, Favorites when there are any, Collections), a grid of
// cardboard covers that scrolls with the focus (only the rows near the screen are drawn, so big libraries stay quick).
// Collections opens a collection's own grid; B steps back out of it.
// Friends: who's playing and who's online; A opens Steam's chat.
// Downloads: Steam's queue live, each game a paper slip with a kraft progress strip; A pauses or resumes it.
// Settings: Steam's settings sections as cards (A opens Steam's own), and Paper Home's own settings, changed in place.
// Store: the store's shelves as cards; A opens them in Steam's browser.
import { Navigation } from "@decky/ui";
import { forwardRef, ReactNode, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { usePaperGameAction, type LiveGame, type LiveLibrary } from "../library";
import { cue } from "../paper/sound";
import { torn } from "../paper/textures";
import { Books, Download, Gear, People, Store, Tick } from "./icons";
import { downloadLine, fmtBytes, pauseDownload, resumeDownload, useDownloads } from "../downloads";
import { updateSettings, useSettings } from "../settings";

export type PageId = "library" | "friends" | "downloads" | "settings" | "store";
export interface PageApi {
  /** a button: true if the page used it ("close" when it wants to be lifted off) */
  press(btn: string): boolean | "close";
}

const COLS = 7;
const CW = 150;
const CH = 221;
const GX = 22;
const GY = 46; // room under each cover for its name tag
const GRID_TOP = 156;
const LEGEND = 88; // the button legend along the bottom
const RH = CH + GY;

const nav = (to: string) => {
  try {
    Navigation.Navigate(to);
  } catch (e) {
    console.error("[Paper Home]", e);
  }
};
const web = (url: string) => {
  try {
    Navigation.NavigateToSteamWeb(url);
  } catch (e) {
    console.error("[Paper Home]", e);
  }
};
const openChat = () => {
  try {
    Navigation.NavigateToChat();
  } catch (e) {
    console.error("[Paper Home]", e);
  }
};

function Art({ srcs, name }: { srcs: string[]; name: string }) {
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [srcs.join("|")]);
  if (i >= srcs.length) return <div className="ph-noart">{name}</div>;
  return <img src={srcs[i]} draggable={false} loading="lazy" onError={() => setI(i + 1)} />;
}

interface Tile {
  key: string;
  node: (f: boolean) => ReactNode;
  label: string;
  act: () => void;
}

/** a plain paper card: icon, name, a line under it, and a value on the right (settings) */
const card = (key: string, ic: ReactNode, name: string, line: string, act: () => void, value?: string): Tile => ({
  key,
  label: name,
  act,
  node: (f) => (
    <div className={`ph-pc ph-opt${f ? " f" : ""}`}>
      <div className="ic">{ic}</div>
      <div className="tx">
        <b>{name}</b>
        <i>{line}</i>
      </div>
      {value != null && <span className="val">{value}</span>}
    </div>
  ),
});

// Steam's settings sections (Steam opens its own page for each)
const STEAM_SETTINGS: [string, string, string, string][] = [
  ["all", "All Settings", "Everything in Steam's settings", "/settings"],
  ["internet", "Internet", "Wi-Fi and network", "/settings/internet"],
  ["bluetooth", "Bluetooth", "Pair headphones and pads", "/settings/bluetooth"],
  ["display", "Display", "Brightness, scaling, night mode", "/settings/display"],
  ["audio", "Audio", "Output, input, volume", "/settings/audio"],
  ["controller", "Controller", "Layouts and calibration", "/settings/controller"],
  ["keyboard", "Keyboard", "On-screen keyboard", "/settings/keyboard"],
  ["notifications", "Notifications", "What pops up, and when", "/settings/notifications"],
  ["storage", "Storage", "Drives and space", "/settings/storage"],
  ["system", "System", "Updates, about, power", "/settings/system"],
  ["security", "Security", "Lock screen and PIN", "/settings/security"],
  ["cloud", "Cloud", "Steam Cloud saves", "/settings/cloud"],
];
const STORE: [string, string, string, string][] = [
  ["home", "Featured", "The store's front page", "https://store.steampowered.com/"],
  ["wish", "Wishlist", "Games you're keeping an eye on", "https://store.steampowered.com/wishlist/"],
  ["specials", "Specials", "What's on sale", "https://store.steampowered.com/specials"],
  ["new", "New & Noteworthy", "Just out", "https://store.steampowered.com/explore/new/"],
  ["top", "Top Sellers", "What everyone's buying", "https://store.steampowered.com/search/?filter=topsellers"],
  ["deck", "Great on Deck", "Verified for Steam Deck", "https://store.steampowered.com/greatondeck"],
  ["free", "Free to Play", "No price tag", "https://store.steampowered.com/genre/Free%20to%20Play/"],
  ["points", "Points Shop", "Spend your Steam points", "https://store.steampowered.com/points/shop/"],
  ["cart", "Cart", "What you're about to buy", "https://store.steampowered.com/cart/"],
];
const onOff = (v: boolean) => (v ? "On" : "Off");

interface Tab {
  id: string;
  name: string;
}

export const PaperPage = forwardRef<PageApi, { id: PageId; lib: LiveLibrary; w: number; h: number; ox: number }>(function PaperPage({ id, lib, w, h, ox }, ref) {
  const openGame = usePaperGameAction();
  const [tab, setTab] = useState(0);
  const [zone, setZone] = useState<"tabs" | "grid">("grid");
  const [fi, setFi] = useState(0);
  const [coll, setColl] = useState<string | null>(null); // an open collection
  const [in_, setIn] = useState(false);
  useEffect(() => {
    // laid in on the next beat (after the first paint, so the drop animates)
    const t = setTimeout(() => setIn(true), 30);
    return () => clearTimeout(t);
  }, []);

  const favorites = lib.collections.find((c) => c.id === "favorite");
  const userColls = lib.collections.filter((c) => c.id !== "favorite" && c.ids.length);
  const tabs: Tab[] = useMemo(() => {
    if (id === "friends") return [{ id: "all", name: "All Online" }, { id: "playing", name: "Playing" }];
    if (id === "downloads") return [{ id: "all", name: "Queue" }, { id: "done", name: "Completed" }];
    if (id === "settings") return [{ id: "all", name: "Steam" }, { id: "paper", name: "Paper Home" }];
    if (id === "store") return [{ id: "all", name: "Store" }];
    const t: Tab[] = [];
    if (favorites?.ids.length) t.push({ id: "fav", name: "Favorites" });
    t.push({ id: "all", name: "All Games" }, { id: "inst", name: "Installed" }, { id: "deck", name: "Great on Deck" }, { id: "recent", name: "Recent" });
    if (userColls.length) t.push({ id: "colls", name: "Collections" });
    return t;
  }, [id, lib]);
  // start on All Games (Favorites, when there is one, sits to its left)
  useEffect(() => setTab(Math.max(0, tabs.findIndex((t) => t.id === "all"))), [id]);
  const tabId = tabs[Math.min(tab, tabs.length - 1)]?.id ?? "all";

  const byId = useMemo(() => new Map(lib.games.map((g) => [g.appid, g])), [lib]);
  const cover = (g: LiveGame): Tile => ({
    key: `g${g.appid}`,
    label: g.name,
    act: () => openGame(g),
    node: (f) => (
      <div className={`ph-pc ph-cv${f ? " f" : ""}${g.installed ? "" : " off"}`}>
        <div className="pr">
          <Art srcs={g.p} name={g.name} />
          <div className="grain" />
        </div>
        {g.deck === 3 && <div className="badge"><Tick /></div>}
      </div>
    ),
  });

  const st = useSettings();
  const dls = useDownloads();
  const nameOf = (appid: number) => {
    const g = byId.get(appid);
    if (g) return g.name;
    try {
      return (globalThis as any).appStore?.GetAppOverviewByAppID?.(appid)?.display_name || `App ${appid}`;
    } catch {
      return `App ${appid}`;
    }
  };
  const tiles: Tile[] = useMemo(() => {
    if (id === "store") return STORE.map(([k, n, l, url]) => card(`s-${k}`, <Store />, n, l, () => web(url)));
    if (id === "settings") {
      if (tabId === "paper") {
        const cyc = (v: number, steps: number[]) => steps[(steps.indexOf(v) + 1) % steps.length] ?? steps[0];
        return [
          card("p-swing", <Gear />, "Swing", "How hard the covers swing on their threads", () => updateSettings({ swing: cyc(st.swing, [0, 50, 100, 150, 200]) }), `${st.swing}%`),
          card("p-breeze", <Gear />, "Draught", "The covers drift a little while you rest", () => updateSettings({ breeze: !st.breeze }), onOff(st.breeze)),
          card("p-print", <Gear />, "Hero print", "The game's art printed on the sheet behind", () => updateSettings({ heroPrint: !st.heroPrint }), onOff(st.heroPrint)),
          card("p-draw", <Gear />, "Draw backgrounds in", "Off: the old sheet peels away", () => updateSettings({ heroDraw: !st.heroDraw }), onOff(st.heroDraw)),
          card("p-sound", <Gear />, "Paper sounds", "Soft flaps on moves and presses", () => updateSettings({ sounds: !st.sounds }), onOff(st.sounds)),
          card("p-vol", <Gear />, "Volume", "How loud the paper is", () => updateSettings({ volume: cyc(st.volume, [25, 50, 70, 100]) }), `${st.volume}`),
          card("p-pages", <Gear />, "Paper pages", "Off: Steam's own Library, Friends and so on", () => updateSettings({ pages: !st.pages }), onOff(st.pages)),
        ];
      }
      return STEAM_SETTINGS.map(([k, n, l, to]) => card(`st-${k}`, <Gear />, n, l, () => nav(to)));
    }
    if (id === "downloads") {
      const open = card("dl-steam", <Download />, "Steam Downloads", "Steam's own downloads page", () => nav("/downloads"));
      const list = dls.items.filter((d) => (tabId === "done" ? d.completed : !d.completed));
      return [
        open,
        ...list.map((d) => {
          const g = byId.get(d.appid);
          const name = nameOf(d.appid);
          return {
            key: `dl${d.appid}`,
            label: name,
            act: () => (d.completed ? g && openGame(g) : d.paused || !d.active ? resumeDownload(d.appid) : pauseDownload(d.appid)),
            node: (f: boolean) => (
              <div className={`ph-pc ph-dl${f ? " f" : ""}${d.active && !d.paused ? " on" : ""}`}>
                <div className="pr">{g ? <Art srcs={[...g.l, ...g.h, ...g.p]} name={name} /> : <div className="ph-noart">{name}</div>}<div className="grain" /></div>
                <div className="tx">
                  <b>{name}</b>
                  <i>{downloadLine(d)}</i>
                  <div className="bar"><span style={{ width: `${Math.max(0, d.progress) * 100}%` }} /></div>
                  <em>{d.total ? `${fmtBytes(d.bytes)} of ${fmtBytes(d.total)}` : ""}</em>
                </div>
                {!d.completed && <span className="val">{f ? (d.paused || !d.active ? "A · Resume" : "A · Pause") : d.paused ? "Paused" : d.active ? "Now" : `#${d.queue + 1}`}</span>}
              </div>
            ),
          };
        }),
      ];
    }
    if (id === "friends") {
      const fr = tabId === "playing" ? lib.friends.filter((f) => f.game) : lib.friends;
      const chat: Tile = {
        key: "chat",
        label: "Friends & Chat",
        act: openChat,
        node: (f) => (
          <div className={`ph-pc ph-fr ph-chat${f ? " f" : ""}`}>
            <div className="ph-pfp">✉</div>
            <div style={{ minWidth: 0 }}>
              <b>Friends &amp; Chat</b>
              <i>Open Steam's chat</i>
            </div>
          </div>
        ),
      };
      return [
        chat,
        ...fr.map((f, i) => ({
          key: `f${i}-${f.name}`,
          label: f.name,
          act: openChat,
          node: (fo: boolean) => (
            <div className={`ph-pc ph-fr${fo ? " f" : ""}`}>
              <div className="ph-pfp">{f.avatar ? <img src={f.avatar} /> : f.name.slice(0, 1).toUpperCase()}</div>
              <div style={{ minWidth: 0 }}>
                <b>{f.name}</b>
                <i>{f.game ? `Playing ${f.game}` : "Online"}</i>
              </div>
            </div>
          ),
        })),
      ];
    }
    if (coll) {
      const c = lib.collections.find((x) => x.id === coll);
      return (c?.ids ?? []).map((a) => byId.get(a)).filter(Boolean).map((g) => cover(g!));
    }
    const by = (f: (g: LiveGame) => boolean) => lib.games.filter(f);
    const az = (l: LiveGame[]) => [...l].sort((a, b) => a.name.localeCompare(b.name));
    switch (tabId) {
      case "fav":
        return (favorites?.ids ?? []).map((a) => byId.get(a)).filter(Boolean).map((g) => cover(g!));
      case "inst":
        return az(by((g) => g.installed)).map(cover);
      case "deck":
        return az(by((g) => g.deck === 3)).map(cover);
      case "recent":
        return by((g) => g.last > 0).map(cover);
      case "colls":
        return userColls.map((c) => {
          const covers = c.ids.slice(0, 3).map((a) => byId.get(a)).filter(Boolean) as LiveGame[];
          return {
            key: `c${c.id}`,
            label: `${c.ids.length} ${c.ids.length === 1 ? "game" : "games"}`,
            act: () => {
              setColl(c.id);
              setFi(0);
            },
            node: (f: boolean) => (
              <div className={`ph-box${f ? " f" : ""}`}>
                {covers.map((g, i) => (
                  <div key={g.appid} className="ph-pc ph-cv" style={{ position: "absolute", left: 10 + i * 9, top: 4 + i * 7, transform: `rotate(${(i - 1) * 4}deg)`, zIndex: 3 - i }}>
                    <div className="pr"><Art srcs={g.p} name={g.name} /><div className="grain" /></div>
                  </div>
                ))}
                <div className="ph-boxlid">{c.name}</div>
              </div>
            ),
          };
        });
      default:
        return az(lib.games).map(cover);
    }
  }, [id, tabId, coll, lib, st, dls]);

  const LAY: Record<PageId, { cols: number; cw: number; rh: number; gx: number }> = {
    library: { cols: COLS, cw: CW, rh: RH, gx: GX },
    friends: { cols: 3, cw: 380, rh: 132, gx: 26 },
    downloads: { cols: 1, cw: 980, rh: 148, gx: 0 },
    settings: { cols: 3, cw: 380, rh: 132, gx: 26 },
    store: { cols: 3, cw: 380, rh: 132, gx: 26 },
  };
  const wide = id !== "library";
  const { cols, cw, rh, gx } = LAY[id];
  const gridW = cols * cw + (cols - 1) * gx;
  const left = ox + (1280 - gridW) / 2;
  const f = Math.min(fi, Math.max(0, tiles.length - 1));
  const frow = Math.floor(f / cols);
  const rows = Math.ceil(tiles.length / cols);
  // scroll so the focused row sits on screen, with a peek of the next one
  const view = h - LEGEND - GRID_TOP;
  const scroll = Math.max(0, Math.min(Math.max(0, rows * rh - view + 20), frow * rh - Math.max(0, (view - rh) * 0.35)));
  const first = Math.max(0, Math.floor(scroll / rh) - 1);
  const last = Math.min(rows - 1, Math.ceil((scroll + view) / rh) + 1);

  const fRef = useRef({ zone, f, tab, tiles, cols, coll, tabsN: tabs.length });
  fRef.current = { zone, f, tab, tiles, cols, coll, tabsN: tabs.length };
  const switchTab = (d: number) => {
    const z = fRef.current;
    setTab((z.tab + d + z.tabsN) % z.tabsN);
    setColl(null);
    setFi(0);
    cue("tab");
  };
  useImperativeHandle(ref, () => ({
    press(btn) {
      const z = fRef.current;
      if (btn === "l1" || btn === "r1") {
        switchTab(btn === "r1" ? 1 : -1);
        return true;
      }
      if (btn === "b") {
        if (z.coll) {
          setColl(null);
          setFi(0);
          cue("back");
          return true;
        }
        return "close";
      }
      if (z.zone === "tabs") {
        if (btn === "left" || btn === "right") switchTab(btn === "right" ? 1 : -1);
        else if (btn === "down" || btn === "a") {
          setZone("grid");
          cue("move");
        }
        return true;
      }
      const n = z.tiles.length;
      if (btn === "a") {
        if (z.tiles[z.f]) {
          cue("select");
          z.tiles[z.f].act();
        }
        return true;
      }
      let nf = z.f;
      if (btn === "left" && z.f % z.cols > 0) nf = z.f - 1;
      else if (btn === "right" && z.f % z.cols < z.cols - 1 && z.f + 1 < n) nf = z.f + 1;
      else if (btn === "down" && z.f + z.cols < n) nf = z.f + z.cols;
      else if (btn === "down" && Math.floor(z.f / z.cols) < Math.floor((n - 1) / z.cols)) nf = n - 1;
      else if (btn === "up") {
        if (z.f - z.cols >= 0) nf = z.f - z.cols;
        else {
          setZone("tabs");
          cue("move");
          return true;
        }
      }
      if (nf !== z.f) {
        setFi(nf);
        cue("move", ((nf % z.cols) / Math.max(1, z.cols - 1) - 0.5) * 0.6);
      }
      return true;
    },
  }));

  const headW = Math.ceil(w) + 12;
  const clips = useMemo(() => ({ head: torn(headW, 96, 21, { bottom: 12 }), headFl: torn(headW, 108, 22, { bottom: 16 }), shelf: torn(headW + 4, 70, 24, { bottom: 10 }), board: torn(Math.ceil(w) + 30, Math.ceil(h), 23, { top: 8, left: 6, right: 6 }) }), [headW, w, h]);
  const collName = coll ? lib.collections.find((c) => c.id === coll)?.name : null;
  const title = { library: "Library", friends: "Friends", downloads: "Downloads", settings: "Settings", store: "Store" }[id];
  const queued = dls.items.filter((d) => !d.completed).length;
  const count = id === "settings" || id === "store" ? "" : id === "downloads" ? (queued ? `${queued} in queue` : "Nothing downloading") : id === "friends" ? `${lib.friends.length} online` : `${tiles.length} ${coll || tabId !== "colls" ? (tiles.length === 1 ? "game" : "games") : tiles.length === 1 ? "collection" : "collections"}`;

  return (
    <div className={`ph-pgw${in_ ? " in" : ""}`}>
      {/* the board the page is printed on */}
      <div className="ph-pgboard" style={{ left: -15, width: Math.ceil(w) + 30, height: Math.ceil(h), clipPath: clips.board }} />
      <div className="ph-pggrid" style={{ transform: `translate3d(0,${-scroll}px,0)` }}>
        {tiles.slice(first * cols, (last + 1) * cols).map((t, k) => {
          const i = first * cols + k;
          const r = Math.floor(i / cols);
          const c = i % cols;
          const on = zone === "grid" && i === f;
          return (
            <div
              key={t.key}
              className="ph-pgcell"
              style={{ left: left + c * (cw + gx), top: GRID_TOP + r * rh, width: cw }}
              onClick={() => {
                setZone("grid");
                if (on) t.act();
                else setFi(i);
              }}
            >
              {t.node(on)}
              {!wide && on && <div className="ph-pgtag">{t.label}</div>}
            </div>
          );
        })}
        {!tiles.length && (
          <div className="ph-pc ph-note" style={{ position: "absolute", left: ox + 360, top: GRID_TOP + 40 }}>
            {id === "friends" ? "No friends online right now." : id === "downloads" ? "Nothing here." : "Nothing on this shelf yet."}
          </div>
        )}
      </div>

      {/* its header: a teal strip like the home's, with the page's tabs */}
      <div className="ph-pghead" style={{ left: -6, width: headW }}>
        <div className="fl" style={{ clipPath: clips.headFl }} />
        <div className="s" style={{ clipPath: clips.head }} />
        <div className="ph-pgtitle" style={{ left: 30 + ox + 6 }}>
          {{ library: <Books />, friends: <People />, downloads: <Download />, settings: <Gear />, store: <Store /> }[id]}
          <span>{title}</span>
          {collName && <em>› {collName}</em>}
        </div>
        <div className="ph-pgcount" style={{ right: 30 + ox + 6 }}>{count}</div>
      </div>
      {/* the page's tabs sit on a torn shelf of board: the grid scrolls up under it */}
      <div className="ph-pgshelfw">
        <div className="ph-pgshelf" style={{ left: -8, width: headW + 4, clipPath: clips.shelf }} />
      </div>
        <div className="ph-pgtabs">
        <span className="ph-bump">L1</span>
        {tabs.map((t, i) => (
          <div
            key={t.id}
            className={`ph-tab${i === tab ? " on" : ""}${zone === "tabs" && i === tab ? " f" : ""}`}
            onClick={() => {
              setTab(i);
              setColl(null);
              setFi(0);
              setZone("tabs");
              cue("tab");
            }}
          >
            {t.name}
          </div>
        ))}
        <span className="ph-bump">R1</span>
      </div>
      {rows > 1 && (
        <div className="ph-pgscroll" style={{ right: 14 + ox, height: view - 30 }}>
          <i style={{ top: `${(frow / Math.max(1, rows - 1)) * 100}%` }} />
        </div>
      )}
    </div>
  );
});

export const PAGES_CSS = `
.ph-pgw{position:absolute;inset:0;z-index:15;transform:translate3d(0,-104%,0) rotate(-1.6deg);transform-origin:40% 0;
 transition:transform .5s cubic-bezier(.3,1.25,.5,1);will-change:transform;filter:drop-shadow(0 10px 14px rgba(40,22,8,.35))}
.ph-pgw.in{transform:none}
.ph-pgout .ph-pgw{transform:translate3d(0,-104%,0) rotate(1.4deg);transition:transform .38s cubic-bezier(.6,0,.8,.4)}
.ph-pgboard{position:absolute;top:28px;background:var(--kraft),#b48c5e;background-size:384px;
 box-shadow:inset 0 0 60px rgba(70,40,16,.25)}
.ph-pggrid{position:absolute;left:0;top:0;width:100%;height:100%;transition:transform .32s cubic-bezier(.3,.8,.3,1);will-change:transform}
.ph-pgcell{position:absolute}
.ph-pc.off .pr img{filter:saturate(.45) contrast(.9) sepia(.3) brightness(.92)}
.ph-pgtag{position:absolute;left:50%;top:${CH + 10}px;transform:translateX(-50%) rotate(-1deg);max-width:${CW + 70}px;padding:4px 12px 5px;
 white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px;font-weight:600;letter-spacing:.04em;color:var(--ink);
 background:var(--page),var(--pagec);background-size:256px;box-shadow:var(--cut),var(--contact);border-radius:2px 4px 3px 2px}
.ph-opt{width:380px;height:100px;display:flex;align-items:center;gap:14px;padding:0 18px}
.ph-opt .ic{width:52px;height:52px;flex:none;display:grid;place-items:center;border-radius:4px;color:var(--core);
 background:var(--teal),var(--tealc);background-size:128px;box-shadow:var(--cut)}
.ph-opt .tx{min-width:0;flex:1}
.ph-opt b,.ph-dl b{display:block;font-size:20px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-opt i,.ph-dl i{display:block;font-size:14px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-style:italic}
.ph-opt .val,.ph-dl .val{flex:none;padding:3px 10px;font-size:14px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--core);
 background:var(--rust),var(--accent);background-size:128px;border-radius:3px;box-shadow:var(--cut);transform:rotate(-2deg)}
.ph-dl{width:980px;height:118px;display:flex;align-items:center;gap:20px;padding:0 22px 0 9px}
.ph-dl .pr{position:relative;flex:none;width:214px;height:100px}
.ph-dl .tx{min-width:0;flex:1}
.ph-dl .bar{position:relative;height:12px;margin:8px 0 4px;border-radius:2px;background:var(--kraft),#a98257;background-size:128px;box-shadow:inset 0 1px 2px rgba(60,34,18,.5)}
.ph-dl .bar span{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:var(--teal),var(--tealc);background-size:128px;box-shadow:var(--cut);transition:width .6s ease}
.ph-dl.on .bar span{background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.18) 0 6px,transparent 6px 14px),var(--teal);animation:ph-dlrun 1s linear infinite}
@keyframes ph-dlrun{to{background-position:28px 0,0 0}}
.ph-dl em{font-style:normal;font-size:13px;letter-spacing:.06em;color:var(--ink2)}
.ph-chat .ph-pfp{background:var(--teal),var(--tealc);background-size:128px;font-size:26px}
.ph-pgw .ph-fr{width:380px;height:100px}
.ph-pgw .ph-fr b,.ph-pgw .ph-fr i{max-width:260px}
.ph-box{position:relative;width:${CW}px;height:${CH}px;transition:transform .12s ease}
.ph-box.f{transform:translateY(-4px) rotate(-.8deg)}
.ph-box .ph-pc.ph-cv{width:${CW - 26}px;height:${CH - 40}px}
.ph-boxlid{position:absolute;left:-6px;right:-6px;bottom:-4px;height:56px;display:grid;place-items:center;padding:0 10px;text-align:center;z-index:5;
 font-size:16px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--core);line-height:1.1;
 background:var(--rust),var(--accent);background-size:256px;box-shadow:var(--cut),var(--board),var(--contact),var(--cast);border-radius:3px}
.ph-box.f .ph-boxlid{outline:2px dashed rgba(78,50,34,.85);outline-offset:5px}
.ph-pgshelfw{position:absolute;inset:0;z-index:2;pointer-events:none;filter:drop-shadow(1px 3px 1.5px rgba(40,22,8,.45)) drop-shadow(4px 9px 9px rgba(40,22,8,.22))}
.ph-pgshelf{position:absolute;top:76px;height:70px;background:var(--kraft),#a98257;background-size:384px;
 box-shadow:inset 0 -14px 18px rgba(70,40,16,.18)}
.ph-pghead{position:absolute;top:-4px;height:96px;z-index:2;filter:drop-shadow(2px 3px 1.5px rgba(40,22,8,.45)) drop-shadow(6px 10px 10px rgba(40,22,8,.22))}
.ph-pghead .fl{position:absolute;left:0;right:0;top:0;height:108px;background:var(--flutes),#9a6f45}
.ph-pghead .s{position:absolute;inset:0;background:var(--teal),var(--tealc);background-size:384px}
.ph-pgtitle{position:absolute;top:26px;display:flex;align-items:center;gap:12px;font-size:26px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--core)}
.ph-pgtitle svg{width:30px;height:30px}
.ph-pgtitle em{font-style:italic;text-transform:none;letter-spacing:.02em;font-weight:600;font-size:22px;opacity:.9}
.ph-pgic{font-size:28px}
.ph-pgtabs{position:absolute;left:0;right:0;top:94px;z-index:3;display:flex;justify-content:center;gap:12px;pointer-events:auto}
.ph-pgtabs .ph-tab{font-size:15px;padding:6px 16px 7px}
.ph-pgcount{position:absolute;top:34px;font-size:15px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--core);opacity:.9}
.ph-pgscroll{position:absolute;top:${GRID_TOP}px;width:6px;border-radius:3px;background:rgba(78,50,34,.25)}
.ph-pgscroll i{position:absolute;left:-3px;width:12px;height:30px;margin-top:-15px;border-radius:3px;background:var(--rust),var(--accent);background-size:64px;box-shadow:var(--cut);transition:top .3s ease}
@media (prefers-reduced-motion: reduce){.ph-pgw,.ph-pggrid{transition:none}}
`;
