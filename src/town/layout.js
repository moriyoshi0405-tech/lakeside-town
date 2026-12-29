/** The plaza and lakeside, and how the whole valley is put together. x is screen-left, z runs from the gate (south) through the plaza to the lake. Units: metres. */
import { Kit, rand, V } from './kit.js';
import { TILE } from './kit.js';
import { house } from './house.js';
import { giantTree, blossom } from './tree.js';
import * as P from './props.js';
import { Land, PAVED } from './land.js';
import { BoxGrid } from '../physics.js';
import { southStreet, upperTown, valley } from './outer.js';
import { plant } from './wild.js';
import { coverMap, groundMesh } from './ground.js';

export const LEVEL = { plaza: 0, quay: -1.8, water: -2.35, floor: -4 };
export const TREE = [2.5, 28];
const HALF = Math.PI / 2, PLASTER = [0xefe3c8, 0xe9cf9e, 0xe4b593, 0xf3ece0, 0xcfd3bd, 0xd9a888, 0xe8dcc6], ROOF = [0xc0694a, 0xa9583f, 0xc98460, 0x9a6350, 0x7e8890, 0xb8785a], SHUT = [0x7fa898, 0xb8584a, 0x6f92b4, 0x9cac6a, 0xc08c54], WOOD = [0x8a6c54, 0x6e5444, 0x9c8068, 0x7a5f4c], BLOOM = [0xff7f8e, 0xffc04d, 0xffffff, 0xd98be0, 0xff5a4a];

/** @param {{density:number}} o share of blossom and foliage to build (1 = desktop) */
export function buildTown(o) {
  const k = new Kit(), pick = (a, r) => a[Math.floor(r() * a.length)], foot = [], homes = [], land = o.land ?? new Land();
  k.boxes.floor = -6; k.boxes.land = land; k.smoke = []; let seed = 7;
  const H = (x, z, yaw, q) => { const r = rand(++seed * 7), W = { seed, r, w: 8, d: 7, floors: 3, plaster: pick(PLASTER, r), timber: pick(WOOD, r), roofC: pick(ROOF, r), shutter: pick(SHUT, r), flowers: pick(BLOOM, r), doorC: pick(SHUT, r), bloom: 0.5, pitch: 1.12 + r() * 0.25, chimney: r() < 0.5 ? 1 : -1, ...q }; let res; k.at(x, q.y ?? 0, z, yaw, () => { res = house(k, W); q.extra?.(W, res); }); if (!q.y) foot.push([x, z, yaw, W.w / 2, W.d / 2]); homes.push([x, z, yaw, W.w / 2, W.d / 2]); return res; };

  // --- ground: one grid, darkened beside walls and warmed by petals under the tree
  const rg = rand(77), shade = (x, z) => { let d = 9; for (const [fx, fz, yaw, hw, hd] of homes) { if (Math.abs(x - fx) + Math.abs(z - fz) > 22) continue; const c = Math.cos(yaw), s = Math.sin(yaw), dx = x - fx, dz = z - fz, lx = Math.abs(dx * c - dz * s) - hw, lz = Math.abs(dx * s + dz * c) - hd; d = Math.min(d, Math.hypot(Math.max(lx, 0), Math.max(lz, 0))); } return 0.62 + 0.38 * Math.min(1, d / 2.2); }, paving = [];
  const T = { k, H, land, density: o.density, homes, keep: [], flags: [], fires: [], moving: [], at: (x, z) => land.at(x, z), bloom: (r) => pick(BLOOM, r), sign: P.sign, wallLantern: P.wallLantern, pave: (...q) => paving.push(q) };
  // --- left row (sunlit), fronts facing the plaza
  H(19.4, -7.5, -HALF, { w: 8.4, d: 7.4, floors: 2, plaster: PLASTER[1], roofC: ROOF[0], shop: true, dormers: 2, awning: [0xa93f36, 0xf0e4cc], extra: (w, e) => P.sign(k, 3.1, 3.5, e.D / 2, 0xe8d6b0, 'bread') });
  H(19.0, 1.4, -HALF, { w: 7.6, d: 7.0, floors: 3, gableFront: true, plaster: PLASTER[3], roofC: ROOF[4], timber: WOOD[1], shutter: SHUT[1], ivy: 1, extra: (w, e) => P.wallLantern(k, 0.6, 2.5, 3.5) });
  H(19.7, 10.2, -HALF, { w: 8.6, d: 7.6, floors: 2, h: 2.9, plaster: PLASTER[2], roofC: ROOF[2], dormers: 2, shop: true, awning: [0x4d6f8c, 0xf0e4cc], extra: (w, e) => P.sign(k, -3.6, 3.5, e.D / 2, 0xd8e2d0, 'cup') });
  H(20.4, 19.4, -HALF + 0.12, { w: 7.8, d: 7.2, floors: 3, gableFront: true, plaster: PLASTER[4], roofC: ROOF[1], timber: WOOD[0], extra: () => P.wallLantern(k, 0.4, 2.5, 3.6) });
  H(24.2, 29.6, -HALF + 0.42, { w: 9.2, d: 7.6, floors: 2, plaster: PLASTER[0], roofC: ROOF[0], dormers: 2, ivy: 1.2 });
  // --- right row (shaded), with an arched lane between the second and third houses
  H(-19.2, -8.2, HALF, { w: 8.0, d: 7.2, floors: 3, gableFront: true, plaster: PLASTER[5], roofC: ROOF[3], timber: WOOD[1], extra: (w, e) => P.sign(k, 2.9, 3.4, e.D / 2, 0xc9d4dc, 'key') });
  H(-19.6, 0.6, HALF, { w: 8.2, d: 7.2, floors: 2, jetty: 0.12, plaster: PLASTER[6], roofC: ROOF[2], bloom: 0.9, dormers: 1 });
  H(-19.4, 13.6, HALF, { w: 8.4, d: 7.4, floors: 3, jetty: 0.12, plaster: PLASTER[1], roofC: ROOF[1], bloom: 0.8, dormers: 2 });
  H(-20.6, 23.4, HALF - 0.1, { w: 7.6, d: 7.0, floors: 2, gableFront: true, plaster: PLASTER[3], roofC: ROOF[5], timber: WOOD[1], shop: true, awning: [0x6f8a5a, 0xf0e4cc], extra: (w, e) => P.sign(k, 2.9, 3.5, e.D / 2, 0xe8d6b0, 'fish') });
  // --- south side, either side of the gate
  H(10.6, -20.6, 0, { w: 9.0, d: 7.2, floors: 3, plaster: PLASTER[0], roofC: ROOF[0], dormers: 2 }); H(-10.8, -20.8, 0, { w: 9.4, d: 7.2, floors: 2, plaster: PLASTER[2], roofC: ROOF[4], dormers: 3 }); H(20.8, -18.6, -0.5, { w: 7.5, d: 7, floors: 2 }); H(-21.2, -18.4, 0.5, { w: 7.5, d: 7, floors: 3, gableFront: true });
  // --- districts around the plaza
  upperTown(T); southStreet(T); valley(T);

  gate(k, 0, -20.5); tower(k, -29.5, 36); foot.push([-29.5, 36, 0.35, 3.4, 3.4]); homes.push([-4.3, -20.4, 0, 2.2, 1.9], [4.3, -20.4, 0, 2.2, 1.9], [-29.5, 36, 0.35, 3.4, 3.4]); lane(k, foot);
  // --- the tree and its round bed
  let tree; const [tx, tz] = TREE, R = 6.6; k.at(tx, 0.3, tz, 0.4, () => { tree = giantTree(k, { seed: 12, scale: 1 }); }); tree.tips = tree.tips.map((p) => { const c = Math.cos(0.4), s = Math.sin(0.4); return [p[0] * c + p[2] * s + tx, p[1] + 0.3, -p[0] * s + p[2] * c + tz]; }); tree.centre = [tree.centre[0] + tx, tree.centre[1] + 0.3, tree.centre[2] + tz]; const cards = blossom(k, tree, { seed: 5, density: o.density });
  k.lathe('wall', tx, 0, tz, [[R + 0.22, 0], [R + 0.22, 0.1], [R, 0.12], [R, 0.4], [R + 0.1, 0.42], [R + 0.1, 0.54], [R - 0.42, 0.54], [R - 0.42, 0.3]], 40, { c: 0xfff0dc, sh: [0.55, 0.7, 0.75, 0.85, 0.95, 1, 1, 0.5] }); k.lathe('grass', tx, 0, tz, [[R - 0.4, 0.42], [R * 0.6, 0.56], [2.2, 0.7], [1.2, 0.8]], 32, { sh: [0.75, 0.9, 0.75, 0.5] }); const lawn = k.part('grass'); for (let i = 0; i < lawn.nv; i++) { lawn.uv[i * 2] = lawn.p[i * 3] / 2.2; lawn.uv[i * 2 + 1] = lawn.p[i * 3 + 2] / 2.2; } for (let i = 0; i < 4; i++) k.at(tx, 0, tz, (i * Math.PI) / 4 + 0.1, () => k.solid(0, 0, 0, (R + 0.08) * 2, 0.5, (R + 0.08) * 0.83)); for (let i = 0; i < 3; i++) k.at(tx, 0, tz, (i * Math.PI) / 3, () => k.solid(-0.1, 0.4, -0.1, 4.6, 9, 2.6));
  const rb = rand(31); for (let i = 0; i < 34 * o.density + 8; i++) { const a = rb() * 6.283, q = 3.6 + rb() * 2.3; const x = tx + Math.cos(a) * q, z = tz + Math.sin(a) * q; if (i % 3) k.clump('leaf', x, 0.72, z, 0.5, 0.2, 0.5, 7, 0.55, rb); else { k.clump('leaf', x, 0.72, z, 0.4, 0.2, 0.4, 5, 0.5, rb); k.clump('flower', x, 0.84, z, 0.4, 0.14, 0.4, 7, 0.26, rb, pick(BLOOM, rb)); } }

  // --- plaza
  P.fountain(k, -6.2, 5.5); P.stall(k, 10.6, 6.4, -HALF - 0.2, rand(51), [0xb5473c, 0xf3e8d2], [0xd2452f, 0xe8a33a, 0x7f9f3f, 0xc8622f]); P.stall(k, 10.9, 11.0, -HALF + 0.1, rand(52), [0x4f7a86, 0xf3e8d2], [0xe0c25a, 0x9a4f7a, 0xd97b3a, 0x7fa04a]); P.stall(k, 7.2, -7.2, -2.5, rand(53), [0xc98a3a, 0xf3e8d2], [0xd8b98a, 0xc99b62, 0xe5cf9f]);
  P.cart(k, 12.4, -2.4, 0.5, rand(54)); for (const [x, z] of [[-11.6, -3.4], [11.9, 1.9], [-11.8, 19.6], [12.6, 17.2], [-6, 38], [9.5, 40.5], [5.2, -13.5], [-5.2, -13.5]]) P.lantern(k, x, z);
  P.bench(k, -6.2, 9.6, 0); P.bench(k, -2.3, 5.4, -HALF); P.bench(k, -3.4, 43.6, 0); P.bench(k, 3.4, 43.6, 0); P.bench(k, 14, 38.5, -0.9);
  const rp = rand(61); for (const [x, z, y] of [[14.2, -4.4], [14.5, -1.4], [14.4, 4.6], [14.3, 7.2], [14.7, 13.8], [15.2, 23.2], [-14.6, -5.0], [-14.9, 3.9], [-14.8, 26.2], [-15.8, 19.4], [4.4, -16.6], [-4.4, -16.6], [7.4, -16.3], [-8.4, -16.4]]) { P.pot(k, x, z, rp, pick(BLOOM, rp), 0.85 + rp() * 0.45); if (rp() < 0.6) P.pot(k, x + (rp() - 0.5) * 0.5, z + 0.75, rp, pick(BLOOM, rp), 0.7 + rp() * 0.2); }
  for (const [x, z, y] of [[13.4, 14.6], [13.7, 15.3], [13.2, 15.4], [-13.4, -12.2], [-14.1, -12.0], [6.0, -9.2], [15.0, -13.2]]) P.barrel(k, x, z); for (const [a, b, c] of [[[14.9, 6.9, -3], [-15, 6.7, -1], 1.3], [[14.6, 7.4, 6.5], [-14.8, 6.8, 11.5], 1.5], [[7.5, 6.2, -16.6], [-7.5, 5.9, -16.8], 0.8]]) P.bunting(k, a, b, [0xc4493c, 0xf0dcb0, 0x4f7f8c, 0xe0a63e, 0x7f9a56], c);
  // --- climbing route: crates → gallery → lane bridge → roof terrace
  k.at(-15.95, 0, 0.6, HALF, () => P.gallery(k, 8.0, 2.45, 1.7, [3, 2.5])); P.crate(k, -13.3, -3.9, 0, 1.0, 0.8, 0.12); P.crate(k, -14.4, -4.2, 0, 1.15, 1.45, -0.08); P.crate(k, -13.2, -5.2, 0, 0.8, 0.6, 0.5); P.crate(k, -15.3, 3.95, 2.45, 0.9, 0.9, 0.04);
  k.at(-15.7, 0, 13.6, HALF, () => P.gallery(k, 8.0, 3.35, 1.7, [0, 0.5])); P.crate(k, -14.7, 16.4, 3.35, 0.95, 0.75, 0.2);

  // --- lakeside: railing, stairs, quay, pier and boats
  const zq = 46, sx = -9.5, sw = 5; P.balustrade(k, (44 + sx + sw / 2) / 2, zq - 0.2, 44 - sx - sw / 2, 0); P.balustrade(k, (-44 + sx - sw / 2) / 2, zq - 0.2, 44 + sx - sw / 2, 0);
  for (const [a, b, c, d] of PAVED) k.solid((a + c) / 2, -6, (b + d) / 2, c - a, 6, d - b); for (let i = 0; i < 9; i++) { const h = -0.2 * (i + 1); k.box('wall', sx, LEVEL.quay, zq + 0.21 + i * 0.42, sw, h - LEVEL.quay + 0.001, 0.42, { c: 0xf6ead6, b: 0.75, skip: ['-y'] }); k.solid(sx, LEVEL.floor, zq + 0.21 + i * 0.42, sw, h - LEVEL.floor, 0.42); } for (const s of [-1, 1]) { k.box('wall', sx + s * (sw / 2 + 0.2), LEVEL.quay, zq + 2, 0.4, 2.1, 4, { b: 0.7 }); k.solid(sx + s * (sw / 2 + 0.2), LEVEL.quay, zq + 2, 0.4, 2.1, 4); }
  k.box('wall', 0, LEVEL.floor, zq - 0.35, 100, 4, 0.7, { b: 0.45, t: 0.9, skip: ['-y', '-z', '+y'] }); k.box('wall', 0, LEVEL.floor, zq + 5.2, 88, LEVEL.quay - LEVEL.floor, 10.4, { b: 0.5, skip: ['-y', '-z', '+y'] }); k.solid(0, LEVEL.floor, zq + 5.2, 88, LEVEL.quay - LEVEL.floor, 10.4); grid(k, 'cobble', -44, zq, 44, zq + 10.4, LEVEL.quay, 2, () => 0.82, null); k.box('wall', 0, LEVEL.quay, zq + 10.2, 88, 0.16, 0.45, { c: 0xfff0dc }); k.solid(0, LEVEL.quay, zq + 10.2, 88, 0.16, 0.45);
  for (let i = 0; i < 3; i++) { const z0 = zq + 10.4, len = 21; if (i === 0) { k.box('planks', 6, LEVEL.quay - 0.04, z0 + len / 2, 2.8, 0.12, len, { c: 0xc9ab84, b: 0.6 }); k.solid(6, LEVEL.quay - 0.04, z0 + len / 2, 2.8, 0.12, len); k.box('planks', 6, LEVEL.quay - 0.04, z0 + len + 1.6, 7, 0.12, 3.4, { c: 0xc9ab84, b: 0.6 }); k.solid(6, LEVEL.quay - 0.04, z0 + len + 1.6, 7, 0.12, 3.4); for (let q = 0; q < 8; q++) for (const s of [-1, 1]) k.lathe('timber', 6 + s * 1.45, -5, z0 + 0.6 + q * 2.8, [[0.14, 0], [0.13, 3.9 + (q % 2) * 0.35], [0.001, 3.95 + (q % 2) * 0.35]], 8, { c: 0xa88c6c, sh: [0.4, 1, 1] }); } }
  P.boat(k, 9.2, LEVEL.water + 0.12, 63.5, 0.12, 0x4f7f8c); P.boat(k, 2.6, LEVEL.water + 0.12, 68, -0.2, 0xb5473c); P.boat(k, -16, LEVEL.water + 0.12, 59.2, 1.45, 0xd8a03f); P.boat(k, 20, LEVEL.water + 0.12, 60, 1.7, 0x7f9a56, 1.1); k.at(0, LEVEL.quay, 0, 0, () => { P.barrel(k, -15, 48.2); P.barrel(k, -15.7, 48.0); P.crate(k, -17, 48.2, 0, 0.9, 0.8, 0.2); P.crate(k, 14, 48, 0, 1, 0.9, -0.2); P.lantern(k, 4.1, 55.2); P.lantern(k, -14, 55.2); P.lantern(k, 22, 55.2); P.bench(k, 12, 50, 0); P.cart(k, -24, 50, 1.3, rand(71)); });

  for (const [a, b, c, d] of PAVED) grid(k, 'cobble', a, b, c, d, 0, 1, shade, rg); for (const [a, b, c, d, y] of paving) grid(k, 'cobble', a, b, c, d, y, 1, shade, rg);
  slabs(k); petals(k, tree, o.density);
  // --- the valley: trees and rocks, bare ground under them, and what grows where
  const free = (x, z, m) => { for (const [a, b, c, d] of PAVED) if (x > a - m && x < c + m && z > b - m && z < d + m) return false; for (const [a, b, c, d] of paving) if (x > a - m && x < c + m && z > b - m && z < d + m) return false; for (const [fx, fz, yaw, hw, hd] of homes) { const q = Math.cos(yaw), s = Math.sin(yaw), dx = x - fx, dz = z - fz; if (Math.abs(dx * q - dz * s) < hw + m && Math.abs(dx * s + dz * q) < hd + m) return false; } for (const [a, b, q] of T.keep) if (Math.hypot(x - a, z - b) < q + m) return false; return true; };
  const trees = plant(k, land, o.density, free);
  return { kit: k, tree, cards, foot, homes, land, trees, grid: new BoxGrid(k.boxes), ground: groundMesh(land, shade), cover: coverMap(land, free), paving, smoke: k.smoke, moving: T.moving, flags: T.flags, fires: T.fires, herd: T.herd, falls: T.falls, beam: T.beam };
}

/** Flat paving, subdivided so shade and tint can vary. */
function grid(k, mat, x0, z0, x1, z1, y, step, shade, r) {
  const g = k.part(mat), nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), base = g.nv, s = 2.8;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, near = Math.max(0, 1 - Math.hypot(x - TREE[0], z - TREE[1]) / 23), v = shade(x, z) * (0.92 + 0.16 * (r ? r() * 0.4 + 0.3 * Math.sin(x * 0.31) * Math.cos(z * 0.27) + 0.3 : 0.5)); k.vert(g, [x, y, z], [0, 1, 0], x / s, -z / s, [1.0 + near * 0.22, 0.97 - near * 0.12, 0.93 - near * 0.02], v); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1; g.tri(a, c, b); g.tri(b, c, c + 1); }
}
/** Bands of pale flagstones that draw a pattern on the cobbles. */
function slabs(k) {
  const y = 0.012, w = TILE.wall, ring = (x, z, r0, r1, c) => { const n = Math.round(r1 * 9); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, s = (r1 * 6.2832) / n; k.quad('wall', [[x + Math.sin(a) * r1, y, z + Math.cos(a) * r1], [x + Math.sin(b) * r1, y, z + Math.cos(b) * r1], [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0], [x + Math.sin(a) * r0, y, z + Math.cos(a) * r0]], [[(i * s) / w, 0], [((i + 1) * s) / w, 0], [((i + 1) * s) / w, (r1 - r0) / w], [(i * s) / w, (r1 - r0) / w]], null, c); } }, line = (x0, z0, x1, z1, h) => { const L = Math.hypot(x1 - x0, z1 - z0), dx = ((x1 - x0) / L) * h, dz = ((z1 - z0) / L) * h; k.quad('wall', [[x0 + dz, y, z0 - dx], [x0 - dz, y, z0 + dx], [x1 - dz, y, z1 + dx], [x1 + dz, y, z1 - dx]], [[0, 0], [0, (2 * h) / w], [L / w, (2 * h) / w], [L / w, 0]], null, 0xefe4d2); };
  const [tx, tz] = TREE, [fx, fz] = [-6.2, 5.5]; ring(tx, tz, 8.7, 9.2, 0xefe4d2); ring(tx, tz, 12.6, 13.0, 0xefe4d2); ring(fx, fz, 3.5, 4.0, 0xefe4d2); for (const s of [-1, 1]) { line(s * 2.6, -18, s * 2.6, 16.4, 0.22); } for (const z of [-12, -6, 0, 12]) for (const s of [-1, 1]) line(s * 2.82, z, s * 14.6, z, 0.16);
}
/** Fallen petals, thickest near the trunk and drifted against the round bed. */
function petals(k, tree, density) { const r = rand(91), g = k.part('petal'), n = Math.round(9000 * density); for (let i = 0; i < n; i++) { const a = r() * 6.283, q = 6.9 + (r() * r()) * 17, x = TREE[0] + Math.cos(a) * q, z = TREE[1] + Math.sin(a) * q; if (z > 45.4 || Math.abs(x) > 15.6) continue; const t = r() * 6.283, s = 0.04 + r() * 0.035, c = Math.cos(t) * s, d = Math.sin(t) * s, y = 0.012 + r() * 0.012, col = [1, 0.46 + r() * 0.3, 0.54 + r() * 0.26], v = [[-c, -d], [d * 0.7, -c * 0.7], [c, d], [-d * 0.7, c * 0.7]].map(([u, w], m) => k.vert(g, [x + u, y + (m % 2) * 0.012, z + w], [0, 1, 0], 0, 0, col, 0.85)); g.tri(v[0], v[2], v[1]); g.tri(v[0], v[3], v[2]); } }
/** Town gate: two round towers and a pointed arch, its doors folded back. */
function gate(k, x, z) {
  k.at(x, 0, z, 0, () => {
    k.box('wall', 0, 4.1, 0, 6.6, 4.4, 3.6, { t: 0.95 }); for (const s of [-1, 1]) { k.box('wall', s * 2.6, 0, 0, 1.5, 4.1, 3.6, { b: 0.6 }); k.lathe('wall', s * 4.3, 0, 0.6, [[1.75, 0], [1.6, 0.8], [1.55, 9.6], [1.9, 10.1], [1.9, 11.2], [1.6, 11.2]], 18, { sh: [0.55, 0.8, 0.95, 0.85, 1, 0.7] }); k.lathe('roof', s * 4.3, 11.0, 0.6, [[2.25, 0], [1.2, 2.2], [0.35, 4.6], [0.001, 5.4]], 18, { c: 0x6b7480 }); k.lathe('brass', s * 4.3, 16.4, 0.6, [[0.03, 0], [0.03, 0.9], [0.1, 0.95], [0.001, 1.2]], 6); window_like(k, s * 4.3, 6.4, 2.16); }
    for (let i = 0; i < 6; i++) k.box('wall', -2.75 + i * 1.1, 8.5, 1.55, 0.62, 0.7, 0.5); k.box('wall', 0, 8.35, 1.6, 6.8, 0.2, 0.7, { c: 0xfff0dc }); const w = 3.7; for (const s of [-1, 1]) k.at(s * (w / 2 - 0.06), 0, -1.7, s * -1.42, () => { k.box('planks', s * -w / 4, 0, 0, w / 2 - 0.03, 4.0, 0.16, { c: 0x9a7c5e, b: 0.7 }); for (const y of [0.7, 2.0, 3.3]) for (const e of [-1, 1]) k.box('iron', s * -w / 4, y, e * 0.1, w / 2 - 0.2, 0.12, 0.04); }); for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 9), b = Math.PI * ((i + 1) / 9), q = (t) => [Math.cos(t) * 1.85, 2.7 + Math.sin(t) * 1.65, 1.82]; k.beam('wall', q(a), q(b), 0.45, 0.4, { c: 0xfff0dc }); } for (let i = 0; i < 9; i++) { const p = Math.PI * (i / 9), q = Math.PI * ((i + 1) / 9), A = [Math.cos(p) * 1.85, 2.7 + Math.sin(p) * 1.65], B = [Math.cos(q) * 1.85, 2.7 + Math.sin(q) * 1.65], P4 = [[A[0], A[1], 1.79], [A[0], 4.5, 1.79], [B[0], 4.5, 1.79], [B[0], B[1], 1.79]]; k.quad('wall', P4, P4.map((v) => [v[0] / 2.6, v[1] / 2.6])); }
    k.solid(0, 4.1, 0, 6.6, 5, 3.4); for (const s of [-1, 1]) { k.solid(s * 2.6, 0, 0, 1.5, 4.2, 3.6); k.solid(s * 4.3, 0, 0.6, 3.1, 11, 3.1); } for (const [s, c] of [[-1, 0xb5473c], [1, 0xb5473c]]) { k.quad('cloth', [[s * 1.9 - 0.45, 5.0, 1.86], [s * 1.9, 4.6, 1.86], [s * 1.9 + 0.45, 5.0, 1.86], [s * 1.9 + 0.45, 7.9, 1.84], [s * 1.9 - 0.45, 7.9, 1.84]], [[0, 0], [0.5, 0], [1, 0], [1, 1], [0, 1]], null, c); k.quad('brass', [[s * 1.9, 5.9, 1.88], [s * 1.9 + 0.24, 6.4, 1.88], [s * 1.9, 6.9, 1.88], [s * 1.9 - 0.24, 6.4, 1.88]], [[0, 0], [0, 0], [0, 0], [0, 0]]); }
  });
}
function window_like(k, x, y, z) { k.box('glass', x, y, z - 0.02, 0.42, 1.3, 0.06, { c: 0x3a4650 }); k.box('wall', x, y - 0.14, z, 0.7, 0.14, 0.22, { c: 0xfff0dc }); }
/** Clock tower by the lake. */
function tower(k, x, z) {
  k.at(x, 0, z, 0.35, () => {
    const w = 6.2; k.box('wall', 0, 0, 0, w + 0.8, 2.2, w + 0.8, { b: 0.6 }); k.box('wall', 0, 2.2, 0, w, 16.8, w, { t: 0.97 }); for (const y of [2.2, 10.4, 18.6]) k.box('wall', 0, y, 0, w + 0.4, 0.4, w + 0.4, { c: 0xfff0dc }); for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 20; i++) k.box('wall', a * (w / 2 - 0.2), 2.6 + i * 0.8, b * (w / 2 - 0.2), i % 2 ? 0.7 : 0.95, 0.74, i % 2 ? 0.95 : 0.7, { c: 0xfff0dc, skip: ['+y', '-y'] });
    for (let f = 0; f < 4; f++) k.at(0, 0, 0, f * HALF, () => { window_like(k, 0, 5.6, w / 2 + 0.02); window_like(k, 0, 8.2, w / 2 + 0.02); const y = 14.8, R = 1.75; const ring = (r0, r1, zz, c, m) => { for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, b = ((i + 1) / 32) * 6.2832; k.quad(m, [[Math.cos(a) * r0, y + Math.sin(a) * r0, zz], [Math.cos(a) * r1, y + Math.sin(a) * r1, zz], [Math.cos(b) * r1, y + Math.sin(b) * r1, zz], [Math.cos(b) * r0, y + Math.sin(b) * r0, zz]], [[0, 0], [1, 0], [1, 1], [0, 1]], null, c); } }; ring(0.01, R, w / 2 + 0.06, 0xf3ead4, 'paint'); ring(R, R + 0.22, w / 2 + 0.12, 0xffffff, 'brass'); for (let i = 0; i < 12; i++) k.box('iron', Math.sin((i / 12) * 6.2832) * R * 0.84, y + Math.cos((i / 12) * 6.2832) * R * 0.84 - 0.13, w / 2 + 0.07, 0.08, 0.26, 0.03, { r: [0, 0, -(i / 12) * 6.2832] }); k.beam('iron', [0, y, w / 2 + 0.1], [0.62, y + 0.72, w / 2 + 0.1], 0.11, 0.03); k.beam('iron', [0, y, w / 2 + 0.12], [-0.35, y + 1.35, w / 2 + 0.12], 0.08, 0.03); for (const s of [-1, 1]) { k.box('wall', s * 2.45, 19, w / 2 - 0.5, 1.2, 4, 1.0, { b: 0.95 }); } k.box('wall', 0, 19, w / 2 - 0.5, 0.55, 3.1, 0.7); k.box('wall', 0, 22.1, w / 2 - 0.5, 4, 0.9, 1.0); });
    k.lathe('brass', 0, 19.8, 0, [[0.001, 1.6], [0.35, 1.5], [0.55, 0.7], [0.85, 0], [0.8, 0]], 14); k.box('wall', 0, 23, 0, w + 0.5, 0.5, w + 0.5, { c: 0xfff0dc }); const pr = [[4.75, 0], [3.4, 1.3], [2.5, 3.2], [1.1, 8.2], [0.001, 12]]; k.at(0, 23.4, 0, Math.PI / 4, () => k.lathe('roof', 0, 0, 0, pr, 4, { c: 0x5f7a78, sh: [0.85, 0.9, 1, 1, 1] })); k.lathe('brass', 0, 35.2, 0, [[0.05, 0], [0.05, 1.4], [0.2, 1.5], [0.2, 1.7], [0.02, 1.9], [0.001, 2.8]], 8); k.solid(0, 0, 0, w + 0.8, 24, w + 0.8);
  });
}
/** Lane between two houses on the right, crossed by a small bridge you can stand on. Steps lead up from it to the west street. */
function lane(k) {
  const x = -15.65, z = 7.1, y = 3.35; for (const s of [-1, 1]) { k.box('wall', x, 0, z + s * 2.05, 1.5, y, 0.5, { b: 0.6 }); k.solid(x, 0, z + s * 2.05, 1.5, y, 0.5); } k.box('wall', x, 2.95, z, 1.9, 0.4, 5.2, { c: 0xfff0dc }); k.solid(x, 2.75, z, 1.9, 0.6, 5.2); for (let i = 0; i < 8; i++) { const a = Math.PI * (i / 8), b = Math.PI * ((i + 1) / 8); for (const s of [-1, 1]) k.beam('wall', [x + s * 0.8, 1.55 + Math.sin(a) * 1.35, z + Math.cos(a) * 1.75], [x + s * 0.8, 1.55 + Math.sin(b) * 1.35, z + Math.cos(b) * 1.75], 0.3, 0.42, { c: 0xfff0dc }); }
  k.box('wall', x - 0.85, y, z, 0.2, 0.9, 5.2); k.solid(x - 0.85, y, z, 0.2, 0.9, 5.2);
}
