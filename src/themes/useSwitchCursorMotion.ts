import {useContext,useLayoutEffect,useState} from 'react';
import {SwitchNativeContext} from './SwitchWidgetTree';
import {SwitchLimitContext} from './switchLimitContext';
import {useSwitchPaneMotion} from './switchConversion';
/** Play imported idle and boundary channels on the cursor paint operation. */
export function useSwitchCursorMotion(pane:string){
 const native=useContext(SwitchNativeContext),limit=useContext(SwitchLimitContext);
 const animations=native?.animations??[],events=['wait',limit.event];
 const ref=useSwitchPaneMotion(animations,pane,events,limit.enabled,{},1,1,true,limit.serial);
 const [radius,setRadius]=useState<number>();
 const tracks=animations.filter(a=>a.pane===pane&&events.includes(a.event)).flatMap(a=>a.tracks).filter(t=>t.property===27),signature=JSON.stringify(tracks);
 useLayoutEffect(()=>{
  if(!tracks.length){setRadius(undefined);return;}
  let frame=0;
  const paint=()=>{const element=ref.current;if(!element)return;const value=Number(getComputedStyle(element).getPropertyValue('--dht-nx-round-radius'));setRadius(Number.isFinite(value)?Math.max(0,value):0);if(element.getAnimations().some(a=>a.playState==='running'))frame=requestAnimationFrame(paint);};
  frame=requestAnimationFrame(paint);return()=>cancelAnimationFrame(frame);
 },[signature,limit.event,limit.serial,limit.enabled]);
 return {ref,radius};
}
