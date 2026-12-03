// Rain, made from what rain is: thousands of tiny impacts a second. Each drop is a click a few hundredths of a
// millisecond to a millisecond long, loud ones rare and quiet ones everywhere; together they make the crackling hiss.
// On top: the drops striking the window pane right here (bright little ticks with a glassy ring), the bubbles drops
// make landing in puddles on the sill (a short sine that slides up in pitch, the "plink" in rain), the wind's slow
// gusts, and a gutter dripping. Kept pure (no Web Audio) so it can also be rendered to a file and checked.

/** `secs` of mono rain at `sr`, plus `tail` extra seconds to fade over the start so it loops without a seam */
export function rainSamples(sr: number, secs = 8, tail = 0.5, rnd: () => number = Math.random) {
  const n = Math.floor(sr * (secs + tail));
  const d = new Float32Array(n);
  const TAU = 2 * Math.PI;
  // the gusts: slow swells that repeat exactly every `secs`
  const gust = (t: number) => 0.74 + 0.2 * Math.sin((TAU * t) / secs) + 0.1 * Math.sin((TAU * 3 * t) / secs + 1.3);
  const exp = (rate: number) => -Math.log(1 - rnd()) / rate;

  // 1 · the far rain: a soft pink wash (the street, the roofs), and a little deep murmur under it
  let b0 = 0, b1 = 0, b2 = 0, br = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099;
    b1 = 0.963 * b1 + w * 0.2965;
    b2 = 0.57 * b2 + w * 1.0527;
    br = (br + w * 0.02) / 1.02;
    d[i] = ((b0 + b1 + b2 + w * 0.1848) * 0.02 + br * 0.14) * gust(i / sr);
  }

  // 2 · the patter: drops everywhere outside, each a tiny decaying click; nearer ones brighter and louder
  for (let t = 0; ; ) {
    const g = gust(t % secs);
    t += exp(5000 * g);
    const at = Math.floor(t * sr);
    if (at >= n) break;
    const near = rnd();
    const a = (0.012 + 0.06 * near ** 6) * g;
    const ln = 6 + Math.floor(rnd() * 34);
    const dec = Math.exp(-4.5 / ln);
    const bright = 0.15 + 0.85 * near; // a one-pole lowpass per drop: far ones are dull
    let e = a, y = 0;
    for (let k = 0; k < ln && at + k < n; k++) {
      y += bright * ((rnd() * 2 - 1) * e - y);
      d[at + k] += y;
      e *= dec;
    }
  }

  // 3 · drops hitting this window: a sharp tick and the pane's short glassy ring
  for (let t = 0; ; ) {
    const g = gust(t % secs);
    t += exp(9 * g * g);
    const at = Math.floor(t * sr);
    if (at >= n) break;
    const a = (0.012 + 0.05 * rnd() ** 3) * g;
    const f = 1700 + rnd() * 2600;
    const tau = (0.0012 + rnd() * 0.0025) * sr;
    const ln = Math.min(Math.floor(tau * 5), n - at);
    for (let k = 0; k < ln; k++) d[at + k] += (k < 3 ? (rnd() * 2 - 1) * a * 1.5 : 0) + Math.sin((TAU * f * k) / sr) * a * Math.exp(-k / tau);
  }

  // 4 · puddles on the sill: each drop traps a bubble that rings and slides up in pitch as it shrinks
  for (let t = 0; ; ) {
    const g = gust(t % secs);
    t += exp(22 * g);
    const at = Math.floor(t * sr);
    if (at >= n) break;
    const f0 = 1100 + rnd() * 2600;
    const tau = sr * (0.003 + 9 / f0);
    const a = 0.006 + 0.03 * rnd() ** 2;
    const ln = Math.min(Math.floor(tau * 4), n - at);
    let ph = 0;
    for (let k = 0; k < ln; k++) {
      const s = k / sr;
      ph += (TAU * f0 * (1 + 14 * s)) / sr;
      const on = k < 24 ? k / 24 : 1;
      d[at + k] += Math.sin(ph) * a * on * Math.exp(-k / tau);
    }
  }

  // 5 · a gutter somewhere: a slow drip into a puddle, a duller plip that falls a little
  for (let t = 0.3; t < secs + tail - 0.2; t += 0.9 + rnd() * 0.7) {
    const at = Math.floor(t * sr), ln = Math.floor(sr * 0.08);
    const f0 = 650 + rnd() * 250;
    let ph = 0;
    for (let k = 0; k < ln && at + k < n; k++) {
      ph += (TAU * f0 * (1 + 2.5 * (k / sr))) / sr;
      d[at + k] += Math.sin(ph) * 0.015 * Math.exp(-k / (sr * 0.016));
    }
  }

  // a steady level whatever the dice did
  let ss = 0;
  for (let i = 0; i < n; i++) ss += d[i] * d[i];
  const k = 0.2 / Math.sqrt(ss / n);
  for (let i = 0; i < n; i++) d[i] *= k;
  return d;
}
