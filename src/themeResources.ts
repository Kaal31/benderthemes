import {callable,toaster} from "@decky/api";
import {getSettings} from "./settings";
import {resourcesChangedOnClose} from "./marketplaceState";
import {useSyncExternalStore} from "react";
import {ensureThemeAudio} from "./audioDownloads";
import {refreshThemes} from "./engine/registry";
import {refreshPacks} from "./steam";
import {logInfo} from './diag';

export type ResourceProgress={percent:number;message:string};
const ensureMedia=callable<[string],{success:boolean;error?:string}>("ensure_frame_media");
const ensureConsoleArtwork=callable<[string],{success:boolean;error?:string}>("console_artwork_install");
const ensureIntro=callable<[string,boolean],{ok:boolean;error?:string}>("default_intro_video");
const key=(id:string)=>id==="old-beta-big-picture"?"old-big-picture":id;
const ready=new Set<string>();
const readyListeners=new Set<()=>void>();
const subscribeReady=(fn:()=>void)=>{readyListeners.add(fn);return()=>{readyListeners.delete(fn);};};
const pending=new Map<string,{promise:Promise<void>;progress:ResourceProgress;listeners:Set<(p:ResourceProgress)=>void>}>();
export const themeResourcesReady=(id:string)=>ready.has(key(id));
export function useThemeResourcesReady(id:string){return useSyncExternalStore(subscribeReady,()=>themeResourcesReady(id),()=>false);}
export function invalidateThemeResources(id:string){if(ready.delete(key(id)))readyListeners.forEach(fn=>fn());}

/** Hub downloads and first-open recovery share one preparation operation. */
export async function prepareThemeResources(id:string,onProgress?:(p:ResourceProgress)=>void):Promise<void>{
 id=key(id);
 if(ready.has(id))return;
 let task=pending.get(id);
 if(!task){
  task={promise:Promise.resolve(),progress:{percent:85,message:"Downloading theme media…"},listeners:new Set()};
  pending.set(id,task);
  const current=task;
  const report=(progress:ResourceProgress)=>{current.progress=progress;current.listeners.forEach(fn=>fn(progress));};
  current.promise=(async()=>{
   const media=await ensureMedia(id);
   if(!media.success)throw new Error(media.error||"Could not download theme media.");
   if((id==='xbox'||id==='x360')&&getSettings().originalConsoleArtwork!==false){
    report({percent:89,message:"Downloading stock console artwork..."});
    try{
     const artwork=await ensureConsoleArtwork(id);
     if(!artwork.success)throw Error(artwork.error||'Stock artwork unavailable');
     resourcesChangedOnClose();
    }catch(error){toaster.toast({title:'Stock artwork unavailable',body:'Using authored fallback artwork. Retry the original artwork download in Theme options. '+String(error)});}
   }
   report({percent:92,message:"Downloading theme audio…"});
   if(!await ensureThemeAudio(id,{notifyResources:false,quiet:true}))throw new Error("Could not download theme audio. Please retry.");
   // Optional startup media shares the Hub button's progress; an unavailable
   // source must not stop an otherwise usable theme from installing.
   if(getSettings().themeStartupIntros?.[id]!==false){
    report({percent:96,message:'Downloading theme startup video…'});
    try{const intro=await ensureIntro(id,true);if(!intro?.ok)logInfo(`Default intro (${id}): ${intro?.error??'source unavailable'}`);}catch(error){logInfo(`Default intro (${id}): ${String(error)}`);}
   }
   report({percent:98,message:'Preparing theme…'});
   await Promise.all([refreshThemes(),refreshPacks()]);
   ready.add(id);
   readyListeners.forEach(fn=>fn());
  })().finally(()=>pending.delete(id));
 }
 if(onProgress){task.listeners.add(onProgress);onProgress(task.progress);}
 try{await task.promise;}finally{if(onProgress)task.listeners.delete(onProgress);}
}
