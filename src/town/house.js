/** Timber-framed houses: stone ground floor, jettied upper floors, steep tiled roof. Each is drawn around its own centre with the front facing +z. */
import { V, TILE } from './kit.js';

const T = 0.17, OUT = 0.055; // beam width, and how far beams stand proud of the plaster

/** Window on the plane z, sill at y, centred on x. */
export function window_(k, x, y, z, w, h, o = {}) {
  const f = 0.075, tb = o.timber ?? 0x8a7a6a;
  k.quad(o.lit ? 'lit' : 'glass', [[x - w / 2, y, z + 0.012], [x + w / 2, y, z + 0.012], [x + w / 2, y + h, z + 0.012], [x - w / 2, y + h, z + 0.012]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0.8, 0.8, 1, 1], o.lit ? 0xffc879 : 0x5d6f7a);
  for (const s of [-1, 1]) k.box('timber', x + s * (w / 2), y - f / 2, z + 0.03, f, h + f, 0.09, { c: tb, skip: ['-z'] });
  k.box('timber', x, y + h - f / 2, z + 0.03, w + f, f, 0.1, { c: tb, skip: ['-z'] });
  k.box('timber', x, y + h * 0.62, z + 0.025, w, 0.04, 0.05, { c: tb, skip: ['-z', '-y'] }); const n = w > 0.95 ? 2 : 1; for (let i = 1; i <= n; i++) k.box('timber', x - w / 2 + (w * i) / (n + 1), y, z + 0.025, 0.04, h, 0.05, { c: tb, skip: ['-z', '-y', '+y'] });
  k.box('timber', x, y - f - 0.03, z + 0.07, w + 0.28, 0.08, 0.22, { c: tb, skip: ['-z'] });
  if (o.shutter) for (const s of [-1, 1]) { const a = 0.32 + (o.r?.() ?? 0.5) * 0.35, sw = w / 2; k.at(x + s * (w / 2 + 0.04), 0, z + 0.05, s * -a, () => { k.box('planks', s * sw / 2, y - 0.02, 0.02, sw, h + 0.04, 0.04, { c: o.shutter }); for (const e of [0.16, 0.8]) k.box('planks', s * sw / 2, y + h * e, 0.05, sw * 0.94, 0.07, 0.025, { c: o.shutter, skip: ['-z'] }); }); }
  if (o.flowers && o.r) { k.box('planks', x, y - 0.36, z + 0.24, w + 0.1, 0.24, 0.24, { c: 0xb9a58c }); const m = Math.round(w * 9); k.clump('leaf', x, y - 0.12, z + 0.26, w / 2, 0.16, 0.17, m, 0.34, o.r, 0xffffff); k.clump('flower', x, y - 0.05, z + 0.3, w / 2, 0.16, 0.16, m, 0.24, o.r, o.flowers); }
}

/** Plank door with an arched stone surround. */
export function door(k, x, z, o = {}) {
  const w = o.w ?? 1.15, h = o.h ?? 2.15, c = o.c ?? 0x9a7a5c, seg = 6;
  k.box('planks', x, 0.12, z + 0.02, w, h - 0.3, 0.08, { c, skip: ['-z', '-y'], b: 0.75 }); // the arch closes the top
  const arc = Array.from({ length: seg + 1 }, (_, i) => { const a = Math.PI * (i / seg); return [x + Math.cos(a) * w / 2, h - 0.2 + Math.sin(a) * 0.36, z + 0.06]; }); k.quad('planks', arc, arc.map((p) => [p[0] / TILE.planks, p[1] / 2]), null, c);
  for (let i = 0; i < seg; i++) { const a = arc[i], b = arc[i + 1]; k.beam('wall', V.add(a, [Math.cos(Math.PI * i / seg) * 0.13, 0.12, 0.02]), V.add(b, [Math.cos(Math.PI * (i + 1) / seg) * 0.13, 0.12, 0.02]), 0.2, 0.26, { c: 0xfff4e2 }); }
  for (const s of [-1, 1]) k.box('wall', x + s * (w / 2 + 0.13), 0, z + 0.08, 0.26, h - 0.1, 0.2, { c: 0xfff4e2, b: 0.7, skip: ['-z'] });
  for (const y of [0.5, 1.45]) k.box('iron', x - 0.08, y, z + 0.065, w * 0.8, 0.06, 0.03, { skip: ['-z'] }); k.box('brass', x + w * 0.34, 1.05, z + 0.09, 0.07, 0.07, 0.07);
  k.box('wall', x, 0, z + 0.42, w + 0.7, 0.14, 0.75, { b: 0.7 }); k.solid(x, 0, z + 0.42, w + 0.7, 0.14, 0.75);
}

/** Timber frame, plaster and windows for one wall of one floor. The wall lies on the plane z and spans width W. */
function facade(k, W, y, H, z, o) {
  const { r, timber: c } = o, n = Math.max(2, Math.round(W / 1.45)), b = W / n, put = (x, yy, w, h, a) => k.box('timber', x, yy, z, w, h, OUT * 2, { c, skip: ['-z'], ...(a ? { r: [0, 0, a] } : {}) });
  put(0, y, W + 0.06, T); put(0, y + H - T, W + 0.06, T); const wins = o.windows ?? Array.from({ length: n }, (_, i) => (n < 4 ? i % 2 === (n === 3 ? 1 : 0) || n === 2 : i % 2 === 1 || (i === 0 && r() < 0.25)));
  for (let i = 0; i <= n; i++) put(-W / 2 + i * b + (i === 0 ? T / 2 : i === n ? -T / 2 : 0), y + T, T, H - 2 * T);
  const sill = H * 0.36, wh = Math.min(1.25, H * 0.47);
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * b, open = b - T;
    if (wins[i]) { put(x, y + sill - T, open, T * 0.8); window_(k, x, y + sill, z, Math.min(open - 0.14, 1.1), wh, { timber: c, shutter: b > 1.25 ? o.shutter : null, flowers: r() < o.bloom ? o.flowers : null, lit: r() < 0.16, r }); if (r() < 0.6) { const a = Math.atan2(sill - T * 2, open); for (const s of [-1, 1]) put(x, y + T + (sill - T * 2) / 2 - T * 0.35, Math.hypot(open, sill - T * 2) * 0.96, T * 0.7, s * a); } } else {
      const h = H - 2 * T, end = i === 0 ? 1 : i === n - 1 ? -1 : 0; if (end || r() < 0.45) { const s = end || (r() < 0.5 ? 1 : -1), a = Math.atan2(h, open); put(x, y + T + h / 2 - T / 2, Math.hypot(open, h) * 0.95, T * 0.85, s * a); } else { put(x, y + H * 0.5, open, T * 0.85); if (r() < 0.5) put(x, y + T, T * 0.8, H * 0.5 - T); }
    }
  }
}

/**
 * Tiled roof over a W × D plan, ridge along x, walls ending at y. Slightly sagging, with a kick at the eaves.
 * Returns the ridge height.
 */
export function roof(k, W, D, y, o) {
  const rise = (D / 2) * o.pitch, over = o.over ?? 0.42, eave = o.eave ?? 0.5, nx = Math.max(4, Math.round(W / 1.4)), ns = 5, L = W + over * 2, sag = o.sag ?? 0.12, slope = Math.hypot(D / 2, rise), s = TILE.roof, r = o.r, wob = Array.from({ length: nx + 1 }, () => (r() - 0.5) * 0.05);
  const pt = (i, t, side, drop = 0) => { const u = i / nx, z = (D / 2) * (1 - t) + eave * Math.max(0, 1 - t * 3) * 0.95, yy = y + rise * t - eave * Math.max(0, 1 - t * 3) * o.pitch * 0.62 + 0.1 - sag * Math.sin(Math.PI * u) * (0.35 + 0.65 * t) + wob[i] * t; return [-L / 2 + L * u, yy - drop, side * z]; };
  for (const side of [1, -1]) for (let i = 0; i < nx; i++) for (let q = 0; q < ns; q++) {
    const t0 = q / ns, t1 = (q + 1) / ns, len = slope + eave, a = pt(i, t0, side), b = pt(i + 1, t0, side), c = pt(i + 1, t1, side), d = pt(i, t1, side), uv = (e, t) => [(side * (e / nx) * L) / s + o.seed * 0.37, (t * len) / s], sh = (t) => 0.86 + 0.16 * t;
    k.quad('roof', side > 0 ? [a, b, c, d] : [b, a, d, c], side > 0 ? [uv(i, t0), uv(i + 1, t0), uv(i + 1, t1), uv(i, t1)] : [uv(i + 1, t0), uv(i, t0), uv(i, t1), uv(i + 1, t1)], side > 0 ? [sh(t0), sh(t0), sh(t1), sh(t1)] : [sh(t0), sh(t0), sh(t1), sh(t1)], o.c);
    if (q < 2) { const e = [pt(i, t0, side, 0.13), pt(i + 1, t0, side, 0.13), pt(i + 1, t1, side, 0.13), pt(i, t1, side, 0.13)]; k.quad('planks', side > 0 ? [e[1], e[0], e[3], e[2]] : e, [[0, 0], [1, 0], [1, 1], [0, 1]], [0.5, 0.5, 0.4, 0.4], 0x9a8468); }
    if (q === 0) { const e0 = pt(i, 0, side, 0.13), e1 = pt(i + 1, 0, side, 0.13); k.quad('roof', side > 0 ? [e0, e1, b, a] : [e1, e0, a, b], [[0, 0], [0.5, 0], [0.5, 0.05], [0, 0.05]], [0.7, 0.7, 0.8, 0.8], o.c); }
  }
  for (const e of [0, nx]) for (const side of [1, -1]) for (let q = 0; q < ns; q++) { const a = pt(e, q / ns, side, 0.1), b = pt(e, (q + 1) / ns, side, 0.1), x = (e ? 1 : -1) * 0.03; k.beam('timber', [a[0] + x, a[1], a[2]], [b[0] + x, b[1], b[2]], 0.07, 0.26, { c: o.timber }); }
  { const e = eave * 0.72, low = 0.16; k.solid(0, y + 0.08 - e * o.pitch - low, 0, L, rise + e * o.pitch + low, D + 2 * e, [0, o.pitch]); } // what the hero runs on: the same slope, out to the eaves
  k.tube('roof', Array.from({ length: nx + 1 }, (_, i) => V.add(pt(i, 1, 1), [0, 0.01, 0])), Array(nx + 1).fill(0.13), 6, { c: o.c, sh: () => 0.95 });
  return y + rise;
}

/** Plaster gable triangle at x = side·W/2 under a roof with its ridge along x. */
function gable(k, W, D, y, o, side) {
  const rise = (D / 2) * o.pitch, s = TILE.plaster; k.at(0, 0, 0, side * Math.PI / 2, () => {
    const z = W / 2, h = D / 2, c = o.timber, a = Math.atan2(rise, h), put = (x, yy, w, hh, t) => k.box('timber', x, yy, z, w, hh, OUT * 2, { c, skip: ['-z'], ...(t ? { r: [0, 0, t] } : {}) });
    k.quad('plaster', [[-h, y, z], [h, y, z], [0, y + rise, z]], [[-h / s, 0], [h / s, 0], [0, rise / s]], [0.95, 0.95, 0.72], o.plaster); put(0, y, D, T); const win = D > 4.4; put(0, y + rise * 0.56, D * 0.42, T * 0.9); put(0, y + (win ? rise * 0.56 : T), T, rise * (win ? 0.36 : 0.86));
    if (win) { window_(k, 0, y + rise * 0.17, z, 0.85, rise * 0.31, { timber: c, lit: o.r() < 0.3, r: o.r }); for (const q of [-1, 1]) put(q * 0.62, y + T, T, rise * 0.56 - T); } for (const q of [-1, 1]) put(q * h * 0.56, y + rise * 0.15, rise * 0.34, T * 0.8, q * a * 0.62);
  });
}

/** Chimney from y0 to y1. */
export function chimney(k, x, z, y0, y1, w = 0.75) { k.solid(x, y0, z, w + 0.1, y1 - y0 + 0.2, w + 0.1); k.box('wall', x, y0, z, w, y1 - y0, w, { t: 0.9 }); k.smoke?.push(k.world([x, y1 + 0.6, z])); k.box('wall', x, y1, z, w + 0.2, 0.18, w + 0.2, { c: 0xffeedd }); for (const s of [-1, 1]) k.lathe('paint', x + s * w * 0.2, y1 + 0.18, z, [[0.12, 0], [0.1, 0.36], [0.13, 0.4], [0.09, 0.4]], 8, { c: 0xa8573c }); }

/**
 * Build a whole house in the current frame.
 * o: { w, d, floors, seed, r, plaster, timber, roofC, shutter, flowers, bloom, gableFront, pitch, h0, h, jetty, door, shop, dormers, chimney, ivy, back }
 */
export function house(k, o) {
  const r = o.r, h0 = o.h0 ?? 3.05, h = o.h ?? 2.75, j = o.jetty ?? 0.34, up = o.floors - 1, timber = o.timber, dw = 0.08; let y = h0, W = o.w, D = o.d;
  k.box('wall', 0, -(o.base ?? 0), 0, W, h0 + (o.base ?? 0), D, { b: 0.62, t: 0.9, c: o.stone ?? 0xffffff, skip: ['-y'] }); k.box('wall', 0, 0, 0, W + 0.16, 0.42, D + 0.16, { b: 0.55, t: 0.85, skip: ['-y'] }); k.solid(0, -(o.base ?? 0), 0, W, h0 + (o.base ?? 0), D);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) for (let i = 0; i < 6; i++) k.box('wall', sx * (W / 2 - 0.2), 0.42 + i * (h0 - 0.5) / 6, sz * (D / 2 - 0.2), i % 2 ? 0.5 : 0.62, (h0 - 0.5) / 6 - 0.02, i % 2 ? 0.62 : 0.5, { c: 0xfff3de, b: 0.85, t: 0.95, skip: ['-y', '+y'] }); // corner stones
  const dx = o.door ?? -W * 0.22; if (!o.back) { door(k, dx, D / 2, { c: o.doorC }); if (o.shop) shopfront(k, dx > 0 ? -W * 0.2 : W * 0.2, D / 2, W * 0.42, o); else for (const x of W > 7 ? [W * 0.12, W * 0.35] : [W * 0.24]) window_(k, dx > 0 ? -x : x, 1.05, D / 2, 0.95, 1.2, { timber, shutter: W > 7 ? null : o.shutter, flowers: r() < o.bloom ? o.flowers : null, lit: r() < 0.25, r }); }
  for (const s of [-1, 1]) k.at(0, 0, 0, s * Math.PI / 2, () => { if (D > 4) window_(k, D * 0.18 * s, 1.15, W / 2, 0.8, 1.05, { timber, r }); });
  for (let f = 0; f < up; f++) {
    const w0 = W, d0 = D; W += dw * 2; D += j * 2; k.box('plaster', 0, y, 0, W, h, D, { c: o.plaster, b: 0.98, t: 0.74, skip: ['-y', '+y'] }); k.box('planks', 0, y - 0.03, 0, W, 0.05, D, { c: 0x6d5a48, b: 0.55, skip: ['+y'] });
    for (const s of [-1, 1]) { const n = Math.round(w0 / 0.62); for (let i = 0; i <= n; i++) k.box('timber', -w0 / 2 + 0.1 + (i * (w0 - 0.2)) / n, y - 0.22, s * (d0 / 2 + j / 2 - 0.02), 0.13, 0.19, j + 0.1, { c: timber, b: 0.7, skip: ['+y'] }); for (const q of [-1, 1]) k.beam('timber', [q * (w0 / 2 - 0.12), y - 0.75, s * (d0 / 2 + 0.02)], [q * (w0 / 2 - 0.12), y - 0.14, s * (D / 2 - 0.05)], 0.14, 0.14, { c: timber }); }
    k.at(0, 0, 0, 0, () => facade(k, W, y, h, D / 2, o)); if (!o.back) { k.at(0, 0, 0, Math.PI, () => facade(k, W, y, h, D / 2, { ...o, bloom: 0 })); } for (const s of [-1, 1]) k.at(0, 0, 0, s * Math.PI / 2, () => facade(k, D, y, h, W / 2, { ...o, bloom: 0, shutter: null }));
    k.solid(0, y, 0, W, h, D); y += h;
  }
  const front = o.gableFront, rw = front ? D : W, rd = front ? W : D, turn = front ? Math.PI / 2 : 0, q = { ...o, c: o.roofC, over: 0.42 }; let top = y;
  k.at(0, 0, 0, turn, () => {
    for (const s of [-1, 1]) gable(k, rw, rd, y, q, s); top = roof(k, rw, rd, y, q); const rise = top - y;
    for (let i = 0; i < (o.dormers ?? 0); i++) for (const s of front ? [1, -1] : [1]) dormer(k, ((i + 0.5) / o.dormers - 0.5) * rw * 0.72, y + rise * 0.16, s * rd * 0.40, s, rise, rd, q);
    if (o.chimney) chimney(k, rw * (o.chimney > 0 ? 0.3 : -0.3), rd * 0.12, y + rise * 0.55, top + 0.95);
  });
  if (o.ivy) { const n = Math.round(o.ivy * 26); for (let i = 0; i < n; i++) { const t = i / n, yy = 0.4 + t * (h0 + h * 0.9); k.clump('leaf', o.w * 0.42 - r() * (1 - t) * 2.2, yy, D / 2 - (yy < h0 ? j * (up ? 1 : 0) : 0) + 0.06, 0.42, 0.42, 0.10, 6, 0.62, r); } }
  return { top, y, D, W };
}

/** Small window house on the roof slope. */
function dormer(k, x, y, z, s, rise, rd, o) {
  k.at(x, y, z, s > 0 ? 0 : Math.PI, () => {
    const w = 1.25, h = 1.0, d = Math.min(1.9, rd * 0.34); k.solid(0, 0, -d / 2, w, h, d); k.box('plaster', 0, 0, -d / 2, w, h, d, { c: o.plaster, t: 0.8, skip: ['-y', '+y', '-z'] }); window_(k, 0, 0.22, 0, 0.72, 0.68, { timber: o.timber, lit: o.r() < 0.3, r: o.r });
    for (const e of [-1, 1]) k.box('timber', e * (w / 2 - 0.05), 0, 0, 0.12, h, 0.1, { c: o.timber }); const g = 0.62; k.quad('plaster', [[-w / 2, h, 0], [w / 2, h, 0], [0, h + g, 0]], [[0, 0], [0.3, 0], [0.15, 0.15]], [0.9, 0.9, 0.7], o.plaster);
    k.at(0, 0, -d / 2, Math.PI / 2, () => roof(k, d, w, h, { ...o, pitch: g / (w / 2), over: 0.22, eave: 0.2, sag: 0.02 }));
  });
}

/** Wide shop window with a counter and a striped awning. */
function shopfront(k, x, z, w, o) {
  window_(k, x, 0.98, z, w, 1.35, { timber: o.timber, lit: true, r: o.r }); k.box('planks', x, 0.72, z + 0.3, w + 0.3, 0.09, 0.62, { c: 0xc2a584 }); for (const s of [-1, 1]) k.beam('timber', [x + s * w * 0.42, 0.25, z + 0.04], [x + s * w * 0.42, 0.7, z + 0.5], 0.08, 0.08, { c: o.timber }); k.solid(x, 0.72, z + 0.3, w + 0.3, 0.09, 0.62);
  awning(k, x, 2.75, z, w + 0.7, 1.25, o.awning ?? [0xa93f36, 0xf0e4cc]);
}

/** Striped cloth sloping out from a wall at height y. */
export function awning(k, x, y, z, w, d, cols) {
  const n = Math.max(6, Math.round(w / 0.32)), sw = w / n; for (let i = 0; i < n; i++) { const a = x - w / 2 + i * sw, b = a + sw, c = cols[i % 2], y1 = y - d * 0.42, m = y - d * 0.26; k.quad('cloth', [[a, m, z + d * 0.55], [b, m, z + d * 0.55], [b, y, z], [a, y, z]], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 0.9, 0.9], c); k.quad('cloth', [[a, y1, z + d], [b, y1, z + d], [b, m, z + d * 0.55], [a, m, z + d * 0.55]], [[0, 0], [1, 0], [1, 1], [0, 1]], null, c); const h = 0.2; k.quad('cloth', [[a, y1 - h * 0.7, z + d + 0.01], [(a + b) / 2, y1 - h, z + d + 0.01], [b, y1 - h * 0.7, z + d + 0.01], [b, y1, z + d], [a, y1, z + d]], [[0, 0], [0.5, 0], [1, 0], [1, 1], [0, 1]], null, c); }
  for (const s of [-1, 1]) k.beam('iron', [x + s * (w / 2 - 0.05), y - 0.75, z + 0.02], [x + s * (w / 2 - 0.05), y - d * 0.42, z + d - 0.04], 0.035, 0.035);
}
