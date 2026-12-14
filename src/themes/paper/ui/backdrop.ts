// The hero backgrounds are a stack of printed sheets lying on the table. When the pick changes, the next game's
// sheet is already underneath; the top sheet's bottom-right corner lifts, curls over on a straight fold (its blank
// back showing), and the fold runs right across until the whole sheet has peeled off.
//
// Everything moves by transforms only (the GPU composites it, nothing is repainted per frame):
//   frame - a box whose x axis runs along the peel direction, origin on the fold line
//   flat  - the half x >= 0 of the frame (overflow-clipped): the sheet still lying, counter-transformed to stay put
//   flap  - the half x < 0, rotated about the fold (rotateY): the corner lifting and turning over
//   shade - the flap's shadow cast on the sheet beside the fold

export const SHEET_X = 22;
export const SHEET_Y = 58;
export const SHEET_H = 458;

const PEEL = 0.85; // s: the fold runs from the corner right across the sheet
const HALF_W = 3000; // frame halves: big enough to hold the sheet from any fold
const HALF_H = 3000;
// the peel travels from the bottom-right corner toward the top left (and a little upward)
const U: [number, number] = [-Math.cos(0.74), -Math.sin(0.74)];
const TH = Math.atan2(U[1], U[0]); // the frame's rotation
const deg = (r: number) => ((r * 180) / Math.PI).toFixed(3);

interface Sheet {
  el: HTMLElement;
  frame: HTMLElement;
  flatC: HTMLElement;
  flap: HTMLElement;
  flapC: HTMLElement;
  front: HTMLElement;
  dim: HTMLElement;
  shade: HTMLElement;
  fsh: HTMLElement;
  fshC: HTMLElement;
  curl: HTMLElement;
  key: string;
  t: number; // -1 = lying, 0.. = peeling (seconds)
  start: number;
  backShown: boolean | null;
}

export interface BackdropEvents {
  gone(key: string): void;
  peel?(): void;
}

const ease = (x: number) => x * x * (3 - 2 * x);

export class Backdrop {
  sheets: Sheet[] = [];
  raf = 0;
  last = 0;
  disposed = false;
  /** the sheet's width (it spans the screen); the fold starts at its bottom-right corner */
  w = 1300;
  constructor(
    public root: HTMLElement,
    public ev: BackdropEvents,
  ) {
    this.loop = this.loop.bind(this);
    this.bind();
  }

  /** the DOM lists the sheets bottom (newest) to top (oldest): every sheet but the newest peels away */
  bind() {
    const els = Array.from(this.root.querySelectorAll<HTMLElement>("[data-sheet]"));
    const old = new Map(this.sheets.map((s) => [s.el, s]));
    const q = (el: HTMLElement, k: string) => el.querySelector<HTMLElement>(`[data-s-${k}]`)!;
    this.sheets = els.map((el) => {
      const prev = old.get(el);
      if (prev) return prev;
      const s: Sheet = {
        el,
        frame: q(el, "frame"),
        flatC: q(el, "flat"),
        flap: q(el, "flap"),
        flapC: q(el, "flapc"),
        front: q(el, "front"),
        dim: q(el, "dim"),
        shade: q(el, "shade"),
        fsh: q(el, "fsh"),
        fshC: q(el, "fshc"),
        curl: q(el, "curl"),
        key: el.getAttribute("data-sheet") ?? "",
        t: -1,
        start: 0,
        backShown: null,
      };
      this.pose(s, -40, 0, 0);
      return s;
    });
    // the topmost goes first, the ones under it follow a beat later
    let delay = 0;
    for (let i = this.sheets.length - 1; i >= 1; i--) {
      const s = this.sheets[i];
      if (s.t < 0) {
        s.t = 0;
        s.start = delay;
        delay += 0.1;
        this.ev.peel?.();
      }
    }
    // a pile grown too tall (very fast scrolling): the covered ones in the middle can go at once
    if (this.sheets.length > 4) for (const s of this.sheets.slice(1, -3)) this.ev.gone(s.key);
    this.kick();
  }

  setWidth(w: number) {
    if (w === this.w) return;
    this.w = w;
    for (const s of this.sheets) if (s.t < 0) this.pose(s, -40, 0, 0);
  }

  kick() {
    if (!this.raf && !this.disposed) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
  }

  /** sp: how far the fold has travelled in from the corner; a: the flap's turn about the fold (0 flat, PI over) */
  private pose(s: Sheet, sp: number, a: number, lift: number) {
    const fx = this.w + sp * U[0];
    const fy = SHEET_H + sp * U[1];
    s.frame.style.transform = `translate3d(${fx.toFixed(2)}px,${fy.toFixed(2)}px,0) rotate(${deg(TH)}deg)`;
    const inv = `rotate(${deg(-TH)}deg) translate3d(${(-fx).toFixed(2)}px,${(-fy).toFixed(2)}px,0)`;
    s.flatC.style.transform = `translate3d(0,${HALF_H}px,0) ${inv}`;
    s.flapC.style.transform = `translate3d(${HALF_W}px,${HALF_H}px,0) ${inv}`;
    // the corner rises toward the viewer and over; a touch of lift off the table as it goes
    s.flap.style.transform = `perspective(2200px) translate3d(0,0,${(lift * 40).toFixed(1)}px) rotateY(${deg(a)}deg)`;
    const back = a > Math.PI / 2;
    if (back !== s.backShown) {
      s.backShown = back;
      s.front.style.visibility = back ? "hidden" : "visible";
    }
    // the back is lit most when it lies nearly flat over the sheet, darker while it stands up
    const c = Math.cos(a);
    const sn = Math.max(0, Math.sin(a));
    s.dim.style.opacity = back ? (0.04 + 0.4 * (1 + c)).toFixed(3) : "0";
    // the rolled crease on the back: it follows the fold (in the sheet's own coordinates)
    s.curl.style.transform = `translate3d(${fx.toFixed(2)}px,${fy.toFixed(2)}px,0) rotate(${deg(TH + Math.PI)}deg) translate3d(0,-${HALF_H}px,0)`;
    // the turned-over part's shadow: the flap flattened onto the paper (scaleX = cos a), pushed away from the
    // light (top left) the higher the flap stands
    s.fshC.style.transform = `translate3d(${HALF_W}px,${HALF_H}px,0) ${inv}`;
    const off = 5 + 34 * sn;
    s.fsh.style.transform = `translate3d(${(-off).toFixed(1)}px,${(off * 0.25).toFixed(1)}px,0) scaleX(${c.toFixed(4)})`;
    s.fsh.style.opacity = sp > 0 ? (0.75 - 0.3 * sn).toFixed(3) : "0";
    // the roll throws a narrow shadow onto the next sheet, just past the fold
    s.shade.style.opacity = sp > 0 ? (0.55 + 0.45 * sn).toFixed(3) : "0";
    s.shade.style.transform = `scaleX(${(0.5 + 0.9 * sn).toFixed(3)})`;
  }

  private update(dt: number): boolean {
    let moving = false;
    for (const s of [...this.sheets]) {
      if (s.t < 0) continue;
      moving = true;
      s.t += dt;
      const t = s.t - s.start;
      if (t < 0) continue;
      // the corner comes up first, then the fold runs right across to the far corner and the sheet is off
      const p = Math.min(1, t / PEEL);
      const sp = (this.w * -U[0] + SHEET_H * -U[1]) * (0.03 + 1.02 * (0.35 * p + 0.65 * p * p));
      const a = Math.PI * Math.min(0.94, 0.12 + 1.25 * ease(Math.min(1, p * 1.6)));
      this.pose(s, sp, a, Math.min(1, p * 2));
      const q = p;
      if (q >= 1) {
        const i = this.sheets.indexOf(s);
        if (i >= 0) this.sheets.splice(i, 1);
        s.el.style.visibility = "hidden";
        this.ev.gone(s.key);
      }
    }
    return moving;
  }

  private loop(now: number) {
    this.raf = 0;
    if (this.disposed) return;
    if (!this.last) this.last = now;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.update(dt)) this.raf = requestAnimationFrame(this.loop);
  }

  /** previews and stills */
  advance(sec: number) {
    for (let t = 0; t < sec; t += 1 / 60) this.update(1 / 60);
  }
}

export const FRAME = { HALF_W, HALF_H };
