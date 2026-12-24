// Rewind Explorer runs inside the glass. Sites may refuse framing, so
// the viewer can explicitly open the same HTTP(S) address in Steam.
import { Navigation } from "@decky/ui";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { uiSound } from "../host";
import { catSticker } from "../scene/sticker";

type Inner = { fire(b: string): boolean; hints: string[][] };

const HOME = "about:home";
const HOME_TITLE = "Welcome to the Information Superhighway!";
const SEARCH = (q: string) => `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(q)}`;
const COOL: { name: string; url: string; blurb: string }[] = [
  { name: "Space Jam", url: "https://www.spacejam.com/1996/", blurb: "the 1996 movie site, still up" },
  { name: "Wikipedia", url: "https://en.wikipedia.org/", blurb: "the free encyclopedia" },
  { name: "The Wayback Machine", url: "https://web.archive.org/", blurb: "the web as it was" },
  { name: "The Old Net", url: "https://theoldnet.com/", blurb: "browse the 90s web" },
  { name: "Windows 93", url: "https://www.windows93.net/", blurb: "an operating system, sort of" },
  { name: "neal.fun", url: "https://neal.fun/", blurb: "toys for the mind" },
  { name: "Hacker News", url: "https://news.ycombinator.com/", blurb: "what the nerds are reading" },
  { name: "YouTube", url: "https://m.youtube.com/", blurb: "videos" },
  { name: "Steam Community", url: "https://steamcommunity.com/", blurb: "your friends and groups" },
];

/** what was typed in the address bar, as an address: a web address as is, a bare domain with https, anything else a search */
export function toUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^about:home$/i.test(t)) return HOME;
  if (/^https?:\/\//i.test(t)) {
    try {
      return new URL(t).href;
    } catch {
      return SEARCH(t);
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^\s/]+\.[a-z]{2,}(:\d+)?(\/|$)/i.test(t)) return SEARCH(t); // no other schemes
  if (!/\s/.test(t) && /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t)) return "https://" + t;
  return SEARCH(t);
}

const CSS = `
.rw-ie{position:absolute;inset:0;display:flex;flex-direction:column;background:#c0c0c0;color:#000;font:400 17px/1.2 Tahoma,"MS Sans Serif",Verdana,Arial,sans-serif;
  border:2px solid;border-color:#dfdfdf #0a0a0a #0a0a0a #dfdfdf;box-shadow:inset 1px 1px #fff,inset -1px -1px #808080}
.rw-ie *{box-sizing:border-box}
.rw-ie .tb{height:30px;flex:none;margin:3px 3px 0;display:flex;align-items:center;gap:6px;padding:0 3px 0 6px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700;font-size:16px}
.rw-ie .tb .t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-ie .tb .w{width:24px;height:21px;display:flex;align-items:center;justify-content:center;background:#c0c0c0;color:#000;font:700 14px/1 Tahoma,sans-serif;
  border:1px solid;border-color:#fff #0a0a0a #0a0a0a #fff;box-shadow:inset -1px -1px #808080}
.rw-ie .mb{flex:none;display:flex;gap:2px;padding:3px 4px 2px;font-size:16px}
.rw-ie .mb span{padding:1px 9px}
.rw-ie .mb u{text-decoration:underline}
.rw-ie .bar{flex:none;margin:0 3px;border:1px solid;border-color:#808080 #fff #fff #808080;box-shadow:inset 1px 1px #fff;display:flex;align-items:stretch}
.rw-ie .tools{display:flex;gap:2px;padding:3px 4px;flex:1}
.rw-ie .btn{width:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:13px;border:1px solid transparent;cursor:pointer;padding:3px 0}
.rw-ie .btn:hover,.rw-ie .btn.hot{border-color:#fff #808080 #808080 #fff}
.rw-ie .btn:active{border-color:#808080 #fff #fff #808080}
.rw-ie .btn.off{color:#808080;filter:grayscale(1) opacity(.55)}
.rw-ie .btn svg{width:30px;height:30px;shape-rendering:crispEdges}
.rw-ie .sep{width:2px;margin:4px 3px;border-left:1px solid #808080;border-right:1px solid #fff}
.rw-ie .throb{width:62px;flex:none;margin:3px;background:#000;border:1px solid;border-color:#808080 #fff #fff #808080;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}
.rw-ie .throb .globe{width:40px;height:40px}
.rw-ie .throb.busy .spin{animation:rwie-spin 1.1s linear infinite}
.rw-ie .throb .comet{position:absolute;inset:0;opacity:0}
.rw-ie .throb.busy .comet{opacity:1;animation:rwie-orb 0.9s linear infinite}
@keyframes rwie-spin{from{transform:translateX(0)}to{transform:translateX(-20px)}}
@keyframes rwie-orb{from{transform:rotate(0)}to{transform:rotate(360deg)}}
.rw-ie .addr{display:flex;align-items:center;gap:8px;padding:4px 6px;flex:1}
.rw-ie .addr .lb{font-size:15px}
.rw-ie .field{flex:1;height:30px;background:#fff;display:flex;align-items:center;gap:6px;padding:0 6px;font-size:16px;cursor:text;white-space:nowrap;overflow:hidden;
  border:2px solid;border-color:#808080 #fff #fff #808080;box-shadow:inset 1px 1px #0a0a0a}
.rw-ie .field .u{overflow:hidden;text-overflow:ellipsis}
.rw-ie .cur{animation:rwie-cur 1s steps(1) infinite;margin-left:1px}
@keyframes rwie-cur{50%{opacity:0}}
.rw-ie .field.typing{box-shadow:inset 1px 1px #0a0a0a,0 0 0 2px #000080}
.rw-ie .go{height:30px;padding:0 14px;display:flex;align-items:center;font-size:15px;cursor:pointer;border:1px solid;border-color:#fff #0a0a0a #0a0a0a #fff;box-shadow:inset -1px -1px #808080}
.rw-ie .view{position:relative;flex:1;min-height:0;margin:3px 3px 0;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080;box-shadow:inset 1px 1px #0a0a0a;overflow:hidden}
.rw-ie .view iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
.rw-ie .sb{flex:none;height:28px;margin:3px;display:flex;gap:3px;font-size:14px}
.rw-ie .sb > div{display:flex;align-items:center;gap:6px;padding:0 8px;border:1px solid;border-color:#808080 #fff #fff #808080;white-space:nowrap;overflow:hidden}
.rw-ie .sb .msg{flex:1;text-overflow:ellipsis}
.rw-ie .sb .prog{width:150px;padding:3px}
.rw-ie .sb .prog i{display:inline-block;width:10px;height:100%;margin-right:2px;background:#000080}
.rw-ie .card{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#008080}
.rw-ie .dlg{width:min(86%,520px);background:#c0c0c0;border:2px solid;border-color:#dfdfdf #0a0a0a #0a0a0a #dfdfdf;box-shadow:inset 1px 1px #fff,inset -1px -1px #808080,4px 4px 0 rgba(0,0,0,.35)}
.rw-ie .dlg .tb{margin:3px}
.rw-ie .dlg .in{display:flex;gap:16px;align-items:flex-start;padding:14px 18px 6px;font-size:16px;line-height:1.35}
.rw-ie .dlg .ok{margin:10px auto 14px;width:110px;height:32px;display:flex;align-items:center;justify-content:center;border:1px solid;border-color:#fff #0a0a0a #0a0a0a #fff;box-shadow:inset -1px -1px #808080,0 0 0 1px #000}
.rw-ie .loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#808080;font-size:16px}

/* the home page */
.rw-hp{position:absolute;inset:0;overflow:hidden;color:#fff;font:400 17px/1.3 "Times New Roman",Times,serif;
  background-color:#000018;background-image:radial-gradient(1px 1px at 12px 18px,#fff,transparent),radial-gradient(1px 1px at 64px 52px,#cfd8ff,transparent),
  radial-gradient(2px 2px at 90px 12px,#fff,transparent),radial-gradient(1px 1px at 34px 80px,#fff,transparent),radial-gradient(1px 1px at 110px 96px,#ffe9a8,transparent);background-size:120px 110px}
.rw-hp .in{position:absolute;inset:0;padding:12px 18px;display:flex;flex-direction:column;align-items:center;gap:8px}
.rw-hp h1{margin:2px 0 0;font:900 30px/1 "Comic Sans MS","Arial Black",sans-serif;text-align:center;letter-spacing:.02em;
  background:linear-gradient(90deg,#ff2a2a,#ff9a1f,#ffee2a,#36e83a,#1fa8ff,#b14dff,#ff2a2a);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
  animation:rwhp-rb 4s linear infinite;filter:drop-shadow(2px 2px 0 #300060)}
@keyframes rwhp-rb{to{background-position:-200% 0}}
.rw-hp .fly{position:relative;height:40px;width:100%;overflow:hidden}
.rw-hp .fly img{position:absolute;top:0;height:40px;animation:rwhp-fly 9s linear infinite;image-rendering:pixelated}
@keyframes rwhp-fly{from{left:-120px}to{left:100%}}
.rw-hp .srch{display:flex;gap:8px;align-items:center;font:700 16px Arial,sans-serif;color:#ffee2a}
.rw-hp .srch .box{width:300px;height:30px;background:#fff;color:#000;padding:4px 8px;font:400 16px Arial,sans-serif;border:2px inset #c0c0c0;cursor:text}
.rw-hp .srch .b{background:#c0c0c0;color:#000;font:400 15px Arial,sans-serif;padding:5px 12px;border:2px outset #fff;cursor:pointer}
.rw-hp .on .box,.rw-hp .on .b{outline:2px dotted #ffee2a;outline-offset:2px}
.rw-hp .cool{width:100%;max-width:760px;border:3px ridge #b0b0ff;background:rgba(0,0,40,.6);padding:6px 10px}
.rw-hp .cool .hd{font:700 18px Arial,sans-serif;color:#7dff8c;text-align:center;margin-bottom:4px}
.rw-hp .cool .hd .blink{animation:rwhp-bl 1s steps(1) infinite}
@keyframes rwhp-bl{50%{visibility:hidden}}
.rw-hp .grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px}
.rw-hp .lk{display:flex;gap:6px;align-items:baseline;padding:1px 6px;cursor:pointer;white-space:nowrap;overflow:hidden}
.rw-hp .lk a{color:#8fd0ff;text-decoration:underline;font-weight:700}
.rw-hp .lk .d{color:#c9cdf5;font-size:14px;overflow:hidden;text-overflow:ellipsis}
.rw-hp .lk.on{background:#000080;outline:1px dotted #fff}
.rw-hp .lk.on a{color:#fff}
.rw-hp .foot{display:flex;gap:14px;align-items:center;font:400 13px Arial,sans-serif;color:#c9cdf5;margin-top:auto}
.rw-hp .ctr{display:inline-flex;gap:1px;background:#000;padding:2px;border:2px inset #808080}
.rw-hp .ctr b{font:700 15px "Courier New",monospace;color:#7dff8c;background:#032;padding:0 3px}
.rw-hp .uc{height:16px;width:120px;background:repeating-linear-gradient(45deg,#000 0 10px,#ffd400 10px 20px);border:1px solid #000}
`;

// ───────────── toolbar pictures (pixel style) ─────────────
const Icon = ({ k }: { k: string }) => {
  const P = (d: string, f: string) => <path d={d} fill={f} />;
  return (
    <svg viewBox="0 0 16 16">
      {k === "back" && <>{P("M2 8l6-6v4h6v4H8v4z", "#0a7a0a")}{P("M3 8l5-5v3h1L4 8l4 4v-1z", "#3fd13f")}</>}
      {k === "fwd" && <>{P("M14 8L8 2v4H2v4h6v4z", "#0a7a0a")}{P("M13 8L8 3v3H7l5 2-4 4v-1z", "#3fd13f")}</>}
      {k === "stop" && <>{P("M5 1h6l4 4v6l-4 4H5l-4-4V5z", "#b00000")}{P("M5 4h2v2h2V4h2v2h-1v2h1v2h-2V9H7v1H5V8h1V6H5z", "#fff")}</>}
      {k === "reload" && <>{P("M8 2a6 6 0 016 6h-2a4 4 0 00-4-4V2z", "#1f5fd1")}{P("M11 4h4V0z", "#1f5fd1")}{P("M8 14a6 6 0 01-6-6h2a4 4 0 004 4v2z", "#1f5fd1")}{P("M5 12H1v4z", "#1f5fd1")}</>}
      {k === "home" && <>{P("M8 1l7 7h-2v7H3V8H1z", "#7a3a10")}{P("M4 8h8v6H4z", "#f2d28c")}{P("M7 10h2v4H7z", "#7a3a10")}{P("M11 2h2v4l-2-2z", "#555")}</>}
      {k === "search" && <>{P("M6 1a5 5 0 110 10A5 5 0 016 1zm0 2a3 3 0 100 6 3 3 0 000-6z", "#333")}{P("M5 3h2v2H5z", "#bfe6ff")}{P("M10 10l1-1 4 4-2 2-4-4z", "#7a3a10")}</>}
      {k === "fav" && <>{P("M8 1l2 5h5l-4 3 2 6-5-4-5 4 2-6-4-3h5z", "#c89a00")}{P("M8 3l1.4 3.6H13l-3 2.2 1.3 4L8 10.5", "#ffe14a")}</>}
      {k === "info" && <>{P("M8 1a7 7 0 110 14A7 7 0 018 1z", "#fff")}{P("M8 2a6 6 0 110 12A6 6 0 018 2z", "#1f5fd1")}{P("M7 4h2v2H7zM7 7h2v5H7z", "#fff")}</>}
    </svg>
  );
};

/** the spinning globe in the corner (the meridians slide past) */
const Globe = () => (
  <svg className="globe" viewBox="0 0 20 20">
    <defs>
      <clipPath id="rwie-g">
        <circle cx="10" cy="10" r="8.5" />
      </clipPath>
    </defs>
    <circle cx="10" cy="10" r="8.5" fill="#1f5fd1" />
    <g clipPath="url(#rwie-g)">
      <g className="spin">
        {[0, 20].map((o) => (
          <g key={o} transform={`translate(${o} 0)`}>
            <path d="M3 5h5v3H6v3H3zM11 9h4v6h-3v-2h-1zM14 3h3v3h-3z" fill="#3fd13f" />
            {[2, 7, 12, 17].map((x) => (
              <rect key={x} x={x} y="0" width="0.6" height="20" fill="rgba(255,255,255,.35)" />
            ))}
          </g>
        ))}
      </g>
      {[6, 10, 14].map((y) => (
        <rect key={y} x="0" y={y} width="20" height="0.6" fill="rgba(255,255,255,.3)" />
      ))}
    </g>
    <circle cx="10" cy="10" r="8.5" fill="none" stroke="#9fd0ff" strokeWidth="0.8" />
  </svg>
);

export const Internet = forwardRef<Inner, { ask?: (title: string, initial: string, live?: (text: string) => void) => Promise<string | null> }>(({ ask }, ref) => {
  const [revision,reload]=useState(0);
  const [forward,setForward]=useState("");
  const [url, setUrl] = useState(HOME);
  const [title, setTitle] = useState(HOME_TITLE);
  const [busy, setBusy] = useState(0);
  // what's being typed on the keyboard, into the address bar or the home page's search box (null when not typing)
  const [typingAddr, setTypingAddr] = useState<string | null>(null);
  const [typingFind, setTypingFind] = useState<string | null>(null);
  const [sel, setSel] = useState(0); // on the home page: 0 the search box, then the cool sites
  const [, tick] = useState(0);
  const onHome = url === HOME;
  const cat = useMemo(() => {
    try {
      return catSticker(240, 120).toDataURL();
    } catch {
      return "";
    }
  }, []);

  const go = (to: string) => {
    if (to === HOME) {
      setUrl(HOME);
      setTitle(HOME_TITLE);
      setBusy(0);
      if(!onHome)setForward(url);
      return;
    }
    setUrl(to);
    setTitle(to.replace(/^https?:\/\//, ""));
    setBusy(Date.now());
    uiSound("select");
    setForward("");
  };

  // the throbber and the progress bar, while a page loads
  useEffect(() => {
    if (!busy) return;
    const iv = setInterval(() => tick((x) => x + 1), 200);
    const t = setTimeout(() => setBusy(0), 9000);
    return () => (clearInterval(iv), clearTimeout(t));
  }, [busy]);

  const address = async () => {
    if (!ask) return uiSound("end");
    uiSound("select");
    // as in the old browsers, typing replaces the address
    setTypingAddr("");
    const t = await ask("ADDRESS", "", setTypingAddr);
    setTypingAddr(null);
    const u = t === null ? null : toUrl(t);
    if (u) go(u);
  };
  const search = async () => {
    if (!ask) return uiSound("end");
    uiSound("select");
    setSel(0);
    setTypingFind("");
    const t = await ask("SEARCH THE WEB", "", setTypingFind);
    setTypingFind(null);
    if (t?.trim()) go(SEARCH(t.trim()));
  };
  const back = () => { if (!onHome) {uiSound("back");go(HOME);} };
  const refresh = () => { if (!onHome) {setBusy(Date.now());reload(n=>n+1);} };
  const openBrowser = () => { if (!onHome && /^https?:\/\//i.test(url)) Navigation.NavigateToSteamWeb(url); };
  const open = (i: number) => (i === 0 ? search() : go(COOL[i - 1].url));

  useImperativeHandle(ref, () => ({
    hints: onHome
      ? [["✥", "CHOOSE"], ["A", "OPEN"], ["≡", "ADDRESS"], ["B", "EJECT"]]
      : [["A","ADDRESS"],["X","REFRESH"],["Y","STEAM BROWSER"],["B","HOME"]],
    fire(b) {
      if (b === "menu") return address(), true;
      if (onHome) {
        const n = COOL.length + 1;
        let to = sel;
        if (b === "up") to = sel === 0 ? 0 : sel <= 2 ? 0 : sel - 2;
        if (b === "down") to = sel === 0 ? 1 : Math.min(n - 1, sel + 2);
        if (b === "left" && sel > 0 && sel % 2 === 0) to = sel - 1;
        if (b === "right" && sel > 0 && sel % 2 === 1 && sel + 1 < n) to = sel + 1;
        if (b === "up" || b === "down" || b === "left" || b === "right") {
          if (to === sel) uiSound("end");
          else (setSel(to), uiSound("move"));
          return true;
        }
        if (b === "a") return open(sel), true;
        if (b === "x" || b === "y") return true;
        return b !== "b";
      }
      if (b === "a") return address(), true;
      if (b === "y") return openBrowser(), true;
      if (b === "x") return refresh(), true;
      if (b === "b" || b === "left") return back(), true;
      return true;
    },
  }));

  const loading = busy ? Math.min(14, Math.floor((Date.now() - busy) / 350)) : 0;
  const status = busy ? `Opening page ${url}...` : onHome ? "Done" : "Page blocked? Y opens this address in Steam.";
  return (
    <div className="rw-ie">
      <style>{CSS}</style>
      <div className="tb">
        <svg viewBox="0 0 20 20" style={{ width: 20, height: 20 }}>
          <circle cx="10" cy="10" r="8" fill="#1f5fd1" />
          <path d="M4 6h4v3H6v3H4zM11 10h4v5h-3z" fill="#3fd13f" />
        </svg>
        <span className="t">{title} - Rewind Explorer</span>
        <span className="w">_</span>
        <span className="w">□</span>
        <span className="w">×</span>
      </div>
      <div className="mb">
        {["File", "Edit", "View", "Go", "Favorites", "Help"].map((m) => (
          <span key={m}>
            <u>{m[0]}</u>
            {m.slice(1)}
          </span>
        ))}
      </div>
      <div className="bar">
        <div className="tools">
          <div className={"btn" + (onHome ? " off" : "")} onClick={() => back()}>
            <Icon k="back" />
            Back
          </div>
          <div className={"btn" + (!forward ? " off" : "")} onClick={() => forward && go(forward)}>
            <Icon k="fwd" />
            Forward
          </div>
          <div className={"btn" + (busy ? "" : " off")} onClick={() => busy && back()}>
            <Icon k="stop" />
            Stop
          </div>
          <div className={"btn" + (onHome ? " off" : "")} onClick={refresh}>
            <Icon k="reload" />
            Refresh
          </div>
          <div className="btn" onClick={() => go(HOME)}>
            <Icon k="home" />
            Home
          </div>
          <div className="sep" />
          <div className="btn" onClick={() => search()}>
            <Icon k="search" />
            Search
          </div>
          <div className="btn" onClick={() => (go(HOME), setSel(1))}>
            <Icon k="fav" />
            Favorites
          </div>
        </div>
        <div className={"throb" + (busy ? " busy" : "")}>
          <Globe />
          <svg className="comet" viewBox="0 0 60 60">
            <circle cx="30" cy="6" r="3" fill="#fff" />
            <circle cx="22" cy="8" r="2" fill="rgba(255,255,255,.6)" />
            <circle cx="15" cy="12" r="1.4" fill="rgba(255,255,255,.35)" />
          </svg>
        </div>
      </div>
      <div className="bar" style={{ marginTop: 2 }}>
        <div className="addr">
          <span className="lb">
            <u>A</u>ddress
          </span>
          <div className={"field" + (typingAddr !== null ? " typing" : "")} onClick={() => address()}>
            <svg viewBox="0 0 16 16" style={{ width: 18, height: 18, flex: "none" }}>
              <rect x="2" y="1" width="11" height="14" fill="#fff" stroke="#555" />
              <path d="M4 4h7M4 7h7M4 10h5" stroke="#1f5fd1" />
            </svg>
            {typingAddr !== null ? (
              <span className="u">
                {typingAddr}
                <span className="cur">|</span>
              </span>
            ) : (
              <span className="u">{onHome ? "about:home" : url}</span>
            )}
          </div>
          <div className="go" onClick={() => address()}>
            Go
          </div>
        </div>
      </div>
      <div className="view">
        {onHome ? (
          <div className="rw-hp">
            <div className="in">
              <h1>{HOME_TITLE}</h1>
              <div className="fly">{cat && <img src={cat} alt="" />}</div>
              <div className={"srch" + (sel === 0 ? " on" : "")} onClick={() => (setSel(0), search())}>
                SEARCH THE WEB:
                <div className="box">
                  {typingFind ?? " "}
                  {typingFind !== null && <span className="cur">|</span>}
                </div>
                <div className="b">Search!</div>
              </div>
              <div className="cool">
                <div className="hd">
                  ★ <span className="blink">COOL SITES</span> ★
                </div>
                <div className="grid">
                  {COOL.map((c, i) => (
                    <div key={c.url} className={"lk" + (sel === i + 1 ? " on" : "")} onMouseEnter={() => setSel(i + 1)} onClick={() => go(c.url)}>
                      <span>★</span>
                      <a>{c.name}</a>
                      <span className="d">— {c.blurb}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="foot">
                <span className="uc" />
                <span>You are visitor no.</span>
                <span className="ctr">
                  {String(1996 + (Math.floor(Date.now() / 864e5) % 9000)).padStart(6, "0").split("").map((d, i) => (
                    <b key={i}>{d}</b>
                  ))}
                </span>
                <span>Best viewed in Rewind Explorer at 800 × 600</span>
                <span className="uc" />
              </div>
            </div>
          </div>
        ) : (
          <iframe key={revision+url} onLoad={()=>setBusy(0)} src={url} title="page" referrerPolicy="no-referrer" sandbox="allow-scripts allow-forms" />
        )}
      </div>
      <div className="sb">
        <div className="msg">
          {busy ? (
            <svg viewBox="0 0 16 16" style={{ width: 16, height: 16, flex: "none" }}>
              <rect x="2" y="1" width="11" height="14" fill="#fff" stroke="#555" />
            </svg>
          ) : null}
          {status}
        </div>
        <div className="prog">
          {Array.from({ length: loading }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div>
          <svg viewBox="0 0 20 20" style={{ width: 16, height: 16 }}>
            <circle cx="10" cy="10" r="8" fill="#1f5fd1" />
            <path d="M4 6h4v3H6v3H4zM11 10h4v5h-3z" fill="#3fd13f" />
          </svg>
          Internet zone
        </div>
      </div>
    </div>
  );
});
