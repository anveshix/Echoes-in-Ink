// Pure data, procedural ground generator, and 3D shape mathematics
// distilled from "Fly Your Imagination in Flock" by Paras Pranav.

export type FlockWorldId =
  | "dusk"
  | "village"
  | "city"
  | "desert"
  | "ocean"
  | "meadow"
  | "space"
  | "paper";

export type FlockShapeId =
  | "ribbon"
  | "orbit"
  | "vortex"
  | "wave"
  | "globe"
  | "helix"
  | "infinity"
  | "heart"
  | "rangoli";

export type FlockGroundKind = "reeds" | "village" | "city" | "dunes" | "hills" | "none";

export type RgbTuple = [number, number, number];

export interface FlockWorldDef {
  id: FlockWorldId;
  label: string;
  day: RgbTuple[];
  night: RgbTuple[];
  glow: RgbTuple;
  shade: [RgbTuple, RgbTuple];
  cloud: number;
  light: number;
  stars: number;
  water: number; // 1 = no water
  ground: FlockGroundKind;
  ink: [string, string, string, string, string, string];
}

export const FLOCK_SHAPES: Array<{ id: FlockShapeId; label: string }> = [
  { id: "ribbon", label: "Ribbon" },
  { id: "orbit", label: "Orbit" },
  { id: "vortex", label: "Vortex" },
  { id: "wave", label: "Wave" },
  { id: "globe", label: "Globe" },
  { id: "helix", label: "Helix" },
  { id: "infinity", label: "Infinity" },
  { id: "heart", label: "Heart" },
  { id: "rangoli", label: "Rangoli" },
];

const NIGHT_RAMP: RgbTuple[] = [
  [0.04, 0.04, 0.115],
  [0.058, 0.074, 0.19],
  [0.08, 0.135, 0.27],
  [0.15, 0.275, 0.41],
  [0.33, 0.45, 0.52],
];

export const FLOCK_WORLDS: Record<FlockWorldId, FlockWorldDef> = {
  dusk: {
    id: "dusk",
    label: "Dusk reeds",
    day: [
      [0.43, 0.53, 0.68],
      [0.61, 0.685, 0.785],
      [0.82, 0.79, 0.815],
      [0.965, 0.815, 0.7],
      [0.975, 0.64, 0.5],
    ],
    night: NIGHT_RAMP,
    glow: [1, 0.7, 0.4],
    shade: [
      [0.6, 0.55, 0.68],
      [0.7, 0.47, 0.5],
    ],
    cloud: 1,
    light: 1,
    stars: 1,
    water: 0.895,
    ground: "reeds",
    ink: [
      "rgba(74,70,110,.36)",
      "rgba(38,40,68,.62)",
      "#2a2c46",
      "#23253b",
      "#1a1c2c",
      "#10131a",
    ],
  },
  village: {
    id: "village",
    label: "Village",
    day: [
      [0.55, 0.7, 0.86],
      [0.72, 0.82, 0.88],
      [0.9, 0.87, 0.78],
      [0.98, 0.85, 0.62],
      [0.99, 0.74, 0.46],
    ],
    night: NIGHT_RAMP,
    glow: [1, 0.74, 0.38],
    shade: [
      [0.72, 0.66, 0.68],
      [0.8, 0.58, 0.46],
    ],
    cloud: 0.7,
    light: 1,
    stars: 1,
    water: 0.925,
    ground: "village",
    ink: [
      "rgba(120,110,96,.45)",
      "rgba(82,78,58,.75)",
      "#3d3a2a",
      "#33301f",
      "#28261a",
      "#1a1a12",
    ],
  },
  city: {
    id: "city",
    label: "City skyline",
    day: [
      [0.5, 0.56, 0.7],
      [0.66, 0.68, 0.78],
      [0.84, 0.76, 0.78],
      [0.97, 0.76, 0.66],
      [0.98, 0.62, 0.48],
    ],
    night: NIGHT_RAMP,
    glow: [1, 0.62, 0.42],
    shade: [
      [0.58, 0.54, 0.66],
      [0.7, 0.46, 0.5],
    ],
    cloud: 0.8,
    light: 1,
    stars: 0.5,
    water: 0.915,
    ground: "city",
    ink: [
      "rgba(92,84,120,.45)",
      "rgba(56,54,84,.78)",
      "#2c2c46",
      "#24253a",
      "#1b1c2c",
      "#12141c",
    ],
  },
  desert: {
    id: "desert",
    label: "Desert dunes",
    day: [
      [0.45, 0.66, 0.82],
      [0.66, 0.78, 0.82],
      [0.9, 0.84, 0.72],
      [0.98, 0.8, 0.56],
      [0.97, 0.66, 0.4],
    ],
    night: NIGHT_RAMP,
    glow: [1, 0.72, 0.36],
    shade: [
      [0.78, 0.7, 0.66],
      [0.84, 0.6, 0.44],
    ],
    cloud: 0.35,
    light: 1,
    stars: 1,
    water: 1,
    ground: "dunes",
    ink: ["#d79a62", "#b9743f", "#8f5230", "#6d3d27", "#4d2b1f", "#341e18"],
  },
  ocean: {
    id: "ocean",
    label: "Ocean",
    day: [
      [0.4, 0.64, 0.81],
      [0.56, 0.76, 0.87],
      [0.77, 0.875, 0.905],
      [0.93, 0.92, 0.86],
      [0.99, 0.86, 0.72],
    ],
    night: NIGHT_RAMP,
    glow: [1, 0.8, 0.52],
    shade: [
      [0.7, 0.76, 0.84],
      [0.84, 0.74, 0.72],
    ],
    cloud: 0.9,
    light: 1,
    stars: 1,
    water: 0.81,
    ground: "none",
    ink: ["#446", "#335", "#224", "#223", "#112", "#112"],
  },
  meadow: {
    id: "meadow",
    label: "Meadow hills",
    day: [
      [0.5, 0.74, 0.9],
      [0.68, 0.84, 0.93],
      [0.84, 0.92, 0.92],
      [0.95, 0.95, 0.84],
      [0.9, 0.93, 0.7],
    ],
    night: NIGHT_RAMP,
    glow: [1, 0.88, 0.55],
    shade: [
      [0.78, 0.84, 0.9],
      [0.86, 0.86, 0.84],
    ],
    cloud: 0.8,
    light: 0.8,
    stars: 1,
    water: 1,
    ground: "hills",
    ink: ["#a3c08c", "#7ba36a", "#54824f", "#3a653e", "#274a30", "#183222"],
  },
  space: {
    id: "space",
    label: "Space",
    day: [
      [0.62, 0.6, 0.8],
      [0.72, 0.68, 0.84],
      [0.84, 0.76, 0.88],
      [0.92, 0.82, 0.88],
      [0.96, 0.86, 0.84],
    ],
    night: [
      [0.015, 0.015, 0.05],
      [0.03, 0.03, 0.1],
      [0.06, 0.05, 0.17],
      [0.11, 0.07, 0.24],
      [0.18, 0.1, 0.28],
    ],
    glow: [0.95, 0.7, 0.85],
    shade: [
      [0.66, 0.58, 0.8],
      [0.8, 0.62, 0.8],
    ],
    cloud: 0.45,
    light: 0.7,
    stars: 1,
    water: 1,
    ground: "none",
    ink: ["#446", "#335", "#224", "#223", "#112", "#112"],
  },
  paper: {
    id: "paper",
    label: "Paper / Board",
    day: [
      [0.965, 0.955, 0.92],
      [0.962, 0.95, 0.912],
      [0.958, 0.945, 0.905],
      [0.952, 0.938, 0.895],
      [0.945, 0.93, 0.885],
    ],
    night: [
      [0.055, 0.14, 0.12],
      [0.055, 0.145, 0.122],
      [0.058, 0.15, 0.126],
      [0.06, 0.155, 0.13],
      [0.062, 0.16, 0.134],
    ],
    glow: [1, 0.9, 0.7],
    shade: [
      [0.9, 0.9, 0.9],
      [0.9, 0.9, 0.9],
    ],
    cloud: 0,
    light: 0,
    stars: 0,
    water: 1,
    ground: "none",
    ink: ["#446", "#335", "#224", "#223", "#112", "#112"],
  },
};

export const FLOCK_WORLD_LIST: FlockWorldDef[] = Object.values(FLOCK_WORLDS);

export function lerpRgbCss(a: RgbTuple, b: RgbTuple, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round((a[0] + (b[0] - a[0]) * k) * 255);
  const g = Math.round((a[1] + (b[1] - a[1]) * k) * 255);
  const bl = Math.round((a[2] + (b[2] - a[2]) * k) * 255);
  return `rgb(${r},${g},${bl})`;
}

export function getSkyRampColors(world: FlockWorldDef, night: number): string[] {
  return world.day.map((d, i) => lerpRgbCss(d, world.night[i], night));
}

// Compute 3D ribbon path matching fly-your-imagination-in-flock FS_SIM
function flockPath(
  t: number,
  w: number,
  h: number,
  depth: number,
  out: [number, number, number]
) {
  out[0] = w * (0.5 + 0.25 * Math.sin(t * 0.61 + 0.3) + 0.08 * Math.sin(t * 1.37 + 1.7));
  out[1] = h * (0.4 + 0.19 * Math.sin(t * 0.83 + 2.1) + 0.07 * Math.sin(t * 1.91 + 0.4));
  out[2] = depth * (-0.1 + 0.2 * Math.sin(t * 0.47 + 4.0) + 0.08 * Math.sin(t * 1.13 + 1.0));
}

// Compute exact target position (x, y, z) in CSS pixels for a grain in any of the 9 shapes
export function computeFlockTarget(
  shape: FlockShapeId,
  gx: number,
  gy: number,
  gz: number,
  qx: number,
  qy: number,
  qz: number,
  branch: number,
  time: number,
  w: number,
  h: number,
  depth: number,
  out: [number, number, number]
): void {
  const m = Math.min(w, h);
  const PI = Math.PI;

  if (shape === "ribbon") {
    const t = time * 0.8;
    const L = 0.96 + 0.22 * Math.sin(time * 0.23 + 1.0);
    const part = branch * (0.5 + 0.5 * Math.sin(time * 0.29 + 0.6));
    const tt = t - qx * L + part * 0.55;

    const c: [number, number, number] = [0, 0, 0];
    const c2: [number, number, number] = [0, 0, 0];
    flockPath(tt, w, h, depth, c);
    flockPath(tt + 0.06, w, h, depth, c2);

    let tx = c2[0] - c[0];
    let ty = c2[1] - c[1];
    let tz = c2[2] - c[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;

    // N = normalize(cross(T, (0,0,1)) + (1e-4,0,0))
    let nx = ty + 1e-4;
    let ny = -tx;
    let nz = 0;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;

    // B = cross(T, N)
    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;

    const ph = 1.5 * Math.sin(tt * 0.8 + 0.5) + qx * 1.5 + time * 0.17 + part * 1.9;
    const cph = Math.cos(ph);
    const sph = Math.sin(ph);

    const n2x = cph * nx + sph * bx;
    const n2y = cph * ny + sph * by;
    const n2z = cph * nz + sph * bz;

    const b2x = cph * bx - sph * nx;
    const b2y = cph * by - sph * ny;
    const b2z = cph * bz - sph * nz;

    const taper = 1 - 0.6 * qx * qx;
    const wd = m * 0.58 * (0.78 + 0.22 * Math.sin(tt * 1.6 + 1.0)) * taper * (1 - 0.35 * part);
    const th = m * 0.055 * taper;
    const wave = m * 0.11 * Math.sin(qy * 3.2 + qx * 2.8 - time * 2.1) * taper;

    const uN = qy * wd + part * m * 0.15;
    const uB = qz * th + wave;

    out[0] = c[0] + n2x * uN + b2x * uB;
    out[1] = c[1] + n2y * uN + b2y * uB;
    out[2] = c[2] + n2z * uN + b2z * uB;
    return;
  }

  const cx = w * (0.5 + 0.025 * Math.sin(time * 0.23 + 0.6));
  const cy = h * (0.42 + 0.03 * Math.sin(time * 0.31));
  const u = gx * 2 - 1;

  if (shape === "orbit") {
    const core = gy < 0.16;
    if (core) {
      const len = Math.hypot(qx, qy, qz) || 1;
      const rad = m * 0.11 * Math.pow(gz, 0.33);
      out[0] = cx + (qx / len) * rad;
      out[1] = cy + (qy / len) * rad;
      out[2] = (qz / len) * rad;
      return;
    }
    const a = gx * 2 * PI + time * 0.4;
    const R = m * (0.42 + 0.12 * qy);
    const px = Math.cos(a) * R * 1.28;
    const py = qz * m * 0.025;
    const pz = Math.sin(a) * R;
    const cs = Math.cos(0.45);
    const sn = Math.sin(0.45);
    out[0] = cx + px * cs - py * sn;
    out[1] = cy + px * sn * 0.35 + py * cs + pz * 0.34;
    out[2] = pz;
    return;
  }

  if (shape === "vortex") {
    const hh = gx;
    const a = gy * 2 * PI + time * 0.9 + hh * 5;
    const R = m * (0.035 + 0.32 * hh * hh) * (0.86 + 0.14 * gz);
    out[0] = cx + Math.cos(a) * R + m * 0.07 * Math.sin(hh * 4 + time * 0.8);
    out[1] = cy + m * (0.35 - 0.72 * hh) + Math.sin(a) * R * 0.22;
    out[2] = Math.sin(a) * R;
    return;
  }

  if (shape === "wave") {
    out[0] = cx + u * w * 0.48;
    out[1] =
      cy +
      (gy - 0.5) * m * 0.42 +
      m * 0.1 * Math.sin(u * 4.2 - time * 1.2) +
      m * 0.04 * Math.sin(u * 9 + gy * 4 + time * 1.7);
    out[2] = m * 0.22 * Math.sin(u * 3.1 + gy * 2.4 - time * 0.9);
    return;
  }

  if (shape === "globe") {
    const a = gy * 2 * PI + time * 0.35;
    const R = m * 0.33 * (1 + 0.015 * qz);
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const px = R * Math.cos(a) * s;
    const py = R * u;
    const pz = R * Math.sin(a) * s;
    out[0] = cx + px * 0.92 - py * 0.39;
    out[1] = cy + px * 0.39 + py * 0.92;
    out[2] = pz;
    return;
  }

  if (shape === "helix") {
    let x = u;
    const rung = gy < 0.16;
    let side = gz < 0.5 ? 0 : PI;
    let R = m * 0.19;
    if (rung) {
      x = ((Math.floor((x * 0.5 + 0.5) * 20) + 0.5) / 20) * 2 - 1;
      side = 0;
      R *= gz * 2 - 1;
    }
    const a = x * 7 + time * 0.7;
    const spread = m * (rung ? 0.008 : 0.032);
    out[0] = cx + x * w * 0.38 + qy * spread;
    out[1] = cy + Math.sin(a + side) * R + qz * spread;
    out[2] = Math.cos(a + side) * R + qx * spread;
    return;
  }

  if (shape === "infinity") {
    const a = gx * 2 * PI + time * 0.45;
    const d = 1 + Math.sin(a) * Math.sin(a);
    out[0] = cx + (Math.cos(a) / d) * m * 0.68 + qy * m * 0.05;
    out[1] = cy + ((Math.sin(a) * Math.cos(a)) / d) * m * 0.76 + qz * m * 0.05;
    out[2] = m * 0.16 * Math.sin(a) + qy * m * 0.04;
    return;
  }

  if (shape === "heart") {
    let a = gx * 2 * PI;
    a += 0.3 * Math.sin(2 * a);
    const beat = 1 + 0.05 * Math.pow(Math.max(0, Math.sin(time * 3.2)), 6) + 0.02 * Math.sin(time * 1.1);
    const fill = gy < 0.45 ? 1 : Math.sqrt(gz);
    const hx =
      16 * Math.pow(Math.sin(a), 3) + (1 - fill) * 9 * (((gz * 91) % 1) - 0.5);
    const hy = -(
      13 * Math.cos(a) -
      5 * Math.cos(2 * a) -
      2 * Math.cos(3 * a) -
      Math.cos(4 * a)
    );
    out[0] = cx + hx * m * 0.0225 * fill * beat + qy * m * 0.011;
    out[1] = cy + hy * m * 0.0225 * fill * beat + qz * m * 0.011;
    out[2] =
      m * 0.09 * (1 - fill) * (((gy * 57) % 1) > 0.5 ? 1 : -1) * 2 + qy * m * 0.011;
    return;
  }

  // rangoli: 3 rings of petals turning alternate ways
  const ring = Math.floor(gy * 3);
  const n = ring < 1 ? 6 : ring < 2 ? 10 : 16;
  const dir = ring === 1 ? -1 : 1;
  let a = gx * 2 * PI;
  const lobe = Math.pow(Math.abs(Math.cos(a * n * 0.5)), 0.7);
  const r0 = ring * 0.13 + 0.02;
  const r1 = r0 + 0.12;
  const edge = gz < 0.6 ? 1 : gz;
  const R = m * (r0 + (r1 - r0) * lobe * edge);
  a += dir * time * 0.16;
  out[0] = cx + Math.cos(a) * R + qy * m * 0.004;
  out[1] = cy + Math.sin(a) * R + qz * m * 0.004;
  out[2] = m * 0.03 * Math.sin(time * 0.9 + ring * 2) + qy * m * 0.004;
}

// Generate deterministic SVG ground markup matching fly-your-imagination-in-flock drawGround()
export function buildFlockGroundSvg(
  worldId: FlockWorldId,
  w: number,
  h: number,
  seedNum = 20261
): string {
  const world = FLOCK_WORLDS[worldId];
  const kind = world.ground;
  if (kind === "none" || w <= 0 || h <= 0) return "";

  let seed = seedNum >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const gauss = () => (rnd() + rnd() + rnd()) / 1.5 - 1;
  const f = (n: number) => n.toFixed(1);
  const yW = h * world.water;
  const floor = Math.min(h * 0.68, yW - h * 0.05);
  const T = world.ink;
  const out: string[] = [];

  const lat: number[] = [];
  for (let i = 0; i < 512; i++) lat.push(rnd());
  const vn = (x: number) => {
    const idx = Math.floor(x);
    const t = x - idx;
    const st = t * t * (3 - 2 * t);
    return lat[idx & 511] * (1 - st) + lat[(idx + 1) & 511] * st;
  };

  const shore = (height: number, freq: number, bias: number, fill: string) => {
    let d = `M0 ${f(yW + 1)}`;
    for (let x = 0; x <= w + 4; x += 4) {
      const t = x / w;
      const mass = Math.max(0, vn(t * freq + bias) - 0.28) * 1.5;
      const crown =
        0.55 * vn(t * freq * 9 + bias * 3) +
        0.3 * vn(t * freq * 23 + 7) +
        0.15 * vn(t * freq * 61 + 1);
      const yy = Math.max(floor, yW - h * (0.004 + height * mass * (0.45 + 0.75 * crown)));
      d += ` L${f(x)} ${f(yy)}`;
    }
    out.push(`<path fill="${fill}" d="${d} L${f(w)} ${f(yW + 1)} Z"/>`);
  };

  const ridge = (
    base: number,
    height: number,
    freq: number,
    bias: number,
    fill: string,
    sharp = false
  ) => {
    const at = (x: number) => {
      const t = (x / w) * freq + bias;
      let v = sharp
        ? 1 - Math.abs(2 * (t - Math.floor(t + 0.5)))
        : 0.5 + 0.5 * Math.sin(t * 6.283);
      v = v * 0.6 + 0.4 * vn(t * 1.7 + 3);
      return Math.max(floor, h * base - h * height * v);
    };
    let d = `M0 ${f(h + 2)}`;
    for (let x = 0; x <= w + 6; x += 6) {
      d += ` L${f(x)} ${f(at(x))}`;
    }
    out.push(`<path fill="${fill}" d="${d} L${f(w + 6)} ${f(h + 2)} Z"/>`);
    return at;
  };

  const tree = (x: number, y: number, s: number, fill: string) => {
    const sz = Math.min(s, (y - floor) * 0.92);
    if (sz < 6) return;
    let d = "";
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const r = sz * (0.19 + 0.06 * rnd());
      const cx = x + Math.cos(a) * sz * 0.2;
      const cy = y - sz * 0.66 + Math.sin(a) * sz * 0.12;
      d += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>`;
    }
    out.push(
      `<g fill="${fill}">${d}<path d="M${f(x - sz * 0.03)} ${f(y + 3)} L${f(x - sz * 0.015)} ${f(y - sz * 0.6)} h${f(sz * 0.04)} L${f(x + sz * 0.045)} ${f(y + 3)}Z"/></g>`
    );
  };

  const palm = (x: number, y: number, s: number, fill: string) => {
    const sz = Math.min(s, (y - floor) * 0.84);
    if (sz < 10) return;
    const lean = (rnd() - 0.5) * sz * 0.3;
    const tx = x + lean;
    const ty = y - sz;
    let d = "";
    for (let i = 0; i < 9; i++) {
      const a = -3.5 + i * 0.49;
      const l = sz * (0.3 + 0.08 * rnd());
      const ex = tx + Math.cos(a) * l;
      const ey = ty + Math.sin(a) * l * 0.45 + l * 0.28;
      const mx = tx + Math.cos(a) * l * 0.6;
      const my = ty + Math.sin(a) * l * 0.62 - l * 0.12;
      d += `M${f(tx)} ${f(ty)} Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)} Q${f(mx)} ${f(my + l * 0.2)} ${f(tx)} ${f(ty)}Z`;
    }
    out.push(
      `<path fill="none" stroke="${fill}" stroke-width="${f(Math.max(1.5, sz * 0.035))}" d="M${f(x)} ${f(y + 3)} Q${f(x + lean * 0.1)} ${f(y - sz * 0.6)} ${f(tx)} ${f(ty)}"/><path fill="${fill}" d="${d}"/>`
    );
  };

  const hut = (x: number, y: number, s: number, fill: string) => {
    const sz = Math.min(s, (y - floor) / 0.86);
    if (sz < 8) return;
    out.push(
      `<path fill="${fill}" d="M${f(x - sz * 0.5)} ${f(y + 4)} V${f(y - sz * 0.36)} H${f(x - sz * 0.68)} L${f(x - sz * 0.3)} ${f(y - sz * 0.8)} H${f(x + sz * 0.3)} L${f(x + sz * 0.68)} ${f(y - sz * 0.36)} H${f(x + sz * 0.5)} V${f(y + 4)}Z"/><path fill="#f3b765" class="flock-lamp" d="M${f(x - sz * 0.1)} ${f(y + 2)} v${f(-sz * 0.26)} h${f(sz * 0.18)} v${f(sz * 0.26)}Z"/>`
    );
  };

  if (kind === "reeds") {
    shore(0.055, 3.1, 0.4, T[0]);
    shore(0.036, 5.3, 4.2, T[1]);
    const fine: string[] = [];
    const nf = Math.round(w / 3.4);
    for (let i = 0; i < nf; i++) {
      const u = (i + rnd()) / nf;
      let dn = vn(u * 19 + 2.3);
      dn = dn * 0.65 + 0.35 * vn(u * 67 + 9.1);
      if (dn < 0.44 || rnd() < 0.25) continue;
      const tl = h * (0.008 + 0.05 * (dn - 0.44) * (0.25 + 0.75 * rnd() * rnd()) * 2.5);
      const fx = u * w;
      const ln = (rnd() - 0.4) * 0.6;
      const fy = yW + h * 0.004 * rnd();
      fine.push(`M${f(fx)} ${f(fy)} Q${f(fx + ln * tl * 0.2)} ${f(fy - tl * 0.6)} ${f(fx + ln * tl)} ${f(fy - tl)}`);
    }
    out.push(
      `<path fill="none" stroke="rgba(40,42,66,.85)" stroke-width="1" stroke-linecap="round" d="${fine.join("")}"/>`
    );

    const stand = (cx: number, spread: number, count: number, hmax: number, tone: string) => {
      const stems: string[] = [];
      const shapes: string[] = [];
      for (let k = 0; k < count; k++) {
        const g = gauss();
        const bx = (cx + g * spread) * w;
        let tall = h * hmax * (0.35 + 0.65 * rnd()) * Math.exp(-g * g * 1.6);
        if (tall < h * 0.02) continue;
        const by = h * (0.915 + 0.085 * rnd());
        const lean = (rnd() - 0.36) * 0.4 + g * 0.1;
        tall = Math.min(tall, Math.max(12, (by - floor - 16) / 1.24));
        const tx = bx + lean * tall;
        const ty = by - tall;
        const cxx = bx + lean * tall * 0.15;
        const cyy = by - tall * 0.6;
        const sw = 1 + 1.9 * rnd() * Math.min(1, tall / (h * 0.22));
        stems.push(
          `<path stroke-width="${f(sw)}" d="M${f(bx)} ${f(by)} Q${f(cxx)} ${f(cyy)} ${f(tx)} ${f(ty)}"/>`
        );
        const dx = tx - cxx;
        const dy = ty - cyy;
        const dl = Math.hypot(dx, dy) || 1;
        const udx = dx / dl;
        const udy = dy / dl;
        const nx = -udy;
        const ny = udx;
        const what = rnd();
        if (what < 0.42 && tall > h * 0.06) {
          const len = tall * (0.1 + 0.1 * rnd());
          const wd = 2 + 3.2 * rnd();
          const nod = (rnd() - 0.3) * 0.55;
          const ex = tx + (udx + nod) * len;
          const ey = ty + (udy + Math.abs(nod) * 0.5) * len;
          const mx = tx + udx * len * 0.45;
          const my = ty + udy * len * 0.45;
          shapes.push(
            `M${f(tx)} ${f(ty)} Q${f(mx + nx * wd)} ${f(my + ny * wd)} ${f(ex)} ${f(ey)} Q${f(mx - nx * wd)} ${f(my - ny * wd)} ${f(tx)} ${f(ty)}Z`
          );
        } else if (what < 0.58 && tall > h * 0.08) {
          const a0 = 0.8 + 0.06 * rnd();
          const a1 = a0 + 0.1 + 0.04 * rnd();
          stems.push(
            `<path stroke-width="${f(4.2 + 2.2 * rnd())}" d="M${f(bx + (tx - bx) * a0)} ${f(by + (ty - by) * a0)} L${f(bx + (tx - bx) * a1)} ${f(by + (ty - by) * a1)}"/>`
          );
        }
      }
      out.push(
        `<g fill="none" stroke="${tone}" stroke-linecap="round">${stems.join("")}</g><path fill="${tone}" d="${shapes.join("")}"/>`
      );
    };
    const dens = Math.max(0.7, w / 860);
    [
      [0.29, 0.055, 22, 0.075, 2],
      [0.58, 0.07, 26, 0.06, 2],
      [0.72, 0.035, 18, 0.085, 3],
      [0.16, 0.045, 34, 0.145, 4],
      [0.84, 0.05, 32, 0.105, 4],
      [0.04, 0.065, 86, 0.225, 5],
      [0.97, 0.05, 72, 0.18, 5],
    ].forEach((s) => stand(s[0], s[1], Math.round(s[2] * dens), s[3], T[s[4]]));
  } else if (kind === "village") {
    shore(0.07, 2.6, 1.4, T[0]);
    shore(0.046, 4.7, 6.2, T[1]);
    [0.58, 0.67, 0.76, 0.44].forEach((k, n) => hut(w * k, yW + 1, h * (0.075 + 0.018 * rnd()), T[(n % 2) + 2]));
    [0.62, 0.72, 0.83, 0.39, 0.51].forEach((k) =>
      (rnd() < 0.6 ? palm : tree)(w * k, yW + 1, h * (0.11 + 0.045 * rnd()), T[3])
    );
    const at = ridge(0.985, 0.028, 1.3, 0.2, T[5]);
    tree(w * 0.07, at(w * 0.07) + 3, h * 0.25, T[5]);
    hut(w * 0.18, at(w * 0.18) + 3, h * 0.11, T[5]);
    palm(w * 0.92, at(w * 0.92) + 3, h * 0.22, T[5]);
  } else if (kind === "city") {
    const layers: Array<[string, number, number]> = [
      [T[0], 0.19, 0],
      [T[1], 0.135, 1],
      [T[4], 0.095, 2],
    ];
    layers.forEach((L) => {
      let d = "";
      let lit = "";
      let x = -6;
      while (x < w) {
        const bw = h * (0.028 + 0.048 * rnd());
        const bh = h * L[1] * (0.28 + 0.72 * rnd()) * (0.45 + 0.8 * vn((x / w) * 5 + L[2] * 9));
        const top = Math.max(floor, yW - bh);
        d += `M${f(x)} ${f(yW + 1)} V${f(top)} h${f(bw)} V${f(yW + 1)}Z`;
        if (rnd() < 0.18 && top - h * 0.03 > floor) {
          d += `M${f(x + bw / 2 - 1)} ${f(top)} v${f(-h * 0.03)} h2 v${f(h * 0.03)}Z`;
        }
        if (L[2]) {
          for (let wy = top + 5; wy < yW - 5; wy += 7) {
            for (let wx = x + 4; wx < x + bw - 4; wx += 6) {
              if (rnd() < 0.24) lit += `M${f(wx)} ${f(wy)}h2.4v3h-2.4Z`;
            }
          }
        }
        x += bw + (rnd() < 0.22 ? h * 0.012 * rnd() : 0);
      }
      out.push(
        `<path fill="${L[0]}" d="${d}"/>${lit ? `<path fill="#ffcf87" class="flock-lamp" d="${lit}"/>` : ""}`
      );
    });
  } else if (kind === "hills") {
    ridge(0.89, 0.125, 1.2, 0.15, T[0]);
    ridge(0.925, 0.095, 1.7, 0.55, T[1]);
    const at = ridge(0.955, 0.072, 1.4, 0.9, T[2]);
    for (let i = 0; i < 10; i++) {
      const x = w * (0.05 + 0.9 * rnd());
      tree(x, at(x) + 2, h * (0.05 + 0.04 * rnd()), T[3]);
    }
    const at2 = ridge(1.0, 0.055, 0.9, 0.3, T[4]);
    tree(w * 0.08, at2(w * 0.08) + 3, h * 0.24, T[5]);
    tree(w * 0.93, at2(w * 0.93) + 3, h * 0.18, T[5]);
  } else if (kind === "dunes") {
    ridge(0.89, 0.11, 1.3, 0.2, T[0], true);
    ridge(0.93, 0.088, 1.9, 0.7, T[1], true);
    const at = ridge(0.968, 0.068, 1.1, 0.45, T[2], true);
    palm(w * 0.81, at(w * 0.81) + 2, h * 0.16, T[4]);
    palm(w * 0.845, at(w * 0.845) + 2, h * 0.12, T[4]);
    ridge(1.02, 0.07, 0.8, 0.05, T[3], true);
  }

  return out.join("");
}
