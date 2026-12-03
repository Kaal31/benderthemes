// The posters on the walls come from your own library: your newest Steam screenshots first (one per game, never a
// spoiler-marked one), then the hero art of the games you've played most. Each is printed like a poster: the picture
// cropped to fit, the game's logo (or its name) over a dark band, a white border and a strip of tape at the corners.
import * as THREE from "three";
import type { Game } from "../host";
import { canvas, cover, loadImg, printLook, rng, texFrom } from "./tex";

declare const SteamClient: any;

interface Pick { img: HTMLImageElement; logo: HTMLImageElement | null; name: string; shot: boolean }

async function screenshots(): Promise<{ appid: number; url: string }[]> {
  try {
    const S = SteamClient?.Screenshots;
    if (!S) return [];
    const all: any[] = (await (S.GetAllAppsLocalScreenshotsRange?.(0, 120) ?? S.GetAllLocalScreenshots?.())) ?? [];
    return all
      .filter((s) => s && typeof s.strUrl === "string" && s.strUrl && !s.bSpoilers)
      .sort((a, b) => Number(b.nCreated ?? 0) - Number(a.nCreated ?? 0))
      .map((s) => ({ appid: Number(s.nAppID), url: String(s.strUrl) }));
  } catch {
    return [];
  }
}

export async function pickPosterArt(games: Game[], n: number): Promise<Pick[]> {
  const byId = new Map(games.map((g) => [g.appid, g]));
  const out: Pick[] = [];
  const used = new Set<number>();
  // your own screenshots, newest first, one per game
  for (const s of await screenshots()) {
    if (out.length >= n) break;
    if (used.has(s.appid)) continue;
    const img = await loadImg([s.url]);
    if (!img) continue;
    const g = byId.get(s.appid);
    used.add(s.appid);
    out.push({ img, logo: g ? await loadImg(g.logo) : null, name: g?.name ?? "", shot: true });
  }
  // then the hero art of the games you've played most
  const most = [...games].filter((g) => !used.has(g.appid) && !g.nonSteam).sort((a, b) => b.mins - a.mins);
  for (const g of most) {
    if (out.length >= n) break;
    const img = await loadImg(g.hero.length ? g.hero : g.landscape);
    if (!img) continue;
    used.add(g.appid);
    out.push({ img, logo: await loadImg(g.logo), name: g.name, shot: false });
  }
  return out;
}

/** print one poster of w × h metres */
export function paintPoster(p: Pick, w: number, h: number, seed: number) {
  const H = 720, W = Math.round((H * w) / h);
  const [c, g] = canvas(W, H);
  const r = rng(seed);
  const m = Math.round(W * 0.045);
  g.fillStyle = "#f2eee4";
  g.fillRect(0, 0, W, H);
  cover(g, p.img, m, m, W - m * 2, H - m * 2);
  printLook(g, m, m, W - m * 2, H - m * 2, { rim: 6, strength: 0.85 });
  // a dark band low on the picture for the title
  const band = g.createLinearGradient(0, H * 0.58, 0, H - m);
  band.addColorStop(0, "rgba(6,4,18,0)");
  band.addColorStop(0.55, "rgba(6,4,18,0.72)");
  band.addColorStop(1, "rgba(6,4,18,0.88)");
  g.fillStyle = band;
  g.fillRect(m, H * 0.58, W - m * 2, H * 0.42 - m);
  if (p.logo) {
    const lw = p.logo.naturalWidth, lh = p.logo.naturalHeight;
    const k = Math.min((W - m * 4) / lw, (H * 0.2) / lh);
    g.drawImage(p.logo, (W - lw * k) / 2, H - m * 2.2 - lh * k, lw * k, lh * k);
  } else if (p.name) {
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    let px = 64;
    g.font = `900 ${px}px Impact, "Arial Black", Arial`;
    while (px > 22 && g.measureText(p.name.toUpperCase()).width > W - m * 4) {
      px -= 2;
      g.font = `900 ${px}px Impact, "Arial Black", Arial`;
    }
    g.fillText(p.name.toUpperCase(), W / 2, H - m * 2.4);
  }
  if (p.shot) {
    // your own shot: a small caption, like a print you had made
    g.fillStyle = "rgba(255,255,255,0.65)";
    g.font = "italic 16px Georgia, serif";
    g.textAlign = "right";
    g.fillText("my screenshot", W - m * 1.6, H - m * 1.2);
  }
  // paper sheen and a little wear
  const sh = g.createLinearGradient(0, 0, W, H);
  sh.addColorStop(0, "rgba(255,255,255,0.1)");
  sh.addColorStop(0.35, "rgba(255,255,255,0)");
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
    g.fillRect(r() * W, r() * H, 1, 1);
  }
  // masking tape at two or four corners
  const tape = (x: number, y: number, a: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = "rgba(236,226,190,0.85)";
    g.fillRect(-34, -11, 68, 22);
    g.restore();
  };
  tape(8, 8, -0.7);
  tape(W - 8, 8, 0.7);
  if (r() < 0.6) {
    tape(8, H - 8, 0.7);
    tape(W - 8, H - 8, -0.7);
  }
  return c;
}

/** put library art on the room's posters (keeps the painted ones if nothing loads) */
export async function dressPosters(posters: THREE.Mesh[], games: Game[]) {
  const picks = await pickPosterArt(games, posters.length);
  picks.forEach((p, i) => {
    const mesh = posters[i];
    const geo = mesh.geometry as THREE.PlaneGeometry;
    const { width, height } = geo.parameters;
    const mat = mesh.material as THREE.MeshLambertMaterial;
    mat.map?.dispose();
    mat.map = texFrom(paintPoster(p, width, height, i + 3));
    mat.needsUpdate = true;
  });
}
