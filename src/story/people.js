/** Draws the townspeople: they stand at their places, look at the player, and move their hands while they speak. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dress } from '../hero.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** How each person holds the arms at rest: [upper arm forward, upper arm inward, elbow bent, forearm inward] for the right and the left, in radians. */
const HOLD = { gido: [[0, 0, 0.15, 0], [0, 0, 0.15, 0]], marta: [[0.18, 0.12, 1.15, 0.75], [0.12, 0.12, 1.0, 0.75]], nina: [[-0.1, 0, 0.2, 0], [-0.1, 0, 0.2, 0]], irene: [[0.3, 0.16, 1.05, 0.62], [0.3, 0.16, 1.05, 0.62]], baldo: [[0.1, 0, 0.3, 0], [0.1, 0, 0.3, 0]], aldo: [[0.05, 0, 0.2, 0], [0.3, 0.1, 1.3, 0.5]], olsen: [[0, 0, 0.1, 0], [0, 0, 0.1, 0]] };

export class People {
  /** @param {THREE.Scene} scene @param {object} hero supplies the standing clip @param {object} who PEOPLE of the script @param {object} cfg CONFIG.story @param {HTMLElement} tags holds the name labels */
  constructor(scene, hero, who, cfg, tags) { this.scene = scene; this.hero = hero; this.who = who; this.cfg = cfg; this.tags = tags; this.list = new Map(); this.f = new THREE.Vector3(); this.t = 0; }
  /** Load every model once. A person whose file is missing is left out; the story goes on without the figure. */
  load(blob) {
    return (this.loading ??= Promise.all(Object.keys(this.who).filter((id) => this.who[id].scale).map((id) => new GLTFLoader().loadAsync(`assets/people/${id}.glb`).then((g) => this.add(id, g.scene, blob)).catch((e) => console.warn(`${id}: ${e.message}`)))));
  }
  add(id, model, blob) {
    const w = this.who[id], root = new THREE.Group(), bones = {}; root.add(model); model.scale.setScalar(w.scale); model.traverse((o) => { if (o.isMesh) dress(o, false); if (o.isBone) bones[o.name] = o; }); if (blob) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), blob); b.position.y = 0.03; root.add(b); }
    const mixer = new THREE.AnimationMixer(model), clip = this.hero.clips.find((c) => c.name === 'idle'), act = mixer.clipAction(clip); act.play(); act.time = (id.charCodeAt(0) * 0.37) % clip.duration; const e = document.createElement('div'); e.className = 'tag'; const n = document.createElement('span'); n.textContent = w.name; const s = document.createElement('small'); s.textContent = w.role; e.append(n, s); e.hidden = true; this.tags.append(e); root.visible = false; this.scene.add(root); this.list.set(id, { root, bones, mixer, e, yaw: null, look: 0, tip: 0, talk: 0, seed: id.length * 1.7 + id.charCodeAt(1), h: 1.8 * w.scale });
  }
  /** Turn a bone about an axis given in world space. */
  turn(b, axis, a) { if (!b || Math.abs(a) < 1e-4) return; b.parent.getWorldQuaternion(_p); _q.setFromAxisAngle(_v.copy(axis).applyQuaternion(_p.invert()), a); b.quaternion.premultiply(_q); b.updateMatrixWorld(true); }
  /**
   * @param {number} dt @param {THREE.PerspectiveCamera} cam @param {Record<string, number[]>} at x, y, z, yaw of everyone who is somewhere @param {{x:number,y:number,z:number}} me
   * @param {{who:string|null, speaks:string|null, names:boolean}} now who is being talked to, who is speaking, and whether names are shown
   */
  update(dt, cam, at, me, now) {
    this.t += dt; cam.getWorldDirection(this.f); const W = innerWidth, H = innerHeight;
    for (const [id, p] of this.list) {
      const s = at[id]; if (!s) { p.root.visible = false; p.e.hidden = true; p.yaw = null; continue; } const [x, y, z, yaw] = s, dx = x - cam.position.x, dy = y + 1 - cam.position.y, dz = z - cam.position.z, d = Math.hypot(dx, dy, dz), seen = d < this.cfg.people && (d < 4 || (dx * this.f.x + dy * this.f.y + dz * this.f.z) / d > 0.3); p.root.visible = seen; if (p.yaw === null || p.at !== s.join()) { p.yaw = yaw; p.at = s.join(); }
      if (!seen) { p.e.hidden = true; continue; } const mx = me.x - x, mz = me.z - z, md = Math.hypot(mx, mz), face = Math.atan2(mx, mz), near = md < 6 && Math.abs(me.y - y) < 3, with_ = now.who === id || (now.who && now.speaks === id); p.yaw += wrap((near && (with_ || md < 3) ? face : yaw) - p.yaw) * (1 - Math.exp(-3.2 * dt)); p.root.position.set(x, y, z); p.root.rotation.y = p.yaw; p.mixer.update(dt); p.root.updateMatrixWorld(true);
      // look at the player, with the neck and the head sharing the turn
      const want = near ? Math.max(-1.05, Math.min(1.05, wrap(face - p.yaw))) : 0.25 * Math.sin(this.t * 0.23 + p.seed); p.look = ease(p.look, Math.abs(wrap(face - p.yaw)) > 2.2 && near ? 0 : want, 5, dt); p.tip = ease(p.tip, near ? Math.max(-0.35, Math.min(0.35, (y + p.h * 0.92 - (me.y + 1.62)) / Math.max(1, md))) : 0, 5, dt); const side = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), front = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
      p.talk = ease(p.talk, now.speaks === id ? 1 : 0, 5, dt); const n = Math.sin(this.t * 5.3 + p.seed) * 0.6 + Math.sin(this.t * 3.1) * 0.4; this.turn(p.bones.neck_01, Y, p.look * 0.4); this.turn(p.bones.head, Y, p.look * 0.6); this.turn(p.bones.head, side, p.tip + p.talk * 0.05 * n);
      const wave = p.talk * (0.55 + 0.45 * Math.sin(this.t * 1.9 + p.seed)); (HOLD[id] ?? HOLD.gido).forEach(([f, i, e, w], k) => { const c = k ? 'l' : 'r', m = k ? -1 : 1, g = k === 0 ? wave : wave * 0.25; this.turn(p.bones[`upperarm_${c}`], side, -(f + g * 0.28)); this.turn(p.bones[`upperarm_${c}`], front, m * i); this.turn(p.bones[`lowerarm_${c}`], side, -(e + g * (0.9 + 0.12 * n))); this.turn(p.bones[`lowerarm_${c}`], Y, m * (w + g * 0.15 * n)); });
      _v.set(x, y + p.h + 0.16, z).project(cam); const show = now.names && d < this.cfg.names && _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05; p.e.hidden = !show; if (show) p.e.style.transform = `translate(-50%,-100%) translate(${((_v.x + 1) / 2) * W}px,${((1 - _v.y) / 2) * H}px)`;
    }
  }
  /** Keep the hero from standing inside somebody. @param {{x:number,y:number,z:number}} b @param {Record<string, number[]>} at */
  push(b, at) { for (const s of Object.values(at)) { const dx = b.x - s[0], dz = b.z - s[2], d = Math.hypot(dx, dz); if (d < 0.62 && Math.abs(b.y - s[1]) < 1.7) { const k = d > 1e-3 ? 0.62 / d : 0; b.x = s[0] + (k ? dx * k : 0.62); b.z = s[2] + dz * k; } } }
}
