/** Trees, bushes, rocks and the fields. Placement follows the land: no trees on roads, water, buildings or fields. */
import { rand, V } from './kit.js';
import { FIELDS, fieldAt, rim, riverGap, roadGap, WATER } from './land.js';
import { boulder } from './places.js';

/** Fir: a straight trunk with tiers of drooping branch cards. */
export function fir(k, x, y, z, h, r, density) {
  const g = k.part('pine'), tiers = Math.round((7 + h * 0.5) * (0.6 + 0.4 * density)), w = h * 0.27; k.tube('bark', [[x, y - 0.5, z], [x, y + h * 0.88, z]], [0.028 * h, 0.006 * h], 6, { sh: (i) => (i ? 0.7 : 0.5) }); const spin = r() * 6;
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), yy = y + h * (0.13 + 0.83 * t), L = w * (1 - t) ** 0.85 + 0.35, n = Math.max(4, Math.round((8 - 3.5 * t) * (0.65 + 0.35 * density))); for (let j = 0; j < n; j++) { const a = spin + i * 2.4 + (j / n) * 6.2832 + (r() - 0.5) * 0.35, l = L * (0.85 + r() * 0.3), dr = 0.32 + 0.30 * (1 - t) + r() * 0.12, d = [Math.sin(a), 0, Math.cos(a)], sd = [d[2], 0, -d[0]], hw = l * 0.42, tip = [x + d[0] * l, yy - l * dr, z + d[2] * l], o = [x, yy + 0.1, z], nn = V.unit([d[0] * 0.7, 0.75, d[2] * 0.7]), sh = 0.55 + 0.35 * t + r() * 0.1, c = [1, 1, 1], q = [k.vert(g, V.add(o, V.mul(sd, -hw)), nn, 0, 0, c, sh * 0.6), k.vert(g, V.add(o, V.mul(sd, hw)), nn, 1, 0, c, sh * 0.6), k.vert(g, V.add(tip, V.mul(sd, hw)), nn, 1, 1, c, sh * 1.25), k.vert(g, V.add(tip, V.mul(sd, -hw)), nn, 0, 1, c, sh * 1.25)]; g.tri(q[0], q[1], q[2]); g.tri(q[0], q[2], q[3]); } }
  k.solid(x, y - 0.5, z, 0.05 * h, h * 0.8, 0.05 * h);
}
/** Round-headed tree with a forked trunk. `col` tints the leaves; pass flowers for an orchard tree. */
export function oak(k, x, y, z, s, r, density, col = 0xffffff, flower = 0) {
  const h = s * 1.25, top = [x + (r() - 0.5) * s * 0.3, y + h, z + (r() - 0.5) * s * 0.3]; k.tube('bark', [[x, y - 0.4, z], V.lerp([x, y, z], top, 0.5), top], [0.13 * s, 0.09 * s, 0.07 * s], 7, { sh: (i) => 0.55 + i * 0.15 }); const heads = 4 + Math.round(r() * 2);
  for (let i = 0; i < heads; i++) { const a = (i / heads) * 6.28 + r(), q = i ? s * (0.45 + r() * 0.2) : 0, c = [top[0] + Math.cos(a) * q, top[1] + s * (i ? 0.25 + r() * 0.5 : 0.85), top[2] + Math.sin(a) * q], R = s * (0.55 + r() * 0.18), n = Math.round((9 + s * 2.2) * density + 4); if (i) k.tube('bark', [V.lerp([x, y, z], top, 0.8), c], [0.05 * s, 0.02 * s], 5, { sh: () => 0.6 }); k.clump('leaf', ...c, R, R * 0.8, R, n, s * 0.62 / Math.sqrt(0.55 + 0.45 * density), r, col); if (flower) k.clump('flower', ...c, R * 1.05, R * 0.85, R * 1.05, Math.round(n * 0.5), s * 0.34, r, flower); }
  k.solid(x, y - 0.4, z, 0.22 * s, h, 0.22 * s);
}
/** Slim cypress. */
export function cypress(k, x, y, z, h, r, density) { k.tube('bark', [[x, y - 0.4, z], [x, y + h * 0.3, z]], [0.14, 0.1], 6); const n = Math.round(h * 2.6); for (let i = 0; i < n; i++) { const t = i / (n - 1), R = h * 0.1 * Math.sin(Math.PI * (0.16 + 0.80 * t)) ** 0.8; k.clump('leaf', x, y + h * (0.08 + 0.88 * t), z, R, h * 0.05, R, Math.round(4 + 4 * density), R * 1.1 + 0.28, r, 0xb8c8a0); } k.solid(x, y - 0.4, z, 0.4, h * 0.8, 0.4); }

/** Woodland weight at a point, 0–1. */
const wood = (x, z) => { const s = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a))), n = 0.5 + 0.5 * Math.sin(x * 0.047 + 2) * Math.cos(z * 0.053 + 1), west = s(-38, -70, x) * s(-78, -96, z), west2 = s(-60, -95, x) * s(-20, 10, z), rimW = s(0.80, 0.93, rim(x, z)), east = s(96, 130, x) * s(-20, -60, z); return Math.max(west * 0.95, west2 * 0.55 * n, rimW * 0.8, east * 0.75 * (0.4 + 0.6 * n), 0.13 * n); };
/** Plant the whole valley. `free(x, z)` says whether a spot is clear of buildings. */
export function plant(k, land, density, free) {
  const r = rand(404), step = 5.4; let trees = 0; for (let z = -192; z < 70; z += step) for (let x = -206; x < 206; x += step) {
    const px = x + (r() - 0.5) * step * 0.9, pz = z + (r() - 0.5) * step * 0.9, u = r(), v = r(), w = wood(px, pz); if (u > w || rim(px, pz) > 1.13) continue; const y = land.at(px, pz); if (y < WATER + 0.9 || riverGap(px, pz) < 9 || roadGap(px, pz) < 2.1 || fieldAt(px, pz) || !free(px, pz, 3)) continue; const [a, b] = land.slope(px, pz); if (Math.hypot(a, b) > 1.35) continue; trees++;
    const firs = px < -60 && pz < -70 ? 0.62 : y > 12 ? 0.8 : 0.25; if (v < firs) fir(k, px, y, pz, 8 + r() * 7, r, density); else oak(k, px, y, pz, 2.5 + r() * 1.7, r, density, [0xffffff, 0xf0ffd8, 0xffe9b8, 0xe6f2d0][Math.floor(r() * 4)]); if (w > 0.5 && r() < 0.5) k.clump('leaf', px + 1.4, y + 0.25, pz + (r() - 0.5) * 2, 0.8, 0.35, 0.8, Math.round(6 + 6 * density), 0.75, r, 0xdff0c0);
  }
  for (let i = 0; i < 240; i++) { const x = (r() - 0.5) * 390, z = -180 + r() * 250, y = land.at(x, z), [a, b] = land.slope(x, z), s = Math.hypot(a, b), bank = riverGap(x, z) < 9; if (!free(x, z, 1.6) || roadGap(x, z) < 1 || fieldAt(x, z) || y < WATER - 0.9 || Math.max(Math.abs(x) - 24, -56 - z, z - 44) < 1) continue; if (bank || s > 0.55 || i % 5 === 0) { const size = (bank ? 0.5 : 0.7) + r() * (s > 0.8 ? 2.4 : 0.9); boulder(k, x, land.low(x, z, size * 0.75), z, size, r); } else k.clump('leaf', x, y + 0.45, z, 0.8, 0.6, 0.8, Math.round(9 + 12 * density), 0.75, r, 0xf0ffd8); }
  return trees;
}
export { FIELDS };
