import { callable } from "@decky/api";
// spelunkr.tv's channels. Each one is its own page (spelunkr.tv/<id>), and the site publishes its lineup at
// spelunkr.tv/broadcast/lineup.json; main.py fetches that (on the Deck, so no cross-site rules apply) and the room caches it.
// If it can't, the TV still has today's channels to pick from.


export interface Channel { id: string; name: string; dial?: number | string }
const dial = (c: Channel, fallback: number) =>
  Number.isSafeInteger(Number(c.dial)) && Number(c.dial) > 0 ? Number(c.dial) : fallback;

const FALLBACK = [
  "holiday-spirit", "saturday-morning", "primetime", "syndicate", "late-nite-local", "happy-trees", "computer-chronicles",
  "open-mic", "library-card", "nature-preserve", "unpaid-programming", "radio-active-tv", "orange-soda", "latchkey-tv",
  "kersplat", "final-frontier", "rocket-punch", "ovatv", "toonertia", "late-nite-swimclub", "warp-zone", "homeroom",
  "mandatory-viewing", "fallout-shelter", "dusty-trails", "gumshoe", "it-came-from", "daily-dread", "graveyard-shift",
  "ray-gun", "signpost", "robot-roll-call", "waku-waku", "henshin", "come-on-down", "rubber-hose", "meddling-kids",
  "suplex", "vacation-slides",
].map((id) => ({ id, name: id.replace(/-/g, " ").toUpperCase() }));



const getChannels = callable<[], Channel[]>("retrovision_channels");

let lineup: Channel[] | null = null;
let loading: Promise<Channel[]> | null = null;
let last = "";

async function load(): Promise<Channel[]> {
  if (lineup) return lineup;
  if (!loading) {
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<Channel[]>(resolve => {
      timer = setTimeout(() => resolve(FALLBACK), 6000);
    });
    loading = Promise.race([getChannels(),timeout])
      .finally(() => clearTimeout(timer))
      .then((r) => (Array.isArray(r) && r.length ? r.filter((c) => c && /^[a-z0-9-]+$/.test(c.id)) : FALLBACK))
      .catch(() => FALLBACK)
      .then((l) => (lineup = l.length ? l : FALLBACK));
  }
  return loading;
}

/** a random channel (never the one just shown), with its number on the dial */
export async function randomChannel(): Promise<Channel & { url: string; number: number }> {
  const all = await load();
  const pool = all.length > 1 ? all.filter((c) => c.id !== last) : all;
  const c = pool[Math.floor(Math.random() * pool.length)];
  last = c.id;
  return { ...c, url: `https://spelunkr.tv/${c.id}`, number: dial(c, all.indexOf(c) + 2) };
}

/** the next (dir 1) or previous (dir -1) channel in the lineup, from the one that's on */
export async function stepChannel(dir: 1 | -1): Promise<Channel & { url: string; number: number }> {
  const all = await load();
  const i = Math.max(0, all.findIndex((c) => c.id === last));
  const c = all[(i + dir + all.length) % all.length];
  last = c.id;
  return { ...c, url: `https://spelunkr.tv/${c.id}`, number: dial(c, all.indexOf(c) + 2) };
}

/** the default address (spelunkr's front page) means "spelunkr, any channel" */
export const isSpelunkrHome = (url: string) => /^https?:\/\/(www\.)?spelunkr\.tv\/?$/.test(url.trim());

export interface CableStatus {
  ready?: number; error?: number; ok: boolean; playing: boolean; t: number; dur: number; title: string;
  mp4?: boolean; h264?: boolean; aac?: boolean; network?: number; http?: number;
  failure?: "network" | "decoder" | "format" | "unknown";
}
export interface SignalFrame { stage?: string; seq: number; data: string | null; status: CableStatus | null }
type SignalMode = "crt" | "glass" | "fullscreen";
const signalRaw = callable<[string, string, SignalMode, number, boolean, number, number], SignalFrame | null>("retrovision_signal");
const stopRaw = callable<[string], void>("retrovision_stop");

export const signalFrame = (token: string, channel: string, mode: SignalMode, level: number, paused: boolean, since: number, meter: number) =>
  signalRaw(token, channel, mode, Math.round(level), paused, since, Math.round(meter)).catch(() => null);
export const stopSignal = (token: string) => stopRaw(token).catch(() => {});
