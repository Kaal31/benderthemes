import {defaultIntroVideo,hasDefaultIntroVideo} from './defaultIntroVideo';
import {dashboardStyle} from './xboxDashboardPacks';
import {callable,toaster} from "@decky/api";
import {getSettings} from "./settings";
import {resourcesChangedOnClose} from "./marketplaceState";
import {useSyncExternalStore} from "react";
import {ensureThemeAudio} from "./audioDownloads";
import {refreshThemes} from "./engine/registry";
import {refreshPacks} from "./steam";

export type ResourceProgress={percent:number;message:string};
const ensureMedia=callable<[string],{success:boolean;error?:string}>("ensure_frame_media");
const ensureConsoleArtwork=callable<[string],{success:boolean;error?:string}>("console_artwork_install");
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
 const introId=id==="old-beta-big-picture"?id:undefined;
 id=key(id);
 const dashboard=dashboardStyle(id),layout=dashboard?'x360':id;
 if(ready.has(id))return;
 let task=pending.get(id);
 if(!task){
  task={promise:Promise.resolve(),progress:{percent:85,message:"Downloading theme media…"},listeners:new Set()};
  pending.set(id,task);
  const current=task;
  const report=(progress:ResourceProgress)=>{current.progress=progress;current.listeners.forEach(fn=>fn(progress));};
  current.promise=(async()=>{
   const media=await ensureMedia(layout);
   if(!media.success)throw new Error(media.error||"Could not download theme media.");
   if((layout==='xbox'||layout==='x360')&&getSettings().originalConsoleArtwork!==false){
    report({percent:89,message:"Downloading stock console artwork..."});
    try{
     const artwork=await ensureConsoleArtwork(dashboard?id:layout==='x360'?`x360-${getSettings().x360.style}`:id);
     if(!artwork.success)throw Error(artwork.error||'Stock artwork unavailable');
     resourcesChangedOnClose();
    }catch(error){toaster.toast({title:'Stock artwork unavailable',body:'Using authored fallback artwork. Retry the original artwork download in Theme options. '+String(error)});}
   }
   report({percent:92,message:"Downloading theme audio…"});
   if(!await ensureThemeAudio(dashboard?`x360:${dashboard}`:id,{notifyResources:false,quiet:true}))throw new Error("Could not download theme audio. Please retry.");
   const intro=introId??layout;
   if(hasDefaultIntroVideo(intro)&&getSettings().themeStartupIntros?.[intro]!==false){
    report({percent:96,message:"Downloading theme startup video…"});
    const download=defaultIntroVideo(intro,true);
    // Big Picture can play the shared MP4 while an optional download finishes.
    if(layout!=="old-big-picture")await download;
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
