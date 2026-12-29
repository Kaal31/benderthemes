import {useContext,useEffect,useRef} from 'react';
import {SwitchPartTextScale} from './switchPartText';
import {useSwitchFont} from './useSwitchFont';
import type {SwitchScenePane} from './switchSceneTypes';

/** Text bounds and alignment are local to the pane; ancestors supply scaling.
 * Material callers retain glyph coverage with alphaMask, including when an
 * imported black register has opaque alpha. Otherwise blank texels fill in. */
export function SwitchText({text,metrics,enabled=false,marquee=false,multiline=false}:{text:string;metrics?:SwitchScenePane['text'];enabled?:boolean;marquee?:boolean;multiline?:boolean}){
 const {family,cellRatio}=useSwitchFont();
 const magnify=useContext(SwitchPartTextScale),sx=Math.abs(magnify[0])||1,sy=Math.abs(magnify[1])||1;
 const nativeWidth=metrics?.fontSize[0]??24,fontWidth=nativeWidth/sx,cellHeight=(metrics?.fontSize[1]??nativeWidth*cellRatio)/sy,glyphScaleY=fontWidth>0?cellHeight/(fontWidth*cellRatio):1;
 const viewport=useRef<HTMLSpanElement>(null),ink=useRef<HTMLSpanElement>(null);
 const horizontal=(metrics?.alignment??0)&3,vertical=((metrics?.alignment??0)>>2)&3;
 useEffect(()=>{
  const outer=viewport.current,inner=ink.current;if(!outer||!inner)return;
  if(!marquee||!enabled)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let animation:Animation|undefined,previousDistance=-1;
  const update=()=>{
   const distance=outer.clientWidth&&!reduced.matches?Math.max(0,inner.scrollWidth-outer.clientWidth):0;
   if(distance===previousDistance)return;
   previousDistance=distance;
   animation?.cancel();animation=undefined;
   if(distance>1){
    const hold=1500,travel=distance/40*1000,duration=2*hold+travel;
    animation=inner.animate([{transform:'translateX(0)',offset:0},{transform:'translateX(0)',offset:hold/duration},{transform:`translateX(${-distance}px)`,offset:(hold+travel)/duration},{transform:`translateX(${-distance}px)`,offset:1}],{duration,iterations:Infinity,easing:'linear'});
   }
  };
  const observer=new ResizeObserver(update);observer.observe(outer);observer.observe(inner);
  reduced.addEventListener('change',update);
  return()=>{observer.disconnect();reduced.removeEventListener('change',update);animation?.cancel();};
 },[text,enabled,marquee]);
 return <span ref={viewport} data-nx-text-viewport="" style={{position:'absolute',inset:0,display:'flex',overflow:'hidden',alignItems:vertical===1?'flex-start':vertical===2?'flex-end':'center',justifyContent:horizontal===1?'flex-start':horizontal===2?'safe flex-end':'safe center',color:'white'}}>
  <span ref={ink} data-nx-text-ink="" style={{display:'block',flexShrink:0,width:multiline?'100%':'max-content',maxWidth:multiline?'100%':undefined,whiteSpace:multiline?'pre-wrap':'pre',fontFamily:family,fontSize:fontWidth,lineHeight:`${cellHeight+(multiline?(metrics?.lineSpace??0):0)}px`,letterSpacing:metrics?.characterSpace??0,textAlign:metrics?.lineAlignment===1?'left':metrics?.lineAlignment===3?'right':'center'}}><span data-nx-text-glyphs="" style={{display:'inline-block',transform:`scaleY(${glyphScaleY})`,transformOrigin:'center'}}>{text}</span></span>
 </span>;
}
