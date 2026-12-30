/** The giant flowering tree: trunk with buttress roots, arching limbs, and thousands of blossom cards. */
import { V, rand } from './kit.js';

/** @returns {{centre:number[], tips:number[][], boughs:number[][]}} canopy centre, the points that carry blossom, and strong points on the main limbs */
export function giantTree(k, o) {
  const r = rand(o.seed), S = o.scale ?? 1, tips = [], boughs = [], { add, mul, unit } = V, N = (a) => (r() - 0.5) * 2 * a;
  // trunk: lobed at the foot, slowly twisting
  const H = 10.5 * S, n = 15, path = Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [Math.sin(t * 2.6) * 0.75 * S, t * H - 0.5, Math.sin(t * 1.9 + 1) * 0.5 * S - 0.42 * S]; });
  k.tube('bark', path, (a, i) => { const t = i / (n - 1), foot = Math.exp(-t * 6.5), tw = a + t * 1.5; return S * (1.75 - 0.55 * t + 0.35 * t * t * t + foot * 1.5) * (1 + (0.07 + 0.24 * foot) * Math.sin(tw * 6 + 0.6) + 0.05 * Math.sin(tw * 13 + 2) + 0.03 * Math.sin(tw * 23)); }, 44, { sh: (i) => 0.62 + 0.38 * Math.min(1, i / 5) });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + N(0.25), L = (2.5 + r() * 1.7) * S, m = 9; k.tube('bark', Array.from({ length: m }, (_, q) => { const t = q / (m - 1), w = a + Math.sin(t * 4 + i) * 0.16; return [Math.cos(w) * (1.7 * S + L * t), (1 - t) ** 2.4 * 1.5 * S - 0.08 - t * 0.22 + Math.sin(t * 9 + i) * 0.05, Math.sin(w) * (1.7 * S + L * t)]; }), Array.from({ length: m }, (_, q) => S * (0.52 * (1 - q / (m - 1)) ** 0.8 + 0.07)), 9, { sh: () => 0.78 }); }
  const top = path[n - 1];
  // the crown is a lumpy dome: limbs stay under it, and the gaps between their tips are filled
  const lump = (x, z) => 1.1 * Math.sin(x * 0.42 + 1) * Math.cos(z * 0.38) + 0.7 * Math.sin(x * 0.8 + z * 0.65), dome = (x, z) => top[1] + 11.5 * S * Math.sqrt(Math.max(0, 1 - ((x - top[0]) ** 2 + (z - top[2]) ** 2) / (20 * S) ** 2)) - 1.2 + lump(x, z);
  /** Curved limb that leaves along `d` and bends toward `bend`. */
  const cap = (p) => { const dx = p[0] - top[0], dz = p[2] - top[2], q = Math.hypot(dx, dz), f = Math.min(1, (18.6 * S) / q), x = top[0] + dx * f, z = top[2] + dz * f; return [x, Math.max(9.3 * S, Math.min(p[1], dome(x, z) - 0.7)), z]; }, limb = (from, d, len, r0, r1, bend, seg, m) => { let p = from, u = unit(d); const pts = [p], step = len / m; for (let i = 0; i < m; i++) { u = unit(add(u, add(mul(bend, 1.1 / m), [N(0.17), N(0.12), N(0.17)]))); p = cap(add(p, mul(u, step))); pts.push(p); } if (seg > 4 || Math.hypot(from[0] - top[0], from[2] - top[2]) < 14 * S) k.tube('bark', pts, pts.map((_, i) => r0 + (r1 - r0) * (i / m) ** 0.75), seg, { sh: (i) => 0.8 - 0.25 * (i / m) }); return pts; };
  const limbs = 9;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * 6.283 + N(0.3), lead = i % 3 === 0, from = add(path[lead ? n - 1 : n - 2 - (i % 2)], [0, -0.35 * S, 0]), len = (lead ? 12.5 : 15.5) * S * (0.9 + r() * 0.2), d = [Math.cos(a), lead ? 1.35 : 0.62, Math.sin(a)], main = limb(from, d, len, (lead ? 0.78 : 0.72) * S, 0.2 * S, [Math.cos(a) * 0.5, lead ? 0.1 : 0.02, Math.sin(a) * 0.5], 12, 9); boughs.push(main[4], main[7]);
    for (let q = 2; q < main.length; q++) for (const side of q === main.length - 1 ? [0, 1, -1] : [1, -1]) {
      const u = unit(V.sub(main[q], main[q - 1])), sd = unit(V.cross(u, [0, 1, 0])), t = q / (main.length - 1), dir = add(add(mul(u, 0.7), mul(sd, side * (0.9 + r() * 0.4))), [0, 0.25 + r() * 0.5, 0]), L = (6.6 - 2.6 * t) * S * (0.8 + r() * 0.4), sub = limb(main[q], dir, L, (0.26 - 0.12 * t) * S, 0.05 * S, [0, side ? -0.05 : 0.2, 0], 7, 5);
      for (let e = 2; e < sub.length; e++) { tips.push(sub[e]); if (e > 2) { const w = unit([N(1), 0.3 + N(0.6), N(1)]), l = (1.6 + r() * 1.7) * S, z = limb(sub[e], w, l, 0.06 * S, 0.02 * S, [0, -0.1, 0], 4, 2); tips.push(z[2]); } }
    }
  }
  for (let i = 0; i < 420; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 420) * 19.2 * S, x = top[0] + Math.cos(a) * q + N(0.5), z = top[2] + Math.sin(a) * q + N(0.5); tips.push([x, dome(x, z) - r() * 0.9, z]); }
  return { centre: add(top, [0, 3.2 * S, 0]), tips, boughs };
}

/** Hang blossom on the tips. `density` scales the number of cards; fewer cards are made larger. */
export function blossom(k, tree, o) {
  const r = rand(o.seed), g = k.part('blossom'), per = 8 * o.density, size = 1.72 / Math.sqrt(o.density) ** 0.75, c0 = tree.centre; let n = 0;
  for (const t of tree.tips) for (let i = 0; i < per; i++) {
    const p = V.add(t, [(r() - 0.5) * 2.9, (r() - 0.45) * 2.3, (r() - 0.5) * 2.9]), out = V.unit([p[0] - c0[0], (p[1] - c0[1]) * 1.5 + 1.5, p[2] - c0[2]]), far = Math.min(1, Math.hypot(p[0] - c0[0], (p[1] - c0[1]) * 1.6, p[2] - c0[2]) / 15), local = V.unit(V.sub(p, t)), nn = V.unit([out[0] + local[0] * 0.8, out[1] + local[1] * 0.8, out[2] + local[2] * 0.8]), low = Math.max(0, Math.min(1, (p[1] - c0[1] + 6) / 12)), k1 = (0.72 + 0.28 * far) * (0.84 + 0.16 * low) * (0.94 + r() * 0.12), pink = r(), c = [1, 0.70 + 0.24 * pink - 0.08 * (1 - far), 0.77 + 0.19 * pink - 0.06 * (1 - far)];
    k.card(g, p, V.unit([nn[0] + (r() - 0.5) * 1.6, nn[1] + (r() - 0.5) * 1.6, nn[2] + (r() - 0.5) * 1.6]), nn, size * (0.75 + r() * 0.55) * (far > 0.92 ? 0.8 : 1), r, c, k1); n++;
  }
  return n;
}
