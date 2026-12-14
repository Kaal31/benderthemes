// The hero art as a pencil drawing, for the drawn-in background change: the picture's edges traced (Sobel) and a
// little of its shading kept, in warm graphite on white. Made once per picture on a small canvas and kept.
// If the picture can't be read back (another origin without CORS), there is no sketch and a CSS filter stands in.

const cache = new Map<string, string | null>();

export function sketchOf(url: string): string | null | undefined {
  return cache.get(url);
}

export function makeSketch(url: string, im: HTMLImageElement): string | null {
  if (cache.has(url)) return cache.get(url)!;
  let out: string | null = null;
  try {
    const W = 640;
    const H = Math.max(1, Math.round((W * im.naturalHeight) / Math.max(1, im.naturalWidth)));
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (x) {
      x.drawImage(im, 0, 0, W, H);
      const d = x.getImageData(0, 0, W, H);
      const p = d.data;
      const g = new Float32Array(W * H);
      for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.3 * p[j] + 0.59 * p[j + 1] + 0.11 * p[j + 2];
      for (let y = 0; y < H; y++)
        for (let xx = 0; xx < W; xx++) {
          const i = y * W + xx;
          let v = 255;
          if (y > 0 && y < H - 1 && xx > 0 && xx < W - 1) {
            const a = g[i - W - 1], b = g[i - W], cc = g[i - W + 1], dd = g[i - 1], f = g[i + 1], gg = g[i + W - 1], h = g[i + W], k = g[i + W + 1];
            const gx = cc + 2 * f + k - a - 2 * dd - gg;
            const gy = gg + 2 * h + k - a - 2 * b - cc;
            const mag = Math.sqrt(gx * gx + gy * gy);
            // the line, plus a soft tone where the picture is dark (the shading a pencil would add)
            v = 255 - Math.min(235, mag * 1.6 + (255 - g[i]) * 0.28);
          }
          const j = i * 4;
          p[j] = v;
          p[j + 1] = v * 0.97 + 6;
          p[j + 2] = v * 0.9 + 14;
          p[j + 3] = 255;
        }
      x.putImageData(d, 0, 0);
      out = c.toDataURL("image/jpeg", 0.82);
    }
  } catch {
    out = null; // a picture we may not read back
  }
  cache.set(url, out);
  return out;
}

/** brush strokes that reveal the drawing a pass at a time: N wavy diagonal bands, together covering the sheet */
export const STROKES = 6;
export const strokeMasks: string[] = (() => {
  const out: string[] = [];
  let r = 7;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < STROKES; i++) {
    // a scribble of a few passes across this band, in 0..100 × 0..100 space (stretched to the sheet)
    const x0 = (i / STROKES) * 118 - 12;
    let d = "";
    const passes = 4;
    for (let k = 0; k <= passes; k++) {
      const y = (k / passes) * 112 - 6;
      const x = x0 + (k % 2 ? 26 : 0) + (rnd() - 0.5) * 6;
      d += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><filter id="b"><feGaussianBlur stdDeviation="1.2"/></filter><path d="${d}" fill="none" stroke="#000" stroke-width="${(118 / STROKES) * 1.05}" stroke-linecap="round" stroke-linejoin="round" filter="url(#b)"/></svg>`;
    out.push(`url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  return out;
})();
