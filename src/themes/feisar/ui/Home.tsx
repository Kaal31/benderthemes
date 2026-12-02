// The hangar home. Layers, back to front, all in the reference image's 1672x941 space scaled to the screen width:
// the painted plate, the airship drifting past the city window, the towers and window frame (so the ship passes
// behind them), the 3D layer (menu panel, cards, floor), then the live status bar and button hints.
// Controls: left/right move along the cards (left of the first card enters the menu), up/down in the menu, A selects,
// B goes back, Y opens the game's page.
import { ThemeRoot } from "../../../input";
import { useHome } from "../../../common";
import { useReportFocus } from "../../../focus";
import { fmtTime, useSteamStatus, openNativeGameMenu } from "../../../steam";
import { openSteam } from "../../../library";
import { useAssets } from "../../../assets";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as fallbackArt from "../art/art";
import { adaptGame, openPlace, openStore, type Game, useBattery, useClock } from "../host";
import { updateSettings, useSettings } from "../settings";
import { useShips } from "../assets";
import { MENU } from "./menu";
import { EDIT_HINTS, PAGE_HINTS, PAGE_IDS, PageHandle, PageId, Pages } from "./Pages";
import type { SlabSpec } from "./Slabs";
import { DESIGN_H, DESIGN_W, Scene3D } from "./Scene3D";
import { sfx } from "./sfx";
import {GameDetails,DETAILS_CSS,type DetailsHandle} from "./GameDetails";
import {PreviewPages,PREVIEW_PAGES_CSS,type PreviewPage} from "./PreviewPages";

const NO_SHIPS: string[] = [];
/** ms without input before fly-bys may start */
const IDLE_AFTER = 20000;

type Btn = "up" | "down" | "left" | "right" | "a" | "b" | "y";
type Zone = "cards" | "menu" | "page";

// flat fallback only (no WebGL): where the menu rows sit in the reference
const ROWS: [number, number][] = [[283, 370], [372, 452], [454, 530], [532, 608], [610, 682]];

const ICONS = {
  home: <path d="M12 3 2.5 11.2h2.8V21h5.2v-6h3v6h5.2v-9.8h2.8Z" />,
  library: (
    <>
      <rect x="2.5" y="3" width="8" height="8" rx="1.4" />
      <rect x="2.5" y="13" width="8" height="8" rx="1.4" />
      <rect x="12.5" y="3" width="9" height="18" rx="1.4" />
      <rect x="15" y="9" width="4" height="2" rx=".6" fill="var(--panel)" />
    </>
  ),
  store: (
    <>
      <path d="M1.5 3h3.2l2.6 11.2h11.4l2.3-8.4H7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M7.3 6.6h13.4l-2 6.6H8.8Z" />
      <circle cx="9" cy="19.2" r="1.9" />
      <circle cx="17.6" cy="19.2" r="1.9" />
    </>
  ),
  friends: (
    <>
      <circle cx="8.6" cy="7.6" r="3.9" />
      <path d="M1 20.5c0-4.6 3.4-7.6 7.6-7.6s7.6 3 7.6 7.6Z" />
      <circle cx="16.8" cy="8.4" r="3.2" opacity=".85" />
      <path d="M17.8 20.5c0-3.2-.9-5.4-2.6-6.8 4.6-.9 7.8 1.8 7.8 6.8Z" opacity=".85" />
    </>
  ),
  settings: (
    <path
      fillRule="evenodd"
      d="M10.3 1.8h3.4l.6 2.9 1.8.8 2.5-1.6 2.4 2.4-1.6 2.5.8 1.8 2.9.6v3.4l-2.9.6-.8 1.8 1.6 2.5-2.4 2.4-2.5-1.6-1.8.8-.6 2.9h-3.4l-.6-2.9-1.8-.8-2.5 1.6-2.4-2.4 1.6-2.5-.8-1.8-2.9-.6v-3.4l2.9-.6.8-1.8-1.6-2.5 2.4-2.4 2.5 1.6 1.8-.8ZM12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z"
    />
  ),
};

function Icon({ name, size = 30 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      {ICONS[name]}
    </svg>
  );
}

const Search = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <circle cx="10.2" cy="10.2" r="6.6" />
    <path d="m15.2 15.2 5.6 5.6" />
  </svg>
);
const Wifi = ({ on }: { on: boolean }) => (
  <svg width="36" height="30" viewBox="0 0 26 22" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity={on ? 1 : 0.35}>
    <path d="M1.8 7.6a16 16 0 0 1 22.4 0" />
    <path d="M5.6 11.6a10.6 10.6 0 0 1 14.8 0" />
    <path d="M9.4 15.5a5.2 5.2 0 0 1 7.2 0" />
    <circle cx="13" cy="19.2" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);
const Pad = () => (
  <svg width="38" height="30" viewBox="0 0 30 22" fill="currentColor">
    <path d="M8.4 2.5h13.2c3.4 0 5.3 2.2 6.1 5.6l1.4 6.9c.6 3-1 5.3-3.4 5.3-1.7 0-2.8-1-3.8-2.5l-1.3-1.9h-11.2l-1.3 1.9c-1 1.5-2.1 2.5-3.8 2.5-2.4 0-4-2.3-3.4-5.3l1.4-6.9c.8-3.4 2.7-5.6 6.1-5.6Z" />
    <path d="M7.4 7.4h2.2v2.2h2.2v2.2h-2.2V14H7.4v-2.2H5.2V9.6h2.2Z" fill="var(--panel)" />
    <circle cx="21.6" cy="8.6" r="1.4" fill="var(--panel)" />
    <circle cx="24" cy="11.4" r="1.4" fill="var(--panel)" />
  </svg>
);
function Battery({ level, charging }: { level: number; charging: boolean }) {
  const w = Math.max(0.06, Math.min(1, level)) * 30;
  return (
    <svg width="46" height="26" viewBox="0 0 46 26">
      <rect x="1.5" y="3" width="38" height="20" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <rect x="41" y="9" width="3.5" height="8" rx="1.2" fill="currentColor" />
      <rect x="5" y="6.5" width={w} height="13" rx="1.6" fill={level < 0.15 && !charging ? "#c01f35" : "currentColor"} />
      {charging && <path d="M22 4.5 15.5 14h5l-1.5 7.5L25.5 12h-5Z" fill="#fff" stroke="currentColor" strokeWidth=".8" />}
    </svg>
  );
}

export function Home() {
  const s = useSettings();
  const art = useAssets("feisar-home");
  const {airship, frame, plate, towers} = {...fallbackArt,...art};
  const api = useHome();
  const all = useMemo(() => api.library.games.map(adaptGame), [api.library.games]);
  const games = useMemo(() => api.lib.games.slice(0, Math.max(4, s.cards)).map(adaptGame), [api.lib.games, s.cards]);
  const now = useClock();
  const battery = useBattery();
  const {online, avatar} = useSteamStatus();
  const [sel, setSel] = useState(0);
  const [zone, setZone] = useState<Zone>("cards");
  const [menu, setMenu] = useState(0);
  const [launching, setLaunching] = useState(false);
  const [preview,setPreview]=useState(false),[action,setAction]=useState(0);
  const [pagePreview,setPagePreview]=useState<{id:string;game:Game;store:boolean}|null>(null);
  const [showDetails,setShowDetails]=useState(false);
  const detailsRef=useRef<DetailsHandle>(null);
  const [subpage,setSubpage]=useState<PreviewPage|null>(null);
  const subpageRef=useRef<DetailsHandle>(null);
  const closePreview=()=>{setSubpage(null);setShowDetails(false);setPreview(false);setPagePreview(null);};
  const [page, setPage] = useState<PageId>("home");
  const pageIdx = PAGE_IDS.indexOf(page);
  const pageRef = useRef<PageHandle>(null);
  const [pageCaption, setPageCaption] = useState("");
  const [slabs, setSlabs] = useState<SlabSpec[]>([]);
  const [editing, setEditing] = useState(false);
  const [flat, setFlat] = useState(false);
  const shipPack = useShips(s.flyby);
  const shipUrls=shipPack.urls;
  // fly-bys only start once the home has been idle (no buttons, stick, clicks or taps) for IDLE_AFTER ms
  const lastInput = useRef(Date.now());
  const [idle, setIdle] = useState(false);
  const poke = useCallback(() => {
    lastInput.current = Date.now();
    setIdle(false);
  },[]);
  useEffect(() => {
    const iv = setInterval(() => setIdle(Date.now() - lastInput.current > IDLE_AFTER), 1000);
    const on = () => poke();
    addEventListener("pointerdown", on, true);
    addEventListener("keydown", on, true);
    addEventListener("wheel", on, true);
    return () => {
      clearInterval(iv);
      removeEventListener("pointerdown", on, true);
      removeEventListener("keydown", on, true);
      removeEventListener("wheel", on, true);
    };
  },[poke]);
  const root = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState({ w: 1280, h: 800 });
  useEffect(() => {
    const fit = () => setVp({ w: root.current?.clientWidth || innerWidth, h: root.current?.clientHeight || innerHeight });
    fit();
    const observer = new ResizeObserver(fit);
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  // fit the reference's width; on 16:10 the floor simply carries on below the painted plate
  const k = vp.w / DESIGN_W;
  const extH = Math.max(DESIGN_H, Math.ceil(vp.h / k));
  const cur = games[Math.min(sel, games.length - 1)];
  useReportFocus(page === "home" && zone === "cards" ? cur : undefined);
  const launchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(launchTimer.current), []);
  useEffect(() => {
    if (sel > games.length - 1 && games.length) setSel(games.length - 1);
  }, [games.length]);

  const play = (i: number) => {
    const g = pagePreview?.game ?? games[i];
    if (!g || launching) return;
    sfx("launch");setLaunching(true);
    launchTimer.current=setTimeout(()=>{setLaunching(false);closePreview();api.launch(g);},api.settings.animations?350:0);
  };
  // the menu switches between Home (the card row) and the other pages, which open in the hangar beside it
  const choose = (i: number) => {
    closePreview();
    sfx("select");
    if (flat && i) {
      const destination = PAGE_IDS[i];
      if (destination === "settings") api.openSettings();
      else if (destination !== "home") openSteam(destination);
      return;
    }
    setPage(PAGE_IDS[i]);
    setZone(i ? "page" : "cards");
  };
  /** back to the menu, on the current page's row */
  const toMenu = () => {
    if (s.menuFolded) updateSettings({ menuFolded: false });
    setZone("menu");
    setMenu(pageIdx);
    sfx("back");
  };

  const openPreview=()=>{if(cur){setAction(0);setPreview(true);sfx("select");}};
  const previewGame=pagePreview?.game??cur;
  const ownedPreview=!pagePreview?.store||all.some(game=>game.appid===previewGame?.appid);
  const actions=previewGame?[
    ...(pagePreview?.store?[{label:"View in Steam Store",run:()=>openStore(`https://store.steampowered.com/app/${previewGame.appid}/`)}]:[]),
    ...(!pagePreview?.store||previewGame.installed?[{label:previewGame.installed?"Play":"Install / Play",run:()=>play(sel)}]:[]),
    ...(ownedPreview?[{label:"Properties / Steam options",run:()=>setSubpage('options')}]:[]),
    {label:"Game details",run:()=>setShowDetails(true)},
    ...(ownedPreview?[{label:"Achievements",run:()=>setSubpage('achievements')}]:[]),
    ...(pagePreview?.store&&!previewGame.shortcut?[{label:"Watch trailer",run:()=>setSubpage('trailer')}]:[]),
    {label:"Screenshots",run:()=>setSubpage('screenshots')},
  ]:[];
  const fire = (b: Btn) => {
    poke();
    if(subpage){subpageRef.current?.fire(b);return;}
    if(showDetails){detailsRef.current?.fire(b);return;}
    if (launching) {
      if (b === "b") {clearTimeout(launchTimer.current);setLaunching(false);}
      return;
    }
    if(preview){
      if(b==="b"){closePreview();sfx("back");}
      else if(b==="up"||b==="down"){setAction(i=>Math.max(0,Math.min(actions.length-1,i+(b==="up"?-1:1))));sfx("move");}
      else if(b==="a")actions[action]?.run();
      return;
    }
    if (zone === "page") {
      if (!pageRef.current?.fire(b) && (b === "left" || b === "b")) toMenu();
      return;
    }
    if (zone === "cards") {
      if (b === "left") {
        if (sel > 0) {
          setSel(sel - 1);
          sfx("move");
        } else {
          // past the first card: into the menu, unfolding it from the left wall if it was folded away
          if (s.menuFolded) updateSettings({ menuFolded: false });
          setZone("menu");
          setMenu(0);
          sfx("tick");
        }
      } else if (b === "right") {
        if (sel < games.length - 1) {
          setSel(sel + 1);
          sfx("move");
        }
      } else if (b === "a") openPreview();
      else if (b === "y" && cur) {
        sfx("select");
        api.details(cur);
      } else if (b === "b") {
        if (sel > 0) {
          setSel(0);
          sfx("back");
        }
      } else if ((b === "up" || b === "down") && !s.menuFolded) {
        setZone("menu");
        setMenu(b === "down" ? 1 : 0);
        sfx("tick");
      }
    } else {
      if (b === "left") {
        // fold the menu shut into the left wall; the cards take over its space
        updateSettings({ menuFolded: true });
        setZone(page === "home" ? "cards" : "page");
        setMenu(pageIdx);
        sfx("back");
        return;
      }
      if (b === "up" || b === "down") {
        const n = Math.max(0, Math.min(MENU.length - 1, menu + (b === "up" ? -1 : 1)));
        if (n !== menu) {
          setMenu(n);
          sfx("tick");
        }
      } else if (b === "right" || b === "b") {
        setZone(page === "home" ? "cards" : "page");
        setMenu(pageIdx);
        sfx(b === "b" ? "back" : "tick");
      } else if (b === "a") choose(menu);
    }
  };

  const hi = zone === "menu" ? menu : pageIdx;
  const time = fmtTime(now, api.settings.clock24);

  return (
    <ThemeRoot onInput={p => {
      if (p.btn === "menu" && !p.repeat) {api.openSettings(); return true;}
      switch (p.btn) {
        case "up": case "down": case "left": case "right": case "a": case "b": case "y":
          if (!p.repeat || !["a","b","y"].includes(p.btn)) fire(p.btn);
          return true;
      }
      return false;
    }} hints={{a:"Select",b:"Back",y:"Game details",menu:"Theme options"}}>
    <div ref={root} data-fh-root="" data-fh-page={page} data-fh-preview={preview} className={"fh-root" + (zone === "menu" ? " menu" : "")}>
      <style>{CSS}</style>
      <div className="fh-stage" style={{ transform: `translateX(-50%) scale(${k})`, height: extH }}>
        <img className="fh-plate" src={plate} draggable={false} />
        {s.airship && api.settings.animations && !preview && (
          <div className="fh-sky">
            <img className="fh-ship" src={airship} draggable={false} />
          </div>
        )}
        <img className="fh-towers" src={towers} draggable={false} />
        <img className="fh-frame" src={frame} draggable={false} />
        {!flat ? (
          <Scene3D
            plate={plate}
            games={games}
            sel={sel}
            active={zone === "cards"}
            away={page !== "home"}
            page={page}
            slabs={slabs}
            onSlab={(id) => {
              if(preview)return;
              setZone("page");
              pageRef.current?.click(id);
            }}
            launching={launching}
            preview={preview}
            previewSlab={pagePreview?.id}
            playSelected={action===0}
            onPlay={()=>play(sel)}
            onPlayFocus={()=>setAction(0)}
            reflections={s.reflections}
            fps={s.smooth ? 60 : 30}
            height={extH}
            scale={Math.min(1.25, k * (devicePixelRatio || 1))}
            onPick={(i) => {
              if (i === sel) openPreview();
              else {
                setSel(i);
                setZone("cards");
                sfx("move");
              }
            }}
            onFail={() => setFlat(true)}
            menu={hi}
            menuActive={zone === "menu"}
            folded={s.menuFolded}
            morph={s.cardMorph}
            stand={s.cardStand}
            ships={s.flyby && api.settings.animations ? shipUrls : NO_SHIPS}
            idle={idle && page === "home" && !preview}
            onMenu={(i) => {
              setMenu(i);
              choose(i);
            }}
          />
        ) : (
          <div className="fh-flat" style={{ top: 0, height: extH }}>
            {games.slice(sel, sel + 4).map((g, i) => (
              <img key={g.appid} src={i ? g.portrait[0] : g.hero[0]} className={i ? "small" : "big"} onClick={() => (i ? setSel(sel + i) : openPreview())} />
            ))}
            {preview&&cur&&<button aria-label="Play" className="fh-flat-play" data-selected={action===0} onPointerEnter={()=>setAction(0)} onClick={()=>play(sel)}>▶ PLAY</button>}
          </div>
        )}
        {flat && (
          <div className="fh-flatmenu">
            {MENU.map((m, i) => (
              <div key={m.label} className={"fh-item" + (i === hi ? " on" : "")} style={{ top: ROWS[i][0], height: ROWS[i][1] - ROWS[i][0] }}
                onClick={() => { setMenu(i); choose(i); }}>
                <span>{m.label}</span>
              </div>
            ))}
          </div>
        )}

        {!flat && (
          <Pages ref={pageRef} page={page} games={all} folded={s.menuFolded} onCaption={setPageCaption} onSlabs={setSlabs} onEdit={setEditing}
            onClosePreview={closePreview} onPreview={(id,game,store=false,details=false)=>{setShowDetails(details);setPagePreview({id,game,store});setAction(0);setPreview(true);sfx("select");}} />
        )}

        {preview&&previewGame&&!showDetails&&!subpage&&<div className="fh-preview" role="dialog" aria-label={'Game preview: '+previewGame.name}>
          <h1>{previewGame.name}</h1><p>{previewGame.shortcut?"Non-Steam game":previewGame.installed?"Ready to play":pagePreview?.store?"Steam Store":"In your library"}</p>
          <div className="fh-preview-actions">{actions.slice(pagePreview?0:1).map((item,j)=>{const i=j+(pagePreview?0:1);return <button key={item.label} data-selected={action===i} onPointerEnter={()=>setAction(i)} onFocus={()=>setAction(i)} onClick={item.run}>{item.label}</button>;})}</div>
          <button className="fh-preview-back" onClick={()=>{closePreview();poke();}}>B - Back to covers</button>
        </div>}
        {preview&&previewGame&&showDetails&&!subpage&&<GameDetails ref={detailsRef} game={previewGame} store={!!pagePreview?.store} onBack={()=>setShowDetails(false)} onStore={()=>openStore(`https://store.steampowered.com/app/${previewGame.appid}/`)} onTrailer={()=>setSubpage('trailer')}/>}
        {preview&&previewGame&&subpage&&<PreviewPages ref={subpageRef} game={previewGame} store={!!pagePreview?.store} page={subpage} onBack={()=>setSubpage(null)} onNative={()=>openNativeGameMenu(previewGame.appid,previewGame.overview,root.current??undefined)}/>}
        {shipPack.status!=="ready"&&shipPack.status!=="off"&&<div className="fh-model-status" role="status">{shipPack.status==="loading"?"Downloading ship models...":<>Ship models unavailable. <button onClick={shipPack.retry}>Retry download</button></>}</div>}
        {/* folded menu: a slim glass tab on the left edge opens it again */}
        {!flat && (
          <div
            className={"fh-tab" + (s.menuFolded ? " on" : "")}
            onClick={() => {
              updateSettings({ menuFolded: false });
              setZone("menu");
              setMenu(0);
              sfx("tick");
            }}
          >
            <svg width="22" height="34" viewBox="0 0 22 34"><path d="M6 5l11 12-11 12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        )}

        {/* the frosted top bar from the concept: a real pane of glass that blurs what's behind it (the stripe shows
            through it lighter, as in the concept), running from the badge to the right edge behind the status icons */}
        <div className="fh-topglass" />

        {/* status */}
        <div className="fh-status">
          <span className="fh-ic" onClick={() => openPlace("search")}><Search /></span>
          <span className="fh-ic"><Wifi on={online} /></span>
          <span className="fh-ic"><Pad /></span>
          <span className="fh-ic">{battery ? <Battery level={battery.level} charging={battery.charging} /> : <Battery level={1} charging={false} />}</span>
          <span className="fh-time">{time}</span>
          <span className="fh-avatar" onClick={() => openPlace("mainmenu")}>{avatar ? <img src={avatar} /> : <Icon name="friends" size={28} />}</span>
        </div>
      </div>

      {/* hints, pinned to the bottom of the screen */}
      <div className="fh-hints" style={{ transform: `scale(${k})` }}>
        <div className="fh-hintbar">
          {zone === "page" && page !== "home" ? (
            (preview ? [["A",launching?"LAUNCHING":"SELECT"],["B","BACK"]] : editing ? EDIT_HINTS : PAGE_HINTS[page]).map(([k, l]) => <span key={l}><i className={k.length > 1 ? "w" : ""}>{k}</i>{l}</span>)
          ) : (
            <>
              <span><i>A</i>{zone === "cards" ? (launching ? "LAUNCHING" : preview ? "SELECT" : "PREVIEW") : "SELECT"}</span>
              <span><i>B</i>BACK</span>
              {zone === "menu" && <span><i>◀</i>FOLD</span>}
              {zone === "cards" && cur && <span><i>Y</i>DETAILS</span>}
            </>
          )}
        </div>
      </div>
      <div className="fh-caption" style={{ transform: `scale(${k})` }}>{page !== "home" ? pageCaption : cur ? cur.name.toUpperCase() : "NO GAMES FOUND"}</div>
    </div>
    </ThemeRoot>
  );
}

const CSS = `
${DETAILS_CSS}
${PREVIEW_PAGES_CSS}
@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&display=swap');
.fh-cover-play{position:absolute;left:0;top:0;z-index:11;transform-origin:0 0;padding:0;border:0;border-radius:44px;background:transparent;cursor:pointer;outline:none}.fh-cover-play[data-selected=true],.fh-cover-play:hover,.fh-cover-play:focus-visible{box-shadow:inset 0 0 0 5px #b8192f,0 0 12px #fff8}.fh-cover-play[hidden]{display:none}
.fh-preview{z-index:12;left:1240px;top:290px;width:380px;padding:0;animation:fh-actions-in .22s ease-out}@keyframes fh-actions-in{from{opacity:0;translate:30px 0}to{opacity:1;translate:0 0}}
.fh-preview h1{margin:0;font-size:24px;line-height:1.15;text-shadow:0 1px 2px #fff}.fh-preview p{font-size:16px;opacity:.7}
.fh-preview-actions{display:grid;gap:8px}.fh-preview button{font-size:18px;font-weight:600;font-family:inherit;padding:12px 18px;border-radius:0;border:1px solid #fff9;background:linear-gradient(120deg,#f6f7ffe8,#d7dceddd);clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%);color:var(--ink);text-align:left;cursor:pointer}
.fh-preview-actions button[data-selected=true]{background:linear-gradient(100deg,#a8132b,#c7243f);color:white;box-shadow:0 4px 14px #b8192f28}.fh-preview-back{margin-top:18px}.fh-model-status{z-index:10;left:30px;bottom:90px;font-size:16px;background:#eef0f6dd;padding:8px 12px;border-radius:7px}.fh-model-status button{font:inherit;background:transparent;border:0;color:#b8192f;cursor:pointer}
.fh-root{position:absolute;inset:0;overflow:hidden;background:#c4c3db;user-select:none;z-index:1;--ink:#3f4260;--panel:#eef0f6;--red:#b8192f;
  font-family:'Montserrat','Segoe UI',Arial,sans-serif;color:var(--ink)}
.fh-stage{position:absolute;left:50%;top:0;width:${DESIGN_W}px;transform-origin:50% 0;background:#c4c3db} /* the extended floor's own colour, for screens taller than 16:10 */
.fh-stage>*{position:absolute}
.fh-plate{left:0;top:0;width:${DESIGN_W}px;height:1161px} /* the concept plus painted floor extended downward */
.fh-sky{left:1000px;top:85px;width:${DESIGN_W - 1000}px;height:330px;overflow:hidden}
/* the airship flies in from the right, shrinking as it heads away, passes behind the tall tower and on into the
   window's left corner, behind the spire, until the frame hides it */
.fh-ship{position:absolute;left:300px;top:0;width:295px;transform-origin:50% 50%;
  animation:fh-ship 120s linear -30s infinite, fh-bob 7s ease-in-out infinite alternate;will-change:transform}
@keyframes fh-ship{
  0%{translate:420px -14px;scale:1.08}
  45%{translate:-60px 10px;scale:.78}
  70%{translate:-250px 28px;scale:.6}
  100%{translate:-470px 44px;scale:.46}}
.fh-towers{left:1080px;top:86px;width:182px;pointer-events:none}
@keyframes fh-bob{to{transform:translateY(5px) rotate(.6deg)}}
.fh-frame{left:1000px;top:0;width:${DESIGN_W - 1000}px}
.fh-3d{left:0;top:0}
.fh-flatmenu{left:0;top:0;width:360px;height:760px}
.fh-tab{left:0;top:420px;width:46px;height:120px;display:grid;place-items:center;color:#fff;cursor:pointer;
  background:linear-gradient(90deg,#8e0d22,#b0172d);clip-path:polygon(0 0,70% 0,100% 18%,100% 82%,70% 100%,0 100%);
  box-shadow:0 6px 18px #6a0a1a55;opacity:0;transform:translateX(-50px);pointer-events:none;transition:opacity .3s,transform .35s cubic-bezier(.3,.7,.2,1)}
.fh-tab.on{opacity:1;transform:none;pointer-events:auto;transition-delay:.2s}
.fh-flatmenu .fh-item{position:absolute}
.fh-item.on{background:#c11c33}
.fh-item{left:0;width:300px;display:flex;align-items:center;gap:22px;padding-left:46px;box-sizing:border-box;color:#55586f;cursor:pointer}
.fh-item svg{flex:none;width:40px;opacity:.9}
.fh-item span{font-size:23px;font-weight:600;letter-spacing:.07em}
.fh-item.on{color:#fff}
.fh-item.on svg{opacity:1}
.fh-topglass{left:436px;top:0;width:${DESIGN_W - 436}px;height:90px;pointer-events:none;
  clip-path:polygon(26px 0,100% 0,100% 100%,0 100%);
  /* a faint sheet over the wall and stripe on the left, denser glass behind the status icons, as in the concept */
  background:linear-gradient(90deg,rgba(255,255,255,.2) 0%,rgba(255,255,255,.2) 46%,rgba(250,251,255,.52) 58%,rgba(246,247,253,.56) 100%);
  -webkit-backdrop-filter:blur(2.5px);backdrop-filter:blur(2.5px);
  box-shadow:inset 0 -2px 0 rgba(255,255,255,.9),inset 0 -6px 10px -6px rgba(255,255,255,.7)}
.fh-status{left:1180px;top:22px;height:56px;width:470px;display:flex;align-items:center;justify-content:space-between;color:var(--ink)}
.fh-ic{display:grid;place-items:center;cursor:pointer}
.fh-time{font-size:27px;font-weight:600;letter-spacing:.03em;min-width:80px;text-align:center}
.fh-avatar{width:44px;height:44px;border-radius:6px;overflow:hidden;display:grid;place-items:center;background:#c9cede;box-shadow:0 0 0 2px #ffffffaa,0 3px 8px #2a2f5533;cursor:pointer}
.fh-avatar img{width:100%;height:100%;object-fit:cover}
.fh-flat{left:0;width:${DESIGN_W}px;display:flex;align-items:center;gap:20px;padding-left:380px;box-sizing:border-box}
.fh-flat img{border-radius:12px;box-shadow:0 0 0 6px #fff,0 10px 30px #2a2f5544}
.fh-flat .big{height:380px;width:620px;object-fit:cover}
.fh-flat .small{height:240px;width:200px;object-fit:cover}
.fh-flat-play{position:absolute;left:410px;top:calc(50% + 110px);padding:14px 30px;border:0;border-radius:40px;font:700 24px inherit;background:#f6f7fc;color:#2a2c48;cursor:pointer}.fh-flat-play[data-selected=true]{outline:3px solid #b8192f}
.fh-hints{position:absolute;left:0;bottom:0;transform-origin:0 100%}
.fh-hintbar{height:79px;width:${DESIGN_W}px;display:flex;align-items:center;gap:52px;padding-left:56px;box-sizing:border-box;
  background:linear-gradient(180deg,rgba(250,251,255,.62),rgba(236,238,247,.74));
  -webkit-backdrop-filter:blur(10px) saturate(1.1);backdrop-filter:blur(10px) saturate(1.1);
  box-shadow:inset 0 2px 0 rgba(255,255,255,.95),inset 0 3px 8px -4px rgba(255,255,255,.8),0 -1px 0 rgba(150,156,190,.25)}
.fh-hintbar span{display:flex;align-items:center;gap:12px;font-size:19px;font-weight:600;letter-spacing:.06em;white-space:nowrap}
.fh-hintbar i.w{width:auto;padding:0 9px;border-radius:15px;font-size:12px}
.fh-hintbar i{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#33365a;color:#fff;font:700 16px 'Montserrat',Arial;font-style:normal}
.fh-caption{position:absolute;right:0;bottom:0;transform-origin:100% 100%;padding:0 54px 28px 0;z-index:1;font-size:18px;font-weight:600;letter-spacing:.1em;color:#7d809a;
  max-width:700px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (prefers-reduced-motion: reduce){.fh-ship{animation-duration:400s,7s}}
`;
