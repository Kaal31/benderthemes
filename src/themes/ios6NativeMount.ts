import {NATIVE_BACKDROP_CSS} from './ThemeBackdrop';
import {bundledThemeFileUrl} from '../engine/registry';
import { ios6Css, ios6Markup, runIOS6Native } from './ios6NativeRuntime';

/** A trusted bundled UI mounted in the host DOM, with scoped styles and lifecycle. */
export function mountIOS6Native(host: HTMLElement, send: (message: any) => void) {
  // Decky's module context and the Steam window that owns this surface can differ.
  const document=host.ownerDocument,window=document.defaultView!;
  const root=host.shadowRoot??host.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=ios6Css.replace('url(wallpaper.jpg)',`url("${bundledThemeFileUrl('ios6','wallpaper.jpg')}")`);
  const body=document.createElement('div');body.className='ios6-body';body.style.cssText='position:absolute;inset:0;overflow:hidden';body.innerHTML=ios6Markup;style.textContent+=NATIVE_BACKDROP_CSS;root.replaceChildren(style,body);
  const events=new EventTarget(),timers=new Set<number>(),intervals=new Set<number>(),observers:MutationObserver[]=[];
  // A dragged icon can lose pointer capture when reparented into the dock.
  // Observe completion outside the shadow body too, and remove all handlers on unmount.
  const dragEvents=new Set(['pointermove','pointerup','pointercancel']),dragAbort=new window.AbortController();
  let disposed=false;
  const parent=Object.assign(new EventTarget(),{postMessage:(message:any)=>{if(!disposed)send(message);}});
  const receive=(message:any)=>{if(!disposed){const event=new MessageEvent('message',{data:{dht:1,...message}});Object.defineProperty(event,'source',{value:parent});events.dispatchEvent(event);}};
  const win:any={addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),matchMedia:window.matchMedia.bind(window)};
  const scopedDocument:any={body,createElement:document.createElement.bind(document),createComment:document.createComment.bind(document),getElementById:(id:string)=>root.getElementById(id),querySelector:root.querySelector.bind(root),querySelectorAll:root.querySelectorAll.bind(root),addEventListener:(type:string,listener:EventListener,options?:AddEventListenerOptions)=>dragEvents.has(type)?document.addEventListener(type,listener,{...options,capture:true,signal:dragAbort.signal}):body.addEventListener(type,listener,options),removeEventListener:(type:string,listener:EventListener,options?:EventListenerOptions)=>dragEvents.has(type)?document.removeEventListener(type,listener,true):body.removeEventListener(type,listener,options)};
  const timeout=(fn:any,ms:number)=>{const id=window.setTimeout(()=>{timers.delete(id);if(!disposed)fn();},ms);timers.add(id);return id;};
  const interval=(fn:any,ms:number)=>{const id=window.setInterval(()=>{if(!disposed)fn();},ms);intervals.add(id);return id;};
  const env:any={mediaUrl:(name:string)=>bundledThemeFileUrl("ios6",name),document:scopedDocument,window:win,parent,setTimeout:timeout,clearTimeout:(id:number)=>{window.clearTimeout(id);timers.delete(id);},setInterval:interval,clearInterval:(id:number)=>{window.clearInterval(id);intervals.delete(id);},getComputedStyle:window.getComputedStyle.bind(window),MutationObserver:class extends window.MutationObserver{constructor(fn:MutationCallback){super(fn);observers.push(this);}},location:window.location};
  Object.defineProperties(env,{innerWidth:{get:()=>host.clientWidth||1280},innerHeight:{get:()=>host.clientHeight||720}});
  // Resize reads are live rather than captured at mount.
  const resize=()=>events.dispatchEvent(new Event('resize'));
  const ro=new window.ResizeObserver(resize);ro.observe(host);
  runIOS6Native(env);
  body.addEventListener('keydown',e=>{const copy=new KeyboardEvent('keydown',{key:e.key,cancelable:true});Object.defineProperty(copy,'target',{value:e.target});events.dispatchEvent(copy);if(copy.defaultPrevented){e.preventDefault();e.stopPropagation();}});
  return {receive,root,dispose(){disposed=true;dragAbort.abort();win.BlueGlassVideo?.close();body.querySelectorAll('audio,video').forEach((n:any)=>{n.pause();n.removeAttribute('src');n.load();});timers.forEach(id=>window.clearTimeout(id));intervals.forEach(id=>window.clearInterval(id));observers.forEach(o=>o.disconnect());ro.disconnect();root.replaceChildren();}};
}
