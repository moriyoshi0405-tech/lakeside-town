import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Cape } from './cape.js';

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

/** The playable character: model, clip blending and cape. */
export class Hero {
  /** @param {object} cfg CONFIG */
  static async load(url, cfg, onProgress) {
    const gltf = await new GLTFLoader().loadAsync(url, onProgress);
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
    this.cape = new Cape(this.model, cfg.cape);
  }
  setupMesh(o) {
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const m = o.material, n = m.name.split('.')[0]; m.envMapIntensity = 0.9;
    if (n === 'Hair') { m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; m.depthWrite = true; o.receiveShadow = false; m.envMapIntensity = 0.45; m.color.setRGB(0.95, 0.92, 0.885); m.roughness = 0.5; hairShader(m); }
    else if (n === 'HairCap') { m.transparent = true; o.castShadow = false; }
    else if (n === 'Brow' || n === 'Lash') { m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; o.castShadow = false; o.renderOrder = 2; }
    else if (n === 'Skin') { m.color.setRGB(0.98, 1.0, 1.05); skinShader(m); }
    else if (n === 'Eye') { o.castShadow = false; m.envMapIntensity = 1.3; }
    for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 4;
  }
  /** Dye the cape; null puts its own cloth back. @param {number|null} hex */
  dye(hex) { this.model.traverse((o) => { if (!o.isMesh || !o.name.includes('Cape')) return; o.userData.cloth ??= o.material; if (hex === null) { o.material = o.userData.cloth; return; } if (o.material === o.userData.cloth) { o.material = o.userData.cloth.clone(); o.material.map = null; o.material.vertexColors = false; } o.material.color.setHex(hex); }); }
  /** Set clip weights and times from the body state, then move the model. */
  update(body, wishYaw, dt) {
    const { gait, move } = this.cfg, speed = Math.hypot(body.vx, body.vz), w = {};
    let dy = Math.atan2(Math.sin(wishYaw - this.yaw), Math.cos(wishYaw - this.yaw));
    const before = this.yaw; if (speed > 0.15) this.yaw += dy * (1 - Math.exp(-move.turn * dt));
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
    const rate = ground === 0 ? 16 : this.landT < 0.15 ? 26 : 13; let sum = 0;
    for (const n in this.act) { this.w[n] = damp(this.w[n], w[n] ?? 0, rate, dt); sum += this.w[n]; }
    this.idleT = ((this.idleT ?? 0) + dt) % 4;
    for (const n in this.act) {
      const c = this.act[n], d = c.getClip().duration; c.setEffectiveWeight(this.w[n] / sum);
      c.time = n === 'idle' ? this.idleT : n === 'jump' ? Math.min(this.airT, d - 1e-3) : n === 'fall' ? this.airT % d : n === 'land' ? Math.min(this.landT, d - 1e-3) : this.phase * d;
    }
    this.mixer.update(0);
    this.lookY = Math.abs(body.y - this.lookY) > 1 || !body.grounded ? body.y : damp(this.lookY, body.y, 20, dt); // steps feel like steps, not teleports
    this.root.position.set(body.x, this.lookY, body.z); this.root.rotation.set(0, this.yaw, 0); this.model.rotation.z = this.lean;
    this.root.updateMatrixWorld(true); this.cape.update(dt); this.speed = speed;
  }
}
