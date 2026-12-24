import {useEffect,useRef} from 'react';
import {getSettings} from '../settings';
import {logInfo} from '../diag';

/** One lifecycle for bundled clips, imported skins and user-assigned intro videos. */
export function IntroVideoPlayer({url,onDone,onFailure,onFirstFrame,label='intro'}:{url:string;onDone:()=>void;onFailure:()=>void;onFirstFrame?:()=>void;label?:string}){
 const ref=useRef<HTMLVideoElement>(null);
 const callbacks=useRef({onDone,onFailure,onFirstFrame});callbacks.current={onDone,onFailure,onFirstFrame};
 useEffect(()=>{
  const video=ref.current;if(!video)return;
  let live=true,ended=false,lastTime=0,lastProgress=Date.now(),started=false,retrying=false;
  const fail=(reason:string)=>{if(!live||ended)return;ended=true;logInfo(`Startup video (${label}): ${reason}`);callbacks.current.onFailure();};
  // Big Picture uses an optional catalog clip. Audio progress alone cannot
  // prove that the decoder has presented a picture.
  let waiting=!!callbacks.current.onFirstFrame;
  let frame:number|undefined,firstTimeout:ReturnType<typeof setTimeout>|undefined;
  const show=()=>{
   if(!live||ended||!waiting||!video.videoWidth)return;
   waiting=false;
   clearTimeout(firstTimeout);
   callbacks.current.onFirstFrame?.();
  };
  if(waiting){
   if(typeof video.requestVideoFrameCallback==='function')frame=video.requestVideoFrameCallback(show);
   else video.addEventListener('loadeddata',show);
   firstTimeout=setTimeout(()=>fail("no first video frame within 2s"),2000);
  }
  const done=()=>{if(!live||ended)return;if(waiting)return fail("clip ended without a picture");ended=true;callbacks.current.onDone();};
  const error=()=>fail(`media error ${video.error?.code??'unknown'}: ${video.error?.message??'could not decode video'}`);
  const play=()=>{
   if(!live||ended)return;
   void video.play().catch(e=>{
    if(!live||ended)return;
    if(e?.name==='NotAllowedError'&&!retrying){retrying=true;video.muted=true;play();}
    else fail(`play rejected: ${e?.name??String(e)}`);
   });
  };
  const progress=()=>{if(video.currentTime>lastTime+.01){lastTime=video.currentTime;lastProgress=Date.now();started=true;}};
  video.volume=Math.max(0,Math.min(1,getSettings().sfxVolume/100));
  video.addEventListener('ended',done);video.addEventListener('error',error);video.addEventListener('timeupdate',progress);
  const watchdog=setInterval(()=>{progress();if(Date.now()-lastProgress>(started?8000:12000))fail(started?'playback stalled':'no video frames received');},1000);
  const deadline=setTimeout(()=>{logInfo(`Startup video (${label}): reached the two-minute playback limit`);done();},120000);
  play();
  return()=>{live=false;
   clearTimeout(firstTimeout);
   if(frame!==undefined)video.cancelVideoFrameCallback(frame);
   video.removeEventListener('loadeddata',show);
   clearInterval(watchdog);clearTimeout(deadline);video.removeEventListener('ended',done);video.removeEventListener('error',error);video.removeEventListener('timeupdate',progress);video.pause();video.removeAttribute('src');video.load();};
 },[url,label]);
 return <video ref={ref} src={url} playsInline preload="auto" style={{width:'100%',height:'100%',objectFit:'contain',display:'block'}}/>;
}
