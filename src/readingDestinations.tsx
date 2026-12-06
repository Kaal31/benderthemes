import {localizeLabel} from "./i18n";
import { gameChoiceLabel } from "./gameFilters";
import { openReadingVideo } from "./themes/ReadingVideoPlayer";
import { LocalVideo, loadVideos } from "./media";
import { ReadingChat } from "./themes/ReadingChat";
import { loadLocalAudio, LocalTrack, playLocalAudio } from "./themes/ReadingMusicPlayer";
import { READING_PAGES_CSS } from "./themes/readingPagesStyles";
import { Navigation } from "@decky/ui";
import {transitionPage} from "./pageTransition";
import {NazarickNavigation,NazarickPage,nextNazarickPage} from "./themes/NazarickNavigation";
import {NazarickBackdrop} from "./themes/NazarickBackdrop";
import {castleWindowAppearance,useCastleWindow} from "./themes/castleWindow";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { collectionMenu, GameArt, Icon, IconName, MenuView, themeMenu, useMenu } from "./common";
import { Game, Library, achievements, fmtPlaytime, gameVisibilityAction, openSteam } from "./library";
import { Press, pushModalInput, Stage } from "./input";
import { Settings, updateSettings } from "./settings";
import { playSound, useSteamStatus } from "./steam";
import { storeSkin } from "./storeView";

import type { Destination } from "./destinations";
interface Row {label:string; sub?:string; avatar?:string; icon?:IconName; game?:Game; run?:()=>void}
const names:Record<Destination["place"],string>={collections:"Collections",library:"Game Library",search:"Search Library",game:"Game Details",achievements:"Achievements",friends:"Friends",settings:"Settings",qam:"Home Screen Settings",downloads:"Downloads",media:"Media",store:"Store",power:"Power",mainmenu:"Home",browser:"Internet Browser",community:"Community",cloud:"Cloud Saves",notifications:"Notifications",music:"Music"};
const client=()=> (globalThis as any).SteamClient;

/** Theme-owned destinations use real library/client data. Missing data is explicit. */
export function ReadingDestinationView({destination,settings,lib,onClose,onLaunch,onMedia,onTrailer}:{destination:Destination;settings:Settings;lib:Library;onClose:()=>void;onLaunch:(g:Game)=>void;onMedia:()=>void;onTrailer:(g:Game)=>void}) {
  const skin=storeSkin(settings);
  const [videoFiles,setVideoFiles]=useState<LocalVideo[]>([]);
  useEffect(()=>{if(settings.theme!=="reading")return;let alive=true;void loadVideos().then(items=>{if(alive)setVideoFiles(items);});return()=>{alive=false;};},[settings.theme]);
  const [audioFiles,setAudioFiles]=useState<LocalTrack[]>([]),[audioLoaded,setAudioLoaded]=useState(false);
  /* audio scan runs on destination changes; tabs reuse the loaded list. */
  useEffect(()=>{if(settings.theme!=="reading")return;let alive=true;setAudioLoaded(false);void loadLocalAudio().then(tracks=>{if(alive)setAudioFiles(tracks);}).catch(()=>{}).finally(()=>{if(alive)setAudioLoaded(true);});return()=>{alive=false;};},[settings.theme,destination.place]);
  const {ref:surfaceRef,close:closeSurface}=useCastleWindow(settings,onClose);

  const menu=useMenu();
  const [page,setPage]=useState(destination);
  const [history,setHistory]=useState<Destination[]>([]);
  const [sel,setSel]=useState(0);
  const [query,setQuery]=useState("");
  const [notice,setNotice]=useState("");
  const [webUrl,setWebUrl]=useState(destination.url??(destination.place==="community"?"https://steamcommunity.com/":"https://store.steampowered.com/"));
  const [address,setAddress]=useState(webUrl);
  const [,refresh]=useState(0);
  const [ach,setAch]=useState<any[]|null>(null);
  const listRef=useRef<HTMLDivElement>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const status=useSteamStatus();
  useEffect(()=>{const timer=setInterval(()=>refresh(n=>n+1),3000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{setPage(destination);setHistory([]);setSel(0);setNotice("");},[destination]);
  useEffect(()=>{setAch(null);let dead=false;if(page.place==="achievements"&&page.game)client()?.Apps?.GetMyAchievementsForApp?.(page.game.gameid)?.then((result:any)=>{if(!dead)setAch(result?.data?.rgAchievements??result?.rgAchievements??result?.achievements??[]);}).catch(()=>{});return()=>{dead=true;};},[page.place,page.game?.appid]);
  const go=(next:Destination)=>{setHistory(h=>[...h,page]);setPage(next);setSel(0);setNotice("");playSound("open");};
  const back=()=>{if(menu.isOpen){menu.handle({btn:"b",repeat:false});return;}if(history.length){setPage(history[history.length-1]);setHistory(h=>h.slice(0,-1));setSel(0);}else closeSurface();playSound("back");};
  const call=(fn:(...args:any[])=>any,...args:any[])=>{try{if(typeof fn!=="function")throw new Error();Promise.resolve(fn(...args)).catch(()=>setNotice("This action is unavailable in this Steam session."));}catch{setNotice("This action is unavailable in this Steam session.");}};
  const option=(label:string,items:()=>any[])=>({label,icon:"gear" as IconName,run:()=>menu.open(items(),label)});
  const toggle=(label:string,on:boolean,run:()=>void):Row=>({label,sub:on?"On":"Off",icon:"gear",run:()=>{run();playSound("toggle");}});
  const browse=(place:Destination["place"],icon:IconName):Row=>({label:names[place],icon,run:()=>go({place})});
  let rows:Row[]=[];
  const game=page.game;
  let subtitle="";
  const all=lib;
  if(page.place==="library"||page.place==="search") {
    rows=(page.collectionId?all.collections.find(c=>c.id===page.collectionId)?.games??[]:all.games).filter(g=>g.name.toLowerCase().includes(query.toLowerCase())).map(g=>({label:g.name,sub:fmtPlaytime(g.playtime)+(g.installed?" · Installed":" · Not installed"),game:g,run:()=>go({place:"game",game:g})}));
    subtitle=`${rows.length} games`;
  } else if(page.place==="collections") {
    rows=lib.collections.map(c=>({label:c.name,sub:`${c.games.length} games · Open collection`,game:c.games[0],icon:"library",run:()=>go({place:"library",collectionId:c.id})}));
    subtitle=rows.length?`${rows.length} collections on your bookshelf`:"Create collections in Steam Library to organize your bookshelf.";
  } else if(page.place==="media") {
    rows=[{label:"Music",sub:"Steam soundtrack player",icon:"music",run:()=>go({place:"music"})},{label:"Screenshots",sub:"Browse your captured moments",icon:"photo",run:onMedia}];
    if(settings.theme==="reading")rows.push(...audioFiles.map((track,i)=>({label:track.name,sub:track.folder,icon:"music" as IconName,run:()=>playLocalAudio(audioFiles,i)})));
    if(settings.theme==="reading")rows.push(...videoFiles.map(video=>({label:video.name,sub:`Video · ${video.folder}`,icon:"video" as IconName,run:()=>openReadingVideo(video)})));
    subtitle="Music, videos and moments worth keeping";
  } else if(page.place==="game"&&game) {
    rows=[{label:game.installed?"Play":"Install / Play",icon:"play",run:()=>onLaunch(game)},{label:"Achievements",icon:"trophy",run:()=>go({place:"achievements",game})},{label:"Screenshots",icon:"photo",run:onMedia},{label:"Watch Trailer",icon:"video",run:()=>onTrailer(game)},{label:"Browse Store",icon:"store",run:()=>openSteam("store")}];
    const visibility=gameVisibilityAction(game);
    if(visibility)rows.push({label:localizeLabel(visibility.label),icon:"library",run:()=>{visibility.run();back();}});
    subtitle=fmtPlaytime(game.playtime);
  } else if(page.place==="achievements"&&game) {
    const progress=achievements(game);subtitle=progress?`${progress.unlocked} / ${progress.total} unlocked`:"Achievement progress";
    rows=(ach??[]).map(a=>({label:a.strName??a.name??"Achievement",sub:a.bAchieved?"Unlocked":a.strDescription??a.description??"Locked",icon:"trophy"}));
    if(!rows.length)subtitle+=" · Detailed achievements are not available in this session.";
  } else if(page.place==="qam"||page.place==="settings") {
    rows=[option("Presets",()=>themeMenu()),option("Home games",()=>collectionMenu(settings.theme,"home").sub!()),option("Library games",()=>collectionMenu(settings.theme,"library").sub!()),option("Icon size",()=>[75,85,100,110].map(size=>({label:`${size}%${size===100?" · Default":""}`,checked:(settings.iconSizes?.[settings.theme]??100)===size,action:()=>updateSettings(p=>({iconSizes:{...p.iconSizes,[settings.theme]:size}}))}))),option("Game order",()=>["recent","alpha","playtime"].map(sort=>({label:sort==="recent"?"Recently played":sort==="alpha"?"Alphabetical":"Play time",action:()=>updateSettings({sort:sort as any}),checked:settings.sort===sort}))),toggle("TV mode",settings.tvMode,()=>updateSettings({tvMode:!settings.tvMode})),toggle("Animations",settings.animations,()=>updateSettings({animations:!settings.animations})),toggle("Sound effects",settings.sounds,()=>updateSettings({sounds:!settings.sounds})),toggle("Background music",settings.music[settings.theme]!==false,()=>updateSettings({music:{...settings.music,[settings.theme]:settings.music[settings.theme]===false}})),option("Sound effects volume",()=>[0,20,40,60,80,100].map(sfxVolume=>({label:`${sfxVolume}%`,checked:settings.sfxVolume===sfxVolume,action:()=>updateSettings({sfxVolume})}))),option("Music volume",()=>[0,20,40,60,80,100].map(musicVolume=>({label:`${musicVolume}%`,checked:settings.musicVolume===musicVolume,action:()=>updateSettings({musicVolume})}))),toggle("24-hour clock",settings.clock24,()=>updateSettings({clock24:!settings.clock24})),browse("cloud","cloud"),browse("power","power")];
  } else if(page.place==="friends") {
    const fs=(globalThis as any).friendStore;const raw=fs?.allFriends??fs?.m_FriendsUIFriendStore?.allFriends;
    const real=Array.isArray(raw)?raw:raw instanceof Map?[...raw.values()]:[];
    const preview=!!(window as any).__isThemePreview&&!real.length;
    const friends=preview?[{display_name:"Mika",is_online:true},{display_name:"Rowan",is_online:true,m_strGameName:"Stardew Valley"},{display_name:"Alex",is_online:true},{display_name:"Jun",is_online:false}]:real;
    rows=friends.map(f=>{const p=f.persona??f;const id=String(p.m_steamid?.ConvertTo64BitString?.()??p.steamid??f.steamid??"");return{label:p.m_strPlayerName??p.display_name??"Friend",sub:(p.m_strGameName||(p.is_online||p.m_ePersonaState>0?"Online":"Offline"))+" · Open chat",avatar:p.m_strAvatarURL??p.m_strAvatarURLSmall??p.avatar_url??"",icon:"friends" as IconName,run:()=>{if(preview){setNotice("Preview: Steam opens a conversation with this friend on your device.");return;}if(id&&client()?.WebChat?.ShowFriendChatDialog)call(client().WebChat.ShowFriendChatDialog.bind(client().WebChat),id);else Navigation.NavigateToChat();}};});
    rows.push({label:"Open Friends & Chat",sub:"Group chats, invitations and voice chat",icon:"friends",run:()=>Navigation.NavigateToChat()});
    subtitle=preview?"Sample friends · Select a friend to open chat":friends.length?`${friends.length} friends · Select a friend to open Steam chat`:"Friends are unavailable in this Steam session. Open Friends & Chat to connect.";
  } else if(page.place==="downloads") {
    const ds=(globalThis as any).downloadsStore;const downloads=ds?.m_DownloadItems??ds?.downloadItems;
    rows=(Array.isArray(downloads)?downloads:[]).map(d=>{const id=d.appid??d.nAppID;return{label:lib.byId.get(id)?.name??d.display_name??`App ${id}`,sub:d.completed?"Complete":d.paused?"Paused":"Downloading / queued",icon:"download",run:()=>menu.open([{label:"Pause download",action:()=>call(client()?.Downloads?.PauseAppUpdate?.bind(client()?.Downloads),id)},{label:"Resume download",action:()=>call(client()?.Downloads?.ResumeAppUpdate?.bind(client()?.Downloads),id)}],"Download")};});
    subtitle=Array.isArray(downloads)?rows.length?"Download queue":"No active downloads":"Download data is not available in this Steam session.";
  } else if(page.place==="notifications") {
    const ns=(globalThis as any).notificationStore;const items=ns?.m_rgNotificationTray??ns?.m_rgTrayNotifications;
    rows=(Array.isArray(items)?items:[]).map(n=>({label:n.title??n.strTitle??"Steam notification",sub:n.body??n.strBody??"",icon:"bell"}));
    subtitle=Array.isArray(items)?"Notifications":"Notifications are not available in this Steam session.";
  } else if(page.place==="cloud") {
    subtitle=status.cloud===undefined?"Cloud status is unavailable.":status.cloud?"Steam Cloud is enabled. Saves synchronize when games start and close.":"Steam Cloud is disabled.";
    rows=lib.games.filter(g=>!g.shortcut).map(g=>({label:g.name,sub:"Managed by Steam Cloud when supported by this game",game:g,run:()=>go({place:"game",game:g})}));
  } else if(page.place==="power") {
    rows=[{label:"Sleep",icon:"power",run:()=>menu.open([{label:"Sleep now",action:()=>call(client()?.System?.SuspendPC?.bind(client()?.System))}],"Put the device to sleep?")},{label:"Restart",icon:"power",run:()=>menu.open([{label:"Restart now",action:()=>call(client()?.System?.RestartPC?.bind(client()?.System))}],"Restart the device?")},{label:"Shut down",icon:"power",run:()=>menu.open([{label:"Shut down now",action:()=>call(client()?.System?.ShutdownPC?.bind(client()?.System))}],"Shut down the device?")}];
  } else if(page.place==="music") {
    rows=[{label:"Play / Pause",icon:"music",run:()=>call(client()?.Music?.TogglePlayPause?.bind(client()?.Music))},{label:"Previous track",icon:"back",run:()=>call(client()?.Music?.PlayPrevious?.bind(client()?.Music))},{label:"Next track",icon:"play",run:()=>call(client()?.Music?.PlayNext?.bind(client()?.Music))}];subtitle="Steam soundtrack player";
    if(settings.theme==="reading"){rows=audioFiles.map((track,i)=>({label:track.name,sub:track.folder,icon:"music",run:()=>playLocalAudio(audioFiles,i)}));subtitle=!audioLoaded?"Finding your audio files…":audioFiles.length?`${audioFiles.length} tracks · Pick one to play`:"Add audio files to ~/Music or the plugin’s music folder.";}
  } else if(page.place==="browser"||page.place==="community") {
    rows=[browse("friends","friends"),browse("notifications","bell"),browse("library","library"),{label:"Store",icon:"store",run:()=>openSteam("store")}];subtitle="Steam community and discovery";
  } else rows=[browse("library","library"),{label:"Store",icon:"store",run:()=>openSteam("store")},browse("friends","friends"),browse("downloads","download"),browse("notifications","bell"),browse("settings","gear"),browse("power","power")];
  const current=Math.min(sel,Math.max(0,rows.length-1));
  const choose=(i:number)=>{setSel(i);playSound("select");if(!(settings.theme==="reading"&&page.place==="friends"))rows[i]?.run?.();};
  const navigateNazarick=(place:NazarickPage)=>{playSound("tab");if(place==="home")closeSurface();else if(place==="store")openSteam("store");else transitionPage(settings,()=>{setPage({place});setHistory([]);setSel(0);setQuery("");setNotice("");});};
  const tabs:Destination["place"][] = settings.theme==="reading"?["library","collections","friends","music","media","settings"]:["library", "friends", "downloads", "settings"];
  const switchTab = (place: typeof tabs[number]) => { setPage({place}); setHistory([]); setSel(0); setQuery(""); setNotice(""); playSound("tab"); };
  const handler=useRef<(p:Press)=>boolean>(()=>true);
  handler.current=p=>{if(menu.handle(p))return true;if(settings.theme!=="nazarick"&&(p.btn==="l1"||p.btn==="r1")){const index=tabs.indexOf(page.place as typeof tabs[number]);switchTab(tabs[(Math.max(0,index)+(p.btn==="l1"?tabs.length-1:1))%tabs.length]);return true;}if(settings.theme==="nazarick"&&(p.btn==="l1"||p.btn==="r1")){navigateNazarick(nextNazarickPage(page.place,p.btn==="l1"?-1:1));return true;}if(p.btn==="x"&&(page.place==="library"||page.place==="search")){menu.open(collectionMenu(settings.theme,"library").sub!(),"Library games",{page:true});return true;}if(p.btn==="b")back();else if(p.btn==="up"||p.btn==="down"){setSel(Math.max(0,Math.min(rows.length-1,current+(p.btn==="up"?-1:1))));playSound("move");}else if(p.btn==="a")choose(current);else if(p.btn==="y"){inputRef.current?.focus();}return true;};
  useEffect(()=>pushModalInput(p=>handler.current(p)),[]);
  useEffect(()=>{listRef.current?.querySelector("[data-selected=true]")?.scrollIntoView({block:"nearest"});},[current,page.place]);
  const itemStyle:CSSProperties={display:"flex",alignItems:"center",gap:22,padding:"16px 22px",minHeight:68,boxSizing:"border-box",borderRadius:skin.radius,border:"1px solid transparent",color:skin.text,width:"100%",textAlign:"left",font:"inherit",cursor:"pointer"};
  const menuVariant=settings.theme==="ps3"||settings.theme==="psp"?"xmb":settings.theme;
  return <div ref={surfaceRef} className="dht-destination" data-theme={settings.theme} data-place={page.place} style={{position:"absolute",inset:0,zIndex:85,...(settings.theme==="castle"?castleWindowAppearance(settings):{})}}><Stage background={skin.bg}>{settings.theme==="reading"&&<style>{READING_PAGES_CSS}</style>}
    {settings.theme==="nazarick"&&<><NazarickBackdrop page={page.place} motion={settings.animations}/><NazarickNavigation page={page.place} settings={settings} onNavigate={navigateNazarick}/></>}
    <div className={settings.theme==="reading"?"rr-page-notebook":settings.theme==="nazarick"?"naz-content":undefined} style={{position:"absolute",inset:"5% 6%",color:skin.text,fontFamily:skin.font??'"Segoe UI",Arial,sans-serif',display:"flex",flexDirection:"column",gap:18}}>
      <header style={{display:"flex",alignItems:"center",gap:24,color:skin.tabText??skin.text}}>{settings.theme!=="nazarick"&&<button onClick={back} style={{...itemStyle,width:"auto",minHeight:48,background:skin.panel}}>‹ Back</button>}<h1 style={{fontSize:38,fontWeight:400,margin:0}}>{settings.theme==="reading"&&<small className="rr-page-kicker">READING ROOM / YOUR NOTEBOOK</small>}{game?.name??(page.collectionId?lib.collections.find(c=>c.id===page.collectionId)?.name:names[page.place])??names[page.place]}</h1>{(page.place==="library"||page.place==="search")&&<button aria-label="Library game filter" onClick={()=>menu.open(collectionMenu(settings.theme,"library").sub!(),"Library games",{page:true})} style={{...itemStyle,width:"auto",minHeight:36,padding:"8px 14px",marginLeft:"auto",fontSize:16,background:skin.panel}}>{gameChoiceLabel(settings,"library")} ▾</button>}</header>
      {settings.theme!=="nazarick"&&<nav className="dht-page-tabs" aria-label="Page tabs">{tabs.map(place=><button key={place} style={{borderRadius:skin.radius,...skin.ring(page.place===place)}} aria-current={page.place===place?"page":undefined} onClick={()=>switchTab(place)}>{names[place]}</button>)}</nav>}
      {subtitle&&<div className="dht-page-subtitle" style={{fontSize:21,color:skin.tabText??skin.sub}}>{subtitle}</div>}
      {(page.place==="search"||page.place==="library")&&<input ref={inputRef} aria-label="Search games" placeholder="Search games…" value={query} onChange={e=>{setQuery(e.target.value);setSel(0);}} onKeyDown={e=>e.stopPropagation()} style={{fontSize:24,padding:14,background:skin.panel,color:skin.text,border:`1px solid ${skin.sub}`,borderRadius:skin.radius}}/>}
      {notice&&<p role="status">{notice}</p>}
      {(page.place==="browser"||page.place==="community") ? <div style={{display:"flex",flexDirection:"column",gap:12,flex:1,minHeight:0}}><form onSubmit={e=>{e.preventDefault();try{const u=new URL(address.includes("://")?address:`https://${address}`);if(u.protocol!=="https:")throw new Error();setWebUrl(u.href);setNotice("");}catch{setNotice("Enter a valid HTTPS address.");}}} style={{display:"flex",gap:12}}><input aria-label="Web address" value={address} onChange={e=>setAddress(e.target.value)} onKeyDown={e=>e.stopPropagation()} style={{flex:1,fontSize:21,padding:12}}/><button type="submit" style={{fontSize:20,padding:12}}>Go</button></form><iframe title="Themed web browser" src={webUrl} sandbox="allow-scripts allow-forms allow-same-origin allow-popups" style={{border:0,background:"white",flex:1}}/><div style={{fontSize:17}}>Some sites block embedded browsing. Checkout and sign-in use Steam’s browser.</div><button onClick={()=>{const sc=client();if(sc?.System?.OpenInSystemBrowser)sc.System.OpenInSystemBrowser(webUrl);else setNotice("The browser handoff is only available on Steam Deck.");}} style={{...itemStyle,background:skin.panel,minHeight:45,fontSize:20}}>Open in system browser</button></div> : <div className={`rr-page-body${settings.theme==="reading"&&page.place==="friends"?" rr-friends-split":""}`} style={{display:"flex",gap:38,minHeight:0,flex:1}}>
        {game&&<GameArt g={game} kind="portrait" style={{width:250,alignSelf:"flex-start",maxHeight:"85%",borderRadius:skin.radius}}/>}
        <div className="rr-page-entries" ref={listRef} style={{overflowY:"auto",flex:1,padding:6}}>{rows.length?rows.map((r,i)=><button key={`${r.label}-${i}`} className="dht-destination-row" data-selected={current===i} onClick={()=>choose(i)} style={{...itemStyle,marginBottom:8,background:current===i?skin.accent:skin.panel,color:current===i?skin.accentText:skin.text,...(current===i?{outline:`2px solid ${skin.sub}`,outlineOffset:1}:{} )}}>{r.avatar?<img className="rr-friend-avatar" src={r.avatar} alt=""/>:r.game?<GameArt g={r.game} kind="portrait" style={{width:42,height:58,borderRadius:3}}/>:<Icon name={r.icon??"info"} size={32}/>}<span><span style={{display:"block",fontSize:settings.tvMode?27:24}}>{r.label}</span>{r.sub&&<span style={{display:"block",fontSize:18,marginTop:5}}>{r.sub}</span>}</span></button>):<p className="rr-page-empty" style={{fontSize:24}}>{settings.theme==="reading"?"This page is waiting for your next chapter.":"Nothing to display."}</p>}</div>
      {settings.theme==="reading"&&page.place==="friends"&&rows[current]&&<ReadingChat name={rows[current].label} avatar={rows[current].avatar} onOpenSteam={rows[current].run}/>}
      </div>}
      <footer style={{fontSize:19,color:skin.tabText??skin.text}}>{settings.theme==="nazarick"?"A · Select　 L1 / R1 · Categories　":"A · Select　 B · Back　"}{page.place==="library"||page.place==="search"?"X · Filter　 Y · Search":""}</footer>
    </div><MenuView menu={menu} variant={menuVariant}/>
  </Stage></div>;
}
