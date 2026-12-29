import { useEffect, useRef, useState } from "react";
import { GameArt, GameHero, useHome } from "../common";
import { Game, fmtLastPlayed, fmtPlaytime } from "../library";
import { useStage } from "../input";
import { fmtTime, useBattery, useClock, useSteamStatus } from "../steam";
import { loadStoreDetails, StoreDetails } from "../store";
import type { Notices } from "../activity";
import { t } from "../i18n";

export type VitaUI = Record<string, string>;
export type LiveButton = "start" | "page" | "menu" | "store" | "photos" | "trophies";
export function liveRows(shortcut: boolean): LiveButton[][] {
  return shortcut ? [["photos","menu"],["start"],["page"]] : [["photos","trophies","menu"],["start"],["store","page"]];
}

export function VitaInfoBar({ui,game,color,notices,selected,onToggle,onClose,onPick}:{
  ui: VitaUI; game?: Game; color?: string; notices: Notices; selected: number | null;
  onToggle:()=>void; onClose:()=>void; onPick:(index:number)=>void;
}) {
  const { settings, library } = useHome();
  const bat = useBattery(), status = useSteamStatus(), now = useClock(15000);
  const level = Math.max(0,Math.min(1,bat?.level ?? 0));
  const battery = level>.8?5:level>.55?4:level>.3?3:level>.1?2:1;
  const list = useRef<HTMLDivElement>(null);
  const open = selected !== null;
  useEffect(()=>{
    const container=list.current;
    const row=container?.querySelector<HTMLElement>('[aria-current=true]');
    if(open && container && row){
      const top=row.offsetTop, bottom=top+row.offsetHeight;
      if(top<container.scrollTop)container.scrollTop=top;
      else if(bottom>container.scrollTop+container.clientHeight)container.scrollTop=bottom-container.clientHeight;
    }
  },[selected,open]);
  return <>
    <div className="dht-vita-bar dht-statusbar vita-info" style={{background:"var(--dht-vita-bar, "+(color ?? (game?"#0006":"#000"))+")"}}>
      {status.online && <img src={ui["status-wifi"]} alt="Online" width={30}/>}
      <img style={{position:"absolute",left:60}} src={ui[settings.sounds && settings.sfxVolume ? "status-sound" : "status-muted"]} alt={settings.sounds && settings.sfxVolume?"Theme sounds on":"Theme sounds muted"} height={31}/>
      <div className="vita-views">
        <img width={38} style={{opacity:game ? .45 : 1}} src={ui["status-home"]} alt="Home"/>
        {game && <GameArt g={game} raw kind="portrait" style={{width:36,height:36,borderRadius:"50%"}}/>}
      </div>
      <div style={{marginLeft:"auto"}}>{fmtTime(now,settings.clock24)}</div>
      {bat && <>
        <span style={{fontSize:28}}>{Math.round(level*100)}<small>%</small></span>
        <div style={{position:"relative",width:64,height:37}}>
          <img width={64} src={ui["status-battery-"+battery]} alt="Battery"/>
          {bat.charging && <><img width={64} style={{position:"absolute",inset:0}} src={ui["status-charging-1"]} alt="Charging"/>
          <img width={64} className="vita-charge" style={{position:"absolute",inset:0}} src={ui["status-charging-2"]} alt=""/></>}
        </div>
      </>}
    </div>
    <button className="vita-tray" data-vita-control="" aria-label="Notifications" aria-expanded={open} onClick={onToggle}>
      {notices.count ? Math.min(99,notices.count) : <img src={ui["status-logo"]} width={102} alt=""/>}
    </button>
    {open && <div className="vita-dim" data-vita-control="" onClick={onClose}>
      <div role="dialog" aria-label="Notifications" className="vita-notices" onClick={e=>e.stopPropagation()}>
        <div ref={list} style={{position:"relative",maxHeight:"100%",overflowY:"auto",touchAction:"pan-y"}}>
          {notices.items.map((notice,i)=>{
            const g=notice.appid ? library.byId.get(notice.appid) : undefined;
            const icon = notice.kind==="achievement" ? "trophy-gold" : notice.kind==="message" ? "app-messages-icon" : notice.kind==="friend" ? "app-friends-icon" : "app-content-manager-icon";
            return <button key={notice.id} data-unread={notice.unread} aria-current={selected===i} className="vita-notice" onClick={()=>onPick(i)}>
              {g && notice.kind!=="achievement" ? <GameArt raw g={g} kind="portrait" style={{width:80,height:80,borderRadius:"50%"}}/> :
               <img width={68} src={ui[icon]} style={{borderRadius:notice.kind==="achievement"?0:"50%"}} alt=""/>}
              <span><strong>{notice.title}</strong><span>{notice.body||g?.name}</span></span>
              <small>{notice.time?new Date(notice.time*(notice.time<1e12?1000:1)).toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"}):""}</small>
            </button>;
          })}
          {!notices.items.length && <button className="vita-notice" aria-current="true" onClick={()=>onPick(0)}>
            <img width={68} src={ui["status-logo"]} alt=""/><span><strong>{notices.count?"Open Steam notifications":"No notifications"}</strong></span>
          </button>}
        </div>
      </div>
    </div>}
  </>;
}

export function VitaGamePage({ui,game,focus,closing,peel,onTap,onBack}: {
  ui:VitaUI; game:Game; focus:LiveButton; closing:boolean; peel:number;
  onTap:(button:LiveButton)=>void; onBack:()=>void;
}) {
  const {W,H}=useStage();
  const [details,setDetails]=useState<StoreDetails|null>(null);
  useEffect(()=>{
    let active=true;
    if(!game.shortcut) void loadStoreDetails(game.appid).then(data=>{if(active)setDetails(data);}).catch(()=>{});
    return ()=>{active=false;};
  },[game.appid,game.shortcut]);
  const labels={photos:"Screenshots",trophies:"Achievements",menu:"Options",page:"Game page",store:"Store",start:game.installed?t("start"):"Install"};
  const icons={photos:"app-photos-icon",trophies:"app-trophies-icon",menu:"app-content-manager-icon",page:"page-manual",store:"page-web",start:"page-start"};
  const [top,,bottom]=liveRows(game.shortcut);
  const shortcut=(id:LiveButton,tab:boolean)=><button key={id} className={tab?"vita-tab":"vita-link"} aria-label={labels[id]} data-selected={id===focus} onClick={()=>onTap(id)}>
    <img src={ui[icons[id]]} alt=""/>{!tab && <span>{labels[id]}</span>}
  </button>;
  const info=[game.shortcut?"Non-Steam game":game.installed?"Installed":"Not installed",fmtPlaytime(game.playtime,game.lastPlayed,true),fmtLastPlayed(game.lastPlayed)].filter(Boolean).join(" · ");
  return <div className="dht-livearea vita-sheet" style={{width:960,height:H*960/W,transform:"scale("+W/960+")"}}>
    <button data-vita-control="" className="vita-back" aria-label="Back" onClick={onBack}><img width={60} alt="" src={ui["page-arrow-left"]}/></button>
    <div className="vita-paper" data-closing={closing} style={{clipPath:!closing?"polygon(0 0,"+(94-peel*104)+"% 0,100% "+(9+peel*140)+"%,100% 100%,0 100%)":undefined}}>
      <GameHero g={game} theme="vita"/>
      <div className="vita-shade"/>
      <div className="vita-title"><GameArt g={game} kind="logo" fit="contain" style={{width:"100%",height:"100%"}} /></div>
      <div className="vita-blurb"><strong>{game.name}</strong><div>{details?.short||info}</div></div>
      <div className="vita-byline">{details?.developers?.join(", ")||""}</div>
      <div className="vita-links">{bottom.map(id=>shortcut(id,false))}</div>
      <button className="dht-livearea-gate vita-gate" aria-label={labels.start} data-selected={focus==="start"} onClick={()=>onTap("start")}>
        <GameArt g={game} raw kind="landscape" style={{width:280,height:158,objectFit:"cover",borderRadius:8}}/>
        <img className="vita-frame" src={ui["page-gate"]} alt=""/>
        <span style={{backgroundImage:"url("+ui["page-start"]+")"}}>{labels.start}</span>
      </button>
      <div className="vita-fold" style={{width:60+peel*460,height:47+peel*350}}/>
    </div>
    <div className="vita-tabs" style={{opacity:closing?0:1}}>{top.map(id=>shortcut(id,true))}</div>
  </div>;
}

// Keep the sheet at the Vita's logical width. On a Deck, the extra height
// belongs to the game artwork rather than stretching controls and icons.
export const VITA_PANELS = `
.dht-vita-surface .vita-info{position:absolute;inset:0 0 auto;height:43px;display:flex;align-items:center;padding:0 114px 0 13px;gap:10px;color:white;font-size:31px;line-height:1;z-index:38}
.vita-views{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:4px}
.dht-vita-surface :where(.vita-sheet button,.vita-tray,.vita-notice){border:0;outline:none;color:#fff;padding:0;margin:0;font:inherit;cursor:pointer;background:none;text-shadow:0 2px 3px #001631}
.dht-vita-surface .vita-tray{position:absolute;right:0;top:0;width:113px;height:100px;padding:0 0 22px 26px;z-index:42;border-radius:0 0 36% 78%;background:radial-gradient(ellipse 75% 55% at 52% 0%,#ffffff38 62%,transparent 64%),linear-gradient(#6391ff,#0568ff 57%,#2cc4dc);box-shadow:0 2px 4px #001135;font-size:50px}
.vita-tray img{width:76px}
.vita-dim{position:absolute;inset:0;background:#07162e69;z-index:40;touch-action:pan-y}
.vita-notices{position:absolute;inset:77px 120px auto;max-height:calc(100% - 103px);box-sizing:border-box;background:#f1f1f1;border:10px solid #f1f1f1;border-radius:20px;box-shadow:0 5px 12px #0008;transform-origin:top right;display:flex;flex-direction:column;touch-action:pan-y}
.vita-notices:before{content:"";position:absolute;top:-8px;right:-48px;width:42px;height:38px;clip-path:polygon(0 60%,100% 0,0 100%);background:#eee}
.dht-vita-surface .vita-notice{display:grid;grid-template-columns:82px minmax(0,1fr) auto;text-align:left;align-items:center;gap:15px;padding:12px 26px 12px 16px;width:100%;height:120px;background:linear-gradient(#eee,#cacaca);color:#343940;text-shadow:0 1px white;font-size:24px;border-bottom:1px solid #05568678;touch-action:pan-y}
.vita-notice:first-child{border-radius:9px 9px 0 0}.vita-notice:last-child{border-radius:0 0 9px 9px}
.dht-vita-surface .vita-notice[data-unread=true]{background:linear-gradient(#4cbaff,#0088ea);color:white;text-shadow:0 2px 2px #00448b}
.vita-notice[aria-current=true]{box-shadow:inset 0 0 0 4px #fff,inset 0 0 18px #137de0}
.vita-notice strong,.vita-notice span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vita-notice strong{font-size:34px;font-weight:500}.vita-notice small{font-size:22px;align-self:end}
.vita-sheet{position:absolute;top:0;left:0;transform-origin:top left;z-index:30;color:white;text-shadow:0 2px 3px #000}
.vita-paper{position:absolute;inset:44px 60px 0;overflow:hidden}
.vita-paper[data-closing=true]{animation:dhtPeel .42s ease-in forwards}
.vita-shade{position:absolute;inset:0;background:linear-gradient(0deg,#001021bd,transparent 48%),linear-gradient(90deg,#00112b40,transparent)}
.vita-fold{position:absolute;top:0;right:0;background:linear-gradient(40deg,#839eac,#f9fcff);clip-path:polygon(0 0,100% 100%,16% 89%);filter:drop-shadow(-3px 4px 3px #0007)}
.vita-title{position:absolute;left:12px;top:21%;width:458px;height:44%;display:grid;place-items:center;font-weight:bold;font-size:44px;text-align:center;overflow:hidden;overflow-wrap:anywhere}
.vita-title strong,.vita-blurb div{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.vita-blurb{position:absolute;left:24px;bottom:16px;width:450px;font-size:18px;line-height:1.28}
.vita-blurb strong{display:block;font-size:26px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vita-byline{position:absolute;right:18px;width:294px;bottom:23px;text-align:center;color:#ffcf4b;font-weight:700;font-size:23px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vita-tabs,.vita-links{display:flex;position:absolute;justify-content:center;gap:32px}
.vita-tabs{top:38px;left:245px;width:470px}.vita-links{right:28px;top:66%;width:304px;gap:50px}
.dht-vita-surface .vita-tab{width:70px;height:70px;margin:0 5px;display:grid;place-items:center;border-radius:0 0 12px 12px;background:linear-gradient(#e7e7ea,white 20%,#d2d2d2);box-shadow:0 4px 8px #0008;border-top:3px solid #c7c7c7}
.vita-tab img{width:44px;height:44px;border-radius:50%}
.dht-vita-surface .vita-link{font-size:16px;display:flex;flex-direction:column;align-items:center;width:80px;white-space:nowrap}
.vita-link img{width:80px;height:80px}
.dht-vita-surface .vita-back{position:absolute;top:50%;left:0;transform:translateY(-50%)}
.dht-vita-surface .vita-gate{position:absolute;right:34px;top:47%;transform:translateY(-50%);width:292px;height:170px;display:grid;place-items:center;border-radius:13px}
.vita-frame{position:absolute;inset:-9px -5px;width:302px;height:188px}
.vita-gate span{position:absolute;width:136px;height:36px;bottom:14px;display:grid;place-items:center;left:78px;font-size:23px;font-weight:700;line-height:1}
.vita-sheet button[data-selected=true]{filter:drop-shadow(0 0 5px white) drop-shadow(0 0 6px #31baff)}
@keyframes vitaCharge{0%,100%{opacity:0}50%{opacity:1}}
@keyframes vitaBalloon{from{transform:scale(.62);opacity:0}}
@keyframes vitaSheet{from{transform:translateX(95%);opacity:0}to{transform:none;opacity:1}}
@media(prefers-reduced-motion:no-preference){
.dht-vita-surface[data-motion=true] .vita-charge{animation:vitaCharge 1.6s steps(12) infinite}
.dht-vita-surface[data-motion=true] .vita-notices{animation:vitaBalloon .16s ease-out}
.dht-vita-surface[data-motion=true] .vita-sheet .vita-paper[data-closing=false],.dht-vita-surface[data-motion=true] .vita-sheet .vita-tabs{animation:vitaSheet .5s .35s ease-out both}
}
`;
