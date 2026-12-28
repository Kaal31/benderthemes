// The whole home: one Three.js scene (the bedroom), the TV's screen, the tape stacks and what the buttons do.
//
// Flow:  cable (spelunkr on the TV)  →  stack (D-pad over the tapes' spines)  →  inspect (the tape in your hands; turn it
// over)  →  insert (the cassette goes into the VCR, the channel stops)  →  preview (the tape plays: Play / Game Info /
// Eject)  →  launch.  B steps back at every stage; Y opens the TV's input menu; L1/R1 change the camera angle.
import * as THREE from "three";
import type { Game } from "../host";
import { demoTrack, Download, getAudio, musicList, uiSound, watchDownloads } from "../host";
import { TapeSound } from "./tapeSound";
import { rainSamples } from "./rainsynth";
import { SteadyLights, skipDarkLights } from "./lights";
import { Glow } from "./glow";
import { RAIN_OGG } from "./rainclip";
import { BOOM_GRID, BOOM_POS, BOOM_TURN, BoomAct, Boombox, buildDisc, paintDisc } from "./boombox";
import { Binder, Track } from "./binder";
import { heldBy, mergeStatic } from "./merge";
import { dz, pad, padDown, padTouch } from "../pad";
import { getSettings, onSettings, Settings, updateSettings, MIX_ROWS, CASSETTE_TOGGLES, WEATHER_NAMES, weatherOf, weatherPatch } from "../settings";
import { Cable, Rect } from "./cable";
import { CableStatus, signalFrame, stopSignal, isSpelunkrHome, randomChannel, stepChannel } from "./channels";
import { INPUTS, MENU, MIX_X, MIX_WIDTH, MIX_TOP, MIX_ROW_HEIGHT, SETUP_TOGGLE_TOP, SETUP_TOGGLE_HEIGHT, Osd, OsdState, TV_W, TV_H } from "./osd";
import { N64_ANGLE } from "./n64";
import type { CartridgeDisplay } from "../cartridge";
import { buildRoom, drawVcr, FILL_ORDER, ROOM, Room, SCREEN, SLOT, STACKS, tickClock } from "./room";
import { Calendar, DayWeather } from "./calendar";
import { MIRROR, Remote, RemoteAct } from "./remote";
import { HL3_GAME, HL3_ID, hl3Cover, hl3Shot } from "./hl3";
import { dressPosters } from "./posters";
import { applySnap, Ps2Post } from "./ps2";
import { buildInstruments, Instrument, tint } from "./instruments";
import { Keyboard, KB_SIZE } from "./keyboard";
import { CASSETTE, paintLabel, PALETTES, TAPE, Tape, TOOL_NAMES } from "./tapes";
import { canvas, ps2Texture, rng, texFrom } from "./tex";

import { DrawTool, segment } from "./ink";

export type State = "cable" | "stack" | "inspect" | "draw" | "typing" | "keyboard" | "calendar" | "boombox" | "binder" | "bed" | "inserting" | "preview" | "launching" | "ejecting" | "watch";
/** the parts of Steam a system tape opens */
export type SteamPage = "store" | "library" | "friends" | "downloads" | "screenshots" | "settings" | "power" | "trailers" | "internet";
const SYSTEM_TAPES: [SteamPage, string][] = [
  ["store", "STORE"], ["library", "LIBRARY"], ["friends", "FRIENDS"], ["downloads", "DOWNLOADS"],
  ["screenshots", "SCREENSHOTS"], ["settings", "SETTINGS"], ["power", "POWER"], ["trailers", "TRAILERS"], ["internet", "INTERNET"],
];

export type Btn = "up" | "down" | "left" | "right" | "a" | "b" | "x" | "y" | "l1" | "r1" | "l2" | "r2" | "menu";

export interface Hooks {
  games: () => Game[];
  launch: (g: Game) => void;
  details: (g: Game) => void;
  /** "cable" opens the channel that's on (its address in `url`) in Steam's web browser */
  nav: (to: SteamPage | "cable", url?: string) => void;
  /** a page tape is playing: show its page (the home's own, full screen); without this, Steam's page opens instead */
  page?: (p: SteamPage | null) => void;
  /** where the playing page goes on screen: the TV's glass, or the whole screen (null while it can't be placed) */
  onPageRect?: (q: { x: number; y: number }[] | null, full: boolean) => void;
  /** is our home what the user is looking at (no Steam menu or page over it)? */
  frontmost: () => boolean;
  onState: (s: State) => void;
  onReady?: () => void;
  onError?: (error:unknown) => void;
  onStage?: (stage:string) => void;
  onContext?: (status:string) => void;
  onFrameStall?: () => void;
  onPageVolume?: (level: number | undefined) => void;
  onSignal?: (message: string) => void;
  /** who's online (names, with what they're playing), for the FRIENDS tape's page */
  friends?: () => string[];
  /** the writing things went up in front of you, or back on the nightstand */
  onPens?: (out: boolean) => void;
  /** ask for a label's text (Steam's keyboard on the Deck); null if cancelled */
  askLabel?: (initial: string, instrument: string) => Promise<string | null>;
  /** what's being typed on the keyboard (null when not typing), for the terminal line on screen */
  onTyping?: (text: string | null, title: string) => void;
  /** typing into a page: the top of the keyboard on screen (the page is cut off above it), or null */
  onKbTop?: (y: number | null) => void;
  /** a remote button that works like a Deck button: the home routes it (to a playing page first), as for the Deck's own */
  button?: (b: string) => void;
  /** the remote came out of the drawer, or went back */
  onRemote?: (inHand: boolean) => void;
  /** a short hint for the legend bar (the utensil in front and its font), or empty */
  onHint?: (text: string) => void;
  /** the tape under the cursor changed (or none) */
  onFocus?: (g: Game | null) => void;
}

/** the hands a pen's typed labels are written in (the typewriter is the keyboard itself) */
export const FONTS = ["PRINT", "CAPITALS", "SCRAWL", "SLANTED", "ROUND"];

interface View { pos: THREE.Vector3; at: THREE.Vector3 }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PREVIEW_VIEW: View = { pos: V(0, 0.98, -0.8), at: V(0, 0.95, -1.5) };
const ANGLES: { name: string; v: View }[] = [
  { name: "FRONT", v: { pos: V(0, 0.86, -0.3), at: V(0, 0.7, -1.62) } },
  { name: "LEFT 45°", v: { pos: V(-0.95, 0.86, -0.55), at: V(0, 0.58, -1.6) } },
  { name: "RIGHT 45°", v: { pos: V(0.95, 0.86, -0.55), at: V(0, 0.58, -1.6) } },
  { name: "WIDE", v: { pos: V(0.55, 1.5, 1.95), at: V(0, 0.55, -1.3) } },
  { name: "HIGH", v: { pos: V(0, 1.75, -0.45), at: V(0, 0.45, -1.55) } },
  { name: "LOW", v: { pos: V(0.05, 0.3, -0.55), at: V(0, 0.62, -1.6) } },
  // over the nightstand: the lamp, the pens and the label maker, the clock, the drawers
  { name: "NIGHTSTAND", v: { pos: V(-0.72, 1.05, -0.95), at: V(-1.3, 0.4, -1.68) } },
  // down on the floor by the boombox (A takes you to its buttons)
  { name: "BOOMBOX", v: boomView(0.78, 0.42) },
  // across the room at the bed (A lies down on it)
  { name: "BED", v: { pos: V(0.15, 1.25, 0.35), at: V(1.7, 0.45, -0.95) } },
  { name: "TV CLOSE-UP", v: PREVIEW_VIEW },
  { name: N64_ANGLE, v: { pos: V(0.52, 0.39, -0.55), at: V(0.37, 0.057, -1.0) } },
];
/** lying down: first you sit on the bed's edge (facing the room), then lean back against the pillows, half sitting up */
const BED_SIT: View = { pos: V(1.24, 0.95, -1.15), at: V(0.0, 0.8, -1.35) };
/** half sitting up against the pillows: the duvet stretching away below, the ceiling and its fan above */
const BED_LIE: View = { pos: V(1.64, 0.95, -1.66), at: V(1.3, 1.32, 0.3) };
/** the TV cabinet's open front (its shelves are behind it) */
const CAB_FRONT = -1.4;
/** a place on one of the cabinet's shelves (inside it, under its top) */
const inCabinet = (p: THREE.Vector3) => p.y < 0.5 && Math.abs(p.x) < 0.63 && p.z < CAB_FRONT && p.z > -1.9;
/** how long you sit on the edge before leaning back */
const BED_SIT_T = 0.9;
/** the view widens a little while you lie there (so the bed and the ceiling both fit) */
const FOV = 50, BED_FOV = 72;
/** looking at the boombox's front from `dist` away, `up` above the floor */
function boomView(dist: number, up: number): View {
  const f = V(Math.sin(BOOM_TURN), 0, Math.cos(BOOM_TURN));
  const c = BOOM_POS.clone().add(V(0, 0.13, 0));
  return { pos: c.clone().addScaledVector(f, dist).add(V(0, up, 0)), at: c };
}
/** up close in front of its buttons, a little above, so the names printed under them read (and the lid's in view) */
/** how many columns the boombox display's level meter has */
const COLS = 7;
const BOOM_CLOSE: View = boomView(0.54, 0.19);
/** stepped back from it, with the binder open in your hands in front of it */
const BOOM_BINDER: View = boomView(1.0, 0.5);
const WATCH_VIEW: View = { pos: V(0, SCREEN.center.y, -1.02), at: SCREEN.center.clone() };
/** ejecting: back a little from the VCR, so the slot and the case waiting beside it are both in view */
const EJECT_VIEW: View = { pos: V(0.0, 0.9, -0.74), at: V(-0.01, 0.635, -1.42) };
/** where a case waits for its cassette: floating flat in front of the VCR, to the right of the slot, tipped toward you,
 * its spine (and the lid's hinge) to the TV so the lid opens away from you */
const CASE_SPOT = { pos: V(0.14, 0.61, -1.31), q: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.5).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI + 0.22)) };

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

// the held tape: cover toward the camera, art upright (see tapes.ts: cover normal +y, art top -x)
/** the keyboard held up to look at: its keys toward you, leaning back a little */
const KB_BASE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - 0.35);
const HOLD_BASE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, 1), V(-1, 0, 0)));

/**
 * Steam's "24-hour clock" setting, so the alarm clock reads like the Deck's own clock. Steam's settings store isn't a
 * public API: look for its 24-hour flag by name and fall back to the system's locale.
 */
function steamH24(fallback: boolean): boolean {
  try {
    const G: any = globalThis;
    const stores = [G.settingsStore?.settings, G.settingsStore?.m_ClientSettings, G.settingsStore?.m_Settings, G.settingsStore];
    for (const st of stores) {
      if (!st || typeof st !== "object") continue;
      for (const k of Object.keys(st)) if (/24/.test(k) && /(hour|clock|time)/i.test(k) && typeof st[k] === "boolean") return st[k];
    }
  } catch {
    /* not available */
  }
  return fallback;
}

function receiveAll(root: THREE.Object3D) {
  root.traverse((o: any) => {
    if (o.isMesh && !(o.material as any)?.isShaderMaterial && !(o.material as any)?.transparent) o.receiveShadow = true;
  });
}

export class World {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1.6, 0.05, 60);
  room: Room;
  osd = new Osd();
  screenTex: THREE.Texture;
  cable: Cable;
  tapes: Tape[] = [];
  stacks: Tape[][] = STACKS.map(() => []);
  state: State = "cable";
  sel = { stack: 2, level: 0 };
  angle = 0;
  private cartridgeHighlightPending = false;
  private cartridgeHighlighted = false;
  inputs: number | null = null;
  item = 0;
  /** the tape in the VCR */
  loaded: Tape | null = null;
  private held: Tape | null = null;
  /** while set, the held tape goes here instead of into your hands (the eject puts its case down in front of the VCR) */
  private holdOverride: { pos: THREE.Vector3; q: THREE.Quaternion } | null = null;
  /** how the held tape is turned, in camera space: where it's headed and where it is */
  private spinT = new THREE.Quaternion();
  private spinQ = new THREE.Quaternion();
  /** flick momentum (rad/s around camera up and right) */
  private spinV = { x: 0, y: 0 };
  private lastPads: Record<string, [number, number] | null> = { left: null, right: null };
  private camPos = new THREE.Vector3();
  private camAt = new THREE.Vector3();
  private still = 0;
  private lastCam = new THREE.Vector3();
  private seq: { t: number; dur: number; step: (t: number, dt: number) => void; done: () => void } | null = null;
  private time = 0;
  private counter = 0;
  private noise = 0;
  private banner = "";
  private bannerT = -10;
  private screenDirty = 0;
  private raf = 0;
  private frameTimer?: ReturnType<typeof setTimeout>;
  private lastT = 0;
  private acc = 0;
  private h24 = false;
  private disposed = false;
  private offSettings: () => void;
  private prevBits = 0;
  private gamesKey = "";
  private cableNote = "";
  private lastFocus: Game | null = null;
  private tuneTicket = 0;
  private channelLabel = "";
  /** the channel page that is (or would be) on: kept even where no browser view can show it */
  private cableTarget = "";
  w = 1280;
  h = 800;
  private post: Ps2Post | null = null;
  instruments: Instrument[] = [];
  /** drawing on the held cassette's label: its paper, your ink, the two composited onto the label */
  private drawing: {
    tape: Tape;
    mesh: THREE.Mesh;
    size: [number, number];
    paper: HTMLCanvasElement;
    ink: HTMLCanvasElement;
    comp: HTMLCanvasElement;
    tex: THREE.Texture;
    stroke: { x: number; y: number; t: number } | null;
    pad: { x: number; y: number } | null;
    dirty: boolean;
    changed: boolean;
    cursor: THREE.Mesh;
  } | null = null;
  keyboard!: Keyboard;
  calendar!: Calendar;
  remote!: Remote;
  private typing: { text: string; title: string; back: State; caps: boolean; tw: boolean; inline: boolean; live?: (text: string) => void; resolve: (v: string | null) => void } | null = null;
  private penIdx = 0;
  /** a dialog (the label editor) is open: the room ignores buttons */
  private modal = false;
  private postersDressed = false;
  /** a soft darkening at the edges of the view, with the lamp off */
  private vignette: HTMLDivElement | null = null;

  constructor(private doc: Document, private host: HTMLElement, private hooks: Hooks) {
    const win = doc.defaultView!;
    hooks.onStage?.("WebGL initialization");
    const canvas=doc.createElement("canvas");
    canvas.addEventListener("webglcontextcreationerror",event=>{
      hooks.onContext?.("creation failed: "+((event as WebGLContextEvent).statusMessage||"no driver detail"));
    });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    hooks.onStage?.("room geometry");
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x05040c);
    // one shadow map, for the moonlight through the window; drawn once since nothing it reaches moves
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    const cv = this.renderer.domElement;
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.appendChild(cv);
    this.vignette = doc.createElement("div");
    this.vignette.style.cssText = "position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse 70% 65% at 50% 42%, rgba(0,0,0,0) 45%, rgba(2,1,10,0.55) 80%, rgba(2,1,10,0.85) 100%)";
    host.appendChild(this.vignette);
    this.screenTex = texFrom(this.osd.c);
    // The CRT shader samples only inside its curved aperture. Implicit mip
    // derivatives at that boundary can pull the whole frame into the black bars.
    this.screenTex.generateMipmaps = false;
    this.screenTex.minFilter = THREE.LinearFilter;
    this.screenTex.anisotropy = 1;
    this.room = buildRoom(this.screenTex);
    this.scene.add(this.room.group);
    // every surface takes shadows, so light from outside (moon, headlights) only comes in where the window is
    receiveAll(this.room.group);
    // the writing instruments near the lamp, in the colours they were left in
    this.instruments = buildInstruments(this.room.group);
    for (const ins of this.instruments) tint(ins, getSettings().pens?.[ins.tool] ?? ins.col);
    // the 90s keyboard on the floor, wired to the TV
    this.keyboard = new Keyboard(this.room.group);
    this.keyboard.ribbon.color.set(getSettings().pens?.typewriter ?? PALETTES.typewriter[0]);
    // the calendar on the back wall, left of the posters, over the nightstand corner
    this.calendar = new Calendar(this.room.group, ROOM.back, -1.72, 1.45);
    // the remote, in the nightstand's top drawer
    this.remote = new Remote(this.scene);
    const rp = this.remoteDrawerPose();
    this.remote.group.position.copy(rp.pos);
    this.remote.group.quaternion.copy(rp.q);
    // the boombox on the floor by the nightstand, and the CD binder in its bottom drawer
    this.boombox = new Boombox(this.room.group);
    this.binder = new Binder();
    this.scene.add(this.binder.group);
    const bp = this.binderDrawerPose();
    this.binder.group.position.copy(bp.pos);
    this.binder.group.quaternion.copy(bp.q);
    musicList().then((list) => {
      if (this.disposed) return;
      this.music.tracks = list;
      this.binder.setTracks(list);
      // the disc you left in it is still in it
      const last = getSettings().boomTrack;
      if (last >= 0 && last < list.length) this.loadDisc(last, false);
    });
    receiveAll(this.room.group);
    // the room's still pieces, baked together (far fewer draw calls); everything that moves or is clicked stays as is
    {
      const held = heldBy(this.room);
      heldBy([this.keyboard, this.calendar, this.boombox, this.instruments, this.remote], held.objs, held.mats);
      const m = mergeStatic(this.room.group, held.objs, held.mats);
      this.mergedNote = `${m.before} → ${m.after}`;
    }
    hooks.onStage?.("TV browser creation");
    this.cable = new Cable(win, getSettings().cable);
    hooks.onSignal?.(`enabled=${getSettings().cable} browser=${this.cable.available} online=${win.navigator.onLine}`);
    this.cableNote = this.cable.available ? "TUNING IN…" : "24/7 FORGOTTEN VIDEO\nFROM THE INTERNET ARCHIVE\nMENU: WATCH TV";
    try {
      const hc = new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions() as any;
      this.h24 = hc.hourCycle ? /h2[34]/.test(hc.hourCycle) : !hc.hour12;
    } catch {
      /* 12-hour */
    }
    this.h24 = steamH24(this.h24);
    hooks.onStage?.("room settings");
    this.applySettings(getSettings());
    this.offSettings = onSettings((s) => this.applySettings(s));
    this.camPos.copy(ANGLES[0].v.pos).add(V(0, 0.25, 0.9));
    this.camAt.copy(ANGLES[0].v.at);
    this.room.screenMat.uniforms.power.value = 0;
    hooks.onStage?.("tape library");
    this.buildTapes(true);
    hooks.onStage?.("TV and room services");
    this.tuneCable();
    this.watchDl();
    this.buildPortrait();
    // the lights: a steady set (lights coming and going rebuilt every shader)
    this.steady = new SteadyLights(this.scene);
    drawVcr(this.room, "--:--", false);
    // Steam can mount this canvas in a different window from the plugin.
    // Keep both clocks in the host window's time domain.
    this.lastT = win.performance.now();
    let firstFrame = true;
    const frame = (t: number) => {
      const dt = Math.min(0.1, (t - this.lastT) / 1000);
      this.lastT = t;
      if (doc.hidden || this.contextLost || !this.hooks.frontmost()) {
        this.acc = 0;
        // Fullscreen cable keeps its raw B/View escape controls even while the
        // room is covered. Capture still gets its normal pause/cleanup check.
        hooks.onStage?.("background input and TV");
        this.pollPad(dt);
        this.tickCast();
        return;
      }
      const step = getSettings().smooth ? 1 / 61 : 1 / 31;
      // Paint the first foreground frame even when timestamps are identical.
      this.acc = firstFrame ? step : this.acc + dt;
      if (this.acc < step) return;
      const d = Math.min(0.1, this.acc);
      this.acc = 0;
      hooks.onStage?.(firstFrame?"first room update":"room update");
      this.tick(d);
      hooks.onStage?.(firstFrame?"first frame render":"frame render");
      this.render();
      if (firstFrame) {
        firstFrame = false;
        this.hooks.onReady?.();
        // Let the visible room paint before warming the hidden tape and lighting variants.
        win.setTimeout(() => {
          if (!this.disposed && !this.contextLost && !this.compiled) this.precompile();
        }, 250);
      }
    };
    // A visible Steam popup can stop receiving animation callbacks. Keep one
    // request pending so it takes over immediately when the compositor resumes.
    let stopped=false, lastCallback=this.lastT, warned=false;
    const draw = () => {
      try { frame(win.performance.now()); }
      catch (error) {
        stopped=true;
        clearTimeout(this.frameTimer);
        this.hooks.onError?.(error);
      }
    };
    const loop = () => {
      if (this.disposed || stopped) return;
      lastCallback=win.performance.now();
      draw();
      if (!stopped && !this.disposed) this.raf = win.requestAnimationFrame(loop);
    };
    const checkFrames = () => {
      if (this.disposed || stopped) return;
      const stalled = win.performance.now()-lastCallback >= 500 &&
        !doc.hidden && !this.contextLost && this.hooks.frontmost();
      if (stalled) {
        if (!warned) hooks.onFrameStall?.();
        warned=true;
        draw();
      }
      if (!stopped && !this.disposed) this.frameTimer=setTimeout(checkFrames,stalled ? 34 : 500);
    };
    hooks.onStage?.("waiting for first frame");
    this.raf = win.requestAnimationFrame(loop);
    // Use the plugin timer that runs the launch watchdog, independent of the popup.
    this.frameTimer=setTimeout(checkFrames,500);
    doc.addEventListener("visibilitychange", this.pauseSignal);
    cv.addEventListener("webglcontextlost", this.onContextLost);
    cv.addEventListener("webglcontextrestored", this.onContextRestored);
    this.displayChanged();
    win.addEventListener("resize", this.displayChanged);
    win.visualViewport?.addEventListener("resize", this.displayChanged);
    this.displayObserver = new ResizeObserver(this.displayChanged);
    this.displayObserver.observe(host);
  }

  private settings: Settings = getSettings();
  private applySettings(s: Settings) {
    const prev = this.settings;
    this.settings = s;
    if (prev.boomVol !== s.boomVol && this.music.audio)
      this.music.audio.volume = Math.pow(s.boomVol / 10, 1.7);
    if (this.weatherBus && (s.weatherVolume !== prev.weatherVolume || s.sounds !== prev.sounds))
      this.weatherBus.gain.setTargetAtTime(s.sounds ? s.weatherVolume / 100 : 0, this.weatherBus.context.currentTime, 0.05);
    const changed = Object.keys(s).filter(key => s[key as keyof Settings] !== prev[key as keyof Settings]);
    if (changed.length && changed.every(key => key === "sounds" || CASSETTE_TOGGLES.some(row => row.key === key) || MIX_ROWS.some(row => row.key === key))) {
      this.dirty();
      return;
    }
    this.syncCalendar();
    // the PS2 look draws its own low-res frame; otherwise the canvas is full res, or half for chunky pixels
    if (s.ps2 && !this.post) this.post = new Ps2Post();
    if (!s.ps2 && this.post) {
      this.post.dispose();
      this.post = null;
    }
    applySnap(this.scene, s.ps2);
    if (prev.ps2 !== s.ps2 && this.compiled) this.precompile();
    this.renderer.setPixelRatio(s.ps2 ? 1 : s.pixels ? 0.5 : Math.min(1.5, this.doc.defaultView?.devicePixelRatio || 1));
    this.renderer.domElement.style.imageRendering = s.pixels && !s.ps2 ? "pixelated" : "auto";
    this.room.screenMat.uniforms.crt.value = s.crt ? 1 : 0;
    this.resize(this.w, this.h);
    if (prev.tapes !== s.tapes && this.tapes.length) this.buildTapes(true);
    if (prev.covers !== s.covers || prev.ps2 !== s.ps2 || prev.pixelCovers !== s.pixelCovers) for (const t of this.tapes) t.paint(s.covers);
    // the posters' art follows the PS2 look too
    if ((prev.ps2 !== s.ps2 || prev.pixelCovers !== s.pixelCovers) && this.postersDressed) dressPosters(this.room.posters, this.hooks.games()).catch(() => {});
    if (prev.cable !== s.cable || prev.cableUrl !== s.cableUrl) this.tuneCable();
    if (prev.ps2 !== s.ps2 || prev.pixelCovers !== s.pixelCovers) this.paintPortrait();
    if (this.portraitGroup) this.portraitGroup.visible = !!s.portrait;
  }

  private compiled = false;
  private warmRt: THREE.WebGLRenderTarget | null = null;
  /**
   * Build every shader the room needs now, up front, instead of the first time each thing comes into view (each one
   * used to stall a frame: switching angles quickly stuttered, the first time round by over a second). Everything,
   * even what's hidden for now, is shown for the moment it takes. Off the main thread where the browser allows.
   */
  private precompile() {
    skipDarkLights(this.scene);
    this.compiled = true;
    const r = this.renderer;
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      // (lights stay as they are: how many are on is built into every shader)
      if (!o.visible && !(o as THREE.Light).isLight) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const prevRt = r.getRenderTarget();
    try {
      // the same target as the frame is drawn into (the PS2 look draws into its own, which changes the shaders)
      if (this.post) r.setRenderTarget(this.post.rt);
      r.compile(this.scene, this.camera);
      // every picture up to the graphics card now, too (each one used to go up the first time it came into view)
      const seen = new Set<THREE.Texture>();
      this.scene.traverse((o) => {
        const mats = (o as THREE.Mesh).material;
        if (!mats) return;
        for (const m of Array.isArray(mats) ? mats : [mats])
          for (const v of Object.values(m as any)) if ((v as THREE.Texture)?.isTexture && !seen.has(v as THREE.Texture)) seen.add(v as THREE.Texture);
      });
      for (const t of seen) r.initTexture(t);
      // and one unseen frame with all of it showing, shadows included (their shaders aren't covered by compile):
      // the first car past the window used to stall while they were built
      this.steady?.sync();
      if (!this.warmRt) this.warmRt = new THREE.WebGLRenderTarget(64, 64);
      r.shadowMap.needsUpdate = true;
      r.setRenderTarget(this.warmRt);
      r.render(this.scene, this.camera);
      r.shadowMap.needsUpdate = true;
    } catch (e) {
      console.warn("[Rewind] precompile", e);
    } finally {
      for (const o of hidden) o.visible = false;
      r.setRenderTarget(prevRt);
    }
  }

  resize(w: number, h: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.renderer.setSize(this.w, this.h, false);
    this.post?.resize(this.w, this.h);
    this.glow.resize(this.w, this.h);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }

  // ───────────── tapes ─────────────
  /** (re)build the stacks from the library: most recent games nearest the VCR and on top */
  buildTapes(force = false) {
    const all = this.hooks.games().slice(0, this.settings.tapes);
    const key = all.map((g) => g.appid).join(",");
    if (!force && key === this.gamesKey) return;
    this.gamesKey = key;
    const keepLoaded = this.loaded?.game.appid;
    for (const t of this.tapes) {
      this.scene.remove(t.group);
      if (t !== this.loaded) t.dispose();
    }
    this.tapes = [];
    this.stacks = STACKS.map(() => []);
    let gi = 0;
    for (const name of FILL_ORDER) {
      const si = STACKS.findIndex((s) => s.name === name);
      const spot = STACKS[si];
      const take = all.slice(gi, gi + spot.max);
      gi += take.length;
      // fill bottom-up with the oldest of this batch, so the most recent sits on top
      take.reverse().forEach((g, level) => {
        const t = new Tape(g, this.tapes.length, this.settings.covers);
        const r = rng(g.appid * 13 + level);
        t.stack = si;
        t.level = level;
        // 2 mm above the board: sitting exactly on it, the bottom tape and the wood flickered through each other
        t.home.set(spot.x + (r() - 0.5) * 0.012, spot.y - 0.002 + TAPE.t / 2 + level * (TAPE.t + 0.0005), spot.z + (r() - 0.5) * 0.012);
        t.homeQ.setFromAxisAngle(V(0, 1, 0), (r() - 0.5) * spot.jitter);
        t.group.position.copy(t.home);
        t.group.quaternion.copy(t.homeQ);
        this.stacks[si].push(t);
        this.tapes.push(t);
        this.scene.add(t.group);
        receiveAll(t.group);
        t.load();
        if (keepLoaded === g.appid && this.loaded) {
          // the tape in the VCR keeps playing: its new sleeve stands in for the old one
          this.loaded = t;
        }
      });
      if (gi >= all.length) break;
    }
    {
      const si = STACKS.findIndex((s) => s.name === "system");
      if (si >= 0) {
        const spot = STACKS[si];
        SYSTEM_TAPES.slice(0, spot.max).reverse().forEach(([page, label], level) => {
          const fake: Game = { ...HL3_GAME, appid: -100 - level, gameid: page, name: label, nonSteam: true };
          const t = new Tape(fake, this.tapes.length, this.settings.covers);
          t.makeBare(page);
          const r = rng(31 + level);
          t.stack = si;
          t.level = level;
          // a messy pile, tossed on one after another: each sits a bit off and turned
          const turn = (r() - 0.5) * 0.36 + (level % 2 ? 0.07 : -0.07);
          t.home.set(spot.x + (r() - 0.5) * 0.028, spot.y - 0.002 + 0.0125 + level * 0.0258, spot.z + (r() - 0.5) * 0.016);
          t.homeQ.setFromAxisAngle(V(0, 1, 0), turn);
          t.group.position.copy(t.home);
          t.group.quaternion.copy(t.homeQ);
          this.stacks[si].push(t);
          this.tapes.push(t);
          this.scene.add(t.group);
          receiveAll(t.group);
        });
      }
    }
    {
      const si = STACKS.findIndex((s) => s.name === "floor-hl3");
      if (si >= 0) {
        const spot = STACKS[si];
        const t = new Tape(HL3_GAME, this.tapes.length, this.settings.covers);
        t.portraitImg = hl3Cover() as unknown as HTMLImageElement;
        t.hero = hl3Shot() as unknown as HTMLImageElement;
        t.rgb = [120, 70, 25];
        t.paint();
        t.stack = si;
        t.level = 0;
        t.home.set(spot.x, spot.y - 0.002 + TAPE.t / 2, spot.z);
        t.homeQ.setFromAxisAngle(V(0, 1, 0), 0.55);
        t.group.position.copy(t.home);
        t.group.quaternion.copy(t.homeQ);
        this.stacks[si].push(t);
        this.tapes.push(t);
        this.scene.add(t.group);
        receiveAll(t.group);
      }
    }
    applySnap(this.scene, this.settings.ps2);
    // Three r156 compiles these shaders when the room first renders.
    if (!this.postersDressed && all.length) {
      this.postersDressed = true;
      dressPosters(this.room.posters, this.hooks.games()).catch(() => {});
    }
    const first = this.stacks.findIndex((s, i) => s.length && STACKS[i].name === FILL_ORDER[0]);
    const si = first >= 0 ? first : this.stacks.findIndex((s) => s.length);
    this.sel = { stack: Math.max(0, si), level: Math.max(0, (this.stacks[si]?.length ?? 1) - 1) };
  }

  get focused(): Tape | null {
    return this.stacks[this.sel.stack]?.[this.sel.level] ?? null;
  }

  // ───────────── the cable channel ─────────────
  private tuneCable() {
    if (this.web) return; // the INTERNET tape has the browser view
    const s = this.settings;
    if (!s.cable || this.loaded) return this.cable.off();
    this.tryAlternate = false;
    const url = s.cableUrl || "https://spelunkr.tv/";
    if (!isSpelunkrHome(url)) {
      this.cableTarget = url;
      this.cable.tune(url);
      this.startChannel();
      return;
    }
    // spelunkr: a random channel every time the TV comes back to cable
    const ticket = ++this.tuneTicket;
    this.tryAlternate = true;
    randomChannel().then((ch) => this.showChannel(ch, ticket));
  }

  private showChannel(ch: { url: string; number: number; name: string }, ticket: number) {
      if (this.disposed || ticket !== this.tuneTicket || this.loaded || !this.settings.cable) return;
      this.cableTarget = ch.url;
      this.cable.tune(ch.url);
      this.startChannel();
      this.channelLabel = `CH ${String(ch.number).padStart(2, "0")}`;
      this.flash(`CH ${String(ch.number).padStart(2, "0")} · ${ch.name}`);
      this.cableNote = this.cable.available ? `TUNING IN…\n${ch.name}` : `${ch.name}\nMENU: WATCH TV`;
      this.dirty();
  }

  // ───────────── input ─────────────
  get audioSetupOpen() {
    return !this.hooks.page && this.state === "preview" && this.loaded?.system === "settings" && !this.seq;
  }

  press(b: Btn) {
    if (b === "l2") return this.toggleLamp();
    if (this.pageOpen && this.state !== "typing") return;
    if (this.seq || this.modal) return; // a tape is moving, or a dialog is open
    if (this.inputs !== null) return this.pressInputs(b);
    // the writing things up in front of you: the shoulder buttons leaf through them, Y colour, X font, B puts them down
    if (this.pensOut && (this.state === "cable" || this.state === "stack" || this.state === "draw")) {
      if (b === "l1" || b === "r1") return this.scrollPens(b === "r1" ? 1 : -1);
      if (this.state === "draw" && (b === "left" || b === "right")) return this.scrollPens(b === "right" ? 1 : -1);
      if (b === "y") return this.cyclePenColour();
      if (b === "x") return this.cycleFont();
      if (b === "b" && this.state !== "draw") return this.setPens(false);
    }
    if (b === "y" && this.state !== "typing" && this.state !== "watch" && this.state !== "launching" && this.state !== "draw" && this.state !== "boombox" && this.state !== "binder" && this.state !== "bed") {
      this.inputs = 0;
      uiSound("menu");
      return this.dirty();
    }
    // B with the remote in your hand and nothing else to back out of: it goes back in its drawer
    if (b === "b" && this.remote.inHand && (this.state === "cable" || this.state === "stack")) return this.remoteAct("away");
    if (b === "a" && ANGLES[this.angle].name === "BOOMBOX" && (this.state === "cable" || this.state === "stack")) return this.focusBoombox();
    if (b === "a" && ANGLES[this.angle].name === "BED" && (this.state === "cable" || this.state === "stack")) return this.lieDown();
    if ((b === "l1" || b === "r1") && (this.state === "cable" || this.state === "stack" || this.state === "preview")) return this.stepAngle(b === "r1" ? 1 : -1);
    switch (this.state) {
      case "bed":
        if (b === "b" || b === "a") return this.getUp();
        return;
      case "boombox":
        return this.pressBoombox(b);
      case "binder":
        return this.pressBinder(b);
      case "cable":
        if (b === "x") return this.togglePause();
        if (b === "r2") return this.watch();
        if (b === "left" || b === "right") return this.surf(b === "right" ? 1 : -1);
        if (b === "a" || b === "up" || b === "down") return this.setState("stack"), uiSound("select");
        return;
      case "stack":
        if (b === "b") return this.setState("cable"), uiSound("back");
        if (b === "a") return this.pickUp();
        if (b === "x") return this.togglePause();
        if (b === "r2") return this.watch();
        if (b === "up" || b === "down") {
          const n = this.stacks[this.sel.stack].length;
          const lv = this.sel.level + (b === "up" ? 1 : -1);
          if (lv >= 0 && lv < n) {
            this.sel.level = lv;
            return uiSound("move");
          }
          // past the top or bottom: the stack above or below (same column)
          const si = this.neighbour(b);
          if (si < 0) return uiSound("end");
          this.sel = { stack: si, level: b === "up" ? 0 : this.stacks[si].length - 1 };
          return uiSound("move");
        }
        if (b === "left" || b === "right") {
          const si = this.neighbour(b);
          if (si < 0) return uiSound("end");
          // keep roughly the same height in the room
          const y = this.focused?.home.y ?? 0;
          const st = this.stacks[si];
          let best = 0;
          st.forEach((t, i) => {
            if (Math.abs(t.home.y - y) < Math.abs(st[best].home.y - y)) best = i;
          });
          this.sel = { stack: si, level: best };
          return uiSound("move");
        }
        return;
      case "typing": {
        const kb = this.keyboard;
        if (b === "up" || b === "down" || b === "left" || b === "right") return kb.move(b), uiSound("move", 0.5);
        if (b === "a") return this.typeKey(kb.press());
        if (b === "x") return this.typeKey("Backspace");
        if (b === "y") return this.typeKey("Shift");
        if (b === "menu") return this.typeKey("Enter");
        if (b === "b") return this.endTyping(null);
        return;
      }
      case "calendar":
        if (b === "b") return this.closeCalendar();
        if (b === "a") return this.chooseDay(this.calendar.hover || this.calendar.sel || 1);
        if (b === "up" || b === "down" || b === "left" || b === "right") {
          this.calendar.hover = this.calendar.step(this.calendar.hover || this.calendar.sel || 1, b);
          this.calDirty = true;
          return uiSound("move", 0.6);
        }
        return;
      case "keyboard": {
        const kb = this.keyboard;
        if (b === "b") {
          uiSound("back");
          return this.setState(this.kbBack);
        }
        if (b === "up" || b === "down" || b === "left" || b === "right") return kb.move(b), uiSound("move", 0.5);
        if (b === "a") return this.keyClick(kb.press(), false);
        return;
      }
      case "draw":
        if (b === "b") return this.finishDraw();
        if (b === "a" || b === "menu") return this.typeOnLabel();
        return;
      case "inspect":
        if (b === "b") return this.putBack();
        // X: take up the pens; the case opens and the cassette comes up to write on
        if (b === "x" && this.held && !this.held.system) {
          this.setPens(true);
          return this.openForDraw();
        }
        if (b === "a" && this.held?.game.appid === HL3_ID) return this.refuse();
        if (b === "a") return this.insert();
        if (b === "left" || b === "right") {
          this.turn(b === "right" ? Math.PI : -Math.PI, 0);
          return uiSound("slider");
        }
        if (b === "up" || b === "down") {
          // a quarter turn: the spine (or the other edge) faces you
          this.turn(b === "up" ? Math.PI / 2 : -Math.PI / 2, 0);
          return uiSound("slider");
        }
        return;
      case "preview":
        if (this.audioSetupOpen) {
          if (b === "b") return this.eject();
          if (b === "up" || b === "down") {
            this.item = clamp(this.item + (b === "down" ? 1 : -1), 0, MIX_ROWS.length + CASSETTE_TOGGLES.length - 1);
            this.dirty();
            return uiSound("move");
          }
          const toggle = CASSETTE_TOGGLES[this.item - MIX_ROWS.length];
          if (toggle && (b === "a" || b === "left" || b === "right")) {
            updateSettings({ [toggle.key]: b === "a" ? !this.settings[toggle.key] : b === "right" });
            return uiSound("select");
          }
          if (b === "left" || b === "right") {
            const row = MIX_ROWS[this.item];
            return this.setMix(row, this.settings[row.key] + (b === "right" ? 1 : -1) * row.max / 10);
          }
          return;
        }
        if (this.loaded?.system) {
          // a page tape boots straight into its part of Steam; back here, B (or A) ejects it
          if (b === "b" || b === "a") return this.eject();
          return;
        }
        if (b === "up" || b === "down") {
          const it = clamp(this.item + (b === "down" ? 1 : -1), 0, MENU.length - 1);
          if (it === this.item) return uiSound("end");
          this.item = it;
          this.dirty();
          return uiSound("move");
        }
        if (b === "b") return this.eject();
        if (b === "a") {
          const g = this.loaded?.game;
          if (!g) return;
          if (this.item === 0) return this.play();
          if (this.item === 1) return uiSound("open"), this.hooks.details(g);
          return this.eject();
        }
        return;
      case "watch":
        if (b === "x") return this.togglePause();
        if (b === "left" || b === "right") return this.surf(b === "right" ? 1 : -1);
        if (b === "b" || b === "r2" || b === "a") return this.setState("cable"), uiSound("back");
        return;
    }
  }

  /** the nearest non-empty stack in a direction, from the focused tape */
  private neighbour(dir: "up" | "down" | "left" | "right"): number {
    const cur = this.focused;
    if (!cur) return -1;
    const cx = STACKS[this.sel.stack].x, cy = cur.home.y;
    let best = -1, score = Infinity;
    this.stacks.forEach((st, i) => {
      if (!st.length || i === this.sel.stack) return;
      const sx = STACKS[i].x;
      const lo = st[0].home.y, hi = st[st.length - 1].home.y;
      const dx = sx - cx;
      let sc: number;
      if (dir === "left" || dir === "right") {
        if ((dir === "right" ? dx : -dx) < 0.05) return;
        const dy = cy < lo ? lo - cy : cy > hi ? cy - hi : 0;
        sc = Math.abs(dx) + dy * 1.5;
      } else {
        if (Math.abs(dx) > 0.12) return;
        const dy = dir === "up" ? lo - cy : cy - hi;
        if (dy <= 0) return;
        sc = dy;
      }
      if (sc < score) {
        score = sc;
        best = i;
      }
    });
    return best;
  }

  private pressInputs(b: Btn) {
    if (b === "up" || b === "down") {
      this.inputs = clamp(this.inputs! + (b === "down" ? 1 : -1), 0, INPUTS.length - 1);
      uiSound("move");
      return this.dirty();
    }
    if (b === "b" || b === "y") {
      this.inputs = null;
      uiSound("close");
      return this.dirty();
    }
    if (b !== "a") return;
    const pick = this.inputs!;
    this.inputs = null;
    this.dirty();
    uiSound("select");
    if (pick === 0) {
      this.flash("AV1");
      if (this.state === "preview") this.eject(true);
      else if (this.state !== "cable") this.setState("cable");
    } else if (pick === 1) {
      this.flash("AV2");
      if (this.state === "cable") this.setState("stack");
    } else if (pick === 2) this.hooks.nav("store");
    else if (pick === 3) this.hooks.nav("library");
    else this.hooks.nav("settings");
  }

  private setState(s: State) {
    if (this.state === s) return;
    this.state = s;
    this.dirty();
    this.hooks.onState(s);
  }

  private flash(s: string) {
    this.banner = s;
    this.bannerT = this.time;
    this.dirty();
  }

  private dirty() {
    this.screenDirty = 0;
  }

  // ───────────── the tape's journey ─────────────
  private tapeSound = new TapeSound();

  private pickUp() {
    const t = this.focused;
    if (!t) return;
    this.held = t;
    // a secret: pick up the Half-Life 3 case three times, and someone appears on the wall across from the bed (three
    // more, and he's gone again)
    if (t.game.appid === HL3_ID && ++this.hl3Lifts >= 3) {
      this.hl3Lifts = 0;
      updateSettings({ portrait: !this.settings.portrait });
    }
    // up close, snapped vertices tear the case from its cover: the tape in your hands is drawn unsnapped
    applySnap(t.group, false);
    this.spinT.identity();
    this.spinQ.identity();
    this.spinV = { x: 0, y: 0 };
    this.tapeSound.play("pickup", "volume");
    this.setState("inspect");
    if (this.pensOut && !t.system) this.openForDraw();
  }

  // ───────────── the writing things: they come up to you as a bunch you leaf through ─────────────
  /** the pens, the label maker and the eraser are up in front of you (picked up from the nightstand) */
  pensOut = false;
  private insHomeQ: THREE.Quaternion[] = [];
  /** the hand typed labels are written in: one of FONTS */
  private get penFont() {
    return clamp(this.settings.penFont ?? 0, 0, FONTS.length - 1);
  }

  /** take the writing things up (or put them back on the nightstand); `idx` picks which one is in front */
  setPens(on: boolean, idx = this.penIdx) {
    if (on === this.pensOut && idx === this.penIdx) return;
    const was = this.pensOut;
    this.pensOut = on;
    this.penIdx = clamp(idx, 0, this.instruments.length); // the last place is the keyboard
    if (on !== was) {
      uiSound(on ? "open" : "close");
      this.clunk(0.1, on ? 2600 : 1800);
    } else uiSound("move");
    this.hintPen();
    this.hooks.onPens?.(on);
  }

  /** leaf through them: the next one comes to the front */
  scrollPens(dir: number) {
    if (!this.pensOut) return;
    const n = this.instruments.length + 1;
    this.penIdx = (this.penIdx + (dir > 0 ? 1 : n - 1)) % n;
    uiSound("move");
    this.clunk(0.04, 3800);
    this.hintPen();
    // on the keyboard's place with a cassette in hand: it's a typewriter now
    if (this.penIdx === this.instruments.length && this.state === "draw") this.typeOnLabel();
  }

  private hintPen() {
    const ins = this.instruments[this.penIdx];
    if (!this.pensOut) return this.hooks.onHint?.("");
    if (!ins) return this.hooks.onHint?.("⌨ TYPEWRITER");
    const name = ins.tool === "eraser" ? "ERASER" : TOOL_NAMES[ins.tool];
    const font = ins.tool === "eraser" || ins.tool === "dymo" ? "" : `  ·  ${FONTS[this.penFont]}`;
    this.hooks.onHint?.(`✎ ${name}${font}`);
  }

  /** Y: the chosen one's next colour (its model changes with it; remembered) */
  private cyclePenColour() {
    const ins = this.instruments[this.penIdx];
    if (this.pensOut && this.penIdx === this.instruments.length) {
      // the typewriter: its ribbon, black or red
      const pal = PALETTES.typewriter;
      const col = pal[(Math.max(0, pal.indexOf(this.ribbonCol)) + 1) % pal.length];
      updateSettings({ pens: { ...(this.settings.pens ?? {}), typewriter: col } });
      this.keyboard.ribbon.color.set(col);
      this.clunk(0.1, 3000);
      return uiSound("slider");
    }
    if (!ins || ins.tool === "eraser") return uiSound("end");
    const pal = PALETTES[ins.tool];
    const col = pal[(Math.max(0, pal.indexOf(ins.col)) + 1) % pal.length];
    tint(ins, col);
    updateSettings({ pens: { ...(this.settings.pens ?? {}), [ins.tool]: col } });
    this.clunk(0.1, 3000);
    uiSound("slider");
  }

  /** X: the next hand to write typed labels in (the last one is the typewriter) */
  private get ribbonCol() {
    return this.settings.pens?.typewriter ?? PALETTES.typewriter[0];
  }

  private cycleFont() {
    const ins = this.instruments[this.penIdx];
    if (!ins || ins.tool === "eraser" || ins.tool === "dymo") return uiSound("end");
    updateSettings({ penFont: (this.penFont + 1) % FONTS.length });
    uiSound("slider");
    this.flash(`FONT · ${FONTS[this.penFont]}`);
    this.hintPen();
  }

  /** a held tape with the pens up: the case opens (or the cassette slides out) and the cassette comes up to write on */
  private openForDraw() {
    const t = this.held;
    if (!t || t.system) return;
    const out = t.cassetteOut();
    t.cassette.visible = true;
    t.cassette.position.set(0, 0, 0);
    if (t.opens === "lid") this.tapeSound.play("caseOpen", "volume");
    this.tapeSound.play("slideOut", "volume", t.opens === "lid" ? .16 : 0);
    const ease = (x: number) => x * x * (3 - 2 * x);
    this.seq = {
      t: 0,
      dur: 0.75,
      step: (k) => {
        const a = ease(Math.min(1, k / 0.75));
        if (t.opens === "lid") t.setLid(Math.min(1, a * 1.5));
        t.cassette.position.copy(out).multiplyScalar(a);
      },
      done: () => {
        // the case goes back; the bare cassette stays in your hands
        t.base.visible = false;
        t.lid.visible = false;
        t.setLid(0);
        t.cassette.position.set(0, 0, 0);
        this.enterDraw();
        if (this.penIdx === this.instruments.length) this.typeOnLabel();
      },
    };
  }

  // ───────────── the keyboard ─────────────
  /**
   * Type something on the 90s keyboard (it flies up into your hands); resolves the text, or null if cancelled. As a
   * typewriter its carriage lamp lights, the carriage steps along and the arm strikes; `live` sees every change.
   */
  typeText(initial: string, title: string, opts: { typewriter?: boolean; inline?: boolean; live?: (text: string) => void } = {}): Promise<string | null> {
    return new Promise((resolve) => {
      this.typing = { text: initial, title, back: this.state, caps: false, tw: !!opts.typewriter, inline: !!opts.inline, live: opts.live, resolve };
      this.keyboard.sel = this.keyboard.keys.findIndex((k) => k.code === "Enter");
      this.keyboard.typewriter = !!opts.typewriter;
      this.keyboard.carriageAt = Math.min(1, initial.length / 28);
      uiSound("open");
      this.clunk(0.2, 600);
      this.setState("typing");
      // typing into a page's own field (an address bar, a search box): the page shows it, not the terminal line
      if (!opts.inline) this.hooks.onTyping?.(initial, title);
      opts.live?.(initial);
    });
  }

  /** a key went down: from the D-pad + A, a click on a key, or a real keyboard (`literal` keeps its case) */
  typeKey(code: string, literal?: string) {
    const ty = this.typing;
    if (!ty) return;
    this.keyClick(code, ty.tw);
    if (code === "Enter") {
      if (ty.tw) this.ding();
      this.keyboard.carriageAt = 0;
      return this.endTyping(ty.text);
    }
    const before = ty.text;
    if (code === "Backspace") ty.text = ty.text.slice(0, -1);
    else if (code === "Shift" || code === "Caps") ty.caps = !ty.caps;
    else if (code === "Tab") ty.text += " ";
    else if (code.length === 1 && ty.text.length < (ty.inline ? 300 : 40)) ty.text += literal ?? (ty.caps ? code.toUpperCase() : code.toLowerCase());
    if (ty.text !== before) {
      if (ty.tw && ty.text.length > before.length && ty.text.slice(-1) !== " ") this.keyboard.strike();
      this.keyboard.carriageAt = Math.min(1, ty.text.length / 28);
      ty.live?.(ty.text);
    }
    if (!ty.inline) this.hooks.onTyping?.(ty.text, ty.title + (ty.caps ? "  ·  CAPS" : ""));
  }

  /** a real keyboard's key: shown pressing on the 3D one too */
  physicalKey(key: string) {
    if (!this.typing) return false;
    const code = key === " " ? " " : key.length === 1 ? key.toUpperCase() : key;
    const i = this.keyboard.keys.findIndex((k) => k.code === code || (key.length === 1 && k.code === key));
    if (i >= 0) this.keyboard.press(i);
    if (key === "Escape") this.endTyping(null);
    else if (key.length === 1) this.typeKey(code, key);
    else if (key === "Backspace" || key === "Enter") this.typeKey(key);
    return true;
  }

  private endTyping(text: string | null) {
    const ty = this.typing;
    if (!ty) return;
    this.typing = null;
    this.keyboard.typewriter = false;
    this.hooks.onTyping?.(null, "");
    uiSound(text === null ? "back" : "select");
    this.setState(ty.back);
    ty.resolve(text);
  }

  // ───────────── the keyboard on its own: pick it up, turn it over, press its keys ─────────────
  private kbBack: State = "stack";
  private inspectKeyboard() {
    this.kbBack = this.state === "cable" ? "cable" : "stack";
    this.spinT.identity();
    this.spinQ.identity();
    this.spinV = { x: 0, y: 0 };
    uiSound("open");
    this.clunk(0.2, 700);
    this.setState("keyboard");
  }

  /** a click on one of its keys (true), pressed for real: down it goes, with its click */
  kbPressAt(clientX: number, clientY: number): boolean {
    const i = this.keyboard.keyHit(this.ray(clientX, clientY));
    if (i < 0) return false;
    this.keyboard.sel = i;
    if (this.typing) this.typeKey(this.keyboard.press(i));
    else this.keyClick(this.keyboard.press(i), false);
    return true;
  }

  /** the keyboard held up to look at: in front of you, its keys toward you, turned however you've turned it */
  private kbInspectPose() {
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const pos = cam.position.clone().addScaledVector(fwd, this.camera.aspect < 1.2 ? 0.6 : 0.46);
    const q = cam.quaternion.clone().multiply(this.spinQ).multiply(KB_BASE);
    return { pos, q };
  }

  /** the keyboard as the hidden "utensil": hovering low in front of you, ready to type */
  private kbHoverPose() {
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = V(0, 1, 0).applyQuaternion(cam.quaternion);
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion);
    const pos = cam.position.clone().addScaledVector(fwd, 0.5).addScaledVector(up, -0.2).addScaledVector(right, -0.03);
    const q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.95));
    return { pos, q };
  }

  private kbPose() {
    if (this.typing) return this.keyboardHold();
    if (this.state === "keyboard") return this.kbInspectPose();
    if (this.pensOut && this.penIdx === this.instruments.length && (this.state === "cable" || this.state === "stack" || this.state === "draw")) return this.kbHoverPose();
    return null;
  }

  /** while typing into a page, how far down the screen the page can show before the keyboard (the page is drawn over
   *  the room, so it's cut off there; the keyboard is in front of it) */
  private kbTopSent = -2;
  private reportKbTop() {
    let y = -1;
    if (this.typing?.inline) {
      const g = this.keyboard.group;
      g.updateMatrixWorld();
      const r = this.host.getBoundingClientRect();
      y = 1e9;
      for (const [x, yy, z] of [[-KB_SIZE.w / 2, 0.07, -KB_SIZE.d / 2 - 0.02], [KB_SIZE.w / 2, 0.07, -KB_SIZE.d / 2 - 0.02], [-KB_SIZE.w / 2, 0.02, KB_SIZE.d / 2], [KB_SIZE.w / 2, 0.02, KB_SIZE.d / 2]]) {
        const p = V(x, yy, z).applyMatrix4(g.matrixWorld).project(this.camera);
        y = Math.min(y, r.top + ((1 - p.y) / 2) * r.height);
      }
      y = Math.max(0, Math.round(y));
    }
    if (Math.abs(y - this.kbTopSent) < 1) return;
    this.kbTopSent = y;
    this.hooks.onKbTop?.(y < 0 ? null : y);
  }

  // ───────────── the sound of the keys ─────────────
  private noiseBuf: AudioBuffer | null = null;
  /** a mechanical key: the click of the switch, the thock of the cap bottoming out, the softer click coming back up */
  private keyClick(code: string, typewriter: boolean) {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    if (!this.noiseBuf) {
      const len = Math.floor(c.sampleRate * 0.2);
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const v = this.settings.volume / 100;
    const big = code === " " || code === "Enter" || code === "Backspace" || code === "Shift" || code === "Caps" || code === "Tab";
    const t0 = c.currentTime;
    const burst = (at: number, freq: number, q: number, gain: number, dur: number) => {
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(gain * v, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(f).connect(g).connect(c.destination);
      src.start(at, Math.random() * 0.15, dur + 0.01);
    };
    const thock = (at: number, freq: number, gain: number) => {
      const o = c.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(freq, at);
      o.frequency.exponentialRampToValueAtTime(freq * 0.55, at + 0.05);
      const g = c.createGain();
      g.gain.setValueAtTime(gain * v, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
      o.connect(g).connect(c.destination);
      o.start(at);
      o.stop(at + 0.08);
    };
    const jit = () => 0.9 + Math.random() * 0.2;
    // down: the switch clicks, then the cap hits bottom
    burst(t0, (big ? 2100 : 3200) * jit(), 1.4, big ? 0.32 : 0.26, 0.018);
    thock(t0 + 0.004, (big ? 120 : 190) * jit(), big ? 0.3 : 0.2);
    burst(t0 + 0.006, (big ? 700 : 1100) * jit(), 0.8, big ? 0.22 : 0.14, 0.04);
    // up again a moment later, quieter (a spacebar rattles its stabiliser)
    const up = t0 + 0.07 + Math.random() * 0.05;
    burst(up, 2600 * jit(), 1.6, 0.09, 0.015);
    if (code === " ") burst(up + 0.012, 1400, 2, 0.06, 0.025);
    // the typewriter's arm hits the paper: a hard metal clack
    if (typewriter && !big) {
      burst(t0 + 0.03, 2400 * jit(), 7, 0.4, 0.05);
      thock(t0 + 0.03, 320, 0.12);
    }
  }

  /** the typewriter's bell at the end of the line */
  private ding() {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    const v = this.settings.volume / 100;
    for (const [f, a] of [[2093, 0.18], [4186, 0.05], [6280, 0.025]] as const) {
      const o = c.createOscillator();
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(a * v, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.1);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + 1.2);
    }
  }

  /** where the keyboard floats while typing: low in front of you, tilted toward you like it's on your lap */
  private keyboardHold() {
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = V(0, 1, 0).applyQuaternion(cam.quaternion);
    // on a page it comes up low, below the page's field, so you see what you type where it goes
    const low = this.typing?.inline ? -0.135 : -0.075;
    const pos = cam.position.clone().addScaledVector(fwd, 0.36).addScaledVector(up, low);
    const q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 1.05));
    return { pos, q };
  }

  // ───────────── drawing on the label itself ─────────────
  /** the cassette's label plane */
  private labelMesh(t: Tape): THREE.Mesh | null {
    let mesh: THREE.Mesh | null = null;
    t.cassette.traverse((o) => {
      if (!mesh && (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material === t.labelMat) mesh = o as THREE.Mesh;
    });
    return mesh;
  }

  /** turn the held cassette so its label faces you, upright (`tilt` leans it a little, so it reads as a thing in your hands) */
  private faceLabel(t: Tape, tilt: THREE.Euler) {
    const lm = this.labelMesh(t);
    if (!lm) return;
    t.group.updateMatrixWorld(true);
    const inner = t.group.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(lm.getWorldQuaternion(new THREE.Quaternion()));
    this.spinT.copy(new THREE.Quaternion().setFromEuler(tilt).multiply(HOLD_BASE.clone().multiply(inner).invert()));
    this.spinV = { x: 0, y: 0 };
  }

  /** the cassette turns its label toward you, held close; you draw on it with what's in front of the bunch */
  private enterDraw() {
    const t = this.held;
    if (!t) return;
    const lm = this.labelMesh(t);
    if (!lm) return uiSound("end");
    const geo = lm.geometry as THREE.PlaneGeometry;
    const W = 720, H = 128;
    const mk = () => {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      return c;
    };
    const paper = mk(), ink = mk(), comp = mk();
    paper.getContext("2d")!.drawImage(paintLabel(t.game.name, 360, 64, t.game.appid, !!t.system, null, "paper"), 0, 0, W, H);
    const own = this.settings.labels?.[String(t.game.appid)] ?? null;
    const tex = texFrom(comp);
    const cursor = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.9 }));
    cursor.renderOrder = 20;
    cursor.visible = false;
    lm.add(cursor);
    this.drawing = { tape: t, mesh: lm, size: [geo.parameters.width, geo.parameters.height], paper, ink, comp, tex, stroke: null, pad: null, dirty: true, changed: false, cursor };
    // the label's ink as it is (written by hand, or drawn before) to draw over or rub out
    if (own?.img) {
      const img = new Image();
      img.onload = () => {
        ink.getContext("2d")!.drawImage(img, 0, 0, W, H);
        if (this.drawing) this.drawing.dirty = true;
      };
      img.src = own.img;
    } else ink.getContext("2d")!.drawImage(paintLabel(t.game.name, 360, 64, t.game.appid, !!t.system, own, "ink"), 0, 0, W, H);
    t.labelMat.map = tex;
    // the held-up-to-the-lamp glow uses the label's picture too
    if (t.labelMat.emissiveMap) t.labelMat.emissiveMap = tex;
    t.labelMat.needsUpdate = true;
    // turn it so the label looks straight at you (a touch of tilt so it still reads as a thing in your hands)
    this.faceLabel(t, new THREE.Euler(-0.1, 0.12, 0));
    this.setState("draw");
    this.hintPen();
  }

  /** let go of the drawing canvases (the label goes back to being painted from settings) */
  private dropDrawing(save: boolean) {
    const d = this.drawing;
    if (!d) return null;
    const t = d.tape;
    d.mesh.remove(d.cursor);
    d.cursor.geometry.dispose();
    this.drawing = null;
    if (save && d.changed) {
      let png = d.ink.toDataURL("image/png");
      if (png.length > 190_000) {
        // a very busy drawing: kept at the label texture's own size so it fits
        const small = document.createElement("canvas");
        small.width = 360;
        small.height = 64;
        small.getContext("2d")!.drawImage(d.ink, 0, 0, 360, 64);
        png = small.toDataURL("image/png");
      }
      const pen = this.instruments.find((i) => i.tool !== "eraser" && i.tool !== "dymo" && i.tool === this.lastInk) ?? null;
      const labels = { ...(this.settings.labels ?? {}) };
      labels[String(t.game.appid)] = { t: "", tool: pen ? pen.tool : "marker", c: pen?.col ?? "#141414", img: png };
      updateSettings({ labels });
      this.clunk(0.12, 2200);
      uiSound("select");
    }
    t.paint();
    d.tex.dispose();
    return t;
  }

  /** B: done writing — what you drew is kept, the cassette goes back in its case and onto its stack */
  private finishDraw() {
    const t = this.dropDrawing(true);
    if (!t) return;
    t.cassette.visible = false;
    t.cassette.position.set(0, 0, 0);
    t.base.visible = true;
    t.lid.visible = true;
    this.tapeSound.play(t.opens === "lid" ? "snap" : "slideIn", "volume");
    this.spinT.identity();
    this.putBack();
  }

  /**
   * A, a click on the keyboard, or scrolling to the keyboard's place: type the label instead. A pen writes it in its
   * font, the label maker punches it, and the keyboard itself is a typewriter. Each letter shows on the label as it lands.
   */
  private typeOnLabel() {
    const d = this.drawing;
    if (!d || this.typing) return;
    const ins = this.instruments[this.penIdx];
    const typewriter = !ins;
    if (ins?.tool === "eraser") return uiSound("end");
    const t = d.tape;
    const own = this.settings.labels?.[String(t.game.appid)] ?? null;
    const font = this.penFont;
    const tool = typewriter ? "typewriter" : ins.tool;
    const col = typewriter ? this.ribbonCol : ins.col;
    const entry = (text: string) => ({ t: text, tool, c: col, ...(!typewriter && tool !== "dymo" ? { f: font } : {}) });
    this.dropDrawing(true);
    const live = (text: string) => {
      t.labelMat.map?.dispose();
      t.labelMat.map = texFrom(paintLabel(t.game.name, 360, 64, t.game.appid, false, entry(text)));
      if (t.labelMat.emissiveMap) t.labelMat.emissiveMap = t.labelMat.map;
      t.labelMat.needsUpdate = true;
    };
    const title = typewriter ? TOOL_NAMES.typewriter : tool === "dymo" ? TOOL_NAMES.dymo : `${TOOL_NAMES[ins.tool as keyof typeof TOOL_NAMES]} · ${FONTS[font]}`;
    // a fresh sheet in the typewriter: start from what the label says (the name, if it's drawn by hand)
    this.typeText(own?.t || t.game.name, title, { typewriter, live }).then((text) => {
      if (text !== null) {
        const clean = text.trim().slice(0, 40);
        const labels = { ...(this.settings.labels ?? {}) };
        if (clean) labels[String(t.game.appid)] = entry(clean);
        else delete labels[String(t.game.appid)];
        updateSettings({ labels });
        this.clunk(0.12, 2200);
      }
      t.paint();
      // back to the cassette, to draw on or type again; off the keyboard's place so it doesn't start over
      if (typewriter && this.penIdx === this.instruments.length) this.penIdx = this.instruments.length - 1;
      this.hintPen();
      if (this.held === t) this.enterDraw();
    });
  }

  /** the last pen that put ink down (what a drawn label is filed under) */
  private lastInk = "marker";

  /** where on the label (in ink pixels) a screen point lands, or null if it's off the label */
  private labelAt(clientX: number, clientY: number): { x: number; y: number } | null {
    const d = this.drawing;
    if (!d) return null;
    const hit = this.ray(clientX, clientY).intersectObject(d.mesh, false)[0];
    if (!hit?.uv) return null;
    return { x: hit.uv.x * d.ink.width, y: (1 - hit.uv.y) * d.ink.height };
  }

  private ray(clientX: number, clientY: number) {
    const r = this.host.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    return ray;
  }

  /** which writing thing (if any) is under a screen point: on the nightstand, or up in the bunch */
  private utensilAt(clientX: number, clientY: number): number {
    const hit = this.ray(clientX, clientY).intersectObjects(this.instruments.map((i) => i.group), true)[0];
    if (!hit) return -1;
    return this.instruments.findIndex((ins) => {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o === ins.group) return true;
      return false;
    });
  }

  /**
   * A click on one of the props you write with: a utensil (takes them up, or brings that one to the front) or, while
   * writing, the keyboard on the floor (type the label). True if it was one.
   */
  clickProp(clientX: number, clientY: number): boolean {
    if (this.seq || this.inputs !== null || this.modal) return false;
    const i = this.utensilAt(clientX, clientY);
    if (i >= 0) {
      this.setPens(true, i);
      if (this.state === "inspect" && this.held && !this.held.system) this.openForDraw();
      return true;
    }
    const kbHit = this.ray(clientX, clientY).intersectObject(this.keyboard.group, true)[0];
    if (kbHit && this.state === "draw") {
      this.penIdx = this.instruments.length;
      this.typeOnLabel();
      return true;
    }
    if (kbHit && (this.state === "cable" || this.state === "stack")) {
      if (this.pensOut) this.setPens(true, this.instruments.length);
      else this.inspectKeyboard();
      return true;
    }
    return false;
  }

  /** ink goes on: a stroke from where the pen was to (x, y) */
  private inkTo(x: number, y: number, start: boolean) {
    const d = this.drawing!;
    const ins = this.instruments[this.penIdx];
    // the label maker can't draw: touching the label with it means typing
    if (!ins || ins.tool === "dymo") {
      if (start) this.typeOnLabel();
      return;
    }
    const tool = ins.tool as DrawTool;
    const now = performance.now();
    const g = d.ink.getContext("2d")!;
    if (start || !d.stroke) segment(g, tool, ins.col, x, y, x + 0.1, y + 0.1, 0);
    else {
      const l = d.stroke;
      const speed = (Math.hypot(x - l.x, y - l.y) / Math.max(1, now - l.t)) * 16;
      segment(g, tool, ins.col, l.x, l.y, x, y, speed);
    }
    if (tool !== "eraser") this.lastInk = tool;
    d.stroke = { x, y, t: now };
    d.dirty = true;
    d.changed = true;
  }

  /**
   * The mouse or a finger on the screen while drawing: "down" starts a stroke if it lands on the label (true) — off the
   * label it's a turn of the cassette instead; "move" carries the stroke on; "hover" only moves the nib's ring.
   */
  drawAt(clientX: number, clientY: number, phase: "down" | "move" | "up" | "hover"): boolean {
    const d = this.drawing;
    if (!d || this.seq) return false;
    if (phase === "up") {
      d.stroke = null;
      return false;
    }
    const p = this.labelAt(clientX, clientY);
    this.placeCursor(p);
    if (phase === "hover") return !!p;
    if (!p) {
      // slid off the label: lift the pen, pick it up again when it comes back
      d.stroke = null;
      return phase === "move";
    }
    this.inkTo(p.x, p.y, phase === "down");
    return true;
  }

  /** the nib's ring over the label where the next stroke would land */
  private placeCursor(p: { x: number; y: number } | null) {
    const d = this.drawing;
    if (!d) return;
    d.cursor.visible = !!p;
    if (!p) return;
    const [lw, lh] = d.size;
    const ins = this.instruments[this.penIdx];
    const px = ins?.tool === "eraser" ? 11 : ins?.tool === "marker" ? 6 : ins?.tool === "felt" ? 4 : 2.5;
    const r = (Math.max(px, 3) * lw) / d.ink.width;
    d.cursor.scale.setScalar(r);
    d.cursor.position.set((p.x / d.ink.width - 0.5) * lw, (0.5 - p.y / d.ink.height) * lh, 0.0002);
    (d.cursor.material as THREE.MeshBasicMaterial).color.set(ins?.tool === "eraser" ? "#ff8fa0" : ins?.col ?? "#ffffff");
  }

  /** each frame while drawing: the right trackpad is a drawing tablet over the label; the ink shows on the cassette */
  private tickDraw() {
    const d = this.drawing;
    if (!d) return;
    const p = this.state === "draw" ? padTouch("right") : null;
    if (p) {
      const x = ((p[0] + 1) / 2) * d.ink.width, y = ((1 - p[1]) / 2) * d.ink.height;
      this.inkTo(x, y, !d.pad);
      this.placeCursor({ x, y });
      d.pad = { x, y };
    } else if (d.pad) {
      d.pad = null;
      d.stroke = null;
    }
    if (!this.drawing || !d.dirty) return;
    d.dirty = false;
    const g = d.comp.getContext("2d")!;
    g.clearRect(0, 0, d.comp.width, d.comp.height);
    g.drawImage(d.paper, 0, 0);
    g.drawImage(d.ink, 0, 0);
    d.tex.needsUpdate = true;
  }

  /**
   * The writing things. On the nightstand they lie still; taken up, they float as a bunch low in front of you, fanned
   * out like they're in your other hand — the one you'd write with stands up front, a little nearer, and glows.
   */
  private tickInstruments(dt: number) {
    if (!this.insHomeQ.length) this.insHomeQ = this.instruments.map((i) => i.group.quaternion.clone());
    const up = this.pensOut && (this.state === "cable" || this.state === "stack" || this.state === "inspect" || this.state === "draw");
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion);
    const camUp = V(0, 1, 0).applyQuaternion(cam.quaternion);
    const wide = Math.min(1.6, cam.aspect) / 1.6;
    // pointing up and away, like pens held loosely in a fist
    const lean = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(-0.3, 0.9, -0.32).normalize());
    this.instruments.forEach((ins, i) => {
      const k = i - this.penIdx;
      const sel = up && k === 0;
      let pos: THREE.Vector3, q: THREE.Quaternion, s = 1;
      if (up) {
        const near = sel ? 0.36 : 0.39 + Math.abs(k) * 0.008;
        pos = cam.position
          .clone()
          .addScaledVector(fwd, near)
          .addScaledVector(right, (0.2 + k * 0.03) * wide)
          .addScaledVector(camUp, -0.145 + (sel ? 0.026 : -Math.abs(k) * 0.008));
        q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -k * 0.07)).multiply(lean);
        s = sel ? 0.95 : 0.8;
        ins.group.visible = Math.abs(k) <= 3;
      } else {
        pos = ins.home;
        q = this.insHomeQ[i];
        ins.group.visible = true;
      }
      ins.group.position.lerp(pos, damp(up ? 11 : 7, dt));
      ins.group.quaternion.slerp(q, damp(up ? 11 : 7, dt));
      ins.group.scale.setScalar(ins.group.scale.x + (s - ins.group.scale.x) * damp(10, dt));
      for (const m of ins.tinted) m.emissive.set(sel ? ins.col : "#000000").multiplyScalar(sel ? 0.35 : 0);
    });
  }

  /** the tape that doesn't exist won't go in: it shakes in your hands */
  private refuse() {
    uiSound("end");
    if (this.settings.tapeSounds) this.clunk(0.3, 140);
    this.flash("NO SIGNAL");
    const shakes = [0.12, -0.2, 0.16, -0.1, 0.05, 0];
    shakes.forEach((a, i) => setTimeout(() => this.turn(a, 0, true), i * 60));
  }

  private putBack() {
    if (this.held) {
      applySnap(this.held.group, this.settings.ps2);
    }
    this.held = null;
    this.setState("stack");
  }

  /** a finger (mouse, touchscreen) is dragging the held tape */
  dragging = false;

  /**
   * Turn the held tape: `x` radians around the camera's up axis, `y` around its right axis. Turns compose in camera
   * space, so the tape can be spun any way at all (a trackball). `now` applies it at once (finger tracking) instead of
   * easing to it (button flips).
   */
  turn(x: number, y: number, now = false) {
    if ((!this.held && this.state !== "keyboard") || (!x && !y)) return;
    const r = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), x).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), y));
    this.spinT.premultiply(r);
    this.spinT.normalize();
    if (now) this.spinQ.premultiply(r).normalize();
  }

  /** the finger lifted: keep spinning only if it was still moving (a flick) */
  release(flick: boolean) {
    this.dragging = false;
    if (!flick) this.spinV = { x: 0, y: 0 };
  }

  /** a drag from the mouse or touchscreen, in screen pixels (and its speed for the flick) */
  drag(dx: number, dy: number, dt = 1 / 60) {
    const k = 0.011;
    this.turn(dx * k, dy * k, true);
    this.spinV = { x: (dx * k) / Math.max(dt, 1 / 120), y: (dy * k) / Math.max(dt, 1 / 120) };
  }

  /** where the held tape floats: in front of the camera, a little left, turned by the player */
  private holdPose(pos: THREE.Vector3, q: THREE.Quaternion) {
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion);
    const up = V(0, 1, 0).applyQuaternion(cam.quaternion);
    const drawing = this.state === "draw";
    const near = drawing ? (this.camera.aspect < 1.2 ? 0.36 : 0.27) : this.camera.aspect < 1.2 ? 0.44 : 0.34;
    const side = drawing || this.state === "typing" ? 0 : -0.085;
    pos.copy(cam.position).addScaledVector(fwd, near).addScaledVector(right, (side * Math.min(1.6, this.camera.aspect)) / 1.6).addScaledVector(up, drawing ? 0.03 : this.state === "typing" ? 0.07 : -0.01);
    q.copy(cam.quaternion).multiply(this.spinQ).multiply(HOLD_BASE);
  }

  private insert() {
    const t = this.held;
    if (!t) return;
    const cas = t.cassette;
    this.loaded = t;
    this.state = "inserting";
    this.hooks.onState("inserting");
    applySnap(cas, false);
    cas.visible = true;
    cas.position.set(0, 0, 0);
    cas.quaternion.identity();
    const out = t.cassetteOut();
    const lid = t.opens === "lid";
    const bare = t.opens === "none"; // a page tape: no case, the cassette itself goes straight in
    const approach = SLOT.pos.clone().add(V(0, 0.004, 0.17));
    const inside = SLOT.pos.clone().add(V(0, 0, -CASSETTE.d / 2 - 0.012));
    const flat = new THREE.Quaternion();
    const start = new THREE.Vector3();
    const startQ = new THREE.Quaternion();
    const ctrl = new THREE.Vector3();
    const lifted = out.clone().multiplyScalar(lid ? 1.9 : 1.6);
    const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
    const bounce = (x: number) => 1 - Math.exp(-6 * clamp01(x)) * Math.cos(clamp01(x) * 14);
    let released = false, clicked = false, swapped = false, shut = -1, homed = false;
    let opened = false, slid = false, atSlot = false;
    // the case goes down in front of the VCR and opens; the cassette comes up out of it (or slides out of the
    // slipcover), the case snaps shut and goes home while the cassette swings over to the slot. The door gives as the
    // cassette meets it, the machine takes it the last bit (faster), the door springs shut, the motor whirrs.
    if (!bare) this.holdOverride = CASE_SPOT;
    const R0 = bare ? 0 : 1.05; // when the cassette leaves its case
    this.seq = {
      t: 0,
      dur: R0 + 2.0,
      step: (k) => {
        if (!bare && k < R0) {
          if (lid && !opened && k >= .40) {
            opened = true;
            this.tapeSound.play("caseOpen", "volume");
          }
          if (!slid && k >= (lid ? .63 : .45)) {
            slid = true;
            this.tapeSound.play("slideOut", "volume");
          }
          if (lid) t.setLid(ease(clamp01((k - 0.4) / 0.4)));
          const a = ease(clamp01((k - (lid ? 0.62 : 0.45)) / (lid ? 0.43 : 0.6)));
          cas.position.copy(lifted).multiplyScalar(a);
          if (lid) cas.rotation.z = -0.2 * a; // tipped up a little as it's lifted out
          return;
        }
        if (!released) {
          released = true;
          // hand the cassette to the room at exactly where it is
          t.group.updateMatrixWorld(true);
          cas.getWorldPosition(start);
          cas.getWorldQuaternion(startQ);
          this.scene.attach(cas);
          cas.position.copy(start);
          cas.quaternion.copy(startQ);
          ctrl.lerpVectors(start, approach, 0.5).y += 0.09;
          if (bare) {
            this.held = null;
            this.holdOverride = null;
          }
        }
        const k2 = k - R0;
        // the empty case snaps shut and goes back to its stack
        if (!bare) {
          if (lid) t.setLid(1 - Math.pow(clamp01(k2 / 0.26), 2.2));
          if (k2 > 0.26 && !homed) {
            homed = true;
            if (lid) this.tapeSound.play("snap", "volume");
            this.held = null;
            this.holdOverride = null;
            applySnap(t.base, this.settings.ps2);
            applySnap(t.lid, this.settings.ps2);
          }
        }
        if (k2 < 0.7) {
          // over to the slot along an arc, levelling out as it goes
          const a = ease(k2 / 0.7);
          const u = 1 - a;
          cas.position.set(0, 0, 0).addScaledVector(start, u * u).addScaledVector(ctrl, 2 * u * a).addScaledVector(approach, a * a);
          cas.quaternion.slerpQuaternions(startQ, flat, Math.min(1, a * 1.2));
        } else if (k2 < 1.22) {
          // in: pushed gently, then the machine grabs it and pulls it the rest of the way
          const b = clamp01((k2 - 0.7) / 0.52);
          const s = b < 0.55 ? 0.45 * ease(b / 0.55) : 0.45 + 0.55 * Math.pow((b - 0.55) / 0.45, 1.6);
          cas.position.lerpVectors(approach, inside, s);
          cas.quaternion.copy(flat);
          // the door gives as the cassette's front edge pushes it in
          const front = cas.position.z - CASSETTE.d / 2;
          this.room.vcrDoor.rotation.x = -1.25 * ease(clamp01((SLOT.pos.z + 0.004 - front) / 0.035));
          if (!atSlot && b > .18) {
            atSlot = true;
            this.tapeSound.play("slot", "tvVolume");
          }
          if (!clicked && b > 0.55) {
            clicked = true;
            this.tapeSound.play("transport", "tvVolume");
          }
        } else {
          cas.visible = false;
          if (shut < 0) {
            shut = k2;
            this.tapeSound.play("door", "tvVolume");
            drawVcr(this.room, "0:00:00", true);
            this.cable.off();
          }
          this.room.vcrDoor.rotation.x = -1.25 * (1 - bounce((k2 - shut) / 0.3));
        }
        if (k2 > 1.4 && !swapped) {
          swapped = true;
          this.noise = 1;
          this.counter = 0;
          this.item = 0;
          this.dirty();
        }
      },
      done: () => {
        this.room.vcrDoor.rotation.x = 0;
        t.setLid(0);
        this.held = null;
        this.holdOverride = null;
        if (t.system) this.sysLines = this.pageLines(t.system);
        this.setState("preview");
        // a page tape needs no menu: static on the TV for a moment, then its page
        if (t.system)
          setTimeout(() => {
            if (!this.disposed && this.loaded === t && this.state === "preview") this.openSystem(t);
          }, 900);
      },
    };
  }

  /** A page tape plays on the TV glass. ThemeHub reserves triggers for theme switching. */
  pageOpen = false;
  pageFull = false;
  togglePageFull() {
    if (!this.pageOpen) return;
    this.pageFull = !this.pageFull;
    uiSound("tab");
  }
  private lastPageRect = "-";
  private pageQuad: { x: number; y: number }[] | null = null;
  /** keep the page on the glass as the camera settles (or on the whole screen) */
  private placePage() {
    let q: { x: number; y: number }[] | null = null;
    if (this.pageOpen) {
      if (this.pageFull) {
        const b = this.host.getBoundingClientRect();
        q = [{ x: b.left, y: b.top }, { x: b.right, y: b.top }, { x: b.left, y: b.bottom }, { x: b.right, y: b.bottom }];
      } else q = this.glassQuad();
    }
    this.pageQuad = q;
    const key = q ? q.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(";") + this.pageFull : "";
    if (key === this.lastPageRect) return;
    this.lastPageRect = key;
    this.hooks.onPageRect?.(q, this.pageFull);
  }

  /** the TV glass's four corners on screen (top-left, top-right, bottom-left, bottom-right), from any angle; null when
   *  the glass is behind the camera or turned away */
  private glassQuad(): { x: number; y: number }[] | null {
    const c = SCREEN.center;
    const z = c.z + SCREEN.bulge * 0.4;
    const hw = (SCREEN.w / 2) * 0.93, hh = (SCREEN.h / 2) * 0.92;
    const pts = [V(c.x - hw, c.y + hh, z), V(c.x + hw, c.y + hh, z), V(c.x - hw, c.y - hh, z), V(c.x + hw, c.y - hh, z)].map((p) => this.project(p));
    if (pts.some((p) => p.z > 1 || p.z < -1)) return null;
    // facing us: top-left → top-right → bottom-left turns the same way as on a flat screen
    const cross = (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y) - (pts[1].y - pts[0].y) * (pts[2].x - pts[0].x);
    if (cross <= 0) return null;
    return pts.map((p) => ({ x: p.x, y: p.y }));
  }

  setCartridgeIntegration(enabled: boolean) {
    this.room.n64.group.visible = enabled;
    if (enabled) {
      this.cartridgeHighlightPending = !this.cartridgeHighlighted;
    } else {
      this.cartridgeHighlightPending = false;
      this.room.n64.setCartridge(null);
      if (ANGLES[this.angle].name === N64_ANGLE) this.angle = 0;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  setDetectedCartridge(cartridge: CartridgeDisplay | null) {
    this.room.n64.setCartridge(cartridge);
  }

  /** L1 / R1: the next camera angle */
  stepAngle(d: number) {
    const count = this.room.n64.group.visible ? ANGLES.length : ANGLES.length - 1;
    this.angle = (this.angle + (d > 0 ? 1 : count - 1)) % count;
    if (ANGLES[this.angle].name === N64_ANGLE) {
      this.cartridgeHighlightPending = false;
      this.cartridgeHighlighted = true;
    }
    const n = ANGLES[this.angle].name;
    // the angles that lead somewhere say how
    this.flash(n === "BED" ? "BED · Ⓐ LIE DOWN" : n === "BOOMBOX" ? "BOOMBOX · Ⓐ BUTTONS" : n);
    uiSound("tab");
  }
  private openSystem(t: Tape) {
    if (t.system === "settings" && !this.hooks.page) return;
    uiSound("open");
    if (this.hooks.page) {
      this.pageOpen = true;
      this.lastPageRect = "-";
      this.dirty();
      this.hooks.page(t.system as SteamPage);
      this.hooks.onPageVolume?.(this.outputVolume);
    } else this.hooks.nav(t.system as SteamPage);
  }

  /** the page's B: the picture goes, the tape comes out */
  closePage() {
    if (!this.pageOpen) return;
    this.pageOpen = false;
    this.hooks.page?.(null);
    this.pageFull = false;
    this.dirty();
    if (this.loaded?.system && this.state === "preview") this.eject();
  }

  private setMix(row: (typeof MIX_ROWS)[number], value: number) {
    updateSettings({ [row.key]: clamp(Math.round(value), 0, row.max) });
    this.dirty();
  }

  private sysLines: string[] = [];
  /** what a page tape's TV page lists */
  private pageLines(page: string): string[] {
    const games = this.hooks.games();
    const hrs = (m: number) => (m ? `${(m / 60).toFixed(m < 600 ? 1 : 0)} H` : "NEW");
    switch (page) {
      case "library":
        return games.slice(0, 6).map((g) => `${g.name.slice(0, 26)}  ${hrs(g.mins)}`);
      case "friends": {
        const on = this.hooks.friends?.() ?? [];
        return on.length ? on.slice(0, 6) : ["NOBODY ON THE LINE RIGHT NOW", "TRY AGAIN LATER"];
      }
      case "store":
        return ["THOUSANDS OF TAPES IN STOCK", "WEEKLY SPECIALS", "THE TOP SELLERS", "WISHLIST SALES", "GIFT CARDS AVAILABLE"];
      case "downloads":
        return ["UPDATES AND NEW INSTALLS", "QUEUED OVERNIGHT", `${games.filter((g) => !g.installed).length} TAPES NOT INSTALLED`];
      case "screenshots":
        return ["EVERY SNAPSHOT YOU TOOK", "SORTED BY GAME", "SHARE THEM WITH FRIENDS"];
      case "settings":
        return ["PICTURE", "SOUND", "CONTROLLER", "INTERNET", "SYSTEM"];
      case "trailers":
        return ["GAMES YOU MIGHT LIKE", "FROM YOUR WISHLIST", "AND MORE LIKE WHAT YOU PLAY"];
      case "internet":
        return ["DIALING IN…", "THE INFORMATION SUPERHIGHWAY", "WORLD WIDE WEB"];
      default:
        return [];
    }
  }

  private eject(toCable = false) {
    const t = this.loaded;
    if (!t) return;
    this.webStop();
    this.tapeSound.play("eject", "tvVolume");
    const cas = t.cassette;
    this.scene.attach(cas);
    applySnap(cas, false);
    const inside = SLOT.pos.clone().add(V(0, 0, -CASSETTE.d / 2 - 0.012));
    cas.position.copy(inside);
    cas.quaternion.identity();
    cas.visible = true;
    this.state = "ejecting";
    this.hooks.onState("ejecting");
    this.noise = 1;
    drawVcr(this.room, "EJECT", false);
    // its case comes off the stack and waits, open, in front of the VCR
    this.spinT.identity();
    this.spinQ.identity();
    this.spinV = { x: 0, y: 0 };
    this.held = t;
    this.holdOverride = CASE_SPOT;
    applySnap(t.group, false);
    const lid = t.opens === "lid";
    const outLocal = t.cassetteOut();
    let tuned = false;
    const from = new THREE.Vector3();
    const fromQ = new THREE.Quaternion();
    // the VCR pushes the cassette half out (a springy shove that knocks the door open), it waits there a beat, then it's
    // pulled clear and the door springs shut behind it with a clack. Its case has come up off the stack meanwhile and
    // opened; the cassette swings over in an arc, turning to line up, stops at the case's mouth, slides in and seats with
    // a click; the lid snaps shut (faster as it goes) and the case jolts in your hands, then goes home.
    const half = SLOT.pos.clone().add(V(0, 0, 0.075));
    const clear = SLOT.pos.clone().add(V(0, 0.012, 0.2));
    const backOut = (x: number) => {
      const c = 1.9;
      const y = Math.min(1, Math.max(0, x)) - 1;
      return 1 + (c + 1) * y * y * y + c * y * y;
    };
    const bounce = (x: number) => {
      // a door on a spring: shuts, rebounds a little, settles
      x = Math.min(1, Math.max(0, x));
      return 1 - Math.exp(-6 * x) * Math.cos(x * 14);
    };
    const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
    let shutAt = -1, seated = false, snapped = false, opened = false, slid = false;
    const pre = outLocal.clone().multiplyScalar(lid ? 1.9 : 1.6);
    const ctrl = new THREE.Vector3(), toW = new THREE.Vector3();
    this.seq = {
      t: 0,
      dur: 3.05,
      step: (k) => {
        const front = () => cas.position.z + CASSETTE.d / 2;
        if (k < 0.82) {
          if (k < 0.42) cas.position.lerpVectors(inside, half, backOut(k / 0.42));
          else if (k < 0.52) cas.position.copy(half);
          else {
            const a = ease((k - 0.52) / 0.3);
            cas.position.lerpVectors(half, clear, a);
            cas.rotation.x = -0.12 * Math.sin(a * Math.PI);
          }
          // the door: pushed open by the cassette's front edge; once the cassette's back has cleared the slot it springs shut
          const back = cas.position.z - CASSETTE.d / 2;
          if (shutAt < 0 && back > SLOT.pos.z + 0.004) {
            shutAt = k;
            this.tapeSound.play("door", "tvVolume");
          }
          if (shutAt >= 0) this.room.vcrDoor.rotation.x = -1.25 * (1 - bounce((k - shutAt) / 0.3));
          else this.room.vcrDoor.rotation.x = -1.25 * ease(clamp01((front() - (SLOT.pos.z - 0.012)) / 0.03));
          from.copy(cas.position);
          fromQ.copy(cas.quaternion);
        } else if (k < 1.75) {
          if (shutAt >= 0) this.room.vcrDoor.rotation.x = -1.25 * (1 - bounce((k - shutAt) / 0.3));
          if (lid) {
            if (!opened) {
              opened = true;
              this.tapeSound.play("caseOpen", "volume");
            }
            t.setLid(ease(clamp01((k - 0.7) / 0.45)));
          }
          // over to its case's mouth along an arc, turning to line up as it goes (the turn finishes a little early)
          const a = ease((k - 0.82) / 0.93);
          t.group.updateMatrixWorld(true);
          toW.copy(pre);
          t.group.localToWorld(toW);
          const toQ = t.group.getWorldQuaternion(new THREE.Quaternion());
          ctrl.lerpVectors(from, toW, 0.5).y += 0.1;
          const u = 1 - a;
          cas.position.set(0, 0, 0).addScaledVector(from, u * u).addScaledVector(ctrl, 2 * u * a).addScaledVector(toW, a * a);
          cas.quaternion.slerpQuaternions(fromQ, toQ, Math.min(1, a * 1.25));
        } else if (k < 2.25) {
          this.room.vcrDoor.rotation.x = 0;
          if (cas.parent !== t.group) {
            t.group.attach(cas);
            cas.quaternion.identity();
          }
          // in it slides, quick at first, then seats home with a click
          if (!lid && !t.system && !slid) {
            slid = true;
            this.tapeSound.play("slideIn", "volume");
          }
          const a = clamp01((k - 1.75) / 0.42);
          const s = 1 - Math.pow(1 - a, 3);
          cas.position.copy(pre).multiplyScalar(1 - s);
          if (lid) cas.rotation.z = -0.18 * (1 - s);
          if (a >= 1 && !seated) {
            seated = true;
            if (lid) this.tapeSound.play("seat", "volume");
          }
        } else {
          cas.position.set(0, 0, 0);
          cas.rotation.set(0, 0, 0);
          // the lid falls shut, faster as it goes
          if (lid) t.setLid(1 - Math.pow(clamp01((k - 2.25) / 0.28), 2.2));
          if (k > 2.53 && !snapped) {
            snapped = true;
            if (!t.system) this.tapeSound.play(lid ? "snap" : "rest", "volume");
            // the case jolts with the snap (it settles back on its own)
            t.group.position.y -= 0.008;
          }
          if (k > 2.72 && this.held === t) {
            cas.visible = !!t.system; // a page tape is its cassette
            this.held = null;
            this.holdOverride = null;
            applySnap(t.group, this.settings.ps2);
          }
        }
        if (k > 0.3 && !tuned) {
          tuned = true;
          this.loaded = null;
          this.tuneCable();
          this.dirty();
        }
      },
      done: () => {
        if (cas.parent !== t.group) t.group.attach(cas);
        cas.position.set(0, 0, 0);
        cas.quaternion.identity();
        cas.visible = !!t.system;
        t.setLid(0);
        this.held = null;
        this.holdOverride = null;
        this.room.vcrDoor.rotation.x = 0;
        drawVcr(this.room, "--:--", false);
        const si = this.stacks.findIndex((s) => s.includes(t));
        if (si >= 0) this.sel = { stack: si, level: this.stacks[si].indexOf(t) };
        this.setState(toCable ? "cable" : "stack");
      },
    };
  }

  private play() {
    const t = this.loaded;
    if (!t) return;
    if (!t.game.installed) return this.hooks.launch(t.game);
    uiSound("launch");
    this.setState("launching");
    this.seq = {
      t: 0,
      dur: 1.8,
      step: () => this.dirty(),
      done: () => {
        this.setState("preview");
        this.hooks.launch(t.game);
      },
    };
  }

  private watch() {
    if (!this.settings.cable) return uiSound("end");
    uiSound("open");
    if (!this.cable.available || !this.cable.tuned || (!this.cableStat?.s.ok && this.cableNote.startsWith("NO SIGNAL"))) {
      // no browser view in this Steam: open the channel in Steam's own web browser
      this.hooks.nav("cable", this.cableTarget);
      return;
    }
    this.setState("watch");
  }

  // ───────────── the desk lamp ─────────────
  toggleLamp() {
    const on = !this.settings.lamp;
    updateSettings({ lamp: on });
    this.lampSound(on ? "on" : "off", 1); // the switch's click
    // switching on, an old bulb sputters: a few uneven flashes before it catches (a new pattern every time)
    this.lampFlicker = null;
    if (on) {
      const steps: [number, number][] = [[0.06 + Math.random() * 0.08, 0]];
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        steps.push([0.03 + Math.random() * 0.07, 0.35 + Math.random() * 0.65]);
        steps.push([0.04 + Math.random() * (i === n - 1 ? 0.25 : 0.14), Math.random() < 0.3 ? 0.08 : 0]);
      }
      this.lampFlicker = { t: 0, steps, at: -1 };
    }
  }

  private lampFlicker: { t: number; steps: [number, number][]; at: number } | null = null;
  /** the ceiling light, 0 off … 1 on */
  private ceil = 0;

  /** flick the switch on the left wall: the ceiling light on or off */
  toggleCeiling() {
    updateSettings({ roomLight: !this.settings.roomLight });
    this.lampSound(this.settings.roomLight ? "on" : "off", 1.2);
  }

  // ───────────── the portrait across from the bed ─────────────
  /** how many times the Half-Life 3 case has been picked up (this time round) */
  private hl3Lifts = 0;
  private portraitGroup: THREE.Group | null = null;
  private portrait: { c: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: THREE.Texture; img: HTMLImageElement } | null = null;
  /** a framed photo on the far wall, the one you face from the bed: printed blocky with the PS2 look, sharp without.
   *  Not there until it's been found, and it can be put away again the same way (see pickUp). */
  private buildPortrait() {
    const grp = new THREE.Group();
    this.portraitGroup = grp;
    grp.visible = !!this.settings.portrait;
    grp.position.set(0.9, 1.55, ROOM.back + ROOM.d - 0.004);
    grp.rotation.y = Math.PI; // facing into the room
    this.room.group.add(grp);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.1, 0.035), new THREE.MeshLambertMaterial({ color: 0x2a1a10 }));
    frame.position.z = 0.0175;
    grp.add(frame);
    const mount = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.02), new THREE.MeshLambertMaterial({ color: 0xe8e2d2 }));
    mount.position.z = 0.0355;
    grp.add(mount);
    const [c, g] = canvas(320, 480);
    const tex = texFrom(c);
    // lit by a little brass picture lamp over the frame (so it reads across the dark room)
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.32 }));
    photo.position.z = 0.036;
    grp.add(photo);
    const brass = new THREE.MeshLambertMaterial({ color: 0xb08a48, emissive: 0x2a1c08 });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), brass);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0.6, 0.05);
    grp.add(arm);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 12, 1, false, 0, Math.PI), brass);
    shade.rotation.set(0, 0, Math.PI / 2);
    shade.position.set(0, 0.6, 0.1);
    grp.add(shade);
    const img = new Image();
    this.portrait = { c, g, tex, img };
    img.onload = () => this.paintPortrait();
    // The standalone release uses a personal photograph here.
    g.fillStyle = "#20213b";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#d6c6ef";
    g.font = "24px monospace";
    g.textAlign = "center";
    g.fillText("RETROVISION", c.width / 2, c.height / 2);
    tex.needsUpdate = true;
  }

  private paintPortrait() {
    const p = this.portrait;
    if (!p || !p.img.complete || !p.img.naturalWidth) return;
    p.g.drawImage(p.img, 0, 0, p.c.width, p.c.height);
    // with the PS2 look (and its pixelated prints): big blocks and 15-bit colour, drawn with hard pixel edges
    ps2Texture(p.g, 0, 0, p.c.width, p.c.height, 7);
    const blocky = this.settings.ps2 && this.settings.pixelCovers !== false;
    p.tex.magFilter = blocky ? THREE.NearestFilter : THREE.LinearFilter;
    p.tex.minFilter = blocky ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
    p.tex.needsUpdate = true;
  }

  // ───────────── the bed: lie down and look at the ceiling ─────────────
  private bedBack: State = "cable";
  private bedAt = -1e9;
  /** getting up: when it began (-1: lying, or not in bed) */
  private bedLeaving = -1;

  /** sit on the edge of the bed, then lie back on the pillow and look up (at the fan turning) */
  lieDown() {
    if (this.state === "bed") return;
    this.bedBack = this.state === "stack" ? "cable" : this.state;
    this.bedAt = this.time;
    this.bedLeaving = -1;
    this.setState("bed");
    this.rustle(0.9);
    setTimeout(() => this.state === "bed" && this.bedLeaving < 0 && this.rustle(1.4), BED_SIT_T * 1000);
  }

  /** sit up, then stand and go back to where you were */
  private getUp() {
    if (this.bedLeaving >= 0) return;
    this.bedLeaving = this.time;
    this.rustle(1);
    setTimeout(() => {
      if (this.state !== "bed") return;
      this.bedLeaving = -1;
      this.setState(this.bedBack);
    }, 900);
  }

  /** the bedclothes as you move on them: a soft, brief swish of cloth */
  private rustle(len: number) {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    const sr = c.sampleRate, n = Math.floor(sr * len);
    const buf = c.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // swells and settles, grainy as cloth drags on cloth
      const env = Math.sin(Math.PI * t) ** 1.5 * (0.6 + 0.4 * Math.sin(t * 23 + Math.sin(t * 7) * 3));
      b = b * 0.6 + (Math.random() * 2 - 1) * 0.4;
      d[i] = b * env;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 0.5;
    const g = c.createGain();
    g.gain.value = 0.16 * (this.settings.volume / 100);
    src.connect(bp).connect(g).connect(c.destination);
    src.start();
  }

  // ───────────── the calendar: the ringed day is the weather ─────────────
  private calBack: State = "stack";
  private calDirty = true;
  private calMinute = -1;

  private openCalendar() {
    this.calBack = this.state === "cable" ? "cable" : "stack";
    this.calendar.hover = this.calendar.sel || new Date().getDate();
    this.calDirty = true;
    uiSound("open");
    this.setState("calendar");
  }

  private closeCalendar() {
    this.calendar.hover = 0;
    this.calDirty = true;
    uiSound("back");
    this.setState(this.calBack);
  }

  private calDayAt(clientX: number, clientY: number) {
    const hit = this.ray(clientX, clientY).intersectObject(this.calendar.mesh, false)[0];
    return hit?.uv ? this.calendar.dayAt(hit.uv) : 0;
  }

  /** ring a day in red: its weather becomes the room's */
  private chooseDay(d: number) {
    const cal = this.calendar;
    if (!cal.days[d] || (d === cal.sel && cal.days[d] === weatherOf(this.settings))) return uiSound("end");
    cal.circle(d);
    cal.hover = d;
    this.calDirty = true;
    this.markerSqueak();
    const w = cal.days[d];
    updateSettings({ calDay: d, ...weatherPatch(w) });
    this.flash(WEATHER_NAMES[w]);
  }

  /** the weather was set some other way (Quick Access): the ring moves to a day that matches it */
  private syncCalendar() {
    const cal = this.calendar;
    if (!cal) return;
    const s = this.settings;
    const want: DayWeather = weatherOf(s);
    const today = new Date().getDate();
    let d = s.calDay && cal.days[s.calDay] === want ? s.calDay : cal.days[cal.sel] === want ? cal.sel : cal.nearest(want, today);
    if (!d) d = today;
    if (d !== cal.sel) {
      cal.sel = d;
      cal.ring = 1;
      this.calDirty = true;
    }
  }

  private tickCalendar(dt: number) {
    const cal = this.calendar;
    const now = new Date();
    if (now.getMinutes() !== this.calMinute) {
      this.calMinute = now.getMinutes();
      if (cal.setMonth(now)) this.syncCalendar();
      this.calDirty = true;
    }
    if (cal.ring < 1) {
      cal.ring = Math.min(1, cal.ring + dt / 0.42);
      this.calDirty = true;
    }
    if (!this.calDirty) return;
    this.calDirty = false;
    cal.draw(now.getDate());
  }

  /** a felt marker going round: two quick squeaks */
  private markerSqueak() {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    const v = this.settings.volume / 100;
    for (const [at, f] of [[0, 2300], [0.16, 2700]] as const) {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, c.currentTime + at);
      o.frequency.linearRampToValueAtTime(f * 1.25, c.currentTime + at + 0.14);
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f * 1.1;
      bp.Q.value = 6;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, c.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.05 * v, c.currentTime + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + 0.15);
      o.connect(bp).connect(g).connect(c.destination);
      o.start(c.currentTime + at);
      o.stop(c.currentTime + at + 0.16);
    }
  }

  // ───────────── the remote ─────────────
  /** its place in the top drawer: lying across it, face up */
  private remoteDrawerPose() {
    const d = this.room.drawers[2];
    d.group.updateMatrixWorld(true);
    const pos = d.group.localToWorld(V(0.02, 0.019, -0.165));
    const q = d.group.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2 + 0.18));
    return { pos, q };
  }

  /** in your hand at the bottom-right of the view, pointed at the TV, its face toward you (lowered out of the way while
   *  you're busy with something else in your hands) */
  private remoteHandPose() {
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const right = V(1, 0, 0).applyQuaternion(cam.quaternion);
    const up = V(0, 1, 0).applyQuaternion(cam.quaternion);
    const wide = Math.min(1.6, cam.aspect) / 1.6;
    const busy = this.state === "draw" || this.state === "typing" || this.state === "keyboard" || this.state === "calendar" || this.state === "binder" || this.pageFull || !!this.held;
    const pos = cam.position.clone().addScaledVector(fwd, 0.4).addScaledVector(right, 0.2 * wide).addScaledVector(up, busy ? -0.5 : -0.06);
    const q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.22)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2 - 0.5));
    return { pos, q };
  }

  private tickRemote(dt: number) {
    const r = this.remote;
    r.remoteOnly = !!this.settings.remoteOnly;
    r.tick(dt, r.inHand ? this.remoteHandPose() : this.remoteDrawerPose());
  }

  /** a Deck button was pressed: the remote in your hand shows it */
  mirror(b: string) {
    if (this.remote.inHand && MIRROR[b]) this.remote.press(MIRROR[b]);
  }

  /** a click or touch on the remote: take it out of the drawer, or press one of its buttons. True if it was the remote. */
  remoteClick(clientX: number, clientY: number): boolean {
    const r = this.remote;
    const act = r.hit(this.ray(clientX, clientY));
    if (!act) return false;
    if (!r.inHand) {
      // only if you can see it: the drawer has to be open
      if (this.room.drawers[2].open < 0.5) return false;
      r.inHand = true;
      uiSound("open");
      this.clunk(0.12, 1400);
      this.room.drawers[2].want = 0;
      this.drawerSound(false);
      this.hooks.onRemote?.(true);
      return true;
    }
    if (act === "body") return true;
    this.remoteAct(act);
    return true;
  }

  private remoteAct(act: RemoteAct) {
    const r = this.remote;
    r.press(act);
    this.clunk(0.05, 2600); // the rubber button's soft click
    switch (act) {
      case "away": {
        // back in the drawer: it opens, the remote goes in, it shuts
        r.inHand = false;
        this.hooks.onRemote?.(false);
        const d = this.room.drawers[2];
        d.want = 1;
        this.drawerSound(true);
        setTimeout(() => {
          d.want = 0;
          this.drawerSound(false);
        }, 1300);
        return uiSound("close");
      }
      case "mode":
        updateSettings({ remoteOnly: !this.settings.remoteOnly });
        this.flash(this.settings.remoteOnly ? "TV CONTROL · REMOTE" : "TV CONTROL · BOTH");
        return uiSound("slider");
      case "volup":
      case "voldn": {
        const v = Math.max(0, Math.min(100, this.settings.tvVolume + (act === "volup" ? 10 : -10)));
        updateSettings({ tvVolume: v });
        this.showOutputVolume(v);
        return uiSound("slider");
      }
      case "chup":
      case "chdn":
        if (this.state === "cable" || this.state === "stack" || this.state === "watch") return this.surf(act === "chup" ? 1 : -1);
        if (this.pageOpen) return this.hooks.button?.(act === "chup" ? "right" : "left");
        return uiSound("end");
      case "eject":
        return this.hooks.button?.("eject");
      default:
        return this.hooks.button?.(act);
    }
  }

  /** EJECT on the remote: whatever's in the VCR comes out */
  ejectTape() {
    if (this.pageOpen) return this.closePage();
    if (this.loaded && this.state === "preview") this.eject();
    else uiSound("end");
  }

  // ───────────── the boombox and the CD binder ─────────────
  /** how many still pieces were baked into how many (for checking) */
  mergedNote = "";
  boombox!: Boombox;
  binder!: Binder;
  private music = {
    tracks: [] as Track[],
    audio: null as HTMLAudioElement | null,
    on: false,
    /** the track on the disc in it (-1: empty) */
    disc: -1,
    playing: false,
    rep: "ALL" as "ALL" | "ONE" | "OFF",
    /** reading a disc just put in, until this time */
    readingUntil: 0,
    msg: "",
    msgUntil: 0,
    /** the analyser the sound goes through, and what it last heard (bass 0…1, the display's columns and their tops) */
    an: null as { node: AnalyserNode; data: Uint8Array<ArrayBuffer>; bass: number; cols: number[]; peaks: number[] } | null,
  };
  private boomBack: State = "cable";
  private binderBack: State = "cable";
  /** 0 in its drawer … 1 open in front of you */
  private binderOut = 0;
  private binderWant = 0;
  private discFly: { mesh: THREE.Group; t: number; from: { pos: THREE.Vector3; q: THREE.Quaternion }; track: number } | null = null;

  private focusBoombox() {
    if (this.state !== "boombox") this.boomBack = this.state === "stack" ? "stack" : "cable";
    this.boombox.sel = this.boombox.sel ?? "play";
    uiSound("open");
    this.setState("boombox");
  }

  private leaveBoombox() {
    uiSound("back");
    this.setState(this.boomBack);
  }

  private pressBoombox(b: Btn) {
    const bx = this.boombox;
    if (b === "b") return this.leaveBoombox();
    if (b === "l1" || b === "r1") return this.setState(this.boomBack), this.stepAngle(b === "r1" ? 1 : -1);
    if (b === "y") return this.openBinder();
    if (b === "x") return this.boomAct("play");
    if (b === "up" || b === "down" || b === "left" || b === "right") {
      const sel = bx.sel ?? "play";
      let r = BOOM_GRID.findIndex((row) => row.includes(sel));
      let c = BOOM_GRID[r].indexOf(sel);
      const r0 = r;
      if (b === "up") r = Math.max(0, r - 1);
      if (b === "down") r = Math.min(BOOM_GRID.length - 1, r + 1);
      // the rows aren't the same length: land on the button in about the same place across
      if (r !== r0) c = Math.round((c / (BOOM_GRID[r0].length - 1)) * (BOOM_GRID[r].length - 1));
      if (b === "left") c = Math.max(0, c - 1);
      if (b === "right") c = Math.min(BOOM_GRID[r].length - 1, c + 1);
      const to = BOOM_GRID[r][c];
      if (to === sel) return uiSound("end", 0.5);
      bx.sel = to;
      return uiSound("move", 0.5);
    }
    if (b === "a") return this.boomAct(bx.sel ?? "play");
  }

  /** the binder is the first thing along the ray (nothing of the nightstand, its drawers or the room in between) */
  private binderInFront(ray: THREE.Raycaster) {
    const first = ray.intersectObjects([this.binder.group, ...this.room.drawers.map((d) => d.group), this.room.group], true)[0];
    for (let o: THREE.Object3D | null = first?.object ?? null; o; o = o.parent) if (o === this.binder.group) return true;
    return false;
  }

  /** a click on the boombox or (in its open drawer) the binder; true if it was one of them */
  private boomTap(clientX: number, clientY: number): boolean {
    const ray = this.ray(clientX, clientY);
    if (this.state === "binder") {
      const h = this.binder.hit(ray);
      if (typeof h === "number") {
        if (h === this.binder.sel) this.chooseDisc(h);
        else if (this.binder.select(h)) uiSound("move", 0.5);
      } else if (!h) this.closeBinder();
      return true;
    }
    if (this.state !== "cable" && this.state !== "stack" && this.state !== "boombox") return false;
    const h = this.boombox.hit(ray);
    if (h) {
      if (this.state !== "boombox") {
        this.focusBoombox();
        return true;
      }
      if (h === "lid") this.boomAct("open");
      else if (h !== "body") {
        this.boombox.sel = h;
        this.boomAct(h);
      }
      return true;
    }
    if (this.state === "boombox") {
      this.leaveBoombox();
      return true;
    }
    // (only if it's the binder you see there: not through the drawer above it, or the nightstand)
    if (this.room.drawers[0].open > 0.5 && this.binder.hit(ray) && this.binderInFront(ray)) {
      this.openBinder();
      return true;
    }
    return false;
  }

  private boomMsg(m: string, secs = 1.2) {
    this.music.msg = m;
    this.music.msgUntil = this.time + secs;
  }

  private audio() {
    let a = this.music.audio;
    if (!a) {
      a = new Audio();
      a.preload = "auto";
      // read by the analyser below: the local music server allows it (CORS *), and without this the sound would be
      // unreadable (silence to the analyser)
      a.crossOrigin = "anonymous";
      a.addEventListener("ended", () => this.trackEnded());
      a.addEventListener("error", () => {
        if (!this.music.disc || this.music.disc < 0 || !a!.src) return;
        this.music.playing = false;
        this.boomMsg("NO PLAY", 2);
      });
      this.music.audio = a;
      // the sound goes through an analyser on its way out, so the speakers and the display can move with it
      const c = getAudio();
      if (c) {
        try {
          const node = c.createAnalyser();
          node.fftSize = 1024;
          node.smoothingTimeConstant = 0.55;
          c.createMediaElementSource(a).connect(node);
          node.connect(c.destination);
          this.music.an = { node, data: new Uint8Array(node.frequencyBinCount), bass: 0, cols: new Array(COLS).fill(0), peaks: new Array(COLS).fill(0) };
        } catch {}
      }
    }
    a.volume = Math.pow(Math.max(0, Math.min(10, this.settings.boomVol ?? 6)) / 10, 1.7);
    return a;
  }

  /**
   * What the music is doing right now: the bass (for the speakers) and the level in each of a few bands from low to
   * high (the display's columns), each 0…1. Falls quiet when nothing plays.
   */
  private musicLevels(dt: number, playing: boolean) {
    const an = this.music.an;
    if (!an) return null;
    const sr = getAudio()?.sampleRate ?? 48000;
    const binHz = sr / an.node.fftSize;
    if (playing) an.node.getByteFrequencyData(an.data);
    const band = (lo: number, hi: number) => {
      if (!playing) return 0;
      const a = Math.max(1, Math.floor(lo / binHz)), b = Math.max(a + 1, Math.ceil(hi / binHz));
      let m = 0;
      for (let i = a; i < b && i < an.data.length; i++) m = Math.max(m, an.data[i]);
      return m / 255;
    };
    // the bass punches the speakers: quick to push out, a little slower to settle back
    const bass = Math.max(0, (band(40, 140) - 0.45) / 0.55);
    an.bass += (bass - an.bass) * (bass > an.bass ? Math.min(1, dt * 30) : Math.min(1, dt * 9));
    // the columns: bands spaced evenly by pitch from 60 Hz to 12 kHz, the highs lifted a little (they're quieter);
    // each column jumps up, falls back slowly, and its top segment lingers a moment
    for (let i = 0; i < COLS; i++) {
      const lo = 60 * Math.pow(200, i / COLS), hi = 60 * Math.pow(200, (i + 1) / COLS);
      const v = Math.min(1, band(lo, hi) * (0.9 + i * 0.05));
      const lvl = Math.max(0, (v - 0.25) / 0.75);
      an.cols[i] = lvl > an.cols[i] ? lvl : Math.max(lvl, an.cols[i] - dt * 1.6);
      an.peaks[i] = an.cols[i] > an.peaks[i] ? an.cols[i] : Math.max(0, an.peaks[i] - dt * 0.6);
    }
    return an;
  }

  private trackEnded() {
    const m = this.music;
    if (m.rep === "ONE") {
      const a = this.audio();
      a.currentTime = 0;
      a.play().catch(() => {});
      return;
    }
    if (m.rep === "ALL" && m.tracks.length > 1) return this.loadDisc((m.disc + 1) % m.tracks.length, true);
    m.playing = false;
  }

  /** a disc goes in (or the next one, from the changer): its label on the spindle, its track ready to play */
  private loadDisc(i: number, play: boolean) {
    const m = this.music;
    const t = m.tracks[i];
    if (!t) return;
    m.disc = i;
    this.boombox.setDisc(texFrom(paintDisc(t.title, t.artist, i, 256)));
    const a = this.audio();
    a.src = t.url.startsWith("demo:") ? demoTrack(t.id) : t.url;
    m.readingUntil = this.time + 0.9;
    m.playing = false;
    if (getSettings().boomTrack !== i) updateSettings({ boomTrack: i });
    if (play)
      setTimeout(() => {
        if (this.music.disc === i && this.music.on) this.startPlaying();
      }, 900);
  }

  private startPlaying() {
    const a = this.audio();
    a.play()
      .then(() => (this.music.playing = true))
      .catch(() => {
        this.music.playing = false;
        this.boomMsg("NO PLAY", 2);
      });
    this.music.playing = true;
  }

  boomAct(act: BoomAct) {
    const m = this.music, bx = this.boombox;
    bx.press(act);
    this.clunk(0.05, 2600);
    if (act === "power") {
      m.on = !m.on;
      if (!m.on) {
        m.audio?.pause();
        m.playing = false;
      } else this.boomMsg("HELLO", 1);
      return uiSound(m.on ? "select" : "back", 0.5);
    }
    if (act === "open") {
      bx.lidWant = bx.lidWant > 0.5 ? 0 : 1;
      this.clunk(0.16, 900);
      if (bx.lidWant > 0.5 && m.playing) {
        m.audio?.pause();
        m.playing = false;
      }
      return;
    }
    if (!m.on) return uiSound("end", 0.5);
    switch (act) {
      case "play": {
        if (m.disc < 0) return this.boomMsg("NO DISC");
        if (bx.lidWant > 0.5) {
          // the lid shuts first, then it reads and plays
          bx.lidWant = 0;
          this.clunk(0.16, 900);
          m.readingUntil = this.time + 0.7;
          setTimeout(() => this.music.on && this.startPlaying(), 700);
          return;
        }
        if (m.playing) {
          m.audio?.pause();
          m.playing = false;
        } else this.startPlaying();
        return;
      }
      case "stop":
        if (m.audio) {
          m.audio.pause();
          m.audio.currentTime = 0;
        }
        m.playing = false;
        return;
      case "prev":
      case "next": {
        if (!m.tracks.length || m.disc < 0) return this.boomMsg("NO DISC");
        if (act === "prev" && m.audio && m.audio.currentTime > 3) {
          m.audio.currentTime = 0;
          return;
        }
        const n = m.tracks.length;
        return this.loadDisc((m.disc + (act === "next" ? 1 : n - 1)) % n, m.playing);
      }
      case "voldn":
      case "volup": {
        const v = Math.max(0, Math.min(10, (this.settings.boomVol ?? 6) + (act === "volup" ? 1 : -1)));
        updateSettings({ boomVol: v });
        this.audio();
        return this.boomMsg("VOL " + String(v).padStart(2, "0"));
      }
      case "rep":
        m.rep = m.rep === "ALL" ? "ONE" : m.rep === "ONE" ? "OFF" : "ALL";
        return this.boomMsg(m.rep === "OFF" ? "REP OFF" : "REP " + m.rep);
    }
  }

  // the binder: out of the bottom drawer, open in front of you, a disc out of it and into the boombox
  private binderDrawerPose() {
    const d = this.room.drawers[0];
    d.group.updateMatrixWorld(true);
    // lying shut, face up; it lies off to one side of its spine, so the spine sits left of the drawer's middle
    const pos = d.group.localToWorld(V(-Binder.HALF, 0.016, -0.2));
    const q = d.group.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2));
    return { pos, q };
  }

  private binderHandPose() {
    const cam = this.camera;
    const fwd = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = V(0, 1, 0).applyQuaternion(cam.quaternion);
    // far enough that both pages fit across the view
    const span = Binder.HALF * 4 + 0.03;
    const dist = (span / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * Math.min(cam.aspect, 1.7))) * 1.06;
    const pos = cam.position.clone().addScaledVector(fwd, dist).addScaledVector(up, 0.012);
    // a little tipped back, as you'd hold it
    const q = cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.12));
    return { pos, q };
  }

  private openBinder() {
    if (this.state === "binder") return;
    this.binderBack = this.state === "boombox" ? "boombox" : this.state === "stack" ? "stack" : "cable";
    const d = this.room.drawers[0];
    if (d.want < 0.5) {
      d.want = 1;
      this.drawerSound(true);
    }
    this.binderWant = 1;
    uiSound("open");
    this.setState("binder");
  }

  private closeBinder(to?: State) {
    this.binderWant = 0;
    this.binder.openWant = 0;
    uiSound("back");
    this.setState(to ?? this.binderBack);
  }

  private pressBinder(b: Btn) {
    const bd = this.binder;
    if (b === "b") return this.closeBinder();
    if (b === "l1" || b === "r1") return bd.turn(b === "r1" ? 1 : -1) ? uiSound("tab") : uiSound("end", 0.5);
    if (b === "up" || b === "down" || b === "left" || b === "right") return bd.step(b) ? uiSound("move", 0.5) : uiSound("end", 0.5);
    if (b === "a") return this.chooseDisc(bd.sel);
  }

  /** take a disc out of its sleeve: the binder goes away, the boombox's lid opens and the disc drops onto the spindle */
  private chooseDisc(i: number) {
    const t = this.music.tracks[i];
    if (!t || this.discFly) return uiSound("end");
    const from = this.binder.sleeveWorld(i);
    // a disc lies in the page: its top (+y) out of the page (+z)
    const q = from.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
    const mesh = buildDisc(texFrom(paintDisc(t.title, t.artist, i, 256)));
    mesh.position.copy(from.pos);
    mesh.quaternion.copy(q);
    this.scene.add(mesh);
    this.discFly = { mesh, t: 0, from: { pos: from.pos.clone(), q }, track: i };
    // the disc that was in it goes back in its sleeve
    if (this.music.disc >= 0) {
      this.music.audio?.pause();
      this.music.playing = false;
      this.boombox.setDisc(null);
      this.music.disc = -1;
    }
    if (this.binderBack !== "boombox") this.boomBack = this.binderBack;
    this.closeBinder("boombox");
    this.boombox.lidWant = 1;
    this.clunk(0.16, 900);
    uiSound("select");
  }

  private tickBoombox(dt: number) {
    const m = this.music, bx = this.boombox;
    // the binder between its drawer and your hands, opening once it's up
    this.binderOut += (this.binderWant - this.binderOut) * damp(4.5, dt);
    if (Math.abs(this.binderWant - this.binderOut) < 0.002) this.binderOut = this.binderWant;
    this.binder.openWant = this.binderWant > 0.5 && this.binderOut > 0.8 ? 1 : 0;
    if (this.binderOut > 0.0005 || this.binderWant > 0) {
      const a = this.binderDrawerPose(), h = this.binderHandPose();
      // it comes up out of the drawer first, then to you
      const k = this.binderOut * this.binderOut * (3 - 2 * this.binderOut);
      const lift = Math.sin(Math.PI * k) * 0.18;
      this.binder.group.position.copy(a.pos).lerp(h.pos, k).add(V(0, lift, 0));
      this.binder.group.quaternion.copy(a.q).slerp(h.q, k);
      // and once it's back in, the drawer shuts
      if (this.binderWant === 0 && this.binderOut < 0.003 && this.binder.open < 0.01 && this.room.drawers[0].want > 0.5 && this.binderClose) {
        this.binderClose = false;
        this.room.drawers[0].want = 0;
        this.drawerSound(false);
      }
      if (this.binderWant > 0) this.binderClose = true;
    } else {
      const a = this.binderDrawerPose();
      this.binder.group.position.copy(a.pos);
      this.binder.group.quaternion.copy(a.q);
    }
    this.binder.tick(dt);
    // a disc on its way from the binder to the spindle: up and over, then down once the lid is open
    const f = this.discFly;
    if (f) {
      f.t += dt;
      const seat = bx.seatWorld();
      const above = seat.pos.clone().add(V(0, 0.16, 0));
      const T1 = 1.0, T2 = 0.45;
      if (f.t < T1) {
        const k = f.t / T1, e = k * k * (3 - 2 * k);
        f.mesh.position.copy(f.from.pos).lerp(above, e).add(V(0, Math.sin(Math.PI * e) * 0.12, 0));
        f.mesh.quaternion.copy(f.from.q).slerp(seat.q, e);
        f.mesh.rotateY(e * 6);
      } else if (bx.lid > 0.75) {
        const k = Math.min(1, (f.t - T1) / T2), e = k * k;
        f.mesh.position.copy(above).lerp(seat.pos, e);
        f.mesh.quaternion.copy(seat.q);
        if (k >= 1) {
          this.scene.remove(f.mesh);
          this.discFly = null;
          if (!m.on) m.on = true;
          this.loadDisc(f.track, false);
          this.clunk(0.12, 1800);
          setTimeout(() => {
            bx.lidWant = 0;
            this.clunk(0.16, 900);
          }, 300);
          this.boombox.sel = "play";
        }
      } else f.t = T1;
    }
    // the LCD
    const a = m.audio;
    if (m.playing && a && a.paused && !a.seeking && a.readyState >= 2 && !a.ended) m.playing = false;
    let big = "", small = "", scroll = "";
    const tags: string[] = [];
    if (m.on) {
      if (this.time < m.msgUntil) big = m.msg;
      else if (m.disc < 0) (big = "NO"), (scroll = "NO DISC");
      else if (bx.lidWant > 0.5) (big = "OPEN"), (scroll = "CLOSE THE LID");
      else if (this.time < m.readingUntil) (big = "----"), (scroll = "READING");
      else {
        const s = Math.floor(a?.currentTime ?? 0);
        big = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
        const tr = m.tracks[m.disc];
        scroll = tr ? (tr.artist ? `${tr.artist} - ${tr.title}` : tr.title).toUpperCase() : "";
      }
      if (m.disc >= 0) small = `TR ${String(m.disc + 1).padStart(2, "0")}`;
      tags.push(m.playing ? "▶ CD" : "CD", "MP3", m.rep === "OFF" ? "" : m.rep === "ONE" ? "REP 1" : "REP");
    }
    const sounding = m.playing && !!a && !a.paused;
    const lv = this.musicLevels(dt, sounding);
    bx.showLcd(m.on, { big, small, tags, scroll, cols: m.on && lv ? lv.cols : null, peaks: lv?.peaks }, this.time);
    // (with the glow highlight the button you're on gets the halo instead of lighting up blue)
    bx.tick(dt, this.time, m.on, sounding, this.state === "boombox" && !this.settings.focusGlow, lv ? lv.bass : null);
  }
  private binderClose = false;

  // ───────────── the nightstand's drawers ─────────────
  toggleDrawer(i: number) {
    const d = this.room.drawers[i];
    if (!d) return;
    d.want = d.want > 0.5 ? 0 : 1;
    this.drawerSound(d.want > 0.5);
  }

  /** wood sliding on wood: a dry rumble, then the knock as it reaches the end */
  private drawerSound(opening: boolean) {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    const v = this.settings.volume / 100;
    const len = Math.floor(c.sampleRate * 0.4);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      b = b * 0.8 + (Math.random() * 2 - 1) * 0.2;
      // the drawer catches and slips on its runners: a grainy, uneven scrape
      d[i] = b * Math.sin(Math.PI * t) * (0.6 + 0.4 * Math.sin(t * 90 + Math.sin(t * 23) * 3));
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = opening ? 520 : 460;
    f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.value = 0.55 * v;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
    setTimeout(() => this.clunk(opening ? 0.2 : 0.34, opening ? 320 : 240), 330);
  }

  private tickDrawers(dt: number) {
    for (const d of this.room.drawers) {
      if (Math.abs(d.want - d.open) < 0.0005) continue;
      d.open += (d.want - d.open) * damp(7.5, dt);
      if (Math.abs(d.want - d.open) < 0.002) d.open = d.want;
      const e = d.open * d.open * (3 - 2 * d.open);
      d.group.position.z = d.z + e * d.depth;
    }
  }

  /** a tap or click on the room: the lamp switches if you hit it */
  /** what's under a screen point: a tape, the lamp, the TV, or nothing */
  private pick(clientX: number, clientY: number): { kind: "tape"; tape: Tape } | { kind: "lamp" | "calendar" | "bed" | "switch" } | { kind: "tv"; uv?: THREE.Vector2 } | { kind: "drawer"; i: number } | null {
    const r = this.host.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [this.room.wallSwitch.group, this.room.bed, this.room.lamp.group, this.room.screenMesh, this.calendar.group, ...this.room.drawers.map((d) => d.group), ...this.tapes.filter((t) => t !== this.held && t !== this.loaded).map((t) => t.group)];
    const hit = ray.intersectObjects(targets, true)[0];
    if (!hit) return null;
    for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
      if (o === this.room.lamp.group) return { kind: "lamp" };
      if (o === this.room.screenMesh) return { kind: "tv", uv: hit.uv };
      if (o === this.calendar.group) return { kind: "calendar" };
      if (o === this.room.bed) return { kind: "bed" };
      if (o === this.room.wallSwitch.group) return { kind: "switch" };
      const di = this.room.drawers.findIndex((d) => d.group === o);
      if (di >= 0) return { kind: "drawer", i: di };
      const t = this.tapes.find((tp) => tp.group === o);
      if (t) return { kind: "tape", tape: t };
    }
    return null;
  }

  /** cursor mode (trackpad as mouse, a mouse): pointing at a tape focuses it */
  private cursorAt = -1e9;
  hover(clientX: number, clientY: number) {
    this.cursorAt = performance.now();
    if (this.state === "binder") {
      const h = this.binder.hit(this.ray(clientX, clientY));
      if (typeof h === "number" && h !== this.binder.sel && this.binder.select(h)) uiSound("move", 0.4);
      return;
    }
    if (this.state === "boombox") {
      const h = this.boombox.hit(this.ray(clientX, clientY));
      if (h && h !== "lid" && h !== "body") this.boombox.sel = h;
      return;
    }
    if (this.state === "calendar") {
      const d = this.calDayAt(clientX, clientY);
      if (d && d !== this.calendar.hover) {
        this.calendar.hover = d;
        this.calDirty = true;
      }
      return;
    }
    if (this.seq || this.inputs !== null || (this.state !== "cable" && this.state !== "stack")) return;
    const p = this.pick(clientX, clientY);
    this.hoverObj =
      p?.kind === "lamp" ? this.room.lamp.group : p?.kind === "calendar" ? this.calendar.group : p?.kind === "bed" ? this.room.bed : p?.kind === "switch" ? this.room.wallSwitch.group : p?.kind === "drawer" ? this.room.drawers[p.i].group : null;
    if (p?.kind !== "tape") return;
    const si = this.stacks.findIndex((s) => s.includes(p.tape));
    if (si < 0) return;
    const lv = this.stacks[si].indexOf(p.tape);
    if (this.state === "stack" && this.sel.stack === si && this.sel.level === lv) return;
    this.sel = { stack: si, level: lv };
    if (this.state !== "stack") this.setState("stack");
    uiSound("move", 0.5);
  }

  /** a click or tap on the room */
  tap(clientX: number, clientY: number) {
    this.cursorAt = performance.now();
    if (this.seq || this.inputs !== null || this.modal) return;
    if (this.state === "typing") {
      const r0 = this.host.getBoundingClientRect();
      const ray0 = new THREE.Raycaster();
      ray0.setFromCamera(new THREE.Vector2(((clientX - r0.left) / r0.width) * 2 - 1, -((clientY - r0.top) / r0.height) * 2 + 1), this.camera);
      const i = this.keyboard.keyHit(ray0);
      if (i >= 0) {
        this.keyboard.sel = i;
        this.typeKey(this.keyboard.press(i));
      }
      return;
    }
    if (this.state === "calendar") {
      const d = this.calDayAt(clientX, clientY);
      if (d) this.chooseDay(d);
      else this.closeCalendar();
      return;
    }
    if (this.boomTap(clientX, clientY)) return;
    if (this.clickProp(clientX, clientY)) return;
    const p = this.pick(clientX, clientY);
    if (!p) return;
    if (p.kind === "lamp") return this.toggleLamp();
    if (p.kind === "drawer") return this.toggleDrawer(p.i);
    if (p.kind === "switch") return this.toggleCeiling();
    if (p.kind === "bed") return this.state === "cable" || this.state === "stack" ? this.lieDown() : undefined;
    if (p.kind === "calendar") return (this.state === "cable" || this.state === "stack") ? this.openCalendar() : undefined;
    if (p.kind === "tv") {
      if (this.audioSetupOpen && p.uv) {
        const x = p.uv.x * TV_W, y = (1 - p.uv.y) * TV_H;
        const toggleIndex = Math.round((y - SETUP_TOGGLE_TOP) / SETUP_TOGGLE_HEIGHT);
        const toggle = CASSETTE_TOGGLES[toggleIndex];
        if (toggle && x >= 42 && x <= 596 && Math.abs(y - SETUP_TOGGLE_TOP - toggleIndex * SETUP_TOGGLE_HEIGHT) < SETUP_TOGGLE_HEIGHT / 2) {
          this.item = MIX_ROWS.length + toggleIndex;
          updateSettings({ [toggle.key]: !this.settings[toggle.key] });
          return uiSound("select");
        }
        const index = Math.round((y - MIX_TOP) / MIX_ROW_HEIGHT);
        const row = MIX_ROWS[index];
        if (!row || Math.abs(y - MIX_TOP - index * MIX_ROW_HEIGHT) >= MIX_ROW_HEIGHT / 2) return;
        this.item = index;
        if (x >= MIX_X - 6 && x <= MIX_X + MIX_WIDTH + 6)
          this.setMix(row, (x - MIX_X) * row.max / MIX_WIDTH);
        this.dirty();
        return;
      }
      if (this.state === "preview") return this.press("a");
      if (this.state === "cable" || this.state === "stack") return this.togglePause();
      return;
    }
    if (p.kind !== "tape" || (this.state !== "cable" && this.state !== "stack")) return;
    const tape = p.tape;
    const si = this.stacks.findIndex((s) => s.includes(tape));
    if (si < 0) return;
    const lv = this.stacks[si].indexOf(tape);
    // the first click focuses a tape; a click on the focused one picks it up
    if (this.state === "stack" && this.sel.stack === si && this.sel.level === lv) return this.pickUp();
    this.sel = { stack: si, level: lv };
    if (this.state !== "stack") this.setState("stack");
    uiSound("move");
  }

  private tickLamp(dt: number) {
    const L = this.room.lamp;
    const want = this.settings.lamp ? 1 : 0;
    const fl = this.lampFlicker;
    if (fl && want) {
      // sputtering on: hard flashes and drop-outs (each flash ticks), then it catches
      fl.t += dt;
      let acc = 0, idx = fl.steps.length, val = 1;
      for (let i = 0; i < fl.steps.length; i++) {
        acc += fl.steps[i][0];
        if (fl.t < acc) {
          idx = i;
          val = fl.steps[i][1];
          break;
        }
      }
      if (idx !== fl.at) {
        fl.at = idx;
        if (val > 0.3 && idx < fl.steps.length) this.lampSound("spark", val);
      }
      if (idx >= fl.steps.length) this.lampFlicker = null;
      else L.level += (val - L.level) * damp(45, dt);
    }
    if (!this.lampFlicker || !want) {
      // a filament takes a moment to warm and to fade
      L.level += (want - L.level) * damp(want ? 9 : 6, dt);
      if (Math.abs(want - L.level) < 0.002) L.level = want;
    }
    L.light.intensity = 2.6 * L.level;
    // theater mode: with the lamp off the room's fill light goes too; the TV and the moon are what's left
    // with the lamp off the room goes properly dark: almost no fill, a softer moon, and the TV takes over
    const off = 1 - L.level;
    // the ceiling light: comes on with a fluorescent-ish stutter, fills the room from above, lifts the shadows
    const cl = this.settings.roomLight ? 1 : 0;
    this.ceil += (cl - this.ceil) * damp(cl ? 7 : 9, dt);
    if (Math.abs(cl - this.ceil) < 0.002) this.ceil = cl;
    const stutter = cl && this.ceil < 0.6 ? (Math.sin(this.time * 61) > 0.2 ? 1 : 0.35) : 1;
    const C = this.ceil * stutter;
    this.room.ceilingLight.intensity = 3.4 * C;
    this.room.wallSwitch.rocker.rotation.x += ((cl ? -0.22 : 0.22) - this.room.wallSwitch.rocker.rotation.x) * damp(30, dt);
    this.room.fill.ambient.intensity = 0.75 * (0.09 + 0.91 * L.level) + 0.45 * C;
    this.room.fill.hemi.intensity = 0.55 * (0.03 + 0.97 * L.level) + 0.35 * C;
    this.room.shell.moon.intensity = 1.6 * (0.5 + 0.5 * L.level);
    this.room.tvLight.distance = 4.2;
    // in the dark the screen's light falls off fast: bright on what's close, the far walls stay black
    this.room.tvLight.decay = 1.5 + off * 0.2;
    if (this.vignette) this.vignette.style.opacity = String(off * 0.85 * (1 - C));
    L.bulb.color.setRGB(0.12 + 0.88 * L.level, 0.1 + 0.79 * L.level, 0.08 + 0.58 * L.level);
    for (const g of this.room.detail.lampGlow) {
      (g.material as THREE.MeshBasicMaterial).visible = L.level > 0.01;
      const m = g.material as THREE.MeshBasicMaterial;
      m.opacity = (g.userData.base ??= m.opacity) * L.level;
      g.scale.setScalar(0.6 + 0.4 * L.level);
    }
  }

  // ───────────── the channel page: plays at once, picture only, pause/play, its programme time ─────────────
  private cablePaused = false;
  private cableStat: { s: CableStatus; at: number } | null = null;
  private tryAlternate = false;
  private retrySourceAt = 0;
  private sourceRetried = false;
  private startChannel() {
    this.sourceRetried = false;
    this.cablePaused = false;
    this.cableStat = null;
    this.resetSignal();
  }

  /** X: pause the channel, or play it again */
  private lastToggle = 0;
  private togglePause() {
    // the same press can arrive twice (Steam's focus and the raw pad) while the page is full screen
    if (performance.now() - this.lastToggle < 350) return;
    this.lastToggle = performance.now();
    if (!this.settings.cable || this.loaded) return uiSound("end");
    this.cablePaused = !this.cablePaused;
    if (!this.cablePaused) {
      this.cast.started = performance.now();
      if (this.cast.lastFrame) this.cast.lastFrame = this.cast.started;
    }
    uiSound(this.cablePaused ? "close" : "select");
    this.flash(this.cablePaused ? "❚❚ PAUSE" : "▶ PLAY");
    drawVcr(this.room, this.cablePaused ? "PAUSE" : "PLAY", !this.cablePaused);
    if (!this.cable.available) this.cableNote = this.cablePaused ? "❚❚ PAUSED\nPRESS X TO PLAY" : this.cableNote.replace("❚❚ PAUSED\nPRESS X TO PLAY", "");
    this.dirty();
  }

  // ───────────── Steam downloads: the VCR "records" ─────────────
  /** the download Steam is working on (null: none) */
  private dl: Download | null = null;
  private dlStop: (() => void) | null = null;
  private dlDemo = false;
  private watchDl() {
    this.dlStop = watchDownloads((list) => {
      if (this.dlDemo) return;
      this.dl = list.find((d) => d.state === "downloading") ?? list.find((d) => d.state === "paused") ?? null;
    });
  }

  /** for trying it out (the preview has no Steam): a pretend 2 GB download, played fast */
  demoDownload() {
    this.dlDemo = true;
    this.dl = { appid: 0, name: "DEMO", state: "downloading", done: 0, total: 2e9, rate: 24e6 };
  }

  /** every frame: the REC light blinks while a game downloads, glows steady while it's paused, and is dark otherwise */
  private tickRec(dt: number) {
    const d = this.dl;
    if (this.dlDemo && d) {
      d.done += d.rate * dt * 8;
      if (d.done >= d.total) (this.dl = null), (this.dlDemo = false);
    }
    const col = !d ? 0x2a0c0c : d.state === "paused" ? 0x9a1c12 : this.time % 1 < 0.55 ? 0xff2a1a : 0x2a0c0c;
    if (this.room.recLed.color.getHex() !== col) this.room.recLed.color.setHex(col);
  }

  /** once a second while a game downloads (and no tape is in): the counter shows its progress, and every few seconds
   *  the time left, as a VCR counter would. False when nothing's downloading. */
  private recShow(): boolean {
    const d = this.dl;
    if (!d) return false;
    const pct = d.total > 0 ? Math.min(99, Math.floor((d.done / d.total) * 100)) : 0;
    const left = d.rate > 0 && d.total > d.done ? Math.round((d.total - d.done) / d.rate) : 0;
    let text = `REC ${String(pct).padStart(2, " ")}%`;
    if (d.state === "paused") text = `PAU ${String(pct).padStart(2, " ")}%`;
    else if (left > 0 && Math.floor(this.time / 3) % 2 === 1) {
      const h = Math.min(9, Math.floor(left / 3600));
      text = `${h}:${String(Math.floor(left / 60) % 60).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
    }
    drawVcr(this.room, text, false, d.state === "downloading");
    return true;
  }

  /** Show the playhead from the same playback session as the CRT picture. */
  private channelCounter(): boolean {
    const c = this.cableStat;
    if (!c || !c.s.ok || performance.now() - c.at > 4000 || (!c.s.t && c.s.playing)) return false;
    const t = c.s.t + (c.s.playing ? (performance.now() - c.at) / 1000 : 0);
    const sec = Math.floor(t);
    drawVcr(this.room, `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`, c.s.playing);
    return true;
  }

  // ───────────── channel surfing ─────────────
  private surfAt = 0;
  /** ◀ ▶ on cable: the previous / next channel, with a click and a burst of static */
  private surf(dir: 1 | -1) {
    const s = this.settings;
    if (!s.cable || this.loaded) return uiSound("end");
    if (!isSpelunkrHome(s.cableUrl || "https://spelunkr.tv/")) return uiSound("end"); // a custom page has no channels
    if (performance.now() - this.surfAt < 250) return;
    this.tryAlternate = false;
    this.surfAt = performance.now();
    this.tapeSound.play("dial", "tvVolume");
    this.hiss(0.45);
    this.noise = 1;
    this.cablePaused = false;
    this.dirty();
    const ticket = ++this.tuneTicket;
    stepChannel(dir).then((ch) => this.showChannel(ch, ticket));
  }

  /** a short hiss of static */
  private hiss(dur: number) {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 3200;
    f.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = 0.12 * (this.settings.tvVolume / 100);
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }

  // ───────────── the rainy night ─────────────
  /** seconds since the room started (for things outside that schedule themselves) */
  get clock() {
    return this.time;
  }
  private moonBase = -1;
  private rainSrc: { gain: GainNode; stop: (at?: number) => void } | null = null;
  private rainBuf: AudioBuffer | null = null;
  private weatherBus: GainNode | null = null;
  private weatherOutput(c: AudioContext) {
    if (!this.weatherBus) {
      this.weatherBus = c.createGain();
      this.weatherBus.gain.value = this.settings.sounds ? this.settings.weatherVolume / 100 : 0;
      this.weatherBus.connect(c.destination);
    }
    return this.weatherBus;
  }
  private frontAt = -10;
  private front = true;

  private tickWeather(dt: number) {
    const sh = this.room.shell;
    const wx = sh.weather;
    if (this.moonBase < 0) {
      this.moonBase = sh.moon.intensity;
      wx.onThunder = (p) => this.thunder(p);
    }
    const raining = wx.tick(this.time, dt, !!this.settings.rain, this.settings.lightning !== false);
    const sky = sh.sky;
    sky.tick(this.time, dt, this.settings.rain ? "rain" : this.settings.sky ?? "clear", this.camera.position, this.settings.advancedWeather);
    // overcast (rain, snow) dims the moonlight; a strike floods the window's shape across the room (its shadow map is
    // already drawn); a clear starry sky leaves it full
    sh.moon.intensity = this.moonBase * (1 - 0.55 * wx.amount) * (1 - 0.4 * sky.snow) + wx.flash * 9 * wx.amount;
    // the rain's hiss, only while the home is what you're looking at
    if (this.time - this.frontAt > 1) {
      this.frontAt = this.time;
      this.front = this.hooks.frontmost();
    }
    const want = raining && this.settings.sounds && this.front ? 0.25 * wx.amount : 0;
    if (want > 0 && !this.rainSrc) this.rainSrc = this.rainSound();
    if (this.rainSrc) {
      const c = getAudio();
      if (c) this.rainSrc.gain.gain.setTargetAtTime(want, c.currentTime, 0.4);
      if (want === 0 && wx.amount < 0.01) {
        this.rainSrc.stop(c ? c.currentTime + 1.5 : 0);
        this.rainSrc = null;
      }
    }
    this.tickSiren(sky.kaiju);
    this.tickRec(dt);
    // the ceiling fan turns, steadily
    const spin = this.room.fan.userData.spin as THREE.Object3D | undefined;
    if (spin) spin.rotation.y = (spin.rotation.y + dt * 3.4) % (Math.PI * 2);
  }

  // ───────────── the air-raid siren (the kaiju night) ─────────────
  private siren: { gain: GainNode; oscs: OscillatorNode[] } | null = null;
  /** a distant siren: a slow wail up, a hold, a long fall, again; through the sky's echo */
  private tickSiren(amount: number) {
    const c = getAudio();
    const want = amount > 0.01 && this.settings.sounds && this.front ? 0.05 * amount : 0;
    if (!c) return;
    if (want > 0 && !this.siren) {
      const gain = c.createGain();
      gain.gain.value = 0;
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1300;
      const oscs = [c.createOscillator(), c.createOscillator()];
      oscs[0].type = "sawtooth";
      oscs[1].type = "square";
      oscs[1].detune.value = 9;
      for (const o of oscs) {
        o.frequency.value = 380;
        o.connect(lp);
        o.start();
      }
      lp.connect(gain).connect(this.weatherOutput(c));
      this.siren = { gain, oscs };
    }
    if (!this.siren) return;
    // the wail: 3.5 s up, 1.5 s held, 4 s down
    const p = this.time % 9;
    const k = p < 3.5 ? Math.sin((p / 3.5) * Math.PI * 0.5) : p < 5 ? 1 : Math.cos(((p - 5) / 4) * Math.PI * 0.5);
    for (const o of this.siren.oscs) o.frequency.setTargetAtTime(360 + 420 * k, c.currentTime, 0.08);
    this.siren.gain.gain.setTargetAtTime(want * (0.55 + 0.45 * k), c.currentTime, 0.3);
    if (want === 0 && amount < 0.005) {
      for (const o of this.siren.oscs) o.stop(c.currentTime + 1);
      this.siren = null;
    }
  }

  /**
   * The rain: the user's own recording of rain heard from indoors, looped (rainclip.ts). It's decoded once, off the
   * main thread, and starts somewhere random in the loop each time. If it can't be decoded, the made-up rain
   * (rainsynth.ts) plays instead.
   */
  private rainSound() {
    const c = getAudio();
    if (!c) return null;
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.connect(this.weatherOutput(c));
    let src: AudioBufferSourceNode | null = null, stopped = false;
    const start = (buf: AudioBuffer) => {
      if (stopped) return;
      src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(gain);
      src.start(0, Math.random() * buf.duration);
    };
    if (this.rainBuf) start(this.rainBuf);
    else {
      const bin = atob(RAIN_OGG);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      c.decodeAudioData(bytes.buffer)
        .then((b) => start((this.rainBuf = b)))
        .catch(() => start((this.rainBuf = this.synthRain(c))));
    }
    return {
      gain,
      stop: (at?: number) => {
        stopped = true;
        try {
          src?.stop(at);
        } catch {}
      },
    };
  }

  /** the made-up rain, as a buffer to loop (only if the recording won't decode) */
  private synthRain(c: AudioContext) {
    const sr = c.sampleRate, secs = 8, len = sr * secs, fade = Math.floor(sr * 0.5);
    const d = rainSamples(sr, secs, 0.5);
    const buf = c.createBuffer(2, len, sr);
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    for (let i = 0; i < len; i++) L[i] = d[i] * 0.55;
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      L[i] = (d[len + i] * (1 - k) + d[i] * k) * 0.55;
    }
    const half = Math.floor(len / 2);
    for (let i = 0; i < len; i++) R[i] = L[(i + half) % len];
    return buf;
  }

  private thunderNoise: AudioBuffer | null = null;
  private thunderSky: AudioBuffer | null = null;
  /**
   * Thunder. Close: a sharp tearing crack, a deep boom you feel more than hear, then the roll. Far: only the low roll,
   * slow to swell and long to fade. All of it through a big soft echo (the sky, the buildings), panned to one side.
   */
  private thunder(power: number) {
    if (!this.settings.sounds || !this.front) return;
    const c = getAudio();
    if (!c) return;
    const sr = c.sampleRate, now = c.currentTime + 0.02;
    if (!this.thunderNoise) {
      // 12 s of deep (brown) noise to cut the rumbles from
      const len = sr * 12;
      this.thunderNoise = c.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = this.thunderNoise.getChannelData(ch);
        let b = 0;
        for (let i = 0; i < len; i++) {
          b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02;
          d[i] = b * 3.5;
        }
      }
      // the sky's echo: a long, dark, diffuse tail
      const il = sr * 4;
      this.thunderSky = c.createBuffer(2, il, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = this.thunderSky.getChannelData(ch);
        for (let i = 0; i < il; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.9)) * (i < sr * 0.03 ? i / (sr * 0.03) : 1);
      }
    }
    const v = 0.45 + 0.55 * power;
    const dur = 5.5 + (1 - power) * 4 + Math.random() * 2;
    const pan = c.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 0.8;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.4;
    const master = c.createGain();
    master.gain.value = v;
    const sky = c.createConvolver();
    sky.buffer = this.thunderSky;
    const wet = c.createGain();
    wet.gain.value = 0.5;
    pan.connect(master);
    pan.connect(sky).connect(wet).connect(master);
    master.connect(comp).connect(this.weatherOutput(c));

    // a slowly wandering roll: a few overlapping swells, each weaker than the one before
    const rolls = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, (_, i) => ({ at: (0.1 + (1 - power) * 0.5) + i * (0.5 + Math.random() * 1.1), w: 0.5 + Math.random() * 0.9, a: Math.pow(0.72, i) * (0.7 + Math.random() * 0.3) }));
    const curve = (fn: (t: number) => number, n = 512) => {
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = Math.max(0.0001, fn((i / (n - 1)) * dur));
      return out;
    };
    const roll = (t: number) => {
      let e = 0;
      for (const r of rolls) e += r.a * (t < r.at ? Math.exp(-Math.pow((t - r.at) / (r.w * 0.35), 2)) : Math.exp(-(t - r.at) / (r.w * 1.6)));
      return e * Math.min(1, t / 0.04) * (1 - t / dur);
    };
    const layer = (filters: [BiquadFilterType, number, number][], gain: number, env: (t: number) => number) => {
      const src = c.createBufferSource();
      src.buffer = this.thunderNoise;
      let node: AudioNode = src;
      for (const [type, f, q] of filters) {
        const bq = c.createBiquadFilter();
        bq.type = type;
        bq.frequency.value = f;
        bq.Q.value = q;
        node = node.connect(bq);
      }
      const g = c.createGain();
      g.gain.setValueCurveAtTime(curve((t) => env(t) * gain), now, dur);
      node.connect(g).connect(pan);
      src.start(now, Math.random() * 5, dur + 0.1);
    };
    // the body of the roll, low and heavy
    layer([["lowpass", 90 + power * 70, 0.7], ["lowpass", 160 + power * 90, 0.5]], 1.4, roll);
    // its grumble: the rattling, tumbling middle of it
    layer([["bandpass", 260 + power * 160, 0.7]], 0.45, (t) => roll(t) * (0.6 + 0.4 * Math.sin(t * 9 + Math.sin(t * 3.7) * 2)));
    if (power > 0.45) {
      // the crack: a fast tear of sharp snaps in the first moment
      const snaps = Array.from({ length: 5 + Math.floor(Math.random() * 6) }, () => ({ at: Math.pow(Math.random(), 1.6) * 0.45, a: 0.4 + Math.random() * 0.6 }));
      layer([["highpass", 700, 0.6], ["lowpass", 7000, 0.6]], 0.9 * (power - 0.3), (t) => {
        let e = 0;
        for (const s of snaps) if (t >= s.at) e += s.a * Math.exp(-(t - s.at) / 0.028);
        return e;
      });
      // and the boom underneath it
      const o = c.createOscillator();
      o.frequency.setValueAtTime(62, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 1.6);
      const og = c.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.exponentialRampToValueAtTime(0.55 * power, now + 0.03);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      o.connect(og).connect(pan);
      o.start(now);
      o.stop(now + 2.3);
    }
  }

  // ───────────── sounds the VCR makes (synthesised) ─────────────
  /**
   * The desk lamp. The switch: a small plastic click, the press and then the snap a moment later, a hard little
   * transient with a brief ring of the switch body (higher going on, lower going off) and no pitch at all to speak of.
   * A spark: as the old bulb sputters on, the loose contact crackles faintly and the filament buzzes for an instant.
   */
  private lampSound(kind: "on" | "off" | "spark", v: number) {
    if (!this.settings.sounds) return;
    const c = getAudio();
    if (!c) return;
    const sr = c.sampleRate;
    const len = Math.floor(sr * (kind === "spark" ? 0.07 : 0.06));
    const buf = c.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const TAU = 2 * Math.PI;
    if (kind === "spark") {
      // a few crackles in a burst, and a faint 100 Hz filament buzz under them
      for (let n = 3 + Math.floor(Math.random() * 5); n > 0; n--) {
        const at = Math.floor(Math.random() * len * 0.7);
        const a = 0.25 + Math.random() * 0.75;
        for (let k = 0; k < 40 && at + k < len; k++) d[at + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / 6);
      }
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.min(1, i / (sr * 0.004)) * (1 - i / len);
        d[i] += (Math.sin(TAU * 100 * t) * 0.5 + Math.sin(TAU * 300 * t) * 0.3 + Math.sin(TAU * 500 * t) * 0.2) * 0.12 * env;
      }
    } else {
      // two transients: the press, then the snap ~18 ms later (the louder one)
      const ring = kind === "on" ? 3300 : 2700;
      const hit = (at: number, a: number) => {
        for (let k = 0; at + k < len; k++) {
          const t = k / sr;
          d[at + k] +=
            (k < 30 ? (Math.random() * 2 - 1) * Math.exp(-k / 7) : 0) * a + // the tick itself
            Math.sin(TAU * ring * t) * Math.exp(-t / 0.004) * a * 0.45 + // the switch body rings, briefly
            Math.sin(TAU * 180 * t) * Math.exp(-t / 0.006) * a * 0.35; // the lamp base thumps, softly
        }
      };
      hit(0, 0.35);
      hit(Math.floor(sr * (0.014 + Math.random() * 0.008)), 1);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = kind === "spark" ? 70 : 120;
    const g = c.createGain();
    g.gain.value = (kind === "spark" ? 0.05 : 0.22) * v * (this.settings.volume / 100);
    src.connect(hp).connect(g).connect(c.destination);
    src.start();
  }

  private clunk(gain: number, freq: number) {
    if (!this.settings.sounds || this.settings.volume === 0) return;
    const c = getAudio();
    if (!c) return;
    const v = gain * (this.settings.volume / 100);
    const len = Math.floor(c.sampleRate * 0.12);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq * 3;
    const g = c.createGain();
    g.gain.value = v;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
    const o = c.createOscillator();
    o.frequency.setValueAtTime(freq / 2, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(40, c.currentTime + 0.12);
    const og = c.createGain();
    og.gain.setValueAtTime(v * 0.6, c.currentTime);
    og.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14);
    o.connect(og).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.15);
  }

  // ───────────── per frame ─────────────
  private view(): View {
    const base = ANGLES[this.angle].v;
    switch (this.state) {
      case "preview":
        if (this.pageOpen && this.pageFull) return WATCH_VIEW;
        // up close to the TV from the front; any other angle is the room's view of it
        return this.angle === 0 ? PREVIEW_VIEW : base;
      case "launching":
        return PREVIEW_VIEW;
      case "watch":
        return WATCH_VIEW;
      case "inserting":
        return this.seq && this.seq.t > this.seq.dur - 0.45 ? PREVIEW_VIEW : EJECT_VIEW;
      case "ejecting":
        return this.seq && this.seq.t < 2.7 ? EJECT_VIEW : this.angle === 0 ? this.stackView(base) : base;
      case "calendar":
        return this.calendar.fit(this.camera.aspect, this.camera.fov);
      case "bed":
        // sitting on the edge for a moment on the way down, and again on the way up
        if (this.bedLeaving >= 0) return BED_SIT;
        return this.time - this.bedAt < BED_SIT_T ? BED_SIT : BED_LIE;
      case "boombox":
        return BOOM_CLOSE;
      case "binder":
        return this.binderBack === "boombox" ? BOOM_BINDER : base;
      case "typing":
        // typing into a page: the view stays where it was
        if (this.typing?.back === "preview") return this.angle === 0 ? PREVIEW_VIEW : base;
        return base;
      case "stack":
      case "inspect":
      case "draw":
      case "keyboard":
        return this.angle === 0 ? this.stackView(base) : base;
      default:
        return base;
    }
  }

  /** the front view leans toward the tape you're on */
  private stackView(base: View): View {
    const t = this.focused;
    // in cursor mode the camera holds still, so what's under the pointer stays under it
    if (!t || performance.now() - this.cursorAt < 4000) return base;
    // a tape lying out on the floor (in front of the cabinet) pulls the look further down to it
    const out = t.home.z > -1.3;
    const at = base.at.clone().lerp(t.home, out ? 0.55 : 0.18);
    const pos = base.pos.clone();
    pos.x += t.home.x * 0.25;
    pos.y += (t.home.y - 0.4) * 0.15;
    return { pos, at };
  }

  tick(dt: number) {
    this.time += dt;
    const s = this.settings;
    // the library changes now and then: rebuild stacks when nothing is moving
    if (!this.seq && (this.state === "cable" || this.state === "stack") && Math.floor(this.time / 10) !== Math.floor((this.time - dt) / 10)) this.buildTapes();
    this.pollPad(dt);
    if (this.seq) {
      this.seq.t += dt;
      this.seq.step(Math.min(this.seq.t, this.seq.dur), dt);
      if (this.seq.t >= this.seq.dur) {
        const q = this.seq;
        this.seq = null;
        q.done();
      }
    }
    if (this.cartridgeHighlightPending && this.hooks.frontmost() && !this.doc.hidden && !this.seq && !this.modal &&
        this.state === "cable" && this.inputs === null) {
      this.cartridgeHighlightPending = false;
      this.cartridgeHighlighted = true;
      this.angle = ANGLES.length - 1;
      this.flash(N64_ANGLE);
    }
    if (this.room.n64.group.visible) this.room.n64.tick(dt);
    // camera
    const v = this.view();
    const k = damp(this.state === "watch" ? 5 : 3.2, dt);
    this.camPos.lerp(v.pos, k);
    this.camAt.lerp(v.at, k);
    const look = this.camAt.clone();
    // reclining on the bed: the view widens (bed and ceiling both in it), and the right stick looks around
    const reclined = this.state === "bed" && this.bedLeaving < 0 && this.time - this.bedAt >= BED_SIT_T;
    const fov = reclined ? BED_FOV : FOV;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov += (fov - this.camera.fov) * k;
      this.camera.updateProjectionMatrix();
    }
    if (reclined) {
      look.x += dz(pad.rx) * 0.8;
      look.y += dz(pad.ry) * 0.6;
    }
    if (this.state === "cable" || this.state === "stack") {
      // the right stick lets you look around a little
      look.x += dz(pad.rx) * 0.35;
      look.y += dz(pad.ry) * 0.25;
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(look);
    this.camera.updateMatrixWorld();
    const moved = this.lastCam.distanceTo(this.camPos) + Math.abs(dz(pad.rx)) * 0.01 + Math.abs(dz(pad.ry)) * 0.01;
    this.lastCam.copy(this.camPos);
    this.still = moved < 0.0006 * (dt * 60) ? this.still + dt : 0;
    // tapes: the focused one slides out; the held one floats in front of the camera
    const hp = new THREE.Vector3();
    const hq = new THREE.Quaternion();
    if (this.held || this.state === "keyboard") {
      // the right stick turns it steadily; either trackpad turns it like a trackball (with a flick, it keeps going)
      this.turn(dz(pad.rx) * dt * 3.2, -dz(pad.ry) * dt * 3.2, true);
      let padMoved = false;
      for (const side of ["left", "right"] as const) {
        const p = side === "right" && this.state === "draw" ? null : padTouch(side);
        const lp = this.lastPads[side];
        if (p && lp) {
          const dx = (p[0] - lp[0]) * 2.6, dy = (p[1] - lp[1]) * 2.6;
          if (Math.abs(dx) + Math.abs(dy) < 0.8) {
            this.turn(dx, -dy, true);
            this.spinV = { x: this.spinV.x * 0.5 + (dx / Math.max(dt, 1 / 120)) * 0.5, y: this.spinV.y * 0.5 + (-dy / Math.max(dt, 1 / 120)) * 0.5 };
            padMoved = true;
          }
        }
        this.lastPads[side] = p;
      }
      if (!padMoved && !this.dragging) {
        // momentum after the finger lifts
        if (Math.abs(this.spinV.x) + Math.abs(this.spinV.y) > 0.05) this.turn(this.spinV.x * dt, this.spinV.y * dt, true);
        this.spinV.x *= Math.exp(-3.2 * dt);
        this.spinV.y *= Math.exp(-3.2 * dt);
      }
      this.spinQ.slerp(this.spinT, damp(14, dt));
      if (this.held && this.holdOverride) {
        hp.copy(this.holdOverride.pos);
        hq.copy(this.holdOverride.q);
      } else if (this.held) this.holdPose(hp, hq);
    }
    const f = this.state === "stack" || this.state === "cable" ? this.focused : null;
    const shownGame = this.state === "stack" ? f?.game ?? null : this.state === "inspect" ? this.held?.game ?? null : null;
    if (shownGame !== this.lastFocus) {
      this.lastFocus = shownGame;
      this.hooks.onFocus?.(shownGame);
    }
    // a page tape playing has left its pile: the ones above it settle down into the gap
    // tapes out of their stacks (in your hands, or in the VCR): the ones above drop to close the gap
    const gone = [this.held, this.loaded].filter((g): g is Tape => !!g);
    // which places in the piles have a tape lying in them (a tape with one on top of it needn't draw its cover)
    const lying = new Set<number>();
    const isIdle = (t: Tape) => !this.seq && t !== this.held && t !== this.loaded && t.held < 0.01;
    for (const t of this.tapes) if (isIdle(t) && t.out < 0.01) lying.add(t.stack * 100 + t.level);
    for (const t of this.tapes) {
      const focus = this.state === "stack" && t === f;
      // focused: it slides out of its pile, or (the glow highlight) stays put with a halo round it
      const glowOnly = !!this.settings.focusGlow;
      t.out += ((focus && !glowOnly ? 1 : 0) - t.out) * damp(12, dt);
      // (with that setting on, the tape you're on pulses a soft blue)
      t.setGlow(focus && this.settings.focusPulse ? 0.6 + 0.4 * Math.sin(this.time * 4) : 0);
      t.held += ((t === this.held ? 1 : 0) - t.held) * damp(6, dt);
      // (lit by its own picture while in your hands, only with that setting on)
      t.setLit(this.settings.heldLight ? t.held : 0);
      t.setIdle(isIdle(t), t.out < 0.01 && lying.has(t.stack * 100 + t.level + 1));
      // a tape on one of the cabinet's shelves comes out straight, level, until it's clear of the shelf above, and
      // goes back the same way (it used to fly up through the shelf and the cabinet top)
      const shelved = inCabinet(t.home);
      const cur = t.group.position;
      if (t === this.held) {
        if (shelved && cur.z < CAB_FRONT + 0.06) {
          t.group.position.lerp(V(t.home.x, t.home.y + 0.004, CAB_FRONT + 0.12), damp(10, dt));
          t.group.quaternion.slerp(t.homeQ, damp(10, dt));
        } else {
          t.group.position.lerp(hp, damp(10, dt));
          t.group.quaternion.slerp(hq, damp(10, dt));
        }
      } else {
        const p = t.home.clone();
        // the tape you're on slides out of its stack, just enough to stand out
        p.z += t.out * (t.system ? 0.07 : 0.085);
        p.y += t.out * 0.004;
        for (const g of gone) if (t !== g && t.stack === g.stack && t.level > g.level) p.y -= g.system ? 0.0258 : TAPE.t + 0.0005;
        // coming back to a shelf: in front of its slot first, then in
        const lined = Math.abs(cur.x - p.x) < 0.012 && Math.abs(cur.y - p.y) < 0.012;
        if (shelved && !lined && cur.z > CAB_FRONT - 0.02) p.z = Math.max(p.z, CAB_FRONT + 0.12);
        t.group.position.lerp(p, damp(9, dt));
        t.group.quaternion.slerp(t.homeQ, damp(9, dt));
      }
    }
    // the TV: power-on, static on input changes, the picture
    const u = this.room.screenMat.uniforms;
    u.time.value = this.time;
    // the VHS look (rolling signal-loss band) eases in while a tape plays and out on the cable channel
    const tape = this.state === "preview" || this.state === "launching" ? 1 : 0;
    u.vhs.value += (tape - u.vhs.value) * damp(3, dt);
    u.power.value = Math.min(1, u.power.value + dt * 1.6);
    this.noise = Math.max(0, this.noise - dt * 2.4);
    // a page tape in the VCR with its page not up (loading, or between pages): just static
    if (this.loaded?.system && !this.pageOpen && !this.audioSetupOpen && (this.state === "preview" || this.state === "inserting")) this.noise = 1;
    u.noise.value = Math.max(this.noise, s.crt ? 0.006 : 0);
    if (this.state === "preview" || this.state === "launching") {
      this.counter += dt;
      if (Math.floor(this.counter) !== Math.floor(this.counter - dt)) drawVcr(this.room, `${Math.floor(this.counter / 3600)}:${String(Math.floor(this.counter / 60) % 60).padStart(2, "0")}:${String(Math.floor(this.counter) % 60).padStart(2, "0")}`, true);
    } else if (!this.loaded && !this.seq && Math.floor(this.time) !== Math.floor(this.time - dt) && this.recShow()) {
      // a game downloading: the counter shows how far it's got
    } else if (!this.loaded && !this.seq && Math.floor(this.time) !== Math.floor(this.time - dt) && this.channelCounter()) {
      // the channel's programme time, like a tape's counter (polled once a second from the page)
    } else if (!this.loaded && !this.seq && Math.floor(this.time) !== Math.floor(this.time - dt)) {
      const n = new Date();
      drawVcr(this.room, `${String(this.h24 ? n.getHours() : n.getHours() % 12 || 12).padStart(2, " ")}:${String(n.getMinutes()).padStart(2, "0")}`, false);
    }
    this.hooks.onStage?.("TV capture");
    this.tickCast();
    this.placeCable();
    this.hooks.onStage?.("TV display");
    this.placePage();
    this.screenDirty -= dt;
    if (this.screenDirty <= 0) {
      this.screenDirty = 1 / 15;
      this.osd.draw(this.osdState());
      this.screenTex.needsUpdate = true;
    }
    const gl = this.osd.glow;
    const flick = 0.92 + 0.08 * Math.sin(this.time * 13) * Math.sin(this.time * 7.3);
    // a CRT's light reads whiter than its picture: lean the colour toward a cool white, more so in the dark
    const w = 0.25 + 0.3 * (1 - this.room.lamp.level);
    this.room.tvLight.color.setRGB(gl.r + (0.75 - gl.r) * w, gl.g + (0.8 - gl.g) * w, gl.b + (1 - gl.b) * w);
    const dark = 1 - this.room.lamp.level;
    this.room.tvLight.intensity = (0.9 + gl.k * 1.5) * flick * u.power.value * (1 + dark * 0.6);
    // the spill onto the ledge and the tapes: the same light, gentler, more noticeable in the dark
    this.room.tvSpill.color.copy(this.room.tvLight.color);
    this.room.tvSpill.intensity = this.room.tvLight.intensity * (0.4 + 0.35 * (1 - this.room.lamp.level));
    // the screen glowing in the dark: a halo round the glass and its light on the floor, in the picture's colour
    const D = this.room.dark;
    const glowK = dark * u.power.value * flick * (0.55 + gl.k * 0.6);
    for (const [m, k] of [[D.halo, 0.045], [D.pool, 0], [D.standPool, 0]] as [THREE.Mesh, number][]) {
      const mm = m.material as THREE.MeshBasicMaterial;
      mm.color.setRGB(gl.r, gl.g, gl.b);
      mm.opacity = k * glowK;
      m.visible = mm.opacity > 0.003;
    }
    if (Math.floor(this.time / 60) !== Math.floor((this.time - dt) / 60)) this.h24 = steamH24(this.h24);
    tickClock(this.room, new Date(), this.h24);
    this.tickCalendar(dt);
    this.tickLamp(dt);
    this.tickDrawers(dt);
    this.tickRemote(dt);
    this.tickBoombox(dt);
    this.room.shell.outside.tick(this.time, dt);
    this.tickInstruments(dt);
    this.tickDraw();
    this.keyboard.tick(dt, this.kbPose(), this.time, !!this.typing || this.state === "keyboard");
    this.reportKbTop();
    // the headlights are real shadowed lights: their shadows are redrawn only while a car is passing
    if (this.room.shell.sweep.tick(this.time, dt, !this.settings.rain)) this.renderer.shadowMap.needsUpdate = true;
    this.tickWeather(dt);
  }

  private osdState(): OsdState {
    const tape = this.loaded;
    const inVcr = !!tape && (this.state === "preview" || this.state === "launching" || (this.state === "inserting" && (this.seq?.t ?? 0) > 2.4));
    return {
      screen: this.state === "launching" ? "launch" : inVcr && tape?.system ? "system" : inVcr ? "preview" : this.settings.cable ? "cable" : "blue",
      sys: inVcr && tape?.system ? { page: tape.system, title: tape.game.name, lines: this.sysLines } : null,
      crt: this.settings.crt,
      pageOn: this.pageOpen,
      cassetteSettings: this.audioSetupOpen ? this.settings : undefined,
      castImg: this.cast.ok ? this.cast.img : null,
      // nothing to show from the channel: offline, no channel page in this Steam (or in a plain browser), or the page
      // stopped answering
      noSignal: !(this.doc.defaultView?.navigator.onLine ?? true),
      outputVolume: this.outputVolume,
      game: inVcr ? tape!.game : null,
      hero: inVcr ? tape!.hero : null,
      logo: inVcr ? tape!.logo : null,
      item: this.item,
      inputs: this.inputs,
      counter: this.counter,
      cableNote: this.cableNote,
      channel: this.channelLabel,
      cableLive: this.cableShown,
      banner: this.banner,
      bannerT: this.bannerT,
      time: this.time,
    };
  }

  /** B and View still work while the channel page has Steam's focus (watch mode) */
  private pollPad(_dt: number) {
    const edge = (b: "b" | "view" | "x" | "left" | "right") => padDown(b) && !(Math.floor(this.prevBits / 2 ** { b: 5, view: 12, x: 6, left: 10, right: 9 }[b]) % 2 === 1);
    if (this.state === "watch" && (edge("b") || edge("view"))) this.press("b");
    else if (this.state === "watch" && edge("x")) this.press("x");
    else if (this.state === "watch" && (edge("left") || edge("right"))) this.press(edge("right") ? "right" : "left");
    this.prevBits = pad.bits;
  }

  // ───────────── the channel page over the glass ─────────────
  private cableShown = false;
  private project(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    const r = this.host.getBoundingClientRect();
    return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height, z: v.z };
  }

  // ───────────── the INTERNET tape ─────────────
  // Steam's browser view (the cable channel's, idle while a tape is in) shows the web page inside the 90s browser on
  // the TV. It's a real browser laid over the client as a plain rectangle, so it can only be shown where the page's
  // content area is a rectangle on screen: full screen, or the TV seen straight on. At other angles the browser
  // frame shows a card instead.
  private web: { url: string; area: { x: number; y: number; w: number; h: number } | null } | null = null;
  /** true while the page is actually showing */
  webShown = false;
  get webLive() {
    return this.cable.available;
  }
  /** load an address (again, if it's the one on) */
  webGo(url: string) {
    this.web = { url, area: this.web?.area ?? null };
    this.cable.tune(url, true);
  }
  /** where the content area is in the page, as fractions of the page (null: nothing to show, e.g. the start page) */
  webArea(a: { x: number; y: number; w: number; h: number } | null) {
    if (this.web) this.web.area = a;
    else if (a) this.web = { url: "", area: a };
  }
  webStop() {
    if (!this.web) return;
    this.web = null;
    this.webShown = false;
    this.cable.off();
    if (!this.loaded) this.tuneCable();
  }

  private placeWeb() {
    const w = this.web!;
    const q = this.pageQuad;
    let r: Rect | null = null;
    if (w.url && w.area && q && this.pageOpen && this.state === "preview" && this.inputs === null && !this.seq && !this.modal && this.hooks.frontmost()) {
      // the glass must be square on: its edges level and upright to within a few pixels
      const tol = 5;
      const square = Math.abs(q[0].y - q[1].y) < tol && Math.abs(q[2].y - q[3].y) < tol && Math.abs(q[0].x - q[2].x) < tol && Math.abs(q[1].x - q[3].x) < tol;
      if (square) {
        const x0 = (q[0].x + q[2].x) / 2, x1 = (q[1].x + q[3].x) / 2, y0 = (q[0].y + q[1].y) / 2, y1 = (q[2].y + q[3].y) / 2;
        const a = w.area;
        r = { x: x0 + a.x * (x1 - x0), y: y0 + a.y * (y1 - y0), w: a.w * (x1 - x0), h: a.h * (y1 - y0) };
        if (r.w < 80 || r.h < 60) r = null;
      }
    }
    this.cable.place(r, false);
    this.webShown = !!r;
  }

  // The browser keeps Spelunkr's channel timing. Only the latest decoded frame reaches the CRT.
  private outputVolume?: number;
  private meterTimer?: ReturnType<typeof setTimeout>;
  showOutputVolume(value: number) {
    this.outputVolume = clamp(Math.round(value), 0, 100);
    // DOM pages can refresh even if the room is between WebGL frames.
    if (this.pageOpen) this.hooks.onPageVolume?.(this.outputVolume);
    this.dirty();
    clearTimeout(this.meterTimer);
    this.meterTimer = setTimeout(() => {
      this.outputVolume = undefined;
      this.hooks.onPageVolume?.(undefined);
      this.dirty();
    }, 1700);
  }

  private cast = { url: "", mode: "", img: new Image(), ok: false, seq: 0, poll: 0, started: 0, lastFrame: 0, busy: false };
  private lastRecovery = -Infinity;
  private signalReport = "";
  private signalReportAt = 0;
  private directPicture = false;
  private displayObserver?: ResizeObserver;
  private displaySignature = "";
  private displayRefreshAt = 0;
  private contextLost = false;

  private resetSignal(keepPicture = false) {
    this.retrySourceAt = 0;
    this.directPicture = false;
    this.signalReport = "";
    const previous = this.cast;
    if (previous.url) void stopSignal(this.cable.token);
    this.cast = {
      url: "", mode: "", img: keepPicture ? previous.img : new Image(),
      ok: keepPicture && previous.ok, seq: 0, poll: 0, started: 0, lastFrame: 0, busy: false,
    };
    this.cableStat = null;
    this.dirty();
  }

  private displayChanged = () => {
    const win = this.doc.defaultView;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!win || !w || !h) return;
    const signature = [w, h, win.devicePixelRatio, win.screen.width, win.screen.height].join(":");
    if (signature === this.displaySignature) return;
    const changed = !!this.displaySignature;
    this.displaySignature = signature;
    this.renderer.setPixelRatio(this.settings.ps2 ? 1 : this.settings.pixels ? 0.5 : Math.min(1.5, win.devicePixelRatio || 1));
    this.resize(w, h);
    if (changed) this.displayRefreshAt = performance.now() + 350;
  };

  private pauseSignal = () => {
    if (!this.doc.hidden) {
      this.displayChanged();
      this.displayRefreshAt = performance.now() + 350;
      return;
    }
    this.resetSignal();
    this.cable.off();
  };

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.hooks.onContext?.("lost");
    this.contextLost = true;
    this.resetSignal();
    this.cable.off();
  };

  private onContextRestored = () => {
    this.hooks.onContext?.("restored");
    this.contextLost = false;
    this.screenTex.needsUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.displaySignature = "";
    this.displayChanged();
    this.displayRefreshAt = performance.now() + 350;
    this.dirty();
  };

  private tickCast() {
    const want = this.settings.cable && !this.loaded && !this.web &&
      !this.pageOpen && this.hooks.frontmost() && !this.doc.hidden && !this.contextLost;
    if (!want) {
      if (this.cast.url) this.resetSignal();
      if (!this.web) this.cable.off();
      return;
    }
    const now = performance.now();
    // Keep transitions and one periodic failure report, never one log per frame.
    const report=(state:string,detail="")=>{
      if (!this.hooks.onSignal || (this.signalReport===state && (state==="live" || now-this.signalReportAt<15000))) return;
      if (state!=="live" && this.signalReport && now-this.signalReportAt<1500) return;
      this.signalReport=state;
      this.signalReportAt=now;
      this.hooks.onSignal(`state=${state} ${detail}`);
    };
    if (!this.cable.available) {
      if (this.cableTarget && now - this.lastRecovery > 10000) {
        this.lastRecovery = now;
        this.cable.reopen(this.cableTarget);
      }
      if (!this.cable.available) {
        report("browser-unavailable",`createError=${!!this.cable.error}`);
        return;
      }
    }
    if (this.displayRefreshAt && now >= this.displayRefreshAt) {
      this.displayRefreshAt = 0;
      this.cable.refreshPlacement();
      // The browser view can survive a display move with its capture surface invalidated.
      // Reattach capture and reapply the 4:3 viewport while keeping the most recent frame.
      this.resetSignal(true);
    }
    if (!this.cable.tuned && this.cableTarget) this.cable.tune(this.cableTarget);
    const url = this.cable.url;
    if (!url) {
      if (this.cableTarget) {
        this.cableNote = "NO SIGNAL\nMENU: WATCH TV";
        report("tune-failed",`loadError=${!!this.cable.error}`);
      }
      return;
    }
    const mode = this.state === "watch" ? "fullscreen" : "crt";
    if (this.cast.url !== url) {
      if (this.cast.url) this.resetSignal();
      this.cast.url = url;
      this.cast.started = now;
    }
    const c = this.cast;
    const changedMode = c.mode !== mode;
    if (changedMode) {
      if (c.mode) c.ok = false;
      c.started = now;
      c.lastFrame = 0;
      this.directPicture = false;
      c.mode = mode;
      report("tuning",`channel=${new URL(url).pathname.slice(1)} mode=${mode}`);
      c.seq = 0;
    }
    // Archive video often needs several range requests before its first frame.
    // Reopening during buffering starts the whole request chain over.
    const waiting = !this.cableStat?.s.ok || (mode === "crt" && !c.lastFrame);
    const elapsed = now - (c.lastFrame || c.started);
    const sourceFailed = this.cableStat?.s.error === 4 && !this.cableStat.s.ok;
    if (sourceFailed && !this.cablePaused && this.retrySourceAt && now >= this.retrySourceAt) {
      this.retrySourceAt = 0;
      if (!this.sourceRetried) {
        // A renderer created before codec activation can retain its original
        // capabilities. Give Steam time to initialize, then replace just this view.
        this.sourceRetried = true;
        this.hooks.onSignal?.("state=retry-source channel="+new URL(url).pathname.slice(1));
        this.resetSignal();
        this.cable.reopen(url);
        this.cableNote = "RETRYING CHANNEL…";
        return;
      }
      // Only the random opening station may be replaced. Never move the dial
      // after the viewer chose a channel, or once a programme has played.
      if (this.tryAlternate) {
        this.tryAlternate = false;
        const ticket = ++this.tuneTicket;
        this.hooks.onSignal?.("state=alternate-station channel="+new URL(url).pathname.slice(1));
        stepChannel(1).then(ch => this.showChannel(ch, ticket));
        return;
      }
    }
    // If the player is live but the compositor has no readable picture,
    // use the native browser surface directly on a stationary, front-facing TV.
    this.directPicture = mode==="crt" && !!this.cableStat?.s.ok && now-this.cableStat.at<5000 && elapsed>3500;
    if (this.directPicture) report("direct-view",`elapsed=${Math.round(elapsed)}ms`);
    if (!this.cablePaused && waiting && elapsed > 15000 && !this.directPicture) {
      c.ok = false;
      this.cableNote = sourceFailed
        ? (this.cableStat?.s.h264 === false ? "H.264 UNAVAILABLE" : "SOURCE UNAVAILABLE") + "\n◀ ▶ CHANGE CHANNEL"
        : "NO SIGNAL\nMENU: WATCH TV";
    }
    const stalled = mode === "crt" && c.lastFrame && elapsed > 15000;
    if (!sourceFailed && !this.directPicture && !this.cablePaused && (stalled || (waiting && elapsed > 30000)) && now - this.lastRecovery > 45000) {
      this.hooks.onSignal?.(`state=reconnecting elapsed=${Math.round(elapsed)}ms frames=${c.seq}`);
      this.lastRecovery = now;
      this.resetSignal();
      this.cable.reopen(url);
      this.cableNote = "NO SIGNAL\nMENU: WATCH TV";
      return;
    }
    if (c.busy || (!changedMode && now < c.poll)) return;
    c.poll = now + (mode === "crt" && !this.cablePaused ? 50 : 180);
    c.busy = true;
    const channel = new URL(url).pathname.slice(1);
    const surface = mode === "crt" && this.cableShown && this.settings.crt ? "glass" : mode;
    void signalFrame(this.cable.token, channel, surface, this.settings.sounds ? this.settings.tvVolume : 0,
      this.cablePaused, c.seq, this.cableShown ? this.outputVolume ?? -1 : -1).then(async f => {
      if (this.cast !== c || c.mode !== mode || this.disposed || this.cable.url !== url) return;
      if (waiting && elapsed>1800 && !this.directPicture && !f?.status?.error) {
        report(f?.stage || (f ? "waiting" : "no-backend-reply"),
          `channel=${channel} mode=${mode} ready=${f?.status?.ready ?? "-"} mediaError=${f?.status?.error ?? 0} elapsed=${Math.round(elapsed)}ms`);
      }
      if (f?.status) {
        const status = f.status;
        const previousError = this.cableStat?.s.error;
        this.cableStat = { s: status, at: performance.now() };
        if (status.ok) {
          this.retrySourceAt = 0;
          this.sourceRetried = false;
          this.tryAlternate = false;
        } else if (status.error && !this.cablePaused) {
          const retry = status.error === 4 && !this.retrySourceAt && (!this.sourceRetried || this.tryAlternate);
          if (retry || previousError !== status.error) {
            const needsDecoder = status.error === 4 && status.mp4 && status.failure !== "network" &&
              (!status.h264 || status.failure === "decoder" || status.ready === 1);
            const decoder = needsDecoder ? this.cable.requestH264() : "unchanged";
            this.hooks.onSignal?.(`state=media-error channel=${channel} mediaError=${status.error} ready=${status.ready} reason=${status.failure ?? "unknown"} http=${status.http ?? 0} network=${status.network ?? "-"} mp4=${status.mp4} h264=${status.h264} aac=${status.aac} decoder=${decoder}`);
          }
          if (retry) {
            this.retrySourceAt = performance.now() + (this.sourceRetried ? 5000 : 2500);
            this.cableNote = "CHECKING VIDEO…";
          }
        }
        if (mode === "fullscreen" && f.status.ok) {
          c.lastFrame = performance.now();
          this.cableNote = "";
        }
        if (!f.status.ok && !c.img.naturalWidth) c.ok = false;
      } else if (now - c.started > 15000) {
        c.ok = false;
        this.cableStat = null;
        this.cableNote = "NO SIGNAL\nMENU: WATCH TV";
      }
      if (f && f.seq < c.seq) c.seq = 0;
      if (!f?.data || mode !== "crt") return;
      const img = new Image();
      img.src = "data:image/jpeg;base64," + f.data;
      await img.decode().catch(() => {});
      if (this.cast !== c || c.mode !== mode || this.disposed || this.cable.url !== url) return;
      if (!img.naturalWidth) { report("frame-decode-failed"); return; }
      if (!c.lastFrame || this.directPicture) report("live",`channel=${channel} firstFrame=${Math.round(performance.now()-c.started)}ms`);
      this.directPicture=false;
      c.seq = f.seq;
      c.lastFrame = performance.now();
      this.cableNote = "";
      c.img = img;
      c.ok = true;
      this.screenDirty = 0;
    }).finally(() => { c.busy = false; });
  }

  private placeCable() {
    if (this.web) return this.placeWeb();
    let r: Rect | null = null;
    const fullscreen = this.state === "watch";
    if (this.cast.url) {
      if (fullscreen && this.cableStat?.s.ok) {
        const b = this.host.getBoundingClientRect();
        r = { x: b.left, y: b.top, w: b.width, h: b.height };
      } else {
        // A completely offscreen BrowserView can have its video frames suspended.
        // Keep a tiny visible surface while the backend captures the 4:3 viewport.
        r = {x:0,y:0,w:2,h:2};
        if (this.directPicture && this.inputs===null && !this.seq && !this.modal &&
            (this.state==="cable" || this.state==="stack") && this.still>0.3) {
          const q=this.glassQuad();
          // Perspective makes the top of the glass ~4% wider, even head-on.
          if (q && this.angle===0 && Math.abs(q[0].y-q[1].y)<5 &&
              Math.abs(q[0].x-q[2].x)<(q[1].x-q[0].x)*0.05) {
            const x=Math.max(q[0].x,q[2].x), y=Math.max(q[0].y,q[1].y);
            const w=Math.min(q[1].x,q[3].x)-x,h=Math.min(q[2].y,q[3].y)-y;
            if (w>=100 && h>=75) r={x,y,w,h};
          }
        }
      }
    }
    this.cable.place(r, fullscreen && !!this.cableStat?.s.ok);
    const shown = !!r && r.w>2;
    if (shown!==this.cableShown) {
      this.cableShown = shown;
      this.dirty();
      if (shown) this.hooks.onSignal?.(`surface=${fullscreen?"fullscreen":"glass"} size=${Math.round(r!.w)}x${Math.round(r!.h)}`);
    }
  }

  private steady: SteadyLights | null = null;
  private glow = new Glow();
  /** what the cursor is resting on in the room (for the glow highlight), or null */
  private hoverObj: THREE.Object3D | null = null;

  /**
   * What gets the glow highlight right now (with the setting on; otherwise nothing): the tape you're on in a pile;
   * the button you're on on the boombox; at the BOOMBOX or BED angle, that thing (A goes to it); and anything the
   * cursor rests on that you can click (the lamp, a drawer, the calendar, the bed).
   */
  private glowTargets(): THREE.Object3D[] {
    if (!this.settings.focusGlow || this.seq) return [];
    const out: THREE.Object3D[] = [];
    if (this.state === "stack" && this.focused) out.push(this.focused.group);
    if (this.state === "boombox") {
      const b = this.boombox.selMesh();
      if (b) out.push(b);
    }
    if (this.state === "cable" || this.state === "stack") {
      const n = ANGLES[this.angle].name;
      if (n === "BOOMBOX") out.push(this.boombox.group);
      if (n === "BED") out.push(this.room.bed);
      if (this.hoverObj && performance.now() - this.cursorAt < 4000) out.push(this.hoverObj);
    }
    return out;
  }
  private camWas = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  render() {
    // the PS2 look's frame blending fades out while the view swings quickly (it smeared the switch between angles)
    const c = this.camera, lc = this.camWas;
    const motion = c.position.distanceTo(lc.p) * 6 + 2 * Math.acos(Math.min(1, Math.abs(c.quaternion.dot(lc.q))));
    lc.p.copy(c.position);
    lc.q.copy(c.quaternion);
    this.post?.setMotion(motion);
    this.steady?.sync();
    this.glow.setTargets(this.glowTargets());
    if (this.post) this.post.render(this.renderer, this.scene, this.camera, this.glow);
    else {
      this.renderer.render(this.scene, this.camera);
      if (this.glow.render(this.renderer, this.scene, this.camera)) this.glow.composite(this.renderer);
    }
  }

  dispose() {
    this.tapeSound.dispose();
    try {
      this.music.audio?.pause();
      if (this.music.audio) this.music.audio.src = "";
    } catch {
      /* gone */
    }
    try {
      this.siren?.oscs.forEach((o) => o.stop());
    } catch {
      /* already stopped */
    }
    try {
      this.rainSrc?.stop();
    } catch {
      /* already stopped */
    }
    this.rainSrc = null;
    this.weatherBus?.disconnect();
    this.disposed = true;
    clearTimeout(this.meterTimer);
    this.dlStop?.();
    this.doc.removeEventListener("visibilitychange", this.pauseSignal);
    this.doc.defaultView?.removeEventListener("resize", this.displayChanged);
    this.doc.defaultView?.visualViewport?.removeEventListener("resize", this.displayChanged);
    this.displayObserver?.disconnect();
    this.renderer.domElement.removeEventListener("webglcontextlost", this.onContextLost);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.resetSignal();
    this.doc.defaultView?.cancelAnimationFrame(this.raf);
    clearTimeout(this.frameTimer);
    this.offSettings();
    this.cable.dispose();
    for (const t of this.tapes) t.dispose();
    this.scene.traverse((o: any) => {
      o.geometry?.dispose?.();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m: any) => {
          m.map?.dispose?.();
          m.dispose?.();
        });
      }
    });
    this.post?.dispose();
    this.glow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.vignette?.remove();
  }
}
