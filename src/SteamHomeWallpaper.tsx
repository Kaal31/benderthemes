import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadWallpaper } from "./steam";
import { BackgroundMedia } from "./WallpaperMedia";
import { useResourceRevision } from "./marketplaceState";

const HERO_SELECTOR = 'img[src*="library_hero"],img[src*="_hero."],img[src*="/hero."]';
const STYLE = `
[data-dht-steam-wall-host][data-dht-steam-wall-relative]{position:relative}
[data-dht-steam-wall-hero]{visibility:hidden!important}
`;

/** This mounts only alongside the original Steam Home route. */
export function SteamHomeWallpaper({file}: {file: string}) {
  const marker = useRef<HTMLSpanElement>(null);
  const [wallpaper, setWallpaper] = useState<{file:string; src:string} | null>(null);
  const [hero, setHero] = useState<HTMLImageElement | null>(null);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const [ready, setReady] = useState("");
  const playback = useRef({src:"", time:0});
  const revision = useResourceRevision();
  const src = wallpaper?.file === file ? wallpaper.src : "";

  // Reconnecting a video can reset CEF's decoder even when React retains its
  // DOM node. Keep a checkpoint for the same wallpaper across Steam hero swaps.
  const restorePlayback = (video: HTMLVideoElement) => {
    const saved = playback.current;
    if (saved.src === src && saved.time > .25 && video.currentTime < .1 &&
        video.readyState >= 1 && saved.time < video.duration) {
      video.currentTime = saved.time;
    }
  };

  useEffect(() => {
    let active = true;
    void loadWallpaper(file).then(url => {
      if (active) setWallpaper(url ? {file, src:url} : null);
    }).catch(() => { if (active) setWallpaper(null); });
    return () => { active = false; };
  }, [file, revision]);

  useEffect(() => {
    const scope = marker.current?.parentElement;
    const view = scope?.ownerDocument.defaultView;
    if (!scope || !view || !src) return;
    let frame = 0;
    const scan = () => {
      frame = 0;
      const minWidth = view.innerWidth * .55, minHeight = view.innerHeight * .44;
      const candidates = Array.from(scope.querySelectorAll<HTMLImageElement>(HERO_SELECTOR))
        .filter(img => {
          if (!img.parentElement || img.closest('[data-dht-root]')) return false;
          const rect = img.getBoundingClientRect();
          const style = view.getComputedStyle(img);
          return rect.width >= minWidth && rect.height >= minHeight &&
            rect.right > 0 && rect.bottom > 0 && rect.left < view.innerWidth &&
            rect.top < view.innerHeight && Number(style.opacity) > .25 &&
            (style.visibility === "visible" || img.hasAttribute("data-dht-steam-wall-hero"));
        });
      setHero(current => current && candidates.includes(current) ? current : candidates[0] ?? null);
    };
    const schedule = () => { if (!frame) frame = view.requestAnimationFrame(scan); };
    const observer = new MutationObserver(schedule);
    observer.observe(scope, {subtree:true, childList:true, attributes:true, attributeFilter:["src","srcset","class","style"]});
    view.addEventListener("resize", schedule);
    scope.addEventListener("load", schedule, true);
    scope.addEventListener("transitionend", schedule);
    schedule();
    return () => {
      observer.disconnect();
      view.removeEventListener("resize", schedule);
      scope.removeEventListener("load", schedule, true);
      scope.removeEventListener("transitionend", schedule);
      if (frame) view.cancelAnimationFrame(frame);
    };
  }, [src]);

  useEffect(() => {
    const doc = marker.current?.ownerDocument;
    if (!doc) return;
    const node = doc.createElement("div");
    node.dataset.dhtSteamWallpaperLayer = "";
    node.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;visibility:hidden";
    node.setAttribute("aria-hidden", "true");
    setLayer(node);
    return () => node.remove();
  }, []);

  const host = hero?.parentElement;
  useLayoutEffect(() => {
    if (!host || !hero || !src || !layer) return;
    const view = host.ownerDocument.defaultView;
    layer.style.zIndex = view?.getComputedStyle(hero).zIndex ?? "auto";
    host.setAttribute("data-dht-steam-wall-host", "");
    if (view?.getComputedStyle(host).position === "static") {
      host.setAttribute("data-dht-steam-wall-relative", "");
    }
    if (layer.parentElement !== host) host.insertBefore(layer, hero);
    return () => {
      host.removeAttribute("data-dht-steam-wall-host");
      host.removeAttribute("data-dht-steam-wall-relative");
    };
  }, [host, hero, src, layer]);

  useLayoutEffect(() => {
    if (!host || !src) layer?.remove();
  }, [host, src, layer]);

  useEffect(() => {
    const video = layer?.querySelector("video");
    if (!video || !src) return;
    if (playback.current.src !== src) playback.current = {src, time:0};
    const save = () => {
      // A zero produced by a decoder reset must not overwrite the checkpoint
      // before the new metadata arrives. Normal loop playback still advances it.
      if (!video.isConnected || video.readyState < 2 || video.seeking) return;
      if (video.currentTime >= .1) playback.current.time = video.currentTime;
    };
    const restore = () => restorePlayback(video);
    video.addEventListener("timeupdate", save);
    video.addEventListener("loadedmetadata", restore);
    restore();
    return () => {
      video.removeEventListener("timeupdate", save);
      video.removeEventListener("loadedmetadata", restore);
    };
  }, [layer, src, host]);

  useLayoutEffect(() => {
    if (!hero || !layer) return;
    const visible = !!src && ready === src;
    layer.style.visibility = visible ? "visible" : "hidden";
    if (visible) hero.setAttribute("data-dht-steam-wall-hero", "");
    return () => {
      hero.removeAttribute("data-dht-steam-wall-hero");
    };
  }, [hero, layer, src, ready]);

  return <>
    <span ref={marker} hidden aria-hidden="true" />
    {layer && src && createPortal(<>
      <style>{STYLE}</style>
      <BackgroundMedia key={src} src={src} className="dht-steam-home-wallpaper"
        paused={!host} playbackAnchor={hero}
        onReady={() => setReady(src)} onError={() => setReady("")} />
    </>, layer)}
  </>;
}
