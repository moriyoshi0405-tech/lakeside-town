/** Collecting the flower lights and racing through the rings. No rendering dependency; progress is kept in `store` (localStorage in the game). */
const KEY = 'lakeside.goals.1', id = (p) => p.map((v) => Math.round(v)).join(',');
/** Closest distance from point `p` to the way from `a` to `b`, so that nothing is missed at high speed. */
export function passes(a, b, p) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = dx * dx + dy * dy + dz * dz, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / l)) : 0; return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1], a[2] + dz * t - p[2]); }
/** 75.42 → '1分15.4秒' */
export const clock = (s) => { const d = Math.floor(s * 10 + 1e-6) / 10, m = Math.floor(d / 60); return m ? `${m}分${(d - m * 60).toFixed(1).padStart(4, '0')}秒` : `${d.toFixed(1)}秒`; };

export class Goals {
  /** @param {object} cfg CONFIG.goals @param {number[][]} lights @param {{id:string,name:string,r:number,rings:number[][]}[]} courses @param {{getItem:Function,setItem:Function}|null} store */
  constructor(cfg, lights, courses, store) {
    this.cfg = cfg; this.lights = lights; this.courses = courses; this.store = store; this.got = new Set(); this.best = {}; this.race = null; this.last = null; this.away = true;
    let d = null; try { d = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* unreadable or blocked: start afresh */ } const known = new Set(lights.map(id));
    if (Array.isArray(d?.got)) for (const k of d.got) if (known.has(k)) this.got.add(k); for (const c of courses) { const t = d?.best?.[c.id]; if (Number.isFinite(t) && t > 0) this.best[c.id] = t; }
  }
  save() { try { this.store?.setItem(KEY, JSON.stringify({ got: [...this.got], best: this.best })); } catch { /* private browsing: play on without saving */ } }
  has(i) { return this.got.has(id(this.lights[i])); }
  /** Rewards reached so far. */
  get rewards() { return this.cfg.rewards.filter((r) => this.got.size >= Math.min(r.at, this.lights.length)); }
  /** Give up the race. */
  stop() { if (!this.race) return false; this.race = null; this.away = false; return true; }
  /**
   * @param {number} dt @param {{x:number,y:number,z:number}} b the hero's feet
   * @returns {{type:string}[]} light {i, n, total, reward}, start {course}, ring {i, n}, finish {course, time, old, best}, stop {course}
   */
  update(dt, b) {
    const at = [b.x, b.y + 1, b.z], from = this.last && Math.hypot(at[0] - this.last[0], at[1] - this.last[1], at[2] - this.last[2]) < 6 ? this.last : at, out = []; this.last = at;
    this.lights.forEach((p, i) => { if (Math.abs(p[0] - at[0]) > 4 || Math.abs(p[2] - at[2]) > 4 || this.has(i) || passes(from, at, p) > this.cfg.reach) return; const before = this.rewards.length; this.got.add(id(p)); const now = this.rewards; out.push({ type: 'light', i, n: this.got.size, total: this.lights.length, reward: now.length > before ? now[now.length - 1] : null }); this.save(); });
    const r = this.race; if (!r) { const near = this.courses.find((c) => passes(from, at, c.rings[0]) < this.cfg.start); if (near && this.away) { this.race = { course: near, i: 1, t: 0 }; out.push({ type: 'start', course: near }); } else if (!this.away && this.courses.every((c) => Math.hypot(...c.rings[0].map((v, k) => v - at[k])) > this.cfg.again)) this.away = true; return out; }
    r.t += dt; const c = r.course; if (passes(from, at, c.rings[r.i]) < c.r) { r.i++; if (r.i < c.rings.length) out.push({ type: 'ring', i: r.i, n: c.rings.length }); else { const old = this.best[c.id] ?? null, best = old === null || r.t < old; if (best) { this.best[c.id] = r.t; this.save(); } this.race = null; this.away = false; out.push({ type: 'finish', course: c, time: r.t, old, best }); } } else if (r.t > this.cfg.limit) { this.stop(); out.push({ type: 'stop', course: c }); }
    return out;
  }
}
