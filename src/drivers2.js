// DRIVER TAMBAHAN: file GLB asli (drv2/<nama>.glb.gz) dirakit di game jadi (1) model menu/podium dengan morph pose dan (2) driver kokpit berlengan IK,
// dengan struktur yang sama seperti driver bawaan, jadi menu, mobil, lawan AI, multiplayer, dan podium memakainya tanpa cara khusus.
import * as THREE from 'three';
import { parse, bake } from './customchar.js?v=201';
import { fetchGlb } from './glbgz.js?v=6';
import { H, POSE_SET, MID, filterParts, makeRig, bakePoses, splitDriver } from './drivers2-core.js?v=5';
import { D2_BY } from './drivers2-data.js?v=2';

const bases = new Map();   // hanya 2 terakhir disimpan (hemat memori HP)
function base(id) {
  let p = bases.get(id);
  if (p) { bases.delete(id); bases.set(id, p); return p; }
  const d = D2_BY[id];
  p = (async () => {
    const root = await parse(await fetchGlb('models/drv2/' + d.f + '.glb')), bk = bake(root);
    root.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    // bahan tembus pandang (rambut kartu, kain) tetap menulis kedalaman: tanpa ini rambut tampak botak / baju tampak bercorak pecah. Mata & kaca dibiarkan.
    for (const q of bk.parts) if (q.mat && q.mat.transparent && !/eye|lash|tear|glass|lens/i.test(q.mat.name || '')) { q.mat.depthWrite = true; q.mat.alphaTest = Math.max(q.mat.alphaTest, 0.05); q.mat.needsUpdate = true; }
    // tangen asli tidak disalin (ikut berubah saat pose), jadi arah peta normal disesuaikan seperti yang dilakukan GLTFLoader untuk mesh tanpa tangen
    const done = new Set(); for (const q of bk.parts) if (q.hadTan && q.mat && q.mat.normalScale && !done.has(q.mat)) { done.add(q.mat); q.mat.normalScale.y *= -1; }
    for (const q of bk.parts) q.tag = ((q.mat && q.mat.name) || '') + ' ' + q.name;
    const parts = filterParts(bk.parts, d.o), rig = makeRig(parts, bk.bones, d.o);
    return { parts, rig };
  })();
  bases.set(id, p); p.catch(() => bases.delete(id));
  while (bases.size > 2) bases.delete(bases.keys().next().value);
  return p;
}
function geometry(P, N, U, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }

// TANPA morph target GPU: di sebagian HP data morph model besar terbaca salah (mesh meledak / botak / hilang).
// Semua pose dicampur di CPU ke atribut posisi biasa; dihitung ulang hanya saat bobot pose berubah.
// salin set UV tambahan / warna titik. TANPA ini bahan yang memakai UV ke-2/ke-3 membuat mesh hilang (kepala, tangan, rambut).
const GET = ['getX', 'getY', 'getZ', 'getW'];
function extras(g, part, index = null) {
  for (const [k, a] of Object.entries(part.extra || {})) {
    const n = index ? index.length : a.count, out = new Float32Array(n * a.itemSize);
    for (let i = 0; i < n; i++) { const v = index ? index[i] : i; for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a[GET[c]](v); }
    g.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize)); }
}
// pengaman: kalau bahan meminta set UV yang tidak ada, pakai set pertama (jangan sampai mesh hilang)
function checkChannels(g, mat) { for (const t of Object.values(mat)) if (t && t.isTexture && t.channel > 0 && !g.attributes['uv' + t.channel]) g.setAttribute('uv' + t.channel, g.attributes.uv); }

export async function loadChar(id) {
  const { parts, rig } = await base(id), rest = bakePoses(parts, rig, ['Santai'])[0], m = new THREE.Group(); m.name = id;
  // pose lain baru dihitung saat pertama kali dipakai (hemat memori HP, penting untuk model berat)
  const cache = [rest], pose = k => cache[k] || (cache[k] = k < POSE_SET.length ? bakePoses(parts, rig, [POSE_SET[k][0]])[0] : bakePoses(parts, rig, [POSE_SET.filter(p => MID.includes(p[0]))[k - POSE_SET.length][0]], 0.5)[0]);
  const midAt = {}; POSE_SET.filter(([l]) => MID.includes(l)).forEach(([l], k) => { midAt[POSE_SET.findIndex(p => p[0] === l) - 1] = POSE_SET.length - 1 + POSE_SET.filter(p => MID.includes(p[0])).findIndex(p => p[0] === l); });
  const geos = parts.map((p, i) => {
    const g = geometry(Float32Array.from(rest[i].P), Float32Array.from(rest[i].N), p.U, p.I);
    extras(g, p); checkChannels(g, p.mat);
    g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    g.boundingBox = new THREE.Box3().setFromBufferAttribute(g.attributes.position);   // tinggi dihitung dari pose dasar, bukan lengan terangkat
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), H * 1.4);
    const mesh = new THREE.Mesh(g, p.mat); mesh.name = p.name; mesh.frustumCulled = false; mesh.castShadow = true; m.add(mesh); return g; });
  const count = POSE_SET.length - 1 + MID.length, inf = new Float32Array(count), last = new Float32Array(count);
  // w = bobot tiap pose selain pose dasar (dari pegas di menu); pose besar lewat pose "setengah jalan" supaya lengan tidak mengkerut
  const blend = w => {
    inf.fill(0); for (let i = 0; i < POSE_SET.length - 1; i++) inf[i] = Math.min(1.08, w[i] || 0);
    for (const k in midAt) { const i = +k, x = inf[i], j = midAt[k]; if (x < 1) { inf[j] = x < 0.5 ? 2 * x : 2 - 2 * x; inf[i] = x < 0.5 ? 0 : 2 * x - 1; } }
    let change = 0; for (let k = 0; k < inf.length; k++) change = Math.max(change, Math.abs(inf[k] - last[k]));
    if (change < 0.004) return; last.set(inf);
    let sum = 0; const act = []; for (let k = 0; k < inf.length; k++) if (inf[k] > 0.0005) { act.push(k); sum += inf[k]; }
    const b = 1 - sum;
    geos.forEach((g, i) => { for (const [key, name] of [['P', 'position'], ['N', 'normal']]) { const a = g.attributes[name], out = a.array, base = rest[i][key], n = out.length;
      for (let q = 0; q < n; q++) out[q] = base[q] * b;
      for (const k of act) { const src = pose(k + 1)[i][key], f = inf[k]; for (let q = 0; q < n; q++) out[q] += src[q] * f; }
      a.needsUpdate = true; } });
  };
  m.userData.blend = blend;
  return { m, poses: POSE_SET.map(p => p[0]) };
}

export async function loadCockpit(id) {
  const { parts, rig } = await base(id), d = splitDriver(parts, rig);
  const scene = new THREE.Group(), drv = new THREE.Group(); drv.name = 'driver'; drv.userData = { L1: d.L1, L2: d.L2, id, hk: 0.45 }; scene.add(drv);
  const headG = new THREE.Group(); headG.name = 'headG'; headG.position.set(...d.neck); drv.add(headG);
  const arm = {};
  for (const [sd, sgn, sh] of [['P', 1, d.shP], ['N', -1, d.shN]]) {
    const up = new THREE.Group(), fo = new THREE.Group(), ax = new THREE.Vector3(sgn, 0, 0), d1 = new THREE.Vector3(sgn * 0.12, -0.6, 0.8).normalize();
    up.name = 'upper' + sd; fo.name = 'fore' + sd; up.position.set(...sh); up.quaternion.setFromUnitVectors(ax, d1);
    fo.position.copy(up.position).addScaledVector(d1, d.L1); fo.quaternion.setFromUnitVectors(ax, new THREE.Vector3(sgn * 0.05, -0.25, 0.97).normalize());
    drv.add(up, fo); arm['upper' + sd] = up; arm['fore' + sd] = fo;
  }
  const count = {}; let torsoMat = null, best = 0;
  for (const s of d.pieces) {
    const mat = parts[s.part].mat, sg = geometry(s.P, s.N, s.U, s.I); extras(sg, parts[s.part], s.S); checkChannels(sg, mat);
    const mesh = new THREE.Mesh(sg, mat);
    mesh.name = s.name === 'head' ? 'skin_head' : 'suit'; mesh.frustumCulled = false; mesh.castShadow = true;
    (s.name === 'head' ? headG : s.name === 'torso' ? drv : arm[s.name]).add(mesh);
    count[s.name] = (count[s.name] || 0) + s.I.length / 3;
    if (s.name === 'torso' && s.I.length > best) { best = s.I.length; torsoMat = mat; }
  }
  // ruas lengan yang tidak terpisah dari mesh (lengan baju sangat lebar) diberi lengan baju sederhana supaya tidak putus
  const fill = new THREE.MeshStandardMaterial({ color: (torsoMat && !torsoMat.map && torsoMat.color) || new THREE.Color(0x33363d), roughness: 0.8 });
  for (const [name, g] of Object.entries(arm)) if ((count[name] || 0) < 20) {
    const L = name.startsWith('upper') ? d.L1 : d.L2, sgn = name.endsWith('P') ? 1 : -1;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, L, 10).rotateZ(Math.PI / 2).translate(sgn * L / 2, 0, 0), fill); mesh.name = 'suit'; g.add(mesh); }
  return scene;
}
