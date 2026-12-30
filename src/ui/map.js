/** Small round map, full map, and the name shown when the hero arrives somewhere. */
import { fieldAt, PAVED, PLACES, roadGap, WATER } from '../town/land.js';

const W = 840, H = 596;
/** Draw the valley once from the land heights. North (the lake) is up; +x is to the left, as on screen when facing the lake. */
function paint(land, homes) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = land.x1 - x / 2, Z = land.z1 - y / 2, h = land.at(X, Z), a = land.at(X - 1.5, Z + 1.5), s = Math.max(0.62, Math.min(1.25, 1 + (h - a) * 0.16)), steep = Math.abs(h - a) > 2.1; let q; if (h < WATER) { const k = Math.min(1, (WATER - h) / 2.4); q = [150 - 45 * k, 184 - 32 * k, 186 - 18 * k]; } else { q = steep ? [176, 164, 146] : [198 + h * 0.9, 201 + h * 0.4, 152 + h]; for (let i = 0; i < 3; i++) q[i] *= s; const f = fieldAt(X, Z); if (f) q = f.type === 1 ? [226, 196, 112] : [172, 146, 196]; else if (roadGap(X, Z) < 0) q = [232, 214, 176]; for (const [p, r, t, u] of PAVED) if (X >= p && X <= t && Z >= r && Z <= u) q = [222, 213, 196]; } const i = (y * W + x) * 4; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); g.fillStyle = '#a4553f'; for (const [x, z, yaw, hw, hd] of homes) { g.save(); g.translate((land.x1 - x) * 2, (land.z1 - z) * 2); g.rotate(yaw); g.fillRect(-hw * 2, -hd * 2, hw * 4, hd * 4); g.restore(); } g.fillStyle = '#e79fb4'; g.beginPath(); g.arc((land.x1 - 2.5) * 2, (land.z1 - 28) * 2, 20, 0, 7); g.fill(); return c;
}
export class WorldMap {
  /** @param {object} town result of buildTown @param {{small:HTMLCanvasElement, big:HTMLCanvasElement, sheet:HTMLElement, title:HTMLElement}} ui */
  constructor(town, ui) { this.land = town.land; this.pic = paint(town.land, town.homes); this.ui = ui; this.here = null; this.wait = 0; this.seen = new Set(); this.titleT = 0; const flip = () => this.toggle(); ui.small.addEventListener('click', flip); ui.sheet.addEventListener('click', flip); }
  toggle(on = this.ui.sheet.hidden) { this.ui.sheet.hidden = !on; this.wait = 0; if (on && document.pointerLockElement) document.exitPointerLock(); }
  spot(x, z) { return [(this.land.x1 - x) * 2, (this.land.z1 - z) * 2]; }
  /** Show no place names for a while, because something else needs the middle of the screen. */
  quiet(secs) { this.still = secs; this.titleT = 0; }
  /** Show a line of text in the middle of the screen for a while. */
  tell(text, secs = 3) { this.ui.title.textContent = text; this.ui.title.classList.add('on'); this.titleT = secs; }
  /** @param {number} dt @param {{x:number,z:number}} me @param {number} yaw facing @param {{x:number,z:number,color:string,name:string}[]} friends */
  update(dt, me, yaw, friends) {
    this.titleT -= dt; this.still = (this.still ?? 0) - dt; if (this.titleT < 0) this.ui.title.classList.remove('on'); if ((this.wait -= dt) > 0) return; this.wait = 0.1;
    const p = PLACES.reduce((a, q) => { const d = Math.hypot(me.x - q.x, me.z - q.z) / q.r; return d < (a ? a.d : 1) ? { q, d } : a; }, null)?.q ?? null; if (p && p !== this.here) { this.here = p; if (this.still <= 0) { this.ui.title.textContent = p.name; this.ui.title.classList.add('on'); this.titleT = 3.2; } } else if (!p && this.here && Math.hypot(me.x - this.here.x, me.z - this.here.z) > this.here.r * 1.25) this.here = null;
    const s = this.ui.small, k = Math.min(2, devicePixelRatio || 1), n = Math.round(s.clientWidth * k); if (n && s.width !== n) s.width = s.height = n; const g = s.getContext('2d'), [u, v] = this.spot(me.x, me.z), z = (1.25 * k); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#6fa3b2'; g.fillRect(0, 0, n, n); g.setTransform(z, 0, 0, z, n / 2 - u * z, n / 2 - v * z); g.drawImage(this.pic, 0, 0); this.marks(g, me, yaw, friends, 1 / 1.25, false, n / 2 / z - 9);
    if (!this.ui.sheet.hidden) { const b = this.ui.big; b.width = W; b.height = H; const q = b.getContext('2d'); q.drawImage(this.pic, 0, 0); this.marks(q, me, yaw, friends, Math.max(1, W / Math.max(320, b.clientWidth)), true); }
  }
  /** @param {number} [edge] radius beyond which the goal is drawn on the rim instead (small map) */
  marks(g, me, yaw, friends, s, names, edge = Infinity) {
    for (const p of this.lights ?? []) { const [x, y] = this.spot(p[0], p[2]); g.beginPath(); g.arc(x, y, 2.6 * s, 0, 7); g.fillStyle = '#ffb02e'; g.fill(); g.lineWidth = 1 * s; g.strokeStyle = '#fff'; g.stroke(); }
    for (const c of this.courses ?? []) { const [x, y] = this.spot(c.rings[0][0], c.rings[0][2]); g.beginPath(); g.arc(x, y, 5.5 * s, 0, 7); g.lineWidth = 3 * s; g.strokeStyle = '#7a4a12'; g.stroke(); g.lineWidth = 1.6 * s; g.strokeStyle = '#ffd27a'; g.stroke(); if (names) { g.font = `600 ${11 * s}px "Hiragino Sans",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3.5 * s; g.strokeStyle = '#fff8e6d9'; g.strokeText(c.name, x, y - 9 * s); g.fillStyle = '#8a3f12'; g.fillText(c.name, x, y - 9 * s); } }
    if (names) { g.font = `600 ${13 * s}px "Hiragino Mincho ProN","Yu Mincho",serif`; g.textAlign = 'center'; g.lineJoin = 'round'; for (const p of PLACES) { const [u, v] = this.spot(p.x, p.z), [i, j] = p.label ?? [0, 0], x = u + i, y = v + j; g.lineWidth = 4 * s; g.strokeStyle = '#fff8e6d9'; g.strokeText(p.name, x, y); g.fillStyle = '#4a2f1c'; g.fillText(p.name, x, y); } }
    for (const f of friends) { const [x, y] = this.spot(f.x, f.z); g.beginPath(); g.arc(x, y, 5 * s, 0, 7); g.fillStyle = f.color; g.fill(); g.lineWidth = 1.6 * s; g.strokeStyle = '#fff'; g.stroke(); if (names) { g.lineWidth = 3 * s; g.strokeText(f.name, x, y - 9 * s); g.fillStyle = '#222'; g.fillText(f.name, x, y - 9 * s); } }
    const [x, y] = this.spot(me.x, me.z); if (this.goal) { let [u, v] = this.spot(this.goal[0], this.goal[2]); const d = Math.hypot(u - x, v - y); if (d > edge) { u = x + ((u - x) / d) * edge; v = y + ((v - y) / d) * edge; } const q = 7.5 * s; g.beginPath(); g.moveTo(u, v - q); g.lineTo(u + q * 0.72, v); g.lineTo(u, v + q); g.lineTo(u - q * 0.72, v); g.closePath(); g.fillStyle = '#ffcf4a'; g.fill(); g.lineWidth = 2 * s; g.strokeStyle = '#5a2f0c'; g.stroke(); } g.save(); g.translate(x, y); g.rotate(-yaw); g.beginPath(); g.moveTo(0, -8 * s); g.lineTo(5.5 * s, 6 * s); g.lineTo(0, 3 * s); g.lineTo(-5.5 * s, 6 * s); g.closePath(); g.fillStyle = '#c2352b'; g.fill(); g.lineWidth = 1.5 * s; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  }
}
