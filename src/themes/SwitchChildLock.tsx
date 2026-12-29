import {useContext,useEffect,useMemo,useState} from "react";
import type {SwitchAnimation,SwitchEffect} from "../switchThemes";
import {CHILD_LOCK_DEFAULTS} from "./switchChildLockDefaults";
import {useSwitchPaneMotion} from "./switchConversion";
import {effectStyle,panelColor,SwitchMaterial} from "./SwitchMaterial";

export type ParentalAppearance="hidden"|"on"|"off"|"timer"|"limit";
/** Presentation input only. The host remains responsible for parental-control enforcement. */
export function useParentalAppearance(){
 const [state,setState]=useState<{mode:ParentalAppearance;minutes:number}>({mode:"hidden",minutes:0});
 useEffect(()=>{
  const receive=(event:Event)=>{
   const detail=(event as CustomEvent).detail;
   if(detail&&["hidden","on","off","timer","limit"].includes(detail.mode))setState({mode:detail.mode,minutes:Math.max(0,Math.trunc(Number(detail.minutes)||0))});
  };
  window.addEventListener("dht:switch-parental-state",receive);
  return()=>window.removeEventListener("dht:switch-parental-state",receive);
 },[]);
 return state;
}

import {SwitchSceneTree} from './SwitchSceneTree';
import type {SwitchScenePane} from './switchSceneTypes';
import {SwitchNativeContext} from './SwitchWidgetTree';
import {mergeSceneEffect} from './switchSceneLayout';
import {SwitchPicture} from './SwitchPicture';
import {SwitchText} from './SwitchText';

export function SwitchChildLock({effects,animations,dark,animate,modern,scale,rootY,onActivate,backingBehindGames,order,ownerEvent='enter'}: {order?:number;backingBehindGames:boolean;effects:Record<string,SwitchEffect>;animations:SwitchAnimation[];dark:boolean;animate:boolean;modern:boolean;scale:number;rootY:number;onActivate:()=>void;ownerEvent?:string}){
 const {mode,minutes}=useParentalAppearance(),native=useContext(SwitchNativeContext);
 const [focused,setFocused]=useState(false),[pressed,setPressed]=useState(false);
 const root=effects.childLock;
 const list=useMemo(()=>(modern?CHILD_LOCK_DEFAULTS.modern:CHILD_LOCK_DEFAULTS.classic).map(p=>({...p,slot:'childLock:'+p.name,rotation:[0,0,0],scale:[1,1]})) as SwitchScenePane[],[modern]);
 const patches=useMemo(()=>Object.fromEntries(list.map(node=>[node.slot,mergeSceneEffect(effects[node.slot],native?.nativePanes?.RdtBtnChildLock?.[node.name])])),[list,effects,native]);
 const timer=mode==='timer'||mode==='limit';
 const events=['In',focused?'Active':'Inactive',timer?'PlayTimerIn':'PlayTimerOut',mode==='limit'?'ColorOver':mode==='off'?'ColorOff':'ColorOn'];
 // A style patch does not enable a disabled console service. Themes which
 // repurpose it as a backing explicitly animate its owner/root into view.
 const forced= root?.Visible===true||animations.some(a=>(a.pane==='childLock'&&a.event==='enter'||a.pane==='childLock:N_Root'&&a.event==='In')&&a.tracks.some(t=>t.property===16&&t.keys[t.keys.length-1]?.value>0));
 const hidden=root?.Visible===false||(mode==='hidden'&&!forced);
 const owner=useSwitchPaneMotion(animations,'childLock',[ownerEvent],animate,root,1,1,true);
 const x=root?.Position?.X??0,y=root?.Position?.Y??295;
 return <div className="dht-switch-child-lock" data-service-mode={mode} data-forced-backing={forced} style={{position:'absolute',left:`calc(50% + ${x*scale}px)`,top:`calc(50% - ${(y+rootY)*scale}px)`,width:0,height:0,transform:`scale(${scale})`,display:hidden?'none':undefined,pointerEvents:'none',zIndex:order??(backingBehindGames?0:undefined)}}>
  <div ref={owner} style={{position:'absolute',width:0,height:0,...effectStyle({...root,Position:undefined})}}>
  <SwitchSceneTree list={list} effects={patches} animations={animations} {...{dark,events}} enabled={animate} render={(node,effect)=>{
   const name=node.name;
   if(name==='N_BtnFocusKey')return {hidden:!focused};
   if(name.startsWith('P_EffectDecide'))return {hidden:!pressed,style:{background:panelColor(effect)}};
   if(name==='N_Tip')return {hidden:!focused};
   if(name==='N_ChildLock')return {hidden:mode!=='on'&&mode!=='off'};
   if(name==='N_PlayTimer')return {hidden:!timer};
   if(mode==='hidden'&&node.parent==='N_DecideTouch'&&name!=='P_BaseOn')return {hidden:true};
   if(name==='B_Hit')return {hidden:mode==='hidden',content:<button aria-label="Parental controls" onClick={onActivate} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onPointerEnter={()=>setFocused(true)} onPointerLeave={()=>{setFocused(false);setPressed(false);}} onPointerDown={()=>setPressed(true)} onPointerUp={()=>setPressed(false)} style={{position:'absolute',inset:0,width:'100%',height:'100%',background:'transparent',border:0,pointerEvents:'auto'}}/>};
   if(name==='L_Balloon')return {content:<span style={{display:'flex',justifyContent:'center',color:dark?'white':'black'}}>Parental controls</span>,replacePart:true};
   if(name==='UF_Cursor')return {hidden:!focused,style:{border:'3px solid #00c3e3'}};
   if(node.type==='txt1'){
    if(name==='T_On'&&mode==='off'||name==='T_Off'&&mode!=='off')return {hidden:true};
    const text=name==='T_Over'?(mode==='limit'?'Time is up':`${Math.floor(minutes/60)}:${String(minutes%60).padStart(2,'0')}`):name==='T_On'?'Parental controls':name==='T_Off'?'Controls off':'Alarm disabled';
    return {content:<SwitchMaterial alphaMask effect={effect}><SwitchText text={text} metrics={node.text} enabled={animate}/></SwitchMaterial>};
   }
   if(node.type==='pic1'){
    const picture=native?.nativePictures?.RdtBtnChildLock?.[name];
    if(picture)return {alphaMask:true,content:<SwitchMaterial effect={effect}><SwitchPicture picture={picture}/></SwitchMaterial>};
    if(name==='P_BaseOn'||name.startsWith('P_BaseIco')||name.startsWith('P_Btn'))return {style:{background:panelColor(effect)}};
    if(name.includes('Ico'))return {alphaMask:true,content:<SwitchMaterial effect={effect}><svg width="100%" height="100%" viewBox="0 0 32 32" fill="none" stroke="white" strokeWidth="2.5"><circle cx="16" cy="16" r="13"/>{name.includes('PlayTimer')?<path d="M16 7v10l6 3"/>:<><circle cx="16" cy="12" r="4"/><path d="M8 25v-3a8 8 0 0 1 16 0v3"/></>}</svg></SwitchMaterial>};
   }
   return {};
  }}/>
  </div>
 </div>;
}
