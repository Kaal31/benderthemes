type Registration = { unregister(): void };
type Devices = { activeOutputDeviceId: number; vecDevices: { id: number; flOutputVolume: number }[] };
type DeckAudio = {
  GetDevices(): Promise<Devices>;
  RegisterForVolumeButtonPressed(callback: (up: boolean) => void): Registration;
  RegisterForDeviceVolumeChanged?(callback: (id: number, type: number, volume: number) => void): Registration;
};

// Steam still owns the hardware volume. Only cover its pop-in while we have
// a valid reading and a foreground TV. Keep the QAM and its sliders untouched.
export function listenForOutputVolume(api: DeckAudio | undefined, show: (value: number) => void, doc: Document) {
  if (!api?.RegisterForVolumeButtonPressed || !api.GetDevices) return () => {};
  let active = true;
  let output: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let restore: ReturnType<typeof setTimeout> | undefined;
  let pressAt = -Infinity, revision = 0;
  let popin: HTMLStyleElement | undefined;
  const display = (volume: number) => {
    if (!active || doc.hidden || !Number.isFinite(volume)) return;
    show(Math.round(Math.max(0, Math.min(1, volume)) * 100));
    if (!popin?.isConnected) {
      popin = doc.createElement("style");
      // SteamUI's VolumePopin root in the current and legacy clients.
      popin.textContent = '.WcupY86KdX0-,[class*="volumeindicator_VolumePopin_"],[class*="volumeindicator_VolumeIndicatorContainer_"]{visibility:hidden!important}';
      doc.head?.append(popin);
    }
    clearTimeout(restore);
    restore = setTimeout(() => popin?.remove(), 1700);
  };
  const read = async (initial = false) => {
    const id = ++revision;
    try {
      const devices = await api.GetDevices();
      if (!active || id !== revision) return;
      output = devices.activeOutputDeviceId;
      const device = devices.vecDevices.find(item => item.id === output);
      if (!initial && device && performance.now()-pressAt < 650) display(device.flOutputVolume);
    } catch { /* keep Steam's own indicator when there is no reading */ }
  };
  let press: Registration | undefined;
  let change: Registration | undefined;
  try {
    press = api.RegisterForVolumeButtonPressed(() => {
      if (!active || doc.hidden) return;
      pressAt = performance.now();
      // Throttle instead of deferring every read until a held button is released.
      if (timer === undefined) timer = setTimeout(() => { timer = undefined; void read(); }, 60);
    });
    void read(true);
    change = api.RegisterForDeviceVolumeChanged?.((id, type, volume) => {
      if (type === 1 && id === output && performance.now() - pressAt < 600) {
        ++revision;
        display(volume);
      }
    });
  } catch {
    // Older clients may expose only the button callback.
  }
  return () => {
    active = false;
    clearTimeout(timer);
    clearTimeout(restore);
    popin?.remove();
    press?.unregister?.();
    change?.unregister?.();
  };
}
