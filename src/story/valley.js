/** What the story changes in the valley: the clock, the bell, the sails, two lamps, a shower, and the blossom of the great tree. */
import * as THREE from 'three';
import { rand } from '../town/kit.js';

/** Hours shown by the clock: when it stopped, and the present by day and at dusk. */
const STOPPED = 9 + 12 / 60, NOW = { day: 15.62, dusk: 18.7 };
/** Angle of a clock hand for a time of day in hours; negative because hands turn to the right. */
export const handAngle = (hours, minute) => -2 * Math.PI * (minute ? hours % 1 : (hours % 12) / 12);
/** Blossom and leaves on the tree (shares 0–1), petals in the air and on the ground, for each season of the story. */
export const SEASONS = { still: { bloom: 1, leaf: 0, air: 0, ground: false }, bare: { bloom: 0, leaf: 0, air: 0.25, ground: true }, green: { bloom: 0, leaf: 0.62, air: 0, ground: true }, spring: { bloom: 0.95, leaf: 0.9, air: 1, ground: true } };
/** Season that fits the changes made so far. */
export const seasonOf = (on) => (on.has('spring') ? 'spring' : on.has('green') ? 'green' : on.has('fall') ? 'bare' : 'still');

/** Streaks of rain in a box that moves with the camera. */
function shower(count, t) {
  const r = rand(4), p = [], s = [], ix = [], R = 16, H = 14; for (let i = 0; i < count; i++) { const at = [(r() - 0.5) * 2 * R, r() * H, (r() - 0.5) * 2 * R], k = r(); for (let q = 0; q < 4; q++) { p.push(...at); s.push(q & 1 ? 1 : -1, q >> 1, k); } const b = i * 4; ix.push(b, b + 1, b + 3, b, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 3)); g.setIndex(ix);
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t, k: { value: 0 } }, vertexShader: `attribute vec3 s; uniform float t; varying float a; void main(){ vec3 c = cameraPosition; vec3 p = position; p.y -= t * ( 11. + 3. * s.z ); p.x -= t * 1.1; vec3 b = vec3( ${(2 * R).toFixed(1)}, ${H.toFixed(1)}, ${(2 * R).toFixed(1)} ), o = c - b * vec3( .5, .42, .5 ); p = mod( p - o, b ) + o; vec4 v = viewMatrix * vec4( p, 1. ); a = s.y; float far = - v.z; v.xy += vec2( s.x * .008 * ( 1. + far * .06 ), s.y * .52 ); gl_Position = projectionMatrix * v; a *= smoothstep( .5, 2.5, far ); }`, fragmentShader: 'uniform float k; varying float a; void main(){ gl_FragColor = vec4( vec3( .93, .95, 1. ), a * .42 * k ); }' })); o.frustumCulled = false; o.visible = false; o.renderOrder = 7; return o;
}
/** Two pale blades of light turning round the lamp room of the lighthouse. */
function blades([x, y, z]) {
  const g = new THREE.BufferGeometry(), p = [], u = [], ix = [], L = 95; for (const s of [1, -1]) for (const [a, b] of [[0, 1], [1, 0]]) { const i = p.length / 3; for (const [d, w] of [[1, -1], [1, 1], [L, -1], [L, 1]]) { const h = w * (0.35 + d * 0.05); p.push(b * h, a * h, s * d); u.push(w, d / L); } ix.push(i, i + 1, i + 3, i, i + 3, i + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 u; uniform float k; void main(){ gl_FragColor = vec4( 1., .93, .70, k * .55 * ( 1. - u.x * u.x ) * pow( 1. - u.y, 1.6 ) );\n#include <colorspace_fragment>\n}' })); o.position.set(x, y + 0.05, z); o.visible = false; o.renderOrder = 7; return o;
}
/** Soft round glow that always faces the camera. */
function glow(at, size) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 1, 32, 32, 32); q.addColorStop(0, '#fff3c8ff'); q.addColorStop(0.18, '#ffd98ac0'); q.addColorStop(1, '#ffb95000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false })); o.position.set(...at); o.scale.setScalar(size); o.visible = false; return o; }

export class Valley {
  /**
   * @param {THREE.Scene} scene @param {object} live the parts handed out by buildWorld @param {object} cfg CONFIG.story.valley @param {number} density 0–1, less rain on phones
   */
  constructor(scene, live, cfg, density = 1) {
    this.live = live; this.cfg = cfg; this.on = new Set(); this.mood = 'day'; this.wet = 0; this.wetT = 0; this.storm = 0; this.stormT = 0; this.spin = 0; this.hour = STOPPED; this.beamK = 0; this.t = { value: 0 }; this.rain = shower(Math.round(1700 * density), this.t); this.beam = blades(live.beam);
    this.lamps = { post: glow([-28.86, live.postY, 14.5], 1.7), beacon: glow([live.beam[0], live.beam[1] + 0.05, live.beam[2]], 7) }; scene.add(this.rain, this.beam, ...Object.values(this.lamps)); this.base = { sun: live.sun.intensity, hemi: live.hemi.intensity }; this.season = { ...SEASONS.still }; this.goal = SEASONS.still; this.sound = null; this.apply();
  }
  /** Put the valley at once into the state after `changes`; what is already so is left as it is. @param {Set<string>} changes */
  set(changes) { const before = seasonOf(this.on), old = this.on; this.on = new Set(changes); if (old.has('fall') && !this.on.has('green') && !this.on.has('spring')) this.on.add('fall'); this.goal = SEASONS[seasonOf(this.on)]; if (seasonOf(this.on) !== before) { this.season = { ...this.goal }; this.storm = this.stormT = 0; } if (this.on.has('mill') && !old.has('mill')) this.spin = this.cfg.sails; this.light(); if (this.on.has('clock') !== old.has('clock')) this.hour = this.on.has('clock') ? this.time() : STOPPED; this.apply(); }
  /** Let something change while the player watches. @param {string} name one of the script's changes */
  play(name) {
    if (name === 'gather') return; // nothing but a camera shot
    if (name === 'rain') { this.wetT = this.cfg.rain; return; } if (name === 'dawn') this.on.delete('dusk'); else this.on.add(name); this.light(); this.goal = SEASONS[seasonOf(this.on)]; if (name === 'fall') this.stormT = this.cfg.storm; if (name === 'spring') { this.season = { ...this.goal }; this.stormT = this.storm = 0; } if (name === 'bell') this.sound?.toll(); this.apply();
  }
  /** Day or dusk, with the clock in step. */
  light() { const m = this.on.has('dusk') ? 'dusk' : 'day'; if (m === this.mood) return; this.mood = m; this.base = this.live.mood(m); this.t0 = this.t.value; if (this.on.has('clock')) this.hour = this.time(); }
  time() { return NOW[this.mood] + (this.t.value - (this.t0 ?? 0)) / 3600; }
  /** Things that are simply on or off. */
  apply() { const L = this.live, lit = (parts, on) => { for (const g of parts) for (const o of g.children) if (o.userData.lit) o.material = on ? L.lit : L.dark; }; lit(L.parts.post, this.on.has('post')); lit(L.parts.lamp, this.on.has('beacon')); this.lamps.post.visible = this.on.has('post'); this.lamps.beacon.visible = this.beam.visible = this.on.has('beacon'); for (const o of L.fallen) o.userData.off = !this.goal.ground; if (this.sound) this.sound.chapel = this.on.has('bell'); }
  /** @param {number} dt seconds */
  update(dt) {
    const L = this.live, c = this.cfg, to = (a, b, rate) => a + Math.max(-rate * dt, Math.min(rate * dt, b - a)); this.t.value += dt;
    // the hands run fast until they have caught up with the present time
    if (this.on.has('clock')) { const e = (((this.time() - this.hour) % 12) + 12) % 12; this.hour = e > 11.9 || e < 0.003 ? this.time() : this.hour + Math.min(e, dt * Math.max(0.05, e * 0.9)); } for (const g of L.parts.hour) g.rotation.z = handAngle(this.hour, false); for (const g of L.parts.minute) g.rotation.z = handAngle(this.hour, true);
    this.spin = to(this.spin, this.on.has('mill') ? c.sails : 0, c.sails / 4); for (const g of L.parts.sails) g.rotation.z += this.spin * dt; if (this.beam.visible) { this.beam.rotation.y += dt * 0.55; this.beamK = to(this.beamK, 1, 0.5); this.beam.material.uniforms.k.value = this.beamK * (this.mood === 'dusk' ? 1.5 : 1); }
    const s = this.season, g = this.goal; s.bloom = to(s.bloom, g.bloom, 1 / c.shed); s.leaf = to(s.leaf, g.leaf, 1 / c.sprout); s.air = to(s.air, g.air, 0.3); L.life.value.set(s.bloom, s.leaf); L.petals.visible = s.air > 0.01; L.petals.material.uniforms.n.value = s.air; if (this.stormT > 0) this.stormT -= dt; this.storm = to(this.storm, this.stormT > 0 ? 1 : 0, this.stormT > 0 ? 0.3 : 0.12); L.storm.visible = this.storm > 0.01; L.storm.material.uniforms.n.value = this.storm; L.storm.material.uniforms.t.value += dt * 1.5;
    if (this.wetT > 0) this.wetT -= dt; this.wet = to(this.wet, this.wetT > 0 ? 1 : 0, 0.35); this.rain.visible = this.wet > 0.01; this.rain.material.uniforms.k.value = this.wet; L.sun.intensity = this.base.sun * (1 - 0.5 * this.wet); L.hemi.intensity = this.base.hemi * (1 - 0.12 * this.wet); if (this.sound) this.sound.wet = this.wet;
  }
}
