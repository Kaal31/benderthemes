import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadWallpaper } from "./steam";
import { BackgroundMedia } from "./WallpaperMedia";
import { useResourceRevision } from "./marketplaceState";

const HERO_SELECTOR = 'img[src*="library_hero"],img[src*="_hero."],img[src*="/hero."]';
const HERO_ATTRIBUTE = "data-dht-steam-wall-hero";
const BACKGROUND_CONTAINER = '[class*="gamepadhomerecentgames_RecentGamesBackgroundContainer_"]';
const BACKGROUND_LAYER = '[class*="gamepadhomerecentgames_RecentGamesBackground_"]';
const CONTAINER_ATTRIBUTE = "data-dht-steam-wall-background";
const STYLE = `
[${HERO_ATTRIBUTE}]{visibility:hidden!important}
[${CONTAINER_ATTRIBUTE}]{background:none!important}
`;

function placeLayer(layer: HTMLDivElement, rect: DOMRect, view: Window) {
  // The route's containing block can be scaled independently of the Steam window.
  const offsetParent = layer.offsetParent as HTMLElement | null;
  const body = layer.ownerDocument.body;
  const parent = offsetParent === body && view.getComputedStyle(body).position === "static" ? null : offsetParent;
  const box = parent?.getBoundingClientRect();
  const scaleX = (box && parent?.offsetWidth ? box.width / parent.offsetWidth : 1) || 1;
  const scaleY = (box && parent?.offsetHeight ? box.height / parent.offsetHeight : 1) || 1;
  const left = box ? (rect.left - box.left) / scaleX - parent!.clientLeft + parent!.scrollLeft : rect.left + view.scrollX;
  const top = box ? (rect.top - box.top) / scaleY - parent!.clientTop + parent!.scrollTop : rect.top + view.scrollY;
  layer.style.left = `${left}px`;
  layer.style.top = `${top}px`;
  layer.style.width = `${rect.width / scaleX}px`;
  layer.style.height = `${rect.height / scaleY}px`;
}

/** This mounts only alongside the original Steam Home route. */
export function SteamHomeWallpaper({file}: {file: string}) {
  const marker = useRef<HTMLSpanElement>(null);
  const [wallpaper, setWallpaper] = useState<{file:string; src:string} | null>(null);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const [ready, setReady] = useState<HTMLVideoElement | HTMLImageElement | null>(null);
  const revision = useResourceRevision();
  const src = wallpaper?.file === file ? wallpaper.src : "";

  useEffect(() => {
    let active = true;
    void loadWallpaper(file).then(url => {
      if (active) setWallpaper(url ? {file, src:url} : null);
    }).catch(() => { if (active) setWallpaper(null); });
    return () => { active = false; };
  }, [file, revision]);

  useLayoutEffect(() => {
    const scope = marker.current?.parentElement;
    if (!scope) return;
    const node = scope.ownerDocument.createElement("div");
    node.dataset.dhtSteamWallpaperLayer = "";
    node.style.cssText = "position:absolute;overflow:hidden;pointer-events:none;visibility:hidden";
    node.setAttribute("aria-hidden", "true");
    // Keep the player outside Steam's rotating hero containers for its entire lifetime.
    scope.prepend(node);
    setLayer(node);
    return () => node.remove();
  }, []);

  useLayoutEffect(() => {
    const scope = marker.current?.parentElement;
    const view = scope?.ownerDocument.defaultView;
    if (!scope || !view || !layer || !src) return;
    const mediaReady = !!ready && layer.contains(ready);
    let masked = new Set<Element>();
    let containers = new Set<Element>();
    // Steam animates the selected game's hero and uses a different sized
    // placeholder for shortcuts. Only the viewport defines the wallpaper crop.
    const position = () => placeLayer(layer, new DOMRect(0, 0, view.innerWidth, view.innerHeight), view);
    const scan = () => {
      const candidates = new Set<Element>();
      for (const img of scope.querySelectorAll(`${HERO_SELECTOR},${BACKGROUND_LAYER}`)) {
        if (layer.contains(img) || img.closest("[data-dht-root]")) continue;
        const rect = img.getBoundingClientRect();
        if (rect.width < view.innerWidth * .55 || rect.height < view.innerHeight * .44 ||
            rect.right <= 0 || rect.bottom <= 0 || rect.left >= view.innerWidth || rect.top >= view.innerHeight) continue;
        candidates.add(img);
      }
      const backgroundContainers = new Set(scope.querySelectorAll(BACKGROUND_CONTAINER));
      if (!mediaReady) return;
      layer.style.visibility = "visible";
      for (const node of containers) if (!backgroundContainers.has(node)) node.removeAttribute(CONTAINER_ATTRIBUTE);
      for (const node of backgroundContainers) if (!containers.has(node)) node.setAttribute(CONTAINER_ATTRIBUTE, "");
      containers = backgroundContainers;
      for (const img of masked) if (!candidates.has(img)) img.removeAttribute(HERO_ATTRIBUTE);
      for (const img of candidates) if (!masked.has(img)) img.setAttribute(HERO_ATTRIBUTE, "");
      masked = candidates;
    };
    const refresh = () => { position(); scan(); };
    const resize = new ResizeObserver(refresh);
    const observer = new MutationObserver(mutations => {
      if (mutations.some(({target}) => !layer.contains(target))) scan();
    });
    observer.observe(scope, {subtree:true, childList:true, attributes:true, attributeFilter:["src","srcset","class","style"]});
    position();
    resize.observe(scope);
    view.addEventListener("resize", refresh);
    view.addEventListener("scroll", refresh, true);
    scope.addEventListener("load", scan, true);
    scope.addEventListener("transitionend", scan);
    scan();
    return () => {
      observer.disconnect();
      resize.disconnect();
      view.removeEventListener("resize", refresh);
      view.removeEventListener("scroll", refresh, true);
      scope.removeEventListener("load", scan, true);
      scope.removeEventListener("transitionend", scan);
      for (const img of masked) img.removeAttribute(HERO_ATTRIBUTE);
      for (const node of containers) node.removeAttribute(CONTAINER_ATTRIBUTE);
      layer.style.visibility = "hidden";
    };
  }, [layer, src, ready]);

  return <>
    <span ref={marker} hidden aria-hidden="true" />
    {layer && src && createPortal(<>
      <style>{STYLE}</style>
      <BackgroundMedia key={src} src={src} className="dht-steam-home-wallpaper"
        onReady={setReady} onError={() => setReady(null)} />
    </>, layer)}
  </>;
}
