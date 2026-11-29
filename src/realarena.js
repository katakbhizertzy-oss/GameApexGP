// v118c SIRKUIT REALISTIS (GLB asli) — versi OPTIMASI:
//  * hanya SATU sirkuit realistis yang ada di memori; berpindah sirkuit / keluar ke sirkuit biasa = GLB lama dibuang total (geometri, material, tekstur, bitmap),
//  * mesh besar dipecah jadi potongan 180 m supaya frustum culling bekerja (kamera kejar hanya menggambar sebagian dunia),
//  * potongan padat (pohon, tribun) yang jauh disembunyikan, bayangan hanya diterima dekat lintasan; MATERIAL TIDAK DIUBAH (v119b: urutan gambar decal dipertahankan lewat renderOrder),
//  * matriks dunia statis (tidak di-traverse tiap frame).
// Kalau GLB tidak ada / gagal dimuat, dipakai koridor lintasan polos (elevasi sama) supaya tetap bisa dimainkan.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const CACHE = new Map(), PEND = new Map();   // id -> { root, chunks, tex:Set, mats:[] } | false
export const realCached = id => { const e = CACHE.get(id); return !!e && e !== false; };
const TEXKEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'lightMap'];

function disposeEntry(e) {
  if (!e || e === false) return;
  try { if (e.root && e.root.parent) e.root.parent.remove(e.root); if (e.group && e.group.parent) e.group.parent.remove(e.group); } catch (_) { }
  for (const c of e.chunks || []) { try { c.geometry.dispose(); } catch (_) { } }
  for (const t of e.tex || []) { try { t.dispose(); if (t.image && t.image.close) t.image.close(); } catch (_) { } }
  for (const m of e.mats || []) { try { m.dispose(); } catch (_) { } }
  e.chunks = []; e.tex = new Set(); e.mats = []; e.root = null;
}
// buang semua GLB sirkuit realistis kecuali `exceptId` (panggil tanpa argumen untuk membuang semuanya)
export function freeReal(exceptId) { for (const [id, e] of [...CACHE]) { if (id === exceptId) continue; disposeEntry(e); CACHE.delete(id); } }

function lite(m, reg) {   // v119b: material ASLI dipertahankan (tampilan sama seperti v118); hanya didaftarkan untuk dibuang nanti
  if (!reg.mm.has(m.uuid)) { reg.mm.set(m.uuid, m); reg.mats.push(m); for (const k of TEXKEYS) if (m[k] && m[k].isTexture) reg.tex.add(m[k]); }
  return m;
}

function prepare(root, T, Q) {   // dijalankan sekali per GLB yang dimuat
  const reg = { mm: new Map(), mats: [], old: [], tex: new Set() }, chunks = [], meshes = [];
  root.updateMatrixWorld(true); root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
  const CELL = 180, aniso = Math.min(8, Q.aniso || 8), sph = new THREE.Sphere();
  const nearC = (wx, wz, rad) => { let b = 1e12; for (let i = 0; i < T.N; i += 3) { const dx = T.x[i] - wx, dz = T.z[i] - wz, d = dx * dx + dz * dz; if (d < b) b = d; } return Math.sqrt(b) - rad; };
  let ord = 0; const setMat = o => { o.material = Array.isArray(o.material) ? o.material.map(m => lite(m, reg)) : lite(o.material, reg); };
  const info = (o, geom, tris) => { if (!geom.boundingSphere) geom.computeBoundingSphere(); sph.copy(geom.boundingSphere).applyMatrix4(o.matrixWorld); o.userData = { cx: sph.center.x, cy: sph.center.y, cz: sph.center.z, r: sph.radius, tris, dense: tris >= 800 && tris / (Math.PI * sph.radius * sph.radius + 1) > 0.03, near: nearC(sph.center.x, sph.center.z, sph.radius) < 140 }; o.receiveShadow = o.userData.near; o.castShadow = false; o.matrixAutoUpdate = false; o.renderOrder = ord * 1e-4; chunks.push(o); };
  for (const mesh of meshes) {
    ord++; const g = mesh.geometry, pos = g.attributes.position, idx = g.index, nTri = idx ? idx.count / 3 : pos.count / 3, e = mesh.matrixWorld.elements;
    if (!idx || nTri < 3500) { setMat(mesh); info(mesh, g, nTri); continue; }
    const n = pos.count, wx = new Float32Array(n), wz = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); wx[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; wz[i] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    const ia = idx.array, cells = new Map();
    for (let t = 0; t < nTri; t++) { const a = ia[t * 3], b = ia[t * 3 + 1], c = ia[t * 3 + 2]; const cx = Math.floor((wx[a] + wx[b] + wx[c]) / (3 * CELL)), cz = Math.floor((wz[a] + wz[b] + wz[c]) / (3 * CELL)), key = cx * 65536 + cz; let L = cells.get(key); if (!L) { L = []; cells.set(key, L); } L.push(t); }
    for (const [, L] of cells) {
      const sub = n > 65535 ? new Uint32Array(L.length * 3) : new Uint16Array(L.length * 3); let mnx = 1e30, mny = 1e30, mnz = 1e30, mxx = -1e30, mxy = -1e30, mxz = -1e30;
      for (let k = 0; k < L.length; k++) for (let q = 0; q < 3; q++) { const v = ia[L[k] * 3 + q]; sub[k * 3 + q] = v; const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v); if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y; if (z < mnz) mnz = z; if (z > mxz) mxz = z; }
      const cg = new THREE.BufferGeometry(); for (const k in g.attributes) cg.setAttribute(k, g.attributes[k]); cg.setIndex(new THREE.BufferAttribute(sub, 1));
      cg.boundingBox = new THREE.Box3(new THREE.Vector3(mnx, mny, mnz), new THREE.Vector3(mxx, mxy, mxz)); cg.boundingSphere = cg.boundingBox.getBoundingSphere(new THREE.Sphere());
      const ch = new THREE.Mesh(cg, mesh.material); ch.name = mesh.name; ch.matrix.copy(mesh.matrix); ch.matrixAutoUpdate = false; setMat(ch); mesh.parent.add(ch); ch.updateMatrixWorld(true); info(ch, cg, L.length);
    }
    mesh.parent.remove(mesh);   // geometri asli tidak di-dispose (atributnya dipakai bersama potongan)
  }
  for (const m of reg.mats) for (const k of TEXKEYS) if (m[k] && m[k].isTexture) { m[k].anisotropy = aniso; reg.tex.add(m[k]); }
  return { root, chunks, tex: reg.tex, mats: reg.mats, tris: chunks.reduce((s, c) => s + c.userData.tris, 0) };
}

export function preloadReal(layout, onProg, T, Q = {}) {
  const id = layout.id; freeReal(id);   // hanya satu sirkuit realistis di memori
  if (CACHE.has(id)) return Promise.resolve(realCached(id));
  if (PEND.has(id)) return PEND.get(id);
  const p = new Promise(res => { try { new GLTFLoader().load(layout.glb, g => { try { const ent = prepare(g.scene, T, Q); CACHE.set(id, ent); console.info('[sirkuit realistis]', id, ent.chunks.length, 'potongan', ent.tris, 'segitiga'); res(true); } catch (err) { console.warn('persiapan GLB gagal', err); CACHE.set(id, false); res(false); } }, e => { if (onProg && e.total) onProg(e.loaded / e.total); }, err => { console.warn('GLB sirkuit gagal:', layout.glb, err && err.message); CACHE.set(id, false); res(false); }); } catch (e) { CACHE.set(id, false); res(false); } }).finally(() => PEND.delete(id));
  PEND.set(id, p); return p;
}

function corridor(T) {   // fallback: koridor lintasan dari data profil
  const N = T.N, NH = T.NH, K = NH, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * K * 3), col = new Float32Array(N * 2 * K * 3), idx = [];
  const C = { asp: [0.17, 0.17, 0.18], ker: [0.72, 0.2, 0.17], grv: [0.66, 0.58, 0.42], gra: [0.24, 0.36, 0.16] };
  for (let i = 0; i < N; i++) { const c = Math.cos(T.psi[i]), s = Math.sin(T.psi[i]), nx = c, nz = -s;
    for (let sd = 0; sd < 2; sd++) for (let k = 0; k < K; k++) { const sg = sd ? -1 : 1, d = sg * (k * 2), v = (i * 2 + sd) * K + k, h = T._hp(i, d), kind = T.constructor.surface(d, i, T).kind, cc = kind === 'asphalt' ? C.asp : kind === 'kerb' ? C.ker : kind === 'gravel' ? C.grv : C.gra;
      pos[v * 3] = T.x[i] + nx * d; pos[v * 3 + 1] = h - 0.03; pos[v * 3 + 2] = T.z[i] + nz * d; col[v * 3] = cc[0]; col[v * 3 + 1] = cc[1]; col[v * 3 + 2] = cc[2]; } }
  const id = (i, sd, k) => ((i % N) * 2 + sd) * K + k;
  for (let i = 0; i < N; i++) for (let sd = 0; sd < 2; sd++) for (let k = 0; k < K - 1; k++) { const a = id(i, sd, k), b = id(i, sd, k + 1), c = id(i + 1, sd, k), d = id(i + 1, sd, k + 1); sd ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

export function buildRealArena(scene0, T, Q = {}, themeId = 'apex') {
  const group = new THREE.Group(); scene0.add(group); const R = T.real, id = T.id, ent = CACHE.get(id) || null, cam = Q.cam || null; let minY = 1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < T.N; i++) { minY = Math.min(minY, T.y[i]); x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
  const out = { lamps: [], crowd: [], trees: null, anim: [], themeId, real: true, glb: !!ent, center: [(x0 + x1) / 2, (z0 + z1) / 2], radius: Math.hypot(x1 - x0, z1 - z0) / 2, theme: null }; let fr = 0, shadowsOn = true;
  const base = new Map();   // roughness asli material (untuk efek basah)
  if (ent) {
    const root = ent.root; ent.group = group; root.position.set(0, -R.y0, 0); group.add(root); group.updateMatrixWorld(true); group.matrixWorldAutoUpdate = false;   // dunia statis: tidak di-traverse tiap frame
    for (const m of ent.mats) if (m.roughness !== undefined) base.set(m, m.roughness);
  } else {
    const m = corridor(T); m.receiveShadow = true; group.add(m);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ color: 0x2f4a22 })); g.rotation.x = -Math.PI / 2; g.position.set(out.center[0], minY - 6, out.center[1]); group.add(g);
  }
  const FAR2 = 700 * 700;
  out.setLights = () => { };
  out.setShadows = on => { shadowsOn = !!on; if (ent) for (const c of ent.chunks) c.receiveShadow = shadowsOn && c.userData.near; };
  out.update = () => {   // sembunyikan potongan padat (pohon/tribun) yang jauh > 700 m; tiap 4 frame
    if (!ent || !cam || (++fr & 3)) return; const cx = cam.position.x, cz = cam.position.z;
    for (const c of ent.chunks) { const u = c.userData; if (!u.dense) { c.visible = true; continue; } const dx = u.cx - cx, dz = u.cz - cz, d = Math.sqrt(dx * dx + dz * dz) - u.r; c.visible = d * d < FAR2 || d < 0; }
  };
  out.setWet = w => { if (!ent) return; const k = 1 - 0.4 * Math.min(1, w || 0); for (const [m, r0] of base) m.roughness = r0 * k; };
  out.dispose = () => { scene0.remove(group); if (ent) { group.remove(ent.root); } else group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); };
  return out;
}
