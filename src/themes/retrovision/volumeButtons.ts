type Registration = { unregister(): void };
type Devices = {
  activeOutputDeviceId: number;
  vecDevices: { id: number; flOutputVolume: number; bHasOutput?: boolean; bIsDefaultOutputDevice?: boolean }[];
};
type DeckAudio = {
  GetDevices?(): Promise<Devices>;
  RegisterForVolumeButtonPressed?(callback: (up: boolean) => void): Registration;
  RegisterForDeviceVolumeChanged?(callback: (id: number, type: number, volume: number) => void): Registration;
};

type Options = {
  readSystem?: (previous: number | null) => Promise<number | null>;
  log?: (event: string) => void;
};

// Device changes and button presses are independent in Steam. Desktop sessions
// and external controls can report the former without ever emitting the latter.
export function listenForOutputVolume(api: DeckAudio | undefined, show: (value: number) => void,
  doc: Document, {readSystem, log}: Options = {}) {
  let active = true;
  let output: number | undefined;
  let level: number | undefined;
  let revision = 0;
  let reading = false;
  let pressAt = -Infinity;
  let lastLog = -Infinity;
  let source = "";
  let poll: ReturnType<typeof setTimeout> | undefined;
  let restore: ReturnType<typeof setTimeout> | undefined;
  let popin: HTMLStyleElement | undefined;
  let press: Registration | undefined;
  let change: Registration | undefined;

  const update = (next: number, via: string, force = false) => {
    if (!active || !Number.isFinite(next)) return;
    const value = Math.max(0, Math.min(100, Math.round(next)));
    const previous = level;
    level = value;
    // Learn the initial level silently. Never display a microphone or app volume.
    if (doc.hidden || (!force && (previous === undefined || value === previous))) return;
    show(value);
    if (performance.now() - lastLog > 3000) {
      log?.("meter shown via=" + via);
      lastLog = performance.now();
    }
    // Only suppress Steam's own pop-in while the foreground TV shows a reading.
    if (!popin?.isConnected) {
      popin = doc.createElement("style");
      popin.textContent = '.WcupY86KdX0-,[class*="volumeindicator_VolumePopin_"],[class*="volumeindicator_VolumeIndicatorContainer_"]{visibility:hidden!important}';
      doc.head?.append(popin);
    }
    clearTimeout(restore);
    restore = setTimeout(() => popin?.remove(), 1700);
  };
  const useSource = (next: string) => {
    if (next === source) return;
    source = next;
    level = undefined;
    log?.("source=" + source);
  };
  const schedule = (delay: number) => {
    clearTimeout(poll);
    if (active && !doc.hidden) poll = setTimeout(read, delay);
  };
  async function read() {
    if (!active || doc.hidden || reading) return;
    reading = true;
    const before = revision;
    let delay = 800;
    try {
      let devices: Devices | undefined;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        if (api?.GetDevices) devices = await Promise.race([
          api.GetDevices(),
          new Promise<undefined>(resolve => { timeout = setTimeout(() => resolve(undefined), 1200); }),
        ]);
      } catch { /* Desktop mode may lack Steam Audio. */ }
      finally { clearTimeout(timeout); }
      if (!active || before !== revision) return;
      const device = devices?.vecDevices?.find(item => item.bHasOutput !== false && item.id === devices.activeOutputDeviceId) ??
        devices?.vecDevices?.find(item => item.bHasOutput !== false && item.bIsDefaultOutputDevice);
      if (device && Number.isFinite(device.flOutputVolume)) {
        useSource("steam");
        if (output !== device.id) level = undefined;
        output = device.id;
        update(device.flOutputVolume * 100, "steam-read", performance.now()-pressAt < 650);
        return;
      }
      output = undefined;
      const value = await readSystem?.(source === "system" ? level ?? null : null);
      if (!active || before !== revision) return;
      if (typeof value === "number" && Number.isFinite(value)) {
        useSource("system");
        update(value, "system", performance.now()-pressAt < 650);
        delay = 350;
      } else {
        useSource("unavailable");
        delay = 5000;
      }
    } catch {
      if (active) useSource("unavailable");
      delay = 5000;
    } finally {
      reading = false;
      schedule(delay);
    }
  }
  const button = () => {
    if (!active || doc.hidden) return;
    pressAt = performance.now();
    // Holding a button must not indefinitely postpone the first read.
    if (!reading) schedule(0);
  };
  const visibility = () => {
    clearTimeout(poll);
    level = undefined;
    pressAt = -Infinity;
    ++revision;
    if (doc.hidden) popin?.remove();
    else schedule(0);
  };
  try { press = api?.RegisterForVolumeButtonPressed?.(button); } catch { /* optional */ }
  try {
    change = api?.RegisterForDeviceVolumeChanged?.((id, type, volume) => {
      if (!active || doc.hidden || type !== 1 || !Number.isFinite(volume)) return;
      if (id !== output) { if (!reading) schedule(50); return; }
      ++revision;
      update(volume * 100, "steam-event", true);
    });
  } catch { /* snapshots still work */ }
  log?.("listen devices=" + !!api?.GetDevices + " buttons=" + !!press + " changes=" + !!change);
  doc.addEventListener("visibilitychange", visibility);
  void read();
  return () => {
    active = false;
    clearTimeout(poll);
    clearTimeout(restore);
    popin?.remove();
    doc.removeEventListener("visibilitychange", visibility);
    press?.unregister?.();
    change?.unregister?.();
  };
}
