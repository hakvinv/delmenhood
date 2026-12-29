import * as THREE from 'three';

// Gras rund um die Kamera, dort wo das Luftbild Wiese zeigt, und echte Lichtquellen an den nächsten Laternen.
export function makeStimmung(W, scene, touch) {
  // --- Luftbild als grobe Karte im Speicher (rund 2 m je Bildpunkt)
  const maps = [], load = (src, N, uv) => { const e = { uv, N, d: null }; maps.push(e); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, N, N); e.d = g.getImageData(0, 0, N, N).data; cache.clear(); lx = 1e9; }; im.src = src; return e; };
  const l = W.luft, hw = (l.x1 - l.x0) / 2, hh = (l.z1 - l.z0) / 2, cache = new Map(); let lx = 1e9, lz = 1e9;
  for (const a of [0, 1]) for (const b of [0, 1]) load(`luft_${a}${b}.jpg`, 1024, (x, z) => [(x - l.x0 - a * hw) / hw, (z - l.z0 - b * hh) / hh]);
  const far = W.tiles.map(([f, x0, z0, x1, z1, x2, z2]) => { const ux = x1 - x0, uz = z1 - z0, vx = x2 - x0, vz = z2 - z0, D = ux * vz - uz * vx; return { f, cx: x0 + (ux + vx) / 2, cz: z0 + (uz + vz) / 2, uv: (x, z) => [((x - x0) * vz - (z - z0) * vx) / D, ((z - z0) * ux - (x - x0) * uz) / D] }; });
  const pixel = (x, z) => { for (const m of maps) { const [u, v] = m.uv(x, z); if (u < 0 || v < 0 || u >= 1 || v >= 1) continue; if (!m.d) return null; const i = ((v * m.N | 0) * m.N + (u * m.N | 0)) * 4; return [m.d[i], m.d[i + 1], m.d[i + 2]]; } return null; };

  // --- Grasbüschel
  const R = touch ? 15 : 26, STEP = touch ? .55 : .42, MAX = touch ? 2600 : 9000, T = 6, geo = new THREE.BufferGeometry();
  { const p = [], n = [], c = [], ix = []; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < (touch ? 7 : 12); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .27, x = Math.cos(a * 3.1) * d, z = Math.sin(a * 3.1) * d, h = .07 + r() * .13, w = .0075 + r() * .006, L = .03 + r() * .09, ca = Math.cos(a), sa = Math.sin(a), b = p.length / 3; for (const [q, y, o] of [[-1, 0, 0], [1, 0, 0], [-.7, .55, .35], [.7, .55, .35], [0, 1, 1]]) { p.push(x + ca * w * q + sa * L * o, y * h, z - sa * w * q + ca * L * o); n.push(sa * .25, 1, ca * .25); const v = .72 + .62 * y; c.push(v, v, v * .9); } ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix); }
  const un = { gT: { value: 0 }, gC: { value: new THREE.Vector2() }, gR: { value: R } }, mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float gT,gR;uniform vec2 gC;').replace('#include <begin_vertex>', `vec3 transformed=vec3(position);vec2 gp=instanceMatrix[3].xz;float gd=distance(gp,gC);transformed*=1.-smoothstep(gR*.72,gR,gd);
      float gw=sin(gT*1.7+gp.x*.35+gp.y*.22)+.5*sin(gT*3.9+gp.x*1.3);transformed.xz+=vec2(.8,.5)*gw*transformed.y*transformed.y*.75;float near=1.-smoothstep(.15,.75,gd);transformed.xz+=normalize(gp-gC+.001)*near*transformed.y*.9;transformed.y*=1.-near*.6;`); };
  { const f = mat.onBeforeCompile; mat.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); }; }
  const grass = new THREE.InstancedMesh(geo, mat, MAX); grass.count = 0; grass.frustumCulled = false; grass.receiveShadow = true; grass.userData.grounded = true; grass.renderOrder = 1; scene.add(grass);
  const tile = (i, j) => { const k = i + ',' + j; let t = cache.get(k); if (t) return t; t = []; cache.set(k, t); if (cache.size > 900) cache.delete(cache.keys().next().value);
    let s = Math.abs(i * 73856093 ^ j * 19349663) % 2147483646 + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647, n = Math.round(T / STEP);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = i * T + (a + r()) * STEP, z = j * T + (b + r()) * STEP, q = r(), e = r(), c = pixel(x, z); if (!c) continue; const [R0, G0, B0] = c, lu = (R0 + G0 + B0) / 3 + 1, g = (G0 - Math.max(R0, B0)) / lu, dens = Math.min(1, Math.max(0, (g + .035) / .075)) * (B0 > R0 * 1.02 ? 0 : 1) * (lu < 26 ? .4 : 1); if (q > dens) continue; const w = W.road(x, z); if (w && w.d < (w.s.c <= 2 ? 2.5 : w.s.c === 5 ? 8 : .35) || W.inWater(x, z) || Math.hypot(x + 74, z - 203) < 34) continue; t.push(x, z, .7 + e * .75, r() * 6.283, Math.min(1, (R0 * .74 + 30) / 255), Math.min(1, (G0 * .84 + 42) / 255), Math.min(1, (B0 * .42 + 10) / 255)); }
    return t; };
  const d = new THREE.Object3D(), col = new THREE.Color();
  function plant(x, z) { let n = 0; const a = Math.floor((x - R) / T), b = Math.floor((x + R) / T), c = Math.floor((z - R) / T), e = Math.floor((z + R) / T); for (let i = a; i <= b; i++) for (let j = c; j <= e; j++) { if (Math.hypot((i + .5) * T - x, (j + .5) * T - z) > R + 5) continue; const t = tile(i, j); for (let k = 0; k < t.length && n < MAX; k += 7) { d.position.set(t[k], W.height(t[k], t[k + 1]), t[k + 1]); d.rotation.y = t[k + 3]; d.scale.setScalar(t[k + 2]); d.updateMatrix(); grass.setMatrixAt(n, d.matrix); grass.setColorAt(n++, col.setRGB(t[k + 4], t[k + 5], t[k + 6], THREE.SRGBColorSpace)); } } grass.count = n; grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true; }

  // --- Laternenlicht: wenige echte Lichter wandern zu den nächsten Masten und blenden weich über
  const L = touch ? [] : Array.from({ length: 5 }, () => { const p = new THREE.PointLight(0xffb469, 0, 26, 1.25); scene.add(p); return { p, q: null, k: 0 }; }), grid = new Map(), C = 40; for (const q of W.lampen) { const k = Math.floor(q.x / C) + ',' + Math.floor(q.z / C); (grid.get(k) || grid.set(k, []).get(k)).push(q); }
  let lt = 0; const lamps = (x, z, yaw, night, dt) => { if (!L.length) return; if ((lt -= dt) <= 0) { lt = .25; const X = x + Math.sin(yaw) * 9, Z = z + Math.cos(yaw) * 9, c = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(Math.floor(X / C) + i + ',' + (Math.floor(Z / C) + j)) || []) c.push([Math.hypot(q.x - X, q.z - Z), q]); c.sort((a, b) => a[0] - b[0]); const want = new Set(c.slice(0, L.length).map(e => e[1])); for (const l of L) l.keep = want.has(l.q); for (const q of want) if (!L.some(l => l.q === q)) { const l = L.find(l => !l.keep && l.k < .03); if (l) { l.q = q; l.keep = true; l.k = 0; const o = q.k ? .6 : 1.3; l.p.position.set(q.x + Math.sin(q.a || 0) * o, q.k ? 3.8 : 5.7, q.z + Math.cos(q.a || 0) * o); } } }
    for (const l of L) { l.k += ((l.keep ? 1 : 0) - l.k) * Math.min(1, dt * 5); l.p.intensity = l.k * Math.max(0, night - .15) * 42; } };

  return { step(x, z, yaw, night, t, dt, q) {
    un.gT.value = t; un.gC.value.set(x, z); grass.visible = q > 0 && W.snow.value < .4;
    for (const e of far) if (!e.on && Math.abs(e.cx - x) < 700 && Math.abs(e.cz - z) < 700) { e.on = 1; load('ground/' + e.f, 512, e.uv); }
    if (q > 0 && Math.hypot(x - lx, z - lz) > 3.5) { lx = x; lz = z; plant(x, z); } lamps(x, z, yaw, night, dt);
  }, grass, L };
}
