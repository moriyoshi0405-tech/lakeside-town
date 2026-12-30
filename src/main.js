import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createBody, rayGrid } from './physics.js';
import { Moves, pickHook } from './moves.js';
import { courses, DRAFTS, draftAt, hooks, keepInside, lights, topOf } from './town/routes.js';
import { Wonders } from './town/wonders.js';
import { clock, Goals } from './goals.js';
import { Hero } from './hero.js';
import { Input } from './input.js';
import { FollowCamera } from './camera.js';
import { buildWorld } from './world.js';
import { buildYard } from './yard.js';
import { SafeSpot } from './rescue.js';
import { TouchControls, stickSpeed } from './touch.js';
import { Resolution } from './quality.js';
import { Session } from './net/session.js';
import { Avatars } from './net/avatars.js';
import { panel } from './net/panel.js';
import { createFirebaseDB, createLocalDB } from './net/db.js';
import { firebaseConfig } from './net/firebase-config.js';
import { COLORS } from './net/protocol.js';
import { WorldMap } from './ui/map.js';
import { Sound } from './ui/sound.js';
import * as script from './story/script.js';
import { Story } from './story/story.js';
import { Valley } from './story/valley.js';
import { People } from './story/people.js';
import { Stage } from './story/stage.js';

const phone = matchMedia('(hover: none) and (pointer: coarse)').matches, quality = phone ? { ...CONFIG.render, ...CONFIG.renderTouch } : CONFIG.render;
const canvas = document.querySelector('#view'), bar = document.querySelector('#bar'), loading = document.querySelector('#loading'), fpsEl = document.querySelector('#fps');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
const heroFile = Hero.load('assets/hero.glb', CONFIG, (e) => { if (e.total) bar.style.width = `${(e.loaded / e.total) * 100}%`; });
const scene = new THREE.Scene(), world = location.hash === '#yard' ? buildYard(scene, renderer, quality) : await buildWorld(scene, renderer, phone ? { ...CONFIG.town, ...CONFIG.townTouch } : CONFIG.town), input = new Input(canvas), body = createBody(...world.spawn), safe = new SafeSpot(body), view = new FollowCamera(CONFIG.camera, innerWidth / innerHeight);
const near = (x, z) => world.grid?.near(x, z) ?? world.boxes, valley = !!world.land, moves = new Moves(CONFIG, { near, draft: valley ? draftAt : undefined, limit: valley ? keepInside : undefined }), anchors = valley ? hooks(world.town) : [];
const res = new Resolution(quality, devicePixelRatio);
const local = new URLSearchParams(location.search).get('db') === 'local', net = new Session(CONFIG.net, async () => (local ? createLocalDB() : createFirebaseDB(firebaseConfig)));
let avatars, map, sound, wishYaw = 0, last = performance.now(), avg = 0, frames = 0, sinceScale = 0, shown = 0, hero, aim = null, aimT = 0, story = null, stage = null, people = null, changes = null;
view.yaw = 0;

function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(res.scale); renderer.setSize(w, h, false); view.resize(w / h); }
new ResizeObserver(resize).observe(canvas); resize(); // also catches turning the phone and the address bar sliding away

// --- touch
const $ = (s) => document.querySelector(s), ring = $('#ring'), knob = $('#knob'), tips = $('#tips'), jumpKey = $('#jump'), wireKey = $('#wire'), mark = $('#aim'), full = $('#full'), used = new Set(), root = document.documentElement;
const touchMode = (on) => root.classList.toggle('touch', on);
const controls = new TouchControls(input, {
  view: canvas, jump: jumpKey, wire: wireKey, width: () => canvas.clientWidth,
  show: (s) => { ring.classList.toggle('on', !!s); ring.classList.toggle('sprint', !!s?.sprint); ring.style.left = s ? `${s.x}px` : ''; ring.style.top = s ? `${s.y}px` : ''; const d = s ? Math.hypot(s.dx, s.dy) : 0, k = d > CONFIG.touch.radius ? CONFIG.touch.radius / d : 1; knob.style.transform = s ? `translate(${s.dx * k}px, ${s.dy * k}px)` : ''; },
  used: (w) => { used.add(w); if (used.has('move') && used.has('look')) tips.classList.add('done'); },
}, CONFIG.touch);
root.style.setProperty('--stick', `${CONFIG.touch.radius * 2}px`); touchMode(phone);
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchMode(true); }, true); addEventListener('keydown', () => touchMode(false));
addEventListener('blur', () => controls.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) { controls.release(); input.keys.clear(); input.pull.clear(); } });
for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault()); // no page zoom or long-press menu while playing
if (root.requestFullscreen) { full.hidden = false; full.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen({ navigationUI: 'hide' })).catch(() => {})); }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); $('#lost').hidden = false; }); $('#lost').addEventListener('click', () => location.reload());

// --- lights and races
let goals = null, wonders = null, nearStart = null; const box = (() => { try { return localStorage; } catch { return null; } })(), count = $('#lights'), raceUi = $('#race'), raceText = $('#race span');
if (valley) { const plan = { lights: lights(world.town, CONFIG.goals.lights), courses: courses(world.town), drafts: DRAFTS }; goals = new Goals(CONFIG.goals, plan.lights, plan.courses, box); wonders = new Wonders(scene, plan, phone ? 0.5 : 1); wonders.sync((i) => goals.has(i)); $('#race button').addEventListener('click', () => { if (goals.stop()) map.tell('やめました', 1.6); }); }
/** Put the rewards collected so far into effect, and refresh the counter and the map. */
function rewards() { for (const { set: [a, b, v] } of goals.rewards) CONFIG.moves[a][b] = v; hero.gear.gild(!!CONFIG.moves.glide.gold); count.textContent = `灯 ${goals.got.size} / ${goals.lights.length}`; map.lights = goals.lights.filter((_, i) => !goals.has(i)); map.courses = goals.courses; }
/** Everything the lights and races do in one frame. */
function playGoals(dt) {
  if (!goals) return; for (const e of goals.update(dt, body)) {
    sound?.act(e.type); if (e.type === 'light') { wonders.take(e.i); rewards(); if (e.reward) map.tell(e.reward.say, 4.5); stage.hear(`「${script.PROMISES[e.i]}」`, `花の灯　${e.n} / ${e.total}`, 5.5); } else if (e.type === 'start') map.tell(`${e.course.name}　はじめ`, 2); else if (e.type === 'stop') map.tell('時間切れ', 2);
    else if (e.type === 'finish') { map.tell(`${e.course.name}　${clock(e.time)}${e.best && e.old !== null ? '　自己ベスト' : ''}`, 5); net.finished(goals.courses.indexOf(e.course), e.time); }
  }
  const r = goals.race, by = r ? null : goals.courses.find((c) => Math.hypot(c.rings[0][0] - body.x, c.rings[0][1] - body.y, c.rings[0][2] - body.z) < 9) ?? null; if (by && by !== nearStart) map.tell(`${by.name}　輪をくぐると始まり${goals.best[by.id] ? `　最高 ${clock(goals.best[by.id])}` : ''}`, 3.5); nearStart = by; raceUi.hidden = !r; if (r) { const t = `${r.course.name}　${clock(r.t)}　輪 ${r.i - 1} / ${r.course.rings.length - 1}`; if (raceText.textContent !== t) raceText.textContent = t; } wonders.update(dt, r ?? stage?.race ?? null);
}
/** Where everybody stands now: x, y, z, yaw. */
function spots() { const o = {}; for (const [who, at] of Object.entries(story.people)) o[who] = story.spot(at); return o; }
/** Put the hero somewhere, standing still. */
function place(x, y, z, yaw) { Object.assign(body, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true }); moves.reset(body); hero.yaw = wishYaw = view.yaw = yaw; view.pitch = CONFIG.camera.pitch; hero.cape.reset(); view.snap(body); }
const LABEL = { jump: '跳ぶ', leap: '跳ぶ', open: '翼', close: 'たたむ' };
/** Choose what the wire would reach, show it on the screen, and name the jump button. */
function aiming(dt) {
  if (body.mode === 'wire') aim = null; else if ((aimT -= dt) < 0) { aimT = 0.08; aim = anchors.length ? pickHook(anchors, body, view.yaw, view.pitch, (o, d, m) => rayGrid(world.grid, o, d, m), CONFIG, aim) : null; }
  let on = !!aim; if (on) { const v = new THREE.Vector3(aim.x, aim.y, aim.z).project(view.cam); on = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98; if (on) mark.style.transform = `translate(${((v.x + 1) / 2) * canvas.clientWidth}px, ${((1 - v.y) / 2) * canvas.clientHeight}px)`; }
  mark.classList.toggle('on', on); wireKey.classList.toggle('on', !!aim || body.mode === 'wire'); const t = LABEL[moves.hint(body)]; if (jumpKey.textContent !== t) jumpKey.textContent = t;
}
/** Advance the game by dt seconds. Exposed for tests, which step it without waiting for frames. */
function tick(dt) {
  const inp = input.take(), held = stage?.busy ?? false; if (held) { inp.dx = inp.dy = inp.wheel = 0; inp.jump = inp.wire = inp.pull = false; } const stick = held ? null : input.stick, a = stick ?? (held ? { x: 0, y: 0 } : input.axis()), len = Math.hypot(a.x, a.y);
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw), wx = len ? (a.y * s - a.x * c) / len : 0, wz = len ? (a.y * c + a.x * s) / len : 0;
  if (len) wishYaw = Math.atan2(wx, wz);
  const m = CONFIG.move, wish = { x: wx, z: wz, speed: len ? (stick ? stickSpeed(stick, m, CONFIG.touch) : input.sprint ? m.sprint : input.walk ? m.walk : m.run) : 0, jump: inp.jump, hold: !held && input.keys.has('Space'), sprint: stick ? stick.sprint : input.sprint, wire: inp.wire, pull: inp.pull, aim };
  const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)); let landed = 0;
  for (let i = 0; i < n; i++) { const did = moves.step(body, wish, dt / n); if (did) sound?.act(did); landed = Math.max(landed, body.landed); wish.jump = wish.wire = false; }
  body.landed = landed; if (safe.update(body, dt, world.drown ?? -Infinity)) { moves.reset(body); hero.cape.reset(); view.snap(body); }
  const folk = story ? spots() : null; if (folk && body.grounded) people.push(body, folk);
  hero.update(body, wishYaw, dt);
  const air = body.mode === 'glide' ? { far: CONFIG.camera.farGlide, heading: body.face } : body.mode === 'wire' ? { far: CONFIG.camera.farWire, heading: Math.hypot(body.vx, body.vz) > 4 ? body.face : null } : null;
  const eye = { x: body.x, y: hero.lookY, z: body.z }; view.update(stage?.eye(eye, dt) ?? eye, near(body.x, body.z), inp, air ? Math.hypot(body.vx, body.vy, body.vz) : hero.speed, dt, air); aiming(dt); if (stage) { stage.update(dt); changes.update(dt); } const filmed = stage?.shoot(view.cam);
  hero.root.visible = filmed || view.dist > CONFIG.camera.hideHero; // backed against a wall: look past the hero, not through the head
  net.update(dt, { x: body.x, y: body.y, z: body.z, yaw: hero.yaw, speed: Math.hypot(body.vx, body.vz), vy: body.grounded ? 0 : body.vy, grounded: body.grounded, mode: body.mode, rope: body.rope }); avatars?.update(net, dt, view.cam, { x: body.x, y: hero.lookY, z: body.z });
  map?.update(dt, body, hero.yaw, [...net.others.values()].map((o) => ({ ...(avatars.list.get(o.id)?.at ?? { x: 1e5, z: 1e5 }), name: o.name, color: `#${COLORS[o.color].toString(16).padStart(6, '0')}` }))); sound?.update(dt, body, hero.phase, hero.speed);
  if (stage) { const t = story.talk, l = story.line; people.update(dt, view.cam, folk, { x: body.x, y: body.y, z: body.z }, { who: t?.who ?? null, speaks: Array.isArray(l) ? l[0] : null, names: !stage.busy }); stage.mark(view.cam); }
  playGoals(dt); world.update(dt, view.cam, (filmed && stage.subject) || body); world.sun.target.position.set(body.x, body.y + 0.9, body.z); world.sun.position.copy(world.sun.target.position).addScaledVector(world.sunDir, 40);
}
function frame(now) {
  const ms = Math.max(0, now - last); last = now; // the first frame can be stamped before `last`
  tick(Math.min(ms / 1000, 0.1)); renderer.render(scene, view.cam);
  frames++; avg = avg ? avg + (Math.min(ms, 1000) - avg) * 0.05 : ms;
  sinceScale += ms; shown += ms; if (ms > 250) sinceScale = 0; // a paused or background page says nothing about speed
  // trade resolution for smoothness on slower graphics chips
  if (sinceScale > 1500 && document.visibilityState === 'visible') { if (res.step(avg)) resize(); sinceScale = 0; }
  if (shown > 500) { fpsEl.textContent = `${Math.round(1000 / avg)} fps`; shown = 0; }
}
heroFile.then((h) => {
  hero = h; scene.add(h.root); avatars = new Avatars(scene, h, CONFIG, $('#tags'));
  if (world.land) { // the valley; the test yard has no map, rooms or sound
    map = new WorldMap(world.town, { small: $('#mini'), big: $('#big'), sheet: $('#sheet'), title: $('#title') }); sound = new Sound(world.land); const mute = $('#sound'), flip = () => { const on = sound.toggle(); mute.textContent = on ? '音：入' : '音：切'; mute.setAttribute('aria-pressed', on); };
    mute.addEventListener('click', flip); for (const n of ['pointerup', 'keydown', 'touchend']) addEventListener(n, () => sound.start(), { passive: true }); addEventListener('keydown', (e) => { if (e.target.matches?.('input') || e.repeat) return; if (e.code === 'KeyM') map.toggle(); else if (e.code === 'KeyN') flip(); else if (e.code === 'Escape') map.toggle(false); });
    story = new Story(script, CONFIG.story, (x, z) => topOf(world.town, x, z), box); changes = new Valley(scene, world.live, CONFIG.story.valley, phone ? 0.45 : 1); changes.sound = sound; people = new People(scene, h, script.PEOPLE, CONFIG.story, $('#tags')); stage = new Stage({ story, script, cfg: CONFIG.story, valley: changes, people: { load: () => people.load(avatars.blob) }, hero: h, body, view, map, goals, canvas, place, release: () => { controls.release(); input.keys.clear(); input.pull.clear(); }, sound: () => sound });
    if (story.mode === 'new' && !new URLSearchParams(location.search).get('room')) stage.menu(); else people.load(avatars.blob);
    rewards(); net.onRun = (p, r) => { const c = goals.courses[r.c]; if (c) map.tell(`${p.name}：${c.name}　${clock(r.time)}`, 4); };
    panel(net, { load: () => avatars.load(), paint: (c) => h.dye(c), local });
  } else for (const s of ['#left', '#mini', '#lights']) $(s).hidden = true;
  tick(1 / 60); loading.classList.add('done'); setTimeout(() => loading.remove(), 600); last = performance.now(); renderer.setAnimationLoop(frame);
  window.__game = { THREE, CONFIG, renderer, scene, world, input, controls, body, moves, anchors, goals, wonders, view, hero, net, avatars, map, sound, story, stage, people, valley: changes, place, tick, stats: () => ({ frames, fps: 1000 / avg, scale: res.scale, phone, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}).catch((e) => { console.error(e); window.__fail?.(e); });
