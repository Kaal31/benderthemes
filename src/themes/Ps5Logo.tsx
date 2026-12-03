import {useState} from 'react';

// Remember the working fallback without retaining decoded images. Steam/browser
// caching owns the image bytes; changed artwork URLs naturally get a new key.
const successful=new Map<string,string>();
const LIMIT=128;
export function Ps5Logo({srcs,onAllFailed}:{srcs:string[];onAllFailed:()=>void}){
 const key=JSON.stringify(srcs);
 const [candidates]=useState(()=>{
  const cached=successful.get(key);
  return cached?[cached,...srcs.filter(src=>src!==cached)]:[...srcs];
 });
 const [index,setIndex]=useState(0);
 return <img src={candidates[index]} className="dht-ps5-game-logo" alt=""
  style={{width:'100%',height:'100%',objectFit:'contain',objectPosition:'left bottom',filter:'drop-shadow(0 4px 14px rgba(0,0,0,0.7))'}}
  onLoad={()=>{
   successful.delete(key);successful.set(key,candidates[index]);
   if(successful.size>LIMIT)successful.delete(successful.keys().next().value!);
  }}
  onError={()=>{
   if(successful.get(key)===candidates[index])successful.delete(key);
   if(index+1<candidates.length)setIndex(index+1);else onAllFailed();
  }}/>;
}
