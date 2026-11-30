import {useEffect,useState} from 'react';
import {callable,openFilePicker,toaster} from '@decky/api';
import {ConfirmModal,showModal,TextField} from '@decky/ui';
import {getSettings,Settings,updateSettings} from './settings';
import {introSkinKey,selectedIntroFile} from './introIdentity';
import type {MenuItem} from './common';
import {logInfo} from './diag';
import {replayIntroVideo} from './engine/VideoIntro';

interface Intro {file:string;name:string;author?:string;source?:string}
const list=callable<[],Intro[]>('list_intro_videos');
const read=callable<[string],string>('read_intro_video');
const add=callable<[string],{ok:boolean;item?:Intro;error?:string}>('import_intro_video');
let entries:Intro[]=[];
let importing=false;
export async function refreshIntroVideos(){entries=await list()??[];}
function assign(key:string,file?:string){updateSettings(s=>{const values={...s.skinIntroVideos};if(file)values[key]=file;else delete values[key];return {skinIntroVideos:values};});}
async function importIntro(source:string,key:string){
 if(importing)return;
 importing=true;
 toaster.toast({title:'Startup video',body:'Importing intro video…'});
 try{const r=await add(source);if(!r.ok||!r.item)throw Error(r.error||'Intro import failed');await refreshIntroVideos();assign(key,r.item.file);toaster.toast({title:'Startup video',body:'Assigned to the selected skin. Other skins keep their own intros.'});}
 catch(e){toaster.toast({title:'Intro import failed',body:String(e instanceof Error?e.message:e)});}
 finally{importing=false;}
}
export function introVideoItems():MenuItem[]{
 const key=introSkinKey(getSettings());
 return [
  {label:'Theme / skin default',get checked(){return !getSettings().skinIntroVideos?.[key];},action:()=>assign(key)},
  {label:'Play assigned video',get disabled(){return !getSettings().skinIntroVideos?.[key];},action:()=>{const file=getSettings().skinIntroVideos?.[key];if(file)void read(file).then(replayIntroVideo).catch(e=>toaster.toast({title:'Intro playback failed',body:String(e)}));}},
  ...entries.map(item=>({label:item.name+(item.author?` · ${item.author}`:''),get checked(){return getSettings().skinIntroVideos?.[key]===item.file;},action:()=>assign(key,item.file)})),
  {label:'Import video from Downloads',action:()=>{void (async()=>{try{const file=await openFilePicker(0 as any,'/home/deck/Downloads',true,true,undefined,['webm','mp4','m4v']);if(file?.realpath)await importIntro(file.realpath,key);}catch(e){toaster.toast({title:'Intro import failed',body:String(e)});}})();}},
  {label:'Import from Steam Deck Repo',action:()=>{let value='';showModal(<ConfirmModal strTitle="Import startup video" strDescription="Paste a Steam Deck Repo post URL. This intro will be assigned only to the currently selected skin." strOKButtonText="Import" onOK={()=>{if(value.trim())void importIntro(value.trim(),key);}}><TextField label="Steam Deck Repo post URL" onChange={(e:any)=>{value=e?.target?.value??'';}}/></ConfirmModal>);}},
 ];
}

/** Undefined means loading; null means use the packaged/default intro. */
export function useImportedIntro(s:Settings):string|null|undefined{
 const file=selectedIntroFile(s),key=introSkinKey(s);
 const [result,setResult]=useState<{key:string;file?:string;url:string|null}>();
 useEffect(()=>{
  if(!file)return;
  let live=true;
  const timer=setTimeout(()=>{if(live){live=false;logInfo('Intro media lookup timed out');setResult({key,file,url:null});}},10000);
  read(file).then(url=>{if(live)setResult({key,file,url:url||null});}).catch(e=>{if(live){logInfo('Intro media lookup failed: '+String(e));setResult({key,file,url:null});}}).finally(()=>clearTimeout(timer));
  return()=>{live=false;clearTimeout(timer);};
 },[file,key]);
 return !file?null:result?.key===key&&result.file===file?result.url:undefined;
}
