/** Runs the story: which step the player is on, who is near, and what is being said. No rendering dependency; progress is kept in `store` (localStorage in the game). */
import { passes } from '../goals.js';

const KEY = 'lakeside.story.1';
/** Changes in the valley that are over once shown; all others stay. */
const PASSING = new Set(['rain', 'fall', 'gather']);
/** Every lasting change, as seen by somebody who walks about without the story. */
export const ALL_CHANGES = ['clock', 'bell', 'mill', 'post', 'beacon', 'spring'];

export class Story {
  /**
   * @param {object} script the exports of script.js @param {object} cfg CONFIG.story
   * @param {(x:number, z:number) => number} ground height to stand on at a place @param {{getItem:Function,setItem:Function}|null} store
   */
  constructor(script, cfg, ground, store) {
    this.s = script; this.cfg = cfg; this.ground = ground; this.store = store; this.i = -1; this.ring = 0; this.last = null; this.near = null; this.talk = null; this.turns = {}; this.heard = 0; this.high = new Map();
    let d = null; try { d = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { /* unreadable or blocked: as if never played */ }
    /** 'new' until the player chooses, then 'on' or 'off' (walking about freely). */
    this.mode = d?.mode === 'on' || d?.mode === 'off' ? d.mode : 'new'; if (d?.at === 'end') this.i = script.STEPS.length; else { const i = script.STEPS.findIndex((q) => q.id === d?.at); if (i >= 0) this.i = i; else if (this.mode === 'on') this.i = 0; }
  }
  save() { try { this.store?.setItem(KEY, JSON.stringify({ mode: this.mode, at: this.step?.id ?? (this.i < 0 ? null : 'end') })); } catch { /* private browsing: play on without saving */ } }
  /** The step being played, or null before the start and after the end. */
  get step() { return this.mode === 'on' ? this.s.STEPS[this.i] ?? null : null; }
  get ended() { return this.i >= this.s.STEPS.length; }
  /** Begin, or go on where the player left off. @param {boolean} [again] from the first step */
  start(again = false) { this.mode = 'on'; if (again || this.i < 0) this.i = 0; this.ring = 0; this.talk = null; this.save(); }
  /** Walk about without the story; its place is remembered. */
  leave() { this.mode = 'off'; this.talk = null; this.near = null; this.save(); }
  /** Steps that are behind the player. */
  get done() { return this.i < 0 ? [] : this.s.STEPS.slice(0, this.i); }
  has(id) { const i = this.s.STEPS.findIndex((q) => q.id === id); return id === 'end' ? this.ended : i >= 0 && this.i >= i; }
  /** Lasting changes in the valley so far. */
  get changes() {
    if (this.mode !== 'on') return new Set(ALL_CHANGES); const c = new Set(), add = (e) => { if (e.see === 'dawn') c.delete('dusk'); else if (e.see && !PASSING.has(e.see)) { if (e.see === 'spring') c.delete('green'); c.add(e.see); } };
    for (const q of this.done) for (const e of q.lines ?? []) add(e); if (this.talk && !this.talk.chat) for (const e of this.talk.lines.slice(0, this.talk.k + 1)) add(e); return c;
  }
  /** The satchel is handed over in the prologue. */
  get bag() { return this.done.some((q) => q.bag); }
  /** Letters read so far, in order. */
  get letters() { return this.done.flatMap((q) => (q.lines ?? []).filter((e) => e.letter).map((e) => e.letter)); }
  /** Name of the spot where each person stands. @returns {Record<string, string>} */
  get people() {
    const w = { ...this.s.HOME }, put = (p) => { for (const [who, at] of Object.entries(p ?? {})) if (at) w[who] = at; else delete w[who]; }; if (this.mode !== 'on') return { ...w, olsen: 'light' };
    this.s.STEPS.slice(0, this.i + 1).forEach((q, n) => { put(q.put); const now = n === this.i, k = now ? (this.talk && !this.talk.chat ? this.talk.k + 1 : 0) : Infinity; (q.lines ?? []).slice(0, k).forEach((e) => put(e.put)); }); if (this.ended) Object.assign(w, this.s.HOME, { olsen: 'light' }); return w;
  }
  /** @returns {number[]} x, y, z, yaw */
  spot(name) { const [x, z, yaw, y] = this.s.SPOTS[name]; return [x, y ?? this.height(x, z), z, yaw]; }
  height(x, z) { const k = `${x},${z}`; if (!this.high.has(k)) this.high.set(k, this.ground(x, z)); return this.high.get(k); }
  /** Where the current step wants the player: x, y (feet), z. Null while there is nowhere to go. */
  get target() {
    const q = this.step; if (!q) return null; if (q.kind === 'talk') { const at = this.people[q.who]; return at ? this.spot(at).slice(0, 3) : null; }
    if (q.kind === 'rings') return q.rings[Math.min(this.ring, q.rings.length - 1)]; const [x, z, y] = q.at; return [x, y ?? this.height(x, z), z];
  }
  /** Something the player can do here: {type: 'step'|'chat', who, label, auto}. */
  around(b) {
    if (this.mode !== 'on' || !(b.grounded && (b.mode ?? 'walk') === 'walk')) return null; const c = this.cfg, q = this.step, close = (p, r) => Math.hypot(p[0] - b.x, p[2] - b.z) < r && Math.abs(p[1] - b.y) < c.level;
    if (q && (q.kind === 'talk' || q.kind === 'take')) { const p = this.target; if (p && close(p, q.kind === 'take' ? q.r : q.auto ? c.auto : c.talk)) return { type: 'step', who: q.who ?? null, label: q.label ?? '話す', auto: !!q.auto }; }
    let best = null, d = c.talk; for (const [who, at] of Object.entries(this.people)) { if (q?.kind === 'talk' && q.who === who) continue; const p = this.spot(at), e = Math.hypot(p[0] - b.x, p[2] - b.z); if (e < d && close(p, d) && this.chat(who)) { d = e; best = who; } }
    return best && { type: 'chat', who: best, label: '話す', auto: false };
  }
  /** Small talk that fits the point reached. */
  chat(who) { const l = (this.s.CHAT[who] ?? []).filter((e) => this.has(e.from)); return l.length ? l[l.length - 1] : null; }
  /** Begin what `near` offers. @returns {boolean} */
  act() {
    if (this.talk || !this.near) return false; const n = this.near; if (n.type === 'step') this.talk = { lines: this.step.lines, k: 0, chat: false, who: n.who };
    else { const e = this.chat(n.who), key = `${n.who} ${e.from}`, t = this.turns[key] ?? 0; this.turns[key] = t + 1; this.talk = { lines: e.talks[t % e.talks.length], k: 0, chat: true, who: n.who }; } return true;
  }
  /** The entry being shown, or null. */
  get line() { return this.talk ? this.talk.lines[this.talk.k] : null; }
  /** Go on to the next entry. @returns {{type:string}[]} step {from, to, chapter} when that finished the step */
  next() { const t = this.talk; if (!t) return []; if (t.k + 1 < t.lines.length) { t.k++; return []; } this.talk = null; return t.chat ? [] : this.advance(); }
  /** Leave out the rest of the conversation. @returns {{type:string}[]} */
  skip() { if (!this.talk) return []; this.talk.k = this.talk.lines.length - 1; return this.next(); }
  advance() { const from = this.step; this.i++; this.ring = 0; this.near = null; this.save(); const to = this.step; return [{ type: 'step', from, to, chapter: to && to.ch !== from.ch ? to.ch : null }]; }
  /**
   * @param {{x:number,y:number,z:number,grounded:boolean,mode?:string}} b the hero's body
   * @returns {{type:string}[]} ring {i, n}, think {text}, step {...}, talk (an automatic conversation began)
   */
  update(b) {
    const at = [b.x, b.y + 1, b.z], from = this.last && Math.hypot(at[0] - this.last[0], at[1] - this.last[1], at[2] - this.last[2]) < 6 ? this.last : at, out = []; this.last = at; const q = this.step; if (this.talk) return out;
    if (q?.kind === 'rings' && passes(from, at, q.rings[this.ring]) < q.r) { this.ring++; out.push({ type: 'ring', i: this.ring, n: q.rings.length }); if (this.ring >= q.rings.length) out.push(...this.advance()); }
    else if (q?.kind === 'rise' && b.y > q.at[2] && Math.hypot(b.x - q.at[0], b.z - q.at[1]) < q.r) { out.push({ type: 'think', text: q.think }); out.push(...this.advance()); }
    this.near = this.around(b); if (this.near?.auto && this.act()) out.push({ type: 'talk' }); return out;
  }
}
