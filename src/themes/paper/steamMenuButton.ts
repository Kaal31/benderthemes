import {Navigation,Router,replacePatch} from '@decky/ui';
import {useEffect,useRef} from 'react';
import {getSettings} from './settings';

type Store=Record<string,any>;
/** Intercept only the main menu. Quick Access and inactive/game routes stay native. */
export function bindPaperSteamMenu(store:Store,canHandle:()=>boolean,toggle:()=>void){
 const patches:{unpatch:()=>void}[]=[];
 const native=store.OpenMainMenu;
 let bypass=false;
 for(const method of ['OpenMainMenu','OpenSideMenu','ToggleSideMenu']){
  const original=store[method];if(typeof original!=='function')continue;
  patches.push(replacePatch(store,method,args=>{
   // An explicitly opened native menu keeps its own input until it closes.
   let nativeOpen=false;
   try{nativeOpen=Number(store.GetOpenSideMenu?.()??store.m_eOpenSideMenu)===1;}catch{/* Closing window. */}
   if(!bypass&&!nativeOpen&&(method==='OpenMainMenu'||args[0]===1)&&canHandle()){toggle();return;}
   return original.apply(store,args);
  }));
 }
 return {
  native(){bypass=true;try{if(typeof native==='function')native.call(store);else Navigation.OpenMainMenu();}finally{bypass=false;}},
  dispose(){patches.reverse().forEach(p=>p.unpatch());},
 };
}

export function usePaperSteamButton(toggle:()=>void,enabled:boolean){
 const latest=useRef({toggle,enabled});latest.current={toggle,enabled};
 const bridge=useRef<ReturnType<typeof bindPaperSteamMenu>|null>(null);
 useEffect(()=>{
  let current:Store|undefined;
  const sync=()=>{
   const store=(Router as any)?.WindowStore?.GamepadUIMainWindowInstance?.MenuStore??
    (globalThis as any).SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.MenuStore;
   if(store===current)return;
   bridge.current?.dispose();bridge.current=null;current=store;
   if(store)bridge.current=bindPaperSteamMenu(store,()=>latest.current.enabled&&getSettings().paperMenu,()=>latest.current.toggle());
  };
  sync();const timer=setInterval(sync,2000);
  return()=>{clearInterval(timer);bridge.current?.dispose();bridge.current=null;};
 },[]);
 return ()=>{if(bridge.current)bridge.current.native();else Navigation.OpenMainMenu();};
}
