// Settings, kept by main.py in Decky's settings folder.

export interface Settings {
  /** show the room */
  replaceHome: boolean;
  sounds: boolean;
  tapeSounds: boolean;
  /** 0-100 */
  volume: number;
  weatherVolume: number;
  tvVolume: number;
  /** the boombox: its own volume (0–10) and the disc left in it (a track number, -1 none) */
  boomVol: number;
  boomTrack: number;
  /** the TV plays this page while no tape is in (spelunkr.tv by default) */
  cableUrl: string;
  /** show the cable channel at all (off: the TV shows its own idle screen) */
  cable: boolean;
  /** curved glass, scanlines and flicker on the TV */
  crt: boolean;
  /** the desk lamp on the nightstand is on */
  lamp: boolean;
  /** PS2-era rendering: snapped vertices, 448-line frame, 15-bit dithered colour */
  ps2: boolean;
  /** draw the room at half resolution, nearest-neighbour: chunky pixels */
  pixels: boolean;
  /** 60 fps instead of 30 */
  smooth: boolean;
  /** tape covers and posters printed PS2-blocky (with the PS2 look on); off: sharp art */
  pixelCovers: boolean;
  /** how the tapes are dressed */
  covers: "clamshell" | "studio" | "rental";
  /** labels you rewrote: appid → text, the instrument and its colour */
  labels: Record<string, { t: string; tool: string; c: string; img?: string; f?: number }>;
  /** the remote's switch: the TV's pages answer only to buttons (the remote's or the Deck's), not to clicks and touches */
  remoteOnly: boolean;
  /** what you're on glows, instead of sliding out of its pile (tapes), growing (discs) or pulsing (keys) */
  focusGlow: boolean;
  /** the tape in your hands is lit by its own picture, so it reads in the dark room */
  heldLight: boolean;
  /** the tape you're on pulses a soft blue */
  focusPulse: boolean;
  /** the room's ceiling light (switched on the left wall) */
  roomLight: boolean;
  /** the portrait across from the bed: picking up the Half-Life 3 case three times puts it up, or takes it down */
  portrait: boolean;
  /** the hand typed labels are written in (world.ts FONTS) */
  penFont: number;
  /** the colour each writing instrument on the nightstand is set to */
  pens: Record<string, string>;
  /** a rainy night: drops on the window, lightning and thunder (instead of passing cars) */
  rain: boolean;
  advancedWeather: boolean;
  /** Hide the room's controller-hint footer. */
  hideFooter: boolean;
  /** with lightning and thunder (a storm), or just the rain */
  lightning: boolean;
  /** the sky when it isn't raining: an ordinary clear night (cars pass), snow, a starry night, or the aurora */
  sky: "clear" | "snow" | "stars" | "aurora";
  /** the day ringed on the wall calendar (its weather is the room's weather); 0 if none yet */
  calDay: number;
  /** how many of your most recent games get a tape (6..56) */
  tapes: number;
}

export const DEFAULT_CABLE = "https://spelunkr.tv/";
export const DEFAULTS: Settings = {
  replaceHome: true, sounds: true, tapeSounds: true, volume: 70, weatherVolume: 70, tvVolume: 70, cableUrl: DEFAULT_CABLE, cable: true, crt: true, lamp: true, ps2: true, pixels: false, smooth: true, tapes: 48, covers: "clamshell", labels: {}, pens: {}, rain: false, advancedWeather: true, hideFooter: false, lightning: true, sky: "clear", calDay: 0, penFont: 0, remoteOnly: false, focusGlow: false, heldLight: false, focusPulse: false, roomLight: false, portrait: false, pixelCovers: true, boomVol: 6, boomTrack: -1,
};

export const MIX_ROWS = [
  { key: "volume", label: "ROOM", max: 100 },
  { key: "weatherVolume", label: "WEATHER", max: 100 },
  { key: "tvVolume", label: "TV / VCR", max: 100 },
  { key: "boomVol", label: "BOOMBOX", max: 10 },
] as const;
export type AudioMix = Pick<Settings, (typeof MIX_ROWS)[number]["key"]>;

export const CASSETTE_TOGGLES = [
  { key: "advancedWeather", label: "ADVANCED WEATHER EFFECTS" },
  { key: "hideFooter", label: "HIDE FOOTER" },
  { key: "tapeSounds", label: "CASSETTE AND CASE SOUNDS" },
] as const;
export type CassetteSettings = AudioMix & Pick<Settings, (typeof CASSETTE_TOGGLES)[number]["key"]>;

export function readCassetteSettings(data: unknown): CassetteSettings {
  const saved = data && typeof data === "object" ? data as Partial<CassetteSettings> : {};
  const mix: AudioMix = { volume: DEFAULTS.volume, weatherVolume: DEFAULTS.weatherVolume, tvVolume: DEFAULTS.tvVolume, boomVol: DEFAULTS.boomVol };
  for (const { key, max } of MIX_ROWS) {
    const value = saved[key];
    if (typeof value === "number" && Number.isFinite(value)) mix[key] = Math.min(max, Math.max(0, Math.round(value)));
  }
  return { ...mix, advancedWeather: saved.advancedWeather !== false, hideFooter: saved.hideFooter === true, tapeSounds: saved.tapeSounds !== false };
}

let current: Settings = { ...DEFAULTS, smooth: false };
const listeners = new Set<(settings: Settings) => void>();

export const getSettings = () => current;

export function updateSettings(patch: Partial<Settings>) {
  if (Object.entries(patch).every(([key,value]) => current[key as keyof Settings] === value)) return;
  current = { ...current, ...patch };
  listeners.forEach((l) => l(current));

}

export function onSettings(f: (s: Settings) => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

// ───────────── the weather, as one choice ─────────────
export type Weather = "clear" | "rain" | "storm" | "snow" | "stars" | "aurora";
export const WEATHERS: Weather[] = ["clear", "rain", "storm", "snow", "stars", "aurora"];
export const WEATHER_NAMES: Record<Weather, string> = { clear: "CLEAR NIGHT", rain: "RAIN", storm: "STORM", snow: "SNOW", stars: "STARRY NIGHT", aurora: "AURORA" };
/** which weather the settings describe */
export function weatherOf(s: Settings): Weather {
  if (s.rain) return s.lightning !== false ? "storm" : "rain";
  return s.sky && s.sky !== "clear" ? s.sky : "clear";
}
/** the settings for a weather */
export function weatherPatch(w: Weather): Partial<Settings> {
  return { rain: w === "rain" || w === "storm", lightning: w === "storm", sky: w === "snow" || w === "stars" || w === "aurora" ? w : "clear" };
}
