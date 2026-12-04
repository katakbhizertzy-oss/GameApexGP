// Circuit scenery: track surface, kerbs, barriers + ad boards, catch fences, tyre walls, grandstands with crowd, pit building,
// start gantry with lights, trees, hills, props (ferris wheel, pagoda, torii, villas, campanile, bridges). Built procedurally (no external assets).
// Visuals only: the track is flat for physics. One builder, three themes (src/themes.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Track } from './sim.js';
import { THEMES } from './themes.js';
import { treeVariants, matSpec, triScale } from './scenery.js';

const mkRng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TC = new Map(); // tekstur prosedural di-cache antar-sirkuit (tidak ikut dibuang saat arena diganti)
const cached = (key, make) => { let v = TC.get(key); if (!v) { v = make(); TC.set(key, v); } return v; };
let ANI = 8;
const tex = (w, h, fn, rx = 1, ry = 1, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANI; return t; };
const std = o => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o });
const grain = (g, w, h, base, amp, n = 1) => { for (let i = 0; i < w * h * n; i++) { const v = base + (Math.random() - .5) * amp; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } };

// ---------- procedural noise & surface maps ----------
function fbm(res, oct, base, seed) { // value noise yang bisa di-tile, dijumlah beberapa oktaf, hasil 0..1
  const out = new Float32Array(res * res); let s = seed >>> 0, amp = 1, tot = 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let o = 0; o < oct; o++) { const per = base << o, lat = new Float32Array(per * per); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    for (let y = 0; y < res; y++) { const fy = y / res * per, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), ya = (y0 % per) * per, yb = ((y0 + 1) % per) * per;
      for (let x = 0; x < res; x++) { const fx = x / res * per, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % per, xb = (x0 + 1) % per;
        out[y * res + x] += amp * (lat[ya + xa] * (1 - sx) * (1 - sy) + lat[ya + xb] * sx * (1 - sy) + lat[yb + xa] * (1 - sx) * sy + lat[yb + xb] * sx * sy); } }
    tot += amp; amp *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function asphaltMaps(res) { // warna + normal map aspal: butir kasar, jalur ban karet gelap, retakan
  const A = fbm(res, 5, 6, 11), B = fbm(res, 3, 48, 29), c = document.createElement('canvas'); c.width = c.height = res;
  const g = c.getContext('2d'), im = g.createImageData(res, res), d = im.data, ht = new Float32Array(res * res); let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const i = y * res + x, u = x / res, gr = rnd();
    const lane = smooth(.22, .29, u) * (1 - smooth(.37, .44, u)) + smooth(.56, .63, u) * (1 - smooth(.71, .78, u)), mid = smooth(.40, .47, u) * (1 - smooth(.53, .60, u));
    const v = Math.max(8, (58 + 26 * (A[i] - .5) + 12 * (B[i] - .5) + 30 * (gr - .5)) * (1 - .30 * lane - .10 * mid));
    d[i * 4] = v * .99; d[i * 4 + 1] = v; d[i * 4 + 2] = v * 1.03; d[i * 4 + 3] = 255; ht[i] = .55 * gr + .45 * B[i]; }
  g.putImageData(im, 0, 0); g.lineCap = 'round';
  for (let k = 0; k < 7; k++) { g.strokeStyle = 'rgba(10,10,12,.38)'; g.lineWidth = res / 400 + Math.random() * res / 300; g.beginPath(); let x = Math.random() * res, y = Math.random() * res; g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (Math.random() - .5) * res * .12; y += res * (.04 + Math.random() * .07); g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, res * .5 - res / 600, res, res / 300); // sambungan melintang tiap 14 m
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = ANI;
  const nc = document.createElement('canvas'); nc.width = nc.height = res; const ng = nc.getContext('2d'), ni = ng.createImageData(res, res), nd = ni.data, S = 2.2;
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const l = ht[y * res + (x + res - 1) % res], r = ht[y * res + (x + 1) % res], up = ht[((y + res - 1) % res) * res + x], dn = ht[((y + 1) % res) * res + x];
    let nx = (l - r) * S, ny = (up - dn) * S, nz = 1; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m; const i = (y * res + x) * 4; nd[i] = (nx * .5 + .5) * 255; nd[i + 1] = (ny * .5 + .5) * 255; nd[i + 2] = (nz * .5 + .5) * 255; nd[i + 3] = 255; }
  ng.putImageData(ni, 0, 0); const normal = new THREE.CanvasTexture(nc); normal.wrapS = normal.wrapT = THREE.RepeatWrapping; normal.anisotropy = ANI; return { map, normal }; }
function macroTex() { const res = 256, N = fbm(res, 4, 4, 77), c = document.createElement('canvas'); c.width = c.height = res; const g = c.getContext('2d'), im = g.createImageData(res, res); for (let i = 0; i < res * res; i++) { const v = Math.min(255, Math.max(0, (N[i] - .5) * 2.2 * 255 + 128)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2; return t; }
function withMacro(mat, macro, lo = .72, hi = 1.28) { // variasi warna skala besar (anti-tiling) berdasarkan posisi dunia
  mat.onBeforeCompile = sh => { sh.uniforms.uMacro = { value: macro };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform sampler2D uMacro;').replace('#include <map_fragment>', `#include <map_fragment>\n{ float m = texture2D(uMacro, vWp.xz * 0.0007).r * 0.6 + texture2D(uMacro, vWp.xz * 0.0031 + 0.37).r * 0.4; diffuseColor.rgb *= mix(${lo.toFixed(2)}, ${hi.toFixed(2)}, m); }`); };
  mat.customProgramCacheKey = () => 'macro' + lo + hi; return mat; }

// v147: tekstur pohon diburamkan (diperkecil) di gfx Tinggi ke bawah; Ultra/Autentik penuh. Diperkecil sekali per tekstur lalu di-cache; tekstur asli tidak diubah.
const _shr = new WeakMap();
function shrinkTex(map, sc) { try { if (!map || !(sc > 0) || sc >= 1 || !map.image) return map; let m = _shr.get(map); if (!m) _shr.set(map, m = new Map()); if (m.has(sc)) return m.get(sc);
    const im = map.image, w0 = im.width || im.naturalWidth || 0, h0 = im.height || im.naturalHeight || 0; if (w0 < 32 || h0 < 32) return map;
    const cv = document.createElement('canvas'); cv.width = Math.max(16, Math.floor(w0 * sc)); cv.height = Math.max(16, Math.floor(h0 * sc)); const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = true; cx.drawImage(im, 0, 0, cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 1; if (map.channel !== undefined) t.channel = map.channel; m.set(sc, t); return t; } catch (e) { return map; } }
// ---------- trees (vertex-coloured, merged) ----------
const _c = new THREE.Color();
function treeGeo(kind) {
  const parts = [];
  const add = (geo, col) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); _c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
  const trunk = (r0, r1, h, col = 0x4a3322, x = 0) => add(new THREE.CylinderGeometry(r0, r1, h, 6).translate(x, h / 2, 0), col);
  const blob = (r, x, y, z, sx, sy, sz, col, seed) => { const g = new THREE.SphereGeometry(r, 8, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 1 + .2 * Math.sin(vx * 3.1 + seed) * Math.sin(vy * 2.7 + seed * 1.3) * Math.sin(vz * 3.7 + seed * .7); p.setXYZ(i, vx * k * sx, vy * k * sy, vz * k * sz); }
    g.translate(x, y, z); g.computeVertexNormals(); add(g, col); };
  const cone = (r, h, y, col) => add(new THREE.ConeGeometry(r, h, 8).translate(0, y, 0), col);
  if (kind === 'pine') { trunk(.35, .5, 4, 0x4a3322); cone(3.4, 7, 6.2, 0x234f2c); cone(2.5, 6, 10.2, 0x2a5c36); cone(1.6, 5, 13.6, 0x2f6a3d); }
  else if (kind === 'broad') { trunk(.35, .55, 5); blob(3.0, 0, 8.2, 0, 1, .9, 1, 0x3f7a2c, 1); blob(2.4, 2.0, 6.8, .6, 1, .9, 1, 0x4b8a33, 2); blob(2.3, -1.9, 7.0, -.7, 1, .9, 1, 0x38702a, 3); blob(2.2, .4, 6.6, 2.0, 1, .9, 1, 0x468532, 4); blob(2.1, -.3, 9.7, -.4, 1, .9, 1, 0x52913a, 5); }
  else if (kind === 'blossom') { trunk(.3, .5, 4.6, 0x3a2a22); blob(2.9, 0, 7.4, 0, 1, .85, 1, 0xf0b4c8, 1); blob(2.3, 1.9, 6.3, .5, 1, .85, 1, 0xf7d2de, 2); blob(2.2, -1.8, 6.5, -.6, 1, .85, 1, 0xe79bb8, 3); blob(2.0, .3, 6.2, 1.9, 1, .85, 1, 0xf4c2d3, 4); blob(1.9, -.2, 8.9, -.3, 1, .85, 1, 0xf9dfe7, 5); }
  else if (kind === 'cedar') { trunk(.4, .6, 4, 0x3e2c20); for (let k = 0; k < 5; k++) cone(2.7 - k * .46, 5.4, 4.8 + k * 3.0, [0x1f4a2b, 0x255532, 0x2a5c36, 0x1d4528, 0x2e6339][k]); }
  else if (kind === 'umbrella') { trunk(.5, .75, 9.5, 0x5a4636); blob(5.4, 0, 11, 0, 1, .36, 1, 0x3b6a2a, 1); blob(3.8, 3.4, 9.8, 1.3, 1, .4, 1, 0x447533, 2); blob(3.5, -3.1, 9.4, -1.1, 1, .4, 1, 0x356326, 3); }
  else if (kind === 'cypress') { trunk(.3, .45, 2.2, 0x4a3a2a); blob(1.8, 0, 6.2, 0, .8, 3.1, .8, 0x21432a, 1); blob(1.5, 0, 11.4, 0, .8, 2.6, .8, 0x275030, 2); }
  else if (kind === 'palm') { let a = 0, px = 0, py = 0; for (let k = 0; k < 4; k++) { a += .05; const h = 2.3, g = new THREE.CylinderGeometry(.3 - k * .04, .35 - k * .04, h, 6).translate(0, h / 2, 0).rotateZ(-a).translate(px, py, 0); add(g, k % 2 ? 0x8a7256 : 0x7a6248); px += Math.sin(a) * h; py += Math.cos(a) * h; }
    for (let k = 0; k < 9; k++) { const ang = k / 9 * Math.PI * 2, g = new THREE.ConeGeometry(.55, 6.8, 4).translate(0, 3.4, 0).scale(1, 1, .3).rotateZ(-1.05).rotateY(ang).translate(px, py, 0); add(g, k % 2 ? 0x3f8a31 : 0x4f9a3a); }
    for (let k = 0; k < 6; k++) { const ang = k / 6 * Math.PI * 2 + .35, g = new THREE.ConeGeometry(.5, 5.6, 4).translate(0, 2.8, 0).scale(1, 1, .3).rotateZ(-1.95).rotateY(ang).translate(px, py - .2, 0); add(g, 0x34762b); }
    blob(.45, px + .3, py - .5, .2, 1, 1, 1, 0x6b4b2a, 1); }
  else if (kind === 'acacia') { trunk(.45, .7, 7, 0x5b4636); blob(5.6, 0, 9.0, 0, 1, .3, 1, 0x80903f, 1); blob(3.8, 3.8, 8.2, 1.2, 1, .3, 1, 0x8a9a46, 2); blob(3.6, -3.4, 8.0, -1.0, 1, .3, 1, 0x76863a, 3); }
  else if (kind === 'scrub') { blob(1.4, 0, .9, 0, 1, .7, 1, 0x8c9150, 1); blob(1.0, 1.2, .6, .5, 1, .7, 1, 0x7b8444, 2); blob(.9, -1.0, .55, -.6, 1, .7, 1, 0x9aa05c, 3); }
  const geo = mergeGeometries(parts); let y0 = 1e9, y1 = -1e9; const P = geo.attributes.position, C = geo.attributes.color; for (let i = 0; i < P.count; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
  for (let i = 0; i < P.count; i++) { const f = .58 + .52 * (P.getY(i) - y0) / (y1 - y0); C.setXYZ(i, Math.min(1, C.getX(i) * f), Math.min(1, C.getY(i) * f), Math.min(1, C.getZ(i) * f)); }
  geo.computeBoundingSphere(); return geo; }

// ---------- props ----------
function ferris() { const g = new THREE.Group(), wheel = new THREE.Group(), white = std({ color: 0xe9ecef, roughness: .5, metalness: .4 }), HUB = 30, R = 26; wheel.position.y = HUB; g.add(wheel);
  for (const z of [-1.6, 1.6]) { const r1 = new THREE.Mesh(new THREE.TorusGeometry(R, .45, 8, 64), white), r2 = new THREE.Mesh(new THREE.TorusGeometry(15, .3, 6, 48), white); r1.position.z = r2.position.z = z; wheel.add(r1, r2); }
  const sg = new THREE.CylinderGeometry(.18, .18, R, 5).translate(0, R / 2, 0); for (let k = 0; k < 24; k++) for (const z of [-1.6, 1.6]) { const s = new THREE.Mesh(sg, white); s.rotation.z = k / 24 * Math.PI * 2; s.position.z = z; wheel.add(s); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4.6, 12).rotateX(Math.PI / 2), std({ color: 0xc8262a, roughness: .4 })); wheel.add(hub);
  const cols = [0xc8262a, 0xf2c230, 0x18407a, 0xe8e8e4, 0x0b5d3b, 0xe87722], pivots = [];
  for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, p = new THREE.Group(); p.position.set(Math.sin(a) * R, Math.cos(a) * R, 0); const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 3), std({ color: cols[k % 6], roughness: .45 })); cab.position.y = -1.5; p.add(cab); const rod = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.2, 4), white); rod.position.y = -.2; p.add(rod); wheel.add(p); pivots.push(p); }
  const len = Math.hypot(9, HUB); for (const z of [-3.2, 3.2]) for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.5, .75, len, 6), white); leg.position.set(s * 4.5, HUB / 2, z); leg.rotation.z = s * Math.atan(9 / HUB); g.add(leg); }
  g.userData.anim = t => { wheel.rotation.z = -t * .05; for (const p of pivots) p.rotation.z = t * .05; }; return g; }
function pagoda() { const g = new THREE.Group(), wall = std({ color: 0xa8322a, roughness: .7 }), trim = std({ color: 0xd9c9a0 }), roof = std({ color: 0x38434d, roughness: .55, metalness: .2 }), gold = std({ color: 0xd4a72c, metalness: .8, roughness: .3 }); let y = 0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(13, 1.2, 13), std({ color: 0x8b9096 })); base.position.y = .6; g.add(base); y = 1.2;
  for (let k = 0; k < 5; k++) { const w = 8.4 - k * 1.25, b = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, w), wall); b.position.y = y + 1.6; g.add(b); const t = new THREE.Mesh(new THREE.BoxGeometry(w + .3, .3, w + .3), trim); t.position.y = y + 3.3; g.add(t);
    const r = new THREE.Mesh(new THREE.ConeGeometry((w + 3.2) * .74, 2.0, 4).rotateY(Math.PI / 4), roof); r.position.y = y + 4.4; g.add(r); y += 3.6; }
  const fin = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 4.5, 6), gold); fin.position.y = y + 2.3; g.add(fin); for (let k = 0; k < 4; k++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(.5 - k * .08, .07, 5, 12).rotateX(Math.PI / 2), gold); rg.position.y = y + 1.2 + k * .8; g.add(rg); } return g; }
function torii() { const g = new THREE.Group(), red = std({ color: 0xc2261f, roughness: .6 }), blk = std({ color: 0x141414, roughness: .5 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, 10, 10), red); p.position.set(s * 5, 5, 0); g.add(p); const b = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .6, 10), blk); b.position.set(s * 5, .3, 0); g.add(b); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(15.5, .8, 1.2), blk); top.position.y = 10.3; g.add(top); const cap = new THREE.Mesh(new THREE.BoxGeometry(16.5, .5, 1.5), red); cap.position.y = 10.9; g.add(cap);
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(12, .6, .8), red); nuki.position.y = 7.7; g.add(nuki); const st = new THREE.Mesh(new THREE.BoxGeometry(.5, 2.6, .5), red); st.position.y = 9.1; g.add(st); return g; }
function villa(rng) { const g = new THREE.Group(), w = 13 + rng() * 8, d = 10 + rng() * 4, h = 6.5 + rng() * 3, wallc = [0xd9b27a, 0xe8c9a0, 0xe3d3b0, 0xcf9d6e, 0xe5b99a][(rng() * 5) | 0];
  const wt = cached('villaWin', () => tex(256, 128, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 28 + i * 80, y = 14 + j * 58; c.fillStyle = '#2a3440'; c.fillRect(x, y, 30, 44); c.fillStyle = '#3d6b4a'; c.fillRect(x - 9, y, 8, 44); c.fillRect(x + 31, y, 8, 44); c.fillStyle = '#d8d2c4'; c.fillRect(x - 3, y + 44, 36, 4); } }, 1, 1));
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std({ color: wallc, map: wt, roughness: .85 })); body.position.y = h / 2; g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * .78, 3.4, 4).rotateY(Math.PI / 4).scale(w / Math.max(w, d), 1, d / Math.max(w, d)), std({ color: 0xb35a3a, roughness: .75 })); roof.position.y = h + 1.6; g.add(roof);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6, 1.2), std({ color: 0xb08a6a })); ch.position.set(w * .25, h + 2.6, 0); g.add(ch); return g; }
function campanile() { const g = new THREE.Group(), brick = std({ color: 0xa5553a, roughness: .85 }), stone = std({ color: 0xd9cdb3 });
  const t = new THREE.Mesh(new THREE.BoxGeometry(7.2, 36, 7.2), brick); t.position.y = 18; g.add(t); for (const y of [12, 24]) { const b = new THREE.Mesh(new THREE.BoxGeometry(7.8, .6, 7.8), stone); b.position.y = y; g.add(b); }
  const bell = new THREE.Mesh(new THREE.BoxGeometry(6.4, 6, 6.4), stone); bell.position.y = 39; g.add(bell); for (const [x, z, ry] of [[0, 3.25, 0], [0, -3.25, 0], [3.25, 0, Math.PI / 2], [-3.25, 0, Math.PI / 2]]) { const ar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4, .2), std({ color: 0x1c1a18 })); ar.position.set(x, 39, z); ar.rotation.y = ry; g.add(ar); }
  const r = new THREE.Mesh(new THREE.ConeGeometry(5.2, 9, 4).rotateY(Math.PI / 4), std({ color: 0x4f7a64, roughness: .5, metalness: .3 })); r.position.y = 46.5; g.add(r); const f = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 4, 5), std({ color: 0xd4a72c, metalness: .8 })); f.position.y = 53; g.add(f); return g; }

// ---------- v3: aset 3D baru (yacht, kasino, menara observasi, batu mesa, normal map gelombang) ----------
const vcol = (geo, col) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function waveNormal(res) { const H = fbm(res, 4, 5, 91), c = document.createElement('canvas'); c.width = c.height = res; const g = c.getContext('2d'), im = g.createImageData(res, res), d = im.data, S = 30;
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const l = H[y * res + (x + res - 1) % res], r = H[y * res + (x + 1) % res], u = H[((y + res - 1) % res) * res + x], dn = H[((y + 1) % res) * res + x]; let nx = (l - r) * S, ny = (u - dn) * S, nz = 1; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m; const i = (y * res + x) * 4; d[i] = (nx * .5 + .5) * 255; d[i + 1] = (ny * .5 + .5) * 255; d[i + 2] = (nz * .5 + .5) * 255; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 18, 1 / 18); t.anisotropy = ANI; return t; }
function yacht(rng) { const P = [], W = rng() < .5 ? 0xf4f6f7 : 0xefe9dc, hull = rng() < .5 ? 0x1b2b4b : 0x232323, tan = 0xc9b78f, glass = 0x1c2a38, L = 17 + rng() * 6, B = 5.2 + rng() * .8;
  P.push(vcol(new THREE.BoxGeometry(L, 1.0, B * .98).translate(0, -.1, 0), hull)); P.push(vcol(new THREE.BoxGeometry(L, 1.6, B).translate(0, 1.2, 0), W));
  const bow = new THREE.CylinderGeometry(.35, B * .53, 6.5, 4); bow.rotateY(Math.PI / 4); bow.rotateZ(-Math.PI / 2); bow.scale(1, .55, 1.35); bow.translate(L / 2 + 2.6, .55, 0); P.push(vcol(bow, W));
  P.push(vcol(new THREE.BoxGeometry(L * .6, 1.5, B * .8).translate(-L * .08, 2.75, 0), W)); P.push(vcol(new THREE.BoxGeometry(L * .6 + .1, .55, B * .82 + .05).translate(-L * .08, 2.65, 0), glass));
  P.push(vcol(new THREE.BoxGeometry(L * .34, 1.3, B * .62).translate(-L * .16, 4.2, 0), W)); P.push(vcol(new THREE.BoxGeometry(L * .34 + .1, .45, B * .64).translate(-L * .16, 4.05, 0), glass));
  P.push(vcol(new THREE.BoxGeometry(L * .16, 1, B * .45).translate(-L * .2, 5.3, 0), tan)); P.push(vcol(new THREE.CylinderGeometry(.07, .1, 5, 5).translate(-L * .2, 8.1, 0), 0xdcdcdc)); P.push(vcol(new THREE.BoxGeometry(.9, .2, .2).translate(-L * .2, 7.4, 0), 0x333333));
  const m = new THREE.Mesh(mergeGeometries(P), cached('yachtMat', () => std({ vertexColors: true, roughness: .35, metalness: .2 }))); m.position.y = .35; const g = new THREE.Group(); g.add(m); return g; }
function casino() { const g = new THREE.Group(), cream = std({ color: 0xece0c4, roughness: .8 }), slate = std({ color: 0x3b4650, roughness: .55, metalness: .2 }), cop = std({ color: 0x5fa38c, roughness: .45, metalness: .35 }), gold = std({ color: 0xd4a72c, metalness: .8, roughness: .3 });
  const wt = cached('casinoWin', () => tex(256, 128, (c, W, H) => { c.fillStyle = '#efe3c6'; c.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { const x = 18 + i * 60; c.fillStyle = '#2a3440'; c.fillRect(x, 28, 26, 66); c.beginPath(); c.arc(x + 13, 28, 13, Math.PI, 0); c.fill(); c.fillStyle = '#cfc4a4'; c.fillRect(x - 4, 96, 34, 5); } }, 6, 2)), mw = std({ map: wt, roughness: .85 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(50, 1.2, 30), cream, 0, .6, 0); add(new THREE.BoxGeometry(46, 15, 24), mw, 0, 8.2, 0); add(new THREE.BoxGeometry(47.4, 3.2, 25.4), slate, 0, 17.3, 0); add(new THREE.BoxGeometry(38, 2, 17), slate, 0, 19.9, 0);
  add(new THREE.CylinderGeometry(7.2, 7.2, 8, 20), cream, 0, 24, 0); add(new THREE.SphereGeometry(8, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), cop, 0, 28, 0); add(new THREE.CylinderGeometry(.9, 1.1, 3.4, 8), gold, 0, 37.3, 0); add(new THREE.SphereGeometry(1.1, 8, 6), gold, 0, 39.3, 0);
  for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(3.3, 3.6, 24, 12), cream, sx * 21, 13.2, 9); add(new THREE.SphereGeometry(3.9, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cop, sx * 21, 25.2, 9); add(new THREE.CylinderGeometry(.08, .15, 5, 5), gold, sx * 21, 31.6, 9); }
  for (let k = -3; k <= 3; k++) add(new THREE.CylinderGeometry(.7, .75, 9, 10), cream, k * 3.6, 5.7, 15); add(new THREE.BoxGeometry(27, 1.4, 4.6), cream, 0, 10.9, 14.4); add(new THREE.BoxGeometry(32, .4, 9), std({ color: 0xbdb7a8 }), 0, .4, 19); return g; }
function obstower() { const g = new THREE.Group(), white = std({ color: 0xeef1f3, roughness: .35, metalness: .3 }), glass = std({ color: 0x20323f, roughness: .1, metalness: .85 }), red = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(new THREE.CylinderGeometry(8, 12, 9, 16), white, 4.5); add(new THREE.CylinderGeometry(2.6, 4.2, 66, 14), white, 42); add(new THREE.CylinderGeometry(11, 7.5, 5, 24), white, 76); add(new THREE.CylinderGeometry(11.1, 11.1, 2.6, 24), glass, 76.2); add(new THREE.CylinderGeometry(6, 11, 3, 24), white, 79.5); add(new THREE.CylinderGeometry(.15, .5, 22, 8), white, 92);
  const lamp = add(new THREE.SphereGeometry(.7, 8, 6), red, 103.5); g.userData.anim = t => { lamp.visible = (Math.floor(t * 1.2) % 2) === 0; }; return g; }
function mesa(rng) { const P = [], STR = [0xb5683f, 0xc98a56, 0xa9552f, 0xd9a066, 0x9c4a2a, 0xc47a48], c = new THREE.Color(), seg = 8;
  [[0, 0, 34, 26], [32, 12, 22, 16], [-30, -18, 18, 12]].forEach(([bx, bz, r, h], bi) => { const g = new THREE.CylinderGeometry(r * .8, r, h, 9, seg, true); g.deleteAttribute('uv'); const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .14 * Math.sin(a * 3 + bi) + .08 * Math.sin(a * 7 + y * .3 + bi * 2), ring = Math.round((y + h / 2) / h * seg); p.setXYZ(i, x * k, y + h / 2, z * k); c.setHex(STR[(ring + bi) % 6]); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.translate(bx, 0, bz); P.push(g.toNonIndexed());
    const cap = new THREE.CircleGeometry(r * .8 * 1.04, 9).rotateX(-Math.PI / 2).translate(bx, h + .05, bz); P.push(vcol(cap, 0xcf9a62)); });
  return new THREE.Mesh(mergeGeometries(P), cached('mesaMat', () => std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }))); }

// ---------- v4: aset 3D baru untuk Wolds Airfield & Neon Strip (semua prosedural) ----------
function hangar() { // hanggar pesawat: badan + atap lengkung + pintu besar
  const g = new THREE.Group(), wall = std({ color: 0xbcc4ca, roughness: .6, metalness: .3 }), roof = std({ color: 0x8c97a0, roughness: .45, metalness: .5, side: THREE.DoubleSide }), door = std({ color: 0x35424e, roughness: .5, metalness: .4 });
  const L = 62, W = 30, H = 6;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), wall); body.position.y = H / 2; g.add(body);
  const arc = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, L, 20, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), roof); arc.position.y = H; g.add(arc);
  for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CircleGeometry(W / 2, 20, 0, Math.PI), wall); cap.material.side = THREE.DoubleSide; cap.position.set(0, H, s * L / 2); g.add(cap);
    const dr = new THREE.Mesh(new THREE.BoxGeometry(W * .78, H + 7, .5), door); dr.position.set(0, (H + 7) / 2, s * (L / 2 + .15)); g.add(dr);
    const st = new THREE.Mesh(new THREE.BoxGeometry(W * .78, .8, .6), new THREE.MeshBasicMaterial({ color: s > 0 ? 0xc8262a : 0x18407a })); st.position.set(0, H + 8, s * (L / 2 + .2)); g.add(st); }
  return g; }
function windsock() { const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 10, 6).translate(0, 5, 0), std({ color: 0xe9ecef, metalness: .4, roughness: .4 })); g.add(pole);
  const sock = new THREE.Group(); sock.position.y = 9.6; g.add(sock);
  for (let k = 0; k < 5; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(.62 - k * .09, .7 - k * .09, .9, 8, 1, true).rotateZ(Math.PI / 2), std({ color: k % 2 ? 0xffffff : 0xff6a00, side: THREE.DoubleSide, roughness: .8 })); seg.position.x = .5 + k * .9; sock.add(seg); }
  g.userData.anim = t => { sock.rotation.y = 1.2 + Math.sin(t * .45) * .45 + Math.sin(t * 1.3) * .08; sock.rotation.z = -.08 - Math.sin(t * 1.7) * .05; }; return g; }
function cttower() { const g = new THREE.Group(), white = std({ color: 0xe6eaed, roughness: .5, metalness: .2 }), glass = std({ color: 0x1d2c3a, roughness: .1, metalness: .85 }), red = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(new THREE.BoxGeometry(22, 6, 14), white, 3); add(new THREE.BoxGeometry(6, 22, 6), white, 17); add(new THREE.BoxGeometry(12.5, 4.5, 12.5), glass, 30.2); add(new THREE.BoxGeometry(14, .8, 14), white, 33); add(new THREE.BoxGeometry(11, 2, 11), white, 28.1); add(new THREE.CylinderGeometry(.1, .25, 9, 6), white, 38.5);
  const lamp = add(new THREE.SphereGeometry(.55, 8, 6), red, 43.2); g.userData.anim = t => { lamp.visible = (Math.floor(t * 1.5) % 2) === 0; }; return g; }
function turbine() { const g = new THREE.Group(), white = std({ color: 0xf2f4f5, roughness: .4, metalness: .1 }), H = 62;
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, H, 12).translate(0, H / 2, 0), white); g.add(tw);
  const nac = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3, 7), white); nac.position.set(0, H + 1, -1); g.add(nac);
  const rot = new THREE.Group(); rot.position.set(0, H + 1, 2.8); g.add(rot);
  rot.add(new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), white));
  const bg = new THREE.BoxGeometry(1.1, 30, .35).translate(0, 16, 0); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(bg, white); b.rotation.z = k * Math.PI * 2 / 3; rot.add(b); }
  g.userData.anim = t => { rot.rotation.z = -t * .9; }; return g; }
function barn() { const g = new THREE.Group(), red = std({ color: 0x8f2f27, roughness: .85 }), roof = std({ color: 0x4a4f55, roughness: .7, metalness: .3 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 24), red); b.position.y = 3.5; g.add(b);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(8.4, .4, 25), roof); r.position.set(s * 3.6, 9.2, 0); r.rotation.z = s * -.62; g.add(r); }
  const d = new THREE.Mesh(new THREE.BoxGeometry(5, 5, .3), std({ color: 0xe9e2d0 })); d.position.set(0, 2.5, 12.1); g.add(d); return g; }
function hotel(rng) { const g = new THREE.Group(), K = cached('hotelN', () => { const e = tex(128, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let r = 0; r < 32; r++) for (let q = 0; q < 8; q++) if (Math.random() < .62) { c.fillStyle = ['#ffd88a', '#ffe9b8', '#9fe3ff', '#ffb0d8', '#fff3d6'][(Math.random() * 5) | 0]; c.fillRect(q * 16 + 3, r * 16 + 3, 10, 11); } }, 1, 1), d = tex(128, 512, (c, w, h) => { c.fillStyle = '#6b7480'; c.fillRect(0, 0, w, h); c.fillStyle = '#12161c'; for (let r = 0; r < 32; r++) for (let q = 0; q < 8; q++) c.fillRect(q * 16 + 3, r * 16 + 3, 10, 11); }, 1, 1); return { e, d }; });
  const hh = 80 + rng() * 55, mat = std({ map: K.d, emissive: 0xffffff, emissiveMap: K.e, emissiveIntensity: 1.15, roughness: .5, metalness: .3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 34), std({ color: 0x2b2f3d, roughness: .6, metalness: .4 })); base.position.y = 7; g.add(base);
  const sh = new THREE.Mesh(new THREE.BoxGeometry(24, hh, 24), mat); sh.position.y = 14 + hh / 2; g.add(sh);
  const cr = new THREE.Color().setHSL(rng(), .9, .55), neon = new THREE.MeshBasicMaterial({ color: cr });
  const top = new THREE.Mesh(new THREE.BoxGeometry(25, 2.4, 25), neon); top.position.y = 14 + hh + .4; g.add(top);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(34.6, .9, 34.6), neon); mid.position.y = 14.2; g.add(mid);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.15, .4, 14, 6), std({ color: 0xcccccc })); ant.position.y = 14 + hh + 8; g.add(ant); return g; }
function sphere() { const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx = cv.getContext('2d'), ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace; ct.wrapS = THREE.RepeatWrapping;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(50, 40, 28), new THREE.MeshBasicMaterial({ map: ct, fog: false })); ball.position.y = 56; g.add(ball);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(34, 42, 10, 28), std({ color: 0x1a1c24, roughness: .5, metalness: .5 })); ped.position.y = 5; g.add(ped);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(36, .8, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x59d8ff })); ring.position.y = 10.4; g.add(ring);
  let last = -1; const draw = t => { const w = 256, h = 128; for (let y = 0; y < h; y += 4) { const hue = (t * 40 + y * 2.4 + Math.sin(y * .07 + t) * 60) % 360; cx.fillStyle = `hsl(${hue},90%,${48 + 14 * Math.sin(t * 2 + y * .1)}%)`; cx.fillRect(0, y, w, 4); }
    cx.fillStyle = 'rgba(0,0,0,.22)'; for (let x = 0; x < w; x += 8) cx.fillRect(x, 0, 1, h); cx.fillStyle = 'rgba(255,255,255,.85)'; const ex = 120 + Math.sin(t * .6) * 16; cx.beginPath(); cx.ellipse(ex, 62, 34, 17, 0, 0, 7); cx.fill(); cx.fillStyle = '#10141c'; cx.beginPath(); cx.arc(ex + Math.sin(t * .9) * 6, 62, 11, 0, 7); cx.fill(); ct.needsUpdate = true; };
  draw(0); g.userData.anim = t => { if (t - last > .25) { last = t; draw(t); ball.rotation.y = t * .03; } }; return g; }
function pyramid() { const g = new THREE.Group(), glassM = std({ color: 0x14202e, roughness: .15, metalness: .8, emissive: 0x0b2236, flatShading: true });
  const p = new THREE.Mesh(new THREE.ConeGeometry(78, 90, 4, 1).rotateY(Math.PI / 4).translate(0, 45, 0), glassM); g.add(p);
  const ed = new THREE.LineSegments(new THREE.EdgesGeometry(p.geometry), new THREE.LineBasicMaterial({ color: 0x7fe3ff })); g.add(ed);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 5, 520, 14, 1, true).translate(0, 350, 0), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); g.add(beam);
  g.userData.anim = t => { beam.material.opacity = .18 + .05 * Math.sin(t * 2.2); }; return g; }
const NEWP = { hangar, windsock, cttower, turbine, barn, hotel, sphere, pyramid };
const NEWR = { hangar: 50, windsock: 14, cttower: 40, turbine: 22, barn: 30, hotel: 52, sphere: 90, pyramid: 100 };
// ---------- v17: prop sirkuit Malaysia (menara kembar, masjid) dan Baku (Flame Towers, Menara Maiden) - semua prosedural ----------
function twintower() { const g = new THREE.Group(), steel = std({ color: 0xc7ccd1, roughness: .28, metalness: .75 }), glass = std({ color: 0x20303f, roughness: .12, metalness: .85 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  for (const x of [-26, 26]) { add(new THREE.CylinderGeometry(15, 17, 56, 16), steel, x, 28, 0); add(new THREE.CylinderGeometry(13, 15, 46, 12), glass, x, 79, 0); add(new THREE.CylinderGeometry(10, 12.5, 36, 10), steel, x, 120, 0); add(new THREE.CylinderGeometry(6.5, 9, 24, 8), glass, x, 150, 0); add(new THREE.ConeGeometry(5, 18, 8), steel, x, 171, 0); add(new THREE.CylinderGeometry(.35, .5, 22, 5), steel, x, 190, 0); }
  add(new THREE.BoxGeometry(34, 4, 5), steel, 0, 82, 0); add(new THREE.BoxGeometry(34, 1.2, 6), glass, 0, 80, 0); return g; }
function mosque() { const g = new THREE.Group(), wall = std({ color: 0xf1ece0, roughness: .8 }), dome = std({ color: 0x2c8f86, roughness: .45, metalness: .35 }), gold = std({ color: 0xd2a63a, roughness: .35, metalness: .7 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(30, 12, 30), wall, 0, 6, 0); add(new THREE.CylinderGeometry(10.5, 10.5, 5, 20), wall, 0, 14.5, 0); add(new THREE.SphereGeometry(10.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), dome, 0, 17, 0); add(new THREE.CylinderGeometry(.3, .45, 7, 6), gold, 0, 30, 0);
  for (const [x, z] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) add(new THREE.SphereGeometry(3.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dome, x, 12, z);
  for (const [x, z] of [[-19, -19], [19, 19]]) { add(new THREE.CylinderGeometry(1.7, 2.1, 40, 10), wall, x, 20, z); add(new THREE.CylinderGeometry(2.6, 2.6, 1.2, 10), gold, x, 33, z); add(new THREE.ConeGeometry(1.9, 6, 10), dome, x, 43, z); } return g; }
function flame() { const g = new THREE.Group(), glass = std({ color: 0x9fc4dd, roughness: .08, metalness: .9 }), band = std({ color: 0xe8edf0, roughness: .2, metalness: .6 });
  const tower = (x, z, h, r, lean) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(r * .08, r, h, 3, 8).translate(0, h / 2, 0), glass); t.position.set(x, 0, z); t.rotation.z = lean; t.rotation.y = Math.PI / 6; g.add(t);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .55, 1.4, 3), band); b.position.set(x, h * .46, z); b.rotation.y = Math.PI / 6; g.add(b); };
  tower(-40, 0, 150, 26, .03); tower(0, 18, 175, 30, -.02); tower(42, -6, 140, 24, .035); return g; }
function maiden() { const g = new THREE.Group(), stone = std({ color: 0xcbb68a, roughness: .9 }), dark = std({ color: 0xa8946a, roughness: .9 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.CylinderGeometry(9.2, 10.5, 26, 16), stone, 0, 13, 0); add(new THREE.CylinderGeometry(7, 9.2, 6, 16), dark, 0, 29, 0); add(new THREE.ConeGeometry(7.4, 6, 16), stone, 0, 35, 0); add(new THREE.BoxGeometry(4, 21, 7), dark, 9.4, 10.5, 0); return g; }
// ---------- v18: prop tiga sirkuit baru (kincir angin, mercusuar, chalet, kapel, biosfer) - semua prosedural ----------
function windmill() { const g = new THREE.Group(), brick = std({ color: 0xf0e9dc, roughness: .85 }), dark = std({ color: 0x3b3f45, roughness: .7 }), wood = std({ color: 0x6b4a2b, roughness: .8 });
  const add = (geo, mat, x, y, z, p) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (p || g).add(m); return m; };
  add(new THREE.CylinderGeometry(6.5, 10, 24, 12), brick, 0, 12, 0); add(new THREE.CylinderGeometry(8, 8, 1.6, 12), dark, 0, 24.5, 0); add(new THREE.ConeGeometry(8.2, 7, 12), dark, 0, 29, 0); add(new THREE.BoxGeometry(4, 6, 1.4), wood, 0, 3, 9.6);
  const hub = new THREE.Group(); hub.position.set(0, 26, 9); g.add(hub); add(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 8).rotateX(Math.PI / 2), dark, 0, 0, 0, hub);
  for (let k = 0; k < 4; k++) { const b = new THREE.Group(); b.rotation.z = k * Math.PI / 2; add(new THREE.BoxGeometry(.7, 26, .5), wood, 0, 14, 0, b); add(new THREE.BoxGeometry(4.4, 18, .2), std({ color: 0xe9e2d0, roughness: .9, side: THREE.DoubleSide }), 2.6, 16, .1, b); hub.add(b); }
  g.userData.anim = t => { hub.rotation.z = t * .35; }; return g; }
function lighthouse() { const g = new THREE.Group(), red = std({ color: 0xb8262a, roughness: .7 }), white = std({ color: 0xf1f1ee, roughness: .7 });
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(4.4 - k * .5, 4.9 - k * .5, 9, 14), k % 2 ? red : white, 4.5 + k * 9); add(new THREE.CylinderGeometry(5.6, 5.6, 1, 14), std({ color: 0x2a2e33 }), 37); add(new THREE.CylinderGeometry(2.8, 2.8, 4.5, 12), std({ color: 0xfff2b8, emissive: 0x9a8a30, roughness: .2 }), 39.8); add(new THREE.ConeGeometry(3.6, 3.2, 12), red, 43.7); return g; }
function chalet() { const g = new THREE.Group(), wood = std({ color: 0x7a5232, roughness: .85 }), wall = std({ color: 0xefe6d2, roughness: .85 }), roof = std({ color: 0x4a3a30, roughness: .8 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(12, 4, 10), wall, 0, 2, 0); add(new THREE.BoxGeometry(12, 3.6, 10), wood, 0, 5.8, 0); add(new THREE.BoxGeometry(14, .5, 3), wood, 0, 4.2, 6.2);
  for (const s of [-1, 1]) { const r = add(new THREE.BoxGeometry(8.6, .5, 12.6), roof, s * 3.7, 9.4, 0); r.rotation.z = s * -.5; } add(new THREE.BoxGeometry(2, 3, 1.4), wood, 0, 1.5, 5.2); return g; }
function chapel() { const g = new THREE.Group(), wall = std({ color: 0xf4f0e6, roughness: .8 }), roof = std({ color: 0x6a3a2a, roughness: .7 }), dome = std({ color: 0x2f7a5c, roughness: .45, metalness: .35 }), gold = std({ color: 0xd2a63a, roughness: .35, metalness: .7 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(11, 8, 18), wall, 0, 4, 0); for (const s of [-1, 1]) { const r = add(new THREE.BoxGeometry(7.2, .5, 19), roof, s * 3, 9.4, 0); r.rotation.z = s * -.55; }
  add(new THREE.BoxGeometry(5, 18, 5), wall, 0, 9, -11); add(new THREE.SphereGeometry(3.4, 14, 10), dome, 0, 19.4, -11).scale.y = 1.5; add(new THREE.CylinderGeometry(.2, .3, 5, 6), gold, 0, 25.6, -11); return g; }
function biosphere() { const g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(36, 2);
  const ball = new THREE.Mesh(geo, std({ color: 0xcfe3f0, roughness: .15, metalness: .3, transparent: true, opacity: .38, flatShading: true, side: THREE.DoubleSide })); ball.position.y = 38; g.add(ball);
  const ed = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xe8f2f8 })); ed.position.y = 38; g.add(ed);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(20, 24, 4, 24), std({ color: 0x8b9096, roughness: .7 })); ped.position.y = 2; g.add(ped);
  g.userData.anim = t => { ed.rotation.y = ball.rotation.y = t * .02; }; return g; }
function pumpjack() { const g = new THREE.Group(), steel = std({ color: 0x2f3a46, roughness: .6, metalness: .5 }), red = std({ color: 0xc8262a, roughness: .6 });
  const add = (geo, mat, x, y, z, p) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (p || g).add(m); return m; };
  add(new THREE.BoxGeometry(6, 1, 12), steel, 0, .5, 0); add(new THREE.CylinderGeometry(1.2, 1.2, 1.4, 12).rotateZ(Math.PI / 2), red, 0, 1.9, -4); for (const s of [-1, 1]) { const l = add(new THREE.BoxGeometry(.5, 9, .5), steel, s * 1.4, 5, 0); l.rotation.x = .25; }
  const beam = new THREE.Group(); beam.position.set(0, 9.2, 0); g.add(beam); add(new THREE.BoxGeometry(1, 1, 14), red, 0, 0, 0, beam); add(new THREE.SphereGeometry(1.3, 10, 8), steel, 0, 0, 7.2, beam); add(new THREE.BoxGeometry(2.2, 2.4, 2.4), steel, 0, 0, -6.6, beam); add(new THREE.CylinderGeometry(.15, .15, 8, 6), steel, 0, -4, 7.4);
  g.userData.anim = t => { beam.rotation.x = Math.sin(t * 1.3) * .22; }; return g; }
NEWP.pumpjack = pumpjack; Object.assign(NEWR, { pumpjack: 22 });
NEWP.windmill = windmill; NEWP.lighthouse = lighthouse; NEWP.chalet = chalet; NEWP.chapel = chapel; NEWP.biosphere = biosphere; Object.assign(NEWR, { windmill: 30, lighthouse: 16, chalet: 22, chapel: 28, biosphere: 52 });
NEWP.twintower = twintower; NEWP.mosque = mosque; NEWP.flame = flame; NEWP.maiden = maiden; Object.assign(NEWR, { twintower: 70, mosque: 42, flame: 80, maiden: 28 });
// ---------- v21: prop tiga sirkuit baru (Spa, Interlagos, Marina Bay) - semua prosedural ----------
const mesh21 = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
function pitbuilding() { const g = new THREE.Group(), glass = std({ color: 0x4f6f86, roughness: .12, metalness: .8 }), wall = std({ color: 0xe9ebee, roughness: .6 }), dark = std({ color: 0x2b3037, roughness: .5, metalness: .3 });
  mesh21(g, new THREE.BoxGeometry(170, 5, 30), wall, 0, 2.5, 0); mesh21(g, new THREE.BoxGeometry(170, 5, 27), glass, 0, 7.5, 0); mesh21(g, new THREE.BoxGeometry(172, 1.4, 32), dark, 0, 10.6, 0); mesh21(g, new THREE.BoxGeometry(170, 5, 27), glass, 0, 13.7, 0); mesh21(g, new THREE.BoxGeometry(174, 1.6, 34), dark, 0, 16.6, 0);
  mesh21(g, new THREE.BoxGeometry(22, 14, 16), glass, -50, 24.4, 0); mesh21(g, new THREE.BoxGeometry(24, 1.2, 18), dark, -50, 31.8, 0); mesh21(g, new THREE.CylinderGeometry(.35, .35, 20, 6), dark, -50, 42, 0);
  const cols = [0x111111, 0xf2c230, 0xc8262a]; for (let k = 0; k < 3; k++) { mesh21(g, new THREE.CylinderGeometry(.25, .25, 24, 6), dark, 30 + k * 18, 28, 12); const f = mesh21(g, new THREE.PlaneGeometry(9, 4.4), std({ color: cols[k], roughness: .6, side: THREE.DoubleSide }), 30 + k * 18 + 4.6, 36, 12); }
  for (const x of [-80, -40, 0, 40, 80]) mesh21(g, new THREE.BoxGeometry(1.4, 17, 1.4), dark, x, 8.5, 15.5); return g; }
function church() { const g = new THREE.Group(), stone = std({ color: 0xcfc8b8, roughness: .9 }), slate = std({ color: 0x3a4048, roughness: .7 });
  mesh21(g, new THREE.BoxGeometry(11, 9, 24), stone, 0, 4.5, 0); for (const s of [-1, 1]) { const r = mesh21(g, new THREE.BoxGeometry(7.4, .5, 25), slate, s * 3.2, 10.6, 0); r.rotation.z = s * -.6; }
  mesh21(g, new THREE.BoxGeometry(7.4, 24, 7.4), stone, 0, 12, -14); mesh21(g, new THREE.ConeGeometry(6, 15, 4).rotateY(Math.PI / 4), slate, 0, 31.5, -14); mesh21(g, new THREE.CylinderGeometry(.18, .18, 4, 6), std({ color: 0xd2a63a, metalness: .6 }), 0, 41, -14);
  for (const y of [1, -1]) mesh21(g, new THREE.BoxGeometry(1.4, 3.4, .3), std({ color: 0x22303c }), y * 5.6, 5, 4); return g; }
function abbey() { const g = new THREE.Group(), stone = std({ color: 0xbfb7a2, roughness: .9 }), slate = std({ color: 0x353b42, roughness: .7 }), dark = std({ color: 0x2a2f36 });
  mesh21(g, new THREE.BoxGeometry(60, 14, 16), stone, 0, 7, 0); for (const s of [-1, 1]) { const r = mesh21(g, new THREE.BoxGeometry(10.4, .6, 61), slate, 0, 0, 0); r.rotation.set(0, Math.PI / 2, s * .65); r.position.set(0, 17.2, s * 4.4); }
  mesh21(g, new THREE.BoxGeometry(16, 38, 16), stone, -34, 19, 0); mesh21(g, new THREE.ConeGeometry(12, 16, 4).rotateY(Math.PI / 4), slate, -34, 46, 0); mesh21(g, new THREE.BoxGeometry(14, 10, 40), stone, 22, 5, -24); mesh21(g, new THREE.BoxGeometry(14.6, .8, 40.6), dark, 22, 10.4, -24);
  for (let k = 0; k < 8; k++) mesh21(g, new THREE.BoxGeometry(2, 5, .3), dark, -20 + k * 7, 8, 8.1); return g; }
function farmhouse() { const g = new THREE.Group(), stone = std({ color: 0xb8ad98, roughness: .9 }), slate = std({ color: 0x3c4249, roughness: .75 }), wood = std({ color: 0x6b4a2b, roughness: .85 });
  mesh21(g, new THREE.BoxGeometry(18, 6, 10), stone, 0, 3, 0); for (const s of [-1, 1]) { const r = mesh21(g, new THREE.BoxGeometry(19.4, .5, 6.6), slate, 0, 7.6, s * 2.6); r.rotation.x = s * .62; }
  mesh21(g, new THREE.BoxGeometry(2, 5, 2), stone, 6, 9.4, 0); mesh21(g, new THREE.BoxGeometry(12, 7, 11), wood, 17, 3.5, 3); for (const s of [-1, 1]) { const r = mesh21(g, new THREE.BoxGeometry(13, .5, 7.2), slate, 17, 8.6, 3 + s * 2.9); r.rotation.x = s * .5; } return g; }
function pittower() { const g = new THREE.Group(), glass = std({ color: 0x5f8aa6, roughness: .1, metalness: .85 }), white = std({ color: 0xf0f2f2, roughness: .55 }), green = std({ color: 0x14864a, roughness: .6 }), dark = std({ color: 0x2b3037, roughness: .5 });
  mesh21(g, new THREE.BoxGeometry(110, 6, 28), white, 0, 3, 0); mesh21(g, new THREE.BoxGeometry(110, 5, 25), glass, 0, 8.5, 0); mesh21(g, new THREE.BoxGeometry(112, 1.4, 30), green, 0, 11.7, 0); mesh21(g, new THREE.BoxGeometry(16, 40, 16), glass, 20, 32, 0); mesh21(g, new THREE.BoxGeometry(20, 2, 20), white, 20, 52.6, 0); mesh21(g, new THREE.BoxGeometry(14, 6, 14), glass, 20, 56, 0); mesh21(g, new THREE.CylinderGeometry(.5, .5, 26, 6), dark, 20, 72, 0);
  const flag = new THREE.Group(); flag.position.set(20, 78, 0); g.add(flag);
  mesh21(flag, new THREE.PlaneGeometry(14, 10), std({ color: 0x14a050, roughness: .6, side: THREE.DoubleSide }), 7.4, 0, 0); const d = mesh21(flag, new THREE.PlaneGeometry(8.4, 8.4), std({ color: 0xf5d20a, roughness: .6, side: THREE.DoubleSide }), 7.4, 0, .05); d.rotation.z = Math.PI / 4; d.scale.set(.82, .52, 1); mesh21(flag, new THREE.CircleGeometry(2.3, 20), std({ color: 0x1a3f9e, roughness: .6, side: THREE.DoubleSide }), 7.4, 0, .1);
  g.userData.anim = t => { flag.rotation.y = Math.sin(t * 1.6) * .12; }; return g; }
function estaiada() { const g = new THREE.Group(), steel = std({ color: 0xd9dde0, roughness: .4, metalness: .5 }), deck = std({ color: 0x8a9097, roughness: .6 }), cab = new THREE.LineBasicMaterial({ color: 0xeaeef0 }), H = 138;
  const leg = (x0, x1) => { const dx = x1 - x0, len = Math.hypot(dx, H), m = mesh21(g, new THREE.BoxGeometry(5, len, 5), steel, (x0 + x1) / 2, H / 2, 0); m.rotation.z = -Math.atan2(dx, H); }; leg(-24, 24); leg(24, -24);
  for (const s of [-1, 1]) { const a = mesh21(g, new THREE.BoxGeometry(260, 3, 14), deck, s * 135, 22, 0); mesh21(g, new THREE.BoxGeometry(260, 3, 14), deck, s * 135, 22, 0); }
  const pos = []; for (let k = 0; k < 14; k++) for (const s of [-1, 1]) for (const z of [-6, 6]) { const y = 62 + k * 4.6, xs = 10 * (1 - k / 14) * s; pos.push(xs * .6, y, z * .5, s * (30 + k * 17), 23.5, z); }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), cab));
  for (const s of [-1, 1]) mesh21(g, new THREE.BoxGeometry(6, 22, 16), steel, s * 262, 11, 0); return g; }
function mbs() { const g = new THREE.Group(), K = cached('mbsWin', () => { const e = tex(64, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let r = 0; r < 48; r++) for (let q = 0; q < 6; q++) if (Math.random() < .55) { c.fillStyle = ['#ffd88a', '#ffe9b8', '#fff3d6', '#cfe6ff'][(Math.random() * 4) | 0]; c.fillRect(q * 10 + 2, r * 10 + 2, 7, 6); } }, 1, 1), d = tex(64, 512, (c, w, h) => { c.fillStyle = '#7d8a96'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b2530'; for (let r = 0; r < 48; r++) for (let q = 0; q < 6; q++) c.fillRect(q * 10 + 2, r * 10 + 2, 7, 6); }, 1, 1); return { e, d }; });
  const mat = std({ map: K.d, emissive: 0xffffff, emissiveMap: K.e, emissiveIntensity: .9, roughness: .35, metalness: .45 }), sky = std({ color: 0xdfe4e8, roughness: .4, metalness: .5 }), pool = std({ color: 0x2aa6c8, roughness: .1, metalness: .2, emissive: 0x0a4a66 });
  for (const [k, lean] of [[-1, .045], [0, 0], [1, -.045]]) { const t = new THREE.Group(); t.position.set(k * 78, 0, 0); const b = mesh21(t, new THREE.BoxGeometry(44, 190, 56), mat, 0, 95, 0); t.rotation.z = lean; g.add(t); }
  mesh21(g, new THREE.BoxGeometry(250, 9, 46), sky, 0, 196, 0); mesh21(g, new THREE.BoxGeometry(80, 7, 40), sky, 150, 197, 0).rotation.z = .04; mesh21(g, new THREE.BoxGeometry(120, .6, 14), pool, -30, 201, 0); mesh21(g, new THREE.BoxGeometry(64, 5, 34), std({ color: 0x2b3037, roughness: .5 }), 0, 4, 0).scale.set(4.2, 1, 1.6); return g; }
function esplanade() { const g = new THREE.Group(), shell = std({ color: 0xc9a85a, roughness: .35, metalness: .7 }), spike = std({ color: 0xb48f3c, roughness: .4, metalness: .7 });
  const dome = (x, R, h) => { const d = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), shell); d.position.set(x, 0, 0); d.scale.y = h / R; g.add(d);
    const n = 150, cg = new THREE.ConeGeometry(1.6, 7, 3).translate(0, 3.5, 0).rotateX(Math.PI / 2), im = new THREE.InstancedMesh(cg, spike, n), dm = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const y = (i + .5) / n, ph = i * 2.399963, rr = Math.sqrt(1 - y * y), ex = Math.cos(ph) * rr, ez = Math.sin(ph) * rr, px = ex * R + x, py = y * h, pz = ez * R, a = ex / R, b = y / h, c = ez / R, l = Math.hypot(a, b, c) || 1; dm.position.set(px, py, pz); dm.lookAt(px + a / l * 10, py + b / l * 10, pz + c / l * 10); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); } g.add(im); };
  dome(-34, 30, 22); dome(30, 26, 19); mesh21(g, new THREE.BoxGeometry(110, 3, 50), std({ color: 0xcfcfcf, roughness: .6 }), 0, 1.5, 0).position.y = -.5; return g; }
function merlion() { const g = new THREE.Group(), white = std({ color: 0xeceff1, roughness: .5 }), water = std({ color: 0x9fd8ee, roughness: .1, transparent: true, opacity: .75 });
  mesh21(g, new THREE.CylinderGeometry(9, 11, 3, 14), std({ color: 0x8b9096 }), 0, 1.5, 0); const body = mesh21(g, new THREE.CylinderGeometry(4, 6.5, 22, 14), white, 0, 14, 0); const tail = mesh21(g, new THREE.TorusGeometry(5, 1.8, 8, 16, Math.PI * 1.2), white, -4, 5, 0); tail.rotation.set(0, 0, 1.9);
  mesh21(g, new THREE.SphereGeometry(5.4, 14, 12), white, 0, 28, 0); const mane = mesh21(g, new THREE.TorusGeometry(5.6, 1.5, 8, 18), white, 0, 28, -.8); mane.rotation.x = Math.PI / 2 - .3; mesh21(g, new THREE.BoxGeometry(5, 2.6, 4), white, 0, 25.6, 4.8);
  for (let k = 0; k < 6; k++) { const s = mesh21(g, new THREE.SphereGeometry(.9 - k * .05, 6, 5), water, 0, 25 - k * 2.2, 8 + k * 2.4); } return g; }
function supertree() { const g = new THREE.Group(), trunk = std({ color: 0x5a4a40, roughness: .8 }), canopy = std({ color: 0x7a2f8a, roughness: .5, emissive: 0x4a1060, emissiveIntensity: .6 }), green = std({ color: 0x2f7a3a, roughness: .9 });
  mesh21(g, new THREE.CylinderGeometry(2.4, 4.2, 38, 10), trunk, 0, 19, 0); mesh21(g, new THREE.ConeGeometry(17, 9, 18, 1, true).rotateX(Math.PI), canopy, 0, 43, 0).material.side = THREE.DoubleSide; mesh21(g, new THREE.CylinderGeometry(15, 15, 1, 18), green, 0, 38.6, 0); mesh21(g, new THREE.CylinderGeometry(.3, .3, 8, 5), trunk, 0, 49, 0);
  mesh21(g, new THREE.TorusGeometry(10, .35, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5ad8 }), 0, 40, 0); return g; }
NEWP.pitbuilding = pitbuilding; NEWP.church = church; NEWP.abbey = abbey; NEWP.farmhouse = farmhouse; NEWP.pittower = pittower; NEWP.estaiada = estaiada; NEWP.mbs = mbs; NEWP.esplanade = esplanade; NEWP.merlion = merlion; NEWP.supertree = supertree;
Object.assign(NEWR, { pitbuilding: 95, church: 30, abbey: 50, farmhouse: 26, pittower: 70, estaiada: 160, mbs: 150, esplanade: 70, merlion: 22, supertree: 24 });


export function buildArena(scene0, T, Q = {}, themeId = 'apex') {
  ANI = Q.aniso || 8; const K = Q.res || 1, th = THEMES[themeId] || THEMES.apex, isApex = themeId === 'apex', layout = T.layout || {};
  const scene = new THREE.Group(); scene0.add(scene); // semua objek arena ada di satu grup supaya mudah dibuang saat ganti sirkuit
  const N = T.N, out = { lamps: [], crowd: [], trees: null, anim: [], theme: th, themeId }, rng = mkRng(isApex ? 20260 : 20260 + themeId.length * 7919 + themeId.charCodeAt(0));
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
  const cx0 = (x0 + x1) / 2, cz0 = (z0 + z1) / 2, half = Math.hypot(x1 - x0, z1 - z0) / 2; out.center = [cx0, cz0]; out.radius = half;
  const left = i => [Math.cos(T.psi[i % N]), -Math.sin(T.psi[i % N])];
  const nearTrack = (x, z) => { let m = 1e18; for (let i = 0; i < N; i += 2) { const dx = T.x[i] - x, dz = T.z[i] - z, q = dx * dx + dz * dz; if (q < m) m = q; } return Math.sqrt(m); };
  const shade = (o, cast = true, recv = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; m.userData.shadowRoot = true; } }); return o; };
  const waterPoly = layout.water || null, inWater = (x, z) => { if (!waterPoly) return false; let c = false; for (let i = 0, j = waterPoly.length - 1; i < waterPoly.length; j = i++) { const a = waterPoly[i], b = waterPoly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // ---------- textures ----------
  const am = cached('asphalt' + K, () => asphaltMaps(512 * K)), asphalt = am.map;
  const kerbRW = cached('kerbRW' + K, () => tex(32 * K, 128 * K, (g, w, h) => { g.fillStyle = '#e8e8e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8262a'; g.fillRect(0, 0, w, h / 2); }));
  const kerbRY = cached('kerbRY' + K, () => tex(32 * K, 128 * K, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8262a'; g.fillRect(0, 0, w, h / 2); }));
  const gk = th.grass, grassT = cached('grass' + themeId + K, () => tex(256 * K, 256 * K, (g, w, h) => { g.fillStyle = gk.base; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000 * K * K; i++) { g.fillStyle = `hsl(${gk.hue[0] + Math.random() * (gk.hue[1] - gk.hue[0])},${gk.sat[0] + Math.random() * (gk.sat[1] - gk.sat[0])}%,${gk.lit[0] + Math.random() * (gk.lit[1] - gk.lit[0])}%)`; g.fillRect(Math.random() * w, Math.random() * h, 2 * K, 3 * K); } }, 900, 900));
  const gravelT = cached('gravel' + themeId + K, () => tex(256 * K, 256 * K, (g, w, h) => { g.fillStyle = th.gravel; g.fillRect(0, 0, w, h); grain(g, w, h, 170, 90, 1.2); }, 1, 1));
  const concrete = cached('concrete' + K, () => tex(256 * K, 64 * K, (g, w, h) => { g.fillStyle = '#b9bcbf'; g.fillRect(0, 0, w, h); grain(g, w, h, 185, 30, .6); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); }));
  const ads = th.ads.map(a => a[0]), cols = th.ads.map(a => a[1]), light = c => c === '#f2c230' || c === '#e8e8e4' || c === '#8d949b';
  const banner = cached('banner' + themeId + K, () => tex(2048 * K, 64 * K, (g, w, h) => { const s = K; ads.forEach((a, i) => { g.fillStyle = cols[i]; g.fillRect(i * 256 * s, 0, 256 * s, h); g.fillStyle = light(cols[i]) ? '#111' : '#fff'; g.save(); g.translate(i * 256 * s + 128 * s, h / 2 + 2 * s); g.scale(0.34 * s, s); g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a, 0, 0); g.restore(); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(i * 256 * s, h - 6 * s, 256 * s, 3 * s); }); }));
  const fenceT = cached('fence' + K, () => tex(64 * K, 64 * K, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(210,214,218,.95)'; g.lineWidth = 2.2 * K; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i * K, 0); g.lineTo((i + 64) * K, 64 * K); g.stroke(); g.beginPath(); g.moveTo((i + 64) * K, 0); g.lineTo(i * K, 64 * K); g.stroke(); } }, 1, 1));
  const crowdT = cached('crowd' + K, () => tex(1024 * K, 128 * K, (g, w, h) => { g.fillStyle = '#252528'; g.fillRect(0, 0, w, h); const sk = ['#f1c6a0', '#d99e72', '#a86d44', '#7a4a2c', '#f6d8bd'], sh = ['#c8262a', '#e8e8e4', '#18407a', '#f2c230', '#0b5d3b', '#222', '#e87722', '#5a2a82', '#d6d6d6'];
    g.save(); g.scale(K, K); for (let row = 0; row < 4; row++) for (let x = 0; x < w / K; x += 10) { const px = x + Math.random() * 6, py = 18 + row * 28 + Math.random() * 4; g.fillStyle = sh[(Math.random() * sh.length) | 0]; g.fillRect(px - 5, py + 6, 11, 20); g.fillStyle = sk[(Math.random() * sk.length) | 0]; g.beginPath(); g.arc(px, py, 4.6, 0, 7); g.fill(); if (Math.random() < .07) { g.fillStyle = sh[(Math.random() * sh.length) | 0]; g.fillRect(px - 2, py - 22, 14, 9); g.fillStyle = '#eee'; g.fillRect(px - 3, py - 22, 1.4, 26); } } g.restore(); }));
  out.crowd.push(crowdT);
  const macro = cached('macro', macroTex);
  // ---------- ribbons ----------
  const mk = (geo, mat, recv = true) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = recv; scene.add(m); return m; };
  function ribbonFn(f, y, vlen, mat) { const pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), ix = [];
    for (let i = 0; i <= N; i++) { const k = i % N, [lx, lz] = left(k), [d0, d1] = f(k); pos.set([T.x[k] + lx * d0, y, T.z[k] + lz * d0, T.x[k] + lx * d1, y, T.z[k] + lz * d1], i * 6); uv.set([0, i * T.ds / vlen, 1, i * T.ds / vlen], i * 4); }
    for (let i = 0; i < N; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return mk(g, mat); }
  function vstrip(d, y0, y1, vlen, mat, hrep = 1) { const pos = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) { const k = i % N, [lx, lz] = left(k), s = i * T.ds / vlen; pos.push(T.x[k] + lx * d, y0, T.z[k] + lz * d, T.x[k] + lx * d, y1, T.z[k] + lz * d); uv.push(s, 0, s, hrep); }
    for (let i = 0; i < N; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return mk(g, mat); }
  const roadMat = std({ map: asphalt, normalMap: am.normal, normalScale: new THREE.Vector2(.55, .55), roughness: .86 }); ribbonFn(() => [-Track.HW, Track.HW], .02, 14, roadMat);
  if (T.pitOK) { const PIT_FAST = 10.6, sd = T.pit.side, PI = T.pit, inZ = k => T.inPit(k), pw = new THREE.MeshBasicMaterial({ color: 0xf0f0f0 }), py = new THREE.MeshBasicMaterial({ color: 0xffc400 }); // v30: pit lane
    ribbonFn(k => inZ(k) ? (sd > 0 ? [Track.HW, 16.6] : [-16.6, -Track.HW]) : [0, 0], .045, 14, roadMat);
    ribbonFn(k => inZ(k) ? (sd > 0 ? [9.0, 9.22] : [-9.22, -9.0]) : [0, 0], .06, 10, pw);
    ribbonFn(k => { const s = T.sSigned(k); return s >= PI.ENTRY && s <= PI.EXIT2 ? (sd > 0 ? [16.0, 16.3] : [-16.3, -16.0]) : [0, 0]; }, .06, 10, py);
    ribbonFn(k => { const s = T.sSigned(k); return s >= PI.BOX0 - 6 && s <= PI.BOX0 + PI.BOXDX * 12 + 6 ? (sd > 0 ? [17.2, 22] : [-22, -17.2]) : [0, 0]; }, .05, 14, std({ color: 0x3a3d44, roughness: .9 }));
    { const sg = new THREE.MeshBasicMaterial({ color: 0x19c25a, transparent: true, opacity: 0.45 }); ribbonFn(k => { const s = T.sSigned(k); return s >= PI.BOX0 - 6 && s <= PI.BOX0 + PI.BOXDX * 12 + 6 ? (sd > 0 ? [11.6, 16.4] : [-16.4, -11.6]) : [0, 0]; }, .075, 6, sg); } // v31: zona servis otomatis (berhenti di sini)
    const dashT = cached('pitDash', () => tex(32, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffc400'; g.fillRect(0, 0, w, h * 0.5); })), dashM = new THREE.MeshBasicMaterial({ map: dashT, transparent: true });
    ribbonFn(k => { const s = T.sSigned(k); return s >= PI.ENTRY && s <= PI.EXIT2 ? (sd > 0 ? [PIT_FAST - 0.35, PIT_FAST + 0.35] : [-PIT_FAST - 0.35, -PIT_FAST + 0.35]) : [0, 0]; }, .07, 8, dashM); // garis putus-putus kuning = jalur cepat pit
    const sign = (s, label, col) => { const i = Math.round((((s % T.L) + T.L) % T.L) / T.ds) % N, [lx, lz] = left(i), tx = cached('pitSign' + label + col, () => tex(256, 96, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#fff'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h / 2 + 4); })), gp = new THREE.Group(), pm = std({ color: 0x777b82, metalness: .5, roughness: .5 });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.95), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide })); panel.position.y = 4.3; gp.add(panel); for (const x of [-2.4, 2.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.18, 4.3, .18), pm); p.position.set(x, 2.15, 0); gp.add(p); }
      gp.position.set(T.x[i] + lx * sd * 9.3, 0, T.z[i] + lz * sd * 9.3); gp.rotation.y = T.psi[i] + Math.PI; scene.add(gp); };
    sign(PI.ENTRY - 12, 'PIT', '#ff7a00'); sign(PI.LIMIT, '80', '#d11'); sign(PI.EXIT2 - 10, 'PIT EXIT', '#19a84a'); } // apron, garis jalur cepat, rambu PIT/80/EXIT, area garasi
  const white = new THREE.MeshBasicMaterial({ color: 0xf0f0f0 }); ribbonFn(() => [-6.95, -6.7], .035, 10, white); ribbonFn(() => [6.7, 6.95], .035, 10, white);
  for (const s of [-1, 1]) { ribbonFn(() => s > 0 ? [Track.HW, Track.KERB] : [-Track.KERB, -Track.HW], .03, 2.4, std({ map: kerbRW, roughness: .6 }));
    ribbonFn(k => { const e = Math.max(0, Math.min(1, (T.k[k] * s * 1.0) / 0.0055 - 0.15)) * 2.6; return s > 0 ? [Track.KERB, Track.KERB + e] : [-Track.KERB - e, -Track.KERB]; }, .028, 2.4, std({ map: kerbRY, roughness: .6 }));
    ribbonFn(() => s > 0 ? [Track.GRASS, Track.GRAVEL] : [-Track.GRAVEL, -Track.GRASS], .0, 12, std({ map: gravelT })); }
  const gmat = withMacro(std({ map: grassT, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 }), macro);
  const gnd = mk(new THREE.PlaneGeometry(9000, 9000), gmat); gnd.rotation.x = -Math.PI / 2; gnd.position.set(cx0, -.05, cz0);
  // ---------- air pelabuhan + dinding dermaga (hanya tema yang punya layout.water) ----------
  if (waterPoly && th.water) { const wg = new THREE.ShapeGeometry(new THREE.Shape(waterPoly.map(q => new THREE.Vector2(q[0], -q[1])))); wg.rotateX(-Math.PI / 2);
    const wn = cached('waveN' + K, () => waveNormal(256 * K)), wm = new THREE.MeshStandardMaterial({ color: th.water.color, roughness: .06, metalness: .35, normalMap: wn, normalScale: new THREE.Vector2(.55, .55), envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const wmesh = new THREE.Mesh(wg, wm); wmesh.position.y = 0; wmesh.receiveShadow = true; scene.add(wmesh); out.anim.push(t => { wn.offset.set(t * .006, t * .0035); });
    const qp = [], ne = waterPoly.length - 2; for (let i = 0; i < ne - 1; i++) { const a = waterPoly[i], b = waterPoly[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 1) continue; const bx = new THREE.BoxGeometry(len + .5, 1.5, 1.6); bx.rotateY(Math.atan2(-dz, dx)); bx.translate((a[0] + b[0]) / 2, .45, (a[1] + b[1]) / 2 + .8); qp.push(vcol(bx, 0x9ea2a6)); }
    if (qp.length && !layout.lake) { const qm = new THREE.Mesh(mergeGeometries(qp), std({ vertexColors: true, roughness: .85 })); qm.receiveShadow = true; scene.add(qm); } }
  // ---------- garis start/finish + kotak grid ----------
  { const quad = (cx, cz, psi, w, l, y) => { const fx = Math.sin(psi), fz = Math.cos(psi), lx = Math.cos(psi), lz = -Math.sin(psi), P = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [cx + lx * a * w / 2 + fx * b * l / 2, y, cz + lz * a * w / 2 + fz * b * l / 2]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 2, 1, 1, 2, 3]); return g; };
    const chk = cached('chk', () => tex(64, 8, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#f2f2f2' : '#101010'; g.fillRect(i * 4, j * 4, 4, 4); } }, 1, 1));
    const sline = new THREE.Mesh(quad(T.x[0], T.z[0], T.psi[0], Track.HW * 2, 1.2, .045), new THREE.MeshBasicMaterial({ map: chk, side: THREE.DoubleSide })); sline.renderOrder = 2; scene.add(sline);
    const box = cached('gridBox', () => tex(64, 128, (g, w, h) => { g.strokeStyle = 'rgba(245,245,245,.9)'; g.lineWidth = 5; g.beginPath(); g.moveTo(8, 120); g.lineTo(8, 14); g.lineTo(56, 14); g.lineTo(56, 120); g.stroke(); }, 1, 1)), gl = [];
    for (let s = 0; s < 12; s++) { const idx = (N - 2 - 2 * s + N) % N, off = (s % 2 ? -2.2 : 2.2), lx = Math.cos(T.psi[idx]), lz = -Math.sin(T.psi[idx]); gl.push(quad(T.x[idx] + lx * off, T.z[idx] + lz * off, T.psi[idx], 2.6, 5.2, .042)); }
    const gm = new THREE.Mesh(mergeGeometries(gl), new THREE.MeshBasicMaterial({ map: box, transparent: true, depthWrite: false, side: THREE.DoubleSide })); gm.renderOrder = 2; scene.add(gm); }
  // ---------- barriers: concrete + ad boards, catch fence, tyre walls ----------
  const adm = std({ map: banner, side: THREE.DoubleSide, roughness: .5 }); if (th.night) { adm.emissive = new THREE.Color(0xffffff); adm.emissiveMap = banner; adm.emissiveIntensity = .95; }
  const cm = std({ map: concrete, side: THREE.DoubleSide, roughness: .8 });
  for (const s of [-1, 1]) { const w1 = vstrip(s * Track.WALL, 0, 1.25, 6, cm); w1.castShadow = true; w1.userData.shadowRoot = true; vstrip(s * (Track.WALL - 0.04), 0.18, 1.0, 76.8, adm);
    const fm = new THREE.MeshBasicMaterial({ map: fenceT, transparent: true, alphaTest: .4, side: THREE.DoubleSide }); vstrip(s * (Track.WALL + 0.4), 1.25, 5.6, 4, fm, 1.1);
    ribbonFn(() => s > 0 ? [Track.WALL - 0.04, Track.WALL + 0.5] : [-Track.WALL - 0.5, -Track.WALL + 0.04], 1.25, 6, cm); }
  const m4 = new THREE.Matrix4();
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, 6.2, .12).translate(0, 3.1, 0), std({ color: 0x6b7178, metalness: .6, roughness: .5 }), Math.floor(N * T.ds / 8) * 2); let pn = 0;
  for (const s of [-1, 1]) for (let i = 0; i < N; i += 2) { const [lx, lz] = left(i); m4.makeTranslation(T.x[i] + lx * s * (Track.WALL + 0.4), 0, T.z[i] + lz * s * (Track.WALL + 0.4)); if (pn < posts.count) posts.setMatrixAt(pn++, m4); } posts.count = pn; scene.add(posts);
  if (th.night) { // tiang lampu jalan (selang-seling kiri/kanan) + kolam cahaya di aspal (aditif, tanpa lampu nyata supaya ringan)
    const step = 7, cnt = Math.ceil(N / step), W1 = Track.WALL + 1.6, poleM = std({ color: 0x59606a, metalness: .6, roughness: .45 }), headM = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, .2, 11, 6).translate(0, 5.5, 0), poleM, cnt), heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, .22, 2.2), headM, cnt);
    const poolT = cached('pool', () => tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,.85)'); gr.addColorStop(.45, 'rgba(255,190,120,.32)'); gr.addColorStop(1, 'rgba(255,170,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 1, 1, true));
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cnt);
    const mm = new THREE.Matrix4(), rot = new THREE.Matrix4(); let n = 0;
    for (let k = 0; k < cnt; k++) { const i = (k * step) % N, side = k % 2 ? -1 : 1, [lx, lz] = left(i); rot.makeRotationY(T.psi[i]);
      mm.copy(rot).setPosition(T.x[i] + lx * side * W1, 0, T.z[i] + lz * side * W1); poles.setMatrixAt(n, mm);
      mm.copy(rot).setPosition(T.x[i] + lx * side * (W1 - 2.0), 11, T.z[i] + lz * side * (W1 - 2.0)); heads.setMatrixAt(n, mm);
      mm.makeTranslation(T.x[i], .07, T.z[i]); pools.setMatrixAt(n, mm); n++; }
    poles.count = heads.count = pools.count = n; pools.renderOrder = 3; scene.add(poles, heads, pools); }
  { const tg = new THREE.CylinderGeometry(.5, .5, .55, 10), tm = std({ color: 0xffffff, roughness: .95 }), tl = []; for (let i = 0; i < N; i++) for (const s of [-1, 1]) if (T.k[i] * s < -0.0045) tl.push([i, s]);
    const im = new THREE.InstancedMesh(tg, tm, Math.max(1, Math.min(tl.length * 2, 900))), c = new THREE.Color(); let n = 0;
    for (const [i, s] of tl) { const [lx, lz] = left(i), d = s * (Track.WALL - 1.0); for (let h = 0; h < 2 && n < im.count; h++) { m4.makeTranslation(T.x[i] + lx * d, .28 + h * .56, T.z[i] + lz * d); im.setMatrixAt(n, m4); im.setColorAt(n, c.setHex(((i >> 2) + h) % 3 === 0 ? 0xd62b2b : ((i >> 2) + h) % 3 === 1 ? 0xf2f2f2 : 0x1d3f8f)); n++; } } im.count = n; scene.add(im); }
  // ---------- grandstands with crowd ----------
  const keepOut = []; // lingkaran tempat pohon tidak boleh tumbuh
  const clearFor = (i0, side, len, depth, off) => { const [lx, lz] = left(i0), fx = Math.sin(T.psi[i0]), fz = Math.cos(T.psi[i0]); for (let u = -len / 2; u <= len / 2; u += 12) for (const w of [off, off + depth * .5, off + depth]) { if (nearTrack(T.x[i0] + fx * u + lx * side * w, T.z[i0] + fz * u + lz * side * w) < Track.WALL + 4) return false; } return true; };
  function stand(i0, side, len, tiers, roof) { if (!isApex && !clearFor(i0, side, len, tiers * 1.05 + 6, Track.WALL + 5)) return null;
    const g = new THREE.Group(), rise = .95, run = 1.05, pos = [], uv = [], ix = [], tp = [], tix = [];
    for (let t = 0; t < tiers; t++) { const x0 = side * t * run, x1 = side * (t + 1) * run, y0 = t * rise, y1 = (t + 1) * rise;
      let n = pos.length / 3; pos.push(x0, y0, -len / 2, x0, y0 + 1.5, -len / 2, x0, y0, len / 2, x0, y0 + 1.5, len / 2); uv.push(0, 0, 0, 1, len / 14, 0, len / 14, 1); ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      n = tp.length / 3; tp.push(x0, y1, -len / 2, x1, y1, -len / 2, x0, y1, len / 2, x1, y1, len / 2); tix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    const gm = (p, u, i, m) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(i); q.computeVertexNormals(); return new THREE.Mesh(q, m); };
    const rm = gm(pos, uv, ix, std({ map: crowdT, side: THREE.DoubleSide, roughness: .95 })); g.add(rm); g.add(gm(tp, null, tix, std({ color: 0x8e9398, side: THREE.DoubleSide })));
    const H = tiers * rise, back = new THREE.Mesh(new THREE.BoxGeometry(.4, H + 1.5, len), std({ color: 0x7c8187 })); back.position.set(side * (tiers * run + .2), (H + 1.5) / 2, 0); g.add(back);
    if (roof) { const r = new THREE.Mesh(new THREE.BoxGeometry(tiers * run + 4, .5, len + 6), std({ color: 0xdfe3e6, metalness: .3, roughness: .4 })); r.position.set(side * (tiers * run / 2 - 1.5), H + 4.5, 0); r.rotation.z = side * -.07; g.add(r);
      for (let z = -len / 2; z <= len / 2; z += 18) { const c = new THREE.Mesh(new THREE.BoxGeometry(.5, H + 4.5, .5), std({ color: 0xa6abb0 })); c.position.set(side * (tiers * run + .3), (H + 4.5) / 2, z); g.add(c); } }
    const [lx, lz] = left(i0), off = side * (Track.WALL + 5); g.position.set(T.x[i0] + lx * off, 0, T.z[i0] + lz * off); g.rotation.y = T.psi[i0]; scene.add(g); shade(g); keepOut.push([g.position.x, g.position.z, len / 2 + 25]); return g; }
  const sl = layout.stands || [[24, 1, 230, 15, true], [80, 1, 150, 9, true], [100, -1, 120, 9, true], [Math.round(N * .6), 1, 80, 7, false]]; for (const a of sl) stand(...a);
  { let placed = 0; for (let i = 0; i < N && placed < 4; i += 37) if (Math.abs(T.k[i]) > 0.0055 && i > 120) { if (stand(i, T.k[i] > 0 ? -1 : 1, 60, 8, placed % 2 === 0)) placed++; i += 120; } } // tribun sudut di sisi luar tikungan tajam
  // pit building (opposite the main stand) + control tower
  if (isApex || clearFor(22, -1, 236, 11, 28)) { const [lx, lz] = left(22), pb = new THREE.Group(), door = tex(512, 128, (g, w, h) => { g.fillStyle = '#dfe2e5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = '#2a2f36'; g.fillRect(i * 64 + 8, 40, 48, 76); g.fillStyle = ['#c8262a', '#18407a', '#0d7f9a', '#f2c230', '#0b5d3b', '#e87722', '#5a2a82', '#222'][i]; g.fillRect(i * 64 + 8, 22, 48, 12); } g.fillStyle = '#8b9096'; g.fillRect(0, 0, w, 14); }, 1, 1);
    door.repeat.set(230 / 32, 1); const b1 = new THREE.Mesh(new THREE.BoxGeometry(9, 8, 236), [std({ map: door }), std({ color: 0xcfd3d6 }), std({ color: 0xcfd3d6 }), std({ color: 0x888 }), std({ color: 0xcfd3d6 }), std({ color: 0xcfd3d6 })]);
    b1.position.set(0, 4, 0); pb.add(b1); const tw = new THREE.Mesh(new THREE.BoxGeometry(12, 22, 22), std({ color: 0xb9c0c7, metalness: .2 })); tw.position.set(-3, 11, 70); pb.add(tw);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4, 22.2), std({ color: 0x1c2a38, metalness: .8, roughness: .1 })); gl.position.set(-3, 16, 70); pb.add(gl);
    pb.position.set(T.x[22] - lx * 33, 0, T.z[22] - lz * 33); pb.rotation.y = T.psi[22]; scene.add(pb); shade(pb); keepOut.push([pb.position.x, pb.position.z, 140]); }
  // start gantry with five lights
  { const gg = new THREE.Group(), pil = std({ color: 0x6a7077, metalness: .6, roughness: .4 }), span = (Track.WALL - 2) * 2;
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9, 1.4), pil); p.position.set(s * (Track.WALL - 2), 4.5, 0); gg.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 2.2, 1.6), std({ map: banner, roughness: .5 })); beam.position.y = 9.6; gg.add(beam);
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .3, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a0707 })); l.position.set(-4 + i * 2, 7.9, -.9); gg.add(l); out.lamps.push(l); }
    gg.position.set(T.x[0], 0, T.z[0]); gg.rotation.y = T.psi[0]; scene.add(gg); shade(gg); }
  out.setLights = n => out.lamps.forEach((l, i) => l.material.color.setHex(i < n ? 0xff2a1a : 0x2a0707));
  // ---------- jembatan/gantry iklan melintasi lintasan ----------
  for (const f of layout.bridges || []) { const i = Math.round(f * N) % N, g = new THREE.Group(), pil = std({ color: 0x8a9097, metalness: .5, roughness: .45 }), W = Track.WALL + 1.5, span = W * 2 + 1.4;
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 10, 1.7), pil); p.position.set(s * W, 5, 0); g.add(p); const br = new THREE.Mesh(new THREE.BoxGeometry(.35, 6, .35), pil); br.position.set(s * (W - 1.6), 6.3, 0); br.rotation.z = s * -.55; g.add(br); }
    const dark = std({ color: 0x4d535a, metalness: .4, roughness: .5 }); const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 2.2, 1.2), [dark, dark, dark, dark, std({ map: banner, roughness: .5 }), std({ map: banner, roughness: .5 })]); beam.position.y = 9.4; g.add(beam);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(span, .35, 2.4), dark); deck.position.y = 8.2; g.add(deck); const lamp = new THREE.Mesh(new THREE.BoxGeometry(span * .8, .12, .3), new THREE.MeshBasicMaterial({ color: 0xfff5dd })); lamp.position.set(0, 8.0, 0); g.add(lamp);
    g.position.set(T.x[i], 0, T.z[i]); g.rotation.y = T.psi[i]; scene.add(g); shade(g); }
  // ---------- props tematik (kincir ria, pagoda, torii, vila, menara lonceng) ----------
  { const pr = mkRng(4242); for (const p of layout.props || []) { let o = null; if (p.t === 'ferris') o = ferris(); else if (p.t === 'pagoda') o = pagoda(); else if (p.t === 'torii') o = torii(); else if (p.t === 'villa') o = villa(pr); else if (p.t === 'campanile') o = campanile(); else if (p.t === 'yacht') o = yacht(pr); else if (p.t === 'casino') o = casino(); else if (p.t === 'obstower') o = obstower(); else if (p.t === 'mesa') o = mesa(pr); else if (NEWP[p.t]) { try { o = NEWP[p.t](pr); } catch (e) { console.warn('[arena] prop gagal dibuat:', p.t, e); } } if (!o) continue;
      if (th.night) o.traverse(m => { if (!m.isMesh) return; for (const mt of (Array.isArray(m.material) ? m.material : [m.material])) if (mt && mt.isMeshStandardMaterial && !mt.emissiveMap && mt.emissive.getHex() === 0) mt.emissive.copy(mt.color).multiplyScalar(.3); });
      o.position.set(p.x, 0, p.z); o.rotation.y = p.r || 0; if (p.s) o.scale.setScalar(p.s); scene.add(o); shade(o); if (o.userData.anim) out.anim.push(o.userData.anim); keepOut.push([p.x, p.z, p.t === 'ferris' ? 55 : p.t === 'campanile' ? 30 : p.t === 'yacht' ? 14 : p.t === 'casino' ? 62 : p.t === 'obstower' ? 40 : p.t === 'mesa' ? 62 * (p.s || 1) : NEWR[p.t] ? NEWR[p.t] * (p.s || 1) : 36]); } }
  // ---------- forest, hills, sky ----------
  const near = (x, z, r) => { for (let i = 0; i < N; i += 2) { const dx = T.x[i] - x, dz = T.z[i] - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
  const blocked = (x, z, pad = 0) => { if (Math.hypot(x - T.x[24], z - T.z[24]) < 190) return true; if (waterPoly && inWater(x, z)) return true; if (isApex) return false; for (const [kx, kz, kr] of keepOut) if (Math.hypot(x - kx, z - kz) < kr + pad) return true; return false; };

  // ---------- kota: gedung berjendela (satu mesh gabungan) untuk tema dengan th.city ----------
  if (th.city && Q.trees > 0) { const cy = th.city, br = mkRng(9091), pal = cy.pal.map(h => new THREE.Color(h)), bd = [], bg = [];
    const night = !!cy.night, facE = night ? cached('facadeNE', () => tex(256, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let q = 0; q < 8; q++) if (Math.random() < .58) { g.fillStyle = ['#ffd88a', '#ffe9b8', '#9fe3ff', '#ffb0d8', '#fff3d6', '#b9a6ff'][(Math.random() * 6) | 0]; g.fillRect(q * 32 + 6, r * 32 + 5, 20, 22); } }, 1, 1)) : null;
    const fac = night ? cached('facadeN', () => tex(256, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b2029'; for (let r = 0; r < 4; r++) for (let q = 0; q < 8; q++) g.fillRect(q * 32 + 6, r * 32 + 5, 20, 22); }, 1, 1)) : cached('facade', () => tex(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#32414f'; g.fillRect(14, 12, 36, 36); g.fillStyle = '#566a7c'; g.fillRect(14, 12, 36, 14); g.fillStyle = '#d6d0c4'; g.fillRect(12, 48, 40, 4); g.fillRect(31, 12, 2, 36); }, 1, 1));
    let placed = 0, tr = 0; while (placed < cy.n && tr++ < cy.n * 40) { const i = (br() * N) | 0, [lx, lz] = left(i), side = br() < .5 ? -1 : 1, d = side * (Track.WALL + cy.ring[0] + br() * (cy.ring[1] - cy.ring[0])), x = T.x[i] + lx * d, z = T.z[i] + lz * d;
      const w = 16 + br() * 16, dp = 14 + br() * 14, h = cy.h[0] + br() * (cy.h[1] - cy.h[0]), rad = Math.max(w, dp) * .62; if (nearTrack(x, z) < Track.WALL + 22 + rad || blocked(x, z)) continue;
      if (waterPoly && (inWater(x + rad, z) || inWater(x - rad, z) || inWater(x, z + rad) || inWater(x, z - rad))) continue; if (bd.some(b => Math.hypot(b[0] - x, b[1] - z) < b[2] + rad + 6)) continue;
      const g = new THREE.BoxGeometry(w, h, dp), uv = g.attributes.uv, tint = pal[(br() * pal.length) | 0], sh = .9 + br() * .14, nu = Math.max(1, Math.round(w / (night ? 16 : 8))), nd = Math.max(1, Math.round(dp / (night ? 16 : 8))), nv = night ? Math.max(1, Math.round(h / 14.4)) : Math.max(2, Math.round(h / 3.6)), ca = new Float32Array(24 * 3);
      for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const k = f * 4 + v, u0 = uv.getX(k), v0 = uv.getY(k); if (f < 2) uv.setXY(k, u0 * nd, v0 * nv); else if (f < 4) uv.setXY(k, .02, .02); else uv.setXY(k, u0 * nu, v0 * nv); const m = f === 2 ? .55 : sh; ca.set([tint.r * m, tint.g * m, tint.b * m], k * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.rotateY(T.psi[i] + (br() < .25 ? (br() - .5) * .5 : 0)); g.translate(x, h / 2, z); bg.push(g); bd.push([x, z, rad]); keepOut.push([x, z, rad + 8]); placed++; }
    if (bg.length) { const bm = new THREE.Mesh(mergeGeometries(bg), std(night ? { map: fac, vertexColors: true, roughness: .85, emissive: 0xffffff, emissiveMap: facE, emissiveIntensity: 1.2 } : { map: fac, vertexColors: true, roughness: .85 })); scene.add(bm); shade(bm); out.cityMesh = bm; } }
  // v146: PEPOHONAN PADAT (hanya sirkuit biasa, hanya gfx Tinggi ke atas: Q.dense dari main.js). Jumlah x Q.dense (Tinggi 2,0 / Ultra 2,1 / Autentik 2,2 = +100/110/120%), pohon dirapatkan ke sisi luar pembatas (jarak berbias ke dinding), dan jarak ke bangunan/tribun/biang lala +12 m. Q.dense kosong = perilaku lama persis.
  const DENSE = Q.dense || 1, NT = Math.round((Q.trees || 0) * DENSE), BP = Q.dense ? 12 : 0, RD = () => Q.dense ? Math.pow(rng(), 1.7) : rng();
  const SV = Q.trees > 0 ? (Q.treeVariants !== undefined ? Q.treeVariants : treeVariants(themeId, th.trees)) : null; // v15: pohon GLB (null = pohon prosedural lama, kode di bawah tak diubah)
  if (SV) { // ---- pohon GLB: satu InstancedMesh per mesh GLB, semua bagian satu pohon berbagi instanceMatrix + instanceColor ----
    const kinds = SV.variants, tot = kinds.reduce((a, k) => a + k.weight, 0), night = !!th.night, tint = new THREE.Color(), PL = isApex ? { d0: 26, ds: 240, s0: .8, ss: 1.1 } : { d0: 24, ds: 260, s0: .75, ss: .9 };
    const mkMat = p => { const m = matSpec(p, night, SV.settings.nightDarken), o = { color: new THREE.Color(m.color[0], m.color[1], m.color[2]), roughness: 1, metalness: 0, side: m.side === 'double' ? THREE.DoubleSide : THREE.FrontSide }; if (p.map) o.map = shrinkTex(p.map, Q.treeTex); if (m.alphaTest) o.alphaTest = m.alphaTest; return new THREE.MeshStandardMaterial(o); };
    const vars = kinds.map(k => { const cap = Math.ceil(NT * k.weight / tot) + 8;
      if (k.kind === 'glb') { const meshes = k.parts.map(p => { const im = new THREE.InstancedMesh(p.geo, mkMat(p), cap); im.frustumCulled = false; return im; }), base = meshes[0];
        base.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); for (const m of meshes.slice(1)) { m.instanceMatrix = base.instanceMatrix; m.instanceColor = base.instanceColor; } return { k, meshes, base, cap, h: k.height, n: 0 }; }
      const im = new THREE.InstancedMesh(treeGeo(k.type), std({ vertexColors: true, roughness: 1 }), cap); return { k, meshes: [im], base: im, cap, h: 1, n: 0 }; });
    const pick = () => { let r = rng() * tot, i = 0; while (i < kinds.length - 1 && r > kinds[i].weight) { r -= kinds[i].weight; i++; } return i; };
    let n = 0, tries = 0; while (n < NT && tries++ < NT * 12) { const i = (rng() * N) | 0, [lx, lz] = left(i), side = rng() < .5 ? -1 : 1, d = side * (Track.WALL + PL.d0 + RD() * PL.ds), x = T.x[i] + lx * d, z = T.z[i] + lz * d;
      if (near(x, z, Track.WALL + 18) || blocked(x, z, BP)) continue; const v = vars[pick()]; if (v.n >= v.cap) continue; const sc = (PL.s0 + rng() * PL.ss) * v.h, mm = new THREE.Matrix4().makeRotationY(rng() * 6.28).scale(new THREE.Vector3(sc, sc * (.9 + rng() * .35), sc)).setPosition(x, 0, z);
      v.base.setMatrixAt(v.n, mm); v.base.setColorAt(v.n, tint.setRGB(.78 + rng() * .22, .8 + rng() * .2, .78 + rng() * .2)); v.n++; n++; }
    let tris = 0; for (const v of vars) tris += v.n * (v.k.tris || 300); const f = triScale(tris, (Q.treeTriBudget !== undefined ? Q.treeTriBudget : SV.settings.triBudget) * DENSE); // anggaran segitiga opsional (0 = mati)
    out.trees = []; for (const v of vars) { const c = Math.floor(v.n * f); for (const im of v.meshes) { im.count = c; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.userData.n = c; scene.add(im); out.trees.push(im); } }
// v148: CULLING POHON DI CPU (struktur pohon GLB TIDAK diubah). Sebelumnya semua instance (ribuan pohon) digambar tiap frame, termasuk yang di belakang kamera dan di
    // pass bayangan (frustumCulled = false). Sekarang instance disusun ulang tiap frame: [pohon dekat fokus bayangan][pohon lain yang terlihat kamera]. Pass bayangan hanya
    // menggambar awalan "dekat" (count dipasang sebelum render, dikembalikan lewat onBeforeRender), pass utama menggambar semuanya yang lolos frustum (+ jarak/penipisan di Sedang/Tinggi).
    // Ultra/Autentik: hanya frustum (FOV dilebarkan + margin) -> tampilan sama persis, tapi lebih ringan.
    { const FR = new THREE.Frustum(), PM = new THREE.Matrix4(), VM = new THREE.Matrix4(), CC = new THREE.PerspectiveCamera(), sig = new Float32Array(20), st = { frac: 1, dist: 0, thin0: 0, thin1: 0, minKeep: 1, shadowR: 170, dirty: true };
      const cv = vars.filter(v => v.n > 0).map(v => { const n = Math.floor(v.n * f), M0 = v.base.instanceMatrix.array, C0 = v.base.instanceColor ? v.base.instanceColor.array : null; let rxz = .5, hy = 1;
        for (const im of v.meshes) { const g = im.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; rxz = Math.max(rxz, Math.hypot(Math.max(Math.abs(b.min.x), Math.abs(b.max.x)), Math.max(Math.abs(b.min.z), Math.abs(b.max.z)))); hy = Math.max(hy, b.max.y); }
        const sM = M0.slice(0, n * 16), sC = C0 ? C0.slice(0, n * 3) : null, cx = new Float32Array(n), cy = new Float32Array(n), cz = new Float32Array(n), rd = new Float32Array(n), hv = new Float32Array(n);
        for (let i = 0; i < n; i++) { const o = i * 16, sx = Math.hypot(sM[o], sM[o + 1], sM[o + 2]), sy = Math.hypot(sM[o + 4], sM[o + 5], sM[o + 6]), sz = Math.hypot(sM[o + 8], sM[o + 9], sM[o + 10]), hh = .5 * hy * sy;
          cx[i] = sM[o + 12]; cy[i] = sM[o + 13] + hh; cz[i] = sM[o + 14]; rd[i] = Math.sqrt(hh * hh + Math.pow(rxz * Math.max(sx, sz), 2)) * 1.04 + .5; hv[i] = (i * .6180339887) % 1; }
        const o = { v, n, sM, sC, cx, cy, cz, rd, hv, nVis: n, nNear: n };
        for (const im of v.meshes) im.onBeforeRender = () => { if (im.count !== o.nVis) im.count = o.nVis; };   // pass utama selalu pakai jumlah penuh yang terlihat
        return o; });
      out.treeLOD = o => { Object.assign(st, o); st.dirty = true; };
      out.cullTrees = (cam, foc, all) => { if (!cv.length) return; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; let same = !st.dirty && sig[16] === cam.fov && sig[17] === foc.x && sig[18] === foc.z && sig[19] === (all ? 1 : 0);
        if (same) for (let k = 0; k < 16; k++) if (sig[k] !== e[k]) { same = false; break; } if (same) return;
        for (let k = 0; k < 16; k++) sig[k] = e[k]; sig[16] = cam.fov; sig[17] = foc.x; sig[18] = foc.z; sig[19] = all ? 1 : 0; st.dirty = false;
        VM.copy(cam.matrixWorld).invert(); CC.fov = cam.fov + 12; CC.aspect = cam.aspect; CC.near = cam.near; CC.far = cam.far; CC.updateProjectionMatrix(); PM.multiplyMatrices(CC.projectionMatrix, VM); FR.setFromProjectionMatrix(PM);
        const pl = FR.planes, px = e[12], pz = e[14], fx = foc.x, fz = foc.z, nr2 = st.shadowR * st.shadowR, md = st.dist, t0 = st.thin0, t1 = st.thin1, mk = st.minKeep;
        for (const c of cv) { const lim = Math.min(c.n, Math.floor(c.n * st.frac)), DM = c.v.base.instanceMatrix.array, DC = c.v.base.instanceColor ? c.v.base.instanceColor.array : null; let a = 0;
          const put = i => { const s = i * 16, d = a * 16; for (let k = 0; k < 16; k++) DM[d + k] = c.sM[s + k]; if (DC && c.sC) { const s3 = i * 3, d3 = a * 3; DC[d3] = c.sC[s3]; DC[d3 + 1] = c.sC[s3 + 1]; DC[d3 + 2] = c.sC[s3 + 2]; } a++; };
          for (let i = 0; i < lim; i++) { const dx = c.cx[i] - fx, dz = c.cz[i] - fz; if (dx * dx + dz * dz < nr2) put(i); }
          const nNear = a;
          for (let i = 0; i < lim; i++) { const dx0 = c.cx[i] - fx, dz0 = c.cz[i] - fz; if (dx0 * dx0 + dz0 * dz0 < nr2) continue;
            if (!all) { let out_ = false; const x = c.cx[i], y = c.cy[i], z = c.cz[i], r = c.rd[i]; for (let p = 0; p < 6; p++) { const q = pl[p]; if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant < -r) { out_ = true; break; } } if (out_) continue; }
            if (md > 0) { const dx = c.cx[i] - px, dz = c.cz[i] - pz, d = Math.sqrt(dx * dx + dz * dz); if (d > md) continue; if (t1 > t0 && d > t0 && c.hv[i] > 1 - Math.min(1, (d - t0) / (t1 - t0)) * (1 - mk)) continue; }
            put(i); }
          c.nVis = a; c.nNear = nNear; const upM = c.v.base.instanceMatrix, upC = c.v.base.instanceColor;
          if (upM.clearUpdateRanges) { upM.clearUpdateRanges(); upM.addUpdateRange(0, Math.max(1, a * 16)); if (upC) { upC.clearUpdateRanges(); upC.addUpdateRange(0, Math.max(1, a * 3)); } } upM.needsUpdate = true; if (upC) upC.needsUpdate = true;
          for (const im of c.v.meshes) im.count = nNear; } };   // awalan "dekat" dipakai pass bayangan; onBeforeRender mengembalikan ke nVis
    }
    out.treeInfo = { source: 'glb', instances: Math.floor(n * f), tris: Math.round(tris * f), variants: vars.map(v => ({ file: v.k.file || null, type: v.k.type || null, n: Math.floor(v.n * f), tris: v.k.tris || null })) }; }
  else if (Q.trees > 0 && isApex) { const fol = new THREE.BufferGeometry(), A = new THREE.ConeGeometry(3.4, 7, 8).translate(0, 6.2, 0), B = new THREE.ConeGeometry(2.5, 6, 8).translate(0, 10.2, 0), C = new THREE.ConeGeometry(1.6, 5, 8).translate(0, 13.6, 0);
    const parts = [A, B, C], pos = [], nor = [], ix = []; let off = 0; for (const p of parts) { pos.push(...p.attributes.position.array); nor.push(...p.attributes.normal.array); ix.push(...Array.from(p.index.array, v => v + off)); off += p.attributes.position.count; }
    fol.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fol.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); fol.setIndex(ix);
    const T1 = new THREE.InstancedMesh(fol, std({ color: 0xffffff, roughness: 1 }), NT), T2 = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35, .5, 4, 6).translate(0, 2, 0), std({ color: 0x4a3322 }), NT), col = new THREE.Color();
    let n = 0, tries = 0; while (n < NT && tries++ < NT * 12) { const i = (rng() * N) | 0, [lx, lz] = left(i), side = rng() < .5 ? -1 : 1, d = side * (Track.WALL + 26 + RD() * 240), x = T.x[i] + lx * d, z = T.z[i] + lz * d;
      if (near(x, z, Track.WALL + 18) || blocked(x, z, BP)) continue; const sc = .8 + rng() * 1.1, mm = new THREE.Matrix4().makeScale(sc, sc * (.9 + rng() * .4), sc).setPosition(x, 0, z);
      T1.setMatrixAt(n, mm); T2.setMatrixAt(n, mm); T1.setColorAt(n, col.setHSL(.27 + rng() * .06, .45 + rng() * .15, .13 + rng() * .1)); n++; }
    T1.count = T2.count = n; scene.add(T1, T2); out.trees = [T1, T2]; }
  else if (Q.trees > 0) { const kinds = th.trees, tot = kinds.reduce((a, k) => a + k.w, 0), ims = kinds.map(k => { const im = new THREE.InstancedMesh(treeGeo(k.type), std({ vertexColors: true, roughness: 1 }), Math.ceil(NT * k.w / tot) + 8); im.userData.n = 0; return im; }), tint = new THREE.Color();
    const pick = () => { let r = rng() * tot, k = 0; while (k < kinds.length - 1 && r > kinds[k].w) { r -= kinds[k].w; k++; } return k; };
    let n = 0, tries = 0; while (n < NT && tries++ < NT * 12) { const i = (rng() * N) | 0, [lx, lz] = left(i), side = rng() < .5 ? -1 : 1, d = side * (Track.WALL + 24 + RD() * 260), x = T.x[i] + lx * d, z = T.z[i] + lz * d;
      if (near(x, z, Track.WALL + 18) || blocked(x, z, BP)) continue; const k = pick(), im = ims[k]; if (im.userData.n >= im.count) continue; const sc = .75 + rng() * .9, mm = new THREE.Matrix4().makeRotationY(rng() * 6.28).scale(new THREE.Vector3(sc, sc * (.9 + rng() * .35), sc)).setPosition(x, 0, z);
      im.setMatrixAt(im.userData.n, mm); im.setColorAt(im.userData.n, tint.setRGB(.78 + rng() * .22, .8 + rng() * .2, .78 + rng() * .2)); im.userData.n++; n++; }
    ims.forEach(im => { im.count = im.userData.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; scene.add(im); }); out.trees = ims; }
  { const hl = th.hills, seg = 160, rad = 8, pos = [], colr = [], ix = [], c = new THREE.Color(), snow = new THREE.Color(0xf2f5f8), R0 = Math.max(1700, half + 1000);
    for (let r = 0; r <= rad; r++) for (let a = 0; a <= seg; a++) { const t = a / seg * Math.PI * 2, R = R0 + r * 140, n1 = Math.sin(t * 5 + 1.3) * .5 + Math.sin(t * 11 + 4) * .3 + Math.sin(t * 23) * .15, rid = hl.peaks ? Math.abs(Math.sin(t * 9 + 2) * Math.sin(t * 3.7 + hl.peaks)) : 0,
        hh = (r === 0 ? 0 : Math.min(1, r / 3)) * (70 + 190 * (n1 * .5 + .55)) * (1 - r / (rad + 2)) * hl.amp * (1 + rid * hl.peaks * .6);
      pos.push(cx0 + Math.cos(t) * R, hh, cz0 + Math.sin(t) * R); c.setHSL(hl.h - (hl.snow ? 0 : hh / (hl.hd || 1600)), hl.s, Math.min(.92, hl.l + hh / 900)); if (hl.snow && hh > 380) c.lerp(snow, Math.min(1, (hh - 380) / 160)); colr.push(c.r, c.g, c.b); }
    for (let r = 0; r < rad; r++) for (let a = 0; a < seg; a++) { const i0 = r * (seg + 1) + a, i1 = i0 + seg + 1; ix.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(ix); g.computeVertexNormals(); mk(g, std({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), false); }
  { const ct = cached('cloud', () => tex(256, 128, (g, w, h) => { for (let i = 0; i < 26; i++) { const x = 40 + Math.random() * 176, y = 40 + Math.random() * 50, r = 18 + Math.random() * 34, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } }, 1, 1)), R1 = Math.max(700, half * .5);
    for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: th.cloud, fog: false, depthWrite: false })), a = rng() * Math.PI * 2, R = R1 + rng() * 1800; s.position.set(cx0 + Math.cos(a) * R, 380 + rng() * 220, cz0 + Math.sin(a) * R); s.scale.set(700 + rng() * 500, 230 + rng() * 120, 1); scene.add(s); } }
  out.update = t => { crowdT.offset.y = Math.sin(t * 3.1) * .006; crowdT.offset.x = Math.sin(t * .7) * .004; for (const f of out.anim) f(t); };
  out.setWet = k => { roadMat.roughness = .86 - .6 * k; roadMat.color.setScalar(1 - .38 * k); roadMat.envMapIntensity = 1 + 1.4 * k; roadMat.normalScale.setScalar(.55 - .25 * k); }; // v10: aspal basah = lebih gelap, licin, memantulkan langit
  out.setShadows = (on, treesToo) => { scene.traverse(m => { if (m.isMesh && m.userData.shadowRoot) m.castShadow = on; }); (out.trees || []).forEach(t => t.castShadow = !!(on && treesToo)); };
  out.dispose = () => { scene0.remove(scene); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); if (o.isInstancedMesh) o.dispose(); }); };
  return out;
}
