/** Touch controls: a stick under the left thumb, look and pinch on the right, and a jump button. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Turn a finger offset in pixels into a direction (x right, y forward) with strength `m` 0–1. */
export function stickVector(dx, dy, cfg) {
  const d = Math.hypot(dx, dy), m = clamp((d / cfg.radius - cfg.dead) / (1 - cfg.dead), 0, 1);
  return m > 0 ? { x: (dx / d) * m, y: (-dy / d) * m, m, sprint: d >= cfg.radius * cfg.sprintAt } : { x: 0, y: 0, m: 0, sprint: false };
}

/** Speed for a stick position: a light push walks, a full push runs, pulling past the ring sprints. */
export function stickSpeed(s, move, cfg) {
  if (!(s.m > 0)) return 0;
  if (s.sprint) return move.sprint;
  return move.walk + (move.run - move.walk) * clamp((s.m - cfg.walkUntil) / (cfg.runAt - cfg.walkUntil), 0, 1);
}

/** Feeds touches into an Input: sets `stick`, adds to `dx/dy/wheel`, and presses jump. */
export class TouchControls {
  /**
   * @param {object} input shared input state
   * @param {{view:EventTarget, jump:EventTarget, width:()=>number, show:(s:object|null)=>void, used:(what:string)=>void}} ui
   * @param {object} cfg CONFIG.touch
   */
  constructor(input, ui, cfg) {
    this.input = input; this.ui = ui; this.cfg = cfg; this.base = null; this.looks = new Map(); this.jumpId = null; this.pinch = 0;
    const touch = (f) => (e) => { if (e.pointerType !== 'touch') return; e.preventDefault(); f(e); };
    ui.view.addEventListener('pointerdown', touch((e) => this.down(e)));
    ui.jump.addEventListener('pointerdown', touch((e) => { if (this.jumpId !== null) return; this.jumpId = e.pointerId; this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); input.jump = true; input.keys.add('Space'); ui.used('jump'); }));
    for (const el of [ui.view, ui.jump]) {
      el.addEventListener('pointermove', touch((e) => this.move(e)));
      for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, touch((e) => this.up(e)));
    }
  }
  down(e) {
    if (!this.base && e.clientX < this.ui.width() * this.cfg.stickZone) { this.base = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.steer(e); } else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pinch = 0;
  }
  move(e) {
    if (this.base?.id === e.pointerId) return this.steer(e);
    const p = this.looks.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    const free = [...this.looks].filter(([id]) => id !== this.jumpId).map(([, q]) => q);
    if (free.length >= 2 && e.pointerId !== this.jumpId) { // two fingers: closer together moves the camera away
      const d = Math.hypot(free[0].x - free[1].x, free[0].y - free[1].y); if (this.pinch > 0 && d > 0) this.input.wheel += Math.log(this.pinch / d) * this.cfg.pinch; this.pinch = d; this.ui.used('pinch');
    } else { this.input.dx += dx * this.cfg.look; this.input.dy += dy * this.cfg.look; this.ui.used('look'); }
  }
  steer(e) {
    const b = this.base, c = this.cfg, far = c.radius * c.pull; let dx = e.clientX - b.x, dy = e.clientY - b.y; const d = Math.hypot(dx, dy);
    if (d > far) { const k = 1 - far / d; b.x += dx * k; b.y += dy * k; dx -= dx * k; dy -= dy * k; } // the ring follows a long pull, so turning back is instant
    this.input.stick = stickVector(dx, dy, c); this.ui.show({ x: b.x, y: b.y, dx, dy, sprint: this.input.stick.sprint }); if (this.input.stick.m > 0) this.ui.used('move');
  }
  up(e) {
    if (this.base?.id === e.pointerId) { this.base = null; this.input.stick = null; this.ui.show(null); }
    if (this.jumpId === e.pointerId) { this.jumpId = null; this.input.keys.delete('Space'); }
    this.looks.delete(e.pointerId); this.pinch = 0;
  }
  /** Let go of everything, e.g. when the phone rings or the page is hidden. */
  release() { this.base = null; this.looks.clear(); this.pinch = 0; this.input.stick = null; if (this.jumpId !== null) { this.jumpId = null; this.input.keys.delete('Space'); } this.ui.show(null); }
}
