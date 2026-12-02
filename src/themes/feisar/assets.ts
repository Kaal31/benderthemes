import {callable, openFilePicker, toaster} from "@decky/api";
import {useEffect, useState} from "react";
import {updateSettings, useShipFolder} from "./settings";

const listShips = callable<[folder: string], string[]>("feisar_ship_models");
const installShips = callable<[], {success: boolean; count?: number; error?: string}>("feisar_install_ships");
const NO_MODELS: string[] = [];
let downloading = false;

let pendingPack: Promise<string[]>|undefined;
async function installedShips(){
  if(!pendingPack)pendingPack=(async()=>{
    const cached=await listShips("@downloaded");if(cached.length)return cached;
    const result=await installShips();if(!result?.success)throw Error(result?.error??"Ship download failed.");
    const urls=await listShips("@downloaded");if(!urls.length)throw Error("No readable ship models in the installed pack.");return urls;
  })().finally(()=>{pendingPack=undefined;});
  return pendingPack;
}
export function useShips(enabled=true) {
  const folder=useShipFolder();
  const [attempt,setAttempt]=useState(0);
  const [pack,setPack]=useState<{folder:string;urls:string[];status:"ready"|"loading"|"error";error?:string}>();
  useEffect(()=>{const refresh=()=>setAttempt(n=>n+1);window.addEventListener('dht-feisar-ships',refresh);return()=>window.removeEventListener('dht-feisar-ships',refresh);},[]);
  useEffect(()=>{
    if(!enabled||!folder)return;
    let live=true;setPack({folder,urls:NO_MODELS,status:"loading"});
    void (folder==="@downloaded"?installedShips():listShips(folder)).then(urls=>{
      if(live)setPack({folder,urls,status:urls.length?"ready":"error"});
    }).catch(error=>{if(live)setPack({folder,urls:NO_MODELS,status:"error",error:String(error)});});
    return()=>{live=false;};
  },[folder,enabled,attempt]);
  return {urls:enabled&&pack?.folder===folder?pack.urls:NO_MODELS,status:!enabled||!folder?"off":pack?.folder===folder?pack.status:"loading",error:pack?.error,retry:()=>setAttempt(n=>n+1)};
}

export async function downloadShipPack() {
  if (downloading) return;
  downloading = true;
  try {
    toaster.toast({title:"Downloading Feisar ship models", body:"GitFlic · 13 MB download, 27 MB installed"});
    const urls = await installedShips();
    updateSettings({shipFolder:"@downloaded",flyby:true});
    window.dispatchEvent(new Event('dht-feisar-ships'));
    toaster.toast({title:"Feisar ship pack enabled", body:`${urls.length} models available for fly-bys.`});
  } catch (error) {
    toaster.toast({title:"Could not install the ship pack", body:String(error)});
  } finally {
    downloading = false;
  }
}

export async function selectShipFolder() {
  try {
    const picked = await openFilePicker(1, "/home/deck/Downloads", true, true);
    if (!picked?.realpath) return;
    const models = await listShips(picked.realpath);
    if (!models.length) {
      toaster.toast({title:"No ship models found", body:"Choose the converted pack folder or its ships subfolder. Feisar Home reads self-contained GLB files."});
      return;
    }
    updateSettings({shipFolder:picked.realpath});
    toaster.toast({title:"Feisar ship pack enabled", body:`${models.length} models available for fly-bys.`});
  } catch (error) {
    toaster.toast({title:"Could not open the ship pack", body:String(error)});
  }
}
