// Paper Home's left side menu, adapted from the standalone theme to use ThemeHub input and actions.
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { torn } from "../paper/textures";
import {Img} from '../../../common';

export function PaperSteamMenu({ height, game,items, selected, onSelect, onClose }: {
  height: number;
  game?:{appid:number;name:string;art?:string[]};
  items: readonly { label: string; icon: ReactNode }[];
  selected: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(false);
  const activeItem = useRef<HTMLButtonElement>(null);
  const clip = useMemo(() => torn(372, height + 60, 21, { right: 9 }), [height]);
  useLayoutEffect(() => {
    const timer = setTimeout(() => setShown(true), 20);
    return () => clearTimeout(timer);
  }, []);
  useLayoutEffect(() => {
    const item = activeItem.current;
    const list = item?.parentElement;
    if (!item || !list) return;
    const gutter = 8;
    const top = item.offsetTop - gutter;
    const bottom = item.offsetTop + item.offsetHeight + gutter;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [height, selected]);

  return (
    <div className={shown ? "ph-menu in" : "ph-menu"}>
      <style>{MENU_CSS}</style>
      <div className="ph-mscrim" onClick={onClose} />
      <div className="ph-msheetw">
        <nav className="ph-msheet" aria-label="Steam menu" style={{ clipPath: clip }}>
          <div className="ph-mhead">Menu</div>
          {game&&<div className="ph-mgame">{!!game.art?.length&&<Img srcs={game.art} rememberSource fallback={null}/>}<div className="tx"><b>{game.name}</b><i>Now playing</i></div></div>}
          <div className="ph-mlist">
            {items.map(({ label, icon }, index) => (
              <button
                key={label} type="button"
                ref={index === selected ? activeItem : undefined}
                className={index === selected ? "ph-mitem f" : "ph-mitem"}
                style={{ animationDelay: (0.05 + index * 0.025) + "s", transform: index === selected ? undefined : "rotate(" + (((index * 7) % 5) - 2) * 0.35 + "deg)" }}
                onClick={() => onSelect(index)}
              >
                <span className="ic">{icon}</span>
                <span className="lb">{label}</span>
              </button>
            ))}
          </div>
          <div className="ph-mfoot">
            <span className="btn">A</span> Select
            <button type="button" aria-label="Close menu" onClick={onClose}><span className="btn b">B</span> Close</button>
          </div>
        </nav>
      </div>
    </div>
  );
}

const MENU_CSS = `
.ph-menu{position:absolute;inset:0;z-index:40;font-family:Georgia,"Noto Serif","DejaVu Serif","Liberation Serif","Times New Roman",serif;color:#4e3222;
 -webkit-font-smoothing:antialiased;user-select:none;outline:none;
 --ink:#4e3222;--ink2:rgba(78,50,34,.72);--core:#fbf6ea;--accent:#a4512f;--tealc:#4d8a86}
.ph-mscrim{position:absolute;inset:0;background:rgba(46,28,14,.5);opacity:0;transition:opacity .22s ease}
.ph-menu.in .ph-mscrim{opacity:1}
.ph-msheetw{position:absolute;left:-14px;top:-30px;bottom:-30px;width:372px;filter:drop-shadow(6px 0 6px rgba(40,22,10,.45)) drop-shadow(14px 0 24px rgba(40,22,10,.3));
 transform:translate3d(-104%,0,0) rotate(-1.2deg);transform-origin:0 50%;transition:transform .3s cubic-bezier(.2,.9,.3,1.06)}
.ph-menu.in .ph-msheetw{transform:none}
.ph-msheet{position:absolute;inset:0;background:var(--page),#efe0c2;background-size:384px;padding:52px 34px 0 40px;display:flex;flex-direction:column}
.ph-mhead{font-size:15px;font-weight:700;letter-spacing:.32em;text-transform:uppercase;color:var(--accent);padding:0 0 12px 4px;
 border-bottom:2px dashed rgba(78,50,34,.32);margin-bottom:14px}
.ph-mgame{position:relative;flex:none;display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:9px 10px;background:var(--kraft),#b9905f;background-size:256px;border-radius:2px;box-shadow:0 2px 0 #3c221e59,0 4px 8px #28180c4d;transform:rotate(-1.4deg)}
.ph-mgame .tx{min-width:0}.ph-mgame b{display:block;font-size:19px;color:var(--core);text-shadow:0 1px 0 #3c221e99;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-mgame img{display:block;flex:none;width:118px;height:55px;object-fit:cover;box-shadow:0 1px 0 #ffffff4d,0 0 0 1px #3c221e66}
.ph-mgame i{display:block;font-size:13px;color:#fbf6eacc;letter-spacing:.12em;text-transform:uppercase;font-style:normal}
.ph-mgame::before{content:"";position:absolute;left:50%;top:-9px;width:46px;height:18px;margin-left:-23px;background:#f0e4c4b8;box-shadow:0 1px 2px #28180c40;transform:rotate(3deg)}
.ph-mlist{position:relative;display:flex;flex-direction:column;gap:6px;min-height:0;overflow:hidden auto;
 padding:8px 24px 12px 8px;margin:-8px -24px -12px -8px;scrollbar-width:none}
.ph-mlist::-webkit-scrollbar{display:none}
.ph-mitem{position:relative;display:flex;align-items:center;gap:13px;flex:none;height:44px;width:100%;border:0;padding:0 16px;border-radius:2px;color:inherit;font-family:inherit;text-align:left;cursor:pointer;
 background:#f8f0dc;box-shadow:0 1px 0 rgba(78,50,34,.25),0 2px 4px rgba(40,22,10,.18);font-size:20px;font-variant:small-caps;letter-spacing:.04em;
 opacity:0;animation:ph-mdrop .28s cubic-bezier(.2,.9,.3,1.2) forwards;transition:transform .16s ease,background .16s ease,box-shadow .16s ease}
.ph-mitem .ic{display:grid;place-items:center;width:30px;height:30px;color:var(--tealc)}
.ph-mitem .ic svg{width:26px;height:26px}
.ph-mitem .lb{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ph-mitem.f{transform:translateX(14px) rotate(-.8deg);background:var(--teal),#4d8a86;background-size:384px;color:var(--core);
 box-shadow:0 2px 0 rgba(40,30,22,.4),0 6px 12px rgba(40,22,10,.35)}
.ph-mitem.f .ic{color:var(--core)}
.ph-mitem.f::after{content:"";position:absolute;inset:-5px;border-radius:4px;pointer-events:none;
 background:linear-gradient(90deg,#4e3222 50%,transparent 0) repeat-x 0 0/14px 2px,linear-gradient(90deg,#4e3222 50%,transparent 0) repeat-x 0 100%/14px 2px,
  linear-gradient(0deg,#4e3222 50%,transparent 0) repeat-y 0 0/2px 14px,linear-gradient(0deg,#4e3222 50%,transparent 0) repeat-y 100% 0/2px 14px;
 animation:ph-mants 1.1s linear infinite}
@keyframes ph-mants{to{background-position:14px 0,-14px 100%,0 -14px,100% 14px}}
@keyframes ph-mdrop{from{opacity:0;translate:-26px 0}to{opacity:1;translate:0 0}}
.ph-mfoot{margin-top:auto;margin-bottom:46px;padding-top:10px;border-top:2px dashed rgba(78,50,34,.32);font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink2);display:flex;align-items:center;gap:8px}
.ph-mfoot .btn{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--tealc);color:var(--core);font-weight:700;font-size:13px;letter-spacing:0}
.ph-mfoot .btn.b{background:var(--accent);margin-left:10px}
.ph-mfoot button{display:inline-flex;align-items:center;gap:8px;padding:0;border:0;background:none;color:inherit;cursor:pointer;font:inherit;text-transform:inherit;letter-spacing:inherit}
[data-paper-motion="false"] .ph-mitem{opacity:1}
@media (prefers-reduced-motion: reduce){.ph-msheetw,.ph-mitem{transition:none;animation:none;opacity:1}}
`;
