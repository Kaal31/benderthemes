import {useCallback, useMemo, useRef} from 'react';
import {useFriends, type Friend} from '../../activity';
import {useHome} from '../../common';
import type {Game} from '../../library';
import {useSteamStatus} from '../../steam';

function paperGame(game:Game){
  return {appid:game.appid,name:game.name,last:game.lastPlayed,mins:game.playtime,
    mins2w:Number(game.overview?.minutes_playtime_last_two_weeks)||0,installed:game.installed,
    deck:Number(game.overview?.steam_deck_compat_category)||0,nonSteam:game.shortcut,
    p:game.art.portrait,l:game.art.landscape,h:game.art.hero};
}
export type LiveGame=ReturnType<typeof paperGame>;
export interface LiveLibrary {
  recent:LiveGame[];
  games:LiveGame[];
  collections:{id:string;name:string;ids:number[]}[];
  friends:Friend[];
  user:{name:string;avatar?:string};
}

export function usePaperLibrary():LiveLibrary {
  const {library,lib,user}=useHome();
  const {avatar}=useSteamStatus();
  const friends=useFriends();
  return useMemo(()=>({
    recent:lib.games.map(paperGame),games:library.all.filter(game=>!game.hidden).map(paperGame),
    collections:library.collections.filter(c=>c.id!=='hidden').map(c=>({id:c.id,name:c.name,ids:c.games.map(g=>g.appid)})),
    friends,user:{name:user,avatar},
  }),[library,lib,friends,user,avatar]);
}

export function usePaperGameAction(){
  const current=useHome();
  const host=useRef(current);
  host.current=current;
  return useCallback((game:LiveGame)=>{
    const api=host.current;
    const selected=api.library.byId.get(game.appid);
    if(selected)api.activate(selected,()=>api.details(selected));
  },[]);
}
