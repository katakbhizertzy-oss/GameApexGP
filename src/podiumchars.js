// APEX GP v136 — KARAKTER BERANIMASI DI PODIUM: jalan/lari masuk (P3 -> P2 -> P1), lompat naik ke blok, perayaan 30+ detik, sampanye, kamera sutradara.
// Model karakter statis (tanpa tulang) dari models/char/*.glb dengan morph target pose. Gerak dibuat dari:
//  - blend bobot morph (lengan benar-benar bergerak), dan
//  - "tulang virtual" di vertex shader: tekuk lutut, condong, putar badan, goyang pinggul, tengok/angguk/miring kepala.
// Logika gerak ada di podiumanim.js (klip, crossfade, pegas teredam, irama 118 BPM). Gagal memuat model = podium tetap jalan tanpa karakter.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CHAR_INFO } from './charselect.js?v=204';
import { createAnimator, START, EVENTS, eventAt, locoParams, loco } from './podiumanim.js?v=3';
import { loadChar } from './drivers2.js?v=5';
import { createDirector } from './podiumcam.js?v=2';

const loader = new GLTFLoader(), cache = new Map();
function load(id) {
  if (!cache.has(id)) cache.set(id, new Promise(res => {
    try {
      const info = CHAR_INFO[id]; if (!info) return res(null);
      if (info.d2) return loadChar(id).then(r => { const b = new THREE.Box3().setFromObject(r.m); res({ scene: r.m, poses: r.poses, blend: r.m.userData.blend, minY: b.min.y, H: Math.max(0.5, b.max.y - b.min.y) }); }).catch(e => { console.warn('podium: karakter ' + id + ' gagal dimuat', e); cache.delete(id); res(null); });
      loader.load(info.file, g => {
        g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; } });
        const b = new THREE.Box3().setFromObject(g.scene); res({ scene: g.scene, minY: b.min.y, H: Math.max(0.5, b.max.y - b.min.y) });
      }, undefined, e => { console.warn('podium: karakter ' + id + ' gagal dimuat', e); res(null); });
    } catch (e) { res(null); }
  }));
  return cache.get(id);
}
export const preload = ids => Promise.all([...new Set(ids.filter(Boolean))].map(load));   // muat semua model sebelum adegan dimulai

// ---- tulang virtual (vertex shader) ----
const DECL = `
uniform vec4 uP0; // lean, side, twist, squash(m)
uniform vec4 uP1; // headYaw, headPitch, headRoll, sway(m)
uniform vec4 uYY; // hipY, neckY, tinggi, -
mat3 podRot(vec3 a){ float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y),cz=cos(a.z),sz=sin(a.z);
  mat3 rx=mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx); mat3 ry=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy); mat3 rz=mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.); return ry*rx*rz; }
vec3 podPos(vec3 p, float ry){
  float H=uYY.z, ws=smoothstep(.10*H,.52*H,ry);
  p.y-=uP0.w*ws;
  float wt=smoothstep(uYY.x-.06*H,uYY.x+.14*H,ry), wh=smoothstep(uYY.y-.025*H,uYY.y+.05*H,ry);
  vec3 piv=vec3(0.,uYY.x-uP0.w*smoothstep(.10*H,.52*H,uYY.x),0.);
  mat3 R=podRot(vec3(uP0.x,uP0.z,uP0.y));
  p=mix(p,R*(p-piv)+piv,wt); p.x+=uP1.w*wt;
  vec3 nk=R*(vec3(0.,uYY.y-uP0.w*smoothstep(.10*H,.52*H,uYY.y),0.)-piv)+piv; nk.x+=uP1.w;
  mat3 Rh=podRot(vec3(uP1.y,uP1.x,uP1.z));
  return mix(p,Rh*(p-nk)+nk,wh);
}
vec3 podNrm(vec3 n, float ry){
  float H=uYY.z, wt=smoothstep(uYY.x-.06*H,uYY.x+.14*H,ry), wh=smoothstep(uYY.y-.025*H,uYY.y+.05*H,ry);
  n=mix(n,podRot(vec3(uP0.x,uP0.z,uP0.y))*n,wt); n=mix(n,podRot(vec3(uP1.y,uP1.x,uP1.z))*n,wh); return normalize(n);
}`;
function patch(sh, U) {
  sh.uniforms.uP0 = U.p0; sh.uniforms.uP1 = U.p1; sh.uniforms.uYY = U.yy;
  let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DECL);
  if (v.includes('#include <defaultnormal_vertex>')) v = v.replace('#include <defaultnormal_vertex>', 'objectNormal = podNrm(objectNormal, position.y);\n#include <defaultnormal_vertex>');
  if (v.includes('#include <morphtarget_vertex>')) v = v.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\ntransformed = podPos(transformed, position.y);');
  sh.vertexShader = v;
}
function rig(model, minY, H) {
  const U = { p0: { value: new THREE.Vector4() }, p1: { value: new THREE.Vector4() }, yy: { value: new THREE.Vector4(minY + .52 * H, minY + .845 * H, H, 0) } };
  model.traverse(o => {
    if (!o.isMesh) return; const arr = Array.isArray(o.material);
    const ms = (arr ? o.material : [o.material]).map(m => { const c = m.clone(); c.onBeforeCompile = sh => patch(sh, U); c.customProgramCacheKey = () => 'podpose3'; return c; });
    o.material = arr ? ms : ms[0];
  });
  return U;
}

const YAW = [0, 0.26, -0.26];    // P2 (kiri) & P3 (kanan) menghadap sedikit ke tengah
const POSES = ['juara', 'hormat', 'tunjuk', 'siap', 'silang'];
const NSP = 90;                  // partikel semprotan sampanye per karakter

let grp = null, figs = [], token = 0, GT = 0, burstFlag = false, lastEv = -1, XS = [0, -2.5, 2.5], TOPS = [.95, .68, .46], dir = createDirector();
export const takeBurst = () => { const b = burstFlag; burstFlag = false; return b; };   // true sekali saat juara 1 mendarat & tiap momen kelompok (untuk ledakan confetti)
export const time = () => GT;
export function clear() { token++; if (grp && grp.parent) grp.parent.remove(grp); grp = null; figs = []; GT = 0; burstFlag = false; lastEv = -1; dir = createDirector(); }   // TIDAK dispose: geometri/tekstur dipakai bersama cache
function makeSpray() {
  const pos = new Float32Array(NSP * 3).fill(-100), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff4cf, size: 0.12, transparent: true, opacity: 0.88, depthWrite: false })); pts.frustumCulled = false;
  return { pts, geo: g, pos, vel: new Float32Array(NSP * 3), life: new Float32Array(NSP), acc: 0, live: 0 };
}
function sprayStep(f, dt, amt) {
  const S = f.sp; if (amt < 0.02 && !S.live) return; if (amt > 0.15) S.acc += dt * 120 * amt; let live = 0;
  for (let i = 0; i < NSP; i++) {
    const j = i * 3;
    if (S.life[i] > 0) { S.life[i] -= dt; S.vel[j + 1] -= 9.8 * dt; S.pos[j] += S.vel[j] * dt; S.pos[j + 1] += S.vel[j + 1] * dt; S.pos[j + 2] += S.vel[j + 2] * dt; if (S.life[i] <= 0 || S.pos[j + 1] < 0) { S.life[i] = 0; S.pos[j + 1] = -100; } else live++; }
    else if (S.acc >= 1) { S.acc -= 1; const r = f.root.position; S.pos[j] = r.x + (Math.random() - .5) * .08; S.pos[j + 1] = r.y + f.H * 0.82; S.pos[j + 2] = r.z + 0.3; S.vel[j] = (Math.random() - .5) * 1.5; S.vel[j + 1] = 3.4 + Math.random() * 2.6; S.vel[j + 2] = 1.2 + Math.random() * 1.8; S.life[i] = 1.2 + Math.random() * 0.7; live++; }
  }
  S.live = live; S.geo.attributes.position.needsUpdate = true;
}
// origin: posisi dunia pusat podium; xs/tops: posisi X dan tinggi tiap blok (indeks 0 = juara 1); ids: id karakter per peringkat
export function attach(scene, origin, xs, tops, ids) {
  clear(); XS = xs.slice(); TOPS = tops.slice(); const my = token; grp = new THREE.Group(); grp.position.copy(origin); scene.add(grp);
  ids.forEach((id, rank) => {
    load(id).then(d => {
      if (my !== token || !d || !grp) return;
      const root = new THREE.Group(), flipG = new THREE.Group(), model = d.scene.clone(true), pivot = d.minY + d.H * 0.5;
      flipG.position.y = pivot; model.position.y = -pivot; flipG.add(model); root.add(flipG);   // flipG = poros salto (pusat badan)
      root.position.set(xs[rank], tops[rank], -0.25); root.visible = false; grp.add(root);
      const U = rig(model, d.minY, d.H), metas = [], idx = [], sp = makeSpray(); grp.add(sp.pts);
      model.traverse(o => { if (o.isMesh && o.morphTargetInfluences && o.morphTargetDictionary) metas.push(o); });
      for (const m of metas) { const map = {}; for (const p of POSES) { const k = Object.keys(m.morphTargetDictionary).find(n => n.toLowerCase().includes(p)); if (k) map[p] = m.morphTargetDictionary[k]; } idx.push(map); }
      figs.push({ rank, root, flipG, model, U, metas, idx, H: d.H, landed: false, blend: d.blend, bk: d.blend ? d.poses.slice(1).map(n => POSES.find(q => n.toLowerCase().includes(q))) : null, an: createAnimator(rank), lp: locoParams(rank, xs, tops, YAW), sp });
    });
  });
}
let dtS = 1 / 60;
export function update(dt) {
  dt = Math.min(dt, 0.1); GT += dt; dtS += (Math.min(dt, .05) - dtS) * .25; const sdt = dtS;   // v137: dt dihaluskan untuk pegas/animator (frame time HP tidak rata) if (!grp) return;
  const ei = eventAt(GT); if (ei !== lastEv) { if (ei >= 0 && EVENTS[ei].burst) burstFlag = true; lastEv = ei; }
  for (const f of figs) {
    const lt = GT - START[f.rank]; if (lt < 0) { f.root.visible = false; continue; } f.root.visible = true;
    const L = loco(f.rank, lt, f.lp), H = f.H; let P, yaw;
    if (L.phase !== 'done') { P = f.an.stepLoco(sdt, GT, L.ch); f.root.position.set(L.x, L.y, L.z); yaw = L.yaw; f.flipG.rotation.x = 0; }
    else {
      if (!f.landed) { f.landed = true; f.an.land(0.12); if (f.rank === 0) burstFlag = true; }   // hentakan tekuk lutut saat mendarat
      P = f.an.step(sdt, GT); f.root.position.set(f.lp.fx + P.ox, f.lp.top + P.hop, f.lp.fz + P.oz);
      yaw = YAW[f.rank] + Math.sin(lt * .9 + f.rank * 1.7) * .05 + P.spin; f.flipG.rotation.x = P.flip;
    }
    for (let i = 0; i < f.metas.length; i++) { const inf = f.metas[i].morphTargetInfluences, map = f.idx[i]; for (const p of POSES) if (map[p] !== undefined) inf[map[p]] = P[p]; }
    if (f.blend) f.blend(f.bk.map(k => (k && P[k]) || 0));   // driver tambahan: pose dicampur di CPU
    f.U.p0.value.set(P.lean, P.side, P.twist, P.squash * H); f.U.p1.value.set(P.hy, P.hp, P.hr, P.sway * H);
    f.root.rotation.y = yaw; sprayStep(f, dt, P.spray);
  }
}
// kamera sutradara: mengembalikan FOV (atau null bila podium belum punya grup -> pemanggil memakai kamera lama)
export function cameraStep(cam, dt) {
  if (!grp) return null;
  const o = grp.position, F = r => { const f = figs.find(q => q.rank === r); if (f && f.root.visible) return { x: o.x + f.root.position.x, y: o.y + f.root.position.y, z: o.z + f.root.position.z }; return { x: o.x + XS[r], y: o.y + TOPS[r], z: o.z - 0.25 }; };
  const st = dir.step(dt, GT, { ox: o.x, oy: o.y, oz: o.z, tops: TOPS, F });
  cam.position.set(st.pos[0], st.pos[1], st.pos[2]); cam.lookAt(st.look[0], st.look[1], st.look[2]); return st.fov;
}
