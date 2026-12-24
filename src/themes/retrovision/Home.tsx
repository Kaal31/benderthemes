import { Navigation } from "@decky/ui";
import { Component, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { GameArt, useHome } from "../../common";
import { ThemeRoot } from "../../input";
import { logInfo, reportError } from "../../diag";
import { loadLibrary, openSteam } from "../../library";
import { ThemeActivity } from "../../performance";
import { useLoadedPluginNames } from "../../pluginPresence";
import { watchCartridges, CARTRIDGE_PLUGIN } from "./cartridge";
import { getRawSettings, updateSettings as saveHubSettings } from "../../settings";
import { adaptGame } from "./host";
import { listenForOutputVolume } from "./volumeButtons";
import { pushPad } from "./pad";
import { registerRoomControls } from "./roomControls";
import { World, SteamPage } from "./scene/world";
import { useFriends } from "../../activity";
import { PageHandle, TapePage } from "./ui/TapePages";
import { PageFx } from "./ui/PageFx";
import { TapeGlass, WIDTH, HEIGHT } from "./ui/glass";
import { CASSETTE_TOGGLES, MIX_ROWS, getSettings as getRoomSettings, onSettings, readCassetteSettings, updateSettings } from "./settings";

declare const SteamClient: any;

class TapeBoundary extends Component<{page:SteamPage; children:ReactNode}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  componentDidCatch(error:Error) {
    reportError(`[retrovision] cassette=${this.props.page} event=render-failed`,error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div role="alert" style={{height:"100%",display:"grid",placeItems:"center",background:"#130953",color:"#fff",font:"bold 32px monospace"}}>
      TAPE READ ERROR · B EJECT
    </div>;
  }
}

export function RetrovisionHome() {
  const api = useHome();
  const active = useContext(ThemeActivity);
  const roomActive = useRef(active);
  roomActive.current = active;
  const current = useRef(api);
  current.current = api;
  const cartridgeEnabled = useLoadedPluginNames().some(name => CARTRIDGE_PLUGIN.test(name));
  const games = api.lib.games;
  const tapeGames = useMemo(() => games.map(adaptGame), [games]);
  const currentTapes = useRef(tapeGames);
  currentTapes.current = tapeGames;
  const stage = useRef<HTMLDivElement>(null);
  const room = useRef<World | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState("");
  const attempt = useRef(0);
  const [page,setPage]=useState<SteamPage|null>(null);
  const pageHandle=useRef<PageHandle>(null);
  const glass=useMemo(()=>new TapeGlass(),[]);
  const friends=useFriends(page==="friends",true);
  const library=useMemo(()=>page ? api.library.games.map(adaptGame) : [],[page,api.library.games]);
  const pageButton=(button:string)=>{
    const world=room.current;
    if(!world?.pageOpen || world.state==="typing")return false;
    if(button==="l1" || button==="r1")world.stepAngle(button==="l1"?-1:1);
    else if(button==="eject" || !(pageHandle.current?.fire(button) ?? button!=="b"))world.closePage();
    return true;
  };
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState("cable");
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    const host = stage.current;
    if (!host || failed) return;
    let timeout: ReturnType<typeof setInterval>;
    const id=++attempt.current, started=performance.now();
    let stageName="room initialization", reported=false;
    const elapsed=()=>Math.round(performance.now()-started);
    const fail=(error:unknown)=>{
      if(reported)return;
      reported=true;
      const {clientWidth:w,clientHeight:h}=host;
      const message=error instanceof Error?error.message:String(error);
      reportError(`[retrovision] attempt=${id} stage=${stageName} elapsed=${elapsed()}ms viewport=${w}x${h} active=${roomActive.current} hidden=${host.ownerDocument.hidden}`,error);
      glass.select(null);
      setPage(null);
      setFailed(`${stageName} · ${message.slice(0,160)}`);
    };
    let receivedFrame=false;
    const logStartup=(event:string)=>logInfo(`[retrovision] attempt=${id} ${event} stage=${stageName} elapsed=${elapsed()}ms viewport=${host.clientWidth}x${host.clientHeight} active=${roomActive.current} busy=${current.current.busy} hidden=${host.ownerDocument.hidden}`);
    logStartup("starting");
    let world: World;
    try {
      const saved = readCassetteSettings(current.current.settings.frameData.retrovision);
      updateSettings({ ...saved, sounds: current.current.settings.sounds });
      world = new World(host.ownerDocument, host, {
        games: () => currentTapes.current,
        launch: game => {
          const item = current.current.library.byId.get(game.appid);
          if (item) current.current.launch(item);
        },
        details: game => {
          const item = current.current.library.byId.get(game.appid);
          if (item) current.current.details(item);
        },
        nav: (page, url) => {
          if (page === "cable" && url) { Navigation.NavigateToSteamWeb(url); return; }
          if (page === "settings") current.current.openSettings();
          else if (page === "screenshots") current.current.openMedia();
          else if (page === "library" || page === "store" || page === "friends" || page === "downloads" || page === "power") openSteam(page);
        },
        frontmost: () => roomActive.current && !current.current.busy,
        onState: setMode,
        onStage: stage => {stageName=stage;},
        page: tape => {glass.select(tape);setPage(tape);},
        onPageRect: glass.move,
        onKbTop: glass.clip,
        onSignal: message=>logInfo(`[retrovision] tv attempt=${id} ${message}`),
        onContext: status => logInfo(`[retrovision] attempt=${id} WebGL context ${status} at ${stageName}`),
        onFrameStall: () => logStartup("animation frames stalled, using timer"),
        onReady: () => {
          receivedFrame=true;
          clearInterval(timeout);
          logInfo(`[retrovision] attempt=${id} first frame in ${elapsed()}ms`);
          setReady(true);
        },
        onError: fail,
        onFocus: game => setTitle(game?.name ?? ""),
        button: button => {
          if(pageButton(button))return;
          if (button === "eject") world.ejectTape();
          else if (button !== "menu") world.press(button as Parameters<World["press"]>[0]);
        },
      });
    } catch (error) {
      fail(error);
      host.replaceChildren();
      return;
    }
    const startupCheck=setTimeout(()=>{
      if (!receivedFrame && !reported) logStartup("still waiting");
    },2000);
    // Only count foreground time. Steam hides this document behind games and overlays.
    let activeSeconds=0;
    timeout=setInterval(()=>{
      if (!roomActive.current || host.ownerDocument.hidden || current.current.busy) return;
      if (++activeSeconds>=30) fail("No first frame in 30 seconds");
    },1000);
    room.current = world;
    const stopControls = registerRoomControls(action => world.press(action === "lamp" ? "l2" : "r2"));
    const stopSaving = onSettings(settings => {
      const next = readCassetteSettings(settings);
      const saved = readCassetteSettings(getRawSettings().frameData.retrovision);
      if (CASSETTE_TOGGLES.every(({ key }) => next[key] === saved[key]) && MIX_ROWS.every(({ key }) => next[key] === saved[key])) return;
      saveHubSettings(previous => ({
        frameData: { ...previous.frameData, retrovision: { ...(previous.frameData.retrovision as Record<string, unknown> ?? {}), ...next } },
      }));
    });
    let unsubscribe: (() => void) | undefined;
    try {
      const device = typeof SteamClient === "undefined" ? undefined : SteamClient.Input;
      const subscription = device?.RegisterForControllerStateChanges?.(pushPad);
      unsubscribe = () => subscription?.unregister?.();
    } catch (error) {
      console.warn("Retrovision raw controller input unavailable", error);
    }
    const volume = typeof SteamClient === "undefined" ? undefined : SteamClient.System?.Audio;
    const stopVolume = listenForOutputVolume(volume, value => world.showOutputVolume(value));
    return () => {
      clearInterval(timeout);
      clearTimeout(startupCheck);
      if (!receivedFrame && !reported) logStartup("left before first frame");
      glass.select(null);
      room.current = null;
      stopControls();
      stopVolume();
      stopSaving();
      try { unsubscribe?.(); } finally { world.dispose(); }
    };
  }, [failed]);

  useEffect(() => {
    updateSettings({ ...readCassetteSettings(api.settings.frameData.retrovision), sounds: api.settings.sounds });
  }, [api.settings.frameData.retrovision, api.settings.sounds]);

  useEffect(() => {
    const world = room.current;
    if (!world || !cartridgeEnabled) return;
    world.setCartridgeIntegration(true);
    const stop = watchCartridges(
      () => loadLibrary("all", "recent", 10000).byId.values(),
      cartridge => world.setDetectedCartridge(cartridge),
    );
    return () => {
      stop();
      if (room.current === world) world.setCartridgeIntegration(false);
    };
  }, [cartridgeEnabled,failed]);

  const restart=()=>{setReady(false);setFailed("");};
  const index = Math.min(selected, Math.max(0, games.length - 1));
  const game = games[index];
  return <ThemeRoot style={{position:"absolute",inset:0,background:"#100e24"}} onInput={({btn}) => {
    if (api.busy) return false;
    if (failed && btn==="x") {restart();return true;}
    // Never send theme-switching triggers to the room's legacy lamp/TV bindings.
    if (btn === "l2" || btn === "r2") return false;
    if (pageButton(btn)) return true;
    if (btn === "menu" && room.current?.state!=="typing") { api.openSettings(); return true; }
    if (room.current) { room.current.press(btn); return true; }
    if (btn === "left" || btn === "right") {
      setSelected(Math.max(0, Math.min(games.length - 1, index + (btn === "right" ? 1 : -1))));
      return true;
    }
    if (game && btn === "a") { api.activate(game, () => api.launch(game)); return true; }
    if (game && btn === "y") { api.details(game); return true; }
    return false;
  }}>
    {!failed && <div ref={stage} data-retrovision-room="" data-retrovision-ready={ready} data-retrovision-state={mode} style={{position:"absolute",inset:0,overflow:"hidden",touchAction:"none"}}
      onPointerMove={event => room.current?.hover(event.clientX, event.clientY)}
      onClick={event => room.current?.tap(event.clientX, event.clientY)}
      onContextMenu={event => { event.preventDefault(); if(!pageButton("b")) room.current?.press("b"); }}/>}
    {page && !failed && <div onContextMenu={event=>{event.preventDefault();pageButton("b");}} style={{position:"absolute",inset:0,pointerEvents:"none"}}>
      <div ref={glass.mount} style={{position:"absolute",left:0,top:0,width:WIDTH,height:HEIGHT,transformOrigin:"0 0",
        visibility:"hidden",pointerEvents:"auto",borderRadius:22,overflow:"hidden"}}>
        <PageFx w={WIDTH} h={HEIGHT} ps2={false} crt={getRoomSettings().crt} full={false}>
          <TapeBoundary key={page} page={page}>
            <TapePage ref={pageHandle} page={page} games={library} friends={friends} user={{name:api.user}} onTv
              ask={(title,initial,live)=>room.current?.typeText(initial,title,{inline:true,live}) ?? Promise.resolve(null)}/>
          </TapeBoundary>
        </PageFx>
      </div>
    </div>}
    {!ready && !failed && <div role="status" style={{position:"absolute",inset:0,display:"grid",placeItems:"center",background:"#100e24",color:"#ede4ff",font:"600 15px monospace"}}>Starting Retrovision…</div>}
    {failed && <div style={{padding:"5vh 6vw",color:"#f1e8ff",fontFamily:"monospace"}}>
      <h1>Retrovision</h1>
      <p>3D room unavailable</p>
      <p role="alert" style={{maxWidth:"60ch",overflowWrap:"anywhere"}}>{failed}</p>
      <button type="button" onClick={restart}>X · Retry room</button>
      {game ? <button type="button" onClick={() => api.activate(game, () => api.launch(game))}
        style={{color:"inherit",background:"#29213e",padding:12,border:"1px solid #ab93c9"}}>
        <GameArt g={game} kind="portrait" style={{width:124,height:186}}/>
        {game.name}
      </button> : <p>Your library is empty.</p>}
    </div>}
    {!page && (api.settings.frameData.retrovision as {hideFooter?:boolean}|undefined)?.hideFooter !== true && <footer data-retrovision-footer="" style={{position:"absolute",left:0,right:0,bottom:0,display:"flex",justifyContent:"space-between",padding:"12px 22px",background:"#090618d9",color:"#ede4ff",font:"600 13px monospace",pointerEvents:"none"}}>
      <span>{title || "RETROVISION"}</span>
      <span>{failed ? (game ? `← → Browse · A ${game.installed?"Play":"Install"} · X Retry · Y Details` : "X Retry") : mode === "inspect" ? "← → Turn tape · A Insert · B Put back" : mode === "preview" ? room.current?.audioSetupOpen ? "↑ ↓ Select · ← → Adjust · B Eject · L1 R1 Angle" : "↑ ↓ Choose · A Select · B Eject · L1 R1 Angle" : "↓ Browse tapes · A Select · L1 R1 Angle · ≡ Room settings"}</span>
    </footer>}
  </ThemeRoot>;
}
