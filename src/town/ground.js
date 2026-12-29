/** The visible ground: a mesh with soil weights, and a map of what grows where. Plain arrays only. */
import { fieldAt, heightAt, PAVED, rim, riverGap, roadGap, WATER } from './land.js';

const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const wave = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.13 + 1.7 * Math.sin(z * 0.05)) + 0.25 * Math.cos(z * 0.11 + 1.3 * Math.sin(x * 0.07));

/**
 * Ground tiles of about 64 m. The walkable part uses the same grid as `land.at`; a coarse rim continues past it.
 * `soil` holds how much dirt, rock and sand to show, and the shade.
 */
export function groundMesh(land, shade) {
  const X = [-320, -285, -255, -230], Z = [-310, -275, -245, -220]; for (let i = 0; i < land.nx; i++) X.push(land.x0 + i * land.step); X.push(230, 255, 285, 320); for (let j = 0; j < land.nz; j++) Z.push(land.z0 + j * land.step);
  const nx = X.length, nz = Z.length, H = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = i - 4, b = j - 4; H[j * nx + i] = a >= 0 && a < land.nx && b >= 0 ? land.h[b * land.nx + a] : heightAt(X[i], Z[j]); }
  const tiles = [], S = 32; for (let q = 0; q < nz - 1; q += S) for (let p = 0; p < nx - 1; p += S) {
    const w = Math.min(S, nx - 1 - p) + 1, d = Math.min(S, nz - 1 - q) + 1, pos = new Float32Array(w * d * 3), nor = new Int8Array(w * d * 4), soil = new Uint8Array(w * d * 4), tint = new Uint8Array(w * d * 4), idx = []; let hi = -99;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const a = p + i, b = q + j, k = j * w + i, x = X[a], z = Z[b], y = H[b * nx + a], l = Math.max(0, a - 1), r = Math.min(nx - 1, a + 1), u = Math.max(0, b - 1), v = Math.min(nz - 1, b + 1), gx = (H[b * nx + r] - H[b * nx + l]) / (X[r] - X[l]), gz = (H[v * nx + a] - H[u * nx + a]) / (Z[v] - Z[u]), n = Math.hypot(gx, 1, gz), slope = Math.hypot(gx, gz), f = wave(x, z); hi = Math.max(hi, y); pos.set([x, y, z], k * 3); nor.set([(-gx / n) * 127, 127 / n, (-gz / n) * 127, 0], k * 4);
      const gap = roadGap(x, z), field = fieldAt(x, z), dirt = Math.max(1 - ss(-0.7, 0.9, gap + (f - 0.5) * 0.8), field ? 0.75 : 0, 0.35 * ss(0.62, 0.9, f)), rock = ss(0.7, 1.15, slope + (f - 0.5) * 0.3), sand = ss(WATER + 1.3, WATER + 0.3, y + (f - 0.5) * 0.5); soil.set([dirt * 255, rock * 255, sand * 255, 255 * (Math.abs(x) < 62 && z > -110 ? shade(x, z) : 1)], k * 4);
      const m = wave(x * 0.6 + 40, z * 0.6), hill = ss(4, 20, y), dry = 0.55 * m + 0.25 * hill; tint.set([(0.74 + 0.22 * dry) * 255, (0.80 + 0.06 * dry) * 255, (0.66 - 0.10 * dry) * 255, 255], k * 4);
    }
    for (let j = 0; j + 1 < d; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, b = a + 1, c = a + w; idx.push(a, c, b, b, c, c + 1); } if (hi > WATER - 1.2) tiles.push({ pos, nor, soil, tint, idx: new Uint16Array(idx) });
  }
  return tiles;
}

export const GROW = { grass: 0, wheat: 1, lavender: 2, reed: 3 };
/** One pixel per metre: [amount, kind, dryness, height]. */
export function coverMap(land, free) {
  const w = land.x1 - land.x0 + 1, h = land.z1 - land.z0 + 1, px = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = land.x0 + i, z = land.z0 + j, y = land.at(x, z); if (y < WATER - 0.35 || rim(x, z) > 1.12) continue; const [a, b] = land.slope(x, z, 1), slope = Math.hypot(a, b); if (slope > 0.95) continue; const near = Math.abs(x) < 64 && z > -60, gap = roadGap(x, z), f = wave(x, z); if (gap < 0.25) continue; if (near && !free(x, z, 0.35)) continue; const k = (j * w + i) * 4, field = fieldAt(x, z);
    let kind = GROW.grass, amount = Math.min(1, 0.55 + 0.6 * f) * (gap < 1.2 ? 0.55 : 1) * (1 - 0.8 * ss(0.6, 0.95, slope)), tall = 0.45 + 0.5 * wave(x * 1.7, z * 1.7 + 9);
    if (y < WATER + 0.55) { if (riverGap(x, z) > 13 || wave(x * 2.3, z * 2.3) < 0.42) { if (y < WATER + 0.2) continue; amount *= 0.25; } else { kind = GROW.reed; amount = 0.9; tall = 0.7 + 0.3 * f; } } else if (field?.type === 1) { kind = GROW.wheat; amount = 1; tall = 0.85 + 0.15 * f; } else if (field?.type === 2) { kind = GROW.lavender; amount = 1; tall = 0.9; } else if (!near && !free(x, z, 0.4)) amount *= 0.3;
    px[k] = amount * 255; px[k + 1] = kind; px[k + 2] = 255 * Math.min(1, 0.55 * wave(x * 0.6 + 40, z * 0.6) + 0.25 * ss(4, 20, y)); px[k + 3] = tall * 255;
  }
  return { w, h, px, x0: land.x0, z0: land.z0 };
}
export { PAVED };
