// Collect active rendering samples in batches. WiiFlow intentionally sleeps
// between animations, so gaps across idle periods are not dropped frames.
export function frameTiming(hub, context) {
  let timer=0, previousFrame=null, previousMoving=false;
  let frameTimes=[], drawTimes=[], renderTimes=[], syncTimes=[];
  const enabled=()=>hub.state?.capabilities?.frameTiming===1;
  const round=value=>Math.round(value*10)/10;
  function stats(samples) {
    if(!samples.length)return {count:0,avg:0,p95:0,max:0};
    const sorted=[...samples].sort((a,b)=>a-b);
    return {
      count:samples.length,
      avg:round(samples.reduce((sum,value)=>sum+value,0)/samples.length),
      p95:round(sorted[Math.ceil(sorted.length*.95)-1]),
      max:round(sorted.at(-1)),
    };
  }
  function flush() {
    clearTimeout(timer);timer=0;
    if(enabled()&&(drawTimes.length||syncTimes.length)){
      hub.send({type:'wiiflowFrameTiming',data:{
        ...context(),
        frameMs:stats(frameTimes),
        drawCpuMs:stats(drawTimes),
        renderSubmitMs:stats(renderTimes),
        syncCpuMs:stats(syncTimes),
        over25ms:frameTimes.filter(ms=>ms>25).length,
        over50ms:frameTimes.filter(ms=>ms>50).length,
      }});
    }
    frameTimes=[];drawTimes=[];renderTimes=[];syncTimes=[];
  }
  function pause() {
    previousFrame=null;previousMoving=false;
  }
  return {
    frame(now,moving,drawMs,renderMs){
      if(!enabled()){pause();return;}
      if(previousMoving&&previousFrame!==null)frameTimes.push(Math.max(0,now-previousFrame));
      previousFrame=now;previousMoving=moving;
      drawTimes.push(drawMs);renderTimes.push(renderMs);
      if(!timer)timer=setTimeout(flush,5000);
    },
    sync(ms){
      if(!enabled())return;
      syncTimes.push(ms);
      if(!timer)timer=setTimeout(flush,5000);
    },
    pause,
    dispose(){pause();flush();},
  };
}
