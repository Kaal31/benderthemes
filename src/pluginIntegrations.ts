import {Navigation} from "@decky/ui";
import {getSettings,onSettingsChange} from "./settings";
import {steamDocuments} from "./keyboardSkins";
import {registerPluginGameActions} from "./pluginSupport";
import {detectedPluginIntegrations,pluginIntegrationEnabled} from "./pluginIntegrationSettings";
const STYLE="dht-deckscapes-compatibility";
/** Preserve the other plugin's own settings and renderers; only adapt their layering on our home. */
export function startPluginIntegrations(){
 const touched=new Set<Document>();
 const removeActions=registerPluginGameActions("supported",game=>detectedPluginIntegrations().filter(p=>["steamgriddb","hltb"].includes(p.id)&&pluginIntegrationEnabled(p.id)).map(p=>({id:p.id,label:p.id==="steamgriddb"?"SteamGridDB artwork tools":"HowLongToBeat on Steam",run:()=>{Navigation.CloseSideMenus();Navigation.Navigate(`/library/app/${game.appid}`)}})));
 const sync=()=>{
  const detected=detectedPluginIntegrations().some(p=>p.id==="deckscapes");
  const s=getSettings();
  const active='body:has([data-dht-root][data-dht-theme]:not([data-dht-theme="retrovision"]):not([style*="visibility: hidden"]))';
  const effects='[data-deckscapes-frost],[data-deckscapes-lights],[data-deckscapes-snowbank],canvas[data-dht-deckscapes-snow]';
  for(const doc of new Set([...steamDocuments(),...touched]))try{
   let style=doc.getElementById(STYLE);if(!detected){style?.remove();doc.querySelectorAll('[data-dht-deckscapes-snow]').forEach(e=>e.removeAttribute('data-dht-deckscapes-snow'));continue;}
   // Snow currently has no upstream marker; match its exact non-interactive body canvas contract.
   doc.querySelectorAll('body>canvas[aria-hidden="true"]').forEach(node=>{const e=node as HTMLElement;if(e.style.position==='fixed'&&e.style.pointerEvents==='none'&&e.style.zIndex==='9999'&&!e.hasAttribute('data-deckscapes-frost'))e.setAttribute('data-dht-deckscapes-snow','');});
   if(!style){style=doc.createElement('style');style.id=STYLE;doc.head.append(style);}touched.add(doc);
   style.textContent=pluginIntegrationEnabled('deckscapes',s)?`${active} :is(${effects}){z-index:1000!important;pointer-events:none!important}`:`${active} :is(${effects}){visibility:hidden!important}`;
  }catch{/* A Steam window can close during discovery. */}
 };
 const off=onSettingsChange(sync),timer=setInterval(sync,1000);sync();
 return()=>{off();clearInterval(timer);removeActions();for(const d of touched)try{d.getElementById(STYLE)?.remove();d.querySelectorAll('[data-dht-deckscapes-snow]').forEach(e=>e.removeAttribute('data-dht-deckscapes-snow'));}catch{}};
}
