import {useSettings} from './settings';
export const CONSOLE_ARTWORK_SETS = new Set(['ps2-stock-menu','x360-cover-frame','x360-convection-font','x360-blades-original','x360-kinect-dash','x360-metro-dash','x360-nxe-dash','xbox-original','xmb-ps3','xmb-ps3-native','xmb-psp-native','wiiu-native-ui','vita-ui']);
// Image sets shipped with the plugin (defaults/assets/<set>): the RetroArch
// monochrome XMB icons, and in personal test builds extra sets such as the
// Xbox 360 dashboard icons. Themes fall back to their own drawn icons when a
// set or an image is missing.
import { callable } from "@decky/api";
import { useEffect, useState } from "react";
import { onResourcesChanged, useResourceRevision } from "./marketplaceState";

type AssetSet = Record<string, string>; // name → data URL
const backendAssets = callable<[name: string], AssetSet>("get_assets");
const cache = new Map<string, AssetSet>();
const pending = new Map<string, Promise<AssetSet>>();
onResourcesChanged(() => { cache.clear(); pending.clear(); });

export function loadAssets(name: string): Promise<AssetSet> {
  const hit = cache.get(name);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(name);
  if (!p) {
    p = backendAssets(name)
      .then((r) => r ?? {})
      .catch(() => ({}))
      .then((r) => {
        // The local media server can still be starting. Do not pin an empty
        // intro response for the rest of the session.
        if((name!=="console-intros" && name!=="vita-ui")||Object.keys(r).length)cache.set(name, r);
        pending.delete(name);
        return r;
      });
    pending.set(name, p);
  }
  return p;
}

export function useAssets(name: string): AssetSet {
  const enabled=useSettings().originalConsoleArtwork!==false||!CONSOLE_ARTWORK_SETS.has(name);
  const [set, setSet] = useState<AssetSet>(() => cache.get(name) ?? {});
  const rev = useResourceRevision(); // files added or removed on the Deck (an imported avatar, a new pack)
  useEffect(() => {
    let alive = true;
    if(!enabled){setSet({});return()=>{alive=false;};}
    loadAssets(name).then((r) => alive && setSet(r));
    return () => {
      alive = false;
    };
  }, [name, rev, enabled]);
  return enabled?set:{};
}
