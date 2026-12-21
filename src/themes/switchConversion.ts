import { useEffect, useLayoutEffect, useRef, useMemo } from "react";
import type { CSSProperties } from "react";
import type { SwitchAnimation, SwitchEffect, SwitchPane, SwitchTrack } from "../switchThemes";
const registeredAlphaProperties=new Set<string>();
function registerMotionProperty(name:string,syntax:string,initialValue:string){
 if(typeof CSS==='undefined'||!CSS.registerProperty||registeredAlphaProperties.has(name))return;
 try{CSS.registerProperty({name,syntax,inherits:true,initialValue});}
 catch(error){
  // CSS registrations survive plugin reloads; the module-local Set does not.
  if((error as {name?:string})?.name!=='InvalidModificationError')throw error;
 }
 registeredAlphaProperties.add(name);
}

export type SwitchBackgroundRaster={width:number;height:number;texture:NonNullable<SwitchEffect['texture']>};
/** Atlas transforms must paint into the viewport rather than an enlarged GPU
 * layer: Chromium otherwise down-rasters the live animation at narrow sizes. */
export function backgroundRaster(animations:SwitchAnimation[],effect:SwitchEffect|undefined,base:SwitchPane|undefined,width:number,height:number):SwitchBackgroundRaster|undefined{
 const tracks=animations.filter(a=>a.pane==='background').flatMap(a=>a.tracks),texture=effect?.texture;
 if(!texture||!texture.repeatX||!texture.repeatY||!tracks.some(t=>isFrameSequence(t)||t.property===6||t.property===7)||tracks.some(t=>![0,1,6,7,16,17].includes(t.property))||Object.values(base?.Rotation??{}).some(v=>v!==0))return;
 return {width,height,texture};
}

/** Atlas authors hold each pose, then move to the next cell in one console frame. */
export function isFrameSequence(track:SwitchTrack):boolean{
 return (track.property===0||track.property===1)&&track.keys.length>=8&&track.keys.every((key,i,keys)=>key.slope===0&&(!i||key.value===keys[i-1].value||key.frame-keys[i-1].frame<=1));
}

/** Merge event channels, retaining independent focus, loading and active tracks. */
export function paneMotionFrame(animations:SwitchAnimation[],frame:number,base:SwitchPane={},unitX=1,unitY=1,relativePosition=false,raster?:SwitchBackgroundRaster,alphaProperty='opacity'):Keyframe{
 const values=new Map<number,number>();
 const end=Math.max(0,...animations.map(animation=>animation.frames));
 for(const animation of animations){
  const wrapped=animation.frames>0?frame%animation.frames:0;
  // Keep the terminal pose in the final compositor key. Repeating the first
  // key here would interpolate a long hold back to the initial pose.
  const at=animation.loop&&animation.frames>0?(frame===end&&frame>0&&wrapped===0?animation.frames:wrapped):Math.min(frame,animation.frames);
  for(const track of animation.tracks)values.set(track.property,sampleTrack(track,at));
 }
 const result:Keyframe={};
 if([0,1,3,4,5,6,7].some(p=>values.has(p)))result.transform=`translate(${((values.get(0)??base.Position?.X??0)-(relativePosition?(base.Position?.X??0):0))*unitX}px,${-((values.get(1)??base.Position?.Y??0)-(relativePosition?(base.Position?.Y??0):0))*unitY}px) rotateX(${values.get(3)??base.Rotation?.X??0}deg) rotateY(${values.get(4)??base.Rotation?.Y??0}deg) rotate(${-(values.get(5)??base.Rotation?.Z??0)}deg) scale(${values.get(6)??base.Scale?.X??1},${values.get(7)??base.Scale?.Y??1})`;
 if(values.has(16))result[alphaProperty]=Math.max(0,Math.min(1,values.get(16)!/255));
 if(values.has(17))result.visibility=values.get(17)!>=1?'inherit':'hidden';
 if(values.has(8))result.width=`${values.get(8)!*unitX}px`;
 if(values.has(9))result.height=`${values.get(9)!*unitY}px`;
 if(values.has(18))result['--dht-nx-palette-state']=String(values.get(18)!);
 if(values.has(26))result['--dht-nx-shadow-size']=String(values.get(26)!);
 if(values.has(27))result['--dht-nx-round-radius']=String(Math.max(0,values.get(27)!));
 if(values.has(19))result['--dht-nx-uv-x']=String(values.get(19)!);
 if(values.has(20))result['--dht-nx-uv-y']=String(values.get(20)!);
 if(values.has(21))result[alphaProperty.startsWith('--')?'--dht-nx-border-width':'borderWidth']=`${Math.max(0,values.get(21)!)*unitX}px`;
 for(const [property,value] of values)if(property>=32&&property<48||property>=64&&property<72)result['--dht-nx-color-'+property]=String(Math.max(0,Math.min(255,value)));
 if(values.has(25))result['--dht-nx-shadow-volume']=String(Math.max(0,values.get(25)!));
 if(values.has(22))result['--dht-nx-uv-angle']=String(values.get(22)!);
 if(values.has(23))result['--dht-nx-uv-offset-x']=String(values.get(23)!);
 if(values.has(24))result['--dht-nx-uv-offset-y']=String(values.get(24)!);
 if(raster){
  const {width:w,height:h,texture:t}=raster;
  // Atlas frame offsets are authored for 1280x720, just like their texture
  // scale. Scale both together on 16:10 so sampling stays inside the same cell.
  const x=(values.get(0)??base.Position?.X??0)*w/1280,y=(values.get(1)??base.Position?.Y??0)*h/720,sx=values.get(6)??base.Scale?.X??1,sy=values.get(7)??base.Scale?.Y??1;
  result.transform='none';
  result.backgroundSize=`${Math.max(0,w*sx*(t.mirrorX?2:1)/t.scaleX)}px ${Math.max(0,h*sy*(t.mirrorY?2:1)/t.scaleY)}px`;
  // Mirrored periods are twice the original tile. CSS centering otherwise
  // shifts sampling by half a tile and selects the reflected atlas rows.
  const mirrorOffsetX=t.mirrorX?w*sx/t.scaleX/2:0,mirrorOffsetY=t.mirrorY?h*sy/t.scaleY/2:0;
  result.backgroundPosition=`calc(50% + ${x+mirrorOffsetX}px) calc(50% + ${-y+mirrorOffsetY}px)`;
  result.clipPath=`inset(${Math.max(0,h/2-y-h*sy/2)}px ${Math.max(0,w/2-x-w*sx/2)}px ${Math.max(0,h/2+y-h*sy/2)}px ${Math.max(0,w/2+x-w*sx/2)}px)`;
 }
 return result;
}

export function motionTimes(animations:SwitchAnimation[]):number[]{
 const duration=Math.max(1,...animations.map(a=>a.frames));
 const times=new Set([0,duration]);
 for(const animation of animations)for(const track of animation.tracks){
  const end=Math.min(animation.frames,track.keys[track.keys.length-1]?.frame??0);
  // Sample changing Hermite spans, not thousands of frames of a constant hold.
  for(let frame=0;frame<end;frame+=Math.max(2,end/1024))times.add(frame);
  // Pre-roll/post-roll keys shape boundary interpolation, but are not valid
  // Web Animations offsets. Keep them in the track sampled at 0/duration.
  for(let i=0;i<track.keys.length;i++){
   const key=track.keys[i];if(key.frame<0||key.frame>Math.min(animation.frames,duration))continue;
   times.add(key.frame);
   // Native curves use repeated frame numbers for instantaneous jumps.
   // Preserve the left limit instead of fading through the preceding span.
   const previous=track.keys[i-1];
   if(previous?.frame===key.frame&&previous.value!==key.value&&key.frame>0)times.add(Math.max(0,key.frame-1e-4));
  }
 }
 return [...times].sort((a,b)=>a-b);
}

/** CSS properties sharing a native timeline can run together. Unrelated looping
 * channels must not repeat a one-time reveal on the same pane. */
export function paneMotionGroups(animations:SwitchAnimation[],alphaProperty='opacity',raster?:SwitchBackgroundRaster){
 const owners=new Map<number,SwitchAnimation>();
 for(const animation of animations)for(const track of animation.tracks)owners.set(track.property,animation);
 const propertyFor=(property:number):string[]=>{
  if([0,1,3,4,5,6,7].includes(property))return raster?['transform','backgroundSize','backgroundPosition']:['transform'];
  if(property===16)return [alphaProperty];if(property===17)return ['visibility'];
  if(property===8)return ['width'];if(property===9)return ['height'];
  if(property===21)return [alphaProperty.startsWith('--')?'--dht-nx-border-width':'borderWidth'];
  if(property===25)return ['--dht-nx-shadow-volume'];if(property===18)return ['--dht-nx-palette-state'];if(property===26)return ['--dht-nx-shadow-size'];if(property===27)return ['--dht-nx-round-radius'];
  if(property>=32&&property<48||property>=64&&property<72)return ['--dht-nx-color-'+property];
  const uv:Record<number,string>={19:'--dht-nx-uv-x',20:'--dht-nx-uv-y',22:'--dht-nx-uv-angle',23:'--dht-nx-uv-offset-x',24:'--dht-nx-uv-offset-y'};
  return uv[property]?[uv[property]]:[];
 };
 const properties=new Set([...owners.keys()].flatMap(propertyFor));
 return [...properties].map(property=>({property,animations:animations.flatMap(animation=>{
  const tracks=animation.tracks.filter(track=>owners.get(track.property)===animation&&propertyFor(track.property).includes(property));
  return tracks.length?[{...animation,tracks}]:[];
 })}));
}

const motionIndex = new WeakMap<SwitchAnimation[], Map<string, SwitchAnimation[]>>();
const noPaneMotion: SwitchAnimation[] = [];
export function switchPaneAnimations(animations: SwitchAnimation[], pane: string): SwitchAnimation[] {
 let index = motionIndex.get(animations);
 if (!index) {
  index = new Map();
  for (const animation of animations) {
   const group = index.get(animation.pane);
   if (group) group.push(animation);
   else index.set(animation.pane, [animation]);
  }
  motionIndex.set(animations, index);
 }
 return index.get(pane) ?? noPaneMotion;
}

export function useSwitchPaneMotion(animations:SwitchAnimation[],pane:string,events:string[],enabled:boolean,base:SwitchPane={},unitX=1,unitY=1,relativePosition=false,playbackKey:string|number="",raster?:SwitchBackgroundRaster,alphaProperty='opacity'){
 const ref=useRef<HTMLDivElement>(null),players=useRef(new Map<string,()=>void>()),geometry=JSON.stringify([base.Position,base.Scale,base.Rotation]),rasterGeometry=JSON.stringify(raster);
 const paneAnimations=switchPaneAnimations(animations,pane);
 const eventKey=events.join('|');
 const selected=useMemo(()=>paneAnimations.filter(a=>events.includes(a.event)),[paneAnimations,eventKey]);
 const motionBinding=useMemo(()=>JSON.stringify(selected),[selected]);
 useLayoutEffect(()=>{
  const el=ref.current;if(!el)return;
  if(alphaProperty.startsWith('--')){
   registerMotionProperty(alphaProperty,'<number>','1');
   registerMotionProperty('--dht-nx-border-width','<length>','0px');
  }
  registerMotionProperty('--dht-nx-shadow-volume','<number>','1');
  registerMotionProperty('--dht-nx-palette-state','<number>','0');
  registerMotionProperty('--dht-nx-shadow-size','<number>','0');
  registerMotionProperty('--dht-nx-round-radius','<number>','0');
  for(const animation of paneAnimations)for(const track of animation.tracks)if(track.property>=32&&track.property<48||track.property>=64&&track.property<72)registerMotionProperty('--dht-nx-color-'+track.property,'<number>','255');
  const groups=paneMotionGroups(selected,alphaProperty,raster);
  const bindings=groups.map(group=>({...group,key:JSON.stringify([group,geometry,unitX,unitY,relativePosition,playbackKey,rasterGeometry,alphaProperty,enabled])}));
  const keep=new Set(bindings.map(group=>group.key));
  for(const [key,stop] of players.current)if(!keep.has(key)){stop();players.current.delete(key);}
  for(const {key,property,animations:channels} of bindings){
   if(players.current.has(key))continue;
   const duration=Math.max(1,...channels.map(a=>a.frames));
   const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
   const sample=(frame:number)=>paneMotionFrame(channels,frame,base,unitX,unitY,relativePosition,raster,alphaProperty)[property];
   const cssKey=property.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
   if(!enabled||reduced?.matches){
    const previous=el.style.getPropertyValue(cssKey);el.style.setProperty(cssKey,String(sample(duration)));
    players.current.set(key,()=>el.style.setProperty(cssKey,previous));continue;
   }
   const loops=channels.filter(a=>a.loop);
   // A transform can combine one-time translation with looping scale, or
   // several loop periods. Sample those together without restarting either.
   const mixed=loops.length>0&&(channels.some(a=>!a.loop)||new Set(loops.map(a=>a.frames)).size>1);
   if(mixed){
    const previous=el.style.getPropertyValue(cssKey),started=performance.now();let request=0;
    const tick=(now:number)=>{el.style.setProperty(cssKey,String(sample(reduced?.matches?duration:(now-started)*60/1000)));if(!reduced?.matches)request=requestAnimationFrame(tick);};
    tick(started);players.current.set(key,()=>{cancelAnimationFrame(request);el.style.setProperty(cssKey,previous);});continue;
   }
   const discrete=channels.some(animation=>animation.tracks.some(isFrameSequence));
   const frames=motionTimes(channels).map(frame=>({[property]:sample(frame),offset:frame/duration,...(discrete?{easing:'steps(1,end)'}:{})}));
   const player=el.animate(frames,{duration:duration*1000/60,iterations:loops.length?Infinity:1,fill:'both',easing:'linear'});
   const stop=()=>{if(reduced?.matches){player.pause();player.currentTime=duration*1000/60;}};
   reduced?.addEventListener?.('change',stop);
   players.current.set(key,()=>{player.cancel();reduced?.removeEventListener?.('change',stop);});
  }
 },[motionBinding,pane,enabled,geometry,unitX,unitY,relativePosition,playbackKey,rasterGeometry,alphaProperty]);
 useLayoutEffect(()=>()=>{for(const stop of players.current.values())stop();players.current.clear();},[]);
 return ref;
}

export function sampleTrack(track: SwitchTrack, frame: number): number {
  const keys = track.keys;
  if (frame < keys[0].frame) return keys[0].value;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i-1], b = keys[i];
    if (frame >= b.frame) continue;
    const span = b.frame-a.frame, t = span > 0 ? (frame-a.frame)/span : 1;
    if (track.interpolation === "step") return frame < b.frame ? a.value : b.value;
    if (span<=1&&isFrameSequence(track)) return a.value;
    return (2*t*t*t-3*t*t+1)*a.value+(t*t*t-2*t*t+t)*span*a.slope+(-2*t*t*t+3*t*t)*b.value+(t*t*t-t*t)*span*b.slope;
  }
  return keys[keys.length-1].value;
}
export function animationFrame(animation: SwitchAnimation, frame: number): Keyframe {
  const values = new Map(animation.tracks.map(t => [t.property,sampleTrack(t,frame)]));
  return { ...(values.has(16)?{opacity:Math.max(0,Math.min(1,values.get(16)!/255))}:{}), ...(values.has(17)?{visibility:values.get(17)!>=1?"visible":"hidden"}:{}), ...([0,1,5,6,7].some(p=>values.has(p))?{transform: `translate(${values.get(0)??0}px,${-(values.get(1)??0)}px) rotate(${-(values.get(5)??0)}deg) scale(${values.get(6)??1},${values.get(7)??1})`}:{}), ...(values.has(8)?{width:`${values.get(8)}px`}:{}), ...(values.has(9)?{height:`${values.get(9)}px`}:{}) };
}
/** Preserve frame tangents by sampling Hermite channels, then let the compositor play. */
export function useSwitchAnimation(animation: SwitchAnimation | undefined, enabled: boolean, key: string | number = "") {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !animation || !enabled || typeof el.animate !== "function") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (reduced?.matches) return;
    const count = Math.min(2048,Math.max(2,Math.ceil(animation.frames/2)));
    const frames = Array.from({length:count+1},(_,i)=>({...animationFrame(animation,animation.frames*i/count),offset:i/count}));
    const player = el.animate(frames,{duration:animation.frames*1000/60,iterations:animation.loop?Infinity:1,fill:"forwards",easing:"linear"});
    const stopOnPreference = () => { if (reduced?.matches) player.cancel(); };
    reduced?.addEventListener?.("change", stopOnPreference);
    return () => { player.cancel(); reduced?.removeEventListener?.("change", stopOnPreference); };
  },[animation,enabled,key]);
  return ref;
}
export function paneStyle(pane: SwitchPane | undefined): CSSProperties {
  if (!pane) return {};
  return { ...(pane.Visible === false ? {display:"none"}:{}), transform:`rotate(${-(pane.Rotation?.Z??0)}deg) scale(${pane.Scale?.X??1},${pane.Scale?.Y??1})` };
}
