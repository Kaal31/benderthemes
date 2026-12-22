import {callable} from '@decky/api';
import {useSyncExternalStore} from 'react';

export type AvatarRendererMode = 'auto' | 'legacy';
type Status = {mode?:string;ready?:boolean;canInstall?:boolean;installing?:boolean;completed?:number;total?:number;error?:string};
const installCall=callable<[],Status>('x360_engine_install');
let library:Status|undefined;
let snapshot=0;
let poll:ReturnType<typeof setTimeout>|undefined;
// A dashboard may unmount its avatar while the user browses other tabs.
// Keep progress in the shared settings store until the download finishes.
function scheduleProgress(){
  if(poll||!library?.installing||!listeners.size)return;
  poll=setTimeout(async()=>{
    poll=undefined;
    try{await refreshAvatarRendererMode();}catch{/* Retry a transient Decky disconnect. */}
    scheduleProgress();
  },2000);
}
export const avatarLibraryStatus=()=>library;
export function publishAvatarLibrary(status:Status){
  if(!status||typeof status.ready!=='boolean')return;
  const {ready,canInstall,installing,completed,total,error}=status;
  const next={ready,canInstall,installing,completed,total,error};
  if(library&&Object.entries(next).every(([key,value])=>library?.[key as keyof Status]===value))return;
  library=next;
  if(!installing){clearTimeout(poll);poll=undefined;}
  scheduleProgress();
  notify();
}
function notify(){
  snapshot++;
  listeners.forEach(listener=>listener());
}
export async function installAvatarLibrary(){
  const status=await statusCall();
  publishAvatarLibrary(status);
  if(!status.ready&&!status.installing&&status.canInstall===false)throw Error('Allow 7 GiB of free space for the avatar library.');
  if(status.mode==='legacy')await setAvatarRendererMode('auto');
  if(status.ready||status.installing)return status;
  const result=await installCall();
  publishAvatarLibrary(result);
  if(result.error)throw Error(result.error);
  return result;
}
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
  notify();
}
function subscribe(listener:()=>void){
  listeners.add(listener);
  scheduleProgress();
  return ()=>{
    listeners.delete(listener);
    if(!listeners.size){clearTimeout(poll);poll=undefined;}
  };
}
export const avatarRendererMode=()=>mode;
export function useAvatarRendererMode(){
  useSyncExternalStore(subscribe,()=>snapshot);
  return mode;
}

export async function refreshAvatarRendererMode(){
  if(pending)return;
  if(reading)return reading;
  const request=revision;
  reading=statusCall().then(result=>{
    if(request!==revision||!result)return;
    publishAvatarLibrary(result);
    if(result.mode)publish(result);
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
