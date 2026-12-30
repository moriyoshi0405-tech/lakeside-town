/** The lakeside town: loads textures, turns the town plan into meshes, and lights it. */
import * as THREE from 'three';
import { buildTown, LEVEL, TREE } from './town/layout.js';
import { Kit, rand } from './town/kit.js';
import { fallingPetals, mountains, SKIES, skyDome, waters } from './town/nature.js';
import { Animals, birds, butterflies, cropSpots, DIM, fire, flags, greenery, lettering, maps, smoke, waterfall } from './town/life.js';

const SUN = new THREE.Vector3(-0.60, 0.53, 0.40).normalize(), HAZE = 0xd9cdb8, wind = { value: 0 };
/** Light by mood: sun and sky lamps, haze, far mountains, share of light on unlit things, and how strongly lamps and windows shine. */
const MOODS = {
  day: { sun: 4.2, sunC: 0xffd9a8, hemi: 0.75, up: 0xc3d6f5, down: 0xb39a78, haze: HAZE, far: [1.28, 1.27, 1.25], dim: 1, lit: 0.95 },
  dusk: { sun: 1.25, sunC: 0xffa078, hemi: 0.72, up: 0x8f8fd0, down: 0x6a4a48, haze: 0x6e4a50, far: [0.4, 0.27, 0.33], dim: 0.3, lit: 2.1 },
};

/**
 * Sunlight uses two shadow maps: one drawn once for everything that stands still, one redrawn each frame for the hero only.
 * The second directional light carries the still map and adds no light of its own.
 */
function twoShadows() {
  const S = THREE.ShaderChunk, a = S.lights_fragment_begin, i = a.indexOf('DirectionalLight directionalLight;'), j = a.indexOf('RE_Direct( directLight', i); if (i < 0 || j < 0 || a.includes('STILL_SHADOW')) return;
  const extra = `#define STILL_SHADOW
		#if UNROLLED_LOOP_INDEX == 0 && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
		directionalLightShadow = directionalLightShadows[ 1 ];
		if ( receiveShadow ) { vec2 rimUv = abs( vDirectionalShadowCoord[ 1 ].xy / vDirectionalShadowCoord[ 1 ].w - .5 ) * 2.; directLight.color *= mix( getShadow( directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] ), 1., smoothstep( .82, .98, max( rimUv.x, rimUv.y ) ) ); }
		#endif
		#if UNROLLED_LOOP_INDEX == 0
		`, end = a.indexOf(';', j) + 1; S.lights_fragment_begin = a.slice(0, j) + extra + a.slice(j, end) + '\n\t\t#endif' + a.slice(end);
}

/** Leaves and petals: one soft normal for both sides, light glowing through, and a little wind. `clear`: metres within which leaves thin out in front of the camera, so that a branch never blocks the view. `life`: uniform with the shares of blossom and of young leaves on the great tree. */
function foliage(m, glow, sway, clear = 0, life = null) {
  m.customProgramCacheKey = () => `foliage ${glow} ${sway} ${clear} ${!!life}`; // the same function makes different shaders; without this three.js would share the first one
  m.onBeforeCompile = (s) => {
    s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat wa = dot( position, vec3( .35, .22, .41 ) ); transformed += vec3( sin( wind * 1.1 + wa ), .4 * sin( wind * 1.7 + wa * 1.7 ), cos( wind * .9 + wa * 1.3 ) ) * ${sway.toFixed(3)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nreflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1., .82, .66 ) * ( ${glow.toFixed(2)} * ( .35 + pow( saturate( dot( - geometryViewDir, directionalLights[ 0 ].direction ) ), 3. ) ) );\n#endif`);
    if (life) { s.uniforms.life = life; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCell;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCell; uniform vec2 life;').replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 q = floor( vCell * 3.7 ); float h = fract( sin( dot( q, vec3( 12.9898, 78.233, 37.719 ) ) ) * 4375.8545 ); if( h >= life.x ){ if( fract( h * 91.7 + q.y * .37 ) >= life.y ) discard; float l = dot( diffuseColor.rgb, vec3( .4, .4, .2 ) ); diffuseColor.rgb = mix( vec3( .20, .42, .06 ), vec3( .46, .66, .16 ), fract( h * 37. ) ) * ( .25 + 1.1 * l ); } }`); }
    if (clear) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\nif( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) > smoothstep( ${clear.toFixed(1)}, ${(clear * 2.4).toFixed(1)}, length( vViewPosition ) ) ) discard;`);
  }; return m;
}

/** Put a geometry's cards (pairs of triangles) in random order, so that drawing only the first part thins it evenly. */
function shuffleCards(g, r) { const a = g.index.array, n = Math.floor(a.length / 6), t = new a.constructor(6); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)) * 6, k = i * 6; t.set(a.subarray(k, k + 6)); a.copyWithin(k, j, j + 6); a.set(t, j); } }

/** Ground: grass, earth, rock and sand mixed by the weights stored in each vertex; fields keep their colour from afar. */
function soil(T, M) {
  const m = new THREE.MeshStandardMaterial({ map: T.grass, normalMap: T.grass_n, roughness: 1, envMapIntensity: 0.8 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { dirtMap: { value: T.dirt }, rockMap: { value: T.rock }, dirtN: { value: T.dirt_n }, rockN: { value: T.rock_n }, cm: { value: M.c }, box: { value: M.box } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 soil; attribute vec3 tint; varying vec4 vS; varying vec3 vT, vW, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = soil; vT = tint; vW = position; vN = normal;').replace('#include <uv_vertex>', 'vMapUv = position.xz / 3.1; vNormalMapUv = vMapUv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vS; varying vec3 vT, vW, vN; uniform sampler2D dirtMap, rockMap, dirtN, rockN, cm; uniform vec4 box; vec3 mixW;\nvec4 side( sampler2D t, float k ){ vec3 a = abs( vN ); return a.x > a.z ? texture2D( t, vW.zy * k ) : texture2D( t, vW.xy * k ); }')
      .replace('#include <map_fragment>', `vec2 gu = vW.xz; vec3 g = texture2D( map, gu / 3.1 ).rgb * .6 + texture2D( map, gu.yx / 11.7 ).rgb * .4; vec3 d = texture2D( dirtMap, gu / 2.7 ).rgb; float D = length( cameraPosition - vW ); vec3 rk = mix( side( rockMap, .22 ).rgb * .65 + side( rockMap, .061 ).rgb * .35, side( rockMap, .061 ).rgb * .35 + side( rockMap, .0173 ).rgb * .65, smoothstep( 30., 120., D ) ); rk *= .62 + 2.1 * side( rockMap, .0051 ).g + .10 * sin( vW.y * 1.15 + vW.x * .06 + 2. * sin( vW.z * .045 ) );
        float gl = dot( g, vec3( .3, .6, .1 ) ), k1 = smoothstep( .32, .68, vS.x + ( gl - .12 ) * 1.6 ), k2 = smoothstep( .35, .65, vS.y + ( dot( rk, vec3( .33 ) ) - .2 ) * .8 ); mixW = vec3( k1, k2, vS.z );
        vec3 far = vec3( 0. ); float fw = 0.; vec4 cv = texture2D( cm, ( gu - box.xy + .5 ) / vec2( textureSize( cm, 0 ) ) ); float kind = texelFetch( cm, ivec2( clamp( gu - box.xy + .5, vec2( 0. ), vec2( textureSize( cm, 0 ) - 1 ) ) ), 0 ).g * 255.; if( kind > .5 && kind < 2.5 ){ far = kind < 1.5 ? vec3( .52, .36, .11 ) : vec3( .27, .18, .40 ); fw = smoothstep( 52., 78., D ) * cv.r; }
        vec3 col = g * vT * vec3( 1.9, 2.35, 2.2 ); col = mix( col, d * vec3( 1.9, 1.75, 1.6 ), k1 ); col = mix( col, rk * vec3( 1.75, 1.7, 1.65 ), k2 ); col = mix( col, d * vec3( 2.6, 2.7, 2.9 ), vS.z * .85 ); col = mix( col, far, fw ); diffuseColor.rgb = col * vS.w * ( 1. - .45 * smoothstep( -2.2, -2.5, vW.y ) );`)
      .replace('#include <normal_fragment_maps>', `vec3 mapN = mix( texture2D( normalMap, vW.xz / 3.1 ).xyz, texture2D( dirtN, vW.xz / 2.7 ).xyz, mixW.x ); mapN = mix( mapN, side( rockN, .22 ).xyz, mixW.y ) * 2. - 1.; mapN.xy *= mix( .8, 1.3, mixW.y ); normal = normalize( tbn * mapN );`);
  }; return m;
}

/** Load the town and add it to the scene. Resolves when everything is ready to draw. @param {object} cfg CONFIG.town */
export async function buildWorld(scene, renderer, cfg) {
  twoShadows(); const loader = new THREE.TextureLoader(), tex = async (name, srgb = true) => { const t = await loader.loadAsync(`assets/town/${name}.webp`).catch(() => { throw new Error(`画像「${name}」を読み込めません`); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const names = ['cobble', 'wall', 'plaster', 'timber', 'planks', 'roof', 'bark', 'grass', 'dirt', 'rock'], T = Object.fromEntries((await Promise.all([...names.map(async (n) => [n, await tex(n)]), ...names.map(async (n) => [n + '_n', await tex(n + '_n', false)]), (async () => ['water', await tex('water_n', false)])(), (async () => ['blossom', await tex('blossom')])(), (async () => ['leaves', await tex('leaves')])(), (async () => ['pine', await tex('pine')])()])));
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o }), gain = (r, g, b) => new THREE.Color(r, g, b), skin = (n, k, o = {}) => std({ map: T[n], normalMap: T[n + '_n'], normalScale: new THREE.Vector2(k, k), ...o }); // gains lift dark textures so the vertex tint decides the colour
  const life = { value: new THREE.Vector2(1, 0) }, M = {
    cobble: skin('cobble', 0.9, { roughness: 0.78, color: gain(1.45, 1.45, 1.5) }), wall: skin('wall', 1, { roughness: 0.92, color: gain(1.35, 1.38, 1.5) }), plaster: skin('plaster', 0.7, { roughness: 0.95 }), timber: skin('timber', 0.8, { roughness: 0.82, color: gain(4.2, 6.6, 11) }), planks: skin('planks', 0.8, { roughness: 0.8, color: gain(2.9, 4.2, 6.6) }), roof: skin('roof', 1, { roughness: 0.8, color: gain(1.95, 1.95, 2) }), bark: skin('bark', 1.2, { color: gain(1.9, 1.9, 2.1) }), grass: skin('grass', 0.8, { roughness: 1, color: gain(1.7, 2.1, 2.1) }),
    glass: std({ roughness: 0.12, metalness: 0.35, envMapIntensity: 1.5 }), lit: std({ roughness: 0.4, emissive: 0xff9d3c, emissiveIntensity: 0.95 }), iron: std({ color: 0x35322f, roughness: 0.55, metalness: 0.7 }), brass: std({ color: 0xc9973f, roughness: 0.35, metalness: 0.85 }), paint: std({ roughness: 0.7 }), pool: std({ color: 0x2c4442, roughness: 0.1, envMapIntensity: 1.2 }), spray: std({ color: 0xe8f4f6, roughness: 0.2, transparent: true, opacity: 0.55 }),
    rock: skin('rock', 1.2, { roughness: 0.95, color: gain(1.8, 1.75, 1.7) }), straw: std({ normalMap: T.grass_n, roughness: 1 }), label: std({ map: lettering(), roughness: 0.8 }), fur: std({ roughness: 1 }),
    pine: foliage(std({ map: T.pine, alphaTest: 0.4, color: gain(1.9, 2.1, 1.7), side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.6 }), 0.28, 0.04, 2.2),
    cloth: std({ roughness: 0.95, side: THREE.DoubleSide }), petal: std({ side: THREE.DoubleSide, roughness: 1 }),
    leaf: foliage(std({ map: T.leaves, alphaTest: 0.42, color: gain(2.1, 1.9, 2.4), side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.6 }), 0.55, 0.03, 2.2), flower: foliage(std({ map: T.blossom, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 }), 0.35, 0.03), blossom: foliage(std({ map: T.blossom, alphaTest: 0.40, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.8 }), 0.75, 0.07, 4.5, life),
  };
  for (const m of Object.values(M)) m.color.multiplyScalar(2); // the kit stores colours at half brightness
  // sky, drawn once per mood into the same cube
  const cube = new THREE.WebGLCubeRenderTarget(cfg.sky, { type: THREE.HalfFloatType }); let env = null; const paint = (name) => { const dome = skyDome(SUN, SKIES[name]), s = new THREE.Scene(); s.add(dome); new THREE.CubeCamera(1, 1000, cube).update(renderer, s); const pm = new THREE.PMREMGenerator(renderer), old = env; env = pm.fromCubemap(cube.texture); scene.environment = env.texture; pm.dispose(); old?.dispose(); dome.geometry.dispose(); dome.material.dispose(); }; paint('day'); scene.background = cube.texture; scene.environmentIntensity = 0.95; scene.fog = new THREE.FogExp2(HAZE, 0.0021);
  // light
  const sun = new THREE.DirectionalLight(0xffd9a8, 4.2), still = new THREE.DirectionalLight(0xffffff, 0), r = cfg.heroRange; sun.castShadow = still.castShadow = true; sun.shadow.mapSize.set(cfg.heroShadow, cfg.heroShadow); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2;
  still.shadow.mapSize.set(cfg.stillShadow, cfg.stillShadow); const R = cfg.stillRange; Object.assign(still.shadow.camera, { left: -R, right: R, top: R * 0.8, bottom: -R * 0.8, near: 10, far: 260 }); still.shadow.bias = -0.0006; still.shadow.normalBias = 0.05; still.shadow.radius = 1.6; still.target.position.set(0, 4, 14); still.position.copy(still.target.position).addScaledVector(SUN, 110); const hemi = new THREE.HemisphereLight(0xc3d6f5, 0xb39a78, 0.75); scene.add(sun, sun.target, still, still.target, hemi);
  // town and valley
  const town = buildTown({ density: cfg.density }), G = maps(town.land, town.cover), solid = [], small = [], thin = [], fallen = [], parts = {}, mix = rand(2), bare = new Set(['cobble', 'petal', 'grass', 'spray', 'pool', 'glass', 'label']), fine = { paint: 85, iron: 75, brass: 90, cloth: 120, flower: 110, petal: 60, label: 45, glass: 170, spray: 60 };
  const put = (geometry, mat, name) => { const o = new THREE.Mesh(geometry, mat); o.name = name; o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); return o; };
  for (const mat of Object.keys(town.kit.parts)) { for (const c of town.kit.cells(mat, mat === 'leaf' || mat === 'pine' || mat === 'bark' ? 48 : 64)) { const o = put(c.geometry, M[mat], mat); if (!bare.has(mat)) solid.push(o); if (mat === 'petal') fallen.push(o); if (mat === 'leaf' || mat === 'pine') { shuffleCards(c.geometry, mix); thin.push(o); } if (fine[mat]) small.push([o, fine[mat] * (cfg.density < 1 ? 0.75 : 1) + c.geometry.boundingSphere.radius]); } town.kit.parts[mat] = null; }
  const earth = soil(T, G); for (const t of town.ground) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 4, true)); g.setAttribute('soil', new THREE.BufferAttribute(t.soil, 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(t.tint, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((t.pos.length / 3) * 2), 2)); g.setIndex(new THREE.BufferAttribute(t.idx, 1)); put(g, earth, 'ground'); } town.ground = null;
  const far = mountains(SUN, HAZE, cfg.density < 1 ? 0.62 : 1); scene.add(far);
  // moving parts: the water wheel turns by itself, the others are moved by the story (valley.js)
  const spinning = town.moving.map((w) => { const k = new Kit(), g = new THREE.Group(), s = new THREE.Group(); w.build(k); for (const mat of Object.keys(k.parts)) for (const c of k.cells(mat, 1e6)) { const o = new THREE.Mesh(c.geometry, M[mat]); o.receiveShadow = true; o.userData.lit = mat === 'lit'; s.add(o); } (parts[w.name] ??= []).push(s); g.position.set(...w.at); g.rotation.y = w.yaw; g.add(s); scene.add(g); return [s, w.name === 'wheel' ? w.speed : 0]; });
  // the still shadow map follows the hero in steps; everything solid is redrawn into it only then
  const snap = new THREE.Vector3(1e6, 0, 0), side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), upA = new THREE.Vector3().crossVectors(SUN, side), px = (2 * R) / cfg.stillShadow; let drawn = false;
  const aim = (x, y, z) => { const p = new THREE.Vector3(x, y, z), a = Math.round(p.dot(side) / px) * px, b = Math.round(p.dot(upA) / px) * px, c = p.dot(SUN); still.target.position.set(0, 0, 0).addScaledVector(side, a).addScaledVector(upA, b).addScaledVector(SUN, c); still.position.copy(still.target.position).addScaledVector(SUN, 130); still.target.updateMatrixWorld(); still.updateMatrixWorld(); snap.set(x, y, z); for (const o of solid) o.castShadow = true; still.shadow.needsUpdate = true; drawn = true; };
  still.shadow.autoUpdate = false; aim(0, 3, 8);
  const mirror = new THREE.WebGLCubeRenderTarget(cfg.mirror, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eye = new THREE.CubeCamera(0.5, 1100, mirror); eye.position.set(-15, LEVEL.water + 2, 86); const reflect = () => { scene.add(eye); eye.update(renderer, scene); scene.remove(eye); }; reflect();
  // water, plants, animals and other things that move
  const time = { value: 0 }, water = waters({ mirror: mirror.texture, sky: cube.texture, ripples: T.water, ground: G.h, land: town.land, sun: SUN, y: LEVEL.water, haze: HAZE }); water.material.uniforms.t = time; scene.add(water); const petals = fallingPetals(cfg.petals, [TREE[0], 0, TREE[1] - 2], 19, 15, rand(3)); petals.material.uniforms.t = time; const storm = fallingPetals(cfg.storm, [TREE[0], 0, TREE[1]], 24, 21, rand(9), 0.075, 22); storm.visible = false; scene.add(petals, storm);
  const grass = greenery(G, wind, cfg.grass), crops = cropSpots(cfg.density).map((f) => { const c = greenery(G, wind, { ...cfg.grass, blades: 4, type: f.type }, f.spots); c.u.eye = grass.u.eye; c.u.feet = grass.u.feet; scene.add(c.mesh); return [f, c.mesh]; }); scene.add(grass.mesh, smoke(town.smoke, time), fire(town.fires, time), waterfall(town.falls, time), birds(time), butterflies(G, time, grass.u.eye), flags(town.flags, time)); const animals = new Animals(town.land, town.herd, M.fur); scene.add(animals.root);
  /** Change the light of the whole valley. Takes a moment, so do it while the screen is dark. @param {'day'|'dusk'} name @returns {{sun:number, hemi:number}} lamp strengths */
  const mood = (name) => { const m = MOODS[name]; paint(name); sun.color.setHex(m.sunC); sun.intensity = m.sun; hemi.color.setHex(m.up); hemi.groundColor.setHex(m.down); hemi.intensity = m.hemi; scene.fog.color.setHex(m.haze); far.material.color.setRGB(...m.far); DIM.value = m.dim; water.material.uniforms.dim.value = m.dim; water.material.uniforms.haze.value.setHex(m.haze); M.lit.emissiveIntensity = m.lit; water.visible = false; reflect(); water.visible = true; return { sun: m.sun, hemi: m.hemi }; };
  let look = 0; const at = new THREE.Vector3(), C = town.cover, grows = (x, z, h) => { for (let i = -h; i <= h; i += h / 2) for (let j = -h; j <= h; j += h / 2) { const a = Math.round(x + i - C.x0), b = Math.round(z + j - C.z0); if (a >= 0 && b >= 0 && a < C.w && b < C.h && C.px[(b * C.w + a) * 4] > 0) return true; } return false; };
  return { boxes: town.kit.boxes, grid: town.grid, sun, sunDir: SUN, spawn: [0, 0, -9], drown: LEVEL.water - 0.7, town, land: town.land, places: true, live: { mood, parts, life, petals, storm, fallen, sun, hemi, lit: M.lit, dark: M.glass, beam: town.beam, postY: town.moving.find((w) => w.name === 'post').at[1] - 0.03 },
    /** Advance everything that moves. @param {number} dt seconds @param {THREE.Camera} cam @param {{x:number,y:number,z:number}} hero */
    update(dt, cam, hero) {
      wind.value += dt; time.value += dt; for (const [s, v] of spinning) s.rotation.z += v * dt; animals.update(dt); if (drawn && still.shadow.needsUpdate === false) { for (const o of solid) o.castShadow = false; drawn = false; }
      if (!hero) return; at.set(hero.x, hero.y, hero.z); grass.u.eye.value.copy(cam.position); grass.u.feet.value.copy(at); grass.cull(cam, grows); if (!drawn && Math.hypot(at.x - snap.x, (at.y - snap.y) * 1.5, at.z - snap.z) > cfg.stillStep) aim(at.x, at.y + 3, at.z);
      if ((look -= dt) < 0) { look = 0.25; for (const [o, d] of small) o.visible = !o.userData.off && o.geometry.boundingSphere.center.distanceTo(cam.position) < d; for (const o of thin) { const b = o.geometry.boundingSphere, d = b.center.distanceTo(cam.position) - b.radius, n = o.geometry.index.count / 6; o.geometry.setDrawRange(0, Math.ceil(n * (d < 45 ? 1 : d < 90 ? 0.62 : 0.4)) * 6); } for (const [f, o] of crops) o.visible = Math.hypot(f.x - cam.position.x, f.z - cam.position.z) < 98; }
    } };
}
