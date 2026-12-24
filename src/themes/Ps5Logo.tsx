import {useState} from 'react';

// Keep URL choices separately from the small decoded-image working set below.
// Changed artwork URLs naturally get a new key.
const successful=new Map<string,string>();
const LIMIT=128;
// Warm only the nearby tiles, retaining a small decoded-image working set.
// Remembering a URL alone cannot prevent a partially decoded PNG painting.
const warm=new Map<string,Promise<HTMLImageElement|undefined>>();
export function preloadPs5Logo(srcs:string[]){
 const key=JSON.stringify(srcs),existing=warm.get(key);
 if(existing){warm.delete(key);warm.set(key,existing);return existing;}
 const cached=successful.get(key),candidates=cached?[cached,...srcs.filter(src=>src!==cached)]:srcs;
 const job=(async()=>{
  for(const src of candidates){
   const image=new Image();image.decoding='async';
   const loaded=new Promise<boolean>(resolve=>{image.onload=()=>resolve(true);image.onerror=()=>resolve(false);});
   image.src=src;
   if(!await loaded)continue;
   try{await image.decode();}catch{continue;}
   successful.delete(key);successful.set(key,src);
   if(successful.size>LIMIT)successful.delete(successful.keys().next().value!);
   // Keep the decoded resource reachable until this working-set entry expires.
   return image;
  }
  return undefined;
 })();
 warm.set(key,job);if(warm.size>8)warm.delete(warm.keys().next().value!);
 return job;
}
export function Ps5Logo({srcs,onAllFailed}:{srcs:string[];onAllFailed:()=>void}){
 const key=JSON.stringify(srcs);
 const [candidates]=useState(()=>{
  const cached=successful.get(key);
  return cached?[cached,...srcs.filter(src=>src!==cached)]:[...srcs];
 });
 const [index,setIndex]=useState(0);
 const [ready,setReady]=useState<string>();
 const src=candidates[index];
 const failed=()=>{
  setReady(undefined);warm.delete(key);
  if(successful.get(key)===src)successful.delete(key);
  if(index+1<candidates.length)setIndex(index+1);else onAllFailed();
 };
 return <img src={candidates[index]} className="dht-ps5-game-logo" alt=""
  style={{visibility:ready===src?'visible':'hidden',width:'100%',height:'100%',objectFit:'contain',objectPosition:'left bottom',filter:'drop-shadow(0 4px 14px rgba(0,0,0,0.7))'}}
  onLoad={async event=>{
   const image=event.currentTarget,url=image.currentSrc||image.src;
   try{await image.decode();}catch{if(image.isConnected&&(image.currentSrc||image.src)===url)failed();return;}
   if(!image.isConnected||(image.currentSrc||image.src)!==url||!image.naturalWidth)return;
   setReady(src);
   successful.delete(key);successful.set(key,src);
   if(successful.size>LIMIT)successful.delete(successful.keys().next().value!);
  }}
  onError={failed}/>;
}
