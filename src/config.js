/** All tunable gameplay and presentation values. Units: metres, seconds, radians. */
export const CONFIG = {
  /** climb: steepest walkable slope (rise over run); slide: speed down anything steeper. */
  body: { radius: 0.3, height: 1.8, step: 0.42, snap: 0.3, climb: 1.05, slide: 4 },
  move: { walk: 1.45, run: 4.7, sprint: 6.9, accel: 24, brake: 30, airAccel: 9, turn: 11 },
  jump: { speed: 6.6, gravity: 18, coyote: 0.1, buffer: 0.13, cut: 0.5 },
  /** Moves beyond walking (moves.js). Speeds in m/s, times in seconds. */
  moves: {
    /** max: highest obstacle that is hopped over at a run. */
    vault: { max: 1.35, time: 0.42 },
    /** gap: distance kept from the wall; reach: highest edge the hands catch, above the feet; rise: a jump faster than this upward does not catch yet; dash: a jump while climbing; out: how fast the body leans past eaves; under: deepest overhang that is climbed round. */
    climb: { speed: 2.3, side: 1.7, fast: 5.4, dash: 0.34, gap: 0.36, reach: 2.15, rise: 3.6, pull: 0.72, out: 2.4, under: 2.1, leap: 5, leapUp: 6.2 },
    /** reel: how fast the wire shortens; pull: extra acceleration toward the hook; up: extra lift on a flat wire, so that the feet clear the ground; fly: time the hook needs; least: shortest pull after a tap; lift/jump: upward speed on letting go; near: distance at which the hero is put on top. */
    wire: { range: 42, low: 3, angle: 0.72, hand: 1.75, gravity: 12, steer: 9, reel: 8, pull: 14, up: 11, max: 17, min: 2, fly: 0.12, least: 0.25, hop: 5.2, lift: 2.4, jump: 6, near: 3.1 },
    /** height: least height above the ground to open the wing; low: the same inside rising air, where a plain jump has to be enough; catch: how hard it stops a fall; soar: speed inside rising air. */
    glide: { height: 1.7, low: 0.35, speed: 10.5, soar: 7, slow: 5.5, dive: 16, sink: 1.55, diveSink: 6, turn: 2, catch: 34, gold: 0 },
    roll: { from: 9.5, speed: 3, time: 0.62 },
  },
  /** Lights and races (goals.js). reach/start: how close the hero must come; again: how far to go before a course can start anew; limit: seconds. A reward changes one value under `moves`. */
  goals: { lights: 40, reach: 1.9, start: 1.5, again: 7, limit: 300, rewards: [
    { at: 8, set: ['wire', 'range', 52], say: 'ワイヤーが遠くまで届くようになった' }, { at: 18, set: ['climb', 'speed', 3.2], say: '壁を速く登れるようになった' }, { at: 28, set: ['glide', 'sink', 1.2], say: '翼がもっと遠くまで運んでくれる' }, { at: 40, set: ['glide', 'gold', 1], say: '谷じゅうの灯があつまった。金の翼をさずかった' },
  ] },
  /** Story. talk/auto: metres at which one can speak to somebody, and at which a talk begins by itself; level: height difference allowed; letters: characters written per second; valley: sail speed (rad/s), then seconds the shower and the storm of petals last, and the tree takes to shed and to sprout; people: metres at which townspeople are drawn, and at which their names show. */
  story: { talk: 2.7, auto: 5.5, level: 2.4, letters: 34, people: 120, names: 16, valley: { sails: 0.42, rain: 75, storm: 19, shed: 14, sprout: 6 } },
  /** Ground speed and cycle length each clip was authored at (tools/character/anim.py). */
  gait: { walk: { v: 1.45, T: 1.0 }, run: { v: 4.7, T: 0.64 }, sprint: { v: 6.9, T: 0.54 } },
  cape: { drag: 0.034, friction: 0.055, stiffness: 0.10, gravity: 9.8, wind: 0.5, maxBend: 0.5 },
  camera: { distance: 3.9, min: 1.1, max: 9, height: 1.5, side: 0.35, fov: 52, pitch: 0.2, sensitivity: 0.0024, follow: 14, margin: 0.25, hideHero: 0.6, minWide: 46, maxTall: 70, idle: 0.7, swing: 1.25, farWire: 1.12, farGlide: 1.6 },
  /** Touch controls. radius: stick size in px; walkUntil/runAt: push strength 0–1; sprintAt/pull: multiples of radius; look: speed against the mouse. */
  touch: { radius: 52, dead: 0.14, walkUntil: 0.45, runAt: 0.85, sprintAt: 1.3, pull: 1.7, stickZone: 0.45, look: 2.2, pinch: 12 },
  /** Town: `density` is the share of blossom and foliage drawn; the still shadow map covers `stillRange` metres around the hero and is redrawn every `stillStep` metres, the near one only the hero. grass: tufts drawn in a square of `span` metres around the camera. */
  town: { density: 1, stillShadow: 4096, heroShadow: 1024, heroRange: 3.2, sky: 1024, mirror: 512, petals: 420, storm: 9000, stillRange: 72, stillStep: 14, grass: { count: 30000, span: 54, blades: 6 } },
  townTouch: { density: 0.45, stillShadow: 2048, heroShadow: 512, sky: 512, mirror: 256, petals: 160, storm: 3400, stillRange: 50, stillStep: 10, grass: { count: 9000, span: 32, blades: 5 } },
  /** Shared rooms. rate: messages a second while moving; delay/ahead/stale/keepAlive/bubble/timeout in ms; see and tag: metres at which other players and their names are drawn. */
  net: { players: 8, rate: 8, delay: 280, ahead: 260, stale: 8000, keepAlive: 2500, bubble: 5000, timeout: 15000, see: 130, tag: 70 },
  render: { minScale: 0.6, startScale: 1.25, maxScale: 1.5, targetMs: 19, raiseMs: 17.2, shadow: 2048, shadowRange: 13 },
  /** Replaces `render` values on phones and tablets: small sharp screens, weaker graphics. */
  renderTouch: { minScale: 0.8, startScale: 1.5, maxScale: 2, shadow: 1024 },
};
