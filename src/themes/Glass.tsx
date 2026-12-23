import {useAppOrder} from "./nativeAppOrder";
import {useEffect, useRef, useState} from "react";
import {GameFilterButton,GameArt, Icon, IconName, useHome} from "../common";
import {Press, Stage, ThemeRoot, useStage} from "../input";
import {useReportFocus} from "../focus";
import {openSteam, SteamPlace} from "../library";
import {fmtTime, playSound, useClock, useSteamStatus} from "../steam";
import {NativeVisuals} from "./NativeVisuals";
import {musicPlayer, usePlayer} from "../musicPlayer";
import {updateSettings} from "../settings";
const dock:{label:string;icon:IconName;place?:SteamPlace}[]=[{label:"Home",icon:"home"},{label:"Library",icon:"library",place:"library"},{label:"Store",icon:"store",place:"store"},{label:"Friends",icon:"friends",place:"friends"},{label:"Downloads",icon:"download",place:"downloads"},{label:"Settings",icon:"gear",place:"settings"}];
export function GlassHome({ios=false}:{ios?:boolean}){return <Stage><GlassSurface ios={ios}/></Stage>;}
function GlassSurface({ios}:{ios:boolean}){
 const api=useHome(),{H}=useStage(),clock=useClock(),status=useSteamStatus(),player=usePlayer();
 const games=api.lib.games,[index,setIndex]=useState(0),[recentIndex,setRecentIndex]=useState(0),[zone,setZone]=useState<"games"|"recent"|"dock">("games"),[nav,setNav]=useState(0),[drawer,setDrawer]=useState(0),[dragging,setDragging]=useState(false);
 const columns=ios?6:8,rows=ios?3:2,perPage=columns*rows;
 const id=ios?"ios6":"blue-glass";
 const utilities=[...dock.slice(1),{label:"Media",icon:"photo" as const,place:"media" as const},{label:"Web",icon:"globe" as const,place:"browser" as const},{label:"Notifications",icon:"bell" as const,place:"notifications" as const}];
 const order=useAppOrder(id,[...games.map(g=>`game:${g.appid}`),...utilities.map(t=>`nav:${t.place}`)],dock.map(t=>`nav:${t.place??"home"}`));
 const lookup=(key:string)=>key.startsWith("game:")?{key,game:games.find(g=>`game:${g.appid}`===key),item:undefined}:{key,game:undefined,item:[...dock,...utilities].find(t=>`nav:${t.place??"home"}`===key)};
 const apps=order.apps.map(lookup),dockApps=order.dock.map(lookup);
 const appCount=apps.length,recentGames=ios?[]:games.slice(0,16);
 const selected=Math.min(index,Math.max(0,appCount-1));
 const recentSelected=Math.min(recentIndex,Math.max(0,recentGames.length-1));
 const dockSelected=Math.min(nav,Math.max(0,dockApps.length-1));
 const game=zone==="recent"?recentGames[recentSelected]:zone==="games"?apps[selected]?.game:undefined;
 const page=Math.floor(selected/perPage),pages=Math.max(1,Math.ceil(appCount/perPage));
 const gesture=useRef<{x:number;y:number;drawer:boolean;start:number}|null>(null),swiped=useRef(false);
 const recent=useRef<HTMLDivElement>(null);
 useReportFocus(game);
 const choose=(i:number)=>{
  const next=Math.max(0,Math.min(appCount-1,i));
  if(next!==selected){setIndex(next);playSound("move");}
 };
 useEffect(()=>{
  if(zone!=="recent")return;
  const shelf=recent.current,cover=shelf?.children[recentSelected];
  if(!shelf||!cover)return;
  const viewport=shelf.getBoundingClientRect(),tile=cover.getBoundingClientRect();
  const scale=viewport.width/shelf.clientWidth||1;
  if(tile.left<viewport.left)shelf.scrollLeft+=(tile.left-viewport.left)/scale;
  else if(tile.right>viewport.right)shelf.scrollLeft+=(tile.right-viewport.right)/scale;
 },[recentSelected,zone,game?.appid]);
 const input=({btn}:Press)=>{
  if(api.busy)return false;
  if(btn==="menu"||btn==="y"){api.openSettings();return true;}
  if(btn==="b"){if(drawer){setDrawer(0);return true;}if(zone!=="games"){setZone("games");return true;}return false;}
  if(drawer){if(btn==="up")setDrawer(0);else if(btn==="a")musicPlayer.toggle();return true;}
  if(btn==="x"){if(game)api.details(game);return true;}
  if((btn==="l1"||btn==="r1")&&(ios||zone==="games")){
   choose(Math.max(0,Math.min(pages-1,page+(btn==="r1"?1:-1)))*perPage);
   setZone("games");
   return true;
  }
  if(zone==="dock"){
   if((btn==="left"||btn==="right")&&dockApps.length>1){
    setNav((dockSelected+(btn==="right"?1:dockApps.length-1))%dockApps.length);
    playSound("move");
   }else if(btn==="up")setZone(recentGames.length?"recent":"games");
   else if(btn==="a"){
    const entry=dockApps[dockSelected];
    if(entry?.game)api.activate(entry.game,()=>api.launch(entry.game!));
    else if(entry?.item?.place)openSteam(entry.item.place);
    else setZone("games");
   }
   return true;
  }
  if(btn==="a"){
   if(game)api.activate(game,()=>api.launch(game));
   else if(zone==="games"&&apps[selected]?.item?.place)openSteam(apps[selected].item!.place!);
   return true;
  }
  if(zone==="recent"){
   if(btn==="up")setZone("games");
   else if(btn==="down")setZone(dockApps.length?"dock":"games");
   else if(btn==="left"||btn==="right"){
    const next=Math.max(0,Math.min(recentGames.length-1,recentSelected+(btn==="left"?-1:1)));
    if(next!==recentSelected){setRecentIndex(next);playSound("move");}
   }
   return true;
  }
  if(btn==="up"&&selected%perPage<columns){if(ios)setDrawer(1);return true;}
  if(btn==="down"&&(selected%perPage>=perPage-columns||selected+columns>=appCount)){
   if(recentGames.length)setZone("recent");
   else if(dockApps.length)setZone("dock");
   return true;
  }
  if(["left","right","up","down"].includes(btn)){choose(selected+(btn==="left"?-1:btn==="right"?1:btn==="up"?-columns:columns));return true;}return false;
 };
 const endGesture=(e:React.PointerEvent<HTMLDivElement>)=>{const start=gesture.current;gesture.current=null;setDragging(false);if(!start)return;
  if(order.end())return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(start.drawer){setDrawer(Math.abs(dy)<8&&start.start===0?1:dy>40||start.start+dy/(H)>.5?1:0);swiped.current=Math.abs(dy)>10;}
  else if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)){choose(Math.max(0,Math.min(pages-1,page+(dx<0?1:-1)))*perPage);swiped.current=true;}
 };
 return <ThemeRoot onInput={input} hints={{a:game?.installed===false?"Install":"Play",x:"Details",y:"Options"}}><NativeVisuals id={id}>
  <style>{`.dht-native-${id} #dashboard{width:1280px;height:${H}px;transform:none;--home-extra:0px}.dht-native-${id} main.apps-panel{display:block;left:0;right:0;position:absolute;top:${ios?28:45}px;bottom:${ios?140:310}px;height:auto;padding:20px 45px;overflow:hidden}.dht-native-${id} #dashboard #apps{width:100%;display:block;position:relative;height:calc(100% - ${ios?0:42}px);max-height:none;overflow:hidden;padding:0;touch-action:pan-y}.dht-native-${id} #apps>.native-app-page{position:absolute;inset:0;display:grid;grid-template-columns:repeat(${columns},1fr);grid-template-rows:repeat(${rows},${ios?143:170}px);align-content:space-between;gap:${ios?15:10}px;transform:translateX(calc((var(--page) - ${page}) * 100%));transition:transform ${api.settings.animations?"180ms ease":"none"};padding:${ios?"20px 8px 40px":"12px 8px"}}.dht-native-${id} .game-app{align-self:start;justify-self:center;max-width:140px;width:100%;min-width:0}.dht-native-${id} .cover-frame{width:${ios?99:116}px;height:${ios?99:116}px;max-width:100%;display:block;margin:auto;position:relative;overflow:hidden}.dht-native-${id} .cover-frame img{width:100%;height:100%;object-fit:cover}.dht-native-${id} .app-label{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dht-native-${id} .recent{position:absolute;left:0;right:0;bottom:82px;height:216px}.dht-native-${id} .recent .cover{width:171px;height:130px;overflow:visible;-webkit-box-reflect:none}.dht-native-${id} .recent .cover .cover-frame{width:100%;height:100%;overflow:hidden;-webkit-box-reflect:below 4px linear-gradient(transparent 55%,#ffffff20)}.dht-native-${id} #dashboard>footer>button{display:flex!important;position:relative;visibility:visible}.dht-native-${id} footer{z-index:4;height:${ios?106:82}px}.dht-native-${id} .springboard-dots{position:absolute;left:0;right:0;bottom:116px;display:flex;justify-content:center;gap:12px;z-index:3}.dht-native-${id} .native-drawer{position:absolute;left:0;right:0;top:0;height:100%;z-index:80;background:linear-gradient(#536477,#1e2a3a);box-shadow:0 8px 30px #0009;transform:translateY(${(drawer-1)*100}%);transition:transform ${dragging?"none":"180ms ease"};padding:24px 45px;color:white;touch-action:none}.dht-native-${id} .native-drawer button{padding:12px;margin:10px;background:#7890a9;border:1px solid #d9eaff;color:white;border-radius:8px}.dht-native-${id} .drawer-handle{position:absolute;bottom:0;left:40%;width:20%;height:35px;display:grid;place-items:center;font-size:24px}.dht-native-${id} header{touch-action:none}.dht-native-${id} .native-drawer input{width:65%}.dht-native-${id} #apps .system-app-art{display:grid;place-items:center}.dht-native-${id} #apps .system-app-art>svg,.dht-native-${id} #apps .system-app-art>img{width:68%;height:68%;padding:0;margin:0;border:0;background:none;object-fit:contain;justify-self:center;align-self:center}.dht-native-${id} .ios-dock-art{display:grid;place-items:center;flex:none;width:73px;height:73px;border-radius:15px;border:1px solid #0b2c5380;background:linear-gradient(#9accff 0%,#5a9ce6 49%,#1d6bc3 50%,#2d93e6);box-shadow:inset 0 1px #fff,0 3px 4px #0007;-webkit-box-reflect:below 2px linear-gradient(transparent 48%,#fff3)}.dht-native-${id} #dashboard footer .ios-dock-art>svg,.dht-native-${id} #dashboard footer .ios-dock-art>img{width:50px;height:50px;padding:0;margin:0;background:none;border:0;border-radius:0;box-shadow:none;outline:none!important;-webkit-box-reflect:unset;color:white;object-fit:contain}.dht-native-${id} footer .selected .ios-dock-art{outline:2px solid #fff9;outline-offset:2px}`}</style>
  {/* Horizontal scrolling also clips vertical overflow. Reserve the focus halo's
      space inside the shelf, offsetting it to keep every cover in place. */}
  {!ios&&<style>{`.dht-native-blue-glass #dashboard #shelf{padding-top:24px;margin-top:-22px}`}</style>}
  <div id="dashboard">
   <header onPointerDown={e=>{if(!ios)return;gesture.current={x:e.clientX,y:e.clientY,drawer:true,start:drawer};swiped.current=false;}} onPointerMove={e=>{const g=gesture.current;if(g?.drawer){setDragging(true);setDrawer(Math.max(0,Math.min(1,g.start+(e.clientY-g.y)/(H))));}}} onPointerUp={endGesture} onPointerCancel={()=>{gesture.current=null;setDragging(false);setDrawer(0);}}><div className="brand"><Icon name="steam" size={24}/>{ios?"iPad":"Steam Deck"}<Icon name="wifi" size={20}/></div><time id="clock">{fmtTime(clock,api.settings.clock24)}</time><div className="status">{ios&&<button aria-label="Open Notification Center" onClick={()=>setDrawer(1)} style={{position:"absolute",inset:"0 35%",width:"30%",height:"100%",background:"transparent"}}/>}<button aria-label="Search" onClick={()=>openSteam("search")}><Icon name="search"/></button></div></header>
   <main className="apps-panel"><div className="apps-heading" style={ios?{display:"none"}:{height:42,display:"flex",justifyContent:"space-between"}}><h1>{ios?"Games":"Your Games"}</h1>{!ios&&<GameFilterButton/>}<span>{games.length} games</span></div><div id="apps" onClickCapture={order.click} onPointerMove={order.move} onPointerDown={e=>{order.down(e);gesture.current={x:e.clientX,y:e.clientY,drawer:false,start:0};swiped.current=false;}} onPointerUp={endGesture} onPointerCancel={()=>{order.end();gesture.current=null;}}>{Array.from({length:pages},(_,p)=><div key={p} className="native-app-page" inert={p!==page?true:undefined} style={{"--page":p} as React.CSSProperties}>{apps.slice(p*perPage,(p+1)*perPage).map(({key,game:g,item},i)=><button key={key} className={`game-app ${zone==="games"&&selected===p*perPage+i?"selected":""}`} data-layout-key={key} data-appid={g?.appid} aria-label={g?.name??item?.label} style={{opacity:order.held===key? .4:1}} onClick={()=>{if(swiped.current){swiped.current=false;return;}setIndex(p*perPage+i);setZone("games");if(g)api.activate(g,()=>api.launch(g));else if(item?.place)openSteam(item.place);}}><span className={`cover-frame${g?"":" system-app-art"}`}>{g?<GameArt g={g} kind="portrait" flat style={{width:"100%",height:"100%"}}/>:<Icon name={item?.icon??"apps"} size={68}/>}<span className="glass-shine"/>{g?.shortcut&&<small className="non-steam-badge">Non-Steam</small>}</span><span className="app-label">{g?.name??item?.label}</span></button>)}</div>)}</div></main>
   {!ios&&<section className="recent"><div className="section-heading"><h2>◷ Recently Played</h2><button className="view-all" onClick={()=>openSteam("library")}>View all games</button></div><div id="shelf" ref={recent}>{recentGames.map((g,i)=><button key={g.appid} className={`cover ${zone==="recent"&&recentSelected===i?"selected":""}`} data-appid={g.appid} aria-label={g.name} onClick={()=>{setRecentIndex(i);setZone("recent");api.activate(g,()=>api.launch(g));}}><span className="cover-frame"><GameArt g={g} kind="landscape" flat style={{width:"100%",height:"100%"}}/></span><span className="app-label" style={{display:"none"}}>{g.name}</span></button>)}</div></section>}
   {ios&&<div className="springboard-dots">{Array.from({length:pages},(_,i)=><button key={i} className={page===i?"on":""} aria-label={`Page ${i+1}`} aria-current={page===i?"true":undefined} onClick={()=>choose(i*perPage)}/>)}</div>}
   <footer onPointerDown={order.down} onPointerMove={order.move} onPointerUp={()=>order.end()} onPointerCancel={()=>order.end()} onClickCapture={order.click}>{dockApps.map(({key,game:g,item},i)=><button data-layout-key={key} data-home-dock="true" data-place={item?.place??(g?undefined:"home")} key={key} className={zone==="dock"&&dockSelected===i?"selected":""} aria-label={g?.name??item?.label} style={{opacity:order.held===key? .4:1}} onClick={()=>{setNav(i);setZone("dock");if(g)api.activate(g,()=>api.launch(g));else if(item?.place)openSteam(item.place);else setZone("games");}}>{g?<GameArt g={g} kind="portrait" flat style={{width:65,height:65,borderRadius:14}}/>:ios?<span className="ios-dock-art"><Icon name={item?.icon??"home"} size={50}/></span>:<Icon name={item?.icon??"home"} size={34}/>}<span>{g?.name??item?.label}</span></button>)}</footer>
   {ios&&<section className={`native-drawer ios-notification-center ${drawer>0?"open":""}`} inert={drawer===0?true:undefined} aria-label="Notification Center" onPointerDown={e=>{if((e.target as HTMLElement).closest("button,input"))return;gesture.current={x:e.clientX,y:e.clientY,drawer:true,start:drawer};}} onPointerMove={e=>{const g=gesture.current;if(g?.drawer){setDragging(true);setDrawer(Math.max(0,Math.min(1,g.start+(e.clientY-g.y)/(H))));}}} onPointerUp={endGesture} onPointerCancel={()=>{gesture.current=null;setDragging(false);setDrawer(drawer>.5?1:0);}}><h2>Notification Center</h2><button className="nc-done" onClick={()=>setDrawer(0)}>Done</button><p>{status.notifications??0} unread notifications · {status.downloads??0} downloads</p><p>{player.album?.tracks[player.index]?.title??"No music playing"}</p><button onClick={()=>musicPlayer.prev()}>◀</button><button onClick={()=>musicPlayer.toggle()}>{player.playing?"Pause":"Play"}</button><button onClick={()=>musicPlayer.next()}>▶</button><p><label>Music volume <input type="range" min={0} max={100} value={api.settings.musicVolume} onChange={e=>updateSettings({musicVolume:Number(e.target.value)})}/></label></p><div className="drawer-handle nc-handle" aria-label="Drag up to close">━━━━</div></section>}
  </div>
 </NativeVisuals></ThemeRoot>;
}
