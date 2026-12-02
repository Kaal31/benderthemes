// The menu's other pages (Library, Store, Friends, Settings), built from the same thick glass pieces as the game cards
// and standing on the home card row's own line, no taller than the big card (see Slabs.ts), so the hangar and the
// fly-by lanes in front of the row are exactly as on Home. Every face is painted like a cover: full-bleed art, a big
// white title on a soft scrim. A page only decides its pieces and the focus; it draws no DOM. Home hands it the d-pad
// through `fire`, which returns false when the press should go back to the menu.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Friend, Game, openPlace, readPersonaName, useFriends } from "../host";
import { useSteamStatus } from "../../../steam";
import { Settings, updateSettings, useSettings } from "../settings";
import { drawIcon, IconPart, MENU } from "./menu";
import { SlabSpec } from "./Slabs";
import { sfx } from "./sfx";
import {fmtPrice,loadStoreLists,loadStoreWishlist,searchStore,storePreferenceKey,storeAccountKey,type StoreItem} from "../../../store";
import {opensKeyboardOnTap,showSteamKeyboard} from "../../../steamKeyboard";

export type PageId = "home" | "library" | "store" | "friends" | "settings";
export const PAGE_IDS: PageId[] = ["home", "library", "store", "friends", "settings"];
export type PageBtn = "up" | "down" | "left" | "right" | "a" | "b" | "y";

export interface PageHandle {
  fire(b: PageBtn): boolean;
  click(id: string): void;
}
interface PageProps {
  games: Game[];
  folded: boolean;
  onCaption: (text: string) => void;
  onSlabs: (slabs: SlabSpec[]) => void;
  onEdit: (on: boolean) => void;
  onPreview: (id: string, game: Game, store?: boolean, details?:boolean) => void;
  onClosePreview: () => void;
}

/** the button hints along the bottom for each page */
export const PAGE_HINTS: Record<Exclude<PageId, "home">, [string, string][]> = {
  library: [["A", "PREVIEW"], ["Y", "DETAILS"], ["B", "MENU"]],
  store: [["A", "SELECT"], ["B", "BACK"]],
  friends: [["A", "FRIENDS & CHAT"], ["B", "MENU"]],
  settings: [["A", "CHANGE"], ["B", "MENU"]],
};
export const EDIT_HINTS: [string, string][] = [["◀▶", "ADJUST"], ["A", "DONE"]];

// ───────────── sizes: everything fits the big card's height ─────────────
const GAP = 0.17;
const FULL = 1.66; // the big card's height
const HALF = (FULL - GAP) / 2;
const TOP = HALF + GAP; // bottom of the upper row

// ───────────── painting: every face like a cover ─────────────
const FONT = "'Montserrat', 'Segoe UI', Arial, sans-serif";
type Pal = [string, string];
const PAL: Record<string, Pal> = {
  crimson: ["#4d0715", "#c41d35"],
  slate: ["#171a33", "#46507a"],
  steel: ["#1d2a45", "#6a7fae"],
  ice: ["#1f3c63", "#8fb6e0"],
  dusk: ["#2a1838", "#a3112a"],
  teal: ["#0f2e33", "#3c8f8a"],
};
const PAL_KEYS = Object.keys(PAL);
const hashPal = (s: string): Pal => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return PAL[PAL_KEYS[Math.abs(h) % PAL_KEYS.length]];
};

function coverImg(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, anchorY = 0.5) {
  const ia = img.width / img.height;
  const fa = w / h;
  let sw = img.width, sh = img.height, sx = 0, sy = 0;
  if (ia > fa) {
    sw = sh * fa;
    sx = (img.width - sw) / 2;
  } else {
    sh = sw / fa;
    sy = (img.height - sh) * anchorY;
  }
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/** key art: a deep two-tone gradient, the hangar's slanted light bands, a big glyph */
function keyArt(g: CanvasRenderingContext2D, W: number, H: number, pal: Pal, glyph?: IconPart[], glyphK = 0.42, glyphY = 0.38) {
  const gr = g.createLinearGradient(0, 0, W * 0.7, H);
  gr.addColorStop(0, pal[0]);
  gr.addColorStop(1, pal[1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.save();
  g.globalAlpha = 0.1;
  g.fillStyle = "#fff";
  g.transform(1, 0, -0.5, 1, 0, 0);
  g.fillRect(W * 0.72, 0, W * 0.16, H);
  g.fillRect(W * 0.95, 0, W * 0.05, H);
  g.globalAlpha = 0.06;
  g.fillRect(W * 0.3, 0, W * 0.05, H);
  g.restore();
  const hl = g.createRadialGradient(W * 0.8, H * 0.05, 0, W * 0.8, H * 0.05, Math.max(W, H) * 0.7);
  hl.addColorStop(0, "rgba(255,255,255,.22)");
  hl.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = hl;
  g.fillRect(0, 0, W, H);
  if (glyph) {
    const s = Math.min(W, H) * glyphK;
    g.save();
    g.shadowColor = "rgba(0,0,0,.35)";
    g.shadowBlur = s * 0.12;
    drawIcon(g, glyph, (W - s) / 2, H * glyphY - s / 2, s, "rgba(255,255,255,.95)");
    g.restore();
  }
}

// The hangar's glass: a frosted white pane (or the menu band's crimson glass), lit from the top left, with a soft light
// band across it. Text and glyphs on the white pane are in the menu's ink and crimson.
const INK = "#3f4260";
const INK2 = "#7d809a";
const CRIMSON = "#c41d35";
function glass(g: CanvasRenderingContext2D, W: number, H: number, red = false) {
  const gr = g.createLinearGradient(0, 0, W * 0.4, H);
  if (red) {
    gr.addColorStop(0, "rgba(206,38,62,.94)");
    gr.addColorStop(1, "rgba(140,14,36,.94)");
  } else {
    gr.addColorStop(0, "rgba(252,253,255,.86)");
    gr.addColorStop(1, "rgba(226,230,243,.74)");
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.save();
  g.globalAlpha = red ? 0.12 : 0.5;
  g.fillStyle = "#fff";
  g.transform(1, 0, -0.55, 1, 0, 0);
  g.fillRect(W * 0.62, 0, W * 0.2, H);
  g.globalAlpha = red ? 0.06 : 0.3;
  g.fillRect(W * 0.9, 0, W * 0.05, H);
  g.restore();
  // a bright top edge, like the menu panel's rim
  g.fillStyle = red ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.95)";
  g.fillRect(0, 0, W, 3);
}
function glyphAt(g: CanvasRenderingContext2D, glyph: IconPart[], W: number, H: number, k: number, y: number, color: string) {
  const s = Math.min(W, H) * k;
  drawIcon(g, glyph, (W - s) / 2, H * y - s / 2, s, color);
}

function scrim(g: CanvasRenderingContext2D, W: number, H: number, from = 0.45, a = 0.62) {
  const sc = g.createLinearGradient(0, H * from, 0, H);
  sc.addColorStop(0, "rgba(8,10,26,0)");
  sc.addColorStop(1, `rgba(8,10,26,${a})`);
  g.fillStyle = sc;
  g.fillRect(0, H * from, W, H * (1 - from));
}

/** white title, shrunk to fit */
function title(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, maxW: number, weight = 800, align: CanvasTextAlign = "left", spacing = 0.06, color = "#fff") {
  let s = size;
  g.save();
  g.textAlign = align;
  g.fillStyle = color;
  if (color === "#fff") {
    g.shadowColor = "rgba(0,0,0,.45)";
    g.shadowBlur = size * 0.25;
  }
  for (;;) {
    g.font = `${weight} ${s}px ${FONT}`;
    (g as any).letterSpacing = `${(s * spacing).toFixed(1)}px`;
    if (g.measureText(text).width <= maxW || s < 10) break;
    s *= 0.92;
  }
  g.fillText(text, x, y);
  g.restore();
}

function small(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = "rgba(255,255,255,.85)", align: CanvasTextAlign = "left", maxW = 9999) {
  g.save();
  g.font = `700 ${size}px ${FONT}`;
  (g as any).letterSpacing = `${(size * 0.12).toFixed(1)}px`;
  g.fillStyle = color;
  g.textAlign = align;
  let t = text;
  while (g.measureText(t).width > maxW && t.length > 2) t = t.slice(0, -2) + "…";
  g.fillText(t, x, y);
  g.restore();
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, lh: number, lines: number, color = "rgba(255,255,255,.82)") {
  g.save();
  g.font = `500 ${size}px ${FONT}`;
  g.fillStyle = color;
  const words = text.split(" ");
  let line = "";
  let n = 0;
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, y + n * lh);
      n++;
      line = w;
      if (n >= lines) return g.restore();
    } else line = t;
  }
  if (line) g.fillText(line, x, y + n * lh);
  g.restore();
}

function pill(g: CanvasRenderingContext2D, text: string, x: number, y: number, h: number, on: boolean, dark = false) {
  g.save();
  g.font = `800 ${h * 0.46}px ${FONT}`;
  (g as any).letterSpacing = `${(h * 0.05).toFixed(1)}px`;
  const w = g.measureText(text).width + h * 0.9;
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.fillStyle = on ? "#d01f39" : dark ? "rgba(63,66,96,.14)" : "rgba(255,255,255,.9)";
  g.fill();
  g.fillStyle = on ? "#fff" : "#3f4260";
  g.textBaseline = "middle";
  g.fillText(text, x + h * 0.45, y + h / 2 + 1);
  g.restore();
  return w;
}

// ───────────── layout + navigation, shared ─────────────
interface Piece {
  id: string;
  /** left edge and bottom, metres along the row / above the floor */
  x: number;
  y: number;
  w: number;
  h: number;
  focusable?: boolean;
  key: string;
  imgs?: string[][];
  draw: SlabSpec["draw"];
}

/** nearest focusable piece in a direction, in the row's own (along, up) space */
function spatial(pieces: Piece[], from: string, dir: "up" | "down" | "left" | "right"): string | null {
  const a = pieces.find((p) => p.id === from);
  if (!a) return null;
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
  let best: string | null = null;
  let bd = Infinity;
  const horiz = dir === "left" || dir === "right";
  for (const p of pieces) {
    if (p === a || !p.focusable) continue;
    const dx = p.x + p.w / 2 - ax;
    const dy = p.y + p.h / 2 - ay;
    const main = dir === "left" ? -dx : dir === "right" ? dx : dir === "up" ? dy : -dy;
    if (main <= 0.02) continue;
    const cross = horiz ? Math.abs(dy) : Math.abs(dx);
    // prefer the same row / column (overlapping spans)
    const overlap = horiz ? Math.abs(dy) < (a.h + p.h) / 2 - 0.02 : Math.abs(dx) < (a.w + p.w) / 2 - 0.02;
    if (!horiz && !overlap) continue;
    const d = main + cross * 2.5 + (overlap ? 0 : 50);
    if (d < bd) {
      bd = d;
      best = p.id;
    }
  }
  return best;
}

/** Keep the focused piece within the stretch of row that's on screen. The row only ever scrolls by whole columns: the
 *  first column still on show always starts right beside the menu, so a big piece leaving on the left never leaves a
 *  gap there; everything after it moves over to close up. */
function follow(off: number, p: Piece | undefined, folded: boolean, pieces: Piece[]) {
  if (!p) return off;
  const vMax = 8.1 + (folded ? 1.3 : 0);
  const vMin = 0.2;
  const fits = (o: number) => p.x - o >= vMin - 1e-6 && p.x + p.w - o <= vMax + 1e-6;
  const starts = [...new Set(pieces.map((q) => q.x))].sort((a, b) => a - b).map((x) => Math.max(0, x - vMin));
  if (starts.includes(off) && fits(off)) return off;
  // the furthest-left column start that still shows the focused piece whole
  for (const o of starts) if (fits(o)) return o;
  return Math.max(0, p.x - vMin);
}

/** focus, spatial moves, scrolling, and reporting the pieces to the scene */
function usePage(pieces: Piece[], props: PageProps, first: string) {
  const [focus, setFocus] = useState(first);
  const [off, setOff] = useState(0);
  const published=useRef("");
  const cur = pieces.find((p) => p.id === focus && p.focusable) ?? pieces.find((p) => p.id === first) ?? pieces.find((p) => p.focusable);
  useEffect(() => {
    if (cur && cur.id !== focus) setFocus(cur.id);
  }, [cur?.id]);
  useEffect(() => {
    setOff((o) => follow(o, cur, props.folded, pieces));
  }, [cur?.id, props.folded, pieces.length]);
  useEffect(() => {
    const signature=JSON.stringify(pieces.map(p=>[p.id,p.x,p.y,p.w,p.h,p.key,p.imgs,p.id===cur?.id]))+off;
    if(signature===published.current)return;
    published.current=signature;
    props.onSlabs(
      pieces.map((p) => ({
        id: p.id, s: p.x + p.w / 2 - off, y: p.y, w: p.w, h: p.h, focus: p.id === cur?.id,
        key: p.key + (p.id === cur?.id ? "|f" : ""), imgs: p.imgs, draw: p.draw,
      })),
    );
  });
  const move = (b: PageBtn) => {
    if (!cur || (b !== "up" && b !== "down" && b !== "left" && b !== "right")) return false;
    const n = spatial(pieces, cur.id, b);
    if (!n) return false;
    setFocus(n);
    sfx("move");
    return true;
  };
  return { focus: cur?.id, setFocus, move, reset:(id:string)=>{setFocus(id);setOff(0);} };
}
/** left off the first column goes back to the menu; any other press that went nowhere is still handled */
const handled = (moved: boolean, b: PageBtn) => moved || b !== "left";

// ───────────── Library: a compact wall of covers, two high ─────────────
const FILTERS = ["ALL", "INSTALLED", "RECENT"] as const;
const COVER = { w: HALF * (2 / 3), h: HALF };

const LibraryPage = forwardRef<PageHandle, PageProps>(function LibraryPage(props, ref) {
  const { games, onCaption } = props;
  const [filter, setFilter] = useState(0);
  const list = useMemo(() => {
    if (filter === 1) return games.filter((g) => g.installed);
    if (filter === 2) return games.filter((g) => g.lastPlayed > 0).slice(0, 36);
    return [...games].sort((a, b) => a.name.localeCompare(b.name));
  }, [games, filter]);
  const installed = games.filter((g) => g.installed).length;
  const HEAD_W = 1.0;
  const pieces: Piece[] = [
    {
      id: "head", x: 0, y: 0, w: HEAD_W, h: FULL, focusable: true, key: `head|${filter}|${games.length}|${installed}`,
      draw: (g, W, H) => {
        glass(g, W, H, true);
        glyphAt(g, MENU[1].icon, W, H, 0.34, 0.24, "#fff");
        title(g, "LIBRARY", W * 0.09, H * 0.5, W * 0.16, W * 0.82);
        small(g, `${games.length} GAMES · ${installed} INSTALLED`, W * 0.09, H * 0.5 + W * 0.09, W * 0.048);
        // the chosen filter is a white pill on the crimson glass, the others plain white text
        FILTERS.forEach((f, i) => (i === filter ? pill(g, f, W * 0.09, H * 0.62 + i * W * 0.15, W * 0.11, false) : small(g, f, W * 0.09 + W * 0.05, H * 0.62 + i * W * 0.15 + W * 0.075, W * 0.05)));
      },
    },
  ];
  list.forEach((gm, i) => {
    pieces.push({
      id: "g" + gm.appid, x: HEAD_W + GAP * 1.5 + Math.floor(i / 2) * (COVER.w + GAP), y: i % 2 ? 0 : TOP, w: COVER.w, h: COVER.h, focusable: true,
      key: "c" + gm.appid + gm.installed, imgs: [gm.portrait],
      draw: (g, W, H, [img]) => {
        if (img) coverImg(g, img, 0, 0, W, H);
        else {
          keyArt(g, W, H, hashPal(gm.name));
          scrim(g, W, H, 0.3, 0.6);
          wrap(g, gm.name.toUpperCase(), W * 0.1, H * 0.7, W * 0.8, W * 0.12, W * 0.14, 3, "#fff");
        }
        if (gm.installed) {
          g.beginPath();
          g.arc(W - 18, H - 18, 7, 0, Math.PI * 2);
          g.fillStyle = "#4fc26b";
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = "#fff";
          g.stroke();
        }
      },
    });
  });
  const page = usePage(pieces, props, list.length ? "g" + list[0].appid : "head");
  const game = list.find((g) => "g" + g.appid === page.focus);
  useEffect(() => onCaption(game ? game.name.toUpperCase() : `LIBRARY · ${FILTERS[filter]}`), [game, filter]);
  const act = (id: string) => {
    if (id === "head") {
      setFilter((filter + 1) % FILTERS.length);
      sfx("tick");
      return;
    }
    const gm = list.find((g) => "g" + g.appid === id);
    if (gm) {
      props.onPreview(id, gm);
    }
  };
  useImperativeHandle(ref, () => ({
    fire(b) {
      if (b === "b") return false;
      if (page.focus === "head" && (b === "up" || b === "down")) {
        setFilter((filter + (b === "down" ? 1 : FILTERS.length - 1)) % FILTERS.length);
        sfx("tick");
        return true;
      }
      if (b === "a") {
        if (page.focus) act(page.focus);
        return true;
      }
      if (b === "y" && game) {
        sfx("select");
        props.onPreview("g"+game.appid,game,false,true);
        return true;
      }
      return handled(page.move(b), b);
    },
    click(id) {
      if (id === page.focus) act(id);
      else page.setFocus(id);
    },
  }));
  return null;
});

// ───────────── Store ─────────────
interface StoreTile {
  id: string;
  title: string;
  sub: string;
  url: string;
  glyph: IconPart[];
  pal: Pal;
}
const S = (d: string): IconPart[] => [{ d, mode: "stroke" }];
const STORE: StoreTile[] = [
  { id: "featured", title: "STEAM STORE", sub: "FEATURED & RECOMMENDED", url: "https://store.steampowered.com/", glyph: MENU[2].icon, pal: PAL.dusk },
  { id: "specials", title: "SPECIALS", sub: "DEALS & DISCOUNTS", url: "https://store.steampowered.com/specials", glyph: S("M3 12 12 3h9v9l-9 9Z M16.5 7.5h.01"), pal: PAL.crimson },
  { id: "new", title: "NEW & TRENDING", sub: "JUST RELEASED", url: "https://store.steampowered.com/explore/new/", glyph: S("M3 17l6-6 4 4 8-8 M15 7h6v6"), pal: PAL.steel },
  { id: "wishlist", title: "WISHLIST", sub: "WAITING FOR", url: "https://store.steampowered.com/wishlist/", glyph: S("M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"), pal: PAL.slate },
  { id: "search", title: "SEARCH", sub: "FIND ANY GAME", url: "https://store.steampowered.com/search/", glyph: S("M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z M15.5 15.5 21 21"), pal: PAL.ice },
];

const StorePage = forwardRef<PageHandle, PageProps>(function StorePage(props, ref) {
  const { games, onCaption } = props;
  const [category,setCategory]=useState<string|null>(null);
  const [items,setItems]=useState<StoreItem[]>([]);
  const [busy,setBusy]=useState(true),[error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const preferenceKey=()=>storeAccountKey()+':'+storePreferenceKey();
  const [preferences,setPreferences]=useState(preferenceKey);
  const [query,setQuery]=useState(''),[draft,setDraft]=useState(''),[searchOpen,setSearchOpen]=useState(false);
  const searchBox=useRef<HTMLInputElement>(null);
  useEffect(()=>{const timer=setInterval(()=>setPreferences(preferenceKey()),1000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{if(searchOpen)showSteamKeyboard(searchBox.current);},[searchOpen]);
  useEffect(()=>{
    let live=true;props.onClosePreview();setBusy(true);setError('');setItems([]);
    const request=category==='wishlist'?loadStoreWishlist():category==='search'?searchStore(query):loadStoreLists().then(lists=>lists[category??'featured']??[]);
    request.then(rows=>{if(live)setItems(rows);}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Steam Store could not be loaded. Try again.');}).finally(()=>{if(live)setBusy(false);});
    return()=>{live=false;};
  },[category,query,preferences,revision]);
  const categoryName=category==='featured'?'FEATURED':STORE.find(t=>t.id===category)?.title??'STEAM STORE';
  const pieces:Piece[]=[];
  let x0:number;
  const FEAT_W=3,TW=1.15,RW=HALF*(460/215);
  if(!category){
    const f=STORE[0];
    pieces.push({id:f.id,x:0,y:0,w:FEAT_W,h:FULL,focusable:true,key:f.id,draw:(g,W,H)=>{
      glass(g,W,H,true);glyphAt(g,f.glyph,W,H,.36,.36,'#fff');title(g,f.title,W*.06,H*.82,W*.075,W*.88);small(g,f.sub,W*.06,H*.82+W*.045,W*.026);
    }});
    STORE.slice(1).forEach((t,i)=>pieces.push({id:t.id,x:FEAT_W+GAP*1.5+Math.floor(i/2)*(TW+GAP),y:i%2?0:TOP,w:TW,h:HALF,focusable:true,key:t.id,draw:(g,W,H)=>{
      glass(g,W,H);glyphAt(g,t.glyph,W,H,.34,.36,CRIMSON);title(g,t.title,W*.08,H*.8,W*.1,W*.84,800,'left',.06,INK);small(g,t.sub,W*.08,H*.8+W*.075,W*.045,INK2);
    }}));
    x0=FEAT_W+GAP*1.5+2*(TW+GAP)+GAP*.5;
  }else{
    const t=STORE.find(t=>t.id===category)!;
    pieces.push({id:'category-head',x:0,y:0,w:1.3,h:FULL,focusable:true,key:'category:'+category+query,draw:(g,W,H)=>{
      glass(g,W,H,true);glyphAt(g,t.glyph,W,H,.34,.25,'#fff');title(g,categoryName,W*.08,H*.5,W*.13,W*.84);small(g,category==='search'?query:'STEAM STORE',W*.08,H*.59,W*.065,'#fff','left',W*.84);pill(g,category==='search'?'SEARCH AGAIN':'BACK TO CATEGORIES',W*.06,H*.78,W*.085,false);
    }});
    x0=1.3+GAP*1.5;
  }
  items.forEach((item,i)=>pieces.push({
    id:'r'+item.id,x:x0+Math.floor(i/2)*(RW+GAP),y:i%2?0:TOP,w:RW,h:HALF,focusable:true,
    key:'store:'+item.id+':'+item.name+':'+item.price+':'+item.discount,imgs:[[item.header,item.capsule]],draw:(g,W,H,[img])=>{
      if(img)coverImg(g,img,0,0,W,H);else keyArt(g,W,H,hashPal(item.name));
      scrim(g,W,H,.5,.8);title(g,item.name,W*.05,H*.75,W*.065,W*.9);
      const price=item.soon?'COMING SOON':item.free?'FREE TO PLAY':fmtPrice(item.price,item.currency);
      small(g,(item.discount?'-'+item.discount+'%  ':'')+price,W*.05,H*.92,W*.045,'#fff','left',W*.9);
    }
  }));
  if(!items.length)pieces.push({id:'store-status',x:x0,y:0,w:3,h:FULL,focusable:!busy,key:'status:'+busy+error+query,draw:(g,W,H)=>{
    glass(g,W,H);title(g,busy?'LOADING STEAM STORE':error?'STORE UNAVAILABLE':'NO GAMES TO SHOW',W*.08,H*.3,W*.065,W*.84,800,'left',.06,INK);
    wrap(g,error||(category==='search'&&!query?'Enter a game name to search.':'No games match this category and your account preferences.'),W*.08,H*.45,W*.84,W*.045,W*.065,5,INK2);
    if(!busy)small(g,error?'A - RETRY':'B - CATEGORIES',W*.08,H*.88,W*.04,CRIMSON);
  }});
  const page=usePage(pieces,props,'featured');
  const back=()=>{setCategory(null);setSearchOpen(false);page.reset(category??'featured');sfx('back');};
  const enter=(id:string)=>{setCategory(id);page.reset('category-head');if(id==='search'){setDraft(query);setSearchOpen(true);}sfx('select');};
  const submit=()=>{setQuery(draft.trim());setSearchOpen(false);page.reset('category-head');setRevision(v=>v+1);};
  const act=(id:string)=>{
    if(id==='category-head'){if(category==='search'){setDraft(query);setSearchOpen(true);}else back();return;}
    if(id==='store-status'){setRevision(v=>v+1);return;}
    if(STORE.some(t=>t.id===id)){enter(id);return;}
    const item=items.find(it=>'r'+it.id===id);if(!item)return;
    const owned=games.find(game=>game.appid===item.id);
    const game=owned??adaptStoreGame(item);
    props.onPreview(id,game,true);sfx('select');
  };
  useEffect(()=>{const item=items.find(it=>'r'+it.id===page.focus);onCaption(item?item.name.toUpperCase():categoryName);},[page.focus,items,categoryName]);
  useImperativeHandle(ref,()=>({fire(b){
    if(searchOpen){if(b==='b')setSearchOpen(false);else if(b==='a')showSteamKeyboard(searchBox.current);else if(b==='y')submit();return true;}
    if(b==='b'){if(category){back();return true;}return false;}
    if(b==='a'){if(page.focus)act(page.focus);return true;}
    const moved=page.move(b);if(!moved&&b==='left'&&category){back();return true;}return handled(moved,b);
  },click(id){if(searchOpen)return;if(id===page.focus)act(id);else page.setFocus(id);}}));
  return <div data-fh-store-category={category??'landing'} data-fh-store-focus={page.focus} data-fh-store-loading={busy} data-fh-store-count={items.length} data-fh-store-error={error}>
    {searchOpen&&<form className="fh-store-search" style={{position:'absolute',zIndex:15,left:480,top:250,width:650,padding:28,background:'linear-gradient(120deg,#f6f7fff5,#d7dcedf5)',color:INK}} onSubmit={e=>{e.preventDefault();submit();}}>
      <h1>Search Steam Store</h1><input ref={searchBox} autoFocus {...opensKeyboardOnTap} aria-label="Search Steam Store" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();setSearchOpen(false);}}} style={{width:'100%',boxSizing:'border-box',fontSize:26,padding:14}}/>
      <button type="submit" style={{fontSize:22,padding:12,marginTop:16}}>Search</button><button type="button" style={{fontSize:22,padding:12,marginLeft:16}} onClick={()=>setSearchOpen(false)}>Back</button><p>A - Keyboard / Y - Search / B - Back</p>
    </form>}
  </div>;
});

function adaptStoreGame(item:StoreItem):Game {
  const portrait=[`https://cdn.cloudflare.steamstatic.com/steam/apps/${item.id}/library_600x900.jpg`,item.capsule,item.header];
  return {appid:item.id,gameid:String(item.id),name:item.name,lastPlayed:0,playtime:0,installed:false,shortcut:false,kind:'game',overview:undefined,
    art:{portrait,hero:[item.header],landscape:[item.header],logo:[]},portrait,hero:[item.header],wide:[item.header,item.capsule],logo:[]};
}

// ───────────── Friends ─────────────
const STATE_LABEL: Record<Friend["state"], string> = { ingame: "IN GAME", online: "ONLINE", away: "AWAY", offline: "OFFLINE" };
const STATE_COLOR: Record<Friend["state"], string> = { ingame: "#7bdc6e", online: "#6fb8ff", away: "#f0c060", offline: "rgba(255,255,255,.55)" };

function avatarFace(g: CanvasRenderingContext2D, W: number, H: number, name: string, img: HTMLImageElement | null) {
  if (img) coverImg(g, img, 0, 0, W, H, 0.3);
  else {
    glass(g, W, H);
    g.save();
    g.font = `800 ${Math.min(W, H) * 0.5}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = hashPal(name)[1];
    g.fillText(name.slice(0, 1).toUpperCase(), W / 2, H * 0.42);
    g.restore();
  }
}

const FriendsPage = forwardRef<PageHandle, PageProps>(function FriendsPage(props, ref) {
  const { onCaption } = props;
  const friends = useFriends();
  const me = { name: readPersonaName(), avatar: useSteamStatus().avatar };
  const counts = { ingame: friends.filter((f) => f.state === "ingame").length, online: friends.filter((f) => f.state === "online").length };
  const ME_W = 1.15;
  const FW = HALF * 0.8;
  const pieces: Piece[] = [
    {
      id: "me", x: 0, y: 0, w: ME_W, h: FULL, focusable: true, key: `me|${friends.length}|${counts.ingame}|${counts.online}`,
      imgs: me.avatar ? [[me.avatar]] : undefined,
      draw: (g, W, H, [img]) => {
        avatarFace(g, W, H, me.name, img ?? null);
        scrim(g, W, H, 0.35, 0.8);
        title(g, me.name.toUpperCase(), W * 0.08, H * 0.68, W * 0.13, W * 0.84);
        small(g, "● ONLINE", W * 0.08, H * 0.68 + W * 0.085, W * 0.045, STATE_COLOR.online);
        const stats: [string, number][] = [["IN GAME", counts.ingame], ["ONLINE", counts.online], ["FRIENDS", friends.length]];
        stats.forEach(([l, n], i) => {
          const x = W * 0.08 + i * W * 0.3;
          title(g, String(n), x, H * 0.9, W * 0.1, W * 0.28);
          small(g, l, x, H * 0.9 + W * 0.05, W * 0.03);
        });
      },
    },
  ];
  friends.forEach((f, i) => {
    const art = f.appid ? [[`https://cdn.cloudflare.steamstatic.com/steam/apps/${f.appid}/library_600x900.jpg`]] : [];
    pieces.push({
      id: "f" + f.id, x: ME_W + GAP * 1.5 + Math.floor(i / 2) * (FW + GAP), y: i % 2 ? 0 : TOP, w: FW, h: HALF, focusable: true,
      key: `f${f.id}|${f.state}|${f.game ?? ""}`, imgs: [f.avatar ? [f.avatar] : [], ...art],
      draw: (g, W, H, [av, gameArt]) => {
        if (f.state === "ingame" && gameArt) {
          // in a game: that game's cover, with their picture as a badge
          coverImg(g, gameArt, 0, 0, W, H, 0.2);
          scrim(g, W, H, 0.2, 0.85);
          const s = W * 0.32;
          const x = W * 0.08;
          const y = H * 0.44 - s;
          g.save();
          g.beginPath();
          g.roundRect(x, y, s, s, s * 0.14);
          g.clip();
          g.translate(x, y);
          avatarFace(g, s, s, f.name, av ?? null);
          g.restore();
          g.save();
          g.strokeStyle = STATE_COLOR.ingame;
          g.lineWidth = 4;
          g.beginPath();
          g.roundRect(x, y, s, s, s * 0.14);
          g.stroke();
          g.restore();
        } else {
          avatarFace(g, W, H, f.name, av ?? null);
          if (f.state === "offline") {
            g.fillStyle = "rgba(30,34,60,.5)";
            g.fillRect(0, 0, W, H);
          }
          scrim(g, W, H, 0.4, 0.75);
        }
        title(g, f.name, W * 0.08, H * 0.76, W * 0.13, W * 0.84, 800, "left", 0.02);
        small(g, f.state === "ingame" && f.game ? f.game.toUpperCase() : STATE_LABEL[f.state], W * 0.08, H * 0.76 + W * 0.1, W * 0.056, STATE_COLOR[f.state], "left", W * 0.84);
      },
    });
  });
  const page = usePage(pieces, props, "me");
  const fr = friends.find((f) => "f" + f.id === page.focus);
  useEffect(() => onCaption(fr ? fr.name.toUpperCase() : "FRIENDS & CHAT"), [page.focus, fr?.name]);
  const act = () => {
    sfx("select");
    openPlace("friends");
  };
  useImperativeHandle(ref, () => ({
    fire(b) {
      if (b === "b") return false;
      if (b === "a") {
        act();
        return true;
      }
      return handled(page.move(b), b);
    },
    click(id) {
      if (id === page.focus) act();
      else page.setFocus(id);
    },
  }));
  return null;
});

// ───────────── Settings ─────────────
type Row =
  | { id: string; label: string; desc: string; glyph: IconPart[]; kind: "toggle"; key: keyof Settings }
  | { id: string; label: string; desc: string; glyph: IconPart[]; kind: "choice"; key: keyof Settings; options: [any, string][] }
  | { id: string; label: string; desc: string; glyph: IconPart[]; kind: "number"; key: keyof Settings; min: number; max: number; step: number }
  | { id: string; label: string; desc: string; glyph: IconPart[]; kind: "action"; run: () => void };

const ROWS: Row[] = [
  { id: "cards", label: "GAMES IN ROW", desc: "How many recent games stand in the row on Home.", glyph: S("M3 6h5v12H3Z M10 6h5v12h-5Z M17 6h4v12h-4Z"), kind: "number", key: "cards", min: 4, max: 30, step: 1 },
  { id: "morph", label: "COVER MORPH", desc: "How a card's picture changes between the big slot and a small one.", glyph: S("M4 5h10v14H4Z M14 9h6v6h-6"), kind: "choice", key: "cardMorph",
    options: [["same", "SAME ART"], ["swap", "SWAP"], ["flip", "FLIP"], ["blend", "BLEND"]] },
  { id: "stand", label: "CARDS", desc: "Cards stand on the hangar floor, or hang a hand's width above it.", glyph: S("M6 3h12v13H6Z M3 21h18"), kind: "choice", key: "cardStand",
    options: [["ground", "ON FLOOR"], ["hover", "HOVER"]] },
  { id: "menu", label: "MENU", desc: "Fold the menu into the left wall to give the cards more room.", glyph: S("M4 5h6v14H4Z M14 12h6 M17 9l3 3-3 3"), kind: "choice", key: "menuFolded",
    options: [[false, "OPEN"], [true, "FOLDED"]] },
  { id: "refl", label: "REFLECTIONS", desc: "Everything mirrored in the polished floor. Off saves battery.", glyph: S("M6 3h12v8H6Z M6 21h12v-6 M6 15v6"), kind: "toggle", key: "reflections" },
  { id: "flyby", label: "FLY-BY SHIPS", desc: "When Home sits idle for 20 seconds, a ship cruises past the cards now and then.", glyph: S("M2 14l9-3 11-1-4 3-9 2Z M6 17h8"), kind: "toggle", key: "flyby" },
  { id: "airship", label: "AIRSHIP", desc: "The airship drifting past the city window.", glyph: S("M3 11c0-3 4-5 9-5s9 2 9 5-4 5-9 5-9-2-9-5Z M9 16l-1 3h8l-1-3"), kind: "toggle", key: "airship" },
  { id: "fps", label: "60 FPS", desc: "Smoother motion, a little more battery.", glyph: S("M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 13l4-4"), kind: "toggle", key: "smooth" },
  { id: "sound", label: "SOUND", desc: "Interface sounds.", glyph: S("M4 9h4l5-4v14l-5-4H4Z M16 9c1.5 1.5 1.5 4.5 0 6 M19 6c3 3 3 9 0 12"), kind: "toggle", key: "sounds" },
  { id: "volume", label: "VOLUME", desc: "Interface sound volume.", glyph: S("M4 9h4l5-4v14l-5-4H4Z M17 12h4"), kind: "number", key: "volume", min: 0, max: 100, step: 10 },
  { id: "steam", label: "STEAM SETTINGS", desc: "Open the full Steam settings.", glyph: MENU[4].icon, kind: "action", run: () => openPlace("settings") },
];

const SettingsPage = forwardRef<PageHandle, PageProps>(function SettingsPage(props, ref) {
  const { onCaption, onEdit } = props;
  const s = useSettings();
  const [edit, setEdit] = useState(false);
  const [focusId, setFocusId] = useState(ROWS[0].id);
  useEffect(() => onEdit(edit), [edit]);
  useEffect(() => () => onEdit(false), []);
  const fr = ROWS.find((r) => r.id === focusId) ?? ROWS[0];
  const valueText = (r: Row) => {
    if (r.kind === "action") return "OPEN";
    const v = s[r.key] as any;
    if (r.kind === "toggle") return v ? "ON" : "OFF";
    if (r.kind === "choice") return r.options.find(([o]) => o === v)?.[1] ?? String(v);
    return String(v);
  };
  const HEAD_W = 1.15;
  const SW = 0.9;
  const pieces: Piece[] = [
    {
      id: "head", x: 0, y: 0, w: HEAD_W, h: FULL, key: "head|" + fr.id,
      draw: (g, W, H) => {
        glass(g, W, H, true);
        // the Feisar mark
        g.save();
        g.translate(W * 0.5, H * 0.2);
        const k = W * 0.0042;
        g.scale(k, k);
        g.translate(-50, -43);
        g.fillStyle = "#fff";
        g.shadowColor = "rgba(0,0,0,.3)";
        g.shadowBlur = 10;
        g.fill(new Path2D("M50 0 62 20 44 50 30 28Z M30 34 44 56 26 86 0 86Z M56 56 74 26 100 86 74 86Z"));
        g.restore();
        title(g, "FEISAR", W * 0.5, H * 0.4, W * 0.15, W * 0.84, 800, "center", 0.1);
        small(g, "HANGAR HOME · SETTINGS", W * 0.5, H * 0.4 + W * 0.07, W * 0.035, "rgba(255,255,255,.8)", "center");
        g.fillStyle = "rgba(255,255,255,.3)";
        g.fillRect(W * 0.08, H * 0.56, W * 0.84, 2);
        title(g, fr.label, W * 0.08, H * 0.66, W * 0.08, W * 0.84);
        wrap(g, fr.desc, W * 0.08, H * 0.66 + W * 0.085, W * 0.84, W * 0.05, W * 0.07, 4);
      },
    },
  ];
  ROWS.forEach((r, i) => {
    const val = valueText(r);
    const isEdit = edit && r.id === fr.id;
    const on = r.kind === "toggle" ? !!s[r.key] : true;
    pieces.push({
      id: r.id, x: HEAD_W + GAP * 1.5 + Math.floor(i / 2) * (SW + GAP), y: i % 2 ? 0 : TOP, w: SW, h: HALF, focusable: true,
      key: `${r.id}|${val}|${isEdit}`,
      draw: (g, W, H) => {
        glass(g, W, H, isEdit);
        const tx = isEdit ? "#fff" : INK;
        glyphAt(g, r.glyph, W, H, 0.3, 0.32, isEdit ? "#fff" : on ? CRIMSON : "#a3a6ba");
        title(g, r.label, W * 0.08, H * 0.7, W * 0.1, W * 0.84, 800, "left", 0.06, tx);
        if (r.kind === "number") {
          const t = (Number(s[r.key]) - r.min) / (r.max - r.min);
          g.fillStyle = isEdit ? "rgba(255,255,255,.3)" : "rgba(63,66,96,.15)";
          g.fillRect(W * 0.08, H * 0.82, W * 0.58, 6);
          g.fillStyle = isEdit ? "#fff" : "#d01f39";
          g.fillRect(W * 0.08, H * 0.82, W * 0.58 * t, 6);
          title(g, isEdit ? `◀ ${val} ▶` : val, W * 0.92, H * 0.86, W * 0.1, W * 0.3, 800, "right", 0.06, tx);
        } else pill(g, isEdit ? `◀ ${val} ▶` : val, W * 0.08, H * 0.77, W * 0.12, !isEdit && r.kind !== "action" && on, true);
      },
    });
  });
  const page = usePage(pieces, props, ROWS[0].id);
  useEffect(() => {
    if (page.focus && page.focus !== focusId) setFocusId(page.focus);
  }, [page.focus]);
  useEffect(() => onCaption(fr.label), [fr.id]);

  const change = (r: Row, d: number) => {
    if (r.kind === "action") return;
    const v = s[r.key] as any;
    let next: any = v;
    if (r.kind === "toggle") next = d === 0 ? !v : d > 0;
    else if (r.kind === "choice") {
      const k = r.options.findIndex(([o]) => o === v);
      next = r.options[Math.max(0, Math.min(r.options.length - 1, k + d))][0];
    } else next = Math.max(r.min, Math.min(r.max, v + d * r.step));
    if (next !== v) {
      updateSettings({ [r.key]: next } as Partial<Settings>);
      sfx("tick");
    }
  };
  const act = (r: Row) => {
    if (r.kind === "action") {
      sfx("select");
      r.run();
    } else if (r.kind === "toggle") change(r, 0);
    else {
      setEdit(true);
      sfx("select");
    }
  };
  useImperativeHandle(ref, () => ({
    fire(b) {
      if (edit) {
        if (b === "left" || b === "right") change(fr, b === "left" ? -1 : 1);
        else {
          setEdit(false);
          sfx("back");
        }
        return true;
      }
      if (b === "b") return false;
      if (b === "a") {
        act(fr);
        return true;
      }
      return handled(page.move(b), b);
    },
    click(id) {
      const r = ROWS.find((x) => x.id === id);
      if (!r) return;
      if (id === page.focus) act(r);
      else page.setFocus(id);
    },
  }));
  return null;
});

// ───────────── the open page ─────────────
export const Pages = forwardRef<PageHandle, PageProps & { page: PageId }>(function Pages({ page, ...rest }, ref) {
  const P = page === "library" ? LibraryPage : page === "store" ? StorePage : page === "friends" ? FriendsPage : page === "settings" ? SettingsPage : null;
  useEffect(() => {
    if (!P) rest.onSlabs([]);
  }, [P]);
  if (!P) return null;
  return <P key={page} ref={ref} {...rest} />;
});
