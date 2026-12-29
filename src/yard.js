import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SUN = new THREE.Vector3(-0.55, 0.62, 0.42).normalize();

/** Tiling stone texture (colour + normal) drawn from cell noise. */
function stone({ size = 512, cells = 9, jitter = 0.75, gap = 0.09, base = [150, 141, 128], vary = 26, joint = [84, 78, 66], brick = false, seed = 1 }) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), pts = [];
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) pts.push([x + 0.5 + (rnd() - 0.5) * jitter + (brick && y % 2 ? 0.5 : 0), y + 0.5 + (rnd() - 0.5) * jitter, rnd(), rnd()]);
  const H = new Float32Array(size * size), C = new Uint8ClampedArray(size * size * 4), N = new Uint8ClampedArray(size * size * 4), grain = new Float32Array(size * size).map(() => rnd());
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = (px / size) * cells, y = (py / size) * cells, cx = Math.floor(x), cy = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const gx = (cx + i + cells) % cells, gy = (cy + j + cells) % cells, k = gy * cells + gx, p = pts[k]; let ox = x - (p[0] - gx + cx + i), oy = y - (p[1] - gy + cy + j);
      const d = brick ? Math.max(Math.abs(ox) * 0.82, Math.abs(oy) * 1.02) : Math.hypot(ox, oy); if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
    }
    const e = Math.min(1, Math.max(0, (d2 - d1 - gap * 0.4) / (gap * 2.4))), h = e * e * (3 - 2 * e), g = grain[py * size + px], o = py * size + px, p = pts[id];
    H[o] = h * (0.86 + 0.14 * p[2]) + g * 0.05 - d1 * 0.12 * h;
    for (let c = 0; c < 3; c++) C[o * 4 + c] = joint[c] * (1 - h) + (base[c] + (p[2] - 0.5) * vary * 2 + (c === 0 ? 1 : c === 2 ? -1 : 0) * (p[3] - 0.5) * 6) * h + (g - 0.5) * 20; C[o * 4 + 3] = 255;
  }
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), o = (y * size + x) * 4; N[o] = 127.5 - (dx / l) * 127.5; N[o + 1] = 127.5 + (dy / l) * 127.5; N[o + 2] = 127.5 + (1 / l) * 127.5; N[o + 3] = 255; }
  const T = (a, srgb) => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').putImageData(new ImageData(a, size, size), 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: T(C, true), normalMap: T(N, false) };
}

/** Warm late-afternoon gradient sky with a soft sun and thin clouds. */
function makeSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun;
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1. ), f.x ), f.y ); }
      float fbm( vec2 p ){ float a = .5, s = 0.; for( int i = 0; i < 5; i++ ){ s += a * n( p ); p = p * 2.03 + 17.; a *= .5; } return s; }
      void main(){ vec3 v = normalize( d ); float y = max( v.y, 0. ), s = max( dot( v, sun ), 0. );
        vec3 c = mix( vec3( .80, .76, .68 ), vec3( .30, .50, .78 ), pow( y, .42 ) ); c = mix( c, vec3( .13, .27, .56 ), smoothstep( .35, 1., y ) );
        c += vec3( 1., .72, .42 ) * ( pow( s, 6. ) * .22 + pow( s, 60. ) * .5 ) + vec3( 8., 6.6, 4.6 ) * smoothstep( .9994, .9998, s );
        vec2 q = v.xz / ( v.y + .12 ) * 1.3; float k = smoothstep( .48, .78, fbm( q ) ) * smoothstep( .02, .22, v.y ); c = mix( c, vec3( 1., .95, .88 ) * ( .82 + .3 * s ), k * .75 );
        if( v.y < 0. ) c = mix( vec3( .80, .76, .68 ), vec3( .36, .34, .29 ), 1. - smoothstep( -.12, 0., v.y ) );
        gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
}

/** Build the practice courtyard. Returns collision boxes and the sun light. */
export function buildYard(scene, renderer, cfg) {
  const sky = makeSky(); const skyScene = new THREE.Scene(); skyScene.add(sky); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(skyScene, 0, 1, 1000).texture; pm.dispose(); scene.environmentIntensity = 0.75;
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }); new THREE.CubeCamera(1, 1000, cube).update(renderer, skyScene); scene.background = cube.texture; sky.geometry.dispose(); sky.material.dispose(); // drawn once, then reused
  scene.fog = new THREE.Fog(0xc9c0ae, 45, 260);
  const sun = new THREE.DirectionalLight(0xffe3bd, 3.6), r = cfg.shadowRange; sun.castShadow = true; sun.shadow.mapSize.set(cfg.shadow, cfg.shadow); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.018; sun.shadow.radius = 3; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xbcd2f2, 0x8a7a62, 0.55));
  const cob = stone({ cells: 11, seed: 5, base: [158, 148, 132], vary: 13, joint: [104, 95, 80], gap: 0.07 }), wall = stone({ cells: 6, jitter: 0.16, gap: 0.035, brick: true, base: [182, 170, 148], vary: 11, joint: [138, 126, 107], seed: 9 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ ...cob, roughness: 0.92 })); ground.rotation.x = -Math.PI / 2; ground.geometry.attributes.uv.array.forEach((x, i, a) => { a[i] = x * 170; }); ground.receiveShadow = true; scene.add(ground);
  const boxes = [], parts = { wall: [], cap: [], wood: [] }, mats = { wall: new THREE.MeshStandardMaterial({ ...wall, roughness: 0.9 }), cap: new THREE.MeshStandardMaterial({ ...cob, color: 0xf3efe8, roughness: 0.88 }), wood: new THREE.MeshStandardMaterial({ color: 0x7a5434, roughness: 0.82 }) };
  const add = (x, y, z, w, h, d, m = 'wall') => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; // world-scale texture, two metres a tile
    for (let i = 0; i < uv.count; i++) { const a = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) + z : p.getX(i) + x, b = Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) + z : p.getY(i) + y; uv.setXY(i, a / 2.2, b / 2.2); }
    g.translate(x, y + h / 2, z); // split by material: sides, and top and bottom
    if (m === 'wood') parts.wood.push(g); else for (const [k, faces] of [['wall', [0, 1, 4, 5]], ['cap', [2, 3]]]) { const c = g.clone(), ix = [...g.index.array]; c.setIndex(faces.flatMap((f) => ix.slice(f * 6, f * 6 + 6))); c.clearGroups(); parts[k].push(c); } boxes.push({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2] });
  };
  for (let i = 0; i < 9; i++) add(-6, 0, 5 + i * 0.42, 3, 0.2 * (i + 1), 0.42);           // stairs
  add(-6, 0, 11, 6, 1.8, 4.5); add(-1.2, 0, 11.6, 1.6, 1.8, 1.6); add(2.2, 0, 11.6, 1.6, 2.4, 1.6); add(5.6, 0, 11.6, 1.8, 3.0, 1.8); // platforms to jump between
  add(1.8, 0, 5.2, 1.1, 0.5, 1.1); add(3.6, 0, 5.8, 1.1, 0.95, 1.1); add(5.4, 0, 6.6, 1.3, 1.4, 1.3); // blocks of rising height
  add(7.5, 0, 1.5, 0.45, 0.85, 7); add(9.6, 2.7, 9, 0.35, 0.28, 7, 'wood'); add(9.6, 0, 12.7, 1.4, 2.98, 1.4); add(9.6, 0, 5.2, 1.4, 2.98, 1.4); // low wall, beam between towers
  for (const [x, z, h] of [[-12, 2, 5], [-12, 13, 5], [13.5, 2, 5], [13.5, 14, 5]]) add(x, 0, z, 1.2, h, 1.2);       // pillars
  add(-12, 5, 7.5, 1.3, 0.8, 12.5); add(0.8, 0, 18, 27, 4.2, 1); add(0.8, 4.2, 18, 27.6, 0.3, 1.4);
  for (const k in parts) { const o = new THREE.Mesh(mergeGeometries(parts[k]), mats[k]); o.castShadow = o.receiveShadow = true; scene.add(o); } // one draw call per material
  return { boxes, sun, sunDir: SUN, spawn: [0, 0, 0], update() {} };
}
