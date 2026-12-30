/** Geometry kit: builds many small shapes into one mesh per material, plus the collision boxes that go with them. No rendering calls, so it also runs in tests. */
import * as THREE from 'three';
import { turned } from '../physics.js';

/** Repeatable random numbers in 0–1. */
export const rand = (seed) => { let s = (seed * 48271 + 11) % 2147483647; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const cache = new Map(), WHITE = [1, 1, 1];
/** Hex colour to linear RGB. */
export const rgb = (hex) => { if (Array.isArray(hex)) return hex; let c = cache.get(hex); if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; cache.set(hex, c); } return c; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const V = { add, sub, mul, cross, unit, lerp: (a, b, t) => add(mul(a, 1 - t), mul(b, t)) };

/** Metres covered by one repeat of each texture. */
export const TILE = { wall: 2.6, plaster: 4.2, timber: 0.85, planks: 1.25, roof: 2.3, cobble: 3.4, grass: 3, bark: 3.2 };
const LONG = new Set(['timber', 'planks']); // grain follows the longest side

/** One material's vertices, kept in typed arrays that grow: far smaller than plain lists. */
class Part {
  constructor() { this.nv = 0; this.ni = 0; this.p = new Float32Array(3072); this.n = new Float32Array(3072); this.uv = new Float32Array(2048); this.c = new Float32Array(3072); this.i = new Uint32Array(3072); }
  room() { const g = (a) => { const b = new a.constructor(a.length * 2); b.set(a); return b; }; if (this.nv * 3 + 3 > this.p.length) { this.p = g(this.p); this.n = g(this.n); this.uv = g(this.uv); this.c = g(this.c); } }
  tri(a, b, c) { if (this.ni + 3 > this.i.length) { const b2 = new Uint32Array(this.i.length * 2); b2.set(this.i); this.i = b2; } this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; }
}

export class Kit {
  constructor() { this.parts = {}; this.boxes = []; this.m = new THREE.Matrix4(); this.stack = []; this.yaw = 0; this.off = 0; }
  part(mat) { return (this.parts[mat] ??= new Part()); }
  /** Work inside a frame at (x, y, z) turned by yaw. */
  at(x, y, z, yaw, fn) {
    this.stack.push([this.m.clone(), this.yaw]); this.m.multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); this.yaw += yaw; fn(); [this.m, this.yaw] = this.stack.pop();
  }
  /** World position of a point in the current frame. */
  world(p) { const e = this.m.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; }
  dir(p) { const e = this.m.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2], e[1] * p[0] + e[5] * p[1] + e[9] * p[2], e[2] * p[0] + e[6] * p[1] + e[10] * p[2]]; }
  vert(g, p, n, u, v, c, k = 1) { g.room(); const w = this.world(p), d = this.dir(n), i = g.nv++, a = i * 3; g.p[a] = w[0]; g.p[a + 1] = w[1]; g.p[a + 2] = w[2]; g.n[a] = d[0]; g.n[a + 1] = d[1]; g.n[a + 2] = d[2]; g.uv[i * 2] = u; g.uv[i * 2 + 1] = v; g.c[a] = c[0] * k; g.c[a + 1] = c[1] * k; g.c[a + 2] = c[2] * k; return i; }
  /** Flat face; corners run anticlockwise seen from outside. `sh` darkens each corner. */
  quad(mat, p, uv, sh, col = WHITE, normals) {
    const g = this.part(mat), n = normals ? null : unit(cross(sub(p[1], p[0]), sub(p[p.length - 1], p[0]))), c = rgb(col), i = p.map((q, k) => this.vert(g, q, normals ? normals[k] : n, uv[k][0], uv[k][1], c, sh ? sh[k] : 1));
    for (let k = 1; k + 1 < i.length; k++) g.tri(i[0], i[k], i[k + 1]);
  }
  /**
   * Box standing on y. Options: c colour, b/t shade at the bottom and top, r [x, y, z] turn about its centre, skip faces such as '-y'.
   */
  box(mat, x, y, z, w, h, d, o = {}) {
    const hx = w / 2, hy = h / 2, hz = d / 2, s = TILE[mat] ?? 1, b = o.b ?? 1, t = o.t ?? 1, rot = o.r && new THREE.Euler(...o.r), q = new THREE.Vector3(), long = LONG.has(mat) ? [w, h, d].indexOf(Math.max(w, h, d)) : -1, cy = y + hy, j = (x * 3.7 + y * 1.9 + z * 5.3) % 1;
    const P = (a, e, f) => { if (!rot) return [x + a, cy + e, z + f]; q.set(a, e, f).applyEuler(rot); return [x + q.x, cy + q.y, z + q.z]; };
    const F = (name, pts, ax, ay) => { // ax, ay: which local axes run along u and v
      if (o.skip?.includes(name)) return; const swap = long === ax;
      this.quad(mat, pts.map((k) => P(k[0] * hx, k[1] * hy, k[2] * hz)), pts.map((k) => { const l = [k[0] * hx, k[1] * hy, k[2] * hz], u = l[ax] + (long < 0 ? [x, cy, z][ax] : j), v = l[ay] + (long < 0 ? [x, cy, z][ay] : j * 3); return swap ? [v / s, u / (s * 1.6)] : [u / s, v / (long === ay ? s * 1.6 : s)]; }), pts.map((k) => (k[1] > 0 ? t : b)), o.c);
    };
    F('+z', [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], 0, 1); F('-z', [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], 0, 1);
    F('+x', [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], 2, 1); F('-x', [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], 2, 1);
    F('+y', [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], 0, 2); F('-y', [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], 0, 2);
  }
  /** Beam between two points. */
  beam(mat, a, b, w, d, o = {}) {
    const l = Math.hypot(...sub(b, a)), u = unit(sub(b, a)), side = Math.abs(u[1]) > 0.99 ? [1, 0, 0] : unit(cross([0, 1, 0], u)), up = cross(u, side), s = TILE[mat] ?? 1, hw = w / 2, hd = d / 2, C = (p, i, j) => add(p, add(mul(side, i * hw), mul(up, j * hd)));
    const R = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) { const e = R[k], f = R[(k + 1) % 4]; this.quad(mat, [C(a, ...e), C(a, ...f), C(b, ...f), C(b, ...e)].reverse(), [[0, 0], [w / s, 0], [w / s, l / (s * 1.6)], [0, l / (s * 1.6)]].reverse(), null, o.c); }
    this.quad(mat, R.map((e) => C(a, ...e)), R.map((e) => [e[0] * hw / s, e[1] * hd / s]), null, o.c); this.quad(mat, [...R].reverse().map((e) => C(b, ...e)), R.map((e) => [e[0] * hw / s, e[1] * hd / s]), null, o.c);
  }
  /** Turned shape: rings [[radius, y], …] around (x, z). */
  lathe(mat, x, y, z, rings, seg = 12, o = {}) {
    const g = this.part(mat), s = TILE[mat] ?? 1, c = rgb(o.c ?? WHITE), rows = rings.map(([r, h], k) => { const a = rings[Math.max(0, k - 1)], b = rings[Math.min(rings.length - 1, k + 1)], nr = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nr, ny) || 1; return Array.from({ length: seg + 1 }, (_, i) => { const t = (i / seg) * Math.PI * 2, cs = Math.sin(t), sn = Math.cos(t); return this.vert(g, [x + cs * r, y + h, z + sn * r], [cs * nr / l, ny / l, sn * nr / l], (t * Math.max(r, 0.3)) / s, h / s, c, o.sh ? o.sh[k] : 1); }); });
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < seg; i++) { g.tri(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1]); g.tri(rows[k][i], rows[k + 1][i + 1], rows[k + 1][i]); }
  }
  /** Tube along points; radius may be a function (angle, step) for uneven trunks. */
  tube(mat, pts, radius, seg = 8, o = {}) {
    const g = this.part(mat), s = TILE[mat] ?? 1, c = rgb(o.c ?? WHITE), rows = []; let len = 0, side = [1, 0, 0];
    for (let k = 0; k < pts.length; k++) {
      const u = unit(sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)])); side = unit(sub(side, mul(u, side[0] * u[0] + side[1] * u[1] + side[2] * u[2]))); const up = cross(u, side); if (k) len += Math.hypot(...sub(pts[k], pts[k - 1]));
      const at = (i) => { const t = (i / seg) * Math.PI * 2, r = typeof radius === 'function' ? radius(t, k) : radius[k]; return add(pts[k], add(mul(side, Math.cos(t) * r), mul(up, Math.sin(t) * r))); }, avg = typeof radius === 'function' ? radius(0.7, 0) : radius[0], around = Math.max(1, Math.round((avg * 6.28) / s));
      rows.push(Array.from({ length: seg + 1 }, (_, i) => { const p = at(i), n = unit(cross(sub(at(i + 0.5), at(i - 0.5)), u)); return this.vert(g, p, n, (i / seg) * around, len / s, c, o.sh ? o.sh(k, i) : 1); }));
    }
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < seg; i++) { g.tri(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1]); g.tri(rows[k][i], rows[k + 1][i + 1], rows[k + 1][i]); }
  }
  /** Clump of leaf or flower cards; normals point outward so it lights like one soft shape. */
  clump(mat, x, y, z, rx, ry, rz, count, size, r, col = WHITE, o = {}) {
    const g = this.part(mat), c = rgb(col);
    for (let k = 0; k < count; k++) {
      const n = unit([r() * 2 - 1, (r() * 2 - 1) * (o.flat ?? 1) + (o.up ?? 0.2), r() * 2 - 1]), d = 0.45 + 0.55 * Math.cbrt(r()), p = [x + n[0] * rx * d, y + n[1] * ry * d, z + n[2] * rz * d];
      this.card(g, p, unit([n[0] + (r() - 0.5) * 1.3, n[1] + (r() - 0.5) * 1.3, n[2] + (r() - 0.5) * 1.3]), n, size * (0.75 + r() * 0.5), r, c, (0.55 + 0.45 * d) * (0.8 + 0.2 * n[1]) * (0.9 + r() * 0.2));
    }
  }
  /** One square card at p facing `f`, lit with normal `n`. */
  card(g, p, f, n, size, r, c, k) {
    const a = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(a, f), t = r() * 6.28, cs = Math.cos(t) * size / 2, sn = Math.sin(t) * size / 2, U = add(mul(a, cs), mul(b, sn)), W = add(mul(a, -sn), mul(b, cs)), i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => this.vert(g, add(p, add(mul(U, u), mul(W, v))), n, u * 0.5 + 0.5, v * 0.5 + 0.5, c, k));
    g.tri(i[0], i[1], i[2]); g.tri(i[0], i[2], i[3]);
  }
  /** Invisible collision box in the current frame, standing on y. `roof` ([px, pz]) slopes its top down from the middle, per metre along x and z. */
  solid(x, y, z, w, h, d, roof) {
    const [wx, wy, wz] = this.world([x, y, z]), yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)), q = Math.round(yaw / (Math.PI / 2)), flat = Math.abs(yaw - q * (Math.PI / 2)) < 1e-6, [a, b] = flat && q % 2 ? [d, w] : [w, d];
    const box = flat ? { min: [wx - a / 2, wy, wz - b / 2], max: [wx + a / 2, wy + h, wz + b / 2] } : turned({ min: [-w / 2, wy, -d / 2], max: [w / 2, wy + h, d / 2] }, wx, wz, yaw);
    if (roof) { const [px, pz] = flat && q % 2 ? [roof[1], roof[0]] : roof; box.roof = { px, pz }; } this.boxes.push(box);
  }
  /**
   * Finished geometries for a material, one per square of ground, so that what is out of view is not drawn.
   * Normals are packed into bytes and colours into 16 bits at half brightness (`HALF`): materials double them again.
   * @returns {{x:number, z:number, geometry:THREE.BufferGeometry}[]}
   */
  cells(mat, size = 64) {
    const q = this.parts[mat], cellOf = new Map(), key = new Int32Array(q.nv); for (let v = 0; v < q.nv; v++) key[v] = Math.floor(q.p[v * 3] / size + 0.5) * 4096 + Math.floor(q.p[v * 3 + 2] / size + 0.5);
    for (let t = 0; t < q.ni; t += 3) { const k = key[q.i[t]]; let l = cellOf.get(k); if (!l) cellOf.set(k, (l = { n: 0 })); l.n += 3; }
    for (const l of cellOf.values()) { l.i = new Uint32Array(l.n); l.n = 0; } for (let t = 0; t < q.ni; t += 3) { const l = cellOf.get(key[q.i[t]]); l.i[l.n++] = q.i[t]; l.i[l.n++] = q.i[t + 1]; l.i[l.n++] = q.i[t + 2]; }
    const map = new Int32Array(q.nv), out = []; let mark = 0; const seen = new Int32Array(q.nv);
    for (const [k, l] of cellOf) {
      mark++; let n = 0; const from = []; for (let t = 0; t < l.n; t++) { const v = l.i[t]; if (seen[v] !== mark) { seen[v] = mark; map[v] = n++; from.push(v); } l.i[t] = map[v]; }
      const p = new Float32Array(n * 3), nn = new Int8Array(n * 4), uv = new Float32Array(n * 2), c = new Uint16Array(n * 4); from.forEach((v, j) => { for (let a = 0; a < 3; a++) { p[j * 3 + a] = q.p[v * 3 + a]; nn[j * 4 + a] = Math.round(q.n[v * 3 + a] * 127); c[j * 4 + a] = Math.min(65535, q.c[v * 3 + a] * 32767.5); } uv[j * 2] = q.uv[v * 2]; uv[j * 2 + 1] = q.uv[v * 2 + 1]; c[j * 4 + 3] = 65535; });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? l.i : new Uint16Array(l.i), 1)); g.computeBoundingSphere(); out.push({ x: Math.floor(k / 4096 + 0.5) * size, z: 0, geometry: g });
    }
    return out;
  }
}
