/** All tunable gameplay and presentation values. Units: metres, seconds, radians. */
export const CONFIG = {
  /** climb: steepest walkable slope (rise over run); slide: speed down anything steeper. */
  body: { radius: 0.3, height: 1.8, step: 0.42, snap: 0.3, climb: 1.05, slide: 4 },
  move: { walk: 1.45, run: 4.7, sprint: 6.9, accel: 24, brake: 30, airAccel: 9, turn: 11 },
  jump: { speed: 6.6, gravity: 18, coyote: 0.1, buffer: 0.13, cut: 0.5 },
  /** Ground speed and cycle length each clip was authored at (tools/character/anim.py). */
  gait: { walk: { v: 1.45, T: 1.0 }, run: { v: 4.7, T: 0.64 }, sprint: { v: 6.9, T: 0.54 } },
  cape: { drag: 0.034, friction: 0.055, stiffness: 0.10, gravity: 9.8, wind: 0.5, maxBend: 0.5 },
  camera: { distance: 3.9, min: 1.1, max: 9, height: 1.5, side: 0.35, fov: 52, pitch: 0.2, sensitivity: 0.0024, follow: 14, margin: 0.25, hideHero: 0.6, minWide: 46, maxTall: 70 },
  /** Touch controls. radius: stick size in px; walkUntil/runAt: push strength 0–1; sprintAt/pull: multiples of radius; look: speed against the mouse. */
  touch: { radius: 52, dead: 0.14, walkUntil: 0.45, runAt: 0.85, sprintAt: 1.3, pull: 1.7, stickZone: 0.45, look: 2.2, pinch: 12 },
  /** Town: `density` is the share of blossom and foliage drawn; the still shadow map covers `stillRange` metres around the hero and is redrawn every `stillStep` metres, the near one only the hero. grass: tufts drawn in a square of `span` metres around the camera. */
  town: { density: 1, stillShadow: 4096, heroShadow: 1024, heroRange: 3.2, sky: 1024, mirror: 512, petals: 420, stillRange: 72, stillStep: 14, grass: { count: 30000, span: 54, blades: 6 } },
  townTouch: { density: 0.45, stillShadow: 2048, heroShadow: 512, sky: 512, mirror: 256, petals: 160, stillRange: 50, stillStep: 10, grass: { count: 9000, span: 32, blades: 5 } },
  /** Shared rooms. rate: messages a second while moving; delay/ahead/stale/keepAlive/bubble/timeout in ms; see and tag: metres at which other players and their names are drawn. */
  net: { players: 8, rate: 8, delay: 280, ahead: 260, stale: 8000, keepAlive: 2500, bubble: 5000, timeout: 15000, see: 130, tag: 70 },
  render: { minScale: 0.6, startScale: 1.25, maxScale: 1.5, targetMs: 19, raiseMs: 17.2, shadow: 2048, shadowRange: 13 },
  /** Replaces `render` values on phones and tablets: small sharp screens, weaker graphics. */
  renderTouch: { minScale: 0.8, startScale: 1.5, maxScale: 2, shadow: 1024 },
};
