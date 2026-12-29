import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createBody, stepBody } from './physics.js';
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

const phone = matchMedia('(hover: none) and (pointer: coarse)').matches, quality = phone ? { ...CONFIG.render, ...CONFIG.renderTouch } : CONFIG.render;
const canvas = document.querySelector('#view'), bar = document.querySelector('#bar'), loading = document.querySelector('#loading'), fpsEl = document.querySelector('#fps');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
const heroFile = Hero.load('assets/hero.glb', CONFIG, (e) => { if (e.total) bar.style.width = `${(e.loaded / e.total) * 100}%`; });
const scene = new THREE.Scene(), world = location.hash === '#yard' ? buildYard(scene, renderer, quality) : await buildWorld(scene, renderer, phone ? { ...CONFIG.town, ...CONFIG.townTouch } : CONFIG.town), input = new Input(canvas), body = createBody(...world.spawn), safe = new SafeSpot(body), view = new FollowCamera(CONFIG.camera, innerWidth / innerHeight);
const res = new Resolution(quality, devicePixelRatio);
const local = new URLSearchParams(location.search).get('db') === 'local', net = new Session(CONFIG.net, async () => (local ? createLocalDB() : createFirebaseDB(firebaseConfig)));
let avatars, map, sound, wishYaw = 0, last = performance.now(), avg = 0, frames = 0, sinceScale = 0, shown = 0, hero;
view.yaw = 0;

function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(res.scale); renderer.setSize(w, h, false); view.resize(w / h); }
new ResizeObserver(resize).observe(canvas); resize(); // also catches turning the phone and the address bar sliding away

// --- touch
const $ = (s) => document.querySelector(s), ring = $('#ring'), knob = $('#knob'), tips = $('#tips'), full = $('#full'), used = new Set(), root = document.documentElement;
const touchMode = (on) => root.classList.toggle('touch', on);
const controls = new TouchControls(input, {
  view: canvas, jump: $('#jump'), width: () => canvas.clientWidth,
  show: (s) => { ring.classList.toggle('on', !!s); ring.classList.toggle('sprint', !!s?.sprint); ring.style.left = s ? `${s.x}px` : ''; ring.style.top = s ? `${s.y}px` : ''; const d = s ? Math.hypot(s.dx, s.dy) : 0, k = d > CONFIG.touch.radius ? CONFIG.touch.radius / d : 1; knob.style.transform = s ? `translate(${s.dx * k}px, ${s.dy * k}px)` : ''; },
  used: (w) => { used.add(w); if (used.has('move') && used.has('look')) tips.classList.add('done'); },
}, CONFIG.touch);
root.style.setProperty('--stick', `${CONFIG.touch.radius * 2}px`); touchMode(phone);
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchMode(true); }, true); addEventListener('keydown', () => touchMode(false));
addEventListener('blur', () => controls.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) { controls.release(); input.keys.clear(); } });
for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault()); // no page zoom or long-press menu while playing
if (root.requestFullscreen) { full.hidden = false; full.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen({ navigationUI: 'hide' })).catch(() => {})); }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); $('#lost').hidden = false; }); $('#lost').addEventListener('click', () => location.reload());

/** Advance the game by dt seconds. Exposed for tests, which step it without waiting for frames. */
function tick(dt) {
  const inp = input.take(), stick = input.stick, a = stick ?? input.axis(), len = Math.hypot(a.x, a.y);
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw), wx = len ? (a.y * s - a.x * c) / len : 0, wz = len ? (a.y * c + a.x * s) / len : 0;
  if (len) wishYaw = Math.atan2(wx, wz);
  const m = CONFIG.move, wish = { x: wx, z: wz, speed: len ? (stick ? stickSpeed(stick, m, CONFIG.touch) : input.sprint ? m.sprint : input.walk ? m.walk : m.run) : 0, jump: inp.jump, hold: input.keys.has('Space') };
  const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)); let landed = 0;
  for (let i = 0; i < n; i++) { stepBody(body, world.grid?.near(body.x, body.z) ?? world.boxes, wish, CONFIG, dt / n); landed = Math.max(landed, body.landed); wish.jump = false; }
  body.landed = landed; if (safe.update(body, dt, world.drown ?? -Infinity)) { hero.cape.reset(); view.snap(body); }
  hero.update(body, wishYaw, dt);
  view.update({ x: body.x, y: hero.lookY, z: body.z }, world.grid?.near(body.x, body.z) ?? world.boxes, inp, hero.speed, dt);
  hero.root.visible = view.dist > CONFIG.camera.hideHero; // backed against a wall: look past the hero, not through the head
  net.update(dt, { x: body.x, y: body.y, z: body.z, yaw: hero.yaw, speed: Math.hypot(body.vx, body.vz), vy: body.grounded ? 0 : body.vy, grounded: body.grounded }); avatars?.update(net, dt, view.cam, { x: body.x, y: hero.lookY, z: body.z });
  map?.update(dt, body, hero.yaw, [...net.others.values()].map((o) => ({ ...(avatars.list.get(o.id)?.at ?? { x: 1e5, z: 1e5 }), name: o.name, color: `#${COLORS[o.color].toString(16).padStart(6, '0')}` }))); sound?.update(dt, body, hero.phase, hero.speed);
  world.update(dt, view.cam, body); world.sun.target.position.set(body.x, body.y + 0.9, body.z); world.sun.position.copy(world.sun.target.position).addScaledVector(world.sunDir, 40);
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
    panel(net, { load: () => avatars.load(), paint: (c) => h.dye(c), local });
  } else for (const s of ['#left', '#mini']) $(s).hidden = true;
  tick(1 / 60); loading.classList.add('done'); setTimeout(() => loading.remove(), 600); last = performance.now(); renderer.setAnimationLoop(frame);
  window.__game = { THREE, CONFIG, renderer, scene, world, input, controls, body, view, hero, net, avatars, map, sound, tick, stats: () => ({ frames, fps: 1000 / avg, scale: res.scale, phone, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}).catch((e) => { console.error(e); window.__fail?.(e); });
