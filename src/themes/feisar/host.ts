import { Navigation } from "@decky/ui";
import { useFriends as useSteamFriends, type Friend as SteamFriend } from "../../activity";
import { useHome } from "../../common";
import { openSteam, type Game as SteamGame } from "../../library";
import { userName } from "../../steam";

export { useBattery, useClock } from "../../steam";

export interface Game extends SteamGame {
  portrait: string[];
  hero: string[];
  wide: string[];
  logo: string[];
}

export function adaptGame(game: SteamGame): Game {
  const {portrait, hero, landscape, logo} = game.art;
  return {...game, portrait, hero:[...hero,...landscape], wide:[...hero,...landscape], logo};
}

export function useGameActions() {
  const api = useHome();
  return {launch:api.launch, openDetails:api.details};
}

export const readPersonaName = userName;

export type Place = "library" | "store" | "friends" | "search" | "settings" | "mainmenu";
export function openPlace(place: Place) {
  if (place === "mainmenu") Navigation.OpenMainMenu();
  else openSteam(place);
}

export function openStore(url: string) { Navigation.NavigateToSteamWeb(url); }

export interface Friend extends SteamFriend {state: "ingame" | "online" | "away" | "offline"}
export function useFriends(): Friend[] {
  return useSteamFriends(true,true).map(friend => ({
    ...friend,
    state: !friend.online ? "offline" : friend.game ? "ingame" :
      /^(Away|Busy|Snooze)$/.test(friend.status ?? "") ? "away" : "online",
  }));
}
