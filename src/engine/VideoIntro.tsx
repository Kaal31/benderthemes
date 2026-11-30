// The "bootVideo" slot: a theme's intro video, played once when the themed home
// first opens (and again when the theme changes). Any button skips it.
import { useEffect, useRef, useState } from "react";
import { pushModalInput } from "../input";
import {IntroVideoPlayer} from './IntroVideoPlayer';

const played = new Set<string>();
const replayListeners=new Set<(url:string)=>void>();
export const replayIntroVideo=(url:string)=>replayListeners.forEach(listener=>listener(url));

export function VideoIntro({ url, identity='' }: { url: string | null | undefined; identity?:string }) {
  const [show, setShow] = useState<string | null>(null);
  useEffect(()=>{replayListeners.add(setShow);return()=>{replayListeners.delete(setShow);};},[]);
  useEffect(() => {
    const key=JSON.stringify([identity,url]);
    setShow(null);
    if (url && !played.has(key)) {
      played.add(key);
      setShow(url);
    }
  }, [url,identity]);
  if (!show) return null;
  return <Player key={JSON.stringify([identity,show])} url={show} onDone={() => setShow(null)} />;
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
    <div
      onClick={finish}
      style={{ position: "absolute", inset: 0, zIndex: 200, background: "#000", opacity: leaving ? 0 : 1, transition: "opacity .5s" }}
    >
      <IntroVideoPlayer url={url} onDone={finish} onFailure={finish}/>
    </div>
  );
}
