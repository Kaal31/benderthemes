import type { Game as SteamGame } from "../../library";
import { loadMusic } from "../../musicPlayer";
import type { Track } from "./scene/binder";
import { getSettings } from "./settings";

export interface Game {
  appid: number;
  gameid: string;
  name: string;
  last: number;
  mins: number;
  installed: boolean;
  nonSteam: boolean;
  /** Steam Deck compatibility: 3 verified, 2 playable, 1 unsupported, 0 unknown */
  deck: number;
  portrait: string[];
  landscape: string[];
  hero: string[];
  logo: string[];
}

export function adaptGame(g: SteamGame): Game {
  return { ...g.art, appid: g.appid, gameid: g.gameid, name: g.name, last: g.lastPlayed,
    mins: g.playtime, installed: g.installed, nonSteam: g.shortcut,
    deck: g.overview?.steam_deck_compat_category ?? 0 };
}

const G = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
const SOUNDS: Record<string, string> = {
  move: "deck_ui_navigation.wav", end: "deck_ui_bumper_end_02.wav", select: "deck_ui_default_activation.wav", open: "deck_ui_into_game_detail.wav",
  back: "deck_ui_out_of_game_detail.wav", tab: "deck_ui_tab_transition_01.wav", menu: "deck_ui_show_modal.wav", close: "deck_ui_hide_modal.wav",
  toast: "deck_ui_toast.wav", slider: "deck_ui_slider_up.wav", launch: "deck_ui_launch_game.wav",
};
let audioCtx: AudioContext | null = null;
const bufs = new Map<string, Promise<AudioBuffer | null>>();
export function getAudio(): AudioContext | null {
  try {
    if (!audioCtx) audioCtx = new (G.AudioContext ?? G.webkitAudioContext)();
    if (audioCtx!.state === "suspended") audioCtx!.resume().catch(() => {});
    return audioCtx;
  } catch {
    return null;
  }
}
export function loadBuffer(url: string): Promise<AudioBuffer | null> {
  let p = bufs.get(url);
  if (!p) {
    p = (async () => {
      const c = getAudio();
      if (!c) return null;
      const r = await fetch(url);
      if (!r.ok) return null;
      return await c.decodeAudioData(await r.arrayBuffer()).catch(() => null);
    })().catch(() => null);
    bufs.set(url, p);
  }
  return p;
}
export function uiSound(kind: string, gain = 0.8) {
  const s = getSettings();
  if (!s.sounds) return;
  const file = SOUNDS[kind];
  if (!file) return;
  const url = `https://steamloopback.host/sounds/${file}`;
  loadBuffer(url).then((b) => {
    const c = getAudio();
    if (!b || !c) return;
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = gain * (s.volume / 100);
    src.buffer = b;
    src.connect(g).connect(c.destination);
    src.start();
  });
}


export interface Download { appid: number; name: string; state: "downloading" | "paused" | "queued" | "done"; done: number; total: number; rate: number }
export function watchDownloads(cb: (list: Download[]) => void) { cb([]); return () => {}; }
export async function musicList(): Promise<Track[]> {
  const albums = await loadMusic();
  return albums.flatMap(album => album.tracks.map(track => ({
    title: track.title, artist: album.artist ?? "", album: album.name, folder: album.name, url: track.url,
  }))).map((track, id) => ({ ...track, id }));
}
export function demoTrack(_id: number): string { return ""; }
