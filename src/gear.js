/** What the hero flies and swings with: a cloth wing on ribs, and a wire with a brass hook. */
import * as THREE from 'three';

const SAIL = new THREE.Color(0xf1e4c6), LINE = new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.9 }), WOOD = new THREE.MeshStandardMaterial({ color: 0x7a5434, roughness: 0.8 }), BRASS = new THREE.MeshStandardMaterial({ color: 0xc9973f, roughness: 0.35, metalness: 0.85 });
const SPAN = 1.95, UP = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
/** Point of the canopy: u −1…1 across, v 0 (front) … 1 (back). */
const canopy = (u, v) => { const w = 1 - u * u, back = 0.62 - 1.42 * v - 0.42 * u * u * (1 - v * 0.4) - (v > 0.99 ? 0.10 * Math.abs(Math.sin(u * Math.PI * 3)) : 0); return [u * SPAN, 0.52 * w ** 0.8 + 0.15 * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (0.5 + 0.5 * w) - 0.10 * v, back]; };
const stick = (r, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 6, 1).translate(0, 0.5, 0), mat); m.frustumCulled = false; return m; };
/** Stretch a unit stick from p to q. */
const span = (m, p, q) => { d.copy(q).sub(p); const l = d.length() || 1e-3; m.position.copy(p); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); m.scale.set(1, l, 1); };

export class Gear {
  /** @param {THREE.Object3D} model hero model with the hand bones @param {THREE.Object3D} root moves with the hero */
  constructor(model, root) {
    this.root = root; this.hands = ['l', 'r'].map((s) => model.getObjectByName(`hand_${s}`)); this.out = 0; this.t = 0;
    const NU = 24, NV = 7, p = [], c = [], uv = [], ix = []; this.band = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = (i / NU) * 2 - 1, v = j / NV; p.push(...canopy(u, v)); c.push(1, 1, 1); this.band.push(Math.abs(u) > 0.74 || Math.abs(u) < 0.13 || v > 0.93); uv.push(u * 2, v); if (i < NU && j < NV) { const k = j * (NU + 1) + i; ix.push(k, k + 1, k + NU + 2, k, k + NU + 2, k + NU + 1); } }
    const g = (this.cloth = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); this.still = Float32Array.from(p);
    const sail = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.88, emissive: 0x6a5030, emissiveIntensity: 0.25 })); sail.castShadow = true; sail.frustumCulled = false; this.wing = new THREE.Group(); this.wing.add(sail); this.wing.visible = false; root.add(this.wing); this.dye(null);
    for (const u of [-0.98, -0.5, 0, 0.5, 0.98]) { const pts = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(...canopy(u, i / 5)).add(new THREE.Vector3(0, -0.015, 0))); this.wing.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.014, 5), WOOD)); } const lead = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...canopy((i / 12) * 2 - 1, 0))); this.wing.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lead), 24, 0.022, 6), WOOD));
    this.lines = []; for (const s of [0, 1]) for (const [u, v] of [[0.98, 0.1], [0.5, 0.05], [0.5, 0.9]]) { const m = stick(0.006, LINE); m.userData = { s, p: canopy(s ? -u : u, v) }; this.wing.add(m); this.lines.push(m); }
    this.wire = stick(0.024, new THREE.MeshStandardMaterial({ color: 0xf0dfb8, roughness: 0.8, emissive: 0x8a6a34, emissiveIntensity: 0.5 })); this.hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12, 4.6), BRASS); this.wire.visible = this.hook.visible = false;
  }
  /** Colour of the bands on the wing. @param {number|null} hex */
  dye(hex) { const k = new THREE.Color(hex ?? 0x2f5a40), c = this.cloth.attributes.color; this.band.forEach((on, i) => { const q = on ? k : SAIL; c.setXYZ(i, q.r, q.g, q.b); }); c.needsUpdate = true; }
  /** The reward for all the lights. */
  gild(on) { this.wing.children[0].material.emissive.set(on ? 0xe0982a : 0x6a5030); this.wing.children[0].material.emissiveIntensity = on ? 0.75 : 0.25; }
  /** Call after the bones are in place. `rope` is where the wire holds, or null; `t` is the time since it was shot. */
  update(dt, open, rope, t, scene) {
    this.t += dt; this.out += ((open ? 1 : 0) - this.out) * (1 - Math.exp(-(open ? 13 : 20) * dt)); this.wing.visible = this.out > 0.03;
    if (this.wing.visible) {
      const k = this.out, w = this.wing; w.scale.set(0.08 + 0.92 * k, 0.4 + 0.6 * k, 0.3 + 0.7 * k); w.position.set(0, 2.28, 0.34); const p = this.cloth.attributes.position, q = this.still; for (let i = 0; i < p.count; i++) { const x = q[i * 3], z = q[i * 3 + 2]; p.setY(i, q[i * 3 + 1] + 0.018 * Math.sin(this.t * 13 + x * 4 - z * 5) * (0.4 - z)); } p.needsUpdate = true; w.updateMatrixWorld(true);
      for (const m of this.lines) { this.hands[m.userData.s].getWorldPosition(a); w.worldToLocal(a); b.set(...m.userData.p); span(m, a, b); }
    }
    const on = !!rope; if (on && !this.wire.parent) scene?.add(this.wire, this.hook); this.wire.visible = this.hook.visible = on; if (!on) return;
    this.hands[1].getWorldPosition(a); b.set(rope.x, rope.y, rope.z); const f = Math.min(1, t / 0.12); b.lerpVectors(a, b, f); span(this.wire, a, b); this.hook.position.copy(b); this.hook.lookAt(a);
  }
  /** Take everything out of the scene. */
  dispose() { this.wire.removeFromParent(); this.hook.removeFromParent(); this.wing.removeFromParent(); this.cloth.dispose(); }
}
