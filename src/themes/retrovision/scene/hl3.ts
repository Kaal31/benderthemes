// A tape that can't be: Half-Life 3. It lies on the floor, you can pick it up and turn it over, but it won't go in.
// Its art is painted here: the badge-and-lambda cover the user picked, redrawn in code.
import type { Game } from "../host";
import { canvas } from "./tex";

export const HL3_ID = -3;

export const HL3_GAME: Game = {
  appid: HL3_ID, gameid: "hl3", name: "Half-Life 3", last: 0, mins: 0, installed: false, nonSteam: true, deck: 0,
  portrait: [], landscape: [], hero: [], logo: [],
};

/** the front: black, the orange badge (a ring with a tail up and right, the lambda inside, a superscript 3 on the
 *  tail), and the spaced-out title under it */
export function hl3Cover() {
  const W = 600, H = 900;
  const [c, g] = canvas(W, H);
  g.fillStyle = "#050505";
  g.fillRect(0, 0, W, H);
  const OR = "#ec6f00";
  const cx = 270, cy = 360, R = 165;
  // the badge: a disc, and a broad wedge from its top edge out to a rounded corner up and right and back in at the
  // lower right, the two filled as one orange shape
  g.fillStyle = OR;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  const tx = cx + R * 1.55, ty = cy - R * 0.98;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx - R * 0.12, cy - R);
  g.arcTo(tx, ty, cx + R * 0.62, cy + R * 0.78, 58);
  g.lineTo(cx + R * 0.62, cy + R * 0.78);
  g.closePath();
  g.fill();
  // the dark disc inside, with a faint sheen
  const inner = g.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, R * 0.8);
  inner.addColorStop(0, "#1a1a1a");
  inner.addColorStop(1, "#050505");
  g.fillStyle = inner;
  g.beginPath();
  g.arc(cx, cy, R * 0.79, 0, Math.PI * 2);
  g.fill();
  // the lambda
  g.fillStyle = OR;
  g.font = "bold 250px 'Arial', 'Helvetica', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("λ", cx + 4, cy + 14);
  // the 3 on the tail
  g.fillStyle = "#050505";
  g.font = "bold 66px 'Arial', 'Helvetica', sans-serif";
  g.fillText("3", cx + R * 1.13, cy - R * 0.6);
  // the title, letters spaced wide, the A as a lambda
  g.fillStyle = OR;
  g.font = "bold 40px 'Arial', 'Helvetica', sans-serif";
  const letters = ["H", "λ", "L", "F", "-", "L", "I", "F", "E"];
  const step = 44, x0 = W / 2 - (step * (letters.length - 1)) / 2 - 8;
  letters.forEach((ch, i) => g.fillText(ch, x0 + i * step, 640));
  g.font = "bold 24px 'Arial', 'Helvetica', sans-serif";
  g.fillText("3", x0 + (letters.length - 1) * step + 30, 622);
  return c;
}

/** the "screenshot" on the back: a crowbar on a crate, more or less */
export function hl3Shot() {
  const [c, g] = canvas(960, 540);
  const bg = g.createLinearGradient(0, 0, 0, 540);
  bg.addColorStop(0, "#3b2e22");
  bg.addColorStop(1, "#15100b");
  g.fillStyle = bg;
  g.fillRect(0, 0, 960, 540);
  g.fillStyle = "#6b4a28";
  g.fillRect(330, 300, 300, 200);
  g.strokeStyle = "#3d2a16";
  g.lineWidth = 10;
  g.strokeRect(335, 305, 290, 190);
  g.beginPath();
  g.moveTo(335, 305);
  g.lineTo(625, 495);
  g.stroke();
  g.strokeStyle = "#c8341f";
  g.lineWidth = 16;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(380, 280);
  g.lineTo(640, 150);
  g.quadraticCurveTo(675, 140, 670, 175);
  g.stroke();
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.font = "bold 28px Arial";
  g.textAlign = "center";
  g.fillText("NO SCREENSHOTS AVAILABLE", 480, 80);
  return c;
}
