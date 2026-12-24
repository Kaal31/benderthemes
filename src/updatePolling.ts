/** One lifecycle for update checks: retry failures, refresh after wake/reconnect,
 * and keep a single request in flight. Every registration is owned by the caller. */
export function watchUpdateChecks(check:(fresh:boolean)=>Promise<boolean>,{network=true,interval=30*60000}:{network?:boolean;interval?:number}={}){
 let stopped=false,running=false,timer:ReturnType<typeof setTimeout>|undefined,failures=0,lastAttempt=-Infinity,lastWake=-Infinity,healthy=false;
 const schedule=(delay:number)=>{clearTimeout(timer);if(!stopped)timer=setTimeout(()=>void run(true),delay);};
 const run=async(fresh:boolean)=>{
  if(stopped||running)return;
  clearTimeout(timer);
  if(network&&navigator.onLine===false){schedule(60000);return;}
  running=true;lastAttempt=Date.now();
  try{healthy=await check(fresh);}catch{healthy=false;}
  finally{running=false;if(!stopped){if(healthy){failures=0;schedule(interval);}else schedule([5000,15000,30000,60000][Math.min(failures++,3)]);}}
 };
 const wake=()=>{
  if(stopped||document.hidden||Date.now()-lastWake<5000||healthy&&Date.now()-lastAttempt<60000)return;
  lastWake=Date.now();void run(true);
 };
 const visible=()=>{if(!document.hidden)wake();};
 window.addEventListener('online',wake);window.addEventListener('focus',wake);window.addEventListener('pageshow',wake);document.addEventListener('visibilitychange',visible);
 let resume:{unregister?:()=>void}|undefined;
 try{resume=(window as any).SteamClient?.System?.RegisterForOnResumeFromSuspend?.(wake);}catch{/* Browser previews and older clients use visibility/focus. */}
 void run(false);
 return()=>{stopped=true;clearTimeout(timer);window.removeEventListener('online',wake);window.removeEventListener('focus',wake);window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',visible);try{resume?.unregister?.();}catch{}};
}
