/** All sound is made here from noise and simple tones: wind, water, birds, footsteps and the chapel bell. Nothing is downloaded. */
import { riverGap, roadGap, WATER } from '../town/land.js';

const near = (d, r) => Math.max(0, 1 - d / r) ** 2;
/** Surface under a foot. */
export function surface(land, x, y, z) { const h = land.at(x, z); return y > h + 0.12 ? 'stone' : roadGap(x, z) < 0.1 ? 'earth' : 'grass'; }
export class Sound {
  /** @param {object} land */
  constructor(land, on = true) { this.land = land; this.on = on; this.ctx = null; this.step = 0; this.bird = 2; this.bell = 25; }
  /** Browsers allow sound only after a touch or key press; call this from one. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return; const c = (this.ctx = new A()), n = c.sampleRate * 3, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = l; } for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[n - 4000 + i] * (1 - i / 4000);
    this.out = c.createGain(); this.out.gain.value = this.on ? 0.55 : 0; this.out.connect(c.destination); const loop = (type, f, q) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(this.out); s.start(0, Math.random()); return { k, g }; }; this.wind = loop('bandpass', 320, 0.6); this.lap = loop('lowpass', 520, 0.3); this.fall = loop('bandpass', 1300, 0.35);
  }
  toggle() { this.on = !this.on; if (this.ctx) this.out.gain.setTargetAtTime(this.on ? 0.55 : 0, this.ctx.currentTime, 0.08); return this.on; }
  hit(f, q, len, vol, type = 'bandpass') { const c = this.ctx, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(k).connect(g).connect(this.out); s.start(t, Math.random() * 2, len + 0.02); }
  tone(f0, f1, at, len, vol, type = 'sine') { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, len / 4)); g.gain.exponentialRampToValueAtTime(0.0003, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02); }
  /** @param {{x:number,y:number,z:number,grounded:boolean,landed:number}} b @param {number} phase 0–1 of the walk cycle @param {number} speed */
  update(dt, b, phase, speed) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, t, 0.4), high = Math.max(0, Math.min(1, (b.y + 2) / 18)); this.gust = (this.gust ?? 0) + dt; set(this.wind.g, 0.05 + 0.10 * high + 0.035 * Math.sin(this.gust * 0.5) * Math.sin(this.gust * 0.23)); this.wind.k.frequency.setTargetAtTime(300 + 160 * Math.sin(this.gust * 0.37) + 120 * high, t, 0.5);
    set(this.lap.g, 0.20 * Math.max(near(Math.max(0, 52 - b.z), 26), 0.8 * near(riverGap(b.x, b.z), 26))); set(this.fall.g, 0.34 * near(Math.hypot(b.x + 172, b.z + 72), 60) + 0.09 * near(Math.hypot(b.x + 9, b.z - 11), 14));
    const s = Math.floor(phase * 2); if (b.grounded && speed > 0.4 && s !== this.step) { const m = b.y < WATER + 0.15 ? 'water' : surface(this.land, b.x, b.y, b.z), v = 0.10 + 0.05 * Math.min(1, speed / 7), r = 0.9 + Math.random() * 0.2; if (m === 'stone') { this.hit(1500 * r, 0.9, 0.06, v); this.hit(240 * r, 1, 0.07, v * 1.2); } else if (m === 'earth') { this.hit(520 * r, 0.7, 0.09, v * 1.2); this.hit(2600 * r, 0.6, 0.05, v * 0.35); } else if (m === 'water') this.hit(900 * r, 0.5, 0.2, v * 1.8); else { this.hit(2100 * r, 0.4, 0.11, v * 0.55); this.hit(300 * r, 0.8, 0.07, v * 0.7); } } this.step = s; if (b.landed > 2.5) this.hit(170, 0.8, 0.16, Math.min(0.5, b.landed * 0.06), 'lowpass');
    if ((this.bird -= dt) < 0) { this.bird = 1.5 + Math.random() * 6; const f = 2600 + Math.random() * 2200, n = 2 + Math.floor(Math.random() * 4), v = 0.010 + Math.random() * 0.012; for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.15), f * (0.75 + Math.random() * 0.5), i * (0.09 + Math.random() * 0.05), 0.07 + Math.random() * 0.05, v); }
    if ((this.bell -= dt) < 0) { this.bell = 150; const v = 0.05 + 0.2 * near(Math.hypot(b.x + 50, b.z - 5), 120); for (let i = 0; i < 3; i++) for (const [m, q, l] of [[1, 1, 3.4], [2.0, 0.6, 2.4], [2.76, 0.45, 1.6], [5.4, 0.2, 0.7]]) this.tone(392 * m, 391 * m, i * 1.9, l, v * q * 0.5); }
  }
}
