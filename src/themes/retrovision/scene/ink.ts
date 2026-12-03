// Ink: how each instrument lays a stroke on a label (shared by drawing on the cassette in the room).
export type DrawTool = "marker" | "ballpoint" | "fountain" | "pencil" | "felt" | "eraser";

/** one stroke segment in an instrument's manner */
export function segment(g: CanvasRenderingContext2D, tool: DrawTool, col: string, x0: number, y0: number, x1: number, y1: number, speed: number) {
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  if (tool === "eraser") {
    g.globalCompositeOperation = "destination-out";
    g.lineWidth = 22;
    g.strokeStyle = "#000";
  } else {
    g.strokeStyle = col;
    g.fillStyle = col;
    switch (tool) {
      case "marker":
        g.lineWidth = 11;
        g.shadowColor = col;
        g.shadowBlur = 2.5;
        break;
      case "felt":
        g.lineWidth = 6.5;
        g.shadowColor = col;
        g.shadowBlur = 1;
        break;
      case "fountain":
        // a nib: thin when moving fast, swelling when slow
        g.lineWidth = Math.max(1.6, 5 - speed * 0.12);
        break;
      case "pencil": {
        // graphite: a grainy line made of specks
        const n = Math.max(2, Math.hypot(x1 - x0, y1 - y0));
        g.globalAlpha = 0.7;
        for (let i = 0; i < n * 3; i++) {
          const t = Math.random();
          g.fillRect(x0 + (x1 - x0) * t + (Math.random() - 0.5) * 3, y0 + (y1 - y0) * t + (Math.random() - 0.5) * 3, 1.3, 1.3);
        }
        g.restore();
        return;
      }
      default: // ballpoint
        g.lineWidth = 2.6;
    }
  }
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.restore();
}
