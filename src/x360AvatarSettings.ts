import {callable} from '@decky/api';
import {useSyncExternalStore} from 'react';

export type AvatarRendererMode = 'auto' | 'legacy';
type Status = {mode?:string;ready?:boolean};
const statusCall=callable<[],Status>('x360_engine_status');
const setModeCall=callable<[AvatarRendererMode],Status>('x360_engine_set_mode');

let mode:AvatarRendererMode|undefined;
let pending=false,revision=0;
let reading:Promise<void>|undefined;
const listeners=new Set<()=>void>();
function publish(status:Status){
  const next=status.mode==='legacy'?'legacy':'auto';
  if(mode===next)return;
  mode=next;
  listeners.forEach(listener=>listener());
}
function subscribe(listener:()=>void){
  listeners.add(listener);
  return ()=>{listeners.delete(listener);};
}
export const avatarRendererMode=()=>mode;
export const useAvatarRendererMode=()=>useSyncExternalStore(subscribe,avatarRendererMode);

export async function refreshAvatarRendererMode(){
  if(pending)return;
  if(reading)return reading;
  const request=revision;
  reading=statusCall().then(result=>{
    if(result?.mode&&request===revision)publish(result);
  }).finally(()=>{reading=undefined;});
  return reading;
}

export async function setAvatarRendererMode(next:AvatarRendererMode){
  if(pending)return;
  pending=true;
  revision++;
  try{
    const result=await setModeCall(next);
    if(result?.mode!==next)throw Error('Avatar renderer preference was not saved');
    publish(result);
    return result;
  }finally{pending=false;}
}
