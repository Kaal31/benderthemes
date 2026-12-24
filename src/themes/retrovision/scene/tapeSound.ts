import { getAudio } from "../host";
import { getSettings } from "../settings";
import { TAPE_OGG, tapeCues } from "./tapeRecordings";

const recordings = new WeakMap<AudioContext, Promise<AudioBuffer>>();

function loadRecordings(context: AudioContext): Promise<AudioBuffer> {
  const cached = recordings.get(context);
  if (cached) return cached;

  const bytes = Uint8Array.from(atob(TAPE_OGG), (character) => character.charCodeAt(0));
  const buffer = context.decodeAudioData(bytes.buffer);
  recordings.set(context, buffer);
  return buffer;
}

export class TapeSound {
  private active = new Set<AudioBufferSourceNode>();
  private disposed = false;

  play(cue: keyof typeof tapeCues, level: "volume" | "tvVolume", delay = 0) {
    const settings = getSettings();
    const isTapeCue = cue !== "dial";
    if (this.disposed || !settings.sounds || (isTapeCue && !settings.tapeSounds) || settings[level] <= 0) return;
    const context = getAudio();
    if (!context) return;
    const when = context.currentTime + delay;
    const [offset, duration] = tapeCues[cue];

    void loadRecordings(context).then((buffer) => {
      const currentSettings = getSettings();
      if (this.disposed || !currentSettings.sounds || (isTapeCue && !currentSettings.tapeSounds) || currentSettings[level] <= 0) return;
      if (context.currentTime - when > .12) return;

      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = currentSettings[level] / 100;
      source.connect(gain).connect(context.destination);
      this.active.add(source);
      source.onended = () => {
        this.active.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start(Math.max(context.currentTime, when), offset, duration);
    }).catch(() => {});
  }

  dispose() {
    this.disposed = true;
    for (const source of this.active) source.stop();
    this.active.clear();
  }
}
