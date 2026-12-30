/**
 * Character movement against upright boxes, square to the world or turned. No rendering dependency, so it also runs in tests and on a server.
 * A box is { min: [x, y, z], max: [x, y, z] }, plus `rot` when made by turned(). The ground is y = 0 unless the list has a `floor`;
 * a list may also carry `land` ({ at(x, z), slope(x, z) }), rolling ground that the body walks on and slides down where it is too steep.
 * A box with `roof` ({ px, pz }) has a sloped top: it falls away from the middle of the box by px and pz per metre along each axis,
 * so one of them alone makes a gable roof and both together a pyramid.
 */

/** Create a character body standing at (x, y, z). */
export function createBody(x = 0, y = 0, z = 0) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true, air: 0, buffer: 0, fall: 0, landed: 0 };
}

const toLocal = (b, x, z) => { const q = b.rot; if (!q) return [x, z]; const dx = x - q.x, dz = z - q.z; return [dx * q.c - dz * q.s, dx * q.s + dz * q.c]; };
const overlapsXZ = (b, wx, wz, r) => {
  const [x, z] = toLocal(b, wx, wz);
  const dx = x - Math.max(b.min[0], Math.min(x, b.max[0]));
  const dz = z - Math.max(b.min[2], Math.min(z, b.max[2]));
  return dx * dx + dz * dz < r * r;
};

/** Height of a box's upper surface at a point given in the box's own axes. */
function topAt(b, x, z) { const q = b.roof; if (!q) return b.max[1]; const cx = Math.max(b.min[0], Math.min(x, b.max[0])), cz = Math.max(b.min[2], Math.min(z, b.max[2])); return b.max[1] - Math.max(q.px * Math.abs(cx - (b.min[0] + b.max[0]) / 2), q.pz * Math.abs(cz - (b.min[2] + b.max[2]) / 2)); }
/** Height of a box's upper surface above or below a point in the world. */
export function boxTop(b, x, z) { return b.roof ? topAt(b, ...toLocal(b, x, z)) : b.max[1]; }

/** Place a box at an angle: `min`/`max` become coordinates in a frame centred on (x, z) and turned by `yaw`. */
export function turned(box, x, z, yaw) { return { ...box, rot: { x, z, c: Math.cos(yaw), s: Math.sin(yaw) } }; }

/** Highest surface under the body that is no higher than `limit` (sloped roofs: `limit + lift`). `boxes.floor` is the ground everywhere else (0 if unset). */
export function groundAt(boxes, x, z, r, limit, lift = 0) {
  let g = boxes.floor ?? 0; if (boxes.land) g = Math.max(g, boxes.land.at(x, z));
  for (const b of boxes) {
    if (b.max[1] <= g || b.min[1] > limit + lift || (!b.roof && b.max[1] > limit) || !overlapsXZ(b, x, z, r)) continue;
    const t = boxTop(b, x, z); if (t > g && t <= (b.roof ? limit + lift : limit)) g = t;
  }
  return g;
}

/** Boxes sorted into squares, so that each step only looks at what is close by. */
export class BoxGrid {
  /** @param {object[]} boxes with optional `floor` and `land` @param {number} reach how far around a point `near` must be complete */
  constructor(boxes, reach = 11, cell = 14) {
    this.all = boxes; this.cell = cell; this.map = new Map(); this.none = Object.assign([], { floor: boxes.floor, land: boxes.land });
    for (const b of boxes) {
      let [x0, , z0] = b.min, [x1, , z1] = b.max; if (b.rot) { const q = b.rot, X = [], Z = []; for (const x of [x0, x1]) for (const z of [z0, z1]) { X.push(q.x + x * q.c + z * q.s); Z.push(q.z - x * q.s + z * q.c); } x0 = Math.min(...X); x1 = Math.max(...X); z0 = Math.min(...Z); z1 = Math.max(...Z); }
      for (let i = Math.floor((x0 - reach) / cell); i <= Math.floor((x1 + reach) / cell); i++) for (let j = Math.floor((z0 - reach) / cell); j <= Math.floor((z1 + reach) / cell); j++) { const k = i * 4096 + j; let l = this.map.get(k); if (!l) this.map.set(k, (l = Object.assign([], { floor: boxes.floor, land: boxes.land }))); l.push(b); }
    }
  }
  /** Every box within `reach` of (x, z), with the same floor and land. */
  near(x, z) { return this.map.get(Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell)) ?? this.none; }
}

/** Ground too steep to walk: stop the climb, and slide back down. */
function steep(body, land, cfg, dt) {
  const h = land.at(body.x, body.z); if (body.y > h + 0.05) return false;
  const [sx, sz] = land.slope(body.x, body.z), s = Math.hypot(sx, sz); if (s <= cfg.body.climb) return false;
  const ux = sx / s, uz = sz / s, up = body.vx * ux + body.vz * uz; if (up > 0) { body.vx -= up * ux; body.vz -= up * uz; }
  const back = Math.min(0.5, Math.max(0, h - body.y) / s) + cfg.body.slide * dt; body.x -= ux * back; body.z -= uz * back; return true;
}

/** Move the body out of anything it has run into, and take away the speed that went into it. */
export function pushOut(body, boxes, cfg) {
  const r = cfg.body.radius;
  const step = body.grounded ? cfg.body.step : 0.08;
  for (let pass = 0; pass < 3; pass++) {
    let hit = false;
    for (const b of boxes) {
      if (b.max[1] <= body.y + step || b.min[1] >= body.y + cfg.body.height) continue;
      const [px, pz] = toLocal(b, body.x, body.z); if (b.roof && topAt(b, px, pz) <= body.y + cfg.body.step) continue;
      if (!body.grounded && b.min[1] > body.y + cfg.body.height * 0.6 && px > b.min[0] && px < b.max[0] && pz > b.min[2] && pz < b.max[2]) { body.y = b.min[1] - cfg.body.height; body.vy = Math.min(0, body.vy); continue; } // head in a low ceiling: down, not sideways
      const cx = Math.max(b.min[0], Math.min(px, b.max[0]));
      const cz = Math.max(b.min[2], Math.min(pz, b.max[2]));
      let dx = px - cx, dz = pz - cz;
      let d = Math.hypot(dx, dz);
      if (d >= r) continue;
      let push = r - d; if (b.roof && d < 1e-6 && topAt(b, px, pz) - body.y < Math.max(1.2, Math.min(px - b.min[0], b.max[0] - px, pz - b.min[2], b.max[2] - pz) + r)) { body.y = topAt(b, px, pz); body.vy = Math.max(0, body.vy); continue; } // sank into a slope: back onto it
      if (d < 1e-6) { // centre is inside: leave by the nearest side
        const s = [px - b.min[0], b.max[0] - px, pz - b.min[2], b.max[2] - pz];
        const i = s.indexOf(Math.min(...s));
        [dx, dz] = [[-1, 0], [1, 0], [0, -1], [0, 1]][i]; d = 1; push = s[i] + r;
      }
      dx /= d; dz /= d;
      if (b.rot) [dx, dz] = [dx * b.rot.c + dz * b.rot.s, -dx * b.rot.s + dz * b.rot.c]; // back to world axes
      body.x += dx * push; body.z += dz * push; hit = true;
      const into = body.vx * dx + body.vz * dz;
      if (into < 0) { body.vx -= into * dx; body.vz -= into * dz; }
    }
    if (!hit) break;
  }
}

/**
 * Advance one step (dt up to about 1/60 s).
 * `wish` is { x, z, speed, jump, hold }: a unit direction, the target speed, jump pressed this step, jump held.
 */
export function stepBody(body, boxes, wish, cfg, dt) {
  if (!(dt > 0)) return false; // a frame can report no or negative time; never let it refill the jump buffer
  const { move, jump } = cfg;
  const tx = wish.x * wish.speed, tz = wish.z * wish.speed;
  const rate = (body.grounded ? (wish.speed > 0 ? move.accel : move.brake) : move.airAccel) * dt;
  const ex = tx - body.vx, ez = tz - body.vz, e = Math.hypot(ex, ez);
  if (e > 0 && (body.grounded || wish.speed > 0)) { const k = Math.min(1, rate / e); body.vx += ex * k; body.vz += ez * k; }

  body.landed = 0;
  body.air = body.grounded ? 0 : body.air + dt;
  body.buffer = wish.jump ? jump.buffer : Math.max(0, body.buffer - dt);
  let jumped = false;
  if (body.buffer > 0 && !body.sliding && (body.grounded || (body.air < jump.coyote && body.vy <= 0))) {
    body.vy = jump.speed; body.grounded = false; body.air = jump.coyote; body.buffer = 0; jumped = true;
  }

  body.x += body.vx * dt; body.z += body.vz * dt;
  body.sliding = boxes.land ? steep(body, boxes.land, cfg, dt) : false;
  pushOut(body, boxes, cfg);

  const wasGrounded = body.grounded;
  if (body.grounded) {
    const g = groundAt(boxes, body.x, body.z, cfg.body.radius * 0.7, body.y + cfg.body.step);
    if (body.y - g <= cfg.body.snap) { body.y = g; body.vy = 0; } else body.grounded = false;
  }
  if (!body.grounded) {
    const g0 = jump.gravity * (body.vy > 0 && !wish.hold ? 1 / jump.cut : 1);
    body.vy -= g0 * dt;
    const next = body.y + body.vy * dt;
    if (body.vy > 0) {
      for (const b of boxes) if (b.min[1] >= body.y + cfg.body.height - 0.01 && b.min[1] < next + cfg.body.height && overlapsXZ(b, body.x, body.z, cfg.body.radius * 0.7)) body.vy = 0;
      if (body.vy > 0) body.y = next;
    } else {
      const g = groundAt(boxes, body.x, body.z, cfg.body.radius * 0.7, body.y + 0.08, cfg.body.step);
      if (next <= g) { body.landed = wasGrounded ? 0 : -body.vy; body.y = g; body.vy = 0; body.grounded = true; } else body.y = next;
    }
  }
  return jumped;
}

/**
 * First box along a ray (unit direction), or null. The result is reused by the next call: { t, box, nx, ny, nz }, with the
 * outward direction of the face that was hit (0, 0, 0 when the ray starts inside).
 */
export function castBoxes(boxes, from, dir, max) {
  let best = max, box = null, face = -1, sign = 0;
  for (const b of boxes) {
    let o = from, d = dir;
    if (b.rot) { const [x, z] = toLocal(b, from[0], from[2]), q = b.rot; o = [x, from[1], z]; d = [dir[0] * q.c - dir[2] * q.s, dir[1], dir[0] * q.s + dir[2] * q.c]; }
    let t0 = 0, t1 = best, f = -1, g = 0;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < b.min[i] || o[i] > b.max[i]) t1 = -1; continue; }
      const a = (b.min[i] - o[i]) / d[i], c = (b.max[i] - o[i]) / d[i], n = Math.min(a, c);
      if (n > t0) { t0 = n; f = i; g = d[i] > 0 ? -1 : 1; } t1 = Math.min(t1, Math.max(a, c));
    }
    if (b.roof) for (let i = 0; i < 4 && t0 <= t1; i++) { // the two or four slopes: y + p·|distance from the middle| ≤ top
      const k = i < 2 ? 0 : 2, p = i < 2 ? b.roof.px : b.roof.pz, s = i % 2 ? 1 : -1; if (!p) continue; const m = (b.min[k] + b.max[k]) / 2, h = b.max[1] - o[1] - p * s * (o[k] - m), v = d[1] + p * s * d[k];
      if (Math.abs(v) < 1e-9) { if (h < 0) t1 = -1; } else if (v > 0) t1 = Math.min(t1, h / v); else if (h / v > t0) { t0 = h / v; f = 3 + i; g = 1; }
    }
    if (t0 <= t1 && t0 < best) { best = t0; box = b; face = f; sign = g; }
  }
  if (!box) return null; const n = [0, 0, 0];
  if (face >= 3) { const k = face < 5 ? 0 : 2, p = k ? box.roof.pz : box.roof.px, l = Math.hypot(1, p); n[1] = 1 / l; n[k] = ((face - 3) % 2 ? p : -p) / l; } else if (face >= 0) n[face] = sign;
  const q = box.rot, H = castBoxes.hit; H.t = best; H.box = box; H.ny = n[1]; H.nx = q ? n[0] * q.c + n[2] * q.s : n[0]; H.nz = q ? -n[0] * q.s + n[2] * q.c : n[2]; return H;
}
castBoxes.hit = {};
/** Distance along a ray (unit direction) to the first box, or `max`. */
export function rayBoxes(boxes, from, dir, max) { return castBoxes(boxes, from, dir, max)?.t ?? max; }
/** Distance along a long ray to the first box or to the ground, or `max`. Looks only at the squares it passes. */
export function rayGrid(grid, from, dir, max) {
  const land = grid.all.land; for (let a = 0; a < max; a += 16) { const m = Math.min(max, a + 16), c = (a + m) / 2, o = [from[0] + dir[0] * a, from[1] + dir[1] * a, from[2] + dir[2] * a], t = rayBoxes(grid.near(from[0] + dir[0] * c, from[2] + dir[2] * c), o, dir, m - a); if (t < m - a) return a + t; if (land) for (let q = a; q < m; q += 2) if (from[1] + dir[1] * q < land.at(from[0] + dir[0] * q, from[2] + dir[2] * q)) return q; }
  return max;
}
