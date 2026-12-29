// The "bootVideo" slot: a theme's intro video, played once when the themed home
// first opens (and again when the theme changes). Any button skips it.
import { useEffect, useRef, useState } from "react";
import { pushModalInput } from "../input";
import {IntroVideoPlayer} from './IntroVideoPlayer';

const played = new Set<string>();
const replayListeners=new Set<(url:string)=>void>();
export const replayIntroVideo=(url:string)=>replayListeners.forEach(listener=>listener(url));

export function VideoIntro({ url, identity='' }: { url: string | null | undefined; identity?:string }) {
  const [show, setShow] = useState<{url:string;identity:string} | null>(null);
  const previousIdentity=useRef(identity);
  useEffect(()=>{const replay=(value:string)=>setShow({url:value,identity});replayListeners.add(replay);return()=>{replayListeners.delete(replay);};},[identity]);
  useEffect(() => {
    const key=JSON.stringify([identity,url]);
    if(previousIdentity.current!==identity){for(const old of played)if(JSON.parse(old)[0]===identity)played.delete(old);previousIdentity.current=identity;}
    setShow(null);
    if (url && !played.has(key)) {
      played.add(key);
      setShow({url,identity});
    }
  }, [url,identity]);
  if (!show||show.identity!==identity) return null;
  return <Player key={JSON.stringify([identity,show.url])} url={show.url} onDone={() => setShow(null)} />;
}

function Player({ url, onDone }: { url: string; onDone: () => void }) {
  const done=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const [leaving, setLeaving] = useState(false);
  const finish = () => {
    if (done.current) return;
    done.current=true;
    setLeaving(true);
    timer.current=setTimeout(onDone, 500);
  };
  useEffect(() => pushModalInput(() => (finish(), true)), [leaving]);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  return (
    <div data-video-intro=""
      onClick={finish}
      style={{ position: "absolute", inset: 0, zIndex: 200, background: "#000", opacity: leaving ? 0 : 1, transition: "opacity .5s" }}
    >
      <IntroVideoPlayer url={url} onDone={finish} onFailure={finish}/>
    </div>
  );
}
