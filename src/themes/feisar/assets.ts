import {callable, openFilePicker, toaster} from "@decky/api";
import {useEffect, useState} from "react";
import {updateSettings, useShipFolder} from "./settings";

const listShips = callable<[folder: string], string[]>("feisar_ship_models");
const installShips = callable<[], {success: boolean; count?: number; error?: string}>("feisar_install_ships");
const NO_MODELS: string[] = [];
let downloading = false;

export function useShips() {
  const folder = useShipFolder();
  const [pack, setPack] = useState<{folder: string; urls: string[]}>();
  useEffect(() => {
    if (!folder) return;
    let live = true;
    void listShips(folder).then(urls => { if (live) setPack({folder, urls}); }).catch(() => {});
    return () => { live = false; };
  }, [folder]);
  return folder && pack?.folder === folder ? pack.urls : NO_MODELS;
}

export async function downloadShipPack() {
  if (downloading) return;
  downloading = true;
  try {
    toaster.toast({title:"Downloading Feisar ship models", body:"GitFlic · approximately 27 MB"});
    const result = await installShips();
    if (!result?.success) throw Error(result?.error ?? "Ship download failed.");
    updateSettings({shipFolder:"@downloaded",flyby:true});
    toaster.toast({title:"Feisar ship pack enabled", body:`${result.count} models available for fly-bys.`});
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
