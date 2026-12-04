import {RefObject,useEffect,useState} from "react";
import {onSettingsChange} from "./settings";
import {detectedPluginIntegrations,pluginIntegrationEnabled} from "./pluginIntegrationSettings";
export function deckscapesSnowCanvas(doc:Document):HTMLCanvasElement|null {
 if(!pluginIntegrationEnabled("deckscapes")||!detectedPluginIntegrations().some(p=>p.id==="deckscapes"))return null;
 for(const node of doc.querySelectorAll<HTMLCanvasElement>('body>canvas[aria-hidden="true"]')){
  if(node.hasAttribute('data-deckscapes-frost'))continue;
  const style=node.style,computed=doc.defaultView?.getComputedStyle(node);
  if((node.hasAttribute('data-dht-deckscapes-snow')||style.position==='fixed'&&style.pointerEvents==='none'&&style.zIndex==='9999')&&!node.hidden&&computed?.display!=='none'&&computed?.visibility!=='hidden'&&computed?.opacity!=='0')return node;
 }
 return null;
}
/** Stop the theme's own snowfall renderer while the external renderer is actually present. */
export function useDeckscapesSnow(host:RefObject<HTMLElement|null>){
 const [active,setActive]=useState(false);
 useEffect(()=>{const sync=()=>setActive(!!host.current?.ownerDocument&&!!deckscapesSnowCanvas(host.current.ownerDocument));
  const off=onSettingsChange(sync),timer=setInterval(sync,500);sync();return()=>{off();clearInterval(timer)};
 },[host]);
 return active;
}
