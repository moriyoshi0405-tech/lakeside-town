import * as THREE from 'three';
import { rayBoxes } from './physics.js';

/** Vertical field of view for a screen shape: narrow (upright phone) screens open up so the sides stay visible. */
export function fovFor(aspect, cfg) {
  const wide = Math.tan((cfg.minWide * Math.PI) / 360), need = (Math.atan(wide / aspect) * 360) / Math.PI;
  return Math.max(cfg.fov, Math.min(cfg.maxTall, need));
}

/** Distance along a ray at which it comes within a hand of the ground. */
function landHit(boxes, o, d, max) {
  if (!boxes.land) return d[1] < 0 ? (o[1] - (boxes.floor ?? 0) - 0.15) / -d[1] : max;
  const gap = (t) => o[1] + d[1] * t - boxes.land.at(o[0] + d[0] * t, o[2] + d[2] * t) - 0.22; let a = 0; if (gap(0) < 0) return 0;
  for (let i = 1; i <= 12; i++) { const b = (max * i) / 12; if (gap(b) < 0) { let lo = a, hi = b; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (gap(m) < 0) hi = m; else lo = m; } return lo; } a = b; } return max;
}

/** Over-the-shoulder camera that orbits the hero and moves in when something blocks the view. */
export class FollowCamera {
  constructor(cfg, aspect) {
    this.cfg = cfg; this.cam = new THREE.PerspectiveCamera(cfg.fov, aspect, 0.08, 1300); this.yaw = 0; this.pitch = cfg.pitch; this.want = cfg.distance; this.dist = cfg.distance; this.at = new THREE.Vector3(0, cfg.height, 0); this.resize(aspect);
  }
  /** Fit the camera to the screen shape. */
  resize(aspect) { this.base = fovFor(aspect, this.cfg); this.shift = Math.min(1, aspect); this.fov = this.cam.fov = this.base; this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
  /** Jump straight to a new place. */
  snap(p) { this.at.set(p.x, p.y + this.cfg.height, p.z); }
  /**
   * @param {{x:number,y:number,z:number}} p hero feet
   * @param {{far:number, heading:number|null}} [fly] in the air: how much further back to go, and the direction to swing round to when the player is not looking around
   */
  update(p, boxes, inp, speed, dt, fly = null) {
    this.idle = inp.dx || inp.dy ? 0 : (this.idle ?? 0) + dt; this.back = (this.back ?? 1) + ((fly?.far ?? 1) - (this.back ?? 1)) * (1 - Math.exp(-2.6 * dt)); if (fly?.heading != null && this.idle > this.cfg.idle) { const e = Math.atan2(Math.sin(fly.heading - this.yaw), Math.cos(fly.heading - this.yaw)); this.yaw += e * (1 - Math.exp(-this.cfg.swing * dt)); }
    const c = this.cfg; this.yaw -= inp.dx * c.sensitivity; this.pitch = THREE.MathUtils.clamp(this.pitch + inp.dy * c.sensitivity, -0.55, 1.25); this.want = THREE.MathUtils.clamp(this.want * (1 + inp.wheel * 0.08), c.min, c.max);
    const k = 1 - Math.exp(-c.follow * dt), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch), near = THREE.MathUtils.smoothstep(this.want, 1, 3);
    this.at.x += (p.x - this.at.x) * k; this.at.z += (p.z - this.at.z) * k; this.at.y += (p.y + THREE.MathUtils.lerp(1.62, c.height, near) - this.at.y) * (1 - Math.exp(-9 * dt));
    const want = this.want * this.back; // the shoulder offset must not poke through a wall either
    const room = rayBoxes(boxes, [this.at.x, this.at.y, this.at.z], [-cy, 0, sy], c.side + c.margin) - c.margin, side = Math.max(0, Math.min(c.side * near * this.shift, room)), o = [this.at.x - cy * side, this.at.y, this.at.z + sy * side], d = [-sy * cp, sp, -cy * cp];
    let hit = rayBoxes(boxes, o, d, want + c.margin) - c.margin; hit = Math.min(hit, landHit(boxes, o, d, want));
    const t = Math.max(0.05, Math.min(want, hit)); this.dist = t < this.dist ? t : this.dist + (t - this.dist) * (1 - Math.exp(-5 * dt));
    this.cam.position.set(o[0] + d[0] * this.dist, o[1] + d[1] * this.dist, o[2] + d[2] * this.dist); this.cam.lookAt(o[0], o[1], o[2]);
    const f = this.base + 7 * THREE.MathUtils.smoothstep(speed, 4.8, 6.9) + 8 * THREE.MathUtils.smoothstep(speed, 8, 17); if (Math.abs(f - this.fov) > 0.01) { this.fov += (f - this.fov) * (1 - Math.exp(-5 * dt)); this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
  }
}
