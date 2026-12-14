// The Recent Games row as a hanging mobile: every cover is a cardboard cut-out tied to one thin thread that runs up
// out of the top of the screen. The tops of the threads ride an overhead rail; when the row slides, the rail drags
// the threads and each card swings, twists on its thread and settles like a real hung card. The selected card drops
// a little lower on its thread and flips round to show its wide print.
//
// Physics per card (fixed 120 Hz steps, frame-rate independent):
//   anchor x   - spring toward its slot on the rail (the rail is what pulls the thread)
//   swing θ    - a physical pendulum about the thread's top: θ'' = -(g/L) sin θ - d θ' - (a_anchor / L) cos θ
//   twist φ    - torsion of the thread (rotateY of the card), fed a little by the swing
//   drop y     - the thread's stretch: a bouncy spring (cards arrive from above on first show)
//   flip       - the card turns edge-on, swaps between its tall and wide print, and turns back (never seen edge-on)
// Idle: at most ~2° of draught sway (a pure function of time and place), and the loop slows to 30 Hz when nothing moves.

export const ROW_LEFT = 36;
export const ROW_TOP = 152;
export const CARD_W = 172;
export const CARD_H = 258;
export const WIDE_W = 552;
export const GAP = 18;
/** the thread's top, above the screen's top edge, hidden behind the top strip */
export const PIVOT_Y = -46;
const SEL_DROP = 14;
const G = 3600; // px/s² — gives a ~1.9 s swing for a typical thread
const STEP = 1 / 120;

interface Card {
  hang: HTMLElement;
  card: HTMLElement;
  edge: HTMLElement | null;
  sheen: HTMLElement | null;
  thread: HTMLElement;
  shade: HTMLElement | null;
  len: number; // rest thread length, px (to the card's top)
  ax: number;
  vx: number;
  ox: number; // last anchor velocity (for acceleration)
  th: number;
  w: number; // angular velocity of the swing
  phi: number;
  wphi: number;
  y: number;
  vy: number;
  wide: boolean;
  flip: number; // 0 = idle; 0..1 while flipping
  wantWide: boolean;
  delay: number; // seconds before it is lowered in (first show)
  seed: number;
}

export interface MobileOpts {
  /** 0..2: how hard covers swing when the row moves */
  swing: number;
  breeze: boolean;
  /** cards come down on their threads when first shown */
  intro: boolean;
  onLanded?: () => void;
}

const hash = (n: number) => {
  let h = (n | 0) * 2654435761;
  h ^= h >>> 15;
  return ((h >>> 0) % 10000) / 10000;
};

export class Mobile {
  cards: Card[] = [];
  idle = false;
  still = 0;
  sel = 0;
  scroll = 0;
  t = 0;
  raf = 0;
  last = 0;
  acc = 0;
  calm = 0;
  opts: MobileOpts;
  landed = false;
  disposed = false;

  constructor(
    public root: HTMLElement,
    opts: MobileOpts,
  ) {
    this.opts = opts;
    this.bind(true);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /** (re)read the cards from the DOM: keep the state of cards that stay, new ones start from their slot */
  bind(first = false) {
    const els = Array.from(this.root.querySelectorAll<HTMLElement>("[data-hang]"));
    const old = new Map(this.cards.map((c) => [c.hang, c]));
    this.cards = els.map((hang, i) => {
      const prev = old.get(hang);
      if (prev) return prev;
      const seed = hash(i * 7919 + 13);
      const len = ROW_TOP - PIVOT_Y + Math.round((seed - 0.5) * 10);
      const c: Card = {
        hang,
        card: hang.querySelector<HTMLElement>("[data-card]")!,
        thread: hang.querySelector<HTMLElement>("[data-thread]")!,
        shade: hang.querySelector<HTMLElement>("[data-shade]"),
        edge: hang.querySelector<HTMLElement>(".edge"),
        sheen: hang.querySelector<HTMLElement>(".sheen"),
        len,
        ax: 0,
        vx: 0,
        ox: 0,
        th: 0,
        w: 0,
        phi: (seed - 0.5) * 0.2,
        wphi: 0,
        y: first && this.opts.intro ? -(ROW_TOP + CARD_H + 120) : 0,
        vy: 0,
        wide: false,
        flip: 0,
        wantWide: false,
        delay: first && this.opts.intro ? 0.25 + i * 0.075 : 0,
        seed,
      };
      return c;
    });
    if (first && !this.opts.intro) this.landed = true;
    this.applyWide(true);
    const slots = this.slots();
    for (const c of this.cards) if (!old.has(c.hang)) c.ax = slots[this.cards.indexOf(c)];
  }

  /** slot centres along the rail for the current selection, after the row's scroll */
  slots(): number[] {
    const out: number[] = [];
    let x = ROW_LEFT;
    let selLeft = ROW_LEFT;
    this.cards.forEach((c, i) => {
      const w = i === this.sel && c.hang.hasAttribute("data-widen") ? WIDE_W : CARD_W;
      if (i === this.sel) selLeft = x;
      out.push(x + w / 2);
      x += w + GAP;
    });
    // like Steam, the row slides left once focus is past the second cover, keeping one cover before it in view
    const total = x - GAP;
    const maxScroll = Math.max(0, total - (1280 - ROW_LEFT));
    this.scroll = Math.min(maxScroll, Math.max(0, selLeft - (ROW_LEFT + CARD_W + GAP)));
    return out.map((v) => v - this.scroll);
  }

  setSelected(i: number) {
    if (i === this.sel || i < 0 || i >= this.cards.length) return;
    this.sel = i;
    this.applyWide(false);
    this.wake();
  }

  private applyWide(instant: boolean) {
    this.cards.forEach((c, i) => {
      c.wantWide = i === this.sel && c.hang.hasAttribute("data-widen");
      if (c.wantWide === c.wide) return;
      if (instant) this.setWide(c, c.wantWide);
      else if (!c.flip) c.flip = 0.0001;
    });
  }

  private setWide(c: Card, wide: boolean) {
    c.wide = wide;
    c.hang.classList.toggle("wide", wide);
    c.hang.style.width = `${wide ? WIDE_W : CARD_W}px`;
  }

  /** a nudge: the row was touched, run at full rate */
  wake() {
    this.calm = 0;
  }

  /** a flick of the thread (A pressed, or the card was tapped) */
  pluck(i: number, dir = 1) {
    const c = this.cards[i];
    if (!c) return;
    c.vy += 260;
    c.w += 0.9 * dir;
    c.wphi += 2.4 * dir;
    this.wake();
  }

  setOpts(o: Partial<MobileOpts>) {
    Object.assign(this.opts, o);
    this.wake();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
  }

  private step(dt: number, slots: number[]) {
    const k = 60;
    const damp = 2 * Math.sqrt(k);
    // a real pendulum dragged 190 px swings ~30°: the rail's pull reaches the card softened, ~6-8° per step
    const gain = this.opts.swing * 0.24;
    let landing = false;
    this.cards.forEach((c, i) => {
      // first show: the card is lowered on its thread after its delay
      if (c.delay > 0) {
        c.delay -= dt;
        if (c.delay <= 0) {
          c.vy = 380;
          c.w += (c.seed - 0.5) * 0.5;
        }
        landing = true;
        c.ax = slots[i];
        return;
      }
      // the rail pulls the thread's top toward its slot
      const ax = k * (slots[i] - c.ax) - damp * c.vx;
      c.vx += ax * dt;
      c.ax += c.vx * dt;
      const acc = (c.vx - c.ox) / dt;
      c.ox = c.vx;
      // the pendulum (effective length to the card's middle)
      const L = c.len + c.y + CARD_H / 2;
      const alpha = -(G / L) * Math.sin(c.th) - 1.25 * c.w - (gain * acc * Math.cos(c.th)) / L;
      c.w += alpha * dt;
      c.th += c.w * dt;
      if (c.th > 0.3) { c.th = 0.3; c.w *= -0.3; }
      if (c.th < -0.3) { c.th = -0.3; c.w *= -0.3; }
      // the thread's torsion: a slow twist, nudged by the swing
      const ap = -5.5 * c.phi - 0.55 * c.wphi + 3.5 * c.w * gain;
      c.wphi += ap * dt;
      c.phi += c.wphi * dt;
      c.phi = Math.max(-0.7, Math.min(0.7, c.phi));
      // the thread's stretch: bouncy; the selected card hangs a bit lower
      const ty = i === this.sel && c.wantWide ? SEL_DROP : 0;
      const ay = 70 * (ty - c.y) - 2 * Math.sqrt(70) * 0.32 * c.vy;
      c.vy += ay * dt;
      c.y += c.vy * dt;
      if (c.y < -40 && c.vy < 0 && !landing) landing = true;
      // the flip: edge-on at 0.5 swaps the print, then it turns back
      if (c.flip > 0) {
        const before = c.flip;
        c.flip = Math.min(1, c.flip + dt / 0.3);
        if (before < 0.5 && c.flip >= 0.5) {
          this.setWide(c, c.wantWide);
          c.wphi += (c.wantWide ? 1 : -1) * 1.2;
        }
        if (c.flip >= 1) {
          c.flip = 0;
          if (c.wantWide !== c.wide) c.flip = 0.0001;
        }
      }
    });
    if (!landing && !this.landed) {
      this.landed = true;
      this.opts.onLanded?.();
    }
  }

  private energy(): number {
    let e = 0;
    for (const c of this.cards) e += Math.abs(c.vx) * 0.01 + Math.abs(c.w) + Math.abs(c.wphi) * 0.3 + Math.abs(c.vy) * 0.01 + (c.flip ? 1 : 0) + (c.delay > 0 ? 1 : 0);
    return e;
  }

  private render() {
    const t = this.t;
    const breeze = this.opts.breeze ? 1 : 0;
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      const wcard = c.wide ? WIDE_W : CARD_W;
      // the draught: a whisper of sway, longer threads drift more slowly
      const ph = t * 0.85 + c.seed * 9 + i * 0.6;
      const sway = breeze * 0.022 * (0.55 * Math.sin(ph) + 0.1 * Math.sin(2.31 * ph + 1.7));
      const twist = breeze * 0.07 * Math.sin(t * 0.37 + c.seed * 17);
      const f = c.flip ? Math.abs(Math.cos(Math.PI * c.flip)) : 1;
      const sx = Math.max(0.02, f);
      const phi = c.phi + twist;
      c.hang.style.transform = `translate3d(${(c.ax - wcard / 2).toFixed(2)}px,0,0) rotate(${(c.th + sway).toFixed(4)}rad)`;
      c.card.style.transform = `translate3d(0,${(c.len + c.y).toFixed(2)}px,0) perspective(900px) rotateY(${phi.toFixed(4)}rad) scaleX(${sx.toFixed(3)})`;
      const tl = Math.max(0, c.len + c.y + 6);
      c.thread.style.transform = `scaleY(${(tl / 400).toFixed(4)})`;
      // the board's cut edge shows on the side turned away; the sheen slides with the twist (both GPU transforms)
      const tw = Math.sin(phi);
      if (c.edge) c.edge.style.transform = `translate3d(${(3 - tw * 9).toFixed(2)}px,4px,0)`;
      if (c.sheen) c.sheen.style.transform = `translate3d(${(tw * 62).toFixed(2)}%,0,0)`;
      // a card turned away from the light (upper left) darkens a little
      if (c.shade) c.shade.style.opacity = (Math.min(0.5, Math.max(0, -Math.sin(phi) * 0.9 + (1 - f) * 0.5))).toFixed(3);
    }
  }

  private loop(now: number) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (!this.last) this.last = now;
    let dt = Math.min(0.1, (now - this.last) / 1000);
    // at rest only the draught moves: 30 Hz is plenty
    const e = this.energy();
    this.calm = e < 0.02 ? this.calm + dt : 0;
    // idle for the focus ring: the row has settled (a slow leftover twist doesn't count)
    this.still = e < 0.35 ? this.still + dt : 0;
    const idle = this.still > 0.12;
    this.idle = idle;
    if (this.calm > 0.6 && now - this.last < 1000 / 31) return;
    if (this.calm > 0.6 && !this.opts.breeze && this.landed) {
      this.last = now;
      return;
    }
    this.last = now;
    this.t += dt;
    const slots = this.slots();
    this.acc += dt;
    while (this.acc >= STEP) {
      this.step(STEP, slots);
      this.acc -= STEP;
    }
    this.render();
  }

  /** for previews and stills: advance the mobile by s seconds right away */
  advance(s: number) {
    const slots = this.slots();
    for (let x = 0; x < s; x += STEP) {
      this.t += STEP;
      this.step(STEP, slots);
    }
    this.render();
  }
}
