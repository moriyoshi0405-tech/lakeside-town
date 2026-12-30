/**
 * Climbing, vaulting, the wire and the wing, on top of the plain walking in physics.js. No rendering dependency.
 * `body.mode` says what the hero is doing; while it is not 'walk', `body.face` is the direction to look in.
 */
import { boxTop, castBoxes, groundAt, pushOut, stepBody } from './physics.js';

/** Order matters: only the number travels between players. */
export const MODES = ['walk', 'climb', 'mantle', 'vault', 'wire', 'glide'];
const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); }, toward = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PROBES = [0.25, 0.7, 1.2, 1.7, 2.1, 2.5], HAND = 3;

/** True when a standing hero fits at (x, y, z). */
export function fits(boxes, x, y, z, cfg, r = 0.22) {
  for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) for (const b of boxes) if (b.min[1] < y + cfg.body.height - 0.05 && b.max[1] > y + 0.12) { const q = b.rot, X = x + dx, Z = z + dz, lx = q ? (X - q.x) * q.c - (Z - q.z) * q.s : X, lz = q ? (X - q.x) * q.s + (Z - q.z) * q.c : Z; if (lx > b.min[0] && lx < b.max[0] && lz > b.min[2] && lz < b.max[2] && boxTop(b, X, Z) > y + (b.roof ? 0.45 : 0.12)) return false; }
  return true;
}

export class Moves {
  /**
   * @param {object} cfg CONFIG
   * @param {{near:(x:number,z:number)=>object[], draft?:(x:number,y:number,z:number)=>number, limit?:(body:object)=>void}} world
   *   near: solid boxes around a point; draft: rising air in m/s; limit: keeps the body inside the world
   */
  constructor(cfg, world) { this.cfg = cfg; this.world = world; this.rest = 0; }
  /** Put the body back on its feet, e.g. after being carried out of the water. */
  reset(body) { body.mode = 'walk'; body.rope = null; body.act = null; }

  /**
   * Advance one step (dt up to about 1/60 s). `wish` is that of stepBody plus { sprint, wire, pull, aim }: wire pressed this step,
   * wire held, and the point it would reach ({ x, y, z, top }) or null. Returns what happened: '', 'jump', 'grab', 'vault', 'leap', 'wire', 'let', 'open', 'close'.
   */
  step(body, wish, dt) {
    if (!(dt > 0)) return ''; const boxes = this.world.near(body.x, body.z); body.mode ??= 'walk'; body.landed = 0; this.rest = Math.max(0, this.rest - dt); body.roll = Math.max(0, (body.roll ?? 0) - dt);
    const did = this[body.mode](body, boxes, wish, dt); this.world.limit?.(body); if (body.act) this.jam = 0; else this.free(body, boxes, dt); return did ?? '';
  }
  /** Wedged into a crack between two solids for a moment: up onto whatever is there. */
  free(body, boxes, dt) {
    let inside = false; for (const b of boxes) if (b.min[1] < body.y + 0.9 && b.max[1] > body.y + 0.9) { const q = b.rot, x = q ? (body.x - q.x) * q.c - (body.z - q.z) * q.s : body.x, z = q ? (body.x - q.x) * q.s + (body.z - q.z) * q.c : body.z; if (x > b.min[0] + 0.05 && x < b.max[0] - 0.05 && z > b.min[2] + 0.05 && z < b.max[2] - 0.05 && boxTop(b, body.x, body.z) > body.y + 0.9) { inside = true; break; } }
    this.jam = inside ? (this.jam ?? 0) + dt : 0; if (this.jam > 0.25) { this.jam = 0; body.y = groundAt(boxes, body.x, body.z, 0.05, 99); this.stand(body, 0, { x: 0, z: 0 }); body.rope = null; body.grounded = true; }
  }

  /** What the jump button would do now: 'jump', 'leap' (off a wall), 'open' or 'close' the wing. */
  hint(body) { if (body.mode === 'glide') return 'close'; if (body.mode === 'climb') return 'leap'; return body.mode === 'walk' && !body.grounded && body.air > this.cfg.jump.coyote && body.y - groundAt(this.world.near(body.x, body.z), body.x, body.z, 0.2, body.y + 0.1) > this.least(body) ? 'open' : 'jump'; }
  /** Least height above the ground at which the wing opens here. */
  least(body) { const c = this.cfg.moves.glide; return (this.world.draft?.(body.x, body.y, body.z) ?? 0) > 1 ? c.low : c.height; }

  // --- on foot and falling
  walk(body, boxes, wish, dt) {
    const c = this.cfg.moves, sp = Math.hypot(body.vx, body.vz), high = body.y - groundAt(boxes, body.x, body.z, 0.2, body.y + 0.1);
    if (wish.wire && wish.aim) return this.shoot(body, wish.aim);
    if (wish.jump && !body.grounded && body.air > this.cfg.jump.coyote && high > this.least(body)) return this.open(body, wish);
    const pushing = wish.speed > this.cfg.move.walk + 0.01; let to = wish; const before = { vx: body.vx, vz: body.vz };
    if (!body.grounded && sp > wish.speed && wish.speed > 0 && (wish.x * body.vx + wish.z * body.vz) / sp > 0.2) to = { ...wish, speed: sp - 1.2 * dt }; // steering in the air keeps the speed of a swing
    const fell = body.vy, jumped = stepBody(body, boxes, to, this.cfg, dt);
    if (body.landed > c.roll.from && sp > c.roll.speed && wish.speed > 0) { body.roll = c.roll.time; const k = Math.max(1, this.cfg.move.run / Math.max(0.1, Math.hypot(body.vx, body.vz))); body.vx *= k; body.vz *= k; }
    if (jumped) return 'jump'; if (!wish.speed) this.lean = 0; if (!wish.speed || this.rest > 0) return '';
    if (body.sliding && body.grounded && wish.jump) return this.cling(body, wish);
    // a wall in the way: hop over what is low, catch the edge of what is higher, climb the rest
    const w = this.wall(body, boxes, -wish.x, -wish.z, this.cfg.body.radius + 0.24); if (!w) return ''; const into = -(wish.x * w.nx + wish.z * w.nz); if (into < 0.7) return '';
    // at a run at once, from standing after a short push
    if (body.grounded) { if (!pushing || into < 0.8) return ''; if (Math.hypot(before.vx, before.vz) < 1.2 && (this.lean = (this.lean ?? 0) + dt) < 0.18) return ''; this.lean = 0; const top = groundAt(boxes, body.x - w.nx * (w.d + 0.08), body.z - w.nz * (w.d + 0.08), 0.1, body.y + c.climb.reach), h = top - body.y; return h > this.cfg.body.step && h <= c.vault.max ? this.hop(body, boxes, w, top, sp) : wish.sprint && w.high ? this.grab(body, w) : ''; } // straight at a wall at full speed: up it
    if (fell > c.climb.rise) return ''; const e = this.edge(body, boxes, w, 0.45); if (e && e.y - body.y <= c.climb.reach && e.y - body.y > 0.25) return this.pull(body, w, e);
    return w.high ? this.grab(body, w) : '';
  }
  /** The nearest wall in direction (-nx, -nz) within `reach`, or null: its outward direction, distance, and whether it goes on above the head. */
  wall(body, boxes, nx, nz, reach) {
    let best = null; const back = 0.3; for (const h of [0.55, 1.0, 1.5]) { const q = castBoxes(boxes, [body.x + nx * back, body.y + h, body.z + nz * back], [-nx, 0, -nz], reach + back); if (q && q.t > 0 && Math.abs(q.ny) < 0.5 && (!best || q.t < best.d + back)) best = { nx: q.nx, nz: q.nz, d: q.t - back }; }
    if (!best) return null; const l = Math.hypot(best.nx, best.nz); best.nx /= l; best.nz /= l; const up = castBoxes(boxes, [body.x + nx * back, body.y + 1.75, body.z + nz * back], [-nx, 0, -nz], reach + back + 0.35); best.high = !!up; return best;
  }
  /** The top of a wall, a little way in from its edge, if there is room to stand. */
  edge(body, boxes, w, inward) {
    for (const i of [inward, 0.12]) { const d = Math.max(0.2, w.d) + i, x = body.x - w.nx * d, z = body.z - w.nz * d, y = groundAt(boxes, x, z, 0.12, body.y + this.cfg.moves.climb.reach + 0.1); if (y > body.y + 0.2 && fits(boxes, x, y, z, this.cfg)) return { x, y, z }; } return null;
  }

  // --- over an edge
  carry(body, mode, to, dur, nx, nz, keep = 0) { body.mode = mode; body.act = { from: [body.x, body.y, body.z], to: [to.x, to.y, to.z], t: 0, dur, nx, nz, keep }; body.face = Math.atan2(-nx, -nz); body.vx = body.vy = body.vz = 0; body.grounded = false; body.rope = null; return mode === 'vault' ? 'vault' : 'grab'; }
  pull(body, w, e) { const h = e.y - body.y, c = this.cfg.moves.climb; return this.carry(body, 'mantle', e, h < 1 ? c.pull * 0.6 : c.pull, w.nx, w.nz); }
  /** Over a low obstacle: across it if it is thin, otherwise onto it. */
  hop(body, boxes, w, top, speed) {
    const c = this.cfg.moves.vault; for (const far of [1.15, 1.55]) { const d = Math.max(0.2, w.d) + far, x = body.x - w.nx * d, z = body.z - w.nz * d, g = groundAt(boxes, x, z, 0.25, top + 0.1); if (g < top - 0.3 && fits(boxes, x, Math.max(g, body.y), z, this.cfg)) { const y = Math.max(g, body.y - 0.05); this.carry(body, 'vault', { x, y, z }, c.time, w.nx, w.nz, Math.max(speed, this.cfg.move.run)); body.act.over = top; return 'vault'; } }
    const e = this.edge(body, boxes, w, 0.45); return e && e.y - body.y <= c.max ? this.carry(body, 'mantle', e, c.time, w.nx, w.nz, speed * 0.7) : '';
  }
  mantle(body, boxes, wish, dt) {
    const a = body.act, u = (a.t += dt) / a.dur, [x0, y0, z0] = a.from, [x1, y1, z1] = a.to, low = y1 - y0 < 1.1, k = low ? ease((u - 0.12) / 0.88) : ease((u - 0.42) / 0.58), h = low ? ease(u / 0.6) : ease(u / 0.68); body.x = x0 + (x1 - x0) * k; body.y = y0 + (y1 - y0) * h; body.z = z0 + (z1 - z0) * k;
    if (u >= 1) { this.stand(body, wish.speed ? Math.max(a.keep, Math.min(wish.speed, 2.6)) : 0, wish); body.y = y1; body.grounded = true; } return '';
  }
  vault(body, boxes, wish, dt) {
    const a = body.act, u = Math.min(1, (a.t += dt) / a.dur), [x0, y0, z0] = a.from, [x1, y1, z1] = a.to, top = a.over - 0.32; body.x = x0 + (x1 - x0) * u; body.z = z0 + (z1 - z0) * u; const m = Math.max(y0, y1, top); body.y = u < 0.45 ? y0 + (m - y0) * ease(u / 0.45) : m + (y1 - m) * ease((u - 0.45) / 0.55);
    if (u >= 1) { body.grounded = true; this.stand(body, a.keep, { x: -a.nx, z: -a.nz }); } return '';
  }
  stand(body, speed, dir) { body.mode = 'walk'; body.act = null; body.vx = dir.x * speed; body.vz = dir.z * speed; body.vy = 0; body.air = 0; }

  // --- up a wall
  grab(body, w) { body.mode = 'climb'; body.tilt = 0; body.wall = { nx: w.nx, nz: w.nz }; body.face = Math.atan2(-w.nx, -w.nz); body.vx = body.vy = body.vz = 0; body.grounded = false; body.rope = null; body.dash = 0; return 'grab'; }
  /** Hold on to ground that is too steep to walk. */
  cling(body, wish) { const [sx, sz] = this.world.near(body.x, body.z).land.slope(body.x, body.z), s = Math.hypot(sx, sz); if (wish.x * sx + wish.z * sz < 0.4 * s) return ''; this.grab(body, { nx: -sx / s, nz: -sz / s }); body.wall.land = true; return 'grab'; }
  climb(body, boxes, wish, dt) {
    const c = this.cfg.moves.climb, w = body.wall, { nx, nz } = w, tx = nz, tz = -nx, on = wish.speed > 0 ? 1 : 0, up = -(wish.x * nx + wish.z * nz) * on, side = (wish.x * tx + wish.z * tz) * on;
    if (wish.wire && wish.aim) return this.shoot(body, wish.aim);
    if (wish.jump) { if (up > 0.35 && !w.land) body.dash = c.dash; else return this.leap(body, side); } body.dash = Math.max(0, (body.dash ?? 0) - dt);
    const v = body.dash > 0 ? c.fast : c.speed * (wish.sprint ? 1.5 : 1); let dy = (body.dash > 0 ? 1 : Math.abs(up) > 0.2 ? up : 0) * v * dt, ds = (Math.abs(side) > 0.3 ? side : 0) * c.side * dt;
    if (w.land) return this.scramble(body, boxes, dy, ds, dt);
    // how far each part of the body is from the wall: 0.9 m further back, so that what sticks out is found as well
    const gap = PROBES.map((h, i) => { for (const back of i > HAND ? [c.under, 0.9, 0.35] : [0.9, 0.35]) { const q = castBoxes(boxes, [body.x + nx * back, body.y + h, body.z + nz * back], [-nx, 0, -nz], back + 1.3); if (!q) return 9; if (q.t > 0) return q.t - back; } return -9; }); // a narrow lane: the first try may start inside the house behind
    const body_ = Math.min(gap[0], gap[1], gap[2], gap[3]), over = Math.min(gap[4], gap[5]); if (Math.min(body_, over) > 1.2) { if (up > 0.2) { const e = this.edge(body, boxes, { nx, nz, d: 0.35 }, 0.4); if (e) return this.pull(body, { nx, nz }, e); } this.stand(body, 0, wish); this.rest = 0.25; return 'let'; }
    if (dy > 0 && gap[HAND] > body_ + 0.35 && over > body_ + 0.3) { const e = this.edge(body, boxes, { nx, nz, d: body_ }, 0.42); if (e) return this.pull(body, { nx, nz }, e); if (gap[HAND] > 1.2) dy = 0; }
    const want = c.gap, near = over > -5 && (dy > 0 || over > 0) ? Math.min(body_, over) : body_, off = near < -5 ? 0 : near - want, m = clamp(off, -c.out * dt, c.out * dt); body.x -= nx * m; body.z -= nz * m; if (dy > 0 && off < -0.12) dy = over < -0.3 || over < -5 ? 0 : dy * 0.45; // lean out past the eaves; under a gallery go hand over hand to its edge first
    if (ds) { const s = Math.sign(ds), free = !castBoxes(boxes, [body.x, body.y + 1, body.z], [tx * s, 0, tz * s], 0.42), hold = castBoxes(boxes, [body.x + tx * s * 0.25 + nx * 0.3, body.y + 1.2, body.z + tz * s * 0.25 + nz * 0.3], [-nx, 0, -nz], 1.3); if (free && hold) { body.x += tx * ds; body.z += tz * ds; } else ds = 0; }
    if (dy < 0) { const g = groundAt(boxes, body.x, body.z, 0.2, body.y + 0.1, 0.3); if (body.y + dy <= g + 0.02) { body.y = g; this.stand(body, 0, wish); body.grounded = true; this.rest = 0.3; return 'let'; } }
    body.y += dy; body.vx = body.vz = 0; pushOut(body, boxes, this.cfg); body.vy = dy / dt; body.vx = (tx * ds) / dt; body.vz = (tz * ds) / dt; const q = castBoxes(boxes, [body.x + nx * 0.4, body.y + 1.1, body.z + nz * 0.4], [-nx, 0, -nz], 1.4); if (q && q.t > 0 && Math.abs(q.ny) < 0.4) { const l = Math.hypot(q.nx, q.nz); if ((q.nx * nx + q.nz * nz) / l > 0.6) { w.nx = q.nx / l; w.nz = q.nz / l; body.face = Math.atan2(-w.nx, -w.nz); } } return '';
  }
  /** Climb a steep slope of the land itself. */
  scramble(body, boxes, dy, ds, dt) {
    const land = boxes.land, [sx, sz] = land.slope(body.x, body.z), s = Math.hypot(sx, sz); if (s < this.cfg.body.climb * 0.96) { this.stand(body, 0, { x: 0, z: 0 }); body.y = land.at(body.x, body.z); body.grounded = true; return 'let'; }
    body.tilt = Math.PI / 2 - Math.atan(s); const w = body.wall; w.nx = -sx / s; w.nz = -sz / s; body.face = Math.atan2(sx, sz); const k = dy / Math.hypot(1, s); body.x += (sx / s) * k + w.nz * ds; body.z += (sz / s) * k - w.nx * ds; pushOut(body, boxes, this.cfg); body.y = land.at(body.x, body.z); body.vy = dy / dt; if (dy < 0 && this.world.near(body.x, body.z).land.at(body.x + w.nx, body.z + w.nz) >= body.y - 0.4) { this.stand(body, 0, { x: 0, z: 0 }); body.grounded = true; return 'let'; } return '';
  }
  leap(body, side) { const c = this.cfg.moves.climb, { nx, nz } = body.wall; body.mode = 'walk'; body.vx = nx * c.leap + nz * side * 3; body.vz = nz * c.leap - nx * side * 3; body.vy = c.leapUp; body.air = 1; body.buffer = 0; body.face = Math.atan2(nx, nz); this.rest = 0.4; return 'leap'; }

  // --- the wire
  shoot(body, aim) {
    const w = this.cfg.moves.wire; body.mode = 'wire'; body.face = Math.atan2(aim.x - body.x, aim.z - body.z); body.rope = { x: aim.x, y: aim.y, z: aim.z, top: aim.top, t: 0, len: Math.hypot(aim.x - body.x, aim.y - body.y - w.hand, aim.z - body.z) }; if (body.grounded || body.vy < 0) body.vy = Math.max(body.vy, body.grounded ? w.hop : body.vy * 0.5); body.grounded = false; body.act = null; return 'wire';
  }
  wire(body, boxes, wish, dt) {
    const c = this.cfg.moves.wire, r = body.rope; r.t += dt; if (wish.jump || (!wish.pull && r.t > c.least)) return this.release(body, wish.jump ? c.jump : c.lift);
    body.vy -= c.gravity * dt; if (wish.speed) { body.vx += wish.x * c.steer * dt; body.vz += wish.z * c.steer * dt; }
    let dx = r.x - body.x, dy = r.y - body.y - c.hand, dz = r.z - body.z, d = Math.hypot(dx, dy, dz) || 1; if (r.t > c.fly) { r.len = Math.max(c.min, Math.min(r.len, d) - c.reel * dt); const a = c.pull * dt * Math.min(1, d / 6); body.vx += (dx / d) * a; body.vy += (dy / d) * a + Math.max(0, 1 - dy / d) * c.up * dt * (dy > 1 ? 1 : 0); body.vz += (dz / d) * a; }
    const s = Math.hypot(body.vx, body.vy, body.vz); if (s > c.max) { const k = c.max / s; body.vx *= k; body.vy *= k; body.vz *= k; }
    body.x += body.vx * dt; body.y += body.vy * dt; body.z += body.vz * dt; dx = r.x - body.x; dy = r.y - body.y - c.hand; dz = r.z - body.z; d = Math.hypot(dx, dy, dz) || 1;
    if (d > r.len) { const e = Math.min(d - r.len, 0.5), ux = dx / d, uy = dy / d, uz = dz / d, out = -(body.vx * ux + body.vy * uy + body.vz * uz), t = Math.min(e, (c.reel + 4) * dt); body.x += ux * t; body.y += uy * t; body.z += uz * t; if (out > 0) { body.vx += ux * out; body.vy += uy * out; body.vz += uz * out; } }
    this.bump(body, boxes); body.face = Math.hypot(body.vx, body.vz) > 1 ? Math.atan2(body.vx, body.vz) : body.face ?? 0;
    if (d < c.near && r.top) { const [x, y, z] = r.top; if (fits(boxes, x, y, z, this.cfg)) { const l = Math.hypot(body.x - x, body.z - z) || 1; return this.carry(body, 'mantle', { x, y, z }, 0.42, (body.x - x) / l, (body.z - z) / l, 2); } }
    if (wish.speed && this.rest <= 0) { const w = this.wall(body, boxes, -wish.x, -wish.z, this.cfg.body.radius + 0.24); if (w && -(wish.x * w.nx + wish.z * w.nz) > 0.7) { const e = this.edge(body, boxes, w, 0.45); if (e && e.y - body.y <= this.cfg.moves.climb.reach && e.y - body.y > 0.25) return this.pull(body, w, e); } }
    return '';
  }
  release(body, lift) { body.mode = 'walk'; body.rope = null; body.vy = Math.min(body.vy + lift, this.cfg.moves.wire.max); body.air = 1; body.buffer = 0; this.rest = 0.15; return 'let'; }

  // --- the wing
  open(body, wish) { const s = Math.hypot(body.vx, body.vz); body.mode = 'glide'; body.face = s > 1 ? Math.atan2(body.vx, body.vz) : wish.speed ? Math.atan2(wish.x, wish.z) : body.face ?? 0; body.bank = 0; body.pace = Math.max(s, 5); return 'open'; }
  glide(body, boxes, wish, dt) {
    const c = this.cfg.moves.glide; if (wish.wire && wish.aim) return this.shoot(body, wish.aim); if (wish.jump) { body.mode = 'walk'; body.air = 1; body.buffer = 0; return 'close'; }
    let want = c.speed, sink = c.sink, turn = 0; if (wish.speed) { const a = Math.atan2(wish.x, wish.z), d = Math.atan2(Math.sin(a - body.face), Math.cos(a - body.face)); turn = clamp(d * 2.2, -c.turn, c.turn); if (Math.abs(d) > 2.3) { want = c.slow; sink = c.sink * 1.15; } else if (wish.sprint) { want = c.dive; sink = c.diveSink; } }
    const air = this.world.draft?.(body.x, body.y, body.z) ?? 0; if (air > 0 && !wish.sprint) want = Math.min(want, c.soar); // slower in rising air, so that a circle fits inside it
    body.bank += (turn - body.bank) * (1 - Math.exp(-4 * dt)); body.face += body.bank * dt; body.pace = toward(body.pace, want, (body.pace > want ? (air > 0 ? 6 : 2.4) : 5) * dt);
    let vy = -sink + (air > 0 ? 0 : Math.max(0, body.pace - want) * 0.3); if (air > 0) vy = air; body.vy = toward(body.vy, vy, (body.vy < vy - 3 ? c.catch : 9) * dt); const px = body.x, pz = body.z; body.vx = Math.sin(body.face) * body.pace; body.vz = Math.cos(body.face) * body.pace;
    body.x += body.vx * dt; body.z += body.vz * dt; body.y += body.vy * dt; const hit = this.bump(body, boxes); body.pace = Math.min(body.pace, Math.max(1, Math.hypot(body.x - px, body.z - pz) / dt + 0.2));
    if (hit) { body.mode = 'walk'; body.grounded = true; body.vy = 0; body.air = 0; body.landed = 3; return 'close'; }
    if (wish.speed && this.rest <= 0) { const w = this.wall(body, boxes, -wish.x, -wish.z, this.cfg.body.radius + 0.24); if (w && -(wish.x * w.nx + wish.z * w.nz) > 0.7) { const e = this.edge(body, boxes, w, 0.45); if (e && e.y - body.y <= this.cfg.moves.climb.reach && e.y - body.y > 0.25) return this.pull(body, w, e); if (w.high) return this.grab(body, w); } }
    return '';
  }
  /** Keep a flying body out of walls, ceilings and the ground. Returns true on the ground. */
  bump(body, boxes) {
    body.grounded = false; pushOut(body, boxes, this.cfg); if (body.vy > 0) for (const b of boxes) if (b.min[1] >= body.y + 1.2 && b.min[1] < body.y + this.cfg.body.height) { const q = b.rot, lx = q ? (body.x - q.x) * q.c - (body.z - q.z) * q.s : body.x, lz = q ? (body.x - q.x) * q.s + (body.z - q.z) * q.c : body.z; if (lx > b.min[0] && lx < b.max[0] && lz > b.min[2] && lz < b.max[2]) { body.y = b.min[1] - this.cfg.body.height; body.vy = 0; } }
    const g = groundAt(boxes, body.x, body.z, 0.21, body.y + 0.3, 0.5); if (body.y <= g) { body.y = g; if (body.vy < 0) body.vy = 0; return true; } return false;
  }
}

/**
 * The hook the hero would shoot at: near the middle of the view, not too far, above the head, and in plain sight.
 * @param {{x:number,y:number,z:number,top:number[]|null}[]} list @param {object} body @param {number} yaw @param {number} pitch where the camera looks (pitch > 0 is down)
 * @param {(from:number[], dir:number[], max:number) => number} ray distance to the first obstacle @param {object} cfg CONFIG @param {object|null} last hook chosen before, kept on a near tie
 */
export function pickHook(list, body, yaw, pitch, ray, cfg, last = null) {
  const c = cfg.moves.wire, best = []; for (const h of list) {
    const dx = h.x - body.x, dy = h.y - body.y - 1.6, dz = h.z - body.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy); if (d > c.range || d < 5 || dy < c.low - 1.6) continue; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw))); if (a > c.angle && flat > 2) continue;
    const s = a + Math.abs(Math.atan2(dy, flat) + Math.min(0.1, pitch) - 0.45) * 0.4 + d * 0.006 - (h === last ? 0.1 : 0); if (best.length < 6 || s < best[best.length - 1].s) { best.push({ h, s, d, dx, dy, dz }); best.sort((p, q) => p.s - q.s); if (best.length > 6) best.pop(); }
  }
  for (const q of best) if (ray([body.x, body.y + 1.6, body.z], [q.dx / q.d, q.dy / q.d, q.dz / q.d], q.d) > q.d - 0.7) return q.h; return null;
}
