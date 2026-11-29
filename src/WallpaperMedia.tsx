import { CSSProperties, useEffect, useRef, useState } from "react";
import { backgroundMediaKind, BackgroundMediaKind } from "./backgroundMedia";

/** Decorative video stays muted and pauses off-screen; GIFs remain animated images. */
export function BackgroundMedia({src,poster,paused=false,className,style,onError,onReady,mediaKind,playbackAnchor,...attributes}:{"data-dht-from-skin"?:string;src:string;poster?:string;mediaKind?:BackgroundMediaKind;paused?:boolean;playbackAnchor?:Element|null;className?:string;style?:CSSProperties;onError?:()=>void;onReady?:(element:HTMLVideoElement|HTMLImageElement)=>void}) {
  const video=useRef<HTMLVideoElement>(null);
  const [loadedSource,setLoadedSource]=useState("");
  const kind=mediaKind??backgroundMediaKind(src);
  useEffect(()=>{
    const el=video.current;
    if(!el||kind!=="video")return;
    const doc=el.ownerDocument,view=doc.defaultView;
    let visible=true;
    const sync=()=>{
      // The theme's Video background option controls playback independently of UI motion.
      if(paused||doc.hidden||!visible)el.pause();
      else {el.muted=true;el.play().catch(()=>{});}
    };
    const observer=new (view?.IntersectionObserver??IntersectionObserver)(entries=>{visible=entries[0]?.isIntersecting??false;sync();});
    observer.observe(el);doc.addEventListener("visibilitychange",sync);el.addEventListener("loadeddata",sync);el.addEventListener("canplay",sync);sync();
    return()=>{observer.disconnect();doc.removeEventListener("visibilitychange",sync);el.removeEventListener("loadeddata",sync);el.removeEventListener("canplay",sync);el.pause();};
  },[kind,src,paused,playbackAnchor]);
  const surface:CSSProperties={position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",pointerEvents:"none",...style};
  if(kind!=="video")return <img {...attributes} crossOrigin={onReady?"anonymous":undefined} src={src} className={className} alt="" aria-hidden draggable={false} style={surface} onLoad={e=>onReady?.(e.currentTarget)} onError={onError}/>;
  return <><video {...attributes} crossOrigin={onReady?"anonymous":undefined} autoPlay={!paused} ref={video} src={src} poster={poster} className={className} muted loop playsInline preload="auto" aria-hidden style={surface} onLoadedData={e=>{setLoadedSource(src);onReady?.(e.currentTarget);}} onError={onError}/>{poster&&loadedSource!==src&&<img src={poster} alt="" aria-hidden style={surface}/>}</>;
}

export function WallpaperVideo({src,style}:{src:string|null|undefined;style?:CSSProperties}){return src&&backgroundMediaKind(src)==="video"?<BackgroundMedia src={src} style={style}/>:null;}
