import { getSettings as getHubSettings, updateSettings as updateHubSettings, useSettings as useHubSettings } from "../../settings";

export interface Settings {
  sounds: boolean;
  /** UI sound volume, 0-100 */
  volume: number;
  /** the airship drifting past the city window */
  airship: boolean;
  /** cards mirrored in the floor (costs a second render pass) */
  reflections: boolean;
  /** 60 fps instead of 30 for the 3D layer */
  smooth: boolean;
  /** how many recent games sit in the row */
  cards: number;
  /** the left menu is folded into the left wall */
  menuFolded: boolean;
  /** how a card's picture changes between the big slot and a small one */
  cardMorph: "blend" | "same" | "swap" | "flip";
  /** cards rest on the floor or hover above it */
  cardStand: "ground" | "hover";
  /** a ship from the game now and then flies past in front of the cards (optional local model pack) */
  flyby: boolean;
}

export const DEFAULTS: Settings = { sounds: true, volume: 50, airship: true, reflections: true, smooth: false, cards: 12, menuFolded: false, cardMorph: "same", cardStand: "ground", flyby: true };


export const FEISAR_ID = "feisar-home";
type SavedSettings = Partial<Settings> & { shipFolder?: string };

function savedSettings(frameData: Record<string, unknown>): SavedSettings {
  const saved = frameData[FEISAR_ID];
  return saved && typeof saved === "object" ? saved as SavedSettings : {};
}

export const getSettings = (): Settings => ({...DEFAULTS,...savedSettings(getHubSettings().frameData)});
export const useSettings = (): Settings => ({...DEFAULTS,...savedSettings(useHubSettings().frameData)});
export const useShipFolder = () => savedSettings(useHubSettings().frameData).shipFolder ?? "";

export function updateSettings(patch: SavedSettings) {
  updateHubSettings(p => ({frameData:{...p.frameData,[FEISAR_ID]:{...savedSettings(p.frameData),...patch}}}));
}
