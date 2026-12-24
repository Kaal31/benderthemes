import { t as localText } from "./i18n";
import {ReactNode,useEffect,useRef,useState} from "react";
import {loadAssets} from "./assets";
import {ConsoleStartup,CONSOLE_STARTUPS} from "./consoleStartup";
import {bundledThemeFileUrl} from "./engine/registry";
import {IntroVideoPlayer} from './engine/IntroVideoPlayer';
import {logInfo} from './diag';
import {defaultIntroVideo,hasDefaultIntroVideo} from './defaultIntroVideo';
/** Prefer the curated clip and retain verified pack media for offline playback. */
export function RecordedConsoleStartup({theme,leaving,finish,fallback}:{theme:string;leaving:boolean;finish:()=>void;fallback?:ReactNode}){
 const [url,setUrl]=useState<string|null|undefined>(undefined);
 const bigPicture=theme==="old-big-picture" || theme==="old-beta-big-picture";
 const [visibleUrl,setVisibleUrl]=useState<string|null>(null);
 const alternatives=useRef<string[]>([]);
 const finishRef=useRef(finish);finishRef.current=finish;
 const overlay=useRef<HTMLDivElement>(null),returnFocus=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  const node=overlay.current,doc=node?.ownerDocument;if(!node||!doc)return;
  const remember=()=>{const active=doc.activeElement;if(active instanceof HTMLElement&&!node.contains(active))returnFocus.current=active;};
  remember();node.addEventListener("pointerdown",remember);
  return()=>{node.removeEventListener("pointerdown",remember);const active=doc.activeElement,target=returnFocus.current;
   if(target?.isConnected&&(active===doc.body||active===null||node.contains(active)))target.focus({preventScroll:true});
  };
 },[]);
 useEffect(()=>{
  let alive=true;
  let retry:ReturnType<typeof setTimeout>|undefined;
  let localClips: (string|null|undefined)[]=bigPicture?[bundledThemeFileUrl("old-big-picture","intro.mp4")]:[];
  const select=(urls:(string|null|undefined)[])=>{
   alternatives.current=[...new Set(urls.filter((url):url is string=>!!url))];
   setUrl(alternatives.current.shift()??null);
  };
  const timeout=setTimeout(()=>{if(alive){
   alive=false;
   logInfo(`Startup video (${theme}): ${bigPicture?"catalog still pending, using pack intro":"asset lookup timed out"}`);
   select(localClips);
  }},bigPicture && localClips[0] ? 250 : 10000);
  const source=(async()=>{
   const remote=hasDefaultIntroVideo(theme)?defaultIntroVideo(theme,true):Promise.resolve(null);
   // The download continues for next time. Never replace a clip once it starts.
   if(bigPicture)return [(await remote)?.url,...localClips];
   let assets=await loadAssets('console-intros');
   if(alive&&!assets[theme]&&!assets[theme+'.webm']&&!assets[theme+'.mp4']){
    await new Promise<void>(resolve=>{retry=setTimeout(resolve,750);});
    if(alive)assets=await loadAssets('console-intros');
   }
   localClips=[assets[theme+'.webm'],assets[theme],assets[theme+'.mp4']];
   const curated=await remote;
   if(curated&&!curated.ok)logInfo(`Default intro (${theme}): ${curated.error??'source unavailable'}`);
   return [curated?.url,...localClips];
  })();
  source.then(urls=>{if(!alive)return;clearTimeout(timeout);if(!urls.some(Boolean))logInfo(`Startup video (${theme}): no recorded clip found`);select(urls);}).catch(e=>{if(alive){clearTimeout(timeout);logInfo(`Startup video (${theme}): asset lookup failed: ${String(e)}`);select(localClips);}});
  return()=>{alive=false;clearTimeout(timeout);clearTimeout(retry);};
 },[theme,bigPicture]);
 useEffect(()=>{
  if(url===null){const timer=setTimeout(()=>finishRef.current(),theme==='ps2'?7600:CONSOLE_STARTUPS[theme].duration);return()=>clearTimeout(timer);}
  return undefined;
 },[url,theme]);
 if(url===null)return <>{fallback??<ConsoleStartup theme={theme} leaving={leaving} finish={finish}/>}</>;
 return <div ref={overlay} className="dht-console-video" data-console={theme} role="button" tabIndex={0} aria-label={`${CONSOLE_STARTUPS[theme].name} video intro. Press any button to skip.`} onClick={finish} onKeyDown={e=>{e.preventDefault();finish();}} style={{position:"absolute",inset:0,zIndex:96,background:"#000",opacity:leaving||(bigPicture&&visibleUrl!==url)?0:1,transition:"opacity .5s",overflow:"hidden"}}>
 {url&&<IntroVideoPlayer key={url} url={url} label={theme} onFirstFrame={bigPicture?()=>setVisibleUrl(url):undefined} onDone={finish} onFailure={()=>setUrl(alternatives.current.shift()??null)}/>}
 <small style={{position:"absolute",bottom:"5%",left:0,right:0,textAlign:"center",color:"#ffffff88",fontFamily:"Segoe UI,Arial",fontSize:12}}>{localText("pressAnyButtonToSkip")}</small>
 </div>;
}
