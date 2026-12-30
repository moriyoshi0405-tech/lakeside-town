import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Cape } from './cape.js';
import { Gear } from './gear.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _u = new THREE.Quaternion();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Soften light falloff on skin so shaded sides turn warm instead of grey. */
function skinShader(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'vec3 irradiance = dotNL * directLight.color;',
      'vec3 wrapK = vec3( .34, .13, .09 ); vec3 irradiance = clamp( ( dot( geometryNormal, directLight.direction ) + wrapK ) / ( 1. + wrapK ), 0., 1. ) * directLight.color;'));
  };
}
/** Hair cards share one smooth normal on both sides; without this the back of each card lights inverted. */
function hairShader(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vec3(1.10, 0.98, 0.84);'); // blue skylight would turn ash-blond white in the shade
  };
}

/** Set up a character mesh: shadows, and the shaders for skin and hair. `own`: the hero, whose hair picture needs its colour corrected. */
export function dress(o, own = true) {
  o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
  const m = o.material, n = m.name.split('.')[0]; m.envMapIntensity = 0.9;
  if (n === 'Hair') { m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; m.depthWrite = true; o.receiveShadow = false; m.envMapIntensity = 0.45; if (own) m.color.setRGB(0.95, 0.92, 0.885); m.roughness = 0.5; hairShader(m); }
  else if (n === 'HairCap') { m.transparent = true; o.castShadow = false; }
  else if (n === 'Brow' || n === 'Lash') { m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; o.castShadow = false; o.renderOrder = 2; }
  else if (n === 'Skin') { m.color.setRGB(0.98, 1.0, 1.05); skinShader(m); }
  else if (n === 'Eye') { o.castShadow = false; m.envMapIntensity = 1.3; }
  for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 4;
}

/** The playable character: model, clip blending and cape. */
export class Hero {
  /** @param {object} cfg CONFIG */
  static async load(url, cfg, onProgress, moves = 'assets/moves.glb') {
    const loader = new GLTFLoader(), [gltf, more] = await Promise.all([loader.loadAsync(url, onProgress), loader.loadAsync(moves)]); gltf.animations.push(...more.animations); // climbing and flying come in a file of their own
    return new Hero(gltf, cfg);
  }
  constructor(gltf, cfg) {
    /** Movement clips, shared with the other players' avatars. */
    this.clips = gltf.animations; this.cfg = cfg; this.root = new THREE.Group(); this.model = gltf.scene; this.root.add(this.model);
    this.phase = 0; this.yaw = 0; this.lean = 0; this.lookY = 0; this.landT = 1; this.landPower = 0; this.airT = 0;
    this.model.traverse((o) => { if (o.isMesh) this.setupMesh(o); });
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {}; this.w = {};
    for (const clip of gltf.animations) {
      clip.tracks = clip.tracks.filter((t) => !t.name.startsWith('cape_') && (t.name.endsWith('.quaternion') || t.name === 'pelvis.position'));
      const a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); a.timeScale = 0; this.act[clip.name] = a; this.w[clip.name] = clip.name === 'idle' ? 1 : 0;
    }
    this.cape = new Cape(this.model, cfg.cape); this.gear = new Gear(this.model, this.root); this.mode = 'walk'; this.modeT = 0; this.climbP = 0; this.tilt = new THREE.Quaternion(); this.bank = 0; this.at = null;
  }
  setupMesh(o) { dress(o); }
  /** Dye the cape; null puts its own cloth back. @param {number|null} hex */
  dye(hex) { this.gear.dye(hex); this.model.traverse((o) => { if (!o.isMesh || !o.name.includes('Cape')) return; o.userData.cloth ??= o.material; if (hex === null) { o.material = o.userData.cloth; return; } if (o.material === o.userData.cloth) { o.material = o.userData.cloth.clone(); o.material.map = null; o.material.vertexColors = false; } o.material.color.setHex(hex); }); }
  /** Weights of the clips for climbing, swinging and flying. Returns false while on foot. */
  acrobatics(body, w, dt) {
    const m = body.mode ?? 'walk'; if (m !== this.mode) { this.mode = m; this.modeT = 0; } else this.modeT += dt; if (m === 'walk') return false; const c = this.cfg.moves;
    if (m === 'climb') { const p = this.at, go = p ? (body.y - p[1]) / 0.84 + Math.hypot(body.x - p[0], body.z - p[2]) / 0.9 : 0; if (Math.abs(go) < 0.5) this.climbP = (((this.climbP + go) % 1) + 1) % 1; this.going = damp(this.going ?? 0, dt > 0 && Math.abs(go) / dt > 0.15 ? 1 : 0, 10, dt); w.climb = this.going; w.hang = 1 - this.going; }
    else if (m === 'mantle') { w.mantle = 1; const a = body.act; this.oneU = Math.min(1, (a?.t ?? this.modeT) / (a?.dur ?? c.climb.pull)); if (a && a.to[1] - a.from[1] < 1.1) this.oneU = 0.3 + 0.7 * this.oneU; } else if (m === 'vault') { w.vault = 1; this.oneU = Math.min(1, (body.act?.t ?? this.modeT) / (body.act?.dur ?? c.vault.time)); } else if (m === 'wire') w.swing = 1; else w.glide = 1; return true;
  }
  /** Lean of the whole body: along the wire, into a turn under the wing, or head over heels. */
  lean3(body, dt, turnRate) {
    const c = this.cfg.moves, g = this.root, m = this.mode; let pivot = 0, k = 11; _t.identity(); _q.setFromAxisAngle(Y, this.yaw);
    if (m === 'wire' && body.rope) { pivot = c.wire.hand; _v.set(body.rope.x - body.x, body.rope.y - body.y - pivot, body.rope.z - body.z).normalize(); _v.y = Math.max(_v.y, 0.1); _v.x *= 0.8; _v.z *= 0.8; _t.setFromUnitVectors(Y, _v.normalize()); _t.premultiply(_u.copy(_q).invert()).multiply(_q); }
    else if (m === 'glide') { pivot = 2; this.bank = damp(this.bank, body.bank ?? THREE.MathUtils.clamp(turnRate, -1.7, 1.7), 6, dt); _t.setFromAxisAngle(Z, -this.bank * 0.42).multiply(_u.setFromAxisAngle(X, THREE.MathUtils.clamp((-body.vy - 1.5) * 0.07, -0.42, 0.5))); }
    else if (m === 'climb' && body.tilt) _t.setFromAxisAngle(X, body.tilt); else if (body.roll > 0) { pivot = 0.46; const u = 1 - body.roll / c.roll.time, e = THREE.MathUtils.smoothstep(u, 0.08, 0.86); _t.setFromAxisAngle(X, e * Math.PI * 2); this.tilt.copy(_t); k = 0; }
    if (m !== 'glide') this.bank = damp(this.bank, 0, 6, dt); if (m !== 'walk') this.pivot = pivot; else if (k) pivot = this.pivot ?? 0; if (k) this.tilt.slerp(_t, 1 - Math.exp(-k * dt)); _q.setFromAxisAngle(Y, this.yaw).multiply(this.tilt); g.quaternion.copy(_q); if (pivot) { _v.set(0, pivot, 0).applyQuaternion(_q); g.position.x -= _v.x; g.position.y += pivot - _v.y; g.position.z -= _v.z; }
  }
  /** Set clip weights and times from the body state, then move the model. */
  update(body, wishYaw, dt) {
    const { gait, move } = this.cfg, speed = Math.hypot(body.vx, body.vz), w = {};
    let dy = Math.atan2(Math.sin(wishYaw - this.yaw), Math.cos(wishYaw - this.yaw));
    const before = this.yaw, fly = (body.mode ?? 'walk') !== 'walk'; if (fly) { const f = Math.atan2(Math.sin((body.face ?? this.yaw) - this.yaw), Math.cos((body.face ?? this.yaw) - this.yaw)); this.yaw += f * (1 - Math.exp(-(body.mode === 'wire' ? 7 : 16) * dt)); } else if (speed > 0.15) this.yaw += dy * (1 - Math.exp(-move.turn * dt));
    const turnRate = dt > 0 ? (this.yaw - before) / dt : 0;
    this.lean = damp(this.lean, body.grounded ? THREE.MathUtils.clamp(-turnRate * speed * 0.011, -0.2, 0.2) : 0, 8, dt);
    // locomotion: neighbours in speed blend, sharing one phase so the same foot is down in both clips
    const g = [['idle', 0], ['walk', gait.walk.v], ['run', gait.run.v], ['sprint', gait.sprint.v]];
    let i = 0; while (i < 2 && speed > g[i + 1][1]) i++;
    const u = THREE.MathUtils.clamp((speed - g[i][1]) / (g[i + 1][1] - g[i][1]), 0, 1), ui = i === 0 ? Math.min(1, u * 1.6) : u;
    const stride = (n) => gait[n].v * gait[n].T, a = g[i][0], b = g[i + 1][0];
    const st = i === 0 ? stride('walk') * Math.max(0.55, u) : THREE.MathUtils.lerp(stride(a), stride(b), u);
    if (body.grounded) this.phase = (this.phase + (speed / st) * dt) % 1;
    if (speed < 0.05 && body.grounded) this.phase = 0;
    w[a] = 1 - ui; w[b] = (w[b] ?? 0) + ui;
    // air and landing
    this.airT = body.grounded ? 0 : this.airT + dt;
    if (body.landed > 0) { this.landT = 0; this.landPower = THREE.MathUtils.clamp((body.landed - 2.5) / 6, 0, 1) * (speed > 2.2 ? 0.35 : 1); }
    this.landT += dt;
    let ground = 1;
    if (!body.grounded && (this.airT > 0.07 || body.vy > 1)) { const f = THREE.MathUtils.smoothstep(-body.vy, -1.5, 3.5); w.jump = 1 - f; w.fall = f; ground = 0; }
    else { const l = this.landPower * (1 - THREE.MathUtils.smoothstep(this.landT, 0.16, 0.5)); w.land = l; ground = 1 - l; }
    for (const n of ['idle', 'walk', 'run', 'sprint']) w[n] = (w[n] ?? 0) * ground;
    const extra = {}, busy = this.acrobatics(body, extra, dt), rolling = body.roll > 0; if (busy || rolling) for (const n in w) w[n] = 0; if (busy) Object.assign(w, extra); else if (rolling) w.roll = 1; this.at = [body.x, body.y, body.z];
    const rate = busy || rolling ? (this.mode === 'vault' || rolling ? 24 : 15) : ground === 0 ? 16 : this.landT < 0.15 ? 26 : 13; let sum = 0;
    for (const n in this.act) { this.w[n] = damp(this.w[n], w[n] ?? 0, rate, dt); sum += this.w[n]; }
    this.idleT = ((this.idleT ?? 0) + dt) % 4;
    for (const n in this.act) {
      const c = this.act[n], d = c.getClip().duration; c.setEffectiveWeight(this.w[n] / sum);
      c.time = n === 'idle' ? this.idleT : n === 'jump' ? Math.min(this.airT, d - 1e-3) : n === 'fall' ? this.airT % d : n === 'land' ? Math.min(this.landT, d - 1e-3) : n === 'climb' ? this.climbP * d : n === 'hang' || n === 'swing' || n === 'glide' ? (this.idleT * d) / 4 : n === 'mantle' || n === 'vault' ? Math.min(this.oneU ?? 1, 0.999) * d : n === 'roll' ? Math.min(0.999, 1 - Math.max(0, body.roll ?? 0) / this.cfg.moves.roll.time) * d : this.phase * d;
    }
    this.mixer.update(0);
    this.lookY = Math.abs(body.y - this.lookY) > 1 || !body.grounded || fly ? body.y : damp(this.lookY, body.y, 20, dt); // steps feel like steps, not teleports
    this.root.position.set(body.x, this.lookY, body.z); this.lean3(body, dt, turnRate); this.model.rotation.z = this.lean;
    this.root.updateMatrixWorld(true); this.cape.update(dt); this.gear.update(dt, this.mode === 'glide', this.mode === 'wire' ? body.rope : null, this.modeT, this.root.parent); this.speed = speed;
  }
}
