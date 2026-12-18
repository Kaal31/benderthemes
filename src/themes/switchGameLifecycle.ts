import {useLayoutEffect,useRef,useState} from 'react';
import type {Game} from '../library';
import type {SwitchAnimation} from '../switchThemes';
/** Retain removed records only for the imported Delete transition. */
export function useSwitchGameLifecycle(source:Game[],enabled:boolean,animations:SwitchAnimation[]){
 const previous=useRef(source),latest=useRef(source);latest.current=source;
 const [pending,setPending]=useState<{added:Set<number>;removed:{game:Game;index:number}[]}>({added:new Set(),removed:[]});
 const signature=source.map(g=>g.appid).join(',');
 const addDuration=Math.max(0,...animations.filter(a=>a.event==='add').map(a=>a.frames*1000/60)),deleteDuration=Math.max(0,...animations.filter(a=>a.event==='delete').map(a=>a.frames*1000/60));
 useLayoutEffect(()=>{
  const old=previous.current;previous.current=latest.current;
  if(!enabled){setPending(p=>p.added.size||p.removed.length?{added:new Set(),removed:[]}:p);return;}
  const incoming=new Set(latest.current.map(g=>g.appid)),prior=new Set(old.map(g=>g.appid));
  const added=new Set(latest.current.filter(g=>!prior.has(g.appid)).map(g=>g.appid));
  const removed=old.flatMap((game,index)=>incoming.has(game.appid)?[]:[{game,index}]);
  if(!added.size&&!removed.length){setPending(p=>p.added.size||p.removed.length?{added:new Set(),removed:[]}:p);return;}
  setPending({added,removed:deleteDuration?removed:[]});
  const timer=setTimeout(()=>setPending({added:new Set(),removed:[]}),Math.max(addDuration,deleteDuration));
  return()=>clearTimeout(timer);
 },[signature,enabled,addDuration,deleteDuration]);
 const games=[...source];
 for(const {game,index} of pending.removed)if(!games.some(g=>g.appid===game.appid))games.splice(Math.min(index,games.length),0,game);
 return {games,added:pending.added,removed:new Set(pending.removed.map(r=>r.game.appid))};
}
