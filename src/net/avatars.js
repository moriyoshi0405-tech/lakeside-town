/** Draws the other players: a lighter copy of the hero with its own cape colour, plus a name and speech bubble. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Hero } from '../hero.js';
import { COLORS, PHRASES } from './protocol.js';

export class Avatars {
  /** @param {THREE.Scene} scene @param {Hero} hero supplies the movement clips @param {object} cfg CONFIG @param {HTMLElement} tags holds the name labels */
  constructor(scene, hero, cfg, tags) { this.scene = scene; this.hero = hero; this.cfg = cfg; this.tags = tags; this.list = new Map(); this.model = null; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, '#0009'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.blob = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); this.v = new THREE.Vector3(); this.f = new THREE.Vector3(); }
  /** Load the light model once, when a room is first entered. */
  load() { return (this.model ??= new GLTFLoader().loadAsync('assets/hero_lite.glb').then((g) => { const own = {}; this.hero.model.traverse((o) => { if (o.isMesh) own[o.material.name] = o.material; }); g.scene.traverse((o) => { if (o.isMesh && ['Skin', 'Hair', 'Eye', 'Brow'].includes(o.material.name) && own[o.material.name]?.map) o.material.map = own[o.material.name].map; }); this.scene3 = g.scene; })); } // face and hair share the hero's own pictures
  label() { const e = document.createElement('div'); e.className = 'tag'; const s = document.createElement('p'), n = document.createElement('span'); s.hidden = true; e.append(s, n); this.tags.append(e); return { e, s, n }; }
  add(id) { const root = clone(this.scene3); root.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); }); const h = new Hero({ scene: root, animations: this.hero.clips }, this.cfg), blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), this.blob); h.root.add(blob); this.scene.add(h.root); const a = { h, blob, tag: this.label(), color: -1, air: false }; this.list.set(id, a); return a; }
  drop(id, a) { a.h.gear.dispose(); this.scene.remove(a.h.root); a.h.root.traverse((o) => { if (o.isMesh && o !== a.blob) { o.material.dispose(); o.userData.cloth?.dispose(); o.skeleton?.dispose(); } }); a.blob.geometry.dispose(); a.tag.e.remove(); this.list.delete(id); }
  /** Put a label over a point in the world, or hide it. */
  place(tag, x, y, z, cam, w, h, far, name, bubble, now) { this.v.set(x, y, z); const d = this.v.distanceTo(cam.position), p = this.v.project(cam), on = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && d < far; tag.e.hidden = !on; if (!on) return; tag.e.style.transform = `translate(-50%,-100%) translate(${((p.x + 1) / 2) * w}px,${((1 - p.y) / 2) * h}px)`; tag.e.style.opacity = d > far * 0.7 ? 0.6 : 1; if (tag.n.textContent !== name) tag.n.textContent = name; const text = bubble && bubble.until > now ? PHRASES[bubble.i] : ''; if (tag.s.textContent !== text) { tag.s.textContent = text; tag.s.hidden = !text; } }
  /** @param {import('./session.js').Session} net @param {number} dt @param {THREE.PerspectiveCamera} cam @param {{x:number,y:number,z:number}} me */
  update(net, dt, cam, me) {
    for (const [id, a] of this.list) if (!net.others.has(id)) this.drop(id, a); const w = innerWidth, hh = innerHeight; if (this.own) { this.own.e.hidden = true; if (net.bubble && net.bubble.until > net.db.serverNow()) this.place(this.own, me.x, me.y + 1.98, me.z, cam, w, hh, 99, '', net.bubble, net.db.serverNow()); } else if (net.code) { this.own = this.label(); }
    if (!this.scene3 || !net.code) return; const now = net.db.serverNow(); cam.getWorldDirection(this.f);
    for (const [id, o] of net.others) {
      const s = o.track.at(now); if (!s) continue; const a = this.list.get(id) ?? this.add(id); if (a.color !== o.color) { a.color = o.color; a.h.dye(COLORS[o.color]); }
      const dx = s.x - cam.position.x, dy = s.y + 1 - cam.position.y, dz = s.z - cam.position.z, d = Math.hypot(dx, dy, dz), seen = d < this.cfg.net.see && (d < 4 || (dx * this.f.x + dy * this.f.y + dz * this.f.z) / d > 0.35); a.h.root.visible = seen; if (!seen) a.h.gear.wire.visible = a.h.gear.hook.visible = false;
      if (seen) { const landed = s.grounded && a.air ? 5 : 0; a.air = !s.grounded; a.h.yaw = s.yaw; a.h.update({ x: s.x, y: s.y, z: s.z, vx: Math.sin(s.yaw) * s.speed, vz: Math.cos(s.yaw) * s.speed, vy: s.vy, grounded: s.grounded, landed, mode: s.mode, rope: s.rope, face: s.yaw }, s.yaw, dt); a.blob.position.y = 0.03; a.blob.visible = s.grounded; }
      this.place(a.tag, s.x, s.y + 1.98, s.z, cam, w, hh, this.cfg.net.tag, o.name, o.bubble, now); a.at = s;
    }
  }
}
