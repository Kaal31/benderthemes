// The cable channel (spelunkr.tv by default) in Steam's own browser view. spelunkr.tv refuses to be framed
// (X-Frame-Options SAMEORIGIN), so it can't be an iframe in the room: Steam's browser view is a real browser laid over
// the client at a rectangle we set. The world keeps that rectangle on the TV glass while the camera rests facing it,
// hides it while anything moves or covers the glass, and unloads it (sound and all) when a tape goes in.
import { Router } from "@decky/ui";



declare const SteamClient: any;

export interface Rect { x: number; y: number; w: number; h: number }

// Steam can defer H.264 activation until the first Steam broadcast. Request
// its own decoder once per plugin session, only after an MP4 playback failure.
let decoderRequested = false;

export class Cable {
  requestH264(): string {
    if (decoderRequested) return "already-requested";
    if (typeof SteamClient === "undefined") return "unavailable";
    decoderRequested = true;
    try {
      if (typeof SteamClient.RemotePlay?.UnlockH264 === "function") {
        SteamClient.RemotePlay.UnlockH264();
        return "remote-play";
      }
    } catch { /* older clients expose only the Steam URL handler */ }
    try {
      if (typeof SteamClient.URL?.ExecuteSteamURL === "function") {
        SteamClient.URL.ExecuteSteamURL("steam://unlockh264");
        return "steam-url";
      }
    } catch { return "failed"; }
    return "unavailable";
  }

  private view: any = null;
  private holder: any = null;
  private loadedUrl = "";
  private shown = false;
  readonly token = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
  private last = "";

  /** false in a plain browser (the preview) or when Steam won't make a view */
  available = false;
  error = "";

  constructor(private win: Window, enabled: boolean) {
    this.available = enabled && this.create();
  }

  private create(): boolean {
    // Steam's main gamepad window can make a browser view owned by it…
    try {
      const inst: any = (Router as any)?.WindowStore?.GamepadUIMainWindowInstance;
      const made = inst?.CreateBrowserView?.("retrovision-cable");
      const bv = made?.m_browserView ?? made?.browserView ?? made?.GetBrowser?.() ?? made;
      if (bv && typeof bv.SetBounds === "function") {
        this.holder = made;
        this.view = bv;
        return true;
      }
    } catch (e) {
      this.error = String(e);
    }
    // …or SteamClient can make one directly
    try {
      const bv = SteamClient?.BrowserView?.Create?.({ strUserAgentIdentifier: "Valve Steam Gamepad" });
      if (bv && typeof bv.SetBounds === "function") {
        this.view = bv;
        return true;
      }
    } catch (e) {
      this.error = String(e);
    }
    return false;
  }

  /** load (or keep) the channel page; `again` loads it even if it's the address already on (the INTERNET tape's Go) */
  tune(url: string, again = false) {
    if (!this.view) return;
    if (this.loadedUrl === url && !again) return;
    try {
      const page = new URL(url);
      if (page.origin !== "https://spelunkr.tv" || !/^\/[a-z0-9][a-z0-9-]{0,63}$/.test(page.pathname)) return this.off();
      page.searchParams.set("retrovision", this.token);
      this.view.LoadURL(page.href);
      this.loadedUrl = url;
      // the page may start with sound only after a user gesture: tell it the viewer has interacted
      for (const ms of [800, 2000, 4000]) setTimeout(() => this.activate(), ms);
    } catch (e) {
      this.error = String(e);
    }
  }

  refreshPlacement() {
    this.last = "";
  }

  reopen(url: string) {
    this.dispose();
    this.available = this.create();
    if (this.available) this.tune(url);
  }

  activate() {
    try {
      this.view?.NotifyUserActivation?.();
    } catch {
      /* not in this Steam */
    }
  }

  /** the address on now (empty when off) */
  get url() {
    return this.tuned ? this.loadedUrl : "";
  }

  /** stop the channel completely: no picture, no sound */
  off() {
    if (!this.view) return;
    this.place(null);
    if (this.loadedUrl === "about:blank") return;
    this.loadedUrl = "about:blank";
    try {
      this.view.LoadURL("about:blank");
    } catch {
      /* ignore */
    }
  }

  get tuned() {
    return !!this.loadedUrl && this.loadedUrl !== "about:blank";
  }

  /**
   * Put the page over this rectangle (CSS pixels of our window), or hide it. The view Steam's own Deck window makes
   * is placed in that window's page units, as Steam's UI places its own (scaling by the pixel density put the page too
   * far right and down, and too big, on a Deck); the bare SteamClient view takes device pixels.
   */
  place(r: Rect | null, focus = false) {
    if (!this.view) return;
    const dpr = this.holder ? 1 : this.win.devicePixelRatio || 1;
    const key = r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)},${focus},${dpr}` : "off";
    if (key === this.last) return;
    try {
      if (r) {
        this.view.SetBounds(Math.round(r.x * dpr), Math.round(r.y * dpr), Math.round(r.w * dpr), Math.round(r.h * dpr));
        this.view.SetVisible(true);
        this.shown = true;
        this.view.SetFocus?.(focus);
      } else if (this.shown) {
        this.view.SetFocus?.(false);
        this.view.SetVisible(false);
        // and out of the way too: on some Steam versions hiding it didn't take, and the page stayed where the TV had
        // been a moment ago (in a corner of the screen once the view had moved on)
        this.view.SetBounds(-4000, -4000, 8, 8);
        this.shown = false;
      }
      this.last = key;
    } catch (e) {
      this.error = String(e);
    }
  }

  dispose() {
    try {
      this.place(null);
      this.view?.LoadURL?.("about:blank");
    } catch {
      /* ignore */
    }
    try {
      if (this.holder?.Destroy) this.holder.Destroy();
      else SteamClient?.BrowserView?.Destroy?.(this.view);
    } catch {
      /* ignore */
    }
    this.view = null;
    this.holder = null;
    this.loadedUrl = "";
    this.shown = false;
    this.refreshPlacement();
  }
}
