type Registration = { unregister(): void };
type Devices = { activeOutputDeviceId: number; vecDevices: { id: number; flOutputVolume: number }[] };
type DeckAudio = {
  GetDevices(): Promise<Devices>;
  RegisterForVolumeButtonPressed(callback: (up: boolean) => void): Registration;
  RegisterForDeviceVolumeChanged?(callback: (id: number, type: number, volume: number) => void): Registration;
};

export function listenForOutputVolume(api: DeckAudio | undefined, show: (value: number) => void) {
  if (!api?.RegisterForVolumeButtonPressed || !api.GetDevices) return () => {};
  let active = true;
  let output: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pressAt = -Infinity;
  const display = (volume: number) => {
    if (active && Number.isFinite(volume)) show(Math.round(Math.max(0, Math.min(1, volume)) * 100));
  };
  let press: Registration | undefined;
  let change: Registration | undefined;
  try {
    press = api.RegisterForVolumeButtonPressed(() => {
      pressAt = performance.now();
      clearTimeout(timer);
      timer = setTimeout(() => {
        void api.GetDevices().then(devices => {
          output = devices.activeOutputDeviceId;
          const device = devices.vecDevices.find(item => item.id === output);
          if (device) display(device.flOutputVolume);
        }).catch(() => {});
      }, 90);
    });
    change = api.RegisterForDeviceVolumeChanged?.((id, type, volume) => {
      if (type === 1 && id === output && performance.now() - pressAt < 600) display(volume);
    });
  } catch {
    // Older clients may expose only the button callback.
  }
  return () => {
    active = false;
    clearTimeout(timer);
    press?.unregister();
    change?.unregister();
  };
}
