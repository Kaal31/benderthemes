// The left menu: its entries and their icons (24x24 path data, drawn by the 3D panel and by the flat fallback).
import type { Place } from "../host";

export interface IconPart {
  d: string;
  mode: "fill" | "evenodd" | "stroke";
}
export interface MenuItem {
  label: string;
  place?: Place;
  icon: IconPart[];
}

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export const MENU: MenuItem[] = [
  { label: "HOME", icon: [{ d: "M12 3 2.5 11.2h2.8V21h5.2v-6h3v6h5.2v-9.8h2.8Z", mode: "fill" }] },
  {
    label: "LIBRARY",
    place: "library",
    icon: [{ d: "M2.5 3h8v8h-8Z M2.5 13h8v8h-8Z M12.5 3h9v18h-9Z M15 9h4v2h-4Z", mode: "evenodd" }],
  },
  {
    label: "STORE",
    place: "store",
    icon: [
      { d: "M1.5 3h3.2l2.6 11.2h11.4l2.3-8.4H7", mode: "stroke" },
      { d: "M7.3 6.6h13.4l-2 6.6H8.8Z " + circle(9, 19.2, 1.9) + " " + circle(17.6, 19.2, 1.9), mode: "fill" },
    ],
  },
  {
    label: "FRIENDS",
    place: "friends",
    icon: [
      { d: circle(8.6, 7.6, 3.9) + " M1 20.5c0-4.6 3.4-7.6 7.6-7.6s7.6 3 7.6 7.6Z", mode: "fill" },
      { d: circle(16.8, 8.4, 3.2) + " M17.8 20.5c0-3.2-.9-5.4-2.6-6.8 4.6-.9 7.8 1.8 7.8 6.8Z", mode: "fill" },
    ],
  },
  {
    label: "SETTINGS",
    place: "settings",
    icon: [
      {
        d: "M10.3 1.8h3.4l.6 2.9 1.8.8 2.5-1.6 2.4 2.4-1.6 2.5.8 1.8 2.9.6v3.4l-2.9.6-.8 1.8 1.6 2.5-2.4 2.4-2.5-1.6-1.8.8-.6 2.9h-3.4l-.6-2.9-1.8-.8-2.5 1.6-2.4-2.4 1.6-2.5-.8-1.8-2.9-.6v-3.4l2.9-.6.8-1.8-1.6-2.5 2.4-2.4 2.5 1.6 1.8-.8ZM12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z",
        mode: "evenodd",
      },
    ],
  },
];

/** draw an icon into a 2D canvas at (x, y), `size` pixels square */
export function drawIcon(g: CanvasRenderingContext2D, icon: IconPart[], x: number, y: number, size: number, color: string) {
  g.save();
  g.translate(x, y);
  g.scale(size / 24, size / 24);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = 2.2;
  g.lineJoin = "round";
  g.lineCap = "round";
  for (const p of icon) {
    const path = new Path2D(p.d);
    if (p.mode === "stroke") g.stroke(path);
    else g.fill(path, p.mode === "evenodd" ? "evenodd" : "nonzero");
  }
  g.restore();
}
