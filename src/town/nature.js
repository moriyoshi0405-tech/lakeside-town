/** Sky, far mountains, lake and drifting petals. */
import * as THREE from 'three';

const NOISE = `float h( vec3 p ){ p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float n( vec3 x ){ vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( h( i ), h( i + vec3( 1, 0, 0 ) ), f.x ), mix( h( i + vec3( 0, 1, 0 ) ), h( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h( i + vec3( 0, 0, 1 ) ), h( i + vec3( 1, 0, 1 ) ), f.x ), mix( h( i + vec3( 0, 1, 1 ) ), h( i + 1. ), f.x ), f.y ), f.z ); }`;

/** Colours of the sky by mood: near the horizon, higher up, overhead, around the sun, shaded and lit cloud; `disc` is the brightness of the sun itself, `low` puts it on the horizon. */
export const SKIES = {
  day: { a: [0.93, 0.83, 0.68], b: [0.36, 0.56, 0.82], c: [0.12, 0.27, 0.58], g: [1, 0.7, 0.38], s: [0.52, 0.56, 0.68], l: [1.32, 1.12, 0.9], disc: 1, low: false },
  dusk: { a: [0.86, 0.38, 0.2], b: [0.2, 0.17, 0.34], c: [0.025, 0.04, 0.13], g: [1, 0.36, 0.12], s: [0.1, 0.09, 0.17], l: [0.62, 0.27, 0.22], disc: 0, low: true },
};
/** Sky with lit cumulus. Costly, so it is drawn into a cube once per mood and reused. */
export function skyDome(sun, mood = SKIES.day) {
  return new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: mood.low ? new THREE.Vector3(sun.x, 0.05, sun.z).normalize() : sun }, disc: { value: mood.disc }, ...Object.fromEntries([['a', 'cA'], ['b', 'cB'], ['c', 'cC'], ['g', 'cG'], ['s', 'cS'], ['l', 'cL']].map(([k, n]) => [n, { value: new THREE.Vector3(...mood[k]) }])) },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, cA, cB, cC, cG, cS, cL; uniform float disc; ${NOISE}
      float fbm( vec3 p ){ float a = .5, s = 0.; for( int i = 0; i < 5; i++ ){ s += a * n( p ); p = p * 2.07 + 11.3; a *= .5; } return s; }
      float dens( vec3 p ){ float y = ( p.y - 1. ) / .62; if( y < 0. || y > 1. ) return 0.; float big = n( vec3( p.xz * .42, 3. ) ); float shape = fbm( p * vec3( 1.25, 1.9, 1.25 ) ); return clamp( ( shape - mix( .66, .47, smoothstep( .25, .75, big ) ) - .16 * y * y ) * 7., 0., 1. ) * smoothstep( 0., .10, y ); }
      vec3 air( vec3 v ){ float y = max( v.y, 0. ), s = max( dot( v, sun ), 0. ); vec3 c = mix( cA, cB, pow( y, .40 ) ); c = mix( c, cC, smoothstep( .28, 1., y ) ); return c + cG * ( pow( s, 5. ) * .26 + pow( s, 40. ) * .45 ); }
      void main(){ vec3 v = normalize( d ); vec3 c = air( v ); float s = max( dot( v, sun ), 0. ); c += disc * vec3( 9., 7.2, 4.8 ) * smoothstep( .9993, .9998, s );
        if( v.y > .035 ){ float t0 = 1. / v.y, t1 = 1.62 / v.y, st = ( t1 - t0 ) / 20., T = 1.; vec3 L = vec3( 0. ); float t = t0 + st * h( v * 400. );
          for( int i = 0; i < 20; i++ ){ vec3 p = v * t; float q = dens( p ); if( q > .01 ){ float sh = dens( p + sun * .09 ) + dens( p + sun * .22 ) * 1.3; float a = 1. - exp( - q * min( st, .12 ) * 26. ); float lit = exp( - sh * 1.25 ); vec3 col = mix( cS, cL, lit ) + cG * vec3( 1., 1.07, 1.18 ) * pow( s, 10. ) * lit * .8; L += T * a * col; T *= 1. - a; } t += st; if( T < .02 ) break; }
          float far = smoothstep( .035, .16, v.y ); c = mix( c, c * T + L, far * .96 ); }
        if( v.y < 0. ) c = mix( cA, cA * vec3( .45, .48, .5 ), 1. - smoothstep( -.14, 0., v.y ) );
        gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
}

/** Ring of wooded hills and snowy mountains around the lake, with haze painted in. */
export function mountains(sun, haze, fine = 1) {
  const na = Math.round(420 * fine), nr = Math.round(72 * fine), R0 = 290, R1 = 860, pos = [], col = [], idx = [], hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const ridged = (x, y) => { let a = 0.5, s = 0, w = 1; for (let o = 0; o < 6; o++) { let q = 1 - Math.abs(noise(x, y) * 2 - 1); q *= q * w; w = Math.min(1, q * 1.8); s += a * q; a *= 0.5; x = x * 2.03 + 7.7; y = y * 2.03 - 3.1; } return s; }, ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const H = (x, z) => { const r = Math.hypot(x, z + 40), shore = R0 + 32 * (noise(x * 0.012 + 5, z * 0.012) - 0.5) * 2, near = ss(shore, shore + 90, r), far = ss(400, 660, r); return -6 + near * (12 + 46 * ridged(x * 0.0075 + 3, z * 0.0075)) + far * 250 * ridged(x * 0.0031 + 9.2, z * 0.0031 + 1.4) ** 0.92; };
  const P = (i, j) => { const a = (i / na) * Math.PI * 2, r = R0 - 25 + (R1 - R0) * (j / nr) ** 1.25, x = Math.sin(a) * r, z = Math.cos(a) * r - 40; return [x, H(x, z), z]; }, C = (h) => new THREE.Color(h), forest = C(0x4c5f34), meadow = C(0x7f8a4c), rock = C(0x857c74), snow = C(0xf4f2f2), hz = C(haze), blue = C(0xa3b9d2), glow = C(0xf3e4cd), air = new THREE.Color(), c = new THREE.Color(), pts = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) pts.push(P(i, j)); const at = (i, j) => pts[Math.max(0, Math.min(nr, j)) * (na + 1) + (i + na) % na];
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
    const [x, y, z] = pts[j * (na + 1) + i], A = at(i + 1, j), B = at(i - 1, j), D = at(i, j + 1), E = at(i, j - 1), u = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], w = [D[0] - E[0], D[1] - E[1], D[2] - E[2]]; let nx = w[1] * u[2] - w[2] * u[1], ny = w[2] * u[0] - w[0] * u[2], nz = w[0] * u[1] - w[1] * u[0]; const l = Math.hypot(nx, ny, nz) * Math.sign(ny || 1); nx /= l; ny /= l; nz /= l; const lit = Math.max(0, nx * sun.x + ny * sun.y + nz * sun.z), v = 0.6 * noise(x * 0.034, z * 0.034) + 0.4 * noise(x * 0.09, z * 0.09), r = Math.hypot(x, z + 40); pos.push(x, y, z);
    c.copy(forest).lerp(meadow, ss(0.52, 0.78, noise(x * 0.02, z * 0.02)) * ss(0.75, 0.95, ny)).lerp(rock, Math.max(ss(70, 125, y + v * 30), ss(0.72, 0.5, ny) * ss(20, 60, y))).lerp(snow, ss(118, 160, y + v * 34) * ss(0.42, 0.66, ny)); c.multiplyScalar((0.46 + 1.15 * lit) * (0.88 + 0.24 * v)); const toSun = Math.max(0, (x * sun.x + (z + 40) * sun.z) / (r * Math.hypot(sun.x, sun.z))) ** 2; air.copy(hz).lerp(blue, ss(-5, 95, y)).lerp(glow, 0.62 * toSun); c.lerp(air, Math.min(0.78, (1 - Math.exp(-(r - 100) / 560)) * (1.0 - 0.22 * ss(40, 190, y)) + 0.12 * toSun)); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + 1, q = a + na + 1; idx.push(a, q, b, b, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.28, 1.27, 1.25), fog: false, side: THREE.DoubleSide }));
}

/**
 * Lake and river in one sheet. Shallows are clear, banks have a line of foam, and open water mirrors a cube picture.
 * @param {{mirror:THREE.Texture, sky:THREE.Texture, ripples:THREE.Texture, ground:THREE.Texture, land:object, sun:THREE.Vector3, y:number, haze:number}} o
 */
export function waters(o) {
  const L = o.land, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { cube: { value: o.mirror }, sky: { value: o.sky }, nm: { value: o.ripples }, gm: { value: o.ground }, box: { value: new THREE.Vector4(L.x0, L.z0, L.nx, L.nz) }, lvl: { value: o.y }, t: { value: 0 }, sun: { value: o.sun }, haze: { value: new THREE.Color(o.haze) }, dim: { value: 1 } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4( position, 1. ); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform samplerCube cube, sky; uniform sampler2D nm, gm; uniform vec4 box; uniform float t, lvl, dim; uniform vec3 sun, haze;
      vec2 r( vec2 u ){ return texture2D( nm, u ).xy * 2. - 1.; }
      float g1( ivec2 i ){ return texelFetch( gm, clamp( i, ivec2( 0 ), ivec2( box.zw ) - 1 ), 0 ).r; }
      float ground( vec2 p ){ vec2 u = ( p - box.xy ) * .5, f = fract( u ); ivec2 i = ivec2( floor( u ) ); return mix( mix( g1( i ), g1( i + ivec2( 1, 0 ) ), f.x ), mix( g1( i + ivec2( 0, 1 ) ), g1( i + ivec2( 1, 1 ) ), f.x ), f.y ); }
      void main(){ vec3 v = cameraPosition - w; float D = length( v ); v /= D; vec2 p = w.xz; float open = smoothstep( 44., 74., p.y ), depth = max( 0., lvl - ground( p ) ); if( p.y > box.y + box.w * 2. - 3. ) depth = 6.;
        vec2 flow = mix( vec2( .035, .004 ), vec2( .006, .004 ), open );
        vec2 q = r( p * .021 + flow * t ) * .9 + r( p.yx * .057 - vec2( .011, .007 ) * t ) * .7 + r( p * .19 + vec2( -.02, .031 ) * t ) * .45 * exp( - D * .018 );
        vec3 n = normalize( vec3( q.x, 9. + D * .05, q.y ) ), R = reflect( - v, n ); R.y = abs( R.y ) + .004;
        float f = .025 + .975 * pow( 1. - max( dot( v, n ), 0. ), 5. ); vec3 m = mix( textureCube( sky, R ).rgb * .86, textureCube( cube, R ).rgb, open );
        float deepness = 1. - exp( - depth * .62 ); vec3 body = mix( vec3( .16, .30, .25 ), vec3( .018, .072, .088 ), smoothstep( 0., 1., deepness ) ) * ( .8 + .5 * max( dot( n, sun ), 0. ) ) * dim;
        float k = clamp( f * 1.06, 0., 1. ); vec3 c = mix( body, m, k ); float a = max( mix( .28, .985, deepness ), k );
        float lap = depth + .10 * sin( t * .9 + p.x * .31 + p.y * .23 ) + .16 * q.x; float foam = smoothstep( .30, .04, lap ) * ( .45 + .55 * smoothstep( -.2, .6, r( p * .37 + t * .02 ).x + r( p * .11 ).y ) ); c = mix( c, vec3( .93, .95, .94 ) * dim, foam * .8 ); a = max( a, foam * .85 ) * smoothstep( 0., .05, depth );
        vec3 n2 = normalize( vec3( q.x * 2.4, 9., q.y * 2.4 ) ); float g = pow( max( dot( reflect( - v, n2 ), sun ), 0. ), 420. ); c += vec3( 1., .80, .52 ) * g * 5. * dim * dim;
        c = mix( c, haze, 1. - exp( - max( D - 40., 0. ) * .0016 ) );
        gl_FragColor = vec4( c, a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const g = new THREE.PlaneGeometry(1000, 640, 1, 1); g.rotateX(-Math.PI / 2); const s = new THREE.Mesh(g, m); s.position.set(0, o.y, 210); s.renderOrder = 1; s.name = 'water'; return s;
}

/** Petals falling around a centre point; all motion is in the shader. `far`: metres beyond which a petal keeps its size on the screen instead of shrinking (0: never), so that a storm of them still shows from across the lake. */
export function fallingPetals(count, centre, radius, height, r, size = 0.05, far = 0) {
  const g = new THREE.BufferGeometry(), p = [], s = [], uv = [], ix = []; for (let i = 0; i < count; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * radius, seed = [r(), r(), r(), 0.6 + r() * 0.8]; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(centre[0] + Math.cos(a) * q, 0, centre[2] + Math.sin(a) * q); s.push(...seed); uv.push(u, v); } const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(s, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, H: { value: height }, n: { value: 1 }, sz: { value: size }, far: { value: far > 0 ? 1 / far : 0 } },
    vertexShader: 'attribute vec4 seed; uniform float t, H, n, sz, far; varying vec2 u; varying float k; void main(){ u = uv; float f = fract( seed.x + t * .055 * seed.w ), a = t * ( 1.1 + seed.y * 1.6 ) + seed.z * 40.; vec3 p = position; p.y = H * ( 1. - f ) + .02; p.x += sin( a * .55 ) * .9 + f * 3.5 * ( seed.y - .2 ); p.z += cos( a * .43 ) * .8 + f * 2.2; vec3 X = normalize( vec3( cos( a ), sin( a * 1.3 ) * .8, sin( a ) ) ), Y = normalize( cross( X, vec3( sin( a * .7 ), .6, cos( a * .9 ) ) ) ); p += ( X * uv.x + Y * uv.y * .72 ) * sz * clamp( distance( p, cameraPosition ) * far, 1., 3.4 ) * smoothstep( 0., .04, f ) * seed.w * smoothstep( .8, 3., distance( p, cameraPosition ) ) * smoothstep( 0., .06, n * 1.06 - fract( seed.z * 7.31 + seed.y ) ); k = .78 + .22 * abs( Y.y ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }',
    fragmentShader: 'varying vec2 u; varying float k; void main(){ if( dot( u, u ) > 1. || ( u.x > .72 && abs( u.y ) < .16 ) ) discard; gl_FragColor = vec4( mix( vec3( .96, .50, .60 ), vec3( 1., .74, .80 ), u.x * .5 + .5 ) * k, 1. );\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
