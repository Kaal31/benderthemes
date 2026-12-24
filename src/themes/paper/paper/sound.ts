// Soft paper foley from papercraft's paper-sound.js: every sound is a card flap synthesised from seeded noise.
// One quiet flap per gesture; never a sound for idle sway.
import { getSettings } from "../settings";
import { getSettings as getHubSettings } from "../../../settings";
import { PaperSound } from "./paper-sound.js";

let sfx: PaperSound | null = null;

function get(): PaperSound | null {
  const s = getSettings();
  const hub = getHubSettings();
  if (!s.sounds || !hub.sounds || !s.volume || !hub.sfxVolume) return null;
  if (!sfx) {
    try {
      // UI pace: presses come quicker than cards in a diorama, so the spacing between flaps is short
      sfx = new PaperSound({ spacing: 0.07, spacingJitter: 0.02, maxVoices: 4, volume: 1 });
    } catch {
      return null;
    }
  }
  try {
    sfx.unlock();
    sfx.chain?.master?.gain?.setTargetAtTime?.(1.71 * (s.volume / 100) * (hub.sfxVolume / 100), sfx.ctx!.currentTime, 0.02);
  } catch {
    return null;
  }
  return sfx;
}

export type Cue = "move" | "select" | "tab" | "back" | "drop";
export function warmSound(){get();}

/** A paper cue: move = a small card sliding, select = a card lifted, tab = a page tab flipped, back = laid down. */
export function cue(k: Cue, pan = 0) {
  const s = get();
  if (!s) return;
  try {
    if (k === "move") s.flap({ size: 0.22, up: true, pan });
    else if (k === "select") s.flap({ size: 0.55, up: true, pan });
    else if (k === "tab") s.flap({ size: 0.35, up: true, pan });
    else if (k === "back") s.flap({ size: 0.4, up: false, pan });
    else if (k === "drop") s.flap({ size: 0.3, up: false, pan });
  } catch {
    /* audio unavailable */
  }
}
