"""Capture only the HTTPS Spelunkr page opened by the Retrovision TV."""
import asyncio
import base64
import json
import logging
import os
import re
import struct
import time
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request
from theme_network import urlopen

HOST = "127.0.0.1"
PORT = 8080
FPS = 20
IDLE_TIMEOUT = 3
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,63}")
TOKEN = re.compile(r"[0-9a-f]{32}")
CHANNELS = "https://spelunkr.tv/broadcast/lineup.json"

# Only the active media fills the capture. The page's player still owns live timing.
PLAYER = r"""
((token, channel, level, paused, mode, meter) => {
  if (location.origin !== "https://spelunkr.tv" ||
      location.pathname !== "/" + channel ||
      new URLSearchParams(location.search).get("retrovision") !== token) return null;
  const id = "retrovision-picture";
  let style = document.getElementById(id);
  if (!style) {
    style = document.createElement("style");
    style.id = id;
    (document.head || document.documentElement).append(style);
  }
  const css = "html,body{background:#000!important;overflow:hidden!important}" +
    "body *{visibility:hidden!important}" +
    (mode === "glass" ?
      "body::after{content:''!important;position:fixed;inset:0;pointer-events:none;z-index:2147483647;" +
      "background:repeating-linear-gradient(rgba(0,0,0,.2) 0 1px,transparent 1px 3px)," +
      "radial-gradient(ellipse,transparent 55%,rgba(0,0,0,.48))}" : "") +
    "#retrovision-volume,#retrovision-volume *{visibility:visible!important}" +
    "video[data-retrovision-picture]{visibility:visible!important;position:fixed!important;" +
    "inset:0!important;width:100vw!important;height:100vh!important;margin:0!important;" +
    "padding:0!important;border:0!important;border-radius:0!important;transform:none!important;" +
    "max-width:none!important;max-height:none!important;background:#000!important;" +
    "z-index:2147483647!important;object-fit:" + (mode === "fullscreen" ? "contain" : "cover") + "!important}";
  if (style.textContent !== css) style.textContent = css;
  let hud = document.getElementById("retrovision-volume");
  if (meter >= 0) {
    if (!hud) {
      hud = document.createElement("aside");
      hud.id = "retrovision-volume";
      Object.assign(hud.style, {position:"fixed", bottom:"9%", left:"50%", transform:"translateX(-50%)",
        zIndex:"2147483647", background:"#120d2ae8", color:"#ffe7ad", padding:"2vmin 3vmin",
        font:"bold min(4vmin,24px) monospace", whiteSpace:"nowrap", pointerEvents:"none"});
      document.body.append(hud);
    }
    hud.textContent = "🔊  " + "▰".repeat(Math.ceil(meter/10)) + "▱".repeat(10-Math.ceil(meter/10)) + "  " + meter + "%";
  } else hud?.remove();
  const videos = [...document.querySelectorAll("video")];
  const ready = videos.filter(v => v.readyState >= 2 && v.videoWidth && !v.error);
  const video = ready.find(v => !v.paused && v.classList.contains("bump-clip")) ||
    ready.find(v => !v.paused) || ready.find(v => !v.classList.contains("bump-clip"));
  // The main player may be paused before the first decoded frame. Waiting
  // for readyState 2 before asking it to play can leave it stuck at metadata.
  const main = video || videos.find(v => v.classList.contains("stage-video")) ||
    videos.find(v => !v.classList.contains("bump-clip") && (v.currentSrc || v.src));
  for (const v of videos) v.toggleAttribute("data-retrovision-picture", v === video);
  for (const m of document.querySelectorAll("audio,video")) {
    if (m.volume !== level) m.volume = level;
    if (paused) {
      m.muted = true;
      if (!m.paused) m.pause();
    } else if (m === main) {
      m.muted = level === 0;
    }
  }
  if (!paused && !main) {
    const button = [...document.querySelectorAll("button")].find(b =>
      /^(watch|tune in)$/i.test(b.textContent.trim()));
    if (button) button.click();
  }
  if (main && !paused && main.paused && !main.error && !main.dataset.retrovisionStarting) {
    main.dataset.retrovisionStarting = "1";
    main.play().catch(() => {}).finally(() => { delete main.dataset.retrovisionStarting; });
  }
  // Report only capabilities and a short failure category. Never send the
  // programme URL, cookies or the browser's raw error string to plugin logs.
  let diagnostics = {};
  if (main?.error) {
    const source = main.currentSrc || main.src || "";
    const reason = main.error.message || "";
    const http = performance.getEntriesByName(source).at(-1)?.responseStatus || 0;
    diagnostics = {
      mp4: /\.(mp4|m4v)(?:[?#]|$)/i.test(source),
      h264: !!main.canPlayType('video/mp4; codecs="avc1.42E01E"'),
      aac: !!main.canPlayType('audio/mp4; codecs="mp4a.40.2"'),
      network: main.networkState,
      http,
      failure: http >= 400 || /network|ERR_HTTP|ERR_CONNECTION|ERR_CERT/i.test(reason) ? "network" :
        /no supported streams|decoder|codec/i.test(reason) ? "decoder" :
        /format|demux/i.test(reason) ? "format" : "unknown"
    };
  }
  return {...diagnostics, ok: Boolean(video), playing: Boolean(video && !video.paused),
    ready: main?.readyState ?? -1, error: main?.error?.code ?? 0,
    t: video?.currentTime || 0, dur: Number.isFinite(video?.duration) ? video.duration : 0,
    title: document.title};
})
"""

STOP = r"""
((token, channel) => {
  if (location.origin !== "https://spelunkr.tv" || location.pathname !== "/" + channel ||
      new URLSearchParams(location.search).get("retrovision") !== token) return;
  for (const media of document.querySelectorAll("video,audio")) { media.muted = true; media.pause(); }
  document.getElementById("retrovision-picture")?.remove();
  document.getElementById("retrovision-volume")?.remove();
  document.querySelector("[data-retrovision-picture]")?.removeAttribute("data-retrovision-picture");
})
"""


def _targets():
    with urlopen(f"http://{HOST}:{PORT}/json", timeout=1) as response:
        return json.loads(response.read(1_000_000))


def _channel_page(token, channel):
    for target in _targets():
        u = urlsplit(target.get("url", ""))
        if (target.get("type"), u.scheme, u.netloc, u.path) != ("page", "https", "spelunkr.tv", "/" + channel):
            continue
        if parse_qs(u.query).get("retrovision") != [token]:
            continue
        path = urlsplit(target.get("webSocketDebuggerUrl", "")).path
        if re.fullmatch(r"/devtools/page/[A-Za-z0-9_-]+", path):
            return path
    return None


def _frame(payload: bytes) -> bytes:
    head = bytes([0x81])  # FIN, text
    n = len(payload)
    if n < 126:
        head += bytes([0x80 | n])
    elif n < 65536:
        head += bytes([0x80 | 126]) + struct.pack(">H", n)
    else:
        head += bytes([0x80 | 127]) + struct.pack(">Q", n)
    mask = os.urandom(4)
    return head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload))


async def _read_frame(reader):
    b0, b1 = await reader.readexactly(2)
    n = b1 & 0x7F
    if n == 126:
        n = struct.unpack(">H", await reader.readexactly(2))[0]
    elif n == 127:
        n = struct.unpack(">Q", await reader.readexactly(8))[0]
    if n > 2_000_000:
        raise ValueError("Oversized capture message")
    mask = await reader.readexactly(4) if b1 & 0x80 else None
    data = await reader.readexactly(n)
    if mask:
        data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
    return b0 & 0x0F, data



class _Connection:
    def __init__(self, reader, writer):
        self.reader, self.writer, self.mid = reader, writer, 0

    async def call(self, method, params=None):
        self.mid += 1
        self.writer.write(_frame(json.dumps({"id": self.mid, "method": method, "params": params or {}}).encode()))
        await self.writer.drain()
        message = bytearray()
        while True:
            op, payload = await asyncio.wait_for(_read_frame(self.reader), 2)
            if op == 8:
                raise ConnectionError("Capture page closed")
            if op not in (0, 1):
                continue
            message.extend(payload)
            if len(message) > 2_000_000:
                raise ValueError("Oversized capture message")
            try:
                reply = json.loads(message)
            except ValueError:
                continue
            message.clear()
            if reply.get("id") == self.mid:
                if "error" in reply:
                    raise RuntimeError(f"{method}: {reply['error'].get('message', 'capture command failed')}")
                return reply.get("result", {})


async def _open(path):
    reader, writer = await asyncio.wait_for(asyncio.open_connection(HOST, PORT), 1)
    try:
        key = base64.b64encode(os.urandom(16)).decode()
        writer.write((f"GET {path} HTTP/1.1\r\nHost: {HOST}:{PORT}\r\n"
                      f"Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\n"
                      "Sec-WebSocket-Version: 13\r\n\r\n").encode())
        await writer.drain()
        reply = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 1)
        if b" 101 " not in reply.split(b"\r\n", 1)[0]:
            raise ConnectionError("Capture connection unavailable")
        return _Connection(reader, writer)
    except BaseException:
        writer.close()
        raise


class _Signal:
    def __init__(self, token, channel):
        self.token, self.channel = token, channel
        self.glass = False
        self.mode, self.volume, self.paused, self.meter = "crt", 0, True, -1
        self.last_poll, self.seq = time.monotonic(), 0
        self.frame, self.status, self.task = None, None, None
        self.stage = "finding-view"

    async def run(self):
        browser = None
        active_mode, controls = None, None
        checked = retry_capture = 0.0
        try:
            while time.monotonic() - self.last_poll < IDLE_TIMEOUT:
                started = time.monotonic()
                if browser is None:
                    path = await asyncio.to_thread(_channel_page, self.token, self.channel)
                    self.stage = "connecting" if path else "view-not-found"
                    if not path:
                        await asyncio.sleep(.2)
                        continue
                    browser = await _open(path)
                if active_mode != self.mode:
                    self.stage = "setting-viewport"
                    active_mode = self.mode
                    self.frame = None
                    retry_capture = 0.0
                    try:
                        if active_mode == "crt":
                            await browser.call("Emulation.setDeviceMetricsOverride",
                                               {"width": 640, "height": 480, "deviceScaleFactor": 1, "mobile": False})
                        else:
                            await browser.call("Emulation.clearDeviceMetricsOverride")
                    except RuntimeError:
                        # Some Steam builds support playback but no emulated viewport.
                        if active_mode == "crt":
                            retry_capture = float("inf")
                # During a failed capture the browser itself sits on the TV.
                # Strip its overlay before each retry so the WebGL shader only
                # receives clean video and never a baked-in volume indicator.
                direct = active_mode == "crt" and started < retry_capture
                surface = "glass" if direct and self.glass else active_mode
                meter = self.meter if direct or active_mode == "fullscreen" else -1
                request = (self.volume, self.paused, surface, meter)
                if request != controls or started - checked >= .2:
                    controls = request
                    checked = started
                    args = [self.token, self.channel, *request]
                    self.stage = "checking-player"
                    reply = await browser.call("Runtime.evaluate", {
                        "expression": f"{PLAYER}(...{json.dumps(args)})", "returnByValue": True, "userGesture": True,
                    })
                    self.status = reply.get("result", {}).get("value")
                    if self.status is None:
                        self.stage = "player-error" if "exceptionDetails" in reply else "channel-mismatch"
                        break
                    self.stage = "player-ready" if self.status.get("ok") else (
                        "media-error" if self.status.get("error") else "buffering")
                    if not self.status.get("ok"):
                        self.frame = None
                if active_mode == "crt" and self.status and self.status.get("ok") and (not self.paused or not self.frame):
                    # A failed readback must not stop the working player. Keep it
                    # alive for direct display on the TV while we retry capture.
                    if started < retry_capture:
                        self.stage = "capture-unavailable"
                    else:
                        self.stage = "capturing"
                        try:
                            reply = await browser.call("Page.captureScreenshot", {
                                "format": "jpeg", "quality": 61, "captureBeyondViewport": False})
                            if reply.get("data"):
                                self.frame = reply["data"]
                                self.seq += 1
                                self.stage = "streaming"
                        except (RuntimeError, asyncio.TimeoutError):
                            retry_capture = time.monotonic() + 10
                            self.stage = "capture-unavailable"
                await asyncio.sleep(max(0, (.2 if self.paused or active_mode == "fullscreen" or started < retry_capture else 1/FPS)
                                        - (time.monotonic() - started)))
        except (ConnectionError, OSError, ValueError, asyncio.TimeoutError, RuntimeError) as exc:
            self.stage = f"{self.stage}-{type(exc).__name__}"
            logging.getLogger(__name__).debug("Retrovision signal ended", exc_info=True)
        finally:
            self.frame = None
            self.status = None
            if browser:
                try:
                    await asyncio.wait_for(browser.call("Runtime.evaluate", {
                        "expression": f"{STOP}(...{json.dumps([self.token, self.channel])})",
                    }), .4)
                    await asyncio.wait_for(browser.call("Emulation.clearDeviceMetricsOverride"), .4)
                except (ConnectionError, OSError, ValueError, asyncio.TimeoutError, RuntimeError):
                    pass
                finally:
                    browser.writer.close()


_signal = None
_lock = asyncio.Lock()


async def _stop():
    global _signal
    prior, _signal = _signal, None
    if prior and prior.task and not prior.task.done():
        prior.task.cancel()
        try:
            await prior.task
        except asyncio.CancelledError:
            pass


async def stop(token=None):
    async with _lock:
        if token is None or (_signal and token == _signal.token):
            await _stop()


async def heartbeat(token, channel, mode, volume, paused, since, meter):
    global _signal
    if not isinstance(token, str) or not TOKEN.fullmatch(token) or not isinstance(channel, str) or not ID.fullmatch(channel):
        return None
    if mode not in ("crt", "glass", "fullscreen") or not isinstance(volume, int) or not isinstance(since, int) or not isinstance(meter, int):
        return None
    async with _lock:
        if not _signal or (_signal.token, _signal.channel) != (token, channel):
            await _stop()
            _signal = _Signal(token, channel)
        signal = _signal
        signal.last_poll = time.monotonic()
        signal.glass = mode == "glass"
        signal.mode = "crt" if signal.glass else mode
        signal.volume, signal.paused = min(100, max(0, volume)) / 100, bool(paused)
        signal.meter = min(100, max(-1, meter))
        if not signal.task or signal.task.done():
            signal.task = asyncio.create_task(signal.run())
        return {"seq": signal.seq, "data": signal.frame if signal.seq > since and signal.mode == "crt" else None,
                "status": signal.status, "stage": signal.stage}


def _lineup():
    request = Request(CHANNELS, headers={"User-Agent": "ThemeHub/1.0 (Retrovision; Steam Deck)",
                                        "Accept": "application/json"})
    with urlopen(request, timeout=8) as response:
        channels = json.loads(response.read(1_000_000)).get("channels", [])
    return [{"id": c["id"], "name": c.get("name", c["id"]), "dial": c.get("dial")}
            for c in channels if isinstance(c, dict) and isinstance(c.get("id"), str) and ID.fullmatch(c["id"])]


async def lineup():
    try:
        return await asyncio.to_thread(_lineup)
    except (OSError, ValueError):
        return []
