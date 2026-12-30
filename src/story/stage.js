/** Puts the story on the screen: conversation box, letters, dark cards, camera shots, the mark that shows where to go, and the satchel. */
import * as THREE from 'three';

const $ = (s) => document.querySelector(s), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = (t) => t * t * (3 - 2 * t);

export class Stage {
  /**
   * @param {object} o story, script (exports of script.js), cfg (CONFIG.story), valley, people, hero, body, view, map, goals, canvas,
   *   place(x, y, z, yaw) puts the hero somewhere, release() lets go of all controls, sound() gives the sound or null
   */
  constructor(o) {
    Object.assign(this, o); this.root = document.documentElement; this.ui = { scene: $('#scene'), box: $('#speech'), name: $('#speech b'), text: $('#speech p'), letter: $('#letter'), to: $('#letter h2'), body: $('#letter p'), card: $('#card'), cardText: $('#card p'), veil: $('#veil'), speak: $('#speak'), goal: $('#goal'), dist: $('#goal span'), task: $('#task'), chapter: $('#chapter'), heard: $('#heard'), menu: $('#menu'), bag: $('#bag'), open: $('#open-bag'), skip: $('#skip') };
    this.shown = null; this.typed = 0; this.page = 0; this.shot = null; this.card = null; this.dim = 0; this.wait = 0; this.menuOn = false; this.behind = null; this.saved = null; this.focus = null; this.subject = null; this.chapterT = this.heardT = 0; this.v = new THREE.Vector3(); this.talkT = 0; this.again = 0;
    const u = this.ui, on = (e, f) => e.addEventListener('click', (ev) => { ev.stopPropagation(); f(); }); on(u.speak, () => this.speak()); on(u.skip, () => this.skip()); on($('#begin'), () => this.begin()); on($('#roam'), () => this.roam()); on(u.open, () => (this.story.mode === 'on' ? this.toggleBag() : this.menu())); on(u.task, () => this.toggleBag()); on($('#bag-close'), () => this.toggleBag(false));
    for (const e of [u.scene, u.card]) e.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button')) return; ev.preventDefault(); this.press(); }); this.canvas.addEventListener('pointerdown', () => this.busy && !this.menuOn && this.press());
    addEventListener('keydown', (e) => { if (e.target.closest?.('input') || e.repeat) return; if (this.busy && !this.menuOn) { if (['Space', 'Enter', 'KeyF'].includes(e.code)) { e.preventDefault(); this.press(); } else if (e.code === 'KeyQ' && !this.card) this.skip(); } else if (e.code === 'KeyF') this.speak(); else if (e.code === 'KeyB' && this.story.mode === 'on') this.toggleBag(); else if (e.code === 'Escape') this.toggleBag(false); });
    this.valley.set(this.story.changes); this.refresh();
  }
  /** The player cannot move: a talk, a card or the first screen is showing. */
  get busy() { return !!(this.story.talk || this.card || this.menuOn); }
  /** Rings to fly through, in the form Wonders shows a race; null when there are none. */
  get race() { const q = this.story.step; if (q?.kind !== 'rings') return null; const [a, b] = q.rings; return { course: { rings: [[2 * a[0] - b[0], a[1], 2 * a[2] - b[2]], ...q.rings], r: q.r }, i: this.story.ring + 1 }; }
  // --- first screen
  menu() { this.menuOn = true; this.toggleBag(false); $('#begin').textContent = this.story.i > 0 && !this.story.ended ? '物語のつづきへ' : '物語をはじめる'; this.film(this.script.SHOTS.title); this.release(); this.sync(); if (document.pointerLockElement) document.exitPointerLock(); }
  /** Start the story, from the beginning or where it was left. */
  begin() {
    const s = this.story, fresh = s.i <= 0 || s.ended; this.menuOn = false; this.people.load?.(); if (!fresh) { s.start(); this.shot = this.subject = null; this.valley.set(s.changes); this.refresh(); this.sync(); return; }
    this.say(this.script.OPENING, () => { s.start(s.ended); this.shot = this.subject = null; this.valley.set(s.changes); this.place(...this.script.START); this.chapter(0); this.refresh(); this.wait = 1.4; });
  }
  /** Walk about without the story. */
  roam() { this.menuOn = false; this.story.leave(); this.shot = this.subject = null; this.valley.set(this.story.changes); this.refresh(); this.sync(); }
  /** Dark cards, one text after another. */
  say(texts, then) { this.card = { texts, k: 0, t: 0, then }; this.showCard(); this.sync(); }
  showCard() { const c = this.card, u = this.ui; u.card.hidden = false; u.cardText.classList.remove('on'); void u.cardText.offsetWidth; u.cardText.textContent = c.texts[c.k]; u.cardText.classList.add('on'); c.t = 0; }
  // --- talking
  /** What the player does with the button or the F key. */
  speak() { if (this.busy || !this.story.near) return; if (this.goals?.race) this.goals.stop(); if (this.story.act()) this.opened(); }
  opened() { this.release(); this.toggleBag(false); this.saved = { want: this.view.want }; this.talkT = 0; this.shown = null; this.sync(); }
  /** Tap, Space or Enter: finish the line, or go on. */
  press() {
    if (this.card) { const c = this.card; if (c.t < (this.behind ? 1 : 0.5)) return; if (++c.k < c.texts.length) return this.showCard(); this.card = null; this.ui.card.hidden = true; const f = c.then; f?.(); this.sync(); return; }
    const l = this.story.line; if (!l) return; if (this.shot) { if (this.shot.t > 1.2) this.hurry(); return; } if (l.see || l.put || l.fade) return; if (this.talkT < 0.25) return; const n = this.text.length; if (this.typed < n) { this.typed = n; return this.type(); }
    if (l.letter && this.page + 1 < this.script.LETTERS[l.letter].text.length) { this.page++; this.typed = 0; return this.type(); } this.next();
  }
  get text() { const l = this.story.line; return Array.isArray(l) ? l[1] : l?.letter ? this.script.LETTERS[l.letter].text[this.page] : ''; }
  /** Go on to the next entry of the talk. */
  next() { this.after(this.story.next()); }
  skip() { if (!this.story.talk || this.card) return; this.shot = this.subject = null; this.after(this.story.skip()); this.valley.set(this.story.changes); }
  after(events) { this.shown = null; for (const e of events) if (e.type === 'step') this.stepped(e); if (!this.story.talk) { if (this.held) this.held = this.subject = null; this.focus = null; if (this.saved) this.view.want = this.saved.want; this.saved = null; this.wait = 0.4; } this.sync(); }
  stepped(e) { if (e.chapter !== null) this.chapter(e.chapter); else if (!e.to) this.chapter(this.script.CHAPTERS.length - 1); this.valley.set(this.story.changes); this.refresh(); this.ui.task.classList.remove('new'); void this.ui.task.offsetWidth; this.ui.task.classList.add('new'); }
  chapter(n) { const [a, b] = this.script.CHAPTERS[n].split('　'), c = this.ui.chapter; c.replaceChildren(Object.assign(document.createElement('small'), { textContent: a }), b); c.classList.add('on'); this.chapterT = 5; this.map.quiet(6); this.sound()?.act('chapter'); }
  /** Put the current entry on the screen. */
  present(l) {
    const u = this.ui, S = this.script; if (!(Array.isArray(l) && !l[0])) this.held = this.shot ? this.held : this.subject = null; this.shown = l; this.typed = 0; this.page = 0; u.box.hidden = !Array.isArray(l); u.letter.hidden = !l.letter; if (Array.isArray(l)) { const p = S.PEOPLE[l[0]]; u.box.classList.toggle('told', !p); u.name.textContent = p?.name ?? ''; u.name.style.color = p?.tint ?? ''; const at = this.story.people[l[0]]; if (at) { const s = this.story.spot(at); if (Math.hypot(s[0] - this.body.x, s[2] - this.body.z) < 9) this.focus = s; } else if (!this.focus && this.story.talk.who) this.focus = this.story.spot(this.story.people[this.story.talk.who]); else if (!this.focus && this.story.step?.look) this.focus = this.story.step.look; this.type(); }
    else if (l.fade) { this.say([l.fade], () => this.next()); this.behind = l.see; } else if (l.letter) { u.to.textContent = S.LETTERS[l.letter].to; this.sound()?.act('letter'); this.type(); } else if (l.see) { this.valley.play(l.see); const s = S.SHOTS[l.see]; if (s) this.film(s, true); else this.hold = 2.6; } else if (l.put) { this.dim = 1; this.hold = 0.75; }
  }
  type() { const t = this.text, n = Math.min(t.length, Math.floor(this.typed)), e = this.story.line.letter ? this.ui.body : this.ui.text; e.replaceChildren(t.slice(0, n), Object.assign(document.createElement('span'), { className: 'ghost', textContent: t.slice(n) })); (this.story.line.letter ? this.ui.letter : this.ui.box).classList.toggle('done', n >= t.length); }
  // --- camera
  /** Play camera shots one after another. `talk`: they belong to the current entry, which ends with them. */
  film(list, talk = false) { this.held = null; this.shot = { list, i: 0, t: 0, u: 0, talk }; }
  /** Leave out the rest of a shot; the valley lives through that time all the same. */
  hurry() { const s = this.shot; for (let left = s.list[s.i].time - s.u; left > 0; left -= 0.25) this.valley.update(Math.min(0.25, left)); this.cut(); }
  cut() { const s = this.shot; s.t = 1.3; s.u = 0; if (++s.i < s.list.length) return; const own = s.talk; this.shot = this.subject = null; if (own) { this.held = s.list[s.list.length - 1]; this.next(); } }
  /** Set the camera for the running shot, or keep the end of the last one while the narrator speaks about it; called after the ordinary camera has moved. @returns {boolean} whether the story holds the camera */
  shoot(cam) { const s = this.shot; if (!s && !this.held) return false; const q = s ? s.list[s.i] : this.held, u = s ? smooth(Math.min(1, s.u / q.time)) : 1, m = (a, b) => a.map((v, i) => v + ((b ?? a)[i] - v) * u); cam.position.set(...m(q.from, q.to)); const l = m(q.look, q.turn); cam.lookAt(...l); const wide = q.fov ?? 46, f = cam.aspect < 1 ? Math.min(74, wide * 1.5) : wide; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); this.view.fov = f; } cam.updateMatrixWorld(true); this.subject = { x: l[0], y: l[1] - 3, z: l[2] }; return true; }
  /** Point the ordinary camera looks at: between the two who are talking, or the hero alone in front of a thing. @param {{x:number,y:number,z:number}} p */
  eye(p, dt) {
    const f = this.story.talk && this.focus; if (!f) return p; const dx = f[0] - p.x, dz = f[2] - p.z, d = Math.hypot(dx, dz), v = this.view, up = v.cam.aspect < 1; if (d < 0.2 || d > 9) return p; const a = Math.atan2(dx, dz), s = wrap(v.yaw - a) >= 0 ? 0.52 : -0.52; v.yaw += wrap(a + s - v.yaw) * (1 - Math.exp(-2.6 * dt)); v.pitch = ease(v.pitch, 0.07, 2.6, dt); v.want = ease(v.want, up ? 3.3 : 2.5, 2.6, dt); const turn = wrap(a - this.hero.yaw); this.hero.yaw += turn * (1 - Math.exp(-6 * dt)); if (f === this.story.step?.look) return p; return { x: p.x + dx * 0.42, y: p.y + (f[1] - p.y) * 0.42 - (up ? 0.3 : 0.16), z: p.z + dz * 0.42 };
  }
  // --- every frame
  /** @param {number} dt seconds @param {boolean} [still] the player is held by something else, e.g. a race */
  update(dt) {
    const s = this.story, u = this.ui; this.talkT += dt; if (this.card) { this.card.t += dt; if (this.behind && this.card.t > 0.7) { this.valley.play(this.behind); this.behind = null; } } if (this.shot) { this.shot.t += dt; this.shot.u += dt; if (this.shot.u > this.shot.list[this.shot.i].time) { if (this.shot.talk) this.cut(); else this.shot.u = this.shot.list[this.shot.i].time; } }
    if ((this.wait -= dt) <= 0 && !this.busy) for (const e of s.update(this.body)) { if (e.type === 'talk') this.opened(); else if (e.type === 'ring') { this.sound()?.act('ring'); this.map.tell(`輪　${e.i} / ${e.n}`, 1.4); } else if (e.type === 'think') this.hear(e.text, '', 7); else if (e.type === 'step') this.stepped(e); }
    const l = s.line; if (l && !this.card) { if (l !== this.shown) this.present(l); else if (l.put || (l.see && !this.shot)) { if ((this.hold -= dt) < 0) { this.dim = 0; this.next(); } else if (l.put && this.hold < 0.4) this.dim = 1; } else { const n = this.text.length; if (this.typed < n) { this.typed = Math.min(n, this.typed + this.cfg.letters * (l.letter ? 0.75 : 1) * dt); this.type(); } } }
    u.veil.classList.toggle('on', this.dim > 0); if (this.chapterT > 0 && (this.chapterT -= dt) <= 0) u.chapter.classList.remove('on'); if (this.heardT > 0 && (this.heardT -= dt) <= 0) u.heard.classList.remove('on'); const n = !this.busy && u.bag.hidden && s.near && !s.near.auto ? s.near : null; u.speak.hidden = !n; if (n && u.speak.firstChild.textContent !== n.label) u.speak.firstChild.textContent = n.label; this.map.goal = this.busy ? null : s.target;
  }
  /** Mark on the screen towards the next place; never on top of the map in the corner. */
  mark(cam) {
    const g = this.ui.goal, t = this.busy || this.goals?.race ? null : this.story.target, b = this.body; if (!t) { g.hidden = true; return; } const q = this.story.step, d = Math.hypot(t[0] - b.x, t[1] - b.y, t[2] - b.z), W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (d < 2.6 && q.kind !== 'rings') { g.hidden = true; return; }
    const v = this.v.set(t[0], t[1] + (q.kind === 'talk' ? 2.35 : q.kind === 'take' ? 1.5 : 0), t[2]).applyMatrix4(cam.matrixWorldInverse), behind = v.z > -0.2, side = v.x; v.applyMatrix4(cam.projectionMatrix); let x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H; const m = 30, h = this.hud ??= $('#hud'), r = h.getBoundingClientRect(), clear = r.width ? { x: r.left - 34, y: r.bottom + 18 } : { x: W, y: 0 }, top = H * 0.2, low = H * 0.66, out = behind || x < m || x > W - m || y < top || y > low; if (behind) { x = side > 0 ? W - m : m; y = H * 0.45; } x = Math.max(m, Math.min(W - m, x)); y = Math.max(top, Math.min(low, y)); if (x > clear.x && y < clear.y) { if (clear.y <= low) y = clear.y; else x = clear.x; } g.hidden = false; g.classList.toggle('edge', out); g.style.transform = `translate(${x}px,${y}px)`; const text = d < 5 ? '' : `${Math.round(d)} m`; if (this.ui.dist.textContent !== text) this.ui.dist.textContent = text;
  }
  /** A promise or a thought: a line that stays for a while and stops nothing. */
  hear(text, note = '', secs = 5) { const h = this.ui.heard; h.replaceChildren(text, ...(note ? [Object.assign(document.createElement('small'), { textContent: note })] : [])); h.classList.add('on'); this.heardT = secs; }
  /** Hide the ordinary controls while the story has the screen. */
  sync() { this.root.classList.toggle('scene', this.busy); this.ui.scene.hidden = !this.story.talk || !!this.card; this.ui.menu.hidden = !this.menuOn; if (!this.story.talk) { this.ui.box.hidden = this.ui.letter.hidden = true; this.dim = 0; } }
  /** Goal line and the name of the button that opens the satchel. */
  refresh() { const s = this.story, q = s.step; this.ui.open.textContent = s.mode === 'on' ? '鞄' : '物語'; this.ui.task.hidden = s.mode !== 'on' || !q; if (q) this.ui.task.textContent = q.goal; if (!this.ui.bag.hidden) this.fill(); }
  // --- satchel
  toggleBag(on = this.ui.bag.hidden) { if (on && (this.busy || this.story.mode !== 'on')) return; this.ui.bag.hidden = !on; this.again = 0; if (on) { this.fill(); if (document.pointerLockElement) document.exitPointerLock(); } }
  fill() {
    const s = this.story, S = this.script, el = (t, text, c) => Object.assign(document.createElement(t), { textContent: text ?? '', className: c ?? '' }), b = $('#bag-body'), q = s.step, out = [];
    out.push(el('h2', s.bag ? '配達人の鞄' : '旅の覚え書き')); if (q) out.push(el('h3', S.CHAPTERS[q.ch]), el('p', q.goal, 'now')); if (q?.hint) out.push(el('p', q.hint, 'hint')); if (s.ended) out.push(el('h3', S.CHAPTERS.at(-1)), el('p', '街の人たちに会いに行く', 'now'));
    if (s.bag) { out.push(el('h3', '手紙')); for (const id of Object.keys(S.LETTERS)) { const read = s.letters.includes(id), d = el('details', '', read ? '' : 'shut'), sum = el('summary', id === 'luka' && !read ? 'ルカへ（中は空）' : S.LETTERS[id].to); d.append(sum); if (read) for (const p of S.LETTERS[id].text) d.append(el('p', p)); else sum.append(el('i', '未配達')); out.push(d); } }
    const got = this.goals ? [...this.goals.got] : []; out.push(el('h3', `耳にした約束　${got.length} / ${S.PROMISES.length}`)); if (got.length) { const l = el('ul'); for (const i of got) l.append(el('li', S.PROMISES[i])); out.push(l); } else out.push(el('p', '谷のあちこちに浮かぶ花の灯にふれると、聞こえてきます', 'hint'));
    const row = el('div', '', 'row'), rest = el('button', '物語を休む', 'pill'), over = el('button', 'はじめから', 'pill'); rest.type = over.type = 'button'; rest.addEventListener('click', () => { this.toggleBag(false); this.roam(); this.map.tell('「物語」でいつでも戻れます', 3); }); over.addEventListener('click', () => { if (!this.again) { this.again = 1; over.textContent = 'もう一度押すと、最初に戻ります'; return; } this.toggleBag(false); s.i = -1; s.mode = 'new'; this.begin(); }); row.append(rest, over); out.push(row); b.replaceChildren(...out);
  }
}
