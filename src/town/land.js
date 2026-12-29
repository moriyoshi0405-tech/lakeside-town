/**
 * The shape of the land: hills, roads, river, lake shore and the flat ground under the town. No rendering dependency.
 * Everything is sampled once into a grid; the visible ground and the ground under the hero's feet both come from that grid.
 */
export const WATER = -2.35;
/** Named places, shown when the hero arrives and on the map (`label` moves the lettering there, in map pixels). */
export const PLACES = [
  { id: 'plaza', name: '花の大樹の広場', x: 0, z: 14, r: 27 }, { id: 'quay', name: '湖の船着き場', x: 0, z: 54, r: 19, label: [0, -6] }, { id: 'upper', name: '坂の上の街', x: -31, z: 6, r: 17, label: [6, 44] }, { id: 'chapel', name: '鐘の礼拝堂', x: -47, z: 6, r: 11, label: [40, 2] },
  { id: 'street', name: '南門通り', x: 0, z: -38, r: 15 }, { id: 'farm', name: '麦の農場', x: 46, z: -88, r: 24 }, { id: 'mill', name: '風車の丘', x: 86, z: -108, r: 20 }, { id: 'ruins', name: '森の古い塔', x: -100, z: -112, r: 20 },
  { id: 'falls', name: '白糸の滝', x: -168, z: -74, r: 18 }, { id: 'stones', name: '星見の環', x: -8, z: -160, r: 17 }, { id: 'light', name: '岬の灯台', x: 126, z: 58, r: 17 }, { id: 'lavender', name: '紫の花畑', x: 34, z: -124, r: 19 },
];
/** Roads as centre lines; hw is half the width in metres. */
export const ROADS = [
  { hw: 2.3, pts: [[0, -48], [0, -74], [2, -84], [0, -92]] }, { hw: 1.9, pts: [[1, -84], [22, -89], [46, -82], [66, -90], [79, -99], [86, -106]] }, { hw: 1.7, pts: [[46, -82], [78, -66], [103, -42], [112, -8], [119, 26], [126, 52]] },
  { hw: 1.8, pts: [[0, -88], [-26, -93], [-56, -91], [-82, -101], [-98, -110]] }, { hw: 1.4, pts: [[-82, -101], [-118, -93], [-146, -90], [-162, -84]] }, { hw: 1.6, pts: [[0, -90], [-5, -118], [-11, -140], [-8, -158]] },
  { hw: 1.7, pts: [[45, 41], [58, 34], [68, 22], [84, 20], [102, 24], [119, 26]] }, { hw: 1.9, pts: [[9, -51], [24, -45], [31, -31], [27, -15]] }, { hw: 1.9, pts: [[-9, -48.5], [-15, -45], [-24, -44.6], [-31, -31], [-27, -15]] },
];
export const RIVER = [[-172, -72], [-150, -75], [-112, -60], [-70, -66], [-34, -60], [0, -62], [34, -58], [62, -36], [74, -8], [76, 22], [80, 50], [86, 90]];
/** Rectangles kept level, applied in order. `h` is the height under the paving, `soft` how far the slope around it reaches. */
export const TERRACE = { west: { x0: -37, x1: -24, z0: -16, z1: 26.5, y: 3.2 }, chapel: { x0: -58, x1: -37, z0: -6, z1: 17, y: 7 }, east: { x0: 24, x1: 38, z0: -16, z1: 24, y: 3.4 } };
const PARK = { x0: 26, x1: 46, z0: 36, z1: 46 }, RECTS = [{ x0: 38, x1: 52, z0: -4, z1: 22, h: 7.4, soft: 13 }, { ...TERRACE.chapel, h: 6.9, soft: 13 }, { ...TERRACE.west, h: 3.1, soft: 9 }, { ...TERRACE.east, h: 3.3, soft: 9 }];
/** Ground covered by cobbles at y = 0. */
export const PAVED = [[-24, -24, 24, 46], [-38, 26, -24, 46], [24, 36, 46, 46], [-8, -48, 8, -24], [-14, -56, 14, -46]];
const HILLS = [[86, -108, 34, 13], [-100, -112, 36, 9], [-78, 8, 30, 13], [-8, -160, 30, 8], [56, 6, 24, 4], [130, -80, 40, 9], [-140, -20, 44, 14], [-150, -140, 40, 14], [60, -160, 40, 10], [150, -10, 34, 8]];
const PADS = [[86, -108, 10, 16, 14], [-100, -112, 14, 12, 12], [46, -92, 16, 3, 12], [-8, -160, 12, 11, 12], [126, 58, 8, 3.2, 9], [-56, -98, 6, 5, 8], [34, -124, 17, 4.4, 14], [68, -72, 14, 3.4, 12], [-164, -82, 6, -1.5, 6]];
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Fields: type 1 wheat, 2 lavender. Turned rectangles. */
export const FIELDS = [{ x: 68, z: -72, w: 24, d: 20, yaw: 0.5, type: 1 }, { x: 24, z: -104, w: 22, d: 14, yaw: 0.1, type: 1 }, { x: 34, z: -124, w: 32, d: 22, yaw: 0.25, type: 2 }];

const near = (pts, x, z) => { let best = 1e9, s = 0, at = 0; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), q = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2, len = Math.sqrt(l); if (q < best) { best = q; at = s + len * t; } s += len; } return [Math.sqrt(best), at]; };
/** Rounds the corners of a line so roads and the river bend softly. */
const soften = (p, n = 2) => { for (let k = 0; k < n; k++) { const q = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([mix(a[0], b[0], 0.25), mix(a[1], b[1], 0.25)], [mix(a[0], b[0], 0.75), mix(a[1], b[1], 0.75)]); } q.push(p[p.length - 1]); p = q; } return p; };
const river = soften(RIVER), roll = (x, z) => 3.6 + 3.0 * Math.sin(0.019 * x + 1.1) * Math.cos(0.023 * z - 0.4) + 1.5 * Math.sin(0.043 * x + 0.031 * z) + 0.6 * Math.sin(0.09 * x - 0.07 * z + 2) + 0.22 * Math.sin(0.21 * x + 0.17 * z);
const inside = (r, x, z) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

/** Land before roads and water: rolling meadow, hills and level places. */
function raw(x, z) {
  const town = Math.hypot(Math.max(Math.abs(x) - 24, 0), Math.max(-56 - z, 0, z - 46)); let h = Math.max(0.5, roll(x, z)) * ss(2, 46, town);
  for (const [a, b, r, t] of HILLS) h += t * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r)) * ss(0, 30, town);
  for (const [a, b, r, t, s] of PADS) h = mix(t, h, ss(r, r + s, Math.hypot(x - a, z - b)));
  for (const r of RECTS) h = mix(r.h, h, ss(0, r.soft, inside(r, x, z))); return mix(-0.05, h, ss(0, 11, inside(PARK, x, z)));
}
const roads = ROADS.map((q) => { // heights along each road, evened out so that it climbs gently
  const pts = soften(q.pts), len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0), n = Math.max(2, Math.round(len / 3)), H = []; let i = 0, s = 0;
  for (let k = 0; k <= n; k++) { const want = (len * k) / n; let l; while (i < pts.length - 2 && s + (l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])) < want) { s += l; i++; } l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); const t = Math.min(1, (want - s) / l); H.push(raw(mix(pts[i][0], pts[i + 1][0], t), mix(pts[i][1], pts[i + 1][1], t))); }
  for (let p = 0; p < 14; p++) for (let k = 1; k < n; k++) H[k] = (H[k - 1] + H[k] * 2 + H[k + 1]) / 4; const xs = pts.map((v) => v[0]), zs = pts.map((v) => v[1]); return { pts, hw: q.hw, len, H, x0: Math.min(...xs) - 9, x1: Math.max(...xs) + 9, z0: Math.min(...zs) - 9, z1: Math.max(...zs) + 9 };
});
/** How far out of the playable valley a point is; 1 is the rim. The north side is open: there the lake is the border. */
export const rim = (x, z) => ((Math.abs(x) / 190) ** 4 + (Math.max(0, -50 - z) / 130) ** 4) ** 0.25;
/** Distance to the nearest road edge (negative on the road), counted up to 7 m. */
export const roadGap = (x, z) => { let d = 7; for (const r of roads) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) d = Math.min(d, near(r.pts, x, z)[0] - r.hw); return d; };
export const riverGap = (x, z) => near(river, x, z)[0];
const shore = (x) => 50 + 4 * Math.sin(x * 0.06 + 1) + 28 * Math.exp(-(((x - 126) / 19) ** 2));

/** Exact land height, before it is sampled into the grid. */
export function heightAt(x, z) {
  let h = raw(x, z); for (const r of roads) { if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; const [d, s] = near(r.pts, x, z); if (d < r.hw + 5) { const f = (s / r.len) * (r.H.length - 1), i = Math.min(r.H.length - 2, Math.floor(f)); h = mix(mix(r.H[i], r.H[i + 1], f - i) - 0.04, h, ss(r.hw, r.hw + 5, d)); } }
  const d = near(river, x, z)[0]; if (d < 110) h = Math.min(h, -1.5 + Math.max(0, d - 7) * 0.42); if (d < 9) h = mix(-4.1, h, ss(2.8, 8.5, d));
  const e = rim(x, z); if (e > 0.965) h += ss(0.965, 1.10, e) * (40 + 5 * Math.sin(x * 0.07 + z * 0.05) + 2.5 * Math.sin(x * 0.17 - z * 0.13));
  h = mix(19, h, ss(15, 20.5, Math.hypot(x + 197, z + 72))); // the cliff the waterfall drops from
  h = mix(h, -5.4, ss(shore(x) - 7, shore(x) + 15, z));
  if (Math.abs(x) <= 44 && z > 46) h = -5; for (const [a, b, c, f] of PAVED) if (x >= a && x <= c && z >= b && z <= f) h = Math.min(h, x > a && x < c && z > b && z < f ? -0.6 : -0.06);
  return h;
}

/** Sampled land. `at` is what the hero stands on; `cover` says what grows where. */
export class Land {
  constructor() {
    const S = (this.step = 2); this.x0 = -210; this.z0 = -200; this.nx = 211; this.nz = 149; this.x1 = this.x0 + S * (this.nx - 1); this.z1 = this.z0 + S * (this.nz - 1); const H = (this.h = new Float32Array(this.nx * this.nz));
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) H[j * this.nx + i] = heightAt(this.x0 + i * S, this.z0 + j * S);
  }
  /** Height of the drawn surface at (x, z): the same two triangles per cell that the mesh uses. */
  at(x, z) {
    const S = this.step, u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / S)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / S)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * this.nx + i, H = this.h, a = H[k], b = H[k + 1], c = H[k + this.nx], d = H[k + this.nx + 1];
    return f + g <= 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
  }
  /** Lowest ground within r of a point, for things that must not hover over a slope. */
  low(x, z, r) { return Math.min(this.at(x, z), this.at(x + r, z), this.at(x - r, z), this.at(x, z + r), this.at(x, z - r)); }
  /** Uphill direction and steepness: [dh/dx, dh/dz]. */
  slope(x, z, e = 0.6) { return [(this.at(x + e, z) - this.at(x - e, z)) / (2 * e), (this.at(x, z + e) - this.at(x, z - e)) / (2 * e)]; }
}
/** Which field a point lies in, or null; returns { type, row } with row across the furrows. */
export function fieldAt(x, z) { for (const f of FIELDS) { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), dx = x - f.x, dz = z - f.z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < f.w / 2 && Math.abs(v) < f.d / 2) return { type: f.type, row: u }; } return null; }
