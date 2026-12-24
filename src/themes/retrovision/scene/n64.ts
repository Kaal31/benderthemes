import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvas, cover, loadImg, texFrom } from "./tex";

import type { CartridgeDisplay } from "../cartridge";

export const N64_ANGLE = "NINTENDO 64";

const plastic = (color: number) => new THREE.MeshLambertMaterial({ color });

function mount(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function rounded(parent: THREE.Group, material: THREE.Material, w: number, h: number, d: number, radius: number, x: number, y: number, z: number) {
  return mount(parent, new RoundedBoxGeometry(w, h, d, 2, radius), material, x, y, z);
}

// Plan of the housing. The front edge has two lobes with a recessed logo between them.
const footprint = [
  [-.126, .065], [-.113, .085], [-.092, .096], [-.069, .099], [-.046, .095],
  [-.024, .081], [0, .076], [.024, .081], [.046, .095], [.069, .099],
  [.092, .096], [.113, .085], [.126, .065], [.128, .015], [.124, -.069],
  [.111, -.091], [.088, -.099], [-.088, -.099], [-.111, -.091], [-.124, -.069], [-.128, .015],
] as const;

function shell() {
  const points: number[] = [], indices: number[] = [];
  const rings = [
    [.86, .008, 0],
    [.98, .013, 0],
    [1, .023, 0],
    [.995, .034, .003],
    [.96, .046, .012],
    [.83, .052, .017],
    [.48, .061, .009],
  ];
  const count = footprint.length;
  rings.forEach(([width, height, crown], ring) => {
    footprint.forEach(([x, z], i) => {
      points.push(x * width, height + crown * (1 - Math.abs(x) / .128), z * width);
      if (!ring) return;
      const a = (ring - 1) * count + i, b = (ring - 1) * count + (i + 1) % count;
      indices.push(a, b, b + count, a, b + count, a + count);
    });
  });
  const center = points.length / 3;
  points.push(0, .071, 0);
  const last = (rings.length - 1) * count;
  for (let i = 0; i < count; i++) indices.push(center, last + i, last + (i + 1) % count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function sticker(parent: THREE.Group, w: number, h: number, x: number, y: number, z: number, image: HTMLCanvasElement) {
  return mount(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: texFrom(image), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), x, y, z);
}

function badge() {
  const [image, g] = canvas(96, 96);
  g.fillStyle = "#181b23";
  g.fillRect(0, 0, 96, 96);
  g.fillStyle = "#6b9f57";
  g.fillRect(21, 22, 14, 53);
  g.fillStyle = "#d16658";
  g.fillRect(61, 22, 14, 53);
  g.fillStyle = "#637dcc";
  g.beginPath();
  g.moveTo(21, 22);
  g.lineTo(39, 22);
  g.lineTo(75, 75);
  g.lineTo(57, 75);
  g.closePath();
  g.fill();
  g.fillStyle = "#e1c36a";
  g.fillRect(62, 22, 13, 8);
  g.fillRect(21, 68, 14, 7);
  return image;
}

function cartridgeLabel(game: "sky-circuit" | "night-track") {
  const [image, g] = canvas(192, 108);
  const sky = game === "sky-circuit";
  const gradient = g.createLinearGradient(0, 0, 0, 92);
  gradient.addColorStop(0, sky ? "#23527a" : "#191049");
  gradient.addColorStop(1, sky ? "#f1a567" : "#ac3979");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 192, 108);

  const polygon = (color: string, points: readonly number[]) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.closePath();
    g.fill();
  };

  if (sky) {
    // A winged racer banking through an elevated course above the clouds.
    g.fillStyle = "#ffeab8";
    g.beginPath();
    g.arc(145, 25, 15, 0, Math.PI * 2);
    g.fill();
    polygon("#eabf97", [0, 67, 33, 45, 59, 64, 83, 57, 108, 81, 153, 58, 192, 70, 192, 97, 0, 97]);
    polygon("#8a7390", [0, 81, 31, 57, 58, 78, 82, 66, 104, 82, 156, 70, 192, 76, 192, 98, 0, 98]);
    g.strokeStyle = "#ffe2b3";
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(57, 45, 23, 27, -.63, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "#ffa35d";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(35, 66);
    g.lineTo(93, 47);
    g.stroke();
    polygon("#263d65", [69, 59, 111, 44, 127, 25, 148, 31, 126, 44, 165, 52, 153, 59, 115, 54, 88, 67]);
    polygon("#f4ecdd", [71, 56, 112, 40, 126, 23, 148, 28, 122, 43, 156, 50, 143, 55, 114, 50, 89, 62]);
    polygon("#67d5e7", [110, 43, 128, 35, 121, 44, 113, 47]);
  } else {
    // Tail lights and a violet city skyline behind a night-time street racer.
    g.fillStyle = "#282752";
    for (const [x, y, w] of [[0, 35, 18], [22, 22, 15], [41, 36, 15], [61, 16, 16], [81, 28, 12], [103, 18, 19], [128, 33, 17], [150, 20, 17], [173, 31, 19]]) {
      g.fillRect(x, y, w, 58 - y);
      g.fillStyle = "#e193cc";
      g.fillRect(x + 4, y + 6, 2, 4);
      g.fillRect(x + 9, y + 6, 2, 4);
      g.fillStyle = "#282752";
    }
    polygon("#231d43", [0, 91, 82, 51, 114, 51, 192, 85, 192, 108, 0, 108]);
    polygon("#62cdda", [12, 89, 80, 54, 82, 55, 32, 92]);
    polygon("#62cdda", [174, 91, 116, 55, 119, 55, 192, 91]);
    polygon("#140d24", [48, 76, 54, 65, 69, 59, 82, 46, 114, 46, 132, 60, 149, 65, 151, 80, 53, 84]);
    polygon("#b04e96", [52, 69, 69, 61, 81, 50, 113, 50, 128, 60, 145, 67, 146, 77, 54, 80]);
    polygon("#3f376a", [75, 60, 84, 51, 112, 51, 124, 60]);
    polygon("#ffa8ac", [57, 68, 77, 67, 77, 72, 58, 73]);
    polygon("#ffa8ac", [122, 66, 143, 67, 143, 72, 123, 71]);
    g.fillStyle = "#f4d7a0";
    g.fillRect(92, 68, 15, 5);
  }

  g.fillStyle = sky ? "#273953" : "#241732";
  g.fillRect(0, 82, 192, 26);
  g.fillStyle = sky ? "#8de4eb" : "#f899cb";
  g.fillRect(0, 82, 192, 2);
  g.fillStyle = "#fff2db";
  g.font = sky ? "italic bold 23px sans-serif" : "bold 23px sans-serif";
  g.textAlign = "center";
  g.fillText(sky ? "SKY CIRCUIT" : "NIGHT TRACK", 96, 102, 176);
  return image;
}

function cartridge(parent: THREE.Group, image: HTMLCanvasElement) {
  const cart = new THREE.Group();
  cart.userData.noSnap = true; // Keep the thin printed label flush with the casing.
  const contour = new THREE.Shape()
    .moveTo(-.056, 0).lineTo(.056, 0).lineTo(.056, .048)
    .quadraticCurveTo(.055, .063, .040, .065)
    .quadraticCurveTo(0, .075, -.040, .065)
    .quadraticCurveTo(-.055, .063, -.056, .048).lineTo(-.056, 0);
  const geometry = new THREE.ExtrudeGeometry(contour, {
    depth: .012, steps: 1, curveSegments: 5, bevelEnabled: true, bevelSegments: 2, bevelSize: .0015, bevelThickness: .001,
  });
  geometry.translate(0, 0, -.006);
  mount(cart, geometry, plastic(0x767780), 0, 0, 0).castShadow = true;
  rounded(cart, plastic(0x585a66), .104, .005, .014, .0015, 0, .004, 0);
  const label = sticker(cart, .087, .047, 0, .035, .008, image);
  parent.add(cart);
  return { cart, texture: (label.material as THREE.MeshLambertMaterial).map! };
}

export function buildN64() {
  const group = new THREE.Group();
  group.name = "Nintendo 64 and cartridges";

  const dark = plastic(0x161820), charcoal = plastic(0x343640), inset = plastic(0x11121a);
  const ring = plastic(0x656875), pins = plastic(0xb4a189);
  mount(group, shell(), charcoal, 0, 0, 0).castShadow = true;
  for (const x of [-.089, .089]) {
    for (const z of [-.063, .062]) rounded(group, dark, .033, .009, .026, .003, x, .005, z);
  }

  // Cartridge bay and memory cover, with their own moulded rims.
  rounded(group, dark, .142, .007, .041, .003, 0, .064, -.036);
  rounded(group, inset, .121, .003, .024, .0014, 0, .067, -.036);
  rounded(group, dark, .070, .008, .045, .004, 0, .063, .033);
  rounded(group, charcoal, .062, .005, .037, .003, 0, .068, .033);
  rounded(group, dark, .033, .007, .041, .003, -.083, .057, .017);
  rounded(group, ring, .024, .005, .014, .002, -.083, .062, .021);
  mount(group, new THREE.CylinderGeometry(.012, .013, .008, 12), ring, .083, .058, .020);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      rounded(group, dark, .006, .002, .022, .0008, side * (.075 + i * .006), .055 - i * .0011, -.06);
    }
  }

  for (const [x, z, yaw] of [[-.090, .096, -.25], [-.047, .096, .17], [.047, .096, -.17], [.090, .096, .25]]) {
    const port = new THREE.Group();
    port.position.set(x, .027, z);
    port.rotation.y = yaw;
    group.add(port);
    rounded(port, ring, .031, .020, .010, .0045, 0, 0, 0);
    rounded(port, inset, .024, .013, .003, .003, 0, 0, .004);
    for (const pin of [-.006, 0, .006]) rounded(port, pins, .002, .004, .002, .0004, pin, 0, .006);
  }
  sticker(group, .026, .026, 0, .030, .078, badge());
  rounded(group, plastic(0xad463b), .005, .003, .002, .0005, 0, .014, .078);

  const [insertedLabel, paint] = canvas(256, 150);
  const inserted = cartridge(group, insertedLabel);
  inserted.cart.visible = false;

  const loose = [
    { game: "sky-circuit", x: .210, z: .012, yaw: -.27 },
    { game: "night-track", x: .167, z: .122, yaw: .23 },
  ] as const;
  // Scene props only. World picking uses an explicit list of tapes and room controls.
  for (const { game, x, z, yaw } of loose) {
    const { cart } = cartridge(group, cartridgeLabel(game));
    cart.rotation.order = "YXZ";
    cart.rotation.set(-Math.PI / 2, yaw, 0);
    cart.position.set(x, .009, z);
  }
  // AV/HDMI adapter lead and power lead curve off the rear of the deck, along the floor and around the right edge of the stand.
  const routes = [
    { x: -.043, radius: .0034, color: 0x28252b, points: [[-.057, .020, -.143], [.051, .004, -.202], [.207, .004, -.237], [.344, .003, -.330], [.351, -.002, -.540], [.335, -.002, -.786], [.265, -.002, -.939], [.163, .076, -.955]] },
    { x: .060, radius: .0025, color: 0x484046, points: [[.082, .018, -.141], [.136, .004, -.186], [.242, .004, -.211], [.376, .003, -.306], [.384, -.002, -.540], [.365, -.002, -.790], [.303, -.002, -.941], [.195, .05, -.968]] },
  ];
  rounded(group, dark, .023, .014, .030, .003, -.050, .021, -.120); // AV-to-HDMI adapter
  for (const { x, radius, color, points } of routes) {
    const jacket = plastic(color);
    rounded(group, dark, radius * 5, radius * 4, .018, .0018, x, .029, -.098);
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(x, .029, -.106), ...points.map(([x, y, z]) => new THREE.Vector3(x, y, z))]);
    const cable = mount(group, new THREE.TubeGeometry(path, 38, radius, 5, false), jacket, 0, 0, 0);
    cable.userData.noSnap = true;
  }

  let current: CartridgeDisplay | null = null;
  let progress = 0;
  function drawLabel(title: string, image?: HTMLImageElement) {
    const { width, height } = insertedLabel;
    paint.fillStyle = "#202537";
    paint.fillRect(0, 0, width, height);
    if (image) cover(paint, image, 0, 0, width, height);
    paint.fillStyle = "#121421d9";
    paint.fillRect(0, height - 34, width, 34);
    paint.font = "bold 20px sans-serif";
    paint.textAlign = "center";
    paint.fillStyle = "#f4ead5";
    paint.fillText(title, width / 2, height - 11, width - 20);
    inserted.texture.needsUpdate = true;
  }

  return {
    group,
    setCartridge(next: CartridgeDisplay | null) {
      if (current?.id !== next?.id) {
        progress = 0;
        inserted.cart.position.set(0, .24, -.007);
        inserted.cart.rotation.x = -.18;
      }
      current = next;
      inserted.cart.visible = !!next;
      if (!next) return;
      drawLabel(next.title);
      void loadImg(next.covers).then(image => {
        if (image && current === next) drawLabel(next.title, image);
      });
    },
    tick(dt: number) {
      if (!current || progress >= 1) return;
      progress = Math.min(1, progress + dt / .72);
      const ease = progress * progress * (3 - 2 * progress);
      inserted.cart.position.set(0, THREE.MathUtils.lerp(.24, .067, ease), THREE.MathUtils.lerp(-.007, -.036, ease));
      inserted.cart.rotation.x = -.18 * (1 - ease);
    },
  };
}
