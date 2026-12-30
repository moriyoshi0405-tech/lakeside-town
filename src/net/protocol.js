/** What players send each other, and how it is read back. Everything that arrives is treated as untrusted. No browser dependency. */
import { MODES } from '../moves.js';

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Cape colours to choose from. */
export const COLORS = [0x3a2a20, 0x8c2f2b, 0x2d4f7c, 0x3c6b45, 0xb08a35, 0x6a4585, 0x2f7f86, 0xc9c2b4];
/** Fixed phrases; only their number is sent, so nobody can send free text. */
export const PHRASES = ['こんにちは！', 'こっちだよ', 'ついてきて', 'ありがとう', 'すごい！', 'またね'];
/** Room code of six letters that are hard to confuse. @param {()=>number} rnd */
export const newCode = (rnd = Math.random) => Array.from({ length: 6 }, () => ALPHA[Math.floor(rnd() * ALPHA.length)]).join('');
/** Cleaned room code, or '' if it cannot be one. */
export function readCode(s) { const c = String(s ?? '').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 && [...c].every((x) => ALPHA.includes(x)) ? c : ''; }
/** Name without control characters, at most 12 letters. */
export function readName(s) { const n = [...String(typeof s === 'string' ? s : '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join(''); return n || '旅人'; }

/** Pack a body into a short string: centimetres, hundredths of a radian, decimetres per second; then, unless on foot, what it is doing (index into MODES) and where its wire holds. */
export function pack(b) { const q = (v, k) => Math.round(v * k), a = Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw)), m = Math.max(0, MODES.indexOf(b.mode ?? 'walk')), r = b.rope ?? { x: 0, y: 0, z: 0 }; return [q(b.x, 100), q(b.y, 100), q(b.z, 100), q(a, 100), q(b.speed, 10), q(b.vy, 10), b.grounded ? 1 : 0, ...(m ? [m, q(r.x, 10), q(r.y, 10), q(r.z, 10)] : [])].join(','); }
/** Read a packed body, or null if anything is out of range. @param {number} reach half the width of the world in metres */
export function unpack(s, reach = 330) {
  if (typeof s !== 'string' || s.length > 80 || !/^-?\d+(,-?\d+){5},[01](,[1-5](,-?\d+){3})?$/.test(s)) return null; const v = s.split(',').map(Number), b = { x: v[0] / 100, y: v[1] / 100, z: v[2] / 100, yaw: v[3] / 100, speed: v[4] / 10, vy: v[5] / 10, grounded: v[6] === 1, mode: MODES[v[7] ?? 0], rope: v[7] === MODES.indexOf('wire') ? { x: v[8] / 10, y: v[9] / 10, z: v[10] / 10 } : null }; if (b.rope && !(Math.hypot(b.rope.x - b.x, b.rope.y - b.y, b.rope.z - b.z) < 60)) return null;
  return Math.abs(b.x) > reach || Math.abs(b.z) > reach || b.y < -20 || b.y > 200 || Math.abs(b.yaw) > 3.2 || b.speed < 0 || b.speed > 20 || Math.abs(b.vy) > 80 ? null : b;
}
/** Read a race result, 'course:hundredths:stamp'; null when it is unusable. */
export function readRun(s) { if (typeof s !== 'string' || !/^\d:\d{1,6}:\d{1,14}$/.test(s)) return null; const [c, t, n] = s.split(':').map(Number); return t > 0 ? { c, time: t / 100, n } : null; }
/** Read one player's record from the database; null when it is unusable. */
export function readPlayer(p) {
  if (!p || typeof p !== 'object' || typeof p.t !== 'number' || !Number.isFinite(p.t)) return null; const body = unpack(p.s); if (!body) return null; const say = typeof p.e === 'string' && /^\d{1,2}:\d{1,14}$/.test(p.e) ? p.e.split(':').map(Number) : null;
  return { name: readName(p.n), color: Number.isInteger(p.c) && COLORS[p.c] !== undefined ? p.c : 0, t: p.t, body, say: say && PHRASES[say[0]] ? { i: say[0], n: say[1] } : null, run: readRun(p.r) };
}

/** Recent positions of one player, played back a little late so that movement is smooth between messages. */
export class Track {
  /** @param {number} delay how late to play back, ms @param {number} ahead how long to carry on when a message is late, ms */
  constructor(delay = 280, ahead = 260) { this.delay = delay; this.ahead = ahead; this.list = []; }
  /** Add a position sent at time t (ms). Older or repeated messages are ignored. */
  add(t, body) {
    const last = this.list.at(-1); if (last && t <= last.t) return; if (last && t - last.t > 450) this.list.push({ t: t - 130, body: last.body }); // stood still in between: do not stretch the first step over the whole pause
    this.list.push({ t, body }); if (this.list.length > 40) this.list.splice(0, this.list.length - 40);
  }
  /** Position to show at time `now` (ms), or null before the first message. */
  at(now) {
    const t = now - this.delay, l = this.list; if (!l.length) return null; let i = l.length - 1; while (i > 0 && l[i].t > t) i--; const a = l[i], b = l[i + 1]; if (i > 1) { l.splice(0, i - 1); } if (t <= a.t) return a.body;
    if (!b) { const e = (Math.min(this.ahead, t - a.t) / 1000) * a.body.speed; return a.body.speed < 0.3 ? a.body : { ...a.body, x: a.body.x + Math.sin(a.body.yaw) * e, z: a.body.z + Math.cos(a.body.yaw) * e }; } // the next message is late: keep going a little
    const k = Math.min(1, (t - a.t) / (b.t - a.t)), m = (u, v) => u + (v - u) * k; if (Math.hypot(b.body.x - a.body.x, b.body.z - a.body.z) > 12) return k < 0.5 ? a.body : b.body; // rescued from the water: jump, do not slide
    const dy = Math.atan2(Math.sin(b.body.yaw - a.body.yaw), Math.cos(b.body.yaw - a.body.yaw)); return { x: m(a.body.x, b.body.x), y: m(a.body.y, b.body.y), z: m(a.body.z, b.body.z), yaw: a.body.yaw + dy * k, speed: m(a.body.speed, b.body.speed), vy: m(a.body.vy, b.body.vy), grounded: k < 0.5 ? a.body.grounded : b.body.grounded, mode: (k < 0.5 ? a : b).body.mode, rope: (k < 0.5 ? a : b).body.rope };
  }
}
