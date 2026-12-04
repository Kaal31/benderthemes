import {callable} from "@decky/api";
import {useEffect,useState} from "react";
import {Settings} from "./settings";
import {useBattery} from "./steam";
import {useLoadedPluginNames} from "./pluginPresence";
import {pluginIntegrationEnabled} from "./pluginIntegrationSettings";
import {BackgroundMedia} from "./WallpaperMedia";
export type ContinueMedia={url:string;file:string;kind:"video"|"image";policy:"always"|"ac"};
const read=callable<[number],ContinueMedia|null>("continue_background");
const cache=new Map<number,{at:number;value:Promise<ContinueMedia|null>}>();
export function useContinueBackground(settings:Settings,appid?:number,enabled=true){
 const names=useLoadedPluginNames(),battery=useBattery();
 const allowed=enabled&&pluginIntegrationEnabled("continue",settings)&&names.some(n=>/^Continue\??$/i.test(n));
 const [result,setResult]=useState<{appid:number;media:ContinueMedia|null}|null>(null);
 useEffect(()=>{let alive=true;setResult(null);if(!allowed||!appid)return;
  const load=()=>{let entry=cache.get(appid);if(!entry||Date.now()-entry.at>5000){if(cache.size>=64)cache.delete(cache.keys().next().value!);entry={at:Date.now(),value:read(appid).catch(()=>null)};cache.set(appid,entry);}void entry.value.then(media=>{if(alive)setResult({appid,media})});};
  const timer=setTimeout(load,300),refresh=setInterval(load,10000);
  return()=>{alive=false;clearTimeout(timer);clearInterval(refresh)};
 },[allowed,appid]);
 const media=allowed&&result&&result.appid===appid?result.media:null;
 return media&&(media.kind!=="video"||settings.videoBackgrounds[settings.theme]!==false&&(media.policy==="always"||battery?.charging===true))?media:null;
}
export function ContinueBackgroundLayer({media,paused=false,onReady,onError}:{media:ContinueMedia|null;paused?:boolean;onReady?:()=>void;onError?:()=>void}){
 const [ready,setReady]=useState(""),[failed,setFailed]=useState("");
 if(!media||failed===media.url)return null;
 return <div data-continue-background="" style={{position:"absolute",inset:0,pointerEvents:"none",opacity:ready===media.url?1:0,transition:"opacity 400ms ease"}}><BackgroundMedia key={media.url} src={media.url} mediaKind={media.kind} paused={paused} onReady={()=>{setReady(media.url);onReady?.()}} onError={()=>{setFailed(media.url);onError?.()}}/></div>;
}
