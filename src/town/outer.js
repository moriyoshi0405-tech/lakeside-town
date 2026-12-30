/** The districts around the plaza: the upper streets, the south street, and the places out in the valley. */
import { rand } from './kit.js';
import { PLACES, TERRACE } from './land.js';
import * as P from './props.js';
import * as L from './places.js';
import { cypress, oak } from './wild.js';

const HALF = Math.PI / 2, PALE = 0xfff0dc;
/** Lettering on signposts, in the order of the rows of the lettering picture. */
export const SIGNS = PLACES.map((p) => p.name);
const row = (id) => PLACES.findIndex((p) => p.id === id);
/** Signpost whose boards point at the named places. */
function post(T, x, z, ids, y = T.at(x, z)) { L.signpost(T.k, x, y, z, ids.map((id) => { const p = PLACES[row(id)]; return { row: row(id), yaw: Math.atan2(-(p.z - z), p.x - x) }; })); T.keep.push([x, z, 0.8]); }
/** Raised, paved ground with stone sides. */
function terrace(T, q) { const { k } = T, w = q.x1 - q.x0, d = q.z1 - q.z0, x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2; k.box('wall', x, -1, z, w, q.y + 0.98, d, { b: 0.55, t: 0.92, skip: ['+y', '-y'] }); T.pave(q.x0, q.z0, q.x1, q.z1, q.y); k.solid(x, -6, z, w, q.y + 6, d); for (const s of [-1, 1]) { k.box('wall', x + s * (w / 2 + 0.02), q.y - 0.22, z, 0.3, 0.2, d, { c: PALE, skip: ['-y'] }); k.box('wall', x, q.y - 0.22, z + s * (d / 2 + 0.02), w, 0.2, 0.3, { c: PALE, skip: ['-y'] }); } }

/** Streets on the slopes east and west of the plaza, and the chapel above them. */
export function upperTown(T) {
  const { k, H } = T, { west: W, chapel: C, east: E } = TERRACE, r = rand(881), rail = (y, x, z, len, yaw = HALF) => k.at(0, y, 0, 0, () => P.balustrade(k, x, z, len, yaw)), up = (y, fn) => k.at(0, y, 0, 0, fn);
  terrace(T, W); terrace(T, E); terrace(T, C);
  // west street
  H(-32.9, -10.8, HALF, { y: W.y, w: 8.4, d: 7.2, floors: 2, plaster: 0xe9cf9e, dormers: 2, bloom: 0.8 }); H(-32.9, -1.7, HALF, { y: W.y, w: 8.0, d: 7.2, floors: 3, gableFront: true, plaster: 0xf3ece0, bloom: 0.7 }); H(-32.9, 11.2, HALF, { y: W.y, w: 8.4, d: 7.2, floors: 2, plaster: 0xd9a888, dormers: 2, shop: true, awning: [0x5a7f9a, 0xf0e4cc], ivy: 0.8, extra: (w, e) => { T.sign(k, 3.3, 3.4, e.D / 2, 0xe8d6b0, 'letter'); const v = SIGNS.length, z = e.D / 2 + 0.1; k.box('planks', 1.68, 3.0, z - 0.05, 2.5, 0.62, 0.08, { c: 0xe2c8a0 }); k.quad('label', [[0.48, 3.05, z + 0.01], [2.88, 3.05, z + 0.01], [2.88, 3.57, z + 0.01], [0.48, 3.57, z + 0.01]], [[0, 1 - (v + 1) / 16], [1, 1 - (v + 1) / 16], [1, 1 - v / 16], [0, 1 - v / 16]]); } }); T.moving.push({ name: 'post', at: [-29.3, W.y + 2.35, 14.5], yaw: HALF, speed: 0, build: (kit) => T.wallLantern(kit, 0, 0, 0) }); H(-32.9, 20.6, HALF, { y: W.y, w: 8.6, d: 7.2, floors: 3, gableFront: true, plaster: 0xcfd3bd, bloom: 0.6 });
  k.at(-17.6, 0, 7.1, -HALF, () => L.stairs(k, 4.4, 0, 16, 0.4, 0.2)); k.at(-25.3, 0, 31.3, Math.PI, () => { L.stairs(k, 2.2, 0, 16, 0.3, 0.2); for (const s of [-1, 1]) { k.box('wall', s * 1.25, 0, 2.4, 0.3, 4.1, 4.8, { b: 0.65 }); k.solid(s * 1.25, 0, 2.4, 0.3, 4.1, 4.8); } }); k.at(-28.6, 0, 4.9, -HALF, () => L.stairs(k, 2.5, W.y, 19, 0.46, 0.2, { low: 2 }));
  rail(W.y, -24.25, -5.7, 20.4); rail(W.y, -24.25, 18.0, 17.0); rail(W.y, -30.8, -15.8, 12, 0); rail(W.y, -31.6, 26.3, 10.4, 0);
  up(W.y, () => { for (const z of [-12, 1.2, 14.2, 24.6]) P.lantern(k, -24.9, z); for (const [x, z] of [[-28.4, -14.6], [-28.6, -6.2], [-28.4, 2.2], [-28.7, 7.0], [-28.4, 15.9], [-28.6, 25.2], [-25, -3], [-25, 10.6], [-25, 20]]) P.pot(k, x, z, r, T.bloom(r), 0.8 + r() * 0.4); P.barrel(k, -28.3, 16.8); P.barrel(k, -28.9, 17.3); P.crate(k, -28.4, -6.9, 0, 0.8, 0.7, 0.2); P.bench(k, -25, 5.2 + 13, HALF); });
  L.washing(k, [-23.6, 8.0, -8.6], [-28.9, 8.2, -9.6], r); L.washing(k, [-23.6, 7.6, 15.4], [-28.9, 7.9, 14.4], r); L.washing(k, [-23.6, 8.8, 0.4], [-28.8, 8.6, 1.4], r);
  // chapel court
  k.at(-50, C.y, 5.5, HALF, () => L.chapel(k, r)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) T.perches.push([-53.5 + a * 1.33, C.y + 11, 0.2 + b * 1.33]); T.homes.push([-50, 5.5, HALF, 3.8, 5.5]); rail(C.y, -37.4, -1.2, 9.2); rail(C.y, -37.4, 11.6, 10.6); for (const [x, z] of [[-41, -3.4], [-41, 14.4], [-46, 15], [-46, -4.2]]) cypress(k, x, C.y, z, 7 + r() * 1.5, r, T.density); up(C.y, () => { P.bench(k, -39.2, 9.4, HALF); P.bench(k, -39.2, -1.4, HALF); P.lantern(k, -43.2, 1.5); P.lantern(k, -43.2, 9.5); for (const z of [2.6, 8.4]) P.pot(k, -43.9, z, r, 0xffffff, 1.15); });
  // east street
  H(33.6, -11, -HALF, { y: E.y, w: 8.2, d: 7.2, floors: 3, gableFront: true, plaster: 0xe4b593 }); H(33.6, -1.8, -HALF, { y: E.y, w: 8.6, d: 7.2, floors: 2, plaster: 0xefe3c8, dormers: 2, bloom: 0.8 }); H(33.6, 7.6, -HALF, { y: E.y, w: 8.4, d: 7.2, floors: 3, plaster: 0xe8dcc6, ivy: 1 }); H(33.6, 17.4, -HALF, { y: E.y, w: 8.4, d: 7.2, floors: 2, gableFront: true, plaster: 0xe9cf9e, shop: true, awning: [0xb87a3a, 0xf0e4cc] });
  rail(E.y, 24.25, 4, 40); up(E.y, () => { for (const z of [-13, -2.4, 9, 21]) P.lantern(k, 24.9, z); for (const [x, z] of [[29, -15], [29.1, -6.4], [28.9, 2.8], [29, 12.4], [29, 22.6], [25, -7], [25, 4], [25, 15]]) P.pot(k, x, z, r, T.bloom(r), 0.8 + r() * 0.4); P.cart(k, 26.6, 18.5, 0.2, r); P.barrel(k, 28.9, -14); P.bench(k, 25, 10.6, -HALF); });
  L.washing(k, [23.7, 8.2, 12.8], [29.6, 8.4, 12.2], r); L.washing(k, [23.7, 8.4, -4.2], [29.6, 8.5, -5.2], r); H(45, 1.6, -HALF, { y: 7.5, base: 3, w: 8.2, d: 7.4, floors: 2 }); H(45.6, 13.6, -HALF, { y: 7.5, base: 3, w: 8.2, d: 7.4, floors: 3, gableFront: true });
  // look-out on the west hill
  { const y = T.at(-78, 8); k.at(0, y, 0, 0, () => { P.bench(k, -76.4, 8, HALF); k.beam('timber', [-80, -0.4, 9.6], [-80, 6.4, 9.6], 0.14, 0.14, { c: 0xb09070 }); }); T.flags.push([-80, y + 6.2, 9.6, 0xb5473c]); T.keep.push([-78, 8, 5]); post(T, -75.6, 11, ['chapel', 'light', 'falls']); }
}

/** Shops outside the gate, the little square, the bridge and the water mill. */
export function southStreet(T) {
  const { k, H, sign, wallLantern } = T, r = rand(882);
  H(11.7, -29.4, -HALF, { w: 8.4, d: 7.4, floors: 3, plaster: 0xf3ece0, shop: true, awning: [0x6f8a5a, 0xf0e4cc], extra: (w, e) => sign(k, 3.1, 3.5, e.D / 2, 0xe8d6b0, 'bread') }); H(11.7, -38.8, -HALF, { w: 8.6, d: 7.4, floors: 2, gableFront: true, plaster: 0xd9a888, ivy: 0.8, extra: () => wallLantern(k, 0.6, 2.5, 3.7) }); H(-11.7, -29.6, HALF, { w: 8.6, d: 7.4, floors: 2, plaster: 0xe9cf9e, dormers: 2, extra: (w, e) => sign(k, 3.0, 3.4, e.D / 2, 0xc9d4dc, 'key') }); H(-11.7, -39.0, HALF, { w: 8.4, d: 7.4, floors: 3, gableFront: true, plaster: 0xefe3c8, shop: true, awning: [0xa93f36, 0xf0e4cc], extra: (w, e) => sign(k, 3.0, 3.5, e.D / 2, 0xe8d6b0, 'cup') });
  for (const z of [-26, -34.2, -43.6]) for (const s of [-1, 1]) P.lantern(k, s * 6.2, z); for (const [a, b] of [[[7.4, 6.4, -27], [-7.4, 6.2, -28.5]], [[7.5, 6.3, -36.5], [-7.4, 6.5, -37.5]]]) P.bunting(k, a, b, [0xc4493c, 0xf0dcb0, 0x4f7f8c, 0xe0a63e, 0x7f9a56], 1.1); for (const [x, z] of [[7, -24.8], [-7, -24.9], [7.1, -34], [-7.1, -34.4], [7.1, -43.2], [-7.1, -43.4]]) P.pot(k, x, z, r, T.bloom(r), 0.9 + r() * 0.3); P.barrel(k, 6.9, -31.8); P.barrel(k, 6.9, -32.6); P.crate(k, -6.8, -32.2, 0, 0.9, 0.8, 0.1); P.cart(k, -4.4, -41, 2.9, r);
  L.well(k, -9.4, -49.6); P.stall(k, 10.2, -49.4, -HALF - 0.15, r, [0xc98a3a, 0xf3e8d2], [0xe0c25a, 0xd2452f, 0x7fa04a, 0xc8622f]); P.bench(k, -5.4, -47.2, 0.2); for (const s of [-1, 1]) P.lantern(k, s * 3.4, -54.6); post(T, 4.4, -47.4, ['mill', 'farm', 'ruins', 'plaza'], 0);
  // embankment, bridge
  k.box('wall', 0, -5, -56.2, 28.4, 5, 0.6, { b: 0.5, t: 0.9, skip: ['-y'] }); for (const s of [-1, 1]) { k.at(0, 0, 0, 0, () => P.balustrade(k, s * 8.6, -55.9, 11, 0)); k.box('wall', s * 14.1, -5, -51.2, 0.5, 5.02, 10.4, { b: 0.5, t: 0.9, skip: ['-y'] }); } L.stoneBridge(k, 0, -72.6, -55.8); post(T, 3.6, -80.4, ['mill', 'light', 'ruins', 'stones']);
  // water mill
  H(-21.5, -50.2, Math.PI, { w: 7.4, d: 6.6, floors: 2, base: 3, plaster: 0xf3ece0, chimney: 1, bloom: 0.5 }); T.moving.push({ name: 'wheel', at: [-21.5, -0.75, -54.9], yaw: 0, speed: 0.55, build: (kit) => L.waterwheel(kit) }); k.box('timber', -19.9, -1.0, -54.9, 0.3, 0.5, 1.6, { c: 0x7a5f4c }); k.at(0, 0, 0, 0, () => { P.barrel(k, -17, -47.4); });
  // gardens behind the houses
  for (const s of [-1, 1]) { L.fence(k, [[s * 16.4, -25.5], [s * 21, -25.5], [s * 21, -43], [s * 16.4, -43]], T.at); for (let i = 0; i < 5; i++) oak(k, s * (18.6 + r() * 1.4), 0, -27.5 - i * 3.5, 1.7 + r() * 0.4, r, T.density, 0xf0ffd8, i % 2 ? 0xffc0cc : 0); for (let i = 0; i < 8; i++) k.clump(i % 2 ? 'flower' : 'leaf', s * (16.8 + r() * 0.8), 0.25, -26.4 - i * 2, 0.5, 0.25, 0.7, 9, 0.35, r, i % 2 ? T.bloom(r) : 0xffffff); }
}

/** Farm, windmill, ruins, stones, lighthouse, waterfall and camp. */
export function valley(T) {
  const { k, H, at } = T, r = rand(883), on = (x, z, fn, yaw = 0) => k.at(x, at(x, z), z, yaw, fn);
  // farm
  { const y = at(46, -94); H(38.5, -96, 0.25, { y, base: 1, w: 9, d: 7, floors: 2, plaster: 0xf3ece0, dormers: 2, bloom: 0.9, ivy: 0.8 }); H(55.5, -97, -0.5, { y, base: 1, w: 11.5, d: 8.4, floors: 1, h0: 3.5, plaster: 0xc9a27c, stone: 0xd9c0a0, chimney: 0, pitch: 1.35 }); for (const [x, z, s] of [[49, -101, 1.1], [46.2, -102.4, 0.85], [61.5, -88, 1.2], [75, -61, 1.1], [58, -63, 0.9], [30, -96.5, 0.9]]) L.hay(k, x, at(x, z), z, s, r); on(47.4, -90, () => { P.cart(k, 0, 0, 0.8, r); P.barrel(k, 3.4, -2.4); P.crate(k, -3.4, -1.6, 0, 0.9, 0.8, 0.3); }); L.fence(k, [[24, -78], [24, -70], [40, -70], [40, -79], null, [36, -80], [24, -78]].filter((q) => q !== undefined), at); T.herd = { x: 32, z: -74.4, w: 13, d: 6, n: 9 }; T.keep.push([32, -74.4, 9]); L.scarecrow(k, 68, at(68, -72), -72, 2.4); L.scarecrow(k, 23, at(23, -104), -104, 0.4); post(T, 48.6, -79.4, ['light', 'mill', 'lavender', 'plaza']); }
  // lavender
  for (let i = 0; i < 4; i++) { const x = 20 + i * 1.3, z = -112.4 + i * 0.3; L.hive(k, x, at(x, z), z); } on(47.6, -114.5, () => P.bench(k, 0, 0, -0.7));
  // windmill
  { const x = 86, z = -110, y = at(x, z), yaw = -0.62; k.at(x, y, z, yaw, () => L.windmill(k, r)); T.homes.push([x, z, yaw, 3.6, 3.6]); const c = Math.cos(yaw), s = Math.sin(yaw); T.moving.push({ name: 'sails', at: [x + s * 3.75, y + 10.35, z + c * 3.75], yaw, speed: 0.42, build: (kit) => L.sails(kit) }); on(80.4, -104, () => P.bench(k, 0, 0, -0.6)); L.fence(k, [[92, -101], [96, -106], [96, -113], [91, -119]], at); for (const [a, b] of [[82, -113], [82.8, -113.6]]) k.at(0, at(a, b), 0, 0, () => P.barrel(k, a, b)); L.hay(k, 91.5, at(91.5, -104.5), -104.5, 0.7, r); }
  // ruins and camp
  { const y = at(-100, -112); k.at(-100, y, -112, 2.87, () => L.ruin(k, r)); T.keep.push([-100, -112, 13]); on(-90.5, -104, () => P.bench(k, 0, 0, 2.5)); const cy = at(-56, -98); L.tent(k, -58.2, cy, -100.4, 0.7); L.firepit(k, -55, cy, -97, r); for (const a of [0.4, 2.4, 4.3]) k.at(-55 + Math.sin(a) * 1.9, cy, -97 + Math.cos(a) * 1.9, a, () => { k.beam('timber', [-0.8, 0.2, 0], [0.8, 0.2, 0], 0.36, 0.36, { c: 0x9c8068 }); k.solid(0, 0, 0, 1.6, 0.38, 0.4); }); T.fires.push([-55, cy + 0.12, -97]); T.keep.push([-56, -98, 6]); post(T, -78.6, -97.8, ['ruins', 'falls', 'plaza']); }
  // standing stones
  { const y = at(-8, -160); k.at(-8, y, -160, 0.2, () => L.stones(k, r)); T.keep.push([-8, -160, 11]); post(T, -4.6, -149, ['stones', 'plaza']); }
  // lighthouse and the shore road
  { const y = at(126, 58); k.at(126, y, 60, 0, () => L.lighthouse(k, r)); T.homes.push([126, 60, 0, 3.4, 3.4]); H(115.6, 47.5, -0.9 + HALF * 2, { y: at(115.6, 47.5), base: 1.4, w: 7.4, d: 6.4, floors: 1, h0: 2.9, plaster: 0xf3ece0, stone: 0xfff6e6, chimney: 1, bloom: 1 }); on(131.4, 55.5, () => P.bench(k, 0, 0, 0.9)); T.beam = [126, y + 17, 60]; T.moving.push({ name: 'lamp', at: [126, y + 16.15, 60], yaw: 0, speed: 0, build: (kit) => L.lamp(kit) }); post(T, 116.4, 30.6, ['light', 'farm', 'quay']); for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = 15 + r() * 9, x = 126 + Math.sin(a) * q, z = 62 + Math.cos(a) * q; const size = 0.8 + r() * 1.8, y = T.land.low(x, z, size * 0.75); if (z > 56 && y > -3.6) L.boulder(k, x, y, z, size, r); } }
  L.footbridge(k, 64.6, 87.4, 21.1, 0.35); post(T, 55, 37.6, ['light', 'quay']);
  // waterfall
  { for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, z = -72 + s * (3.4 + r() * 6), x = -177 + r() * 9; const size = 1 + r() * 1.7; L.boulder(k, x, T.land.low(x, z, size * 0.7), z, size, r, { tall: 0.9 }); } T.falls = { x: -176.6, z: -72, top: 18.2, w: 5.2 }; on(-160.4, -83.4, () => P.bench(k, 0, 0, -0.75)); T.keep.push([-172, -72, 9]); }
  // park by the water and trees along the roads
  for (const [x, z] of [[29, 30.5], [35, 28.6], [41, 32], [33.5, 33.8], [44, 27]]) oak(k, x, at(x, z), z, 2.4 + r() * 0.7, r, T.density, 0xf6ffe0, x > 34 ? 0xffc6d2 : 0); k.at(0, 0, 0, 0, () => { P.bench(k, 32, 37.4, Math.PI); P.bench(k, 40, 37.4, Math.PI); P.lantern(k, 36, 37); P.lantern(k, 44.6, 44.4); });
  for (let i = 0; i < 9; i++) { const z = -76 - i * 7.5, s = i % 2 ? 1 : -1, x = s * 4.6 - (i > 4 ? (i - 4) * 1.7 : 0); cypress(k, x, at(x, z), z, 6.5 + r() * 2, r, T.density); } L.drywall(k, [[6, -90.4], [14, -93.4], [20, -96]], at); L.drywall(k, [[-6, -84.6], [-16, -87.4], [-25, -89.4]], at);
}
