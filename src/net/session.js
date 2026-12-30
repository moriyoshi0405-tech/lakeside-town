/**
 * One shared room. Data lives at islands/ow_<code>/p/<uid>, inside what the database rules of the 盤遊び project already allow;
 * a record holds only the chosen name, cape colour, position and last phrase, and disappears when its player leaves.
 */
import { pack, readPlayer, Track } from './protocol.js';

export class Session {
  /** @param {object} cfg CONFIG.net @param {() => Promise<object>} open opens the database (createFirebaseDB or createLocalDB) */
  constructor(cfg, open) { this.cfg = cfg; this.open = open; this.db = null; this.code = ''; this.others = new Map(); this.stops = []; this.online = false; this.onChange = this.onRun = () => {}; this.ran = null; this.said = null; this.sent = ''; this.wait = 0; this.quiet = 0; }
  get path() { return `islands/ow_${this.code}/p`; }
  /** Enter a room, making it if nobody is there. Throws an Error with a readable message. @param {{name:string, color:number}} who */
  async join(code, who) {
    if (this.code) await this.leave(); let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('つながりませんでした。通信の状態を確かめて、もう一度押してください。')), this.cfg.timeout); });
    try {
      await Promise.race([late, (async () => {
        this.db ??= await this.open(); const all = (await this.db.get(`islands/ow_${code}/p`)) ?? {}, now = this.db.serverNow(), here = Object.entries(all).filter(([u, p]) => u !== this.db.uid && now - (p?.t ?? 0) < this.cfg.stale); if (here.length >= this.cfg.players) throw new Error(`この部屋は満員です（${this.cfg.players}人まで）。`);
        for (const [u, p] of Object.entries(all)) if (u !== this.db.uid && now - (p?.t ?? 0) > 60000) this.db.remove(`islands/ow_${code}/p/${u}`).catch(() => {}); // left behind by a crashed browser
      })()]);
    } finally { clearTimeout(timer); }
    this.code = code; this.who = who; this.sent = ''; this.wait = 0; this.quiet = 1e9; const me = `${this.path}/${this.db.uid}`;
    this.stops = [this.db.onConnected((on) => { this.online = on; if (on && this.code) Promise.resolve(this.db.onDisconnectRemove(me)).catch(() => {}); this.sent = ''; this.onChange(); }), this.db.onValue(this.path, (v) => this.read(v ?? {}))]; this.beat = setInterval(() => { if (this.last) this.send(this.last); this.sweep(); }, this.cfg.keepAlive); this.onChange();
  }
  read(all) {
    let changed = false; for (const [u, raw] of Object.entries(all).slice(0, 40)) { if (u === this.db.uid) continue; const p = readPlayer(raw); if (!p || this.db.serverNow() - p.t > this.cfg.stale) continue; let o = this.others.get(u); if (!o) { if (this.others.size >= this.cfg.players) continue; this.others.set(u, (o = { id: u, track: new Track(this.cfg.delay, this.cfg.ahead), bubble: null, heard: p.say?.n, ran: p.run?.n })); changed = true; } if (o.name !== p.name || o.color !== p.color) changed = true; Object.assign(o, { name: p.name, color: p.color, t: p.t }); o.track.add(p.t, p.body); if (p.run && p.run.n !== o.ran) { o.ran = p.run.n; this.onRun(o, p.run); } if (p.say && p.say.n !== o.heard) { o.heard = p.say.n; o.bubble = { i: p.say.i, until: this.db.serverNow() + this.cfg.bubble }; } }
    for (const u of this.others.keys()) if (!all[u]) { this.others.delete(u); changed = true; } if (changed) this.onChange();
  }
  sweep() { let gone = false; for (const [u, o] of this.others) if (this.db.serverNow() - o.t > this.cfg.stale) { this.others.delete(u); gone = true; } if (gone) this.onChange(); }
  send(body) { const s = (this.sent = pack(body)), v = { n: this.who.name, c: this.who.color, t: this.db.serverNow(), s }; if (this.ran) v.r = this.ran; if (this.said) v.e = `${this.said.i}:${this.said.n}`; this.quiet = 0; return Promise.resolve(this.db.set(`${this.path}/${this.db.uid}`, v)).catch(() => {}); }
  /** Call every frame with this player's body; sends only when something changed. */
  update(dt, body) { if (!this.code) return; this.last = body; this.wait -= dt; if (this.wait > 0) return; if (pack(body) !== this.sent) { this.wait = 1 / this.cfg.rate; this.send(body); } }
  /** Say one of the fixed phrases. */
  say(i) { if (!this.code) return; this.said = { i, n: Math.round(this.db.serverNow()) }; this.bubble = { i, until: this.db.serverNow() + this.cfg.bubble }; if (this.last) this.send(this.last); }
  /** Tell the room how long a race took; `onRun(player, { c, time })` is called for the others. @param {number} c course number @param {number} time seconds */
  finished(c, time) { if (!this.code) return; this.ran = `${c}:${Math.min(999999, Math.max(1, Math.round(time * 100)))}:${Math.round(this.db.serverNow())}`; if (this.last) this.send(this.last); }
  /** Leave the room and delete this player's record. */
  async leave() { if (!this.code) return; clearInterval(this.beat); for (const f of this.stops) f?.(); this.stops = []; const me = `${this.path}/${this.db.uid}`; this.code = ''; this.others.clear(); this.last = this.said = this.bubble = this.ran = null; this.onChange(); await Promise.allSettled([this.db.cancelOnDisconnect(me), this.db.remove(me)]); }
}
