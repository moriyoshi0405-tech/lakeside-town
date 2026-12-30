/** Where the wire can hook on, where the air rises, where the flower lights float, and the race courses. No rendering dependency. */
import { groundAt } from '../physics.js';
import { PLACES, rim, WATER } from './land.js';

/** Columns of rising air: centre, radius, the height they carry to, and speed in m/s. */
export const DRAFTS = [
  { x: 0, z: -66, r: 9, top: 42, v: 7 }, { x: -8, z: -160, r: 10, top: 58, v: 8 }, { x: -100, z: -112, r: 8.5, top: 56, v: 7.5 }, { x: 97, z: -100, r: 9, top: 58, v: 7.5 }, { x: -158, z: -76, r: 9.5, top: 48, v: 8 }, { x: 119, z: 66, r: 9, top: 46, v: 7.5 },
  { x: 46, z: -68, r: 9, top: 46, v: 7 }, { x: 6, z: 80, r: 9, top: 40, v: 7.5 }, { x: 60, z: 16, r: 9, top: 48, v: 7 }, { x: -62, z: -40, r: 9, top: 48, v: 7 },
];
/** Speed of the rising air at a point; 0 outside. It fades near the top, so the hero hangs there instead of bouncing. */
export function draftAt(x, y, z) { for (const d of DRAFTS) { const q = Math.hypot(x - d.x, z - d.z); if (q < d.r && y < d.top) return d.v * Math.min(1, (d.top - y) / 5) * (1 - 0.5 * (q / d.r) ** 4); } return 0; }

/** Keep a flying body inside the valley: the wind turns it back at the rim, over the far lake and at great height. */
export function keepInside(b) {
  const e = rim(b.x, b.z); if (e > 1.07) { const k = 1.07 / e; b.x *= k; if (b.z < -50) b.z = -50 + (b.z + 50) * k; if (b.mode === 'glide') b.face += 0.05; } if (b.z > 118) b.z = 118; if (b.y > 84) { b.y = 84; if (b.vy > 0) b.vy = 0; }
}

/** Points the wire can reach: roof ridges, tower and wall tops, high trunks and the boughs of the giant tree. `top` is where the hero can be put on top, or null; `quiet` ones carry no flower light. */
export function hooks(town) {
  const { boxes } = town.kit, out = [], at = (b, x, z) => { const q = b.rot; return q ? [q.x + x * q.c + z * q.s, q.z - x * q.s + z * q.c] : [x, z]; }, add = (x, y, z, top, quiet) => { if (rim(x, z) < 1.05) out.push({ x, y, z, top: top ? [x, y, z] : null, quiet: !!quiet }); };
  for (const b of boxes) {
    const w = b.max[0] - b.min[0], d = b.max[2] - b.min[2], cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, y = b.max[1], [mx, mz] = at(b, cx, cz), near = town.grid.near(mx, mz), low = near.land.at(mx, mz); if (y - Math.max(low, -2) < 4.2) continue;
    if (b.roof) { if (w * d < 9) continue; const along = b.roof.px ? 2 : 0, len = along ? d : w, n = Math.max(1, Math.round(len / 4)); for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * (len - 0.8), [x, z] = b.roof.px && b.roof.pz ? [mx, mz] : at(b, along ? cx : cx + t, along ? cz + t : cz); if (groundAt(town.grid.near(x, z), x, z, 0.1, 99) <= y + 0.1) add(x, y + 0.05, z, true); }
      if (!(b.roof.px && b.roof.pz)) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const t = (i / 2 - 0.5) * (len - 2.4), half = (along ? w : d) / 2, p = b.roof.px || b.roof.pz, [x, z] = at(b, along ? cx + s * half : cx + t, along ? cz + t : cz + s * half), [u, v] = at(b, along ? cx + s * (half - 0.7) : cx + t, along ? cz + t : cz + s * (half - 0.7)), e = y - p * half, up = y - p * (half - 0.7); if (e - Math.max(low, -2) > 3 && groundAt(town.grid.near(u, v), u, v, 0.1, 99) <= up + 0.2 && groundAt(town.grid.near(x, z), x, z, 0.1, 99) <= e + 0.3) { add(x, e, z, false); if (out.length && out[out.length - 1].x === x) out[out.length - 1].top = [u, up, v]; } } continue; }
    if (Math.max(w, d) < 1.4) { if (b.max[1] - b.min[1] > 5) add(mx, b.min[1] + (y - b.min[1]) * 0.86, mz, false); continue; } // a trunk: hook on below the crown's tip
    for (const [ex, ez] of w * d < 5 ? [[0, 0]] : [[w / 2 - 0.35, 0], [0.35 - w / 2, 0], [0, d / 2 - 0.35], [0, 0.35 - d / 2]]) { const [x, z] = at(b, cx + ex, cz + ez); if (groundAt(town.grid.near(x, z), x, z, 0.1, 99) <= y + 0.05) add(x, y + 0.05, z, true, b.quiet); }
  }
  for (const p of town.perches) add(p[0], p[1] + 0.05, p[2], true, true); for (const p of town.tree.boughs) add(p[0], p[1], p[2], false); const kept = []; for (const h of out) if (!kept.some((q) => Math.abs(q.x - h.x) < 1.6 && Math.abs(q.z - h.z) < 1.6 && Math.abs(q.y - h.y) < 1.6)) kept.push(h); return kept;
}

/** Race courses; in the air the rings stand beside the rising air, not in it, so that circling up never passes one by chance. A ring is [x, y, z]; y null means `lift` above whatever is there. `r`: ring radius. */
export const COURSES = [
  { id: 'roofs', name: '屋根わたり', r: 2.6, lift: 1.3, rings: [[10, null, -11], [19.4, null, -11.8], [19, null, 1.4], [19.7, null, 10.2], [16.1, null, 19.9], [3.2, 9, 20], [-19.4, null, 18], [-19.6, null, 4.8], [-23.5, null, -8.2], [-5.9, null, -20.6], [5.9, null, -20.6]] },
  { id: 'wind', name: '谷の風', r: 6, lift: 1.3, rings: [[-26.9, null, 35.1], [-46, 19, -4], [-76, 40, -66], [-80, 48, -123], [-50, 42, -140], [12, 50, -150], [44, 43, -132], [80, 37, -112], [28, 32, -54], [0, 18, -26]] },
  { id: 'cape', name: '岬への道', r: 3.2, lift: 1.4, rings: [[34, null, 40], [46, null, 40.4], [60, null, 31], [75, null, 21.1], [100, null, 23.6], [119, null, 26], [126, null, 50], [128.5, null, 60]] },
];
/** Highest surface at a point: a roof, a tower or the ground. */
export const topOf = (town, x, z) => groundAt(town.grid.near(x, z), x, z, 0.15, 99);
/** The courses with every height filled in. */
export function courses(town) { return COURSES.map((c) => ({ ...c, rings: c.rings.map(([x, y, z]) => [x, y ?? topOf(town, x, z) + c.lift, z]) })); }

/** Where the flower lights float: on high places well apart from each other, in the rising air, and at the known places on the ground. */
export function lights(town, count) {
  const out = [], far = (x, y, z, d) => out.every((p) => Math.hypot(p[0] - x, (p[1] - y) * 0.7, p[2] - z) > d), rise = (h) => h.y - town.land.at(h.x, h.z), tops = hooks(town).filter((h) => h.top && !h.quiet && rise(h) > 6).sort((a, b) => rise(b) - rise(a) || a.x - b.x || a.z - b.z);
  for (const d of DRAFTS) out.push([d.x, d.top - 7, d.z]); for (const p of PLACES) for (const [a, b] of [[3, 2], [-6, 3], [5, -7], [-9, -8]]) { const x = p.x + a, z = p.z + b, y = topOf(town, x, z); if (y > WATER + 0.3 && y < town.land.at(x, z) + 1.2 && far(x, y, z, 9)) { out.push([x, y + 1.2, z]); break; } }
  for (const apart of [24, 17, 12, 9]) for (const h of tops) if (out.length < count && far(h.x, h.y + 1.2, h.z, apart)) out.push([h.x, h.y + 1.2, h.z]); return out.slice(0, count);
}
