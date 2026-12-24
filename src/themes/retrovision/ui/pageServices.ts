// Adapt the Rewind tape designs to ThemeHub's library, store and media services.
import { Navigation } from "@decky/ui";
import { useEffect, useState } from "react";
import { useHome } from "../../../common";
import { useDownloads as useQueue, pauseDownload, resumeDownload } from "../../../downloads";
import { openSteam } from "../../../library";
import { getTrailer, loadScreenshots } from "../../../media";
import { loadStoreDetails, loadStoreLists, loadStoreWishlist, searchStore as search, StoreItem } from "../../../store";
import { Game } from "../host";
import { getSettings, onSettings } from "../settings";
export { useBattery, useClock } from "../../../steam";
export type { Friend } from "../../../activity";
export type { Game, Download } from "../host";
export { uiSound } from "../host";

export function useSettings() {
  const [value,setValue]=useState(getSettings);
  useEffect(()=>onSettings(setValue),[]);
  return value;
}

function offer(item:StoreItem) {
  return { appid:item.id, name:item.name, price:item.free ? 0 : item.price ?? null, was:item.original ?? null,
    discount:item.discount ?? 0, currency:item.currency ?? "USD", art:[item.header,item.capsule].filter(Boolean),
    box:[`https://cdn.cloudflare.steamstatic.com/steam/apps/${item.id}/library_600x900.jpg`,item.capsule,item.header].filter(Boolean) };
}
export type Offer=ReturnType<typeof offer>;
export interface ShopSection { id:string; name:string; offers:Offer[] }
export async function fetchShop() {
  const lists=await loadStoreLists();
  return [["specials","DAILY DEALS"],["top","TOP SELLERS"],["new","NEW RELEASES"],["soon","COMING SOON"],["featured","FEATURED"]]
    .map(([id,name])=>({id,name,offers:(lists[id]??[]).map(offer)})).filter(row=>row.offers.length);
}
export async function fetchWishlistShelf(){
  const items=await loadStoreWishlist().catch(()=>[]);
  return items.length ? {id:"wishlist",name:"ON YOUR WISHLIST",offers:items.map(offer)} : null;
}
export async function searchStore(term:string){
  return {id:"search",name:term.toUpperCase(),offers:(await search(term)).map(offer)};
}
export async function fetchDetails(id:number){
  const d=await loadStoreDetails(id).catch(()=>null);
  return d && {blurb:d.short,dev:d.developers?.join(", "),genres:d.genres,date:d.release,shots:d.screenshots};
}
export type Details=NonNullable<Awaited<ReturnType<typeof fetchDetails>>>;
export const openStorePage=(id:number)=>Navigation.NavigateToSteamWeb(`https://store.steampowered.com/app/${id}/`);
export const openWishlist=()=>Navigation.NavigateToSteamWeb("https://store.steampowered.com/wishlist/");
export const steamNav=openSteam;
export const openFriends=()=>openSteam("friends");
export const openDownloads=()=>openSteam("downloads");
export const openScreenshots=()=>openSteam("media");

export function useDownloads(){
  const {library}=useHome();
  return useQueue().items.map(d=>({
    appid:d.appid,name:library.byId.get(d.appid)?.name??`APP ${d.appid}`,
    state:d.completed?"done" as const:d.paused?"paused" as const:d.active?"downloading" as const:"queued" as const,
    done:d.bytes,total:d.total,rate:d.rate,
  }));
}
export const changeDownload=(id:number,paused:boolean)=>(paused?resumeDownload:pauseDownload)(id);
export interface Shot { appid:number;url:string;at:number }
export async function readScreenshots(){
  return (await loadScreenshots()).map(s=>({appid:s.appid,url:s.url,at:s.created}));
}
export type PowerAct="sleep"|"restart"|"shutdown"|"desktop";
export function power(action:PowerAct){
  const methods={sleep:"SuspendPC",restart:"RestartPC",shutdown:"ShutdownPC",desktop:"SwitchToDesktop"};
  const system=(globalThis as any).SteamClient?.System;
  const method=methods[action];
  if(typeof system?.[method]==="function")return system[method]();
  openSteam("power");
}
export interface TrailerPick {appid:number;name:string;why:string}
export type Trailer=TrailerPick & {blurb:string};
export async function trailerPool(games:Game[]):Promise<TrailerPick[]> {
  const featured=await loadStoreLists().catch(()=>null);
  return [...(featured?.featured??[]).map(g=>({appid:g.id,name:g.name,why:"FEATURED"})),
    ...games.filter(g=>!g.nonSteam).map(g=>({appid:g.appid,name:g.name,why:"YOUR LIBRARY"}))];
}
export async function fetchTrailer(p:TrailerPick){
  const trailer=await getTrailer(p.appid).catch(()=>null);
  return trailer ? {...p,blurb:trailer.name} : null;
}
